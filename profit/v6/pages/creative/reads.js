/* Creative > Production: the reads (GET only, through data.js read() and reads.js load()) and the page's one write
   wrapper. None of these routes is in the engine, so every read goes to the account-health worker. The sample world
   answers inside this folder (sample.js), so data.js is not edited.
     boardFor(act, { client, fresh })   GET /api/production?act=   (a client login gets needs and coming)
     cardFor(id)                        GET /api/production/card?id=   (always a new read)
     photosFor()                        GET /api/production/photos  (team only; a failure is fine)
     mentionsFor()                      GET /api/production/mentions?act=all  (the new look: the comments that @mention
                                        me on every brand I can see, unread marked; null when it cannot be read)
     alertsFor()                        the sample world's team alerts for the bell (a card given to me,
                                        changes asked, due or late); null for real: those arrive as /api/notices rows)
     send(name, body)                   write.js write(name), but an answer of HTTP 200 with { error } throws the
                                        server's words too (several of these routes refuse that way)
     uploadVersion(id, file, ad, { onProgress, signal })
                                        Update in the new look: prod.upload, the file as the body, the next version of
                                        that ad, written on the card's history (log=1). Over 20 MB write.js sends it in
                                        parts; onProgress({ sent, total }) as it goes, signal cancels it. A video gets
                                        its poster frame right after (posters.js).
   A card the team opens also gets posters for its videos that have none yet (cardFor, in the background). */

import { read, isSample, ApiError } from '../../data.js';
import { load, enc } from '../../reads.js';
import { write } from '../../write.js';
import { sampleBoard, sampleCard, sampleMentions, sampleAlerts } from './sample.js';
import { can } from '../../session.js';
import { posterAfterUpload, fillPosters } from './posters.js';

const wait = ms => new Promise(r => setTimeout(r, ms));

/** -> { data, asOf, state: 'ok'|'error', stateNote } */
export async function boardFor(act, { client = false, fresh = false } = {}) {
  if (isSample()) { await wait(60); return { data: sampleBoard(act, { client }), asOf: Date.now() - 4 * 60e3, state: 'ok', stateNote: null }; }
  const r = await load('/api/production?act=' + enc(act), 'ah', { maxAge: 60e3, fresh });
  if (!r.data) return { data: null, asOf: null, state: 'error', stateNote: r.error ? String(r.error.message || r.error) : 'Could not read Production' };
  return { data: r.data, asOf: r.asOf, state: 'ok', stateNote: null };
}
/** One card's sheet. Throws ApiError when it cannot be read. */
export async function cardFor(id) {
  if (isSample()) { await wait(40); return sampleCard(id); }
  const sh = await read('/api/production/card?id=' + enc(id), { worker: 'ah', fresh: true, maxAge: 0 });
  if (can() && sh && sh.files) fillPosters(sh.files, send).catch(() => {});   // quietly, never holds the sheet
  return sh;
}
/** The team's photos by name ({}), never a failure. */
export async function photosFor() {
  if (isSample()) return {};
  try { const r = await read('/api/production/photos', { worker: 'ah', maxAge: 10 * 60e3 }); return (r && r.photos) || {}; }
  catch { return {}; }
}

/** The one door for this page's writes. */
export async function send(name, body) {
  const j = await write(name, body);
  if (j && j.error) throw new ApiError(String(j.error), 200, j);
  return j || {};
}
/** The server's words for a refusal, plain. */
export const why = e => String((e && e.message) || 'That did not save. Try again.').replace(/^HTTP 403$/, 'You can look here but not change things.');
/** The comments that @mention the signed-in person, every brand they can see. Never a failure: null. */
export async function mentionsFor() {
  if (isSample()) { await wait(30); return sampleMentions(); }
  try { return await read('/api/production/mentions?act=all', { worker: 'ah', fresh: true, maxAge: 0 }); }
  catch { return null; }
}
/** Update: a new version of one ad on the card (ad '' = the file name decides, as the current app does). */
export function uploadVersion(id, file, ad = '', { onProgress, signal } = {}) {
  const body = { file, query: { id, kind: 'version', name: (file && file.name) || '', ad: ad || '', log: '1' } };
  if (onProgress) body.onProgress = onProgress;
  if (signal) body.signal = signal;
  return send('prod.upload', body).then(j => { posterAfterUpload(file, j, send).catch(() => {}); return j; });
}
/** Team alerts for the bell (prod-api.md). Never a failure: null (the bell leaves the rows out). */
export async function alertsFor() {
  if (isSample()) return sampleAlerts();
  return null;   // the real alerts arrive as bell notices (GET /api/notices, button kind 'card'), prod-api.md
}
/** A reference (card v4, 2026-12-16): inspo or a photo to use, never an ad. kind insp, so it never becomes a version and
    never moves the card; ad names the ad it is the layout inspo for ('' = a photo for the whole card). */
export function uploadRef(id, file, ad = '', { onProgress, signal } = {}) {
  const body = { file, query: { id, kind: 'insp', name: (file && file.name) || '', ad: ad || '' } };
  if (onProgress) body.onProgress = onProgress;
  if (signal) body.signal = signal;
  return send('prod.upload', body);
}
