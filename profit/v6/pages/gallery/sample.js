/* #/gallery sample world: Northlake Golf, every number made up here. Used for any chart whose real source is not
   connected yet, and for the customer journey charts when the preview's local journey files are not there (the
   shapes match those files, so one set of transforms draws both). Nothing here is read from anywhere. */

export const SAMPLE_BRAND = 'Northlake Golf';

let seed = 11;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const reseed = n => { seed = n; };
const r2 = n => Math.round(n * 100) / 100;
const addDay = (d, n) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };

const swatch = (c, shape = 'circle') => 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="10" fill="${c}"/>${shape === 'circle' ? '<circle cx="24" cy="22" r="10" fill="#fff" opacity=".85"/>' : '<rect x="14" y="10" width="20" height="28" rx="4" fill="#fff" opacity=".85"/>'}</svg>`);
const P = [
  ['Tour Wedge 56', '#FF7A1A'], ['Tour Wedge 60', '#E2580B'], ['Range Glove', '#2563EB'], ['Cart Towel', '#0D9488'],
  ['Ball Marker Set', '#7C3AED'], ['Club Cover', '#CA8A04'], ['Rain Hat', '#16A34A'], ['Putter Grip', '#DB2777'],
].map(([name, c], i) => ({ name, image_url: swatch(c, i % 2 ? 'rect' : 'circle') }));
const CATS = ['Wedges', 'Gloves', 'Towels', 'Accessories', 'Headwear', 'Grips'];

const meta = (extra = {}) => ({ brand: SAMPLE_BRAND, sample: true, date_range: { from: '2025-11-30', to: '2026-11-29' }, ...extra });

/* ---------- journeys (same shapes as the local journey files) ---------- */
export function sampleDays() {
  const step = (s, customers, med, w) => ({ step: s, customers, median_days: med, bins: ['0-7', '8-14', '15-30', '31-60', '61-90', '91-180', '181-365'].map((bin, i) => ({ bin, customers: Math.round(customers * w[i]) })) });
  return { meta: meta({ first_order_customers: 4820 }), came_back: { points: [[7, 4610, 95], [30, 4390, 251], [60, 4120, 318], [90, 3860, 352], [180, 2410, 271], [365, 1180, 162]].map(([days, eligible, came_back]) => ({ days, eligible, came_back, cohort: days === 365 ? 'year_old' : 'window' })) }, bin_edges_days: ['0-7', '8-14', '15-30', '31-60', '61-90', '91-180', '181-365'],
    steps: [step('1->2', 612, 26, [0.22, 0.1, 0.17, 0.18, 0.11, 0.13, 0.09]), step('2->3', 171, 34, [0.18, 0.09, 0.16, 0.2, 0.13, 0.14, 0.1]), step('3->4', 64, 41, [0.16, 0.08, 0.15, 0.21, 0.14, 0.16, 0.1])] };
}
function flowSample(names, cols) {
  reseed(31);
  const nodes = [], links = [];
  const first = names.slice(0, 5).map((p, i) => ({ ...p, n: [1450, 980, 760, 520, 340][i] }));
  first.forEach(p => nodes.push({ col: 1, name: p.name, image_url: p.image_url || null }));
  nodes.push({ col: 2, name: '(no 2nd order)', image_url: null });
  const second = names.slice(0, 6);
  second.forEach(p => nodes.push({ col: 2, name: p.name, image_url: p.image_url || null }));
  first.forEach(p => {
    const back = Math.round(p.n * (0.1 + rnd() * 0.06));
    links.push({ from: { col: 1, name: p.name }, to: { col: 2, name: '(no 2nd order)' }, customers: p.n - back });
    let left = back;
    second.forEach((q, k) => { const v = k === second.length - 1 ? left : Math.round(left * (0.25 + rnd() * 0.3)); if (v > 0) { links.push({ from: { col: 1, name: p.name }, to: { col: 2, name: q.name }, customers: v }); left -= v; } });
  });
  if (cols === 3) {
    nodes.push({ col: 3, name: '(no 3rd order)', image_url: null });
    names.slice(0, 4).forEach(p => nodes.push({ col: 3, name: p.name, image_url: p.image_url || null }));
    second.forEach(q => {
      const into = links.filter(l => l.to.col === 2 && l.to.name === q.name).reduce((t, l) => t + l.customers, 0);
      const back = Math.round(into * (0.22 + rnd() * 0.1));
      links.push({ from: { col: 2, name: q.name }, to: { col: 3, name: '(no 3rd order)' }, customers: into - back });
      let left = back;
      names.slice(0, 4).forEach((r, k) => { const v = k === 3 ? left : Math.round(left * (0.3 + rnd() * 0.3)); if (v > 0) { links.push({ from: { col: 2, name: q.name }, to: { col: 3, name: r.name }, customers: v }); left -= v; } });
    });
  }
  return { meta: meta(), nodes, links, top_by_column: { order_1: first.map(p => ({ name: p.name, customers: p.n, image_url: p.image_url })) } };
}
export const sampleBuyNextProduct = () => flowSample(P, 3);
export const sampleBuyNextCategory = () => flowSample(CATS.map(name => ({ name })), 3);
export function sampleCohorts() {
  reseed(17);
  const months = ['2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];
  return { meta: meta(), cohorts: months.map((cohort, i) => {
    const size = Math.round(280 + rnd() * 260), reach = months.length - i;
    let cum = 96 + rnd() * 20;
    return { cohort, size, cost_per_customer: r2(60 + rnd() * 40), partial: i === months.length - 1 ? 'current month' : undefined, months: Array.from({ length: reach }, (_, m) => {
      const pct = m === 0 ? 3 + rnd() * 2 : Math.max(0.3, 6 / (m + 0.6) + rnd() * 1.2);
      const per = m === 0 ? cum : pct * 0.9;
      if (m) cum += per;
      return { month: m, repeat_pct: r2(pct), revenue_per_customer: r2(per), cum_revenue_per_customer: r2(cum) };
    }) };
  }), came_back_90: { months: months.map((month, i) => { const size = 300 + ((i * 73) % 260), eligible = i < months.length - 3 ? size : 0; return { month, customers: size, eligible, came_back: eligible ? Math.round(size * (0.05 + ((i * 7) % 5) / 100)) : 0 }; }).map(m => ({ ...m, share: m.eligible ? m.came_back / m.eligible : null })) } };
}
export function sampleLtv() {
  reseed(23);
  const days = [30, 60, 90, 180];
  const curve = (name, base, grow, n) => ({ name, points: days.map((d, k) => ({ days: d, eligible_customers: Math.round(n * (1 - k * 0.12)), revenue_per_customer: r2(base + grow * Math.log2(1 + k) + rnd() * 3) })) });
  return { meta: meta(), cost: { cost_per_new_customer: 74.5 }, recent: { days, all: [curve('All', 88, 9, 4820)],
    by_first_product: P.slice(0, 5).map((p, i) => curve(p.name, 70 + i * 9, 6 + i * 2, 900 - i * 120)),
    by_first_channel: ['Meta', 'Google', 'Email/SMS', 'Organic/Direct'].map((c, i) => curve(c, 80 + i * 6, 7 + i, 1400 - i * 260)) },
  matured: { days: [30, 60, 90, 180, 365], by_first_product: [{ name: 'All', customers: 3910, points: [30, 60, 90, 180, 365].map((d, k) => ({ days: d, revenue_per_customer: r2(90 + k * 6.5) })) },
    ...P.slice(0, 4).map((p, i) => ({ name: p.name, customers: 700 - i * 110, points: [30, 60, 90, 180, 365].map((d, k) => ({ days: d, revenue_per_customer: r2(72 + i * 10 + k * (5 + i)) })) }))] } };
}
export function sampleOverlap() {
  const channels = ['Meta', 'Google', 'Email/SMS', 'Organic', 'Unknown'];
  return { meta: meta(), orders: 6120, channels, matrix: [[3210, 640, 410, 520, 0], [640, 2080, 260, 380, 0], [410, 260, 980, 300, 0], [520, 380, 300, 1650, 0], [0, 0, 0, 0, 210]],
    top_paths: [{ path: ['Meta'], orders: 1960 }, { path: ['Google'], orders: 1120 }, { path: ['Organic'], orders: 860 }, { path: ['Meta', 'Google'], orders: 330 }, { path: ['Google', 'Meta'], orders: 210 },
      { path: ['Meta', 'Email/SMS'], orders: 190 }, { path: ['Email/SMS'], orders: 170 }, { path: ['Meta', 'Organic'], orders: 160 }, { path: ['Unknown'], orders: 140 }, { path: ['Google', 'Organic'], orders: 120 }] };
}

/* ---------- store, days ---------- */
/** Daily rows in the /api/client row shape, for when no store read answered (sample mode answers from fixtures). */
export function sampleRows(to, n = 90) {
  reseed(5);
  return Array.from({ length: n }, (_, i) => {
    const date = addDay(to, i - n + 1), wd = new Date(date + 'T12:00:00Z').getUTCDay();
    const sales = r2(9000 * (1 + i / n * 0.35) * (wd === 0 || wd === 6 ? 1.18 : 1) * (0.82 + rnd() * 0.36));
    const spend = r2(sales / (2.4 + rnd() * 1.1));
    const newRev = r2(sales * (0.68 + rnd() * 0.12));
    const orders = Math.round(sales / (78 + rnd() * 14));
    const cogs = r2(sales * 0.34), ship = r2(orders * 6.2), fees = r2(sales * 0.03);
    return { date, sales, spend, orders, new_orders: Math.round(orders * 0.7), new_rev: newRev, ret_rev: r2(sales - newRev), email_rev: r2(sales * (0.08 + rnd() * 0.06)),
      meta_spend: r2(spend * 0.72), google_spend: r2(spend * 0.24), cogs, ship_cost: ship, fees, cm: r2(sales - cogs - ship - fees - spend), mer: r2(sales / spend) };
  });
}
export function sampleHours() {
  reseed(9);
  const shape = [0.6, 0.4, 0.3, 0.2, 0.2, 0.3, 0.6, 1.1, 1.6, 2, 2.3, 2.6, 2.9, 2.8, 2.7, 2.6, 2.7, 3, 3.3, 3.4, 3.1, 2.5, 1.7, 1];
  const sales = shape.map(v => r2(v * 180 * (0.85 + rnd() * 0.3)));
  const last = shape.map(v => r2(v * 165 * (0.85 + rnd() * 0.3)));
  const spend = shape.map(v => r2(v * 52));
  let cs = 0, cp = 0;
  const mer = sales.map((v, i) => { cs += v; cp += spend[i]; return cp > 40 ? r2(cs / cp) : null; });
  return { sales, last, spend, mer };
}
/** 7 days by 24 hours of orders (When people buy). */
export function sampleWeekHours() {
  reseed(41);
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return days.map((d, i) => ({ label: d, cells: Array.from({ length: 24 }, (_, h) => Math.round(Math.max(0, Math.sin((h - 5) / 24 * Math.PI) * (i >= 5 ? 14 : 10) * (0.7 + rnd() * 0.6)))) }));
}
export function sampleOrderValues() { reseed(3); return Array.from({ length: 320 }, () => r2(38 + rnd() * 80 + (rnd() < 0.18 ? 140 * rnd() : 0))); }

/* ---------- ads, creative, plan, agency ---------- */
export const sampleGoogleTypes = [
  { id: 'search', label: 'Search', spend: 2140, sales: 7980 }, { id: 'pmax', label: 'Performance Max', spend: 3320, sales: 8410 },
  { id: 'shopping', label: 'Shopping', spend: 1180, sales: 4020 }, { id: 'brand', label: 'Brand search', spend: 420, sales: 5150 },
  { id: 'youtube', label: 'YouTube', spend: 260, sales: 310 }, { id: 'display', label: 'Display', spend: 140, sales: 90 }];
export const sampleSearchSpend = [{ id: 'google', label: 'Search terms with a sale', value: 1520 }, { id: 'other', label: 'No sale', value: 610 }, { id: 'direct', label: 'Not shown by Google', value: 280 }];
export const sampleTikTok = [{ label: 'ROAS', value: 1.86, goal: 2.5, format: 'ratio' }, { label: 'Cost per sale', value: 41.2, goal: 32, format: 'money', better: 'down' }];
export const sampleAmazon = [{ label: 'Ordered sales', value: 8420, kind: 'total' }, { label: 'Refunds', value: -310 }, { label: 'Amazon fees', value: -1960 }, { label: 'Ad spend', value: -1240 }, { label: 'Net sales', value: 4910, kind: 'total' }];
export const sampleBudgets = [
  { id: 'meta', label: 'Meta', spent: 18400, budget: 24000, tick: 0.93 }, { id: 'google', label: 'Google', spent: 6200, budget: 7500, tick: 0.93 },
  { id: 'tiktok', label: 'TikTok', spent: 900, budget: 2000, tick: 0.93 }];
export function sampleLaunches() {
  reseed(13);
  return Array.from({ length: 12 }, (_, i) => { const n = 6 + Math.round(rnd() * 10); const hit = Math.round(n * (0.2 + rnd() * 0.25)); const wait = i >= 10 ? Math.round(n * 0.6) : 0; return { label: 'Wk ' + (i + 1), parts: [{ id: 'hit', value: hit }, { id: 'miss', value: n - hit - wait }, { id: 'wait', value: wait }] }; });
}
export function sampleFatigue() {
  reseed(19);
  const pts = Array.from({ length: 14 }, (_, i) => ({ label: 'Day ' + (i + 1), ctr: r2(2.4 - i * 0.07 + rnd() * 0.2), freq: r2(1.1 + i * 0.13) }));
  return pts;
}
export const sampleDumbbell = [
  { label: 'Turned off: Tour Wedge static B', a: 58.2, b: 41.9 }, { label: 'Raised: Range Glove video', a: 36.4, b: 33.1 },
  { label: 'New: Cart Towel UGC', a: null, b: 29.8 }, { label: 'Turned off: Rain Hat carousel', a: 72.5, b: 44.0 }];
export const sampleLanes = {
  start: '2026-11-23', days: 14, today: 6,
  lanes: [{ label: 'Sales', items: [{ from: 3, to: 7, label: 'Black Friday' }, { from: 7, to: 8, label: 'Cyber Monday' }] },
    { label: 'Email', items: [{ from: 1, to: 1, label: 'Early access' }, { from: 4, to: 4, label: 'Doors open' }, { from: 7, to: 7, label: 'Last call' }, { from: 11, to: 11, label: 'Gift guide' }] },
    { label: 'Ads', items: [{ from: 4, to: 4, label: 'Black Friday ads on' }, { from: 7, to: 7, label: 'Cyber Monday ads on' }, { from: 8, to: 13, label: 'Holiday' }] },
    { label: 'Stock', items: [{ from: 9, to: 12, label: 'Wedge restock lands' }] }] };
export const sampleRestocks = [
  { label: 'Tour Wedge 56', from: 0, to: 34, today: 20, late: 0 }, { label: 'Range Glove', from: 6, to: 28, today: 20, late: 6 }, { label: 'Cart Towel', from: 14, to: 40, today: 20, late: 0 }];
export function sampleEmailDays(to) {
  reseed(29);
  return Array.from({ length: 14 }, (_, i) => ({ label: addDay(to, i - 13), parts: [{ id: 'flows', value: r2(380 + rnd() * 260) }, { id: 'camps', value: i % 3 === 0 ? r2(600 + rnd() * 900) : r2(rnd() * 120) }] }));
}
export function sampleListGrowth(to) { reseed(37); return Array.from({ length: 14 }, (_, i) => ({ label: addDay(to, i - 13), up: Math.round(60 + rnd() * 90), down: Math.round(10 + rnd() * 35) })); }
export const sampleFunnel = [{ label: 'Sessions', value: 41200 }, { label: 'Product views', value: 22650 }, { label: 'Add to cart', value: 3480 }, { label: 'Checkout', value: 1720 }, { label: 'Orders', value: 1180 }];
export const samplePlanSplit = { now: [{ id: 'meta', label: 'Meta', value: 18400 }, { id: 'google', label: 'Google', value: 6200 }, { id: 'tiktok', label: 'TikTok', value: 900 }],
  next: [{ id: 'meta', label: 'Meta', value: 16000 }, { id: 'google', label: 'Google', value: 7000 }, { id: 'tiktok', label: 'TikTok', value: 1500 }] };
export const AGENCY = [
  { name: 'Northlake Golf', mer: 3.12, goal: 2.5, sales: 14200, spend: 4550, profit: 2860 }, { name: 'Harbor & Pine', mer: 2.21, goal: 2.5, sales: 8800, spend: 3980, profit: -410 },
  { name: 'Tallgrass Apparel', mer: 2.74, goal: 2.5, sales: 6120, spend: 2230, profit: 920 }, { name: 'Copper Kettle Pets', mer: 1.62, goal: 2.0, sales: 2100, spend: 1300, profit: -560 },
  { name: 'Summit Sticks', mer: 3.6, goal: 3.0, sales: 4350, spend: 1210, profit: 1180 }, { name: 'Brightside Patch', mer: 2.05, goal: 2.5, sales: 1900, spend: 930, profit: -120 }];
export function sampleBrandHours(i) { reseed(50 + i); return Array.from({ length: 24 }, (_, h) => Math.round(Math.max(0, Math.sin((h - 5) / 24 * Math.PI)) * (300 + rnd() * 400))); }
export const sampleAiCost = { kinds: ['Copy', 'Images', 'Video', 'Reports', 'Chat'], rows: [
  { label: 'Northlake Golf', cells: [42, 180, 96, 12, 30] }, { label: 'Harbor & Pine', cells: [18, 60, 0, 10, 14] }, { label: 'Tallgrass Apparel', cells: [25, 92, 40, 11, 9] },
  { label: 'Copper Kettle Pets', cells: [9, 22, 0, 8, 4] }, { label: 'Summit Sticks', cells: [14, 48, 22, 9, 6] }] };
export const sampleTeam = [
  { label: 'Maya', late: 2, open: 9, max: 14 }, { label: 'Dev', late: 0, open: 6, max: 14 }, { label: 'Ravi', late: 4, open: 12, max: 14 }, { label: 'Lena', late: 1, open: 4, max: 14 }];
export const sampleMargin = [
  { label: 'Northlake Golf', money: 6500, cost: 3100 }, { label: 'Harbor & Pine', money: 4000, cost: 2900 }, { label: 'Tallgrass Apparel', money: 3500, cost: 1300 }, { label: 'Summit Sticks', money: 2500, cost: 1800 }];
export const sampleSources = [
  { id: 'meta', label: 'Meta', spend: 3640, sales: 9120 }, { id: 'google', label: 'Google', spend: 1210, sales: 3840 }, { id: 'email', label: 'Email and SMS', spend: 0, sales: 1630 }, { id: 'other', label: 'Not from an ad', spend: 0, sales: 2110 }];

/* ---------- batch 1b second round: the page book forms that have no source yet ---------- */
export const sampleReturning = { orders: { back: 310, fresh: 930, prev: 0.22 }, sales: { back: 19900, fresh: 58500, prev: 0.23 } };
export const sampleSecondValue = { first: 92.4, returning: 71.8, perYear: 1.6, yearCustomers: 604 };
export function sampleSecondWeeks(to) {
  reseed(61);
  return Array.from({ length: 13 }, (_, i) => ({ label: addDay(to, (i - 12) * 7), parts: [{ id: 'paid', value: Math.round(8 + rnd() * 10) }, { id: 'email', value: Math.round(10 + rnd() * 16) }, { id: 'own', value: Math.round(4 + rnd() * 8) }] }));
}
export const sampleGiveaway = [{ label: 'Spring giveaway', d30: 0.42, d90: 0.71 }, { label: 'Summer bag giveaway', d30: 0.58, d90: 1.08 }, { label: 'Holiday giveaway', d30: 0.31, d90: null }];
export const sampleFirstProducts = [
  { name: 'Tour Wedge 56', customers: 412, back90: 0.21, then: [['Range Glove', 31], ['Tour Wedge 60', 22], ['Cart Towel', 14]] },
  { name: 'Range Glove', customers: 301, back90: 0.14, then: [['Range Glove', 40], ['Ball Marker Set', 12], ['Rain Hat', 9]] },
  { name: 'Cart Towel', customers: 188, back90: 0.09, then: [['Range Glove', 11], ['Club Cover', 7], ['Putter Grip', 5]] }];
export const sampleSourceMix = [{ label: 'Meta', id: 'meta', a: 0.52, b: 0.21 }, { label: 'Google', id: 'google', a: 0.24, b: 0.18 }, { label: 'Email and SMS', id: 'email', a: 0.08, b: 0.43 }, { label: 'Organic and direct', id: 'direct', a: 0.16, b: 0.18 }];
export const sampleSolo = [{ id: 'meta', label: 'Meta', solo: 48, shared: 65 }, { id: 'google', label: 'Google', solo: 92, shared: 65 }, { id: 'email', label: 'Email and SMS', solo: 30, shared: 44 }];
export const sampleRoles = [{ id: 'meta', label: 'Meta', opens: 81, assists: 22, closes: 40 }, { id: 'google', label: 'Google', opens: 49, assists: 30, closes: 88 }, { id: 'email', label: 'Email and SMS', opens: 0, assists: 0, closes: 62, lastOnly: true }];
export const sampleAdLife = { start: '2026-10-28', days: 32, today: 31, lanes: [
  { label: 'Ad', items: [{ from: 0, to: 11, label: 'On' }, { from: 14, to: 31, label: 'On' }] },
  { label: 'Ad set', items: [{ from: 0, to: 31, label: 'BFCM | New people' }] },
  { label: 'Changes', items: [{ from: 6, to: 6, label: 'Budget up' }, { from: 14, to: 14, label: 'Back on' }, { from: 26, to: 26, label: 'Black Friday' }] }] };
export const sampleWindows = [{ id: 'w1', window: '1 day click', sales: 18, cpa: 52.1 }, { id: 'w2', window: '7 day click', sales: 31, cpa: 30.3 }, { id: 'w3', window: '7 day click, 1 day view', sales: 44, cpa: 21.3 }, { id: 'w4', window: 'Triple Whale last click', sales: 26, cpa: 36.1 }];
export const sampleSetSpend = [{ label: 'Tour Wedge UGC', value: 0.74 }, { label: 'Range Glove static', value: 0.12 }, { label: 'Founder story', value: 0.09 }, { label: 'Cart Towel carousel', value: 0.05 }];
export const sampleRetention = { labels: ['0%', '25%', '50%', '75%', '100%'], ad: [1, 0.46, 0.29, 0.21, 0.16], median: [1, 0.38, 0.22, 0.15, 0.11] };
export const samplePlacements = [{ label: 'Feed', value: 1840 }, { label: 'Reels', value: 1210 }, { label: 'Stories', value: 640 }, { label: 'Explore', value: 120 }, { label: 'Audience Network', value: 40 }];
export const sampleClickSplit = [{ label: 'Tour Wedge UGC', a: 14, b: 26, c: 41 }, { label: 'Range Glove static', a: 9, b: 6, c: 15 }, { label: 'Founder story', a: 11, b: 4, c: 9 }];
export const sampleCreators = [{ label: 'Jordan R.', live: 5, waiting: 1 }, { label: 'Casey M.', live: 3, waiting: 0 }, { label: 'Riley T.', live: 2, waiting: 2 }, { label: 'Sam P.', live: 1, waiting: 0 }];
export const sampleCoverage = [{ label: 'Sessions the pixel saw', value: 36800, max: 41200 }, { label: 'Orders the pixel saw', value: 1090, max: 1180 }];
export const sampleBridge = [{ label: 'Last week conversion', value: 2.61, kind: 'total' }, { label: 'Fewer reached a product', value: -0.18 }, { label: 'More added to cart', value: 0.22 }, { label: 'Checkout drop', value: -0.31 }, { label: 'This week conversion', value: 2.34, kind: 'total' }];
export const sampleUnit = { aov: 92.4, parts: [{ label: 'Product cost', value: 31.4, cls: 's3' }, { label: 'Shipping and fees', value: 11.2, cls: 's2' }, { label: 'Cost per new customer', value: 38.1, cls: 'neg' }, { label: 'Left', value: 11.7, cls: 's0' }] };
export function sampleProfitDays(to) {
  reseed(71);
  return Array.from({ length: 21 }, (_, i) => { const spend = i < 7 ? 1800 : i < 14 ? 2400 : 3100; const profit = Math.round(spend * (0.3 + rnd() * 0.6) - 400); return { label: addDay(to, i - 20), profit, plan: Math.round(spend * 0.6), spend }; });
}
export function sampleSaleDay() {
  reseed(81);
  const shape = [0.4, 0.3, 0.2, 0.2, 0.2, 0.3, 0.8, 1.6, 2.4, 2.8, 3, 3.1, 3, 2.9, 2.7, 2.6, 2.8, 3.1, 3.4, 3.6, 3.2, 2.4, 1.6, 0.9];
  const now = 15;
  const sales = shape.map((v, i) => (i <= now ? r2(v * 900 * (0.85 + rnd() * 0.3)) : null));
  const orders = sales.map(v => (v == null ? null : Math.round(v / 88)));
  const spend = shape.map((v, i) => (i <= now ? r2(v * 260) : null));
  let cs = 0, cp = 0; const mer = sales.map((v, i) => { if (v == null) return null; cs += v; cp += spend[i]; return r2(cs / cp); });
  return { now, phases: [{ from: 0, to: 8, label: 'Early birds' }, { from: 8, to: 18, label: 'Doors open' }, { from: 18, to: 24, label: 'Evening push' }], panels: [{ label: 'Store sales', values: sales, format: 'money' }, { label: 'Orders', values: orders, format: 'count' }, { label: 'Ad spend', values: spend, format: 'money' }, { label: 'Running MER', values: mer, format: 'ratio', kind: 'line' }] };
}
