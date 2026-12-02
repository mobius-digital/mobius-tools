/* The product status read behind "No longer sold" (v7 Customers, 2026-12-02): productTitles keeps each product's store
 * status. A product is retired only on an explicit answer (archived, draft, or 'deleted': the Admin API was asked and
 * returned nothing), a missing title, or its name. No status means SOLD: a partial listing, no app token, an Admin
 * error or a title carried from an older copy never hides a product on sale.
 *   node test-productstatus.mjs   (from profit/worker) */
import assert from 'node:assert/strict';
import { makeDb } from './test-d1.mjs';
import { _productRead } from './src/worker.js';
import { isRetired } from './src/productflow.js';

const SHOP = 'test-store.myshopify.com';
const acct = { act_id: 'brand_t', tw_shop: SHOP };
let n = 0;
const ok = async (name, fn) => { await fn(); n++; console.log('PASS ', name); };

/* a stub store: `listed` on products.json, `admin` answered by the nodes query (active / archived / draft); an id not
   in `admin` comes back null (deleted) */
function world({ listed = [], admin = {}, listingDown = false, adminDown = false, token = true } = {}) {
  const { db, DB } = makeDb();
  db.exec(`CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)`);
  if (token) db.prepare(`INSERT INTO p_shopify (shop, act_id, access_token) VALUES (?, ?, ?)`).run(SHOP, acct.act_id, 'tok');
  const adminCalls = [];
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.includes('/products.json')) {
      if (listingDown) return new Response('busy', { status: 503 });
      const page = +new URL(u).searchParams.get('page');
      return Response.json({ products: page === 1 ? listed.map(id => ({ id, title: 'P' + id, product_type: 'Wedge', variants: [{ price: '50' }] })) : [] });
    }
    if (u.includes('/graphql.json')) {
      const { variables } = JSON.parse(init.body);
      adminCalls.push(variables.ids.length);
      if (adminDown) return new Response('down', { status: 500 });
      return Response.json({ data: { nodes: variables.ids.map(g => { const id = g.split('/').pop(); return admin[id] ? { legacyResourceId: id, title: 'A' + id, status: admin[id].toUpperCase() } : null; }) } });
    }
    return new Response('?', { status: 404 });
  };
  return { db, env: { DB }, adminCalls };
}
const read = async (w, ids) => { const titles = await _productRead.productTitles(w.env, acct, ids); return { titles, ...(await _productRead.productStatuses(w.env, acct)) }; };
const retired = (r, id) => isRetired(id, r.titles[id], r.statuses);

await ok('listed = active; Admin archived / draft retire; asked and missing = deleted = retired', async () => {
  const w = world({ listed: ['1', '2'], admin: { 3: 'archived', 4: 'draft', 5: 'active' } });
  const r = await read(w, ['1', '3', '4', '5', '9']);
  assert.deepEqual(['1', '3', '4', '5', '9'].map(id => r.statuses[id]), ['active', 'archived', 'draft', 'active', 'deleted']);
  assert.deepEqual(['1', '3', '4', '5'].map(id => retired(r, id)), [false, true, true, false]);
  assert.equal(isRetired('9', 'Old wedge (hand named)', r.statuses), true);         // deleted in the store
});
await ok('a partial listing (a page failed) with no Admin answer: unknown ids stay sold', async () => {
  const w = world({ listingDown: true, adminDown: true });
  const r = await read(w, ['5']);
  assert.equal(r.statuses['5'], undefined);
  assert.equal(isRetired('5', 'Stryker', r.statuses), false);
});
await ok('an Admin failure or no app token: unknown ids stay sold', async () => {
  const down = await read(world({ listed: ['1'], adminDown: true }), ['1', '7']);
  assert.equal(down.statuses['7'], undefined);
  assert.equal(isRetired('7', 'Eclipse Mallet', down.statuses), false);
  const noTok = await read(world({ listed: ['1'], token: false }), ['1', '7']);
  assert.equal(isRetired('7', 'Eclipse Mallet', noTok.statuses), false);
});
await ok('a title carried from an older copy with no status: sold, and it is asked again (never skipped as fresh)', async () => {
  const w = world({ listed: [], admin: { 8: 'active' } });
  /* yesterday's copy: id 8 has a title (an active product hidden from the online store), no status */
  await w.env.DB.prepare(`INSERT INTO settings (key, value) VALUES (?1, ?2)`).bind('productTitles:brand_t',
    JSON.stringify({ at: Date.now() - 2 * 86400e3, map: { 8: 'Hidden Putter' }, prices: {}, types: {} })).run();
  assert.equal(isRetired('8', 'Hidden Putter', {}), false);                       // before any answer: sold
  const r = await read(w, ['8']);
  assert.equal(r.statuses['8'], 'active');
  assert.equal(retired(r, '8'), false);
  /* today's copy with the title but no status and never asked: not fresh, so the Admin API is asked */
  const w2 = world({ listed: [], admin: { 8: 'active' } });
  await w2.env.DB.prepare(`INSERT INTO settings (key, value) VALUES (?1, ?2)`).bind('productTitles:brand_t',
    JSON.stringify({ at: Date.now(), map: { 8: 'Hidden Putter' }, prices: {}, types: {}, status: {} })).run();
  const r2 = await read(w2, ['8']);
  assert.deepEqual(w2.adminCalls, [1]);
  assert.equal(retired(r2, '8'), false);
  /* asked once today: the next load is fresh (no second store read) */
  const again = w2.adminCalls.length;
  await read(w2, ['8']);
  assert.equal(w2.adminCalls.length, again);
});
await ok('the Admin read runs in batches of 50 and covers every missing id; hand-named ids are asked too', async () => {
  const ids = Array.from({ length: 120 }, (_, i) => String(1000 + i));
  const w = world({ listed: [], admin: Object.fromEntries(ids.map(id => [id, 'active'])) });
  const r = await read(w, ids);
  assert.deepEqual(w.adminCalls, [50, 50, 20]);
  assert.ok(ids.every(id => r.statuses[id] === 'active'));
  const m = world({ listed: [], admin: { 77: 'archived' } });
  await m.env.DB.prepare(`INSERT INTO settings (key, value) VALUES (?1, ?2)`).bind('productNames:brand_t', JSON.stringify({ 77: 'Old Carver' })).run();
  assert.equal((await read(m, ['77'])).statuses['77'], 'archived');
});
await ok('the name and a missing title still retire, whatever the read', () => {
  assert.equal(isRetired('1', 'LGW01 Gold wedge, Carver 01, retired', {}), true);
  assert.equal(isRetired('1', '', {}), true);
  assert.equal(isRetired('1', 'Unretired Putter', {}), false);                      // word boundary
});
console.log(`\n${n} passed`);
