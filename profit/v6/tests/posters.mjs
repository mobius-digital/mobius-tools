// node tests/posters.mjs: video posters in the new look (pages/creative/posters.js, 2026-12-13). A fake <video> and
// <canvas> stand in for the browser: the frame is "drawn" and turned into a JPEG Blob, then sent as prod.poster.
import assert from 'node:assert/strict';
import { posterFor, posterAfterUpload, fillPosters, resetPosters } from '../pages/creative/posters.js';

let pass = 0, fail = 0;
const ok = async (name, fn) => { try { await fn(); pass++; } catch (e) { fail++; console.log('FAIL ' + name + '\n     ' + (e && e.stack || e)); } };

let BROKEN = new Set();
const made = [];
globalThis.URL.createObjectURL = () => 'blob:fake';
globalThis.URL.revokeObjectURL = () => {};
globalThis.document = {
  createElement(tag) {
    if (tag === 'canvas') return { width: 0, height: 0, getContext: () => ({ drawImage() {} }), toBlob(cb, type) { cb(new Blob(['jpg'], { type })); } };
    const v = { videoWidth: 1080, videoHeight: 1920, duration: 8, load() {}, removeAttribute() {} };
    made.push(v);
    Object.defineProperty(v, 'src', {
      set(u) {
        v._src = u;
        if (!u) return;
        setTimeout(() => {
          if (BROKEN.has(u)) return v.onerror && v.onerror();
          v.onloadedmetadata();
          setTimeout(() => v.onseeked(), 0);
        }, 0);
      },
      get() { return v._src; },
    });
    return v;
  },
};

const sendLog = [];
const send = async (name, body) => { sendLog.push({ name, body }); return { ok: true }; };

await ok('posterFor makes a JPEG of a frame and asks the cross-origin read for a URL', async () => {
  made.length = 0;
  const b = await posterFor('https://ah/api/production/f/v1?sig=x');
  assert.ok(b instanceof Blob);
  assert.equal(b.type, 'image/jpeg');
  assert.equal(made[0].crossOrigin, 'anonymous');
  assert.ok(made[0].currentTime > 0, 'seeks past the first black frame');
});

await ok('posterFor answers null when the video cannot be read', async () => {
  BROKEN = new Set(['https://ah/bad']);
  assert.equal(await posterFor('https://ah/bad'), null);
  BROKEN = new Set();
});

await ok('after a version upload a video gets its poster from the file just sent', async () => {
  resetPosters(); sendLog.length = 0;
  const file = new Blob(['mp4'], { type: 'video/mp4' });
  assert.equal(await posterAfterUpload(file, { file: { id: 'f1', video: true } }, send), true);
  assert.equal(sendLog.length, 1);
  assert.equal(sendLog[0].name, 'prod.poster');
  assert.deepEqual(sendLog[0].body.query, { file: 'f1' });
  assert.equal(sendLog[0].body.file.type, 'image/jpeg');
});

await ok('a picture upload, or a video that already has a thumb, sends nothing', async () => {
  resetPosters(); sendLog.length = 0;
  await posterAfterUpload(new Blob(['png']), { file: { id: 'p1', mime: 'image/png' } }, send);
  await posterAfterUpload(new Blob(['mp4']), { file: { id: 'v2', video: true, thumb: '/x?w=600' } }, send);
  assert.equal(sendLog.length, 0);
});

await ok('opening a card fills posters only for version videos with no thumb, each once per page', async () => {
  resetPosters(); sendLog.length = 0;
  const files = [
    { id: 'a', kind: 'version', video: true, url: 'https://ah/a' },
    { id: 'b', kind: 'version', video: true, url: 'https://ah/b', thumb: '/b?w=600' },
    { id: 'c', kind: 'version', mime: 'image/jpeg', url: 'https://ah/c' },
    { id: 'd', kind: 'insp', video: true, url: 'https://ah/d' },
    { id: 'e', kind: 'version', mime: 'video/quicktime', url: 'https://ah/e' },
  ];
  assert.equal(await fillPosters(files, send), 2);
  assert.deepEqual(sendLog.map(x => x.body.query.file), ['a', 'e']);
  assert.equal(await fillPosters(files, send), 0, 'never twice on one page');
});

await ok('a failed send or an unreadable video leaves the play tile and does not throw', async () => {
  resetPosters();
  BROKEN = new Set(['https://ah/x']);
  const bad = async () => { throw new Error('403'); };
  assert.equal(await fillPosters([{ id: 'x', kind: 'version', video: true, url: 'https://ah/x' }, { id: 'y', kind: 'version', video: true, url: 'https://ah/y' }], bad), 0);
  BROKEN = new Set();
});

await ok('at most 12 a card open', async () => {
  resetPosters(); sendLog.length = 0;
  const many = Array.from({ length: 20 }, (_, i) => ({ id: 'm' + i, kind: 'version', video: true, url: 'https://ah/m' + i }));
  assert.equal(await fillPosters(many, send), 12);
});

console.log(`posters: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
