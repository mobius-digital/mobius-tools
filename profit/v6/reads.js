/* Shared reads for metrics.js, goals.js and calls.js: one cached GET per path, so six metrics make two or
   three requests. Never throws: a failed read comes back as { data: null, error }. */
import { readRec, isSample } from './data.js';

export const SAMPLE_AGE = 4 * 60e3;          // a fixture reads "4 min ago"

/** load(path, worker, { maxAge, fresh }) -> { data, asOf, error }
    The session cache in data.js readRec (kit/cache.js) does the work: a kept answer comes back at once and is read
    again behind when older than maxAge (a changed answer fires lx:fresh and the router draws again); fresh waits for
    a new answer. One read per path however many metrics ask at the same time. */
export async function load(path, worker = 'profit', { maxAge = 60e3, fresh = false } = {}) {
  try {
    const rec = await readRec(path, { worker, maxAge, fresh });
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
