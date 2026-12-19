/**
 * LOCUS WEB PIXEL, the pure part (2026-12-01, own tracking PR 2). No Shopify import, no browser global: every
 * function here takes what it needs, so node tests (profit/worker/test-lcpixel.mjs) run it as is. index.js wires it
 * to the Web Pixels API.
 *
 * What leaves the shopper's browser, and nothing more:
 *   - the page path plus ONLY the KEEP_KEYS query keys (a Klaviyo `_kx`, an email in a link or any other key never
 *     leaves), and the referrer as host plus path with no query;
 *   - our own visitor id (vid) and session id (sid), Shopify's clientId, the event name, id and time;
 *   - product, variant, cart, checkout, order and numeric customer ids, and money;
 *   - the consent flags the shopper gave. No analytics consent = nothing is sent at all. Analytics yes but marketing
 *     no = the event goes without ad click ids and without the lc_* and tw_* keys;
 *   - an email hash ONLY when the store's `em` setting is '1' (off by default, decision D7). The hash is made here, so
 *     the raw email never leaves the browser. Reading checkout.email also needs read_customer_email (Level 2 access).
 */

/** The query keys kept from a page address. MUST equal KEEP_KEYS in track/worker/src/tags.js and the list in
 *  locus-embed.js (test-tags.mjs reads all three files). */
export const KEEP_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'lc_src', 'lc_adid', 'lc_asid',
  'lc_cid', 'lc_pl', 'lc_nw', 'lc_dev', 'tw_source', 'tw_adid', 'fbclid', 'gclid', 'gbraid', 'wbraid', 'ttclid', 'msclkid'];

/** Keys that are marketing data: dropped when the shopper allowed analytics but not marketing. */
export const MARKETING_KEYS = ['lc_src', 'lc_adid', 'lc_asid', 'lc_cid', 'lc_pl', 'lc_nw', 'lc_dev', 'tw_source', 'tw_adid',
  'fbclid', 'gclid', 'gbraid', 'wbraid', 'ttclid', 'msclkid'];

/** Keys whose change starts a new session (Triple Whale's rule, kept for parity): the campaign tags and click ids. */
const SESSION_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'lc_adid', 'tw_adid', 'fbclid', 'gclid', 'gbraid', 'wbraid', 'ttclid', 'msclkid'];

export const SESSION_IDLE_MS = 30 * 60 * 1000;
export const VID_COOKIE = '_lc_vid';
export const SID_COOKIE = '_lc_sid';
export const FT_COOKIE = '_lc_ft';
/** The session state { sid, last, tags } as a cookie too, so a new tab, or a browser that refuses sessionStorage,
 *  keeps the same session (the plan: sessionStorage plus cookie). _lc_sid stays the bare id the embed reads. */
export const SS_COOKIE = '_lc_ss';

/** A stored session state, or null for anything that is not one. */
export function parseState(text) {
  try {
    const s = JSON.parse(text || 'null');
    return s && typeof s.sid === 'string' && /^[\w-]{1,64}$/.test(s.sid) && Number.isFinite(+s.last) ? { sid: s.sid, last: +s.last, tags: String(s.tags || '') } : null;
  } catch { return null; }
}
/** Of the tab's state and the cookie's, the one used last (a new tab has only the cookie). */
export function pickSession(a, b) {
  if (!a) return b || null;
  if (!b) return a;
  return b.last > a.last ? b : a;
}

/** The events the pixel subscribes to (names from shopify.dev/docs/api/web-pixels-api/standard-events). */
export const EVENTS = ['page_viewed', 'product_viewed', 'collection_viewed', 'search_submitted', 'product_added_to_cart', 'cart_viewed',
  'checkout_started', 'checkout_contact_info_submitted', 'checkout_shipping_info_submitted', 'payment_info_submitted', 'checkout_completed'];

const MAX_VAL = 200;
const clip = (v, n = MAX_VAL) => (v == null ? null : String(v).slice(0, n));

/** A page address -> { p: path, q: { kept keys } }. Anything unparseable gives { p: null, q: {} }. */
export function trimUrl(href) {
  let u;
  try { u = new URL(String(href || '')); } catch { return { p: null, q: {} }; }
  const q = {};
  for (const k of KEEP_KEYS) {
    const v = u.searchParams.get(k);
    if (v != null && v !== '') q[k] = clip(v);
  }
  return { p: clip(u.pathname, 300), q };
}

/** The referrer as host plus path, never its query or fragment. Empty or unparseable = null. */
/** The site part of a host: www. off, the last two labels (shop.bonkgolf.com and bonkgolf.com are one site). */
const siteOf = h => String(h || '').toLowerCase().replace(/^www\./, '').split('.').slice(-2).join('.');

/** The referrer as host+path, or null when it is the store's own site (2026-12-18: a visit from page to page of the
    store, or back from its account or checkout pages, was counted as a referral and took credit from the real source). */
export function refOf(referrer, pageHref) {
  if (!referrer) return null;
  try {
    const u = new URL(String(referrer));
    if (pageHref) { try { if (siteOf(new URL(String(pageHref)).host) === siteOf(u.host)) return null; } catch { /* no page: keep it */ } }
    return clip(u.host + u.pathname, 300);
  } catch { return null; }
}

/** Consent flags from a Shopify customerPrivacy object (init.customerPrivacy or the visitorConsentCollected event). */
export function consentFrom(cp) {
  const c = cp || {};
  return { a: c.analyticsProcessingAllowed ? 1 : 0, m: c.marketingAllowed ? 1 : 0, s: c.saleOfDataAllowed ? 1 : 0 };
}

/** The kept keys, minus the marketing ones when marketing is not allowed. */
export function applyConsent(q, c) {
  if (c && c.m) return { ...q };
  const out = {};
  for (const [k, v] of Object.entries(q || {})) if (!MARKETING_KEYS.includes(k)) out[k] = v;
  return out;
}

/** The campaign signature of a page's tags: '' when the page carries none. */
export function tagsKey(q) {
  return SESSION_KEYS.filter(k => q && q[k]).map(k => k + '=' + q[k]).join('&');
}

/**
 * The session rule. prev = { sid, last, tags } or null. A new session starts when there is none, after 30 minutes
 * idle, or when the page carries campaign tags that differ from the session's (a page with no tags keeps the session).
 * Returns { sid, last, tags, fresh }.
 */
export function nextSession(prev, now, tags, newId) {
  const stale = !prev || !prev.sid || !(now - (+prev.last || 0) <= SESSION_IDLE_MS);
  const moved = !!tags && !!prev && tags !== prev.tags;
  if (stale || moved) return { sid: newId(), last: now, tags: tags || '', fresh: true };
  return { sid: prev.sid, last: now, tags: prev.tags || '', fresh: false };
}

/** The numeric part of a Shopify id ("gid://shopify/Product/123" -> "123"); null for anything else. */
export function numId(v) {
  const s = String(v ?? '').replace(/^gid:\/\/shopify\/\w+\//, '').replace(/\?.*$/, '');
  return /^\d{1,20}$/.test(s) ? s : null;
}
/** A cart or checkout token: the last path part of a gid, without its ?key=. */
export function tokenOf(v) {
  if (!v) return null;
  const s = String(v).replace(/^gid:\/\/shopify\/\w+\//, '').replace(/\?.*$/, '');
  return /^[A-Za-z0-9_-]{6,120}$/.test(s) ? s : null;
}
const money = m => (m && m.amount != null && Number.isFinite(+m.amount) ? +m.amount : null);

/** The event's business fields (event.data shapes from shopify.dev/docs/api/web-pixels-api/standard-events). */
export function eventData(event, init) {
  const d = (event && event.data) || {};
  const out = { product_id: null, variant_id: null, value: null, currency: null, cart_token: null, checkout_token: null, order_id: null, customer_id: null };
  const pv = d.productVariant;
  if (pv) { out.product_id = numId(pv.product && pv.product.id); out.variant_id = numId(pv.id); out.value = money(pv.price); out.currency = clip(pv.price && pv.price.currencyCode, 3); }
  const cl = d.cartLine;
  if (cl) {
    const m = cl.merchandise || {};
    out.product_id = numId(m.product && m.product.id); out.variant_id = numId(m.id);
    out.value = money(cl.cost && cl.cost.totalAmount); out.currency = clip(cl.cost && cl.cost.totalAmount && cl.cost.totalAmount.currencyCode, 3);
  }
  const cart = d.cart || (init && init.data && init.data.cart);
  if (cart) out.cart_token = tokenOf(cart.id);
  const ck = d.checkout;
  if (ck) {
    out.checkout_token = tokenOf(ck.token);
    out.value = money(ck.totalPrice); out.currency = clip(ck.currencyCode, 3);
    if (ck.order) { out.order_id = numId(ck.order.id); out.customer_id = numId(ck.order.customer && ck.order.customer.id); }
  }
  if (!out.customer_id && init && init.data && init.data.customer) out.customer_id = numId(init.data.customer.id);
  return out;
}

/** SHA-256 hex of the lowercased, trimmed email, made in the browser. subtle = crypto.subtle. */
export async function emailHash(email, subtle) {
  const e = String(email || '').trim().toLowerCase();
  if (!e || !e.includes('@') || !subtle) return null;
  const buf = await subtle.digest('SHA-256', new TextEncoder().encode(e));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

/** The email to hash, only when the store's flag is on and the event carries one. */
export const emailFor = (event, settings) => (settings && settings.em === '1' && event && event.data && event.data.checkout && event.data.checkout.email) || null;

/**
 * The payload (v1) for one event, or null when nothing may be sent (no analytics consent, or no key).
 * ctx = { key, vid, sid, consent: {a,m,s}, init, eh }
 */
export function buildPayload(event, ctx) {
  const c = ctx.consent || { a: 0, m: 0, s: 0 };
  if (!c.a || !ctx.key || !event || !event.name) return null;
  const doc = (event.context && event.context.document) || {};
  const loc = trimUrl(doc.location && doc.location.href);
  const p = {
    v: 1, k: ctx.key, id: clip(event.id, 100), n: event.name, t: event.timestamp || null, cid: clip(event.clientId, 100),
    vid: ctx.vid, sid: ctx.sid, u: { p: loc.p, q: applyConsent(loc.q, c) }, r: refOf(doc.referrer, doc.location && doc.location.href),
    c: { a: c.a, m: c.m, s: c.s }, d: eventData(event, ctx.init),
  };
  if (ctx.ft) p.e = 1;
  if (ctx.eh && /^[0-9a-f]{64}$/.test(ctx.eh)) p.eh = ctx.eh;
  return p;
}

/** A random id (uuid v4 shape). rand = crypto.getRandomValues. */
export function newId(rand) {
  const b = new Uint8Array(16);
  if (rand) rand(b); else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** A cookie string for browser.cookie.set (format from shopify.dev/docs/api/web-pixels-api/standard-api/browser). */
export function cookieString(name, value, days, now = Date.now()) {
  return `${name}=${encodeURIComponent(value)}; expires=${new Date(now + days * 864e5).toUTCString()}; path=/; SameSite=Lax`;
}

/** A cookie's value from the whole cookie string browser.cookie.get() gives, or from a single value. */
export function readCookie(all, name) {
  const m = String(all || '').match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)'));
  if (!m) return null;
  try { return decodeURIComponent(m[1]) || null; } catch { return null; }
}
