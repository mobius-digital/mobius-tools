/* Buying check-in step 2: launch from the page (src/buyinggo.js). In-memory D1 (node:sqlite). Meta is never reached:
 * the body checks, the refusals before any Meta write, the stop, the waiting read and the 5 minute timer (with a
 * stand-in turn-on) are tested. Invented brands and numbers.
 *   node --no-warnings --import ./stubwasm.mjs test-buyinggo.mjs      (from account-health/worker) */
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { goInput, goWrite, goCancel, goRetry, goDismiss, waitingByCard, goLiveTick, ensureGo, whenText, centralIso, tonightCentral } from './src/buyinggo.js';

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
db.exec(`CREATE TABLE meta_adsets (act_id TEXT, adset_id TEXT, campaign_id TEXT, name TEXT, status TEXT, end_time TEXT)`);
db.exec(`CREATE TABLE meta_campaigns (campaign_id TEXT, status TEXT)`);
db.exec(`INSERT INTO meta_campaigns VALUES ('2222222', 'ACTIVE'), ('7777777', 'PAUSED')`);
db.exec(`INSERT INTO connections VALUES ('brand_north', 'meta', 'act_1'), ('brand_other', 'meta', 'act_9')`);
db.exec(`INSERT INTO meta_adsets VALUES ('act_1', '1111111', '2222222', 'Video', 'ACTIVE', null), ('act_1', '3333333', '2222222', 'Old', 'PAUSED', null), ('act_9', '9999999', '8888888', 'Theirs', 'ACTIVE', null), ('act_1', '4444444', '7777777', 'Asleep', 'ACTIVE', null), ('act_1', '5555555', '2222222', 'BF ended', 'ACTIVE', '2026-12-01T06:00:00Z')`);
db.exec(`INSERT INTO p_br_batch VALUES ('b1', 'brand_north', '468', 'Gift cards', null), ('b9', 'brand_other', '12', 'Theirs', null)`);
const F = 'abcdef0123456789';
const NOW = Date.parse('2026-12-17T15:00:00Z');

await ok('the body: card, a live-looking ad set id, 1 to 12 Locus files, a time in the next 14 days or none', () => {
  assert.equal(goInput({}).error, 'Which card?');
  assert.equal(goInput({ card: 'b1', adset_id: 'S1' }).error, 'Pick the ad set.');
  assert.equal(goInput({ card: 'b1', adset_id: '1111111', file_ids: [] }).error, 'Tick at least one ad.');
  assert.equal(goInput({ card: 'b1', adset_id: '1111111', file_ids: ['x'] }).error, 'One of the ticked ads is not a Locus file.');
  assert.equal(goInput({ card: 'b1', adset_id: '1111111', file_ids: Array.from({ length: 13 }, (_, i) => F.slice(0, 14) + String(i).padStart(2, '0')) }).error, 'Up to 12 ads in one go.');
  const base = { card: 'b1', adset_id: '1111111', file_ids: [F, F] };
  assert.match(goInput({ ...base, when: 'at', at_local: '2026-12-17T08:00' }, NOW).error, /passed/, '8am Central is before 9am Central now');
  assert.match(goInput({ ...base, when: 'at', at_local: '2027-01-17T08:00' }, NOW).error, /14 days/);
  assert.equal(goInput({ ...base, when: 'at' }, NOW).error, 'Pick a day and time.');
  assert.equal(goInput({ ...base, when: 'later' }, NOW).error, 'Now, tonight or a time?');
  assert.deepEqual(goInput({ ...base, when: 'at', at_local: '2026-12-18T09:30' }, NOW), { card: 'b1', adset: '1111111', files: [F], at: '2026-12-18T15:30:00.000Z' }, '9:30 AM Central in winter = 15:30 UTC');
  assert.equal(goInput({ ...base, when: 'tonight' }, NOW).at, '2026-12-18T06:00:00.000Z', 'tonight = the next 12:00 AM Central, whatever the browser clock');
  assert.equal(goInput(base, NOW).at, null, 'no time = now');
});
await ok('refused before any Meta write: another brand\'s card, another brand\'s ad set, a paused ad set', async () => {
  const d = {};
  const r1 = await goWrite(env, d, 'brand_north', { card: 'b9', adset_id: '1111111', file_ids: [F] }, { who: 'cole@x' });
  assert.equal(r1.status, 404);
  const r2 = await goWrite(env, d, 'brand_north', { card: 'b1', adset_id: '9999999', file_ids: [F] }, { who: 'cole@x' });
  assert.equal(r2.body.error, 'That ad set is not one of this brand\'s.');
  const r3 = await goWrite(env, d, 'brand_north', { card: 'b1', adset_id: '3333333', file_ids: [F] }, { who: 'cole@x' });
  assert.match(r3.body.error, /"Old" is not on/);
  const r4 = await goWrite(env, d, 'brand_north', { card: 'b1', adset_id: '4444444', file_ids: [F] }, { who: 'cole@x' });
  assert.match(r4.body.error, /campaign of "Asleep" is not on/);
  const r5 = await goWrite(env, d, 'brand_north', { card: 'b1', adset_id: '5555555', file_ids: [F] }, { who: 'cole@x' });
  assert.match(r5.body.error, /"BF ended" has ended/);
  assert.match(goInput({ card: 'b1', adset_id: '1111111', file_ids: [F], at: '2026-12-18T06:00:00Z' }, NOW).error, /out of date/, 'an old page never launches now by mistake');
  for (const r of [r1, r2, r3, r4, r5]) assert.ok(!DASH.test(r.body.error));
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
  const lived = [];
  const d = { cardLive: async (e, dd, card, who) => { lived.push([card, who]); }, turnOn: async (e, dd, act, row, who, num) => { calls.push([act, row.ad_id, who, num]); return row.ad_id === '602' ? { error: 'Meta said no' } : { ok: true, write: 'mw_' + row.ad_id }; } };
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
  assert.deepEqual(lived, [], 'a card with a failed or waiting turn-on stays on the board (Retry and Stop reachable)');
  db.exec(`UPDATE p_checkin_golive SET state = 'error_seen' WHERE id = 'g4'`); db.exec(`UPDATE p_checkin_golive SET state = 'cancelled' WHERE id = 'g5'`);
  db.prepare(`INSERT INTO p_checkin_golive (id, act, card_id, ad_id, ad_name, adset_id, adset_name, at, state, by_email, made_at) VALUES ('g6','brand_north','b1','604','604','1111111','Video','2026-12-18T06:05:00.000Z','waiting','cole@x','x')`).run();
  await goLiveTick(env, d, Date.parse('2026-12-18T06:10:00Z'));
  assert.deepEqual(lived, [['b1', 'cole@x']], 'once nothing is open, the card goes to Live');
});
await ok('nothing is silent: a failed, cut off or 6 hours late turn-on stays on the card, with Retry and Dismiss', async () => {
  db.exec(`DELETE FROM p_checkin_golive`);
  const ins = (id, ad, at, state) => db.prepare(`INSERT INTO p_checkin_golive (id, act, card_id, ad_id, ad_name, adset_id, adset_name, at, state, by_email, made_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .run(id, 'brand_north', 'b1', ad, ad + ' | Still', '1111111', 'Video', at, state, 'cole@x', '2026-12-17T15:00:00Z');
  ins('h1', '701', '2026-12-18T06:00:00.000Z', 'waiting');   // the timer was down all night
  ins('h2', '702', '2026-12-18T13:00:00.000Z', 'running');   // cut off mid-write
  const calls = [];
  const r = await goLiveTick(env, { turnOn: async (e, dd, act, row) => { calls.push(row.ad_id); return { ok: true }; }, cardLive: async () => {} }, Date.parse('2026-12-18T13:30:00Z'));
  assert.equal(r.due, 0); assert.deepEqual(calls, [], 'late and cut off rows are never turned on blindly');
  const w = (await waitingByCard(env, 'brand_north', Date.parse('2026-12-18T13:31:00Z'))).get('b1');
  assert.equal(w.n, 0); assert.equal(w.failed.length, 2);
  assert.ok(w.failed.some(f => /6 hours/.test(f.error)) && w.failed.some(f => /cut off/.test(f.error)));
  assert.equal((await goRetry(env, {}, 'brand_other', { card: 'b1' })).status, 404, 'not another brand\'s card');
  const again = await goRetry(env, {}, 'brand_north', { card: 'b1' });
  assert.equal(again.body.again, 2);
  assert.equal(db.prepare(`SELECT COUNT(*) c FROM p_checkin_golive WHERE state = 'waiting'`).get().c, 2);
  db.exec(`UPDATE p_checkin_golive SET state = 'error', error = 'Meta said no'`);
  assert.equal((await goDismiss(env, {}, 'brand_north', { card: 'b1' })).body.dismissed, 2);
  assert.equal((await waitingByCard(env, 'brand_north')).size, 0, 'dismissed = off the card');
});
await ok('Central time both ways, across daylight saving', () => {
  assert.equal(centralIso('2026-07-04T09:00'), '2026-07-04T14:00:00.000Z', 'summer = UTC-5');
  assert.equal(centralIso('2026-12-18T00:00'), '2026-12-18T06:00:00.000Z', 'winter = UTC-6');
  assert.equal(centralIso('nope'), null);
  assert.equal(tonightCentral(Date.parse('2026-12-18T05:30:00Z')), '2026-12-18T06:00:00.000Z', '11:30 PM Central: tonight is in 30 minutes');
});

console.log(`\nbuyinggo: ${n} passed`);
