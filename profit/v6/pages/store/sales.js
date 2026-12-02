/* Store > Sales (route #/brand/<brand>/store/sales). What the store sold: the tiles (the same metrics as Home), the
   Store sales chart with the Store MER line (by hour on one day, else by day, week or month), the sales breakdown
   from gross to store sales (checked against the tile), the day table (its total is the tiles), Amazon and TikTok
   Shop when they sold, and two charts that only draw on sample numbers. Read only. Reads: reads.js salesRead. */

import { h, ic, swap, numText, kpiTile, dataTable, empty, errorState, grainFor, grainLabel, bucketize, bucketRatio, bucketTick, bucketLabel, grainChart, grainToggle, dayTag,
  heatmap, histogram, gateChart, hbar } from '../../kit.js';
import { block, notConnected } from '../../kit/blocks.js';
import { addsUp } from '../../kit/layout.js';
import { pointName } from '../../kit/ember.js';
import { datesLabel } from '../../fmt.js';
import { settingNow, saveSetting } from '../../data.js';
import { scopeOf, rebaseMer } from '../../metrics.js';
import { salesRead } from './reads.js';
import { sampleOrderHeat, sampleOrderValues } from './sample.js';
import { storeStyles } from './style.js';
import { isV7 } from '../../look.js';
import { renderSalesV7 } from './sales7.js';

const isPhone = () => typeof matchMedia === 'function' && matchMedia('(max-width: 600px)').matches;
const LIVE = ['ok', 'stale', 'partial_day'];

/** One kpiTile from a Metric (shared by the Store pages). extra: { foot, better, cmpWord }. */
export function tileFor(m, { foot = null, better, cmpWord = null } = {}) {
  const c = m.compare && m.compare.value != null ? m.compare : null;
  const cmp = c ? (c.window && c.window.dates ? c.window.dates + ' ' : 'Was ') + numText(c.value, m.format, { cur: m.currency }) : m.compareNote || '';
  const st = m.state === 'not_connected' ? 'not_connected' : m.state === 'error' ? 'error' : 'ok';
  return kpiTile({ key: m.key, label: m.label, source: m.source, logo: m.source && m.source.id, formula: m.definition && m.definition.formula, value: m.value, format: m.format, cur: m.currency,
    change: c ? c.deltaPct : null, changeLabel: cmpWord || (c && c.window ? 'vs ' + c.window.dates : null), cmp, state: st, errorText: m.stateNote, better,
    foot: foot != null ? foot : LIVE.includes(m.state) ? '' : m.stateNote || '', connectHref: false });
}
const tileRow = tiles => h('div', { class: 'st-tiles', style: { '--tc': String(tiles.length) } }, tiles);
const rateFoot = m => (m.rate != null ? numText(m.rate, 'pct') + ' ' + m.rateLabel : m.stateNote || '');

function chartBlock(ctx, d) {
  const win = ctx.win, b = ctx.brand, phone = isPhone();
  const box = h('div');
  const goal = d.goal && d.goal.value != null && d.goal.measure === 'store_mer' ? +d.goal.value : null;
  const head = { title: 'Store sales and Store MER', source: [d.sales.source && d.sales.source.name, 'Ad spend: each platform'].filter(Boolean).join(' · ') };
  if (win.days === 1) {
    const day = d.hours;
    if (!day || !day.sales) {
      box.append(empty({ title: 'No hourly sales for ' + dayTag(win.to), text: (day && day.stateNote) || 'Pick a longer range at the top to see sales by day.' }));
      return block({ ...head, range: (win.dates || '') + ' · by hour' }, box);
    }
    const rb = rebaseMer(day.mer, d.mer && d.mer.state !== 'error' ? d.mer.value : null);
    const c = grainChart({ grain: 'hour', hours: day.sales, lastWeek: d.cmpHours && d.cmpHours.sales ? d.cmpHours.sales : null, lastLabel: d.cmpHours ? dayTag(d.cmpHours.date) : 'Compare',
      mer: rb.mer, goal, now: day.today ? day.now : null, dayLabel: day.today ? 'Today' : dayTag(day.date), title: 'Sales by hour, ' + dayTag(day.date),
      width: phone ? 420 : 920, showMer: true, showLast: true });
    box.append(c.el);
    return block({ ...head, range: (win.dates || dayTag(win.to)) + ' · by hour' }, box);
  }
  const draw = () => {
    const info = grainFor(win, settingNow('store:sales:grain', null));
    const g = info.grain;
    const sales = d.sales, spend = d.spend;
    const cw = sales.compare && sales.compare.window ? sales.compare.window : null;
    const bk = bucketize(sales.series || [], g, { from: win.from, to: win.to });
    const cb = cw && sales.compareSeries ? bucketize(sales.compareSeries, g, { from: cw.from, to: cw.to }) : null;
    if (!bk.length) { swap(box, errorState({ title: 'Store sales did not load', text: sales.stateNote || 'Nothing was read for these dates.' })); return; }
    const merB = spend.series ? bucketRatio(sales.series || [], spend.series, g, { from: win.from, to: win.to }) : null;
    const mer = merB && merB.some(x => x.value != null) ? bk.map(x => { const m = merB.find(y => y.key === x.key); return m ? m.value : null; }) : null;
    const series = bk.map((x, i) => ({ key: x.key, value: x.value, full: x.full, days: x.days, tick: bucketTick(x.key, g), tip: g === 'day' ? dayTag(x.key) : bucketLabel(x, g),
      cmpTip: cb && cb[i] ? (g === 'day' ? dayTag(cb[i].key) : datesLabel(cb[i].from, cb[i].to)) : null }));
    const c = grainChart({ store: true, grain: g, series, compare: cb ? bk.map((x, i) => (cb[i] ? cb[i].value : null)) : null, compareLabel: cw ? datesLabel(cw.from, cw.to) : 'Compare',
      seriesLabel: win.dates, mer, goal, showMer: !!settingNow('store:sales:mer', true), onToggle: v => saveSetting('store:sales:mer', v),
      lit: -1, format: 'money', width: phone ? 420 : 920, height: phone ? 240 : 360, title: `Store sales ${grainLabel(g)}, ${win.dates}` });
    const tog = grainToggle({ info, onChange: id => { saveSetting('store:sales:grain', id); draw(); } });
    swap(box, tog ? h('div', { class: 'st-seg no-export' }, tog) : null, c.el, spend.seriesNote ? h('p', { class: 'st-foot' }, 'Store MER by ' + g + ': ' + spend.seriesNote + '.') : null);
    rangeEl.textContent = win.dates + ' · ' + grainLabel(g);
  };
  const el = block({ ...head, range: win.dates }, box);
  const rangeEl = el.querySelector('.eb-meta') || h('span');
  draw();
  return el;
}

function walkBlock(ctx, d) {
  const w = d.walk, cur = ctx.brand.currency;
  const range = ctx.win.dates + (w.prevTotal != null && w.rows.some(r => r.prev != null) ? ' · against the previous period' : '');
  if (w.state !== 'ok' || !w.rows.length) return block({ title: 'Sales breakdown', range, source: (w.source && w.source.name) || 'Shopify' }, empty({ title: 'No breakdown for these dates', text: w.stateNote || 'The store read sent no gross sales.' }));
  const gross = w.rows[0].value;
  const hasPrev = w.rows.some(r => r.prev != null);
  const money = v => numText(v, 'money', { cur });
  const ruleOk = w.equalsStoreSales && d.sales.value != null && Math.abs(w.total - d.sales.value) < 0.01;
  const head = h('thead', null, h('tr', null, h('th', { scope: 'col' }, ''), h('th', { scope: 'col' }, 'Amount'), h('th', { scope: 'col', class: 'bar' }, h('span', { class: 'vh' }, 'Share of gross')), h('th', { scope: 'col' }, 'Of gross'),
    hasPrev ? h('th', { scope: 'col' }, 'Previous') : null, hasPrev ? h('th', { scope: 'col' }, 'Change') : null));
  const body = h('tbody', null, w.rows.map((r, i) => h('tr', null,
    h('td', null, h('span', { class: 'op', 'aria-hidden': 'true' }, i === 0 ? '' : r.sign < 0 ? '−' : '+'), r.label,
      r.note ? h('span', { class: 'st-note', title: r.noteDef || null }, r.note) : null),
    h('td', { class: 'num' }, (r.sign < 0 ? '−' : '') + money(r.value)),
    h('td', { class: 'bar' }, hbar({ value: r.value, max: gross, height: 6, kind: r.sign < 0 ? 'part' : 'data' })),
    h('td', { class: 'num' }, r.pctOfGross != null ? numText(r.pctOfGross, 'pct') : ''),
    hasPrev ? h('td', { class: 'num' }, r.prev != null ? money(r.prev) : '') : null,
    hasPrev ? h('td', { class: 'num' }, r.changePts != null ? (Math.abs(r.changePts) < 0.05 ? '0.0 pts' : (r.changePts > 0 ? '+' : '−') + Math.abs(r.changePts).toFixed(1) + ' pts') : '') : null)));
  const foot = h('tbody', null, h('tr', { class: 'total' },
    h('td', null, 'Store sales', h('span', { class: 'st-check' + (ruleOk ? '' : ' off'), title: ruleOk ? 'Equals the Store sales tile' : 'Does not equal the Store sales tile' }, ic(ruleOk ? 'check' : 'alert'), ruleOk ? 'Equals the tile' : 'Off from the tile')),
    h('td', { class: 'num' }, money(w.total)), h('td', { class: 'bar' }), h('td', { class: 'num' }, w.totalPctOfGross != null ? numText(w.totalPctOfGross, 'pct') : ''),
    hasPrev ? h('td', { class: 'num' }, w.prevTotal != null ? money(w.prevTotal) : '') : null, hasPrev ? h('td') : null));
  return block({ title: 'Sales breakdown', range, source: (w.source && w.source.name) || 'Shopify' },
    h('div', { class: 'st-scroll' }, h('table', { class: 'st-walk', 'aria-label': 'Sales breakdown, gross sales to store sales' }, head, body, foot)),
    h('p', { class: 'st-foot' }, ['Store sales: ' + w.includes, w.compareNote].filter(Boolean).join('. ') + '.'));
}

function daysBlock(ctx, d) {
  const t = d.days, cur = ctx.brand.currency;
  const rows = t.rows.map(r => ({ ...r, id: r.date, name: pointName(r.date) }));
  const check = addsUp(rows, t.total, ['sales', 'orders', 'newCustomers', 'spend']);
  const columns = [
    { id: 'name', label: 'Day', format: 'text', pinned: true, value: r => r.date, cell: r => r.name },
    { id: 'sales', label: 'Store sales', format: 'money', source: d.sales.source && d.sales.source.id },
    { id: 'orders', label: 'Orders', format: 'count' },
    { id: 'aov', label: 'AOV', format: 'money_precise' },
    { id: 'newCustomers', label: 'New customers', format: 'count' },
    { id: 'spend', label: 'Ad spend', format: 'money', source: 'mixed' },
    { id: 'mer', label: 'Store MER', format: 'ratio' },
  ];
  const tb = dataTable({ id: 'store.sales.days', label: 'Sales by day', columns, rows, total: { ...t.total, name: 'Total' }, currency: cur, sort: { by: 'name', dir: 'asc' } });
  const off = check.off.map(o => ({ sales: 'store sales', orders: 'orders', newCustomers: 'new customers', spend: 'ad spend' }[o.key]));
  return block({ title: 'Sales by day', range: ctx.win.dates + ' · total = the tiles', source: 'Store and ad platforms', flush: true }, tb.el,
    !check.ok ? h('p', { class: 'st-foot' }, 'The days do not add up to the total for ' + off.join(' and ') + (t.spendNote ? ': ' + t.spendNote : '') + (t.sample ? ' (a gap in the sample world’s spend by day, not in the live reads)' : '') + '.') : null);
}

function channelsBlock(ctx, d) {
  const c = d.channels;
  if (!c.show) return null;
  const columns = [
    { id: 'name', label: 'Sales channel', format: 'text', pinned: true },
    { id: 'sales', label: 'Sales', format: 'money' },
    { id: 'orders', label: 'Orders', format: 'count' },
    { id: 'share', label: 'Share', format: 'pct' },
  ];
  const rows = c.rows.map(r => ({ ...r, name: r.label + (r.note ? ' (' + r.note + ')' : '') }));
  return block({ title: 'Sales by channel', range: ctx.win.dates, source: 'Store read and Triple Whale', flush: true },
    dataTable({ id: 'store.sales.channels', label: 'Sales by channel', columns, rows, total: { name: 'Total', sales: c.total }, currency: ctx.brand.currency, chooser: false, views: false }).el);
}

function sampleCharts(ctx) {
  const heat = sampleOrderHeat(), vals = sampleOrderValues();
  const a = gateChart('store-sales-orders-by-day-and-hour', () => block({ title: 'Orders by day and hour', range: 'Sample numbers · orders by weekday and 3 hour block', source: 'Sample' },
    heatmap({ rows: heat.rows, cols: heat.cols, format: 'count', rowHead: 'Day', title: 'Orders by day and hour', cellText: v => numText(v, 'count') })), { data: 'sample' });
  const b = gateChart('store-sales-order-value-distribution', () => block({ title: 'Order value distribution', range: 'Sample numbers · orders by order value', source: 'Sample' },
    histogram({ bins: vals.bins, median: vals.median, format: 'money', unit: 'orders', width: isPhone() ? 380 : 900, height: 200, title: 'Order value distribution' })), { data: 'sample' });
  return [a, b];
}

export default {
  title: 'Sales',
  controls: ['range', 'compare'],
  async load(ctx) {
    if (!ctx.brand) return { agency: true };
    return salesRead(ctx.brand, ctx.win, { compare: ctx.compare, v7: isV7() });
  },
  render(el, ctx, d) {
    storeStyles();
    if (d.agency) { ctx.setHead({ title: 'Sales' }); el.append(empty({ title: 'Pick a brand', text: 'Store pages read one brand at a time. Pick one at the top.' })); return; }
    const s = d.sales;
    ctx.setHead({ title: 'Sales', asOf: s.asOf, sources: [{ id: s.source ? s.source.id : 'shopify', name: s.source ? s.source.name : 'Shopify', asOf: s.asOf ? Date.parse(s.asOf) : null, state: s.state === 'error' ? 'error' : 'ok' }] });
    if (s.state === 'not_connected') { el.append(empty({ title: 'The store is not connected', text: 'Connect Shopify or Triple Whale in Brand settings to see store sales.', icon: 'plug' })); return; }
    /* the new look: its own page (sales7.js), sharing this look's tiles, walk and hour chart */
    if (isV7()) {
      renderSalesV7(el, ctx, d, { tileFor, walkBlock: () => gateChart('store-sales-sales-breakdown', () => walkBlock(ctx, d)),
        hourChart: () => gateChart('store-sales-store-sales-and-store-mer', () => chartBlock(ctx, d)), sampleCharts: () => sampleCharts(ctx) });
      return;
    }
    const cmpWord = s.compare && s.compare.window ? 'vs ' + s.compare.window.dates : null;
    const tiles = tileRow([tileFor(s, { cmpWord }), tileFor(d.orders, { cmpWord }), tileFor(d.aov, { cmpWord }), tileFor(d.nc, { cmpWord }),
      tileFor(d.disc, { foot: rateFoot(d.disc), better: 'down', cmpWord }), tileFor(d.refunds, { foot: rateFoot(d.refunds), better: 'down', cmpWord })]);
    const [heat, hist] = sampleCharts(ctx);
    const missing = notConnected('Orders by day and hour, and order value distribution: not connected yet. They need a read of each order; with ?sample=1 they draw on sample numbers');
    el.append(h('div', { class: 'st' },
      tiles, h('p', { class: 'st-scope' }, 'Store sales: ' + scopeOf(s).label),
      gateChart('store-sales-store-sales-and-store-mer', () => chartBlock(ctx, d)), gateChart('store-sales-sales-breakdown', () => walkBlock(ctx, d)), daysBlock(ctx, d), channelsBlock(ctx, d), heat, hist, missing));
  },
};
