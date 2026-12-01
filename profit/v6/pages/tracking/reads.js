/* Tracking: the reads (GET through data.js read(): account-health /api/adtags/check, profit /api/shopify/pixel?act=all,
   /api/attr/coverage, /api/attr/compare and /api/attr/compare-all) and the one write door (write.js: 'adtags.check', 'adtags.apply', 'google.suffix',
   'pixel.set'). The sample world answers from sample.js and sends nothing. */

import { read, readRec, isSample } from '../../data.js';
import { write } from '../../write.js';
import { sampleOverview, sampleBrand, sampleAnswer, samplePixel, sampleCoverage, sampleCompare, sampleCompareAll } from './sample.js';

/** Tracking > Pixel: every brand with a store and its pixel state (profit /api/shopify/pixel?act=all, D1 only). */
export async function loadPixel() {
  if (isSample()) return samplePixel();
  return read('/api/shopify/pixel?act=all', { maxAge: 30e3 });
}
/** Tracking > Coverage: act 'all' (one line per brand) or one brand (per day). from/to YYYY-MM-DD, default the last 14 days. */
export async function loadCoverage(act = 'all', { from, to } = {}) {
  if (isSample()) return sampleCoverage(act);
  const q = new URLSearchParams({ act });
  if (from) q.set('from', from);
  if (to) q.set('to', to);
  return read('/api/attr/coverage?' + q.toString(), { maxAge: 60e3 });
}

/** Tracking > Side by side, one brand (profit /api/attr/compare): win '30' | '7' | 'life', model a Triple Whale model name. */
export async function loadCompare(act, { win = '30', model = 'lastPlatformClick', from, to } = {}) {
  if (isSample()) return sampleCompare(act, { win, model });
  const q = new URLSearchParams({ act, win, model });
  if (from) q.set('from', from);
  if (to) q.set('to', to);
  return read('/api/attr/compare?' + q.toString(), { maxAge: 5 * 60e3 });
}
/** Tracking > Side by side, every brand (profit /api/attr/compare-all), one line each. */
export async function loadCompareAll() {
  if (isSample()) return sampleCompareAll();
  return read('/api/attr/compare-all', { maxAge: 5 * 60e3 });
}

/** Every brand's last nightly tag counts (no live read). -> { brands: [...] } */
/** The overview with the time it was read (a saved copy keeps its own time). -> { data, asOf } */
export async function loadOverviewRec() {
  if (isSample()) return { data: await sampleOverview(), asOf: Date.now() };
  return readRec('/api/adtags/check', { worker: 'ah', maxAge: 60e3 });
}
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
