/* sankey({...}): a flow chart in columns (Customers > Product paths, Dec 11 2026, rebuilt after Cole: "crushed, why not
   use the entire space"). Column 1: the product in a first order; column 2: what those people bought in their second
   order; column 3: what was new in their third. A band's thickness is people, and a band keeps the color of the first
   product it started from all the way across (Hiro's Product Paths), so one path reads from left to right.
   Built at the card's real width in pixels (the caller measures it): columns sit at the left edge, the middle and the
   right edge, so the whole card is chart. Words are HTML over the bands (a chip with the card color behind it), left
   of the last column and right of the others.
   People can sit in more than one band (one order can hold more than one product), so a node is as tall as the largest
   of its own count, the bands into it and the bands out of it: nothing ever overflows its node.
   sankeyLayout is pure (tests/sankey.mjs). A phone does not get this chart (paths.js draws a ranked list instead). */

import { h } from './v7-dom.js';
import { showTip, hideTip } from './v7.js';

const SLOT = 40;   // the least room a node takes, so two labels (name + one line) never touch
const GAP = 10;
const NW = 12;     // node width in pixels

/** sankeyLayout({ cols, links, height }) -> { cols, links, H, k }.
    cols: [[{ id, value }], ...] (ids unique across columns); links: [{ from, to, value, key }] from one column to the
    next. key orders the bands inside a node (the first product they started from), in the order of `keys`. */
export function sankeyLayout({ cols = [], links = [], keys = [], height = 360, slot = SLOT, gap = GAP } = {}) {
  const out = {}, inn = {}, colOf = {}, idx = {};
  cols.forEach((c, ci) => c.forEach((n, i) => { colOf[n.id] = ci; idx[n.id] = i; }));
  const ls = links.filter(l => l.value > 0 && colOf[l.from] != null && colOf[l.to] === colOf[l.from] + 1);
  ls.forEach(l => { out[l.from] = (out[l.from] || 0) + l.value; inn[l.to] = (inn[l.to] || 0) + l.value; });
  const sizes = cols.map(c => c.map(n => Math.max(n.value || 0, out[n.id] || 0, inn[n.id] || 0)));
  const sum = a => a.reduce((t, v) => t + v, 0);
  const total = Math.max(1, ...sizes.map(sum));
  /* one pixels-per-person scale for every column, so the same people read the same thickness everywhere */
  const k = height / total;
  const placed = cols.map((c, ci) => {
    let y = 0;
    return c.map((n, i) => { const hgt = Math.max(2, sizes[ci][i] * k); const node = { ...n, col: ci, size: sizes[ci][i], y, h: hgt, outOff: 0, inOff: 0 }; y += Math.max(hgt, slot) + gap; return node; });
  });
  const at = Object.fromEntries(placed.flat().map(n => [n.id, n]));
  const end = col => (col.length ? Math.max(...col.map(n => n.y + Math.max(n.h, slot))) : 0);
  const H = Math.ceil(Math.max(0, ...placed.map(end)));
  const ki = id => { const i = keys.indexOf(id); return i < 0 ? keys.length : i; };
  /* bands leave a node in the order of their targets (then their start) and arrive in the order of their sources (then
     their start): no crossing inside a node, and one start's bands sit side by side */
  const bands = ls.map(l => ({ ...l, c0: colOf[l.from], t: l.value * k }));
  bands.slice().sort((a, b) => a.c0 - b.c0 || idx[a.from] - idx[b.from] || idx[a.to] - idx[b.to] || ki(a.key) - ki(b.key))
    .forEach(l => { const s = at[l.from]; l.y0 = s.y + s.outOff; s.outOff += l.t; });
  bands.slice().sort((a, b) => a.c0 - b.c0 || idx[a.to] - idx[b.to] || idx[a.from] - idx[b.from] || ki(a.key) - ki(b.key))
    .forEach(l => { const d = at[l.to]; l.y1 = d.y + d.inOff; d.inOff += l.t; });
  return { cols: placed, links: bands, H, k };
}

/** A band from x0 to x1: top edge y0 -> y1, t thick, curved at the middle. */
export const ribbon = (x0, x1, y0, y1, t) => {
  const m = (x0 + x1) / 2, f = v => v.toFixed(1);
  return `M${f(x0)},${f(y0)} C${f(m)},${f(y0)} ${f(m)},${f(y1)} ${f(x1)},${f(y1)} L${f(x1)},${f(y1 + t)} C${f(m)},${f(y1 + t)} ${f(m)},${f(y0 + t)} ${f(x0)},${f(y0 + t)} Z`;
};

/** sankey({ cols, links, keys, color, pick, then, onPick, tip, nodeTip, label, width, height, titles })
    cols: [[{ id, label, sub, key?, quiet? }]]; links: [{ from, to, value, key }]; color(key) -> a CSS color;
    pick: the start key in focus (its bands full, the rest faded; null = all even); then: a node id pressed in column 2;
    onPick(node, col): a label was pressed (every column but the last); titles: one heading per column.
    tip(link) / nodeTip(node, col) -> { t, v, s }. */
export function sankey({ cols = [], links = [], keys = [], color = () => 'var(--data)', pick = null, then = null, onPick, tip, nodeTip, label = 'Flow', width = 900, height = 360, titles = [] } = {}) {
  const keep = cols.map((c, i) => i).filter(i => cols[i].length);
  cols = keep.map(i => cols[i]); titles = keep.map(i => titles[i]);
  const lay = sankeyLayout({ cols, links, keys, height });
  const W = Math.max(320, Math.round(width)), n = lay.cols.length;
  const xOf = ci => (n < 2 ? 0 : Math.round(ci * (W - NW) / (n - 1)));
  const span = n < 2 ? W : (W - NW) / (n - 1) - NW;
  const box = h('div', { class: 'l7-sk' + (pick != null ? ' picked' : ''), role: 'group', 'aria-label': label });
  const head = h('div', { class: 'l7-sk-hd', 'aria-hidden': 'true', style: `width:${W}px` }, ...lay.cols.map((c, ci) => {
    const last = ci === n - 1 && n > 1;
    return h('span', { class: last ? 'r' : '', style: last ? `right:0` : `left:${xOf(ci)}px` }, titles[ci] || '');
  }));
  const plot = h('div', { class: 'l7-sk-plot', style: `width:${W}px;height:${lay.H}px` });
  const lit = new Set(pick == null ? [] : lay.links.filter(l => l.key === pick).flatMap(l => [l.from, l.to]));
  const paths = lay.links.map((l, i) => `<path data-i="${i}" class="l7-sk-l${pick == null ? '' : l.key === pick ? ' on' : ' off'}" style="fill:${color(l.key)}" d="${ribbon(xOf(l.c0) + NW, xOf(l.c0 + 1), l.y0, l.y1, l.t)}"/>`).join('');
  const rects = lay.cols.flatMap((c, ci) => c.map(nd => `<rect class="l7-sk-n${nd.quiet ? ' quiet' : ''}${pick != null && !lit.has(nd.id) ? ' off' : ''}" x="${xOf(ci)}" y="${nd.y.toFixed(1)}" width="${NW}" height="${nd.h.toFixed(1)}" rx="2"${ci === 0 && nd.key != null ? ` style="fill:${color(nd.key)}"` : ''}/>`)).join('');
  const svgBox = h('div', { class: 'l7-sk-svg', 'aria-hidden': 'true' });
  svgBox.innerHTML = `<svg width="${W}" height="${lay.H}" viewBox="0 0 ${W} ${lay.H}">${paths}${rects}</svg>`;
  const maxW = Math.max(120, Math.min(280, span * 0.45));
  const lbl = (nd, ci) => {
    const last = ci === n - 1 && n > 1;
    const mid = nd.h < SLOT ? nd.y + SLOT / 2 : nd.y + nd.h / 2;
    const style = (last ? `right:${W - xOf(ci) + 4}px;` : `left:${xOf(ci) + NW + 4}px;`) + `top:${mid.toFixed(1)}px;max-width:${maxW}px`;
    const on = ci === 0 ? pick != null && nd.key === pick : then != null && nd.id === then;
    const act = onPick && !last && !nd.quiet ? onPick : null;
    const body = [h('b', null, ci === 0 && nd.key != null ? h('i', { class: 'l7-sk-dot', style: `background:${color(nd.key)}` }) : null, nd.label), nd.sub ? h('small', null, nd.sub) : null];
    const cls = 'l7-sk-t' + (last ? ' r' : '') + (on ? ' on' : '') + (pick != null && !lit.has(nd.id) ? ' off' : '');
    const aria = [titles[ci], nd.label].filter(Boolean).join(': ') + (nd.sub ? ', ' + nd.sub : '');
    const el = act ? h('button', { type: 'button', class: cls, style, 'aria-label': aria, 'aria-pressed': String(on), 'data-fk': 'sk:' + nd.id, onclick: () => { hideTip(); act(nd, ci); } }, ...body)
      : h('span', { class: cls, style, 'aria-label': aria, role: 'img', tabindex: nodeTip ? '0' : null }, ...body);
    if (nodeTip) {
      const show = () => { const r = el.getBoundingClientRect(); showTip(r.left + r.width / 2, r.top, nodeTip(nd, ci)); };
      el.addEventListener('pointerenter', show); el.addEventListener('focus', () => { if (el.matches(':focus-visible')) show(); });
      el.addEventListener('pointerleave', hideTip); el.addEventListener('blur', hideTip);
    }
    return el;
  };
  plot.append(svgBox, ...lay.cols.flatMap((c, ci) => c.map(nd => lbl(nd, ci))));
  if (tip) {
    svgBox.querySelectorAll('path[data-i]').forEach(p => {
      const l = lay.links[+p.dataset.i];
      p.addEventListener('pointermove', e => { box.classList.add('hov'); p.classList.add('hov'); showTip(e.clientX, e.clientY - 8, tip(l)); });
      p.addEventListener('pointerleave', () => { box.classList.remove('hov'); p.classList.remove('hov'); hideTip(); });
    });
  }
  box.append(head, plot);
  return box;
}
