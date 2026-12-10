/* Offline checks for Customers > Lifecycle, Retention, Product paths and Groups (src/lifecycle.js, journey.lifecycle on
 * /api/customers): paying orders only, order numbers with the click before each, time between orders and winbacks,
 * the come-back curve and its month table, product paths (only what is new in an order, gifts out), the groups and their
 * movement, and that the engine and sample world copies are the same file.
 *   node test-lifecycle.mjs   (from profit/worker) */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as L from './src/lifecycle.js';

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('PASS ', name); };
const P = (...orders) => ({ orders: orders.map(([date, total = 50, products = [], source = 'organic']) => ({ date, total, products, source })) });

ok('the three copies are the same file', () => {
  const a = readFileSync(new URL('./src/lifecycle.js', import.meta.url), 'utf8');
  assert.equal(readFileSync(new URL('../../engine/worker/src/store/lifecycle.js', import.meta.url), 'utf8'), a);
  assert.equal(readFileSync(new URL('../v6/pages/customers/life/core.js', import.meta.url), 'utf8'), a);
  assert.ok(!/—/.test(a), 'no em dash');
});

ok('a click: ads and email are marketing, anything else is no click', () => {
  assert.equal(L.clickOf('meta'), 'ads'); assert.equal(L.clickOf('facebook-ads'), 'ads'); assert.equal(L.clickOf('google-ads'), 'ads');
  assert.equal(L.clickOf('tiktok'), 'ads'); assert.equal(L.clickOf('klaviyo'), 'email'); assert.equal(L.clickOf('attentive'), 'email');
  assert.equal(L.clickOf('organic_and_social'), 'none'); assert.equal(L.clickOf('shop_app'), 'none'); assert.equal(L.clickOf(null), 'none');
});

ok('the period before has as many days and ends the day before', () => {
  assert.deepEqual(L.periodBefore('2026-11-11', '2026-11-20'), { from: '2026-11-01', to: '2026-11-10' });
  assert.deepEqual(L.periodBefore('2026-03-01', '2026-03-01'), { from: '2026-02-28', to: '2026-02-28' });
});

const PEOPLE = [
  P(['2026-01-01', 40, ['w'], 'meta'], ['2026-11-12', 60, ['w', 'g'], 'klaviyo']),               // 2nd order in range, 315 days later: a winback, glove new
  P(['2026-11-12', 80, ['w'], 'google']),                                                       // first in range, an ad click
  P(['2026-11-13', 0, ['w'], 'organic']),                                                       // $0 only: left out
  P(['2026-10-01', 50, ['g']], ['2026-10-20', 0, ['t']], ['2026-11-15', 70, ['g', 't'], 'direct']), // the $0 order is not the 2nd: 11-15 is
  P(['2026-08-01', 30, ['w']], ['2026-09-01', 30, ['g']], ['2026-11-18', 90, ['t'], 'email']),   // 3rd order in range, 78 days
  P(['2026-11-03', 25, ['g']]),                                                                  // before the range: the period before
];
const A = L.lifecycleOf(PEOPLE, { from: '2026-11-11', to: '2026-11-20', histTo: '2026-11-20', reliableFrom: '2025-12-01' });

ok('paying orders only: $0 orders are dropped before the order number is counted, and said', () => {
  assert.equal(A.paying_only, true);
  assert.equal(A.zero_orders, 2);
  assert.equal(A.zero_orders_in_window, 1);
  assert.equal(A.customers, 5);
});

ok('orders in the range by order number, each split by the click before it', () => {
  const s = A.window.stages;
  assert.deepEqual(s.first, { orders: 1, revenue: 80, ads: 1, email: 0, none: 0 });
  assert.deepEqual(s.second, { orders: 2, revenue: 130, ads: 0, email: 1, none: 1 });
  assert.deepEqual(s.third, { orders: 1, revenue: 90, ads: 0, email: 1, none: 0 });
  assert.equal(A.window.first_time.customers, 1);
  assert.equal(A.window.returning.customers, 3);
  assert.equal(A.window.returning.orders, 3);
  assert.equal(A.before.stages.first.orders, 1, 'the Nov 3 first order is in the period before');
});

ok('time between orders: days since the order before, click and no click medians', () => {
  const g = A.window.gaps;
  assert.equal(g.median_days, 78);                   // 315, 45, 78
  assert.equal(g.median_click, (315 + 78) / 2);
  assert.equal(g.median_none, 45);
  assert.equal(g.buckets.reduce((t, b) => t + b.orders, 0), 3);
  assert.equal(g.buckets.find(b => b.from === 31).orders, 1);
  assert.equal(g.buckets.find(b => b.from === 181).click, 1);
});

ok('winbacks: 90 or more days since the order before, with what was new in the order', () => {
  const w = A.window.winbacks;
  assert.equal(w.orders, 1); assert.equal(w.customers, 1); assert.equal(w.revenue, 60); assert.equal(w.email, 1);
  assert.deepEqual(w.products.map(p => p.id), ['g'], 'the wedge was in the first cart, so only the glove is new');
});

/* retention: 10 customers in Jan, 4 come back (day 0 split order, day 5, day 40, day 200) */
const R = Array.from({ length: 10 }, (_, i) => {
  const first = '2026-01-0' + (i % 9 + 1);
  if (i === 0) return P([first], [first]);                       // same day: not a come back
  if (i === 1) return P([first], ['2026-01-' + String(+first.slice(8) + 5).padStart(2, '0')]);
  if (i === 2) return P([first], ['2026-02-12']);
  if (i === 3) return P([first], ['2026-07-25']);
  return P([first]);
});
R.push(P(['2026-11-01']), P(['2025-11-15'], ['2025-11-20']));     // too new for most columns; and before reliableFrom (left out)
const RT = L.lifecycleOf(R, { from: '2026-11-01', to: '2026-11-30', histTo: '2026-11-30', reliableFrom: '2025-12-01' }).retention;

ok('come-back curve: a share of first-time buyers old enough, same day orders are not a come back', () => {
  assert.equal(RT.first_buyers, 11, 'the customer first seen before reliableFrom is left out');
  assert.equal(RT.curve.length, L.CURVE_WEEKS);
  const w1 = RT.curve[0];
  assert.equal(w1.customers, 11);
  assert.equal(w1.back, 1, 'only the day 5 order is back in week 1');
  const m1 = RT.marks.find(m => m.days === 30);
  assert.equal(m1.customers, 10, 'the Nov 1 buyer is not 30 days in');
  assert.equal(m1.back, 1);
  assert.equal(RT.marks.find(m => m.days === 180).back, 2);
  assert.equal(RT.marks.find(m => m.days === 365).customers, 0);
  assert.equal(RT.came_back, 3);
});

ok('month table: a share per month since, null until every customer of the month is that far in', () => {
  const jan = RT.months.find(m => m.month === '2026-01'), nov = RT.months.find(m => m.month === '2026-11');
  assert.equal(jan.customers, 10);
  assert.deepEqual(jan.cells.slice(0, 4), [0.1, 0.2, 0.2, 0.2]);
  assert.equal(jan.cells[4], null, '12 months: too new');
  assert.ok(nov.cells.every(v => v == null));
});

ok('the change: back within 90 days, the newest grown cohort against the one before', () => {
  assert.ok(RT.trend.now.from < RT.trend.now.to && RT.trend.before.to < RT.trend.now.from);
});

/* paths: carts carry earlier products; only what is new counts, gifts are out */
const PP = [
  P(['2026-01-02', 50, ['w']], ['2026-02-01', 50, ['w', 'p']], ['2026-03-01', 50, ['w', 'p', 'g']]),
  P(['2026-01-03', 50, ['w', 'gift']], ['2026-02-02', 50, ['p']], ['2026-03-02', 50, ['t']]),
  P(['2026-01-04', 50, ['w']], ['2026-02-03', 50, ['g']]),
  P(['2026-01-05', 50, ['g']]),
  P(['2026-01-06', 50, ['gift']], ['2026-02-04', 50, ['w']]),   // only a gift first: no path
];
const PA = L.lifecycleOf(PP, { from: '2026-03-01', to: '2026-03-31', histTo: '2026-03-31', reliableFrom: null, isGift: id => id === 'gift' }).paths;

ok('product paths: first, second and third steps, the next product, people and share of who started there', () => {
  assert.equal(PA.first_buyers, 4);
  assert.equal(PA.second_buyers, 3);
  assert.equal(PA.third_buyers, 2);
  assert.deepEqual(PA.steps[0], [{ id: 'w', people: 3 }, { id: 'g', people: 1 }]);
  assert.deepEqual(PA.steps[1], [{ id: 'p', people: 2 }, { id: 'g', people: 1 }]);
  const wp = PA.rows.find(r => r.step === 1 && r.from === 'w' && r.to === 'p');
  assert.deepEqual({ people: wp.people, starting: wp.starting }, { people: 2, starting: 3 });
  assert.ok(Math.abs(wp.share - 2 / 3) < 1e-9);
  assert.ok(!PA.rows.some(r => r.to === 'w' && r.from === 'w'), 'a product carried in the cart is never its own next');
  const ch = PA.chains.find(c => c.from === 'w').next.find(x => x.id === 'p');
  assert.equal(ch.third, 2);
  assert.deepEqual(ch.then.map(x => x.id).sort(), ['g', 't']);
});

ok('names: ids get titles, an id with no title reads as retired', () => {
  const named = L.nameLifecycle(L.lifecycleOf(PP, { from: '2026-03-01', to: '2026-03-31', histTo: '2026-03-31', isGift: id => id === 'gift' }), { w: 'Wedge', p: 'Putter', g: 'Glove' }, id => id === 'g');
  assert.equal(named.paths.names.w, 'Wedge');
  assert.equal(named.paths.names.t, 'Retired product (t)');
  assert.equal(named.paths.retired.g, true);
  assert.equal(named.paths.retired.t, true);
  assert.ok(!named.paths.retired.w);
  assert.equal(named.paths.steps[0][0].name, 'Wedge');
  assert.deepEqual(L.lifecycleIds(named).sort(), ['g', 'p', 't', 'w']);
});

ok('groups: fixed rules read top to bottom, money as the top fifth', () => {
  const asOf = '2026-11-30';
  const G = [
    P(['2026-09-01'], ['2026-10-01'], ['2026-11-20']),      // best
    P(['2026-10-01'], ['2026-11-10']),                      // came back
    P(['2026-11-25']),                                      // new
    P(['2026-10-15']),                                      // recent
    P(['2026-03-01', 900], ['2026-06-01', 900]),            // big spender slipping
    P(['2026-03-01', 20], ['2026-06-01', 20]),              // slipping away
    P(['2026-06-01']),                                      // gone quiet
    P(['2025-06-01']),                                      // gone a year
    P(['2026-12-05']),                                      // after the day: not a customer yet
  ];
  const g = L.groupsOn(G.map(c => ({ orders: c.orders.map(o => ({ ...o })) })), asOf);
  assert.deepEqual([...g.map.values()].map(x => x.group), ['best', 'back', 'new', 'recent', 'big_risk', 'risk', 'quiet', 'lost']);
  assert.equal(L.GROUPS.length, 8);
  assert.ok(L.GROUPS.every(x => x.name && x.rule && !/—/.test(x.rule)));
});

ok('groups: counts now and the period before, money and sales, and who moved where', () => {
  const G = [P(['2026-10-25'], ['2026-11-25']), P(['2026-11-26']), P(['2026-06-01'])];
  const gr = L.lifecycleOf(G, { from: '2026-11-21', to: '2026-11-30', histTo: '2026-11-30' }).groups;
  const at = id => gr.groups.find(x => x.id === id);
  assert.equal(gr.as_of, '2026-11-30'); assert.equal(gr.before_as_of, '2026-11-20');
  assert.equal(at('back').now.people, 1); assert.equal(at('new').before.people, 1);
  assert.equal(at('new').now.people, 1);
  assert.equal(at('back').now.sales, 50); assert.equal(at('back').now.spend, 100);
  assert.deepEqual(gr.moves.find(m => m.from === 'new' && m.to === 'back'), { from: 'new', to: 'back', people: 1 });
  assert.deepEqual(gr.moves.find(m => m.from === 'none'), { from: 'none', to: 'new', people: 1 });
  assert.ok(gr.moves.some(m => m.from === 'quiet' && m.to === 'quiet'));
});

ok('an empty brand answers with zeros and empty lists, never a throw', () => {
  const E = L.lifecycleOf([], { from: '2026-11-01', to: '2026-11-30', histTo: '2026-11-30' });
  assert.equal(E.customers, 0); assert.equal(E.retention.first_buyers, 0); assert.equal(E.paths.rows.length, 0);
  assert.equal(E.retention.curve[0].rate, null);
});

ok('same-day orders are one order everywhere: not a second order, not a come back, products joined, the click kept', () => {
  const S = L.lifecycleOf([P(['2026-11-12', 30, ['w'], 'organic'], ['2026-11-12', 20, ['g'], 'meta'], ['2026-11-15', 10, ['t'], 'organic'])],
    { from: '2026-11-11', to: '2026-11-20', histTo: '2026-11-20' });
  assert.equal(S.window.stages.first.orders, 1); assert.equal(S.window.stages.first.revenue, 50); assert.equal(S.window.stages.first.ads, 1, 'the click of any part');
  assert.equal(S.window.stages.second.orders, 1, 'Nov 15 is the second order');
  assert.equal(S.window.gaps.buckets[0].orders, 1); assert.equal(S.window.gaps.median_days, 3);
  assert.deepEqual(S.paths.steps[0].map(x => x.id).sort(), ['g', 'w']); assert.deepEqual(S.paths.steps[1].map(x => x.id), ['t']);
});

ok('winback means more than 90 days, the same line as the buckets (61 to 90, then 91 and up)', () => {
  const W = L.lifecycleOf([P(['2026-08-13'], ['2026-11-11']), P(['2026-08-12'], ['2026-11-11'])], { from: '2026-11-11', to: '2026-11-20', histTo: '2026-11-20' });
  assert.equal(W.window.winbacks.orders, 1, '90 days is not a winback, 91 is');
  const b = W.window.gaps.buckets;
  assert.equal(b[2].orders, 1); assert.equal(b[3].orders, 1);
  assert.equal(b.slice(3).reduce((t, x) => t + x.orders, 0), W.window.winbacks.orders, 'winbacks are the last three buckets');
});

ok('the come-back curve never falls, newer buyers count for the weeks they lived through', () => {
  const ppl = [];
  for (let i = 0; i < 200; i++) {
    const first = new Date(Date.parse('2025-06-01T12:00:00Z') + i * 2 * 86400e3).toISOString().slice(0, 10);
    const back = i % 3 === 0 ? new Date(Date.parse(first + 'T12:00:00Z') + (10 + (i % 50)) * 86400e3).toISOString().slice(0, 10) : null;
    ppl.push(back && back <= '2026-06-01' ? P([first], [back]) : P([first]));
  }
  const R = L.lifecycleOf(ppl, { from: '2026-05-01', to: '2026-06-01', histTo: '2026-06-01' }).retention;
  const rates = R.curve.map(p => p.rate).filter(v => v != null);
  for (let i = 1; i < rates.length; i++) assert.ok(rates[i] >= rates[i - 1] - 1e-12, 'week ' + (i + 1) + ' fell');
  assert.ok(rates[rates.length - 1] > 0.2 && rates[rates.length - 1] < 0.45);
});

ok('paths: the columns, the table and the chains come from one cut (top 8 first, top 6 next each)', () => {
  const ppl = [];
  for (let a = 0; a < 3; a++) for (let b = 0; b < 9; b++) for (let k = 0; k < 3; k++) ppl.push(P(['2026-01-01', 50, ['a' + a]], ['2026-02-01', 50, ['a' + a, 'b' + b]], ['2026-03-01', 50, ['a' + a, 'b' + b, 'c']]));
  const Pp = L.lifecycleOf(ppl, { from: '2026-03-01', to: '2026-03-31', histTo: '2026-06-01' }).paths;
  for (const a of ['a0', 'a1', 'a2']) {
    const nexts = Pp.rows.filter(r => r.step === 1 && r.from === a).map(r => r.to);
    assert.equal(nexts.length, L.PATH_NEXT);
    assert.deepEqual(Pp.chains.find(c => c.from === a).next.map(x => x.id), nexts, 'the chain for ' + a + ' lists the same next products');
    assert.ok(Pp.chains.find(c => c.from === a).next.every(x => x.third === 3 && x.then[0].id === 'c'));
  }
});

ok('a month of 200,000 first-time buyers does not overflow the stack', () => {
  const big = Array.from({ length: 200000 }, (_, i) => ({ orders: [{ date: '2026-01-' + String(1 + (i % 28)).padStart(2, '0'), total: 10, products: [], source: '' }] }));
  const R = L.lifecycleOf(big, { from: '2026-01-01', to: '2026-01-31', histTo: '2026-06-01' }).retention;
  assert.equal(R.months[0].customers, 200000);
});

console.log(`\n${n} passed`);
