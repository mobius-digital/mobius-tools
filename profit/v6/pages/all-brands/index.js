/* Agency > All brands: every brand side by side, worst first. Store sales today and the last 7 days, ad spend for
   the last 7 days, Store MER for the last 7 days against the brand's goal (the goal rail: the tick sits at the same
   place on every row), whether the store is connected, what waits on a yes (links to Approvals for that brand) and
   the changes made in the last 7 days (links to the agency Changes page). A totals strip on top. A row opens the
   brand's Home. Numbers come from metrics.js, so each row equals that brand's Home. No writes. */

import { h, put, swap, statusDot, empty, errorState } from '../../kit.js';
import { numText } from '../../kit/number.js';
import { canOpen } from '../approvals/model.js';
import { brandRows, unread, changesHref, totalsOf, todayUnread, otherSpendLine } from './model.js';
import { approvalsHref } from '../approvals/model.js';
import { relativeTime } from '../../fmt.js';
import { loadAllBrands } from './reads.js';
import { style } from './style.js';
import { isV7 } from '../../look.js';
import { renderAllBrandsV7 } from './index7.js';

import { NONE } from '../../fmt.js';
const x = v => (v == null ? NONE : numText(v, 'ratio'));
const fig = m => (m && m.value != null && m.state !== 'error' && m.state !== 'not_connected' ? numText(m.value, m.format, { cur: m.currency }) : null);
const cellOf = (m, title) => { const t = fig(m); return t != null ? t : h('span', { class: 'ab-q', title: (m && m.stateNote) || title || null }, m && m.state === 'not_connected' ? 'Not connected' : 'Not synced'); };

function rail(r) {
  const g = r.goal && r.goal.value;
  if (r.mer == null || !g) return null;
  const max = g * 1.6, w = Math.max(2, Math.min(100, (r.mer / max) * 100));
  return h('span', { class: 'ab-rail', role: 'img', 'aria-label': 'Store MER ' + x(r.mer) + ' against a goal of ' + x(g) },
    h('i', { class: r.status.id === 'under' ? 'under' : null, style: { width: w + '%' } }), h('b', { title: r.goal.name || 'Goal' }));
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
  /* the totals are the rows added up (model.js totalsOf), so the total row equals the rows */
  const T = totalsOf(rows);
  const wk = d.week ? d.week.dates : 'Last 7 days';
  const under = rows.filter(r => r.status.id === 'under').length;
  const missing = unread(rows);
  const srcLine = m => !m ? 'Not read' : m.state !== 'ok' && m.state !== 'partial_day' && m.stateNote ? m.stateNote
    : [m.source && m.source.name, m.asOf ? 'as of ' + relativeTime(m.asOf) : null].filter(Boolean).join(', ');
  const tot = (label, m, extra) => h('div', { class: 'ab-fig' }, h('span', { class: 'l' }, label), h('span', { class: 'v' }, cellOf(m)), h('span', { class: 's' }, srcLine(m)), extra ? h('span', { class: 's' }, extra) : null);
  const waitHref = approvalsHref(''), chHref = changesHref();
  const strip = h('div', { class: 'ab-strip' },
    tot('Store sales today', T.today), tot('Store sales, last 7 days', T.week), tot('Ad spend, last 7 days', T.spend),
    tot('Store MER, last 7 days', T.mer, under ? under + (under === 1 ? ' brand under goal' : ' brands under goal') : 'no brand under goal'),
    h('a', { class: 'ab-fig', href: waitHref }, h('span', { class: 'l' }, 'Waiting on a yes'), h('span', { class: 'v' }, d.waitingTotal == null ? 'Not read' : String(d.waitingTotal)), h('span', { class: 's' }, 'Rows in Approvals')),
    h('a', { class: 'ab-fig', href: chHref }, h('span', { class: 'l' }, 'Changes, last 7 days'), h('span', { class: 'v' }, d.changesTotal == null ? 'Not read' : String(d.changesTotal)), h('span', { class: 's' }, 'Open Changes')));
  const name = r => h('a', { class: 'ab-name', href: r.href }, h('i', { class: 'ab-sw', style: { '--dot': r.color || 'var(--faint)' } }), h('span', null, r.name));
  const status = r => statusDot(r.status.tone, r.status.text + (r.handsOff ? ', hands off' : ''));
  const table = h('table', { class: 'ab-t' },
    h('thead', null, h('tr', null, ['Brand', 'Status', 'Sales today', 'Sales 7 days', 'Ad spend 7 days', 'Store MER 7 days', 'Waiting', 'Changes'].map((c, i) => h('th', { scope: 'col', class: i < 2 ? 'l' : null, style: i === 1 ? { textAlign: 'left' } : null }, c)))),
    h('tbody', null, rows.map(r => h('tr', { onClick: e => { if (!e.target.closest('a')) location.hash = r.href; } },
      h('td', null, name(r)), h('td', { class: 'l' }, status(r)),
      h('td', null, todayUnread(r) ? h('span', { class: 'ab-q' }, 'No sales read yet') : cellOf(r.metrics.today)), h('td', null, cellOf(r.metrics.week)),
      h('td', null, cellOf(r.metrics.spend), otherSpendLine(r.metrics.spend, x => numText(x, 'money')) ? h('small', { class: 'ab-q', style: 'display:block' }, otherSpendLine(r.metrics.spend, x => numText(x, 'money'))) : null),
      h('td', null, merCell(r)), h('td', null, countLink(r.waiting, r.waitingHref, 'waiting')), h('td', null, countLink(r.changes, r.changesHref, 'changes'))))),
    h('tfoot', null, h('tr', null, h('td', null, 'All brands'), h('td', { class: 'l' }, ''), h('td', null, cellOf(T.today)), h('td', null, cellOf(T.week)), h('td', null, cellOf(T.spend)), h('td', null, cellOf(T.mer)),
      h('td', null, d.waitingTotal == null ? '' : countLink(d.waitingTotal, waitHref, 'waiting')), h('td', null, d.changesTotal == null ? '' : countLink(d.changesTotal, chHref, 'changes')))));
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
    missing.length ? h('p', { class: 'ab-warn' }, 'Not read in full on their own row (not synced, not connected or not read): ' + missing.join(', ') + '. The totals add up the numbers that were read.') : null,
    h('section', { class: 'ab-card' }, h('header', null, h('h3', null, 'Every brand'), h('p', null, 'Worst first: not connected, then under its MER goal. Store MER is store sales over all ad spend, ' + wk + '.')),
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
    if (isV7()) { el.replaceChildren(); try { renderAllBrandsV7(el, ctx, d); } catch (e) { swap(el, errorState({ title: 'Could not draw All brands', text: (e && e.message) || '' })); } return; }
    try { render(el, ctx, d); } catch (e) { swap(el, errorState({ title: 'Could not draw All brands', text: (e && e.message) || '' })); }
  },
};
