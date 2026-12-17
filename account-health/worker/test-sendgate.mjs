/* Offline checks for THE SEND GATE (profit/worker/src/sendgate.js, audit 12-06): a brand with sends off never gets a
 * client send, an old daily or report is refused unless Send anyway, Ice & Gold (hands off for buying only) still
 * sends. Runs the real sendBrief and sendReport from worker.js against an in-memory D1.
 *   node run-tests.mjs sendgate      (from account-health/worker) */
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sendsOff, oldDays, sendGate, periodEnd, SENDS_OFF_DEFAULT, OLD_AFTER } from '../../profit/worker/src/sendgate.js';
import { handsOff } from '../../profit/worker/src/handsoff.js';
import { sendBrief, sendReport } from './src/worker.js';

let pass = 0, fail = 0;
const ok = async (name, fn) => { try { await fn(); pass++; console.log('ok  ', name); } catch (e) { fail++; console.log('FAIL', name, '\n    ', e.message); } };

const db = new DatabaseSync(':memory:');
const bindSql = sql => sql.replace(/\?(\d+)/g, (_, n) => ':p' + n);
const vals = a => Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v === undefined ? null : typeof v === 'boolean' ? +v : v]));
const stmt = sql => { let args = []; const st = () => db.prepare(bindSql(sql)); return { bind(...a) { args = a; return this; }, async first() { return st().get(vals(args)) || null; }, async all() { return { results: st().all(vals(args)) }; }, async run() { const r = st().run(vals(args)); return { success: true, meta: { changes: r.changes } }; } }; };
const env = { DB: { prepare: stmt } };
db.exec(`CREATE TABLE reports (act_id TEXT, period TEXT, period_start TEXT, period_end TEXT, status TEXT, data_json TEXT, summary TEXT);
  CREATE TABLE briefs (act_id TEXT, date TEXT, status TEXT, text TEXT);`);

const tz = 'America/Chicago';
const today = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
const back = n => { const d = new Date(today + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
const lucky = { act_id: 'brand_lucky', name: 'Lucky', tz, brief_channel: 'C1' };
const vf = { act_id: 'brand_veterinary_formula', name: 'Veterinary Formula', tz, brief_channel: 'C2', goals: { sends_off: true } };
const ig = { act_id: 'brand_ice_and_gold', name: 'Ice & Gold', tz, brief_channel: 'C3' };

await ok('sends off is its own per-brand flag: none by default since 2026-12-17, Ice & Gold sends (hands off is buying only)', () => {
  assert.deepEqual([...SENDS_OFF_DEFAULT], []);
  assert.equal(sendsOff({ act_id: 'brand_dental_fresh', goals: {} }), false);
  assert.equal(sendsOff(vf), true); assert.equal(sendsOff(ig), false); assert.equal(handsOff(ig), true);
  assert.equal(sendsOff({ act_id: 'brand_lucky', goals_json: '{"sends_off":true}' }), true);
  assert.equal(sendsOff({ act_id: 'brand_veterinary_formula', goals: { sends_off: false } }), false);
});

await ok('the age rule: 2 days for a daily, 14 after a week, 21 after a month', () => {
  assert.deepEqual({ ...OLD_AFTER }, { brief: 2, weekly: 14, monthly: 21 });
  assert.equal(oldDays({ kind: 'brief', at: '2026-12-04' }, '2026-12-06'), null);
  assert.equal(oldDays({ kind: 'brief', at: '2026-11-27' }, '2026-12-06'), 9);
  assert.equal(periodEnd('weekly', '2026-09-28'), '2026-10-04');
  assert.equal(periodEnd('monthly', '2026-11-01'), '2026-11-30');
  assert.equal(oldDays({ kind: 'report', period: 'monthly', at: '2026-11-30' }, '2026-12-06'), null);
  assert.ok(oldDays({ kind: 'report', period: 'weekly', at: '2026-10-04' }, '2026-12-06') > 14);
  assert.equal(sendGate(lucky, { kind: 'brief', at: '2026-11-27' }, '2026-12-06', { anyway: true }), null);
  assert.equal(sendGate(vf, { kind: 'brief', at: '2026-12-05' }, '2026-12-06', { anyway: true }).code, 'sends_off');
});

await ok('sendBrief refuses an old day and a sends-off brand before building anything', async () => {
  const r = await sendBrief(env, lucky, back(9), {});
  assert.equal(r.blocked, true); assert.equal(r.gate, 'old'); assert.match(r.error, /9 days ago/);
  const v = await sendBrief(env, vf, back(1), { anyway: true });
  assert.equal(v.blocked, true); assert.equal(v.gate, 'sends_off'); assert.match(v.error, /Veterinary Formula/);
});

await ok('sendReport refuses an old period unless Send anyway, never for sends off; Ice & Gold passes the gate', async () => {
  db.exec(`INSERT INTO reports VALUES ('brand_lucky','weekly','${back(70)}','${back(64)}','draft','{}',''),
    ('brand_veterinary_formula','weekly','${back(8)}','${back(2)}','draft','{}',''),
    ('brand_ice_and_gold','weekly','${back(8)}','${back(2)}','draft','{}','')`);
  await assert.rejects(sendReport(env, lucky, 'weekly', back(70)), e => e.gate === 'old' && /64 days ago/.test(e.message));
  /* Send anyway passes the gate and stops at the next one (no approved read in this test DB) */
  await assert.rejects(sendReport(env, lucky, 'weekly', back(70), { anyway: true }), e => !e.gate);
  await assert.rejects(sendReport(env, vf, 'weekly', back(8), { anyway: true }), e => e.gate === 'sends_off');
  await assert.rejects(sendReport(env, ig, 'weekly', back(8)), e => !e.gate);
});

await ok('every send route goes through the gated functions and passes anyway through', () => {
  const src = fs.readFileSync(new URL('./src/worker.js', import.meta.url), 'utf8');
  assert.match(src, /path === '\/api\/brief-send'[\s\S]{0,900}anyway: b\.anyway === true/);
  assert.match(src, /path === '\/api\/report-send'[\s\S]{0,400}anyway: b\.anyway === true/);
  /* the Slack card and the approve route send without anyway: an old one is refused there, sent only from Locus */
  assert.match(src, /sendBrief\(env, acct, meta\.d, \{ useStored: true \}\)/);
  assert.match(src, /sendReport\(env, acct, meta\.p, meta\.s\)/);
});

await ok('the hourly brief run skips an auto-send brand with sends off before any work (no hourly re-draft)', () => {
  const src = fs.readFileSync(new URL('./src/worker.js', import.meta.url), 'utf8');
  const at = src.indexOf("skipped: 'sends_off'");
  assert.ok(at > 0, 'the skip exists');
  const before = src.slice(Math.max(0, at - 400), at), after = src.slice(at, at + 4000);
  assert.match(before, /!\(a\.review_first \|\| internalOnly\(a\)\) && sendsOff\(a\)/);
  assert.match(after, /continue;[\s\S]*didWork = true;[\s\S]*sendBrief\(env, a, date, \{ skipIfSent: true \}\)/, 'before didWork and the send');
});

await ok('a change to sendgate.js redeploys account-health', () => {
  const wf = fs.readFileSync(new URL('../../.github/workflows/deploy-workers.yml', import.meta.url), 'utf8');
  const m = wf.match(/\^profit\/worker\/src\/\(([^)]+)\)\\\.js/);
  assert.ok(m && m[1].split('|').includes('sendgate'), 'sendgate in the account-health redeploy regex');
});

console.log(`sendgate: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
