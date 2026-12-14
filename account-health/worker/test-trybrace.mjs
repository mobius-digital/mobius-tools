/* Offline checks for THE WEEKLY CREATOR RACE (2026-12-13, src/trybe.js race*): the week and month windows, the post
 * text (ranks only unless counts are on), standings from Trybe with Discord tags, nothing posted without the owner's
 * tap, one post per brand per Monday, a failed send gives the week back. In-memory SQLite; Trybe and Discord mocked.
 *   node test-trybrace.mjs      (from account-health/worker) */
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { raceWeek, raceText, raceStandings, raceAll, racePost, handleTrybe } from './src/trybe.js';

const db = new DatabaseSync(':memory:');
const bindSql = sql => sql.replace(/\?(\d+)/g, (_, n) => ':p' + n);
const used = sql => [...new Set([...sql.matchAll(/\?(\d+)/g)].map(m => +m[1]))];
const vals = (sql, a) => Object.fromEntries(used(sql).map(n => ['p' + n, a[n - 1] === undefined ? null : a[n - 1]]));
const stmt = sql => { let args = []; const st = () => db.prepare(bindSql(sql)); return { bind(...a) { args = a; return this; },
  async first() { return st().get(vals(sql, args)) || null; }, async all() { return { results: st().all(vals(sql, args)) }; },
  async run() { const r = st().run(vals(sql, args)); return { meta: { changes: Number(r.changes) } }; } }; };
const env = { DB: { prepare: stmt }, OWNER_EMAIL: 'cole@example.com' };
db.exec(`CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT);
  CREATE TABLE p_br_doc (act_id TEXT, line_id TEXT, key TEXT, data_json TEXT, status TEXT, source TEXT, updated_at TEXT, PRIMARY KEY (act_id, line_id, key));`);
const KEY = 'tk_live_abcdefghijklmnopqrstuvwxyz012345';
db.prepare(`INSERT INTO p_br_doc VALUES ('brand_a', '', 'trybe', ?, 'approved', 'staff', '')`).run(JSON.stringify({ key: KEY }));
db.prepare(`INSERT INTO p_br_doc VALUES ('brand_a', '', 'discord', ?, 'approved', 'staff', '')`).run(JSON.stringify({ guild_id: '9', channels: { 'level-ups': '55' }, hooks: { 'level-ups': { id: 'h1', token: 't1' } } }));
db.prepare(`INSERT INTO p_br_doc VALUES ('brand_b', '', 'trybe', ?, 'approved', 'staff', '')`).run(JSON.stringify({ key: KEY }));

let n = 0;
const ok = async (name, fn) => { await fn(); n++; console.log('PASS ', name); };

/* Trybe: different creators win the week and the month. */
const asked = [];
const perf = (id, name, cents) => ({ creator: { id, name }, performance: { trybe_gmv_cents: cents } });
const d = { centralDate: () => '2026-12-14', listBrands: async () => [{ act_id: 'brand_a', name: 'Alpha' }, { act_id: 'brand_b', name: 'Beta' }, { act_id: 'brand_c', name: 'No creators' }],
  xfetch: async u => { const url = new URL(u); asked.push(url.searchParams.get('start_date') + '..' + url.searchParams.get('end_date'));
    const month = url.searchParams.get('start_date') === '2026-11-01';
    return Response.json({ data: month ? [perf('c_dan', 'Dan Moss', 90000), perf('c_amy', 'Amy Lee', 20000)]
      : [perf('c_bob', 'Bob Stone', 12000), perf('c_amy', 'Amy Lee', 30000), perf('c_zed', 'Zed', 0), perf('c_cat', 'Cat Ruiz', 5000), perf('c_eve', 'Eve', 1000)], has_more: false }); } };

await ok('the week is last Monday to Sunday; the first Monday of a month brings last month', () => {
  assert.deepEqual(raceWeek('2026-12-14'), { monday: '2026-12-14', since: '2026-12-07', until: '2026-12-13', month: null });
  assert.deepEqual(raceWeek('2026-12-16'), { monday: '2026-12-14', since: '2026-12-07', until: '2026-12-13', month: null });
  const j = raceWeek('2027-01-04');
  assert.equal(j.since, '2026-12-28'); assert.equal(j.until, '2027-01-03');
  assert.deepEqual(j.month, { name: 'December', since: '2026-12-01', until: '2026-12-31' });
  assert.equal(raceWeek('2026-12-07').month.name, 'November');
});

await ok('the post ranks names only; counts show only when switched on; no em dashes', () => {
  const w = raceWeek('2026-12-14');
  const top = [{ name: 'Amy Lee', tag: '<@111>', sales: 300 }, { name: 'Bob Stone', sales: 120 }, { name: 'Cat Ruiz', sales: 50 }, { name: 'Eve', sales: 10 }];
  const t = raceText(w, top);
  assert.match(t, /Weekly race: Dec 7 to Dec 13/);
  assert.match(t, /🥇 <@111>\n🥈 \*\*Bob S\.\*\*\n🥉 \*\*Cat R\.\*\*/);
  assert.ok(!/Eve/.test(t), 'top 3 only');
  assert.ok(!/\$|\d+ sales/.test(t), 'no counts by default');
  assert.ok(!/[—–]/.test(t));
  assert.match(raceText(w, top, { counts: true }), /🥇 <@111> · \$300 in sales/);
  assert.ok(!/wins|winner/.test(t), 'no monthly prize unless switched on');
  assert.ok(!/winner/.test(raceText(raceWeek('2027-01-04'), top, { month: { name: 'December', winner: { name: 'Dan Moss' } } })));
  const m = raceText(raceWeek('2027-01-04'), top, { prize: 'a free putter', monthly: true, month: { name: 'December', winner: { name: 'Dan Moss' } } });
  assert.match(m, /December winner: \*\*Dan M\.\*\*\*\*\. You win a free putter/);
  assert.match(m, /Most sales this month wins a free putter/);
});

await ok('standings come from Trybe for last week, ranked by sales, tagged when the creator is in Discord', async () => {
  /* the first read makes p_dc_member; then Amy joins the server */
  await raceStandings(env, d, 'brand_a');
  db.prepare(`INSERT INTO p_dc_member (act_id, creator_id, discord_id, name) VALUES ('brand_a', 'c_amy', '111111111111111111', 'Amy')`).run();
  const r = await raceStandings(env, d, 'brand_a');
  assert.equal(r.source, 'trybe'); assert.equal(r.channel, 'level-ups');
  assert.ok(asked.includes('2026-12-07..2026-12-13'));
  assert.deepEqual(r.top.map(t => [t.rank, t.name, t.sales]), [[1, 'Amy L.', 300], [2, 'Bob S.', 120], [3, 'Cat R.', 50]]);
  assert.equal(r.top[0].tag, '<@111111111111111111>');
  assert.equal(r.month, null); assert.equal(r.prize, 'a free product'); assert.equal(r.prize_confirmed, false);
  assert.equal(r.posted, null); assert.equal(r.skipped, null);
  assert.ok(!/\$/.test(r.text));
});

await ok('the monthly prize is off until switched on; then the first Monday of a month names last month\'s winner', async () => {
  const off = await raceStandings(env, d, 'brand_a', { today: '2026-12-07' });
  assert.equal(off.monthly_on, false); assert.equal(off.month, null); assert.ok(!/winner|wins/.test(off.text));
  db.prepare(`INSERT INTO settings VALUES ('trybeRaceMonthly', 'on')`).run();
  const r = await raceStandings(env, d, 'brand_a', { today: '2026-12-07' });
  assert.equal(r.month.name, 'November'); assert.equal(r.month.winner.name, 'Dan Moss');
  assert.match(r.text, /November winner: \*\*Dan M\.\*\*/);
  db.prepare(`DELETE FROM settings WHERE key = 'trybeRaceMonthly'`).run();
});

await ok('all brands: only Trybe or GoAffPro brands; a brand with no Discord says so', async () => {
  const all = await raceAll(env, d, await d.listBrands());
  assert.deepEqual(all.brands.map(b => b.act), ['brand_a', 'brand_b']);
  assert.equal(all.brands[1].channel, null); assert.match(all.brands[1].skipped, /No creator Discord/);
});

const sent = [];
globalThis.fetch = async (u, o) => { sent.push({ u, body: JSON.parse(o.body) }); if (FAIL) return new Response('no', { status: 500 }); return Response.json({ id: 'msg1' }); };
let FAIL = false;
const req = (method, path, body, who = 'cole@example.com') => handleTrybe(new Request('https://x' + path, { method, ...(body ? { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } } : {}) }),
  env, new URL('https://x' + path), path.split('?')[0], (j, s = 200) => ({ s, j }),
  { isAdmin: async () => true, deps: d, sessionEmail: async () => who, brandsFor: async () => null, resolveBrandId: async (e, x) => x });

await ok('the GET draft never posts; only Cole can post, and only once a week', async () => {
  const g = await req('GET', '/api/trybe/race?act=all');
  assert.equal(g.s, 200, JSON.stringify(g.j)); assert.equal(g.j.brands.length, 2); assert.equal(g.j.counts_on, false);
  assert.equal(sent.length, 0);
  const nope = await req('POST', '/api/trybe/race', { act: 'brand_a' }, 'ahsan@example.com');
  assert.equal(nope.s, 403); assert.equal(sent.length, 0);
  const yes = await req('POST', '/api/trybe/race', { act: 'brand_a' });
  assert.equal(yes.s, 200, JSON.stringify(yes.j)); assert.equal(sent.length, 1);
  assert.match(sent[0].u, /webhooks\/h1\/t1/);
  assert.deepEqual(sent[0].body.allowed_mentions, { parse: [], users: ['111111111111111111'] });
  const again = await req('POST', '/api/trybe/race', { act: 'brand_a' });
  assert.equal(again.s, 400); assert.match(again.j.error, /already went out/); assert.equal(sent.length, 1);
  const shown = await req('GET', '/api/trybe/race?act=brand_a');
  assert.equal(shown.j.posted.id, 'msg1'); assert.equal(shown.j.posted.by, 'cole@example.com');
});

await ok('a failed send gives the week back so the next tap can post', async () => {
  FAIL = true;
  await assert.rejects(() => racePost(env, d, 'brand_a', { today: '2026-12-21' }), /Discord answered 500/);
  FAIL = false;
  const r = await racePost(env, d, 'brand_a', { today: '2026-12-21' });
  assert.equal(r.posted.id, 'msg1');
});

await ok('counts and the prize are Cole\'s switches', async () => {
  assert.equal((await req('PUT', '/api/trybe/race-counts', { on: true }, 'ahsan@example.com')).s, 403);
  assert.equal((await req('PUT', '/api/trybe/race-counts', { on: true })).j.counts_on, true);
  assert.equal((await req('PUT', '/api/trybe/race-monthly', { on: true }, 'ahsan@example.com')).s, 403);
  assert.equal((await req('PUT', '/api/trybe/race-monthly', { on: true })).j.monthly_on, true);
  const p = await req('PUT', '/api/trybe/race-prize', { act: 'brand_a', prize: 'a free mini putter' });
  assert.equal(p.j.prize_confirmed, true);
  const r = await raceStandings(env, d, 'brand_a', { today: '2026-12-28' });
  assert.match(r.text, /· \$300 in sales/); assert.match(r.text, /wins a free mini putter/);
});

console.log(`trybrace: ${n} passed`);
