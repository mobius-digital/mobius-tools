/* The Home tile grid (Cole rule 11, like Triple Whale Summary): Edit layout to move, resize, add, remove, sections,
   custom tiles and "Reset to default layout" (asks in the page first); every change saves as it is made, Done leaves; the layout is saved per person AND brand (kit/layout.js). Drag follows the pointer 1:1; the keyboard does
   all of it too; reduced motion drops the slide.
     tileGrid({ id, brandId, catalog, defaults, render, onOpen, shapes, toolbar, isBlock })
       isBlock(tile) -> true for a chart or list tile (the new look's even grid; default kit/layout.js isBlockTile)
       isFull(tile)  -> true for a block that always takes the whole row there (a line chart; default isFullTile)
       catalog: [{ key, label, group, note }]    the data points a tile can show (from defs.js / metrics.js keys)
       defaults: { items: [{ key, size, kind?, title? }] }   the starting layout
       render(tile, { size }) -> Node             the tile's content (the page draws its numbers from metrics.js)
       onOpen(tile)                               a click on a tile (opens the metric panel)
       shapes: ['number', 'spark', 'bars', 'line', 'split']  shapes offered for a custom tile
     -> { el, layout(), setEditing(on), redraw() } */

import { h, ic } from '../kit.js';
import { popover, toast, confirm } from './overlay.js';
import { reduced } from '../motion.js';
import { isV7 } from '../look.js';
import { SIZES, evenSpans, isBlockTile, isFullTile, loadLayout, saveLayout, resetLayout, moveTile, nudgeTile, resizeTile, stepSize, addTile, removeTile, addSection } from './layout.js';

const SIZE_LABEL = { s: 'S', m: 'M', l: 'L', wide: 'Wide' };
const SHAPE_LABEL = { number: 'Number', spark: 'Number and line', bars: 'Bars by day', line: 'Line with compare', split: 'Split by source' };

export function tileGrid(o = {}) {
  const gid = o.id || 'home';
  const catalog = o.catalog || [];
  /* o.keep: keys saved in this layout that this grid does not draw (kit/layout.js normalise); they are kept on save */
  let layout = loadLayout(gid, o.brandId, o.defaults || { items: [] }, catalog, o.keep || []);
  let editing = false;
  const live = h('div', { class: 'sr', 'aria-live': 'polite' });
  const grid = h('div', { class: 'tgrid', role: 'list', 'aria-label': 'Tiles' });
  const bar = h('div', { class: 'tbar' });
  const el = h('div', { class: 'tiles' }, bar, grid, live);
  const say = t => { live.textContent = t; };
  /* Edit layout saves every change the moment it is made (Cole 11-30, fix 10, like Triple Whale's Summary edit mode):
     no Save button, Done only leaves edit mode. The status line says when the last change was saved. */
  let savedAt = null;
  /* o.onSave(layout): told after every save (Home's new look marks its Net profit tile as placed). o.onReset(layout): told
     after Reset to default instead of onSave (Home clears that mark, so the tile can come back after a reset) */
  const commit = (next, msg) => { layout = next; saveLayout(gid, o.brandId, layout); if (o.onSave) o.onSave(layout); savedAt = new Date(); draw(); if (msg) say(msg + '. Saved'); };
  const labelOf = t => (t.kind === 'section' ? t.title : t.custom ? (t.title || (catalog.find(c => c.key === t.key) || {}).label) : (catalog.find(c => c.key === t.key) || {}).label) || 'Tile';

  /* ---------- toolbar ---------- */
  const btn = (text, ico, on, extra = {}) => { const b = h('button', { type: 'button', class: 'tb-btn', ...extra }, ico ? ic(ico) : null, h('span', null, text)); b.addEventListener('click', on); return b; };
  function drawBar() {
    const toggle = btn(editing ? 'Done' : 'Edit layout', editing ? 'check' : 'grid', () => setEditing(!editing), { 'aria-pressed': String(editing) });
    if (editing) toggle.classList.add('primary');
    const status = editing ? h('span', { class: 'tb-saved', role: 'status' }, ic('check'), savedAt ? 'Saved ' + savedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'Changes save as you make them') : null;
    bar.replaceChildren(...(o.toolbar || []), h('span', { class: 'sp' }),
      ...(editing ? [btn('Add tile', 'plus', e => openCatalog(e.currentTarget)), btn('Custom tile', 'sparkle', e => openCustom(e.currentTarget)), btn('Add section', 'columns', () => { const r = addSection(layout, 'New section'); commit(r.layout, 'Section added at the end'); }),
        btn('Reset to default layout', 'refresh', () => askReset()), status] : []),
      toggle);
  }
  /* Reset asks first, in the page (the kit's in-app dialog, never the browser's confirm()) */
  async function askReset() {
    const yes = await confirm({ title: 'Reset to the default layout?', text: 'Every tile, size and section on this brand goes back to the default. Your changes cannot be brought back.', yes: 'Reset layout', no: 'Keep my layout', tone: 'bad' });
    if (!yes) { say('Kept your layout'); return; }
    layout = resetLayout(gid, o.brandId, o.defaults || { items: [] }, catalog); if (o.onReset) o.onReset(layout); else if (o.onSave) o.onSave(layout); savedAt = new Date(); draw(); say('Layout reset to the default. Saved'); toast('Tiles back to the default layout');
  }
  function openCatalog(anchor) {
    const q = h('input', { type: 'search', placeholder: 'Search data points', 'aria-label': 'Search data points', class: 'cat-q' });
    const list = h('div', { class: 'cat-list' });
    const fill = () => {
      const t = q.value.trim().toLowerCase();
      const groups = new Map();
      catalog.filter(c => !t || c.label.toLowerCase().includes(t) || (c.group || '').toLowerCase().includes(t)).forEach(c => { const g = c.group || 'Data'; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(c); });
      list.replaceChildren(...[...groups].flatMap(([g, cs]) => [h('div', { class: 'menu-h' }, g), ...cs.map(c => {
        const on = layout.items.some(x => x.key === c.key && !x.custom);
        const b = h('button', { type: 'button', class: 'menu-i' }, ic(on ? 'check' : 'plus'), h('span', null, c.label), on ? h('small', null, 'On Home') : null);
        b.addEventListener('click', () => { const r = addTile(layout, { key: c.key, size: 'm' }); commit(r.layout, c.label + ' added'); pop.close(true); focusTile(r.id); });
        return b;
      })]));
    };
    q.addEventListener('input', fill); fill();
    const pop = popover(anchor, h('div', { class: 'menu-list cat' }, q, list), { label: 'Add a tile', placement: 'bottom-end', sheetOnPhone: true });
    q.focus();
  }
  function openCustom(anchor) {
    const shapes = o.shapes || Object.keys(SHAPE_LABEL);
    let key = catalog[0] && catalog[0].key, shape = shapes[0];
    const name = h('input', { type: 'text', placeholder: 'Tile name (optional)', 'aria-label': 'Tile name', class: 'cat-q', maxlength: '40' });
    const metric = h('select', { 'aria-label': 'Data point', class: 'cat-sel' }, catalog.map(c => h('option', { value: c.key }, (c.group ? c.group + ': ' : '') + c.label)));
    metric.addEventListener('change', () => { key = metric.value; });
    const seg = h('div', { class: 'chipset', role: 'group', 'aria-label': 'Chart shape' }, shapes.map(s => { const b = h('button', { type: 'button', 'aria-pressed': String(s === shape) }, SHAPE_LABEL[s] || s); b.addEventListener('click', () => { shape = s; seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); }); return b; }));
    const add = h('button', { type: 'button', class: 'btn primary' }, 'Add the tile');
    add.addEventListener('click', () => { const r = addTile(layout, { key, shape, custom: true, title: name.value.trim() || null, size: shape === 'split' || shape === 'line' ? 'l' : 'm' }); commit(r.layout, 'Custom tile added'); pop.close(true); focusTile(r.id); });
    const pop = popover(anchor, h('div', { class: 'menu-list cat custom' }, h('div', { class: 'menu-h' }, 'Custom tile'), h('label', { class: 'cat-f' }, h('span', null, 'Data point'), metric), h('div', { class: 'cat-f' }, h('span', null, 'Shape'), seg), h('label', { class: 'cat-f' }, h('span', null, 'Name'), name), add), { label: 'Make a custom tile', placement: 'bottom-end', sheetOnPhone: true });
    metric.focus();
  }

  /* ---------- tiles ---------- */
  const focusTile = id => requestAnimationFrame(() => grid.querySelector(`[data-id="${id}"] .t-grip`)?.focus());
  function sizeMenu(t, anchor) {
    const body = h('div', { class: 'menu-list', role: 'menu' }, h('div', { class: 'menu-h' }, 'Tile size'), SIZES.map(s => { const b = h('button', { type: 'button', class: 'menu-i', role: 'menuitemradio', 'aria-checked': String(t.size === s) }, h('span', null, SIZE_LABEL[s])); b.addEventListener('click', () => { pop.close(true); commit(resizeTile(layout, t.id, s), labelOf(t) + ' is ' + SIZE_LABEL[s]); }); return b; }));
    const pop = popover(anchor, body, { label: 'Tile size', placement: 'bottom-end' });
    body.querySelector('[aria-checked="true"]')?.focus();
  }
  function tileNode(t, index) {
    const isSec = t.kind === 'section';
    const grip = h('button', { type: 'button', class: 't-grip', 'aria-label': `Move ${labelOf(t)}. Arrow keys move it, plus and minus change its size, Delete removes it.`, 'aria-roledescription': 'movable tile' }, ic('drag'));
    const tools = editing ? h('div', { class: 't-tools' },
      isSec ? null : (() => { const b = h('button', { type: 'button', class: 't-tool', 'aria-label': 'Size of ' + labelOf(t), 'aria-haspopup': 'menu' }, SIZE_LABEL[t.size]); b.addEventListener('click', e => { e.stopPropagation(); sizeMenu(t, b); }); return b; })(),
      (() => { const b = h('button', { type: 'button', class: 't-tool', 'aria-label': 'Remove ' + labelOf(t) }, ic('close')); b.addEventListener('click', e => { e.stopPropagation(); commit(removeTile(layout, t.id), labelOf(t) + ' removed'); }); return b; })()) : null;
    let body;
    if (isSec) {
      const title = h('h2', { class: 't-sec-t', contenteditable: editing ? 'plaintext-only' : null, spellcheck: 'false' }, t.title || 'Section');
      if (editing) {
        title.addEventListener('blur', () => { const v = title.textContent.trim() || 'Section'; if (v !== t.title) commit({ ...layout, items: layout.items.map(x => (x.id === t.id ? { ...x, title: v } : x)) }, 'Section renamed'); });
        title.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); title.blur(); } });
      }
      body = title;
    } else {
      try { body = o.render ? o.render(t, { size: t.size, editing }) : h('p', null, labelOf(t)); } catch (e) { body = h('p', { class: 'muted' }, 'This tile could not draw.'); }
    }
    /* customize: ONE outline on the tile and the controls in a strip on top of it (never a box inside a box, never
       over the content's own share button) */
    const strip = editing ? h('div', { class: 't-edit no-export' }, grip, h('span', { class: 't-name' }, labelOf(t)), h('span', { class: 'sp' }), tools) : null;
    /* v7 (Triple Whale's Summary): no edit mode. Hovering a tile shows its drag handle and, for a number, its pin; a
       drop saves at once (the same commit as Edit layout); the keyboard moves it from the handle too */
    const v7 = isV7() && !editing && !isSec;
    let hov = null;
    if (v7) {
      const pinOn = o.pins && o.pins.isOn(t);
      const pin = o.pins && o.pins.can(t) ? h('button', { type: 'button', class: 't-pin' + (pinOn ? ' on' : ''), 'aria-pressed': String(!!pinOn), 'aria-label': (pinOn ? 'Unpin ' : 'Pin ') + labelOf(t) }, ic('pin')) : null;
      if (pin) pin.addEventListener('click', e => { e.stopPropagation(); const on = o.pins.toggle(t); pin.classList.toggle('on', on); pin.setAttribute('aria-pressed', String(on)); pin.setAttribute('aria-label', (on ? 'Unpin ' : 'Pin ') + labelOf(t)); say(labelOf(t) + (on ? ' pinned' : ' unpinned')); });
      hov = h('div', { class: 't-hov no-export' }, grip, pin);
    }
    const node = h('div', { class: `tile sz-${t.size}${isSec ? ' t-sec' : ''}${editing ? ' editing' : ''}${v7 ? ' v7t' : ''}`, role: 'listitem', dataset: { id: t.id, i: String(index) }, 'aria-label': labelOf(t) }, strip, hov, body);
    if (v7) wireGrip(grip, node, t);
    if (!isSec && o.onOpen && !editing) { node.classList.add('t-open'); node.tabIndex = 0; node.addEventListener('click', e => { if (e.target.closest('button, a, input, select, [contenteditable]')) return; o.onOpen(t); }); node.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target === node) o.onOpen(t); }); }
    if (editing) wireGrip(grip, node, t);
    return node;
  }
  function wireGrip(grip, node, t) {
    grip.addEventListener('keydown', e => {
      let next = null, msg = '';
      const i = layout.items.findIndex(x => x.id === t.id);
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { next = nudgeTile(layout, t.id, -1); msg = `${labelOf(t)} moved to position ${Math.max(1, i)}`; }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { next = nudgeTile(layout, t.id, 1); msg = `${labelOf(t)} moved to position ${Math.min(layout.items.length, i + 2)}`; }
      else if (e.key === '+' || e.key === '=') { const s = stepSize(t.size, 1); next = resizeTile(layout, t.id, s); msg = `${labelOf(t)} is ${SIZE_LABEL[s]}`; }
      else if (e.key === '-' || e.key === '_') { const s = stepSize(t.size, -1); next = resizeTile(layout, t.id, s); msg = `${labelOf(t)} is ${SIZE_LABEL[s]}`; }
      else if (e.key === 'Delete' || e.key === 'Backspace') { next = removeTile(layout, t.id); msg = labelOf(t) + ' removed'; }
      if (!next) return;
      e.preventDefault(); commit(next, msg); if (e.key !== 'Delete' && e.key !== 'Backspace') focusTile(t.id);
    });
    /* pointer drag: the tile follows the pointer 1:1; the others make room as it passes their middle */
    grip.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.preventDefault(); grip.setPointerCapture(e.pointerId);
      const r0 = node.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY;
      const ph = h('div', { class: `tile sz-${t.size} t-ph`, 'aria-hidden': 'true', style: { height: r0.height + 'px' } });
      /* the new look's even grid: the placeholder keeps the tile's span while it is dragged */
      if (node.dataset.span) ph.style.gridColumn = getComputedStyle(node).gridColumn;
      node.after(ph);
      Object.assign(node.style, { position: 'fixed', left: r0.left + 'px', top: r0.top + 'px', width: r0.width + 'px', height: r0.height + 'px', zIndex: '60', pointerEvents: 'none' });
      node.classList.add('dragging');
      const move = ev => {
        node.style.transform = `translate(${ev.clientX - x0}px, ${ev.clientY - y0}px)`;
        const over = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.tile:not(.dragging):not(.t-ph)');
        if (over && over.parentElement === grid) {
          const rr = over.getBoundingClientRect(); const before = ev.clientY < rr.top + rr.height / 2 || (ev.clientY < rr.bottom && ev.clientX < rr.left + rr.width / 2);
          if ((before && over.previousElementSibling === ph) || (!before && over.nextElementSibling === ph)) return;
          /* FLIP: the other tiles slide to make room (160ms, transform only) instead of jumping */
          const others = [...grid.children].filter(c => c !== node && c !== ph);
          const first = reduced() ? null : new Map(others.map(c => [c, c.getBoundingClientRect()]));
          before ? over.before(ph) : over.after(ph);
          if (first) others.forEach(c => { const a = first.get(c), b = c.getBoundingClientRect(); const dx = a.left - b.left, dy = a.top - b.top; if (!dx && !dy) return;
            c.style.transition = 'none'; c.style.transform = `translate(${dx}px, ${dy}px)`;
            requestAnimationFrame(() => { c.style.transition = 'transform 160ms cubic-bezier(.23, 1, .32, 1)'; c.style.transform = ''; setTimeout(() => { c.style.transition = ''; }, 180); }); });
        }
      };
      const up = () => {
        grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up);
        const to = [...grid.children].filter(c => c !== node).indexOf(ph);
        const rEnd = ph.getBoundingClientRect();
        const settle = () => { node.removeAttribute('style'); node.classList.remove('dragging'); ph.remove(); commit(moveTile(layout, t.id, to), `${labelOf(t)} moved to position ${to + 1}`); if (!isV7()) focusTile(t.id); };
        if (reduced()) return settle();
        node.style.transition = 'transform 180ms cubic-bezier(.23, 1, .32, 1)';
        node.style.transform = `translate(${rEnd.left - r0.left}px, ${rEnd.top - r0.top}px)`;
        setTimeout(settle, 190);
      };
      grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
    });
  }
  function draw() {
    drawBar();
    grid.classList.toggle('editing', editing);
    grid.replaceChildren(...layout.items.map((t, i) => tileNode(t, i)));
    /* the new look draws the saved layout on one even rhythm (kit/layout.js evenSpans): the sizes stay as saved */
    const even = isV7() && !editing;
    grid.classList.toggle('v7-even', even);
    if (even) {
      const spans = evenSpans(layout.items, { isBlock: o.isBlock || isBlockTile, isFull: o.isFull || isFullTile });
      [...grid.children].forEach((n, i) => { const x = spans[i]; if (!x) return; n.dataset.span = x.kind; n.style.setProperty('--v7d', x.d); n.style.setProperty('--v7t', x.t); n.style.setProperty('--v7p', x.p); });
    }
    if (!layout.items.length) grid.append(h('div', { class: 'tile sz-wide t-empty' }, h('p', null, 'No tiles. Use Edit layout to add data points.')));
  }
  function setEditing(on) { editing = !!on; if (editing) savedAt = null; draw(); say(editing ? 'Editing the layout. Drag a tile by its handle, or focus the handle and use the arrow keys. Every change saves as you make it.' : 'Done. Layout saved'); }
  draw();
  return { el, layout: () => layout, setEditing, redraw: draw };
}
export { SIZE_LABEL, SHAPE_LABEL };
