/* Creative > What works: the reads (GET only, through metrics.js and the root reads.js load()). No writes.
     creativeFor(brand, win, model, { fresh })  GET /api/hub/creative?act&from&to&model (profit worker; the engine serves
                                                it). metrics.ads() shapes the AdRows; the same cached path read again
                                                here (one request) keeps the keys metrics.ads drops: set_share, set_rank,
                                                the ad set's totals, obj, format, angle, first_spend, fatigue, weeks, by_*.
     goalsFor(brand, { aov })                   goalFor cost per sale and ROAS on Meta, and goal_metric from the same
                                                cached GET /api/brand/rules?act= (profit worker)
     adDaysFor(brand, adId, model, { to, fresh })  GET /api/hub/ad-days?act&ads=<one id>&model (old worker)
     fadingFor(brand, ads, model, { to, fresh, alive })  the 12 biggest ads aged 8+ days, one ad-days read each, 3 at
                                                a time; alive() false stops the rest (a newer run took over)
     watchFor(brand, ads, { to, min, fresh, alive, onRows })  the new look's watch list: EVERY ad with $50+ spend, 50 ads
                                                a read (GET /api/hub/ad-days-each through metrics.adDaysEach), 2 reads at a
                                                time; onRows(rows so far) after each read. A batch that fails is one failed
                                                row per ad, never "not fading"; a 404 (a worker without the route, or an
                                                unknown brand) falls back to one /api/hub/ad-days read per ad, 3 at a time,
                                                for the 12 biggest ads only (FADE_MAX); the rest are "Not read".
     thumbsFor(ids)                             metrics.adCreatives: thumbnails (the creative read has none)
   Sample: the shared fixture answers through load(); this folder's sample.js adds the keys the fixture lacks. */

import { isSample } from '../../../data.js';
import { load, enc } from '../../../reads.js';
import { ads as metricAds, adCreatives, adDaysEach } from '../../../metrics.js';
import { goalFor } from '../../../goals.js';
import { modelOf } from '../../../sources.js';
import { overlayCreative, sampleDays, sampleWatchAds, sampleWatchDays } from './sample.js';
import { goalsOf, fadingPick, fadeRead, fadeState, runLimited, FADE_MAX } from './model.js';
import { watchPick, chunk, watchRow, failedRow, WATCH_MIN, WATCH_CHUNK, WATCH_PARALLEL } from './watch.js';

const num = v => (v != null && v !== '' && isFinite(+v) ? +v : null);
/** The path metrics.ads() reads, character for character, so the two share one cached request. */
export const creativePath = (brand, win, model) => `/api/hub/creative?act=${enc(brand.id)}&from=${win.from}&to=${win.to}&model=${modelOf(model).send}`;
export const adDaysPath = (brand, adId, model) => `/api/hub/ad-days?act=${enc(brand.id)}&ads=${enc(adId)}&model=${modelOf(model).send}`;

/** -> { state: 'ok'|'error', stateNote, asOf, ads, fatigue, weeks, by_angle, by_format, by_type } */
export async function creativeFor(brand, win, model, { fresh = false, watch = false } = {}) {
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
  /* the new look's sample world: 40 more Northlake ads, so the watch list has a real spread (sample.js) */
  if (watch && isSample() && brand.id === 'brand_northlake_golf') ads.push(...sampleWatchAds({ to: win.to }));
  return { state: 'ok', stateNote: null, asOf: rows.asOf || (r.asOf ? new Date(r.asOf).toISOString() : null), ads,
    fatigue: raw.fatigue || [], weeks: raw.weeks || [], by_angle: raw.by_angle || [], by_format: raw.by_format || [], by_type: raw.by_type || [] };
}

/** The Meta goals for this brand, judged by the brand's goal_metric. A failed read is "Goal not loaded", never
    "No goal set". aov: the attributed AOV of the read (sets the spend floor when there is no cost goal). */
export async function goalsFor(brand, { aov = null } = {}) {
  const [c, r, rules] = await Promise.all([goalFor(brand, 'cpa', { platform: 'meta' }).catch(() => null), goalFor(brand, 'roas', { platform: 'meta' }).catch(() => null),
    load('/api/brand/rules?act=' + enc(brand.id), 'profit', { maxAge: 5 * 60e3 })]);
  const R = rules.data ? rules.data.rules || rules.data : null;
  return goalsOf(c, r, { metric: (R && R.goal_metric) || (R ? 'cpa' : null), aov, failed: !rules.data });
}
/** The attributed AOV of the sales ads in the read (revenue over sales), or null. */
export function aovOf(ads) {
  let rev = 0, n = 0;
  for (const a of ads || []) if (a.obj !== 'leads' && a.revenue != null && a.purchases != null) { rev += +a.revenue; n += +a.purchases; }
  return n > 0 ? rev / n : null;
}
/** Thumbnails for these ads: Map(id -> thumb). Never a failure (an ad with none keeps its placeholder). */
export async function thumbsFor(ids) {
  const m = await adCreatives(ids).catch(() => new Map());
  const out = new Map();
  m.forEach((v, k) => { if (v && v.thumb) out.set(String(k), v.thumb); });
  return out;
}

/** One ad's days. -> { days, state, stateNote } */
export async function adDaysFor(brand, adId, model, { to, fresh = false } = {}) {
  const r = await load(adDaysPath(brand, adId, model), 'profit', { maxAge: 5 * 60e3, fresh });
  if (!r.data) return { days: [], state: 'error', stateNote: r.error ? String(r.error.message || r.error) : 'Could not read the days' };
  const own = isSample() ? sampleDays(adId, { to }) : null;
  const days = (own || r.data.days || []).map(d => ({ date: d.date, spend: num(d.spend), impressions: num(d.impressions), reach: num(d.reach), clicks: num(d.clicks), ctr: num(d.ctr), frequency: num(d.frequency) }));
  return { days, state: 'ok', stateNote: null };
}

/** The fading check: one read per ad, 3 at a time, 12 ads at most. -> [{ ad, read, state, failed }] */
export async function fadingFor(brand, ads, model, { to, fresh = false, alive = () => true, onRead } = {}) {
  const pick = fadingPick(ads, FADE_MAX);
  const rows = await runLimited(pick, 3, async ad => {
    const d = await adDaysFor(brand, ad.id, model, { to, fresh });
    const read = d.state === 'ok' ? fadeRead(d.days, to) : null;
    const row = { ad, read, state: d.state === 'ok' ? fadeState(read) : 'failed', failed: d.state !== 'ok' };
    if (onRead) onRead(row);
    return row;
  }, alive);
  return rows.filter(Boolean);
}

/** A read that gives up: the answer, or TIMED_OUT after ms (the read itself is left to finish or not). */
export const TIMED_OUT = Symbol('timed out');
export const WATCH_TIMEOUT = 20e3;
export function inTime(p, ms) {
  let t;
  return Promise.race([p, new Promise(r => { t = setTimeout(() => r(TIMED_OUT), ms); })]).finally(() => clearTimeout(t));
}

/** The new look's watch list. -> [{ ad, read, state, lines, failed }] in pick order (spend, biggest first). A batch (or a
    one-ad fallback read) with no answer in timeoutMs is "Not read" for each of its ads, so the list always finishes
    and an unread ad is never counted as steady. */
export async function watchFor(brand, ads, { to, min = WATCH_MIN, fresh = false, alive = () => true, onRows, timeoutMs = WATCH_TIMEOUT } = {}) {
  const pick = watchPick(ads, min);
  const got = new Map();
  const emit = () => { if (onRows && alive()) onRows(pick.filter(a => got.has(String(a.id))).map(a => got.get(String(a.id)))); };
  let fallback = 0;
  const one = async ad => {
    const d = await inTime(adDaysFor(brand, ad.id, 'platform', { to, fresh }), timeoutMs);
    got.set(String(ad.id), d === TIMED_OUT ? failedRow(ad, 'Not read') : d.state === 'ok' ? watchRow(ad, d.days.filter(x => x.date <= to), to) : failedRow(ad));
    emit();
  };
  await runLimited(chunk(pick, WATCH_CHUNK), WATCH_PARALLEL, async part => {
    let r;
    try { r = await inTime(adDaysEach(brand, part.map(a => a.id), { to, fresh }), timeoutMs); }
    catch (e) { r = { ads: new Map(), state: 'error', status: null }; }
    if (r === TIMED_OUT) { for (const ad of part) got.set(String(ad.id), failedRow(ad, 'Not read')); emit(); return; }
    if (r.state !== 'ok' && r.status === 404) {
      /* capped: at most FADE_MAX one-ad reads in all, the biggest first; the rest are not read, and say so */
      const take = part.slice(0, Math.max(0, FADE_MAX - fallback));
      fallback += take.length;
      for (const ad of part.slice(take.length)) got.set(String(ad.id), failedRow(ad, 'Not read'));
      await runLimited(take, 3, one, alive);
      emit();
      return;
    }
    for (const ad of part) {
      const id = String(ad.id);
      const days = isSample() ? sampleWatchDays(id, { to, age: ad.age }) : r.ads.get(id);
      got.set(id, (r.state === 'ok' || isSample()) && days ? watchRow(ad, days, to) : failedRow(ad));
    }
    emit();
  }, alive);
  return pick.filter(a => got.has(String(a.id))).map(a => got.get(String(a.id)));
}
