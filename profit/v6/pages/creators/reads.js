/* Creators: the reads (GET only, through data.js and reads.js load()) and the page's write door. None of these routes
   is in the engine, so every read goes to the account-health worker. The sample world answers from sample.js.
     viewFor(act, { fresh })      GET /api/trybe?act=          has_key, synced_at, account, counts, queue, live, creators
     reviewFor(act, { fresh })    GET /api/trybe/review?act=   team only; never asked for a brand with no key (it answers 400)
     readAll(act, { fresh })      both, the review only when has_key
     videoLink(act, sub)          GET /api/trybe/video          a 20 minute link: always a new read, one retry
     review({ act, id, decision, comment })   trybe.review, then both reads again (fresh)
     refresh(act)                 trybe.sync, then both reads again (fresh)
     send(name, body)             write.js write(name), but a 200 answer with { error } throws the server's words */

import { read, isSample, ApiError } from '../../data.js';
import { load, enc } from '../../reads.js';
import { write } from '../../write.js';
import { reviewBody } from './model.js';
import { sampleView, sampleReview, sampleVideo } from './sample.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
const words = e => String((e && e.message) || e || 'Could not read the creator program');

/** -> { data, asOf, state: 'ok'|'error', stateNote } */
export async function viewFor(act, { fresh = false } = {}) {
  if (isSample()) { await wait(60); return { data: sampleView(act), asOf: Date.now() - 4 * 60e3, state: 'ok', stateNote: null }; }
  const r = await load('/api/trybe?act=' + enc(act), 'ah', { maxAge: 60e3, fresh });
  if (!r.data) return { data: null, asOf: null, state: 'error', stateNote: r.error ? words(r.error) : 'Could not read the creator program' };
  return { data: r.data, asOf: r.asOf, state: 'ok', stateNote: null };
}
/** -> { data, state, stateNote } */
export async function reviewFor(act, { fresh = false } = {}) {
  if (isSample()) {
    await wait(40);
    try { return { data: sampleReview(act), state: 'ok', stateNote: null }; } catch (e) { return { data: null, state: 'error', stateNote: words(e) }; }
  }
  const r = await load('/api/trybe/review?act=' + enc(act), 'ah', { maxAge: 60e3, fresh });
  if (!r.data) return { data: null, state: 'error', stateNote: r.error ? words(r.error) : 'Could not read the videos waiting' };
  return { data: r.data, state: 'ok', stateNote: null };
}
/** The program and, when the brand has a key, the videos waiting. A brand with no key never asks for the review. */
export async function readAll(act, { fresh = false } = {}) {
  const v = await viewFor(act, { fresh });
  if (v.state === 'error') return { view: null, review: null, asOf: null, error: v.stateNote };
  if (!v.data.has_key) return { view: v.data, review: null, asOf: v.asOf, error: null };
  const r = await reviewFor(act, { fresh });
  return { view: v.data, review: r.state === 'ok' ? r.data : null, reviewError: r.state === 'ok' ? null : r.stateNote, asOf: v.asOf, error: null };
}

/** The video's file link. Trybe's link lasts 20 minutes, so it is read when someone presses play, never kept, and
    tried once more on a failure. -> url (string) or null when there is no file. Throws after the second failure. */
export async function videoLink(act, sub) {
  if (isSample()) { await wait(40); return sampleVideo(act, sub).url; }
  const path = '/api/trybe/video?act=' + enc(act) + '&sub=' + enc(sub);
  let last = null;
  for (let i = 0; i < 2; i++) {
    try { const j = await read(path, { worker: 'ah', fresh: true, maxAge: 0 }); return (j && j.url) || null; }
    catch (e) { last = e; }
  }
  throw last;
}

/** The one door for this page's writes. */
export async function send(name, body) {
  const j = await write(name, body);
  if (j && j.error) throw new ApiError(String(j.error), 200, j);
  return j || {};
}
/** Review one video. The body is checked first (a refusal sends nothing); after a success both reads are new. */
export async function review({ act, id, decision, comment } = {}) {
  const body = reviewBody({ act, id, decision, comment });
  const r = await send('trybe.review', body);
  const again = await readAll(act, { fresh: true });
  return { answer: r, ...again };
}
/** Read Trybe again now (the worker pulls from Trybe), then both reads new. */
export async function refresh(act) {
  await send('trybe.sync', { act });
  return readAll(act, { fresh: true });
}
/** The server's words for a refusal, plain. */
export const why = e => String((e && e.message) || 'That did not save. Try again.').replace(/^HTTP 403$/, 'You can look here but not change things.');
