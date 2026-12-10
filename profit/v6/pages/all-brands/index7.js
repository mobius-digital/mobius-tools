/* Agency > All brands on the v7 design system (profit/DESIGN.md 5i). Drawn by index.js render() when isV7().
   One question: which brand needs me today? Same reads and model as v6 (reads.js, model.js): every number is a
   metrics.js Metric, so a row equals that brand's Home. No writes.

   Top to bottom:
     ask + tiles      the answer line (who is under goal, who waits on a yes); the agency totals as tiles
     Store MER        against goal, the whole width (ranked, furthest under first, the goal drawn as a dashed tick)
     Every brand      the wide table, worst first; a row opens the brand's Home */

import { h, ic } from '../../kit/v7-dom.js';
import { card, tile, table7, rankBars, stateChip, stateBox, pageAsk, rise } from '../../kit/v7.js';
import { numText } from '../../kit/number.js';
import { NONE } from '../../fmt.js';
import { approvalsHref } from '../approvals/model.js';
import { brandRows, changesHref, totalsOf, todayUnread, otherSpendLine } from './model.js';
import { addAgency7Css } from '../approvals/style7.js';

const x = v => (v == null ? NONE : numText(v, 'ratio'));
const ok = m => m && m.value != null && m.state !== 'error' && m.state !== 'not_connected';
const figText = m => (ok(m) ? numText(m.value, m.format, { cur: m.currency }) : m && m.state === 'not_connected' ? 'Not connected' : 'Not synced');
/* a table cell: the number, else a quiet dash (the Standing column already says Not synced, once per row) */
const cellText = m => (ok(m) ? numText(m.value, m.format, { cur: m.currency }) : h('span', { class: 'ag7-dash', title: m && m.state === 'not_connected' ? 'Not connected' : 'Not synced yet' }, NONE));
const many = (n, one, more) => n + ' ' + (n === 1 ? one : more || one + 's');
const go = href => { location.hash = href; };
const TONE = { good: 'good', bad: 'bad', warn: 'bad', quiet: null };

export function renderAllBrandsV7(el, ctx, d) {
  addAgency7Css();
  ctx.setHead({ title: 'All brands' });
  const page = h('div', { class: 'l7 ag7' });
  if (!d || d.refused) { el.replaceChildren(h('div', { class: 'l7 ag7' }, stateBox({ kind: 'noaccess', title: 'The team\'s page', text: 'All brands is for the team.' }))); return; }
  const rows = brandRows(d.list, { waiting: d.waiting, changes: d.changes });
  if (!rows.length) { el.replaceChildren(h('div', { class: 'l7 ag7' }, stateBox({ kind: 'empty', title: 'No brands yet', text: 'Brands show here once they are connected.' }))); return; }
  /* the brands the table shows (a brand with no MER, nothing waiting and no change folds into one line under it);
     the totals are exactly those rows added up, so the total row always equals the rows above it */
  const folded = rows.filter(r => r.mer == null && !r.waiting && !r.changes);
  const shown = rows.filter(r => !folded.includes(r)).sort((a, b) => (b.waiting || 0) - (a.waiting || 0) || (a.mer == null) - (b.mer == null) || a.status.rank - b.status.rank);
  const T = totalsOf(shown);
  const wk = d.week ? d.week.dates : 'Last 7 days';
  const under = rows.filter(r => r.status.id === 'under');
  const off = rows.filter(r => r.status.rank === 0);
  const waiting = rows.filter(r => r.waiting > 0).sort((a, b) => b.waiting - a.waiting || String(a.name).localeCompare(String(b.name)));

  /* the answer: the brands that need someone, by name */
  const names = l => l.slice(0, 3).map(r => r.name).join(', ') + (l.length > 3 ? ' and ' + (l.length - 3) + ' more' : '');
  const bits = [off.length ? names(off) + ' did not load' : null,
    under.length ? names(under) + (under.length === 1 ? ' is' : ' are') + ' under the MER goal' : null,
    waiting.length ? many(waiting.reduce((s, r) => s + r.waiting, 0), 'row waits', 'rows wait') + ' on a yes' : null].filter(Boolean);
  page.append(pageAsk({ q: 'Which brand needs me today?', a: bits.length ? bits.join('. ') + '.' : 'Every brand is at or over its goal and nothing waits on a yes.' }));

  const src = () => (T.left.length ? 'Leaves out ' + T.left.join(', ') + ' (not read)' : 'Every brand in the table');
  const tiles = h('div', { class: 'ag7-tiles three' },
    tile({ label: 'Sales, 7 days', text: figText(T.week), win: src(T.week) }),
    tile({ label: 'Ad spend, 7 days', text: figText(T.spend), win: src(T.spend) }),
    tile({ label: 'MER, 7 days', text: figText(T.mer), win: under.length ? many(under.length, 'brand under goal', 'brands under goal') : 'No brand under goal' }));
  const tilesAt = page.childNodes.length;  // the tiles go under the chart (below)
  const warn = [];
  if (d.failed && d.failed.length) warn.push('Did not load: ' + d.failed.join(', ') + '. Those counts show 0.');

  const grid = h('div', { class: 'ag7-grid' });
  /* Store MER against goal: the whole width, furthest under first. The bar is MER as a share of the goal, so the
     dashed tick at 100% is the goal itself; under goal is tinted, at goal is ember. A brand with no goal shows its MER. */
  /* a brand with no MER yet is not a bar: the not synced ones fold into one line under the chart (card sized by its data) */
  const noMer = rows.filter(r => r.mer == null);
  const withGoal = rows.filter(r => r.mer != null).map(r => ({ r, pct: r.goal ? r.mer / r.goal.value : null }))
    .sort((a, b) => (a.r.mer == null) - (b.r.mer == null) || (a.pct == null) - (b.pct == null) || (a.pct ?? 0) - (b.pct ?? 0) || String(a.r.name).localeCompare(String(b.r.name)));
  const mc = card({ title: 'Store MER vs goal', win: wk, cls: 'ag7-mer ag7-w7', answer: under.length ? 'Furthest under first. The dashed line is each brand’s goal.' : 'Every brand with a goal is at or over it.' });
  if (withGoal.length) {
    const top = Math.max(100, ...withGoal.map(w => (w.pct != null ? w.pct * 100 : 0)));
    const list = rankBars({ best: false, label: 'Store MER against goal', rows: withGoal.map(({ r, pct }) => ({
      label: r.name, sub: r.goal ? 'goal ' + x(r.goal.value) : 'No goal set', value: pct != null ? Math.round(pct * 100) : null, valueText: r.mer != null ? x(r.mer) : 'Not synced',
      chip: pct == null ? null : stateChip(pct >= 1 ? 'good' : 'bad', pct >= 1 ? 'At goal' : 'Under ' + Math.round((1 - pct) * 100) + '%'),
      tip: { t: r.name, v: r.mer != null ? 'Store MER ' + x(r.mer) : 'Store not synced yet', s: r.goal ? 'Goal ' + x(r.goal.value) + (pct != null ? ', ' + Math.round(pct * 100) + '% of it' : '') : 'No goal set' } })),
      onPick: row => { const r = withGoal.find(w => w.r.name === row.label); if (r) go(r.r.href); } });
    list.style.setProperty('--goal-at', (100 / top * 100).toFixed(2) + '%');
    [...list.children].forEach((li, i) => { const p = withGoal[i].pct; li.classList.add(withGoal[i].r.mer == null ? 'nodata' : p == null ? 'nogoal' : p >= 1 ? 'at' : 'under'); });
    mc.append(list);
  } else mc.append(stateBox({ kind: 'empty', title: 'No MER yet', text: 'No brand has a 7 day Store MER to show.' }));
  /* the other half of "who needs me": what waits on a yes, by brand, beside the chart */
  const wsum = rows.reduce((t, r) => t + (r.waiting || 0), 0);
  const across = d.waitingTotal != null && d.waitingTotal > wsum ? d.waitingTotal - wsum : 0;
  const wc = card({ title: 'Waiting on a yes', sub: 'Calls and changes that wait for someone to say yes, by brand.', win: d.waitingTotal == null ? 'Not read' : many(d.waitingTotal, 'row'), cls: 'ag7-w5', head: h('a', { class: 'l7-btn ag7-headbtn', href: approvalsHref('') }, h('span', null, 'Approvals'), ic('arrow')) });
  const wl = waiting.map(r => h('a', { class: 'ag7-wl', href: r.waitingHref }, h('span', null, r.name), h('b', null, String(r.waiting))));
  if (across) wl.push(h('a', { class: 'ag7-wl', href: approvalsHref('') }, h('span', null, 'Across brands'), h('b', null, String(across))));
  wc.append(wl.length ? h('div', { class: 'ag7-wls' }, wl) : stateBox({ kind: 'empty', title: 'Nothing waits', text: 'No row waits on a yes.' }));
  const top2 = h('div', { class: 'ag7-grid' }, mc, wc);
  /* the chart answers the question, so it leads; the totals sit under it */
  page.insertBefore(rise(top2, 0), page.childNodes[tilesAt] || null);
  page.insertBefore(rise(tiles, 0), top2.nextSibling);

  /* Every brand: the wide table, worst first (the model's order); a row opens the brand's Home */
  const tc = card({ title: 'Every brand', win: wk, cls: 'ag7-w12', answer: 'Store MER is store sales over all ad spend.' });
  const num = m => (ok(m) ? +m.value : null);
  const link = (n, href, word) => h('a', { class: 'ag7-link ag7-cnt' + (n ? '' : ' zero'), href, 'aria-label': n + ' ' + word, onclick: e => e.stopPropagation() }, String(n));
  if (warn.length) tc.append(h('p', { class: 'ag7-warn in', role: 'status' }, warn.join(' ')));
  tc.append(table7({
    cols: [
      { key: 'name', label: 'Brand', fmt: (v, r) => h('span', null, h('span', { class: 'ag7-name' }, h('i', { style: r.color ? `--dot:${r.color}` : null, 'aria-hidden': 'true' }), h('span', null, v)), h('span', { class: 'ag7-sub' }, r.handsOff ? 'Hands off' : ''), r.status && r.status.text ? h('span', { class: 'ag7-sub ag7-ph' }, r.status.id === 'pending' ? 'Not synced' : r.status.id === 'met' ? 'At goal' : r.status.text) : null) },
      { key: 'rank', label: 'Standing', sort: false, fmt: (v, r) => (!r.status.text ? '' : r.status.id === 'pending' ? h('span', { class: 'ag7-chip none' }, 'Not synced') : r.status.id === 'nogoal' ? h('span', { class: 'ag7-chip none' }, 'No goal set') : stateChip(TONE[r.status.tone] ?? null, r.status.id === 'met' ? 'At goal' : r.status.text)) },
      { key: 'today', label: 'Sales today', num: true, fmt: (v, r) => (todayUnread(r) ? h('span', { class: 'ag7-dash', title: 'Today reads $0 while ads spent, or the hours stopped coming in: the store read for today is not in yet.' }, 'No sales read yet') : cellText(r.metrics.today)), drop: true },
      { key: 'week', label: 'Sales 7 days', num: true, fmt: (v, r) => cellText(r.metrics.week) },
      { key: 'spend', label: 'Ad spend 7 days', num: true, fmt: (v, r) => { const line = otherSpendLine(r.metrics.spend, x => numText(x, 'money')); return line ? h('span', null, cellText(r.metrics.spend), h('span', { class: 'ag7-sub' }, line)) : cellText(r.metrics.spend); }, drop: true },
      { key: 'mer', label: 'Store MER', num: true, keep: true, fmt: (v, r) => r.mer != null ? h('span', null, x(r.mer), r.goal ? h('span', { class: 'ag7-sub' }, 'goal ' + x(r.goal.value)) : null) : cellText(r.metrics.mer) },
      { key: 'waiting', label: 'Waiting', num: true, keep: true, fmt: (v, r) => link(v, r.waitingHref, 'waiting') },
      { key: 'changes', label: 'Changes', num: true, fmt: (v, r) => link(v, r.changesHref, 'changes'), drop: true },
    ],
    rows: shown.map(r => ({ ...r, today: num(r.metrics.today), week: num(r.metrics.week), spend: num(r.metrics.spend), rank: r.status.rank })),
    total: { name: 'All brands', today: num(T.today), week: num(T.week), spend: num(T.spend), mer: num(T.mer), waiting: d.waitingTotal, changes: d.changesTotal, metrics: { today: T.today, week: T.week, spend: T.spend, mer: T.mer }, status: { tone: 'quiet', text: '' }, color: null, waitingHref: approvalsHref(''), changesHref: changesHref() },
    onRow: r => go(r.href),
  }));
  if (folded.length) tc.append(h('p', { class: 'ag7-nosync' }, many(folded.length, 'brand', 'brands') + ' not synced yet, so not in the table or the totals: ',
    ...folded.flatMap((r, i) => [i ? ', ' : '', h('a', { class: 'ag7-link', href: r.href }, r.name)]), '.'));
  grid.append(tc);
  page.append(rise(grid, 1));
  el.replaceChildren(page);
}
