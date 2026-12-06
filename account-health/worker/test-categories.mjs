/* Offline checks for Brand settings > Categories (src/categories.js, 2026-12-06): GET and PUT /api/product-categories.
 * The team picks Shopify collections as categories and makes its own; the set is kept in settings
 * productCategories:<brand> with each category's product ids, and the customer flow (productflow.js categoryLookup, both
 * copies) groups by it. Shopify (Admin GraphQL and the public listing) is mocked; nothing leaves the machine.
 *   node test-categories.mjs      (from account-health/worker) */
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { handleCategories, cleanBody, resolveSet, setSummary, categoryLookup, LIMITS } from './src/categories.js';
import * as P from '../../profit/worker/src/productflow.js';
import * as E from '../../engine/worker/src/store/productflow.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const db = new DatabaseSync(':memory:');
const bindSql = sql => { let hi = 0; return sql.replace(/\?(\d*)/g, (_, n) => { if (n) { hi = Math.max(hi, +n); return ':p' + n; } hi++; return ':p' + hi; }); };
const vals = (a, sql) => { const used = new Set([...bindSql(sql).matchAll(/:p(\d+)/g)].map(m => 'p' + m[1])); return Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v === undefined ? null : v]).filter(([k]) => used.has(k))); };
const DB = { prepare(sql) { let args = []; const st = () => db.prepare(bindSql(sql)); return { bind(...a) { args = a; return this; }, async first() { return st().get(vals(args, sql)) || null; }, async all() { return { results: st().all(vals(args, sql)) }; }, async run() { const r = st().run(vals(args, sql)); return { meta: { changes: r.changes } }; } }; } };
db.exec(`CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)`);
const env = { DB };

/* the store: two collections over four products */
const COLLS = [{ id: '301', title: 'Wedges', handle: 'wedges' }, { id: '302', title: 'Hats', handle: 'hats' }, { id: '303', title: 'All products', handle: 'all' }];
const MEMBERS = { 301: ['11', '12'], 302: ['21'], 303: ['11', '12', '21', '22'] };
const PRODUCTS = [{ id: '11', title: 'Wedge 56', type: 'WEDGE' }, { id: '12', title: 'Wedge 60', type: 'WEDGE' }, { id: '21', title: 'Rope hat', type: 'Hat' }, { id: '22', title: 'Towel', type: 'Accessory' }];
const seen = { admin: 0, pub: 0 };
let adminDown = false, appInstalled = true;
const R = (j, s = 200) => new Response(JSON.stringify(j), { status: s, headers: { 'content-type': 'application/json' } });
const xfetch = async (url, init = {}) => {
  const u = String(url);
  if (u === 'https://test-golf.myshopify.com/admin/api/2026-07/graphql.json') {
    seen.admin++;
    assert.equal(init.headers['X-Shopify-Access-Token'], 'shpat_test');
    if (adminDown) return R({ errors: 'Service unavailable' }, 503);
    const { query, variables } = JSON.parse(init.body);
    const page = nodes => ({ nodes, pageInfo: { hasNextPage: false, endCursor: null } });
    if (/collections\(first/.test(query)) return R({ data: { collections: page(COLLS.map(c => ({ legacyResourceId: c.id, title: c.title, handle: c.handle, productsCount: { count: MEMBERS[c.id].length } }))) } });
    if (/products\(first: 250, after: \$after, sortKey/.test(query)) return R({ data: { products: page(PRODUCTS.map(p => ({ legacyResourceId: p.id, title: p.title, productType: p.type }))) } });
    if (/collection\(id/.test(query)) { const id = variables.id.split('/').pop(); return R({ data: { collection: { products: page((MEMBERS[id] || []).map(x => ({ legacyResourceId: x }))) } } }); }
    throw new Error('unexpected query ' + query);
  }
  if (u.startsWith('https://testgolf.com/')) {
    seen.pub++;
    if (u.startsWith('https://testgolf.com/collections.json')) return R({ collections: COLLS.map(c => ({ id: +c.id, title: c.title, handle: c.handle })) });
    if (u.startsWith('https://testgolf.com/products.json')) return R({ products: PRODUCTS.map(p => ({ id: +p.id, title: p.title, product_type: p.type })) });
    const m = /^https:\/\/testgolf\.com\/collections\/([\w-]+)\/products\.json/.exec(u);
    if (m) { const c = COLLS.find(x => x.handle === m[1]); return R({ products: (MEMBERS[c.id] || []).map(id => ({ id: +id })) }); }
  }
  throw new Error('unexpected fetch ' + u);
};
const d = {
  xfetch,
  isAdmin: async req => !!req.headers.get('authorization'),
  sessionEmail: async () => 'ahsan@go-mobius-digital.com',
  store: async act => (act === 'brand_x' && appInstalled ? { shop: 'test-golf.myshopify.com', access_token: 'shpat_test' } : null),
  publicShop: async act => (act === 'brand_x' ? 'testgolf.com' : null),
};
const json = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } });
const call = async (p, { method = 'GET', body, auth = true } = {}) => {
  const url = new URL('https://ah.test' + p);
  const req = new Request(url, { method, headers: auth ? { authorization: 'Bearer x' } : {}, ...(body ? { body: JSON.stringify(body) } : {}) });
  const r = await handleCategories(req, env, url, url.pathname, json, d);
  return r && { status: r.status, body: await r.json() };
};
const kept = act => { const r = db.prepare(`SELECT value FROM settings WHERE key = ?`).get(`productCategories:${act}`); return r ? JSON.parse(r.value) : null; };

let n = 0, bad = 0;
const check = async (name, fn) => { try { await fn(); n++; console.log('PASS ', name); } catch (e) { bad++; console.log('FAIL ', name, '\n      ' + (e.stack || e.message).split('\n').slice(0, 4).join('\n      ')); } };

await check('cleanBody: ids as digits, names trimmed, a nameless or empty custom category and a repeated name are refused', () => {
  assert.deepEqual(cleanBody({ collections: ['301', 'gid://shopify/Collection/302', '301', ''], custom: [{ name: '  Gift  sets ', products: ['11', 11, 'x'] }] }),
    { collections: ['301', '302'], custom: [{ name: 'Gift sets', products: ['11'] }] });
  assert.match(cleanBody({ custom: [{ name: ' ', products: ['1'] }] }).error, /needs a name/);
  assert.match(cleanBody({ custom: [{ name: 'Gifts', products: [] }] }).error, /"Gifts" has no products/);
  assert.match(cleanBody({ custom: [{ name: 'Gifts', products: ['1'] }, { name: 'gifts', products: ['2'] }] }).error, /Two categories are called/);
  assert.match(cleanBody({ collections: Array.from({ length: LIMITS.categories + 1 }, (_, i) => String(i + 1)) }).error, /At most 40/);
});
await check('resolveSet: custom first, then collections in the order picked; a clashing name says "(collection)"; a gone collection is listed', () => {
  const s = resolveSet({ collections: ['302', '301', '999'], custom: [{ name: 'Hats', products: ['22'] }] }, { collections: COLLS, members: MEMBERS }, { by: 'x', at: '2026-12-06T00:00:00Z' });
  assert.deepEqual(s.categories.map(c => [c.name, c.from, c.products]), [['Hats', 'custom', ['22']], ['Hats (collection)', 'collection', ['21']], ['Wedges', 'collection', ['11', '12']]]);
  assert.deepEqual(s.missing, ['999']);
  assert.deepEqual(s.collections.map(c => c.id), ['302', '301']);
  assert.deepEqual(setSummary(s), { on: true, count: 3, collections: 2, custom: 1, products: 4, missing: ['999'] });
});
await check('categoryLookup: the first category a product is in, null when none set (then the flow keeps the product type)', () => {
  const s = resolveSet({ collections: ['301', '303'], custom: [] }, { collections: COLLS, members: MEMBERS });
  const f = categoryLookup(s);
  assert.equal(f('11'), 'Wedges'); assert.equal(f(21), 'All products'); assert.equal(f('99'), null);
  assert.equal(categoryLookup(null), null); assert.equal(categoryLookup({ categories: [] }), null);
  assert.equal(P.categoryLookup, categoryLookup, 'the worker shares the profit copy');
  assert.equal(E.categoryLookup(s)('12'), 'Wedges', 'the engine copy answers the same');
});
await check('the flow groups by the brand\'s categories when set: both copies give the same answer', () => {
  const person = (...orders) => ({ orders: orders.map(([date, products]) => ({ date, products, total: 50 })) });
  const people = [person(['2026-01-01', ['11']], ['2026-02-01', ['21']]), person(['2026-01-02', ['12']], ['2026-02-02', ['22']]), person(['2026-01-03', ['21']])];
  const s = resolveSet({ collections: ['301', '302'], custom: [{ name: 'Extras', products: ['22'] }] }, { collections: COLLS, members: MEMBERS });
  const a = P.productFlow(people, { typeOf: P.categoryLookup(s) }), b = E.productFlow(people, { typeOf: E.categoryLookup(s) });
  assert.deepEqual(a, b);
  const w = a.categories.find(c => c.name === 'Wedges');
  assert.equal(w.customers, 2); assert.deepEqual(w.next.map(x => [x.name, x.customers]).sort(), [['Extras', 1], ['Hats', 1]]);
  assert.ok(!a.categories.some(c => c.name === 'Wedge'), 'not the product type');
});
await check('GET: no set yet; with store=1 the collections and products to pick from (the app\'s Admin read)', async () => {
  const r = await call('/api/product-categories?act=brand_x&store=1');
  assert.equal(r.status, 200);
  assert.equal(r.body.set, null); assert.equal(r.body.summary.on, false);
  assert.equal(r.body.store.source, 'admin');
  assert.deepEqual(r.body.store.collections.map(c => [c.id, c.title, c.count]), [['301', 'Wedges', 2], ['302', 'Hats', 1], ['303', 'All products', 4]]);
  assert.deepEqual(r.body.store.products.map(p => p.id), ['11', '12', '21', '22']);
  assert.equal(seen.pub, 0);
});
await check('PUT: reads the picked collections\' products, saves the set with who saved it', async () => {
  const r = await call('/api/product-categories', { method: 'PUT', body: { act: 'brand_x', collections: ['301', '302'], custom: [{ name: 'Extras', products: ['22'] }] } });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const s = kept('brand_x');
  assert.deepEqual(s.categories.map(c => [c.name, c.products]), [['Extras', ['22']], ['Wedges', ['11', '12']], ['Hats', ['21']]]);
  assert.equal(s.by, 'ahsan@go-mobius-digital.com'); assert.ok(s.resolved_at);
  assert.equal(r.body.summary.count, 3);
  const g = await call('/api/product-categories?act=brand_x');
  assert.equal(g.body.set.categories.length, 3); assert.equal(g.body.store, undefined, 'no store read without store=1');
});
await check('no app on the store: the public listing answers the same collections', async () => {
  appInstalled = false; const before = seen.admin;
  const r = await call('/api/product-categories', { method: 'PUT', body: { act: 'brand_x', collections: ['302'], custom: [] } });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(seen.admin, before); assert.ok(seen.pub > 0);
  assert.deepEqual(kept('brand_x').categories.map(c => [c.name, c.products]), [['Hats', ['21']]]);
  appInstalled = true;
});
await check('a store that cannot be read (no app, no public listing): nothing is saved', async () => {
  adminDown = true;
  const r = await call('/api/product-categories', { method: 'PUT', body: { act: 'brand_y', collections: ['301'] } });
  assert.equal(r.status, 502); assert.match(r.body.error, /nothing was saved/);
  assert.equal(kept('brand_y'), null);
  adminDown = false;
});
await check('custom only needs no store read; an empty body clears the set', async () => {
  const before = seen.admin + seen.pub;
  const r = await call('/api/product-categories', { method: 'PUT', body: { act: 'brand_y', custom: [{ name: 'Bundles', products: ['5'] }] } });
  assert.equal(r.status, 200); assert.equal(seen.admin + seen.pub, before);
  assert.deepEqual(kept('brand_y').categories.map(c => c.name), ['Bundles']);
  const c = await call('/api/product-categories', { method: 'PUT', body: { act: 'brand_y', collections: [], custom: [] } });
  assert.equal(c.status, 200); assert.equal(c.body.set, null); assert.equal(kept('brand_y'), null);
});
await check('refusals: no session 401, no brand or all 400, a bad body 400, another method 405, another path null', async () => {
  assert.equal((await call('/api/product-categories?act=brand_x', { auth: false })).status, 401);
  assert.equal((await call('/api/product-categories')).status, 400);
  assert.equal((await call('/api/product-categories?act=all')).status, 400);
  assert.equal((await call('/api/product-categories', { method: 'PUT', body: { act: 'brand_x', custom: [{ name: '', products: ['1'] }] } })).status, 400);
  assert.equal((await call('/api/product-categories', { method: 'POST', body: { act: 'brand_x' } })).status, 405);
  assert.equal(await call('/api/product-categoriesx?act=brand_x'), null);
});
await check('team only: the route is wired in worker.js and is on no client rule', async () => {
  const src = fs.readFileSync(path.join(here, 'src', 'worker.js'), 'utf8');
  assert.match(src, /if \(path === '\/api\/product-categories'\) \{\s*return handleCategories\(/);
  const { CLIENT_RULES } = await import('./src/brandguard.js');
  assert.ok(!CLIENT_RULES.some(r => r.p === '/api/product-categories' || (r.re && r.re.test('/api/product-categories'))));
});

console.log(`\n${n} passed, ${bad} failed`);
if (bad) process.exit(1);
