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
const setLook = v7 => { globalThis.location = { search: v7 ? '?v7=1' : '?v7=0', hash: '#/brand/' + NL + '/store/website', href: 'http://x/' }; };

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
const funnelPage = (await import('../pages/store/funnel.js')).default;
const FN = await import('../pages/store/funnel.js');
const P7 = await import('../pages/store/products7.js');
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
  /* audit B-13 (2026-12-06): the share is of product sales (Shopify order lines), and says so */
  const P = { rows: [{}], basis: 'shopify_lines', top: { title: 'Carver 02', share: 0.34 } };
  assert.equal(MD.productsSentence(P, { state: 'ok', lowOrOut: 3, spendOnLow: 1200 }), 'Carver 02 makes 34% of product sales; 3 products are low or out of stock, with $1,200 of Meta spend on them in the last 30 days.');
  assert.equal(MD.productsSentence(P, { state: 'ok', lowOrOut: 0 }), 'Carver 02 makes 34% of product sales; nothing is low on stock.');
  assert.equal(MD.productsSentence(P, null), 'Carver 02 makes 34% of product sales.', 'no stock feed: no stock words');
  assert.equal(MD.productsSentence({ ...P, basis: 'cart' }, null), 'Carver 02 makes 34% of the products read.', 'an older cart read never claims a share of sales');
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

await ok('website, new look: the Store question, the sentence, one tile row, pages ranked by conversion with the open page beside them', async () => {
  const { el, d } = await draw(website, true);
  assert.equal(isV7(), true);
  const root = byCls(el, 'st7')[0];
  assert.ok(root, 'the new page draws');
  const kids = root.children.filter(c => c.nodeType === 1);
  assert.equal(kids[0].className, 'st7-ask');
  assert.match(text(kids[0]), /^Which pages turn visits into orders\?$/);
  assert.equal(kids[1].className, 'st7-say');
  assert.equal(text(kids[1]), MD.websiteSentence(d.funnel, { pct: v => numText(v, 'pct') }));
  assert.equal(byCls(root, 'st7-tiles').length, 1, 'one row of tiles');
  assert.equal(byCls(byCls(root, 'st7-tiles')[0], 'l7-tile').length, 4);
  const cards = byCls(root, 'l7-card');
  const list = cards.find(c => /^Landing page conversion/.test(text(c)));
  assert.ok(list && /st7-w7/.test(list.className), 'the page list, 7 of 12');
  assert.equal(byCls(list, 'l7-withtbl').length, 1, 'with a table view of every page');
  const conv = byCls(list, 'l7-rank-v').map(n => parseFloat(text(n)));
  assert.deepEqual(conv, [...conv].sort((a, b) => b - a), 'ranked by conversion');
  assert.ok(cards.some(c => /st7-detail/.test(c.className)), 'the open page beside the list');
  assert.equal(cards.filter(c => /^Conversion by day/.test(text(c))).length, 0, 'conversion by day lives on Funnel');
  /* audit B-24: the sentence names mobile against desktop, so the device split is on the page, labelled GA4 */
  const dev = cards.find(c => /^Conversion by device/.test(text(c)));
  assert.ok(d.funnel.devices && d.funnel.devices.length, 'the sample week has a device split');
  assert.ok(dev, 'the device split the sentence names'); assert.match(text(dev), /Google Analytics \(GA4\)/);
  /* audit B-16: the tiles are the store read (the same as Store > Sales) */
  assert.equal(d.funnel.via, 'store', 'the sample week has store sessions, so the headline is the store read');
  assert.match(text(root), /Same as Store > Sales/);
  assert.doesNotMatch(text(root), /is on Funnel\./, 'no stray pointer line under the page');
  assert.equal(pickers(root).filter(n => n.attrs['aria-label'] === 'Website view').length, 0, 'no view picker');
  assert.deepEqual(W7.convertible([{ sessions: 5, conversion: 0.5 }, { sessions: 900, conversion: 0.02 }, { sessions: 400, conversion: 0.04 }]).map(r => r.sessions), [400, 900], 'a page needs enough visits to rank');
});

await ok('landing preview: a row opens the page (a link and the page picture), never an iframe', async () => {
  const { d, ctx } = await draw(website, true);
  const L = d.landing, r = L.rows.find(x => !x.outside);
  assert.equal(MD.pageUrl({ site: 'https://luckygolf.com' }, { page: '/pages/cyber-week' }), 'https://luckygolf.com/pages/cyber-week');
  assert.equal(MD.pageUrl({ site: 'https://luckygolf.com/' }, { page: '/' }), 'https://luckygolf.com/');
  assert.equal(MD.pageUrl({ site: 'https://luckygolf.com' }, { page: 'shop.app/x', outside: true }), 'https://shop.app/x');
  assert.equal(MD.pageUrl({ site: null }, { page: '/x' }), null, 'no address known: no link');
  const before = document.body.children.length;
  const { url } = W7.openPage7(ctx, d, r);
  assert.equal(url, MD.pageUrl(L, r));
  const added = document.body.children.slice(before).filter(n => n && n.nodeType === 1);
  const all = fn => added.flatMap(n => (fn(n) ? [n] : []).concat(n.all(fn)));
  if (url) {
    const links = all(n => n.tagName === 'A' && /st7-link/.test(n.className));
    assert.equal(links.length, 1, 'one Open the page link');
    assert.equal(links[0].attrs.href, url);
    assert.equal(links[0].attrs.target, '_blank');
    assert.match(links[0].attrs.rel, /noopener/);
  }
  assert.equal(all(n => n.tagName === 'IFRAME').length, 0, 'no frame: the store sends X-Frame-Options DENY');
  assert.doesNotMatch(src('pages/store/website7.js'), /<iframe|'iframe'/);
  assert.match(src('../worker/src/worker.js'), /\/api\/page-card/, 'the worker reads the page picture');
});

await ok('funnel page: the biggest drop in words, the kit funnel with a table view, agency view asks for a brand', async () => {
  const st = [{ id: 'sessions', label: 'Sessions', value: 1000, rate: 1 }, { id: 'carts', label: 'Add to cart', value: 380, rate: 0.38 }, { id: 'checkouts', label: 'Checkout', value: 60, rate: 0.06 }, { id: 'orders', label: 'Orders', value: 20, rate: 0.02 }];
  assert.deepEqual(FN.biggestDrop(st), { i: 2, rate: 60 / 380 });
  assert.equal(FN.funnelSentence(st), 'The biggest drop is add to cart to checkout: 84% go no further. 2.0% of sessions end in an order.');
  assert.equal(FN.funnelSentence([st[0]]), null);
  const site = { sessions: 1000, carts: 100, checkouts: 60, orders: 30 };
  const segs = { devices: [{ name: 'Mobile', sessions: 700, carts: 70, checkouts: 35, orders: 18 }, { name: 'Desktop', sessions: 300, carts: 30, checkouts: 25, orders: 12 }], pages: [] };
  const L = FN.biggestLeak(site, segs);
  assert.equal(L.seg.name, 'Mobile'); assert.equal(L.from, 'carts'); assert.equal(L.to, 'checkouts');
  assert.equal(FN.leakSentence(L), 'On mobile, 50.0% of carts reach checkout, against 83.3% on other devices. Matching that would be about 23 more checkouts.');
  assert.equal(FN.biggestLeak(site, { devices: [], pages: [] }), null, 'no segments, no leak');
  const { el, d } = await draw(funnelPage, true);
  const root = byCls(el, 'st7')[0];
  assert.ok(root);
  if (d.funnel.state === 'ok') {
    assert.match(text(root), /^Where do visitors drop before they buy\?Drop-off by step/);
    const cards = byCls(root, 'l7-card');
    assert.match(text(cards[0]), /^Drop-off by step/);
    assert.ok(/st7-w8/.test(cards[0].className), 'the funnel opens the page, wide');
    assert.equal(byCls(root, 'st7-nf').length, 1, 'a narrowing funnel');
    assert.equal(byCls(cards[0], 'st7-nf-drop big').length + byCls(cards[0], 'big').length >= 1, true, 'the biggest drop marked');
    assert.match(text(cards[1]), /^Biggest leak.*About \d[\d,]* orders/, 'the biggest leak in its own card beside it, not nested');
    assert.ok(/st7-fix/.test(cards[1].className), 'the ember card');
    assert.ok(cards.some(c => /^Funnel by device/.test(text(c))), 'steps by device');
    assert.ok(cards.some(c => /^Funnel by landing page/.test(text(c))), 'steps by landing page');
    assert.ok(cards.some(c => /^Conversion by source/.test(text(c))), 'conversion by source');
    assert.ok(cards.some(c => /^Conversion by day/.test(text(c))), 'conversion by day');
    assert.ok(cards.length >= 5, 'a page with depth, not one card');
  }
  const ag = new El('div');
  funnelPage.render(ag, { brand: null, win: WEEK(), compare: 'none', setHead() {} }, { agency: true });
  assert.match(text(ag), /Pick a brand/);
});

await ok('products, new look: the Store question, what moved (more, less, running out) then every product in one wide table, no tile row', async () => {
  const { el, d } = await draw(products, true);
  const root = byCls(el, 'st7')[0];
  assert.ok(root);
  assert.match(text(byCls(root, 'st7-ask')[0]), /^What sells, what is rising, and what is running out\?$/);
  assert.equal(byCls(root, 'st7-tiles').length, 0, 'no tile row: the page opens on what moved');
  const cards = byCls(root, 'l7-card');
  assert.match(text(cards[0]), /^Top movers.*Selling more.*Selling less/, 'more and less in one card');
  /* audit B-22: Data only (the default) shows no Turn off button on any row */
  assert.equal(d.stock.state, 'ok', 'the sample brand has a stock feed');
  assert.match(text(cards[1]), /^Low stock/); assert.doesNotMatch(text(cards[1]), /Turn off its ads/, 'Data only: no buttons');
  const all = cards.find(c => /^Every product/.test(text(c)));
  assert.ok(all && byCls(all, 'l7-t').length + all.all(n => n.tagName === 'TABLE').length >= 1, 'every product in a table');
  assert.equal(pickers(root).filter(n => /tbl-chooser|tbl-views/.test(n.className)).length, 0, 'no column picker');
  assert.equal(byCls(root, 'st-bands').length, 0, 'no band strip');
  const M = P7.productMoves([{ id: 'a', title: 'A', sales: 120 }, { id: 'b', title: 'B', sales: 50 }, { id: 'c', title: 'C', sales: 30 }], [{ id: 'a', sales: 100 }, { id: 'b', sales: 100 }, { id: 'd', title: 'D', sales: 40 }]);
  assert.deepEqual(M.rows.map(r => [r.id, r.change == null ? null : Math.round(r.change * 100), r.moved]), [['a', 20, null], ['b', -50, null], ['c', null, 'new']]);
  assert.deepEqual(M.gone.map(r => r.id), ['d'], 'out of the top, not a 100% drop');
});

/* audit B-22 (review): the turn-off button is drawn for an OUT of stock row with spend in Suggestions mode, never for a
   low row (it only warns: "1 day left" is a pace estimate), and never in Data only */
await ok('Low stock: Turn off its ads on out of stock rows in Suggestions mode only; low rows warn; Data only has none', async () => {
  const { setMode } = await import('../modes.js');
  const ctx = ctxFor(WEEK(), 'none');
  const stockOf = (status, daysLeft) => ({ status, onHand: status === 'out' ? 0 : 3, daysLeft });
  const rows = [
    { id: 'carver', title: 'Carver 02', sales: 9000, orders: 60, stock: stockOf('low', 1), status: 'low', daysLeft: 1, adSpend30: 23500, adIds: ['111'] },
    { id: 'gone', title: 'Sold Out Hat', sales: 400, orders: 10, stock: stockOf('out', 0), status: 'out', daysLeft: 0, adSpend30: 900, adIds: ['222'] },
    { id: 'idle', title: 'Quiet Out', sales: 0, orders: 0, stock: stockOf('out', 0), status: 'out', daysLeft: 0, adSpend30: 0, adIds: [] },
  ];
  const d = { products: { basis: 'shopify_lines', rows, total: 9400, note: 'From Shopify order lines', state: 'ok' }, stock: { state: 'ok', lowDays: 30, spendOnLow: 24400 }, spend: { state: 'ok' }, prevProducts: null, prevWin: null };
  const lowCard = el => byCls(byCls(el, 'st7')[0], 'l7-card').find(c => /^Low stock/.test(text(c)));
  const buttonsFor = el => lowCard(el).all(n => n.tagName === 'BUTTON' && /^Turn off its ads$/.test(text(n))).map(n => n.attrs['aria-label']);
  try {
    setMode('rules', { brandId: ctx.brand.id });
    const on = new El('div'); P7.renderProductsV7(on, ctx, d, { rows }); await tick();
    assert.deepEqual(buttonsFor(on), ['Turn off the Meta ads for Sold Out Hat'], 'Suggestions: the out row with spend only; the $23.5K low row warns');
    assert.match(text(lowCard(on)), /Carver 02.*1 day left/, 'the low row is listed, first by spend at risk');
    assert.equal(P7.canTurnOff(ctx.brand, rows[0]), false, 'low: never');
    assert.equal(P7.canTurnOff(ctx.brand, rows[1]), true, 'out, Suggestions: yes');
    setMode('data', { brandId: ctx.brand.id });
    const off = new El('div'); P7.renderProductsV7(off, ctx, d, { rows }); await tick();
    assert.deepEqual(buttonsFor(off), [], 'Data only: no button on any row');
    assert.equal(P7.canTurnOff(ctx.brand, rows[1]), false, 'Data only: never');
    /* B-21: five low rows show, the rest behind "Show all N", which draws every row */
    const many = Array.from({ length: 7 }, (_, i) => ({ id: 'p' + i, title: 'Product ' + i, sales: 100, orders: 1, stock: stockOf('low', 5 + i), status: 'low', daysLeft: 5 + i, adSpend30: 100 * (7 - i), adIds: ['9' + i] }));
    const m = new El('div'); P7.renderProductsV7(m, ctx, { ...d, products: { ...d.products, rows: many } }, { rows: many }); await tick();
    const lc = lowCard(m), items = () => lc.all(n => n.tagName === 'LI').length;
    assert.equal(items(), 5, 'five first');
    const more = lc.all(n => n.tagName === 'BUTTON' && /^Show all 7$/.test(text(n)))[0];
    assert.ok(more, 'a Show all 7 button');
    await more.fire('click');
    assert.equal(items(), 7, 'every low row after Show all');
  } finally { setMode('data', { brandId: ctx.brand.id }); }
});

await ok('Products, order lines not read for these dates: every product by orders, sales say "Being read", never "No sales"', async () => {
  const ctx = ctxFor(WEEK(), 'none');
  const rows = [{ id: '7', title: 'Divot Tool', orders: 90, sales: null, share: null }, { id: '8', title: 'Rope Hat', orders: 40, sales: null, share: null }];
  const d = { products: { basis: 'cart_orders', rows, total: null, note: 'Shopify product sales for these dates are still being read. Until then: how many orders had each product in the cart (Triple Whale), with no sales per product', state: 'ok' },
    stock: { state: 'none', stateNote: 'No stock feed connected' }, spend: { state: 'none' }, prevProducts: { rows: [] }, prevWin: null };
  const el = new El('div'); P7.renderProductsV7(el, ctx, d, { rows }); await tick();
  const all = byCls(byCls(el, 'st7')[0], 'l7-card').find(c => /^Every product/.test(text(c)));
  assert.ok(all.all(n => n.tagName === 'TABLE').length + byCls(all, 'l7-t').length >= 1, 'a table of every product');
  assert.match(text(all), /Being read/);
  assert.doesNotMatch(text(all), /No sales|No orders|Share of product sales/);
  assert.match(text(all), /still being read/);
  assert.match(text(el), /Risers and fallers show once Shopify product sales for these dates are read/);
});

await ok('Products: no "New this period" when the period before is read another way (Triple Whale cart counts past the history)', async () => {
  const ctx = ctxFor(WEEK(), 'previous');
  const rows = [{ id: 'a', title: 'Carver 02', sales: 900, orders: 6, qty: 6 }, { id: 'b', title: 'Rope Hat', sales: 300, orders: 9, qty: 9 }];
  const cur = { basis: 'shopify_lines', rows, total: 1200, note: 'From Shopify order lines', state: 'ok' };
  const cart = { basis: 'cart_orders', rows: [{ id: 'b', title: 'Rope Hat', orders: 4, sales: null }], state: 'ok' };
  const lines = { basis: 'shopify_lines', rows: [{ id: 'b', title: 'Rope Hat', sales: 200, orders: 6 }], state: 'ok' };
  assert.equal(P7.comparable(cur, cart), false, 'lines against cart counts: no');
  assert.equal(P7.comparable(cart, cart), false, 'cart counts: never');
  assert.equal(P7.comparable(cur, lines), true, 'lines against lines: yes');
  const base = { products: cur, stock: { state: 'none', stateNote: 'No stock feed connected' }, spend: { state: 'none' }, prevWin: { dates: 'Nov 14 to 20' } };
  const a = new El('div'); P7.renderProductsV7(a, ctx, { ...base, prevProducts: cart }, { rows }); await tick();
  assert.doesNotMatch(text(a), /New this period|sold this period and not in/, 'a product missing from cart counts is not new');
  assert.match(text(a), /Product sales for Nov 14 to 20 are not read from Shopify yet/);
  const b = new El('div'); P7.renderProductsV7(b, ctx, { ...base, prevProducts: lines }, { rows }); await tick();
  assert.match(text(b), /New this period/, 'like with like: Carver 02 is new');
  assert.match(src('pages/store/reads.js'), /prevProducts\.basis === products\.basis && products\.basis !== 'cart_orders'/, 'the read drops a period before read another way');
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
  assert.match(src('pages/store/website.js'), /if \(isV7\(\)\) \{ renderWebsiteV7\(el, ctx, d\); return; \}/);
  assert.match(src('pages/store/products.js'), /if \(isV7\(\)\) \{ renderProductsV7\(/);
  assert.match(src('pages/store/website.js'), /dashed tick: previous period/, 'the old funnel label as it was');
});

await ok('no em or en dashes in the new files', () => {
  const dash = new RegExp(String.fromCharCode(0x2014) + '|' + String.fromCharCode(0x2013));
  for (const f of ['pages/store/website7.js', 'pages/store/products7.js', 'pages/store/funnel.js', 'pages/store/model.js', 'tests/storeweb-v7.mjs']) assert.doesNotMatch(src(f), dash, f);
});

done('storeweb-v7.mjs');
