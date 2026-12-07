/* Brand settings > Categories, the new look only (v7.js draws it on ?s=categories; the old look never lists the tab).
   Cole, 2026-12-06: Customers > Value "Second order products" groups by category, and the categories were only the store's
   product type. Here the team picks which Shopify collections are categories and makes its own (a name and its
   products). The worker (account-health categories.js, GET and PUT /api/product-categories, team only) reads the picked
   collections' products from the store when the set is saved; Customers then groups by the set, or by the product type
   when none is set. The pure rules are categories-model.js.
   Left: Shopify collections (a box each) and Your own categories (add, edit, remove in a sheet), then the save bar.
   Right: What Customers groups by, in the order a product's category is picked. */

import { h, ic, put } from '../../kit/v7-dom.js';
import { card, btn, field, sheet7, toast7 } from '../../kit/v7.js';
import { isSample } from '../../data.js';
import { errText } from './model.js';
import { categoriesRead, saveCategories } from './reads.js';
import { draftOf, bodyOf, same, problems, preview, answerOf, collectionRows } from './categories-model.js';

const CSS_ID = 'st7-cat-css';
const CSS = `
.st7-cat-list { list-style: none; margin: 0; padding: 0; display: grid; }
.st7-cat-list li { display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 6px 0; border-top: 1px solid var(--line); }
.st7-cat-list li:first-child { border-top: 0; }
.st7-cat-list label { display: flex; align-items: center; gap: 12px; flex: 1 1 auto; min-width: 0; cursor: pointer; }
.st7-cat-list input[type="checkbox"] { width: 18px; height: 18px; flex: none; margin: 0; accent-color: var(--ink); }
.st7-cat-list input[type="checkbox"]:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
.st7-cat-list .st7-lt { flex: 1 1 auto; }
.st7-cat-acts { display: flex; gap: 6px; flex: none; }
.st7-cat-find { margin-bottom: 4px; }
.st7-cat-pick { max-height: min(46vh, 420px); overflow: auto; border: 1px solid var(--line); border-radius: 10px; padding: 0 12px; }
.st7-cat-n { font-variant-numeric: tabular-nums; color: var(--muted); font-size: var(--t1); white-space: nowrap; }
.st7-cat-from { font-size: var(--t1); color: var(--muted); }
`;
function styles() {
  if (typeof document === 'undefined' || !document.head || document.getElementById(CSS_ID)) return;
  const s = document.createElement('style'); s.id = CSS_ID; s.textContent = CSS; document.head.append(s);
}
const many = (n, one, more) => n + ' ' + (n === 1 ? one : more || one + 's');
const note = (text, warn) => h('p', { class: 'st7-note' + (warn ? ' warn' : ''), role: warn ? 'status' : null }, warn ? ic('alert') : null, text);

/** -> the section (an element). S: { brand, P, redraw, alive } from v7.js. */
export async function categoriesSection(S) {
  styles();
  const { brand, P } = S;
  const r = await categoriesRead(brand.id, { store: true });
  if (!r.data) throw new Error(r.error ? errText(r.error) : 'Categories did not load.');
  const saved = r.data.set || null;
  const store = r.data.store || null;
  const storeErr = r.data.store_error || null;
  const products = (store && store.products) || [];
  const titleOf = new Map(products.map(p => [String(p.id), p.title || 'Product ' + p.id]));
  const before = draftOf(saved);
  const d = draftOf(saved);
  const can = !!P.team;

  /* ---- Shopify collections ---- */
  /* a find box and a scrolling list (audit 12-06: one long list with no search) */
  const collBox = h('div');
  const collList = h('ul', { class: 'st7-cat-list' });
  let cq = '', collMounted = false;
  const collFind = field({ label: 'Find a collection', type: 'search', placeholder: 'Collection name', onInput: v => { cq = String(v || ''); drawColls(); } });
  const drawColls = () => {
    if (storeErr) { collBox.replaceChildren(note('Shopify did not answer: ' + storeErr + ' Your own categories still save.', true)); return; }
    const all = (store && store.collections) || [];
    if (!all.length) { collBox.replaceChildren(note('The store has no collections.')); return; }
    const rows = collectionRows(store, cq);
    collList.replaceChildren(...(rows.length ? rows.map(c => {
      const id = c.id;
      const box = h('input', { type: 'checkbox', disabled: can ? null : '' });
      box.checked = d.collections.includes(id);
      box.addEventListener('change', () => { d.collections = box.checked ? [...d.collections, id] : d.collections.filter(x => x !== id); paint(); });
      return h('li', null, h('label', null, box, h('span', { class: 'st7-lt' }, h('b', null, c.label), h('small', null, c.count != null ? many(+c.count, 'product') : 'Products counted when saved'))));
    }) : [h('li', null, h('span', { class: 'st7-lt' }, h('small', null, 'No collection matches.')))]));
    if (!collMounted) { collBox.replaceChildren(...[all.length > 8 ? h('div', { class: 'st7-cat-find' }, collFind.el) : null, h('div', { class: 'st7-cat-pick' }, collList)].filter(Boolean)); collMounted = true; }
  };

  /* ---- your own categories ---- */
  const ownBox = h('div');
  const drawOwn = () => {
    const rows = d.custom.map((c, i) => h('li', null,
      h('span', { class: 'st7-lt' }, h('b', null, c.name || 'No name yet'), h('small', null, many(c.products.length, 'product') + (c.products.length ? ': ' + c.products.slice(0, 3).map(id => titleOf.get(id) || 'Product ' + id).join(', ') + (c.products.length > 3 ? ' and more' : '') : ''))),
      can ? h('span', { class: 'st7-cat-acts' },
        btn('Edit', { aria: 'Edit ' + (c.name || 'the category'), onClick: () => editOwn(i) }),
        btn('Remove', { aria: 'Remove ' + (c.name || 'the category'), onClick: () => { d.custom.splice(i, 1); paint(); } })) : null));
    ownBox.replaceChildren(rows.length ? h('ul', { class: 'st7-cat-list' }, rows) : note('None yet. Add one to group products the store has no collection for, like gift sets or bundles.'),
      can ? h('div', null, btn('Add a category', { icon: 'plus', onClick: () => editOwn(-1), disabled: !products.length && !!storeErr })) : null);
  };
  /* the sheet: a name and the products in it, with a find box */
  function editOwn(i) {
    const cur = i >= 0 ? d.custom[i] : { name: '', products: [] };
    const picked = new Set(cur.products);
    const name = field({ label: 'Name', value: cur.name, placeholder: 'For example, Gift sets' });
    const list = h('ul', { class: 'st7-cat-list' });
    const count = h('p', { class: 'st7-cat-n', 'aria-live': 'polite' });
    let q = '';
    const drawList = () => {
      const shown = products.filter(p => !q || String(p.title || '').toLowerCase().includes(q) || String(p.type || '').toLowerCase().includes(q));
      list.replaceChildren(...(shown.length ? shown.map(p => {
        const id = String(p.id);
        const box = h('input', { type: 'checkbox' }); box.checked = picked.has(id);
        box.addEventListener('change', () => { if (box.checked) picked.add(id); else picked.delete(id); count.textContent = many(picked.size, 'product') + ' picked'; });
        return h('li', null, h('label', null, box, h('span', { class: 'st7-lt' }, h('b', null, p.title || 'Product ' + id), p.type ? h('small', null, p.type) : null)));
      }) : [h('li', null, h('span', { class: 'st7-lt' }, h('small', null, q ? 'No product matches.' : 'The store listed no products.')))]));
      count.textContent = many(picked.size, 'product') + ' picked';
    };
    const find = field({ label: 'Find a product', type: 'search', placeholder: 'Product name or type', onInput: v => { q = String(v || '').trim().toLowerCase(); drawList(); } });
    const err = h('p', { class: 'st7-err', role: 'alert', hidden: '' });
    const done = btn(i >= 0 ? 'Keep these changes' : 'Add the category', { kind: 'yes', onClick: () => {
      const next = { name: String(name.input ? name.input.value : cur.name).replace(/\s+/g, ' ').trim(), products: [...picked] };
      const others = d.custom.filter((_, k) => k !== i);
      const bad = problems({ collections: [], custom: [...others, next] });
      if (bad.length) { err.textContent = bad[0]; err.hidden = false; return; }
      if (i >= 0) d.custom[i] = next; else d.custom.push(next);
      sh.close(); paint();
    } });
    const cancel = btn('Cancel', { onClick: () => sh.close() });
    drawList();
    const sh = sheet7({ title: i >= 0 ? 'Edit ' + (cur.name || 'the category') : 'Add a category', body: h('div', { class: 'st7-in' },
      name.el, h('div', { class: 'st7-cat-find' }, find.el), count, h('div', { class: 'st7-cat-pick' }, list), err, h('div', { class: 'l7-sh-acts' }, cancel, done)) });
  }

  /* ---- what Customers groups by ---- */
  const showBox = h('div');
  const drawShow = () => {
    const rows = preview(d, store);
    /* nothing picked: no empty card on the right (audit 12-06); the picker takes the whole width and says it instead */
    show.hidden = !rows.length; pick.style.gridColumn = rows.length ? '' : '1 / -1';
    if (!rows.length) { showBox.replaceChildren(); return; }
    showBox.replaceChildren(h('ol', { class: 'st7-cat-list' }, rows.map(x => h('li', null, h('span', { class: 'st7-lt' }, h('b', null, x.name),
      h('small', { class: 'st7-cat-from' }, (x.from === 'custom' ? 'Your own' : 'Shopify collection') + (x.gone ? ', no longer in the store' : '') + (x.products != null ? ', ' + many(x.products, 'product') : '')))))),
    note('A product in two categories takes the first in this list: your own first, then collections in the store’s order.'));
  };

  /* ---- the save bar ---- */
  const countEl = h('span', { class: 'st7-count' });
  const failEl = h('p', { class: 'st7-err', role: 'alert', hidden: '' });
  const undoBtn = btn('Undo changes', { onClick: () => { d.collections = before.collections.slice(); d.custom = before.custom.map(c => ({ name: c.name, products: c.products.slice() })); paint(); } });
  const saveBtn = btn('Save categories', { kind: 'yes', onClick: () => save() });
  async function save() {
    const bad = problems(d);
    if (bad.length) { failEl.textContent = 'Not saved: ' + bad[0]; failEl.hidden = false; return; }
    failEl.hidden = true; saveBtn.setAttribute('aria-busy', 'true');
    try {
      await saveCategories(brand, bodyOf(brand.id, d, store));
      toast7({ text: 'Saved. Customers groups by these from its next read.' + (isSample() ? ' Sample world: nothing was sent.' : '') });
      S.redraw();
    } catch (e) { failEl.textContent = 'Not saved: ' + errText(e); failEl.hidden = false; }
    saveBtn.removeAttribute('aria-busy');
  }
  const bar = h('div', { class: 'st7-save' }, countEl, h('span', { class: 'sp' }), failEl, undoBtn, saveBtn);
  function paint() {
    const dirty = !same(before, d);
    countEl.textContent = dirty ? 'Not saved yet' : 'Saved';
    bar.classList.toggle('dirty', dirty);
    saveBtn.disabled = !dirty; undoBtn.disabled = !dirty;
    drawColls(); drawOwn(); drawShow();
  }

  const pick = card({ title: 'Categories for ' + brand.name, answer: answerOf(saved) + (d.collections.length || d.custom.length ? '' : ' Nothing is picked yet.') });
  put(pick, h('div', { class: 'st7-in' },
    h('h3', { class: 'st7-h3' }, 'Shopify collections'),
    h('p', { class: 'st7-sub' }, 'Tick the collections that are categories. Their products are read from the store when you save.'),
    collBox,
    h('h3', { class: 'st7-h3' }, 'Your own categories'),
    h('p', { class: 'st7-sub' }, 'A name and the products in it.'),
    ownBox));
  const show = card({ title: 'What Customers groups by', answer: 'Value, second order products, by category.' });
  put(show, h('div', { class: 'st7-in' }, showBox,
    saved && saved.missing && saved.missing.length ? note(many(saved.missing.length, 'picked collection is', 'picked collections are') + ' no longer in the store.', true) : null,
    saved && saved.resolved_at ? note('Last saved ' + new Date(saved.resolved_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + '. Save again to read a collection’s new products.') : null));
  paint();
  const grid = h('div', { class: 'st7-grid fill' }, cls(7, pick), cls(5, show));
  return h('div', { class: 'st7-sec' }, grid, can ? bar : h('p', { class: 'st7-lock' }, ic('lock'), 'Only the team changes categories.'));
}
const cls = (n, el) => { el.classList.add('st7-w' + n); return el; };

