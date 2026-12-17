/* Buying check-in step 2: launch from the page (src/buyinggo.js). In-memory D1 (node:sqlite). Meta is never reached:
 * the body checks, the refusals before any Meta write, the stop, the waiting read and the 5 minute timer (with a
 * stand-in turn-on) are tested. Invented brands and numbers.
 *   node --no-warnings --import ./stubwasm.mjs test-buyinggo.mjs      (from account-health/worker) */
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { goInput, goWrite, goCancel, waitingByCard, goLiveTick, ensureGo, whenText } from './src/buyinggo.js';

let n = 0;
const ok = async (name, fn) => { try { await fn(); n++; console.log('PASS ', name); } catch (e) { process.exitCode = 1; console.error('FAIL ', name, '\n  ', e.stack || e.message); } };
const DASH = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']');
const db = new DatabaseSync(':memory:');
const bindSql = sql => sql.replace(/\?(\d+)/g, (_, k) => ':p' + k);
const vals = a => Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v === undefined ? null : typeof v === 'boolean' ? +v : v]));
const stmt = sql => { let args = []; const st = () => db.prepare(bindSql(sql)); return { bind(...a) { args = a; return this; }, async first() { return st().get(vals(args)) || null; }, async all() { return { results: st().all(vals(args)) }; }, async run() { const r = st().run(vals(args)); return { success: true, meta: { changes: Number(r.changes) } }; } }; };
const env = { DB: { prepare: stmt } };
db.exec(`CREATE TABLE p_br_batch (id TEXT PRIMARY KEY, act_id TEXT, num TEXT, title TEXT, launch_on TEXT)`);
db.exec(`CREATE TABLE connections (brand_id TEXT, kind TEXT, external_id TEXT)`);
db.exec(`CREATE TABLE meta_adsets (act_id TEXT, adset_id TEXT, campaign_id TEXT, name TEXT, status TEXT)`);
db.exec(`INSERT INTO connections VALUES ('brand_north', 'meta', 'act_1'), ('brand_other', 'meta', 'act_9')`);
db.exec(`INSERT INTO meta_adsets VALUES ('act_1', '1111111', '2222222', 'Video', 'ACTIVE'), ('act_1', '3333333', '2222222', 'Old', 'PAUSED'), ('act_9', '9999999', '8888888', 'Theirs', 'ACTIVE')`);
db.exec(`INSERT INTO p_br_batch VALUES ('b1', 'brand_north', '468', 'Gift cards', null), ('b9', 'brand_other', '12', 'Theirs', null)`);
const F = 'abcdef0123456789';
const NOW = Date.parse('2026-12-17T15:00:00Z');

await ok('the body: card, a live-looking ad set id, 1 to 12 Locus files, a time in the next 14 days or none', () => {
  assert.equal(goInput({}).error, 'Which card?');
  assert.equal(goInput({ card: 'b1', adset_id: 'S1' }).error, 'Pick the ad set.');
  assert.equal(goInput({ card: 'b1', adset_id: '1111111', file_ids: [] }).error, 'Tick at least one ad.');
  assert.equal(goInput({ card: 'b1', adset_id: '1111111', file_ids: ['x'] }).error, 'One of the ticked ads is not a Locus file.');
  assert.equal(goInput({ card: 'b1', adset_id: '1111111', file_ids: Array.from({ length: 13 }, (_, i) => F.slice(0, 14) + String(i).padStart(2, '0')) }).error, 'Up to 12 ads in one go.');
  assert.match(goInput({ card: 'b1', adset_id: '1111111', file_ids: [F], at: '2026-12-17T14:00:00Z' }, NOW).error, /passed/);
  assert.match(goInput({ card: 'b1', adset_id: '1111111', file_ids: [F], at: '2027-01-17T14:00:00Z' }, NOW).error, /14 days/);
  const g = goInput({ card: 'b1', adset_id: '1111111', file_ids: [F, F], at: '2026-12-18T06:00:00Z' }, NOW);
  assert.deepEqual(g, { card: 'b1', adset: '1111111', files: [F], at: '2026-12-18T06:00:00.000Z' });
  assert.equal(goInput({ card: 'b1', adset_id: '1111111', file_ids: [F] }, NOW).at, null, 'no time = now');
});
await ok('refused before any Meta write: another brand\'s card, another brand\'s ad set, a paused ad set', async () => {
  const d = {};
  const r1 = await goWrite(env, d, 'brand_north', { card: 'b9', adset_id: '1111111', file_ids: [F] }, { who: 'cole@x' });
  assert.equal(r1.status, 404);
  const r2 = await goWrite(env, d, 'brand_north', { card: 'b1', adset_id: '9999999', file_ids: [F] }, { who: 'cole@x' });
  assert.equal(r2.body.error, 'That ad set is not one of this brand\'s.');
  const r3 = await goWrite(env, d, 'brand_north', { card: 'b1', adset_id: '3333333', file_ids: [F] }, { who: 'cole@x' });
  assert.match(r3.body.error, /"Old" is not on/);
  for (const r of [r1, r2, r3]) assert.ok(!DASH.test(r.body.error));
});
await ok('waiting turn-ons read per card; Stop cancels them and leaves nothing waiting', async () => {
  await ensureGo(env);
  const ins = (id, card, ad, at, state = 'waiting', by = 'cole@x') => db.prepare(`INSERT INTO p_checkin_golive (id, act, card_id, ad_id, ad_name, adset_id, adset_name, at, state, by_email, made_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .run(id, 'brand_north', card, ad, ad + ' | Still', '1111111', 'Video', at, state, by, '2026-12-17T15:00:00Z');
  ins('g1', 'b1', '501', '2026-12-18T06:00:00.000Z'); ins('g2', 'b1', '502', '2026-12-18T06:00:00.000Z');
  const w = await waitingByCard(env, 'brand_north');
  assert.equal(w.get('b1').n, 2);
  assert.equal(w.get('b1').at_text, whenText('2026-12-18T06:00:00.000Z'));
  assert.match(w.get('b1').at_text, /Dec 18, 12:00 AM CT$/, 'midnight Central said in Central');
  const d = {};
  const s = await goCancel(env, d, 'brand_north', { card: 'b1' }, { who: 'cole@x' });
  assert.equal(s.body.stopped, 2);
  assert.equal((await waitingByCard(env, 'brand_north')).size, 0);
  assert.equal((await goCancel(env, d, 'brand_north', { card: 'b1' }, { who: 'cole@x' })).status, 404, 'nothing left to stop');
});
await ok('the timer turns on only what is due, once, as the person who scheduled it; a failure stays on its row', async () => {
  const ins = (id, ad, at, by) => db.prepare(`INSERT INTO p_checkin_golive (id, act, card_id, ad_id, ad_name, adset_id, adset_name, at, state, by_email, made_at) VALUES (?,?,?,?,?,?,?,?,'waiting',?,?)`)
    .run(id, 'brand_north', 'b1', ad, ad, '1111111', 'Video', at, by, '2026-12-17T15:00:00Z');
  ins('g3', '601', '2026-12-18T06:00:00.000Z', 'cole@x'); ins('g4', '602', '2026-12-18T06:00:00.000Z', 'ahsan@x'); ins('g5', '603', '2026-12-19T06:00:00.000Z', 'cole@x');
  const calls = [];
  const d = { turnOn: async (e, dd, act, row, who, num) => { calls.push([act, row.ad_id, who, num]); return row.ad_id === '602' ? { error: 'Meta said no' } : { ok: true, write: 'mw_' + row.ad_id }; } };
  const early = await goLiveTick(env, d, Date.parse('2026-12-18T05:59:00Z'));
  assert.equal(early.due, 0, 'not yet');
  const r = await goLiveTick(env, d, Date.parse('2026-12-18T06:02:00Z'));
  assert.deepEqual(r, { due: 2, on: 1, failed: 1 });
  assert.deepEqual(calls, [['brand_north', '601', 'cole@x', '468'], ['brand_north', '602', 'ahsan@x', '468']]);
  const again = await goLiveTick(env, d, Date.parse('2026-12-18T06:07:00Z'));
  assert.equal(again.due, 0, 'never twice');
  const rows = Object.fromEntries(db.prepare(`SELECT id, state, write_id, error FROM p_checkin_golive WHERE id IN ('g3','g4','g5')`).all().map(x => [x.id, x]));
  assert.equal(rows.g3.state, 'on'); assert.equal(rows.g3.write_id, 'mw_601');
  assert.equal(rows.g4.state, 'error'); assert.equal(rows.g4.error, 'Meta said no');
  assert.equal(rows.g5.state, 'waiting');
});

console.log(`\nbuyinggo: ${n} passed`);
