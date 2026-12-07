/* Offline checks for what reaches me, by area (notifyareas.js, 2026-12-06): defaults, clean merges, the route's
 * holds (no sign in, a client, the admin token) and that a client login is closed by brandguard before it runs.
 *   node test-notifyareas.mjs      (from account-health/worker) */
import assert from 'node:assert/strict';
import { AREAS, DEFAULTS, cleanAreas, areaWants, areasFor, saveAreas, handleNotifyAreas, _test } from './src/notifyareas.js';

const settings = new Map();
const DB = { prepare: sql => { let args = []; return { bind(...a) { args = a; return this; },
  async first() { if (/^SELECT value FROM settings WHERE key = \?1/.test(sql)) { const v = settings.get(args[0]); return v == null ? null : { value: v }; } throw new Error('first: ' + sql); },
  async run() { if (/^INSERT INTO settings/.test(sql)) { settings.set(args[0], args[1]); return { meta: { changes: 1 } }; } throw new Error('run: ' + sql); } }; } };
const env = { DB };
const json = (b, status = 200) => ({ status, body: b });
const req = (method, body) => ({ method, json: async () => { if (body === 'bad') throw new Error('bad'); return body; } });

let n = 0, bad = 0;
const check = async (name, fn) => { try { await fn(); n++; console.log('PASS ', name); } catch (e) { bad++; console.log('FAIL ', name, '\n   ', e.message); } };

await check('the catalog: Production, Tasks, Calendar; Production has everything, assigned, mentions, comments, approvals', () => {
  assert.deepEqual(AREAS.map(a => a.id), ['production', 'tasks', 'calendar']);
  assert.deepEqual(AREAS[0].events.map(e => e.id), ['everything', 'assigned', 'mentions', 'comments', 'approvals']);
  for (const a of AREAS) assert.equal(a.events[0].id, 'everything');
  /* no dashes in any words a person reads */
  assert.doesNotMatch(JSON.stringify(AREAS), new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']'));
});

await check('nothing saved: the defaults = what reaches a person today (in the app; Slack only where Production already DMs)', async () => {
  const a = await areasFor(env, 'sam@go-mobius-digital.com');
  assert.deepEqual(a, DEFAULTS);
  for (const id of Object.keys(a)) { assert.equal(a[id].in_app, true); assert.equal(a[id].slack, id === 'production', id); }
});

await check('clean: unknown areas, events and keys dropped; everything stands alone; order follows the catalog', () => {
  const c = cleanAreas({ production: { get: ['approvals', 'nope', 'mentions', 'mentions'], slack: 1, extra: 'x' }, billing: { get: ['everything'] } });
  assert.deepEqual(c.production, { get: ['mentions', 'approvals'], in_app: true, slack: true });
  assert.equal('billing' in c, false);
  assert.deepEqual(cleanAreas({ tasks: { get: ['due', 'everything'] } }).tasks.get, ['everything']);
  assert.deepEqual(cleanAreas({ calendar: { get: [] } }).calendar.get, [], 'nothing from an area is a real choice');
});

await check('save merges per area: an area left out keeps what it had; stored by lowercased email', async () => {
  await saveAreas(env, 'Sam@Go-Mobius-Digital.com', { production: { get: ['everything'], slack: true } });
  const b = await saveAreas(env, 'sam@go-mobius-digital.com', { tasks: { get: ['due'], in_app: false } });
  assert.deepEqual(b.production, { get: ['everything'], in_app: true, slack: true }, 'production kept');
  assert.deepEqual(b.tasks, { get: ['due'], in_app: false, slack: false });
  assert.deepEqual(b.calendar, DEFAULTS.calendar);
  assert.ok(settings.has(_test.keyOf('sam@go-mobius-digital.com')));
});

await check('areaWants: the event and the place must both be on; everything covers every event', () => {
  const a = cleanAreas({ production: { get: ['everything'], slack: true }, tasks: { get: ['due'], in_app: false } });
  assert.equal(areaWants(a, 'production', 'comments', 'slack'), true);
  assert.equal(areaWants(a, 'tasks', 'due', 'in_app'), false, 'in the app switched off');
  assert.equal(areaWants(a, 'tasks', 'due', 'slack'), false, 'Slack never turned on');
  assert.equal(areaWants(a, 'calendar', 'moved', 'in_app'), false, 'not picked');
  assert.equal(areaWants(a, 'calendar', 'reminders', 'in_app'), true);
  assert.equal(areaWants(a, 'billing', 'x', 'in_app'), false);
});

await check('route: no sign in 401, a client 403, the admin token 400, a bad body 400, other paths pass by', async () => {
  const P = '/api/me/notify-areas';
  assert.equal((await handleNotifyAreas(req('GET'), env, P, null, json)).status, 401);
  assert.equal((await handleNotifyAreas(req('GET'), env, P, 'pat@client.com', json, { client: true })).status, 403);
  assert.equal((await handleNotifyAreas(req('GET'), env, P, 'admin', json)).status, 400);
  assert.equal((await handleNotifyAreas(req('PUT', 'bad'), env, P, 'sam@go-mobius-digital.com', json)).status, 400);
  assert.equal((await handleNotifyAreas(req('PUT', { nope: 1 }), env, P, 'sam@go-mobius-digital.com', json)).status, 400);
  assert.equal((await handleNotifyAreas(req('DELETE'), env, P, 'sam@go-mobius-digital.com', json)).status, 405);
  assert.equal(await handleNotifyAreas(req('GET'), env, '/api/me/prefs', 'sam@go-mobius-digital.com', json), null);
});

await check('route: GET and PUT answer the signed in person with the catalog; the body never names the person', async () => {
  const P = '/api/me/notify-areas';
  const put = await handleNotifyAreas(req('PUT', { email: 'cole@go-mobius-digital.com', areas: { calendar: { get: ['moved'], slack: true } } }), env, P, 'ravo@go-mobius-digital.com', json);
  assert.equal(put.status, 200); assert.equal(put.body.email, 'ravo@go-mobius-digital.com');
  assert.deepEqual(put.body.areas.calendar, { get: ['moved'], in_app: true, slack: true });
  assert.equal(settings.has(_test.keyOf('cole@go-mobius-digital.com')), false, 'nobody else written');
  const got = await handleNotifyAreas(req('GET'), env, P, 'ravo@go-mobius-digital.com', json);
  assert.deepEqual(got.body.areas.calendar.get, ['moved']);
  assert.equal(got.body.catalog.length, 3);
});

await check('wired: worker.js routes it, a viewer may save its own, brandguard has no client row for it', async () => {
  const fs = await import('node:fs');
  const w = fs.readFileSync(new URL('./src/worker.js', import.meta.url), 'utf8');
  assert.match(w, /path === '\/api\/me\/notify-areas'[\s\S]{0,400}handleNotifyAreas\(request, env, path, who, json, \{ client: !!cs \}\)/);
  assert.match(w, /const VIEWER_MAY = new Set\(\[[^\]]*'\/api\/me\/notify-areas'/);
  const { CLIENT_RULES } = await import('./src/brandguard.js');
  const rows = Array.isArray(CLIENT_RULES) ? CLIENT_RULES : Object.values(CLIENT_RULES || {});
  assert.equal(JSON.stringify(rows).includes('notify-areas'), false, 'closed to clients by the allowlist');
});

console.log(`\n${n} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
