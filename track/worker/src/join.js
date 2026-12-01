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
 * 11:15 UTC, the last 35 days, the longest-joined first (journeys turn ready late). Both are capped per run.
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
 * Journey moments within 5 minutes of a session on the same platform go; the landing goes when the latest other touch
 * is the same visit (same platform, within 24 hours of the order), filling that touch's ad id when it had none.
 * At most MAX_TOUCHES, the latest kept. Pure.
 */
export function mergeTouches({ sessions = [], journey = [], landing = null, orderMs: oms = Infinity } = {}) {
  const list = [...sessions];
  for (const j of journey) {
    if (sessions.some(s => samePlatform(s, j) && Math.abs(s.at_ms - j.at_ms) <= SAME_VISIT_MS)) continue;
    list.push(j);
  }
  if (landing) {
    const last = list.reduce((m, t) => (!m || t.at_ms > m.at_ms ? t : m), null);
    if (last && samePlatform(last, landing) && oms - last.at_ms <= LANDING_SAME_MS) {
      if (!last.ad_id && landing.ad_id) Object.assign(last, { ad_id: landing.ad_id, adset_id: last.adset_id || landing.adset_id,
        campaign_id: last.campaign_id || landing.campaign_id, click_id_type: last.click_id_type || landing.click_id_type, channel: 'paid' });
    } else list.push(landing);
  }
  list.sort((a, b) => a.at_ms - b.at_ms || rank(a.via) - rank(b.via) || String(a.sid || '').localeCompare(String(b.sid || '')));
  return list.slice(-MAX_TOUCHES).map((t, i) => ({ ...t, seq: i + 1 }));
}

/** A name -> an ad id, only when exactly one ad of these ad accounts has it. cache: Map kept for one run. */
export async function resolveAdByName(env, actIds, name, cache = new Map()) {
  if (!name || !actIds?.length) return null;
  const key = actIds.join(',') + '\u0000' + name;
  if (cache.has(key)) return cache.get(key);
  const ph = actIds.map((_, i) => `?${i + 2}`).join(',');
  const { results } = await env.DB.prepare(`SELECT DISTINCT ad_id FROM ads WHERE name = ?1 AND act_id IN (${ph}) LIMIT 2`).bind(name, ...actIds).all()
    .catch(() => ({ results: [] }));
  const id = results.length === 1 ? String(results[0].ad_id) : null;
  cache.set(key, id);
  return id;
}

const orderMs = o => (Number.isFinite(+o.created_ms) && o.created_ms != null ? +o.created_ms : Date.parse(o.created_at || '') || 0);
const dayOfOrder = (o, tz) => (/^\d{4}-\d{2}-\d{2}/.test(String(o.created_at || '')) ? String(o.created_at).slice(0, 10) : localDay(orderMs(o), tz));
const ph = (n, from = 2) => Array.from({ length: n }, (_, i) => `?${i + from}`).join(',');
const all = (p) => p.then(r => r.results || [], () => []);

/** The visitor side of one order: { own: Map vid -> via, cross: Set vid, same: Set vid (same browser), joinVia }. */
export async function visitorsOf(env, shop, o, { emailMatch = false } = {}) {
  const own = new Map();
  const add = (vid, via) => { if (vid && (!own.has(vid) || rank(via) < rank(own.get(vid)))) own.set(vid, via); };
  const ev = await all(env.PX.prepare(
    `SELECT vid, name, order_id, checkout_token FROM lc_event WHERE shop = ?1 AND ((name = 'checkout_completed' AND order_id = ?2)${o.checkout_token ? ' OR checkout_token = ?3' : ''})`,
  ).bind(shop, String(o.order_id), ...(o.checkout_token ? [o.checkout_token] : [])).all());
  for (const e of ev) add(e.vid, e.name === 'checkout_completed' && String(e.order_id) === String(o.order_id) ? 'pixel' : 'checkout_token');
  if (o.lc_vid) add(o.lc_vid, 'cart_attr');
  /* The same person: customer ids (the order's, and any the buying vids carried), email hashes with the flag only. */
  const types = emailMatch ? ['client_id', 'customer_id', 'email_h'] : ['client_id', 'customer_id'];
  const keys = { client_id: new Set(), customer_id: new Set(), email_h: new Set() };
  if (o.customer_id) keys.customer_id.add(String(o.customer_id));
  if (own.size) {
    const v = [...own.keys()];
    for (const r of await all(env.PX.prepare(`SELECT key_type, key_value FROM lc_id_link WHERE shop = ?1 AND vid IN (${ph(v.length)}) AND key_type IN (${types.map(t => `'${t}'`).join(',')})`).bind(shop, ...v).all())) {
      keys[r.key_type]?.add(String(r.key_value));
    }
  }
  const same = new Set(), cross = new Set();
  for (const t of types) {
    const vals = [...keys[t]];
    if (!vals.length) continue;
    for (const r of await all(env.PX.prepare(`SELECT DISTINCT vid FROM lc_id_link WHERE shop = ?1 AND key_type = '${t}' AND key_value IN (${ph(vals.length)})`).bind(shop, ...vals).all())) {
      if (own.has(r.vid)) continue;
      if (t === 'client_id') same.add(r.vid); else cross.add(r.vid);
    }
  }
  for (const v of same) cross.delete(v);
  const best = [...own.values()].sort((a, b) => rank(a) - rank(b))[0] || (cross.size ? 'person' : null);
  /* the buying vid: the strongest source's vid */
  const vid = [...own.entries()].sort((a, b) => rank(a[1]) - rank(b[1]))[0]?.[0] || null;
  return { own, same, cross, joinVia: best, vid };
}

const TCOLS = ['shop', 'order_id', 'seq', 'act_id', 'at_ms', 'via', 'kind', 'channel', 'platform', 'campaign_id', 'adset_id', 'ad_id', 'click_id_type',
  ...UTM, 'landing_path', 'sid', 'cross_device'];
const OCOLS = ['shop', 'order_id', 'act_id', 'day', 'created_ms', 'total', 'web', 'new_customer', 'vid', 'join_via', 'touches', 'paid_touches', 'cross_device'];

/** Join one order: read, merge, and the statements that rewrite it. -> { stmts, order: lc_order row, touches }. */
export async function joinOne(env, o, ctx) {
  const shop = o.shop, oms = orderMs(o);
  const who = await visitorsOf(env, shop, o, { emailMatch: ctx.emailMatch });
  const vids = [...who.own.keys(), ...who.same, ...who.cross];
  const primaryVia = who.own.size ? [...who.own.values()].sort((a, b) => rank(a) - rank(b))[0] : 'person';
  const viaOf = v => who.own.get(v) || (who.same.has(v) ? primaryVia : 'person');
  const sessions = vids.length ? touchesFromSessions(await all(env.PX.prepare(
    `SELECT sid, vid, start_ms, channel, platform, campaign_id, adset_id, ad_id, click_id_type, utm_source, utm_medium, utm_campaign, utm_content, utm_term, landing_path
       FROM lc_session WHERE shop = ?1 AND vid IN (${ph(vids.length, 4)}) AND start_ms <= ?2 AND start_ms >= ?3 ORDER BY start_ms DESC LIMIT 200`,
  ).bind(shop, oms + 60e3, oms - LOOKBACK_MS, ...vids).all()), viaOf, v => who.cross.has(v)) : [];
  const journey = touchesFromJourney(ctx.journeys.get(String(o.order_id)) || []);
  for (const t of journey) {
    if (!t.ad_id && t.platform === 'meta' && t.utm_content && !digits(t.utm_content)) {
      const id = await resolveAdByName(env, ctx.actIds, t.utm_content, ctx.names);
      if (id) Object.assign(t, { ad_id: id, channel: 'paid' });
    }
  }
  const landing = touchFromLanding(o);
  const touches = mergeTouches({ sessions, journey, landing, orderMs: oms });
  const vias = new Set(touches.map(t => t.via));
  const joinVia = who.joinVia || (vias.has('shopify_journey') ? 'shopify_journey' : vias.has('landing_site') ? 'landing_site' : 'none');
  const idx = o.order_index == null ? null : +o.order_index;
  const order = { shop, order_id: String(o.order_id), act_id: o.act_id ?? ctx.actId ?? null, day: dayOfOrder(o, ctx.tz), created_ms: oms,
    total: o.total ?? null, web: 1, new_customer: idx === 1 ? 1 : idx > 1 ? 0 : null, vid: who.vid, join_via: joinVia,
    touches: touches.length, paid_touches: touches.filter(t => t.channel === 'paid').length, cross_device: touches.some(t => t.cross_device) ? 1 : 0 };
  const stmts = [env.DB.prepare(`DELETE FROM lc_touch WHERE shop = ?1 AND order_id = ?2`).bind(shop, order.order_id)];
  for (const t of touches) {
    const row = { ...t, shop, order_id: order.order_id, act_id: order.act_id };
    stmts.push(env.DB.prepare(`INSERT INTO lc_touch (${TCOLS.join(', ')}) VALUES (${TCOLS.map((_, i) => `?${i + 1}`).join(', ')})`).bind(...TCOLS.map(c => row[c] ?? null)));
  }
  stmts.push(env.DB.prepare(`INSERT INTO lc_order (${OCOLS.join(', ')}, joined_at) VALUES (${OCOLS.map((_, i) => `?${i + 1}`).join(', ')}, datetime('now'))
    ON CONFLICT(shop, order_id) DO UPDATE SET ${OCOLS.slice(2).map(c => `${c} = excluded.${c}`).join(', ')}, joined_at = datetime('now')`)
    .bind(...OCOLS.map(c => order[c] ?? null)));
  return { stmts, order, touches };
}

const ORDER_COLS = `o.shop, o.order_id, o.act_id, o.created_at, o.created_ms, o.total, o.customer_id, o.checkout_token, o.lc_vid, o.order_index,
  o.landing_path, o.referring_site, o.utm_source, o.utm_medium, o.utm_campaign, o.utm_content, o.utm_term, o.tw_adid, o.lc_src, o.lc_adid,
  o.lc_asid, o.lc_cid, o.fbclid, o.gclid, o.gbraid, o.wbraid, o.ttclid, o.msclkid`;

/** The orders of one shop to join in this run. mode 'recent' (15 minutes) or 'daily'. */
export async function candidates(env, shop, { mode = 'recent', now = Date.now(), limit = RECENT_LIMIT } = {}) {
  const daily = mode === 'daily';
  const sinceDay = new Date(now - (daily ? DAILY_DAYS : RECENT_DAYS) * 864e5 - 864e5).toISOString().slice(0, 10);
  const sinceMs = now - RECENT_DAYS * 864e5;
  const fresh = stampOf(now - 6 * 3600e3), stale = stampOf(now - 20 * 3600e3);
  const where = daily
    ? `substr(o.created_at, 1, 10) >= ?2 AND (l.order_id IS NULL OR l.joined_at < ?3 OR l.joined_at < COALESCE(o.journey_at, '') OR l.joined_at < o.received_at)`
    : `(substr(o.created_at, 1, 10) >= ?2 OR COALESCE(o.updated_ms, 0) >= ?4) AND (l.order_id IS NULL OR l.joined_at < o.received_at
         OR l.joined_at < COALESCE(o.journey_at, '') OR o.received_at >= ?3 OR COALESCE(o.created_ms, 0) >= ?5)`;
  const binds = daily ? [shop, sinceDay, stale] : [shop, sinceDay, fresh, sinceMs, now - 6 * 3600e3];
  return all(env.DB.prepare(`SELECT ${ORDER_COLS} FROM p_shop_orders o LEFT JOIN lc_order l ON l.shop = o.shop AND l.order_id = o.order_id
     WHERE o.shop = ?1 AND o.source_name = 'web' AND o.test = 0 AND ${where}
     ORDER BY ${daily ? "COALESCE(l.joined_at, '') ASC, o.created_at ASC" : 'o.created_at DESC'} LIMIT ${Math.max(1, Math.floor(limit))}`).bind(...binds).all());
}

/** Join these orders of one shop (or the run's candidates). -> { orders, touches }. Batches of 20 orders per DB.batch. */
export async function joinOrders(env, { shop, mode = 'recent', now = Date.now(), limit, orders: given } = {}) {
  await ensureTrack(env);
  await ensureAttr(env);
  const list = given || await candidates(env, shop, { mode, now, limit: limit ?? (mode === 'daily' ? DAILY_LIMIT : RECENT_LIMIT) });
  if (!list.length) return { shop, orders: 0, touches: 0 };
  const lc = await env.DB.prepare(`SELECT act_id, tz, email_match FROM p_lc_shop WHERE shop = ?1`).bind(shop).first().catch(() => null);
  const actId = lc?.act_id || list.find(o => o.act_id)?.act_id || null;
  const actIds = actId ? (await all(env.DB.prepare(`SELECT external_id FROM connections WHERE brand_id = ?1 AND kind = 'meta'`).bind(actId).all())).map(r => String(r.external_id)) : [];
  const journeys = new Map();
  for (let i = 0; i < list.length; i += 50) {
    const ids = list.slice(i, i + 50).map(o => String(o.order_id));
    for (const j of await all(env.DB.prepare(`SELECT * FROM lc_journey WHERE shop = ?1 AND order_id IN (${ph(ids.length)}) ORDER BY order_id, seq`).bind(shop, ...ids).all())) {
      (journeys.get(String(j.order_id)) || journeys.set(String(j.order_id), []).get(String(j.order_id))).push(j);
    }
  }
  const ctx = { emailMatch: !!lc?.email_match, tz: lc?.tz || null, actId, actIds, journeys, names: new Map() };
  let touches = 0, stmts = [], n = 0;
  for (const o of list) {
    const r = await joinOne(env, { ...o, shop }, ctx);
    stmts.push(...r.stmts); touches += r.touches.length; n++;
    if (n % 20 === 0) { await env.DB.batch(stmts); stmts = []; }
  }
  if (stmts.length) await env.DB.batch(stmts);
  return { shop, orders: n, touches };
}

/** The cron: every connected store, 'recent' every 15 minutes, 'daily' once a day. One run is capped in orders. */
export async function joinTick(env, { mode = 'recent', now = Date.now() } = {}) {
  const shops = await all(env.DB.prepare(`SELECT shop FROM p_shopify WHERE act_id IS NOT NULL ORDER BY shop`).all());
  let left = mode === 'daily' ? DAILY_LIMIT * 2 : RECENT_LIMIT;
  const out = [];
  for (const { shop } of shops) {
    if (left <= 0) { out.push({ shop, deferred: 'run cap reached' }); continue; }
    try {
      const r = await joinOrders(env, { shop, mode, now, limit: Math.min(left, mode === 'daily' ? DAILY_LIMIT : RECENT_LIMIT) });
      left -= r.orders;
      if (r.orders) out.push(r);
    } catch (e) {
      console.error('join', shop, e?.message || e);
      out.push({ shop, error: String(e?.message || e) });
    }
  }
  return out;
}
