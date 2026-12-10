/* Store > Offers and Store > Bought together (Hiro game plan step 6, 2026-12-10): the lines both pages count by.

   Pure, with no imports. Two copies hold the same text, so the worker and the sample world give one answer:
     account-health/worker/src/offerscore.js     (the worker: GET /api/store/offers and /api/store/together)
     profit/v6/pages/store/offers/core.js        (the sample world, ?sample=1)
   account-health/worker/test-offers.mjs and profit/v6/tests/store-offers.mjs check the two are the same file.

   Offers reads one row per order from Triple Whale's orders table:
     { id, d (day), r (order revenue), g (product sales at full price), x (product discounts), c (discount code),
       t (discount type), n (1 = a new customer), s (sales channel) }
   and the last click before each order from tw_orders (clicks: { order id: source }).
   Rules:
   - Paying orders only (true AOV, Cole 2026-11-22): revenue of $0 or less is out, and so is a creator sample: a code
     used at most twice in the read with 50% or more taken off. How many samples were left out is said.
   - Online store only when the store has online store orders (Store MER's rule, 2026-12-07): sales channel 'web' (or
     blank); else every channel, and the answer says which.
   - Discount depth = product discounts / product sales at full price (the product price, never with shipping).
   - Marketing = an ad or email click came before the order (Triple Whale's last click; the Lifecycle page's rule).
     An order Triple Whale has no click record for is counted in All only, and the answer says how many had one.

   Bought together reads what Triple Whale's warehouse already grouped (combos, pairs, items, totals); the sample world
   groups its own orders the same way with groupTogether, so the page draws one shape. */

const CHANNEL_ADS = /^(meta|facebook|instagram)|google|youtube|tiktok|pinterest|snapchat|reddit|microsoft|bing|applovin|taboola|outbrain|criteo/;
const CHANNEL_EMAIL = /klaviyo|attentive|postscript|sms|email|notify|mailchimp|omnisend|yotpo/;
/** 'ads' | 'email' | 'none' for a Triple Whale source name (the same lines as lifecycle.js clickOf). */
export function clickOf(raw) {
  const x = String(raw || '').toLowerCase();
  if (CHANNEL_ADS.test(x)) return 'ads';
  if (CHANNEL_EMAIL.test(x)) return 'email';
  return 'none';
}

const DAY = 86400e3;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
export const isDay = d => ISO.test(String(d || '')) && !isNaN(Date.parse(d + 'T12:00:00Z'));
export const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / DAY);
/** The period before a window: as many days, ending the day before it opens. */
export function periodBefore(from, to) {
  const n = daysBetween(from, to) + 1;
  return { from: addDays(from, -n), to: addDays(from, -1) };
}
/** The trend's own window: 12 weeks ending on `to` (the last closed day), whatever range is picked. */
export const TREND_WEEKS = 12;
export const trendWindow = to => ({ from: addDays(to, -TREND_WEEKS * 7 + 1), to });
/** The longest range read at once: a year. */
export const MAX_DAYS = 366;

/** An order id as digits only, so Triple Whale's two tables meet ("gid://shopify/Order/123" and "123"). */
export const orderKey = id => String(id == null ? '' : id).replace(/\D+/g, '');

/* ---------- discount depth ---------- */
export const DEPTHS = [
  { id: 'full', label: 'Full price', short: 'Full price', below: 0.005 },
  { id: 'lt10', label: 'Under 10% off', short: 'Under 10%', below: 0.1 },
  { id: 'd10', label: '10 to 30% off', short: '10 to 30%', below: 0.3 },
  { id: 'd30', label: '30 to 50% off', short: '30 to 50%', below: 0.5 },
  { id: 'd50', label: '50% off or more', short: '50%+', below: Infinity },
];
/** The share of the full product price taken off (0 when nothing was, or the order has no product price). */
export const depthOf = (g, x) => (+g > 0 && +x > 0 ? Math.min(1, +x / +g) : 0);
export const bandOf = depth => DEPTHS.find(b => depth < b.below).id;

/** A code as one key: trimmed, upper case. '' when the order used none ('', 'no discount', 'none'). */
export function codeKey(c) {
  const k = String(c == null ? '' : c).trim().toUpperCase();
  return !k || k === 'NO DISCOUNT' || k === 'NONE' || k === 'NULL' ? '' : k;
}
export const AUTO = '(automatic)';
export const SAMPLE_USES = 2, SAMPLE_DEPTH = 0.5;

const part = () => ({ orders: 0, sales: 0, disc_orders: 0, disc_sales: 0, disc: 0, gross_disc: 0, new_orders: 0,
  depths: Object.fromEntries(DEPTHS.map(b => [b.id, { orders: 0, sales: 0 }])) });
const addTo = (p, o) => {
  p.orders++; p.sales += o.r; if (o.n) p.new_orders++;
  const b = p.depths[o.band]; b.orders++; b.sales += o.r;
  if (o.band !== 'full') { p.disc_orders++; p.disc_sales += o.r; p.disc += o.x; p.gross_disc += o.g; }
};
const round2 = v => Math.round(v * 100) / 100;
const tidy = p => { for (const k of ['sales', 'disc_sales', 'disc', 'gross_disc']) p[k] = round2(p[k]); for (const b of Object.values(p.depths)) b.sales = round2(b.sales); return p; };

/** Every number the Offers page draws, from the orders of one read.
    win { from, to }; trend { from, to } (its own window); clicks { order key: source } or a Map.
    -> { have, scope, window, before, now: { all, mkt }, was: { all, mkt }, click: { known, total }, samples,
         codes: [...], codes_count, trend: { from, to, weeks: [{ from, to, all, mkt }] } } */
export function offersOf(rows, { from, to, trend = trendWindow(to), clicks = {} } = {}) {
  const before = periodBefore(from, to);
  const src = clicks instanceof Map ? k => clicks.get(k) : k => clicks[k];
  const paying = [];
  for (const raw of rows || []) {
    const r = +raw.r;
    if (!(r > 0) || !isDay(String(raw.d || '').slice(0, 10))) continue;
    const g = Math.max(0, +raw.g || 0), x = Math.max(0, +raw.x || 0);
    paying.push({ id: orderKey(raw.id), d: String(raw.d).slice(0, 10), r, g, x, c: codeKey(raw.c), n: +raw.n === 1 || raw.n === true, s: String(raw.s || '').toLowerCase() });
  }
  /* online store only when there are online store orders */
  const isWeb = o => o.s === 'web' || o.s === '';
  const web = paying.some(o => o.s === 'web');
  const scoped = web ? paying.filter(isWeb) : paying;
  /* creator samples: a code used at most twice in the read, with half or more taken off */
  const uses = new Map();
  for (const o of scoped) if (o.c) uses.set(o.c, (uses.get(o.c) || 0) + 1);
  const samples = { orders: 0, sales: 0 };
  const orders = [];
  for (const o of scoped) {
    o.depth = depthOf(o.g, o.x);
    if (o.c && uses.get(o.c) <= SAMPLE_USES && o.depth >= SAMPLE_DEPTH) {
      if (o.d >= from && o.d <= to) { samples.orders++; samples.sales += o.r; }
      continue;
    }
    o.band = bandOf(o.depth);
    const s = src(o.id);
    o.click = s == null ? null : clickOf(s);
    orders.push(o);
  }
  const now = { all: part(), mkt: part() }, was = { all: part(), mkt: part() };
  const click = { known: 0, total: 0 };
  const codes = new Map();
  const weeks = [];
  for (let i = 0; i < TREND_WEEKS; i++) { const wf = addDays(trend.from, i * 7); weeks.push({ from: wf, to: addDays(wf, 6), all: part(), mkt: part() }); }
  for (const o of orders) {
    const mkt = o.click === 'ads' || o.click === 'email';
    if (o.d >= from && o.d <= to) {
      addTo(now.all, o); if (mkt) addTo(now.mkt, o);
      click.total++; if (o.click) click.known++;
      if (o.band !== 'full') {
        const k = o.c || AUTO;
        let c = codes.get(k);
        if (!c) { c = { code: k, auto: !o.c, orders: 0, sales: 0, disc: 0, gross: 0, new_orders: 0, mkt: 0, first: o.d, last: o.d, days: new Map() }; codes.set(k, c); }
        c.orders++; c.sales += o.r; c.disc += o.x; c.gross += o.g; if (o.n) c.new_orders++; if (mkt) c.mkt++;
        if (o.d < c.first) c.first = o.d; if (o.d > c.last) c.last = o.d;
        c.days.set(o.d, (c.days.get(o.d) || 0) + 1);
      }
    } else if (o.d >= before.from && o.d <= before.to) { addTo(was.all, o); if (mkt) addTo(was.mkt, o); }
    if (o.d >= trend.from && o.d <= trend.to) {
      const w = weeks[Math.floor(daysBetween(trend.from, o.d) / 7)];
      if (w) { addTo(w.all, o); if (mkt) addTo(w.mkt, o); }
    }
  }
  const list = [...codes.values()].map(c => {
    /* the busiest day names the offer the code ran with (the calendar's sale that day) */
    let peak = c.first, best = -1;
    for (const [d, n] of c.days) if (n > best || (n === best && d < peak)) { best = n; peak = d; }
    return { code: c.code, auto: c.auto, orders: c.orders, sales: round2(c.sales), disc: round2(c.disc), gross: round2(c.gross), new_orders: c.new_orders, mkt: c.mkt, first: c.first, last: c.last, peak, days: c.days.size };
  }).sort((a, b) => b.sales - a.sales || b.orders - a.orders || a.code.localeCompare(b.code));
  for (const p of [now.all, now.mkt, was.all, was.mkt]) tidy(p);
  for (const w of weeks) { tidy(w.all); tidy(w.mkt); }
  return { have: true, scope: web ? 'web' : 'all', window: { from, to }, before, now, was, click, samples: { orders: samples.orders, sales: round2(samples.sales) },
    codes: list.slice(0, 40), codes_count: list.length, trend: { from: trend.from, to: trend.to, weeks } };
}

/* ---------- Bought together ---------- */
export const MIN_COMBO = 5;
export const MIN_PAIR = 3;
export const GIFT_UNDER = 5;
export const NO_TYPE = 'No type';
/** The answer from what was grouped: totals [{ p: 'now' | 'was', o, s, m, ms }], items [{ id, n, o, s }],
    combos [{ k: 'id|id', o, s }], pairs [{ a, b, o }]. by: 'product' | 'type'.
    -> { have, by, window, before, now, was, items, combos, pairs: { id: [{ id, orders, share }] } } */
export function togetherFrom({ totals = [], items = [], combos = [], pairs = [] } = {}, { from, to, by = 'product' } = {}) {
  const t = p => { const r = totals.find(x => x.p === p) || {}; return { orders: +r.o || 0, sales: round2(+r.s || 0), multi: +r.m || 0, multi_sales: round2(+r.ms || 0) }; };
  const now = t('now'), was = t('was');
  const names = {}, count = {};
  for (const it of items) { const id = String(it.id); names[id] = String(it.n || '').trim() || (by === 'type' ? NO_TYPE : 'Product ' + id); count[id] = +it.o || 0; }
  const name = id => names[id] || (by === 'type' ? String(id || NO_TYPE) : 'Product ' + id);
  const list = combos.filter(c => +c.o >= MIN_COMBO).map(c => {
    const ids = String(c.k).split('|').filter(Boolean);
    return { key: ids.join('|'), ids, names: ids.map(name), items: ids.length, orders: +c.o, sales: round2(+c.s || 0), aov: +c.o ? round2((+c.s || 0) / +c.o) : null, share: now.orders ? +c.o / now.orders : null };
  }).filter(c => c.items >= 2).sort((a, b) => b.orders - a.orders || b.sales - a.sales || a.key.localeCompare(b.key)).slice(0, 50);
  const with_ = {};
  for (const p of pairs) {
    const a = String(p.a), b = String(p.b), o = +p.o || 0;
    if (a === b || o < MIN_PAIR) continue;
    (with_[a] = with_[a] || []).push({ id: b, name: name(b), orders: o, share: count[a] ? o / count[a] : null });
  }
  for (const k of Object.keys(with_)) with_[k] = with_[k].sort((x, y) => y.orders - x.orders || x.name.localeCompare(y.name)).slice(0, 10);
  const itemRows = Object.keys(names).map(id => ({ id, name: names[id], orders: count[id], pairs: (with_[id] || []).length }))
    .sort((a, b) => b.orders - a.orders || a.name.localeCompare(b.name));
  return { have: true, by, window: { from, to }, before: periodBefore(from, to), now, was, items: itemRows, combos: list, pairs: with_ };
}

/** The sample world's grouping, the same as the worker's SQL: paying orders, each product once per order (gift cards
    and items under $5 left out), the sorted set of 2 or more as the combination.
    orders: [{ d, r, items: [{ id, name, type, price }] }] -> the input togetherFrom takes. */
export function groupTogether(orders, { from, to, by = 'product' } = {}) {
  const before = periodBefore(from, to);
  const totals = { now: { p: 'now', o: 0, s: 0, m: 0, ms: 0 }, was: { p: 'was', o: 0, s: 0, m: 0, ms: 0 } };
  const items = new Map(), combos = new Map(), pairs = new Map();
  for (const o of orders || []) {
    if (!(+o.r > 0)) continue;
    const p = o.d >= from && o.d <= to ? 'now' : o.d >= before.from && o.d <= before.to ? 'was' : null;
    if (!p) continue;
    const keys = [...new Set((o.items || []).filter(i => !i.gift && +i.price >= GIFT_UNDER).map(i => (by === 'type' ? (i.type || NO_TYPE) : String(i.id))))].sort();
    const T = totals[p];
    T.o++; T.s += +o.r;
    if (keys.length >= 2) { T.m++; T.ms += +o.r; }
    if (p !== 'now') continue;
    for (const i of o.items || []) {
      const k = by === 'type' ? (i.type || NO_TYPE) : String(i.id);
      if (i.gift || !(+i.price >= GIFT_UNDER)) continue;
      if (!items.has(k)) items.set(k, { id: k, n: by === 'type' ? k : i.name, o: 0, s: 0, seen: null });
    }
    for (const k of keys) { const it = items.get(k); it.o++; it.s += +o.r; }
    if (keys.length < 2) continue;
    const ck = keys.join('|'); const c = combos.get(ck) || { k: ck, o: 0, s: 0 }; c.o++; c.s += +o.r; combos.set(ck, c);
    for (const a of keys) for (const b of keys) if (a !== b) { const pk = a + '\u0000' + b; const q = pairs.get(pk) || { a, b, o: 0 }; q.o++; pairs.set(pk, q); }
  }
  return { totals: [totals.now, totals.was], items: [...items.values()].map(({ seen, ...i }) => i), combos: [...combos.values()].filter(c => c.o >= MIN_COMBO),
    pairs: [...pairs.values()].filter(p => p.o >= MIN_PAIR) };
}
