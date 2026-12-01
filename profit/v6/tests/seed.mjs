// node tests/seed.mjs (from profit/v6). The saved copy after a write: a write empties the memory copies (write.js
// after -> data.js resetCache), but the IndexedDB copy stays. A copy saved before the write must never paint again
// (it would show the pre-Yes or pre-Undo answer with no redraw); a copy saved after it still paints.
import assert from 'node:assert/strict';
import { ok, done } from './_fixtures.mjs';

/* a small in-memory IndexedDB: one database, one 'pages' store, async like the real one */
const STORE = new Map();
const req = fn => { const r = { result: undefined, onsuccess: null, onerror: null }; setTimeout(() => { r.result = fn(); r.onsuccess && r.onsuccess(); }, 0); return r; };
const dbObj = { transaction: () => { const tx = { oncomplete: null, onerror: null, onabort: null, objectStore: () => ({
  get: k => { const r = { result: STORE.get(k) }; setTimeout(() => tx.oncomplete && tx.oncomplete(), 0); return r; },
  put: (v, k) => { STORE.set(k, structuredClone(v)); const r = { result: k }; setTimeout(() => tx.oncomplete && tx.oncomplete(), 0); return r; },
  clear: () => { STORE.clear(); const r = { result: undefined }; setTimeout(() => tx.oncomplete && tx.oncomplete(), 0); return r; } }) }; return tx; } };
globalThis.indexedDB = { open: () => { const r = req(() => dbObj); r.result = dbObj; return r; } };

const { setReader, readRec, resetCache, putSaved } = await import('../data.js');
const { write, setWriter } = await import('../write.js');
const wait = ms => new Promise(r => setTimeout(r, ms));

let answer = { v: 1 };
setReader(async () => structuredClone(answer));          // a real (not sample) reader: copies are saved

await ok('a copy saved before a write is not served after it', async () => {
  const a = await readRec('/api/buyer-list?act=brand_northlake_golf', { worker: 'ah', maxAge: 3600e3 });
  assert.equal(a.data.v, 1);
  await wait(30);                                         // the IndexedDB copy is written
  assert.ok([...STORE.keys()].some(k => k.includes('/api/buyer-list')), 'the copy is saved');
  await wait(5);
  setWriter(async () => ({ ok: true }));
  await write('buyer.decision', { act: 'brand_northlake_golf', decision: 'yes' });   // after() -> resetCache
  setWriter(null);
  answer = { v: 2 };
  const b = await readRec('/api/buyer-list?act=brand_northlake_golf', { worker: 'ah', maxAge: 3600e3 });
  assert.equal(b.data.v, 2, 'the pre-write saved copy did not paint');
  assert.equal(b.cached, false);
});
await ok('a copy saved after the write still paints', async () => {
  await wait(5);
  await putSaved('r|ah|/api/activities?act=brand_northlake_golf', { v: 9 });
  answer = { v: 10 };
  const c = await readRec('/api/activities?act=brand_northlake_golf', { worker: 'ah', maxAge: 3600e3 });
  assert.equal(c.data.v, 9); assert.equal(c.cached, true);
});
await ok('resetCache alone moves the mark (a reload in the same tab reads it from sessionStorage)', async () => {
  await wait(5);
  resetCache();
  answer = { v: 11 };
  const c = await readRec('/api/activities?act=brand_northlake_golf', { worker: 'ah', maxAge: 3600e3 });
  assert.equal(c.data.v, 11);
});
setReader(null);
done('seed');
