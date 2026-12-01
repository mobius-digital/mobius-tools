/* Own tracking PR 3: the Shopify customer journey reader (src/shopjourney.js) and the team reads of the join (src/attr.js).
 *   node test-shopjourney.mjs
 * Real SQL over node:sqlite (test-d1.mjs); Shopify is a fake fetch that answers the two journey queries. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeDb } from './test-d1.mjs';
import { journeyQuery, ordersJourneyQuery, journeyQueryCost, journeyRows, backfillBounds, localIso, journeyBackfill,
  shopJourneyTick, hostOf, MAX_QUERY_COST, JOURNEY_TICK_CALLS } from './src/shopjourney.js';
import { redactCustomer, dataRequest } from './src/shoporders.js';
import { attrOrder, attrCoverage } from './src/attr.js';

let n = 0, total = 0;
async function check(name, fn) {
  total++;
  try { await fn(); n++; console.log('PASS ', name); } catch (e) { console.log('FAIL ', name, '\n      ', e?.stack || e); process.exitCode = 1; }
}
const SHOP = 'demo-store.myshopify.com', ACT = 'brand_demo';
const noWait = async () => {};
const reply = data => new Response(JSON.stringify({ data, extensions: { cost: { throttleStatus: { currentlyAvailable: 1800, restoreRate: 100 } } } }));

function env() {
  const { db, DB } = makeDb();
  db.exec(readFileSync(new URL('./migrations/tracking-001.sql', import.meta.url), 'utf8'));
  db.prepare(`INSERT INTO p_shopify (shop, act_id, access_token, scopes) VALUES (?, ?, 'tok', 'read_orders,read_customers')`).run(SHOP, ACT);
  return { db, env: { DB } };
}
const visit = (at, extra = {}) => ({ occurredAt: at, landingPage: '/products/wedge', referrerUrl: null, source: 'facebook', sourceType: 'AD',
  utmParameters: { source: 'facebook', medium: 'paid', campaign: 'BF', content: '120200000000000001', term: null }, ...extra });
const summary = (moments, idx = 1) => ({ ready: true, customerOrderIndex: idx, daysToConversion: 1, momentsCount: { count: moments.length }, moments: { nodes: moments } });

await check('the two journey queries stay under Shopify\'s 1,000 point limit; the page asks for the customer id only', () => {
  assert.equal(journeyQueryCost(), 850);
  assert.equal(journeyQueryCost({ page: true }), 882);
  assert.ok(journeyQueryCost({ page: true }) < MAX_QUERY_COST);
  const q = ordersJourneyQuery();
  assert.match(q, /customer \{ id \}/);
  assert.doesNotMatch(q, /email|phone|firstName|lastName|address/i);
  assert.doesNotMatch(journeyQuery(['1']), /customer \{/);
});

await check('journeyRows: oldest visit first, the referrer as a host only, the UTMs as Shopify gave them', () => {
  const rows = journeyRows(SHOP, '9', summary([
    visit('2026-11-20T10:00:00Z', { referrerUrl: 'https://www.google.com/search?q=jane+doe+address', utmParameters: null, source: 'google', sourceType: 'SEO' }),
    visit('2026-11-18T10:00:00Z'),
    { occurredAt: 'not a time' },
  ]));
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map(r => r.seq), [1, 2]);
  assert.equal(rows[0].utm_source, 'facebook');
  assert.equal(rows[0].utm_content, '120200000000000001');
  assert.equal(rows[1].referrer_host, 'www.google.com');
  assert.ok(!JSON.stringify(rows).includes('jane'));
  assert.equal(hostOf('not a url'), null);
});

await check('backfillBounds and localIso', () => {
  assert.equal(backfillBounds('2026-10-01', '2026-10-31', '2026-12-01'), null);
  assert.match(backfillBounds('2026-11-01', '2026-10-01', '2026-12-01'), /after/);
  assert.match(backfillBounds('2026-11-01', '2026-12-02', '2026-12-01'), /future/);
  assert.match(backfillBounds('2026-08-01', '2026-11-30', '2026-12-01'), /92 days/);
  assert.match(backfillBounds('2026-10', '2026-11-30', '2026-12-01'), /YYYY-MM-DD/);
  assert.equal(localIso(Date.parse('2026-10-05T14:00:00Z'), 'America/Chicago'), '2026-10-05T09:00:00-05:00');
});

/* A store with four orders in the window: a webhook already wrote #1; #2 is new; #3 is a test order; #4 is POS. Plus #5,
   named by an earlier customers/redact, and #6 a day outside the window. */
function backfillShop({ pages = 1 } = {}) {
  const asked = [];
  const order = (id, at, extra = {}) => ({ id: `gid://shopify/Order/${id}`, createdAt: at, sourceName: 'web', test: false, cancelledAt: null,
    currencyCode: 'USD', customer: { id: `gid://shopify/Customer/${700 + id}` }, totalPriceSet: { shopMoney: { amount: '50.00' } },
    customerJourneySummary: summary([visit(at.replace('T15', 'T14'))]), ...extra });
  const nodes = [order(1, '2026-10-05T15:00:00Z'), order(2, '2026-10-06T15:00:00Z'), order(3, '2026-10-06T16:00:00Z', { test: true }),
    order(4, '2026-10-06T17:00:00Z', { sourceName: 'pos' }), order(5, '2026-10-07T15:00:00Z'), order(6, '2026-10-12T15:00:00Z')];
  const F = async (url, init) => {
    const { query, variables } = JSON.parse(init.body);
    asked.push({ query, variables });
    if (query.includes('ianaTimezone')) return reply({ shop: { ianaTimezone: 'America/Chicago' } });
    const first = !variables.after;
    const part = pages > 1 ? (first ? nodes.slice(0, 3) : nodes.slice(3)) : nodes;
    return reply({ orders: { pageInfo: { hasNextPage: pages > 1 && first, endCursor: first ? 'c1' : 'c2' }, nodes: part } });
  };
  return { F, asked };
}

await check('journeyBackfill: new web orders get a small row WITH the customer id; webhook rows, test, POS and redacted orders are left alone', async () => {
  const { db, env: e } = env();
  await journeyBackfill(e, { shop: SHOP, act_id: ACT }, { token: 'tok', F: backfillShop().F, wait: noWait,
    from: '2026-10-01', to: '2026-10-02', now: () => Date.parse('2026-12-01T12:00:00Z') });   // makes the tables, nothing in window
  db.prepare(`INSERT INTO p_shop_orders (shop, order_id, act_id, created_at, updated_ms, source_name, total, test, customer_id) VALUES (?, '1', ?, '2026-10-05T10:00:00-05:00', 5, 'web', 99, 0, '701')`).run(SHOP, ACT);
  db.prepare(`INSERT INTO lc_redact_queue (shop, kind, customer_id, order_ids) VALUES (?, 'customer', '705', '["5"]')`).run(SHOP);
  const { F, asked } = backfillShop();
  const r = await journeyBackfill(e, { shop: SHOP, act_id: ACT }, { token: 'tok', F, wait: noWait, from: '2026-10-01', to: '2026-10-10', now: () => Date.parse('2026-12-01T12:00:00Z') });
  assert.equal(r.orders, 2);
  assert.equal(r.added, 1);
  assert.equal(r.moments, 2);
  assert.equal(r.resume_after, undefined);
  const rows = db.prepare(`SELECT order_id, total, customer_id, created_at, journey_at IS NOT NULL AS j, order_index FROM p_shop_orders WHERE shop = ? ORDER BY order_id`).all(SHOP);
  assert.deepEqual(rows.map(x => x.order_id), ['1', '2']);
  assert.equal(rows[0].total, 99);                    // the webhook row kept as it was
  assert.equal(rows[1].customer_id, '702');           // the backfill row carries the customer id
  assert.equal(rows[1].created_at, '2026-10-06T10:00:00-05:00');
  assert.equal(rows[1].j, 1); assert.equal(rows[1].order_index, 1);
  assert.deepEqual(db.prepare(`SELECT DISTINCT order_id FROM lc_journey ORDER BY order_id`).all().map(x => x.order_id), ['1', '2']);
  const q = asked.find(a => a.query.includes('orders('));
  assert.match(q.variables.q, /created_at:>='2026-09-30T00:00:00Z' AND created_at:<'2026-10-12T00:00:00Z'/);
});

await check('customers/redact finds a backfilled order by its customer id alone (no orders_to_redact) and takes its journey too', async () => {
  const { db, env: e } = env();
  const { F } = backfillShop();
  await journeyBackfill(e, { shop: SHOP, act_id: ACT }, { token: 'tok', F, wait: noWait, from: '2026-10-01', to: '2026-10-10', now: () => Date.parse('2026-12-01T12:00:00Z') });
  db.prepare(`INSERT INTO lc_order (shop, order_id, act_id, day, created_ms) VALUES (?, '2', ?, '2026-10-06', 1)`).run(SHOP, ACT);
  await redactCustomer(e, SHOP, { shop_domain: SHOP, customer: { id: 702 }, orders_to_redact: [] });
  assert.equal(db.prepare(`SELECT COUNT(*) AS c FROM p_shop_orders WHERE order_id = '2'`).get().c, 0);
  assert.equal(db.prepare(`SELECT COUNT(*) AS c FROM lc_journey WHERE order_id = '2'`).get().c, 0);
  assert.equal(db.prepare(`SELECT COUNT(*) AS c FROM lc_order WHERE order_id = '2'`).get().c, 0);
  assert.equal(db.prepare(`SELECT COUNT(*) AS c FROM p_shop_orders WHERE order_id = '1'`).get().c, 1);
});

await check('journeyBackfill: a page cap answers resume_after, and the next call goes on from it', async () => {
  const { db, env: e } = env();
  const { F, asked } = backfillShop({ pages: 2 });
  const opts = { token: 'tok', F, wait: noWait, from: '2026-10-01', to: '2026-10-10', now: () => Date.parse('2026-12-01T12:00:00Z'), maxPages: 1 };
  const a = await journeyBackfill(e, { shop: SHOP, act_id: ACT }, opts);
  assert.equal(a.resume_after, 'c1');
  const b = await journeyBackfill(e, { shop: SHOP, act_id: ACT }, { ...opts, after: a.resume_after });
  assert.equal(b.resume_after, undefined);
  assert.equal(asked.filter(x => x.query.includes('orders(')).at(-1).variables.after, 'c1');
  assert.equal(db.prepare(`SELECT COUNT(*) AS c FROM p_shop_orders`).get().c, 3);   // 1, 2 and 5 (nothing redacted here)
  await assert.rejects(journeyBackfill(e, { shop: SHOP, act_id: ACT }, { ...opts, from: '2026-12-05', to: '2026-12-06' }), /future/);
});

await check('shopJourneyTick: reads journeys of unread web orders by id; a refusal holds the store for 24 hours', async () => {
  const { db, env: e } = env();
  const now = () => Date.parse('2026-12-01T12:00:00Z');
  await shopJourneyTick(e, { tokenFor: async () => 'tok', F: async () => reply({}), now, wait: noWait });   // tables
  db.prepare(`INSERT INTO p_shop_orders (shop, order_id, act_id, created_at, updated_ms, source_name, total, test) VALUES (?, '11', ?, '2026-11-28T10:00:00-06:00', 1, 'web', 10, 0)`).run(SHOP, ACT);
  let calls = 0;
  const ok = async (url, init) => { calls++; const { variables } = JSON.parse(init.body);
    return reply({ nodes: variables.ids.map(id => ({ id, customerJourneySummary: summary([visit('2026-11-28T15:00:00Z')], 2) })) }); };
  const r = await shopJourneyTick(e, { tokenFor: async () => 'tok', F: ok, now, wait: noWait });
  assert.equal(r.calls, 1); assert.equal(calls, 1);
  const o = db.prepare(`SELECT journey_ready, order_index FROM p_shop_orders WHERE order_id = '11'`).get();
  assert.equal(o.journey_ready, 1); assert.equal(o.order_index, 2);
  db.prepare(`INSERT INTO p_shop_orders (shop, order_id, act_id, created_at, updated_ms, source_name, total, test) VALUES (?, '12', ?, '2026-11-29T10:00:00-06:00', 1, 'web', 10, 0)`).run(SHOP, ACT);
  const deny = async () => new Response(JSON.stringify({ errors: [{ message: 'Access denied for customerJourneySummary field.', extensions: { code: 'ACCESS_DENIED' } }] }));
  const d = await shopJourneyTick(e, { tokenFor: async () => 'tok', F: deny, now, wait: noWait });
  assert.match(d.stores[0].error, /protected customer data/);
  calls = 0;
  const again = await shopJourneyTick(e, { tokenFor: async () => 'tok', F: ok, now, wait: noWait });
  assert.equal(again.calls, 0); assert.equal(calls, 0);
});

await check('attrOrder and attrCoverage: one brand only, touches oldest first, per day counts by source', async () => {
  const { db, env: e } = env();
  await shopJourneyTick(e, { tokenFor: async () => 'tok', F: async () => reply({}), now: () => Date.now(), wait: noWait });   // tables
  const ins = db.prepare(`INSERT INTO p_shop_orders (shop, order_id, act_id, created_at, updated_ms, source_name, total, test) VALUES (?, ?, ?, ?, 1, 'web', 10, 0)`);
  ins.run(SHOP, '21', ACT, '2026-11-28T10:00:00-06:00'); ins.run(SHOP, '22', ACT, '2026-11-28T11:00:00-06:00'); ins.run(SHOP, '23', ACT, '2026-11-29T11:00:00-06:00');
  db.prepare(`INSERT INTO lc_order (shop, order_id, act_id, day, created_ms, join_via, touches, paid_touches, cross_device) VALUES (?, '21', ?, '2026-11-28', 1, 'pixel', 2, 1, 1)`).run(SHOP, ACT);
  db.prepare(`INSERT INTO lc_order (shop, order_id, act_id, day, created_ms, join_via, touches) VALUES (?, '22', ?, '2026-11-28', 1, 'none', 0)`).run(SHOP, ACT);
  const t = db.prepare(`INSERT INTO lc_touch (shop, order_id, seq, act_id, at_ms, via, channel, platform, ad_id) VALUES (?, '21', ?, ?, ?, ?, ?, ?, ?)`);
  t.run(SHOP, 2, ACT, 2000, 'pixel', 'direct', null, null); t.run(SHOP, 1, ACT, 1000, 'pixel', 'paid', 'meta', '120200000000000001');
  const o = await attrOrder(e, ACT, 'gid://shopify/Order/21');
  assert.deepEqual(o.touches.map(x => x.seq), [1, 2]);
  assert.equal(o.join_via, 'pixel'); assert.equal(o.order.shop, undefined);
  assert.equal(await attrOrder(e, 'brand_other', '21'), null);
  assert.equal(await attrOrder(e, ACT, '21; DROP TABLE'), null);
  const c = await attrCoverage(e, ACT, '2026-11-28', '2026-11-29');
  assert.deepEqual(c.days.map(d => [d.day, d.web_orders, d.joined, d.no_touch]), [['2026-11-28', 2, 1, 1], ['2026-11-29', 1, 0, 1]], 'review 14: a join_via none row is not joined');
  assert.equal(c.total.via.pixel, 1); assert.equal(c.total.via.none, 1); assert.equal(c.total.cross_device, 1); assert.equal(c.total.with_paid, 1);
  const all = await attrCoverage(e, 'all', '2026-11-28', '2026-11-29');
  assert.deepEqual(all.brands.map(b => [b.act_id, b.web_orders]), [[ACT, 3]]);
  assert.equal(all.total, undefined);
});

/* ---- review fixes ---- */
const webOrder = (db, id, createdAt) => db.prepare(`INSERT INTO p_shop_orders (shop, order_id, act_id, created_at, updated_ms, source_name, total, test) VALUES (?, ?, ?, ?, 1, 'web', 10, 0)`).run(SHOP, String(id), ACT, createdAt);
async function tickEnv() {
  const t = env();
  await shopJourneyTick(t.env, { tokenFor: async () => 'tok', F: async () => reply({}), now: () => Date.parse('2026-12-01T12:00:00Z'), wait: noWait });
  return t;
}
const byId = summaryOf => async (url, init) => { const { variables } = JSON.parse(init.body); return reply({ nodes: variables.ids.map(id => ({ id, customerJourneySummary: summaryOf(id) })) }); };

await check('review 3: an order answered with a null summary is stamped not ready, so the next pick moves on', async () => {
  const { db, env: e } = await tickEnv();
  for (let i = 0; i < 12; i++) webOrder(db, 300 + i, `2026-11-${String(10 + i).padStart(2, '0')}T10:00:00-06:00`);
  const asked = [];
  const F = async (url, init) => { const { variables } = JSON.parse(init.body); asked.push(variables.ids); return byId(() => null)(url, init); };
  const r = await shopJourneyTick(e, { tokenFor: async () => 'tok', F, now: () => Date.parse('2026-12-01T12:00:00Z'), wait: noWait, limit: 2 });
  assert.equal(r.calls, 2);
  assert.equal(asked[0].length, 10); assert.equal(asked[1].length, 2, 'the second call asks for the two left, not the same ten');
  assert.equal(db.prepare(`SELECT COUNT(*) AS c FROM p_shop_orders WHERE journey_at IS NOT NULL AND journey_ready = 0`).get().c, 12);
});

await check('review 13: a not-ready journey is asked again after 6 hours, not before', async () => {
  const { db, env: e } = await tickEnv();
  webOrder(db, 320, '2026-11-28T10:00:00-06:00');
  let calls = 0;
  const F = async (url, init) => { calls++; return byId(() => ({ ...summary([visit('2026-11-28T15:00:00Z')]), ready: false }))(url, init); };
  const at = h => () => Date.parse('2026-12-01T12:00:00Z') + h * 3600e3;
  await shopJourneyTick(e, { tokenFor: async () => 'tok', F, now: at(0), wait: noWait });
  assert.equal(calls, 1); assert.equal(db.prepare(`SELECT journey_ready FROM p_shop_orders WHERE order_id = '320'`).get().journey_ready, 0);
  await shopJourneyTick(e, { tokenFor: async () => 'tok', F, now: at(5), wait: noWait });
  assert.equal(calls, 1, 'not again within 6 hours');
  await shopJourneyTick(e, { tokenFor: async () => 'tok', F, now: at(7), wait: noWait });
  assert.equal(calls, 2, 'asked again after 6 hours');
});

await check('review 7: orders under 3 days old are read first, newest first, then the backlog oldest first; 12 calls an hour by default', async () => {
  const { db, env: e } = await tickEnv();
  for (let i = 0; i < 15; i++) webOrder(db, 400 + i, `2026-11-${String(1 + i).padStart(2, '0')}T10:00:00-06:00`);
  webOrder(db, 500, '2026-11-29T10:00:00-06:00'); webOrder(db, 501, '2026-11-30T10:00:00-06:00');
  const asked = [];
  const F = async (url, init) => { asked.push(JSON.parse(init.body).variables.ids.map(x => x.split('/').pop())); return byId(() => summary([]))(url, init); };
  const r = await shopJourneyTick(e, { tokenFor: async () => 'tok', F, now: () => Date.parse('2026-12-01T12:00:00Z'), wait: noWait, limit: 1 });
  assert.equal(r.calls, 1);
  assert.deepEqual(asked[0].slice(0, 3), ['501', '500', '400']);
  assert.equal(JOURNEY_TICK_CALLS, 12);
});

await check('review 9: the backfill skips a redacted customer\'s orders even when the redact named no orders', async () => {
  const { db, env: e } = env();
  await journeyBackfill(e, { shop: SHOP, act_id: ACT }, { token: 'tok', F: backfillShop().F, wait: noWait, from: '2026-10-01', to: '2026-10-02', now: () => Date.parse('2026-12-01T12:00:00Z') });
  db.prepare(`INSERT INTO lc_redact_queue (shop, kind, customer_id, order_ids) VALUES (?, 'customer', '702', NULL)`).run(SHOP);
  await journeyBackfill(e, { shop: SHOP, act_id: ACT }, { token: 'tok', F: backfillShop().F, wait: noWait, from: '2026-10-01', to: '2026-10-10', now: () => Date.parse('2026-12-01T12:00:00Z') });
  assert.equal(db.prepare(`SELECT COUNT(*) AS c FROM p_shop_orders WHERE order_id = '2'`).get().c, 0, 'customer 702 not written back');
  assert.equal(db.prepare(`SELECT COUNT(*) AS c FROM lc_journey WHERE order_id = '2'`).get().c, 0);
  assert.equal(db.prepare(`SELECT COUNT(*) AS c FROM p_shop_orders WHERE order_id = '1'`).get().c, 1);
});

await check('review 15: the data request export carries each order\'s journey rows too', async () => {
  const { db, env: e } = env();
  await journeyBackfill(e, { shop: SHOP, act_id: ACT }, { token: 'tok', F: backfillShop().F, wait: noWait, from: '2026-10-01', to: '2026-10-10', now: () => Date.parse('2026-12-01T12:00:00Z') });
  await dataRequest(e, SHOP, { customer: { id: 702 }, orders_requested: [], data_request: { id: 9 } });
  const ex = JSON.parse(db.prepare(`SELECT export_json FROM p_shop_data_requests ORDER BY id DESC`).get().export_json);
  const o = ex.orders.find(x => x.order_id === '2');
  assert.equal(o.journey.length, 1); assert.equal(o.journey[0].utm_source, 'facebook');
  assert.match(ex.visitor_data, /as journey/);
});

await check('review R2-2: a join batch that lands between the first join-row delete and the order delete is cleared too', async () => {
  const { db, env: e } = env();
  await journeyBackfill(e, { shop: SHOP, act_id: ACT }, { token: 'tok', F: backfillShop().F, wait: noWait, from: '2026-10-01', to: '2026-10-10', now: () => Date.parse('2026-12-01T12:00:00Z') });
  /* the race: right before redact deletes the order rows, a join writes lc_order and lc_touch for order 2 */
  let raced = false;
  const DB = { ...e.DB, prepare(sql) {
    if (!raced && /^DELETE FROM p_shop_orders/.test(sql)) {
      raced = true;
      db.exec(`INSERT INTO lc_order (shop, order_id, act_id, day, created_ms, vid) VALUES ('${SHOP}', '2', '${ACT}', '2026-10-06', 1, 'vrace')`);
      db.exec(`INSERT INTO lc_touch (shop, order_id, seq, act_id, at_ms, via) VALUES ('${SHOP}', '2', 1, '${ACT}', 1, 'pixel')`);
    }
    return e.DB.prepare(sql);
  } };
  await redactCustomer({ DB }, SHOP, { customer: { id: 702 }, orders_to_redact: [] });
  assert.ok(raced);
  assert.equal(db.prepare(`SELECT COUNT(*) AS c FROM lc_order WHERE order_id = '2'`).get().c, 0);
  assert.equal(db.prepare(`SELECT COUNT(*) AS c FROM lc_touch WHERE order_id = '2'`).get().c, 0);
});

console.log(`\n${n}/${total} passed`);
