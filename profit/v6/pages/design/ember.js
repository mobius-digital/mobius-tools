/* #/design, the Ember kit section: every new kit part on the sample world (Northlake Golf). And the promo render of
   the hourly chart (#/design?promo=1): all lines on, the glow up, for marketing pictures.
   Numbers are the design sheet's sample world only (pages/design/sample.js plus the literal hourly day below). */

import { h, ic, metricCard, dataTable, toast } from '../../kit.js';
import { hourlyChart, lineArea, barsChart, spark, bullet, splitBar, sourceLegend, sourceColor, SOURCE_ORDER } from '../../kit/ember.js';
import { block, heroNumber, deltaChip, crossControls, platformLabel, notConnected } from '../../kit/blocks.js';
import { tileGrid } from '../../kit/tiles.js';
import { openPanel, openFromAddress } from '../../kit/panel.js';
import { shareButton } from '../../kit/share.js';
import { fmtValue } from '../../fmt.js';
import { bigNumber } from '../../kit/number.js';
import * as D from './sample.js';

/* Saturday, Nov 28, through 2:14 PM (sample). Hours add up to the day so far: $12,443.62. */
export const DAY = {
  hours: [420, 260, 140, 96, 88, 174, 468, 812, 1186, 1402, 1538, 1706, 1824, 1780.62, 549, null, null, null, null, null, null, null, null, null],
  lastWeek: [380, 240, 128, 90, 80, 150, 410, 720, 1050, 1260, 1390, 1540, 1650, 1780, 1810, 1720, 1640, 1590, 1660, 1720, 1480, 1120, 820, 560],
  mer: [null, null, null, null, null, null, 2.21, 2.08, 2.12, 2.24, 2.37, 2.49, 2.6, 2.7, 2.77, null, null, null, null, null, null, null, null, null],
  total: 12443.62, now: 14, goal: 2.5, breakEven: 1.8,
};
const RANGE = 'Nov 21 to 27';
const SPEND_ROWS = [{ id: 'meta', label: 'Meta', value: 19800 }, { id: 'google', label: 'Google', value: 4800 }, { id: 'other', label: 'Custom ad spend', value: 400 }];
const CATALOG = Object.values(D.M).map(m => ({ key: m.key, label: m.label, group: m.source && m.source.id === 'shopify' ? 'Store' : /meta|google/.test(m.key) ? 'Ads' : 'Blended' }));
const DEFAULT_TILES = { items: [{ kind: 'section', title: 'Store', size: 'wide' }, { key: 'store_sales', size: 'l' }, { key: 'orders', size: 's' }, { key: 'aov', size: 's' },
  { kind: 'section', title: 'Blended', size: 'wide' }, { key: 'store_mer', size: 'm' }, { key: 'ad_spend', size: 'm' }, { key: 'cac', size: 'm' }] };

function panelFor(key) {
  const m = D.M[key]; if (!m) return;
  openPanel({ key, title: m.label, sub: RANGE, source: m.source && m.source.name, tabs: [{ id: 'bars', label: 'Bars' }, { id: 'compare', label: 'Comparison' }, { id: 'breakdown', label: 'Breakdown' }, { id: 'orders', label: 'Orders' }],
    render(body, { tab }) {
      body.append(h('p', { class: 'muted' }, 'The metric panel shell. The metric sheet page fills each tab; this preview shows the frame and one chart.'));
      if (tab === 'bars' && m.series) body.append(barsChart({ series: m.series.map(p => ({ label: p.label || p.date, value: p.value })), format: m.format, title: m.label + ' by day' }));
      if (tab === 'compare' && m.series) body.append(lineArea({ series: m.series.map(p => ({ label: p.label || p.date, value: p.value })), compare: (m.compareSeries || []).map(p => ({ label: p.label || p.date, value: p.value })), format: m.format, compareLabel: 'Previous period', title: m.label }));
      if (tab === 'breakdown') body.append(notConnected('The breakdown tab is drawn by the metric sheet page.'));
      if (tab === 'orders') body.append(notConnected('The orders tab is drawn by the metric sheet page.'));
    } });
}

/** The hourly chart, as a block, for Home and for the design sheet. */
export function hourlyBlock({ promo = false } = {}) {
  const c = hourlyChart({ hours: DAY.hours, lastWeek: DAY.lastWeek, mer: DAY.mer, goal: DAY.goal, breakEven: DAY.breakEven, now: DAY.now, promo, title: 'Sales by hour, Saturday Nov 28', lastLabel: 'Last Sat, Nov 21', dayLabel: 'Today', width: promo ? 1100 : 920, pitch: promo ? 13 : 11 });
  return block({ title: 'Sales by hour', range: 'Sat, Nov 28, 12 AM to 2:14 PM', source: 'Sales: Shopify, net of tax · MER: store sales / all ad spend', brand: D.BRAND.name, glow: true, hero: true },
    h('div', { class: 'ds-hero' }, h('div', { class: 'ds-hero-l' }, heroNumber({ value: DAY.total, format: 'money', label: 'Store sales · live', live: true, sub: '12 AM to 2:14 PM · Shopify, net of tax' }),
      h('div', { class: 'ds-row' }, deltaChip({ value: DAY.total, prev: 11110.38 }), h('span', { class: 'muted' }, 'Last Sat, same hours $11,110.38'))), c.el));
}
export function promoView() {
  return h('div', { class: 'ds-promo' }, h('div', { class: 'ember-bleed', 'aria-hidden': 'true' }), hourlyBlock({ promo: true }));
}

export function emberSec() {
  const tbl = dataTable({ id: 'design.ember.channels', label: 'Spend and sales by channel', views: true, total: { name: 'Total', ...D.CHANNEL_TOTAL },
    columns: [
      { id: 'name', label: 'Channel', pinned: true, format: 'text', cell: r => (r.source && r.source !== 'app' ? platformLabel({ id: r.source, name: r.name }) : r.name) },
      { id: 'spend', label: 'Spend', format: 'money', source: null },
      { id: 'share', label: 'Share of spend', format: 'pct' },
      { id: 'revenue', label: 'Sales', format: 'money' },
      { id: 'purchases', label: 'Purchases', format: 'count' },
      { id: 'roas', label: 'ROAS', format: 'ratio', defaultShown: true },
      { id: 'cpa', label: 'Cost per purchase', format: 'money_precise' },
    ], rows: D.CHANNELS });
  const tiles = tileGrid({ id: 'design', brandId: D.BRAND.id, catalog: CATALOG, defaults: DEFAULT_TILES,
    render: t => { const m = D.M[t.key]; return m ? metricCard(m, { spark: t.size !== 's' }) : h('p', null, t.key); }, onOpen: t => panelFor(t.key) });
  const srcRows = SOURCE_ORDER.map(id => ({ id, label: { meta: 'Meta', google: 'Google', tiktok: 'TikTok', amazon: 'Amazon', email: 'Email and SMS', direct: 'Direct', other: 'Other' }[id], value: 1 }));
  setTimeout(() => openFromAddress(panelFor), 0);
  return h('section', { class: 'ds-sec', id: 'ds-ember', 'aria-labelledby': 'ds-h-ember' },
    h('header', { class: 'ds-sh' }, h('span', { class: 'ds-n num' }, '01'), h('h2', { id: 'ds-h-ember' }, 'Ember kit')),
    h('p', { class: 'muted' }, 'The approved look (mockup D) as kit parts. Every block carries its title, dates and source, and its share menu. Promo render of the hourly chart: add ?promo=1 after #/design.'),
    hourlyBlock(),
    h('div', { class: 'ds-grid2' },
      block({ title: 'Store sales by day', range: RANGE, source: 'Shopify, net of tax · dashed: Nov 14 to 20', brand: D.BRAND.name },
        lineArea({ series: D.SALES_SERIES.map(p => ({ label: p.label || p.date, value: p.value })), compare: D.SALES_PREV_SERIES.map(p => ({ label: p.label || p.date, value: p.value })), format: 'money', compareLabel: 'Nov 14 to 20', seriesLabel: RANGE, title: 'Store sales by day' })),
      block({ title: 'Ad spend by day', range: RANGE, source: 'Each platform', brand: D.BRAND.name },
        barsChart({ series: D.SPEND_SERIES.map(p => ({ label: p.label || p.date, value: p.value })), format: 'money', title: 'Ad spend by day' }))),
    h('div', { class: 'ds-grid3' },
      block({ title: 'Store MER', range: RANGE, source: 'Store sales / all ad spend', tag: 'h3', brand: D.BRAND.name },
        h('div', { class: 'ds-big' }, bigNumber({ value: 3.62, format: 'ratio', size: 'panel' })), bullet({ value: 3.62, goal: 2.5, breakEven: 1.8, max: 4.5, label: 'Store MER' })),
      block({ title: 'Ad spend by source', range: RANGE, source: 'Each platform', tag: 'h3', brand: D.BRAND.name },
        h('div', { class: 'ds-big' }, bigNumber({ value: 25000, format: 'money', size: 'panel' })), splitBar({ rows: SPEND_ROWS, format: 'money', label: 'Ad spend by source' })),
      block({ title: 'Orders', range: RANGE, source: 'Shopify, paid orders', tag: 'h3', brand: D.BRAND.name },
        h('div', { class: 'ds-big' }, bigNumber({ value: 1039, format: 'count', size: 'panel' })), spark(D.M.orders.series.map(p => p.value), { label: 'Orders by day', labels: D.M.orders.series.map(p => p.date || p.label), format: 'count' }))),
    block({ title: 'Source colors', source: 'One color per source, in light and dark; orange stays the app’s own. Always drawn with its label.', share: false },
      sourceLegend(srcRows), h('div', { class: 'ds-swrow' }, SOURCE_ORDER.map(id => h('i', { class: 'ds-srcsw', style: { background: sourceColor(id) }, title: id })))),
    block({ title: 'Spend and sales by channel', range: RANGE, source: 'Spend: each platform · Sales: pixel', brand: D.BRAND.name, flush: true,
      actions: [crossControls({ breakdowns: ['platform', 'campaign', 'adset', 'ad', 'day', 'week'], win: D.WIN, onChange: (s, c) => toast(`Break down by ${s.by}, compare ${s.cmp}${c ? ' (' + c.from + ' to ' + c.to + ')' : ''}`) })] }, tbl.el),
    block({ title: 'Home tiles', source: 'Edit layout: drag a tile by its handle (or focus it and use the arrow keys), resize S, M, L or wide, add data points, sections and custom tiles. Every change saves as it is made; Done leaves; Reset to default layout asks first. Saved per person and brand.', share: false }, tiles.el),
    block({ title: 'Panel, share and quiet states', share: false },
      h('div', { class: 'ds-row' },
        (() => { const b = h('button', { type: 'button', class: 'btn' }, ic('chart'), 'Open the Store MER panel'); b.addEventListener('click', () => panelFor('store_mer')); return b; })(),
        shareButton({ page: true, title: 'Home', range: RANGE, source: 'Shopify, Meta, Google, Triple Whale pixel', brand: D.BRAND.name, target: () => document.getElementById('ds-ember') }),
        notConnected('Sales by region: not connected yet'))));
}

export const EMBER_CSS = `
.ds-hero { display: grid; grid-template-columns: minmax(260px, 340px) minmax(0, 1fr); gap: var(--sp-8); align-items: start; }
.ds-hero-l { display: grid; gap: var(--sp-4); padding-top: var(--sp-4); }
.ds-row { display: flex; align-items: center; gap: var(--sp-3); flex-wrap: wrap; }
.ds-grid2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sp-4); }
.ds-big { font-family: var(--display); font-size: 40px; line-height: 44px; font-weight: 500; letter-spacing: -0.03em; margin-bottom: var(--sp-3); }
.ds-swrow { display: flex; gap: var(--sp-2); margin-top: var(--sp-3); }
.ds-srcsw { width: 48px; height: 20px; border-radius: 6px; }
.ds-promo { position: relative; isolation: isolate; padding: var(--sp-8); }
@media (max-width: 1100px) { .ds-hero, .ds-grid2 { grid-template-columns: minmax(0, 1fr); } }
`;
