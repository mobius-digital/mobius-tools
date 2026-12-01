/* Plan (Pace, Profit, Calendar): the pure parts. No DOM, no network, no number worked out (metrics.js does the
   numbers); this file shapes dates, calendar rows, layers, links and what a client may see. Tests: tests/plan.mjs,
   tests/calendar.mjs.

   Client whitelist (memory client-isolation): a client, or the team in See as client, gets an event's title, kind,
   dates and status only. Never ids, Slack ids, team names, notes, offers typed by the team, or the getting-ready
   steps. A send keeps its name, date and channel. */

import { localDate, addDays, DEFAULT_TZ } from '../../window.js';
import { BUILT } from '../../router.js';

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthName = ym => MONTHS[+String(ym).slice(5, 7) - 1] || '';
export const monthLen = ym => new Date(Date.UTC(+String(ym).slice(0, 4), +String(ym).slice(5, 7), 0)).getUTCDate();
export const monthDates = ym => Array.from({ length: monthLen(ym) }, (_, i) => ym + '-' + String(i + 1).padStart(2, '0'));
export function shiftMonth(ym, n) {
  const d = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1, 12));
  return d.toISOString().slice(0, 7);
}
export const okMonth = m => typeof m === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
/** The month a page shows: ?m=YYYY-MM when it is valid and not in the future, else the brand's current month. */
export function monthFrom(query, today, { back = 8, ahead = 0 } = {}) {
  const m = new URLSearchParams(String(query || '')).get('m');
  const cur = today.slice(0, 7);
  if (!okMonth(m)) return cur;
  if (m > shiftMonth(cur, ahead) || m < shiftMonth(cur, -back)) return cur;
  return m;
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dayName = d => (d ? MON[+d.slice(5, 7) - 1] + ' ' + (+d.slice(8, 10)) : '');
/** "Nov 26", "Nov 26 to 30", "Nov 30 to Dec 4" */
export function span(a, b) {
  if (!a) return '';
  if (!b || b === a) return dayName(a);
  return a.slice(0, 7) === b.slice(0, 7) ? `${dayName(a)} to ${+b.slice(8, 10)}` : `${dayName(a)} to ${dayName(b)}`;
}

/* ---------- links (v6 addresses, or the current app for what v6 does not do) ---------- */
const slugOf = b => encodeURIComponent((b && b.slug) || '');
/** A v6 page when it is built on this branch, else the current app page (../?open=<id>&act=). */
export function linkFor(key, brand, oldId) {
  const [line, tab] = key.split('/');
  return BUILT.has(key) ? `#/brand/${slugOf(brand)}/${line}/${tab}` : `../?open=${oldId}&act=${encodeURIComponent((brand && brand.id) || 'all')}`;
}
export const settingsHref = brand => linkFor('settings/index', brand, 'settings');
export const changesHref = brand => linkFor('changes/index', brand, 'changes');
export const paceHref = brand => linkFor('plan/pace', brand, 'month');
/** Adding or moving a date stays in the current app (all nine Plan pages are read only). */
export const editCalendarHref = brand => `../?open=calendar&act=${encodeURIComponent((brand && brand.id) || 'all')}`;

/** True for a client login, the team's See as client, or ?as=client after the hash in the sample world. */
export function isClientView({ session, query = '', sample = false } = {}) {
  if (session && (session.role === 'client' || session.asClient)) return true;
  return !!sample && /(^|&)as=client(&|$)/.test(String(query || ''));
}

/* ---------- calendar ---------- */
export const STATUS = { conf: { tone: 'good', word: 'Confirmed' }, pen: { tone: 'warn', word: 'Penciled in' }, miss: { tone: 'bad', word: 'No offer written' } };
export const statusWord = s => (STATUS[s] || { word: 'Penciled in' }).word;
export const KIND_LABEL = { drop: 'Drop or launch', sale: 'Sale or offer', adpush: 'Ad push', site: 'Site change', other: 'Other' };
/** The four layers on the month: Sales and offers, Launches, Sends, Ad changes. */
export const LAYERS = [
  { id: 'sales', label: 'Sales and offers' },
  { id: 'launches', label: 'Launches' },
  { id: 'sends', label: 'Sends' },
  { id: 'changes', label: 'Ad changes' },
];
export const layerOf = e => (e && (e.kind === 'sale' || e.kind === 'adpush') ? 'sales' : 'launches');
/** ?layers=sales,sends -> a Set; nothing (or nothing valid) -> every layer. */
export function layersFrom(query) {
  const v = new URLSearchParams(String(query || '')).get('layers');
  if (v === 'none') return new Set();   // every chip off survives a reload
  const ids = String(v || '').split(',').filter(x => LAYERS.some(l => l.id === x));
  return new Set(ids.length ? ids : LAYERS.map(l => l.id));
}
export const viewFrom = query => (new URLSearchParams(String(query || '')).get('view') === 'list' ? 'list' : 'month');

/** The two answers as one: the quick lite answer (dates only) and the full one (steps, Klaviyo sends, planned sends).
    One row per id; the full row wins; a row only the lite answer has keeps no steps. */
export function mergeCalendar(lite, fullAns) {
  const a = (lite && Array.isArray(lite.items)) ? lite.items : [], b = (fullAns && Array.isArray(fullAns.items)) ? fullAns.items : [];
  const by = new Map();
  for (const e of a) if (e && e.id != null) by.set(String(e.id), { ...e, steps: Array.isArray(e.steps) ? e.steps : [] });
  for (const e of b) if (e && e.id != null) by.set(String(e.id), { ...e, steps: Array.isArray(e.steps) ? e.steps : [] });
  const items = [...by.values()].sort((p, q) => String(p.start).localeCompare(String(q.start)) || String(p.name).localeCompare(String(q.name)));
  const src = fullAns || lite || {};
  return { today: src.today || null, items, emails: (fullAns && fullAns.emails) || [], planned: (fullAns && fullAns.planned) || [],
    full: !!fullAns, waiting: !fullAns };
}
/** The last day an event covers (a sale with no end runs to its start until one is set). */
export const endOf = e => (e && (e.end || e.start)) || null;
/** Does an event cover a day? (start and end inclusive, across a month edge) */
export const covers = (e, day) => !!e && !!e.start && e.start <= day && endOf(e) >= day;
/** Each day of a list of dates with the events on it. -> Map(day -> [events]) */
export function eventsByDay(items, dates) {
  const m = new Map(dates.map(d => [d, []]));
  for (const e of items || []) for (const d of dates) if (covers(e, d)) m.get(d).push(e);
  return m;
}
/** Sends (real Klaviyo sends, and planned ones outlined) as one list: { name, date, channel, planned }. */
export function sendsFrom(cal) {
  const real = ((cal && cal.emails) || []).map(s => ({ name: s.name || (s.channel === 'sms' ? 'Text' : 'Email'), date: String(s.date || '').slice(0, 10), channel: s.channel === 'sms' ? 'sms' : 'email', planned: false }));
  const plan = ((cal && cal.planned) || []).map(s => ({ name: s.name || 'Planned send', date: String(s.date || '').slice(0, 10), channel: s.channel === 'sms' ? 'sms' : 'email', planned: true }));
  return [...real, ...plan].filter(s => /^\d{4}-\d{2}-\d{2}$/.test(s.date)).sort((p, q) => p.date.localeCompare(q.date));
}
/** Live now and the next 7 days, by the brand's own date. -> { today, rows: [{ ...event, live }] } */
export function liveAndNext(items, { tz = DEFAULT_TZ, now = Date.now(), days = 7 } = {}) {
  const today = localDate(tz, now), last = addDays(today, days);
  const rows = (items || []).filter(e => e && e.start && e.start <= last && endOf(e) >= today)
    .map(e => ({ ...e, live: e.start <= today })).sort((p, q) => (p.live === q.live ? p.start.localeCompare(q.start) : p.live ? -1 : 1));
  return { today, last, rows };
}
/** Keep the events on the layers that are on. */
export const filterLayers = (items, layers) => (items || []).filter(e => layers.has(layerOf(e)));
/** "4 of 6 ready" (team only). null when the date has no steps. */
export function workDue(e) {
  const st = (e && e.steps) || [];
  if (!st.length) return null;
  const done = st.filter(s => s.state === 'done').length, late = st.filter(s => s.state === 'late').length;
  return { done, total: st.length, late, text: `${done} of ${st.length} ready` + (late ? `, ${late} late` : '') };
}
/** The past sales and offers (ended before today), newest first, up to n. */
export const pastOffers = (items, today, n = 6) => (items || []).filter(e => layerOf(e) === 'sales' && e.start && endOf(e) < today)
  .sort((p, q) => endOf(q).localeCompare(endOf(p))).slice(0, n);

/* ---------- what a client may see ---------- */
export const CLIENT_EVENT_KEYS = ['name', 'kind', 'kind_label', 'start', 'end', 'status'];
/** One event as a client sees it: title, kind, dates, status. Nothing else. */
export function clientEvent(e) {
  const o = {};
  for (const k of CLIENT_EVENT_KEYS) o[k] = e && e[k] != null ? e[k] : null;
  o.kind_label = o.kind_label || KIND_LABEL[o.kind] || 'Date';
  o.steps = [];
  return o;
}
export const clientSend = s => ({ name: s.name, date: s.date, channel: s.channel, planned: !!s.planned });
/** The calendar answer a page draws: the whole thing for the team, the whitelist for a client. Each row gets a
    stable key for the page (its position, never the server id on the client side). */
export function forViewer(merged, { client = false } = {}) {
  const items = (merged.items || []).map((e, i) => ({ ...(client ? clientEvent(e) : e), key: 'e' + i }));
  const sends = sendsFrom(merged).map(s => (client ? clientSend(s) : s));
  const { emails, planned, ...rest } = merged;
  return { ...rest, items, sends, client };
}
