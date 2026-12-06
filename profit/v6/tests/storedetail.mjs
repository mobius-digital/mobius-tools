// node tests/storedetail.mjs (from profit/v6). Numbers audit NUM-6, NUM-7, NUM-8, NUM-10 (2026-12-01):
// the sample Google ROAS ties to its own tiles on a moved window; the money walk is the online store's own when store
// sales are; refunds say their date basis; the products table says what it counts and marks free gifts and add-ons.
import assert from 'node:assert/strict';
import { fixture, samplePlan, applySamplePlan } from '../data.js';
import * as M from '../metrics.js';

let n = 0; const ok = async (name, fn) => { await fn(); n++; console.log('PASS ', name); };
const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.011, `${msg}: ${a} vs ${b}`);

await ok('sample Google, Nov 24 to 30: the pass-through read adds up to the Google read\'s days, and ROAS is sales over that spend', async () => {
  const client = await fixture('client');
  const plan = samplePlan({ from: '2026-11-24', to: '2026-11-30', week: client.rows, liveSales: null, today: '2026-12-01' });
  const g = applySamplePlan(await fixture('google-ads'), plan, 'google-ads');
  const p = applySamplePlan(await fixture('hub-paid-google'), plan, 'hub-paid-google');
  const tile = g.days.reduce((t, d) => t + d.spend, 0), cur = p.brands[0].cur;
  close(cur.spend, tile, 'Google spend in the ROAS read = the Google spend tile');
  close(cur.roas, cur.revenue / cur.spend, 'ROAS = credited sales / spend');
  close(cur.revenue, p.brands[0].series.reduce((t, d) => t + d.revenue, 0), 'credited sales = its days');
});

await ok('the walk uses the online store\'s own gross, discounts and refunds when store sales are the online store', () => {
  const sc = { gross: 312253.95, discounts: 257431.30, returns: 141.46, web: { gross: 60000, discounts: 17000, returns: 100, shipping: 900 } };
  assert.equal(M.walkCurFor(sc, 'web'), sc.web);
  assert.equal(M.walkCurFor(sc, 'all'), sc, 'every channel when store sales are every channel');
  assert.equal(M.walkCurFor({ gross: 1 }, 'web').gross, 1, 'no web block: as before');
  assert.match(M.REFUNDS_DEF, /order.s day/); assert.match(M.REFUNDS_DEF, /Cancelled orders are left out/);
});

await ok('the compare is on the same scope: online store now against online store before, or no compare at all', () => {
  const cur = { gross: 132292, discounts: 105044, web: { gross: 45549, discounts: 22883 } };
  const sc = M.walkCurFor(cur, 'web');
  assert.equal(M.walkPrevFor(cur, { gross: 90000, discounts: 70000 }, sc), null, 'every channel before: no compare (Grunk 79% against 50% read as a false drop)');
  const before = { gross: 80000, discounts: 60000, web: { gross: 30000, discounts: 12000 } };
  assert.equal(M.walkPrevFor(cur, before, sc), before.web);
  assert.equal(M.walkPrevFor(cur, before, M.walkCurFor(cur, 'all')), before, 'every channel now: every channel before, as before');
});

await ok('under Refunds: "2 cancelled orders ($289) not counted" on the walk scope; nothing when there are none', () => {
  /* Lucky Nov 25 to Dec 1: refunds $0 (every refunded order was cancelled) while Triple Whale shows $790 */
  assert.equal(M.cancelledLine({ orders: 2, sales: 289.36 }), '2 cancelled orders ($289) not counted');
  assert.equal(M.cancelledLine({ orders: 1, sales: 75 }), '1 cancelled order ($75) not counted');
  assert.equal(M.cancelledLine({ orders: 0, sales: 0 }), null);
  assert.equal(M.cancelledLine(null), null, 'not known (a ShopifyQL day in the window): no line');
  const cur = { gross: 1000, cancelled: { orders: 5, sales: 900 }, web: { gross: 600, cancelled: { orders: 2, sales: 289.36 } } };
  assert.equal(M.cancelledLine(M.walkCurFor(cur, 'web').cancelled), '2 cancelled orders ($289) not counted', 'online store only: the online store count');
  assert.equal(M.cancelledLine(M.walkCurFor(cur, 'all').cancelled), '5 cancelled orders ($900) not counted');
});

await ok('products: the note says what is counted and how many rows; a gift or add-on is marked', () => {
  const answer = { brands: [{ act_id: 'b1', cur: { orders: 2008 }, product_orders: 1229, product_rows_max: 12,
    products: [{ id: 1, title: 'Hole Out Divot Tool', gift: true, orders: 501, revenue: 10 }, { id: 2, title: 'Smoke Show', orders: 281, revenue: 900 }] }] };
  const r = M.productRowsFrom(answer, { brand: { id: 'b1' }, win: { from: '2026-11-01', to: '2026-11-30' } });
  assert.match(r.note, /1,229 orders/); assert.match(r.note, /of 2,008 store orders/); assert.match(r.note, /top 12/);
  const gift = r.rows.find(x => x.id === '1');
  assert.equal(gift.gift, true); assert.match(gift.title, /free gift or add-on/);
  assert.equal(r.rows.find(x => x.id === '2').gift, false);
});

console.log(`\n${n} passed`);
