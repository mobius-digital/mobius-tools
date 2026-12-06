/* Store > Products on the v7 design system (profit/DESIGN.md, kit/V7-PARTS.md). Drawn by products.js render() when
   html[data-look="v7"] is on; the old look never runs a line of it. Cole's Dec 1 walk: "unclear purpose ... views and
   columns pickers weird". This page answers three things: what sold, what will run out, where the Meta money went.

   Top to bottom:
     tiles     the one tile row: products with a sale, the top product's share, low or out, Meta spend on low stock
     sold      What sold most: the top products as ranked bars (the best in ember), each with its stock word; the
               table view lists every product (sales, orders, share, stock, days left, Meta spend 30 days)
     low       What runs out first (only with a stock feed): the low and out products by days left, with the Meta
               spend still behind them
     sheet     a product opens its pop-up: the numbers, sizes and colors, the Meta ads behind it
   Numbers: productsRead (metrics.js) through model.js productTable; nothing is worked out here. */

import { h } from '../../kit/v7-dom.js';
import { card, tile, rankBars, table7, withTable, stateBox, stateChip, sheet7, well, rise, skeleton7 } from '../../kit/v7.js';
import { productsSentence, statusOf } from './model.js';
import { productAds } from './reads.js';
import { modelLabel } from '../../sources.js';
import { okN, money, count, pct, ratio } from './v7parts.js';
import { addStore7Css } from './style7.js';

const TOP = 10;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const md = d => (d ? MON[+d.slice(5, 7) - 1] + ' ' + +d.slice(8, 10) : '');

/** The stock word as a pill: words and an arrow, never color alone. Out is the only red one (it is lost sales). */
export function stockChip(r) {
  if (!r || !r.stock) return null;
  const x = statusOf(r.status);
  const days = okN(r.daysLeft) ? ', ' + count(r.daysLeft) + (r.daysLeft === 1 ? ' day left' : ' days left') : '';
  return stateChip(r.status === 'out' ? 'bad' : null, x.word + (r.status === 'low' ? days : ''));
}
const daysText = r => (r.stock == null ? 'Not in the feed' : okN(r.daysLeft) ? count(r.daysLeft) : 'Not selling');
const spendText = r => (okN(r.adSpend30) && +r.adSpend30 > 0 ? money(r.adSpend30) : 'No spend');

/** A product's pop-up: its numbers, sizes and colors, and the Meta ads behind it. */
export function openProduct7(ctx, r, stock) {
  const s = r.stock, win = ctx.win;
  const kv = [
    ['Sales, ' + win.dates, okN(r.sales) ? money(r.sales) : 'No sales'],
    ['Orders', okN(r.orders) ? count(r.orders) : 'No orders'],
    okN(r.share) ? ['Share of product sales', pct(r.share)] : null,
    ['Stock', s ? statusOf(s.status).word : stock.stateNote || 'No stock feed connected'],
    s ? ['On hand', count(s.onHand)] : null,
    s ? ['Days left', s.daysLeft == null ? 'Not selling' : count(s.daysLeft)] : null,
    s ? ['Next restock', s.restock ? md(s.restock) + (s.incoming ? ' (' + count(s.incoming) + ' units)' : '') : 'None placed'] : null,
    okN(r.adSpend30) ? ['Meta spend, last 30 days', money(r.adSpend30)] : null,
  ].filter(Boolean);
  const adsBox = h('div', { class: 'st7-ads' });
  const body = h('div', { class: 'st7-sheet' },
    well('l7-kv', kv.map(([k, v]) => h('div', null, h('span', null, k), h('b', null, v)))),
    s && s.variants && s.variants.length ? h('h3', { class: 'st7-h3' }, 'Sizes and colors') : null,
    s && s.variants && s.variants.length ? table7({ density: 'compact', cols: [{ key: 'name', label: 'Size or color' }, { key: 'onHand', label: 'On hand', num: true, fmt: count, keep: true }, { key: 'daysLeft', label: 'Days left', num: true, fmt: v => (okN(v) ? count(v) : 'Not selling'), keep: true }],
      rows: s.variants.map(v => ({ name: v.title, onHand: v.onHand, daysLeft: v.daysLeft })), sortKey: 'onHand', sortDir: 'asc' }) : null,
    h('h3', { class: 'st7-h3' }, 'Meta ads selling it, last 30 days'), adsBox);
  sheet7({ title: r.title, body, wide: true });
  const t = setTimeout(() => adsBox.replaceChildren(skeleton7('rows', { n: 3 })), 300);
  productAds(ctx.brand, win, r.adIds).then(list => {
    clearTimeout(t);
    if (!list.length) { adsBox.replaceChildren(h('p', { class: 'st7-note' }, r.adIds && r.adIds.length ? 'These ads did not spend in the dates picked.' : 'No Meta ad led to an order of this product in the last 30 days.')); return; }
    const roasLabel = 'ROAS, ' + modelLabel(ctx.attribution, 'meta');
    adsBox.replaceChildren(table7({ density: 'compact', cols: [{ key: 'name', label: 'Ad' }, { key: 'spend', label: 'Spend', num: true, fmt: money, keep: true }, { key: 'roas', label: roasLabel, num: true, fmt: v => (okN(v) ? ratio(v) : 'No sales'), keep: true }],
      rows: list.map(a => ({ name: a.name, spend: a.spend, roas: a.roas })), sortKey: 'spend' }));
  }).catch(() => { clearTimeout(t); adsBox.replaceChildren(stateBox({ kind: 'error', title: 'The ads did not load', text: 'Open the product again to retry.' })); });
}

/** renderProductsV7(el, ctx, d, { rows }): rows from model.js productTable. */
export function renderProductsV7(el, ctx, d, { rows: base }) {
  addStore7Css();
  const rows = base.map(r => ({ ...r, statusWord: r.stock ? statusOf(r.status).word : '' }));
  const { products, stock, spend } = d, win = ctx.win;
  const feed = stock.state === 'ok', adsOk = spend.state === 'ok';
  const open = r => openProduct7(ctx, r, stock);
  const page = h('div', { class: 'l7 st7' });
  const top = products.top, L = stock.lowDays;

  /* the one tile row */
  const tiles = [
    tile({ label: 'Products with a sale', value: products.sold, fmt: count, src: 'tw', sub: h('div', { class: 'l7-wn' }, 'Out of ' + products.rows.length + ' products read') }),
    tile({ label: 'Top product share', value: top ? top.share : null, fmt: pct, src: 'tw', sub: h('div', { class: 'l7-wn' }, top ? top.title : 'No sales yet'),
      onClick: top ? () => { const r = rows.find(x => x.title === top.title); if (r) open(r); } : null, aria: top ? 'Top product share, ' + pct(top.share) + ', ' + top.title + '. Open it' : null }),
    feed ? tile({ label: 'Low or out', value: stock.lowOrOut, fmt: count, src: 'shopify', sub: h('div', { class: 'l7-wn' }, `${stock.out} out, ${stock.low} under ${L} days left`) }) : null,
    feed && okN(stock.spendOnLow) ? tile({ label: 'Meta spend on low stock', value: stock.spendOnLow, fmt: money, src: 'meta', sub: h('div', { class: 'l7-wn' }, 'Last 30 days') }) : null,
  ].filter(Boolean);
  page.append(rise(h('div', { class: 'st7-tiles', style: `--n:${tiles.length}` }, tiles), 0));

  const cards = h('div', { class: 'l7-rows' });
  /* what sold most */
  const say = productsSentence(products, feed ? stock : null, { money, pct });
  const sold = rows.filter(r => okN(r.sales) && +r.sales > 0).slice(0, TOP);
  const c = card({ title: 'What sold most', win: win.dates, answer: say, cls: 'st7-main' });
  const tableCols = [
    { key: 'title', label: 'Product' },
    { key: 'sales', label: 'Sales', num: true, fmt: v => (okN(v) ? money(v) : 'No sales'), keep: true },
    { key: 'orders', label: 'Orders', num: true, fmt: v => (okN(v) ? count(v) : 'No orders'), keep: true },
    { key: 'share', label: 'Share', num: true, fmt: v => (okN(v) ? pct(v) : '') },
    feed ? { key: 'statusWord', label: 'Stock', fmt: (v, r) => (r.stock ? statusOf(r.status).word : 'Not in the feed') } : null,
    feed ? { key: 'daysLeft', label: 'Days left', num: true, fmt: (v, r) => daysText(r) } : null,
    adsOk ? { key: 'adSpend30', label: 'Meta spend, 30 days', num: true, fmt: (v, r) => spendText(r) } : null,
  ].filter(Boolean);
  if (sold.length) {
    const bars = rankBars({ label: 'Top products by sales', onPick: x => open(x.r), rows: sold.map(r => ({ r, label: r.title,
      sub: (okN(r.orders) ? count(r.orders) + (+r.orders === 1 ? ' order' : ' orders') : '') + (okN(r.share) ? ' · ' + pct(r.share) + ' of sales' : ''),
      value: r.sales, valueText: money(r.sales), chip: feed ? stockChip(r) : null,
      tip: { t: r.title, v: money(r.sales), s: [okN(r.orders) ? count(r.orders) + ' orders' : null, adsOk ? 'Meta ' + spendText(r) + ' in 30 days' : null, 'Press to open'].filter(Boolean).join(' · ') } })) });
    c.append(withTable(bars, { cols: tableCols, rows, sortKey: 'sales', onRow: open }));
  } else c.append(stateBox({ kind: 'empty', title: 'No product sold in these dates', text: products.stateNote || 'Pick a longer range at the top.' }));
  const about = products.note ? String(products.note).replace(/^About:\s*/i, '').replace(/\.$/, '') : '';
  c.append(h('p', { class: 'st7-note' }, ['Sales from Triple Whale orders.', about ? about.charAt(0).toUpperCase() + about.slice(1) + '.' : null, feed ? null : 'Stock: ' + (stock.stateNote || 'no stock feed connected') + '.'].filter(Boolean).join(' ')));
  cards.append(c);

  /* what runs out first */
  if (feed) {
    const low = rows.filter(r => r.stock && (r.status === 'low' || r.status === 'out')).sort((a, b) => (a.status === 'out' ? -1 : 0) - (b.status === 'out' ? -1 : 0) || (a.daysLeft ?? 1e9) - (b.daysLeft ?? 1e9));
    const lc = card({ title: 'What runs out first', win: 'Today · low is under ' + L + ' days left',
      answer: low.length ? `${low.length} ${low.length === 1 ? 'product is' : 'products are'} low or out` + (okN(stock.spendOnLow) && stock.spendOnLow > 0 ? `, with ${money(stock.spendOnLow)} of Meta spend on them in the last 30 days.` : '.') : 'Nothing is low on stock.' });
    if (low.length) lc.append(table7({ density: 'compact', onRow: open, sortKey: 'daysLeft', sortDir: 'asc', cols: [
      { key: 'title', label: 'Product' },
      { key: 'statusWord', label: 'Stock', fmt: (v, r) => statusOf(r.status).word, keep: true },
      { key: 'daysLeft', label: 'Days left', num: true, fmt: (v, r) => daysText(r), keep: true },
      adsOk ? { key: 'adSpend30', label: 'Meta spend, 30 days', num: true, fmt: (v, r) => spendText(r) } : null].filter(Boolean), rows: low }));
    cards.append(lc);
  }
  page.append(cards);
  el.append(page);
}
