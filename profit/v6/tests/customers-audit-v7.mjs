// node tests/customers-audit-v7.mjs (from profit/v6). Customers > Value after the 2026-12-06 audit:
//   1. the range tiles read Home's and Store's metrics (new customers 551, not Triple Whale's 447; AOV over the same count);
//   2. the cost to win is Plan > Profit's (metrics.firstOrderProfitFrom on Profit's own read), with Profit's margin;
//   3. "pays back" is profit after product costs, never sales over ad cost;
//   4. Second order products opens on the top product the store still sells;
//   5. no Email ideas in Data only; medians in whole days.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { ok, done } = await import('./_fixtures.mjs');
const M = await import('../metrics.js');
const V = await import('../pages/customers/value7.js');
const R = await import('../pages/customers/reads.js');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = f => fs.readFileSync(path.join(HERE, '..', f), 'utf8');

await ok('range tiles: new customers, AOV and returning share from the store reads Home and Store > Sales use', () => {
  const T = V.rangeTilesFrom({
    nc: { value: 551, state: 'ok', source: { id: 'shopify' } }, cac: { value: 45.37, state: 'ok' },
    orders: { value: 620, state: 'ok', breakdown: { rows: [{ id: 'new', value: 551 }, { id: 'returning', value: 69 }] } },
    store: { new_orders: 551, new_revenue: 70164, returning_orders: 69, orders: 620 } });
  assert.equal(T.newCustomers, 551);
  assert.equal(T.cac, 45.37);
  assert.equal(Math.round(T.newAov), 127, 'new customer sales over the same new customer count');
  assert.equal(Math.round(T.returningShare * 100), 11, 'returning share of orders, as Store > Sales');
  assert.equal(T.src, 'shopify');
  const F = V.rangeTilesFrom({ nc: { value: null, state: 'error' }, cac: null, orders: { value: 10, state: 'ok' }, store: null });
  assert.equal(F.newCustomers, null, 'a failed read is "Not in yet", never a Triple Whale stand in');
  assert.equal(F.newAov, null);
  assert.equal(V.rangeTilesFrom(null).newCustomers, null);
  assert.match(read('pages/customers/value7.js'), /const win = ctx\.win, T = rangeTilesFrom\(d\.range\)/);
  assert.match(read('pages/customers/reads.js'), /M\.newCustomers\(brand, win, O\)[\s\S]*M\.cac\(brand, win[\s\S]*M\.orders\(brand, win, O\)/);
});

await ok('cost to win: Plan > Profit\'s first order read, the same function, with its margin for payback', () => {
  const answer = { window: { from: '2026-09-07', to: '2026-12-05', days: 90 }, headline: { new_aov: 127, margin: 0.27, cac: 96.45, thin: false } };
  const F = M.firstOrderProfitFrom(answer, {});
  const c = R.costToWin(F, { value: 92.94, state: 'ok', window: { dates: 'Last 90 days' } });
  assert.equal(c.value, 96.45, 'Profit\'s number, not Home\'s 90 day metric');
  assert.equal(c.margin, 0.27);
  assert.equal(c.from, 'profit');
  const fb = R.costToWin({ state: 'pending', cac: null, margin: 0.3 }, { value: 92.94, state: 'ok' });
  assert.equal(fb.value, 92.94, 'Home\'s when Profit has no number');
  assert.equal(fb.margin, 0.3);
  assert.equal(R.costToWin(null, null), null);
  assert.equal(R.withMargin({ margin_pct: null, journey: {} }, c).margin_pct, 0.27, 'Profit\'s margin when the customer read has none');
  assert.equal(R.withMargin({ margin_pct: 0.4 }, c).margin_pct, 0.4);
  assert.match(read('pages/customers/reads.js'), /\/api\/customers\?act=\$\{enc\(brand\.id\)\}&months=3&days=90&journey=0`, 'profit', \{ maxAge: 30 \* 60e3 \}/, 'Plan > Profit\'s exact read, so one cached answer');
  assert.match(read('pages/plan/reads.js'), /\/api\/customers\?act=\$\{enc\(brand\.id\)\}&months=3&days=90&journey=0`, 'profit', \{ maxAge: 30 \* 60e3 \}/);
  assert.match(read('pages/customers/value.js'), /cost: costToWin\(first, cost90\)/);
});

await ok('payback: profit after product costs, never sales over ad cost', () => {
  assert.equal(V.paybackChip({ margin: null, cost: 50, payback: 'none' }), null, 'no product costs: no chip');
  assert.equal(V.paybackChip({ margin: 0.5, cost: 50, payback: 'first_order' }).tone, 'good');
  assert.deepEqual(V.paybackChip({ margin: 0.5, cost: 50, payback: 'about', paybackDays: 140 }), { tone: null, text: 'Pays back in about 140 days, after product costs' });
  assert.equal(V.paybackChip({ margin: 0.5, cost: 50, payback: 'about', paybackDays: 60 }).tone, 'good');
  assert.equal(V.paybackChip({ margin: 0.5, cost: 50, payback: 'never' }).tone, 'bad');
  const src = read('pages/customers/value7.js');
  assert.doesNotMatch(src, /Pays back their cost within 90 days/);
  assert.match(src, /stateChip\(pc\.tone, pc\.text\)/);
});

await ok('Second order products opens on the top product still sold, not a retired one', () => {
  const rows = [{ key: 'a', name: 'LGW01 Gold wedge', retired: true, customers: 900 }, { key: 'b', name: 'Carver 02', retired: false, customers: 700 },
    { key: 'c', name: 'Retired product (123)', retired: false, customers: 800 }, { key: 'd', name: 'Eclipse', retired: false, customers: 300 }];
  assert.equal(V.firstPick(rows).key, 'b');
  assert.equal(V.firstPick([rows[0]]).key, 'a', 'only retired: still opens');
});

await ok('Data only: no Email ideas; timing medians in whole days', () => {
  assert.equal(V.showIdeas({ mode: 'data' }), false);
  assert.equal(V.showIdeas({ mode: 'rules' }), true);
  assert.equal(V.showIdeas({ mode: 'ai' }), true);
  assert.match(read('pages/customers/value7.js'), /ideas = showIdeas\(ctx\) \? ideasCard\(ctx, d, histWin\) : null/);
  const line = V.timingLine({ orders: [{ order: 2, median: 40.4 }, { order: 3, median: 20.5 }, { order: 4, median: 12.5 }] });
  assert.doesNotMatch(line, /\.\d/, 'no half days');
  assert.match(line, /4th within 13 days/);
});

done('customers-audit-v7.mjs');
