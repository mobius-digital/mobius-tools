/* Tracking in the sample world: made up brands and ads, answers shaped like account-health adtags.js. Nothing leaves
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

/** The answer a sample write stands for. */
export function sampleAnswer(name, body = {}) {
  if (name === 'google.suffix') return { ok: true, dry: !!body.dry, sample: true, summary: 'Google Ads account URL suffix set to our tracking tags', before: { final_url_suffix: '' }, after: { final_url_suffix: 'utm_source=google&...' } };
  const want = body.ids ? new Set(body.ids.map(String)) : null;
  const pick = sampleBrand(body.act).meta.rows.filter(r => (want ? want.has(r.id) : true) && (r.state === 'untagged' || r.state === 'partial'));
  const dry = body.dry !== false;
  const rows = pick.map((r, i) => (r.adset === 'Creators' ? { ...r, result: 'skipped', why: 'The ad set is in Learning. Wait until it leaves Learning.' }
    : i === 3 && !want ? { ...r, result: 'locked', why: 'Meta would refuse this: this ad is a creator partnership ad.' }
      : { ...r, result: dry ? 'ready' : 'done', ...(dry ? { detail: WARNING } : { write: 'mw_sample' + i }) }));
  return { ok: true, sample: true, dry, act: body.act, picked: rows.filter(r => r.result === 'ready' || r.result === 'done').length, warning: WARNING, rows };
}
