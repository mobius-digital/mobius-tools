/**
 * PRODUCT CATEGORIES PER BRAND (2026-12-06, Cole). Customers > Value "What they buy next" can group by category, and the
 * categories used to be only the store's product type. Now the team picks, in Brand settings > Categories, which Shopify
 * collections are categories and makes its own (a name and its products). The flow (profit worker customerJourney and
 * the engine copy, productflow.js categoryLookup) uses them when the brand has any, else the product type as before.
 *
 * Kept in settings `productCategories:<brand>` (the shared D1, so the profit worker and the engine read the same row):
 *   { v: 1, collections: [{ id, title, handle }], custom: [{ name, products: [id] }],
 *     categories: [{ name, from: 'custom' | 'collection', id?, products: [id] }],   resolved, custom first: a product in
 *                                                                                    two takes the first
 *     missing: [collection id the store did not return], resolved_at, by }
 * A collection's products are read from the store when the set is saved (and again with Read again), so the customer
 * read never calls Shopify.
 *
 * Routes (team only: none is on brandguard CLIENT_RULES, so a client login is refused before this runs):
 *   GET /api/product-categories?act=            the saved set (null when none)
 *   GET /api/product-categories?act=&store=1    plus the store's collections and active products to pick from
 *   PUT /api/product-categories { act, collections: [id], custom: [{ name, products: [id] }] }
 *                                               read the picked collections' products, save; both empty clears the set
 * The store is read with the Mobius Digital Shopify app (Admin GraphQL, read_products) when the brand's store has it,
 * else the store's public listing (collections.json, products.json), the same listing productTitles reads.
 */
import { categoryLookup } from '../../../profit/worker/src/productflow.js';

export { categoryLookup };
const API = '2026-07';
export const LIMITS = { categories: 40, name: 60, products: 500, pages: 4 };
const KEY = act => `productCategories:${act}`;
const digits = v => String(v == null ? '' : v).replace(/\D/g, '');
const clean = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

/* ---------- pure ---------- */
/** The body as the team sent it -> { collections: [id], custom: [{ name, products }] } or { error }. */
export function cleanBody(b) {
  const collections = [...new Set((Array.isArray(b && b.collections) ? b.collections : []).map(digits).filter(Boolean))];
  const custom = [];
  for (const c of Array.isArray(b && b.custom) ? b.custom : []) {
    const name = clean(c && c.name).slice(0, LIMITS.name);
    const products = [...new Set((Array.isArray(c && c.products) ? c.products : []).map(digits).filter(Boolean))];
    if (!name) return { error: 'Every custom category needs a name.' };
    if (!products.length) return { error: `"${name}" has no products. Pick at least one, or take the category out.` };
    if (products.length > LIMITS.products) return { error: `"${name}" has more than ${LIMITS.products} products.` };
    custom.push({ name, products });
  }
  if (collections.length + custom.length > LIMITS.categories) return { error: `At most ${LIMITS.categories} categories.` };
  const seen = new Set();
  for (const c of custom) { const k = c.name.toLowerCase(); if (seen.has(k)) return { error: `Two categories are called "${c.name}".` }; seen.add(k); }
  return { collections, custom };
}

/** The saved set from the cleaned body and what the store said about the picked collections.
    store: { collections: [{ id, title, handle }], members: { id: [product id] } }. */
export function resolveSet(body, store, { by = null, at = new Date().toISOString() } = {}) {
  const info = new Map(((store && store.collections) || []).map(c => [String(c.id), c]));
  const members = (store && store.members) || {};
  const taken = new Set(body.custom.map(c => c.name.toLowerCase()));
  const collections = [], categories = body.custom.map(c => ({ name: c.name, from: 'custom', products: c.products })), missing = [];
  for (const id of body.collections) {
    const c = info.get(id);
    if (!c) { missing.push(id); continue; }
    collections.push({ id, title: clean(c.title) || 'Collection ' + id, handle: c.handle || null });
    let name = clean(c.title) || 'Collection ' + id;
    /* a collection called the same as a custom category (or another collection) keeps its own row: "Hats (collection)" */
    if (taken.has(name.toLowerCase())) name = name + ' (collection)';
    taken.add(name.toLowerCase());
    categories.push({ name, from: 'collection', id, products: [...new Set((members[id] || []).map(String))] });
  }
  return { v: 1, collections, custom: body.custom, categories, missing, resolved_at: at, by };
}

/** What a page shows about a saved set: { on, count, collections, custom, products, missing }. */
export function setSummary(set) {
  const cats = set && Array.isArray(set.categories) ? set.categories : [];
  const ids = new Set(cats.flatMap(c => c.products || []));
  return { on: !!categoryLookup(set), count: cats.length, collections: cats.filter(c => c.from === 'collection').length,
    custom: cats.filter(c => c.from === 'custom').length, products: ids.size, missing: (set && set.missing) || [] };
}

/* ---------- the store ---------- */
async function gql(d, store, query, variables = {}) {
  const res = await d.xfetch(`https://${store.shop}/admin/api/${API}/graphql.json`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': store.access_token }, body: JSON.stringify({ query, variables }) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.errors) throw new Error(`Shopify said: ${(Array.isArray(j.errors) ? j.errors.map(e => e.message).join('; ') : j.errors) || `HTTP ${res.status}`}`);
  return j.data || {};
}
async function pagesOf(fetchPage) {
  const out = [];
  let after = null;
  for (let i = 0; i < LIMITS.pages; i++) {
    const p = await fetchPage(after);
    out.push(...p.nodes);
    if (!p.next) break;
    after = p.next;
  }
  return out;
}
const conn = c => ({ nodes: (c && c.nodes) || [], next: c && c.pageInfo && c.pageInfo.hasNextPage ? c.pageInfo.endCursor : null });

/** Admin GraphQL: { collections, products } (products only when asked), and members for the ids asked. */
async function adminRead(d, store, { products = false, members = [] } = {}) {
  const collections = await pagesOf(async after => conn((await gql(d, store, `query($after: String) { collections(first: 250, after: $after, sortKey: TITLE) { nodes { legacyResourceId title handle productsCount { count } } pageInfo { hasNextPage endCursor } } }`, { after })).collections));
  const out = { source: 'admin', collections: collections.map(c => ({ id: String(c.legacyResourceId), title: c.title || '', handle: c.handle || null, count: c.productsCount ? c.productsCount.count : null })), members: {} };
  if (products) {
    const ps = await pagesOf(async after => conn((await gql(d, store, `query($after: String) { products(first: 250, after: $after, sortKey: TITLE, query: "status:active") { nodes { legacyResourceId title productType } pageInfo { hasNextPage endCursor } } }`, { after })).products));
    out.products = ps.map(p => ({ id: String(p.legacyResourceId), title: p.title || '', type: p.productType || '' }));
  }
  for (const id of members) {
    const ps = await pagesOf(async after => conn(((await gql(d, store, `query($id: ID!, $after: String) { collection(id: $id) { products(first: 250, after: $after) { nodes { legacyResourceId } pageInfo { hasNextPage endCursor } } } }`, { id: `gid://shopify/Collection/${id}`, after })).collection || {}).products));
    out.members[id] = ps.map(p => String(p.legacyResourceId));
  }
  return out;
}

/** The store's public listing (no app): collections.json, products.json, collections/<handle>/products.json. */
async function publicRead(d, shop, { products = false, members = [] } = {}) {
  const get = async u => { const r = await d.xfetch(`https://${shop}${u}`, { headers: { 'User-Agent': 'Mozilla/5.0 Locus' } }); if (!r || !r.ok) throw new Error(`The store's public listing answered ${r ? r.status : 'nothing'}.`); return r.json(); };
  const all = async (u, k) => { const out = []; for (let p = 1; p <= LIMITS.pages; p++) { const j = await get(`${u}${u.includes('?') ? '&' : '?'}limit=250&page=${p}`); const xs = (j && j[k]) || []; out.push(...xs); if (xs.length < 250) break; } return out; };
  const cs = await all('/collections.json', 'collections');
  const out = { source: 'public', collections: cs.map(c => ({ id: String(c.id), title: c.title || '', handle: c.handle || null, count: c.products_count ?? null })), members: {} };
  if (products) out.products = (await all('/products.json', 'products')).map(p => ({ id: String(p.id), title: p.title || '', type: p.product_type || '' }));
  for (const id of members) {
    const c = out.collections.find(x => x.id === id);
    out.members[id] = c && c.handle ? (await all(`/collections/${encodeURIComponent(c.handle)}/products.json`, 'products')).map(p => String(p.id)) : [];
  }
  return out;
}

/** The store, read the best way this brand allows. d.store(act) -> { shop, access_token } | null; d.publicShop(act) -> domain | null. */
export async function storeRead(env, d, act, opts = {}) {
  const store = await d.store(act).catch(() => null);
  if (store) { try { return await adminRead(d, store, opts); } catch (e) { const shop = await d.publicShop(act).catch(() => null); if (!shop) return { error: e.message }; } }
  const shop = await d.publicShop(act).catch(() => null);
  if (!shop) return { error: 'This brand has no Shopify store connected, so its collections cannot be read.' };
  try { return await publicRead(d, shop, opts); } catch (e) { return { error: e.message }; }
}

/* ---------- the routes ---------- */
async function getSet(env, act) {
  const row = await env.DB.prepare(`SELECT value FROM settings WHERE key = ?1`).bind(KEY(act)).first().catch(() => null);
  try { return row && row.value ? JSON.parse(row.value) : null; } catch { return null; }
}

/** -> a Response, or null when the path is not one of these. d: { isAdmin, sessionEmail, store, publicShop, xfetch }. */
export async function handleCategories(request, env, url, path, json, d) {
  if (path !== '/api/product-categories') return null;
  if (!(await d.isAdmin(request, env))) return json({ error: 'unauthorized' }, 401);
  if (request.method === 'GET') {
    const act = url.searchParams.get('act') || '';
    if (!act || act === 'all') return json({ error: 'Which brand? Add ?act=.' }, 400);
    const set = await getSet(env, act);
    const out = { act, set, summary: setSummary(set) };
    if (url.searchParams.get('store') === '1') {
      const st = await storeRead(env, d, act, { products: true });
      if (st.error) out.store_error = st.error;
      else out.store = { source: st.source, collections: st.collections, products: st.products || [] };
    }
    return json(out);
  }
  if (request.method === 'PUT') {
    const b = await request.json().catch(() => ({}));
    const act = String((b && b.act) || '');
    if (!act || act === 'all') return json({ error: 'Which brand? Add act to the body.' }, 400);
    const body = cleanBody(b);
    if (body.error) return json({ error: body.error }, 400);
    if (!body.collections.length && !body.custom.length) {
      await env.DB.prepare(`DELETE FROM settings WHERE key = ?1`).bind(KEY(act)).run();
      return json({ ok: true, act, set: null, summary: setSummary(null) });
    }
    let store = { collections: [], members: {} };
    if (body.collections.length) {
      store = await storeRead(env, d, act, { members: body.collections });
      if (store.error) return json({ error: `The store did not answer, so nothing was saved: ${store.error}` }, 502);
    }
    const who = await d.sessionEmail(env, request).catch(() => null);
    const set = resolveSet(body, store, { by: who || null });
    await env.DB.prepare(`INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(KEY(act), JSON.stringify(set)).run();
    return json({ ok: true, act, set, summary: setSummary(set) });
  }
  return json({ error: 'GET or PUT' }, 405);
}
