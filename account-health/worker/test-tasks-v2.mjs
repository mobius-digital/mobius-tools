/* Offline checks for TASKS + CHECK-IN v2 (2026-12-15, docs/handoffs/tasks-checkin-v2.md): the plan is the task list
 * (picked tasks get the day as due date, typed lines become tasks), re-posting edits the thread message, the wrap-up
 * ticks done and rolls the rest to the next workday, tomorrow opens at 3pm, the board posts at 12am Central and
 * carries plans made before it, a hand-off DMs the new owner, the workload reads Locus tasks.
 * In-memory SQLite (node:sqlite), Slack mocked.   node test-tasks-v2.mjs   (from account-health/worker) */
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { addAction, listActions, handleActions } from './src/actions.js';
import { planFromLocus, wrapFromLocus, planDays, nextWorkday, checkinTick, plansToday } from './src/checkin.js';
import { workloadLocus } from './src/agency.js';

const db = new DatabaseSync(':memory:');
const bindSql = sql => sql.replace(/\?(\d+)/g, (_, n) => ':p' + n);
const vals = a => Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v === undefined ? null : typeof v === 'boolean' ? +v : v]));
const stmt = sql => { let args = []; const st = () => db.prepare(bindSql(sql)); return { bind(...a) { args = a; return this; }, async first() { return st().get(vals(args)) || null; }, async all() { return { results: st().all(vals(args)) }; }, async run() { st().run(vals(args)); return { success: true }; } }; };
const env = { DB: { prepare: stmt } };
db.exec(`CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)`);
db.exec(`CREATE TABLE brands (id TEXT, name TEXT, status TEXT, legacy_key TEXT)`);
db.exec(`CREATE TABLE brand_alias (alias TEXT, brand_id TEXT)`);
db.exec(`CREATE TABLE connections (brand_id TEXT, kind TEXT, external_id TEXT, label TEXT, config_json TEXT)`);
db.exec(`INSERT INTO brands VALUES ('brand_alpha', 'Alpha Golf', 'active', NULL)`);
const getS = async (e, k) => (db.prepare(`SELECT value FROM settings WHERE key = ?`).get(k) || {}).value ?? null;
const putS = async (e, k, v) => { db.prepare(`INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run(k, String(v)); };

let today = '2026-12-15', hour = 10;   // a Tuesday
const posts = [], updates = [], dms = [];
let ts = 0;
const d = {
  centralDate: () => today, centralHour: () => hour, getSetting: getS, putSetting: putS,
  listBrands: async () => [{ act_id: 'brand_alpha', name: 'Alpha Golf' }],
  slackApi: async (e, method, body) => {
    if (method === 'users.lookupByEmail') return body.email === 'ahsan@go-mobius-digital.com' ? { ok: true, user: { id: 'U06K732S4BD' } } : { ok: false, error: 'users_not_found' };
    if (method === 'chat.update') { updates.push(body); return { ok: true }; }
    if (method === 'chat.postMessage') { const t = `${++ts}.0`; (String(body.channel).startsWith('U') ? dms : posts).push({ ...body, ts: t }); return { ok: true, ts: t, channel: body.channel }; }
    return { ok: true };
  },
  isAdmin: async () => true, sessionEmail: async () => 'cole@go-mobius-digital.com', clientScope: () => null,
};
const AHSAN = 'U06K732S4BD';
const json = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } });
let n = 0, bad = 0;
const check = async (name, fn) => { try { await fn(); n++; console.log('PASS ', name); } catch (e) { bad++; console.log('FAIL ', name, '\n   ', e.stack.split('\n').slice(0, 3).join('\n   ')); } };

await check('workdays: next workday skips the weekend; tomorrow opens at 3pm and all weekend', async () => {
  assert.equal(nextWorkday('2026-12-15'), '2026-12-16');
  assert.equal(nextWorkday('2026-12-18'), '2026-12-21');
  assert.deepEqual(planDays('2026-12-15', 14), { today: '2026-12-15', tomorrow: '2026-12-16', can_plan_tomorrow: false });
  assert.equal(planDays('2026-12-15', 15).can_plan_tomorrow, true);
  assert.deepEqual(planDays('2026-12-19', 9), { today: '2026-12-19', tomorrow: '2026-12-21', can_plan_tomorrow: true });
});

let t1, t2, t3;
await check('the board posts at 12am Central on a workday', async () => {
  hour = 0;
  const r = await checkinTick(env, d);
  assert.equal(r.day, 'posted');
  assert.equal(posts.length, 1);
  assert.ok(posts[0].blocks.some(b => b.type === 'actions' && b.elements.some(x => x.url && /#\/agency\/all\/tasks\/index$/.test(x.url))), 'Plan in Locus link');
  hour = 10;
});

await check('plan from tasks: picked tasks get the day, typed lines become tasks, one thread post', async () => {
  t1 = await addAction(env, { act: 'brand_alpha', text: 'Brief batch 16', owner: 'Ahsan', due: '' });
  t2 = await addAction(env, { act: 'brand_alpha', text: 'Recut the hook', owner: 'Ahsan', due: '2026-12-10' });   // late
  t3 = await addAction(env, { act: 'brand_alpha', text: 'Not mine', owner: 'Noma', due: '' });
  const before = posts.length;
  const row = await planFromLocus(env, d, { uid: AHSAN, tasks: [t1.id, t2.id, t3.id], text: 'Call the client\n- Load 4 ads' });
  assert.equal(row.state, 'plan');
  assert.deepEqual(row.items, ['Brief batch 16', 'Recut the hook', 'Call the client', 'Load 4 ads']);
  assert.equal(row.task_ids.length, 4);
  const open = await listActions(env, { act: 'all', status: 'open' });
  const by = id => open.find(r => r.id === id);
  assert.equal(by(t1.id).due, '2026-12-15', 'undated task gets today');
  assert.equal(by(t2.id).due, '2026-12-10', 'a late task keeps its date');
  assert.equal(by(t3.id).due, '', 'someone else\'s task is untouched');
  assert.equal(open.filter(r => r.source === 'checkin' && r.owner === 'Ahsan' && r.due === '2026-12-15').length, 2);
  assert.equal(posts.length, before + 1);
  assert.equal(posts.at(-1).thread_ts, posts[0].ts);
});

await check('posting again edits the same thread message, no second post', async () => {
  const before = posts.length, u = updates.length;
  const row = await planFromLocus(env, d, { uid: AHSAN, tasks: [t1.id] });
  assert.deepEqual(row.items, ['Brief batch 16']);
  assert.equal(posts.length, before);
  assert.ok(updates.slice(u).some(x => x.ts === posts[1].ts), 'chat.update on the plan message');
});

await check('tomorrow: refused before 3pm, allowed after; stored with no post until the board is up', async () => {
  await assert.rejects(planFromLocus(env, d, { uid: AHSAN, text: 'Tomorrow thing', date: '2026-12-16' }), /from 3pm/);
  await assert.rejects(planFromLocus(env, d, { uid: AHSAN, text: 'x', date: '2026-12-20' }), /next workday/);
  hour = 16;
  const before = posts.length;
  const row = await planFromLocus(env, d, { uid: AHSAN, text: 'Tomorrow thing', date: '2026-12-16' });
  assert.equal(row.state, 'plan');
  assert.equal(posts.length, before, 'no board tomorrow yet: nothing posted');
  const tasks = (await listActions(env, { act: 'all', status: 'open' })).filter(r => r.text === 'Tomorrow thing');
  assert.equal(tasks[0].due, '2026-12-16');
});

await check('wrap-up: ticked tasks done, the rest roll to the next workday, said in the thread', async () => {
  const row0 = (await plansToday(env, d, { date: today })).people.find(p => p.uid === AHSAN);
  await planFromLocus(env, d, { uid: AHSAN, tasks: [t1.id, t2.id] });
  const before = posts.length;
  const r = await wrapFromLocus(env, d, { uid: AHSAN, done: [t1.id] });
  assert.equal(r.rolled, 1);
  assert.deepEqual([r.row.wrap.done, r.row.wrap.of], [1, 2]);
  const open = await listActions(env, { act: 'all', status: 'open' });
  assert.ok(!open.some(x => x.id === t1.id), 't1 done');
  assert.equal(open.find(x => x.id === t2.id).due, '2026-12-16', 'late t2 rolled to tomorrow');
  assert.equal(posts.length, before + 1);
  assert.match(posts.at(-1).blocks[0].text.text, /1 of 2 done\. 1 moved to Wed Dec 16/);
  assert.ok(row0);
});

await check('at midnight the next board posts and carries the plan made at 4pm', async () => {
  today = '2026-12-16'; hour = 0;
  const before = posts.length;
  await checkinTick(env, d);
  const mine = posts.slice(before);
  assert.equal(mine.length, 2, 'board + the stored plan');
  assert.equal(mine[1].thread_ts, mine[0].ts);
  assert.match(JSON.stringify(mine[1].blocks), /Tomorrow thing/);
  await checkinTick(env, d);
  assert.equal(posts.length, before + 2, 'not posted twice');
  hour = 10;
});

await check('the open hour can move (checkinOpenHour = 5): nothing at 2am', async () => {
  await putS(env, 'checkinOpenHour', '5');
  today = '2026-12-17'; hour = 2;
  const before = posts.length;
  await checkinTick(env, d);
  assert.equal(posts.length, before);
  await putS(env, 'checkinOpenHour', '0');
  today = '2026-12-16'; hour = 10;
});

const call = (path, body) => handleActions(new Request('https://x' + path, { method: 'POST', body: JSON.stringify(body) }), env, new URL('https://x' + path), path, json, d).then(r => r.json());
await check('hand-off: a task given to someone else DMs them once; your own task does not', async () => {
  const before = dms.length;
  const a = await call('/api/actions', { text: 'Send the offer sheet', owner: 'Ahsan', due: '2026-12-17', act: 'brand_alpha' });
  assert.equal(a.dm, 'sent');
  assert.equal(dms.length, before + 1);
  assert.match(dms.at(-1).text, /Cole gave you a task for Alpha Golf: Send the offer sheet, due Thu, Dec 17/);
  assert.match(JSON.stringify(dms.at(-1).blocks), /#\/agency\/all\/tasks\/index\?item=ac_/);
  const mine = await call('/api/actions', { text: 'My own thing', owner: 'Cole', due: '' });
  assert.equal(mine.dm, 'skipped');
  const same = await call('/api/actions/edit', { id: a.item.id, due: '2026-12-18' });
  assert.equal(same.dm, 'skipped', 'a date change alone is not a hand-off');
  await putS(env, 'jobOn:assignDm', 'off');
  const off = await call('/api/actions', { text: 'Quiet', owner: 'Ahsan' });
  assert.equal(off.dm, 'skipped');
  await putS(env, 'jobOn:assignDm', 'on');
});

await check('workload reads Locus tasks: late, this week, no date, not assigned', async () => {
  await addAction(env, { text: 'Nobody has this', owner: '', due: '2026-12-16' });
  const w = await workloadLocus(env, { today });
  assert.equal(w.source, 'locus');
  const ahsan = w.people.find(p => p.name === 'Ahsan');
  assert.ok(ahsan.n >= 3);
  assert.ok(ahsan.days['2026-12-16'].some(t => t.name === 'Recut the hook'));
  const noma = w.people.find(p => p.name === 'Noma');
  assert.ok(noma.undated.some(t => t.name === 'Not mine'));
  assert.ok(w.people.find(p => p.key === 'none').days['2026-12-16'].some(t => t.name === 'Nobody has this'));
  assert.match(ahsan.days['2026-12-16'][0].url, /#\/agency\/all\/tasks\/index\?item=/);
});

console.log(`\n${n} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
