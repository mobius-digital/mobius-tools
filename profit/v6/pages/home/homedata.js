/* Home's own reads and the pure sums behind them. LOCAL HELPER: these belong in metrics.js (the one place a number
   is worked out) and are listed for the foundation to move there: dayHours (any day by the hour, running MER),
   sameHours, sourceRows (the remainder row so sources add up to store sales), monthPace, upcoming.
   Every read goes through reads.js load (GET only, shared cache with metrics.js: the same paths). Nothing here
   touches the DOM, so tests/home.mjs runs the pure parts in node. */

import { load, enc, num, okNum } from '../../reads.js';
import { isSample } from '../../data.js';
import { src } from '../../sources.js';
import { localDate, addDays, daysBetween } from '../../window.js';
import * as M from '../../metrics.js';
import { bucketize, bucketRatio, bucketLabel } from '../../kit/grain.js';
/* Moved into metrics.js (the one place a number is worked out); re-exported so the page and tests keep their imports. */
export { hoursArray, runningMer, sameHours, sourceRows, monthPace, connected, dayHours, liveSource, rebaseMer, lastPoint, cumulative, compareDay, sameHoursChange, adsDecision, paceScale, goalStatus, foldChanges } from '../../metrics.js';
import { hoursArray, runningMer, sameHours, sourceRows, monthPace, connected, dayHours, liveSource, rebaseMer, lastPoint, cumulative, compareDay, sameHoursChange, adsDecision, paceScale, goalStatus, foldChanges } from '../../metrics.js';

const r2 = n => (n == null ? null : Math.round(n * 100) / 100);
const sum = a => a.reduce((t, v) => t + (+v || 0), 0);

/* ======================= pure ======================= */

/** What is coming up in the next `days` days: the sale's phases and the scheduled changes. Client safe: names and
    times only, never task ids. -> [{ date, at, title, sub, kind }] sorted. */
export function upcoming({ phases = [], scheduled = [], sale = null, today, days = 14, tz }) {
  if (!today) return [];
  const end = addDays(today, days);
  const out = [];
  const inRange = d => d && d > today && d <= end;
  for (const p of phases || []) {
    if (!p || !p.start) continue;
    if (inRange(p.start)) out.push({ date: p.start, at: null, title: (p.name || 'Sale phase') + ' starts', sub: p.end && p.end !== p.start ? 'Runs to ' + monthDay(p.end) : null, kind: 'sale' });
    if (p.end && inRange(p.end) && p.end !== p.start) out.push({ date: p.end, at: null, title: (p.name || 'Sale phase') + ' ends', sub: null, kind: 'sale' });
  }
  if (sale && sale.end && inRange(sale.end) && !out.some(x => x.date === sale.end && x.kind === 'sale')) out.push({ date: sale.end, at: null, title: 'Sale ends', sub: null, kind: 'sale' });
  for (const s of scheduled || []) {
    if (!s || !s.at || !s.what) continue;
    const t = Date.parse(s.at); if (!isFinite(t)) continue;
    const d = localDate(tz, t);
    if (d >= today && d <= end) out.push({ date: d, at: new Date(t).toISOString(), title: s.what, sub: null, kind: 'scheduled' });
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.at || '') < (b.at || '') ? -1 : 1)).slice(0, 8);
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthDay = d => (d ? MON[+d.slice(5, 7) - 1] + ' ' + (+d.slice(8, 10)) : '');
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const weekday = d => DOW[new Date(d + 'T12:00:00Z').getUTCDay()];
export const longWeekday = d => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(d + 'T12:00:00Z').getUTCDay()];

/** The platform a change row is about, for its logo. */
export function changePlatform(row) {
  const t = String((row && (row.category || '')) + ' ' + (row && row.summary || '') + ' ' + (row && row.objectType || '')).toLowerCase();
  if (/google/.test(t)) return 'google';
  if (/tiktok/.test(t)) return 'tiktok';
  if (/klaviyo|email|sms/.test(t)) return 'klaviyo';
  return 'meta';
}

/** A tile's small chart at the page grain (week or month): a sum metric's buckets are sums of its days; a rate's
    (MER, ROAS, AOV, CAC, CPA) are its parts' sums divided (bucketRatio), never a mean of daily ratios. The compare
    period is bucketed the same way on its own dates. -> { series: [{ date, value, tip }], ghost: [values] | null },
    or null when a rate carries no parts by day (the tile then stays by day). */
export function tileBuckets(m, grain, win, cw) {
  if (!m || !win || (grain !== 'week' && grain !== 'month')) return null;
  const rate = m.format === 'ratio' || m.format === 'money_precise' || m.format === 'pct';
  const o = { from: win.from, to: win.to }, oc = cw ? { from: cw.from, to: cw.to } : null;
  let cur, then = null;
  if (rate) {
    const P = m.parts;
    if (!P || !P.num || !P.den) return null;
    cur = bucketRatio(P.num, P.den, grain, o);
    if (oc && P.numC && P.denC) then = bucketRatio(P.numC, P.denC, grain, oc);
  } else {
    if (!m.series) return null;
    cur = bucketize(m.series, grain, o);
    if (oc && m.compareSeries && m.compareSeries.length) then = bucketize(m.compareSeries, grain, oc);
  }
  const series = cur.map(b => ({ date: b.key, value: b.value, tip: bucketLabel(b, grain) + (b.full === false ? ` (${b.days} days)` : '') }));
  const ghost = then && then.length ? series.map((_, i) => (then[i] ? then[i].value : null)) : null;
  return { series, ghost };
}

/* ======================= reads ======================= */

/** Credited sales by source on the picked model: the hub's all-platform answer (the same read metrics.js uses). */
export async function creditBySource(brand, win, send) {
  const r = await load(`/api/hub/paid?platform=all&act=${enc(brand.id)}&from=${win.from}&to=${win.to}&cmp=prev&model=${send}`, 'profit', { maxAge: win.partial ? 60e3 : 5 * 60e3 });
  const row = r.data && Array.isArray(r.data.brands) ? r.data.brands.find(x => !x.act_id || x.act_id === brand.id) : null;
  if (!row) return { rows: [], asOf: null, state: r.error ? 'error' : 'pending', stateNote: r.error ? String(r.error.message || r.error) : null, pending: false };
  return { rows: (row.rows || []).map(x => ({ id: x.id, label: x.label, revenue: num(x.revenue), nc: num(x.nc), platformRevenue: num(x.platform_revenue) })),
    asOf: r.asOf ? new Date(r.asOf).toISOString() : null, state: 'ok', pending: !!(row.paid && row.paid.attr_pending), label: r.data.model_label || null };
}

/** The sale plan read (phases, scheduled changes) for Coming up. */
export async function seasonOf(brand) {
  const r = await load('/api/season/war?act=' + enc(brand.id), 'profit', { maxAge: 5 * 60e3 });
  const d = r.data && !r.data.empty ? r.data : null;
  return { phases: (d && d.phases) || [], scheduled: (d && d.scheduled) || [], sale: (d && d.sale) || null, asOf: r.asOf ? new Date(r.asOf).toISOString() : null,
    state: d ? 'ok' : r.error ? 'error' : 'none' };
}

export { daysBetween };

/** Did the creative read answer? metrics.ads() hands back [] on a failed read; Home must say "could not load"
    instead of "no ad spent". Same path as metrics.js ads(), so the answer comes from the shared cache. */
export async function creativeRead(brand, win, send) {
  const r = await load(`/api/hub/creative?act=${enc(brand.id)}&from=${win.from}&to=${win.to}&model=${send}`, 'profit', { maxAge: win.partial ? 60e3 : 5 * 60e3 });
  return { ok: !!r.data, error: r.error ? String(r.error.message || r.error) : null };
}

/** The connected ad platforms whose own spend read failed in this window (names). metrics.adSpend leaves a failed
    platform out of the total and, on a window that holds today, its note is replaced by "Today so far", so Home asks
    each platform read itself (the same cached reads). A total missing a platform is not a number to print. */
export async function spendFailures(brand, win) {
  const NAME = { meta: 'Meta', google: 'Google', tiktok: 'TikTok' };
  const on = p => !Array.isArray(brand.connections) || brand.connections.includes(p);
  const list = Object.keys(NAME).filter(on);
  const got = await Promise.all(list.map(p => M.platformSpend(brand, p, win, { compare: 'none', breakdown: false, series: false })));
  return list.filter((p, i) => got[i].state === 'error').map(p => NAME[p]);
}

/** An error message fit for the screen: a cut short or raw answer reads as one plain line. */
export function cleanError(msg) {
  const s = String(msg || '').trim();
  if (!s) return 'The read did not answer.';
  /* a busy or tired backend reads as plain words, never its own error text (d1_error, 502, rate limits) */
  if (/d1_error|overloaded|too many resources|rate.?limit|\b(429|502|503|504)\b|bad gateway|gateway time|service unavailable/i.test(s)) return 'Busy right now. Try again in a moment.';
  if (/^[{[]/.test(s) || s.length > 160) return 'The answer was too big to read here.';
  return s;
}

/* ======================= more pure parts (round 5) ======================= */

/** A source as one plain line. A note that names a different source than the name (Shopify with "today is Triple
    Whale live") is never joined to it: the name stands alone. */
export function sourceText(s) {
  if (!s) return '';
  const note = s.note ? String(s.note) : '';
  const name = String(s.name || '');
  const other = (/triple whale/i.test(note) && !/triple whale/i.test(name)) || (/shopify/i.test(note) && !/shopify/i.test(name) && s.id !== 'triple_whale');
  if (!note || other || / live$/i.test(name)) return name;
  if (/^shopify not synced/i.test(note)) return name + ' (Shopify still syncing some days)';
  /* a note that starts with a name keeps its capital (Shopify, Meta), any other word is lower case after the comma */
  const proper = /^(Shopify|Triple Whale|Meta|Google|Amazon|TikTok|Klaviyo)\b/.test(note);
  return name + ', ' + (proper ? note : note.charAt(0).toLowerCase() + note.slice(1));
}


/* ======================= tile trends (Cole 11-29, like Triple Whale) ======================= */

/** The metrics with an hourly read: the live and stored day carry store sales and ad spend by hour, so these two
    and their ratio (Store MER) trend by the hour on a one day range. Every other metric has no hourly read. */
export const HOURLY_KEYS = ['store_sales', 'ad_spend', 'store_mer'];
const HOUR_NAME = n => (n === 0 ? '12 AM' : n < 12 ? n + ' AM' : n === 12 ? '12 PM' : (n - 12) + ' PM');

/** What a tile's trend line is: 'hour' (one day, a metric read by the hour), 'last7' (one day, no hourly read: the
    last 7 days by day, said in the caption), 'grain' (a week or month page grain: buckets), 'day' (by day). */
export function trendKind({ key, oneDay, grain }) {
  if (oneDay) return HOURLY_KEYS.includes(key) ? 'hour' : 'last7';
  return grain === 'week' || grain === 'month' ? 'grain' : 'day';
}

/** A tile's trend by the hour for one day. pair = { d, c, through, kind } (dayHours of the day and of its compare
    day; through = the hours to compare, d.now on today, 24 on a closed day). Sums run as a running total by the
    end of each hour, Store MER as the running MER (rebased onto the day's store MER when `value` is given). The
    compare day is dashed over the SAME hours (cut at the current hour on today).
    -> { series: [{ date, value, tip }], ghost: [values] | null, change, caption } or null */
export function hourTrend(key, pair, { value = null, isToday = false, dayLabel = '', cmpLabel = '' } = {}) {
  if (!pair || !pair.d || !HOURLY_KEYS.includes(key)) return null;
  const { d, c } = pair;
  const through = pair.through != null ? pair.through : isToday && d.now != null ? d.now : 24;
  const upto = isToday && d.now != null ? d.now + 1 : 24;
  let cur, then, change = null;
  if (key === 'store_mer') {
    cur = d.mer ? (value != null ? rebaseMer(d.mer, value).mer : d.mer) : null;
    then = c && c.mer ? c.mer : null;
    change = c && c.sales ? sameHoursChange({ now: d.sales, then: c.sales, den: d.spend, denThen: c.spend, through }) : null;
  } else {
    const f = key === 'store_sales' ? 'sales' : 'spend';
    cur = cumulative(d[f]);
    then = c && c[f] ? cumulative(c[f]) : null;
    change = c && c[f] ? sameHoursChange({ now: d[f], then: c[f], through }) : null;
  }
  if (!Array.isArray(cur)) return null;
  const series = cur.slice(0, upto).map((v, i) => (v == null ? null : { date: HOUR_NAME(i), value: v, tip: HOUR_NAME(i) + (isToday && i === d.now ? ' so far' : '') })).filter(Boolean);
  if (series.length < 2) return null;
  /* the compare day over the same hours only: today cuts it at the hour in progress */
  const ghost = then ? then.slice(0, upto).map(v => (v == null ? null : v)) : null;
  const what = key === 'store_mer' ? 'running MER' : 'running total';
  const caption = 'By hour, ' + (isToday ? 'today' : dayLabel || 'this day') + ', ' + what + (ghost && cmpLabel ? ' · dashed: ' + cmpLabel : '');
  return { series, ghost: ghost && ghost.some(v => v != null) ? ghost : null, change, caption };
}

/** The caption a one day tile with no hourly read carries (it falls back to the last 7 days by day). */
export const LAST7_CAPTION = 'Last 7 days, by day';
