/* Email and SMS: the reads, GET only, through reads.js load() (the engine answers the paths it has ported, the old
   worker the rest). No writes on this page. The sample world answers from this folder's sample.js, so data.js and
   pages/_sample are not edited.
     hubFor(brand, win, { fresh })            profit GET /api/hub/email?act=&from=&to=&cmp=none   (Triple Whale)
     klaviyoFor(brand, what, { id, fresh })   ah GET /api/klaviyo?act=&what=daily|overview|campaigns|flows_report|flow&id=
     messageFor(brand, id, { kind })          ah GET /api/klaviyo?act=&what=message&id=&kind=campaign   (the new look)
   Every read comes back as { data, asOf, error }: a failed read is an error, never an empty answer. Klaviyo says "not
   connected" with HTTP 200 and { error }; that is passed on as the error so the page can say so. */

import { isSample } from '../../data.js';
import { load, enc, SAMPLE_AGE } from '../../reads.js';
import { sampleGet } from './sample.js';
import { isNoKey } from './model.js';
import { headSources as sharedHeads, SHELF as HEAD_SHELF } from '../../heads.js';

/** Every path this page asked for, in order (the tests read it). */
export const PATHS = [];
const wait = ms => new Promise(r => setTimeout(r, ms));
const msg = e => String((e && e.message) || e || 'The read failed');

export const hubPath = (act, win) => `/api/hub/email?act=${enc(act)}&from=${win.from}&to=${win.to}&cmp=none`;
export const klPath = (act, what, id, range = null) => `/api/klaviyo?act=${enc(act)}&what=${enc(what)}` + (id ? '&id=' + enc(id) : '') + (range && range.from && range.to ? '&from=' + range.from + '&to=' + range.to : '');

async function get(path, worker, { fresh = false, maxAge = 5 * 60e3 } = {}) {
  PATHS.push(worker + ' ' + path);
  if (isSample()) {
    await wait(60);
    try { return { data: sampleGet(path), asOf: Date.now() - SAMPLE_AGE, error: null }; }
    catch (e) { return { data: null, asOf: null, error: msg(e) }; }
  }
  const r = await load(path, worker, { maxAge, fresh });
  return { data: r.data, asOf: r.asOf, error: r.error ? msg(r.error) : r.data ? null : 'No answer' };
}

/** Triple Whale's email row for one brand and window. -> { data: { cur, series } | null, asOf, error } */
export async function hubFor(brand, win, { fresh = false } = {}) {
  const r = await get(hubPath(brand.id, win), 'profit', { fresh });
  if (r.error) return { data: null, asOf: null, error: r.error };
  const row = (r.data && Array.isArray(r.data.brands) ? r.data.brands : [])[0] || null;
  return row ? { data: row, asOf: r.asOf, error: null } : { data: null, asOf: r.asOf, error: 'Triple Whale had no row for this brand' };
}

/** One Klaviyo read. -> { data | null, asOf, error } (error carries Klaviyo's own words, "not connected" included).
    range { from, to }: flows_report read for those dates (the date bar) instead of Klaviyo's last 90 days. */
export async function klaviyoFor(brand, what, { id = null, fresh = false, range = null } = {}) {
  const r = await get(klPath(brand.id, what, id, range), 'ah', { fresh, maxAge: what === 'flow' ? 30 * 60e3 : 10 * 60e3 });
  if (r.error) return { data: null, asOf: null, error: r.error };
  if (r.data && r.data.error) return { data: null, asOf: r.asOf, error: String(r.data.error) };
  /* the worker keeps Klaviyo answers for hours: its cached_at is when Klaviyo was really read */
  const kept = r.data && r.data.cached_at ? Date.parse(r.data.cached_at) : NaN;
  return { data: r.data, asOf: isFinite(kept) ? kept : r.asOf, error: null };
}

/** One sent message as it looked (the new look's Send pop-up): ah GET /api/klaviyo?what=message&kind=campaign&id=.
    The worker keeps a sent message 30 days (klaviyo.js messageView). -> { data: { subject, preview, html | text, ... }
    | null, asOf, error } */
export const msgPath = (act, kind, id) => klPath(act, 'message', id) + '&kind=' + enc(kind === 'flow' ? 'flow' : 'campaign');
export async function messageFor(brand, id, { kind = 'campaign', fresh = false } = {}) {
  const r = await get(msgPath(brand.id, kind, id), 'ah', { fresh, maxAge: 6 * 3600e3 });
  if (r.error) return { data: null, asOf: null, error: r.error };
  if (r.data && r.data.error) return { data: null, asOf: r.asOf, error: String(r.data.error) };
  return { data: r.data, asOf: r.asOf, error: null };
}

/** The new look's store sales by day (profit GET /api/hub/store, the Store page's read): Shopify sales less tax by
    day, the same basis as the share of store sales. Read through data.js in both worlds (the sample answers from its
    hub-store fixture). -> { series: [{ date, value }], state, stateNote } (a failed read is state 'error', never 0s) */
export async function storeDaysFor(brand, win, { fresh = false } = {}) {
  const path = `/api/hub/store?act=${enc(brand.id)}&from=${win.from}&to=${win.to}`;
  PATHS.push('profit ' + path);
  try {
    const r = await load(path, 'profit', { maxAge: 5 * 60e3, fresh });
    if (r.error) return { series: [], state: 'error', stateNote: msg(r.error) };
    const row = r.data && Array.isArray(r.data.brands) ? r.data.brands.find(x => x.act_id === brand.id) || r.data.brands[0] : null;
    if (!row || !Array.isArray(row.series)) return { series: [], state: 'error', stateNote: 'no store row for this brand' };
    return { series: row.series.map(p => ({ date: p.date, value: p.revenue })), state: 'ok', stateNote: null, asOf: r.asOf };
  } catch (e) { return { series: [], state: 'error', stateNote: msg(e) }; }
}

/** Orders with no paid ad touch, by the order's own source (profit GET /api/hub/sources, the All channels read):
    Attentive's row is how a brand on Attentive, not Klaviyo, sees what texts and emails brought in. Read through
    data.js in both worlds (the sample answers from its hub-sources fixture). -> { data | null, asOf, error } */
export async function sourcesFor(brand, win, { fresh = false } = {}) {
  const path = `/api/hub/sources?act=${enc(brand.id)}&from=${win.from}&to=${win.to}`;
  PATHS.push('profit ' + path);
  try {
    const r = await load(path, 'profit', { maxAge: 5 * 60e3, fresh });
    if (r.error) return { data: null, asOf: null, error: msg(r.error) };
    return r.data && Array.isArray(r.data.sources) ? { data: r.data, asOf: r.asOf, error: null } : { data: null, asOf: null, error: 'No answer' };
  } catch (e) { return { data: null, asOf: null, error: msg(e) }; }
}

/** The answer a model takes: the data, or { error } so each source keeps its own state. */
export const orError = r => (r.error ? { error: r.error } : r.data);

/** Flows for the date bar's dates (what=flows_report&from&to). When Klaviyo does not answer for those dates, its last
    90 days, with the reason, so the page never shows an empty flow list for a read that failed.
    -> { rep: answer, fallback: null | 'why' } */
export async function flowsFor(brand, win, { fresh = false } = {}) {
  const ranged = win && win.from && win.to ? await klaviyoFor(brand, 'flows_report', { fresh, range: { from: win.from, to: win.to } }) : null;
  const bad = r => !r || r.error || (r.data && /could not be read/i.test(String(r.data.results_note || '')));
  if (ranged && !bad(ranged)) return { rep: ranged, fallback: null };
  if (ranged && ranged.error && isNoKey(ranged.error)) return { rep: ranged, fallback: null };
  const base = await klaviyoFor(brand, 'flows_report', { fresh });
  return { rep: base, fallback: ranged ? 'Klaviyo did not return flow results for these dates, so these are its last 90 days' : null };
}
/** The oldest read time among answers (the page's one stamp). */
export function oldest(rs) {
  const t = rs.map(r => r && r.asOf).filter(Boolean).map(Number).filter(isFinite);
  return t.length ? Math.min(...t) : null;
}

/** The page's reads for the top bar: the shared rule (heads.js headSources) with Klaviyo's 15 minute shelf and its
    "no key" answer left out, so a brand with no Klaviyo never keeps the Refresh dot amber.
    groups: [{ id, name, reads: [answer] }] -> [{ id, name, asOf, state }] */
export const SHELF = HEAD_SHELF.live;
export const headSources = (groups, now = Date.now()) => sharedHeads(groups, { now, shelf: SHELF, noKey: isNoKey });
