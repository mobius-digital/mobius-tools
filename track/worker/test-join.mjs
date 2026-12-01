/* Own tracking PR 3: the order join (src/join.js).  node test-join.mjs
 * Two D1s over node:sqlite (test-d1.mjs): PX with visitor rows, DB with p_shop_orders, lc_journey, lc_order, lc_touch. */
import assert from 'node:assert/strict';
import { makeEnv } from './test-d1.mjs';
import { ATTR_DDL, mergeTouches, touchesFromJourney, touchFromLanding, joinOrders, joinTick, candidates, resolveAdByName,
  SAME_VISIT_MS, _resetAttr } from './src/join.js';
import { ATTR_DDL as PROFIT_ATTR_DDL } from '../../profit/worker/src/shoporders.js';

let n = 0, total = 0;
async function check(name, fn) {
  total++;
  try { await fn(); n++; console.log('PASS ', name); } catch (e) { console.log('FAIL ', name, '\n      ', e?.stack || e); process.exitCode = 1; }
}
const SHOP = 'demo-store.myshopify.com', ACT = 'brand_demo', META = '111222333';
const NOW = Date.parse('2026-11-30T18:00:00Z');
const H = 3600e3;

function setup({ emailMatch = 0 } = {}) {
  _resetAttr();
  const { px, shared, env } = makeEnv();
  shared.prepare(`INSERT INTO p_shopify (shop, act_id, access_token) VALUES (?, ?, 't')`).run(SHOP, ACT);
  shared.prepare(`INSERT INTO p_lc_shop (shop, act_id, ingest_key, email_match, tz) VALUES (?, ?, 'k_0123456789abcdef', ?, 'America/Chicago')`).run(SHOP, ACT, emailMatch);
  shared.prepare(`INSERT INTO connections (id, brand_id, kind, external_id) VALUES ('c1', ?, 'meta', ?)`).run(ACT, META);
  const order = (id, ms, extra = {}) => {
    const cols = { shop: SHOP, order_id: String(id), act_id: ACT, created_at: new Date(ms - 6 * H).toISOString().slice(0, 19) + '-06:00', created_ms: ms,
      updated_ms: ms, source_name: 'web', total: 80, test: 0,
      received_at: new Date(ms).toISOString().slice(0, 19).replace('T', ' '), ...extra };   // the webhook came when the order did
    const k = Object.keys(cols);
    shared.prepare(`INSERT INTO p_shop_orders (${k.join(', ')}) VALUES (${k.map(() => '?').join(', ')})`).run(...Object.values(cols));
  };
  const session = (sid, vid, ms, extra = {}) => {
    const cols = { shop: SHOP, sid, vid, start_ms: ms, last_ms: ms, day: new Date(ms).toISOString().slice(0, 10), channel: 'direct', ...extra };
    const k = Object.keys(cols);
    px.prepare(`INSERT INTO lc_session (${k.join(', ')}) VALUES (${k.map(() => '?').join(', ')})`).run(...Object.values(cols));
  };
  const event = (id, name, vid, ms, extra = {}) => {
    const cols = { shop: SHOP, event_id: id, name, at_ms: ms, day: new Date(ms).toISOString().slice(0, 10), vid, sid: 's_' + vid, ...extra };
    const k = Object.keys(cols);
    px.prepare(`INSERT INTO lc_event (${k.join(', ')}) VALUES (${k.map(() => '?').join(', ')})`).run(...Object.values(cols));
  };
  const link = (type, value, vid) => px.prepare(`INSERT INTO lc_id_link (shop, key_type, key_value, vid, first_ms, last_ms) VALUES (?, ?, ?, ?, 1, 1)`).run(SHOP, type, value, vid);
  const journey = (orderId, seq, ms, extra = {}) => {
    const cols = { shop: SHOP, order_id: String(orderId), seq, at_ms: ms, ...extra };
    const k = Object.keys(cols);
    shared.prepare(`INSERT INTO lc_journey (${k.join(', ')}) VALUES (${k.map(() => '?').join(', ')})`).run(...Object.values(cols));
  };
  const touches = id => shared.prepare(`SELECT * FROM lc_touch WHERE shop = ? AND order_id = ? ORDER BY seq`).all(SHOP, String(id));
  const lcOrder = id => shared.prepare(`SELECT * FROM lc_order WHERE shop = ? AND order_id = ?`).get(SHOP, String(id));
  return { px, shared, env, order, session, event, link, journey, touches, lcOrder };
}
const metaClick = { channel: 'paid', platform: 'meta', campaign_id: '1201', adset_id: '1202', ad_id: '1203', click_id_type: 'fbclid', click_id: 'SECRETCLICKVALUE' };

await check('ATTR_DDL in the track worker is the same text as the profit worker\'s', () => {
  assert.deepEqual(ATTR_DDL, PROFIT_ATTR_DDL);
});

await check('mergeTouches: a journey moment within 5 minutes of a session on the same platform is the same visit; oldest first', () => {
  const s = { at_ms: 1000, via: 'pixel', platform: 'meta', channel: 'paid', sid: 'a' };
  const j1 = { at_ms: 1000 + SAME_VISIT_MS, via: 'shopify_journey', platform: 'meta', channel: 'paid' };
  const j2 = { at_ms: 500, via: 'shopify_journey', platform: 'google', channel: 'paid' };
  const out = mergeTouches({ sessions: [s], journey: [j1, j2] });
  assert.deepEqual(out.map(t => [t.seq, t.via, t.platform]), [[1, 'shopify_journey', 'google'], [2, 'pixel', 'meta']]);
});

await check('mergeTouches: the landing fills the last touch\'s ad id on the same visit, else it is its own touch', () => {
  const last = { at_ms: 10 * H, via: 'shopify_journey', platform: 'meta', channel: 'organic_social', ad_id: null };
  const landing = { at_ms: 11 * H, via: 'landing_site', platform: 'meta', channel: 'paid', ad_id: '999', adset_id: '998', campaign_id: '997' };
  const a = mergeTouches({ journey: [{ ...last }], landing: { ...landing }, orderMs: 11 * H });
  assert.equal(a.length, 1); assert.equal(a[0].ad_id, '999'); assert.equal(a[0].channel, 'paid');
  const b = mergeTouches({ journey: [{ ...last }], landing: { ...landing }, orderMs: 40 * H });
  assert.equal(b.length, 2);
});

await check('touchesFromJourney and touchFromLanding: an ad id in utm_content on a paid source; direct has no platform', () => {
  const [t] = touchesFromJourney([{ at_ms: 1, utm_source: 'facebook', utm_medium: 'paid', utm_content: '120200000000000001' }]);
  assert.equal(t.platform, 'meta'); assert.equal(t.ad_id, '120200000000000001');
  const [d] = touchesFromJourney([{ at_ms: 1, source_type: 'DIRECT' }]);
  assert.equal(d.channel, 'direct'); assert.equal(d.platform, null);
  assert.equal(touchFromLanding({ created_ms: 5 }), null);
});

await check('pixel join: the buying visitor\'s sessions in 90 days, the click id type only (never its value), rerun converges', async () => {
  const t = setup();
  const oms = NOW - 2 * H;
  t.order(1, oms, { checkout_token: 'ck1' });
  t.session('s1', 'v1', oms - 3 * 864e5, metaClick);
  t.session('s2', 'v1', oms - 30 * 60e3);
  t.session('s_old', 'v1', oms - 100 * 864e5, metaClick);
  t.event('e1', 'checkout_completed', 'v1', oms, { order_id: '1' });
  const r = await joinOrders(t.env, { shop: SHOP, now: NOW });
  assert.equal(r.orders, 1);
  const o = t.lcOrder(1);
  assert.equal(o.join_via, 'pixel'); assert.equal(o.vid, 'v1'); assert.equal(o.touches, 2); assert.equal(o.paid_touches, 1); assert.equal(o.day, new Date(oms - 6 * H).toISOString().slice(0, 10));
  const tt = t.touches(1);
  assert.deepEqual(tt.map(x => [x.seq, x.sid, x.ad_id]), [[1, 's1', '1203'], [2, 's2', null]]);
  assert.equal(tt[0].click_id_type, 'fbclid');
  assert.ok(!JSON.stringify(t.shared.prepare(`SELECT * FROM lc_touch`).all()).includes('SECRETCLICKVALUE'));
  await joinOrders(t.env, { shop: SHOP, now: NOW });
  assert.equal(t.touches(1).length, 2);
  assert.equal(t.shared.prepare(`SELECT COUNT(*) AS c FROM lc_order`).get().c, 1);
});

await check('checkout_token and cart_attr joins when no checkout_completed event came', async () => {
  const t = setup();
  t.order(2, NOW - H, { checkout_token: 'ck2' });
  t.event('e2', 'checkout_started', 'v2', NOW - 2 * H, { checkout_token: 'ck2' });
  t.session('s3', 'v2', NOW - 2 * H);
  t.order(3, NOW - H, { lc_vid: 'v3' });
  t.session('s4', 'v3', NOW - 5 * H, metaClick);
  await joinOrders(t.env, { shop: SHOP, now: NOW });
  assert.equal(t.lcOrder(2).join_via, 'checkout_token');
  assert.equal(t.lcOrder(3).join_via, 'cart_attr');
  assert.equal(t.touches(3)[0].via, 'cart_attr');
});

await check('person: a phone visit of the same customer is cross device; the same browser (client id) keeps the buying source', async () => {
  const t = setup();
  const oms = NOW - H;
  t.order(4, oms, { customer_id: '555' });
  t.event('e4', 'checkout_completed', 'v4', oms, { order_id: '4' });
  t.session('s5', 'v4', oms - 10 * 60e3);
  t.link('client_id', 'cl1', 'v4');
  t.link('client_id', 'cl1', 'v4b'); t.session('s6', 'v4b', oms - 8 * 864e5);
  t.link('customer_id', '555', 'v_phone'); t.session('s7', 'v_phone', oms - 2 * 864e5, metaClick);
  t.link('email_h', 'h1', 'v4'); t.link('email_h', 'h1', 'v_mail'); t.session('s8', 'v_mail', oms - 864e5);
  await joinOrders(t.env, { shop: SHOP, now: NOW });
  const tt = t.touches(4);
  const by = Object.fromEntries(tt.map(x => [x.sid, x]));
  assert.equal(by.s6.via, 'pixel'); assert.equal(by.s6.cross_device, 0);
  assert.equal(by.s7.via, 'person'); assert.equal(by.s7.cross_device, 1);
  assert.equal(by.s8, undefined);     // email matching is off for this store
  assert.equal(t.lcOrder(4).cross_device, 1); assert.equal(t.lcOrder(4).join_via, 'pixel');
});

await check('email matching flag on: the email hash links another visitor; an order known only through a person joins as person', async () => {
  const t = setup({ emailMatch: 1 });
  const oms = NOW - H;
  t.order(5, oms, { lc_vid: 'v5' });
  t.link('email_h', 'h5', 'v5'); t.link('email_h', 'h5', 'v5m'); t.session('s9', 'v5m', oms - 864e5);
  t.order(6, oms, { customer_id: '666' });
  t.link('customer_id', '666', 'v6'); t.session('s10', 'v6', oms - 864e5);
  await joinOrders(t.env, { shop: SHOP, now: NOW });
  assert.equal(t.touches(5).find(x => x.sid === 's9')?.via, 'person');
  assert.equal(t.lcOrder(6).join_via, 'person');
  assert.equal(t.lcOrder(6).vid, null);
});

await check('shopify_journey: an ad NAME becomes an ad id only when exactly one ad has it; none at all joins as none', async () => {
  const t = setup();
  t.shared.prepare(`INSERT INTO ads (act_id, ad_id, name) VALUES (?, '7001', 'BF Wedge 1'), (?, '7002', 'Twin'), (?, '7003', 'Twin')`).run(META, META, META);
  t.order(7, NOW - H);
  t.journey(7, 1, NOW - 5 * H, { utm_source: 'facebook', utm_medium: 'paid', utm_content: 'BF Wedge 1' });
  t.journey(7, 2, NOW - 3 * H, { utm_source: 'facebook', utm_medium: 'paid', utm_content: 'Twin' });
  t.order(8, NOW - H);
  await joinOrders(t.env, { shop: SHOP, now: NOW });
  const tt = t.touches(7);
  assert.equal(tt[0].ad_id, '7001'); assert.equal(tt[1].ad_id, null); assert.equal(tt[1].platform, 'meta');
  assert.equal(t.lcOrder(7).join_via, 'shopify_journey');
  assert.equal(t.lcOrder(8).join_via, 'none'); assert.equal(t.lcOrder(8).touches, 0);
  assert.equal(await resolveAdByName(t.env, [], 'BF Wedge 1'), null);
});

await check('landing_site: the webhook\'s last landing is a touch when nothing else is', async () => {
  const t = setup();
  t.order(9, NOW - H, { landing_path: '/products/wedge', utm_source: 'google', utm_medium: 'cpc', gclid: 'x' });
  await joinOrders(t.env, { shop: SHOP, now: NOW });
  const [x] = t.touches(9);
  assert.equal(x.via, 'landing_site'); assert.equal(x.platform, 'google'); assert.equal(x.click_id_type, 'gclid');
  assert.equal(t.lcOrder(9).join_via, 'landing_site');
});

await check('candidates: new, changed and young orders only; test and POS never; joinTick goes store by store', async () => {
  const t = setup();
  t.order(10, NOW - 2 * 864e5);
  t.order(11, NOW - H, { test: 1 });
  t.order(12, NOW - H, { source_name: 'pos' });
  assert.deepEqual((await candidates(t.env, SHOP, { now: NOW })).map(o => o.order_id), ['10']);
  const r = await joinTick(t.env, { now: NOW });
  assert.equal(r[0].orders, 1);
  assert.deepEqual(await candidates(t.env, SHOP, { now: NOW }), []);   // joined, older than 6 hours, unchanged
  t.shared.prepare(`UPDATE p_shop_orders SET journey_at = '2099-01-01 00:00:00' WHERE order_id = '10'`).run();
  assert.deepEqual((await candidates(t.env, SHOP, { now: NOW })).map(o => o.order_id), ['10']);
  const daily = await candidates(t.env, SHOP, { mode: 'daily', now: NOW });
  assert.deepEqual(daily.map(o => o.order_id), ['10']);
});

console.log(`\n${n}/${total} passed`);
