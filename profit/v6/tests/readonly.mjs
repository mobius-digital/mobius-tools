// node tests/readonly.mjs (from profit/v6). Reads are GET only: read() refuses a method or a body and every request
// it makes is a plain GET. Writes go through write.js alone: a fixed list of names (held again here, so adding a write
// means editing this test), straight to the ah or profit worker, never the engine. No other file opens the network.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done } from './_fixtures.mjs';
import { read, ApiError, setReader } from '../data.js';
import { write, WRITES, setWriter } from '../write.js';
import { workers } from '../config.js';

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
await ok('no ' + FETCH + ' outside data.js, engine.js and write.js', () => {
  const bad = code.filter(f => !['data.js', 'engine.js', 'write.js'].includes(rel(f)) && fs.readFileSync(f, 'utf8').includes(FETCH));
  assert.deepEqual(bad.map(rel), []);
});
await ok('no method: anywhere in v6 but write.js', () => {
  const bad = others.filter(f => rel(f) !== 'write.js' && METHOD.test(fs.readFileSync(f, 'utf8')));
  assert.deepEqual(bad.map(rel), []);
});

/* The frozen list of writes. A new write is a reviewed change to this copy. */
const ALLOWED = {
  'calls.state': { worker: 'ah', method: 'PUT', path: '/api/calls/state' },
  'calls.parse': { worker: 'ah', method: 'POST', path: '/api/calls/parse' },
  'calls.finish': { worker: 'ah', method: 'POST', path: '/api/calls/finish' },
  'calls.reopen': { worker: 'ah', method: 'POST', path: '/api/calls/reopen' },
  'actions.done': { worker: 'ah', method: 'POST', path: '/api/actions/done' },
  'report.generate': { worker: 'ah', method: 'POST', path: '/api/report-generate' },
  'read.draft': { worker: 'ah', method: 'POST', path: '/api/report-read/draft' },
  'read.save': { worker: 'ah', method: 'PUT', path: '/api/report-read' },
  'read.approve': { worker: 'ah', method: 'POST', path: '/api/report-read/approve' },
  'report.send': { worker: 'ah', method: 'POST', path: '/api/report-send' },
  'report.skip': { worker: 'ah', method: 'POST', path: '/api/report-skip' },
  'report.link': { worker: 'ah', method: 'POST', path: '/api/report-link' },
  'points.write': { worker: 'ah', method: 'POST', path: '/api/report-read/points' },
};
await ok('WRITES is exactly the reviewed list and frozen', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(WRITES)), ALLOWED);
  assert.ok(Object.isFrozen(WRITES));
  for (const k of Object.keys(WRITES)) assert.ok(Object.isFrozen(WRITES[k]), k + ' is frozen');
});
await ok('write.js exports write, WRITES and setWriter only', async () => {
  const mod = await import('../write.js');
  assert.deepEqual(Object.keys(mod).sort(), ['WRITES', 'setWriter', 'write']);
});
await ok('a name off the list is refused before any request', async () => {
  setWriter(null);
  const seen = [];
  globalThis.fetch = async url => { seen.push(String(url)); return { ok: true, status: 200, json: async () => ({}) }; };
  for (const name of ['anything.else', 'toString', '__proto__', 'constructor', '', undefined]) {
    await assert.rejects(write(name, {}), e => e instanceof ApiError && e.status === 0 && e.message === 'Not in v6 yet');
  }
  assert.deepEqual(seen, []);
});
await ok('every request write() makes goes to the ah or profit worker, never the engine', async () => {
  setWriter(null);
  setReader(null);
  const seen = [];
  globalThis.fetch = async (url, init = {}) => { seen.push({ url: String(url), init }); return { ok: true, status: 200, json: async () => ({ ok: true }) }; };
  for (const name of Object.keys(ALLOWED)) await write(name, { act: 'brand_northlake_golf' });
  const w = workers();
  assert.equal(seen.length, Object.keys(ALLOWED).length);
  for (const s of seen) {
    assert.ok(s.url.startsWith(w.ah + '/') || s.url.startsWith(w.profit + '/'), s.url);
    assert.ok(!s.url.startsWith(w.engine), s.url + ' is not the engine');
  }
  globalThis.fetch = async () => { throw new Error('no network in tests'); };
});
await ok('no XMLHttpRequest, sendBeacon or WebSocket', () => {
  const words = ['XMLHttp' + 'Request', 'send' + 'Beacon', 'new Web' + 'Socket', 'Event' + 'Source('];
  const bad = others.filter(f => words.some(w => fs.readFileSync(f, 'utf8').includes(w)));
  assert.deepEqual(bad.map(rel), []);
});

done('readonly');
