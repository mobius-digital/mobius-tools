/* Customers > Retention (the new look; game plan step 5, 2026-12-10).
   Its question: how fast do first-time buyers order again, and are newer customers coming back more than older ones?
   Its job: know the come-back rate to beat, and see whether this season's buyers beat it.
     1. The come-back curve (all order history, its own window): the share of first-time buyers who ordered again by
        weeks since the first order, 1, 3, 6 and 12 months marked; a tile row with the four marks, the 3 month one with
        its change (the newest buyers who are 90 days in against the 90 days of buyers before them). Chart or Table.
     2. The shaded month table: one row per first order month, the share back within 1, 2, 3, 6 and 12 months, the stronger the color
        the better, a dash when the month is too new. What each month spent since is the cohort triangle on Overview
        (linked, not drawn twice).
     3. How it's calculated.
   Reads: /api/customers (journey.lifecycle.retention, paying orders only). Read only. */

import { h } from '../../kit/v7-dom.js';
import { card, withTable, cohortTable, tile, metricPop } from '../../kit/v7.js';
import { note, howFold } from '../creative/all/view.js';
import { lifeFrame, lifeAsk, curveChart, tabHref, hoverable, ptsPill, allHistoryLine } from './life/view.js';
import { curvePoints, retentionSentence, monthRows, monthSentence, MONTH_LABELS, MARK_WORDS, MIN_TREND, threeMonth, count, pct, daysText, spanText, histWinOf, howCommon, HOW_EARLY, HOW_SAMEDAY } from './life/model.js';

let FRAME = null;

export default {
  title: 'Retention',
  /* no date picker: this page reads all order history, so the dates at the top would change nothing */
  controls: [],
  render(el, ctx) {
    if (FRAME) FRAME.stop();
    FRAME = lifeFrame(el, ctx, { words: 'Following first-time buyers week by week', failTitle: 'Retention did not load', allHistory: true, draw: life => draw(ctx, life) });
  },
  cleanup() { if (FRAME) FRAME.stop(); FRAME = null; },
};

function draw(ctx, { L, hist }) {
  const R = L.retention;
  const histWin = histWinOf(hist);
  const page = h('div', { class: 'l7 cx lc' }, lifeAsk('How fast do first-time buyers order again, and are newer customers coming back more?'));

  /* 1. the come-back curve */
  const c1 = allHistoryLine(card({ title: 'Come-back curve', win: histWin, answer: retentionSentence(R) }));
  const pts = curvePoints(R);
  const body = h('div', { class: 'lc-body' });
  const T = R.trend || {};
  const t3 = threeMonth(R);
  /* the 3 month tile: when both groups of buyers are big enough, the newest group's share with its change (in points)
     against the group before; else the all-history share with no change */
  body.append(h('div', { class: 'l7-krow l7-k4 lc-krow', role: 'group', 'aria-label': 'Back within' }, (R.marks || []).map(m => {
    const is90 = m.days === 90;
    const thin = is90 ? t3.value == null : m.customers < MIN_TREND;
    const value = is90 ? t3.value : thin ? null : m.rate;
    const subText = is90 ? t3.sub : thin ? 'Too few buyers are ' + MARK_WORDS[m.days] + ' in' : count(m.back) + ' of ' + count(m.customers) + ' first-time buyers';
    const sub = is90 && t3.trend
      ? h('div', null, h('div', { class: 'cx-vs' }, h('span', null, subText)), ptsPill(t3.value, t3.before, { word: 'for ' + spanText(t3.was.from, t3.was.to) }))
      : h('div', { class: 'cx-vs' }, h('span', null, subText));
    return tile({ label: 'Back within ' + MARK_WORDS[m.days], value, fmt: v => (v == null ? 'Too new' : pct(v)), src: 'tw', sub,
      aria: 'Back within ' + MARK_WORDS[m.days] + ', ' + (thin ? 'too new' : pct(value)) + '. Open the details',
      onClick: () => metricPop({ title: 'Back within ' + MARK_WORDS[m.days], value: thin ? 'Too new' : pct(value), win: is90 && t3.trend ? t3.sub : histWin,
        rows: is90 && t3.trend
          ? [['First bought ' + spanText(t3.now.from, t3.now.to), pct(t3.now.rate) + ' of ' + count(t3.now.customers)], ['First bought ' + spanText(t3.was.from, t3.was.to), pct(t3.was.rate) + ' of ' + count(t3.was.customers)], ['All first-time buyers 3 months in', pct(m.rate) + ' of ' + count(m.customers)]]
          : [['First-time buyers ' + MARK_WORDS[m.days] + ' in', count(m.customers)], ['Ordered again by then', count(m.back)]],
        text: is90 && t3.trend ? 'The newest first-time buyers who are all 3 months in, against the buyers of the 90 days before them.' : 'Only first-time buyers whose first order is at least ' + MARK_WORDS[m.days] + ' old count, so newer buyers never drag the share down.' }) });
  })));
  if (pts.length) {
    const table = { caption: 'Share of first-time buyers who ordered again, by week', cols: [{ key: 'label', label: 'Weeks since the first order' },
      { key: 'rate', label: 'Ordered again by then', num: true, keep: true, fmt: pct }, { key: 'customers', label: 'Followed that far', num: true, keep: true, fmt: count }],
      rows: pts.map(p => ({ ...p, label: p.week === 1 ? '1 week' : p.week + ' weeks' })) };
    body.append(withTable(curveChart(pts), table, { label: 'Come-back curve as' }));
    body.append(h('p', { class: 'cx-sub lc-pad0' }, 'Orders on the same day count as one order, so a split checkout is not a come back. ' + (R.median_days != null ? 'Half of those who came back did so within ' + daysText(R.median_days) + '.' : '')));
  } else body.append(note('No first-time buyer is a week past their first order yet. The curve starts a week after the first orders land.'));
  if (R.first_buyers && R.first_buyers < 100) body.append(note('Only ' + count(R.first_buyers) + ' first-time buyers so far, so these shares can swing a lot. They settle as more people buy.'));
  c1.append(body);
  page.append(c1);

  /* 2. the shaded month table */
  const rows = monthRows(R);
  const c2 = allHistoryLine(card({ title: 'Coming back by first order month', win: histWin, answer: monthSentence(R) }));
  if (rows.length) {
    const tbl = cohortTable({ cohorts: rows, cols: MONTH_LABELS, shadeFirst: true, fmtSize: count, label: 'Share of each month’s first-time buyers who ordered again within 1, 2, 3, 6 and 12 months',
      tip: (row, i, v) => ({ t: row.label + ', within ' + MONTH_LABELS[i], v: pct(v) + ' ordered again', s: count(row.size) + ' first-time buyers that month' }) });
    /* a month too new to judge shows a dash , with its reason on hover and focus */
    tbl.querySelectorAll('td.nil').forEach(td => { td.textContent = '-'; td.tabIndex = 0; td.setAttribute('aria-label', 'Too new to judge'); hoverable(td, { t: 'Too new to judge', v: 'Not every customer of this month is that far in yet' }); });
    c2.append(h('div', { class: 'lc-body' }, h('p', { class: 'lc-cohk' }, 'Ordered again within'), tbl,
      h('p', { class: 'lc-link' }, 'What each month’s customers have spent since is on ', h('a', { href: tabHref(ctx, 'value') }, 'Overview'), '.')));
  } else c2.append(note('No first order month to show yet.'));
  page.append(c2);

  page.append(howFold([
    ...howCommon(L, hist),
    HOW_SAMEDAY,
    'Come back: a second paying order on a later day than the first.',
    'The curve: each week, of the first-time buyers not back yet and followed through that week, the share who came back; the weeks multiply up, so newer buyers count for the weeks they have lived through and the line never falls.',
    'A share at a week or a month counts only first-time buyers whose first order is at least that old, so newer buyers never pull it down.',
    'The change on 3 months: first-time buyers of ' + (T.now ? spanText(T.now.from, T.now.to) : 'the newest 90 days that are all 90 days in') + ' against ' + (T.before ? spanText(T.before.from, T.before.to) : 'the 90 days before') + '. This page reads all order history, so it has no date picker.',
    'Month table: each row is the people whose first order fell in that month. A dash means not every one of them is that far in yet.',
    HOW_EARLY,
  ]));
  return page;
}
