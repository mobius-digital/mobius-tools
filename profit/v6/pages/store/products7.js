/* Store > Products on the v7 design system (profit/DESIGN.md, kit/V7-PARTS.md). Drawn by products.js render() when
   html[data-look="v7"] is on; the old look never runs a line of it. Cole's Dec 1 walk: "unclear purpose ... views and
   columns pickers weird". This page answers three things: what sold, what will run out, where the Meta money went.

   Top to bottom:
     moved     Selling more, Selling less (against the period before; both reads are the top products) and Running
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
import { okN, money, count, pct, ratio } from './v7parts.js';
import { addStore7Css, storeAsk } from './style7.js';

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

/** Turn off the Meta ads of a product with no stock: every ad of it that still spends, through the same door as Ads
    (meta.check, then meta.write; each lands in the Change Log with Undo). Two presses: the first says what will happen. */
export function pauseBlock(ctx, r, list) {
  const live = list.filter(a => /^\d{5,25}$/.test(String(a.id)) || isSample());
  const box = h('div', { class: 'st7-pause' });
  if (!live.length) return box;
  const n = live.length, words = n === 1 ? 'its ad' : 'its ' + n + ' ads';
  const say = h('p', null, r.title + ' is out of stock. ' + (n === 1 ? 'One Meta ad still points at it.' : n + ' Meta ads still point at it.') + ' Turning them off stops paying for clicks that cannot buy.');
  const acts = h('div', { class: 'st7-pause-a' });
  const ask = () => acts.replaceChildren(btn('Turn off ' + words, { kind: 'yes', onClick: confirm }));
  const confirm = () => acts.replaceChildren(h('span', { class: 'st7-pause-q' }, 'Turn off ' + words + ' in Meta? Each one can be undone from the Change Log.'),
    btn('Yes, turn off', { kind: 'yes', onClick: go }), btn('Cancel', { onClick: ask }));
  const go = async () => {
    acts.replaceChildren(h('span', { class: 'st7-pause-q', role: 'status' }, 'Turning off ' + words + '...'));
    let ok = 0; const fail = [];
    for (const a of live) {
      const body = { act: ctx.brand.id, kind: 'pause', level: 'ad', object: String(a.id), reason: ('Out of stock on Store, Products: ' + r.title).slice(0, 280), client_why: 'We turned off ads for ' + r.title + ' while it is out of stock.' };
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
export function openProduct7(ctx, r, stock, { toAds = false } = {}) {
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
  if (toAds) setTimeout(() => adsBox.previousElementSibling && adsBox.previousElementSibling.scrollIntoView({ block: 'start' }), 60);
  const t = setTimeout(() => adsBox.replaceChildren(skeleton7('rows', { n: 3 })), 300);
  productAds(ctx.brand, win, r.adIds).then(list => {
    clearTimeout(t);
    if (!list.length) { adsBox.replaceChildren(h('p', { class: 'st7-note' }, r.adIds && r.adIds.length ? 'These ads did not spend in the dates picked.' : 'No Meta ad led to an order of this product in the last 30 days.')); return; }
    const roasLabel = 'ROAS, ' + modelLabel(ctx.attribution, 'meta');
    adsBox.replaceChildren(table7({ density: 'compact', cols: [{ key: 'name', label: 'Ad' }, { key: 'spend', label: 'Spend', num: true, fmt: money, keep: true }, { key: 'roas', label: roasLabel, num: true, fmt: v => (okN(v) ? ratio(v) : 'No sales'), keep: true }],
      rows: list.map(a => ({ name: a.name, spend: a.spend, roas: a.roas })), sortKey: 'spend' }));
    if (r.status === 'out') adsBox.prepend(pauseBlock(ctx, r, list));
  }).catch(() => { clearTimeout(t); adsBox.replaceChildren(stateBox({ kind: 'error', title: 'The ads did not load', text: 'Open the product again to retry.' })); });
}

/** Each product's change against the period before (both reads are the top products by sales; a product in only one
    read is New or Out of the top, never a 100% move). -> rows with prevSales, change, moved: 'new' | 'gone' | null */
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

const moveChip = (r, words) => (r.moved === 'new' ? stateChip(null, 'New in the top') : okN(r.change) ? stateChip(r.change >= 0 ? 'good' : 'bad', (r.change >= 0 ? 'Up ' : 'Down ') + Math.abs(Math.round(r.change * 100)) + '%') : null);

/** A short list of products that moved: name, now and before, the change as a chip (arrow + word, never color alone),
    and a bar of its sales against the biggest in the list. */
function moverList(list, open) {
  const top = Math.max(1, ...list.map(r => Math.max(r.sales || 0, r.prevSales || 0)));
  return h('ul', { class: 'st7-mv' }, list.map(r => h('li', null, h('button', { type: 'button', onclick: () => open(r), 'aria-label': r.title + (okN(r.change) ? ', ' + (r.change >= 0 ? 'up ' : 'down ') + Math.abs(Math.round(r.change * 100)) + '%' : '') },
    h('b', null, r.title), h('small', null, (okN(r.sales) ? money(r.sales) : 'No sales') + (okN(r.prevSales) ? ', was ' + money(r.prevSales) : '')), moveChip(r),
    h('span', { class: 'st7-mvbar', 'aria-hidden': 'true' }, h('i', { style: 'width:' + (((r.sales || 0) / top) * 100).toFixed(1) + '%' }), okN(r.prevSales) ? h('em', { style: 'left:' + ((r.prevSales / top) * 100).toFixed(1) + '%' }) : null)))));
}

/** renderProductsV7(el, ctx, d, { rows }): rows from model.js productTable. Shape (DESIGN.md 5i): no hero and no tile row.
    The page opens on what moved, three short lists across (Selling more, Selling less, Running out), then every product
    as one wide table (it has 5+ columns). Each product opens its sheet. */
export function renderProductsV7(el, ctx, d, { rows: base }) {
  addStore7Css();
  const { products, stock, spend } = d, win = ctx.win;
  const feed = stock.state === 'ok', adsOk = spend.state === 'ok';
  const M = productMoves(base, d.prevProducts ? d.prevProducts.rows : null);
  const rows = M.rows.map(r => ({ ...r, statusWord: r.stock ? statusOf(r.status).word : '' }));
  const open = r => { const full = rows.find(x => String(x.id) === String(r.id)); if (full) openProduct7(ctx, full, stock); };
  const openAds = r => { const full = rows.find(x => String(x.id) === String(r.id)); if (full) openProduct7(ctx, full, stock, { toAds: true }); };
  const page = h('div', { class: 'l7 st7' });
  page.append(storeAsk('products'));
  const say = productsSentence(products, feed ? stock : null, { money, pct });
  if (say) page.append(h('p', { class: 'st7-say' }, say));
  const L = stock.lowDays;
  const prevName = d.prevWin && d.prevWin.dates ? d.prevWin.dates : 'the period before';

  /* what moved */
  const grid = h('div', { class: 'st7-grid' });
  const cmp = !!d.prevProducts;
  const up = rows.filter(r => r.moved === 'new' || (okN(r.change) && r.change >= 0.05)).sort((a, b) => ((b.sales || 0) - (b.prevSales || 0)) - ((a.sales || 0) - (a.prevSales || 0))).slice(0, 5);
  const down = [...rows.filter(r => okN(r.change) && r.change <= -0.05), ...M.gone].sort((a, b) => ((a.sales || 0) - (a.prevSales || 0)) - ((b.sales || 0) - (b.prevSales || 0))).slice(0, 5);
    const gain = up.reduce((t, r) => t + ((r.sales || 0) - (r.prevSales || 0)), 0), loss = down.reduce((t, r) => t + ((r.prevSales || 0) - (r.sales || 0)), 0);
  if (cmp) {
    const head = up.length ? up[0].title + (up[0].moved === 'new' ? ' is new in the top products.' : ' leads, up ' + Math.round(up[0].change * 100) + '% against ' + prevName + '.') : down.length ? (down[0].moved === 'gone' ? down[0].title + ' dropped out of the top products.' : down[0].title + ' fell most, down ' + Math.abs(Math.round(down[0].change * 100)) + '%.') : null;
    const x = card({ title: 'What moved', answer: head, cls: 'st7-w' + (feed ? 8 : 12) });
    const half = (t, list, empty) => h('div', { class: 'st7-mvh' }, h('h3', null, t), list.length ? moverList(list, open) : h('p', { class: 'st7-note' }, empty));
    x.append(h('div', { class: 'st7-mv2' }, half('Selling more', up, 'Nothing sold 5% more than ' + prevName + '.'), half('Selling less', down.map(r => (r.moved === 'gone' ? { ...r, sales: null } : r)), 'Nothing sold 5% less than ' + prevName + '.')));
    if (up.length || down.length) x.append(h('p', { class: 'st7-note' }, 'Against ' + prevName + ': ' + money(gain) + ' more from the risers, ' + money(loss) + ' less from the fallers.'));
    grid.append(x);
  } else {
    const x = card({ title: 'What moved', answer: null }); x.className += ' ' + ('st7-w' + (feed ? 8 : 12));
    x.append(h('p', { class: 'st7-note' }, 'The products for ' + prevName + ' did not load, so rising and fading cannot be named.'));
    grid.append(x);
  }
  if (feed) {
    const low = rows.filter(r => r.stock && (r.status === 'low' || r.status === 'out')).sort((a, b) => (a.status === 'out' ? -1 : 0) - (b.status === 'out' ? -1 : 0) || (a.daysLeft ?? 1e9) - (b.daysLeft ?? 1e9));
    const lc = card({ title: 'Running out', answer: low.length ? `${low.length} ${low.length === 1 ? 'product is' : 'products are'} low or out` + (okN(stock.spendOnLow) && stock.spendOnLow > 0 ? `, with ${money(stock.spendOnLow)} of Meta spend on them in the last 30 days.` : '.') : 'Nothing is low on stock.' });
    lc.className += ' ' + ('st7-w4');
    const spending = r => adsOk && r.status === 'out' && okN(r.adSpend30) && r.adSpend30 > 0 && r.adIds && r.adIds.length;
    if (low.length) lc.append(h('ul', { class: 'st7-mv st7-low' }, low.slice(0, 5).map(r => h('li', null, h('button', { type: 'button', onclick: () => open(r), 'aria-label': r.title + ', ' + statusOf(r.status).word },
      h('b', null, r.title), h('small', null, (r.status === 'out' ? 'No stock' : count(r.daysLeft) + ' days left') + (adsOk && okN(r.adSpend30) && r.adSpend30 > 0 ? ' · Meta ' + money(r.adSpend30) + ' in 30 days' : '')), stockChip(r)),
      spending(r) ? btn('Turn off its ads', { kind: 'yes', aria: 'Turn off the Meta ads for ' + r.title, onClick: () => openAds(r) }) : null))));
    lc.append(h('p', { class: 'st7-note' }, 'Low is under ' + L + ' days of stock at the current pace.'));
    grid.append(lc);
  }
  page.append(rise(grid, 0));

  /* every product */
  const c = card({ title: 'Every product', win: cmp ? 'Change against ' + prevName : null, cls: 'st7-main' });
  const tableCols = [
    { key: 'title', label: 'Product' },
    { key: 'sales', label: 'Sales', num: true, fmt: v => (okN(v) ? money(v) : 'No sales'), keep: true },
    cmp ? { key: 'change', label: 'Change', num: true, fmt: (v, r) => (r.moved === 'new' ? 'New' : okN(v) ? (v >= 0 ? '↑ ' : '↓ ') + Math.abs(Math.round(v * 100)) + '%' : ''), keep: true } : null,
    { key: 'orders', label: 'Orders', num: true, fmt: v => (okN(v) ? count(v) : 'No orders') },
    { key: 'share', label: 'Share', num: true, fmt: v => (okN(v) ? pct(v) : '') },
    feed ? { key: 'statusWord', label: 'Stock', fmt: (v, r) => (r.stock ? statusOf(r.status).word : 'Not in the feed') } : null,
    feed ? { key: 'daysLeft', label: 'Days left', num: true, fmt: (v, r) => daysText(r) } : null,
    adsOk ? { key: 'adSpend30', label: 'Meta spend, 30 days', num: true, fmt: (v, r) => spendText(r) } : null,
  ].filter(Boolean);
  if (rows.some(r => okN(r.sales) && +r.sales > 0)) c.append(table7({ cols: tableCols, rows, sortKey: 'sales', onRow: open }));
  else c.append(stateBox({ kind: 'empty', title: 'No product sold in these dates', text: products.stateNote || 'Pick a longer range at the top.' }));
  const about = products.note ? String(products.note).replace(/^About:\s*/i, '').replace(/\.$/, '') : '';
  c.append(h('p', { class: 'st7-note' }, ['Sales from Triple Whale orders.', about ? about.charAt(0).toUpperCase() + about.slice(1) + '.' : null, feed ? null : 'Stock: ' + (stock.stateNote || 'no stock feed connected') + '.'].filter(Boolean).join(' ')));
  page.append(c);
  el.append(page);
}
