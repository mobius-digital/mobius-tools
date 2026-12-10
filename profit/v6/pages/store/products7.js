/* Store > Products on the v7 design system (profit/DESIGN.md, kit/V7-PARTS.md). Drawn by products.js render() when
   html[data-look="v7"] is on; the old look never runs a line of it. Cole's Dec 1 walk: "unclear purpose ... views and
   columns pickers weird". This page answers three things: what sold, what will run out, where the Meta money went.

   Top to bottom:
     moved     Selling more, Selling less (against the period before; every product from Shopify order lines) and Running
               out (only with a stock feed), three short lists across
     every     every product in one wide table: sales, change, orders, share, stock, days left, Meta spend 30 days
     sheet     a product opens its pop-up: the numbers, sizes and colors, the Meta ads behind it
   Numbers: productsRead (metrics.js) through model.js productTable; nothing is worked out here. */

import { h } from '../../kit/v7-dom.js';
import { card, table7, stateBox, stateChip, sheet7, well, rise, skeleton7, btn } from '../../kit/v7.js';
import { toast } from '../../kit.js';
import { write } from '../../write.js';
import { isSample } from '../../data.js';
import { productsSentence, statusOf } from './model.js';
import { productAds } from './reads.js';
import { modelLabel } from '../../sources.js';
import { modeFor } from '../../modes.js';
import { can } from '../../session.js';
import { okN, money, count, pct, ratio } from './v7parts.js';
import { addStore7Css, storeAsk } from './style7.js';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const md = d => (d ? MON[+d.slice(5, 7) - 1] + ' ' + +d.slice(8, 10) : '');

/** The stock word as a pill: words and an arrow, never color alone. Out is the only red one (it is lost sales). */
export function stockChip(r) {
  if (!r || !r.stock) return null;
  const x = statusOf(r.status);
  const days = okN(r.daysLeft) ? ', ' + daysLeftWords(r.daysLeft) : '';
  return stateChip(r.status === 'out' ? 'bad' : null, x.word + (r.status === 'low' ? days : ''));
}
/** Days of stock left as words (audit B-21): over a year reads "Over a year" (covers with years of stock read 5,976). */
export function daysLeftWords(n) {
  if (!okN(n)) return 'Not selling';
  if (+n > 365) return 'Over a year left';
  if (+n < 1) return 'Under a day left';
  return count(n) + (+n === 1 ? ' day left' : ' days left');
}
const daysCell = n => (!okN(n) ? 'Not selling' : +n > 365 ? 'Over a year' : count(n));
const daysText = r => (r.stock == null ? 'Not in the feed' : daysCell(r.daysLeft));
const spendText = r => (okN(r.adSpend30) && +r.adSpend30 > 0 ? money(r.adSpend30) : 'No spend');

/** Turn off the Meta ads of a product with no stock: every ad of it that still spends, through the same door as Ads
    (meta.check, then meta.write; each lands in the Change Log with Undo). Two presses: the first says what will happen. */
export function pauseBlock(ctx, r, list) {
  const live = list.filter(a => /^\d{5,25}$/.test(String(a.id)) || isSample());
  const box = h('div', { class: 'st7-pause' });
  if (!live.length) return box;
  const n = live.length, words = n === 1 ? 'its ad' : 'its ' + n + ' ads';
  const out = r.status === 'out';
  const state = out ? ' is out of stock. ' : ' is low on stock (' + daysLeftWords(r.daysLeft) + '). ';
  const say = h('p', null, r.title + state + (n === 1 ? 'One Meta ad still points at it.' : n + ' Meta ads still point at it.') + (out ? ' Turning them off stops paying for clicks that cannot buy.' : ' Turning them off now keeps the stock that is left from running out on paid clicks.'));
  const acts = h('div', { class: 'st7-pause-a' });
  const ask = () => acts.replaceChildren(btn('Turn off ' + words, { kind: 'yes', onClick: confirm }));
  const confirm = () => acts.replaceChildren(h('span', { class: 'st7-pause-q' }, 'Turn off ' + words + ' in Meta? Each one can be undone from the Change Log.'),
    btn('Yes, turn off', { kind: 'yes', onClick: go }), btn('Cancel', { onClick: ask }));
  const go = async () => {
    acts.replaceChildren(h('span', { class: 'st7-pause-q', role: 'status' }, 'Turning off ' + words + '...'));
    let ok = 0; const fail = [];
    for (const a of live) {
      const body = { act: ctx.brand.id, kind: 'pause', level: 'ad', object: String(a.id), reason: ((out ? 'Out of stock' : 'Low stock') + ' on Store, Products: ' + r.title).slice(0, 280), client_why: 'We turned off ads for ' + r.title + (out ? ' while it is out of stock.' : ' while its stock is low.') };
      try { const d = await write('meta.check', { ...body, dry: true }); if (d && d.error) throw new Error(d.error); await write('meta.write', body); ok++; }
      catch (e) { fail.push(a.name + ': ' + ((e && e.message) || 'Meta did not answer')); }
    }
    acts.replaceChildren(h('span', { class: 'st7-pause-q', role: 'status' }, ok ? 'Turned off ' + ok + (ok === 1 ? ' ad' : ' ads') + '. Undo is in the Change Log.' : 'Nothing was turned off.'));
    if (fail.length) toast(fail.join('. '), { tone: 'bad', ms: 9000 });
    else toast('Turned off ' + ok + (ok === 1 ? ' ad' : ' ads') + ' for ' + r.title + '.', { ms: 5000 });
  };
  ask();
  box.append(say, acts);
  return box;
}

/** A product's pop-up: its numbers, sizes and colors, and the Meta ads behind it. */
export function openProduct7(ctx, r, stock, { toAds = false, noSales = 'No sales' } = {}) {
  const s = r.stock, win = ctx.win;
  const kv = [
    ['Sales, ' + win.dates, okN(r.sales) ? money(r.sales) : noSales],
    okN(r.qty) ? ['Units sold', count(r.qty)] : null,
    ['Orders', okN(r.orders) ? count(r.orders) : noSales === 'No sales' ? 'No orders' : noSales],
    okN(r.share) ? ['Share of product sales', pct(r.share)] : null,
    ['Stock', s ? statusOf(s.status).word : stock.stateNote || 'No stock feed connected'],
    s ? ['On hand', count(s.onHand)] : null,
    s ? ['Days left', daysCell(s.daysLeft)] : null,
    s ? ['Next restock', s.restock ? md(s.restock) + (s.incoming ? ' (' + count(s.incoming) + ' units)' : '') : 'None placed'] : null,
    okN(r.adSpend30) ? ['Meta spend, last 30 days', money(r.adSpend30)] : null,
  ].filter(Boolean);
  const adsBox = h('div', { class: 'st7-ads' });
  const body = h('div', { class: 'st7-sheet' },
    well('l7-kv', kv.map(([k, v]) => h('div', null, h('span', null, k), h('b', null, v)))),
    s && s.variants && s.variants.length ? h('h3', { class: 'st7-h3' }, 'Sizes and colors') : null,
    s && s.variants && s.variants.length ? table7({ density: 'compact', cols: [{ key: 'name', label: 'Size or color' }, { key: 'onHand', label: 'On hand', num: true, fmt: count, keep: true }, { key: 'daysLeft', label: 'Days left', num: true, fmt: v => (okN(v) ? count(v) : 'Not selling'), keep: true }],
      rows: s.variants.map(v => ({ name: v.title, onHand: v.onHand, daysLeft: v.daysLeft })), sortKey: 'onHand', sortDir: 'asc' }) : null,
    h('h3', { class: 'st7-h3' }, 'Meta ads, last 30 days'), adsBox);
  sheet7({ title: r.title, body, wide: true });
  if (toAds) setTimeout(() => adsBox.previousElementSibling && adsBox.previousElementSibling.scrollIntoView({ block: 'start' }), 60);
  const t = setTimeout(() => adsBox.replaceChildren(skeleton7('rows', { n: 3 })), 300);
  productAds(ctx.brand, win, r.adIds).then(list => {
    clearTimeout(t);
    if (!list.length) { adsBox.replaceChildren(h('p', { class: 'st7-note' }, r.adIds && r.adIds.length ? 'These ads did not spend in the dates picked.' : 'No Meta ad led to an order of this product in the last 30 days.')); return; }
    const roasLabel = 'ROAS, ' + modelLabel(ctx.attribution, 'meta');
    adsBox.replaceChildren(table7({ density: 'compact', cols: [{ key: 'name', label: 'Ad' }, { key: 'spend', label: 'Spend', num: true, fmt: money, keep: true }, { key: 'roas', label: roasLabel, num: true, fmt: v => (okN(v) ? ratio(v) : 'No sales'), keep: true }],
      rows: list.map(a => ({ name: a.name, spend: a.spend, roas: a.roas })), sortKey: 'spend' }));
    /* audit B-22 (review): offered only when the product is OUT of stock, never in Data only mode. A low read ("1 day
       left") is a pace estimate, not a fact, so a low product only warns */
    if (canTurnOff(ctx.brand, r)) adsBox.prepend(pauseBlock(ctx, r, list));
    else if (r.status === 'low') adsBox.prepend(h('p', { class: 'st7-note' }, 'Stock is low (' + daysLeftWords(r.daysLeft).toLowerCase() + ' at the current pace). Check the stock before turning anything off.'));
  }).catch(() => { clearTimeout(t); adsBox.replaceChildren(stateBox({ kind: 'error', title: 'The ads did not load', text: 'Open the product again to retry.' })); });
}

/** May this period's products be compared with the period before's? Both read, the same way, and not cart counts. */
export const comparable = (cur, prev) => !!cur && !!prev && cur.basis === prev.basis && cur.basis !== 'cart_orders' && prev.state === 'ok';

/** Each product's change against the period before (every product sold in each period; a product in only one
    period is New or Gone, never a 100% move). -> rows with prevSales, change, moved: 'new' | 'gone' | null */
export function productMoves(rows, prevRows) {
  const prev = new Map((prevRows || []).map(r => [String(r.id), r]));
  const out = rows.map(r => {
    const p = prev.get(String(r.id));
    const prevSales = p && okN(p.sales) ? +p.sales : null;
    const change = okN(r.sales) && prevSales > 0 ? +r.sales / prevSales - 1 : null;
    return { ...r, prevSales, change, moved: prevRows && !p && okN(r.sales) && +r.sales > 0 ? 'new' : null };
  });
  const seen = new Set(rows.map(r => String(r.id)));
  const gone = (prevRows || []).filter(p => !seen.has(String(p.id)) && okN(p.sales) && +p.sales > 0).map(p => ({ id: p.id, title: p.title, prevSales: +p.sales, moved: 'gone' }));
  return { rows: out, gone };
}

const moveChip = (r, words) => (r.moved === 'new' ? stateChip(null, 'New this period') : okN(r.change) ? stateChip(r.change >= 0 ? 'good' : 'bad', (r.change >= 0 ? 'Up ' : 'Down ') + Math.abs(Math.round(r.change * 100)) + '%') : null);

/** A short list of products that moved: name, now and before, the change as a chip (arrow + word, never color alone),
    and a bar of its sales against the biggest in the list. */
function moverList(list, open) {
  const top = Math.max(1, ...list.map(r => Math.max(r.sales || 0, r.prevSales || 0)));
  return h('ul', { class: 'st7-mv' }, list.map(r => h('li', null, h('button', { type: 'button', onclick: () => open(r), 'aria-label': r.title + (okN(r.change) ? ', ' + (r.change >= 0 ? 'up ' : 'down ') + Math.abs(Math.round(r.change * 100)) + '%' : '') },
    h('b', null, r.title), h('small', null, (okN(r.sales) ? money(r.sales) : r.moved === 'gone' ? 'No sales now' : 'Not read') + (okN(r.prevSales) ? ', was ' + money(r.prevSales) : '')), moveChip(r),
    h('span', { class: 'st7-mvbar', 'aria-hidden': 'true' }, h('i', { style: 'width:' + (((r.sales || 0) / top) * 100).toFixed(1) + '%' }), okN(r.prevSales) ? h('em', { style: 'left:' + ((r.prevSales / top) * 100).toFixed(1) + '%' }) : null)))));
}

/** May this product's ads be turned off from Store (audit B-22 review)? Only when it is out of stock, and never in Data
    only mode. */
/* a Meta write: the team and the owner only (never a client, See as client or a viewer) */
export const canTurnOff = (brand, r) => !!r && r.status === 'out' && modeFor(brand) !== 'data' && can();

/** The Low stock card's rows (audit B-21): low or out, the most Meta spend at risk first (last 30 days), then out before
    low, then fewest days left. adsOk false (no spend read): out first, then days left. */
export function lowStockRows(rows, { adsOk = true } = {}) {
  const sp = r => (adsOk && okN(r.adSpend30) ? +r.adSpend30 : 0);
  return rows.filter(r => r.stock && (r.status === 'low' || r.status === 'out'))
    .sort((a, b) => sp(b) - sp(a) || (a.status === 'out' ? -1 : 0) - (b.status === 'out' ? -1 : 0) || (a.daysLeft ?? 1e9) - (b.daysLeft ?? 1e9));
}

/** renderProductsV7(el, ctx, d, { rows }): rows from model.js productTable. Shape (DESIGN.md 5i): no hero and no tile row.
    The page opens on what moved, three short lists across (Selling more, Selling less, Running out), then every product
    as one wide table (it has 5+ columns). Each product opens its sheet. */
export function renderProductsV7(el, ctx, d, { rows: base }) {
  addStore7Css();
  const { products, stock, spend } = d, win = ctx.win;
  const feed = stock.state === 'ok', adsOk = spend.state === 'ok';
  /* review 2026-12-06: compare only like with like. The earlier period of a long window can be past the order-line
     history (Triple Whale cart counts, top 250), so a product missing there is not "New this period": no comparison,
     no new or moved badges, unless both periods are read the same way (and never on cart counts) */
  const cmp = comparable(products, d.prevProducts);
  const M = productMoves(base, cmp ? d.prevProducts.rows : null);
  const rows = M.rows.map(r => ({ ...r, statusWord: r.stock ? statusOf(r.status).word : '' }));
  /* audit B-14: "No sales" only when every product was read (Shopify order lines); otherwise a missing row is "Not read" */
  const cartOnly = products.basis === 'cart_orders';   // order lines not read for these dates: orders only, no sales
  const noSales = products.basis === 'shopify_lines' ? 'No sales' : cartOnly ? 'Being read' : 'Not read';
  const open = r => { const full = rows.find(x => String(x.id) === String(r.id)); if (full) openProduct7(ctx, full, stock, { noSales }); };
  const openAds = r => { const full = rows.find(x => String(x.id) === String(r.id)); if (full) openProduct7(ctx, full, stock, { toAds: true, noSales }); };
  const page = h('div', { class: 'l7 st7' });
  page.append(storeAsk('products'));
  const say = productsSentence(products, feed ? stock : null, { money, pct });
  if (say) page.append(h('p', { class: 'st7-say' }, say));
  const L = stock.lowDays;
  const prevName = d.prevWin && d.prevWin.dates ? d.prevWin.dates : 'the period before';

  /* what moved */
  const grid = h('div', { class: 'st7-grid' });
  const up = rows.filter(r => r.moved === 'new' || (okN(r.change) && r.change >= 0.05)).sort((a, b) => ((b.sales || 0) - (b.prevSales || 0)) - ((a.sales || 0) - (a.prevSales || 0))).slice(0, 5);
  const down = [...rows.filter(r => okN(r.change) && r.change <= -0.05), ...M.gone].sort((a, b) => ((a.sales || 0) - (a.prevSales || 0)) - ((b.sales || 0) - (b.prevSales || 0))).slice(0, 5);
    const gain = up.reduce((t, r) => t + ((r.sales || 0) - (r.prevSales || 0)), 0), loss = down.reduce((t, r) => t + ((r.prevSales || 0) - (r.sales || 0)), 0);
  if (cmp) {
    const head = up.length ? up[0].title + (up[0].moved === 'new' ? ' sold this period and not in ' + prevName + '.' : ' leads, up ' + Math.round(up[0].change * 100) + '% against ' + prevName + '.') : down.length ? (down[0].moved === 'gone' ? down[0].title + ' sold in ' + prevName + ' and not this period.' : down[0].title + ' fell most, down ' + Math.abs(Math.round(down[0].change * 100)) + '%.') : null;
    const x = card({ title: 'Top movers', sub: 'The products that sold the most more, and the most less, than ' + prevName + '.', answer: head, cls: 'st7-w' + (feed ? 8 : 12) });
    const half = (t, list, empty) => h('div', { class: 'st7-mvh' }, h('h3', null, t), list.length ? moverList(list, open) : h('p', { class: 'st7-note' }, empty));
    x.append(h('div', { class: 'st7-mv2' }, half('Selling more', up, 'Nothing sold 5% more than ' + prevName + '.'), half('Selling less', down.map(r => (r.moved === 'gone' ? { ...r, sales: null } : r)), 'Nothing sold 5% less than ' + prevName + '.')));
    if (up.length || down.length) x.append(h('p', { class: 'st7-note' }, 'Against ' + prevName + ': ' + money(gain) + ' more from the risers, ' + money(loss) + ' less from the fallers.'));
    grid.append(x);
  } else {
    const x = card({ title: 'Top movers', sub: 'The products that sold the most more, and the most less, than the period before.', answer: null }); x.className += ' ' + ('st7-w' + (feed ? 8 : 12));
    x.append(h('p', { class: 'st7-note' }, cartOnly ? 'Risers and fallers show once Shopify product sales for these dates are read.'
      : d.prevProducts ? 'Product sales for ' + prevName + ' are not read from Shopify yet, so risers and fallers can’t be named.'
      : 'The products for ' + prevName + ' did not load, so risers and fallers can’t be named.'));
    grid.append(x);
  }
  if (feed) {
    const low = lowStockRows(rows, { adsOk });
    const lc = card({ title: 'Low stock', sub: 'Products about to run out at the pace they sell, and the ad money still on them.', answer: low.length ? `${low.length} ${low.length === 1 ? 'product is' : 'products are'} low or out` + (okN(stock.spendOnLow) && stock.spendOnLow > 0 ? `, with ${money(stock.spendOnLow)} of Meta spend on them in the last 30 days.` : '.') : 'Nothing is low on stock.' });
    lc.className += ' ' + ('st7-w4');
    /* audit B-22 (review): the button is on every OUT of stock row whose ads still spend, on no low row (they warn),
       and on none in Data only */
    const spending = r => canTurnOff(ctx.brand, r) && adsOk && okN(r.adSpend30) && r.adSpend30 > 0 && r.adIds && r.adIds.length;
    const item = r => h('li', null, h('button', { type: 'button', onclick: () => open(r), 'aria-label': r.title + ', ' + statusOf(r.status).word },
      h('b', null, r.title), h('small', null, (r.status === 'out' ? 'No stock' : daysLeftWords(r.daysLeft)) + (adsOk && okN(r.adSpend30) && r.adSpend30 > 0 ? ' · Meta ' + money(r.adSpend30) + ' in 30 days' : '')), stockChip(r)),
      spending(r) ? btn('Turn off its ads', { kind: 'yes', aria: 'Turn off the Meta ads for ' + r.title, onClick: () => openAds(r) }) : null);
    if (low.length) {
      const SHOW = 5;
      const ul = h('ul', { class: 'st7-mv st7-low' }, low.slice(0, SHOW).map(item));
      lc.append(ul);
      if (low.length > SHOW) {
        const more = btn('Show all ' + low.length, { onClick: () => { ul.replaceChildren(...low.map(item)); more.remove(); } });
        lc.append(more);
      }
    }
    lc.append(h('p', { class: 'st7-note' }, 'Low is under ' + L + ' days of stock at the current pace. Sorted by Meta spend at risk. Ads can be turned off here only once a product is out.'));
    grid.append(lc);
  }
  page.append(rise(grid, 0));

  /* every product */
  const c = card({ title: 'Every product', win: cmp ? 'Change against ' + prevName : null, cls: 'st7-main',
    sub: 'Each product’s sales, orders and share for the dates at the top. Click a product for its days and its ads.',
    how: { text: 'Sales come from Shopify order lines: price times quantity, less discounts (the note under the table says which orders count). Share is the product’s part of all product sales. Change compares the same product with ' + (prevName || 'the period before') + '. Days left is the stock on hand at the pace the product sells.',
      limits: ['One order with three products counts once for each product, so product orders add up to more than store orders.', 'Meta spend is always the last 30 days, whatever dates are picked.', 'While Shopify lines are still being read, the table shows orders per product from the cart with no sales.'] } });
  const tableCols = [
    { key: 'title', label: 'Product' },
    { key: 'sales', label: 'Sales', num: true, fmt: v => (okN(v) ? money(v) : noSales), keep: true, shade: 'high' },
    cmp ? { key: 'change', label: 'Change', num: true, fmt: (v, r) => (r.moved === 'new' ? 'New' : okN(v) ? (v >= 0 ? '↑ ' : '↓ ') + Math.abs(Math.round(v * 100)) + '%' : ''), keep: true } : null,
    rows.some(r => okN(r.qty)) ? { key: 'qty', label: 'Units', num: true, fmt: v => (okN(v) ? count(v) : ''), shade: 'high' } : null,
    { key: 'orders', label: 'Orders', num: true, fmt: v => (okN(v) ? count(v) : noSales === 'No sales' ? 'No orders' : noSales), shade: 'high' },
    cartOnly ? null : { key: 'share', label: 'Share of product sales', num: true, fmt: v => (okN(v) ? pct(v) : '') },
    feed ? { key: 'statusWord', label: 'Stock', fmt: (v, r) => (r.stock ? statusOf(r.status).word : 'Not in the feed') } : null,
    feed ? { key: 'daysLeft', label: 'Days left', num: true, fmt: (v, r) => daysText(r) } : null,
    adsOk ? { key: 'adSpend30', label: 'Meta spend, 30 days', num: true, fmt: (v, r) => spendText(r) } : null,
  ].filter(Boolean);
  if (rows.some(r => okN(r.sales) && +r.sales > 0)) c.append(table7({ cols: tableCols, rows, sortKey: 'sales', onRow: open }));
  else if (cartOnly && rows.length) c.append(table7({ cols: tableCols, rows, sortKey: 'orders', onRow: open }));
  else if (products.basis === 'pending') c.append(stateBox({ kind: 'empty', title: 'Product sales are still being read', text: 'Every order line is read from Shopify. This shows once the dates picked are read.' }));
  else c.append(stateBox({ kind: 'empty', title: 'No product sold in these dates', text: products.stateNote || 'Pick a longer range at the top.' }));
  const about = products.note ? String(products.note).replace(/^About:\s*/i, '').replace(/\.$/, '') : '';
  c.append(h('p', { class: 'st7-note' }, [about ? about.charAt(0).toUpperCase() + about.slice(1) + '.' : null, feed ? null : 'Stock: ' + (stock.stateNote || 'no stock feed connected') + '.'].filter(Boolean).join(' ')));
  page.append(c);
  el.append(page);
}
