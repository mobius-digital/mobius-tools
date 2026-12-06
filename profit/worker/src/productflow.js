/* What first-time buyers of each product buy in their SECOND order, by product and by product category, with the days
   between the two orders (v7 Customers "What they buy next", 2026-12-02; Triple Whale's Product Journey from a chosen
   first product). Additive beside journey.products.first[].then: those stay as they were.

   Pure: the caller hands in the customers (orders oldest first, each order's product ids) and lookups. Gifts and
   add-ons (isGift: listed in productGifts:<brand>, or under $5 such as a protection line) are left out on both sides,
   the way Triple Whale's "minimum product price" filter does. A customer whose first order holds only gifts is skipped;
   one whose second order holds only gifts counts as came back with nothing next. Orders of $0 or less (replacements,
   creator samples, free gifts) are dropped before anything is counted, so a sample is never someone's "first order".

   THE SECOND ORDER COUNTS ONLY WHAT IS NEW IN IT (2026-12-06). Order products are Triple Whale add-to-cart events, and a
   journey keeps the carts of the visits before it, so the 2nd order's list carried the 1st order's products: on Lucky
   every first product's top "next" was itself, for 97 to 100% of the people who came back (Carver 02: 45 of 45). The
   page read "Carver 02 buyers most often buy Carver 02 again". Now the 2nd order's keys minus the 1st order's keys are
   what they bought next, so buying the very same product again cannot be read from carts at all (it needs Shopify order
   lines). `same` stays in the answer, always false, so older pages keep working. A returner whose 2nd order holds only
   carried-over products counts as came back with nothing new.

   The engine copy is engine/worker/src/store/productflow.js (same lines; the old worker answers /api/customers for brands it holds);
   profit/worker/test-productflow.mjs checks both copies give the same answer. */

const median = a => {
  if (!a.length) return null;
  const s = a.slice().sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const days = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400e3);

/** A store's product type as a category name: trimmed, an all caps type ("HAT") read as a word ("Hat"). */
export function categoryName(raw) {
  const s = String(raw == null ? '' : raw).trim();
  if (!s) return null;
  return s === s.toUpperCase() && /[A-Z]/.test(s) ? s[0] + s.slice(1).toLowerCase() : s;
}
export const NO_CATEGORY = 'No category';

/* one side (products or categories): key(order) -> the set of keys in that order */
function tally(people, keysOf, topFirst, topNext) {
  const first = new Map();
  for (const c of people) {
    const a = keysOf(c.orders[0]);
    if (!a.size) continue;
    const back = c.orders.length > 1;
    const b = back ? new Set([...keysOf(c.orders[1])].filter(k => !a.has(k))) : new Set();
    const gap = back ? days(c.orders[0].date, c.orders[1].date) : null;
    for (const f of a) {
      let r = first.get(f);
      if (!r) { r = { key: f, customers: 0, came_back: 0, gaps: [], next: new Map() }; first.set(f, r); }
      r.customers++;
      if (!back) continue;
      r.came_back++; r.gaps.push(gap);
      for (const p of b) {
        let x = r.next.get(p);
        if (!x) { x = { key: p, customers: 0, gaps: [] }; r.next.set(p, x); }
        x.customers++; x.gaps.push(gap);
      }
    }
  }
  const byN = (x, y) => y.customers - x.customers || String(x.key).localeCompare(String(y.key));
  return [...first.values()].sort(byN).slice(0, topFirst).map(r => ({
    key: r.key, customers: r.customers, came_back: r.came_back, median_days: median(r.gaps),
    next: [...r.next.values()].sort(byN).slice(0, topNext).map(x => ({ key: x.key, customers: x.customers, median_days: median(x.gaps), same: x.key === r.key })),
  }));
}

/** The customers with their paying orders only (total over $0), oldest first; a customer with none is left out. */
export const paidPeople = people => people.map(c => ({ ...c, orders: (c.orders || []).filter(o => +o.total > 0) })).filter(c => c.orders.length);

/** Every product id in the first two paying orders of these customers (the ids to look up prices and types for). */
export function flowIds(people) {
  const ids = new Set();
  for (const c of paidPeople(people)) for (const o of c.orders.slice(0, 2)) for (const p of o.products || []) ids.add(String(p));
  return [...ids];
}

/**
 * productFlow(people, { isGift(id), typeOf(id) }) -> { min_price, products: [...], categories: [...] }
 *   products[]: { id, category, customers, came_back, median_days, next: [{ id, category, customers, median_days, same }] }
 *   categories[]: { name, customers, came_back, median_days, next: [{ name, customers, median_days, same }] }  ([] when no
 *   product has a type)
 * Names are added by the caller (nameIds), so a single product title read covers them.
 */
export function productFlow(everyone, { isGift = () => false, typeOf = () => null, topFirst = 8, topNext = 5, minPrice = 5 } = {}) {
  const people = paidPeople(everyone);
  const real = o => new Set((o.products || []).map(String).filter(id => !isGift(id)));
  const typed = new Set();
  const cat = id => { const t = categoryName(typeOf(id)); if (t) typed.add(t); return t || NO_CATEGORY; };
  const products = tally(people, real, topFirst, topNext).map(r => ({
    id: r.key, category: categoryName(typeOf(r.key)), customers: r.customers, came_back: r.came_back, median_days: r.median_days,
    next: r.next.map(x => ({ id: x.key, category: categoryName(typeOf(x.key)), customers: x.customers, median_days: x.median_days, same: x.same })),
  }));
  const cats = tally(people, o => new Set([...real(o)].map(cat)), topFirst, topNext).map(r => ({
    name: r.key, customers: r.customers, came_back: r.came_back, median_days: r.median_days,
    next: r.next.map(x => ({ name: x.key, customers: x.customers, median_days: x.median_days, same: x.same })),
  }));
  return { min_price: minPrice, products, categories: typed.size ? cats : [] };
}

/* The brand's own categories (2026-12-06, Cole: Brand settings > Categories): Shopify collections picked as categories
   and custom ones (a name and its products), kept in settings productCategories:<brand> with each category's product ids
   already read from the store. A product in two takes the first in the list (custom categories come first). When the
   brand has none, the flow keeps the store's product type. */
/** -> null (the brand set none: use the product type) or (id) -> category name | null. */
export function categoryLookup(set) {
  const list = set && Array.isArray(set.categories) ? set.categories.filter(c => c && String(c.name || '').trim() && Array.isArray(c.products)) : [];
  if (!list.length) return null;
  const by = new Map();
  for (const c of list) for (const id of c.products) if (!by.has(String(id))) by.set(String(id), String(c.name).trim());
  return id => by.get(String(id)) || null;
}

/** The ids productFlow named (to read their titles in one go). */
export const flowNameIds = flow => [...new Set((flow.products || []).flatMap(p => [p.id, ...p.next.map(x => x.id)]))];

/* Not sold now (2026-12-02, Cole: never offer a product the store no longer sells). A product is retired only on an
   explicit answer: the store's own status says archived or draft, or 'deleted' (the Admin API was asked and returned
   nothing for the id), it has no title at all, or its name says so ("LGW01 Gold wedge, Carver 01, retired", a name
   typed by hand in productNames). No status means SOLD, always: a failed page, the listing cap, no app token or an
   Admin error never hides a product that is on sale (review 2026-12-02). */
export const RETIRED_NAME = /\b(retired|discontinued|archived)\b/i;
export function isRetired(id, name, statuses) {
  if (!name || RETIRED_NAME.test(name)) return true;
  const st = statuses ? statuses[String(id)] : undefined;
  return !!st && String(st).toLowerCase() !== 'active';
}
/* retired: true rides on a row only when it is retired (additive: every other row keeps its exact shape) */
export const retiredMark = (id, name, statuses) => (isRetired(id, name, statuses) ? { retired: true } : {});

/** Adds name to every product row from a { id: title } map; an id with no title reads as retired. statuses (optional,
 *  { id: status }) marks the products the store no longer sells with retired: true. */
export function nameFlow(flow, titles, statuses = null) {
  const title = id => (titles && titles[id]) || '';
  const name = id => title(id) || `Retired product (${id})`;
  const mark = id => retiredMark(id, title(id), statuses);
  return { ...flow, products: (flow.products || []).map(p => ({ ...p, name: name(p.id), ...mark(p.id), next: p.next.map(x => ({ ...x, name: name(x.id), ...mark(x.id) })) })) };
}
