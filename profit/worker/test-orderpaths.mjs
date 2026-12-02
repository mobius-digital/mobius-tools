/* Offline checks for each order with its click path (src/orderpaths.js, GET /api/hub/orders-paths and
 * /api/hub/order-path, v7 Ads > Orders), the tw_orders (act_id, date) index, the "Other app" source key and the
 * Snapchat and Pinterest paid rows (hub.js twRow, the engine copy).
 *   node test-orderpaths.mjs   (from profit/worker) */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import * as OP from './src/orderpaths.js';
import { sourceKey, isPaidSource, UNPAID_SQL, UNPAID_LIST_SQL, unpaidFrom } from './src/unpaid.js';
import { twRow, mergePaidNc, twOnlyFrom, TW_PLAT } from './src/hub.js';
import { trackerOnly, PLATFORM_METRICS } from '../../engine/worker/src/ads/channels.js';
import { twRow as engineTwRow } from '../../engine/worker/src/ads/allchannels.js';

let n = 0; const ok = async (name, fn) => { await fn(); n++; console.log('PASS ', name); };

/* a small D1 stand in: the same tables, the same SQL */
const db = new DatabaseSync(':memory:');
db.exec(`CREATE TABLE tw_orders (act_id TEXT NOT NULL, order_id TEXT NOT NULL, customer_id TEXT, date TEXT NOT NULL, total REAL NOT NULL DEFAULT 0, currency TEXT,
  products_json TEXT, source TEXT, synced_at TEXT, PRIMARY KEY (act_id, order_id));
CREATE TABLE tw_order_touch (act_id TEXT NOT NULL, order_id TEXT NOT NULL, date TEXT NOT NULL, model TEXT NOT NULL, platform TEXT, ad_id TEXT NOT NULL,
  weight REAL NOT NULL DEFAULT 1, click_date TEXT, PRIMARY KEY (act_id, order_id, model, ad_id));
CREATE TABLE p_shop_orders (shop TEXT, order_id TEXT, act_id TEXT, created_at TEXT, landing_path TEXT, customer_id TEXT, order_number TEXT, PRIMARY KEY (shop, order_id));
CREATE TABLE lc_touch (shop TEXT, order_id TEXT, seq INTEGER, act_id TEXT, ad_id TEXT, landing_path TEXT);`);
const A = 'brand_x';
const O = (id, cust, date, total, source, products = '["p1","p2"]') => db.prepare(`INSERT INTO tw_orders (act_id, order_id, customer_id, date, total, products_json, source) VALUES (?,?,?,?,?,?,?)`).run(A, id, cust, date, total, products, source);
const T = (id, date, model, platform, ad, click, w = 1) => db.prepare(`INSERT INTO tw_order_touch VALUES (?,?,?,?,?,?,?,?)`).run(A, id, date, model, platform, ad, w, click);
O('5001', 'c1', '2026-10-01', 80, 'meta');                       // c1's first order (before the window)
O('5101', 'c1', '2026-11-26', 120, 'meta');                      // returning, Meta then Google clicks
O('5102', 'c2', '2026-11-26', 64, 'klaviyo');                    // new, a Meta click, then Klaviyo
O('5103', 'c3', '2026-11-25', 90, null);                         // new, organic, no clicks
O('5104', 'c4', '2026-11-24', 267, 'snapchat-ads');              // new, Snapchat
O('5105', 'c5', '2026-11-23', 40, '{{Site Source Name}}');       // an untemplated app source
O('5106', null, '2026-11-22', 0, 'organic');                     // a $0 order: never listed
O('9999', 'zz', '2026-11-26', 50, 'meta');
db.prepare(`UPDATE tw_orders SET act_id = 'brand_other' WHERE order_id = '9999'`).run();
T('5101', '2026-11-26', 'linearAll', 'meta', '120001', '2026-11-23', 0.5); T('5101', '2026-11-26', 'linearAll', 'google', '777', '2026-11-25', 0.5);
T('5101', '2026-11-26', 'lastPlatformClick', 'google', '777', '2026-11-25');
T('5102', '2026-11-26', 'linearAll', 'meta', '120002', '2026-11-20');
T('5104', '2026-11-24', 'linearAll', 'snapchat-ads', 'be68-snap', '2026-11-24'); T('5104', '2026-11-24', 'lastPlatformClick', 'snapchat-ads', 'be68-snap', '2026-11-24');
db.prepare(`INSERT INTO p_shop_orders VALUES ('s', '5101', ?, '2026-11-26T14:03:00-06:00', '/products/wedge', 'c1', '#1234')`).run(A);
db.prepare(`INSERT INTO lc_touch VALUES ('s', '5101', 1, ?, '120001', '/pages/black-friday')`).run(A);
const all = (sql, ...b) => db.prepare(sql).all(...b);

const page = (ask, model = 'lastPlatformClick') => {
  const q = OP.listSql(ask);
  const rows = all(q.sql, A, '2026-11-21', '2026-11-27', ...q.binds);
  const ids = rows.slice(0, ask.limit).map(r => r.order_id);
  const touches = ids.length ? all(OP.touchesSql(ids.length), A, model, ...ids) : [];
  const names = ids.length ? all(OP.namesSql(ids.length), A, ...ids) : [];
  return OP.listFrom(rows, touches, names, { limit: ask.limit, model });
};
const ask = s => OP.askOf(new URLSearchParams(s));

await ok('the list: newest first, paid and unpaid channels, new or returning, the order number when Locus has it', () => {
  const p = page(ask('limit=25'));
  assert.deepEqual(p.orders.map(o => o.order_id), ['5102', '5101', '5103', '5104', '5105'], 'day then order id, newest first, no $0 order, no other brand');
  const o1 = p.orders.find(o => o.order_id === '5101');
  assert.equal(o1.name, '#1234'); assert.equal(o1.time, '2026-11-26T14:03:00-06:00'); assert.equal(o1.new, false);
  assert.deepEqual(o1.channels, ['meta', 'google'], 'first clicked first'); assert.deepEqual(o1.credited, ['google']); assert.equal(o1.clicks, 2);
  const o2 = p.orders.find(o => o.order_id === '5102');
  assert.equal(o2.name, null, 'no webhook row: no number, the page shows the Shopify order id'); assert.equal(o2.new, true);
  assert.deepEqual(o2.channels, ['meta', 'klaviyo'], 'the unpaid source last'); assert.deepEqual(o2.credited, ['klaviyo']);
  assert.deepEqual(p.orders.find(o => o.order_id === '5103').channels, ['organic']);
  assert.deepEqual(p.orders.find(o => o.order_id === '5104').channels, ['snapchat']);
  assert.deepEqual(p.orders.find(o => o.order_id === '5105').channels, ['other_app']);
  assert.equal(p.next, null);
});
await ok('privacy: no customer id, name or email in any answer', () => {
  const p = page(ask('limit=25'));
  for (const o of p.orders) assert.deepEqual(Object.keys(o).sort(), ['channels', 'clicks', 'credited', 'date', 'name', 'new', 'order_id', 'products', 'time', 'total']);
  assert.doesNotMatch(JSON.stringify(p), /c1|c2|c3|customer|email/);
  const one = OP.pathFrom(all(OP.ORDER_SQL, A, '5101')[0], all(OP.ORDER_TOUCHES_SQL, A, '5101'), {});
  assert.doesNotMatch(JSON.stringify(one), /"c1"|customer|email/);
  assert.doesNotMatch(OP.ORDER_SQL + OP.listSql(ask('')).sql, /SELECT[^]*o\.customer_id\s*,/, 'the customer id is never selected as a column');
});
await ok('pages: a keyset cursor, bounded', () => {
  const a = page(ask('limit=2'));
  assert.deepEqual(a.orders.map(o => o.order_id), ['5102', '5101']); assert.equal(a.next, '2026-11-26~5101');
  const b = page(ask('limit=2&cursor=' + a.next));
  assert.deepEqual(b.orders.map(o => o.order_id), ['5103', '5104']);
  assert.equal(ask('limit=5000').limit, OP.LIST_MAX); assert.equal(ask('').limit, OP.LIST_DEFAULT);
  assert.equal(ask('cursor=x;drop').cursor, null);
  const add = (d, k) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + k); return t.toISOString().slice(0, 10); };
  assert.deepEqual(OP.ordersWindow({ from: '2026-01-01', to: '2026-11-30', span: 334 }, add).cut, { asked_from: '2026-01-01', days: 92 });
});
await ok('filters: channel (paid touch or own source), new or returning, search by number or id', () => {
  assert.deepEqual(page(ask('channel=meta')).orders.map(o => o.order_id), ['5102', '5101']);
  assert.deepEqual(page(ask('channel=snapchat')).orders.map(o => o.order_id), ['5104']);
  assert.deepEqual(page(ask('channel=klaviyo')).orders.map(o => o.order_id), ['5102']);
  assert.deepEqual(page(ask('channel=other_app')).orders.map(o => o.order_id), ['5105']);
  assert.deepEqual(page(ask('who=returning')).orders.map(o => o.order_id), ['5101']);
  assert.deepEqual(page(ask('who=new')).orders.map(o => o.order_id), ['5102', '5103', '5104', '5105']);
  assert.deepEqual(page(ask('q=%231234')).orders.map(o => o.order_id), ['5101'], '#1234');
  assert.deepEqual(page(ask('q=1234')).orders.map(o => o.order_id), ['5101']);
  assert.deepEqual(page(ask('q=5001')).orders.map(o => o.order_id), ['5001'], 'a search looks past the window');
  assert.deepEqual(page(ask('q=9999')).orders, [], 'never another brand');
  assert.equal(ask("q=1'; drop").q, '1drop');
});
await ok('one order: oldest click first, days before, credited marked, names, landing, the order line', () => {
  const o = all(OP.ORDER_SQL, A, '5101')[0];
  const p = OP.pathFrom(o, all(OP.ORDER_TOUCHES_SQL, A, '5101'), {
    names: { ads: { 120001: { name: 'BF Still 3', adset_id: 's1', campaign_id: 'c9' } }, adsets: { s1: 'New people' }, campaigns: { c9: 'BFCM 2026' } },
    shop: all(OP.ORDER_SHOP_SQL, A, '5101')[0], lc: all(OP.ORDER_LC_SQL, A, '5101'), model: 'lastPlatformClick' });
  assert.deepEqual(p.steps.map(s => [s.channel, s.day, s.days_before, s.credited]), [['meta', '2026-11-23', 3, false], ['google', '2026-11-25', 1, true]]);
  assert.equal(p.steps[0].campaign, 'BFCM 2026'); assert.equal(p.steps[0].adset, 'New people'); assert.equal(p.steps[0].ad, 'BF Still 3');
  assert.equal(p.steps[0].landing, '/pages/black-friday');
  assert.equal(p.order.name, '#1234'); assert.equal(p.order.total, 120); assert.equal(p.order.products, 2); assert.equal(p.order.landing, '/products/wedge'); assert.equal(p.order.new, false);
  /* linear: each click a share */
  const lin = OP.pathFrom(o, all(OP.ORDER_TOUCHES_SQL, A, '5101'), { model: 'linearAll' });
  assert.deepEqual(lin.steps.map(s => [s.credited, s.share]), [[true, 0.5], [true, 0.5]]);
  /* an unpaid source is the last step, credited on last click when no ad is */
  const k = OP.pathFrom(all(OP.ORDER_SQL, A, '5102')[0], all(OP.ORDER_TOUCHES_SQL, A, '5102'), {});
  assert.deepEqual(k.steps.map(s => [s.kind, s.channel, s.credited]), [['click', 'meta', false], ['source', 'klaviyo', true]]);
  assert.equal(k.order.name, null);
  assert.equal(OP.noAdWords('google:(no ad)'), 'No ad id'); assert.equal(OP.noAdWords('cmp:42'), 'Campaign 42, no ad id');
  assert.equal(OP.cleanOrder('#1234'), '1234'); assert.equal(OP.cleanOrder('1 OR 1=1'), null);
});
await ok('the routes are mounted, GET only, a client may read them in both brandguard copies', () => {
  const src = readFileSync(new URL('./src/hub.js', import.meta.url), 'utf8');
  assert.match(src, /path === '\/api\/hub\/orders-paths'/); assert.match(src, /path === '\/api\/hub\/order-path'/);
  assert.match(src, /ensureOrdersIndex\(env\)/);
  for (const f of ['./src/brandguard.js', '../../account-health/worker/src/brandguard.js']) {
    const g = readFileSync(new URL(f, import.meta.url), 'utf8');
    assert.match(g, /R\('GET', '\/api\/hub\/orders-paths'\)/, f); assert.match(g, /R\('GET', '\/api\/hub\/order-path'\)/, f);
  }
  for (const q of [OP.listSql(ask('channel=meta&who=new&q=1')).sql, OP.touchesSql(3), OP.namesSql(3), OP.ORDER_SQL, OP.ORDER_TOUCHES_SQL, OP.ORDER_SHOP_SQL, OP.ORDER_LC_SQL]) {
    assert.match(q.trim(), /^SELECT/); assert.doesNotMatch(q, /INSERT|UPDATE|DELETE|DROP/i);
  }
  assert.ok(OP.touchesSql(OP.LIST_MAX).split('?').length - 1 <= 100, 'D1 takes 100 bound values at most');
});
await ok('the index: tw_orders (act_id, date), added the way the workers add theirs', async () => {
  assert.equal(OP.ORDERS_INDEX_SQL, 'CREATE INDEX IF NOT EXISTS tw_orders_act_date ON tw_orders (act_id, date)');
  db.exec(OP.ORDERS_INDEX_SQL); db.exec(OP.ORDERS_INDEX_SQL);
  const plan = all('EXPLAIN QUERY PLAN ' + OP.listSql(ask('')).sql, A, '2026-11-21', '2026-11-27').map(r => r.detail).join(' ');
  assert.match(plan, /tw_orders_act_date/, plan);
  let runs = 0; const env = { DB: { prepare: s => ({ run: async () => { runs++; assert.equal(s, OP.ORDERS_INDEX_SQL); } }) } };
  await OP.ensureOrdersIndex(env); await OP.ensureOrdersIndex(env);
  assert.equal(runs, 1, 'once per database');
  const ah = readFileSync(new URL('../../account-health/worker/src/worker.js', import.meta.url), 'utf8');
  assert.match(ah, /CREATE INDEX IF NOT EXISTS tw_orders_act_date ON tw_orders \(act_id, date\)/);
  assert.match(readFileSync(new URL('../../account-health/worker/schema.sql', import.meta.url), 'utf8'), /tw_orders_act_date ON tw_orders \(act_id, date\)/);
});
await ok('"{{Site Source Name}}" reads as Other app, in the summary and the drill-in', () => {
  assert.equal(sourceKey('{{Site Source Name}}'), 'other_app'); assert.equal(sourceKey('{{site_source_name}}'), 'other_app');
  assert.equal(sourceKey('shop_app'), 'shop_app');
  const u = unpaidFrom([{ source: '{{Site Source Name}}', n: 1, rev: 267 }, { source: '{{site_source_name}}', n: 1, rev: 3 }]);
  assert.deepEqual(u.sources, [{ source: 'other_app', orders: 2, revenue: 270 }]);
  assert.deepEqual(all(UNPAID_LIST_SQL, A, '2026-11-21', '2026-11-27', 'other_app').map(r => r.total), [40]);
  const v6 = readFileSync(new URL('../v6/metrics.js', import.meta.url), 'utf8');
  assert.match(v6, /other_app: \{ label: 'Other app'/);
});
await ok('Snapchat is a paid row: its orders leave the unpaid rows, its spend and credit come from Triple Whale', () => {
  assert.ok(isPaidSource('snapchat-ads')); assert.ok(isPaidSource('snapchat'));
  const unpaid = all(UNPAID_SQL, A, '2026-11-21', '2026-11-27').map(r => r.source);
  assert.ok(!unpaid.includes('snapchat-ads'), 'no Snapchat order in the unpaid read');
  assert.ok(unpaid.includes('klaviyo'));
  assert.deepEqual(all(UNPAID_LIST_SQL, A, '2026-11-21', '2026-11-27', 'snapchat-ads'), []);
  const p = { cur: { spend: 544.41, revenue: 267, purchases: 1, impressions: 37296, clicks: 392 }, prev: { spend: 90, revenue: 0 } };
  for (const f of [twRow, engineTwRow]) {
    const r = f('snapchat', 'Snapchat', p, 1);
    assert.deepEqual(r, { id: 'snapchat', label: 'Snapchat', spend: 544.41, revenue: 267, purchases: 1, platform_revenue: null, prev_revenue: 0, prev_spend: 90, nc: 1,
      impressions: 37296, clicks: 392, platform_purchases: null, count_source: 'tw' });
    /* no Triple Whale read for Pinterest: the old spend only row */
    assert.equal(f('pinterest', 'Pinterest', null, 0, { spend: 12 }).spend, 12);
  }
  assert.deepEqual(mergePaidNc({}, [{ act_id: A, source: 'snapchat-ads', n: 2 }, { act_id: A, source: 'snapchat', n: 1 }, { act_id: A, source: 'meta', n: 4 }]), { [A]: { snapchat: 3, meta: 4 } });
  for (const f of ['./src/hub.js', '../../engine/worker/src/ads/channels.js']) assert.match(readFileSync(new URL(f, import.meta.url), 'utf8'), /snapchatSpend/, f);
});

/* review fixes (Fable, PR 481): the live tw_daily ids, unpaid touches, Organic folded, store calendar days */
await ok('Snapchat reads the ids live tw_daily has: totalSnapchatSpend, snapchatImpressions, snapchat_swipes (both copies)', () => {
  const piv = { totalSnapchatSpend: { '2026-11-25': 300, '2026-11-26': 244.41 }, snapchatImpressions: { '2026-11-25': 20000, '2026-11-26': 17296 }, snapchat_swipes: { '2026-11-25': 200, '2026-11-26': 192 } };
  const addDays = (d, k) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + k); return t.toISOString().slice(0, 10); };
  const w = { from: '2026-11-25', to: '2026-11-26', pf: null, pt: null, span: 2, today: '2026-12-02' };
  const byDate = { '2026-11-25': { rev: 3100, ord: 12 } };
  const a = { act_id: A, name: 'X', currency: 'USD' };
  const p = twOnlyFrom({ addDays }, a, w, 'lastPlatformClick', TW_PLAT.snapchat, piv, byDate);
  assert.equal(p.cur.spend, 544.41, 'not $0 against the credit'); assert.equal(p.cur.impressions, 37296); assert.equal(p.cur.clicks, 392); assert.equal(p.cur.revenue, 3100);
  const e = trackerOnly(a, w, 'lastPlatformClick', PLATFORM_METRICS.snapchat, piv, byDate);
  assert.equal(e.cur.spend, 544.41); assert.equal(e.cur.clicks, 392); assert.equal(e.cur.impressions, 37296);
  for (const P of [TW_PLAT, PLATFORM_METRICS]) { assert.equal(P.snapchat.spend[0], 'totalSnapchatSpend'); assert.equal(P.snapchat.clicks[0], 'snapchat_swipes'); }
});

const B = 'brand_y';
const OB = (id, date, total, source) => db.prepare(`INSERT INTO tw_orders (act_id, order_id, customer_id, date, total, products_json, source) VALUES (?,?,?,?,?,?,?)`).run(B, id, 'k' + id, date, total, '["p"]', source);
const TB = (id, date, model, platform, ad, click) => db.prepare(`INSERT INTO tw_order_touch VALUES (?,?,?,?,?,?,?,?)`).run(B, id, date, model, platform, ad, 1, click);
OB('6001', '2026-11-26', 70, 'klaviyo');            // a Meta click, then a Klaviyo touch that got the credit
TB('6001', '2026-11-26', 'linearAll', 'fb-sitelink-12', 'fbsl', '2026-11-22'); TB('6001', '2026-11-26', 'linearAll', 'klaviyo', 'klaviyo:(no ad)', '2026-11-25');
TB('6001', '2026-11-26', 'lastPlatformClick', 'klaviyo', 'klaviyo:(no ad)', '2026-11-25');
OB('6002', '2026-11-26', 50, 'shop_app'); TB('6002', '2026-11-26', 'linearAll', 'copytopasteboard', 'x1', '2026-11-26'); TB('6002', '2026-11-26', 'linearAll', '{{site_source_name}}', 'x2', '2026-11-26');
OB('6003', '2026-11-25', 40, 'organic_and_social'); OB('6004', '2026-11-25', 30, 'excluded'); OB('6005', '2026-11-24', 20, 'direct'); OB('6006', '2026-11-24', 10, 'non-attributed');
const pageB = (s, model = 'lastPlatformClick') => {
  const a = ask(s), q = OP.listSql(a);
  const rows = all(q.sql, B, '2026-11-21', '2026-11-27', ...q.binds);
  const ids = rows.slice(0, a.limit).map(r => r.order_id);
  return OP.listFrom(rows, ids.length ? all(OP.touchesSql(ids.length), B, model, ...ids) : [], [], { limit: a.limit, model });
};
await ok('unpaid touches keep their own channel (never "Other ads"); fb- is Meta; the credited Klaviyo step is the ringed one', () => {
  const p = pageB('');
  const o1 = p.orders.find(o => o.order_id === '6001');
  assert.deepEqual(o1.channels, ['meta', 'klaviyo']); assert.deepEqual(o1.credited, ['klaviyo']);
  assert.deepEqual(p.orders.find(o => o.order_id === '6002').channels, ['copytopasteboard', 'other_app', 'shop_app']);
  assert.ok(!JSON.stringify(p).includes('other_ads'));
  const one = OP.pathFrom(all(OP.ORDER_SQL, B, '6001')[0], all(OP.ORDER_TOUCHES_SQL, B, '6001'), {});
  assert.deepEqual(one.steps.map(s => [s.kind, s.channel, s.credited]), [['click', 'meta', false], ['visit', 'klaviyo', true]], 'no second Klaviyo step for the source');
  assert.equal(one.steps[1].ad_id, null); assert.equal(one.steps[1].ad, null);
  /* the source equal to the last touch, nothing credited by a row: the last touch is the credited one */
  const two = OP.pathFrom({ order_id: 'z', date: '2026-11-26', total: 1, source: 'attentive' }, [{ model: 'linearAll', platform: 'attentive', ad_id: 'a', click_date: '2026-11-26' }], {});
  assert.deepEqual(two.steps.map(s => [s.channel, s.credited]), [['attentive', true]]);
  for (const s of ['shop_app', 'klaviyo', 'copytopasteboard', 'attentive', 'redo', 'influencers']) assert.equal(OP.channelOfTouch(s), s);
  assert.equal(OP.channelOfTouch('{{site_source_name}}'), 'other_app'); assert.equal(OP.channelOfTouch('fb-sitelink-3'), 'meta'); assert.equal(OP.channelOfTouch('fbclid-x'), 'fbclid-x');
});
await ok('Organic folds organic_and_social, excluded, direct and non-attributed: the logo and the filter', () => {
  for (const s of ['organic_and_social', 'excluded', 'direct', 'non-attributed', null, '']) assert.equal(OP.channelOfSource(s), 'organic', String(s));
  const p = pageB('channel=organic');
  assert.deepEqual(p.orders.map(o => o.order_id), ['6004', '6003', '6006', '6005']);
  for (const o of p.orders) assert.deepEqual(o.channels, ['organic']);
  /* an unpaid channel also finds orders whose journey touched it */
  assert.deepEqual(pageB('channel=copytopasteboard').orders.map(o => o.order_id), ['6002']);
  assert.deepEqual(pageB('channel=klaviyo').orders.map(o => o.order_id), ['6001']);
  assert.deepEqual(pageB('channel=meta').orders.map(o => o.order_id), ['6001'], 'an fb-sitelink touch is Meta in the filter too');
});
await ok('days before on the store calendar: the midnight case and a clock change', () => {
  /* ordered 12:05am Nov 27 store time, clicked late Nov 26: the day before, by the store's dates */
  const p = OP.pathFrom({ order_id: 'm', date: '2026-11-27', total: 1, source: 'meta' }, [{ model: 'linearAll', platform: 'meta', ad_id: '1', click_date: '2026-11-26' }],
    { shop: { created_at: '2026-11-27T00:05:00-06:00' } });
  assert.equal(p.steps[0].days_before, 1);
  /* Triple Whale's order day can lag a store-time order; the store's created_at day wins */
  const q = OP.pathFrom({ order_id: 'm', date: '2026-11-26', total: 1, source: 'meta' }, [{ model: 'linearAll', platform: 'meta', ad_id: '1', click_date: '2026-11-26' }],
    { shop: { created_at: '2026-11-27T00:05:00-06:00' } });
  assert.equal(q.steps[0].days_before, 1);
  assert.equal(OP.daysBefore('2026-10-31', '2026-11-02'), 2, 'daylight saving ends Nov 1');
  assert.equal(OP.daysBefore('2026-11-27', '2026-11-27'), 0);
  assert.equal(OP.storeDay('2026-11-27T23:59:00-06:00', 'x'), '2026-11-27'); assert.equal(OP.storeDay(null, '2026-11-20'), '2026-11-20');
});

console.log(`\n${n} passed`);
