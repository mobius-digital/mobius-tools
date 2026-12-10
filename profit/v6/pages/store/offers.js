/* Store > Offers (the new look; Hiro game plan step 6, 2026-12-10).
   Its question: how much of our sales needed a discount, and how deep?
   Its job: see whether ads and email lean on discounts more than the store does, how deep the discounts go, whether
   that is growing, and which code or sale carried it, before planning the next offer.
     1. Sales with a discount: two bars each (after an ad or email click, all store sales) for the share of sales that
        had a discount and the average discount, the gap in points, the change on the period before.
     2. Discount depth: two 100% bars (Full price, under 10%, 10 to 30%, 30 to 50%, 50% or more), the ramp's legend,
        and a table: sales and share each, the gap in points, AOV each.
     3. Over time: share with a discount and average discount by week, two small line charts, their own 12 weeks.
     4. By code: every code (and automatic discounts) with orders, sales, share, average discount, new customers and
        the share after a click; the calendar's sale names a code when one ran on its busiest day.
     5. How it's calculated.
   Reads: ah /api/store/offers (Triple Whale's orders, paying orders only) and the calendar's sales. Read only. */

import { h } from '../../kit/v7-dom.js';
import { card, table7, lineChart } from '../../kit/v7.js';
import { note, howFold, ask, shade, vsPill } from '../creative/all/view.js';
import { rankShade } from '../creative/all/model.js';
import { ptsPill } from '../customers/life/view.js';
import { offersFor, calendarFor } from './offers/reads.js';
import { compareBars, depthBars, depthKey, gapChip, offersFrame } from './offers/view.js';
import { clickState, offerSentence, depthRows, depthSentence, trendRows, trendText, codeRows, codeSentence, howOffers, shareOf, avgOf,
  allLabel, MKT, MKT_SHORT, ptsGap, spanText, money, count, pct, wasOf, partialNote } from './offers/model.js';

let FRAME = null;

export default {
  title: 'Offers',
  controls: ['range'],
  render(el, ctx) {
    if (FRAME) FRAME.stop();
    FRAME = offersFrame(el, ctx, { words: 'Reading every order and its discount', failTitle: 'Offers did not load', what: 'offers',
      read: async () => { const [d, cal] = await Promise.all([offersFor(ctx.brand, ctx.win), calendarFor(ctx.brand, ctx.win).catch(() => [])]); return { ...d, cal }; },
      draw: (A, d) => draw(ctx, A, d.cal || []) });
  },
  cleanup() { if (FRAME) FRAME.stop(); FRAME = null; },
};

function draw(ctx, A, cal) {
  const W = ctx.win && ctx.win.dates ? ctx.win.dates : spanText(A.window.from, A.window.to);
  const BW = spanText(A.before.from, A.before.to);
  const ALL = allLabel(A), C = clickState(A);
  const page = h('div', { class: 'l7 cx of' }, ask('How much of our sales needed a discount, and how deep?', ['tw']));
  const N = A.now, B = wasOf(A);
  if (partialNote(A)) page.append(note(partialNote(A)));

  /* 1. sales with a discount */
  const c1 = card({ title: 'Sales with a discount', win: W, answer: offerSentence(A) });
  const block = (title, mk, al, was) => h('section', { 'aria-label': title }, h('h3', { class: 'of-h3' }, title),
    compareBars([{ label: MKT, value: C.ok ? mk : null, sub: C.ok ? null : 'No click records for these dates' }, { label: ALL, value: al }], { label: title }),
    h('div', { class: 'of-gap' }, C.ok && mk != null && al != null ? gapChip(gapWords(mk, al, ALL)) : null),
    ptsPill(al, was, { neutral: true, word: 'the period before (' + ALL.toLowerCase() + ')' }));
  c1.append(h('div', { class: 'of-body' },
    h('div', { class: 'of-two' },
      block('Share of sales with a discount', shareOf(N.mkt), shareOf(N.all), B ? shareOf(B.all) : null),
      block('Average discount', avgOf(N.mkt), avgOf(N.all), B ? avgOf(B.all) : null)),
    h('div', null, h('p', { class: 'of-fact' }, h('b', null, money(N.all.disc_sales)), ' of sales came from ', h('b', null, count(N.all.disc_orders)), ' discounted ' + (N.all.disc_orders === 1 ? 'order' : 'orders') + ', ' + money(N.all.disc) + ' taken off.'),
      vsPill(N.all.disc_sales, B ? B.all.disc_sales : null, money, { neutral: true, word: 'the period before (' + BW + ')' })),
    C.note ? note(C.note) : null));
  page.append(c1);

  /* 2. discount depth */
  const rows = depthRows(A);
  const c2 = card({ title: 'Discount depth', win: W, answer: depthSentence(A, rows) });
  const bars = [{ id: 'mkt', label: MKT, salesText: v => (v == null ? 'No data' : money(v) + ' in sales') }, { id: 'all', label: ALL, salesText: v => money(v) + ' in sales' }];
  const sh = { mkt: rankShade(rows.filter(r => r.mkt != null), 'mkt'), all: rankShade(rows, 'all') };
  const table = table7({ caption: 'Sales by discount depth', rows, cols: [
    { key: 'label', label: 'Discount', sort: false },
    { key: 'mkt', label: 'Sales after a click', num: true, sort: false, fmt: (v, r) => (v == null ? 'No data' : shade(money(v), sh.mkt.get(r.key))) },
    { key: 'mktShare', label: 'Share after a click', num: true, sort: false, keep: true, fmt: v => pct(v) },
    { key: 'all', label: 'All sales', num: true, sort: false, fmt: (v, r) => shade(money(v), sh.all.get(r.key)) },
    { key: 'allShare', label: 'Share of all', num: true, sort: false, keep: true, fmt: v => pct(v) },
    { key: 'gap', label: 'Difference', num: true, sort: false, fmt: (v, r) => (v == null ? '' : gapChip(ptsGap(r.mktShare, r.allShare))) },
    { key: 'aovMkt', label: 'AOV after a click', num: true, sort: false, drop: true, fmt: v => money(v) },
    { key: 'aovAll', label: 'AOV all', num: true, sort: false, drop: true, fmt: v => money(v) }] });
  c2.append(h('div', { class: 'of-body' }, depthBars(rows, bars), depthKey(),
    h('div', { class: 'cx-key', 'aria-hidden': 'true' }, 'Shade:', h('i', { class: 's1' }), 'less', h('i', { class: 's4' }), 'more sales'), table));
  page.append(c2);

  /* 3. over time, its own 12 weeks: one card, two small lines; a week with no orders is a gap, never a 0 */
  const T = trendRows(A);
  const c3 = card({ title: 'Over time', win: trendText(A), answer: 'Each point is one week. The dates at the top do not change these lines.' });
  const line = (title, key, keyMkt) => {
    const box = h('section', { class: 'of-line', 'aria-label': title }, h('h3', { class: 'of-h3' }, title));
    if (T.filter(w => w[key] != null).length < 2) { box.append(note('Not enough weeks with orders to draw a line yet.')); return box; }
    const v = x => (x == null ? 'no data' : pct(x));
    const tip = w => ({ t: 'Week of ' + w.span, v: ALL + ' ' + v(w[key]), s: C.ok ? MKT_SHORT + ' ' + v(w[keyMkt]) : null });
    box.append(lineChart({ gaps: true, cur: T.map(w => ({ label: w.label, value: w[key], tip: tip(w) })),
      prev: C.ok ? T.map(w => ({ label: w.label, value: w[keyMkt] })) : [], legend: [ALL, MKT], from: T[0].label, to: T[T.length - 1].label, fmt: x => pct(x), axis: x => Math.round(x * 100) + '%' }));
    return box;
  };
  c3.append(h('div', { class: 'of-body' }, h('div', { class: 'of-two' }, line('Share of sales with a discount', 'share', 'shareMkt'), line('Average discount', 'avg', 'avgMkt'))));
  page.append(c3);

  /* 4. by code */
  const codes = codeRows(A, cal);
  const c4 = card({ title: 'By code', win: W, answer: codeSentence(A, codes) });
  if (codes.length) {
    const cs = { orders: rankShade(codes, 'orders'), sales: rankShade(codes, 'sales') };
    c4.append(h('div', { class: 'cx-key', 'aria-hidden': 'true' }, 'Shade:', h('i', { class: 's1' }), 'less', h('i', { class: 's4' }), 'more'),
      table7({ caption: 'Discounts by code', rows: codes, sortKey: 'sales', cols: [
        { key: 'name', label: 'Code', fmt: (v, r) => h('span', { class: 'of-code' }, h('b', null, v), h('small', null, r.sub)), title: r => r.name },
        { key: 'orders', label: 'Orders', num: true, fmt: (v, r) => shade(count(v), cs.orders.get(r.key)) },
        { key: 'sales', label: 'Sales', num: true, keep: true, fmt: (v, r) => shade(money(v), cs.sales.get(r.key)) },
        { key: 'share', label: 'Share of sales', num: true, keep: true, fmt: v => pct(v) },
        { key: 'avg', label: 'Average discount', num: true, fmt: v => pct(v) },
        { key: 'newShare', label: 'New customers', num: true, drop: true, fmt: v => pct(v) },
        { key: 'mktShare', label: 'After a click', num: true, drop: true, fmt: v => (v == null ? 'No data' : pct(v)) }] }));
  } else c4.append(note('No codes or automatic discounts were used in ' + W + '.'));
  page.append(c4);

  page.append(howFold(howOffers(A)));
  return page;
}

/* "3 pts more after a click than all store sales" */
function gapWords(mk, al, ALL) {
  const d = Math.round(mk * 100) - Math.round(al * 100);
  return d === 0 ? 'The same after a click as ' + ALL.toLowerCase() : Math.abs(d) + (Math.abs(d) === 1 ? ' pt ' : ' pts ') + (d > 0 ? 'more' : 'less') + ' after a click than ' + ALL.toLowerCase();
}
