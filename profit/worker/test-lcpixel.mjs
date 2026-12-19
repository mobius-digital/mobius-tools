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
  /* the store's own site is no referrer (page to page, or back from its account pages) */
  assert.equal(refOf('https://bonkgolf.com/collections/all', 'https://www.bonkgolf.com/products/x'), null);
  assert.equal(refOf('https://account.bonkgolf.com/orders', 'https://bonkgolf.com/'), null);
  assert.equal(refOf('https://l.instagram.com/', 'https://bonkgolf.com/'), 'l.instagram.com/');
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
/* ---- index.js itself, run against a fake Web Pixels sandbox (review findings 5, 6 and 15) ---- */
const { readFileSync, writeFileSync, mkdtempSync } = await import('node:fs');
const { tmpdir } = await import('node:os');
const { join } = await import('node:path');
const { pathToFileURL } = await import('node:url');
const coreUrl = new URL('../extensions/locus-pixel/src/core.js', import.meta.url).href;
const indexSrc = readFileSync(new URL('../extensions/locus-pixel/src/index.js', import.meta.url), 'utf8')
  .replace(`import { register } from '@shopify/web-pixels-extension';`, 'const register = globalThis.__lcRegister;')
  .replace(`from './core.js'`, `from ${JSON.stringify(coreUrl)}`);
const harnessDir = mkdtempSync(join(tmpdir(), 'lcpixel-'));
let loads = 0;
/** Load the pixel in one "tab". jar = the cookie jar (shared across tabs of one browser); storage: 'ok' | 'reject'. */
async function tab(jar, { storage = 'ok', posts }) {
  const mem = new Map(), session = new Map();
  const area = m => storage === 'reject'
    ? { getItem: () => Promise.reject(new Error('blocked')), setItem: () => Promise.reject(new Error('blocked')) }
    : { getItem: async k => (m.has(k) ? m.get(k) : null), setItem: async (k, v) => { m.set(k, String(v)); } };
  const browser = {
    cookie: { get: async name => jar.get(name) ?? '', set: async str => { const [nv] = str.split(';'); const i = nv.indexOf('='); jar.set(nv.slice(0, i), nv.slice(i + 1)); return str; } },
    localStorage: area(mem), sessionStorage: area(session),
  };
  const subs = {};
  globalThis.__lcRegister = fn => fn({ analytics: { subscribe: (n2, cb) => { subs[n2] = cb; } }, browser, init: { customerPrivacy: { analyticsProcessingAllowed: true, marketingAllowed: true } },
    settings: { accountID: 'k'.repeat(32), endpoint: 'https://track.example', em: '0' }, customerPrivacy: { subscribe() {} } });
  const file = join(harnessDir, `index-${++loads}.mjs`);
  writeFileSync(file, indexSrc);
  globalThis.fetch = async (url, init) => { posts.push(JSON.parse(init.body)); return new Response(null, { status: 204 }); };
  await import(pathToFileURL(file).href);
  return async (name, href = 'https://shop.example/products/wedge') => {
    subs[name]({ id: 'e' + Math.random(), name, timestamp: new Date().toISOString(), clientId: 'c', context: { document: { location: { href }, referrer: '' } }, data: {} });
    await new Promise(r => setTimeout(r, 30));
  };
}
const realFetch = globalThis.fetch;
await ok('review 5: storage that rejects does not drop events; every event still goes, with one visitor id and one session', async () => {
  const posts = [], jar = new Map();
  const fire = await tab(jar, { storage: 'reject', posts });
  await fire('page_viewed'); await fire('product_viewed'); await fire('product_added_to_cart');
  assert.equal(posts.length, 3);
  assert.equal(new Set(posts.map(p => p.vid)).size, 1); assert.equal(new Set(posts.map(p => p.sid)).size, 1);
});
await ok('review 6: a new tab (fresh sessionStorage, same cookies) keeps the session; the embed still finds _lc_sid', async () => {
  const posts = [], jar = new Map();
  const one = await tab(jar, { posts });
  await one('page_viewed', 'https://shop.example/?utm_source=facebook&utm_medium=paid');
  const two = await tab(jar, { posts });
  await two('product_viewed', 'https://shop.example/products/wedge');
  assert.equal(posts.length, 2); assert.equal(posts[1].sid, posts[0].sid, 'same session across tabs');
  assert.equal(posts[1].vid, posts[0].vid);
  assert.equal(jar.get('_lc_sid'), posts[0].sid);
  // even with storage refused in the new tab the cookie carries the session
  const three = await tab(jar, { storage: 'reject', posts });
  await three('cart_viewed');
  assert.equal(posts[2].sid, posts[0].sid);
  // review 16: the embed writes the cart under the store's market root (/en-ca/cart/update.js), not always /cart
  assert.match(readFileSync(new URL('../extensions/locus-embed/assets/locus-embed.js', import.meta.url), 'utf8'), /fetch\(\(S\.routes&&S\.routes\.root\|\|'\/'\)\+'cart\/update\.js'/);
});
/* ---- the theme embed itself, run in a fake storefront page (2026-12-11: it never started on live stores) ---- */
const { runInNewContext } = await import('node:vm');
const embedSrc = readFileSync(new URL('../extensions/locus-embed/assets/locus-embed.js', import.meta.url), 'utf8');
/** One page load. cp: 'ready' (customerPrivacy already on the page) | 'late' (arrives with loadFeatures) | 'none';
 *  lf: what loadFeatures answers ('ok' | an error text | 'missing'); allow: analytics consent; session: the tab's
 *  sessionStorage (pass one page's to the next for a second page load in the same tab). Like Shopify, a cart write
 *  with no cart cookie makes a cart and sets the cookie when the answer arrives. */
let cartN = 0; const tick = () => new Promise(r => setTimeout(r, 0));
function page({ cp = 'ready', lf = 'ok', allow = true, search = '?utm_source=facebook&fbclid=IwAR1&email=jane%40example.com', jar = new Map(), session = null } = {}) {
  const posts = [], timers = [], listeners = {}, privacy = { analyticsProcessingAllowed: () => allow, marketingAllowed: () => true };
  const Shopify = { routes: { root: '/en-ca/' } };
  if (cp === 'ready') Shopify.customerPrivacy = privacy;
  if (lf !== 'missing') Shopify.loadFeatures = (list, cb) => { Shopify.asked = list; if (cp === 'late') Shopify.customerPrivacy = privacy; cb(lf === 'ok' ? undefined : new Error(lf)); };
  const store = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); } }; };
  const document = { addEventListener: (n2, fn) => { listeners[n2] = fn; },
    get cookie() { return [...jar].map(([k, v]) => `${k}=${v}`).join('; '); },
    set cookie(s) { const nv = s.split(';')[0], i = nv.indexOf('='); jar.set(nv.slice(0, i), nv.slice(i + 1)); } };
  session = session || store();
  const window = { Shopify, localStorage: store(), sessionStorage: session, crypto: { randomUUID: () => 'vid-1' } };
  runInNewContext(embedSrc, { window, document, location: { search }, crypto: window.crypto, URLSearchParams,
    setTimeout: fn => { timers.push(fn); }, fetch: (url, init) => { posts.push({ url, body: JSON.parse(init.body) });
      return Promise.resolve().then(() => { if (!jar.has('cart')) jar.set('cart', 'cart-' + (++cartN)); return {}; }); } });
  return { jar, posts, timers, listeners, Shopify, session, allowNow: () => { allow = true; } };
}
await ok('embed: Shopify answers "already loaded at version 1.0" and the embed still starts (first-touch cookie, cart attribute)', async () => {
  const p = page({ cp: 'late', lf: 'consent-tracking-api@0.1 has already been loaded at version 1.0' });
  assert.equal(p.jar.get('_lc_vid'), 'vid-1');
  const ft = JSON.parse(decodeURIComponent(p.jar.get('_lc_ft')));
  assert.deepEqual(ft.q, { utm_source: 'facebook', fbclid: 'IwAR1' }, 'only KEEP_KEYS, never the email');
  assert.equal(p.posts.length, 1); assert.equal(p.posts[0].url, '/en-ca/cart/update.js');
  assert.deepEqual(p.posts[0].body, { attributes: { _lc_vid: 'vid-1' } });
  assert.equal(typeof p.listeners.visitorConsentCollected, 'function'); assert.equal(p.timers.length, 1);
});
await ok('embed: customerPrivacy already on the page starts at once, without asking loadFeatures; a clean load still works', async () => {
  const a = page({ cp: 'ready', lf: 'boom' });
  assert.equal(a.Shopify.asked, undefined); assert.ok(a.jar.get('_lc_ft')); assert.equal(a.posts.length, 1);
  const b = page({ cp: 'ready', lf: 'missing' });
  assert.ok(b.jar.get('_lc_ft'), 'no loadFeatures on the page at all');
  const c = page({ cp: 'late', lf: 'ok' });
  assert.deepEqual(JSON.parse(JSON.stringify(c.Shopify.asked)), [{ name: 'consent-tracking-api', version: '0.1' }]);
  assert.ok(c.jar.get('_lc_ft')); assert.equal(c.posts.length, 1);
  /* the pixel's session id rides on the cart too, and a second run in the same page writes nothing twice */
  const d = page({ jar: new Map([['_lc_vid', 'v9'], ['_lc_sid', 's9']]) });
  assert.deepEqual(d.posts[0].body, { attributes: { _lc_vid: 'v9', _lc_sid: 's9' } });
  d.timers[0](); assert.equal(d.posts.length, 1, 'while the first write is on its way');
  await tick(); d.timers[0](); d.listeners.visitorConsentCollected(); assert.equal(d.posts.length, 1, 'and after it landed');
});
await ok('embed: a new cart gets the ids again (another script made its own cart on the first visit; the next page; the next cart)', async () => {
  /* 2026-12-11, darteegolf.com: our first write and Triple Whale's both made a cart, Triple Whale's won the cookie,
   * and the ids sat on a cart nobody used. The 3 second retry now sees the other cart and writes again, once. */
  const p = page();
  await tick(); assert.equal(p.posts.length, 1); const ours = p.jar.get('cart'); assert.ok(ours);
  p.jar.set('cart', 'someone-elses-cart');
  p.timers[0](); assert.equal(p.posts.length, 2); assert.deepEqual(p.posts[1].body, { attributes: { _lc_vid: 'vid-1' } });
  await tick(); p.listeners.visitorConsentCollected(); assert.equal(p.posts.length, 2, 'once per cart');
  /* next page in the same tab, same cart: nothing; after the cart was replaced (an order, a cleared cart): again */
  const q = page({ jar: p.jar, session: p.session });
  await tick(); assert.equal(q.posts.length, 0);
  p.jar.set('cart', 'cart-after-the-order');
  const r = page({ jar: p.jar, session: p.session });
  await tick(); assert.equal(r.posts.length, 1);
});
await ok('embed: consent is still the gate (nothing without analytics consent; it starts when consent arrives; nothing with no consent API)', async () => {
  const p = page({ cp: 'late', lf: 'already loaded', allow: false });
  assert.equal(p.jar.size, 0); assert.equal(p.posts.length, 0);
  p.timers[0](); assert.equal(p.jar.size, 0, 'the 3 second retry does not skip consent');
  p.allowNow(); p.listeners.visitorConsentCollected();
  assert.equal(p.jar.get('_lc_vid'), 'vid-1'); assert.equal(p.posts.length, 1);
  const q = page({ cp: 'none', lf: 'network' });
  assert.equal(q.jar.size, 0); assert.equal(q.posts.length, 0);
  q.timers[0](); assert.equal(q.jar.size, 0);
});
await ok('review 15: cookie.get(name) is used as the value (a value with "=" in it is not lost)', async () => {
  const posts = [], jar = new Map([['_lc_vid', 'abc=def']]);
  const fire = await tab(jar, { posts });
  await fire('page_viewed');
  assert.equal(posts[0].vid, 'abc=def');
  const { parseState, pickSession } = await import('../extensions/locus-pixel/src/core.js');
  assert.equal(parseState('nope'), null); assert.equal(parseState('{"sid":"a b","last":1}'), null);
  assert.deepEqual(pickSession({ sid: 'a', last: 1 }, { sid: 'b', last: 2 }), { sid: 'b', last: 2 });
});
globalThis.fetch = realFetch;
console.log(`\n${n}/13 passed`);
if (n !== 13) process.exit(1);
