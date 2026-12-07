/* Brand settings > Categories, the pure half (no DOM, runs in node: tests/categories-v7.mjs). The page is categories7.js.
   The worker is account-health categories.js (GET and PUT /api/product-categories); its rules are kept here in words:
   custom categories come first, then the picked collections in the store's order, and a product in two takes the first.
     draftOf(set)                  what the page edits: { collections: [id], custom: [{ name, products }] }
     bodyOf(act, draft, store)     the PUT body; collections kept in the store's order
     same(a, b)                    nothing to save
     preview(draft, store)         what Customers will group by: [{ name, from, products: n }], as the worker resolves it
     problems(draft)               the words a save would be refused with, or [] (the worker checks the same)
     answerOf(set, store)          the card's answer line */

export const LIMITS = { categories: 40, name: 60, products: 500 };
const clean = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

export function draftOf(set) {
  return {
    collections: ((set && set.collections) || []).map(c => String(c.id)),
    custom: ((set && set.custom) || []).map(c => ({ name: String(c.name || ''), products: (c.products || []).map(String) })),
  };
}

/** The collections picked, in the order the store lists them (the order a product's category is chosen). */
export function orderedPicks(draft, store) {
  const want = new Set(draft.collections.map(String));
  const list = (store && store.collections) || [];
  const known = list.filter(c => want.has(String(c.id))).map(c => String(c.id));
  /* a picked collection the store no longer lists stays (the worker names it missing) */
  return [...known, ...draft.collections.map(String).filter(id => !known.includes(id))];
}

export function bodyOf(act, draft, store) {
  return { act, collections: orderedPicks(draft, store), custom: draft.custom.map(c => ({ name: clean(c.name), products: [...new Set(c.products.map(String))] })) };
}

export function same(a, b) {
  const k = d => JSON.stringify({ c: [...d.collections].map(String).sort(), u: d.custom.map(c => [clean(c.name), [...c.products].map(String).sort()]) });
  return k(a) === k(b);
}

export function problems(draft) {
  const out = [];
  const seen = new Set();
  draft.custom.forEach(c => {
    const n = clean(c.name);
    if (!n) out.push('Every custom category needs a name.');
    else if (seen.has(n.toLowerCase())) out.push('Two categories are called "' + n + '".');
    else seen.add(n.toLowerCase());
    if (n && !c.products.length) out.push('"' + n + '" has no products. Pick at least one, or take the category out.');
    if (n.length > LIMITS.name) out.push('"' + n.slice(0, 20) + '..." is longer than ' + LIMITS.name + ' letters.');
    if (c.products.length > LIMITS.products) out.push('"' + n + '" has more than ' + LIMITS.products + ' products.');
  });
  if (draft.collections.length + draft.custom.length > LIMITS.categories) out.push('At most ' + LIMITS.categories + ' categories.');
  return [...new Set(out)];
}

/** What Customers will group by once saved: custom first, then the collections in the store's order. products is the
    count the store gave for a collection (null when not known yet). */
export function preview(draft, store) {
  const info = new Map(((store && store.collections) || []).map(c => [String(c.id), c]));
  const taken = new Set(draft.custom.map(c => clean(c.name).toLowerCase()));
  const rows = draft.custom.filter(c => clean(c.name)).map(c => ({ name: clean(c.name), from: 'custom', products: c.products.length }));
  orderedPicks(draft, store).forEach(id => {
    const c = info.get(id);
    let name = clean(c && c.title) || 'Collection ' + id;
    if (taken.has(name.toLowerCase())) name += ' (collection)';
    taken.add(name.toLowerCase());
    rows.push({ name, from: 'collection', products: c && c.count != null ? +c.count : null, gone: !c && !!store });
  });
  return rows;
}

/** The store's collections a find box shows, each with a label that tells twins apart (audit 12-06: two "Apparel"
    rows on Bonk): a title the store uses twice carries its handle, else its product count, else its id. */
export function collectionRows(store, q = '') {
  const list = (store && store.collections) || [];
  const n = new Map();
  list.forEach(c => { const k = clean(c.title).toLowerCase(); n.set(k, (n.get(k) || 0) + 1); });
  const want = clean(q).toLowerCase();
  return list.map(c => {
    const title = clean(c.title) || 'Collection ' + c.id;
    const twin = n.get(title.toLowerCase()) > 1;
    const tell = c.handle ? c.handle : c.count != null ? c.count + ' products' : 'id ' + c.id;
    return { id: String(c.id), title, label: twin ? title + ' (' + tell + ')' : title, count: c.count };
  }).filter(r => !want || r.label.toLowerCase().includes(want));
}

export function answerOf(set) {
  const cats = (set && set.categories) || [];
  if (!cats.length) return 'None set. Customers groups second orders by the store’s product type.';
  const coll = cats.filter(c => c.from === 'collection').length, own = cats.length - coll;
  const parts = [coll ? coll + (coll === 1 ? ' Shopify collection' : ' Shopify collections') : '', own ? own + (own === 1 ? ' custom category' : ' custom categories') : ''].filter(Boolean);
  return 'Customers groups second orders by ' + parts.join(' and ') + '.';
}
