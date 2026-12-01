/* Own tracking PR 4: the lc: attribution models (src/models.js).  node test-models.mjs
 * Real SQL over node:sqlite (test-d1.mjs): fixture orders with known touches, each model's rows against hand worked
 * numbers, the three windows, the cmp: and plat: keys, the orders that give no row, a second run, and Triple Whale's
 * rows and another brand's rows left alone. */
import assert from 'node:assert/strict';
import { makeEnv } from './test-d1.mjs';
import { runModels, modelsTick, sqlFor, touchSqlFor, MODEL_NAMES, modelName, tzOffsetMs, _resetModels } from './src/models.js';
import { runCron, DAILY_CRON } from './src/worker.js';

let n = 0, total = 0;
async function check(name, fn) {
  total++;
  try { await fn(); n++; console.log('PASS ', name); } catch (e) { console.log('FAIL ', name, '\n      ', e?.stack || e); process.exitCode = 1; }
}
const SHOP = 'demo-store.myshopify.com', ACT = 'brand_demo', OTHER = 'brand_other';
const H = 3600e3, D = 864e5;
const T = Date.parse('2026-11-20T18:00:00Z');            // noon in Chicago
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

function setup() {
  _resetModels();
  const { shared, env } = makeEnv();
  shared.prepare(`INSERT INTO p_lc_shop (shop, act_id, ingest_key, tz) VALUES (?, ?, 'k_0123456789abcdef', 'America/Chicago')`).run(SHOP, ACT);
  const order = (id, ms, day, { total = 100, test = 0, source = 'web', act = ACT } = {}) => {
    shared.prepare(`INSERT INTO p_shop_orders (shop, order_id, act_id, created_at, created_ms, source_name, total, test) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(SHOP, String(id), act, new Date(ms).toISOString(), ms, source, total, test);
    shared.prepare(`INSERT INTO lc_order (shop, order_id, act_id, day, created_ms, total, web) VALUES (?, ?, ?, ?, ?, ?, 1)`).run(SHOP, String(id), act, day, ms, total);
  };
  const touch = (id, seq, ms, t = {}) => {
    const cols = { shop: SHOP, order_id: String(id), seq, act_id: ACT, at_ms: ms, via: 'pixel', kind: 'click', channel: 'paid', ...t };
    const k = Object.keys(cols);
    shared.prepare(`INSERT INTO lc_touch (${k.join(', ')}) VALUES (${k.map(() => '?').join(', ')})`).run(...Object.values(cols));
  };
  /* Order 1, $100 on Nov 20: six touches, one after the order. */
  order(1, T, '2026-11-20');
  touch(1, 1, T - 40 * D, { platform: 'meta', ad_id: 'm_old' });                         // lifetime only
  touch(1, 2, T - 20 * D, { platform: 'google', campaign_id: 'pmax1' });                  // Performance Max: cmp:
  touch(1, 3, T - 5 * D, { channel: 'direct', platform: null });                          // not paid
  touch(1, 4, T - 2 * D, { platform: 'meta', ad_id: 'm1' });
  touch(1, 5, T - 1 * D, { platform: 'meta', ad_id: 'm2' });
  touch(1, 6, T + H, { platform: 'meta', ad_id: 'm_after' });                             // after the order
  /* Orders that give no row: $0, test, not web in the store's own row. */
  order(2, T, '2026-11-20', { total: 0 }); touch(2, 1, T - H, { platform: 'meta', ad_id: 'm1' });
  order(3, T, '2026-11-20', { test: 1 }); touch(3, 1, T - H, { platform: 'meta', ad_id: 'm1' });
  order(4, T, '2026-11-20', { source: 'pos' }); touch(4, 1, T - H, { platform: 'meta', ad_id: 'm1' });
  /* Order 5, $40 on Nov 21: a Google click id with no tags -> plat:google. */
  order(5, T + D, '2026-11-21', { total: 40 }); touch(5, 1, T + D - H, { platform: 'google' });
  const attr = (model, ad) => shared.prepare(`SELECT ad_id, date, platform, revenue, orders FROM tw_ad_attr WHERE act_id = ? AND model = ?${ad ? ' AND ad_id = ?' : ''} ORDER BY date, ad_id`)
    .all(...[ACT, model, ad].filter(Boolean));
  const touches = model => shared.prepare(`SELECT order_id, ad_id, platform, weight, click_date, date FROM tw_order_touch WHERE act_id = ? AND model = ? ORDER BY order_id, ad_id`).all(ACT, model);
  return { shared, env, attr, touches };
}
const run = s => runModels(s.env, ACT, '2026-11-01', '2026-11-30', { tz: 'America/Chicago', now: T });
const byAd = rows => Object.fromEntries(rows.filter(r => r.date === '2026-11-20').map(r => [r.ad_id, r]));

await check('15 model names, lc:<model>[@7|@life]', () => {
  assert.equal(MODEL_NAMES.length, 15);
  assert.equal(new Set(MODEL_NAMES).size, 15);
  assert.ok(MODEL_NAMES.includes('lc:lastPlatformClick') && MODEL_NAMES.includes('lc:linear@7') && MODEL_NAMES.includes('lc:fullFirstClick@life'));
  assert.equal(modelName('linearAll', '@life'), 'lc:linearAll@life');
  assert.throws(() => sqlFor('nope')); assert.throws(() => touchSqlFor('linear'));
});

await check('last platform click (30 days): each platform\'s last paid click gets the whole order; platforms double count', async () => {
  const s = setup(); await run(s);
  const r = byAd(s.attr('lc:lastPlatformClick'));
  assert.deepEqual(Object.keys(r).sort(), ['cmp:pmax1', 'm2']);
  assert.equal(r.m2.revenue, 100); assert.equal(r.m2.orders, 1); assert.equal(r.m2.platform, 'meta');
  assert.equal(r['cmp:pmax1'].revenue, 100); assert.equal(r['cmp:pmax1'].platform, 'google');
});

await check('first and last click (30 days): the first or last touch of any channel; a row only when it is paid', async () => {
  const s = setup(); await run(s);
  assert.deepEqual(Object.keys(byAd(s.attr('lc:fullFirstClick'))), ['cmp:pmax1']);
  assert.deepEqual(Object.keys(byAd(s.attr('lc:fullLastClick'))), ['m2']);
  assert.deepEqual(Object.keys(byAd(s.attr('lc:fullFirstClick@7'))), ['m1']);     // the direct visit is not a touch
  assert.deepEqual(Object.keys(byAd(s.attr('lc:fullFirstClick@life'))), ['m_old']);
});

await check('linear sums to the order over paid touches; linearAll splits over every touch and writes the paid ones', async () => {
  const s = setup(); await run(s);
  const lin = byAd(s.attr('lc:linear'));
  assert.deepEqual(Object.keys(lin).sort(), ['cmp:pmax1', 'm1', 'm2']);
  near(Object.values(lin).reduce((a, r) => a + r.revenue, 0), 100);
  near(Object.values(lin).reduce((a, r) => a + r.orders, 0), 1);
  const all = byAd(s.attr('lc:linearAll'));
  for (const k of ['cmp:pmax1', 'm1', 'm2']) { near(all[k].revenue, 100 / 3); near(all[k].orders, 1 / 3); }   // the direct visit is not split
  const lin7 = byAd(s.attr('lc:linear@7'));
  near(lin7.m1.revenue, 50); near(lin7.m2.revenue, 50);
  const all7 = byAd(s.attr('lc:linearAll@7'));
  near(all7.m1.revenue, 50); near(all7.m2.revenue, 50); assert.equal(all7['cmp:pmax1'], undefined);
  const life = byAd(s.attr('lc:linear@life'));
  for (const k of ['m_old', 'cmp:pmax1', 'm1', 'm2']) near(life[k].revenue, 25);
});

await check('the windows cut at the right touch; a touch after the order never counts', async () => {
  const s = setup(); await run(s);
  assert.deepEqual(Object.keys(byAd(s.attr('lc:lastPlatformClick@7'))), ['m2']);
  assert.deepEqual(Object.keys(byAd(s.attr('lc:lastPlatformClick@life'))).sort(), ['cmp:pmax1', 'm2']);
  assert.equal(s.shared.prepare(`SELECT COUNT(*) n FROM tw_ad_attr WHERE ad_id IN ('m_after') OR (ad_id = 'm_old' AND model NOT LIKE '%@life')`).get().n, 0);
});

await check('plat: key for a click with no tags; $0, test and non-web orders give no row', async () => {
  const s = setup(); await run(s);
  const g = s.attr('lc:lastPlatformClick', 'plat:google');
  assert.equal(g.length, 1); assert.equal(g[0].date, '2026-11-21'); assert.equal(g[0].revenue, 40); assert.equal(g[0].platform, 'google');
  const m1 = s.shared.prepare(`SELECT SUM(orders) n FROM tw_ad_attr WHERE ad_id = 'm1' AND model = 'lc:lastPlatformClick@7'`).get().n;
  assert.equal(m1, null);                                // order 1's last meta click is m2; orders 2 to 4 are out
});

await check('the order list (tw_order_touch): the four drill models, 30 days, store-day click dates', async () => {
  const s = setup(); await run(s);
  const lpc = s.touches('lc:lastPlatformClick').filter(r => r.order_id === '1');
  assert.deepEqual(lpc.map(r => [r.ad_id, r.platform, r.weight, r.click_date, r.date]),
    [['cmp:pmax1', 'google', 1, '2026-10-31', '2026-11-20'], ['m2', 'meta', 1, '2026-11-19', '2026-11-20']]);
  const la = s.touches('lc:linearAll').filter(r => r.order_id === '1');
  assert.deepEqual(la.map(r => [r.ad_id, +r.weight.toFixed(6)]), [['cmp:pmax1', 0.333333], ['m1', 0.333333], ['m2', 0.333333]]);
  const models = s.shared.prepare(`SELECT DISTINCT model FROM tw_order_touch ORDER BY model`).all().map(r => r.model);
  assert.deepEqual(models, ['lc:fullFirstClick', 'lc:fullLastClick', 'lc:lastPlatformClick', 'lc:linearAll']);
  assert.equal(tzOffsetMs('America/Chicago', T), -6 * H); assert.equal(tzOffsetMs(null, T), 0);
});

await check('a second run is identical; stale lc: rows in range go; Triple Whale\'s rows and another brand\'s stay', async () => {
  const s = setup();
  await run(s);                                           // makes the tables
  const ins = s.shared.prepare(`INSERT INTO tw_ad_attr (act_id, ad_id, date, model, platform, revenue, orders) VALUES (?, ?, ?, ?, 'meta', 9, 1)`);
  ins.run(ACT, 'm1', '2026-11-20', 'lastPlatformClick');
  ins.run(ACT, 'gone', '2026-11-20', 'lc:lastPlatformClick');
  ins.run(ACT, 'kept', '2026-10-20', 'lc:lastPlatformClick');      // outside the range
  ins.run(OTHER, 'm1', '2026-11-20', 'lc:lastPlatformClick');
  s.shared.prepare(`INSERT INTO tw_order_touch (act_id, order_id, date, model, platform, ad_id) VALUES (?, '1', '2026-11-20', 'lastPlatformClick', 'meta', 'm1')`).run(ACT);
  const snap = () => JSON.stringify([s.shared.prepare(`SELECT * FROM tw_ad_attr ORDER BY act_id, ad_id, date, model`).all(),
    s.shared.prepare(`SELECT * FROM tw_order_touch ORDER BY act_id, order_id, model, ad_id`).all()]);
  await run(s); const a = snap();
  await run(s); assert.equal(snap(), a);
  const left = s.shared.prepare(`SELECT act_id, ad_id, model FROM tw_ad_attr WHERE revenue = 9 ORDER BY act_id, ad_id`).all().map(r => `${r.act_id}|${r.ad_id}|${r.model}`);
  assert.deepEqual(left, [`${ACT}|kept|lc:lastPlatformClick`, `${ACT}|m1|lastPlatformClick`, `${OTHER}|m1|lc:lastPlatformClick`]);
  assert.equal(s.shared.prepare(`SELECT COUNT(*) n FROM tw_order_touch WHERE model = 'lastPlatformClick'`).get().n, 1);
});

await check('review 1: an ad click, then a direct return visit, then the order: the ad keeps first, last and linearAll credit', async () => {
  const s = setup();
  const ins = (id, seq, ms, t) => s.shared.prepare(`INSERT INTO lc_touch (shop, order_id, seq, act_id, at_ms, via, kind, channel, platform, ad_id) VALUES (?, ?, ?, ?, ?, 'pixel', 'click', ?, ?, ?)`)
    .run(SHOP, String(id), seq, ACT, ms, t.channel, t.platform ?? null, t.ad_id ?? null);
  s.shared.prepare(`INSERT INTO p_shop_orders (shop, order_id, act_id, created_at, created_ms, source_name, total, test) VALUES (?, '9', ?, ?, ?, 'web', 50, 0)`).run(SHOP, ACT, new Date(T).toISOString(), T);
  s.shared.prepare(`INSERT INTO lc_order (shop, order_id, act_id, day, created_ms, total, web) VALUES (?, '9', ?, '2026-11-20', ?, 50, 1)`).run(SHOP, ACT, T);
  ins(9, 1, T - 2 * D, { channel: 'paid', platform: 'meta', ad_id: 'mx' });
  ins(9, 2, T - H, { channel: 'direct' });
  await run(s);
  for (const m of ['lc:fullFirstClick', 'lc:fullLastClick', 'lc:linearAll']) {
    const r = s.shared.prepare(`SELECT revenue, orders FROM tw_ad_attr WHERE act_id = ? AND model = ? AND ad_id = 'mx'`).get(ACT, m);
    assert.equal(r.revenue, 50, m); assert.equal(r.orders, 1, m);
  }
});

await check('review 3: an order whose day moved outside the range replaces its order-list row instead of failing the batch', async () => {
  const s = setup(); await run(s);
  s.shared.prepare(`UPDATE tw_order_touch SET date = '2026-10-31' WHERE order_id = '1' AND model = 'lc:fullLastClick'`).run();
  await runModels(s.env, ACT, '2026-11-01', '2026-11-30', { tz: 'America/Chicago', now: T });   // no UNIQUE failure
  assert.equal(s.shared.prepare(`SELECT date FROM tw_order_touch WHERE order_id = '1' AND model = 'lc:fullLastClick'`).get().date, '2026-11-20');
});

await check('reviews 4 and 5: the 15-minute run takes only the brands this join wrote, from the oldest order it rejoined; daily reaches back to a late join', async () => {
  const s = setup();
  s.shared.prepare(`INSERT INTO p_shopify (shop, act_id, access_token) VALUES (?, ?, 't')`).run(SHOP, ACT);
  const NOW = T + 2 * D + 20 * 60e3, recentStamp = new Date(NOW - 10 * 60e3).toISOString().slice(0, 19).replace('T', ' ');
  s.shared.prepare(`UPDATE lc_order SET joined_at = '2026-01-01 00:00:00'`).run();
  assert.deepEqual(await modelsTick(s.env, { mode: 'recent', now: NOW, joined: [{ shop: SHOP, orders: 1 }] }), []);   // nothing rejoined lately
  assert.deepEqual(await modelsTick(s.env, { mode: 'recent', now: NOW, joined: [] }), []);                           // the join wrote nothing
  s.shared.prepare(`UPDATE lc_order SET joined_at = ? WHERE order_id = '5'`).run(recentStamp);
  const r = await modelsTick(s.env, { mode: 'recent', now: NOW, joined: [{ shop: SHOP, orders: 1 }] });
  assert.equal(r.length, 1); assert.equal(r[0].from, '2026-11-21');
  /* daily: an order from August joined today is modelled too */
  s.shared.prepare(`INSERT INTO p_shop_orders (shop, order_id, act_id, created_at, created_ms, source_name, total, test) VALUES (?, '8', ?, '2026-08-01T12:00:00Z', ?, 'web', 70, 0)`)
    .run(SHOP, ACT, Date.parse('2026-08-01T12:00:00Z'));
  s.shared.prepare(`INSERT INTO lc_order (shop, order_id, act_id, day, created_ms, total, web, joined_at) VALUES (?, '8', ?, '2026-08-01', ?, 70, 1, ?)`)
    .run(SHOP, ACT, Date.parse('2026-08-01T12:00:00Z'), recentStamp);
  s.shared.prepare(`INSERT INTO lc_touch (shop, order_id, seq, act_id, at_ms, via, kind, channel, platform, ad_id) VALUES (?, '8', 1, ?, ?, 'pixel', 'click', 'paid', 'meta', 'aug')`)
    .run(SHOP, ACT, Date.parse('2026-08-01T10:00:00Z'));
  const d = await modelsTick(s.env, { mode: 'daily', now: NOW, joined: [{ shop: SHOP, orders: 2 }] });
  /* review R2-3: the old day runs alone, then the normal 35 days: never one statement from August to today */
  assert.deepEqual(d.map(x => [x.from, x.to]), [['2026-08-01', '2026-08-01'], ['2026-10-18', '2026-11-23']]);
  assert.equal(s.attr('lc:lastPlatformClick', 'aug').length, 1);
  const rr = await modelsTick(s.env, { mode: 'recent', now: NOW, joined: [{ shop: SHOP, orders: 2 }] });
  assert.deepEqual(rr.map(x => [x.from, x.to]), [['2026-08-01', '2026-08-01'], ['2026-11-21', '2026-11-23']]);
});

await check('review R2-2: the first 15-minute tick of each hour also runs every brand over 3 days, so a failed run is retried', async () => {
  const s = setup();
  s.shared.prepare(`UPDATE lc_order SET joined_at = '2026-01-01 00:00:00'`).run();
  const HOUR = Date.parse('2026-11-22T18:05:00Z'), LATER = Date.parse('2026-11-22T18:35:00Z');
  assert.deepEqual(await modelsTick(s.env, { mode: 'recent', now: LATER, joined: [] }), []);
  const h = await modelsTick(s.env, { mode: 'recent', now: HOUR, joined: [] });
  assert.equal(h.length, 1); assert.equal(h[0].act, ACT); assert.equal(h[0].from, '2026-11-19');
  /* one failing brand does not stop the others, and its error is reported */
  s.env.DB.fail = /^DELETE FROM tw_ad_attr/;
  const bad = await modelsTick(s.env, { mode: 'recent', now: HOUR, joined: [] });
  assert.match(bad[0].error, /D1 down/);
  s.env.DB.fail = null;
});

await check('the crons: the daily run and the 15-minute run write the models for every brand with joined orders', async () => {
  const s = setup();
  const daily = await runCron(s.env, DAILY_CRON, T + 2 * D);
  assert.equal(daily.models.length, 1); assert.equal(daily.models[0].act, ACT); assert.equal(daily.models[0].statements, 21);
  assert.equal(s.attr('lc:fullLastClick', 'm2').length, 1);
  const recent = await modelsTick(s.env, { mode: 'recent', now: T + 2 * D });
  assert.equal(recent[0].from, '2026-11-19');
  const none = await modelsTick(s.env, { mode: 'recent', now: T + 30 * D });
  assert.deepEqual(none, []);
});

console.log(`\n${n} of ${total} passed`);
