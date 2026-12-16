/* The bell's rows on v7, shared by My day and Notifications (?v7=1): one row part, the area each row belongs to,
   and the page CSS. The rows are the bell's own (bell-model.js bellFrom), so the counts match the badge. Pure
   helpers (areaOf, byArea, byBrand) carry no DOM and are tested in tests/rows7.mjs. */

import { h, ic } from '../../kit/v7-dom.js';
import { dayShort } from '../../kit/v7.js';
import { addStyles } from '../../kit.js';

/* the parts of the business a row can come from, in the order a person handles them */
export const AREAS = [
  { id: 'alerts', label: 'Alerts', icon: 'alert' },
  { id: 'ads', label: 'Ads', icon: 'grid' },
  { id: 'creative', label: 'Creative', icon: 'image' },
  { id: 'reports', label: 'Reports and sends', icon: 'report' },
  { id: 'clients', label: 'Clients', icon: 'users' },
  { id: 'meetings', label: 'Calls and check-ins', icon: 'calendar' },
  { id: 'tasks', label: 'Tasks', icon: 'check' },
  { id: 'slack', label: 'Slack', icon: 'send' },
  { id: 'setup', label: 'New clients and connections', icon: 'plug' },
  { id: 'automations', label: 'Automations', icon: 'bolt' },
  { id: 'other', label: 'Other', icon: 'more' },
];
const SRC = r => (r.item && r.item.source) || (r.items ? 'task' : '') || '';
/** The area of one bell row. */
export function areaOf(r) {
  if (!r) return 'other';
  if (r.urgent) return 'alerts';
  if (r.request) return 'clients';
  const k = r.kind || '', s = SRC(r);
  if (k === 'calls' || k === 'war') return 'ads';
  if (k === 'review' || k === 'load' || k === 'creators' || k === 'comments' || s === 'card') return 'creative';
  if (k === 'send') return 'reports';
  if (k === 'requests') return 'clients';
  if (s === 'slack') return 'slack';
  if (s === 'onboard' || k === 'newmeta' || k === 'connect') return 'setup';
  if (s === 'call' || k === 'checkin' || k === 'weekplan') return 'meetings';
  if (s === 'task' || s === 'tasks' || k === 'dates') return 'tasks';
  if (r.notice) return 'automations';
  return 'other';
}
/** [{ area, rows }] in AREAS order, empty areas left out. */
export function byArea(rows) {
  const m = new Map();
  for (const r of rows || []) { const a = areaOf(r); (m.get(a) || m.set(a, []).get(a)).push(r); }
  return AREAS.filter(a => m.has(a.id)).map(a => ({ area: a, rows: m.get(a.id) }));
}
/** [{ brand, rows }]: one group per brand name in the order first seen, rows with no brand last as "Across brands". */
export function byBrand(rows) {
  const m = new Map();
  for (const r of rows || []) { const b = r.brand || ''; (m.get(b) || m.set(b, []).get(b)).push(r); }
  /* first-seen order keeps the bell's own order (alerts first); only the rows with no brand move to the end */
  return [...m].sort((a, b) => (a[0] ? 0 : 1) - (b[0] ? 0 : 1)).map(([brand, rs]) => ({ brand: brand || 'Across brands', none: !brand, rows: rs }));
}

/** "2026-12-08" -> "Tue, Dec 8" (the kit's dayShort); anything else as written. */
export const dueWords = v => dayShort(v);
/** The id a ?row= link names: the notice, else the request or message id. */
export const rowId = r => String((r && ((r.notice && r.notice.id) || (r.request && r.request.id) || r.id)) || '');
const plain = t => [].concat(t || '').map(p => (p && typeof p === 'object' ? p.b : p)).join('');
/** An action link in the v7 button look. */
export const linkBtn = (label, href, { kind = '', out = false } = {}) => {
  const a = h('a', { class: 'l7-btn' + (kind ? ' ' + kind : ''), href }, h('span', null, label));
  if (out || /^https?:/.test(href || '')) { a.target = '_blank'; a.rel = 'noopener'; }
  return a;
};
/** One row: a mark, the words, brand · from · when, and its actions (or its own Open link). */
/* slot: every row keeps the same icon slot (its area's icon when nothing more urgent), so the words line up */
export function row7(r, { actions = null, hideBrand = false, lead = false, slot = false, tight = false } = {}) {
  const late = r.when === 'late' || /late$/.test(r.when || '');
  const meta = [!hideBrand && r.brand ? h('b', null, r.brand) : null, r.by || null, r.when ? h('span', { class: late ? 'late' : '' }, String(r.when).replace(/\d{4}-\d\d-\d\d/, dueWords)) : null].filter(Boolean);
  const go = actions && actions.length ? actions : r.btn && r.btn.href ? [linkBtn(r.btn.label || 'Open', r.btn.href, { kind: lead && r.btn.primary ? 'yes' : '', out: r.btn.out })] : [];
  /* a mark only where it says something: an alert, a late row, an automation */
  const mark = r.urgent ? 'alert' : late ? 'clock' : r.notice ? 'bolt' : slot ? (AREAS.find(a => a.id === areaOf(r)) || AREAS[AREAS.length - 1]).icon : null;
  return h('li', { class: 'rw7' + (tight ? ' tight' : '') + (r.urgent ? ' urgent' : '') + (late ? ' late' : '') + (mark ? '' : ' nomark'), dataset: { row: rowId(r) } },
    mark ? h('span', { class: 'rw7-mark', 'aria-hidden': 'true' }, ic(mark)) : null,
    h('div', { class: 'rw7-t' }, h('p', null, plain(r.text)),
      meta.length ? h('div', { class: 'rw7-m' }, ...meta.map(x => (typeof x === 'string' ? h('span', null, x) : x))) : null,
      r.items ? h('ul', { class: 'rw7-sub' }, r.items.map(it => h('li', null, it.text, it.brand ? h('small', null, it.brand) : null))) : null),
    go.length ? h('div', { class: 'rw7-go' }, ...go) : null);
}

export function rowsCss() {
  addStyles('rows7', `
.rw7-list { list-style: none; margin: 0; padding: 0 12px; display: flex; flex-direction: column; }
.rw7 { display: grid; grid-template-columns: 32px minmax(0, 1fr) auto; gap: 12px; align-items: start; padding: 14px 0; border-top: 1px solid var(--line); }
.rw7:first-child { border-top: 0; }
.rw7-mark { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 10px; background: var(--surface-2); color: var(--ink-2); }
.rw7-mark .ic { width: 16px; height: 16px; }
.rw7.urgent .rw7-mark { background: color-mix(in oklab, var(--bad) 16%, var(--surface)); color: var(--bad); }
.rw7.late .rw7-mark { background: color-mix(in oklab, var(--bad) 14%, var(--surface)); color: var(--bad); }
.rw7-t { min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.rw7-t p { margin: 0; font-size: 15px; line-height: 1.45; color: var(--ink); overflow-wrap: anywhere; }
.rw7-m { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 14px; font-size: var(--t1); color: var(--muted); }
.rw7-m b { color: var(--ink-2); font-weight: 600; }
.rw7-m > * { white-space: nowrap; }
.rw7.nomark { grid-template-columns: minmax(0, 1fr) auto; }
.rw7-m .late { color: var(--bad); font-weight: 600; }
.rw7-sub { margin: 4px 0 0; padding-left: 16px; display: flex; flex-direction: column; gap: 4px; font-size: var(--t2); color: var(--ink-2); }
.rw7-sub small { margin-left: 8px; color: var(--muted); font-size: var(--t1); }
.rw7-go { display: flex; flex-wrap: nowrap; gap: 8px; justify-content: flex-end; }
.rw7-go .l7-btn { min-height: 40px; }
.rw7.flash { animation: rw7flash 1.6s ease 1; border-radius: 12px; }
@keyframes rw7flash { 0%, 40% { background: color-mix(in oklab, var(--ember) 14%, transparent); } 100% { background: transparent; } }
.rw7-none { margin: 0; padding: 4px 12px 12px; font-size: var(--t2); color: var(--muted); }
.rw7-count { display: inline-grid; place-items: center; min-width: 26px; height: 24px; padding: 0 8px; border-radius: var(--pill); background: var(--surface-2); font: 600 var(--t1) var(--sans); color: var(--ink-2); }
.rw7-count.hot { background: var(--ember); color: var(--on-brand, #fff); }
@media (max-width: 767px) {
  /* the action stays on the title line, compact, so a phone list is half as long */
  .rw7 { gap: 10px; padding: 12px 0; }
  .rw7-go .l7-btn { min-height: 36px; height: 36px; padding: 0 12px; font-size: var(--t1); }
  .rw7-t p { font-size: var(--t2); }
  /* several full buttons (Notifications' quick answers) still go under the words; a tight row keeps them beside */
  .rw7:not(.tight):has(.rw7-go > :nth-child(2)) { grid-template-columns: 32px minmax(0, 1fr); }
  .rw7:not(.tight):has(.rw7-go > :nth-child(2)) .rw7-go { grid-column: 2; justify-content: flex-start; flex-wrap: wrap; }
  .rw7.nomark:not(.tight):has(.rw7-go > :nth-child(2)) { grid-template-columns: minmax(0, 1fr); }
  .rw7.nomark:not(.tight):has(.rw7-go > :nth-child(2)) .rw7-go { grid-column: 1; }
}
`);
}
