/* Privacy deletions from lc_redact_queue: a customer redact and a shop redact clear the right rows (and the shop's R2
 * files) and nothing of another shop or another visitor. Plus the status write and the 90-day purge.
 *   node test-redact.mjs   (from track/worker) */
import assert from 'node:assert/strict';
import { consume } from './src/worker.js';
import { _resetEnsure } from './src/store.js';
import { cronTick, drainRedactions, purgeOld } from './src/redact.js';
import { makeEnv, batchOf } from './test-d1.mjs';

let n = 0; const ok = async (name, fn) => { await fn(); n++; console.log('PASS ', name); };
const A = 'a.myshopify.com', B = 'b.myshopify.com';
const T0 = Date.parse('2026-12-01T15:00:00Z');
const blank = { product_id: null, variant_id: null, value: null, currency: null, cart_token: null, checkout_token: null, order_id: null, customer_id: null };
const msg = (shop, id, vid, sid, name = 'page_viewed', d = {}) => ({ shop, act_id: 'brand_x', tz: null, id, n: name, at_ms: T0, vid, sid, cid: 'c-' + vid,
  path: '/', q: {}, r: null, c: { a: 1, m: 1, s: 1 }, d: { ...blank, ...d }, e: 0, received_at: '2026-12-01 15:00:05', country: null, device: 'desktop' });

async function seeded() {
  _resetEnsure();
  const t = makeEnv();
  t.shared.exec(`INSERT INTO p_lc_shop (shop, act_id, ingest_key) VALUES ('${A}', 'brand_north_kites', 'ka0123456789abcdef'), ('${B}', 'brand_river_tea', 'kb0123456789abcdef')`);
  await consume(batchOf([
    msg(A, 'a1', 'jane', 's-j1'), msg(A, 'a2', 'jane', 's-j1', 'checkout_completed', { order_id: '5001', customer_id: '777', checkout_token: 'chk-jane01' }),
    msg(A, 'a3', 'jane', 's-j2'),                                                        // a later session of the same visitor
    msg(A, 'a4', 'jane-phone', 's-p1', 'checkout_completed', { order_id: '5002' }),      // her phone: only an order id ties it
    msg(A, 'a5', 'bob', 's-b1', 'checkout_completed', { order_id: '6001', customer_id: '888' }),
    msg(B, 'b1', 'jane', 's-j1', 'checkout_completed', { order_id: '5001', customer_id: '777' }),   // same ids in another shop
  ]), t.env);
  return t;
}
const count = (px, t, where = '1=1') => px.prepare(`SELECT COUNT(*) n FROM ${t} WHERE ${where}`).get().n;

await ok('customer redact: that customer\'s visitors (by customer id and by order id) lose every event, session and link; others stay', async () => {
  const { env, px, shared } = await seeded();
  shared.exec(`INSERT INTO lc_redact_queue (shop, kind, customer_id, order_ids) VALUES ('${A}', 'customer', '777', '["5002"]')`);
  const r = await drainRedactions(env);
  assert.deepEqual(r.map(x => [x.kind, x.done]), [['customer', true]]);
  for (const t of ['lc_event', 'lc_session', 'lc_id_link']) {
    assert.equal(count(px, t, `shop = '${A}' AND vid IN ('jane', 'jane-phone')`), 0, t);
    assert.ok(count(px, t, `shop = '${A}' AND vid = 'bob'`) > 0, t + ': bob kept');
    assert.ok(count(px, t, `shop = '${B}'`) > 0, t + ': the other shop kept');
  }
  assert.ok(shared.prepare(`SELECT done_at FROM lc_redact_queue`).get().done_at, 'marked done');
  assert.equal((await drainRedactions(env)).length, 0, 'a done request is not run again');
});
await ok('shop redact: every row and every raw file of that shop; the other shop untouched; big shops go on next run', async () => {
  const { env, px, shared } = await seeded();
  await env.RAW.put(`raw/${A}/2026-11-01/01/x.ndjson.gz`, new Uint8Array([1]));
  await env.RAW.put(`raw/${B}/2026-11-01/01/y.ndjson.gz`, new Uint8Array([1]));
  shared.exec(`INSERT INTO lc_redact_queue (shop, kind) VALUES ('${A}', 'shop')`);
  await drainRedactions(env);
  for (const t of ['lc_event', 'lc_session', 'lc_id_link']) { assert.equal(count(px, t, `shop = '${A}'`), 0, t); assert.ok(count(px, t, `shop = '${B}'`) > 0, t); }
  const keys = [...env.RAW.objects.keys()];
  assert.ok(keys.every(k => !k.startsWith(`raw/${A}/`)), 'shop A raw files gone'); assert.ok(keys.some(k => k.startsWith(`raw/${B}/`)), 'shop B raw kept');
  // a shop with more raw files than one run lists: not done until R2 is empty
  for (let i = 0; i < 2500; i++) await env.RAW.put(`raw/${A}/2026-11-02/01/${String(i).padStart(5, '0')}.gz`, new Uint8Array([1]));
  shared.exec(`INSERT INTO lc_redact_queue (shop, kind) VALUES ('${A}', 'shop')`);
  const { redactShop } = await import('./src/redact.js');
  assert.equal((await redactShop(env, { shop: A }, { maxPages: 1 })).done, false);
  assert.equal((await redactShop(env, { shop: A }, { maxPages: 5 })).done, true);
  assert.equal([...env.RAW.objects.keys()].filter(k => k.startsWith(`raw/${A}/`)).length, 0);
});
await ok('the cron writes last_event_at and events_24h per shop, and purges old page views only', async () => {
  const { env, px, shared } = await seeded();
  px.exec(`UPDATE lc_event SET received_at = datetime('now', '-1 hour')`);
  px.exec(`UPDATE lc_event SET received_at = datetime('now', '-100 days') WHERE event_id IN ('a1', 'a2')`);
  const out = await cronTick(env, new Date('2026-12-01T08:05:00Z'));
  const a = shared.prepare(`SELECT last_event_at, events_24h FROM p_lc_shop WHERE shop = ?`).get(A);
  assert.equal(a.events_24h, 3); assert.ok(a.last_event_at);
  assert.equal(out.purged, 1, 'only the old page_viewed row goes; the old checkout_completed stays');
  assert.equal(count(px, 'lc_event', `event_id = 'a2'`), 1);
  assert.equal(await purgeOld(env), 0);
  const quiet = await cronTick(env, new Date('2026-12-01T09:05:00Z'));
  assert.equal(quiet.purged, undefined, 'the purge runs once a day');
});
console.log(`\n${n}/3 passed`);
if (n !== 3) process.exit(1);
