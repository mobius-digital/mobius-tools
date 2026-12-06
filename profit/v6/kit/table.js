/* The data table, the column chooser and the attribution picker (spec 2.7, 5.4).
   Sticky head, sticky name column, sticky total row. Numbers right and tabular. Sorting cycles
   down, up, off and does not animate. Tree rows expand in place. Past 200 rows the body is windowed.
   Column choices and sort save per person per table id (data.js settings, this browser). */

import { srcIcon, swap, h, ic, svgNode, button, iconButton, nextId, delta, tooltip, checkbox, defined } from '../kit.js';
import { popover, select, lightbox } from './overlay.js';
import { playAd } from './admedia.js';
import { skeleton, empty, errorState } from './states.js';
import { sourceLogo, sourceName } from '../icons.js';
import { fmtValue, NONE } from '../fmt.js';
import { numText, wholeColumn, columnText } from './number.js';
/* money cells follow the one number rule (kit/number.js): $1,000 and up no cents, under $1,000 cents */
/* rule 5: a money column holding $1,000 or more is whole dollars on every row (whole comes from the render pass) */
const cellText = (v, f, cur, whole = false) => (f === 'text' ? String(v) : f === 'money' || f === 'money_precise' ? columnText(v, f, { cur, whole }) : fmtValue(v, f || 'count', { cur }));
import { settingNow, saveSetting } from '../data.js';
import { listViews, saveView, deleteView } from './layout.js';

const logo = (id, size = 12) => id ? svgNode(sourceLogo(id, size)) : null;
const get = (k, f) => { try { return settingNow(k, f); } catch { return f; } };
const save = (k, v) => { try { saveSetting(k, v); } catch {} };

/** attributionPicker({ value, models: [{ id, label, logo, use, disabled, note }], onChange }): logo plus model name.
    Pass sources.js pickerModels(platform, brand) for the rule 4 names; a row with no read is disabled and its note
    says why ("Not connected"). */
export function attributionPicker({ value, models = [], onChange, size = 'md', help = false } = {}) {
  return select({ value, label: 'Attribution', showLabel: false, size, onChange,
    options: models.map(m => ({ value: m.id, label: m.label, logo: m.logo, note: m.disabled && m.note ? m.note : m.use, disabled: m.disabled, help: m.help || null })),
    /* help (the new look): what the row under the pointer or the arrow keys is best for, when to use it, its window */
    help: help ? modelHelpNode : null });
}
/** The picker's help panel for one option or picker row (sources.js MODEL_HELP through pickerModels); the phone
    sheet draws the same node. */
export function modelHelpNode(o) {
  const x = o && o.help;
  if (!x) return null;
  return h('div', { class: 'mh' }, h('b', { class: 'mh-t' }, o.label),
    x.best ? h('p', null, h('span', null, 'Best for'), x.best) : null,
    x.when ? h('p', null, h('span', null, 'Use when'), x.when) : null,
    x.window ? h('p', null, h('span', null, 'Window'), x.window) : null,
    o.disabled && o.note ? h('p', { class: 'mh-n' }, o.note) : null);
}

/** columnChooser({ columns, shown, presets, onChange, tableId }): a toolbar button opening a two-pane popover.
    Left: search and every column grouped by source. Right: the shown columns as a reorderable list. */
export function columnChooser({ columns = [], shown = [], presets = [], onChange, custom = false } = {}) {
  let cur = shown.slice(), pop = null, isCustom = custom;
  const btn = button('Columns', { icon: 'columns', size: 'sm', kind: 'secondary' });
  btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-expanded', 'false');
  const groupOf = c => c.group || (c.source ? (c.source === 'triple_whale' ? 'Triple Whale results' : c.source === 'shopify' ? 'Store' : sourceName(c.source) + ' delivery') : 'General');
  const emit = (custom = true) => { isCustom = custom; onChange && onChange(cur.slice(), { custom }); };
  const open = () => {
    const q = h('input', { class: 'inp sm', type: 'search', placeholder: 'Search columns', 'aria-label': 'Search columns', autocomplete: 'off' });
    const left = h('div', { class: 'cc-all' });
    const right = h('ol', { class: 'cc-shown', 'aria-label': 'Shown columns, in order' });
    const pre = h('div', { class: 'cc-pre', role: 'group', 'aria-label': 'Column presets' });
    const live = h('div', { class: 'sr', 'aria-live': 'polite' });
    const drawPre = () => swap(pre, ...presets.map(p => {
      const on = !isCustom && JSON.stringify(p.columns) === JSON.stringify(cur);
      const b = h('button', { type: 'button', class: 'chip' + (on ? ' on' : ''), 'aria-pressed': String(on) }, p.label);
      if (p.text) tooltip(b, p.text);
      b.addEventListener('click', () => { cur = p.columns.slice(); emit(false); draw(); });
      return b;
    }), isCustom ? h('span', { class: 'chip on', 'aria-current': 'true' }, 'My columns') : null);
    const drawLeft = () => {
      const t = q.value.trim().toLowerCase();
      const groups = new Map();
      columns.filter(c => !c.pinned && (!t || c.label.toLowerCase().includes(t))).forEach(c => { const g = groupOf(c); groups.has(g) || groups.set(g, []); groups.get(g).push(c); });
      swap(left, ...[...groups].map(([g, cs]) => h('fieldset', { class: 'cc-g' }, h('legend', null, logo(cs[0].source), g),
        cs.map(c => checkbox({ label: c.label, checked: cur.includes(c.id), onChange: v => { cur = v ? [...cur, c.id] : cur.filter(x => x !== c.id); emit(); drawRight(); drawPre(); } })))));
      if (!groups.size) left.append(h('p', { class: 'muted' }, 'No column matches.'));
    };
    const moveTo = (i, j) => { if (j < 0 || j >= cur.length) return; const [x] = cur.splice(i, 1); cur.splice(j, 0, x); emit(); drawRight(); drawPre(); right.children[j]?.querySelector('.cc-mv')?.focus(); live.textContent = 'Moved to position ' + (j + 1); };
    const drawRight = () => swap(right, ...cur.map((id, i) => {
      const c = columns.find(x => x.id === id); if (!c) return null;
      const mv = h('button', { type: 'button', class: 'cc-mv', 'aria-label': `${c.label}, position ${i + 1}. Arrow up or down to move.` }, ic('drag'));
      mv.addEventListener('keydown', e => { if (e.key === 'ArrowUp') { e.preventDefault(); moveTo(i, i - 1); } if (e.key === 'ArrowDown') { e.preventDefault(); moveTo(i, i + 1); } });
      mv.addEventListener('pointerdown', e => {
        e.preventDefault(); const li = mv.closest('li'); li.classList.add('dragging'); mv.setPointerCapture(e.pointerId);
        let at = i;
        const m = ev => { const over = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.cc-shown li'); const to = [...right.children].indexOf(over); if (to >= 0 && to !== at) { right.insertBefore(li, to > at ? over.nextSibling : over); const [x] = cur.splice(at, 1); cur.splice(to, 0, x); at = to; } };
        const u = () => { mv.removeEventListener('pointermove', m); mv.removeEventListener('pointerup', u); emit(); drawRight(); drawPre(); };
        mv.addEventListener('pointermove', m); mv.addEventListener('pointerup', u);
      });
      return h('li', null, mv, logo(c.source), h('span', { class: 'trunc' }, c.label), iconButton('close', { label: 'Remove ' + c.label, size: 'sm', onClick: () => { cur = cur.filter(x => x !== id); emit(); draw(); } }));
    }));
    const draw = () => { drawPre(); drawLeft(); drawRight(); };
    q.addEventListener('input', drawLeft);
    const body = h('div', { class: 'cc' }, pre, h('div', { class: 'cc-panes' }, h('div', null, h('div', { class: 'lb-s' }, ic('search'), q), left), h('div', null, h('h4', null, 'Shown, in order'), right)), live);
    draw();
    pop = popover(btn, body, { label: 'Choose columns', placement: 'bottom-end', sheetOnPhone: true, onClose: () => { pop = null; btn.setAttribute('aria-expanded', 'false'); } });
    btn.setAttribute('aria-expanded', 'true');
    q.focus();
  };
  btn.addEventListener('click', () => pop ? pop.close(true) : open());
  btn.setShown = s => { cur = s.slice(); };
  return btn;
}

/** dataTable(spec): see spec 2.7. Returns { el, update(rows), setColumns(ids), setState('ready'|'loading'|'empty'|'error', opts), setCompare(on) }. */
export function dataTable(spec) {
  const id = spec.id || nextId('tb');
  const cols = spec.columns || [];
  const pinned = cols.filter(c => c.pinned);
  let shown = get(`table:${id}:cols`, null) || cols.filter(c => c.defaultShown !== false && !c.pinned).map(c => c.id);
  let customCols = !!get(`table:${id}:cols`, null) && !(spec.presets || []).some(p => JSON.stringify(p.columns) === JSON.stringify(shown));
  let sort = get(`table:${id}:sort`, null) || spec.sort || null;
  let rows = spec.rows || [];
  let WHOLE = new Set();   /* money columns that print whole dollars this render (rule 5) */
  let compareOn = !!spec.compare;
  let state = spec.state || 'ready', stateOpts = {};
  const open = new Set(spec.open || []);
  const dense = (spec.rowHeight || 'dense') === 'dense';
  /* zeroFlag: { test(row) -> bool, label } or a column id: rows with no result get a quiet flag beside the name */
  const zf = spec.zeroFlag;
  const zeroTest = !zf ? null : typeof zf === 'string' ? (r => r && r[zf] != null && +r[zf] === 0 && !(r.children && r.children.length)) : typeof zf.test === 'function' ? zf.test : typeof zf.key === 'string' ? (r => r && r[zf.key] != null && +r[zf.key] === 0) : null;
  const zeroLabel = (zf && zf.label) || 'No results';
  /* the name's hover tip only when the name is cut off on screen; a name shown in full gets no tip (Cole, Dec 1: hover on Google campaigns felt odd) */
  const cut = el => [el, ...el.querySelectorAll('*')].some(n => n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 1);
  const ROW = () => compareOn ? 40 : dense ? 32 : 40;

  const visCols = () => [...pinned, ...shown.map(x => cols.find(c => c.id === x)).filter(Boolean)];
  const chooser = spec.chooser === false ? null : columnChooser({ columns: cols, shown, presets: spec.presets || [], custom: customCols,
    onChange: (ids, { custom }) => { shown = ids; customCols = custom; save(`table:${id}:cols`, ids); draw(); } });

  /* saved views (name, save, switch, delete), per person per table: { name, cols, sort } */
  const viewsBtn = spec.views === false || !spec.id ? null : h('button', { type: 'button', class: 'sel md tbl-views', 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, ic('columns'), h('span', { class: 'sel-v' }, 'Views'), ic('chevron', 'sel-chev'));
  if (viewsBtn) viewsBtn.addEventListener('click', () => {
    let pop = null;
    const name = h('input', { type: 'text', placeholder: 'Name this view', 'aria-label': 'View name', maxlength: '40', class: 'cat-q' });
    const list = h('div', { class: 'menu-list' });
    const fill = () => {
      const vs = listViews(id);
      list.replaceChildren(h('div', { class: 'menu-h' }, vs.length ? 'Saved views' : 'No saved views yet'), ...vs.map(v => h('div', { class: 'view-row' },
        (() => { const b = h('button', { type: 'button', class: 'menu-i' }, h('span', null, v.name), h('small', null, v.cols.length + ' columns')); b.addEventListener('click', () => { shown = v.cols.filter(c => cols.some(x => x.id === c)); sort = v.sort; save(`table:${id}:cols`, shown); save(`table:${id}:sort`, sort); chooser && chooser.setShown(shown); draw(); live.textContent = 'View ' + v.name + ' on'; pop && pop.close(true); }); return b; })(),
        (() => { const b = h('button', { type: 'button', class: 't-tool', 'aria-label': 'Delete view ' + v.name }, ic('close')); b.addEventListener('click', () => { deleteView(id, v.name); fill(); }); return b; })())));
    };
    const saveB = h('button', { type: 'button', class: 'btn primary sm' }, 'Save view');
    const doSave = () => { const n = name.value.trim(); if (!n) return name.focus(); saveView(id, { name: n, cols: shown, sort }); name.value = ''; fill(); live.textContent = 'View ' + n + ' saved'; };
    saveB.addEventListener('click', doSave); name.addEventListener('keydown', e => { if (e.key === 'Enter') doSave(); });
    fill();
    pop = popover(viewsBtn, h('div', { class: 'views-pop' }, list, h('div', { class: 'view-save' }, name, saveB)), { label: 'Saved views', placement: 'bottom-end', sheetOnPhone: true, onClose: () => viewsBtn.setAttribute('aria-expanded', 'false') });
    viewsBtn.setAttribute('aria-expanded', 'true');
  });
  const tools = h('div', { class: 'tbl-tools' }, ...(spec.toolbar || []), h('span', { class: 'sp' }), viewsBtn, chooser);
  const note = spec.note ? h('p', { class: 'tbl-note' }, spec.note) : null;
  const wrap = h('div', { class: 'tbl-wrap' + (spec.virtual && rows.length > 200 ? ' tall' : ''), tabindex: '-1', role: 'region', 'aria-label': (spec.label || 'Table') + ', scrolls sideways' });
  /* the phone hint sits above the table, right aligned, so it never covers the total row or a last-column value */
  const el = h('div', { class: 'dtable' }, tools, note, h('div', { class: 'tbl-hint above', 'aria-hidden': 'true' }, 'Scroll for more', ic('chevron-right')), wrap);
  const live = h('div', { class: 'sr', 'aria-live': 'polite' });
  el.append(live);

  const sortRows = list => {
    if (!sort || !sort.by) return list;
    const c = cols.find(x => x.id === sort.by); if (!c) return list;
    const val = r => { const v = c.value ? c.value(r) : r[c.id]; return v == null ? null : v; };
    const dir = sort.dir === 'asc' ? 1 : -1;
    return list.slice().sort((a, b) => { const x = val(a), y = val(b); if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return (typeof x === 'string' ? x.localeCompare(y) : x - y) * dir; });
  };
  /* flatten the visible tree */
  const flat = () => {
    const out = [];
    const walk = (list, depth, parentKey) => sortRows(list).forEach(r => { const k = parentKey + '/' + r.id; out.push({ r, depth, k, has: !!(r.children && r.children.length) }); if (r.children && open.has(k)) walk(r.children, depth + 1, k); });
    walk(rows, 0, '');
    return out;
  };
  const cellOf = (c, r, depth, item) => {
    const raw = c.value ? c.value(r) : r[c.id];
    let main;
    if (c.cell) main = c.cell(r, { whole: WHOLE.has(c.id), cur: spec.currency });
    else if (raw == null) main = '';
    else main = cellText(raw, c.format || 'count', spec.currency, WHOLE.has(c.id));
    if (c.orders && c.orders(r) && raw != null && spec.onOrders) {
      /* the label carries the value whatever the cell drew (a string, or a node with a compare): the screen reader hears the number */
      const said = typeof main === 'string' ? main : cellText(raw, c.format || 'count', spec.currency, WHOLE.has(c.id)) || (main && main.textContent) || '';
      const b = h('button', { type: 'button', class: 'cell-link num', 'aria-label': `${said}, open the orders behind it` }, main);
      b.addEventListener('click', e => { e.stopPropagation(); spec.onOrders(r, c); });
      main = b;
    }
    const kids = [main];
    /* the compare under a cell: labeled ("prev" or "last year"), in the column's format and the brand's currency, under
       the same whole-dollar rule as the column (rule 5). A custom cell gets { whole, cur } as its second argument. */
    if (compareOn && c.compare) { const cp = c.compare(r); if (cp) { const word = spec.compareWord || (cp.kind === 'year' ? 'last year' : 'prev'); kids.push(h('span', { class: 'cell-cmp' }, h('span', { class: 'num' }, cp.value == null ? '' : word + ' ' + cellText(cp.value, c.format || 'count', spec.currency, WHOLE.has(c.id))), delta(cp, { format: c.format }))); } }
    return kids;
  };
  const thumbBtn = r => {
    if (r.thumb === undefined && !r.mediaType) return null;
    const b = h('button', { type: 'button', class: 'tthumb' + (r.mediaType === 'video' ? ' ad-pth' : ''), dataset: r.level === 'ad' && r.id != null ? { adid: String(r.id) } : undefined, 'aria-label': (r.mediaType === 'video' ? 'Play the video for ' : 'View the media for ') + r.name },
      r.thumb ? h('img', { src: r.thumb, alt: '', width: 24, height: 24, loading: 'lazy' }) : ic(r.mediaType === 'video' ? 'video' : 'image'));
    if (r.mediaType === 'video') b.append(h('span', { class: 'ad-play sm', 'aria-hidden': 'true' }, ic('play')));
    /* a video plays over the page (kit/admedia.js); a still opens the lightbox */
    b.addEventListener('click', e => { e.stopPropagation(); (spec.onThumb || (x => (x.mediaType === 'video' ? playAd(x) : lightbox([{ kind: 'image', url: x.full || x.thumb, poster: x.thumb, name: x.name }]))))(r); });
    return b;
  };

  let focusCell = [0, 0];
  const draw = () => {
    if (state !== 'ready') return drawState();
    const vc = visCols();
    const items = flat();
    if (!items.length) return drawState('empty');
    const thead = h('thead', null, h('tr', null, vc.map((c, ci) => {
      const sorted = sort && sort.by === c.id ? sort.dir : null;
      const inner = [c.source && logo(c.source), h('span', null, c.label), sorted && ic(sorted === 'asc' ? 'arrow-up' : 'arrow-down', 'sort-i')];
      const th = h('th', { scope: 'col', class: (c.align === 'right' || (c.format && c.format !== 'text' && !c.cell) ? 'r' : '') + (ci === 0 ? ' stick' : ''), style: c.width ? { width: c.width + 'px', minWidth: c.width + 'px' } : null, 'aria-sort': sorted ? (sorted === 'asc' ? 'ascending' : 'descending') : (c.sortable === false ? null : 'none') },
        c.sortable === false ? h('span', { class: 'th-in' }, inner) : h('button', { type: 'button', class: 'th-in th-b', tabindex: '-1' }, inner));
      const b = th.querySelector('.th-b');
      if (b) b.addEventListener('click', () => {
        sort = !sort || sort.by !== c.id ? { by: c.id, dir: 'desc' } : sort.dir === 'desc' ? { by: c.id, dir: 'asc' } : null;
        save(`table:${id}:sort`, sort); spec.onSort && spec.onSort(sort);
        live.textContent = sort ? `Sorted by ${c.label}, ${sort.dir === 'asc' ? 'ascending' : 'descending'}` : 'Sort off';
        draw(); wrap.querySelector(`thead th:nth-child(${ci + 1}) .th-b`)?.focus();
      });
      if (c.defKey && b) defined(b, c.defKey, { source: c.source ? { id: c.source } : null });
      return th;
    })));
    const virtual = spec.virtual !== false && items.length > 200;
    /* rule 5: which money columns hold $1,000 or more anywhere (every row and the total) */
    WHOLE = new Set(vc.filter(c => wholeColumn([...items.map(it => (c.value ? c.value(it.r) : it.r[c.id])), spec.total ? (c.value ? c.value(spec.total) : spec.total[c.id]) : null], c.format || 'count')).map(c => c.id));
    const tb = h('tbody');
    let slice = items, padTop = 0, padBottom = 0;
    if (virtual) {
      const rh = ROW(), viewH = wrap.clientHeight || 640, top = wrap.scrollTop;
      const start = Math.max(0, Math.floor(top / rh) - 20), end = Math.min(items.length, Math.ceil((top + viewH) / rh) + 20);
      slice = items.slice(start, end); padTop = start * rh; padBottom = (items.length - end) * rh;
    }
    if (padTop) tb.append(h('tr', { class: 'vpad', 'aria-hidden': 'true' }, h('td', { colspan: vc.length, style: { height: padTop + 'px' } })));
    slice.forEach((it, ri) => {
      const { r, depth, k, has } = it;
      const zero = zeroTest && zeroTest(r);
      /* rowClass(row): an extra class per row (the v7 tables: a paused row is quiet); none unless the page asks */
      const extra = spec.rowClass ? spec.rowClass(r) : '';
      const tr = h('tr', { class: `lvl${depth}${r.muted ? ' muted' : ''}${zero ? ' zero' : ''}${extra ? ' ' + extra : ''}`, 'aria-level': rows.some(x => x.children) ? String(depth + 1) : null, 'aria-expanded': has ? String(open.has(k)) : null, dataset: { k } });
      vc.forEach((c, ci) => {
        const right = c.align === 'right' || (c.format && c.format !== 'text' && !c.cell);
        if (ci === 0) {
          const tog = has ? h('button', { type: 'button', class: 'tree-t', tabindex: '-1', 'aria-label': (open.has(k) ? 'Collapse ' : 'Expand ') + (r.name || ''), 'aria-expanded': String(open.has(k)) }, ic('chevron-right')) : h('span', { class: 'tree-sp' });
          tog.addEventListener && has && tog.addEventListener('click', e => { e.stopPropagation(); toggle(k); });
          const name = cellOf(c, r, depth, it);
          const nm = h('span', { class: spec.wrapNames ? 'wrap2' : 'trunc' }, name);
          tr.append(h('th', { scope: 'row', class: 'stick' + (spec.wrapNames ? ' wraps' : ''), style: { '--d': depth } }, h('span', { class: 'cell-n' }, tog, thumbBtn(r), r.name ? tooltip(nm, () => (cut(nm) ? r.name : null)) : nm,
            zero ? h('span', { class: 'zflag', 'aria-label': zeroLabel }, zeroLabel) : null)));
        } else {
          const v = c.value ? c.value(r) : r[c.id];
          tr.append(h('td', { class: (right ? 'r num' : '') + (v == null && !c.cell ? ' nil' : ''), 'aria-label': v == null && !c.cell ? NONE : null }, cellOf(c, r, depth, it)));
        }
      });
      /* a click on a control inside the row (tree toggle, thumb, order cell) is that control's, not the row's */
      if (spec.onRow) tr.addEventListener('click', e => { if (e.target.closest && e.target.closest('button, a, input, [role="button"]')) return; spec.onRow(r); });
      tb.append(tr);
    });
    if (padBottom) tb.append(h('tr', { class: 'vpad', 'aria-hidden': 'true' }, h('td', { colspan: vc.length, style: { height: padBottom + 'px' } })));
    const tfoot = spec.total ? h('tfoot', null, h('tr', null, vc.map((c, ci) => ci === 0
      ? h('th', { scope: 'row', class: 'stick' }, h('span', { class: 'cell-n' }, h('span', { class: 'tree-sp' }), spec.total.name || 'Total'))
      : h('td', { class: (c.align === 'right' || (c.format && c.format !== 'text' && !c.cell)) ? 'r num' : '' }, (() => { const v = c.value ? c.value(spec.total) : spec.total[c.id]; return v == null ? '' : c.cell && c.totalCell !== false ? c.cell(spec.total, { whole: WHOLE.has(c.id), cur: spec.currency, total: true }) : cellText(v, c.format || 'count', spec.currency, WHOLE.has(c.id)); })())))) : null;
    const table = h('table', { class: 'tbl grid' + (dense ? ' dense' : ' roomy') + (compareOn ? ' cmp' : ''), role: 'grid', 'aria-label': spec.label || 'Table', 'aria-rowcount': String(items.length + 1) }, thead, tb, tfoot);
    const st = wrap.scrollTop, sl = wrap.scrollLeft;
    swap(wrap, table);
    wrap.scrollTop = st; wrap.scrollLeft = sl;
    wrap.classList.toggle('tall', virtual);
    setFocusable();
    hint();
  };
  const toggle = k => { open.has(k) ? open.delete(k) : open.add(k); draw(); const tr = wrap.querySelector(`tr[data-k="${CSS.escape(k)}"]`); tr?.querySelector('th')?.focus(); };

  /* keyboard: one tab stop, arrows move by cell, Enter opens the row, Space toggles a tree row */
  const cells = () => [...wrap.querySelectorAll('thead tr, tbody tr:not(.vpad)')].map(tr => [...tr.children]);
  const setFocusable = () => {
    const g = cells(); if (!g.length) return;
    g.flat().forEach(c => c.tabIndex = -1);
    const [r, c] = focusCell; const row = g[Math.min(r, g.length - 1)]; const cell = row && row[Math.min(c, row.length - 1)];
    if (cell) cell.tabIndex = 0;
  };
  wrap.addEventListener('keydown', e => {
    const g = cells(); const cell = e.target.closest('th, td'); if (!cell) return;
    const tr = cell.parentElement; const r = g.findIndex(row => row[0].parentElement === tr), c = [...tr.children].indexOf(cell);
    let nr = r, nc = c;
    if (e.key === 'ArrowDown') nr++; else if (e.key === 'ArrowUp') nr--; else if (e.key === 'ArrowRight') nc++; else if (e.key === 'ArrowLeft') nc--;
    else if (e.key === 'Home') nc = 0; else if (e.key === 'End') nc = g[r].length - 1;
    else if (e.key === 'Enter') {
      if (r === 0) { cell.querySelector('.th-b')?.click(); e.preventDefault(); return; }
      if (spec.onRow) { e.preventDefault(); const k = tr.dataset.k; const it = flat().find(x => x.k === k); it && spec.onRow(it.r); }
      return;
    } else if (e.key === ' ' && r > 0) { const k = tr.dataset.k; const it = flat().find(x => x.k === k); if (it && it.has) { e.preventDefault(); focusCell = [r, c]; toggle(k); } return; }
    else return;
    e.preventDefault();
    nr = Math.max(0, Math.min(g.length - 1, nr)); nc = Math.max(0, Math.min(g[nr].length - 1, nc));
    focusCell = [nr, nc]; g.flat().forEach(x => x.tabIndex = -1);
    const t = g[nr][nc]; t.tabIndex = 0; t.focus();
  });
  wrap.addEventListener('focusin', e => { const cell = e.target.closest('th, td'); if (!cell) return; const g = cells(); const r = g.findIndex(row => row.includes(cell)); if (r >= 0) focusCell = [r, g[r].indexOf(cell)]; });
  /* phone: a quiet 'scroll sideways' hint while there is more table to the right */
  const hint = () => requestAnimationFrame(() => { const more = wrap.scrollWidth > wrap.clientWidth + 4; el.classList.toggle('more-x', more && wrap.scrollLeft < 8); el.classList.toggle('scrolled-x', wrap.scrollLeft > 4); });
  wrap.addEventListener('scroll', hint, { passive: true });
  let raf = 0;
  wrap.addEventListener('scroll', () => { if (!wrap.classList.contains('tall')) return; cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); }, { passive: true });

  const drawState = (k = state) => {
    const vc = visCols();
    const thead = h('thead', null, h('tr', null, vc.map((c, ci) => h('th', { scope: 'col', class: ci === 0 ? 'stick' : (c.format && c.format !== 'text' ? 'r' : '') }, h('span', { class: 'th-in' }, c.source && srcIcon(c.source, { size: 12, key: c.key || c.id }), c.label)))));
    let body;
    if (k === 'loading') body = h('tbody', { 'aria-busy': 'true' }, Array.from({ length: 8 }, () => h('tr', null, vc.map((c, ci) => h('td', null, h('i', { class: 'sk' + (ci === 0 ? ' w70' : ' w50') }))))));
    else if (k === 'error') body = h('tbody', null, h('tr', null, h('td', { colspan: vc.length, class: 'state-cell' }, errorState(stateOpts))));
    else body = h('tbody', null, h('tr', null, h('td', { colspan: vc.length, class: 'state-cell' }, empty(stateOpts.title ? stateOpts : (spec.empty || { title: 'Nothing in this window' })))));
    swap(wrap, h('table', { class: 'tbl grid' + (dense ? ' dense' : ''), 'aria-label': spec.label || 'Table' }, thead, body));
    /* the empty or error box stays in view: as wide as the visible table, pinned to its left edge */
    const box = wrap.querySelector('.state-cell > *');
    if (box) { const fit = () => { box.style.width = Math.max(200, wrap.clientWidth - 32) + 'px'; }; fit(); requestAnimationFrame(fit); }
  };

  draw();
  return {
    el,
    update(next) { rows = next; state = 'ready'; draw(); },
    setColumns(ids) { shown = ids; save(`table:${id}:cols`, ids); chooser && chooser.setShown(ids); draw(); },
    setState(k, opts = {}) { state = k; stateOpts = opts; draw(); },
    setCompare(on) { compareOn = on; draw(); },
  };
}
