/* #/design, the chart decisions' app-wide rules in the kit: the ONE bar (kit/bar.js) in every kind, the color
   tokens, the ranked list, the stack, the in-cell bar with the whole-dollar column rule, bars with a compare and a
   loss, the hourly bars, the bullet, the shared tile (kit/tile.js) with change colors by metric direction, the
   attribution picker names and the title names map. Sample world only (Northlake Golf); every number is made up. */

import { h, dataTable } from '../../kit.js';
import { block } from '../../kit/blocks.js';
import { hbar, stackBar, barList, cellBar, barSwatch, BAR, BAR_KINDS } from '../../kit/bar.js';
import { barsChart, hourlyChart, bullet, spark } from '../../kit/ember.js';
import { kpiTile, changeChip } from '../../kit/tile.js';
import { attributionPicker } from '../../kit/table.js';
import { pickerModels, ATTRIBUTION_NAMES, withModel, vsPixel, pixelSees } from '../../sources.js';
import { TITLES, RENAMED } from '../../defs.js';
import { pointsText } from '../../kit/number.js';

const BRAND = 'Northlake Golf';
const RANGE = 'Nov 21 to 27';
const KIND_TEXT = {
  data: 'The number itself. The same orange as the headline numbers.',
  part: 'The second part of a stack or a subtraction: returning, costs, no sale.',
  cmp: 'The video median benchmark only. A compare period is the dashed step line over the bars, never a bar.',
  wait: 'Waiting, or not enough data yet. Nothing else.',
  miss: 'Missed (under goal), double counted or hidden.',
  loss: 'A loss: the same orange below $0, printed with a minus.',
};
const KIND_NAME = { data: 'Data', part: 'Second part', cmp: 'Compare', wait: 'Waiting', miss: 'Missed', loss: 'Loss' };

export function barsSec() {
  const days = ['2026-11-21', '2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27'];
  const sales = [9800, 11200, 8700, 10400, 12900, 15100, 18800], prev = [9100, 9900, 9300, 9800, 10100, 11800, 12400];
  const profit = [1200, 1850, -420, 960, 2100, 3300, 4150];
  const hours = [260, 150, 100, 80, 90, 200, 440, 740, 1050, 1360, 1540, 1640, 1780, 1670, 1230, null, null, null, null, null, null, null, null, null];
  const lastWk = [240, 170, 120, 60, 80, 180, 400, 690, 980, 1200, 1460, 1520, 1600, 1580, 1490, 1420, 1350, 1300, 1260, 1150, 980, 720, 520, 340];
  const chans = [{ label: 'Meta', logo: 'meta', value: 19800, prev: 17600 }, { label: 'Google', logo: 'google', value: 4800, prev: 5100 }, { label: 'TikTok', logo: 'tiktok', value: 1300, prev: 900 }, { label: 'Custom ad spend', value: 400 }];
  const ranked = barList({ rows: chans, format: 'money', label: 'Ad spend by channel', prevLabel: 'Nov 14 to 20' });
  const camps = [{ id: 'c1', name: 'Black Friday | New people', spend: 9900, cpa: 42.86, roas: 2.12 }, { id: 'c2', name: 'Past buyers', spend: 3300, cpa: 20.63, roas: 4.3 }, { id: 'c3', name: 'Wedge bundle', spend: 812.4, cpa: 33.65, roas: 2.63 }, { id: 'c4', name: 'Retargeting', spend: 12.5, cpa: 9.4, roas: 5.1 }];
  const maxSp = Math.max(...camps.map(c => c.spend));

  const kinds = h('div', { class: 'dsb-kinds' }, BAR_KINDS.map(k => h('div', { class: 'dsb-kind' },
    h('div', { class: 'dsb-kh' }, barSwatch(k), h('b', null, KIND_NAME[k]), h('code', { class: 'ds-code' }, 'bk-' + k)),
    hbar({ value: k === 'loss' ? -62 : 62, max: 100, kind: k, height: BAR.thick }),
    h('p', { class: 'muted' }, KIND_TEXT[k]))));

  const tiles = h('div', { class: 'dsb-tiles' },
    kpiTile({ key: 'store_sales', label: 'Store sales', logo: 'shopify', value: 86900, format: 'money', change: 0.18, changeLabel: 'vs Nov 14 to 20', cmp: 'Nov 14 to 20 $73,600', foot: 'Shopify · by day',
      trend: { series: sales, labels: days, ghost: prev, ghostLabel: 'Nov 14 to 20', format: 'money', caption: 'By day' } }),
    kpiTile({ key: 'ad_spend', label: 'Ad spend', logo: 'mixed', value: 26300, format: 'money', change: 0.12, changeLabel: 'vs Nov 14 to 20', cmp: 'Nov 14 to 20 $23,600', foot: 'Each platform · spend up is gray, never green',
      trend: { series: [3100, 3300, 3400, 3700, 3900, 4100, 4800], labels: days, format: 'money' } }),
    kpiTile({ key: 'cac', label: 'Cost per new customer', logo: 'triple_whale', value: 41.2, format: 'money_precise', change: 0.09, changeLabel: 'vs Nov 14 to 20', cmp: 'Nov 14 to 20 $37.80', foot: 'Up is bad: red',
      trend: { series: [38, 39.5, 41, 40.2, 42, 43.1, 41.2], labels: days, format: 'money_precise' } }),
    kpiTile({ key: 'store_mer', label: 'Store MER', logo: 'triple_whale', value: 2.31, format: 'ratio', goal: 2.5, change: -0.04, changeLabel: 'vs Nov 14 to 20', cmp: 'Nov 14 to 20 2.41x', foot: 'Under goal: the word, the orange drops',
      trend: { series: [2.4, 2.5, 2.2, 2.3, 2.4, 2.2, 2.31], labels: days, goal: 2.5, goalLabel: 'Goal 2.50x', format: 'ratio' } }));

  const meta = pickerModels('meta', { connections: ['shopify', 'triple_whale', 'meta', 'google'] });
  const mixed = pickerModels(null, { connections: ['shopify', 'triple_whale', 'meta', 'google'] });

  return h('section', { class: 'ds-sec', id: 'ds-bars', 'aria-labelledby': 'ds-h-bars' },
    h('header', { class: 'ds-sh' }, h('span', { class: 'ds-n num' }, '00'), h('h2', { id: 'ds-h-bars' }, 'Bars, colors and the tile')),
    h('p', { class: 'muted ds-p' }, `One bar for every chart, list and cell: the ember gradient (--data-hi to --data-lo), rounded tops, radius ${BAR.radius}px, gap ${BAR.gap}px, the track is always 100%. One orange: the same stops and the same --data headline number in light and dark. A compare period is one dashed step line over the bars. The single day hero is the same gradient bar by hour; dot columns live only in the promo render. Red and green only on change chips and status words. Platforms by logo or name, never by bar color.`),
    block({ title: 'Bar kinds', range: 'kit/bar.js', source: 'Sample', brand: BRAND, share: false }, kinds),
    h('div', { class: 'ds-grid2' },
      block({ title: 'Store sales', range: RANGE + ' · by day', source: 'Sample · dashed: Nov 14 to 20', brand: BRAND, share: false },
        barsChart({ series: days.map((d, i) => ({ date: d, value: sales[i] })), compare: prev, compareLabel: 'Nov 14 to 20', seriesLabel: RANGE, format: 'money', width: 560, height: 180, title: 'Store sales by day' })),
      block({ title: 'Profit after ads', range: RANGE + ' · by day', source: 'Sample', brand: BRAND, share: false },
        barsChart({ series: days.map((d, i) => ({ date: d, value: profit[i] })), format: 'money', width: 560, height: 180, title: 'Profit after ads by day', lit: -1 })),
      block({ title: 'Store sales', range: 'Today so far, by hour', source: 'Sample · dashed: Sat, Nov 21', brand: BRAND, share: false },
        hourlyChart({ hours, lastWeek: lastWk, now: 14, dayLabel: 'Today', lastLabel: 'Sat, Nov 21', width: 560, plotH: 170, title: 'Store sales by hour' }).el),
      block({ title: 'Ad spend', range: RANGE + (ranked.note ? ' · ' + ranked.note : ''), source: 'Sample', brand: BRAND, share: false }, ranked.el)),
    h('div', { class: 'ds-grid2' },
      block({ title: 'New vs returning customers', range: RANGE, source: 'Sample', brand: BRAND, share: false },
        stackBar({ parts: [{ label: 'New', value: 412 }, { label: 'Returning', value: 268 }], format: 'count', label: 'New vs returning customers', height: BAR.thick })),
      block({ title: 'Sales by channel', range: RANGE, source: 'Sample', brand: BRAND, share: false },
        stackBar({ parts: [{ id: 'meta', label: 'Meta', value: 48800 }, { id: 'google', label: 'Google', value: 15400 }, { id: 'klaviyo', label: 'Email', value: 9100 }, { label: 'Not read yet', value: 4200, kind: 'wait' }], format: 'money', label: 'Sales by channel', height: BAR.thick })),
      block({ title: 'Store MER', range: RANGE + ' · goal and break-even', source: 'Sample', brand: BRAND, share: false },
        h('div', { class: 'dsb-col' }, bullet({ value: 2.69, goal: 2.5, breakEven: 1.8, label: 'Store MER' }), bullet({ value: 2.1, goal: 2.5, breakEven: 1.8, label: 'Store MER, under goal' }))),
      block({ title: 'Campaigns', range: RANGE + ' · by spend · ' + withModel('CPA', 'tw_pixel'), source: 'Sample', brand: BRAND, share: false },
        dataTable({ id: 'ds.bars.camps', label: 'Campaigns', views: false, chooser: false, rows: camps, columns: [{ id: 'name', label: 'Campaign', pinned: true, format: 'text' },
          { id: 'spend', label: 'Spend', format: 'money', cell: r => cellBar({ value: r.spend, max: maxSp, format: 'money', whole: true }) }, { id: 'spend2', label: 'Spend (whole $)', format: 'money', value: r => r.spend },
          { id: 'cpa', label: withModel('CPA', 'tw_pixel'), format: 'money_precise' }, { id: 'roas', label: withModel('ROAS', 'tw_pixel'), format: 'ratio' }] }).el)),
    block({ title: 'Summary', range: RANGE, source: 'Sample · kit/tile.js kpiTile', brand: BRAND, share: false }, tiles,
      h('p', { class: 'muted ds-p' }, 'Chips: ', changeChip({ key: 'store_sales', change: 0.18 }), ' ', changeChip({ key: 'ad_spend', change: 0.12 }), ' ', changeChip({ key: 'cac', change: 0.09 }), ' ', changeChip({ key: 'cac', change: -0.09 }), ' · rate change ', pointsText(0.012))),
    h('div', { class: 'ds-grid2' },
      block({ title: 'Attribution', range: 'sources.js pickerModels', source: 'On the Meta page, then on a page that mixes platforms', brand: BRAND, share: false },
        h('div', { class: 'dsb-col' }, attributionPicker({ value: 'tw_pixel', models: meta, size: 'sm' }), attributionPicker({ value: 'tw_pixel', models: mixed, size: 'sm' }),
          h('ol', { class: 'dsb-names' }, ATTRIBUTION_NAMES.map(n => { const r = meta.find(x => x.label === n); return h('li', null, h('b', null, n), r && r.disabled ? h('span', { class: 'muted' }, ' ' + r.note) : null); })),
          h('p', { class: 'muted' }, vsPixel('meta') + ' · ' + pixelSees(0.62)))),
      block({ title: 'Title names', range: 'defs.js TITLES', source: 'One name per metric everywhere', brand: BRAND, share: false },
        h('div', { class: 'dsb-col' }, h('ul', { class: 'dsb-names' }, Object.entries(TITLES).map(([k, v]) => h('li', null, h('code', { class: 'ds-code' }, k), ' ', h('b', null, v)))),
          h('ul', { class: 'dsb-names' }, Object.entries(RENAMED).map(([a, b]) => h('li', null, h('s', null, a), ' → ', h('b', null, b))))))));
}

export const BARS_CSS = `
.dsb-kinds { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--sp-4); }
@media (max-width: 760px) { .dsb-kinds { grid-template-columns: minmax(0, 1fr); } }
.dsb-kind { display: grid; gap: var(--sp-2); min-width: 0; }
.dsb-kind p { margin: 0; font-size: var(--fs-12); }
.dsb-kh { display: flex; align-items: center; gap: var(--sp-2); font-size: var(--fs-13); }
.dsb-tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--sp-4); }
@media (max-width: 1100px) { .dsb-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 560px) { .dsb-tiles { grid-template-columns: minmax(0, 1fr); } }
.dsb-tiles > .ht { padding: var(--sp-4); border-radius: var(--r-card); background: var(--surface); box-shadow: var(--sh-1); }
.dsb-col { display: grid; gap: var(--sp-3); min-width: 0; }
.dsb-names { margin: 0; padding-left: 18px; display: grid; gap: 2px; font-size: var(--fs-13); }
ul.dsb-names { list-style: none; padding: 0; }
`;
