/* Offline checks for job alarms (jobs.js, Back office step 4): timer runs and per-job results are recorded, a job is
 * "failing" after 3 bad runs in a row and clears on a good one, a late timer is seen, the Slack alarm says each problem
 * ONCE and once when it clears, a failed Slack post is tried again, and the outside heartbeat says a stop once.
 *   node test-jobs.mjs      (from account-health/worker)
 */
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { recordTick, readJobs, jobAlarmTick, heartbeat, diffAlarms, problems, failed, dbSettings, _resetJobs, FAIL_ALARM } from './src/jobs.js';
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
const fresh = () => {
  db = new DatabaseSync(':memory:'); _resetJobs(); _resetBackoffice();
  db.exec('CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)');
  return { DB: { prepare: prep, batch: async list => { for (const s of list) await s.run(); return []; } }, BACKOFFICE_TOKEN: 'tok' };
};
const at = (env, tick, iso) => db.prepare('UPDATE p_tick SET last_at = ? WHERE tick = ?').run(iso, tick);

let pass = 0;
const t = async (name, fn) => { await fn(); pass++; console.log('ok', name); };

await t('a result with an error is a failure, anything else worked', () => {
  assert.equal(failed({ error: 'x' }), true);
  for (const v of [null, 0, 5, { skipped: 'off' }, [], 'done']) assert.equal(failed(v), false);
});

await t('the hourly run writes one row per job; streaks count up and clear', async () => {
  const env = fresh();
  for (let i = 0; i < FAIL_ALARM; i++) await recordTick(env, 'hourly', { briefs: { sent: 2 }, shopDaily: { error: 'Shopify answered 429' } }, 1200);
  let v = await readJobs(env);
  const sd = v.jobs.find(j => j.name === 'shopDaily');
  assert.equal(sd.fail_streak, 3); assert.equal(sd.failing, true); assert.equal(sd.last_error, 'Shopify answered 429');
  assert.equal(v.jobs.find(j => j.name === 'briefs').fail_streak, 0);
  assert.deepEqual(v.failing, ['shopDaily']); assert.equal(v.jobs[0].name, 'shopDaily', 'failing first');
  await recordTick(env, 'hourly', { shopDaily: 3 });
  v = await readJobs(env);
  const back = v.jobs.find(j => j.name === 'shopDaily');
  assert.equal(back.fail_streak, 0); assert.equal(back.failing, false); assert.equal(back.last_error, 'Shopify answered 429', 'keeps the last error to read');
});

await t('a timer that has not run for its late window is late', async () => {
  const env = fresh();
  await recordTick(env, 'five'); await recordTick(env, 'hourly', {});
  at(env, 'hourly', new Date(Date.now() - 3 * 3600e3).toISOString());
  const v = await readJobs(env);
  assert.deepEqual(v.late, ['hourly']);
  assert.equal(v.timers.find(x => x.tick === 'nightly').last_at, null, 'never ran is not late');
  assert.match(problems(v)['tick:hourly'], /every hour.*3 hours/);
});

await t('nothing recorded yet means no alarm at all', async () => {
  const env = fresh(); const said = [];
  const r = await jobAlarmTick(env, { ...dbSettings, say: async (e, x) => said.push(x) });
  assert.ok(r.skipped); assert.equal(said.length, 0);
});

await t('the alarm says a problem once, keeps quiet while it lasts, and says when it clears', async () => {
  const env = fresh(); const said = [];
  const deps = { ...dbSettings, say: async (e, x) => said.push(x) };
  await recordTick(env, 'five');
  for (let i = 0; i < 3; i++) await recordTick(env, 'hourly', { trybe: { error: 'Discord answered 500' } });
  await jobAlarmTick(env, deps);
  assert.equal(said.length, 1); assert.match(said[0], /:red_circle: The trybe job failed its last 3 runs: Discord answered 500/);
  await recordTick(env, 'hourly', { trybe: { error: 'Discord answered 500' } });
  await jobAlarmTick(env, deps); await jobAlarmTick(env, deps);
  assert.equal(said.length, 1, 'no repeat every 5 minutes');
  await recordTick(env, 'hourly', { trybe: 1 });
  await jobAlarmTick(env, deps);
  assert.equal(said.length, 2); assert.match(said[1], /:large_green_circle: The trybe job is working again/);
  await jobAlarmTick(env, deps); assert.equal(said.length, 2);
});

await t('a Slack post that fails is tried again next tick', async () => {
  const env = fresh(); const said = []; let down = true;
  const deps = { ...dbSettings, say: async (e, x) => { if (down) throw new Error('Slack refused'); said.push(x); } };
  await recordTick(env, 'five');
  for (let i = 0; i < 3; i++) await recordTick(env, 'hourly', { sync: { error: 'boom' } });
  const r = await jobAlarmTick(env, deps);
  assert.ok(r.error);
  down = false; await jobAlarmTick(env, deps);
  assert.equal(said.length, 1);
});

await t('diffAlarms keeps the first time a problem was seen', () => {
  const d = diffAlarms({ a: 'A' }, { a: '2026-12-01T00:00:00Z', b: '2026-12-02T00:00:00Z' }, '2026-12-10T00:00:00Z');
  assert.deepEqual(d.start, []); assert.deepEqual(d.clear, ['b']); assert.equal(d.state.a, '2026-12-01T00:00:00Z');
});

await t('the heartbeat says a stop once and a start once', async () => {
  const env = fresh();
  await recordTick(env, 'five');
  let h = await heartbeat(env, dbSettings); assert.equal(h.stopped, false); assert.equal(h.say, '');
  at(env, 'five', new Date(Date.now() - 45 * 60e3).toISOString());
  h = await heartbeat(env, dbSettings); assert.equal(h.stopped, true); assert.match(h.say, /stopped: the 5 minute timer last ran 45 minutes ago/);
  h = await heartbeat(env, dbSettings); assert.equal(h.say, '', 'said once');
  await recordTick(env, 'five');
  h = await heartbeat(env, dbSettings); assert.match(h.say, /running again/);
});

await t('the heartbeat route needs the CI token; the back office read carries jobs', async () => {
  const env = fresh();
  const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s });
  const go = async (path, headers, owner = false) => { const r = new Request('https://ah.test' + path, { headers }); const u = new URL(r.url); const res = await handleBackoffice(r, env, u, u.pathname, owner, json, {}); return { status: res.status, body: await res.json() }; };
  assert.equal((await go('/api/backoffice/heartbeat', {})).status, 401);
  await recordTick(env, 'five');
  const ok = await go('/api/backoffice/heartbeat', { Authorization: 'Bearer tok' });
  assert.equal(ok.status, 200); assert.equal(ok.body.stopped, false);
  const all = await go('/api/backoffice', {}, true);
  assert.equal(all.status, 200); assert.equal(all.body.jobs.recorded, true);
});

console.log(`\n${pass} checks passed`);
