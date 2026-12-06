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
 * Saved now; each send path reads it with areaWants() as that area's messages go live. In the app (the bell) is the
 * default; Slack is off until the person turns it on. */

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

/* nothing saved: the things that need you, in the app only */
export const DEFAULTS = {
  production: { get: ['assigned', 'mentions', 'approvals'], in_app: true, slack: false },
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

export async function areasFor(env, email) {
  const row = await env.DB.prepare(`SELECT value FROM settings WHERE key = ?1`).bind(keyOf(email)).first().catch(() => null);
  let p = null; try { p = JSON.parse(row?.value || 'null'); } catch {}
  return cleanAreas(p);
}
export async function saveAreas(env, email, patch) {
  const next = cleanAreas(patch, await areasFor(env, email));
  await env.DB.prepare(`INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(keyOf(email), JSON.stringify(next)).run();
  return next;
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
export const _test = { keyOf };
