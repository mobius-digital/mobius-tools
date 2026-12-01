/* Offline checks for THE BUYER LIST (2026-10-26, src/buyerlist.js): one list across brands sorted by money at stake (ad
 * calls, test minimums due off, Ready cards with approved ads), the shared state (Done = quiet 3 days, Skip = until
 * tomorrow, a Meta write in the last 3 days = watched), the one daily Slack post (head, owner, top 5, launches, button),
 * the tick (once a day from the morning hour, the switch), the settings. In-memory SQLite (node:sqlite); the profit
 * worker, Meta and Slack are mocked.
 *   node test-buyerlist.mjs      (from account-health/worker) */
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { buildBuyerList, setState, readState, buyerMessage, buyerPostTick, buyerSettings, saveBuyerSettings, headOf, oneLine, shortWhy, DEFAULT_BUYER_CHANNEL,
  normDays, isLaunchDay, nextLaunchDay, launchedRows, isStalled, stalledRow, cardOf, callRow, adIdOf, factNum, aiSpendOff, setDecision, readDecisions, pastTense, whatWeDidText } from './src/buyerlist.js';
import { cardToLive } from './src/launch.js';

const db = new DatabaseSync(':memory:');
const bindSql = sql => sql.replace(/\?(\d+)/g, (_, n) => ':p' + n);
const vals = a => Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v === undefined ? null : typeof v === 'boolean' ? +v : v]));
const stmt = sql => { let args = []; const st = () => db.prepare(bindSql(sql)); return { bind(...a) { args = a; return this; }, async first() { return st().get(vals(args)) || null; }, async all() { return { results: st().all(vals(args)) }; }, async run() { st().run(vals(args)); return { success: true }; } }; };
const env = { DB: { prepare: stmt }, OWNER_EMAIL: 'cole@go-mobius-digital.com' };
db.exec(`CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT);
  CREATE TABLE p_meta_write (id TEXT PRIMARY KEY, act TEXT NOT NULL, brand TEXT, level TEXT, object TEXT NOT NULL, name TEXT, action TEXT NOT NULL, field TEXT, before TEXT, after TEXT, summary TEXT, by TEXT, at TEXT NOT NULL, undone TEXT);
  CREATE TABLE p_work_file (id TEXT, batch_id TEXT, ad TEXT, version INTEGER, mime TEXT, name TEXT, created_at TEXT, kind TEXT, deleted_at TEXT);
  CREATE TABLE p_work_comment (id TEXT, batch_id TEXT, file_id TEXT, kind TEXT, parent_id TEXT, fixed_at TEXT, author_name TEXT, created_at TEXT);
  CREATE TABLE p_br_batch (id TEXT, act_id TEXT, brief_json TEXT, num TEXT, title TEXT, stage TEXT, board_stage TEXT, asana_section TEXT);
  CREATE TABLE p_launch (id TEXT, act TEXT, meta_act TEXT, batch_id TEXT, num TEXT, work_file TEXT, studio_ad TEXT, cards TEXT, ad_id TEXT, ad_name TEXT, adset_id TEXT, adset_name TEXT,
    status TEXT, eff_status TEXT, checked_at TEXT, by TEXT, at TEXT);
  CREATE TABLE p_studio_batch (id TEXT, br_batch_id TEXT);
  CREATE TABLE p_studio_ad (id TEXT, batch_id TEXT, status TEXT, created_at TEXT);`);
const setting = k => (db.prepare(`SELECT value FROM settings WHERE key = ?`).get(k) || {}).value ?? null;
const setSetting = (k, v) => db.prepare(`INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run(k, v);

let BOARD = [
  { id: 'c1', act_id: 'brand_alpha', brand: 'Alpha Golf', num: '415', title: 'Gift hook', board: 'ready' },
  { id: 'c2', act_id: 'brand_alpha', brand: 'Alpha Golf', num: '416', title: 'Nothing approved', board: 'ready' },
  { id: 'c3', act_id: 'brand_beta', brand: 'Beta Socks', num: '88', title: 'Still making', board: 'making' },
];
let today = '2026-10-26', hour = 5, posts = [], dueCalls = [];
/* The morning read (buyerai.js) is tested in test-buyerai.mjs; off here so the post does not wait for it. */
setSetting('buyerAI', 'off');
const ACCTS = [
  { act_id: 'brand_alpha', name: 'Alpha Golf', currency: 'USD' },
  { act_id: 'brand_beta', name: 'Beta Socks', currency: 'USD' },
  { act_id: 'brand_gal', name: 'Galway Bay', currency: 'USD' },   // paused: never on the list
];
const CALLS = [
  { kind: 'cut', act_id: 'brand_alpha', brand: 'Alpha Golf', adset_id: '111', adset: 'Retarget 7d', stake: 1400, currency: 'USD', why: 'Spent $1,400 (3.5x the goal) with no sale in 7 days. More words here.' },
  { kind: 'scale', act_id: 'brand_beta', brand: 'Beta Socks', adset_id: '222', adset: 'Broad | Gift', stake: 400, currency: 'USD', why: '9 sales at $20 each, under the $40 goal over 7 days. Raise the budget 20% and watch 3 days.' },
  { kind: 'trim', act_id: 'brand_alpha', brand: 'Alpha Golf', adset_id: '333', adset: 'Broad', ad_id: '3331', ad: 'Hook B', stake: 90, currency: 'USD', why: 'This ad costs $120 a sale.' },
  { kind: 'mixed', act_id: 'brand_beta', brand: 'Beta Socks', adset_id: '444', adset: 'LAL 1%', stake: 300, currency: 'USD', why: 'Cheap sales but cost per sale is over the ceiling.' },
  { kind: 'fix', act_id: 'brand_alpha', brand: 'Alpha Golf', why: 'Meta spent nothing yesterday.' },
  { kind: 'cut', act_id: 'brand_gal', brand: 'Galway Bay', adset_id: '999', adset: 'Paused brand', stake: 5000, why: 'x' },
];
const d = {
  centralHour: () => hour, centralDate: () => today, canAfford: () => true,
  listAccounts: async () => ACCTS,
  mintSession: async () => ({ token: 't' }),
  profit: async path => { assert.match(path, /^\/api\/hub\/today\?act=/); return { rows: CALLS, banners: [{ act_id: 'brand_beta', brand: 'Beta Socks', kind: 'tracking_gap', text: 'Tracking gap on Beta Socks: no cuts until tracking is fixed.' }, { act_id: 'brand_gal', brand: 'Galway Bay', kind: 'tracking_gap', text: 'x' }] }; },
  dueOff: async (e, act) => { dueCalls.push(act); return act === 'brand_beta' ? { due: [{ id: '555', name: '415 | Test 415', min: 20, day: 6, why: 'judged' }] } : { due: [] }; },
  listBoard: async () => ({ cards: BOARD }),
  slackPost: async (e, channel, text, blocks, opts) => { posts.push({ channel, text, blocks, opts }); return { ok: true, ts: '1.0' }; },
  tagOf: async (e, name) => name === 'Cole' ? '<@U_COLE>' : null,
};
/* Card c1: ads 415-1 (approved), 415-2 (approved, already launched), 415-3 (changes asked). c2: one ad in review. */
db.exec(`INSERT INTO p_work_file VALUES ('f1', 'c1', '1', 1, 'image/png', 'a', '2026-10-20', 'version', NULL), ('f2', 'c1', '2', 1, 'image/png', 'b', '2026-10-20', 'version', NULL),
  ('f3', 'c1', '3', 1, 'image/png', 'c', '2026-10-20', 'version', NULL), ('f4', 'c2', '1', 1, 'image/png', 'd', '2026-10-20', 'version', NULL);
  INSERT INTO p_work_comment VALUES ('k1', 'c1', 'f1', 'approval', NULL, NULL, 'Cole', '2026-10-21'), ('k2', 'c1', 'f2', 'approval', NULL, NULL, 'Cole', '2026-10-21'),
  ('k3', 'c1', 'f3', 'change_request', NULL, NULL, 'Cole', '2026-10-21');
  INSERT INTO p_br_batch (id, act_id, brief_json, num, title) VALUES ('c1', 'brand_alpha', NULL, '415', 'Gift hook'), ('c2', 'brand_alpha', NULL, '416', 'Nothing approved');
  INSERT INTO p_launch (id, act, batch_id, work_file, eff_status, at) VALUES ('l1', 'brand_alpha', 'c1', 'f2', 'PAUSED', '2026-01-01T00:00:00Z');`);

let n = 0, bad = 0;
const check = async (name, fn) => { try { await fn(); n++; console.log('PASS ', name); } catch (e) { bad++; console.log('FAIL ', name, '\n   ', e.stack.split('\n').slice(0, 4).join('\n   ')); } };

await check('oneLine: the first sentence, cut at a word', () => {
  assert.equal(oneLine('Spent $1,400 (3.5x the goal) with no sale in 7 days. More words here.'), 'Spent $1,400 (3.5x the goal) with no sale in 7 days.');
  assert.ok(oneLine('word '.repeat(80), 60).endsWith('…'));
});

let list;
await check('one list across brands, by money at stake: calls (no Fix), a test minimum due off, a Ready card with approved ads not on Meta; paused brands left out', async () => {
  list = await buildBuyerList(env, d, { act: 'all' });
  assert.deepEqual(list.rows.map(r => [r.kind, r.brand, r.action]), [
    ['cut', 'Alpha Golf', 'Pause this ad set'], ['trim', 'Alpha Golf', 'Pause this ad'], ['launch', 'Alpha Golf', 'Launch 1 approved ad'],
    ['scale', 'Beta Socks', 'Raise budget 20%'], ['mixed', 'Beta Socks', 'Your call'], ['minoff', 'Beta Socks', 'Take the test minimum off']],
    'grouped by brand, the brand with the most money at stake first, then by money inside it');
  assert.deepEqual(list.groups.map(g => [g.brand, g.n, g.n_do, g.stake]), [['Alpha Golf', 3, 2, 1490], ['Beta Socks', 3, 2, 840]]);
  assert.equal(list.n_do, 4, 'Agree to all can make the cut, the trim, the scale and the minimum; launch and Your call need Cole');
  assert.equal(list.rows.find(r => r.kind === 'minoff').stake, 140, 'a minimum = a week of it');
  assert.equal(list.rows.find(r => r.kind === 'mixed').do, null, 'Mixed has no Do');
  assert.equal(list.rows.find(r => r.kind === 'launch').card_id, 'c1');
  assert.equal(list.rows[0].why, 'Spent $1,400 (3.5x the goal) with no sale in 7 days.');
  assert.equal(list.n, 6); assert.equal(list.n_brands, 2); assert.equal(list.stake, 1400 + 400 + 300 + 140 + 90);
  assert.equal(list.owner, 'Cole');
  assert.deepEqual(list.banners.map(b => b.brand), ['Beta Socks'], 'tracking gap banner passes through, paused brands left out');
  assert.deepEqual(dueCalls.sort(), ['brand_alpha', 'brand_beta'], 'minimums read live once per brand when minoff.js has not run');
});

await check('the live minimum read is cached for the day; minoff.js state wins when it ran', async () => {
  dueCalls = [];
  await buildBuyerList(env, d, { act: 'all' });
  assert.equal(dueCalls.length, 0, 'cached');
  setSetting('minOffDone', JSON.stringify({ date: today, acts: { brand_beta: 'posted 2', brand_alpha: 'nothing due' } }));
  setSetting(`minOff:brand_beta:${today}`, JSON.stringify({ items: [{ id: '555', name: '415', min: 20, day: 6, why: 'judged', done: 'Cole' }, { id: '556', name: '416', min: 10, day: 7, why: 'past 7 days' }] }));
  const l = await buildBuyerList(env, d, { act: 'all' });
  assert.deepEqual(l.rows.filter(r => r.kind === 'minoff').map(r => r.object), ['556'], 'a line taken off in Slack stays off');
});

await check('one brand: only its rows', async () => {
  const l = await buildBuyerList(env, d, { act: 'brand_beta' });
  assert.ok(l.rows.every(r => r.act_id === 'brand_beta'));
});

await check('shared state: Done = quiet 3 days, Skip = until tomorrow, Clear = back; a Meta write on the object in 3 days = watched', async () => {
  await setState(env, { act: 'brand_alpha', object: '111', action: 'cut', status: 'done', name: 'Retarget 7d' }, 'cole@go-mobius-digital.com', today);
  await setState(env, { act: 'brand_beta', object: '444', action: 'mixed', status: 'skipped' }, 'cole@go-mobius-digital.com', today);
  db.prepare(`INSERT INTO p_meta_write VALUES ('mw1', 'act_2', 'brand_beta', 'adset', '222', 'Broad | Gift', 'meta_budget', 'daily_budget', NULL, NULL, 'Budget up', 'ahsan@x', ?, NULL)`).run(new Date(Date.now() - 2 * 864e5).toISOString());
  db.prepare(`INSERT INTO p_meta_write VALUES ('mw2', 'act_1', 'brand_alpha', 'ad', '3331', 'Hook B', 'meta_pause', 'status', NULL, NULL, 'Paused', 'x', ?, NULL)`).run(new Date(Date.now() - 4 * 864e5).toISOString());
  const l = await buildBuyerList(env, d, { act: 'all' });
  assert.deepEqual(l.rows.map(r => r.kind).sort(), ['launch', 'minoff', 'trim'], 'cut done, mixed skipped, scale watched; the 4-day-old write no longer hides the trim');
  assert.deepEqual(l.hidden, { done: 1, skipped: 1, watched: 1, dropped: 0, locked: 0, hands_off: 0 });
  const st = await readState(env, new Set(['brand_alpha']), today);
  assert.equal(st.states.length, 1); assert.equal(st.states[0].quiet_until, '2026-10-29');
  /* tomorrow: the skip is over, the done is not */
  today = '2026-10-27';
  const t2 = await buildBuyerList(env, d, { act: 'all' });
  assert.ok(t2.rows.some(r => r.kind === 'mixed'), 'skip ends tomorrow'); assert.ok(!t2.rows.some(r => r.kind === 'cut'), 'done still quiet');
  today = '2026-10-29';
  const t3 = await buildBuyerList(env, d, { act: 'all' });
  assert.ok(t3.rows.some(r => r.kind === 'cut'), 'done is quiet 3 days, then back if the rule still says so');
  today = '2026-10-26';
  await setState(env, { act: 'brand_alpha', object: '111', action: 'cut', status: 'clear' }, 'x', today);
  assert.ok((await buildBuyerList(env, d, { act: 'all' })).rows.some(r => r.kind === 'cut'), 'clear = back on the list');
  await assert.rejects(setState(env, { act: 'brand_alpha', object: '', action: 'cut', status: 'done' }, 'x', today));
});

await check('the Slack DM: "N changes ready across B brands, $X at stake", the top 5 one-liners and Open; nothing else', async () => {
  const rows = Array.from({ length: 7 }, (_, i) => ({ kind: 'cut', act_id: i < 4 ? 'a' : 'b', brand: i < 4 ? 'Alpha' : 'Beta', name: `Set ${i}`, action: 'Pause this ad set', stake: 1000 - i * 100, currency: 'USD' }))
    .concat([{ kind: 'launch', act_id: 'a', brand: 'Alpha', name: '#415 Gift hook', action: 'Launch 3 approved ads', stake: 0, n_ads: 3 }]);
  const L = { n: rows.length, n_brands: 2, stake: rows.reduce((s, r) => s + r.stake, 0), currency: 'USD', owner: 'Cole', rows, launched_yesterday: { n: 4, brands: ['Alpha'] }, ai: { n_read: 2 } };
  const m = buyerMessage(L, '<@U_COLE>');
  const lines = m.text.split('\n');
  assert.equal(lines[0], 'MEDIA BUYING · Agency: Go through the Buyer list: 8 changes ready across 2 brands, $4.9K at stake');
  /* 2026-11-26, the house style (lane.js through house.js): header, the owner tagged, the top lines. */
  assert.equal(m.blocks[0].text.text, 'MEDIA BUYING · Agency: Go through the Buyer list: 8 changes ready across 2 brands, $4.9K at stake', 'lane first');
  assert.equal(m.blocks[1].text.text, '<@U_COLE>', 'the owner tagged');
  assert.match(m.blocks[2].text.text, /^• \*?Alpha\*?: Pause this ad set, "Set 0"/, 'then the top lines');
  assert.equal(lines[1], '• *Alpha*: Pause this ad set, "Set 0"');
  assert.equal(lines.length, 6, 'the head and 5 one-liners, nothing else');
  assert.ok(!/Owner|Launched yesterday|Morning read|more in Locus/.test(m.text));
  const btn = m.blocks.find(b => b.type === 'actions').elements[0];
  assert.equal(btn.url, 'https://locus.go-mobius-digital.com/profit/?open=buyer&act=all'); assert.equal(btn.action_id, 'noop_open'); assert.equal(btn.text.text, 'Open');
  assert.ok(!/—/.test(m.text), 'no em dashes');
  assert.equal(headOf({ n: 0 }), 'Buyer list: nothing to do today');
  assert.equal(headOf({ n: 1, n_brands: 1, stake: 0 }), '1 change ready across 1 brand');
});

await check('one-line why: at most 3 numbers; the full reason stays for the details', () => {
  assert.equal(shortWhy({ kind: 'cut', spend: 561, results: 0, days: 7, judged_on: 'roas', goal_roas: 2.2, currency: 'USD' }), '$561 in 7 days, 0 sales, goal ROAS 2.2x');
  assert.equal(shortWhy({ kind: 'cut', spend: 400, results: 4, cpa: 100, goal: 52, days: 7, judged_on: 'cpa' }), '$400 in 7 days, $100 a sale, goal $52');
  assert.equal(shortWhy({ kind: 'scale', spend: 400, results: 9, cpa: 20, goal: 40, days: 7, judged_on: 'cpa' }), '9 sales at $20 each in 7 days, goal $40');
  assert.equal(shortWhy({ kind: 'trim', spend: 300, results: 1, roas: 0.8, goal_roas: 2.2, days: 7, judged_on: 'roas' }), '$300 in 7 days, ROAS 0.8x, goal ROAS 2.2x');
  assert.equal(shortWhy({ kind: 'refresh', ctr: 0.0161, prev_ctr: 0.029, why: 'x' }), 'The main ad gets 44% fewer clicks than last week');
});

await check('the tick: nothing before the morning hour; ONE post a day to the buyer channel (default #daily-briefs); the switch', async () => {
  hour = 4; assert.match((await buyerPostTick(env, d)).skipped, /before 5am/);
  hour = 5; posts = [];
  const r = await buyerPostTick(env, d);
  assert.equal(posts.length, 1); assert.equal(posts[0].channel, DEFAULT_BUYER_CHANNEL); assert.equal(r.channel, 'C0C8UA53U3W');
  assert.match(posts[0].text, /^MEDIA BUYING · Agency: Go through the Buyer list: \d+ changes ready across 2 brands/);
  hour = 6; await buyerPostTick(env, d);
  assert.equal(posts.length, 1, 'once a day');
  today = '2026-10-30'; setSetting('buyerPost', 'off');
  assert.deepEqual(await buyerPostTick(env, d), { skipped: 'off' });
  setSetting('buyerPost', 'on'); setSetting('buyerChannel', 'C0C8B4ZCGKT');
  await buyerPostTick(env, d);
  assert.equal(posts[1].channel, 'C0C8B4ZCGKT', 'the channel is a setting');
  today = '2026-10-26';
});

await check('settings: owner, channel, post switch; bad input refused', async () => {
  const s = await saveBuyerSettings(env, { buyerOwner: 'Ahsan', buyerChannel: '', buyerPost: false });
  assert.deepEqual(s, { buyerOwner: 'Ahsan', buyerChannel: DEFAULT_BUYER_CHANNEL, buyerPost: false, launchDays: 'mon,thu', buyerAI: false });
  assert.equal((await saveBuyerSettings(env, { launchDays: ['thu', 'Tue'] })).launchDays, 'tue,thu', 'week order');
  await assert.rejects(saveBuyerSettings(env, { launchDays: 'someday' }));
  await saveBuyerSettings(env, { launchDays: 'mon,thu' });
  await assert.rejects(saveBuyerSettings(env, { buyerChannel: '#daily-briefs' }));
  await assert.rejects(saveBuyerSettings(env, { buyerOwner: '  ' }));
  assert.equal((await buyerSettings(env)).buyerOwner, 'Ahsan');
});

await check('launch days: Monday and Thursday by default; the next one is never today', () => {
  assert.equal(normDays('Mon, thursday'), 'mon,thu'); assert.equal(normDays(''), null);
  assert.ok(isLaunchDay('2026-10-26', 'mon,thu')); assert.ok(!isLaunchDay('2026-10-27', 'mon,thu')); assert.ok(isLaunchDay('2026-10-29', 'mon,thu'));
  assert.equal(nextLaunchDay('2026-10-26', 'mon,thu'), '2026-10-29'); assert.equal(nextLaunchDay('2026-10-29', 'mon,thu'), '2026-11-02');
});

/* c4: Ready, one approved ad, its own date Wed Oct 28. c5: Review, dated Nov 27 (BFCM). */
db.exec(`INSERT INTO p_work_file VALUES ('f5', 'c4', '1', 1, 'image/png', 'e', '2026-10-20', 'version', NULL);
  INSERT INTO p_work_comment VALUES ('k5', 'c4', 'f5', 'approval', NULL, NULL, 'Cole', '2026-10-21');
  INSERT INTO p_br_batch (id, act_id, num, title) VALUES ('c4', 'brand_beta', '90', 'Dated drop'), ('c5', 'brand_beta', '91', 'Black Friday');`);
BOARD.push({ id: 'c4', act_id: 'brand_beta', brand: 'Beta Socks', num: '90', title: 'Dated drop', board: 'ready', launch_on: '2026-10-28' },
  { id: 'c5', act_id: 'brand_beta', brand: 'Beta Socks', num: '91', title: 'Black Friday', board: 'review', launch_on: '2026-11-27' });

await check('a Ready card is a Launch row only on a launch day; any other day it waits for the next one (quiet line), a dated card waits for its date', async () => {
  today = '2026-10-27';   // Tuesday
  let l = await buildBuyerList(env, d, { act: 'all' });
  assert.ok(!l.rows.some(r => r.kind === 'launch'), 'no launch to-dos on a Tuesday');
  assert.equal(l.launch_today, false);
  assert.deepEqual(l.next_launch, { date: '2026-10-29', day: 'Thursday', n: 1, n_ads: 1 });
  assert.deepEqual(l.scheduled.map(s => [s.card_id, s.date, s.dated, s.n_ads, s.board]),
    [['c4', '2026-10-28', true, 1, 'ready'], ['c1', '2026-10-29', false, 1, 'ready'], ['c5', '2026-11-27', true, null, 'review']]);
  today = '2026-10-28';   // Wednesday, c4's own date
  l = await buildBuyerList(env, d, { act: 'all' });
  assert.deepEqual(l.rows.filter(r => r.kind === 'launch').map(r => [r.card_id, r.launch_on]), [['c4', '2026-10-28']], 'a dated card goes out on its date, any weekday');
  today = '2026-10-29';   // Thursday
  l = await buildBuyerList(env, d, { act: 'all' });
  assert.deepEqual(l.rows.filter(r => r.kind === 'launch').map(r => r.card_id).sort(), ['c1', 'c4'], 'launch day: both, and the past-dated one stays until launched');
  assert.deepEqual(l.scheduled.map(s => s.card_id), ['c5']);
  today = '2026-10-26';
});

const realToday = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date());
const realYest = new Date(Date.parse(realToday + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10);
await check('Launched: p_launch of the last 30 days, newest first, with brand, ad, ad set, who, status and the card; yesterday counted for the post', async () => {
  const at1 = new Date(Date.parse(realYest + 'T17:00:00Z')).toISOString(), at2 = new Date(Date.parse(realYest + 'T18:00:00Z')).toISOString();
  db.prepare(`INSERT INTO p_launch (id, act, meta_act, batch_id, num, ad_id, ad_name, adset_id, adset_name, status, eff_status, checked_at, by, at) VALUES
    ('l2', 'brand_alpha', 'act_1', 'c1', '415', '9001', '415-1 | Still', '77', 'Testing', 'PAUSED', 'PAUSED', ?1, 'cole@go-mobius-digital.com', ?1),
    ('l3', 'brand_beta', 'act_2', NULL, NULL, '9002', '90-1 | Video', '78', 'Testing', 'ACTIVE', 'ACTIVE', ?2, 'ahsan@x', ?2),
    ('l4', 'brand_beta', 'act_2', NULL, NULL, '9003', 'old', '78', 'Testing', 'PAUSED', 'PAUSED', NULL, 'x', '2026-01-02T00:00:00Z')`.replace(/\?(\d)/g, ':p$1')).run({ p1: at1, p2: at2 });
  const rows = await launchedRows(env, ACCTS);
  assert.deepEqual(rows.map(r => [r.id, r.brand, r.ad_name, r.adset, r.card]), [['l3', 'Beta Socks', '90-1 | Video', 'Testing', null], ['l2', 'Alpha Golf', '415-1 | Still', 'Testing', '#415 Gift hook']]);
  assert.equal(rows[1].checked, false, 'never read again = created paused'); assert.match(rows[0].ads_manager, /act=2&selected_ad_ids=9002/);
  assert.equal((await launchedRows(env, ACCTS.slice(1))).length, 1, 'only the brands asked for');
  today = realToday;
  const l = await buildBuyerList(env, d, { act: 'all' });
  assert.deepEqual(l.launched_yesterday, { n: 2, brands: ['Beta Socks', 'Alpha Golf'] });
  today = '2026-10-26';
});

await check('a single ad or carousel launch moves its card to Live only from Ready, and only once every ad on it is loaded', async () => {
  db.exec(`INSERT INTO p_br_batch (id, act_id, board_stage, stage) VALUES ('m1', 'brand_alpha', 'ready', 'production'), ('m2', 'brand_alpha', 'live', 'live'), ('m3', 'brand_alpha', NULL, 'production'), ('m4', 'brand_alpha', 'review', 'production');
    UPDATE p_br_batch SET asana_section = 'Ready to launch' WHERE id = 'm3';
    INSERT INTO p_launch (id, act, batch_id, eff_status, at) VALUES ('lm1', 'brand_alpha', 'm1', 'ACTIVE', '2026-01-01T00:00:00Z'), ('lm4', 'brand_alpha', 'm4', 'ACTIVE', '2026-01-01T00:00:00Z');`);
  const moved = [];
  const md = { moveCard: async (e, id) => { moved.push(id); return { to: 'live', asana: { moved: true } }; } };
  assert.deepEqual(await cardToLive(env, md, 'm1', 'x'), { to: 'live', asana: { moved: true } });
  assert.equal(await cardToLive(env, md, 'm2', 'x'), null, 'already Live');
  assert.equal((await cardToLive(env, md, 'm3', 'x')).held, true, 'Ready but nothing loaded yet: held');
  assert.equal(await cardToLive(env, md, 'm4', 'x'), null, 'Review waits on its approvals');
  assert.equal(await cardToLive(env, md, null, 'x'), null);
  assert.deepEqual(moved, ['m1']);
});

await check('not spending: a live set Meta spent under $20 on in 7 days is a pause row; scheduled, ended, new, lead and giveaway sets are left alone', async () => {
  const now = Date.parse('2026-11-10T12:00:00Z'), old = '2026-10-20T10:00:00-0500';
  const base = { adset_id: '1', name: '445 Carver 02 Gold', campaign: 'Prospecting', objective: 'OUTCOME_SALES', optimization_goal: 'OFFSITE_CONVERSIONS', created_time: old, start_time: old, spend: 2.4 };
  assert.equal(isStalled(base, now), true);
  assert.equal(isStalled({ ...base, spend: 20 }, now), false);
  assert.equal(isStalled({ ...base, spend: 15 }, now), true);
  assert.equal(isStalled({ ...base, start_time: '2026-11-27T00:00:00-0600' }, now), false, 'BFCM set scheduled for later');
  assert.equal(isStalled({ ...base, start_time: '2026-11-06T00:00:00-0600' }, now), false, 'started in the last 7 days');
  assert.equal(isStalled({ ...base, created_time: '2026-11-05T00:00:00-0600' }, now), false, 'made in the last 7 days');
  assert.equal(isStalled({ ...base, end_time: '2026-11-01T00:00:00-0500' }, now), false, 'already ended');
  assert.equal(isStalled({ ...base, objective: 'OUTCOME_LEADS' }, now), false);
  assert.equal(isStalled({ ...base, campaign: 'Game of Belts Giveaway' }, now), false);
  assert.equal(isStalled({ ...base, start_time: null }, now), false);
  const r = stalledRow({ act_id: 'brand_alpha', name: 'Alpha Golf' }, { ...base, act_id: 'act_1', campaign_id: '9' });
  assert.equal(r.why, 'Meta stopped spending on it: $2.40 in 7 days. Pause it so the account stays clean.');
  assert.deepEqual([r.key, r.kind, r.do, r.adset_id, r.campaign_id, r.stake], ['brand_alpha|1|stalled', 'stalled', 'pause', '1', '9', 0]);
  assert.ok(!/[–—]/.test(r.why + r.why_full + r.action));
});

await check('the card (2026-11-05): a rule row with no read gets kind, level, object, the directive, chips with good / bad, the Why, decide; the read wins when it ran', () => {
  const c = cardOf({ kind: 'cut', level: 'adset', name: 'Retarget 7d', action: 'Pause this ad set', why: 'No sale on $1,400.', why_full: 'Spent $1,400 (3.5x the goal) with no sale in 7 days.', spend: 1400, days: 7, results: 0,
    cpa: null, goal: 40, metric: 'cpa', budget: 200, currency: 'USD', do: 'pause', ad_id: '9', top_ad: '8' });
  assert.deepEqual([c.kind, c.level, c.object, c.do, c.decide, c.fyi, c.ad_ids], ['cut', 'adset', 'Retarget 7d', 'Pause this ad set', true, null, ['9', '8']]);
  assert.deepEqual(c.facts.map(f => [f.l, f.v, !!f.good, !!f.bad]), [['Spend 7d', '$1,400', false, false], ['Sales', '0', false, true], ['Budget', '$200/day', false, false]]);
  assert.equal(c.because, 'Spent $1,400 (3.5x the goal) with no sale in 7 days.');
  const s = cardOf({ kind: 'scale', name: 'Broad | Gift', set: null, action: 'Raise the budget', why: 'x', roas: 3.1, goal_roas: 2.5, metric: 'roas', spend: 400, results: 9, currency: 'USD', do: 'budget' });
  assert.equal(s.kind, 'raise'); assert.deepEqual(s.facts.find(f => f.l === 'ROAS'), { l: 'ROAS', v: '3.1x vs 2.5x', good: true, bad: false });
  const m = cardOf({ kind: 'mixed', name: 'LAL 1%', action: 'Your call', why: 'Cheap sales but over the ceiling.' });
  assert.deepEqual([m.kind, m.decide, m.fyi], ['keep', false, 'Nothing to do']);
  const l = cardOf({ kind: 'launch', name: '#415 Gift hook', action: 'Launch 2 approved ads', n_ads: 2, do: 'launch' });
  assert.deepEqual([l.kind, l.level, l.decide, l.facts], ['launch', 'card', true, [{ l: 'Approved ads', v: '2', good: false, bad: false }]]);
  const r = cardOf({ kind: 'cut', name: 'Hook B', set: 'Broad', action: 'Pause', why: 'x', card: { kind: 'trim', level: 'ad', object: 'Hook B in Broad', do: 'Turn off Hook B, keep the set', facts: [{ l: 'Spend', v: '$90' }], because: 'The set works; this ad does not.', decide: true, fyi: null, ad_ids: ['3331'] } });
  assert.deepEqual([r.kind, r.level, r.object, r.do, r.because, r.ad_ids], ['trim', 'ad', 'Hook B in Broad', 'Turn off Hook B, keep the set', 'The set works; this ad does not.', ['3331']]);
  const n = cardOf({ kind: 'minoff', nudge: 'not_picked', name: '415 | Test 415', action: 'Take the minimum off and pause', why: 'x', do: 'minoff', min: 20, currency: 'USD' });
  assert.equal(n.kind, 'cut'); assert.ok(n.facts.some(f => f.l === 'Minimum' && f.v === '$20/day'));
});

await check('UL-6: the card and the rule read the same numbers; an ad id is never "[object Object]"', () => {
  /* the morning read saw $0 where the rule saw $255 in 14 days: the rule's numbers and words lead */
  const c = cardOf({ kind: 'cut', level: 'adset', name: 'Creator Pool', action: 'Pause this ad set', why: '$255 in 14 days, $85 a new customer.', why_full: '$255 in 14 days, $85 a new customer.',
    spend: 255, days: 14, results: 3, cpa: 85, goal: 43, metric: 'ncpa', currency: 'USD', do: 'pause',
    card: { kind: 'cut', facts: [{ l: 'Spend 14d', v: '$0' }], because: 'It has spent $0 in 14 days.', do: 'Turn it off', ad_ids: ['[object Object]', '120200000000000001'] } });
  assert.equal(c.facts.find(f => /^Spend/.test(f.l)).v, '$255');
  assert.equal(c.because, '$255 in 14 days, $85 a new customer.');
  assert.equal(c.do, 'Pause this ad set');
  assert.deepEqual(c.ad_ids, ['120200000000000001']);
  /* a read that agrees keeps its words and its own chips (CTR, frequency, first click: what a refresh is made on) */
  const k = cardOf({ kind: 'refresh', name: 'Hook B', action: 'New ads', why: 'x', spend: 412, days: 7, results: 9, roas: 2.6, goal_roas: 2.5, metric: 'roas', currency: 'USD',
    card: { facts: [{ l: 'Spend 7d', v: '$412' }, { l: 'ROAS', v: '2.6x vs 2.5x' }, { l: 'CTR', v: '1.4% was 1.9%' }, { l: 'Freq', v: '3.4' }, { l: 'First click', v: '6 sales' }], because: 'The set works; this ad does not.' } });
  assert.equal(k.because, 'The set works; this ad does not.');
  assert.deepEqual(k.facts.map(f => f.l), ['Spend 7d', 'ROAS', 'CTR', 'Freq', 'First click']);
  /* only the number that disagrees is swapped */
  const sw = cardOf({ kind: 'cut', name: 'X', action: 'Pause', why: 'x', spend: 412, days: 7, roas: 1.2, goal_roas: 2.5, metric: 'roas', currency: 'USD',
    card: { facts: [{ l: 'Spend 7d', v: '$412' }, { l: 'ROAS', v: '2.6x' }, { l: 'CTR', v: '1.4%' }] } });
  assert.equal(sw.facts.find(f => f.l === 'ROAS').v, '1.2x vs 2.5x'); assert.equal(sw.facts.find(f => f.l === 'CTR').v, '1.4%');
  /* short money is read as money: "$1.2K" agrees with $1,200, so the read is not stale */
  assert.equal(factNum('$1.2K'), 1200); assert.equal(factNum('$3.4M'), 3400000); assert.equal(factNum('$1,400'), 1400); assert.equal(factNum('2.6x vs 2.5x'), 2.6); assert.equal(factNum('none'), null);
  assert.equal(aiSpendOff([{ l: 'Spend 7d', v: '$1.2K' }], 1200), false);
  const kk = cardOf({ kind: 'cut', name: 'Y', action: 'Pause', why: 'rule words', spend: 1200, days: 7, currency: 'USD', card: { facts: [{ l: 'Spend 7d', v: '$1.2K' }], because: 'Read words.' } });
  assert.equal(kk.because, 'Read words.');
  /* top_ad from the profit worker is an object */
  assert.equal(adIdOf({ ad_id: '120200000000000002', name: 'x', share: 0.7 }), '120200000000000002');
  assert.equal(adIdOf({}), null); assert.equal(adIdOf('5'), '5');
  const row = callRow({ kind: 'cut', act_id: 'b', adset_id: '7', adset: 'Set', why: 'x', top_ad: { ad_id: '120200000000000003', name: 'Top', share: 0.8 } });
  assert.equal(row.top_ad, '120200000000000003');
  assert.ok(cardOf(row).ad_ids.includes('120200000000000003'));
  assert.ok(!cardOf(row).ad_ids.some(id => /object/i.test(id)));
});

await check('Yes / No: a decided row stays on the list today, marked, and counts as decided; No carries his line; clear = back to undecided; tomorrow it is quiet (Done)', async () => {
  today = '2026-11-05';
  const before = await buildBuyerList(env, d, { act: 'all' });
  const cut = before.rows.find(r => r.kind === 'cut' && r.act_id === 'brand_alpha');
  assert.ok(cut && cut.card && cut.card.kind === 'cut' && cut.card.decide, 'every row carries its card');
  assert.equal(before.decided.n, 0);
  const y = await setDecision(env, { act: 'brand_alpha', object: cut.object, action: 'cut', decision: 'yes', line: cut.card.do, name: cut.name, write_id: 'mw9' }, 'cole@go-mobius-digital.com', today);
  assert.equal(y.ok, true);
  await setDecision(env, { act: 'brand_beta', object: '444', action: 'mixed', decision: 'no', note: 'Give it till Friday', line: 'Your call', name: 'LAL 1%' }, 'ahsan@go-mobius-digital.com', today);
  const l = await buildBuyerList(env, d, { act: 'all' });
  const c2 = l.rows.find(r => r.key === cut.key), m2 = l.rows.find(r => r.kind === 'mixed');
  assert.deepEqual([c2.decided.decision, c2.decided.write_id, c2.decided.by], ['yes', 'mw9', 'cole@go-mobius-digital.com'], 'still on the list, marked Yes');
  assert.deepEqual([m2.decided.decision, m2.decided.note], ['no', 'Give it till Friday']);
  assert.equal(l.decided.n, 1, 'only rows that asked count: the cut asked, the keep did not');
  assert.equal(l.n, l.rows.filter(r => !r.decided).length, 'n = still undecided');
  const decs = await readDecisions(env, new Set(['brand_alpha']), today);
  assert.equal(decs.size, 1);
  await setDecision(env, { act: 'brand_alpha', object: cut.object, action: 'cut', decision: 'clear' }, 'x', today);
  assert.ok(!(await buildBuyerList(env, d, { act: 'all' })).rows.find(r => r.key === cut.key).decided, 'clear = undecided again');
  await setDecision(env, { act: 'brand_alpha', object: cut.object, action: 'cut', decision: 'yes', line: cut.card.do, name: cut.name }, 'x', today);
  today = '2026-11-06';
  assert.ok(!(await buildBuyerList(env, d, { act: 'all' })).rows.find(r => r.key === cut.key), 'tomorrow a decided row is quiet (Done, 3 days)');
  await assert.rejects(setDecision(env, { act: 'brand_alpha', object: '111', action: 'cut', decision: 'maybe' }, 'x', today));
  today = '2026-10-26';
});

await check('What we did: one plain past-tense line per Yes row, nothing from a No, empty with no Yes; no em dashes', () => {
  assert.equal(pastTense('Turn off ad set 368 (it never found a sale).'), 'Turned off ad set 368');
  assert.equal(pastTense('Raise Broad | Gift from $200 to $240 a day'), 'Raised Broad | Gift from $200 to $240 a day');
  assert.equal(pastTense('Turn it back on'), 'Turned on');
  assert.equal(pastTense('Launch 2 approved ads'), 'Launched 2 approved ads');
  assert.equal(pastTense('Your call'), 'Your call');
  const t = whatWeDidText('Alpha Golf', [{ decision: 'yes', line: 'Turn off ad set 368' }, { decision: 'no', line: 'Raise Broad' }, { decision: 'yes', line: null, name: 'Launch 2 approved ads' }]);
  assert.equal(t, 'Quick update on the Alpha Golf ads today:\n• Turned off ad set 368\n• Launched 2 approved ads');
  assert.equal(whatWeDidText('Alpha Golf', [{ decision: 'no', line: 'x' }]), '');
  assert.ok(!t.includes('—'));
});

await check('Ready against Meta: a name must START with the card number; one line says live, scheduled, paused or nothing', async () => {
  const { numHit, adPlace, metaVerdict } = await import('./src/buyerlist.js');
  assert.ok(numHit('408', '408 | Still | 353-1 iteration'));
  assert.ok(numHit('408', '#408 A'));
  assert.ok(numHit(332, '332-27 ebf-35'));
  assert.ok(numHit('26', '26-1 Adeola Gold Link Set'));
  assert.ok(!numHit('408', '4081 | Still'), 'a longer number is another card');
  assert.ok(!numHit('408', 'Iteration of 408'), 'the number must lead the name');
  assert.ok(!numHit('', 'anything') && !numHit(null, '408'));
  const now = Date.parse('2026-11-05T12:00:00Z');
  const set = (start, end) => ({ id: 's1', name: '408 | Still', start, end });
  assert.equal(adPlace({ eff: 'ACTIVE', set: set('2026-11-01T00:00:00Z', null) }, now), 'live');
  assert.equal(adPlace({ eff: 'ACTIVE', set: set('2026-11-26T06:00:00Z', '2026-12-01T06:00:00Z') }, now), 'scheduled');
  assert.equal(adPlace({ eff: 'ACTIVE', set: set('2026-10-01T00:00:00Z', '2026-11-01T00:00:00Z') }, now), 'ended');
  assert.equal(adPlace({ eff: 'CAMPAIGN_PAUSED', set: set(null, null) }, now), 'camp_off');
  assert.equal(adPlace({ eff: 'PAUSED', set: set(null, null) }, now), 'ad_off');
  assert.equal(metaVerdict([], now).state, 'none');
  const live = metaVerdict([{ eff: 'ACTIVE', set: set('2026-11-01T00:00:00Z', null), camp: { name: 'CBO' } }, { eff: 'PAUSED', set: set('2026-11-01T00:00:00Z', null), camp: { name: 'CBO' } }], now);
  assert.equal(live.state, 'live'); assert.equal(live.n, 2);
  assert.match(live.line, /^1 ad live in "408 \| Still"\. 1 off or ended\.$/);
  const sch = metaVerdict([1, 2, 3].map(() => ({ eff: 'ACTIVE', set: set('2026-11-26T06:00:00Z', '2026-12-01T06:00:00Z'), camp: { name: 'BFCM 2026' } })), now);
  assert.equal(sch.state, 'scheduled');
  assert.match(sch.line, /^3 ads start Thu, Nov 26 in "408 \| Still", by themselves\.$/);
  const off = metaVerdict([{ eff: 'CAMPAIGN_PAUSED', set: set(null, null), camp: { name: 'Holiday 2026' } }], now);
  assert.equal(off.state, 'paused'); assert.match(off.line, /the campaign is off/);
  for (const v of [live, sch, off, metaVerdict([], now)]) assert.ok(!v.line.includes('—'));
});

await check('hands off (handsoff.js): no Yes, No or pause row on the brand; Ice & Gold and Synergy by default, a saved flag wins', async () => {
  const { handsOff, HANDS_OFF_DEFAULT } = await import('../../profit/worker/src/handsoff.js');
  assert.deepEqual([...HANDS_OFF_DEFAULT].sort(), ['brand_dental_fresh', 'brand_ice_and_gold', 'brand_veterinary_formula']);
  assert.equal(handsOff({ act_id: 'brand_ice_and_gold' }), true, 'default on');
  assert.equal(handsOff({ act_id: 'brand_dental_fresh', goals_json: '{}' }), true);
  assert.equal(handsOff({ act_id: 'brand_veterinary_formula', goals: {} }), true);
  assert.equal(handsOff({ act_id: 'brand_ice_and_gold', goals: { hands_off: false } }), false, 'a saved false turns it off');
  assert.equal(handsOff({ act_id: 'brand_alpha', goals_json: '{"hands_off":true}' }), true, 'a saved true on any brand');
  assert.equal(handsOff({ act_id: 'brand_alpha', goals_json: 'not json' }), false);
  ACCTS.push({ act_id: 'brand_ice_and_gold', name: 'Ice & Gold', currency: 'USD' }, { act_id: 'brand_dental_fresh', name: 'Dental Fresh', currency: 'USD', goals: {} });
  CALLS.push({ kind: 'cut', act_id: 'brand_ice_and_gold', brand: 'Ice & Gold', adset_id: '7001', adset: 'Statics', stake: 9000, currency: 'USD', why: 'Spent $900 with no sale.' },
    { kind: 'scale', act_id: 'brand_dental_fresh', brand: 'Dental Fresh', adset_id: '7002', adset: 'Broad', stake: 800, currency: 'USD', why: '9 sales at goal.' });
  try {
    const l = await buildBuyerList(env, d, { act: 'all' });
    assert.ok(!l.rows.some(r => r.act_id === 'brand_ice_and_gold' || r.act_id === 'brand_dental_fresh'), 'no row with a button');
    assert.deepEqual(l.quiet.filter(r => r.hidden.why === 'hands_off').map(r => r.adset_id).sort(), ['7001', '7002']);
    assert.equal(l.hidden.hands_off, 2);
    ACCTS[ACCTS.length - 2].goals = { hands_off: false };
    const l2 = await buildBuyerList(env, d, { act: 'brand_ice_and_gold' });
    assert.deepEqual(l2.rows.map(r => r.adset_id), ['7001'], 'switched off in brand settings: the call is back');
  } finally { ACCTS.splice(-2); CALLS.splice(-2); }
});

await check('hands off: the Monday test post (asana-brand.js postMonday) never posts or offers Do it on a hands-off brand', async () => {
  const { postMonday } = await import('./src/asana-brand.js');
  const fake = goals => ({ SLACK_BOT_TOKEN: 'x', DB: { prepare: sql => ({ bind(...a) { this.a = a; return this; },
    async first() { return /goals_json FROM brand_accounts/.test(sql) ? (goals === undefined ? null : { act_id: this.a[0], goals_json: JSON.stringify(goals) }) : null; },
    async all() { return { results: [] }; }, async run() { return {}; } }) } });
  assert.deepEqual(await postMonday(fake(undefined), 'brand_ice_and_gold'), { act_id: 'brand_ice_and_gold', skipped: 'hands_off' }, 'default list, no row read');
  assert.deepEqual(await postMonday(fake({}), 'brand_dental_fresh'), { act_id: 'brand_dental_fresh', skipped: 'hands_off' });
  assert.deepEqual(await postMonday(fake({ hands_off: true }), 'brand_alpha'), { act_id: 'brand_alpha', skipped: 'hands_off' }, 'a saved flag');
  const r = await postMonday(fake({}), 'brand_alpha');
  assert.notEqual(r.skipped, 'hands_off', 'a brand that is not hands off goes on to the calls');
});

console.log(`\n${n}/${n + bad} passed`);
if (bad) process.exit(1);
