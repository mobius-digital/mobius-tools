/* Creative > Library: the reads (GET only, through reads.js load()) and the page's one write wrapper. The sample world
   answers inside this folder (sample.js), so data.js is not edited.
     assetsFor(act, filters, { fresh })   GET /api/assets?act=&q=&people=&setting=&source=&limit=400   (ah; the engine serves it)
     inspoFor(act, { fresh })             GET /api/inspo?act=                                          (profit; the engine serves it)
     linkFor(act)                         GET /api/brand/assets-link?act=                              (ah; a failure is fine)
     madeFor(act, { fresh })              GET /api/production/files?act=                               (ah: every finished file on
                                          the brand's Production cards, newest 400; a client reads its own brand)
     send(name, body)                     write.js write(name), but an answer of HTTP 200 with { error } throws the
                                          server's words too
   Each read answers { data, asOf, error }: an error is never drawn as an empty library. */

import { isSample, ApiError } from '../../../data.js';
import { load, enc, SAMPLE_AGE } from '../../../reads.js';
import { write } from '../../../write.js';
import { assetQuery } from './model.js';
import { sampleAssets, sampleInspo, sampleLink, sampleMade } from './sample.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
const said = e => (e ? String(e.message || e) : null);

/** The photos with the filters the server takes. */
export async function assetsFor(act, filters = {}, { fresh = false } = {}) {
  if (isSample()) { await wait(50); return { data: sampleAssets(act, filters), asOf: Date.now() - SAMPLE_AGE, error: null }; }
  const r = await load(assetQuery(act, filters), 'ah', { maxAge: 5 * 60e3, fresh });
  return { data: r.data, asOf: r.asOf, error: r.data ? null : said(r.error) || 'Could not read the photos' };
}
/** The saved reference ads, newest 200. */
export async function inspoFor(act, { fresh = false } = {}) {
  if (isSample()) { await wait(40); return { data: sampleInspo(act), asOf: Date.now() - SAMPLE_AGE, error: null }; }
  const r = await load('/api/inspo?act=' + enc(act), 'profit', { maxAge: 5 * 60e3, fresh });
  return { data: r.data, asOf: r.asOf, error: r.data ? null : said(r.error) || 'Could not read the reference ads' };
}
/** Every finished file uploaded to the brand's Production cards, newest first. */
export async function madeFor(act, { fresh = false } = {}) {
  if (isSample()) { await wait(45); return { data: sampleMade(act), asOf: Date.now() - SAMPLE_AGE, error: null }; }
  const r = await load('/api/production/files?act=' + enc(act), 'ah', { maxAge: 5 * 60e3, fresh });
  return { data: r.data, asOf: r.asOf, error: r.data ? null : said(r.error) || 'Could not read the files' };
}
/** The brand's folder link ({ url, label, kind }), or null. Never a failure. */
export async function linkFor(act) {
  if (isSample()) return sampleLink(act);
  const r = await load('/api/brand/assets-link?act=' + enc(act), 'ah', { maxAge: 30 * 60e3 });
  return r.data && r.data.url ? r.data : null;
}

/** The one door for this page's writes. */
export async function send(name, body) {
  const j = await write(name, body);
  if (j && j.error) throw new ApiError(String(j.error), 200, j);
  return j || {};
}
/** The server's words for a refusal, plain. */
export const why = e => String((e && e.message) || 'That did not save. Try again.').replace(/^HTTP 403$/, 'You can look here but not change things.');
