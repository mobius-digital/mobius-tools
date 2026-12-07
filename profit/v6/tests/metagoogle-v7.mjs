// node tests/metagoogle-v7.mjs (from profit/v6). Ads > Meta and Ads > Google, the top of the page in the new look
// (pages/ads/top-v7.js): the headline tiles print the same numbers as the old look's tiles (the same items go in), the
// spend and sales chart sits before the campaign table, the creative read asks for a cover for every ad on every
// range (the worker fills only 10 new covers per call, metrics.js adCreatives), empty values read as emptyWord, and
// the old look is unchanged. The fill pass runs after the page paints and lands in place.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL, NOW } from './_fixtures.mjs';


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
  after(...k) { const p = this.parent; if (!p) return; const i = p.children.indexOf(this); k.forEach(c => { if (c && c.nodeType === 1) c.parent = p; }); p.children.splice(i + 1, 0, ...k); }
  before(...k) { const p = this.parent; if (!p) return; const i = p.children.indexOf(this); p.children.splice(i, 0, ...k); }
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
  querySelectorAll(sel) { const m = /^\.([\w-]+)\[data-([\w-]+)="([^"]*)"\]$/.exec(sel); if (m) return this.byClass(m[1]).filter(n => String(n.dataset[m[2]]) === m[3]); return sel.startsWith('.') ? this.byClass(sel.slice(1)) : []; }
  closest() { return null; }
}
globalThis.document = { createElement: t => new El(t), createElementNS: (ns, t) => new El(t), createTextNode: t => ({ nodeType: 3, text: String(t) }), getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], body: new El('body'), head: new El('head'), documentElement: new El('html'), addEventListener() {}, removeEventListener() {}, contains: () => true, activeElement: null };
globalThis.requestAnimationFrame = f => setTimeout(f, 0);
globalThis.innerWidth = 1440; globalThis.innerHeight = 900; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};
/* the look: ?v7=1 in the address turns the new look on (look.js lookFrom), no address flag is the old look */
const setLook = v7 => { globalThis.location = { search: v7 ? '?v7=1' : '?v7=0', hash: '#/brand/' + NL + '/ads/meta', href: 'http://x/' }; };
setLook(false);

await useFixtures();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const { session } = await import('../session.js');
const { windowFor, adRowsWindow } = await import('../window.js');
const { isV7 } = await import('../look.js');
const { setReader } = await import('../data.js');
const { loadMeta, renderMeta } = await import('../pages/ads/meta-view.js');
const { loadGoogle, renderGoogle } = await import('../pages/ads/google-view.js');
const { tilesV7, spendSalesV7 } = await import('../pages/ads/top-v7.js');
const { adCreatives, CREATIVE_FILL } = await import('../metrics.js');
const nl = () => session().brands.find(b => b.id === NL);
const WEEK = () => windowFor(nl(), { preset: 'custom', from: '2026-11-21', to: '2026-11-27' }, NOW);
const text = n => (n ? n.textContent : '');
const byCls = (el, c) => el.all(n => n.className.split(' ').includes(c));
const tick = () => new Promise(r => setTimeout(r, 5));
const ctxFor = win => ({ brand: nl(), win, compare: 'previous', attribution: 'lastPlatformClick', session: session(), setHead() {} });

async function draw(v7, which = 'meta') {
  setLook(v7);
  const win = WEEK(), ctx = ctxFor(win);
  const d = which === 'meta' ? await loadMeta(ctx) : await loadGoogle(ctx);
  const el = new El('div');
  (which === 'meta' ? renderMeta : renderGoogle)(el, ctx, d);
  await tick();
  return { el, d, win };
}
const tileNums = el => byCls(el, 'ht').map(t => ({ key: t.dataset.key, v: text(byCls(t, 'ht-v')[0]) }));

/* ---------- the page tops ---------- */
for (const which of ['meta', 'google']) {
  await ok(which + ': the new look tiles print the same numbers as the old look, one even grid, no sparklines', async () => {
    const old = tileNums((await draw(false, which)).el);
    const { el } = await draw(true, which);
    const grid = byCls(el, 'ads7-tiles')[0];
    assert.ok(grid, 'the v7 tile grid');
    const now = tileNums(grid);
    assert.deepEqual(now.map(t => t.key), [which + '_spend', which + '_sales', which + '_roas', which + '_orders', which + '_cpa']);
    assert.deepEqual(now, old.slice(0, 5));
    assert.ok(now.slice(0, 3).every(t => /\d/.test(t.v)), 'spend, sales and ROAS print numbers: ' + JSON.stringify(now));
    assert.equal(byCls(grid, 'ht-c').length, 0, 'no sparkline in a v7 tile');
    assert.equal(byCls(el, 'ads-tiles').length, 0, 'the old tile row is not drawn');
    assert.match(text(byCls(el, 'ads7-scope')[0]), which === 'meta' ? /^Spend: Meta\. Sales and ROAS: / : /^Spend: Google Ads\. Sales and ROAS: /);
  });
  await ok(which + ': the chart comes before the table, drawn by top-v7 against the previous period', async () => {
    const { el } = await draw(true, which);
    const marks = el.all(n => /\b(ads7-top|ads7-chart|tbl|kt|g-typeblock|g-tabs)\b/.test(n.className)).map(n => n.className);
    const iTop = marks.findIndex(c => /ads7-top/.test(c)), iChart = marks.findIndex(c => /ads7-chart/.test(c));
    assert.ok(iTop >= 0 && iChart > iTop, 'tiles then chart: ' + marks.join(' | '));
    const iTable = marks.findIndex((c, i) => i > iChart && !/ads7-/.test(c));
    assert.ok(iTable === -1 || iTable > iChart, 'no table before the chart');
    const lg = text(byCls(el, 'ads7-lg')[0]);
    assert.match(lg, /^Spend/); assert.match(lg, /Sales/);
  });
}
await ok('the old look: the old tile row and the old chart, nothing from top-v7', async () => {
  for (const which of ['meta', 'google']) {
    const { el } = await draw(false, which);
    assert.equal(byCls(el, 'ads7-tiles').length, 0); assert.equal(byCls(el, 'ads7-chart').length, 0);
    assert.equal(byCls(el, 'ads-tiles').length, 1, which + ' old tile row');
  }
  assert.equal(isV7(), false);
  for (const f of ['pages/ads/meta-view.js', 'pages/ads/google-view.js']) {
    const s = src(f);
    assert.match(s, /: tileRow\(\{ name: /, f + ' keeps the old tile row');
    assert.match(s, /: fitChart\(width => dailyChart\(/, f + ' keeps the old chart');
  }
});

/* ---------- tiles and chart on their own ---------- */
await ok('tiles: the compare value under the number, the goal in the foot, emptyWord for a missing value', () => {
  setLook(true);
  const cw = { dates: 'Nov 14 to 20' };
  const items = [
    { key: 'meta_spend', label: 'Ad spend', value: 1000, format: 'money', compare: { value: 800, deltaPct: 0.25, window: cw } },
    { key: 'meta_sales', label: 'Sales', value: null, format: 'money', compare: null },
    { key: 'meta_roas', label: 'ROAS', value: null, format: 'ratio', goal: 2.5, goalText: 'Goal 2.50x' },
    { key: 'meta_orders', label: 'Orders', value: null, format: 'count' },
    { key: 'meta_cpa', label: 'CPA', value: 40, format: 'money_precise', goal: 30, goalText: 'Goal $30', compare: { value: 35, deltaPct: 0.14, window: cw } },
  ];
  const el = tilesV7({ items, cur: 'USD', cmpWord: 'vs previous period' });
  const t = byCls(el, 'ht');
  assert.match(text(byCls(t[0], 'ht-cmp')[0]), /^Nov 14 to 20 \$800/);
  assert.match(text(t[1]), /No sales/);
  assert.match(text(t[2]), /No sales/);
  assert.match(text(t[3]), /No sales/);
  assert.match(text(byCls(t[4], 'ht-f')[0]), /Goal \$30/);
  assert.match(text(t[4]), /over goal/);
  const empty = tilesV7({ items: items.map(x => ({ ...x, value: null, compare: null })), cur: 'USD' });
  assert.match(text(byCls(empty, 'ht')[0]), /No spend/);
  assert.match(text(byCls(empty, 'ht')[4]), /No spend/);
});
await ok('chart: spend columns, sales line, previous period dashed, sales at goal ROAS dashed', async () => {
  setLook(true);
  const rows = [
    { date: '2026-11-21', spend: 100, salesSpend: 100, sales: 300, roas: 3, compareSales: 250, full: true, days: 1 },
    { date: '2026-11-22', spend: 120, salesSpend: 120, sales: null, roas: null, compareSales: null, full: true, days: 1 },
    { date: '2026-11-23', spend: null, salesSpend: null, sales: null, roas: null, compareSales: 200, full: true, days: 1 },
  ];
  const el = spendSalesV7({ rows, grain: 'day', goal: 2.5, cur: 'USD', cmpName: 'Nov 14 to 20' });
  await tick();
  assert.match(text(byCls(el, 'ads7-lg')[0]), /Spend.*Sales.*Sales, Nov 14 to 20.*Sales at goal 2\.50x/);
  const s = byCls(el, 'v7c')[0].children.map(c => c._html || '').join('');
  assert.equal((s.match(/class="v7c-spend"/g) || []).length, 2, 'no column for a day with no spend');
  assert.match(s, /class="v7c-cl"/); assert.match(s, /class="v7c-pl"/); assert.match(s, /class="v7c-gp" d="M[\d.]+,[\d.]+L/);
  const none = spendSalesV7({ rows, grain: 'day', goal: null, cur: 'USD' });
  assert.doesNotMatch(text(byCls(none, 'ads7-lg')[0]), /goal/);
});

/* ---------- the creatives: every ad asked for on every range ---------- */
await ok('creatives: ids the first answer left without a cover are asked again, 10 to a call, so every range fills', async () => {
  /* a worker like account-health adThumbnails: stored covers for any id, at most 10 new ones per call */
  const stored = new Set(), asked = [];
  setReader(async p => {
    const ids = decodeURIComponent(p.split('ads=')[1].split('&')[0]).split(',');
    asked.push(ids.length);
    const assets = {}; let fresh = 0;
    for (const id of ids) { if (!stored.has(id) && fresh < CREATIVE_FILL) { stored.add(id); fresh++; } if (stored.has(id)) assets[id] = { thumb: 'https://x/' + id + '.webp' }; }
    return { assets };
  });
  const ids = Array.from({ length: 120 }, (_, i) => String(9000 + i));
  const m = await adCreatives(ids);
  assert.equal(CREATIVE_FILL, 10);
  assert.equal([...m.values()].filter(v => v.thumb).length, 120, 'every ad has its cover (' + asked.join(',') + ')');
  assert.deepEqual(asked.slice(0, 3), [40, 40, 40]);
  assert.ok(asked.slice(3).every(n => n <= 10), 'the second pass asks 10 at a time');
  await useFixtures();
});
await ok('creatives: the Meta read asks for covers for its own range on yesterday, 30 days, a custom range and month to date', () => {
  const s = src('pages/ads/meta-view.js');
  assert.match(s, /const rows = rowsTree \|\| tree;\r?\n\s+const adIds = flattenAds\(rows\.campaigns \|\| \[\]\)/);
  assert.match(s, /adCreatives\(adIds, \{ fill: false \}\)/);
  assert.match(s, /fillCovers\(el, baseRows, d\);/);
  for (const preset of ['yesterday', '30d', 'mtd']) { const w = windowFor(nl(), { preset }, NOW); assert.equal(adRowsWindow(w), w, preset + ' reads its own rows'); }
  const c = windowFor(nl(), { preset: 'custom', from: '2026-10-01', to: '2026-10-15' }, NOW);
  assert.equal(adRowsWindow(c), c);
});

/* ---------- the cover fill runs after the page paints ---------- */
const D = await import('../data.js');
const MV = await import('../pages/ads/meta-view.js');
/* a live-like reader: fixtures for every read, the creative read answers nothing on the first pass and holds the
   fill calls until released (Lucky: one 10 id fill call takes about 11s) */
function liveReader() {
  const st = { hold: false, fillCalls: 0, done: 0, release: null };
  const gate = new Promise(r => { st.release = r; });
  D.setReader(async (p, { worker }) => {
    if (p.startsWith('/api/ad-creatives')) {
      if (!st.hold) return { assets: {} };
      st.fillCalls++;
      await gate;
      const ids = decodeURIComponent(p.split('ads=')[1].split('&')[0]).split(',');
      st.done++;
      return { assets: Object.fromEntries(ids.map(id => [id, { thumb: 'https://x/' + id + '.webp' }])) };
    }
    const f = D.fixtureFor(p, worker);
    if (!f) throw Object.assign(new Error('No sample fixture for ' + worker + ' ' + p), { status: 0 });
    return D.shapeSample(await D.fixture(f.name), f);
  });
  return st;
}
await ok('creatives: the tiles and the table paint before the cover fill answers, the fill then lands in place', async () => {
  setLook(true);
  const st = liveReader();
  const win = WEEK(), ctx = ctxFor(win);
  const d = await MV.loadMeta(ctx);
  assert.ok(d.adIds.length > 0, 'ad ids read');
  assert.ok(d.adIds.every(id => !(d.creatives.get(String(id)) || {}).thumb), 'the first pass brought no cover');
  st.hold = true;
  const el = new El('div');
  MV.renderMeta(el, ctx, d);
  assert.equal(byCls(el, 'ads7-tiles').length, 1, 'tiles painted');
  assert.equal(byCls(el, 'ads7-chart').length, 1, 'chart painted');
  await tick();
  assert.ok(st.fillCalls > 0 && st.fillCalls <= 4, 'the fill is running, 4 calls at a time: ' + st.fillCalls);
  assert.equal(st.done, 0, 'nothing answered yet, the page is already on screen');
  st.release();
  for (let i = 0; i < 20 && d.adIds.some(id => !(d.creatives.get(String(id)) || {}).thumb); i++) await tick();
  assert.ok(d.adIds.every(id => (d.creatives.get(String(id)) || {}).thumb), 'every ad has its cover after the fill');
  await useFixtures();
});
await ok('creatives: a route change or brand switch (cleanupMeta) abandons the fill before its next calls', async () => {
  setLook(true);
  const st = liveReader();
  const ctx = ctxFor(WEEK());
  const d = await MV.loadMeta(ctx);
  /* more ids than one group of 4 calls, none covered */
  d.adIds = Array.from({ length: 90 }, (_, i) => String(7000 + i));
  st.hold = true;
  const el = new El('div');
  MV.renderMeta(el, ctx, d);
  await tick();
  const first = st.fillCalls;
  assert.equal(first, 4);
  MV.cleanupMeta();
  st.release();
  for (let i = 0; i < 10; i++) await tick();
  assert.equal(st.fillCalls, 4, 'no call after the page left');
  assert.equal(d.adIds.filter(id => (d.creatives.get(id) || {}).thumb).length, 40, 'only the 4 calls already out landed');
  await useFixtures();
});
await ok('creatives: a cover that lands swaps into its thumbnail in place', async () => {
  setLook(true);
  const st = liveReader();
  const btn = new El('button'); btn.className = 'tthumb'; btn.dataset.adid = 'a1'; btn.append(new El('svg'));
  const el = new El('div'); el.append(btn);
  const rows = [{ id: 'c', level: 'campaign', children: [{ id: 's', level: 'adset', children: [{ id: 'a1', level: 'ad', name: 'A' }] }] }];
  st.hold = true; st.release();
  await MV.fillCovers(el, rows, { adIds: ['a1'], creatives: new Map() });
  assert.equal(rows[0].children[0].children[0].thumb, 'https://x/a1.webp', 'the row keeps it for a later redraw');
  assert.equal(btn.children[0].tagName, 'IMG');
  assert.equal(btn.children[0].attrs.src, 'https://x/a1.webp');
  await useFixtures();
});

done('metagoogle-v7.mjs');
