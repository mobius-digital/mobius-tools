/* sankey({...}): a two-column flow chart (Customers > What they buy next, Dec 11 2026). Left: where people started
   (a first order's product); right: where they went next. A ribbon's thickness is people.
   One accent: the picked left node and its ribbons are ember, everything else is ink at a low mix (DESIGN: ember only
   marks what is picked). Words are HTML beside the nodes, so they never stretch with the SVG; the SVG is a ribbon
   layer only (viewBox stretched across the width, its height in real pixels).
   People can sit in more than one flow (one order can hold more than one product), so a node is as tall as the larger
   of its own count and the ribbons that touch it: nothing ever overflows its node.
   sankeyLayout is pure (tests/sankey.mjs). */

import { h } from './v7-dom.js';
import { showTip, hideTip } from './v7.js';

const SLOT = 46;   // the least room a node takes, so two labels (name + one line) never touch
const GAP = 8;

/** sankeyLayout({ left, right, links, height }) -> { nodes: { left, right }, links, H }. left / right: [{ id, value }];
    links: [{ from, to, value }]. Positions are pixels down the plot; x is the caller's. */
export function sankeyLayout({ left = [], right = [], links = [], height = 320, slot = SLOT, gap = GAP } = {}) {
  const out = {}, inn = {};
  links.forEach(l => { out[l.from] = (out[l.from] || 0) + l.value; inn[l.to] = (inn[l.to] || 0) + l.value; });
  const sizeL = left.map(n => Math.max(n.value || 0, out[n.id] || 0));
  const sizeR = right.map(n => Math.max(n.value || 0, inn[n.id] || 0));
  const sum = a => a.reduce((t, v) => t + v, 0);
  const total = Math.max(sum(sizeL), sum(sizeR), 1);
  /* one pixels-per-person scale for both columns, so the same people read the same thickness on each side */
  const k = height / total;
  const place = (list, sizes) => {
    let y = 0;
    return list.map((n, i) => { const hgt = Math.max(2, sizes[i] * k); const node = { ...n, size: sizes[i], y, h: hgt, outOff: 0, inOff: 0 }; y += Math.max(hgt, slot) + gap; return node; });
  };
  const L = place(left, sizeL), R = place(right, sizeR);
  const end = col => (col.length ? Math.max(...col.map(n => n.y + Math.max(n.h, slot))) : 0);
  const H = Math.ceil(Math.max(end(L), end(R)));
  const byId = (col, id) => col.find(n => n.id === id);
  const iL = Object.fromEntries(L.map((n, i) => [n.id, i])), iR = Object.fromEntries(R.map((n, i) => [n.id, i]));
  /* ribbons leave a node in the order of their targets and arrive in the order of their sources: no crossing inside a node */
  const ls = links.filter(l => byId(L, l.from) && byId(R, l.to) && l.value > 0)
    .slice().sort((a, b) => iL[a.from] - iL[b.from] || iR[a.to] - iR[b.to]);
  const placed = ls.map(l => ({ ...l, t: l.value * k }));
  placed.forEach(l => { const s = byId(L, l.from); l.y0 = s.y + s.outOff; s.outOff += l.t; });
  placed.slice().sort((a, b) => iR[a.to] - iR[b.to] || iL[a.from] - iL[b.from])
    .forEach(l => { const d = byId(R, l.to); l.y1 = d.y + d.inOff; d.inOff += l.t; });
  return { nodes: { left: L, right: R }, links: placed, H, k };
}

/** A ribbon from x0 to x1: top edge y0 -> y1, t thick, curved at the middle. */
export const ribbon = (x0, x1, y0, y1, t) => {
  const m = (x0 + x1) / 2, f = v => v.toFixed(1);
  return `M${f(x0)},${f(y0)} C${f(m)},${f(y0)} ${f(m)},${f(y1)} ${f(x1)},${f(y1)} L${f(x1)},${f(y1 + t)} C${f(m)},${f(y1 + t)} ${f(m)},${f(y0 + t)} ${f(x0)},${f(y0 + t)} Z`;
};

/** sankey({ left, right, links, pick, onPick, onPickRight, tip, label, height, quiet })
    left / right: [{ id, label, value, sub, short (the sub on a phone) }]; links: [{ from, to, value }]; pick: the left id in ember;
    then: the picked right id (its label pressed); quiet: right ids drawn neutral and never pickable (Other products). tip(link) -> { t, v, s }; nodeTip(node, side) -> { t, v, s }. */
export function sankey({ left = [], right = [], links = [], pick = null, then = null, onPick, onPickRight, tip, nodeTip, label = 'Flow', height = 320, quiet = [], narrow = false } = {}) {
  const lay = sankeyLayout({ left, right, links, height, slot: narrow ? 46 : SLOT });
  const W = 1000, XL = narrow ? 400 : 300, XR = narrow ? 600 : 700, NW = narrow ? 14 : 10;
  const box = h('div', { class: 'l7-sk' + (narrow ? ' narrow' : ''), role: 'group', 'aria-label': label, style: `height:${lay.H}px` });
  const reach = new Set(lay.links.filter(l => l.from === pick).map(l => l.to));
  const paths = lay.links.map((l, i) => `<path data-i="${i}" class="l7-sk-l${l.from === pick ? ' on' : ''}" d="${ribbon(XL + NW, XR, l.y0, l.y1, l.t)}"/>`).join('');
  const rects = [...lay.nodes.left.map(n => `<rect class="l7-sk-n${n.id === pick ? ' on' : ''}" x="${XL}" y="${n.y.toFixed(1)}" width="${NW}" height="${n.h.toFixed(1)}"/>`),
    ...lay.nodes.right.map(n => `<rect class="l7-sk-n${reach.has(n.id) ? ' on' : ''}${quiet.includes(n.id) ? ' quiet' : ''}" x="${XR}" y="${n.y.toFixed(1)}" width="${NW}" height="${n.h.toFixed(1)}"/>`)].join('');
  const svgBox = h('div', { class: 'l7-sk-svg', 'aria-hidden': 'true' });
  svgBox.innerHTML = `<svg viewBox="0 0 ${W} ${lay.H}" preserveAspectRatio="none">${paths}${rects}</svg>`;
  const lbl = (n, side) => {
    /* a node thinner than its label: centre the label in the node's slot, so the first label never pokes above the chart */
    const mid = n.h < (narrow ? 46 : SLOT) ? n.y + (narrow ? 46 : SLOT) / 2 : n.y + n.h / 2;
    const style = side === 'l' ? `right:${100 - XL / 10}%;top:${mid}px` : `left:${(XR + NW) / 10}%;top:${mid}px`;
    const on = side === 'l' ? n.id === pick : n.id === then && reach.has(n.id);
    const act = side === 'l' ? onPick : onPickRight && reach.has(n.id) && !quiet.includes(n.id) ? onPickRight : null;
    const sub = narrow && n.short ? n.short : n.sub;
    const body = [h('b', null, n.label), sub ? h('small', null, sub) : null];
    const el = act ? h('button', { type: 'button', class: 'l7-sk-t ' + side + (on ? ' on' : ''), style, 'aria-pressed': String(on), 'data-fk': 'sk:' + side + ':' + n.id, onclick: () => { hideTip(); act(n); } }, ...body)
      : h('span', { class: 'l7-sk-t ' + side + (on ? ' on' : ''), style, tabindex: nodeTip ? '0' : null }, ...body);
    if (nodeTip) {
      const show = () => { const r = el.getBoundingClientRect(); showTip(r.left + r.width / 2, r.top, nodeTip(n, side)); };
      el.addEventListener('pointerenter', show); el.addEventListener('focus', () => { if (el.matches(':focus-visible')) show(); });
      el.addEventListener('pointerleave', hideTip); el.addEventListener('blur', hideTip);
    }
    return el;
  };
  box.append(svgBox, ...lay.nodes.left.map(n => lbl(n, 'l')), ...lay.nodes.right.map(n => lbl(n, 'r')));
  if (tip) {
    svgBox.querySelectorAll('path[data-i]').forEach(p => {
      const l = lay.links[+p.dataset.i];
      p.addEventListener('pointermove', e => { box.classList.add('hov'); p.classList.add('hov'); showTip(e.clientX, e.clientY - 8, tip(l)); });
      p.addEventListener('pointerleave', () => { box.classList.remove('hov'); p.classList.remove('hov'); hideTip(); });
    });
  }
  return box;
}
