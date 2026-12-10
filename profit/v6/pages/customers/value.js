/* Customers > Value (route #/brand/<brand>/customers/value). What a customer is worth over time against what one
   costs, how fast they come back, and what they buy first. One read: /api/customers (reads.js customersFor), plus
   the Cost per new customer metric over the last 90 days (the same number as Home). The range at the top drives only
   "New vs returning customers"; every other block names its own window. Numbers come from metrics.js shapers. */

import { h, block, kpiTile, lineArea, barsChart, stepChart, flowChart, dataTable, stackBar, cellBar, empty, errorState, gateChart, notConnected, numText, tooltip } from '../../kit.js';
import * as M from '../../metrics.js';
import { session } from '../../session.js';
import { customersFor, costFor, profitFirstOrder, costToWin, rangeFor } from './reads.js';
import { productThumbs } from './sample.js';
import { isSample } from '../../data.js';
import { monthName, ltvSentence, countedLines, NEEDS_HISTORY, hasHistory, phoneNow, chartWidth } from './model.js';
import { customersStyles } from './style.js';
import { isV7 } from '../../look.js';
import { renderV7 } from './value7.js';

const isClient = () => { const s = session(); return s.role === 'client' || !!s.asClient; };
const COHORT_COST = 'That month’s ad spend over Triple Whale’s new customer orders that month (the tile above uses every platform’s spend over the store’s new customers, last 90 days)';
const SRC_NAME = { meta: 'Meta', google: 'Google', tiktok: 'TikTok', other_ads: 'Other ads', email: 'Email and SMS', own: 'Organic and direct' };

export default {
  /* Menu v2: the new look calls this tab Customers > Overview */
  title: () => (isV7() ? 'Overview' : 'Customer value'),
  controls: ['range'],
  async load(ctx) {
    if (!ctx.brand) return { agency: true };
    if (!hasHistory(ctx.brand)) return { noHistory: true };
    /* the channel Venn moved to Channel overlap (Dec 2): Value reads no paths */
    /* cost to win = Plan > Profit's (2026-12-06 audit); the range tiles = Home's and Store's metrics */
    const [c, cost90, first, range] = await Promise.all([customersFor(ctx.brand, ctx.win), costFor(ctx.brand).catch(() => null),
      profitFirstOrder(ctx.brand, ctx.win).catch(() => null), isV7() ? rangeFor(ctx.brand, ctx.win).catch(() => null) : null]);
    return { ...c, cost: costToWin(first, cost90), first, range };
  },
  render(el, ctx, d) {
    customersStyles();
    ctx.setHead({ title: isV7() ? 'Overview' : 'Customer value', sub: isV7() ? 'Customer value: what a customer is worth over time' : null, asOf: d && d.asOf ? new Date(d.asOf).toISOString() : null,
      sources: d && d.answer ? [{ id: 'triple_whale', name: 'Triple Whale orders', asOf: d.asOf, state: 'ok' }] : [] });
    if (d.agency) { el.append(empty({ title: 'Pick a brand', text: 'Customer value is read one brand at a time.' })); return; }
    if (d.noHistory) { el.append(empty({ title: NEEDS_HISTORY.title, text: NEEDS_HISTORY.text, icon: 'clock' })); return; }
    if (d.state === 'error') { el.append(errorState({ title: 'Customer value did not answer', text: d.stateNote || 'Nothing was read. Try again in a minute.' })); return; }
    const J = M.journeyOf(d.answer);
    if (J.state === 'not_connected') { el.append(empty({ title: NEEDS_HISTORY.title, text: J.stateNote || NEEDS_HISTORY.text, icon: 'clock' })); return; }
    if (J.state !== 'ok') { el.append(empty({ title: 'No customer history yet', text: J.stateNote })); return; }

    if (isV7()) { renderV7(el, ctx, d); return; }
    const mctx = { brand: ctx.brand, win: ctx.win, asOf: d.asOf };
    const cur = ctx.brand.currency || 'USD';
    const tiles = M.valueTilesFrom(d.answer, d.cost, mctx);
    const curve = M.ltvCurveFrom(d.answer, tiles.cost, mctx);
    const gaps = M.gapBinsFrom(d.answer, mctx);
    const steps = M.repeatStepsFrom(d.answer, mctx);
    const cohorts = M.cohortRowsFrom(d.answer, mctx);
    const nvr = M.newVsReturningFrom(d.answer.journey.window, null, mctx);
    const flow = M.firstProductFlowFrom(d.answer, mctx, { thumbs: isSample() ? productThumbs() : null });
    const missing = [];
    const page = h('div', { class: 'cu' });

    /* 1. tiles */
    const t = tiles;
    const costWin = t.cost && t.cost.window ? t.cost.window.dates : 'Last 90 days';
    page.append(h('div', { class: 'cu-tiles' },
      kpiTile({ key: 'customer_ltv_90', label: '90-day LTV', source: t.ltv.source, value: t.ltv.value, format: 'money', cur, state: t.ltv.state === 'pending' ? 'ok' : t.ltv.state,
        cmp: t.ltv.customers != null ? numText(t.ltv.customers, 'count') + ' customers old enough' : '', foot: 'All order history' + (t.ltv.low ? ', thin sample' : '') }),
      kpiTile({ key: 'cac', label: 'Cost per new customer', source: t.cost.source, value: t.cost.value, format: 'money', cur, state: t.cost.state === 'error' ? 'error' : 'ok', errorText: t.cost.stateNote,
        cmp: 'Ad spend over new customers', foot: costWin }),
      kpiTile({ key: 'customer_ltv_cost', label: 'LTV / cost', logo: 'app', value: t.ratio.value, format: 'ratio', cur, state: t.ratio.state === 'error' ? 'error' : 'ok', errorText: t.ratio.stateNote,
        cmp: t.ratio.value == null && t.ratio.stateNote ? t.ratio.stateNote : '90-day LTV over cost per new customer', foot: 'Above 1.00x: a customer pays back their cost in sales' }),
      kpiTile({ key: 'customer_repeat_rate', label: 'Repeat rate', source: t.repeat.source, value: t.repeat.value, format: 'pct', cur, cmp: 'Customers with 2 or more orders', foot: 'All order history' })));

    /* 2. Customer LTV */
    const ltvChart = gateChart('customers-value-customer-ltv', () => {
      const pts = curve.points;
      const marks = curve.cost != null ? [{ value: curve.cost, label: 'Cost per new customer ' + numText(curve.cost, 'money', { cur }), kind: 'be' }] : [];
      return lineArea({ series: pts.map(p => ({ label: p.label, value: p.ltv })), compare: curve.margin != null ? pts.map(p => ({ label: p.label, value: p.afterCost })) : null,
        compareLabel: curve.afterCostLabel, seriesLabel: 'LTV, sales per customer', format: 'money', marks, xLabels: 'all', tick: p => p.label,
        tipLabel: p => { const q = pts.find(x => x.label === p.label); return p.label + (q && q.customers != null ? ', ' + numText(q.customers, 'count') + ' customers' + (q.low ? ' (thin)' : '') : ''); },
        width: chartWidth(1100), height: phoneNow() ? 220 : 300, title: 'Customer LTV by days since the first order' });
    });
    if (ltvChart) {
      const low = curve.points.filter(p => p.low).map(p => p.label);
      page.append(block({ title: 'Customer LTV', range: 'All order history, by days since the first order', source: 'Triple Whale orders' },
        ltvChart, h('p', { class: 'cu-say' }, ltvSentence(curve)),
        curve.margin != null ? h('p', { class: 'cu-note' }, 'Dashed: after product cost, from brand costs (' + Math.round(curve.margin * 100) + '% margin). Cost line: ' + costWin + '.') : h('p', { class: 'cu-note' }, 'No product cost set: payback is not worked out. Edit costs in Brand settings.'),
        low.length ? h('p', { class: 'cu-note' }, low.join(', ') + ': under 30 customers old enough, read it as early.') : null));
    }

    /* 3. Days to second order */
    if (gaps.state === 'ok') {
      const c = gateChart('customers-repeat-days-to-second-order', () => barsChart({ series: gaps.bins.map(b => ({ label: b.label, value: b.count })), lit: gaps.medianBin, format: 'count',
        tick: p => p.label, tipLabel: (p, i) => p.label + ' days' + (i === gaps.medianBin ? ' (the median is here)' : ''), seriesLabel: 'Customers', width: chartWidth(1100), height: 220, title: 'Days to second order' }));
      if (c) page.append(block({ title: 'Days to second order', range: (gaps.median != null ? 'Median ' + gaps.median + ' days (the lit bar)' : 'No median yet') + ' · ' + numText(gaps.total, 'count') + ' repeat customers', source: 'Triple Whale orders' }, c));
    } else if (gaps.state === 'pending') missing.push('Days to second order by bucket');

    /* 4. Repeat rate by days since first order */
    const st = gateChart('customers-repeat-repeat-rate-by-days-since-first-order', () => stepChart({ series: steps.series, format: 'pct', width: chartWidth(1100), height: 200, seriesLabel: 'Came back by then', title: 'Repeat rate by days since first order' }));
    if (st) page.append(block({ title: 'Repeat rate by days since first order', range: 'Share of customers old enough who ordered again by that day', source: 'Triple Whale orders' }, st));

    /* 5. Cohorts */
    const coh = gateChart('customers-value-repeat-rate-by-cohort', () => {
      const maxRate = Math.max(0.0001, ...cohorts.rows.map(r => r.repeatRate || 0));
      return dataTable({ id: 'customers.cohorts', label: 'Repeat rate by cohort', currency: cur, rows: cohorts.rows.map(r => ({ ...r, id: r.month })),
        columns: [
          { id: 'month', label: 'First order month', format: 'text', value: r => r.month, cell: r => h('span', null, monthName(r.month), r.tooNew ? h('span', { class: 'cu-tag', style: { marginLeft: '6px' } }, 'Too new') : null) },
          { id: 'customers', label: 'Customers', format: 'count' },
          { id: 'repeatRate', label: 'Repeat rate', format: 'pct', align: 'right', cell: r => cellBar({ value: r.repeatRate, max: maxRate, format: 'pct' }) },
          { id: 'ltv90', label: '90-day LTV', format: 'money', cell: r => (r.tooNew ? h('span', { class: 'cu-tag' }, 'Too new') : r.ltv90 == null ? '' : numText(r.ltv90, 'money', { cur })) },
          { id: 'ltvNow', label: 'LTV so far', format: 'money' },
          { id: 'cost', label: 'Cost per new customer, that month', format: 'money', cell: r => { if (r.cost == null) return ''; const c = h('span', null, numText(r.cost, 'money', { cur })); tooltip(c, COHORT_COST); return c; } },
          { id: 'ltvCost', label: 'LTV / cost', format: 'ratio', cell: r => { if (r.ltvCost == null) return ''; const c = h('span', null, numText(r.ltvCost, 'ratio')); tooltip(c, '90-day LTV over that month’s cost per new customer'); return c; } },
        ] }).el;
    });
    if (coh) page.append(block({ title: 'Repeat rate by cohort', range: 'Last 14 first order months, newest first. Too new: not every customer in the month is 90 days in. Cost per new customer here is that month’s ad spend over Triple Whale’s new customer orders that month', source: 'Triple Whale orders and spend', flush: true }, coh));

    /* 6. New vs returning (the range) */
    const nv = gateChart('customers-repeat-new-vs-returning-customers', () => (nvr.now ? h('div', { class: 'cu-split' },
      h('div', { class: 'cu-split-r' }, h('span', null, 'Orders'), stackBar({ parts: [{ label: 'New', value: nvr.now.orders.new }, { label: 'Returning', value: nvr.now.orders.returning }], format: 'count', label: 'Orders, new vs returning' })),
      h('div', { class: 'cu-split-r' }, h('span', null, 'Sales'), stackBar({ parts: [{ label: 'New', value: nvr.now.sales.new }, { label: 'Returning', value: nvr.now.sales.returning }], format: 'money', label: 'Sales, new vs returning' })))
      : empty({ title: 'No orders in this range yet' })));
    if (nv) page.append(block({ title: 'New vs returning customers', range: (ctx.win.dates || '') + ' · returning = bought before the range opened', source: 'Triple Whale orders' }, nv));

    /* 7. First product */
    const fp = gateChart('customers-value-first-product', () => flowChart({ columns: flow.columns, links: flow.links, columnLabels: ['First product', 'Second order'], valueLabel: 'Customers', format: 'count',
      width: chartWidth(1240), height: phoneNow() ? 360 : 460, title: 'First product to the product in the second order', view: phoneNow() ? 'table' : 'chart' }));
    if (fp && flow.rows.length) {
      const tbl = dataTable({ id: 'customers.first-product', label: 'First products', rows: flow.rows.map(r => ({ ...r, id: r.name })), columns: [
        { id: 'name', label: 'First product', format: 'text' }, { id: 'customers', label: 'Customers', format: 'count' }, { id: 'share', label: 'Share', format: 'pct' },
        { id: 'repeat90', label: 'Came back in 90 days', format: 'pct' }] }).el;
      page.append(block({ title: 'First product', range: 'Customers first seen after the first 60 days of history; the top 3 next products each. Under 10 customers: no repeat rate', source: 'Triple Whale carts', cls: 'cu-flow' }, fp, tbl));
    }

    /* 10. First and repeat orders by channel: sample only until the lead wires it (registry needs_source) */
    const src = d.answer.journey.sources || {};
    const ch = gateChart('customers-value-first-and-repeat-orders-by-channel', () => h('div', { class: 'cu-split' },
      ...[['First orders', src.first || []], ['Repeat orders', src.repeat || []]].map(([label, list]) => h('div', { class: 'cu-split-r' }, h('span', null, label),
        stackBar({ parts: list.map(x => ({ label: SRC_NAME[x.source] || x.source, value: x.orders })), format: 'count', label })))), { data: 'sample' });
    if (ch) page.append(block({ title: 'First and repeat orders by channel', range: 'Last click source, all order history', source: 'Triple Whale orders' }, ch));
    else missing.push('First and repeat orders by channel');

    /* 8. How this is counted */
    page.append(block({ title: 'How this is counted', tag: 'h3', share: false }, h('ul', { class: 'cu-counted' }, countedLines(d.answer).map(l => h('li', null, l)))));

    /* one "Not in the app yet" block, team only */
    if (missing.length && !isClient()) { const n = notConnected(missing.join(', ') + ': not connected yet'); if (n) page.append(n); }
    el.append(page);
  },
};
