/* Email and SMS: the reads, GET only, through reads.js load() (the engine answers the paths it has ported, the old
   worker the rest). No writes on this page. The sample world answers from this folder's sample.js, so data.js and
   pages/_sample are not edited.
     hubFor(brand, win, { fresh })            profit GET /api/hub/email?act=&from=&to=&cmp=none   (Triple Whale)
     klaviyoFor(brand, what, { id, fresh })   ah GET /api/klaviyo?act=&what=daily|overview|campaigns|flows_report|flow&id=
   Every read comes back as { data, asOf, error }: a failed read is an error, never an empty answer. Klaviyo says "not
   connected" with HTTP 200 and { error }; that is passed on as the error so the page can say so. */

import { isSample } from '../../data.js';
import { load, enc, SAMPLE_AGE } from '../../reads.js';
import { sampleGet } from './sample.js';
import { isNoKey } from './model.js';

/** Every path this page asked for, in order (the tests read it). */
export const PATHS = [];
const wait = ms => new Promise(r => setTimeout(r, ms));
const msg = e => String((e && e.message) || e || 'The read failed');

export const hubPath = (act, win) => `/api/hub/email?act=${enc(act)}&from=${win.from}&to=${win.to}&cmp=none`;
export const klPath = (act, what, id) => `/api/klaviyo?act=${enc(act)}&what=${enc(what)}` + (id ? '&id=' + enc(id) : '');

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

/** One Klaviyo read. -> { data | null, asOf, error } (error carries Klaviyo's own words, "not connected" included) */
export async function klaviyoFor(brand, what, { id = null, fresh = false } = {}) {
  const r = await get(klPath(brand.id, what, id), 'ah', { fresh, maxAge: what === 'flow' ? 30 * 60e3 : 10 * 60e3 });
  if (r.error) return { data: null, asOf: null, error: r.error };
  if (r.data && r.data.error) return { data: null, asOf: r.asOf, error: String(r.data.error) };
  /* the worker keeps Klaviyo answers for hours: its cached_at is when Klaviyo was really read */
  const kept = r.data && r.data.cached_at ? Date.parse(r.data.cached_at) : NaN;
  return { data: r.data, asOf: isFinite(kept) ? kept : r.asOf, error: null };
}

/** The answer a model takes: the data, or { error } so each source keeps its own state. */
export const orError = r => (r.error ? { error: r.error } : r.data);
/** The oldest read time among answers (the page's one stamp). */
export function oldest(rs) {
  const t = rs.map(r => r && r.asOf).filter(Boolean).map(Number).filter(isFinite);
  return t.length ? Math.min(...t) : null;
}

/** The page's reads for the top bar (setHead sources: the v7 Refresh dot and tooltip, the old look's sync chip).
    groups: [{ id, name, reads: [answer] }]. A source is 'error' when any of its reads failed, 'stale' when its oldest
    read is past the shelf life (Klaviyo answers are kept for hours on the worker), else 'ok'. A read that says the
    source is not connected (Klaviyo's "no key" answer) is not a late read: it is left out, and a source with only
    such reads is left out, so the Refresh dot never stays amber for a brand with no Klaviyo.
    -> [{ id, name, asOf, state }] */
export const SHELF = 15 * 60e3;
export function headSources(groups, now = Date.now()) {
  return groups.map(({ id, name, reads }) => {
    const rs = (reads || []).filter(Boolean).filter(r => !(r.error && isNoKey(r.error)));
    const asOf = oldest(rs);
    const state = rs.some(r => r.error) ? 'error' : asOf != null && now - asOf > SHELF ? 'stale' : 'ok';
    return { id, name, asOf, state };
  }).filter(x => x.asOf != null || x.state !== 'ok');
}
