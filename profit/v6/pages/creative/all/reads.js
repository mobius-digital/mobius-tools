/* Creative across every ad platform: the reads (GET only, through the shared reads.js load() and the existing reads of
   What works and the Ads pages). No writes and no new route but one field: ads-credit now also sends each Google ad's
   Triple Whale credit (account-health google.js creditByCampaign `ads`).
     paidFor(brand, win, model)    /api/hub/paid?platform=all&cmp=prev (profit): spend and Triple Whale sales per
                                   platform, with the period before on each row (prev_spend, prev_revenue)
     metaFor(brand, win, model)    ww/reads.js creativeFor: every Meta ad with spend (the What works read, cached)
     googleFor(brand, win, model)  pages/ads/reads.js googleAds (ads-ads) + googleCredit (ads-credit, byAd)
     tiktokFor(brand, win)         pages/ads/reads.js tiktokCampaigns (tiktok/report)
     everythingFor(ctx, { prev })  all of the above at once, as one answer the pages draw from:
       { win, prevWin, model, platforms, total, rows, meta, google, tiktok, notes, asOf, state, stateNote,
         prevRows (only with prev: true) }
   A platform the brand has not connected is not read. A read that fails is a note on the page, never zeros. */

import { load, enc } from '../../../reads.js';
import { isSample } from '../../../data.js';
import { modelOf } from '../../../sources.js';
import { adRowsWindow, compareWindow } from '../../../window.js';
import { creativeFor } from '../ww/reads.js';
import { sampleThumb } from '../ww/sample.js';
import { modelFor } from '../ww/model.js';
import { googleAds, googleCredit, tiktokCampaigns } from '../../ads/reads.js';
import { metaRow, googleRows, tiktokRows, platformList, platformTotal, platformOf, noAdsWhy, WHY } from './model.js';
import { sampleGoogle, samplePrevRows, samplePaidPrev } from './sample.js';

const age = win => (win && win.partial ? 60e3 : 5 * 60e3);
/** A platform counts as connected when the brand lists it, or lists nothing (the read then says). */
export const connected = (brand, id) => !brand || !Array.isArray(brand.connections) || brand.connections.includes(id);

/** -> { rows (hub/paid rows), state, stateNote, asOf } */
export async function paidFor(brand, win, model) {
  const send = modelOf(model).send || 'lastPlatformClick';
  const r = await load(`/api/hub/paid?platform=all&act=${enc(brand.id)}&from=${win.from}&to=${win.to}&cmp=prev&model=${send}`, 'profit', { maxAge: age(win) });
  if (!r.data) return { rows: [], state: 'error', stateNote: r.error ? String(r.error.message || r.error) : 'The platform read did not answer', asOf: null };
  const b = Array.isArray(r.data.brands) ? r.data.brands.find(x => !x.act_id || x.act_id === brand.id) || null : null;
  const rows = b && Array.isArray(b.rows) ? b.rows : [];
  /* no Triple Whale: the rows keep spend only, never the platform's own sales */
  const own = model === 'platform' ? rows.map(x => ({ ...x, revenue: null, prev_revenue: null, purchases: null })) : rows;
  return { rows: isSample() ? samplePaidPrev(own) : own, noSales: model === 'platform', state: 'ok', stateNote: null, asOf: r.asOf ? new Date(r.asOf).toISOString() : null, pending: !!(b && b.attr_pending) };
}

/** Meta's ads as cross platform rows, plus the read itself (What works' read, so the two pages share one request). */
export async function metaFor(brand, win, model) {
  const d = await creativeFor(brand, win, model, { watch: true });
  if (d.state === 'error') return { state: 'error', stateNote: d.stateNote, rows: [], data: d };
  /* the sample world: the same stand-in picture What works gives each ad (same order, so the two pages agree) */
  const rows = d.ads.filter(a => +a.spend > 0).map((a, i) => { const r = metaRow(a, model); if (!r.thumb && isSample()) r.thumb = sampleThumb(a, i).thumb; return r; });
  return { state: 'ok', stateNote: null, rows, data: d };
}

/** Google's ads and asset groups as rows, with Triple Whale per ad when the worker sends it. */
export async function googleFor(brand, win, model) {
  const send = modelOf(model).send || 'lastPlatformClick';
  const [ads, credit] = await Promise.all([googleAds(brand, win), model === 'platform' ? Promise.resolve(null) : googleCredit(brand, win, send).catch(() => null)]);
  if (ads.state !== 'ok') return { state: ads.state === 'not_connected' ? 'none' : 'error', stateNote: ads.stateNote, rows: [] };
  let list = ads.rows, groups = ads.groups, byAd = credit && credit.state === 'ok' ? credit.byAd || null : null;
  if (isSample()) ({ ads: list, groups, byAd } = sampleGoogle(list, groups, credit));
  const rows = googleRows(list, groups, byAd, model);
  /* what Triple Whale credited to Google but to no ad listed here: clicks with no ad id (noAd), and ads outside the 20 read */
  const ok = credit && credit.state === 'ok';
  const listed = rows.reduce((t, r) => t + (r.revenue != null ? +r.revenue : 0), 0);
  const total = ok && credit.total && credit.total.revenue != null ? +credit.total.revenue : null;
  const noAd = ok && credit.noAd && +credit.noAd.revenue > 0 ? +credit.noAd.revenue : 0;
  const outside = byAd && total != null ? Math.max(0, total - noAd - listed) : 0;
  return { state: 'ok', stateNote: null, rows, split: !!byAd, creditNote: credit && credit.state === 'error' ? credit.stateNote : null,
    uncredited: byAd && (noAd + outside) >= 1 ? { noAd, outside, total } : null, groupsError: ads.groupsError || null };
}

/** TikTok's campaigns as rows (spend and clicks only). */
export async function tiktokFor(brand, win) {
  const r = await tiktokCampaigns(brand, win);
  if (r.state !== 'ok') return { state: r.state === 'not_connected' ? 'none' : 'error', stateNote: r.stateNote, rows: [] };
  return { state: 'ok', stateNote: null, rows: tiktokRows(r.rows) };
}

/** The one line for Google sales Triple Whale credited to no ad in the list (googleFor's uncredited). */
export function uncreditedText(u) {
  const $ = v => '$' + Math.round(v).toLocaleString('en-US');
  return 'Triple Whale credited ' + $(u.noAd + u.outside) + ' of Google sales to no ad listed here'
    + (u.noAd && u.outside ? ': ' + $(u.noAd) + ' from clicks with no ad id, ' + $(u.outside) + ' from ads outside the 20 read.' : u.noAd ? ', from clicks with no ad id.' : ', from ads outside the 20 read.')
    + ' It counts in the Google total on Overview.';
}

const none = { state: 'none', stateNote: null, rows: [] };
/** Every platform for the page on screen. ctx: the page context (brand, win, attribution). prev: also read the ads of
    the period before (Themes' change pills). */
export async function everythingFor(ctx, { prev = false } = {}) {
  const brand = ctx.brand;
  /* Creative reads Triple Whale only (last click), whatever the attribution picker says elsewhere; with no Triple Whale
     modelFor answers 'platform' and every sales cell is empty with a note, never the platform's own purchases */
  const model = modelFor(null, brand);
  /* today alone has no ad rows until the night read: read yesterday and say so (window.js adRowsWindow) */
  const win = adRowsWindow(ctx.win);
  const prevWin = compareWindow(win, 'previous');
  const [paid, meta, google, tiktok] = await Promise.all([
    paidFor(brand, win, model).catch(e => ({ rows: [], state: 'error', stateNote: String(e && e.message || e) })),
    connected(brand, 'meta') ? metaFor(brand, win, model).catch(e => ({ state: 'error', stateNote: String(e && e.message || e), rows: [] })) : none,
    connected(brand, 'google') ? googleFor(brand, win, model).catch(e => ({ state: 'error', stateNote: String(e && e.message || e), rows: [] })) : none,
    connected(brand, 'tiktok') ? tiktokFor(brand, win).catch(e => ({ state: 'error', stateNote: String(e && e.message || e), rows: [] })) : none,
  ]);
  let prevRows = null, prevFailed = false;
  if (prev && prevWin) {
    const [pm, pg] = await Promise.all([
      meta.state === 'ok' ? metaFor(brand, prevWin, model).catch(() => null) : null,
      google.state === 'ok' ? googleFor(brand, prevWin, model).catch(() => null) : null]);
    /* a read of the period before that failed leaves no before at all (blank pills and a note), never "New" on every group */
    const bad = (meta.state === 'ok' && !(pm && pm.state === 'ok')) || (google.state === 'ok' && !(pg && pg.state === 'ok'));
    if (bad) prevFailed = true;
    else {
      prevRows = [...(pm ? pm.rows : []), ...(pg ? pg.rows : [])];
      if (isSample()) prevRows = samplePrevRows(prevRows);
    }
  }
  const platforms = platformList(paid.rows, { noSales: model === 'platform' });
  /* a platform the paid read did not send (no row for it yet) but whose own ads spent: its total from its own rows, so
     the page never says "no spend" next to a list of ads that spent. No period before for it. */
  for (const [id, r] of [['meta', meta], ['google', google], ['tiktok', tiktok]]) {
    if (platforms.some(p => p.id === id) || !r.rows || !r.rows.length) continue;
    const spend = r.rows.reduce((t, x) => t + (+x.spend || 0), 0);
    const credited = r.rows.filter(x => x.revenue != null);
    const sales = credited.length ? credited.reduce((t, x) => t + (+x.revenue || 0), 0) : null;
    const cSpend = credited.reduce((t, x) => t + (+x.spend || 0), 0);
    const why = sales != null ? null : model === 'platform' ? WHY.noTwRow : id === 'google' ? WHY.googleNoAdCredit : noAdsWhy(id);
    if (spend > 0) platforms.push({ id, label: platformOf(id).label, logo: platformOf(id).logo, spend, prevSpend: null, sales, prevSales: null,
      purchases: credited.length ? credited.reduce((t, x) => t + (+x.purchases || 0), 0) : null, roas: sales != null && cSpend > 0 ? sales / cSpend : null, prevRoas: null,
      why, fromAds: true });
  }
  const notes = [];
  if (model === 'platform') notes.push({ platform: 'all', text: WHY.noTw });
  if (google.state === 'ok' && google.groupsError) notes.push({ platform: 'google', text: WHY.googlePmaxFail });
  if (google.state === 'ok' && google.uncredited) notes.push({ platform: 'google', text: uncreditedText(google.uncredited) });
  if (google.state === 'ok' && !google.split && model !== 'platform') notes.push({ platform: 'google', text: 'Triple Whale’s Google credit is not split by ad yet on this account, so Google ads show spend and clicks only.' });
  if (google.state === 'error') notes.push({ platform: 'google', text: 'Google did not answer: ' + (google.stateNote || 'try again') + '.' });
  if (tiktok.state === 'error') notes.push({ platform: 'tiktok', text: 'TikTok did not answer: ' + (tiktok.stateNote || 'try again') + '.' });
  const allFailed = paid.state === 'error' && meta.state !== 'ok' && google.state !== 'ok';
  return { win, prevWin, model, paid, platforms, total: platformTotal(platforms), meta, google, tiktok, notes,
    rows: [...meta.rows, ...google.rows], tiktokRows: tiktok.rows, prevRows, prevFailed,
    asOf: meta.data && meta.data.asOf ? meta.data.asOf : paid.asOf || null,
    state: allFailed ? 'error' : 'ok', stateNote: allFailed ? paid.stateNote || meta.stateNote : null };
}
