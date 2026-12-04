/* Store > Products, the new look (look.js isV7; Cole's Dec 1 walkthrough: "unclear purpose ... views/columns pickers
   weird"). Drawn by products.js render() when html[data-look="v7"] is on; the old look never runs a line of it.

   One layout, no view or column pickers, top to bottom:
     sentence   what the top product carries and what is running out (model.js productsSentence)
     numbers    the old look's tiles
     chart      the top products by sales as bars, each with its stock chip; a bar opens the product's pop-up
     table      a compact table: product, sales, orders, stock, days left, Meta spend (last 30 days)
   Every number comes from productsRead (metrics.js) through model.js productTable; nothing is worked out here. */

import { h, addStyles, numText, dataTable, ic } from '../../kit.js';
import { emptyWord } from '../../kit/channels.js';
import { V7_CSS } from '../metric/v7.js';
import { ST7_CSS } from './sales7.js';
import { barRows, SW7_CSS } from './website7.js';
import { productsSentence, statusOf } from './model.js';

const okN = v => v != null && v !== '' && isFinite(+v);
const TOP = 10;

/** A stock chip: the word and its icon, never color alone. */
export const stockChip = status => { const x = statusOf(status); return h('span', { class: 'sw7-chip ' + x.tone }, ic(x.icon), x.word); };

function card(title, when, ...kids) {
  return h('section', { class: 'st7-card' }, h('header', { class: 'st7-h' }, h('h2', null, title), when ? h('span', { class: 'st7-when' }, when) : null), ...kids);
}

/** renderProductsV7(el, ctx, d, { rows, tiles, open }): rows from model.js productTable, tiles the old look's, open(row) its pop-up. */
export function renderProductsV7(el, ctx, d, { rows, tiles, open }) {
  addStyles('mx-v7-styles', V7_CSS);
  addStyles('st7-styles', ST7_CSS);
  addStyles('sw7-styles', SW7_CSS);
  const { products, stock, spend } = d, cur = ctx.brand.currency;
  const feed = stock.state === 'ok', adsOk = spend.state === 'ok';
  const page = h('div', { class: 'st st7 sw7' });
  const say = productsSentence(products, feed ? stock : null, { money: v => numText(v, 'money', { cur }), pct: v => numText(v, 'pct') });
  if (say) page.append(h('p', { class: 'st7-say' }, say));
  page.append(h('div', { class: 'st-tiles', style: { '--tc': String(tiles.length) } }, tiles));

  const sold = rows.filter(r => okN(r.sales) && +r.sales > 0).slice(0, TOP);
  if (sold.length) {
    const chart = barRows(sold.map(r => ({ label: r.title, sub: (okN(r.orders) ? numText(r.orders, 'count') + (+r.orders === 1 ? ' order' : ' orders') : '') + (okN(r.share) ? ' · ' + numText(r.share, 'pct') + ' of sales' : ''),
      value: r.sales, valueText: numText(r.sales, 'money', { cur }), chip: feed && r.stock ? stockChip(r.status) : null, r, aria: 'Open ' + r.title })),
    { label: 'Top products by sales', onRow: x => open(x.r),
      tip: x => ({ title: x.r.title, rows: [{ name: 'Sales', value: numText(x.r.sales, 'money', { cur }), sw: 'bar' }, { name: 'Orders', value: okN(x.r.orders) ? numText(x.r.orders, 'count') : 'No data', sw: 'none' },
        feed && x.r.stock ? { name: 'Stock', value: statusOf(x.r.status).word + (okN(x.r.daysLeft) ? ', ' + numText(x.r.daysLeft, 'count') + ' days left' : ''), sw: 'none' } : null,
        adsOk ? { name: 'Meta spend, last 30 days', value: okN(x.r.adSpend30) && +x.r.adSpend30 > 0 ? numText(x.r.adSpend30, 'money', { cur }) : 'No spend', sw: 'none' } : null].filter(Boolean),
        notes: ['Click to see sizes and ads'] }) });
    page.append(card('Top products by sales', ctx.win.dates + ' · click a product to open it', chart));
  }

  const columns = [
    { id: 'title', label: 'Product', format: 'text', pinned: true },
    { id: 'sales', label: 'Sales', format: 'money', cell: r => (okN(r.sales) ? numText(r.sales, 'money', { cur }) : emptyWord('sales', { sales: r.sales })) },
    { id: 'orders', label: 'Orders', format: 'count', cell: r => (okN(r.orders) ? numText(r.orders, 'count') : 'No orders') },
    ...(feed ? [
      { id: 'statusWord', label: 'Stock', format: 'text', sortable: false, cell: r => (r.stock ? stockChip(r.status) : 'Not in the feed') },
      { id: 'daysLeft', label: 'Days left', format: 'count', cell: r => (r.stock == null ? 'Not in the feed' : okN(r.daysLeft) ? numText(r.daysLeft, 'count') : 'Not selling') },
    ] : []),
    ...(adsOk ? [{ id: 'adSpend30', label: 'Meta spend, 30 days', format: 'money', cell: r => (okN(r.adSpend30) && +r.adSpend30 > 0 ? numText(r.adSpend30, 'money', { cur }) : emptyWord('spend', { spend: r.adSpend30 }) || 'No spend') }] : []),
  ];
  const table = dataTable({ id: 'store.products.v7', label: 'Products', columns, rows, currency: cur, sort: { by: 'sales', dir: 'desc' }, chooser: false, views: false, onRow: open });
  page.append(card('Every product', ctx.win.dates + ' · ' + rows.length + ' products' + (feed ? '' : ' · ' + (stock.stateNote || 'No stock feed connected')), h('div', { class: 'st7-days' }, table.el)));
  el.append(page);
}
