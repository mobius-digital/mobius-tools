/* Store > Products (route #/brand/<brand>/store/products). What sold, whether it will run out, and the Meta money
   behind it: tiles, the products table in three bands (Sales from Shopify order lines, every product; Stock from the stock
   feed; Ads from Meta, fixed last 30 days), sales by product ranked, and a sheet per product with its sizes and ads.
   Read only. Reads: reads.js productsRead, productAds. */

import { fixedLine } from '../../sources.js';
import { h, ic, numText, kpiTile, dataTable, empty, errorState, gateChart, barList, hbar, sheet, adCard, srcIcon, skeleton, swap } from '../../kit.js';
import { block } from '../../kit/blocks.js';
import { pointName } from '../../kit/ember.js';
import { productsRead, productAds } from './reads.js';
import { productColumns, productTable, statusOf } from './model.js';
import { storeStyles } from './style.js';
import { isV7 } from '../../look.js';
import { renderProductsV7 } from './products7.js';

const band = (logo, name, text, off = false) => h('span', { class: 'st-band' + (off ? ' off' : '') }, srcIcon(logo, { size: 14 }), h('b', null, name), text);
const stockWord = s => { if (!s) return ''; const x = statusOf(s); return h('span', { class: 'st-stock ' + x.tone }, ic(x.icon), x.word); };

function openProduct(ctx, r, stock) {
  const s = r.stock, cur = ctx.brand.currency;
  const kv = (k, v) => h('div', null, h('small', null, k), h('b', null, v));
  const adsBox = h('div', { class: 'st-ads' }, skeleton('card', 2));
  const sizes = s && s.variants && s.variants.length ? h('div', null, h('h4', { class: 'st-h4' }, 'Sizes and colors'),
    dataTable({ id: 'store.products.variants', label: 'Sizes and colors', chooser: false, views: false, rows: s.variants.map((v, i) => ({ id: String(i), name: v.title, onHand: v.onHand, daysLeft: v.daysLeft })),
      columns: [{ id: 'name', label: 'Size or color', format: 'text', pinned: true }, { id: 'onHand', label: 'On hand', format: 'count' }, { id: 'daysLeft', label: 'Days left', format: 'count' }] }).el) : null;
  sheet({ title: r.title, body: h('div', { class: 'st-sheet' },
    h('div', { class: 'st-kv' },
      kv('Sales, ' + ctx.win.dates, r.sales != null ? numText(r.sales, 'money', { cur }) : 'No data'), kv('Orders', r.orders != null ? numText(r.orders, 'count') : 'No data'),
      s ? kv('Stock', statusOf(s.status).word) : kv('Stock', stock.stateNote || 'No stock feed connected'),
      s ? kv('On hand', numText(s.onHand, 'count')) : null, s ? kv('Days left', s.daysLeft == null ? 'Not selling' : s.daysLeft > 365 ? 'Over a year' : numText(s.daysLeft, 'count')) : null,
      s ? kv('Next restock', s.restock ? pointName(s.restock) + (s.incoming ? ', ' + numText(s.incoming, 'count') + ' units' : '') : 'None placed') : null,
      r.adSpend30 != null ? kv('Meta spend, last 30 days', numText(r.adSpend30, 'money', { cur })) : null),
    sizes, h('h4', { class: 'st-h4' }, 'Ads selling it, last 30 days'), adsBox) });
  productAds(ctx.brand, ctx.win, r.adIds).then(list => {
    swap(adsBox, ...(list.length ? list.map(a => adCard(a, { size: 'md', metrics: ['spend', 'roas'], mode: 'data' })) : [h('p', { class: 'st-foot' }, r.adIds && r.adIds.length ? 'These ads did not spend in the dates picked.' : 'No Meta ad led to an order of this product in the last 30 days.')]));
  }).catch(() => swap(adsBox, h('p', { class: 'st-foot' }, 'The ads did not load.')));
}

export default {
  title: 'Products',
  controls: ['range'],
  /* the v7 attribution line: the ad cards' ROAS is Triple Whale, last platform click (metrics.ads, default model) */
  attrLine: fixedLine('tw_pixel'),
  async load(ctx) {
    if (!ctx.brand) return { agency: true };
    return productsRead(ctx.brand, ctx.win);
  },
  render(el, ctx, d) {
    storeStyles();
    ctx.setHead({ title: 'Products', asOf: d.products ? d.products.asOf : null, sources: d.products ? [{ id: /^cart/.test(d.products.basis || '') ? 'triple_whale' : 'shopify', name: /^cart/.test(d.products.basis || '') ? 'Triple Whale' : 'Shopify', asOf: d.products.asOf ? Date.parse(d.products.asOf) : null, state: d.products.state === 'error' ? 'error' : 'ok' }] : [] });
    if (d.agency) { el.append(empty({ title: 'Pick a brand', text: 'Store pages read one brand at a time. Pick one at the top.' })); return; }
    const { products, stock, spend } = d, cur = ctx.brand.currency;
    const feed = stock.state === 'ok', adsOk = spend.state === 'ok';
    const rows = productTable(products, feed ? stock : null, spend);
    if (!rows.length) { el.append(products.state === 'error' ? errorState({ title: 'Products did not load', text: products.stateNote }) : empty({ title: 'No products in these dates', text: products.stateNote || 'Pick a longer range at the top.' })); return; }
    const top = products.top, L = stock.lowDays;
    const lines = products.basis === 'shopify_lines', sKey = /^cart/.test(products.basis || '') ? 'triple_whale' : 'shopify', sName = /^cart/.test(products.basis || '') ? 'Triple Whale' : 'Shopify';
    const tile = (key, label, value, format, foot, logo) => kpiTile({ key, label, value, format, cur, foot: foot || '', logo, state: 'ok', cmp: ' ' });
    const tiles = [
      tile('products_sold', 'Products with a sale', products.sold, 'count', lines ? 'Every product sold, Shopify order lines' : 'Of the products read', sKey),
      tile('top_share', 'Top product, share of product sales', top ? top.share : null, 'pct', top ? top.title : '', sKey),
      feed ? tile('low_out', 'Low or out', stock.lowOrOut, 'count', `${stock.out} out, ${stock.low} under ${L} days left`, 'shopify') : null,
      feed && stock.spendOnLow != null ? tile('spend_low', 'Meta spend on low stock', stock.spendOnLow, 'money', 'Last 30 days, fixed', 'meta') : null,
    ].filter(Boolean);
    /* the new look: one layout with no view or column pickers (products7.js), sharing this look's tiles and pop-up */
    if (isV7()) { renderProductsV7(el, ctx, d, { rows }); return; }
    const columns = productColumns({ stock: feed, ads: adsOk }).map(c => {
      if (c.id === 'share') return { ...c, cell: (r, o) => (r.share == null ? '' : h('span', { class: 'cbar' }, h('span', { class: 'num' }, numText(r.share, 'pct')), hbar({ value: r.share, max: 1, height: 4 }))) };
      if (c.id === 'daysLeft') return { ...c, cell: r => (r.stock == null ? '' : r.daysLeft == null ? 'Not selling' : h('span', { class: 'st-days' }, h('span', { class: 'num' }, r.daysLeft > 365 ? 'Over a year' : numText(r.daysLeft, 'count')),
        hbar({ value: Math.min(r.daysLeft, L * 3), max: L * 3, height: 4, kind: r.status === 'ok' ? 'data' : 'miss', tick: L, tickLabel: 'Low under ' + L + ' days' }))) };
      if (c.id === 'statusWord') return { ...c, cell: r => stockWord(r.status) };
      if (c.id === 'restock') return { ...c, value: r => r.restock, cell: r => (r.restock ? pointName(r.restock) + (r.incoming ? ' (' + numText(r.incoming, 'count') + ')' : '') : r.stock ? 'None placed' : '') };
      return c;
    });
    const table = dataTable({ id: 'store.products', label: 'Products', columns, rows, currency: cur, sort: { by: 'sales', dir: 'desc' }, onRow: r => openProduct(ctx, r, stock) });
    const bands = h('div', { class: 'st-bands' },
      band(sKey, 'Sales', products.note || 'About'),
      feed ? band('shopify', 'Stock', `Low under ${L} days left`) : band('shopify', 'Stock', stock.stateNote || 'No stock feed connected', true),
      adsOk ? band('meta', 'Ads', 'Last 30 days, fixed') : spend.state === 'error' ? band('meta', 'Ads', spend.stateNote, true) : null);
    const ranked = gateChart('store-products-sales-by-product', () => barList({ rows: products.rows.map(p => ({ label: p.title, value: p.sales })), format: 'money', cur, share: true, label: 'Sales by product' }));
    el.append(h('div', { class: 'st' },
      h('div', { class: 'st-tiles', style: { '--tc': String(tiles.length) } }, tiles),
      block({ title: 'Products', range: ctx.win.dates + ' · ' + rows.length + ' products', source: sName + ', stock feed, Meta', flush: true }, h('div', { style: { padding: '12px 16px 0' } }, bands), table.el),
      ranked ? block({ title: 'Sales by product', range: ctx.win.dates + (ranked.note ? ' · ' + ranked.note : '') + (lines ? ' · every product' : ' · about, the products read'), source: sName }, ranked.el) : null));
  },
};
