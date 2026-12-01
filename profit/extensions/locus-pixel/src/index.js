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
  EVENTS, VID_COOKIE, SID_COOKIE, SS_COOKIE, FT_COOKIE, consentFrom, trimUrl, tagsKey, nextSession, buildPayload, newId, cookieString,
  parseState, pickSession, emailFor, emailHash,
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

  /* Every browser call is a Promise that can reject (storage blocked, cookies off): each one is caught here, so a
     refusal reads as "nothing stored" and never rejects the caller. cookie.get(name) returns that cookie's value. */
  const cookie = async name => {
    try { const v = await browser.cookie.get(name); if (!v) return null; try { return decodeURIComponent(v); } catch { return v; } } catch { return null; }
  };
  const setCookie = async (name, value, days) => { try { await browser.cookie.set(cookieString(name, value, days)); } catch { /* refused */ } };
  const store = async (area, op, k, v) => {
    try { return op === 'get' ? await browser[area].getItem(k) : await browser[area].setItem(k, v); } catch { return null; }
  };

  /* The visitor id: the embed's first-party cookie, else localStorage, else a new one. Refreshed for a year. A failure
     clears the cache, so the next event tries again instead of every event on the page being dropped. */
  let vidP = null;
  const visitor = () => (vidP ||= (async () => {
    const vid = (await cookie(VID_COOKIE)) || (await store('localStorage', 'get', VID_COOKIE)) || newId(rand);
    await setCookie(VID_COOKIE, vid, 365);
    await store('localStorage', 'set', VID_COOKIE, vid);
    return vid;
  })().catch(() => { vidP = null; return newId(rand); }));

  /* The session, one event at a time (two quick events cannot both start one). State is read from the tab's
     sessionStorage AND the _lc_ss cookie (whichever was used last), and written to both, so a product opened in a new
     tab keeps its session. If both refuse, `mem` keeps one session for the life of this page. */
  let chain = Promise.resolve(), mem = null;
  const session = tags => (chain = chain.then(async () => {
    const prev = pickSession(pickSession(parseState(await store('sessionStorage', 'get', '_lc_s')), parseState(await cookie(SS_COOKIE))), mem);
    const s = nextSession(prev, Date.now(), tags, () => newId(rand));
    mem = { sid: s.sid, last: s.last, tags: s.tags };
    const json = JSON.stringify(mem);
    await store('sessionStorage', 'set', '_lc_s', json);
    await setCookie(SS_COOKIE, json, 1);
    await setCookie(SID_COOKIE, s.sid, 1);
    return s.sid;
  }).catch(() => (mem ? mem.sid : (mem = { sid: newId(rand), last: Date.now(), tags: '' }).sid)));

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
