/* Store pages: the sample world for the reads that have no fixture in pages/_sample (data.js is not edited).
   Everything agrees with the fixtures: Northlake Golf's 4 products are hub-store.json's ids, the website's sessions,
   add to carts and orders are the hub store read's own for the same window, the ad links point the ads of
   hub-creative.json at example.com pages. Copper Kettle Pets has no stock feed and no Google Analytics. Sample only. */

const NL = 'brand_northlake_golf', CK = 'brand_copper_kettle_pets';
const SITE = 'https://www.example.com';
const plus = (d, n) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const round = v => Math.round(v);

/** /api/supply/client?what=brands: only Northlake Golf has a stock feed. */
export const sampleSupplyBrands = act => ({ brands: act === NL ? [{ id: 'sup_northlake', act_id: NL, name: 'Northlake Golf', makes: false, buys: true, active: true }] : [] });

/** /api/supply/client?what=state for Northlake Golf: one low, one out with a restock on the way, two fine. */
export function sampleSupplyState(act, today = '2026-11-28') {
  if (act !== NL) return null;
  return {
    today, settings: { cover_days: 30 },
    products: [
      { id: 'p_nl_1', title: 'Tour Wedge Set', status: 'ok', onHand: 420, velocity: 9.5, runOutDays: 44, incoming: 0, incomingLands: null,
        variants: [{ axis: '52 degree', onHand: 160, runOutDays: 50, isCore: true, velocity: 3.2 }, { axis: '56 degree', onHand: 120, runOutDays: 36, isCore: true, velocity: 3.3 }, { axis: '60 degree', onHand: 140, runOutDays: 47, isCore: true, velocity: 3 }] },
      { id: 'p_nl_2', title: 'Milled Putter', status: 'low', onHand: 95, velocity: 6, runOutDays: 16, incoming: 0, incomingLands: null,
        variants: [{ axis: 'Right hand', onHand: 80, runOutDays: 16, isCore: true, velocity: 5 }, { axis: 'Left hand', onHand: 15, runOutDays: 15, isCore: true, velocity: 1 }] },
      { id: 'p_nl_3', title: 'Driver', status: 'out', onHand: 0, velocity: 2.5, runOutDays: 0, incoming: 120, incomingLands: plus(today, 9), variants: [] },
      { id: 'p_nl_4', title: 'Rope Hat', status: 'ok', onHand: 2400, velocity: 18, runOutDays: 133, incoming: 0, incomingLands: null,
        variants: [{ axis: 'Navy', onHand: 1300, runOutDays: 140, isCore: true, velocity: 9 }, { axis: 'White', onHand: 1100, runOutDays: 122, isCore: true, velocity: 9 }] },
    ],
  };
}

/** /api/hub/stockads for Northlake Golf: Meta spend tied to each product over the last 30 days (fixed window). */
export function sampleStockAds(act, today = '2026-11-28') {
  if (act !== NL) return { act_id: act, from: plus(today, -30), to: today, spend: 0, mapped: 0, products: {}, ads: {}, adsets: [] };
  return {
    act_id: NL, name: 'Northlake Golf', from: plus(today, -30), to: today, model: 'lastPlatformClick', spend: 18900, mapped: 17400,
    products: { p_nl_1: { spend: 9800, orders: 210, ads: 4 }, p_nl_2: { spend: 3100, orders: 88, ads: 3 }, p_nl_3: { spend: 1600, orders: 21, ads: 1 }, p_nl_4: { spend: 2900, orders: 140, ads: 3 } },
    ads: { ad_nl_101: [['p_nl_1', 40], ['p_nl_4', 12]], ad_nl_102: [['p_nl_1', 18]], ad_nl_103: [['p_nl_3', 9]], ad_nl_111: [['p_nl_4', 30], ['p_nl_2', 6]], ad_nl_112: [['p_nl_2', 20]],
      ad_nl_121: [['p_nl_1', 25]], ad_nl_122: [['p_nl_1', 10]], ad_nl_131: [['p_nl_2', 14]], ad_nl_141: [['p_nl_4', 4]] },
    adsets: [],
  };
}

/** The products of Copper Kettle Pets (hub-store.json holds Northlake only), hub store shaped. */
export function sampleStoreProducts(act) {
  if (act !== CK) return null;
  return { brands: [{ act_id: CK, name: 'Copper Kettle Pets', products: [
    { id: 'p_ck_1', title: 'Salmon Bites', orders: 92, revenue: 4100 },
    { id: 'p_ck_2', title: 'Joint Chews', orders: 71, revenue: 3300 },
    { id: 'p_ck_3', title: 'Kettle Bowl', orders: 38, revenue: 1900 },
  ] }] };
}

const PAGES = [
  { page: '/', title: 'Northlake Golf', s: 0.30, o: 0.22, e: 0.48 },
  { page: '/collections/black-friday', title: 'Black Friday', s: 0.22, o: 0.26, e: 0.66 },
  { page: '/products/tour-wedge-set', title: 'Tour Wedge Set', s: 0.14, o: 0.14, e: 0.61 },
  { page: '/pages/gift-guide', title: 'Gift guide', s: 0.12, o: 0.18, e: 0.70 },
  { page: '/products/milled-putter', title: 'Milled Putter', s: 0.08, o: 0.10, e: 0.57 },
  { page: '/products/rope-hat', title: 'Rope Hat', s: 0.06, o: 0.04, e: 0.39 },
];
/* atcSessions / checkoutSessions: visits with the event (what the page reads); addToCarts: GA4's click count, about 3x */
const block = c => c ? { sessions: c.sessions, addToCarts: round((c.carts || 0) * 3.1), atcSessions: c.carts, checkouts: round((c.carts || 0) * 0.9), checkoutSessions: round((c.carts || 0) * 0.63), ecommercePurchases: c.orders, purchaseRevenue: c.revenue, engagementRate: 0.58 } : null;

/** /api/google/website, Analytics shaped, made from the hub store read of the same window (its sessions, carts and
    orders), so the two funnels agree. storeRow: the hub store brand row; null (Copper Kettle) answers not linked. */
export function sampleWebsite(storeRow) {
  if (!storeRow || !storeRow.cur || !(storeRow.cur.sessions > 0)) return { error: 'not_linked', what: 'ga4' };
  const c = storeRow.cur, cur = block(c), prev = block(storeRow.prev);
  const cartRate = c.sessions ? c.carts / c.sessions : 0;
  const days = (storeRow.series || []).map(d => ({ date: d.date, sessions: d.sessions, addToCarts: round(d.sessions * cartRate), checkouts: round(d.sessions * cartRate * 0.63), ecommercePurchases: d.orders, purchases: d.orders, purchaseRevenue: d.revenue, revenue: d.revenue }));
  const landing = PAGES.map(p => ({ page: p.page, pageTitle: p.title, sessions: round(c.sessions * p.s), engagementRate: p.e, addToCarts: round(c.carts * p.o * 3.2), atcSessions: round(c.carts * p.o * 1.05), checkouts: round(c.carts * p.o * 0.63), checkoutSessions: round(c.carts * p.o * 0.5),
    ecommercePurchases: round(c.orders * p.o), purchaseRevenue: round(c.revenue * p.o), prev: prev ? { sessions: round(prev.sessions * p.s) } : null }));
  /* checkout share of carts per device: mobile drops more at checkout (the leak the Funnel page names) */
  const devices = [['mobile', 0.71, 0.82, 0.58], ['desktop', 0.26, 1.45, 0.74], ['tablet', 0.03, 0.9, 0.6]].map(([device, s, k, ck]) => ({ device, sessions: round(c.sessions * s), addToCarts: round(c.carts * s * 3.1), atcSessions: round(c.carts * s), checkoutSessions: round(c.carts * s * ck), ecommercePurchases: round(c.orders * s * k) }));
  const channels = [['Paid Social', 0.46, 0.7], ['Organic Search', 0.17, 1.3], ['Direct', 0.14, 1.6], ['Email', 0.09, 2.4], ['Paid Search', 0.08, 1.1], ['Organic Social', 0.06, 0.45]].map(([group, s, k]) => ({ group, sessions: round(c.sessions * s), addToCarts: round(c.carts * s * k * 3.1), ecommercePurchases: round(c.orders * s * k), prev: prev ? { sessions: round(prev.sessions * s) } : null }));
  const n = days.length, ks = prev && c.sessions ? prev.sessions / c.sessions : null, ko = prev && c.orders ? prev.ecommercePurchases / c.orders : null;
  const prev_days = ks ? days.map(d => ({ date: plus(d.date, -n), sessions: round(d.sessions * ks), ecommercePurchases: round(d.ecommercePurchases * ko), purchases: round(d.ecommercePurchases * ko) })) : [];
  return { property: 'sample', cur, prev, days, prev_days, landing, devices, channels };
}

/** /api/ad-creatives for hub-creative.json's ads: where each one sends people. Two links were not read. */
export function sampleAdLinks() {
  const at = (p, c) => SITE + p + '?utm_source=meta&utm_campaign=' + c;
  return new Map([
    ['ad_nl_101', { link: at('/collections/black-friday', 'bf'), thumb: null }],
    ['ad_nl_102', { link: at('/collections/black-friday/', 'bf'), thumb: null }],
    ['ad_nl_111', { link: at('/pages/gift-guide', 'pb'), thumb: null }],
    ['ad_nl_112', { link: at('/pages/gift-guide', 'pb'), thumb: null }],
    ['ad_nl_121', { link: at('/products/tour-wedge-set', 'wedge'), thumb: null }],
    ['ad_nl_122', { link: at('/products/tour-wedge-set', 'wedge'), thumb: null }],
    ['ad_nl_131', { link: at('/products/milled-putter', 'putter'), thumb: null }],
  ]);
}

/** /api/google/website-drill for one landing page: its share of the site's days. */
export function sampleDrill(ga, page) {
  if (!ga || ga.error || !ga.cur) return null;
  const row = (ga.landing || []).find(r => r.page === page);
  const share = row && ga.cur.sessions ? row.sessions / ga.cur.sessions : 0;
  const oShare = row && ga.cur.ecommercePurchases ? row.ecommercePurchases / ga.cur.ecommercePurchases : 0;
  return { kind: 'page', value: page, cur: row || {}, prev: null,
    days: (ga.days || []).map(d => ({ date: d.date, sessions: round(d.sessions * share), ecommercePurchases: round(d.ecommercePurchases * oShare), purchases: round(d.ecommercePurchases * oShare) })), prev_days: [], devices: [] };
}

/* ---------- the two charts with no read yet (sample only, gateChart data: 'sample') ---------- */
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const HEAT_COLS = ['12a', '3a', '6a', '9a', '12p', '3p', '6p', '9p'];
/** Orders by weekday and 3 hour block, adding to the orders total (1,039 for the fixture week). */
export function sampleOrderHeat(total = 1039) {
  const dw = [0.12, 0.13, 0.13, 0.14, 0.15, 0.17, 0.16], hw = [0.02, 0.01, 0.05, 0.14, 0.2, 0.22, 0.24, 0.12];
  const rows = DAYS.map((label, i) => ({ label, cells: hw.map(w => round(total * dw[i] * w)) }));
  const sum = rows.reduce((t, r) => t + r.cells.reduce((a, b) => a + b, 0), 0);
  rows[5].cells[6] += total - sum;
  return { rows, cols: HEAT_COLS, total };
}
/** Orders by order value, $25 bins, adding to the orders total; median about the fixture AOV. */
export function sampleOrderValues(total = 1039) {
  const w = [0.06, 0.12, 0.19, 0.2, 0.14, 0.1, 0.07, 0.05, 0.03, 0.02, 0.01];
  const bins = w.map((x, i) => ({ from: i * 25, to: (i + 1) * 25, count: round(total * x) }));
  bins[3].count += total - bins.reduce((t, b) => t + b.count, 0);
  return { bins, median: 79, total };
}
