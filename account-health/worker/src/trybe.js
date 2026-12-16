/* THE TRYBE TAB (2026-11-05, Ads > Trybe): every approved creator video gets a fair test in Meta.
 *
 * Why: brands fill Trybe with approved videos and launch a fraction of them. The rest sit, the creators stop
 * posting, and the brand decides Trybe does not work. This module makes the gap visible and chases it.
 *
 * - One Trybe Brand API key per brand (a key sees one brand), kept in p_br_doc key 'trybe' like the Klaviyo key.
 *   Only its presence and date ever leave this file.
 * - Once a day the hourly tick pulls each brand's submissions and creator results into p_trybe_sub / p_trybe_creator.
 *   The API has no approval date, so `approved_seen` is the day Locus first saw the video approved (the submitted
 *   date on a brand's first sync); the 3 day clock runs from it.
 * - A video is matched to its Meta ads by `trybe=<trybe_id>` in the ad name (Trybe's own rule; its Build Ads names
 *   them that way). Sales, revenue: Triple Whale (tw_ad_attr, lastPlatformClick). Spend: Meta (ad_daily).
 * - Queue = approved videos Trybe has never seen deliver. Locus's `ads` table only holds ads that SPENT, so the sync reads
 *   every ad named `trybe=` live from Meta into p_trybe_ad. States: `not_launched` (no ad carries its id), `scheduled`
 *   (its ad set starts later), `review` / `rejected` (Meta), `off` (its ads are paused), `no_spend` (on, no delivery yet).
 *   Only `not_launched` is the backlog; the alert, the banner and the Agency view count that alone.
 * - Rebook = a creator whose ads beat the account's cost per sale and who has not posted in REBOOK_DAYS.
 * - The Slack lines are off until settings.trybeAlerts = 'on' (the Agency view has the switch); the sync runs either way.
 * - A client reads Live and Creators for its own brand, never the Queue or the Rules.
 * No em dashes in anything this posts. */
import { noDash, meter } from './buyerai.js';
import { laneBlocks, laneLines, laneWho, laneOwner, fyi } from './lane.js';
import { frameApi } from './frame.js';
import { frameProject } from './stratmake.js';
import { gall, metaActs as metaAccounts } from './metawrite.js';
import { jobOn, featureOn } from './jobflags.js';
import { LEVELS, LEVEL_NAME, BOOST_CHANNEL, LEVELUP_CHANNEL, SETUP_CHANNEL, levelFor, nextLevel, boostDays, memberCounts, nudgeDue, levelUpText, levelDownText, nudgeText, crossDue, crossText, affSets, CROSS_CAP } from './dclevels.js';

const API = 'https://api.jointrybe.com/v1';
export const STALE_DAYS = 3, REBOOK_DAYS = 14, WINDOW_DAYS = 30, REBOOK_MIN_ORDERS = 2;
const ATTR_MODEL = 'lastPlatformClick';
export const DEFAULT_RULES = [
  'Launch every approved video within 3 days of approval.',
  'Judge the ad set first. A creator ad follows the same call rules as every other ad.',
  'Wait until an ad has spent 2x the goal and run 3 days before any call.',
  'Scale: 3 or more sales at or under the goal cost per sale.',
  'Step down: 3x the goal spent with no sale, unless its ROAS beats the goal ROAS.',
  'A winner gets recut with its best line first. Keep both versions running.',
  'Rebook a creator whose ads beat the account cost per sale and who has not posted in 14 days.',
].join('\n');

const SUB_SQL = `CREATE TABLE IF NOT EXISTS p_trybe_sub (
  act_id TEXT NOT NULL, sub_id TEXT NOT NULL, trybe_id TEXT, creator_id TEXT, creator TEXT, status TEXT, media TEXT,
  program TEXT, product TEXT, angle TEXT, transcript TEXT, thumb TEXT, created_at TEXT,
  ads_count INTEGER NOT NULL DEFAULT 0, ads_first TEXT, ads_last TEXT, approved_seen TEXT, alerted TEXT, synced_at TEXT,
  PRIMARY KEY (act_id, sub_id))`;
const CR_SQL = `CREATE TABLE IF NOT EXISTS p_trybe_creator (
  act_id TEXT NOT NULL, creator_id TEXT NOT NULL, name TEXT, avatar TEXT, joined_at TEXT, last_sub_at TEXT, last_ad_day TEXT,
  earnings REAL NOT NULL DEFAULT 0, gmv REAL NOT NULL DEFAULT 0, synced_at TEXT,
  PRIMARY KEY (act_id, creator_id))`;
const AD_SQL = `CREATE TABLE IF NOT EXISTS p_trybe_ad (
  act_id TEXT NOT NULL, ad_id TEXT NOT NULL, trybe_id TEXT, name TEXT, status TEXT, adset_id TEXT, adset TEXT, campaign TEXT,
  start_time TEXT, created_time TEXT, synced_at TEXT,
  PRIMARY KEY (act_id, ad_id))`;
let made = false;
export async function ensureTrybe(env) {
  if (made) return;
  await env.DB.prepare(SUB_SQL).run();
  await env.DB.prepare(CR_SQL).run();
  await env.DB.prepare(AD_SQL).run();
  await env.DB.prepare(`CREATE INDEX IF NOT EXISTS p_trybe_ad_tid ON p_trybe_ad (act_id, trybe_id)`).run().catch(() => {});
  await env.DB.prepare(`CREATE INDEX IF NOT EXISTS p_trybe_sub_status ON p_trybe_sub (act_id, status)`).run().catch(() => {});
  made = true;
}

const safeJson = (s, fb) => { try { return s ? JSON.parse(s) : fb; } catch { return fb; } };
const day = iso => String(iso || '').slice(0, 10);
const addDays = (d, n) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const daysBetween = (a, b) => (a && b ? Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5) : null);
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const round2 = n => Math.round((+n || 0) * 100) / 100;
/** The Trybe id an ad name carries (`..._20261012_trybe=e363d8b4`), or null. */
export const trybeIdOf = name => { const m = /trybe=([0-9a-f]{8})\b/i.exec(String(name || '')); return m ? m[1].toLowerCase() : null; };
const getSetting = async (env, k) => (await env.DB.prepare(`SELECT value FROM settings WHERE key = ?1`).bind(k).first().catch(() => null))?.value ?? null;
const putSetting = (env, k, v) => env.DB.prepare(`INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(k, String(v)).run();

/* ---------- the key ---------- */
async function trybeGet(d, key, path, q = {}) {
  const u = new URL(API + path);
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== null && v !== '') u.searchParams.set(k, String(v));
  const r = await (d.xfetch || fetch)(u.toString(), { headers: { Authorization: `Bearer ${key}`, 'User-Agent': 'locus-trybe' } });
  if (r.status === 429) throw new Error('Trybe asked us to slow down. It will sync on the next run.');
  const j = await r.json().catch(() => null);
  if (!r.ok) {
    const t = j && j.error && j.error.type;
    if (r.status === 401) throw new Error('Trybe did not accept that key.');
    if (r.status === 403 && t === 'feature_not_enabled') throw new Error('The Brand API is not switched on for this brand in Trybe.');
    throw new Error(`Trybe answered ${r.status}${j && j.error && j.error.message ? `: ${j.error.message}` : ''}`);
  }
  return j;
}
async function pages(d, key, path, q, cap = 40) {
  const out = []; let after = null;
  for (let i = 0; i < cap; i++) {
    const j = await trybeGet(d, key, path, { ...q, limit: 100, after });
    out.push(...(j.data || []));
    if (!j.has_more || !j.next_cursor) break;
    after = j.next_cursor;
  }
  return out;
}
export async function keyFor(env, act) {
  const r = await env.DB.prepare(`SELECT data_json FROM p_br_doc WHERE act_id = ?1 AND line_id = '' AND key = 'trybe'`).bind(act).first().catch(() => null);
  return safeJson(r?.data_json, null);
}
/** Check the key with one real call, then keep it. Throws in plain words when Trybe refuses it. */
export async function storeKey(env, d, act, key) {
  const k = String(key || '').replace(/\s+/g, '');
  if (!/^tk_(live|test)_[\w-]{16,}$/.test(k)) throw new Error('A Trybe key starts with tk_live_ and is about 40 characters.');
  await trybeGet(d, k, '/creators', { limit: 1 });
  const verified_at = new Date().toISOString();
  await env.DB.prepare(`INSERT INTO p_br_doc (act_id, line_id, key, data_json, status, source, updated_at) VALUES (?1, '', 'trybe', ?2, 'approved', 'staff', datetime('now'))
    ON CONFLICT(act_id, line_id, key) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at`).bind(act, JSON.stringify({ key: k, verified_at })).run();
  return { verified_at };
}
export async function forgetKey(env, act) {
  await env.DB.prepare(`DELETE FROM p_br_doc WHERE act_id = ?1 AND line_id = '' AND key = 'trybe'`).bind(act).run();
}
const keyedBrands = async env => ((await env.DB.prepare(`SELECT act_id FROM p_br_doc WHERE line_id = '' AND key = 'trybe'`).all().catch(() => ({ results: [] }))).results || []).map(r => r.act_id);

/* ---------- the sync ---------- */
/* A review in flight (POST /api/trybe/review claimed the row and stamped synced_at) is kept by the sync for 10
   minutes, so a read of Trybe taken before the review landed cannot reopen the row for a second approve. The lock
   keeps its own stamp, so it runs out 10 minutes after the claim whatever the sync does. */
const REVIEW_LOCK = `p_trybe_sub.status = 'reviewing' AND p_trybe_sub.synced_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-10 minutes')`;
const UPSERT = `INSERT INTO p_trybe_sub (act_id, sub_id, trybe_id, creator_id, creator, status, media, program, product, angle, transcript, thumb, created_at, ads_count, ads_first, ads_last, approved_seen, synced_at)
  VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18)
  ON CONFLICT(act_id, sub_id) DO UPDATE SET trybe_id = excluded.trybe_id, creator_id = excluded.creator_id, creator = excluded.creator,
    status = CASE WHEN ${REVIEW_LOCK} THEN 'reviewing' ELSE excluded.status END, media = excluded.media,
    program = excluded.program, product = excluded.product, angle = excluded.angle, transcript = excluded.transcript, thumb = excluded.thumb, created_at = excluded.created_at,
    ads_count = excluded.ads_count, ads_first = excluded.ads_first, ads_last = excluded.ads_last,
    synced_at = CASE WHEN ${REVIEW_LOCK} THEN p_trybe_sub.synced_at ELSE excluded.synced_at END,
    approved_seen = CASE WHEN excluded.status = 'approved' THEN COALESCE(p_trybe_sub.approved_seen, excluded.approved_seen) ELSE NULL END`;
const CR_UPSERT = `INSERT INTO p_trybe_creator (act_id, creator_id, name, avatar, joined_at, last_sub_at, last_ad_day, earnings, gmv, synced_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
  ON CONFLICT(act_id, creator_id) DO UPDATE SET name = excluded.name, avatar = excluded.avatar, joined_at = excluded.joined_at, last_sub_at = excluded.last_sub_at, last_ad_day = excluded.last_ad_day,
    earnings = excluded.earnings, gmv = excluded.gmv, synced_at = excluded.synced_at`;
async function runAll(env, stmts) {
  if (env.DB.batch) { for (let i = 0; i < stmts.length; i += 50) await env.DB.batch(stmts.slice(i, i + 50)); }
  else for (const s of stmts) await s.run();
}
/** One brand: every submission and 90 days of creator results into D1. Returns the counts. */
export async function syncBrand(env, d, act, { today } = {}) {
  await ensureTrybe(env);
  const k = await keyFor(env, act);
  if (!k || !k.key) throw new Error('No Trybe key for this brand yet.');
  today = today || (d.centralDate ? d.centralDate() : new Date().toISOString().slice(0, 10));
  const now = new Date().toISOString();
  const first = !(await env.DB.prepare(`SELECT 1 AS x FROM p_trybe_sub WHERE act_id = ?1 LIMIT 1`).bind(act).first().catch(() => null));
  const subs = await pages(d, k.key, '/submissions', {});
  await runAll(env, subs.map(s => env.DB.prepare(UPSERT).bind(act, s.id, s.trybe_id || null, s.creator?.id || null, s.creator?.name || null, s.status || null, s.media_type || null,
    s.program?.name || null, (s.products || []).map(p => p.name).filter(Boolean).join(', ') || null, (s.angles || [])[0]?.name || null, clip(s.transcript?.text, 2000) || null,
    s.thumbnail_url || null, s.created_at || null, +(s.ads?.count || 0), s.ads?.first_day || null, s.ads?.last_day || null,
    s.status === 'approved' ? (first ? day(s.created_at) || today : today) : null, now)));
  const perf = await pages(d, k.key, '/creator-performance', { start_date: addDays(today, -90), end_date: addDays(today, -1), active_only: 'true', sort_by: 'spend' }, 20);
  await runAll(env, perf.map(p => env.DB.prepare(CR_UPSERT).bind(act, p.creator?.id, p.creator?.name || null, p.creator?.avatar_url || null, p.creator?.joined_at || null,
    p.activity?.last_submission_at || null, p.activity?.last_ad_day || null, (p.performance?.earnings_cents || 0) / 100, (p.performance?.trybe_gmv_cents || 0) / 100, now)));
  /* Every Meta ad named trybe=, spent or not (Locus's own ads table only knows ads that spent). A failed read keeps the last one. */
  let metaAds = null, metaErr = null;
  try { metaAds = await readMetaAds(env, d, act); } catch (e) { metaErr = e.message; }
  if (metaAds) {
    await env.DB.prepare(`DELETE FROM p_trybe_ad WHERE act_id = ?1`).bind(act).run();
    await runAll(env, metaAds.filter(a => trybeIdOf(a.name)).map(a => env.DB.prepare(`INSERT OR REPLACE INTO p_trybe_ad (act_id, ad_id, trybe_id, name, status, adset_id, adset, campaign, start_time, created_time, synced_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)`)
      .bind(act, String(a.id), trybeIdOf(a.name), a.name || null, a.effective_status || a.status || null, a.adset?.id || a.adset_id || null, a.adset?.name || null, a.campaign?.name || null, a.adset?.start_time || null, a.created_time || null, now)));
  }
  const out = { at: now, subs: subs.length, creators: perf.length, meta_ads: metaAds ? metaAds.length : null, ...(metaErr ? { meta_error: metaErr } : {}) };
  await putSetting(env, `trybeSync:${act}`, JSON.stringify(out));
  return out;
}

/** The brand's Meta ads whose name carries a Trybe id, live. `d.metaAds` replaces the Graph read in tests. */
async function readMetaAds(env, d, act) {
  if (d.metaAds) return d.metaAds(env, act);
  const out = [];
  for (const m of await metaAccounts(env, act)) {
    const fields = 'id,name,effective_status,created_time,adset{id,name,start_time},campaign{name}';
    /* Meta filters by name for us; if it refuses the filter, read every ad and keep the ones named trybe=. */
    const rows = await gall(d, env, `${m.act}/ads`, { fields, filtering: JSON.stringify([{ field: 'name', operator: 'CONTAIN', value: 'trybe=' }]), limit: '200' }, 15)
      .catch(() => gall(d, env, `${m.act}/ads`, { fields, limit: '300' }, 20));
    out.push(...rows.filter(a => trybeIdOf(a.name)));
  }
  return out;
}
const ON = new Set(['ACTIVE']), REVIEW = new Set(['PENDING_REVIEW', 'IN_PROCESS', 'PREAPPROVED', 'PENDING_BILLING_INFO']), REJECTED = new Set(['DISAPPROVED', 'WITH_ISSUES']);
/** Where a never-delivered video stands, from its Meta ads. */
export function queueState(ads, nowIso) {
  if (!ads || !ads.length) return 'not_launched';
  if (ads.some(a => ON.has(a.status))) return ads.every(a => !ON.has(a.status) || (a.start_time && a.start_time > nowIso)) ? 'scheduled' : 'no_spend';
  if (ads.some(a => REVIEW.has(a.status))) return 'review';
  if (ads.every(a => REJECTED.has(a.status))) return 'rejected';
  return 'off';
}
/* ---------- the read ---------- */
async function metaActs(env, act) {
  const r = (await env.DB.prepare(`SELECT external_id FROM connections WHERE brand_id = ?1 AND kind = 'meta'`).bind(act).all().catch(() => ({ results: [] }))).results || [];
  return [...new Set([act, ...r.map(x => x.external_id)].filter(Boolean))];
}
const portalOf = subs => { for (const s of subs) { const m = /\/brands\/([0-9a-f-]{36})\//.exec(s.thumb || ''); if (m) return `https://jointrybe.com/brand?b=${m[1]}`; } return 'https://jointrybe.com/brand'; };

/** Everything the Trybe tab shows for one brand. `client` trims it to Live and Creators. */
export async function trybeView(env, d, act, { client = false, today } = {}) {
  await ensureTrybe(env);
  today = today || (d.centralDate ? d.centralDate() : new Date().toISOString().slice(0, 10));
  const from = addDays(today, -(WINDOW_DAYS - 1));
  const k = await keyFor(env, act);
  const sync = safeJson(await getSetting(env, `trybeSync:${act}`), null);
  const subs = (await env.DB.prepare(`SELECT * FROM p_trybe_sub WHERE act_id = ?1`).bind(act).all()).results || [];
  const approved = subs.filter(s => s.status === 'approved');
  const acts = await metaActs(env, act);
  const ph = acts.map((_, i) => `?${i + 1}`).join(', ');
  /* The Meta ads that carry a Trybe id, their 30 day spend, and the account's 30 day spend. */
  const ads = (await env.DB.prepare(`SELECT ad_id, name, status, adset, campaign, start_time, created_time FROM p_trybe_ad WHERE act_id = ?1`).bind(act).all().catch(() => ({ results: [] }))).results || [];
  const spendRows = (await env.DB.prepare(`SELECT ad_id, SUM(spend) AS spend FROM ad_daily WHERE act_id IN (${ph}) AND date >= ?${acts.length + 1} GROUP BY ad_id`).bind(...acts, from).all().catch(() => ({ results: [] }))).results || [];
  const twRows = (await env.DB.prepare(`SELECT ad_id, SUM(revenue) AS revenue, SUM(orders) AS orders FROM tw_ad_attr WHERE act_id = ?1 AND model = ?2 AND date >= ?3 AND (platform = 'meta' OR platform IS NULL) GROUP BY ad_id`)
    .bind(act, ATTR_MODEL, from).all().catch(() => ({ results: [] }))).results || [];
  const spendOf = new Map(spendRows.map(r => [String(r.ad_id), +r.spend || 0]));
  const twOf = new Map(twRows.map(r => [String(r.ad_id), { revenue: +r.revenue || 0, orders: +r.orders || 0 }]));
  const acctSpend = spendRows.reduce((s, r) => s + (+r.spend || 0), 0), acctOrders = twRows.reduce((s, r) => s + (+r.orders || 0), 0);
  const acctCpa = acctOrders > 0 ? acctSpend / acctOrders : null;

  const byId = new Map();   // trybe_id -> { ads, on, spend, orders, revenue }
  for (const a of ads) {
    const id = trybeIdOf(a.name); if (!id) continue;
    const g = byId.get(id) || { ads: 0, on: 0, spend: 0, orders: 0, revenue: 0, list: [] };
    g.list.push(a);
    const tw = twOf.get(String(a.ad_id)) || { revenue: 0, orders: 0 };
    g.ads++; if (a.status === 'ACTIVE') g.on++;
    g.spend += spendOf.get(String(a.ad_id)) || 0; g.orders += tw.orders; g.revenue += tw.revenue;
    byId.set(id, g);
  }
  const row = s => ({ sub_id: s.sub_id, trybe_id: s.trybe_id, creator_id: s.creator_id, creator: s.creator || 'Creator', product: s.product || '', program: s.program || '', angle: s.angle || '', thumb: s.thumb || null, media: s.media });
  const where = g => { const a = (g.list || []).find(x => x.status === 'ACTIVE') || (g.list || [])[0]; return a ? { adset: a.adset || '', campaign: a.campaign || '', ad_id: a.ad_id ? String(a.ad_id) : null } : {}; };
  const num = g => ({ ads: g.ads, on: g.on, spend: round2(g.spend), orders: round2(g.orders), revenue: round2(g.revenue), cpa: g.orders > 0 ? round2(g.spend / g.orders) : null, roas: g.spend > 0 ? round2(g.revenue / g.spend) : null });

  /* Live: approved videos whose ads spent in the window. */
  const live = approved.filter(s => (byId.get(s.trybe_id) || {}).spend > 0)
    .map(s => ({ ...row(s), ...num(byId.get(s.trybe_id)), ...where(byId.get(s.trybe_id)), line: clip(s.transcript, 220), transcript: client ? undefined : s.transcript || '' }))
    .sort((a, b) => b.spend - a.spend);

  /* Creators: the live rows rolled up, with Trybe's own activity dates. */
  const crs = new Map(((await env.DB.prepare(`SELECT * FROM p_trybe_creator WHERE act_id = ?1`).bind(act).all()).results || []).map(c => [c.creator_id, c]));
  const lastSub = new Map();
  for (const s of subs) { const cur = lastSub.get(s.creator_id); if (s.created_at && (!cur || s.created_at > cur)) lastSub.set(s.creator_id, s.created_at); }
  const agg = new Map();
  for (const v of live) {
    const g = agg.get(v.creator_id) || { creator_id: v.creator_id, name: v.creator, videos: 0, ads: 0, on: 0, spend: 0, orders: 0, revenue: 0 };
    g.videos++; g.ads += v.ads; g.on += v.on; g.spend += v.spend; g.orders += v.orders; g.revenue += v.revenue;
    agg.set(v.creator_id, g);
  }
  const made = new Map();
  for (const s of approved) made.set(s.creator_id, (made.get(s.creator_id) || 0) + 1);
  const creators = [...agg.values()].map(g => {
    const c = crs.get(g.creator_id) || {}, last = day(lastSub.get(g.creator_id) || c.last_sub_at), quiet = daysBetween(last, today);
    const n = num(g);
    const beats = acctCpa != null && n.cpa != null && n.orders >= REBOOK_MIN_ORDERS && n.cpa <= acctCpa;
    return { creator_id: g.creator_id, name: g.name, avatar: c.avatar || null, videos: g.videos, approved: made.get(g.creator_id) || g.videos, ...n, last_video: last || null, quiet_days: quiet,
      beats, rebook: beats && quiet != null && quiet >= REBOOK_DAYS, ...(client ? {} : { earnings: round2(c.earnings) }) };
  }).sort((a, b) => b.revenue - a.revenue || b.spend - a.spend);

  const account = { spend: round2(acctSpend), orders: round2(acctOrders), cpa: acctCpa != null ? round2(acctCpa) : null, days: WINDOW_DAYS,
    trybe_spend: round2(live.reduce((s, v) => s + v.spend, 0)), trybe_orders: round2(live.reduce((s, v) => s + v.orders, 0)) };
  account.share = account.spend > 0 ? round2(account.trybe_spend / account.spend) : null;
  account.trybe_cpa = account.trybe_orders > 0 ? round2(account.trybe_spend / account.trybe_orders) : null;
  if (client) return { act, has_key: !!(k && k.key), synced_at: sync?.at || null, account, live, creators, counts: { live: live.length, creators: creators.length } };

  /* Queue: approved, and Trybe has never seen it deliver. Oldest approval first, then the creator's sales. */
  const sold = new Map(creators.map(c => [c.creator_id, c.orders]));
  const nowIso = new Date().toISOString();
  const queue = approved.filter(s => !(+s.ads_count > 0) && !((byId.get(s.trybe_id) || {}).spend > 0)).map(s => {
    const g = byId.get(s.trybe_id);
    const launched = g ? day(g.list.map(a => a.created_time || '').sort().pop()) : null;
    return { ...row(s), state: queueState(g && g.list, nowIso), meta_ads: g ? g.ads : 0, meta_on: g ? g.on : 0, ...(g ? where(g) : {}), launched, launched_days: launched ? daysBetween(launched, today) : null, starts: g ? day(g.list.map(a => a.start_time || '').sort().pop()) || null : null, approved_seen: s.approved_seen || null,
      days: daysBetween(s.approved_seen || day(s.created_at), today) ?? 0, submitted: day(s.created_at), line: clip(s.transcript, 220), creator_orders: sold.get(s.creator_id) || 0 };
  }).sort((a, b) => b.days - a.days || b.creator_orders - a.creator_orders);
  const waiting = queue.filter(q => q.state === 'not_launched');
  const stale = waiting.filter(q => q.days >= STALE_DAYS);
  return { act, has_key: !!(k && k.key), key_at: k?.verified_at || null, synced_at: sync?.at || null, portal: portalOf(subs), stale_days: STALE_DAYS, rebook_days: REBOOK_DAYS,
    account, queue, live, creators, rules: (await getSetting(env, `trybeRules:${act}`)) || DEFAULT_RULES, rules_default: !(await getSetting(env, `trybeRules:${act}`)),
    counts: { approved: approved.length, queue: queue.length, not_launched: waiting.length, no_spend: queue.filter(q => q.state === 'no_spend').length, other: queue.filter(q => !['not_launched', 'no_spend'].includes(q.state)).length,
      stale: stale.length, oldest: waiting.length ? Math.max(...waiting.map(q => q.days)) : 0, live: live.length, creators: creators.length, rebook: creators.filter(c => c.rebook).length,
      pending: subs.filter(s => s.status === 'pending').length, revision: subs.filter(s => s.status === 'revision_requested').length } };
}

/* ---------- the scorecard (2026-11-05, Cole: "how am I supposed to analyze this?") ----------
   One row per creator program, for the last 7 and 30 days: creator ad spend (Meta), sales and orders (Triple Whale,
   lastPlatformClick), cost per sale against the brand's goal, videos in / approved / launched, winners (videos with a
   sale), active creators and Discord members. Lucky runs its own creator app: its row comes from the app's summary feed,
   re-priced against our own Triple Whale rows so every brand is judged on one model. */
/* `model`: 'tw' (default, Triple Whale lastPlatformClick, the standard) or 'meta' (Meta's own purchases, a second opinion). */
async function creatorMoney(env, act, ids, from, model = 'tw') {
  const out = { spend: 0, orders: 0, revenue: 0, byAd: new Map() };
  if (!ids.length) return out;
  const acts = await metaActs(env, act);
  const bump = (id, k, v) => { const g = out.byAd.get(id) || { spend: 0, orders: 0 }; g[k] += v; out.byAd.set(id, g); };
  for (let i = 0; i < ids.length; i += 60) {
    const chunk = ids.slice(i, i + 60);
    const ph = chunk.map((_, j) => `?${j + 2}`).join(', ');
    const aph = acts.map((_, j) => `?${chunk.length + 2 + j}`).join(', ');
    const sp = (await env.DB.prepare(`SELECT ad_id, SUM(spend) AS spend, SUM(purchases) AS orders, SUM(revenue) AS revenue FROM ad_daily WHERE date >= ?1 AND ad_id IN (${ph}) AND act_id IN (${aph}) GROUP BY ad_id`)
      .bind(from, ...chunk, ...acts).all().catch(() => ({ results: [] }))).results || [];
    const tw = model === 'meta' ? sp : ((await env.DB.prepare(`SELECT ad_id, SUM(orders) AS orders, SUM(revenue) AS revenue FROM tw_ad_attr WHERE date >= ?1 AND ad_id IN (${ph}) AND act_id = ?${chunk.length + 2} AND model = ?${chunk.length + 3} AND (platform = 'meta' OR platform IS NULL) GROUP BY ad_id`)
      .bind(from, ...chunk, act, ATTR_MODEL).all().catch(() => ({ results: [] }))).results || []);
    for (const r of sp) { out.spend += +r.spend || 0; bump(String(r.ad_id), 'spend', +r.spend || 0); }
    for (const r of tw) { out.orders += +r.orders || 0; out.revenue += +r.revenue || 0; bump(String(r.ad_id), 'orders', +r.orders || 0); }
  }
  return out;
}
const sideOf = (m, goal) => ({ spend: round2(m.spend), orders: round2(m.orders), sales: round2(m.revenue), cpa: m.orders > 0 ? round2(m.spend / m.orders) : null,
  roas: m.spend > 0 ? round2(m.revenue / m.spend) : null, goal_cpa: goal || null, on_goal: goal && m.orders > 0 ? m.spend / m.orders <= goal : null });
async function discordMembers(env, act) {
  try {
    const row = k => env.DB.prepare(`SELECT data_json FROM p_br_doc WHERE act_id = ?1 AND line_id = '' AND key = 'discord'`).bind(k).first();
    const [a, b] = await Promise.all([row('agency'), row(act)]);
    const tok = (safeJson(a?.data_json, {}) || {}).token, gid = (safeJson(b?.data_json, {}) || {}).guild_id;
    if (!tok || !gid) return null;
    const r = await fetch(`https://discord.com/api/v10/guilds/${gid}?with_counts=true`, { headers: { Authorization: `Bot ${tok}` } });
    if (!r.ok) return null;
    const g = await r.json();
    return Math.max(0, (+g.approximate_member_count || 0) - 2);   // minus the owner and the bot
  } catch { return null; }
}
const dayOf = x => String(x || '').slice(0, 10);
async function brandCard(env, b, today, model = 'tw') {
  const f7 = addDays(today, -6), f30 = addDays(today, -29);
  const goal = +b.target_cpa || null;
  const subs = (await env.DB.prepare(`SELECT trybe_id, creator_id, status, created_at, approved_seen, ads_count FROM p_trybe_sub WHERE act_id = ?1`).bind(b.act_id).all()).results || [];
  const ads = (await env.DB.prepare(`SELECT ad_id, name, created_time FROM p_trybe_ad WHERE act_id = ?1`).bind(b.act_id).all().catch(() => ({ results: [] }))).results || [];
  const ids = ads.map(a => String(a.ad_id));
  const [m7, m30, dc] = await Promise.all([creatorMoney(env, b.act_id, ids, f7, model), creatorMoney(env, b.act_id, ids, f30, model), discordMembers(env, b.act_id)]);
  const vid = new Map();   // trybe id -> orders in 7 days
  for (const a of ads) { const id = trybeIdOf(a.name); if (!id) continue; vid.set(id, (vid.get(id) || 0) + ((m7.byAd.get(String(a.ad_id)) || {}).orders || 0)); }
  const launched = from => new Set(ads.filter(a => dayOf(a.created_time) >= from).map(a => trybeIdOf(a.name)).filter(Boolean)).size;
  const side = (m, from) => ({ ...sideOf(m, goal), videos_in: subs.filter(s => dayOf(s.created_at) >= from).length,
    approved: subs.filter(s => s.status === 'approved' && dayOf(s.approved_seen) >= from).length, launched: launched(from) });
  const withAds = new Set(ads.map(a => trybeIdOf(a.name)).filter(Boolean));
  return { act_id: b.act_id, name: b.name, source: 'trybe', last_7: { ...side(m7, f7), winners: [...vid.values()].filter(n => n > 0).length }, last_30: side(m30, f30),
    creators_active: new Set(subs.filter(s => dayOf(s.created_at) >= f30).map(s => s.creator_id)).size, discord: dc,
    waiting: subs.filter(s => s.status === 'approved' && !(+s.ads_count > 0) && !withAds.has(s.trybe_id)).length };
}
async function luckyCard(env, b, today, model = 'tw') {
  const base = { act_id: b.act_id, name: b.name, source: 'lucky_app' };
  if (!env.LUCKY_PROGRAM_KEY) return { ...base, error: 'The Lucky app key is not set in Locus yet.' };
  let j;
  try {
    const r = await fetch('https://creators.luckygolf.com/api/stats/program-summary', { headers: { Authorization: `Bearer ${env.LUCKY_PROGRAM_KEY}` } });
    if (!r.ok) return { ...base, error: `The Lucky app answered ${r.status}.` };
    j = await r.json();
  } catch { return { ...base, error: 'Could not reach the Lucky app.' }; }
  const goal = +b.target_cpa || null;
  const ids = (j.ad_ids || []).map(a => String(a.ad_id)).filter(Boolean);
  const [m7, m30] = await Promise.all([creatorMoney(env, b.act_id, ids, addDays(today, -6), model), creatorMoney(env, b.act_id, ids, addDays(today, -29), model)]);
  /* Our own Triple Whale rows first (the same model as every brand); the app's own figure only when we have none. */
  const pick = (m, w) => (m.orders > 0 || m.spend > 0) ? sideOf(m, goal) : sideOf({ spend: +w.creator_ad_spend || 0, orders: +w.creator_ad_orders || 0, revenue: +w.creator_ad_sales || 0 }, goal);
  const w7 = j.last_7_days || {}, w30 = j.last_30_days || {};
  return { ...base,
    last_7: { ...pick(m7, w7), videos_in: w7.videos_submitted ?? null, approved: w7.videos_approved ?? null, launched: w7.ads_launched ?? null, winners: [...m7.byAd.values()].filter(x => x.orders > 0).length },
    last_30: { ...pick(m30, w30), videos_in: w30.videos_submitted ?? null, approved: w30.videos_approved ?? null, launched: w30.ads_launched ?? null },
    creators_active: j.creators?.active ?? null, levels: j.creators?.by_level || null, discord: j.discord_members ?? null, new_joins_7: w7.new_joins ?? null,
    payouts_owed: j.payouts?.owed ?? null, notes: (j.notes || []).slice(0, 3) };
}
export async function trybeScorecard(env, d, brands, { today, model = 'tw' } = {}) {
  model = model === 'meta' ? 'meta' : 'tw';
  await ensureTrybe(env);
  today = today || (d.centralDate ? d.centralDate() : new Date().toISOString().slice(0, 10));
  const keyed = new Set(await keyedBrands(env));
  const goals = new Map(((await env.DB.prepare(`SELECT id, target_cpa FROM brands`).all().catch(() => ({ results: [] }))).results || []).map(r => [r.id, r.target_cpa]));
  const list = brands.map(b => ({ ...b, target_cpa: goals.get(b.act_id) }));
  const cards = await Promise.all(list.map(b => b.act_id === 'brand_lucky_golf' ? luckyCard(env, b, today, model)
    : keyed.has(b.act_id) ? brandCard(env, b, today, model).catch(e => ({ act_id: b.act_id, name: b.name, source: 'trybe', error: e.message })) : null));
  return { today, model, cards: cards.filter(Boolean).filter(c => c.error || (c.last_30 && (c.last_30.spend > 0 || c.last_30.videos_in > 0))) };
}

/* ---------- the week (2026-11-05): the live counts behind Ads > Trybe > This week ----------
   Per program: videos waiting for review, approved but not launched, creator messages nobody answered in Discord.
   Lucky comes from its own app. Cheap enough to load on open: D1 counts plus one Discord read per server. */
async function discordWaiting(env, act) {
  try {
    const [a, b] = await Promise.all([dcDoc(env, 'agency'), dcDoc(env, act)]);
    if (!a?.token || !b?.guild_id || !b.channels) return null;
    const H = { Authorization: `Bot ${a.token}` };
    const g = await (await fetch(`${DC_API}/guilds/${b.guild_id}`, { headers: H })).json().catch(() => ({}));
    const team = new Set([g.owner_id, ...(b.team_ids || [])].filter(Boolean));
    let n = 0;
    for (const name of ['questions', 'feedback-before-upload', 'vip']) {
      const id = b.channels[name]; if (!id) continue;
      const rows = ((await (await fetch(`${DC_API}/channels/${id}/messages?limit=50`, { headers: H })).json().catch(() => [])) || []);
      if (!Array.isArray(rows)) continue;
      const list = rows.slice().reverse(), staff = m => m.webhook_id || m.author?.bot || team.has(m.author?.id);
      let last = -1; list.forEach((m, i) => { if (staff(m)) last = i; });
      n += list.filter((m, i) => !staff(m) && i > last).length;
    }
    return n;
  } catch { return null; }
}
/* ---------- the creator report (2026-12-14, Agency > Creators, step 3 of Cole's morning) ----------
   One brand's day: the Discord messages nobody on the team answered (the same test as discordWaiting, but the
   messages themselves), the videos waiting, and three creators worth a word today with a drafted line. Read only:
   answering goes through /api/trybe/discord-say, "Sent" through /api/trybe/followups/sent, both on Cole's tap.
   A question marked "Already answered" is kept in settings trybeAnswered:<act>:<message id> and drops off. */
export async function discordOpen(env, act) {
  const [a, b] = await Promise.all([dcDoc(env, 'agency'), dcDoc(env, act)]);
  if (!a?.token || !b?.guild_id || !b.channels) return null;
  const H = { Authorization: `Bot ${a.token}` };
  const g = await (await fetch(`${DC_API}/guilds/${b.guild_id}`, { headers: H })).json().catch(() => ({}));
  const team = new Set([g.owner_id, ...(b.team_ids || [])].filter(Boolean));
  const done = new Set(((await env.DB.prepare(`SELECT key FROM settings WHERE key LIKE ?1`).bind(`trybeAnswered:${act}:%`).all().catch(() => ({ results: [] }))).results || []).map(r => r.key.split(':').pop()));
  const out = [];
  for (const name of ['questions', 'feedback-before-upload', 'vip']) {
    const id = b.channels[name]; if (!id) continue;
    const rows = ((await (await fetch(`${DC_API}/channels/${id}/messages?limit=50`, { headers: H })).json().catch(() => [])) || []);
    if (!Array.isArray(rows)) continue;
    const list = rows.slice().reverse(), staff = m => m.webhook_id || m.author?.bot || team.has(m.author?.id);
    let last = -1; list.forEach((m, i) => { if (staff(m)) last = i; });
    for (const m of list.filter((m, i) => !staff(m) && i > last && !done.has(m.id)))
      out.push({ id: m.id, channel: name, who: m.author?.global_name || m.author?.username || 'A creator', at: m.timestamp, text: clip(m.content, 600),
        link: `https://discord.com/channels/${b.guild_id}/${id}/${m.id}` });
  }
  return out.sort((x, y) => String(x.at).localeCompare(String(y.at)));
}
const TODAY_TEXT = {
  new: (f, b, x) => `Hey ${f}, welcome to the ${b} creators! Glad you're here. ${x.hub ? `Here's what to film this week: ${x.hub}` : 'Ask me anything about your first video.'}`,
  posted: (f, b, x) => `Hey ${f}, thanks for the new ${x.product ? `${x.product} ` : ''}video! ${x.pending ? 'We will look at it today.' : 'Nice one.'}`,
  approved: (f, b, x) => `Hey ${f}, your ${x.product ? `${x.product} ` : ''}video is approved 🙌 Want to make another one like it? ${x.hub ? `Ideas: ${x.hub}` : ''}`.trim(),
};
export async function creatorToday(env, d, brand, { today } = {}) {
  await ensureTrybe(env);
  today = today || (d.centralDate ? d.centralDate() : new Date().toISOString().slice(0, 10));
  const act = brand.act_id;
  const amb = await env.DB.prepare(`SELECT slug, display_name FROM p_amb_brand WHERE act_id = ?1`).bind(act).first().catch(() => null);
  const name = amb?.display_name || brand.name;
  const hub = amb?.slug ? `https://mobiuslocus.com/angles/${amb.slug}/` : '';
  const [all, questions, follow] = await Promise.all([
    trybeAll(env, d, [brand], { today }).catch(() => ({ brands: [] })),
    discordOpen(env, act).catch(() => null),
    trybeFollowups(env, d, act, { today }).catch(e => ({ error: e.message })),
  ]);
  const t = (all.brands || [])[0] || {};
  const old = await env.DB.prepare(`SELECT COUNT(*) AS n FROM p_trybe_sub WHERE act_id = ?1 AND status = 'pending' AND created_at <= ?2`).bind(act, addDays(today, -2)).first().catch(() => null);
  const sent = new Map(((await env.DB.prepare(`SELECT key, value FROM settings WHERE key LIKE ?1`).bind(`trybeFollow:${act}:%`).all().catch(() => ({ results: [] }))).results || []).map(r => [r.key.split(':').pop(), r.value]));
  const snoozed = id => { const at = sent.get(id); return at && daysBetween(at, today) < FOLLOW_SNOOZE; };
  const crs = new Map(((await env.DB.prepare(`SELECT creator_id, name, avatar, joined_at FROM p_trybe_creator WHERE act_id = ?1`).bind(act).all().catch(() => ({ results: [] }))).results || []).map(c => [c.creator_id, c]));
  const people = [], used = new Set();
  const add = (kind, id, nm, x, msg) => {
    if (!id || used.has(id) || snoozed(id)) return false;
    used.add(id); const f = firstName(nm);
    people.push({ kind, creator_id: id, name: nm, first: f, avatar: crs.get(id)?.avatar || null, ...x, message: noDash(msg || TODAY_TEXT[kind](f, name, { ...x, hub })) });
    return true;
  };
  /* 1. New: joined the Discord or Trybe in the last 7 days, newest first. */
  const dcJoins = (await env.DB.prepare(`SELECT creator_id, name, joined_at FROM p_dc_member WHERE act_id = ?1 AND removed_at IS NULL AND joined_at >= ?2 ORDER BY joined_at DESC LIMIT 10`).bind(act, addDays(today, -7)).all().catch(() => ({ results: [] }))).results || [];
  const joins = [...dcJoins, ...[...crs.values()].filter(c => c.joined_at && day(c.joined_at) >= addDays(today, -7)).sort((a, z) => String(z.joined_at).localeCompare(String(a.joined_at)))];
  for (const j of joins) if (add('new', j.creator_id, crs.get(j.creator_id)?.name || j.name, { since: day(j.joined_at) })) break;
  /* 2. Just posted: the newest video in the last 3 days. */
  const subs = (await env.DB.prepare(`SELECT creator_id, creator, status, product, created_at, approved_seen FROM p_trybe_sub WHERE act_id = ?1 AND created_at >= ?2 ORDER BY created_at DESC LIMIT 20`).bind(act, addDays(today, -3)).all().catch(() => ({ results: [] }))).results || [];
  for (const s of subs) if (add('posted', s.creator_id, s.creator, { since: day(s.created_at), pending: s.status === 'pending', product: shortProduct(s.product || '') })) break;
  /* 3. Selling and quiet (the follow-up list), else the newest approval. */
  const sold = (follow && follow.sold) || [];
  let third = false;
  for (const s of sold) if ((third = add('sold', s.creator_id, s.name, { days: s.days, product: s.product }, s.message))) break;
  if (!third) {
    const ap = (await env.DB.prepare(`SELECT creator_id, creator, product, approved_seen FROM p_trybe_sub WHERE act_id = ?1 AND status = 'approved' AND approved_seen >= ?2 ORDER BY approved_seen DESC LIMIT 20`).bind(act, addDays(today, -7)).all().catch(() => ({ results: [] }))).results || [];
    for (const s of ap) if ((third = add('approved', s.creator_id, s.creator, { since: day(s.approved_seen), product: shortProduct(s.product || '') }))) break;
  }
  if (!third) for (const q of (follow && follow.quiet) || []) if (add('quiet', q.creator_id, q.name, { days: q.days }, q.message)) break;
  /* The desk (2026-12-14, Cole approved mock v3): the videos themselves, one nudge list, the sample goal. */
  const pend = (await env.DB.prepare(`SELECT sub_id, creator_id, creator, product, angle, media, thumb, transcript, created_at FROM p_trybe_sub WHERE act_id = ?1 AND status = 'pending' ORDER BY created_at ASC LIMIT ?2`).bind(act, DESK_VIDEOS).all().catch(() => ({ results: [] }))).results || [];
  const sug = new Map(((await env.DB.prepare(`SELECT key, value FROM settings WHERE key LIKE ?1`).bind(`trybeSuggest:${act}:%`).all().catch(() => ({ results: [] }))).results || []).map(r => [r.key.split(':').pop(), safeJson(r.value, null)]));
  const items = pend.map(x => ({ id: x.sub_id, creator_id: x.creator_id, creator: x.creator || 'Creator', first: firstName(x.creator || ''), product: shortProduct(x.product || ''), angle: x.angle || '',
    media: x.media || null, thumb: x.thumb || null, line: clip(x.transcript, 300), created_at: x.created_at, days: x.created_at ? daysBetween(day(x.created_at), today) : null, ai: sug.get(x.sub_id) || null }));
  const f = follow && !follow.error ? follow : null;
  const nudge = (kind, x, why) => ({ kind, creator_id: x.creator_id, name: x.name, first: x.first, avatar: x.avatar || null, days: x.days ?? null, product: x.product || '', why, message: x.message });
  const recentOwe = (f?.sample || []).filter(x => (x.days ?? 999) <= SAMPLE_RECENT), oldOwe = (f?.sample || []).length - recentOwe.length;
  const nudges = f ? [
    ...f.sold.map(x => nudge('sold', x, `Sold before, quiet ${x.days} days`)),
    ...recentOwe.map(x => nudge('sample', x, `Got a sample, video ${x.days > 0 ? `${x.days} days late` : 'due'}`)),
    ...f.quiet.map(x => nudge('quiet', x, `Approved before, no new video in ${x.days} days`)),
  ].slice(0, DESK_NUDGES) : [];
  if (Array.isArray(questions) && questions.length) {
    const dr = new Map(((await env.DB.prepare(`SELECT key, value FROM settings WHERE key LIKE ?1`).bind(`trybeDraft:${act}:%`).all().catch(() => ({ results: [] }))).results || []).map(r => [r.key.split(':').pop(), safeJson(r.value, null)]));
    for (const q of questions) q.ai = dr.get(q.id) || null;
  }
  const cfg = safeJson(await getSetting(env, `trybeSamples:${act}`)) || {};
  return { act, name, today, hub, questions, discord: questions != null, mobius_only: true,
    videos: { review: +t.pending || 0, review_old: +(old?.n) || 0, launch: +t.queue || 0, launch_stale: +t.stale || 0, oldest: +t.oldest || 0, items },
    people: people.slice(0, 3), nudges, nudges_more: f ? Math.max(0, f.sold.length + recentOwe.length + f.quiet.length - DESK_NUDGES) : 0, sample_old: Math.max(0, oldOwe),
    samples: { goal: +cfg.goal || 0, mailer: cfg.mailer === 'us' ? 'us' : cfg.mailer === 'brand' ? 'brand' : null, month: f?.samples_month ?? null, month_label: today.slice(0, 7) },
    portal: f?.portal || null, follow_error: follow?.error || null };
}
const DESK_VIDEOS = 12, DESK_NUDGES = 8, SAMPLE_RECENT = 45;
/* Locus's read of a pending video (2026-12-14): approve or send back, one line why, and a send-back note drafted.
   Haiku 4.5 on the cover frame + transcript, about a fifth of a cent. A SUGGESTION only: Cole taps. Kept per video in
   settings trybeSuggest:<act>:<sub id>. Never reject: sending back keeps the creator's score. */
const SUGGEST_SCHEMA = { type: 'object', additionalProperties: false, required: ['verdict', 'why', 'note'], properties: {
  verdict: { type: 'string', enum: ['approve', 'changes'] }, why: { type: 'string' }, note: { type: 'string' } } };
export async function suggestVideos(env, d, act, { ids = null, max = 4 } = {}) {
  await ensureTrybe(env);
  if (!env.ANTHROPIC_API_KEY) throw new Error('No model key on this worker.');
  const brand = (await env.DB.prepare(`SELECT display_name FROM p_amb_brand WHERE act_id = ?1`).bind(act).first().catch(() => null))?.display_name || act;
  const rows = (await env.DB.prepare(`SELECT sub_id, creator, product, angle, media, thumb, transcript FROM p_trybe_sub WHERE act_id = ?1 AND status = 'pending' ORDER BY created_at ASC LIMIT 30`).bind(act).all()).results || [];
  const done = new Set(((await env.DB.prepare(`SELECT key FROM settings WHERE key LIKE ?1`).bind(`trybeSuggest:${act}:%`).all().catch(() => ({ results: [] }))).results || []).map(r => r.key.split(':').pop()));
  const todo = rows.filter(r => (ids ? ids.includes(r.sub_id) : true) && !done.has(r.sub_id)).slice(0, max);
  const out = [];
  for (const r of todo) {
    const text = `Brand: ${brand}. Creator: ${r.creator || 'a creator'}. Product: ${r.product || 'not named'}. Angle: ${r.angle || 'none'}. Media: ${r.media || 'video'}.\nTranscript: ${clip(r.transcript, 2500) || '(none)'}`;
    const ask = async withImg => {
      const content = [...(withImg && /^https:\/\//.test(r.thumb || '') ? [{ type: 'image', source: { type: 'url', url: r.thumb } }] : []), { type: 'text', text }];
      const res = await (d.xfetch || fetch)('https://api.anthropic.com/v1/messages', { method: 'POST',
        headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model: SUGGEST_MODEL, max_tokens: 600, system: SUGGEST_SYSTEM, output_config: { format: { type: 'json_schema', schema: SUGGEST_SCHEMA } }, messages: [{ role: 'user', content }] }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error?.message || `Claude HTTP ${res.status}`);
      await meter(env, j.usage, SUGGEST_MODEL, 'trybe_suggest');
      return safeJson((j.content || []).filter(x => x.type === 'text').map(x => x.text).join(''));
    };
    let a = null;
    try { a = await ask(true); } catch { try { a = await ask(false); } catch (e) { out.push({ id: r.sub_id, error: e.message }); continue; } }
    if (!a || !a.verdict) { out.push({ id: r.sub_id, error: 'The model came back empty.' }); continue; }
    const v = { verdict: a.verdict, why: noDash(clip(a.why, 220)), note: noDash(clip(a.note, 500)), at: new Date().toISOString(), by: 'Locus' };
    await putSetting(env, `trybeSuggest:${act}:${r.sub_id}`, JSON.stringify(v));
    out.push({ id: r.sub_id, ...v });
  }
  return { act, made: out.filter(x => !x.error).length, left: Math.max(0, rows.filter(r => !done.has(r.sub_id)).length - todo.length), items: out };
}
const SUGGEST_MODEL = 'claude-haiku-4-5-20251001';
/* Locus's draft reply to a creator's Discord question (2026-12-14). Labeled a Locus draft on the page; `missing`
   names the fact Locus does not have (left in [brackets] in the reply) so Cole fills it instead of trusting a guess.
   Kept per message in settings trybeDraft:<act>:<message id>. */
const DRAFT_SCHEMA = { type: 'object', additionalProperties: false, required: ['reply', 'missing'], properties: { reply: { type: 'string' }, missing: { type: 'string' } } };
export async function draftReplies(env, d, act, list) {
  if (!env.ANTHROPIC_API_KEY) throw new Error('No model key on this worker.');
  const amb = await env.DB.prepare(`SELECT slug, display_name FROM p_amb_brand WHERE act_id = ?1`).bind(act).first().catch(() => null);
  const brand = amb?.display_name || act, hub = amb?.slug ? `https://mobiuslocus.com/angles/${amb.slug}/` : '';
  const out = [];
  for (const q of list.slice(0, 4)) {
    const res = await (d.xfetch || fetch)('https://api.anthropic.com/v1/messages', { method: 'POST',
      headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: SUGGEST_MODEL, max_tokens: 500, system: DRAFT_SYSTEM, output_config: { format: { type: 'json_schema', schema: DRAFT_SCHEMA } },
        messages: [{ role: 'user', content: `Brand: ${brand}. Creator hub: ${hub || 'none'}. Channel: #${q.channel}.\n${q.who} wrote: ${clip(q.text, 1500)}` }] }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { out.push({ id: q.id, error: j.error?.message || `Claude HTTP ${res.status}` }); continue; }
    await meter(env, j.usage, SUGGEST_MODEL, 'trybe_draft');
    const a = safeJson((j.content || []).filter(x => x.type === 'text').map(x => x.text).join(''), null);
    if (!a || !a.reply) { out.push({ id: q.id, error: 'The model came back empty.' }); continue; }
    const v = { reply: noDash(clip(a.reply, 900)), missing: noDash(clip(a.missing, 200)), at: new Date().toISOString(), by: 'Locus' };
    await putSetting(env, `trybeDraft:${act}:${q.id}`, JSON.stringify(v));
    out.push({ id: q.id, ...v });
  }
  return out;
}
const DRAFT_SYSTEM = `You draft a short Discord reply from the brand team to a creator in the brand's creator program.
Friendly, plain, 1 to 3 short sentences, first name only. Never promise money, rates, dates, stock or product you were not told about.
When the answer needs a fact you do not have, put a short placeholder in [square brackets] and name that fact in missing. If nothing is missing, missing is an empty string.
American English. No em dashes.`;
const SUGGEST_SYSTEM = `You review creator videos for a brand's paid ads before the team approves them. You see the cover frame and the transcript.
Approve when it is usable as an ad: the product is shown or named clearly, the first seconds give a reason to keep watching, nothing false or risky is said.
Otherwise suggest sending it back with changes; never suggest rejecting.
why: one short plain sentence a busy owner reads in two seconds.
note: if changes, a friendly message to the creator, first name only, 2 or 3 short sentences, exactly what to change. If approve, a short thank you line.
American English. No em dashes. Never mention sales, money or scores.`;
export async function trybeWeek(env, d, brands, { today } = {}) {
  today = today || (d.centralDate ? d.centralDate() : new Date().toISOString().slice(0, 10));
  const all = await trybeAll(env, d, brands, { today });
  const portal = async act => portalOf((await env.DB.prepare(`SELECT thumb FROM p_trybe_sub WHERE act_id = ?1 AND thumb IS NOT NULL LIMIT 5`).bind(act).all().catch(() => ({ results: [] }))).results || []);
  const rows = await Promise.all((all.brands || []).filter(b => b.has_key).map(async b => ({ act_id: b.act_id, name: b.name, review: b.pending, launch: b.queue, stale: b.stale, discord: await discordWaiting(env, b.act_id), portal: await portal(b.act_id) })));
  let lucky = null;
  if (env.LUCKY_PROGRAM_KEY && brands.some(b => b.act_id === 'brand_lucky_golf')) {
    const get = async path => { const r = await fetch('https://creators.luckygolf.com' + path, { headers: { Authorization: `Bearer ${env.LUCKY_PROGRAM_KEY}` } }); return r.ok ? r.json() : null; };
    const [q, rc] = await Promise.all([get('/api/locus/review-queue').catch(() => null), get('/api/locus/discord-recap').catch(() => null)]);
    lucky = { act_id: 'brand_lucky_golf', name: 'Lucky Golf', review: q ? (q.count ?? (q.videos || []).length) : null, launch: null, stale: null, discord: rc ? (rc.unanswered_questions || []).length : null };
  }
  return { today, dow: new Date(today + 'T12:00:00Z').getUTCDay(), programs: lucky ? [...rows, lucky] : rows };
}

/** Agency view: one line per brand. Cheap: counts from D1 only. */
export async function trybeAll(env, d, brands, { today } = {}) {
  await ensureTrybe(env);
  today = today || (d.centralDate ? d.centralDate() : new Date().toISOString().slice(0, 10));
  const keyed = new Set(await keyedBrands(env));
  const cut = addDays(today, -STALE_DAYS);
  const NL = `status = 'approved' AND ads_count = 0 AND NOT EXISTS (SELECT 1 FROM p_trybe_ad a WHERE a.act_id = s.act_id AND a.trybe_id = s.trybe_id)`;
  const rows = (await env.DB.prepare(`SELECT act_id, SUM(status = 'approved') AS approved, SUM(${NL}) AS queue, SUM(status = 'approved' AND ads_count = 0) AS never,
      SUM(${NL} AND approved_seen <= ?1) AS stale, SUM(status = 'pending') AS pending, MIN(CASE WHEN ${NL} THEN approved_seen END) AS oldest
    FROM p_trybe_sub s GROUP BY act_id`).bind(cut).all()).results || [];
  const by = new Map(rows.map(r => [r.act_id, r]));
  const out = [];
  for (const b of brands) {
    const r = by.get(b.act_id) || {}, has = keyed.has(b.act_id);
    if (!has && !r.approved) continue;
    const sync = safeJson(await getSetting(env, `trybeSync:${b.act_id}`), null);
    out.push({ act_id: b.act_id, name: b.name, has_key: has, synced_at: sync?.at || null, approved: +r.approved || 0, queue: +r.queue || 0, no_spend: Math.max(0, (+r.never || 0) - (+r.queue || 0)), stale: +r.stale || 0, pending: +r.pending || 0,
      oldest: r.oldest ? daysBetween(r.oldest, today) : 0 });
  }
  return { act: 'all', brands: out.sort((a, b) => b.queue - a.queue), no_key: brands.filter(b => !keyed.has(b.act_id)).map(b => ({ act_id: b.act_id, name: b.name })), stale_days: STALE_DAYS, alerts: (await getSetting(env, 'trybeAlerts')) === 'on' };
}

/** Ads > Calls: one line per brand with videos waiting (buyerlist.js adds it to its banners; never shown to a client). */
export async function trybeBanners(env, ids, today) {
  await ensureTrybe(env);
  const cut = addDays(today, -STALE_DAYS);
  const rows = (await env.DB.prepare(`SELECT act_id, COUNT(*) AS n, MIN(approved_seen) AS oldest FROM p_trybe_sub s WHERE status = 'approved' AND ads_count = 0 AND approved_seen <= ?1
      AND NOT EXISTS (SELECT 1 FROM p_trybe_ad a WHERE a.act_id = s.act_id AND a.trybe_id = s.trybe_id) GROUP BY act_id`).bind(cut).all()).results || [];
  return rows.filter(r => ids.has(r.act_id) && r.n > 0).map(r => ({ act_id: r.act_id, kind: 'trybe',
    text: `${r.n} approved Trybe video${r.n === 1 ? ' has' : 's have'} waited ${STALE_DAYS} days or more without being launched (oldest ${daysBetween(r.oldest, today)} days). See Ads > Trybe.` }));
}

/* ---------- the creator Discord's weekly posts (2026-11-05) ----------
   Monday: this week's video set from the hub, before the call. Friday: the creator videos that made a sale in the last
   7 days (Triple Whale). Posted as the brand's mascot through the channel webhook that profit/worker/src/discord.js keeps
   in the brand's doc; a missing webhook is made with the agency bot. Once per brand per day, only on built servers. */
const DC_API = 'https://discord.com/api/v10';
async function dcDoc(env, act) { const r = await env.DB.prepare(`SELECT data_json FROM p_br_doc WHERE act_id = ?1 AND line_id = '' AND key = 'discord'`).bind(act).first().catch(() => null); return safeJson(r?.data_json, null); }
async function dcSave(env, act, data) { await env.DB.prepare(`UPDATE p_br_doc SET data_json = ?2, updated_at = datetime('now') WHERE act_id = ?1 AND line_id = '' AND key = 'discord'`).bind(act, JSON.stringify(data)).run(); }
async function dcHookPost(env, act, d, key, embed, users = []) {
  const look = d.look || {}, chan = (d.channels || {})[key];
  if (!chan) throw new Error(`no #${key} channel`);
  d.hooks = d.hooks || {};
  if (!d.hooks[key]) {
    const tok = (await dcDoc(env, 'agency') || {}).token;
    if (!tok) throw new Error('no Discord bot token');
    const r = await fetch(`${DC_API}/channels/${chan}/webhooks`, { method: 'POST', headers: { Authorization: `Bot ${tok}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ name: String(look.mascot || 'Creators').slice(0, 80) }) });
    if (!r.ok) throw new Error(`Discord answered ${r.status} making a webhook`);
    const w = await r.json(); d.hooks[key] = { id: w.id, token: w.token }; await dcSave(env, act, d);
  }
  const h = d.hooks[key];
  /* Plain text, not a boxed embed (Cole 11-05: the box "doesn't look like a message"). Links get no preview card. */
  const text = noDash(`**${embed.title}**

${embed.description || ''}`).replace(/(^|\s)(https:\/\/\S+)/g, '$1<$2>').slice(0, 1990);
  const body = { username: String(look.mascot || 'Creators').slice(0, 80), allowed_mentions: { parse: [], users: users.slice(0, 100) }, content: text };
  if (/^https:\/\//.test(look.avatar || '')) body.avatar_url = look.avatar;
  const r = await fetch(`${DC_API}/webhooks/${h.id}/${h.token}?wait=true`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`Discord answered ${r.status} posting in #${key}`);
  return (await r.json()).id;
}
/* The Monday post when someone posts it BY HAND through POST /api/trybe/discord-weekly {kind:'monday'} (nothing posts it
   on a timer). Aligned with the Week Card's Monday message (profit amb.js mondayText, Creator Hub v3): the theme, the one
   ask and its date, the call on Google Meet, the 5 ideas by name, the hub link. No offer and no deal: no offer goes to
   creators after BFCM, and any line that reads like a promo is left out. */
const dueText = due => (/^\d{4}-\d{2}-\d{2}$/.test(due || '')
  ? new Date(`${due}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })
  : String(due || '').trim());
export function mondayPost(name, slug, w) {
  const hub = `https://mobiuslocus.com/angles/${slug}/`;
  const ok = s => s && !isSaleLine(s);
  const lines = [];
  if (w.ask && ok(w.ask.text)) lines.push(`**The ask:** ${w.ask.text}${w.ask.due ? `, by ${dueText(w.ask.due)}` : ''}`);
  if (w.call && (w.call.when || w.call.join)) lines.push(`**Call:** ${[w.call.when, w.call.join].filter(Boolean).join(' ')} (Google Meet)`);
  const ideas = (w.daily || []).map(x => x && x.title).filter(ok).slice(0, 5);
  if (ideas.length) lines.push(`**Film one of these:**\n${ideas.map((t, i) => `${i + 1}. ${t}`).join('\n')}`);
  lines.push(`Everything is here: ${hub}`);
  return { title: ok(w.title) ? `This week: ${w.title}` : 'This week', description: noDash(lines.join('\n\n')).slice(0, 4000) };
}
export function fridayPost(wins, slug) {
  /* No counts in the creator Discord (Cole 11-13): the top videos, ranked, never how many sales. */
  const lines = wins.slice(0, 6).map((x, i) => `**${i + 1}.** ${x.tag || `**${x.creator}**`}${x.product ? `, ${x.product}` : ''}`).join('\n');
  return { title: 'This week\'s winners', description: noDash(`This week's top creator videos:\n\n${lines}\n\nWatch what they did, then make your version. This week's ideas: https://mobiuslocus.com/angles/${slug}/`).slice(0, 4000) };
}
/* ---------- Friday winners, v2 (2026-11-05, Cole: "looks plain") ----------
   A person's voice, not a report: a short opener, then one message per winning video with the video itself, so it plays
   inside Discord, then a short closer. Wording rotates by week and brand so it never reads templated. The video is
   attached when it fits Discord's 10 MB upload; a bigger file is copied to our storage and linked as an mp4, which
   Discord plays inline too (Trybe's own link dies in 20 minutes). Style 'v2' is on only after Cole's yes
   (settings.trybeWinnersStyle); a preview posts into a team-only #winners-preview channel. */
const pickBy = (arr, seed) => { let h = 0; for (const ch of String(seed)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return arr[h % arr.length]; };
/* No counts of any kind (Cole 11-13): not how many sales a video made, not how many videos sold. Just the top ones. */
const WIN_OPEN = [
  () => `Hey everyone, this week's winners are in! 🏆`,
  () => `Happy Friday! 🎉 Here are this week's top videos.`,
  () => `Hey team 👋 Friday means winners. Here are the top videos this week.`,
  () => `Winners time! 🔥 This week's top videos. Have a watch.`,
  () => `Big week, creators 🙌 Here are the top videos.`,
];
const MEDAL = ['🥇', '🥈', '🥉', '🔥', '🔥', '🔥'];
const WIN_LINE = [
  (c, p) => `**${c}**${p ? ` with the ${p}` : ''}`,
  (c, p) => `**${c}**${p ? ` (${p})` : ''}`,
  (c, p) => `**${c}**'s ${p ? `${p} ` : ''}video`,
];
const WIN_CLOSE = [
  hub => `Steal what works and make your version 👊 This week's ideas: ${hub}`,
  hub => `Want to be up here next Friday? Pick an idea and film it 🎬 ${hub}`,
  hub => `Same hook, your spin. Next week's ideas are here: ${hub}`,
  hub => `Nice work everyone 💪 Ideas for next week: ${hub}`,
];
const shortProduct = p => clip(String(p || '').split(',')[0].split(' - ')[0].split(' | ')[0], 32);
const firstName = n => String(n || 'A creator').trim().split(/\s+/)[0];
/** The words of a v2 winners post (pure; the tests and the preview use it). */
export function fridayMessages(wins, slug, seed) {
  const hub = `https://mobiuslocus.com/angles/${slug}/`;
  const list = wins.slice(0, 4);
  const lineOf = pickBy(WIN_LINE, seed + 'l');
  /* Praise by name (2026-11-13): a creator in the Discord is tagged (w.tag = <@id>), everyone else by first name. */
  const items = list.map((w, i) => ({ ...w, text: noDash(`${MEDAL[i]} ${lineOf(w.tag || firstName(w.creator), shortProduct(w.product), w.orders)}`) }));
  return {
    open: noDash(pickBy(WIN_OPEN, seed + 'o')(list.length)),
    items,
    /* One message: the opener, the list, then the videos below it in the same order. */
    head: noDash([pickBy(WIN_OPEN, seed + 'o')(list.length), '', ...items.map(x => x.text), '', 'Watch them below 👇'].join(String.fromCharCode(10))),
    close: noDash(pickBy(WIN_CLOSE, seed + 'c')(`<${hub}>`)),
  };
}
const WIN_ATTACH_MAX = 9.5 * 1024 * 1024, WIN_FILE_MAX = 95 * 1024 * 1024;
async function hookFor(env, act, d, key) {
  const look = d.look || {}, chan = (d.channels || {})[key];
  if (!chan) throw new Error(`no #${key} channel`);
  d.hooks = d.hooks || {};
  if (!d.hooks[key]) {
    const tok = (await dcDoc(env, 'agency') || {}).token;
    if (!tok) throw new Error('no Discord bot token');
    const r = await fetch(`${DC_API}/channels/${chan}/webhooks`, { method: 'POST', headers: { Authorization: `Bot ${tok}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ name: String(look.mascot || 'Creators').slice(0, 80) }) });
    if (!r.ok) throw new Error(`Discord answered ${r.status} making a webhook`);
    const w = await r.json(); d.hooks[key] = { id: w.id, token: w.token }; await dcSave(env, act, d);
  }
  return d.hooks[key];
}
/** One plain message as the mascot, with an optional file. Discord unfurls an mp4 link in the text into a player. */
async function dcHookSay(env, act, d, key, content, file, files, extra = {}) {
  files = files || (file ? [file] : []);
  const look = d.look || {}, h = await hookFor(env, act, d, key);
  /* Only the people tagged in this message get pinged (extra.users); parse stays empty, so never @everyone or a role. */
  const users = [...new Set((extra.users || []).map(String).filter(x => /^\d{15,22}$/.test(x)))].slice(0, 100);
  const payload = { username: String(look.mascot || 'Creators').slice(0, 80), allowed_mentions: { parse: [], users }, content: String(content || '').slice(0, 2000) };
  if (extra.poll) payload.poll = extra.poll;
  if (/^https:\/\//.test(look.avatar || '')) payload.avatar_url = look.avatar;
  let init;
  if (files.length) {
    const fd = new FormData();
    fd.append('payload_json', JSON.stringify({ ...payload, attachments: files.map((f, i) => ({ id: i, filename: f.name })) }));
    files.forEach((f, i) => fd.append(`files[${i}]`, new Blob([f.buf], { type: f.type }), f.name));
    init = { method: 'POST', body: fd };
  } else init = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) };
  const r = await fetch(`${DC_API}/webhooks/${h.id}/${h.token}?wait=true`, init);
  if (!r.ok) throw new Error(`Discord answered ${r.status} posting in #${key}`);
  return (await r.json()).id;
}
/** The video for a winner: attach it when small, else keep a copy in R2 and link it (public, unguessable). */
async function winnerClip(env, d, act, w) {
  const k = await keyFor(env, act);
  if (!k || !k.key || !w.sub_id) return null;
  const s = await trybeGet(d, k.key, `/submissions/${encodeURIComponent(w.sub_id)}`).catch(() => null);
  const u = s && s.asset && s.asset.url;
  if (!u || (s.media_type && s.media_type !== 'video')) return null;
  const r = await fetch(u);
  if (!r.ok) return null;
  const size = +r.headers.get('content-length') || 0;
  if (size > WIN_FILE_MAX) return null;
  const buf = await r.arrayBuffer();
  if (buf.byteLength <= WIN_ATTACH_MAX) return { file: { buf, type: 'video/mp4', name: `${firstName(w.creator).toLowerCase().replace(/[^a-z0-9]/g, '') || 'winner'}.mp4` } };
  if (!env.MEDIA) return null;
  const id = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`trybe-win:${act}:${w.sub_id}`)))].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
  const key = `studio/vid/${id}.mp4`;
  if (!(await env.MEDIA.head(key).catch(() => null))) await env.MEDIA.put(key, buf, { httpMetadata: { contentType: 'video/mp4' } });
  return { url: `https://mobius-account-health.mobius-digital.workers.dev/studio-vid/${id}.mp4` };
}
/** The team-only channel previews go to (made once: hidden from @everyone, the Team role can see it). */
async function previewChannel(env, act, d) {
  if (d.channels && d.channels['winners-preview']) return 'winners-preview';
  const tok = (await dcDoc(env, 'agency') || {}).token;
  if (!tok || !d.guild_id) throw new Error('no Discord bot or server');
  const ow = [{ id: d.guild_id, type: 0, deny: '1024' }];
  if (d.roles && d.roles.team) ow.push({ id: d.roles.team, type: 0, allow: '1024' });
  const r = await fetch(`${DC_API}/guilds/${d.guild_id}/channels`, { method: 'POST', headers: { Authorization: `Bot ${tok}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'winners-preview', type: 0, topic: 'Team only. Previews of the Friday winners post before it goes out.', permission_overwrites: ow }) });
  if (!r.ok) throw new Error(`Discord answered ${r.status} making #winners-preview`);
  d.channels = { ...(d.channels || {}), 'winners-preview': (await r.json()).id };
  await dcSave(env, act, d);
  return 'winners-preview';
}
/* Promo talk (Cole, 2026-12-07; narrowed after the PR #563 review): no creator-facing surface (the call screen, the
   Friday post, the hub, a creator link's ad copy) shows a video or a line that pitches a promotion. PROMO_RE is promo
   PHRASES only, never a bare word ("passes any dress code", "a big deal", "feel free" and "sugar free" pass), and it
   reads the WHOLE transcript ("use code GOLF20" at the end still counts). The same PROMO_RE lives in profit amb.js and
   angles/app.src.js: change all three together. */
export const PROMO_RE = /\b(?:use|using|my|our|promo|discount|coupon)\s+code\b|\bcode\s*:?\s*[a-z]+\d+[a-z\d]*\b|\bat\s+checkout\b|\d+\s*%\s*off\b|\bpercent\s+off\b|\$\s?\d+(?:\.\d\d)?\s*off\b|\bfree\s+(?:shipping|gifts?)\b|\bbogo\b|\bbuy\s+one,?\s+get\s+one\b|\b(?:\d+|two|three)\s+for\s+\$|\bon\s+sale\b|\bsale\s+ends\b|\bblack\s*friday\b|\bcyber\s*(?:monday|week)\b|\bbfcm\b|\bhalf\s+off\b|\boff\s+sitewide\b/i;
export const isSaleLine = s => PROMO_RE.test(String(s || ''));
export const isSaleVideo = s => !!s && (isSaleLine(s.transcript) || isSaleLine(s.angle));
/** This week's winning videos for a brand (Triple Whale, last 7 days), best first. Sale videos are left out: every
 *  reader of this list shows it to creators. */
async function winnersOf(env, act, today) {
  const from = addDays(today, -6);
  const ads = (await env.DB.prepare(`SELECT ad_id, name FROM p_trybe_ad WHERE act_id = ?1`).bind(act).all()).results || [];
  const m = await creatorMoney(env, act, ads.map(a => String(a.ad_id)), from);
  const byVid = new Map(), topAd = new Map();
  for (const a of ads) { const id = trybeIdOf(a.name); const o = (m.byAd.get(String(a.ad_id)) || {}).orders || 0; if (id && o > 0) { byVid.set(id, (byVid.get(id) || 0) + o); const t = topAd.get(id); if (!t || o > t.o) topAd.set(id, { ad: String(a.ad_id), o }); } }
  const subs = new Map(((await env.DB.prepare(`SELECT sub_id, trybe_id, creator_id, creator, product, angle, transcript FROM p_trybe_sub WHERE act_id = ?1`).bind(act).all()).results || []).map(s => [s.trybe_id, s]));
  return [...byVid.entries()].filter(([id]) => !isSaleVideo(subs.get(id))).map(([id, o]) => { const s = subs.get(id) || {}; return { trybe_id: id, sub_id: s.sub_id || null, creator_id: s.creator_id || null, creator: s.creator || 'A creator', product: s.product || '', orders: Math.round(o), ad_id: (topAd.get(id) || {}).ad || null }; })
    .filter(w => w.orders > 0).sort((a, z) => z.orders - a.orders);
}
async function postWinnersV2(env, d, act, dc, slug, wins, today, channel) {
  /* Layout (Cole 11-05: "stacked, clunky"): 1) the opener and the list of winners, 2) the videos together in one message,
     which Discord shows side by side as a gallery, 3) a one line closer. A file too big for Discord's 10 MB upload is
     linked on its own line, so Discord shows only the player. */
  const msg = fridayMessages(wins, slug, `${today}:${slug}`);
  await dcHookSay(env, act, dc, channel, msg.head, null, null, { users: msg.items.map(x => x.discord_id).filter(Boolean) });
  const clips = [];
  for (const w of msg.items) clips.push(await winnerClip(env, d, act, w).catch(() => null));
  const files = clips.filter(c => c && c.file).map((c, i) => ({ ...c.file, name: `${i + 1}-${c.file.name}` }));
  let groups = [];
  for (const f of files) { const g = groups[groups.length - 1]; if (g && g.size + f.buf.byteLength <= 24 * 1024 * 1024 && g.list.length < 10) { g.list.push(f); g.size += f.buf.byteLength; } else groups.push({ list: [f], size: f.buf.byteLength }); }
  for (const g of groups) {
    try { await dcHookSay(env, act, dc, channel, '', null, g.list); }
    catch { for (const f of g.list) await dcHookSay(env, act, dc, channel, '', f).catch(() => {}); }
  }
  for (const c of clips) if (c && c.url) await dcHookSay(env, act, dc, channel, c.url);
  await dcHookSay(env, act, dc, channel, msg.close);
  return msg;
}

/* ---------- follow-ups (2026-11-05, Cole) ----------
   Three lists of creators to message one by one in Trybe (Trybe's Brand API has no messages, so Locus drafts and
   Claude in Chrome sends after Cole's yes; a "Sent" press hides the creator for 14 days):
   - sold: their videos sold (Triple Whale, 30 days) and no new video in 14 days. Ask for more of the same.
   - quiet: approved videos, no sale, no new video in 21 days. Ask what happened, point at the winners.
   - sample: a sample owed (Trybe's own sample obligation: overdue, or sent back and owed again). Ask if it arrived. */
export const QUIET_DAYS = 21, FOLLOW_SNOOZE = 14;
const FOLLOW_TEXT = {
  sold: [
    (f, b, x) => `Hey ${f}! Your ${x.product ? `${x.product} ` : ''}video has been selling for ${b} 🙌 Could you film 2 more in the same style this week? This week's ideas: ${x.hub}`,
    (f, b, x) => `Hi ${f}, quick one: your ${b} video made ${x.orders} sale${x.orders === 1 ? '' : 's'} this month 🔥 We'd love another one or two like it. Ideas here: ${x.hub}`,
  ],
  quiet: [
    (f, b, x) => `Hey ${f}, haven't seen a new ${b} video from you in a bit. How's it going? Anything in the way, or anything we can make easier? This week's ideas are here: ${x.hub}`,
    (f, b, x) => `Hi ${f}! Checking in from ${b}. Your last video was ${x.days} days ago. What happened, and what would help you make the next one? Here's what is working right now: ${x.hub}`,
  ],
  sample: [
    (f, b, x) => `Hey ${f}, checking in on your ${b} sample. Did it arrive OK? ${x.state === 'needs_resubmit' ? 'Your video needs one more pass, the notes are on it in Trybe.' : `Your video was due ${x.due}.`} If anything's in the way, tell me and we'll sort it. Ideas that are working now: ${x.hub}`,
    (f, b, x) => `Hi ${f}! How are you liking the ${b} sample? ${x.state === 'needs_resubmit' ? 'We just need a new cut of your video (notes in Trybe).' : `We're still waiting on your video (it was due ${x.due}).`} Need an idea? Here's this week's list: ${x.hub}`,
  ],
};
const prettyDay = iso => { const t = Date.parse(String(iso || '').slice(0, 10) + 'T12:00:00Z'); return t ? new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }) : 'a while ago'; };
/* Every follow-up to a creator who is not in the brand's Discord ends with the Locus join link (Cole 2026-11-15: get
   more creators in). The join link, never the plain discord.gg invite, so Locus can match them to their Trybe profile. */
const DC_ASK = [
  j => `Also, come join our creator Discord. It's where we post what to film every Monday and what sold every Friday: ${j}`,
  j => `And if you're not in our creator Discord yet, jump in here. That's where the weekly ideas and winners go: ${j}`,
];
export function followText(kind, first, brand, x, seed) {
  const base = pickBy(FOLLOW_TEXT[kind], seed)(first, brand, x);
  return noDash(x.join ? `${base}\n\n${pickBy(DC_ASK, seed + 'dc')(x.join)}` : base);
}
/* Who is not in the Discord yet (Cole 2026-11-15: "we need more people"). Active = a video submitted in the last 60
   days, or a sample with a video still owed or due in the last 60 days. Dormant sign-ups are counted, not listed. */
export async function discordGap(env, d, act, { today } = {}) {
  await ensureTrybe(env); await ensureDcTables(env);
  today = today || (d.centralDate ? d.centralDate() : new Date().toISOString().slice(0, 10));
  const k = await keyFor(env, act);
  if (!k || !k.key) throw new Error('No Trybe key for this brand yet.');
  const roster = await pages(d, k.key, '/creators', {}, 10);
  const inDc = new Set(((await env.DB.prepare(`SELECT creator_id FROM p_dc_member WHERE act_id = ?1 AND removed_at IS NULL`).bind(act).all()).results || []).map(r => r.creator_id));
  const last = new Map();
  for (const s of (await env.DB.prepare(`SELECT creator_id, created_at FROM p_trybe_sub WHERE act_id = ?1`).bind(act).all()).results || [])
    if (s.created_at && (!last.has(s.creator_id) || s.created_at > last.get(s.creator_id))) last.set(s.creator_id, s.created_at);
  const out = { act, today, roster: roster.length, in_discord: 0, active: 0, active_not_in: [], dormant_not_in: 0 };
  for (const c of roster) {
    if (inDc.has(c.id)) { out.in_discord++; continue; }
    const sub = last.get(c.id), ob = c.samples && c.samples.obligation;
    const isActive = (sub && daysBetween(day(sub), today) <= 60) || (ob && ob.due_at && daysBetween(day(ob.due_at), today) <= 60);
    if (isActive) out.active_not_in.push({ creator_id: c.id, name: c.name, last_video: sub ? day(sub) : null, sample_due: ob && ob.due_at ? day(ob.due_at) : null });
    else out.dormant_not_in++;
  }
  out.active = out.active_not_in.length + [...inDc].length;
  return out;
}
export async function trybeFollowups(env, d, act, { today } = {}) {
  await ensureTrybe(env);
  today = today || (d.centralDate ? d.centralDate() : new Date().toISOString().slice(0, 10));
  const k = await keyFor(env, act);
  if (!k || !k.key) throw new Error('No Trybe key for this brand yet.');
  const v = await trybeView(env, d, act, { today });
  const amb = await env.DB.prepare(`SELECT slug, display_name FROM p_amb_brand WHERE act_id = ?1`).bind(act).first().catch(() => null);
  const brand = amb?.display_name || (await env.DB.prepare(`SELECT name FROM brands WHERE id = ?1`).bind(act).first().catch(() => null))?.name || 'the brand';
  const hub = amb?.slug ? `https://mobiuslocus.com/angles/${amb.slug}/` : '';
  const dcd = await dcDoc(env, act);
  const joinLink = dcd && dcd.built_at && amb?.slug ? `${JOIN_BASE}/join/${amb.slug}` : '';
  const inDc = new Set(joinLink ? ((await env.DB.prepare(`SELECT creator_id FROM p_dc_member WHERE act_id = ?1 AND removed_at IS NULL`).bind(act).all().catch(() => ({ results: [] }))).results || []).map(r => r.creator_id) : []);
  const sent = new Map(((await env.DB.prepare(`SELECT key, value FROM settings WHERE key LIKE ?1`).bind(`trybeFollow:${act}:%`).all().catch(() => ({ results: [] }))).results || [])
    .map(r => [r.key.split(':').pop(), r.value]));
  const snoozed = id => { const at = sent.get(id); return at && daysBetween(at, today) < FOLLOW_SNOOZE; };
  const subs = (await env.DB.prepare(`SELECT creator_id, creator, status, product, created_at FROM p_trybe_sub WHERE act_id = ?1`).bind(act).all()).results || [];
  const per = new Map();
  for (const s of subs) {
    const g = per.get(s.creator_id) || { name: s.creator, approved: 0, last: null, product: '' };
    if (s.status === 'approved') { g.approved++; if (!g.product && s.product) g.product = shortProduct(s.product); }
    if (s.created_at && (!g.last || s.created_at > g.last)) g.last = s.created_at;
    per.set(s.creator_id, g);
  }
  const crs = new Map(((await env.DB.prepare(`SELECT creator_id, name, avatar, gmv FROM p_trybe_creator WHERE act_id = ?1`).bind(act).all()).results || []).map(c => [c.creator_id, c]));
  /* The live roster with samples (Trybe: active creators only). */
  const roster = await pages(d, k.key, '/creators', {}, 10).catch(() => null);
  const active = roster ? new Map(roster.map(c => [c.id, c])) : null;
  const row = (kind, id, name, x) => ({ kind, creator_id: id, name, first: firstName(name), avatar: (active?.get(id)?.avatar_url) || crs.get(id)?.avatar || null, ...x,
    message: followText(kind, firstName(name), brand, { ...x, hub, join: joinLink && !inDc.has(id) ? joinLink : '' }, `${today}:${id}:${kind}`), sent_at: sent.get(id) || null });
  const sold = v.creators.filter(c => c.orders > 0 && c.quiet_days != null && c.quiet_days >= REBOOK_DAYS && (!active || active.has(c.creator_id)) && !snoozed(c.creator_id))
    .map(c => row('sold', c.creator_id, c.name, { orders: Math.round(c.orders), cpa: c.cpa, days: c.quiet_days, product: (per.get(c.creator_id) || {}).product || '', beats: c.beats }))
    .sort((a, z) => z.orders - a.orders);
  const soldIds = new Set(v.creators.filter(c => c.orders > 0).map(c => c.creator_id));
  const quiet = [...per.entries()].filter(([id, g]) => g.approved > 0 && !soldIds.has(id) && !(+(crs.get(id) || {}).gmv > 0) && g.last && daysBetween(day(g.last), today) >= QUIET_DAYS && (!active || active.has(id)) && !snoozed(id))
    .map(([id, g]) => row('quiet', id, g.name, { approved: g.approved, days: daysBetween(day(g.last), today), product: g.product }))
    .sort((a, z) => a.days - z.days);
  const sample = (roster || []).filter(c => c.samples && c.samples.obligation && ['overdue', 'needs_resubmit'].includes(c.samples.obligation.state) && !snoozed(c.id))
    .map(c => row('sample', c.id, c.name, { state: c.samples.obligation.state, due: prettyDay(c.samples.obligation.due_at), days: daysBetween(day(c.samples.obligation.due_at), today), samples: c.samples.approved, score: c.samples.sample_score?.score ?? null }))
    .sort((a, z) => (z.days || 0) - (a.days || 0));
  const owes = new Set(sample.map(x => x.creator_id));   // a creator who owes a sample video hears about that, not twice
  const month = today.slice(0, 7);
  const samples_month = roster ? roster.filter(c => String(c.samples?.last_requested_at || '').slice(0, 7) === month).length : null;
  return { act, brand, today, portal: v.portal, roster: roster ? roster.length : null, sold, quiet: quiet.filter(x => !owes.has(x.creator_id)), sample, samples_month,
    rules: { sold_days: REBOOK_DAYS, quiet_days: QUIET_DAYS, snooze_days: FOLLOW_SNOOZE }, note: roster ? null : 'Trybe did not send the creator list, so samples are missing this time.' };
}

/* ---------- creator Discord talk (2026-11-13, Cole approved for Grunk, Dartee, Party Patch and Ice & Gold) ----------
   The servers were quiet, so the mascot starts the talk three ways:
   1. Welcome by name, once a day (Cole 2026-11-13: a post per join cluttered #questions): at 5pm Central the mascot
      posts ONE message in #welcome tagging everyone who joined since the last one (5pm to 5pm; 50 tags a message, so
      a big day is a few posts, never one per person). POST /api/trybe/discord-welcome-all runs it now for one brand.
   2. Praise by name: the Friday winners post tags the creators whose videos sold (a creator not in the Discord is
      named in plain text). Praise only: nobody is ever named for a missing video.
   3. One easy question Tuesday, Wednesday and Thursday (Monday and Friday already have posts): a Discord poll some
      days, an open prompt others, from a rotating bank per brand (setting discordQIdx:<act>).
   On or off per brand (the discord doc's `engage`, Ads > Trybe > brand > Discord). Only tagged people get pinged:
   allowed_mentions lists them, parse stays empty, never @everyone. No cash, prizes or pay words. No em dashes. */
export const TALK_CHANNEL = 'questions';
export const WELCOME_CHANNEL = 'welcome';
export const WELCOME_HOUR = 17;   // 5pm Central
const WELCOME_BATCH = 50;         // tags a message (Discord pings at most 100 users a message, 2,000 characters)
const poll = (q, ...a) => ({ poll: q, answers: a });
/* Shared by every brand. {b} = the brand's name. */
const TALK_SHARED = [
  "Drop your best hook from this week. Just the first line you say on camera.",
  poll('When do you usually film?', 'Morning', 'Afternoon', 'Evening', 'Whenever the light is good'),
  "What's one thing that makes filming hard right now? Tell us and we'll try to fix it.",
  poll('Which kind of video is easiest for you to make?', 'Talking to camera', 'Showing it in use', 'Unboxing', 'Before and after'),
  "Share a video from any brand that stopped your scroll this week. What made it work?",
  poll('How long does one video take you, start to finish?', 'Under 30 minutes', '30 to 60 minutes', '1 to 2 hours', 'Longer'),
  "What's a question your followers ask you about {b}? Good ones turn into next week's ideas.",
];
const TALK_BRAND = {
  brand_party_patch: [
    poll('Which of these should we brief next?', 'Building a hat start to finish', 'Matching hats for a group trip', 'Bachelorette party reveal', 'Gift for a friend'),
    "Show us your favorite patch combo so far. A photo is perfect.",
    poll('Who do you make hats for most?', 'Myself', 'Friends', 'My kids', 'A group or event'),
    "What event is coming up that you'd make a hat for? Birthday, trip, game day, anything.",
    poll('Which hook would you rather film?', '"I made this in 5 minutes"', '"POV: the group chat sees the hats"', '"Rating my friends\' hat picks"'),
    "What's the funniest patch you've seen or put on a hat?",
    poll('Where do your Party Patch videos do best?', 'TikTok', 'Instagram', 'Facebook', 'Not sure yet'),
    "If you could have any patch made, what would it say?",
  ],
  brand_dartee_golf: [
    poll('Which of these should we brief next?', 'Marking my ball on the green', 'What\'s on my belt this round', 'Golf gift ideas', 'Range day routine'),
    "Where do you film your Dartee videos most: course, range, or at home?",
    poll('What do you keep on your belt?', 'Ball marker', 'Divot tool', 'Tees', 'All of it'),
    "What's the one thing you always forget in your bag? Could be a hook.",
    poll('Which hook would you rather film?', '"Never digging in my pocket again"', '"My golf buddy asked where I got this"', '"3 things on my belt every round"'),
    "Who's the golfer in your life that would want one? Tell us why. Gift angles are big right now.",
    poll('What time do you play?', 'Early morning', 'After work', 'Weekends only', 'Whenever I can'),
    "Post a photo of your setup: belt, marker, whatever you carry.",
  ],
  brand_grunk_dolfer: [
    poll('Which of these should we brief next?', 'Loudest outfit on the course', 'Fit check before the round', 'Golf gift ideas', 'Group outing in matching fits'),
    "Show us your best Grunk fit. A mirror photo counts.",
    poll('What do you reach for first?', 'Polo', 'Hat', 'Full outfit', 'Whatever is clean'),
    "What do your golf buddies say when you show up in Grunk?",
    poll('Which hook would you rather film?', '"Rating my golf fits"', '"My buddies roasted this shirt"', '"Outfit for every kind of round"'),
    "What print or color would you want to see next?",
    poll('Where do you film most?', 'On the course', 'At the range', 'At home', 'In the parking lot'),
    "What's your go-to golf joke or one-liner? Funny openers do well for Grunk.",
  ],
  brand_ice_and_gold: [
    poll('Which of these should we brief next?', 'Get ready with me', 'Stacking my pieces', 'Gift for someone', 'Shower and gym test'),
    "Show us how you're stacking your pieces right now. A photo is perfect.",
    poll('Which do you wear most?', 'Chain', 'Studs', 'Ring', 'All of it'),
    "What do people ask you about your jewelry when they see it?",
    poll('Which hook would you rather film?', '"I wear this every single day"', '"Gift idea they will actually wear"', '"My everyday stack"'),
    "Who would you buy a piece for this holiday, and which one?",
    poll('Where do you film most?', 'Mirror', 'In the car', 'Out and about', 'Close-up on a table'),
    "What's your favorite way to show the shine on camera? Light, angle, anything that works.",
  ],
};
/** The rotating bank for a brand: brand questions and shared ones taken in turn, so polls and open prompts mix. */
export function talkBank(act, brandName) {
  const own = TALK_BRAND[act] || [], shared = TALK_SHARED.map(x => typeof x === 'string' ? x.replace(/\{b\}/g, brandName || 'the brand') : x);
  const out = [];
  for (let i = 0; i < Math.max(own.length, shared.length); i++) { if (own[i]) out.push(own[i]); if (shared[i]) out.push(shared[i]); }
  return out;
}
const TALK_OPEN = ['Question of the day', 'Quick one for today', 'Today\'s question', 'Easy one today'];
/** The message for one bank item: { content, poll? }. */
export function talkMessage(item, seed) {
  if (typeof item === 'string') return { content: noDash(`**${pickBy(TALK_OPEN, seed)}** 💬\n\n${item}\n\nReply right here 👇`) };
  return { content: noDash(`**${pickBy(TALK_OPEN, seed)}** 👇 Tap your answer.`),
    poll: { question: { text: noDash(item.poll).slice(0, 300) }, answers: item.answers.slice(0, 10).map(t => ({ poll_media: { text: noDash(t).slice(0, 55) } })), duration: 24, allow_multiselect: false, layout_type: 1 } };
}
export function welcomeText(tags, seed, ch, levels = false) {
  const link = k => ch && ch[k] ? `<#${ch[k]}>` : `#${k}`;
  /* A levels server (dclevels.js) sends people to #get-set-up first: Trybe, GoAffPro and how levels work. */
  const next = levels && ch && ch[SETUP_CHANNEL]
    ? `Start in ${link(SETUP_CHANNEL)} (3 quick steps), then pick a video in ${link('this-week')}. Questions go in ${link('questions')}.`
    : `Start with the post pinned above, then pick a video in ${link('this-week')}. Questions go in ${link('questions')}.`;
  if (tags.length === 1) return noDash(`Welcome ${tags[0]}! 👋 Glad you're here. ${next}`);
  return noDash(`Welcome to our newest creators 👋\n\n${tags.join(' ')}\n\nGlad you're here. ${next}`);
}
const dcOn = d => !!(d && d.engage && d.built_at && d.channels && d.channels[TALK_CHANNEL]);
/** Winners with their Discord tag, when the brand's talk is on and the creator joined. */
async function tagWinners(env, act, d, wins) {
  if (!dcOn(d) || !wins.length) return wins;
  const ids = [...new Set(wins.map(w => w.creator_id).filter(Boolean))];
  if (!ids.length) return wins;
  const rows = (await env.DB.prepare(`SELECT creator_id, discord_id FROM p_dc_member WHERE act_id = ?1 AND removed_at IS NULL AND creator_id IN (${ids.map((_, i) => `?${i + 2}`).join(', ')})`).bind(act, ...ids).all().catch(() => ({ results: [] }))).results || [];
  const m = new Map(rows.map(r => [r.creator_id, r.discord_id]));
  return wins.map(w => { const id = m.get(w.creator_id); return id ? { ...w, discord_id: id, tag: `<@${id}>` } : w; });
}
/** Everyone in the server not welcomed yet, in #welcome, 50 tags a message (so it does not spam). */
export async function welcomeAll(env, act) {
  await ensureDcTables(env);
  const d = await dcDoc(env, act);
  if (!dcOn(d)) return { act, skipped: 'Discord talk is off for this brand' };
  /* A levels server welcomes only after the levels baseline ran (it marks everyone already in as welcomed). */
  if (d.levels && !(await getSetting(env, `discordLevelsStart:${act}`))) return { act, skipped: 'levels baseline has not run yet' };
  const rows = ((await env.DB.prepare(`SELECT creator_id, discord_id FROM p_dc_member WHERE act_id = ?1 AND removed_at IS NULL AND welcomed_at IS NULL AND discord_id IS NOT NULL ORDER BY joined_at`).bind(act).all()).results || []);
  if (!rows.length) return { act, welcomed: 0 };
  if (!d.channels[WELCOME_CHANNEL]) throw new Error('This server has no #welcome channel.');
  let id;
  for (let i = 0; i < rows.length; i += WELCOME_BATCH) {
    const part = rows.slice(i, i + WELCOME_BATCH), at = new Date().toISOString();
    id = await dcHookSay(env, act, d, WELCOME_CHANNEL, welcomeText(part.map(r => `<@${r.discord_id}>`), act, d.channels, !!d.levels), null, null, { users: part.map(r => r.discord_id) });
    await runAll(env, part.map(r => env.DB.prepare(`UPDATE p_dc_member SET welcomed_at = ?3 WHERE act_id = ?1 AND creator_id = ?2`).bind(act, r.creator_id, at)));
  }
  return { act, welcomed: rows.length, id, link: `https://discord.com/channels/${d.guild_id}/${d.channels[WELCOME_CHANNEL]}/${id}` };
}
/** The hourly tick: from 5pm Central, once a Central day per brand with the talk on. Whoever joins after the post is
 *  welcomed in the next day's. */
export async function discordWelcomeTick(env, d) {
  if (d.centralHour() < WELCOME_HOUR) return { skipped: 'before 5pm Central' };
  const today = d.centralDate();
  const rows = (await env.DB.prepare(`SELECT act_id FROM p_br_doc WHERE line_id = '' AND key = 'discord' AND act_id != 'agency'`).all().catch(() => ({ results: [] }))).results || [];
  const out = { welcomed: [], errors: [] };
  for (const { act_id: act } of rows) {
    const stamp = `discordWelcome:${act}:${today}`;
    if (await getSetting(env, stamp)) continue;
    /* Automatic posts stay off everywhere (Cole 2026-12-02) except a levels server, where Cole said yes (2026-12-08). */
    if (!((await dcDoc(env, act)) || {}).levels) continue;
    try { const r = await welcomeAll(env, act); if (r.welcomed) out.welcomed.push(r); }
    catch (e) { out.errors.push(`${act}: ${e.message}`); }
    await putSetting(env, stamp, 'done');
  }
  return out;
}
/** Tuesday, Wednesday, Thursday: one question per brand with talk on. force = any day; preview = the team-only channel. */
export async function discordDaily(env, today, { force = false, only = null, preview = false } = {}) {
  const dow = new Date(today + 'T12:00:00Z').getUTCDay();
  if (!force && ![2, 3, 4].includes(dow)) return { skipped: 'Tuesday to Thursday only' };
  const rows = ((await env.DB.prepare(`SELECT act_id FROM p_br_doc WHERE line_id = '' AND key = 'discord' AND act_id != 'agency'`).all().catch(() => ({ results: [] }))).results || []).filter(r => !only || r.act_id === only);
  const out = { preview, posted: [], errors: [] };
  for (const { act_id: act } of rows) {
    const stamp = `discordQ:${act}:${today}`;
    try {
      const d = await dcDoc(env, act);
      if (!dcOn(d)) continue;
      if (!preview && await getSetting(env, stamp)) continue;
      const b = await env.DB.prepare(`SELECT display_name FROM p_amb_brand WHERE act_id = ?1`).bind(act).first().catch(() => null);
      const bank = talkBank(act, b && b.display_name);
      const idx = (+(await getSetting(env, `discordQIdx:${act}`)) || 0);
      const msg = talkMessage(bank[idx % bank.length], `${act}:${today}`);
      const ch = preview ? await previewChannel(env, act, d) : TALK_CHANNEL;
      const id = await dcHookSay(env, act, d, ch, msg.content, null, null, { poll: msg.poll });
      if (!preview) { await putSetting(env, `discordQIdx:${act}`, String(idx + 1)); await putSetting(env, stamp, id); }
      out.posted.push({ act, channel: ch, id, poll: !!msg.poll, link: `https://discord.com/channels/${d.guild_id}/${d.channels[ch]}/${id}` });
    } catch (e) { out.errors.push(`${act}: ${e.message}`); }
  }
  return out;
}

export async function discordWeekly(env, today, { force, preview = false, only = null, d: deps = {} } = {}) {
  const dow = new Date(today + 'T12:00:00Z').getUTCDay();
  const kind = force || (dow === 1 ? 'monday' : dow === 5 ? 'friday' : null);
  if (!kind) return { skipped: 'not Monday or Friday' };
  const rows = ((await env.DB.prepare(`SELECT act_id FROM p_br_doc WHERE line_id = '' AND key = 'discord' AND act_id != 'agency'`).all().catch(() => ({ results: [] }))).results || []).filter(r => !only || r.act_id === only);
  const v2 = preview || (await getSetting(env, 'trybeWinnersStyle')) === 'v2';
  const out = { kind, preview, style: kind === 'friday' ? (v2 ? 'v2' : 'v1') : undefined, posted: [], errors: [], messages: {} };
  for (const { act_id: act } of rows) {
    const stamp = `discordPost:${act}:${kind}:${today}`;
    if (!preview && await getSetting(env, stamp)) continue;
    try {
      const d = await dcDoc(env, act);
      if (!d || !d.built_at || !d.channels) continue;
      const b = await env.DB.prepare(`SELECT slug, display_name, week_json FROM p_amb_brand WHERE act_id = ?1`).bind(act).first();
      if (!b) continue;
      let embed, users = [];
      if (kind === 'monday') embed = mondayPost(b.display_name, b.slug, safeJson(b.week_json, {}) || {});
      else if (v2) {
        const wins = await tagWinners(env, act, d, await winnersOf(env, act, today));
        if (!wins.length) { if (!preview) await putSetting(env, stamp, 'none'); continue; }
        const ch = preview ? await previewChannel(env, act, d) : 'winners';
        out.messages[act] = await postWinnersV2(env, deps, act, d, b.slug, wins, today, ch);
        if (!preview) await putSetting(env, stamp, 'posted');
        out.posted.push(act);
        continue;
      } else {
        const from = addDays(today, -6);
        const ads = (await env.DB.prepare(`SELECT ad_id, name FROM p_trybe_ad WHERE act_id = ?1`).bind(act).all()).results || [];
        const ids = ads.map(a => String(a.ad_id));
        const m = await creatorMoney(env, act, ids, from);
        const byVid = new Map();
        for (const a of ads) { const id = trybeIdOf(a.name); const o = (m.byAd.get(String(a.ad_id)) || {}).orders || 0; if (id && o > 0) byVid.set(id, (byVid.get(id) || 0) + o); }
        if (!byVid.size) { await putSetting(env, stamp, 'none'); continue; }
        const subs = new Map(((await env.DB.prepare(`SELECT trybe_id, creator_id, creator, product FROM p_trybe_sub WHERE act_id = ?1`).bind(act).all()).results || []).map(s => [s.trybe_id, s]));
        const wins = await tagWinners(env, act, d, [...byVid.entries()].map(([id, o]) => ({ creator_id: (subs.get(id) || {}).creator_id || null, creator: String((subs.get(id) || {}).creator || 'A creator').split(' ')[0], product: (subs.get(id) || {}).product || '', orders: Math.round(o) })).sort((a, z) => z.orders - a.orders));
        embed = fridayPost(wins, b.slug);
        users = wins.slice(0, 6).map(x => x.discord_id).filter(Boolean);
      }
      await dcHookPost(env, act, d, kind === 'monday' ? 'this-week' : 'winners', embed, users);
      await putSetting(env, stamp, 'posted');
      out.posted.push(act);
    } catch (e) { out.errors.push(`${act}: ${e.message}`); }
  }
  return out;
}

/* ---------- the daily tick: sync, then the stale alert (and Monday's rebook list) ---------- */
/** The day's creator asks for one brand (2026-11-09, the lane format, lane.js): "*CREATORS · Brand*", one line per ask,
 *  each tagging its person (launching = the buyer; review, Discord and rebooking = the strategist; nobody named = Cole).
 *  o = {oldReview, dcWait, buyer, strat} (tags or names). Returns {text, blocks} or null when nothing is asked. */
export function staleMessage(brand, stale, rebook, link, o = {}) {
  const items = [];
  if (stale.length) {
    const who = stale.slice(0, 3).map(q => `${q.creator}${q.product ? `, ${clip(q.product, 30)}` : ''}`).join('; ');
    items.push({ who: o.buyer, ask: `Launch ${stale.length} approved Trybe video${stale.length === 1 ? '' : 's'} (not launched after ${STALE_DAYS} days)`, why: `oldest ${stale[0].days} days: ${who}${stale.length > 3 ? ` and ${stale.length - 3} more` : ''}` });
  }
  if (o.oldReview) items.push({ who: o.strat, ask: `Review ${o.oldReview} Trybe video${o.oldReview === 1 ? '' : 's'} waiting 2 days or more`, why: 'Ads, Trybe, Review' });
  if (o.dcWait) items.push({ who: o.strat, ask: `Answer ${o.dcWait} creator${o.dcWait === 1 ? '' : 's'} waiting in Discord`, why: 'Ads, Trybe, Discord' });
  if (rebook.length) items.push({ who: o.strat, ask: `Rebook this week: ${rebook.slice(0, 8).map(c => `${c.name} (${c.quiet_days} days quiet, $${Math.round(c.cpa)} a sale)`).join(', ')}` });
  if (!items.length) return null;
  const m = laneLines([{ lane: 'CREATORS', brand, items: items.map(i => ({ ...i, ask: noDash(i.ask), why: noDash(i.why || '') })) }], { buttons: [{ label: `Open Ads > Trybe for ${brand}`.slice(0, 75), url: link }] });
  return { text: noDash(m.text), blocks: m.blocks };
}
const subs2 = v => v.__subs || [];
/* THE ASKS SNAPSHOT (2026-11-26, move lines, a45): what the morning post asks besides launching, kept for Locus so the
   post can go quiet without losing it. settings trybeAsks = {date, monday, brands: [{act, name, stale, old_review,
   discord, rebook: [{name, quiet_days, cpa}]}]}, written by the tick for every brand with a key, whether or not the post
   runs. The Creators page (Agency > Creators > To review, GET /api/trybe/asks) and the strategist's My day line
   (movelines.js creators) read it; it is today's only, so a stale snapshot never shows. A brand the run did not reach
   (out of calls, or its sync failed) is listed in `missing` [{act, name}], so the page says "not counted yet" for it
   instead of showing nothing; a later run the same day (force) keeps the rows it does not redo. */
export const ASKS_KEY = 'trybeAsks';
/** One brand's asks from its view (trybeView), the pending reviews 2 days or older and the Discord count. Pure. */
export function askRow(b, v, oldReview, dcWait, monday) {
  const stale = ((v && v.queue) || []).filter(q => q.state === 'not_launched' && q.days >= STALE_DAYS).length;
  const rebook = monday ? ((v && v.creators) || []).filter(c => c.rebook).slice(0, 8).map(c => ({ name: noDash(String(c.name || 'Creator')).slice(0, 60), quiet_days: c.quiet_days ?? null, cpa: c.cpa != null ? Math.round(c.cpa) : null })) : [];
  return { act: b.act_id, name: noDash(String(b.name || '')), stale, old_review: +oldReview || 0, discord: dcWait == null ? null : +dcWait || 0, rebook };
}
/** The snapshot for today, or null (another day, or never written). `only` = a Set of brand ids the caller may see. */
export async function readAsks(env, today, only = null) {
  const snap = safeJson(await getSetting(env, ASKS_KEY), null);
  if (!snap || snap.date !== today || !Array.isArray(snap.brands)) return { date: today, monday: new Date(today + 'T12:00:00Z').getUTCDay() === 1, brands: [], missing: [], fresh: false };
  const mine = b => b && (!only || only.has(b.act));
  return { ...snap, brands: snap.brands.filter(mine), missing: (Array.isArray(snap.missing) ? snap.missing : []).filter(mine), fresh: true };
}
export async function trybeTick(env, d, { force = false } = {}) {
  const today = d.centralDate();
  if (!force && (await getSetting(env, 'trybeDay')) === today) return { skipped: 'done today' };
  if (!force && d.centralHour && d.centralHour() < 4) return { skipped: 'before 4am' };
  await ensureTrybe(env);
  const keyed = new Set(await keyedBrands(env));
  if (!keyed.size) return { skipped: 'no keys' };
  const alertsOn = (await getSetting(env, 'trybeAlerts')) === 'on';   // off until someone turns it on (Agency view, or PUT /api/trybe/alerts)
  const trybePostOn = await jobOn(env, 'trybePost');
  const monday = new Date(today + 'T12:00:00Z').getUTCDay() === 1;
  const brands = (await d.listBrands(env)).filter(b => keyed.has(b.act_id));
  const out = { synced: 0, posted: 0, errors: [] };
  const asks = [];
  for (const b of brands) {
    if (d.canAfford && !d.canAfford(60)) { out.errors.push('out of calls for this run'); break; }
    try {
      await syncBrand(env, d, b.act_id, { today }); out.synced++;
      /* The asks are worked out for every brand with a key and kept (settings trybeAsks), post or no post. */
      const v = await trybeView(env, d, b.act_id, { today });
      v.__subs = ((await env.DB.prepare(`SELECT status, created_at FROM p_trybe_sub WHERE act_id = ?1 AND status = 'pending'`).bind(b.act_id).all()).results || []);
      /* Falling behind (2026-11-05): videos waiting for review 2 days or more, and creators waiting on a Discord answer. */
      const oldReview = subs2(v).filter(s => s.status === 'pending' && s.created_at && daysBetween(day(s.created_at), today) >= 2).length;
      const dcWait = await discordWaiting(env, b.act_id);
      asks.push(askRow(b, v, oldReview, dcWait, monday));
      if (!alertsOn || !b.slack_channel || (b.brief_channel && b.slack_channel === b.brief_channel)) continue;
      /* 2026-11-26 (move lines): the buyer's and reviewer's My day lines (movelines.js creators) carry the counts; the
         morning post goes quiet with settings jobOn:trybePost = 'off' (nothing is stamped as alerted while quiet). */
      if (!trybePostOn) continue;
      const seen = new Set(((await env.DB.prepare(`SELECT sub_id FROM p_trybe_sub WHERE act_id = ?1 AND alerted IS NOT NULL`).bind(b.act_id).all()).results || []).map(r => r.sub_id));
      const fresh = v.queue.filter(q => q.state === 'not_launched' && q.days >= STALE_DAYS && !seen.has(q.sub_id));
      const team = d.teamOf ? ((await d.teamOf(env, [b.act_id]).catch(() => ({})))[b.act_id] || {}) : {};
      const msg = staleMessage(b.name, fresh, monday ? v.creators.filter(c => c.rebook) : [], `${d.appUrl || 'https://mobiuslocus.com/profit'}/?open=trybe&act=${b.act_id}`,
        { oldReview, dcWait, buyer: await laneWho(env, d, laneOwner('MEDIA BUYING', team)), strat: await laneWho(env, d, laneOwner('CREATORS', team)) });
      if (!msg) continue;
      await d.slackPost(env, b.slack_channel, msg.text, msg.blocks, { username: 'Locus' });
      out.posted++;
      await runAll(env, fresh.map(q => env.DB.prepare(`UPDATE p_trybe_sub SET alerted = ?3 WHERE act_id = ?1 AND sub_id = ?2`).bind(b.act_id, q.sub_id, today)));
    } catch (e) { out.errors.push(`${b.name}: ${e.message}`); }
  }
  /* a brand not reached this run keeps this morning's row when there is one, else it is listed as missing */
  const before = safeJson(await getSetting(env, ASKS_KEY), null);
  const kept = before && before.date === today && Array.isArray(before.brands) ? before.brands.filter(r => r && !asks.some(a => a.act === r.act)) : [];
  const all = [...asks, ...kept.filter(r => brands.some(b => b.act_id === r.act))];
  const missing = brands.filter(b => !all.some(a => a.act === b.act_id)).map(b => ({ act: b.act_id, name: noDash(String(b.name || '')) }));
  await putSetting(env, ASKS_KEY, JSON.stringify({ date: today, monday, brands: all, missing })).catch(e => out.errors.push(`asks: ${e.message}`));
  out.asks = asks.length; if (missing.length) out.asks_missing = missing.length;
  /* No automatic creator Discord posts (Cole 2026-12-02): the Monday post and Friday winners no longer go out on the
     tick. POST /api/trybe/discord-weekly with a kind still posts one by hand. */
  out.discord = { skipped: 'auto posts off (Cole 2026-12-02)' };
  /* The Tue/Wed/Thu "Question of the day" is OFF (Cole 2026-11-19: the bot asking questions every day felt weird).
     It no longer runs on the tick; POST /api/trybe/discord-daily still posts one by hand. The 5pm welcome and the
     Monday / Friday posts are unchanged. Talk in the servers comes from the team, in their own words. */
  /* Discord members (2026-11-06): real run only when switched on, else a dry run so Locus can show what would happen. */
  try {
    const auto = (await getSetting(env, 'trybeDiscordAuto')) === 'on';
    const acts = ((await env.DB.prepare(`SELECT act_id FROM p_br_doc WHERE line_id = '' AND key = 'discord' AND act_id != 'agency'`).all().catch(() => ({ results: [] }))).results || []).map(r => r.act_id);
    out.discordSync = [];
    for (const a of acts) out.discordSync.push(await trybeDiscordSync(env, d, a, { dry: !auto, today }).catch(e => ({ act: a, error: e.message })));
  } catch (e) { out.discordSync = { error: e.message }; }
  await putSetting(env, 'trybeDay', today);
  return out;
}

/* ---------- recuts v2 (2026-11-06, Cole: "it needs to be put into the pipeline, that's where tasks are") ----------
   Phil's 10 recuts a month per brand. Once a month the strategist opens Ads > Trybe > a brand > Recuts: Locus lists
   the creator videos that sold the most in the last 30 days (Triple Whale sales, Meta delivery) and suggests WHAT to
   change on each from its own numbers against the brand's other creator videos:
     hook   = few people stop on it (3-second views / impressions low)  -> new opening
     tight  = they stop but leave early (thruplays / 3-second views low) -> shorter cut
     offer  = they watch but do not click (link clicks / impressions low) -> clearer deal at the end
     fresh  = it is good everywhere                                      -> 2 new openings so it lasts and scales
   The strategist keeps or changes the test, adds a note, ticks the ones to do, and presses Add to the pipeline.
   Each tick = one Production card (Brief column, owner Ravo, due in 5 days) with the whole brief: the numbers, why,
   the goal, what to change, how to deliver, and the media buyer's line. The original file goes to Frame when Frame is
   connected, else Locus keeps a copy (Trybe's own link dies in 20 minutes). Then ONE Slack line in the brand's internal
   channel says the cards are in the pipeline and why. Settings `trybeRecut:<act>:<sub_id>` = what was sent (a video is
   not suggested again for 60 days). */
const RAVO = 'U07N0RRSP4J';
const RECUT_FOLDER = 'Creator recuts';
const GUIDE_URL = 'https://claude.ai/artifact/H4RNW1uUSmA1kD3Rv6QW9u';
const pct = x => (x == null ? 'n/a' : `${(x * 100).toFixed(1)}%`);
const RECUT_TESTS = {
  hook: { label: 'New hook', why: (v, m) => `Few people stop on it: ${pct(v.hook)} watch 3 seconds, the brand's creator videos average ${pct(m.hook)}. The rest of the video sells, so a better opening should sell more.`,
    goal: 'Beat the original\'s cost per sale with a stronger first 2 seconds.',
    do: ['Open on the strongest line or the most visual moment. The product is on screen in second 1.', 'Add a headline per the edit guide, on screen for the first 2 to 3 seconds.', 'Keep everything after the opening as it is.'] },
  tight: { label: 'Tighter cut', why: (v, m) => `People stop on it but leave early: ${pct(v.hold)} of them watch it through, the brand's average is ${pct(m.hold)}.`,
    goal: 'Keep more people to the end, where the product and the deal are.',
    do: ['Cut it to 15 to 20 seconds.', 'Cut every pause, repeat and slow bit.', 'Keep the original opening.'] },
  offer: { label: 'Clearer offer', why: (v, m) => `People watch it but few click: ${pct(v.ctr)} click the link, the brand's average is ${pct(m.ctr)}.`,
    goal: 'Turn the watching into clicks with the deal on screen.',
    do: ['Add the current deal as a headline in the last 3 seconds, or a simple end card.', 'Name the product on screen once.', 'Keep the original opening and cut.'] },
  fresh: { label: 'Fresh hooks', why: () => 'It sells and its numbers are good everywhere. New openings keep it from wearing out so we can spend more on it.',
    goal: 'Two new versions that sell as well as the original, so the winner can take more budget.',
    do: ['Make 2 versions, each with a different first 2 seconds (a different line or a different shot).', 'Same middle and end as the original.', 'Headline per the edit guide.'] },
};
function pickTest(v, m) {
  if (v.hook != null && m.hook && v.hook < m.hook * 0.85) return 'hook';
  if (v.hold != null && m.hold && v.hold < m.hold * 0.85) return 'tight';
  if (v.ctr != null && m.ctr && v.ctr < m.ctr * 0.85) return 'offer';
  return 'fresh';
}
const med = a => { const s = a.filter(x => x != null && isFinite(x)).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
/** Last N days of every Trybe video of the brand: spend, sales (Triple Whale), and the delivery rates, best seller first. */
export async function trybeRecutPicks(env, d, act, { days = 30, n = 10, today, includeRecent = false } = {}) {
  await ensureTrybe(env);
  today = today || (d.centralDate ? d.centralDate() : new Date().toISOString().slice(0, 10));
  const from = addDays(today, -days);
  const ads = (await env.DB.prepare(`SELECT ad_id, name FROM p_trybe_ad WHERE act_id = ?1`).bind(act).all()).results || [];
  const ids = ads.map(a => String(a.ad_id));
  const acts = await metaActs(env, act);
  const byAd = new Map();
  for (let i = 0; i < ids.length; i += 60) {
    const chunk = ids.slice(i, i + 60);
    const ph = chunk.map((_, j) => `?${j + 2}`).join(', ');
    const aph = acts.map((_, j) => `?${chunk.length + 2 + j}`).join(', ');
    const rows = (await env.DB.prepare(`SELECT ad_id, SUM(spend) s, SUM(impressions) im, SUM(video_3s) v3, SUM(video_thruplay) tp, SUM(link_clicks) lc FROM ad_daily
      WHERE date >= ?1 AND ad_id IN (${ph}) AND act_id IN (${aph}) GROUP BY ad_id`).bind(from, ...chunk, ...acts).all().catch(() => ({ results: [] }))).results || [];
    for (const r of rows) byAd.set(String(r.ad_id), r);
  }
  const money = await creatorMoney(env, act, ids, from);
  const vids = new Map();
  for (const a of ads) {
    const tid = trybeIdOf(a.name); if (!tid) continue;
    const r = byAd.get(String(a.ad_id)) || {}, o = (money.byAd.get(String(a.ad_id)) || {}).orders || 0;
    const g = vids.get(tid) || { trybe_id: tid, spend: 0, orders: 0, im: 0, v3: 0, tp: 0, lc: 0, ads: 0 };
    g.spend += +r.s || 0; g.orders += o; g.im += +r.im || 0; g.v3 += +r.v3 || 0; g.tp += +r.tp || 0; g.lc += +r.lc || 0; g.ads++;
    vids.set(tid, g);
  }
  const subs = new Map(((await env.DB.prepare(`SELECT sub_id, trybe_id, creator, product, thumb FROM p_trybe_sub WHERE act_id = ?1`).bind(act).all()).results || []).map(s => [s.trybe_id, s]));
  const sent = new Map(((await env.DB.prepare(`SELECT key, value FROM settings WHERE key LIKE ?1`).bind(`trybeRecut:${act}:%`).all().catch(() => ({ results: [] }))).results || [])
    .map(r => [r.key.split(':').pop(), safeJson(r.value, {}) || {}]));
  const all = [...vids.values()].filter(v => v.im >= 1000).map(v => ({ ...v, hook: v.im ? v.v3 / v.im : null, hold: v.v3 ? v.tp / v.v3 : null, ctr: v.im ? v.lc / v.im : null }));
  const m = { hook: med(all.map(v => v.hook)), hold: med(all.map(v => v.hold)), ctr: med(all.map(v => v.ctr)) };
  const goal = +((await env.DB.prepare(`SELECT target_cpa FROM brands WHERE id = ?1`).bind(act).first().catch(() => null))?.target_cpa) || null;
  const recent = s => s && s.at && daysBetween(String(s.at).slice(0, 10), today) < 60;
  const picks = all.filter(v => v.orders > 0 && subs.get(v.trybe_id)?.sub_id && (includeRecent || !recent(sent.get(subs.get(v.trybe_id).sub_id))))
    .sort((a, z) => z.orders - a.orders || z.spend - a.spend).slice(0, n)
    .map(v => { const s = subs.get(v.trybe_id); const test = pickTest(v, m);
      return { sub_id: s.sub_id, trybe_id: v.trybe_id, creator: s.creator, product: shortProduct(s.product), thumb: s.thumb || null,
        spend: round2(v.spend), orders: Math.round(v.orders), cpa: v.orders ? round2(v.spend / v.orders) : null, hook: v.hook, hold: v.hold, ctr: v.ctr,
        test, why: noDash(RECUT_TESTS[test].why(v, m)) }; });
  return { act, from, today, days, goal_cpa: goal, brand_avg: m, tests: Object.fromEntries(Object.entries(RECUT_TESTS).map(([k, t]) => [k, t.label])),
    picks, recently: [...sent.entries()].filter(([, s]) => recent(s)).length };
}
async function recutFolder(env, d, act) {
  const p = await frameProject(env, { listAccounts: async e => (await d.listBrands(e)).map(b => ({ act_id: b.act_id, name: b.name })) }, { brand: act }, {});
  const kids = await frameApi(env, 'GET', `/accounts/${p.account}/folders/${p.root}/children?page_size=100`);
  let f = (kids.data || []).find(i => i.type === 'folder' && i.name.toLowerCase() === RECUT_FOLDER.toLowerCase());
  if (!f) f = (await frameApi(env, 'POST', `/accounts/${p.account}/folders/${p.root}/folders`, { data: { name: RECUT_FOLDER } })).data;
  if (!f?.id) throw new Error('Frame made no "Creator recuts" folder.');
  return { account: p.account, folder: f.id, url: `https://next.frame.io/project/${p.id}/${f.id}` };
}
/** The original file where the editor can get it: Frame when connected, else a Locus copy. */
async function recutFile(env, d, act, subId, name) {
  const k = await keyFor(env, act);
  if (!k || !k.key) throw new Error('No Trybe key for this brand yet.');
  const s = await trybeGet(d, k.key, `/submissions/${encodeURIComponent(subId)}`);
  if (s.media_type && s.media_type !== 'video') throw new Error('That one is not a video.');
  if (!s.asset?.url) throw new Error('Trybe sent no file for that video.');
  try {
    const where = await recutFolder(env, d, act);
    const up = await frameApi(env, 'POST', `/accounts/${where.account}/folders/${where.folder}/files/remote_upload`, { data: { name, source_url: s.asset.url } });
    return { via: 'frame', link: where.url, file: up.data?.id || null };
  } catch (e) {
    if (!env.MEDIA) throw e;
    const r = await fetch(s.asset.url);
    if (!r.ok) throw new Error(`Trybe's file did not download (${r.status}).`);
    const id = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`trybe-recut:${act}:${subId}`)))].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('');
    await env.MEDIA.put(`studio/vid/${id}.mp4`, await r.arrayBuffer(), { httpMetadata: { contentType: 'video/mp4', contentDisposition: `attachment; filename="${name}"` } });
    return { via: 'locus', link: `https://mobius-account-health.mobius-digital.workers.dev/studio-vid/${id}.mp4`, file: null };
  }
}
const hEsc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** One recut's card: title + the brief as the Production page (v2 html), in the shape the team's briefs use. */
export async function trybeRecutBrief(env, d, act, subId, { test, note = '', why = '', today } = {}) {
  today = today || (d.centralDate ? d.centralDate() : new Date().toISOString().slice(0, 10));
  const own = await env.DB.prepare(`SELECT sub_id, trybe_id, creator, product FROM p_trybe_sub WHERE act_id = ?1 AND sub_id = ?2`).bind(act, subId).first();
  if (!own) throw new Error('No such video for this brand.');
  const pk = (await trybeRecutPicks(env, d, act, { n: 200, today, includeRecent: true }).catch(() => ({ picks: [] }))).picks.find(p => p.sub_id === subId) || {};
  test = RECUT_TESTS[test] ? test : (pk.test || 'fresh');
  const T = RECUT_TESTS[test];
  const product = shortProduct(own.product) || 'the product';
  const name = noDash(`${own.creator || 'Creator'} - ${product} - ${own.trybe_id} - ORIGINAL.mp4`).replace(/[\\/:*?"<>|]/g, '');
  const f = await recutFile(env, d, act, subId, name);
  const goalCpa = +((await env.DB.prepare(`SELECT target_cpa FROM brands WHERE id = ?1`).bind(act).first().catch(() => null))?.target_cpa) || null;
  const nums = pk.orders ? `${pk.orders} sale${pk.orders === 1 ? '' : 's'} on $${Math.round(pk.spend)} in the last 30 days ($${Math.round(pk.cpa)} per sale${goalCpa ? `, goal $${Math.round(goalCpa)}` : ''}).` : 'Picked by the strategist.';
  const P = (label, html) => `<p><strong>${label}</strong></p><p>${html}</p><p><br></p>`;
  const ul = items => `<ul>${items.map(x => `<li>${hEsc(x)}</li>`).join('')}</ul><p><br></p>`;
  const html = [
    P('What this is', `A recut of ${hEsc(own.creator)}'s ${hEsc(product)} video (Trybe ${hEsc(own.trybe_id)}), one of the brand's best selling creator videos. The original keeps running. Your version runs next to it.`),
    P('Numbers', hEsc(nums)),
    P(`Test: ${hEsc(T.label)}`, hEsc(why || pk.why || T.why({}, {}))),
    P('Goal', hEsc(T.goal)),
    `<p><strong>What to change</strong></p>${ul(T.do)}`,
    note ? P('Strategist note', hEsc(note)) : '',
    P('Text', `Follow the brand's edit guide: <a target="_blank" rel="noopener" href="${GUIDE_URL}">${GUIDE_URL}</a>`),
    P('Original file', `<a target="_blank" rel="noopener" href="${hEsc(f.link)}">${f.via === 'frame' ? 'Frame, Creator recuts' : 'Download the original'}</a>`),
    `<p><strong>Deliver</strong></p>${ul([`9:16, 1080x1920, the creator's own audio, no music over talking.`, `Name it RECUT ${own.trybe_id} ${T.label} v1 and upload it to this card.`, `Keep the creator's face and voice. Do not change what they say.`])}`,
    `<p><strong>FOR MEDIABUYER</strong></p>${ul(['Launch in the same ad set as the original, on the creator\'s handle (partnership ad), same copy.', 'Judge after it spends 2x the goal and runs 3 days. Keep the cheaper one per sale.'])}`,
  ].join('');
  const rec = { at: new Date().toISOString(), test, note: String(note || '').slice(0, 500), creator: own.creator, product, trybe_id: own.trybe_id, via: f.via, folder: f.link, file: f.file, name };
  await putSetting(env, `trybeRecut:${act}:${subId}`, JSON.stringify(rec));
  return { title: noDash(`Recut: ${own.creator} ${product} (${T.label})`).slice(0, 300), html, format: 'UGC', owner: 'Ravo', due: addDays(today, 5), test, sub_id: subId, file: f.link, via: f.via };
}
/** The one Slack line after the cards are made: in the brand's internal channel, Ravo tagged. */
export async function trybeRecutAnnounce(env, d, act, cards) {
  /* 2026-11-26: a quiet job (jobflags.js jobOn:trybeRecutPost) under the creator program switch. The cards are assigned
     to the editor and show in his My day. */
  if (!(await jobOn(env, 'trybeRecutPost')) || !(await featureOn(env, 'creatorProgram'))) return { ok: true, quiet: true };
  const brand = (await d.listBrands(env)).find(b => b.act_id === act);
  if (!brand?.slack_channel || !d.slackPost || !cards?.length) return { ok: false };
  const tests = [...new Set(cards.map(c => (RECUT_TESTS[c.test] || {}).label).filter(Boolean))];
  const nums = cards.map(c => c.num).filter(Boolean).map(n => `#${n}`).join(', ');
  /* 2026-11-09 (the lane format, lane.js): "*CREATORS · Brand*", Ravo tagged with the ask, one short why. */
  const m = laneBlocks({ lane: 'CREATORS', brand: brand.name, who: RAVO, ask: `Recut ${cards.length} creator video${cards.length === 1 ? '' : 's'}${nums ? ` (${nums})` : ''}, due in 5 days`,
    why: `the top sellers of the last 30 days; tests: ${tests.join(', ')}. Each card has the numbers, the goal and the original file` });
  await d.slackPost(env, brand.slack_channel, noDash(m.text), m.blocks, { username: 'Locus' });
  return { ok: true };
}
export async function trybeRecuts(env, act) {
  const rows = (await env.DB.prepare(`SELECT key, value FROM settings WHERE key LIKE ?1`).bind(`trybeRecut:${act}:%`).all().catch(() => ({ results: [] }))).results || [];
  return rows.map(r => ({ sub_id: r.key.split(':').pop(), ...(safeJson(r.value, {}) || {}) })).sort((a, z) => String(z.at).localeCompare(String(a.at)));
}

/* ---------- Discord join + daily sync (2026-11-06, Cole: "make sure it's automatic", "clean, not random") ----------
   Creators join through a Locus link, not a plain Discord invite, so Locus knows which Discord account is which Trybe
   creator. The page: Join with Discord (Discord sign in, scopes identify + guilds.join) -> "Find your Trybe profile"
   (type your name as it shows on Trybe; Trybe's API gives no emails) -> pick your photo -> the bot adds them to the
   brand's server. Only creators on the brand's live Trybe roster can finish; a profile can be claimed once.
   Daily sync (off until Cole's yes, settings trybeDiscordAuto = 'on'; a dry run is always available):
     left the Trybe program            -> removed from the server
     no video submitted in 60 days     -> warned on day 53 (DM), removed on day 60; rejoin by submitting again
     VIP milestone (TW sales of their videos in 60 days >= the brand's bar, and 50%+ approved) -> VIP role, Slack note
     VIP with no approved video in 60 days -> back to Core (VIP role off)
   Tables: p_dc_member (who is who), p_dc_join (sign-in in progress). Settings: discordOAuth {client_id, secret},
   trybeVipBar:<act> (dollars), trybeDiscordAuto, trybeDiscordPlan:<act> (last run). */
const DC_CLIENT_ID = '1567972923413631028';
const JOIN_BASE = 'https://mobius-account-health.mobius-digital.workers.dev';
const VIP_BAR = { brand_grunk_dolfer: 750, brand_dartee_golf: 1200, brand_ice_and_gold: 1500, brand_party_patch: 500 };
const INACTIVE_DAYS = 60, WARN_DAYS = 53;
async function ensureDcTables(env) {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS p_dc_member (act_id TEXT, creator_id TEXT, discord_id TEXT, username TEXT, name TEXT, joined_at TEXT, vip INTEGER DEFAULT 0,
    vip_at TEXT, warned_at TEXT, removed_at TEXT, reason TEXT, PRIMARY KEY (act_id, creator_id))`).run();
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS p_dc_join (state TEXT PRIMARY KEY, act_id TEXT, discord_id TEXT, username TEXT, token TEXT, created_at TEXT)`).run();
  for (const c of ['email TEXT', 'tries INTEGER']) await env.DB.prepare(`ALTER TABLE p_dc_join ADD COLUMN ${c}`).run().catch(() => {});
  await env.DB.prepare(`ALTER TABLE p_dc_member ADD COLUMN welcomed_at TEXT`).run().catch(() => {});
  /* Posting levels (dclevels.js, 2026-12-08) and GoAffPro members (creator_id 'gap_<affiliate id>', source 'goaffpro'). */
  for (const c of ['level TEXT', 'level_at TEXT', 'nudged_at TEXT', 'nudged14_at TEXT', 'source TEXT', 'email TEXT', 'crossed_at TEXT'])
    await env.DB.prepare(`ALTER TABLE p_dc_member ADD COLUMN ${c}`).run().catch(() => {});
}
/* ---------- GoAffPro (Party Patch's affiliate app, 2026-12-08) ----------
   One server for everyone (Cole's plan 12-01): affiliates who signed up on GoAffPro join the creator Discord too, not
   only Trybe creators. The brand's GoAffPro API key (GoAffPro admin: Settings > Advanced > API Keys) is pasted in
   Locus by a person (PUT /api/trybe/goaffpro) and kept in settings goaffpro:<act>; it never leaves this file.
   Admin API: GET https://api.goaffpro.com/v1/admin/affiliates?email=&status=approved&fields=..., header
   x-goaffpro-access-token, answer { affiliates: [...] }. */
const GAP_API = 'https://api.goaffpro.com/v1';
const GAP_FIELDS = 'id,name,first_name,last_name,email,ref_code,status';
async function gapKey(env, act) { return (await getSetting(env, `goaffpro:${act}`)) || ''; }
async function gapGet(key, p) {
  const r = await fetch(`${GAP_API}${p}`, { headers: { 'x-goaffpro-access-token': key, Accept: 'application/json', 'User-Agent': 'locus-creators' } });
  if (r.status === 401 || r.status === 403) throw new Error('GoAffPro did not accept the API key.');
  if (!r.ok) throw new Error(`GoAffPro answered ${r.status}`);
  return r.json();
}
/** An approved affiliate with this email, or null. */
export async function gapAffiliateByEmail(env, act, email, { strict = false } = {}) {
  const key = await gapKey(env, act), e = String(email || '').trim().toLowerCase();
  if (!key || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return null;
  /* strict: a GoAffPro error throws (the page says "try again"), never reads as "not an affiliate". */
  const j = await gapGet(key, `/admin/affiliates?email=${encodeURIComponent(e)}&fields=${GAP_FIELDS}`).catch(err => { if (strict) throw err; return null; });
  const a = ((j && j.affiliates) || []).find(x => String(x.email || '').toLowerCase() === e && (!x.status || x.status === 'approved'));
  return a ? { id: String(a.id), name: a.name || [a.first_name, a.last_name].filter(Boolean).join(' ') || e.split('@')[0], email: e } : null;
}
/** Every approved affiliate (id, name, email), paged by since_id like the orders read. null = not connected or GoAffPro failed. */
export async function gapAllAffiliates(env, act) {
  const key = await gapKey(env, act); if (!key) return null;
  const out = []; let sinceId = 0;
  try {
    for (let page = 0; page < 40; page++) {
      const j = await gapGet(key, `/admin/affiliates?fields=${GAP_FIELDS}&limit=250${sinceId ? `&since_id=${sinceId}` : ''}`);
      const rows = (j && j.affiliates) || [];
      out.push(...rows.filter(a => !a.status || a.status === 'approved'));
      if (rows.length < 250) break;
      const next = Math.max(...rows.map(a => +a.id || 0)); if (!next || next <= sinceId) break; sinceId = next;
    }
  } catch { return null; }
  return out;
}
async function brandBySlug(env, slug) {
  return env.DB.prepare(`SELECT act_id, slug, display_name FROM p_amb_brand WHERE slug = ?1`).bind(slug).first().catch(() => null);
}
async function oauthCfg(env) { return safeJson(await getSetting(env, 'discordOAuth'), null) || {}; }
const pageHtml = (title, body, look = {}) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${hEsc(title)}</title>
<style>:root{--c:${/^#[0-9a-f]{6}$/i.test(look.color || '') ? look.color : '#1f5c4a'}}*{box-sizing:border-box}body{margin:0;font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f4f5f3;color:#16191b;display:grid;place-items:center;min-height:100vh;padding:20px}
.card{background:#fff;border:1px solid #dcdfdc;border-radius:16px;padding:28px 24px;max-width:440px;width:100%;display:grid;gap:14px;text-align:center}.av{width:72px;height:72px;border-radius:50%;margin:0 auto;object-fit:cover;background:#eee}
h1{font-size:22px;margin:0}p{margin:0;color:#5d6468}.btn{display:block;background:var(--c);color:#fff;text-decoration:none;font-weight:700;padding:13px 16px;border-radius:10px;border:0;font-size:16px;cursor:pointer;width:100%}
.btn.dc{background:#5865F2}input{font:inherit;padding:12px;border:1px solid #cfd3cf;border-radius:10px;width:100%}.pick{display:grid;gap:8px}.who{display:flex;gap:12px;align-items:center;text-align:left;padding:10px;border:1px solid #dcdfdc;border-radius:12px;background:#fff;cursor:pointer;font:inherit;width:100%}
.who img{width:44px;height:44px;border-radius:50%;object-fit:cover;background:#eee}.who b{display:block}.bad{color:#b4372b}.steps{font-size:13px;color:#8a9194}</style></head><body><main class="card">${body}</main></body></html>`;
const html = (s, status = 200) => new Response(s, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
async function liveRoster(env, d, act) {
  const k = await keyFor(env, act);
  if (!k || !k.key) return null;
  return (await pages(d, k.key, '/creators', {}, 10).catch(() => null));
}
/** Public pages: /join/<slug>, /join/callback, /join/find, /join/claim. */
export async function handleTrybeJoin(request, env, url, path, d) {
  if (!path.startsWith('/join/')) return null;
  await ensureDcTables(env);
  const cfg = await oauthCfg(env);
  const redirect = `${JOIN_BASE}/join/callback`;
  if (path === '/join/callback') {
    const code = url.searchParams.get('code'), state = url.searchParams.get('state') || '';
    const [slug] = state.split('.');
    const b = await brandBySlug(env, slug);
    if (!code || !b) return html(pageHtml('Join', '<h1>That link did not work</h1><p>Open the join link again from Trybe.</p>'), 400);
    const tr = await fetch(`${DC_API}/oauth2/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: cfg.client_id || DC_CLIENT_ID, client_secret: cfg.secret || '', grant_type: 'authorization_code', code, redirect_uri: redirect }) });
    const tok = await tr.json().catch(() => ({}));
    if (!tok.access_token) return html(pageHtml('Join', '<h1>Discord did not let us in</h1><p>Try the join link again. If it keeps happening, message the team in Trybe.</p>'), 400);
    const me = await (await fetch(`${DC_API}/users/@me`, { headers: { Authorization: `Bearer ${tok.access_token}` } })).json().catch(() => ({}));
    await env.DB.prepare(`INSERT OR REPLACE INTO p_dc_join (state, act_id, discord_id, username, token, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)`)
      .bind(state, b.act_id, me.id || null, me.username || null, tok.access_token, new Date().toISOString()).run();
    const done = await env.DB.prepare(`SELECT creator_id, name, username, email FROM p_dc_member WHERE act_id = ?1 AND discord_id = ?2 AND removed_at IS NULL`).bind(b.act_id, me.id).first().catch(() => null);
    if (done) return /^gap_/.test(done.creator_id) ? gapFinish(env, b, state, { id: done.creator_id.slice(4), name: done.name || done.username, email: done.email || '' }) : claimFinish(env, d, b, state, done.creator_id);
    /* GoAffPro affiliates (2026-12-08): Trybe comes first (most creators are on both, and only the Trybe link counts
       uploads toward Featured and VIP); someone not on Trybe joins with their affiliate email below, filled in with
       their verified Discord email when they have one. */
    const gap = !!(await gapKey(env, b.act_id));
    if (gap && me.email && me.verified) await env.DB.prepare(`UPDATE p_dc_join SET email = ?2 WHERE state = ?1`).bind(state, String(me.email).toLowerCase()).run().catch(() => {});
    return html(pageHtml(`Join ${b.display_name}`, `<h1>Find your Trybe profile</h1><p>Type your name the way it shows on Trybe.</p>
      <form method="get" action="/join/find"><input type="hidden" name="s" value="${hEsc(state)}"><input name="q" autofocus required placeholder="Your name on Trybe" aria-label="Your name on Trybe"><p style="margin-top:10px"><button class="btn">Find me</button></p></form>
      ${gap ? gapForm(state, false, me.verified ? me.email : '') : ''}<p class="steps">Step 2 of 3</p>`));
  }
  if (path === '/join/find') {
    const state = url.searchParams.get('s') || '', q = String(url.searchParams.get('q') || '').toLowerCase().trim();
    const j = await env.DB.prepare(`SELECT act_id FROM p_dc_join WHERE state = ?1`).bind(state).first().catch(() => null);
    if (!j) return html(pageHtml('Join', '<h1>Start again</h1><p>Open the join link from Trybe.</p>'), 400);
    const roster = (await liveRoster(env, d, j.act_id)) || [];
    const words = q.split(/\s+/).filter(Boolean);
    const hits = roster.filter(c => words.length && words.every(w => String(c.name || '').toLowerCase().includes(w))).slice(0, 6);
    const list = hits.map(c => `<form method="post" action="/join/claim"><input type="hidden" name="s" value="${hEsc(state)}"><input type="hidden" name="c" value="${hEsc(c.id)}">
      <button class="who"><img src="${hEsc(c.avatar_url || '')}" alt=""><span><b>${hEsc(c.name)}</b><span>That's me</span></span></button></form>`).join('');
    return html(pageHtml('Find your profile', hits.length ? `<h1>Is this you?</h1><p>Tap your profile.</p><div class="pick">${list}</div><p><a href="/join/callback-retry?s=${encodeURIComponent(state)}">Not you? Search again</a></p><p class="steps">Step 3 of 3</p>`
      : `<h1>We could not find you</h1><p>Use the exact name on your Trybe profile. You need to be accepted into the program on Trybe first.</p><form method="get" action="/join/find"><input type="hidden" name="s" value="${hEsc(state)}"><input name="q" required placeholder="Your name on Trybe" aria-label="Your name on Trybe"><p style="margin-top:10px"><button class="btn">Search again</button></p></form>${(await gapKey(env, j.act_id)) ? gapForm(state) : ''}`));
  }
  if (path === '/join/gap' && request.method === 'POST') {
    const f = await request.formData();
    const state = String(f.get('s') || ''), email = String(f.get('e') || '');
    const j = await env.DB.prepare(`SELECT act_id, tries FROM p_dc_join WHERE state = ?1`).bind(state).first().catch(() => null);
    const b = j ? await env.DB.prepare(`SELECT act_id, slug, display_name FROM p_amb_brand WHERE act_id = ?1`).bind(j.act_id).first() : null;
    if (!b) return html(pageHtml('Join', '<h1>Start again</h1><p>Open the join link again.</p>'), 400);
    /* 5 tries per sign-in, so the form is not a way to test which emails are affiliates. */
    if ((+j.tries || 0) >= 5) return html(pageHtml('Join', '<h1>Too many tries</h1><p>Message the team and we will get you in.</p>'), 429);
    await env.DB.prepare(`UPDATE p_dc_join SET tries = COALESCE(tries, 0) + 1 WHERE state = ?1`).bind(state).run();
    let aff;
    try { aff = await gapAffiliateByEmail(env, b.act_id, email, { strict: true }); }
    catch { return html(pageHtml('Join', '<h1>We could not check right now</h1><p>Try again in a minute.</p>'), 502); }
    if (!aff) return html(pageHtml('Join', `<h1>We could not find that email</h1><p>Use the email you signed up with on the ${hEsc(b.display_name)} affiliate program. Your application needs to be approved first.</p>${gapForm(state, true)}`), 404);
    return gapFinish(env, b, state, aff);
  }
  if (path === '/join/callback-retry') {
    const state = url.searchParams.get('s') || '';
    return html(pageHtml('Find your profile', `<h1>Find your Trybe profile</h1><form method="get" action="/join/find"><input type="hidden" name="s" value="${hEsc(state)}"><input name="q" required placeholder="Your name on Trybe" aria-label="Your name on Trybe"><p style="margin-top:10px"><button class="btn">Find me</button></p></form>`));
  }
  if (path === '/join/claim' && request.method === 'POST') {
    const f = await request.formData();
    const state = String(f.get('s') || ''), cid = String(f.get('c') || '');
    const j = await env.DB.prepare(`SELECT act_id FROM p_dc_join WHERE state = ?1`).bind(state).first().catch(() => null);
    const b = j ? await env.DB.prepare(`SELECT act_id, slug, display_name FROM p_amb_brand WHERE act_id = ?1`).bind(j.act_id).first() : null;
    if (!b) return html(pageHtml('Join', '<h1>Start again</h1><p>Open the join link from Trybe.</p>'), 400);
    return claimFinish(env, d, b, state, cid);
  }
  // /join/<slug>: the first page
  const slug = path.slice('/join/'.length).replace(/\/$/, '');
  const b = await brandBySlug(env, slug);
  const dcd = b ? await dcDoc(env, b.act_id) : null;
  if (!b || !dcd || !dcd.guild_id) return html(pageHtml('Join', '<h1>No creator Discord here yet</h1>'), 404);
  const state = `${slug}.${crypto.randomUUID().replace(/-/g, '')}`;
  const gap = !!(await gapKey(env, b.act_id));
  const auth = `https://discord.com/oauth2/authorize?${new URLSearchParams({ client_id: cfg.client_id || DC_CLIENT_ID, response_type: 'code', redirect_uri: redirect, scope: gap ? 'identify guilds.join email' : 'identify guilds.join', state, prompt: 'none' })}`;
  const look = dcd.look || {};
  return html(pageHtml(`Join ${b.display_name} Creators`, `${/^https:/.test(look.avatar || '') ? `<img class="av" src="${hEsc(look.avatar)}" alt="">` : ''}<h1>${hEsc(b.display_name)} Creators</h1>
    <p>The creator Discord: this week's videos to film, notes before you upload, the winners every Friday and the Monday call.</p>
    <a class="btn dc" href="${hEsc(auth)}">Join with Discord</a><p class="steps">Step 1 of 3. For creators in the ${hEsc(b.display_name)} program on Trybe${gap ? ' or the affiliate program' : ''}.</p>`, look));
}
const gapForm = (state, focus = false, email = '') => `<p style="margin-top:6px"><b>Not on Trybe? Join with your affiliate email</b></p><form method="post" action="/join/gap"><input type="hidden" name="s" value="${hEsc(state)}"><input name="e" type="email" required${focus ? ' autofocus' : ''}${email ? ` value="${hEsc(email)}"` : ''} placeholder="The email you signed up with" aria-label="Affiliate email"><p style="margin-top:10px"><button class="btn">Join as an affiliate</button></p></form>`;
/** The New role for someone just in, on a levels server. */
async function giveNewRole(env, act, dcd, tok, discordId, creatorId) {
  if (!dcd.levels || !dcd.roles || !dcd.roles.new) return;
  const row = await env.DB.prepare(`SELECT level FROM p_dc_member WHERE act_id = ?1 AND creator_id = ?2`).bind(act, creatorId).first().catch(() => null);
  if (row && row.level && row.level !== 'new') return;   // already Active or Featured: the levels run owns their role
  if (!(await dcRole(tok, 'PUT', `/guilds/${dcd.guild_id}/members/${discordId}/roles/${dcd.roles.new}`))) return;
  await env.DB.prepare(`UPDATE p_dc_member SET level = COALESCE(level, 'new'), level_at = COALESCE(level_at, ?3) WHERE act_id = ?1 AND creator_id = ?2`).bind(act, creatorId, new Date().toISOString()).run();
}
async function gapFinish(env, b, state, aff) {
  const j = await env.DB.prepare(`SELECT * FROM p_dc_join WHERE state = ?1`).bind(state).first().catch(() => null);
  const dcd = await dcDoc(env, b.act_id); const tok = (await dcDoc(env, 'agency') || {}).token;
  if (!j || !dcd || !tok) return html(pageHtml('Join', '<h1>Start again</h1><p>Open the join link again.</p>'), 400);
  const cid = `gap_${aff.id}`;
  const taken = await env.DB.prepare(`SELECT discord_id FROM p_dc_member WHERE act_id = ?1 AND creator_id = ?2 AND removed_at IS NULL`).bind(b.act_id, cid).first().catch(() => null);
  if (taken && taken.discord_id !== j.discord_id) return html(pageHtml('Join', '<h1>That affiliate is already linked</h1><p>Message the team and we will sort it.</p>'), 409);
  const add = await fetch(`${DC_API}/guilds/${dcd.guild_id}/members/${j.discord_id}`, { method: 'PUT', headers: { Authorization: `Bot ${tok}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ access_token: j.token }) });
  if (!add.ok && add.status !== 204) return html(pageHtml('Join', `<h1>Discord said no (${add.status})</h1><p>Try again in a minute.</p>`), 502);
  await env.DB.prepare(`INSERT INTO p_dc_member (act_id, creator_id, discord_id, username, name, joined_at, source, email) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'goaffpro', ?7)
    ON CONFLICT(act_id, creator_id) DO UPDATE SET discord_id = excluded.discord_id, username = excluded.username, name = COALESCE(excluded.name, name), email = COALESCE(NULLIF(excluded.email, ''), email), removed_at = NULL, reason = NULL, warned_at = NULL`)
    .bind(b.act_id, cid, j.discord_id, j.username, aff.name, new Date().toISOString(), aff.email).run();
  await giveNewRole(env, b.act_id, dcd, tok, j.discord_id, cid).catch(() => {});
  await env.DB.prepare(`DELETE FROM p_dc_join WHERE state = ?1`).bind(state).run();
  const start = dcd.channels && dcd.channels[SETUP_CHANNEL] ? `https://discord.com/channels/${dcd.guild_id}/${dcd.channels[SETUP_CHANNEL]}` : `https://discord.com/channels/${dcd.guild_id}`;
  return html(pageHtml("You're in", `<h1>You're in, ${hEsc(firstName(aff.name))}</h1><p>Start with #get-set-up. This week's videos are in #this-week.</p><a class="btn dc" href="${start}">Open Discord</a>`, dcd.look || {}));
}
async function claimFinish(env, d, b, state, cid) {
  const j = await env.DB.prepare(`SELECT * FROM p_dc_join WHERE state = ?1`).bind(state).first().catch(() => null);
  const dcd = await dcDoc(env, b.act_id); const tok = (await dcDoc(env, 'agency') || {}).token;
  if (!j || !dcd || !tok) return html(pageHtml('Join', '<h1>Start again</h1><p>Open the join link from Trybe.</p>'), 400);
  const roster = (await liveRoster(env, d, b.act_id)) || [];
  const c = roster.find(x => x.id === cid);
  if (!c) return html(pageHtml('Join', '<h1>Not on the roster</h1><p>You need to be accepted into the program on Trybe first.</p>'), 403);
  const taken = await env.DB.prepare(`SELECT discord_id FROM p_dc_member WHERE act_id = ?1 AND creator_id = ?2 AND removed_at IS NULL`).bind(b.act_id, cid).first().catch(() => null);
  if (taken && taken.discord_id !== j.discord_id) return html(pageHtml('Join', '<h1>That profile is already linked</h1><p>Message the team in Trybe and we will sort it.</p>'), 409);
  const add = await fetch(`${DC_API}/guilds/${dcd.guild_id}/members/${j.discord_id}`, { method: 'PUT', headers: { Authorization: `Bot ${tok}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ access_token: j.token }) });
  if (!add.ok && add.status !== 204) return html(pageHtml('Join', `<h1>Discord said no (${add.status})</h1><p>Try again in a minute. If it keeps happening, message the team in Trybe.</p>`), 502);
  /* email = the verified Discord email when GoAffPro was connected at sign-in (cross prompts match it, 2026-12-16). */
  await env.DB.prepare(`INSERT INTO p_dc_member (act_id, creator_id, discord_id, username, name, joined_at, email) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
    ON CONFLICT(act_id, creator_id) DO UPDATE SET discord_id = excluded.discord_id, username = excluded.username, name = excluded.name, email = COALESCE(NULLIF(excluded.email, ''), email), removed_at = NULL, reason = NULL, warned_at = NULL`)
    .bind(b.act_id, cid, j.discord_id, j.username, c.name || null, new Date().toISOString(), j.email || null).run();
  await giveNewRole(env, b.act_id, dcd, tok, j.discord_id, cid).catch(() => {});
  await env.DB.prepare(`DELETE FROM p_dc_join WHERE state = ?1`).bind(state).run();
  const setup = dcd.levels && dcd.channels && dcd.channels[SETUP_CHANNEL];
  const open = setup ? `https://discord.com/channels/${dcd.guild_id}/${setup}` : `https://discord.com/channels/${dcd.guild_id}`;
  return html(pageHtml("You're in", `<h1>You're in, ${hEsc(firstName(c.name))}</h1><p>Start with ${setup ? '#get-set-up' : '#welcome'}. This week's videos are in #this-week.</p><a class="btn dc" href="${open}">Open Discord</a>`, dcd.look || {}));
}
/** A role change that waits out Discord's rate limit (up to 3 tries). true only when it went through. */
async function dcRole(tok, method, p) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch(`${DC_API}${p}`, { method, headers: { Authorization: `Bot ${tok}` } });
    if (r.ok || r.status === 204) return true;
    if (r.status !== 429) return method === 'DELETE' && r.status === 404;
    const wait = Math.min(10, +((await r.json().catch(() => ({}))).retry_after) || 1);
    await new Promise(res => setTimeout(res, wait * 1000 + 100));
  }
  return false;
}
async function dcCall(tok, method, p, body) {
  const r = await fetch(`${DC_API}${p}`, { method, headers: { Authorization: `Bot ${tok}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return r.ok || r.status === 204 || r.status === 404;
}
/** One brand's sync. dry = report only. */
export async function trybeDiscordSync(env, d, act, { dry = true, today } = {}) {
  await ensureDcTables(env);
  today = today || (d.centralDate ? d.centralDate() : new Date().toISOString().slice(0, 10));
  const dcd = await dcDoc(env, act); const tok = (await dcDoc(env, 'agency') || {}).token;
  if (!dcd || !dcd.guild_id || !tok) return { act, skipped: 'no Discord server' };
  const members = (await env.DB.prepare(`SELECT * FROM p_dc_member WHERE act_id = ?1 AND removed_at IS NULL`).bind(act).all()).results || [];
  const roster = await liveRoster(env, d, act);
  if (!roster) return { act, skipped: 'Trybe did not send the roster, nothing done' };
  const onRoster = new Set(roster.map(c => c.id));
  const subs = (await env.DB.prepare(`SELECT creator_id, trybe_id, status, created_at FROM p_trybe_sub WHERE act_id = ?1`).bind(act).all()).results || [];
  const ads = (await env.DB.prepare(`SELECT ad_id, name FROM p_trybe_ad WHERE act_id = ?1`).bind(act).all()).results || [];
  const from = addDays(today, -INACTIVE_DAYS);
  const money = await creatorMoney(env, act, ads.map(a => String(a.ad_id)), from).catch(() => ({ byAd: new Map() }));
  const revByAd = new Map();
  if (ads.length) {
    for (let i = 0; i < ads.length; i += 60) {
      const chunk = ads.slice(i, i + 60).map(a => String(a.ad_id)); const ph = chunk.map((_, k) => `?${k + 2}`).join(', ');
      const rows = (await env.DB.prepare(`SELECT ad_id, SUM(revenue) AS r FROM tw_ad_attr WHERE date >= ?1 AND ad_id IN (${ph}) AND act_id = ?${chunk.length + 2} AND model = ?${chunk.length + 3} AND (platform = 'meta' OR platform IS NULL) GROUP BY ad_id`)
        .bind(from, ...chunk, act, ATTR_MODEL).all().catch(() => ({ results: [] }))).results || [];
      for (const r of rows) revByAd.set(String(r.ad_id), +r.r || 0);
    }
  }
  const tidToCreator = new Map(subs.map(s => [s.trybe_id, s.creator_id]));
  const sales = new Map(), orders = new Map();
  for (const a of ads) { const cr = tidToCreator.get(trybeIdOf(a.name)); if (!cr) continue; sales.set(cr, (sales.get(cr) || 0) + (revByAd.get(String(a.ad_id)) || 0)); orders.set(cr, (orders.get(cr) || 0) + ((money.byAd.get(String(a.ad_id)) || {}).orders || 0)); }
  const bar = +(await getSetting(env, `trybeVipBar:${act}`)) || VIP_BAR[act] || 1000;
  const out = { act, today, dry, bar, members: members.length, remove: [], warn: [], vip_on: [], vip_off: [], ok: 0 };
  /* A levels server (dclevels.js): a live post dropped in #community-boost counts as a video, so an affiliate who posts
     on their own page is not "idle" just because nothing went to Trybe. */
  const boost = dcd.levels ? await readBoost(tok, dcd, addDays(today, -INACTIVE_DAYS)).catch(() => new Map()) : new Map();
  for (const m of members) {
    const mine = subs.filter(s => s.creator_id === m.creator_id);
    const last = [...mine.map(s => day(s.created_at)), ...(boost.get(m.discord_id) || [])].filter(Boolean).sort().pop() || null;
    const since = [last, day(m.joined_at)].filter(Boolean).sort().pop();
    const idle = since ? daysBetween(since, today) : 0;
    const decided = mine.filter(s => ['approved', 'rejected', 'revision_requested'].includes(s.status));
    const rate = decided.length ? mine.filter(s => s.status === 'approved').length / decided.length : 0;
    const lastApproved = mine.filter(s => s.status === 'approved').map(s => day(s.created_at)).sort().pop();
    const row = { name: m.name, creator_id: m.creator_id, idle_days: idle, sales_60d: Math.round(sales.get(m.creator_id) || 0), orders_60d: Math.round(orders.get(m.creator_id) || 0), approval: Math.round(rate * 100) };
    /* GoAffPro affiliates (creator_id gap_...) are not on the Trybe roster by design. */
    if (!/^gap_/.test(m.creator_id) && !onRoster.has(m.creator_id)) { out.remove.push({ ...row, why: 'left the Trybe program' }); if (!dry) { await dcCall(tok, 'DELETE', `/guilds/${dcd.guild_id}/members/${m.discord_id}`); await env.DB.prepare(`UPDATE p_dc_member SET removed_at = ?3, reason = 'left the program' WHERE act_id = ?1 AND creator_id = ?2`).bind(act, m.creator_id, today).run(); } continue; }
    if (idle >= INACTIVE_DAYS) { out.remove.push({ ...row, why: `no video in ${idle} days` }); if (!dry) { await dcCall(tok, 'DELETE', `/guilds/${dcd.guild_id}/members/${m.discord_id}`); await env.DB.prepare(`UPDATE p_dc_member SET removed_at = ?3, reason = 'inactive' WHERE act_id = ?1 AND creator_id = ?2`).bind(act, m.creator_id, today).run(); } continue; }
    if (idle >= WARN_DAYS && !m.warned_at) {
      out.warn.push(row);
      if (!dry) {
        const ch = await fetch(`${DC_API}/users/@me/channels`, { method: 'POST', headers: { Authorization: `Bot ${tok}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ recipient_id: m.discord_id }) }).then(r => r.json()).catch(() => null);
        if (ch && ch.id) await fetch(`${DC_API}/channels/${ch.id}/messages`, { method: 'POST', headers: { Authorization: `Bot ${tok}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: noDash(`Hey ${firstName(m.name)}, we haven't seen a new video from you in ${idle} days. Submit one on Trybe in the next week to keep your spot in the creator Discord. This week's ideas are in #this-week.`) }) }).catch(() => null);
        await env.DB.prepare(`UPDATE p_dc_member SET warned_at = ?3 WHERE act_id = ?1 AND creator_id = ?2`).bind(act, m.creator_id, today).run();
      }
    }
    if (idle < WARN_DAYS && m.warned_at && !dry) await env.DB.prepare(`UPDATE p_dc_member SET warned_at = NULL WHERE act_id = ?1 AND creator_id = ?2`).bind(act, m.creator_id).run();
    const hits = (sales.get(m.creator_id) || 0) >= bar && rate >= 0.5;
    if (hits && !m.vip && dcd.roles && dcd.roles.vip) {
      out.vip_on.push(row);
      if (!dry) { await dcCall(tok, 'PUT', `/guilds/${dcd.guild_id}/members/${m.discord_id}/roles/${dcd.roles.vip}`); await env.DB.prepare(`UPDATE p_dc_member SET vip = 1, vip_at = ?3 WHERE act_id = ?1 AND creator_id = ?2`).bind(act, m.creator_id, today).run(); }
    } else if (m.vip && (!lastApproved || daysBetween(lastApproved, today) >= INACTIVE_DAYS) && dcd.roles && dcd.roles.vip) {
      out.vip_off.push(row);
      if (!dry) { await dcCall(tok, 'DELETE', `/guilds/${dcd.guild_id}/members/${m.discord_id}/roles/${dcd.roles.vip}`); await env.DB.prepare(`UPDATE p_dc_member SET vip = 0 WHERE act_id = ?1 AND creator_id = ?2`).bind(act, m.creator_id).run(); }
    } else out.ok++;
  }
  if (!dry) {
    const bn = (await env.DB.prepare(`SELECT display_name FROM p_amb_brand WHERE act_id = ?1`).bind(act).first().catch(() => null))?.display_name || act;
    for (const r of out.vip_on) await addJob(env, { act, kind: 'trybe_program_move', title: `Move ${r.name} to the ${bn} VIP program in Trybe`, detail: { creator: r.name, creator_id: r.creator_id, to: 'VIP', why: `$${r.sales_60d} in sales in 60 days, ${r.approval}% approved` } });
    for (const r of out.vip_off) await addJob(env, { act, kind: 'trybe_program_move', title: `Move ${r.name} back to the ${bn} Core program in Trybe`, detail: { creator: r.name, creator_id: r.creator_id, to: 'Core', why: 'no approved video in 60 days' } });
  }
  if (!dry && out.vip_on.length && d.listBrands && d.slackPost) {
    const brand = (await d.listBrands(env)).find(x => x.act_id === act);
    /* 2026-11-09 (the lane format, lane.js): the VIP list asks nobody for anything here (the Trybe move waits on Cole's
       yes in Locus, Jobs for Claude), so it is a line in the brand's end-of-day roundup. */
    if (brand && brand.slack_channel) await fyi(env, { act, lane: 'CREATORS', line: noDash(`New VIP creators (over $${bar} in sales from their videos in 60 days, 50%+ approved): ${out.vip_on.map(r => `${r.name} ($${r.sales_60d})`).join(', ')}. Discord VIP role is on; the Trybe move waits for Cole's yes in Locus (Ads, Trybe, Jobs for Claude).`) });
  }
  await putSetting(env, `trybeDiscordPlan:${act}`, JSON.stringify(out));
  return out;
}
/** #community-boost posts since a day: Discord user id -> days posted (dclevels.js boostDays). Up to 1,000 messages. */
async function readBoost(tok, dcd, since) {
  const chan = (dcd.channels || {})[BOOST_CHANNEL];
  if (!chan) return new Map();
  const all = [];
  let before = '';
  for (let i = 0; i < 10; i++) {
    const r = await fetch(`${DC_API}/channels/${chan}/messages?limit=100${before ? `&before=${before}` : ''}`, { headers: { Authorization: `Bot ${tok}` } });
    if (!r.ok) break;
    const rows = await r.json();
    if (!rows.length) break;
    all.push(...rows);
    before = rows[rows.length - 1].id;
    if (day(rows[rows.length - 1].timestamp) < since || rows.length < 100) break;
  }
  return boostDays(all.filter(m => day(m.timestamp) >= since));
}
async function dmSay(tok, userId, content) {
  const ch = await fetch(`${DC_API}/users/@me/channels`, { method: 'POST', headers: { Authorization: `Bot ${tok}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ recipient_id: userId }) }).then(r => r.json()).catch(() => null);
  if (!ch || !ch.id) return false;
  const r = await fetch(`${DC_API}/channels/${ch.id}/messages`, { method: 'POST', headers: { Authorization: `Bot ${tok}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ content: noDash(content).slice(0, 2000), allowed_mentions: { parse: [] } }) }).catch(() => null);
  return !!(r && r.ok);
}
/* ---------- Posting levels (dclevels.js; Party Patch, Cole's plan 2026-12-01, automatic posts OK'd 2026-12-08) ----------
   Once a Central day from LEVELS_HOUR on every server with `levels` on (and the bot able to post): works out each
   member's level from posting (Trybe uploads + #community-boost links in 30 days; Featured also needs 3 Trybe videos
   live as ads), sets the New / Active / Featured role, posts a move UP in #level-ups tagging only that person, DMs a
   move down, and DMs the day 3 and day 14 nudges to anyone who has not posted yet. dry = report only. */
export const LEVELS_HOUR = 10;   // 10am Central: never a DM in the middle of the night
export async function discordLevels(env, d, act, { dry = true, today } = {}) {
  await ensureDcTables(env);
  today = today || (d.centralDate ? d.centralDate() : new Date().toISOString().slice(0, 10));
  const dcd = await dcDoc(env, act); const tok = (await dcDoc(env, 'agency') || {}).token;
  if (!dcd || !dcd.guild_id || !tok) return { act, skipped: 'no Discord server' };
  if (!dcd.levels || !dcd.roles || !dcd.roles.new || !dcd.roles.active || !dcd.roles.featured) return { act, skipped: 'levels are not set up on this server (build it with levels on)' };
  const members = (await env.DB.prepare(`SELECT * FROM p_dc_member WHERE act_id = ?1 AND removed_at IS NULL AND discord_id IS NOT NULL`).bind(act).all()).results || [];
  const subs = (await env.DB.prepare(`SELECT creator_id, trybe_id, status, created_at FROM p_trybe_sub WHERE act_id = ?1`).bind(act).all()).results || [];
  const liveAds = (await env.DB.prepare(`SELECT trybe_id, name FROM p_trybe_ad WHERE act_id = ?1 AND UPPER(COALESCE(status, '')) = 'ACTIVE'`).bind(act).all().catch(() => ({ results: [] }))).results || [];
  const liveTid = new Set(liveAds.map(a => a.trybe_id || trybeIdOf(a.name)).filter(Boolean));
  const boost = await readBoost(tok, dcd, addDays(today, -60)).catch(() => new Map());
  const brand = (await env.DB.prepare(`SELECT display_name FROM p_amb_brand WHERE act_id = ?1`).bind(act).first().catch(() => null))?.display_name || 'the brand';
  const roleOf = { new: dcd.roles.new, active: dcd.roles.active, featured: dcd.roles.featured };
  /* The first real run is a silent baseline: everyone already in gets their level role with no post, and they are
     marked welcomed and nudged, so turning levels on never DMs or tags the people who were here before. Nudges go
     only to people who joined on or after that day. */
  let start = await getSetting(env, `discordLevelsStart:${act}`);
  if (!start && !dry) {
    start = today;
    const at = new Date().toISOString();
    await env.DB.prepare(`UPDATE p_dc_member SET welcomed_at = COALESCE(welcomed_at, ?2), nudged_at = COALESCE(nudged_at, ?3), nudged14_at = COALESCE(nudged14_at, ?3) WHERE act_id = ?1`).bind(act, at, today).run();
    await putSetting(env, `discordLevelsStart:${act}`, start);
  }
  const startDay = start || today;
  /* Cross prompts (dclevels.js): GoAffPro is read once a run, only when a Trybe member could be due. */
  const links = { affiliate: dcd.affiliate_link || '', trybe: dcd.trybe_link || '' };
  const affs = links.affiliate ? await gapAllAffiliates(env, act).then(l => l ? affSets(l) : null).catch(() => null) : null;
  let crossSent = 0;
  const out = { act, today, dry, members: members.length, up: [], down: [], nudge: [], cross: [], cross_on: !!dcd.cross, cross_links: { affiliate: !!links.affiliate, trybe: !!links.trybe }, goaffpro_read: !!affs, counts: { new: 0, active: 0, featured: 0 }, errors: [] };
  for (const m of members) {
    const mine = subs.filter(s => s.creator_id === m.creator_id);
    const live = new Set(mine.filter(s => s.status === 'approved' && liveTid.has(s.trybe_id)).map(s => s.trybe_id)).size;
    const c = memberCounts({ subDays: mine.map(s => s.created_at), boost: boost.get(m.discord_id) || [], live }, today);
    const cur = LEVELS.includes(m.level) ? m.level : null;
    const to = nextLevel(cur || 'new', levelFor(c), m.level_at, today);
    const row = { name: m.name, creator_id: m.creator_id, from: cur || 'none', to, posts_30d: c.posts30, live_ads: c.live };
    out.counts[to]++;
    try {
      if (to !== cur) {
        const upward = LEVELS.indexOf(to) > LEVELS.indexOf(cur || 'new') && to !== 'new';
        (cur && !upward ? out.down : upward ? out.up : []).push({ ...row, ...(cur ? {} : { first: true }) });
        if (!dry) {
          /* The role first; the level is saved only once Discord took it, and after the post, so a failed step is
             tried again tomorrow instead of leaving Locus and Discord apart. */
          let ok = true;
          if (cur) for (const l of LEVELS) if (l !== to) ok = (await dcRole(tok, 'DELETE', `/guilds/${dcd.guild_id}/members/${m.discord_id}/roles/${roleOf[l]}`)) && ok;
          ok = (await dcRole(tok, 'PUT', `/guilds/${dcd.guild_id}/members/${m.discord_id}/roles/${roleOf[to]}`)) && ok;
          if (!ok) throw new Error('Discord did not take the role change');
          /* The first placement (no level yet, e.g. everyone already in when levels went on) is silent: no post. */
          if (upward && cur && dcd.channels && dcd.channels[LEVELUP_CHANNEL]) await dcHookSay(env, act, dcd, LEVELUP_CHANNEL, noDash(levelUpText(to, `<@${m.discord_id}>`, dcd.channels)), null, null, { users: [m.discord_id] });
          else if (cur && !upward) await dmSay(tok, m.discord_id, levelDownText(firstName(m.name), to, dcd.channels, cur));
          await env.DB.prepare(`UPDATE p_dc_member SET level = ?3, level_at = ?4 WHERE act_id = ?1 AND creator_id = ?2`).bind(act, m.creator_id, to, new Date().toISOString()).run();
        }
      }
      const due = day(m.joined_at) >= startDay ? nudgeDue({ ...m, level: to }, c, today) : null;
      if (due) {
        out.nudge.push({ ...row, nudge: due });
        if (!dry) {
          await dmSay(tok, m.discord_id, nudgeText(due, firstName(m.name), brand, dcd.channels));
          await env.DB.prepare(`UPDATE p_dc_member SET ${due === 'day14' ? 'nudged14_at' : 'nudged_at'} = ?3 WHERE act_id = ?1 AND creator_id = ?2`).bind(act, m.creator_id, today).run();
        }
      }
      /* One cross prompt per person, never on a day they got a nudge, CROSS_CAP a day; sends only with `cross` on. */
      const cross = !due ? crossDue(m, today, links, affs) : null;
      if (cross) {
        out.cross.push({ ...row, cross });
        if (!dry && dcd.cross && crossSent < CROSS_CAP) {
          crossSent++;
          if (await dmSay(tok, m.discord_id, crossText(cross, firstName(m.name), brand, links, dcd.channels)))
            await env.DB.prepare(`UPDATE p_dc_member SET crossed_at = ?3 WHERE act_id = ?1 AND creator_id = ?2`).bind(act, m.creator_id, today).run();
        }
      }
    } catch (e) { out.errors.push(`${m.name || m.creator_id}: ${e.message}`); }
  }
  if (!dry) await putSetting(env, `discordLevels:${act}`, JSON.stringify(out)).catch(() => {});
  return out;
}
/** The hourly tick: once a Central day from 10am, every levels server that has its posts on (engage). */
export async function discordLevelsTick(env, d) {
  if (d.centralHour() < LEVELS_HOUR) return { skipped: 'before 10am Central' };
  const today = d.centralDate();
  const rows = (await env.DB.prepare(`SELECT act_id FROM p_br_doc WHERE line_id = '' AND key = 'discord' AND act_id != 'agency'`).all().catch(() => ({ results: [] }))).results || [];
  const out = { ran: [], errors: [] };
  for (const { act_id: act } of rows) {
    const dcd = await dcDoc(env, act);
    if (!dcd || !dcd.levels || !dcd.engage) continue;
    const stamp = `discordLevelsDay:${act}`;
    if ((await getSetting(env, stamp)) === today) continue;
    await putSetting(env, stamp, today);
    try { const r = await discordLevels(env, d, act, { dry: false, today }); out.ran.push({ act, up: (r.up || []).length, down: (r.down || []).length, nudge: (r.nudge || []).length, skipped: r.skipped }); }
    catch (e) { out.errors.push(`${act}: ${e.message}`); }
  }
  return out;
}
/* ---------- GoAffPro sales per affiliate (Party Patch, Michael's prizes 2026-12-10) ----------
   GET /api/trybe/goaffpro-top shows any window WITH counts for the team: the Dec 30 custom patch contest
   (since=<contest start>) and the January influencer box list (min=2). Never posted; the weekly race below posts. */
const GAP_DEAD = new Set(['rejected', 'refunded', 'cancelled', 'canceled', 'voided']);
/** Sales per affiliate from GoAffPro orders created in [since, until] (days, inclusive). Returns [{ id, sales }], most first. */
export async function gapSalesByAffiliate(env, act, since, until) {
  const key = await gapKey(env, act); if (!key) throw new Error('GoAffPro is not connected for this brand.');
  const counts = new Map(); let sinceId = 0;
  for (let page = 0; page < 40; page++) {
    const q = `created_at_min=${since}T00:00:00Z&created_at_max=${until}T23:59:59Z&fields=id,affiliate_id,status&limit=250${sinceId ? `&since_id=${sinceId}` : ''}`;
    const j = await gapGet(key, `/admin/orders?${q}`);
    const rows = (j && j.orders) || [];
    for (const o of rows) {
      const a = o.affiliate_id != null ? String(o.affiliate_id) : '';
      if (!a || a === '0' || GAP_DEAD.has(String(o.status || '').toLowerCase())) continue;
      counts.set(a, (counts.get(a) || 0) + 1);
    }
    if (rows.length < 250) break;
    sinceId = Math.max(...rows.map(o => +o.id || 0)); if (!sinceId) break;
  }
  return [...counts].map(([id, sales]) => ({ id, sales })).sort((x, y) => y.sales - x.sales);
}
async function gapNames(env, act, ids) {
  const key = await gapKey(env, act), out = new Map();
  for (const id of ids) {
    const j = await gapGet(key, `/admin/affiliates?id=${encodeURIComponent(id)}&fields=${GAP_FIELDS}`).catch(() => null);
    const a = ((j && j.affiliates) || []).find(x => String(x.id) === String(id));
    const first = a ? (a.first_name || String(a.name || '').split(' ')[0] || '') : '', last = a ? (a.last_name || String(a.name || '').split(' ').slice(1).join(' ')) : '';
    out.set(String(id), { name: first ? `${first}${last ? ' ' + last[0] + '.' : ''}` : 'An affiliate', email: a ? a.email : null });
  }
  return out;
}
/** The team view (counts shown, never posted): top sellers in a window, optionally only those at `min` sales or more. */
export async function gapTop(env, act, { since, until, min = 1, limit = 25 } = {}) {
  const rows = (await gapSalesByAffiliate(env, act, since, until)).filter(r => r.sales >= min).slice(0, limit);
  const names = await gapNames(env, act, rows.map(r => r.id));
  return { act, since, until, min, top: rows.map(r => ({ ...r, ...names.get(r.id) })) };
}
/* ---------- The weekly creator race (Cole 2026-12-13, every Trybe brand: Dartee, I&G, Party Patch, VetriPaws) ----------
   Monday: last week's (Mon to Sun) top 3 creators by Trybe-attributed sales (Trybe /creator-performance, trybe_gmv),
   ranked 1st, 2nd, 3rd. No sales counts until Cole switches them on (one setting for all brands: trybeRaceCounts = on).
   A brand with no Trybe key but GoAffPro connected ranks its affiliates by GoAffPro orders instead.
   The race resets each Monday. A monthly prize is OFF (Cole 12-13: good idea, he talks with the team first). When Cole
   switches it on (trybeRaceMonthly = on), the post says the month's top seller wins the brand's prize, and the first
   Monday of a month names last month's winner (trybeRacePrize:<act>, the client confirms it; until then "a free product").
   NOTHING POSTS ON ITS OWN: raceStandings is the draft (the Morning report's Creators step reads GET /api/trybe/race),
   and only Cole's tap (POST /api/trybe/race, owner only) posts it, once per brand per Monday. */
const RACE_TOP = 3, RACE_MEDAL = ['🥇', '🥈', '🥉'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const shortDay = x => `${MONTHS[+x.slice(5, 7) - 1].slice(0, 3)} ${+x.slice(8, 10)}`;
const shortName = n => { const p = String(n || '').trim().split(/\s+/).filter(Boolean); return p.length ? `${p[0]}${p[1] ? ' ' + p[1][0].toUpperCase() + '.' : ''}` : 'A creator'; };
const money0 = n => '$' + Math.round(+n || 0).toLocaleString('en-US');
/** The race week for a day: this week's Monday, and last week's Monday to Sunday. Month = last month's days when
 *  this Monday is the first Monday of a month, else null. */
export function raceWeek(today) {
  const dow = (new Date(today + 'T12:00:00Z').getUTCDay() + 6) % 7;
  const monday = addDays(today, -dow);
  const out = { monday, since: addDays(monday, -7), until: addDays(monday, -1), month: null };
  if (+monday.slice(8, 10) <= 7) {
    const first = `${monday.slice(0, 7)}-01`, last = addDays(first, -1);
    out.month = { name: MONTHS[+last.slice(5, 7) - 1], since: `${last.slice(0, 7)}-01`, until: last };
  }
  return out;
}
/** Creators ranked by sales in [since, until]: [{ id, name, sales, orders }], most first. */
async function raceRows(env, d, act, since, until) {
  const k = await keyFor(env, act);
  if (k && k.key) {
    const perf = await pages(d, k.key, '/creator-performance', { start_date: since, end_date: until, active_only: 'false', sort_by: 'spend' }, 10);
    const rows = perf.map(p => ({ id: p.creator?.id ? String(p.creator.id) : null, name: p.creator?.name || '', sales: round2((p.performance?.trybe_gmv_cents || 0) / 100),
      orders: p.performance?.orders != null ? +p.performance.orders : null })).filter(r => r.id && r.sales > 0);
    return { source: 'trybe', rows: rows.sort((x, y) => y.sales - x.sales || String(x.name).localeCompare(String(y.name))) };
  }
  if (await gapKey(env, act)) {
    const g = await gapSalesByAffiliate(env, act, since, until);
    const names = await gapNames(env, act, g.slice(0, RACE_TOP).map(r => r.id));
    return { source: 'goaffpro', rows: g.map(r => ({ id: `gap_${r.id}`, name: (names.get(r.id) || {}).name || '', sales: null, orders: r.sales })) };
  }
  return { source: null, rows: [] };
}
const raceCount = r => r.sales != null ? `${money0(r.sales)} in sales` : `${r.orders} ${r.orders === 1 ? 'sale' : 'sales'}`;
/** The post text (pure, for tests). w = raceWeek, top = ranked [{ name, tag?, sales?, orders? }], month = { name, winner } or null. */
export function raceText(w, top, { counts = false, prize = 'a free product', month = null, monthly = false } = {}) {
  const who = t => t.tag || `**${shortName(t.name)}**`;
  const lines = top.slice(0, RACE_TOP).map((t, i) => `${RACE_MEDAL[i]} ${who(t)}${counts ? ` · ${raceCount(t)}` : ''}`);
  const parts = [`🏁 **Weekly race: ${shortDay(w.since)} to ${shortDay(w.until)}**`, lines.join('\n')];
  if (monthly && month && month.winner) parts.push(`🏆 **${month.name} winner: ${who(month.winner)}**${counts ? ` · ${raceCount(month.winner)}` : ''}. You win ${prize}. We'll reach out to send it.`);
  parts.push(monthly ? `A new race starts today. Most sales this month wins ${prize}. Share your link!` : 'A new race starts today. Share your link!');
  return noDash(parts.join('\n\n'));
}
async function raceTags(env, act, list) {
  await ensureDcTables(env);
  const ids = [...new Set(list.map(r => r.id).filter(Boolean))];
  if (!ids.length) return list;
  const rows = (await env.DB.prepare(`SELECT creator_id, discord_id FROM p_dc_member WHERE act_id = ?1 AND removed_at IS NULL AND discord_id IS NOT NULL AND creator_id IN (${ids.map((_, i) => `?${i + 2}`).join(', ')})`)
    .bind(act, ...ids).all().catch(() => ({ results: [] }))).results || [];
  const m = new Map(rows.map(r => [String(r.creator_id), String(r.discord_id)]));
  return list.map(r => m.get(r.id) ? { ...r, discord_id: m.get(r.id), tag: `<@${m.get(r.id)}>` } : r);
}
const raceChannel = dcd => !dcd || !dcd.channels ? null : dcd.channels[LEVELUP_CHANNEL] ? LEVELUP_CHANNEL : dcd.channels.winners ? 'winners' : null;
async function racePrize(env, act) {
  const p = safeJson(await getSetting(env, `trybeRacePrize:${act}`), null);
  return p && p.prize ? { prize: String(p.prize), confirmed: !!p.confirmed } : { prize: 'a free product', confirmed: false };
}
/** One brand's draft for this Monday: standings (with counts, for the team), the post text, and whether it went out. */
export async function raceStandings(env, d, act, { today } = {}) {
  today = today || (d.centralDate ? d.centralDate() : new Date().toISOString().slice(0, 10));
  const w = raceWeek(today);
  const [counts, monthlyOn, prize, dcd, posted] = await Promise.all([getSetting(env, 'trybeRaceCounts'), getSetting(env, 'trybeRaceMonthly'), racePrize(env, act), dcDoc(env, act), getSetting(env, `trybeRace:${act}:${w.monday}`)]);
  const base = { act, ...w, counts_on: counts === 'on', monthly_on: monthlyOn === 'on', prize: prize.prize, prize_confirmed: prize.confirmed, channel: raceChannel(dcd), posted: safeJson(posted, null) };
  const week = await raceRows(env, d, act, w.since, w.until);
  const top = await raceTags(env, act, week.rows.slice(0, RACE_TOP));
  let month = null;
  if (w.month && base.monthly_on) {
    const m = await raceRows(env, d, act, w.month.since, w.month.until);
    if (m.rows.length) month = { ...w.month, winner: (await raceTags(env, act, m.rows.slice(0, 1)))[0] };
  }
  const out = { ...base, source: week.source, top: top.map((t, i) => ({ rank: i + 1, ...t, name: shortName(t.name) })), month };
  if (!week.source) return { ...out, text: null, skipped: 'No Trybe key or GoAffPro for this brand.' };
  if (!top.length) return { ...out, text: null, skipped: 'No creator sales last week.' };
  return { ...out, text: raceText(w, top, { counts: base.counts_on, prize: prize.prize, month, monthly: base.monthly_on }), skipped: base.channel ? null : 'No creator Discord to post in yet.' };
}
/** Every Trybe brand (a Trybe key or GoAffPro), for the Morning report's Creators step. */
export async function raceAll(env, d, brands, { today } = {}) {
  const keyed = new Set(await keyedBrands(env));
  const out = [];
  for (const b of brands) {
    if (!keyed.has(b.act_id) && !(await gapKey(env, b.act_id))) continue;
    try { out.push({ name: b.name, ...(await raceStandings(env, d, b.act_id, { today })) }); }
    catch (e) { out.push({ act: b.act_id, name: b.name, error: e.message }); }
  }
  const w = raceWeek(today || (d.centralDate ? d.centralDate() : new Date().toISOString().slice(0, 10)));
  return { monday: w.monday, since: w.since, until: w.until, brands: out };
}
/** Cole's tap: post this Monday's race for one brand. Refused twice in one week, and when there is nothing to post. */
export async function racePost(env, d, act, { today, by = null } = {}) {
  const r = await raceStandings(env, d, act, { today });
  if (r.posted) throw new Error(`This week's race already went out (${r.posted.at || r.monday}).`);
  if (!r.text) throw new Error(r.skipped || 'Nothing to post.');
  if (!r.channel) throw new Error(r.skipped);
  const stamp = `trybeRace:${act}:${r.monday}`;
  /* Claim the week before sending, so two taps never post twice; a failed send gives the claim back. */
  const claim = await env.DB.prepare(`INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO NOTHING`).bind(stamp, JSON.stringify({ sending: true })).run();
  if (claim && claim.meta && claim.meta.changes === 0) throw new Error('This week\'s race is already going out.');
  const dcd = await dcDoc(env, act);
  const users = [...r.top.map(t => t.discord_id), r.monthly_on && r.month && r.month.winner && r.month.winner.discord_id].filter(Boolean);
  let id;
  try { id = await dcHookSay(env, act, dcd, r.channel, r.text, null, null, { users }); }
  catch (e) { await env.DB.prepare(`DELETE FROM settings WHERE key = ?1`).bind(stamp).run().catch(() => {}); throw e; }
  const posted = { at: new Date().toISOString(), by, id, channel: r.channel, top: r.top.map(t => t.name), month_winner: r.month && r.month.winner ? r.month.winner.name : null };
  await putSetting(env, stamp, JSON.stringify(posted));
  return { ...r, posted };
}
/** Everyone on the live roster with where they stand (for the launch list and Locus). */
export async function trybeDiscordMembers(env, d, act) {
  await ensureDcTables(env);
  const members = (await env.DB.prepare(`SELECT * FROM p_dc_member WHERE act_id = ?1`).bind(act).all()).results || [];
  const roster = await liveRoster(env, d, act);
  const slug = (await env.DB.prepare(`SELECT slug FROM p_amb_brand WHERE act_id = ?1`).bind(act).first().catch(() => null))?.slug;
  return { act, join_link: slug ? `${JOIN_BASE}/join/${slug}` : null, roster: roster ? roster.length : null, joined: members.filter(m => !m.removed_at).length,
    vip: members.filter(m => m.vip && !m.removed_at).length, removed: members.filter(m => m.removed_at).length, members,
    auto: (await getSetting(env, 'trybeDiscordAuto')) === 'on', vip_bar: +(await getSetting(env, `trybeVipBar:${act}`)) || VIP_BAR[act] || 1000,
    oauth_ready: !!(await oauthCfg(env)).secret, last: safeJson(await getSetting(env, `trybeDiscordPlan:${act}`), null),
    engage: !!(await dcDoc(env, act))?.engage, welcomed: members.filter(m => !m.removed_at && m.welcomed_at).length,
    levels: !!(await dcDoc(env, act))?.levels, goaffpro: !!(await gapKey(env, act)), levels_last: safeJson(await getSetting(env, `discordLevels:${act}`), null),
    affiliates: members.filter(m => !m.removed_at && m.source === 'goaffpro').length };
}

/* ---------- Jobs for Claude (2026-11-06, Cole: "you always say you'll do it in Chrome, but how?") ----------
   Some work has no API: moving a creator between Trybe programs, sending a Trybe chat message, posting in a Trybe
   group chat, building ads in Trybe. Locus queues it as a job. Cole presses Yes in Locus (or Locus creates it already
   approved when his own click asked for it). A scheduled Claude Code run on Cole's computer ("Trybe jobs", weekdays
   9:30 and 2:30) reads the approved jobs, does each one in Claude in Chrome, and marks it done with what happened.
   Table p_claude_job. status: waiting (needs Cole) | approved | done | failed | declined. */
const JOB_KINDS = {
  trybe_program_move: 'Move a creator between Trybe programs',
  trybe_chat_send: 'Send a Trybe chat message to one creator',
  trybe_group_post: 'Post in a brand\'s Trybe group chat',
  trybe_build_ads: 'Launch approved videos with Trybe Build Ads',
  other: 'Something else in Chrome',
};
async function ensureJobs(env) {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS p_claude_job (id TEXT PRIMARY KEY, act_id TEXT, kind TEXT, title TEXT, detail_json TEXT, status TEXT,
    created_at TEXT, created_by TEXT, decided_at TEXT, decided_by TEXT, done_at TEXT, result TEXT)`).run();
}
export async function addJob(env, { act = null, kind = 'other', title, detail = {}, approved = false, by = 'Locus' }) {
  await ensureJobs(env);
  const id = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  const now = new Date().toISOString();
  await env.DB.prepare(`INSERT INTO p_claude_job (id, act_id, kind, title, detail_json, status, created_at, created_by, decided_at, decided_by) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)`)
    .bind(id, act, JOB_KINDS[kind] ? kind : 'other', noDash(String(title || '').slice(0, 200)), JSON.stringify(detail || {}), approved ? 'approved' : 'waiting', now, by, approved ? now : null, approved ? by : null).run();
  return id;
}
async function listJobs(env, { status, act, days = 14 } = {}) {
  await ensureJobs(env);
  const since = new Date(Date.now() - days * 864e5).toISOString();
  const rows = (await env.DB.prepare(`SELECT * FROM p_claude_job WHERE created_at >= ?1 ORDER BY created_at DESC LIMIT 200`).bind(since).all()).results || [];
  return rows.filter(r => (!status || status.split(',').includes(r.status)) && (!act || r.act_id === act))
    .map(r => ({ ...r, detail: safeJson(r.detail_json, {}), detail_json: undefined, kind_label: JOB_KINDS[r.kind] || r.kind }));
}
async function jobRoutes(request, env, path, url, json, b, who) {
  if (path === '/api/trybe/jobs' && request.method === 'GET') return json({ jobs: await listJobs(env, { status: url.searchParams.get('status') || '', act: url.searchParams.get('act') || '' }), kinds: JOB_KINDS });
  if (path === '/api/trybe/jobs' && request.method === 'POST') {
    if (!b.title) return json({ error: 'Say what to do.' }, 400);
    return json({ ok: true, id: await addJob(env, { act: b.act || null, kind: b.kind, title: b.title, detail: b.detail, approved: !!b.approved, by: who || 'Cole' }) });
  }
  if (path === '/api/trybe/jobs/decide' && request.method === 'POST') {
    await ensureJobs(env);
    await env.DB.prepare(`UPDATE p_claude_job SET status = ?2, decided_at = ?3, decided_by = ?4 WHERE id = ?1 AND status = 'waiting'`).bind(String(b.id || ''), b.yes ? 'approved' : 'declined', new Date().toISOString(), who || 'Cole').run();
    return json({ ok: true });
  }
  if (path === '/api/trybe/jobs/done' && request.method === 'POST') {
    await ensureJobs(env);
    await env.DB.prepare(`UPDATE p_claude_job SET status = ?2, done_at = ?3, result = ?4 WHERE id = ?1`).bind(String(b.id || ''), b.ok === false ? 'failed' : 'done', new Date().toISOString(), noDash(String(b.result || '').slice(0, 1000))).run();
    return json({ ok: true });
  }
  return null;
}

/* ---------- routes ---------- */
export async function handleTrybe(request, env, url, path, json, h) {
  if (!/^\/api\/trybe(\/|$)/.test(path)) return null;
  if (!(await h.isAdmin(request, env))) return json({ error: 'unauthorized' }, 401);
  const d = h.deps, client = !!(h.isClient && h.isClient(request));
  const email = await h.sessionEmail(env, request).catch(() => null);
  const only = await h.brandsFor(env, email).catch(() => null);
  const actOf = async raw => { raw = String(raw || 'all'); if (raw === 'all') return 'all'; return (await h.resolveBrandId(env, raw).catch(() => '')) || ''; };
  const allowed = act => act && act !== 'all' && (!only || only.has(act));
  try {
    if (path === '/api/trybe' && request.method === 'GET') {
      const act = await actOf(url.searchParams.get('act'));
      if (!act) return json({ error: 'No such brand.' }, 404);
      if (act === 'all') {
        if (client) return json({ error: 'Pick a brand.' }, 400);
        return json(await trybeAll(env, d, (await d.listBrands(env)).filter(b => !only || only.has(b.act_id))));
      }
      if (!allowed(act)) return json({ error: 'You do not have access to this brand.' }, 403);
      return json(await trybeView(env, d, act, { client }));
    }
    if (path === '/api/trybe/discord-weekly' && request.method === 'POST') {
      if (client) return json({ error: 'That part is the Mobius team' + "'" + 's.' }, 403);
      const bb = await request.json().catch(() => ({}));
      const kind = bb.kind === 'friday' ? 'friday' : 'monday';
      const only = bb.act ? await actOf(bb.act) : null;
      return json(await discordWeekly(env, d.centralDate ? d.centralDate() : new Date().toISOString().slice(0, 10), { force: kind, preview: !!bb.preview && kind === 'friday', only: only || null, d }));
    }
    /* The Friday winners style: 'v2' (videos in the post, Cole's yes needed) or 'v1' (the plain list). */
    if (path === '/api/trybe/winners-style' && request.method === 'PUT') {
      if (client) return json({ error: 'That part is the Mobius team' + "'" + 's.' }, 403);
      const st = (await request.json().catch(() => ({}))).style === 'v2' ? 'v2' : 'v1';
      await putSetting(env, 'trybeWinnersStyle', st);
      return json({ ok: true, style: st });
    }
    if (path === '/api/trybe/week' && request.method === 'GET') {
      if (client) return json({ error: 'That part is the Mobius team' + "'" + 's.' }, 403);
      return json(await trybeWeek(env, d, (await d.listBrands(env)).filter(b => !only || only.has(b.act_id))));
    }
    /* The asks the morning post makes besides launching (videos waiting for review 2 days or more, creators waiting on
       a Discord answer, Monday's rebook list), from this morning's snapshot. Team only. (2026-11-26, move lines) */
    if (path === '/api/trybe/asks' && request.method === 'GET') {
      if (client) return json({ error: 'That part is the Mobius team' + "'" + 's.' }, 403);
      return json(await readAsks(env, d.centralDate ? d.centralDate() : new Date().toISOString().slice(0, 10), only));
    }
    if (path === '/api/trybe/scorecard' && request.method === 'GET') {
      if (client) return json({ error: 'That part is the Mobius team' + "'" + 's.' }, 403);
      return json(await trybeScorecard(env, d, (await d.listBrands(env)).filter(b => !only || only.has(b.act_id)), { model: url.searchParams.get('model') || 'tw' }));
    }
    /* One video's file: Trybe hands out a link that lasts 20 minutes, so the page asks when someone presses play. */
    if (path === '/api/trybe/video' && request.method === 'GET') {
      const act = await actOf(url.searchParams.get('act'));
      if (!allowed(act)) return json({ error: 'You do not have access to this brand.' }, 403);
      const sub = String(url.searchParams.get('sub') || '');
      const own = await env.DB.prepare(`SELECT media, thumb FROM p_trybe_sub WHERE act_id = ?1 AND sub_id = ?2`).bind(act, sub).first();
      if (!own) return json({ error: 'No such video.' }, 404);
      const k = await keyFor(env, act);
      if (!k || !k.key) return json({ error: 'No Trybe key for this brand yet.' }, 400);
      const s = await trybeGet(d, k.key, `/submissions/${encodeURIComponent(sub)}`);
      return json({ url: s.asset?.url || null, expires_at: s.asset?.expires_at || null, media: s.media_type || own.media, thumb: s.thumbnail_url || own.thumb });
    }
    if (client) return json({ error: 'That part is the Mobius team\'s.' }, 403);
    /* The Slack lines (3 days unlaunched, Monday's rebook list) for every brand: on or off. Off until turned on. */
    if (path === '/api/trybe/alerts' && request.method === 'PUT') {
      const on = !!(await request.json().catch(() => ({}))).on;
      await putSetting(env, 'trybeAlerts', on ? 'on' : 'off');
      return json({ ok: true, alerts: on });
    }
    const b = request.method === 'GET' ? {} : await request.json().catch(() => ({}));
    { const jr = await jobRoutes(request, env, path, url, json, b, email); if (jr) return jr; }
    /* The Discord sign-in secret is agency-wide (one Discord app for every brand), so it needs no brand. */
    /* Shown and saved on Agency settings > Integrations > Discord (2026-11-06). Checked with Discord before it is kept
       (a client_credentials grant only succeeds with the right secret); never returned. GET = connected or not. */
    if (path === '/api/trybe/discord-oauth' && request.method === 'GET') { const c = await oauthCfg(env); return json({ connected: !!c.secret, client_id: c.client_id || DC_CLIENT_ID, redirect: `${JOIN_BASE}/join/callback`, saved_at: c.saved_at || null }); }
    if (path === '/api/trybe/discord-oauth' && request.method === 'PUT') {
      const sec = String(b.secret || '').trim(); if (sec.length < 20) return json({ error: 'Paste the Client Secret.' }, 400);
      const cid = String(b.client_id || DC_CLIENT_ID);
      const tr = await (d.xfetch || fetch)(`${DC_API}/oauth2/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: 'Basic ' + btoa(`${cid}:${sec}`) },
        body: new URLSearchParams({ grant_type: 'client_credentials', scope: 'identify' }) }).catch(() => null);
      if (tr && (tr.status === 401 || tr.status === 400)) { const t = await tr.json().catch(() => ({})); if (t.error === 'invalid_client' || tr.status === 401) return json({ error: 'Discord did not accept that secret. Reset it again in the Developer Portal and paste the new one.' }, 400); }
      await putSetting(env, 'discordOAuth', JSON.stringify({ client_id: cid, secret: sec, saved_at: new Date().toISOString() }));
      return json({ ok: true, connected: true });
    }
    /* The weekly creator race (2026-12-13). GET ?act=all (default) or one brand = the drafts and standings (the Morning
       report's Creators step); POST {act} = Cole's tap, posts it; PUT race-prize {act, prize} = the prize the client
       confirmed; PUT race-counts {on} = show sales counts in the post; PUT race-monthly {on} = the monthly prize (both off until Cole says). */
    if (path.startsWith('/api/trybe/race')) {
      if (client) return json({ error: 'That part is the Mobius team' + "'" + 's.' }, 403);
      const today = d.centralDate ? d.centralDate() : new Date().toISOString().slice(0, 10);
      const owner = String(env.OWNER_EMAIL || d.ownerEmail || '').toLowerCase();
      const isCole = !!owner && !!email && String(email).toLowerCase() === owner;
      if (path === '/api/trybe/race' && request.method === 'GET') {
        const ra = await actOf(url.searchParams.get('act'));
        if (ra === 'all') return json({ ...(await raceAll(env, d, (await d.listBrands(env)).filter(x => !only || only.has(x.act_id)), { today })), counts_on: (await getSetting(env, 'trybeRaceCounts')) === 'on', monthly_on: (await getSetting(env, 'trybeRaceMonthly')) === 'on' });
        if (!allowed(ra)) return json({ error: ra ? 'You do not have access to this brand.' : 'No such brand.' }, ra ? 403 : 404);
        return json(await raceStandings(env, d, ra, { today }));
      }
      if (!isCole) return json({ error: 'Only Cole can post the race or change its settings.' }, 403);
      if (path === '/api/trybe/race-counts' && request.method === 'PUT') { await putSetting(env, 'trybeRaceCounts', b.on ? 'on' : 'off'); return json({ ok: true, counts_on: !!b.on }); }
      if (path === '/api/trybe/race-monthly' && request.method === 'PUT') { await putSetting(env, 'trybeRaceMonthly', b.on ? 'on' : 'off'); return json({ ok: true, monthly_on: !!b.on }); }
      const ra = await actOf(b.act);
      if (!allowed(ra)) return json({ error: ra ? 'You do not have access to this brand.' : 'No such brand.' }, ra ? 403 : 404);
      if (path === '/api/trybe/race' && request.method === 'POST') {
        try { return json({ ok: true, ...(await racePost(env, d, ra, { today, by: email })) }); }
        catch (e) { return json({ error: e.message }, 400); }
      }
      if (path === '/api/trybe/race-prize' && request.method === 'PUT') {
        const prize = noDash(String(b.prize || '')).trim().slice(0, 120);
        if (!prize) { await putSetting(env, `trybeRacePrize:${ra}`, ''); return json({ ok: true, prize: 'a free product', prize_confirmed: false }); }
        await putSetting(env, `trybeRacePrize:${ra}`, JSON.stringify({ prize, confirmed: true, by: email, at: new Date().toISOString() }));
        return json({ ok: true, prize, prize_confirmed: true });
      }
      return json({ error: 'Not found.' }, 404);
    }
    const act = await actOf(b.act || url.searchParams.get('act'));
    if (!allowed(act)) return json({ error: act ? 'You do not have access to this brand.' : 'No such brand.' }, act ? 403 : 404);
    if (path === '/api/trybe/key' && request.method === 'PUT') {
      if (!String(b.key || '').trim()) { await forgetKey(env, act); return json({ ok: true, has_key: false }); }
      const v = await storeKey(env, d, act, b.key);
      const s = await syncBrand(env, d, act).catch(e => ({ error: e.message }));
      return json({ ok: true, has_key: true, ...v, sync: s });
    }
    if (path === '/api/trybe/sync' && request.method === 'POST') return json({ ok: true, sync: await syncBrand(env, d, act) });
    /* Review (2026-11-05): approve, reject or ask for changes on a pending video, the same as the buttons in the Trybe
       brand portal (Trybe Brand API POST /submissions/{id}/approve|reject|request-revision). Approving pays the creator
       for that video and notifies them; every review notifies the creator. Each review goes in the Change Log. */
    if (path === '/api/trybe/review' && request.method === 'GET') {
      const k = await keyFor(env, act); if (!k || !k.key) return json({ error: 'No Trybe key for this brand yet.' }, 400);
      const rows = await pages(d, k.key, '/submissions', { status: 'pending' }, 3);
      return json({ act, count: rows.length, items: rows.map(x => ({ id: x.id, creator: x.creator?.name || 'Creator', product: (x.products || []).map(y => y.name).filter(Boolean).join(', '), program: x.program?.name || '',
        angle: (x.angles || [])[0]?.name || '', media: x.media_type || null, thumb: x.thumbnail_url || null, line: clip(x.transcript?.text, 300), created_at: x.created_at || null })).sort((a, z) => String(a.created_at).localeCompare(String(z.created_at))) });
    }
    if (path === '/api/trybe/review' && request.method === 'POST') {
      const k = await keyFor(env, act); if (!k || !k.key) return json({ error: 'No Trybe key for this brand yet.' }, 400);
      const verb = { approve: 'approve', reject: 'reject', changes: 'request-revision' }[b.decision];
      const id = String(b.id || '');
      if (!verb || !/^submission_[0-9a-f-]{36}$/.test(id)) return json({ error: 'Give the video id and approve, reject or changes.' }, 400);
      const comment = noDash(String(b.comment || '')).trim().slice(0, 1000);
      if (verb === 'request-revision' && !comment) return json({ error: 'Say what to change so the creator knows.' }, 400);
      /* One review per video (2026-12-01): the row is claimed (pending -> reviewing) in one conditional UPDATE before
         anything is sent to Trybe, so two people pressing Approve at once can never both pay the creator. A video the
         daily sync has not stored yet is checked with Trybe first and stored as it is there. A plain no from Trybe puts
         the row back to pending; a lost answer is settled by reading Trybe again, and if that read fails too the row
         stays reviewing until the next sync (Refresh) writes Trybe's own status. */
      await ensureTrybe(env);
      const taken = 'This video was already reviewed. Refresh to see its state.';
      const fresh = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      const has = await env.DB.prepare(`SELECT status, synced_at FROM p_trybe_sub WHERE act_id = ?1 AND sub_id = ?2`).bind(act, id).first();
      if (has && has.status === 'reviewing' && String(has.synced_at || '') > fresh) return json({ error: taken }, 409);
      if (has && has.status !== 'pending') {
        /* Stored as reviewed (or a lock that ran out): Trybe decides. A video sent back and resubmitted is pending again there. */
        let s; try { s = await trybeGet(d, k.key, `/submissions/${encodeURIComponent(id)}`); } catch (e) { return json({ error: e.message }, 400); }
        await env.DB.prepare(`UPDATE p_trybe_sub SET status = ?4 WHERE act_id = ?1 AND sub_id = ?2 AND status IS ?3`).bind(act, id, has.status, s?.status || has.status).run();
        if (!s || s.status !== 'pending') return json({ error: taken }, 409);
      }
      if (!has) {
        let s; try { s = await trybeGet(d, k.key, `/submissions/${encodeURIComponent(id)}`); } catch (e) { return json({ error: e.message }, 400); }
        if (!s || s.status !== 'pending') return json({ error: taken }, 409);
        await env.DB.prepare(UPSERT.replace(/ON CONFLICT[\s\S]*$/, 'ON CONFLICT(act_id, sub_id) DO NOTHING')).bind(act, id, s.trybe_id || null, s.creator?.id || null, s.creator?.name || null, 'pending', s.media_type || null,
          s.program?.name || null, (s.products || []).map(p => p.name).filter(Boolean).join(', ') || null, (s.angles || [])[0]?.name || null, clip(s.transcript?.text, 2000) || null,
          s.thumbnail_url || null, s.created_at || null, +(s.ads?.count || 0), s.ads?.first_day || null, s.ads?.last_day || null, null, new Date().toISOString()).run();
      }
      const claim = await env.DB.prepare(`UPDATE p_trybe_sub SET status = 'reviewing', synced_at = ?3 WHERE act_id = ?1 AND sub_id = ?2 AND status = 'pending'`).bind(act, id, new Date().toISOString()).run();
      if (!(claim && claim.meta && claim.meta.changes === 1)) return json({ error: taken }, 409);
      const settle = st => env.DB.prepare(`UPDATE p_trybe_sub SET status = ?3, approved_seen = CASE WHEN ?3 = 'approved' THEN COALESCE(approved_seen, ?4) ELSE approved_seen END WHERE act_id = ?1 AND sub_id = ?2 AND status = 'reviewing'`)
        .bind(act, id, st, new Date().toISOString().slice(0, 10)).run().catch(() => {});
      /* The lock is ours: send only if Trybe itself still says pending (our stored status can be stale). */
      { let s; try { s = await trybeGet(d, k.key, `/submissions/${encodeURIComponent(id)}`); } catch (e) { await settle('pending'); return json({ error: e.message }, 400); }
        if (!s || s.status !== 'pending') { await settle((s && s.status) || 'pending'); return json({ error: taken }, 409); } }
      const recheck = async () => { const s = await trybeGet(d, k.key, `/submissions/${encodeURIComponent(id)}`).catch(() => null); if (s && s.status) await settle(s.status); };
      let r, j;
      try {
        r = await (d.xfetch || fetch)(`${API}/submissions/${encodeURIComponent(id)}/${verb}`, { method: 'POST', headers: { Authorization: `Bearer ${k.key}`, 'Content-Type': 'application/json', 'User-Agent': 'locus-trybe' }, body: JSON.stringify(comment ? { comment } : {}) });
        j = await r.json().catch(() => null);
      } catch (e) { await recheck(); return json({ error: 'Trybe did not answer. Refresh before trying again.' }, 502); }
      if (!r.ok) {
        if (r.status >= 500) await recheck(); else await settle('pending');
        return json({ error: (j && j.error && j.error.message) || `Trybe answered ${r.status}` }, 400);
      }
      await settle(j?.status || { approve: 'approved', reject: 'rejected', 'request-revision': 'revision_requested' }[verb]);
      const who = email || 'someone';
      const meta = await env.DB.prepare(`SELECT meta_act FROM brand_accounts WHERE act_id = ?1`).bind(act).first().catch(() => null);
      await env.DB.prepare(`INSERT INTO activities (id, act_id, event_time, event_type, category, summary, reason, note, confirmed, manual, actor, object_type, object_id, object_name)
        VALUES (?1, ?2, ?3, 'trybe_review', 'creators', ?4, NULL, 'Reviewed in Trybe from Locus.', 1, 1, ?5, 'trybe_submission', ?6, NULL)`)
        .bind(`manual:${crypto.randomUUID()}`, meta?.meta_act || act, new Date().toISOString(), `Trybe video ${verb === 'approve' ? 'approved' : verb === 'reject' ? 'rejected' : 'sent back for changes'}${comment ? `: ${clip(comment, 120)}` : ''}`, `${who} in Locus`, id).run().catch(() => {});
      return json({ ok: true, id, status: j?.status || null });
    }
    if (path === '/api/trybe/discord-gap' && request.method === 'GET') return json(await discordGap(env, d, act));
    if (path === '/api/trybe/followups' && request.method === 'GET') return json(await trybeFollowups(env, d, act));
    /* Recuts v2 (2026-11-06): the month's picks, one card's brief, the one Slack line. The page makes the cards
       through /api/production/brief + /api/production/save, so the pipeline (and its Asana mirror) works as always. */
    if (path === '/api/trybe/recuts' && request.method === 'GET') return json({ act, recuts: await trybeRecuts(env, act) });
    if (path === '/api/trybe/recut-picks' && request.method === 'GET') return json(await trybeRecutPicks(env, d, act, { days: Math.min(90, +url.searchParams.get('days') || 30) }));
    if (path === '/api/trybe/recut-brief' && request.method === 'POST') {
      const sub = String(b.sub_id || '');
      if (!/^submission_[0-9a-f-]{8,}$/.test(sub)) return json({ error: 'Give the video (submission) id.' }, 400);
      try { return json({ ok: true, ...(await trybeRecutBrief(env, d, act, sub, { test: b.test, note: b.note, why: b.why })) }); }
      catch (e) { return json({ error: e.message }, 400); }
    }
    /* Discord join + sync (2026-11-06): members, a dry run or a real run, the switch, the VIP bar, the Discord sign-in secret. */
    if (path === '/api/trybe/discord-members' && request.method === 'GET') return json(await trybeDiscordMembers(env, d, act));
    if (path === '/api/trybe/discord-sync') return json(await trybeDiscordSync(env, d, act, { dry: request.method === 'GET' || !!b.dry }));
    /* Posting levels (dclevels.js, 2026-12-08): GET = what today's run would do, POST = run it now. */
    if (path === '/api/trybe/discord-levels') return json(await discordLevels(env, d, act, { dry: request.method !== 'POST' || !!b.dry }));
    /* Cross prompts (2026-12-16): GET = the switch, the links, the exact words and who is due; PUT {on, affiliate_link,
       trybe_link} = Cole only (it DMs real people). Sends happen in the 10am levels run. */
    if (path === '/api/trybe/cross') {
      if (client) return json({ error: 'That part is the Mobius team' + "'" + 's.' }, 403);
      const dcd = await dcDoc(env, act);
      if (!dcd) return json({ error: 'This brand has no creator Discord.' }, 404);
      if (request.method === 'PUT') {
        const owner = String(env.OWNER_EMAIL || d.ownerEmail || '').toLowerCase();
        if (!owner || String(email || '').toLowerCase() !== owner) return json({ error: 'Only Cole can change the cross prompts.' }, 403);
        for (const k of ['affiliate_link', 'trybe_link']) if (typeof b[k] === 'string') {
          const l = b[k].trim();
          if (l && !/^https:\/\/\S+$/i.test(l)) return json({ error: 'Links must start with https://' }, 400);
          dcd[k] = l;
        }
        if (typeof b.on === 'boolean') dcd.cross = b.on;
        await dcSave(env, act, dcd);
      }
      const brand = (await env.DB.prepare(`SELECT display_name FROM p_amb_brand WHERE act_id = ?1`).bind(act).first().catch(() => null))?.display_name || 'the brand';
      const links = { affiliate: dcd.affiliate_link || '', trybe: dcd.trybe_link || '' };
      const sample = { affiliate: links.affiliate || '<affiliate sign-up link>', trybe: links.trybe || '<Trybe program link>' };
      const plan = await discordLevels(env, d, act, { dry: true });
      return json({ act, on: !!dcd.cross, affiliate_link: links.affiliate, trybe_link: links.trybe, goaffpro: !!(await gapKey(env, act)),
        texts: { affiliate: noDash(crossText('affiliate', 'Lucy', brand, sample, dcd.channels)), trybe: noDash(crossText('trybe', 'Lucy', brand, sample, dcd.channels)) },
        due: plan.cross || [], goaffpro_read: !!plan.goaffpro_read, skipped: plan.skipped || null });
    }
    /* GoAffPro (2026-12-08): GET = connected or not; PUT {token} = save the brand's API key after one real call. The key
       is never sent back. DELETE = forget it. */
    if (path === '/api/trybe/goaffpro') {
      if (request.method === 'PUT') {
        const token = String(b.token || '').trim();
        if (token.length < 10 || /\s/.test(token)) return json({ error: 'Paste the API key from GoAffPro: Settings, Advanced, API Keys.' }, 400);
        try { await gapGet(token, `/admin/affiliates?limit=1&fields=id`); } catch (e) { return json({ error: e.message }, 400); }
        await putSetting(env, `goaffpro:${act}`, token); return json({ ok: true, connected: true });
      }
      if (request.method === 'DELETE') { await putSetting(env, `goaffpro:${act}`, ''); return json({ ok: true, connected: false }); }
      return json({ act, connected: !!(await gapKey(env, act)) });
    }
    /* GoAffPro sales per affiliate (2026-12-11), the team view with counts: ?since=&until= (days) &min= (2 = the
       January influencer box list). Nothing here posts. */
    if (path === '/api/trybe/goaffpro-top' && request.method === 'GET') {
      if (client) return json({ error: 'That part is the Mobius team' + "'" + 's.' }, 403);
      const q = url.searchParams, today = d.centralDate ? d.centralDate() : new Date().toISOString().slice(0, 10);
      try {
        const day = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') ? s : null;
        const until = day(q.get('until')) || addDays(today, -1), since = day(q.get('since')) || addDays(until, -29);
        return json(await gapTop(env, act, { since, until, min: Math.max(1, +q.get('min') || 1) }));
      } catch (e) { return json({ error: e.message }, 400); }
    }
    /* Creator Discord talk (2026-11-13): the brand's switch, the one-time welcome for everyone already in, and today's
       question now (preview = the team-only #winners-preview channel, to check how it looks). */
    if (path === '/api/trybe/discord-engage' && request.method === 'PUT') {
      const dcd = await dcDoc(env, act); if (!dcd || !dcd.guild_id) return json({ error: 'This brand has no creator Discord yet.' }, 400);
      dcd.engage = !!b.on; await dcSave(env, act, dcd); return json({ ok: true, engage: dcd.engage });
    }
    if (path === '/api/trybe/discord-welcome-all' && request.method === 'POST') return json(await welcomeAll(env, act));
    if (path === '/api/trybe/discord-daily' && request.method === 'POST') return json(await discordDaily(env, d.centralDate ? d.centralDate() : new Date().toISOString().slice(0, 10), { force: true, only: act, preview: !!b.preview }));
    /* Read a server (2026-11-19): the last messages in every text channel (or one), newest last, with who wrote them. */
    if (path === '/api/trybe/discord-recent' && request.method === 'GET') {
      const dcd = await dcDoc(env, act); if (!dcd || !dcd.channels) return json({ error: 'This brand has no creator Discord yet.' }, 400);
      const tok = (await dcDoc(env, 'agency') || {}).token; if (!tok) return json({ error: 'No Discord bot token.' }, 400);
      const want = url.searchParams.get('channel'), lim = Math.min(100, +url.searchParams.get('limit') || 30);
      const out = {};
      for (const [k, id] of Object.entries(dcd.channels)) {
        if (want && k !== want) continue;
        const r = await fetch(`${DC_API}/channels/${id}/messages?limit=${lim}`, { headers: { Authorization: `Bot ${tok}` } });
        if (!r.ok) { out[k] = { error: `Discord answered ${r.status}` }; continue; }
        out[k] = (await r.json()).reverse().map(m => ({ at: m.timestamp, by: m.author?.global_name || m.author?.username, bot: !!(m.author?.bot || m.webhook_id), text: clip(m.content, 400), poll: m.poll?.question?.text || undefined, embeds: (m.embeds || []).length || undefined }));
      }
      return json({ act, guild: dcd.guild_id, channels: out });
    }
    /* The creator report (2026-12-14): one brand's day. Team only. */
    if (path === '/api/trybe/today' && request.method === 'GET') {
      if (client) return json({ error: 'That part is the Mobius team' + "'" + 's.' }, 403);
      const br = (await d.listBrands(env)).find(x => x.act_id === act) || { act_id: act, name: act };
      return json(await creatorToday(env, d, br));
    }
    if (path === '/api/trybe/suggest' && request.method === 'POST') {
      if (client) return json({ error: 'That part is the Mobius team' + "'" + 's.' }, 403);
      const ids = Array.isArray(b.ids) ? b.ids.map(String).filter(x => /^submission_[0-9a-f-]{36}$/.test(x)).slice(0, 12) : null;
      const qs = Array.isArray(b.questions) ? b.questions.filter(q => q && /^\d{5,25}$/.test(String(q.id || ''))).map(q => ({ id: String(q.id), who: clip(q.who, 60), channel: clip(q.channel, 40), text: String(q.text || '') })) : [];
      const drafts = qs.length ? await draftReplies(env, d, act, qs).catch(e => [{ error: e.message }]) : [];
      const vids = ids && !ids.length ? { items: [], made: 0 } : await suggestVideos(env, d, act, { ids, max: Math.min(6, +b.max || 4) });
      return json({ ...vids, drafts });
    }
    if (path === '/api/trybe/samples' && request.method === 'PUT') {
      if (client) return json({ error: 'That part is the Mobius team' + "'" + 's.' }, 403);
      const cur = safeJson(await getSetting(env, `trybeSamples:${act}`)) || {};
      if (b.goal != null) cur.goal = Math.max(0, Math.min(500, Math.round(+b.goal || 0)));
      if (b.mailer != null) cur.mailer = b.mailer === 'us' ? 'us' : 'brand';
      cur.by = h.sessionEmail ? await h.sessionEmail(env, request).catch(() => null) : null; cur.at = new Date().toISOString();
      await putSetting(env, `trybeSamples:${act}`, JSON.stringify(cur));
      return json({ ok: true, act, goal: cur.goal || 0, mailer: cur.mailer || null });
    }
    /* A gentle sample reminder to the brand: posted AS COLE in the brand's client channel, only on his tap. */
    if (path === '/api/trybe/sample-remind' && request.method === 'POST') {
      if (client) return json({ error: 'That part is the Mobius team' + "'" + 's.' }, 403);
      const who = h.sessionEmail ? await h.sessionEmail(env, request).catch(() => null) : null;
      if (who && d.ownerEmail && who.toLowerCase() !== String(d.ownerEmail).toLowerCase()) return json({ error: 'Only Cole sends to a client channel.' }, 403);
      const br = (await d.listBrands(env)).find(x => x.act_id === act);
      const ch = br?.brief_channel; if (!ch) return json({ error: 'This brand has no client channel in Locus.' }, 400);
      const text = noDash(String(b.text || '')).trim().slice(0, 1500); if (!text) return json({ error: 'Give the text.' }, 400);
      await d.slackPost(env, ch, text, null, { asUser: true });
      await putSetting(env, `trybeSampleRemind:${act}`, new Date().toISOString());
      return json({ ok: true, channel: ch });
    }
    if (path === '/api/trybe/today/handled' && request.method === 'POST') {
      if (client) return json({ error: 'That part is the Mobius team' + "'" + 's.' }, 403);
      const id = String(b.id || ''); if (!/^\d{5,25}$/.test(id)) return json({ error: 'Give the message id.' }, 400);
      if (b.undo) await env.DB.prepare(`DELETE FROM settings WHERE key = ?1`).bind(`trybeAnswered:${act}:${id}`).run();
      else await putSetting(env, `trybeAnswered:${act}:${id}`, d.centralDate ? d.centralDate() : new Date().toISOString().slice(0, 10));
      return json({ ok: true, id, handled: !b.undo });
    }
    /* Say something as the brand team (2026-11-19): one plain message in a channel, team name on it, no pings. */
    if (path === '/api/trybe/discord-say' && request.method === 'POST') {
      const dcd = await dcDoc(env, act); if (!dcd || !dcd.channels) return json({ error: 'This brand has no creator Discord yet.' }, 400);
      const key = String(b.channel || ''); if (!dcd.channels[key]) return json({ error: `No #${key} channel. Channels: ${Object.keys(dcd.channels).join(', ')}` }, 400);
      const text = noDash(String(b.text || '')).trim(); if (!text) return json({ error: 'Give the text.' }, 400);
      const h = await hookFor(env, act, dcd, key), look = dcd.look || {};
      const payload = { username: String(b.as || look.mascot || 'Creators').slice(0, 80), allowed_mentions: { parse: [] }, content: text.slice(0, 2000) };
      if (/^https:\/\//.test(look.avatar || '')) payload.avatar_url = look.avatar;
      const r = await fetch(`${DC_API}/webhooks/${h.id}/${h.token}?wait=true`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!r.ok) return json({ error: `Discord answered ${r.status}` }, 400);
      const id = (await r.json()).id;
      return json({ ok: true, id, link: `https://discord.com/channels/${dcd.guild_id}/${dcd.channels[key]}/${id}` });
    }
    if (path === '/api/trybe/discord-auto' && request.method === 'PUT') { await putSetting(env, 'trybeDiscordAuto', b.on ? 'on' : 'off'); return json({ ok: true, auto: !!b.on }); }
    if (path === '/api/trybe/vip-bar' && request.method === 'PUT') { const v = Math.round(+b.sales || 0); if (v < 50) return json({ error: 'Give the sales bar in dollars.' }, 400); await putSetting(env, `trybeVipBar:${act}`, String(v)); return json({ ok: true, vip_bar: v }); }
    if (path === '/api/trybe/recut-announce' && request.method === 'POST') return json(await trybeRecutAnnounce(env, d, act, Array.isArray(b.cards) ? b.cards.slice(0, 20) : []));
    if (path === '/api/trybe/followups/sent' && request.method === 'POST') {
      const id = String(b.creator_id || '');
      if (!/^creator_[0-9a-f-]{8,}$/.test(id)) return json({ error: 'Give the creator id.' }, 400);
      const at = d.centralDate ? d.centralDate() : new Date().toISOString().slice(0, 10);
      if (b.undo) await env.DB.prepare(`DELETE FROM settings WHERE key = ?1`).bind(`trybeFollow:${act}:${id}`).run();
      else await putSetting(env, `trybeFollow:${act}:${id}`, at);
      return json({ ok: true, creator_id: id, sent_at: b.undo ? null : at });
    }
    if (path === '/api/trybe/rules' && request.method === 'PUT') {
      const t = noDash(String(b.rules || '')).trim().slice(0, 4000);
      if (t) await putSetting(env, `trybeRules:${act}`, t); else await env.DB.prepare(`DELETE FROM settings WHERE key = ?1`).bind(`trybeRules:${act}`).run();
      return json({ ok: true, rules: t || DEFAULT_RULES, rules_default: !t });
    }
    return json({ error: 'not found' }, 404);
  } catch (e) { return json({ error: e.message }, 400); }
}

/* ---------- the creator call screen (callscreen.js kind 'creator', 2026-11-09) ----------
   Cole: "is this planned out at all?" The Monday creator call is presented from Locus like the client call: the
   brand's week from its creator hub, this week's winning creator videos (Triple Whale, last 7 days, the same list the
   Friday #winners post uses), and one ask. These three helpers are all the call screen needs from here. */
/** This week's winners with their Trybe thumbnail, best first (at most `n`). */
export async function callWinners(env, act, today, n = 6) {
  await ensureTrybe(env);
  const wins = (await winnersOf(env, act, today).catch(() => [])).slice(0, n);
  if (!wins.length) return [];
  const ids = wins.map(w => w.sub_id).filter(Boolean);
  const subs = ids.length ? ((await env.DB.prepare(`SELECT sub_id, thumb, media, angle FROM p_trybe_sub WHERE act_id = ?1 AND sub_id IN (${ids.map((_, i) => `?${i + 2}`).join(',')})`).bind(act, ...ids).all()).results || []) : [];
  const by = new Map(subs.map(s => [s.sub_id, s]));
  return wins.map(w => { const angle = by.get(w.sub_id)?.angle || ''; return { ...w, thumb: by.get(w.sub_id)?.thumb || null, angle: isSaleLine(angle) ? '' : angle }; });
}
/** A playable link for one Trybe video (asked for when someone clicks it on the call, never up front). */
export async function callClipUrl(env, d, act, subId) {
  const k = await keyFor(env, act);
  if (!k || !k.key) throw new Error('This brand has no Trybe key in Locus.');
  const s = await trybeGet(d, k.key, `/submissions/${encodeURIComponent(subId)}`);
  const u = s && s.asset && s.asset.url;
  if (!u) throw new Error('Trybe has no video file for this one.');
  return u;
}
/** The call's one ask, posted in the brand's #this-week as the mascot (only when the person ticked "Post it"). */
export async function postCallAsk(env, act, text) {
  const dc = await dcDoc(env, act);
  if (!dc || !dc.built_at || !dc.channels) throw new Error('This brand has no creator Discord built in Locus.');
  await dcHookPost(env, act, dc, 'this-week', { title: 'From today\'s call', description: String(text || '').slice(0, 1800) });
  return true;
}
