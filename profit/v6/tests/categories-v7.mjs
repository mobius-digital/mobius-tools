// node tests/categories-v7.mjs (from profit/v6). Brand settings > Categories in the new look (pages/settings/categories7.js,
// categories-model.js) and where Customers > Value uses them (value7.js categorySource): the tab is the team's and the new
// look's only; the page lists the store's collections and your own categories, previews what Customers groups by in the
// worker's order (custom first, then collections in the store's order), saves through write.js categories.save only, and
// refuses a nameless or empty category before anything is sent. Sample world: nothing leaves the machine.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL, CK } from './_fixtures.mjs';
import { WRITES } from '../write.js';

/* a tiny DOM, enough for h(), svgNode() and the shared tooltip wiring (the adpop-v7 test's) */
class El {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.attrs = {}; this.children = []; this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.dataset = {}; this.listeners = {}; this.parent = null;
    const cls = new Set(); this.classList = { add: c => { cls.add(c); this.attrs.class = ((this.attrs.class || '') + ' ' + c).trim(); }, remove: c => cls.delete(c), toggle: (c, on) => ((on === undefined ? !cls.has(c) : on) ? cls.add(c) : cls.delete(c)), contains: c => cls.has(c) || (this.attrs.class || '').split(' ').includes(c) }; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  hasAttribute(k) { return k in this.attrs; }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...k) { k.forEach(c => { if (c && c.nodeType === 1) c.parent = this; }); this.children.push(...k.filter(c => c != null)); }
  prepend(...k) { this.children.unshift(...k); }
  replaceChildren(...k) { this.children = []; this.append(...k); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this); this.parent = null; }
  get isConnected() { return true; }
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  async fire(t, e = {}) { for (const f of (this.listeners[t] || []).slice()) await f({ stopPropagation() {}, preventDefault() {}, target: this, currentTarget: this, ...e }); }
  focus() {} matches() { return false; } getBoundingClientRect() { return { left: 0, top: 0, width: 680, height: 240 }; }
  get clientWidth() { return 680; }
  get nodeType() { return 1; }
  get firstChild() { return this.children[0] || null; }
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
  querySelectorAll(sel) { return sel.startsWith('.') ? this.byClass(sel.slice(1)) : this.all(c => c.tagName === sel.toUpperCase()); }
  closest() { return null; }
}
globalThis.document = { createElement: t => new El(t), createElementNS: (ns, t) => new El(t), createTextNode: t => ({ nodeType: 3, text: String(t) }), getElementById: () => null, body: new El('body'), head: new El('head'), documentElement: new El('html'), addEventListener() {}, removeEventListener() {}, contains: () => true, activeElement: null };
globalThis.requestAnimationFrame = f => setTimeout(f, 0);
globalThis.innerWidth = 1440; globalThis.innerHeight = 900; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};

await useFixtures();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const C = await import('../pages/settings/categories-model.js');
const { categoriesSection } = await import('../pages/settings/categories7.js');
const SM = await import('../pages/settings/model.js');
const { setWriter } = await import('../write.js');
const { sampleWrite, resetSample } = await import('../pages/settings/sample.js');
const { session, setSession } = await import('../session.js');
const { categorySource } = await import('../pages/customers/value7.js');
const brand = id => session().brands.find(b => b.id === id);
const tick = () => new Promise(r => setTimeout(r, 0));
const settle = async () => { for (let i = 0; i < 30; i++) await tick(); };
const texts = root => root.all(() => true).map(n => n.textContent).join(' | ');
const S = (id, P = { team: true, owner: true, save: true }) => { let redraws = 0; return { brand: brand(id), P, alive: () => true, redraw() { redraws++; }, get redraws() { return redraws; } }; };
const STORE = { collections: [{ id: '2', title: 'Hats', count: 4 }, { id: '1', title: 'Wedges', count: 3 }, { id: '3', title: 'All', count: 9 }] };

await ok('model: the preview is the worker\'s order (custom first, then collections as the store lists them); a clash says (collection)', () => {
  const d = { collections: ['1', '2'], custom: [{ name: ' Hats ', products: ['9'] }] };
  assert.deepEqual(C.preview(d, STORE).map(r => [r.name, r.from, r.products]), [['Hats', 'custom', 1], ['Hats (collection)', 'collection', 4], ['Wedges', 'collection', 3]]);
  assert.deepEqual(C.bodyOf(NL, d, STORE), { act: NL, collections: ['2', '1'], custom: [{ name: 'Hats', products: ['9'] }] });
  assert.deepEqual(C.orderedPicks({ collections: ['9', '1'], custom: [] }, STORE), ['1', '9'], 'a collection the store no longer lists stays, last');
});
await ok('model: problems before a save, the same refusals as the worker', () => {
  assert.deepEqual(C.problems({ collections: [], custom: [{ name: 'Gifts', products: ['1'] }] }), []);
  assert.match(C.problems({ collections: [], custom: [{ name: '', products: ['1'] }] })[0], /needs a name/);
  assert.match(C.problems({ collections: [], custom: [{ name: 'Gifts', products: [] }] })[0], /"Gifts" has no products/);
  assert.match(C.problems({ collections: [], custom: [{ name: 'Gifts', products: ['1'] }, { name: 'gifts', products: ['2'] }] })[0], /Two categories are called/);
  assert.ok(C.same(C.draftOf({ collections: [{ id: '1' }, { id: '2' }], custom: [{ name: 'A', products: ['1', '2'] }] }), { collections: ['2', '1'], custom: [{ name: 'A', products: ['2', '1'] }] }), 'order does not make a change');
  assert.match(C.answerOf(null), /product type/);
  assert.equal(C.answerOf({ categories: [{ from: 'collection' }, { from: 'collection' }, { from: 'custom' }] }), 'Customers groups second orders by 2 Shopify collections and 1 custom category.');
});
await ok('the tab: the team and the new look only; a client never gets it, the old look never lists it', () => {
  const ids = (s, look) => SM.sectionsFor(s, look).map(x => x.id);
  const team = { role: 'owner' }, client = { role: 'client' };
  assert.ok(ids(team).includes('categories'));
  assert.ok(!ids(team, 'v6').includes('categories'));
  assert.ok(!ids(client).includes('categories'));
  assert.equal(SM.sectionFor('categories', team, 'v6'), 'goals');
  assert.match(src('pages/settings/index.js'), /sectionsFor\(session\(\), 'v6'\)/);
  assert.match(src('pages/settings/v7.js'), /categories: categoriesSection/);
});
await ok('render: the saved set, the store\'s collections ticked as saved, your own category, the preview in order', async () => {
  resetSample(); setWriter(sampleWrite);
  const root = await categoriesSection(S(NL));
  const all = texts(root);
  for (const t of ['Shopify collections', 'Your own categories', 'What Customers groups by', 'Best sellers', 'Accessories', 'Save categories']) assert.ok(all.includes(t), 'missing ' + t);
  const boxes = root.all(n => n.tagName === 'INPUT' && n.attrs.type === 'checkbox');
  assert.equal(boxes.length, 6, 'one box per collection');
  assert.deepEqual(boxes.map(b => !!b.checked), [true, true, true, true, false, false]);
  const prev = root.byClass('st7-cat-list').pop().all(n => n.tagName === 'B').map(n => n.textContent);
  assert.deepEqual(prev, ['Accessories', 'Wedges', 'Gloves', 'Towels', 'Head covers']);
  assert.ok(!/\bnull\b|undefined|NaN/.test(all));
  const save = root.all(n => n.tagName === 'BUTTON' && n.textContent === 'Save categories')[0];
  assert.ok(save.disabled, 'nothing to save until something changes');
});
await ok('a tick then Save sends categories.save once with the store\'s order; Customers reads the new set', async () => {
  resetSample();
  const sent = [];
  setWriter(async (name, body, spec) => { sent.push([name, body, spec]); return sampleWrite(name, body); });
  const s = S(NL);
  const root = await categoriesSection(s);
  const boxes = root.all(n => n.tagName === 'INPUT' && n.attrs.type === 'checkbox');
  boxes[5].checked = true; await boxes[5].fire('change');
  assert.equal(root.byClass('st7-count')[0].textContent, 'Not saved yet');
  const save = root.all(n => n.tagName === 'BUTTON' && n.textContent === 'Save categories')[0];
  assert.ok(!save.disabled);
  await save.fire('click'); await settle();
  assert.equal(sent.length, 1);
  assert.equal(sent[0][0], 'categories.save');
  assert.equal(sent[0][2], WRITES['categories.save']); assert.equal(sent[0][2].path, '/api/product-categories');
  assert.deepEqual(sent[0][1], { act: NL, collections: ['4101', '4102', '4103', '4104', '4106'], custom: [{ name: 'Accessories', products: ['p_nl_mark'] }] });
  assert.equal(s.redraws, 1, 'the section draws again from what is saved');
  const again = await categoriesSection(S(NL));
  assert.ok(texts(again).includes('Holiday gifts'));
  assert.equal(again.all(n => n.tagName === 'INPUT' && n.attrs.type === 'checkbox')[5].checked, true);
});
await ok('a brand with no store: the words say so, your own categories still work, nothing is ticked', async () => {
  resetSample(); setWriter(sampleWrite);
  const root = await categoriesSection(S(CK));
  const all = texts(root);
  assert.match(all, /Shopify did not answer: This brand has no Shopify store connected/);
  assert.match(all, /None set\. Customers groups second orders by the store.s product type\./);
});
await ok('read only for anyone but the team: no save bar, no boxes to tick', async () => {
  resetSample(); setWriter(sampleWrite);
  const root = await categoriesSection(S(NL, { team: false, owner: false, save: false }));
  assert.ok(texts(root).includes('Only the team changes categories.'));
  assert.equal(root.all(n => n.tagName === 'BUTTON' && n.textContent === 'Save categories').length, 0);
  assert.ok(root.all(n => n.tagName === 'INPUT' && n.attrs.type === 'checkbox').every(b => 'disabled' in b.attrs));
});
await ok('Customers: the category line names whose categories they are; the team gets the way to change them', () => {
  const ans = src => ({ journey: { products: { flow: { category_source: src } } } });
  const ctx = { brand: brand(NL) };
  const own = categorySource(ctx, ans('brand'));
  assert.equal(own[0], 'Categories: the ones set in Brand settings. ');
  assert.equal(own[1].attrs.href, '#/brand/' + encodeURIComponent(brand(NL).slug || NL) + '/settings/index?s=categories');
  assert.equal(categorySource(ctx, ans('type'))[0], 'Categories: the store’s product types. ');
  const was = session();
  setSession({ me: { ...was.me, role: 'client' }, asClient: true });
  assert.deepEqual(categorySource(ctx, ans('brand')), ['Categories: the ones set in Brand settings.'], 'a client gets the words, no link');
  setSession({ me: was.me, asClient: false });
  /* the tab cuts (Dec 10 2026): the category view lives on What they buy next (paths.js), with its line */
  assert.match(src('pages/customers/value7.js'), /c\.append\(pickBox, say, catSrc, body,/);
  assert.match(src('pages/customers/paths.js'), /categoryCard\(ctx, d\.answer, histWin\)/);
});
await ok('house rules: no em or en dashes, no fetch, the product name only through config', () => {
  for (const f of ['pages/settings/categories7.js', 'pages/settings/categories-model.js']) {
    const s = src(f);
    assert.ok(!/[\u2013\u2014]/.test(s), f + ': a dash');
    assert.ok(!/\bfetch\(/.test(s), f + ': a fetch');
    assert.ok(!/\bLocus\b/.test(s), f + ': the product name');
  }
});

done('categories-v7.mjs');
