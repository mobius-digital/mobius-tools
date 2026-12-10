/* Store > Offers and Bought together: the drawing parts the two pages share (v7 kit parts plus three small charts of
   their own, DESIGN.md 5, 5i, 5j and 5l). The blue note, change pills, the fold, the loading shapes and rank shading
   come from Creative's shared parts (pages/creative/all/view.js) and Customers' (pages/customers/life/view.js), so the
   habits read the same on every page.
     compareBars(rows)          two bars on one scale (after a click, all store sales), the value at the end, the gap
                                in points under them
     depthBars(rows, labels)    two 100% bars split by discount depth, Full price to 50% off or more, on a neutral to
                                ember ramp; each part says its share on hover and focus
     depthKey()                 the ramp's legend
     offersFrame(el, ctx, ...)  the page run: the read, grey shapes plus words, a blue note when data is missing
   Color: the depth ramp runs from neutral ink (full price) to ember (the deepest discount), the one place the page uses
   ember beside the best bar of a ranked list. Every part carries words, so nothing rests on color alone. */

import { h } from '../../../kit/v7-dom.js';
import { stateBox, showTip, hideTip, stateChip } from '../../../kit/v7.js';
import { addStyles } from '../../../kit.js';
import { headSource, headAsOf, SHELF } from '../../../heads.js';
import { cxStyles, note, pageFrame } from '../../creative/all/view.js';
import { lifeStyles, hoverable } from '../../customers/life/view.js';
import { stateOf, pct, DEPTHS } from './model.js';

/* full price is quiet ink; each step deeper mixes in more ember */
export const RAMP = ['color-mix(in oklab, var(--ink) 16%, var(--surface))', 'color-mix(in oklab, var(--ember) 22%, color-mix(in oklab, var(--ink) 14%, var(--surface)))',
  'color-mix(in oklab, var(--ember) 45%, var(--surface))', 'color-mix(in oklab, var(--ember) 72%, var(--surface))', 'var(--ember)'];
/* the text on each part: ink on the light steps, the ember fill's own ink on the deepest */
const ON = ['var(--ink)', 'var(--ink)', 'var(--ink)', 'var(--ink)', 'var(--on-ember, #fff)'];

/** Two (or more) bars on one scale. rows: [{ label, value, text, sub, tone }]; max: the scale's top (1 for shares). */
export function compareBars(rows, { label = 'Compared', max = 1 } = {}) {
  const top = Math.max(max, ...rows.map(r => +r.value || 0)) || 1;
  return h('ul', { class: 'of-cmp', 'aria-label': label }, rows.map((r, i) => {
    const li = h('li', { class: 'of-cmp-r', tabindex: '0', 'aria-label': r.label + ': ' + (r.text || pct(r.value)) + (r.sub ? ', ' + r.sub : '') },
      h('span', { class: 'of-cmp-l' }, r.label),
      h('span', { class: 'l7-well of-cmp-t' }, r.value == null ? null : h('i', { class: 'of-cmp-f' + (i === 0 ? ' a' : ' b'), style: `width:${Math.max(1, (+r.value / top) * 100).toFixed(2)}%` })),
      h('b', { class: 'of-cmp-v' }, r.value == null ? 'No data' : r.text || pct(r.value)));
    hoverable(li, { t: r.label, v: r.value == null ? 'No data' : r.text || pct(r.value), s: r.sub || null });
    return li;
  }));
}

/** Two 100% bars by discount depth. rows: depthRows; bars: [{ id: 'mkt' | 'all', label, total }]. */
export function depthBars(rows, bars) {
  return h('div', { class: 'of-depth', role: 'group', 'aria-label': 'Sales by discount depth' }, bars.map(b => {
    const shareKey = b.id === 'mkt' ? 'mktShare' : 'allShare', salesKey = b.id === 'mkt' ? 'mkt' : 'all';
    const have = rows.some(r => r[shareKey] != null);
    const bar = h('div', { class: 'of-dbar' });
    if (have) rows.forEach((r, i) => {
      const s = +r[shareKey] || 0;
      if (s <= 0) return;
      const seg = h('span', { class: 'of-dseg', tabindex: '0', role: 'img', style: `flex:${s} 1 0;background:${RAMP[i]};color:${ON[i]}`, 'data-fk': b.id + ':' + r.id,
        'aria-label': `${b.label}, ${r.label}: ${pct(s)} of sales` }, s >= 0.09 ? h('span', { 'aria-hidden': 'true' }, pct(s)) : null);
      hoverable(seg, () => ({ t: r.label + ', ' + b.label.toLowerCase(), v: pct(s) + ' of sales', s: b.salesText(r[salesKey]) }));
      bar.append(seg);
    });
    return h('div', { class: 'of-drow' }, h('span', { class: 'of-dl' }, b.label), h('div', { class: 'l7-well of-dwell' }, have ? bar : h('span', { class: 'of-dnone' }, 'No click records for these dates')));
  }));
}
export function depthKey() {
  return h('div', { class: 'of-key', 'aria-hidden': 'true' }, DEPTHS.map((b, i) => h('span', null, h('i', { style: `background:${RAMP[i]}` }), b.label)));
}

/** The pill for a gap in points between two shares (neither good nor bad, so no green or red). */
export const gapChip = words => (words ? stateChip(null, words) : h('span', { class: 'cx-q' }, 'No data'));

/** One run of an Offers or Bought together page: the read, grey shapes plus words after 300ms, a blue note when data is
    missing, else draw(A, d). -> the frame (stop it on cleanup). */
export function offersFrame(el, ctx, { words, failTitle, read, what, draw }) {
  cxStyles(); lifeStyles(); offersStyles();
  if (!ctx.brand) { el.replaceChildren(h('div', { class: 'l7 cx of' }, stateBox({ kind: 'empty', title: 'Pick a brand', text: 'Store pages read one brand at a time. Pick one at the top.' }))); return null; }
  const frame = pageFrame(el, { words, failTitle,
    read: () => read(),
    draw: d => {
      if (d.error && !d.answer) throw new Error(d.error);
      const src = [headSource({ id: 'triple_whale', name: 'Triple Whale orders', asOf: d.asOf, error: null, shelf: SHELF.live * 4 })];
      ctx.setHead({ asOf: headAsOf(src), sources: src });
      const S = stateOf(d.answer, what);
      if (S.state !== 'ok') return h('div', { class: 'l7 cx of' }, stateBox({ kind: 'empty', title: S.title, text: '' }), note(S.note));
      return draw(S.A, d);
    } });
  frame.run(false);
  return frame;
}

const CSS = `
.of { grid-template-columns: minmax(0, 1fr); }
.of > *, .of .l7-card > *, .of-body > * { min-width: 0; }
.of .l7-card > .of-body { padding: 0 12px 12px; display: grid; gap: 16px; }
.of-say { margin: 0; max-width: 72ch; font-size: 15px; line-height: 1.5; color: var(--ink-2); text-wrap: pretty; }
.of-two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px 32px; }
.of-two > section { display: grid; gap: 10px; align-content: start; min-width: 0; }
.of-h3 { margin: 0; font-size: var(--t2); font-weight: 650; color: var(--ink); }
.of-cmp { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.of-cmp-r { display: grid; grid-template-columns: minmax(120px, 34%) minmax(0, 1fr) 56px; align-items: center; gap: 12px; min-height: 44px; padding: 0 6px; border-radius: 10px; outline: none; }
.of-cmp-r:hover { background: color-mix(in oklab, var(--ink) 4%, transparent); }
.of-cmp-r:focus-visible { box-shadow: 0 0 0 2px var(--ember); }
.of-cmp-l { font-size: var(--t1); color: var(--ink-2); line-height: 1.3; }
.of-cmp-t { height: 20px; padding: 3px; border-radius: 8px; display: flex; }
.of-cmp-f { display: block; height: 100%; border-radius: 5px; }
.of-cmp-f.a { background: color-mix(in oklab, var(--ink) 70%, var(--surface)); }
.of-cmp-f.b { background: color-mix(in oklab, var(--ink) 32%, var(--surface)); }
.of-cmp-v { text-align: right; font-family: var(--display); font-size: 20px; font-weight: 750; letter-spacing: -.01em; color: var(--ink); font-variant-numeric: tabular-nums; }
.of-gap { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; font-size: var(--t1); color: var(--muted); }
.of-depth { display: grid; gap: 10px; }
.of-drow { display: grid; grid-template-columns: minmax(120px, 22%) minmax(0, 1fr); align-items: center; gap: 12px; }
.of-dl { font-size: var(--t1); color: var(--ink-2); line-height: 1.3; }
.of-dwell { padding: 4px; border-radius: 10px; }
.of-dbar { display: flex; gap: 2px; height: 44px; min-width: 0; }
.of-dbar:hover .of-dseg:not(:hover) { opacity: .6; }
.of-dseg { position: relative; display: flex; align-items: center; justify-content: center; min-width: 3px; border-radius: 6px; font-size: var(--t1); font-weight: 650; font-variant-numeric: tabular-nums; outline: none; transition: opacity var(--d-fast, .18s) var(--ease-out); }
.of-dseg:focus-visible { box-shadow: 0 0 0 2px var(--surface), 0 0 0 4px var(--ink); }
.of-dnone { display: flex; align-items: center; height: 44px; padding: 0 10px; font-size: var(--t1); color: var(--muted); }
.of-key { display: flex; flex-wrap: wrap; gap: 6px 16px; font-size: var(--t1); color: var(--muted); }
.of-key span { display: inline-flex; align-items: center; gap: 8px; }
.of-key i { display: inline-block; width: 18px; height: 12px; border-radius: 3px; border: 1px solid color-mix(in oklab, var(--ink) 10%, transparent); }
.of-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--gap); min-width: 0; }
.of-pair > * { min-width: 0; }
.of-code { display: grid; gap: 2px; min-width: 0; white-space: normal; }
.l7-tbl tbody th span.of-code { display: grid; white-space: normal; }
.of-code b { font-weight: 600; color: var(--ink); overflow-wrap: anywhere; }
.of-code small { font-size: var(--t1); color: var(--muted); font-weight: 400; }
.l7-tbl tbody th span.of-code small, .l7-tbl tbody th span.of-code b { display: block; }
.of-tools { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 0 12px 12px; }
.of-tools .l7-dd { width: auto; min-width: 220px; max-width: 100%; }
.of-by, .of-pick { justify-content: flex-start; }
.of-combo-n { display: block; white-space: normal; overflow-wrap: anywhere; }
/* names wrap on a phone instead of being cut: depth bands, codes, combinations */
.of .l7-tbl tbody th, .of .l7-tbl tbody th > span, .of .l7-tbl tbody th span.of-combo-n { white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; }
.of .l7-rank-l, .of .l7-rank-l > * { white-space: normal; overflow: visible; text-overflow: clip; }
.of-line { display: grid; gap: 8px; align-content: start; min-width: 0; }
.of .l7-rank-l b { white-space: normal; overflow-wrap: anywhere; }
.of-fact { margin: 0; font-size: var(--t1); color: var(--muted); }
.of-fact b { color: var(--ink); font-weight: 600; }
@media (max-width: 900px) {
  .of-two, .of-pair { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 767px) {
  .of-cmp-r { grid-template-columns: minmax(0, 1fr) 52px; grid-template-rows: auto auto; row-gap: 4px; padding: 6px; }
  .of-cmp-l { grid-column: 1 / -1; }
  .of-drow { grid-template-columns: minmax(0, 1fr); gap: 6px; }
  .of-tools .l7-dd { min-width: 0; width: 100%; }
}
@media (prefers-reduced-motion: reduce) { .of-dseg { transition: none; } }
`;
export const offersStyles = () => addStyles('of-css', CSS);
export { showTip, hideTip };
