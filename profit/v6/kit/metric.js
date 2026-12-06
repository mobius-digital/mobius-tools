/* The metric card, the metric grid and the metric sheet (spec 5.1, 5.2).
   A card takes one Metric and prints what it holds: value, source, window, as-of, compare, goal, state.
   Nothing is worked out here except the share of a breakdown row's bar and a row's change in the sheet's table. */

import { srcIcon, swap, h, ic, svgNode, put, delta, sourceBadge, sourceLine, tooltip, tabs, segmented, iconButton, button, nextId, valueText, modelName, metricModel } from '../kit.js';
import { sheet, popover } from './overlay.js';
import { sparkline, barChart, lineChart, stackedBar, legend, pointLabel } from './charts.js';
import { skeleton, empty, errorState } from './states.js';
import { hbar } from './bar.js';
import { sourceLogo, sourceName } from '../icons.js';
import { fmtValue, money, num, pct, relativeTime, NONE } from '../fmt.js';
import { isV7 } from '../look.js';
import { CATALOG } from '../defs.js';

const ok = v => v != null && isFinite(v);
/* the source icon (kit.js srcIcon): focusable, its tooltip says where the number comes from and how it is worked out */
const logo = (src, size = 14, key) => (src ? srcIcon(src, { size, key }) : null);
const defText = m => {
  const d = m.definition || (CATALOG && CATALOG[m.key]) || {};
  return [h('b', null, m.label), (d.text || d.definition) && h('span', null, d.text || d.definition), d.formula && h('span', { class: 'tip-f' }, d.formula),
    m.source && h('span', { class: 'tip-m' }, 'Source: ' + (m.source.name || sourceName(m.source.id)) + (m.attribution ? ', ' + metricModel(m) : '')),
    m.includes && h('span', { class: 'tip-m' }, m.includes), m.source && m.source.note && h('span', { class: 'tip-m' }, m.source.note)].filter(Boolean);
};
/* the new look prints no read time on a card: the top Refresh carries it (a stale source turns its dot amber) */
const foot = m => [m.window && m.window.label, !isV7() && m.asOf && relativeTime(m.asOf)].filter(Boolean).join(' · ');

/* A sparkline that draws at its box width (for the hero's 64px area chart). */
function fluidSpark(values, { goal, height }) {
  const box = h('div', { class: 'fspark', style: { height: height + 'px' } });
  let w = 0;
  const paint = () => { const nw = Math.round(box.clientWidth); if (!nw || nw === w) return; w = nw; swap(box, sparkline(values, { goal, width: nw, height })); };
  typeof ResizeObserver === 'function' ? new ResizeObserver(paint).observe(box) : setTimeout(paint);
  return box;
}

/* The goal row: a thin ember bar against the goal, with the goal's own name. */
function goalRow(m) {
  const g = m.goal;
  if (!g) return null;
  if (g.value == null) return h('div', { class: 'mgoal none' }, h('span', null, g.name || 'No goal set'));
  const share = ok(m.value) && g.value ? Math.max(0, Math.min(1, m.value / g.value)) : 0;
  const lower = (CATALOG && CATALOG[m.key] && CATALOG[m.key].better === 'down') || ['cpa', 'ncpa', 'cpl'].includes(g.measure);
  const met = ok(m.value) && (lower ? m.value <= g.value : m.value >= g.value);
  return h('div', { class: 'mgoal' + (met ? ' met' : '') },
    h('div', { class: 'meter', role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': String(g.value), 'aria-valuenow': ok(m.value) ? String(m.value) : null, 'aria-label': g.name }, h('i', { style: { transform: `scaleX(${share})` } })),
    h('span', null, g.name, met ? h('span', { class: 'sr' }, ', goal met') : ''));
}

/** metricCard(metric, { size: 'md'|'lg', spark, onOpen, hero }): one button; hover shows the definition after 350ms. */
export function metricCard(m, { size = 'md', spark = true, onOpen, hero = false, sheetOpts } = {}) {
  const st = m.state || 'ok';
  const openable = st !== 'not_connected' && st !== 'error' && st !== 'pending';
  const tag = openable ? 'button' : 'div';
  const el = h(tag, { class: `mcard ${size}${hero ? ' hero' : ''} st-${st}`, type: openable ? 'button' : null, 'aria-haspopup': openable ? 'dialog' : null, dataset: { key: m.key } });
  /* line 1: logo, the label in full (two lines at most), the change; the attribution model on its own line under it */
  const head = h('div', { class: 'mc-h' }, logo(m.source, 14, m.key), h('span', { class: 'mc-l' }, m.label), h('span', { class: 'sp' }), st === 'ok' || st === 'stale' || st === 'partial_day' ? delta(m.compare, { format: m.format }) : null);
  const attr = m.attribution ? h('div', { class: 'mc-attr' }, 'By ' + metricModel(m)) : null;
  let val;
  if (st === 'pending') val = h('div', { class: 'mc-v' }, h('i', { class: 'sk h20 w60', 'aria-hidden': 'true' }), h('span', { class: 'sr' }, 'Pending'));
  else if (st === 'not_connected') val = h('div', { class: 'mc-v quiet' }, 'Not connected');
  else if (st === 'error') val = h('div', { class: 'mc-v quiet' }, 'Could not load');
  else val = h('div', { class: 'mc-v' }, h('span', { class: 'num' }, valueText(m.value, m.format, { cur: m.currency })));
  /* the value and its sparkline share one row (the spark to the right), so a tile stays about 100px tall */
  const sparkEl = spark && m.series && m.series.length > 1 && (st === 'ok' || st === 'stale' || st === 'partial_day')
    ? (hero ? fluidSpark(m.series, { goal: m.goal && m.goal.value, height: 44 }) : h('div', { class: 'mc-s' }, sparkline(m.series, { width: 64, height: 24, label: m.label + ' trend' }))) : null;
  put(el, head, attr, h('div', { class: 'mc-row' }, val, sparkEl));
  if (st === 'partial_day') el.append(h('span', { class: 'pill brand mc-chip' }, 'So far today'));
  if (st === 'ok' || st === 'stale' || st === 'partial_day') { const g = goalRow(m); if (g) el.append(g); }
  if (m.stateNote && st !== 'ok' && !(st === 'stale' && isV7())) el.append(h('p', { class: 'mc-note' + (st === 'stale' ? ' warn' : '') }, m.stateNote));
  const f = h('div', { class: 'mc-f' + (st === 'stale' ? ' stale' : '') }, foot(m));
  if (st === 'not_connected') f.append(h('a', { class: 'linkish', href: '#/settings/connections' }, 'Connect'));
  if (st === 'error') f.append(iconButton('refresh', { label: 'Try again', size: 'sm', onClick: () => m.onRetry && m.onRetry() }));
  el.append(f);
  tooltip(el, () => defText(m));
  if (openable) el.addEventListener('click', () => onOpen ? onOpen(m, el) : metricSheet(m, sheetOpts || {}));
  return el;
}

/** metricGrid(metrics, { cols, onOpen, editable, onReorder(ids), onAdd(key) }): tiles 6 across at 1440.
    Editable: each tile has a drag handle (pointer, or Space to lift, arrows to move, Space to drop) and an
    Add metric tile opens a searchable list of the catalog. */
export function metricGrid(metrics, { cols, onOpen, editable = false, onReorder, onAdd, heroKey } = {}) {
  const grid = h('div', { class: 'mgrid' + (editable ? ' editable' : ''), style: cols ? { '--cols': cols } : null, role: editable ? 'list' : null });
  const live = h('div', { class: 'sr', 'aria-live': 'polite' });
  let order = metrics.slice(), lifted = null;
  const draw = (focusKey) => {
    swap(grid, ...order.map(m => {
      const card = metricCard(m, { onOpen, hero: m.key === heroKey });
      if (!editable) return card;
      const on = lifted === m.key;
      const handle = h('button', { type: 'button', class: 'mg-handle', dataset: { key: m.key }, 'aria-label': `Move ${m.label}. Space to lift, arrows to move, Space to drop.`, 'aria-pressed': String(on) }, ic('drag'));
      return h('div', { class: 'mg-item' + (on ? ' lifted' : ''), role: 'listitem', dataset: { key: m.key } }, card, handle);
    }), editable ? addTile() : null, live);
    if (focusKey) grid.querySelector(`.mg-handle[data-key="${CSS.escape(focusKey)}"]`)?.focus();
  };
  const commit = () => onReorder && onReorder(order.map(m => m.key));
  grid.addEventListener('keydown', e => {
    const hnd = e.target.closest && e.target.closest('.mg-handle'); if (!hnd) return;
    const key = hnd.dataset.key, at = order.findIndex(m => m.key === key), label = order[at].label;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (lifted !== key) { lifted = key; live.textContent = label + ' lifted. Use the arrow keys, then Space to drop.'; }
      else { lifted = null; commit(); live.textContent = label + ' dropped at position ' + (at + 1) + ' of ' + order.length + '.'; }
      draw(key); return;
    }
    if (e.key === 'Escape' && lifted) { lifted = null; draw(key); return; }
    if (lifted !== key) return;
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const to = at + dir;
    if (to < 0 || to >= order.length) return;
    const [x] = order.splice(at, 1); order.splice(to, 0, x);
    live.textContent = 'Position ' + (to + 1) + ' of ' + order.length;
    draw(key);
  });
  /* pointer drag on the handle */
  grid.addEventListener('pointerdown', e => {
    const hnd = e.target.closest('.mg-handle'); if (!hnd) return;
    e.preventDefault();
    const items = () => [...grid.querySelectorAll('.mg-item')];
    let from = items().indexOf(hnd.closest('.mg-item'));
    const wrap = items()[from]; wrap.classList.add('dragging');
    hnd.setPointerCapture(e.pointerId);
    const mv = ev => {
      const over = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.mg-item');
      const to = items().indexOf(over);
      if (to >= 0 && to !== from) { const el = items()[from]; grid.insertBefore(el, to > from ? over.nextSibling : over); const [x] = order.splice(from, 1); order.splice(to, 0, x); from = to; }
    };
    const up = () => { hnd.removeEventListener('pointermove', mv); hnd.removeEventListener('pointerup', up); commit(); draw(); };
    hnd.addEventListener('pointermove', mv); hnd.addEventListener('pointerup', up);
  });
  function addTile() {
    const b = h('button', { type: 'button', class: 'mg-add' }, ic('plus'), h('span', null, 'Add metric'));
    b.addEventListener('click', () => {
      const shown = new Set(order.map(m => m.key));
      const list = h('div', { class: 'lb', role: 'listbox', 'aria-label': 'Metrics' });
      const inp = h('input', { class: 'inp sm', type: 'search', placeholder: 'Search metrics', 'aria-label': 'Search metrics', autocomplete: 'off' });
      const fill = () => {
        const q = inp.value.trim().toLowerCase();
        swap(list, ...Object.values(CATALOG || {}).filter(d => !shown.has(d.key) && (!q || (d.label + ' ' + (d.definition || '')).toLowerCase().includes(q))).slice(0, 40)
          .map(d => { const o = h('button', { type: 'button', class: 'opt', role: 'option' }, h('span', { class: 'opt-t' }, h('span', null, d.label), d.definition && h('span', { class: 'opt-n' }, d.definition))); o.addEventListener('click', () => { pop.close(true); onAdd && onAdd(d.key); }); return o; }));
        if (!list.children.length) list.append(h('div', { class: 'lb-none' }, 'Nothing matches'));
      };
      inp.addEventListener('input', fill);
      const pop = popover(b, h('div', { class: 'lb-wrap wide' }, h('div', { class: 'lb-s' }, ic('search'), inp), list), { label: 'Add metric', sheetOnPhone: true });
      fill(); inp.focus();
    });
    return b;
  }
  draw();
  grid.setMetrics = ms => { order = ms.slice(); draw(); };
  return grid;
}

/* ---------- the sheet ---------- */
const CMP = [{ id: 'none', label: 'None' }, { id: 'previous', label: 'Previous period' }, { id: 'year', label: 'Previous year' }];
/* one partial day (Today) compares with the same hours yesterday, never a whole previous period */
const sameHours = w => !!w && (w.preset === 'today' || (w.partial && w.days === 1));
const cmpName = (kind, w) => (kind === 'year' ? 'Previous year' : sameHours(w) ? 'Same hours yesterday' : 'Previous period');
/* A sum goal (sales, spend) is for the whole window; a by-day chart draws it per day. Ratios draw as they are. */
function dayGoal(m, series) {
  const g = m.goal;
  if (!g || g.value == null) return null;
  if (!['sales', 'spend'].includes(g.measure) || !series || series.length < 2) return g;
  const days = (m.window && m.window.days) || series.length;
  const v = g.value / days;
  return { ...g, value: v, name: 'Day goal ' + valueText(v, m.format, { cur: m.currency }) };
}

/** metricSheet(metric, { loadSeries(kind), loadBreakdown(), loadOrders(), onClose }): Bars, Comparison,
    Breakdown, Orders. A tab with no data and no loader is not drawn. Returns { close }. */
export function metricSheet(m, { loadSeries, loadBreakdown, loadOrders, onClose, tab } = {}) {
  let series = m.series, compareSeries = m.compareSeries, cmpKind = m.compare ? m.compare.kind : 'none';
  const T = [];
  if (series && series.length) T.push({ id: 'bars', label: 'Bars' }, { id: 'cmp', label: 'Comparison' });
  if (m.breakdown || loadBreakdown) T.push({ id: 'brk', label: 'Breakdown' });
  if (m.ordersRoute || loadOrders) T.push({ id: 'orders', label: 'Orders' });
  const panels = {};
  const panelId = nextId('mp');
  const holder = h('div', { class: 'ms-panels' });
  let cur = tab && T.some(t => t.id === tab) ? tab : (T[0] && T[0].id);
  const tabBar = tabs(T, cur, id => show(id), { label: m.label + ' views', controls: panelId });
  const show = id => {
    cur = id;
    Object.entries(panels).forEach(([k, p]) => { p.hidden = k !== id; });
    if (!panels[id]) { panels[id] = h('div', { class: 'ms-panel', role: 'tabpanel', id: panelId + '-' + id, 'aria-labelledby': panelId + '-' + id }); holder.append(panels[id]); fill(id); }
    tabBar.set(id);
  };
  const fill = id => {
    const p = panels[id];
    if (id === 'bars') swap(p, barsTab());
    if (id === 'cmp') swap(p, cmpTab());
    if (id === 'brk') {
      if (m.breakdown) swap(p, breakdownTab(m, m.breakdown));
      else { swap(p, skeleton('row', 5)); loadBreakdown().then(b => swap(p, b ? breakdownTab(m, b) : empty({ title: 'No breakdown for this number' })), e => swap(p, errorState({ text: String(e.message || e), onRetry: () => fill(id) }))); }
    }
    if (id === 'orders') {
      swap(p, skeleton('row', 8));
      (loadOrders ? loadOrders() : Promise.resolve(null)).then(r => swap(p, r ? ordersTab(r, m) : empty({ title: 'No orders listed', text: 'Orders can only be listed for attributed results.' })), e => swap(p, errorState({ text: String(e.message || e), onRetry: () => fill(id) })));
    }
  };
  const cmpValue = () => m.compare && m.compare.kind === cmpKind ? m.compare.value : null;
  const barsTab = () => h('div', { class: 'ms-bars' },
    h('div', { class: 'ms-pair' },
      h('div', null, h('span', { class: 'ms-k' }, m.window ? m.window.dates : 'Now'), h('b', { class: 'num' }, valueText(m.value, m.format, { cur: m.currency }))),
      cmpKind !== 'none' && h('div', { class: 'ms-then' }, h('span', { class: 'ms-k' }, m.compare && m.compare.window ? m.compare.window.dates : 'Compare'), h('b', { class: 'num muted' }, valueText(cmpValue(), m.format, { cur: m.currency })))),
    barChart({ series, compareSeries: cmpKind !== 'none' ? compareSeries : null, format: m.format, goal: dayGoal(m, series), height: 220, name: m.label, compareName: cmpName(cmpKind, m.window) }),
    legend([{ label: m.label, kind: 'brand' }, cmpKind !== 'none' && { label: 'Dashed: ' + cmpName(cmpKind, m.window), kind: 'cmp' }, dayGoal(m, series) && { label: dayGoal(m, series).name, kind: 'goal' }].filter(Boolean)));
  const cmpTab = () => {
    if (cmpKind === 'none' || !compareSeries) return h('div', null, lineChart({ series, format: m.format, goal: dayGoal(m, series), height: 220, name: m.label }), h('p', { class: 'muted ms-hint' }, 'Pick Previous period or Previous year above to lay the two periods over each other.'));
    const rows = series.map((p, i) => { const then = compareSeries[i] ? compareSeries[i].value : null; return { p, now: p.value, then, ch: ok(p.value) && ok(then) && then !== 0 ? (p.value - then) / Math.abs(then) : null }; });
    return h('div', null,
      lineChart({ series, compareSeries, format: m.format, height: 220, name: m.label, compareName: cmpName(cmpKind, m.window) }),
      legend([{ label: m.window ? m.window.dates : 'Now', kind: 'brand' }, { label: m.compare && m.compare.window ? m.compare.window.dates : 'Then', kind: 'cmp' }]),
      h('div', { class: 'tscroll' }, h('table', { class: 'tbl dense' },
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Date'), h('th', { scope: 'col', class: 'r' }, 'Now'), h('th', { scope: 'col', class: 'r' }, 'Then'), h('th', { scope: 'col', class: 'r' }, 'Change'))),
        h('tbody', null, rows.map(r => h('tr', null, h('td', null, pointLabel(r.p)), h('td', { class: 'r num' }, valueText(r.now, m.format)), h('td', { class: 'r num muted' }, valueText(r.then, m.format)),
          h('td', { class: 'r num ' + (r.ch == null ? '' : r.ch >= 0 ? 'up' : 'down') }, r.ch == null ? h('span', { class: 'sr' }, NONE) : pct(r.ch, { signed: true, digits: Math.abs(r.ch) < 0.1 ? 1 : 0 }))))))));
  };
  const valueBox = h('div', { class: 'ms-v' });
  const drawHead = () => swap(valueBox, h('b', { class: 'num' }, valueText(m.value, m.format, { cur: m.currency })), delta(m.compare && cmpKind !== 'none' ? m.compare : null, { format: m.format }));
  drawHead();
  const cmpCtl = segmented(CMP.map(c => (c.id === 'previous' ? { ...c, label: cmpName('previous', m.window) } : c)), cmpKind, async kind => {
    cmpKind = kind;
    if (kind !== 'none' && loadSeries) {
      try { const r = await loadSeries(kind); series = r.series || series; compareSeries = r.compareSeries; if (r.compare) m = { ...m, compare: r.compare }; } catch { compareSeries = null; }
    }
    if (kind === 'none') compareSeries = m.compareSeries;
    drawHead();
    ['bars', 'cmp'].forEach(id => panels[id] && fill(id));
  }, { label: 'Compare with', size: 'sm' });
  const head = h('div', { class: 'ms-head' }, h('div', { class: 'ms-src' }, sourceBadge(m.source, { label: true }), m.attribution && h('span', { class: 'pill quiet' }, metricModel(m))), valueBox, h('p', { class: 'ms-w muted' }, [m.window && (m.window.label + ', ' + m.window.dates), m.asOf && 'updated ' + relativeTime(m.asOf)].filter(Boolean).join(' · ')));
  const body = h('div', { class: 'msheet' }, head, series && series.length ? h('div', { class: 'ms-cmp' }, h('span', { class: 'muted' }, 'Compare'), cmpCtl) : null, T.length ? tabBar : null, holder,
    !T.length && empty({ title: 'No detail for this number', text: 'This number has no day by day series, breakdown or orders yet.' }));
  const api = sheet({ title: m.label, body, width: 560, onClose });
  if (cur) show(cur);
  return api;
}

/* Breakdown: rows that add up to the value, each with its share bar and source; rows with children expand. */
function breakdownTab(m, b) {
  if (b.kind === 'formula') {
    const parts = b.rows;
    return h('div', { class: 'formula' },
      parts.map((r, i) => [i > 0 && h('div', { class: 'f-op', 'aria-hidden': 'true' }, r.op || '÷'), h('div', { class: 'f-part' }, logo(r.source, 16), h('span', null, r.label), h('span', { class: 'sp' }), h('b', { class: 'num' }, valueText(r.value, r.format || m.format)))]),
      h('div', { class: 'f-op', 'aria-hidden': 'true' }, '='),
      h('div', { class: 'f-part total' }, logo(m.source, 16), h('span', null, m.label), h('span', { class: 'sp' }), h('b', { class: 'num' }, valueText(m.value, m.format))),
      h('p', { class: 'muted ms-hint' }, parts.map(r => r.label).join(' ÷ ')));
  }
  const tb = h('tbody');
  const addRows = (rows, depth, parentOpen = true, parentKey = '') => rows.forEach((r, i) => {
    const key = parentKey + '/' + (r.id || i);
    const has = r.children && r.children.length;
    const btn = has ? h('button', { type: 'button', class: 'tree-t', 'aria-expanded': 'false', 'aria-label': 'Show parts of ' + r.label }, ic('chevron-right')) : h('span', { class: 'tree-sp' });
    const tr = h('tr', { class: 'd' + depth + (r.negative ? ' neg' : ''), dataset: { key, parent: parentKey }, hidden: parentOpen ? null : true },
      h('th', { scope: 'row', style: { '--d': depth } }, h('span', { class: 'cell-n' }, btn, logo(r.source), h('span', { class: 'trunc' }, r.label))),
      h('td', { class: 'r num' }, r.negative ? '−' + valueText(Math.abs(r.value), r.format || m.format) : valueText(r.value, r.format || m.format)),
      h('td', { class: 'share' }, ok(r.share) ? h('span', { class: 'share-w' }, hbar({ value: Math.abs(r.share), max: 1, height: 6 }), h('span', { class: 'num muted' }, pct(Math.abs(r.share)))) : ''));
    tb.append(tr);
    if (has) {
      btn.addEventListener('click', () => {
        const open = btn.getAttribute('aria-expanded') !== 'true';
        btn.setAttribute('aria-expanded', String(open));
        const hideAll = pk => tb.querySelectorAll(`tr[data-parent="${CSS.escape(pk)}"]`).forEach(c => { c.hidden = true; const b2 = c.querySelector('.tree-t'); if (b2) { b2.setAttribute('aria-expanded', 'false'); hideAll(c.dataset.key); } });
        if (open) tb.querySelectorAll(`tr[data-parent="${CSS.escape(key)}"]`).forEach(c => { c.hidden = false; }); else hideAll(key);
      });
      addRows(r.children, depth + 1, false, key);
    }
  });
  addRows(b.rows, 0);
  return h('div', null,
    stackedBar({ rows: b.rows.filter(r => !r.negative).map(r => ({ id: r.source && r.source.id, label: r.label, value: r.value })), format: m.format, height: 12, label: m.label + ' by part', legend: true }),
    h('div', { class: 'tscroll' }, h('table', { class: 'tbl dense brk' },
      h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Part'), h('th', { scope: 'col', class: 'r' }, 'Value'), h('th', { scope: 'col' }, 'Share'))),
      tb,
      h('tfoot', null, h('tr', null, h('th', { scope: 'row' }, 'Total'), h('td', { class: 'r num' }, valueText(b.total != null ? b.total : m.value, m.format)), h('td', null, ''))))));
}

/* The model= values the orders route answers with (hub.js MODELS). */
const USED_LABEL = { lastPlatformClick: 'Last click', fullFirstClick: 'First click', fullLastClick: 'Last click, any channel', linear: 'Linear', linearAll: 'Linear, all channels', platform: 'the platform count' };
/* Orders: from the newest 300 touches behind the number. */
function ordersTab(r, m) {
  const list = r.orders || [];
  const sum = r.total != null ? r.total : null;
  return h('div', null,
    /* one line on the model: the server's note when it swapped models, else the model the list is under */
    r.note ? h('p', { class: 'ms-note' }, ic('info'), h('span', null, r.note)) : r.modelUsed && h('p', { class: 'muted ms-hint' }, 'Listed under ' + (USED_LABEL[r.modelUsed] || r.modelUsed)),
    list.length ? h('div', { class: 'tscroll' }, h('table', { class: 'tbl dense orders' },
      h('thead', null, h('tr', null, ['Order', 'Date', 'Customer', 'Total', 'Ads touched'].map((t, i) => h('th', { scope: 'col', class: i === 3 ? 'r' : null }, t)))),
      h('tbody', null, list.map(o => h('tr', null,
        h('td', { class: 'mono' }, o.id),
        h('td', null, pointLabel({ date: o.date })),
        h('td', null, h('span', { class: 'pill ' + (o.isNew ? 'brand' : 'quiet') }, o.isNew ? 'New' : 'Returning')),
        h('td', { class: 'r num' }, money(o.total)),
        h('td', { class: 'ads' }, (o.ads || []).length ? tooltip(h('span', { class: 'trunc' }, o.ads.join(', ')), o.ads.join(', ')) : h('span', { class: 'muted' }, isV7() ? 'No ads' : 'None'))))),
      h('tfoot', null, h('tr', null, h('th', { scope: 'row', colspan: '3' }, num(list.length) + ' orders' + (r.newCustomers != null ? ', ' + num(r.newCustomers) + ' new' : '')), h('td', { class: 'r num' }, money(sum)), h('td', null, ''))))) : empty({ title: 'No orders in this window' }),
    r.capped && h('p', { class: 'muted ms-hint' }, 'From the newest 300 touches. More orders are behind this number.'));
}
