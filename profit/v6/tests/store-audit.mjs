// node tests/store-audit.mjs (from profit/v6). The Store page fixes from the 2026-12-06 audit (group B):
//   B-13/14 products are each line's own Shopify revenue, every product, "pending" never reads as "No sales"
//   B-16    Website's headline numbers come from the store read, the same as Store > Sales; GA4 only for by day and device
//   B-17/18 the channel split is Shopify's own (sales channel per order), or "not read", never a remainder
//   B-19    the period-before marker is one dashed ink outline, like the legend
//   B-21    Low stock sorted by Meta spend at risk, "Over a year" for big covers
//   B-23    one Meta sales number beside its ROAS on a page
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL, NOW } from './_fixtures.mjs';

const node = () => ({ nodeType: 1, style: { setProperty() {} }, dataset: {}, children: [], append() {}, appendChild(n) { return n; }, prepend() {}, setAttribute() {}, removeAttribute() {}, getAttribute: () => null, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], get content() { return { firstChild: node() }; } });
globalThis.document = { createElement: node, createElementNS: node, documentElement: node(), createTextNode: t => ({ nodeType: 3, text: t }), head: { append() {} }, body: { append() {} }, getElementById: () => null, querySelector: () => null, addEventListener() {} };
globalThis.location = { search: '', hash: '', href: 'http://x/' };
globalThis.addEventListener = () => {};

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

/* the sample store read with Shopify order lines and channels on Northlake */
const LINES = [
  { id: '11', title: 'Divot Tool', orders: 40, qty: 52, revenue: 518.96, price: 9.98 },
  { id: '22', title: 'Carver 02', orders: 30, qty: 31, revenue: 4650, price: 150 },
];
const withLines = j => ({ ...j, brands: (j.brands || []).map(b => (b.act_id && b.act_id !== NL ? b : { ...b, product_basis: 'shopify_lines', product_scope: 'web', product_total: 5168.96, products: LINES, prev_products: [{ ...LINES[1], revenue: 3000 }], prev_product_total: 3000,
  channels: { rows: [{ id: 'web', label: 'Online store', orders: 60, sales: 5000 }, { id: 'amazon', label: 'Amazon', orders: 20, sales: 1500 }, { id: 'pos', label: 'Point of sale', orders: 0, sales: 0 }], total: 6500, source: 'shopify' } })) });
await useFixtures({ 'hub-store': withLines });
const M = await import('../metrics.js');
const { session } = await import('../session.js');
const { windowFor } = await import('../window.js');
const nl = () => session().brands.find(b => b.id === NL);
const WEEK = () => windowFor(nl(), { preset: 'custom', from: '2026-11-21', to: '2026-11-27' }, NOW);

await ok('B-13/14: product sales are each line\'s own Shopify revenue, every product, share of product sales', async () => {
  const p = await M.productRows(nl(), WEEK());
  assert.equal(p.basis, 'shopify_lines');
  assert.equal(p.approx, false);
  assert.equal(p.rows.length, 2, 'every product the read holds, no top 12 cut');
  const divot = p.rows.find(r => r.title === 'Divot Tool');
  assert.equal(divot.sales, 518.96, 'the line revenue, never the order value split across items');
  assert.equal(divot.qty, 52);
  assert.equal(p.total, 5168.96);
  assert.ok(Math.abs(divot.share - 518.96 / 5168.96) < 1e-9, 'share of all product sales');
  assert.match(p.note, /Shopify order lines: price times quantity less discounts, online store orders/);
});

await ok('B-14: a window still being read is pending, with no rows (never "No sales")', () => {
  const ans = { brands: [{ act_id: NL, product_basis: 'pending', products: null }] };
  const p = M.productRowsFrom(ans, { brand: nl(), win: WEEK() });
  assert.equal(p.state, 'pending');
  assert.equal(p.rows.length, 0);
  assert.equal(p.basis, 'pending');
  assert.match(p.stateNote, /still being read/);
  const prev = M.productRowsFrom({ brands: [{ act_id: NL, product_basis: 'shopify_lines', products: LINES, prev_products: [{ id: '22', title: 'Carver 02', orders: 1, revenue: 150 }], prev_product_total: 150 }] }, { brand: nl(), win: WEEK(), prev: true });
  assert.deepEqual(prev.rows.map(r => [r.id, r.sales]), [['22', 150]], 'prev: the window before');
});

await ok('B-14 review: a window the order lines do not cover falls back to orders per product, never sales, never "No sales"', () => {
  const ans = { brands: [{ act_id: NL, product_basis: 'cart_orders', product_orders: 120, products: [{ id: '8', title: 'Rope Hat', orders: 40, revenue: null }, { id: '7', title: 'Divot Tool', orders: 90, revenue: null, gift: true }] }] };
  const p = M.productRowsFrom(ans, { brand: nl(), win: WEEK() });
  assert.equal(p.basis, 'cart_orders');
  assert.equal(p.state, 'ok');
  assert.deepEqual(p.rows.map(r => [r.id, r.orders, r.sales]), [['7', 90, null], ['8', 40, null]], 'most orders first, no sales per product');
  assert.equal(p.total, null);
  assert.equal(p.source.id, 'triple_whale');
  assert.match(p.note, /still being read.*120 orders Triple Whale followed.*no sales per product/);
  assert.equal(M.productRowsFrom(ans, { brand: nl(), win: WEEK(), prev: true }).rows.length, 0, 'no window before to compare');
});

await ok('B-17/18: the channel split is Shopify\'s own, every channel that sold, shares of their total', async () => {
  const c = await M.salesChannels(nl(), WEEK());
  assert.equal(c.basis, 'shopify');
  assert.equal(c.show, true);
  assert.deepEqual(c.rows.map(r => r.label), ['Online store', 'Amazon'], 'a channel with nothing sold is left out');
  assert.equal(c.total, 6500);
  assert.ok(Math.abs(c.rows[0].share - 5000 / 6500) < 1e-9, 'a real split, not a remainder');
});

await ok('B-16: Website takes its headline from the store read; GA4 stays for days and devices only', () => {
  const sf = { state: 'ok', sessions: 1000, carts: 80, orders: 25, web: true, prev: null, asOf: 1 };
  const ga = { cur: { sessions: 1400, atcSessions: 90, checkoutSessions: 40, ecommercePurchases: 18 }, prev: null, days: [{ date: '2026-11-21', sessions: 200, ecommercePurchases: 3 }], devices: [{ device: 'mobile', sessions: 900, ecommercePurchases: 8 }, { device: 'desktop', sessions: 500, ecommercePurchases: 10 }] };
  const f = M.websiteFunnelFrom({ ga, storeFunnel: sf }, { win: WEEK(), visits: true, storeFirst: true });
  assert.equal(f.via, 'store');
  assert.deepEqual(f.steps.map(s => [s.id, s.value]), [['sessions', 1000], ['carts', 80], ['orders', 25]], 'sessions and orders as Store > Sales reads them');
  assert.equal(f.steps.find(s => s.id === 'orders').rate, 0.025);
  assert.equal(f.devices.length, 2, 'the device split from GA4');
  assert.equal(f.gaDays, true);
  assert.match(f.source.note, /Same as Store > Sales/);
  assert.match(f.source.note, /online store orders from Shopify/);
  const old = M.websiteFunnelFrom({ ga, storeFunnel: sf }, { win: WEEK(), visits: true });
  assert.equal(old.via, 'google_analytics', 'Store > Funnel keeps its own read');
  assert.match(src('pages/store/reads.js'), /storeFunnel\(brand, win, \{ web: true \}\)[\s\S]*storeFirst: true/);
});

await ok('B-19: the period-before marker inside a bar is the same dashed ink as the legend', () => {
  const css = src('pages/store/style7.js');
  assert.match(css, /\.st7 \.l7-col\.up \.l7-prev \{[^}]*border-top: 2px dashed/);
  assert.match(css, /\.st7 \.l7-prev, \.st7 \.l7-legend \.ds \{ border-color/);
});

await ok('B-21: Low stock sorts by Meta spend at risk, big covers read "Over a year", a show-all exists', async () => {
  const P7 = await import('../pages/store/products7.js');
  const rows = [
    { id: 'a', title: 'Cover', stock: {}, status: 'low', daysLeft: 5976, adSpend30: 40 },
    { id: 'b', title: 'Carver 02', stock: {}, status: 'low', daysLeft: 12, adSpend30: 2200 },
    { id: 'c', title: 'Gone', stock: {}, status: 'out', daysLeft: 0, adSpend30: 0 },
    { id: 'd', title: 'Fine', stock: {}, status: 'ok', daysLeft: 90, adSpend30: 900 },
  ];
  assert.deepEqual(P7.lowStockRows(rows).map(r => r.id), ['b', 'a', 'c'], 'Carver 02 first: the most spend at risk');
  assert.deepEqual(P7.lowStockRows(rows, { adsOk: false }).map(r => r.id), ['c', 'b', 'a'], 'no spend read: out first');
  assert.equal(P7.daysLeftWords(5976), 'Over a year left');
  assert.equal(P7.daysLeftWords(1), '1 day left');
  assert.equal(P7.daysLeftWords(12), '12 days left');
  /* the Show all button and the turn-off rules are drawn and tested in storeweb-v7.mjs */
});

await ok('B-23: a page shows one Meta sales number beside its ROAS, and its GA4 numbers say GA4', async () => {
  const W7 = await import('../pages/store/website7.js');
  const kv = W7.pageKv({ adsState: 'ok' }, { sessions: 500, conversion: 0.02, pageSales: 11012, adSpend: 2356, roas: 1.68, ads: [{ revenue: 2000 }, { revenue: 1958 }] }, 'ROAS');
  const meta = kv.find(([k]) => /^Meta ads to this page/.test(k));
  assert.equal(meta[1], '$3,958 credited on $2,356, 1.68x');
  assert.ok(kv.find(([k]) => k === 'Page sales (GA4)'), 'GA4 page sales labelled');
  assert.equal(kv.filter(([k]) => /ROAS/.test(k)).length, 1, 'one ROAS line, under its own sales number');
});

await ok('B-23 review: spend on no page splits into ads with no link and ads not read yet, each said for what it is', async () => {
  const W7 = await import('../pages/store/website7.js');
  const creative = [
    { id: '1001', name: 'Linked', spend: 500, revenue: 900 },
    { id: '1002', name: 'Catalog', spend: 300, revenue: 0 },
    { id: '1003', name: 'Never answered', spend: 200, revenue: 0 },
  ];
  const links = new Map([['1001', { link: 'https://shop.example.com/products/a' }], ['1002', { link: null }]]);
  const L = M.landingRowsFrom({ creative, links, model: 'tw_pixel' }, { win: WEEK() });
  assert.equal(L.unreadSpend, 500, 'every dollar on no page');
  assert.deepEqual([L.noLinkSpend, L.noLink, L.notReadSpend, L.notRead], [300, 1, 200, 1]);
  const notes = W7.unplacedNotes(L);
  assert.equal(notes.length, 2);
  assert.match(notes[0], /^Not on any page: \$300 of Meta spend on 1 ad with no website link/);
  assert.match(notes[1], /^Not read yet: \$200 of Meta spend on 1 ad/);
  assert.match(notes[1], /asked for again after 6 hours\.$/, 'true to the 6 hour cache on the creative read (metrics.js askCreatives)');
  assert.deepEqual(W7.unplacedNotes({ ...L, notReadSpend: 0, notRead: 0 }).length, 1, 'nothing unread: no unread line');
});

await ok('B-23 review: every spending ad\'s link is asked for (no 80 cap), round after round until all are read', async () => {
  const R = await import('../pages/store/reads.js');
  const { setReader, resetCache } = await import('../data.js');
  const ads = Array.from({ length: 245 }, (_, i) => ({ id: String(5000000 + i), spend: 1000 - i }));
  const never = '5000244';   // Meta never answers for this one
  const asked = new Set();
  setReader(async path => {
    const p = path.split('?')[0], q = new URLSearchParams(path.split('?')[1]);
    if (p !== '/api/ad-creatives') throw Object.assign(new Error('No fixture ' + path), { status: 404 });
    const ids = q.get('ads').split(','); ids.forEach(id => asked.add(id));
    /* the worker reads at most 10 new creatives a call; one has no link (a catalog ad) */
    return { assets: Object.fromEntries(ids.filter(id => id !== never).slice(0, 10).map(id => [id, { link: id === '5000100' ? null : 'https://shop.example.com/p/' + id }])) };
  });
  resetCache();
  try {
    const links = await R.adLinks(ads);
    assert.equal(asked.size, 245, 'every spending ad asked, not the top 80');
    assert.equal(links.size, 244, 'everything Meta answers for is read');
    assert.equal(links.has(never), false, 'the one never answered stays not read');
    assert.equal(links.get('5000100').link, null, 'answered with no link: read, no link');
    const L = M.landingRowsFrom({ creative: ads.map(a => ({ ...a, name: a.id })), links, model: 'tw_pixel' }, { win: WEEK() });
    assert.deepEqual([L.noLink, L.notRead], [1, 1], 'the no-link ad and the unread ad are told apart');
  } finally { setReader(null); resetCache(); }
});

done('store-audit.mjs');
