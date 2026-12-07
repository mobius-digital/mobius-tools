// node tests/home-v7.mjs (from profit/v6). Home in the new look (pages/home/blocks7.js): every table-led block is drawn
// chart first (Sales by channel: split bar + ranked bars with share and ROAS; Ad spend: ranked bars with share, ROAS
// and Store MER; Month pace: month to date against the even pace and the plan line; Top ads: ranked bars; Changes: a
// list), no table is left open (a table lives only in a closed fold), every number is the old model's number
// (metrics.js sourceRows, kit/monthpace.js paceRow), and the old look still draws its tables.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL } from './_fixtures.mjs';

/* a tiny DOM, enough for h(), svgNode(), the tables and the shared tooltip */
class El {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.attrs = {}; this.children = []; this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.dataset = {}; this.listeners = {}; this.parent = null; this.value = '';
    const cls = new Set(); this.classList = { add: c => cls.add(c), remove: c => cls.delete(c), toggle: (c, on) => ((on === undefined ? !cls.has(c) : on) ? cls.add(c) : cls.delete(c)), contains: c => cls.has(c) || (this.attrs.class || '').split(' ').includes(c) }; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  hasAttribute(k) { return k in this.attrs; }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...k) { k.forEach(c => { if (c && c.nodeType === 1) c.parent = this; }); this.children.push(...k.filter(c => c != null)); }
  prepend(...k) { this.children.unshift(...k); }
  replaceChildren(...k) { this.children = []; this.append(...k); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this); this.parent = null; }
  contains(n) { for (let x = n; x; x = x.parent) if (x === this) return true; return false; }
  insertBefore(n) { this.append(n); } appendChild(n) { this.append(n); return n; }
  get isConnected() { return true; }
  get firstChild() { return this.children[0] || null; }
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  removeEventListener() {}
  focus() {} select() {} matches() { return false; } getBoundingClientRect() { return { left: 0, top: 0, right: 680, bottom: 240, width: 680, height: 240 }; }
  get clientWidth() { return 680; } get offsetWidth() { return 680; } get offsetHeight() { return 240; } get scrollWidth() { return 0; } get clientHeight() { return 0; } get scrollHeight() { return 0; }
  get nodeType() { return 1; }
  set innerHTML(v) { this._html = String(v); }
  get innerHTML() { return this._html || ''; }
  get content() { const e = new El('svg'); e._html = this._html; return { firstChild: e }; }
  set textContent(v) { this.children = [{ nodeType: 3, text: String(v) }]; }
  get textContent() { return this.children.map(c => (c && c.nodeType === 1 ? c.textContent : c ? c.text || '' : '')).join(''); }
  get className() { return this.attrs.class || ''; }
  set className(v) { this.attrs.class = v; }
  all(fn) { const out = []; const walk = n => n.children.forEach(c => { if (c && c.nodeType === 1) { if (fn(c)) out.push(c); walk(c); } }); walk(this); return out; }
  byClass(c) { return this.all(x => x.className.split(' ').includes(c)); }
  querySelector(sel) { return sel.startsWith('.') ? this.byClass(sel.slice(1))[0] || null : this.all(c => c.tagName === sel.toUpperCase())[0] || null; }
  querySelectorAll(sel) { return sel.startsWith('.') ? this.byClass(sel.slice(1)) : []; }
  closest() { return null; }
}
globalThis.document = { createElement: t => new El(t), createElementNS: (ns, t) => new El(t), createTextNode: t => ({ nodeType: 3, text: String(t) }), getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], body: new El('body'), head: new El('head'), documentElement: new El('html'), addEventListener() {}, removeEventListener() {}, contains: () => true, activeElement: null };
globalThis.requestAnimationFrame = f => setTimeout(f, 0);
globalThis.innerWidth = 1440; globalThis.innerHeight = 900; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};
/* the look: ?v7=1 in the address turns the new look on (look.js lookFrom), no address flag is the old look */
const setLook = v7 => { globalThis.location = { search: v7 ? '?v7=1' : '?v7=0', hash: '#/brand/' + NL + '/store/sales', href: 'http://x/' }; };

await useFixtures();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const { sourceRows } = await import('../metrics.js');
const { paceRow, paceWord } = await import('../kit/monthpace.js');
const { numText, columnText, wholeColumn } = await import('../kit/number.js');
const { salesByChannel } = await import('../kit/channels.js');
const B7 = await import('../pages/home/blocks7.js');
const text = n => (n ? n.textContent : '');
const byCls = (el, c) => el.all(n => n.className.split(' ').includes(c));
const tables = el => el.all(n => n.tagName === 'TABLE');
const inFold = (root, n) => { for (let x = n.parent; x && x !== root; x = x.parent) if (x.tagName === 'DETAILS') return true; return false; };
const noOpenTable = el => tables(el).every(t => inFold(el, t));
const re = s => new RegExp(String(s).replace(/[$.*+?()[\]{}|^\\]/g, '\\$&'));

/* sample: Meta, Google, Amazon (outside store sales), Custom spend; store $20,000 */
const T = () => sourceRows({
  spend: [{ id: 'meta', label: 'Meta', value: 4000 }, { id: 'google', label: 'Google', value: 1500 }, { id: 'amazon', label: 'Amazon', value: 300 }, { id: 'extra', label: 'Custom', value: 200 }],
  credit: [{ id: 'meta', revenue: 9000, nc: 60, platformRevenue: 11000 }, { id: 'google', revenue: 4500, nc: 20 }, { id: 'amazon', revenue: 900 }, { id: 'email', revenue: 2500, nc: 5 }],
  store: 20000, newCustomers: 70, outside: ['amazon'] });

await ok('the new look is on behind ?v7=1, off without it', async () => {
  const { isV7 } = await import('../look.js');
  setLook(true); assert.equal(isV7(), true);
  setLook(false); assert.equal(isV7(), false);
});

await ok('Sales by channel: a split bar and ranked bars, the table folded; numbers are sourceRows', () => {
  setLook(true);
  const t = T();
  const el = B7.salesSplit7({ t, model: 'tw_pixel', links: { meta: '#/m' } });
  assert.equal(byCls(el, 'bk-stack').length, 1, 'one split bar');
  const list = byCls(el, 'h7-rank')[0];
  assert.ok(list, 'ranked bars');
  assert.ok(noOpenTable(el) && tables(el).length === 1, 'the one table sits in a closed fold');
  assert.equal(el.all(n => n.tagName === 'DETAILS')[0].hasAttribute('open'), false);
  /* ranked by sales: Meta, Google, Email; Amazon (outside store sales) last */
  const rows = list.children;
  assert.deepEqual(rows.map(li => text(li.children[0]).replace('Not in store sales', '')), ['Meta', 'Google', 'Email and SMS', 'Custom ad spend', 'Amazon ads']);
  const meta = t.rows.find(r => r.id === 'meta');
  const w = wholeColumn(t.rows.filter(r => !r.remainder && (+r.sales > 0 || +r.spend > 0)).map(r => r.sales));
  assert.equal(text(rows[0].children[2]), columnText(meta.sales, 'money', { whole: w }) + Math.round(meta.salesShare * 100) + '%');
  assert.match(text(rows[0].children[3]), re('ROAS ' + numText(meta.roas, 'ratio')));
  /* the split's parts add up to the store (the remainder included, Amazon left out) */
  const m = B7.salesSplitModel(t);
  assert.equal(m.parts.reduce((a, p) => a + p.value, 0), t.total.sales);
  assert.ok(!m.parts.some(p => p.label === 'Amazon ads'));
});

await ok('Ad spend: ranked bars with share and ROAS, the total and Store MER equal the tiles', () => {
  setLook(true);
  const t = T();
  const el = B7.spendRank7({ t, total: 6000, fails: [], mer: 20000 / 6000 });
  const rows = byCls(el, 'h7-rank')[0].children;
  assert.deepEqual(rows.map(li => text(li.children[0])), ['Meta', 'Google', 'Amazon', 'Other ad costs']);
  assert.equal(text(rows[0].children[2]), columnText(4000, 'money', { whole: true }) + '67%');
  assert.equal(text(rows[0].children[3]), 'ROAS ' + numText(9000 / 4000, 'ratio'));
  assert.equal(text(rows[3].children[3]), 'ROAS No sales');
  assert.match(text(byCls(el, 'h7-foot')[0]), re('Total' + numText(6000, 'money') + 'Store MER' + numText(20000 / 6000, 'ratio')));
  assert.equal(tables(el).length, 0);
  const inc = B7.spendRank7({ t, total: 6000, fails: ['TikTok'], mer: 3 });
  assert.match(text(byCls(inc, 'h7-foot')[0]), /Incomplete/);
  assert.doesNotMatch(text(byCls(inc, 'h7-foot')[0]), /Store MER/, 'no MER on an incomplete spend');
});

await ok('Month pace: a progress-to-plan chart; the words are paceRow / paceWord; month to date adds up', () => {
  setLook(true);
  const day = '2026-11-20';
  const series = Array.from({ length: 20 }, (_, i) => ({ date: '2026-11-' + String(i + 1).padStart(2, '0'), value: 1000 }));
  const rows = [{ label: 'Store sales', kind: 'sales', value: 20000, plan: 45000 }, { label: 'Ad spend', kind: 'spend', value: 7000, plan: 9000 }];
  const el = B7.paceChart7({ rows, day, series });
  const p = paceRow(rows[0]);
  assert.equal(text(byCls(el, 'h7-ph')[0]), 'Store sales' + p.text + ' · ' + paceWord(p, 'sales'));
  assert.ok(el.all(n => n.tagName === 'SVG').length >= 1, 'a chart');
  const mk = B7.paceMarkup({ series, plan: 45000, day });
  assert.equal(mk.cum[mk.cum.length - 1], 20000, 'month to date equals the store sales number');
  assert.match(mk.svg, /class="p-act"/); assert.match(mk.svg, /class="p-pace"/); assert.match(mk.svg, /class="p-goal"/);
  assert.match(mk.svg, /Plan \$45K/);
  /* ad spend keeps its bar to plan with the day tick, the old words */
  assert.match(text(el), re(paceRow(rows[1]).text));
  assert.equal(tables(el).length, 0);
  /* no plan: no line chart, the old bars say "No plan set" */
  const np = B7.paceChart7({ rows: [{ label: 'Store sales', kind: 'sales', value: 20000, plan: null }], day, series });
  assert.equal(byCls(np, 'h7-pace').length, 0);
  assert.match(text(np), /No plan set/);
});

await ok('Top ads: ranked bars of credited sales with spend and ROAS beside, "under goal" in words', () => {
  setLook(true);
  const ads = [{ id: 'a', name: 'Ad A', spend: 500, revenue: 2000, roas: 4, purchases: 20 }, { id: 'b', name: 'Ad B', spend: 400, revenue: 600, roas: 1.5, purchases: 6 }];
  const el = B7.adsRank7({ ads, goal: 2 });
  assert.equal(el.children.length, 2);
  assert.equal(text(el.children[0].children[2]), numText(2000, 'money'));
  assert.match(text(el.children[1].children[3]), /ROAS 1\.50x under goal/);
  assert.equal(tables(el).length, 0);
});

await ok('index.js: each table-led block has a v7 branch, a table only inside a fold; the old look keeps its tables', () => {
  const s = src('pages/home/index.js');
  assert.match(s, /isV7\(\) \? salesSplit7\(/, 'Sales by channel');
  assert.match(s, /: salesByChannel\(\{ t, model: model\.id/, 'old Sales by channel table kept');
  assert.match(s, /v7 \? paceChart7\(/, 'Month pace'); assert.match(s, /: monthPaceRows\(\{ rows, day: today/, 'old pace bars kept');
  assert.match(s, /if \(isV7\(\)\) \{[\s\S]{0,1400}spendRank7\(/, 'Ad spend');
  assert.match(s, /const bl = barList\(\{ rows, format: 'money', share: true/, 'old spend list kept');
  assert.match(s, /if \(isV7\(\)\) return h\('div', null, adsRank7\([^\n]*fold\('Show the table'/, 'Top ads, table folded');
  assert.match(s, /return h\('div', null, h\('div', \{ class: 'hm-scroll' \}, tbl\), note\);/, 'old Top ads table kept');
  assert.match(s, /isV7\(\) \? v7list\(\) : h\('div', \{ class: 'hm-scroll' \}, tbl\)/, 'Changes list, old table kept');
  /* the v7 module reads nothing: its numbers come in from metrics.js and monthpace.js */
  assert.doesNotMatch(src('pages/home/blocks7.js'), /\/api\/|\bload\(/);
});

await ok('the new blocks drag, resize and keep their place: grip on every block, pins on numbers, a saved layout restores them, charts redraw', async () => {
  setLook(true);
  const { tileGrid } = await import('../kit/tiles.js');
  const { layoutKey } = await import('../kit/layout.js');
  const { settingNow } = await import('../data.js');
  const t = T(), day = '2026-11-20';
  const series = Array.from({ length: 20 }, (_, i) => ({ date: '2026-11-' + String(i + 1).padStart(2, '0'), value: 1000 }));
  const draws = {};
  const VIEWS = {
    blk_spendsrc: () => B7.spendRank7({ t, total: 6000, mer: 3 }),
    blk_pace: () => B7.paceChart7({ rows: [{ label: 'Store sales', kind: 'sales', value: 20000, plan: 45000 }], day, series }),
    blk_sources: () => B7.salesSplit7({ t }),
    blk_ads: () => B7.adsRank7({ ads: [{ id: 'a', name: 'Ad A', spend: 500, revenue: 2000, roas: 4 }] }),
  };
  const catalog = [{ key: 'store_sales', label: 'Store sales' }, ...Object.keys(VIEWS).map(key => ({ key, label: key, group: 'Blocks' }))];
  const defaults = { items: [{ key: 'store_sales', size: 's' }, { key: 'blk_spendsrc', size: 'l' }, { key: 'blk_pace', size: 'l' }, { key: 'blk_sources', size: 'wide' }, { key: 'blk_ads', size: 'l' }] };
  const pinned = new Set();
  const pins = { can: k => !/^blk_/.test(k.key), isOn: k => pinned.has(k.key), toggle: k => { pinned.has(k.key) ? pinned.delete(k.key) : pinned.add(k.key); return pinned.has(k.key); } };
  const opts = { id: 'home7test', brandId: 'b1', catalog, defaults, pins,
    isFull: x => ['blk_pace', 'blk_spendsrc'].includes(x.key),
    render: (x, { size }) => { draws[x.key] = (draws[x.key] || 0) + 1; return VIEWS[x.key] ? VIEWS[x.key]() : h0(size); } };
  const h0 = () => document.createElement('div');
  const g = tileGrid(opts);
  const tiles = () => byCls(g.el, 'tile').filter(n => !n.className.includes('t-ph'));
  const keyOf = n => g.layout().items.find(x => x.id === n.dataset.id).key;
  /* every block has the hover drag grip; numbers have the pin, blocks do not (pins are numbers, #464) */
  for (const n of tiles()) {
    assert.equal(byCls(n, 't-grip').length, 1, keyOf(n) + ' drags');
    assert.equal(byCls(n, 't-pin').length, /^blk_/.test(keyOf(n)) ? 0 : 1, keyOf(n) + ' pin');
  }
  const pin = byCls(tiles()[0], 't-pin')[0];
  pin.listeners.click[0]({ stopPropagation() {} });
  assert.ok(pinned.has('store_sales'), 'the pin works');
  /* move the Sales by channel block up one (the grip's keyboard path is the same commit as a drop) */
  const before = { ...draws };
  const src = tiles().find(n => keyOf(n) === 'blk_sources');
  byCls(src, 't-grip')[0].listeners.keydown[0]({ key: 'ArrowUp', preventDefault() {} });
  const order = g.layout().items.map(x => x.key);
  assert.deepEqual(order, ['store_sales', 'blk_spendsrc', 'blk_sources', 'blk_pace', 'blk_ads']);
  assert.ok(settingNow(layoutKey('home7test', 'b1'), null), 'the move saved the layout');
  for (const k of Object.keys(VIEWS)) assert.ok(draws[k] > before[k], k + ' redrew after the drop');
  /* resize Top ads to wide: it redraws as a chart at the new size */
  const ads = tiles().find(n => keyOf(n) === 'blk_ads');
  byCls(ads, 't-grip')[0].listeners.keydown[0]({ key: '+', preventDefault() {} });
  assert.equal(g.layout().items.find(x => x.key === 'blk_ads').size, 'wide');
  assert.equal(byCls(tiles().find(n => keyOf(n) === 'blk_ads'), 'h7-ads').length, 1, 'Top ads still a ranked chart');
  assert.equal(byCls(tiles().find(n => keyOf(n) === 'blk_pace'), 'h7-pace').length, 1, 'Month pace still a chart');
  assert.equal(byCls(tiles().find(n => keyOf(n) === 'blk_sources'), 'bk-stack').length, 1, 'Sales by channel still a chart');
  /* a new grid (a reload) restores the saved order and size */
  const g2 = tileGrid(opts);
  assert.deepEqual(g2.layout().items.map(x => x.key + ':' + x.size), ['store_sales:s', 'blk_spendsrc:l', 'blk_sources:wide', 'blk_pace:l', 'blk_ads:wide']);
});

await ok('the old look: the Sales by channel table draws open, as before', () => {
  setLook(false);
  const el = salesByChannel({ t: T(), model: 'tw_pixel' });
  assert.equal(tables(el).length, 1);
  assert.ok(!inFold(el, tables(el)[0]));
});

done('home-v7');
