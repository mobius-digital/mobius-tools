/* Own tracking PR 3: the order join (src/join.js).  node test-join.mjs
 * Two D1s over node:sqlite (test-d1.mjs): PX with visitor rows, DB with p_shop_orders, lc_journey, lc_order, lc_touch. */
import assert from 'node:assert/strict';
import { makeEnv } from './test-d1.mjs';
import { ATTR_DDL, mergeTouches, touchesFromJourney, touchFromLanding, joinOrders, joinTick, candidates, resolveAdByName,
  SAME_VISIT_MS, _resetAttr, visitorsOf } from './src/join.js';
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

await check('mergeTouches (review 5): the landing fills the ad id of the latest touch on its platform, however old; its own touch only when no touch is on that platform, never with pixel sessions', () => {
  const metaJ = { at_ms: 10 * H, via: 'shopify_journey', platform: 'meta', channel: 'organic_social', ad_id: null };
  const googleJ = { at_ms: 100 * H, via: 'shopify_journey', platform: 'google', channel: 'paid', ad_id: null };
  const landing = { at_ms: 120 * H, via: 'landing_site', platform: 'meta', channel: 'paid', ad_id: '999', adset_id: '998', campaign_id: '997' };
  const a = mergeTouches({ journey: [{ ...metaJ }], landing: { ...landing }, orderMs: 11 * H });
  assert.equal(a.length, 1); assert.equal(a[0].ad_id, '999'); assert.equal(a[0].channel, 'paid');
  /* older Meta, newer Google: the Meta landing is the Meta visit, not a new last click */
  const b = mergeTouches({ journey: [{ ...metaJ }, { ...googleJ }], landing: { ...landing }, orderMs: 120 * H });
  assert.deepEqual(b.map(t => [t.platform, t.ad_id]), [['meta', '999'], ['google', null]]);
  assert.equal(b.filter(t => t.channel === 'paid').length, 2, 'paid touches not doubled');
  const c = mergeTouches({ journey: [{ ...googleJ }], landing: { ...landing } });
  assert.deepEqual(c.map(t => t.via), ['shopify_journey', 'landing_site'], 'no Meta touch: the landing is its own');
  const d = mergeTouches({ sessions: [{ at_ms: 5 * H, via: 'pixel', platform: 'google', channel: 'paid', sid: 's' }], landing: { ...landing } });
  assert.deepEqual(d.map(t => t.via), ['pixel'], 'never added after pixel sessions');
  assert.equal(mergeTouches({ landing: { ...landing } }).length, 1);
});

await check('touchesFromJourney and touchFromLanding: an ad id in utm_content on a paid source; direct has no platform', () => {
  const [t] = touchesFromJourney([{ at_ms: 1, utm_source: 'facebook', utm_medium: 'paid', utm_content: '120200000000000001' }]);
  assert.equal(t.platform, 'meta'); assert.equal(t.ad_id, '120200000000000001');
  const [d] = touchesFromJourney([{ at_ms: 1, source_type: 'DIRECT' }]);
  assert.equal(d.channel, 'direct'); assert.equal(d.platform, null);
  /* Shopify says direct but the referrer is the store's own site: direct, not a referral with platform "direct" */
  const [own] = touchesFromJourney([{ at_ms: 1, source: 'direct', referrer_host: 'luckygolf.com' }]);
  assert.equal(own.channel, 'direct'); assert.equal(own.platform, null);
  const [ref] = touchesFromJourney([{ at_ms: 1, source: 'linktree', referrer_host: 'linktr.ee' }]);
  assert.equal(ref.channel, 'referral'); assert.equal(ref.platform, 'linktree');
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

/* ---- review fixes ---- */
/** Count D1 queries the way the limit does: every .all/.first/.run is one, a batch is one. */
function counting(env) {
  const c = { n: 0 };
  const wrap = D => ({ ...D, prepare(sql) { const st = D.prepare(sql); const w = { sql, bind(...a) { st.bind(...a); return w; },
    async all() { c.n++; return st.all(); }, async first() { c.n++; return st.first(); }, async run() { c.n++; return st.run(); }, _st: st }; return w; },
    async batch(list) { c.n++; const before = c.n; const r = await D.batch(list.map(x => x._st || x)); c.n = before; return r; } });
  return { c, env: { ...env, PX: wrap(env.PX), DB: wrap(env.DB) } };
}

await check('review 2: a chunk of 40 pixel orders costs a handful of queries, not 2 to 5 per order; a run stops at its budget', async () => {
  const t = setup();
  for (let i = 0; i < 80; i++) {
    const oms = NOW - H - i * 60e3;
    t.order(1000 + i, oms, { checkout_token: 'ck' + i, customer_id: String(5000 + i) });
    t.event('ev' + i, 'checkout_completed', 'pv' + i, oms, { order_id: String(1000 + i) });
    t.session('ps' + i, 'pv' + i, oms - 600e3, metaClick);
    t.link('client_id', 'c' + i, 'pv' + i);
  }
  await joinOrders(t.env, { shop: SHOP, now: NOW, orders: [] });   // tables made, nothing to do
  const { c, env } = counting(t.env);
  const run = { q: 0, budget: 1000 };
  const r = await joinOrders(env, { shop: SHOP, now: NOW, ctx: run });
  assert.equal(r.orders, 80); assert.equal(t.shared.prepare(`SELECT COUNT(*) AS c FROM lc_order`).get().c, 80);
  assert.ok(c.n <= 3 + 2 * 9, `${c.n} queries for 2 chunks of 40`);
  assert.equal(r.queries, c.n, 'the run counter matches what D1 would count');
  /* a small budget: the run stops between chunks and says how many are left */
  t.shared.exec(`DELETE FROM lc_order`);
  const small = await joinOrders(t.env, { shop: SHOP, now: NOW, ctx: { q: 0, budget: 20 } });
  assert.equal(small.orders, 40); assert.equal(small.deferred, 40);
});

await check('review 1: the daily run joins a 60-day-old never-joined order (a journey backfill), and one whose journey came after its join', async () => {
  const t = setup();
  t.order(60, NOW - 60 * 864e5);
  t.journey(60, 1, NOW - 60 * 864e5 - H, { utm_source: 'google', utm_medium: 'cpc' });
  assert.deepEqual((await candidates(t.env, SHOP, { now: NOW })).map(o => o.order_id), [], 'not a recent order');
  assert.deepEqual((await candidates(t.env, SHOP, { mode: 'daily', now: NOW })).map(o => o.order_id), ['60']);
  await joinTick(t.env, { mode: 'daily', now: NOW });
  assert.equal(t.lcOrder(60).join_via, 'shopify_journey');
  assert.deepEqual((await candidates(t.env, SHOP, { mode: 'daily', now: NOW })).map(o => o.order_id), []);
  t.shared.prepare(`UPDATE p_shop_orders SET journey_at = '2099-01-01 00:00:00' WHERE order_id = '60'`).run();
  assert.deepEqual((await candidates(t.env, SHOP, { mode: 'daily', now: NOW })).map(o => o.order_id), ['60']);
});

await check('review 13: strength order on one order: pixel beats checkout_token beats cart_attr', async () => {
  const t = setup();
  const oms = NOW - H;
  t.order(70, oms, { checkout_token: 'ck70', lc_vid: 'vc' });
  t.event('e70a', 'checkout_completed', 'vp', oms, { order_id: '70' });
  t.event('e70b', 'checkout_started', 'vk', oms - 60e3, { checkout_token: 'ck70' });
  t.session('s70p', 'vp', oms - 3 * H); t.session('s70k', 'vk', oms - 2 * H); t.session('s70c', 'vc', oms - 4 * H);
  await joinOrders(t.env, { shop: SHOP, now: NOW });
  assert.equal(t.lcOrder(70).join_via, 'pixel'); assert.equal(t.lcOrder(70).vid, 'vp');
  assert.deepEqual(Object.fromEntries(t.touches(70).map(x => [x.sid, x.via])), { s70c: 'cart_attr', s70p: 'pixel', s70k: 'checkout_token' });
});

await check('review 13: another shop\'s orders and visitor rows are untouched', async () => {
  const t = setup();
  const OTHER = 'other-store.myshopify.com';
  t.shared.prepare(`INSERT INTO p_shopify (shop, act_id, access_token) VALUES (?, 'brand_other', 't')`).run(OTHER);
  t.shared.prepare(`INSERT INTO p_shop_orders (shop, order_id, act_id, created_at, created_ms, updated_ms, source_name, total, test, received_at) VALUES (?, '71', 'brand_other', '2026-11-30T05:00:00-06:00', ?, ?, 'web', 5, 0, '2026-11-30 11:00:00')`).run(OTHER, NOW - H, NOW - H);
  t.px.prepare(`INSERT INTO lc_event (shop, event_id, name, at_ms, day, vid, sid, order_id) VALUES (?, 'x', 'checkout_completed', ?, '2026-11-30', 'vx', 'sx', '71')`).run(OTHER, NOW - H);
  t.order(71, NOW - H);   // same order number in this shop, no pixel data here
  await joinOrders(t.env, { shop: SHOP, now: NOW });
  assert.equal(t.lcOrder(71).join_via, 'none', 'the other shop\'s checkout event is not this order\'s');
  assert.equal(t.shared.prepare(`SELECT COUNT(*) AS c FROM lc_order WHERE shop = ?`).get(OTHER).c, 0);
});

await check('review 6: a failed PX read skips the chunk and keeps the good touches; review 10: a redacted order is never written back', async () => {
  const t = setup();
  const oms = NOW - H;
  t.order(80, oms, { landing_path: '/p', utm_source: 'google', utm_medium: 'cpc' });
  t.event('e80', 'checkout_completed', 'v80', oms, { order_id: '80' });
  t.session('s80', 'v80', oms - H, metaClick);
  await joinOrders(t.env, { shop: SHOP, now: NOW });
  assert.equal(t.lcOrder(80).join_via, 'pixel');
  t.env.PX.fail = /lc_event/;
  const r = await joinOrders(t.env, { shop: SHOP, now: NOW, orders: [t.shared.prepare(`SELECT * FROM p_shop_orders WHERE order_id = '80'`).get()] });
  t.env.PX.fail = null;
  assert.match(r.error, /D1 down/); assert.equal(r.orders, 0);
  assert.equal(t.lcOrder(80).join_via, 'pixel', 'not replaced by landing-only touches');
  assert.equal(t.touches(80)[0].sid, 's80');
  /* the order row is gone (customers/redact) between the read and the write: nothing is written back */
  const row = t.shared.prepare(`SELECT * FROM p_shop_orders WHERE order_id = '80'`).get();
  t.shared.exec(`DELETE FROM lc_touch; DELETE FROM lc_order; DELETE FROM p_shop_orders WHERE order_id = '80'`);
  await joinOrders(t.env, { shop: SHOP, now: NOW, orders: [row] });
  assert.equal(t.lcOrder(80), undefined); assert.equal(t.touches(80).length, 0);
});

await check('review 10: the daily run sweeps join rows whose order is gone', async () => {
  const t = setup();
  t.order(81, NOW - H);
  await joinOrders(t.env, { shop: SHOP, now: NOW });
  t.shared.prepare(`INSERT INTO lc_order (shop, order_id, act_id, day, created_ms, vid) VALUES (?, '999', ?, '2026-11-01', 1, 'vgone')`).run(SHOP, ACT);
  t.shared.prepare(`INSERT INTO lc_touch (shop, order_id, seq, act_id, at_ms, via) VALUES (?, '999', 1, ?, 1, 'pixel')`).run(SHOP, ACT);
  t.journey(999, 1, 1);
  const out = await joinTick(t.env, { mode: 'daily', now: NOW });
  assert.equal(out.find(x => x.swept)?.swept, 3);
  assert.equal(t.lcOrder(999), undefined); assert.ok(t.lcOrder(81));
});

await check('review 11 + 16: new_customer reads order_index <= 1; a unique ad name fills ad, ad set and campaign', async () => {
  const t = setup();
  t.shared.prepare(`INSERT INTO ads (act_id, ad_id, name, adset_id, campaign_id) VALUES (?, '7101', 'Solo', '7102', '7103')`).run(META);
  t.order(90, NOW - H, { order_index: 0 }); t.order(91, NOW - H, { order_index: 1 }); t.order(92, NOW - H, { order_index: 2 }); t.order(93, NOW - H);
  t.journey(90, 1, NOW - 2 * H, { utm_source: 'facebook', utm_medium: 'paid', utm_content: 'Solo' });
  await joinOrders(t.env, { shop: SHOP, now: NOW });
  assert.deepEqual([90, 91, 92, 93].map(i => t.lcOrder(i).new_customer), [1, 1, 0, null]);
  const [x] = t.touches(90);
  assert.deepEqual([x.ad_id, x.adset_id, x.campaign_id], ['7101', '7102', '7103']);
});

await check('review 6: one order\'s visitors are capped at 90, the buying one first', async () => {
  const t = setup();
  t.order(95, NOW - H, { customer_id: '9595', lc_vid: 'vbuy' });
  t.session('sbuy', 'vbuy', NOW - 2 * H);
  for (let i = 0; i < 130; i++) t.link('customer_id', '9595', 'vp' + String(i).padStart(3, '0'));
  const who = await visitorsOf(t.env, SHOP, t.shared.prepare(`SELECT * FROM p_shop_orders WHERE order_id = '95'`).get());
  assert.equal(who.cross.size, 130);
  assert.equal(who.vids.length, 90); assert.equal(who.vids[0], 'vbuy');
  await joinOrders(t.env, { shop: SHOP, now: NOW });
  assert.equal(t.lcOrder(95).join_via, 'cart_attr');
});

await check('review 12: each run starts at another shop', async () => {
  const t = setup();
  t.shared.prepare(`INSERT INTO p_shopify (shop, act_id, access_token) VALUES ('a-first.myshopify.com', 'brand_a', 't')`).run();
  const firsts = new Set();
  for (let k = 0; k < 2; k++) { const out = await joinTick(t.env, { now: NOW + k * 15 * 60e3, budget: 1 }); firsts.add(out[0].shop); }
  assert.equal(firsts.size, 2);
});

/* ---- round 2 ---- */
await check('R2-1: the daily run starts at another shop each day (it fires at the same minute every day)', async () => {
  const t = setup();
  for (const s of ['b2.myshopify.com', 'c3.myshopify.com', 'd4.myshopify.com']) t.shared.prepare(`INSERT INTO p_shopify (shop, act_id, access_token) VALUES (?, 'brand_x', 't')`).run(s);
  const firsts = [];
  for (let k = 0; k < 4; k++) firsts.push((await joinTick(t.env, { mode: 'daily', now: NOW + k * 864e5, budget: 1 }))[0].shop);
  assert.equal(new Set(firsts).size, 4, firsts.join(' '));   // 4 shops; a 15-minute turn would move by 96 a day = 0 mod 4
});

await check('R2-3: a failed chunk does not stop the shop; next run each of its orders is tried alone, the bad one stays noted', async () => {
  const t = setup();
  for (let i = 0; i < 80; i++) t.order(2000 + i, NOW - 7 * H - i * 60e3);   // older than 6 hours: only never-joined ones are picked
  /* order 2005 can never be written: a lasting failure on one order */
  t.shared.exec(`CREATE TRIGGER bad_order BEFORE INSERT ON lc_order WHEN NEW.order_id = '2005' BEGIN SELECT RAISE(ABORT, 'bad row'); END`);
  const a = await joinOrders(t.env, { shop: SHOP, now: NOW });
  assert.equal(a.orders, 40, 'the other chunk joined'); assert.equal(a.failed, 40); assert.match(a.error, /bad row/);
  assert.equal(t.px.prepare(`SELECT COUNT(*) AS c FROM lc_join_retry WHERE shop = ?`).get(SHOP).c, 40);
  const b = await joinOrders(t.env, { shop: SHOP, now: NOW });
  assert.equal(b.orders, 39, 'the 39 good orders of the failed chunk join one by one'); assert.equal(b.failed, 1);
  assert.deepEqual(t.px.prepare(`SELECT order_id, tries FROM lc_join_retry WHERE shop = ?`).all(SHOP).map(r => [r.order_id, r.tries]), [['2005', 2]]);
  assert.equal(t.shared.prepare(`SELECT COUNT(*) AS c FROM lc_order`).get().c, 79);
  /* after RETRY_MAX_TRIES the recent run leaves it to the daily run */
  t.px.exec(`UPDATE lc_join_retry SET tries = 5`);
  const c = await joinOrders(t.env, { shop: SHOP, now: NOW });
  assert.equal(c.failed, undefined);
  t.shared.exec(`DROP TRIGGER bad_order`);
  const d = await joinOrders(t.env, { shop: SHOP, mode: 'daily', now: NOW });
  assert.equal(d.orders >= 1, true); assert.equal(t.px.prepare(`SELECT COUNT(*) AS c FROM lc_join_retry`).get().c, 0, 'joined: the note goes');
  assert.ok(t.lcOrder(2005));
});

await check('R2-4: sessions found only through the same person do not rule the landing out', async () => {
  const landing = { at_ms: 120 * H, via: 'landing_site', platform: 'meta', channel: 'paid', ad_id: '999' };
  const person = { at_ms: 5 * H, via: 'person', platform: 'google', channel: 'paid', sid: 'p', cross_device: 1 };
  assert.deepEqual(mergeTouches({ sessions: [person], landing: { ...landing } }).map(x => x.via), ['person', 'landing_site']);
  const pixel = { ...person, via: 'pixel', cross_device: 0 };
  assert.deepEqual(mergeTouches({ sessions: [person, pixel], landing: { ...landing } }).map(x => x.via).sort(), ['person', 'pixel']);
});

console.log(`\n${n}/${total} passed`);
