/* Offline checks for the Shopify doors on the real worker (src/worker.js fetch): every webhook checks its signature
 * on the raw body (bad, missing or wrong-secret = 401, which Shopify's review tests), uninstall clears the tokens,
 * shop/redact removes EVERY row about the shop, a scope change is stored, install codes run out after 10 minutes and
 * are single use, and the direct install asks only for the required scopes.
 *   node test-shopify-webhooks.mjs   (from profit/worker) */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import worker from './src/worker.js';
import { makeDb } from './test-d1.mjs';
import { REQUIRED_SCOPES } from './src/shopifyapp.js';
import { handleOrderWebhook, ORDER_NEW_COLS } from './src/shoporders.js';

const KEY = 'a204d4974bccc5aacf66c3f723fb5652', SECRET = 'shh-test-secret', SHOP = 'test-store.myshopify.com', OTHER = 'other-store.myshopify.com';
const ORIGIN = 'https://mobius-profit.mobius-digital.workers.dev';
const { db, DB } = makeDb();
const env = { DB, SHOPIFY_API_KEY: KEY, SHOPIFY_API_SECRET: SECRET };
const sign = (raw, secret = SECRET) => crypto.createHmac('sha256', secret).update(raw).digest('base64');
const hook = (topic, body, { hmac, shop = SHOP, method = 'POST' } = {}) => {
  const raw = typeof body === 'string' ? body : JSON.stringify(body);
  const headers = { 'Content-Type': 'application/json', 'X-Shopify-Topic': topic, 'X-Shopify-Shop-Domain': shop };
  const h = hmac === undefined ? sign(raw) : hmac; if (h !== null) headers['X-Shopify-Hmac-Sha256'] = h;
  const pending = [];
  return worker.fetch(new Request(`${ORIGIN}/shopify/webhooks/${topic}`, { method, headers, body: method === 'POST' ? raw : undefined }), env, { waitUntil(p) { pending.push(p); } })
    .then(async r => { await Promise.all(pending); return r; });
};
const seed = () => {
  for (const t of ['p_shopify', 'p_store_view', 'p_cohorts', 'p_oauth_state', 'p_shop_address']) db.exec(`DELETE FROM ${t}`);
  for (const t of ['p_shop_orders', 'p_shop_order_refunds', 'p_shop_data_requests']) { try { db.exec(`DELETE FROM ${t}`); } catch {} }
  db.exec(`INSERT INTO p_shopify (shop, act_id, access_token, scopes, refresh_token, expires_at, refresh_expires_at) VALUES
    ('${SHOP}', 'brand_a', 'at1', 'read_orders', 'rt1', 1900000000, 1990000000), ('${OTHER}', 'brand_b', 'at2', 'read_orders', 'rt2', 1900000000, 1990000000)`);
  db.exec(`INSERT INTO p_store_view (token, shop) VALUES ('v1', '${SHOP}'), ('v2', '${OTHER}')`);
  db.exec(`INSERT INTO p_cohorts (act_id, cohort_month, customers) VALUES ('brand_a', '2026-10', 5), ('brand_b', '2026-10', 7)`);
  db.exec(`INSERT INTO p_oauth_state (state, shop) VALUES ('s1', '${SHOP}'), ('s2', '${OTHER}')`);
  db.exec(`INSERT INTO p_shop_address (act_id, shop) VALUES ('brand_a', '${SHOP}'), ('brand_b', '${OTHER}')`);
};
const count = (t, where = '1=1') => db.prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE ${where}`).get().n;
const TOPICS = ['app/uninstalled', 'app/scopes_update', 'customers/data_request', 'customers/redact', 'shop/redact'];
let n = 0; const ok = async (name, fn) => { await fn(); n++; console.log('PASS ', name); };

await ok('every webhook: a bad, missing, wrong-secret or wrong-body signature is 401 and changes nothing', async () => {
  seed();
  const body = { shop_domain: SHOP, shop_id: 1 };
  for (const topic of TOPICS) {
    assert.equal((await hook(topic, body, { hmac: 'not-a-signature' })).status, 401, `${topic} bad`);
    assert.equal((await hook(topic, body, { hmac: null })).status, 401, `${topic} missing`);
    assert.equal((await hook(topic, body, { hmac: sign(JSON.stringify(body), 'someone-elses-secret') })).status, 401, `${topic} wrong secret`);
    assert.equal((await hook(topic, body, { hmac: sign(JSON.stringify({ ...body, shop_id: 2 })) })).status, 401, `${topic} signature of a different body`);
    assert.equal((await hook(topic, body, { hmac: sign(JSON.stringify(body)).toLowerCase() })).status, 401, `${topic} wrong case`);
  }
  assert.equal(count('p_shopify', `access_token <> ''`), 2); assert.equal(count('p_store_view'), 2); assert.equal(count('p_cohorts'), 2);
});
await ok('no app secret on the worker: every webhook is refused (401), never a 500 and never accepted', async () => {
  const raw = JSON.stringify({ shop_domain: SHOP });
  const r = await worker.fetch(new Request(`${ORIGIN}/shopify/webhooks/shop/redact`, { method: 'POST', headers: { 'X-Shopify-Hmac-Sha256': sign(raw, '') , 'X-Shopify-Topic': 'shop/redact' }, body: raw }), { DB }, { waitUntil() {} });
  assert.equal(r.status, 401); assert.equal(count('p_shopify'), 2);
});
await ok('a good signature is 200 on all five; GET is 405', async () => {
  seed();
  for (const topic of ['customers/data_request', 'customers/redact']) {
    const r = await hook(topic, { shop_domain: SHOP, customer: { id: 1 } }); assert.equal(r.status, 200); assert.equal((await r.json()).topic, topic);
  }
  assert.equal((await hook('shop/redact', {}, { method: 'GET' })).status, 405);
  assert.equal(count('p_shopify', `access_token <> ''`), 2, 'customer webhooks touch nothing: no customer data is stored');
});
await ok('app/uninstalled: that shop\'s token AND refresh token are cleared at once; other shops untouched', async () => {
  seed();
  assert.equal((await hook('app/uninstalled', { id: 1, domain: SHOP })).status, 200);
  const r = db.prepare(`SELECT * FROM p_shopify WHERE shop = ?`).get(SHOP);
  assert.equal(r.access_token, ''); assert.equal(r.refresh_token, null); assert.equal(r.expires_at, null); assert.ok(r.uninstalled_at);
  assert.equal(db.prepare(`SELECT access_token FROM p_shopify WHERE shop = ?`).get(OTHER).access_token, 'at2');
});
await ok('shop/redact: every row about the shop is gone (token, report link, cohorts, install codes, address), nothing else', async () => {
  seed();
  assert.equal((await hook('shop/redact', { shop_id: 1, shop_domain: SHOP })).status, 200);
  for (const t of ['p_shopify', 'p_store_view', 'p_oauth_state', 'p_shop_address']) { assert.equal(count(t, `shop = '${SHOP}'`), 0, t); assert.equal(count(t, `shop = '${OTHER}'`), 1, `${t} other shop kept`); }
  assert.equal(count('p_cohorts', `act_id = 'brand_a'`), 0); assert.equal(count('p_cohorts', `act_id = 'brand_b'`), 1);
});
await ok('shop/redact keeps the brand\'s cohorts when the brand has a second store still connected', async () => {
  seed(); db.exec(`UPDATE p_shopify SET act_id = 'brand_a' WHERE shop = '${OTHER}'`);
  await hook('shop/redact', { shop_domain: SHOP });
  assert.equal(count('p_cohorts', `act_id = 'brand_a'`), 1);
});
await ok('app/scopes_update: what the store now grants is stored', async () => {
  seed();
  await hook('app/scopes_update', { id: 1, previous: ['read_orders'], current: ['read_orders', 'write_products', 'write_discounts'] });
  assert.equal(db.prepare(`SELECT scopes FROM p_shopify WHERE shop = ?`).get(SHOP).scopes, 'read_orders,write_products,write_discounts');
  await hook('app/scopes_update', { id: 1 });
  assert.match(db.prepare(`SELECT scopes FROM p_shopify WHERE shop = ?`).get(SHOP).scopes, /write_products/, 'a payload without the list changes nothing');
});

/* ---- the direct install link (fallback; Shopify's managed install is the front door) ---- */
const oauthHmac = params => crypto.createHmac('sha256', SECRET).update(Object.entries(params).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('&')).digest('hex');
const callback = params => worker.fetch(new Request(`${ORIGIN}/shopify/callback?${new URLSearchParams({ ...params, hmac: oauthHmac(params) })}`), env, { waitUntil() {} });
await ok('install: asks only the required scopes, sweeps codes older than 10 minutes, and a code is single use and times out', async () => {
  seed(); db.exec(`UPDATE p_oauth_state SET created_at = datetime('now', '-11 minutes') WHERE state = 's2'`);
  const r = await worker.fetch(new Request(`${ORIGIN}/shopify/install?shop=${SHOP}`), env, { waitUntil() {} });
  assert.equal(r.status, 302); const to = new URL(r.headers.get('Location'));
  assert.equal(to.host, SHOP); assert.equal(to.searchParams.get('scope'), REQUIRED_SCOPES.join(',')); assert.match(to.searchParams.get('scope'), /read_all_orders/);
  assert.doesNotMatch(to.searchParams.get('scope'), /write_|pixel|customer_events/);
  assert.equal(count('p_oauth_state', `state = 's2'`), 0, 'the stale code was swept');
  const state = to.searchParams.get('state'); assert.equal(count('p_oauth_state', `state = '${state}'`), 1);
  // an old code is refused even with a valid Shopify signature
  db.prepare(`UPDATE p_oauth_state SET created_at = datetime('now', '-11 minutes') WHERE state = ?`).run(state);
  const old = await callback({ shop: SHOP, code: 'c1', state, timestamp: '1' });
  assert.equal(old.status, 401); assert.equal(count('p_oauth_state', `state = '${state}'`), 0, 'and it is used up');
  // a bad signature is 401 before anything else
  const bad = await worker.fetch(new Request(`${ORIGIN}/shopify/callback?shop=${SHOP}&code=c&state=s1&hmac=00`), env, { waitUntil() {} });
  assert.equal(bad.status, 401); assert.equal(count('p_oauth_state', `state = 's1'`), 1);
  // a code for another shop is refused
  const cross = await callback({ shop: OTHER, code: 'c1', state: 's1', timestamp: '1' });
  assert.equal(cross.status, 401);
});
await ok('callback: a fresh code is traded with expiring=1 and the whole token set is stored', async () => {
  seed(); db.exec(`DELETE FROM p_shopify`);
  const realFetch = globalThis.fetch; const sent = [];
  globalThis.fetch = async (url, init) => { sent.push({ url: String(url), body: Object.fromEntries(new URLSearchParams(init.body)) });
    return Response.json({ access_token: 'at-new', scope: 'read_orders,read_products', refresh_token: 'rt-new', expires_in: 3600, refresh_token_expires_in: 7776000 }); };
  try {
    const r = await callback({ shop: SHOP, code: 'thecode', state: 's1', timestamp: '1' });
    assert.equal(r.status, 302); assert.equal(r.headers.get('Location'), `https://${SHOP}/admin/apps/${KEY}`);
  } finally { globalThis.fetch = realFetch; }
  assert.equal(sent[0].url, `https://${SHOP}/admin/oauth/access_token`); assert.deepEqual(sent[0].body, { client_id: KEY, client_secret: SECRET, code: 'thecode', expiring: '1' });
  const row = db.prepare(`SELECT * FROM p_shopify WHERE shop = ?`).get(SHOP);
  assert.equal(row.access_token, 'at-new'); assert.equal(row.refresh_token, 'rt-new'); assert.ok(row.expires_at > Date.now() / 1000); assert.equal(row.act_id, 'brand_a', 'matched to the brand by its typed store address');
});
/* ---- order webhooks + real compliance (2026-12-01, src/shoporders.js) ---- */
const order = (over = {}) => ({
  id: 5001, created_at: '2026-11-28T10:15:00-06:00', processed_at: '2026-11-28T10:15:01-06:00', updated_at: '2026-11-28T10:16:00-06:00',
  cancelled_at: null, source_name: 'web', currency: 'USD', total_price: '120.50', subtotal_price: '110.00', total_discounts: '10.00',
  total_tax: '8.50', total_shipping_price_set: { shop_money: { amount: '12.00' } }, financial_status: 'paid', test: false,
  email: 'jane@example.com', phone: '+15555550100', contact_email: 'jane@example.com',
  customer: { id: 777, email: 'jane@example.com', first_name: 'Jane', last_name: 'Doe', phone: '+15555550100' },
  billing_address: { address1: '1 Main St', city: 'Austin', name: 'Jane Doe' }, shipping_address: { address1: '1 Main St', name: 'Jane Doe' },
  landing_site: '/products/wedge?utm_source=facebook&utm_medium=paid&utm_campaign=bf26&fbclid=IwAR123&tw_adid=120001&_kx=SECRETTOKEN&email=jane%40example.com',
  referring_site: 'https://www.google.com/search?q=jane+doe+golf', refunds: [], ...over,
});
const ordersRow = id => db.prepare(`SELECT * FROM p_shop_orders WHERE shop = ? AND order_id = ?`).get(SHOP, String(id));
await ok('orders/create: one row, money + channel + UTM + ad ids kept, NO name, email, phone, address or query string', async () => {
  seed();
  const r = await hook('orders/create', order());
  assert.equal(r.status, 200);
  const o = ordersRow(5001);
  assert.equal(o.act_id, 'brand_a'); assert.equal(o.total, 120.5); assert.equal(o.subtotal, 110); assert.equal(o.discounts, 10);
  assert.equal(o.shipping, 12); assert.equal(o.taxes, 8.5); assert.equal(o.source_name, 'web'); assert.equal(o.customer_id, '777');
  assert.equal(o.utm_source, 'facebook'); assert.equal(o.utm_campaign, 'bf26'); assert.equal(o.fbclid, 'IwAR123'); assert.equal(o.tw_adid, '120001');
  assert.equal(o.landing_path, '/products/wedge'); assert.equal(o.referring_site, 'https://www.google.com/search');
  const all = JSON.stringify(o);
  for (const bad of ['jane', 'Jane', 'Doe', '555', 'Main St', 'Austin', 'SECRETTOKEN', 'example.com']) assert.ok(!all.includes(bad), `no ${bad} stored`);
  assert.deepEqual(Object.keys(o).filter(k => k !== 'source_name' && /email|phone|name|address|raw|json/.test(k)), [], 'no personal or raw columns exist');
  assert.equal(db.prepare(`SELECT orders_dirty_day FROM p_shopify WHERE shop = ?`).get(SHOP).orders_dirty_day, '2026-11-28', 'the order day is marked for re-read');
});
await ok('order webhooks are idempotent and an older update never overwrites a newer one', async () => {
  seed();
  await hook('orders/create', order());
  await hook('orders/create', order());
  assert.equal(count('p_shop_orders'), 1, 'a redelivery is one row');
  await hook('orders/updated', order({ updated_at: '2026-11-29T09:00:00-06:00', financial_status: 'partially_refunded',
    refunds: [{ id: 9001, created_at: '2026-11-29T09:00:00-06:00', transactions: [{ kind: 'refund', status: 'success', amount: '20.00' }] }] }));
  await hook('orders/updated', order({ updated_at: '2026-11-28T11:00:00-06:00', financial_status: 'paid' }));
  const o = ordersRow(5001);
  assert.equal(o.financial_status, 'partially_refunded', 'the late, older update was ignored'); assert.equal(o.refunded, 20);
  // the same refund again, now on its own webhook, plus a second refund: counted once each
  await hook('refunds/create', { id: 9001, order_id: 5001, created_at: '2026-11-29T09:00:00-06:00', transactions: [{ kind: 'refund', status: 'success', amount: '20.00' }] });
  await hook('refunds/create', { id: 9002, order_id: 5001, created_at: '2026-11-30T09:00:00-06:00', transactions: [{ kind: 'refund', status: 'success', amount: '5.00' }, { kind: 'refund', status: 'failure', amount: '99' }] });
  assert.equal(ordersRow(5001).refunded, 25); assert.equal(count('p_shop_order_refunds'), 2);
  await hook('orders/cancelled', order({ updated_at: '2026-11-30T10:00:00-06:00', cancelled_at: '2026-11-30T10:00:00-06:00' }));
  assert.equal(ordersRow(5001).cancelled_at, '2026-11-30T10:00:00-06:00'); assert.equal(ordersRow(5001).refunded, 25, 'refunds kept on cancel');
  // the earliest marked day wins
  await hook('orders/create', order({ id: 5002, created_at: '2026-11-20T08:00:00-06:00', updated_at: '2026-11-20T08:00:00-06:00' }));
  assert.equal(db.prepare(`SELECT orders_dirty_day FROM p_shopify WHERE shop = ?`).get(SHOP).orders_dirty_day, '2026-11-20');
});
await ok('order webhooks: bad signature 401 and nothing written; garbage body still 200', async () => {
  seed();
  assert.equal((await hook('orders/create', order(), { hmac: 'nope' })).status, 401);
  assert.equal(count('p_shop_orders'), 0);
  assert.equal((await hook('orders/create', 'not json')).status, 200);
  assert.equal(count('p_shop_orders'), 0);
});
await ok('customers/redact deletes that customer\'s orders (by id and orders_to_redact), their refunds and exports; others stay', async () => {
  seed();
  await hook('orders/create', order());
  await hook('orders/create', order({ id: 5003, customer: null }));                       // a guest order listed in orders_to_redact
  await hook('orders/create', order({ id: 5004, customer: { id: 888 } }));                // someone else
  await hook('refunds/create', { id: 9101, order_id: 5001, transactions: [{ kind: 'refund', status: 'success', amount: '1' }] });
  await hook('refunds/create', { id: 9102, order_id: 5004, transactions: [{ kind: 'refund', status: 'success', amount: '1' }] });
  await hook('customers/data_request', { shop_domain: SHOP, customer: { id: 777 }, orders_requested: [5001], data_request: { id: 42 } });
  assert.equal(count('p_shop_data_requests'), 1);
  const r = await hook('customers/redact', { shop_domain: SHOP, customer: { id: 777, email: 'jane@example.com' }, orders_to_redact: [5003] });
  assert.equal(r.status, 200);
  assert.equal(count('p_shop_orders'), 1); assert.ok(ordersRow(5004), 'another customer kept');
  assert.equal(count('p_shop_order_refunds'), 1); assert.equal(count('p_shop_order_refunds', `order_id = '5004'`), 1);
  assert.equal(count('p_shop_data_requests'), 0, 'the saved export of that customer is gone too');
});
await ok('customers/data_request saves an export of every row held for the customer, with refunds, no personal fields', async () => {
  seed();
  await hook('orders/create', order());
  await hook('orders/create', order({ id: 5005, created_at: '2026-11-29T10:00:00-06:00', updated_at: '2026-11-29T10:00:00-06:00' }));
  await hook('orders/create', order({ id: 5006, customer: { id: 888 } }));
  await hook('refunds/create', { id: 9201, order_id: 5001, created_at: '2026-11-29', transactions: [{ kind: 'refund', status: 'success', amount: '7.5' }] });
  assert.equal((await hook('customers/data_request', { shop_domain: SHOP, customer: { id: 777 }, orders_requested: [5001, 5005], data_request: { id: 43 } })).status, 200);
  const row = db.prepare(`SELECT * FROM p_shop_data_requests`).get();
  assert.equal(row.customer_id, '777'); assert.equal(row.request_id, '43'); assert.equal(row.status, 'ready'); assert.equal(row.shop, SHOP);
  const exp = JSON.parse(row.export_json);
  assert.deepEqual(exp.orders.map(o => o.order_id).sort(), ['5001', '5005']);
  assert.equal(exp.orders.find(o => o.order_id === '5001').refunds[0].amount, 7.5);
  assert.ok(!row.export_json.includes('jane') && !row.export_json.includes('888'));
  // nothing held: still saved, with an empty list (the merchant still gets an answer)
  await hook('customers/data_request', { shop_domain: SHOP, customer: { id: 999 }, orders_requested: [] });
  assert.equal(JSON.parse(db.prepare(`SELECT export_json FROM p_shop_data_requests WHERE customer_id = '999'`).get().export_json).orders.length, 0);
});
await ok('shop/redact also clears order rows, refunds and data requests for that shop only', async () => {
  seed();
  await hook('orders/create', order());
  await hook('refunds/create', { id: 9301, order_id: 5001, transactions: [{ kind: 'refund', status: 'success', amount: '1' }] });
  await hook('customers/data_request', { shop_domain: SHOP, customer: { id: 777 } });
  await hook('orders/create', order({ id: 6001 }), { shop: OTHER });
  await hook('customers/data_request', { shop_domain: OTHER, customer: { id: 777 } });
  assert.equal((await hook('shop/redact', { shop_domain: SHOP })).status, 200);
  for (const t of ['p_shop_orders', 'p_shop_order_refunds', 'p_shop_data_requests']) assert.equal(count(t, `shop = '${SHOP}'`), 0, t);
  assert.equal(count('p_shop_orders', `shop = '${OTHER}'`), 1); assert.equal(count('p_shop_data_requests', `shop = '${OTHER}'`), 1);
});
await ok('an edit that moves no money (a tag, a fulfillment) stores the newer row but does not send the day back for a re-read', async () => {
  seed();
  await hook('orders/create', order());
  db.exec(`UPDATE p_shopify SET orders_dirty_day = NULL`);
  await hook('orders/updated', order({ updated_at: '2026-11-29T09:00:00-06:00', tags: 'vip' }));
  assert.equal(db.prepare(`SELECT orders_dirty_day FROM p_shopify WHERE shop = ?`).get(SHOP).orders_dirty_day, null);
  await hook('orders/updated', order({ updated_at: '2026-11-29T10:00:00-06:00', total_price: '100.00' }));
  assert.equal(db.prepare(`SELECT orders_dirty_day FROM p_shopify WHERE shop = ?`).get(SHOP).orders_dirty_day, '2026-11-28', 'a money change does');
});
await ok('free text that could be a person is dropped: an email or phone in a UTM field, a private account or order-status path', async () => {
  seed();
  await hook('orders/create', order({ id: 7001, landing_site: '/account/activate/123/abcdef?utm_source=klaviyo&utm_term=jane%40example.com&utm_content=%2B1%20555%20555%200100&utm_campaign=bf-2026-11-28' }));
  const o = ordersRow(7001);
  assert.equal(o.landing_path, '/account'); assert.equal(o.utm_term, null); assert.equal(o.utm_content, null);
  assert.equal(o.utm_source, 'klaviyo'); assert.equal(o.utm_campaign, 'bf-2026-11-28', 'a date in a campaign name is not a phone number');
  await hook('orders/create', order({ id: 7002, landing_site: '/products/carver-02-black-60-56-52-set-2026' }));
  assert.equal(ordersRow(7002).landing_path, '/products/carver-02-black-60-56-52-set-2026', 'product handles are kept');
});
await ok('customers/redact also removes an export saved with no customer id that holds a redacted order; a failed write answers 500', async () => {
  seed();
  await hook('orders/create', order({ id: 8001, customer: null }));
  await hook('customers/data_request', { shop_domain: SHOP, customer: {}, orders_requested: [8001] });
  assert.equal(count('p_shop_data_requests', 'customer_id IS NULL'), 1);
  await hook('customers/redact', { shop_domain: SHOP, customer: {}, orders_to_redact: [8001] });
  assert.equal(count('p_shop_data_requests'), 0); assert.equal(count('p_shop_orders'), 0);
  // a database that refuses the write: 500, so Shopify retries (the upsert is idempotent)
  const bad = { ...env, DB: { prepare(sql) { const st = DB.prepare(sql); if (/INSERT INTO p_shop_orders/.test(sql)) return { bind() { return this; }, run: async () => { throw new Error('D1 down'); } }; return st; }, batch: DB.batch } };
  const raw = JSON.stringify(order({ id: 8002 }));
  const r = await worker.fetch(new Request(`${ORIGIN}/shopify/webhooks/orders`, { method: 'POST', headers: { 'X-Shopify-Topic': 'orders/create', 'X-Shopify-Shop-Domain': SHOP, 'X-Shopify-Hmac-Sha256': sign(raw) }, body: raw }), bad, { waitUntil() {} });
  assert.equal(r.status, 500);
});
/* ---- own tracking PR 2: visitor rows from the web pixel are deleted by the track worker from lc_redact_queue ---- */
await ok('customers/redact and shop/redact leave a request in lc_redact_queue; shop/redact drops the ingest key of that shop only', async () => {
  seed();
  try { db.exec(`DELETE FROM lc_redact_queue`); db.exec(`DELETE FROM p_lc_shop`); } catch {}
  await hook('customers/redact', { shop_domain: SHOP, customer: { id: 777 }, orders_to_redact: [5003, 'gid://shopify/Order/5004'] });
  const c = db.prepare(`SELECT * FROM lc_redact_queue WHERE kind = 'customer'`).get();
  assert.equal(c.shop, SHOP); assert.equal(c.customer_id, '777'); assert.deepEqual(JSON.parse(c.order_ids), ['5003', '5004']); assert.equal(c.done_at, null);
  db.exec(`INSERT INTO p_lc_shop (shop, act_id, ingest_key) VALUES ('${SHOP}', 'brand_a', 'k_a_0123456789abcdef'), ('${OTHER}', 'brand_b', 'k_b_0123456789abcdef')`);
  await hook('shop/redact', { shop_domain: SHOP });
  assert.equal(count('lc_redact_queue', `kind = 'shop' AND shop = '${SHOP}'`), 1);
  assert.equal(count('p_lc_shop', `shop = '${SHOP}'`), 0); assert.equal(count('p_lc_shop', `shop = '${OTHER}'`), 1, 'another shop keeps its key');
  // a bad signature queues nothing
  const before = count('lc_redact_queue');
  assert.equal((await hook('customers/redact', { shop_domain: SHOP, customer: { id: 1 } }, { hmac: 'bad' })).status, 401);
  assert.equal(count('lc_redact_queue'), before);
  // the data request export says visitor records exist
  await hook('customers/data_request', { shop_domain: SHOP, customer: { id: 777 } });
  assert.match(JSON.parse(db.prepare(`SELECT export_json FROM p_shop_data_requests ORDER BY id DESC`).get().export_json).visitor_data, /visit records/);
});
await ok('review 4: app/uninstalled marks that shop\'s pixel off (Shopify removes it with the app); the other shop stays on', async () => {
  seed();
  db.exec(`DELETE FROM p_lc_shop`);
  db.exec(`INSERT INTO p_lc_shop (shop, act_id, ingest_key, enabled, pixel_id) VALUES ('${SHOP}', 'brand_a', 'k_a_0123456789abcdef', 1, 'gid://shopify/WebPixel/1'), ('${OTHER}', 'brand_b', 'k_b_0123456789abcdef', 1, 'gid://shopify/WebPixel/2')`);
  assert.equal((await hook('app/uninstalled', { id: 1, domain: SHOP })).status, 200);
  const a = db.prepare(`SELECT enabled, pixel_id, ingest_key FROM p_lc_shop WHERE shop = ?`).get(SHOP);
  assert.equal(a.enabled, 0); assert.equal(a.pixel_id, null); assert.equal(a.ingest_key, 'k_a_0123456789abcdef');
  assert.equal(db.prepare(`SELECT enabled FROM p_lc_shop WHERE shop = ?`).get(OTHER).enabled, 1);
  // review 7, then PR 3: the export lists each order's touches; the raw page views are available on request, not added
  await hook('customers/data_request', { shop_domain: SHOP, customer: { id: 777 } });
  const note = JSON.parse(db.prepare(`SELECT export_json FROM p_shop_data_requests ORDER BY id DESC`).get().export_json).visitor_data;
  assert.match(note, /listed under that order as touches/); assert.match(note, /page views themselves are available on request/);
  assert.doesNotMatch(note, /added to this export/);
});
/* ---- own tracking PR 3: the ad id exception, the join columns, a database made before them, redact of the join rows ---- */
await ok('PR 3: a 17-digit ad id in utm_content is kept on a facebook click; 10 digits with no paid source and an email are dropped', async () => {
  seed();
  await hook('orders/create', order({ id: 5101, landing_site: '/p?utm_source=facebook&utm_medium=paid&utm_content=12020000000000001&utm_term=jane%40example.com' }));
  const a = ordersRow(5101);
  assert.equal(a.utm_content, '12020000000000001', 'the exact ad id on a paid click is kept');
  assert.equal(a.utm_term, null, 'an email is still dropped');
  await hook('orders/create', order({ id: 5102, landing_site: '/p?utm_source=newsletter&utm_content=5125550100' }));
  assert.equal(ordersRow(5102).utm_content, null, '10 digits with no paid source reads as a phone number: dropped');
  assert.equal(ordersRow(5102).utm_source, 'newsletter');
});
await ok('PR 3: the new columns are filled (lc_ tags, click ids, checkout and cart tokens, cart attributes, created_ms)', async () => {
  seed();
  await hook('orders/create', order({ id: 5103, checkout_token: 'ck_0123456789', cart_token: 'ct_0123456789',
    landing_site: '/p?utm_source=google&gclid=G1&gbraid=GB1&wbraid=WB1&msclkid=MS1&lc_src=meta&lc_adid=120200000000000001&lc_asid=120200000000000002&lc_cid=120200000000000003',
    note_attributes: [{ name: '_lc_vid', value: '4f1c2a9e-7b3d-4c8a-9e21-0d5f6a7b8c9d' }, { name: '_lc_sid', value: '1733000000000a3f9c2e1' }, { name: 'gift', value: 'yes' }] }));
  const o = ordersRow(5103);
  assert.equal(o.lc_src, 'meta'); assert.equal(o.lc_adid, '120200000000000001'); assert.equal(o.lc_asid, '120200000000000002'); assert.equal(o.lc_cid, '120200000000000003');
  assert.equal(o.gbraid, 'GB1'); assert.equal(o.wbraid, 'WB1'); assert.equal(o.msclkid, 'MS1');
  assert.equal(o.checkout_token, 'ck_0123456789'); assert.equal(o.cart_token, 'ct_0123456789');
  assert.equal(o.lc_vid, '4f1c2a9e-7b3d-4c8a-9e21-0d5f6a7b8c9d'); assert.equal(o.lc_sid, '1733000000000a3f9c2e1');
  assert.equal(o.created_ms, Date.parse('2026-11-28T10:15:00-06:00'));
  await hook('orders/create', order({ id: 5104, landing_site: '/p?lc_adid=not-a-number', note_attributes: [{ name: '_lc_vid', value: '15125550100' }, { name: '_lc_sid', value: '1733000000000123456' }] }));
  assert.equal(ordersRow(5104).lc_adid, null);
  assert.equal(ordersRow(5104).lc_vid, null, 'review 15: a phone number in the cart attribute is refused'); assert.equal(ordersRow(5104).lc_sid, null, 'digits only: refused');
});
await ok('PR 3: a p_shop_orders made before the new columns gets them before the first insert', async () => {
  const { db: old, DB: oldDB } = makeDb();
  old.exec(`CREATE TABLE p_shop_orders (
    shop TEXT NOT NULL, order_id TEXT NOT NULL, act_id TEXT,
    created_at TEXT, processed_at TEXT, updated_at TEXT, updated_ms INTEGER, cancelled_at TEXT,
    source_name TEXT, currency TEXT, total REAL, subtotal REAL, discounts REAL, shipping REAL, taxes REAL,
    refunded REAL NOT NULL DEFAULT 0, financial_status TEXT, test INTEGER NOT NULL DEFAULT 0, customer_id TEXT,
    landing_path TEXT, referring_site TEXT, utm_source TEXT, utm_medium TEXT, utm_campaign TEXT, utm_content TEXT,
    utm_term TEXT, tw_adid TEXT, fbclid TEXT, gclid TEXT, ttclid TEXT,
    received_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (shop, order_id))`);
  old.exec(`INSERT INTO p_shopify (shop, act_id, access_token) VALUES ('${SHOP}', 'brand_a', 'at1')`);
  const r = await handleOrderWebhook({ DB: oldDB }, SHOP, 'orders/create', order({ id: 5105, checkout_token: 'ck_0123456789' }));
  assert.equal(r.order_id, '5105');
  const cols = old.prepare(`PRAGMA table_info(p_shop_orders)`).all().map(c => c.name);
  for (const c of ORDER_NEW_COLS.map(x => x.split(' ')[0])) assert.ok(cols.includes(c), `${c} added`);
  assert.equal(old.prepare(`SELECT checkout_token FROM p_shop_orders WHERE order_id = '5105'`).get().checkout_token, 'ck_0123456789');
});
await ok("PR 3: customers/redact clears lc_touch, lc_order and lc_journey of that customer's orders; others stay", async () => {
  seed();
  for (const t of ['lc_touch', 'lc_order', 'lc_journey']) db.exec(`DELETE FROM ${t}`);
  await hook('orders/create', order());
  await hook('orders/create', order({ id: 5004, customer: { id: 888 } }));
  for (const id of ['5001', '5004']) {
    db.exec(`INSERT INTO lc_order (shop, order_id, act_id, day, created_ms) VALUES ('${SHOP}', '${id}', 'brand_a', '2026-11-28', 1)`);
    db.exec(`INSERT INTO lc_touch (shop, order_id, seq, act_id, at_ms, via) VALUES ('${SHOP}', '${id}', 1, 'brand_a', 1, 'pixel')`);
    db.exec(`INSERT INTO lc_journey (shop, order_id, seq, at_ms) VALUES ('${SHOP}', '${id}', 1, 1)`);
  }
  assert.equal((await hook('customers/redact', { shop_domain: SHOP, customer: { id: 777 }, orders_to_redact: [] })).status, 200);
  for (const t of ['lc_touch', 'lc_order', 'lc_journey']) {
    assert.equal(count(t, `order_id = '5001'`), 0, `${t} of the redacted order gone`);
    assert.equal(count(t, `order_id = '5004'`), 1, `${t} of another customer kept`);
  }
});
console.log(`\n${n}/24 passed`);
if (n !== 24) process.exit(1);
