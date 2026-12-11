/* Turning the Locus web pixel on and off per store (src/shoppixel.js), the embedded app's pixel route, and the team
 * route, offline against a stub Shopify.
 *   node test-shoppixel.mjs   (from profit/worker) */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { makeDb } from './test-d1.mjs';
import { readPixel, pixelOn, pixelOff, pixelAuto, pixelStatus, pixelUninstalled, embedOn, embedLink, pixelScopesOk, lcRow } from './src/shoppixel.js';
import { handleShopifyApp, _test } from './src/shopifyapp.js';

const SHOP = 'test-store.myshopify.com', OTHER = 'other-store.myshopify.com', KEY = 'a204d4974bccc5aacf66c3f723fb5652', SECRET = 'shh';
const { db, DB } = makeDb();
const env = { DB, SHOPIFY_API_KEY: KEY, SHOPIFY_API_SECRET: SECRET, TRACK_ORIGIN: 'https://track.example' };
const GOOD = 'read_orders,write_pixels,read_customer_events';

/* A stub Shopify: one pixel per shop, every call recorded. */
const pixels = {}; const calls = []; let granted = GOOD.split(','); let down = false;   // down: pixel reads answer 503
let gqlErr = null;   // gqlErr: pixel reads answer HTTP 200 with this GraphQL error (throttled, access denied)
const F = async (url, init) => {
  const shop = new URL(url).host; const { query, variables } = JSON.parse(init.body || '{}');
  calls.push({ shop, query, variables });
  if (down && /webPixel/.test(query)) return new Response('busy', { status: 503 });
  if (gqlErr && /webPixel \{/.test(query)) return Response.json({ errors: [{ message: gqlErr }] });
  if (/currentAppInstallation/.test(query)) return Response.json({ data: { currentAppInstallation: { accessScopes: granted.map(handle => ({ handle })) } } });
  if (/ianaTimezone/.test(query)) return Response.json({ data: { shop: { ianaTimezone: 'America/Chicago' } } });
  if (/webPixelCreate/.test(query)) { pixels[shop] = { id: 'gid://shopify/WebPixel/' + (Object.keys(pixels).length + 1), settings: JSON.stringify(variables.p.settings) }; return Response.json({ data: { webPixelCreate: { userErrors: [], webPixel: pixels[shop] } } }); }
  if (/webPixelUpdate/.test(query)) { pixels[shop].settings = JSON.stringify(variables.p.settings); return Response.json({ data: { webPixelUpdate: { userErrors: [], webPixel: pixels[shop] } } }); }
  if (/webPixelDelete/.test(query)) { const id = pixels[shop]?.id; delete pixels[shop]; return Response.json({ data: { webPixelDelete: { deletedWebPixelId: id, userErrors: [] } } }); }
  if (/webPixel \{/.test(query)) return pixels[shop] ? Response.json({ data: { webPixel: pixels[shop] } }) : Response.json({ errors: [{ message: 'No web pixel was found for this app.' }] });
  return Response.json({ data: {} });
};
let n = 0; const ok = async (name, fn) => { await fn(); n++; console.log('PASS ', name); };

await ok('pixelOn: refused without the two scopes and for a store with no brand; nothing is written', async () => {
  await assert.rejects(pixelOn(env, SHOP, { token: 't', scopes: 'read_orders,write_pixels', actId: 'brand_a', F }), e => e.code === 'needs_scopes' && e.status === 403);
  await assert.rejects(pixelOn(env, SHOP, { token: 't', scopes: GOOD, actId: null, F }), e => e.code === 'no_brand');
  assert.equal(await lcRow(env, SHOP), null); assert.equal(calls.filter(c => /webPixelCreate/.test(c.query)).length, 0);
  assert.ok(!pixelScopesOk('write_pixels')); assert.ok(pixelScopesOk(GOOD));
});
await ok('pixelOn: one random key per shop, webPixelCreate with { accountID, endpoint, em: "0" }, idempotent on repeat', async () => {
  const a = await pixelOn(env, SHOP, { token: 't', scopes: GOOD, actId: 'brand_a', F });
  const row = await lcRow(env, SHOP);
  assert.match(row.ingest_key, /^[0-9a-f]{32}$/); assert.equal(row.enabled, 1); assert.equal(row.pixel_id, a.pixel_id); assert.equal(row.tz, 'America/Chicago'); assert.equal(row.act_id, 'brand_a');
  assert.deepEqual(JSON.parse(pixels[SHOP].settings), { accountID: row.ingest_key, endpoint: 'https://track.example', em: '0' });
  await pixelOn(env, SHOP, { token: 't', scopes: GOOD, actId: 'brand_a', F });
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM p_lc_shop`).get().n, 1);
  assert.equal((await lcRow(env, SHOP)).ingest_key, row.ingest_key, 'the key never changes');
  assert.equal(calls.filter(c => /webPixelCreate/.test(c.query)).length, 1, 'the second call updates the pixel it found');
  assert.equal(calls.filter(c => /webPixelUpdate/.test(c.query)).length, 1);
  await pixelOn(env, OTHER, { token: 't', scopes: GOOD, actId: 'brand_b', F });
  assert.notEqual((await lcRow(env, OTHER)).ingest_key, row.ingest_key, 'each shop its own key');
});
await ok('pixelOff: the key is disabled (the track worker then drops events) and the Shopify pixel deleted; on again keeps the key', async () => {
  const key = (await lcRow(env, SHOP)).ingest_key;
  const r = await pixelOff(env, SHOP, { token: 't', F });
  assert.equal(r.deleted, true); assert.equal(pixels[SHOP], undefined);
  const row = await lcRow(env, SHOP); assert.equal(row.enabled, 0); assert.equal(row.pixel_id, null);
  assert.equal((await lcRow(env, OTHER)).enabled, 1, 'other shop untouched');
  const st = await pixelStatus(env, SHOP, { scopes: GOOD }); assert.equal(st.on, false); assert.equal(st.scopes_ok, true);
  await pixelOn(env, SHOP, { token: 't', scopes: GOOD, actId: 'brand_a', F });
  assert.equal((await lcRow(env, SHOP)).ingest_key, key);
  assert.equal((await pixelStatus(env, SHOP, { scopes: GOOD })).on, true);
  await pixelOff(env, SHOP, {}); assert.equal((await lcRow(env, SHOP)).enabled, 0, 'off works with no token too (Shopify unreachable)');
});
await ok('embed link opens the theme editor on the app embed', () => {
  assert.equal(embedLink(SHOP, KEY), `https://${SHOP}/admin/themes/current/editor?context=apps&activateAppId=${KEY}/locus-embed`);
  assert.equal(embedLink(SHOP, ''), null);
});

/* ---- the embedded app route: session token -> the store's pixel ---- */
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = () => { const now = Math.floor(Date.now() / 1000); const h = b64({ alg: 'HS256', typ: 'JWT' }), c = b64({ iss: `https://${SHOP}/admin`, dest: `https://${SHOP}`, aud: KEY, exp: now + 60, nbf: now - 5 });
  return `${h}.${c}.${crypto.createHmac('sha256', SECRET).update(`${h}.${c}`).digest('base64url')}`; };
db.exec(`INSERT INTO p_shopify (shop, act_id, access_token, scopes, expires_at) VALUES ('${SHOP}', 'brand_a', 'tok', 'read_orders', ${Math.floor(Date.now() / 1000) + 3600})`);
const app = (method, body) => handleShopifyApp(new Request('https://w.dev/shopify/app/api/pixel', { method, headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }), env, new URL('https://w.dev/shopify/app/api/pixel'), { F });

await ok('app route: GET shows the state; POST on with the scopes turns it on; without them answers a plain error and stays off', async () => {
  granted = ['read_orders'];
  const g = await (await app('GET')).json();
  assert.equal(g.available, true); assert.equal(g.on, false); assert.equal(g.scopes_ok, false); assert.match(g.embed_link, /activateAppId=/);
  const refused = await (await app('POST', { on: true })).json();
  assert.equal(refused.on, false); assert.match(refused.error, /permissions/);
  granted = GOOD.split(',');
  const on = await (await app('POST', { on: true })).json();
  assert.equal(on.on, true); assert.equal(on.scopes_ok, true);
  assert.equal(db.prepare(`SELECT scopes FROM p_shopify WHERE shop = ?`).get(SHOP).scopes, GOOD, 'the granted scopes are read from Shopify and stored');
  const off = await (await app('POST', { on: false })).json(); assert.equal(off.on, false);
  const noAuth = await handleShopifyApp(new Request('https://w.dev/shopify/app/api/pixel'), env, new URL('https://w.dev/shopify/app/api/pixel'), { F });
  assert.equal(noAuth.status, 401);
  db.exec(`UPDATE p_shopify SET act_id = NULL WHERE shop = '${SHOP}'`);
  assert.equal((await (await app('GET')).json()).available, false, 'a store not matched to a brand never sees the card');
  db.exec(`UPDATE p_shopify SET act_id = 'brand_a' WHERE shop = '${SHOP}'`);
});
await ok('the app page: the product card still asks only for the two write scopes, the tracking card asks for the pixel pair, the script parses', async () => {
  const html = _test.page(KEY);
  assert.match(html, /const OPT=\["write_products","write_discounts"\];/);
  assert.match(html, /const PX=\["write_pixels","read_customer_events"\];/);
  assert.match(html, /shopify\.scopes\.request\(PX\)/);
  const script = html.split('<script>')[1].split('</script>')[0];
  new Function(script);   // throws on a syntax error
  assert.ok(!new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']').test(html), 'no em or en dashes on the page');
});
await ok('team route: GET status for a brand, POST on and off with the owner key; no key = 403', async () => {
  const { default: worker } = await import('./src/worker.js');
  const wenv = { ...env, ADMIN_TOKEN: 'owner-test-key' };
  db.exec(`CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)`);
  db.exec(`UPDATE p_shopify SET scopes = '${GOOD}' WHERE shop = '${SHOP}'`);
  const real = globalThis.fetch; globalThis.fetch = F;
  try {
    const call = (method, q, body, auth = 'owner-test-key') => worker.fetch(new Request(`https://w.dev/api/shopify/pixel${q}`, { method, headers: { Authorization: `Bearer ${auth}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }), wenv, { waitUntil() {} });
    assert.ok([401, 403].includes((await call('GET', '?act=brand_a', null, 'nope')).status));
    const g = await (await call('GET', '?act=brand_a')).json();
    assert.equal(g.shop, SHOP); assert.equal(g.on, false); assert.equal(g.scopes_ok, true);
    const on = await (await call('POST', '', { act: 'brand_a', on: true })).json();
    assert.equal(on.on, true); assert.ok(on.pixel_id);
    const off = await (await call('POST', '', { act: 'brand_a', on: false })).json();
    assert.equal(off.on, false);
    assert.equal((await call('GET', '?act=brand_zzz')).status, 404);
  } finally { globalThis.fetch = real; }
});
await ok('review 4: uninstall marks the pixel off; after a reinstall the card offers Turn on again; a live check clears a vanished pixel', async () => {
  granted = GOOD.split(','); down = false;
  await pixelOn(env, SHOP, { token: 't', scopes: GOOD, actId: 'brand_a', F });
  const key = (await lcRow(env, SHOP)).ingest_key;
  await pixelUninstalled(env, SHOP);
  const row = await lcRow(env, SHOP);
  assert.equal(row.enabled, 0); assert.equal(row.pixel_id, null); assert.equal(row.ingest_key, key, 'the key is kept');
  delete pixels[SHOP];   // Shopify removed it with the app
  const g = await (await app('GET')).json();
  assert.equal(g.on, false, 'reinstalled store: not on');
  // a pixel deleted outside the app while the row still says on: a GET with a token checks Shopify and says off
  await pixelOn(env, SHOP, { token: 't', scopes: GOOD, actId: 'brand_a', F });
  delete pixels[SHOP];
  assert.equal((await pixelStatus(env, SHOP, { scopes: GOOD })).on, true, 'without a token the stored row is all we know');
  assert.equal((await pixelStatus(env, SHOP, { scopes: GOOD, token: 't', F })).on, false);
  assert.equal((await lcRow(env, SHOP)).pixel_id, null);
});
await ok('review 4/17: a Shopify blip is never read as "no pixel": status keeps on, pixelOff keeps the id', async () => {
  await pixelOn(env, SHOP, { token: 't', scopes: GOOD, actId: 'brand_a', F });
  const id = (await lcRow(env, SHOP)).pixel_id;
  down = true;
  assert.equal((await pixelStatus(env, SHOP, { scopes: GOOD, token: 't', F })).on, true);
  const r = await pixelOff(env, SHOP, { token: 't', F });
  assert.equal(r.deleted, false);
  const row = await lcRow(env, SHOP); assert.equal(row.enabled, 0, 'the key is off at once'); assert.equal(row.pixel_id, id, 'the id is kept for the next turn on');
  down = false;
  await pixelOn(env, SHOP, { token: 't', scopes: GOOD, actId: 'brand_a', F });
  assert.equal((await lcRow(env, SHOP)).pixel_id, id, 'turn on updates the same pixel');
  await pixelOff(env, SHOP, { token: 't', F });
  assert.equal((await lcRow(env, SHOP)).pixel_id, null, 'a confirmed delete clears it');
});
await ok('R2-1: only "No web pixel was found" reads as none; throttled or access denied is thrown and keeps the id', async () => {
  await pixelOn(env, SHOP, { token: 't', scopes: GOOD, actId: 'brand_a', F });
  const id = (await lcRow(env, SHOP)).pixel_id;
  for (const msg of ['Throttled', 'Access denied for webPixel field.']) {
    gqlErr = msg;
    await assert.rejects(readPixel(F, SHOP, 't'), e => e.message === msg);
    assert.equal((await pixelStatus(env, SHOP, { scopes: GOOD, token: 't', F })).on, true);
    assert.equal((await lcRow(env, SHOP)).pixel_id, id);
  }
  const r = await pixelOff(env, SHOP, { token: 't', F });
  assert.equal(r.deleted, false); assert.equal((await lcRow(env, SHOP)).pixel_id, id, 'pixelOff keeps the id');
  gqlErr = null;
  await pixelOn(env, SHOP, { token: 't', scopes: GOOD, actId: 'brand_a', F });
  assert.equal((await lcRow(env, SHOP)).pixel_id, id, 'no second webPixelCreate');
  await pixelOff(env, SHOP, { token: 't', F });
  assert.equal(await readPixel(F, SHOP, 't'), null, 'the not-found answer is none');
});
await ok('review 14: the theme embed counts as on only when seen in the last 24 hours', async () => {
  const now = Date.parse('2026-12-01T12:00:00Z');
  assert.equal(embedOn('2026-12-01 01:00:00', now), true); assert.equal(embedOn('2026-11-29 12:00:00', now), false); assert.equal(embedOn(null, now), false);
  db.exec(`UPDATE p_lc_shop SET embed_seen_at = datetime('now', '-3 days') WHERE shop = '${SHOP}'`);
  const s = await pixelStatus(env, SHOP, { scopes: GOOD });
  assert.equal(s.embed_on, false); assert.ok(s.embed_seen_at);
  assert.match(_test.page(KEY), /d\.embed_on\?'\. Theme embed: on\.'/);
});

/* ---- no button (2026-12-11): the pixel goes on by itself when the store allows the two scopes ---- */
const creates = () => calls.filter(c => /webPixelCreate/.test(c.query)).length;
await ok('pixelAuto: on only when the scopes CHANGE to granted; held before, no brand, no token or not granted = nothing; never throws', async () => {
  await pixelOff(env, SHOP, { token: 't', F }); delete pixels[SHOP];
  const before = creates();
  for (const o of [
    { had: GOOD, scopes: GOOD, actId: 'brand_a', token: 't' },                 // already held: someone may have switched it off
    { had: 'read_orders', scopes: 'read_orders,write_pixels', actId: 'brand_a', token: 't' },   // only one of the two
    { had: 'read_orders', scopes: GOOD, actId: null, token: 't' },             // store not matched to a brand
    { had: 'read_orders', scopes: GOOD, actId: 'brand_a', token: null },       // no working token
  ]) assert.equal((await pixelAuto(env, SHOP, { ...o, F })).skipped, true);
  assert.equal(creates(), before); assert.equal((await lcRow(env, SHOP)).enabled, 0);
  const r = await pixelAuto(env, SHOP, { had: 'read_orders', scopes: GOOD, actId: 'brand_a', token: 't', F });
  assert.equal(r.on, true); assert.equal(creates(), before + 1);
  const row = await lcRow(env, SHOP); assert.equal(row.enabled, 1); assert.equal(row.pixel_id, r.pixel_id);
  down = true;
  const bad = await pixelAuto(env, SHOP, { had: '', scopes: GOOD, actId: 'brand_a', token: 't', F });
  assert.equal(bad.on, false); assert.ok(bad.error, 'a Shopify failure is returned, not thrown');
  down = false;
});
await ok('pixelOn: a second turn-on racing the first (Shopify says the app already has a pixel) reads it back and updates it', async () => {
  await pixelOff(env, SHOP, { token: 't', F });
  /* The race: this caller saw "no pixel", the other caller made one, then this caller's create is refused. */
  pixels[SHOP] = { id: 'gid://shopify/WebPixel/900', settings: '{}' };
  let first = true;
  const R = async (url, init) => {
    const { query } = JSON.parse(init.body || '{}');
    if (first && /webPixel \{/.test(query)) { first = false; return Response.json({ errors: [{ message: 'No web pixel was found for this app.' }] }); }
    if (/webPixelCreate/.test(query)) return Response.json({ data: { webPixelCreate: { userErrors: [{ code: 'TAKEN', field: null, message: 'Web pixel is taken' }], webPixel: null } } });
    return F(url, init);
  };
  const r = await pixelOn(env, SHOP, { token: 't', scopes: GOOD, actId: 'brand_a', F: R });
  assert.equal(r.pixel_id, 'gid://shopify/WebPixel/900');
  const row = await lcRow(env, SHOP);
  assert.equal(JSON.parse(pixels[SHOP].settings).accountID, row.ingest_key, 'the pixel found carries this store\'s key');
  /* A create refused with no pixel there is still an error. */
  await pixelOff(env, SHOP, { token: 't', F });
  const Bad = async (url, init) => /webPixelCreate/.test(JSON.parse(init.body || '{}').query) ? Response.json({ data: { webPixelCreate: { userErrors: [{ code: 'X', message: 'Settings are not valid' }], webPixel: null } } }) : F(url, init);
  await assert.rejects(pixelOn(env, SHOP, { token: 't', scopes: GOOD, actId: 'brand_a', F: Bad }), /Settings are not valid/);
});
await ok('app/scopes_update webhook: granting the two scopes switches the pixel on with no button; a second delivery and a removal do nothing more', async () => {
  const { default: worker } = await import('./src/worker.js');
  await pixelOff(env, SHOP, { token: 't', F }); delete pixels[SHOP];
  db.exec(`UPDATE p_shopify SET scopes = 'read_orders', act_id = 'brand_a' WHERE shop = '${SHOP}'`);
  const hook = body => {
    const raw = JSON.stringify(body);
    return worker.fetch(new Request('https://w.dev/shopify/webhooks/app/scopes_update', { method: 'POST', body: raw, headers: {
      'X-Shopify-Topic': 'app/scopes_update', 'X-Shopify-Shop-Domain': SHOP, 'X-Shopify-Hmac-Sha256': crypto.createHmac('sha256', SECRET).update(raw).digest('base64') } }), env, { waitUntil() {} });
  };
  const real = globalThis.fetch; globalThis.fetch = F;
  try {
    const before = creates();
    assert.equal((await hook({ previous: ['read_orders'], current: GOOD.split(',') })).status, 200);
    const row = await lcRow(env, SHOP);
    assert.equal(row.enabled, 1); assert.ok(row.pixel_id, 'the pixel is on'); assert.equal(creates(), before + 1);
    assert.equal(db.prepare(`SELECT scopes FROM p_shopify WHERE shop = ?`).get(SHOP).scopes, GOOD);
    assert.equal((await hook({ previous: ['read_orders'], current: GOOD.split(',') })).status, 200);   // Shopify retried it
    assert.equal(creates(), before + 1, 'the retry updates the same pixel');
    /* Switched off by a person, then an unrelated scope change: stays off. */
    await pixelOff(env, SHOP, { token: 't', F });
    assert.equal((await hook({ previous: GOOD.split(','), current: [...GOOD.split(','), 'write_products'] })).status, 200);
    assert.equal((await lcRow(env, SHOP)).enabled, 0);
    /* A bad signature is still 401 and changes nothing. */
    const bad = await worker.fetch(new Request('https://w.dev/shopify/webhooks/app/scopes_update', { method: 'POST', body: '{}', headers: { 'X-Shopify-Topic': 'app/scopes_update', 'X-Shopify-Hmac-Sha256': 'nope' } }), env, { waitUntil() {} });
    assert.equal(bad.status, 401);
  } finally { globalThis.fetch = real; }
});
console.log(`\n${n}/14 passed`);
if (n !== 14) process.exit(1);
