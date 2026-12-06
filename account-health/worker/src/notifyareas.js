/* WHAT REACHES ME, BY AREA (2026-12-06, Cole's Dec 1 walkthrough: "notifications designed by area with a settings
 * page"). The team picks, per area of work, which events it wants and where they land. One settings row per person,
 * `notifyAreas:<email>`, never localStorage, so the choice follows the person to every device.
 *
 *   areas: {
 *     production: { get: ['everything'] | [event ids], in_app: bool, slack: bool },
 *     tasks:      { ... },
 *     calendar:   { ... } }
 *   get: ['everything'] = every event in the area; [] = nothing from this area; otherwise the events picked.
 *
 * Team only: a client login never reaches this (brandguard's CLIENT_RULES has no row for it, so it is refused before
 * this runs), and the handler refuses a client scope and the admin token itself as well.
 *   GET /api/me/notify-areas            -> { ok, email, areas, catalog }
 *   PUT /api/me/notify-areas { areas }  merges per area: an area left out keeps what it had; unknown areas, events and
 *                                        keys are dropped. -> { ok, email, areas, catalog }
 *
 * THE SEND PATHS READ IT (2026-12-06, wired): before a bell row, a My day line or a Slack DM for a Production card, a
 * task or a calendar date reaches a person, the path asks allows(choice, area, event, place). An area the person never
 * saved does exactly what it did before these settings existed (no one silently loses an alert); an area they saved
 * decides by areaWants(). The paths: prodwork.js (an @mention DM, the changes asked DM, a comment DM for those who
 * picked Comments), handoff.js (the reviewer and buyer bell rows), movelines.js (the card comments line, the calendar
 * dates line), mywork.js (a card or task muted for the bell stays on My day as a quiet row), actions.js (a task
 * reminder that falls back to the owner's DM). The defaults below are what happens today: Production DMs an @mention
 * and changes asked, so its Slack starts on. */

export const AREAS = [
  { id: 'production', name: 'Production', events: [
    { id: 'everything', name: 'Everything', note: 'Every move, comment and file on every card you can see.' },
    { id: 'assigned', name: 'Assigned to me', note: 'A card is given to you, or its due date moves.' },
    { id: 'mentions', name: 'Mentions', note: 'Someone writes @ and your name on a card.' },
    { id: 'comments', name: 'Comments', note: 'A new comment on a card you made or are on.' },
    { id: 'approvals', name: 'Approvals', note: 'A card waits on your yes, or yours got a yes or a change asked.' }] },
  { id: 'tasks', name: 'Tasks', events: [
    { id: 'everything', name: 'Everything', note: 'Every task made, moved or finished on your brands.' },
    { id: 'assigned', name: 'Assigned to me', note: 'A task is given to you.' },
    { id: 'due', name: 'Due today or late', note: 'Your tasks due today, and any that run late.' },
    { id: 'mentions', name: 'Mentions', note: 'Someone writes @ and your name on a task.' },
    { id: 'comments', name: 'Comments', note: 'A new comment on a task you are on.' }] },
  { id: 'calendar', name: 'Calendar', events: [
    { id: 'everything', name: 'Everything', note: 'Every launch, send and content date added or moved.' },
    { id: 'mine', name: 'My dates', note: 'Launches, sends and posts you own.' },
    { id: 'reminders', name: 'The day before', note: 'A reminder the day before a launch or send goes out.' },
    { id: 'moved', name: 'Dates that move', note: 'A launch or send you are on changes date.' }] },
];
const AREA = Object.fromEntries(AREAS.map(a => [a.id, a]));

/* nothing saved: what reaches a person today. Production already DMs an @mention and changes asked on a card you make,
   so its Slack is on; tasks and calendar post in brand channels, never a DM, so theirs is off. */
export const DEFAULTS = {
  production: { get: ['assigned', 'mentions', 'approvals'], in_app: true, slack: true },
  tasks: { get: ['assigned', 'due', 'mentions'], in_app: true, slack: false },
  calendar: { get: ['mine', 'reminders'], in_app: true, slack: false },
};

const keyOf = email => `notifyAreas:${String(email || '').trim().toLowerCase()}`;
const copy = v => JSON.parse(JSON.stringify(v));

/** One area made whole: known events only, 'everything' alone when picked, both places as booleans. */
function cleanArea(id, raw, base) {
  const ids = AREA[id].events.map(e => e.id);
  const out = copy(base);
  if (!raw || typeof raw !== 'object') return out;
  if (Array.isArray(raw.get)) {
    const pick = [...new Set(raw.get.map(String))].filter(x => ids.includes(x));
    out.get = pick.includes('everything') ? ['everything'] : ids.filter(x => pick.includes(x));
  }
  if ('in_app' in raw) out.in_app = !!raw.in_app;
  if ('slack' in raw) out.slack = !!raw.slack;
  return out;
}
/** Every area made whole from a saved or sent object; `base` is what an area left out keeps. */
export function cleanAreas(raw, base = DEFAULTS) {
  const out = {};
  for (const a of AREAS) out[a.id] = cleanArea(a.id, raw && typeof raw === 'object' ? raw[a.id] : null, base[a.id] || DEFAULTS[a.id]);
  return out;
}
/** Does this person's choice ask for this event in this place? place: 'in_app' | 'slack'. */
export function areaWants(areas, areaId, eventId, place = 'in_app') {
  const a = areas && areas[areaId];
  if (!a || !AREA[areaId] || !a[place]) return false;
  return a.get.includes('everything') || a.get.includes(eventId);
}

async function rawOf(env, email) {
  let row = null;
  try { row = await env.DB.prepare(`SELECT value FROM settings WHERE key = ?1`).bind(keyOf(email)).first(); } catch { row = null; }
  let p = null; try { p = JSON.parse(row?.value || 'null'); } catch {}
  return p && typeof p === 'object' ? p : null;
}
export async function areasFor(env, email) { return cleanAreas(await rawOf(env, email)); }
export async function saveAreas(env, email, patch) {
  const raw = await rawOf(env, email);
  const next = cleanAreas(patch, cleanAreas(raw));
  /* `saved` = the areas this person really chose, so an area they never touched keeps doing what it does today */
  const saved = [...new Set([...savedIds(raw), ...Object.keys(patch || {}).filter(k => AREA[k] && patch[k] && typeof patch[k] === 'object')])];
  await env.DB.prepare(`INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(keyOf(email), JSON.stringify({ ...next, saved })).run();
  return next;
}

/* ---- the send side ---- */
/* The defaults the first page shipped with (PR 533, Slack off everywhere). A row saved that day carries no `saved`
   list: an area there that still equals these was never really chosen, so it reads as not saved. */
const FIRST_DEFAULTS = { ...DEFAULTS, production: { ...DEFAULTS.production, slack: false } };
function savedIds(raw) {
  if (!raw || typeof raw !== 'object') return [];
  if (Array.isArray(raw.saved)) return raw.saved.filter(k => AREA[k]);
  const c = cleanAreas(raw);
  return AREAS.map(a => a.id).filter(id => raw[id] && JSON.stringify(c[id]) !== JSON.stringify(FIRST_DEFAULTS[id]));
}
/** A stored row as a choice: { areas, saved: Set of area ids }, or null when the person saved nothing. Pure. */
export function choiceFrom(raw) {
  const saved = new Set(savedIds(raw));
  return saved.size ? { areas: cleanAreas(raw), saved } : null;
}
/** One person's choice (null = nothing saved). Never throws. */
export async function choiceOf(env, email) {
  if (!email || !/@/.test(String(email))) return null;
  return choiceFrom(await rawOf(env, email).catch(() => null));
}
/** Every saved choice in one read, as { email: choice }. For a path that walks many people. Never throws. */
export async function allChoices(env) {
  let results = [];
  try { results = (await env.DB.prepare(`SELECT key, value FROM settings WHERE key LIKE 'notifyAreas:%'`).all()).results || []; } catch { return {}; }
  const out = {};
  for (const r of results || []) {
    let p = null; try { p = JSON.parse(r.value || 'null'); } catch {}
    const c = choiceFrom(p);
    if (c) out[String(r.key).slice('notifyAreas:'.length).toLowerCase()] = c;
  }
  return out;
}
/** The one question a send path asks. `today` = what this path does for a person who never saved this area (true:
 *  it sends as it always has; false: a send that only exists for people who asked for it, like plain comments).
 *  `events` may be one event id or a list (any of them counts). Pure. */
export function allows(choice, areaId, events, place = 'in_app', today = true) {
  if (!choice || !choice.saved || !choice.saved.has(areaId)) return today;
  return [].concat(events).some(e => areaWants(choice.areas, areaId, e, place));
}
/** allows() for one email, reading their row. */
export async function personAllows(env, email, areaId, events, place = 'in_app', today = true) {
  return allows(await choiceOf(env, email), areaId, events, place, today);
}

/** The route. `who` = the signed-in email; `client` = the request came from a client login. */
export async function handleNotifyAreas(request, env, path, who, json, { client = false } = {}) {
  if (path !== '/api/me/notify-areas') return null;
  if (client) return json({ error: 'These settings are for the team.' }, 403);
  if (!who) return json({ error: 'sign in first' }, 401);
  if (who === 'admin') return json({ error: 'Sign in as yourself to set what reaches you.' }, 400);
  if (request.method === 'GET') return json({ ok: true, email: who, areas: await areasFor(env, who), catalog: AREAS });
  if (request.method === 'PUT') {
    let b = {}; try { b = await request.json(); } catch { return json({ error: 'bad json' }, 400); }
    if (!b || typeof b.areas !== 'object' || !b.areas) return json({ error: 'Send { areas }.' }, 400);
    return json({ ok: true, email: who, areas: await saveAreas(env, who, b.areas), catalog: AREAS });
  }
  return json({ error: 'method' }, 405);
}
export const _test = { keyOf, savedIds };
