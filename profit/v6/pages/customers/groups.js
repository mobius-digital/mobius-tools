/* Customers > Groups (the new look; game plan step 5, 2026-12-10).
   Its question: who are the customers now, by how recently, how often and how much they buy, and how did that move
   since the period before?
   Its job: see which group is growing or slipping, then pick one to see where its people came from and went.
     1. Group sizes now, one named bar each, with the change against the period before. Chart or Table.
     2. The groups table: plain name and rule, people, change, share, spent per customer, sales in these dates, rank
        shaded. A row opens its movement (?group=).
     3. Movement: where the group's people were at the end of the period before, and where the period before's people
        went. Read only: nothing here sends to an email tool.
     4. How it's calculated.
   Reads: /api/customers (journey.lifecycle.groups, paying orders only). */

import { h } from '../../kit/v7-dom.js';
import { card, withTable, table7, rankBars } from '../../kit/v7.js';
import { note, howFold, pillCell, shade, vsPill } from '../creative/all/view.js';
import { rankShade } from '../creative/all/model.js';
import { lifeFrame, lifeAsk, param, setParam } from './life/view.js';
import { groupRows, groupSentence, movesFor, GROUPS, count, pct, money, spanText, howCommon } from './life/model.js';

let FRAME = null;

export default {
  title: 'Groups',
  controls: ['range'],
  render(el, ctx) {
    if (FRAME) FRAME.stop();
    FRAME = lifeFrame(el, ctx, { words: 'Sorting every customer into a group', failTitle: 'Groups did not load', draw: life => draw(ctx, life) });
  },
  cleanup() { if (FRAME) FRAME.stop(); FRAME = null; },
};

function draw(ctx, { L, hist }) {
  const G = L.groups;
  const rows = groupRows(G);
  const asOf = spanText(G.as_of, G.as_of), was = spanText(G.before_as_of, G.before_as_of);
  const page = h('div', { class: 'l7 cx lc' }, lifeAsk('Who are the customers now, and how did they move since the period before?'));

  /* 1. sizes now and before */
  const c1 = card({ title: 'Customers by group', win: 'On ' + asOf + ' vs ' + was, answer: groupSentence(rows) });
  /* one bar per group, named in full (eight long names never fit under columns); the change on its row */
  const lowBetter = id => ['lost', 'quiet', 'risk', 'big_risk'].includes(id);
  const chart = rankBars({ label: 'Customers by group', best: false, rows: rows.map(r => ({ key: r.id, label: r.name, value: r.people, valueText: count(r.people),
    sub: 'vs ' + count(r.before) + ' on ' + was, chip: pillCell(r.people, r.before, { lowBetter: lowBetter(r.id) }),
    tip: { t: r.name, v: count(r.people) + ' people on ' + asOf, s: count(r.before) + ' on ' + was + ', ' + pct(r.share) + ' of customers' } })) });
  const tableDef = { caption: 'Customers by group', cols: [{ key: 'name', label: 'Group' }, { key: 'people', label: 'On ' + asOf, num: true, keep: true, fmt: count }, { key: 'before', label: 'On ' + was, num: true, keep: true, fmt: count }], rows };
  c1.append(h('div', { class: 'lc-body' }, withTable(chart, tableDef, { label: 'Groups as' })));
  page.append(c1);

  /* 2. the table, 3. the movement of the picked group */
  const want = param('group');
  const st = { group: GROUPS.some(g => g.id === want) ? want : null };
  const c2 = card({ title: 'Every group', answer: 'Each customer sits in one group, by when they last ordered, how many times and how much they spent. Pick a group to see who moved in and out.' });
  const sh = { people: rankShade(rows, 'people'), perCustomer: rankShade(rows, 'perCustomer'), sales: rankShade(rows, 'sales') };
  const moveBox = h('div');
  const open = (r, tr, scroll = true) => {
    st.group = r.id; setParam('group', r.id);
    moveBox.replaceChildren(moveCard(G, r, asOf, was));
    c2.querySelectorAll('tbody tr').forEach(x => { x.classList.toggle('lc-on', x === tr); if (x === tr) x.setAttribute('aria-current', 'true'); else x.removeAttribute('aria-current'); });
    /* a group picked from the address opens in place: the page does not jump on load */
    if (scroll) moveBox.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
  };
  const tbl = table7({ caption: 'Customer groups', rows, onRow: (r, tr) => open(r, tr), cols: [
    { key: 'name', label: 'Group', fmt: (v, r) => h('span', { class: 'lc-gname' }, h('b', null, v), h('small', null, r.rule)), title: r => r.name + ': ' + r.rule },
    { key: 'people', label: 'People', num: true, keep: true, fmt: (v, r) => shade(count(v), sh.people.get(r.key)) },
    { key: 'change', label: 'vs ' + was, num: true, keep: true, sort: false, fmt: (v, r) => pillCell(r.people, r.before, { lowBetter: lowBetter(r.id) }) },
    { key: 'share', label: 'Share', num: true, drop: true, fmt: pct },
    { key: 'perCustomer', label: 'Spent per customer', num: true, fmt: (v, r) => shade(money(v), sh.perCustomer.get(r.key)) },
    { key: 'sales', label: 'Sales in these dates', num: true, drop: true, fmt: (v, r) => (v ? shade(money(v), sh.sales.get(r.key)) : h('span', { class: 'cx-q' }, '$0')) },
  ] });
  c2.append(h('div', { class: 'cx-key', 'aria-hidden': 'true' }, 'Shade:', h('i', { class: 's1' }), 'less', h('i', { class: 's4' }), 'more'), tbl);
  page.append(c2, moveBox);
  if (st.group) { const r = rows.find(x => x.id === st.group); const i = rows.indexOf(r); queueMicrotask(() => open(r, c2.querySelectorAll('tbody tr')[i], false)); }
  else moveBox.append(note('Pick a group in the table to see where its people came from and where the period before’s went.'));

  page.append(howFold([
    ...howCommon(L, hist),
    'Groups, read top to bottom; the first that fits wins: ' + GROUPS.map(g => g.name + ' (' + g.rule.toLowerCase() + ')').join('; ') + '.',
    'Top fifth by money: the 20% of customers who spent the most in all, as of that day.',
    'On ' + asOf + ' is the last day of these dates; on ' + was + ' is the day before they open. Each customer is placed on both days from their paying orders up to that day.',
    'Sales in these dates: what the group’s people spent between ' + spanText(L.window.from, L.window.to) + '.',
    'For a group losing people (Slipping away, Big spenders slipping, Bought once and gone quiet, Gone a year) fewer is better, so a fall reads green.',
    'Read only: nothing here sends to an email tool.',
  ]));
  return page;
}

function moveCard(G, r, asOf, was) {
  const m = movesFor(G, r.id);
  const c = card({ title: 'Moves: ' + r.name, answer: r.rule + '. ' + count(r.people) + ' people on ' + asOf + ', ' + (m.stayed ? count(m.stayed) + ' of them were here on ' + was + ' too.' : 'none of them were here on ' + was + '.') });
  const list = (rows, none) => {
    if (!rows.length) return h('p', { class: 'cx-q' }, none);
    const more = rows.slice(6), left = more.reduce((t, x) => t + x.people, 0);
    return h('div', null, rankBars({ label: 'People', best: false, rows: rows.slice(0, 6).map(x => ({ label: x.name, value: x.people, valueText: count(x.people), tip: { t: x.name, v: count(x.people) + ' people' } })) }),
      more.length ? h('p', { class: 'cx-sub' }, 'And ' + more.length + ' more ' + (more.length === 1 ? 'group' : 'groups') + ', ' + count(left) + (left === 1 ? ' person' : ' people') + '.') : null);
  };
  c.append(h('div', { class: 'lc-body lc-moves' },
    h('section', null, h('h3', null, 'Came in from'), list(m.into, 'No one moved in from another group.')),
    h('section', null, h('h3', null, 'Went out to'), list(m.outOf, 'No one who was here on ' + was + ' left.'))),
    h('div', { class: 'lc-body' }, vsPill(r.people, r.before, count, { lowBetter: ['lost', 'quiet', 'risk', 'big_risk'].includes(r.id), word: 'on ' + was })));
  return c;
}
