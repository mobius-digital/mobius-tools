/* Customers sample world (Northlake Golf; every number made up here). The two answers in the real worker shapes:
     sampleCustomers()  GET /api/customers   (modeled on engine/worker/src/store/samples/customers.json)
     samplePaths()      GET /api/hub/paths   (profit/worker/src/paths.js; Meta 3,210, Google 2,080, both 640, as the
                                             gallery's channel overlap sample)
   Copper Kettle Pets has no Triple Whale: no journey, an empty paths answer. Summit Sticks shares Northlake's shapes. */

import { sampleLifecycle } from './life/sample.js';

export const NL = 'brand_northlake_golf', CK = 'brand_copper_kettle_pets';
const NO_TW = 'No order history from Triple Whale yet. It fills in overnight once the brand has a Triple Whale shop.';

const swatch = (c, shape = 'circle') => 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="10" fill="${c}"/>${shape === 'circle' ? '<circle cx="24" cy="22" r="10" fill="#fff" opacity=".85"/>' : '<rect x="14" y="10" width="20" height="28" rx="4" fill="#fff" opacity=".85"/>'}</svg>`);
/* Northlake products, as pages/gallery/sample.js names them */
export const PRODUCTS = [['p_nl_w56', 'Tour Wedge 56', '#FF7A1A'], ['p_nl_w60', 'Tour Wedge 60', '#E2580B'], ['p_nl_glove', 'Range Glove', '#2563EB'], ['p_nl_towel', 'Cart Towel', '#0D9488'],
  ['p_nl_mark', 'Ball Marker Set', '#7C3AED'], ['p_nl_cover', 'Club Cover', '#CA8A04'], ['p_nl_w52', 'Classic Wedge 52', '#78716C']].map(([id, name, c], i) => ({ id, name, thumb: swatch(c, i % 2 ? 'rect' : 'circle') }));
export const productThumbs = () => Object.fromEntries(PRODUCTS.map(p => [p.name, p.thumb]));

const MONTHS = ['2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];
const HIST_TO = '2026-11-30';
const ageOf = ym => Math.round((Date.parse(HIST_TO + 'T00:00:00Z') - Date.parse(ym + '-01T00:00:00Z')) / 864e5);

/* Classic Wedge 52 is retired (archived in the store, retired: true from the worker): people bought it first and still
   ask for it again, so it shows in the flow and the picker, marked "No longer sold", but never as an offer or the next
   product a sentence names (Lucky's LGW01, Dec 2) */
const RETIRED = new Set(['p_nl_w52']);
const mark = i => (RETIRED.has(PRODUCTS[i].id) ? { retired: true } : {});
/* the product flow: [product, first buyers, came back, median days to the 2nd order, [[next product, customers, median days]]] */
const CATS = ['Wedges', 'Wedges', 'Gloves', 'Towels', 'Accessories', 'Head covers', 'Wedges'];
const FLOW = [[0, 1450, 420, 41, [[2, 136, 28], [1, 98, 52], [0, 61, 74], [3, 44, 39], [5, 30, 60]]], [1, 980, 270, 46, [[6, 120, 40], [0, 81, 49], [2, 63, 31], [5, 29, 66], [3, 22, 40]]],
  [2, 760, 250, 33, [[2, 104, 36], [3, 41, 30], [0, 33, 45], [4, 18, 27]]], [3, 520, 120, 38, [[2, 31, 35], [4, 20, 33], [3, 17, 58]]],
  [6, 480, 110, 44, [[6, 52, 70], [0, 30, 41], [2, 21, 33]]],
  [4, 340, 70, 35, [[3, 14, 29], [2, 11, 40]]], [5, 210, 26, 52, [[0, 8, 61], [2, 6, 44]]]];
const CAT_FLOW = [['Wedges', 2310, 650, 43, [['Gloves', 199, 29], ['Wedges', 240, 58], ['Towels', 66, 39], ['Head covers', 59, 62]]], ['Gloves', 760, 250, 33, [['Gloves', 104, 36], ['Towels', 41, 30], ['Wedges', 33, 45], ['Accessories', 18, 27]]],
  ['Towels', 520, 120, 38, [['Gloves', 31, 35], ['Accessories', 20, 33], ['Towels', 17, 58]]], ['Accessories', 340, 70, 35, [['Towels', 14, 29], ['Gloves', 11, 40]]], ['Head covers', 210, 26, 52, [['Wedges', 8, 61], ['Gloves', 6, 44]]]];

/* by_day (the worker's gap_by_order[].by_day): each 15 day bin spread over its days, heavier early in the bin, with a
   weekly ripple (people come back on the same weekday they bought), plus a same-day bump (split orders); slot 365 holds
   the 180+ tail past a year. Sums back to the bins exactly. */
/* first_by_day (the worker's gap_by_order[].first_by_day, 2026-12-14): days from the FIRST order to this one. The 2nd
   order's is its own by_day; a later order's is the order before's spread plus its own gap (a convolution, scaled to its
   people), slot 365 = 365 or more. first_median_days is the middle person of it. */
let FIRST_PREV = null;
function sinceFirst(g) {
  let out;
  if (g.order === 2 || !FIRST_PREV) out = g.by_day.slice();
  else {
    const a = FIRST_PREV, b = g.by_day, at = a.reduce((t, v) => t + v, 0), bt = b.reduce((t, v) => t + v, 0);
    const raw = new Array(366).fill(0);
    a.forEach((x, i) => { if (x) b.forEach((y, j) => { if (y) raw[Math.min(365, i + j)] += (x / at) * (y / bt); }); });
    let left = g.customers;
    out = raw.map((v, d) => { const c = d === 365 ? left : Math.min(left, Math.round(v * g.customers)); left -= c; return c; });
  }
  FIRST_PREV = out;
  let run = 0, med = 0;
  for (let d = 0; d < 366; d++) { run += out[d]; if (run * 2 >= g.customers) { med = d; break; } }
  /* the 2nd order's first order count is the same measurement as its gap, so the same median (the workers agree) */
  return { ...g, first_by_day: out, first_median_days: g.order === 2 ? g.median_days : med };
}
function byDayOf(ns) {
  const out = new Array(366).fill(0);
  ns.forEach((n, j) => {
    const from = j * 15, len = j < 12 ? 15 : 185;
    const w = Array.from({ length: len }, (_, k) => (1.25 - k / (len * 1.6)) * (((from + k) % 7 === 0) ? 1.45 : 1) * (from + k === 0 ? 2.4 : 1));
    const ws = w.reduce((t, v) => t + v, 0);
    let left = n;
    /* never more than is left, so the last slot can never go below 0 (review 2026-12-14: Month 12 read -20 people) */
    w.forEach((v, k) => { const d = Math.min(365, from + k); const c = k === len - 1 ? left : Math.min(left, Math.round((n * v) / ws)); out[d] += c; left -= c; });
  });
  return out;
}

/** The /api/customers answer. from/to: the range (the window block). */
export function sampleCustomers(act = NL, from = '2026-11-21', to = '2026-11-27') {
  const account = { act_id: act, name: act === CK ? 'Copper Kettle Pets' : act === NL ? 'Northlake Golf' : 'Summit Sticks', currency: 'USD', tz: 'America/Chicago' };
  if (act === CK) return { account, months: [], margin_pct: null, window: { from, to }, headline: null, series: [], journey: { have: false, reason: NO_TW } };
  const cohorts = MONTHS.map((month, i) => {
    const customers = [610, 720, 540, 480, 455, 530, 590, 640, 600, 575, 690, 820, 1140, 980][i];
    const age = ageOf(month), cac = [36.4, 41.2, 38.9, 35.1, 34.6, 37.8, 39.5, 40.2, 38.1, 37.4, 39.9, 42.6, 44.1, 39.8][i];
    const ltv90 = age >= 90 ? [74, 79, 71, 70, 69, 73, 75, 76, 72, 71, 74, 66, null, null][i] : null;
    const ltv365 = age >= 365 ? [104, 109][i] : null;
    const repeat = [0.34, 0.33, 0.3, 0.29, 0.28, 0.27, 0.25, 0.23, 0.2, 0.17, 0.14, 0.11, 0.06, 0.02][i];
    const ltvNow = [118, 120, 106, 101, 97, 95, 92, 88, 83, 78, 74, 70, 63, 59][i];
    return { month, customers, uncertain: false, repeat_customers: Math.round(customers * repeat), repeat_rate: repeat, orders: Math.round(customers * (1 + repeat * 1.4)),
      revenue: customers * ltvNow, ltv_now: ltvNow, ltv_90: ltv90, ltv_365: ltv365, cac, ltv_cac_90: ltv90 != null ? ltv90 / cac : null, ltv_cac_365: ltv365 != null ? ltv365 / cac : null, age_days: age,
      /* month k = the first 30k days; null until the whole cohort is that old (the server rule) */
      ltv_by_month: Array.from({ length: 12 }, (_, k) => (age >= 30 * (k + 1) + 30 ? Math.round((58 + (ltvNow - 58) * (1 - Math.exp(-(k + 1) / 5)) * (1 + (13 - i) * 0.012)) * 100) / 100 : null)) };
  });
  const gap = [[0, 7, 180], [8, 30, 520], [31, 60, 610], [61, 90, 430], [91, 180, 540], [181, 365, 340], [366, null, 80]];
  const first = [[0, 1450, 0.2, [[1, 92], [2, 61], [3, 38]]], [1, 980, 0.18, [[0, 70], [3, 41], [4, 22]]], [2, 760, 0.24, [[3, 66], [0, 30], [5, 21]]],
    [3, 520, 0.15, [[2, 34], [4, 19], [0, 12]]], [6, 480, 0.21, [[0, 30], [2, 21]]], [4, 340, 0.12, [[3, 14], [2, 9]]], [5, 210, null, [[0, 8], [2, 5]]]];
  const firstSum = first.reduce((t, f) => t + f[1], 0);
  return {
    account, months: MONTHS.slice(-12), margin_pct: 0.62, window: { from, to },
    headline: { cac: 39.81, new_aov: 87.02, margin: 0.62, thin: false },
    series: [],
    journey: {
      have: true,
      history: { from: '2024-08-02', to: HIST_TO, days: 851, reliable_from: '2024-10-01', complete: true },
      customers: 11840, certain_customers: 9420, guest_orders: 312, guest_revenue: 21400, orders: 15980,
      first_aov: 58, returning_aov: 71.4, repeat_rate_ever: 0.287, days_to_second: 64, orders_per_customer_365: 1.46,
      gap_buckets: gap.map(([f, t, n]) => ({ from: f, to: t, customers: n })),
      /* 15 day bins to 180, then 180+ (the server's gap_by_order bins) */
      gap_by_order: [[2, 64, [210, 260, 300, 330, 310, 260, 220, 190, 160, 130, 110, 90, 130]], [3, 52, [190, 230, 250, 220, 180, 150, 110, 90, 70, 55, 45, 35, 55]], [4, 45, [140, 170, 160, 130, 100, 75, 55, 40, 30, 22, 15, 10, 13]]]
        .map(([order, median_days, ns]) => ({ order, median_days, customers: ns.reduce((t, n) => t + n, 0), buckets: ns.map((n, j) => ({ from: j * 15, to: j < 12 ? j * 15 + 14 : null, customers: n })), by_day: byDayOf(ns) }))
        .map(sinceFirst),
      curve: [[30, 9180, 61, 0.08], [60, 8810, 68, 0.13], [90, 8420, 74, 0.17], [180, 7110, 88, 0.24], [365, 4390, 106, 0.31]]
        .map(([days, customers, ltv, repeat_rate]) => ({ days, customers, ltv, repeat_rate })),
      ltv_cac: { horizon: 365, ltv: 106, cac: 38.7, ratio: 2.74, customers: 1330 },
      cohorts,
      products: { coverage: 0.91,
        first: first.map(([i, n, rr, then]) => ({ id: PRODUCTS[i].id, name: PRODUCTS[i].name, ...mark(i), customers: n, share: n / firstSum,
          then: then.map(([k, m]) => ({ id: PRODUCTS[k].id, name: PRODUCTS[k].name, ...mark(k), customers: m })), repeat_rate: rr })),
        next: [[1, 182], [3, 159], [0, 120]].map(([k, m]) => ({ id: PRODUCTS[k].id, name: PRODUCTS[k].name, customers: m })),
        /* the product flow (worker productflow.js): first product -> second order, gifts out, days between */
        /* category_source: 'brand' = the categories set in Brand settings > Categories (the sample's collections), 'type' = product type */
        flow: { min_price: 5, category_source: 'brand',
          products: FLOW.map(([i, n, back, med, next]) => ({ id: PRODUCTS[i].id, name: PRODUCTS[i].name, ...mark(i), category: CATS[i], customers: n, came_back: back, median_days: med,
            next: next.filter(([k]) => k !== i).map(([k, m, d]) => ({ id: PRODUCTS[k].id, name: PRODUCTS[k].name, ...mark(k), category: CATS[k], customers: m, median_days: d, same: false })) })),
          categories: CAT_FLOW.map(([name, n, back, med, next]) => ({ name, customers: n, came_back: back, median_days: med,
            next: next.filter(([nm]) => nm !== name).map(([nm, m, d]) => ({ name: nm, customers: m, median_days: d, same: false })) })) } },
      sources: { first: [['meta', 5180], ['google', 2350], ['own', 1120], ['email', 480], ['tiktok', 290]].map(([source, orders]) => ({ source, orders, share: orders / 9420 })),
        repeat: [['email', 2410], ['own', 1630], ['meta', 1150], ['google', 760], ['tiktok', 90]].map(([source, orders]) => ({ source, orders, share: orders / 6040 })) },
      window: { from, to, orders: 1039, returning_orders: 411, returning_share: 411 / 1039, revenue: 90500, returning_revenue: 35850 },
      /* Lifecycle, Retention, Product paths and Groups: made up customers run through the workers' own lines */
      lifecycle: sampleLifecycle(act, from, to),
    },
  };
}

/* ---------- paths ---------- */
/* Ads: the Meta ids from pages/_sample/hub-creative.json, plus one Google and one TikTok ad for the sample world. */
export const SAMPLE_ADS = {
  Meta: [['ad_nl_101', 'BF Bundle | Video A', 5900], ['ad_nl_121', 'Wedge spin | Video', 2300], ['ad_nl_141', 'Giveaway | Video', 1800], ['ad_nl_111', 'Past buyer | Gift guide', 1700],
    ['ad_nl_102', 'BF Bundle | Static', 2600], ['ad_nl_103', 'Driver drop | UGC', 1400]],
  Google: [['g_nl_201', 'Shopping | Wedges', 3], ['g_nl_202', 'Search | Brand', 2]],
  TikTok: [['t_nl_301', 'Spark | Wedge spin', 1]],
};
const AD_COLOR = { Meta: '#2563EB', Google: '#16A34A', TikTok: '#111827' };
/** Placeholder pictures for the sample ads (the live page reads them with metrics.adCreatives). */
export const sampleAdThumbs = () => Object.fromEntries(Object.entries(SAMPLE_ADS).flatMap(([ch, list]) => list.map(([id], i) => [id, swatch(AD_COLOR[ch], i % 2 ? 'rect' : 'circle')])));

/* Path groups: [path, orders, average order]. Meta touched 3,210, Google 2,080, TikTok 420; Meta and Google 640. */
const GROUPS = [
  [['Meta'], 2460, 84], [['Google'], 1390, 88], [['TikTok'], 220, 71],
  [['Meta', 'Google'], 330, 96], [['Google', 'Meta'], 210, 94], [['Meta', 'Google', 'Meta'], 60, 101],
  [['Meta', 'TikTok'], 70, 90], [['TikTok', 'Meta'], 40, 88], [['Google', 'TikTok'], 30, 92], [['TikTok', 'Google'], 20, 90],
  [['Meta', 'Google', 'TikTok'], 25, 104], [['TikTok', 'Meta', 'Google'], 15, 99],
];
const SPLIT = n => { const email = Math.round(n * 0.15), own = Math.round(n * 0.12); return [['last', n - email - own], ['Email and SMS', email], ['Organic and direct', own]]; };

/** The /api/hub/paths answer, worked out from the groups above the way paths.js does it. */
export function samplePaths(act = NL, from = '2026-11-21', to = '2026-11-27') {
  const head = { act_id: act, from, to, model: 'linearAll', capped: false, cut: null };
  if (act === CK) return { ...head, store_orders: null, orders: 0, revenue: 0, channels: [], matrix: [], solo: [], roles: [], top_paths: [], flow: [], ad_flow: [] };
  const orders = GROUPS.reduce((t, g) => t + g[1], 0);
  const touched = {};
  GROUPS.forEach(([p, n]) => new Set(p).forEach(c => { touched[c] = (touched[c] || 0) + n; }));
  const channels = Object.keys(touched).sort((a, b) => touched[b] - touched[a]);
  const at = c => channels.indexOf(c);
  const matrix = channels.map(() => channels.map(() => 0));
  const solo = channels.map(c => ({ channel: c, orders: 0, solo: 0, shared: 0, revenue: 0 }));
  const roles = channels.map(c => ({ channel: c, opens: 0, assists: 0, closes: 0 }));
  const flow = new Map(), adFlow = new Map();
  const add = (m, k, make, v) => { const x = m.get(k) || make(); x.orders += v; m.set(k, x); };
  let revenue = 0;
  const sets = new Map();
  for (const [p, n, aov] of GROUPS) {
    const set = [...new Set(p)], rev = n * aov; revenue += rev;
    { const k = [...set].sort((x, y) => at(x) - at(y)).join('+'); const st = sets.get(k) || { set: k.split('+'), orders: 0, revenue: 0 }; st.orders += n; st.revenue += rev; sets.set(k, st); }
    for (const c of set) { const s = solo[at(c)]; s.orders += n; s.revenue += rev; if (set.length === 1) s.solo += n; else s.shared += n; for (const d of set) matrix[at(c)][at(d)] += n; }
    const first = p[0], last = p[p.length - 1];
    roles[at(first)].opens += n; roles[at(last)].closes += n;
    set.forEach(c => { if (c !== first && c !== last) roles[at(c)].assists += n; });
    add(flow, `1${first}2${last}`, () => ({ from: { col: 1, name: first }, to: { col: 2, name: last }, orders: 0 }), n);
    SPLIT(n).forEach(([src, v]) => { const name = src === 'last' ? last : src; if (v > 0) add(flow, `2${last}3${name}`, () => ({ from: { col: 2, name: last }, to: { col: 3, name }, orders: 0 }), v); });
    /* ads: the first channel's ads share the orders by spend; the last ad is the last channel's ad at the same place */
    const fa = SAMPLE_ADS[first], la = SAMPLE_ADS[last];
    const wsum = fa.reduce((t, a) => t + a[2], 0);
    let left = n;
    fa.forEach((a, i) => {
      const v = i === fa.length - 1 ? left : Math.round(n * a[2] / wsum); left -= v;
      if (v <= 0) return;
      const b = p.length === 1 ? a : la[i % la.length];
      const node = (col, x, ch) => ({ col, id: x[0], name: x[1], platform: ch });
      add(adFlow, a[0] + '>' + b[0], () => ({ from: node(1, a, first), to: node(2, b, last), orders: 0 }), v);
    });
  }
  const top = [...GROUPS].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([path, n, aov]) => ({ path, orders: n, revenue: n * aov }));
  const byOrders = (a, b) => b.orders - a.orders;
  return { ...head, store_orders: 6120, orders, revenue, channels, matrix, solo, roles, sets: [...sets.values()].sort((x, y) => y.orders - x.orders), top_paths: top, flow: [...flow.values()].sort(byOrders), ad_flow: [...adFlow.values()].sort(byOrders) };
}
