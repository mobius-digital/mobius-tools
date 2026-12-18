// node tests/storesales-v7.mjs (from profit/v6). Store > Sales in the new look (pages/store/sales7.js, model.js
// salesSentence): the sentence at the top (up, down, flat, evened out, missing data, no compare), every number the same
// as the old look's read, the page in order (sentence, numbers, chart, parts, walk with its cancelled orders line, days
// folded under "Show the days"), and the old look unchanged.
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
const { session } = await import('../session.js');
const { windowFor } = await import('../window.js');
const { isV7 } = await import('../look.js');
const { salesSentence, compareWords, moveOf, splitParts, FLAT, channelSays, shareWords } = await import('../pages/store/model.js');
const { salesRead } = await import('../pages/store/reads.js');
const page = (await import('../pages/store/sales.js')).default;
const nl = () => session().brands.find(b => b.id === NL);
const WEEK = () => windowFor(nl(), { preset: 'custom', from: '2026-11-21', to: '2026-11-27' }, NOW);
const text = n => (n ? n.textContent : '');
const byCls = (el, c) => el.all(n => n.className.split(' ').includes(c));
const tick = () => new Promise(r => setTimeout(r, 5));

/* a Metric as the sentence reads it */
const m = (value, deltaPct, extra = {}) => ({ value, state: 'ok', compare: deltaPct === undefined ? null : { kind: 'previous', window: { kind: 'previous', dates: 'Nov 14 to 20' }, deltaPct }, ...extra });
const W7 = { days: 7 };

/* ---------- the sentence ---------- */
await ok('the sentence: up, driven by more orders and more new customers; AOV flat', () => {
  assert.equal(salesSentence({ sales: m(12000, 0.12), orders: m(200, 0.1), aov: m(60, 0.01), nc: m(80, 0.2) }, W7),
    'Sales are up 12% on the week before, driven by more orders (+10%) and more new customers (+20%); AOV is flat.');
});
await ok('the sentence: up, driven by a higher AOV; orders down', () => {
  assert.equal(salesSentence({ sales: m(12000, 0.05), orders: m(200, -0.04), aov: m(60, 0.094), nc: m(80, -0.1) }, W7),
    'Sales are up 5% on the week before, driven by a higher AOV (+9%); orders are down 4%.');
});
await ok('the sentence: down, driven by fewer orders; new customers that rose are not credited', () => {
  assert.equal(salesSentence({ sales: m(9000, -0.18), orders: m(150, -0.2), aov: m(60, 0.025), nc: m(80, 0.3) }, { days: 30 }),
    'Sales are down 18% on the previous 30 days, driven by fewer orders (−20%); AOV is up 3%.');
});
await ok('the sentence: flat under 2% either way; orders and AOV that evened out are named', () => {
  assert.equal(FLAT, 0.02);
  assert.equal(salesSentence({ sales: m(10000, 0.015), orders: m(200, 0.01), aov: m(50, 0.005), nc: m(80, 0) }, W7), 'Sales are flat on the week before.');
  assert.equal(salesSentence({ sales: m(10000, -0.004), orders: m(220, 0.08), aov: m(45, -0.077), nc: m(80, 0) }, W7),
    'Sales are flat on the week before: more orders (+8%) and a lower AOV (−8%) evened out.');
  assert.deepEqual(moveOf(-0.0199), { dir: 'flat', pct: 2, abs: 0.0199 });
  assert.equal(moveOf(0.02).dir, 'up');
});
await ok('the sentence: missing data is left out, never guessed', () => {
  assert.equal(salesSentence({ sales: { value: null, state: 'pending' } }, W7), 'No store sales have come in for these dates yet.');
  assert.equal(salesSentence({ sales: { value: null, state: 'error' } }, W7), 'Store sales did not load for these dates.');
  assert.equal(salesSentence({ sales: { value: null, state: 'not_connected' } }, W7), null, 'not connected: the page says so itself');
  assert.equal(salesSentence(null, W7), null);
  /* no compare (No compare picked, or the compare did not come in): what sold, no change claimed */
  assert.equal(salesSentence({ sales: m(12345, undefined), orders: m(210, undefined), aov: m(58.79, undefined) }, W7), 'Store sales were $12,345 from 210 orders, an AOV of $59.');
  assert.equal(salesSentence({ sales: m(12345, null), orders: m(null, undefined), aov: m(null, undefined) }, W7), 'Store sales were $12,345.');
  /* the change came in but orders or AOV did not: only the head */
  assert.equal(salesSentence({ sales: m(12000, 0.12), orders: m(200, null), aov: m(60, 0.01) }, W7), 'Sales are up 12% on the week before.');
  assert.equal(salesSentence({ sales: m(12000, 0.12), orders: m(200, 0.1), aov: { value: 60, compare: null } }, W7), 'Sales are up 12% on the week before.');
  /* new customers missing: the driver without them */
  assert.equal(salesSentence({ sales: m(12000, 0.12), orders: m(200, 0.1), aov: m(60, 0.01), nc: m(null, null) }, W7), 'Sales are up 12% on the week before, driven by more orders (+10%); AOV is flat.');
  /* days not synced yet: said, not hidden */
  assert.match(salesSentence({ sales: m(12000, 0.12, { state: 'pending' }), orders: m(200, 0.1), aov: m(60, 0.01) }, W7), /Not every day has synced yet\.$/);
});
await ok('the sentence: with Amazon or TikTok Shop included, only the headline (orders and AOV are the online store only)', () => {
  const sales = m(12000, 0.12, { channelsIncluded: ['Amazon'] });
  assert.equal(salesSentence({ sales, orders: m(200, 0.1), aov: m(60, 0.01), nc: m(80, 0.2) }, W7), 'Sales are up 12% on the week before.');
  assert.equal(salesSentence({ sales: m(10000, 0.004, { channelsIncluded: ['TikTok Shop'] }), orders: m(220, 0.08), aov: m(45, -0.077) }, W7), 'Sales are flat on the week before.');
  assert.equal(salesSentence({ sales: m(12345, undefined, { channelsIncluded: ['Amazon'] }), orders: m(210, undefined), aov: m(58.79, undefined) }, W7), 'Store sales were $12,345.');
});
await ok('the sentence names the compare period plainly', () => {
  assert.equal(compareWords({ days: 7 }, { kind: 'previous' }), 'the week before');
  assert.equal(compareWords({ days: 1 }, { kind: 'previous' }), 'the day before');
  assert.equal(compareWords({ days: 1 }, { kind: 'previous', sameHours: true }), 'the same hours yesterday');
  assert.equal(compareWords({ days: 14 }, { kind: 'previous' }), 'the previous 14 days');
  assert.equal(compareWords({ days: 7 }, { kind: 'week' }), 'the same days a week earlier');
  assert.equal(compareWords({ days: 30 }, { kind: 'year' }), 'the same days last year');
  assert.equal(compareWords({ days: 1 }, { kind: 'year', sameHours: true }), 'the same hours last year');
  assert.equal(compareWords({ days: 7 }, null), 'the compare period');
});
await ok('split parts: shares of the parts own sum, empty parts left out', () => {
  const p = splitParts([{ id: 'new', value: 30 }, { id: 'returning', value: 70 }, { id: 'x', value: null }, { id: 'z', value: 0 }]);
  assert.deepEqual(p.map(x => [x.id, x.share]), [['new', 0.3], ['returning', 0.7]]);
  assert.deepEqual(splitParts([{ id: 'a', value: null }]), []);
});

/* ---------- the numbers ---------- */
await ok('no number changed: the new look reads every number the old look reads, to the cent', async () => {
  const win = WEEK();
  const old = await salesRead(nl(), win, { compare: 'previous' });
  const neu = await salesRead(nl(), win, { compare: 'previous', v7: true });
  for (const k of ['sales', 'orders', 'aov', 'nc', 'disc', 'refunds', 'spend', 'mer']) {
    assert.equal(neu[k].value, old[k].value, k + ' value');
    assert.deepEqual(neu[k].compare, old[k].compare, k + ' compare');
    assert.deepEqual(neu[k].series, old[k].series, k + ' series');
  }
  assert.deepEqual(neu.walk.rows, old.walk.rows, 'the walk');
  assert.equal(neu.walk.total, old.walk.total);
  const noAsOf = x => ({ ...x, asOf: null });
  assert.deepEqual(neu.days.rows, old.days.rows, 'the days');
  assert.deepEqual(neu.days.total, old.days.total, 'the days total');
  assert.deepEqual(noAsOf(neu.channels), noAsOf(old.channels), 'the channels');
  /* the only addition: the orders read's own new and returning split, adding up to the Orders tile */
  assert.ok(!old.orders.breakdown, 'the old look reads no split');
  const br = neu.orders.breakdown.rows;
  assert.deepEqual(br.map(r => r.id).slice(0, 2), ['new', 'returning']);
  assert.equal(br.reduce((t, r) => t + r.value, 0), neu.orders.value);
  /* the sentence's percent is the tile's change, rounded */
  const say = salesSentence(neu, win);
  const pct = Math.round(Math.abs(neu.sales.compare.deltaPct) * 100);
  assert.ok(say.includes(pct + '%') || /flat/.test(say), say);
});

/* ---------- the page ---------- */
const ctxFor = win => ({ brand: nl(), win, compare: 'previous', setHead() {} });
async function draw(v7) {
  setLook(v7);
  const win = WEEK();
  const ctx = ctxFor(win);
  const d = await page.load(ctx);
  const el = new El('div');
  page.render(el, ctx, d);
  await tick();
  return { el, d, win };
}

await ok('the new look: the Store question, hero with the sentence and one tile row, cards sized by their data, no Orders or AOV section', async () => {
  const { el, d, win } = await draw(true);
  assert.equal(isV7(), true);
  const root = byCls(el, 'st7')[0];
  assert.ok(root, 'the new page draws');
  assert.match(text(byCls(root, 'st7-ask')[0]), /^How much is the shop selling, and which way is it going\?$/, 'the Store question first');
  const hero = byCls(root, 'l7-hero')[0];
  assert.ok(hero, 'the hero panel comes first');
  assert.equal(text(byCls(hero, 'st7-say')[0]), salesSentence(d, win), 'the sentence from the same numbers');
  assert.match(text(byCls(hero, 'st7-say')[0]), /^Sales are (up|down|flat)/);
  assert.equal(byCls(hero, 'l7-hstat').length, 4, 'one row of four numbers under the headline');
  const cards = byCls(root, 'l7-card');
  assert.match(text(cards[0]), /^Store sales by day/);
  assert.ok(byCls(cards[0], 'l7-withtbl').length === 1, 'the chart has a table view');
  assert.equal(cards.filter(c => /^(Orders|AOV)/.test(text(c))).length, 0, 'orders and AOV are tiles, never sections');
  /* audit B-20 (2026-12-06): a range has no Sales by hour (hours are per day; it used to show the range's last day), so
     the day chart takes the full row */
  assert.ok(/st7-w12/.test(cards[0].className), 'the day chart takes the row on a range');
  assert.doesNotMatch(text(root), /Sales by hour/, 'no hours card on a 7 day range');
  assert.equal(d.hours, null, 'a range reads no hours');
  assert.match(text(root), /% of orders came from new customers\./);
  assert.match(text(root), /Gross to store sales/);
  assert.match(text(root), /3 cancelled orders \(\$289\) not counted/);
  assert.equal(byCls(root, 'l7-hero').length, 1, 'one hero panel on the page');
  assert.doesNotMatch(text(root), /with \?sample=1|not connected yet/);
});

await ok('Store sales by day on a longer over time window: a real read for those dates, the total row is not called the tiles', async () => {
  const { setTrend } = await import('../window.js');
  setTrend({ span: '90d', grain: 'auto' });
  try {
    const { el } = await draw(true);
    await tick(); await tick(); await tick();
    const card = byCls(el, 'l7-card').find(c => /^Store sales by/.test(text(c)));
    assert.match(text(card), /^Store sales by week/);
    const src = fs.readFileSync(path.join(ROOT, 'pages/store/sales7.js'), 'utf8');
    assert.match(src, /longer \? 'The total row is the total for ' \+ ctx\.win\.dates \+ ', not the tiles above\.'/);
    assert.match(src, /daysTable\(\{ \.\.\.ctx, win \}, d, g, S, longer\)/);
    assert.doesNotMatch(text(card), /Reading store sales/, 'the longer read landed');
    assert.match(text(card), /The tiles above still read the dates at the top/);
  } finally { setTrend({ span: 'match', grain: 'auto' }); }
});

await ok('the old look is unchanged: six tiles, the open day table, no new-look piece', async () => {
  const { el } = await draw(false);
  assert.equal(isV7(), false);
  assert.equal(byCls(el, 'st7').length, 0, 'nothing from the new look');
  assert.equal(byCls(el, 'st7-fold').length, 0);
  const tiles = byCls(el, 'st-tiles')[0];
  assert.equal(tiles.style['--tc'], '6');
  assert.match(text(el), /Sales by day/);
  assert.match(text(el), /3 cancelled orders \(\$289\) not counted/);
  const s = src('pages/store/sales.js');
  assert.match(s, /if \(isV7\(\)\) \{\s+renderSalesV7\(/, 'the new look is one branch at the top of render');
  assert.match(s, /return salesRead\(ctx\.brand, ctx\.win, \{ compare: ctx\.compare, v7: isV7\(\) \}\)/);
  assert.match(src('pages/store/reads.js'), /M\.orders\(brand, win, \{ \.\.\.o, breakdown: !!v7 \}\)/, 'the old look reads orders as before');
});

await ok('every store v7 rule sits under .st7 (style7.js); no dashes in the new code', () => {
  const st = src('pages/store/style7.js');
  const css = st.slice(st.indexOf('const CSS = `') + 13, st.lastIndexOf('`')).replace(/\/\*[\s\S]*?\*\//g, '');
  const sels = [];
  css.replace(/([^{}]+)\{[^{}]*\}/g, (_, sel) => { sels.push(sel.trim()); return ''; });
  const flat = sels.map(x => x.replace(/^@media[^{]*/, '').trim()).filter(Boolean);
  assert.ok(flat.length > 15);
  for (const sel of flat) for (const one of sel.split(',')) assert.match(one.trim(), /^(\.l7\.st7|\.st7|\.l7-sheet \.st7)/, one);
  const dash = new RegExp(String.fromCharCode(0x2014) + '|' + String.fromCharCode(0x2013));
  for (const f of ['pages/store/sales7.js', 'pages/store/style7.js', 'pages/store/v7parts.js', 'pages/store/model.js', 'tests/storesales-v7.mjs']) assert.doesNotMatch(src(f), dash, f);
});

await ok('Party Patch, Dec 18: the channel line names its whole and never says 100% beside "Online store only"', () => {
  const parts = splitParts([{ id: 'web', label: 'Online Store', value: 40 }, { id: 'amazon', label: 'Amazon', value: 9960 }]);
  const web = channelSays(parts, { webOnly: true });
  assert.equal(web, 'Amazon took over 99% of sales across every channel. The online store, the part store sales count, took under 1%.');
  assert.doesNotMatch(web, /100%/);
  assert.equal(channelSays(parts, { webOnly: false }), 'Amazon took over 99% of sales across every channel.');
  const mix = splitParts([{ id: 'web', label: 'Online Store', value: 620 }, { id: 'amazon', label: 'Amazon', value: 380 }]);
  assert.equal(channelSays(mix, { webOnly: true }), 'Online Store took 62% of sales across every channel.', 'the online store on top needs no second line');
  assert.equal(channelSays(splitParts([{ id: 'web', label: 'Online Store', value: 5 }])), null, 'one channel: no line');
  assert.deepEqual([shareWords(0.9996), shareWords(0.004), shareWords(0.62), shareWords(1)], ['over 99%', 'under 1%', '62%', '100%']);
});

done('storesales-v7.mjs');
