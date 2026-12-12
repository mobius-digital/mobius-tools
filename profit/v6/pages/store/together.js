/* Store > Bought together (the new look; Hiro game plan step 6, 2026-12-10).
   Its question: which products sell together?
   Its job: find the bundles customers already build, and what to offer beside a product (a bundle, a cart add-on, the
   next email), by product or by product type (?by=).
     1. One row of tiles: orders with two or more different products (change in points), their AOV and the AOV of
        one-product orders, each against the period before.
     2. Most bought together: the exact combinations with 5 or more orders as ranked bars, then the table (items,
        orders, sales, AOV, share of orders), rank shaded.
     3. Added alongside: pick a product (?with=), see what else was in its orders, share of its orders.
     4. How it's calculated.
   Online store and Amazon orders (2026-12-11): an Amazon item is matched to its store product by SKU, name or title
   (offerscore.js linkAmazon); a line over the tiles says how many orders came from Amazon and what could not be matched.
   Reads: ah /api/store/together (Triple Whale's orders with their products, grouped in the warehouse). Read only. */

import { h } from '../../kit/v7-dom.js';
import { card, table7, rankBars, seg, select7 } from '../../kit/v7.js';
import { note, howFold, ask, shade, holdFocus } from '../creative/all/view.js';
import { rankShade } from '../creative/all/model.js';
import { figRow, param, setParam } from '../customers/life/view.js';
import { togetherFor } from './offers/reads.js';
import { offersFrame } from './offers/view.js';
import { togetherFigs, togetherSentence, amazonNote, partialNote, comboRows, pickable, pairsFor, pairSentence, howTogether, BY, byOf, spanText, money, count, pct, MIN_COMBO } from './offers/model.js';

let FRAME = null;

export default {
  title: 'Bought together',
  controls: ['range'],
  render(el, ctx) {
    if (FRAME) FRAME.stop();
    const by = byOf(param('by'));
    FRAME = offersFrame(el, ctx, { words: 'Reading which products were bought together', failTitle: 'Bought together did not load', what: 'together',
      read: () => togetherFor(ctx.brand, ctx.win, by),
      draw: A => draw(el, ctx, A) });
  },
  cleanup() { if (FRAME) FRAME.stop(); FRAME = null; },
};

function draw(el, ctx, A) {
  const W = ctx.win && ctx.win.dates ? ctx.win.dates : spanText(A.window.from, A.window.to);
  const BW = spanText(A.before.from, A.before.to);
  const thing = A.by === 'type' ? 'product type' : 'product';
  const page = h('div', { class: 'l7 cx of' }, ask('Which products sell together?', ['tw']));

  /* the grouping: product or product type (a new read, so the whole page draws again; focus stays on the switch) */
  const by = seg({ items: BY, value: A.by, label: 'Group by', onChange: v => {
    setParam('by', v === 'type' ? 'type' : null); setParam('with', null);
    const back = () => queueMicrotask(() => { const b = el.querySelector('.of-by [data-id="' + v + '"]'); if (b) b.focus({ preventScroll: true }); });
    FRAME.stop();
    FRAME = offersFrame(el, ctx, { words: 'Reading which products were bought together', failTitle: 'Bought together did not load', what: 'together',
      read: () => togetherFor(ctx.brand, ctx.win, v), draw: B => { const n = draw(el, ctx, B); back(); return n; } });
  } });
  page.append(h('div', { class: 'of-tools of-by' }, h('span', { class: 'cx-q' }, 'Group by'), by));
  if (partialNote(A)) page.append(note(partialNote(A)));
  if (amazonNote(A)) page.append(note(amazonNote(A)));

  /* 1. the tiles */
  page.append(figRow(togetherFigs(A), { win: W, beforeWin: BW }));

  /* 2. most bought together */
  const rows = comboRows(A);
  const c2 = card({ title: 'Most bought together', win: W, answer: togetherSentence(A) });
  if (rows.length) {
    const sh = { orders: rankShade(rows, 'orders'), sales: rankShade(rows, 'sales'), aov: rankShade(rows, 'aov') };
    c2.append(h('div', { class: 'of-body' },
      rankBars({ label: 'Combinations by orders', rows: rows.slice(0, 8).map(r => ({ key: r.key, label: r.name, value: r.orders, valueText: count(r.orders) + (r.orders === 1 ? ' order' : ' orders'),
        sub: r.items + ' ' + (A.by === 'type' ? 'types' : 'items') + ', ' + money(r.aov) + ' AOV', tip: { t: r.name, v: count(r.orders) + ' orders, ' + money(r.sales), s: pct(r.share) + ' of all orders, ' + money(r.aov) + ' AOV' } })) }),
      h('div', { class: 'cx-key', 'aria-hidden': 'true' }, 'Shade:', h('i', { class: 's1' }), 'less', h('i', { class: 's4' }), 'more'),
      table7({ caption: 'Combinations bought together', rows, sortKey: 'orders', cols: [
        { key: 'name', label: 'Bought together', fmt: v => h('span', { class: 'of-combo-n' }, v) },
        { key: 'items', label: A.by === 'type' ? 'Types' : 'Items', num: true, drop: true, fmt: count },
        { key: 'orders', label: 'Orders', num: true, keep: true, fmt: (v, r) => shade(count(v), sh.orders.get(r.key)) },
        { key: 'sales', label: 'Sales', num: true, fmt: (v, r) => shade(money(v), sh.sales.get(r.key)) },
        { key: 'aov', label: 'AOV', num: true, keep: true, fmt: (v, r) => shade(money(v), sh.aov.get(r.key)) },
        { key: 'share', label: 'Share of orders', num: true, drop: true, fmt: v => pct(v) }] })));
  } else c2.append(note(A.now.multi ? 'No combination of ' + thing + 's had ' + MIN_COMBO + ' or more orders in ' + W + ' yet. A longer range shows more.' : 'No order in ' + W + ' had two different ' + thing + 's. A longer range shows more.'));
  page.append(c2);

  /* 3. added alongside a product */
  const c3 = card({ title: 'Added alongside', win: W, sub: 'Pick a product to see what else was in the same orders.' });
  const list = pickable(A);
  if (!list.length) c3.append(note('Nothing was bought with another ' + thing + ' often enough to show yet.'));
  else {
    const st = { pick: pairsFor(A, param('with')).pick };
    const say = h('p', { class: 'of-say' }), holder = h('div');
    const paint = () => {
      const back = holdFocus(c3);
      const P = pairsFor(A, st.pick);
      say.textContent = pairSentence(P, A.by);
      holder.replaceChildren(P.rows.length ? rankBars({ label: 'Also in orders with ' + (P.item ? P.item.name : ''), rows: P.rows.map(r => ({ key: r.id, label: r.name, value: r.share, valueText: pct(r.share),
        sub: count(r.orders) + ' of ' + count(P.item.orders) + ' orders', tip: { t: r.name + ' with ' + P.item.name, v: pct(r.share) + ' of its orders', s: count(r.orders) + ' orders had both' } })) }) : note('Nothing was added to it often enough to show yet.'));
      back();
    };
    const pick = select7({ id: 'of-with', value: st.pick, label: 'Pick a ' + thing, options: list.map(i => ({ value: i.id, label: i.name, note: count(i.orders) + (i.orders === 1 ? ' order' : ' orders') })),
      onChange: v => { st.pick = v; setParam('with', v === list[0].id ? null : v); paint(); queueMicrotask(() => pick.el.focus({ preventScroll: true })); } });
    c3.append(h('div', { class: 'of-tools of-pick' }, h('label', { class: 'cx-q', for: 'of-with' }, 'Pick a ' + thing), pick.el), h('div', { class: 'of-body' }, say, holder));
    paint();
  }
  page.append(c3);

  page.append(howFold(howTogether(A)));
  return page;
}
