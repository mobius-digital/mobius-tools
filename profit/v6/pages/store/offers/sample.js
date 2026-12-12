/* Store > Offers and Bought together: the sample world (?sample=1). About 200 days of made up Northlake Golf orders,
   each with its products, its code and the last click before it, run through the same lines the worker uses
   (core.js, a copy of account-health/worker/src/offerscore.js). The sales on the sample calendar (Early Black Friday
   20% off, Black Friday buy one get one) sit on the same days here, so the codes pick up their offer names. Seeded,
   so a reload draws the same orders. Northlake also sells on Amazon (Bought together matches those items by SKU or
   name; Offers counts the online store only). Summit Sticks is a smaller store that rarely discounts; Copper Kettle Pets has no
   Triple Whale (a note, never a zero). */

import { offersOf, togetherFrom, groupTogether, trendWindow, addDays } from './core.js';

const NL = 'brand_northlake_golf', CK = 'brand_copper_kettle_pets', SS = 'brand_summit_sticks';
const DAY = 86400e3;
const iso = ms => new Date(ms).toISOString().slice(0, 10);
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pickW = (r, list) => { const s = list.reduce((t, x) => t + x[1], 0); let v = r() * s; for (const x of list) { v -= x[1]; if (v <= 0) return x[0]; } return list[list.length - 1][0]; };

/* [id, name, type, price] */
const SHOPS = {
  [NL]: { seed: 11, perDay: 140, products: [['p_nl_w56', 'Tour Wedge 56', 'Wedges', 129], ['p_nl_w60', 'Tour Wedge 60', 'Wedges', 139], ['p_nl_w52', 'Classic Wedge 52', 'Wedges', 99],
    ['p_nl_putt', 'Milled Putter', 'Putters', 249], ['p_nl_glove', 'Range Glove', 'Gloves', 24], ['p_nl_towel', 'Cart Towel', 'Accessories', 19],
    ['p_nl_mark', 'Ball Marker Set', 'Accessories', 15], ['p_nl_cover', 'Club Cover', 'Accessories', 29], ['p_nl_hat', 'Rope Hat', 'Apparel', 34]],
    /* what goes in a cart first, and what is added alongside it */
    first: [['p_nl_w56', 28], ['p_nl_w60', 14], ['p_nl_w52', 9], ['p_nl_putt', 10], ['p_nl_glove', 12], ['p_nl_hat', 11], ['p_nl_towel', 8], ['p_nl_cover', 4], ['p_nl_mark', 4]],
    next: { p_nl_w56: [['p_nl_glove', 30], ['p_nl_w60', 26], ['p_nl_cover', 14], ['p_nl_towel', 10]], p_nl_w60: [['p_nl_w56', 30], ['p_nl_glove', 16], ['p_nl_cover', 10]],
      p_nl_w52: [['p_nl_w56', 22], ['p_nl_glove', 12]], p_nl_putt: [['p_nl_cover', 30], ['p_nl_mark', 18], ['p_nl_glove', 8]], p_nl_glove: [['p_nl_towel', 22], ['p_nl_mark', 16], ['p_nl_hat', 10]],
      p_nl_hat: [['p_nl_towel', 18], ['p_nl_glove', 12]], p_nl_towel: [['p_nl_mark', 20], ['p_nl_glove', 10]], p_nl_cover: [['p_nl_mark', 12]], p_nl_mark: [['p_nl_towel', 12]] },
    multi: 0.34, deals: true },
  [SS]: { seed: 29, perDay: 40, products: [['p_ss_pair', 'Carbon Trek Poles', 'Poles', 149], ['p_ss_ultra', 'Ultralight Pole', 'Poles', 89], ['p_ss_tips', 'Rubber Tip Set', 'Parts', 14],
    ['p_ss_strap', 'Wrist Strap Pair', 'Parts', 12], ['p_ss_bag', 'Pole Bag', 'Bags', 39]],
    first: [['p_ss_pair', 40], ['p_ss_ultra', 26], ['p_ss_bag', 10], ['p_ss_tips', 14], ['p_ss_strap', 10]],
    next: { p_ss_pair: [['p_ss_tips', 30], ['p_ss_bag', 18]], p_ss_ultra: [['p_ss_tips', 20], ['p_ss_strap', 14]], p_ss_bag: [['p_ss_tips', 10]], p_ss_tips: [['p_ss_strap', 10]], p_ss_strap: [['p_ss_tips', 8]] },
    multi: 0.22, deals: false },
};
const FIRST_SRC = [['meta', 38], ['google', 16], ['tiktok', 5], ['klaviyo', 9], ['organic_and_social', 18], ['direct', 14]];
const DEAL_SRC = [['klaviyo', 34], ['attentive', 8], ['meta', 26], ['google', 10], ['direct', 14], ['organic_and_social', 8]];

/** The seeded orders of a sample brand, `span` days ending yesterday. -> { orders, clicks } */
const MEMO = new Map();
export function sampleOrders(act, end = iso(Date.now() - DAY), span = 200) {
  const key = act + end + span;
  if (MEMO.has(key)) return MEMO.get(key);
  const S = SHOPS[act];
  if (!S) return null;
  const r = rng(S.seed);
  const P = Object.fromEntries(S.products.map(p => [p[0], { id: p[0], name: p[1], type: p[2], price: p[3] }]));
  /* the sample calendar's sales (plan/sample.js), dated from today */
  const today = addDays(end, 1), d = n => addDays(today, n);
  const sales = S.deals ? [
    { from: d(-30), to: d(-14), code: 'EARLY20', depth: 0.2, lift: 1.5, take: 0.55 },
    { from: d(-5), to: d(-1), code: 'BOGOWEDGE', depth: null, lift: 2.6, take: 0.7 },
    { from: d(-130), to: d(-121), code: 'SUMMER15', depth: 0.15, lift: 1.3, take: 0.45 },
  ] : [{ from: d(-60), to: d(-54), code: 'TRAIL10', depth: 0.1, lift: 1.2, take: 0.3 }];
  const creators = S.deals ? ['JAKE15', 'MAYA15', 'TEEBOX15'] : [];
  const orders = [], clicks = {};
  let n = 0, sampleNo = 0;
  for (let i = span - 1; i >= 0; i--) {
    const day = addDays(end, -i);
    const dow = new Date(day + 'T12:00:00Z').getUTCDay();
    const sale = sales.find(s => day >= s.from && day <= s.to);
    const count = Math.round(S.perDay * (dow === 0 || dow === 6 ? 1.18 : 1) * (sale ? sale.lift : 1) * (0.8 + r() * 0.4));
    for (let k = 0; k < count; k++) {
      const first = pickW(r, S.first);
      const items = [P[first]];
      if (r() < S.multi || (sale && sale.code === 'BOGOWEDGE' && P[first].type === 'Wedges' && r() < 0.6)) {
        const nx = S.next[first] ? pickW(r, S.next[first]) : null;
        if (nx && !items.some(x => x.id === nx)) items.push(P[nx]);
        if (r() < 0.25 && S.next[nx]) { const t = pickW(r, S.next[nx]); if (!items.some(x => x.id === t)) items.push(P[t]); }
      }
      const isNew = r() < 0.64;
      const g = items.reduce((t, x) => t + x.price, 0);
      let code = '', x = 0, deal = false;
      if (sale && r() < sale.take) {
        code = sale.code; deal = true;
        if (sale.depth == null) { const w = items.filter(it => it.type === 'Wedges').sort((a, b) => a.price - b.price); x = w.length >= 2 ? w[0].price : Math.round(g * 0.3); }
        else x = Math.round(g * sale.depth * 100) / 100;
      } else if (isNew && r() < 0.16) { code = 'WELCOME10'; x = Math.round(g * 0.1 * 100) / 100; deal = true; }
      else if (creators.length && r() < 0.035) { code = creators[Math.floor(r() * creators.length)]; x = Math.round(g * 0.15 * 100) / 100; deal = true; }
      else if (S.deals && g >= 150 && r() < 0.5) { x = 19; deal = true; }                 /* the free towel over $150, no code */
      else if (S.deals && r() < 0.004) { code = 'THANKS-' + (1000 + n); x = Math.round(g * 0.15 * 100) / 100; deal = true; }   /* a one-off code from customer service */
      else if (S.deals && r() < 0.012) { code = 'STAFF50'; x = Math.round(g * 0.5 * 100) / 100; deal = true; }
      const ship = g - x >= 75 ? 0 : 8;
      const id = String(9000000 + (n++));
      orders.push({ id, d: day, n: isNew ? 1 : 0, r: Math.round((g - x) * 100) / 100, ship, g, x, c: code, s: r() < 0.04 ? 'shopify_draft_order' : 'web',
        items: items.map(it => ({ id: it.id, name: it.name, type: it.type, price: it.price, sku: 'NL-' + it.id.slice(5).toUpperCase() })) });
      /* about a third of the golf orders add returns and package protection: an add-on, never a product in Bought together */
      if (S.deals && n % 3 === 0) orders[orders.length - 1].items.push({ id: 'p_nl_protect', name: 'Free Returns + Package Protection', type: '', price: 6.95 });
      /* Triple Whale has a click record for most orders, not all */
      if (r() < 0.95) clicks[id] = pickW(r, deal ? DEAL_SRC : FIRST_SRC);
    }
    /* a creator sample now and then: a one-off code, all of it taken off */
    if (S.deals && r() < 0.3) {
      const it = P[pickW(r, S.first)];
      orders.push({ id: String(9000000 + (n++)), d: day, n: 1, r: 0, g: it.price, x: it.price, c: 'SAMPLE-' + (++sampleNo), s: 'web', items: [{ ...it }] });
    }
  }
  /* Amazon (golf only, its own seed so the store orders above never move): Amazon's own ids and titles. The wedge
     carries the store's SKU, the glove only its name, the alignment sticks are sold on Amazon alone (no match). */
  if (S.deals) {
    const ra = rng(S.seed + 1000);
    const AMZ = [[{ id: 'B0NLW56', name: 'Northlake Golf Tour Wedge 56 Degree, Milled Face', type: '', price: 129, sku: 'NL-W56' }, 40],
      [{ id: 'B0NLGLV', name: 'Range Glove', type: '', price: 24, sku: 'AMZ-GLV-01' }, 30],
      [{ id: 'B0NLSTK', name: 'Northlake Golf Alignment Sticks, 2 Pack', type: '', price: 22, sku: 'AMZ-STK-02' }, 30]];
    const amzNext = { B0NLW56: AMZ[1][0], B0NLGLV: AMZ[2][0], B0NLSTK: AMZ[1][0] };
    for (let i = span - 1; i >= 0; i--) {
      const day = addDays(end, -i);
      const k = Math.round(5 * (0.6 + ra() * 0.8));
      for (let j = 0; j < k; j++) {
        const first = pickW(ra, AMZ);
        const items = [first];
        if (ra() < 0.3) items.push(amzNext[first.id]);
        const g = items.reduce((t, x) => t + x.price, 0);
        orders.push({ id: String(9000000 + (n++)), d: day, n: ra() < 0.7 ? 1 : 0, r: g, g, x: 0, c: '', s: 'amazon', items: items.map(it => ({ ...it })) });
      }
    }
  }
  const out = { orders, clicks };
  MEMO.set(key, out);
  return out;
}

const noTw = () => ({ have: false, reason: 'no_tw', note: 'This brand has no Triple Whale shop connected, so its orders cannot be read here yet.' });

/** /api/store/offers for a sample brand. */
export function sampleOffers(act, from, to) {
  const o = sampleOrders(act);
  if (!o) return noTw();
  const end = iso(Date.now() - DAY);
  return { ...offersOf(o.orders, { from, to: to > end ? end : to, trend: trendWindow(end), clicks: o.clicks }), partial: null, cut: false, asOf: new Date(Date.now() - 12 * 60e3).toISOString() };
}

/** /api/store/together for a sample brand. */
export function sampleTogether(act, from, to, by = 'product') {
  const o = sampleOrders(act);
  if (!o) return noTw();
  const end = iso(Date.now() - DAY), t = to > end ? end : to;
  return { ...togetherFrom(groupTogether(o.orders, { from, to: t, by }), { from, to: t, by }), partial: null, cut: false, asOf: new Date(Date.now() - 12 * 60e3).toISOString() };
}
export { NL, CK, SS };
