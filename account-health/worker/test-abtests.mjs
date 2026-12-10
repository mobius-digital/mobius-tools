/* Offline checks for NAMED TESTS (2026-12-10, src/abtests.js; Hiro game plan step 8): the team names a test (question,
 * read day), edits it, marks it read with a one line takeaway and stops tracking it; a client reads its own brand only,
 * with no team names, and every write is refused; validation words; a teammate held to one brand; the migration file
 * matches the table the worker makes. Drives the REAL account-health worker in node against an in-memory SQLite.
 *   node --import ./stubwasm.mjs test-abtests.mjs      (from account-health/worker)
 */
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { cleanTest } from './src/abtests.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..');
const results = [];
async function check(name, fn) { try { await fn(); results.push(true); console.log('PASS ', name); } catch (e) { results.push(false); console.log('FAIL ', name, '\n      ' + (e.stack || e.message).split('\n').slice(0, 4).join('\n      ')); } }

const mkDb = () => {
  const db = new DatabaseSync(':memory:');
  const bindSql = sql => { let hi = 0; return sql.replace(/\?(\d*)/g, (_, n) => { if (n) { hi = Math.max(hi, +n); return ':p' + n; } hi++; return ':p' + hi; }); };
  const vals = (a, sql) => { const used = new Set([...bindSql(sql).matchAll(/:p(\d+)/g)].map(m => 'p' + m[1])); return Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v === undefined ? null : typeof v === 'boolean' ? +v : v]).filter(([k]) => used.has(k))); };
  const stmt = sql => { let args = []; const st = () => db.prepare(bindSql(sql)); return { bind(...a) { args = a; return this; }, async first() { return st().get(vals(args, sql)) || null; }, async all() { return { results: st().all(vals(args, sql)) }; }, async run() { const r = st().run(vals(args, sql)); return { meta: { changes: r.changes } }; } }; };
  return { db, DB: { prepare: stmt, async batch(list) { const out = []; for (const s of list) out.push(await s.run()); return out; } } };
};
const { db, DB } = mkDb();
const load = f => { for (const st of fs.readFileSync(f, 'utf8').replace(/--[^\n]*/g, '').split(/;\s*(?:\n|$)/)) { try { if (st.trim()) db.exec(st); } catch { /* re-applied */ } } };
load(path.join(root, 'profit', 'worker', 'schema.sql'));
load(path.join(root, 'profit', 'worker', 'migrations', 'brand-001.sql'));
load(path.join(here, 'schema.sql'));
db.exec(`INSERT INTO brands (id, slug, name, status, currency, tz, source) VALUES
  ('brand_alpha', 'alpha', 'Alpha Golf', 'active', 'USD', 'America/Chicago', 'locus'),
  ('brand_beta', 'beta', 'Beta Socks', 'active', 'USD', 'America/Chicago', 'locus')`);

const SECRET = 'test-session-secret';
const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const mint = email => { const p = b64u(`${email}|${Date.now() + 3600e3}`); return `mds.${p}.${b64u(crypto.createHmac('sha256', SECRET).update(p).digest())}`; };
db.prepare(`INSERT INTO settings (key, value) VALUES ('clientUsers', ?)`).run(JSON.stringify({
  'ann@alpha.test': { brands: ['brand_alpha'], name: 'Ann' },
  'abe@alpha.test': { brands: ['brand_alpha'], name: 'Abe' },
  'bo@beta.test': { brands: ['brand_beta'], name: 'Bo' },
}));
const ANN = mint('ann@alpha.test'), ABE = mint('abe@alpha.test'), BO = mint('bo@beta.test');
const TEAM = mint('jo@go-mobius-digital.com'), OWNER = mint('cole@go-mobius-digital.com');


globalThis.fetch = async url => new Response(JSON.stringify({ error: 'offline: ' + String(url?.url || url) }), { status: 503 });
const AH = (await import('./src/worker.js')).default;
const env = { DB, ADMIN_TOKEN: 'tok', SESSION_SECRET: SECRET };
const call = async (method, p, body, auth = 'tok') => {
  const headers = { 'Content-Type': 'application/json' };
  if (auth) headers.Authorization = `Bearer ${auth}`;
  const r = await AH.fetch(new Request(`https://ah.test${p}`, { method, headers, ...(body ? { body: JSON.stringify(body) } : {}) }), env, { waitUntil() {} });
  const j = await r.json().catch(() => ({}));
  return { status: r.status, j };
};
const TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const D = n => { const x = new Date(TODAY + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const t = (act, o = {}) => ({ act, test_key: 'meta:as_1', platform: 'meta', level: 'ad set', object_name: 'Test | Hook A vs B', question: 'Does a question hook beat a claim hook?', read_on: D(10), ...o });
const ids = {};

await check('the team names a test: stored on the brand, who named it; a second save updates it in place; started only when given', async () => {
  const r = await call('POST', '/api/abtests', t('brand_alpha', { started: D(-2) }), TEAM);
  assert.equal(r.status, 200, JSON.stringify(r.j));
  ids.a = r.j.test.id;
  const row = db.prepare(`SELECT * FROM p_test WHERE id = ?`).get(ids.a);
  assert.equal(row.act_id, 'brand_alpha'); assert.equal(row.test_key, 'meta:as_1'); assert.equal(row.question, 'Does a question hook beat a claim hook?');
  assert.equal(row.read_on, D(10)); assert.equal(row.started, D(-2)); assert.equal(row.created_by, 'Jo');
  const again = await call('POST', '/api/abtests', t('brand_alpha', { question: 'Question hook vs claim hook?', read_on: D(12) }), OWNER);
  assert.equal(again.status, 200); assert.equal(again.j.test.id, ids.a, 'the same key edits the same test');
  const n = db.prepare(`SELECT COUNT(*) AS n, MAX(question) AS q, MAX(started) AS s, MAX(updated_by) AS u FROM p_test`).get();
  assert.deepEqual({ ...n }, { n: 1, q: 'Question hook vs claim hook?', s: D(-2), u: 'Cole' }, 'an edit without a start day keeps the one given');
  const admin = await call('POST', '/api/abtests', t('brand_beta', { test_key: 'klaviyo:01ABC', platform: 'klaviyo', level: 'campaign', read_on: null }));
  assert.equal(admin.status, 200, JSON.stringify(admin.j)); ids.b = admin.j.test.id;
  assert.equal(db.prepare(`SELECT started FROM p_test WHERE id = ?`).get(ids.b).started, null, 'naming never fills in a start day (it would reset the wait)');
});

await check('validation: brand, key, platform, level, question, dates and lengths, each with plain words', async () => {
  const cases = [
    [{ act: undefined }, /brand/i], [{ act: 'all' }, /brand/i], [{ act: 'brand_nope' }, /No such brand/],
    [{ test_key: '' }, /Pick the ad set/], [{ test_key: 'meta:' }, /not one/], [{ test_key: 'google:x', platform: 'meta' }, /not one/],
    [{ platform: 'snap', test_key: 'snap:1' }, /Pick the ad set/], [{ level: 'ad' }, /Level/], [{ question: '   ' }, /question/],
    [{ question: 'x'.repeat(241) }, /under 240/], [{ read_on: '2026-02-30' }, /read day/], [{ read_on: 'soon' }, /read day/],
    [{ started: D(-1), read_on: D(-2) }, /before the test starts/], [{ started: D(2) }, /future/],
    [{ read_on: D(400) }, /within a year/], [{ read_on: D(-400) }, /within a year/],
    [{ level: 'ad group' }, /Meta test runs in an ad set or a campaign/], [{ test_key: 'klaviyo:c9', platform: 'klaviyo', level: 'ad set' }, /Klaviyo test runs in a campaign/],
  ];
  for (const [o, re] of cases) {
    const body = t('brand_alpha', o); if ('act' in o) body.act = o.act;
    const r = await call('POST', '/api/abtests', body, TEAM);
    assert.ok(r.status === 400 || r.status === 404, JSON.stringify(o) + ' answered ' + r.status);
    assert.match(r.j.error, re, JSON.stringify(o) + ': ' + r.j.error);
  }
  assert.equal(cleanTest(t('x', { question: 'Line one\nline two ' + String.fromCharCode(0x2014) + ' three' })).question, 'Line one line two, three', 'one line, no long dash');
  assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM p_test`).get().n, 2, 'nothing bad was stored');
});

await check('mark read with a one line takeaway; an empty takeaway is refused; take it back with unread', async () => {
  assert.equal((await call('POST', '/api/abtests/read', { act: 'brand_alpha', id: ids.a, takeaway: '  ' }, TEAM)).status, 400);
  const r = await call('POST', '/api/abtests/read', { act: 'brand_alpha', id: ids.a, takeaway: 'Question hooks won: 2x the sales per click.' }, TEAM);
  assert.equal(r.status, 200, JSON.stringify(r.j));
  assert.equal(r.j.test.takeaway, 'Question hooks won: 2x the sales per click.'); assert.ok(r.j.test.read_at); assert.equal(r.j.test.read_by, 'Jo');
  assert.equal((await call('POST', '/api/abtests/read', { act: 'brand_beta', id: ids.a, takeaway: 'x' }, TEAM)).status, 404, 'the id must be on the named brand');
  const u = await call('POST', '/api/abtests/read', { act: 'brand_beta', id: ids.b, unread: true }, TEAM);
  assert.equal(u.status, 200); assert.equal(u.j.test.read_at, null);
});

await check('a client reads its own brand only, with no team names; every write is 403 and changes nothing', async () => {
  const r = await call('GET', '/api/abtests?act=brand_alpha', null, ANN);
  assert.equal(r.status, 200, JSON.stringify(r.j));
  assert.equal(r.j.tests.length, 1); assert.equal(r.j.tests[0].takeaway, 'Question hooks won: 2x the sales per click.');
  const raw = JSON.stringify(r.j);
  for (const k of ['created_by', 'read_by', 'updated_by', 'Jo', 'Cole']) assert.ok(!raw.includes(k), 'leaked ' + k);
  assert.equal((await call('GET', '/api/abtests?act=brand_beta', null, ANN)).status, 403, 'another brand');
  assert.equal((await call('GET', '/api/abtests?act=all', null, ANN)).status, 403);
  assert.equal((await call('GET', '/api/abtests', null, ANN)).status, 403, 'no brand');
  const before = JSON.stringify(db.prepare(`SELECT * FROM p_test ORDER BY id`).all());
  for (const [m, p, b] of [['POST', '/api/abtests', t('brand_alpha', { question: 'Client wrote this' })], ['POST', '/api/abtests/read', { act: 'brand_alpha', id: ids.a, takeaway: 'Client' }],
    ['POST', '/api/abtests/read', { act: 'brand_alpha', id: ids.a, unread: true }], ['DELETE', '/api/abtests', { act: 'brand_alpha', id: ids.a }]]) {
    const w = await call(m, p, b, ANN);
    assert.equal(w.status, 403, `${m} ${p} answered ${w.status}`);
  }
  assert.equal(JSON.stringify(db.prepare(`SELECT * FROM p_test ORDER BY id`).all()), before);
});

await check('the team reads with names; a teammate held to one brand reaches only that brand; no sign-in is refused', async () => {
  const r = await call('GET', '/api/abtests?act=brand_alpha', null, TEAM);
  assert.equal(r.status, 200); assert.equal(r.j.tests[0].read_by, 'Jo');
  db.prepare(`INSERT INTO settings (key, value) VALUES ('userBrands', ?)`).run(JSON.stringify({ 'kim@go-mobius-digital.com': ['brand_beta'] }));
  const KIM = mint('kim@go-mobius-digital.com');
  assert.equal((await call('GET', '/api/abtests?act=brand_alpha', null, KIM)).status, 403);
  assert.equal((await call('POST', '/api/abtests', t('brand_alpha'), KIM)).status, 403);
  assert.equal((await call('GET', '/api/abtests?act=brand_beta', null, KIM)).status, 200);
  const none = await call('GET', '/api/abtests?act=brand_alpha', null, null);
  assert.ok(none.status === 401 || none.status === 403, 'no sign-in answered ' + none.status);
});

await check('stop tracking removes the record only on its brand, by ?id= or a body', async () => {
  assert.equal((await call('DELETE', '/api/abtests?act=brand_beta&id=' + ids.a, null, TEAM)).status, 404);
  assert.equal((await call('DELETE', '/api/abtests', { act: 'brand_beta', id: ids.a }, TEAM)).status, 404);
  assert.equal((await call('DELETE', '/api/abtests?act=brand_alpha&id=' + ids.a, null, TEAM)).status, 200);
  assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM p_test WHERE id = ?`).get(ids.a).n, 0);
  const again = await call('POST', '/api/abtests', t('brand_alpha', { test_key: 'meta:as_9' }), TEAM);
  assert.equal((await call('DELETE', '/api/abtests', { act: 'brand_alpha', id: again.j.test.id }, TEAM)).status, 200, 'a JSON body still works');
});

await check('an unexpected failure is logged, and the caller gets a plain line, never the raw error', async () => {
  const keep = DB.prepare, logged = [], keepLog = console.error;
  DB.prepare = sql => (/p_test/.test(sql) ? { bind() { return this; }, async first() { throw new Error('D1_ERROR: secret table detail'); }, async all() { throw new Error('D1_ERROR: secret table detail'); }, async run() { throw new Error('D1_ERROR: secret table detail'); } } : keep(sql));
  console.error = (...a) => logged.push(a.join(' '));
  try {
    const r = await call('GET', '/api/abtests?act=brand_alpha', null, TEAM);
    assert.equal(r.status, 500); assert.equal(r.j.error, 'That did not work. Try again in a minute.');
    assert.ok(logged.some(l => /secret table detail/.test(l)), 'the detail is logged');
  } finally { DB.prepare = keep; console.error = keepLog; }
});

await check('the migration file and schema.sql make the same table the worker makes', async () => {
  const mig = fs.readFileSync(path.join(root, 'profit', 'worker', 'migrations', 'tests-001.sql'), 'utf8');
  const sch = fs.readFileSync(path.join(here, 'schema.sql'), 'utf8');
  for (const s of [mig, sch]) { assert.match(s, /CREATE TABLE IF NOT EXISTS p_test \(/); assert.match(s, /CREATE UNIQUE INDEX IF NOT EXISTS p_test_key ON p_test \(act_id, test_key\)/); }
  const wk = fs.readFileSync(path.join(here, 'src', 'abtests.js'), 'utf8');
  const cols = s => (s.match(/CREATE TABLE IF NOT EXISTS p_test \(([\s\S]*?)\)`?;?\s*(?:\n|`)/) || [])[1].replace(/\s+/g, ' ').trim();
  assert.equal(cols(mig), cols(wk));
});

await check('brandguard: the client rule is GET only, in both copies', async () => {
  const a = fs.readFileSync(path.join(here, 'src', 'brandguard.js'), 'utf8'), b = fs.readFileSync(path.join(root, 'profit', 'worker', 'src', 'brandguard.js'), 'utf8');
  assert.equal(a, b);
  assert.match(a, /R\('GET', '\/api\/abtests'\)/);
  assert.ok(!/R\('(POST|DELETE|PUT)', '\/api\/abtests/.test(a));
});

const bad = results.filter(x => !x).length;
console.log(`\n${results.length - bad} of ${results.length} passed`);
process.exit(bad ? 1 : 0);
