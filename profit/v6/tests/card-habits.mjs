// node tests/card-habits.mjs (from profit/v6). Card habits (DESIGN 5o, Hiro game plan step 9): the change pill and its
// vs line, rank shading on tables (zeros and blanks never shaded, ties share, a cost darkest when lowest), the How it's
// calculated fold always last in its card, the sentence under the title, and the over time window saved per person.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done } from './_fixtures.mjs';

/* a tiny DOM, enough for h(), the cells and a toast */
class El {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.attrs = {}; this.children = []; this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.dataset = {}; this.listeners = {}; this.parent = null; this.disabled = false; this.value = '';
    const cls = new Set(); this.classList = { add: c => cls.add(c), remove: c => cls.delete(c), toggle: c => (cls.has(c) ? cls.delete(c) : cls.add(c)), contains: c => cls.has(c) || (this.attrs.class || '').split(' ').includes(c) }; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'value') this.value = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...k) { k.forEach(c => { if (c && c.nodeType === 1) c.parent = this; }); this.children.push(...k.filter(c => c != null)); }
  prepend(...k) { this.children.unshift(...k); }
  replaceChildren(...k) { this.children.forEach(c => { if (c && c.nodeType === 1) c.parent = null; }); this.children = []; this.append(...k); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this); this.parent = null; }
  contains(n) { for (let x = n; x; x = x.parent) if (x === this) return true; return false; }
  get isConnected() { return true; }
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  async fire(t, e = {}) { for (const f of (this.listeners[t] || []).slice()) await f({ stopPropagation() {}, preventDefault() {}, target: this, ...e }); }
  focus() {} select() {} getBoundingClientRect() { return { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 }; }
  get nodeType() { return 1; }
  get firstChild() { return this.children.find(c => c && c.nodeType === 1) || null; }
  set innerHTML(v) { this._html = String(v); }
  get innerHTML() { return this._html || ''; }
  get content() { return { firstChild: new El('svg') }; }
  insertBefore(n) { this.append(n); } appendChild(n) { this.append(n); return n; }
  set textContent(v) { this.children = [{ nodeType: 3, text: String(v) }]; }
  get textContent() { return this.children.map(c => (c && c.nodeType === 1 ? c.textContent : c ? c.text || '' : '')).join(''); }
  get className() { return this.attrs.class || ''; }
  set className(v) { this.attrs.class = v; }
  all(fn) { const out = []; const walk = n => n.children.forEach(c => { if (c && c.nodeType === 1) { if (fn(c)) out.push(c); walk(c); } }); walk(this); return out; }
  querySelector(sel) { return this.all(c => (sel.startsWith('.') ? c.className.split(' ').includes(sel.slice(1)) : c.tagName === sel.toUpperCase()))[0] || null; }
  querySelectorAll() { return []; }
  closest() { return null; }
}
globalThis.document = { createElement: t => new El(t), createElementNS: (ns, t) => new El(t), createTextNode: t => ({ nodeType: 3, text: t }), getElementById: () => null, body: new El('body'), head: new El('head'), documentElement: new El('html'), addEventListener() {}, removeEventListener() {}, contains: () => true, activeElement: null };
globalThis.requestAnimationFrame = f => setTimeout(f, 0);
globalThis.innerWidth = 1440; globalThis.innerHeight = 900; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};

await useFixtures();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const H = await import('../kit/habits.js');
const K = await import('../kit/v7.js');
const text = n => (n && n.nodeType === 1 ? n.textContent : String(n == null ? '' : n.text || n));
const cls = n => (n && n.className) || '';
const find = (root, c) => root.all(x => cls(x).split(' ').includes(c));

await ok('pillOf: up, down, flat, a cost, and spend with no color', () => {
  assert.deepEqual(H.pillOf(0.12), { tone: 'good', words: 'Up 12%' });
  assert.deepEqual(H.pillOf(-0.03), { tone: 'bad', words: 'Down 3%' });
  assert.deepEqual(H.pillOf(0.004), { tone: null, words: 'Flat' });
  assert.deepEqual(H.pillOf(-0.2, { lowBetter: true }), { tone: 'good', words: 'Down 20%' });
  assert.deepEqual(H.pillOf(0.5, { neutral: true }), { tone: null, words: 'Up 50%' });
  assert.equal(H.pillOf(null), null);
  assert.equal(H.changeOf(10, 0), null, 'nothing before: no change, never infinity');
});
await ok('ptsPillOf: a rate moves in points, never in percent', () => {
  assert.deepEqual(H.ptsPillOf(0.23, 0.21), { tone: 'good', words: 'Up 2 pts' });
  assert.deepEqual(H.ptsPillOf(0.010, 0.008), { tone: 'good', words: 'Up 0.2 pts' });
  assert.deepEqual(H.ptsPillOf(0.21, 0.2104), { tone: null, words: 'Flat' });
  assert.deepEqual(H.ptsPillOf(0.05, 0.07, { lowBetter: true }), { tone: 'good', words: 'Down 2 pts' });
  assert.equal(H.ptsPillOf(null, 0.2), null);
});
await ok('rankShade: best darkest, zeros and blanks never shaded, ties share, one row alone is not shaded', () => {
  const rows = [{ key: 'a', v: 100 }, { key: 'b', v: 50 }, { key: 'c', v: 50 }, { key: 'd', v: 0 }, { key: 'e', v: null }, { key: 'f', v: 10 }];
  const m = H.rankShade(rows, 'v');
  assert.equal(m.get('a'), 4);
  assert.equal(m.get('b'), m.get('c'), 'ties share a level');
  assert.ok(m.get('b') < 4 && m.get('b') > m.get('f'));
  assert.equal(m.get('d'), 0); assert.equal(m.get('e'), 0);
  const low = H.rankShade([{ key: 'x', v: 20 }, { key: 'y', v: 60 }], 'v', { lowBetter: true });
  assert.equal(low.get('x'), 4, 'a cost: the lowest is darkest');
  assert.ok(low.get('y') < 4);
  assert.equal(H.rankShade([{ key: 'z', v: 9 }], 'v').get('z'), 0);
});
await ok('trendWindow: match keeps the dates, 90 days and 12 months end on the same last day, grains are safe', () => {
  const win = { from: '2026-12-01', to: '2026-12-09', dates: 'Dec 1 to 9' };
  const m = H.trendWindow(win, { span: 'match', grain: 'auto' });
  assert.deepEqual([m.from, m.to, m.days, m.grain, m.matched], ['2026-12-01', '2026-12-09', 9, 'day', true]);
  const q = H.trendWindow(win, { span: '90d', grain: 'auto' });
  assert.deepEqual([q.from, q.to, q.days, q.grain, q.matched], ['2026-09-11', '2026-12-09', 90, 'week', false]);
  const y = H.trendWindow(win, { span: '12m', grain: 'day' });
  assert.equal(y.days, 365); assert.equal(y.grain, 'week', 'a day grain on a year becomes weeks');
  assert.equal(H.trendWindow(win, { span: 'match', grain: 'month' }).grain, 'day', 'month on a short span falls back to auto');
  assert.equal(H.trendWindow(win, { span: '12m', grain: 'month' }).grain, 'month');
  assert.equal(H.trendWindow(null), null);
});
await ok('cleanTrend and setTrend: bad values fall back, the choice is saved through the store', () => {
  assert.deepEqual(H.cleanTrend({ span: 'forever', grain: 'hour' }), { span: 'match', grain: 'auto' });
  assert.deepEqual(H.cleanTrend(null), H.TREND_DEFAULT);
  const saved = {};
  H.trendStore({ get: (k, d) => (k in saved ? saved[k] : d), set: (k, v) => { saved[k] = v; } });
  assert.deepEqual(H.trendChoice(), { span: 'match', grain: 'auto' });
  H.setTrend({ span: '90d' });
  assert.deepEqual(saved.trend, { span: '90d', grain: 'auto' });
  H.setTrend({ grain: 'month' });
  assert.deepEqual(H.trendChoice(), { span: '90d', grain: 'month' }, 'one field at a time keeps the other');
});
await ok('the app saves the over time choice in the person\'s settings, like the date range', () => {
  const src = fs.readFileSync(path.join(ROOT, 'window.js'), 'utf8');
  assert.match(src, /trendStore\(\{ get: settingNow, set: saveSetting \}\)/);
});
await ok('vsLine: the pill and the before number, or plain words when there is nothing to compare', () => {
  const a = K.vsLine(120, 100, { fmt: v => '$' + v });
  assert.match(text(a), /Up 20%/); assert.match(text(a), /vs \$100 the period before/);
  const b = K.vsLine(120, null);
  assert.equal(text(b), 'Nothing to compare with the period before');
  const c = K.vsLine(0.25, 0.2, { pts: true, fmt: v => v * 100 + '%', word: 'last week' });
  assert.match(text(c), /Up 5 pts/); assert.match(text(c), /last week/);
});
await ok('tile vs: the line sits under the number and uses the tile\'s own format', () => {
  const t = K.tile({ label: 'Store sales', value: 150, fmt: v => '$' + v, vs: { before: 100 } });
  const vs = find(t, 'l7-vs')[0];
  assert.ok(vs, 'a vs line'); assert.match(text(vs), /Up 50%.*vs \$100/);
  assert.equal(find(K.tile({ label: 'x', value: 1, fmt: String }), 'l7-vs').length, 0, 'no vs given: no line');
});
await ok('card: the sentence under the title, the How it\'s calculated fold with its limits', () => {
  const c = K.card({ title: 'Sales by day', sub: 'Store sales each day.', answer: 'Up on last week.', how: { text: 'Shopify orders.', limits: 'Today is still filling in.' } });
  const kids = c.children.filter(x => x && x.nodeType === 1);
  assert.equal(cls(kids[1]), 'l7-csub'); assert.equal(text(kids[1]), 'Store sales each day.');
  assert.equal(cls(kids[2]), 'l7-ans');
  const how = find(c, 'l7-how')[0];
  assert.equal(how.tagName, 'DETAILS');
  assert.match(text(how), /How it.s calculated/); assert.match(text(how), /Limits\. Today is still filling in\./);
  assert.equal(find(K.card({ title: 'x' }), 'l7-how').length, 0, 'no how: no fold');
  const css = fs.readFileSync(path.join(ROOT, 'v7-system.css'), 'utf8');
  assert.match(css, /\.l7-how\s*\{[^}]*order:\s*99/, 'the fold always sits last in the card');
});
await ok('table7 shade: cells wrapped by rank, the total row never shaded, the key says what dark means', () => {
  const rows = [{ name: 'A', sales: 300, cpa: 20 }, { name: 'B', sales: 100, cpa: 40 }, { name: 'C', sales: 0, cpa: null }];
  const t = K.table7({ cols: [{ key: 'name', label: 'Name' }, { key: 'sales', label: 'Sales', num: true, shade: 'high' }, { key: 'cpa', label: 'CPA', num: true, shade: 'low' }], rows, total: { name: 'Total', sales: 400, cpa: 30 } });
  const cells = find(t, 'l7-rk');
  assert.ok(cells.length >= 4, 'A and B shaded in both columns');
  assert.ok(cells.some(c => cls(c).includes('s4') && text(c) === '300'));
  assert.ok(cells.some(c => cls(c).includes('s4') && text(c) === '20'), 'the lowest cost is darkest');
  assert.ok(!cells.some(c => text(c) === '400' || text(c) === '0'), 'no total, no zero');
  const key = find(t, 'l7-shkey')[0];
  assert.ok(key); assert.match(text(key), /lowest is darkest/);
  const plain = K.table7({ cols: [{ key: 'name', label: 'Name' }, { key: 'sales', label: 'Sales', num: true }], rows });
  assert.equal(find(plain, 'l7-rk').length + find(plain, 'l7-shkey').length, 0, 'no shade asked: nothing changes');
});
await ok('trendControl: two chips, a pick calls back with the clean choice', () => {
  let got = null;
  const box = K.trendControl({ value: { span: '90d', grain: 'week' }, onChange: v => { got = v; } });
  assert.match(text(box), /90 days/); assert.match(text(box), /By week/);
  const one = K.trendControl({ value: {}, grains: ['auto'] });
  assert.doesNotMatch(text(one), /By /, 'one grain: no grain chip');
  assert.equal(got, null);
});
done('card-habits');
