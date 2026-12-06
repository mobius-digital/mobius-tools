/**
 * LOCUS AGAINST TRIPLE WHALE, READ BY THE TEAM (own tracking PR 5, 2026-12-01). Pure reads of the shared D1, no CREATE.
 *   compare(env, acct, { from, to, win, model })   GET /api/attr/compare: one brand. Per platform and for the top 20
 *                     Meta ads by spend, Triple Whale's orders and revenue (model `model`, lifetime clicks) against
 *                     Locus's (`lc:<model>` with the window: 30 days = no suffix, @7, @life), the order join coverage,
 *                     per day, and the cutover gates.
 *   compareAll(env, accounts, { from, to })        GET /api/attr/compare-all: one line per brand (last platform click,
 *                     30 days), with coverage and gates. Every line carries act_id so the brand guard can drop brands a
 *                     teammate is not given.
 * The numbers are computed live from tw_ad_attr (Triple Whale restates, so a frozen copy would drift). lc_coverage and the
 * gate summary (settings lcGate:<brand>) come from the locus-track worker's daily run (track/worker/src/compare.js), so
 * the gates on this page are the ones the attribution switch reads.
 * A brand with no lc: rows answers every lc_* number as null and its gates as "not yet": never a zero that reads as
 * "Locus found nothing". A missing table (before the first run) reads as no rows.
 */
import { TW_MODELS, gatePasses } from './attrsource.js';

export const WINS = { 30: '', 7: '@7', life: '@life' };
export const TOP_ADS = 20;
export const NEED = { ad_pct: 0.15, ad_orders: 2 };
export const GATES = ['joined_90', 'account_within_10', 'top_ads_within_15', 'no_zero_event_day', 'google_within_20'];
export const VIAS = { pixel: 'via_pixel', checkout_token: 'via_checkout', cart_attr: 'via_cart', person: 'via_person',
  shopify_journey: 'via_journey', landing_site: 'via_landing', none: 'via_none' };
/* A COPY of track/worker/src/compare.js PLAT_SQL (test-attrcompare.mjs checks the two): one platform name for both families. */
export const PLAT_SQL = `CASE WHEN platform IS NULL OR lower(platform) IN ('meta', 'facebook', 'facebook-ads', 'facebook_ads', 'instagram') THEN 'meta'
  WHEN lower(platform) LIKE 'google%' OR lower(platform) LIKE 'youtube%' THEN 'google' WHEN lower(platform) LIKE 'tiktok%' THEN 'tiktok'
  ELSE lower(platform) END`;

/** The Locus model name for a Triple Whale model and a window ('30', '7', 'life'). */
export const lcModel = (model, win = '30') => `lc:${model}${WINS[win] ?? ''}`;
/** Within 15% or 2 orders of Triple Whale (the per ad rule, the same as compare.js within). null when either is unknown. */
export function within(tw, lc, pct = NEED.ad_pct, orders = NEED.ad_orders) {
  if (tw == null || lc == null) return null;
  return Math.abs(Number(lc) - Number(tw)) <= Math.max(orders, pct * Number(tw)) + 1e-9;
}
export const ratio = (lc, tw) => (lc == null || !Number(tw) ? null : Number(lc) / Number(tw));
const n0 = v => Number(v) || 0;
const r2 = v => (v == null ? null : Math.round(v * 100) / 100);
const rows = p => p.then(r => r.results || [], () => []);
const one = p => p.then(r => r || null, () => null);
function addDays(d, n) { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }

/** The gates as stored by the daily run ({ v: 1, pass, at, from, to, checks, days_run, lc_from, pixel_from }), as the
    page reads them: one true / false / null per gate (null = does not apply), the checks with the number behind each,
    and pass. No summary (or not JSON): every gate "not yet". */
export function gatesOf(text) {
  let g = null;
  try { g = text ? JSON.parse(text) : null; } catch { g = null; }
  const checks = (g && typeof g === 'object' && g.checks && typeof g.checks === 'object') ? g.checks : {};
  const out = { days_run: n0(g && g.days_run), pass: gatePasses(text), at: (g && g.at) || null, from: (g && g.from) || null, to: (g && g.to) || null,
    lc_from: (g && g.lc_from) || null, first_run: (g && g.first_run) || null, stale: !!(g && g.stale), checks: {} };
  for (const k of GATES) {
    const c = checks[k] && typeof checks[k] === 'object' ? checks[k] : { state: 'not_yet', ok: false };
    out.checks[k] = c;
    out[k] = c.ok === true ? true : c.ok === null || c.state === 'na' ? null : false;
  }
  return out;
}

const gateText = async (env, act) => (await one(env.DB.prepare(`SELECT value FROM settings WHERE key = ?1`).bind(`lcGate:${act}`).first()))?.value ?? null;

/** Coverage over a window from lc_coverage rows. Nothing stored yet: every number null. */
export function coverageOf(list) {
  if (!list.length) return { web_orders: null, joined: null, pct: null, by_via: null, cross_device: null, zero_event_days: [], days: 0 };
  const web = list.reduce((s, r) => s + n0(r.web_orders), 0), joined = list.reduce((s, r) => s + n0(r.joined), 0);
  return { web_orders: web, joined, pct: web ? joined / web : null,
    by_via: Object.fromEntries(Object.entries(VIAS).map(([v, c]) => [v, list.reduce((s, r) => s + n0(r[c]), 0)])),
    cross_device: list.reduce((s, r) => s + n0(r.cross_device), 0),
    zero_event_days: list.filter(r => r.events != null && n0(r.web_orders) > 0 && n0(r.events) === 0).map(r => r.day), days: list.length };
}

/** GET /api/attr/compare for one brand. -> [status, body]. */
export async function compare(env, acct, { from, to, win = '30', model = 'lastPlatformClick' } = {}) {
  if (!TW_MODELS.includes(model)) return [400, { error: `model must be one of ${TW_MODELS.join(', ')}` }];
  if (!(win in WINS)) return [400, { error: 'win must be 30, 7 or life' }];
  const act = acct.act_id, lc = lcModel(model, win);
  const [first, px, plat, daily, spend, cov, gtext] = await Promise.all([
    one(env.DB.prepare(`SELECT MIN(day) AS d FROM lc_order WHERE act_id = ?1 AND join_via <> 'none'`).bind(act).first()),
    one(env.DB.prepare(`SELECT MIN(day) AS d FROM lc_coverage WHERE act_id = ?1 AND events > 0`).bind(act).first()),
    rows(env.DB.prepare(`SELECT model, ${PLAT_SQL} AS p, SUM(orders) AS o, SUM(revenue) AS rev FROM tw_ad_attr
      WHERE act_id = ?1 AND date BETWEEN ?2 AND ?3 AND model IN (?4, ?5) GROUP BY model, p`).bind(act, from, to, model, lc).all()),
    rows(env.DB.prepare(`SELECT date, model, SUM(orders) AS o FROM tw_ad_attr WHERE act_id = ?1 AND date BETWEEN ?2 AND ?3 AND model IN (?4, ?5)
      GROUP BY date, model`).bind(act, from, to, model, lc).all()),
    rows(env.DB.prepare(`SELECT d.ad_id, SUM(d.spend) AS spend, MAX(x.name) AS name FROM ad_daily d
      JOIN connections c ON c.kind = 'meta' AND c.external_id = d.act_id LEFT JOIN ads x ON x.act_id = d.act_id AND x.ad_id = d.ad_id
      WHERE c.brand_id = ?1 AND d.date BETWEEN ?2 AND ?3 GROUP BY d.ad_id HAVING SUM(d.spend) > 0 ORDER BY spend DESC LIMIT ${TOP_ADS}`).bind(act, from, to).all()),
    rows(env.DB.prepare(`SELECT * FROM lc_coverage WHERE act_id = ?1 AND day BETWEEN ?2 AND ?3 ORDER BY day`).bind(act, from, to).all()),
    gateText(env, act),
  ]);
  const lc_from = first?.d || null;
  const hasLc = !!lc_from && lc_from <= to;
  const hasTw = plat.some(r => r.model === model) || daily.some(r => r.model === model);
  /* per platform */
  const P = {};
  for (const r of plat) {
    const p = P[r.p] || (P[r.p] = { platform: r.p, tw_orders: 0, tw_revenue: 0, lc_orders: 0, lc_revenue: 0 });
    const k = r.model === model ? 'tw' : 'lc';
    p[k + '_orders'] += n0(r.o); p[k + '_revenue'] += n0(r.rev);
  }
  const platforms = Object.values(P).map(p => {
    const tw_orders = hasTw ? r2(p.tw_orders) : null, tw_revenue = hasTw ? r2(p.tw_revenue) : null;
    const lc_orders = hasLc ? r2(p.lc_orders) : null, lc_revenue = hasLc ? r2(p.lc_revenue) : null;
    return { platform: p.platform, tw_orders, tw_revenue, lc_orders, lc_revenue, ratio_orders: ratio(lc_orders, tw_orders), ratio_revenue: ratio(lc_revenue, tw_revenue) };
  }).sort((a, b) => n0(b.tw_orders) - n0(a.tw_orders) || n0(b.lc_orders) - n0(a.lc_orders) || a.platform.localeCompare(b.platform));
  /* top ads by Meta spend */
  let ads = [];
  if (spend.length) {
    const ids = spend.map(r => String(r.ad_id));
    const got = await rows(env.DB.prepare(`SELECT ad_id, model, SUM(orders) AS o FROM tw_ad_attr WHERE act_id = ?1 AND date BETWEEN ?2 AND ?3
      AND model IN (?4, ?5) AND ad_id IN (${ids.map((_, i) => `?${i + 6}`).join(', ')}) GROUP BY ad_id, model`).bind(act, from, to, model, lc, ...ids).all());
    const o = (id, m) => n0(got.find(r => String(r.ad_id) === id && r.model === m)?.o);
    ads = spend.map(r => {
      const id = String(r.ad_id);
      const tw_orders = hasTw ? r2(o(id, model)) : null, lc_orders = hasLc ? r2(o(id, lc)) : null;
      return { ad_id: id, name: r.name || id, platform: 'meta', spend: r2(n0(r.spend)), tw_orders, lc_orders,
        diff: tw_orders == null || lc_orders == null ? null : r2(lc_orders - tw_orders), within: within(tw_orders, lc_orders) };
    });
  }
  /* per day, every day of the window */
  const days = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const sum = m => daily.filter(r => r.date === d && r.model === m).reduce((s, r) => s + n0(r.o), 0);
    days.push({ day: d, tw_orders: hasTw ? r2(sum(model)) : null, lc_orders: hasLc && d >= lc_from ? r2(sum(lc)) : null });
  }
  const total = k => (platforms.some(p => p[k] != null) ? r2(platforms.reduce((s, p) => s + n0(p[k]), 0)) : null);
  return [200, { act, from, to, model, win: String(win), tw_model: model, lc_model: lc, lc_from, pixel_from: px?.d || null, tw_window: 'lifetime',
    totals: { tw_orders: total('tw_orders'), lc_orders: total('lc_orders'), tw_revenue: total('tw_revenue'), lc_revenue: total('lc_revenue'),
      ratio_orders: ratio(total('lc_orders'), total('tw_orders')) },
    platforms, ads, coverage: coverageOf(cov), days, gates: gatesOf(gtext) }];
}

/** GET /api/attr/compare-all: one line per brand, last platform click at 30 days against Triple Whale. */
export async function compareAll(env, accounts, { from, to } = {}) {
  const acts = [...new Set(accounts.map(a => a.act_id).filter(Boolean))];
  if (!acts.length) return { act: 'all', from, to, model: 'lastPlatformClick', lc_model: 'lc:lastPlatformClick', brands: [] };
  const IN = acts.map((_, i) => `?${i + 3}`).join(', ');
  const [sums, cov, gates, firsts] = await Promise.all([
    rows(env.DB.prepare(`SELECT act_id, model, SUM(orders) AS o FROM tw_ad_attr WHERE act_id IN (${IN}) AND date BETWEEN ?1 AND ?2
      AND model IN ('lastPlatformClick', 'lc:lastPlatformClick') GROUP BY act_id, model`).bind(from, to, ...acts).all()),
    rows(env.DB.prepare(`SELECT * FROM lc_coverage WHERE act_id IN (${IN}) AND day BETWEEN ?1 AND ?2`).bind(from, to, ...acts).all()),
    rows(env.DB.prepare(`SELECT key, value FROM settings WHERE key IN (${IN})`).bind(from, to, ...acts.map(a => `lcGate:${a}`)).all()),
    /* one index seek per brand on lc_order (act_id, day): a grouped MIN would walk every order of every brand */
    rows(env.DB.prepare(`SELECT b.id AS act_id, (SELECT MIN(l.day) FROM lc_order l WHERE l.act_id = b.id AND l.join_via <> 'none') AS d FROM brands b WHERE b.id IN (${IN})`).bind(from, to, ...acts).all()),
  ]);
  const name = Object.fromEntries(accounts.map(a => [a.act_id, a.name || a.act_id]));
  const brands = acts.map(act => {
    const g = gatesOf(gates.find(r => r.key === `lcGate:${act}`)?.value);
    const s = m => sums.filter(r => r.act_id === act && r.model === m);
    const lc_from = firsts.find(r => r.act_id === act)?.d || null;
    const hasLc = !!lc_from && lc_from <= to;
    const tw_orders = s('lastPlatformClick').length ? r2(n0(s('lastPlatformClick')[0].o)) : null;
    const lc_orders = hasLc ? r2(n0(s('lc:lastPlatformClick')[0]?.o)) : null;
    const c = coverageOf(cov.filter(r => r.act_id === act));
    return { act_id: act, name: name[act], tw_orders, lc_orders, ratio_orders: ratio(lc_orders, tw_orders),
      web_orders: c.web_orders, joined: c.joined, coverage_pct: c.pct, zero_event_days: c.zero_event_days.length,
      lc_from, gates: g };
  }).sort((a, b) => Number(b.gates.pass) - Number(a.gates.pass) || n0(b.tw_orders) - n0(a.tw_orders) || String(a.name).localeCompare(String(b.name)));
  return { act: 'all', from, to, model: 'lastPlatformClick', lc_model: 'lc:lastPlatformClick', tw_window: 'lifetime', brands };
}
