/* Offline checks for customer paths (src/paths.js, GET /api/hub/paths, v6 Customers > Channel overlap).
 *   node test-paths.mjs   (from profit/worker) */
import assert from 'node:assert/strict';
import { pathsFrom, topAds, channelOf, sourceOf } from './src/paths.js';

let n = 0; const ok = (name, fn) => { fn(); n++; console.log('PASS ', name); };

/* 12 touch rows, 6 orders. Rows arrive out of click order on purpose. */
const T = (order_id, platform, ad_id, click_date, total, source) => ({ order_id, platform, ad_id, click_date, date: '2026-11-20', total, source, customer_id: 'cust_' + order_id });
const ROWS = [
  T('o1', 'google', 'g1', '2026-11-18', 100, 'google'),
  T('o1', 'meta', 'm1', '2026-11-10', 100, 'google'),      // o1: Meta then Google
  T('o2', 'meta', 'm1', '2026-11-12', 50, 'meta'),
  T('o2', 'meta', 'm2', '2026-11-14', 50, 'meta'),         // o2: Meta, Meta collapses to Meta
  T('o3', 'meta', 'm2', '2026-11-01', 80, 'klaviyo'),
  T('o3', 'google', 'g1', '2026-11-05', 80, 'klaviyo'),
  T('o3', 'meta', 'm1', '2026-11-09', 80, 'klaviyo'),      // o3: Meta > Google > Meta
  T('o4', 'tiktok', 't1', '2026-11-19', 30, 'organic'),    // o4: TikTok alone
  T('o5', 'google', 'g1', null, 70, 'google'),             // o5: Google, click date missing (order date)
  T('o6', 'meta', 'm3', '2026-11-02', 40, 'direct'),
  T('o6', 'tiktok', 't1', '2026-11-03', 40, 'direct'),
  T('o6', 'google', 'g2', '2026-11-04', 40, 'direct'),     // o6: Meta > TikTok > Google
];

const out = pathsFrom(ROWS, { storeOrders: 20, act_id: 'brand_test', from: '2026-11-01', to: '2026-11-20' });

ok('counts orders, not rows, and keeps the store count', () => {
  assert.equal(out.orders, 6);
  assert.equal(out.store_orders, 20);
  assert.equal(out.revenue, 100 + 50 + 80 + 30 + 70 + 40);
  assert.equal(out.model, 'linearAll');
  assert.equal(out.capped, false);
});
ok('orders touches by click date and collapses repeats in a row', () => {
  const paths = Object.fromEntries(out.top_paths.map(p => [p.path.join('>'), p.orders]));
  assert.equal(paths['Meta>Google'], 1);
  assert.equal(paths['Meta'], 1);
  assert.equal(paths['Meta>Google>Meta'], 1);
  assert.equal(paths['TikTok'], 1);
  assert.equal(paths['Google'], 1);
  assert.equal(paths['Meta>TikTok>Google'], 1);
});
ok('top paths sum to orders', () => {
  assert.equal(out.top_paths.reduce((s, p) => s + p.orders, 0), out.orders);
});
ok('solo and shared per channel', () => {
  const s = Object.fromEntries(out.solo.map(r => [r.channel, r]));
  assert.deepEqual([s.Meta.orders, s.Meta.solo, s.Meta.shared], [4, 1, 3]);
  assert.deepEqual([s.Google.orders, s.Google.solo, s.Google.shared], [4, 1, 3]);
  assert.deepEqual([s.TikTok.orders, s.TikTok.solo, s.TikTok.shared], [2, 1, 1]);
  assert.equal(s.Meta.revenue, 100 + 50 + 80 + 40);
});
ok('the matrix is symmetric and its diagonal is orders touched', () => {
  const { channels, matrix } = out;
  for (let i = 0; i < channels.length; i++) for (let j = 0; j < channels.length; j++) assert.equal(matrix[i][j], matrix[j][i]);
  channels.forEach((c, i) => assert.equal(matrix[i][i], out.solo.find(r => r.channel === c).orders));
  const m = channels.indexOf('Meta'), g = channels.indexOf('Google');
  assert.equal(matrix[m][g], 3);                     // o1, o3, o6
});
ok('roles: opens and closes each add to orders', () => {
  assert.equal(out.roles.reduce((s, r) => s + r.opens, 0), out.orders);
  assert.equal(out.roles.reduce((s, r) => s + r.closes, 0), out.orders);
  const r = Object.fromEntries(out.roles.map(x => [x.channel, x]));
  assert.equal(r.Meta.opens, 4);
  assert.equal(r.TikTok.assists, 1);                 // o6
  assert.equal(r.Google.assists, 1);                 // o3: Google sits between Meta and Meta
});
ok('flow: each column pair adds to orders, column 3 is the order source', () => {
  const c12 = out.flow.filter(l => l.from.col === 1), c23 = out.flow.filter(l => l.from.col === 2);
  assert.equal(c12.reduce((s, l) => s + l.orders, 0), out.orders);
  assert.equal(c23.reduce((s, l) => s + l.orders, 0), out.orders);
  assert.ok(c23.some(l => l.to.name === 'Email and SMS'));
  assert.ok(c23.some(l => l.to.name === 'Organic and direct'));
});
ok('ad flow keeps the top ads by name and folds the rest into Other ads', () => {
  const small = pathsFrom(ROWS, { topAds: topAds(ROWS, 2), adNames: { m1: 'Meta one' } });
  assert.equal(small.ad_flow.reduce((s, l) => s + l.orders, 0), small.orders);
  const names = new Set(small.ad_flow.flatMap(l => [l.from.name, l.to.name]));
  assert.ok(names.has('Other ads'));
  assert.ok(names.has('Meta one'));
  assert.ok(names.size <= 3);
});
ok('cap flag passes through', () => {
  assert.equal(pathsFrom(ROWS, { capped: true }).capped, true);
});
ok('no customer id and no order id in the answer', () => {
  const s = JSON.stringify(out);
  assert.ok(!/cust_/.test(s));
  assert.ok(!/"o[1-6]"/.test(s));
  assert.ok(!/customer_id|order_id/.test(s));
});
ok('empty rows answer zeros, not an error', () => {
  const e = pathsFrom([], { storeOrders: 0 });
  assert.equal(e.orders, 0);
  assert.deepEqual(e.channels, []);
  assert.deepEqual(e.flow, []);
});
ok('platform and source names', () => {
  assert.equal(channelOf('meta'), 'Meta');
  assert.equal(channelOf('google'), 'Google');
  assert.equal(channelOf(null), 'Other ads');
  assert.equal(sourceOf('klaviyo'), 'Email and SMS');
  assert.equal(sourceOf(null), 'Organic and direct');
});
console.log(`\n${n} passed`);
