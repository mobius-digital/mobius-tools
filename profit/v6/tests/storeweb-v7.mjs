// node tests/storeweb-v7.mjs (from profit/v6). Store > Website and Store > Products in the new look (pages/store/
// website7.js, products7.js, model.js websiteSentence / productsSentence / pageUrl): the sentence at the top of each
// page, the funnel's "Last period" bar named in the legend and in the shared tooltip, no view or column pickers, the
// landing page pop-up opening the page itself (stores refuse framing: a link, never an iframe), and the old look unchanged.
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
  async fire(t, e = {}) { for (const f of (this.listeners[t] || []).slice()) await f({ stopPropagation() {}, preventDefault() {}, target: this, currentTarget: this, ...e }); }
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
globalThis.window = { addEventListener() {}, removeEventListener() {} };
globalThis.requestAnimationFrame = f => setTimeout(f, 0);
globalThis.innerWidth = 1440; globalThis.innerHeight = 900; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};
/* the look: ?v7=1 in the address turns the new look on (look.js lookFrom), no address flag is the old look */
const setLook = v7 => { globalThis.location = { search: v7 ? '?v7=1' : '', hash: '#/brand/' + NL + '/store/website', href: 'http://x/' }; };

await useFixtures();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const { session } = await import('../session.js');
const { windowFor } = await import('../window.js');
const { isV7 } = await import('../look.js');
const MD = await import('../pages/store/model.js');
const { salesRead } = await import('../pages/store/reads.js');
const website = (await import('../pages/store/website.js')).default;
const products = (await import('../pages/store/products.js')).default;
const W7 = await import('../pages/store/website7.js');
const { tipState, hideTip } = await import('../kit/hovertip.js');
const { numText } = await import('../kit.js');
const nl = () => session().brands.find(b => b.id === NL);
const WEEK = () => windowFor(nl(), { preset: 'custom', from: '2026-11-21', to: '2026-11-27' }, NOW);
const text = n => (n ? n.textContent : '');
const byCls = (el, c) => el.all(n => n.className.split(' ').includes(c));
const tick = () => new Promise(r => setTimeout(r, 5));

/* ---------- the sentences ---------- */
const step = (id, label, value, rate, extra = {}) => ({ id, label, value, rate, ...extra });
const F = (steps, devices = []) => ({ state: 'ok', steps, devices, hasPrev: true });
await ok('website sentence: visits that leave before a cart, mobile against desktop, from the printed numbers only', () => {
  const steps = [step('sessions', 'Sessions', 1000, 1), step('carts', 'Add to cart', 380, 0.38), step('orders', 'Orders', 20, 0.02)];
  assert.equal(MD.websiteSentence(F(steps, [{ id: 'mobile', conversion: 0.01 }, { id: 'desktop', conversion: 0.02 }])), '62% of visits leave before adding to cart; mobile converts at half the rate of desktop.');
  assert.equal(MD.websiteSentence(F(steps, [{ id: 'mobile', conversion: 0.03 }, { id: 'desktop', conversion: 0.01 }])), '62% of visits leave before adding to cart; desktop converts at a third of the rate of mobile.');
  assert.equal(MD.websiteSentence(F(steps, [{ id: 'mobile', conversion: 0.0205 }, { id: 'desktop', conversion: 0.02 }])), '62% of visits leave before adding to cart; mobile and desktop convert at about the same rate.');
  assert.equal(MD.websiteSentence(F(steps)), '62% of visits leave before adding to cart; 2% end in an order.', 'no devices (the pixel): the order share instead');
  assert.equal(MD.websiteSentence(F([step('sessions', 'Sessions', 1000, 1), step('orders', 'Orders', 30, 0.03)])), '3% of visits end in an order.', 'no cart step');
  assert.equal(MD.websiteSentence({ state: 'error', steps: [] }), null, 'nothing read, nothing said');
  assert.equal(MD.rateWords(0.62), 'two thirds of the rate of');
  assert.equal(MD.rateWords(0.8), '80% of the rate of');
});
await ok('products sentence: the top product share and what is low, nothing guessed', () => {
  const P = { rows: [{}], top: { title: 'Carver 02', share: 0.34 } };
  assert.equal(MD.productsSentence(P, { state: 'ok', lowOrOut: 3, spendOnLow: 1200 }), 'Carver 02 makes 34% of sales; 3 products are low or out of stock, with $1,200 of Meta spend on them in the last 30 days.');
  assert.equal(MD.productsSentence(P, { state: 'ok', lowOrOut: 0 }), 'Carver 02 makes 34% of sales; nothing is low on stock.');
  assert.equal(MD.productsSentence(P, null), 'Carver 02 makes 34% of sales.', 'no stock feed: no stock words');
  assert.equal(MD.productsSentence({ rows: [] }, null), null);
});

/* ---------- the pages ---------- */
const ctxFor = (win, compare = 'previous') => ({ brand: nl(), win, compare, attribution: 'tw_pixel', setHead() {} });
async function draw(pg, v7, compare) {
  setLook(v7);
  const ctx = ctxFor(WEEK(), compare);
  const d = await pg.load(ctx);
  const el = new El('div');
  pg.render(el, ctx, d);
  await tick();
  return { el, d, ctx };
}
const pickers = el => el.all(n => /\b(seg|segmented|tbl-chooser|tbl-views|chooser|views)\b/.test(n.className) || n.attrs['aria-label'] === 'Website view');

await ok('website, new look: the sentence first, a labeled funnel with "Last period" in the legend and tooltip, no pickers', async () => {
  const { el, d } = await draw(website, true);
  assert.equal(isV7(), true);
  const root = byCls(el, 'sw7')[0];
  assert.ok(root, 'the new page draws');
  const kids = root.children.filter(c => c.nodeType === 1);
  assert.equal(kids[0].className, 'st7-say');
  assert.equal(text(kids[0]), MD.websiteSentence(d.funnel, { pct: v => numText(v, 'pct') }));
  assert.match(text(kids[0]), /of visits leave before adding to cart/);
  const fun = byCls(root, 'st7-card').find(c => /^Conversion funnel/.test(text(c)));
  assert.ok(fun, 'the funnel card');
  assert.match(text(byCls(fun, 'sw7-lg')[0]), /This period.*Last period/, 'the legend names the gray bar');
  const rows = byCls(fun, 'sw7-row');
  assert.equal(rows.length, d.funnel.steps.length, 'one row per step');
  d.funnel.steps.forEach((s, i) => assert.match(text(rows[i]), new RegExp('^' + s.label), 'each step labeled: ' + s.label));
  assert.ok(byCls(fun, 'sw7-gh').length === rows.length, 'a last period bar under each step');
  await rows[1].fire('pointerenter', { pointerType: 'mouse' });
  const tip = text(tipState().el);
  assert.match(tip, /This period/);
  assert.match(tip, /Last period/);
  hideTip();
  assert.equal(pickers(root).length, 0, 'no view or column picker');
  assert.ok(byCls(root, 'st7-card').some(c => /^Conversion by device/.test(text(c))), 'devices as bars');
  assert.ok(byCls(root, 'st7-card').some(c => /^Top landing pages/.test(text(c))), 'landing pages as a chart before the table');
  assert.doesNotMatch(text(root), /dashed tick/, 'no unexplained line');
});

await ok('website, new look: compare off shows no last period bar and no legend', async () => {
  const { el } = await draw(website, true, 'none');
  const fun = byCls(el, 'st7-card').find(c => /^Conversion funnel/.test(text(c)));
  assert.equal(byCls(fun, 'sw7-gh').length, 0);
  assert.equal(byCls(fun, 'sw7-lg').length, 0);
});

await ok('landing preview: a row opens the page itself as a link (stores refuse framing), never an iframe', async () => {
  const { d, ctx } = await draw(website, true);
  assert.equal(MD.LANDING_PREVIEW, 'link');
  const L = d.landing, r = L.rows.find(x => !x.outside);
  assert.equal(MD.pageUrl({ site: 'https://luckygolf.com' }, { page: '/pages/cyber-week' }), 'https://luckygolf.com/pages/cyber-week');
  assert.equal(MD.pageUrl({ site: 'https://luckygolf.com/' }, { page: '/' }), 'https://luckygolf.com/');
  assert.equal(MD.pageUrl({ site: 'https://luckygolf.com' }, { page: 'shop.app/x', outside: true }), 'https://shop.app/x');
  assert.equal(MD.pageUrl({ site: null }, { page: '/x' }), null, 'no address known: no link');
  const before = document.body.children.length;
  const { url } = W7.openPageV7(ctx, d, r);
  assert.equal(url, MD.pageUrl(L, r));
  assert.ok(url, 'the sample store has an address');
  const added = document.body.children.slice(before).filter(n => n && n.nodeType === 1);
  const all = fn => added.flatMap(n => (fn(n) ? [n] : []).concat(n.all(fn)));
  const links = all(n => n.tagName === 'A' && /sw7-open/.test(n.className));
  if (url) {
    assert.equal(links.length, 1, 'one Open the page link');
    assert.equal(links[0].attrs.href, url);
    assert.equal(links[0].attrs.target, '_blank');
    assert.match(links[0].attrs.rel, /noopener/);
    assert.match(text(links[0]), /^Open the page/);
  }
  assert.equal(all(n => n.tagName === 'IFRAME').length, 0, 'no frame: the store sends X-Frame-Options DENY');
  assert.doesNotMatch(src('pages/store/website7.js'), /<iframe|'iframe'/);
});

await ok('products, new look: the sentence, top products as bars with stock chips, a compact table, no pickers', async () => {
  const { el, d } = await draw(products, true);
  const root = byCls(el, 'sw7')[0];
  assert.ok(root);
  const kids = root.children.filter(c => c.nodeType === 1);
  assert.equal(kids[0].className, 'st7-say');
  const cards = byCls(root, 'st7-card');
  assert.match(text(cards[0]), /^Top products by sales/, 'the chart before the table');
  assert.match(text(cards[1]), /^Every product/);
  assert.ok(byCls(cards[0], 'sw7-row').length >= 1);
  if (d.stock.state === 'ok') assert.ok(byCls(cards[0], 'sw7-chip').length >= 1, 'stock chips on the bars');
  assert.equal(pickers(root).length, 0, 'no view or column picker');
  assert.equal(byCls(root, 'st-bands').length, 0, 'no band strip');
});

await ok('the old look is unchanged: Website keeps its view picker, Products its bands and table', async () => {
  const w = await draw(website, false);
  assert.equal(isV7(), false);
  assert.equal(byCls(w.el, 'sw7').length + byCls(w.el, 'st7').length, 0, 'nothing from the new look');
  assert.equal(byCls(w.el, 'st-seg').length, 1, 'the Funnel / Landing pages picker');
  assert.match(text(w.el), /Conversion funnel/);
  const p = await draw(products, false);
  assert.equal(byCls(p.el, 'sw7').length, 0);
  assert.equal(byCls(p.el, 'st-bands').length, 1);
  assert.match(src('pages/store/website.js'), /if \(isV7\(\)\) \{ renderWebsiteV7\(el, ctx, d, \{ tiles: \(\) => tiles\(ctx, f\) \}\); return; \}/);
  assert.match(src('pages/store/products.js'), /if \(isV7\(\)\) \{ renderProductsV7\(/);
  assert.match(src('pages/store/website.js'), /dashed tick: previous period/, 'the old funnel label as it was');
});

await ok('no em or en dashes in the new files', () => {
  const dash = new RegExp(String.fromCharCode(0x2014) + '|' + String.fromCharCode(0x2013));
  for (const f of ['pages/store/website7.js', 'pages/store/products7.js', 'pages/store/model.js', 'tests/storeweb-v7.mjs']) assert.doesNotMatch(src(f), dash, f);
});

done('storeweb-v7.mjs');
