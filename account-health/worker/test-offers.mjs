/* Offline checks for src/offers.js and src/offerscore.js: Store > Offers and Store > Bought together (Hiro game plan
 * step 6, 2026-12-10). Triple Whale's warehouse and D1 are faked; nothing leaves the machine.
 *   node test-offers.mjs      (from account-health/worker)
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as C from './src/offerscore.js';
import { rangeOf, spansOf, slicesOf, readSlices, ORDERS_SQL, ORDERS_COUNT_SQL, LINES_SQL, LINES_COUNT_SQL, ALL_SQL, storeOffers, storeTogether, handleStoreOffers } from './src/offers.js';
import { gateTwSql } from './src/stratdata.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..');
let pass = 0, fail = 0;
async function ok(name, fn) { try { await fn(); pass++; console.log('ok   ' + name); } catch (e) { fail++; console.log('FAIL ' + name + '\n     ' + (e && e.stack || e)); } }

await ok('the core is the same file in the worker and the page (offerscore.js = pages/store/offers/core.js)', () => {
  assert.equal(fs.readFileSync(path.join(here, 'src', 'offerscore.js'), 'utf8'), fs.readFileSync(path.join(root, 'profit', 'v6', 'pages', 'store', 'offers', 'core.js'), 'utf8'));
});

await ok('dates: the period before, the trend window, a safe range', () => {
  assert.deepEqual(C.periodBefore('2026-12-03', '2026-12-09'), { from: '2026-11-26', to: '2026-12-02' });
  const t = C.trendWindow('2026-12-09');
  assert.equal(t.to, '2026-12-09');
  assert.equal(C.daysBetween(t.from, t.to) + 1, C.TREND_WEEKS * 7);
  assert.deepEqual(rangeOf('2026-12-01', '2026-12-31', '2026-12-10'), { from: '2026-12-01', to: '2026-12-09', cut: false }, 'never past yesterday');
  const long = rangeOf('2024-01-01', '2026-12-09', '2026-12-10');
  assert.equal(long.cut, true);
  assert.equal(C.daysBetween(long.from, long.to) + 1, C.MAX_DAYS);
  assert.ok(rangeOf('2026-12-1', '2026-12-09', '2026-12-10').error, 'a bad date is refused');
  assert.ok(rangeOf("2026-12-01' OR 1=1", '2026-12-09', '2026-12-10').error, 'nothing but a date reaches the SQL');
});

await ok('spans and slices: the range, its period before and the trend, read in 14 day pieces with no gap or overlap', () => {
  const t = C.trendWindow('2026-12-09');
  const near = spansOf('2026-12-03', '2026-12-09', t);
  assert.equal(near.length, 1, 'a recent range sits inside the trend');
  assert.deepEqual(near[0], t);
  const far = spansOf('2025-06-01', '2025-06-30', t);
  assert.equal(far.length, 2);
  const sl = slicesOf(near);
  assert.ok(sl.every(s => C.daysBetween(s.from, s.to) < 14));
  for (let i = 1; i < sl.length; i++) assert.equal(sl[i].from, C.addDays(sl[i - 1].to, 1));
  assert.equal(sl[0].from, t.from); assert.equal(sl[sl.length - 1].to, t.to);
});

await ok('SQL safety: one read only SELECT each, only proven constructs, nothing unproven', () => {
  for (const q of ALL_SQL) {
    assert.ok(gateTwSql(q).sql, q.slice(0, 40));
    assert.match(q, /event_date BETWEEN @startDate AND @endDate/);
    assert.match(q, /cancelled_at IS NULL/);
    assert.doesNotMatch(q, /tupleElement|->|arrayMap|arrayFilter|arraySort|arrayDistinct|groupUniqArray|toDate\(|if\(/, 'no lambdas, no tupleElement, no if(toDate)');
    const joins = (q.match(/ARRAY JOIN/g) || []).length;
    assert.ok(joins <= 1, 'at most one ARRAY JOIN');
  }
  assert.match(ORDERS_SQL, /gross_product_sales AS g, discount_amount_for_product AS x/, 'sales = product sales after discounts, as the Amazon read');
  assert.match(LINES_SQL, /toString\(p\.is_gift_card\)/, 'gift card read as text and judged in JS');
  assert.match(LINES_SQL, /toString\(p\.product_name_price\)/);
  assert.doesNotMatch(ORDERS_SQL + LINES_SQL, /order_revenue/, 'never order revenue (it holds shipping and tax)');
});

await ok('depth bands at their edges', () => {
  const band = (g, x) => C.bandOf(C.depthOf(g, x));
  assert.equal(band(100, 0), 'full'); assert.equal(band(100, 0.2), 'full', 'a fifth of a point rounds to nothing');
  assert.equal(band(100, 0.3), 'lt10'); assert.equal(band(100, 9.7), 'lt10'); assert.equal(band(99.99, 9.99), 'd10');
  assert.equal(band(34.95, 3.49), 'd10'); assert.equal(band(49.99, 14.99), 'd30', '29.99% reads as 30%'); assert.equal(band(59.99, 29.99), 'd50', '49.99% reads as 50%');
  assert.equal(band(100, 29.7), 'd10'); assert.equal(band(100, 49.7), 'd30'); assert.equal(band(100, 100), 'd50');
});

/* rows the way the warehouse answers: id, d, n, g, x, c, s (values as text, as toString sends them) */
const row = (id, d, g, x, c = '', s = 'web', n = '1') => ({ id: String(id), d, n, g: String(g), x: String(x), c, s });
const ROWS = [
  row(1, '2026-12-05', 100, 0), row(2, '2026-12-05', 100, 20, 'EARLY20'), row(3, '2026-12-06', 200, 100, 'BOGO'), row(4, '2026-12-06', 100, 5, '', 'web', 'false'),
  row(5, '2026-12-06', 50, 50, 'SAMPLE-1'), row(6, '2026-12-07', 80, 0, '', 'amazon'), row(7, '2026-12-07', 0, 0, ''),
  row(11, '2026-12-06', 200, 100, 'BOGO'), row(12, '2026-12-08', 200, 100, 'BOGO'), row(13, '2026-12-08', 60, 6, 'ONEOFF-9'),
  row(8, '2026-11-28', 100, 0), row(9, '2026-11-28', 100, 10, 'EARLY20'), row(10, '2026-12-07', 120, 12, 'early20', ''), row(10, '2026-12-07', 120, 12, 'early20', ''),
];
const CLICKS = new Map([['1', 'meta'], ['2', 'klaviyo'], ['3', 'direct'], ['4', 'google'], ['8', 'meta'], ['10', 'attentive']]);

await ok('offersOf: product sales after discounts, free orders out, depth bands, the click split, codes', () => {
  const A = C.offersOf(ROWS, { from: '2026-12-03', to: '2026-12-09', trend: C.trendWindow('2026-12-09'), clicks: CLICKS });
  assert.equal(A.have, true); assert.equal(A.scope, 'web');
  const N = A.now.all;
  assert.equal(N.orders, 8, 'orders 1, 2, 3, 4, 10, 11, 12, 13: $0, Amazon, the free sample and a repeated row are out');
  assert.equal(N.sales, 100 + 80 + 100 + 95 + 108 + 100 + 100 + 54, 'sales are product sales after discounts');
  assert.equal(A.samples.orders, 1, 'SAMPLE-1, all of it off, is said, not counted');
  assert.equal(N.depths.full.orders, 1); assert.equal(N.depths.lt10.orders, 1); assert.equal(N.depths.d10.orders, 3); assert.equal(N.depths.d50.orders, 3);
  assert.equal(Object.values(N.depths).reduce((t, d) => t + d.orders, 0), N.orders, 'every order in one band');
  assert.equal(N.new_orders, 7, "'false' is not new");
  assert.equal(A.now.mkt.orders, 4, 'meta, klaviyo, google, attentive; direct is not a click');
  assert.deepEqual(A.click, { known: 5, total: 8 });
  assert.equal(A.codes.find(c => c.code === 'EARLY20').orders, 2, 'codes match whatever their case');
  assert.ok(A.codes.some(c => c.code === C.AUTO && c.auto), 'order 4 had a discount with no code');
  const one = A.codes.find(c => c.code === C.SINGLE);
  assert.ok(one && one.count === 1 && one.orders === 1, 'ONEOFF-9 is in Single use codes');
  assert.deepEqual(A.codes.find(c => c.code === 'EARLY20').seen, { first: '2026-11-28', last: '2026-12-07', days: 3 }, 'seen across the whole read');
  assert.equal(A.was.all.orders, 2);
  assert.equal(A.trend.weeks.length, C.TREND_WEEKS);
});

await ok('offersOf: a store with no web orders counts every channel', () => {
  const A = C.offersOf([row(1, '2026-12-05', 100, 0, '', 'pos'), row(2, '2026-12-05', 100, 60, 'BIG', 'pos')], { from: '2026-12-03', to: '2026-12-09', clicks: new Map() });
  assert.equal(A.scope, 'all'); assert.equal(A.now.all.orders, 2); assert.equal(A.click.known, 0);
});

await ok('Bought together: orders joined to lines; variants, gift cards, small items and lines with no product left out', () => {
  const orders = [], lines = [];
  for (let i = 1; i <= 6; i++) {
    orders.push({ id: 'gid://shopify/Order/' + i, d: '2026-12-05', g: '120', x: '0' });
    lines.push({ id: String(i), k: 'a', n: 'Wedge', t: 'Wedges', pr: '100', gc: 'false' }, { id: String(i), k: 'a', n: 'Wedge', t: 'Wedges', pr: '100', gc: '0' },
      { id: String(i), k: 'b', n: 'Glove', t: 'Gloves', pr: '20', gc: '0' }, { id: String(i), k: 'gc', n: 'Gift card', t: '', pr: '50', gc: 'true' },
      { id: String(i), k: 'pin', n: 'Pin', t: 'Gloves', pr: '2', gc: '0' }, { id: String(i), k: '', n: 'Custom', t: '', pr: '30', gc: '0' });
  }
  orders.push({ id: '99', d: '2026-12-05', g: '0', x: '0' });
  const O = C.ordersWithItems(orders, lines);
  assert.equal(O.length, 6, 'a gift card only order ($0 product sales) is out');
  const T = C.togetherFrom(C.groupTogether(O, { from: '2026-12-03', to: '2026-12-09' }), { from: '2026-12-03', to: '2026-12-09' });
  assert.equal(T.now.orders, 6); assert.equal(T.now.multi, 6);
  assert.deepEqual(T.combos.map(c => c.names), [['Glove', 'Wedge']], 'a tie reads by name');
  assert.equal(T.combos[0].aov, 120);
  const TT = C.togetherFrom(C.groupTogether(O, { from: '2026-12-03', to: '2026-12-09', by: 'type' }), { from: '2026-12-03', to: '2026-12-09', by: 'type' });
  assert.deepEqual(TT.combos[0].ids.slice().sort(), ['No type', 'Gloves', 'Wedges'].sort(), 'by type, a line with no product id still has a type (No type)');
  assert.ok(!TT.combos[0].key.includes('|'));
});

await ok('togetherFrom: combos shown most bought product first; minimums kept', () => {
  const T = C.togetherFrom({ totals: [{ p: 'now', o: 100, s: 9000, m: 30, ms: 4000 }],
    items: [{ id: 'a', n: 'Towel', o: 10 }, { id: 'b', n: 'Glove', o: 25 }],
    combos: [{ k: 'a' + C.SEP + 'b', o: 12, s: 1800 }, { k: 'a' + C.SEP + 'c', o: 4, s: 100 }],
    pairs: [{ a: 'a', b: 'b', o: 12 }, { a: 'b', b: 'a', o: 2 }] }, { from: '2026-12-03', to: '2026-12-09' });
  assert.deepEqual(T.combos.map(c => c.names), [['Glove', 'Towel']]);
  assert.equal(T.pairs.a[0].orders, 12);
  assert.equal(T.pairs.b, undefined, 'a pair needs 3 orders');
});

await ok('Bought together: add-on lines (protection, insurance, free and gift lines) are not products', () => {
  for (const n of ['Free Returns + Package Protection', 'Package Protection', 'Shipping Protection', 'Route Package Protection', 'Route', 'Order Insurance',
    'Extended Warranty', 'Carver 02 Head Cover (Gift)', 'Free Hat', 'FREE Polo', 'Free Gift'])
    assert.equal(C.isAddon({ name: n, price: 9.99 }), true, n);
  for (const n of ['Carver 02 Wedge', 'Freedom Polo', 'Route 66 Hat', 'Gift Box Set', 'Stryker Putter'])
    assert.equal(C.isAddon({ name: n, type: 'Wedges', price: 99 }), false, n);
  assert.equal(C.isAddon({ name: 'Peace of mind', type: 'Insurance', price: 6 }), true, 'by product type');
  assert.equal(C.isAddon({ name: 'Ball marker', price: 3 }), true, 'under $5');
  assert.equal(C.isAddon({ name: 'Gift card', price: 50, gift: true }), true, 'gift card');
  const orders = [], lines = [];
  for (let i = 1; i <= 6; i++) {
    orders.push({ id: String(i), d: '2026-12-05', g: '180', x: '0', s: 'web' });
    lines.push({ id: String(i), k: 'carver', n: 'Carver 02', pr: '170', gc: '0' }, { id: String(i), k: 'prot', n: 'Free Returns + Package Protection', pr: '9.95', gc: '0' });
  }
  const T = C.togetherFrom(C.groupTogether(C.ordersWithItems(orders, lines), { from: '2026-12-03', to: '2026-12-09' }), { from: '2026-12-03', to: '2026-12-09' });
  assert.equal(T.now.orders, 6); assert.equal(T.now.multi, 0, 'Carver 02 + protection is a one-product order');
  assert.deepEqual(T.combos, []); assert.deepEqual(T.items.map(i => i.name), ['Carver 02'], 'protection is not in the product list');
});

await ok('Bought together: Amazon orders count, their ASIN lines matched to the store product (SKU, name, title)', () => {
  const W = '2026-12-05', R = { from: '2026-12-03', to: '2026-12-09' };
  const orders = [], lines = [];
  const add = (id, s, ls) => { orders.push({ id, d: W, g: '200', x: '0', s }); for (const l of ls) lines.push({ id, gc: '0', ...l }); };
  for (let i = 1; i <= 6; i++) {
    add(String(100 + i), 'web', [{ k: 'carver', n: 'Carver 02', t: 'Wedges', pr: '170', sku: 'LG-CARVER-02' }, { k: 'glove', n: 'Range Glove', t: 'Gloves', pr: '30', sku: 'LG-GLOVE' }]);
    /* by SKU: Amazon's own title, the store's SKU */
    add(String(200 + i), 'amazon', [{ k: 'B0CARVER02', n: 'Lucky Golf Carver 02 Wedge, 56 Degree', pr: '170', sku: 'lg-carver-02' }, { k: 'B0GLOVE', n: 'Range Glove', pr: '30', sku: 'AMZ-GL-1' }]);
  }
  /* by title: no SKU, the store name sits inside the Amazon title */
  for (let i = 1; i <= 3; i++) add(String(300 + i), 'amazon', [{ k: 'B0CARVER02', n: 'Lucky Golf Carver 02 Wedge 60', pr: '170', sku: '' }]);
  /* nothing to match: its own product, marked Amazon */
  for (let i = 1; i <= 5; i++) add(String(400 + i), 'amazon', [{ k: 'B0HAT', n: 'Golf Rope Hat', pr: '34', sku: 'AMZ-HAT' }, { k: 'B0GLOVE', n: 'Range Glove', pr: '30', sku: '' }]);
  /* another channel stays out */
  for (let i = 1; i <= 4; i++) add(String(500 + i), 'tiktok_shop', [{ k: 'carver', n: 'Carver 02', pr: '170' }, { k: 'glove', n: 'Range Glove', pr: '30' }]);
  const T = C.togetherFrom(C.groupTogether(C.ordersWithItems(orders, lines), R), R);
  assert.equal(T.scope, 'web_amazon'); assert.equal(T.now.orders, 20, '6 web + 14 Amazon, TikTok Shop left out'); assert.equal(T.now.amazon, 14);
  assert.deepEqual(T.combos.map(c => [c.names, c.orders]), [[['Range Glove', 'Carver 02'], 12], [['Range Glove', 'Golf Rope Hat (Amazon)'], 5]]);
  assert.equal(T.items.find(i => i.id === 'carver').orders, 15, 'one club, one row, whichever channel sold it');
  assert.ok(T.items.some(i => i.id === 'amz:B0HAT'), 'an Amazon product with no match keeps its own row');
  assert.ok(!T.items.some(i => /^B0/.test(i.id)), 'no bare ASIN in the list');
  assert.deepEqual(T.amazon, { lines: 25, linked: 20, by_sku: 6, by_name: 11, by_title: 3, products: 1 });
  /* by type: a matched line takes the store's type */
  const Ty = C.togetherFrom(C.groupTogether(C.ordersWithItems(orders, lines), { ...R, by: 'type' }), { ...R, by: 'type' });
  assert.equal(Ty.items.find(i => i.id === 'Wedges').orders, 15);
  /* no web orders at all: every channel, as before, nothing matched */
  const all = C.togetherFrom(C.groupTogether(C.ordersWithItems(orders.filter(o => o.s !== 'web'), lines), R), R);
  assert.equal(all.scope, 'all', 'no web orders: every channel, and the answer says so'); assert.equal(all.amazon, null);
  /* no Amazon orders in the range: plain web, as before */
  const web = C.togetherFrom(C.groupTogether(C.ordersWithItems(orders.filter(o => o.s === 'web'), lines), R), R);
  assert.equal(web.scope, 'web'); assert.equal(web.now.amazon, 0);
});

await ok('linkAmazon: a name two store products share, or two equally long names inside a title, never guesses', () => {
  const o = (s, items) => ({ s, items: items.map(([id, name, sku]) => ({ id, name, sku: sku || '', price: 50 })) });
  const L = C.linkAmazon([
    o('web', [['p1', 'Tour Wedge'], ['p2', 'Tour Wedge'], ['p3', 'Alpha Wedge'], ['p4', 'Wedge Gamma'], ['p5', 'Cap', 'X1'], ['p6', 'Visor', 'X1'], ['p5', 'Cap', 'X1']]),
    o('amazon', [['B1', 'Tour Wedge'], ['B2', 'Alpha Wedge Gamma Set'], ['B3', 'Cap Visor', 'x1'], ['B4', 'Golf Cap Black']]),
  ]);
  const got = L.orders[1].items.map(i => i.id);
  assert.deepEqual(got, ['amz:B1', 'amz:B2', 'amz:B3', 'amz:B4'], 'shared name, tie inside a title, shared SKU, short name (Cap under 6 letters) all stay Amazon rows');
  assert.equal(L.amazon.linked, 0);
  assert.equal(C.nameKey('  Carver-02 Wédge  '), 'carver 02 wedge');
});

await ok('Amazon review fixes: no price, add-on words, accessories, unread orders, the period before, the type view', () => {
  const R = { from: '2026-12-03', to: '2026-12-09' }, B = '2026-11-28';
  const orders = [], lines = [];
  let n = 1000;
  const add = (d, s, ls) => { const id = String(++n); orders.push({ id, d, g: '200', x: '0', s }); for (const l of ls) lines.push({ id, gc: '0', ...l }); };
  for (let i = 0; i < 6; i++) add('2026-12-05', 'web', [{ k: 'liz', n: 'Links Lizard', t: 'Belts', pr: '60', sku: 'LZ-1' }, { k: 'bt', n: 'Buckle Tool', t: 'Parts', pr: '20', sku: 'BT-1' }]);
  /* no price on Amazon, a warranty in the title: still linked by SKU */
  for (let i = 0; i < 5; i++) add('2026-12-05', 'amazon', [{ k: 'B0LIZ', n: 'Links Lizard Golf Belt with 1 Year Warranty', pr: '0', sku: 'LZ-1' }, { k: 'B0BT', n: 'Buckle Tool', pr: '', sku: '' }]);
  /* an accessory named after the product is not the product */
  add('2026-12-05', 'amazon', [{ k: 'B0BUCK', n: 'Replacement Buckle for Links Lizard Belt', pr: '15', sku: '' }]);
  /* an Amazon order with nothing readable is left out, and said */
  add('2026-12-06', 'amazon', [{ k: 'B0W', n: 'Extended Warranty Plan', pr: '9', sku: '' }]);
  /* Amazon in the period before too, and a product there only */
  add(B, 'amazon', [{ k: 'B0OLD', n: 'Old Belt Clip', pr: '12', sku: '' }]);
  const T = C.togetherFrom(C.groupTogether(C.ordersWithItems(orders, lines), R), R);
  assert.equal(T.now.orders, 12); assert.equal(T.now.amazon, 6); assert.equal(T.now.amazon_unread, 1); assert.equal(T.was.amazon, 1);
  assert.deepEqual(T.combos.map(c => [c.names, c.orders]), [[['Buckle Tool', 'Links Lizard'], 11]]);
  assert.ok(T.items.some(i => i.id === 'amz:B0BUCK'), 'the buckle keeps its own row');
  assert.equal(T.amazon.products, 1, 'only the range: Old Belt Clip was bought in the period before');
  /* a SKU two products share (A, B, A) links to neither */
  const L = C.linkAmazon([{ s: 'web', items: [{ id: 'a', name: 'A1', sku: 'S', price: 50 }, { id: 'b', name: 'B1', sku: 'S', price: 50 }, { id: 'a', name: 'A1', sku: 'S', price: 50 }] },
    { s: 'amazon', items: [{ id: 'B0X', name: 'Something Else', sku: 's', price: 50 }] }]);
  assert.equal(L.orders[1].items[0].id, 'amz:B0X');
  /* Amazon only in the period before: still web_amazon, so the page says so */
  const was = C.groupTogether(C.ordersWithItems(orders.filter(o => o.s === 'web' || o.d === B), lines), R);
  assert.equal(was.scope, 'web_amazon');
  /* by type: an unmatched Amazon item with no type is "Amazon, no type", never the store's own untyped products */
  const Ty = C.togetherFrom(C.groupTogether(C.ordersWithItems(orders, lines), { ...R, by: 'type' }), { ...R, by: 'type' });
  assert.ok(Ty.items.some(i => i.id === C.AMAZON_NO_TYPE)); assert.equal(Ty.items.find(i => i.id === 'Belts').orders, 11);
});

/* the route, with a fake D1 and a fake warehouse */
const BRANDS = { brand_x: { act_id: 'brand_x', name: 'X', tw_shop: 'x.myshopify.com', tz: 'America/Chicago' }, brand_none: { act_id: 'brand_none', name: 'None', tw_shop: null, tz: null } };
let d1Window = null;
const fakeDb = { prepare(sql) { let a = []; return { bind(...x) { a = x; return this; }, async first() { return /brand_accounts/.test(sql) ? BRANDS[a[0]] || null : null; },
  async all() { if (/tw_orders/.test(sql)) { d1Window = a.slice(1); return { results: [...CLICKS].map(([order_id, source]) => ({ order_id: '#' + order_id, source })) }; } return { results: [] }; } }; } };
const seen = [];
const inSpan = (from, to) => r => r.d >= from && r.d <= to;
const countBy = (rows, uniqIds) => { const m = new Map(); for (const r of rows) (m.get(r.d) || m.set(r.d, new Set()).get(r.d)).add(uniqIds ? r.id : Math.random()); return [...m].map(([d, n]) => ({ d, n: n.size })); };
const LINES = [{ id: '1', d: '2026-12-05', k: 'a', n: 'A', t: 'T1', pr: '60', gc: '0' }, { id: '1', d: '2026-12-05', k: 'b', n: 'B', t: 'T2', pr: '40', gc: '0' }];
function fakeTw({ fail = () => false, cut = false } = {}) {
  return async (shop, sql, from, to) => {
    seen.push({ shop, from, to, sql }); assert.ok(gateTwSql(sql).sql);
    if (fail(sql, from)) return { error: 'Triple Whale said (HTTP 500): secret internals' };
    if (sql === ORDERS_COUNT_SQL) return { rows: countBy(ROWS.filter(inSpan(from, to)).filter(r => +r.g > 0), true) };
    if (sql === LINES_COUNT_SQL) return { rows: countBy(LINES.filter(inSpan(from, to)), false) };
    if (sql === ORDERS_SQL) { const r = ROWS.filter(inSpan(from, to)); return { rows: cut ? r.slice(0, 1) : r }; }
    if (sql === LINES_SQL) return { rows: LINES.filter(inSpan(from, to)) };
    return { rows: [] };
  };
}
const waits = [];
const deps = (over = {}) => ({ db: fakeDb, hasKey: true, today: () => '2026-12-10', twSql: fakeTw(), sleep: async ms => { waits.push(ms); }, ...over });

await ok('storeOffers: reads in slices, joins the clicks by order number with a day of slack, says why when it cannot', async () => {
  const A = await storeOffers(deps(), 'brand_x', '2026-12-03', '2026-12-09');
  assert.equal(A.have, true); assert.equal(A.partial, null);
  assert.equal(A.now.all.orders, 8);
  assert.equal(A.click.known, 5, '#1 in tw_orders matches 1 from the warehouse');
  assert.deepEqual(d1Window, [C.addDays(A.read.from, -1), C.addDays(A.read.to, 1)], 'tw_orders read a day wider each side');
  assert.ok(seen.every(s => s.shop === 'x.myshopify.com'));
  assert.equal((await storeOffers(deps(), 'brand_none', '2026-12-03', '2026-12-09')).reason, 'no_tw');
  assert.equal((await storeOffers(deps({ hasKey: false }), 'brand_x', '2026-12-03', '2026-12-09')).reason, 'no_key');
  const bad = await storeOffers(deps({ twSql: fakeTw({ fail: () => true }) }), 'brand_x', '2026-12-03', '2026-12-09');
  assert.equal(bad.reason, 'tw_error'); assert.doesNotMatch(JSON.stringify(bad), /secret|HTTP/, 'the warehouse words never reach the page');
  assert.equal((await storeOffers(deps(), 'brand_x', 'x', '2026-12-09')).reason, 'bad_range');
});

await ok('storeOffers: one failed slice and one cut short slice show what worked plus a plain note', async () => {
  const A = await storeOffers(deps({ twSql: fakeTw({ fail: (sql, from) => sql === ORDERS_SQL && from < '2026-10-01' }) }), 'brand_x', '2026-12-03', '2026-12-09');
  assert.equal(A.have, true); assert.ok(A.partial && A.partial.failed.length >= 1);
  assert.match(A.partial.note, /did not answer for 2026-09/); assert.doesNotMatch(JSON.stringify(A), /secret|HTTP 500/);
  const B = await storeOffers(deps({ twSql: fakeTw({ cut: true }) }), 'brand_x', '2026-12-03', '2026-12-09');
  assert.ok(B.partial && B.partial.truncated.length >= 1); assert.match(B.partial.note, /fewer orders than it holds/);
});

await ok('storeTogether: orders and lines for the range and the period before; a failed read is a note', async () => {
  seen.length = 0;
  const T = await storeTogether(deps(), 'brand_x', '2026-12-03', '2026-12-09', 'type');
  assert.equal(T.have, true); assert.equal(T.by, 'type');
  assert.ok(seen.some(s => s.sql === LINES_SQL) && seen.some(s => s.sql === ORDERS_SQL));
  assert.ok(seen.some(s => s.from === '2026-11-26'), 'the period before is read');
  assert.equal(T.now.multi, 1);
  const bad = await storeTogether(deps({ twSql: fakeTw({ fail: sql => sql === LINES_SQL }) }), 'brand_x', '2026-12-03', '2026-12-09');
  assert.equal(bad.reason, 'tw_error');
});

await ok('slices: closed slices are cached per brand, open ones never', async () => {
  const store = new Map();
  globalThis.caches = { default: { async match(req) { const v = store.get(req.url); return v ? new Response(v) : undefined; }, async put(req, res) { store.set(req.url, await res.text()); } } };
  try {
    const sl = slicesOf([{ from: '2026-11-01', to: '2026-12-09' }]);
    await readSlices(deps(), BRANDS.brand_x, { sql: ORDERS_SQL, countSql: ORDERS_COUNT_SQL, kind: 'orders', slices: sl, today: '2026-12-10' });
    const keys = [...store.keys()];
    assert.ok(keys.length >= 1 && keys.every(k => k.includes('/tw/brand_x/orders/')));
    assert.ok(!keys.some(k => k.includes('2026-12-09')), 'a slice with a recent day is not cached');
    seen.length = 0;
    await readSlices(deps(), BRANDS.brand_x, { sql: ORDERS_SQL, countSql: ORDERS_COUNT_SQL, kind: 'orders', slices: sl, today: '2026-12-10' });
    assert.equal(seen.filter(s => s.sql === ORDERS_SQL).length, sl.length - keys.length, 'cached slices are not read again');
  } finally { delete globalThis.caches; }
});

await ok('slices: two at a time; a failed slice is tried twice more (1s, 3s) before it counts as missing', async () => {
  let live = 0, most = 0, tries = new Map();
  const tw = fakeTw();
  const flaky = (failFor) => async (shop, sql, from, to) => {
    live++; most = Math.max(most, live); await new Promise(r => setTimeout(r, 2));
    try {
      if (sql === ORDERS_SQL) { const n = (tries.get(from) || 0) + 1; tries.set(from, n); if (n <= failFor(from)) return { error: 'busy' }; }
      return await tw(shop, sql, from, to);
    } finally { live--; }
  };
  const sl = slicesOf([{ from: '2026-09-01', to: '2026-12-09' }]);
  waits.length = 0;
  const A = await readSlices(deps({ twSql: flaky(f => (f === sl[1].from ? 2 : 0)) }), BRANDS.brand_x, { sql: ORDERS_SQL, countSql: ORDERS_COUNT_SQL, kind: 'orders', slices: sl, today: '2026-12-10' });
  assert.ok(most <= 2, 'never more than two reads at once, got ' + most);
  assert.deepEqual(A.failed, [], 'two failures then an answer is not missing'); assert.deepEqual(waits, [1000, 3000]);
  tries = new Map(); waits.length = 0;
  const B = await readSlices(deps({ twSql: flaky(f => (f === sl[1].from ? 9 : 0)) }), BRANDS.brand_x, { sql: ORDERS_SQL, countSql: ORDERS_COUNT_SQL, kind: 'orders', slices: sl, today: '2026-12-10' });
  assert.deepEqual(B.failed, [sl[1]]); assert.equal(tries.get(sl[1].from), 3, 'one read and two retries');
  tries = new Map(); waits.length = 0;
  let t = 0;
  const C2 = await readSlices(deps({ twSql: flaky(f => (f === sl[1].from ? 9 : 0)), now: () => (t += 70000) }), BRANDS.brand_x, { sql: ORDERS_SQL, countSql: ORDERS_COUNT_SQL, kind: 'orders', slices: sl, today: '2026-12-10' });
  assert.deepEqual(C2.failed, [sl[1]]); assert.equal(tries.get(sl[1].from), 1, 'no retry once the time budget is spent'); assert.deepEqual(waits, []);
});

await ok('slices: a reload reads only the slices that were missing', async () => {
  const store = new Map();
  globalThis.caches = { default: { async match(req) { const v = store.get(req.url); return v ? new Response(v) : undefined; }, async put(req, res) { store.set(req.url, await res.text()); } } };
  try {
    const sl = slicesOf([{ from: '2026-09-01', to: '2026-11-30' }]);
    const bad = sl[2].from;
    const one = await readSlices(deps({ twSql: fakeTw({ fail: (sql, from) => sql === ORDERS_SQL && from === bad }) }), BRANDS.brand_x, { sql: ORDERS_SQL, countSql: ORDERS_COUNT_SQL, kind: 'orders', slices: sl, today: '2026-12-10' });
    assert.deepEqual(one.failed.map(s => s.from), [bad]);
    seen.length = 0;
    const two = await readSlices(deps(), BRANDS.brand_x, { sql: ORDERS_SQL, countSql: ORDERS_COUNT_SQL, kind: 'orders', slices: sl, today: '2026-12-10' });
    assert.deepEqual(two.failed, []);
    assert.deepEqual(seen.filter(s => s.sql === ORDERS_SQL).map(s => s.from), [bad], 'only the missing slice is read again');
  } finally { delete globalThis.caches; }
});

await ok('partial: says whether the dates or the period before are missing days, so the page never compares against a short period', async () => {
  const A = await storeTogether(deps({ twSql: fakeTw({ fail: (sql, from) => sql === ORDERS_SQL && from === '2026-10-11' }) }), 'brand_x', '2026-11-10', '2026-12-09', 'product');
  assert.ok(A.partial); assert.equal(A.partial.before, true); assert.equal(A.partial.now, false);
  const O = await storeOffers(deps({ twSql: fakeTw({ fail: (sql, from) => sql === ORDERS_SQL && from < '2026-10-01' }) }), 'brand_x', '2026-12-03', '2026-12-09');
  assert.equal(O.partial.now, false); assert.equal(O.partial.before, false); assert.equal(O.partial.trend, true, 'only the 12 weeks are short');
});

await ok('handleStoreOffers: GET only, signed in, a brand required', async () => {
  const json = (b, s = 200) => ({ b, s });
  const call = (p, q, { method = 'GET', admin = true } = {}) => handleStoreOffers({ method }, new URL('https://x' + p + q), p, json, { isAdmin: async () => admin, deps: () => deps() });
  assert.equal(await handleStoreOffers({ method: 'GET' }, new URL('https://x/api/other'), '/api/other', json, { isAdmin: async () => true, deps }), null);
  assert.equal((await call('/api/store/offers', '?act=brand_x', { method: 'POST' })).s, 405);
  assert.equal((await call('/api/store/offers', '?act=brand_x', { admin: false })).s, 401);
  assert.equal((await call('/api/store/offers', '?act=all')).s, 400);
  const r = await call('/api/store/together', '?act=brand_x&from=2026-12-03&to=2026-12-09&by=product');
  assert.equal(r.s, 200); assert.equal(r.b.have, true);
});

await ok('clients may read both routes; the two brandguard copies match; the routes are wired and listed', () => {
  const a = fs.readFileSync(path.join(here, 'src', 'brandguard.js'), 'utf8'), b = fs.readFileSync(path.join(root, 'profit', 'worker', 'src', 'brandguard.js'), 'utf8');
  const rules = s => s.slice(s.indexOf('export const CLIENT_RULES'), s.indexOf('\n];', s.indexOf('export const CLIENT_RULES')));
  assert.equal(rules(a), rules(b));
  for (const p of ['/api/store/offers', '/api/store/together']) {
    assert.ok(rules(a).includes(`R('GET', '${p}')`), p + ' is client readable');
    assert.ok(fs.readFileSync(path.join(here, 'src', 'routes.js'), 'utf8').includes(p), p + ' is in routes.js');
  }
  assert.match(fs.readFileSync(path.join(here, 'src', 'worker.js'), 'utf8'), /handleStoreOffers/);
});

console.log(`\ntest-offers: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
