/* One goal store (item 1 of the backend one truth plan). One made up brand holds a different goal in every old store:
   the brand row (goal ROAS 2.50), the rules doc (Meta 2.20, Google 3.00, TikTok 2.80), the month plan (3.30), the season
   goals (2.60), the War Room plan (2.55) and the old typed list (3.03). For every measure, platform and date, the engine's
   GET /pw/api/goals, the old profit worker's loader, the paid pages' goals and the old rules reader give the one answer
   the resolver gives. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, asCaller, call, NORTH, RIVER } from '../src/platform/testkit/index.mjs';
import { resolveGoal, MEASURES, MAIN_MEASURES, PLATFORMS } from '../src/numbers/goals.js';
import { goalsForAccounts, goalFor, adGoalsFor } from '../../../profit/worker/src/goals.js';
import { rulesFor, goalOf } from '../../../profit/worker/src/brand.js';

const RULES = { goal_metric: 'roas', goal_meta: 2.2, goal_google: 3, goal_tiktok: 2.8, goal_ncpa: 70 };
const MONTH = { '2026-11': { sales: 66000, spend: 20000 } };
const SEASON_GOALS = { target: '2.6', bf: '$90,000', be: '1.6' };
const WAR = { goals: [{ metric: 'mer', target: 2.55 }, { metric: 'revenue', target: 95000 }] };
const LEGACY = { kpi: 3.03, be_new: 1.7, goal: 99000 };
const DATES = ['2026-11-10', '2026-11-28', '2026-12-05'];

function world() {
  const env = makeEnv({ groups: ['ads', 'brands'], rows: {
    p_br_doc: [{ act_id: NORTH, line_id: '', key: 'rules', data_json: JSON.stringify(RULES), updated_at: '2026-11-01 09:00:00', updated_by: 'team@example.com' },
      { act_id: RIVER, line_id: '', key: 'rules', data_json: JSON.stringify({ goal_meta: 9 }), updated_at: '2026-11-01 09:00:00' }],
    p_season_answer: [{ act_id: NORTH, season: '2026', key: 'goals', value: JSON.stringify(SEASON_GOALS), updated_at: '2026-11-02 09:00:00' },
      { act_id: NORTH, season: '2026', key: 'war', value: JSON.stringify(WAR), updated_at: '2026-11-03 09:00:00' }],
  } });
  env.DB.raw.prepare(`UPDATE brands SET target_roas = 2.5, target_cpa = 40, goals_json = ? WHERE id = ?`).run(JSON.stringify(MONTH), NORTH);
  return env;
}
const brandRow = env => ({ ...env.DB.raw.prepare(`SELECT * FROM brand_accounts WHERE act_id = ?`).get(NORTH) });
const hand = env => ({ brand: brandRow(env), rules: RULES, rules_by: 'team@example.com', rules_at: '2026-11-01 09:00:00',
  season: { goals: JSON.stringify(SEASON_GOALS), war: JSON.stringify(WAR), phases: [], at: '2026-11-03 09:00:00' } });

test('the engine route answers each goal with the resolver, for every measure, platform and date', async () => {
  const env = world(), src = hand(env);
  for (const date of DATES) {
    const r = await call(env, 'GET', `/pw/api/goals?act=${NORTH}&date=${date}`, { token: asCaller('owner') });
    assert.equal(r.status, 200);
    assert.equal(r.engine, 'new');
    const g = r.json.accounts[0].goals;
    for (const m of MEASURES) assert.equal(g[m].value, resolveGoal(src, m, { date }).value, `${m} on ${date}`);
    for (const p of PLATFORMS) for (const m of MAIN_MEASURES) assert.equal(g[p][m].value, resolveGoal(src, m, { platform: p, date }).value, `${p} ${m} on ${date}`);
  }
});

test('in the sale every screen says 2.55, outside it the brand goal; the old typed list is never above them', async () => {
  const env = world(), src = hand(env);
  assert.equal(resolveGoal(src, 'mer', { date: '2026-11-28' }).value, 2.55);
  assert.equal(resolveGoal({ ...src, legacy: LEGACY }, 'mer', { date: '2026-11-28' }).value, 2.55);
  assert.equal(resolveGoal(src, 'mer', { date: '2026-11-10' }).value, 2.5);
  assert.equal(resolveGoal(src, 'sales', { date: '2026-11-28' }).value, 95000);
  assert.equal((await goalFor(env, brandRow(env), 'mer', { date: '2026-11-28', legacy: LEGACY })).value, 2.55);
  const bare = { brand: { act_id: NORTH } , legacy: LEGACY };
  assert.deepEqual([resolveGoal(bare, 'mer', { date: '2026-11-28' }).value, resolveGoal(bare, 'mer', { date: '2026-11-28' }).legacy], [3.03, true]);
});

test('the old profit worker loader gives the engine route answer on the same rows', async () => {
  const env = world();
  for (const date of DATES) {
    const r = await call(env, 'GET', `/pw/api/goals?act=${NORTH}&date=${date}`, { token: asCaller('owner') });
    const old = await goalsForAccounts(env, [brandRow(env)], { date });
    assert.deepEqual(old[NORTH], r.json.accounts[0].goals, date);
  }
});

test('the paid pages color against the platform goal, the same as the old reader', async () => {
  const env = world(), acct = brandRow(env);
  const old = rulesFor(acct, RULES);
  for (const [p, want] of [['meta', 2.2], ['google', 3], ['tiktok', 2.8]]) {
    const r = await call(env, 'GET', `/pw/api/hub/paid?platform=${p}&act=${NORTH}&days=7`, { token: asCaller('owner') });
    assert.equal(r.status, 200, p);
    const b = (r.json.brands || [r.json])[0];
    assert.equal(b.goals.roas, want, `engine ${p}`);
    assert.equal((await adGoalsFor(env, [acct], p))[NORTH].roas, want, `old loader ${p}`);
    assert.equal(goalOf(old, 'roas', p), want, `old rules reader ${p}`);
  }
  assert.equal(goalOf(old, 'cpa', 'meta'), 40, 'cost per sale is not the main measure, so the brand goal');
});

test('a client gets its own brand goals only and must name the brand', async () => {
  const env = world();
  const mine = await call(env, 'GET', `/pw/api/goals?act=${NORTH}`, { token: asCaller('client', { brands: [NORTH] }) });
  assert.equal(mine.status, 200);
  assert.equal(mine.json.accounts.length, 1);
  const other = await call(env, 'GET', `/pw/api/goals?act=${RIVER}`, { token: asCaller('client', { brands: [NORTH] }) });
  assert.equal(other.status, 403);
  const none = await call(env, 'GET', '/pw/api/goals', { token: asCaller('client', { brands: [NORTH] }) });
  assert.equal(none.status, 403);
  const team = await call(env, 'GET', '/pw/api/goals', { token: asCaller('team') });
  assert.deepEqual(team.json.accounts.map(a => a.act_id).sort(), [NORTH, RIVER].sort());
  assert.equal(team.json.accounts.find(a => a.act_id === RIVER).goals.meta.cpa.value, 9);
});
