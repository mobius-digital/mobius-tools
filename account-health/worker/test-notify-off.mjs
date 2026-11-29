/* Offline checks for the notifications "Off" preset (notify.js, backend one truth item 6): Off = nothing pushed, the
 * bell still records. Off with every channel on fills no cell; wants() is false for Slack, email and phone, true in
 * Locus; picking a preset again brings the old channels back; custom to Off to custom; a client's Off; an Off person
 * leaves the morning brief DM list; no bridge DM for an urgent alarm while the bell row is still written; the
 * automation sends (sendWays) send nothing; GET and PUT /api/me/delivery carry Off.
 * In-memory SQLite for D1, Slack mocked, invented people and brands.
 *   node test-notify-off.mjs      (from account-health/worker)
 */
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NOTIFY_PRESETS, CLIENT_PRESETS, catalogTypes, fillPreset, applyPreset, applyChannels, applyCell, applyBody, cleanNotify, wants, personWants, personOff, saveNotify, _resetNotify } from './src/notify.js';
import { handleAutomations, _reset } from './src/automations.js';
import { raiseAlert, _resetUrgent } from './src/urgent.js';
import { _resetFlags } from './src/jobflags.js';
import { _test as myWork } from './src/mywork.js';

let db;
const bindSql = sql => sql.replace(/\?(\d+)/g, (_, n) => ':p' + n);
const vals = (sql, a) => { const o = {}; for (const m of sql.matchAll(/\?(\d+)/g)) { const v = a[+m[1] - 1]; o['p' + m[1]] = v === undefined ? null : typeof v === 'boolean' ? +v : v; } return o; };
const prep = sql => {
  let args = [];
  const st = () => db.prepare(bindSql(sql));
  const o = { bind(...a) { args = a; return o; }, async first() { return st().get(vals(sql, args)) || null; }, async all() { return { results: st().all(vals(sql, args)) }; },
    async run() { if (!/\?\d/.test(sql)) { db.exec(sql); return { meta: {} }; } st().run(vals(sql, args)); return { meta: {} }; } };
  return o;
};
const env = { DB: { prepare: prep } };
function fresh() {
  db = new DatabaseSync(':memory:'); _reset(); _resetUrgent(); _resetNotify(); _resetFlags();
  db.exec(`CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)`);
  db.exec(`CREATE TABLE briefs (act_id TEXT, date TEXT, status TEXT, text TEXT)`);
  db.exec(`CREATE TABLE accounts (act_id TEXT PRIMARY KEY, last_error TEXT)`);
}
const setS = (k, v) => db.prepare(`INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run(k, typeof v === 'string' ? v : JSON.stringify(v));
const BRANDS = [{ act_id: 'brand_northlake_golf', name: 'Northlake Golf', tz: 'America/Chicago', active: 1 }];
const slack = [];
let session = null, client = null;
const d = {
  now: () => new Date('2026-03-11T16:00:00Z'),
  getSetting: async (e, k) => db.prepare(`SELECT value FROM settings WHERE key = ?`).get(k)?.value ?? null,
  listAccounts: async () => BRANDS,
  slackApi: async (e, method, args) => { slack.push([method, args]); return method === 'users.lookupByEmail' ? { ok: true, user: { id: 'U_' + args.email.slice(0, 3).toUpperCase() } } : { ok: true }; },
  sendEmail: async () => { slack.push(['email']); },
  isAdmin: async () => !!session, sessionEmail: async () => session, clientScope: () => client, brandsFor: async () => null,
  emailAllowed: async (e, email) => !email.endsWith('@client.example'),
  ownerEmail: 'owner@agency.example',
};
const json = (o, status = 200) => ({ status, body: o });
const call = async (method, path, body) => handleAutomations(new Request('https://x.test' + path, { method, ...(body ? { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } } : {}) }), env, path.split('?')[0], json, d);
const as = (email, c = null) => { session = email; client = c; };
let n = 0;
const ok = (name, fn) => Promise.resolve().then(fn).then(() => { n++; }, e => { console.error('FAILED: ' + name + '\n', e); process.exitCode = 1; });

const OWNER = catalogTypes({ owner: true }), CLIENT = catalogTypes({ client: true });
const ALL_ON = { slack_dm: true, email: true, push: true };
const cells = t => Object.values(t).flatMap(c => [c.slack_dm, c.email, c.push]);

await ok('Off is a preset for the team and for a client, before Custom, in plain words', () => {
  for (const list of [NOTIFY_PRESETS, CLIENT_PRESETS]) {
    const ids = list.map(p => p.id);
    assert.equal(ids[ids.length - 2], 'off');
    assert.equal(ids[ids.length - 1], 'custom');
    const off = list.find(p => p.id === 'off');
    assert.equal(off.name, 'Off');
    assert.match(off.sub, /bell still keeps everything/);
  }
  assert.ok(!OWNER.some(t => (t.presets || []).includes('off')), 'no type lists off');
});

await ok('Off with every channel on fills no cell, and wants() says no to every channel but Locus', () => {
  const nOff = cleanNotify({ preset: 'off', channels: ALL_ON }, OWNER);
  assert.equal(nOff.preset, 'off');
  assert.deepEqual(nOff.channels, ALL_ON, '"Also send to" stays stored');
  assert.ok(cells(nOff.types).every(v => v === false));
  assert.ok(cells(fillPreset(OWNER, 'off', ALL_ON)).every(v => v === false));
  for (const t of OWNER) {
    for (const c of ['slack_dm', 'email', 'push']) assert.equal(wants(nOff, t.id, c), false, `${t.id} ${c}`);
    assert.equal(wants(nOff, t.id, 'in_app'), true);
  }
  /* even a hand-made row with cells on reads false while the preset is off */
  assert.equal(wants({ preset: 'off', channels: ALL_ON, types: { morning_brief: ALL_ON } }, 'morning_brief', 'slack_dm'), false);
});

await ok('back to a preset restores the old channels; custom to Off to custom', () => {
  const start = applyChannels(OWNER, applyPreset(OWNER, cleanNotify({}, OWNER), 'everything'), { slack_dm: true, email: true });
  const off = applyPreset(OWNER, start, 'off');
  assert.ok(cells(off.types).every(v => !v));
  const back = applyPreset(OWNER, off, 'everything');
  assert.deepEqual(back.types, start.types);
  const custom = applyCell(OWNER, start, OWNER[0].id, { email: false });
  assert.equal(custom.preset, 'custom');
  const off2 = applyBody(OWNER, custom, { preset: 'off' });
  assert.equal(off2.preset, 'off');
  const custom2 = applyBody(OWNER, off2, { types: { [OWNER[0].id]: { slack_dm: true } } });
  assert.equal(custom2.preset, 'custom');
  assert.equal(wants(custom2, OWNER[0].id, 'slack_dm'), true);
});

await ok("a client's Off: no client type is pushed", () => {
  const c = cleanNotify({ preset: 'off', channels: ALL_ON }, catalogTypes({ client: true }), { client: true });
  assert.equal(c.preset, 'off');
  for (const t of CLIENT) for (const ch of ['slack_dm', 'email']) assert.equal(wants(c, t.id, ch), false);
});

await ok('an Off person leaves the morning brief DM list, the others stay', () => {
  const people = [{ name: 'Ana', email: 'ana@agency.example', slack: 'U1' }, { name: 'Bo', email: 'bo@agency.example', slack: 'U2' }];
  const on = { preset: 'urgent_brief', channels: { slack_dm: true }, types: {} };
  const saved = { 'ana@agency.example': { preset: 'off', channels: { slack_dm: true } }, 'bo@agency.example': on };
  const got = myWork.dmRecipients(['Ana', 'Bo'], people, saved).map(p => p.name);
  assert.deepEqual(got, ['Bo']);
});

await ok('an urgent alarm for an Off person: the bell row is written, no bridge DM, no copy', async () => {
  fresh(); slack.length = 0;
  setS('alarmDm', 'on');
  as('owner@agency.example'); await call('GET', '/api/me/delivery');   // makes the table
  slack.length = 0;
  await saveNotify(env, 'owner@agency.example', cleanNotify({ preset: 'off', channels: ALL_ON }, OWNER));
  assert.equal(await personOff(env, 'owner@agency.example'), true);
  const r = await raiseAlert(env, d, { type: 'account_blocked', thing: 'brand_northlake_golf', brand_id: 'brand_northlake_golf', title: 'Northlake Golf ad account is blocked', body: 'Meta stopped the account.', now: '2026-03-11T16:00:00Z' });
  const bell = db.prepare(`SELECT person_id, ntype FROM p_notice`).all();
  assert.ok(bell.some(x => x.ntype === 'account_blocked'), 'the bell keeps it');
  assert.ok(!slack.some(([m]) => m === 'chat.postMessage'), `no DM: ${JSON.stringify(slack)}`);
  assert.ok(JSON.stringify(r).includes('person off') || !JSON.stringify(r).includes('"bridge":true'), JSON.stringify(r));
  /* the same alarm for someone not on Off still gets the bridge DM (the path is unchanged for them) */
  fresh(); slack.length = 0; setS('alarmDm', 'on');
  as('owner@agency.example'); await call('GET', '/api/me/delivery'); slack.length = 0;
  await raiseAlert(env, d, { type: 'account_blocked', thing: 'brand_northlake_golf', brand_id: 'brand_northlake_golf', title: 'Northlake Golf ad account is blocked', body: 'Meta stopped the account.', now: '2026-03-11T16:00:00Z' });
  assert.ok(slack.some(([m]) => m === 'chat.postMessage'), 'the bridge DM still goes to a person not on Off');
});

await ok('personWants is false for an Off person on every channel that leaves Locus', async () => {
  fresh();
  as('owner@agency.example'); await call('GET', '/api/me/delivery');
  await saveNotify(env, 'owner@agency.example', cleanNotify({ preset: 'off', channels: ALL_ON }, OWNER));
  for (const t of OWNER) {
    assert.equal(await personWants(env, d, 'owner@agency.example', t.id, 'slack_dm'), false);
    assert.equal(await personWants(env, d, 'owner@agency.example', t.id, 'email'), false);
    assert.equal(await personWants(env, d, 'owner@agency.example', t.id, 'in_app'), true);
  }
});

await ok('GET and PUT /api/me/delivery carry Off, and leaving it brings the channels back', async () => {
  fresh(); as('owner@agency.example');
  const g0 = await call('GET', '/api/me/delivery');
  assert.equal(g0.status, 200);
  assert.ok(JSON.stringify(g0.body).includes('"off"'), 'the catalog lists Off');
  await call('PUT', '/api/me/delivery', { notify: { preset: 'everything', channels: { slack_dm: true, email: true } } });
  const p = await call('PUT', '/api/me/delivery', { notify: { preset: 'off' } });
  assert.equal(p.status, 200, JSON.stringify(p.body));
  const g1 = await call('GET', '/api/me/delivery');
  const nf = g1.body.notify || (g1.body.delivery && g1.body.delivery.notify);
  assert.equal(nf.preset, 'off');
  assert.equal(nf.channels.slack_dm, true);
  assert.ok(cells(nf.types).every(v => !v));
  await call('PUT', '/api/me/delivery', { notify: { preset: 'everything' } });
  const g2 = await call('GET', '/api/me/delivery');
  const n2 = g2.body.notify || (g2.body.delivery && g2.body.delivery.notify);
  assert.equal(n2.preset, 'everything');
  assert.ok(cells(n2.types).some(v => v), 'the old channels are back');
});

await ok('the automation sends (sendWays) send nothing for an Off person', () => {
  const src = readFileSync(new URL('./src/automations.js', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('async function sendWays'), src.indexOf('/* ---------------- who is told'));
  assert.match(body, /personOff\(env, email\)/, 'sendWays asks personOff first');
});

await ok('every DM Locus starts on its own (dmPerson: the War Room check-ins, the morning line) stops for an Off person; a button press still sends', async () => {
  fresh(); as('off@agency.example'); await call('GET', '/api/me/delivery');   // makes the table
  const { dmPerson } = await import('./src/morning.js');
  await saveNotify(env, 'off@agency.example', cleanNotify({ preset: 'off', channels: ALL_ON }, OWNER));
  slack.length = 0;
  const r = await dmPerson(env, d, 'off@agency.example', { text: 'Where we stand' });
  assert.equal(r.ok, false);
  assert.equal(r.off, true);
  assert.ok(!slack.some(([m]) => m === 'chat.postMessage'), 'nothing posted');
  const a = await dmPerson(env, d, 'off@agency.example', { text: 'the line you asked for' }, { asked: true });
  assert.equal(a.ok, true, 'a button press still sends');
  const on = await dmPerson(env, d, 'on@agency.example', { text: 'Where we stand' });
  assert.equal(on.ok, true, 'a person not on Off still gets it');
  for (const f of ['./src/actions.js', './src/socialpost.js', './src/sitereview.js']) assert.match(readFileSync(new URL(f, import.meta.url), 'utf8'), /personOff\(env/, f + ' asks personOff');
});

await ok('no em or en dashes in notify.js or this test', () => {
  const D = new RegExp(`[${String.fromCharCode(8211, 8212)}]`);
  for (const f of ['./src/notify.js', './test-notify-off.mjs']) assert.ok(!D.test(readFileSync(new URL(f, import.meta.url), 'utf8')), f);
});

if (!process.exitCode) console.log(`test-notify-off: ${n} checks passed`);
else console.log('test-notify-off: FAILED');
