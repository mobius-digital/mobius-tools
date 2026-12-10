/* Card habits (DESIGN.md 5o, Hiro game plan step 9): the math behind the parts every card shares. Pure: no DOM, no
   reads, no writes, so the tests run it in node and every page gets the same answer.
     changeOf(now, before)             the change as a share (0.12 = up 12%), or null when there is nothing to compare
     pillOf(change, { lowBetter })     { tone, words } for a change pill: Up 12% / Down 3% / Flat
     ptsPillOf(now, before, opts)      the same for a rate, in points: Up 1.2 pts (a rate never says "up 40%")
     rankShade(rows, key, opts)        each row's shade 0 to 4 in one column, by rank (darker = better)
     TREND_SPANS / TREND_GRAINS        the over time window: Match the dates, Last 90 days, Last 12 months; Auto, Day,
                                       Week, Month
     trendChoice / setTrend            the saved choice (setting 'trend', saved on this device like window.js 'range')
     compareWords(win)                 the words after "vs" for a compare window: "the period before", "last year"
     trendWindow(win, choice)          the dates a trend chart reads, and the grain it draws in
   A shade, a pill and a window never make a number up: a blank stays blank, nothing to compare says so. */

import { datesLabel } from '../fmt.js';

const ok = v => v != null && v !== '' && isFinite(+v);

/** The change from before to now as a share, or null (no number, or nothing before). Divided by the size of before
    (metrics.js compareOf does the same), so a loss that shrinks (-100 to -50) reads Up 50%, not Down. */
export const changeOf = (now, before) => (ok(now) && ok(before) && +before !== 0 ? (+now - +before) / Math.abs(+before) : null);

/** The words after "vs" for a compare window (window.js compareWindow labels it): Previous period -> the period before,
    Previous year -> last year, Same hours yesterday -> the same hours yesterday, A week back -> a week back. */
export function compareWords(cw) {
  const l = String((cw && (cw.label || cw)) || '').trim();
  if (!l || /^previous period$/i.test(l)) return 'the period before';
  if (/^previous year$/i.test(l)) return 'last year';
  const low = l[0].toLowerCase() + l.slice(1);
  return /^same /i.test(l) ? 'the ' + low : low;
}

/** { tone, words } for a change pill. lowBetter: a cost (cost per sale) that is good when it falls. Under half a
    percent is Flat. neutral: spend moving is neither good nor bad, so the pill keeps its arrow and word, no color. */
export function pillOf(change, { lowBetter = false, neutral = false } = {}) {
  if (change == null || !isFinite(change)) return null;
  if (Math.abs(change) < 0.005) return { tone: null, words: 'Flat' };
  const up = change > 0, good = lowBetter ? !up : up;
  return { tone: neutral ? null : good ? 'good' : 'bad', words: (up ? 'Up ' : 'Down ') + Math.abs(Math.round(change * 100)) + '%' };
}

/** A rate's change in points (open rate 21% to 23% is Up 2 pts). Rates are shares (0.21). Small rates get a decimal
    (click rate 0.8% to 1.0% is Up 0.2 pts). Under a twentieth of a point is Flat. */
export function ptsPillOf(now, before, { lowBetter = false, neutral = false } = {}) {
  if (!ok(now) || !ok(before)) return null;
  const d = (+now - +before) * 100;
  if (Math.abs(d) < 0.05) return { tone: null, words: 'Flat' };
  const up = d > 0, good = lowBetter ? !up : up;
  const n = Math.abs(d), txt = n >= 10 ? Math.round(n) : n.toFixed(1).replace(/\.0$/, '');
  return { tone: neutral ? null : good ? 'good' : 'bad', words: (up ? 'Up ' : 'Down ') + txt + ' pts' };
}

/** Each row's shade in one column, 0 (none) to 4 (best), by rank among the rows with a value. lowBetter: the smallest
    value is best (cost per sale). A zero or a blank is never shaded, one row alone has nothing to rank against, ties
    share a shade. id(row) gives the map's key (row.key by default). -> Map(key -> level) */
export function rankShade(rows = [], key, { lowBetter = false, id = r => r.key } = {}) {
  const val = typeof key === 'function' ? key : r => r[key];
  const have = rows.filter(r => ok(val(r)) && +val(r) > 0);
  const out = new Map(rows.map(r => [id(r), 0]));
  if (have.length < 2) return out;
  const vals = [...new Set(have.map(r => +val(r)))].sort((a, b) => (lowBetter ? a - b : b - a));
  const n = vals.length;
  if (n < 2) return out;
  const level = v => 4 - Math.min(3, Math.floor((vals.indexOf(v) / n) * 4));
  for (const r of have) out.set(id(r), level(+val(r)));
  return out;
}

/* ---------- the over time window (Hiro's "Over time charts", its own choice, apart from the dates at the top) ---------- */
export const TREND_SPANS = [
  { id: 'match', label: 'Match the dates', short: 'Match the dates' },
  { id: '90d', label: 'Last 90 days', short: '90 days', days: 90 },
  { id: '12m', label: 'Last 12 months', short: '12 months', days: 365 },
];
export const TREND_GRAINS = [
  { id: 'auto', label: 'Auto' },
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
];
export const TREND_KEY = 'trend';
export const TREND_DEFAULT = { span: 'match', grain: 'auto' };

/** A saved choice made safe: unknown spans and grains fall back to the default. */
export function cleanTrend(c) {
  const x = c && typeof c === 'object' ? c : {};
  return { span: TREND_SPANS.some(s => s.id === x.span) ? x.span : TREND_DEFAULT.span, grain: TREND_GRAINS.some(g => g.id === x.grain) ? x.grain : TREND_DEFAULT.grain };
}

/* the settings store is passed in (data.js settingNow / saveSetting in the app), so this file stays pure */
let STORE = null;
export function trendStore(store) { STORE = store; }
/** The person's saved over time choice (one per person, every page). */
export function trendChoice() { return cleanTrend(STORE ? STORE.get(TREND_KEY, null) : null); }
/** Save it and tell every chart on the page (event lx:trend). */
export function setTrend(next) {
  const c = cleanTrend({ ...trendChoice(), ...(next || {}) });
  if (STORE) STORE.set(TREND_KEY, c);
  if (typeof window !== 'undefined' && window.dispatchEvent) { try { window.dispatchEvent(new CustomEvent('lx:trend', { detail: c })); } catch {} }
  return c;
}

const d0 = s => new Date(s + 'T12:00:00Z');
const addDays = (s, n) => { const d = d0(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const daysBetween = (a, b) => Math.round((d0(b) - d0(a)) / 864e5) + 1;
/** The grain Auto picks for a number of days: day up to 60, week up to a year, then month (Store's own rule). */
export const autoGrain = days => (days <= 60 ? 'day' : days <= 366 ? 'week' : 'month');

/** The dates a trend chart reads for the page's Window win and a choice. Match the dates = win's own dates. A longer
    span ends on the same last day as win (so the newest point is the one the page talks about). The grain: Auto by
    the length, else the person's pick; a day grain on a 12 month span is refused (Week), since 365 bars do not read.
    today: the brand's today, so a span ending earlier is labeled by its dates. -> { from, to, days, grain, span, matched, label } */
export function trendWindow(win, choice = TREND_DEFAULT, { today = null } = {}) {
  const c = cleanTrend(choice);
  if (!win || !win.from || !win.to) return null;
  const span = TREND_SPANS.find(s => s.id === c.span);
  const to = win.to;
  const from = span.days ? addDays(to, -(span.days - 1)) : win.from;
  const days = daysBetween(from, to);
  let grain = c.grain === 'auto' ? autoGrain(days) : c.grain;
  if (grain === 'day' && days > 120) grain = 'week';
  if (grain === 'month' && days < 56) grain = autoGrain(days);
  const matched = !span.days || (from === win.from);
  /* "Last 90 days" only when the dates end today or yesterday; ending earlier (Last month, custom dates) says the dates */
  const recent = win.partial || (today && to >= addDays(today, -1));
  return { from, to, days, grain, span: span.id, matched, label: span.days ? (recent ? span.label : datesLabel(from, to)) : (win.label || win.dates || '') };
}
