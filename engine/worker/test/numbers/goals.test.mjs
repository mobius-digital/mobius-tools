/* The one goal resolver (numbers/goals.js): the rung table, each store alone, in and out of the sale by date, the
   platform goal only in the brand's main measure, not set is null, the old typed list flagged legacy. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveGoal as R, goalSet, adGoalOf, saleWindow, salePlanOf, monthPlanned, monthGoalsOf, LEAD_BAND, MEASURES } from '../../src/numbers/goals.js';

const brand = (more = {}) => ({ act_id: 'brand_north_kites', target_roas: null, target_cpa: null, goals_json: '{}', ...more });
const IN_SALE = '2026-11-28', BEFORE = '2026-11-10';

test('nothing set: every measure is null and says not set, never a default', () => {
  for (const m of MEASURES.filter(x => x !== 'cpl')) {
    const g = R({ brand: brand() }, m, { date: IN_SALE });
    assert.equal(g.value, null, m);
    assert.equal(g.rung, 'none', m);
    assert.equal(g.source, 'not set');
  }
  assert.equal(R({ brand: brand() }, 'nonsense').rung, 'none');
  assert.equal(R(null, 'roas').value, null);
});

test('the lead goal falls back to the agency band, flagged auto', () => {
  const g = R({ brand: brand() }, 'cpl');
  assert.deepEqual([g.value, g.rung, g.auto], [LEAD_BAND.hi, 'brand', true]);
  assert.equal(R({ brand: brand(), rules: { goal_cpl: 0.6 } }, 'cpl').value, 0.6);
});

test('each store alone answers its own measure and names its rung', () => {
  assert.deepEqual(['brand', 2.5], [R({ brand: brand({ target_roas: 2.5 }) }, 'roas').rung, R({ brand: brand({ target_roas: 2.5 }) }, 'roas').value]);
  assert.equal(R({ brand: brand({ target_cpa: 40 }) }, 'cpa').value, 40);
  assert.equal(R({ brand: brand({ target_cpa: 40 }), rules: { target_cpa: 35 } }, 'cpa').value, 35, 'the old Brand info copy wins until moved');
  assert.equal(R({ brand: brand(), rules: { goal_ncpa: 70 } }, 'ncpa').value, 70);
  const month = { brand: brand({ goals_json: JSON.stringify({ '2026-11': { sales: 60000, spend: 20000 } }) }) };
  assert.deepEqual([R(month, 'mer', { date: BEFORE }).value, R(month, 'mer', { date: BEFORE }).rung], [3, 'month']);
  assert.equal(R(month, 'sales', { date: BEFORE }).value, 60000);
  assert.equal(R(month, 'mer', { date: '2026-12-02' }).value, null, 'December was never planned');
  const season = { brand: brand(), season: { goals: JSON.stringify({ target: '2.6', bf: '$90,000' }) } };
  assert.deepEqual([R(season, 'mer', { date: IN_SALE }).rung, R(season, 'mer', { date: IN_SALE }).value], ['sale', 2.6]);
  assert.equal(R(season, 'sales', { date: IN_SALE }).value, 90000);
  const legacy = { brand: brand(), legacy: { kpi: 3, be_new: 2, goal: 50000 } };
  const l = R(legacy, 'mer', { date: IN_SALE });
  assert.deepEqual([l.value, l.rung, l.legacy], [3, 'legacy', true]);
  assert.equal(R(legacy, 'be_new').value, 2);
});

test('the sale plan counts only inside the sale and only for MER and sales', () => {
  const src = { brand: brand({ target_roas: 2.5 }), season: { goals: { target: 2.6 }, war: { goals: [{ metric: 'mer', target: 2.55 }] } } };
  assert.deepEqual([R(src, 'mer', { date: IN_SALE }).value, R(src, 'mer', { date: IN_SALE }).rung], [2.55, 'sale'], 'the War Room list before the season goals');
  assert.deepEqual([R(src, 'mer', { date: BEFORE }).value, R(src, 'mer', { date: BEFORE }).rung], [2.5, 'brand']);
  assert.equal(R(src, 'roas', { date: IN_SALE }).value, 2.5, 'the ad ROAS goal is never the sale plan');
  assert.equal(R(src, 'mer', { date: IN_SALE }).sale.start, '2026-11-26');
});

test('the brand goal ROAS stands in for MER, labeled, and its own MER goal wins', () => {
  const g = R({ brand: brand({ target_roas: 2.5 }) }, 'mer', { date: BEFORE });
  assert.equal(g.source, 'Brand goal ROAS, used as the MER goal');
  assert.equal(R({ brand: brand({ target_roas: 2.5 }), rules: { goal_mer: 2.8 } }, 'mer', { date: BEFORE }).value, 2.8);
});

test('a platform goal applies only in the brand main measure', () => {
  const src = { brand: brand({ target_roas: 2.5, target_cpa: 40 }), rules: { goal_metric: 'roas', goal_meta: 2.2, goal_google: 3, goal_tiktok: 2.8 } };
  assert.deepEqual([R(src, 'roas', { platform: 'meta' }).value, R(src, 'roas', { platform: 'meta' }).rung], [2.2, 'platform']);
  assert.equal(R(src, 'roas', { platform: 'google' }).value, 3);
  assert.equal(R(src, 'roas', { platform: 'tiktok' }).value, 2.8);
  assert.equal(R(src, 'roas').value, 2.5, 'no platform asked: the brand goal');
  assert.equal(R(src, 'cpa', { platform: 'meta' }).value, 40, 'cpa is not the main measure here');
  const cpaBrand = { brand: brand({ target_cpa: 40 }), rules: { goal_meta: 31 } };
  assert.equal(R(cpaBrand, 'cpa', { platform: 'meta' }).value, 31, 'no goal_metric means cost per sale');
  assert.equal(R(cpaBrand, 'cpa', { platform: 'bing' }).value, 40, 'an unknown platform is no platform');
});

test('the ad goal shape is the old adGoalMap one, lead goal not platform aware', () => {
  const src = { brand: brand({ target_roas: 2.5, target_cpa: 40 }), rules: { goal_metric: 'cpl', goal_meta: 0.4 } };
  assert.deepEqual(adGoalOf(src, 'meta'), { metric: 'cpl', cpa: 40, roas: 2.5, ncpa: null, cpl: 0.75, cpl_lo: 0.5, cpl_auto: true });
});

test('the sale window is the War Room plan, else the phases over the template, else Nov 26 to 30', () => {
  assert.deepEqual(saleWindow({ sale: { start: '2026-11-23', end: '2026-12-01' } }, []), { start: '2026-11-23', end: '2026-12-01', set: 1 });
  assert.deepEqual(saleWindow({}, []), { start: '2026-11-26', end: '2026-11-30' });
  assert.deepEqual(saleWindow({}, [{ key: 'bf', start: '2026-11-24', end: '2026-12-02', status: 'locked' }]), { start: '2026-11-24', end: '2026-12-02' });
  assert.deepEqual(saleWindow('{"sale":{"start":"","end":""}}', [{ key: 'access', status: 'skip' }, { key: 'bf', status: 'skip' }]), { start: '2026-11-26', end: '2026-11-30' });
  assert.equal(salePlanOf(null), null);
});

test('the month plan rule is the old one', () => {
  const g = { default: { sales: 1000, spend: 300 } };
  assert.equal(monthPlanned(g, '2026-11'), true);
  assert.equal(monthPlanned(g, '2026-12'), false, 'default plans no month past November');
  assert.equal(monthPlanned({ ...g, '2026-12': { sales: 5 } }, '2026-11'), false, 'a later month key ends default');
  assert.deepEqual(monthGoalsOf({ '2026-10': { sales: 10, cm_pct: 0.3 } }, '2026-11'), { sales: 10, cm_pct: 0.3 });
});

test('goalSet answers every measure and platform with the same shape', () => {
  const s = goalSet({ brand: brand({ target_roas: 2.5 }) }, { date: IN_SALE });
  for (const m of MEASURES) assert.deepEqual(Object.keys(s[m]).sort(), ['auto', 'legacy', 'rung', 'set_at', 'set_by', 'source', 'value'], m);
  for (const p of ['meta', 'google', 'tiktok']) assert.deepEqual(Object.keys(s[p]).sort(), ['cpa', 'cpl', 'ncpa', 'roas']);
  assert.deepEqual(s.month, { month: '2026-11', planned: false, sales: null, spend: null });
  assert.equal(s.sale, null);
});
