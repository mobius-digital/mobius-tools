/* Shared reads for metrics.js, goals.js and calls.js: one cached GET per path, so six metrics make two or
   three requests. Never throws: a failed read comes back as { data: null, error }. */

import { read, cached, putSaved, getSaved, isSample } from './data.js';

export const SAMPLE_AGE = 4 * 60e3;          // a fixture reads "4 min ago"
const INFLIGHT = new Map();
/* A saved copy older than this is not shown while the fresh read runs: the page waits for it. */
const TOO_OLD = 6 * 3600e3;
/* A newer answer than the saved copy a page drew from: one lx:fresh event per burst; the router redraws. */
let freshTimer = null;
const freshAnswer = () => {
  if (typeof window === 'undefined' || freshTimer) return;
  freshTimer = setTimeout(() => { freshTimer = null; try { window.dispatchEvent(new CustomEvent('lx:fresh')); } catch {} }, 250);
};

/** load(path, worker, { maxAge, fresh }) -> { data, asOf, error } */
export async function load(path, worker = 'profit', { maxAge = 60e3, fresh = false } = {}) {
  const key = 'r|' + worker + '|' + path;
  try {
    let rec;
    if (!fresh && !isSample()) { const saved = await getSaved(key); if (saved && Date.now() - saved.asOf > Math.max(TOO_OLD, maxAge)) fresh = true; }
    if (fresh) {
      if (!INFLIGHT.has(key)) INFLIGHT.set(key, read(path, { worker }).then(d => putSaved(key, d)).finally(() => INFLIGHT.delete(key)));
      rec = await INFLIGHT.get(key);
    } else rec = await cached(key, () => read(path, { worker }), freshAnswer, { maxAge });
    return { data: rec.data, asOf: isSample() ? Date.now() - SAMPLE_AGE : rec.asOf, error: null };
  } catch (e) {
    return { data: null, asOf: null, error: e };
  }
}

/** The brand as an object ({ id }) or 'all'. */
export const brandObj = b => (b === 'all' || b == null ? 'all' : typeof b === 'string' ? { id: b } : b);
export const enc = encodeURIComponent;
export const okNum = v => v !== null && v !== undefined && v !== '' && isFinite(+v);
export const num = v => (okNum(v) ? +v : null);
