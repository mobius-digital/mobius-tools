// node tests/breakeven.mjs (from profit/v6). Plan > Break-even: the math and the starting numbers.
import assert from 'node:assert/strict';
import { ok, done } from './_fixtures.mjs';
import { beMath, startFrom } from '../pages/plan/breakeven.js';

const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.01, `${msg}: ${a} vs ${b}`);
await ok('break-even MER = 1 / what an order keeps; matches the old calc.js roasMath', () => {
  /* $100 order, 60% margin, 3% fees, $5 shipping: keeps 0.60 - 0.03 - 0.05 = 0.52 a sales dollar */
  const m = beMath({ aov: 100, margin: 60, fees: 3, ship: 5, spend: 6000, mer: 3.75 });
  near(m.keep, 0.52, 'keep'); near(m.beMer, 1 / 0.52, 'beMer'); near(m.beCpa, 52, 'beCpa');
  near(m.cpa, 100 / 3.75, 'cpa'); near(m.perOrder, 52 - 100 / 3.75, 'perOrder');
  near(m.monthProfit, 6000 * (3.75 * 0.52 - 1), 'monthProfit'); near(m.monthSales, 22500, 'sales');
});
await ok('at break-even the month makes nothing', () => {
  const m0 = beMath({ aov: 80, margin: 50, spend: 1000, mer: 2 });
  near(m0.monthProfit, 0, 'profit at 2x on 50%'); near(m0.perOrder, 0, 'per order');
});
await ok('nothing left before ads = no break-even, never a negative MER', () => {
  const m = beMath({ aov: 20, margin: 10, fees: 3, ship: 5, spend: 100, mer: 3 });
  assert.equal(m.impossible, true); assert.equal(m.beMer, null); assert.equal(m.beCpa, null);
  assert.equal(beMath({}).impossible, true);
});
await ok('starting numbers come from the store read (web split first)', () => {
  const s = startFrom({ totals: { sales: 7429, orders: 73, web_sales: 7640, web_orders: 71, web_cogs: 2402, web_fees: 255, web_ship_cost: 0, spend: 1679 }, goals_planned: true, goals: { spend: 6820 } });
  assert.equal(s.aov, Math.round(7640 / 71)); near(s.margin, 68.6, 'margin'); near(s.fees, 3.3, 'fees');
  assert.equal(s.ship, 0); assert.equal(s.spend30, 1679); assert.equal(s.planSpend, 6820);
  assert.deepEqual(startFrom(null), { aov: null, margin: null, fees: 3, ship: 0, spend30: null, planSpend: null });
});
done('breakeven');
