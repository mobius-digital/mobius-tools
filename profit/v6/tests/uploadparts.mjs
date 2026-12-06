// node tests/uploadparts.mjs (from profit/v6). Big files in parts (2026-12-06): the part plan (equal parts, R2's 10,000
// part limit, 5 GB), sending them a few at a time with retries, cancel and failure, and the write door's parts upload
// end to end against a stand-in worker (start, parts, finish, abort; the same answer a small upload gets). Also the
// card pop-up's progress words and its Cancel upload.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done } from './_fixtures.mjs';
import { ONE_SHOT, PART, MB, MAX_PARTS, partSize, planParts, sendParts, cancelled, retryable } from '../uploadparts.js';
import { write, setWriter } from '../write.js';
import { setReader, ApiError } from '../data.js';
import { workers, LS } from '../config.js';
import { progressWords, sizeWords } from '../pages/creative/board7-model.js';
import { uploadVersion } from '../pages/creative/reads.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const STORE = new Map([[LS.tok, 'test-token-1']]);
globalThis.localStorage = { getItem: k => (STORE.has(k) ? STORE.get(k) : null), setItem: (k, v) => STORE.set(k, String(v)), removeItem: k => STORE.delete(k) };
const NO_NET = async () => { throw new Error('no network in tests'); };
const GB = 1024 * MB;
const noWait = () => Promise.resolve();

await ok('the plan: 10 MB parts, every part but the last the same size, a 5 GB file in 512 parts, never past 10,000', () => {
  assert.equal(partSize(1), PART);
  assert.equal(partSize(5 * GB), PART);
  const five = planParts(5 * GB);
  assert.equal(five.length, 512);
  assert.ok(five.slice(0, -1).every(p => p.end - p.start === PART));
  assert.equal(five.at(-1).end, 5 * GB);
  assert.deepEqual(planParts(25 * MB).map(p => [p.n, p.start, p.end]), [[1, 0, 10 * MB], [2, 10 * MB, 20 * MB], [3, 20 * MB, 25 * MB]]);
  const huge = 200 * GB;
  assert.ok(partSize(huge) > PART && partSize(huge) % MB === 0);
  assert.ok(planParts(huge).length <= MAX_PARTS);
  assert.equal(planParts(0).length, 1, 'an empty file is one empty part');
  assert.ok(ONE_SHOT < 95 * MB, 'the one request path stays under the worker cap');
});

await ok('sendParts: every part once, at most four at a time, in order, progress in bytes', async () => {
  let now = 0, most = 0;
  const seen = [], ticks = [];
  const out = await sendParts({ size: 95, part: 10, wait: noWait, onProgress: p => ticks.push(p.sent),
    send: async p => { now++; most = Math.max(most, now); seen.push(p.n); await new Promise(r => setTimeout(r, (p.n * 7) % 5)); now--; return { partNumber: p.n, etag: 'e' + p.n }; } });
  assert.deepEqual(out.map(p => p.partNumber), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual(out.map(p => p.etag), out.map(p => 'e' + p.partNumber));
  assert.deepEqual([...seen].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.ok(most <= 4 && most > 1, 'parallel, four at most');
  assert.equal(ticks[0], 0); assert.equal(ticks.at(-1), 95);
  assert.deepEqual(ticks, [...ticks].sort((a, b) => a - b), 'never goes back');
});

await ok('a part that drops or meets a 5xx is tried again; a 4xx is not; three retries then it fails and the rest stop', async () => {
  const tries = new Map(), waits = [];
  const out = await sendParts({ size: 30, part: 10, wait: ms => { waits.push(ms); return Promise.resolve(); },
    send: async p => { const t = (tries.get(p.n) || 0) + 1; tries.set(p.n, t); if (p.n === 2 && t < 3) throw new ApiError(t === 1 ? 'The connection dropped. Try again.' : 'HTTP 503', t === 1 ? 0 : 503); return { partNumber: p.n, etag: 'e' + p.n }; } });
  assert.equal(out.length, 3); assert.equal(tries.get(2), 3); assert.deepEqual(waits, [1000, 3000], 'waits longer each time');
  assert.equal(retryable(new ApiError('x', 400)), false); assert.equal(retryable(new ApiError('x', 429)), true); assert.equal(retryable(new ApiError('x', 0)), true);
  let n400 = 0;
  await assert.rejects(sendParts({ size: 10, part: 10, wait: noWait, send: async () => { n400++; throw new ApiError('That upload does not belong to this card.', 400); } }), /does not belong/);
  assert.equal(n400, 1, 'a refusal is not retried');
  const sent = [];
  await assert.rejects(sendParts({ size: 200, part: 10, atOnce: 2, wait: noWait, send: async p => { sent.push(p.n); if (p.n === 1) throw new ApiError('HTTP 500', 500); return { partNumber: p.n, etag: 'e' }; } }), e => e.status === 500);
  assert.equal(sent.filter(n => n === 1).length, 4, 'the first try and three more');
  assert.ok(sent.length < 20, 'the parts after the failure were not sent');
});

await ok('a cancel stops the parts in flight and throws a cancelled error', async () => {
  const ctrl = new AbortController();
  let started = 0;
  const p = sendParts({ size: 100, part: 10, signal: ctrl.signal, wait: noWait,
    send: (part, sig) => new Promise((res, rej) => { started++; if (started === 3) setTimeout(() => ctrl.abort(), 0); sig.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' })), { once: true }); }) });
  await assert.rejects(p, e => cancelled(e) && e.message === 'Upload cancelled.');
  assert.ok(started <= 4, 'nothing new starts after the cancel');
  const pre = new AbortController(); pre.abort();
  let none = 0;
  await assert.rejects(sendParts({ size: 10, part: 10, signal: pre.signal, send: async () => { none++; } }), e => cancelled(e));
  assert.equal(none, 0);
});

/* a stand-in account-health worker: the four routes, R2 in a Map */
function fakeWorker({ failPart = 0, failTimes = 0, status = 503 } = {}) {
  const ah = workers().ah, log = [], uploads = new Map(), fails = new Map();
  let nextId = 0;
  const reply = (code, j) => ({ ok: code >= 200 && code < 300, status: code, json: async () => j });
  const fn = async (url, init = {}) => {
    const u = new URL(url);
    assert.ok(String(url).startsWith(ah + '/'), 'to the account-health worker');
    assert.equal(init.headers.Authorization, 'Bearer test-token-1');
    if (init.signal && init.signal.aborted) throw Object.assign(new Error('aborted'), { name: 'AbortError' });
    const p = u.pathname, q = u.searchParams;
    log.push({ p, verb: init.method, q: Object.fromEntries(q), body: init.body });
    if (p === '/api/production/upload') return reply(200, { ok: true, file: { id: 'small', version: 1 } });
    if (p === '/api/production/upload/start') { const k = 'work/brand_northlake_golf/card_434/' + (++nextId); uploads.set(k, new Map()); return reply(200, { ok: true, key: k, uploadId: 'u' + nextId, part: 24 * MB }); }
    if (p === '/api/production/upload/part') {
      assert.equal(init.method, 'PUT'); assert.equal(init.headers['Content-Type'], 'application/octet-stream');
      const n = +q.get('n');
      if (n === failPart && (fails.get(n) || 0) < failTimes) { fails.set(n, (fails.get(n) || 0) + 1); return reply(status, { error: 'HTTP ' + status }); }
      const buf = Buffer.from(await init.body.arrayBuffer());
      uploads.get(q.get('key')).set(n, buf);
      return reply(200, { ok: true, partNumber: n, etag: 'e' + n + '-' + buf.length });
    }
    if (p === '/api/production/upload/finish') {
      const b = JSON.parse(init.body), parts = uploads.get(b.key);
      const whole = Buffer.concat(b.parts.map(x => parts.get(x.partNumber)));
      return reply(200, { ok: true, file: { id: 'big', version: 4, ad: b.ad, size: whole.length, kind: b.kind, name: b.name }, whole: whole.toString('latin1'), sent: b });
    }
    if (p === '/api/production/upload/abort') { const b = JSON.parse(init.body); uploads.delete(b.key); return reply(200, { ok: true, aborted: true }); }
    return reply(404, { error: 'no route' });
  };
  return { fn, log, uploads };
}
const bigFile = (mb, type = 'video/quicktime') => {
  const bytes = Buffer.alloc(mb * MB);
  for (let i = 0; i < bytes.length; i += 4096) bytes[i] = (i / 4096) % 251;
  return { blob: new Blob([bytes], { type }), bytes };
};

await ok('a small file still goes as one request; a big one goes in parts and lands as the same file row', async () => {
  setWriter(null); setReader(null);
  const w = fakeWorker();
  globalThis.fetch = w.fn;
  const small = await write('prod.upload', { file: new Blob(['x'.repeat(1000)], { type: 'image/png' }), query: { id: 'card_434', kind: 'version', name: 'a.png', ad: '434-1', log: '1' } });
  assert.equal(small.file.id, 'small'); assert.deepEqual(w.log.map(x => x.p), ['/api/production/upload']);
  w.log.length = 0;
  const { blob, bytes } = bigFile(25);
  const ticks = [];
  const j = await write('prod.upload', { file: blob, query: { id: 'card_434', kind: 'version', name: '434-2 cut.mov', ad: '434-2', log: '1' }, onProgress: p => ticks.push(p) });
  const paths = w.log.map(x => x.p);
  assert.equal(paths[0], '/api/production/upload/start'); assert.equal(paths.at(-1), '/api/production/upload/finish');
  assert.equal(paths.filter(x => x === '/api/production/upload/part').length, 3, '25 MB = 10 + 10 + 5');
  assert.deepEqual(w.log[0].q, { id: 'card_434', kind: 'version', name: '434-2 cut.mov', ad: '434-2', type: 'video/quicktime', size: String(25 * MB) });
  assert.equal(j.file.id, 'big'); assert.equal(j.file.ad, '434-2'); assert.equal(j.file.size, 25 * MB);
  assert.equal(j.whole, bytes.toString('latin1'), 'the bytes arrive whole, in order');
  assert.deepEqual({ kind: j.sent.kind, ad: j.sent.ad, log: j.sent.log, name: j.sent.name, type: j.sent.type, size: j.sent.size }, { kind: 'version', ad: '434-2', log: '1', name: '434-2 cut.mov', type: 'video/quicktime', size: 25 * MB });
  assert.deepEqual(j.sent.parts.map(p => p.partNumber), [1, 2, 3]);
  assert.equal(ticks[0].sent, 0); assert.equal(ticks.at(-1).sent, 25 * MB); assert.equal(ticks.at(-1).total, 25 * MB);
  globalThis.fetch = NO_NET;
});

await ok('a part the worker fails twice is sent again and the file still lands', async () => {
  setWriter(null);
  const w = fakeWorker({ failPart: 2, failTimes: 2 });
  globalThis.fetch = w.fn;
  const realTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (f, ms, ...a) => realTimeout(f, 0, ...a);   // no real backoff in a test
  try {
    const j = await write('prod.upload', { file: bigFile(25).blob, query: { id: 'card_434', kind: 'version', name: 'x.mov', ad: '434-2', log: '1' } });
    assert.equal(j.file.id, 'big');
    assert.equal(w.log.filter(x => x.p === '/api/production/upload/part' && x.q.n === '2').length, 3);
  } finally { globalThis.setTimeout = realTimeout; globalThis.fetch = NO_NET; }
});

await ok('a part that keeps failing: the upload is aborted on the worker and the server words come back', async () => {
  setWriter(null);
  const w = fakeWorker({ failPart: 1, failTimes: 99, status: 500 });
  globalThis.fetch = w.fn;
  const realTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (f, ms, ...a) => realTimeout(f, 0, ...a);
  try {
    await assert.rejects(write('prod.upload', { file: bigFile(25).blob, query: { id: 'card_434', kind: 'version', name: 'x.mov' } }), e => e instanceof ApiError && e.status === 500 && !e.cancelled);
    const paths = w.log.map(x => x.p);
    assert.equal(paths.at(-1), '/api/production/upload/abort'); assert.ok(!paths.includes('/api/production/upload/finish'));
    assert.equal(w.uploads.size, 0, 'nothing left on the worker');
    assert.deepEqual(Object.keys(JSON.parse(w.log.at(-1).body)).sort(), ['id', 'key', 'uploadId']);
  } finally { globalThis.setTimeout = realTimeout; globalThis.fetch = NO_NET; }
});

await ok('Cancel: the parts stop, the worker drops the upload, the error says cancelled; a 401 at the start stops it', async () => {
  setWriter(null);
  const w = fakeWorker();
  const ctrl = new AbortController();
  let parts = 0;
  globalThis.fetch = async (url, init) => { if (String(url).includes('/upload/part') && ++parts === 2) ctrl.abort(); return w.fn(url, init); };
  await assert.rejects(uploadVersion('card_434', bigFile(45).blob, '434-2', { signal: ctrl.signal, onProgress: () => {} }), e => e instanceof ApiError && e.cancelled === true && e.message === 'Upload cancelled.');
  const paths = w.log.map(x => x.p);
  assert.equal(paths.at(-1), '/api/production/upload/abort'); assert.ok(!paths.includes('/api/production/upload/finish'));
  assert.equal(w.uploads.size, 0);
  /* cancelled before it started: nothing is sent */
  w.log.length = 0;
  const pre = new AbortController(); pre.abort();
  await assert.rejects(write('prod.upload', { file: bigFile(25).blob, query: { id: 'card_434' }, signal: pre.signal }), e => e.cancelled === true);
  assert.equal(w.log.length, 0);
  /* a session that ran out mid upload */
  globalThis.fetch = async url => (String(url).includes('/upload/start') ? { ok: false, status: 401, json: async () => ({ error: 'Sign in again' }) } : w.fn(url, {}));
  await assert.rejects(write('prod.upload', { file: bigFile(25).blob, query: { id: 'card_434' } }), e => e.status === 401 && e.message === 'Sign in again');
  globalThis.fetch = NO_NET;
});

await ok('the pop-up: percent and MB, a bar, Cancel upload, Finishing at 100%, 10 GB in the words', () => {
  assert.deepEqual(progressWords(0, 2 * GB), { pct: 0, text: '0%', bytes: '0 KB of 2.0 GB' });
  assert.deepEqual(progressWords(512 * MB, 2 * GB), { pct: 25, text: '25%', bytes: '512 MB of 2.0 GB' });
  assert.equal(progressWords(30 * MB, 30 * MB).pct, 100);
  assert.equal(progressWords(5, 0).pct, 0);
  assert.equal(sizeWords(1.4 * GB), '1.4 GB');
  const p = src('pages/creative/panel7.js');
  assert.match(p, /uploadVersion\(id, file, ad, \{ onProgress, signal: ctrl\.signal \}\)/);
  assert.match(p, /button\('Cancel upload'/);
  assert.match(p, /role: 'progressbar'/);
  assert.match(p, /'Finishing'/);
  assert.match(p, /addEventListener\('beforeunload'/);
  assert.match(p, /Upload cancelled\. Nothing was kept\./);
  assert.match(p, /up to 10 GB/);
  assert.ok(!/95 MB/.test(p), 'no 95 MB limit left in the pop-up');
});

done('uploadparts');
