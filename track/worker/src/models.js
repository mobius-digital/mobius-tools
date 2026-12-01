/**
 * Attribution models as SQL (own tracking PR 4, 2026-12-01). Turns the order join's lc_touch rows into per ad, per day
 * credit under `lc:` model names, written BESIDE Triple Whale's rows in the shared D1:
 *   tw_ad_attr      (act_id, ad_id, date, model, platform, revenue, orders)        15 names: 5 models x 3 windows
 *   tw_order_touch  (act_id, order_id, date, model, platform, ad_id, weight, click_date)   the 4 drill models, 30 days
 * Names: `lc:<model>[@7|@life]`, no suffix = 30 days. Every reader of these tables filters an exact model (or leaves
 * lc:% out), and the Triple Whale sync's delete skips lc:% (account-health/worker/src/twattrsql.js).
 *
 * Models (all click based; a "paid" touch = channel 'paid' with a platform):
 *   lastPlatformClick  each platform's last paid click gets the whole order (platforms double count each other)
 *   fullFirstClick     the first non-direct touch of any channel wins; a row only when that touch is paid
 *   fullLastClick      the last non-direct touch of any channel wins; same rule
 *   linear             1/n across the paid touches
 *   linearAll          1/n across all non-direct touches; rows only for the paid ones
 * A direct visit (someone typing the address, a bookmark) is never a touch for the "any channel" models (review 1):
 * Triple Whale's journeys hold no bare direct visits, so an ad click then a direct return keeps the ad's credit.
 * Orders (what syncTwAttribution does): revenue = p_shop_orders.total (tax and shipping in, as Triple Whale's per order
 * figure), dated by the order's store day (lc_order.day); web orders only, total > 0, not test. A touch counts when it is
 * at or before the order and inside the window (7 or 30 days before it; lifetime = every touch the join holds, which is
 * the pixel start or 30 days of Shopify journey). ad_id: the ad id; else `cmp:<campaign_id>` (Performance Max); else
 * `plat:<platform>` (a click id with no tags), so platform totals stay whole.
 * One run = one DB.batch: delete the brand's lc:% rows in the day range, then every insert. Re-running only converges.
 * Views: no per order view data exists. ad_daily keeps Meta's purchases at the account's default window only (no 1-day
 * view split), so lc:metaView1d is not written.
 */
import { localDay } from './store.js';

export const MODELS = ['lastPlatformClick', 'fullFirstClick', 'fullLastClick', 'linear', 'linearAll'];
export const WINDOWS = { '': 30 * 864e5, '@7': 7 * 864e5, '@life': null };
export const TOUCH_MODELS = ['lastPlatformClick', 'fullFirstClick', 'fullLastClick', 'linearAll'];
export const RECENT_DAYS = 3, DAILY_DAYS = 35;

/** 'lastPlatformClick', '@7' -> 'lc:lastPlatformClick@7'. */
export const modelName = (model, win = '') => `lc:${model}${win}`;
/** Every model name a run writes to tw_ad_attr (15). */
export const MODEL_NAMES = MODELS.flatMap(m => Object.keys(WINDOWS).map(w => modelName(m, w)));

/* The brand's orders in the range and their touches inside the window. ?1 act, ?2 from day, ?3 to day, ?4 window ms
   (NULL = lifetime). p_shop_orders is the truth for total, test and source (an order can turn test or be refunded
   after the join). */
const BASE = `o AS (
    SELECT l.shop, l.order_id, l.act_id, l.day, l.created_ms, p.total FROM lc_order l
      JOIN p_shop_orders p ON p.shop = l.shop AND p.order_id = l.order_id
     WHERE l.act_id = ?1 AND l.day BETWEEN ?2 AND ?3 AND l.web = 1
       AND p.source_name = 'web' AND COALESCE(p.test, 0) = 0 AND p.total > 0),
  t AS (
    SELECT o.act_id, o.day, o.total, o.shop, o.order_id, x.seq, x.at_ms, x.platform,
           CASE WHEN x.channel IS NOT NULL AND x.channel <> 'direct' THEN 1 ELSE 0 END AS counted,
           CASE WHEN x.channel = 'paid' AND x.platform IS NOT NULL THEN 1 ELSE 0 END AS paid,
           COALESCE(x.ad_id, 'cmp:' || x.campaign_id, 'plat:' || x.platform) AS ad_key
      FROM o JOIN lc_touch x ON x.shop = o.shop AND x.order_id = o.order_id
     WHERE x.kind = 'click' AND x.at_ms <= o.created_ms AND (?4 IS NULL OR o.created_ms - x.at_ms <= ?4))`;

/* Per model: the credited touches with their weight w. */
const CREDIT = {
  lastPlatformClick: `SELECT *, 1.0 AS w FROM (SELECT t.*, ROW_NUMBER() OVER (PARTITION BY shop, order_id, platform ORDER BY at_ms DESC, seq DESC) rn
      FROM t WHERE paid = 1) WHERE rn = 1`,
  fullFirstClick: `SELECT *, 1.0 AS w FROM (SELECT t.*, ROW_NUMBER() OVER (PARTITION BY shop, order_id ORDER BY at_ms ASC, seq ASC) rn
      FROM t WHERE counted = 1) WHERE rn = 1 AND paid = 1`,
  fullLastClick: `SELECT *, 1.0 AS w FROM (SELECT t.*, ROW_NUMBER() OVER (PARTITION BY shop, order_id ORDER BY at_ms DESC, seq DESC) rn
      FROM t WHERE counted = 1) WHERE rn = 1 AND paid = 1`,
  linear: `SELECT t.*, 1.0 / COUNT(*) OVER (PARTITION BY shop, order_id) AS w FROM t WHERE paid = 1`,
  linearAll: `SELECT * FROM (SELECT t.*, 1.0 / COUNT(*) OVER (PARTITION BY shop, order_id) AS w FROM t WHERE counted = 1) WHERE paid = 1`,
};

/** The INSERT into tw_ad_attr for one model family. Binds ?1 to ?4 as BASE, ?5 the model name. */
export function sqlFor(model) {
  if (!CREDIT[model]) throw new Error(`unknown model ${model}`);
  return `INSERT INTO tw_ad_attr (act_id, ad_id, date, model, platform, revenue, orders)
  WITH ${BASE}, c AS (${CREDIT[model]})
  SELECT act_id, ad_key, day, ?5, MAX(platform), SUM(total * w), SUM(w) FROM c GROUP BY act_id, ad_key, day`;
}

/** The INSERT into tw_order_touch for one drill model. ?6 = the store's offset from UTC in ms, for click_date.
 *  OR REPLACE (review 3): the key has no date, so an order whose day moved across the edge of the range (a time zone
 *  change) must replace its old row instead of failing the brand's whole batch. The Triple Whale sync does the same. */
export function touchSqlFor(model) {
  if (!TOUCH_MODELS.includes(model)) throw new Error(`no order list for ${model}`);
  return `INSERT OR REPLACE INTO tw_order_touch (act_id, order_id, date, model, platform, ad_id, weight, click_date)
  WITH ${BASE}, c AS (${CREDIT[model]})
  SELECT act_id, order_id, day, ?5, MAX(platform), ad_key, SUM(w), date((MAX(at_ms) + ?6) / 1000, 'unixepoch')
    FROM c GROUP BY act_id, order_id, ad_key`;
}

/* The same table text account-health makes (schema.sql and storeTouches), for a database where they are not there yet. */
export const MODEL_DDL = [
  `CREATE TABLE IF NOT EXISTS tw_ad_attr (act_id TEXT NOT NULL, ad_id TEXT NOT NULL, date TEXT NOT NULL, model TEXT NOT NULL, platform TEXT,
  revenue REAL NOT NULL DEFAULT 0, orders REAL NOT NULL DEFAULT 0, PRIMARY KEY (act_id, ad_id, date, model))`,
  `CREATE TABLE IF NOT EXISTS tw_order_touch (act_id TEXT NOT NULL, order_id TEXT NOT NULL, date TEXT NOT NULL, model TEXT NOT NULL,
  platform TEXT, ad_id TEXT NOT NULL, weight REAL NOT NULL DEFAULT 1, click_date TEXT, PRIMARY KEY (act_id, order_id, model, ad_id))`,
];
let ensured = false;
async function ensureModels(env) {
  if (ensured) return;
  for (const s of MODEL_DDL) await env.DB.prepare(s).run();
  ensured = true;
}
export const _resetModels = () => { ensured = false; };

/** A zone's offset from UTC at this moment, in ms (America/Chicago in winter = -6 h). 0 for no or a bad zone. */
export function tzOffsetMs(tz, ms = Date.now()) {
  if (!tz) return 0;
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000;
  } catch { return 0; }
}

/** Every lc: model of one brand over [from, to] (order days), in one batch. -> { act, from, to, statements }. */
export async function runModels(env, act, from, to, { tz = null, now = Date.now() } = {}) {
  await ensureModels(env);
  const off = tzOffsetMs(tz, now);
  const stmts = [env.DB.prepare(`DELETE FROM tw_ad_attr WHERE act_id = ?1 AND date BETWEEN ?2 AND ?3 AND model LIKE 'lc:%'`).bind(act, from, to)];
  for (const m of MODELS) {
    for (const [w, ms] of Object.entries(WINDOWS)) stmts.push(env.DB.prepare(sqlFor(m)).bind(act, from, to, ms, modelName(m, w)));
  }
  stmts.push(env.DB.prepare(`DELETE FROM tw_order_touch WHERE act_id = ?1 AND date BETWEEN ?2 AND ?3 AND model LIKE 'lc:%'`).bind(act, from, to));
  for (const m of TOUCH_MODELS) stmts.push(env.DB.prepare(touchSqlFor(m)).bind(act, from, to, WINDOWS[''], modelName(m), off));
  await env.DB.batch(stmts);
  return { act, from, to, statements: stmts.length };
}

const stampOf = ms => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
const ph = (n, from = 1) => Array.from({ length: n }, (_, i) => `?${i + from}`).join(', ');

/* The brands the join wrote in this run (joinTick's answer: one row per shop with orders > 0), each with the order
   days it rejoined since `since` (lc_order.joined_at, read through the (act_id, day) index), oldest first. */
export const MAX_OLD_DAYS = 20;
async function joinedBrands(env, joined, since) {
  const shops = [...new Set((joined || []).filter(r => r && r.shop && r.orders > 0).map(r => r.shop))];
  if (!shops.length) return [];
  const { results } = await env.DB.prepare(`SELECT COALESCE(l.act_id, p.act_id) act_id, MAX(l.tz) tz FROM p_shopify p
     LEFT JOIN p_lc_shop l ON l.shop = p.shop WHERE p.shop IN (${ph(shops.length)}) GROUP BY COALESCE(l.act_id, p.act_id)`).bind(...shops).all();
  const out = [];
  for (const r of results || []) {
    if (!r.act_id) continue;
    const { results: d } = await env.DB.prepare(`SELECT DISTINCT day FROM lc_order WHERE act_id = ?1 AND joined_at >= ?2 ORDER BY day LIMIT 60`).bind(r.act_id, since).all();
    if (d && d.length) out.push({ act_id: r.act_id, tz: r.tz, days: d.map(x => x.day) });
  }
  return out;
}

/** The runs for one brand: each rejoined day older than `floor` alone (review R2-3: one old order must not stretch
 *  the window statements over every order from that day to today), then [from, to] when `from` is set. */
function runsFor(r, floor, from, to) {
  const old = (r.days || []).filter(d => d < floor).slice(0, MAX_OLD_DAYS).map(d => [d, d]);
  return from ? [...old, [from, to]] : old;
}

/** The cron, after the join (pass joinTick's answer as `joined`).
 *  'recent' (every 15 minutes, review 4): only the brands this join run wrote, from the earliest order day it rejoined
 *  inside the last 3 days. Once an hour (the tick at minute 0 to 14) every brand with orders in the last 3 days runs
 *  too, so a failed run is retried without waiting for the next join or the daily run (review R2-2).
 *  'daily': every brand with orders in the last 35 days, from 35 days back.
 *  In both, a rejoined order older than the range is modelled on its own day, alone (reviews 5 and R2-3).
 *  With no `joined` given, 'recent' runs every brand over the last 3 days. */
export async function modelsTick(env, { mode = 'recent', now = Date.now(), joined = null } = {}) {
  const daily = mode === 'daily';
  const floor = new Date(now - (daily ? DAILY_DAYS : RECENT_DAYS) * 864e5).toISOString().slice(0, 10);
  const to = new Date(now + 864e5).toISOString().slice(0, 10);        // a zone ahead of UTC is already on tomorrow
  const since = stampOf(now - (daily ? 25 * 3600e3 : 60 * 60e3));
  const late = joined ? await joinedBrands(env, joined, since) : [];
  const hourly = !daily && Math.floor(now / (15 * 60e3)) % 4 === 0;
  const byAct = new Map();
  for (const r of late) {
    const recent = r.days.filter(d => d >= floor);
    byAct.set(r.act_id, { act_id: r.act_id, tz: r.tz, runs: runsFor(r, floor, daily ? floor : recent[0] || null, to) });
  }
  if (daily || !joined || hourly) {
    const { results } = await env.DB.prepare(`SELECT l.act_id, MAX(s.tz) tz FROM lc_order l LEFT JOIN p_lc_shop s ON s.act_id = l.act_id
       WHERE l.day >= ?1 AND l.act_id IS NOT NULL GROUP BY l.act_id ORDER BY l.act_id`).bind(floor).all();
    for (const r of results || []) {
      const from = daily ? floor : localDay(now - RECENT_DAYS * 864e5, r.tz);
      const cur = byAct.get(r.act_id);
      if (!cur) byAct.set(r.act_id, { act_id: r.act_id, tz: r.tz, runs: [[from, to]] });
      else {
        const old = cur.runs.filter(([x, y]) => x === y && x < floor);
        const span = cur.runs.find(([x, y]) => !(x === y && x < floor));
        cur.runs = [...old, [span && span[0] < from ? span[0] : from, to]];
      }
    }
  }
  const out = [];
  for (const r of byAct.values()) {
    for (const [lo, hi] of r.runs) {
      try { out.push(await runModels(env, r.act_id, lo, hi, { tz: r.tz, now })); } catch (e) {
        console.error('models', r.act_id, lo, hi, e?.message || e);
        out.push({ act: r.act_id, from: lo, to: hi, error: String(e?.message || e) });
      }
    }
  }
  return out;
}
