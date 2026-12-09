/* Buying check-in: the reads (GET only, through reads.js load()). ah GET /api/buying-checkin (the brand chips),
   GET /api/buying-checkin?act=&slot= (one brand's calls: fast) and ?act=&part=why (the store, funnel and credit: the
   slow half, read after the calls are on screen and kept). Owner only. The sample world answers from sample.js. */
import { isSample } from '../../data.js';
import { load } from '../../reads.js';
import { sampleChips, sampleCalls, sampleWhy } from './sample.js';

const wait = (ms = 40) => new Promise(r => setTimeout(r, ms));
const enc = encodeURIComponent;

export async function readChips({ fresh = false } = {}) {
  if (isSample()) { await wait(); return { data: sampleChips(), error: null }; }
  return load('/api/buying-checkin' + (fresh ? '?fresh=1' : ''), 'ah', { maxAge: fresh ? 0 : 5 * 60e3, fresh });
}
export async function readCalls(act, slot, { fresh = false } = {}) {
  if (isSample()) { await wait(); return { data: sampleCalls(act, slot), error: null }; }
  const q = '/api/buying-checkin?act=' + enc(act) + (slot ? '&slot=' + enc(slot) : '') + (fresh ? '&fresh=1' : '');
  return load(q, 'ah', { maxAge: fresh ? 0 : 30e3, fresh });
}
export async function readWhy(act, { fresh = false } = {}) {
  if (isSample()) { await wait(250); return { data: sampleWhy(act), error: null }; }
  const q = '/api/buying-checkin?act=' + enc(act) + '&part=why' + (fresh ? '&fresh=1' : '');
  return load(q, 'ah', { maxAge: fresh ? 0 : 10 * 60e3, fresh });
}
