/* Big files in parts (2026-12-06, Cole's Dec 1 walk: "Upload files over 95 MB inside the app"). Editors send videos of
   200 MB to 2 GB and one request to the worker tops out near 100 MB, so a file over ONE_SHOT goes up the standard
   Cloudflare way: an R2 multipart upload opened by the worker (prod.upstart), the file sliced into equal parts sent a
   few at a time (prod.uppart), then made whole (prod.upfinish), or dropped when it is cancelled or fails (prod.upabort).
   The finished file is the same file row a one request upload makes, on the same card.
   No network here: write.js hands in the sender, so this file stays plain and testable.
     ONE_SHOT          at or under this a file still goes as one request (the path small files always took)
     partSize(size)    10 MB parts; bigger for a file so big that 10 MB parts would pass R2's 10,000 part limit
     planParts(size)   [{ n, start, end }] every part but the last the same size (R2 needs that)
     sendParts(opts)   sends every part, AT_ONCE at a time; a part that fails for a reason that can pass (the
                       connection, the worker busy, a 5xx) is tried again TRIES more times, waiting longer each time;
                       the first part that still fails, or a cancel, stops the rest. -> [{ partNumber, etag }] in order.
     cancelled(e)      true for the error a cancel throws */

export const MB = 1024 * 1024;
export const ONE_SHOT = 20 * MB;
export const PART = 10 * MB;
export const MAX_PARTS = 10000;
export const AT_ONCE = 4;
export const TRIES = 3;
export const BACKOFF = [1000, 3000, 8000];

/** The part size for a file of `size` bytes: 10 MB, or whole MB big enough to keep under R2's part limit. */
export function partSize(size) {
  const need = Math.ceil((+size || 0) / MAX_PARTS / MB) * MB;
  return Math.max(PART, need);
}
/** The parts of a file: n from 1, byte ranges [start, end). An empty file is one empty part. */
export function planParts(size, part = partSize(size)) {
  const total = Math.max(1, Math.ceil((+size || 0) / part));
  return Array.from({ length: total }, (_, i) => ({ n: i + 1, start: i * part, end: Math.min(+size || 0, (i + 1) * part) }));
}

/** The error a cancel throws (also what a cancelled send is turned into). */
export function cancelError() {
  const e = new Error('Upload cancelled.');
  e.cancelled = true; e.status = 0;
  return e;
}
export const cancelled = e => !!(e && (e.cancelled || e.name === 'AbortError'));
/** Worth another try: the connection (no status), a timeout, too many at once, or the worker's own failure. */
export const retryable = e => !cancelled(e) && (!e || !e.status || e.status === 408 || e.status === 429 || e.status >= 500);
const sleep = ms => new Promise(r => setTimeout(r, ms));

/** Send every part of a file.
    { size, part, send(p, signal) -> { partNumber, etag }, onProgress({ sent, total, parts, done }), signal, atOnce,
      tries, wait(ms) }. sent counts the bytes of parts that are up (a part counts once it is stored). */
export async function sendParts({ size, part, send, onProgress, signal, atOnce = AT_ONCE, tries = TRIES, wait = sleep }) {
  const plan = planParts(size, part || partSize(size));
  const inner = new AbortController();
  const stop = () => inner.abort();
  if (signal) { if (signal.aborted) throw cancelError(); signal.addEventListener('abort', stop, { once: true }); }
  const got = new Array(plan.length);
  let next = 0, sent = 0, done = 0, failed = null;
  const tell = () => { if (onProgress) { try { onProgress({ sent, total: +size || 0, parts: plan.length, done }); } catch { /* the screen's problem */ } } };
  tell();
  const one = async p => {
    for (let t = 0; ; t++) {
      if (inner.signal.aborted) throw failed || cancelError();
      try {
        const r = await send(p, inner.signal);
        if (!r || !r.etag) throw Object.assign(new Error('The worker did not keep part ' + p.n + '.'), { status: 502 });
        return { partNumber: +r.partNumber || p.n, etag: String(r.etag) };
      } catch (e) {
        if (inner.signal.aborted) throw failed || cancelError();
        if (cancelled(e)) throw cancelError();
        if (t >= tries || !retryable(e)) throw e;
        await wait(BACKOFF[Math.min(t, BACKOFF.length - 1)]);
      }
    }
  };
  const lane = async () => {
    while (next < plan.length && !inner.signal.aborted) {
      const p = plan[next++];
      try {
        got[p.n - 1] = await one(p);
        sent += p.end - p.start; done++;
        tell();
      } catch (e) {
        if (!failed) { failed = cancelled(e) ? cancelError() : e; inner.abort(); }
        return;
      }
    }
  };
  try {
    await Promise.all(Array.from({ length: Math.min(Math.max(1, atOnce), plan.length) }, lane));
  } finally {
    if (signal) signal.removeEventListener('abort', stop);
  }
  if (signal && signal.aborted) throw cancelError();
  if (failed) throw failed;
  return got;
}
