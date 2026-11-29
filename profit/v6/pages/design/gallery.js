/* #/design, the batch 1b kit section: the one number rule, grain by range, the dot ladder, and the chart gallery's
   generic parts (step, histogram with a median, cohort heatmap, overlap matrix, flow with a table, LTV lines, table
   in-cell bars, the zero-result row flag, the last-loaded empty chart). Sample world only (Northlake Golf); every
   number below is made up here, never read. */

import { h, dataTable } from '../../kit.js';
import { block } from '../../kit/blocks.js';
import { bigNumber, numText } from '../../kit/number.js';
import { grainFor, bucketize, grainLabel } from '../../kit/grain.js';
import { grainChart, lineArea, bullet, splitBar, spark, dotValue } from '../../kit/ember.js';
import { stepChart, histogram, heatmap, matrix, flowChart, multiLine, cellBar, grainToggle } from '../../kit/gallery.js';
import { lastLoadedChart } from '../../kit/states.js';
import { DAY } from './ember.js';

const BRAND = 'Northlake Golf';
/* a steady made-up series: weekly rhythm, slow growth, a little noise (seeded, so screenshots match) */
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const day = (start, i) => { const d = new Date(start + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + i); return d.toISOString().slice(0, 10); };
const series = (start, n, base) => Array.from({ length: n }, (_, i) => ({ date: day(start, i), value: Math.round(base * (1 + i / n * 0.4) * (1 + 0.25 * Math.sin(i / 1.1)) * (0.85 + rnd() * 0.3)) }));

const svgThumb = c => 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="5" fill="${c}"/><circle cx="12" cy="11" r="5" fill="#fff" opacity=".85"/></svg>`);

export function gallerySec() {
  const s90 = series('2026-08-31', 91, 9000), p90 = series('2026-06-01', 91, 8200);
  const g90 = grainFor({ from: '2026-08-31', to: '2026-11-29' });
  const weekBox = h('div');
  const drawWeek = grain => {
    const cur = bucketize(s90, grain, { from: '2026-08-31', to: '2026-11-29' }), prev = bucketize(p90, grain, { from: '2026-06-01', to: '2026-08-30' });
    weekBox.replaceChildren(grainChart({ grain, series: cur, compare: prev.map(b => b.value), compareLabel: 'Jun 1 to Aug 30', format: 'money', title: 'Store sales ' + grainLabel(grain), width: 560 }).el);
  };
  drawWeek(g90.grain);
  const wk7 = series('2026-11-21', 7, 11000), wkp = series('2026-11-14', 7, 10200);
  const orders = Array.from({ length: 260 }, () => Math.round((40 + rnd() * 70 + (rnd() < 0.2 ? 120 * rnd() : 0)) * 100) / 100);
  const cohorts = ['Jun 2026', 'Jul 2026', 'Aug 2026', 'Sep 2026', 'Oct 2026', 'Nov 2026'].map((label, i) => ({ label, note: (620 - i * 40) + ' customers', cells: Array.from({ length: 6 }, (_, m) => (m === 0 ? 1 : m < 6 - i ? Math.max(0.02, 0.22 / m + rnd() * 0.04) : null)) }));
  const chans = ['Meta', 'Google', 'Email', 'Direct'];
  const over = [[0, 312, 410, 188], [312, 0, 156, 97], [410, 156, 0, 220], [188, 97, 220, 0]];
  const prods = [{ id: 'a1', label: 'Tour Wedge 56', value: 420, thumb: svgThumb('#FF7A1A') }, { id: 'a2', label: 'Range Glove', value: 260, thumb: svgThumb('#2563EB') }, { id: 'a3', label: 'Cart Towel', value: 140, thumb: svgThumb('#0D9488') }];
  const next = [{ id: 'b1', label: 'Tour Wedge 60', value: 210 }, { id: 'b2', label: 'Range Glove', value: 190 }, { id: 'b3', label: 'Ball Marker', value: 150 }, { id: 'b4', label: 'No second order', value: 270 }];
  const links = [{ from: 'a1', to: 'b1', value: 160 }, { from: 'a1', to: 'b3', value: 90 }, { from: 'a1', to: 'b4', value: 170 }, { from: 'a2', to: 'b2', value: 140 }, { from: 'a2', to: 'b1', value: 50 }, { from: 'a2', to: 'b4', value: 70 }, { from: 'a3', to: 'b3', value: 60 }, { from: 'a3', to: 'b2', value: 50 }, { from: 'a3', to: 'b4', value: 30 }];
  const ltv = ['Jun 2026', 'Aug 2026', 'Oct 2026'].map((label, i) => ({ label, strong: i === 0, points: [0, 30, 60, 90, 180].map((d, k) => ({ label: d + ' days', value: k <= 4 - i ? Math.round((88 + k * 14 - i * 4 + rnd() * 6) * 100) / 100 : null })) }));
  const rows = [
    { id: 'c1', name: 'BFCM 2026 | New people | Tour Wedge stills, deal on top, 4:5 and 9:16 placements', spend: 6400, purchases: 160, cps: 40 },
    { id: 'c2', name: 'Evergreen | CBO', spend: 3100, purchases: 70, cps: 44.29 },
    { id: 'c3', name: 'Creator videos | Spring swing tips', spend: 412.5, purchases: 0, cps: null },
    { id: 'c4', name: 'Past buyers', spend: 980, purchases: 31, cps: 31.61 }];
  const maxSpend = Math.max(...rows.map(r => r.spend));
  const tbl = dataTable({ id: 'design.gallery.table', label: 'Campaigns with in-cell bars', views: false, wrapNames: true, zeroFlag: { key: 'purchases', label: 'No sales' },
    columns: [{ id: 'name', label: 'Campaign', pinned: true, format: 'text' }, { id: 'spend', label: 'Spend', format: 'money', cell: r => cellBar({ value: r.spend, max: maxSpend, format: 'money' }) },
      { id: 'purchases', label: 'Purchases', format: 'count' }, { id: 'cps', label: 'Cost per sale', format: 'money' }], rows });
  const RANGE7 = 'Nov 21 to 27';
  const dayHours = DAY.hours;
  const last = lastLoadedChart({ date: '2026-11-29', back: 3, dayName: () => 'Nov 28', load: async d => (d === '2026-11-28' ? dayHours : null),
    render: hours => grainChart({ grain: 'hour', hours, format: 'money', title: 'Sales by hour', dayLabel: 'Nov 28', width: 560 }).el });

  return h('section', { class: 'ds-sec', id: 'ds-gallery', 'aria-labelledby': 'ds-h-gallery' },
    h('header', { class: 'ds-sh' }, h('span', { class: 'ds-n num' }, '01b'), h('h2', { id: 'ds-h-gallery' }, 'Numbers, grain and the chart gallery')),
    h('div', { class: 'ds-grid3' },
      block({ title: 'One number rule', source: 'kit/number.js: bigNumber, numText', tag: 'h3', share: false },
        h('div', { class: 'gx-nums' }, bigNumber({ value: 10714.38, format: 'money', size: 'panel' }), bigNumber({ value: 35.12, format: 'money', size: 'panel' }), bigNumber({ value: 2.6875, format: 'ratio', size: 'panel' })),
        h('div', { class: 'gx-nums' }, bigNumber({ value: 12443.62, format: 'money', size: 'tile' }), bigNumber({ value: 3.62, format: 'ratio', size: 'tile' }), bigNumber({ value: 1039, format: 'count', size: 'stat' }))),
      block({ title: 'Grain by range', source: 'kit/grain.js: grainFor', tag: 'h3', share: false },
        h('table', { class: 'gx-grain' }, h('thead', null, h('tr', null, h('th', null, 'Range'), h('th', null, 'Chart'), h('th', null, 'Toggle'))),
          h('tbody', null, [['Today', 1], ['7 days', 7], ['30 days', 30], ['60 days', 60], ['90 days', 90], ['180 days', 180], ['365 days', 365]].map(([l, d]) => { const g = grainFor(d); return h('tr', null, h('th', { scope: 'row' }, l), h('td', null, g.label), h('td', null, g.toggle ? g.toggle.join(' / ') + ', ' + g.default + ' first' : '')); })))),
      block({ title: 'Dot ladder', source: 'kit/ember.js: dotValue', tag: 'h3', share: false },
        h('table', { class: 'gx-grain' }, h('thead', null, h('tr', null, h('th', null, 'Tallest hour'), h('th', null, 'One dot'), h('th', null, 'Dots'))),
          h('tbody', null, [420, 1824, 3100, 7600, 26000].map(m => h('tr', null, h('th', { scope: 'row', class: 'num' }, numText(m, 'money')), h('td', { class: 'num' }, numText(dotValue(m), 'money')), h('td', { class: 'num' }, String(Math.round(m / dotValue(m)))))))))),
    h('div', { class: 'ds-grid2' },
      block({ title: 'Store sales', range: 'Aug 31 to Nov 29 · ' + grainLabel(g90.grain), source: 'Sample · dashed: Jun 1 to Aug 30', brand: BRAND, actions: [grainToggle({ info: g90, onChange: drawWeek })] }, weekBox),
      block({ title: 'Store sales', range: RANGE7 + ' · by day', source: 'Sample · dashed: Nov 14 to 20', brand: BRAND },
        lineArea({ series: wk7, compare: wkp, format: 'money', height: 150, xLabels: 'all', compareLabel: 'Previous week', seriesLabel: RANGE7, title: 'Store sales by day' }))),
    h('div', { class: 'ds-grid2' },
      block({ title: 'Sales by hour on a phone', range: 'Sat, Nov 28 · by hour', source: 'Sample · bars at every grain under 480px', brand: BRAND },
        h('div', { class: 'gx-phone' }, grainChart({ grain: 'hour', hours: DAY.hours, lastWeek: DAY.lastWeek, lastLabel: 'Last Sat', now: DAY.now, format: 'money', phone: true, width: 360 }).el)),
      block({ title: 'Sales by hour', range: 'Sun, Nov 29 · by hour', source: 'Sample · nothing read yet today, so the last day that loaded', brand: BRAND }, last)),
    h('div', { class: 'ds-grid2' },
      block({ title: 'Daily budget', range: 'Nov 16 to 29', source: 'Sample · step chart', brand: BRAND, tag: 'h3' },
        stepChart({ series: series('2026-11-16', 14, 900).map((p, i) => ({ ...p, value: i < 4 ? 900 : i < 9 ? 1500 : i < 12 ? 2400 : 1800 })), format: 'money', title: 'Daily budget' })),
      block({ title: 'Order value', range: RANGE7, source: 'Sample · 260 orders', brand: BRAND, tag: 'h3' },
        histogram({ values: orders, format: 'money', unit: 'orders', title: 'Order value' }))),
    h('div', { class: 'ds-grid2' },
      block({ title: 'Customers who came back', range: 'By first order month', source: 'Sample · share of the month’s new customers who ordered again', brand: BRAND, tag: 'h3' },
        heatmap({ rows: cohorts, cols: ['Month 0', 'Month 1', 'Month 2', 'Month 3', 'Month 4', 'Month 5'], format: 'pct', title: 'Customers who came back', rowHead: 'First order' })),
      block({ title: 'Channel overlap', range: 'Last 90 days', source: 'Sample · customers touched by both', brand: BRAND, tag: 'h3' },
        matrix({ labels: chans, values: over, format: 'count', title: 'Channel overlap' }))),
    h('div', { class: 'ds-grid2' },
      block({ title: 'First product to next product', range: 'Last 180 days', source: 'Sample · customers', brand: BRAND, tag: 'h3' },
        flowChart({ columns: [prods, next], links, columnLabels: ['First order', 'Next order'], format: 'count', valueLabel: 'Customers', title: 'First product to next product', width: 640, height: 300 })),
      block({ title: 'Spent per customer', range: 'By first order month', source: 'Sample · days after the first order', brand: BRAND, tag: 'h3' },
        multiLine({ series: ltv, format: 'money', title: 'Spent per customer', xLabel: 'After' }))),
    h('div', { class: 'ds-grid2' },
      block({ title: 'Campaigns', range: RANGE7, source: 'Sample · in-cell bars, long names wrap, zero rows flagged, sticky name with a scroll shadow', brand: BRAND, flush: true }, tbl.el),
      block({ title: 'Hover on small parts', range: RANGE7, source: 'Sample · bullet, split bar and sparkline read exactly on hover and keys', brand: BRAND, tag: 'h3' },
        bullet({ value: 2.69, goal: 2.5, breakEven: 1.8, label: 'Store MER' }),
        splitBar({ rows: [{ id: 'meta', label: 'Meta', value: 19800 }, { id: 'google', label: 'Google', value: 4800 }, { id: 'other', label: 'Extra ad costs', value: 400 }], format: 'money', label: 'Ad spend by source' }),
        h('div', { style: { maxWidth: '220px', marginTop: '12px' } }, spark(wk7.map(p => p.value), { labels: wk7.map(p => p.date), format: 'money', label: 'Store sales by day', ghost: wkp.map(p => p.value), ghostLabel: 'Previous week' })))));
}

export const GALLERY_CSS = `
.gx-nums { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--sp-4) var(--sp-6); margin-bottom: var(--sp-3); }
.gx-grain { width: 100%; border-collapse: collapse; font-size: var(--fs-12); font-variant-numeric: tabular-nums; }
.gx-grain td, .gx-grain th { padding: 5px 8px; text-align: left; border-bottom: 1px solid var(--line); font-weight: 400; }
.gx-grain thead th { color: var(--muted); font-weight: 500; }
.gx-phone { max-width: 400px; }
.ds-grid3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--sp-4); }
@media (max-width: 1100px) { .ds-grid3 { grid-template-columns: minmax(0, 1fr); } }
`;
