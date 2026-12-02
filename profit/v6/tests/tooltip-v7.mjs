// node tests/tooltip-v7.mjs (from profit/v6). The one chart hover tooltip of the new look (kit/hovertip.js, Cole Dec 2:
// "delayed, not smooth, covers the dot, odd spots, stays stuck"):
//   - the guide and dot snap to the nearest bucket;
//   - the box sits beside the point and flips at all four edges, never past the viewport;
//   - it goes away on pointerleave, scroll, window blur, a tab switch, Escape and pointercancel, and on a fast exit
//     that skipped the last move (the document check), a pointer that left the window, and a chart redrawn under it;
//   - touch: a tap shows it, a tap outside hides it;
//   - contents for day, week and hour buckets, with the compare row and the change;
//   - the old look keeps its own tooltips (no shared box, the old in-chart .chtip, the 350ms kit bubble).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/* ---------- a tiny DOM with layout boxes and events ---------- */
const WIN = {};
class El {
  constructor(tag) {
    this.tagName = String(tag).toUpperCase(); this.attrs = {}; this.children = []; this.parentNode = null; this.dataset = {}; this.listeners = {};
    this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.rect = null; this.w = 0; this.h = 0; this._text = ''; this.fv = false;
    const cls = this._cls = new Set();
    this.classList = { add: (...c) => c.forEach(x => cls.add(x)), remove: (...c) => c.forEach(x => cls.delete(x)), toggle: (c, on) => { const v = on === undefined ? !cls.has(c) : !!on; v ? cls.add(c) : cls.delete(c); return v; }, contains: c => cls.has(c) };
  }
  get className() { return [...this._cls].join(' '); }
  set className(v) { this._cls.clear(); String(v).split(/\s+/).filter(Boolean).forEach(c => this._cls.add(c)); }
  get nodeType() { return 1; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'class') this.className = v; }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...k) { k.forEach(c => { if (c == null) return; if (typeof c === 'string') c = { nodeType: 3, text: c }; if (c.nodeType === 1) { if (c.parentNode) c.parentNode.children = c.parentNode.children.filter(x => x !== c); c.parentNode = this; } this.children.push(c); }); }
  prepend(...k) { this.append(...k); }
  replaceChildren(...k) { this.children.forEach(c => { if (c.nodeType === 1) c.parentNode = null; }); this.children = []; this.append(...k); }
  remove() { if (this.parentNode) { this.parentNode.children = this.parentNode.children.filter(x => x !== this); this.parentNode = null; } }
  contains(o) { for (let n = o; n; n = n.parentNode) if (n === this) return true; return false; }
  get isConnected() { for (let n = this; n; n = n.parentNode) if (n === document.body) return true; return false; }
  set textContent(v) { this.children = []; this._text = String(v); }
  get textContent() { return this._text + this.children.map(c => (c.nodeType === 1 ? c.textContent : c.text || '')).join(''); }
  set innerHTML(v) { this._html = String(v); }
  get innerHTML() { return this._html || ''; }
  get content() { const html = this._html || ''; return { firstChild: Object.assign(new El('svg'), { outerHTML: html }) }; }
  getBoundingClientRect() { const r = this.rect || { left: 0, top: 0, width: 0, height: 0 }; return { ...r, right: r.left + r.width, bottom: r.top + r.height, x: r.left, y: r.top }; }
  get offsetWidth() { return this.w || (this.has('vtip') ? 170 : 0); }
  get offsetHeight() { return this.h || (this.has('vtip') ? 22 + 18 * this.all(c => c.has('vtip-v')).length : 0); }
  get clientWidth() { return this.rect ? this.rect.width : 0; }
  matches(sel) { return sel === ':focus-visible' ? this.fv : false; }
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  removeEventListener() {}
  fire(t, ev = {}) { const e = { type: t, target: this, clientX: 0, clientY: 0, pointerType: 'mouse', preventDefault() {}, ...ev }; (this.listeners[t] || []).forEach(f => f(e)); return e; }
  focus() { document.activeElement = this; }
  has(c) { return this._cls.has(c); }
  all(fn) { const out = []; const walk = n => n.children.forEach(c => { if (c.nodeType === 1) { if (fn(c)) out.push(c); walk(c); } }); walk(this); return out; }
  querySelector(sel) { const c = sel.replace(/^\./, ''); return this.all(x => x.has(c))[0] || null; }
  querySelectorAll(sel) { const c = sel.replace(/^\./, ''); return this.all(x => x.has(c)); }
}
const docL = {};
globalThis.document = {
  createElement: t => new El(t), createElementNS: (ns, t) => new El(t), createTextNode: t => ({ nodeType: 3, text: t }), getElementById: () => null,
  body: new El('body'), head: new El('head'), documentElement: Object.assign(new El('html'), { dataset: {} }), activeElement: null,
  addEventListener(t, f) { (docL[t] = docL[t] || []).push(f); }, removeEventListener() {}
};
const fireDoc = (t, ev = {}) => { const e = { type: t, clientX: 0, clientY: 0, pointerType: 'mouse', target: document.body, relatedTarget: document.body, ...ev }; (docL[t] || []).forEach(f => f(e)); };
globalThis.addEventListener = (t, f) => { (WIN[t] = WIN[t] || []).push(f); };
globalThis.removeEventListener = () => {};
const fireWin = t => (WIN[t] || []).forEach(f => f({ type: t }));
globalThis.innerWidth = 1440; globalThis.innerHeight = 900;
globalThis.getComputedStyle = () => ({ position: 'relative', getPropertyValue: () => '' });
globalThis.matchMedia = () => ({ matches: false });
globalThis.location = { search: '?v7=0', hash: '#/', pathname: '/v6/', href: 'http://x/v6/?v7=0#/' };
globalThis.history = { state: null, replaceState() {}, pushState() {} };

const { ok, done } = await import('./_fixtures.mjs');
const HT = await import('../kit/hovertip.js');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');

/* a chart: a wrap holding a 400 x 200 svg at (100, 300), 10 buckets */
function makeChart({ left = 100, top = 300, width = 400, height = 200, n = 10 } = {}) {
  const wrap = new El('div'); wrap.rect = { left, top, width, height };
  const svg = new El('svg'); svg.rect = { left, top, width, height };
  wrap.append(svg); document.body.append(wrap);
  const vals = Array.from({ length: n }, (_, i) => 10 + i);
  const c = HT.chartHover(wrap, svg, { n, xAt: i => (i + 0.5) / n, yAt: i => 1 - vals[i] / 40, plot: [0.05, 0.9],
    content: i => ({ title: HT.tipTitle('2026-11-' + String(20 + i).padStart(2, '0'), 'day'), rows: [{ name: 'Store sales', value: '$' + vals[i], sw: 'bar', delta: HT.deltaPct(vals[i], 10) }, { name: 'Last week', value: '$10', sw: 'dash' }] }) });
  return { wrap, svg, c, n, left, top, width, height };
}
const tip = () => HT.tipState();
const tipBox = () => { const s = tip().el; const m = /translate3d\((-?[\d.]+)px, (-?[\d.]+)px/.exec(s.style.transform || ''); return { left: +m[1], top: +m[2], w: s.offsetWidth, h: s.offsetHeight }; };
const at = (ch, i) => ch.left + ((i + 0.5) / ch.n) * ch.width;
const hover = (ch, i, y = ch.top + 100) => { fireDoc('pointermove', { clientX: at(ch, i), clientY: y }); ch.svg.fire('pointermove', { clientX: at(ch, i), clientY: y }); };

await ok('nearest bucket snap: the pointer picks the closest bucket, edges included', () => {
  const xAt = i => (i + 0.5) / 10;
  assert.equal(HT.nearestIndex(0, 10, xAt), 0);
  assert.equal(HT.nearestIndex(0.149, 10, xAt), 1);
  assert.equal(HT.nearestIndex(0.151, 10, xAt), 1);
  assert.equal(HT.nearestIndex(0.19, 10, xAt), 1);
  assert.equal(HT.nearestIndex(0.99, 10, xAt), 9);
  assert.equal(HT.nearestIndex(1.4, 10, xAt), 9, 'past the right edge: the last bucket');
  assert.equal(HT.nearestIndex(0.5, 0, xAt), -1);
  /* through the chart: the guide and dot land on the bucket, the box opens at once (no delay) */
  const ch = makeChart();
  ch.svg.fire('pointermove', { clientX: ch.left + 0.33 * ch.width, clientY: 350 });
  assert.equal(ch.c.at(), 3);
  assert.ok(tip().on, 'shown on the first move, no open delay');
  const guide = ch.wrap.querySelector('.vtip-guide'), dot = ch.wrap.querySelector('.vtip-dot');
  assert.ok(guide.has('on') && dot.has('on'));
  assert.match(guide.style.transform, /translate3d\(140px, 10px/, 'guide at bucket 3 (x 140 in the box), from the plot top');
  assert.match(dot.style.transform, /translate3d\(140px, 135px/, 'dot on the value (13 of 40 -> y 135)');
  assert.ok(guide.has('snap'), 'the first show does not glide');
  hover(ch, 4);
  assert.equal(ch.c.at(), 4); assert.ok(!guide.has('snap') && !tip().el.has('snap'), 'the next bucket glides');
  ch.wrap.remove(); HT.hideTip();
});

await ok('placement: right of the guide and above the dot; flips at all four edges; never clipped', () => {
  const B = { left: 8, top: 8, right: 1432, bottom: 892 }, C = { left: 100, top: 100, right: 900, bottom: 500 };
  const w = 170, h = 60;
  let p = HT.placeTip({ x: 400, y: 300, w, h, chart: C, bounds: B });
  assert.deepEqual([p.side, p.below, p.left, p.top], ['right', false, 412, 228], 'beside and above, never on the dot');
  p = HT.placeTip({ x: 850, y: 300, w, h, chart: C, bounds: B });
  assert.equal(p.side, 'left', 'right edge: flips left'); assert.equal(p.left, 850 - 12 - w);
  p = HT.placeTip({ x: 110, y: 300, w, h, chart: C, bounds: B });
  assert.equal(p.side, 'right', 'left edge: stays right');
  p = HT.placeTip({ x: 400, y: 120, w, h, chart: C, bounds: B });
  assert.equal(p.below, true, 'top edge: flips below'); assert.equal(p.top, 132);
  p = HT.placeTip({ x: 400, y: 495, w, h, chart: C, bounds: B });
  assert.equal(p.below, false, 'bottom edge: stays above');
  /* the viewport wins over the chart: a chart past the right of the screen still flips left inside it */
  p = HT.placeTip({ x: 1400, y: 300, w, h, chart: { left: 1000, top: 100, right: 2000, bottom: 500 }, bounds: B });
  assert.equal(p.side, 'left'); assert.ok(p.left + w <= B.right);
  /* a sweep over every edge: the box is always inside the bounds and never covers the point */
  for (let x = 0; x <= 1440; x += 40) for (let y = 0; y <= 900; y += 30) {
    const q = HT.placeTip({ x, y, w, h, chart: { left: 0, top: 0, right: 1440, bottom: 900 }, bounds: B });
    assert.ok(q.left >= B.left && q.left + w <= B.right && q.top >= B.top && q.top + h <= B.bottom, `inside at ${x},${y}`);
    const covers = x > q.left && x < q.left + w && y > q.top && y < q.top + h;
    if (x >= 200 && x <= 1240 && y >= 90 && y <= 810) assert.ok(!covers, `never on the point at ${x},${y}`);
  }
  /* through the chart: a point at the right edge opens left of the guide; one at the top opens below the dot */
  const ch = makeChart({ left: 1000, top: 10, width: 420, height: 100 });
  hover(ch, 9);
  const b = tipBox(), gx = at(ch, 9);
  assert.equal(tip().el.dataset.side, 'left'); assert.ok(b.left + b.w <= gx - 11, 'left of the guide');
  assert.ok(b.left + b.w <= 1432 && b.top >= 8, 'inside the viewport');
  assert.equal(tip().el.dataset.below, '1', 'the dot sits near the top of the screen: the box goes below it');
  ch.wrap.remove(); HT.hideTip();
});

await ok('the box keeps its 12px gap from the guide in a moved or scaled container (a pop-up sliding in)', () => {
  /* a pop-up at x 900 scaled to 0.5: the wrap is 400px wide in its own px, 200px on screen */
  const wrap = new El('div'); wrap.rect = { left: 900, top: 200, width: 200, height: 100 }; wrap.w = 400; wrap.h = 200;
  const svg = new El('svg'); svg.rect = { left: 900, top: 200, width: 200, height: 100 };
  wrap.append(svg); document.body.append(wrap);
  const c = HT.chartHover(wrap, svg, { n: 4, xAt: i => (i + 0.5) / 4, yAt: () => 0.5, content: () => ({ title: 'Nov 27 (Fri)', rows: [{ name: 'Sales', value: '$1', sw: 'bar' }] }) });
  c.show(1, { glide: false });
  const gx = 900 + 0.375 * 200, dy = 250;
  const b = tipBox();
  assert.equal(b.left - gx, HT.GAP, 'the box starts 12px right of the guide on screen');
  assert.equal(b.top + b.h, dy - HT.GAP, 'and ends 12px above the dot');
  const g = wrap.querySelector('.vtip-guide'), d = wrap.querySelector('.vtip-dot');
  assert.match(g.style.transform, /translate3d\(150px, 0px/, 'the guide in the box\'s own px (75 on screen / 0.5)');
  assert.match(d.style.transform, /translate3d\(150px, 100px/, 'the dot too');
  /* the sheet slides 16px left under a still bucket: the next move places the box again, the gap holds */
  wrap.rect = { ...wrap.rect, left: 884 }; svg.rect = { ...svg.rect, left: 884 };
  fireDoc('pointermove', { clientX: 884 + 0.375 * 200, clientY: 230 }); svg.fire('pointermove', { clientX: 884 + 0.375 * 200, clientY: 230 });
  assert.equal(c.at(), 1); assert.equal(tipBox().left - (884 + 0.375 * 200), HT.GAP, 'no drift after the slide');
  wrap.remove(); HT.hideTip();
});

await ok('a mark reads beside itself, never inside a tall mark', () => {
  const B = { left: 8, top: 8, right: 1432, bottom: 892 };
  const r = { left: 600, right: 640, top: 100, bottom: 800 };
  let p = HT.placeTip({ x: r.right, xl: r.left, y: 450, mid: true, w: 170, h: 60, chart: r, bounds: B });
  assert.equal(p.left, 652); assert.equal(p.top, 420, 'centered on the middle, right of the mark');
  p = HT.placeTip({ x: 1420, xl: 1380, y: 450, mid: true, w: 170, h: 60, chart: { left: 1380, right: 1420, top: 100, bottom: 800 }, bounds: B });
  assert.equal(p.side, 'left'); assert.equal(p.left + 170, 1380 - HT.GAP, 'left of the mark near the edge');
  const el = new El('rect'); el.rect = { left: 600, top: 100, width: 40, height: 700 }; document.body.append(el);
  HT.markHover(el, { title: 'Nov 27 (Fri)', rows: [{ name: 'Sales', value: '$1' }] });
  el.fire('pointerenter', { pointerType: 'mouse' });
  const b = tipBox();
  assert.ok(b.left >= 640 || b.left + b.w <= 600, 'outside the mark');
  el.fire('pointerleave', { pointerType: 'mouse' }); assert.ok(!tip().on);
  el.remove();
});

await ok('a chart drawn again into the same box: listeners bind once, a still pointer keeps its reading', async () => {
  const wrap = new El('div'); wrap.rect = { left: 100, top: 100, width: 400, height: 200 };
  document.body.append(wrap);
  const draw = () => { const s = new El('svg'); s.rect = { left: 100, top: 100, width: 400, height: 200 }; wrap.replaceChildren(s); return HT.chartHover(wrap, s, { n: 8, xAt: i => (i + 0.5) / 8, content: i => ({ title: 'B' + i, rows: [] }) }); };
  const a = draw();
  fireDoc('pointermove', { clientX: 100 + 2.5 * 50, clientY: 150 }); a.ctl.target.fire('pointermove', { clientX: 225, clientY: 150 });
  assert.equal(a.at(), 2); assert.ok(tip().on);
  const b = draw(); draw(); const c = draw();
  assert.equal(wrap.listeners.focus.length, 1, 'focus bound once'); assert.equal(wrap.listeners.keydown.length, 1); assert.equal(wrap.listeners.blur.length, 1);
  await new Promise(r => setTimeout(r, 5));
  assert.ok(tip().on, 'the pointer never moved: the new drawing shows the same bucket');
  assert.equal(c.at(), 2); assert.equal(tip().owner, c.ctl);
  assert.equal(b.at(), -1);
  /* the pointer had left: a redraw does not bring it back */
  fireDoc('pointermove', { clientX: 5, clientY: 5 }); assert.ok(!tip().on);
  draw(); await new Promise(r => setTimeout(r, 5)); assert.ok(!tip().on);
  wrap.remove();
});

await ok('it always goes away: pointerleave, scroll, blur, tab switch, Escape, pointercancel, resize, route change', () => {
  const ch = makeChart();
  const cases = [
    ['pointerleave', () => ch.svg.fire('pointerleave', { pointerType: 'mouse' })],
    ['scroll', () => fireDoc('scroll', { target: document })],
    ['a scroll of a box around the chart', () => fireDoc('scroll', { target: document.body })],
    ['window blur', () => fireWin('blur')],
    ['tab switch', () => fireDoc('visibilitychange')],
    ['Escape', () => fireDoc('keydown', { key: 'Escape' })],
    ['pointercancel', () => fireDoc('pointercancel')],
    ['resize', () => fireWin('resize')],
    ['route change', () => fireWin('hashchange')]];
  for (const [name, go] of cases) {
    hover(ch, 2); assert.ok(tip().on, 'shown before ' + name);
    go();
    assert.ok(!tip().on, 'hidden on ' + name);
    assert.ok(!ch.wrap.querySelector('.vtip-guide').has('on') && !ch.wrap.querySelector('.vtip-dot').has('on'), 'guide and dot off on ' + name);
    assert.equal(ch.c.at(), -1);
  }
  ch.wrap.remove();
});

await ok('a scroll somewhere else (a ticker, a carousel) leaves it alone', () => {
  const ch = makeChart(); hover(ch, 3);
  const ticker = new El('div'); document.body.append(ticker);
  fireDoc('scroll', { target: ticker });
  assert.ok(tip().on, 'a box that does not hold the chart scrolled');
  ch.wrap.remove(); ticker.remove(); HT.hideTip();
});

await ok('a fast or diagonal exit that skipped the last move still hides it (the document check)', () => {
  const ch = makeChart();
  /* no pointerleave on the chart: the next move anywhere outside it hides the box */
  hover(ch, 5); fireDoc('pointermove', { clientX: ch.left + ch.width + 30, clientY: ch.top - 20 });
  assert.ok(!tip().on, 'a move outside the chart');
  /* the pointer lands on another element first (pointerover outside the chart) */
  hover(ch, 5); const other = new El('div'); document.body.append(other); other.rect = { left: 0, top: 0, width: 50, height: 50 };
  fireDoc('pointerover', { target: other, clientX: 10, clientY: 10 });
  assert.ok(!tip().on, 'a pointerover outside');
  /* the pointer left the window (pointerout with no relatedTarget) */
  hover(ch, 5); fireDoc('pointerout', { relatedTarget: null });
  assert.ok(!tip().on, 'left the window');
  /* the chart was redrawn under the pointer: the old one is gone from the page */
  hover(ch, 5); ch.wrap.remove(); fireDoc('pointermove', { clientX: at(ch, 5), clientY: ch.top + 100 });
  assert.ok(!tip().on, 'the owner chart left the page');
  /* a move that stays inside keeps it */
  const c2 = makeChart(); hover(c2, 1); fireDoc('pointermove', { clientX: at(c2, 1) + 3, clientY: c2.top + 50 });
  assert.ok(tip().on, 'still inside: still shown');
  c2.wrap.remove(); HT.hideTip(); other.remove();
});

await ok('touch: a tap shows it, the finger lifting keeps it, a tap outside hides it', () => {
  const ch = makeChart();
  assert.equal(ch.svg.style.touchAction, 'pan-y', 'a vertical pan still scrolls the page');
  ch.svg.fire('pointerup', { pointerType: 'touch', clientX: at(ch, 7), clientY: ch.top + 80 });
  assert.ok(tip().on); assert.equal(ch.c.at(), 7);
  ch.svg.fire('pointerleave', { pointerType: 'touch' });
  fireDoc('pointermove', { pointerType: 'touch', clientX: 5, clientY: 5 });
  assert.ok(tip().on, 'the lift of the finger does not hide it');
  fireDoc('pointerdown', { pointerType: 'touch', target: ch.svg, clientX: at(ch, 2), clientY: ch.top + 80 });
  assert.ok(tip().on, 'a tap on the chart keeps it (the next tap reads the new bucket)');
  const out = new El('div'); document.body.append(out);
  fireDoc('pointerdown', { pointerType: 'touch', target: out, clientX: 5, clientY: 5 });
  assert.ok(!tip().on, 'a tap outside hides it');
  ch.wrap.remove(); out.remove();
});

await ok('keyboard: focus opens the last bucket, arrows move without a glide, blur hides', () => {
  const ch = makeChart();
  ch.wrap.fv = true; ch.wrap.fire('focus');
  assert.ok(tip().on); assert.equal(ch.c.at(), 9);
  ch.wrap.fire('keydown', { key: 'ArrowLeft' }); assert.equal(ch.c.at(), 8); assert.ok(tip().el.has('snap'), 'keyboard moves never animate');
  ch.wrap.fire('keydown', { key: 'Home' }); assert.equal(ch.c.at(), 0);
  ch.wrap.fire('blur'); assert.ok(!tip().on);
  ch.wrap.remove();
});

await ok('contents: day, week and hour names, one row per series with the change, text in the text tokens', () => {
  assert.equal(HT.tipTitle('2026-11-27', 'day'), 'Nov 27 (Fri)');
  assert.equal(HT.tipTitle('2026-11-24', 'week'), 'Week of Nov 24');
  assert.equal(HT.tipTitle(15, 'hour'), '3 PM'); assert.equal(HT.tipTitle(0, 'hour'), '12 AM'); assert.equal(HT.tipTitle(12, 'hour'), '12 PM');
  assert.equal(HT.tipTitle('2026-11-01', 'month'), 'November 2026');
  assert.equal(HT.withWeekday('Nov 27', '2026-11-27'), 'Nov 27 (Fri)');
  assert.equal(HT.withWeekday('Nov 28 so far', '2026-11-28'), 'Nov 28 (Sat) so far');
  assert.equal(HT.withWeekday('Week of Nov 24', '2026-11-24'), 'Week of Nov 24', 'a week stays a week');
  assert.equal(HT.withWeekday('3 PM', null), '3 PM');
  assert.equal(HT.withWeekday('Sat, Nov 28', null), 'Nov 28 (Sat)', 'the other day form reads the same');
  assert.equal(HT.withWeekday('Sat, Nov 28 so far', '2026-11-28'), 'Nov 28 (Sat) so far');
  assert.equal(HT.deltaText(HT.deltaPct(112, 100)), '+12%'); assert.equal(HT.deltaText(HT.deltaPct(95, 100)), '−5%');
  assert.equal(HT.deltaText(HT.deltaPct(100, 100)), '0%'); assert.equal(HT.deltaPct(5, 0), null); assert.equal(HT.deltaPct(null, 4), null);
  for (const [grain, key, title] of [['day', '2026-11-27', 'Nov 27 (Fri)'], ['week', '2026-11-24', 'Week of Nov 24'], ['hour', 15, '3 PM']]) {
    const el = new El('div');
    HT.renderModel(el, { title: HT.tipTitle(key, grain), rows: [{ name: 'Store sales', value: '$1,232', sw: 'bar', delta: HT.deltaPct(1232, 1100) }, { name: 'Last week', value: '$1,100', sw: 'dash' }] });
    const t = el.querySelector('.vtip-t'), g = el.querySelector('.vtip-g');
    assert.equal(t.textContent, title, grain + ': the bucket name first');
    assert.ok(g.has('four'), 'a compare chart gets the change column');
    const cells = g.children.map(c => c.className + ':' + c.textContent);
    assert.deepEqual(cells, ['vtip-sw k-bar:', 'vtip-n:Store sales', 'vtip-v:$1,232', 'vtip-d:+12%', 'vtip-sw k-dash:', 'vtip-n:Last week', 'vtip-v:$1,100', 'vtip-d:'], grain);
  }
  /* no compare: three columns; a missing value says so */
  const el = new El('div'); HT.renderModel(el, { title: 'Nov 27 (Fri)', rows: [{ name: 'Orders', value: null, sw: 'line' }] });
  assert.ok(!el.querySelector('.vtip-g').has('four')); assert.equal(el.querySelector('.vtip-v').textContent, 'No data');
  /* text is never the series color: the css colors names, values and the change from the text tokens only */
  const css = read('v7.css'), block = css.slice(css.indexOf('/* ---------- the one chart tooltip'));
  for (const sel of ['.vtip-t', '.vtip-n', '.vtip-v', '.vtip-d']) {
    const rule = new RegExp(sel.replace('.', '\\.') + ' \\{[^}]*color: var\\(--(ink|ink-2|muted)\\)').exec(block);
    assert.ok(rule, sel + ' wears a text token');
  }
  assert.doesNotMatch(block.match(/\.vtip-(t|n|v|d) \{[^}]*\}/g).join(''), /--data|--slate|--bad/, 'no series color on text');
  /* glide: transform and opacity only, 120 to 160ms ease-out; reduced motion keeps only the fade */
  assert.match(block, /\.vtip \{[^}]*transition: transform 140ms var\(--ease-out\), opacity/);
  assert.doesNotMatch(block, /transition: all|left \d+ms|top \d+ms/);
  assert.match(block, /prefers-reduced-motion: reduce\) \{ \.vtip, \.vtip\.on, \.vtip-guide, \.vtip-dot \{ transition: opacity 120ms ease-out; \}/);
});

await ok('no requestAnimationFrame in the tooltip (a hidden pane does not run it)', () => {
  assert.doesNotMatch(read('kit/hovertip.js').replace(/\/\*[\s\S]*?\*\//g, ''), /requestAnimationFrame/);
});

await ok('the old look is untouched: charts keep the in-chart box, the kit bubble keeps its delay', async () => {
  const { isV7 } = await import('../look.js');
  assert.equal(isV7(), false);
  const before = document.body.children.length;
  const E = await import('../kit/ember.js');
  const bars = E.barsChart({ series: [{ date: '2026-11-26', value: 10 }, { date: '2026-11-27', value: 12 }], compare: [9, 11], format: 'money' });
  const box = bars.all ? bars.all(c => c.has('chwrap'))[0] : null;
  assert.ok(box && box.all(c => c.has('chtip')).length === 1, 'the old in-chart .chtip');
  assert.ok(!box.all(c => c.has('vtip-guide')).length);
  const { tooltip } = await import('../kit.js');
  const seg = new El('span'); tooltip(seg, 'Hello', { delay: 0 });
  assert.ok(seg.listeners.pointerenter && seg.listeners.focus, 'the kit bubble wires as before');
  seg.fire('pointerenter', { pointerType: 'mouse' });
  assert.ok(!tip().el || !tip().on, 'no shared chart box in the old look');
  assert.ok(document.body.children.length >= before);
  /* every swap keeps its old code path behind isV7 */
  const src = read('kit/ember.js');
  assert.match(src, /if \(isV7\(\)\) return chartHover\(wrap, svg, \{[^\n]*\}\);\n  const tip = h\('div', \{ class: 'chtip', role: 'status', 'aria-live': 'polite' \}\);/);
  assert.match(read('kit/charts.js'), /if \(isV7\(\) && model\) \{[\s\S]*?\n  \}\n  let idx = -1;/);
  assert.match(read('kit.js'), /if \(\(chart \|\| delay === 0\) && isV7\(\)\) return markHover\(node, content\);/);
  assert.match(read('pages/ads/chart.js'), /if \(isV7\(\)\) \{[\s\S]*?return h\('div', \{ class: 'adcbox' \}, legendOf\(\), wrap\);\n  \}\n  const tip = h\('div', \{ class: 'chtip'/);
  assert.match(read('pages/gallery/parts.js'), /if \(isV7\(\)\) \{[\s\S]*?\n  \}\n  const tip = h\('div', \{ class: 'chtip'/);
  assert.match(read('pages/email/sheet.js'), /if \(!V7\) tooltip\(col,/);
});

await ok('every new-look chart hover goes through the shared tooltip', () => {
  const uses = {
    'kit/ember.js': /chartHover/, 'kit/charts.js': /chartHover/, 'kit/storesales.js': /chartTip\(/, 'kit/gallery.js': /tipAt\(/, 'kit.js': /markHover/,
    'pages/ads/chart.js': /chartHover/, 'pages/metric/v7.js': /chartHover/, 'pages/customers/v7.js': /tipAt\(/, 'pages/email/sheet.js': /chartHover/,
    'pages/creative/ww/watch-view.js': /chartHover/, 'pages/gallery/parts.js': /chartHover/ };
  for (const [f, re] of Object.entries(uses)) assert.match(read(f), re, f);
  assert.doesNotMatch(read('pages/creative/ww/watch-view.js'), /svg\('title'/, 'no native title tooltips on the fatigue lines');
  assert.doesNotMatch(read('pages/customers/v7.js'), /<title>/, 'no native title tooltips on the journey ribbons or overlap callouts');
  assert.match(read('pages/customers/v7.js'), /markHover\(el,/);
  assert.doesNotMatch(read('pages/metric/v7.js'), /tip\.classList\.add\('on'\)/, 'the metric pop-up no longer draws its own box');
});

await ok('fix: a failed Trybe sync stays with its brand (switching brands clears the Refresh dot)', async () => {
  const CR = await import('../pages/creators/page.js');
  CR.SYNC.last = { act: 'brand_a', canWrite: true }; CR.SYNC.error = 'Trybe did not answer';
  CR.clearSyncErrorFor('brand_a'); assert.equal(CR.SYNC.error, 'Trybe did not answer', 'the same brand keeps it');
  CR.clearSyncErrorFor('brand_b'); assert.equal(CR.SYNC.error, null, 'another brand drops it');
  CR.SYNC.last = null;
  assert.match(read('pages/creators/page.js'), /const act = ctx\.brand\.id, s = ctx\.session;\n[^\n]*\n  clearSyncErrorFor\(act\);/);
});

await ok('fix: the Suggestions panel opts out of the ... more menu', () => {
  assert.match(read('pages/ads/suggest.js'), /openPanel\(\{ title: 'Suggestions',[^\n]*more: false,/);
});

done('tooltip-v7.mjs');
