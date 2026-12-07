/* Offline checks for Shopify daily store totals (src/shopsync.js, 2026-11-26): money per day from ShopifyQL with
 * sales = total sales minus tax, paid orders only ($0 sample orders counted apart), new vs returning, the store's own
 * day boundary, the 60-day read_orders window, a page cap that never writes a half-counted day, the hourly tick, and the
 * orders-only money when ShopifyQL is refused (read_reports + protected customer data Level 2).
 *   node test-shopsync.mjs   (from profit/worker) */
import assert from 'node:assert/strict';
import { syncShopDaily, shopDailyTick, moneyRows, classifyOrder, ordersStart, dayIn, salesQuery, ensureShopDaily,
  orderMoney, ordersQuery, ordersQueryCost, ACCESS_REPORTS, ACCESS_ORDERS, isAccessNote, shopMoneyKey, noteSyncError,
  PAGE_MONEY, PAGE_COUNTS, MAX_QUERY_COST, backfillShopOrders, backfillFloor, backfillEnd } from './src/shopsync.js';
import { dayComplete, overlayShopify, cancelledRoll } from './src/storesource.js';
import { makeDb } from './test-d1.mjs';

const SHOP = 'test-store.myshopify.com', ACT = 'brand_test';
const NOW = Date.parse('2026-11-20T18:00:00Z'), now = () => NOW;
const wait = async () => {};
let n = 0; const ok = async (name, fn) => { await fn(); n++; console.log('PASS ', name); };

const order = (createdAt, amount, o = {}) => ({ createdAt, test: false, cancelledAt: null, displayFinancialStatus: 'PAID',
  totalPriceSet: { shopMoney: { amount: String(amount) } }, customerJourneySummary: { customerOrderIndex: 1 }, ...o });

/** A fake Shopify GraphQL endpoint: shop info, one ShopifyQL answer, and the orders split into pages of `per`. */
function fakeShop({ sqlRows = [], orders = [], per = 250, tz = 'America/Chicago', parseErrors = null } = {}) {
  const calls = [];
  const F = async (url, init) => {
    assert.equal(url, `https://${SHOP}/admin/api/2026-07/graphql.json`);
    const { query, variables } = JSON.parse(init.body); calls.push({ query, variables });
    const reply = data => new Response(JSON.stringify({ data, extensions: { cost: { throttleStatus: { currentlyAvailable: 1800, restoreRate: 100 } } } }));
    if (query.includes('ianaTimezone')) return reply({ shop: { ianaTimezone: tz, currencyCode: 'USD' } });
    if (query.includes('shopifyqlQuery')) return reply({ shopifyqlQuery: parseErrors ? { tableData: null, parseErrors } : { tableData: { columns: [], rows: sqlRows }, parseErrors: [] } });
    if (query.includes('orders(')) {
      const start = variables.after ? Number(variables.after) : 0;
      const nodes = orders.slice(start, start + per), next = start + per;
      return reply({ orders: { nodes, pageInfo: { hasNextPage: next < orders.length, endCursor: String(next) } } });
    }
    throw new Error('unexpected query');
  };
  F.calls = calls; return F;
}
const put = (db, o = {}) => db.prepare(`INSERT INTO p_shopify (shop, act_id, access_token, scopes) VALUES (?,?,?,?)`)
  .run(o.shop || SHOP, 'act_id' in o ? o.act_id : ACT, o.access_token ?? 'tok', o.scopes ?? 'read_orders,read_reports');
const rows = db => db.prepare(`SELECT * FROM p_shop_daily ORDER BY day`).all();

await ok('ShopifyQL rows: sales is total sales minus tax, refunds are positive, bad days are dropped', async () => {
  const m = moneyRows([
    { day: '2026-11-19', orders: '4', gross_sales: '120', discounts: '-20', returns: '-15', net_sales: '85', shipping_charges: '10', taxes: '8', total_sales: '103' },
    { day: 'not a day', total_sales: '5' },
  ]);
  assert.equal(m.length, 1);
  assert.equal(m[0].sales, 95); assert.equal(m[0].refunds, 15); assert.equal(m[0].orders_all, 4);
  assert.match(salesQuery(90), /FROM sales SHOW .*total_sales.*GROUP BY day SINCE -90d UNTIL today/);
});

await ok('an order counts only when paid, above $0, not a test and not cancelled', async () => {
  assert.equal(classifyOrder(order('2026-11-19T12:00:00Z', 40)), 'paid');
  assert.equal(classifyOrder(order('2026-11-19T12:00:00Z', 0)), 'zero');
  assert.equal(classifyOrder(order('2026-11-19T12:00:00Z', 40, { test: true })), null);
  assert.equal(classifyOrder(order('2026-11-19T12:00:00Z', 40, { cancelledAt: '2026-11-19T13:00:00Z' })), null);
  assert.equal(classifyOrder(order('2026-11-19T12:00:00Z', 40, { displayFinancialStatus: 'PENDING' })), null);
  assert.equal(classifyOrder(order('2026-11-19T12:00:00Z', 40, { displayFinancialStatus: 'PARTIALLY_REFUNDED' })), 'paid');
});

await ok('days follow the store time zone, and the orders list stops at 60 days without read_all_orders', async () => {
  assert.equal(dayIn('2026-11-20T03:00:00Z', 'America/Chicago'), '2026-11-19');
  assert.equal(ordersStart('2026-11-20', 90, 'read_orders'), '2026-09-23');
  assert.equal(ordersStart('2026-11-20', 90, 'read_orders,read_all_orders'), '2026-08-23');
  assert.equal(ordersStart('2026-11-20', 3, 'read_orders'), '2026-11-18');
});

await ok('a sync writes money and paid orders per day, new vs returning, and marks the store synced', async () => {
  const { db, DB } = makeDb(); put(db);
  const F = fakeShop({
    sqlRows: [{ day: '2026-11-19', orders: '3', total_sales: '108', taxes: '8', returns: '0' }],
    orders: [
      order('2026-11-19T15:00:00Z', 54),
      order('2026-11-19T16:00:00Z', 54, { customerJourneySummary: { customerOrderIndex: 3 } }),
      order('2026-11-19T17:00:00Z', 0),                                  // creator sample: not an order
      order('2026-11-20T04:00:00Z', 20),                                 // 10pm Nov 19 in Chicago
    ],
  });
  const r = await syncShopDaily({ DB }, { shop: SHOP, act_id: ACT, scopes: 'read_orders' }, { token: 'tok', F, wait, now, days: 3 });
  assert.equal(r.money_days, 1); assert.equal(r.order_days, 3); assert.equal(r.resume_from, undefined);
  const d = rows(db), d19 = d.find(x => x.day === '2026-11-19');
  assert.equal(d19.sales, 100); assert.equal(d19.orders_all, 3);
  assert.equal(d19.orders, 3); assert.equal(d19.zero_orders, 1); assert.equal(d19.new_orders, 2); assert.equal(d19.returning_orders, 1);
  assert.equal(d19.paid_sales, 128); assert.equal(d19.orders_source, 'orders');
  assert.equal(d.find(x => x.day === '2026-11-20').orders, 0);           // a day with no orders is a real zero
  const s = db.prepare(`SELECT orders_sync_at, orders_days, orders_error FROM p_shopify WHERE shop = ?`).get(SHOP);
  assert.ok(s.orders_sync_at); assert.equal(s.orders_days, 3); assert.equal(s.orders_error, null);
});

await ok('a ShopifyQL parse error throws instead of writing nothing quietly', async () => {
  const { db, DB } = makeDb(); put(db);
  await assert.rejects(syncShopDaily({ DB }, { shop: SHOP, act_id: ACT }, { token: 'tok', F: fakeShop({ parseErrors: ['bad column'] }), wait, now }), /ShopifyQL: bad column/);
  assert.equal(rows(db).length, 0);
});

await ok('the page cap leaves the last, half-read day for the next call and says where to resume', async () => {
  const { db, DB } = makeDb(); put(db);
  const orders = [order('2026-11-18T15:00:00Z', 10), order('2026-11-19T15:00:00Z', 10), order('2026-11-19T16:00:00Z', 10), order('2026-11-20T15:00:00Z', 10)];
  const r = await syncShopDaily({ DB }, { shop: SHOP, act_id: ACT }, { token: 'tok', F: fakeShop({ orders, per: 2 }), wait, now, days: 3, maxPages: 1 });
  assert.equal(r.resume_from, '2026-11-19');
  assert.deepEqual(rows(db).map(x => [x.day, x.orders]), [['2026-11-18', 1]]);
  const r2 = await syncShopDaily({ DB }, { shop: SHOP, act_id: ACT }, { token: 'tok', F: fakeShop({ orders: orders.slice(1) }), wait, now, days: 3, from: r.resume_from });
  assert.equal(r2.resume_from, undefined);
  assert.deepEqual(rows(db).map(x => [x.day, x.orders]), [['2026-11-18', 1], ['2026-11-19', 2], ['2026-11-20', 1]]);
});

await ok('the hourly tick syncs matched stores only, skips fresh ones, and notes a lost connection', async () => {
  const { db, DB } = makeDb(); put(db); put(db, { shop: 'other.myshopify.com', act_id: null }); put(db, { shop: 'gone.myshopify.com', act_id: 'brand_gone' });
  const F = async (url, init) => fakeShop()(url.replace(/https:\/\/[^/]+/, `https://${SHOP}`), init);
  const out = await shopDailyTick({ DB }, { F, now, tokenFor: async shop => shop === SHOP ? 'tok' : null });
  assert.equal(out.stores.length, 2);
  assert.equal(out.stores.find(s => s.shop === 'gone.myshopify.com').error, 'not connected');
  assert.equal(db.prepare(`SELECT orders_error FROM p_shopify WHERE shop = 'gone.myshopify.com'`).get().orders_error.startsWith('not connected'), true);
  assert.equal(db.prepare(`SELECT orders_sync_at FROM p_shopify WHERE shop = 'other.myshopify.com'`).get().orders_sync_at, null);
  /* Both were tried this hour (one synced, one failed): neither runs again for 50 minutes. */
  const again = await shopDailyTick({ DB }, { F, now, tokenFor: async () => 'tok' });
  assert.equal(again.skipped, 'every store is fresh');
  assert.ok(db.prepare(`SELECT orders_try_at FROM p_shopify WHERE shop = 'gone.myshopify.com'`).get().orders_try_at);
});

await ok('a store that keeps failing goes to the back of the line and never starves the healthy ones', async () => {
  const { db, DB } = makeDb();
  for (const i of [1, 2, 3]) put(db, { shop: `bad${i}.myshopify.com`, act_id: `brand_bad${i}` });
  put(db, { shop: SHOP, act_id: ACT });
  const F = async (url, init) => fakeShop()(url.replace(/https:\/\/[^/]+/, `https://${SHOP}`), init);
  const tokenFor = async shop => (shop === SHOP ? 'tok' : null);
  /* The healthy store synced a while ago; the three failing ones never did, so they go first once. */
  await ensureShopDaily({ DB }); db.prepare(`UPDATE p_shopify SET orders_sync_at = '2026-11-20 10:00:00' WHERE shop = ?`).run(SHOP);
  let t = NOW;
  const first = await shopDailyTick({ DB }, { F, now: () => t, tokenFor });
  assert.deepEqual(first.stores.map(s => s.shop).sort(), ['bad1.myshopify.com', 'bad2.myshopify.com', 'bad3.myshopify.com']);
  t += 60 * 60000;                                                      // the next hour: the healthy store goes first
  const next = await shopDailyTick({ DB }, { F, now: () => t, tokenFor });
  assert.equal(next.stores[0].shop, SHOP); assert.equal(next.stores[0].error, undefined);
  assert.ok(db.prepare(`SELECT orders_sync_at FROM p_shopify WHERE shop = ?`).get(SHOP).orders_sync_at > '2026-11-20 10:00:00');
});

await ok('a failed orders pass leaves orders_at alone while the money stamp moves', async () => {
  const { db, DB } = makeDb(); put(db);
  const sqlRows = [{ day: '2026-11-19', orders: '1', total_sales: '54', taxes: '4', returns: '0' }];
  const early = Date.parse('2026-11-19T20:00:00Z');
  await syncShopDaily({ DB }, { shop: SHOP, act_id: ACT }, { token: 'tok', F: fakeShop({ sqlRows, orders: [order('2026-11-19T15:00:00Z', 54)] }), wait, now: () => early, days: 3 });
  const before = db.prepare(`SELECT synced_at, orders_at FROM p_shop_daily WHERE day = '2026-11-19'`).get();
  assert.equal(before.orders_at, before.synced_at);
  const ok200 = fakeShop({ sqlRows });
  const broken = async (url, init) => (JSON.parse(init.body).query.includes('orders(') ? new Response('', { status: 503 }) : ok200(url, init));
  await assert.rejects(syncShopDaily({ DB }, { shop: SHOP, act_id: ACT }, { token: 'tok', F: broken, wait, now, days: 3 }), /503/);
  const after = db.prepare(`SELECT synced_at, orders_at, orders FROM p_shop_daily WHERE day = '2026-11-19'`).get();
  assert.ok(after.synced_at > before.synced_at);                       // money re-read after the day ended
  assert.equal(after.orders_at, before.orders_at);                     // the counts are still the mid-day ones
  assert.equal(after.orders, 1);
});

/* ---- Orders-only money: ShopifyQL refused (read_reports + protected customer data Level 2) ---- */
const DENIED = 'Access denied for shopifyqlQuery field. Required access: `read_reports` access scope. Also: Level 2 access to Customer data including name, address, phone, and email fields.';
const money = (createdAt, o = {}) => order(createdAt, o.total ?? 108, {
  subtotalPriceSet: { shopMoney: { amount: String(o.subtotal ?? 90) } }, totalDiscountsSet: { shopMoney: { amount: String(o.disc ?? 10) } },
  totalShippingPriceSet: { shopMoney: { amount: String(o.ship ?? 10) } }, totalTaxSet: { shopMoney: { amount: String(o.tax ?? 8) } },
  currentTotalTaxSet: { shopMoney: { amount: String(o.curTax ?? o.tax ?? 8) } }, totalRefundedSet: { shopMoney: { amount: String(o.refunded ?? 0) } },
  taxesIncluded: false, ...(o.extra || {}) });
/** A Shopify that refuses fields: ShopifyQL (always), and optionally customerJourneySummary or the whole orders list. */
function deniedShop({ orders = [], denyJourney = false, denyOrders = false, sqlOk = false, sqlRows = [] } = {}) {
  const base = fakeShop({ orders, sqlRows });
  const calls = [];
  const deny = field => new Response(JSON.stringify({ errors: [{ message: `Access denied for ${field} field.`, extensions: { code: 'ACCESS_DENIED' } }] }));
  const F = async (url, init) => {
    const { query } = JSON.parse(init.body); calls.push(query);
    if (query.includes('shopifyqlQuery') && !sqlOk) return new Response(JSON.stringify({ errors: [{ message: DENIED, extensions: { code: 'ACCESS_DENIED' } }] }));
    if (query.includes('orders(') && denyOrders) return deny('orders');
    if (query.includes('orders(') && denyJourney && query.includes('customerJourneySummary')) return deny('customerJourneySummary');
    return base(url, init);
  };
  F.calls = calls; return F;
}
const shopRow = db => db.prepare(`SELECT orders_error, orders_denied_at, orders_sync_at, orders_wide_at FROM p_shopify WHERE shop = ?`).get(SHOP);
const asked = (F, what) => F.calls.filter(q => q.includes(what)).length;

await ok('one order to money: total sales is price minus every refund, tax after returns, pending in, cancelled and voided out', async () => {
  const m = orderMoney(money('2026-11-19T15:00:00Z', { refunded: 20, curTax: 6 }));
  assert.deepEqual(m, { total_sales: 88, taxes: 6, shipping: 10, discounts: -10, refunds: 20, gross_sales: 100 });
  assert.equal(orderMoney(money('2026-11-19T15:00:00Z', { extra: { displayFinancialStatus: 'PENDING' } })).total_sales, 108);
  assert.equal(orderMoney(money('2026-11-19T15:00:00Z', { extra: { cancelledAt: '2026-11-19T16:00:00Z' } })), null);
  assert.equal(orderMoney(money('2026-11-19T15:00:00Z', { extra: { displayFinancialStatus: 'VOIDED' } })), null);
  assert.equal(orderMoney(money('2026-11-19T15:00:00Z', { extra: { test: true } })), null);
  /* Prices that include tax: the tax comes out of gross. */
  assert.equal(orderMoney(money('2026-11-19T15:00:00Z', { extra: { taxesIncluded: true } })).gross_sales, 92);
  const q = ordersQuery({ money: true });
  for (const f of ['totalRefundedSet', 'currentTotalTaxSet', 'totalShippingPriceSet', 'totalDiscountsSet', 'subtotalPriceSet', 'customerJourneySummary']) assert.ok(q.includes(f), f);
  /* No protected customer fields are ever asked for. */
  for (const f of ['email', 'phone', 'customer {', 'Address', 'displayName', 'firstName']) assert.ok(!q.includes(f), f);
  assert.ok(!ordersQuery().includes('totalRefundedSet'));
});

await ok('ShopifyQL refused: money and orders come from the orders list, marked orders, noted once, and the switch covers the days', async () => {
  const { db, DB } = makeDb(); put(db);
  const F = deniedShop({ orders: [
    money('2026-11-19T15:00:00Z', { refunded: 20, curTax: 6 }),                          // paid, partly refunded
    money('2026-11-19T16:00:00Z', { total: 50, subtotal: 50, disc: 0, ship: 0, tax: 0, extra: { displayFinancialStatus: 'PENDING' } }),
    money('2026-11-19T17:00:00Z', { total: 0, subtotal: 0, disc: 0, ship: 0, tax: 0 }), // creator sample
    money('2026-11-19T18:00:00Z', { extra: { cancelledAt: '2026-11-19T19:00:00Z' } }),
    money('2026-11-19T19:00:00Z', { extra: { test: true } }),
  ] });
  const r = await syncShopDaily({ DB }, { shop: SHOP, act_id: ACT, scopes: 'read_orders' }, { token: 'tok', F, wait, now, days: 3 });
  assert.equal(r.money_source, 'orders'); assert.equal(r.access, ACCESS_REPORTS); assert.equal(r.money_days, 3);
  const d19 = rows(db).find(x => x.day === '2026-11-19');
  assert.equal(d19.total_sales, 138); assert.equal(d19.taxes, 6); assert.equal(d19.sales, 132);
  assert.equal(d19.refunds, 20); assert.equal(d19.returns, -20); assert.equal(d19.shipping, 10); assert.equal(d19.gross_sales, 150);
  assert.equal(d19.orders, 1); assert.equal(d19.zero_orders, 1); assert.equal(d19.orders_all, 3); assert.equal(d19.new_orders, 1);
  assert.equal(d19.orders_source, 'orders'); assert.equal(d19.money_source, 'orders');
  const d18 = rows(db).find(x => x.day === '2026-11-18');
  assert.equal(d18.sales, 0); assert.equal(d18.orders, 0);                                // a day with no orders is a real zero
  assert.equal(dayComplete(d19, '2026-11-19', 'America/Chicago'), true);                   // synced after the day ended
  const s = shopRow(db);
  assert.equal(s.orders_error, ACCESS_REPORTS); assert.ok(s.orders_denied_at); assert.equal(s.orders_sync_at, s.orders_denied_at);
});

await ok('a 90-day backfill without ShopifyQL fills only the last 59 days; older days stay empty', async () => {
  const { db, DB } = makeDb(); put(db);
  const F = deniedShop({ orders: [money('2026-09-01T15:00:00Z'), money('2026-10-01T15:00:00Z')] });
  const r = await syncShopDaily({ DB }, { shop: SHOP, act_id: ACT, scopes: 'read_orders' }, { token: 'tok', F, wait, now, days: 90 });
  assert.equal(r.orders_from, '2026-09-23');
  const d = rows(db);
  assert.equal(d[0].day, '2026-09-23'); assert.equal(d.length, 59);
  assert.equal(d.find(x => x.day === '2026-10-01').sales, 100);
});

await ok('inside 6 hours ShopifyQL is not asked again; after that it is, and once it answers the note clears', async () => {
  const { db, DB } = makeDb(); put(db);
  const orders = [money('2026-11-19T15:00:00Z')];
  const F1 = deniedShop({ orders });
  await syncShopDaily({ DB }, { shop: SHOP, act_id: ACT }, { token: 'tok', F: F1, wait, now, days: 3 });
  assert.equal(asked(F1, 'shopifyqlQuery'), 1);
  const row = () => ({ shop: SHOP, act_id: ACT, ...db.prepare(`SELECT orders_denied_at, orders_error FROM p_shopify WHERE shop = ?`).get(SHOP) });
  const F2 = deniedShop({ orders });
  const r2 = await syncShopDaily({ DB }, row(), { token: 'tok', F: F2, wait, now: () => NOW + 3600000, days: 3 });
  assert.equal(asked(F2, 'shopifyqlQuery'), 0); assert.equal(r2.money_source, 'orders');
  assert.equal(shopRow(db).orders_error, ACCESS_REPORTS);                               // still says why
  /* Seven hours later the access has arrived: ShopifyQL is asked and answers. */
  const F3 = deniedShop({ orders, sqlOk: true, sqlRows: [{ day: '2026-11-19', orders: '1', total_sales: '108', taxes: '8', returns: '0' }] });
  const r3 = await syncShopDaily({ DB }, row(), { token: 'tok', F: F3, wait, now: () => NOW + 7 * 3600000, days: 3 });
  assert.equal(asked(F3, 'shopifyqlQuery'), 1); assert.equal(r3.money_source, 'shopifyql');
  assert.equal(shopRow(db).orders_error, null); assert.equal(shopRow(db).orders_denied_at, null);
  assert.equal(rows(db).find(x => x.day === '2026-11-19').money_source, 'shopifyql');
});

await ok('the brand setting orders skips ShopifyQL entirely and leaves no error', async () => {
  const { db, DB } = makeDb(); put(db);
  db.exec(`CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)`);
  db.prepare(`INSERT INTO settings (key, value) VALUES (?, 'orders')`).run(shopMoneyKey(ACT));
  const F = deniedShop({ orders: [money('2026-11-19T15:00:00Z')] });
  const r = await syncShopDaily({ DB }, { shop: SHOP, act_id: ACT }, { token: 'tok', F, wait, now, days: 3 });
  assert.equal(asked(F, 'shopifyqlQuery'), 0); assert.equal(r.money_source, 'orders'); assert.equal(r.access, undefined);
  assert.equal(shopRow(db).orders_error, null);
});

await ok('a store that refuses customerJourneySummary still syncs; new vs returning stay empty and the switch leaves them missing', async () => {
  const { db, DB } = makeDb(); put(db);
  const F = deniedShop({ orders: [money('2026-11-19T15:00:00Z')], denyJourney: true });
  const r = await syncShopDaily({ DB }, { shop: SHOP, act_id: ACT }, { token: 'tok', F, wait, now, days: 3 });
  assert.ok(r.new_vs_returning);
  const d19 = rows(db).find(x => x.day === '2026-11-19');
  assert.equal(d19.orders, 1); assert.equal(d19.new_orders, null); assert.equal(d19.returning_orders, null); assert.equal(d19.sales, 100);
  const piv = overlayShopify({ newCustomersOrders: { '2026-11-19': 7 } }, [d19], '2026-11-19', '2026-11-19');
  assert.equal(piv.totalOrders['2026-11-19'], 1); assert.equal(piv.newCustomersOrders['2026-11-19'], undefined);
});

await ok('a store that refuses the orders list too: plain error, and the hourly tick leaves it for 6 hours', async () => {
  const { db, DB } = makeDb(); put(db);
  const F = deniedShop({ denyOrders: true });
  await assert.rejects(syncShopDaily({ DB: makeDb().DB }, { shop: SHOP, act_id: ACT }, { token: 'tok', F, wait, now, days: 3 }), new RegExp(ACCESS_ORDERS));
  let t = NOW, tries = 0;
  const FF = async (url, init) => { tries++; return F(url, init); };
  const first = await shopDailyTick({ DB }, { F: FF, now: () => t, tokenFor: async () => 'tok' });
  assert.equal(first.stores[0].error, ACCESS_ORDERS);
  assert.equal(shopRow(db).orders_error, ACCESS_ORDERS); assert.ok(isAccessNote(shopRow(db).orders_error));
  for (const h of [1, 2, 5]) {                                                           // hours 1 to 5: not touched
    t = NOW + h * 3600000; const before = tries;
    assert.equal((await shopDailyTick({ DB }, { F: FF, now: () => t, tokenFor: async () => 'tok' })).skipped, 'every store is fresh');
    assert.equal(tries, before);
  }
  t = NOW + 6 * 3600000 + 60000;                                                          // past 6 hours: tried again
  const later = await shopDailyTick({ DB }, { F: FF, now: () => t, tokenFor: async () => 'tok' });
  assert.equal(later.stores[0].shop, SHOP);
});

await ok('the hourly tick keeps a ShopifyQL-refused store syncing from orders, without asking ShopifyQL, 14 days once a day', async () => {
  const { db, DB } = makeDb(); put(db);
  const orders = [money('2026-11-10T15:00:00Z'), money('2026-11-19T15:00:00Z')];
  let t = NOW; const F = deniedShop({ orders });
  const one = await shopDailyTick({ DB }, { F, now: () => t, tokenFor: async () => 'tok' });
  assert.equal(one.stores[0].money_source, 'orders'); assert.equal(one.stores[0].access, ACCESS_REPORTS);
  assert.equal(one.stores[0].money_days, 3);                                             // first pass: no denial on record yet
  t += 3600000;
  const two = await shopDailyTick({ DB }, { F, now: () => t, tokenFor: async () => 'tok' });
  assert.equal(two.stores[0].money_days, 14);                                            // the daily wide read
  assert.ok(rows(db).find(x => x.day === '2026-11-10'));
  assert.equal(asked(F, 'shopifyqlQuery'), 1);                                           // asked once, then held
  t += 3600000;
  const three = await shopDailyTick({ DB }, { F, now: () => t, tokenFor: async () => 'tok' });
  assert.equal(three.stores[0].money_days, 3);                                           // wide read done for today
  assert.equal(asked(F, 'shopifyqlQuery'), 1);
});

/* ---- Review fixes: query cost, tips, the seam, the hold label, the wide read cut short ---- */
/** Shopify's requested cost of an orders query string: 2 + first x (1 + 2 per money set + 1 for the journey). */
const costOf = q => {
  const first = Number((q.match(/orders\(first: (\d+)/) || [])[1]);
  const sets = (q.match(/shopMoney \{ amount \}/g) || []).length, journey = q.includes('customerJourneySummary') ? 1 : 0;
  return { first, cost: 2 + first * (1 + 2 * sets + journey) };
};

await ok('every orders query stays under Shopify\'s 1,000-point limit, with the page size the cost allows', async () => {
  for (const money of [true, false]) for (const journey of [true, false]) {
    const { first, cost } = costOf(ordersQuery({ money, journey }));
    assert.equal(first, money ? PAGE_MONEY : PAGE_COUNTS);
    assert.ok(cost <= MAX_QUERY_COST, `money ${money} journey ${journey}: ${cost}`);
    assert.equal(cost, ordersQueryCost({ money, journey }));
  }
  assert.ok(PAGE_MONEY <= 50 && PAGE_COUNTS <= 200);
  assert.ok(ordersQuery({ money: true }).includes('totalTipReceivedSet'));
});

await ok('a tip is not a sale: it comes out of total sales', async () => {
  const m = orderMoney(money('2026-11-19T15:00:00Z', { total: 113, extra: { totalTipReceivedSet: { shopMoney: { amount: '5' } } } }));
  assert.equal(m.total_sales, 108); assert.equal(m.taxes, 8);
});

await ok('the seam: the first ShopifyQL answer re-reads every orders-money day, so no refund is booked twice', async () => {
  const { db, DB } = makeDb(); put(db);
  /* Orders-only for 20 days, one order on Nov 5 refunded later (booked on Nov 5 by orders). */
  await syncShopDaily({ DB }, { shop: SHOP, act_id: ACT, scopes: 'read_orders' }, { token: 'tok',
    F: deniedShop({ orders: [money('2026-11-05T15:00:00Z', { refunded: 30 })] }), wait, now, days: 20 });
  assert.equal(rows(db).find(x => x.day === '2026-11-05').money_source, 'orders');
  /* Access arrives: a 3-day run asks ShopifyQL back to Nov 1, and days it sends no row for are zero under its name. */
  const seen = [];
  const base = deniedShop({ orders: [money('2026-11-05T15:00:00Z', { refunded: 30 })], sqlOk: true,
    sqlRows: [{ day: '2026-11-12', orders: '1', total_sales: '78', taxes: '8', returns: '-30' }] });
  const F = async (url, init) => { const b = JSON.parse(init.body); if (b.query.includes('shopifyqlQuery')) seen.push(b.variables.q); return base(url, init); };
  const r = await syncShopDaily({ DB }, { shop: SHOP, act_id: ACT, scopes: 'read_orders' }, { token: 'tok', F, wait, now, days: 3 });
  assert.equal(r.money_source, 'shopifyql'); assert.equal(r.seam_from, '2026-11-01');
  assert.match(seen[0], /SINCE -20d UNTIL today/);
  const d = rows(db);
  assert.equal(d.filter(x => x.money_source === 'orders').length, 0);
  assert.equal(d.find(x => x.day === '2026-11-05').sales, 0);
  assert.equal(d.find(x => x.day === '2026-11-12').refunds, 30);
  assert.equal(d.find(x => x.day === '2026-11-05').orders, 1);                            // the counts stay
  /* The next run is back to 3 days: nothing left to re-read. */
  const r2 = await syncShopDaily({ DB }, { shop: SHOP, act_id: ACT }, { token: 'tok', F: deniedShop({ sqlOk: true }), wait, now, days: 3 });
  assert.equal(r2.seam_from, undefined);
});

await ok('a store held for refusing the orders list was never refused ShopifyQL: the next run asks it', async () => {
  const { db, DB } = makeDb(); put(db);
  await noteSyncError({ DB }, SHOP, ACCESS_ORDERS, NOW);
  const s = db.prepare(`SELECT orders_denied_at, orders_error FROM p_shopify WHERE shop = ?`).get(SHOP);
  const F = deniedShop({ orders: [money('2026-11-19T15:00:00Z')], sqlOk: true, sqlRows: [{ day: '2026-11-19', orders: '1', total_sales: '108', taxes: '8', returns: '0' }] });
  const r = await syncShopDaily({ DB }, { shop: SHOP, act_id: ACT, ...s }, { token: 'tok', F, wait, now: () => NOW + 3600000, days: 3 });
  assert.equal(asked(F, 'shopifyqlQuery'), 1); assert.equal(r.money_source, 'shopifyql');
  assert.equal(shopRow(db).orders_error, null);                                          // never says read_reports
});

await ok('a wide read cut short by the page cap is not stamped done, and the money path gets more pages', async () => {
  const { db, DB } = makeDb(); put(db);
  await ensureShopDaily({ DB });
  db.prepare(`UPDATE p_shopify SET orders_error = ?, orders_denied_at = ?, orders_sync_at = ? WHERE shop = ?`).run(ACCESS_REPORTS, '2026-11-20 16:00:00', '2026-11-20 16:00:00', SHOP);
  const orders = Array.from({ length: 30 }, (_, i) => money(`2026-11-${String(7 + Math.floor(i / 3)).padStart(2, '0')}T15:00:00Z`));
  /* A budget for 28 calls: the tick picks 8 pages (the largest step whose 3x read it can afford); 1 order a page. */
  const F1 = fakeShop({ orders, per: 1 });
  const out = await shopDailyTick({ DB }, { F: F1, now, tokenFor: async () => 'tok', canAfford: n => n <= 28 });
  assert.equal(out.stores[0].money_source, 'orders'); assert.ok(out.stores[0].resume_from);
  assert.equal(F1.calls.filter(c => c.query.includes('orders(')).length, 8);
  assert.equal(shopRow(db).orders_wide_at, null);
  /* With room for 80 pages the resumed read finishes, but a resumed read did not cover the 14 days itself: not stamped */
  const t = NOW + 3600000;
  const done = await shopDailyTick({ DB }, { F: fakeShop({ orders, per: 1 }), now: () => t, tokenFor: async () => 'tok' });
  assert.equal(done.stores[0].resume_from, undefined); assert.ok(done.stores[0].resumed_from);
  assert.equal(shopRow(db).orders_wide_at, null);
  /* the next hour reads the 14 days whole and stamps it */
  const t2 = NOW + 2 * 3600000;
  const whole = await shopDailyTick({ DB }, { F: fakeShop({ orders, per: 1 }), now: () => t2, tokenFor: async () => 'tok' });
  assert.equal(whole.stores[0].resumed_from, undefined); assert.ok(shopRow(db).orders_wide_at);
});

/* ---- Online store only (2026-12-01, B-web): orders whose sourceName is exactly 'web' fill the web_* columns. ---- */
await ok('online store split: a web order and an Amazon order on one day; the web columns hold only the web order', async () => {
  const { db, DB } = makeDb(); put(db);
  const web = (t, o = {}) => money(t, { ...o, extra: { sourceName: 'web', ...(o.extra || {}) } });
  const F = deniedShop({ orders: [
    web('2026-11-19T15:00:00Z', { refunded: 20, curTax: 6 }),                                      // web, partly refunded
    web('2026-11-19T15:30:00Z', { total: 113, extra: { totalTipReceivedSet: { shopMoney: { amount: '5' } },
      customerJourneySummary: { customerOrderIndex: 2 } } }),                                       // web, a tip, returning
    money('2026-11-19T16:00:00Z', { total: 200, subtotal: 180, disc: 0, ship: 12, tax: 8, extra: { sourceName: 'amazon' } }),
    money('2026-11-19T16:30:00Z', { extra: { sourceName: '1520611' } }),                             // an app channel id
    money('2026-11-19T17:00:00Z', { extra: { sourceName: 'pos' } }),
    web('2026-11-19T18:00:00Z', { total: 0, subtotal: 0, disc: 0, ship: 0, tax: 0 }),                // web $0 sample
    web('2026-11-19T19:00:00Z', { extra: { cancelledAt: '2026-11-19T20:00:00Z' } }),                 // web cancelled
  ] });
  await syncShopDaily({ DB }, { shop: SHOP, act_id: ACT, scopes: 'read_orders' }, { token: 'tok', F, wait, now, days: 3 });
  const d = rows(db).find(x => x.day === '2026-11-19');
  /* Web: (108 - 20) + (113 - 5) = 196 total sales; tax 6 + 8; shipping 10 + 10; refunds 20; gross 100 + 100. */
  assert.equal(d.web_total_sales, 196); assert.equal(d.web_taxes, 14); assert.equal(d.web_sales, 182);
  assert.equal(d.web_shipping, 20); assert.equal(d.web_refunds, 20); assert.equal(d.web_gross_sales, 200);
  assert.equal(d.web_orders, 2, 'paid web orders only: not the $0 sample, not the cancelled one');
  assert.equal(d.web_at, d.orders_at, 'the split is stamped with the run that wrote it');
  assert.equal(d.web_new_orders, 1, 'one first order and one returning order on the web');
  /* The whole store still counts every channel. */
  assert.equal(d.total_sales, 196 + 200 + 108 + 108); assert.equal(d.orders, 5);
  assert.ok(d.web_sales < d.sales);
  /* A day with no orders: a real zero on the web too. */
  const d18 = rows(db).find(x => x.day === '2026-11-18');
  assert.equal(d18.web_sales, 0); assert.equal(d18.web_orders, 0);
});

await ok('online store split: the money query asks sourceName at no extra cost; a ShopifyQL money day takes its split from the orders read', async () => {
  const q = ordersQuery({ money: true });
  assert.ok(/\bsourceName\b/.test(q));
  assert.ok(!/\bsourceName\b/.test(ordersQuery()), 'the counts-only query is unchanged');
  assert.ok(ordersQueryCost({ money: true }) <= MAX_QUERY_COST);
  const { db, DB } = makeDb(); put(db);
  await syncShopDaily({ DB }, { shop: SHOP, act_id: ACT, scopes: 'read_orders' }, { token: 'tok',
    F: deniedShop({ orders: [money('2026-11-19T15:00:00Z', { extra: { sourceName: 'web' } })] }), wait, now, days: 3 });
  assert.equal(rows(db).find(x => x.day === '2026-11-19').web_sales, 100);
  /* ShopifyQL answers (2026-12-06): the whole store is ShopifyQL's, the online store split still comes from the orders
     (ShopifyQL has no split by channel), stamped web_at; the Amazon order stays out of it. */
  const F2 = deniedShop({ orders: [money('2026-11-19T15:00:00Z', { extra: { sourceName: 'web' } }),
    money('2026-11-19T16:00:00Z', { extra: { sourceName: 'amazon' } })], sqlOk: true,
    sqlRows: [{ day: '2026-11-19', orders: '2', total_sales: '216', taxes: '16', returns: '0' }] });
  await syncShopDaily({ DB }, { shop: SHOP, act_id: ACT, scopes: 'read_orders' }, { token: 'tok', F: F2, wait, now, days: 3 });
  const orderReads = F2.calls.filter(q => /orders\(/.test(q));
  assert.ok(orderReads.length > 0 && orderReads.every(q => /\bsourceName\b/.test(q)), 'the orders read asks the money fields on a ShopifyQL run');
  const d = rows(db).find(x => x.day === '2026-11-19');
  assert.equal(d.money_source, 'shopifyql'); assert.equal(d.sales, 200);
  assert.equal(d.web_sales, 100); assert.equal(d.web_total_sales, 108); assert.equal(d.web_orders, 1);
  assert.equal(d.web_at, d.orders_at, 'the split is stamped with the run that wrote it');
  for (const c of ['cancelled_orders', 'cancelled_sales', 'web_cancelled_orders', 'web_cancelled_sales']) assert.equal(d[c], null, c);
  const d18 = rows(db).find(x => x.day === '2026-11-18');
  assert.equal(d18.web_sales, 0, 'a ShopifyQL day with no web order is a real zero');
});

/* ---- 2026-12-02: cancelled orders left out of sales and refunds are counted beside them ---- */
await ok('cancelled orders: counted on their order day (store time) at the money given back (an unpaid cancel: counted, $0), web apart; tests left out; ShopifyQL days NULL', async () => {
  const { db, DB } = makeDb(); put(db);
  const cx = { cancelledAt: '2026-11-21T01:00:00Z', displayFinancialStatus: 'REFUNDED' };
  const F = () => deniedShop({ orders: [
    money('2026-11-19T15:00:00Z', { extra: { sourceName: 'web' } }),                                 // a sale
    money('2026-11-19T16:00:00Z', { total: 214.36, refunded: 214.36, extra: { sourceName: 'web', ...cx } }),           // web, cancelled
    money('2026-11-19T17:00:00Z', { total: 75, refunded: 75, extra: { sourceName: 'amazon', ...cx } }),            // other channel, cancelled
    money('2026-11-19T18:00:00Z', { total: 50, extra: { sourceName: 'web', test: true, ...cx } }),   // a test: never
    money('2026-11-20T04:00:00Z', { total: 30, extra: { sourceName: 'web', ...cx, displayFinancialStatus: 'VOIDED' } }), // Nov 19 in Chicago, never paid: $0
  ] });
  await syncShopDaily({ DB }, { shop: SHOP, act_id: ACT, scopes: 'read_orders' }, { token: 'tok', F: F(), wait, now, days: 3 });
  const d = rows(db).find(x => x.day === '2026-11-19');
  assert.equal(d.cancelled_orders, 3); assert.equal(d.cancelled_sales, 289.36);
  assert.equal(d.web_cancelled_orders, 2); assert.equal(d.web_cancelled_sales, 214.36, 'the never paid web cancel adds $0');
  assert.equal(d.total_sales, 108, 'cancelled orders stay out of the money'); assert.equal(d.refunds, 0);
  const d18 = rows(db).find(x => x.day === '2026-11-18');
  assert.equal(d18.cancelled_orders, 0, 'a day with none is a real zero'); assert.equal(d18.web_cancelled_sales, 0);
  const all = rows(db);
  assert.deepEqual(cancelledRoll(all, '2026-11-18', '2026-11-19'), { orders: 3, sales: 289.36, web: { orders: 2, sales: 214.36 } });
  assert.equal(cancelledRoll(all, '2026-11-10', '2026-11-19'), null, 'a day with no count: not known, never a part count');
  /* ShopifyQL answers: it counts a cancelled order as a sale and a return, so the day says nothing is left out: NULL */
  await syncShopDaily({ DB }, { shop: SHOP, act_id: ACT, scopes: 'read_orders' }, { token: 'tok',
    F: deniedShop({ orders: [], sqlOk: true, sqlRows: [{ day: '2026-11-19', orders: '1', total_sales: '108', taxes: '8', returns: '0' }] }), wait, now, days: 3 });
  const q = rows(db).find(x => x.day === '2026-11-19');
  assert.equal(q.money_source, 'shopifyql');
  for (const c of ['cancelled_orders', 'cancelled_sales', 'web_cancelled_orders', 'web_cancelled_sales']) assert.equal(q[c], null, c);
  assert.equal(cancelledRoll(rows(db), '2026-11-19', '2026-11-19'), null);
});

await ok('cancelled orders: the history backfill writes them on an orders-money day and keeps NULL on a ShopifyQL day', async () => {
  const { db, DB } = makeDb(); put(db, { scopes: 'read_orders,read_all_orders' }); await ensureShopDaily({ DB });
  db.prepare(`INSERT INTO p_shop_daily (act_id, day, shop, total_sales, taxes, sales, money_source, orders_source, synced_at)
    VALUES (?, '2026-01-15', ?, 999, 9, 990, 'shopifyql', 'shopifyql', '2026-01-16 00:00:00')`).run(ACT, SHOP);
  const cxo = (t, total) => money(t, { total, refunded: total, extra: { sourceName: 'web', cancelledAt: t } });
  await backfillShopOrders({ DB }, { shop: SHOP, act_id: ACT, scopes: 'read_orders,read_all_orders' },
    { token: 'tok', F: fakeShop({ orders: [money('2026-01-14T18:00:00Z'), cxo('2026-01-14T19:00:00Z', 40), cxo('2026-01-15T18:00:00Z', 60)] }), wait, now, maxPages: 5 });
  const r = day => rows(db).find(x => x.day === day);
  assert.equal(r('2026-01-14').cancelled_orders, 1); assert.equal(r('2026-01-14').web_cancelled_sales, 40);
  assert.equal(r('2026-01-15').cancelled_orders, null, 'ShopifyQL money keeps its day: no cancelled count');
});

/* ---- 2026-12-01: order-webhook re-read and the read_all_orders history backfill ---- */
await ok('the tick reads a store an order webhook marked first, reaches back to the marked day, then clears it', async () => {
  const { db, DB } = makeDb(); put(db, { shop: 'a.myshopify.com' }); put(db, { shop: SHOP, act_id: 'brand_b' });
  await ensureShopDaily({ DB });
  db.prepare(`UPDATE p_shopify SET orders_try_at = '2026-11-01 00:00:00' WHERE shop = 'a.myshopify.com'`).run();
  db.prepare(`UPDATE p_shopify SET orders_try_at = '2026-11-19 00:00:00', orders_dirty_day = '2026-11-10' WHERE shop = ?`).run(SHOP);
  const seen = [];
  const F = async (url, init) => { seen.push(url); return fakeShop()(url.replace(/https:\/\/[^/]+/, `https://${SHOP}`), init); };
  const out = await shopDailyTick({ DB }, { F, now, limit: 1, tokenFor: async () => 'tok' });
  assert.equal(out.stores[0].shop, SHOP, 'the marked store goes first even though the other was tried longer ago');
  assert.ok(out.stores[0].reread && out.stores[0].reread.from <= '2026-11-10', 'a second pass read back to Nov 10'); assert.ok(out.stores[0].order_days <= 3, 'the normal read stays 3 days');
  assert.equal(db.prepare(`SELECT orders_dirty_day FROM p_shopify WHERE shop = ?`).get(SHOP).orders_dirty_day, null);
});

await ok('backfill: needs read_all_orders; reads oldest first in chunks with a cursor; stops at the 60-day window', async () => {
  const { db, DB } = makeDb(); put(db, { scopes: 'read_orders' }); await ensureShopDaily({ DB });
  const none = await backfillShopOrders({ DB }, { shop: SHOP, act_id: ACT, scopes: 'read_orders' }, { token: 'tok', F: fakeShop(), wait, now });
  assert.match(none.skipped, /read_all_orders/);
  assert.equal(backfillEnd('2026-11-20'), '2026-11-19');
  assert.equal(await backfillFloor(async () => ({ shop: { createdAt: '2019-03-01T12:00:00Z' }, orders: { nodes: [] } }), 'UTC'), '2019-03-01', 'no orders: the store creation day');
  const scopes = 'read_orders,read_all_orders';
  db.prepare(`UPDATE p_shopify SET scopes = ? WHERE shop = ?`).run(scopes, SHOP);
  const orders = [
    money('2023-11-25T18:00:00Z'), money('2023-11-26T19:00:00Z'), money('2024-01-02T18:00:00Z', { extra: { sourceName: 'web' } }),
    money('2025-06-01T18:00:00Z'), money('2026-10-30T18:00:00Z'),            // recent: the backfill reads up to yesterday, so no hole
  ];
  /* Like Shopify, the orders list honours the created_at range in the query (fakeShop alone ignores it). */
  const F = async (url, init) => {
    const { variables } = JSON.parse(init.body);
    const q = String(variables?.q || ''), ge = (q.match(/created_at:>='([^']+)'/) || [])[1], lt = (q.match(/created_at:<'([^']+)'/) || [])[1];
    const list = orders.filter(o => (!ge || o.createdAt >= ge) && (!lt || o.createdAt < lt));
    return fakeShop({ orders: list, per: 2 })(url, init);
  };
  const row = () => ({ shop: SHOP, act_id: ACT, scopes, ...db.prepare(`SELECT backfill_cursor FROM p_shopify WHERE shop = ?`).get(SHOP) });
  const a = await backfillShopOrders({ DB }, row(), { token: 'tok', F, wait, now, maxPages: 1 });
  assert.equal(a.from, '2023-11-25', 'starts at the first order'); assert.ok(a.cursor, 'a chunk cut by the page cap leaves a cursor');
  assert.equal(db.prepare(`SELECT backfill_cursor FROM p_shopify WHERE shop = ?`).get(SHOP).backfill_cursor, a.cursor);
  assert.equal(db.prepare(`SELECT backfill_done_at FROM p_shopify WHERE shop = ?`).get(SHOP).backfill_done_at, null);
  let b, guard = 0;
  do { b = await backfillShopOrders({ DB }, row(), { token: 'tok', F, wait, now, maxPages: 1 }); } while (!b.done && !b.error && ++guard < 40);
  assert.ok(b.done, 'reaches the window'); assert.equal(b.until, '2026-11-19');
  assert.ok(db.prepare(`SELECT backfill_done_at FROM p_shopify WHERE shop = ?`).get(SHOP).backfill_done_at);
  const d = day => rows(db).find(x => x.day === day);
  assert.equal(d('2023-11-25').orders, 1); assert.equal(d('2023-11-26').total_sales, 108); assert.equal(d('2023-11-25').money_source, 'orders');
  assert.equal(d('2024-01-02').web_orders, 1); assert.equal(d('2025-06-01').orders, 1);
  assert.equal(d('2026-10-30').orders, 1, 'recent days too, up to yesterday'); assert.equal(d('2026-11-20'), undefined, 'not today');
  assert.equal(d('2024-07-04').orders, 0, 'a day with no orders is a real zero');
});

await ok('backfill keeps ShopifyQL money on a day that has it and writes the counts and the online store split there', async () => {
  const { db, DB } = makeDb(); put(db, { scopes: 'read_orders,read_all_orders' }); await ensureShopDaily({ DB });
  db.prepare(`INSERT INTO p_shop_daily (act_id, day, shop, total_sales, taxes, sales, money_source, orders_source, synced_at)
    VALUES (?, '2026-01-15', ?, 999, 9, 990, 'shopifyql', 'shopifyql', '2026-01-16 00:00:00')`).run(ACT, SHOP);
  await backfillShopOrders({ DB }, { shop: SHOP, act_id: ACT, scopes: 'read_orders,read_all_orders' },
    { token: 'tok', F: fakeShop({ orders: [money('2026-01-15T18:00:00Z')] }), wait, now, maxPages: 5 });
  const r = rows(db).find(x => x.day === '2026-01-15');
  assert.equal(r.money_source, 'shopifyql'); assert.equal(r.total_sales, 999); assert.equal(r.sales, 990);
  assert.equal(r.orders, 1, 'the paid-order count is written'); assert.equal(r.orders_source, 'orders');
  assert.equal(r.web_sales, 0, 'no web order that day: the split is a real zero (ShopifyQL has no split of its own)'); assert.ok(r.web_at);
  assert.equal(r.cancelled_orders, null, 'the cancelled count stays ShopifyQL-day NULL');
});

await ok('the hourly tick carries the backfill on behind the regular read, only for stores holding read_all_orders', async () => {
  const { db, DB } = makeDb(); put(db, { scopes: 'read_orders,read_all_orders' }); put(db, { shop: 'b.myshopify.com', act_id: 'brand_b' });
  put(db, { shop: 'c.myshopify.com', act_id: 'brand_c', scopes: 'read_orders,read_all_orders' });
  const F = async (url, init) => fakeShop({ orders: [money('2024-05-05T18:00:00Z')] })(url.replace(/https:\/\/[^/]+/, `https://${SHOP}`), init);
  const out = await shopDailyTick({ DB }, { F, now, tokenFor: async () => 'tok' });
  const chunks = out.stores.filter(s => s.backfill);
  assert.equal(chunks.length, 1, 'one history chunk per tick, however many stores hold read_all_orders');
  assert.equal(chunks[0].backfill, '2025-06-09', 'a chunk covers at most 400 days, then leaves a cursor');
  assert.equal(out.stores.find(s => s.shop === 'b.myshopify.com').backfill, undefined);
  assert.equal(rows(db).find(x => x.day === '2024-05-05' && x.act_id === (chunks[0].shop === SHOP ? ACT : 'brand_c')).orders, 1);
  /* A chunk that failed waits for a person: the tick leaves it alone. */
  db.prepare(`UPDATE p_shopify SET backfill_error = 'too busy', orders_try_at = NULL, orders_sync_at = NULL WHERE shop IN (?, 'c.myshopify.com')`).run(SHOP);
  db.prepare(`UPDATE p_shopify SET orders_try_at = '2026-11-20 18:00:00' WHERE shop = 'b.myshopify.com'`).run();
  const again = await shopDailyTick({ DB }, { F, now, tokenFor: async () => 'tok' });
  assert.equal(again.stores.filter(s => s.backfill).length, 0);
});

await ok('an order-webhook re-read cut short by the page cap puts the mark back where it stopped; a finished backfill is not re-run', async () => {
  const { db, DB } = makeDb(); put(db); await ensureShopDaily({ DB });
  db.prepare(`UPDATE p_shopify SET orders_dirty_day = '2026-10-01' WHERE shop = ?`).run(SHOP);
  const many = Array.from({ length: 60 }, (_, i) => money(`2026-10-${String(1 + Math.floor(i / 3)).padStart(2, '0')}T18:00:00Z`));
  const F = async (url, init) => fakeShop({ orders: many, per: 3 })(url, init);
  const out = await shopDailyTick({ DB }, { F, now, canAfford: n => n <= 28, tokenFor: async () => 'tok' });
  assert.ok(out.stores[0].reread.resume_from, 'cut short');
  assert.equal(db.prepare(`SELECT orders_dirty_day FROM p_shopify WHERE shop = ?`).get(SHOP).orders_dirty_day, out.stores[0].reread.resume_from);
  /* a mark older than the orders list can reach is dropped, not kept forever */
  db.prepare(`UPDATE p_shopify SET orders_dirty_day = '2026-01-01', orders_try_at = NULL, orders_sync_at = NULL WHERE shop = ?`).run(SHOP);
  await shopDailyTick({ DB }, { F, now, tokenFor: async () => 'tok' });
  assert.equal(db.prepare(`SELECT orders_dirty_day FROM p_shopify WHERE shop = ?`).get(SHOP).orders_dirty_day, null);
  const done = await backfillShopOrders({ DB }, { shop: SHOP, act_id: ACT, scopes: 'read_orders,read_all_orders', backfill_done_at: '2026-11-20 00:00:00' }, { token: 'tok', F, wait, now });
  assert.equal(done.already, true);
});

/* ---- 2026-12-06 (coordinator, PR 541): busy stores finish their hourly read; the owner's backfill finishes ---- */
/** A fake store that honors the created_at filter, like Shopify (fakeShop serves every order whatever the filter). */
function filteredShop(all, per = PAGE_MONEY) {
  const calls = [];
  const F = async (url, init) => {
    const { query, variables } = JSON.parse(init.body); calls.push(query);
    const reply = data => new Response(JSON.stringify({ data, extensions: { cost: { throttleStatus: { currentlyAvailable: 1800, restoreRate: 100 } } } }));
    if (query.includes('ianaTimezone')) return reply({ shop: { ianaTimezone: 'America/Chicago', currencyCode: 'USD' } });
    if (query.includes('shopifyqlQuery')) return reply({ shopifyqlQuery: { tableData: { columns: [], rows: [] }, parseErrors: [] } });
    if (query.includes('orders(')) {
      const since = (/created_at:>='([^']+)'/.exec(variables.q) || [])[1] || '';
      const list = all.filter(o => o.createdAt >= since);
      const start = variables.after ? Number(variables.after) : 0, next = start + per;
      return reply({ orders: { nodes: list.slice(start, next), pageInfo: { hasNextPage: next < list.length, endCursor: String(next) } } });
    }
    throw new Error('unexpected query');
  };
  F.calls = calls; return F;
}
const busyDays = (days, perDay) => days.flatMap(d => Array.from({ length: perDay }, (_, i) =>
  money(`${d}T15:${String(Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}Z`, { extra: { sourceName: 'web' } })));
const ordersReads = F => F.calls.filter(q => q.includes('orders(')).length;

await ok('a store at 350 orders a day: the hourly read finishes yesterday and today, resuming where the page cap stopped', async () => {
  const { db, DB } = makeDb(); put(db);
  const all = busyDays(['2026-11-18', '2026-11-19', '2026-11-20'], 350);   // 1,050 orders, 24 pages of 45
  /* A tick that can afford 20 pages (the old cap; 3x reserved): Nov 18 and 19 finish, today is cut short and marked to resume. */
  const F1 = filteredShop(all);
  const a = await shopDailyTick({ DB }, { F: F1, now, tokenFor: async () => 'tok', canAfford: n => n <= 64 });
  assert.equal(ordersReads(F1), 20);
  assert.equal(a.stores[0].resume_from, '2026-11-20');
  const mark = () => db.prepare(`SELECT orders_resume_day FROM p_shopify WHERE shop = ?`).get(SHOP).orders_resume_day;
  assert.equal(mark(), '2026-11-20');
  const day = d => rows(db).find(x => x.day === d) || {};
  assert.equal(day('2026-11-19').web_orders, 350); assert.equal(day('2026-11-20').web_at ?? null, null, 'today not written half-read');
  /* The next hour starts at Nov 20 (not Nov 18 again), finishes it and clears the mark. */
  const t = NOW + 3600000, F2 = filteredShop(all);
  const b = await shopDailyTick({ DB }, { F: F2, now: () => t, tokenFor: async () => 'tok', canAfford: n => n <= 64 });
  assert.equal(b.stores[0].resumed_from, '2026-11-20'); assert.equal(b.stores[0].resume_from, undefined);
  assert.equal(mark(), null);
  assert.equal(day('2026-11-20').web_orders, 350); assert.equal(day('2026-11-20').orders, 350); assert.ok(day('2026-11-20').web_at);
  assert.equal(day('2026-11-20').web_sales, 35000);
  /* With the normal budget one tick reads all three days (40 pages for a ShopifyQL-money store) and leaves no mark. */
  const { db: db2, DB: DB2 } = makeDb(); put(db2);
  const c = await shopDailyTick({ DB: DB2 }, { F: filteredShop(all), now, tokenFor: async () => 'tok' });
  assert.equal(c.stores[0].resume_from, undefined);
  assert.deepEqual(db2.prepare(`SELECT day, orders FROM p_shop_daily ORDER BY day`).all().filter(x => x.day >= '2026-11-18').map(x => x.orders), [350, 350, 350]);
});

/** n orders across one Chicago store day (07:00Z to about 04:00Z next day), web orders. */
const spreadDay = (day, n) => { const t0 = Date.parse(day + 'T07:00:00Z'), step = Math.floor(75600e3 / n);
  return Array.from({ length: n }, (_, i) => money(new Date(t0 + i * step).toISOString(), { extra: { sourceName: 'web' } })); };

await ok('simulation at 3,000 orders a day: the filter starts at the store day, the pointer moves every hour, today is written', async () => {
  const { dayStartUtc } = await import('./src/shopsync.js');
  assert.equal(dayStartUtc('2026-11-20', 'America/Chicago'), '2026-11-20T06:00:00.000Z');
  assert.equal(dayStartUtc('2026-07-04', 'America/Chicago'), '2026-07-04T05:00:00.000Z');
  const { db, DB } = makeDb(); put(db); await ensureShopDaily({ DB });
  const all = ['2026-11-18', '2026-11-19', '2026-11-20'].flatMap(d => spreadDay(d, 3000));   // 67 pages a day
  const mark = () => db.prepare(`SELECT orders_resume_day FROM p_shopify WHERE shop = ?`).get(SHOP).orders_resume_day;
  const day = d => rows(db).find(x => x.day === d) || {};
  const seen = [];
  for (let h = 0; h < 4 && !(day('2026-11-20').orders === 3000); h++) {
    const F = filteredShop(all), t = NOW + h * 3600000;
    const out = await shopDailyTick({ DB }, { F, now: () => t, tokenFor: async () => 'tok' });
    const s = out.stores[0];
    assert.ok(ordersReads(F) <= 120, 'never more than 3x 40 pages in an hour');
    assert.equal(s.skipped_day, undefined, 'no day skipped: each resumed day finishes');
    seen.push(mark());
    /* the resumed read pages only from its own day's start, never the day before */
    if (s.resumed_from) assert.ok(F.calls.length > 0 && ordersReads(F) <= 70, 'a resumed day is about 67 pages, not 30 hours of orders');
  }
  assert.deepEqual(seen.slice(0, 2), ['2026-11-19', '2026-11-20'], 'the pointer moves on every hour');
  for (const d of ['2026-11-18', '2026-11-19', '2026-11-20']) assert.equal(day(d).orders, 3000, d);
  assert.ok(day('2026-11-20').web_at, 'today written with its online store split');
});

await ok('a resumed day busier than 3x the pages does not loop: the tick moves on to the next day and says so', async () => {
  const { db, DB } = makeDb(); put(db); await ensureShopDaily({ DB });
  db.prepare(`UPDATE p_shopify SET orders_resume_day = '2026-11-19' WHERE shop = ?`).run(SHOP);
  const all = [...spreadDay('2026-11-19', 6000), ...spreadDay('2026-11-20', 100)];   // 134 pages on one day > 120
  const out = await shopDailyTick({ DB }, { F: filteredShop(all), now, tokenFor: async () => 'tok' });
  assert.equal(out.stores[0].skipped_day, '2026-11-19');
  assert.equal(db.prepare(`SELECT orders_resume_day FROM p_shopify WHERE shop = ?`).get(SHOP).orders_resume_day, '2026-11-20');
  const again = await shopDailyTick({ DB }, { F: filteredShop(all), now: () => NOW + 3600000, tokenFor: async () => 'tok' });
  assert.equal(again.stores[0].resumed_from, '2026-11-20'); assert.equal(again.stores[0].resume_from, undefined);
  assert.equal(rows(db).find(x => x.day === '2026-11-20').orders, 100);
});

await ok('one day busier than the page cap still finishes (up to 3x the pages), so a resume never stalls on it', async () => {
  const { db, DB } = makeDb(); put(db);
  const all = busyDays(['2026-11-19'], 500);   // 12 pages of 45 on one day
  const r = await syncShopDaily({ DB }, { shop: SHOP, act_id: ACT }, { token: 'tok', F: filteredShop(all), wait, now, days: 3, maxPages: 5, from: '2026-11-19' });
  assert.equal(r.resume_from, undefined);
  assert.equal(rows(db).find(x => x.day === '2026-11-19').orders, 500);
});

await ok('the owner backfill (orders-sync) loops until the range is done, saves where it stopped, and the next call carries on', async () => {
  const { syncShopOrders } = await import('./src/shopsync.js');
  const { db, DB } = makeDb(); put(db); await ensureShopDaily({ DB });
  const days = Array.from({ length: 10 }, (_, i) => `2026-11-${String(11 + i).padStart(2, '0')}`);
  const all = busyDays(days, 100);   // 1,000 orders, 23 pages
  const row = () => db.prepare(`SELECT shop, act_id, scopes, orders_sync_resume FROM p_shopify WHERE shop = ?`).get(SHOP);
  /* a small budget: stops part way, says how far it got and how much is left */
  const a = await syncShopOrders({ DB }, row(), { token: 'tok', F: filteredShop(all), wait, now, days: 60, budgetPages: 10 });
  assert.equal(a.done, false); assert.ok(a.resume_from); assert.equal(row().orders_sync_resume, a.resume_from);
  assert.match(a.progress, /left from .*Call again to carry on/); assert.ok(a.days_left > 0);
  /* the next call with no &from carries on from the saved day and finishes in several passes */
  const b = await syncShopOrders({ DB }, row(), { token: 'tok', F: filteredShop(all), wait, now, days: 60, budgetPages: 400 });
  assert.equal(b.continued_from, a.resume_from); assert.equal(b.done, true); assert.equal(b.days_left, 0);
  assert.match(b.progress, /^Done: every day from/);
  assert.equal(row().orders_sync_resume, null);
  for (const d of days) assert.equal(rows(db).find(x => x.day === d).orders, 100, d);
  /* one call with the default budget does the whole range in passes of up to 100 pages */
  const { db: db2, DB: DB2 } = makeDb(); put(db2); await ensureShopDaily({ DB: DB2 });
  const c = await syncShopOrders({ DB: DB2 }, { shop: SHOP, act_id: ACT, scopes: 'read_orders' }, { token: 'tok', F: filteredShop(all), wait, now, days: 60, budgetPages: 8 });
  assert.equal(c.done, false); assert.ok(c.passes >= 1);
  const d2 = await syncShopOrders({ DB: DB2 }, db2.prepare(`SELECT shop, act_id, scopes, orders_sync_resume FROM p_shopify WHERE shop = ?`).get(SHOP), { token: 'tok', F: filteredShop(all), wait, now, days: 60, restart: true });
  assert.equal(d2.done, true); assert.equal(d2.continued_from, undefined, 'restart starts over');
});

console.log(`\n${n} passed`);
