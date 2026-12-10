/* Offline checks for src/offers.js and src/offerscore.js: Store > Offers and Store > Bought together (Hiro game plan
 * step 6, 2026-12-10). Triple Whale's warehouse and D1 are faked; nothing leaves the machine.
 *   node test-offers.mjs      (from account-health/worker)
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as C from './src/offerscore.js';
import { rangeOf, spansOf, slicesOf, ORDERS_SQL, togetherSql, storeOffers, storeTogether, handleStoreOffers } from './src/offers.js';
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

await ok('every SQL passes the read only gate (one SELECT, no writes)', () => {
  assert.ok(gateTwSql(ORDERS_SQL).sql);
  for (const by of ['product', 'type']) for (const [k, q] of Object.entries(togetherSql(by, '2026-12-03'))) assert.ok(gateTwSql(q).sql, by + ' ' + k);
  assert.throws(() => togetherSql('product', "x'; DROP"), /bad date/);
  assert.match(ORDERS_SQL, /order_revenue > 0/, 'paying orders only');
});

/* rows the way the warehouse answers: id, d, n, r, g, x, c, s */
const row = (id, d, g, x, c = '', s = 'web', n = 1, r) => ({ id: String(id), d, n, r: r == null ? g - x : r, g, x, c, s });
const ROWS = [
  row(1, '2026-12-05', 100, 0), row(2, '2026-12-05', 100, 20, 'EARLY20'), row(3, '2026-12-06', 200, 100, 'BOGO'), row(4, '2026-12-06', 100, 5, '', 'web', 0),
  row(5, '2026-12-06', 50, 50, 'SAMPLE-1', 'web', 1, 8), row(6, '2026-12-07', 80, 0, '', 'amazon'), row(7, '2026-12-07', 0, 0, '', 'web', 1, 0),
  row(11, '2026-12-06', 200, 100, 'BOGO'), row(12, '2026-12-08', 200, 100, 'BOGO'),
  row(8, '2026-11-28', 100, 0), row(9, '2026-11-28', 100, 10, 'EARLY20'), row(10, '2026-12-07', 120, 12, 'early20', ''),
];
const CLICKS = new Map([['1', 'meta'], ['2', 'klaviyo'], ['3', 'direct'], ['4', 'google'], ['8', 'meta'], ['10', 'attentive']]);

await ok('offersOf: paying online store orders, samples out, depth bands, the click split, codes', () => {
  const A = C.offersOf(ROWS, { from: '2026-12-03', to: '2026-12-09', trend: C.trendWindow('2026-12-09'), clicks: CLICKS });
  assert.equal(A.have, true); assert.equal(A.scope, 'web');
  const N = A.now.all;
  assert.equal(N.orders, 7, 'orders 1, 2, 3, 4, 10, 11, 12: $0, Amazon and the creator sample are out');
  assert.equal(A.samples.orders, 1, 'SAMPLE-1, used once with all of it off');
  assert.equal(N.disc_orders, 6);
  assert.equal(N.depths.full.orders, 1); assert.equal(N.depths.lt10.orders, 1); assert.equal(N.depths.d10.orders, 2); assert.equal(N.depths.d50.orders, 3);
  assert.equal(Object.values(N.depths).reduce((t, d) => t + d.orders, 0), N.orders, 'every order in one band');
  assert.equal(A.now.mkt.orders, 4, 'meta, klaviyo, google, attentive; direct is not a click');
  assert.deepEqual(A.click, { known: 5, total: 7 });
  const early = A.codes.find(c => c.code === 'EARLY20');
  assert.equal(early.orders, 2, 'codes match whatever their case');
  assert.ok(A.codes.some(c => c.code === C.AUTO && c.auto), 'order 4 had a discount with no code');
  assert.equal(A.was.all.orders, 2);
  assert.ok(A.trend.weeks.length === C.TREND_WEEKS);
});

await ok('offersOf: a store with no web orders counts every channel; a code used twice at half off stays a sale, three or more uses too', () => {
  const A = C.offersOf([row(1, '2026-12-05', 100, 0, '', 'pos'), row(2, '2026-12-05', 100, 60, 'BIG', 'pos'), row(3, '2026-12-06', 100, 60, 'BIG', 'pos'), row(4, '2026-12-06', 100, 60, 'BIG', 'pos')],
    { from: '2026-12-03', to: '2026-12-09', trend: C.trendWindow('2026-12-09'), clicks: new Map() });
  assert.equal(A.scope, 'all');
  assert.equal(A.now.all.orders, 4, 'BIG used 3 times is a real sale, not a sample');
  assert.equal(A.click.known, 0);
});

await ok('togetherFrom: combinations, pairs and items from the grouped answer, minimums kept', () => {
  const T = C.togetherFrom({ totals: [{ p: 'now', o: 100, s: 9000, m: 30, ms: 4000 }, { p: 'was', o: 90, s: 8000, m: 20, ms: 3000 }],
    items: [{ id: 'a', n: 'Wedge', o: 40 }, { id: 'b', n: 'Glove', o: 25 }, { id: 'c', n: 'Towel', o: 10 }],
    combos: [{ k: 'a|b', o: 12, s: 1800 }, { k: 'b|c', o: 4, s: 100 }, { k: 'a', o: 9, s: 1 }],
    pairs: [{ a: 'a', b: 'b', o: 12 }, { a: 'b', b: 'a', o: 12 }, { a: 'a', b: 'c', o: 2 }] }, { from: '2026-12-03', to: '2026-12-09' });
  assert.equal(T.combos.length, 1, 'under 5 orders, or one product, is not a combination');
  assert.deepEqual(T.combos[0].names, ['Wedge', 'Glove']);
  assert.equal(T.combos[0].aov, 150);
  assert.equal(T.pairs.a.length, 1, 'a pair needs 3 orders');
  assert.equal(T.pairs.a[0].share, 12 / 40);
  assert.equal(T.items.find(i => i.id === 'c').pairs, 0);
});

await ok('groupTogether (the sample world) agrees with the SQL rules: each product once, gifts and small items out', () => {
  const it = (id, price = 50, extra = {}) => ({ id, name: id, type: 'T' + id, price, ...extra });
  const orders = [];
  for (let i = 0; i < 6; i++) orders.push({ d: '2026-12-05', r: 100, items: [it('a'), it('b'), it('a'), it('gift', 50, { gift: true }), it('pin', 2)] });
  orders.push({ d: '2026-12-05', r: 0, items: [it('a'), it('b')] });
  const g = C.groupTogether(orders, { from: '2026-12-03', to: '2026-12-09' });
  const T = C.togetherFrom(g, { from: '2026-12-03', to: '2026-12-09' });
  assert.equal(T.now.orders, 6); assert.equal(T.now.multi, 6);
  assert.deepEqual(T.combos.map(c => c.key), ['a|b']);
});

/* the route, with a fake D1 and a fake warehouse */
const BRANDS = { brand_x: { act_id: 'brand_x', name: 'X', tw_shop: 'x.myshopify.com', tz: 'America/Chicago' }, brand_none: { act_id: 'brand_none', name: 'None', tw_shop: null, tz: null } };
const fakeDb = { prepare(sql) { let a = []; return { bind(...x) { a = x; return this; }, async first() { return /brand_accounts/.test(sql) ? BRANDS[a[0]] || null : null; },
  async all() { return /tw_orders/.test(sql) ? { results: [...CLICKS].map(([order_id, source]) => ({ order_id: '#' + order_id, source })) } : { results: [] }; } }; } };
const seen = [];
const twSql = async (shop, sql, from, to) => { seen.push({ shop, from, to, sql }); assert.ok(gateTwSql(sql).sql); if (/FROM orders_table\s+WHERE/.test(sql) && /AS c,/.test(sql)) return { rows: ROWS.filter(r => r.d >= from && r.d <= to) }; return { rows: [] }; };
const deps = (over = {}) => ({ db: fakeDb, hasKey: true, today: () => '2026-12-10', twSql, ...over });

await ok('storeOffers: reads in slices, joins the clicks by order number, says why when it cannot', async () => {
  const A = await storeOffers(deps(), 'brand_x', '2026-12-03', '2026-12-09');
  assert.equal(A.have, true);
  assert.equal(A.now.all.orders, 7);
  assert.equal(A.click.known, 5, '#1 in tw_orders matches 1 from the warehouse');
  assert.ok(seen.length >= 6 && seen.every(s => s.shop === 'x.myshopify.com'));
  assert.equal((await storeOffers(deps(), 'brand_none', '2026-12-03', '2026-12-09')).reason, 'no_tw');
  assert.equal((await storeOffers(deps({ hasKey: false }), 'brand_x', '2026-12-03', '2026-12-09')).reason, 'no_key');
  assert.equal((await storeOffers(deps({ twSql: async () => ({ error: 'boom' }) }), 'brand_x', '2026-12-03', '2026-12-09')).reason, 'tw_error');
  assert.equal((await storeOffers(deps(), 'brand_x', 'x', '2026-12-09')).reason, 'bad_range');
});

await ok('storeTogether: four reads, the period before in the totals, a failed read is a note', async () => {
  seen.length = 0;
  const T = await storeTogether(deps(), 'brand_x', '2026-12-03', '2026-12-09', 'type');
  assert.equal(T.have, true); assert.equal(T.by, 'type');
  assert.equal(seen.length, 4);
  assert.ok(seen.some(s => s.from === '2026-11-26'), 'the totals read the period before');
  assert.equal((await storeTogether(deps({ twSql: async () => ({ error: 'x' }) }), 'brand_x', '2026-12-03', '2026-12-09')).reason, 'tw_error');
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
