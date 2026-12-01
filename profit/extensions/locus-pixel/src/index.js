/**
 * LOCUS WEB PIXEL (2026-12-01). Runs in Shopify's strict sandbox on every storefront and checkout page of a store that
 * turned it on (profit/worker/src/shoppixel.js, webPixelCreate). The rules live in core.js; this file only wires them
 * to the Web Pixels API:
 *   register(({ analytics, browser, init, settings, customerPrivacy }) => ...)
 *     shopify.dev/docs/api/web-pixels-api/standard-api
 *   browser.cookie.get(name) / .set('name=value; expires=...'), browser.localStorage / browser.sessionStorage, all
 *     async and run in the top frame: shopify.dev/docs/api/web-pixels-api/standard-api/browser
 *   init.customerPrivacy { analyticsProcessingAllowed, marketingAllowed, preferencesProcessingAllowed,
 *     saleOfDataAllowed } and customerPrivacy.subscribe('visitorConsentCollected', e => e.customerPrivacy):
 *     shopify.dev/docs/api/web-pixels-api/standard-api/customerprivacy
 * The toml's [customer_privacy] block already keeps Shopify from loading the pixel without analytics and marketing
 * consent; the checks here are a second lock and decide what each event may carry.
 */
import { register } from '@shopify/web-pixels-extension';
import {
  EVENTS, VID_COOKIE, SID_COOKIE, FT_COOKIE, consentFrom, trimUrl, tagsKey, nextSession, buildPayload, newId, cookieString,
  readCookie, emailFor, emailHash,
} from './core.js';

register(({ analytics, browser, init, settings, customerPrivacy }) => {
  const key = settings && settings.accountID;
  const endpoint = String((settings && settings.endpoint) || '').replace(/\/+$/, '');
  if (!key || !/^https:\/\//.test(endpoint)) return;
  let consent = consentFrom(init && init.customerPrivacy);
  if (customerPrivacy && customerPrivacy.subscribe) {
    customerPrivacy.subscribe('visitorConsentCollected', e => { consent = consentFrom(e && e.customerPrivacy); });
  }
  const rand = typeof crypto !== 'undefined' && crypto.getRandomValues ? b => crypto.getRandomValues(b) : null;
  const subtle = typeof crypto !== 'undefined' ? crypto.subtle : null;

  const cookie = async name => {
    try { const v = await browser.cookie.get(name); return v && v.includes('=') ? readCookie(v, name) : (v || null); } catch { return null; }
  };
  const store = (area, op, k, v) => { try { return op === 'get' ? browser[area].getItem(k) : browser[area].setItem(k, v); } catch { return null; } };

  /* The visitor id: the embed's first-party cookie, else localStorage, else a new one. Refreshed for a year. */
  let vidP = null;
  const visitor = () => (vidP ||= (async () => {
    const vid = (await cookie(VID_COOKIE)) || (await store('localStorage', 'get', VID_COOKIE)) || newId(rand);
    await browser.cookie.set(cookieString(VID_COOKIE, vid, 365)).catch(() => {});
    await store('localStorage', 'set', VID_COOKIE, vid);
    return vid;
  })());

  /* One event at a time, so two quick events cannot both start a session. */
  let chain = Promise.resolve();
  const session = tags => (chain = chain.then(async () => {
    let prev = null;
    try { prev = JSON.parse((await store('sessionStorage', 'get', '_lc_s')) || 'null'); } catch { prev = null; }
    const now = Date.now();
    const s = nextSession(prev, now, tags, () => newId(rand));
    await store('sessionStorage', 'set', '_lc_s', JSON.stringify({ sid: s.sid, last: s.last, tags: s.tags }));
    if (s.fresh || !prev) await browser.cookie.set(cookieString(SID_COOKIE, s.sid, 1)).catch(() => {});
    return s.sid;
  }).catch(() => newId(rand)));

  const send = async event => {
    if (!consent.a) return;
    const href = event && event.context && event.context.document && event.context.document.location && event.context.document.location.href;
    const tags = tagsKey(trimUrl(href).q);
    const [vid, sid, ft] = await Promise.all([visitor(), session(tags), cookie(FT_COOKIE)]);
    const email = emailFor(event, settings);
    const eh = email ? await emailHash(email, subtle).catch(() => null) : null;
    const body = buildPayload(event, { key, vid, sid, consent, init, eh, ft: !!ft });
    if (!body) return;
    /* text/plain keeps this a simple request (no CORS preflight). */
    fetch(endpoint + '/e', { method: 'POST', keepalive: true, headers: { 'content-type': 'text/plain' }, body: JSON.stringify(body) }).catch(() => {});
  };

  for (const name of EVENTS) analytics.subscribe(name, e => { send(e).catch(() => {}); });
});
