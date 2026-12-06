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
/** The costs section of Brand settings (the Fixed costs Edit and the cost check's Fix land there, not on Goals). */
export const costsHref = brand => { const u = settingsHref(brand); return u + (u.includes('?') ? '&' : '?') + 's=costs'; };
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
    social: (fullAns && fullAns.social) || (lite && lite.social) || [], full: !!fullAns, waiting: !fullAns };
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
  const { emails, planned, social, ...rest } = merged;
  /* a social post as a client sees it: the day, whether it went out, where; never the caption, ids or the brand id */
  const posts = (social || []).map(p => (client ? { day: p.day, status: p.status, plats: p.plats || [] } : p));
  return { ...rest, items, sends, social: posts, client };
}

/* ---------- the month goal (Plan > Pace in the new look): two numbers typed, the third worked out ----------
   CLAUDE.md Plan rules: Plan is the only place a goal is set; store sales = MER x ad spend, the user sets TWO and the
   third is arithmetic (derive names it); a month in progress is compared with a pro-rated goal; an inherited goal
   (goals_json.default) is never shown as a plan; the trailing acquisition MER is a yardstick, never an input. */
export const GOAL_FIELDS = [
  { id: 'sales', label: 'Store sales', fmt: 'money' },
  { id: 'spend', label: 'Ad spend', fmt: 'money' },
  { id: 'mer', label: 'Store MER', fmt: 'ratio' },
];
const fin = v => v != null && v !== '' && isFinite(+v) && +v > 0;
const r2g = n => Math.round(n * 100) / 100;
/** The three numbers with the derived one worked out from the other two. -> { sales, spend, mer, derive, ok, why } */
export function goalSet(g = {}, derive = 'mer') {
  const d = ['sales', 'spend', 'mer'].includes(derive) ? derive : 'mer';
  let sales = fin(g.sales) ? +g.sales : null, spend = fin(g.spend) ? +g.spend : null, mer = fin(g.mer) ? +g.mer : null;
  if (d === 'mer') mer = sales != null && spend != null ? r2g(sales / spend) : null;
  if (d === 'spend') spend = sales != null && mer != null ? Math.round(sales / mer) : null;
  if (d === 'sales') sales = spend != null && mer != null ? Math.round(spend * mer) : null;
  const need = ['sales', 'spend', 'mer'].filter(k => k !== d).find(k => !fin(g[k]));
  const why = need ? 'Type the ' + (need === 'mer' ? 'Store MER' : need === 'sales' ? 'store sales goal' : 'ad budget') + '.' : null;
  return { sales, spend, mer, derive: d, ok: !need && sales != null, why };
}
/** Is the goal within reach? The acquisition MER the goal implies (store sales less what returning customers bring at
    their last-28-day rate, over the budget) against the last 28 days' acquisition MER: <= 1.05x achievable, <= 1.25x a
    stretch, else unrealistic. null when the plan answer has no measured rate. */
export function goalReach(g, ctx) {
  if (!g || !fin(g.sales) || !fin(g.spend) || !ctx || !fin(ctx.measured && ctx.measured.amer)) return null;
  const dim = +ctx.days_in_month || 30, ret = fin(ctx.measured.returning_per_day) ? +ctx.measured.returning_per_day * dim : 0;
  const needed = Math.max(0, +g.sales - ret) / +g.spend, have = +ctx.measured.amer, k = needed / have;
  const word = k <= 1.05 ? 'achievable' : k <= 1.25 ? 'stretch' : 'unrealistic';
  const days = (ctx.sources && ctx.sources.trailing_days) || 28;
  return { word, tone: word === 'achievable' ? 'good' : word === 'stretch' ? 'warn' : 'bad', needed: r2g(needed), have, k: r2g(k), days,
    text: `New customers would need to come in at ${needed.toFixed(2)}x on ad spend. The last ${days} days ran ${have.toFixed(2)}x.` };
}
/** A month's goal scaled to the days that have passed (a month in progress), so a part month is never measured
    against a whole one. */
export const proRate = (v, dayN, dim) => (fin(v) && dayN > 0 && dim > 0 ? r2g(+v * Math.min(dayN, dim) / dim) : null);
/** The months the goal box offers: this month and the next four (a month that has run is a record, not a decision). */
export const goalMonths = (today, n = 4) => Array.from({ length: n + 1 }, (_, i) => shiftMonth(today.slice(0, 7), i));
/** The plan answer as the goal box reads it: the month's own goal only when somebody planned THAT month (planned
    true), the derived field it was saved with, the starting point (the last complete month) for an unplanned month. */
export function goalFromAnswer(a) {
  const planned = !!(a && a.planned !== false && a.goals && fin(a.goals.sales));
  let derive = 'mer';
  try { const j = a && a.plan && a.plan.assumptions_json ? JSON.parse(a.plan.assumptions_json) : null; if (j && ['sales', 'spend', 'mer'].includes(j.derive)) derive = j.derive; } catch {}
  const g = planned ? { sales: +a.goals.sales, spend: fin(a.goals.spend) ? +a.goals.spend : null, mer: fin(a.goals.amer) ? +a.goals.amer : null } : null;
  if (g && g.mer == null && g.spend) g.mer = r2g(g.sales / g.spend);
  const basis = a && a.basis && fin(a.basis.sales) ? { sales: Math.round(+a.basis.sales), month: a.basis.month || null } : null;
  return { planned, goal: g, derive, basis, status: (a && a.status) || null, ctx: (a && a.ctx) || null };
}
/** PUT /api/plan's body for a saved goal: the numbers, which one is worked out, and the story fields the saved row
    already had (the route rewrites them all, so they are sent back as they were). */
export function planBody(act, month, g, prev = null, basis = null) {
  const p = prev || {};
  let assumptions = {};
  try { assumptions = p.assumptions_json ? JSON.parse(p.assumptions_json) || {} : {}; } catch {}
  return { act, month, sales: g.sales, spend: g.spend, amer: g.mer, reagree: true,
    growth_pct: p.growth_pct ?? null, basis_sales: basis ? basis.sales : p.basis_sales ?? null, basis_label: basis && basis.month ? basis.month + ' actual' : p.basis_label ?? null,
    expected_cm: p.expected_cm ?? null, note: p.note ?? null, assumptions: { ...assumptions, derive: g.derive } };
}

/* ---------- the content calendar (Plan > Calendar in the new look) ----------
   One month of everything that goes out: sales and offers, launches and drops, emails and texts (sent and planned),
   social posts, and ads going live (Production cards by their go-live date). Each is one row on its day. */
export const CONTENT_LAYERS = [
  { id: 'sales', label: 'Sales and offers' },
  { id: 'launches', label: 'Launches' },
  { id: 'sends', label: 'Emails and texts' },
  { id: 'social', label: 'Social posts' },
  { id: 'ads', label: 'Ads going live' },
];
export function contentLayersFrom(query) {
  const v = new URLSearchParams(String(query || '')).get('show');
  if (v === 'none') return new Set();
  const ids = String(v || '').split(',').filter(x => CONTENT_LAYERS.some(l => l.id === x));
  return new Set(ids.length ? ids : CONTENT_LAYERS.map(l => l.id));
}
const PLAT = { instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', youtube: 'YouTube', pinterest: 'Pinterest', x: 'X', threads: 'Threads', linkedin: 'LinkedIn' };
/** Every dated thing as one list: { key, layer, date, end, title, sub, status, tone, src, editable, ref }. A client
    gets the whitelist: titles, kinds, dates and status (forViewer already trimmed the events and sends). */
export function contentItems(view, { social = [], cards = [], client = false } = {}) {
  const out = [];
  for (const e of view.items || []) out.push({ key: e.key, layer: layerOf(e), date: e.start, end: endOf(e), title: e.name, sub: e.kind_label || KIND_LABEL[e.kind] || 'Date',
    status: statusWord(e.status), tone: (STATUS[e.status] || {}).tone || 'quiet', src: e.src || null, editable: !client && e.src === 'cal' && e.editable !== false, ref: e });
  (view.sends || []).forEach((s, i) => out.push({ key: 's' + i, layer: 'sends', date: s.date, end: s.date, title: s.name, sub: (s.channel === 'sms' ? 'Text' : 'Email') + (s.planned ? ', planned' : ', sent'),
    status: s.planned ? 'Planned' : 'Sent', tone: s.planned ? 'quiet' : 'good', planned: !!s.planned, channel: s.channel, ref: s }));
  (social || []).forEach((p, i) => { if (!p || !/^\d{4}-\d{2}-\d{2}$/.test(p.day || '')) return;
    const plats = (p.plats || []).map(x => PLAT[x] || x);
    out.push({ key: 'p' + i, layer: 'social', date: p.day, end: p.day, title: client ? 'Social post' : (p.caption || 'Social post'), sub: [plats.join(', '), p.hm].filter(Boolean).join(' · '),
      status: p.status === 'posted' ? 'Posted' : p.status === 'failed' ? 'Did not post' : 'Scheduled', tone: p.status === 'posted' ? 'good' : p.status === 'failed' ? 'bad' : 'quiet', planned: p.status !== 'posted', ref: client ? null : p }); });
  (cards || []).forEach((c, i) => { const d = c && (c.launch_on || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
    out.push({ key: 'c' + i, layer: 'ads', date: d, end: d, title: c.title || 'Ad', sub: [c.num ? '#' + c.num : null, c.format].filter(Boolean).join(' · '),
      status: c.board === 'live' ? 'Live' : c.board === 'scheduled' || c.board === 'ready' ? 'Ready' : 'In the works', tone: c.board === 'live' ? 'good' : c.board === 'scheduled' || c.board === 'ready' ? 'quiet' : 'warn',
      planned: c.board !== 'live', ref: client ? null : c }); });
  return out.sort((a, b) => a.date.localeCompare(b.date) || CONTENT_LAYERS.findIndex(l => l.id === a.layer) - CONTENT_LAYERS.findIndex(l => l.id === b.layer));
}
/** The items on one day (a sale or launch covers every day from its start to its end). */
export const itemsOn = (items, day) => (items || []).filter(it => it.date <= day && (it.end || it.date) >= day);
/** "Coming up": what starts or goes out from today through the next n days, today first. */
export const comingUp = (items, today, n = 14) => (items || []).filter(it => it.date >= today && it.date <= addDays(today, n));
/** A typed date as the event route saves it: name, kind, start, end, status, offer, channels. */
export function eventBody(act, f, prev = null) {
  const end = f.end && f.end >= f.start ? f.end : null;
  return { ...(prev && prev.id ? { id: prev.id } : {}), act, name: String(f.name || '').trim(), kind: f.kind || 'other', start: f.start, end, status: f.status === 'conf' ? 'conf' : 'pen',
    offer: f.offer || (prev && prev.offer) || '', channels: f.channels && f.channels.length ? f.channels : (prev && prev.channels) || ['paid'],
    assets: prev && prev.assets ? prev.assets : null };
}
/** Moving a date by n days keeps its length. */
export function movedBy(e, start) {
  const n = Math.round((Date.parse(start + 'T12:00:00Z') - Date.parse(e.start + 'T12:00:00Z')) / 864e5);
  return { start, end: e.end ? addDays(e.end, n) : null, days: n };
}
