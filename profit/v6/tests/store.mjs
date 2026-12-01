// node tests/store.mjs (from profit/v6). Store > Sales, Products and Website: the sales walk adds to store sales,
// discount and refund rates, the day table is the tiles, stock against cover days, the website funnel's sources,
// landing pages grouped by link with every ad's spend accounted for, the reads each page makes, and the envelope.
import assert from 'node:assert/strict';
import { ok, done, useFixtures, NL, CK, NOW } from './_fixtures.mjs';
import { setReader, fixtureFor, fixture, shapeSample, resetCache } from '../data.js';
import { session } from '../session.js';
import { windowFor } from '../window.js';
import * as M from '../metrics.js';
import { addsUp } from '../kit/layout.js';
import { sampleSupplyBrands, sampleSupplyState, sampleStockAds, sampleWebsite, sampleAdLinks, sampleOrderHeat, sampleOrderValues } from '../pages/store/sample.js';
import { productTable, pageName, viewOf } from '../pages/store/model.js';

await useFixtures();
const nl = () => session().brands.find(b => b.id === NL);
const ck = () => session().brands.find(b => b.id === CK);
const WEEK = () => windowFor(nl(), { preset: 'custom', from: '2026-11-21', to: '2026-11-27' }, NOW);
const env = (x, what) => { for (const k of ['source', 'window', 'asOf', 'state']) assert.ok(k in x, what + ' has ' + k); assert.ok(x.window, what + ' window set'); };

await ok('sales walk: rows add to the total, the total is the Store sales tile, no Other row without a gap', async () => {
  const w = WEEK();
  const [walk, sales] = await Promise.all([M.salesWalk(nl(), w, { compare: 'previous' }), M.storeSales(nl(), w, { compare: 'none' })]);
  assert.deepEqual(walk.rows.map(r => r.id), ['gross', 'discounts', 'returns', 'shipping']);
  const sum = walk.rows.reduce((t, r) => t + r.value * r.sign, 0);
  assert.equal(sum, walk.total);
  assert.equal(walk.total, sales.value);
  assert.equal(walk.equalsStoreSales, true);
  assert.equal(walk.rows[1].prev, 12400, 'the previous period from the store read');
  assert.ok(walk.rows[0].pctOfGross === 1 && walk.rows[1].changePts != null);
  env(walk, 'salesWalk');
});

await ok('sales walk: a real gap gets one Other row and still lands on the tile', async () => {
  await useFixtures({ 'hub-store': j => { const c = structuredClone(j); c.brands[0].cur.shipping = 3100; return c; } });
  const walk = await M.salesWalk(nl(), WEEK(), {});
  const other = walk.rows.filter(r => r.id === 'other');
  assert.equal(other.length, 1);
  assert.equal(other[0].value, 1000);
  assert.equal(walk.equalsStoreSales, true);
  await useFixtures();
});

await ok('discounts and refunds: dollars, rate part over whole, lower is better, null rate on a zero base', async () => {
  const [d, r, s] = await Promise.all([M.discounts(nl(), WEEK(), { compare: 'previous' }), M.refunds(nl(), WEEK(), {}), M.storeSales(nl(), WEEK(), { compare: 'none' })]);
  assert.equal(d.value, 14200);
  assert.equal(d.rate, 14200 / 104300);
  assert.equal(r.rate, 3700 / s.value);
  assert.equal(d.better, 'down');
  assert.equal(d.compare.better, false, 'discounts went up: not better');
  env(d, 'discounts'); env(r, 'refunds');
  await useFixtures({ 'hub-store': j => { const c = structuredClone(j); c.brands[0].cur.gross = 0; return c; } });
  assert.equal((await M.discounts(nl(), WEEK(), {})).rate, null);
  await useFixtures();
});

await ok('sales by day: the total equals the four tiles; AOV and MER are sum over sum', async () => {
  const w = WEEK();
  const [t, sales, orders, nc, spend] = await Promise.all([M.salesByDay(nl(), w), M.storeSales(nl(), w, { compare: 'none' }), M.orders(nl(), w, { compare: 'none' }), M.newCustomers(nl(), w, { compare: 'none' }), M.adSpend(nl(), w, { compare: 'none' })]);
  assert.equal(t.rows.length, 7);
  assert.equal(t.total.sales, sales.value);
  assert.equal(t.total.orders, orders.value);
  assert.equal(t.total.newCustomers, nc.value);
  assert.equal(t.total.spend, spend.value);
  assert.ok(addsUp(t.rows, t.total, ['sales', 'orders', 'newCustomers']).ok);
  assert.equal(t.total.aov, sales.value / orders.value);
  assert.equal(t.total.mer, sales.value / spend.value);
  const meanOfDays = t.rows.reduce((a, r) => a + r.mer, 0) / t.rows.length;
  assert.notEqual(t.total.mer, meanOfDays, 'never a mean of daily ratios');
  env(t, 'salesByDay');
});

await ok('sales channels: shown only when Amazon or TikTok Shop sold', async () => {
  const c = await M.salesChannels(nl(), WEEK());
  assert.equal(c.show, true);
  assert.deepEqual(c.rows.map(r => r.id), ['shopify', 'amazon']);
  assert.equal(c.rows[0].note, M.STORE_SCOPE.all.label);
  await useFixtures({ 'hub-store': j => { const x = structuredClone(j); x.brands[0].cur.amazon.sales = 0; return x; } });
  assert.equal((await M.salesChannels(nl(), WEEK())).show, false);
  await useFixtures();
});

await ok('products: rows from the store read, approx, shares of the listed sales', async () => {
  const p = await M.productRows(nl(), WEEK());
  assert.equal(p.rows.length, 4);
  assert.equal(p.approx, true);
  assert.match(p.note, /first 3 items per cart, top 12/);
  assert.ok(Math.abs(p.rows.reduce((t, r) => t + r.share, 0) - 1) < 1e-9);
  assert.equal(p.top.title, 'Tour Wedge Set');
  env(p, 'productRows');
});

await ok('stock: low, out and ok against cover days; no feed is not_connected, never zeros', async () => {
  const products = await M.productRows(nl(), WEEK());
  const s = M.stockRowsFrom({ brands: sampleSupplyBrands(NL), state: sampleSupplyState(NL), stockads: sampleStockAds(NL), products }, { brand: nl(), win: WEEK() });
  const by = Object.fromEntries(s.rows.map(r => [r.id, r]));
  assert.equal(s.cover, 30);
  assert.equal(by.p_nl_2.status, 'low');
  assert.equal(by.p_nl_3.status, 'out');
  assert.equal(by.p_nl_3.daysLeft, 0);
  assert.ok(by.p_nl_3.restock, 'a restock on the way');
  assert.equal(by.p_nl_1.status, 'ok');
  assert.equal(s.spendOnLow, 3100 + 1600);
  assert.equal(s.lowOrOut, 2);
  assert.deepEqual(s.rows.map(r => r.status).slice(0, 2), ['out', 'low'], 'out first');
  assert.ok(by.p_nl_1.adIds.includes('ad_nl_101'));
  env(s, 'stockRowsFrom');
  const none = M.stockRowsFrom({ brands: sampleSupplyBrands(CK), state: null }, { brand: ck(), win: WEEK() });
  assert.equal(none.state, 'not_connected');
  assert.deepEqual(none.rows, []);
  assert.equal(none.spendOnLow, null);
  const t = productTable(products, null);
  assert.ok(t.every(r => r.onHand == null), 'no feed: no stock numbers on the rows');
});

await ok('website funnel: Analytics first, the pixel fallback says so, neither is a state', async () => {
  const store = (await fixture('hub-store')).brands[0];
  const ga = sampleWebsite(store);
  const a = M.websiteFunnelFrom({ ga }, { win: WEEK() });
  assert.equal(a.source.id, 'google_analytics');
  assert.equal(a.source.note, 'Event counts');
  assert.deepEqual(a.steps.map(s => s.id), ['sessions', 'carts', 'checkouts', 'orders']);
  assert.equal(a.steps[0].value, 41200);
  assert.equal(a.steps[3].rate, 1039 / 41200);
  const sf = await M.storeFunnel(nl(), WEEK());
  const b = M.websiteFunnelFrom({ ga: { error: 'not_linked' }, storeFunnel: sf }, { win: WEEK() });
  assert.equal(b.via, 'pixel');
  assert.equal(b.source.id, 'triple_whale');
  assert.match(b.source.note, /Google Analytics is not connected/);
  assert.equal(b.steps[0].value, a.steps[0].value, 'the sample agrees with the pixel');
  const c = M.websiteFunnelFrom({}, { win: WEEK() });
  assert.equal(c.state, 'not_connected');
  assert.deepEqual(c.steps, []);
  env(a, 'funnel'); env(b, 'funnel'); env(c, 'funnel');
});

await ok('landing pages: ads group by link (query dropped), unread spend + rows = all spend, ROAS sum over sum, model named', async () => {
  const store = (await fixture('hub-store')).brands[0];
  const ga = sampleWebsite(store);
  const ads = await M.ads(nl(), WEEK(), { model: 'tw_pixel' });
  const L = M.landingRowsFrom({ ga, creative: ads, links: sampleAdLinks(), model: 'tw_pixel' }, { win: WEEK() });
  const bf = L.rows.find(r => r.page === '/collections/black-friday');
  assert.deepEqual(bf.ads.map(a => a.id).sort(), ['ad_nl_101', 'ad_nl_102'], 'a trailing slash and a query land on one page');
  const rowsSpend = L.rows.reduce((t, r) => t + (r.adSpend || 0), 0);
  assert.equal(Math.round((rowsSpend + L.unreadSpend) * 100) / 100, L.totalSpend);
  assert.equal(L.unread, 2);
  assert.equal(L.unreadSpend, 1400 + 1800);
  assert.equal(bf.roas, (11800 + 7100) / (5900 + 2600));
  assert.equal(L.modelLabel, 'Last click');
  assert.equal(M.landingRowsFrom({ ga, creative: ads, links: sampleAdLinks(), model: 'tw_first' }, { win: WEEK() }).modelLabel, 'First click');
  assert.equal(M.pagePath('https://www.example.com/pages/gift-guide/?utm=1'), '/pages/gift-guide');
  const noGa = M.landingRowsFrom({ ga: { error: 'not_linked' }, creative: ads, links: sampleAdLinks() }, { win: WEEK() });
  assert.equal(noGa.gaState, 'not_connected');
  assert.ok(noGa.rows.every(r => r.sessions == null));
  env(L, 'landingRowsFrom');
});

await ok('sample charts add up to the orders total; small view helpers', () => {
  const heat = sampleOrderHeat(1039), vals = sampleOrderValues(1039);
  assert.equal(heat.rows.reduce((t, r) => t + r.cells.reduce((a, b) => a + b, 0), 0), 1039);
  assert.equal(vals.bins.reduce((t, b) => t + b.count, 0), 1039);
  assert.equal(pageName({ page: '/' }), 'Home page');
  assert.equal(pageName({ page: '/pages/gift-guide' }), 'Gift guide');
  assert.equal(viewOf('pages'), 'pages');
  assert.equal(viewOf('x'), 'funnel');
});

/* the reads each page makes, on a reader that is not the sample world (so reads.js reads the network door) */
const ALLOWED = [/^profit \/api\/client\?/, /^profit \/api\/hub\/store\?/, /^profit \/api\/hub\/stockads\?/, /^profit \/api\/hub\/creative\?/, /^ah \/api\/supply\/client\?/,
  /^ah \/api\/google\/website\?/, /^ah \/api\/google\/website-drill\?/, /^ah \/api\/ad-creatives\?/,
  /* the metrics the tiles share with Home: ad spend (each platform), goals */
  /^profit \/api\/hub\/paid\?/, /^ah \/api\/google\/ads\?/, /^profit \/api\/season\/war/, /^profit \/api\/brand\/rules/, /^ah \/api\/brands/, /^ah \/api\/standing/];
async function recorder(extra = {}) {
  const log = [];
  setReader(async (path, { worker }) => {
    const w = worker === 'ah' ? 'ah' : 'profit';
    log.push(w + ' ' + path);
    const p = path.split('?')[0];
    if (p === '/api/supply/client') return /what=brands/.test(path) ? sampleSupplyBrands(new URLSearchParams(path.split('?')[1]).get('act')) : sampleSupplyState(NL);
    if (p === '/api/hub/stockads') return { brands: [sampleStockAds(NL)] };
    if (p === '/api/google/website') return extra.ga || sampleWebsite((await fixture('hub-store')).brands[0]);
    if (p === '/api/ad-creatives') return { assets: {} };
    const f = fixtureFor(path, worker);
    if (!f) throw Object.assign(new Error('No fixture ' + path), { status: 404 });
    return shapeSample(await fixture(f.name), f);
  });
  resetCache();
  return log;
}

await ok('each page asks only its listed paths; what=state never before what=brands; never /api/shopify/daily', async () => {
  const R = await import('../pages/store/reads.js');
  const w = WEEK();
  for (const [name, run] of [['sales', () => R.salesRead(nl(), w, { compare: 'previous' })], ['products', () => R.productsRead(nl(), w)], ['website', () => R.websiteRead(nl(), w, { model: 'tw_pixel' })],
    ['products, no feed', () => R.productsRead(ck(), w)]]) {
    const log = await recorder();
    await run();
    const bad = log.filter(l => !ALLOWED.some(re => re.test(l)));
    assert.deepEqual(bad, [], name + ' asked an unlisted path');
    assert.ok(!log.some(l => /shopify\/daily/.test(l)), name);
    const iB = log.findIndex(l => /what=brands/.test(l)), iS = log.findIndex(l => /what=state/.test(l));
    if (iS >= 0) assert.ok(iB >= 0 && iB < iS, name + ': state after brands');
    if (name === 'products, no feed') assert.equal(iS, -1, 'no feed: state is never asked');
    if (name === 'products') assert.ok(iS > iB);
  }
  await useFixtures();
});

await ok('every Store read carries source, window, asOf and state', async () => {
  const R = await import('../pages/store/reads.js');
  const w = WEEK();
  const s = await R.salesRead(nl(), w, { compare: 'previous' });
  for (const k of ['sales', 'orders', 'aov', 'nc', 'disc', 'refunds', 'walk', 'days', 'channels']) env(s[k], 'sales.' + k);
  const p = await R.productsRead(nl(), w);
  env(p.products, 'products'); env(p.stock, 'stock');
  const x = await R.websiteRead(nl(), w, { model: 'tw_pixel' });
  env(x.funnel, 'funnel'); env(x.landing, 'landing');
  assert.ok(x.landing.rows.some(r => r.adCount > 0 && r.adSpend > 0 && r.roas != null), 'a page lists ads with spend and ROAS');
  const c = await R.productsRead(ck(), w);
  assert.equal(c.stock.state, 'not_connected');
  assert.ok(c.products.rows.length > 0, 'Copper Kettle: sales still draw');
});

done('store');
