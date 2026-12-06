/* Offline checks for the product flow (src/productflow.js, v7 Customers "What they buy next"): first product to the
 * second order by product and by category, gifts left out on both sides, the days between, and that the engine copy
 * (engine/worker/src/store/productflow.js) gives the same answer on the same customers.
 *   node test-productflow.mjs   (from profit/worker) */
import assert from 'node:assert/strict';
import * as P from './src/productflow.js';
import * as E from '../../engine/worker/src/store/productflow.js';

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('PASS ', name); };
const person = (...orders) => ({ orders: orders.map(([date, products, total = 50]) => ({ date, products, total })) });
const PEOPLE = [
  person(['2026-01-01', ['wedge', 'protect']], ['2026-01-31', ['glove']]),
  person(['2026-01-02', ['wedge']], ['2026-02-11', ['glove', 'towel']]),
  person(['2026-01-03', ['wedge']], ['2026-01-13', ['wedge']]),
  person(['2026-01-04', ['wedge']]),
  person(['2026-01-05', ['protect']], ['2026-01-06', ['towel']]),          // first order only a gift: out
  person(['2026-01-06', ['towel']], ['2026-03-01', ['protect']]),         // second order only a gift: came back, nothing next
  person(['2025-12-20', ['glove'], 0], ['2026-01-07', ['towel'], 0]),     // only $0 orders (creator samples): out
];
ok('a 2nd order whose carts carried the 1st order over counts only the new products', () => {
  const f = P.productFlow([person(['2026-01-01', ['wedge']], ['2026-01-20', ['wedge', 'glove']]), person(['2026-01-02', ['wedge']], ['2026-01-25', ['wedge']])], { isGift: () => false });
  const w = f.products.find(p => p.id === 'wedge');
  assert.equal(w.came_back, 2);
  assert.deepEqual(w.next.map(x => [x.id, x.customers, x.same]), [['glove', 1, false]]);
});
const opts = { isGift: id => id === 'protect', typeOf: id => ({ wedge: 'WEDGES', glove: 'Glove', towel: 'Towel' })[id] };

ok('products: customers, came back, median days, next ranked, only what is new in the 2nd order', () => {
  const f = P.productFlow(PEOPLE, opts);
  const w = f.products.find(p => p.id === 'wedge');
  assert.equal(w.customers, 4);
  assert.equal(w.came_back, 3);
  assert.equal(w.median_days, 30);                              // 30, 40, 10
  assert.deepEqual(w.next.map(x => [x.id, x.customers, x.median_days, x.same]), [['glove', 2, 35, false], ['towel', 1, 40, false]]);
  assert.equal(w.category, 'Wedges');
  const t = f.products.find(p => p.id === 'towel');
  assert.deepEqual([t.customers, t.came_back, t.next.length], [1, 1, 0]);
  assert.ok(!f.products.some(p => p.id === 'protect'));
  assert.ok(f.products.every(p => p.next.every(x => x.id !== 'protect')));
});
ok('$0 orders are dropped first: a free sample is never a first order, a $0 replacement never a second', () => {
  const f = P.productFlow([person(['2026-01-01', ['glove'], 0], ['2026-01-10', ['wedge']], ['2026-02-01', ['towel'], 0], ['2026-02-20', ['glove']])], opts);
  assert.deepEqual(f.products.map(p => [p.id, p.customers, p.came_back]), [['wedge', 1, 1]]);
  assert.deepEqual(f.products[0].next.map(x => [x.id, x.median_days]), [['glove', 41]]);
  assert.ok(!P.flowIds(PEOPLE).includes('glove') || PEOPLE.some(c => c.orders.some(o => o.total > 0 && o.products.includes('glove'))));
});
ok('categories: by store product type, an untyped product reads No category, none typed means no category view', () => {
  const f = P.productFlow(PEOPLE, opts);
  assert.deepEqual(f.categories[0].name, 'Wedges');
  assert.deepEqual(f.categories[0].next.map(x => x.name), ['Glove', 'Towel']);
  assert.deepEqual(P.productFlow(PEOPLE, { isGift: opts.isGift }).categories, []);
  const g = P.productFlow([person(['2026-01-01', ['wedge']], ['2026-01-05', ['mystery']])], opts);
  assert.equal(g.categories[0].next[0].name, P.NO_CATEGORY);
  assert.equal(P.categoryName(' HAT '), 'Hat');
  assert.equal(P.categoryName('Head Cover'), 'Head Cover');
  assert.equal(P.categoryName(''), null);
});
ok('names: one map names every row, a missing title reads as retired', () => {
  const f = P.nameFlow(P.productFlow(PEOPLE, opts), { wedge: 'Tour Wedge', glove: 'Range Glove' });
  assert.equal(f.products[0].name, 'Tour Wedge');
  assert.equal(f.products[0].next[1].name, 'Retired product (towel)');
  assert.deepEqual(P.flowNameIds(f).sort(), ['glove', 'towel', 'wedge']);
  assert.deepEqual(P.flowIds(PEOPLE).sort(), ['glove', 'protect', 'towel', 'wedge']);
});
ok('retired: the store status decides; without one, a missing title or a "retired" name does', () => {
  const titles = { wedge: 'Tour Wedge', glove: 'Range Glove, retired', towel: 'Cart Towel' };
  const f = P.nameFlow(P.productFlow(PEOPLE, opts), titles, { wedge: 'active', towel: 'ARCHIVED' });
  const w = f.products.find(p => p.id === 'wedge');
  assert.equal(w.retired, undefined);                           // sold: no key at all (rows keep their shape)
  assert.equal(w.next.find(x => x.id === 'glove').retired, true); // the name says so
  assert.equal(w.next.find(x => x.id === 'towel').retired, true); // archived in the store
  const old = P.nameFlow(P.productFlow(PEOPLE, opts), { wedge: 'Tour Wedge', glove: 'Range Glove' });
  assert.equal(old.products.find(p => p.id === 'wedge').retired, undefined);   // no statuses: the name decides
  assert.equal(old.products.find(p => p.id === 'wedge').next.find(x => x.id === 'towel').retired, true); // no title
  assert.equal(P.isRetired('x', 'Old Putter, discontinued', null), true);
  assert.equal(P.isRetired('x', 'Stryker', { x: 'active' }), false);
  assert.equal(P.isRetired('x', 'Stryker', { y: 'active' }), false);        // no status: always sold
  assert.equal(P.isRetired('x', 'Stryker', { x: 'deleted' }), true);    // asked, the store has no such product
  assert.equal(P.isRetired('x', 'Stryker', { x: 'draft' }), true);
});
ok('the engine copy gives the same answer', () => {
  assert.deepEqual(E.nameFlow(E.productFlow(PEOPLE, opts), { wedge: 'W' }, { wedge: 'active' }), P.nameFlow(P.productFlow(PEOPLE, opts), { wedge: 'W' }, { wedge: 'active' }));
  assert.deepEqual(E.productFlow(PEOPLE, opts), P.productFlow(PEOPLE, opts));
  assert.deepEqual(E.nameFlow(E.productFlow(PEOPLE, opts), { wedge: 'W' }), P.nameFlow(P.productFlow(PEOPLE, opts), { wedge: 'W' }));
});
console.log(`\n${n} passed`);
