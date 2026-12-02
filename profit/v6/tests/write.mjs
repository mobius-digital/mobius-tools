// node tests/write.mjs (from profit/v6). The write door: JSON body, the session token, sample mode sends nothing,
// the error shape, the read cache reset after a success, and the swappable writer.
import assert from 'node:assert/strict';
import { ok, done } from './_fixtures.mjs';
import { ApiError, setReader, read, isSample } from '../data.js';
import { write, setWriter, WRITES } from '../write.js';
import { workers, LS } from '../config.js';

/* a token in the session, as v5 stores it */
const STORE = new Map([[LS.tok, 'test-token-1']]);
globalThis.localStorage = { getItem: k => (STORE.has(k) ? STORE.get(k) : null), setItem: (k, v) => STORE.set(k, String(v)), removeItem: k => STORE.delete(k) };

const answer = (status, j) => ({ ok: status >= 200 && status < 300, status, headers: { get: () => 'application/json' }, json: async () => j });
const NO_NET = async () => { throw new Error('no network in tests'); };

await ok('the body is JSON, the token header is set, the method and path come from the list', async () => {
  setReader(null); setWriter(null);
  const seen = [];
  globalThis.fetch = async (url, init) => { seen.push({ url: String(url), init }); return answer(200, { ok: true, rev: 3 }); };
  const j = await write('calls.state', { id: 'call_1', ops: [{ path: ['theme'], set: 'Black Friday' }] });
  assert.deepEqual(j, { ok: true, rev: 3 });
  assert.equal(seen.length, 1);
  assert.equal(seen[0].url, workers().ah + WRITES['calls.state'].path);
  assert.equal(seen[0].init.method, 'PUT');
  assert.equal(seen[0].init.headers.Authorization, 'Bearer test-token-1');
  assert.equal(seen[0].init.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(seen[0].init.body), { id: 'call_1', ops: [{ path: ['theme'], set: 'Black Friday' }] });
  globalThis.fetch = NO_NET;
});
await ok('WRITES-4: the five sign in writes go with no Authorization header (a held client session is not sent)', async () => {
  setReader(null); setWriter(null);
  const seen = [];
  globalThis.fetch = async (url, init) => { seen.push({ name: String(url), init }); return answer(200, { ok: true }); };
  for (const name of ['auth.google', 'auth.link', 'auth.redeem', 'auth.code', 'auth.verify']) await write(name, { t: 'x' });
  assert.equal(seen.length, 5);
  for (const x of seen) { assert.equal(x.init.headers.Authorization, undefined, x.name); assert.equal(x.init.headers['Content-Type'], 'application/json'); }
  await write('actions.done', { id: 'a', done: true });
  assert.equal(seen.at(-1).init.headers.Authorization, 'Bearer test-token-1');
  globalThis.fetch = NO_NET;
});
await ok('WRITES-10: brand.save puts the brand in the path and takes id out of the body', async () => {
  setReader(null); setWriter(null);
  const seen = [];
  globalThis.fetch = async (url, init) => { seen.push({ url: String(url), init }); return answer(200, { ok: true }); };
  await write('brand.save', { id: 'brand_northlake_golf', target_cpa: 42 });
  assert.equal(seen[0].url, workers().ah + '/api/accounts/brand_northlake_golf');
  assert.deepEqual(JSON.parse(seen[0].init.body), { target_cpa: 42 });
  globalThis.fetch = NO_NET;
});
await ok('a missing body sends {}', async () => {
  setReader(null); setWriter(null);
  let body = null;
  globalThis.fetch = async (url, init) => { body = init.body; return answer(200, { ok: true }); };
  await write('calls.reopen');
  assert.equal(body, '{}');
  globalThis.fetch = NO_NET;
});
await ok('a non 2xx answer throws ApiError with the server words, the status and the answer', async () => {
  setReader(null); setWriter(null);
  globalThis.fetch = async () => answer(409, { error: 'Someone else saved first', rev: 4 });
  await assert.rejects(write('calls.state', {}), e => e instanceof ApiError && e.status === 409 && e.message === 'Someone else saved first' && e.body.rev === 4);
  globalThis.fetch = async () => answer(500, {});
  await assert.rejects(write('calls.finish', {}), e => e instanceof ApiError && e.status === 500 && e.message === 'HTTP 500');
  globalThis.fetch = NO_NET;
});
await ok('sample mode with no writer answers ok and sends nothing', async () => {
  setWriter(null);
  setReader(async () => ({}), { sample: true });
  assert.equal(isSample(), true);
  let n = 0;
  globalThis.fetch = async () => { n++; return answer(200, {}); };
  for (const name of Object.keys(WRITES)) assert.deepEqual(await write(name, { a: 1 }), { ok: true, sample: true });
  assert.equal(n, 0);
  setReader(null);
  globalThis.fetch = NO_NET;
});
await ok('a set writer gets the name, body and spec; null puts the real door back', async () => {
  const got = [];
  setWriter(async (name, body, spec) => { got.push({ name, body, spec }); return { ok: true, mine: 1 }; });
  assert.deepEqual(await write('actions.done', { id: 7 }), { ok: true, mine: 1 });
  assert.deepEqual(got, [{ name: 'actions.done', body: { id: 7 }, spec: WRITES['actions.done'] }]);
  await assert.rejects(write('nope', {}), e => e.status === 0);
  assert.equal(got.length, 1);
  setWriter(null);
});
await ok('after a success the read cache is reset, so the next read is new', async () => {
  setWriter(null); setReader(null);
  let reads = 0;
  globalThis.fetch = async (url, init = {}) => {
    if (init.method) return answer(200, { ok: true });
    reads++;
    return answer(200, { n: reads });
  };
  const a = await read('/api/actions?act=all', { worker: 'ah', maxAge: 60e3 });
  const b = await read('/api/actions?act=all', { worker: 'ah', maxAge: 60e3 });
  assert.deepEqual(a, b, 'the second read is the kept answer');
  await write('actions.done', { id: 1 });
  const c = await read('/api/actions?act=all', { worker: 'ah', maxAge: 60e3 });
  assert.notDeepEqual(c, a, 'the read after a write is new');
  globalThis.fetch = NO_NET;
});
await ok('a call box save and a task parse keep the read cache (they change no number a read shows)', async () => {
  setWriter(null); setReader(null);
  let reads = 0;
  globalThis.fetch = async (url, init = {}) => (init.method ? answer(200, { ok: true }) : answer(200, { n: ++reads }));
  const a = await read('/api/hub/store?act=x', { maxAge: 60e3 });
  await write('calls.state', { id: 'c', ops: [] });
  await write('calls.parse', { text: 'x' });
  assert.deepEqual(await read('/api/hub/store?act=x', { maxAge: 60e3 }), a);
  globalThis.fetch = NO_NET;
});
await ok('a failed write leaves the cache alone', async () => {
  setWriter(null); setReader(null);
  let reads = 0;
  globalThis.fetch = async (url, init = {}) => (init.method ? answer(400, { error: 'bad' }) : answer(200, { n: ++reads }));
  const a = await read('/api/requests?act=all', { worker: 'ah', maxAge: 60e3 });
  await assert.rejects(write('report.skip', {}));
  const b = await read('/api/requests?act=all', { worker: 'ah', maxAge: 60e3 });
  assert.deepEqual(a, b);
  globalThis.fetch = NO_NET;
});

await ok('the report builder writes: layout.save and layout.use are PUTs to the profit worker', async () => {
  setReader(null); setWriter(null);
  const seen = [];
  globalThis.fetch = async (url, init) => { seen.push({ url: String(url), init }); return answer(200, { id: 'db_0123456789', report_layout_id: 'db_0123456789' }); };
  await write('layout.save', { act: 'brand_northlake_golf', name: 'Report layout', spec: { v: 6, kind: 'report', sections: [] }, use: true });
  await write('layout.use', { act: 'brand_northlake_golf', layout_id: null });
  assert.equal(seen[0].url, workers().profit + '/api/dashboard'); assert.equal(seen[0].init.method, 'PUT');
  assert.equal(JSON.parse(seen[0].init.body).use, true);
  assert.equal(seen[1].url, workers().profit + '/api/report-layout'); assert.equal(seen[1].init.method, 'PUT');
  assert.deepEqual(JSON.parse(seen[1].init.body), { act: 'brand_northlake_golf', layout_id: null });
  globalThis.fetch = NO_NET;
});
await ok('a path with :id takes the brand from the body; a bad id is refused before any request', async () => {
  setReader(null); setWriter(null);
  const seen = [];
  globalThis.fetch = async (url, init) => { seen.push({ url: String(url), init }); return answer(200, { ok: true }); };
  await write('brand.save', { id: 'brand_northlake_golf', target_roas: 3 });
  assert.equal(seen[0].url, workers().ah + '/api/accounts/brand_northlake_golf');
  assert.equal(seen[0].init.method, 'PUT');
  assert.deepEqual(JSON.parse(seen[0].init.body), { target_roas: 3 });
  /* a path with no :id is sent as listed */
  await write('rules.save', { act: 'brand_northlake_golf', rules: { goal_meta: 2.8 } });
  assert.equal(seen[1].url, workers().profit + '/api/brand/rules');
  for (const body of [{}, { id: '../x' }, { id: 'a/b' }, { id: 'ab' }, { id: 'x'.repeat(81) }, { id: 'brand one' }]) {
    await assert.rejects(write('brand.save', body), e => e instanceof ApiError && e.status === 0 && e.message === 'Pick a brand first');
  }
  assert.equal(seen.length, 2, 'nothing was sent for a bad id');
  globalThis.fetch = NO_NET;
});

done('write');
