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
  assert.equal(H.changeOf(-50, -100), 0.5, 'a loss that shrinks is up, divided by the size of before (as metrics.js)');
  assert.equal(H.changeOf(-150, -100), -0.5);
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
  /* the span label: Last 90 days only when the dates end today or yesterday, else the real dates */
  assert.equal(H.trendWindow(win, { span: '90d' }, { today: '2026-12-10' }).label, 'Last 90 days');
  assert.equal(H.trendWindow({ from: '2026-11-01', to: '2026-11-30' }, { span: '90d' }, { today: '2026-12-10' }).label, 'Sep 2 to Nov 30');
  assert.equal(H.trendWindow({ from: '2026-12-10', to: '2026-12-10', partial: true }, { span: '90d' }).label, 'Last 90 days', 'today is partial: recent');
});
await ok('compareWords: the words after vs come from the compare window, never a guess', () => {
  assert.equal(H.compareWords({ label: 'Previous period' }), 'the period before');
  assert.equal(H.compareWords({ label: 'Previous year' }), 'last year');
  assert.equal(H.compareWords({ label: 'Same hours yesterday' }), 'the same hours yesterday');
  assert.equal(H.compareWords({ label: 'A week back' }), 'a week back');
  assert.equal(H.compareWords({ label: 'Last Monday' }), 'last Monday');
  assert.equal(H.compareWords(null), 'the period before');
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
await ok('the app saves the over time choice on this device, like the date range', () => {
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
  /* the read's own compare wins: spend (better null) has no tone, a loss that shrank reads Up and good */
  const tone = n => cls(find(n, 'l7-state')[0]);
  assert.equal(tone(K.vsLine(150, 100, { change: 0.5, better: null })), 'l7-state', 'spend up: no green');
  const loss = K.vsLine(-50, -100, { change: 0.5, better: true });
  assert.match(text(loss), /Up 50%/); assert.equal(tone(loss), 'l7-state good');
  assert.equal(tone(K.vsLine(0.25, 0.2, { pts: true, better: false })), 'l7-state bad', 'a rate takes the read\'s tone too');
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
  /* the fold stays the last child in the DOM whatever the page appends after */
  c.append(new El('div'), new El('table'));
  const last = c.children.filter(x => x && x.nodeType === 1).pop();
  assert.equal(cls(last), 'l7-how', 'last in the DOM, not only by CSS order');
  assert.equal(find(c, 'l7-how').length, 1, 'never doubled');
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
  assert.ok(!cls(key).includes('wide'), 'shaded columns a phone shows: the key shows on a phone too');
  const plain = K.table7({ cols: [{ key: 'name', label: 'Name' }, { key: 'sales', label: 'Sales', num: true }], rows });
  /* nothing really shaded (every value blank or zero): no key */
  const none = K.table7({ cols: [{ key: 'name', label: 'Name' }, { key: 'sales', label: 'Sales', num: true, shade: 'high' }], rows: [{ name: 'A', sales: 0 }, { name: 'B', sales: null }] });
  assert.equal(find(none, 'l7-shkey').length, 0, 'no shaded cell: no key');
  /* the only shaded column is one a phone hides: the key is marked wide (hidden on a phone) */
  const wide = K.table7({ cols: [{ key: 'name', label: 'Name' }, { key: 'sales', label: 'Sales', num: true, keep: true }, { key: 'cpa', label: 'CPA', num: true, shade: 'low' }], rows });
  assert.ok(find(wide, 'l7-shkey')[0].classList.contains('wide'));
  assert.equal(find(plain, 'l7-rk').length + find(plain, 'l7-shkey').length, 0, 'no shade asked: nothing changes');
});
await ok('trendControl: two chips, a pick calls back with the clean choice', async () => {
  let got = null;
  const box = K.trendControl({ value: { span: '90d', grain: 'week' }, onChange: v => { got = v; } });
  assert.match(text(box), /90 days/); assert.match(text(box), /By week/);
  const one = K.trendControl({ value: {}, grains: ['auto'] });
  assert.doesNotMatch(text(one), /By /, 'one grain: no grain chip');
  assert.equal(got, null);
  /* a pick changes the chip's words in place: the same button stays, so focus stays on it */
  const chips = box.children.filter(x => x && x.nodeType === 1);
  await chips[0].fire('click');
  const item = document.body.all(b => b.tagName === 'BUTTON' && /Last 12 months/.test(text(b)))[0];
  assert.ok(item, 'the menu lists the spans');
  await item.fire('click');
  assert.deepEqual(got, { span: '12m', grain: 'week' });
  const after = box.children.filter(x => x && x.nodeType === 1);
  assert.equal(after[0], chips[0], 'the same chip, not a rebuilt one');
  assert.match(text(after[0]), /12 months/);
});

await ok('shading minimums: a row under the card\'s own minimum is never shaded (pages, sources, texts in an email table)', () => {
  /* shadeBy returning null leaves the row plain: a page with 5 visits and a 50% rate does not top the shading */
  const rows = [{ name: 'Tiny', sessions: 5, conv: 0.5 }, { name: 'Home', sessions: 900, conv: 0.02 }, { name: 'Sale', sessions: 400, conv: 0.04 }];
  const t = K.table7({ cols: [{ key: 'name', label: 'Page' }, { key: 'conv', label: 'Conversion', num: true, keep: true, fmt: v => v * 100 + '%', shade: 'high', shadeBy: r => (r.sessions >= 20 ? r.conv : null) }], rows });
  const shaded = find(t, 'l7-rk').map(c => text(c));
  assert.ok(!shaded.includes('50%'), 'the tiny page is plain');
  assert.ok(shaded.includes('4%'), 'the best judged page is shaded');
  const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
  assert.match(src('pages/store/website7.js'), /const judged = new Set\(convertible\(rows\)\)/);
  assert.match(src('pages/store/website7.js'), /shadeBy: fair\('conversion'\)/);
  assert.match(src('pages/store/funnel.js'), /shadeBy: s => \(s\.sessions >= minVisits \? s\.conv : null\)/);
  assert.match(src('pages/email/v7.js'), /key: 'click_rate'[^}]*shadeBy: r => \(r\.channel === 'sms' \? null : r\.click_rate\)/);
});

/* ---------- Home: the metric tile and Sales by day ---------- */
const { Home7 } = await import('../pages/home/v7.js');
const tick = () => new Promise(r => setTimeout(r, 5));
const WIN = { from: '2026-12-03', to: '2026-12-09', days: 7, dates: 'Dec 3 to 9', label: 'Last 7 days', tz: 'America/Chicago', preset: '7d' };
const home = metric => { const x = new Home7(new El('div'), { win: WIN, compare: 'previous' }, { brand: { id: 'b1', slug: 'b1', name: 'B1', tz: 'America/Chicago' }, today: '2026-12-10' }); x.metric = metric; return x; };
await ok('Home metric tile: tone and arrow from the read (spend has no green, a shrinking loss is up), words from the compare window, rates in points', async () => {
  const one = async (m, key) => { const el = home(async () => m).metricCard(key); await tick(); await tick(); return find(el, 'l7-vs')[0]; };
  const cw = label => ({ label, dates: 'Nov 26 to Dec 2' });
  const spend = await one({ label: 'Ad spend', value: 150, format: 'money', state: 'ok', series: [], compare: { value: 100, deltaPct: 0.5, better: null, window: cw('Previous period') } }, 'ad_spend');
  assert.match(text(spend), /Up 50%.*vs \$100 the period before/); assert.equal(cls(find(spend, 'l7-state')[0]), 'l7-state', 'spend: no tone');
  const loss = await one({ label: 'Net profit', value: -50, format: 'money', state: 'ok', series: [], compare: { value: -100, deltaPct: 0.5, better: true, window: cw('Same hours yesterday') } }, 'store_sales');
  assert.match(text(loss), /Up 50%/); assert.match(text(loss), /the same hours yesterday/); assert.equal(cls(find(loss, 'l7-state')[0]), 'l7-state good');
  const rate = await one({ label: 'Repeat rate', value: 0.23, format: 'pct', state: 'ok', series: [], compare: { value: 0.21, deltaPct: 0.095, better: true, window: cw('A week back') } }, 'store_sales');
  assert.match(text(rate), /Up 2 pts/); assert.match(text(rate), /a week back/);
  assert.match(fs.readFileSync(path.join(ROOT, 'pages/home/v7.js'), 'utf8'), /change: c\.deltaPct \?\? null, better: c\.better \?\? null, pts: m\.format === 'pct', word: compareWords\(c\.window\)/);
});
/* 12-10: Sales by day and Today so far became the main card; its over time window keeps the same habit */
const series = (from, n, v) => Array.from({ length: n }, (_, i) => { const d = new Date(from + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + i); return { date: d.toISOString().slice(0, 10), value: v + i }; });
const fake = (key, w, note) => ({ key, value: 100, format: key === 'store_mer' ? 'ratio' : 'money', state: 'ok', label: key, series: series(w.from, 7, 10), seriesNote: note || null, compare: null });
const chartTitle = el => text(find(el, 'l7-one-ch')[0].children[0]);
await ok('Home main card: a slow read for an old pick never draws over a newer one', async () => {
  const waits = [];
  const x = home((key, w) => (w.from === WIN.from ? Promise.resolve(fake(key, w)) : new Promise(r => waits.push({ key, w, r }))));
  const H2 = await import('../kit/habits.js');
  H2.trendStore({ get: () => null, set: () => {} });
  const el = x.hero();
  await tick(); await tick();
  assert.equal(chartTitle(el), 'Store sales by day');
  const chips = find(el, 'l7-trend')[0].children.filter(c => c && c.nodeType === 1);
  await chips[0].fire('click');
  await document.body.all(b => b.tagName === 'BUTTON' && /Last 90 days/.test(text(b)))[0].fire('click');
  await chips[0].fire('click');
  await document.body.all(b => b.tagName === 'BUTTON' && /Match the dates/.test(text(b)))[0].fire('click');
  await tick();
  assert.ok(waits.length >= 3, 'the 90 day reads went out');
  waits.forEach(wt => wt.r(fake(wt.key, wt.w, 'NINETY DAY READ')));
  await tick(); await tick();
  assert.equal(chartTitle(el), 'Store sales by day', 'the newest pick (the dates) names the chart');
  assert.equal(find(el, 'l7-one-note').length, 0, 'the old 90 day read drew nothing');
});
await ok('Home main card: pressing a number switches the chart, and the pick is saved', async () => {
  const { saveSetting, settingNow } = await import('../data.js');
  saveSetting('home7:chart', null);
  const x = home(async (key, w) => fake(key, w));
  const el = x.hero();
  await tick(); await tick();
  const tiles = find(el, 'l7-pick');
  assert.deepEqual(tiles.map(t => t.dataset.pick), ['sales', 'spend', 'mer', 'cac'], 'four numbers, sales first');
  assert.equal(tiles[0].getAttribute('aria-pressed'), 'true');
  await tiles[2].fire('click'); await tick();
  assert.equal(chartTitle(el), 'MER by day');
  assert.equal(tiles[2].getAttribute('aria-pressed'), 'true'); assert.equal(tiles[0].getAttribute('aria-pressed'), 'false');
  assert.equal(settingNow('home7:chart'), 'mer');
  await tiles[3].fire('click'); await tick();
  assert.equal(chartTitle(el), 'Cost per new customer by day');
  saveSetting('home7:chart', null);
});
await ok('Home main card: the Today window charts hour by hour, with no over time control', async () => {
  const today = { ...WIN, from: '2026-12-10', to: '2026-12-10', days: 1, preset: 'today', partial: true, label: 'Today' };
  const x = new Home7(new El('div'), { win: today, compare: 'none' }, { brand: { id: 'b1', slug: 'b1', name: 'B1', tz: 'America/Chicago' }, today: '2026-12-10' });
  x.metric = async (key, w) => fake(key, w);
  const el = x.hero();
  await tick(); await tick(); await tick();
  assert.equal(find(el, 'l7-trend').length, 0, 'no over time chips on Today');
  assert.match(chartTitle(el), /by hour$/);
});
await ok('Home main card (review 12-10): a tap on the charted number opens it, the tile reads "Chart" before all it says', async () => {
  const { saveSetting } = await import('../data.js');
  saveSetting('home7:chart', null);
  const x = home(async (key, w) => fake(key, w));
  const opened = []; x.openMetric = k => opened.push(k);
  const el = x.hero();
  await tick(); await tick();
  const tiles = find(el, 'l7-pick');
  await tiles[0].fire('click'); await tick();
  assert.deepEqual(opened, ['store_sales'], 'the picked tile opens its panel');
  assert.equal(chartTitle(el), 'Store sales by day', 'and the chart stays');
  await tiles[1].fire('click'); await tick();
  assert.deepEqual(opened, ['store_sales'], 'another tile only switches the chart');
  assert.equal(chartTitle(el), 'Ad spend by day');
  for (const t of tiles) {
    assert.equal(t.getAttribute('aria-label'), null, 'no label over the pill, vs line and goal');
    assert.equal(text(find(t, 'l7-sr')[0]), 'Chart ');
  }
});
await ok('Home main card (review 12-10): a saved MER pick draws its goal line on the first paint, even when the ratios read last', async () => {
  const { saveSetting } = await import('../data.js');
  saveSetting('home7:chart', 'mer');
  const late = [];
  const x = home((key, w) => (key === 'store_mer' || key === 'cac'
    ? new Promise(r => late.push(() => r({ ...fake(key, w), goal: { value: key === 'store_mer' ? 2.5 : 40 } })))
    : Promise.resolve(fake(key, w))));
  const el = x.hero();
  await tick(); await tick();
  assert.equal(find(el, 'l7-one-lg')[0].children.length, 0, 'the chart waits for the goal');
  late.forEach(f => f());
  await tick(); await tick(); await tick();
  assert.equal(chartTitle(el), 'MER by day');
  assert.match(text(find(el, 'l7-one-lg')[0]), /Goal/, 'the goal is drawn the first time');
  saveSetting('home7:chart', null);
});
await ok('Home main card (review 12-10): the answer line drops a clause with no number, never "No data of ad spend"', async () => {
  const x = home(async (key, w) => (key === 'ad_spend' || key === 'store_mer' || key === 'cac' ? { ...fake(key, w), value: null } : fake(key, w)));
  const el = x.hero();
  await tick(); await tick();
  const ans = find(el, 'l7-hero-ans')[0].children.map(c => (typeof c === 'string' ? c : text(c))).join(''); // the mini DOM keeps text parts as strings
  assert.equal(ans, '$100 in store sales.');
  assert.doesNotMatch(ans, /No data|ad spend|null/);
  const src = fs.readFileSync(path.join(ROOT, 'pages/home/v7.js'), 'utf8');
  assert.match(src, /missing \? 'New customers not read yet'/, 'today with no store read: not read yet, never 0 new customers');
});
done('card-habits');
