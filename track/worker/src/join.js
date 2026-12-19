/**
 * THE ORDER JOIN (own tracking PR 3, 2026-12-01). Every web order gets the list of its touches (who clicked what, when)
 * in lc_touch, one per visit, oldest first, and one summary row in lc_order. Both live in the SHARED D1 (DB), next to
 * p_shop_orders (order webhooks) and lc_journey (shopjourney.js); visitor events and sessions live in this worker's D1
 * (PX). The join reads both and writes only DB.
 *
 * Sources, strongest first (lc_touch.via; lc_order.join_via is the strongest that matched):
 *   1. pixel           an lc_event checkout_completed with this order_id -> its vid
 *   2. checkout_token  the order's checkout_token on any lc_event (checkout_started and after) -> vid
 *   3. cart_attr       the order's note_attributes _lc_vid (the theme embed put it on the cart)
 *   4. person          other vids of the same person: lc_id_link customer_id (the order's customer and the buying
 *                      vids' customer ids), and email_h ONLY when the brand's email matching flag is on. Their
 *                      sessions are marked cross_device = 1. A vid sharing a Shopify clientId with a buying vid is the
 *                      same browser (Safari's 7-day cookie cap makes new vids): its sessions keep the buying source.
 *                      join_via 'person' only when sources 1 to 3 found nothing (not in the plan's list; added so such
 *                      an order is not counted as 'none').
 *   5. shopify_journey lc_journey moments. A moment within 5 minutes of a pixel session on the same platform is the
 *                      same visit and is dropped. utm_content that is a NAME becomes an ad id only when exactly one
 *                      ad of the brand's Meta accounts has that name (resolveAdByName); two ads, one name: platform
 *                      level touch, ad_id null.
 *   6. landing_site    what p_shop_orders holds from the webhook (UTMs, tw_adid, lc_ tags, click id types of the last
 *                      landing). Used only when no other source gave a touch for that visit: when the latest other
 *                      touch is on the same platform within 24 hours of the order it is the same visit, and the landing
 *                      only fills that touch's ad id when it had none.
 * Sessions 1 to 4 come from lc_session, at most 90 days before the order (LOOKBACK_MS).
 *
 * The join rewrites an order's touches whole (delete then insert, with the lc_order upsert, in one DB batch), so
 * running it again only converges. Click id VALUES stay in PX: lc_touch holds the type only. No name, email, phone,
 * address or IP anywhere here.
 *
 * Runs (worker.js scheduled): every 15 minutes, web orders created or updated in the last 3 days that are new, changed
 * since their join (received_at, journey_at), or under 6 hours old (their events may still be arriving); daily at
 * 11:15 UTC, the last 35 days plus any never-joined order of any age (the journey backfill), never-joined first, then
 * the longest-joined. Reads go per chunk of 40 orders (loadVisitors) and every run has one D1 query budget
 * (RUN_QUERY_BUDGET, under D1's 1,000 per invocation) and an order cap; each run starts at another shop. A failed read
 * skips its chunk; every write is guarded by the order row still being there; the daily run sweeps orphan rows.
 */
import { classify, platformOf } from './tags.js';
import { ensureTrack, localDay } from './store.js';

/* A COPY of profit/worker/src/shoporders.js ATTR_DDL (test-join.mjs checks the two are the same). */
export const ATTR_DDL = [
  `CREATE INDEX IF NOT EXISTS p_shop_orders_checkout_idx ON p_shop_orders (shop, checkout_token)`,
  `CREATE TABLE IF NOT EXISTS lc_journey (
  shop TEXT NOT NULL, order_id TEXT NOT NULL, seq INTEGER NOT NULL, at_ms INTEGER NOT NULL, source TEXT,
  source_type TEXT, landing_path TEXT, referrer_host TEXT, utm_source TEXT, utm_medium TEXT, utm_campaign TEXT,
  utm_content TEXT, utm_term TEXT, PRIMARY KEY (shop, order_id, seq))`,
  `CREATE TABLE IF NOT EXISTS lc_order (
  shop TEXT NOT NULL, order_id TEXT NOT NULL, act_id TEXT, day TEXT NOT NULL, created_ms INTEGER NOT NULL,
  total REAL, web INTEGER NOT NULL DEFAULT 1, new_customer INTEGER, vid TEXT, join_via TEXT,
  touches INTEGER NOT NULL DEFAULT 0, paid_touches INTEGER NOT NULL DEFAULT 0, cross_device INTEGER NOT NULL DEFAULT 0,
  joined_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (shop, order_id))`,
  `CREATE INDEX IF NOT EXISTS lc_order_act_day ON lc_order (act_id, day)`,
  `CREATE TABLE IF NOT EXISTS lc_touch (
  shop TEXT NOT NULL, order_id TEXT NOT NULL, seq INTEGER NOT NULL,
  act_id TEXT, at_ms INTEGER NOT NULL, via TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'click',
  channel TEXT, platform TEXT, campaign_id TEXT, adset_id TEXT, ad_id TEXT, click_id_type TEXT,
  utm_source TEXT, utm_medium TEXT, utm_campaign TEXT, utm_content TEXT, utm_term TEXT,
  landing_path TEXT, sid TEXT, cross_device INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (shop, order_id, seq))`,
  `CREATE INDEX IF NOT EXISTS lc_touch_ad ON lc_touch (act_id, ad_id, at_ms)`,
];

export const VIA_ORDER = ['pixel', 'checkout_token', 'cart_attr', 'person', 'shopify_journey', 'landing_site'];
export const LOOKBACK_MS = 90 * 864e5;
export const SAME_VISIT_MS = 5 * 60e3;
export const LANDING_SAME_MS = 24 * 3600e3;
export const MAX_TOUCHES = 100;
export const RECENT_DAYS = 3, DAILY_DAYS = 35;
export const RECENT_LIMIT = 300, DAILY_LIMIT = 800;
const PAID_PLATFORMS = new Set(['meta', 'google', 'tiktok', 'bing', 'pinterest', 'snapchat']);
const digits = v => (/^\d{6,20}$/.test(String(v ?? '')) ? String(v) : null);
const rank = via => { const i = VIA_ORDER.indexOf(via); return i < 0 ? 99 : i; };
const stampOf = ms => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
const UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

let ensured = false;
/** The shared tables (copy of profit's), once per isolate. A failure (the p_shop_orders column the index needs is not
    there yet) is left to the next run. */
export async function ensureAttr(env) {
  if (ensured) return;
  let ok = true;
  for (const s of ATTR_DDL) await env.DB.prepare(s).run().catch(() => { ok = false; });
  ensured = ok;
}
export const _resetAttr = () => { ensured = false; };

/** A session row (lc_session) -> a touch. */
export function touchesFromSessions(sessions, viaOf, crossOf) {
  return sessions.map(s => ({
    at_ms: Number(s.start_ms), via: viaOf(s.vid), kind: 'click', channel: s.channel || null, platform: s.platform || null,
    campaign_id: s.campaign_id || null, adset_id: s.adset_id || null, ad_id: s.ad_id || null, click_id_type: s.click_id_type || null,
    utm_source: s.utm_source ?? null, utm_medium: s.utm_medium ?? null, utm_campaign: s.utm_campaign ?? null, utm_content: s.utm_content ?? null,
    utm_term: s.utm_term ?? null, landing_path: s.landing_path ?? null, sid: s.sid, cross_device: crossOf(s.vid) ? 1 : 0,
  }));
}

/* Shopify's own words for a visit (CustomerVisit.sourceType, the MarketingTactic enum), used only when the UTM fields
   and the referrer say no more than referral or direct. */
const TACTIC = { AD: 'paid', DISPLAY: 'paid', RETARGETING: 'paid', SEARCH: 'paid', SEO: 'organic_search', POST: 'organic_social',
  NEWSLETTER: 'email', MESSAGE: 'email', ABANDONED_CART: 'email', TRANSACTIONAL: 'email', NOTIFICATION: 'email', AFFILIATE: 'referral', DIRECT: 'direct' };

/** A query for classify() from UTM fields: an exact ad id in utm_content on a paid platform source becomes lc_adid. */
function utmQuery(r) {
  const q = {};
  for (const k of UTM) if (r[k]) q[k] = r[k];
  if (!q.lc_adid && digits(r.utm_content) && PAID_PLATFORMS.has(platformOf(r.utm_source))) q.lc_adid = digits(r.utm_content);
  return q;
}

/** lc_journey rows -> touches (ad names not yet resolved: see resolveNames). */
export function touchesFromJourney(rows) {
  return rows.map(j => {
    const q = utmQuery(j);
    const c = classify(q, j.referrer_host || null);
    let channel = c.channel, platform = c.platform;
    if ((channel === 'referral' || channel === 'direct') && !j.utm_source && !j.utm_medium && TACTIC[String(j.source_type || '').toUpperCase()]) {
      channel = TACTIC[String(j.source_type).toUpperCase()];
    }
    /* Shopify says direct and no UTM says otherwise: the referrer was the store's own site (2026-12-18, Lucky 113 orders
       had a "direct" referral touch). */
    if (channel === 'referral' && !j.utm_source && !j.utm_medium && String(j.source || '').toLowerCase() === 'direct') channel = 'direct';
    if (!platform && j.source && channel !== 'direct') platform = platformOf(j.source);
    if (channel === 'direct') platform = null;
    return { at_ms: Number(j.at_ms), via: 'shopify_journey', kind: 'click', channel, platform, campaign_id: c.campaign_id, adset_id: c.adset_id,
      ad_id: c.ad_id, click_id_type: null, utm_source: j.utm_source ?? null, utm_medium: j.utm_medium ?? null, utm_campaign: j.utm_campaign ?? null,
      utm_content: j.utm_content ?? null, utm_term: j.utm_term ?? null, landing_path: j.landing_path ?? null, sid: null, cross_device: 0 };
  });
}

/** The p_shop_orders row's landing -> one touch, or null when the webhook held no landing at all. */
export function touchFromLanding(o) {
  const keys = [...UTM, 'tw_adid', 'lc_src', 'lc_adid', 'lc_asid', 'lc_cid', 'fbclid', 'gclid', 'gbraid', 'wbraid', 'ttclid', 'msclkid'];
  if (!o.landing_path && !keys.some(k => o[k])) return null;
  const q = utmQuery(o);
  for (const k of keys.slice(5)) if (o[k]) q[k] = o[k];
  let host = null;
  try { host = o.referring_site ? new URL(o.referring_site).hostname.toLowerCase() : null; } catch { host = null; }
  const c = classify(q, host);
  const at = orderMs(o);
  return { at_ms: Math.max(0, at - 1), via: 'landing_site', kind: 'click', channel: c.channel, platform: c.channel === 'direct' ? null : c.platform,
    campaign_id: c.campaign_id, adset_id: c.adset_id, ad_id: c.ad_id, click_id_type: c.click_id_type,
    utm_source: o.utm_source ?? null, utm_medium: o.utm_medium ?? null, utm_campaign: o.utm_campaign ?? null, utm_content: o.utm_content ?? null,
    utm_term: o.utm_term ?? null, landing_path: o.landing_path ?? null, sid: null, cross_device: 0 };
}

const samePlatform = (a, b) => (a.platform || null) === (b.platform || null);
/**
 * Sessions (sources 1 to 4), journey moments and the landing -> the order's touches, oldest first, seq from 1.
 * Journey moments within 5 minutes of a session on the same platform go.
 * THE LANDING (review 5): it has no time of its own and comes from the same Shopify tracking as the journey, so it is
 * a touch of its own only when no other source gave one on its platform. When a touch on its platform exists, the
 * latest such touch is the same visit and the landing only fills its ad id (when it had none). With pixel sessions the
 * landing is never added (the pixel saw every visit). With no touch at all, it is the only touch.
 * At most MAX_TOUCHES, the latest kept. Pure. (orderMs is kept in the signature for callers; LANDING_SAME_MS is no
 * longer used here.)
 */
export function mergeTouches({ sessions = [], journey = [], landing = null, orderMs: oms = Infinity } = {}) { // eslint-disable-line no-unused-vars
  const list = [...sessions];
  for (const j of journey) {
    if (sessions.some(s => samePlatform(s, j) && Math.abs(s.at_ms - j.at_ms) <= SAME_VISIT_MS)) continue;
    list.push(j);
  }
  if (landing) {
    const same = list.filter(t => samePlatform(t, landing)).reduce((m, t) => (!m || t.at_ms > m.at_ms ? t : m), null);
    if (same) {
      if (!same.ad_id && landing.ad_id) Object.assign(same, { ad_id: landing.ad_id, adset_id: same.adset_id || landing.adset_id,
        campaign_id: same.campaign_id || landing.campaign_id, click_id_type: same.click_id_type || landing.click_id_type, channel: 'paid' });
    /* review R2-4: only sessions the pixel saw for the BUYING visitor rule the landing out; sessions found through the
       same person on another device did not see this visit */
    } else if (!sessions.some(s => s.via !== 'person')) list.push(landing);
  }
  list.sort((a, b) => a.at_ms - b.at_ms || rank(a.via) - rank(b.via) || String(a.sid || '').localeCompare(String(b.sid || '')));
  return list.slice(-MAX_TOUCHES).map((t, i) => ({ ...t, seq: i + 1 }));
}

/* ---------- D1 reads: per chunk of orders, counted (review 2) ----------
 * D1 allows 1,000 queries per Worker invocation (a batch() counts as one) and 100 bound values per statement. The join
 * reads per CHUNK of orders, not per order: one lc_event query, one lc_id_link query for the buying visitors' keys, one
 * per key type for the other visitors of the same person, one lc_session query, one lc_journey query, one ads query
 * for names, then one write batch: about 8 queries for 40 orders (more only when an IN list passes IN_MAX values).
 * ctx.q counts every query; a run stops starting chunks when the next one could pass ctx.budget. */
export const CHUNK = 40;            // shop + 40 order ids + 40 checkout tokens = 81 bound values
export const IN_MAX = 90;           // values per IN list, under D1's 100 bound values with the other binds
export const MAX_VIDS = 90;         // visitors per order (review 6): the buying ones first, then the same browser, then the person
export const RUN_QUERY_BUDGET = 600; // queries one cron run may spend on the join; cronTick's own come first
export const CHUNK_QUERY_EST = 12;   // a chunk is started only with this many left
export const RETRY_MAX_TRIES = 5;    // review R2-3: an order that failed this often on its own waits for the daily run
export const MAX_FAILED_CHUNKS = 3;  // failed chunks in one run that stop the shop
export const RETRY_KEEP_DAYS = 14;   // lc_join_retry rows older than this go at the daily sweep
const count = (ctx, p) => { if (ctx) ctx.q = (ctx.q || 0) + 1; return p; };
/* PX and DB reads that MUST work throw (review 6: a failed read used to look like "no pixel data" and replaced good
   touches with landing-only ones). The order is then skipped, not rewritten. */
const rowsOf = p => p.then(r => (r && r.results) || []);
const all = (p) => p.then(r => r.results || [], () => []);   // best-effort reads only (settings, connections)
const slices = (arr, n = IN_MAX) => { const out = []; for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n)); return out; };

/**
 * Names -> { ad_id, adset_id, campaign_id } when exactly one ad of these ad accounts has the name, else null. One query
 * per slice of names. cache: Map name -> answer, kept for one run.
 */
export async function adsByName(env, actIds, names, cache = new Map(), ctx = null) {
  const want = [...new Set(names.filter(n => n && !cache.has(n)))];
  if (!actIds?.length) { for (const n of want) cache.set(n, null); return cache; }
  const per = Math.max(10, 95 - actIds.length);
  for (const part of slices(want, per)) {
    const aph = actIds.map((_, i) => `?${i + 1}`).join(',');
    const nph = part.map((_, i) => `?${i + 1 + actIds.length}`).join(',');
    const rows = await rowsOf(count(ctx, env.DB.prepare(`SELECT DISTINCT name, ad_id, adset_id, campaign_id FROM ads WHERE act_id IN (${aph}) AND name IN (${nph})`)
      .bind(...actIds, ...part).all())).catch(() => []);
    const by = new Map();
    for (const r of rows) { const k = String(r.name); if (!by.has(k)) by.set(k, new Map()); by.get(k).set(String(r.ad_id), r); }
    for (const n of part) {
      const m = by.get(n);
      const one = m && m.size === 1 ? [...m.values()][0] : null;
      cache.set(n, one ? { ad_id: String(one.ad_id), adset_id: one.adset_id ? String(one.adset_id) : null, campaign_id: one.campaign_id ? String(one.campaign_id) : null } : null);
    }
  }
  return cache;
}
/** A name -> an ad id, only when exactly one ad of these ad accounts has it (adsByName for one name). */
export async function resolveAdByName(env, actIds, name, cache = new Map()) {
  if (!name || !actIds?.length) return null;
  await adsByName(env, actIds, [name], cache);
  return cache.get(name)?.ad_id || null;
}

const orderMs = o => (Number.isFinite(+o.created_ms) && o.created_ms != null ? +o.created_ms : Date.parse(o.created_at || '') || 0);
const dayOfOrder = (o, tz) => (/^\d{4}-\d{2}-\d{2}/.test(String(o.created_at || '')) ? String(o.created_at).slice(0, 10) : localDay(orderMs(o), tz));
const ph = (n, from = 2) => Array.from({ length: n }, (_, i) => `?${i + from}`).join(',');

/**
 * The visitor side of a chunk of orders (at most CHUNK), read with a handful of PX queries. Throws when PX fails.
 * -> Map order_id -> { own: Map vid -> via, same: Set, cross: Set, joinVia, vid, vids: [...] (capped), sessions: [...] }
 */
export async function loadVisitors(env, shop, orders, { emailMatch = false, ctx = null } = {}) {
  const ids = orders.map(o => String(o.order_id));
  const tokens = [...new Set(orders.map(o => o.checkout_token).filter(Boolean))];
  const out = new Map(ids.map(id => [id, { own: new Map(), same: new Set(), cross: new Set(), joinVia: null, vid: null, vids: [], sessions: [] }]));
  if (!orders.length) return out;
  const ev = await rowsOf(count(ctx, env.PX.prepare(
    `SELECT vid, name, order_id, checkout_token FROM lc_event WHERE shop = ?1 AND ((name = 'checkout_completed' AND order_id IN (${ph(ids.length)}))${tokens.length ? ` OR checkout_token IN (${ph(tokens.length, ids.length + 2)})` : ''})`,
  ).bind(shop, ...ids, ...tokens).all()));
  const byToken = new Map();
  for (const o of orders) if (o.checkout_token) (byToken.get(o.checkout_token) || byToken.set(o.checkout_token, []).get(o.checkout_token)).push(String(o.order_id));
  const add = (w, vid, via) => { if (vid && (!w.own.has(vid) || rank(via) < rank(w.own.get(vid)))) w.own.set(vid, via); };
  for (const e of ev) {
    if (e.name === 'checkout_completed' && out.has(String(e.order_id))) add(out.get(String(e.order_id)), e.vid, 'pixel');
    for (const id of byToken.get(e.checkout_token) || []) add(out.get(id), e.vid, 'checkout_token');
  }
  for (const o of orders) if (o.lc_vid) add(out.get(String(o.order_id)), o.lc_vid, 'cart_attr');
  /* The same person: customer ids (the order's, and any the buying vids carried), email hashes with the flag only. */
  const types = emailMatch ? ['client_id', 'customer_id', 'email_h'] : ['client_id', 'customer_id'];
  const ownAll = [...new Set([...out.values()].flatMap(w => [...w.own.keys()]))];
  const linksOf = new Map();   // vid -> [{ key_type, key_value }]
  for (const part of slices(ownAll)) {
    for (const r of await rowsOf(count(ctx, env.PX.prepare(`SELECT vid, key_type, key_value FROM lc_id_link WHERE shop = ?1 AND vid IN (${ph(part.length)}) AND key_type IN (${types.map(t => `'${t}'`).join(',')})`).bind(shop, ...part).all()))) {
      (linksOf.get(r.vid) || linksOf.set(r.vid, []).get(r.vid)).push(r);
    }
  }
  const keysOf = new Map();    // order id -> { type: Set values }
  const wanted = Object.fromEntries(types.map(t => [t, new Set()]));
  for (const o of orders) {
    const w = out.get(String(o.order_id));
    const k = Object.fromEntries(types.map(t => [t, new Set()]));
    if (o.customer_id) k.customer_id.add(String(o.customer_id));
    for (const v of w.own.keys()) for (const l of linksOf.get(v) || []) k[l.key_type]?.add(String(l.key_value));
    keysOf.set(String(o.order_id), k);
    for (const t of types) for (const v of k[t]) wanted[t].add(v);
  }
  const vidsBy = Object.fromEntries(types.map(t => [t, new Map()]));   // type -> value -> Set vid
  for (const t of types) {
    for (const part of slices([...wanted[t]])) {
      for (const r of await rowsOf(count(ctx, env.PX.prepare(`SELECT DISTINCT vid, key_value FROM lc_id_link WHERE shop = ?1 AND key_type = '${t}' AND key_value IN (${ph(part.length)})`).bind(shop, ...part).all()))) {
        const m = vidsBy[t]; const kv = String(r.key_value);
        (m.get(kv) || m.set(kv, new Set()).get(kv)).add(r.vid);
      }
    }
  }
  for (const o of orders) {
    const id = String(o.order_id), w = out.get(id), k = keysOf.get(id);
    for (const t of types) for (const val of k[t]) for (const v of vidsBy[t].get(val) || []) {
      if (w.own.has(v)) continue;
      if (t === 'client_id') w.same.add(v); else w.cross.add(v);
    }
    for (const v of w.same) w.cross.delete(v);
    w.joinVia = [...w.own.values()].sort((a, b) => rank(a) - rank(b))[0] || (w.cross.size ? 'person' : null);
    w.vid = [...w.own.entries()].sort((a, b) => rank(a[1]) - rank(b[1]))[0]?.[0] || null;
    w.vids = [...w.own.keys(), ...w.same, ...w.cross].slice(0, MAX_VIDS);
  }
  /* Sessions of every visitor of the chunk in one pass (per IN_MAX visitors), then each order keeps its own window. */
  const allVids = [...new Set([...out.values()].flatMap(w => w.vids))];
  if (allVids.length) {
    const times = orders.map(orderMs);
    const lo = Math.min(...times) - LOOKBACK_MS, hi = Math.max(...times) + 60e3;
    const byVid = new Map();
    for (const part of slices(allVids, IN_MAX)) {
      for (const s of await rowsOf(count(ctx, env.PX.prepare(
        `SELECT sid, vid, start_ms, channel, platform, campaign_id, adset_id, ad_id, click_id_type, utm_source, utm_medium, utm_campaign, utm_content, utm_term, landing_path
           FROM lc_session WHERE shop = ?1 AND vid IN (${ph(part.length, 4)}) AND start_ms <= ?2 AND start_ms >= ?3`,
      ).bind(shop, hi, lo, ...part).all()))) (byVid.get(s.vid) || byVid.set(s.vid, []).get(s.vid)).push(s);
    }
    for (const o of orders) {
      const w = out.get(String(o.order_id)), oms = orderMs(o);
      w.sessions = w.vids.flatMap(v => byVid.get(v) || []).filter(s => s.start_ms <= oms + 60e3 && s.start_ms >= oms - LOOKBACK_MS)
        .sort((a, b) => b.start_ms - a.start_ms).slice(0, 200);
    }
  }
  return out;
}

/** The visitor side of one order (loadVisitors for one). -> { own, same, cross, joinVia, vid }. */
export async function visitorsOf(env, shop, o, { emailMatch = false } = {}) {
  return (await loadVisitors(env, shop, [o], { emailMatch })).get(String(o.order_id));
}

const TCOLS = ['shop', 'order_id', 'seq', 'act_id', 'at_ms', 'via', 'kind', 'channel', 'platform', 'campaign_id', 'adset_id', 'ad_id', 'click_id_type',
  ...UTM, 'landing_path', 'sid', 'cross_device'];
const OCOLS = ['shop', 'order_id', 'act_id', 'day', 'created_ms', 'total', 'web', 'new_customer', 'vid', 'join_via', 'touches', 'paid_touches', 'cross_device'];
/* Review 10: every write is guarded by the order row still being there, inside the same batch, so a join that read
   an order before customers/redact deleted it cannot write its rows back after. (shop is ?1, order_id ?2.) */
const STILL_THERE = `WHERE EXISTS (SELECT 1 FROM p_shop_orders WHERE shop = ?1 AND order_id = ?2)`;

/**
 * Join one order: merge, and the statements that rewrite it. -> { stmts, order: lc_order row, touches }.
 * ctx.who (Map from loadVisitors) and ctx.names (Map from adsByName) are read when the chunk loaded them; otherwise this
 * order is read on its own.
 */
export async function joinOne(env, o, ctx) {
  const shop = o.shop, oms = orderMs(o);
  const who = ctx.who?.get(String(o.order_id)) || await visitorsOf(env, shop, o, { emailMatch: ctx.emailMatch });
  if (!who.vids) who.vids = [...who.own.keys(), ...who.same, ...who.cross].slice(0, MAX_VIDS);
  const primaryVia = who.own.size ? [...who.own.values()].sort((a, b) => rank(a) - rank(b))[0] : 'person';
  const viaOf = v => who.own.get(v) || (who.same.has(v) ? primaryVia : 'person');
  const sessions = touchesFromSessions(who.sessions || [], viaOf, v => who.cross.has(v));
  const journey = touchesFromJourney(ctx.journeys.get(String(o.order_id)) || []);
  for (const t of journey) {
    if (!t.ad_id && t.platform === 'meta' && t.utm_content && !digits(t.utm_content)) {
      if (!ctx.names.has(t.utm_content)) await adsByName(env, ctx.actIds, [t.utm_content], ctx.names, ctx);
      const a = ctx.names.get(t.utm_content);
      if (a) Object.assign(t, { ad_id: a.ad_id, adset_id: t.adset_id || a.adset_id, campaign_id: t.campaign_id || a.campaign_id, channel: 'paid' });
    }
  }
  const landing = touchFromLanding(o);
  const touches = mergeTouches({ sessions, journey, landing, orderMs: oms });
  const vias = new Set(touches.map(t => t.via));
  const joinVia = who.joinVia || (vias.has('shopify_journey') ? 'shopify_journey' : vias.has('landing_site') ? 'landing_site' : 'none');
  /* Review 11: shopify.dev does not say whether customerOrderIndex starts at 0 or 1. Read as order_index <= 1 = the
     customer's first order until one known first order is checked (before PR 4 reads new_customer). */
  const idx = o.order_index == null ? null : +o.order_index;
  const order = { shop, order_id: String(o.order_id), act_id: o.act_id ?? ctx.actId ?? null, day: dayOfOrder(o, ctx.tz), created_ms: oms,
    total: o.total ?? null, web: 1, new_customer: idx == null || !Number.isFinite(idx) ? null : idx <= 1 ? 1 : 0, vid: who.vid, join_via: joinVia,
    touches: touches.length, paid_touches: touches.filter(t => t.channel === 'paid').length, cross_device: touches.some(t => t.cross_device) ? 1 : 0 };
  const stmts = [env.DB.prepare(`DELETE FROM lc_touch WHERE shop = ?1 AND order_id = ?2`).bind(shop, order.order_id)];
  for (const t of touches) {
    const row = { ...t, shop, order_id: order.order_id, act_id: order.act_id };
    stmts.push(env.DB.prepare(`INSERT INTO lc_touch (${TCOLS.join(', ')}) SELECT ${TCOLS.map((_, i) => `?${i + 1}`).join(', ')} ${STILL_THERE}`).bind(...TCOLS.map(c => row[c] ?? null)));
  }
  stmts.push(env.DB.prepare(`INSERT INTO lc_order (${OCOLS.join(', ')}, joined_at) SELECT ${OCOLS.map((_, i) => `?${i + 1}`).join(', ')}, datetime('now') ${STILL_THERE}
    ON CONFLICT(shop, order_id) DO UPDATE SET ${OCOLS.slice(2).map(c => `${c} = excluded.${c}`).join(', ')}, joined_at = datetime('now')`)
    .bind(...OCOLS.map(c => order[c] ?? null)));
  return { stmts, order, touches };
}

const ORDER_COLS = `o.shop, o.order_id, o.act_id, o.created_at, o.created_ms, o.total, o.customer_id, o.checkout_token, o.lc_vid, o.order_index,
  o.landing_path, o.referring_site, o.utm_source, o.utm_medium, o.utm_campaign, o.utm_content, o.utm_term, o.tw_adid, o.lc_src, o.lc_adid,
  o.lc_asid, o.lc_cid, o.fbclid, o.gclid, o.gbraid, o.wbraid, o.ttclid, o.msclkid`;

/**
 * The orders of one shop to join in this run. mode 'recent' (15 minutes) or 'daily'. Never-joined orders come first in
 * both (review 12).
 * daily (review 1): the last 35 days as before, PLUS any web order of any age that was never joined or whose journey
 * arrived after its join (the journey backfill fills October and November; those orders join here).
 */
export async function candidates(env, shop, { mode = 'recent', now = Date.now(), limit = RECENT_LIMIT, ctx = null } = {}) {
  const daily = mode === 'daily';
  const sinceDay = new Date(now - (daily ? DAILY_DAYS : RECENT_DAYS) * 864e5 - 864e5).toISOString().slice(0, 10);
  const sinceMs = now - RECENT_DAYS * 864e5;
  const fresh = stampOf(now - 6 * 3600e3), stale = stampOf(now - 20 * 3600e3);
  const where = daily
    ? `(l.order_id IS NULL OR l.joined_at < COALESCE(o.journey_at, '')
         OR (substr(o.created_at, 1, 10) >= ?2 AND (l.joined_at < ?3 OR l.joined_at < o.received_at)))`
    : `(substr(o.created_at, 1, 10) >= ?2 OR COALESCE(o.updated_ms, 0) >= ?4) AND (l.order_id IS NULL OR l.joined_at < o.received_at
         OR l.joined_at < COALESCE(o.journey_at, '') OR o.received_at >= ?3 OR COALESCE(o.created_ms, 0) >= ?5)`;
  const binds = daily ? [shop, sinceDay, stale] : [shop, sinceDay, fresh, sinceMs, now - 6 * 3600e3];
  return rowsOf(count(ctx, env.DB.prepare(`SELECT ${ORDER_COLS} FROM p_shop_orders o LEFT JOIN lc_order l ON l.shop = o.shop AND l.order_id = o.order_id
     WHERE o.shop = ?1 AND o.source_name = 'web' AND o.test = 0 AND ${where}
     ORDER BY CASE WHEN l.order_id IS NULL THEN 0 ELSE 1 END, ${daily ? "COALESCE(l.joined_at, '') ASC, o.created_at ASC" : 'o.created_at DESC'} LIMIT ${Math.max(1, Math.floor(limit))}`).bind(...binds).all()));
}

/**
 * Join these orders of one shop (or the run's candidates), CHUNK orders per read pass and per DB.batch.
 * ctx (optional, shared across shops by joinTick): { q: queries so far, budget }. -> { shop, orders, touches, queries,
 * deferred?, error?, failed? }. A chunk whose reads or write fail is skipped (not rewritten), its orders are noted
 * for a one-by-one retry, and the run goes on (review R2-3).
 */
export async function joinOrders(env, { shop, mode = 'recent', now = Date.now(), limit, orders: given, ctx: run = { q: 0, budget: RUN_QUERY_BUDGET } } = {}) {
  await ensureTrack(env);
  await ensureAttr(env);
  const q0 = run.q || 0;
  const list = given || await candidates(env, shop, { mode, now, limit: limit ?? (mode === 'daily' ? DAILY_LIMIT : RECENT_LIMIT), ctx: run });
  if (!list.length) return { shop, orders: 0, touches: 0, queries: (run.q || 0) - q0 };
  const lc = await count(run, env.DB.prepare(`SELECT act_id, tz, email_match FROM p_lc_shop WHERE shop = ?1`).bind(shop).first()).catch(() => null);
  const actId = lc?.act_id || list.find(o => o.act_id)?.act_id || null;
  const actIds = actId ? (await all(count(run, env.DB.prepare(`SELECT external_id FROM connections WHERE brand_id = ?1 AND kind = 'meta'`).bind(actId).all()))).map(r => String(r.external_id)) : [];
  const ctx = { emailMatch: !!lc?.email_match, tz: lc?.tz || null, actId, actIds, journeys: new Map(), names: new Map(), who: null };
  let touches = 0, n = 0, failedChunks = 0, tried = 0;
  const out = { shop };
  /* Review R2-3: a chunk that fails no longer stops the shop. Its orders are noted in lc_join_retry (PX) and the run
     goes on to the next chunk; on later runs each noted order is tried on its own, after the chunks, so one bad order
     cannot hold 39 others back. An order that failed RETRY_MAX_TRIES times on its own is tried by the daily run only.
     Three failed chunks in one run stop the shop (a PX outage should not spend the whole budget). */
  const retryRows = await rowsOf(count(run, env.PX.prepare(`SELECT order_id, tries FROM lc_join_retry WHERE shop = ?1`).bind(shop).all())).catch(() => []);
  const retry = new Map(retryRows.map(r => [String(r.order_id), Number(r.tries) || 0]));
  const singles = list.filter(o => retry.has(String(o.order_id)) && (mode === 'daily' || retry.get(String(o.order_id)) < RETRY_MAX_TRIES));
  const chunks = [...slices(list.filter(o => !retry.has(String(o.order_id))), CHUNK), ...singles.map(o => [o])];
  const noteFailed = (chunk, e) => count(run, env.PX.batch(chunk.map(o => env.PX.prepare(
    `INSERT INTO lc_join_retry (shop, order_id, tries, error, at_ms) VALUES (?1, ?2, 1, ?3, ?4)
     ON CONFLICT(shop, order_id) DO UPDATE SET tries = lc_join_retry.tries + 1, error = excluded.error, at_ms = excluded.at_ms`)
    .bind(shop, String(o.order_id), String(e?.message || e).slice(0, 200), now)))).catch(() => {});
  for (const chunk of chunks) {
    if ((run.q || 0) + CHUNK_QUERY_EST > (run.budget ?? RUN_QUERY_BUDGET)) { out.deferred = list.length - tried; break; }
    tried += chunk.length;
    const single = chunk.length === 1 && retry.has(String(chunk[0].order_id));
    try {
      const ids = chunk.map(o => String(o.order_id));
      ctx.journeys = new Map();
      for (const j of await rowsOf(count(run, env.DB.prepare(`SELECT * FROM lc_journey WHERE shop = ?1 AND order_id IN (${ph(ids.length)}) ORDER BY order_id, seq`).bind(shop, ...ids).all()))) {
        (ctx.journeys.get(String(j.order_id)) || ctx.journeys.set(String(j.order_id), []).get(String(j.order_id))).push(j);
      }
      ctx.who = await loadVisitors(env, shop, chunk, { emailMatch: ctx.emailMatch, ctx: run });
      const names = [];
      for (const rows of ctx.journeys.values()) for (const t of touchesFromJourney(rows)) if (!t.ad_id && t.platform === 'meta' && t.utm_content && !digits(t.utm_content)) names.push(t.utm_content);
      if (names.length) await adsByName(env, actIds, names, ctx.names, run);
      const stmts = [];
      let t = 0;
      for (const o of chunk) { const r = await joinOne(env, { ...o, shop }, ctx); stmts.push(...r.stmts); t += r.touches.length; }
      await count(run, env.DB.batch(stmts));
      n += chunk.length; touches += t;
      if (single) await count(run, env.PX.prepare(`DELETE FROM lc_join_retry WHERE shop = ?1 AND order_id = ?2`).bind(shop, String(chunk[0].order_id)).run()).catch(() => {});
    } catch (e) {
      console.error('join', shop, e?.message || e);
      out.error = String(e?.message || e);
      out.failed = (out.failed || 0) + chunk.length;
      await noteFailed(chunk, e);
      if (!single && ++failedChunks >= MAX_FAILED_CHUNKS) break;
    }
  }
  return { ...out, orders: n, touches, queries: (run.q || 0) - q0 };
}

/** Rows of the join tables whose order is gone (a redact that raced a join, or an order Shopify deleted). Daily. */
export async function sweepOrphans(env, shop, run = null) {
  let n = 0;
  for (const t of ['lc_touch', 'lc_order', 'lc_journey']) {
    const r = await count(run, env.DB.prepare(`DELETE FROM ${t} WHERE shop = ?1 AND order_id NOT IN (SELECT order_id FROM p_shop_orders WHERE shop = ?1)`).bind(shop).run()).catch(() => null);
    n += r?.meta?.changes || 0;
  }
  /* retry notes (R2-3) of orders that never joined within RETRY_KEEP_DAYS: the order is gone or always fails */
  await count(run, env.PX.prepare(`DELETE FROM lc_join_retry WHERE shop = ?1 AND at_ms < ?2`).bind(shop, Date.now() - RETRY_KEEP_DAYS * 864e5).run()).catch(() => null);
  return n;
}

/**
 * The cron: every connected store, 'recent' every 15 minutes, 'daily' once a day. One run shares one query budget
 * (RUN_QUERY_BUDGET) and an order cap; each run starts at a different shop (review 12), so no shop is always last.
 */
export async function joinTick(env, { mode = 'recent', now = Date.now(), budget = RUN_QUERY_BUDGET } = {}) {
  const run = { q: 0, budget };
  const shops = await all(count(run, env.DB.prepare(`SELECT shop FROM p_shopify WHERE act_id IS NOT NULL ORDER BY shop`).all()));
  /* review R2-1: the daily run fires at the same minute every day, so it turns by the day, not by 15 minutes */
  const start = shops.length ? Math.floor(now / (mode === 'daily' ? 864e5 : 15 * 60e3)) % shops.length : 0;
  const order = [...shops.slice(start), ...shops.slice(0, start)];
  let left = mode === 'daily' ? DAILY_LIMIT * 2 : RECENT_LIMIT;
  const out = [];
  for (const { shop } of order) {
    if (left <= 0 || run.q + CHUNK_QUERY_EST > run.budget) { out.push({ shop, deferred: 'run cap reached' }); continue; }
    try {
      if (mode === 'daily') { const swept = await sweepOrphans(env, shop, run); if (swept) out.push({ shop, swept }); }
      const r = await joinOrders(env, { shop, mode, now, limit: Math.min(left, mode === 'daily' ? DAILY_LIMIT : RECENT_LIMIT), ctx: run });
      left -= r.orders;
      if (r.orders || r.error || r.deferred) out.push(r);
    } catch (e) {
      console.error('join', shop, e?.message || e);
      out.push({ shop, error: String(e?.message || e) });
    }
  }
  return out;
}
