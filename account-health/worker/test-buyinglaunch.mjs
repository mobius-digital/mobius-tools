/* Buying check-in, launching and creative (src/buyinglaunch.js) + the launch date at Ready (prodwork.js readyLaunch).
 * In-memory D1 (node:sqlite). The day read and the calls engine are handed in as fixtures; Meta, Slack and Asana are never
 * reached (no asana dep, so a brief is a Locus card). Invented brands and numbers.
 *   node --no-warnings --import ./stubwasm.mjs test-buyinglaunch.mjs      (from account-health/worker) */
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { buildLaunch, handleLaunchPost, launchModel, creativeModel, stateOf, dayLabel, _resetLaunch, ownerFor, teamText, ruleRead } from './src/buyinglaunch.js';
import { nextFreeDay, readyLaunch } from './src/prodwork.js';

let n = 0, bad = 0;
const ok = async (name, fn) => { try { await fn(); n++; console.log('PASS ', name); } catch (e) { bad++; process.exitCode = 1; console.error('FAIL ', name, '\n  ', e.stack || e.message); } };
const DASH = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']');

const db = new DatabaseSync(':memory:');
const bindSql = sql => sql.replace(/\?(\d+)/g, (_, k) => ':p' + k);
const vals = a => Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v === undefined ? null : typeof v === 'boolean' ? +v : v]));
const stmt = sql => { let args = []; const st = () => db.prepare(bindSql(sql)); return { bind(...a) { args = a; return this; }, async first() { return st().get(vals(args)) || null; }, async all() { return { results: st().all(vals(args)) }; }, async run() { st().run(vals(args)); return { success: true }; } }; };
const env = { DB: { prepare: stmt } };
const TODAY = '2026-12-11';   // a Friday

db.exec(`CREATE TABLE p_br_batch (id TEXT PRIMARY KEY, act_id TEXT, num TEXT, title TEXT, stage TEXT, asana_gid TEXT, asana_url TEXT, asana_section TEXT, brief_url TEXT, asset_url TEXT, brief_text TEXT, verdict TEXT, asana_result TEXT, assignee_gid TEXT, assignee_name TEXT, due_on TEXT, board_stage TEXT, board_at TEXT, source TEXT, created_at TEXT, updated_at TEXT)`);
db.exec(`CREATE TABLE p_br_doc (act_id TEXT, line_id TEXT, key TEXT, data_json TEXT)`);
db.exec(`CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)`);
db.exec(`CREATE TABLE connections (brand_id TEXT, kind TEXT, external_id TEXT)`);
db.exec(`CREATE TABLE meta_campaigns (act_id TEXT, campaign_id TEXT, name TEXT, objective TEXT, status TEXT, daily_budget REAL)`);
db.exec(`CREATE TABLE meta_adsets (act_id TEXT, adset_id TEXT, campaign_id TEXT, name TEXT, status TEXT, daily_budget REAL, start_time TEXT, end_time TEXT)`);
db.exec(`CREATE TABLE ads (ad_id TEXT, act_id TEXT, campaign_id TEXT, adset_id TEXT, name TEXT)`);
db.exec(`CREATE TABLE p_launch (act TEXT, batch_id TEXT, adset_id TEXT, adset_name TEXT, at TEXT)`);
db.exec(`INSERT INTO connections VALUES ('brand_north', 'meta', 'act_1'), ('brand_other', 'meta', 'act_9')`);
db.exec(`INSERT INTO meta_campaigns VALUES ('act_1', 'C1', 'Holiday', 'SALES', 'ACTIVE', 300), ('act_1', 'C2', 'Testing ABO', 'SALES', 'ACTIVE', null), ('act_1', 'C3', 'Old', 'SALES', 'PAUSED', 50), ('act_9', 'C9', 'Other brand', 'SALES', 'ACTIVE', 100)`);
db.exec(`INSERT INTO meta_adsets VALUES ('act_1', 'S1', 'C1', 'Video', 'ACTIVE', null, null, '2026-12-14T23:59:00-0600'), ('act_1', 'S2', 'C2', 'Stills', 'ACTIVE', 60, null, null), ('act_1', 'S3', 'C3', 'Gone', 'PAUSED', null, null, null), ('act_9', 'S9', 'C9', 'Theirs', 'ACTIVE', 50, null, null)`);
db.exec(`INSERT INTO ads VALUES ('A1', 'act_1', 'C1', 'S1', '401 A | Still'), ('A2', 'act_1', 'C1', 'S1', '402 B | UGC')`);
const add = (id, num, title, o = {}) => db.prepare(`INSERT INTO p_br_batch (id, act_id, num, title, stage, board_stage, assignee_name, due_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '2026-12-01')`)
  .run(id, o.act || 'brand_north', num, title, o.stage || 'production', o.board || null, o.who || null, o.due || null);
add('b1', '456', 'Gift guide stills', { board: 'brief', who: 'William', due: '2026-12-11' });
add('b2', '457', 'Holiday UGC', { board: 'making', who: 'Ana', due: '2026-12-09' });
add('b3', '458', 'Order by Dec 17', { board: 'ready', who: 'William' });
add('b4', '459', 'Stocking stuffers', { board: 'ready' });
add('b5', '460', 'Live one', { board: 'live' });
add('b6', '461', 'Archived', { board: 'done', stage: 'done' });
add('b7', '462', 'Review me', { board: 'review', due: '2026-12-12' });
add('x1', '9', 'Other brand card', { act: 'brand_other', board: 'ready' });

const BRANDS = [{ act_id: 'brand_north', name: 'Northlake Golf' }, { act_id: 'brand_other', name: 'Copper Kettle' }];
/* the day read: tree with ids + the creative read (names only), shaped like buyingcheckin.js buildDay */
const DAY = {
  goal_cpa: 30,
  campaigns: [
    { id: 'C1', name: 'Holiday', sets: [{ id: 'S1', name: 'Video', d7: { spend: 1000, sales: 30 }, ads: [
      { id: 'A1', name: '401 A | Still', y: { spend: 200, sales: 8 }, d3: { spend: 400, sales: 16, cpa: 25 }, d7: { spend: 900, sales: 30, cpa: 30 }, live: true },
      { id: 'A2', name: '402 B | UGC', y: { spend: 10 }, d7: { spend: 100, sales: 0 }, live: true } ] }] },
    { id: 'C2', name: 'Testing ABO', sets: [{ id: 'S2', name: 'Stills', d7: { spend: 200, sales: 2 }, ads: [
      { id: 'A3', name: '410 A | Still', y: { spend: 30 }, d7: { spend: 120, sales: 1, cpa: 120 }, live: true },
      { id: 'A4', name: '410 B | Still', y: { spend: 20 }, d7: { spend: 80, sales: 1, cpa: 80 }, live: true } ] }] },
  ],
  creative: {
    winners: [{ id: 'A1', name: '401 A | Still', campaign: 'Holiday', adset: 'Video', d7: { spend: 900, sales: 30, cpa: 30 } },
      { id: 'A9', name: 'Still waiting', wait: true, d7: { spend: 50, sales: 3, cpa: 16 } }],
    tired: [{ id: 'A2', name: '402 B | UGC', tired: { drop: 0.3, freq_from: 1.8, freq_to: 2.6 } }],
  },
};
const CALLS = { calls: [{ id: 'call:C2', kind: 'fix', campaign: { id: 'C2', name: 'Testing ABO', type: 'ABO' }, line: 'It needs new ads.', reads: { d3: { spend: 140, sales: 1, cpa: 140 } }, cards: ['457'] }] };
let today = TODAY;
const d = { centralDate: () => today, listAccounts: async () => BRANDS, launchDay: async () => DAY, launchCalls: async () => CALLS };

await ok('the day label and the free launch day', () => {
  assert.equal(dayLabel('2026-12-11'), 'Fri 11');
  assert.equal(nextFreeDay('2026-12-11', new Set()), '2026-12-11');
  assert.equal(nextFreeDay('2026-12-11', new Set(['2026-12-11', '2026-12-12'])), '2026-12-13');
});

await ok('launch part: one row per open batch, stages, late, sub, line, Ready can launch', async () => {
  _resetLaunch();
  const p = await buildLaunch(env, d, 'brand_north', {});
  assert.equal(p.part, 'launch'); assert.equal(p.today, TODAY);
  assert.deepEqual(p.rows.map(r => r.n).sort(), [456, 457, 458, 459, 462], 'no live, archived or other brand cards');
  const by = Object.fromEntries(p.rows.map(r => [r.n, r]));
  assert.equal(by[456].stage, 'Brief'); assert.equal(by[456].late, false, 'due today is not late');
  assert.equal(by[457].stage, 'Making'); assert.equal(by[457].late, true);
  assert.equal(by[462].stage, 'Review');
  assert.equal(by[458].stage, 'Ready'); assert.equal(by[458].can_launch, true); assert.equal(by[456].can_launch, false);
  assert.equal(by[456].sub, 'No ads yet, William'); assert.equal(by[459].sub, 'No ads yet, Nobody on it');
  assert.equal(p.rows[0].stage, 'Ready', 'Ready first');
  assert.equal(p.line, '2 batches are ready to launch today. 1 batch is late. 5 have no launch date.');
  assert.deepEqual(p.targets.map(t => t.text), ['Holiday › Video', 'Testing ABO › Stills'], 'live ad sets of this brand only');
  assert.equal(by[458].goes, null, 'no destination and no past launch: nothing guessed');
  assert.deepEqual(p.errors, []);
  assert.ok(!DASH.test(JSON.stringify(p)));
});

await ok('7 day strip: launches, maker due and an ad set end', async () => {
  db.prepare(`UPDATE p_br_batch SET launch_on = '2026-12-13' WHERE id = 'b4'`).run();
  const p = await buildLaunch(env, d, 'brand_north', {});
  assert.equal(p.days.length, 7);
  assert.equal(p.days[0].label, 'Fri 11'); assert.equal(p.days[0].today, true);
  assert.deepEqual(p.days[0].items, ['456 due from the maker']);
  assert.deepEqual(p.days[1].items, ['462 due from the maker']);
  assert.deepEqual(p.days[2].items, ['459 launches']);
  assert.deepEqual(p.days[3].items, ['Holiday › Video ends']);
  assert.equal(p.rows.find(r => r.n === 459).stage, 'Scheduled');
  assert.match(p.line, /^1 batch is ready to launch today\./);
});

await ok('goes: stored on the card, else a guess from the last Locus launch, said as a guess', async () => {
  db.exec(`INSERT INTO p_launch VALUES ('brand_north', 'zz', 'S2', 'Stills', '2026-12-10T10:00:00Z')`);
  let p = await buildLaunch(env, d, 'brand_north', {});
  const g = p.rows.find(r => r.n === 458).goes;
  assert.equal(g.adset_id, 'S2'); assert.equal(g.guessed, true); assert.equal(g.text, 'Testing ABO › Stills');
  db.prepare(`UPDATE p_br_batch SET goes_campaign_id = 'C1', goes_adset_id = 'S1' WHERE id = 'b3'`).run();
  p = await buildLaunch(env, d, 'brand_north', {});
  const s = p.rows.find(r => r.n === 458).goes;
  assert.deepEqual([s.adset_id, s.guessed, s.text], ['S1', false, 'Holiday › Video']);
});

await ok('a winner whose name has a date or sale asks for a no-date version', () => {
  const day = { goal_cpa: 30, creative: { winners: [{ id: 'A9', name: '334-8 | Order by Dec 16', d7: { sales: 9, cpa: 20 } }] }, campaigns: [] };
  const c = creativeModel({ today: TODAY, day, engine: null, answers: [], cards: [] });
  assert.equal(c.winners[0].dated, true); assert.match(c.winners[0].line, /without it/);
  const plain = creativeModel({ today: TODAY, day: { ...day, creative: { winners: [{ id: 'A8', name: '401 A | Still', d7: { sales: 9, cpa: 20 } }] } }, engine: null, answers: [], cards: [] });
  assert.equal(plain.winners[0].dated, false);
});

await ok('a card that went live from Locus on or after its launch day is not "missed" (349, 12-18)', async () => {
  db.prepare(`UPDATE p_br_batch SET launch_on = '2026-12-09' WHERE id = 'b3'`).run();
  let p = await buildLaunch(env, d, 'brand_north', {});
  assert.match(p.days[0].items.join(' '), /458 missed its launch day/);
  db.exec(`INSERT INTO p_launch VALUES ('brand_north', 'b3', 'S1', 'Video', '2026-12-09T15:00:00Z')`);
  p = await buildLaunch(env, d, 'brand_north', {});
  assert.ok(!/458 missed/.test(p.days[0].items.join(' ')), 'launched on its day');
  assert.equal(p.rows.find(r => r.n === 458).launched_on, '2026-12-09');
  db.prepare(`DELETE FROM p_launch WHERE batch_id = 'b3'`).run();
  db.prepare(`UPDATE p_br_batch SET launch_on = NULL WHERE id = 'b3'`).run();
});

await ok('creative: winners from the day read and from a spend jump, waiting ads left out', async () => {
  const c = creativeModel({ today: TODAY, day: DAY, engine: null, answers: [], cards: [] });
  assert.deepEqual(c.winners.map(w => w.key), ['win:A1']);
  assert.match(c.winners[0].line, /30 sales in 7 days at a \$30 CPA/);
  assert.equal(c.winners[0].where, 'Holiday | Video');
  /* a breakout: yesterday $200 against about $45 a day, CPA holding */
  const jump = { goal_cpa: 30, creative: { winners: [], tired: [] }, campaigns: [{ id: 'C1', name: 'Holiday', sets: [{ id: 'S1', name: 'Video', d7: { spend: 470 }, ads: [
    { id: 'A1', name: '401 A | Still', y: { spend: 200, sales: 8 }, d3: { spend: 300, sales: 12, cpa: 25 }, d7: { spend: 470, sales: 16, cpa: 29.4 }, live: true }] }] }] };
  const j = creativeModel({ today: TODAY, day: jump, engine: null, answers: [], cards: [] });
  assert.equal(j.winners[0].key, 'win:A1'); assert.match(j.winners[0].line, /Spend jumped to \$200 yesterday/);
});

await ok('creative: a fix call ALWAYS shows under fresh with its cards; tired and carry rows are said', async () => {
  const p = await buildLaunch(env, d, 'brand_north', {});
  const f = Object.fromEntries(p.creative.fresh.map(x => [x.key, x]));
  assert.ok(f['fresh:C2'], 'the fix campaign'); assert.equal(f['fresh:C2'].fix, true); assert.equal(f['fresh:C2'].level, 'campaign');
  assert.deepEqual(f['fresh:C2'].cards, [457]); assert.match(f['fresh:C2'].state, /457 is being made, due Dec 9/);
  assert.equal(p.creative.fresh[0].key, 'fresh:C2', 'fix first');
  assert.ok(f['fresh:S1'], 'tired set'); assert.match(f['fresh:S1'].line, /CTR down 30% over 3 days with frequency up from 1.8 to 2.6/);
  assert.match(f['fresh:S1'].line, /One ad takes 90% of its spend/);
  assert.equal(f['fresh:S1'].state, '458 is ready to launch', 'the open card that goes there answers it');
});

await ok('brief make: a Locus card named from the ad, linked, quiet after, nothing sent', async () => {
  const r = await handleLaunchPost(env, d, '/api/buying-checkin/brief', { act: 'brand_north', key: 'win:A1', answer: 'make' }, { who: 'cole@example.com', at: '2026-12-11T15:00:00Z' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.card.title, 'More like 401 A | Still'); assert.equal(r.body.card.num, 463); assert.equal(r.body.card.asana, false);
  const row = db.prepare(`SELECT board_stage, source, goes_campaign_id, goes_adset_id FROM p_br_batch WHERE id = ?`).get(r.body.card.id);
  assert.deepEqual({ ...row }, { board_stage: 'brief', source: 'locus', goes_campaign_id: 'C1', goes_adset_id: 'S1' });
  const note = db.prepare(`SELECT body, kind FROM p_work_comment WHERE batch_id = ?`).get(r.body.card.id);
  assert.equal(note.kind, 'system'); assert.match(note.body, /Started from the buying check-in/);
  const p = await buildLaunch(env, d, 'brand_north', {});
  const w = p.creative.winners.find(x => x.key === 'win:A1');
  assert.equal(w.state, '463 is in brief'); assert.equal(w.card, 463);
  const again = await handleLaunchPost(env, d, '/api/buying-checkin/brief', { act: 'brand_north', key: 'win:A1', answer: 'make' }, { who: 'cole@example.com' });
  assert.equal(again.status, 409);
});

await ok('brief comes back when its card is archived, or 14 days after the answer', async () => {
  const id = db.prepare(`SELECT card_id FROM p_checkin_creative WHERE key = 'win:A1'`).get().card_id;
  db.prepare(`UPDATE p_br_batch SET board_stage = 'done', stage = 'done' WHERE id = ?`).run(id);
  let w = (await buildLaunch(env, d, 'brand_north', {})).creative.winners.find(x => x.key === 'win:A1');
  assert.equal(w.state, null); assert.equal(w.again, true);
  const no = await handleLaunchPost(env, d, '/api/buying-checkin/brief', { act: 'brand_north', key: 'fresh:S1', answer: 'no' }, { who: 'cole@example.com', at: '2026-12-11T15:00:00Z' });
  assert.equal(no.status, 200); assert.equal(no.body.card, null); assert.match(no.body.state, /Not this one \(today\)/);
  let f = (await buildLaunch(env, d, 'brand_north', {})).creative.fresh.find(x => x.key === 'fresh:S1');
  assert.match(f.state, /^Not this one/);
  today = '2026-12-25';
  f = (await buildLaunch(env, d, 'brand_north', {})).creative.fresh.find(x => x.key === 'fresh:S1');
  assert.equal(f.state, null); assert.equal(f.again, true);
  today = TODAY;
});

await ok('brief refusals: bad key, bad answer, a row not on the page, another brand', async () => {
  const P = (b) => handleLaunchPost(env, d, '/api/buying-checkin/brief', b, { who: 'cole@example.com' });
  assert.equal((await P({ act: 'brand_north', key: 'nope', answer: 'make' })).status, 400);
  assert.equal((await P({ act: 'brand_north', key: 'win:A1', answer: 'maybe' })).status, 400);
  assert.equal((await P({ act: 'brand_north', key: 'win:A77', answer: 'make' })).status, 404);
  assert.equal((await P({ act: 'brand_nobody', key: 'win:A1', answer: 'make' })).status, 404);
});

await ok('launch write: date and destination on the card, quiet note; refusals', async () => {
  const P = (b) => handleLaunchPost(env, d, '/api/buying-checkin/launch', b, { who: 'cole@example.com' });
  let r = await P({ act: 'brand_north', card: 'b1', launch_on: '2026-12-15', adset_id: 'S2' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const row = db.prepare(`SELECT launch_on, goes_campaign_id, goes_adset_id FROM p_br_batch WHERE id = 'b1'`).get();
  assert.deepEqual({ ...row }, { launch_on: '2026-12-15', goes_campaign_id: 'C2', goes_adset_id: 'S2' });
  assert.equal(r.body.card.goes.text, 'Testing ABO › Stills');
  const notes = db.prepare(`SELECT body FROM p_work_comment WHERE batch_id = 'b1'`).all().map(x => x.body).join(' | ');
  assert.match(notes, /Launch date set to 2026-12-15\. Goes to Testing ABO › Stills/);
  assert.equal((await P({ act: 'brand_north', card: 'b1', adset_id: 'S9' })).status, 400, "another brand's ad set");
  assert.equal((await P({ act: 'brand_north', card: 'b1', adset_id: 'S1', campaign_id: 'C2' })).status, 400, 'campaign mismatch');
  assert.equal((await P({ act: 'brand_north', card: 'x1', launch_on: '2026-12-15' })).status, 404, "another brand's card");
  assert.equal((await P({ act: 'brand_north', card: 'b6', launch_on: '2026-12-15' })).status, 400, 'archived');
  assert.equal((await P({ act: 'brand_north', card: 'b1', launch_on: '2026-12-01' })).status, 400, 'past');
  assert.equal((await P({ act: 'brand_north', card: 'b1', launch_on: 'Friday' })).status, 400);
  assert.equal((await P({ act: 'brand_north', card: 'b1' })).status, 400, 'nothing to change');
  r = await P({ act: 'brand_north', card: 'b1', launch_on: '' });
  assert.equal(r.body.card.launch_on, null);
});

await ok('Ready default: kept, picked, else the next free day where it goes', async () => {
  /* b3 goes to S1 with no date; nothing else launches in S1 today -> today */
  let r = await readyLaunch(env, d, 'b3', { today: TODAY });
  assert.deepEqual(r, { launch_on: TODAY, set: 'default' });
  r = await readyLaunch(env, d, 'b3', { today: TODAY });
  assert.equal(r.set, 'kept');
  /* a second card to S1: today is taken there, so tomorrow */
  db.prepare(`UPDATE p_br_batch SET goes_campaign_id = 'C1', goes_adset_id = 'S1', board_stage = 'ready', launch_on = NULL WHERE id = 'b7'`).run();
  r = await readyLaunch(env, d, 'b7', { today: TODAY });
  assert.deepEqual(r, { launch_on: '2026-12-12', set: 'default' });
  r = await readyLaunch(env, d, 'b7', { today: TODAY, picked: '2026-12-20' });
  assert.deepEqual(r, { launch_on: '2026-12-20', set: 'picked' });
  const note = db.prepare(`SELECT body FROM p_work_comment WHERE batch_id = 'b3' ORDER BY created_at`).all().map(x => x.body).join(' | ');
  assert.match(note, /moved to Ready/); assert.ok(!DASH.test(note));
});

await ok('stateOf says several cards in plain words', () => {
  const s = stateOf([{ num: '1', board_stage: 'brief', due_on: TODAY }, { num: '2', board_stage: 'brief', due_on: '2026-12-12' }], TODAY);
  assert.equal(s, '1 and 2 are in brief, due today and tomorrow');
});

await ok('pure model with no rows says so', () => {
  assert.equal(launchModel({ today: TODAY }).line, 'No batches are open.');
});

await ok('Make more: the owner is the creator for a creator ad, else the editor for video, else the designer', () => {
  const P = { U1: { name: 'William', roles: ['designer'] }, U2: { name: 'Ravo', roles: ['editor'] } };
  assert.deepEqual(ownerFor({ name: '412-3 | Still | Gift', where: 'Holiday > Everyone' }, P), { name: 'William', slack: 'U1', role: 'designer' });
  assert.deepEqual(ownerFor({ name: '440-1 | UGC | Hook', where: 'Holiday > Everyone' }, P), { name: 'Ravo', slack: 'U2', role: 'editor' });
  assert.deepEqual(ownerFor({ name: 'Creator ad @jett.golf', where: 'Creators > Shared' }, P), { name: '@jett.golf', slack: null, creator: true });
  assert.equal(ownerFor({ name: 'x' }, {}), null, 'nobody with the role = nobody, said as "Who takes it?"');
});
await ok('Make more: the team post tags the owner and names the card, no dashes', () => {
  const t = teamText([{ card_num: '470', ref_json: JSON.stringify({ name: '412-3 | Still', line: '$21 a sale on 6 sales.', slack: 'U1' }) }, { card_num: null, ref_json: JSON.stringify({ name: 'Creator ad', owner: '@jett.golf' }) }]);
  assert.match(t, /<@U1> 412-3 \| Still, \$21 a sale on 6 sales → card 470/);
  assert.match(t, /@jett\.golf Creator ad → card \?/);
  assert.ok(!DASH.test(t));
});
await ok('Pipeline read without the model: what is late and whose, what is ready, what launches next', () => {
  const rows = [{ name: 'A', stage: 'Making', sub: '3 ads, William', late: true }, { name: 'B', stage: 'Brief', sub: '2 ads, William', late: true }, { n: '470', name: 'C', stage: 'Ready', launch_on: '2026-12-19' }];
  const r = ruleRead(rows, '2026-12-17');
  assert.match(r, /^2 batches are late, 2 of them William's\. 1 batch is ready to launch\. 470 launches /);
  assert.equal(ruleRead([], '2026-12-17'), 'Nothing is late.');
});
console.log(`\n${n} passed, ${bad} failed`);
