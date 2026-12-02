/* Offline checks for the unpaid sources read (src/unpaid.js, GET /api/hub/sources, v7 Ads > All channels).
 *   node test-unpaid.mjs   (from profit/worker) */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { unpaidFrom, listFrom, sourcesWindow, sourceKey, isPaidSource, SOURCES_MAX_DAYS, UNPAID_SQL, UNPAID_LIST_SQL } from './src/unpaid.js';
import { delivery } from './src/hub.js';

let n = 0; const ok = (name, fn) => { fn(); n++; console.log('PASS ', name); };

ok('paid sources are dropped, the rest add up, biggest first', () => {
  const out = unpaidFrom([
    { source: 'klaviyo', n: 10, rev: 900.5 }, { source: 'Klaviyo ', n: 2, rev: 100 }, { source: 'attentive', n: 3, rev: 210 },
    { source: null, n: 20, rev: 1500 }, { source: 'meta', n: 4, rev: 400 }, { source: 'google', n: 1, rev: 99 }, { source: 'pinterest-ads', n: 1, rev: 50 },
    { source: 'shop_app', n: 0, rev: 0 },
  ], { act_id: 'brand_x', from: '2026-11-01', to: '2026-11-07' });
  assert.deepEqual(out.sources.map(s => s.source), ['organic', 'klaviyo', 'attentive']);
  assert.equal(out.sources.find(s => s.source === 'klaviyo').orders, 12);
  assert.equal(out.sources.find(s => s.source === 'klaviyo').revenue, 1000.5);
  assert.equal(out.orders, 35);
  assert.equal(out.revenue, 2710.5);
  assert.equal(out.model, 'lastPlatformClick');
});
ok('source keys and paid sources', () => {
  assert.equal(sourceKey(''), 'organic');
  assert.equal(sourceKey(' Shop_App '), 'shop_app');
  for (const s of ['meta', 'facebook-ads', 'google-ads', 'youtube', 'tiktok', 'snapchat', 'pinterest']) assert.ok(isPaidSource(s), s);
  for (const s of ['klaviyo', 'attentive', 'organic', 'postpilot', 'shop_app', 'direct']) assert.ok(!isPaidSource(s), s);
});
ok('the order list never carries a customer or order id', () => {
  const l = listFrom([{ date: '2026-11-02', total: 50.555, prior: 0, customer_id: 'c1', order_id: 'o1' }, { date: '2026-11-01', total: 20, prior: 2 }, { date: '2026-11-01', total: 9, prior: null }]);
  assert.deepEqual(l, [{ date: '2026-11-02', total: 50.56, new: true }, { date: '2026-11-01', total: 20, new: false }, { date: '2026-11-01', total: 9, new: null }]);
});
ok('the window is cut to 92 days, the last kept', () => {
  const add = (d, k) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + k); return t.toISOString().slice(0, 10); };
  assert.deepEqual(sourcesWindow({ from: '2026-11-01', to: '2026-11-07', span: 7 }, add), { from: '2026-11-01', to: '2026-11-07', cut: null });
  const c = sourcesWindow({ from: '2026-01-01', to: '2026-11-30', span: 334 }, add);
  assert.equal(c.to, '2026-11-30'); assert.equal(c.from, add('2026-11-30', -(SOURCES_MAX_DAYS - 1))); assert.equal(c.cut.asked_from, '2026-01-01');
});
ok('the reads leave out orders with a paid touch under last platform click and are GETs only', () => {
  for (const q of [UNPAID_SQL, UNPAID_LIST_SQL]) {
    assert.match(q, /NOT EXISTS \(SELECT 1 FROM tw_order_touch t WHERE t\.act_id = o\.act_id AND t\.order_id = o\.order_id AND t\.model = 'lastPlatformClick'\)/);
    assert.match(q, /^SELECT/); assert.doesNotMatch(q, /INSERT|UPDATE|DELETE/i);
  }
  assert.doesNotMatch(UNPAID_LIST_SQL, /customer_id\s*(,|FROM)/);
});
ok('the route is mounted in hub.js and the paid rows carry delivery', () => {
  const src = readFileSync(new URL('./src/hub.js', import.meta.url), 'utf8');
  assert.match(src, /path === '\/api\/hub\/sources'/);
  assert.deepEqual(delivery({ impressions: 10, clicks: 2, platform_purchases: 1, spend: 5 }), { impressions: 10, clicks: 2, platform_purchases: 1 });
  assert.deepEqual(delivery(null), { impressions: null, clicks: null, platform_purchases: null });
  const eng = readFileSync(new URL('../../engine/worker/src/ads/allchannels.js', import.meta.url), 'utf8');
  assert.match(eng, /\.\.\.delivery\(p\.cur\)/);
});

console.log(`\n${n} passed`);
