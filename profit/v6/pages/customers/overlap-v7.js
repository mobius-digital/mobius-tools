/* Customers > Channel overlap, v7 look (Cole's Dec 1 walkthrough: "Wants Venn diagrams"; the heat grid, the order
   source column and the "How to read this" fold were unclear). Drawn by pages/customers/overlap.js when
   html[data-look="v7"] is on; the old look is untouched.

   Top to bottom:
     sentence   one line on what stands out, built only from the numbers below (overlapSentence)
     venn       the channel Venn from Customer value (v7.js vennPicker, reused as is: gradients, logos, callouts,
                the shared hover box)
     paths      the most common paths as ranked rows: the channel chips in click order with arrows to the order,
                orders and their share of every order with an ad click, and the sales on them (pathRanking)
   Same read and numbers as the old look: /api/hub/paths, Triple Whale linear (all clicks). Nothing is worked out here
   beyond shares. */

import { h, svgNode, addStyles } from '../../kit.js';
import { numText } from '../../kit/number.js';
import { sourceLogo } from '../../icons.js';
import * as M from '../../metrics.js';
import { vennPicker, cv7Styles } from './v7.js';

const pctText = v => (v > 0 && v < 0.005 ? 'under 1%' : Math.round(v * 100) + '%');
const chainText = chain => (chain.length === 1 ? chain[0].label + ' alone' : chain.map(c => c.label).join(' then '));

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

/** One plain sentence on what stands out: the most common path and its share, and how many orders clicked ads on
    more than one channel (orders with an ad click minus the orders each channel had alone). null when there is no path. */
export function overlapSentence(ov, rank) {
  const topRow = rank && rank.rows && rank.rows[0];
  if (!topRow || !ov || !ov.real) return null;
  const solo = (ov.rows || []).reduce((t, r) => t + (r.solo || 0), 0);
  const multi = Math.max(0, ov.real - solo);
  const lead = `${topRow.label} is the most common path to an order, ${pctText(topRow.share)} of ${numText(ov.real, 'count')} orders with an ad click`;
  return multi > 0 ? `${lead}; ${pctText(multi / ov.real)} clicked ads on more than one channel.` : `${lead}; no order clicked ads on more than one channel.`;
}

const logo = id => { const n = id ? svgNode(sourceLogo(id, 14)) : null; if (n) n.setAttribute('aria-hidden', 'true'); return n; };
const arrow = () => h('span', { class: 'ov-ar', 'aria-hidden': 'true' }, '→');

function pathRows(rank, cur) {
  const max = Math.max(...rank.rows.map(r => r.share), rank.other ? rank.other.share : 0) || 1;
  const bar = (share, cls) => h('span', { class: 'cv-ag-t ov-bar' }, h('i', { class: cls || null, style: { width: Math.max(2, (share / max) * 100) + '%' } }));
  const row = (i, chainEl, label, r, cls) => h('li', { class: 'ov-pr' + (cls ? ' ' + cls : ''), 'aria-label': `${label}: ${numText(r.orders, 'count')} orders, ${pctText(r.share)}` + (r.revenue != null ? `, ${numText(r.revenue, 'money', { cur })} in sales` : '') },
    h('span', { class: 'ov-rk num', 'aria-hidden': 'true' }, i),
    chainEl,
    bar(r.share, cls === 'other' ? 'muted' : null),
    h('b', { class: 'num ov-n' }, numText(r.orders, 'count')),
    h('span', { class: 'num ov-sh' }, pctText(r.share)),
    h('span', { class: 'num ov-rv' }, r.revenue != null ? numText(r.revenue, 'money', { cur }) : ''));
  const chainOf = r => h('span', { class: 'ov-ch', 'aria-hidden': 'true' },
    ...r.chain.flatMap((c, k) => [k ? arrow() : null, h('span', { class: 'ov-chip' }, logo(c.id), h('span', null, c.label))]).filter(Boolean),
    arrow(), h('span', { class: 'ov-chip ov-end' }, 'Order'));
  return h('div', { class: 'ov-paths' },
    h('div', { class: 'ov-ph', 'aria-hidden': 'true' }, h('span'), h('span', null, 'Path'), h('span'), h('span', { class: 'ov-n' }, 'Orders'), h('span', { class: 'ov-sh' }, 'Share'), h('span', { class: 'ov-rv' }, 'Sales')),
    h('ol', { class: 'ov-pl' },
      ...rank.rows.map((r, i) => row(i + 1, chainOf(r), r.label, r, i === 0 ? 'ov-top' : null)),
      rank.other ? row('', h('span', { class: 'ov-ch ov-oth' }, rank.other.label), rank.other.label, { ...rank.other, revenue: null }, 'other') : null),
    h('p', { class: 'cv-say muted' }, 'Ad clicks in the order they happened; repeat clicks on one channel in a row count once. Shares are of every order with an ad click and add to 100%. Clicks on the same day are in no set order.'));
}

/** renderOverlapV7(page, ctx, P, ov, when): appends the v7 blocks to the page box overlap.js built. */
export function renderOverlapV7(page, ctx, P, ov, when) {
  cv7Styles();
  addStyles('ov7-styles', CSS);
  const cur = (ctx.brand && ctx.brand.currency) || 'USD';
  const mctx = { brand: ctx.brand, win: ctx.win };
  const rank = pathRanking(P, mctx);
  const box = h('div', { class: 'cv ov7' });
  const say = overlapSentence(ov, rank);
  if (say) box.append(h('p', { class: 'cv-story' }, say));
  const sec = (title, ...kids) => h('section', { class: 'cv-sec' }, h('header', { class: 'cv-h' }, h('h2', null, title), h('span', { class: 'cv-when' }, when + ', orders with an ad click')), ...kids);
  const venn = vennPicker(P, cur);
  if (venn) box.append(sec('Which ad channels reached the same buyers', venn));
  if (rank.rows.length) box.append(sec('Most common paths to an order', pathRows(rank, cur)));
  page.append(box);
}

const CSS = `
.ov7 .cv-story { margin-top: 0; }
.ov-paths { display: grid; gap: 6px; min-width: 0; }
.ov-ph, .ov-pr { display: grid; grid-template-columns: 22px minmax(0, 1fr) minmax(80px, 180px) 64px 48px 84px; align-items: center; gap: 14px; }
.ov-ph { padding: 0 0 6px; font-size: 11.5px; font-weight: 600; letter-spacing: .02em; color: var(--muted); box-shadow: inset 0 -1px 0 var(--line); }
.ov-pl { list-style: none; margin: 0; padding: 0; display: grid; }
.ov-pr { padding: 9px 0; font-size: 13px; color: var(--ink-2); box-shadow: inset 0 -1px 0 var(--line); }
.ov-pr:last-child { box-shadow: none; }
.ov-rk { font-size: 12px; color: var(--muted); text-align: right; }
.ov-ch { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; min-width: 0; }
.ov-chip { display: inline-flex; align-items: center; gap: 5px; height: 26px; padding: 0 10px 0 8px; border-radius: 999px; background: var(--surface-2); box-shadow: inset 0 0 0 1px var(--line); font-size: 12.5px; font-weight: 550; color: var(--ink); white-space: nowrap; }
.ov-chip svg { width: 14px; height: 14px; flex: none; }
.ov-chip.ov-end { padding: 0 10px; background: transparent; color: var(--muted); font-weight: 500; }
.ov-ar { color: var(--muted); font-size: 13px; }
.ov-oth { color: var(--muted); }
.ov-n, .ov-sh, .ov-rv { text-align: right; }
.ov-pr .ov-n { color: var(--ink); font-weight: 650; }
.ov-sh { color: var(--ink-2); }
.ov-rv { color: var(--muted); }
.ov-pr.ov-top .cv-ag-t i { background: var(--data); }
.ov-pr .cv-ag-t i.muted { background: var(--surface-3); box-shadow: inset 0 0 0 1px var(--line); }
@media (max-width: 760px) {
  .ov-ph { display: none; }
  .ov-pr { grid-template-columns: 18px minmax(0, 1fr) auto auto; row-gap: 8px; column-gap: 12px; padding: 12px 0; }
  .ov-rk { grid-column: 1; grid-row: 1; }
  .ov-ch { grid-column: 2 / -1; grid-row: 1; }
  .ov-bar { grid-column: 2 / -1; grid-row: 2; }
  .ov-pr .ov-n { grid-column: 2; grid-row: 3; text-align: left; }
  .ov-pr .ov-n::after { content: ' orders'; font-weight: 400; color: var(--muted); }
  .ov-sh { grid-column: 3; grid-row: 3; }
  .ov-rv { grid-column: 4; grid-row: 3; }
}
`;
