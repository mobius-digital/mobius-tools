/* Offline checks for the one goal store (backend one truth item 1) on the old profit worker.
 *   node test-goals.mjs      (from profit/worker)
 * A real SQLite (node:sqlite) stands in for D1, with the real column names of p_br_doc, p_season_answer and
 * p_season_phase. One made up brand holds a different goal in every old store. Checks: the loader (goals.js) hands
 * the resolver the same rows a hand-built source has; brand.js goalOf (what buyerList and the Meta screens color
 * against) equals resolveGoal for every measure and platform; the ad goal map equals the engine's shape; the War Room
 * goal is the sale plan's inside the sale, the brand goal outside it, and the old typed list only when nothing else
 * is set; and the month plan copies in worker.js and goalplan.js answer with the shared rule. */
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { goalSources, goalsForAccounts, adGoalsFor, goalFor } from './src/goals.js';
import { resolveGoal, goalSet, adGoalOf, MAIN_MEASURES, PLATFORMS, monthPlanned as sharedPlanned, defaultCovers as sharedCovers } from '../../engine/worker/src/numbers/goals.js';
import { rulesFor, goalOf } from './src/brand.js';
import { monthPlanned as ahPlanned, defaultCovers as ahCovers } from '../../account-health/worker/src/goalplan.js';

const db = new DatabaseSync(':memory:');
db.exec(`CREATE TABLE p_br_doc (act_id TEXT NOT NULL, line_id TEXT NOT NULL DEFAULT '', key TEXT NOT NULL, data_json TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'approved', source TEXT, updated_at TEXT NOT NULL DEFAULT (datetime('now')), updated_by TEXT, PRIMARY KEY (act_id, line_id, key));
  CREATE TABLE p_season_answer (act_id TEXT NOT NULL, season TEXT NOT NULL DEFAULT '2026', key TEXT NOT NULL, value TEXT,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (act_id, season, key));
  CREATE TABLE p_season_phase (act_id TEXT NOT NULL, season TEXT NOT NULL DEFAULT '2026', key TEXT NOT NULL, name TEXT NOT NULL, start TEXT, end TEXT,
    grp TEXT, who TEXT, offer TEXT, detail TEXT, status TEXT NOT NULL DEFAULT 'missing', sort INTEGER, updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (act_id, season, key));`);
const named = sql => sql.replace(/\?(\d+)/g, (_, n) => ':p' + n);
const used = (sql, a) => Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v === undefined ? null : v]).filter(([k]) => new RegExp(`:${k}\\b`).test(named(sql))));
const env = { DB: { prepare(sql) { let args = []; const st = () => db.prepare(named(sql));
  return { bind(...a) { args = a; return this; }, async first() { return st().get(used(sql, args)) || null; }, async all() { return { results: st().all(used(sql, args)) }; } }; } } };
const ins = (t, row) => db.prepare(`INSERT INTO ${t} (${Object.keys(row).join(',')}) VALUES (${Object.keys(row).map(() => '?').join(',')})`).run(...Object.values(row));

const A = 'brand_north_kites', B = 'brand_river_tea';
const RULES = { goal_metric: 'roas', goal_meta: 2.2, goal_google: 3, goal_tiktok: 2.8, goal_ncpa: 70 };
const SEASON_GOALS = { target: '2.6', bf: '$90,000', be: '1.6' };
const WAR = { goals: [{ metric: 'mer', target: 2.55 }, { metric: 'revenue', target: 95000 }] };
const LEGACY = { kpi: 3.03, be_new: 1.7, goal: 99000 };
const ACCT = { act_id: A, name: 'North Kites', currency: 'USD', tz: 'America/Chicago', target_roas: 2.5, target_cpa: 40,
  goals_json: JSON.stringify({ '2026-11': { sales: 66000, spend: 20000 } }) };
const BARE = { act_id: B, name: 'River Tea', currency: 'USD', tz: 'America/Los_Angeles' };
ins('p_br_doc', { act_id: A, line_id: '', key: 'rules', data_json: JSON.stringify(RULES), updated_at: '2026-11-01 09:00:00', updated_by: 'team@example.com' });
ins('p_season_answer', { act_id: A, season: '2026', key: 'goals', value: JSON.stringify(SEASON_GOALS), updated_at: '2026-11-02 09:00:00' });
ins('p_season_answer', { act_id: A, season: '2026', key: 'war', value: JSON.stringify(WAR), updated_at: '2026-11-03 09:00:00' });
ins('p_season_phase', { act_id: A, season: '2026', key: 'bf', name: 'Black Friday', start: '2026-11-27', end: '2026-11-30', status: 'ready' });
const HAND = { brand: ACCT, rules: RULES, rules_by: 'team@example.com', rules_at: '2026-11-01 09:00:00',
  season: { goals: JSON.stringify(SEASON_GOALS), war: JSON.stringify(WAR), phases: [{ key: 'bf', start: '2026-11-27', end: '2026-11-30', status: 'ready' }], at: '2026-11-03 09:00:00' } };
const DATES = ['2026-11-10', '2026-11-28', '2026-12-05'];

const checks = [];
async function check(name, fn) { try { await fn(); checks.push(true); console.log('PASS ', name); } catch (e) { checks.push(false); console.log('FAIL ', name, '\n      ' + e.message); } }

await check('the loader reads the same rows a hand-built source has, and a brand with nothing stays empty', async () => {
  const S = await goalSources(env, [ACCT, BARE]);
  assert.deepEqual(S[A].rules, RULES);
  assert.equal(S[A].rules_by, 'team@example.com');
  assert.equal(S[A].season.war, JSON.stringify(WAR));
  assert.deepEqual(S[A].season.phases, HAND.season.phases);
  assert.equal(S[B].rules, null); assert.equal(S[B].season, null);
  for (const date of DATES) assert.deepEqual((await goalsForAccounts(env, [ACCT], { date }))[A], goalSet(HAND, { date }), date);
});

await check('GET /api/goals body: every measure on the brand day, nothing set reads null and "not set"', async () => {
  const G = await goalsForAccounts(env, [ACCT, BARE], { now: new Date('2026-11-28T18:00:00Z') });
  assert.equal(G[A].date, '2026-11-28');
  assert.equal(G[A].mer.value, 2.55); assert.equal(G[A].mer.rung, 'sale');
  assert.equal(G[A].meta.roas.value, 2.2); assert.equal(G[A].google.roas.value, 3); assert.equal(G[A].tiktok.roas.value, 2.8);
  for (const m of ['mer', 'roas', 'cpa', 'ncpa', 'sales']) { assert.equal(G[B][m].value, null, m); assert.equal(G[B][m].source, 'not set', m); }
});

await check('brand.js goalOf (buyerList, Meta screens) equals the resolver for every measure and platform', async () => {
  const R = rulesFor(ACCT, RULES);
  for (const p of PLATFORMS) for (const m of MAIN_MEASURES) assert.equal(goalOf(R, m, p), resolveGoal(HAND, m, { platform: p }).value, `${p} ${m}`);
  assert.equal(goalOf(R, 'roas', 'meta'), 2.2);
  assert.equal(goalOf(R, 'cpa', 'meta'), 40, 'cost per sale is not the main measure, so the brand goal');
  assert.equal(goalOf(rulesFor(BARE, null), 'cpa', 'meta'), null, 'no goal is no goal, never a default');
});

await check('the ad goal map (hub.js adGoalMap) is the engine shape, platform aware', async () => {
  for (const p of PLATFORMS) assert.deepEqual((await adGoalsFor(env, [ACCT], p, { date: '2026-11-10' }))[A], adGoalOf(HAND, p, { date: '2026-11-10' }), p);
  const g = (await adGoalsFor(env, [BARE], 'meta'))[B];
  assert.deepEqual(g, { metric: 'cpa', cpa: null, roas: null, ncpa: null, cpl: 0.75, cpl_lo: 0.5, cpl_auto: true });
});

await check('the War Room goal: sale plan in the sale, brand goal outside, the old typed list last and flagged', async () => {
  assert.equal((await goalFor(env, ACCT, 'mer', { date: '2026-11-28', legacy: LEGACY })).value, 2.55);
  assert.equal((await goalFor(env, ACCT, 'mer', { date: '2026-11-10', legacy: LEGACY })).value, 2.5);
  const old = await goalFor(env, BARE, 'mer', { date: '2026-11-28', legacy: LEGACY });
  assert.deepEqual([old.value, old.rung, old.legacy], [3.03, 'legacy', true]);
  assert.equal((await goalFor(env, BARE, 'be_new', { date: '2026-11-28', legacy: LEGACY })).value, 1.7);
  assert.equal((await goalFor(env, BARE, 'mer', { date: '2026-11-28' })).value, null, 'no typed list: not set');
});

await check('the month plan copies (worker.js, goalplan.js) answer with the shared rule', async () => {
  const { monthPlanned: pwPlanned, defaultCovers: pwCovers, goalsPlanned } = await import('./src/worker.js');
  const shapes = [{}, { default: { sales: 1 } }, { default: { sales: 1 }, '2026-12': { sales: 2 } }, { '2026-10': { sales: 3 } }, { '2026-11': { spend: 4 } }];
  for (const g of shapes) for (const ym of ['2026-10', '2026-11', '2026-12']) {
    assert.equal(pwPlanned(g, ym), sharedPlanned(g, ym), `worker ${JSON.stringify(g)} ${ym}`);
    assert.equal(pwCovers(g, ym), sharedCovers(g, ym));
    assert.equal(ahPlanned(JSON.stringify(g), ym), sharedPlanned(g, ym), `goalplan ${JSON.stringify(g)} ${ym}`);
    assert.equal(ahCovers(g, ym), sharedCovers(g, ym));
    assert.equal(goalsPlanned({ goals_json: JSON.stringify(g) }, ym), sharedPlanned(g, ym));
  }
});

const passed = checks.filter(Boolean).length;
console.log(`\n${passed}/${checks.length} passed`);
process.exit(passed === checks.length ? 0 : 1);
