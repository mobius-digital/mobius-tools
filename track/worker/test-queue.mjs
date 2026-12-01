/* The queue consumer: a batch delivered twice gives the same rows and the same counters; the raw R2 object is written
 * (gzip NDJSON, nothing personal); the session's source is its earliest event whatever the order; a D1 failure retries.
 *   node test-queue.mjs   (from track/worker) */
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { consume } from './src/worker.js';
import { _resetEnsure, localDay } from './src/store.js';
import { makeEnv, batchOf } from './test-d1.mjs';

let n = 0; const ok = async (name, fn) => { await fn(); n++; console.log('PASS ', name); };
const SHOP = 'a.myshopify.com';
const T0 = Date.parse('2026-12-01T15:00:00Z');
const msg = (id, name, at, over = {}) => ({ shop: SHOP, act_id: 'brand_north_kites', tz: 'America/Chicago', id, n: name, at_ms: at, vid: 'v-1', sid: 's-1', cid: 'c-1',
  path: '/products/wedge', q: {}, r: null, c: { a: 1, m: 1, s: 0 }, d: { product_id: null, variant_id: null, value: null, currency: null, cart_token: null, checkout_token: null, order_id: null, customer_id: null },
  e: 0, received_at: '2026-12-01 15:00:05', country: 'US', device: 'phone', ...over });
const landing = msg('e1', 'page_viewed', T0, { q: { utm_source: 'facebook', utm_medium: 'paid', lc_adid: '120200000000001', fbclid: 'IwAR1' }, r: 'l.facebook.com/' });
const list = [
  landing,
  msg('e2', 'page_viewed', T0 + 60e3, { path: '/collections/all' }),
  msg('e3', 'product_added_to_cart', T0 + 120e3, { d: { ...landing.d, product_id: '11', value: 98, currency: 'USD', cart_token: 'cart-abc123' } }),
  msg('e4', 'checkout_started', T0 + 180e3, { d: { ...landing.d, checkout_token: 'chk-abc123' } }),
  msg('e5', 'checkout_completed', T0 + 240e3, { d: { ...landing.d, checkout_token: 'chk-abc123', order_id: '5001', customer_id: '777', value: 98, currency: 'USD' }, e: 1 }),
];
const snapshot = px => ({
  events: px.prepare(`SELECT * FROM lc_event ORDER BY event_id`).all().map(r => ({ ...r, received_at: null })),
  sessions: px.prepare(`SELECT * FROM lc_session`).all(),
  links: px.prepare(`SELECT * FROM lc_id_link ORDER BY key_type, key_value`).all(),
});

await ok('one batch: events, a session sourced from the landing, counters, id links, and one gzip NDJSON object in R2', async () => {
  _resetEnsure();
  const { env, px, shared } = makeEnv();
  shared.exec(`INSERT INTO p_lc_shop (shop, act_id, ingest_key) VALUES ('${SHOP}', 'brand_north_kites', 'k0123456789abcdef')`);
  const b = batchOf(list);
  await consume(b, env);
  assert.equal(b.retried, 0);
  const s = snapshot(px);
  assert.equal(s.events.length, 5);
  assert.equal(s.events[0].day, localDay(T0, 'America/Chicago'));
  const ss = s.sessions[0];
  assert.equal(ss.channel, 'paid'); assert.equal(ss.platform, 'meta'); assert.equal(ss.ad_id, '120200000000001'); assert.equal(ss.click_id_type, 'fbclid');
  assert.equal(ss.landing_path, '/products/wedge'); assert.equal(ss.referrer_host, 'l.facebook.com'); assert.equal(ss.act_id, 'brand_north_kites');
  assert.equal(ss.page_views, 2); assert.equal(ss.atc, 1); assert.equal(ss.checkouts, 1); assert.equal(ss.purchases, 1);
  assert.equal(ss.start_ms, T0); assert.equal(ss.last_ms, T0 + 240e3); assert.equal(ss.device, 'phone'); assert.equal(ss.country, 'US');
  assert.deepEqual(s.links.map(l => l.key_type), ['cart_token', 'checkout_token', 'client_id', 'customer_id']);
  assert.equal(env.RAW.objects.size, 1);
  const [key, obj] = [...env.RAW.objects][0];
  assert.match(key, /^raw\/a\.myshopify\.com\/2026-12-01\/15\/[0-9a-f-]{36}\.ndjson\.gz$/);
  const lines = gunzipSync(Buffer.from(obj.body)).toString('utf8').trim().split('\n').map(l => JSON.parse(l));
  assert.equal(lines.length, 5); assert.equal(lines[0].id, 'e1');
  assert.ok(shared.prepare(`SELECT embed_seen_at FROM p_lc_shop`).get().embed_seen_at, 'an event from a browser with the embed cookie marks the embed seen');
});
await ok('the same batch delivered twice: the same rows and the same counters (nothing doubles)', async () => {
  _resetEnsure();
  const { env, px } = makeEnv();
  await consume(batchOf(list), env);
  const first = snapshot(px);
  await consume(batchOf(list), env);
  assert.deepEqual(snapshot(px), first);
});
await ok('events out of order: the session still takes its source from the earliest event', async () => {
  _resetEnsure();
  const { env, px } = makeEnv();
  await consume(batchOf([list[1]]), env);              // a later page, no tags, arrives first
  assert.equal(px.prepare(`SELECT channel FROM lc_session`).get().channel, 'direct');
  await consume(batchOf([list[0]]), env);              // then the landing
  const ss = px.prepare(`SELECT * FROM lc_session`).get();
  assert.equal(ss.channel, 'paid'); assert.equal(ss.ad_id, '120200000000001'); assert.equal(ss.start_ms, T0); assert.equal(ss.last_ms, T0 + 60e3); assert.equal(ss.page_views, 2);
});
await ok('a D1 failure retries the whole batch and leaves no partial rows', async () => {
  _resetEnsure();
  const { env, px } = makeEnv();
  await consume(batchOf([list[0]]), env);              // creates the tables
  env.PX.fail = /UPDATE lc_session SET/;
  const b = batchOf(list.slice(1));
  await consume(b, env);
  assert.equal(b.retried, 1); assert.equal(b.acked, 0);
  assert.equal(px.prepare(`SELECT COUNT(*) n FROM lc_event`).get().n, 1, 'the failed batch wrote nothing (one D1 batch, all or nothing)');
  env.PX.fail = null;
  const again = batchOf(list.slice(1)); await consume(again, env);
  assert.equal(again.retried, 0); assert.equal(px.prepare(`SELECT COUNT(*) n FROM lc_event`).get().n, 5);
});
await ok('review 14: embed_seen_at is written at most once an hour per store', async () => {
  _resetEnsure();
  const { env, shared } = makeEnv();
  shared.exec(`INSERT INTO p_lc_shop (shop, act_id, ingest_key, embed_seen_at) VALUES ('${SHOP}', 'brand_north_kites', 'k0123456789abcdef', datetime('now', '-10 minutes'))`);
  const before = shared.prepare(`SELECT embed_seen_at FROM p_lc_shop`).get().embed_seen_at;
  await consume(batchOf([list[4]]), env);
  assert.equal(shared.prepare(`SELECT embed_seen_at FROM p_lc_shop`).get().embed_seen_at, before, 'seen 10 minutes ago: not written again');
  shared.exec(`UPDATE p_lc_shop SET embed_seen_at = datetime('now', '-2 hours')`);
  await consume(batchOf([list[4]]), env);
  assert.ok(shared.prepare(`SELECT embed_seen_at > datetime('now', '-1 minute') AS fresh FROM p_lc_shop`).get().fresh, 'seen 2 hours ago: refreshed');
});
console.log(`\n${n}/5 passed`);
if (n !== 5) process.exit(1);
