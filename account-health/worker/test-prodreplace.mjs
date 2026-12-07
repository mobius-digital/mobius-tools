/* Offline checks for LOCUS REPLACES ASANA AND FRAME (2026-12-07): Locus wins a conflict in the hourly Asana sync and pushes
 * what Asana has not taken (asana-brand.js syncTasks / pushLocusEdits, prodwork.js markEdit), the brief kept on the card
 * once (getCard / keepImportedBrief), the one time Asana import (asanaimport.js: comments, attachments, briefs; dry run;
 * safe to run again), the production alerts (prodalerts.js: assigned, due, mention, Review / Ready; once; quiet hours;
 * What reaches me), and the per-brand Frame copy switch (framesync.js). In-memory SQLite, Asana / Slack / R2 mocked.
 *   node test-prodreplace.mjs      (from account-health/worker) */
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { handleBrandAsana, useFetch as asanaFetch } from './src/asana-brand.js';
import { handleProduction, setField, moveCard } from './src/production.js';
import { getCard, addComment, markEdit, editsOf, locusHolds, saveCard } from './src/prodwork.js';
import { asanaImport, isTheAd } from './src/asanaimport.js';
import { assignedAlert, moveAlert, prodAlertTick, dueScan, sendAlert, queueAlert, personOf } from './src/prodalerts.js';
import { frameSync, setFrameCopy, frameCopyOn } from './src/framesync.js';
import { quietHold } from './src/automations.js';
import { ROSTER } from './src/actions.js';

const db = new DatabaseSync(':memory:');
const bindSql = sql => { let hi = 0; return sql.replace(/\?(\d*)/g, (_, n) => { if (n) { hi = Math.max(hi, +n); return ':p' + n; } hi++; return ':p' + hi; }); };
const vals = (a, sql) => { const used = new Set([...bindSql(sql).matchAll(/:p(\d+)/g)].map(m => 'p' + m[1])); return Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v === undefined ? null : typeof v === 'boolean' ? +v : v instanceof ArrayBuffer ? Buffer.from(v) : v]).filter(([k]) => used.has(k))); };
const stmt = sql => { let args = []; const st = () => db.prepare(bindSql(sql)); return { bind(...a) { args = a; return this; }, async first() { return st().get(vals(args, sql)) || null; }, async all() { return { results: st().all(vals(args, sql)) }; }, async run() { const r = st().run(vals(args, sql)); return { meta: { changes: r.changes } }; } }; };
const R2 = new Map();
const MEDIA = { async put(key, body) { const buf = Buffer.from(body instanceof ArrayBuffer ? body : await new Response(body).arrayBuffer()); R2.set(key, buf); return { size: buf.length }; }, async get() { return null; }, async delete(k) { R2.delete(k); } };
const env = { DB: { prepare: stmt, async batch(list) { for (const s of list) await s.run(); } }, MEDIA, SESSION_SECRET: 'sek', ASANA_TOKEN: 'tok', OWNER_EMAIL: 'cole@go-mobius-digital.com' };
db.exec(`CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)`);
db.exec(`CREATE TABLE p_br_batch (id TEXT PRIMARY KEY, act_id TEXT, num TEXT, title TEXT, stage TEXT, asana_gid TEXT, asana_url TEXT, asana_section TEXT, brief_url TEXT, asset_url TEXT, brief_text TEXT,
  verdict TEXT, verdict_by TEXT, verdict_at TEXT, learning TEXT, asana_result TEXT, check_again TEXT, keep_reason TEXT, assignee_gid TEXT, asana_angle TEXT, angle_id TEXT, tagged_at TEXT, source TEXT, created_at TEXT, updated_at TEXT)`);
db.exec(`CREATE TABLE p_br_doc (act_id TEXT, line_id TEXT, key TEXT, data_json TEXT, status TEXT, source TEXT, updated_at TEXT, PRIMARY KEY (act_id, line_id, key))`);
db.exec(`CREATE TABLE p_br_angle (id TEXT PRIMARY KEY, act_id TEXT, name TEXT, status TEXT, source TEXT, note TEXT)`);
db.prepare(`INSERT INTO settings VALUES ('brandAsanaFields', ?)`).run(JSON.stringify({ workspace: 'W1', version: 2 }));
db.prepare(`INSERT INTO p_br_doc (act_id, line_id, key, data_json) VALUES ('brand_alpha', '', 'asana', ?)`).run(JSON.stringify({ project_gid: 'P1', workspace: 'W1', fields_version: 2, board_v: 1, last_sync: '2026-12-01T00:00:00.000Z' }));
const add = (id, num, title, section, gid, extra = {}) => {
  db.prepare(`INSERT INTO p_br_batch (id, act_id, num, title, stage, asana_section, asana_gid, asana_url, created_at, updated_at) VALUES (?, 'brand_alpha', ?, ?, 'production', ?, ?, ?, '2026-11-01', '2026-11-01')`).run(id, num, title, section, gid, gid ? `https://app.asana.com/0/P1/${gid}` : null);
};

const BRANDS = [{ act_id: 'brand_alpha', name: 'Alpha Golf', slack_channel: 'C_ALPHA' }];
let slack = [], asanaPuts = [], failPut = false;
const SECTIONS = [{ gid: 'S1', name: 'Creative Briefs' }, { gid: 'S2', name: 'Creative Studio' }, { gid: 'S3', name: 'Ready to Launch' }, { gid: 'S4', name: 'Analyze Results' }, { gid: 'S5', name: 'Completed Tasks' }];
let TASKS = [];
const STORIES = { T7: [
  { gid: '701', resource_subtype: 'comment_added', text: 'Can we try a gold background?', created_by: { name: 'Ahsan Khan', email: 'ahsan@go-mobius-digital.com' }, created_at: '2026-11-20T15:04:00.000Z' },
  { gid: '702', resource_subtype: 'comment_added', text: 'From Locus, Cole: already in Locus', created_by: { name: 'Cole' }, created_at: '2026-11-21T10:00:00.000Z' },
  { gid: '703', resource_subtype: 'section_changed', text: 'moved this task', created_by: { name: 'Ahsan Khan' }, created_at: '2026-11-21T11:00:00.000Z' },
  { gid: '704', resource_subtype: 'comment_added', text: 'Final is attached', created_by: { name: 'Ravo', email: 'schubertchannel123@gmail.com' }, created_at: '2026-11-22T09:30:00.000Z' }] };
const ATTACH = { T7: [
  { gid: '801', name: '70-1 Gold background.png', host: 'asana', download_url: 'https://s3.test/801', size: 2000, created_at: '2026-11-22T09:29:00.000Z' },
  { gid: '802', name: 'reference sheet.pdf', host: 'asana', download_url: 'https://s3.test/802', size: 900, created_at: '2026-11-20T09:00:00.000Z' },
  { gid: '803', name: 'Raw footage folder', host: 'gdrive', view_url: 'https://drive.google.com/drive/folders/abc', created_at: '2026-11-19T09:00:00.000Z' },
  { gid: '804', name: '70-2 huge.mov', host: 'asana', download_url: 'https://s3.test/804', size: 200 * 1024 * 1024, created_at: '2026-11-19T09:00:00.000Z' }] };
const USERS = [{ gid: 'UW', name: 'William Sampindi', email: 'william@go-mobius-digital.com' }, { gid: 'UA', name: 'Ahsan Khan', email: 'ahsan@go-mobius-digital.com' }];

/* Asana by HTTP (asana-brand.js talks to it with its own fetch) */
asanaFetch(async (url, init = {}) => {
  const u = new URL(url), p = u.pathname.replace('/api/1.0', ''), m = init.method || 'GET';
  const ok = data => new Response(JSON.stringify({ data }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  if (m === 'GET' && p === '/tasks' && u.searchParams.get('project')) return ok(TASKS);
  if (m === 'GET' && /^\/projects\/P1\/sections$/.test(p)) return ok(SECTIONS);
  if (m === 'POST' && /^\/sections\/\w+\/addTask$/.test(p)) { asanaPuts.push({ p, body: JSON.parse(init.body).data }); return ok({}); }
  if (m === 'GET' && /^\/tasks\/\w+\/stories$/.test(p)) return ok([]);
  if (m === 'GET' && p === '/users') return ok(USERS);
  if (m === 'PUT' && /^\/tasks\/\w+$/.test(p)) { if (failPut) return new Response(JSON.stringify({ errors: [{ message: 'down' }] }), { status: 500 }); const body = JSON.parse(init.body).data; asanaPuts.push({ p, body }); return ok({ gid: p.split('/')[2], notes: 'NOTES ' + (body.html_notes || '').replace(/<[^>]+>/g, '') }); }
  return ok({});
});
/* Asana through d (production routes and the import) */
const dAsana = async (e, path, init) => {
  if (init && init.method === 'PUT') { if (failPut) throw new Error('Asana 500: down'); asanaPuts.push({ p: path, body: init.body }); return { gid: 'T', notes: 'N' }; }
  if (path.startsWith('/projects/P1/sections')) return SECTIONS;
  if (path.includes('/addTask')) { asanaPuts.push({ p: path, body: init.body }); return {}; }
  if (/^\/tasks\/T7\?/.test(path)) return { gid: 'T7', html_notes: '<body><strong>Angle:</strong> Gold you never check\n<ol><li>70-1 gold background</li></ol></body>', notes: 'Angle: Gold you never check 70-1 gold background' };
  return {};
};
const dAsanaAll = async (e, path) => {
  const t = (/^\/tasks\/(\w+)\/(stories|attachments)/.exec(path) || []);
  if (t[2] === 'stories') return STORIES[t[1]] || [];
  if (t[2] === 'attachments') return ATTACH[t[1]] || [];
  if (path.startsWith('/users')) return USERS;
  return [];
};
let docReads = 0;
const d = {
  listBrands: async () => BRANDS, centralDate: () => '2026-12-07', centralHour: () => 10, asana: dAsana, asanaAll: dAsanaAll,
  readDoc: async () => { docReads++; return 'Angle: the gift\n\nWhat we are testing: three hooks on 71-1\n\nWhy: gifts sell in December, and this brief is long enough.'; },
  formatOf: () => 'Static', origin: 'https://ah.test',
  xfetch: async url => new Response(Buffer.from('BYTES-' + url.split('/').pop()), { status: 200, headers: { 'Content-Type': String(url).endsWith('801') ? 'image/png' : 'application/pdf' } }),
  slackApi: async (e, method, args) => { slack.push({ method, args }); if (method === 'users.lookupByEmail') return { ok: true, user: { id: 'U_' + args.email.split('@')[0].toUpperCase() } }; if (method === 'users.list') return { ok: true, members: [] }; return { ok: true }; },
  isAdmin: async req => !!req.headers.get('authorization'), sessionEmail: async () => 'cole@go-mobius-digital.com',
};
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });
const dms = () => slack.filter(s => s.method === 'chat.postMessage');
const row = id => ({ ...db.prepare(`SELECT * FROM p_br_batch WHERE id = ?`).get(id) });
const notices = who => db.prepare(`SELECT * FROM p_notice WHERE person_id = ? ORDER BY created_at`).all(who).map(r => ({ ...r }));
const task = (gid, name, section, extra = {}) => ({ gid, name, notes: '', html_notes: '<body></body>', completed: false, created_at: '2026-11-01T00:00:00Z', modified_at: '2026-12-07T00:00:00Z', permalink_url: `https://app.asana.com/0/P1/${gid}`, due_on: null, assignee: null, memberships: [{ project: { gid: 'P1' }, section: { name: section } }], custom_fields: [], ...extra });
const sync = async () => (await (await handleBrandAsana(new Request('https://ah.test/api/brand-asana/sync', { method: 'POST', headers: { authorization: 'Bearer x' }, body: JSON.stringify({ act: 'brand_alpha' }) }), env, '/api/brand-asana/sync', json, async () => true)).json());

let pass = 0, fail = 0;
const check = async (name, fn) => { try { await fn(); pass++; console.log('PASS ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n   ', String(e.stack || e).split('\n').slice(0, 5).join('\n    ')); } };

add('c1', '10', 'Old title', 'Creative Studio', 'T1');
add('c2', '11', 'Owner fight', 'Creative Studio', 'T2');
add('c3', '12', 'Column fight', 'Creative Studio', 'T3');
add('c4', '13', 'Asana edits still come in', 'Creative Studio', 'T4');

await check('Locus wins: a Locus edit Asana did not take is kept by the sync and pushed; an Asana-only edit still comes in', async () => {
  /* c1: the title is changed in Locus while Asana is down, so Asana never got it */
  failPut = true;
  const f = await setField(env, d, { id: 'c1', title: 'New title' }, 'cole@go-mobius-digital.com');
  failPut = false;
  assert.equal(f.asana.written, false);
  assert.deepEqual(editsOf(row('c1')).title.pushed, false, 'stamped as waiting for Asana');
  /* c2: Locus gives it to William (Asana down), Asana gives it to Ahsan: a conflict */
  failPut = true; await setField(env, d, { id: 'c2', owner: 'William' }, 'cole@go-mobius-digital.com'); failPut = false;
  /* c3: moved to Ready in Locus, the Asana move failed */
  failPut = true; const dFail = { ...d, asana: async (e, p, i) => { if (p.includes('/addTask')) throw new Error('Asana 500'); return dAsana(e, p, i); } };
  const mv = await moveCard(env, dFail, { id: 'c3', to: 'ready' }, 'cole@go-mobius-digital.com'); failPut = false;
  assert.equal(mv.asana.moved, false); assert.equal(row('c3').asana_section, 'Creative Studio');
  TASKS = [
    task('T1', '10 - Old title', 'Creative Studio', { due_on: '2026-12-20' }),                                   // Asana: same old name, a new due date
    task('T2', '11 - Owner fight', 'Creative Studio', { assignee: { gid: 'UA', name: 'Ahsan Khan' } }),            // Asana: given to Ahsan
    task('T3', '12 - Column fight', 'Analyze Results'),                                                            // Asana: moved to Analyze Results
    task('T4', '13 - Asana renamed this', 'Creative Studio', { assignee: { gid: 'UN', name: 'Noma' }, due_on: '2026-12-09' }),   // Asana only
  ];
  asanaPuts = [];
  const s = await sync();
  assert.equal(s.ok, true, JSON.stringify(s));
  const c1 = row('c1'), c2 = row('c2'), c3 = row('c3'), c4 = row('c4');
  assert.equal(c1.title, 'New title', 'the Locus title stays'); assert.equal(c1.due_on, '2026-12-20', 'the Asana due date (no Locus edit) comes in');
  assert.equal(c2.assignee_name, 'William', 'Locus wins the owner conflict');
  assert.equal(c3.board_stage, 'ready', 'Locus keeps its column'); assert.equal(c3.stage, 'production');
  assert.equal(c4.title, 'Asana renamed this'); assert.equal(c4.assignee_name, 'Noma'); assert.equal(c4.due_on, '2026-12-09');
  /* and Locus pushed what Asana did not have */
  const put = n => asanaPuts.filter(x => x.p === `/tasks/${n}`).map(x => x.body);
  assert.deepEqual(put('T1'), [{ name: '10 - New title' }]);
  assert.deepEqual(put('T2'), [{ assignee: 'UW' }], 'William\'s Asana login');
  assert.ok(asanaPuts.some(x => x.p === '/sections/S3/addTask' && x.body.task === 'T3'), 'the task follows the Locus column to Ready to Launch');
  assert.equal(editsOf(row('c1')).title.pushed, true); assert.equal(editsOf(row('c2')).owner.pushed, true);
  assert.equal(s.edits_pushed, 2);
  /* the next sync: Asana now holds Locus's values, nothing flips back */
  TASKS = [task('T1', '10 - New title', 'Creative Studio', { due_on: '2026-12-20' }), task('T2', '11 - Owner fight', 'Creative Studio', { assignee: { gid: 'UW', name: 'William Sampindi' } }), task('T3', '12 - Column fight', 'Ready to Launch'), task('T4', '13 - Asana renamed this', 'Creative Studio', { assignee: { gid: 'UN', name: 'Noma' }, due_on: '2026-12-09' })];
  asanaPuts = [];
  await sync();
  assert.equal(row('c1').title, 'New title'); assert.equal(row('c3').board_stage, 'ready'); assert.equal(row('c2').assignee_name, 'William Sampindi', 'the same person, Asana\'s full name');
  assert.equal(asanaPuts.filter(x => /^\/tasks\//.test(x.p)).length, 0, 'nothing left to push');
  /* a real Asana edit after that still comes in (the team is moving over) */
  TASKS = [task('T1', '10 - Renamed in Asana later', 'Creative Studio', { due_on: '2026-12-20', modified_at: '2026-12-08T00:00:00Z' })];
  await sync();
  assert.equal(row('c1').title, 'Renamed in Asana later');
});

await check('locusHolds: an edit not in Asana, or one made after the sync began reading, is kept; one Asana has is not', () => {
  const r = { locus_edits: JSON.stringify({ title: { at: '2026-12-07T10:00:00Z', pushed: true }, due: { at: '2026-12-01T00:00:00Z', pushed: false }, owner: { at: '2026-12-01T00:00:00Z', pushed: 'kept' } }) };
  assert.equal(locusHolds(r, 'title', '2026-12-07T09:59:00Z'), true, 'made while the sync was reading');
  assert.equal(locusHolds(r, 'title', '2026-12-07T10:01:00Z'), false);
  assert.equal(locusHolds(r, 'due', '2026-12-07T10:01:00Z'), true);
  assert.equal(locusHolds(r, 'owner', '2026-12-07T10:01:00Z'), true, 'an owner Asana has no login for stays in Locus');
  assert.equal(locusHolds(r, 'brief', null), false);
});

await check('assigned: a card given to someone tells them once (bell + Slack DM); never the person who did it; an Asana assignment is told too', async () => {
  await prodAlertTick(env, d);
  const noma = notices('molifenomaqhawe36@gmail.com');
  assert.equal(noma.length, 1, 'the sync queued Noma\'s alert, and the hourly tick sent it');
  assert.match(noma[0].title, /Card 13 "Asana renamed this" is yours/);
  assert.equal(JSON.parse(noma[0].button_json).card, 'c4');
  slack = [];
  add('c5', '14', 'Gift stills', 'Creative Briefs', null);
  await setField(env, d, { id: 'c5', owner: 'Ravo', due: '2026-12-10' }, 'cole@go-mobius-digital.com');
  const ravo = notices('schubertchannel123@gmail.com');
  assert.equal(ravo.length, 1); assert.match(ravo[0].body, /Cole gave it to you/);
  assert.equal(dms().length, 1); assert.equal(dms()[0].args.channel, 'U_SCHUBERTCHANNEL123'); assert.match(dms()[0].args.text, /Make #14/);
  await setField(env, d, { id: 'c5', owner: 'Ravo' }, 'cole@go-mobius-digital.com');
  assert.equal(notices('schubertchannel123@gmail.com').length, 1, 'no repeat');
  await setField(env, d, { id: 'c5', owner: 'Cole' }, 'cole@go-mobius-digital.com');
  assert.equal(notices('cole@go-mobius-digital.com').filter(n => /is yours/.test(n.title)).length, 0, 'never told about your own change');
  await setField(env, d, { id: 'c5', owner: 'Ravo' }, 'ahsan@go-mobius-digital.com');
  assert.equal(notices('schubertchannel123@gmail.com').length, 2, 'handed back = a new event');
});

await check('due: tomorrow, today and late are each told once; approved and archived cards and old late ones are never', async () => {
  add('d1', '20', 'Due tomorrow', 'Creative Studio', null); add('d2', '21', 'Due today', 'Creative Studio', null); add('d3', '22', 'Late 2 days', 'Creative Studio', null);
  add('d4', '23', 'Ready, due yesterday', 'Ready to Launch', null); add('d5', '24', 'Late a month', 'Creative Studio', null);
  db.exec(`UPDATE p_br_batch SET assignee_name = 'William', board_stage = 'making' WHERE id IN ('d1','d2','d3','d5')`);
  db.exec(`UPDATE p_br_batch SET assignee_name = 'William', board_stage = 'ready' WHERE id = 'd4'`);
  db.exec(`UPDATE p_br_batch SET due_on = '2026-12-08' WHERE id = 'd1'`); db.exec(`UPDATE p_br_batch SET due_on = '2026-12-07' WHERE id = 'd2'`);
  db.exec(`UPDATE p_br_batch SET due_on = '2026-12-05' WHERE id IN ('d3', 'd4')`); db.exec(`UPDATE p_br_batch SET due_on = '2026-11-05' WHERE id = 'd5'`);
  assert.equal(await dueScan(env, d, '2026-12-07'), 3);
  assert.equal(await dueScan(env, d, '2026-12-07'), 0, 'the same day again: nothing new');
  const t = await prodAlertTick(env, d);
  const w = notices('william@go-mobius-digital.com').map(n => n.title);
  assert.ok(w.some(x => /Card 20 "Due tomorrow" is due tomorrow/.test(x))); assert.ok(w.some(x => /Card 21 "Due today" is due today/.test(x))); assert.ok(w.some(x => /Card 22 "Late 2 days" is late/.test(x)));
  assert.ok(!w.some(x => /Card 2[34]/.test(x)));
  assert.ok(t.sent >= 3);
  /* the next day: card 20 is due today, card 21 went late, card 13 (Noma, due Dec 9) is due tomorrow: three new events */
  assert.equal(await dueScan(env, d, '2026-12-08'), 3);
  /* at night the scan waits (no 2am DMs) */
  const night = await prodAlertTick(env, { ...d, centralHour: () => 2, centralDate: () => '2026-12-09' });
  assert.equal(night.due, 0);
});

await check('quiet hours: the bell row at once, the DM waits for the morning and goes on the tick after', async () => {
  const h = new Date().getUTCHours();
  db.exec(`CREATE TABLE IF NOT EXISTS p_person_delivery (person_id TEXT PRIMARY KEY, org_id TEXT, tz TEXT, read_hour INTEGER, read_days TEXT, quiet_from INTEGER, quiet_to INTEGER, break_quiet_json TEXT, mode TEXT, ways_json TEXT, updated_at TEXT)`);
  db.prepare(`INSERT OR REPLACE INTO p_person_delivery (person_id, tz, read_hour, quiet_from, quiet_to, mode) VALUES ('ahsan@go-mobius-digital.com', 'UTC', ?, ?, ?, 'now')`).run((h + 1) % 24, h, (h + 1) % 24);
  assert.ok(quietHold({ tz: 'UTC', quiet_from: h, quiet_to: (h + 1) % 24, read_hour: (h + 1) % 24 }), 'quiet right now');
  slack = [];
  add('q1', '30', 'Quiet card', 'Creative Studio', null);
  const r = await assignedAlert(env, d, { id: 'q1', act_id: 'brand_alpha', num: '30', title: 'Quiet card' }, 'Ahsan', { by: 'cole@go-mobius-digital.com' });
  assert.equal(r.bell, 'sent'); assert.equal(r.slack, 'held'); assert.equal(dms().length, 0);
  assert.equal(notices('ahsan@go-mobius-digital.com').filter(n => /Card 30/.test(n.title)).length, 1);
  db.exec(`UPDATE p_prod_alert SET slack_hold = '2000-01-01T00:00:00.000Z' WHERE key = 'assigned:q1:Ahsan'`);
  db.exec(`DELETE FROM p_person_delivery`);
  await prodAlertTick(env, d);
  const ah = dms().filter(x => x.args.channel === 'U_AHSAN');
  assert.equal(ah.length, 1, 'sent once the hold passed'); assert.match(ah[0].args.text, /Make #30/);
  assert.equal(notices('ahsan@go-mobius-digital.com').filter(n => /Card 30/.test(n.title)).length, 1, 'the bell row is not written twice');
});

await check('What reaches me: Slack off for Production = the bell row only; the Assigned event off = nothing', async () => {
  slack = [];
  db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('notifyAreas:william@go-mobius-digital.com', ?)`).run(JSON.stringify({ production: { get: ['assigned', 'mentions'], in_app: true, slack: false }, saved: ['production'] }));
  add('w1', '31', 'Bell only', 'Creative Studio', null);
  const r = await assignedAlert(env, d, { id: 'w1', act_id: 'brand_alpha', num: '31', title: 'Bell only' }, 'William', { by: 'cole@go-mobius-digital.com' });
  assert.equal(r.bell, 'sent'); assert.match(r.slack, /turned off/); assert.equal(dms().length, 0);
  db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('notifyAreas:william@go-mobius-digital.com', ?)`).run(JSON.stringify({ production: { get: ['mentions'], in_app: true, slack: true }, saved: ['production'] }));
  add('w2', '32', 'Nothing', 'Creative Studio', null);
  const r2 = await assignedAlert(env, d, { id: 'w2', act_id: 'brand_alpha', num: '32', title: 'Nothing' }, 'William', { by: 'cole@go-mobius-digital.com' });
  assert.match(r2.bell, /turned off/); assert.match(r2.slack, /turned off/);
  db.exec(`DELETE FROM settings WHERE key = 'notifyAreas:william@go-mobius-digital.com'`);
  /* the owner's switch for the DM */
  db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('jobOn:prodAlertDm', '"off"')`).run();
  add('w3', '33', 'DM job off', 'Creative Studio', null);
  const r3 = await assignedAlert(env, d, { id: 'w3', act_id: 'brand_alpha', num: '33', title: 'DM job off' }, 'William', { by: 'cole@go-mobius-digital.com' });
  assert.equal(r3.bell, 'sent'); assert.match(r3.slack, /turned off/);
  db.exec(`DELETE FROM settings WHERE key = 'jobOn:prodAlertDm'`);
});

await check('mentions: @Name in a comment is one alert per comment (bell + DM), never your own @', async () => {
  slack = [];
  const out = await addComment(env, d, { id: 'c4', body: '@William can you check the hook? @Cole fyi' }, 'cole@go-mobius-digital.com', null, { wait: true });
  assert.deepEqual(out.mentions, [{ name: 'William', sent: true }], 'Cole tagged himself: not told');
  assert.equal(dms().length, 1); assert.match(dms()[0].args.text, /Answer Cole on #13/);
  assert.ok(notices('william@go-mobius-digital.com').some(n => /Cole wrote to you on card 13/.test(n.title)));
});

await check('Review asks the reviewer, Ready asks the buyer, once per move; the hand off does not write a second bell row', async () => {
  db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('automationRoles', ?)`).run(JSON.stringify({ all: { reviewer: 'ahsan@go-mobius-digital.com', buyer: 'william@go-mobius-digital.com' } }));
  slack = [];
  add('m1', '40', 'Moving card', 'Creative Studio', null);
  db.exec(`UPDATE p_br_batch SET board_stage = 'making' WHERE id = 'm1'`);
  await moveCard(env, d, { id: 'm1', to: 'review' }, 'cole@go-mobius-digital.com');
  const a = notices('ahsan@go-mobius-digital.com').filter(n => /Card 40/.test(n.title));
  assert.equal(a.length, 1); assert.match(a[0].title, /has new ads to review/); assert.deepEqual(JSON.parse(a[0].button_json), { kind: 'card', card: 'm1', for: 'reviewer' });
  assert.equal(dms().filter(x => x.args.channel === 'U_AHSAN').length, 1);
  await moveCard(env, d, { id: 'm1', to: 'review' }, 'cole@go-mobius-digital.com');
  assert.equal(notices('ahsan@go-mobius-digital.com').filter(n => /Card 40/.test(n.title)).length, 1, 'review to review is not a move');
  await moveCard(env, d, { id: 'm1', to: 'ready', alert_from: 'review', told: true }, 'cole@go-mobius-digital.com');
  assert.equal(notices('william@go-mobius-digital.com').filter(n => /Card 40/.test(n.title)).length, 0, 'told = the hand off writes the bell row');
  assert.equal(dms().filter(x => x.args.channel === 'U_WILLIAM').length, 1, 'the buyer still gets the DM');
  slack = [];
  await moveCard(env, d, { id: 'm1', to: 'making' }, 'william@go-mobius-digital.com');
  await moveCard(env, d, { id: 'm1', to: 'ready' }, 'william@go-mobius-digital.com');
  assert.equal(dms().filter(x => x.args.channel === 'U_WILLIAM').length, 0, 'the buyer moved it himself');
});

await check('the brief is kept on the card: a Google Doc brief is read once and stays; a client open never writes', async () => {
  add('b1', '71', 'Gift brief', 'Creative Briefs', null);
  db.exec(`UPDATE p_br_batch SET brief_url = 'https://docs.google.com/document/d/AAAAAAAAAAAAAAAAAAAAAAAAAA/edit' WHERE id = 'b1'`);
  docReads = 0;
  const c = await getCard(env, d, 'https://ah.test', 'b1', null, 'cole@go-mobius-digital.com');
  assert.equal(c.brief_from, 'doc'); assert.match(c.brief.html, /three hooks on 71-1/);
  const r = row('b1');
  assert.equal(r.brief_from, 'doc'); assert.ok(r.brief_json && /three hooks/.test(r.brief_text));
  const again = await getCard(env, d, 'https://ah.test', 'b1', null, 'cole@go-mobius-digital.com');
  assert.equal(docReads, 1, 'read once'); assert.equal(again.brief_from, 'locus'); assert.equal(again.card.brief_imported_from, 'doc');
  /* then it is edited in Locus like any brief */
  await saveCard(env, d, { id: 'b1', brief: { v: 2, html: '<p>Rewritten in Locus</p>', format: 'Static', sizes: [] } }, 'cole@go-mobius-digital.com');
  assert.match(row('b1').brief_text, /Rewritten in Locus/); assert.equal(editsOf(row('b1')).brief.pushed, true, 'no task, nothing to push');
});

await check('the Asana import: a dry run counts and writes nothing; the real run copies comments (author, time), the ad as a version, other files as attachments, links as a line, the brief; a rerun adds nothing', async () => {
  add('i1', '70', 'Gold you never check', 'Creative Studio', 'T7');
  db.exec(`UPDATE p_br_batch SET asana_raw = 'Angle: Gold you never check. 70-1 gold background, a long enough brief text here.' WHERE id = 'i1'`);
  const before = db.prepare(`SELECT COUNT(*) n FROM p_work_comment WHERE batch_id = 'i1'`).get().n;
  const dry = await asanaImport(env, d, { act: 'brand_alpha' }, 'cole@go-mobius-digital.com');
  assert.equal(dry.dry_run, true, 'dry run unless dry_run is false');
  assert.equal(dry.counts.comments_new, 2); assert.equal(dry.counts.attachments_new, 3); assert.equal(dry.counts.attachments_as_versions, 1); assert.equal(dry.counts.attachments_as_files, 1);
  assert.equal(dry.counts.attachments_links, 1); assert.equal(dry.counts.attachments_too_big, 1); assert.equal(dry.counts.briefs_from_asana, 1);
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM p_work_comment WHERE batch_id = 'i1'`).get().n, before, 'nothing written');
  assert.equal(R2.size, 0);
  const real = await asanaImport(env, d, { act: 'brand_alpha', dry_run: false }, 'cole@go-mobius-digital.com');
  assert.equal(real.counts.comments_new, 2); assert.deepEqual(real.errors, []);
  const cs = db.prepare(`SELECT * FROM p_work_comment WHERE batch_id = 'i1' ORDER BY created_at`).all().map(x => ({ ...x }));
  const ah = cs.find(x => x.asana_story_gid === '701');
  assert.equal(ah.author_name, 'Ahsan Khan'); assert.equal(ah.author_email, 'ahsan@go-mobius-digital.com'); assert.equal(ah.created_at, '2026-11-20 15:04:00'); assert.equal(ah.id, 'asana:701');
  assert.ok(!cs.some(x => /already in Locus/.test(x.body)), 'what Locus wrote in Asana is not copied back');
  assert.ok(cs.some(x => x.kind === 'system' && /a linked file: Raw footage folder https:\/\/drive\.google\.com/.test(x.body)));
  const fs = db.prepare(`SELECT * FROM p_work_file WHERE batch_id = 'i1' ORDER BY name`).all().map(x => ({ ...x }));
  assert.deepEqual(fs.map(f => [f.name, f.kind, f.ad, f.version, f.src]), [['70-1 Gold background.png', 'version', '70-1', 1, 'asana:801'], ['reference sheet.pdf', 'attachment', null, null, 'asana:802']]);
  assert.equal(R2.size, 2); assert.equal(fs[0].mime, 'image/png'); assert.equal(fs[0].by_name, 'Asana import');
  assert.equal(row('i1').brief_from, 'asana'); assert.match(row('i1').brief_text, /Gold you never check/);
  const rerun = await asanaImport(env, d, { act: 'brand_alpha', dry_run: false }, 'cole@go-mobius-digital.com');
  assert.equal(rerun.counts.comments_new, 0); assert.equal(rerun.counts.attachments_new, 0); assert.equal(rerun.counts.comments_already, 2); assert.equal(rerun.counts.attachments_already, 3);
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM p_work_file WHERE batch_id = 'i1'`).get().n, 2);
  /* the hourly comment pull sees the same ids and adds nothing either */
  assert.equal(isTheAd('70-1 x.png', 'image/png', '70'), true); assert.equal(isTheAd('71-1 x.png', 'image/png', '70'), false); assert.equal(isTheAd('70-1 notes.pdf', 'application/pdf', '70'), false);
});

await check('the import route is team only, pages with offset, and refuses an unknown brand', async () => {
  const call = async (body, auth = true) => { const u = new URL('https://ah.test/api/production/asana-import'); const r = await handleProduction(new Request(u, { method: 'POST', headers: new Headers(auth ? { authorization: 'Bearer x' } : {}), body: JSON.stringify(body) }), env, u, u.pathname, json, d); return { status: r.status, body: await r.json() }; };
  assert.equal((await call({ act: 'all' }, false)).status, 401);
  const one = await call({ act: 'all', limit: 1 });
  assert.equal(one.status, 200); assert.equal(one.body.counts.cards, 1); assert.equal(one.body.next_offset, 1);
  assert.equal((await call({ act: 'brand_nope' })).status, 400);
  const client = await handleProduction(new Request('https://ah.test/api/production/asana-import', { method: 'POST', headers: new Headers({ authorization: 'Bearer x' }), body: '{"act":"all"}' }), env, new URL('https://ah.test/api/production/asana-import'), '/api/production/asana-import', json, { ...d, clientScope: () => ({ ids: ['brand_alpha'], email: 'c@client.com' }) });
  assert.equal(client.status, 403);
});

await check('Frame copy: on by default; off for a brand = no Frame call and its waiting moves are dropped; the route reads and sets it', async () => {
  assert.equal(await frameCopyOn(env, 'brand_alpha'), true);
  try { db.exec(`ALTER TABLE p_br_batch ADD COLUMN frame_json TEXT`); } catch { /* framesync made it */ }
  db.exec(`UPDATE p_br_batch SET frame_json = '{"pending":["70-1"],"at":0}' WHERE id = 'i1'`);
  const u = new URL('https://ah.test/api/production/frame-copy');
  const put = await handleProduction(new Request(u, { method: 'PUT', headers: new Headers({ authorization: 'Bearer x' }), body: JSON.stringify({ act: 'brand_alpha', on: false }) }), env, u, u.pathname, json, d);
  assert.deepEqual((await put.json()).on, false);
  assert.equal(await frameCopyOn(env, 'brand_alpha'), false);
  assert.ok(!/"pending":\["/.test(row('i1').frame_json), 'its waiting Frame moves are dropped');
  assert.deepEqual(await frameSync(env, d, 'i1', ['70-1']), { skipped: 'Frame copy is off for this brand' });
  const get = await (await handleProduction(new Request(u, { headers: new Headers({ authorization: 'Bearer x' }) }), env, u, u.pathname, json, d)).json();
  assert.deepEqual(get.brands, { brand_alpha: false });
  const c = await getCard(env, d, 'https://ah.test', 'i1', null, 'cole@go-mobius-digital.com');
  assert.equal(c.card.frame_copy, false); assert.ok(Array.isArray(c.card.alerts));
  await setFrameCopy(env, 'brand_alpha', true);
  assert.equal(await frameCopyOn(env, 'brand_alpha'), true);
});

await check('personOf reads Asana full names and roster first names', () => {
  assert.equal(personOf('William Sampindi').name, 'William'); assert.equal(personOf('Nomaqhawe').name, 'Noma'); assert.equal(personOf('Stranger'), null);
  assert.ok(ROSTER.length >= 5);
});

/* ---------------- PR #558 review fixes ---------------- */
const BETA = [...BRANDS, { act_id: 'brand_beta', name: 'Beta Golf' }, { act_id: 'brand_gamma', name: 'Gamma Golf' }];
const addTo = (act, id, num, title, gid) => db.prepare(`INSERT INTO p_br_batch (id, act_id, num, title, stage, asana_section, asana_gid, asana_url, created_at, updated_at) VALUES (?, ?, ?, ?, 'production', 'Creative Studio', ?, ?, '2026-11-01', '2026-11-01')`).run(id, act, num, title, gid, `https://app.asana.com/0/P1/${gid}`);

await check('fix 1: an Asana file for an ad that already has a Locus version comes in as an attachment, never a newer version', async () => {
  addTo('brand_gamma', 'g1', '72', 'Already made in Locus', 'TG1');
  db.prepare(`INSERT INTO p_work_file (id, batch_id, act_id, kind, version, ad, r2_key, name, mime, size, by_name, created_at) VALUES ('lv1', 'g1', 'brand_gamma', 'version', 2, '72-1', 'work/x', '72-1 final.png', 'image/png', 10, 'William', '2026-12-05 10:00:00')`).run();
  ATTACH.TG1 = [
    { gid: '901', name: '72-1 old draft.png', host: 'asana', download_url: 'https://s3.test/901', size: 100, created_at: '2026-11-10T09:00:00.000Z' },
    { gid: '902', name: '72-2 new ad.png', host: 'asana', download_url: 'https://s3.test/902', size: 100, created_at: '2026-11-10T09:00:00.000Z' },
    { gid: '903', name: '72-2 second try.png', host: 'asana', download_url: 'https://s3.test/903', size: 100, created_at: '2026-11-11T09:00:00.000Z' }];
  const dG = { ...d, listBrands: async () => BETA, xfetch: async () => new Response(Buffer.from('PNG'), { status: 200, headers: { 'Content-Type': 'image/png' } }) };
  const dry = await asanaImport(env, dG, { act: 'brand_gamma' });
  assert.equal(dry.counts.attachments_as_versions, 1, 'only 72-2 (no Locus version) is a version, once'); assert.equal(dry.counts.attachments_as_files, 2);
  const real = await asanaImport(env, dG, { act: 'brand_gamma', dry_run: false });
  assert.deepEqual(real.errors, []);
  const fs = db.prepare(`SELECT name, kind, version, ad FROM p_work_file WHERE batch_id = 'g1' ORDER BY name`).all().map(x => ({ ...x }));
  assert.deepEqual(fs.map(f => [f.name, f.kind, f.version, f.ad]), [['72-1 final.png', 'version', 2, '72-1'], ['72-1 old draft.png', 'attachment', null, null], ['72-2 new ad.png', 'version', 1, '72-2'], ['72-2 second try.png', 'attachment', null, null]]);
  const cur = db.prepare(`SELECT name FROM p_work_file WHERE batch_id = 'g1' AND ad = '72-1' AND kind = 'version' ORDER BY version DESC LIMIT 1`).get();
  assert.equal(cur.name, '72-1 final.png', 'the Locus upload stays the current 72-1');
});

await check('fix 2: the download is streamed into R2 when its length is known; bigger than the cap, or no length and over 25 MB, is left in Asana', async () => {
  const { storeBody } = await import('./src/asanaimport.js');
  const MB = 1024 * 1024;
  const noWhole = (len, body) => ({ headers: new Headers(len ? { 'Content-Length': String(len) } : {}), body, async arrayBuffer() { throw new Error('read whole'); } });
  /* over 95 MB: never read */
  assert.deepEqual(await storeBody(env, 'k/huge', noWhole(96 * MB, new ReadableStream({ start(c) { c.close(); } })), 'video/mp4'), { skip: true });
  /* known length, streamed: arrayBuffer is never called, the bytes land in R2 */
  const before = globalThis.FixedLengthStream;
  globalThis.FixedLengthStream = class extends TransformStream { constructor(n) { super(); this.n = n; } };
  try {
    const bytes = Buffer.alloc(3 * MB, 7);
    const s = await storeBody(env, 'k/stream', noWhole(bytes.length, new Response(bytes).body), 'video/mp4');
    assert.equal(s.size, bytes.length); assert.equal(R2.get('k/stream').length, bytes.length);
  } finally { if (before) globalThis.FixedLengthStream = before; else delete globalThis.FixedLengthStream; }
  /* no FixedLengthStream (or no length): read whole only up to 25 MB */
  assert.deepEqual(await storeBody(env, 'k/big', noWhole(30 * MB, new ReadableStream({ start(c) { c.close(); } })), 'video/mp4'), { skip: true });
  assert.deepEqual(await storeBody(env, 'k/nolen', new Response(Buffer.alloc(26 * MB)), 'video/mp4'), { skip: true });
  assert.equal(R2.has('k/big') || R2.has('k/nolen') || R2.has('k/huge'), false);
  assert.equal((await storeBody(env, 'k/small', new Response(Buffer.from('tiny')), 'image/png')).size, 4);
});

await check('fix 3: a card\'s ids are read once (not once per comment), and a failing card stops the run with next_offset AT it', async () => {
  addTo('brand_beta', 'z1', '92', 'Many comments', 'TB1');
  addTo('brand_beta', 'z2', '91', 'File will fail', 'TB2');
  addTo('brand_beta', 'z3', '90', 'After the failure', 'TB3');
  STORIES.TB1 = Array.from({ length: 40 }, (_, i) => ({ gid: `95${i}`, resource_subtype: 'comment_added', text: `note ${i}`, created_by: { name: 'Ahsan Khan' }, created_at: '2026-11-20T15:04:00.000Z' }));
  STORIES.TB3 = [{ gid: '990', resource_subtype: 'comment_added', text: 'after', created_by: { name: 'Ravo' }, created_at: '2026-11-20T15:04:00.000Z' }];
  ATTACH.TB2 = [{ gid: '991', name: 'reference.pdf', host: 'asana', download_url: 'https://s3.test/991', size: 100, created_at: '2026-11-10T09:00:00.000Z' }];
  let down = true, reads = 0;
  const realPrepare = env.DB.prepare;
  env.DB.prepare = sql => { if (/^\s*SELECT[\s\S]*FROM p_work_(comment|file)/.test(sql)) reads++; return realPrepare(sql); };
  const dB = { ...d, listBrands: async () => BETA, xfetch: async () => down ? new Response('no', { status: 500 }) : new Response(Buffer.from('PDF'), { status: 200, headers: { 'Content-Type': 'application/pdf' } }) };
  try {
    const r1 = await asanaImport(env, dB, { act: 'brand_beta', dry_run: false });
    assert.equal(reads, 6, 'three reads a card (comments, files, versions) for the two cards it reached, whatever the comment count');
    assert.equal(db.prepare(`SELECT COUNT(*) n FROM p_work_comment WHERE batch_id = 'z1'`).get().n, 40);
    assert.equal(r1.next_offset, 1, 'next_offset points at the failing card'); assert.equal(r1.stopped_at.num, '91'); assert.match(r1.stopped_at.why, /HTTP 500/);
    assert.equal(db.prepare(`SELECT COUNT(*) n FROM p_work_comment WHERE batch_id = 'z3'`).get().n, 0, 'the card after it is not skipped past: not touched yet');
    down = false;
    const r2 = await asanaImport(env, dB, { act: 'brand_beta', dry_run: false, offset: r1.next_offset });
    assert.equal(r2.stopped_at, null); assert.equal(r2.next_offset, null);
    assert.equal(db.prepare(`SELECT COUNT(*) n FROM p_work_file WHERE batch_id = 'z2'`).get().n, 1);
    assert.equal(db.prepare(`SELECT COUNT(*) n FROM p_work_comment WHERE batch_id = 'z3'`).get().n, 1);
  } finally { env.DB.prepare = realPrepare; }
});

await check('fix 4: a column Asana can never take gives up after 3 syncs (unpushable), then Asana\'s completion comes in; waiting edits are pushed oldest first', async () => {
  add('u1', '15', 'No such section', 'Creative Studio', 'TU1');
  const dFail = { ...d, asana: async (e, p, i) => { if (p.includes('/addTask')) throw new Error('Asana 500'); return dAsana(e, p, i); } };
  await moveCard(env, dFail, { id: 'u1', to: 'ready' }, 'cole@go-mobius-digital.com');
  assert.equal(editsOf(row('u1')).column.pushed, false);
  const s3 = SECTIONS.splice(SECTIONS.findIndex(x => x.gid === 'S3'), 1);   // the board has no Ready to Launch section
  try {
    TASKS = [task('TU1', '15 - No such section', 'Creative Studio')];
    await sync(); assert.equal(editsOf(row('u1')).column.tries, 1); assert.equal(row('u1').board_stage, 'ready');
    await sync(); assert.equal(editsOf(row('u1')).column.tries, 2);
    await sync(); assert.equal(editsOf(row('u1')).column.pushed, 'unpushable');
    asanaPuts = [];
    TASKS = [task('TU1', '15 - No such section', 'Completed Tasks', { completed: true })];
    await sync();
    assert.equal(row('u1').board_stage, 'done', 'Asana\'s completion comes in again'); assert.equal(row('u1').stage, 'done');
    assert.equal(asanaPuts.filter(x => /addTask/.test(x.p)).length, 0, 'never tried again');
  } finally { SECTIONS.splice(2, 0, ...s3); }
  /* a transient Asana outage (500) does not count toward giving up */
  add('u2', '16', 'Outage', 'Creative Studio', 'TU2');
  db.exec(`UPDATE p_br_batch SET locus_edits = '{"title":{"at":"2026-12-07T10:00:00Z","pushed":false}}', updated_at = '2026-12-07 10:00:00' WHERE id = 'u2'`);
  failPut = true;
  for (let i = 0; i < 4; i++) await (await import('./src/asana-brand.js')).pushLocusEdits(env, 'brand_alpha', { project_gid: 'P1', workspace: 'W1' });
  failPut = false;
  assert.equal(editsOf(row('u2')).title.pushed, false); assert.equal(editsOf(row('u2')).title.tries, undefined);
  /* a 404 (the task is gone) does */
  const gone = async () => { throw Object.assign(new Error('Asana 404: not found'), { status: 404 }); };
  const { pushLocusEdits } = await import('./src/asana-brand.js');
  for (let i = 0; i < 3; i++) await pushLocusEdits(env, 'brand_alpha', { project_gid: 'P1', workspace: 'W1' }, { asanaFn: gone });
  assert.equal(editsOf(row('u2')).title.pushed, 'unpushable');
  /* oldest first */
  add('u3', '17', 'Newer edit', 'Creative Studio', 'TU3'); add('u4', '18', 'Older edit', 'Creative Studio', 'TU4');
  db.exec(`UPDATE p_br_batch SET locus_edits = '{"title":{"at":"2026-12-07T10:00:00Z","pushed":false}}', updated_at = '2026-12-07 12:00:00' WHERE id = 'u3'`);
  db.exec(`UPDATE p_br_batch SET locus_edits = '{"title":{"at":"2026-12-01T10:00:00Z","pushed":false}}', updated_at = '2026-12-01 10:00:00' WHERE id = 'u4'`);
  const seen = [];
  await pushLocusEdits(env, 'brand_alpha', { project_gid: 'P1', workspace: 'W1' }, { limit: 1, asanaFn: async (e, p) => { seen.push(p); return {}; } });
  assert.deepEqual(seen, ['/tasks/TU4?opt_fields=notes']);
});

await check('fix 5: a Locus edit saved while the sync is running is not overwritten by that sync', async () => {
  add('zm1', '19', 'Before', 'Creative Studio', 'TM1');
  TASKS = [task('TM1', '19 - Asana name', 'Creative Studio', { due_on: '2026-12-30' })];
  const realBatch = env.DB.batch;
  let once = false;
  env.DB.batch = async list => {
    if (!once) { once = true; db.exec(`UPDATE p_br_batch SET title = 'Typed mid sync', due_on = '2026-12-24' WHERE id = 'zm1'`); await markEdit(env, 'zm1', ['title', 'due'], true); }
    return realBatch(list);
  };
  try { await sync(); } finally { env.DB.batch = realBatch; }
  assert.equal(row('zm1').title, 'Typed mid sync'); assert.equal(row('zm1').due_on, '2026-12-24');
});

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
