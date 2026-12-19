/**
 * LOCUS AGAINST TRIPLE WHALE, DAILY (own tracking PR 5, 2026-12-01). Runs on its own cron (COMPARE_CRON in worker.js,
 * 15 minutes after the 35-day order join and the lc: models), so it reads what they wrote with its own budget. Writes two things into the SHARED D1:
 *   lc_coverage        per brand per store day, the last 35 days: web orders, how many the join tied to a visit, by
 *                      source (via), cross device, and how many pixel events arrived that day (null before the pixel
 *                      was on, and for a brand with no pixel).
 *   settings lcGate:<brand>   the cutover gates over the 14 days ending yesterday, as JSON
 *                      { v: 1, pass, at, from, to, checks: { <gate>: { ok, state, ...the numbers } }, days_run, lc_from,
 *                      pixel_from }. pass is true only when every gate that applies passes and Locus has run 28 days.
 *                      profit attrsource.js gatePasses needs `.pass === true` and `at` within 48 hours before it lets the
 *                      owner switch a brand to Locus. Rewritten every daily run (also for a brand with no web orders left), so a pass
 *                      can turn back to false.
 * The platform and ad numbers on the page are computed live by profit attrcompare.js (Triple Whale restates, so a frozen
 * copy would drift). Only coverage and the gate summary are stored.
 *
 * Gates (plan "PR 5", research section 10):
 *   joined_90           web orders joined to a visit by any path: 90% or more
 *   account_within_10   ad credited orders, lc:lastPlatformClick (30 days) against Triple Whale lastPlatformClick
 *                       (lifetime), within 10% at account level. Like for like: paid ad platforms only, and on the
 *                       Triple Whale side web orders only (tw_order_touch), as Locus models only web orders
 *   top_ads_within_15   the top 20 Meta ads by spend: each within 15% or 2 orders
 *   no_zero_event_day   no day with web orders and zero pixel events (pixel brands only; null otherwise)
 *   google_within_20    Google within 20% once the Google suffix is on (adtagsGoogleOk:<brand> and the last tag check
 *                       saw it; null until then)
 * A gate reads pass only after 28 days of run, counted from the first daily comparison (first_run) or, for a pixel brand,
 * the first pixel day if later. A gate with nothing to judge on the Triple Whale side is "na"; pass also needs the
 * joined and account gates to apply. No Locus rows yet: every gate is "not yet", never zero.
 */
import { localDay } from './store.js';

export const COVER_DAYS = 35, GATE_DAYS = 14, MIN_RUN_DAYS = 28, TOP_ADS = 20;
export const NEED = { joined: 0.9, account: 0.1, ad_pct: 0.15, ad_orders: 2, google: 0.2 };
export const gateKey = act => `lcGate:${act}`;
/** The paid ad platforms both sides are counted on (PLAT_SQL names). */
export const AD_PLATS = ['meta', 'google', 'tiktok', 'bing', 'pinterest', 'snapchat'];
export const VIA_COLS = { pixel: 'via_pixel', checkout_token: 'via_checkout', cart_attr: 'via_cart', person: 'via_person',
  shopify_journey: 'via_journey', landing_site: 'via_landing', none: 'via_none' };

/* The same text as profit/worker/migrations/tracking-003.sql (test-compare.mjs checks the two). */
export const COVERAGE_DDL = `CREATE TABLE IF NOT EXISTS lc_coverage (
  act_id TEXT NOT NULL, day TEXT NOT NULL, web_orders INTEGER NOT NULL DEFAULT 0, joined INTEGER NOT NULL DEFAULT 0,
  via_pixel INTEGER NOT NULL DEFAULT 0, via_checkout INTEGER NOT NULL DEFAULT 0, via_cart INTEGER NOT NULL DEFAULT 0,
  via_person INTEGER NOT NULL DEFAULT 0, via_journey INTEGER NOT NULL DEFAULT 0, via_landing INTEGER NOT NULL DEFAULT 0,
  via_none INTEGER NOT NULL DEFAULT 0, cross_device INTEGER NOT NULL DEFAULT 0, events INTEGER,
  computed_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (act_id, day))`;
/* The order lookup by brand and order id (the lc: orders drill in profit hub.js). Also in tracking-003.sql. */
export const ORDER_INDEX_DDL = `CREATE INDEX IF NOT EXISTS p_shop_orders_act_order ON p_shop_orders (act_id, order_id)`;
let ensured = false;
export const _resetCompare = () => { ensured = false; };
async function ensureCoverage(env) {
  if (ensured) return;
  await env.DB.prepare(COVERAGE_DDL).run();
  await env.DB.prepare(ORDER_INDEX_DDL).run().catch(() => {});
  ensured = true;
}

/* ---------- pure ---------- */
/** One platform name for both families: Triple Whale leaves Meta's platform empty on old rows. A COPY of the CASE in
    profit/worker/src/attrcompare.js (test-compare.mjs checks the two). */
export const PLAT_SQL = `CASE WHEN platform IS NULL OR lower(platform) IN ('meta', 'facebook', 'facebook-ads', 'facebook_ads', 'instagram') THEN 'meta'
  WHEN lower(platform) LIKE 'google%' OR lower(platform) LIKE 'youtube%' THEN 'google' WHEN lower(platform) LIKE 'tiktok%' THEN 'tiktok'
  ELSE lower(platform) END`;
/** Within 15% or 2 orders of Triple Whale (the per ad rule). null when either side is unknown. */
export function within(tw, lc, pct = NEED.ad_pct, orders = NEED.ad_orders) {
  if (tw == null || lc == null) return null;
  return Math.abs(Number(lc) - Number(tw)) <= Math.max(orders, pct * Number(tw)) + 1e-9;
}
/** Locus over Triple Whale, or null. */
export const ratio = (lc, tw) => (lc == null || !Number(tw) ? null : Number(lc) / Number(tw));
export function addDays(day, n) { const d = new Date(`${day}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
/** Days from a to b, both counted (a 28-day run is 28). 0 when a is missing or after b. */
export function daysRun(a, b) {
  if (!a || !b || a > b) return 0;
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 864e5) + 1;
}
const n0 = v => Number(v) || 0;

/** One gate's line. ok: the rule held (null = the gate does not apply). enough: Locus has rows to judge. empty: the
    Triple Whale side (or the store) has nothing to judge in the window, so the gate does not apply this time (na) and a
    quiet brand never sits on "not yet" for good. Pass needs 28 days of run. */
export function gateLine(ok, { enough = true, empty = false, run = 0, ...numbers } = {}) {
  const state = ok === null ? 'na' : !enough ? 'not_yet' : empty ? 'na' : !ok ? 'fail' : run < MIN_RUN_DAYS ? 'not_yet' : 'pass';
  /* why a gate does not apply: 'off' (not on for this brand) or 'empty' (nothing to judge in the window) */
  return state === 'na' ? { state, why: ok === null ? 'off' : 'empty', ...numbers } : { state, ...numbers };
}

/** The day the run counts from: the first daily comparison (first_run, carried in the stored gate), or for a pixel brand
    the first day with pixel events when that is later. Never the oldest stored order: the join and the journey backfill
    hold orders of any age. */
export function runStart(x) {
  let s = x.first_run || null;
  if (s && x.pixel && x.pixel_from && x.pixel_from > s) s = x.pixel_from;
  return s;
}

/** The summary from the numbers (pure, so tests and the page agree on the rules). */
export function summarize(x) {
  const run = daysRun(runStart(x), x.to);
  const hasLc = !!x.lc_from && x.lc_from <= x.to;
  const d = {};   // the checks, one per gate
  const web = n0(x.web_orders);
  d.joined_90 = gateLine(web ? n0(x.joined) / web >= NEED.joined : false,
    { enough: hasLc, empty: web === 0, run, value: web ? n0(x.joined) / web : null, need: NEED.joined, orders: web });
  const tw = x.tw_orders, lc = hasLc ? x.lc_orders : null;
  const r = ratio(lc, tw);
  d.account_within_10 = gateLine(r != null && Math.abs(r - 1) <= NEED.account + 1e-9,
    { enough: hasLc, empty: !n0(tw), run, value: r, need: NEED.account, orders: tw == null ? null : n0(tw), lc_orders: lc, tw_orders_all: x.tw_orders_all ?? null, life_ratio: hasLc ? ratio(x.lc_life_orders, tw) : null });
  const ads = x.ads || [];
  const misses = ads.filter(a => !within(a.tw_orders, a.lc_orders));
  d.top_ads_within_15 = gateLine(hasLc && ads.length ? misses.length === 0 : false,
    { enough: hasLc, empty: ads.length === 0, run, value: ads.length ? (ads.length - misses.length) / ads.length : null, need: 1,
      ads: ads.length, within: ads.length - misses.length, orders: ads.reduce((s, a) => s + n0(a.tw_orders), 0), misses: misses.slice(0, 5).map(a => a.ad_id) });
  const zero = x.zero_event_days || [];
  d.no_zero_event_day = gateLine(x.pixel ? zero.length === 0 : null,
    { enough: hasLc, empty: !(x.pixel_days > 0) || web === 0, run, value: zero.length, need: 0, days: zero, orders: web });
  const g = ratio(hasLc ? x.google_lc : null, x.google_tw);
  d.google_within_20 = gateLine(x.google_on ? g != null && Math.abs(g - 1) <= NEED.google + 1e-9 : null,
    { enough: hasLc, empty: !n0(x.google_tw), run, value: g, need: NEED.google, orders: x.google_tw == null ? null : n0(x.google_tw) });
  for (const v of Object.values(d)) v.ok = v.state === 'na' ? null : v.state === 'pass';
  /* The two core gates must apply and pass: a brand with no orders or no Triple Whale side never reads ready. */
  const pass = run >= MIN_RUN_DAYS && d.joined_90.ok === true && d.account_within_10.ok === true
    && Object.values(d).every(v => v.ok === null || v.ok === true);
  return { v: 1, pass, at: x.at || new Date().toISOString(), from: x.from, to: x.to, checks: d,
    days_run: run, first_run: x.first_run || null, lc_from: x.lc_from || null, pixel_from: x.pixel_from || null };
}

/** The Google state from the nightly tag snapshot. account-health adtags.js tagSnapshot stores
    JSON.stringify(brandSummary(...)) through worker.js putSetting, which binds the string as it is: ONE level of JSON,
    { at, meta, google: { state, overrides }, tiktok }. A value encoded twice (a string holding JSON) is read too. */
export function tagSnapGoogle(raw) {
  try {
    let v = raw == null ? null : JSON.parse(raw);
    if (typeof v === 'string') v = JSON.parse(v);
    return v && typeof v === 'object' && v.google && typeof v.google.state === 'string' ? v.google.state : null;
  } catch { return null; }
}

/* ---------- reads ---------- */
const all = p => p.then(r => r.results || []);
const soft = p => p.then(r => r.results || [], () => []);

/** Coverage per store day for one brand over [from, to]: every day in the range, also the days with no orders. */
export async function coverageRows(env, act, from, to) {
  const orders = await all(env.DB.prepare(
    `SELECT substr(o.created_at, 1, 10) AS store_day, COUNT(*) AS web_orders,
            SUM(CASE WHEN l.order_id IS NOT NULL AND COALESCE(l.join_via, 'none') <> 'none' THEN 1 ELSE 0 END) AS joined,
            SUM(COALESCE(l.cross_device, 0)) AS cross_device,
            ${Object.entries(VIA_COLS).map(([v, c]) => v === 'none'
    ? `SUM(CASE WHEN l.order_id IS NULL OR COALESCE(l.join_via, 'none') = 'none' THEN 1 ELSE 0 END) AS ${c}`
    : `SUM(CASE WHEN l.join_via = '${v}' THEN 1 ELSE 0 END) AS ${c}`).join(', ')}
       FROM p_shop_orders o LEFT JOIN lc_order l ON l.shop = o.shop AND l.order_id = o.order_id
      WHERE o.act_id = ?1 AND o.source_name = 'web' AND COALESCE(o.test, 0) = 0 AND o.created_at >= ?2 AND o.created_at < ?3
      GROUP BY store_day`).bind(act, from, addDays(to, 1)).all());
  /* Only stores with the pixel on now: a brand that went back to the journey alone reads null events, not a zero day. */
  const shops = await soft(env.DB.prepare(`SELECT shop, tz, created_at FROM p_lc_shop WHERE act_id = ?1 AND enabled = 1`).bind(act).all());
  let events = {}, pixelStart = null;
  if (shops.length) {
    pixelStart = shops.map(s => localDay(Date.parse(String(s.created_at).replace(' ', 'T') + 'Z'), s.tz)).sort()[0];
    const ev = await all(env.PX.prepare(`SELECT day, COUNT(*) AS n FROM lc_event WHERE shop IN (${shops.map((_, i) => `?${i + 3}`).join(', ')})
      AND day BETWEEN ?1 AND ?2 GROUP BY day`).bind(from, to, ...shops.map(s => s.shop)).all());
    events = Object.fromEntries(ev.map(r => [r.day, n0(r.n)]));
  }
  const byDay = Object.fromEntries(orders.map(r => [r.store_day, r]));
  const out = [];
  for (let day = from; day <= to; day = addDays(day, 1)) {
    const r = byDay[day] || {};
    const row = { act_id: act, day, web_orders: n0(r.web_orders), joined: n0(r.joined), cross_device: n0(r.cross_device),
      events: pixelStart && day >= pixelStart ? n0(events[day]) : null };
    for (const c of Object.values(VIA_COLS)) row[c] = n0(r[c]);
    out.push(row);
  }
  return out;
}
/** One brand, one day. */
export async function coverageDay(env, act, day) { return (await coverageRows(env, act, day, day))[0]; }

const COV_COLS = ['act_id', 'day', 'web_orders', 'joined', ...Object.values(VIA_COLS), 'cross_device', 'events'];
/** Upsert coverage rows (one batch). */
export async function writeCoverage(env, rows) {
  if (!rows.length) return 0;
  await ensureCoverage(env);
  const sql = `INSERT INTO lc_coverage (${COV_COLS.join(', ')}, computed_at) VALUES (${COV_COLS.map((_, i) => `?${i + 1}`).join(', ')}, datetime('now'))
    ON CONFLICT(act_id, day) DO UPDATE SET ${COV_COLS.slice(2).map(c => `${c} = excluded.${c}`).join(', ')}, computed_at = excluded.computed_at`;
  await env.DB.batch(rows.map(r => env.DB.prepare(sql).bind(...COV_COLS.map(c => r[c] ?? null))));
  return rows.length;
}

/** The numbers behind the gates for one brand over the 14 days ending `to`, from lc_coverage, tw_ad_attr and ad_daily. */
export async function gateNumbers(env, act, to) {
  await ensureCoverage(env);
  const from = addDays(to, -(GATE_DAYS - 1));
  /* lc_from: the first day of an order the join tied to a visit (orders it looked at and found nothing for do not count). */
  const first = await env.DB.prepare(`SELECT MIN(day) AS d FROM lc_order WHERE act_id = ?1 AND join_via <> 'none'`).bind(act).first().catch(() => null);
  const cov = await all(env.DB.prepare(`SELECT day, web_orders, joined, events FROM lc_coverage WHERE act_id = ?1 AND day BETWEEN ?2 AND ?3 ORDER BY day`).bind(act, from, to).all());
  const px = await env.DB.prepare(`SELECT MIN(day) AS d FROM lc_coverage WHERE act_id = ?1 AND events > 0`).bind(act).first();
  const plat = await soft(env.DB.prepare(`SELECT model, ${PLAT_SQL} AS p, SUM(orders) AS o FROM tw_ad_attr WHERE act_id = ?1 AND date BETWEEN ?2 AND ?3
      AND model IN ('lastPlatformClick', 'lc:lastPlatformClick', 'lc:lastPlatformClick@life') GROUP BY model, p`).bind(act, from, to).all());
  /* Like for like (2026-12-18): Locus credits only paid ad clicks on web orders. Triple Whale's lastPlatformClick also
     credits the Shop app, Klaviyo, Attentive, Linktree and influencer links, and orders placed off the website (Shop app,
     TikTok Shop, subscription renewals). Both sides count AD_PLATS only, and the Triple Whale side only web orders when
     its per order rows (tw_order_touch) cover the window. Grunk Dec 12-17: 172 Triple Whale orders, 95 like for like. */
  const sum = (m, p) => plat.filter(r => r.model === m && (p ? r.p === p : AD_PLATS.includes(r.p))).reduce((s, r) => s + n0(r.o), 0);
  const has = m => plat.some(r => r.model === m);
  const twAll = plat.filter(r => r.model === 'lastPlatformClick').reduce((s, r) => s + n0(r.o), 0);
  const twWeb = await env.DB.prepare(`SELECT COUNT(DISTINCT t.order_id) AS n, SUM(CASE WHEN p.source_name = 'web' AND ${PLAT_SQL.replace(/platform/g, 't.platform')}
        IN (${AD_PLATS.map(x => `'${x}'`).join(', ')}) THEN t.weight ELSE 0 END) AS o
      FROM tw_order_touch t JOIN p_shop_orders p ON p.act_id = t.act_id AND p.order_id = t.order_id
      WHERE t.act_id = ?1 AND t.date BETWEEN ?2 AND ?3 AND t.model = 'lastPlatformClick'`).bind(act, from, to).first().catch(() => null);
  const spend = await soft(env.DB.prepare(`SELECT d.ad_id, SUM(d.spend) AS spend FROM ad_daily d JOIN connections c ON c.kind = 'meta' AND c.external_id = d.act_id
      WHERE c.brand_id = ?1 AND d.date BETWEEN ?2 AND ?3 GROUP BY d.ad_id HAVING SUM(d.spend) > 0 ORDER BY spend DESC LIMIT ${TOP_ADS}`).bind(act, from, to).all());
  let ads = [];
  if (spend.length) {
    const ids = spend.map(r => String(r.ad_id));
    const got = await soft(env.DB.prepare(`SELECT ad_id, model, SUM(orders) AS o FROM tw_ad_attr WHERE act_id = ?1 AND date BETWEEN ?2 AND ?3
        AND model IN ('lastPlatformClick', 'lc:lastPlatformClick') AND ad_id IN (${ids.map((_, i) => `?${i + 4}`).join(', ')}) GROUP BY ad_id, model`)
      .bind(act, from, to, ...ids).all());
    const o = (id, m) => n0(got.find(r => String(r.ad_id) === id && r.model === m)?.o);
    ads = ids.map(id => ({ ad_id: id, tw_orders: o(id, 'lastPlatformClick'), lc_orders: o(id, 'lc:lastPlatformClick') }));
  }
  /* Google counts once the owner allowed the suffix (adtagsGoogleOk) AND the last nightly tag check saw it on the account
     (adtags:<brand> snapshot, google.state 'ok'): the permission alone is not proof it was applied. */
  const setting = async k => (await env.DB.prepare(`SELECT value FROM settings WHERE key = ?1`).bind(k).first().catch(() => null))?.value ?? null;
  const snapState = tagSnapGoogle(await setting(`adtags:${act}`));
  const googleOn = String(await setting(`adtagsGoogleOk:${act}`) || '') === '1' && snapState === 'ok';
  const pixelDays = cov.filter(r => r.events != null);
  return { act, from, to, lc_from: first?.d || null, pixel_from: px?.d || null,
    web_orders: cov.reduce((s, r) => s + n0(r.web_orders), 0), joined: cov.reduce((s, r) => s + n0(r.joined), 0),
    tw_orders: has('lastPlatformClick') ? (n0(twWeb?.n) ? n0(twWeb.o) : sum('lastPlatformClick')) : null,
    tw_orders_all: has('lastPlatformClick') ? twAll : null, lc_orders: sum('lc:lastPlatformClick'), lc_life_orders: sum('lc:lastPlatformClick@life'),
    ads, pixel: pixelDays.length > 0, pixel_days: pixelDays.length,
    zero_event_days: pixelDays.filter(r => n0(r.web_orders) > 0 && n0(r.events) === 0).map(r => r.day),
    google_on: googleOn, google_tw: has('lastPlatformClick') ? sum('lastPlatformClick', 'google') : null, google_lc: sum('lc:lastPlatformClick', 'google') };
}

/** The gate summary of one brand over the 14 days ending `to` (yesterday in the cron). Does not write. */
export async function gateSummary(env, act, to, { now = Date.now(), first_run = null, start = false } = {}) {
  const x = await gateNumbers(env, act, to);
  /* start: the daily run starts the clock on this run, but only once the brand has Locus data (lc_from); a brand that
     connects its store months later starts then, not on the first tick it was listed. */
  const fr = first_run || (start && x.lc_from && x.lc_from <= to ? to : null);
  return summarize({ ...x, first_run: fr, at: new Date(now).toISOString() });
}

const readGate = async (env, act) => {
  const v = (await env.DB.prepare(`SELECT value FROM settings WHERE key = ?1`).bind(gateKey(act)).first().catch(() => null))?.value;
  try { const g = v ? JSON.parse(v) : null; return g && typeof g === 'object' ? g : null; } catch { return null; }
};
const writeGate = (env, act, g) => env.DB.prepare(`INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value`)
  .bind(gateKey(act), JSON.stringify(g)).run();

/** The brand's time zone: its pixel store's, else the brand's own, else Central. */
async function tzOf(env, act) {
  const s = await env.DB.prepare(`SELECT tz FROM p_lc_shop WHERE act_id = ?1 AND tz IS NOT NULL LIMIT 1`).bind(act).first().catch(() => null);
  if (s?.tz) return s.tz;
  const b = await env.DB.prepare(`SELECT tz FROM brands WHERE id = ?1`).bind(act).first().catch(() => null);
  return b?.tz || 'America/Chicago';
}

/** The daily run (its own cron, COMPARE_CRON in worker.js): every brand in the brands table plus every brand with a stored
    gate (a brand with no store answers zero coverage). Coverage for 35 days through today, then the gates over the 14
    days ending yesterday into settings lcGate:<brand>. first_run is carried over from the stored gate (set on the first
    run that finds Locus data, lc_from), so the 28 days count from when the comparison began. A brand that fails keeps its checks but loses its pass
    (pass: false, stale: true); the reader also refuses a gate older than 48 hours. One brand failing does not stop the
    others. */
export async function compareTick(env, { now = Date.now() } = {}) {
  await ensureCoverage(env);
  const acts = await all(env.DB.prepare(`SELECT id AS act_id FROM brands UNION SELECT substr(key, 8) FROM settings WHERE key LIKE 'lcGate:%' ORDER BY 1`).all());
  const out = [];
  for (const r of acts) {
    const act = r.act_id;
    let prev = null;
    try {
      prev = await readGate(env, act);
      const tz = await tzOf(env, act);
      const today = localDay(now, tz), to = addDays(today, -1);
      const rows = await coverageRows(env, act, addDays(today, -(COVER_DAYS - 1)), today);
      await writeCoverage(env, rows);
      const g = await gateSummary(env, act, to, { now, first_run: prev?.first_run || null, start: true });
      await writeGate(env, act, g);
      out.push({ act, days: rows.length, pass: g.pass, days_run: g.days_run });
    } catch (e) {
      console.error('compare', act, e?.message || e);
      if (prev) await writeGate(env, act, { ...prev, pass: false, stale: true, stale_at: new Date(now).toISOString() }).catch(() => {});
      out.push({ act, error: String(e?.message || e) });
    }
  }
  return out;
}
