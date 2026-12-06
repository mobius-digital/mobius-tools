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
import { sampleView, sampleReview, sampleVideo, sampleMoves } from './sample.js';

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
    const started = clock();
    try { const data = sampleReview(act); forgetBack(act, data, started); return { data, state: 'ok', stateNote: null }; } catch (e) { return { data: null, state: 'error', stateNote: words(e) }; }
  }
  const started = clock();
  const r = await load('/api/trybe/review?act=' + enc(act), 'ah', { maxAge: 60e3, fresh });
  if (!r.data) return { data: null, state: 'error', stateNote: r.error ? words(r.error) : 'Could not read the videos waiting' };
  /* a fresh read was taken after `started`; a kept one is as old as its asOf */
  const asOf = typeof r.asOf === 'number' ? r.asOf : Date.parse(r.asOf || '') || 0;
  forgetBack(act, r.data, fresh ? started : asOf);
  return { data: r.data, state: 'ok', stateNote: null };
}
/** The creator campaign as the graduate engine sees it (GET /api/trybe/creator-moves, team only, read only): the
    creator sets, the pool, the live creator ads (7 days, Triple Whale) and what the app suggests. Works with or without
    Trybe (Lucky runs its own creator app). A stored plan from before the sets were sent is planned again once.
    -> { data, state, stateNote }; data is null when the brand has no creator campaign id or the read failed. */
export async function movesFor(act, { fresh = false } = {}) {
  if (isSample()) { await wait(50); const d = sampleMoves(act); return { data: d.campaign ? d : null, state: 'ok', stateNote: d.campaign ? null : d.note }; }
  const path = '/api/trybe/creator-moves?act=' + enc(act);
  let r = await load(path, 'ah', { maxAge: 10 * 60e3, fresh });
  if (r.data && r.data.campaign && !Array.isArray(r.data.sets)) r = await load(path + '&fresh=1', 'ah', { maxAge: 10 * 60e3, fresh: true });
  if (!r.data) return { data: null, state: 'error', stateNote: r.error ? words(r.error) : 'Could not read the creator campaign' };
  if (!r.data.campaign) return { data: null, state: 'ok', stateNote: r.data.note || r.data.error || null };
  return { data: r.data, state: 'ok', stateNote: r.data.error || null };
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
/* One review per video: brand + submission id -> { s: 'sending' | 'unknown' | 'done', t, d (the decision) }.
   Approve pays the creator, so a second press, a second sheet, a confirm answered after the first send, another tab
   of this browser, or a retry after a lost answer must never send again. Kept in memory and, outside the sample
   world, in localStorage (shared by every tab of this browser; a blocked storage leaves the memory copy).
     done, approve       90 days (a cap on growth; a stale one is safe, Approve reads Trybe first)
     done, changes or reject   10 minutes, or until a review read taken after it still lists the id (a video sent
                         back comes back as pending with the same id)
     sending             10 minutes, then it reads as 'unknown' (a tab closed mid send: every decision checks first)
     unknown             90 days; the next try waits HOLD_MS after it was set, then reads Trybe before it sends
   'sending' is cleared when the worker said no. */
const LEDGER_KEY = 'lx6.creators.reviews';
const EXPIRE_MS = 10 * 60e3, LONG_MS = 90 * 864e5, HOLD_MS = 3000;
const MEM = new Map();
let clock = () => Date.now();
const keyOf = (act, id) => String(act || '') + '|' + String(id || '');
/* the sample world keeps the ledger in this tab's memory only */
const store = () => { if (isSample()) return null; try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; } };
function readStore() {
  const ls = store(); if (!ls) return {};
  try { const o = JSON.parse(ls.getItem(LEDGER_KEY) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; }
}
const RANK = { done: 3, sending: 2, unknown: 1 };
/** An entry as it reads now: null once it ran out; a 'sending' past 10 minutes reads as 'unknown'. */
function asNow(e) {
  if (!e || !RANK[e.s]) return null;
  const age = clock() - (+e.t || 0);
  if (e.s === 'done') return age < (e.d === 'approve' ? LONG_MS : EXPIRE_MS) ? e : null;
  if (e.s === 'sending') return age < EXPIRE_MS ? e : age < LONG_MS ? { ...e, s: 'unknown', stale: true } : null;
  return age < LONG_MS ? e : null;
}
function entry(act, id) {
  const k = keyOf(act, id);
  const ok = [MEM.get(k), readStore()[k]].map(asNow).filter(Boolean);
  if (!ok.length) return null;
  return ok.sort((x, y) => RANK[y.s] - RANK[x.s] || (+y.t || 0) - (+x.t || 0))[0];
}
/* Write one entry. Storage is read again right before the write and merged, so another tab's entries (written since
   this tab last looked) are kept; only entries that ran out are dropped. */
function mark(act, id, s, d) {
  const k = keyOf(act, id), e = s ? { s, t: clock(), ...(d ? { d } : {}) } : null;
  if (e) MEM.set(k, e); else MEM.delete(k);
  const ls = store(); if (!ls) return;
  try {
    const o = readStore();
    for (const [x, v] of Object.entries(o)) if (!asNow(v)) delete o[x];
    if (e) o[k] = e; else delete o[k];
    ls.setItem(LEDGER_KEY, JSON.stringify(o));
  } catch {}
}
/* A review read taken after a send back or a decline still lists the video: it is waiting again, forget the entry. */
function forgetBack(act, data, readAt) {
  const items = data && Array.isArray(data.items) ? data.items : [];
  for (const it of items) {
    const e = entry(act, it.id);
    if (e && e.s === 'done' && e.d !== 'approve' && readAt > (+e.t || 0)) mark(act, it.id, null);
  }
}
/** 'sending', 'unknown', 'done' or null for a brand's video. */
export const reviewState = (id, act) => { const e = entry(act, id); return e ? e.s : null; };
/** Tests only: forget this tab's memory copy (memory: true keeps localStorage, as another tab would see it), set the clock. */
export const resetSent = ({ memory = false } = {}) => { MEM.clear(); if (!memory) { const ls = store(); try { if (ls) ls.removeItem(LEDGER_KEY); } catch {} } };
export const setClock = fn => { clock = typeof fn === 'function' ? fn : () => Date.now(); };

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
  const prev = entry(act, body.id);
  const was = prev ? prev.s : null;
  if (was === 'done') throw new ApiError(ALREADY, 0);
  if (was === 'sending') throw new ApiError('This video is being sent from this browser already. Wait for the answer, or try again in a few minutes.', 0);
  /* after a lost answer Trybe may still be taking it in: wait a moment before the next check may send */
  if (was === 'unknown' && clock() - (+prev.t || 0) < HOLD_MS) throw new ApiError('Trybe may still be taking the last answer. Wait a few seconds, then try again.', 0);
  mark(act, body.id, 'sending');
  /* before an approve, and before any try after a lost answer ('unknown'): is it still waiting? */
  if (decision === 'approve' || was === 'unknown') {
    const p = await stillPending(act, body.id).catch(() => null);
    /* gone before this tab sent anything: someone else decided; kept 10 minutes, not as this tab's approve */
    if (p === false) { mark(act, body.id, 'done', 'seen'); throw new ApiError(ALREADY, 0); }
    if (p === null) {
      if (was === 'unknown') mark(act, body.id, 'unknown'); else mark(act, body.id, null);
      throw new ApiError('Could not check that this video is still waiting in Trybe. Nothing was sent. Try again.', 0);
    }
  }
  let r;
  try { r = await send('trybe.review', body); }
  catch (e) {
    /* a lost answer may still have landed: ask Trybe again. Gone = done; otherwise it stays 'unknown' (a list read
       right away can still show a video Trybe is about to take off), and the next try waits, then checks again. */
    if (lost(e)) {
      const p = await stillPending(act, body.id).catch(() => null);
      if (p === false) { mark(act, body.id, 'done', decision); throw new ApiError(ALREADY, 0); }
      mark(act, body.id, 'unknown');
      throw new ApiError('No answer from Trybe, so it may have gone through. Wait a few seconds, then press again to check first.', 0);
    }
    mark(act, body.id, null);
    throw e;
  }
  mark(act, body.id, 'done', decision);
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
