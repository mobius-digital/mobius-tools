/* The ONE bar (section rule 2). Every bar chart, ranked list, in-cell bar, split, stack and bullet fill draws its
   marks through this file, so they share one flat fill, one radius, one gap and one meaning of the track.
     Flat fill: no gradient, glow or shadow.
     One radius (BAR.radius, --bar-r) and one gap (BAR.gap, --bar-gap).
     The track is always 100%: a share of a total, or the largest row (say it once in the subtitle: SCALE_NOTE).
   Kinds (rule 3), one class each, colors from tokens.css:
     data   the number itself, the same orange as the headline numbers (--data)
     part   the second part of a stack or a subtraction: returning, campaigns, left, costs, no sale (--data-2)
     cmp    the compare or previous period, and the video median benchmark, nothing else (--data-cmp)
     wait   hatched: waiting or not enough data yet, nothing else
     miss   outline: missed (under goal), double counted or hidden
     loss   a loss: the same orange as data, drawn below $0, printed with a minus
   Platforms are never told apart by bar color: a row carries its logo or its name.

     BAR, BAR_KINDS, SCALE_NOTE
     barKind(kind)                           -> a known kind ('data' for anything else)
     barShare(value, max)                    -> 0..1, the part of the track a value fills
     barScale(rows, { scale })               -> { max, note }  'largest' (default) | 'total' | a number
     barRect(x, y, w, h, { kind, cls, attrs, round })   -> SVG <rect> markup (string; node tests read it)
     barNode(x, y, w, h, opts)               -> the same rect as a DOM node
     hbar({ value, max, kind, height, label, format, tick, tickLabel })   -> <span class="bk-h"> track + fill
     stackBar({ parts: [{ label, value, kind, id }], total, format, label, height, legend })   -> 100% stack
     barList({ rows: [{ id, label, logo, value, kind, note, prev }], format, scale, label, share, cur }) -> { el, note }
                                             (a money list with $1,000 or more prints whole dollars, rule 5)
     cellBar({ value, max, format, tone, kind, cur })   -> the number with a thin bar under it (a table cell)
     barSwatch(kind)                          -> the legend swatch for a kind
     ensureBarDefs()                          -> puts the one hatch pattern in the page (called on load) */

import { h, svgNode, tooltip } from '../kit.js';
import { numText, columnText, wholeColumn } from './number.js';
import { sourceLogo } from '../icons.js';

export const BAR = Object.freeze({ radius: 3, gap: 2, cell: 4, row: 8, thick: 12 });
export const BAR_KINDS = Object.freeze(['data', 'part', 'cmp', 'wait', 'miss', 'loss']);
/** What a page says once in a subtitle when the track is the largest row (a share of a total says nothing). */
export const SCALE_NOTE = Object.freeze({ largest: 'Bars to the largest row', total: null });
export const HATCH_ID = 'lx-bar-hatch';

const r1 = n => Math.round(n * 10) / 10;
const ok = v => v != null && v !== '' && isFinite(+v);

export const barKind = k => (BAR_KINDS.includes(k) ? k : 'data');
/** The part of the track a value fills, 0 to 1. A loss fills by its size. */
export function barShare(value, max) {
  const v = Math.abs(+value || 0), m = Math.abs(+max || 0);
  return m > 0 ? Math.max(0, Math.min(1, v / m)) : 0;
}
/** The track's top for a set of rows: 'largest' (the biggest row is 100%, said once), 'total' (a share of the sum),
    or a fixed number (a budget, 100% of a rate). -> { max, note } */
export function barScale(rows, { scale = 'largest', value = r => r.value } = {}) {
  const vals = (rows || []).map(value).filter(ok).map(v => Math.abs(+v));
  if (typeof scale === 'number' && scale > 0) return { max: scale, note: null };
  if (scale === 'total') return { max: vals.reduce((a, b) => a + b, 0) || 1, note: SCALE_NOTE.total };
  return { max: Math.max(1e-9, ...vals), note: SCALE_NOTE.largest };
}

/** One SVG bar. round: 'top' (a column on a baseline), 'all' (a horizontal bar). The radius never passes half
    the bar's short side. Every bar in the app is this rect. */
export function barRect(x, y, w, hgt, { kind = 'data', cls = '', attrs = '', round = 'all' } = {}) {
  const k = barKind(kind);
  const W = Math.max(0, +w || 0), H = Math.max(0, +hgt || 0);
  const r = r1(Math.min(BAR.radius, W / 2, H / 2));
  if (round === 'top' && H > r && r > 0) {
    /* a column: round top corners, square foot on the baseline */
    const X = r1(x), Y = r1(y), X2 = r1(x + W), Y2 = r1(y + H);
    return `<path class="bk bk-${k}${cls ? ' ' + cls : ''}" d="M${X} ${Y2}V${r1(Y + r)}Q${X} ${Y} ${r1(X + r)} ${Y}H${r1(X2 - r)}Q${X2} ${Y} ${X2} ${r1(Y + r)}V${Y2}Z"${attrs ? ' ' + attrs : ''}/>`;
  }
  return `<rect class="bk bk-${k}${cls ? ' ' + cls : ''}" x="${r1(x)}" y="${r1(y)}" width="${r1(W)}" height="${r1(H)}" rx="${r}"${attrs ? ' ' + attrs : ''}/>`;
}
/** The same bar as a node (inside an svg built with kit.js s()). */
export function barNode(x, y, w, hgt, opts = {}) {
  return svgNode(`<svg xmlns="http://www.w3.org/2000/svg">${barRect(x, y, w, hgt, opts)}</svg>`).firstChild;
}

/** The one hatch pattern for waiting / not enough data. SVG fills reference it by id with --data-2 as the fallback;
    HTML bars use the CSS hatch in kit.css. */
export function ensureBarDefs() {
  if (typeof document === 'undefined' || !document.body || document.getElementById(HATCH_ID)) return;
  const defs = svgNode(`<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" aria-hidden="true" focusable="false" style="position:absolute;width:0;height:0;overflow:hidden"><defs><pattern id="${HATCH_ID}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" class="bk-hatch-bg"/><rect width="2.4" height="6" class="bk-hatch-ln"/></pattern></defs></svg>`);
  document.body.append(defs);
}
if (typeof document !== 'undefined') { if (document.body) ensureBarDefs(); else document.addEventListener('DOMContentLoaded', ensureBarDefs, { once: true }); }

/** The legend swatch for a kind (always next to words). */
export const barSwatch = kind => h('i', { class: 'lg-sw sq bk-sw bk-' + barKind(kind), 'aria-hidden': 'true' });

/** hbar({ value, max, kind, height, label, format, tick, tickLabel }): one horizontal bar. The track is the whole
    width (100% of max); the fill is value / max. tick: a second value drawn as a thin mark (a goal, a plan pace). */
export function hbar(o = {}) {
  const share = barShare(o.value, o.max);
  const k = barKind(o.kind || (+o.value < 0 ? 'loss' : 'data'));
  const el = h('span', { class: 'bk-h', style: { '--bk-h': (o.height || BAR.row) + 'px' }, 'aria-hidden': o.label ? null : 'true', role: o.label ? 'img' : null,
    'aria-label': o.label ? `${o.label} ${numText(o.value, o.format || 'count')}` : null },
  h('b', { class: 'bk bk-' + k, style: { width: (share * 100).toFixed(2) + '%' } }),
  ok(o.tick) ? h('i', { class: 'bk-tick', style: { left: (barShare(o.tick, o.max) * 100).toFixed(2) + '%' }, title: o.tickLabel || null }) : null);
  return el;
}

/** stackBar({ parts, total, format, label, height, legend }): one 100% bar split into parts. The first part is the
    data orange, the second the light orange, further parts alternate; a part with kind 'wait' is hatched, 'miss' is
    an outline. The legend names every part (logo or name), never a color. One tab stop; Left and Right read the
    parts. total: the 100% (defaults to the sum, so the parts fill the track). */
export function stackBar(o = {}) {
  const parts = (o.parts || []).filter(p => p && ok(p.value) && +p.value > 0);
  const total = ok(o.total) && +o.total > 0 ? +o.total : parts.reduce((a, p) => a + +p.value, 0) || 1;
  const f = o.format || 'money';
  const kindOf = (p, i) => barKind(p.kind || (i % 2 === 0 ? 'data' : 'part'));
  const share = p => Math.round((+p.value / total) * 100) + '%';
  const segs = parts.map((p, i) => {
    const seg = h('b', { class: 'bk bk-' + kindOf(p, i), tabindex: '-1', style: { width: ((+p.value / total) * 100).toFixed(3) + '%' }, 'aria-label': `${p.label} ${numText(p.value, f)}, ${share(p)}` });
    tooltip(seg, () => [h('b', null, p.label), h('span', null, numText(p.value, f) + ' · ' + share(p))], { delay: 0 });
    return seg;
  });
  const bar = h('div', { class: 'bk-stack', role: 'group', tabindex: parts.length ? '0' : null, style: { '--bk-h': (o.height || BAR.row) + 'px' },
    'aria-label': (o.label || 'Split') + ': ' + parts.map(p => `${p.label} ${share(p)}`).join(', ') + (parts.length ? '. Use the arrow keys to read each part.' : '') }, segs);
  let at = -1;
  bar.addEventListener('keydown', e => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    at = e.key === 'Home' ? 0 : e.key === 'End' ? segs.length - 1 : Math.max(0, Math.min(segs.length - 1, at + (e.key === 'ArrowRight' ? 1 : -1)));
    segs[at] && segs[at].focus();
  });
  segs.forEach((sg, i) => sg.addEventListener('focus', () => { at = i; }));
  if (o.legend === false) return h('div', { class: 'bk-stackbox' }, bar);
  const legend = h('div', { class: 'ch-legend bk-legend' }, parts.map((p, i) => h('span', { class: 'lg-i' }, barSwatch(kindOf(p, i)),
    p.id && p.logo !== false ? svgNode(sourceLogo(p.id, 14)) : null, h('span', null, p.label),
    o.values === false ? null : h('b', { class: 'num' }, numText(p.value, f) + ' · ' + share(p)))));
  return h('div', { class: 'bk-stackbox' }, bar, legend);
}

/** barList({ rows, format, scale, label, share, max }): the ranked list. One row = name (logo or picture first),
    the bar, the number. scale 'largest' (default; the list's note says so once), 'total' (each row a share of the
    sum) or a number. prev on a row: the compare value as a gray bar under the row's own. -> { el, note } */
export function barList(o = {}) {
  const rows = o.rows || [], f = o.format || 'count';
  const sc = o.max ? { max: +o.max, note: null } : barScale(rows.flatMap(r => [r, ok(r.prev) ? { value: r.prev } : null]).filter(Boolean), { scale: o.scale || 'largest' });
  const total = rows.reduce((a, r) => a + (ok(r.value) ? Math.abs(+r.value) : 0), 0);
  /* rule 5: a money list holding $1,000 or more prints whole dollars on every row, the tooltip included */
  const whole = wholeColumn(rows.flatMap(r => [r.value, r.prev]), f);
  const txt = v => columnText(v, f, { whole, cur: o.cur });
  const el = h('ol', { class: 'bk-list', 'aria-label': o.label || 'Ranked list' }, rows.map(r => {
    const neg = ok(r.value) && +r.value < 0;
    const name = h('span', { class: 'bk-n' }, r.thumb ? h('img', { src: r.thumb, alt: '', width: 28, height: 28, loading: 'lazy', class: 'bk-th' }) : null,
      r.logo ? svgNode(sourceLogo(r.logo, 16)) : null, h('span', { class: 'bk-nm' }, r.label), r.note ? h('small', null, r.note) : null);
    const bars = h('span', { class: 'bk-bars' }, hbar({ value: r.value, max: sc.max, kind: r.kind || (neg ? 'loss' : 'data') }), ok(r.prev) ? hbar({ value: r.prev, max: sc.max, kind: 'cmp', height: BAR.cell }) : null);
    const val = h('span', { class: 'bk-v num' }, (neg ? '−' : '') + txt(Math.abs(+r.value)), o.share && total ? h('small', null, ' ' + Math.round(Math.abs(+r.value) / total * 100) + '%') : null);
    const li = h('li', { tabindex: '0' }, name, bars, val);
    tooltip(li, () => [h('b', null, r.label), h('span', null, (neg ? '−' : '') + txt(Math.abs(+r.value))), o.share && total ? h('span', null, Math.round(Math.abs(+r.value) / total * 100) + '% of all') : null,
      ok(r.prev) ? h('span', null, (o.prevLabel || 'Previous period') + ' ' + txt(r.prev)) : null].filter(Boolean), { delay: 0 });
    return li;
  }));
  return { el, note: sc.note };
}

/** cellBar({ value, max, format, tone, kind, cur, whole }): the number with a thin bar under it, for a table cell.
    The number is always printed; the bar is decoration. tone 'under' (missed goal) draws the bar as an outline.
    whole: the column holds $1,000 or more (kit/number.js wholeColumn), so the cell prints whole dollars (rule 5). */
export function cellBar(o = {}) {
  const kind = o.kind || (o.tone === 'under' ? 'miss' : 'data');
  return h('span', { class: 'cbar' + (o.tone ? ' ' + o.tone : '') }, h('span', { class: 'num' }, columnText(o.value, o.format || 'money', { cur: o.cur, whole: !!o.whole })),
    hbar({ value: o.value, max: o.max, kind, height: BAR.cell }));
}

/** barsMarkup: the column markup every vertical bar chart uses (barsChart, the hourly bars, the gallery parts).
    cols: [{ x, w, value, cmp }] already placed; Y maps a value to y; base is the baseline. The compare column is
    the gray bar BEHIND the data bar (full slot), the data bar sits in front, narrower. -> svg markup */
export function columnMarkup({ x, w, y, base, cmpY = null, kind = 'data', cls = '', attrs = '', cmpCls = '' }) {
  let s = '';
  if (cmpY != null && base - cmpY > 0) s += barRect(x, cmpY, w, base - cmpY, { kind: 'cmp', cls: cmpCls, round: 'top' });
  if (y != null && base - y > 0) {
    const dw = cmpY != null ? w * 0.62 : w;
    s += barRect(x + (w - dw) / 2, y, dw, base - y, { kind, cls, attrs, round: 'top' });
  }
  return s;
}
