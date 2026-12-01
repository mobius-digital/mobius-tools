/* Sale day: the pure parts (no DOM, no reads), so tests/saleday.mjs runs them in node. Every number here is a plain
   sum or a placement of numbers the metrics layer (metrics.js) and the sale plan (/api/season/war) returned:
     dayOf(sale, today)            where today sits in the sale: before, day N of M, after
     pickDay(sale, today, asked)   the day the page shows (?day= when it is a finished or current sale day)
     pips(sale, today, shown)      the day pips in the header
     saleName(war, day)            the phase name covering the day, else "The sale"
     dayTable({ plan, sales, spend, today, sale })   Goal, Actual, Gap, Spend, MER per sale day and a total row
     sinceWindow(hours, at, tz)    the store since the last check-in, from the live hours (orders ride along)
     scoreboard({ ... })           the MER rows on one scale, with the goal and break-even drawn once
     salesPace / spendPace         the two pace bars and their sentences
     topAds(list) / recentChanges(rows)   the five ads by sales and the eight newest changes
     blockOrder(state)             the seven blocks in order: after the sale the day table leads
     attrWords(id)                 the attribution model in words */

import { okNum } from '../../reads.js';
import { addDays, daysBetween } from '../../window.js';
import { money, x as ratio } from '../../fmt.js';
import { isNoise } from '../../metrics.js';
import { modelOf } from '../../sources.js';

const r2 = n => (n == null ? null : Math.round(n * 100) / 100);
const div = (a, b) => (okNum(a) && okNum(b) && +b !== 0 ? +a / +b : null);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const monthDay = d => (d ? MON[+d.slice(5, 7) - 1] + ' ' + (+d.slice(8, 10)) : '');
export const dayName = d => (d ? DOW[new Date(d + 'T12:00:00Z').getUTCDay()] + ', ' + monthDay(d) : '');
const usd = v => (okNum(v) ? money(Math.round(+v)) : 'No data');
const okDay = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);

/** The sale's days, start to end. */
export function saleDays(sale) {
  if (!sale || !okDay(sale.start) || !okDay(sale.end) || sale.end < sale.start) return [];
  const n = Math.min(60, daysBetween(sale.start, sale.end));
  return Array.from({ length: n }, (_, i) => addDays(sale.start, i));
}

/** Where today sits in the sale. -> { state: 'before'|'live'|'after'|'none', n, total, label, days } */
export function dayOf(sale, today) {
  const days = saleDays(sale);
  if (!days.length || !okDay(today)) return { state: 'none', n: 0, total: 0, label: 'No sale planned', days };
  const total = days.length;
  if (today < sale.start) {
    const to = daysBetween(today, sale.start) - 1;
    return { state: 'before', n: 0, total, days, label: `Starts ${monthDay(sale.start)}${to === 1 ? ', tomorrow' : `, in ${to} days`}` };
  }
  if (today > sale.end) return { state: 'after', n: total, total, days, label: `This sale ended ${monthDay(sale.end)}. Final numbers.` };
  const n = days.indexOf(today) + 1;
  return { state: 'live', n, total, days, label: `Day ${n} of ${total}` };
}

/** The day on screen: an asked day when it is a sale day that has begun, else today in the sale, the last sale day
    after it, today before it. */
export function pickDay(sale, today, asked) {
  const d = dayOf(sale, today);
  if (okDay(asked) && d.days.includes(asked) && asked <= today) return asked;
  if (d.state === 'after') return sale.end;
  return today;
}

/** The pips: one per sale day. done (finished, opens that day), today, future (not open yet). */
export function pips(sale, today, shown) {
  return saleDays(sale).map((date, i) => ({ date, n: i + 1, state: date < today ? 'done' : date === today ? 'today' : 'future', on: date === shown, label: dayName(date) }));
}

/** The phase covering the day (the sale's own words), else the whole sale's phase, else "The sale". */
export function saleName(war, day) {
  const ph = ((war && war.phases) || []).filter(p => p && p.name && p.start);
  const on = ph.find(p => p.start <= day && (p.end || p.start) >= day);
  return (on && on.name) || (war && war.sale && war.sale.name) || 'The sale';
}

/** The day table. plan: [{ date, revenue, spend }] (the sale plan's day goals); sales and spend: [{ date, value }]
    (metrics storeSales and adSpend series over the sale so far). A future day carries its goal only. Gap = actual
    minus goal. The total row: every day's goal, the actual and spend of the days that have numbers, and the gap of
    the FINISHED days only (gapDays says how many).
    -> { rows: [{ date, label, goal, actual, gap, spend, mer, today, future }], total } */
export function dayTable({ plan = [], sales = [], spend = [], today, sale } = {}) {
  const goalOf = new Map((plan || []).filter(p => p && p.date).map(p => [p.date, okNum(p.revenue) ? +p.revenue : null]));
  const sOf = new Map((sales || []).filter(p => p && p.date).map(p => [p.date, okNum(p.value) ? +p.value : null]));
  const pOf = new Map((spend || []).filter(p => p && p.date).map(p => [p.date, okNum(p.value) ? +p.value : null]));
  const days = saleDays(sale).length ? saleDays(sale) : [...goalOf.keys()].sort();
  const rows = days.map(date => {
    const future = !!today && date > today;
    const goal = goalOf.has(date) ? goalOf.get(date) : null;
    const actual = future ? null : sOf.has(date) ? r2(sOf.get(date)) : null;
    const sp = future ? null : pOf.has(date) ? r2(pOf.get(date)) : null;
    return { date, label: dayName(date), goal: goal == null ? null : r2(goal), actual, gap: actual != null && goal != null ? r2(actual - goal) : null,
      spend: sp, mer: r2(div(actual, sp)), today: date === today, future };
  });
  const sum = (k, f = () => true) => { const v = rows.filter(f).map(r => r[k]).filter(okNum); return v.length ? r2(v.reduce((a, b) => a + b, 0)) : null; };
  const actual = sum('actual'), sp = sum('spend');
  /* the total gap counts finished days only (today's part day against a whole day goal is not a miss yet) */
  const done = r => !r.future && !r.today && r.gap != null;
  return { rows, total: { goal: sum('goal'), actual, gap: sum('gap', done), gapDays: rows.filter(done).length, spend: sp, mer: r2(div(actual, sp)) } };
}

/** The clock in brand time: '8:41 AM', the way Home, Changes and the check-in strip print it. */
export function clock(at, tz) {
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz || 'America/Chicago', hour: 'numeric', minute: '2-digit', hour12: true })
      .formatToParts(new Date(at)).map(x => [x.type, x.value]));
    return `${p.hour}:${p.minute} ${String(p.dayPeriod || '').toUpperCase()}`;
  } catch { return ''; }
}
/** The hour of a moment in brand time (0 to 23). */
export function hourIn(at, tz) {
  try { return +new Intl.DateTimeFormat('en-US', { timeZone: tz || 'America/Chicago', hour: 'numeric', hourCycle: 'h23' }).format(new Date(at)) % 24; } catch { return new Date(at).getHours(); }
}

/** The share of the brand's day gone (0 to 1). */
export function dayShare(at, tz) {
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz || 'America/Chicago', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
      .formatToParts(new Date(at)).map(x => [x.type, x.value]));
    return Math.max(0, Math.min(1, ((+p.hour % 24) * 60 + +p.minute) / 1440));
  } catch { return null; }
}

/** A check-in the page may use: made today in brand time and not expired. */
export function checkInToday(call, today, tz) {
  if (!call || !call.asOf || call.expired) return false;
  const at = Date.parse(call.asOf);
  return isFinite(at) && localDayOf(at, tz) === today;
}
function localDayOf(at, tz) {
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(at)).map(x => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day}`;
  } catch { return null; }
}

/** Since the last check-in: the live hours from the check-in's hour on. hours: [{ hour, sales, spend, orders }]
    (/api/season/war live.hours, Triple Whale live: every channel's sales over Triple Whale's spend, NOT store MER).
    -> { label, checkIn, at, sales, spend, orders, mer, hours, source } or null */
export function sinceWindow(hours, at, tz) {
  if (!Array.isArray(hours) || !hours.length || !okNum(at)) return null;
  const h0 = hourIn(at, tz);
  const in_ = hours.filter(x => x && okNum(x.hour) && +x.hour >= h0);
  const s = k => r2(in_.reduce((t, x) => t + (+x[k] || 0), 0));
  const sales = s('sales'), spend = s('spend'), orders = in_.some(x => okNum(x.orders)) ? Math.round(s('orders')) : null;
  const hw = h0 === 0 ? '12am' : h0 < 12 ? h0 + 'am' : h0 === 12 ? '12pm' : (h0 - 12) + 'pm';
  /* whole hours from the check-in's hour: the label names the hour, never the minute */
  return { label: `Since the ${hw} hour`, checkIn: clock(at, tz), at, sales, spend, orders, mer: r2(div(sales, spend)), hours: in_.length,
    source: 'Triple Whale live, every channel, by the hour' };
}

/** The fewest orders a short window needs before its MER is printed. */
export const FEW_ORDERS = 10;

/** The scoreboard. rows: the STORE MER rows on one scale (day: metrics storeMer for the day; sale: the sale so far,
    left out before the sale starts). live: the since check-in row, kept APART from the store rows because it is
    Triple Whale live (every channel, Triple Whale spend), the team only and today only; under 10 orders it reads
    "Too few orders yet". goal / breakEven: numbers or null. The scale (max) holds every value and both marks.
    -> { rows: [{ id, label, value, status, state, stateNote, thick }], live, max, goal, breakEven } */
export function scoreboard({ day, sale, since = null, goal = null, breakEven = null, isToday = true, dayLabel = 'Today', team = false, before = false } = {}) {
  const rows = [];
  const status = v => (v == null ? null : okNum(goal) && v >= goal ? 'Over goal' : okNum(breakEven) && v < breakEven ? 'Under break-even' : okNum(goal) ? 'Under goal' : null);
  const fromMetric = (id, label, m, extra = {}) => {
    const v = m && okNum(m.value) ? r2(+m.value) : null;
    rows.push({ id, label, value: v, status: status(v), tooFew: false, state: (m && m.state) || 'error', stateNote: (m && m.stateNote) || null, ...extra });
  };
  fromMetric('day', isToday ? 'Today' : dayLabel, day, { thick: true });
  if (!before) fromMetric('sale', 'This sale', sale);
  let live = null;
  if (team && isToday && since) {
    const few = !(since.orders >= FEW_ORDERS);
    live = { id: 'since', label: since.label, value: few ? null : since.mer, status: few ? null : status(since.mer), tooFew: few, state: 'partial_day', stateNote: null,
      sub: `${since.source || 'Triple Whale live, every channel, by the hour'} · check-in ${since.checkIn || ''} · ${since.orders == null ? 'orders not read' : since.orders + (since.orders === 1 ? ' order' : ' orders')}, ${usd(since.spend)} spend` };
  }
  const vals = [...rows.map(r => r.value), live && live.value, goal, breakEven].filter(okNum).map(Number);
  const top = vals.length ? Math.max(...vals) * 1.15 : 4;
  const max = Math.max(1, top >= 2 ? Math.ceil(top) : Math.ceil(top * 2) / 2);
  return { rows, live, max, goal: okNum(goal) ? +goal : null, breakEven: okNum(breakEven) ? +breakEven : null };
}

/** The day's goal and budget. The war answer's live.day is worked out on the worker's own (Central) day, so it is
    used only when that day is the brand's today and the worker says the sale is on; otherwise the plan row for the
    day on screen, with no plan by now. -> { goal, budget, planNow, live } */
export function dayPlanFor(war, day, today) {
  const L = war && war.live;
  if (day === today && war && war.today === today && L && L.in_sale && L.day && okNum(L.day.goal)) {
    return { goal: +L.day.goal, budget: okNum(L.day.spend_budget) ? +L.day.spend_budget : null, planNow: okNum(L.day.plan_now) ? +L.day.plan_now : null, live: true };
  }
  const p = ((war && war.plan) || []).find(x => x && x.date === day) || {};
  return { goal: okNum(p.revenue) ? +p.revenue : null, budget: okNum(p.spend) ? +p.spend : null, planNow: null, live: false };
}

/** Is there a sale at all? The worker always answers a sale window (a default around Black Friday when nothing is
    set) and always sends the template phases (tpl 1, bf among them), so: a set sale, or a STORED sale phase (tpl 0,
    a sale key, with a start date), or a plan with revenue goals. */
export const SALE_KEYS = ['access', 'bf', 'planb', 'cm'];
export function hasSale(war) {
  if (!war || war.empty || !war.sale) return false;
  if (war.sale.set) return true;
  if ((war.phases || []).some(p => p && p.tpl === 0 && SALE_KEYS.includes(p.key) && p.start)) return true;
  return (war.plan || []).some(p => p && +p.revenue > 0);
}

/** The oldest read time among the page's reads (ms or ISO), so the one Updated stamp never claims a fresher page
    than its oldest part. */
export function oldestAsOf(list) {
  const t = (list || []).map(v => (v == null ? NaN : typeof v === 'number' ? v : Date.parse(v))).filter(v => isFinite(v) && v > 0);
  return t.length ? new Date(Math.min(...t)).toISOString() : null;
}

/** Sales against the day goal. planNow: the plan by this hour (today), null on a closed day.
    -> { value, max, tick, text, ahead } or null without a goal */
export function salesPace({ sales, goal, planNow = null }) {
  if (!okNum(goal) || !(goal > 0)) return null;
  const v = okNum(sales) ? +sales : null;
  const ref = okNum(planNow) ? +planNow : +goal;
  const ahead = v == null ? null : r2(v - ref);
  const tail = ahead == null ? '' : ahead >= 0 ? ` ${usd(ahead)} ahead of ${okNum(planNow) ? 'plan' : 'the day goal'}.` : ` ${usd(-ahead)} behind ${okNum(planNow) ? 'plan' : 'the day goal'}.`;
  return { value: v, max: Math.max(+goal, v || 0), tick: okNum(planNow) ? +planNow : null, ahead, text: `${v == null ? 'No sales read' : usd(v)} of ${usd(goal)}.${tail}` };
}
/** Ad spend against the day's budget. dayShare: the share of the day gone (today), null on a closed day. */
export function spendPace({ spend, budget, dayShare = null }) {
  if (!okNum(budget) || !(budget > 0)) return null;
  const v = okNum(spend) ? +spend : null;
  const used = v == null ? null : v / budget;
  const tail = used == null ? '' : ` ${Math.round(used * 100)}% spent${okNum(dayShare) ? `, ${Math.round(dayShare * 100)}% of the day gone` : ''}.`;
  return { value: v, max: Math.max(+budget, v || 0), tick: okNum(dayShare) ? dayShare * budget : null, text: `${v == null ? 'No spend read' : usd(v)} of ${usd(budget)}.${tail}` };
}

/** The five ads with the most sales on the day (credited sales on the picked model, then orders, then spend). */
export function topAds(list, n = 5) {
  return (Array.isArray(list) ? list : []).filter(a => a && ((+a.revenue || 0) > 0 || (+a.purchases || 0) > 0))
    .sort((a, b) => (+b.revenue || 0) - (+a.revenue || 0) || (+b.purchases || 0) - (+a.purchases || 0) || (+b.spend || 0) - (+a.spend || 0)).slice(0, n);
}
/** The newest changes (newest first, as metrics.changes answers), without the delivery noise. */
export function recentChanges(rows, n = 8) {
  return (Array.isArray(rows) ? rows : []).filter(r => r && !isNoise(r)).slice(0, n);
}

/** The blocks in order. After the sale the day table leads (the recap). */
export function blockOrder(state) {
  const live = ['header', 'scoreboard', 'hours', 'channels', 'days', 'changes', 'ads'];
  return state === 'after' ? ['header', 'days', 'scoreboard', 'hours', 'channels', 'changes', 'ads'] : live;
}

/** The attribution model in words, for the credited rows. */
export function attrWords(id) {
  const m = modelOf(id);
  if (m.id === 'tw_pixel') return 'Triple Whale, last click';
  if (m.id === 'tw_first') return 'Triple Whale, first click';
  if (m.lc) return m.label;
  if (m.tw) return 'Triple Whale, ' + String(m.label || '').toLowerCase();
  return (m.platform ? m.platform.charAt(0).toUpperCase() + m.platform.slice(1) : 'Each platform') + ', its own count';
}

/** A ratio as the page prints it, '3.62x'. */
export const merText = v => (okNum(v) ? ratio(+v) : 'No data');
