/* The one spend rule. Two screens showed two ad spends for one brand week (Home's total was the tracker's blended
   figure, the rows under it were each platform's own, and nothing filled the gap), so every route now builds its
   spend here. It is pure (no database, no env; the only import is the shared clock): the engine and the old profit
   worker import the same file, and each side only loads the rows.

   One day: rows, and a total DEFINED as the sum of the rows.
     meta       the Locus Meta sync at account level (daily_insights), every campaign, leads and giveaways included.
                A day with no sync row, or a sync well under the tracker's own Meta figure (not caught up), falls back to
                the tracker's own Meta figure and is marked partial.
     google     the tracker's Google measure. tiktok, pinterest, amazon: the first of their measures with a value.
     other      every other channel the tracker's blended figure holds: blended minus the tracker's own figure for
                every platform in IN_BLENDED, never under 0. A day the tracker has no Meta figure takes the Meta row
                off instead, so Meta is never counted twice.
     extra      extra costs marked "counts as ad spend" (the expenses list), spread over the day.
   A day counts when the store has a sales figure for it (the same days the money model has a row for).
   The setting spendSource = 'tracker' reads Meta from the tracker first, which gives back the old total (the
   tracker's blended figure plus extra costs) with the same rows, so both screens still agree either way and going
   back needs no deploy. */
// from engine metrics/money.js (dayEconomics spend line), metrics/expenses.js (dayValue, spread), ads/allchannels.js
// (range, rowsOf), profit/worker/src/worker.js (dayEconomics), hub.js (channelRows)
import { addDays } from '../platform/time.js';

/** The tracker measures each platform's spend is read from, first one with a value wins (per day). */
export const SPEND_IDS = {
  meta: ['fb_ads_spend'],
  google: ['ga_adCost'],
  tiktok: ['tiktok_spend', 'tiktokAdsSpend', 'tiktokSpend', 'tk_adCost'],
  pinterest: ['pinterestSpend', 'pinterestAdsSpend', 'pi_adCost'],
  amazon: ['amazonAds'],
};
/** The platforms the tracker's blended figure already holds. One list: what is not here would be counted twice. */
export const IN_BLENDED = ['meta', 'google', 'tiktok', 'pinterest', 'amazon'];
export const BLENDED_ID = 'blendedAds';
/** A Meta sync under 90% of the tracker's own Meta figure, on a day the tracker shows over $25 of Meta, has not caught
 *  up: the tracker's figure is used and the day is partial. Same lines the old account-health check used (worker.js
 *  META_WITNESS_FLOOR and META_WITNESS_TOL): under $25 the two clocks cut a day differently enough to differ by half. */
export const META_SYNC_FLOOR = 25, META_SYNC_TOL = 0.9;
/** The store sales measures: a day counts only when one has a value. Same list as the money model. */
export const SALES_IDS = ['netSales', 'totalSales'];
/** Every tracker measure the rule reads (loaders add these to their metric lists). */
export const SPEND_METRICS = [...new Set([...Object.values(SPEND_IDS).flat(), BLENDED_ID])];
export const SPEND_SOURCES = ['platform', 'tracker'];
export const SPEND_SOURCE_DEFAULT = 'platform';
export const sourceOf = v => (SPEND_SOURCES.includes(String(v || '').trim()) ? String(v).trim() : SPEND_SOURCE_DEFAULT);

export const ROWS = [
  { id: 'meta', label: 'Meta' }, { id: 'google', label: 'Google' }, { id: 'tiktok', label: 'TikTok' },
  { id: 'pinterest', label: 'Pinterest' }, { id: 'amazon', label: 'Amazon ads' },
  { id: 'other', label: 'Other tracked channels' }, { id: 'extra', label: 'Extra ad costs (added by hand)' },
];
const LABEL = Object.fromEntries(ROWS.map(r => [r.id, r.label]));

const num = v => (v == null || v === '' || !Number.isFinite(+v) ? null : +v);
const first = (piv, ids, d) => { for (const id of ids) { const v = num(piv && piv[id] && piv[id][d]); if (v != null) return v; } return null; };
const add = (a, b) => (a == null ? b : b == null ? a : a + b);
const r2 = x => (x == null ? null : Math.round(x * 100) / 100);

/** The tracker's side of one day: each platform's own figure and the blended one. */
export function trackerParts(piv, d) {
  const out = { tracker_blended: num(piv && piv[BLENDED_ID] && piv[BLENDED_ID][d]) };
  for (const [id, ids] of Object.entries(SPEND_IDS)) out[id === 'meta' ? 'meta_tracker' : id] = first(piv, ids, d);
  return out;
}

/** One day: { rows: [{ id, label, spend, source }], total, tracker_blended, gap, state }.
 *  parts = { meta_sync, meta_tracker, google, tiktok, pinterest, amazon, tracker_blended, extras }. */
export function spendDay(parts, { source = SPEND_SOURCE_DEFAULT } = {}) {
  const p = parts || {}, src = sourceOf(source);
  const sync = num(p.meta_sync), tw = num(p.meta_tracker);
  let state = 'ok', metaFrom = 'Meta sync';
  /* A Meta sync well under the tracker's own Meta figure is a sync that has not caught up (a stale or half-run day),
     not a cheaper day: the tracker's figure is used and the day is marked partial. */
  const behind = sync != null && tw != null && tw > META_SYNC_FLOOR && sync < tw * META_SYNC_TOL;
  let meta = src === 'tracker' ? (tw ?? sync) : behind ? tw : (sync ?? tw);
  if (src === 'tracker') metaFrom = tw != null ? 'Triple Whale' : 'Meta sync';
  else if (behind) { state = 'partial'; metaFrom = 'Triple Whale (the Meta sync is behind for the day)'; }
  /* A tracker Meta figure of 0 with no sync is a brand that spent nothing on Meta, not a missing day. */
  else if (sync == null && tw != null && tw > 0) { state = 'partial'; metaFrom = 'Triple Whale (no Meta sync for the day)'; }
  const blended = num(p.tracker_blended);
  let inTracker = null;
  for (const id of IN_BLENDED) inTracker = add(inTracker, id === 'meta' ? (tw ?? sync) : num(p[id]));
  /* 'tracker' gives back the old total exactly (blended plus extra costs): its "other" row may go under 0 on a day the
     tracker's platform figures add up to more than its own blended figure. */
  const other = blended == null ? null : src === 'tracker' ? blended - (inTracker ?? 0) : Math.max(0, blended - (inTracker ?? 0));
  const rows = [
    { id: 'meta', spend: meta, source: meta == null ? null : metaFrom },
    ...['google', 'tiktok', 'pinterest', 'amazon'].map(id => ({ id, spend: num(p[id]), source: num(p[id]) == null ? null : 'Triple Whale' })),
    { id: 'other', spend: other, source: other == null ? null : 'Triple Whale blended, minus the platforms above' },
    { id: 'extra', spend: num(p.extras), source: num(p.extras) == null ? null : 'Expenses marked as ad spend' },
  ].map(r => ({ id: r.id, label: LABEL[r.id], spend: r.spend, source: r.source }));
  const total = rows.reduce((t, r) => add(t, r.spend), null);
  const old = blended != null ? add(blended, num(p.extras)) : null;
  return { rows, total, tracker_blended: blended, gap: total != null && old != null ? r2(total - old) : null, state, source: src };
}

/** One day straight from a tracker pivot ({ metric: { date: value } }) and that day's Meta sync figure, for the readers
 *  that only need the day (briefs, alerts, goal suggestions). Only blendedAds and the tracker's Meta figure are needed
 *  for the total: a platform measure not loaded lands in the "other" row, so the total is the same. */
export function daySpend(piv, d, metaSync, { source, extras } = {}) {
  return spendDay({ ...trackerParts(piv, d), meta_sync: metaSync, extras }, { source });
}

/** The same rows summed over many days (the days that count). total is the sum of the rows. */
export function spendWindow(days) {
  const sums = Object.fromEntries(ROWS.map(r => [r.id, null])), from = {};
  let blended = null, partial = 0, n = 0, source = SPEND_SOURCE_DEFAULT;
  for (const d of days || []) {
    if (!d) continue;
    n++; source = d.source || source;
    for (const r of d.rows) { sums[r.id] = add(sums[r.id], r.spend); if (r.source && !from[r.id]) from[r.id] = r.source; }
    blended = add(blended, d.tracker_blended);
    if (d.state === 'partial') partial++;
  }
  const rows = ROWS.map(r => ({ id: r.id, label: r.label, spend: sums[r.id], source: from[r.id] || null }));
  const total = rows.reduce((t, r) => add(t, r.spend), null);
  const old = blended != null ? add(blended, sums.extra) : null;
  return { rows, total, tracker_blended: blended, gap: total != null && old != null ? r2(total - old) : null,
    state: n === 0 ? 'none' : partial ? 'partial' : 'ok', partial_days: partial, days: n, source };
}

/** What the screens and the compare page watch beside a total: the tracker's own blended figure, the gap to the total,
 *  how many days fell back to the tracker's Meta figure, and the switch. */
export function spendCheck(win) {
  const w = win || {};
  return { tracker_blended: w.tracker_blended ?? null, gap: w.gap ?? null, state: w.state || 'none', partial_days: w.partial_days || 0,
    source: w.source || SPEND_SOURCE_DEFAULT };
}

/* ---------- extra costs (the expenses list): one cost's amount on one day, spread over a window ---------- */
const YMD = /^\d{4}-\d{2}-\d{2}$/;
const DAY = 86400000;
const utc = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
const dim = ym => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate();
const pad = n => String(n).padStart(2, '0');
/* Days in the calendar year and the calendar quarter that hold `d`, and the days from a to b counting both ends. */
const diy = d => { const y = +d.slice(0, 4); return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 366 : 365; };
const diq = d => {
  const y = d.slice(0, 4), q = Math.floor((+d.slice(5, 7) - 1) / 3) * 3;
  return dim(`${y}-${pad(q + 1)}`) + dim(`${y}-${pad(q + 2)}`) + dim(`${y}-${pad(q + 3)}`);
};
const span = (a, b) => Math.round((utc(b) - utc(a)) / DAY) + 1;

/** One cost's amount on one day. `row` is that day's numbers (sales, spend, orders) or undefined. */
export function dayValue(e, d, row) {
  const a = +e.amount || 0;
  if (e.kind === 'monthly') return a / dim(d.slice(0, 7));
  if (e.kind === 'once') return d === e.start_date ? a : 0;
  if (e.kind === 'daily') return a;
  if (e.kind === 'weekly') return a / 7;
  if (e.kind === 'quarterly') return a / diq(d);
  if (e.kind === 'yearly') return a / diy(d);
  if (e.kind === 'custom') return YMD.test(e.end_date || '') && e.end_date >= e.start_date ? a / span(e.start_date, e.end_date) : 0;
  if (!row) return 0;
  if (e.kind === 'pct_revenue') return Math.max(0, +row.sales || 0) * a / 100;
  if (e.kind === 'pct_spend') return Math.max(0, +(row.base_spend ?? row.spend) || 0) * a / 100;
  if (e.kind === 'per_order') return Math.max(0, +row.orders || 0) * a;
  return 0;
}

/** Spread a brand's extra costs over [from, to].
 *  Returns { total, ad_total, items, ad_items, byDate, adByDate }. items: [{ id, name, category, kind, rate, amount }] */
export function spread(list, from, to, rows) {
  const out = { total: 0, ad_total: 0, items: [], ad_items: [], byDate: {}, adByDate: {} };
  if (!from || !to || from > to) return out;
  const R = {};
  for (const r of rows || []) if (r && r.date) R[r.date] = r;
  for (const e of list || []) {
    if (!e || !YMD.test(e.start_date || '')) continue;
    if (e.kind === 'once' && e.start_date > to) continue;   // a one time cost dated after the window has not happened yet
    const lo = e.start_date > from ? e.start_date : from;
    const end = e.kind === 'once' ? e.start_date : e.end_date && e.end_date < to ? e.end_date : to;
    const ad = !!+e.is_ad_spend, by = ad ? out.adByDate : out.byDate;
    let amt = 0;
    for (let d = lo; d <= end; d = addDays(d, 1)) {
      const v = dayValue(e, d, R[d]);
      if (v) { amt += v; by[d] = (by[d] || 0) + v; }
    }
    if (!(amt > 0)) continue;
    const it = { id: e.id ?? null, name: e.name, category: e.category || 'other', kind: e.kind, rate: +e.amount || 0, amount: r2(amt) };
    if (ad) { out.ad_items.push(it); out.ad_total += amt; } else { out.items.push(it); out.total += amt; }
  }
  out.items.sort((a, b) => b.amount - a.amount);
  out.ad_items.sort((a, b) => b.amount - a.amount);
  out.total = r2(out.total);
  out.ad_total = r2(out.ad_total);
  return out;
}

/* ---------- many days from loaded rows ---------- */
/** The store's sales figure of one day (sales minus tax), or null when the store has none: the day does not count. */
export function storeSalesOf(piv, d) {
  const s = first(piv, SALES_IDS, d);
  return s == null ? null : s - (num(piv && piv.totalNetTaxes && piv.totalNetTaxes[d]) ?? 0);
}

/** Every day of [from, to] that counts, from loaded rows: { byDate: { date: spendDay }, window: spendWindow }.
 *  piv = tracker rows { metric: { date: value } }, metaByDate = { date: spend } (the Meta sync), expenses = the
 *  brand's expense list. Extra costs are spread over the counted days, as the money model does. */
export function spendDays({ piv, metaByDate, expenses, from, to, source }) {
  const base = {}, counted = [];
  for (let d = from; d && to && d <= to; d = addDays(d, 1)) {
    const sales = storeSalesOf(piv, d);
    if (sales == null) continue;
    const m = metaByDate ? metaByDate[d] : null;
    base[d] = spendDay({ ...trackerParts(piv, d), meta_sync: m && typeof m === 'object' ? m.spend : m }, { source });
    counted.push({ date: d, sales, spend: base[d].total, orders: num(piv && piv.totalOrders && piv.totalOrders[d]) });
  }
  const ad = (expenses || []).some(e => +e.is_ad_spend) ? spread(expenses, from, to, counted).adByDate : {};
  const byDate = {};
  for (const r of counted) {
    const x = ad[r.date];
    if (!x) { byDate[r.date] = base[r.date]; continue; }
    const m = metaByDate ? metaByDate[r.date] : null;
    byDate[r.date] = spendDay({ ...trackerParts(piv, r.date), meta_sync: m && typeof m === 'object' ? m.spend : m, extras: x }, { source });
  }
  return { byDate, window: spendWindow(Object.values(byDate)) };
}

/** The spend rows of [from, to] out of days already worked out (spendDays().byDate). */
export function windowOfDays(byDate, from, to) {
  return spendWindow(Object.keys(byDate || {}).filter(d => d >= from && d <= to).sort().map(d => byDate[d]));
}
