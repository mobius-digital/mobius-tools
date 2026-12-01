// node tests/admedia.mjs (from profit/v6). Video ads play in place (kit/admedia.js): a video card has the play mark and
// the thumbnail as its poster; the file is tried in order (the ad's own url, GET /api/ad-video, GET /api/ad-original);
// a file that will not play falls through; nothing that answers ends on "Video could not load"; still images are
// untouched. Sample world only: the ads are made up here.
import assert from 'node:assert/strict';
import { ok, done } from './_fixtures.mjs';

/* a tiny DOM, enough for h(), swap() and the player */
class El {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.attrs = {}; this.children = []; this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.dataset = {}; this.listeners = {}; this.parent = null;
    const cls = new Set(); this.classList = { add: c => cls.add(c), remove: c => cls.delete(c), toggle: c => (cls.has(c) ? cls.delete(c) : cls.add(c)), contains: c => cls.has(c) || (this.attrs.class || '').split(' ').includes(c) }; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...k) { k.forEach(c => { if (c && c.nodeType === 1) c.parent = this; }); this.children.push(...k); }
  prepend(...k) { this.children.unshift(...k); }
  replaceChildren(...k) { this.children = []; this.append(...k); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this); }
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  dispatch(t, e = {}) { (this.listeners[t] || []).slice().forEach(f => f({ stopPropagation() {}, preventDefault() {}, target: this, ...e })); }
  focus() {} play() { this.played = true; return Promise.resolve(); } pause() {} load() {}
  get nodeType() { return 1; }
  set innerHTML(v) { this._html = String(v); }
  get innerHTML() { return this._html || ''; }
  get content() { return { firstChild: new El('svg') }; }
  get className() { return this.attrs.class || ''; }
  get textContent() { return this.children.map(c => (c && c.nodeType === 1 ? c.textContent : c ? c.text || '' : '')).join(''); }
  all(fn) { const out = []; const walk = n => n.children.forEach(c => { if (c && c.nodeType === 1) { if (fn(c)) out.push(c); walk(c); } }); walk(this); return out; }
  querySelector(sel) { return this.all(c => sel.startsWith('.') ? c.className.split(' ').includes(sel.slice(1)) : c.tagName === sel.toUpperCase())[0] || null; }
  querySelectorAll() { return []; }
}
globalThis.document = { createElement: t => new El(t), createElementNS: (ns, t) => new El(t), createTextNode: t => ({ nodeType: 3, text: t }), getElementById: () => null, body: new El('body'), addEventListener() {}, removeEventListener() {}, activeElement: null };

const A = await import('../kit/admedia.js');
const { setReader } = await import('../data.js');
const tick = () => new Promise(r => setTimeout(r, 0));
const settle = async () => { for (let i = 0; i < 6; i++) await tick(); };
const byTag = (el, t) => el.all(c => c.tagName === t.toUpperCase());
const byCls = (el, c) => el.all(n => n.className.split(' ').includes(c));

const VIDEO = { id: 'ad_nl_101', name: 'BF Bundle | Video A', mediaType: 'video', thumb: 'https://example.com/thumbs/putter.jpg' };
const STILL = { id: 'ad_nl_102', name: 'BF Bundle | Static', mediaType: 'image', thumb: 'https://example.com/thumbs/glove.jpg' };
const io = (video, still) => ({ adVideo: async () => { if (video instanceof Error) throw video; return video; }, adOriginal: async () => { if (still instanceof Error) throw still; return still; } });

await ok('a video tries its own url, then /api/ad-video, then /api/ad-original', () => {
  assert.deepEqual(A.videoSources({ ...VIDEO, videoUrl: 'blob:sample' }).map(s => s.from), ['ad', 'ad-video', 'ad-original']);
  assert.deepEqual(A.videoSources(VIDEO).map(s => [s.from, s.kind]), [['ad-video', 'video'], ['ad-original', 'still']]);
  assert.deepEqual(A.videoSources({ mediaType: 'video' }), []);
});
await ok('the reads are GETs to account-health, ad-video first, ad-original only when it has no file', async () => {
  const seen = [];
  setReader(async (path, o) => { seen.push(o.worker + ' ' + path + (o.as ? ' ' + o.as : '')); if (path.startsWith('/api/ad-video')) return { src: null, preview: 'https://example.com/preview', reason: 'Partnership ad' }; return 'blob:still'; });
  const r = await A.resolveMedia(VIDEO);
  assert.deepEqual(seen, ['ah /api/ad-video?ad=ad_nl_101', 'ah /api/ad-original?ad=ad_nl_101 image']);
  assert.deepEqual([r.kind, r.from, r.url], ['still', 'ad-original', 'blob:still']);
  seen.length = 0;
  setReader(async path => { seen.push(path); return { src: 'https://example.com/v/a.mp4' }; });
  const v = await A.resolveMedia(VIDEO);
  assert.deepEqual([v.kind, v.from, v.url], ['video', 'ad-video', 'https://example.com/v/a.mp4']);
  assert.deepEqual(seen, ['/api/ad-video?ad=ad_nl_101']);
  setReader(null);
});
await ok('a source that throws is skipped; none answering is "none"', async () => {
  assert.equal((await A.resolveMedia(VIDEO, { io: io(new Error('down'), 'blob:still') })).from, 'ad-original');
  assert.equal((await A.resolveMedia(VIDEO, { io: io(new Error('down'), new Error('404')) })).kind, 'none');
  assert.equal((await A.resolveMedia(VIDEO, { io: io({ src: 'https://example.com/v.mp4' }, 'blob:still'), start: 1 })).from, 'ad-original');
});
await ok('a video card: play mark, the thumbnail as its picture, Play in its name', () => {
  const box = A.mediaBox(VIDEO, 'md', { io: io(null, null) });
  assert.ok(box.className.includes('vid'));
  assert.equal(byCls(box, 'ad-play').length, 1);
  assert.equal(byTag(box, 'img')[0].getAttribute('src'), VIDEO.thumb);
  assert.match(byTag(box, 'button')[0].getAttribute('aria-label'), /^Play /);
  assert.equal(typeof box.play, 'function');
});
await ok('an image ad is untouched: no play mark, View, a click opens the picture', () => {
  let opened = null;
  const box = A.mediaBox(STILL, 'md', { onImage: a => { opened = a; } });
  assert.equal(byCls(box, 'ad-play').length, 0);
  assert.ok(!box.className.includes('vid'));
  assert.match(byTag(box, 'button')[0].getAttribute('aria-label'), /^View /);
  byTag(box, 'button')[0].dispatch('click');
  assert.equal(opened, STILL);
  assert.equal(byTag(box, 'video').length, 0);
  const t = A.playThumb(STILL, 'pic', 'hm-th');
  assert.equal(t.tagName, 'SPAN');
  assert.equal(A.playThumb(VIDEO, 'pic', 'hm-th').tagName, 'BUTTON');
});
await ok('play in place: an inline video with controls, playsinline and the thumbnail as poster', async () => {
  const box = A.mediaBox(VIDEO, 'md', { io: io({ src: 'https://example.com/v/a.mp4' }, 'blob:still') });
  box.play();
  await settle();
  const v = byTag(box, 'video')[0];
  assert.ok(v, 'a video element');
  assert.equal(v.getAttribute('src'), 'https://example.com/v/a.mp4');
  assert.equal(v.getAttribute('poster'), VIDEO.thumb);
  assert.ok('controls' in v.attrs && 'playsinline' in v.attrs);
  assert.ok(v.played);
  assert.equal(byCls(box, 'ad-close').length, 1);
  byCls(box, 'ad-close')[0].dispatch('click');
  assert.equal(byTag(box, 'video').length, 0, 'the X puts the picture back');
  assert.equal(byCls(box, 'ad-play').length, 1);
});
await ok('a file that will not play falls to the still; nothing at all says "Video could not load"', async () => {
  const f = A.videoPlayer(VIDEO, { io: io({ src: 'https://example.com/v/expired.mp4' }, 'blob:still') });
  await settle();
  byTag(f, 'video')[0].dispatch('error');
  await settle();
  assert.equal(byTag(f, 'video').length, 0);
  assert.equal(byCls(f, 'ad-fstill')[0].getAttribute('src'), 'blob:still');
  assert.match(f.textContent, /Video could not load\. This is the still\./);
  const g = A.videoPlayer(VIDEO, { io: io(new Error('down'), new Error('404')) });
  await settle();
  assert.equal(byTag(g, 'video').length, 0);
  assert.equal(byTag(g, 'img').length, 0, 'no broken frame');
  assert.match(g.textContent, /^Video could not load$/);
});
await ok('the ad card plays on Enter and Space, Shift+Enter opens the ad', async () => {
  const { adCard } = await import('../kit/adcard.js');
  let opened = 0;
  const card = adCard({ ...VIDEO, videoUrl: 'https://example.com/v/a.mp4' }, { onOpen: () => { opened++; }, mode: 'data' });
  card.dispatch('keydown', { key: 'Enter', target: card });
  await settle();
  assert.equal(opened, 0);
  assert.equal(byTag(card, 'video')[0].getAttribute('src'), 'https://example.com/v/a.mp4');
  card.dispatch('keydown', { key: 'Enter', shiftKey: true, target: card });
  assert.equal(opened, 1);
  const sp = adCard({ ...VIDEO, videoUrl: 'https://example.com/v/b.mp4' }, { onOpen: () => { opened++; }, mode: 'data' });
  sp.dispatch('keydown', { key: ' ', target: sp });
  await settle();
  assert.equal(byTag(sp, 'video')[0].getAttribute('src'), 'https://example.com/v/b.mp4');
  assert.equal(opened, 1);
  const still = adCard(STILL, { onOpen: () => { opened++; }, mode: 'data' });
  still.dispatch('keydown', { key: 'Enter', target: still });
  assert.equal(opened, 2);
  assert.equal(byTag(still, 'video').length, 0);
});

await ok('a second video puts the first card back (picture and play mark), without taking focus', async () => {
  const a = A.mediaBox(VIDEO, 'md', { io: io({ src: 'https://example.com/v/a.mp4' }, null) });
  const b = A.mediaBox({ ...VIDEO, id: 'ad_nl_103' }, 'md', { io: io({ src: 'https://example.com/v/b.mp4' }, null) });
  let focused = 0;
  byTag(a, 'button')[0].focus = () => { focused++; };
  a.play(); await settle();
  assert.equal(byCls(a, 'ad-frame').length, 1);
  b.play(); await settle();
  assert.equal(byCls(a, 'ad-frame').length, 0);
  assert.equal(byCls(a, 'ad-play').length, 1);
  assert.ok(!a.classList.contains('playing'));
  assert.equal(focused, 0);
  assert.equal(byTag(b, 'video').length, 1);
  A.stopAdMedia();
  assert.equal(byCls(b, 'ad-frame').length, 0, 'stopAdMedia puts the picture back');
  assert.equal(byCls(b, 'ad-play').length, 1);
});
await ok('a player whose card is gone never starts the file', async () => {
  const f = A.videoPlayer(VIDEO, { io: io({ src: 'https://example.com/v/a.mp4' }, null) });
  Object.defineProperty(f, 'isConnected', { value: false });
  await settle();
  assert.equal(byTag(f, 'video').length, 0);
});
await ok('Escape stops an inline video and puts the picture back', async () => {
  const box = A.mediaBox(VIDEO, 'md', { io: io({ src: 'https://example.com/v/a.mp4' }, null) });
  box.play(); await settle();
  const frame = byCls(box, 'ad-frame')[0];
  let stopped = false;
  frame.dispatch('keydown', { key: 'Escape', stopPropagation() { stopped = true; } });
  assert.ok(stopped, 'the Escape stays with the player');
  assert.equal(byTag(box, 'video').length, 0);
  assert.equal(byCls(box, 'ad-play').length, 1);
});
await ok('the stop button is a 44px target; a page change stops the video; a fresh answer waits for it', async () => {
  const fs = await import('node:fs');
  const css = fs.readFileSync(new URL('../app.css', import.meta.url), 'utf8');
  assert.match(css, /\.ad-close \{[^}]*width: 32px/);
  assert.match(css, /\.ad-close::after \{[^}]*inset: -6px/);
  const r = fs.readFileSync(new URL('../router.js', import.meta.url), 'utf8');
  assert.match(r, /if \(!soft\) stopAdMedia\(\);/);
  assert.match(r, /lx:fresh', \(\) => \{ if \(document\.querySelector\('\.ad-th\.playing'\)\) return;/);
});

done('admedia');
