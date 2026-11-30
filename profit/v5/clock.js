/* Made by `node engine/worker/tools/gen-lists.mjs` from engine/worker/src/platform/time.js. Do not edit by hand. */
/* The one clock. A day is 'YYYY-MM-DD' in the brand's own time zone.
   This file is pure (no imports, no database, no env), so all three workers and the screens share it:
   the old workers import it by path, and the build copies it to profit/v5/clock.js for the screens.
   Rule: a day is a day in the brand's zone. TEAM_TZ is the team's work clock only (check-in slots, due dates,
   late). A source on another clock (Meta ad account days, tracker shop days) cannot be cut again, so
   clockNote() says when that zone differs from the brand's and the label can say so. */
// from profit/worker/src/worker.js (localDate, addDays, monthOf, windowFor)

/** The team's work clock, typed once. */
export const TEAM_TZ = 'America/Chicago';

const zoneOk = new Map();
/** The zone when it is a real one, else the team's. */
export function safeTz(tz) {
  if (!tz || typeof tz !== 'string') return TEAM_TZ;
  if (!zoneOk.has(tz)) {
    let ok = true;
    try { new Intl.DateTimeFormat('en-CA', { timeZone: tz }); } catch { ok = false; }
    zoneOk.set(tz, ok);
  }
  return zoneOk.get(tz) ? tz : TEAM_TZ;
}

const fmts = new Map();
function fmt(tz) {
  if (!fmts.has(tz)) {
    fmts.set(tz, new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }));
  }
  return fmts.get(tz);
}
const ms = d => (d instanceof Date ? d.getTime() : typeof d === 'number' ? d : Date.parse(d));

/* The wall clock in a zone at one instant: { y, m, d, hour, minute, second }. */
function wall(tz, at) {
  const p = {};
  for (const x of fmt(safeTz(tz)).formatToParts(new Date(at))) p[x.type] = x.value;
  return { y: +p.year, m: +p.month, d: +p.day, hour: +p.hour % 24, minute: +p.minute, second: +p.second };
}
const pad = n => String(n).padStart(2, '0');
const dayOfWall = w => `${w.y}-${pad(w.m)}-${pad(w.d)}`;

/** The day in a zone at one instant. A zone that is not real falls back to the team's. */
export function dayIn(tz, date = new Date()) {
  return dayOfWall(wall(tz, ms(date)));
}

export function addDays(day, n) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const monthOf = day => String(day).slice(0, 7);

/** A real calendar day ('YYYY-MM-DD'): a date the calendar does not have (Feb 30) is not one, though Date rolls it over. */
export const isDay = s => { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return false;
  const t = Date.parse(`${s}T12:00:00Z`); return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s; };

/** How many days from a to b, counting neither end twice (a to a is 0). */
export const dayDiff = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400e3);

/** The old window rule. The window ends yesterday unless `to` names today or an earlier day.
 *  `days` counts back from today, as the old code does. `now` is for tests. */
export function windowFor(tz, { days = 30, from = null, to = null } = {}, now = new Date()) {
  const today = dayIn(tz, now);
  const yday = addDays(today, -1);
  const end = to && to <= today ? to : yday;
  const start = from || addDays(today, -days);
  return { today, from: start > end ? end : start, to: end };
}

/** The clock in a zone now: { tz, today, yesterday, hour, minute, slot }. slot is 'YYYY-MM-DDTHH', the check-in key. */
export function clockIn(tz, now = new Date()) {
  const z = safeTz(tz), w = wall(z, ms(now)), today = dayOfWall(w);
  return { tz: z, today, yesterday: addDays(today, -1), hour: w.hour, minute: w.minute, slot: `${today}T${pad(w.hour)}` };
}

/** The brand's clock (its own zone, the team's when it has none). */
export const brandClock = (brand, now = new Date()) => clockIn(brand && brand.tz, now);

/* The instant (ms) a wall time happens in a zone. Two passes cover a clock change. When the wall time does not
   exist (a zone that skips midnight), the first instant after the gap. */
function instantOf(tz, day, hour = 0) {
  const want = Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10), hour);
  const read = t => { const w = wall(tz, t); return Date.UTC(w.y, w.m - 1, w.d, w.hour, w.minute, w.second); };
  let t = want - (read(want) - want);
  t = want - (read(t) - t);
  const got = read(t);
  return got < want ? t + (want - got) : t;
}

/** One day in a zone as UTC instants: { start, end } in ms, end exclusive. A clock change day is 23 or 25 hours. */
export function dayBoundsUtc(tz, day) {
  const z = safeTz(tz);
  return { start: instantOf(z, day), end: instantOf(z, addDays(day, 1)) };
}

const iso19 = t => new Date(t).toISOString().slice(0, 19);
const DAY_ONLY = /^(\d{4}-\d{2}-\d{2})(T23:59:59)?$/;
/** A from and to a caller sent as days, turned into UTC instant text for a table stamped in UTC (the change log).
 *  A day starts and ends in the zone's own midnight, so a change at 9pm Central on the 27th is inside "Nov 21 to 27"
 *  and one at 1am Central on the 28th is not. `to` may be a day or a day with T23:59:59 (the screens send both). Any
 *  other text (a full instant) is kept as it is. Compared as text, so the end is the next midnight itself:
 *  '...T06:00:00+0000' sorts after '...T06:00:00' and stays out. */
export function instantRange(tz, from, to) {
  const z = safeTz(tz), f = DAY_ONLY.exec(String(from || '')), t = DAY_ONLY.exec(String(to || ''));
  return { from: f && !f[2] ? iso19(dayBoundsUtc(z, f[1]).start) : from,
    to: t ? iso19(dayBoundsUtc(z, t[1]).end) : to };
}

/** "Today so far" in a zone: { from, to, through, share_of_day, partial: true }. through is an ISO instant. */
export function soFar(tz, now = new Date()) {
  const z = safeTz(tz), t = ms(now), today = dayIn(z, t), b = dayBoundsUtc(z, today);
  const share = Math.min(1, Math.max(0, (t - b.start) / (b.end - b.start)));
  return { from: today, to: today, through: new Date(t).toISOString(), share_of_day: Math.round(share * 1e4) / 1e4, partial: true };
}

export const CHOICES = ['today', 'yesterday', '7d', '14d', '28d', '30d', '90d', 'month', 'last-month', 'wtd', 'custom'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = day => `${MON[+day.slice(5, 7) - 1]} ${+day.slice(8, 10)}`;
/** "Nov 1 to 22", "Oct 25 to Nov 23", "Nov 22". */
export function rangeLabel(from, to) {
  if (!from || !to) return '';
  if (from === to) return short(from);
  return from.slice(0, 7) === to.slice(0, 7) ? `${short(from)} to ${+to.slice(8, 10)}` : `${short(from)} to ${short(to)}`;
}

/* The dates of one named choice, worked out from today. */
function datesOf(choice, today) {
  const yday = addDays(today, -1);
  if (choice === 'today') return [today, today];
  if (choice === 'yesterday') return [yday, yday];
  const n = /^(\d+)d$/.exec(choice);
  if (n) return [addDays(today, -+n[1]), yday];
  if (choice === 'last-month') {
    const first = `${monthOf(today)}-01`, end = addDays(first, -1);
    return [`${monthOf(end)}-01`, end];
  }
  if (choice === 'wtd') {
    const dow = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7;   // Monday is 0
    return dow === 0 ? [today, today] : [addDays(today, -dow), yday];
  }
  const first = `${monthOf(today)}-01`;   // month to date: the 1st to yesterday, or today on the 1st
  return first === today ? [today, today] : [first, yday];
}

/** The one window rule. `pick` is a choice name, or { from, to } (custom), or { days } (last N days).
 *  Returns { choice, from, to, today, tz, days, partial, label }. "Last N days" ends yesterday. Today is its own
 *  choice and is always partial; any window that holds today is partial. An unknown choice is the month. */
export function windowOf(tz, pick = 'month', now = new Date()) {
  const z = safeTz(tz), today = dayIn(z, now);
  let choice, from, to;
  if (pick && typeof pick === 'object' && isDay(pick.from) && isDay(pick.to) && pick.from <= pick.to) {
    choice = 'custom'; from = pick.from; to = pick.to;
  } else {
    const named = pick && typeof pick === 'object' ? (+pick.days > 0 ? `${Math.round(+pick.days)}d` : 'month') : String(pick || 'month');
    choice = /^\d+d$/.test(named) || (CHOICES.includes(named) && named !== 'custom') ? named : 'month';
    [from, to] = datesOf(choice, today);
  }
  return { choice, from, to, today, tz: z, days: dayDiff(from, to) + 1, partial: to >= today, label: rangeLabel(from, to) };
}

/** The note a label needs when a source counts days on another clock than the brand's. '' when they agree. */
export function clockNote(brandTz, sourceTz, sourceName = 'This source') {
  const b = safeTz(brandTz), s = sourceTz ? safeTz(sourceTz) : b;
  return s === b ? '' : `${sourceName} counts days in ${s}, the brand in ${b}.`;
}
