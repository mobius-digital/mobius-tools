/* The Locus web pixel's rules (profit/extensions/locus-pixel/src/core.js), run offline: what leaves the shopper's
 * browser. Query trimming, the session rule, the consent matrix and the email hash flag.
 *   node test-lcpixel.mjs   (from profit/worker) */
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import {
  KEEP_KEYS, trimUrl, refOf, consentFrom, applyConsent, tagsKey, nextSession, SESSION_IDLE_MS, buildPayload, emailHash, emailFor,
  eventData, numId, tokenOf, newId, cookieString, readCookie, EVENTS,
} from '../extensions/locus-pixel/src/core.js';

let n = 0; const ok = async (name, fn) => { await fn(); n++; console.log('PASS ', name); };
const HREF = 'https://shop.example/products/wedge?utm_source=facebook&utm_medium=paid&utm_content=120200000000001&fbclid=IwAR1&tw_adid=120200000000001&lc_adid=120200000000001&_kx=SECRETTOKEN&email=jane%40example.com&variant=4455#top';
const ev = (over = {}) => ({ id: 'e1', name: 'page_viewed', timestamp: '2026-12-01T10:00:00.000Z', clientId: 'c-1',
  context: { document: { location: { href: HREF }, referrer: 'https://www.google.com/search?q=jane+doe' } }, data: {}, ...over });

await ok('query trimming keeps only KEEP_KEYS: _kx, an email and other keys never leave; referrer is host plus path', () => {
  const t = trimUrl(HREF);
  assert.equal(t.p, '/products/wedge');
  assert.deepEqual(Object.keys(t.q).sort(), ['fbclid', 'lc_adid', 'tw_adid', 'utm_content', 'utm_medium', 'utm_source']);
  const all = JSON.stringify(t);
  for (const bad of ['SECRETTOKEN', 'jane', 'example.com', 'variant', 'top']) assert.ok(!all.includes(bad), bad);
  assert.equal(refOf('https://www.google.com/search?q=jane+doe'), 'www.google.com/search');
  assert.equal(refOf(''), null); assert.equal(trimUrl('not a url').p, null);
  assert.equal(KEEP_KEYS.length, 20);
});
await ok('session rule: same session inside 30 minutes, new after 30 idle, new when campaign tags change, kept on a page with no tags', () => {
  let i = 0; const id = () => 's' + (++i);
  const a = nextSession(null, 1000, '', id); assert.equal(a.fresh, true); assert.equal(a.sid, 's1');
  const b = nextSession(a, 1000 + SESSION_IDLE_MS - 1, '', id); assert.equal(b.sid, 's1'); assert.equal(b.fresh, false);
  const c = nextSession(b, b.last + SESSION_IDLE_MS + 1, '', id); assert.equal(c.sid, 's2');
  const tags = tagsKey(trimUrl(HREF).q); assert.ok(tags.includes('utm_source=facebook'));
  const d = nextSession(c, c.last + 5, tags, id); assert.equal(d.sid, 's3', 'new tags start a new session');
  const e = nextSession(d, d.last + 5, tags, id); assert.equal(e.sid, 's3', 'the same tags keep it');
  const f = nextSession(e, e.last + 5, '', id); assert.equal(f.sid, 's3'); assert.equal(f.tags, tags, 'a page with no tags keeps the session and its tags');
  assert.equal(tagsKey({ utm_term: 'x' }), '', 'utm_term alone is not a campaign change');
});
await ok('consent matrix: no analytics = nothing; analytics without marketing = no click ids, no lc_ or tw_ keys; both = all kept', () => {
  const none = buildPayload(ev(), { key: 'k'.repeat(32), vid: 'v', sid: 's', consent: consentFrom({ analyticsProcessingAllowed: false, marketingAllowed: true }) });
  assert.equal(none, null);
  const a = buildPayload(ev(), { key: 'k'.repeat(32), vid: 'v', sid: 's', consent: consentFrom({ analyticsProcessingAllowed: true, marketingAllowed: false }) });
  assert.deepEqual(Object.keys(a.u.q).sort(), ['utm_content', 'utm_medium', 'utm_source']);
  assert.deepEqual(a.c, { a: 1, m: 0, s: 0 });
  const am = buildPayload(ev(), { key: 'k'.repeat(32), vid: 'v', sid: 's', consent: consentFrom({ analyticsProcessingAllowed: true, marketingAllowed: true, saleOfDataAllowed: true }) });
  assert.ok(am.u.q.fbclid && am.u.q.tw_adid && am.u.q.lc_adid); assert.deepEqual(am.c, { a: 1, m: 1, s: 1 });
  assert.equal(am.v, 1); assert.equal(am.n, 'page_viewed'); assert.equal(am.cid, 'c-1'); assert.equal(am.r, 'www.google.com/search');
  assert.deepEqual(applyConsent({ gclid: 'g', utm_source: 'x' }, { m: 0 }), { utm_source: 'x' });
  assert.equal(buildPayload(ev(), { vid: 'v', sid: 's', consent: { a: 1, m: 1 } }), null, 'no key = nothing');
});
await ok('email hash only with the flag: em=1 hashes the lowercased trimmed email, raw email never in the payload', async () => {
  const ck = ev({ name: 'checkout_completed', data: { checkout: { email: '  Jane@Example.COM ', token: 'abc123token', order: { id: 'gid://shopify/OrderIdentity/5001', customer: { id: 'gid://shopify/Customer/777' } }, totalPrice: { amount: '120.5' }, currencyCode: 'USD' } } });
  assert.equal(emailFor(ck, { em: '0' }), null); assert.equal(emailFor(ck, {}), null);
  const raw = emailFor(ck, { em: '1' }); assert.ok(raw);
  const h = await emailHash(raw, webcrypto.subtle);
  assert.equal(h, webcrypto.subtle ? Buffer.from(await webcrypto.subtle.digest('SHA-256', new TextEncoder().encode('jane@example.com'))).toString('hex') : null);
  const p = buildPayload(ck, { key: 'k'.repeat(32), vid: 'v', sid: 's', consent: { a: 1, m: 1, s: 1 }, eh: h });
  assert.equal(p.eh, h); assert.ok(!JSON.stringify(p).toLowerCase().includes('jane'));
  const off = buildPayload(ck, { key: 'k'.repeat(32), vid: 'v', sid: 's', consent: { a: 1, m: 1, s: 1 } });
  assert.equal(off.eh, undefined);
  assert.equal(p.d.order_id, '5001'); assert.equal(p.d.customer_id, '777'); assert.equal(p.d.checkout_token, 'abc123token'); assert.equal(p.d.value, 120.5);
});
await ok('event data: product, cart line and cart ids are numbers or tokens only', () => {
  const pv = eventData({ data: { productVariant: { id: 'gid://shopify/ProductVariant/22', price: { amount: 49, currencyCode: 'USD' }, product: { id: 'gid://shopify/Product/11' } } } });
  assert.equal(pv.product_id, '11'); assert.equal(pv.variant_id, '22'); assert.equal(pv.value, 49); assert.equal(pv.currency, 'USD');
  const cl = eventData({ data: { cartLine: { merchandise: { id: 'gid://shopify/ProductVariant/23', product: { id: 'gid://shopify/Product/12' } }, cost: { totalAmount: { amount: '98', currencyCode: 'USD' } } } } });
  assert.equal(cl.variant_id, '23'); assert.equal(cl.value, 98);
  assert.equal(eventData({ data: { cart: { id: 'gid://shopify/Cart/c1-abcdef123?key=secret' } } }).cart_token, 'c1-abcdef123');
  assert.equal(numId('jane@example.com'), null); assert.equal(tokenOf('a b'), null);
  assert.match(newId(b => webcrypto.getRandomValues(b)), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.match(cookieString('_lc_vid', 'abc', 365, 0), /^_lc_vid=abc; expires=.*1971.*; path=\/; SameSite=Lax$/);
  assert.equal(readCookie('a=1; _lc_vid=xyz; b=2', '_lc_vid'), 'xyz'); assert.equal(readCookie('', '_lc_vid'), null);
  assert.equal(EVENTS.length, 11);
});
await ok('index.js subscribes every event in EVENTS and checks consent before sending', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../extensions/locus-pixel/src/index.js', import.meta.url), 'utf8');
  assert.match(src, /for \(const name of EVENTS\) analytics\.subscribe/);
  assert.match(src, /customerPrivacy\.subscribe\('visitorConsentCollected'/);
  assert.match(src, /if \(!consent\.a\) return;/);
  assert.match(src, /'content-type': 'text\/plain'/);
  const toml = readFileSync(new URL('../extensions/locus-pixel/shopify.extension.toml', import.meta.url), 'utf8');
  assert.match(toml, /^type = "web_pixel_extension"$/m); assert.match(toml, /^runtime_context = "strict"$/m);
  assert.match(toml, /\[customer_privacy\]\s+analytics = true\s+marketing = true\s+preferences = false\s+sale_of_data = "enabled"/);
  for (const f of ['accountID', 'endpoint', 'em']) assert.match(toml, new RegExp(`\\[settings\\.fields\\.${f}\\]\\s+name = "[^"]+"\\s+description = "[^"]+"\\s+type = "single_line_text_field"`));
  const embed = readFileSync(new URL('../extensions/locus-embed/assets/locus-embed.js', import.meta.url));
  assert.ok(embed.length < 2048, 'the embed script stays under 2 KB');
  const block = readFileSync(new URL('../extensions/locus-embed/blocks/locus-embed.liquid', import.meta.url), 'utf8');
  assert.match(block, /"target": "head"/); assert.match(block, /"javascript": "locus-embed.js"/);
});
console.log(`\n${n}/6 passed`);
if (n !== 6) process.exit(1);
