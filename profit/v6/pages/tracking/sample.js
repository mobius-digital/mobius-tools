/* Tracking in the sample world: made up brands and ads, answers shaped like account-health adtags.js and profit
   attr.js. Nothing leaves
   the browser: write.js answers { ok: true, sample: true } in sample mode and reads.js turns that into these answers. */

import { WARNING } from './model.js';

const AT = '2026-12-01T09:30:00.000Z';
const snap = (live, standard, legacy, partial, untagged, google = 'none', tiktok = false) => ({ at: AT, meta: { live, standard, legacy, partial, untagged }, google: { state: google, overrides: google === 'ok' ? 1 : 0 }, tiktok: { connected: tiktok, untagged: null } });

export function sampleOverview() {
  return { brands: [
    { act: 'brand_northlake_golf', name: 'Northlake Golf', meta_act: 'act_100', snapshot: snap(42, 6, 28, 5, 3, 'none'), google_ok: false },
    { act: 'brand_copper_kettle_pets', name: 'Copper Kettle Pets', meta_act: 'act_200', snapshot: snap(18, 2, 14, 1, 1, 'other'), google_ok: false },
    { act: 'brand_summit_sticks', name: 'Summit Sticks', meta_act: 'act_300', snapshot: snap(9, 9, 0, 0, 0, 'ok', true), google_ok: true },
  ] };
}

const ADS = [
  ['9100001', 'Spring drop | Still 1', 'New people', 'untagged'], ['9100002', 'Spring drop | Still 2', 'New people', 'untagged'],
  ['9100003', 'Founder video', 'New people', 'partial'], ['9100004', 'Review carousel', 'Past buyers', 'partial'],
  ['9100005', 'Gift guide | UGC', 'Past buyers', 'untagged'], ['9100006', 'Creator 12 | Hook A', 'Creators', 'legacy'],
  ['9100007', 'Creator 12 | Hook B', 'Creators', 'legacy'], ['9100008', 'Best seller | Still', 'New people', 'standard'],
];
export function sampleBrand(act) {
  const rows = ADS.map(([id, name, adset, state]) => ({ id, name, adset, adset_id: 'set_' + adset.replace(/\W+/g, '').toLowerCase(), state }));
  const c = s => rows.filter(r => r.state === s).length;
  return { act, at: AT, cached: false, google_ok: false,
    meta: { connected: true, rows, counts: { live: rows.length, standard: c('standard'), legacy: c('legacy'), partial: c('partial'), untagged: c('untagged') } },
    google: { connected: true, state: 'none', suffix: '', overrides: [{ id: '11', name: 'Brand search', type: 'SEARCH', suffix: 'utm_source=old' }], feed: [{ id: '12', name: 'Performance Max', type: 'PERFORMANCE_MAX', note: 'Campaign-level credit only; feed links may carry Shopify product_sync UTMs.' }] },
    tiktok: { connected: false, linked: false, paste: 'utm_source=tiktok&utm_medium=paid&utm_content=__CID__&lc_adid=__CID__', unverified: 'TikTok macro names are not checked against a live click yet.' },
    snapshot: null };
}

/* Tracking > Pixel: shaped like profit attr.js pixelList. */
const PIXEL = [
  { act_id: 'brand_northlake_golf', name: 'Northlake Golf', shop: 'northlake-golf.myshopify.com', on: true, scopes_ok: true, last_event_at: AT, events_24h: 1840, embed_seen_at: AT, email_match: false },
  { act_id: 'brand_copper_kettle_pets', name: 'Copper Kettle Pets', shop: 'copper-kettle.myshopify.com', on: true, scopes_ok: true, last_event_at: null, events_24h: 0, embed_seen_at: null, email_match: false },
  { act_id: 'brand_summit_sticks', name: 'Summit Sticks', shop: 'summit-sticks.myshopify.com', on: false, scopes_ok: false, last_event_at: null, events_24h: null, embed_seen_at: null, email_match: false },
];
export function samplePixel() { return { act: 'all', brands: PIXEL.map(b => ({ ...b })) }; }

/* Tracking > Coverage: shaped like profit attr.js attrCoverage. */
const via = (pixel, checkout, cart, person, journey, landing, none) => ({ pixel, checkout_token: checkout, cart_attr: cart, person, shopify_journey: journey, landing_site: landing, none });
const line = (web, v, cross, paid) => ({ web_orders: web, joined: web, no_touch: v.none, cross_device: cross, with_paid: paid, via: v });
export function sampleCoverage(act = 'all') {
  const from = '2026-11-18', to = '2026-12-01';
  if (act === 'all') return { act: 'all', from, to, brands: [
    { act_id: 'brand_northlake_golf', ...line(412, via(301, 22, 9, 14, 41, 12, 13), 31, 266) },
    { act_id: 'brand_copper_kettle_pets', ...line(96, via(0, 0, 0, 0, 61, 18, 17), 0, 44) },
    { act_id: 'brand_summit_sticks', ...line(38, via(0, 0, 0, 0, 0, 20, 18), 0, 12) },
  ] };
  const days = [];
  const total = { web_orders: 0, joined: 0, no_touch: 0, cross_device: 0, with_paid: 0, via: via(0, 0, 0, 0, 0, 0, 0) };
  for (let i = 0; i < 14; i++) {
    const day = new Date(Date.parse(from + 'T12:00:00Z') + i * 864e5).toISOString().slice(0, 10);
    const d = line(26 + (i % 5) * 3, via(19 + (i % 4), 2, 1, 1, 2 + (i % 2), 1, 1 + (i % 3 === 0 ? 1 : 0)), 2, 17 + (i % 3));
    d.web_orders = Object.values(d.via).reduce((s, x) => s + x, 0); d.joined = d.web_orders;
    days.push({ day, ...d });
    for (const k of ['web_orders', 'joined', 'no_touch', 'cross_device', 'with_paid']) total[k] += d[k];
    for (const k of Object.keys(total.via)) total.via[k] += d.via[k];
  }
  return { act, from, to, days, total };
}

/** The answer a sample write stands for. */
export function sampleAnswer(name, body = {}) {
  if (name === 'pixel.set') {
    const b = PIXEL.find(x => x.act_id === body.act) || PIXEL[0];
    return { act: body.act, shop: b.shop, sample: true, on: !!body.on, pixel_id: body.on ? 'gid://shopify/WebPixel/1' : null, scopes_ok: true, last_event_at: b.last_event_at, events_24h: b.events_24h, embed_seen_at: b.embed_seen_at, email_match: false };
  }
  if (name === 'google.suffix') return { ok: true, dry: !!body.dry, sample: true, summary: 'Google Ads account URL suffix set to our tracking tags', before: { final_url_suffix: '' }, after: { final_url_suffix: 'utm_source=google&...' } };
  const want = body.ids ? new Set(body.ids.map(String)) : null;
  const pick = sampleBrand(body.act).meta.rows.filter(r => (want ? want.has(r.id) : true) && (r.state === 'untagged' || r.state === 'partial'));
  const dry = body.dry !== false;
  const rows = pick.map((r, i) => (r.adset === 'Creators' ? { ...r, result: 'skipped', why: 'The ad set is in Learning. Wait until it leaves Learning.' }
    : i === 3 && !want ? { ...r, result: 'locked', why: 'Meta would refuse this: this ad is a creator partnership ad.' }
      : { ...r, result: dry ? 'ready' : 'done', ...(dry ? { detail: WARNING } : { write: 'mw_sample' + i }) }));
  return { ok: true, sample: true, dry, act: body.act, picked: rows.filter(r => r.result === 'ready' || r.result === 'done').length, warning: WARNING, rows };
}
