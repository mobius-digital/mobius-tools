/* The customer journey, from the tracker's order rows (one row per order: customer, day, money, the
   cart's products, the last click source).
   Rules kept from the old code: a customer counts for a horizon only when that many days have passed
   since the first order. Customers first seen in the first 60 days of history may have bought before
   the data starts, so they stay out of the averages. Orders with no customer id count as orders but
   join no cohort. */
// from profit/worker/src/worker.js (customerJourney, LTV_HORIZONS, median, dayDiff)
import { cpa, pct, safeDiv } from '../numbers/defs.js';
import { safeJson } from '../platform/text.js';
import { dayIn, addDays, monthOf, dayDiff } from '../platform/time.js';
import { soft, pivotOf } from './shared.js';
import { swallowed } from '../platform/log.js';
import { productCatalog, isGift } from './titles.js';
import { productFlow, nameFlow, retiredMark, categoryLookup } from './productflow.js';
import { lifecycleOf, lifecycleIds, nameLifecycle } from './lifecycle.js';

const HORIZONS = [30, 60, 90, 180, 365];
/* Days from first to second order, binned (v6 Customers > Value, 2026-12-01). Same lines in profit/worker/src/worker.js. */
const GAP_BINS = [[0, 7], [8, 30], [31, 60], [61, 90], [91, 180], [181, 365], [366, null]];
const gapBuckets = repeaters => GAP_BINS.map(([from, to]) => ({ from, to, customers: repeaters.filter(c => c.gap >= from && (to == null || c.gap <= to)).length }));

/* Repeat timing by order number (Wellcopy style): for the 2nd, 3rd and 4th order, the days since the order before it,
   in the same bins, with the median. Additive: gap_buckets above stays the 2nd order. */
/* equal 15 day bins to 180, then 180+, so the bars can be drawn at equal width honestly */
const ORDER_BINS = [...Array.from({ length: 12 }, (_, i) => [i * 15, i * 15 + 14]), [180, null]];
const gapByOrder = people => [2, 3, 4].map(n => {
  const g = people.filter(c => c.orders.length >= n).map(c => dayDiff(c.orders[n - 2].date, c.orders[n - 1].date));
  /* by_day (2026-12-06, v7 Customers "by day and by week"): people by days since the order before, slot i = i days,
     the last slot (365) holds 365 or more, so the page can draw days or weeks without a second read */
  const byDay = new Array(366).fill(0);
  for (const d of g) byDay[Math.max(0, Math.min(365, d))]++;
  /* from the first order (2026-12-14, Cole: "is it from the first order to the fourth?"): the same people, days from
     their FIRST order to this one, so the page can switch between "since the order before" and "since the first" */
  const f = people.filter(c => c.orders.length >= n).map(c => dayDiff(c.orders[0].date, c.orders[n - 1].date));
  const firstByDay = new Array(366).fill(0);
  for (const d of f) firstByDay[Math.max(0, Math.min(365, d))]++;
  return { order: n, customers: g.length, median_days: median(g), buckets: ORDER_BINS.map(([from, to]) => ({ from, to, customers: g.filter(d => d >= from && (to == null || d <= to)).length })), by_day: byDay,
    first_median_days: median(f), first_by_day: firstByDay };
});
const NO_ORDERS = 'No order history from Triple Whale yet. It fills in overnight once the brand has a Triple Whale shop.';

const avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);

function median(a) {
  if (!a.length) return null;
  const s = a.slice().sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/* Rows of orders -> one record per customer, with what they were worth at each horizon. */
function peopleOf(rows, histFrom, histTo) {
  const byId = new Map();
  let guestOrders = 0, guestRev = 0;
  for (const r of rows) {
    if (!r.customer_id) { guestOrders++; guestRev += r.total || 0; continue; }
    let c = byId.get(r.customer_id);
    if (!c) { c = { id: r.customer_id, orders: [] }; byId.set(r.customer_id, c); }
    c.orders.push({ date: r.date, total: r.total || 0, products: r.products_json ? JSON.parse(r.products_json) : [], source: r.source || 'organic' });
  }
  const reliableFrom = addDays(histFrom, 60);
  const people = [...byId.values()];
  for (const c of people) {
    c.first = c.orders[0].date;
    c.n = c.orders.length;
    c.rev = c.orders.reduce((a, o) => a + o.total, 0);
    c.certain = c.first >= reliableFrom;
    c.age = dayDiff(c.first, histTo);
    c.gap = c.n > 1 ? dayDiff(c.first, c.orders[1].date) : null;
    c.at = {};
    c.repeatAt = {};
    for (const h of HORIZONS) {
      const old = c.age >= h;
      c.at[h] = old ? c.orders.filter(o => dayDiff(c.first, o.date) <= h).reduce((a, o) => a + o.total, 0) : null;
      c.repeatAt[h] = old ? c.orders.some((o, i) => i > 0 && dayDiff(c.first, o.date) <= h) : null;
    }
  }
  return { people, guestOrders, guestRev, reliableFrom };
}

/* Spend over new customer orders for each month, the same figure as on every other screen. */
async function cacByMonth(ctx, acct, histFrom) {
  const today = dayIn(acct.tz, ctx.now);
  const piv = pivotOf(await ctx.db.all('store.cacDays', { act: acct.act_id, from: `${monthOf(histFrom)}-01`, to: today }));
  const monthly = {};
  for (const [metric, key] of [['blendedAds', 'spend'], ['newCustomersOrders', 'newOrders']]) {
    for (const [d, v] of Object.entries(piv[metric] || {})) (monthly[monthOf(d)] ??= { spend: 0, newOrders: 0 })[key] += v || 0;
  }
  return ym => {
    const mm = monthly[ym];
    return mm && mm.newOrders > 0 ? cpa(mm.spend, mm.newOrders) : null;
  };
}

/* One row per first order month. */
/* Cumulative sales per customer by month since the first order (month k = the first 30k days), for the cohort
   grid. A month is null until every customer in the cohort is that old. Additive (v7 Customers). */
const ltvByMonth = (cs, histTo) => Array.from({ length: 12 }, (_, i) => {
  const d = 30 * (i + 1);
  if (!cs.length || cs.some(c => dayDiff(c.first, histTo) < d)) return null;
  return cs.reduce((a, c) => a + c.orders.filter(o => dayDiff(c.first, o.date) <= d).reduce((t, o) => t + o.total, 0), 0) / cs.length;
});

function cohortsOf(people, cacOf, histTo) {
  const byMonth = {};
  for (const c of people) (byMonth[monthOf(c.first)] ??= []).push(c);
  return Object.keys(byMonth).sort().map(ym => {
    const cs = byMonth[ym], sure = cs.filter(c => c.certain);
    const at = h => {
      const m = sure.filter(c => c.at[h] != null);
      return m.length ? avg(m.map(c => c.at[h])) : null;
    };
    const cac = cacOf(ym), ltv365 = at(365), ltv90 = at(90);
    const rev = cs.reduce((a, c) => a + c.rev, 0);
    const back = cs.filter(c => c.n > 1).length;
    return { month: ym, customers: cs.length, uncertain: sure.length < cs.length, repeat_customers: back,
      repeat_rate: cs.length ? pct(back, cs.length) : null, orders: cs.reduce((a, c) => a + c.n, 0), revenue: rev,
      ltv_now: cs.length ? safeDiv(rev, cs.length) : null, ltv_90: ltv90, ltv_365: ltv365, cac,
      ltv_cac_90: ltv90 != null && cac ? safeDiv(ltv90, cac) : null, ltv_cac_365: ltv365 != null && cac ? safeDiv(ltv365, cac) : null,
      age_days: dayDiff(`${ym}-01`, histTo), ltv_by_month: ltvByMonth(cs, histTo) };
  });
}

/* Lifetime value against cost, weighted over the months that have a read at this horizon. */
function weighted(cohorts, certain, key, horizon) {
  let lv = 0, cc = 0, n = 0;
  for (const co of cohorts) {
    if (co[key] == null || co.cac == null || co.uncertain) continue;
    const m = certain.filter(c => monthOf(c.first) === co.month && c.at[horizon] != null).length;
    lv += co[key] * m;
    cc += co.cac * m;
    n += m;
  }
  return n ? { ltv: lv / n, cac: cc / n, ratio: cc ? lv / cc : null, customers: n } : null;
}

/* What they buy first, and what the same people put in the cart next. */
async function productsOf(ctx, acct, certain) {
  const firstCount = {}, nextCount = {}, nextBy = {};
  for (const c of certain) {
    for (const p of c.orders[0].products) firstCount[p] = (firstCount[p] || 0) + 1;
    if (c.n < 2) continue;
    for (const p of c.orders[1].products) {
      nextCount[p] = (nextCount[p] || 0) + 1;
      for (const f of c.orders[0].products) {
        if (f === p) continue;
        (nextBy[f] ??= {})[p] = (nextBy[f]?.[p] || 0) + 1;
      }
    }
  }
  const firstTop = top(firstCount, 8), nextTop = top(nextCount, 8);
  const ids = [...new Set([...firstTop.map(x => x[0]), ...nextTop.map(x => x[0]),
    ...firstTop.flatMap(([f]) => top(nextBy[f] || {}, 3).map(x => x[0]))])];
  /* one read of the kept product copy: names, prices, types and gifts (an old copy goes to the old worker, as before) */
  const cat = ids.length ? await soft(productCatalog(ctx, acct), null, 'product names could not be read, ids are shown instead') : null;
  const titles = cat ? cat.titles : {};
  const name = id => titles[id] || `Retired product (${id})`;
  const statuses = cat && cat.statuses ? cat.statuses : {};
  const sold = id => retiredMark(id, titles[id], statuses);
  const withProducts = certain.filter(c => c.orders[0].products.length).length;
  const backIn90 = id => {
    const m = certain.filter(c => c.orders[0].products.includes(id) && c.at[90] != null);
    return m.length >= 10 ? m.filter(c => c.repeatAt[90]).length / m.length : null;
  };
  /* first product -> second order, by product and category, gifts left out (additive, v7 Customers). Extra: a failure
     here leaves the flow out and the rest of the journey answers, like the old worker. */
  let flow;
  try {
    const { prices = {}, types = {}, gifts = new Set(), categories = null } = cat || {};
    /* the brand's own categories (Brand settings > Categories) when it set any, else the store's product type */
    const own = categoryLookup(categories);
    flow = nameFlow(productFlow(certain, { isGift: id => isGift(id, prices[id], gifts), typeOf: own || (id => types[id]) }), titles, statuses);
    flow.category_source = own ? 'brand' : 'type';
  } catch (e) { swallowed('the product flow could not be built, the rest of the journey answers', e); flow = undefined; }
  return { coverage: certain.length ? pct(withProducts, certain.length) : null, flow,
    first: firstTop.map(([id, n]) => ({ id, name: name(id), ...sold(id), customers: n, share: withProducts ? pct(n, withProducts) : null,
      then: top(nextBy[id] || {}, 3).map(([id2, n2]) => ({ id: id2, name: name(id2), ...sold(id2), customers: n2 })),
      repeat_rate: backIn90(id) })),
    next: nextTop.map(([id, n]) => ({ id, name: name(id), ...sold(id), customers: n })) };
}

/* The tracker's many source names, grouped into what a strategist decides on. */
function sourceGroup(raw) {
  const x = String(raw || 'organic').toLowerCase();
  if (/^(meta|facebook|instagram)/.test(x)) return 'meta';
  if (/google|youtube/.test(x)) return 'google';
  if (/tiktok/.test(x)) return 'tiktok';
  if (/pinterest|snapchat|reddit|microsoft|bing|applovin|taboola|outbrain|criteo/.test(x)) return 'other_ads';
  if (/klaviyo|attentive|postscript|sms|email|notify|mailchimp|omnisend|yotpo/.test(x)) return 'email';
  return 'own';
}

function sourceMix(orders) {
  const count = {};
  for (const o of orders) { const g = sourceGroup(o.source); count[g] = (count[g] || 0) + 1; }
  const n = orders.length || 1;
  return Object.entries(count).sort((a, b) => b[1] - a[1]).map(([source, k]) => ({ source, orders: k, share: k / n }));
}

/* The window, by people: of its orders, how many came from someone who had bought before it opened. */
function windowOf(people, from, to) {
  let orders = 0, back = 0, revenue = 0, backRev = 0;
  for (const c of people) {
    for (let i = 0; i < c.orders.length; i++) {
      const o = c.orders[i];
      if (o.date < from || o.date > to) continue;
      orders++;
      revenue += o.total;
      if (i > 0 && c.orders[0].date < from) { back++; backRev += o.total; }
    }
  }
  return { from, to, orders, returning_orders: back, returning_share: orders ? pct(back, orders) : null, revenue, returning_revenue: backRev };
}

/* Lifecycle, Retention, Product paths and Groups (lifecycle.js, v7 Customers 2026-12-10): paying orders only, every
   customer's orders by number with the click before each. Extra like the flow: a failure leaves it out. */
async function lifecycleFor(ctx, acct, people, opts) {
  const cat = acct.tw_shop ? await soft(productCatalog(ctx, acct), null, 'product names could not be read, ids are shown instead') : null;
  const { prices = {}, gifts = new Set(), titles = {}, statuses = {} } = cat || {};
  try {
    const raw = lifecycleOf(people, { ...opts, isGift: id => isGift(id, prices[id], gifts) });
    return lifecycleIds(raw).length ? nameLifecycle(raw, titles, id => !!retiredMark(id, titles[id], statuses).retired) : raw;
  } catch (e) {
    swallowed('the lifecycle could not be built, the rest of the journey answers', e);
    return { error: true };
  }
}

/** The journey of one brand's customers. { have: false, reason } when there are no order rows. */
export async function customerJourney(ctx, acct, winFrom, winTo) {
  const rows = await soft(ctx.db.all('store.ordersAll', { act: acct.act_id }), [], 'the order rows could not be read');
  if (!rows.length) return { have: false, reason: NO_ORDERS };
  const histFrom = rows[0].date, histTo = rows[rows.length - 1].date;
  const histDays = dayDiff(histFrom, histTo) + 1;
  const { people, guestOrders, guestRev, reliableFrom } = peopleOf(rows, histFrom, histTo);
  const certain = people.filter(c => c.certain);
  const curve = HORIZONS.map(h => {
    const m = certain.filter(c => c.at[h] != null);
    return { days: h, customers: m.length, ltv: avg(m.map(c => c.at[h])), repeat_rate: m.length ? m.filter(c => c.repeatAt[h]).length / m.length : null };
  });
  const repeatOrders = certain.flatMap(c => c.orders.slice(1));
  const repeaters = certain.filter(c => c.n > 1);
  const year = certain.filter(c => c.at[365] != null);
  const cohorts = cohortsOf(people, await cacByMonth(ctx, acct, histFrom), histTo);
  const lc365 = weighted(cohorts, certain, 'ltv_365', 365), lc90 = weighted(cohorts, certain, 'ltv_90', 90);
  return { have: true,
    history: { from: histFrom, to: histTo, days: histDays, reliable_from: reliableFrom, complete: histDays >= 390 },
    customers: people.length, certain_customers: certain.length, guest_orders: guestOrders, guest_revenue: guestRev, orders: rows.length,
    first_aov: avg(certain.map(c => c.orders[0].total)), returning_aov: avg(repeatOrders.map(o => o.total)),
    repeat_rate_ever: certain.length ? pct(repeaters.length, certain.length) : null,
    days_to_second: median(repeaters.map(c => c.gap)), gap_buckets: gapBuckets(repeaters), gap_by_order: gapByOrder(certain),
    orders_per_customer_365: year.length ? avg(year.map(c => c.orders.filter(o => dayDiff(c.first, o.date) <= 365).length)) : null,
    curve, ltv_cac: lc365 ? { horizon: 365, ...lc365 } : lc90 ? { horizon: 90, ...lc90 } : null,
    cohorts: cohorts.slice(-14), products: await productsOf(ctx, acct, certain),
    sources: { first: sourceMix(certain.map(c => c.orders[0])), repeat: sourceMix(repeatOrders) },
    window: windowOf(people, winFrom, winTo),
    lifecycle: await lifecycleFor(ctx, acct, people, { from: winFrom, to: winTo, histTo, reliableFrom }) };
}
