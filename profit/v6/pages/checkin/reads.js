/* Buying check-in: the reads (GET only, through reads.js load()). ah GET /api/buying-checkin (the brand chips) and
   GET /api/buying-checkin?act=&slot= (one brand), owner only. The sample world answers from sample.js. */
import { isSample } from '../../data.js';
import { load } from '../../reads.js';
import { sampleChips, sampleBrand } from './sample.js';

const wait = () => new Promise(r => setTimeout(r, 40));

export async function readChips({ fresh = false } = {}) {
  if (isSample()) { await wait(); return { data: sampleChips(), error: null }; }
  return load('/api/buying-checkin', 'ah', { maxAge: fresh ? 0 : 5 * 60e3, fresh });
}
export async function readBrand(act, slot, { fresh = false } = {}) {
  if (isSample()) { await wait(); return { data: sampleBrand(act, slot), error: null }; }
  const q = '/api/buying-checkin?act=' + encodeURIComponent(act) + (slot ? '&slot=' + encodeURIComponent(slot) : '') + (fresh ? '&fresh=1' : '');
  return load(q, 'ah', { maxAge: fresh ? 0 : 60e3, fresh });
}
