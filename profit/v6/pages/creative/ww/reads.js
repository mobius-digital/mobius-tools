/* Creative > What works: the reads (GET only, through metrics.js and the root reads.js load()). No writes.
     creativeFor(brand, win, model, { fresh })  GET /api/hub/creative?act&from&to&model (profit worker; the engine serves
                                                it). metrics.ads() shapes the AdRows; the same cached path read again
                                                here (one request) keeps the keys metrics.ads drops: set_share, set_rank,
                                                the ad set's totals, obj, format, angle, first_spend, fatigue, weeks, by_*.
     goalsFor(brand)                            goalFor cost per sale and ROAS on Meta (pw /api/brand/rules)
     adDaysFor(brand, adId, model, { to })      GET /api/hub/ad-days?act&ads=<one id>&model (old worker)
     fadingFor(brand, ads, model, { to })       the 12 biggest ads aged 8+ days, one ad-days read each, 3 at a time
   Sample: the shared fixture answers through load(); this folder's sample.js adds the keys the fixture lacks. */

import { isSample } from '../../../data.js';
import { load, enc } from '../../../reads.js';
import { ads as metricAds } from '../../../metrics.js';
import { goalFor } from '../../../goals.js';
import { modelOf } from '../../../sources.js';
import { overlayCreative, sampleDays } from './sample.js';
import { goalsOf, fadingPick, fadeRead, fadeState, runLimited, FADE_MAX } from './model.js';

const num = v => (v != null && v !== '' && isFinite(+v) ? +v : null);
/** The path metrics.ads() reads, character for character, so the two share one cached request. */
export const creativePath = (brand, win, model) => `/api/hub/creative?act=${enc(brand.id)}&from=${win.from}&to=${win.to}&model=${modelOf(model).send}`;
export const adDaysPath = (brand, adId, model) => `/api/hub/ad-days?act=${enc(brand.id)}&ads=${enc(adId)}&model=${modelOf(model).send}`;

/** -> { state: 'ok'|'error', stateNote, asOf, ads, fatigue, weeks, by_angle, by_format, by_type } */
export async function creativeFor(brand, win, model, { fresh = false } = {}) {
  let rows;
  try { rows = await metricAds(brand, win, { model, fresh }); }
  catch (e) { return { state: 'error', stateNote: String((e && e.message) || e), ads: [] }; }
  if (rows.state === 'error') return { state: 'error', stateNote: rows.stateNote || 'Could not read the ads', ads: [] };
  const r = await load(creativePath(brand, win, model), 'profit', { maxAge: win && win.partial ? 60e3 : 5 * 60e3 });
  if (!r.data) return { state: 'error', stateNote: r.error ? String(r.error.message || r.error) : 'Could not read the ads', ads: [] };
  const raw = isSample() ? overlayCreative(r.data, { to: win.to }) : r.data;
  const byId = new Map((raw.ads || []).map(a => [String(a.id), a]));
  const ads = rows.map(a => {
    const x = byId.get(a.id) || {};
    const set = x.adset && typeof x.adset === 'object' ? x.adset : null;
    return { ...a, obj: x.obj || 'sales', format: x.format || null, angle: x.angle == null ? null : x.angle, firstSpend: x.first_spend || null,
      setShare: num(x.set_share), setRank: num(x.set_rank), ltv90: num(x.ltv90),
      adset: set ? { id: String(set.id || a.adsetId || ''), name: set.name || a.adsetName || null, spend: num(set.spend), roas: num(set.roas), cpa: num(set.cpa), purchases: num(set.purchases) } : null };
  });
  return { state: 'ok', stateNote: null, asOf: rows.asOf || (r.asOf ? new Date(r.asOf).toISOString() : null), ads,
    fatigue: raw.fatigue || [], weeks: raw.weeks || [], by_angle: raw.by_angle || [], by_format: raw.by_format || [], by_type: raw.by_type || [] };
}

/** The Meta goals for this brand: cost per sale and ROAS (either may be null). */
export async function goalsFor(brand) {
  const [c, r] = await Promise.all([goalFor(brand, 'cpa', { platform: 'meta' }).catch(() => null), goalFor(brand, 'roas', { platform: 'meta' }).catch(() => null)]);
  return goalsOf(c, r);
}

/** One ad's days. -> { days, state, stateNote } */
export async function adDaysFor(brand, adId, model, { to } = {}) {
  const r = await load(adDaysPath(brand, adId, model), 'profit', { maxAge: 5 * 60e3 });
  if (!r.data) return { days: [], state: 'error', stateNote: r.error ? String(r.error.message || r.error) : 'Could not read the days' };
  const own = isSample() ? sampleDays(adId, { to }) : null;
  const days = (own || r.data.days || []).map(d => ({ date: d.date, spend: num(d.spend), impressions: num(d.impressions), clicks: num(d.clicks), ctr: num(d.ctr), frequency: num(d.frequency) }));
  return { days, state: 'ok', stateNote: null };
}

/** The fading check: one read per ad, 3 at a time, 12 ads at most. -> [{ ad, read, state, failed }] */
export async function fadingFor(brand, ads, model, { to, onRead } = {}) {
  const pick = fadingPick(ads, FADE_MAX);
  return runLimited(pick, 3, async ad => {
    const d = await adDaysFor(brand, ad.id, model, { to });
    const read = d.state === 'ok' ? fadeRead(d.days) : null;
    const row = { ad, read, state: d.state === 'ok' ? fadeState(read) : 'failed', failed: d.state !== 'ok' };
    if (onRead) onRead(row);
    return row;
  });
}
