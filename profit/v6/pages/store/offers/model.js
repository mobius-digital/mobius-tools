/* Store > Offers and Store > Bought together: the words and rows each page draws, from /api/store/offers and
   /api/store/together (core.js counted everything; here only shares, changes and words). Pure: runs in node for
   tests/store-offers.mjs.

   Plain words for clients and the team alike (everyone has these pages). A missing part says why and what happens
   next, never a made up 0. Rates move in points, never a percent of a percent. */

import { money, count, pct } from '../../customers/life/model.js';
import { DEPTHS, AUTO, SINGLE, MIN_COMBO, MIN_PAIR, TREND_WEEKS, GIFT_UNDER, ADDON_WORDS } from './core.js';

export { money, count, pct, DEPTHS, AUTO, MIN_COMBO, MIN_PAIR, TREND_WEEKS };
const ok = v => v != null && v !== '' && isFinite(+v);
const div = (a, b) => (ok(a) && ok(b) && +b > 0 ? +a / +b : null);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const md = d => (d && /^\d{4}-\d{2}-\d{2}/.test(d) ? MON[+d.slice(5, 7) - 1] + ' ' + +d.slice(8, 10) : '');
export const spanText = (a, b) => (!a || !b ? '' : a === b ? md(a) : md(a) + ' to ' + md(b));
/** "Up 3 pts" / "Down 1 pt" / "Flat" for a share now against a share before; null when either is missing. */
export function ptsWords(now, before) {
  if (!ok(now) || !ok(before)) return null;
  const d = Math.round(+now * 100) - Math.round(+before * 100);
  return d === 0 ? 'Flat' : (d > 0 ? 'Up ' : 'Down ') + Math.abs(d) + (Math.abs(d) === 1 ? ' pt' : ' pts');
}
/** The gap between two shares in points, signed: "+4 pts", "-2 pts", "Same". */
export function ptsGap(a, b) {
  if (!ok(a) || !ok(b)) return null;
  const d = Math.round(+a * 100) - Math.round(+b * 100);
  return d === 0 ? 'Same' : (d > 0 ? '+' : '-') + Math.abs(d) + (Math.abs(d) === 1 ? ' pt' : ' pts');
}

/* ---------- is there anything to show ---------- */
const WHY = {
  no_tw: 'Once Triple Whale is connected for this brand, its orders show here the next time the page opens.',
  no_key: 'The team is setting up the Triple Whale connection. Nothing to do on your side.',
  tw_error: 'Triple Whale did not answer just now. Try again in a few minutes.',
  failed: 'Something went wrong reading the orders. Try again in a few minutes.',
  bad_range: 'Pick a range at the top.',
};
/** -> { state: 'ok' | 'empty' | <reason>, title, note, A } */
/** The period before, or null when Triple Whale left days out of it: a short period is never compared against, so
    every change pill reads "Nothing to compare" instead of a jump that is only missing days. */
export const wasOf = A => (A && A.partial && A.partial.before ? null : A ? A.was : null);
/** The blue note for a read with missing days, saying when the changes are left blank. */
export function partialNote(A) {
  if (!A || !A.partial || !A.partial.note) return null;
  return A.partial.note + (A.partial.before ? ' The period before is missing days too, so the changes against it are left blank.' : '');
}
export function stateOf(A, what = 'offers') {
  if (!A) return { state: 'failed', title: 'Could not read the orders', note: WHY.failed };
  if (A.have === false) {
    const r = A.reason || 'failed';
    const title = r === 'no_tw' || r === 'no_key' ? 'No order details yet' : 'Could not read the orders';
    return { state: r, title, note: [A.note, WHY[r]].filter(Boolean).join(' ') };
  }
  const n = what === 'offers' ? A.now && A.now.all && A.now.all.orders : A.now && A.now.orders;
  if (!n) return { state: 'empty', title: 'No paying orders in these dates', note: 'There were no paying orders in ' + spanText(A.window.from, A.window.to) + '. Pick a longer range at the top.', A };
  return { state: 'ok', A };
}

/* ---------- Offers ---------- */
export const MKT = 'After an ad or email click';
export const MKT_SHORT = 'Ad or email click';
export const allLabel = A => (A && A.scope === 'all' ? 'All sales' : 'All store sales');
export const shareOf = p => (p ? div(p.disc_sales, p.sales) : null);
export const avgOf = p => (p ? div(p.disc, p.gross_disc) : null);
/** Is the ad or email side readable? Triple Whale must hold a click record for most orders. */
export function clickState(A) {
  const c = A.click || {};
  if (!c.total) return { ok: false, rate: null, note: null };
  const rate = c.known / c.total;
  if (!c.known) return { ok: false, rate, note: 'Triple Whale has no click records for these dates yet, so sales after an ad or email click cannot be split out. They fill in overnight.' };
  if (rate < 0.8) return { ok: true, rate, note: `Triple Whale has a click record for ${pct(rate)} of these orders, so the ad or email side counts only those. All store sales counts every order.` };
  return { ok: true, rate, note: null };
}

/** The four tiles: share discounted (all, and after a click), the average discount, the sales that had one. */
export function offerFigs(A) {
  const c = clickState(A);
  const N = A.now, W = wasOf(A) || {};
  return [
    { id: 'share', label: 'Share of sales discounted', now: shareOf(N.all), before: shareOf(W.all), fmt: 'pct', neutral: true },
    { id: 'share_mkt', label: 'Discounted, after a click', now: c.ok ? shareOf(N.mkt) : null, before: c.ok ? shareOf(W.mkt) : null, fmt: 'pct', neutral: true },
    { id: 'avg', label: 'Average discount', now: avgOf(N.all), before: avgOf(W.all), fmt: 'pct', neutral: true },
    { id: 'disc_sales', label: 'Discounted sales', now: N.all.disc_sales, before: W.all ? W.all.disc_sales : null, fmt: 'money', neutral: true },
  ];
}

/** The card's answer: "61% of store sales had a discount, up 26 pts on the period before. After an ad or email click
    it was 64%, 3 pts more than all store sales. The average discount was 22% off the full price." */
export function offerSentence(A) {
  const W = wasOf(A);
  const a = shareOf(A.now.all), b = W ? shareOf(W.all) : null, m = shareOf(A.now.mkt), avg = avgOf(A.now.all);
  const all = allLabel(A).toLowerCase();
  if (!ok(a)) return 'No paying orders in these dates.';
  if (!A.now.all.disc_orders) return `No order in these dates had a discount: every ${A.scope === 'all' ? 'sale' : 'store sale'} was at full price.`;
  const w = ptsWords(a, b);
  let s = `${pct(a)} of ${all} had a discount` + (w && w !== 'Flat' ? `, ${w.toLowerCase()} on the period before.` : w === 'Flat' ? ', the same as the period before.' : '.');
  if (clickState(A).ok && ok(m)) {
    const g = Math.round(m * 100) - Math.round(a * 100);
    s += ` After an ad or email click it was ${pct(m)}, ` + (g === 0 ? `the same as ${all}.` : `${Math.abs(g)} ${Math.abs(g) === 1 ? 'pt' : 'pts'} ${g > 0 ? 'more' : 'less'} than ${all}.`);
  }
  if (ok(avg)) s += ` The average discount was ${pct(avg)} off the full price.`;
  return s;
}

/** One row per depth band: sales and share after a click and for all, the gap in points, AOV each. */
export function depthRows(A) {
  const c = clickState(A).ok;
  const N = A.now;
  return DEPTHS.map(b => {
    const al = N.all.depths[b.id], mk = N.mkt.depths[b.id];
    const sa = div(al.sales, N.all.sales), sm = c ? div(mk.sales, N.mkt.sales) : null;
    return { key: b.id, id: b.id, name: b.label, label: b.label, short: b.short,
      mkt: c ? mk.sales : null, mktShare: sm, mktOrders: c ? mk.orders : null, all: al.sales, allShare: sa, allOrders: al.orders,
      gap: c && ok(sm) && ok(sa) ? sm - sa : null, aovMkt: c ? div(mk.sales, mk.orders) : null, aovAll: div(al.sales, al.orders) };
  });
}
/** The depth card's answer: where most discounted sales sit, and how the click side differs. */
export function depthSentence(A, rows = depthRows(A)) {
  const disc = rows.filter(r => r.id !== 'full' && r.all > 0).sort((x, y) => y.all - x.all);
  if (!disc.length) return 'Every sale in these dates was at full price.';
  const top = disc[0];
  let s = `Most discounted sales came at ${top.label.toLowerCase()}: ${pct(top.allShare)} of ${allLabel(A).toLowerCase()}.`;
  const big = rows.filter(r => r.gap != null && r.id !== 'full').sort((x, y) => Math.abs(y.gap) - Math.abs(x.gap))[0];
  const g = big ? Math.round(big.mktShare * 100) - Math.round(big.allShare * 100) : 0;
  if (Math.abs(g) >= 2) s += ` After an ad or email click, ${big.label.toLowerCase()} was ${Math.abs(g)} pts ${g > 0 ? 'more' : 'less'} of sales.`;
  return s;
}

/** The trend: one point per week (12 weeks, its own window), the share with a discount and the average discount,
    all and after a click. A week with no orders is left as a gap (null), never a 0. */
export function trendRows(A) {
  const c = clickState(A).ok;
  return (A.trend && A.trend.weeks || []).map(w => ({ from: w.from, to: w.to, label: md(w.from), span: spanText(w.from, w.to),
    share: w.all.orders ? shareOf(w.all) : null, shareMkt: c && w.mkt.orders ? shareOf(w.mkt) : null,
    avg: avgOf(w.all), avgMkt: c ? avgOf(w.mkt) : null, orders: w.all.orders }));
}
export const trendText = A => (A && A.trend ? 'Last ' + TREND_WEEKS + ' weeks, ' + spanText(A.trend.from, A.trend.to) : 'Last ' + TREND_WEEKS + ' weeks');

/** The calendar's sale or drop a code ran with, if any: { name, offer }. Judged across every day read (the range,
    the period before and the 12 weeks): a code matches when it was never used outside the sale (a day of slack each
    side, for time zones) and was used on at least half of the sale's days that were read, so a welcome code or a
    creator code never takes the sale's name. code.seen: { first, last, days }; read: { from, to }. */
const DAYMS = 86400e3;
const dayN = d => Math.round(Date.parse(d + 'T12:00:00Z') / DAYMS);
export function offerFor(code, items = [], read = null) {
  const q = code && code.seen;
  if (!q || !q.first || !q.last) return null;
  const f = dayN(q.first), l = dayN(q.last);
  const hits = (items || []).filter(e => {
    if (!e || !e.start || !e.end || !(e.kind === 'sale' || e.kind === 'drop' || e.offer)) return false;
    const s = dayN(e.start), t = dayN(e.end);
    if (f < s - 1 || l > t + 1) return false;
    const a = read && read.from ? Math.max(s, dayN(read.from)) : s, b = read && read.to ? Math.min(t, dayN(read.to)) : t;
    const span = Math.max(1, b - a + 1);
    return (q.days || 1) >= Math.ceil(span / 2);
  });
  if (!hits.length) return null;
  /* the shortest one that covers it is the most specific */
  const len = e => dayN(e.end) - dayN(e.start);
  const e = hits.sort((x, y) => len(x) - len(y) || String(y.start).localeCompare(String(x.start)))[0];
  return { name: String(e.name || '').trim(), offer: e.offer ? String(e.offer).trim() : null };
}
/** One row per code (and automatic discounts) in these dates, the calendar's offer name beside it when it knows one. */
export function codeRows(A, items = []) {
  const total = A.now.all.sales;
  return (A.codes || []).map(c => {
    const o = c.auto || c.single ? null : offerFor(c, items, A.read);
    const name = c.auto ? 'Automatic discount' : c.single ? 'Single use codes' : c.code;
    const sub = c.auto ? 'No code, taken off at checkout' : c.single ? count(c.count) + (c.count === 1 ? ' code' : ' codes') + ' used once each' : o && o.name ? o.name + (o.offer ? ': ' + o.offer : '') : 'Used ' + spanText(c.first, c.last);
    return { key: c.code, code: c.code, auto: c.auto, single: !!c.single, name, sub, offer: o, orders: c.orders, sales: c.sales,
      share: div(c.sales, total), avg: div(c.disc, c.gross), newShare: div(c.new_orders, c.orders), mktShare: clickState(A).ok ? div(c.mkt, c.orders) : null,
      dates: spanText(c.first, c.last) };
  });
}
export function codeSentence(A, rows = codeRows(A)) {
  if (!rows.length) return 'No codes or automatic discounts were used in these dates.';
  const top = rows[0];
  const more = A.codes_count > rows.length ? ` ${count(A.codes_count)} codes in all; the ${count(rows.length)} with the most sales are here.` : '';
  return `${top.auto ? 'Automatic discounts' : top.single ? 'Single use codes' : top.name}${top.offer && top.offer.name ? ' (' + top.offer.name + ')' : ''} brought the most: ${money(top.sales)} from ${count(top.orders)} ${top.orders === 1 ? 'order' : 'orders'}, ${pct(top.share)} of ${allLabel(A).toLowerCase()}.` + more;
}

export function howOffers(A) {
  const lines = [
    'Orders come from Triple Whale’s order table: each order’s product sales at full price, its product discounts and its discount code.',
    'Sales here are product sales after discounts: no shipping, no tax, and refunds are not taken off, so they can sit a little apart from Store sales. AOV is those sales over orders.',
    (A && A.scope === 'all' ? 'Every sales channel is counted: Triple Whale has no orders marked as online store for this brand, so the online store could not be split out.' : 'Online store orders only (Triple Whale’s channel "web"), the same sales as Store MER. Amazon, TikTok Shop and in-person orders are left out. If a store’s orders are not marked "web", every channel is counted and this line says so.'),
    'Paying orders only: canceled orders and orders with nothing paid for products are left out. Free orders, 100% off (creator samples, replacements), are never in the numbers' + (A && A.samples && A.samples.orders ? ` (${count(A.samples.orders)} in these dates).` : '.'),
    'A discount is any product discount: a code, or an automatic discount with no code. Automatic discounts are one row, whatever offer they came from. A sale price set on the product itself is not a discount here, because the store sells it at that price.',
    'Discount depth: the product discounts divided by the product sales at full price, rounded to the nearest half point, so shipping, tax and cents never change it. $3.49 off $34.95 counts as 10%. Average discount: all product discounts divided by the full price of the discounted orders.',
    'Sales with a discount: the sales of orders that had any discount, as a share of all sales.',
    'After an ad or email click: Triple Whale’s last click before the order was an ad (Meta, Google, TikTok and the like) or an email or SMS (Klaviyo, Attentive and the like). Direct, organic and the Shop app count only in all store sales. Click records go back about 400 days.',
    'The period before is as many days, ending the day before these dates' + (A && A.before ? ' (' + spanText(A.before.from, A.before.to) + ').' : '.') + ' When Triple Whale leaves days out of it, the changes are left blank rather than compared against a short period.',
    'Over time keeps its own window, the last ' + TREND_WEEKS + ' full weeks, whatever dates are picked at the top. A week with no orders is left as a gap.',
    'Offer names come from the brand’s calendar: a code takes a sale’s name when it was used only during that sale, on at least half its days, across every day read. Codes used once in the ' + TREND_WEEKS + ' weeks are one row, Single use codes.',
    'These pages are new in December 2026. If a number looks off against Triple Whale, tell your Mobius team.',
  ];
  if (A && A.cut) lines.push('Ranges longer than a year read the last year of them.');
  return lines;
}

/* ---------- Bought together ---------- */
/** The line over the tiles when Amazon orders are in: how many, and how many Amazon products could not be matched. */
export function amazonNote(A) {
  if (!A || A.scope !== 'web_amazon' || !A.now) return null;
  const n = A.now.amazon || 0, w = A.was ? A.was.amazon || 0 : 0, u = A.now.amazon_unread || 0;
  let t = n ? `Online store and Amazon orders: ${count(n)} of ${count(A.now.orders)} ${A.now.orders === 1 ? 'order' : 'orders'} came from Amazon.`
    : 'Online store and Amazon orders: none came from Amazon in these dates.';
  if (!n !== !w) t += ` The period before had ${w ? count(w) : 'no'} Amazon ${w === 1 ? 'order' : 'orders'}, so the change partly reflects that.`;
  if (u) t += ` ${count(u)} Amazon ${u === 1 ? 'order was' : 'orders were'} left out: no product could be read from ${u === 1 ? 'it' : 'them'}.`;
  const p = A.amazon ? A.amazon.products : 0;
  if (p && A.by !== 'type') t += ` ${count(p)} Amazon ${p === 1 ? 'product' : 'products'} could not be matched to a store product, so ${p === 1 ? 'it shows' : 'they show'} with "(Amazon)" after the name.`;
  if (p && A.by === 'type') t += ` Amazon products with no match and no type show as "Amazon, no type".`;
  return t;
}
export const BY = [{ id: 'product', label: 'Product' }, { id: 'type', label: 'Product type' }];
export const byOf = v => (v === 'type' ? 'type' : 'product');
const multiShare = p => div(p.multi, p.orders);
const singleAov = p => div(p.sales - p.multi_sales, p.orders - p.multi);
export function togetherFigs(A) {
  const N = A.now, W = wasOf(A), t = A.by === 'type';
  return [
    { id: 'multi', label: t ? 'Orders with 2+ product types' : 'Orders with 2+ products', now: multiShare(N), before: W ? multiShare(W) : null, fmt: 'pct', neutral: true },
    { id: 'aov_multi', label: t ? 'AOV with 2+ product types' : 'AOV with 2+ products', now: div(N.multi_sales, N.multi), before: W ? div(W.multi_sales, W.multi) : null, fmt: 'money' },
    { id: 'aov_one', label: t ? 'AOV with one product type' : 'AOV with one product', now: singleAov(N), before: W ? singleAov(W) : null, fmt: 'money' },
  ];
}
export function togetherSentence(A) {
  const s = multiShare(A.now), a = div(A.now.multi_sales, A.now.multi), b = singleAov(A.now);
  const what = A.by === 'type' ? 'product types' : 'products', one = A.by === 'type' ? 'one product type' : 'one product';
  if (!A.now.multi) return `No order in these dates had two different ${what}.`;
  let t = `${pct(s)} of orders had two or more different ${what}`;
  if (ok(a) && ok(b) && b > 0) t += `, and those orders averaged ${money(a)} against ${money(b)} for ${one}`;
  t += '.';
  const top = A.combos[0];
  if (top) t += ` The most common ${top.items > 2 ? 'combination' : 'pair'} is ${top.items > 2 ? top.names.slice(0, -1).join(', ') + ' and ' + top.names[top.names.length - 1] : top.names.join(' and ')}: ${count(top.orders)} orders.`;
  return t;
}
/** The combination rows: names joined with +, items, orders, sales, AOV and the share of all orders. */
export function comboRows(A) {
  return (A.combos || []).map(c => ({ key: c.key, name: c.names.join(' + '), names: c.names, ids: c.ids, items: c.items, orders: c.orders, sales: c.sales, aov: c.aov, share: c.share }));
}
/** The products a person can pick for "added alongside", most orders first, only those with a pair to show. */
export const pickable = A => (A.items || []).filter(i => i.pairs > 0);
export function pairsFor(A, id) {
  const list = pickable(A);
  const pick = list.find(i => i.id === id) ? id : list[0] ? list[0].id : null;
  const item = list.find(i => i.id === pick) || null;
  return { pick, item, rows: pick ? (A.pairs[pick] || []).map(p => ({ key: p.id, id: p.id, name: p.name, orders: p.orders, share: p.share })) : [] };
}
export function pairSentence(P, by = 'product') {
  if (!P.item) return 'No ' + (by === 'type' ? 'product type' : 'product') + ' was bought with another often enough to show yet.';
  const top = P.rows[0];
  if (!top) return `Nothing was added to ${P.item.name} often enough to show yet.`;
  return `Of ${count(P.item.orders)} orders with ${P.item.name}, ${pct(top.share)} also had ${top.name}.`;
}
export function howTogether(A) {
  return [
    'Orders come from Triple Whale’s order table, with every product in each order (what was bought, not the cart).',
    'Paying orders only: canceled orders and orders with nothing paid for products (free orders, gift card only orders) are left out.',
    (A && A.scope === 'all' ? 'Every sales channel is counted: Triple Whale has no orders marked as online store for this brand, so the online store could not be split out.' : 'Online store orders (Triple Whale’s channel "web") and Amazon orders. TikTok Shop, draft and in-person orders are left out. If a store’s orders are not marked "web", every channel is counted and this line says so.'),
    A && A.scope === 'all' ? '' : 'Amazon lists a product under its own number (the ASIN), so each Amazon item is matched to the store product first: the same SKU, else the same name, else the one store product whose name opens the Amazon title (in its first three words, never after "for" or "with"). A SKU or name two store products share links to neither. An Amazon item that matches nothing keeps its own row, with "(Amazon)" after its name.',
    'Sales and AOV are product sales after discounts: no shipping, no tax, refunds not taken off.',
    'Each product counts once per order, however many were bought and in however many variants. Gift cards, items under $' + GIFT_UNDER + ' and lines with no product are left out.',
    'Add-ons are not products here: ' + ADDON_WORDS + '. An order of one product plus protection is a one-product order.',
    'A combination is the exact set of different products in one order, most bought product first. It shows once ' + MIN_COMBO + ' or more orders had it.',
    'Added alongside: of the orders with the product picked, the share that also had each other product, whatever else was in the order. A pair shows once ' + MIN_PAIR + ' or more orders had it.',
    'By product type groups products by the type set in the store; a product with no type is "No type".',
    'The period before is as many days, ending the day before these dates' + (A && A.before ? ' (' + spanText(A.before.from, A.before.to) + ').' : '.') + ' When Triple Whale leaves days out of it, the changes are left blank rather than compared against a short period.',
    'These pages are new in December 2026. If a number looks off against Triple Whale, tell your Mobius team.',
  ].filter(Boolean).concat(A && A.cut ? ['Ranges longer than a year read the last year of them.'] : []);
}
