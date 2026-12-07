/* Offline checks for Creator Hub v3 (src/amb.js, 2026-12-07): the Week Card, its staff routes and the public hub payload.
 *   node test-amb-week.mjs      (from profit/worker)
 * A real SQLite (node:sqlite) stands in for D1, loaded from schema.sql plus the tables the routes read from other
 * workers. Checks: cleanWeek keeps the v3 fields and drops bad ones; the Monday and Friday texts never carry a dollar
 * figure, a sales count or sale talk; sale videos never reach a creator (hub winners, the card's picks, the vault); the
 * 7-day window; draft, save, publish, recording and discard; Lucky left out of the all-brands list; the week routes are
 * not open to a client login; PUT /api/amb/brand keeps the v3 fields. */
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const db = new DatabaseSync(':memory:');
for (const st of readFileSync(new URL('./schema.sql', import.meta.url), 'utf8').split(/;\s*\n/)) { const s = st.trim(); if (s) db.exec(s); }
db.exec(`CREATE TABLE IF NOT EXISTS brand_accounts (act_id TEXT PRIMARY KEY, name TEXT, currency TEXT, active INTEGER DEFAULT 1, demo INTEGER DEFAULT 0);
  CREATE TABLE IF NOT EXISTS p_br_doc (act_id TEXT, line_id TEXT, key TEXT, data_json TEXT, status TEXT, source TEXT, updated_at TEXT, PRIMARY KEY (act_id, line_id, key));
  CREATE TABLE IF NOT EXISTS connections (id TEXT, brand_id TEXT, kind TEXT, external_id TEXT);
  CREATE TABLE IF NOT EXISTS ads (act_id TEXT, ad_id TEXT, name TEXT, media_type TEXT, status TEXT);
  CREATE TABLE IF NOT EXISTS ad_daily (act_id TEXT, ad_id TEXT, date TEXT, spend REAL, impressions INTEGER, video_3s INTEGER, revenue REAL, purchases REAL);
  CREATE TABLE IF NOT EXISTS tw_ad_attr (act_id TEXT, date TEXT, ad_id TEXT, model TEXT, revenue REAL, orders REAL, platform TEXT);
  CREATE TABLE IF NOT EXISTS p_trybe_ad (act_id TEXT, ad_id TEXT, trybe_id TEXT, name TEXT, start_time TEXT, created_time TEXT);
  CREATE TABLE IF NOT EXISTS p_trybe_sub (act_id TEXT, sub_id TEXT, trybe_id TEXT, creator_id TEXT, creator TEXT, status TEXT, product TEXT, angle TEXT, transcript TEXT, thumb TEXT, media TEXT);`);
const bindSql = sql => sql.replace(/\?(\d+)/g, (_, n) => ':p' + n);
const vals = a => Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v === undefined ? null : v]));
const stmt = sql => { let args = []; const st = () => db.prepare(bindSql(sql)); return { bind(...a) { args = a; return this; }, async first() { return st().get(vals(args)) || null; }, async all() { return { results: st().all(vals(args)) }; }, async run() { st().run(vals(args)); return {}; } }; };
const env = { DB: { prepare: stmt } };
const ins = (t, ...v) => db.prepare(`INSERT INTO ${t} VALUES (${v.map(() => '?').join(',')})`).run(...v);
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });

const amb = await import('./src/amb.js');
const { cleanWeek, mondayText, fridayText, isSaleVideo, isSaleLine, weekWinners, publicWinners, centralToday, handleStaff, handlePublic, ensureV3, V3_KEYS } = amb;
const { CLIENT_RULES } = await import('./src/brandguard.js');
await ensureV3(env);

const addDays = (d, n) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const TODAY = centralToday();
const A = 'brand_dartee', LUCKY = 'brand_lucky_golf';
ins('brand_accounts', A, 'Dartee', 'USD', 1, 0);
ins('brand_accounts', LUCKY, 'Lucky Golf', 'USD', 1, 0);
ins('connections', 'c1', A, 'meta', 'act_9');
db.prepare(`INSERT INTO p_amb_brand (act_id, slug, live, display_name) VALUES (?, ?, 1, ?)`).run(A, 'dartee', 'Dartee');
db.prepare(`INSERT INTO p_amb_brand (act_id, slug, live, display_name) VALUES (?, ?, 1, ?)`).run(LUCKY, 'lucky', 'Lucky Golf');
const IDEA = 'aaaaaaaaaaaaaaaa', IDEA2 = 'bbbbbbbbbbbbbbbb';
db.prepare(`INSERT INTO p_amb_angle (id, act_id, status, title, argument, openers_json, shots_json) VALUES (?, ?, 'live', ?, ?, '[]', '[]')`).run(IDEA, A, 'The gift reveal', 'Hand it over on camera.');
db.prepare(`INSERT INTO p_amb_angle (id, act_id, status, title, argument, openers_json, shots_json) VALUES (?, ?, 'live', ?, ?, '[]', '[]')`).run(IDEA2, A, 'First round with it', 'Wear it for nine holes.');

/* Five creator videos. Two pitch a sale (one in its first line, one later in the transcript); one has a sale angle. */
const SUBS = [
  ['sub_evan01', 'T1', 'Evan Olsen', 'Dartee Golf is innovating in the golf industry. It holds everything.', ''],
  ['sub_anth02', 'T2', 'Anthony King', 'Right now, the golf utility belt you always wanted is on a Black Friday discount.', ''],
  ['sub_jess03', 'T3', 'Jesse Smith', 'Guys, this belt is great. Dartee is doing their Black Friday Sale this week.', ''],
  ['sub_cale04', 'T4', 'Caleb Grant', 'Here is exactly what you get when you order your belt.', 'Cyber Monday deal'],
  ['sub_patr05', 'T5', 'Patrick Brown', 'From fairways to dressing up, one belt that finishes the look.', ''],
  ['sub_oldd06', 'T6', 'Olivia Dean', 'This one sold eight days ago.', ''],
];
for (const [sub, tid, who, tr, angle] of SUBS) ins('p_trybe_sub', A, sub, tid, 'cr_' + tid, who, 'approved', 'Utility Belt', angle, tr, 'https://cdn.jointrybe.com/x.jpg', 'video');
/* ad, trybe id, orders, days ago */
const ADS = [['ad1', 'T1', 3, 0], ['ad2', 'T2', 9, 1], ['ad3', 'T3', 8, 2], ['ad4', 'T4', 7, 3], ['ad5', 'T5', 2, 6], ['ad6', 'T6', 20, 7]];
for (const [ad, tid, ord, ago] of ADS) {
  ins('p_trybe_ad', A, ad, tid, `trybe=${tid}`, null, null);
  ins('tw_ad_attr', A, addDays(TODAY, -ago), ad, 'lastPlatformClick', ord * 50, ord, 'meta');
}
/* Account video ads for the vault: a Black Friday ad by name, a creator ad whose video is a sale video, a clean one. */
for (const [ad, name] of [['v1', 'EBF9-4H video'], ['v2', 'trybe=T2'], ['v3', 'Fairway story 03'], ['ad2', 'trybe=T2'], ['ad1', 'trybe=T1']]) ins('ads', 'act_9', ad, name, 'video', 'ACTIVE');
ins('p_trybe_ad', A, 'v2', 'T2', 'trybe=T2', null, null);
for (const [ad, ord] of [['v1', 30], ['v2', 25], ['v3', 10]]) ins('tw_ad_attr', A, addDays(TODAY, -10), ad, 'lastPlatformClick', ord * 50, ord, 'meta');

const checks = [];
async function check(name, fn) { try { await fn(); checks.push(true); console.log('PASS ', name); } catch (e) { checks.push(false); console.log('FAIL ', name, '\n      ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n      ')); } }
const call = async (method, path, body, headers = {}) => {
  const url = new URL('https://x' + path);
  const req = new Request(url, { method, headers: { 'Content-Type': 'application/json', ...headers }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const res = await handleStaff(req, env, url, url.pathname, json, { who: async () => 'cole@example.com', via: headers['X-Via'] || null });
  return { status: res.status, body: await res.json() };
};
const row = () => db.prepare(`SELECT week_json, week_next_json FROM p_amb_brand WHERE act_id = ?`).get(A);
const DIGITS_OR_SALES = /\$\s?\d|\b\d+\s+(sales?|orders?)\b/i;

await check('cleanWeek keeps the v3 fields, clips them, and drops bad ones', () => {
  const w = cleanWeek({ title: 'Gift Week', ask: { text: 'x'.repeat(200), due: '2026-12-10' }, script_id: 'not-an-id', week_of: '2026-12-07',
    winners: [{ sub_id: 'sub_evan01', why: 'y'.repeat(150) }, { sub_id: 'sub_evan01' }, { sub_id: 'bad id!' }, { sub_id: 'sub_patr05' }, { sub_id: 'sub_cale04' }, { sub_id: 'sub_jess03' }] });
  assert.equal(w.ask.text.length, 160); assert.equal(w.ask.due, '2026-12-10');
  assert.deepEqual(w.winners.map(x => x.sub_id), ['sub_evan01', 'sub_patr05', 'sub_cale04']);
  assert.equal(w.winners[0].why.length, 120);
  assert.equal(w.script_id, ''); assert.equal(w.week_of, '2026-12-07'); assert.equal(w.status, 'live');
  assert.equal(cleanWeek({}), null, 'an empty card is no card');
  assert.ok(cleanWeek({ ask: { text: 'Film one' } }), 'an ask alone is a card');
});

await check('Monday text: theme, the ask with its date, the call, the ideas, the hub link, no em dash', () => {
  const t = mondayText({ title: 'Gift Week', ask: { text: 'Film one gift video', due: '2026-12-10' }, call: { when: 'Mondays at 5:00 pm Central', join: 'https://meet.google.com/abc' },
    daily: [{ title: 'The gift reveal' }, { angle_id: IDEA2 }] }, 'dartee', id => (id === IDEA2 ? 'First round with it' : ''));
  assert.match(t, /This week: Gift Week/); assert.match(t, /The ask: Film one gift video, by Thu, Dec 10\./);
  assert.match(t, /https:\/\/meet\.google\.com\/abc/); assert.match(t, /1\. The gift reveal/); assert.match(t, /2\. First round with it/);
  assert.match(t, /https:\/\/mobiuslocus\.com\/angles\/dartee\//); assert.doesNotMatch(t, /[–—]/);
});

await check('Friday text: ranks and why, never a dollar figure, a sales count or sale talk', () => {
  const t = fridayText([{ rank: 1, name: 'Evan O.', product: 'Utility Belt', why: 'Shows the belt in the first second.' },
    { rank: 2, name: 'Anthony K.', product: 'Utility Belt', why: 'Sold 12 sales for $600.' },
    { rank: 3, name: 'Caleb G.', product: 'Utility Belt', why: 'Leads with the Black Friday deal.' },
    { rank: 4, name: 'Jesse S.', product: 'Utility Belt', why: 'A sale video.', sale: true }], 'dartee', 'Gift Week');
  assert.match(t, /#1 Evan O\., Utility Belt/); assert.match(t, /Shows the belt/);
  assert.doesNotMatch(t, DIGITS_OR_SALES); assert.doesNotMatch(t, /black friday/i); assert.doesNotMatch(t, /Jesse/);
  assert.match(t, /angles\/dartee\/#winners/);
});

await check('sale videos: first line, later in the transcript, or the Trybe angle', () => {
  assert.equal(isSaleVideo({ transcript: SUBS[0][3] }), false);
  assert.equal(isSaleVideo({ transcript: SUBS[1][3] }), true);
  assert.equal(isSaleVideo({ transcript: SUBS[2][3] }), true, 'Black Friday after the first sentence');
  assert.equal(isSaleVideo({ transcript: SUBS[3][3], angle: 'Cyber Monday deal' }), true);
  assert.equal(isSaleVideo({ transcript: 'Love this belt. Comes with free shipping too.' }), false, 'a later "free" is not a sale pitch');
  for (const l of ['Use my code GOLF', 'Buy one, get one', '20% off today', 'The holiday bundle', 'Only $79']) assert.equal(isSaleLine(l), true, l);
  for (const l of ['Here is exactly what you get', 'One belt that finishes the look']) assert.equal(isSaleLine(l), false, l);
});

await check('7-day winners: today and the 6 days before, sale videos flagged; the public list drops them and the counts', async () => {
  const w = await weekWinners(env, A, 10);
  assert.deepEqual(w.map(x => x.sub_id), ['sub_anth02', 'sub_jess03', 'sub_cale04', 'sub_evan01', 'sub_patr05'], 'day 7 (Olivia) is out');
  assert.deepEqual(w.filter(x => x.sale).map(x => x.sub_id), ['sub_anth02', 'sub_jess03', 'sub_cale04']);
  const p = publicWinners(w, 5);
  assert.deepEqual(p.map(x => [x.rank, x.name]), [[1, 'Evan O.'], [2, 'Patrick B.']]);
  for (const x of p) { assert.equal('orders' in x, false); assert.equal('sale' in x, false); assert.equal(isSaleLine(x.line), false); }
});

await check('PUT draft with nothing starts as a copy of the live card, without approval fields', async () => {
  db.prepare(`UPDATE p_amb_brand SET week_json = ? WHERE act_id = ?`).run(JSON.stringify(cleanWeek({ title: 'Live week', pay: '15%', discord: 'https://discord.gg/x',
    call: { when: 'Mondays at 5:00 pm Central', join: 'https://meet.google.com/abc', recordings: [{ title: 'Call, Mon, Nov 30', url: 'https://youtu.be/old' }] },
    approved_at: '2026-11-30T14:00:00Z', approved_by: 'Cole' })), A);
  const r = await call('PUT', '/api/amb/week', { act: A, slot: 'next', week: {} });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const n = JSON.parse(row().week_next_json);
  assert.equal(n.title, 'Live week'); assert.equal(n.status, 'draft'); assert.equal(n.approved_at, ''); assert.equal(n.approved_by, '');
  assert.ok(r.body.next && r.body.week && Array.isArray(r.body.winners7));
});

await check('PUT draft merges a patch and keeps only this brand\'s videos as winners', async () => {
  const r = await call('PUT', '/api/amb/week', { act: A, slot: 'next', week: { title: 'Gift Week', ask: { text: 'Film one gift video', due: '2026-12-10' }, script_id: IDEA,
    daily: [{ day: 'Mon', angle_id: IDEA }], winners: [{ sub_id: 'sub_evan01', why: 'Belt on in second one.' }, { sub_id: 'sub_nobody9', why: 'x' }, { sub_id: 'sub_anth02', why: 'Sold on the deal.' }] } });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const n = JSON.parse(row().week_next_json);
  assert.equal(n.title, 'Gift Week'); assert.equal(n.call.join, 'https://meet.google.com/abc', 'the call stays from the live card');
  assert.equal(n.daily[0].title, 'The gift reveal', 'an idea sent by id takes its title');
  assert.deepEqual(n.winners.map(x => x.sub_id), ['sub_evan01', 'sub_anth02']);
  assert.doesNotMatch(r.body.messages.monday_next, /[–—]/);
  assert.doesNotMatch(r.body.messages.friday, DIGITS_OR_SALES);
  assert.doesNotMatch(r.body.messages.friday, /Anthony/, 'a picked sale video stays out of the Friday post');
  assert.equal(r.body.winners7.find(x => x.sub_id === 'sub_anth02').sale, true);
});

await check('publish: the draft goes live with who approved it, recordings kept, draft cleared', async () => {
  const r = await call('POST', '/api/amb/week/publish', { act: A, week: { call: { recordings: [{ title: 'Call, Mon, Dec 7', url: 'https://youtu.be/new' }] } } }, { 'X-Via': 'claude-code' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const { week_json, week_next_json } = row(); const w = JSON.parse(week_json);
  assert.equal(week_next_json, null);
  assert.equal(w.status, 'live'); assert.equal(w.title, 'Gift Week'); assert.equal(w.approved_by, 'cole@example.com via Claude Code'); assert.ok(w.approved_at);
  assert.equal(w.pay, '15%'); assert.equal(w.discord, 'https://discord.gg/x');
  assert.deepEqual(w.call.recordings.map(x => x.url), ['https://youtu.be/new', 'https://youtu.be/old']);
  assert.equal((await call('POST', '/api/amb/week/publish', { act: A })).status, 400, 'nothing left to publish');
});

await check('recording: newest first, no duplicates, https only', async () => {
  assert.equal((await call('POST', '/api/amb/week/recording', { act: A, url: 'http://insecure' })).status, 400);
  await call('POST', '/api/amb/week/recording', { act: A, url: 'https://youtu.be/third' });
  await call('POST', '/api/amb/week/recording', { act: A, url: 'https://youtu.be/new' });
  const w = JSON.parse(row().week_json);
  assert.deepEqual(w.call.recordings.map(x => x.url), ['https://youtu.be/new', 'https://youtu.be/third', 'https://youtu.be/old']);
  assert.match(w.call.recordings[1].title, /^Call, /);
  assert.equal(w.approved_by, 'cole@example.com via Claude Code', 'adding a recording keeps the approval');
});

await check('save live card keeps its approval; discard drops only the draft', async () => {
  await call('PUT', '/api/amb/week', { act: A, slot: 'live', week: { offer: { head: '' }, ask: { text: 'Film two gift videos' } } });
  let w = JSON.parse(row().week_json);
  assert.equal(w.ask.text, 'Film two gift videos'); assert.equal(w.ask.due, '2026-12-10', 'a merged patch keeps the due date');
  assert.equal(w.approved_by, 'cole@example.com via Claude Code');
  await call('PUT', '/api/amb/week', { act: A, slot: 'next', week: { title: 'Next' } });
  assert.ok(row().week_next_json);
  const r = await call('DELETE', `/api/amb/week?act=${A}`);
  assert.equal(r.status, 200); assert.equal(row().week_next_json, null); w = JSON.parse(row().week_json); assert.equal(w.title, 'Gift Week');
});

await check('all brands: every hub brand but Lucky', async () => {
  const r = await call('GET', '/api/amb/week?act=all');
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body.brands.map(b => b.act_id), [A]);
  assert.equal(r.body.brands[0].hub_url, 'https://mobiuslocus.com/angles/dartee/');
});

await check('a client login has no rule for the week routes (brandguard sends it nothing)', () => {
  for (const p of ['/api/amb/week', '/api/amb/week/publish', '/api/amb/week/recording']) {
    const open = CLIENT_RULES.filter(r => (r.p && r.p === p) || (r.re && r.re.test(p)));
    assert.equal(open.length, 0, `${p} is open to clients`);
  }
});

await check('PUT /api/amb/brand with an old-style week keeps the v3 fields', async () => {
  const before = JSON.parse(row().week_json);
  const r = await call('PUT', '/api/amb/brand', { act: A, week: { title: 'Gift Week', offer: { head: '', line: '' }, daily: before.daily, pay: '15%' } });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const w = JSON.parse(row().week_json);
  for (const k of V3_KEYS) assert.deepEqual(w[k], before[k], k);
});

await check('public hub: winners ranks only and no sale video, the card\'s picks without sale videos, vault without sale ads', async () => {
  const url = new URL('https://x/api/angles/dartee');
  const res = await handlePublic(new Request(url), env, url, url.pathname, json, {});
  const d = await res.json();
  assert.equal(res.status, 200, JSON.stringify(d));
  assert.equal('leaders' in d, false);
  assert.deepEqual(d.winners.map(x => x.name), ['Evan O.', 'Patrick B.']);
  for (const x of d.winners) assert.equal('orders' in x, false);
  assert.deepEqual(d.brand.week.winners.map(x => [x.rank, x.name]), [[1, 'Evan O.']], 'the picked sale video is left out');
  for (const k of ['status', 'approved_at', 'approved_by', 'selling', 'same', 'deals']) assert.equal(k in d.brand.week, false, k);
  assert.deepEqual(d.vault.map(x => x.ad_id), ['v3', 'ad1'], 'EBF ad and the sale creator videos are out');
  const text = JSON.stringify(d);
  assert.doesNotMatch(text, /black friday|cyber monday/i);
});

const failed = checks.filter(x => !x).length;
console.log(`\n${checks.length - failed} of ${checks.length} passed`);
process.exit(failed ? 1 : 0);
