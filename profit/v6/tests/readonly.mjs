// node tests/readonly.mjs (from profit/v6). v6 never writes: read() refuses a method or a body, every request it
// makes is a plain GET, and no file but data.js and engine.js opens the network.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done } from './_fixtures.mjs';
import { read, ApiError, setReader } from '../data.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const code = walk(ROOT).filter(f => /\.(m?js|html)$/.test(f));
/* this file names what it looks for; it is the one file left out of the text checks */
const others = code.filter(f => !f.replace(/\\/g, '/').endsWith('/tests/readonly.mjs'));
const rel = f => path.relative(ROOT, f).replace(/\\/g, '/');
/* built so this file does not match itself */
const FETCH = 'fetch' + '(', METHOD = new RegExp('\\bmethod' + '\\s*:');

await ok('read() refuses a method or a body', async () => {
  setReader(null);
  for (const opts of [{ method: 'POST' }, { method: 'GET' }, { method: 'PUT', body: {} }, { body: '{}' }, { worker: 'ah', method: 'DELETE' }]) {
    await assert.rejects(read('/api/brands', opts), e => e instanceof ApiError && e.status === 0 && e.message === 'v6 is read only');
  }
});
await ok('every request read() makes is a GET with no body', async () => {
  setReader(null);
  const seen = [];
  globalThis.fetch = async (url, init = {}) => { seen.push({ url: String(url), init }); return { ok: true, status: 200, headers: { get: () => '' }, json: async () => ({ ok: 1 }) }; };
  await read('/api/client?act=brand_northlake_golf&from=2026-11-21&to=2026-11-27');
  await read('/api/me', { worker: 'ah' });
  await read('/api/buyer-list?act=all', { worker: 'ah' });
  await read('/v1/metrics/definitions', { worker: 'engine' });
  assert.ok(seen.length >= 4);
  for (const s of seen) {
    assert.ok(!('method' in s.init) || s.init.method === undefined, s.url + ' has no method');
    assert.ok(!('body' in s.init) || s.init.body === undefined, s.url + ' has no body');
  }
});
await ok('no ' + FETCH + ' outside data.js and engine.js', () => {
  const bad = code.filter(f => !['data.js', 'engine.js'].includes(rel(f)) && fs.readFileSync(f, 'utf8').includes(FETCH));
  assert.deepEqual(bad.map(rel), []);
});
await ok('no method: anywhere in v6', () => {
  const bad = others.filter(f => METHOD.test(fs.readFileSync(f, 'utf8')));
  assert.deepEqual(bad.map(rel), []);
});
await ok('no XMLHttpRequest, sendBeacon or WebSocket', () => {
  const words = ['XMLHttp' + 'Request', 'send' + 'Beacon', 'new Web' + 'Socket', 'Event' + 'Source('];
  const bad = others.filter(f => words.some(w => fs.readFileSync(f, 'utf8').includes(w)));
  assert.deepEqual(bad.map(rel), []);
});

done('readonly');
