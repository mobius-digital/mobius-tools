/* Sample-world objects in the spec 2.1 and 2.2 shapes, for the design sheet only. No API, no metrics.js.
   Northlake Golf, last 7 days (Nov 21 to 27): the same world as pages/_sample, so #/design and #/data print the
   same store sales, spend and MER ($90,500, $25,000, 3.62x). The numbers agree with each other: platform rows add up to
   ad spend, campaigns add up to Meta, ad sets to campaigns, ads to ad sets, store MER is sales over spend,
   and the orders listed behind one ad add up to its credited sales. Ratios are written in as the metrics
   layer would send them (the sheet never divides). */

import { APP_NAME } from '../../config.js';

const MIN = 60e3;
const ago = m => new Date(Date.now() - m * MIN).toISOString();
const DATES = ['2026-11-21', '2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27'];
const PREV = ['2026-11-14', '2026-11-15', '2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20'];
const YEAR = ['2025-11-21', '2025-11-22', '2025-11-23', '2025-11-24', '2025-11-25', '2025-11-26', '2025-11-27'];
const ser = (dates, vals) => dates.map((date, i) => ({ date, value: vals[i] }));

export const SRC = {
  shopify: { id: 'shopify', name: 'Shopify', note: null },
  tw: { id: 'triple_whale', name: 'Triple Whale', note: null },
  meta: { id: 'meta', name: 'Meta', note: null },
  google: { id: 'google', name: 'Google', note: 'Google Ads spend, read through Triple Whale' },
  tiktok: { id: 'tiktok', name: 'TikTok', note: null },
  amazon: { id: 'amazon', name: 'Amazon', note: null },
  klaviyo: { id: 'klaviyo', name: 'Klaviyo', note: null },
  app: { id: 'app', name: APP_NAME, note: 'Worked out here from two sources' },
  mixed: { id: 'mixed', name: 'All ad platforms', note: 'Meta, Google, TikTok and custom ad spend, each from the platform' },
};

export const WIN = { preset: '7d', from: '2026-11-21', to: '2026-11-27', days: 7, tz: 'America/Chicago', label: 'Last 7 days', dates: 'Nov 21 to 27', partial: false };
export const WIN_PREV = { preset: 'custom', from: '2026-11-14', to: '2026-11-20', days: 7, tz: 'America/Chicago', label: 'Previous period', dates: 'Nov 14 to 20', partial: false };
export const WIN_YEAR = { preset: 'custom', from: '2025-11-21', to: '2025-11-27', days: 7, tz: 'America/Chicago', label: 'Previous year', dates: 'Nov 21 to 27, 2025', partial: false };
export const WIN_TODAY = { preset: 'today', from: '2026-11-28', to: '2026-11-28', days: 1, tz: 'America/Chicago', label: 'Today', dates: 'Nov 28', partial: true };

export const BRAND = { id: 'brand_northlake_golf', slug: 'northlake-golf', name: 'Northlake Golf', color: '#1E5A3C', tz: 'America/Chicago', currency: 'USD', status: 'active', handsOff: false, connections: ['shopify', 'triple_whale', 'meta', 'google', 'klaviyo'] };
export const BRANDS = [
  BRAND,
  { id: 'brand_harbor_and_pine', slug: 'harbor-and-pine', name: 'Harbor & Pine', color: '#2B4A6F', tz: 'America/New_York', handsOff: false },
  { id: 'brand_tallgrass_apparel', slug: 'tallgrass-apparel', name: 'Tallgrass Apparel', color: '#7A5A1E', tz: 'America/Chicago', handsOff: false },
  { id: 'brand_copper_kettle_pets', slug: 'copper-kettle-pets', name: 'Copper Kettle Pets', color: '#8A3B12', tz: 'America/Denver', handsOff: false },
  { id: 'brand_summit_sticks', slug: 'summit-sticks', name: 'Summit Sticks', color: '#3E3A6B', tz: 'America/Los_Angeles', handsOff: true },
  { id: 'brand_brightside_patch', slug: 'brightside-patch', name: 'Brightside Patch', color: '#9A2F5A', tz: 'America/Chicago', handsOff: false },
  { id: 'brand_fairway_supply', slug: 'fairway-supply', name: 'Fairway Supply', color: '#2F6B5E', tz: 'America/Phoenix', handsOff: false },
];
export const ME = { email: 'sam@example.com', name: 'Sam Rivera', role: 'team', photo: null };

/* ---------- day by day: the same numbers as pages/_sample (client.json, hub-paid-*.json) ---------- */
const SALES = [10200, 11450, 9800, 12650, 13100, 14900, 18400];          // 90,500
const SALES_PREV = [9152, 10273, 8793, 11350, 11754, 13369, 16509];      // 81,200
const SALES_YEAR = SALES.map(v => Math.round(v * 0.74));
const META = [2400, 2550, 2300, 2700, 2850, 3100, 3900];                  // 19,800
const GOOG = [600, 620, 580, 650, 700, 750, 900];                         // 4,800
const EXTRA = [0, 0, 0, 0, 0, 0, 400];                                    // 400
const SPEND = META.map((v, i) => v + GOOG[i] + EXTRA[i]);                 // 25,000
const SPEND_PREV = [2700, 2853, 2592, 3015, 3195, 3465, 4680];            // 22,500
const r2 = v => Math.round(v * 100) / 100;
const MER = SALES.map((v, i) => r2(v / SPEND[i]));
const MER_PREV = SALES_PREV.map((v, i) => r2(v / SPEND_PREV[i]));
const ORDERS = [118, 131, 112, 145, 150, 171, 212];                       // 1,039
const NEW = [70, 80, 66, 88, 90, 104, 130];                               // 628
const NEW_REV = [6100, 6950, 5700, 7650, 7900, 9050, 11300];              // 54,650
export const SALES_SERIES = ser(DATES, SALES);
export const SPEND_SERIES = ser(DATES, SPEND);
export const SALES_PREV_SERIES = ser(PREV, SALES_PREV);
export const SALES_YEAR_SERIES = ser(YEAR, SALES_YEAR);
export const HOURS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((hour, i) => ({ hour, value: [260, 150, 100, 80, 90, 200, 440, 740, 1050, 1360, 1540, 1640, 1780, 1670, 1230][i] }));
export const HOURS_YDAY = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((hour, i) => ({ hour, value: [240, 140, 90, 80, 80, 180, 390, 640, 910, 1170, 1310, 1430, 1530, 1450, 1390][i] }));
export const MARKS = [{ date: '2026-11-24', label: 'Budget raised to $1,875 a day on BFCM 2026', kind: 'budget' }, { date: '2026-11-26', label: 'Email: Black Friday early access', kind: 'email' }];

const cmp = (kind, window, value, now, better) => ({ kind, window, value, delta: now - value, deltaPct: value ? (now - value) / value : null, better });

const DEF = (text, formula) => ({ text, formula });
const base = (o) => ({ currency: 'USD', window: WIN, asOf: ago(4), state: 'ok', stateNote: null, compare: null, goal: null, series: null, compareSeries: null, breakdown: null, includes: null, attribution: null, ordersRoute: null, brandId: BRAND.id, ...o });

export const GOALS = {
  store: { measure: 'store_mer', value: 2.6, format: 'ratio', name: 'Sale goal 2.6x', rung: 'sale', source: SRC.app, setBy: 'sam@example.com', setAt: '2026-11-02T15:00:00Z' },
  meta: { measure: 'roas', value: 2.2, format: 'ratio', name: 'Meta goal 2.2x', rung: 'platform', source: SRC.app, setBy: 'sam@example.com', setAt: '2026-11-02T15:00:00Z' },
  cpa: { measure: 'cpa', value: 35, format: 'money', name: 'Goal CPA $35', rung: 'brand', source: SRC.app, setBy: 'sam@example.com', setAt: '2026-11-02T15:00:00Z' },
  sale: { measure: 'sales', value: 120000, format: 'money', name: 'Sale goal $120,000', rung: 'sale', source: SRC.app, setBy: 'sam@example.com', setAt: '2026-11-01T15:00:00Z' },
  none: { measure: 'store_mer', value: null, format: 'ratio', name: 'No goal set', rung: 'none', source: null, setBy: null, setAt: null },
};

/* ---------- breakdowns ---------- */
const share = (rows, total) => rows.map(r => ({ format: 'money', negative: false, children: null, ...r, share: total ? Math.abs(r.value) / total : null, children: r.children ? share(r.children, r.value) : null }));
export const SPEND_BREAKDOWN = {
  kind: 'sum', total: 25000, sumsToValue: true,
  rows: share([
    { id: 'meta', label: 'Meta', value: 19800, source: SRC.meta, children: [
      { id: 'c1', label: 'BFCM 2026', value: 13200, source: SRC.meta },
      { id: 'c2', label: 'Evergreen | CBO', value: 4800, source: SRC.meta },
      { id: 'c3', label: 'Giveaway | Leads', value: 1800, source: SRC.meta }] },
    { id: 'google', label: 'Google', value: 4800, source: SRC.google, children: [
      { id: 'g1', label: 'PMax | All products', value: 2800, source: SRC.google },
      { id: 'g2', label: 'Brand Search', value: 1200, source: SRC.google },
      { id: 'g3', label: 'Shopping | Clubs', value: 800, source: SRC.google }] },
    { id: 'extra', label: 'Custom ad spend', value: 400, source: SRC.app }], 25000),
};
export const SALES_BREAKDOWN = {
  kind: 'sum', total: 90500, sumsToValue: true, note: 'Not included: Amazon',
  rows: share([
    { id: 'gross', label: 'Gross sales', value: 104300, source: SRC.shopify },
    { id: 'disc', label: 'Discounts', value: 14200, source: SRC.shopify, negative: true },
    { id: 'ret', label: 'Returns', value: 3700, source: SRC.shopify, negative: true },
    { id: 'ship', label: 'Shipping charged', value: 4100, source: SRC.shopify }], 90500),
};
export const MER_BREAKDOWN = { kind: 'formula', total: 3.62, sumsToValue: true, rows: [
  { id: 'sales', label: 'Store sales (all channels)', value: 90500, format: 'money', source: SRC.shopify },
  { id: 'spend', label: 'Ad spend', value: 25000, format: 'money', source: SRC.mixed, op: '÷' }] };

/* ---------- metrics ---------- */
export const M = {
  store_sales: base({ key: 'store_sales', label: 'Store sales (all channels)', value: 90500, format: 'money', source: SRC.shopify, includes: 'Every Shopify sales channel. Online store only is coming.', scope: 'all',
    compare: cmp('previous', WIN_PREV, 81200, 90500, true), goal: GOALS.sale, series: SALES_SERIES, compareSeries: SALES_PREV_SERIES, breakdown: SALES_BREAKDOWN,
    definition: DEF('Revenue after discounts and returns, plus shipping charged, without tax.', 'Gross sales - Discounts - Returns + Shipping') }),
  ad_spend: base({ key: 'ad_spend', label: 'Ad spend', value: 25000, format: 'money', source: SRC.mixed, compare: cmp('previous', WIN_PREV, 22500, 25000, null),
    series: SPEND_SERIES, compareSeries: ser(PREV, SPEND_PREV), breakdown: SPEND_BREAKDOWN, definition: DEF('Spend from every ad platform, each read from the platform itself.', 'All connected ad platforms + custom ad spend') }),
  store_mer: base({ key: 'store_mer', label: 'Store MER', value: 3.62, format: 'ratio', source: SRC.app, compare: cmp('previous', WIN_PREV, 3.6089, 3.62, true), goal: GOALS.store,
    series: ser(DATES, MER), compareSeries: ser(PREV, MER_PREV), breakdown: MER_BREAKDOWN, definition: DEF('Store sales for each dollar of ad spend.', 'Store sales / Ad spend') }),
  new_customer_mer: base({ key: 'new_customer_mer', label: 'New customer MER', value: 2.186, format: 'ratio', source: SRC.app, includes: 'Email first orders included', compare: cmp('previous', WIN_PREV, 2.1467, 2.186, true),
    series: ser(DATES, NEW_REV.map((v, i) => r2(v / SPEND[i]))), definition: DEF('First order sales for each dollar of ad spend.', 'New customer sales / Ad spend') }),
  cac: base({ key: 'cac', label: 'Cost per new customer', value: 39.81, format: 'money_precise', source: SRC.app, compare: cmp('previous', WIN_PREV, 40.18, 39.81, true), goal: { ...GOALS.cpa, measure: 'ncpa', name: 'Goal cost per new customer $45', value: 45 },
    series: ser(DATES, NEW.map((v, i) => r2(SPEND[i] / v))), definition: DEF('Ad spend for each new customer.', 'Ad spend / New customers') }),
  aov: base({ key: 'aov', label: 'AOV', value: 87.10, format: 'money_precise', source: SRC.shopify, compare: cmp('previous', WIN_PREV, 85.38, 87.10, true),
    series: ser(DATES, ORDERS.map((v, i) => r2(SALES[i] / v))), definition: DEF('Store sales for each paying order.', 'Store sales / Orders') }),
  orders: base({ key: 'orders', label: 'Orders', value: 1039, format: 'count', source: SRC.shopify, compare: cmp('previous', WIN_PREV, 951, 1039, true),
    series: ser(DATES, ORDERS), definition: DEF('Paying orders. Test, cancelled and $0 orders are left out.', null) }),
  meta_roas: base({ key: 'meta_roas', label: 'Meta ROAS', value: 2.7111, format: 'ratio', source: SRC.app, attribution: 'tw_pixel', compare: cmp('previous', WIN_PREV, 2.6788, 2.7111, true), goal: GOALS.meta,
    series: ser(DATES, [2.55, 2.62, 2.48, 2.74, 2.80, 2.71, 2.94]), ordersRoute: { brandId: BRAND.id, from: WIN.from, to: WIN.to, model: 'lastPlatformClick', by: 'platform', id: 'meta' },
    breakdown: { kind: 'formula', total: 2.7111, sumsToValue: true, rows: [{ id: 'cr', label: 'Credited sales', value: 48800, format: 'money', source: SRC.tw }, { id: 'sp', label: 'Meta spend, sales campaigns only', value: 18000, format: 'money', source: { ...SRC.meta, note: 'Sales campaigns only. Lead ads are left out.' }, op: '÷' }] },
    definition: DEF('Sales credited to Meta for each dollar spent on Meta sales campaigns.', 'Meta credited sales / Meta sales spend') }),
  new_customers: base({ key: 'new_customers', label: 'New customers', value: 628, format: 'count', source: SRC.shopify, compare: cmp('previous', WIN_PREV, 560, 628, true), series: ser(DATES, NEW) }),
  meta_spend: base({ key: 'meta_spend', label: 'Meta spend', value: 19800, format: 'money', source: SRC.meta, compare: cmp('previous', WIN_PREV, 18100, 19800, null), series: ser(DATES, META) }),
  google_spend: base({ key: 'google_spend', label: 'Google spend', value: 4800, format: 'money', source: SRC.google, compare: cmp('previous', WIN_PREV, 4400, 4800, null), series: ser(DATES, GOOG) }),
  email_sales: base({ key: 'email_sales', label: 'Email sales', value: 15420, format: 'money', source: SRC.klaviyo, compare: cmp('previous', WIN_PREV, 9870, 15420, true), series: ser(DATES, [1540, 1450, 1300, 1700, 2010, 3330, 4090]) }),
  meta_cpa: base({ key: 'meta_cpa', label: 'Meta CPA', value: 33.03, format: 'money_precise', source: SRC.app, attribution: 'tw_pixel', compare: cmp('previous', WIN_PREV, 33.13, 33.03, true), goal: GOALS.cpa, series: ser(DATES, [34.1, 33.6, 34.8, 32.9, 32.4, 33.2, 31.9]) }),
};

/* One card in each state. */
export const STATES = [
  { ...M.store_mer, key: 'st_ok', label: 'Store MER' },
  { ...M.orders, key: 'st_nocmp', label: 'Orders', compare: null },
  base({ key: 'st_pending', label: 'Amazon sales', value: null, format: 'money', source: SRC.amazon, state: 'pending', stateNote: 'Amazon days for Nov 26 and 27 are not synced yet', asOf: null }),
  base({ key: 'st_nc', label: 'TikTok Shop sales', value: null, format: 'money', source: SRC.tiktok, state: 'not_connected', stateNote: null, asOf: null, brandId: 'brand_copper_kettle_pets' }),
  base({ key: 'st_stale', label: 'Email sales', value: 15420, format: 'money', source: SRC.klaviyo, state: 'stale', stateNote: 'Last read 34 hours ago', asOf: ago(34 * 60), series: M.email_sales.series, compare: M.email_sales.compare }),
  base({ key: 'st_today', label: 'Sales today', value: 13330, format: 'money', source: SRC.tw, window: WIN_TODAY, state: 'partial_day', stateNote: 'Today so far, to 2pm', asOf: ago(2), series: HOURS, compareSeries: HOURS_YDAY, compare: cmp('previous', { ...WIN_TODAY, label: 'Same hours yesterday', dates: 'Same hours yesterday' }, 12030, 13330, true) }),
  base({ key: 'st_err', label: 'Google spend', value: null, format: 'money', source: SRC.google, state: 'error', stateNote: 'Google Ads did not answer', asOf: null }),
];

/* ---------- orders behind one ad (BF Bundle | Static, $7,100 credited, 79 orders) ---------- */
export function ordersFor(total = 7100, n = 79, prefix = 'NG-') {
  const out = []; let left = total;
  for (let i = 0; i < n; i++) {
    const t = i === n - 1 ? left : Math.round((52 + ((i * 37) % 61)) * 100) / 100;
    left = Math.round((left - t) * 100) / 100;
    const day = DATES[6 - (i % 7)];
    out.push({ id: prefix + (48210 - i), date: day, total: t, customerId: 'cus_' + (9100 + i), isNew: i % 3 !== 0, ads: i % 4 === 0 ? ['BF Bundle | Static', 'Wedge spin | Video'] : ['BF Bundle | Static'], clickDate: day });
  }
  return { orders: out, total, newCustomers: out.filter(o => o.isNew).length, modelUsed: 'lastPlatformClick', note: null, capped: n >= 300, asOf: ago(4) };
}

/* ---------- ads and the campaigns tree: pages/_sample/hub-paid-meta.json, Northlake Golf ---------- */
const thumbSvg = (a, b, label, shape) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500" viewBox="0 0 400 500"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="400" height="500" fill="url(#g)"/><ellipse cx="200" cy="430" rx="260" ry="70" fill="#2F5D3A" opacity=".55"/>${shape}<text x="28" y="108" font-family="Helvetica, Arial" font-size="30" font-weight="700" fill="#FFFFFF">${label}</text></svg>`);
const SHAPES = {
  wedge: '<g transform="translate(200 270) rotate(-28)"><rect x="-6" y="-170" width="12" height="190" rx="5" fill="#E9E4DA"/><path d="M-34 18h62q14 0 14 14v18q0 10-12 10h-70q-10 0-10-10z" fill="#C9C2B4"/></g>',
  putter: '<g transform="translate(210 260) rotate(14)"><rect x="-5" y="-170" width="10" height="200" rx="4" fill="#D9D3C7"/><rect x="-46" y="28" width="96" height="30" rx="10" fill="#2B2724"/></g>',
  ball: '<circle cx="210" cy="300" r="70" fill="#FBF8F3"/><circle cx="185" cy="280" r="6" fill="#E2DDD2"/><circle cx="222" cy="272" r="6" fill="#E2DDD2"/><circle cx="240" cy="306" r="6" fill="#E2DDD2"/><circle cx="200" cy="318" r="6" fill="#E2DDD2"/>',
  bag: '<rect x="150" y="170" width="110" height="230" rx="40" fill="#1E3A2E"/><rect x="170" y="130" width="14" height="60" rx="6" fill="#C9C2B4"/><rect x="200" y="110" width="14" height="80" rx="6" fill="#C9C2B4"/><rect x="230" y="140" width="14" height="50" rx="6" fill="#C9C2B4"/>',
};
export const THUMBS = {
  wedge: thumbSvg('#F2B66A', '#E07B2E', 'WEDGE TRIO', SHAPES.wedge),
  putter: thumbSvg('#8FB4C9', '#456E8A', 'NEW PUTTER', SHAPES.putter),
  ugc: thumbSvg('#D9C1A3', '#9C7A58', 'FROM THE FOUNDER', SHAPES.ball),
  gift: thumbSvg('#E79A9A', '#B4495A', 'GIFT GUIDE', SHAPES.bag),
  thanks: thumbSvg('#F5D08A', '#D08B2A', 'THANK YOU', SHAPES.ball),
  slow: thumbSvg('#9CC7A5', '#4E8A5E', 'SLOW MO', SHAPES.wedge),
  review: thumbSvg('#C7B5E0', '#7B62A8', '4.9 STARS', SHAPES.ball),
  range: thumbSvg('#A7C9D9', '#4F7F96', 'RANGE DAY', SHAPES.bag),
  bagdrop: thumbSvg('#E3C59A', '#A87A3E', 'BAG DROP', SHAPES.bag),
};

/* Delivery differs row to row (a stable spread from the id), so no two rows read the same CPM and CTR. */
const spread = id => [...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7);
const fill = (r, id = r.id || r.name) => {
  const k = spread(id);
  const cpm = r.cpm || r2(13.5 + (k % 70) / 10), ctr = r.ctr || Math.round((0.009 + (k % 11) / 1000) * 10000) / 10000;
  const impressions = Math.round(r.spend / cpm * 1000), clicks = Math.round(impressions * ctr);
  const atc = Math.round(clicks * 0.12), checkouts = Math.max(r.purchases, Math.round(atc * 0.55));
  return { impressions, clicks, ctr, cpm, cpc: clicks ? r2(r.spend / clicks) : null, atc, checkouts, roas: r2(r.revenue / r.spend), cpa: r.purchases ? r2(r.spend / r.purchases) : null,
    prev: { spend: Math.round(r.spend * 0.9), revenue: Math.round(r.revenue * 0.9), purchases: Math.round(r.purchases * 0.91) }, ...r };
};

const CALLS = {
  scale: { kind: 'scale', label: 'Scale', tone: 'good', reason: 'Spent $2,600 at a $32.91 CPA, under the $35 goal on 79 sales.', rule: '3+ sales on goal for 3 days', origin: 'rules' },
  cut: { kind: 'cut', label: 'Cut', tone: 'bad', reason: 'Spent $1,400 in 7 days at 1.50x, under the 2.5x goal ROAS.', rule: 'Spent 3x the goal cost at under the goal ROAS', origin: 'rules' },
  trim: { kind: 'trim', label: 'Trim', tone: 'warn', reason: 'Takes 18% of the set at a $58.33 CPA while the set runs $42.86.', rule: 'Small ad over the line', origin: 'rules' },
  refresh: { kind: 'refresh', label: 'Refresh', tone: 'warn', reason: 'CTR down 24% in 7 days while frequency rose from 1.9 to 2.6.', rule: 'CTR down 20% and frequency up', origin: 'rules' },
  hold: { kind: 'hold', label: 'Hold', tone: 'quiet', reason: 'On goal at $19.32, no room to raise while the set is learning.', rule: 'Set is in learning', origin: 'war_room' },
  keep: { kind: 'keep', label: 'Keep', tone: 'quiet', reason: 'The opener of its set: 42% of first click sales.', rule: 'Anchor in a working set', origin: 'rules' },
  wait: { kind: 'wait', label: 'Wait', tone: 'quiet', reason: 'Spent $40, under 2x the $35 goal cost. Judged once it has.', rule: 'Wait for 2x the goal cost spent', origin: 'rules' },
  ai: { kind: 'refresh', label: 'Refresh', tone: 'warn', reason: 'Click rate fell from 1.4% to 1.1% while frequency rose to 3.2.', rule: 'AI read of the last 7 days', origin: 'ai', aiNote: 'Same still as the best ad in the set. A new first frame should bring the click rate back above 1.3%.' },
};
const call = (k, extra = {}) => ({ id: 'call_' + k, brandId: BRAND.id, level: 'ad', objectId: null, objectName: null, parentName: null, ...CALLS[k], facts: [{ label: 'Spend', value: '$2,600', tone: null }, { label: 'CPA', value: '$32.91', tone: 'good' }, { label: 'Goal CPA', value: '$35.00', tone: null }, { label: 'Days', value: '7', tone: null }],
  goal: GOALS.cpa, window: WIN, aiNote: CALLS[k].aiNote || null, asOf: ago(40), expiresAt: '2026-11-29T05:59:00Z', expired: false, handsOff: false, action: null, ...extra });

const ad = (id, name, mediaType, thumb, r, c, adset, campaign, extra = {}) => ({ id, name, status: 'active', mediaType, thumb, videoUrl: null, landingUrl: 'https://example.com/collections/black-friday', campaign, adsetId: adset.id, adsetName: adset.name,
  frequency: r2(1.6 + (spread(id) % 9) / 10), hook: mediaType === 'video' ? r2(0.22 + (spread(id) % 10) / 100) : null, hold: mediaType === 'video' ? r2(0.08 + (spread(id) % 5) / 100) : null, platformPurchases: Math.round(r.purchases * 1.12), platformRevenue: Math.round(r.revenue * 1.15),
  firstClickRevenue: Math.round(r.revenue * (extra.opener ? 1.3 : 0.7)), lastClickRevenue: Math.round(r.revenue * (extra.opener ? 0.7 : 1.1)), age: extra.age || 12, tags: { format: mediaType, angle: 'Black Friday', hook: null, person: null, product: 'Wedges', offer: 'Bundle' },
  call: c, attribution: 'tw_pixel', window: WIN, source: SRC.meta, asOf: ago(4), ...fill(r, id), ...extra });

const AS = {
  np: { id: 'as_np', name: 'Black Friday | New people' }, pb: { id: 'as_pb', name: 'Black Friday | Past buyers' },
  wb: { id: 'as_wb', name: 'Wedges | Broad' }, pt: { id: 'as_pt', name: 'Putters | Broad' }, gw: { id: 'as_gw', name: 'Giveaway | Entrants' } };
const C1 = 'BFCM 2026', C2 = 'Evergreen | CBO', C3 = 'Giveaway | Leads';
export const ADS = [
  ad('ad_nl_102', 'BF Bundle | Static', 'image', THUMBS.wedge, { spend: 2600, revenue: 7100, purchases: 79 }, call('scale', { action: { kind: 'budget', summary: 'Raise the set budget 25%', before: '$1,500', after: '$1,875' } }), AS.np, C1),
  ad('ad_nl_101', 'BF Bundle | Video A, the founder on the range at sunrise', 'video', THUMBS.putter, { spend: 5900, revenue: 11800, purchases: 128 }, call('keep'), AS.np, C1, { opener: true }),
  ad('ad_nl_103', 'Driver drop | UGC', 'video', THUMBS.ugc, { spend: 1400, revenue: 2100, purchases: 24 }, call('cut', { action: { kind: 'pause', summary: 'Turn the ad off', before: 'On', after: 'Off' } }), AS.np, C1),
  ad('ad_nl_111', 'Past buyer | Gift guide', 'carousel', THUMBS.gift, { spend: 1700, revenue: 7900, purchases: 88 }, call('hold'), AS.pb, C1),
  ad('ad_nl_112', 'Past buyer | Video', 'video', THUMBS.thanks, { spend: 1600, revenue: 6300, purchases: 72 }, call('scale', { expired: true, asOf: ago(60 * 30) }), AS.pb, C1),
  ad('ad_nl_121', 'Wedge spin | Video', 'video', THUMBS.slow, { spend: 2300, revenue: 6400, purchases: 72 }, call('refresh'), AS.wb, C2),
  ad('ad_nl_122', 'Wedge | Carousel', 'carousel', THUMBS.review, { spend: 1200, revenue: 2800, purchases: 32 }, call('wait'), AS.wb, C2),
  ad('ad_nl_131', 'Putter | Static', 'image', null, { spend: 1300, revenue: 2900, purchases: 34 }, call('ai'), AS.pt, C2),
  ad('ad_nl_141', 'Giveaway | Video', 'video', THUMBS.range, { spend: 1800, revenue: 300, purchases: 4 }, null, AS.gw, C3, { status: 'paused' }),
];

const row = (id, name, level, r, children, extra = {}) => ({ id, name, level, children, status: 'active', ...fill(r, id), platformPurchases: Math.round(r.purchases * 1.12), platformRevenue: Math.round(r.revenue * 1.15), ...extra });
const adRow = a => ({ ...a, level: 'ad', children: null });
const byId = id => ADS.find(a => a.id === id);
export const CAMPAIGNS = [
  row('c1', C1, 'campaign', { spend: 13200, revenue: 35200, purchases: 391 }, [
    row('as_np', AS.np.name, 'adset', { spend: 9900, revenue: 21000, purchases: 231 }, ['ad_nl_101', 'ad_nl_102', 'ad_nl_103'].map(i => adRow(byId(i))), { call: call('refresh', { label: 'Needs new ads', reason: 'ROAS 2.12x in 7 days, under the 2.2x Meta goal. A New people set is never cut for weak ROAS.' }) }),
    row('as_pb', AS.pb.name, 'adset', { spend: 3300, revenue: 14200, purchases: 160 }, ['ad_nl_111', 'ad_nl_112'].map(i => adRow(byId(i))), { call: call('hold') })], { budget: 1500 }),
  row('c2', C2, 'campaign', { spend: 4800, revenue: 12100, purchases: 138 }, [
    row('as_wb', AS.wb.name, 'adset', { spend: 3500, revenue: 9200, purchases: 104 }, ['ad_nl_121', 'ad_nl_122'].map(i => adRow(byId(i)))),
    row('as_pt', AS.pt.name, 'adset', { spend: 1300, revenue: 2900, purchases: 34 }, ['ad_nl_131'].map(i => adRow(byId(i))))], { budget: 700 }),
  row('c3', C3, 'campaign', { spend: 1800, revenue: 300, purchases: 4 }, [
    row('as_gw', AS.gw.name, 'adset', { spend: 1800, revenue: 300, purchases: 4 }, ['ad_nl_141'].map(i => adRow(byId(i))), { status: 'paused' })], { budget: 250, status: 'paused' }),
];
/* Meta's own total: $1,200 of credited sales sit on ads now off or not matched (the fixture's own gap). */
export const META_TOTAL = { name: 'All campaigns', ...fill({ spend: 19800, revenue: 48800, purchases: 545, cpm: 17, ctr: 0.014 }, 'total'), platformPurchases: 613, platformRevenue: 56200 };
export const SETS = { as_np: { name: AS.np.name, spend: 9900, roas: 2.12, cpa: 42.86 }, as_pb: { name: AS.pb.name, spend: 3300, roas: 4.30, cpa: 20.63 }, as_wb: { name: AS.wb.name, spend: 3500, roas: 2.63, cpa: 33.65 }, as_pt: { name: AS.pt.name, spend: 1300, roas: 2.23, cpa: 38.24 }, as_gw: { name: AS.gw.name, spend: 1800, roas: 0.17, cpa: 450 } };

export const AD_DAYS = DATES.map((date, i) => ({ date, spend: [300, 330, 310, 360, 380, 420, 500][i], revenue: [780, 860, 800, 980, 1020, 1190, 1470][i], purchases: [9, 10, 9, 11, 11, 13, 16][i] }));

/* The channel table on the composed Store page: rows add up to the total. */
export const CHANNELS = [
  { id: 'meta', name: 'Meta', source: 'meta', spend: 19800, revenue: 48800, purchases: 545, roas: 2.46, cpa: 36.33, share: 0.792 },
  { id: 'google', name: 'Google', source: 'google', spend: 4800, revenue: 15400, purchases: 177, roas: 3.21, cpa: 27.12, share: 0.192 },
  { id: 'extra', name: 'Custom ad spend', source: 'app', spend: 400, revenue: null, purchases: null, roas: null, cpa: null, share: 0.016 },
];
export const CHANNEL_TOTAL = { name: 'All channels', spend: 25000, revenue: 64200, purchases: 722, roas: null, cpa: null, share: 1 };

export const MENU = [
  { group: null, lines: [{ id: 'sale-day', label: 'Sale day', icon: 'flame' }, { id: 'home', label: 'Home', icon: 'home' }, { id: 'ads', label: 'Ads', icon: 'chart' },
    { id: 'creative', label: 'Creative', icon: 'image' }, { id: 'store', label: 'Store', icon: 'store' }, { id: 'customers', label: 'Customers', icon: 'users' },
    { id: 'plan', label: 'Plan', icon: 'target' }, { id: 'reports', label: 'Reports', icon: 'report' }, { id: 'changes', label: 'Changes', icon: 'undo' }] },
  { group: 'Agency', lines: [{ id: 'all-brands', label: 'All brands', icon: 'grid' }, { id: 'team', label: 'Team', icon: 'users' }, { id: 'approvals', label: 'Approvals', icon: 'check', count: 4 }] },
];

export const AI_TEXT = 'Store MER held at **3.62x** while spend rose **11%**. Black Friday | New people carries the volume: the bundle static sells at **$32.91**. Driver drop | UGC is the one to cut.';
export const NOTIFY_PRESETS = [{ id: 'all', label: 'Everything' }, { id: 'needs', label: 'Needs me' }, { id: 'daily', label: 'Daily digest' }, { id: 'off', label: 'Off' }];
