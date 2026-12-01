/* Tracking: the reads (GET through data.js read(), account-health /api/adtags/check) and the one write door
   (write.js: 'adtags.check', 'adtags.apply', 'google.suffix'). The sample world answers from sample.js and sends nothing. */

import { read, isSample } from '../../data.js';
import { write } from '../../write.js';
import { sampleOverview, sampleBrand, sampleAnswer } from './sample.js';

/** Every brand's last nightly tag counts (no live read). -> { brands: [...] } */
export async function loadOverview() {
  if (isSample()) return sampleOverview();
  return read('/api/adtags/check', { worker: 'ah', maxAge: 60e3 });
}
/** One brand, live from Meta, Google and TikTok (the worker keeps it 15 minutes; fresh asks again). */
export async function loadBrand(act, { fresh = false } = {}) {
  if (isSample()) return sampleBrand(act);
  return read('/api/adtags/check?act=' + encodeURIComponent(act) + (fresh ? '&fresh=1' : ''), { worker: 'ah', maxAge: 0, fresh: true });
}
/** A named write. A worker answer with an error is thrown, so the page shows the worker's own words. */
export async function send(name, body) {
  if (name === 'adtags.check' && body.dry !== true) throw new Error('A check is always a dry run.');
  const j = await write(name, body);
  if (j && j.sample) return sampleAnswer(name, body);
  if (j && j.error) throw new Error(j.error);
  return j;
}
