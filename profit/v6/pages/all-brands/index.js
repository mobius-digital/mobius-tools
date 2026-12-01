/* Agency > All brands: every brand side by side, worst first. Store sales today and the last 7 days, ad spend for
   the last 7 days, Store MER for the last 7 days against the brand's goal (the goal rail: the tick sits at the same
   place on every row), whether the store is connected, what waits on a yes (links to Approvals for that brand) and
   the changes made in the last 7 days (links to the agency Changes page). A totals strip on top. A row opens the
   brand's Home. Numbers come from metrics.js, so each row equals that brand's Home. No writes. */

import { h, put, swap, statusDot, empty, errorState } from '../../kit.js';
import { numText } from '../../kit/number.js';
import { canOpen } from '../approvals/model.js';
import { brandRows, totalsOf } from './model.js';
import { loadAllBrands } from './reads.js';
import { style } from './style.js';

import { NONE } from '../../fmt.js';
const money = v => (v == null ? NONE : numText(v, 'money'));
const x = v => (v == null ? NONE : numText(v, 'ratio'));
const fig = m => (m && m.value != null && m.state !== 'error' && m.state !== 'not_connected' ? numText(m.value, m.format, { cur: m.currency }) : null);
const cellOf = (m, title) => { const t = fig(m); return t != null ? t : h('span', { class: 'ab-q', title: (m && m.stateNote) || title || null }, m && m.state === 'not_connected' ? 'Not connected' : 'Not synced'); };

function rail(r) {
  const g = r.goal && r.goal.value;
  if (r.mer == null || !g) return null;
  const max = g * 1.6, w = Math.max(2, Math.min(100, (r.mer / max) * 100));
  return h('span', { class: 'ab-rail', role: 'img', 'aria-label': 'Store MER ' + x(r.mer) + ' against a goal of ' + x(g) },
    h('i', { class: r.mer < g ? 'under' : null, style: { width: w + '%' } }), h('b', { title: r.goal.name || 'Goal' }));
}
function merCell(r) {
  return h('span', { class: 'ab-mer' }, h('span', null, r.mer != null ? x(r.mer) : cellOf(r.metrics.mer),
    r.goal ? h('span', { class: 'ab-st' }, ' goal ' + x(r.goal.value)) : null), rail(r));
}
const countLink = (n, href, word) => h('a', { class: 'ab-link' + (n ? '' : ' zero'), href, onClick: e => e.stopPropagation(), 'aria-label': n + ' ' + word }, String(n));

function render(el, ctx, d) {
  style();
  ctx.setHead({ title: 'All brands' });
  if (!d || d.refused) return put(el, empty({ title: 'The team\'s page', text: 'All brands is for the team.', icon: 'lock' }));
  const rows = brandRows(d.list, { waiting: d.waiting, changes: d.changes });
  if (!rows.length) return put(el, empty({ title: 'No brands yet', text: 'Brands show here once they are connected.' }));
  const t = totalsOf(rows);
  const wk = d.week ? d.week.dates : 'Last 7 days';
  const strip = h('div', { class: 'ab-strip' },
    h('div', { class: 'ab-fig' }, h('span', { class: 'l' }, 'Store sales today'), h('span', { class: 'v' }, money(t.salesToday)), h('span', { class: 's' }, t.brands + ' brands, so far today')),
    h('div', { class: 'ab-fig' }, h('span', { class: 'l' }, 'Store sales, last 7 days'), h('span', { class: 'v' }, money(t.salesWeek)), h('span', { class: 's' }, wk)),
    h('div', { class: 'ab-fig' }, h('span', { class: 'l' }, 'Ad spend, last 7 days'), h('span', { class: 'v' }, money(t.spend)), h('span', { class: 's' }, 'Each platform')),
    h('div', { class: 'ab-fig' }, h('span', { class: 'l' }, 'Store MER, last 7 days'), h('span', { class: 'v' }, x(t.mer)), h('span', { class: 's' }, t.under ? t.under + (t.under === 1 ? ' brand under goal' : ' brands under goal') : 'no brand under goal')),
    h('a', { class: 'ab-fig', href: t.waitingHref }, h('span', { class: 'l' }, 'Waiting on a yes'), h('span', { class: 'v' }, String(t.waiting)), h('span', { class: 's' }, 'Open Approvals')),
    h('a', { class: 'ab-fig', href: t.changesHref }, h('span', { class: 'l' }, 'Changes, last 7 days'), h('span', { class: 'v' }, String(t.changes)), h('span', { class: 's' }, 'Open Changes')));
  const name = r => h('a', { class: 'ab-name', href: r.href }, h('i', { class: 'ab-sw', style: { '--dot': r.color || 'var(--faint)' } }), h('span', null, r.name));
  const status = r => statusDot(r.status.tone, r.status.text + (r.handsOff ? ', hands off' : ''));
  const table = h('table', { class: 'ab-t' },
    h('thead', null, h('tr', null, ['Brand', 'Status', 'Sales today', 'Sales 7 days', 'Ad spend 7 days', 'Store MER 7 days', 'Waiting', 'Changes'].map((c, i) => h('th', { scope: 'col', class: i < 2 ? 'l' : null, style: i === 1 ? { textAlign: 'left' } : null }, c)))),
    h('tbody', null, rows.map(r => h('tr', { onClick: e => { if (!e.target.closest('a')) location.hash = r.href; } },
      h('td', null, name(r)), h('td', { class: 'l' }, status(r)),
      h('td', null, cellOf(r.metrics.today)), h('td', null, cellOf(r.metrics.week)), h('td', null, cellOf(r.metrics.spend)),
      h('td', null, merCell(r)), h('td', null, countLink(r.waiting, r.waitingHref, 'waiting')), h('td', null, countLink(r.changes, r.changesHref, 'changes'))))),
    h('tfoot', null, h('tr', null, h('td', null, 'All ' + t.brands + ' brands'), h('td', { class: 'l' }, ''), h('td', null, money(t.salesToday)), h('td', null, money(t.salesWeek)), h('td', null, money(t.spend)), h('td', null, x(t.mer)),
      h('td', null, countLink(t.waiting, t.waitingHref, 'waiting')), h('td', null, countLink(t.changes, t.changesHref, 'changes')))));
  const list = h('div', { class: 'ab-list' }, rows.map(r => h('a', { class: 'ab-item', href: r.href },
    h('div', { class: 'ab-item-h' }, h('i', { class: 'ab-sw', style: { '--dot': r.color || 'var(--faint)' } }), h('b', null, r.name), status(r)),
    h('div', { class: 'ab-figs' },
      h('span', null, h('small', null, 'Sales today'), h('b', null, cellOf(r.metrics.today))),
      h('span', null, h('small', null, 'Sales 7 days'), h('b', null, cellOf(r.metrics.week))),
      h('span', null, h('small', null, 'Ad spend 7 days'), h('b', null, cellOf(r.metrics.spend))),
      h('span', null, h('small', null, 'Store MER 7 days'), h('b', null, r.mer != null ? x(r.mer) + (r.goal ? ' (goal ' + x(r.goal.value) + ')' : '') : cellOf(r.metrics.mer))),
      h('span', null, h('small', null, 'Waiting'), h('b', null, countLink(r.waiting, r.waitingHref, 'waiting'))),
      h('span', null, h('small', null, 'Changes 7 days'), h('b', null, countLink(r.changes, r.changesHref, 'changes')))))));
  put(el, h('div', { class: 'ab' }, strip,
    d.failed && d.failed.length ? h('p', { class: 'ab-warn' }, 'Not read just now: ' + d.failed.join(', ') + '. Those counts show 0.') : null,
    h('section', { class: 'ab-card' }, h('header', null, h('h3', null, 'Every brand'), h('p', null, 'Worst first: not connected, then furthest under its MER goal. Store MER is store sales over all ad spend, ' + wk + '.')),
      h('div', { class: 'ab-scroll' }, table), list)));
}

export default {
  title: 'All brands',
  controls: [],
  async load(ctx) {
    if (!canOpen(ctx.session)) return { refused: true };
    return loadAllBrands(ctx.session.brands);
  },
  render(el, ctx, d) {
    try { render(el, ctx, d); } catch (e) { swap(el, errorState({ title: 'Could not draw All brands', text: (e && e.message) || '' })); }
  },
};
