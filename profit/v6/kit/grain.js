/* Chart grain follows the date range (Cole, batch 1 review, fix 4). Pure: no DOM, no network.
     1 day (Today, Yesterday, any single day)      by hour   (bars and the MER line on a desktop, bars on a phone)
     2 to 31 days (7, 14, 30, MTD, last month)     by day
     32 to 120 days (60, 90)                       by day, Day/Week toggle, Week is the default from 90 days
     121 days and up (YTD, 365, last year)         by week, Week/Month toggle, Month is the default over 300 days
   The compare line is the same-length earlier period at the same grain. The hero's left panel steps by the grain's
   unit (day arrows become week arrows at week grain).
     grainFor(range, pick)      -> { days, grain, toggle, default, label }
     compareRange(range)        -> { from, to } the same number of days just before
     stepUnit(grain)            -> 'day' | 'week' | 'month'
     stepPoint(date, dir, grain, { weekStart })   -> the date one unit before (-1) or after (+1), at the bucket start
     bucketStart(date, grain, { weekStart })      -> the first day of the bucket that holds date
     bucketize(points, grain, { weekStart, from, to })   -> [{ key, from, to, days, full, value }] sums per bucket
     bucketRatio(num, den, grain, opts)           -> the same buckets, value = sum(num) / sum(den) (never a mean of ratios)
     bucketLabel(bucket, grain)                   -> 'Nov 21' | 'Week of Nov 16' | 'November' | '2 PM'
     grainLabel(grain)                            -> 'by hour' | 'by day' | 'by week' | 'by month'
   range: { from, to } (ISO dates, inclusive) or a day count. weekStart: 0 Sunday, 1 Monday (default). */

const d0 = s => new Date(s + 'T00:00:00Z');
const ymd = d => d.toISOString().slice(0, 10);
const plus = (s, n) => { const d = d0(s); d.setUTCDate(d.getUTCDate() + n); return ymd(d); };
const spanDays = (a, b) => Math.round((d0(b) - d0(a)) / 864e5) + 1;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const GRAINS = ['hour', 'day', 'week', 'month'];
export const GRAIN_NAME = { hour: 'Hour', day: 'Day', week: 'Week', month: 'Month' };
/** 'by hour', 'by day', 'by week', 'by month': the chart subtitle word. */
export const grainLabel = g => 'by ' + (GRAIN_NAME[g] || 'Day').toLowerCase();

/** The number of days in a range ({ from, to } inclusive, or a count). */
export function rangeDays(range) {
  if (typeof range === 'number') return Math.max(1, Math.round(range));
  if (range && range.from && range.to) return Math.max(1, spanDays(range.from, range.to));
  if (range && range.days) return Math.max(1, +range.days);
  return 1;
}

/** grainFor(range, pick): the grain for a range. pick (a grain the person chose on the toggle) wins only when the
    toggle offers it. -> { days, grain, toggle: null | [a, b], default, label } */
export function grainFor(range, pick) {
  const days = rangeDays(range);
  let toggle = null, dflt;
  if (days <= 1) dflt = 'hour';
  else if (days <= 31) dflt = 'day';
  else if (days <= 120) { toggle = ['day', 'week']; dflt = days >= 90 ? 'week' : 'day'; }
  else { toggle = ['week', 'month']; dflt = days > 300 ? 'month' : 'week'; }
  const grain = toggle && toggle.includes(pick) ? pick : dflt;
  return { days, grain, toggle, default: dflt, label: grainLabel(grain) };
}

/** The same-length earlier period: Nov 21 to 27 -> Nov 14 to 20; one day -> the day before. */
export function compareRange(range) {
  const n = rangeDays(range);
  return { from: plus(range.from, -n), to: plus(range.from, -1) };
}

/** The step of the hero panel's arrows at a grain. */
export const stepUnit = g => (g === 'week' ? 'week' : g === 'month' ? 'month' : 'day');

/** The first day of the bucket holding date. */
export function bucketStart(date, grain, { weekStart = 1 } = {}) {
  if (grain === 'week') { const dow = d0(date).getUTCDay(); return plus(date, -((dow - weekStart + 7) % 7)); }
  if (grain === 'month') return date.slice(0, 8) + '01';
  return date;
}
const bucketEnd = (start, grain) => {
  if (grain === 'week') return plus(start, 6);
  if (grain === 'month') { const d = d0(start); return ymd(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0))); }
  return start;
};

/** One unit before (dir -1) or after (+1) the bucket holding date, returned as that bucket's first day. */
export function stepPoint(date, dir, grain, o = {}) {
  const u = stepUnit(grain), s = bucketStart(date, u === 'day' ? 'day' : u, o);
  if (u === 'day') return plus(s, dir);
  if (u === 'week') return plus(s, 7 * dir);
  const d = d0(s); return ymd(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + dir, 1)));
}

/** bucketize(points, grain, { weekStart, from, to }): sums per bucket. points: [{ date, value }] (or { label }).
    A bucket cut by the range edge says so (full false, days = the days inside). Missing values stay out of the sum;
    a bucket with no value at all is null, never 0. Hour grain returns the points as they are. */
export function bucketize(points, grain, o = {}) {
  const P = (points || []).map(p => ({ date: p.date || p.label, value: p.value }));
  if (grain === 'hour' || grain === 'day') return P.map(p => ({ key: p.date, from: p.date, to: p.date, days: 1, full: true, value: p.value == null ? null : +p.value }));
  const out = new Map();
  for (const p of P) {
    if (!p.date) continue;
    const k = bucketStart(p.date, grain, o);
    if (!out.has(k)) out.set(k, { key: k, from: k, to: bucketEnd(k, grain), days: 0, value: null });
    const b = out.get(k); b.days++;
    if (p.value != null && isFinite(+p.value)) b.value = (b.value || 0) + +p.value;
  }
  const lo = o.from || (P[0] && P[0].date), hi = o.to || (P.length && P[P.length - 1].date);
  return [...out.values()].sort((a, b) => (a.key < b.key ? -1 : 1)).map(b => {
    const from = lo && b.from < lo ? lo : b.from, to = hi && b.to > hi ? hi : b.to;
    return { ...b, from, to, full: from === b.from && to === b.to, days: spanDays(from, to) };
  });
}

/** bucketRatio(num, den, grain, o): a ratio per bucket from its parts (MER = sales / spend per week, never the mean of
    seven daily MERs). Each bucket also carries num and den. */
export function bucketRatio(num, den, grain, o = {}) {
  const N = bucketize(num, grain, o), D = new Map(bucketize(den, grain, o).map(b => [b.key, b]));
  return N.map(b => { const d = D.get(b.key); const dv = d ? d.value : null; return { ...b, num: b.value, den: dv, value: b.value != null && dv > 0 ? b.value / dv : null }; });
}

const short = s => { const d = d0(s); return MON[d.getUTCMonth()] + ' ' + d.getUTCDate(); };
/** The name of one bucket: 'Nov 21', 'Week of Nov 16', 'November 2026', '2 PM'. */
export function bucketLabel(b, grain) {
  if (grain === 'hour') { const hr = typeof b === 'number' ? b : +b.key; return (hr % 12 || 12) + (hr < 12 ? ' AM' : ' PM'); }
  const k = typeof b === 'string' ? b : b.key;
  if (grain === 'week') return 'Week of ' + short(k);
  if (grain === 'month') return MONTH[+k.slice(5, 7) - 1] + ' ' + k.slice(0, 4);
  return short(k);
}
/** The short axis tick of a bucket: 'Nov 21', 'Nov 16' (a week), 'Nov' (a month), '2p' (an hour). */
export function bucketTick(b, grain) {
  if (grain === 'hour') { const hr = typeof b === 'number' ? b : +b.key; return hr === 0 ? '12a' : hr < 12 ? hr + 'a' : hr === 12 ? '12p' : (hr - 12) + 'p'; }
  const k = typeof b === 'string' ? b : b.key;
  return grain === 'month' ? MON[+k.slice(5, 7) - 1] : short(k);
}
