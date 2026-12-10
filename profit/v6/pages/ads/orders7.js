/* Ads > Orders on the v7 design system. orders.js loads; this draws.
   One question (Cole 12-06): "Which ad or channel got credit for each order?" The answer line and a split bar say
   where the credit went across the orders shown (Triple Whale, the picked model). Each row: the order, who got the
   credit (channel, and for Meta the campaign › ad, read one order path at a time, three at once), the total, when,
   new or returning, and every channel it touched (drops first when narrow). Find by number, a channel menu,
   Everyone / New / Returning, Show more. A row opens the order's click path in a sheet (?panel=order-<id>).
   No customer name or email anywhere. Read only. */

import { h } from '../../kit.js';
import { card, table7, seg, select7, field, stateBox, sheet7, skeleton7, logoRow, pathList, nameCell, stackBar } from '../../kit/v7.js';
import { setQuery, queryNow } from '../../kit/query.js';
import { pointName } from '../../kit/ember.js';
import { ordersPaths, orderPath, channelMeta, ORDER_FILTERS, allChannels } from '../../metrics.js';
import { modelLabel } from '../../sources.js';
import { adThumbs } from '../customers/reads.js';
import { clockOf } from './orders.js';
import { numText } from '../../kit/number.js';
import { root, mark, winText, okN } from './ads7.js';

const whenOf = o => [o.date ? pointName(o.date) : null, clockOf(o.time)].filter(Boolean).join(', ');
/* one tone per source, so the split bar never shows two neighbors alike (12-06 review): Attentive is a rose beside Klaviyo's
   violet; the unpaid sources step from light to dark slate */
const COLOR = { meta: 'var(--meta)', google: 'var(--google)', tiktok: 'var(--tiktok-c)', snapchat: '#EAB308', pinterest: '#E11D48', klaviyo: 'var(--email)', attentive: '#DB2777',
  shop_app: '#0EA5E9', postpilot: '#94A3B8', other_app: '#CBD5E1', organic: 'var(--direct)', none: '#475569' };
const itemsOf = o => o.channels.map(c => ({ mark: c.logo ? mark(c.logo) : null, label: c.label, on: o.credited.includes(c.id) }));

/** Finding 27 (audit 2026-12-06): the answer line and the split cover the WHOLE window, not the newest 25 orders. rows:
    All channels' rows for the same dates and model (Triple Whale's orders and sales per channel, paid and unpaid).
    -> [{ id, label, paid, n, sales }] by sales, or null when the read did not answer. Pure. */
export function windowCredit(rows) {
  if (!Array.isArray(rows)) return null;
  return rows.filter(r => r && (okN(r.twPurchases) && +r.twPurchases > 0 || okN(r.twSales) && +r.twSales > 0))
    .map(r => ({ id: r.id, label: r.label, paid: r.kind === 'paid', n: okN(r.twPurchases) ? +r.twPurchases : 0, sales: okN(r.twSales) ? +r.twSales : 0 }))
    .sort((a, b) => b.sales - a.sales);
}
/** The answer line for the whole window. Paid credit can overlap (one order credited to two platforms), so no grand
    total of orders is claimed; the unpaid rows are orders with no ad click and do not overlap. Pure. */
export function windowAnswer(list, money) {
  if (!list || !list.length) return 'No orders to read in these dates.';
  const top = list[0], unpaid = list.filter(x => !x.paid).reduce((a, x) => a + x.n, 0);
  return 'In these dates, ' + top.label + ' got credit for the most sales: ' + money(top.sales) + ' from ' + Math.round(top.n) + (Math.round(top.n) === 1 ? ' order' : ' orders') + '. ' +
    (unpaid ? Math.round(unpaid) + (Math.round(unpaid) === 1 ? ' order' : ' orders') + ' had no ad click (email, organic and so on).' : 'Every order came from an ad.');
}
export function renderOrders7(el, ctx, d) {
  const brand = ctx.brand, win = ctx.win, first = d.first;
  const cur = first.currency || brand.currency || 'USD', money = v => (okN(v) ? numText(+v, 'money', { cur }) : 'Not read'); /* an order's total, to the cent */
  const mName = first.model ? first.model.label : modelLabel(ctx.attribution);
  const page = root('l7-or7');
  el.append(page);
  ctx.setHead({ title: 'Ads', asOf: first.asOf, sources: [{ id: 'triple_whale', name: 'Triple Whale (orders and clicks)', asOf: first.asOf ? Date.parse(first.asOf) : null, state: first.state }] });

  const S = { q: '', channel: null, who: null, orders: first.orders.slice(), next: first.next, busy: false };
  /* one plain question (Cole 12-06: "what is this for?"); the answer is where the credit went */
  const c = card({ title: 'Credit by order', win: winText(win), sub: 'Each order, the clicks that came before it, and which one got the credit.', answer: 'Reading the orders.' });
  const answer = c.querySelector('.l7-ans');
  const split = h('div'), body = h('div'), more = h('div', { class: 'l7-bar7' }), count = h('span', { class: 'l7-count', 'aria-live': 'polite' });
  const open = o => openPath(o, ctx, money, mName);

  const creditOf = o => {
    const id = o.credited[0] || null;
    const ch = id ? o.channels.find(x => x.id === id) || channelMeta(id) : null;
    return ch;
  };
  /* the whole window: All channels' rows for the same dates and model (finding 27); the list below stays paged */
  let whole = null;
  allChannels(brand, win, { model: ctx.attribution }).then(t => { whole = t && t.state === 'ok' ? windowCredit(t.rows) : null; summary(); }, () => {});
  const summary = () => {
    if (whole && !S.q && !S.channel && !S.who) {
      answer.textContent = windowAnswer(whole, money);
      split.replaceChildren(whole.length ? stackBar({ label: 'Share of sales, by who got the credit', fmt: money,
        parts: whole.map(x => ({ label: x.label, value: x.sales, color: COLOR[x.id] || (x.paid ? 'var(--muted)' : 'var(--line-strong)') })) }) : '');
      return;
    }
    const by = new Map();
    S.orders.forEach(o => { const ch = creditOf(o); const k = ch ? ch.id : 'none'; const t = by.get(k) || { label: ch ? ch.label : 'No credit', paid: ch ? ch.paid : false, n: 0, sales: 0 }; t.n++; t.sales += okN(o.total) ? +o.total : 0; by.set(k, t); });
    const list = [...by.entries()].map(([id, t]) => ({ id, ...t })).sort((x, y) => y.sales - x.sales);
    const all = S.orders.length, paidN = list.filter(x => x.paid).reduce((a, x) => a + x.n, 0);
    if (!all) { answer.textContent = 'No orders to read in these dates.'; split.replaceChildren(); return; }
    const top = list[0];
    answer.textContent = 'Of the ' + all + ' orders listed, ' + top.label + ' got credit for the most: ' + top.n + (top.n === 1 ? ' order' : ' orders') + ', ' + money(top.sales) + '. ' +
      (paidN === all ? 'Every one came from an ad.' : paidN === 0 ? 'None came from an ad click.' : (all - paidN) + ' had no ad click (email, organic and so on).');
    split.replaceChildren(stackBar({ label: 'Share of sales, by who got the credit', fmt: money,
      parts: list.map(x => ({ label: x.label, value: x.sales, color: COLOR[x.id] || (x.paid ? 'var(--muted)' : 'var(--line-strong)') })) }));
  };
  const creditCell = (v, r) => {
    const ch = creditOf(r);
    if (!ch) return nameCell({ color: 'var(--line-strong)', label: 'No credit', sub: 'No touch read' });
    const sub = !ch.paid ? 'No ad click: the order’s own source' : r.credit === undefined ? 'Reading the ad' : r.credit && r.credit.length ? r.credit.join(' › ') : ch.id === 'meta' ? 'No ad named in the click' : 'Ad names are kept for Meta only';
    return nameCell({ mark: ch.logo ? mark(ch.logo) : null, color: ch.logo ? null : 'var(--muted)', label: ch.label, sub });
  };

  const draw = note => {
    summary();
    if (note) { body.replaceChildren(stateBox({ kind: 'error', title: 'Orders did not load', text: String(note) })); more.replaceChildren(); count.textContent = ''; return; }
    if (!S.orders.length) {
      body.replaceChildren(stateBox({ kind: S.q || S.channel || S.who ? 'filtered' : 'empty', title: S.q ? 'No order ' + S.q.replace(/^#?/, '#') + ' for ' + brand.name : S.channel || S.who ? 'No orders match' : 'No orders from ' + win.dates,
        text: S.q ? 'Search by Shopify order number or order id.' : S.channel || S.who ? 'Try another channel, or Everyone.' : '' }));
      more.replaceChildren(); count.textContent = ''; return;
    }
    /* ember on the biggest order on screen: the one to open first */
    const big = S.orders.reduce((x, o) => (okN(o.total) && +o.total > x ? +o.total : x), 0);
    const totalCell = v => (big > 0 && okN(v) && +v === big ? h('span', { class: 'l7-hotn', title: 'The biggest order shown' }, money(v)) : money(v));
    body.replaceChildren(table7({ rows: S.orders.map(o => ({ ...o, when: whenOf(o) })), onRow: open,
      cols: [
        { key: 'label', label: 'Order', sort: false, title: r => r.label,
          fmt: (v, r) => h('span', { class: 'l7-nm-t' }, h('span', { class: 'l7-nm-l' }, v), h('small', { class: 'l7-ph' }, [r.when, r.who || null].filter(Boolean).join(' · '))) },
        { key: 'credit', label: 'Got the credit', sort: false, fmt: creditCell, cls: 'row2' },
        { key: 'total', label: 'Total', num: true, sort: false, fmt: totalCell, keep: true },
        { key: 'when', label: 'When', sort: false },
        { key: 'who', label: 'Customer', sort: false, fmt: v => v || 'Not known' },
        { key: 'channels', label: 'Every channel it touched', sort: false, fmt: (v, r) => logoRow({ items: itemsOf(r) }), drop: true }] }));
    count.textContent = S.next ? 'Newest ' + S.orders.length + ' shown' : S.orders.length + (S.orders.length === 1 ? ' order' : ' orders');
    if (S.next) {
      const b = h('button', { type: 'button', class: 'l7-btn', disabled: S.busy ? '' : null, 'aria-busy': S.busy ? 'true' : null }, S.busy ? 'Loading' : 'Show more');
      b.addEventListener('click', loadMore);
      more.replaceChildren(b);
    } else more.replaceChildren();
    fill();
  };
  /* the campaign and ad behind each credited ad click: one order path read each, three at a time, kept on the order */
  let filling = false, redraw = null;
  const fill = async () => {
    if (filling) return; filling = true;
    const want = () => S.orders.find(o => o.credit === undefined && creditOf(o) && creditOf(o).paid && !o._asked);
    const one = async () => { let o; while ((o = want())) { o._asked = true; const p = await orderPath(brand, o.id, { model: ctx.attribution }).catch(() => null);
      const st = p && p.state === 'ok' ? p.steps.find(x => x.credited && x.kind === 'click') : null;
      o.credit = st ? st.path.filter(Boolean) : null; clearTimeout(redraw); redraw = setTimeout(() => draw(), 120); } };
    await Promise.all([one(), one(), one()]);
    filling = false;
  };
  const ask = () => ({ model: ctx.attribution, q: S.q || null, channel: S.channel, who: S.who });
  let seq = 0;
  const reload = async () => {
    const my = ++seq;
    body.replaceChildren(skeleton7('rows', { n: 6 }));
    const r = await ordersPaths(brand, win, ask());
    if (my !== seq) return;
    S.orders = r.orders; S.next = r.next;
    draw(r.state === 'ok' ? null : r.stateNote || 'No answer');
  };
  async function loadMore() {
    if (!S.next || S.busy) return;
    S.busy = true; draw();
    const r = await ordersPaths(brand, win, { ...ask(), cursor: S.next });
    S.busy = false;
    if (r.state === 'ok') { S.orders = S.orders.concat(r.orders); S.next = r.next; }
    draw();
  }

  let tm = null;
  const find = field({ label: 'Find an order', type: 'search', placeholder: 'Order number', onInput: v => { clearTimeout(tm); tm = setTimeout(() => { S.q = String(v || '').trim(); reload(); }, 280); } });
  find.input.setAttribute('inputmode', 'search');
  const chan = select7({ value: 'all', label: 'Channel', options: [{ value: 'all', label: 'All channels' }, ...ORDER_FILTERS.map(id => ({ value: id, label: channelMeta(id).label }))],
    onChange: v => { S.channel = v === 'all' ? null : v; reload(); } });
  const who = seg({ label: 'Customers', value: 'all', items: [{ id: 'all', label: 'Everyone' }, { id: 'new', label: 'New' }, { id: 'returning', label: 'Returning' }],
    onChange: v => { S.who = v === 'all' ? null : v; reload(); } });
  c.append(split, h('div', { class: 'l7-bar7' }, find.el, chan.el, who, count), body, more,
    h('p', { class: 'l7-note' }, ['Credit is Triple Whale’s, under ' + mName + '. Got the credit names the campaign and ad behind it (Meta only: no Google or TikTok ad names are kept).',
      'Every channel it touched: first click first, the ringed one got the credit. Open an order for its whole path.',
      first.cut ? 'Orders from the last ' + first.cut.days + ' days of the range.' : null, 'No customer names or emails are shown.'].filter(Boolean).join(' ')));
  page.append(c);
  draw(first.state === 'ok' ? null : first.stateNote || 'No answer');

  const asked = new URLSearchParams(queryNow()).get('panel');
  if (asked && asked.startsWith('order-')) {
    const id = asked.slice(6);
    open(S.orders.find(x => x.id === id) || { id, label: 'Order ' + id, date: null, time: null, who: null, total: null });
  }
}

/* ---------- the click path ---------- */
async function openPath(o, ctx, money, mName) {
  const read = orderPath(ctx.brand, o.id, { model: ctx.attribution });
  if (o.date == null) { const p = await read; if (p.state === 'ok') o = { ...o, ...p.order }; }
  const body = h('div', { class: 'l7-page' }, skeleton7('rows', { n: 5 }));
  setQuery({ panel: 'order-' + o.id });
  sheet7({ title: o.label, body, onClose: () => setQuery({ panel: null }) });
  const p = await read;
  if (p.state !== 'ok') { body.replaceChildren(stateBox({ kind: 'error', title: 'This order did not load', text: String(p.stateNote || '') })); return; }
  const ids = p.steps.map(s => s.adId).filter(Boolean);
  const thumbs = ids.length ? await adThumbs(ids).catch(() => ({})) : {};
  body.replaceChildren(...pathBody(p, money, mName, thumbs));
}

/** The sheet's body: one line of what it was, the path oldest first, the order at the end, one note. */
export function pathBody(p, money, mName, thumbs = {}) {
  const ord = p.order;
  const clicks = p.steps.filter(s => s.kind === 'click').length;
  const sub = [whenOf(ord), ord.who, money(ord.total)].filter(Boolean).join(' · ');
  const steps = p.steps.map(s => {
    const crumbs = s.path.filter(Boolean);
    const img = s.adId && thumbs[s.adId] ? h('img', { src: thumbs[s.adId], alt: '', width: 40, height: 40, loading: 'lazy', class: 'l7-pst-th' }) : null;
    const what = crumbs.length ? h('p', null, img, crumbs.join(' › '))
      : h('p', null, s.kind === 'visit' ? 'A visit from ' + s.channel.label + ', not an ad' : s.kind === 'click' ? (s.adId ? s.channel.label + ' ad ' + s.adId + ' (ad names are kept for Meta only)' : 'No ad named in the click') : 'The order’s own last source: no ad click after it');
    return { mark: s.channel.logo ? mark(s.channel.logo) : null, title: s.channel.label, when: [s.when, s.day ? pointName(s.day) : null].filter(Boolean).join(', '),
      flag: s.credited ? 'Credited: ' + mName + (s.share != null ? ', ' + Math.round(s.share * 100) + '%' : '') : null,
      body: [what, s.landing ? h('p', null, 'Landed on ', h('code', null, s.landing)) : null] };
  });
  steps.push({ end: true, title: 'Bought ' + money(ord.total), when: whenOf(ord),
    body: [h('p', null, ord.products ? ord.products + (ord.products === 1 ? ' product' : ' products') + ' in the cart' : 'Products did not load'), ord.landing ? h('p', null, 'Visit started on ', h('code', null, ord.landing)) : null] });
  return [
    h('p', { class: 'l7-ans' }, sub + '. ' + clicks + (clicks === 1 ? ' ad click' : ' ad clicks') + ' before buying. Credit under ' + mName + '.'),
    pathList({ steps }),
    h('p', { class: 'l7-note' }, [p.note, 'Days are the store’s calendar days. Two clicks on the same day show in no set order.',
      ord.hasNumber ? null : 'Shown by its Shopify order id: the store has not sent its order number yet.', p.capped ? 'Only the first 60 clicks are shown.' : null].filter(Boolean).join(' ')),
  ];
}
