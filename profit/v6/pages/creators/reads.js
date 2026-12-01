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

const is4xx = e => !!e && +e.status >= 400 && +e.status < 500;
/** The video's file link. Trybe's link lasts 20 minutes, so it is read when someone presses play, never kept, and
    tried once more after a network or server failure (never after a 4xx: the same ask gets the same no). A 404 means
    the video is not in the brand's last read. -> url (string) or null when there is no file. */
export async function videoLink(act, sub) {
  if (isSample()) { await wait(40); return sampleVideo(act, sub).url; }
  const path = '/api/trybe/video?act=' + enc(act) + '&sub=' + enc(sub);
  let last = null;
  for (let i = 0; i < 2; i++) {
    try { const j = await read(path, { worker: 'ah', fresh: true, maxAge: 0 }); return (j && j.url) || null; }
    catch (e) {
      last = e;
      if (+e.status === 404) throw new ApiError('This video is not in the last read. Press Refresh to read it from Trybe.', 404);
      if (is4xx(e)) break;
    }
  }
  throw last;
}

/** The one door for this page's writes. */
export async function send(name, body) {
  const j = await write(name, body);
  if (j && j.error) throw new ApiError(String(j.error), 200, j);
  return j || {};
}
/* One review per video for the life of the tab: id -> 'sending' | 'done'. Approve pays the creator, so a second
   press, a second sheet, a confirm answered after the first send, or a retry after a lost answer must never send
   again. 'done' is never cleared; 'sending' is cleared only when the worker said no and the video is still waiting. */
const SENT = new Map();
/** 'sending', 'done' or null for a video id. */
export const reviewState = id => SENT.get(String(id || '')) || null;
/** Tests only: forget every review sent in this tab. */
export const resetSent = () => SENT.clear();

/** Is this video still waiting in Trybe? A new read of the review list. -> true | false | null (could not tell) */
async function stillPending(act, id) {
  const r = await reviewFor(act, { fresh: true });
  if (r.state !== 'ok' || !r.data || !Array.isArray(r.data.items)) return null;
  return r.data.items.some(x => x.id === id);
}
const ALREADY = 'Already reviewed. This video is no longer waiting in Trybe.';
/* the network, not the worker: no answer, a status 0, or a server error */
const lost = e => !(e && e.status === 200) && !is4xx(e);

/** Review one video. The body is checked first (a refusal sends nothing); an approve first checks with a new read
    that the video is still waiting. After a yes both reads are new; when that read fails the answer still comes back
    (readError) so the page can take the video off by itself. -> { answer, view, review, readError } */
export async function review({ act, id, decision, comment } = {}) {
  const body = reviewBody({ act, id, decision, comment });
  const was = SENT.get(body.id) || null;
  if (was === 'done') throw new ApiError(ALREADY, 0);
  if (was === 'sending') throw new ApiError('This video is being sent already. Wait for the answer.', 0);
  SENT.set(body.id, 'sending');
  /* before an approve, and before any try after a lost answer ('unknown'): is it still waiting? */
  if (decision === 'approve' || was === 'unknown') {
    const p = await stillPending(act, body.id).catch(() => null);
    if (p === false) { SENT.set(body.id, 'done'); throw new ApiError(ALREADY, 0); }
    if (p === null) {
      if (was === 'unknown') SENT.set(body.id, 'unknown'); else SENT.delete(body.id);
      throw new ApiError('Could not check that this video is still waiting in Trybe. Nothing was sent. Try again.', 0);
    }
  }
  let r;
  try { r = await send('trybe.review', body); }
  catch (e) {
    /* a lost answer may still have landed: ask Trybe again before anyone can press twice */
    if (lost(e)) {
      const p = await stillPending(act, body.id).catch(() => null);
      if (p === false) { SENT.set(body.id, 'done'); throw new ApiError(ALREADY, 0); }
      if (p === null) { SENT.set(body.id, 'unknown'); throw new ApiError('No answer from Trybe, so it may have gone through. Press the button again to check first.', 0); }
    }
    SENT.delete(body.id);
    throw e;
  }
  SENT.set(body.id, 'done');
  let again;
  try { again = await readAll(act, { fresh: true }); } catch (e) { again = { view: null, review: null, error: words(e) }; }
  return { answer: r, view: again.view, review: again.review, readError: again.error || again.reviewError || null };
}
/** Read Trybe again now (the worker pulls from Trybe), then both reads new. */
export async function refresh(act) {
  await send('trybe.sync', { act });
  return readAll(act, { fresh: true });
}
/** The server's words for a refusal, plain. */
export const why = e => String((e && e.message) || 'That did not save. Try again.').replace(/^HTTP 403$/, 'You can look here but not change things.');
