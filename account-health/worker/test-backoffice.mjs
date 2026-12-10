/* Offline checks for the back office (backoffice.js, 2026-12-10): one row per kind of failure, counts and people add up,
 * "fixed" opens again on a new hit, the table is capped, outages come from failed checks and from gaps, the uptime post
 * needs its token and the read is owner only. In-memory SQLite stands in for D1.
 *   node test-backoffice.mjs      (from account-health/worker)
 */
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { recordError, fingerprint, outagesFrom, upShare, handleBackoffice, _resetBackoffice, GAP_MIN, releaseView, testCopyView, isTestRelease, checksDue, kickChecks } from './src/backoffice.js';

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
const fresh = () => { db = new DatabaseSync(':memory:'); _resetBackoffice(); return { DB: { prepare: prep }, BACKOFFICE_TOKEN: 'up-test' }; };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const req = (method, path, body, headers = {}) => new Request('https://ah.test' + path, { method, headers, body: body == null ? undefined : JSON.stringify(body) });
const call = async (env, r, owner = false, deps = {}) => { const u = new URL(r.url); const res = await handleBackoffice(r, env, u, u.pathname, owner, json, deps); return { status: res.status, body: await res.json() }; };
const ci = { Authorization: 'Bearer up-test' };

let pass = 0;
const t = async (name, fn) => { await fn(); pass++; console.log('ok', name); };

await t('ids and numbers in a message make one kind of failure', () => {
  assert.equal(fingerprint('server', 'GET /api/brand/123', 'brand_8f3a9c21aa not found 42'), fingerprint('server', 'GET /api/brand/456', 'brand_77bb0c11ee not found 7'));
  assert.notEqual(fingerprint('server', 'GET /api/a', 'x'), fingerprint('page', 'GET /api/a', 'x'));
});

await t('repeat hits count up, people are listed once each', async () => {
  const env = fresh();
  const t0 = new Date('2026-12-10T10:00:00Z');
  await recordError(env, { source: 'page', place: '#/ads', message: 'x is undefined', who: 'a@x.com' }, t0);
  await recordError(env, { source: 'page', place: '#/ads', message: 'x is undefined', who: 'a@x.com' }, new Date('2026-12-10T10:05:00Z'));
  await recordError(env, { source: 'page', place: '#/ads', message: 'x is undefined', who: 'b@x.com' }, new Date('2026-12-10T10:06:00Z'));
  const rows = db.prepare('SELECT * FROM p_error').all();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].count, 3);
  assert.deepEqual(JSON.parse(rows[0].people), ['a@x.com', 'b@x.com']);
  assert.equal(rows[0].first_at, t0.toISOString());
});

await t('fixed opens again on the next hit', async () => {
  const env = fresh();
  const fp = await recordError(env, { source: 'server', place: 'GET /api/x', message: 'boom' });
  const r = await call(env, req('POST', '/api/backoffice/error/fixed', { fp }), true);
  assert.equal(r.status, 200);
  assert.ok(db.prepare('SELECT fixed_at FROM p_error').get().fixed_at);
  await recordError(env, { source: 'server', place: 'GET /api/x', message: 'boom' });
  assert.equal(db.prepare('SELECT fixed_at FROM p_error').get().fixed_at, null);
});

await t('a broken database never throws out of recordError', async () => {
  _resetBackoffice();
  const bad = { DB: { prepare() { throw new Error('D1 down'); } } };
  assert.equal(await recordError(bad, { message: 'x' }), null);
});

await t('the page post needs no sign-in and is size capped', async () => {
  const env = fresh();
  const ok = await call(env, req('POST', '/api/backoffice/error', { place: '#/home', message: 'Cannot read properties of null', who: 'c@x.com', build: 'abc' }));
  assert.equal(ok.body.ok, true);
  assert.equal(db.prepare('SELECT source FROM p_error').get().source, 'page');
  const big = await call(env, req('POST', '/api/backoffice/error', { message: 'x'.repeat(20000) }));
  assert.equal(big.status, 400);
});

await t('uptime post needs its token', async () => {
  const env = fresh();
  assert.equal((await call(env, req('POST', '/api/backoffice/uptime', { ok: true }))).status, 401);
  assert.equal((await call(env, req('POST', '/api/backoffice/uptime', { ok: true, site_ms: 210, api_ms: 340 }, { Authorization: 'Bearer up-test' }))).status, 200);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM p_uptime').get().n, 1);
});

await t('the read and fixed are owner only', async () => {
  const env = fresh();
  assert.equal((await call(env, req('GET', '/api/backoffice'))).status, 403);
  assert.equal((await call(env, req('POST', '/api/backoffice/error/fixed', { fp: 'x' }))).status, 403);
  const r = await call(env, req('GET', '/api/backoffice'), true);
  assert.equal(r.status, 200);
  assert.equal(r.body.summary.open, 0);
  assert.equal(r.body.uptime.set_up, true);
});

await t('outages: failed checks and long gaps', () => {
  const at = m => new Date(Date.parse('2026-12-10T00:00:00Z') + m * 60e3).toISOString();
  const rows = [{ at: at(0), ok: 1 }, { at: at(10), ok: 0, note: 'site 502' }, { at: at(20), ok: 0 }, { at: at(30), ok: 1 }, { at: at(40), ok: 1 }, { at: at(40 + GAP_MIN + 20), ok: 1 }];
  const now = Date.parse(at(40 + GAP_MIN + 25));
  const o = outagesFrom(rows, now);
  assert.equal(o.length, 2);
  assert.deepEqual(o[0], { from: at(10), to: at(30), minutes: 20, why: 'site 502' });
  assert.equal(o[1].why, 'No check got through');
  const share = upShare(o, Date.parse(at(0)), now);
  assert.ok(Math.abs(share - (1 - (20 + GAP_MIN + 20) / (65 + GAP_MIN))) < 1e-9, String(share));
  const still = outagesFrom([{ at: at(0), ok: 1 }, { at: at(10), ok: 0 }], Date.parse(at(15)));
  assert.equal(still[0].to, null);
  const silent = outagesFrom([{ at: at(0), ok: 1 }], Date.parse(at(GAP_MIN + 30)));
  assert.equal(silent.length, 1);
});

await t('releases need the token; a deploy becomes what is live', async () => {
  const env = fresh();
  assert.equal((await call(env, req('POST', '/api/backoffice/release', { target: 'w', version_id: 'v1' }))).status, 401);
  assert.equal((await call(env, req('POST', '/api/backoffice/release', { target: 'w', version_id: 'v1', commit: 'abc', message: 'one' }, ci))).status, 200);
  await call(env, req('POST', '/api/backoffice/release', { target: 'w', version_id: 'v2', commit: 'def', message: 'two' }, ci));
  const r = await call(env, req('GET', '/api/backoffice'), true);
  const list = r.body.releases.list;
  assert.equal(list.length, 2);
  const v2 = list.find(x => x.version_id === 'v2'), v1 = list.find(x => x.version_id === 'v1');
  assert.equal(v2.live, true); assert.equal(v2.can_roll_back, false);
  assert.equal(v1.live, false); assert.equal(v1.can_roll_back, true);
  assert.deepEqual(r.body.releases.drift, []);
});

await t('a version nobody shipped from main is filed as by hand and shows as drift', async () => {
  const env = fresh();
  await call(env, req('POST', '/api/backoffice/release', { target: 'w', version_id: 'v1' }, ci));
  const live = await call(env, req('POST', '/api/backoffice/live', { targets: [{ target: 'w', version_id: 'vX', by: 'laptop@x.com' }] }, ci));
  assert.equal(live.body.hand, 1);
  const again = await call(env, req('POST', '/api/backoffice/live', { targets: [{ target: 'w', version_id: 'vX' }] }, ci));
  assert.equal(again.body.hand, 0);
  const r = await call(env, req('GET', '/api/backoffice'), true);
  assert.equal(r.body.releases.drift.length, 1);
  assert.equal(r.body.releases.drift[0].main, 'v1');
  const hand = r.body.releases.list.find(x => x.kind === 'hand');
  assert.equal(hand.can_roll_back, false);
  assert.equal(r.body.releases.list.find(x => x.version_id === 'v1').can_roll_back, true);
});

await t('roll back: owner only, refuses hand and live versions, dispatches rollback.yml on main', async () => {
  const env = fresh();
  await call(env, req('POST', '/api/backoffice/release', { target: 'w', version_id: 'v1' }, ci));
  await call(env, req('POST', '/api/backoffice/release', { target: 'w', version_id: 'v2' }, ci));
  await call(env, req('POST', '/api/backoffice/live', { targets: [{ target: 'w', version_id: 'vX' }] }, ci));
  await call(env, req('POST', '/api/backoffice/release', { target: 'w', version_id: 'v2' }, ci));
  assert.equal((await call(env, req('POST', '/api/backoffice/rollback', { id: 'w:v1:deploy' }))).status, 403);
  assert.equal((await call(env, req('POST', '/api/backoffice/rollback', { id: 'w:vX:hand' }), true)).status, 409);
  assert.equal((await call(env, req('POST', '/api/backoffice/rollback', { id: 'w:v2:deploy' }), true)).status, 409);
  assert.equal((await call(env, req('POST', '/api/backoffice/rollback', { id: 'w:v1:deploy' }), true)).status, 503);
  env.GITHUB_DISPATCH_TOKEN = 'gh';
  let sent;
  const fetch = async (u, o) => { sent = { u, o }; return new Response(null, { status: 204 }); };
  const r = await call(env, req('POST', '/api/backoffice/rollback', { id: 'w:v1:deploy' }), true, { fetch, who: 'cole@x.com' });
  assert.equal(r.status, 200);
  assert.match(sent.u, /actions\/workflows\/rollback\.yml\/dispatches$/);
  const body = JSON.parse(sent.o.body);
  assert.equal(body.ref, 'main');
  assert.deepEqual({ t: body.inputs.target, v: body.inputs.version_id, by: body.inputs.by }, { t: 'w', v: 'v1', by: 'cole@x.com' });
  const bad = await call(env, req('POST', '/api/backoffice/rollback', { id: 'w:v1:deploy' }), true, { fetch: async () => new Response('nope', { status: 403 }) });
  assert.equal(bad.status, 502);
});

await t('after a roll back the older version is live and nothing reads as drift', () => {
  const rows = [
    { target: 'w', version_id: 'v1', kind: 'rollback', at: '3' },
    { target: 'w', version_id: 'v2', kind: 'deploy', at: '2' },
    { target: 'w', version_id: 'v1', kind: 'deploy', at: '1' },
  ];
  const v = releaseView(rows, [{ target: 'w', version_id: 'v1' }]);
  assert.deepEqual(v.drift, []);
  assert.equal(v.releases[1].can_roll_back, true);
});

await t('test copy releases stay out of production: own card, no drift, no roll back', () => {
  const rows = [
    { target: 'mobius-profit-staging', version_id: 's1', kind: 'staging', at: '5' },
    { target: 'mobius-profit-staging', version_id: 'p1', kind: 'preview', at: '6', message: 'PR 612: Back office step 3' },
    { target: 'mobiuslocus-site-staging', version_id: 'p2', kind: 'preview', at: '7', message: 'PR 612: Back office step 3' },
    { target: 'mobius-profit', version_id: 'v1', kind: 'deploy', at: '1' },
  ];
  assert.equal(isTestRelease(rows[0]), true);
  assert.equal(isTestRelease(rows[3]), false);
  const tc = testCopyView(rows);
  assert.equal(tc.last.version_id, 's1');
  assert.equal(tc.previews.length, 1);
  assert.equal(tc.previews[0].pr, 612);
  assert.equal(tc.previews[0].targets.length, 2);
  assert.match(tc.previews[0].url, /^https:\/\/pr-612-mobiuslocus-site-staging\./);
  const v = releaseView(rows.filter(r => !isTestRelease(r)), [{ target: 'mobius-profit', version_id: 'v1' }]);
  assert.equal(v.releases.length, 1);
  assert.deepEqual(v.drift, []);
});

await t('the five-minute tick starts uptime every 10 minutes and live-check once an hour', async () => {
  assert.deepEqual(checksDue(0), ['uptime.yml']);
  assert.deepEqual(checksDue(5), []);
  assert.deepEqual(checksDue(15), ['live-check.yml']);
  assert.deepEqual(checksDue(10), ['uptime.yml']);
  let n = 0; for (let m = 0; m < 60; m += 5) n += checksDue(m).filter(w => w === 'uptime.yml').length;
  assert.equal(n, 6);
  assert.deepEqual(await kickChecks({}), { skipped: 'no token' });
  const calls = [];
  const r = await kickChecks({ GITHUB_DISPATCH_TOKEN: 'gh' }, { now: '2026-12-10T19:10:00Z', fetch: async (u, o) => { calls.push([u, JSON.parse(o.body)]); return { ok: true, status: 204 }; } });
  assert.deepEqual(r.started, ['uptime.yml']);
  assert.match(calls[0][0], /mobius-digital\/mobius-tools\/actions\/workflows\/uptime\.yml\/dispatches$/);
  assert.equal(calls[0][1].ref, 'main');
  const bad = await kickChecks({ GITHUB_DISPATCH_TOKEN: 'gh' }, { now: '2026-12-10T19:15:00Z', fetch: async () => ({ ok: false, status: 403 }) });
  assert.deepEqual(bad.failed, ['live-check.yml 403']);
});

console.log(`\n${pass} back office checks passed`);
