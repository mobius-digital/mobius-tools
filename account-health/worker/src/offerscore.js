/* Store > Offers and Store > Bought together (Hiro game plan step 6, 2026-12-10): the lines both pages count by.

   Pure, with no imports. Two copies hold the same text, so the worker and the sample world give one answer:
     account-health/worker/src/offerscore.js     (the worker: GET /api/store/offers and /api/store/together)
     profit/v6/pages/store/offers/core.js        (the sample world, ?sample=1)
   account-health/worker/test-offers.mjs and profit/v6/tests/store-offers.mjs check the two are the same file.

   Offers reads one row per order from Triple Whale's orders table:
     { id, d (day), g (product sales at full price), x (product discounts), c (discount code), n (new customer: 1 or
       'true'), s (sales channel) }
   and the last click before each order from tw_orders (clicks: { order id: source }).
   Rules:
   - Sales = product sales after discounts (g - x): no shipping, no tax, refunds not taken off. The same line the worker's
     Amazon read uses. AOV is that over orders.
   - Paying orders only (true AOV, Cole 2026-11-22): an order whose product sales after discounts are $0 or less is
     out. Free orders (100% off, creator samples) are counted and said, never in the numbers.
   - Online store only when the store has online store orders (Store MER's rule, 2026-12-07): sales channel 'web' (or
     blank); else every channel, and the answer says which.
   - Discount depth = product discounts / product sales at full price, rounded to the nearest half point first, so
     cents never move an order across a line ($3.49 off $34.95 is a 10% code). Bands: Full price = nothing off;
     Under 10% = more than 0 and under 10%; 10 to 30% = 10% up to under 30%; 30 to 50% = 30% up to under 50%;
     50% or more.
   - Marketing = an ad or email click came before the order (Triple Whale's last click; the Lifecycle page's rule).
     An order Triple Whale has no click record for is counted in All only, and the answer says how many had one.
   - Codes used once in the 12 weeks read are one row, Single use codes (one-off codes, gift codes, staff codes).

   Bought together reads one row per order (as above) and one row per product line (id, product id, name, type, price,
   gift card); ordersWithItems joins them and groupTogether groups them, for the worker and the sample world alike.
   Bought together rules (live check 2026-12-10):
   - Online store and Amazon when the store has online store orders (2026-12-11, Hiro follow-up): Amazon lists a product
     under its ASIN, not the store's product id, so each Amazon line is first matched to a store product (linkAmazon):
     the same SKU on an online store line, else the same name, else the one store product whose name sits near the
     start of the Amazon title (in its first 3 words, not after "for" or "with", 6+ letters, the longest, only when no
     other product of that length fits). A SKU or name two store products share links to neither. A line that matches
     nothing stays its own product, id 'amz:' + ASIN, name + ' (Amazon)', type 'Amazon, no type' when Amazon gives
     none. Amazon lines skip the under $5 test (Amazon may send no price) and are linked before the add-on name test
     (Amazon titles carry words like "warranty"); an unlinked line still takes the add-on name test. An Amazon order
     with no product left is not counted at all (`u`, said on the page). Other channels (TikTok Shop, draft orders, in
     person) stay out. No online store orders at all: every channel, as before.
   - Add-on lines are not products: shipping or package protection, Route, insurance, free returns, warranties, and
     free or gift lines (ADDON_NAME, ADDON_TYPE, isAddon). A Carver 02 + protection order is a one-product order. */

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
/** Every day one Offers read covers: the range, the period before it and the trend's 12 weeks. */
export function readSpan(from, to, trend = trendWindow(to)) {
  const b = periodBefore(from, to);
  return { from: b.from < trend.from ? b.from : trend.from, to: to > trend.to ? to : trend.to };
}

/** An order id as digits only, so Triple Whale's two tables meet ("gid://shopify/Order/123" and "123"). */
export const orderKey = id => String(id == null ? '' : id).replace(/\D+/g, '');
/** A yes from the warehouse, whatever its type: 1, true, '1', 'true'. */
export const yes = v => v === true || v === 1 || /^(1|true)$/i.test(String(v == null ? '' : v).trim());
const num = v => { const n = +v; return isFinite(n) ? n : 0; };
const round2 = v => Math.round(v * 100) / 100;

/* ---------- discount depth ---------- */
export const DEPTHS = [
  { id: 'full', label: 'Full price', short: 'Full price' },
  { id: 'lt10', label: 'Under 10% off', short: 'Under 10%' },
  { id: 'd10', label: '10 to 30% off', short: '10 to 30%' },
  { id: 'd30', label: '30 to 50% off', short: '30 to 50%' },
  { id: 'd50', label: '50% off or more', short: '50%+' },
];
/** The share of the full product price taken off, to the nearest half point (0 when nothing was). */
export const depthOf = (g, x) => (+g > 0 && +x > 0 ? Math.round(Math.min(1, +x / +g) * 200) / 200 : 0);
/** The band for a rounded depth: nothing off, under 10, 10 up to 30, 30 up to 50, 50 and up. */
export const bandOf = d => (!(d > 0) ? 'full' : d < 0.1 ? 'lt10' : d < 0.3 ? 'd10' : d < 0.5 ? 'd30' : 'd50');

/** A code as one key: trimmed, upper case. '' when the order used none ('', 'no discount', 'none'). */
export function codeKey(c) {
  const k = String(c == null ? '' : c).trim().toUpperCase();
  return !k || k === 'NO DISCOUNT' || k === 'NONE' || k === 'NULL' ? '' : k;
}
export const AUTO = '(automatic)';
export const SINGLE = '(single use)';

const part = () => ({ orders: 0, sales: 0, disc_orders: 0, disc_sales: 0, disc: 0, gross_disc: 0, new_orders: 0,
  depths: Object.fromEntries(DEPTHS.map(b => [b.id, { orders: 0, sales: 0 }])) });
const addTo = (p, o) => {
  p.orders++; p.sales += o.r; if (o.n) p.new_orders++;
  const b = p.depths[o.band]; b.orders++; b.sales += o.r;
  if (o.band !== 'full') { p.disc_orders++; p.disc_sales += o.r; p.disc += o.x; p.gross_disc += o.g; }
};
const tidy = p => { for (const k of ['sales', 'disc_sales', 'disc', 'gross_disc']) p[k] = round2(p[k]); for (const b of Object.values(p.depths)) b.sales = round2(b.sales); return p; };

/** One clean order from a warehouse row, or null when it is not a paying order. -> { id, d, g, x, r, c, n, s } */
export function orderOf(raw) {
  const d = String(raw && raw.d || '').slice(0, 10);
  if (!isDay(d)) return null;
  const g = Math.max(0, num(raw.g)), x = Math.max(0, Math.min(num(raw.x), g));
  return { id: orderKey(raw.id), d, g, x, r: round2(g - x), c: codeKey(raw.c), n: yes(raw.n), s: String(raw.s || '').toLowerCase().trim() };
}

/** Every number the Offers page draws, from the orders of one read.
    from, to: the range; trend { from, to } (its own window); clicks { order key: source } or a Map;
    read { from, to }: the days the read covered (codes are judged across all of them).
    -> { have, scope, window, before, read, now: { all, mkt }, was: { all, mkt }, click: { known, total }, samples,
         codes: [...], codes_count, trend: { from, to, weeks: [{ from, to, all, mkt }] } } */
export function offersOf(rows, { from, to, trend = trendWindow(to), clicks = {}, read = readSpan(from, to, trend) } = {}) {
  const before = periodBefore(from, to);
  const src = clicks instanceof Map ? k => clicks.get(k) : k => clicks[k];
  const all = [];
  const seenIds = new Set();
  for (const raw of rows || []) {
    const o = orderOf(raw);
    if (!o) continue;
    if (o.id) { if (seenIds.has(o.id)) continue; seenIds.add(o.id); }
    all.push(o);
  }
  /* online store only when there are online store orders */
  const web = all.some(o => o.s === 'web');
  const scoped = web ? all.filter(o => o.s === 'web' || o.s === '') : all;
  const samples = { orders: 0 };
  const orders = [];
  for (const o of scoped) {
    if (!(o.r > 0.005)) { if (o.g > 0 && o.d >= from && o.d <= to) samples.orders++; continue; }
    o.depth = depthOf(o.g, o.x);
    o.band = bandOf(o.depth);
    const s = src(o.id);
    o.click = s == null ? null : clickOf(s);
    orders.push(o);
  }
  /* each code across the whole read: its first and last day, the days it was used, its uses in the 12 weeks */
  const seen = new Map();
  for (const o of orders) {
    if (o.band === 'full' || !o.c) continue;
    let q = seen.get(o.c);
    if (!q) { q = { first: o.d, last: o.d, days: new Set(), uses: 0, all: 0 }; seen.set(o.c, q); }
    if (o.d < q.first) q.first = o.d; if (o.d > q.last) q.last = o.d;
    q.days.add(o.d); q.all++;
    if (o.d >= trend.from && o.d <= trend.to) q.uses++;
  }
  const single = c => { const q = seen.get(c); return !!q && (q.uses ? q.uses : q.all) <= 1; };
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
        const k = !o.c ? AUTO : single(o.c) ? SINGLE : o.c;
        let c = codes.get(k);
        if (!c) { c = { code: k, auto: !o.c, single: k === SINGLE, orders: 0, sales: 0, disc: 0, gross: 0, new_orders: 0, mkt: 0, first: o.d, last: o.d, codes: new Set() }; codes.set(k, c); }
        c.orders++; c.sales += o.r; c.disc += o.x; c.gross += o.g; if (o.n) c.new_orders++; if (mkt) c.mkt++;
        if (o.d < c.first) c.first = o.d; if (o.d > c.last) c.last = o.d;
        if (o.c) c.codes.add(o.c);
      }
    } else if (o.d >= before.from && o.d <= before.to) { addTo(was.all, o); if (mkt) addTo(was.mkt, o); }
    if (o.d >= trend.from && o.d <= trend.to) {
      const w = weeks[Math.floor(daysBetween(trend.from, o.d) / 7)];
      if (w) { addTo(w.all, o); if (mkt) addTo(w.mkt, o); }
    }
  }
  const list = [...codes.values()].map(c => {
    const q = !c.auto && !c.single ? seen.get(c.code) : null;
    return { code: c.code, auto: c.auto, single: c.single, count: c.single ? c.codes.size : null, orders: c.orders, sales: round2(c.sales), disc: round2(c.disc), gross: round2(c.gross),
      new_orders: c.new_orders, mkt: c.mkt, first: c.first, last: c.last, seen: q ? { first: q.first, last: q.last, days: q.days.size } : null };
  }).sort((a, b) => b.sales - a.sales || b.orders - a.orders || a.code.localeCompare(b.code));
  for (const p of [now.all, now.mkt, was.all, was.mkt]) tidy(p);
  for (const w of weeks) { tidy(w.all); tidy(w.mkt); }
  return { have: true, scope: web ? 'web' : 'all', window: { from, to }, before, read, now, was, click, samples,
    codes: list.slice(0, 40), codes_count: list.length, trend: { from: trend.from, to: trend.to, weeks } };
}

/* ---------- Bought together ---------- */
export const MIN_COMBO = 5;
export const MIN_PAIR = 3;
export const GIFT_UNDER = 5;
export const NO_TYPE = 'No type';
/** Add-on lines, by name and by product type: left out of Bought together like gift cards (one list, tested). */
export const ADDON_NAME = /package protection|shipping protection|order protection|delivery protection|route protection|^route$|insurance|free returns?|return protection|warranty|\(gift\)|^free\b|free gift|gift with purchase|\bgwp\b/i;
export const ADDON_TYPE = /^(insurance|protection|shipping( protection)?|package protection|warranty|warranties|route|free gift|gift with purchase|gwp)$/i;
export const ADDON_WORDS = 'shipping or package protection, Route, insurance, free returns, warranties, and free or gift lines (a name with "(Gift)" or starting with "Free")';
/** True for a line that is an add-on, not a product: gift card, under $5, or an add-on by name or type. */
export function isAddon(i) {
  if (!i || i.gift || (!i.amazon && !(+i.price >= GIFT_UNDER))) return true;
  return ADDON_NAME.test(String(i.name || '').trim()) || ADDON_TYPE.test(String(i.type || '').trim());
}
/* joins the products of a combination in its key: a character no product id or type ever holds */
export const SEP = '\u0001';

/** Orders with their products, from the two warehouse reads. orders: [{ id, d, g, x }];
    lines: [{ id (order), k (product id), n (name), t (type), pr (price), gc (gift card) }].
    -> [{ id, d, r, items: [{ id, name, type, price, gift }] }], paying orders only (any channel). */
export function ordersWithItems(orders, lines) {
  const byId = new Map();
  for (const l of lines || []) {
    const id = orderKey(l.id);
    if (!id) continue;
    (byId.get(id) || byId.set(id, []).get(id)).push({ id: String(l.k == null ? '' : l.k).trim(), name: String(l.n || '').trim(), type: String(l.t || '').trim(), price: num(l.pr), gift: yes(l.gc),
      sku: String(l.sku == null ? '' : l.sku).trim() });
  }
  const out = [], ids = new Set();
  for (const raw of orders || []) {
    const o = orderOf(raw);
    if (!o || !(o.r > 0.005) || (o.id && ids.has(o.id))) continue;
    if (o.id) ids.add(o.id);
    out.push({ id: o.id, d: o.d, r: o.r, s: o.s, items: byId.get(o.id) || [] });
  }
  return out;
}

/** The products of one order as keys: each product (or type) once, add-ons (gift cards, items under $5, protection,
    insurance, free and gift lines: isAddon) and lines with no product id left out, sorted. */
export function keysOf(items, by = 'product') {
  const ks = new Set();
  for (const i of items || []) {
    if (isAddon(i)) continue;
    if (by === 'type') ks.add(i.type || NO_TYPE);
    else if (i.id) ks.add(String(i.id));
  }
  return [...ks].sort();
}

const chanOf = o => String(o && o.s || '').toLowerCase().trim();
const isWeb = o => { const c = chanOf(o); return c === 'web' || c === ''; };
export const isAmazon = o => /amazon/.test(chanOf(o));
/* a name made comparable: lower case, letters and digits only, single spaces */
export const nameKey = v => String(v || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const MIN_INSIDE = 6, INSIDE_WORDS = 3;
export const AMAZON_NO_TYPE = 'Amazon, no type';

/** Matches Amazon lines to store products (the rules in the header). Store products come from the online store lines
    of the same read. orders: [{ s, items }] -> { orders (Amazon items re-keyed, every other order untouched),
    amazon: { lines, linked, by_sku, by_name (same name), by_title (name in the title) } }, counted across the whole
    read (both periods). Gift cards and add-ons by name that did not link are left as they are. */
export function linkAmazon(orders) {
  const bySku = new Map(), byName = new Map(), names = [];
  for (const o of orders || []) {
    if (!isWeb(o)) continue;
    for (const i of o.items || []) {
      if (!i || !i.id || isAddon(i)) continue;
      const p = { id: String(i.id), name: i.name, type: i.type };
      const sk = String(i.sku || '').toLowerCase().trim();
      if (sk) { const had = bySku.get(sk); if (had === undefined) bySku.set(sk, p); else if (had && had.id !== p.id) bySku.set(sk, null); }
      const nk = nameKey(i.name);
      if (nk) { const had = byName.get(nk); if (had === undefined) { byName.set(nk, p); names.push(nk); } else if (had && had.id !== p.id) byName.set(nk, null); }
    }
  }
  /* the longest store name near the start of an Amazon title (its first INSIDE_WORDS words, never right after "for"
     or "with": "Replacement Buckle for Links Lizard Belt" is not a Links Lizard); two products of that length = none */
  const inside = t => {
    const words = t.split(' ');
    const at = nk => {
      const w = nk.split(' ');
      for (let k = 0; k < INSIDE_WORDS && k + w.length <= words.length; k++) {
        if (k && /^(for|with|fits|compatible)$/.test(words[k - 1])) continue;
        if (w.every((x, j) => words[k + j] === x)) return true;
      }
      return false;
    };
    let best = null, len = 0, tie = false;
    for (const nk of names) {
      const p = byName.get(nk);
      if (!p || nk.length < MIN_INSIDE || !at(nk)) continue;
      if (nk.length > len) { best = p; len = nk.length; tie = false; }
      else if (nk.length === len && p.id !== best.id) tie = true;
    }
    return tie ? null : best;
  };
  const amazon = { lines: 0, linked: 0, by_sku: 0, by_name: 0, by_title: 0 };
  const out = (orders || []).map(o => {
    if (!isAmazon(o)) return o;
    const items = (o.items || []).map(i => {
      if (!i || i.gift || !(i.id || i.name)) return i;
      const sk = String(i.sku || '').toLowerCase().trim(), nk = nameKey(i.name);
      let p = sk ? bySku.get(sk) : null, how = p ? 'by_sku' : null;
      if (!p && nk) { p = byName.get(nk); if (p) how = 'by_name'; else { p = inside(nk); if (p) how = 'by_title'; } }
      if (!p && isAddon({ ...i, amazon: true })) return i;
      amazon.lines++;
      if (p) { amazon.linked++; amazon[how]++; return { ...i, id: p.id, name: p.name, type: p.type || i.type, amazon: true }; }
      return { ...i, id: 'amz:' + String(i.id || nk), name: (i.name || String(i.id)) + ' (Amazon)', type: i.type || AMAZON_NO_TYPE, amazon: true };
    });
    return { ...o, items };
  });
  return { orders: out, amazon };
}

/** Groups paying orders for Bought together: totals for the range and the period before, orders per product,
    exact combinations (5 or more orders) and pairs (3 or more).
    Online store and Amazon orders when any order is marked 'web' (Amazon lines matched by linkAmazon); else every
    channel, and scope says which: 'web', 'web_amazon' (Amazon orders in the range or the period before) or 'all'.
    Totals carry a (Amazon orders counted) and u (Amazon orders left out: no product could be read); own = the Amazon
    products with no match that are in the range. An Amazon order with no product is never counted.
    orders: [{ d, r, s, items: [{ id, name, type, price, gift, sku }] }] -> the input togetherFrom takes. */
export function groupTogether(orders, { from, to, by = 'product' } = {}) {
  const before = periodBefore(from, to);
  const totals = { now: { p: 'now', o: 0, s: 0, m: 0, ms: 0, a: 0, u: 0 }, was: { p: 'was', o: 0, s: 0, m: 0, ms: 0, a: 0, u: 0 } };
  const own = new Set();
  const items = new Map(), combos = new Map(), pairs = new Map();
  const web = (orders || []).some(o => chanOf(o) === 'web');
  const L = web ? linkAmazon(orders) : { orders: orders || [], amazon: null };
  for (const o of L.orders) {
    if (!(+o.r > 0)) continue;
    if (web && !isWeb(o) && !isAmazon(o)) continue;
    const p = o.d >= from && o.d <= to ? 'now' : o.d >= before.from && o.d <= before.to ? 'was' : null;
    if (!p) continue;
    const keys = keysOf(o.items, by);
    const T = totals[p];
    const amz = web && isAmazon(o);
    if (amz && !keysOf(o.items, 'product').length) { T.u++; continue; }
    T.o++; T.s += +o.r;
    if (amz) { T.a++; if (p === 'now') for (const i of o.items || []) if (i && String(i.id).startsWith('amz:') && !isAddon(i)) own.add(String(i.id)); }
    if (keys.length >= 2) { T.m++; T.ms += +o.r; }
    if (p !== 'now') continue;
    for (const i of o.items || []) {
      const k = by === 'type' ? (i.type || NO_TYPE) : String(i.id || '');
      if (!k || !keys.includes(k) || items.has(k)) continue;
      items.set(k, { id: k, n: by === 'type' ? k : i.name, o: 0, s: 0 });
    }
    for (const k of keys) { const it = items.get(k); if (it) { it.o++; it.s += +o.r; } }
    if (keys.length < 2) continue;
    const ck = keys.join(SEP); const c = combos.get(ck) || { k: ck, o: 0, s: 0 }; c.o++; c.s += +o.r; combos.set(ck, c);
    for (const a of keys) for (const b of keys) if (a !== b) { const pk = a + SEP + SEP + b; const q = pairs.get(pk) || { a, b, o: 0 }; q.o++; pairs.set(pk, q); }
  }
  const amzSeen = totals.now.a || totals.was.a || totals.now.u || totals.was.u;
  return { scope: !web ? 'all' : amzSeen ? 'web_amazon' : 'web', totals: [totals.now, totals.was], items: [...items.values()], combos: [...combos.values()].filter(c => c.o >= MIN_COMBO),
    pairs: [...pairs.values()].filter(p => p.o >= MIN_PAIR), amazon: L.amazon ? { ...L.amazon, products: own.size } : null };
}

/** The answer from what was grouped: totals [{ p: 'now' | 'was', o, s, m, ms }], items [{ id, n, o, s }],
    combos [{ k: ids joined by SEP, o, s }], pairs [{ a, b, o }]. by: 'product' | 'type'.
    amazon: what linkAmazon matched (null when Amazon was not read).
    -> { have, by, scope, window, before, now, was, items, combos, pairs: { id: [{ id, name, orders, share }] }, amazon } */
export function togetherFrom({ scope = 'all', totals = [], items = [], combos = [], pairs = [], amazon = null } = {}, { from, to, by = 'product' } = {}) {
  const t = p => { const r = totals.find(x => x.p === p) || {}; return { orders: +r.o || 0, sales: round2(+r.s || 0), multi: +r.m || 0, multi_sales: round2(+r.ms || 0), amazon: +r.a || 0, amazon_unread: +r.u || 0 }; };
  const now = t('now'), was = t('was');
  const names = {}, count = {};
  for (const it of items) { const id = String(it.id); names[id] = String(it.n || '').trim() || (by === 'type' ? NO_TYPE : 'Product ' + id); count[id] = +it.o || 0; }
  const name = id => names[id] || (by === 'type' ? String(id || NO_TYPE) : 'Product ' + id);
  const list = combos.filter(c => +c.o >= MIN_COMBO).map(c => {
    /* shown most bought product first, so the names read the same whatever the ids are */
    const ids = String(c.k).split(SEP).filter(Boolean).sort((a, b) => (count[b] || 0) - (count[a] || 0) || name(a).localeCompare(name(b)));
    return { key: String(c.k), ids, names: ids.map(name), items: ids.length, orders: +c.o, sales: round2(+c.s || 0), aov: +c.o ? round2((+c.s || 0) / +c.o) : null, share: now.orders ? +c.o / now.orders : null };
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
  const sc = scope === 'web' || scope === 'web_amazon' ? scope : 'all';
  const amz = amazon && sc !== 'all' ? { lines: +amazon.lines || 0, linked: +amazon.linked || 0, by_sku: +amazon.by_sku || 0, by_name: +amazon.by_name || 0, by_title: +amazon.by_title || 0, products: +amazon.products || 0 } : null;
  return { have: true, by, scope: sc, window: { from, to }, before: periodBefore(from, to), now, was, items: itemRows, combos: list, pairs: with_, amazon: amz };
}
