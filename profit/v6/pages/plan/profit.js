/* Plan > Profit: what is left of store sales after every cost, on the dates in the head. One page for everyone.
   Order (plan 3.4): the cost status strip (a failed check holds every profit figure back and links to Brand
   settings), four tiles (Store sales, Gross profit, Profit after ads, Net profit, each with its % of store sales),
   Profit breakdown (the statement with a stepping bar per row; Ad spend is the store read's spend with the spend
   gap note when it differs from the Ad spend metric), Profit after ads by day (losses below the line, the compare a
   dashed step line; full width), break-even (Store MER on a bullet with its goal and break-even, beside the range's
   own break-even MER), First order profit (a waterfall), fixed costs (read only, "Edit in Brand settings").
   Every number comes from metrics.js (profitStatementFrom, profitByDayFrom, breakEvenMerFrom, firstOrderProfitFrom
   and the store Metrics). Read only. */

import { isV7 } from '../../look.js';
import { h, put, swap, ic, addStyles, empty, errorState, statusDot } from '../../kit.js';
import { block, clientView } from '../../kit/blocks.js';
import { kpiTile, changeChip } from '../../kit/tile.js';
import { barsChart, bullet } from '../../kit/ember.js';
import { gateChart } from '../../kit/registry.js';
import { numText, columnText } from '../../kit/number.js';
import { waterfall } from '../gallery/parts.js';
import { GALLERY_CSS } from '../gallery/style.js';
import { isSample } from '../../data.js';
import { relativeTime, NONE } from '../../fmt.js';
import { loadProfit } from './reads.js';
import { dayName, settingsHref, isClientView } from './model.js';
import { style, hashQuery } from './style.js';
import { renderProfitV7, fullyLoadedLine } from './profit7.js';

const money = (v, cur) => (v == null ? NONE : numText(v, 'money', { cur }));
const ratio = v => (v == null ? NONE : numText(v, 'ratio'));
const pctText = v => (v == null ? '' : numText(v, 'pct'));
const signed = (v, cur) => (v == null ? NONE : (v < 0 ? '−' : '') + money(Math.abs(v), cur));

function costStrip(d, S) {
  const v = S.verdict, held = S.state === 'held';
  const word = S.state === 'no_costs' ? 'No product costs yet' : v.word;
  const tone = held || S.state === 'no_costs' ? 'bad' : v.id === 'noisy' || v.id === 'override' ? 'warn' : v.id === 'good' ? 'good' : 'quiet';
  const why = held ? S.stateNote : S.state === 'no_costs' ? 'Profit shows once product costs come in from Triple Whale or the brand cost rules.' : v.reason || (S.flat != null ? 'A flat margin stands in for product, delivery and fees.' : 'Product cost, delivery, handling and payment fees are all read for these dates.');
  return h('div', { class: 'pl-cost' + (held ? ' held' : ''), role: 'status' },
    h('span', { class: 'pl-cv' }, statusDot(tone, 'Costs: ' + word)), h('p', null, why),
    h('a', { href: settingsHref(d.brand) }, held || S.state === 'no_costs' ? 'Fix in Brand settings' : 'Costs in Brand settings', ic('chevron-right')));
}

function tiles(d, S, T, cur, client) {
  const then = d.then && d.then.statement.state === 'ok' ? d.then.statement.totals : null;
  const cmpWord = d.cw ? 'vs ' + d.cw.dates : null;
  const of = v => (v != null && S.totals.sales ? pctText(v / S.totals.sales) + ' of store sales' : '');
  const held = S.state !== 'ok';
  const one = (key, label, value, prev, extra = {}) => kpiTile({ key, label, value, format: 'money', cur, better: 'up', state: held && key !== 'store_sales' ? 'error' : 'ok', errorText: S.state === 'no_costs' ? 'No costs yet' : 'Held back',
    chip: !held && then && value != null && prev != null && prev !== 0 && prev > 0 ? changeChip({ key, better: 'up', value, prev, label: cmpWord }) : null,
    cmp: key === 'store_sales' ? (d.sales.compare && d.sales.compare.value != null ? 'Was ' + money(d.sales.compare.value, cur) : '') : held ? '' : of(value), ...extra });
  const s = d.sales;
  return h('div', { class: 'pl-tiles', style: { '--tc': '4' } },
    kpiTile({ key: 'store_sales', label: 'Store sales', source: s.source, value: s.value, format: 'money', cur, state: s.state === 'error' ? 'error' : 'ok',
      chip: s.compare && s.compare.deltaPct != null ? changeChip({ key: 'store_sales', change: s.compare.deltaPct, label: cmpWord }) : null,
      cmp: s.compare && s.compare.value != null ? 'Was ' + money(s.compare.value, cur) : '', foot: d.win.dates,
      trend: s.series && s.series.filter(p => p.value != null).length > 1 ? { series: s.series.map(p => p.value), labels: s.series.map(p => dayName(p.date)) } : null, trendKind: 'day' }),
    one('gross_profit', 'Gross profit', T.gross, then && then.gross, { foot: 'After product, delivery, handling and fees' }),
    one('profit_after_ads', 'Profit after ads', T.cm, then && then.cm, { foot: 'Gross profit minus ad spend' + (d.poas && d.poas.text ? '. ' + d.poas.text : '') }),
    /* No fixed costs set: net profit is missing for a known reason (metrics.js profitStatementFrom needs fixed costs above
       $0), so the tile says so in its number and compare line; the v7 look hides the foot that used to carry it. */
    one('net_profit', 'Net profit', T.net, then && then.net, { state: held ? 'error' : 'ok', foot: T.net == null && !held ? 'Add fixed costs to see net profit' : 'After fixed costs',
      ...(T.net == null && !held && isV7() ? { none: 'No fixed costs', cmp: client ? 'No fixed costs set' : 'Add fixed costs in Brand settings' } : {}) }));
}

function statement(d, S, cur, client) {
  const T = S.totals, top = T.sales || 0;
  let run = top;
  const max = Math.max(1, top, ...S.rows.map(r => Math.abs(r.value || 0)));
  const bar = r => {
    if (r.value == null) return h('div', { class: 'trkb' });
    let a, b;
    if (r.kind === 'cost') { b = run; a = run - r.value; run = a; } else { a = Math.min(0, r.value); b = Math.max(0, r.value); run = r.value; }
    const L = Math.max(0, Math.min(a, b)) / max * 100, W = Math.abs(b - a) / max * 100;
    return h('div', { class: 'trkb', role: 'img', 'aria-label': r.label + ' ' + signed(r.kind === 'cost' ? -r.value : r.value, cur) }, h('i', { style: { left: L.toFixed(2) + '%', width: Math.max(0.6, W).toFixed(2) + '%' } }));
  };
  const rowEl = r => {
    const shown = r.kind === 'cost' && r.value != null ? -r.value : r.value;
    const val = r.value == null ? h('span', { class: 'held' }, S.state === 'held' ? 'Held back' : r.note ? NONE : NONE) : signed(shown, cur);
    return h('tr', { class: r.kind + (shown != null && shown < 0 && r.kind !== 'cost' ? ' neg' : '') },
      h('td', null, r.label, r.note && (r.value == null || r.id === 'spend') && !(client && r.id === 'spend') ? h('small', null, r.note) : null),
      h('td', { class: 'trk' }, bar(r)), h('td', { class: 'v' }, val),
      h('td', { class: 'pc' }, r.pct == null ? '' : (r.kind !== 'cost' && r.pct < 0 ? '−' : '') + pctText(Math.abs(r.pct))),
      h('td', { class: 'po' }, r.perOrder == null ? '' : signed(r.kind === 'cost' ? -r.perOrder : r.perOrder, cur)));
  };
  const table = h('table', { class: 'pl-st' },
    h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Line'), h('th', { scope: 'col' }, h('span', { class: 'sr' }, 'Bar')), h('th', { scope: 'col' }, 'Dollars'), h('th', { scope: 'col', class: 'pc' }, '% of store sales'), h('th', { scope: 'col', class: 'po' }, 'Per order'))),
    h('tbody', null, S.rows.map(rowEl)));
  const g = gateChart('plan-profit-breakdown', () => table);
  return block({ title: 'Profit breakdown', range: `${d.win.dates} · ${T.orders != null ? numText(T.orders, 'count') + ' orders' : ''}`, source: [S.source && S.source.name, 'costs: Triple Whale and brand cost rules'].filter(Boolean).join(' · '), brand: d.brand.name },
    g, S.state === 'ok' ? h('p', { class: 'pl-adds' }, S.addsUp ? 'Adds up: store sales minus every line is net profit' + (T.net == null ? ' (profit after ads with no fixed costs)' : '') + '.' : 'Some lines do not add up to the cent; the server totals are shown.') : null);
}

function dayChart(d, cur) {
  const D = d.now.days;
  if (D.state === 'held') return block({ title: 'Profit after ads by day', range: d.win.dates + ' · by day', source: 'Gross profit minus ad spend', brand: d.brand.name }, h('p', { class: 'pl-fn' }, 'Held back until the costs pass their check.'));
  const series = (D.series || []).map(p => ({ label: p.date, value: p.value }));
  if (series.filter(p => p.value != null).length < 1) return block({ title: 'Profit after ads by day', range: d.win.dates, brand: d.brand.name }, h('p', { class: 'pl-fn' }, D.stateNote || 'No days to draw yet.'));
  const prev = d.then && d.then.days && d.then.days.series ? d.then.days.series.map(p => ({ value: p.value, label: dayName(p.date) })) : null;
  const chart = gateChart('plan-profit-after-ads-by-day', () => barsChart({ series, compare: prev && prev.length === series.length ? prev : null, compareLabel: d.cw ? d.cw.dates : null, format: 'money', width: 960, height: 260,
    title: 'Profit after ads by day', lit: -1, tick: p => dayName(p.label), tipLabel: p => dayName(p.label), seriesLabel: 'Profit after ads' }));
  const lossWord = D.lossDays ? `${D.lossDays} of ${D.days} days lost money after ads` : `Every day made money after ads`;
  return block({ title: 'Profit after ads by day', range: d.win.dates + ' · by day', source: 'Gross profit minus ad spend', brand: d.brand.name, cls: 'pl-chart' },
    chart, h('p', { class: 'pl-sent' }, lossWord + '. The days add up to ' + signed(D.total, cur) + '.'));
}

function breakEvenBlock(d) {
  const m = d.mer, g = m.goal && m.goal.value != null ? +m.goal.value : null, be = d.breakEven && d.breakEven.value != null ? +d.breakEven.value : null;
  const R = d.rangeBreakEven;
  return block({ title: 'Break-even', range: d.win.dates + ' · ' + (d.merWord || 'Store MER'), source: d.webOnly ? 'Online store sales over ad spend without Amazon ads' : 'Store sales over all ad spend', brand: d.brand.name },
    h('div', { class: 'pl-be' },
      m.value != null ? bullet({ value: m.value, goal: g, breakEven: be, label: d.merWord || 'Store MER', width: 520 }) : h('p', { class: 'pl-fn' }, m.stateNote || 'No Store MER for these dates'),
      h('dl', null, h('dt', null, d.merWord || 'Store MER'), h('dd', null, ratio(m.value)),
        h('dt', null, 'Break-even MER, this range'), h('dd', null, ratio(R.value)),
        h('dt', null, R.note), h('dd', { class: 'pl-fn', style: { fontWeight: 400, fontSize: '12px' } }, g != null ? 'Goal ' + ratio(g) : 'No MER goal set')),
      fullyLoadedLine(d) ? h('p', { class: 'pl-fn' }, fullyLoadedLine(d)) : null));
}

function firstOrderBlock(d, cur) {
  addStyles('gallery-v6', GALLERY_CSS);
  const F = d.firstOrder;
  const w = F.window && F.window.from ? F.window.from.slice(5).replace('-', '/') + ' to ' + F.window.to.slice(5).replace('-', '/') : null;
  const days = F.window && +F.window.days > 0 ? +F.window.days : 90;
  const body = F.state === 'ok' ? gateChart('plan-first-order-profit', () => waterfall({ rows: F.rows, format: 'money', title: 'First order profit' }))
    : h('p', { class: 'pl-fn' }, F.state === 'held' ? 'Held back until the costs pass their check.' : F.stateNote === 'No new customer orders in the window' || (d.firstOrder.aov == null && d.customersError == null) ? 'Needs order history. Shopify full order history is being connected.' : F.stateNote);
  return block({ title: 'First order profit', range: `Last ${days} days${w ? ` (${w})` : ''} · one average first order`, source: 'New customer AOV, store margin, cost per new customer', brand: d.brand.name },
    body, F.state === 'ok' ? h('p', { class: 'pl-sent' }, F.left >= 0 ? `${money(F.left, cur)} left on an average first order after its cost. The first order pays for itself.` : `${money(-F.left, cur)} short on an average first order. It needs the repeat order.`) : null,
    F.thin ? h('p', { class: 'pl-fn' }, 'Small sample: under 50 new customers.') : null);
}

function fixedBlock(d, S, cur, client) {
  if (S.state !== 'ok') return null;
  const T = S.totals, items = T.fixedItems || [];
  const link = client ? null : h('a', { href: settingsHref(d.brand), class: 'pl-fn' }, 'Edit in Brand settings');
  if (!(T.fixed > 0)) return block({ title: 'Fixed costs', range: d.win.dates, source: 'Brand settings', brand: d.brand.name }, h('p', { class: 'pl-fn' }, 'No fixed costs set. Add rent, software or salaries and Net profit shows.'), link);
  return block({ title: 'Fixed costs', range: d.win.dates + ' · in this range', source: 'Brand settings', brand: d.brand.name },
    h('table', { class: 'pl-fixed' },
      client ? null : h('tbody', null, items.slice().sort((a, b) => (b.amount || 0) - (a.amount || 0)).map(it => h('tr', null, h('td', null, it.name || 'Fixed cost'), h('td', null, columnText(it.amount, 'money', { cur, whole: T.fixed >= 1000 }))))),
      h('tfoot', null, h('tr', null, h('td', null, 'Total'), h('td', null, columnText(T.fixed, 'money', { cur, whole: T.fixed >= 1000 }))))), link);
}

function render(el, ctx, d) {
  style();
  if (!ctx.brand) return put(el, empty({ title: 'Pick a brand', text: 'Profit shows one brand at a time. Choose one from the switcher at the top.' }));
  const client = isClientView({ session: ctx.session, query: hashQuery(), sample: isSample() }) || clientView();
  const S = d.now.statement, cur = d.brand.currency || 'USD';
  ctx.setHead({ title: 'Profit', asOf: S.asOf });
  if (S.state === 'error') return put(el, errorState({ title: 'Profit did not load', text: S.stateNote }));
  /* the new look: its own page on the v7 kit (profit7.js) */
  if (isV7()) { el.replaceChildren(); renderProfitV7(el, ctx, d, { client, mode: ctx.mode }); return; }
  put(el, h('div', { class: 'pl' },
    h('p', { class: 'pl-head' }, h('b', null, d.win.dates), d.cw ? h('span', null, 'compared with ' + d.cw.dates) : null, h('span', null, 'Store sales: ' + [S.source && S.source.name, d.sales.asOf ? 'as of ' + relativeTime(d.sales.asOf) : null].filter(Boolean).join(' · '))),
    costStrip(d, S), tiles(d, S, S.totals, cur, client), statement(d, S, cur, client), dayChart(d, cur), breakEvenBlock(d), firstOrderBlock(d, cur), fixedBlock(d, S, cur, client)));
}

export default {
  title: 'Profit',
  controls: ['range', 'compare', 'mode'],
  async load(ctx) {
    if (!ctx.brand) return null;
    return loadProfit(ctx.brand, ctx.win, ctx.compare);
  },
  render(el, ctx, d) {
    try { render(el, ctx, d); } catch (e) { console.error(e); swap(el, errorState({ title: 'Could not draw Profit', text: (e && e.message) || '' })); }
  },
};
