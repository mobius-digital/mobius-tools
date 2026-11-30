// node test-goal-one.mjs (from profit/v5). No DOM, no network.
// One goal store (backend one truth item 1) on the screens: Home's goal comes from GET /api/goals (the sale plan,
// then the brand goal, then the month plan, each named), and Brand settings > Goals never reads the sample file for a
// real brand; it asks /api/goals and prints where each goal in use came from.
import assert from 'node:assert/strict';

const store = new Map();
const mem = () => ({ getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) });
globalThis.location = { search: '', hostname: 'localhost', hash: '', pathname: '/' };
globalThis.localStorage = mem();
globalThis.sessionStorage = mem();
globalThis.window = { addEventListener() {}, dispatchEvent() {}, scrollTo() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) };
const node = () => ({ className: '', textContent: '', style: { setProperty() {} }, dataset: {}, nodeType: 1, kids: [], append(...k) { this.kids.push(...k); }, replaceChildren(...k) { this.kids = k; }, setAttribute() {}, addEventListener() {} });
globalThis.document = { title: '', visibilityState: 'visible', addEventListener() {}, createElement: node, createTextNode: t => ({ nodeType: 3, textContent: t }), createElementNS: (_n, t) => node(t), documentElement: node(), body: node(), head: node(), getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] };
globalThis.history = { replaceState() {} };
globalThis.fetch = async () => { throw new Error('no network in this test'); };

const { resolveGoal, goalSet } = await import('../../engine/worker/src/numbers/goals.js');
const home = await import('./pages/home/index.js');
const goalsPage = (await import('./pages/brand-settings/goals.js'));

let n = 0;
const ok = async (name, fn) => { await fn(); n++; console.log('ok  ' + name); };

const SRC = { brand: { target_roas: 2.5, target_cpa: 40, goals_json: JSON.stringify({ '2026-11': { sales: 66000, spend: 20000 } }) },
  rules: { goal_metric: 'roas', goal_meta: 2.2 },
  season: { war: JSON.stringify({ goals: [{ metric: 'mer', target: 2.55 }], sale: { start: '2026-11-26', end: '2026-11-30' } }), goals: null, phases: [] } };

await ok('Home takes the goal store\'s MER and cost per sale, with where each came from', () => {
  const inSale = home.goalOfSet(goalSet(SRC, { date: '2026-11-28' }));
  assert.deepEqual(inSale, { mer: 2.55, cac: 40, mer_from: resolveGoal(SRC, 'mer', { date: '2026-11-28' }).source, cac_from: 'Brand goal cost per sale' });
  assert.equal(home.goalOfSet(goalSet(SRC, { date: '2026-11-10' })).mer, 2.5, 'outside the sale: the brand goal ROAS, used as the MER goal');
  const none = home.goalOfSet(goalSet({ brand: {} }, { date: '2026-11-10' }));
  assert.deepEqual(none, { mer: null, cac: null, mer_from: null, cac_from: null }, 'nothing set is nothing, never a default');
});

await ok('Brand settings > Goals: one line says where each goal in use comes from', () => {
  const line = goalsPage.fromLine(goalSet(SRC, { date: '2026-11-10' }));
  assert.match(line, /MER: Brand goal ROAS, used as the MER goal\./);
  assert.match(line, /Cost per sale: Brand goal cost per sale\./);
  assert.match(goalsPage.fromLine(goalSet({ brand: {} }, {})), /MER: no goal set\./);
  assert.ok(!/[\u2013\u2014]/.test(line), 'no dashes');
});

await ok('Brand settings > Goals reads the sample file in sample mode only; a real brand asks /api/goals', async () => {
  const asked = [], fixtures = [];
  const ctx = sample => ({ brand: { id: 'brand_north_kites', name: 'North Kites' }, sample, signal: null, range: { from: '2026-11-01', to: '2026-11-27' },
    api: async path => { asked.push(path); return path.startsWith('/api/goals') ? { accounts: [{ goals: goalSet(SRC, { date: '2026-11-10' }) }] } : null; },
    fixture: async name => { fixtures.push(name); return { inputs: {}, facts: {} }; } });
  const real = await goalsPage.default.load(ctx(false));
  assert.deepEqual(fixtures, [], 'no sample read for a real brand');
  assert.ok(asked.some(p => p.startsWith('/api/goals?act=brand_north_kites')));
  assert.match(real.in_use.from, /Brand goal ROAS/);
  assert.deepEqual(real.example, ['sales_goal'], 'nothing marked as an example');
  asked.length = 0;
  await goalsPage.default.load(ctx(true));
  assert.deepEqual(fixtures, ['goals.json']);
  assert.ok(!asked.some(p => p.startsWith('/api/goals')));
});

console.log(`\n${n} checks passed`);
process.exit(0);
