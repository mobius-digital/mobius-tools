/* Offline checks for Back office step 6: the audit log (audit.js, the same file in both workers) and Labs per person
 * (labs.js, the Back office labs and audit routes). node test-audit.mjs (from account-health/worker) */
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { isChange, cleanBody, bodyText, copyFor, auditNote, readAudit, pruneAudit, _resetAudit } from './src/audit.js';
import { readLabs, labsFor, saveLab, cleanLab } from './src/labs.js';
import { handleBackoffice, _resetBackoffice } from './src/backoffice.js';

let db;
const bindSql = sql => sql.replace(/\?(\d+)/g, (_, n) => ':p' + n);
const vals = (sql, a) => { const o = {}; for (const m of sql.matchAll(/\?(\d+)/g)) { const v = a[+m[1] - 1]; o['p' + m[1]] = v === undefined ? null : typeof v === 'boolean' ? +v : v; } return o; };
const prep = sql => {
  let args = [];
  const st = () => db.prepare(bindSql(sql));
  const o = { bind(...a) { args = a; return o; }, async first() { return st().get(vals(sql, args)) || null; }, async all() { return { results: st().all(vals(sql, args)) }; },
    async run() { if (!/\?\d/.test(sql)) { db.exec(sql); return { meta: {} }; } st().run(vals(sql, args)); return { meta: {} }; } };
  return o;
};
const fresh = () => { db = new DatabaseSync(':memory:'); _resetAudit(); _resetBackoffice(); db.exec('CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)'); return { DB: { prepare: prep, batch: async l => { for (const s of l) await s.run(); return []; } } }; };
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });

let pass = 0;
const t = async (name, fn) => { await fn(); pass++; console.log('ok', name); };

await t('both workers carry the same audit.js', () => {
  assert.equal(readFileSync('./src/audit.js', 'utf8'), readFileSync('../../profit/worker/src/audit.js', 'utf8'));
});

await t('only changes count, reads that use POST do not', () => {
  assert.equal(isChange('PUT', '/api/accounts/brand_x'), true);
  assert.equal(isChange('DELETE', '/api/calendar/event'), true);
  assert.equal(isChange('GET', '/api/accounts'), false);
  assert.equal(isChange('POST', '/api/read'), false);
  assert.equal(isChange('POST', '/api/ask'), false);
  assert.equal(isChange('POST', '/api/launch/preview'), false);
  assert.equal(isChange('POST', '/api/backoffice/seen'), false);
  assert.equal(isChange('POST', '/slack/actions'), false);
});

await t('keys and passwords are hidden, long text cut', () => {
  const c = cleanBody({ act: 'brand_x', klaviyo_key: 'pk_live_123', password: 'x', note: 'a'.repeat(400), deep: { a: { b: { c: { d: { e: 1 } } } } } });
  assert.equal(c.klaviyo_key, '(hidden)'); assert.equal(c.password, '(hidden)'); assert.equal(c.act, 'brand_x');
  assert.ok(c.note.length < 200);
  assert.equal(c.deep.a.b.c, '(...)');
});

await t('a change is written with who, the brand and the cleaned body; a refused one is not', async () => {
  const env = fresh();
  const req = new Request('https://ah.test/api/meta/write?x=1', { method: 'POST', body: JSON.stringify({ act: 'brand_grunk', kind: 'budget', amount: 120, token: 'abc' }) });
  const copy = copyFor(req);
  assert.ok(copy);
  assert.equal(copyFor(new Request('https://ah.test/api/accounts')), null);
  assert.equal(await auditNote(env, req, copy, new Response('{}', { status: 200 }), { source: 'engine', who: () => 'Sam@go-mobius-digital.com' }), true);
  const bad = new Request('https://ah.test/api/settings', { method: 'PUT', body: '{"a":1}' });
  assert.equal(await auditNote(env, bad, copyFor(bad), new Response('{}', { status: 403 }), { source: 'engine', who: 'x' }), false);
  const a = await readAudit(env);
  assert.equal(a.rows.length, 1);
  const r = a.rows[0];
  assert.equal(r.who, 'sam@go-mobius-digital.com'); assert.equal(r.act, 'brand_grunk'); assert.equal(r.path, '/api/meta/write'); assert.equal(r.source, 'engine');
  assert.match(r.body, /"token":"\(hidden\)"/); assert.doesNotMatch(r.body, /abc/);
  assert.equal(a.people[0].who, 'sam@go-mobius-digital.com');
});

await t('a file upload is stored as "a file", never its bytes', async () => {
  const fd = new FormData(); fd.append('file', new Blob(['xyz'.repeat(100)]), 'a.png');
  const req = new Request('https://ah.test/api/production/upload', { method: 'POST', body: fd });
  assert.equal(await bodyText(req.clone()), '"a file"');
});

await t('read filters by person, brand and words, pages by id, and prune drops the old', async () => {
  const env = fresh();
  const add = async (who, path, body) => { const req = new Request('https://ah.test' + path, { method: 'POST', body: JSON.stringify(body) }); await auditNote(env, req, copyFor(req), new Response('{}'), { source: 'profit', who }); };
  await add('a@x.com', '/api/calendar/event', { act: 'brand_a', name: 'Holiday sale' });
  await add('b@x.com', '/api/accounts/brand_b', { target_cpa: 40 });
  await add('a@x.com', '/api/requests', { act: 'brand_b', title: 'Photos' });
  assert.equal((await readAudit(env, { who: 'A@x.com' })).rows.length, 2);
  assert.equal((await readAudit(env, { act: 'brand_b' })).rows.length, 2, 'the brand from the path too');
  assert.equal((await readAudit(env, { q: 'Holiday' })).rows.length, 1);
  const p1 = await readAudit(env, { limit: 2 });
  assert.equal(p1.rows.length, 2); assert.ok(p1.more);
  assert.equal((await readAudit(env, { before: p1.more })).rows.length, 1);
  db.exec(`UPDATE p_audit SET at = '2020-01-01T00:00:00.000Z' WHERE who = 'b@x.com'`);
  await pruneAudit(env);
  assert.equal((await readAudit(env)).rows.length, 2);
});

await t('labs: names are cleaned, people kept per lab, and a person sees only their labs', async () => {
  const env = fresh();
  assert.equal(cleanLab('New-Reports'), 'new-reports'); assert.equal(cleanLab('bad name!'), null);
  assert.ok((await saveLab(env, { lab: 'bad name!' })).error);
  await saveLab(env, { lab: 'new-reports', emails: ['Sam@x.com', 'sam@x.com', 'nope', 'jo@x.com'] });
  await saveLab(env, { lab: 'studio-v2', emails: 'sam@x.com' });
  assert.deepEqual((await readLabs(env))['new-reports'], ['sam@x.com', 'jo@x.com']);
  assert.deepEqual(await labsFor(env, 'SAM@x.com'), ['new-reports', 'studio-v2']);
  assert.deepEqual(await labsFor(env, 'jo@x.com'), ['new-reports']);
  assert.deepEqual(await labsFor(env, 'nobody@x.com'), []);
  await saveLab(env, { lab: 'studio-v2', remove: true });
  assert.deepEqual(await labsFor(env, 'sam@x.com'), ['new-reports']);
});

await t('the labs and audit routes are the owner\'s; the Back office read carries both', async () => {
  const env = fresh();
  const go = async (path, method, body, owner) => { const r = new Request('https://ah.test' + path, { method, body: body ? JSON.stringify(body) : undefined }); const u = new URL(r.url); const res = await handleBackoffice(r, env, u, u.pathname, owner, json, {}); return { status: res.status, body: await res.json() }; };
  assert.equal((await go('/api/backoffice/labs', 'PUT', { lab: 'x', emails: ['a@x.com'] }, false)).status, 403);
  assert.equal((await go('/api/backoffice/audit', 'GET', null, false)).status, 403);
  assert.equal((await go('/api/backoffice/labs', 'PUT', { lab: 'x', emails: ['a@x.com'] }, true)).status, 200);
  assert.equal((await go('/api/backoffice/labs', 'PUT', { lab: '' }, true)).status, 400);
  const req = new Request('https://ah.test/api/settings', { method: 'PUT', body: '{"morningDm":"on"}' });
  await auditNote(env, req, copyFor(req), new Response('{}'), { source: 'engine', who: 'cole@x.com' });
  const all = await go('/api/backoffice', 'GET', null, true);
  assert.deepEqual(all.body.labs, { x: ['a@x.com'] });
  assert.equal(all.body.audit.rows.length, 1);
  assert.equal((await go('/api/backoffice/audit?who=cole@x.com', 'GET', null, true)).body.rows.length, 1);
});

console.log(`\n${pass} checks passed`);
