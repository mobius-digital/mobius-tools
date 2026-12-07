// node tests/goals.mjs (from profit/v6). The goal resolver: each rung wins in order, none is null.
import assert from 'node:assert/strict';
import { useFixtures, ok, done, NL } from './_fixtures.mjs';
import { goalFor, breakEvenFor } from '../goals.js';
import { session } from '../session.js';

const nl = () => session().brands.find(b => b.id === NL);
const IN_SALE = '2026-11-28', AFTER = '2026-12-05', DEC = Date.parse('2026-12-05T18:00:00Z');
const noRules = j => ({ act_id: j.act_id, rules: { goal_metric: 'roas', goal_meta: 0, goal_google: 0, goal_tiktok: 0, goal_ncpa: 0, goal_cpl: 0 } });
const noBrand = () => { const b = { ...nl(), target_roas: null, target_cpa: null }; return b; };

await useFixtures();
await ok('sale: a date inside a live sale takes the sale plan target', async () => {
  const g = await goalFor(nl(), 'store_mer', { date: IN_SALE });
  assert.equal(g.rung, 'sale'); assert.equal(g.value, 2.6); assert.equal(g.name, 'Sale goal 2.60x');
  const s = await goalFor(nl(), 'sales', { date: IN_SALE });
  assert.equal(s.rung, 'sale'); assert.equal(s.name, 'Sale goal $120,000');
});
await ok('platform beats brand when a platform is given', async () => {
  const g = await goalFor(nl(), 'roas', { platform: 'meta', date: IN_SALE });
  assert.equal(g.rung, 'platform'); assert.equal(g.value, 2.2); assert.equal(g.name, 'Meta goal 2.20x');
});
await ok('the platform goal only holds the brand’s own measure', async () => {
  const g = await goalFor(nl(), 'cpa', { platform: 'meta', date: IN_SALE });
  assert.equal(g.rung, 'brand'); assert.equal(g.name, 'Goal CPA $35');
});
await ok('brand: no platform goal, the brand ROAS goal', async () => {
  await useFixtures({ 'brand-rules': noRules });
  const g = await goalFor(nl(), 'roas', { platform: 'meta', date: IN_SALE });
  assert.equal(g.rung, 'brand'); assert.equal(g.name, 'Goal ROAS 2.50x');
});
await ok('month: after the sale, a brand with no goal set takes the month plan for store MER', async () => {
  await useFixtures();
  const g = await goalFor(noBrand(), 'store_mer', { date: AFTER, now: DEC });
  assert.equal(g.rung, 'month'); assert.equal(g.name.startsWith('December goal'), true);
  const s = await goalFor(nl(), 'sales', { date: AFTER, now: DEC });
  assert.equal(s.rung, 'month'); assert.equal(s.value, 380000);
  const mtd = await goalFor(nl(), 'sales', { date: AFTER, from: '2026-12-01', preset: 'mtd', now: DEC });
  assert.match(mtd.name, /\(full month\)$/);
});
await ok('month: a month that is not the current one gets no month goal', async () => {
  const g = await goalFor(nl(), 'sales', { date: AFTER, preset: 'last-month', now: Date.parse('2027-01-10T18:00:00Z') });
  assert.notEqual(g.rung, 'month');
});
await ok('sale: a window that only ends in the sale gets no sale goal', async () => {
  const g = await goalFor(nl(), 'sales', { date: IN_SALE, from: '2026-10-30' });
  assert.notEqual(g.rung, 'sale');
});
await ok('store_mer takes the brand goal and names Brand settings', async () => {
  await useFixtures({ client: j => ({ ...j, goals_planned: false }) });
  const g = await goalFor(nl(), 'store_mer', { date: AFTER, now: DEC });
  assert.equal(g.rung, 'brand'); assert.equal(g.value, 2.5); assert.equal(g.name, 'Goal 2.50x (Brand settings)');
});
await ok('store_mer: the brand goal beats a month ratio from a sales goal over a spend budget (Yak 8.33x, audit 12-06)', async () => {
  /* Yak December: sales goal $25,000, spend budget $3,000, target_roas 2.5. The month ratio would be 8.33x. */
  await useFixtures({ client: j => ({ ...j, goals_planned: true, goals: { ...(j.goals || {}), sales: 25000, spend: 3000 } }) });
  const g = await goalFor(nl(), 'store_mer', { date: AFTER, now: DEC });
  assert.equal(g.rung, 'brand'); assert.equal(g.value, 2.5);
  const none = await goalFor(noBrand(), 'store_mer', { date: AFTER, now: DEC });
  assert.equal(none.rung, 'month'); assert.ok(Math.abs(none.value - 25000 / 3000) < 0.001, 'no brand goal: the month ratio still shows');
});
await ok('none: value null and No goal set, never a default', async () => {
  await useFixtures({ client: j => ({ ...j, goals_planned: false }), 'brand-rules': noRules });
  for (const m of ['store_mer', 'roas', 'cpa', 'sales', 'spend']) {
    const g = await goalFor(noBrand(), m, { platform: m === 'roas' || m === 'cpa' ? 'meta' : undefined, date: AFTER });
    assert.equal(g.rung, 'none', m); assert.equal(g.value, null, m); assert.equal(g.name, 'No goal set', m);
  }
});
await ok('all brands has no goal', async () => {
  const g = await goalFor('all', 'store_mer');
  assert.equal(g.rung, 'none'); assert.equal(g.value, null);
});
await ok('break-even: Store MER is computed from the dates’ costs, the same number Plan > Profit shows (one break-even everywhere); roas has none', async () => {
  await useFixtures();
  const r = await breakEvenFor(nl(), 'roas');
  assert.equal(r.rung, 'none'); assert.equal(r.value, null);
  const { windowFor } = await import('../window.js');
  const { loadProfit } = await import('../pages/plan/reads.js');
  const win = windowFor(nl(), { preset: 'custom', from: '2026-11-21', to: '2026-11-27' }, Date.parse('2026-11-28T18:10:00Z'));
  const m = await breakEvenFor(nl(), 'store_mer', { win });
  assert.equal(m.rung, 'computed'); assert.ok(m.value > 1, 'a real ratio');
  const plan = await loadProfit(nl(), win, 'none');
  assert.equal(m.value, plan.rangeBreakEven.value, 'Home and Plan > Profit read the same break-even');
  assert.equal(plan.breakEven.value, plan.rangeBreakEven.value, 'Plan’s own two break-evens agree');
  assert.notEqual(m.value, 2.0, 'not the sale plan ladder be');
  assert.equal(m.holdLine, 2.3, 'the ladder hold line rides along for Sale day');
  const d = await breakEvenFor(nl(), 'store_mer');
  assert.ok(d.value > 0 && d.window && d.window.from, 'no window: the last 30 days');
  await useFixtures({ 'brand-rules': noRules, 'season-war': j => ({ ...j, war: {} }) });
  const n = await breakEvenFor(nl(), 'roas');
  assert.equal(n.rung, 'none'); assert.equal(n.value, null);
});

done('goals');
