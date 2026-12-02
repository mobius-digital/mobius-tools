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
const env = (x, what) => { for (const k of ['source', 'window', 'asOf', 'state']) assert.ok(k in x, what + ' has ' + k); assert.ok(x.window, what + ' window set'); assert.ok(x.source && x.source.id, what + ' source is set'); };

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
  assert.equal(walk.totalPctOfGross, walk.total / 104300);
  assert.equal(walk.source.id, 'shopify', 'from the store row store_source');
  env(walk, 'salesWalk');
});

await ok('sales walk: the Refunds row carries the cancelled orders line (sample: 3 cancelled orders); none without a count', async () => {
  const walk = await M.salesWalk(nl(), WEEK(), {});
  const ret = walk.rows.find(r => r.id === 'returns');
  assert.equal(ret.note, '3 cancelled orders ($289) not counted');
  assert.equal(ret.noteDef, M.REFUNDS_DEF);
  assert.equal(walk.rows.filter(r => r.note).length, 1, 'only under Refunds');
  await useFixtures({ 'hub-store': j => { const c = structuredClone(j); delete c.brands[0].cur.cancelled; return c; } });
  assert.equal((await M.salesWalk(nl(), WEEK(), {})).rows.find(r => r.id === 'returns').note, undefined);
  await useFixtures();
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
  assert.equal(c.rows[0].orders, (await M.orders(nl(), WEEK(), { compare: 'none' })).value, 'Online store orders are the Orders tile');
  assert.equal(c.rows[1].source.id, 'triple_whale');
  await useFixtures({ 'hub-store': j => { const x = structuredClone(j); x.brands[0].cur.amazon.sales = 0; return x; } });
  assert.equal((await M.salesChannels(nl(), WEEK())).show, false);
  await useFixtures();
});

await ok('products: rows from the store read, approx, shares of the listed sales', async () => {
  const p = await M.productRows(nl(), WEEK());
  assert.equal(p.rows.length, 4);
  assert.equal(p.approx, true);
  assert.match(p.note, /first 3 items per order, top 12/);
  assert.ok(Math.abs(p.rows.reduce((t, r) => t + r.share, 0) - 1) < 1e-9);
  assert.equal(p.top.title, 'Tour Wedge Set');
  env(p, 'productRows');
});

await ok('stock: low and out against the low line (default 30 days), never Supply cover_days; no feed is not_connected', async () => {
  const products = await M.productRows(nl(), WEEK());
  const s = M.stockRowsFrom({ brands: sampleSupplyBrands(NL), state: sampleSupplyState(NL), stockads: sampleStockAds(NL), products }, { win: WEEK() });
  const by = Object.fromEntries(s.rows.map(r => [r.id, r]));
  assert.equal(s.lowDays, 30);
  assert.equal(by.p_nl_2.status, 'low');
  assert.equal(by.p_nl_3.status, 'out');
  assert.equal(by.p_nl_3.daysLeft, 0);
  assert.ok(by.p_nl_3.restock, 'a restock on the way');
  assert.equal(by.p_nl_1.status, 'ok');
  assert.equal(s.spendOnLow, 3100 + 1600);
  assert.equal(s.lowOrOut, 2);
  assert.deepEqual(s.rows.map(r => r.status).slice(0, 2), ['out', 'low'], 'out first');
  env(s, 'stockRowsFrom');
  /* Supply's order cover is 180 days on a live brand: it never makes 44 or 133 days "low" */
  const st180 = { ...sampleSupplyState(NL), settings: { cover_days: 180 } };
  const c = M.stockRowsFrom({ brands: sampleSupplyBrands(NL), state: st180, stockads: sampleStockAds(NL), products }, { win: WEEK() });
  assert.deepEqual(c.rows.map(r => [r.id, r.status]).sort(), [['p_nl_1', 'ok'], ['p_nl_2', 'low'], ['p_nl_3', 'out'], ['p_nl_4', 'ok']]);
  assert.equal(c.spendOnLow, 4700);
  /* the brand's own low line moves it */
  assert.equal(M.stockRowsFrom({ brands: sampleSupplyBrands(NL), state: sampleSupplyState(NL), products }, { win: WEEK(), lowDays: 60 }).rows.find(r => r.id === 'p_nl_1').status, 'low');
  const none = M.stockRowsFrom({ brands: sampleSupplyBrands(CK), state: null }, { win: WEEK() });
  assert.equal(none.state, 'not_connected');
  assert.deepEqual(none.rows, []);
  assert.equal(none.spendOnLow, null);
  const bad = M.stockRowsFrom({ brands: null, error: 'HTTP 500' }, { win: WEEK() });
  assert.equal(bad.state, 'error');
  assert.match(bad.stateNote, /^Stock did not load: HTTP 500/);
});

await ok('Meta spend by product joins by id with or without a stock feed; a failed read is an error, not zeros', async () => {
  const products = await M.productRows(nl(), WEEK());
  const sp = M.productSpendFrom(sampleStockAds(NL), { win: WEEK() });
  assert.equal(sp.byId.p_nl_1.adSpend30, 9800);
  assert.ok(sp.byId.p_nl_1.adIds.includes('ad_nl_101'));
  const t = productTable(products, null, sp);
  assert.ok(t.every(r => r.onHand == null), 'no feed: no stock numbers on the rows');
  assert.equal(t.find(r => r.id === 'p_nl_1').adSpend30, 9800, 'no feed: the Ads band still has spend');
  const failed = M.productSpendFrom(null, { win: WEEK(), error: 'HTTP 502' });
  assert.equal(failed.state, 'error');
  assert.match(failed.stateNote, /did not load: HTTP 502/);
  assert.ok(productTable(products, null, failed).every(r => r.adSpend30 == null), 'never $0 for a failed read');
  env(sp, 'productSpendFrom');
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
  const c = M.websiteFunnelFrom({ ga: { error: 'not_linked' } }, { win: WEEK() });
  assert.equal(c.state, 'not_connected');
  const e = M.websiteFunnelFrom({ ga: null, gaNote: 'HTTP 503' }, { win: WEEK() });
  assert.equal(e.state, 'error');
  assert.match(e.stateNote, /^Google Analytics did not load: HTTP 503/);
  const ep = M.websiteFunnelFrom({ ga: null, gaNote: 'HTTP 503', storeFunnel: sf }, { win: WEEK() });
  assert.match(ep.source.note, /did not load/);
  assert.equal(a.base, 'sessions');
  assert.equal(a.steps[2].prevRate, ga.prev.checkouts / ga.prev.sessions, 'previous on the same base as now');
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
  assert.equal(L.modelSource, 'triple_whale');
  assert.equal(M.landingRowsFrom({ ga, creative: ads, links: sampleAdLinks(), model: 'platform' }, { win: WEEK() }).modelSource, 'meta');
  const failed = M.landingRowsFrom({ ga, creative: [], adsState: 'error', adsNote: 'HTTP 500', links: sampleAdLinks() }, { win: WEEK() });
  assert.equal(failed.unreadSpend, null, 'a failed ads read is never $0');
  assert.match(failed.adsNote, /Meta ads did not load: HTTP 500/);
  const gaBad = M.landingRowsFrom({ ga: null, gaNote: 'timeout', creative: ads, links: sampleAdLinks() }, { win: WEEK() });
  assert.equal(gaBad.gaState, 'error');
  assert.match(gaBad.gaNote, /did not load: timeout/);
});

await ok('landing pages: two Analytics rows on one page add every count, engagement weighted by sessions', () => {
  const ga = { cur: { sessions: 2000 }, landing: [
    { page: '/products/x', sessions: 600, addToCarts: 60, ecommercePurchases: 30, purchaseRevenue: 3000, engagementRate: 0.5, prev: { sessions: 500 } },
    { page: '/products/x/', sessions: 400, addToCarts: 40, ecommercePurchases: 20, purchaseRevenue: 2000, engagementRate: 0.75, prev: { sessions: 300 } }] };
  const L = M.landingRowsFrom({ ga, creative: [] }, { win: WEEK() });
  assert.equal(L.rows.length, 1);
  const r = L.rows[0];
  assert.equal(r.sessions, 1000); assert.equal(r.orders, 50); assert.equal(r.carts, 100); assert.equal(r.pageSales, 5000); assert.equal(r.prevSessions, 800);
  assert.equal(r.conversion, 0.05);
  assert.equal(r.engaged, 0.6);
  assert.equal(r.bounce, 0.4);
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

await ok('website reads: ad links in up to 3 rounds (only the ones not read yet), the drill on a sheet', async () => {
  const R = await import('../pages/store/reads.js');
  const w = WEEK();
  const log = [];
  setReader(async (path, { worker }) => {
    log.push((worker === 'ah' ? 'ah ' : 'profit ') + path);
    const p = path.split('?')[0], q = new URLSearchParams(path.split('?')[1]);
    if (p === '/api/google/website') return sampleWebsite((await fixture('hub-store')).brands[0]);
    if (p === '/api/google/website-drill') return { kind: 'page', value: q.get('value'), days: [{ date: '2026-11-21', sessions: 10, ecommercePurchases: 1 }, { date: '2026-11-22', sessions: 12, ecommercePurchases: 2 }] };
    if (p === '/api/ad-creatives') { const ids = q.get('ads').split(','); return { assets: Object.fromEntries(ids.slice(0, 3).map(id => [id, { link: 'https://www.example.com/products/x?i=' + id }])) }; }
    const f = fixtureFor(path, worker);
    if (!f) throw Object.assign(new Error('No fixture ' + path), { status: 404 });
    let j = await fixture(f.name);
    if (f.name === 'hub-creative') { j = structuredClone(j); j.ads.forEach((a, i) => { a.id = String(1200000 + i); }); }
    return shapeSample(j, f);
  });
  resetCache();
  const x = await R.websiteRead(nl(), w, { model: 'tw_pixel' });
  const rounds = log.filter(l => /ad-creatives/.test(l)).map(l => new URLSearchParams(l.split('?')[1]).get('ads').split(','));
  assert.equal(rounds.length, 3, 'three rounds');
  assert.ok(rounds[1].every(id => !rounds[0].slice(0, 3).includes(id)), 'a later round asks only the ads not read yet');
  assert.equal(x.landing.unread, 0, '9 ads, 3 per round: all read');
  const row = x.landing.rows.find(r => r.gaPage);
  const days = await R.drillRead(nl(), w, x.ga, row);
  assert.ok(log.some(l => /website-drill\?.*kind=page&value=/.test(l)));
  assert.deepEqual(days.days.map(d => d.orders), [1, 2]);
  await useFixtures();
});

await ok('every Store read carries source, window, asOf and state', async () => {
  const R = await import('../pages/store/reads.js');
  const w = WEEK();
  const s = await R.salesRead(nl(), w, { compare: 'previous' });
  for (const k of ['sales', 'orders', 'aov', 'nc', 'disc', 'refunds', 'walk', 'days', 'channels']) env(s[k], 'sales.' + k);
  const p = await R.productsRead(nl(), w);
  env(p.products, 'products'); env(p.stock, 'stock'); env(p.spend, 'spend');
  const x = await R.websiteRead(nl(), w, { model: 'tw_pixel' });
  env(x.funnel, 'funnel'); env(x.landing, 'landing');
  assert.ok(x.landing.rows.some(r => r.adCount > 0 && r.adSpend > 0 && r.roas != null), 'a page lists ads with spend and ROAS');
  const c = await R.productsRead(ck(), w);
  assert.equal(c.stock.state, 'not_connected');
  assert.ok(c.products.rows.length > 0, 'Copper Kettle: sales still draw');
  assert.equal(c.spend.state, 'ok', 'Copper Kettle: Meta spend by product read without a feed');
});

done('store');
