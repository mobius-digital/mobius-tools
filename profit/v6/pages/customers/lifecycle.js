/* Customers > Lifecycle (the new look; game plan step 5, 2026-12-10).
   Its question: in these dates, who bought for the first, second or third time, and did an ad or email bring them?
   Its job: read the mix at a glance, then open one part of it (first-time, returning, time between orders, winbacks).
     1. Orders by order number: ONE bar (first, second, third or more), solid = an ad or email click came before the
        order, striped = no click; a legend under it with each count and its change. Chart or Table.
     2. One card with four views (?view=): First-time customers, Returning customers, Time between orders, Winbacks.
        Each: one row of tiles with change pills, the sentence, then its chart (the click split, days since the order
        before by click, or what winbacks bought).
     3. How it's calculated.
   Each order is split by ad click, email or SMS click and no click (Triple Whale's last click).
   Reads: /api/customers (journey.lifecycle, paying orders only). Read only: nothing here writes. */

import { h } from '../../kit/v7-dom.js';
import { card, withTable, tabs7, stackBars, rankBars, stateChip } from '../../kit/v7.js';
import { note, howFold, pillCell, shade } from '../creative/all/view.js';
import { rankShade } from '../creative/all/model.js';
import { lifeFrame, lifeAsk, figRow, stageBar, stageLegend, clickBar, param, setParam, CLICK_COLOR } from './life/view.js';
import { stageRows, stageSentence, stageTotal, VIEWS, viewOf, firstView, returningView, gapView, winbackView, count, pct, money, spanText,
  howCommon, HOW_CLICK, HOW_SAMEDAY, WINBACK_DAYS } from './life/model.js';

let FRAME = null;

export default {
  title: 'Lifecycle',
  controls: ['range'],
  render(el, ctx) {
    if (FRAME) FRAME.stop();
    FRAME = lifeFrame(el, ctx, { words: 'Reading every order by order number', failTitle: 'Lifecycle did not load', draw: life => draw(ctx, life) });
  },
  cleanup() { if (FRAME) FRAME.stop(); FRAME = null; },
};

function draw(ctx, { L, hist }) {
  const W = ctx.win && ctx.win.dates ? ctx.win.dates : spanText(L.window.from, L.window.to);
  const BW = spanText(L.before.from, L.before.to);
  const rows = stageRows(L);
  const page = h('div', { class: 'l7 cx lc' }, lifeAsk('Who bought for the first, second or third time, and did an ad or email bring them?'));

  /* 1. orders by order number */
  const c1 = card({ title: 'Orders by order number', answer: stageSentence(rows) });
  if (stageTotal(rows)) {
    const sh = { orders: rankShade(rows, 'orders'), revenue: rankShade(rows, 'revenue') };
    const table = { caption: 'Orders by order number', cols: [
      { key: 'label', label: 'Order number' },
      { key: 'orders', label: 'Orders', num: true, keep: true, fmt: (v, r) => shade(count(v), sh.orders.get(r.key)) },
      { key: 'before', label: 'vs the period before', num: true, keep: true, sort: false, fmt: (v, r) => pillCell(r.orders, r.before) },
      { key: 'ads', label: 'Ad click', num: true, fmt: count },
      { key: 'email', label: 'Email or SMS click', num: true, fmt: count },
      { key: 'none', label: 'No click', num: true, fmt: count },
      { key: 'revenue', label: 'Sales', num: true, fmt: (v, r) => shade(money(v), sh.revenue.get(r.key)) }], rows };
    c1.append(h('div', { class: 'lc-body' }, withTable(stageBar(rows, { onPick: r => openView(r.id === 'first' ? 'first' : 'returning') }), table, { label: 'Orders by order number as' }), stageLegend(rows, { onPick: r => openView(r.id === 'first' ? 'first' : 'returning', true) })));
  } else c1.append(note('No paying orders in ' + W + '. Pick a longer range at the top.'));
  if (L.zero_orders_in_window) c1.append(h('p', { class: 'cx-sub' }, (L.zero_orders_in_window === 1 ? '1 order of $0 in these dates (a replacement, sample or free gift) is' : count(L.zero_orders_in_window) + ' orders of $0 in these dates (replacements, samples, free gifts) are') + ' not counted.'));
  page.append(c1);

  /* 2. the four views */
  const c2 = card({ title: 'Look closer', answer: 'Pick a part of the mix. Each compares these dates with ' + BW + '.' });
  const st = { view: viewOf(param('view')) };
  const body = h('div', { class: 'lc-body' });
  const paint = () => body.replaceChildren(...viewBody(st.view, L, W, BW));
  /* the tabs stay put (their line slides); only the view under them is drawn again, so focus stays on the tab */
  const tabsEl = tabs7({ items: VIEWS.map(v => ({ id: v.id, label: v.label })), value: st.view, label: 'Part of the mix', onChange: v => { st.view = v; setParam('view', v === 'first' ? null : v); paint(); } });
  const tabsBox = h('div', { class: 'lc-views' }, tabsEl);
  function openView(id, focus = false) { const b = tabsEl.querySelector('[data-id="' + id + '"]'); if (b && st.view !== id) b.click(); if (b && focus) b.focus({ preventScroll: true }); c2.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); }
  paint();
  c2.append(tabsBox, body);
  page.append(c2);

  page.append(howFold([
    ...howCommon(L, hist),
    'Order number: the place of the order among that customer’s paying orders, over the whole history. First order = their first, second = their second, third or more = any after.',
    HOW_CLICK,
    'The period before is as many days, ending the day before these dates (' + BW + ').',
    HOW_SAMEDAY,
    'Time between orders: days from the customer’s order before to this one. The number shown is the middle one: half of repeat orders came sooner, half later.',
    'Winback: a repeat order more than ' + WINBACK_DAYS + ' days after the customer’s order before (the last three bars of Time between orders). What they bought: only products new in that order’s cart.',
    'Customers first seen in the first 60 days of the history are counted here; some may have bought before the history starts, so a few second orders can read as first. Retention and Product paths leave them out.',
  ]));
  return page;
}

function viewBody(view, L, W, BW) {
  const word = 'the period before';
  if (view === 'first' || view === 'returning') {
    const v = view === 'first' ? firstView(L) : returningView(L);
    const of = view === 'first' ? 'customers' : 'orders';
    return [figRow(v.figs, { win: W, beforeWin: BW, word }), h('p', { class: 'lc-say' }, v.sentence),
      clickBar(v.split, { of, label: (view === 'first' ? 'First orders' : 'Repeat orders') + ' by the click before them' }) || note('No ' + (view === 'first' ? 'first' : 'repeat') + ' orders in ' + W + '.')];
  }
  if (view === 'gaps') {
    const g = gapView(L);
    if (!g.orders) return [figRow(g.figs, { win: W, beforeWin: BW, word }), note('No repeat orders in ' + W + ', so there is no time between orders to show. Pick a longer range at the top.')];
    const series = [{ id: 'click', label: 'Ad or email click', color: CLICK_COLOR.ads }, { id: 'none', label: 'No click', color: CLICK_COLOR.none }];
    const points = g.buckets.map(b => ({ label: b.label, parts: { click: b.click, none: b.none },
      tip: { t: (b.label === 'Over a year' ? 'Over a year' : b.label) + ' after the order before', v: count(b.orders) + ' repeat orders, ' + pct(b.share), s: count(b.click) + ' with a click, ' + count(b.none) + ' with no click' } }));
    const chart = stackBars({ series, points, axis: v => count(v), height: 220, label: 'Repeat orders by days since the order before' });
    const table = { caption: 'Repeat orders by days since the order before', cols: [{ key: 'label', label: 'Days since the order before' },
      { key: 'orders', label: 'Repeat orders', num: true, keep: true, fmt: count }, { key: 'share', label: 'Share', num: true, keep: true, fmt: pct },
      { key: 'click', label: 'With a click', num: true, fmt: count }, { key: 'none', label: 'No click', num: true, fmt: count }], rows: g.buckets };
    return [figRow(g.figs, { win: W, beforeWin: BW, word }), h('p', { class: 'lc-say' }, g.sentence), withTable(chart, table, { label: 'Time between orders as' })];
  }
  const w = winbackView(L);
  const out = [figRow(w.figs, { win: W, beforeWin: BW, word }), h('p', { class: 'lc-say' }, w.sentence)];
  if (!w.split.orders) { out.push(note('Nobody came back after more than ' + WINBACK_DAYS + ' days in ' + W + '. A longer range shows more.')); return out; }
  out.push(clickBar(w.split, { of: 'orders', label: 'Winback orders by the click before them' }));
  if (w.products.length) {
    out.push(h('h3', { class: 'lc-h3' }, 'What they bought when they came back'),
      rankBars({ label: 'Products in winback orders', rows: w.products.slice(0, 6).map(p => ({ label: p.name, value: p.orders, valueText: count(p.orders), sub: pct(p.orders / w.split.orders) + ' of winback orders',
        chip: p.retired ? stateChip(null, 'Not sold now') : null, tip: { t: p.name, v: count(p.orders) + ' winback orders' } })) }));
  } else out.push(note('The winback orders have no products new in their carts to show.'));
  return out;
}
