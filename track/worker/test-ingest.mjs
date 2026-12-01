/* POST /e: an unknown or disabled key stores nothing, the 8 KB cap, bots dropped, no IP or user agent string anywhere,
 * CORS headers, consent enforced again on the server, email hash only for a store with the flag.
 *   node test-ingest.mjs   (from track/worker) */
import assert from 'node:assert/strict';
import worker, { _clearKeys, MAX_BODY, deviceOf, cleanPath, readCapped } from './src/worker.js';
import { makeEnv } from './test-d1.mjs';

const KEY = '0123456789abcdef0123456789abcdef', OFF = 'ffffffffffffffffffffffffffffffff';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IP = '203.0.113.77';
let n = 0; const ok = async (name, fn) => { await fn(); n++; console.log('PASS ', name); };

const setup = () => {
  _clearKeys();
  const t = makeEnv();
  t.shared.exec(`INSERT INTO p_lc_shop (shop, act_id, ingest_key, enabled, tz) VALUES ('a.myshopify.com', 'brand_north_kites', '${KEY}', 1, 'America/Chicago'),
    ('b.myshopify.com', 'brand_river_tea', '${OFF}', 0, NULL)`);
  return t;
};
const body = (over = {}) => ({ v: 1, k: KEY, id: 'evt-1', n: 'page_viewed', t: new Date().toISOString(), cid: 'c-1', vid: 'v-1', sid: 's-1',
  u: { p: '/products/wedge', q: { utm_source: 'facebook', fbclid: 'IwAR1', _kx: 'SECRET' } }, r: 'www.google.com/search?q=jane', c: { a: 1, m: 1, s: 1 },
  d: { product_id: '11', value: 49, currency: 'USD', customer_id: 'jane@example.com' }, ...over });
const post = (env, b, { ua = IPHONE, method = 'POST', raw } = {}) => worker.fetch(new Request('https://track.example/e', {
  method, headers: { 'content-type': 'text/plain', 'user-agent': ua, 'cf-connecting-ip': IP, 'x-forwarded-for': IP }, body: method === 'POST' ? (raw ?? JSON.stringify(b)) : undefined,
}), env);

await ok('a good event: 204 with CORS, one message queued with the shop, country and device, and nothing personal', async () => {
  const { env } = setup();
  const req = new Request('https://track.example/e', { method: 'POST', headers: { 'content-type': 'text/plain', 'user-agent': IPHONE, 'cf-connecting-ip': IP }, body: JSON.stringify(body()) });
  Object.defineProperty(req, 'cf', { value: { country: 'US' } });
  const r = await worker.fetch(req, env);
  assert.equal(r.status, 204); assert.equal(r.headers.get('Access-Control-Allow-Origin'), '*');
  assert.equal(env.EVENTS.sent.length, 1);
  const m = env.EVENTS.sent[0];
  assert.equal(m.shop, 'a.myshopify.com'); assert.equal(m.act_id, 'brand_north_kites'); assert.equal(m.country, 'US'); assert.equal(m.device, 'phone');
  assert.deepEqual(m.q, { utm_source: 'facebook', fbclid: 'IwAR1' }, 'unknown keys dropped again on the server');
  assert.equal(m.r, 'www.google.com/search', 'referrer query dropped on the server too');
  assert.equal(m.d.customer_id, null, 'a non-numeric customer id is dropped');
  const all = JSON.stringify(m);
  for (const bad of [IP, 'iPhone OS', 'Safari', 'SECRET', 'jane', KEY]) assert.ok(!all.includes(bad), `no ${bad}`);
});
await ok('unknown key, disabled key, bad body, no analytics consent: 204 and nothing queued', async () => {
  const { env } = setup();
  for (const b of [body({ k: 'nope-nope-nope-nope-nope' }), body({ k: OFF }), body({ v: 2 }), body({ n: 'made_up' }), body({ vid: '' }), body({ c: { a: 0, m: 1 } })]) {
    const r = await post(env, b); assert.equal(r.status, 204);
  }
  assert.equal((await post(env, null, { raw: 'not json' })).status, 204);
  assert.equal(env.EVENTS.sent.length, 0);
});
await ok('the 8 KB cap: a bigger body is dropped unread', async () => {
  const { env } = setup();
  const big = body({ u: { p: '/' + 'x'.repeat(MAX_BODY), q: {} } });
  assert.equal((await post(env, big)).status, 204); assert.equal(env.EVENTS.sent.length, 0);
  assert.equal((await post(env, body())).status, 204); assert.equal(env.EVENTS.sent.length, 1);
});
await ok('bots and an empty user agent are dropped', async () => {
  const { env } = setup();
  for (const ua of ['Googlebot/2.1 (+http://www.google.com/bot.html)', 'facebookexternalhit/1.1', 'Mozilla/5.0 HeadlessChrome/120', 'curl/8.4.0', '']) await post(env, body(), { ua });
  assert.equal(env.EVENTS.sent.length, 0);
  assert.equal(deviceOf('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)'), 'tablet'); assert.equal(deviceOf('Mozilla/5.0 (Windows NT 10.0)'), 'desktop');
});
await ok('no marketing consent: click ids and lc_/tw_ keys are dropped on the server even if the browser sent them', async () => {
  const { env } = setup();
  await post(env, body({ c: { a: 1, m: 0, s: 0 }, u: { p: '/', q: { utm_source: 'facebook', fbclid: 'x', tw_adid: '120200000000001', lc_adid: '1' } } }));
  assert.deepEqual(env.EVENTS.sent[0].q, { utm_source: 'facebook' });
});
await ok('email hash: dropped unless the store has email matching on; then keyed again per shop (HMAC), never the browser hash', async () => {
  const { env, shared } = setup();
  const eh = 'a'.repeat(64);
  await post(env, body({ eh }));
  assert.equal(env.EVENTS.sent[0].eh, undefined, 'flag off: no hash');
  shared.exec(`UPDATE p_lc_shop SET email_match = 1`); _clearKeys();
  await post(env, body({ eh, id: 'evt-2' }));
  const h = env.EVENTS.sent[1].eh;
  assert.match(h, /^[0-9a-f]{64}$/); assert.notEqual(h, eh);
  await post(env, body({ eh: 'jane@example.com', id: 'evt-3' }));
  assert.equal(env.EVENTS.sent[2].eh, undefined, 'anything that is not a hash is dropped');
});
await ok('OPTIONS preflight and GET /health; other methods refused', async () => {
  const { env } = setup();
  const o = await post(env, null, { method: 'OPTIONS' });
  assert.equal(o.status, 204); assert.equal(o.headers.get('Access-Control-Allow-Origin'), '*'); assert.match(o.headers.get('Access-Control-Allow-Methods'), /POST/);
  const h = await (await worker.fetch(new Request('https://track.example/health'), env)).json();
  assert.deepEqual(h, { ok: true, queue: 'bound' });
  assert.equal((await post(env, null, { method: 'GET' })).status, 405);
});
await ok('review 8: the path loses any query or fragment the browser left on it, and one-time token pages are cut back', async () => {
  const { env } = setup();
  await post(env, body({ u: { p: '/products/wedge?email=jane%40example.com#x', q: {} } }));
  await post(env, body({ id: 'e2', u: { p: '/account/reset/123/abcSECRETtoken', q: {} } }));
  await post(env, body({ id: 'e3', u: { p: '/5551234/orders/abcSECRET/authenticate', q: {} } }));
  assert.deepEqual(env.EVENTS.sent.map(m => m.path), ['/products/wedge', '/account', '/5551234']);
  assert.equal(cleanPath('?a=1'), '/'); assert.equal(cleanPath(''), null);
});
await ok('review 9: a body over 8 KB is dropped without a content-length header too (the read stops at the cap)', async () => {
  const { env } = setup();
  let pulled = 0;
  const chunk = new TextEncoder().encode('x'.repeat(4096));
  const stream = new ReadableStream({ pull(c) { pulled++; if (pulled > 50) c.close(); else c.enqueue(chunk); } });
  const r = await worker.fetch(new Request('https://track.example/e', { method: 'POST', headers: { 'user-agent': IPHONE }, body: stream, duplex: 'half' }), env);
  assert.equal(r.status, 204); assert.equal(env.EVENTS.sent.length, 0);
  assert.ok(pulled < 10, `stopped early (read ${pulled} chunks of 50)`);
  const small = new TextEncoder().encode(JSON.stringify(body()));
  const s2 = new ReadableStream({ start(c) { c.enqueue(small); c.close(); } });
  await worker.fetch(new Request('https://track.example/e', { method: 'POST', headers: { 'user-agent': IPHONE }, body: s2, duplex: 'half' }), env);
  assert.equal(env.EVENTS.sent.length, 1, 'a small body with no content-length still goes through');
  assert.equal(await readCapped(new Request('https://x.example/', { method: 'POST', body: 'abc' }), 2), null);
});
await ok('review 13: a failed key read is not kept, so the next event after a D1 blip goes through', async () => {
  const { env } = setup();
  env.DB.fail = /p_lc_shop/;
  await post(env, body()); assert.equal(env.EVENTS.sent.length, 0);
  env.DB.fail = null;
  await post(env, body()); assert.equal(env.EVENTS.sent.length, 1);
});
console.log(`\n${n}/10 passed`);
if (n !== 10) process.exit(1);
