/* Morning report: the read (GET only, through reads.js load()). ah GET /api/morning-report?at=am|pm, owner only.
   The sample world answers from sample.js (?sample=1, &at=pm, &day=monday|first, &conn=day1). */
import { isSample } from '../../data.js';
import { load } from '../../reads.js';
import { sampleReport, sampleStates } from './sample.js';

const param = k => { try { return new URLSearchParams(location.search).get(k) || (new URLSearchParams(location.hash.split('?')[1] || '').get(k)); } catch { return null; } };
/** am before noon Central, pm after; ?at= (or the page's own switch) overrides. */
export const defaultAt = (now = Date.now()) => (+new Date(now).toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hourCycle: 'h23' }) < 12 ? 'am' : 'pm');

export async function readReport({ at, fresh = false } = {}) {
  const when = at || param('at') || defaultAt();
  if (isSample()) {
    await new Promise(r => setTimeout(r, 40));
    return { data: sampleReport({ at: when, day: param('day') || 'thu', conn: param('conn') || 'all', states: sampleStates() }), error: null };
  }
  return load('/api/morning-report?at=' + when, 'ah', { maxAge: fresh ? 0 : 5 * 60e3, fresh });
}
