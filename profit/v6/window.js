/* The one clock. Every Window in v6 is made here, in the brand's own time zone.
   "Last N days" ends yesterday. Today is partial. Month to date ends yesterday, except on the 1st (today alone).
   Last week is the last FULL Monday to Sunday week before this week (client weekly reports run Mon to Sun).
   The choice ({ preset, from, to, compare }) is one per person across every page (saveSetting 'range'). */

import { settingNow, saveSetting } from './data.js';
import { datesLabel } from './fmt.js';
import { trendStore, trendWindow as trendSpan } from './kit/habits.js';

/* The over time window (DESIGN 5o): its own choice, apart from the dates above, saved on this device (saveSetting 'trend').
   The math lives in kit/habits.js; this file hands it the settings store. */
trendStore({ get: settingNow, set: saveSetting });
export { trendChoice, setTrend, compareWords, TREND_SPANS, TREND_GRAINS } from './kit/habits.js';
/** The over time window for a Window, labeled by its dates when it does not end today or yesterday. */
export const trendWindow = (win, choice) => trendSpan(win, choice, { today: win ? localDate(win.tz || DEFAULT_TZ) : null });

export const PRESETS = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: '7d', label: 'Last 7 days' },
  { id: 'last-week', label: 'Last week' },
  { id: '14d', label: 'Last 14 days' },
  { id: '30d', label: 'Last 30 days' },
  { id: '90d', label: 'Last 90 days' },
  { id: 'mtd', label: 'Month to date' },
  { id: 'last-month', label: 'Last month' },
  { id: 'custom', label: 'Custom' },
];
export const COMPARES = ['none', 'previous', 'week', 'year'];
export const DEFAULT_TZ = 'America/Chicago';
const KEY = 'range';
const DEFAULT = { preset: '7d', from: null, to: null, compare: 'previous' };

/* ---------- date math on 'YYYY-MM-DD' (UTC noon, so a clock change never moves a day) ---------- */
const d0 = s => new Date(s + 'T12:00:00Z');
const ymdU = d => d.toISOString().slice(0, 10);
export const addDays = (s, n) => { const d = d0(s); d.setUTCDate(d.getUTCDate() + n); return ymdU(d); };
export const daysBetween = (a, b) => Math.round((d0(b) - d0(a)) / 864e5) + 1;
const okYmd = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(d0(s)) && ymdU(d0(s)) === s;
/** The date in a time zone at a moment. */
export function localDate(tz = DEFAULT_TZ, now = Date.now()) {
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(new Date(now)).map(x => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day}`;
  } catch { return localDate(DEFAULT_TZ, now); }
}
const firstOf = s => s.slice(0, 8) + '01';
const lastOfPrev = s => addDays(firstOf(s), -1);
/** The Monday of the week that holds a date (weeks run Monday to Sunday). */
const mondayOf = s => addDays(s, -((d0(s).getUTCDay() + 6) % 7));
/** Last week: the last full Monday to Sunday week that ends before this week starts. -> [from, to] */
export const lastWeek = today => { const mon = mondayOf(today); return [addDays(mon, -7), addDays(mon, -1)]; };
/** One year back, the same dates (Feb 29 reads Feb 28). */
const yearBack = s => { const y = +s.slice(0, 4) - 1, md = s.slice(5); const t = `${y}-${md}`; return okYmd(t) && t.slice(5) === md ? t : `${y}-02-28`; };

/** The saved choice. */
export function choice() {
  const c = settingNow(KEY, null) || {};
  const preset = PRESETS.some(p => p.id === c.preset) ? c.preset : DEFAULT.preset;
  const custom = preset === 'custom' && okYmd(c.from) && okYmd(c.to) && c.from <= c.to;
  return { preset: preset === 'custom' && !custom ? DEFAULT.preset : preset, from: custom ? c.from : null, to: custom ? c.to : null,
    compare: COMPARES.includes(c.compare) ? c.compare : DEFAULT.compare };
}
/** Save the choice, announce 'range' and fire lx:range. */
export function setChoice(next) {
  const c = { ...choice(), ...(next || {}) };
  saveSetting(KEY, c);
  const now = choice();
  if (typeof window !== 'undefined' && window.dispatchEvent) { try { window.dispatchEvent(new CustomEvent('lx:range', { detail: now })); } catch {} }
  return now;
}
/** fn(choice) on any change, this tab or another. Returns an unsubscribe. */
export function onRange(fn) {
  if (typeof window === 'undefined') return () => {};
  const h = e => fn(e.detail || choice());
  window.addEventListener('lx:range', h);
  return () => window.removeEventListener('lx:range', h);
}

function make(preset, from, to, tz, today, label) {
  const days = daysBetween(from, to);
  return { preset, from, to, days, tz, label: label || (PRESETS.find(p => p.id === preset) || {}).label || datesLabel(from, to), dates: datesLabel(from, to), partial: to >= today };
}

/** The Window for a brand (object with tz, or nothing for Central). */
export function windowFor(brand, c = choice(), now = Date.now()) {
  const tz = (brand && typeof brand === 'object' && brand.tz) || DEFAULT_TZ;
  const today = localDate(tz, now), yest = addDays(today, -1);
  const p = c && c.preset;
  if (p === 'custom' && okYmd(c.from) && okYmd(c.to) && c.from <= c.to) {
    const to = c.to > today ? today : c.to;
    return make('custom', c.from > to ? to : c.from, to, tz, today, datesLabel(c.from, to));
  }
  if (p === 'today') return make('today', today, today, tz, today);
  if (p === 'yesterday') return make('yesterday', yest, yest, tz, today);
  if (/^\d+d$/.test(p || '')) { const n = parseInt(p, 10); return make(p, addDays(yest, -(n - 1)), yest, tz, today); }
  if (p === 'mtd') return today.endsWith('-01') ? make('mtd', today, today, tz, today) : make('mtd', firstOf(today), yest, tz, today);
  if (p === 'last-month') { const to = lastOfPrev(today); return make('last-month', firstOf(to), to, tz, today); }
  if (p === 'last-week') { const [from, to] = lastWeek(today); return make('last-week', from, to, tz, today); }
  return windowFor(brand, { ...DEFAULT }, now);
}

/** Meta's campaign, ad set and ad rows are read once a night, so a window of today alone has none yet (Cole, Dec 1:
    "campaign list did not load" on Today and on Month to date on the 1st). The ad level reads (the Meta campaign list,
    the ad list, What works) use the last closed day instead and say so. -> yesterday's Window, or win itself. */
export function adRowsWindow(win) {
  if (!win || win.days !== 1 || !win.partial) return win;
  const y = addDays(win.to, -1);
  const w = make('yesterday', y, y, win.tz, win.to);
  w.forToday = true;
  return w;
}

/** The second period for a Window: 'previous' (the same number of days ending the day before from; for today,
    the same hours yesterday) or 'year' (the same dates a year back). Always the same length. */
export function compareWindow(win, kind) {
  if (!win || !kind || kind === 'none') return null;
  const today = win.partial ? win.to : addDays(win.to, 1);
  if (kind === 'previous') {
    const to = addDays(win.from, -1), from = addDays(to, -(win.days - 1));
    const w = make('custom', from, to, win.tz, today, win.preset === 'today' ? 'Same hours yesterday' : 'Previous period');
    w.partial = false; w.kind = 'previous';
    if (win.preset === 'today') w.sameHours = true;
    return w;
  }
  if (kind === 'week') {
    /* the same days one week back (on Today: the same hours last <weekday>, the hero's last week line) */
    const from = addDays(win.from, -7), to = addDays(win.to, -7);
    const wd = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(from + 'T12:00:00Z').getUTCDay()];
    const w = make('custom', from, to, win.tz, today, win.days === 1 ? (win.preset === 'today' ? 'Same hours last ' + wd : 'Last ' + wd) : 'A week back');
    w.partial = false; w.kind = 'week';
    if (win.preset === 'today') w.sameHours = true;
    return w;
  }
  if (kind === 'year') {
    const from = yearBack(win.from), to = addDays(from, win.days - 1);
    const w = make('custom', from, to, win.tz, today, 'Previous year');
    w.partial = false; w.kind = 'year';
    if (!/\d{4}/.test(w.dates)) w.dates += ', ' + from.slice(0, 4);
    if (win.preset === 'today') w.sameHours = true;
    return w;
  }
  return null;
}

/** The hero's arrows on a range of 2+ days (Cole 11-30, fix 2): step the WHOLE range one length back (dir -1) or on
    (dir +1), e.g. Last 7 days -> the 7 days before it. A step on never runs past yesterday (a closed range stays
    closed). When the stepped dates are a preset's dates again ("Last 7 days"), the preset comes back, so the label
    and the default view return. Pure. -> { preset, from, to } for setChoice, or null when there is no step. */
export function stepRange(win, dir, today) {
  if (!win || !win.from || !win.to || !(dir === 1 || dir === -1)) return null;
  const days = daysBetween(win.from, win.to);
  if (days < 2) return null;
  const yest = addDays(today, -1);
  const from = addDays(win.from, dir * days), to = addDays(win.to, dir * days);
  if (dir === 1 && to > yest) return null;
  for (const p of ['7d', '14d', '30d', '90d']) {
    const n = parseInt(p, 10);
    if (to === yest && n === days && from === addDays(yest, -(n - 1))) return { preset: p, from: null, to: null };
  }
  const [lwFrom, lwTo] = lastWeek(today);
  if (from === lwFrom && to === lwTo) return { preset: 'last-week', from: null, to: null };
  return { preset: 'custom', from, to };
}
