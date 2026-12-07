// node tests/prod-drag-v7.mjs (from profit/v6). The Production board drag (drag7.js) driven for real on a tiny fake
// DOM (no jsdom), for the review of PR 559:
//   - the non-passive touchmove listener is there from the start (iOS ignores one added mid-touch) and only stops the
//     scroll while a card is carried
//   - a picture in a card never starts the browser's own image drag (dragstart is cancelled)
//   - the drag says it is busy while a card is held, carried or still landing, and calls onIdle once it is over, so the
//     board can wait to redraw (a redraw never ends a drag in progress)
import assert from 'node:assert/strict';

class El {
  constructor(tag, cls = '') { this.tagName = tag.toUpperCase(); this.className = cls; this.children = []; this.parentElement = null; this.dataset = {}; this.style = {}; this.attrs = {}; this.ls = []; this.rect = { left: 0, top: 0, right: 100, bottom: 40, width: 100, height: 40 };
    const self = this;
    this.classList = { add: (...c) => { for (const x of c) if (!self.cls().includes(x)) self.className = (self.className + ' ' + x).trim(); }, remove: (...c) => { self.className = self.cls().filter(x => !c.includes(x)).join(' '); }, contains: c => self.cls().includes(c), toggle: () => {} }; }
  cls() { return this.className.split(/\s+/).filter(Boolean); }
  matches(sel) { return sel.split(',').some(s => { s = s.trim(); if (s.startsWith('.')) return this.cls().includes(s.slice(1).split(/[:\s]/)[0]) && !(s.includes(':not(.lifted)') && this.cls().includes('lifted')); return this.tagName === s.toUpperCase(); }); }
  closest(sel) { let n = this; while (n) { if (n.matches && n.matches(sel)) return n; n = n.parentElement; } return null; }
  append(...k) { for (const c of k) { if (c.parentElement) c.parentElement.children = c.parentElement.children.filter(x => x !== c); c.parentElement = this; this.children.push(c); } }
  after(c) { const p = this.parentElement; if (c.parentElement) c.parentElement.children = c.parentElement.children.filter(x => x !== c); c.parentElement = p; p.children.splice(p.children.indexOf(this) + 1, 0, c); }
  insertBefore(c, ref) { if (c.parentElement) c.parentElement.children = c.parentElement.children.filter(x => x !== c); c.parentElement = this; const i = ref ? this.children.indexOf(ref) : -1; if (i < 0) this.children.push(c); else this.children.splice(i, 0, c); }
  remove() { if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(x => x !== this); this.parentElement = null; }
  get nextSibling() { const p = this.parentElement; return p ? p.children[p.children.indexOf(this) + 1] || null : null; }
  contains(n) { while (n) { if (n === this) return true; n = n.parentElement; } return false; }
  all() { return this.children.flatMap(c => [c, ...c.all()]); }
  querySelectorAll(sel) { return this.all().filter(n => n.matches(sel)); }
  querySelector(sel) { const parts = sel.split(' '); let set = [this]; for (const p of parts) set = set.flatMap(n => n.querySelectorAll(p)); return set[0] || null; }
  getBoundingClientRect() { return this.rect; }
  cloneNode() { const c = new El(this.tagName, this.className); c.dataset = { ...this.dataset }; return c; }
  setAttribute(k, v) { this.attrs[k] = String(v); } removeAttribute(k) { delete this.attrs[k]; }
  addEventListener(t, f, o) { this.ls.push({ t, f, o }); } removeEventListener(t, f) { this.ls = this.ls.filter(x => !(x.t === t && x.f === f)); }
  focus() {}
  get scrollHeight() { return 0; } get clientHeight() { return 0; }
}
const fire = (target, type, e) => { const ev = { type, target, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {}, ...e }; for (const l of [...target.ls]) if (l.t === type) l.f(ev); return ev; };
const winLs = [];
globalThis.window = { addEventListener: (t, f, o) => winLs.push({ t, f, o }), removeEventListener: (t, f) => { const i = winLs.findIndex(x => x.t === t && x.f === f); if (i >= 0) winLs.splice(i, 1); } };
const fireWin = (type, e) => { const ev = { type, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {}, ...e }; for (const l of [...winLs]) if (l.t === type) l.f(ev); return ev; };
globalThis.document = { body: new El('body'), documentElement: new El('html'), createElement: t => new El(t) };
// navigator: node's own (no vibrate)
globalThis.matchMedia = () => ({ matches: true });   // reduce motion: the landing is a short fade
globalThis.requestAnimationFrame = () => 0; globalThis.cancelAnimationFrame = () => {};
const wait = ms => new Promise(r => setTimeout(r, ms));

const { attachDrag } = await import('../pages/creative/drag7.js');
const { ok, done } = await import('./_fixtures.mjs');

function board() {
  const b = new El('div', 'b7-board');
  const mk = (id, left) => { const col = new El('section', 'b7-col'); col.dataset.col = id; col.rect = { left, right: left + 200, top: 0, bottom: 600, width: 200, height: 600 };
    const hd = new El('div', 'b7-col-h'); const n = new El('span', 'n'); n.textContent = '1'; hd.append(n); const list = new El('div', 'b7-cards'); col.append(hd, list); b.append(col); return list; };
  const a = mk('brief', 0); mk('making', 220);
  const card = new El('div', 'b7-card'); card.dataset.card = 'c1'; a.append(card);
  const img = new El('img'); card.append(img);
  return { b, card, img };
}
const C1 = { id: 'c1', num: '1', board: 'brief', title: 'A' };

await ok('the non-passive touchmove listener is registered when the board is drawn, not mid-touch; it stops the scroll only while a card is carried', async () => {
  winLs.length = 0;
  const { b, card } = board();
  const detach = attachDrag(b, { cardOf: () => C1, colCards: () => [], onDrop: () => {} });
  const tm = winLs.find(x => x.t === 'touchmove');
  assert.ok(tm, 'there before any touch');
  assert.equal(tm.o && tm.o.passive, false);
  assert.equal(fireWin('touchmove').defaultPrevented, false, 'a plain swipe scrolls the board');
  fire(b, 'pointerdown', { target: card, button: 0, isPrimary: true, pointerId: 1, clientX: 10, clientY: 10, pointerType: 'touch' });
  await wait(360);                                          // the long press picks it up
  assert.ok(document.body.children.some(n => n.cls().includes('b7-ghost')), 'the card is carried');
  assert.equal(fireWin('touchmove').defaultPrevented, true, 'carried: the page does not scroll');
  assert.equal(winLs.filter(x => x.t === 'touchmove').length, 1, 'never a second listener');
  fireWin('keydown', { key: 'Escape' });
  await wait(200);
  detach();
  assert.equal(winLs.filter(x => x.t === 'touchmove').length, 0, 'removed with the board');
});

await ok('a mouse drag that starts on the card picture never becomes the browser image drag', async () => {
  winLs.length = 0;
  const { b, img } = board();
  const detach = attachDrag(b, { cardOf: () => C1, colCards: () => [], onDrop: () => {} });
  assert.equal(fire(b, 'dragstart', { target: img }).defaultPrevented, true);
  detach();
  const p = new URL('../pages/creative/panel7.js', import.meta.url);
  const src = (await import('node:fs')).readFileSync(p, 'utf8');
  assert.match(src, /draggable: 'false'/, 'the thumbnail img is not draggable');
  assert.match(src, /img\.addEventListener\('dragstart', e => e\.preventDefault\(\)\)/);
});

await ok('busy while held, carried and landing; onIdle once it is over (the board redraws then, never mid-drag)', async () => {
  winLs.length = 0;
  const { b, card } = board();
  let idle = 0, dropped = null;
  const detach = attachDrag(b, { cardOf: () => C1, colCards: () => [], onDrop: (c, to) => { dropped = to; }, onIdle: () => { idle++; } });
  assert.equal(detach.active(), false);
  fire(b, 'pointerdown', { target: card, button: 0, isPrimary: true, pointerId: 2, clientX: 10, clientY: 10, pointerType: 'mouse' });
  assert.equal(detach.active(), true, 'held');
  fireWin('pointermove', { pointerId: 2, clientX: 60, clientY: 14, preventDefault() {} });
  fireWin('pointermove', { pointerId: 2, clientX: 260, clientY: 14, preventDefault() {} });
  assert.equal(detach.active(), true, 'carried');
  fireWin('pointerup', { pointerId: 2, clientX: 260, clientY: 14 });
  assert.equal(dropped, 'making', 'the move runs at once');
  assert.equal(detach.active(), true, 'still landing');
  assert.equal(idle, 0);
  await wait(200);
  assert.equal(detach.active(), false);
  assert.equal(idle, 1, 'onIdle after it landed');
  /* a plain click (no move) is idle at once */
  fire(b, 'pointerdown', { target: card, button: 0, isPrimary: true, pointerId: 3, clientX: 10, clientY: 10, pointerType: 'mouse' });
  fireWin('pointerup', { pointerId: 3, clientX: 10, clientY: 10 });
  assert.equal(detach.active(), false); assert.equal(idle, 2);
  detach();
  const bs = (await import('node:fs')).readFileSync(new URL('../pages/creative/board7.js', import.meta.url), 'utf8');
  assert.match(bs, /if \(detach\.active && detach\.active\(\)\) \{ st\.redraw = true; return; \}/, 'drawBoard waits while a card is held');
  assert.match(bs, /onIdle: \(\) => \{ if \(st\.redraw\) \{ st\.redraw = false; draw\(\); \} \}/, 'and draws the newest state after');
});

done('prod-drag-v7');
