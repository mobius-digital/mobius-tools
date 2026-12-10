/* Customers > Channel overlap on the v7 design system (profit/DESIGN.md 5i, kit/V7-PARTS.md). Drawn by overlap.js
   render() when html[data-look="v7"] is on; the old look is untouched. Kit parts only.

   The page's one question: which ad channels reach the same buyers, and how many orders do they count twice?
   Top to bottom:
     claim      one tile row: orders with an ad click (each once), orders the channels claim (each channel counts every
                order it touched), counted twice, store orders in the range. Each opens the metric pop-up
     venn       which of the top three channels reached the same buyers, as a Venn (kit venn: areas true to the counts,
                the count in every region; Cole asked for the Venn, Dec 1). No list beside it (2026-12-06 audit: the
                same split was drawn four times): the Venn and the channel table below are the page
     combos     only with four or more channels: every combination as an UpSet chart (kit comboBars: a dot per
                channel, bars by orders), since a Venn holds three at most
     paths      which channel came first: paths across more than one channel as ranked bars, click order
                (pathRanking), beside each channel's own count
   Same read and numbers as the old look: /api/hub/paths, Triple Whale linear (all clicks). Nothing is worked out here
   beyond shares. */

import { h } from '../../kit/v7-dom.js';
import { card, tile, comboBars, rankBars, withTable, table7, metricPop, stackBar, venn } from '../../kit/v7.js';
import { sourceLogo } from '../../icons.js';
import { numText } from '../../kit/number.js';
import * as M from '../../metrics.js';
import { addCu7Css, cuAsk } from './style7.js';

const okN = v => v != null && v !== '' && isFinite(+v);
const count = v => (okN(v) ? Math.round(+v).toLocaleString('en-US') : 'Not in yet');
const money = v => (okN(v) ? numText(+v, 'money').replace(/\.00$/, '') : '');
const pctText = v => (v > 0 && v < 0.005 ? 'under 1%' : Math.round(v * 100) + '%');
const chainText = chain => (chain.length === 1 ? chain[0].label + ' alone' : chain.map(c => c.label).join(' then '));
const COLOR = { Meta: 'var(--src-meta)', Google: 'var(--src-google)', TikTok: 'var(--src-tiktok)', Pinterest: 'var(--src-pinterest, var(--muted))', Snapchat: 'var(--src-snapchat, var(--muted))' };

/** The ranked paths: the top `top` paths by orders (biggest first), each with its chain, orders, share of every
    order with an ad click and the sales on them; what is left folds into one "Every other path" row. Shares are of
    paths.orders, so they add to 100%. */
export function pathRanking(paths, ctx = {}, top = 8) {
  const pr = M.pathRowsFrom(paths, ctx);
  if (pr.state !== 'ok' || !pr.total) return { state: pr.state || 'empty', rows: [], other: null, total: pr.total || null };
  const total = pr.total;
  const named = pr.rows.filter(r => !r.other && r.chain && r.chain.length).sort((a, b) => b.value - a.value);
  const rows = named.slice(0, top).map(r => ({ chain: r.chain, label: chainText(r.chain), orders: r.value, share: r.value / total, revenue: r.revenue }));
  const left = total - rows.reduce((t, r) => t + r.orders, 0);
  return { state: 'ok', rows, total, other: left > 0 ? { label: 'Every other path', orders: left, share: left / total } : null };
}

/** The channel combinations: paths.sets (each order once, by the set of channels it clicked), biggest first. */
export function comboRows(paths, top = 10) {
  const sets = Array.isArray(paths && paths.sets) ? paths.sets.filter(s => Array.isArray(s.set) && s.set.length) : [];
  const total = +paths.orders || sets.reduce((t, s) => t + (+s.orders || 0), 0);
  const rows = sets.slice().sort((a, b) => (+b.orders || 0) - (+a.orders || 0)).slice(0, top)
    .map(s => ({ members: s.set, orders: +s.orders || 0, share: total ? (+s.orders || 0) / total : null, revenue: okN(s.revenue) ? +s.revenue : null }));
  const used = new Set(rows.flatMap(r => r.members));
  const order = ((paths && paths.channels) || []).filter(c => used.has(c));
  used.forEach(c => { if (!order.includes(c)) order.push(c); });
  return { channels: order, rows, total };
}

/** The store order count from the same read as Store > Sales and Home (metrics.orders), in place of Triple Whale's
    paths count (2026-12-06 audit: 566 here, 620 there). m: the orders metric, or null (kept as read). */
export function withStoreOrders(ov, m) {
  if (!ov || !m || m.state === 'error' || !okN(m.value)) return ov;
  return { ...ov, store: +m.value, storeSame: true };
}

/** One multi-channel count for the page: orders whose buyer clicked ads on two or more channels, over every order with
    an ad click (paths.sets, each order once). -> { multi, total } */
export function multiChannel(paths) {
  const cr = comboRows(paths, 1000);
  return { multi: cr.rows.filter(r => r.members.length > 1).reduce((t, r) => t + r.orders, 0), total: cr.total };
}

const plural = (n, one, many) => count(n) + ' ' + (+n === 1 ? one : many);

function claimTiles(ov, when, P) {
  const pop = (title, value, rows, text) => () => metricPop({ title, value, win: when, rows: [...rows, ['From', 'Triple Whale, linear (all clicks)']], text });
  const one = (label, value, text, fmt, rows, why) => tile({ label, value, fmt, text, win: when, src: 'tw', onClick: pop(label, text != null ? text : fmt(value), rows, why), aria: label + ', ' + (text != null ? text : fmt(value)) + '. Open the details' });
  const per = ov.rows.map(r => [r.channel + ' touched', count(r.touched)]);
  return h('div', { class: 'cu7-tiles', style: '--n:4', role: 'group', 'aria-label': 'Orders and claims, ' + when },
    one('Orders with an ad click', ov.real, null, count, [], 'Each order once, however many ads it clicked.'),
    one('Orders the channels claim', ov.claimed, null, count, per, 'Each channel counts every order it touched, so an order that clicked Meta and Google counts twice.'),
    one('Extra claims', null, okN(ov.claimed) && okN(ov.real) ? count(Math.max(0, ov.claimed - ov.real)) : 'Not in yet', null, [['Claimed', count(ov.claimed)], ['Real', count(ov.real)], okN(ov.doublePct) ? ['Over the real count', '+' + pctText(ov.doublePct)] : null].filter(Boolean), 'Claims beyond the real order count: claimed minus real. One order clicked on three channels adds two.'),
    one('Store orders', ov.store, null, count, ov.store && !P.capped ? [['Had a paid ad click', pctText(ov.real / ov.store)]] : [], 'Every order in the range, with or without an ad click.' + (ov.storeSame ? ' The same count as Store > Sales.' : '')));
}

const LOGO_ID = { Meta: 'meta', Google: 'google', TikTok: 'tiktok', Pinterest: 'pinterest', Snapchat: 'snapchat' };
function comboCard(P, when) {
  const cr = comboRows(P);
  if (cr.channels.length < 2 || !cr.rows.length) return null;
  const { multi } = multiChannel(P);
  const c = card({ title: 'Multi-channel buyers', win: when,
    answer: multi ? `${plural(multi, 'order', 'orders')} (${pctText(multi / cr.total)}) came from buyers who clicked ads on two or more channels before they bought. Each of those channels counts the sale.` : 'Every buyer clicked ads on one channel only.' });
  /* the answer first: one split bar, more than one channel in ember */
  if (multi) c.append(stackBar({ label: 'Orders by how many channels the buyer clicked', fmt: count,
    parts: [{ label: 'More than one channel', value: multi, color: 'var(--ember)' }, { label: 'One channel', value: cr.total - multi, color: 'color-mix(in oklab, var(--ink) 22%, transparent)' }] }));
  const sets = cr.channels.map(ch => ({ id: ch, label: ch, color: COLOR[ch] || 'var(--muted)', logo: LOGO_ID[ch] ? sourceLogo(LOGO_ID[ch], 16) : null }));
  const name = r => (r.members.length === 1 ? r.members[0] + ' only' : r.members.join(' + '));
  const open = r => metricPop({ title: name(r), value: count(r.orders) + ' orders', win: when,
    rows: [['Share of orders with an ad click', pctText(r.share)], r.revenue != null ? ['Sales on them', money(r.revenue)] : null].filter(Boolean),
    text: r.members.length > 1 ? 'Orders whose buyers clicked ads on all of these channels, and no other, before they bought. Each channel claims all of them.' : 'Orders whose buyers clicked ads on this channel only.' });
  /* more than one channel first (the question), then one channel; biggest first inside each */
  const rows = [...cr.rows.filter(r => r.members.length > 1), ...cr.rows.filter(r => r.members.length === 1)];
  const chart = comboBars({ sets, label: 'Orders by the channels the buyer clicked', onPick: r => open(r),
    rows: rows.map(r => ({ ...r, name: name(r), hl: r.members.length > 1, value: r.orders, valueText: count(r.orders), sub: pctText(r.share), tip: { t: name(r), v: count(r.orders) + ' orders', s: pctText(r.share) + (r.revenue != null ? ', ' + money(r.revenue) + ' in sales' : '') } })) });
  c.append(withTable(chart, { caption: 'Orders by the channels the buyer clicked', cols: [{ key: 'name', label: 'Channels clicked' }, { key: 'orders', label: 'Orders', num: true, fmt: count }, { key: 'share', label: 'Share', num: true, fmt: pctText }, { key: 'revenue', label: 'Sales', num: true, fmt: money }],
    rows: rows.map(r => ({ ...r, name: name(r) })) }, { label: 'Channels as' }));
  return c;
}

/** The Venn's numbers: the top three channels by orders touched, and each order once by exactly which of those three
    it clicked (from paths.sets as read). An order that clicked any channel outside the three is counted apart, so
    "Meta only" is the channel table's Meta alone (2026-12-06 audit: 232 in the Venn, 228 in the table). Pure. */
export function vennRegions(paths) {
  const cr = comboRows(paths, 1000);
  const touched = {};
  cr.rows.forEach(r => r.members.forEach(c => { touched[c] = (touched[c] || 0) + r.orders; }));
  const top = Object.keys(touched).sort((a, b) => touched[b] - touched[a] || cr.channels.indexOf(a) - cr.channels.indexOf(b)).slice(0, 3);
  const map = new Map();
  let outside = 0;
  cr.rows.forEach(r => {
    const m = top.filter(c => r.members.includes(c));
    if (!m.length || r.members.some(c => !top.includes(c))) { outside += r.orders; return; }
    const k = m.join('+'), x = map.get(k) || { members: m, orders: 0, revenue: 0 };
    x.orders += r.orders; x.revenue = r.revenue != null && x.revenue != null ? x.revenue + r.revenue : null; map.set(k, x);
  });
  const regions = [...map.values()].sort((a, b) => b.orders - a.orders);
  return { channels: top, touched, regions, outside, total: cr.total, more: cr.channels.length > 3 };
}

function vennCard(P, when) {
  const vr = vennRegions(P);
  if (vr.channels.length < 2 || !vr.regions.length) return null;
  const drawn = vr.regions.reduce((t, r) => t + r.orders, 0);
  /* one multi-channel count on the page, over every order with an ad click (the claim card's real count) */
  const { multi, total } = multiChannel(P);
  const c = card({ title: 'Shared buyers', win: when,
    answer: multi ? `${count(multi)} of ${plural(total, 'order', 'orders')} with an ad click (${pctText(multi / total)}) came from buyers who clicked ads on more than one channel. Each of those channels counts the sale as its own.` : 'No buyer clicked ads on more than one channel.' });
  const name = members => (members.length === 1 ? members[0] + ' only' : members.length === 3 ? 'All three' : members.join(' + '));
  const sets = vr.channels.map(ch => ({ id: ch, label: ch, color: COLOR[ch] || 'var(--muted)', logo: LOGO_ID[ch] ? sourceLogo(LOGO_ID[ch], 16) : null }));
  const pic = venn({ sets, label: 'Orders by the ad channels the buyer clicked', fmt: count,
    regions: vr.regions.map(r => ({ members: r.members, value: r.orders, valueText: count(r.orders),
      tip: { t: name(r.members), v: count(r.orders) + ' orders', s: pctText(r.orders / drawn) + ' of the orders drawn' + (r.revenue != null ? ', ' + money(r.revenue) + ' in sales' : '') } })) });
  c.append(h('div', { class: 'cu7-venn' }, pic));
  const notes = [];
  if (vr.outside > 0) notes.push(plural(vr.outside, 'more order', 'more orders') + ' clicked an ad channel outside these three and ' + (+vr.outside === 1 ? 'is' : 'are') + ' not drawn; ' + (+vr.outside === 1 ? 'it is' : 'they are') + ' in the combinations below.');
  notes.push('Circle sizes and overlaps are drawn to the order counts, from Triple Whale linear (all clicks).');
  c.append(h('p', { class: 'cu7-note' }, notes.join(' ')));
  return c;
}

function pathsCard(P, ov, when, mctx) {
  /* only paths across more than one channel: a single channel's orders are already a row in the combinations above */
  const rank = pathRanking(P, mctx, 50);
  const rows = rank.rows.filter(r => r.chain.length > 1).slice(0, 8);
  if (!rows.length) return null;
  const top = rows[0];
  const c = card({ title: 'Click paths', win: when,
    answer: `When buyers clicked more than one channel, ${top.label} was the most common order (${count(top.orders)} orders). Clicks read left to right, then the order.` });
  c.append(rankBars({ label: 'Paths across more than one channel', onPick: r => metricPop({ title: r.label, value: count(r.orders) + ' orders', win: when,
    rows: [['Share of orders with an ad click', pctText(r.share)], r.revenue != null ? ['Sales on them', money(r.revenue)] : null].filter(Boolean),
    text: r.other ? 'Every path not in the list above.' : 'Ad clicks in the order they happened, then the order. Repeats in a row read once: Meta, Meta, Google reads Meta then Google.' }),
    rows: rows.map(r => ({ label: r.label, value: r.orders, valueText: count(r.orders), sub: pctText(r.share) + (r.revenue != null ? ' of orders, ' + money(r.revenue) + ' in sales' : ' of orders'),
      tip: { t: r.label, v: count(r.orders) + ' orders', s: pctText(r.share) }, other: r.other, orders: r.orders, share: r.share, revenue: r.revenue })) }));
  c.append(h('p', { class: 'cu7-note' }, 'Clicks on the same day are in no set order: Triple Whale gives the click day, not the time.'));
  return c;
}

function channelsCard(ov, when) {
  if (!ov.rows.length) return null;
  const c = card({ title: 'Orders by channel', win: when, answer: 'Orders each channel touched, and how many of those it had alone.' });
  c.append(h('div', { class: 'cu7-chan' }, table7({ density: 'compact', caption: 'Orders per channel', sortKey: 'touched', cols: [
    { key: 'channel', label: 'Channel' }, { key: 'touched', label: 'Touched', num: true, fmt: count, keep: true }, { key: 'solo', label: 'Alone', num: true, fmt: count, keep: true },
    { key: 'shared', label: 'With another', num: true, fmt: count, keep: true }], rows: ov.rows })));
  return c;
}

/** renderOverlapV7(page, ctx, P, ov, when): appends the v7 page to the box overlap.js built. */
export function renderOverlapV7(page, ctx, P, ov, when) {
  addCu7Css();
  const mctx = { brand: ctx.brand, win: ctx.win };
  const box = h('div', { class: 'l7 cu7' });
  box.append(cuAsk('overlap'));
  const grid = h('div', { class: 'cu7-grid' });
  const put = (node, w) => { if (node) { node.classList.add('cu7-w' + w); grid.append(node); } };
  const twice = okN(ov.claimed) && okN(ov.real) ? Math.max(0, ov.claimed - ov.real) : null;
  const claim = card({ title: 'Claimed vs real orders', win: when,
    how: { text: 'Claimed adds up the orders each ad channel says it brought: an order clicked on Meta and on Google counts once for each. Real counts each order with a paid ad click once. Extra claims is claimed minus real. Store orders is every order in the dates, with or without a click.', limits: 'Only clicks Triple Whale saw count, so an order after an ad view with no click is not here.' },
    answer: twice ? `The channels claim ${count(ov.claimed)} orders, but there were ${count(ov.real)}. That is ${count(twice)} extra claims (${pctText(twice / ov.real)} over the real count): the same orders counted again by a second channel.` : 'No order is claimed by more than one channel.' });
  claim.append(claimTiles(ov, when, P));
  put(claim, 12);
  /* Cole, Dec 1: "wants Venn diagrams". The top three channels as a Venn first; with four or more channels the
     combination bars follow, since a Venn cannot hold them */
  const vc = vennCard(P, when);
  put(vc, 12);
  if (!vc || vennRegions(P).more) put(comboCard(P, when), 12);
  const paths = pathsCard(P, ov, when, mctx), chans = channelsCard(ov, when);
  put(paths, chans ? 7 : 12); put(chans, paths ? 5 : 12);
  box.append(grid);
  page.append(box);
}
