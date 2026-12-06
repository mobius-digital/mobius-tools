/* Notifications on v7 (?v7=1). One question: what is waiting on me, and in which part of the business?
   One job: answer a notice in place (notices.done through bell.js bellWrite, then the count again everywhere) or
   open the page where the rest is handled. The rows and the count are the bell's own (countOf, the badge's number).
   Three tabs (Needs you, Watching, Done today), and inside a tab the rows grouped by area: Alerts first and wide,
   the rest two across. load() is index.js's; this file only draws the bell. */

import { h, ic } from '../../kit/v7-dom.js';
import { card, btn, tabs7, stateBox, rise } from '../../kit/v7.js';
import { addStyles, toast } from '../../kit.js';
import { BUILT } from '../../router.js';
import { bellArgs, bellWrite } from '../../bell.js';
import { countOf, noticeAnswers } from '../../bell-model.js';
import { byArea, row7, rowsCss, linkBtn, rowId } from '../my-day/rows7.js';

let TAB = 'needs';
const TEAM_TABS = [{ id: 'needs', label: 'Needs you' }, { id: 'watching', label: 'Watching' }, { id: 'done', label: 'Done today' }];
const CLIENT_TABS = [{ id: 'needs', label: 'Waiting on your answer' }, { id: 'watching', label: 'With the team' }, { id: 'done', label: 'Closed in the last day' }];
const NONE = { needs: ['Nothing needs you', 'When something does, it shows here and on the bell.'], watching: ['Nothing to watch', 'Work moving without you shows here until it is done.'], done: ['Nothing ticked off yet today', 'Answered and finished rows land here for a day.'] };
const TAB_Q = { needs: 'What is waiting on me, and where?', watching: 'What is moving without me?', done: 'What got answered today?' };

function answers(r, brands, openRow) {
  const list = r.notice ? noticeAnswers(r.notice, brands, BUILT) : [];
  const out = list.map(a => (a.href ? linkBtn(a.label, a.href, { kind: a.primary ? 'yes' : '' })
    : btn(a.label, { kind: a.primary ? 'yes' : '', onClick: async e => {
      const b = e.currentTarget; b.disabled = true;
      try { await bellWrite('notices.done', a.body); toast(a.said, { tone: 'good' }); }
      catch (err) { b.disabled = false; toast('Not saved: ' + ((err && err.message) || 'try again'), { tone: 'bad' }); }
    } })));
  if (r.notice && r.detail) out.push(btn('Details', { kind: 'quiet', onClick: () => openRow(r, brands) }));
  return out.length ? out : null;
}

/* the signature: one bar the length of the list, a segment per area (Alerts in ember), each a jump to its card */
function stripOf(groups, total) {
  if (!total) return [];
  const bar = h('div', { class: 'nf7-bar', 'aria-hidden': 'true' }, groups.map(({ area, rows }) => h('span', { class: 'nf7-seg' + (area.id === 'alerts' ? ' hot' : ''), style: 'flex:' + rows.length, title: area.label }, h('b', null, String(rows.length)))));
  const keys = h('ul', { class: 'nf7-keys', 'aria-label': 'Jump to an area' }, groups.map(({ area, rows }) => h('li', null,
    h('button', { type: 'button', class: 'nf7-key' + (area.id === 'alerts' ? ' hot' : ''), onClick: () => { const c = document.getElementById('nf7-' + area.id); if (c) { c.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); const f = c.querySelector('a,button'); if (f) f.focus({ preventScroll: true }); } } },
      h('i', { 'aria-hidden': 'true' }), area.label, h('b', null, String(rows.length))))));
  return [bar, keys];
}

/** renderNotify7(el, ctx, bell, { openRow, rowWanted }) */
export function renderNotify7(el, ctx, bell, o) {
  rowsCss(); css();
  const s = bellArgs();
  const client = s.role === 'client';
  const n = countOf(bell);
  const TABS = client ? CLIENT_TABS : TEAM_TABS;
  /* each visit opens on Needs you, unless a ?row= link names a row that sits in another tab */
  const want = o.rowWanted();
  const hit = want && TABS.map(t => t.id).find(id => (bell[id] || []).some(r => rowId(r) === want));
  if (hit) TAB = hit; else if (!el.querySelector('.l7.nf7')) TAB = 'needs';  // a redraw after a write keeps the open tab
  const page = h('div', { class: 'l7 nf7' });
  const failed = !client && bell.failed && bell.failed.length ? 'Could not read: ' + bell.failed.join(', ') + '. The rest is complete.' : null;

  const ask = h('p', { class: 'nf7-ask' });
  const head = h('div', { class: 'nf7-head' },
    h('div', { class: 'nf7-count', role: 'status' }, h('b', { class: 'num' + (n ? ' hot' : '') }, String(n)), h('span', null, client ? (n === 1 ? 'waits on your answer' : 'wait on your answer') : n === 1 ? 'needs you' : 'need you')),
    h('div', { class: 'nf7-tabs' }));
  const body = h('div', { class: 'nf7-body', id: 'nf7-panel', role: 'tabpanel' });
  const strip = h('div', { class: 'nf7-strip' });
  const draw = () => {
    ask.replaceChildren(h('b', null, client && TAB === 'needs' ? 'What is waiting on your answer?' : TAB_Q[TAB]));
    const rows = bell[TAB] || [];
    /* a client reads one plain list per tab: the areas are the agency's own words */
    const groups = client ? (rows.length ? [{ area: { id: TAB === 'needs' ? 'alerts' : 'all', label: TABS.find(t => t.id === TAB).label, icon: TAB === 'done' ? 'check' : 'bell' }, rows }] : []) : byArea(rows);
    body.setAttribute('aria-labelledby', 'nf7-tab-' + TAB);
    const parts = [];
    if (failed && TAB === 'needs') parts.push(h('p', { class: 'nf7-warn' }, ic('alert'), failed));
    if (bell.error) parts.push(h('p', { class: 'nf7-warn' }, ic('alert'), bell.error));
    if (!groups.length) parts.push(stateBox({ kind: 'empty', title: NONE[TAB][0], text: NONE[TAB][1] }));
    else parts.push(h('div', { class: 'nf7-grid' }, groups.map(({ area, rows: rs }, i) => {
      const c = card({ id: 'nf7-' + area.id, title: area.label, cls: 'nf7-area' + (area.id === 'alerts' || rs.length > 4 ? ' wide' : ''),
        head: h('span', { class: 'rw7-count' + (area.id === 'alerts' && TAB === 'needs' ? ' hot' : '') }, String(rs.length)) });
      c.append(h('ul', { class: 'rw7-list' }, rs.map((r, j) => row7(r, { actions: answers(r, s.brands, o.openRow), lead: TAB === 'needs' && i === 0 && j === 0 }))));
      return rise(c, Math.min(i, 4) * 40);
    })));
    const grid = parts[parts.length - 1];
    if (grid && grid.classList && grid.classList.contains('nf7-grid')) { const n2 = [...grid.children].filter(c => !c.classList.contains('wide')); if (n2.length % 2) n2[n2.length - 1].classList.add('wide'); }
    strip.replaceChildren(...stripOf(groups, rows.length));
    body.replaceChildren(...parts);
  };
  const tabs = tabs7({ items: TABS.map(t => ({ ...t, count: (bell[t.id] || []).length })), value: TAB, label: 'Notifications', onChange: id => { TAB = id; draw(); } });
  tabs.querySelectorAll('[role=tab]').forEach(b => { b.id = 'nf7-tab-' + b.dataset.id; b.setAttribute('aria-controls', 'nf7-panel'); });
  head.lastChild.append(tabs);
  draw();
  page.append(ask, head, strip, body);
  el.replaceChildren(page);
  if (want) {
    const node = el.querySelector('[data-row="' + CSS.escape(want) + '"]');
    if (node) { node.classList.add('flash'); requestAnimationFrame(() => node.scrollIntoView({ block: 'center' })); }
  }
}

function css() {
  addStyles('notify7', `
.l7.nf7 { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; padding-top: 8px; }
.nf7-ask { margin: 0 12px; } .nf7-ask b { font-size: 16px; font-weight: 600; color: var(--ink); }
.nf7-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px 24px; padding: 0 12px; }
.nf7-count { display: grid; grid-template-columns: auto 1fr; column-gap: 12px; align-items: baseline; }
.nf7-count b { grid-row: span 2; font-size: 56px; line-height: 1; font-weight: 600; letter-spacing: -.02em; color: var(--ink); }
.nf7-count b.hot { color: var(--ember); }
.nf7-count span { font-size: 18px; font-weight: 600; color: var(--ink); }
.nf7-count small { font-size: var(--t1); color: var(--muted); }
.nf7-tabs { min-width: 0; max-width: 100%; overflow-x: auto; }
.nf7-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--gap); align-items: start; }
.nf7-area.wide { grid-column: 1 / -1; }
.nf7-area .l7-card-h { justify-content: space-between; }
.nf7-warn { margin: 0 12px; display: flex; gap: 8px; align-items: flex-start; font-size: var(--t2); color: var(--ink-2); }
.nf7-warn .ic { width: 16px; height: 16px; color: var(--ember); flex: none; margin-top: 2px; }
.nf7-strip { display: flex; flex-direction: column; gap: 10px; padding: 0 12px; }
.nf7-bar { display: flex; gap: 4px; height: 28px; }
.nf7-seg { display: flex; align-items: center; padding: 0 10px; border-radius: 8px; background: color-mix(in oklab, var(--ink) 9%, var(--surface)); min-width: 28px; overflow: hidden; }
.nf7-seg b { font: 600 var(--t1) var(--sans); font-variant-numeric: tabular-nums; color: var(--ink-2); }
.nf7-seg.hot b { color: var(--on-brand, #fff); }
.nf7-seg.hot { background: var(--ember); }
.nf7-keys { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 4px 16px; }
.nf7-key { all: unset; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; min-height: 28px; font-size: var(--t1); color: var(--ink-2); border-radius: 6px; }
.nf7-key i { width: 8px; height: 8px; border-radius: 2px; background: color-mix(in oklab, var(--ink) 18%, transparent); }
.nf7-key.hot i { background: var(--ember); }
.nf7-key b { font-weight: 600; color: var(--ink); font-variant-numeric: tabular-nums; }
.nf7-key:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
@media (hover: hover) { .nf7-key:hover { color: var(--ink); } }
@media (max-width: 1100px) { .nf7-grid { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 767px) { .nf7-count b { font-size: 44px; } .nf7-tabs { width: 100%; } .nf7-seg { padding: 0 6px; } }
`);
}
