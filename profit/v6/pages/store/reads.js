/* Store: the reads (GET only, through metrics.js and reads.js load()). The sample world answers the routes with no
   fixture from sample.js (data.js is not edited), branching on isSample() before load().
     Sales     /api/client, /api/hub/store (metrics: store sales, orders, AOV, new customers, discounts, refunds,
               the sales walk, the days, the channels) plus the ad spend reads behind Store MER
     Products  /api/hub/store (products), ah /api/supply/client?what=brands, then what=state only when the brand has
               a feed (no feed answers 404 on state), /api/hub/stockads (Meta spend by product, fixed last 30 days),
               /api/hub/creative on a row's sheet (ad names)
     Website   ah /api/google/website (Analytics), /api/hub/store (the pixel funnel when Analytics is missing),
               /api/hub/creative (Meta ads by the model picked), ah /api/ad-creatives (each spending ad's link, in rounds
               until all are read, top spend first), ah /api/google/website-drill when a page's sheet opens
   Never /api/shopify/daily (not on the client allowlist). */

import { isSample, settingNow } from '../../data.js';
import { load, enc } from '../../reads.js';
import * as M from '../../metrics.js';
import { goalFor } from '../../goals.js';
import { compareWindow, localDate } from '../../window.js';
import { sampleSupplyBrands, sampleSupplyState, sampleStockAds, sampleStoreProducts, sampleWebsite, sampleAdLinks, sampleDrill } from './sample.js';

const okN = v => v != null && v !== '' && isFinite(+v);
const errNote = r => (r && r.error ? String(r.error.message || r.error) : null);
const iso = t => (t ? new Date(t).toISOString() : null);

/** Store > Sales: every number the page prints. v7 (the new look) also reads the orders' new and returning split
    (the same orders read with its breakdown on; the numbers are the same). */
export async function salesRead(brand, win, { compare = 'none', v7 = false } = {}) {
  const o = { compare, goal: false };
  const oneDay = win.days === 1;
  const [sales, orders, aov, nc, disc, refunds, spend, mer, walk, days, channels, goal] = await Promise.all([
    M.storeSales(brand, win, { ...o, breakdown: false }), M.orders(brand, win, { ...o, breakdown: !!v7 }), M.aov(brand, win, { ...o, breakdown: false }), M.newCustomers(brand, win, { ...o, breakdown: false }),
    M.discounts(brand, win, { compare }), M.refunds(brand, win, { compare }),
    M.adSpend(brand, win, { compare: 'none', goal: false, breakdown: false }), M.storeMer(brand, win, { compare: 'none', goal: false, breakdown: false }),
    M.salesWalk(brand, win, { compare }), M.salesByDay(brand, win), M.salesChannels(brand, win),
    goalFor(brand, 'store_mer', { date: win.to, from: win.from, preset: win.preset }).catch(() => null),
  ]);
  let hours = null, cmpHours = null;
  if (oneDay) {
    const cw = compare && compare !== 'none' ? compareWindow(win, compare) : null;
    [hours, cmpHours] = await Promise.all([M.dayHours(brand, win.to), cw ? M.dayHours(brand, cw.to) : Promise.resolve(null)]);
  }
  /* audit B-20 (2026-12-06): hours are kept per day, so "Sales by hour" shows only when one day is picked; a range
     used to show its last day under the range's name */
  return { sales, orders, aov, nc, disc, refunds, spend, mer, walk, days, channels, goal, hours, cmpHours };
}

/** Store > Products: product sales, the stock feed (brands first, state only with a feed), Meta spend by product
    (read with or without a feed). A failed read carries its reason ("did not load"), never "not connected". */
export async function productsRead(brand, win) {
  const act = brand.id;
  const lowDays = +settingNow(`brand:${act}.stock_low_days`, 30) || 30;
  const pw = compareWindow(win, 'previous');
  let [products, prevProducts] = await Promise.all([M.productRows(brand, win), M.productRows(brand, pw).catch(() => null)]);
  if (isSample() && !products.rows.length && sampleStoreProducts(act)) products = M.productRowsFrom(sampleStoreProducts(act), { brand, win, asOf: Date.now() - 4 * 60e3 });
  /* sample: the fixture week scales every product by the same factor, so the period before is given each product's own
     drift (a pure function of its id) to show a real Rising and Fading */
  if (isSample() && products.rows.length) prevProducts = { ...products, rows: products.rows.map(r => { const k = [...r.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 7; const f = [0.62, 1.38, 0.88, 1.21, 0.71, 1.05, 1.5][k]; return { ...r, sales: okN(r.sales) ? Math.round(r.sales * f) : r.sales, orders: okN(r.orders) ? Math.round(r.orders * f) : r.orders }; }) };
  let brands = null, state = null, stockads = null, stockErr = null, adsErr = null, asOf = null;
  if (isSample()) {
    const today = localDate(brand.tz);
    brands = sampleSupplyBrands(act);
    if (brands.brands.length) state = sampleSupplyState(act, today);
    stockads = sampleStockAds(act, today);
  } else {
    const [b, a] = await Promise.all([load(`/api/supply/client?act=${enc(act)}&what=brands`, 'ah', { maxAge: 10 * 60e3 }), load(`/api/hub/stockads?act=${enc(act)}`, 'profit', { maxAge: 30 * 60e3 })]);
    brands = b.data; stockErr = errNote(b);
    stockads = a.data && Array.isArray(a.data.brands) ? a.data.brands.find(x => x && x.act_id === act) || null : null;
    adsErr = errNote(a) || (a.data && !stockads ? 'no row for this brand' : null);
    if (!stockErr && brands && Array.isArray(brands.brands) && brands.brands.length) {
      const s = await load(`/api/supply/client?act=${enc(act)}&what=state`, 'ah', { maxAge: 10 * 60e3 });
      state = s.data && !s.data.error ? s.data : null; asOf = iso(s.asOf);
      stockErr = errNote(s) || (s.data && s.data.error ? String(s.data.error) : null) || (!state ? 'no answer' : null);
    }
  }
  const spend = M.productSpendFrom(stockads, { win, error: adsErr });
  const stock = M.stockRowsFrom({ brands, state, stockads, products, error: stockErr }, { win, asOf, lowDays });
  /* review 2026-12-06: the period before is kept only when it is read the same way as this one (products7 comparable) */
  return { products, prevProducts: prevProducts && prevProducts.state === 'ok' && prevProducts.basis === products.basis && products.basis !== 'cart_orders' ? prevProducts : null, prevWin: pw, stock, spend };
}

/** The Meta ads behind a product's row (names and numbers from the ads read, the ids from stockads). */
export async function productAds(brand, win, ids) {
  if (!ids || !ids.length) return [];
  const list = await M.ads(brand, win);
  const want = new Set(ids.map(String));
  return list.filter(a => want.has(a.id)).sort((x, y) => (y.spend || 0) - (x.spend || 0));
}

/** Each ad's link: the ad creative read for EVERY spending ad (audit B-23 review: Lucky has 245), top spend first, in
    rounds: the worker reads at most 10 new creatives from Meta per call, so each round asks again for what is still
    missing, until everything is read or a round brings nothing new (then the rest is "not read", never "no link").
    An answered ad with no link is in the Map with link null. Sample: sample.js. -> Map(id -> { link, thumb }) */
export const AD_LINK_ROUNDS = 40;
export async function adLinks(ads) {
  if (isSample()) return sampleAdLinks();
  const out = new Map();
  let want = ads.filter(a => a.spend > 0 && /^\d{5,25}$/.test(a.id)).sort((x, y) => y.spend - x.spend).map(a => a.id);
  for (let round = 0; round < AD_LINK_ROUNDS && want.length; round++) {
    const got = await M.adCreatives(want, { fill: false });   // its own rounds below
    if (!got.size) break;
    got.forEach((v, id) => out.set(id, v));
    want = want.filter(id => !got.has(id));
  }
  return out;
}

/** Store > Website: Analytics (or the pixel funnel), the landing pages and the Meta ads pointing at them. */
export async function websiteRead(brand, win, { model } = {}) {
  const act = brand.id;
  const pw = compareWindow(win, 'previous');
  const storePath = `/api/hub/store?act=${enc(act)}&from=${win.from}&to=${win.to}`;
  let ga = null, gaNote = null, asOf = null;
  if (isSample()) {
    const s = await load(storePath, 'profit', { maxAge: 5 * 60e3 });
    const row = s.data && Array.isArray(s.data.brands) ? s.data.brands.find(x => x.act_id === act) || null : null;
    ga = sampleWebsite(row); asOf = iso(s.asOf);
  } else {
    const r = await load(`/api/google/website?act=${enc(act)}&from=${win.from}&to=${win.to}&pfrom=${pw.from}&pto=${pw.to}`, 'ah', { maxAge: 30 * 60e3 });
    ga = r.data; gaNote = errNote(r); asOf = iso(r.asOf);
  }
  const [sf, ads] = await Promise.all([M.storeFunnel(brand, win, { web: true }), M.adsState(brand, win, { model })]);
  const links = ads.rows.length ? await adLinks(ads.rows) : new Map();
  /* the headline is the store read, the same as Store > Sales (audit B-16); GA4 only for by day and by device */
  const funnel = M.websiteFunnelFrom({ ga, gaNote, storeFunnel: sf }, { brand, win, asOf, visits: true, storeFirst: true });
  const landing = M.landingRowsFrom({ ga, gaNote, creative: ads.rows, adsState: ads.state, adsNote: ads.stateNote, links, model }, { brand, win, asOf, visits: true });
  return { ga, gaNote, funnel, landing, adsState: ads.state, adsNote: ads.stateNote };
}

/** A page's picture and title (worker /api/page-card reads its og:image: stores refuse to be framed). Sample: none.
    -> { url, title, image, site } | null */
export async function pageCard(url) {
  if (!url || isSample()) return null;
  const r = await load(`/api/page-card?url=${enc(url)}`, 'profit', { maxAge: 24 * 3600e3 });
  return r.data && !r.data.error ? r.data : null;
}

/** Store > Funnel: the visits funnel only (Analytics, else the Triple Whale pixel), no landing pages or ads. */
export async function funnelRead(brand, win) {
  const act = brand.id;
  const pw = compareWindow(win, 'previous');
  let ga = null, gaNote = null, asOf = null;
  if (isSample()) {
    const s = await load(`/api/hub/store?act=${enc(act)}&from=${win.from}&to=${win.to}`, 'profit', { maxAge: 5 * 60e3 });
    const row = s.data && Array.isArray(s.data.brands) ? s.data.brands.find(x => x.act_id === act) || null : null;
    ga = sampleWebsite(row); asOf = iso(s.asOf);
  } else {
    const r = await load(`/api/google/website?act=${enc(act)}&from=${win.from}&to=${win.to}&pfrom=${pw.from}&pto=${pw.to}`, 'ah', { maxAge: 30 * 60e3 });
    ga = r.data; gaNote = errNote(r); asOf = iso(r.asOf);
  }
  const sf = await M.storeFunnel(brand, win);
  return { ga: ga && !ga.error ? ga : null, funnel: M.websiteFunnelFrom({ ga, gaNote, storeFunnel: sf }, { brand, win, asOf, visits: true }) };
}

/** One landing page by day (the sheet). -> { days: [{ date, sessions, orders }] } or null */
export async function drillRead(brand, win, ga, row) {
  if (!row || !row.gaPage) return null;
  let j;
  if (isSample()) j = sampleDrill(ga, row.gaPage);
  else {
    const pw = compareWindow(win, 'previous');
    const r = await load(`/api/google/website-drill?act=${enc(brand.id)}&from=${win.from}&to=${win.to}&pfrom=${pw.from}&pto=${pw.to}&kind=page&value=${enc(row.gaPage)}`, 'ah', { maxAge: 30 * 60e3 });
    j = r.data;
  }
  if (!j || j.error) return null;
  return { days: (j.days || []).map(d => ({ date: d.date, sessions: d.sessions ?? null, orders: d.ecommercePurchases ?? d.purchases ?? null })) };
}
