/* Reports: Day by day, the one table the decisions ask for (Month pace and Sales by channel are the kit components
   Home uses: kit/monthpace.js and kit/channels.js).
     dayTable({ rows, total, goal, firstCol })
       Date, Store sales, Ad spend, Store MER ('Under' below goal), Orders, New customers, in-cell bars (kit cellBar)
       on sales and spend, a total row. A week report passes days, a month report passes weeks. Whole dollars down
       any money column with $1,000 or more.
   Pure DOM, nothing fetches. */

import { h } from '../../kit.js';
import { cellBar } from '../../kit/bar.js';
import { numText, columnFormatter, wholeColumn } from '../../kit/number.js';
import { title } from '../../defs.js';
import { NONE } from '../../fmt.js';

const ok = v => v != null && isFinite(+v);

/** 'Under' when a Store MER sits below its goal. */
export const underGoal = (mer, goal) => ok(mer) && ok(goal) && +mer < +goal;

export function dayTable({ rows = [], total = {}, goal = null, firstCol = 'Date' } = {}) {
  const all = [...rows, total];
  const fSales = columnFormatter(all.map(r => r.sales)), fSpend = columnFormatter(all.map(r => r.spend));
  const wSales = wholeColumn(all.map(r => r.sales)), wSpend = wholeColumn(all.map(r => r.spend));
  const maxSales = Math.max(0, ...rows.map(r => +r.sales || 0)), maxSpend = Math.max(0, ...rows.map(r => +r.spend || 0));
  const pend = h('span', { class: 'muted' }, 'Pending');
  const mer = v => (ok(v) ? h('span', { class: 'rp-mer' + (underGoal(v, goal) ? ' under' : '') }, numText(v, 'ratio'), underGoal(v, goal) ? h('small', null, ' Under') : null) : '');
  const hasO = rows.some(r => ok(r.orders)), hasN = rows.some(r => ok(r.nc));
  const cnt = (v, has) => (ok(v) ? numText(v, 'count') : has ? h('span', { class: 'muted' }, NONE) : '');
  return h('div', { class: 'rp-tw' }, h('table', { class: 'rp-t rp-dd' },
    h('thead', null, h('tr', null, h('th', { scope: 'col' }, firstCol), h('th', { scope: 'col', class: 'n' }, title('store_sales')), h('th', { scope: 'col', class: 'n' }, title('ad_spend')),
      h('th', { scope: 'col', class: 'n' }, title('store_mer')), h('th', { scope: 'col', class: 'n rp-hide-s' }, title('orders')), h('th', { scope: 'col', class: 'n rp-hide-s' }, title('new_customers')))),
    h('tbody', null, rows.map(r => h('tr', null,
      h('th', { scope: 'row' }, r.label, r.note ? h('small', { class: 'muted' }, ' ' + r.note) : null),
      h('td', { class: 'n' }, ok(r.sales) ? cellBar({ value: r.sales, max: maxSales, whole: wSales }) : pend.cloneNode(true)),
      h('td', { class: 'n' }, ok(r.spend) ? cellBar({ value: r.spend, max: maxSpend, whole: wSpend }) : pend.cloneNode(true)),
      h('td', { class: 'n num' }, mer(r.mer)), h('td', { class: 'n num rp-hide-s' }, cnt(r.orders, hasO)), h('td', { class: 'n num rp-hide-s' }, cnt(r.nc, hasN))))),
    h('tfoot', null, h('tr', null, h('th', { scope: 'row' }, 'Total'), h('td', { class: 'n num' }, fSales(total.sales)), h('td', { class: 'n num' }, fSpend(total.spend)),
      h('td', { class: 'n num' }, mer(total.mer)), h('td', { class: 'n num rp-hide-s' }, ok(total.orders) ? numText(total.orders, 'count') : ''), h('td', { class: 'n num rp-hide-s' }, ok(total.nc) ? numText(total.nc, 'count') : '')))));
}
