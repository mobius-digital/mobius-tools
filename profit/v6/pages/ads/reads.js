/* Ads page: local reads the metrics layer does not have yet (listed in the page's open items to move into
   metrics.js). GET only, through reads.js load() and so data.js read(). Each answer is an envelope like a
   Metric's: { rows, source, window, asOf, state, stateNote }. A failed read is a state, never a sample number. */

import { load, enc } from '../../reads.js';
import { isSample } from '../../data.js';
import { src } from '../../sources.js';

const iso = t => (t ? new Date(t).toISOString() : null);
const age = win => (win && win.partial ? 60e3 : 6 * 3600e3);
const qs = (b, w) => `act=${enc(b.id)}&from=${w.from}&to=${w.to}`;
function envelope(r, rows, source, win, what) {
  if (r.data) return { rows, source, window: win, asOf: iso(r.asOf), state: 'ok', stateNote: null };
  const note = isSample() ? `${what} are not in the sample world` : String((r.error && r.error.message) || 'Could not read');
  return { rows: [], source, window: win, asOf: null, state: isSample() ? 'not_connected' : 'error', stateNote: note };
}

/** Google campaigns with Google's own conversions and value (the read platformSpend already makes, so cached). */
export async function googleCampaigns(brand, win) {
  const r = await load(`/api/google/ads?${qs(brand, win)}`, 'ah', { maxAge: age(win) });
  const rows = (r.data && r.data.campaigns) || [];
  const days = (r.data && r.data.days) || [];
  return { ...envelope(r, rows, src('google', 'Google Ads, its own conversions'), win, 'Google campaigns'), days };
}
/** Google search terms. */
export async function googleTerms(brand, win) {
  const r = await load(`/api/google/ads-terms?${qs(brand, win)}`, 'ah', { maxAge: age(win) });
  return envelope(r, (r.data && r.data.terms) || [], src('google', 'Google Ads search terms'), win, 'Search terms');
}
/** Google ads (responsive search ads) and Performance Max asset groups. */
export async function googleAds(brand, win) {
  const r = await load(`/api/google/ads-ads?${qs(brand, win)}`, 'ah', { maxAge: age(win) });
  const e = envelope(r, (r.data && r.data.ads) || [], src('google', 'Google Ads'), win, 'Google ads');
  return { ...e, groups: (r.data && r.data.asset_groups) || [], groupsError: (r.data && r.data.asset_groups_error) || null };
}
/** Google ad groups, ads and Performance Max asset groups with spend, by campaign id (Ads > Google > Campaigns, the
    tree under each campaign; team only, read only). -> envelope with { groups, ads, assetGroups, errors, cut }. */
export async function googleTree(brand, win) {
  const r = await load(`/api/google/ads-tree?${qs(brand, win)}`, 'ah', { maxAge: age(win) });
  const d = r.data || {};
  if (r.data && d.error) return { rows: [], groups: [], ads: [], assetGroups: [], source: src('google', 'Google Ads'), window: win, asOf: null, state: 'error', stateNote: d.error === 'not_linked' ? 'Google Ads is not connected' : String(d.error), errors: [], cut: {} };
  const e = envelope(r, [], src('google', 'Google Ads, its own conversions'), win, 'Google ad groups and ads');
  return { ...e, groups: d.groups || [], ads: d.ads || [], assetGroups: d.asset_groups || [],
    errors: [d.groups_error, d.ads_error, d.asset_groups_error].filter(Boolean), cut: d.cut || {} };
}
/** Triple Whale's credit per Google campaign (ah /api/google/ads-credit): Triple Whale files Google credit under the ad
    id it saw, so the worker maps ad ids to campaigns. send: the model's send value. -> envelope with
    { byId: Map(campaign id -> { revenue, purchases, noAd }), byAd: Map(ad id -> { revenue, purchases }) | null (null: the
    worker sends no ads list yet), rest: { revenue, purchases, noAd } | null, total } */
export async function googleCredit(brand, win, send = 'lastPlatformClick') {
  const r = await load(`/api/google/ads-credit?${qs(brand, win)}&model=${enc(send)}`, 'ah', { maxAge: age(win) });
  const d = r.data || {};
  const src0 = src('triple_whale', 'Triple Whale, per Google campaign');
  if (r.data && d.platform) return { rows: [], byId: new Map(), rest: null, total: null, source: src0, window: win, asOf: null, state: 'platform', stateNote: null };
  /* a refused ad lookup (map_error) is a failed read: no zeros on every campaign (review of PR #540) */
  if (r.data && (d.error || d.map_error)) return { rows: [], byId: new Map(), rest: null, noAd: null, total: null, source: src0, window: win, asOf: null, state: 'error', stateNote: d.error === 'not_linked' ? 'Google Ads is not connected' : String(d.error || 'Google did not answer the ad lookup: ' + d.map_error) };
  const e = envelope(r, d.campaigns || [], src0, win, 'Triple Whale credit per campaign');
  const byId = new Map((d.campaigns || []).map(c => [String(c.id), { revenue: c.revenue, purchases: c.purchases }]));
  const two = x => (x && (x.revenue || x.purchases) ? { revenue: x.revenue, purchases: x.purchases } : null);
  /* each ad's own credit (Creative, 2026-12-10); a worker before that sends no ads list, and byAd is then null, never
     an empty map that would read as "no sales" */
  const byAd = Array.isArray(d.ads) ? new Map(d.ads.map(a => [String(a.id), { revenue: a.revenue, purchases: a.purchases }])) : null;
  return { ...e, byId, byAd, rest: two(d.rest), noAd: two(d.no_ad), total: d.total || null };
}
/** The Google Ads change history. */
export async function googleChanges(brand, win) {
  const r = await load(`/api/google/ads-changes?${qs(brand, win)}`, 'ah', { maxAge: age(win) });
  return { ...envelope(r, (r.data && r.data.changes) || [], src('google', 'Google Ads change history'), win, 'Google changes'), truncated: !!(r.data && r.data.truncated) };
}
/** Meta spend by hour today (ah /api/pacing): running totals today and the last 7 days' usual running total, in the
    brand's time zone. Today only; a closed day has no Meta hourly read. -> envelope with { today, hour, cum, usual }. */
export async function metaPacing(brand) {
  const r = await load(`/api/pacing?act=${enc(brand.id)}`, 'ah', { maxAge: 5 * 60e3 });
  const d = r.data || {};
  const ok = Array.isArray(d.today_cum) && d.today_cum.length > 0;
  const e = envelope(ok ? r : { error: r.error || { message: 'No Meta hours read for today yet' } }, [], src('meta', 'Meta spend by hour'), null, 'Meta hours');
  return { ...e, asOf: d.pulled_at || e.asOf, today: d.today || null, hour: d.hour ?? null, cum: d.today_cum || [], usual: d.l7_cum || [] };
}
/** TikTok campaigns from TikTok's own report, when a brand has TikTok. */
export async function tiktokCampaigns(brand, win) {
  const r = await load(`/api/tiktok/report?${qs(brand, win)}`, 'ah', { maxAge: age(win) });
  return envelope(r, (r.data && r.data.campaigns) || [], src('tiktok', 'TikTok Ads report'), win, 'TikTok campaigns');
}

/* ---------- the ad sheet's cards (chart decisions 2026-11-29): the reads live in metrics.js (adDays with every field,
   ads with curve, adPlacements). Kept here under the page's old names and answer shapes. ---------- */
import { adDays as mAdDays, ads as mAds, adPlacements } from '../../metrics.js';
export { adPlacements };
const modelForSend = send => (ATTRIBUTION_MODELS.find(x => x.send === send) || ATTRIBUTION_MODELS[0]).id;
/** One ad's last 90 days: { days: [{ date, spend, impressions, reach, clicks, purchases, revenue, ctr, frequency,
    pending }], state, stateNote, asOf }. send: the model's send value. */
export async function adDaysAll(brand, adId, send = 'lastPlatformClick') {
  const days = await mAdDays(brand, adId, null, { model: modelForSend(send) });
  return { days: days.slice(), state: days.state || 'ok', stateNote: days.stateNote || null, asOf: days.asOf || null };
}
/** Every ad's watch curve in the window (metrics.ads curve): Map(id -> curve) and the video curves for the median. */
export async function adCurves(brand, win, send = 'lastPlatformClick') {
  const list = await mAds(brand, win, { model: modelForSend(send) });
  const map = new Map();
  list.forEach(a => { if (Array.isArray(a.curve)) map.set(String(a.id), a.curve); });
  return { map, videos: [...map.values()], state: list.state || 'ok' };
}

/* Moved into metrics.js (2026-11-29): metaDaily (the Meta paid read by day: series with camps, sales campaign spend
   by day, prev, purchases compare) and adCreatives (thumbnails and copy). Kept here under the page's old names. */
import { metaDaily, adCreatives } from '../../metrics.js';
import { ATTRIBUTION_MODELS } from '../../sources.js';
export { adCreatives };
/** metaPaidRow(brand, win, send): the same answer as before ({ series, prev, window, state }) plus salesSpend and
    purchasesCompare, from metrics.metaDaily. send: the model's send value. */
export function metaPaidRow(brand, win, send = 'lastPlatformClick', opts = {}) {
  const m = ATTRIBUTION_MODELS.find(x => x.send === send) || ATTRIBUTION_MODELS[0];
  return metaDaily(brand, win, { ...opts, model: m.id });
}
