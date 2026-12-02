/* The product status read behind "No longer sold" (v7 Customers, 2026-12-02): productTitles keeps each product's store
 * status, and statusComplete only when the whole public listing was read AND the Admin API answered every id missing
 * from it. A partial read (a failed listing page, no app token, an Admin error) must leave unknown ids as SOLD.
 *   node test-productstatus.mjs   (from profit/worker) */
import assert from 'node:assert/strict';
import { makeDb } from './test-d1.mjs';
import { _productRead } from './src/worker.js';
import { isRetired } from './src/productflow.js';

const SHOP = 'test-store.myshopify.com';
const acct = { act_id: 'brand_t', tw_shop: SHOP };
let n = 0;
const ok = async (name, fn) => { await fn(); n++; console.log('PASS ', name); };

/* a stub store: `listed` on products.json, `admin` answered by the nodes query (archived / draft / active) */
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
  return { env: { DB }, adminCalls };
}
const read = async (w, ids) => { await _productRead.productTitles(w.env, acct, ids); return _productRead.productStatuses(w.env, acct); };

await ok('a whole read: listed = active, Admin status kept, an id nobody knows is retired', async () => {
  const w = world({ listed: ['1', '2'], admin: { 3: 'archived', 4: 'draft' } });
  const st = await read(w, ['1', '3', '4', '9']);
  assert.equal(st.complete, true);
  assert.deepEqual([st.statuses['1'], st.statuses['3'], st.statuses['4'], st.statuses['9']], ['active', 'archived', 'draft', undefined]);
  assert.equal(isRetired('1', 'P1', st.statuses, st.complete), false);
  assert.equal(isRetired('3', 'A3', st.statuses, st.complete), true);
  assert.equal(isRetired('9', 'Old wedge', st.statuses, st.complete), true);   // truly unlisted: not sold
});
await ok('a partial listing (a page failed): unknown ids stay sold', async () => {
  const w = world({ listingDown: true, admin: {} });
  const st = await read(w, ['5']);
  assert.equal(st.complete, false);
  assert.equal(isRetired('5', 'Stryker', st.statuses, st.complete), false);
});
await ok('an Admin failure (or no app token): unknown ids stay sold', async () => {
  const down = await read(world({ listed: ['1'], adminDown: true }), ['1', '7']);
  assert.equal(down.complete, false);
  assert.equal(isRetired('7', 'Eclipse Mallet', down.statuses, down.complete), false);
  const noTok = await read(world({ listed: ['1'], token: false }), ['1', '7']);
  assert.equal(noTok.complete, false);
  assert.equal(isRetired('7', 'Eclipse Mallet', noTok.statuses, noTok.complete), false);
});
await ok('the Admin read runs in batches of 50 and covers every missing id; hand-named ids are asked too', async () => {
  const ids = Array.from({ length: 120 }, (_, i) => String(1000 + i));
  const admin = Object.fromEntries(ids.map(id => [id, 'active']));
  const w = world({ listed: [], admin });
  const st = await read(w, ids);
  assert.deepEqual(w.adminCalls, [50, 50, 20]);
  assert.equal(st.complete, true);
  assert.ok(ids.every(id => st.statuses[id] === 'active'));
  const m = world({ listed: [], admin: { 77: 'archived' } });
  await m.env.DB.prepare(`INSERT INTO settings (key, value) VALUES (?1, ?2)`).bind('productNames:brand_t', JSON.stringify({ 77: 'Old Carver' })).run();
  const ms = await read(m, ['77']);
  assert.equal(ms.statuses['77'], 'archived');
});
await ok('the name and a missing title still retire, whatever the read', () => {
  assert.equal(isRetired('1', 'LGW01 Gold wedge, Carver 01, retired', {}, false), true);
  assert.equal(isRetired('1', '', {}, false), true);
  assert.equal(isRetired('1', 'Unretired Putter', {}, false), false);            // word boundary
});
console.log(`\n${n} passed`);
