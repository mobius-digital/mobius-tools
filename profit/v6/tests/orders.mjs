// node tests/orders.mjs (from profit/v6). Ads > Orders in the new look only (metrics.js ordersPaths, orderPath,
// orderRowsFrom, pathStepsFrom, pages/ads/orders.js): the list (time, the order number, new or returning, total, a logo
// per channel touched, the credited one marked), search and filters, the side panel's click path oldest first with the
// credited touch, privacy (no customer name, email or id anywhere, client view included), the old look unchanged, and
// the All channels rows for Snapchat and Pinterest read through Triple Whale with "Other app" for untemplated sources.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/* a tiny DOM, enough for h(), swap() and the panel body (as tests/admedia.mjs) */
class El {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.attrs = {}; this.children = []; this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.dataset = {}; this.listeners = {}; this.parent = null;
    const cls = new Set(); this.classList = { add: c => cls.add(c), remove: c => cls.delete(c), toggle: c => (cls.has(c) ? cls.delete(c) : cls.add(c)), contains: c => cls.has(c) || (this.attrs.class || '').split(' ').includes(c) }; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...k) { k.forEach(c => { if (c && c.nodeType === 1) c.parent = this; }); this.children.push(...k); }
  prepend(...k) { this.children.unshift(...k); }
  replaceChildren(...k) { this.children = []; this.append(...k); }
  remove() {}
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  focus() {}
  get nodeType() { return 1; }
  set innerHTML(v) { this._html = String(v); }
  get innerHTML() { return this._html || ''; }
  get content() { return { firstChild: new El('svg') }; }
  get className() { return this.attrs.class || ''; }
  get textContent() { return this.children.map(c => (c && c.nodeType === 1 ? c.textContent : c ? c.text || '' : '')).join(''); }
  all(fn) { const out = []; const walk = n => n.children.forEach(c => { if (c && c.nodeType === 1) { if (fn(c)) out.push(c); walk(c); } }); walk(this); return out; }
  querySelector() { return null; }
  querySelectorAll() { return []; }
}
globalThis.document = { createElement: t => new El(t), createElementNS: (ns, t) => new El(t), createTextNode: t => ({ nodeType: 3, text: t }), getElementById: () => null, body: new El('body'), head: new El('head'), addEventListener() {}, removeEventListener() {}, activeElement: null };

const { useFixtures, ok, done, NL, CK } = await import('./_fixtures.mjs');
const M = await import('../metrics.js');
const { windowFor } = await import('../window.js');
const { session, setSession } = await import('../session.js');
const { menuFor, lineOf, AD_PLATFORMS } = await import('../menu.js');
const { BUILT } = await import('../router.js');
const { journey, clockOf } = await import('../pages/ads/orders.js');

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = f => fs.readFileSync(path.join(HERE, '..', f), 'utf8');
await useFixtures();
const brand = () => session().brands.find(b => b.id === NL);
const WEEK = b => windowFor(b, { preset: 'custom', from: '2026-11-21', to: '2026-11-27' });
const text = nodes => nodes.map(n => n.textContent).join(' ');

await ok('the list: newest first, the order number, new or returning, total, a logo per channel touched, the credit', async () => {
  const p = await M.ordersPaths(brand(), WEEK(brand()), { model: 'tw_pixel' });
  assert.equal(p.state, 'ok'); assert.equal(p.orders.length, 25); assert.ok(p.next, 'more orders behind Show more');
  const dates = p.orders.map(o => o.date);
  assert.deepEqual(dates, dates.slice().sort().reverse(), 'newest first');
  const o = p.orders.find(x => x.label === '#4808');
  assert.equal(o.who, 'Returning'); assert.equal(o.total, 212); assert.equal(o.time, '2026-11-27T19:21:00-06:00');
  assert.deepEqual(o.channels.map(c => c.id), ['meta', 'google']); assert.deepEqual(o.credited, ['google']);
  assert.equal(o.channels[0].logo, 'meta'); assert.equal(o.channels[1].label, 'Google');
  assert.ok(p.orders.some(x => x.who === 'New customer'));
  const noNum = p.orders.find(x => !x.hasNumber);
  assert.match(noNum.label, /^Order \d+$/, 'no number from the store yet: the Shopify order id');
  assert.ok(p.orders.some(x => x.channels.some(c => c.id === 'klaviyo')), 'unpaid sources are in the row too');
  assert.equal(p.model.send, 'lastPlatformClick');
  assert.equal(clockOf('2026-11-27T19:21:00-06:00'), '7:21pm'); assert.equal(clockOf('2026-11-27T00:05:00-06:00'), '12:05am'); assert.equal(clockOf(null), null);
});

await ok('search by order number, channel and customer filters, Show more', async () => {
  const w = WEEK(brand());
  assert.deepEqual((await M.ordersPaths(brand(), w, { q: '#4808' })).orders.map(o => o.label), ['#4808']);
  assert.deepEqual((await M.ordersPaths(brand(), w, { q: '4808' })).orders.map(o => o.label), ['#4808']);
  const sn = await M.ordersPaths(brand(), w, { channel: 'snapchat' });
  assert.ok(sn.orders.length && sn.orders.every(o => o.channels.some(c => c.id === 'snapchat')));
  const ret = await M.ordersPaths(brand(), w, { who: 'returning' });
  assert.ok(ret.orders.length && ret.orders.every(o => o.who === 'Returning'));
  const p1 = await M.ordersPaths(brand(), w, {});
  const p2 = await M.ordersPaths(brand(), w, { cursor: p1.next });
  assert.equal(p1.orders.length + p2.orders.length, 38); assert.equal(p2.next, null);
  assert.ok(!p2.orders.some(o => p1.orders.some(x => x.id === o.id)), 'no order twice');
  const page = M.sampleOrdersPage({ orders: [{ order_id: '2', date: '2026-11-27', channels: ['meta'], new: true }, { order_id: '1', date: '2026-11-26', channels: ['klaviyo'], new: false }] }, { limit: 1 });
  assert.equal(page.next, '2026-11-27~2');
  /* the live read sends the asks to the worker */
  assert.match(read('metrics.js'), /\/api\/hub\/orders-paths\?\$\{qs\(b, win\)\}&model=\$\{send\}/);
});

await ok('the panel: oldest first, days before, campaign > ad set > ad, landing page, the credited touch, the order line', async () => {
  const p = await M.orderPath(brand(), '7471100062504', { model: 'tw_pixel' });
  assert.equal(p.state, 'ok'); assert.equal(p.order.label, '#4808'); assert.equal(p.order.products, 3);
  assert.deepEqual(p.steps.map(s => s.channel.id), ['meta', 'google']);
  const meta = p.steps[0];
  assert.deepEqual(meta.path, ['BFCM 2026', 'Black Friday | Past buyers', 'Past buyer | Gift guide']);
  assert.equal(meta.landing, '/products/tour-wedge-56'); assert.equal(meta.credited, false); assert.equal(meta.when, 'Same day');
  assert.equal(p.steps[1].credited, true);
  const nodes = journey(p, 'USD', 'Last click', { ad_nl_111: 'data:image/svg+xml;utf8,x' });
  const t = text(nodes);
  assert.match(t, /Credited: Last click/); assert.match(t, /BFCM 2026›Black Friday \| Past buyers›Past buyer \| Gift guide/);
  assert.match(t, /Landed on \/products\/tour-wedge-56/); assert.match(t, /Bought \$212\.00/); assert.match(t, /3 products in the cart/);
  const imgs = nodes.flatMap(n => n.all(c => c.tagName === 'IMG'));
  assert.equal(imgs.length, 1, 'the ad picture when the creative read has it');
  /* an unpaid source is the last step and says so */
  const k = M.pathStepsFrom({ steps: [{ kind: 'click', channel: 'meta', days_before: 3, day: '2026-11-20', campaign: 'A', adset: null, ad: 'X', credited: false }, { kind: 'source', channel: 'klaviyo', credited: true }] });
  assert.deepEqual(k.map(s => [s.when, s.channel.label, s.credited]), [['3 days before', 'Meta', false], ['Last source before buying', 'Klaviyo', true]]);
  assert.deepEqual(k[0].path, ['A', null, 'X']);
});

await ok('privacy: no customer name, email or id in the reads, the rows, the panel or the page, client view included', async () => {
  const p = await M.ordersPaths(brand(), WEEK(brand()), {});
  for (const o of p.orders) assert.deepEqual(Object.keys(o).sort(), ['channels', 'clicks', 'credited', 'date', 'hasNumber', 'id', 'label', 'products', 'time', 'total', 'who']);
  const all = JSON.stringify(p) + JSON.stringify(await M.orderPath(brand(), '7471100062504', {})) + read('pages/_sample/hub-orders-paths.json') + read('pages/_sample/hub-order-path.json');
  assert.doesNotMatch(all, /customer_id|email|@|first_name|last_name|phone/i);
  const page = read('pages/ads/orders.js');
  assert.doesNotMatch(page, /customer_id|\.email\b|first_name|last_name/, 'the page never prints a person');
  /* the client view is the same page and reads: same rows, nothing extra */
  const me = session().me; setSession({ ...session(), me: { ...me, role: 'client' }, asClient: true });
  try {
    const c = await M.ordersPaths(brand(), WEEK(brand()), {});
    assert.equal(c.orders.length, 25); assert.doesNotMatch(JSON.stringify(c), /customer_id|email/i);
  } finally { setSession({ ...session(), me, asClient: false }); }
});

await ok('another brand never reads this one (the sample trims to the brand asked)', async () => {
  const b = session().brands.find(x => x.id === CK);
  const p = await M.ordersPaths(b, WEEK(b), {});
  assert.equal(p.orders.length, 0);
});

await ok('the tab is in the new look only; the old look keeps its platform tabs', () => {
  const b = brand();
  const tabsNow = () => menuFor('brand', 'owner', { brand: b })[0].lines.find(l => l.id === 'ads').tabs.map(t => t.id);
  assert.deepEqual(tabsNow(), ['meta', 'google'], 'old look unchanged');
  assert.deepEqual(lineOf('ads', null).tabs.map(t => t.id), AD_PLATFORMS.map(t => t.id));
  globalThis.location = { search: '?v7=1', href: 'http://x/?v7=1' };
  try { assert.deepEqual(tabsNow(), ['channels', 'orders', 'meta', 'google']); } finally { delete globalThis.location; }
  assert.ok(BUILT.has('ads/orders'));
  const src = read('pages/ads/orders.js');
  assert.match(src, /data-look="v7"/, 'every style sits behind the new look');
  assert.match(src, /from '\.\.\/\.\.\/metrics\.js'/);
  assert.doesNotMatch(src, /innerHTML|write\.js|meta\.write/);
  assert.doesNotMatch(src + read('metrics.js'), new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']'), 'no en or em dashes');
});

await ok('All channels: Snapchat and Pinterest are paid rows read through Triple Whale; "{{Site Source Name}}" is Other app', () => {
  const all = { rows: [
    { id: 'meta', spend: 100, revenue: 300, purchases: 3, impressions: 1000, clicks: 50, platform_purchases: 4, platform_revenue: 350 },
    { id: 'snapchat', label: 'Snapchat', spend: 544.41, revenue: 267, purchases: 1, platform_revenue: null, impressions: 37296, clicks: 392, platform_purchases: null, count_source: 'tw' },
    { id: 'pinterest', label: 'Pinterest', spend: 20, revenue: 0, purchases: 0, platform_revenue: null, impressions: null, clicks: null, platform_purchases: null, count_source: 'tw' },
  ], paid: {} };
  const t = M.channelRowsFrom({ all, sources: { sources: [{ source: 'klaviyo', orders: 2, revenue: 90 }, { source: '{{site_source_name}}', orders: 1, revenue: 267 }] } });
  const s = t.rows.find(r => r.id === 'snapchat');
  assert.equal(s.kind, 'paid'); assert.equal(s.spend, 544.41); assert.equal(s.twSales, 267); assert.equal(s.twPurchases, 1); assert.equal(s.countSource, 'tw');
  assert.equal(s.platformPurchases, null); assert.equal(s.why.platformPurchases, M.CHANNEL_WHY.twOnly);
  assert.ok(Math.abs(s.cpm - 544.41 * 1000 / 37296) < 1e-9); assert.ok(Math.abs(s.roas - 267 / 544.41) < 1e-9);
  const p = t.rows.find(r => r.id === 'pinterest');
  assert.equal(p.cpm, null); assert.equal(p.why.cpm, M.CHANNEL_WHY.twDelivery); assert.equal(p.twSales, 0);
  assert.ok(!t.rows.some(r => r.kind === 'unpaid' && r.id === 'snapchat'), 'Snapchat is not an unpaid row');
  const o = t.rows.find(r => r.id === 'other_app');
  assert.equal(o.label, 'Other app'); assert.equal(o.twSales, 267);
  assert.ok(!t.rows.some(r => /\{\{/.test(r.label)));
  /* totals add up: the sum of the rows, paid ROAS from the paid rows */
  const sum = k => t.rows.map(r => r[k]).filter(v => v != null).reduce((a, b) => a + b, 0);
  for (const k of ['spend', 'twPurchases', 'twSales']) assert.ok(Math.abs(t.total[k] - sum(k)) < 0.011, k);
  assert.ok(Math.abs(t.total.roas - (300 + 267 + 0) / (100 + 544.41 + 20)) < 1e-9);
});

await ok('unpaid touches are visits with their own name, Organic folds the no source words, no "Other ads"', () => {
  for (const w of ['excluded', 'organic_and_social', 'direct', 'non-attributed']) assert.equal(M.channelMeta(w).label, 'Organic, direct and not attributed', w);
  assert.equal(M.channelMeta('copytopasteboard').label, 'Copied link'); assert.equal(M.channelMeta('{{site_source_name}}').label, 'Other app');
  const p = { order: { label: '#1', date: '2026-11-26', total: 70, products: 1, who: 'New customer', hasNumber: true }, note: null, capped: false,
    steps: M.pathStepsFrom({ steps: [{ kind: 'click', channel: 'meta', days_before: 4, day: '2026-11-22', ad_id: '1', ad: 'X', credited: false }, { kind: 'visit', channel: 'klaviyo', days_before: 1, day: '2026-11-25', credited: true }] }) };
  assert.deepEqual(p.steps.map(x => [x.kind, x.when, x.credited]), [['click', '4 days before', false], ['visit', '1 day before', true]]);
  const t = text(journey(p, 'USD', 'Last click', {}));
  assert.match(t, /A visit from Klaviyo, not an ad/); assert.match(t, /1 other visit/); assert.match(t, /store’s calendar days/);
});

done('orders.mjs');
