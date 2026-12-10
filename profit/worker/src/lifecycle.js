/* Customers: Lifecycle, Retention, Product paths and Groups (Hiro game plan step 5, 2026-12-10). Additive: the answer
   rides on /api/customers as journey.lifecycle, beside everything the Value page already reads.

   Pure, with no imports: the caller hands in the customers (orders oldest first: { date, total, products, source }) and
   the dates. Three copies hold the same lines, so the old worker, the engine and the sample world give one answer:
     profit/worker/src/lifecycle.js              (the old worker: /api/customers for the brands it holds)
     engine/worker/src/store/lifecycle.js        (the engine port)
     profit/v6/pages/customers/life/core.js      (the sample world, ?sample=1)
   profit/worker/test-lifecycle.mjs checks the three are the same file.

   Rules:
   - Paying orders only (true AOV, Cole 2026-11-22): an order of $0 or less (a replacement, a creator sample, a free
     gift) is dropped before anything is counted, so it is never someone's first order. How many were dropped is said.
   - A click: the order's last click source from Triple Whale. Ads (Meta, Google, TikTok and the other ad platforms) or
     email and SMS = a marketing click came before the order. Anything else (direct, organic, the Shop app) = no click.
   - Same-day orders are one order: a customer's paying orders on one day (a split checkout) merge into one before
     anything is counted (totals added, products joined, the click kept if any part had one), so Lifecycle, time
     between orders, returning customers, Retention and Product paths all count orders the same way.
   - Order number = the place of the order among that customer's paying orders. Customers first seen in the first 60
     days of history may have bought before it starts, so Retention and Product paths leave them out (like Value).
   - Carts carry the products of earlier visits (productflow.js, 2026-12-06), so an order's products are only what is
     new in it against every earlier order. Buying the very same product again cannot be read from carts.
   - Gifts and add-ons (isGift) are left out of products. */

const CHANNEL_ADS = /^(meta|facebook|instagram)|google|youtube|tiktok|pinterest|snapchat|reddit|microsoft|bing|applovin|taboola|outbrain|criteo/;
const CHANNEL_EMAIL = /klaviyo|attentive|postscript|sms|email|notify|mailchimp|omnisend|yotpo/;
/** 'ads' | 'email' | 'none' for a Triple Whale source name. */
export function clickOf(raw) {
  const x = String(raw || '').toLowerCase();
  if (CHANNEL_ADS.test(x)) return 'ads';
  if (CHANNEL_EMAIL.test(x)) return 'email';
  return 'none';
}

const DAY = 86400e3;
const days = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / DAY);
const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * DAY).toISOString().slice(0, 10);
const median = a => {
  if (!a.length) return null;
  const s = a.slice().sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const byN = (a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]));
const bump = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
const inside = (d, from, to) => d >= from && d <= to;

/** The period before a window: as many days, ending the day before it opens. */
export function periodBefore(from, to) {
  const n = days(from, to) + 1;
  return { from: addDays(from, -n), to: addDays(from, -1) };
}

/* ---------- Lifecycle: orders in a window by purchase stage, with a click or not ---------- */
const STAGES = ['first', 'second', 'third'];
const split = () => ({ orders: 0, revenue: 0, ads: 0, email: 0, none: 0 });
const add = (s, o) => { s.orders++; s.revenue += o.total; s[clickOf(o.source)]++; };
/* days since the order before (30 day steps, then 91 to 180, 181 to 365, over a year). A winback is a gap of MORE than
   90 days, so the winbacks are exactly the last three buckets. */
export const GAP_BUCKETS = [[1, 30], [31, 60], [61, 90], [91, 180], [181, 365], [366, null]];
export const WINBACK_DAYS = 90;

function windowRead(people, from, to, { keysOf }) {
  const stages = Object.fromEntries(STAGES.map(s => [s, split()]));
  const firstTime = { customers: 0, revenue: 0, ads: 0, email: 0, none: 0 };
  const returning = { ...split(), customers: 0 };
  const gapAll = [], gapClick = [], gapNone = [];
  const buckets = GAP_BUCKETS.map(([a, b]) => ({ from: a, to: b, orders: 0, click: 0, none: 0 }));
  const winback = { ...split(), customers: 0 };
  const winProducts = {};
  for (const c of people) {
    let back = false, won = false;
    for (let i = 0; i < c.orders.length; i++) {
      const o = c.orders[i];
      if (!inside(o.date, from, to)) continue;
      add(stages[STAGES[Math.min(i, 2)]], o);
      if (i === 0) { firstTime.customers++; firstTime.revenue += o.total; firstTime[clickOf(o.source)]++; continue; }
      add(returning, o); back = true;
      const gap = days(c.orders[i - 1].date, o.date), click = clickOf(o.source) !== 'none';
      gapAll.push(gap); (click ? gapClick : gapNone).push(gap);
      const b = buckets.find(x => gap >= x.from && (x.to == null || gap <= x.to));
      b.orders++; b[click ? 'click' : 'none']++;
      if (gap > WINBACK_DAYS) {
        add(winback, o); won = true;
        for (const p of keysOf(c, i)) bump(winProducts, p);
      }
    }
    if (back) returning.customers++;
    if (won) winback.customers++;
  }
  return { from, to, stages, first_time: firstTime, returning,
    gaps: { median_days: median(gapAll), median_click: median(gapClick), median_none: median(gapNone), buckets },
    winbacks: { ...winback, products: Object.entries(winProducts).sort(byN).slice(0, 8).map(([id, orders]) => ({ id, orders })) } };
}

/* ---------- Retention: how fast first-time buyers order again ---------- */
export const CURVE_WEEKS = 52;
export const MONTH_COLS = [1, 2, 3, 6, 12];
/* the day of the 2nd order, from the first: the first later paying order on another day (a 2nd order on the same day
   is a split checkout, not a come back) */
const backDay = c => { for (let i = 1; i < c.orders.length; i++) { const g = days(c.orders[0].date, c.orders[i].date); if (g >= 1) return g; } return null; };
/* the come-back curve as a running product of weekly chances (Kaplan-Meier): each week, of those not back yet and
   followed through the week, the share who came back. Newer buyers count for the weeks they have lived through, and
   the curve can never fall. */
function curveOf(list, weeks) {
  let stay = 1, followed = false;
  const out = [];
  for (let w = 1; w <= weeks; w++) {
    const a = 7 * (w - 1), b = 7 * w;
    let risk = 0, back = 0, grown = 0;
    for (const c of list) {
      if (c.age >= b) grown++;
      if (c.back != null && c.back <= a) continue;
      const inWeek = c.back != null && c.back > a && c.back <= b;
      if (inWeek) { back++; risk++; } else if (c.age >= b) risk++;
    }
    if (risk) { stay *= 1 - back / risk; followed = true; }
    out.push({ week: w, customers: grown, at_risk: risk, back, rate: followed ? 1 - stay : null });
  }
  return out;
}
const backWithin = (list, d) => {
  const grown = list.filter(c => c.age >= d);
  const back = grown.filter(c => c.back != null && c.back <= d).length;
  return { customers: grown.length, back, rate: grown.length ? back / grown.length : null };
};

function retentionRead(certain, histTo) {
  const list = certain.map(c => ({ first: c.orders[0].date, age: days(c.orders[0].date, histTo), back: backDay(c) }));
  const curve = curveOf(list, CURVE_WEEKS);
  const marks = [30, 90, 180, 365].map(d => ({ days: d, ...backWithin(list, d) }));
  const gaps = list.filter(c => c.back != null).map(c => c.back);
  /* by first order month: the share back within 1, 2, 3, 6 and 12 months; null until every customer of the month is
     that far in (Hiro's dash) */
  const byMonth = {};
  for (const c of list) (byMonth[c.first.slice(0, 7)] ??= []).push(c);
  const months = Object.keys(byMonth).sort().slice(-12).map(ym => {
    const cs = byMonth[ym], youngest = cs.reduce((m, c) => (c.age < m ? c.age : m), Infinity);
    return { month: ym, customers: cs.length, cells: MONTH_COLS.map(m => (youngest >= 30 * m ? cs.filter(c => c.back != null && c.back <= 30 * m).length / cs.length : null)) };
  });
  /* the change: back within 90 days for the first-time buyers of the latest 90 days that are all 90 days in, against
     the 90 days before them */
  const span = (a, b) => { const from = addDays(histTo, -b), to = addDays(histTo, -a); const cs = list.filter(c => inside(c.first, from, to)); const r = backWithin(cs, 90); return { from, to, ...r }; };
  return { first_buyers: list.length, came_back: gaps.length, median_days: median(gaps), curve, marks, months,
    trend: { now: span(90, 179), before: span(180, 269) } };
}

/* ---------- Product paths: what they buy first, second and third ---------- */
export const PATH_TOP = 8, PATH_NEXT = 6;
function pathsRead(certain, keysOf) {
  const step = [{}, {}, {}], starts = [{}, {}], pairs = [{}, {}], chains = {}, chainBase = {};
  let withProducts = 0, second = 0, third = 0;
  for (const c of certain) {
    const s = [0, 1, 2].map(i => (c.orders[i] ? keysOf(c, i) : null));
    if (!s[0] || !s[0].length) continue;
    withProducts++;
    if (c.orders[1]) second++;
    if (c.orders[2]) third++;
    s.forEach((keys, i) => { if (keys) for (const p of keys) bump(step[i], p); });
    for (const k of [0, 1]) {
      if (!s[k] || !c.orders[k + 1]) continue;
      for (const a of s[k]) {
        bump(starts[k], a);
        for (const b of s[k + 1] || []) bump((pairs[k][a] ??= {}), b);
      }
    }
    /* a then b, and of those who made a 3rd order (the base), what was new in it */
    if (s[1] && c.orders[2]) for (const a of s[0]) for (const b of s[1]) { bump((chainBase[a] ??= {}), b); for (const x of s[2]) bump(((chains[a] ??= {})[b] ??= {}), x); }
  }
  const topOf = o => Object.entries(o).sort(byN).slice(0, PATH_TOP).map(([id, people]) => ({ id, people }));
  const rows = [];
  for (const k of [0, 1]) {
    for (const [a, nexts] of Object.entries(pairs[k])) {
      for (const [b, people] of Object.entries(nexts)) rows.push({ step: k + 1, from: a, to: b, people, starting: starts[k][a] || 0, share: starts[k][a] ? people / starts[k][a] : null });
    }
  }
  rows.sort((x, y) => x.step - y.step || y.people - x.people || String(x.from + x.to).localeCompare(String(y.from + y.to)));
  const keep = rows.filter(r => r.people >= 2);
  /* one cut for the columns, the table and the chains: the top 8 first products, each with its top 6 next products */
  const top1 = topOf(step[0]).map(x => x.id);
  const step1 = top1.flatMap(a => keep.filter(r => r.step === 1 && r.from === a).slice(0, PATH_NEXT));
  const chainOut = top1.map(a => ({ from: a, next: step1.filter(r => r.from === a)
    .map(r => ({ id: r.to, third: (chainBase[a] || {})[r.to] || 0, then: Object.entries((chains[a] || {})[r.to] || {}).sort(byN).slice(0, 4).map(([id, people]) => ({ id, people })) })) }));
  return { first_buyers: withProducts, second_buyers: second, third_buyers: third,
    steps: step.map(topOf),
    rows: [...step1, ...keep.filter(r => r.step === 2).slice(0, 40)], chains: chainOut };
}

/* ---------- Groups: recency, frequency and money, now against the period before ---------- */
/* Plain names, fixed rules a person can check (no hidden scores). Read top to bottom; the first that fits wins. */
export const GROUPS = [
  { id: 'lost', name: 'Gone a year', rule: 'Last order over 365 days ago' },
  { id: 'best', name: 'Best customers', rule: '3 or more orders, the last within 90 days' },
  { id: 'back', name: 'Came back', rule: '2 orders, the last within 90 days' },
  { id: 'new', name: 'New', rule: 'First order within the last 30 days' },
  { id: 'recent', name: 'Bought once, recently', rule: '1 order, 31 to 90 days ago' },
  { id: 'big_risk', name: 'Big spenders slipping', rule: '2 or more orders, the last 91 to 365 days ago, in the top fifth by money spent' },
  { id: 'risk', name: 'Slipping away', rule: '2 or more orders, the last 91 to 365 days ago' },
  { id: 'quiet', name: 'Bought once, gone quiet', rule: '1 order, 91 to 365 days ago' },
];
const pick = (n, since, big) => (since > 365 ? 'lost' : n >= 3 && since <= 90 ? 'best' : n === 2 && since <= 90 ? 'back' : n === 1 && since <= 30 ? 'new'
  : n === 1 && since <= 90 ? 'recent' : n >= 2 && big ? 'big_risk' : n >= 2 ? 'risk' : 'quiet');

/** Every customer's group on a day (orders up to and including it). -> Map(customer -> { group, n, spend }) */
export function groupsOn(people, asOf) {
  const seen = [];
  for (const c of people) {
    let n = 0, spend = 0, last = null;
    for (const o of c.orders) { if (o.date > asOf) break; n++; spend += o.total; last = o.date; }
    if (n) seen.push({ c, n, spend, since: days(last, asOf) });
  }
  const spends = seen.map(x => x.spend).sort((a, b) => a - b);
  const line = spends.length ? spends[Math.floor(spends.length * 0.8)] : Infinity;
  const out = new Map();
  for (const x of seen) out.set(x.c, { group: pick(x.n, x.since, x.spend >= line), n: x.n, spend: x.spend });
  return { map: out, top_fifth: spends.length ? line : null };
}

function groupsRead(people, from, to) {
  const before = periodBefore(from, to);
  const now = groupsOn(people, to), was = groupsOn(people, before.to);
  const sales = (c, a, b) => c.orders.reduce((t, o) => t + (inside(o.date, a, b) ? o.total : 0), 0);
  const list = GROUPS.map(g => ({ id: g.id, now: { people: 0, spend: 0, sales: 0 }, before: { people: 0, spend: 0, sales: 0 } }));
  const at = id => list.find(g => g.id === id);
  const moves = {};
  for (const c of people) {
    const n = now.map.get(c), w = was.map.get(c);
    if (n) { const g = at(n.group).now; g.people++; g.spend += n.spend; g.sales += sales(c, from, to); }
    if (w) { const g = at(w.group).before; g.people++; g.spend += w.spend; g.sales += sales(c, before.from, before.to); }
    if (n) bump(moves, (w ? w.group : 'none') + '>' + n.group);
  }
  return { as_of: to, before_as_of: before.to, top_fifth: now.top_fifth, groups: list,
    moves: Object.entries(moves).sort(byN).map(([k, people]) => { const [a, b] = k.split('>'); return { from: a, to: b, people }; }) };
}

/* a customer's paying orders on one day are one order (a split checkout): totals added, products joined in order,
   the click kept when any part had one (the first part's source otherwise) */
function sameDay(orders) {
  const out = [];
  for (const o of orders) {
    const last = out[out.length - 1];
    if (last && last.date === o.date) {
      last.total += o.total;
      for (const p of o.products) if (!last.products.includes(p)) last.products.push(p);
      if (clickOf(last.source) === 'none' && clickOf(o.source) !== 'none') last.source = o.source;
    } else out.push({ ...o, products: o.products.slice() });
  }
  return out;
}

/**
 * lifecycleOf(customers, { from, to, histTo, reliableFrom, isGift }) -> the journey.lifecycle answer
 *   customers: [{ orders: [{ date, total, products, source }] }] oldest order first (guests left out by the caller)
 *   from, to: the picked range; the period before is as many days before it
 */
export function lifecycleOf(everyone, { from, to, histTo, reliableFrom, isGift = () => false } = {}) {
  let zero = 0, zeroInWin = 0;
  const people = [];
  for (const c of everyone || []) {
    const orders = [];
    for (const o of c.orders || []) {
      if (+o.total > 0) orders.push({ date: o.date, total: +o.total, products: (o.products || []).map(String), source: o.source });
      else { zero++; if (from && to && inside(o.date, from, to)) zeroInWin++; }
    }
    if (orders.length) people.push({ orders: sameDay(orders) });
  }
  /* an order's products: what is new in it against every earlier order of the same customer, gifts left out */
  const keysOf = (c, i) => {
    const before = new Set();
    for (let k = 0; k < i; k++) for (const p of c.orders[k].products) before.add(p);
    return [...new Set(c.orders[i].products.filter(p => !before.has(p) && !isGift(p)))];
  };
  const certain = reliableFrom ? people.filter(c => c.orders[0].date >= reliableFrom) : people;
  const prev = periodBefore(from, to);
  /* the dates the order history covers (paying orders), for the pages' own window line */
  let first = null;
  for (const c of people) if (!first || c.orders[0].date < first) first = c.orders[0].date;
  return {
    paying_only: true, zero_orders: zero, zero_orders_in_window: zeroInWin, customers: people.length, certain_customers: certain.length,
    history: { from: first ? String(first).slice(0, 10) : null, to: histTo || null },
    window: windowRead(people, from, to, { keysOf }), before: windowRead(people, prev.from, prev.to, { keysOf }),
    retention: retentionRead(certain, histTo),
    paths: pathsRead(certain, keysOf),
    groups: groupsRead(people, from, to),
  };
}

/** Every product id the answer names (to read their titles in one go). */
export function lifecycleIds(L) {
  if (!L) return [];
  const ids = new Set();
  const take = list => (list || []).forEach(x => x && x.id != null && ids.add(String(x.id)));
  take(L.window && L.window.winbacks.products); take(L.before && L.before.winbacks.products);
  (L.paths.steps || []).forEach(take);
  for (const r of L.paths.rows || []) { ids.add(String(r.from)); ids.add(String(r.to)); }
  for (const ch of L.paths.chains || []) { ids.add(String(ch.from)); for (const b of ch.next) { ids.add(String(b.id)); take(b.then); } }
  return [...ids];
}

/** Names every product id from a { id: title } map (an id with no title reads as retired, like productflow nameFlow);
 *  retired(id) marks the ones the store no longer sells. */
export function nameLifecycle(L, titles = {}, retired = () => false) {
  if (!L) return L;
  const name = id => (titles && titles[id]) || `Retired product (${id})`;
  const one = x => ({ ...x, name: name(x.id), ...(retired(x.id) || !(titles && titles[x.id]) ? { retired: true } : {}) });
  const names = {};
  for (const id of lifecycleIds(L)) names[id] = name(id);
  const wb = w => ({ ...w, winbacks: { ...w.winbacks, products: w.winbacks.products.map(one) } });
  return { ...L, window: wb(L.window), before: wb(L.before),
    paths: { ...L.paths, steps: L.paths.steps.map(s => s.map(one)), names,
      retired: Object.fromEntries(Object.keys(names).filter(id => retired(id) || !(titles && titles[id])).map(id => [id, true])) } };
}
