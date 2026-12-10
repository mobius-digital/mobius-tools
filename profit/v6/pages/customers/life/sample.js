/* The sample world's journey.lifecycle (?sample=1): about 4,800 made up Northlake Golf customers over 500 days, each
   with paying orders, carts and the last click before each order, run through the same lines the workers use (core.js,
   a copy of profit/worker/src/lifecycle.js). So every Lifecycle, Retention, Product paths and Groups view agrees with
   itself and moves with the picked range. Seeded, so a reload draws the same people. Summit Sticks reads Northlake's
   shapes with its own seed; Copper Kettle Pets has no Triple Whale (no journey at all). */

import { lifecycleOf, nameLifecycle } from './core.js';

const DAY = 86400e3;
const iso = ms => new Date(ms).toISOString().slice(0, 10);
const addDays = (d, n) => iso(Date.parse(d + 'T12:00:00Z') + n * DAY);
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pickW = (r, list) => { const s = list.reduce((t, x) => t + x[1], 0); let v = r() * s; for (const x of list) { v -= x[1]; if (v <= 0) return x[0]; } return list[list.length - 1][0]; };

/* products: [id, name, price, how often a first cart holds it] (the names pages/customers/sample.js uses) */
export const LIFE_PRODUCTS = [['p_nl_w56', 'Tour Wedge 56', 129, 30], ['p_nl_w60', 'Tour Wedge 60', 139, 19], ['p_nl_glove', 'Range Glove', 24, 16],
  ['p_nl_towel', 'Cart Towel', 19, 11], ['p_nl_w52', 'Classic Wedge 52', 99, 10], ['p_nl_mark', 'Ball Marker Set', 15, 8], ['p_nl_cover', 'Club Cover', 29, 6]];
const PRICE = Object.fromEntries(LIFE_PRODUCTS.map(p => [p[0], p[2]]));
export const LIFE_TITLES = Object.fromEntries(LIFE_PRODUCTS.map(p => [p[0], p[1]]));
/* what a customer adds next, by what they hold: [next id, weight] */
const NEXT = {
  p_nl_w56: [['p_nl_glove', 34], ['p_nl_w60', 22], ['p_nl_towel', 14], ['p_nl_cover', 12], ['p_nl_mark', 8]],
  p_nl_w60: [['p_nl_w56', 26], ['p_nl_glove', 24], ['p_nl_cover', 14], ['p_nl_towel', 12]],
  p_nl_glove: [['p_nl_w56', 30], ['p_nl_towel', 20], ['p_nl_mark', 14], ['p_nl_w60', 12]],
  p_nl_towel: [['p_nl_glove', 26], ['p_nl_mark', 16], ['p_nl_w56', 14]],
  p_nl_w52: [['p_nl_w56', 30], ['p_nl_glove', 18], ['p_nl_w60', 12]],
  p_nl_mark: [['p_nl_towel', 20], ['p_nl_glove', 16], ['p_nl_w56', 10]],
  p_nl_cover: [['p_nl_w56', 16], ['p_nl_glove', 12], ['p_nl_towel', 10]],
};
const FIRST_SRC = [['meta', 40], ['google', 17], ['tiktok', 5], ['klaviyo', 7], ['organic_and_social', 18], ['direct', 13]];
const BACK_SRC = [['klaviyo', 33], ['attentive', 6], ['meta', 18], ['google', 11], ['direct', 20], ['organic_and_social', 12]];

/** Seeded made up customers ending on `end`: [{ orders: [{ date, total, products, source }] }] */
export function samplePeople(seed = 7, end = iso(Date.now() - DAY), span = 500) {
  const r = rng(seed), people = [];
  const start = addDays(end, -span + 1);
  for (let d = 0; d < span; d++) {
    const date = addDays(start, d), m = +date.slice(5, 7), dd = +date.slice(8, 10);
    /* a busy November (Black Friday), a warm spring, a slow winter */
    const season = m === 11 && dd >= 20 ? 3.1 : m === 11 ? 1.5 : m === 12 && dd <= 20 ? 1.6 : m >= 4 && m <= 7 ? 1.2 : m <= 2 ? 0.7 : 1;
    const n = Math.round((7 + r() * 4) * season * (0.85 + d / span * 0.3));
    for (let k = 0; k < n; k++) {
      const first = pickW(r, LIFE_PRODUCTS.map(p => [p[0], p[3]]));
      const cart = [first];
      if (r() < 0.24) { const extra = pickW(r, NEXT[first]); if (!cart.includes(extra)) cart.push(extra); }
      const total = o => Math.round(o.reduce((t, id) => t + PRICE[id], 0) * (0.85 + r() * 0.2) * 100) / 100;
      const orders = [{ date, total: r() < 0.012 ? 0 : total(cart), products: cart.slice(), source: pickW(r, FIRST_SRC) }];
      /* come back: about 30% ever; a wedge buyer a bit more; an email click a little sooner */
      let held = cart.slice(), at = d, p = first.startsWith('p_nl_w') ? 0.33 : 0.27;
      for (let i = 1; i < 6 && r() < p; i++) {
        const src = pickW(r, BACK_SRC), mail = /klaviyo|attentive/.test(src);
        const gap = r() < 0.06 ? 0 : Math.max(1, Math.round(-Math.log(1 - r()) * (mail ? 58 : 82) * (i > 1 ? 0.75 : 1)));
        at += gap;
        if (at >= span) break;
        const base = held[Math.floor(r() * held.length)];
        const nx = pickW(r, NEXT[base] || NEXT.p_nl_glove);
        /* carts carry what was in the cart before (the worker reads only what is new) */
        const products = r() < 0.5 ? [...held, nx] : [nx];
        if (!held.includes(nx)) held.push(nx);
        orders.push({ date: addDays(start, at), total: total([nx]), products: [...new Set(products)], source: src });
        p = i === 1 ? 0.42 : 0.5;
      }
      people.push({ orders });
    }
  }
  return people;
}

const PEOPLE = new Map();
const LIFE = new Map();
/** The lifecycle answer for a sample brand and range (Northlake and Summit; Copper Kettle has no journey). */
export function sampleLifecycle(act, from, to, end = iso(Date.now() - DAY)) {
  const seed = act === 'brand_summit_sticks' ? 23 : 7;
  const pk = seed + '|' + end;
  if (!PEOPLE.has(pk)) PEOPLE.set(pk, samplePeople(seed, end));
  const key = pk + '|' + from + '|' + to;
  if (!LIFE.has(key)) {
    const people = PEOPLE.get(pk);
    const histFrom = people[0].orders[0].date;
    const L = lifecycleOf(people, { from, to, histTo: end, reliableFrom: addDays(histFrom, 60) });
    LIFE.set(key, nameLifecycle(L, LIFE_TITLES, id => id === 'p_nl_w52'));
  }
  return LIFE.get(key);
}
