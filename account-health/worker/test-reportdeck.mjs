/* Offline checks for the monthly deck's speaker notes (reportdeck.js, Hiro game plan step 10): the AI writes them from
 * the report's frozen numbers (the AI is a stub here, never called for real), a person's edits are saved and win over a
 * rewrite, the automations AI day limit and spend log are shared, a client is refused. In-memory SQLite for D1.
 *   node test-reportdeck.mjs      (from account-health/worker)
 */
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
/* the two dashes, built from char codes so this file holds neither */
const EM = String.fromCharCode(0x2014), EN = String.fromCharCode(0x2013), DASH = new RegExp('[' + EM + EN + ']');
import { handleReportDeck, writeDeckNotes, saveDeckNotes, deckFacts, cleanNotes, slideOutline, DECK_KEYS, DECK_TITLES, DECK_AI_USD, _reset } from './src/reportdeck.js';

let db;
const bindSql = sql => sql.replace(/\?(\d+)/g, (_, n) => ':p' + n);
const vals = (sql, a) => { const o = {}; for (const m of sql.matchAll(/\?(\d+)/g)) { const v = a[+m[1] - 1]; o['p' + m[1]] = v === undefined ? null : v; } return o; };
const prep = sql => { let args = []; const st = () => db.prepare(bindSql(sql));
  const o = { bind(...a) { args = a; return o; }, async first() { return st().get(vals(sql, args)) || null; }, async all() { return { results: st().all(vals(sql, args)) }; },
    async run() { if (!/\?\d/.test(sql)) { db.exec(sql); return {}; } st().run(vals(sql, args)); return {}; } };
  return o; };
const env = { DB: { prepare: prep } };
const ACCT = { act_id: 'brand_northlake', name: 'Northlake Golf', currency: 'USD' };
const DATA = {
  account: { act_id: 'brand_northlake', name: 'Northlake Golf', currency: 'USD' }, period: 'monthly', start: '2026-02-01', end: '2026-02-28', prev_start: '2026-01-01', prev_end: '2026-01-31',
  totals: { sales: 84210, spend: 30100, mer: 2.8, orders: 1210, aov: 69.6, new_orders: 610, days: 28 }, previous: { sales: 79000, spend: 28000, mer: 2.82, orders: 1150, aov: 68.7, new_orders: 590 },
  channels: [{ id: 'meta', label: 'Meta', cur: { spend: 24000, revenue: 52000, roas: 2.17, purchases: 700, source: 'Triple Whale' }, prev: { spend: 22000, revenue: 49000, roas: 2.23, source: 'Triple Whale' } },
    { id: 'email', label: 'Email', cur: { revenue: 9100 }, prev: { revenue: 8400 } }],
  weeks: [{ from: '2026-02-01', to: '2026-02-07', sales: 20000.4, spend: 7000.2 }],
  changes: { notable: [{ t: '2026-02-12', category: 'budget', summary: 'Raised the prospecting budget to $900 a day' }] },
  this_week: ['Launch the spring polo ads'], need_from_you: ['Approve the March sale dates'],
};
function fresh() {
  db = new DatabaseSync(':memory:'); _reset();
  db.exec(`CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)`);
  db.exec(`CREATE TABLE reports (act_id TEXT, period TEXT, period_start TEXT, period_end TEXT, status TEXT, summary TEXT, data_json TEXT, PRIMARY KEY (act_id, period, period_start))`);
  db.prepare(`INSERT INTO reports VALUES ('brand_northlake', 'monthly', '2026-02-01', '2026-02-28', 'draft', 'A good month: sales up 7% on January.', ?)`).run(JSON.stringify(DATA));
}
const setting = k => db.prepare(`SELECT value FROM settings WHERE key = ?`).get(k)?.value ?? null;
let calls = [], answer = null;
const NOTES = Object.fromEntries(DECK_KEYS.map(k => [k, `What we say on ${k} ${EM} with a number.`]));
const d = {
  json: (o, status = 200) => ({ status, body: o }),
  acctOf: async (e, act) => (act === ACCT.act_id ? ACCT : null),
  sessionEmail: async () => 'sam@agency.example',
  brandsFor: async () => null,
  clientScope: r => (r.headers.get('x-client') ? { brands: ['brand_northlake'] } : null),
  claude: async (e, o) => { calls.push(o); return answer ?? JSON.stringify({ notes: NOTES }); },
  getSetting: async (e, k) => setting(k),
  putSetting: async (e, k, v) => { db.prepare(`INSERT OR REPLACE INTO settings VALUES (?, ?)`).run(k, String(v)); },
};
const call = (method, path, body, headers = {}) => {
  const url = new URL('https://x.test' + path);
  return handleReportDeck(new Request(url, { method, headers: { 'content-type': 'application/json', ...headers }, ...(body ? { body: JSON.stringify(body) } : {}) }), env, url.pathname, url, d);
};
const KEY = { act: 'brand_northlake', period: 'monthly', start: '2026-02-01' };
let n = 0;
const ok = (name, fn) => Promise.resolve().then(fn).then(() => { n++; }, e => { console.error('FAILED: ' + name + '\n', e); process.exitCode = 1; });

await ok('the facts the AI reads are the frozen numbers plus the team\'s changes, plan and approved read', () => {
  const f = deckFacts(DATA, 'A good month.');
  assert.equal(f.totals.sales, 84210); assert.equal(f.totals_before.sales, 79000);
  assert.deepEqual(f.weeks, [{ from: '2026-02-01', to: '2026-02-07', sales: 20000, spend: 7000 }]);
  assert.deepEqual(f.team_changes, [{ day: '2026-02-12', what: 'Raised the prospecting budget to $900 a day' }]);
  assert.deepEqual(f.plan_next, ['Launch the spring polo ads']); assert.equal(f.approved_summary, 'A good month.');
  assert.ok(f.other_channels.some(c => c.channel === 'Email' && c.sales === 9100));
});
await ok('AI writes a note for every slide from one call (stubbed), dashes cleaned, cost counted on the automations log', async () => {
  fresh(); calls = []; answer = null;
  const r = await call('POST', '/api/report-deck/notes', KEY);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(calls.length, 1);
  assert.match(calls[0].user, /"sales":84210/); assert.match(calls[0].system, /SPEAKER NOTES/); assert.equal(calls[0].model, 'claude-sonnet-5-5');
  assert.deepEqual(Object.keys(r.body.notes), DECK_KEYS);
  assert.equal(r.body.notes.numbers, 'What we say on numbers, with a number.');
  assert.ok(!DASH.test(JSON.stringify(r.body)));
  assert.equal(r.body.estimate, true); assert.equal(r.body.usd, DECK_AI_USD);
  const day = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
  assert.equal(+setting(`aiSpend:auto:day:${day}`), DECK_AI_USD, 'shares the automations AI day log');
});
await ok('a person\'s edit is saved, marked edited, and a rewrite keeps it', async () => {
  fresh(); calls = []; answer = null;
  await call('POST', '/api/report-deck/notes', KEY);
  const s = await call('PUT', '/api/report-deck', { ...KEY, notes: { ads: `Meta carried the month ${EN} say it slowly.`, bogus: 'not a slide' } });
  assert.equal(s.status, 200);
  assert.equal(s.body.notes.ads, 'Meta carried the month, say it slowly.');
  assert.deepEqual(s.body.edited, ['ads']); assert.equal(s.body.edited_by, 'sam@agency.example');
  assert.ok(!('bogus' in s.body.notes));
  answer = JSON.stringify({ notes: { ...NOTES, ads: 'The AI again', numbers: 'New numbers note' } });
  const r = await call('POST', '/api/report-deck/notes', KEY);
  assert.equal(r.body.notes.ads, 'Meta carried the month, say it slowly.', 'the person wins');
  assert.equal(r.body.notes.numbers, 'New numbers note');
  assert.deepEqual(r.body.kept, ['ads']);
  const g = await call('GET', '/api/report-deck?act=brand_northlake&period=monthly&start=2026-02-01');
  assert.equal(g.body.notes.ads, 'Meta carried the month, say it slowly.'); assert.equal(g.body.report_status, 'draft');
});
await ok('emptying a box clears the edited mark, so the next write fills it again', async () => {
  fresh(); answer = null;
  await call('PUT', '/api/report-deck', { ...KEY, notes: { next: 'Mine' } });
  const s = await call('PUT', '/api/report-deck', { ...KEY, notes: { next: '' } });
  assert.deepEqual(s.body.edited, []);
  const r = await call('POST', '/api/report-deck/notes', KEY);
  assert.equal(r.body.notes.next, 'What we say on next, with a number.');
});
await ok('over the AI day limit: no call, plain words, the person writes them by hand', async () => {
  fresh(); calls = []; answer = null;
  const day = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
  d.putSetting(env, `aiSpend:auto:day:${day}`, '1.99');
  const r = await call('POST', '/api/report-deck/notes', KEY);
  assert.equal(r.status, 429); assert.equal(calls.length, 0);
  assert.match(r.body.error, /AI limit \(\$2\) is used up.*by hand/);
});
await ok('no report yet, a bad answer from the AI, a client login, a bad period: each refused in plain words', async () => {
  fresh(); answer = null;
  assert.equal((await call('POST', '/api/report-deck/notes', { ...KEY, start: '2026-01-01' })).status, 404);
  answer = 'sorry, no JSON here';
  const bad = await call('POST', '/api/report-deck/notes', KEY);
  assert.equal(bad.status, 400); assert.match(bad.body.error, /without JSON/);
  assert.equal((await call('GET', '/api/report-deck?act=brand_northlake&period=monthly&start=2026-02-01', null, { 'x-client': '1' })).status, 403);
  assert.equal((await call('GET', '/api/report-deck?act=brand_northlake&period=yearly&start=2026-02-01')).status, 400);
  assert.equal((await call('GET', '/api/report-deck?act=brand_northlake&period=weekly&start=2026-02-01')).status, 400, 'monthly only');
  assert.equal((await call('PUT', '/api/report-deck', { ...KEY, notes: {} })).status, 400);
  assert.equal(await call('GET', '/api/report-other'), null, 'not this module\'s route');
});
await ok('a bad answer still counts its cost (counted before it is read) and frees the press', async () => {
  fresh(); calls = []; answer = 'sorry, no JSON here';
  assert.equal((await call('POST', '/api/report-deck/notes', KEY)).status, 400);
  const day = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
  assert.equal(+setting(`aiSpend:auto:day:${day}`), DECK_AI_USD, 'the failed call is on the day log');
  assert.equal(setting('deckBusy:brand_northlake:monthly:2026-02-01'), null, 'the claim is released');
  answer = null;
  assert.equal((await call('POST', '/api/report-deck/notes', KEY)).status, 200);
});
await ok('two presses at once: one AI call, the second is refused while the first runs', async () => {
  fresh(); calls = []; answer = null;
  let open; const gate = new Promise(r => { open = r; });
  const slow = { ...d, claude: async (e, o) => { calls.push(o); await gate; return JSON.stringify({ notes: NOTES }); } };
  const first = writeDeckNotes(env, slow, ACCT, 'monthly', '2026-02-01');
  await new Promise(r => setTimeout(r, 10));
  await assert.rejects(writeDeckNotes(env, slow, ACCT, 'monthly', '2026-02-01'), e => e.status === 409 && /already being written/.test(e.message));
  open(); await first;
  assert.equal(calls.length, 1);
});
await ok('the prompt describes the slides the page sent (the same model draws them); without one, the same seven in words', async () => {
  fresh(); calls = []; answer = null;
  const slides = [{ key: 'numbers', title: 'The month in numbers', lines: [{ label: 'Store sales', value: '$84,210', note: 'up 7%' }] }, { key: 'bogus', title: 'x', lines: [] }];
  const r = await call('POST', '/api/report-deck/notes', { ...KEY, slides });
  assert.equal(r.status, 200);
  assert.match(calls[0].user, /"key":"numbers","title":"The month in numbers","lines":\["Store sales: \$84,210: up 7%"\]/);
  assert.ok(!/bogus/.test(calls[0].user));
  assert.ok(!/title \(brand and month\)/.test(calls[0].system), 'no slide list of its own in the system prompt');
  const fallback = slideOutline(null);
  assert.deepEqual(fallback.map(x => x.key), DECK_KEYS); assert.equal(fallback[1].title, DECK_TITLES.numbers);
});
await ok('a teammate held to other brands cannot read or write this deck', async () => {
  fresh();
  const held = { ...d, brandsFor: async () => new Set(['brand_other']) };
  const url = new URL('https://x.test/api/report-deck?act=brand_northlake&period=monthly&start=2026-02-01');
  assert.equal((await handleReportDeck(new Request(url), env, url.pathname, url, held)).status, 403);
  const ok2 = { ...d, brandsFor: async () => new Set(['brand_northlake']) };
  assert.equal((await handleReportDeck(new Request(url), env, url.pathname, url, ok2)).status, 200);
});
await ok('cleanNotes keeps only the slides, strips markdown marks and dashes, caps the length', () => {
  const c = cleanNotes({ title: `## Hello ${EM} there`, sales: 'x'.repeat(2000), nope: 'y', ads: 5 });
  assert.deepEqual(Object.keys(c), ['title', 'sales']);
  assert.equal(c.title, 'Hello, there'); assert.equal(c.sales.length, 1500);
});

console.log(process.exitCode ? 'test-reportdeck: FAILED' : `test-reportdeck: ${n} checks passed`);
