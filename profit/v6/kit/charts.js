/* Charts: hand-rolled SVG. The lead series is always the one orange (--data line, the ember gradient bar of
   kit/bar.js); every line is a monotone cubic (kit/curve.js) with no fill (Cole 11-29, design note 5); the compare
   series is muted and dashed: a dashed line on a line chart, ONE dashed step line over the bars on a bar chart (note
   3, never a gray bar); a second real series is slate. Every chart has scales with
   tabular numbers, a hover and keyboard readout, and a text summary for screen readers.
   Charts draw at the real width of their box and redraw on resize. First draw fades in once (400ms). */

import { swap, h, s, tip, nextId, tooltip } from '../kit.js';
import { fmtValue, NONE } from '../fmt.js';
import { reduced } from '../motion.js';
import { barNode, stackBar, stepMarkup } from './bar.js';
import { monotonePath } from './curve.js';
import { isV7 } from '../look.js';
import { chartHover, deltaPct } from './hovertip.js';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function hourLabel(hr) { const n = +hr; return n === 0 ? '12am' : n < 12 ? n + 'am' : n === 12 ? '12pm' : (n - 12) + 'pm'; }
/** The x label of a point: its own label, the hour, or the date as 'Nov 21'. */
export function pointLabel(p, { long = false } = {}) {
  if (!p) return '';
  if (p.label) return p.label;
  if (p.hour != null) return hourLabel(p.hour);
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(p.date || '');
  if (!m) return String(p.date ?? '');
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return (long ? DOW[d.getDay()] + ', ' : '') + MON[d.getMonth()] + ' ' + d.getDate();
}
const vals = series => (series || []).map(p => typeof p === 'number' ? p : p && p.value);
const ok = v => v != null && isFinite(v);
const fmtOf = (format, compact) => v => ok(v) ? fmtValue(v, format || 'count', { compact }) : NONE;

/* A "nice" axis: 0 to a round max, 3 or 4 ticks. */
function niceScale(max, min = 0, ticks = 4) {
  if (!(max > min)) max = min + 1;
  const span = max - min, raw = span / ticks;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(st => st >= raw) || 10 * mag;
  const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
  const out = []; for (let v = lo; v <= hi + step / 2; v += step) out.push(+v.toFixed(10));
  return { lo, hi, ticks: out };
}

/* Unique gradient defs per chart (ids must not collide). */
function defs(svg) {
  const id = nextId('g');
  svg.append(s('defs', null,
    s('linearGradient', { id: id + 'l', x1: '0', x2: '1', y1: '0', y2: '0' }, s('stop', { offset: '0', 'stop-color': '#FFA62B' }), s('stop', { offset: '1', 'stop-color': '#FF5226' })),
    s('linearGradient', { id: id + 'a', x1: '0', x2: '0', y1: '0', y2: '1' }, s('stop', { offset: '0', 'stop-color': '#FF7A1A', 'stop-opacity': '.30' }), s('stop', { offset: '1', 'stop-color': '#FF7A1A', 'stop-opacity': '0' })),
    s('linearGradient', { id: id + 'b', x1: '0', x2: '0', y1: '0', y2: '1' }, s('stop', { offset: '0', 'stop-color': '#FF7A1A' }), s('stop', { offset: '1', 'stop-color': '#FFA62B' }))));
  return { line: `url(#${id}l)`, area: `url(#${id}a)`, bar: `url(#${id}b)` };
}

/** sparkline(values | [{ date, value }], { goal, tone: 'brand'|'slate'|'quiet', width, height, area })
    Ember line, the last point ringed, a dashed goal line when given. */
export function sparkline(values, { goal, tone = 'brand', width = 120, height = 28, area = false, label } = {}) {
  const v = vals(values).map(x => ok(x) ? x : null);
  const svg = s('svg', { class: 'spark ' + tone, width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': label || 'Trend' });
  const pts = v.filter(ok);
  if (pts.length < 2) return svg;
  const g = defs(svg);
  const lo = Math.min(...pts, ok(goal) ? goal : Infinity), hi = Math.max(...pts, ok(goal) ? goal : -Infinity);
  const pad = 3, X = i => pad + (i / (v.length - 1)) * (width - pad * 2), Y = x => height - pad - ((x - lo) / ((hi - lo) || 1)) * (height - pad * 2);
  let last = null;
  v.forEach((x, i) => { if (ok(x)) last = i; });
  const d = monotonePath(v.map((x, i) => (ok(x) ? [X(i), Y(x)] : null)).filter(Boolean));
  const stroke = tone === 'brand' ? 'var(--data)' : tone === 'slate' ? 'var(--slate)' : 'var(--muted)';
  if (area && tone === 'brand') svg.append(s('path', { d: d + `L${X(last).toFixed(1)} ${height}L${X(v.findIndex(ok)).toFixed(1)} ${height}Z`, fill: g.area }));
  if (ok(goal)) svg.append(s('line', { x1: 0, x2: width, y1: Y(goal), y2: Y(goal), class: 'goal-l' }));
  svg.append(s('path', { d, fill: 'none', stroke, 'stroke-width': 1.75, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  svg.append(s('circle', { cx: X(last), cy: Y(v[last]), r: 2.75, class: 'spark-end' + (tone === 'brand' ? '' : ' ' + tone) }));
  return svg;
}

/* The responsive box every full chart lives in. draw(width) returns the svg; redraws on resize. */
function chartBox(cls, height, draw, summary) {
  const box = h('div', { class: 'chart ' + cls, style: { height: height + 'px' }, role: 'figure', 'aria-label': summary });
  let w = 0, first = !reduced();
  const paint = () => {
    const nw = Math.round(box.clientWidth || 600);
    if (nw === w) return; w = nw;
    const svg = draw(w);
    if (first) { svg.classList.add('first'); first = false; }
    swap(box, svg);
  };
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => paint()) : null;
  ro ? ro.observe(box) : setTimeout(paint);
  requestAnimationFrame(paint);
  return box;
}

const MARK_TAG = { budget: 'Budget', email: 'Email', launch: 'Launch', sale: 'Sale' };
/* Shared frame: axes, gridlines, goal, marks, hover. */
function frame({ width, height, n, lo, hi, scale, fmtY, labels, goal, marks, series, rightScale, fmtR }) {
  /* a goal's name sits in its own row above the plot, so it never lands on a bar or a mark */
  const left = 52, right = rightScale ? 52 : 12, top = goal && ok(goal.value) ? 28 : 12, bottom = 24;
  const iw = Math.max(10, width - left - right), ih = height - top - bottom;
  const X = i => left + (n <= 1 ? iw / 2 : (i / (n - 1)) * iw);
  const Y = v => top + ih - ((v - lo) / ((hi - lo) || 1)) * ih;
  const svg = s('svg', { width, height, viewBox: `0 0 ${width} ${height}`, 'aria-hidden': 'true' });
  const grid = s('g', { class: 'grid' });
  scale.ticks.forEach(t => {
    grid.append(s('line', { x1: left, x2: width - right, y1: Y(t), y2: Y(t) }));
    grid.append(s('text', { x: left - 8, y: Y(t) + 4, 'text-anchor': 'end', class: 'ax' }, fmtY(t)));
  });
  if (rightScale) {
    const R = v => top + ih - ((v - rightScale.lo) / ((rightScale.hi - rightScale.lo) || 1)) * ih;
    rightScale.ticks.forEach(t => grid.append(s('text', { x: width - right + 8, y: R(t) + 4, 'text-anchor': 'start', class: 'ax slate' }, fmtR(t))));
  }
  svg.append(grid);
  /* x labels: about one per 80px */
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 80))));
  const xg = s('g', { class: 'xax' });
  labels.forEach((l, i) => { if (i % every === 0 || i === n - 1 && n < 30) xg.append(s('text', { x: X(i), y: height - 6, 'text-anchor': i === 0 && n > 1 ? 'start' : i === n - 1 && n > 1 ? 'end' : 'middle', class: 'ax' }, l)); });
  svg.append(xg);
  return { svg, X, Y, left, right, top, ih, iw, bottom };
}
function drawGoal(svg, f, goal, width, fmtY) {
  if (!goal || !ok(goal.value)) return;
  const y = f.Y(goal.value);
  svg.append(s('line', { x1: f.left, x2: width - f.right, y1: y, y2: y, class: 'goal-l' }));
  /* the name in the row above the plot, with a short dashed key in front of it */
  svg.append(s('line', { x1: f.left, x2: f.left + 16, y1: 12, y2: 12, class: 'goal-l' }));
  svg.append(s('text', { x: f.left + 22, y: 16, 'text-anchor': 'start', class: 'goal-t' }, goal.name || 'Goal ' + fmtY(goal.value)));
}
function drawMarks(svg, f, marks, series, height) {
  if (!marks || !marks.length) return;
  const g = s('g', { class: 'marks' });
  /* one dot per day (2026-12-18, Cole's "Ch•Ch•Change"): marks on the same point fold into one, and a tag is drawn only
     where it has room beside the last one; the dot and the hover readout still carry every change */
  const at = new Map();
  marks.forEach(m => {
    const i = series.findIndex(p => (p.date && p.date === m.date) || (p.hour != null && p.hour === m.hour));
    if (i < 0) return;
    if (!at.has(i)) at.set(i, []);
    at.get(i).push(m);
  });
  const TAG_W = t => String(t).length * 6.4 + 4;
  let lastEnd = -Infinity;
  [...at.keys()].sort((a, b) => a - b).forEach(i => {
    const ms = at.get(i), m = ms[0], x = f.X(i);
    g.append(s('line', { x1: x, x2: x, y1: f.top, y2: f.top + f.ih, class: 'mark-l' }));
    g.append(s('circle', { cx: x, cy: f.top + 2, r: 4, class: 'mark-d ' + (ms.length > 1 ? '' : (m.kind || '')) }));
    const tag = ms.length > 1 ? ms.length + ' changes' : (m.tag || MARK_TAG[m.kind] || 'Change');
    const w = TAG_W(tag), near = x > f.left + f.iw - w - 8;
    const x0 = near ? x - 8 - w : x + 8;
    if (x0 < lastEnd + 6 || x0 < f.left) return;
    lastEnd = x0 + w;
    g.append(s('text', { x: near ? x - 8 : x + 8, y: f.top + 6, 'text-anchor': near ? 'end' : 'start', class: 'mark-t' }, tag));
  });
  svg.append(g);
}
/* Hover and keyboard readout over n points. rows(i) returns tooltip lines. */
function wireHover(box, getF, n, rows, onIndex, model, yOf) {
  /* the new look: the one shared box (kit/hovertip.js), its guide and dot; model(i) is the structured readout */
  if (isV7() && model) {
    box.tabIndex = 0;
    return chartHover(box, box, { n, start: n - 1, onMove: onIndex, content: model,
      xPx: i => { const f = getF(); return f ? f.X(i) : 0; },
      yPx: i => { const f = getF(); const y = f && yOf ? yOf(i, f) : null; return y == null || !isFinite(y) ? null : y; },
      plotPx: () => { const f = getF(); return f ? [f.top, f.top + f.ih] : [0, 1]; } });
  }
  let idx = -1;
  const show = (i, svgRect) => {
    const f = getF(); if (!f || i < 0) return;
    idx = i; onIndex && onIndex(i);
    const r = svgRect || box.getBoundingClientRect();
    const x = r.left + f.X(i);
    tip.show(box, rows(i), { left: x, right: x, width: 0, top: r.top + f.top, bottom: r.top + f.top });
  };
  const hide = () => { idx = -1; onIndex && onIndex(-1); tip.hide(true); };
  box.addEventListener('pointermove', e => {
    const f = getF(); if (!f) return;
    const r = box.getBoundingClientRect(), x = e.clientX - r.left;
    const i = Math.round(((x - f.left) / (f.iw || 1)) * (n - 1));
    show(Math.max(0, Math.min(n - 1, n <= 1 ? 0 : i)), r);
  });
  box.addEventListener('pointerleave', hide);
  box.tabIndex = 0;
  box.addEventListener('focus', () => show(Math.max(0, idx < 0 ? n - 1 : idx)));
  box.addEventListener('blur', hide);
  box.addEventListener('keydown', e => {
    const j = e.key === 'ArrowRight' ? idx + 1 : e.key === 'ArrowLeft' ? idx - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : null;
    if (j == null) return; e.preventDefault(); show(Math.max(0, Math.min(n - 1, j)));
  });
}
const swatch = (cls) => h('i', { class: 'tip-sw ' + cls, 'aria-hidden': 'true' });
const tipRow = (cls, name, value) => h('span', { class: 'tip-row' }, swatch(cls), h('span', null, name), h('b', null, value));
function summaryOf(name, series, fmt) {
  const v = vals(series).filter(ok);
  if (!v.length) return name + ': no data';
  const total = v.reduce((a, b) => a + b, 0), max = Math.max(...v), min = Math.min(...v);
  return `${name}, ${series.length} points from ${pointLabel(series[0])} to ${pointLabel(series[series.length - 1])}. High ${fmt(max)}, low ${fmt(min)}, total ${fmt(total)}.`;
}

/** barChart({ series: [{ date|hour, value }], compareSeries, format, goal, height, marks, name })
    The one bar (kit/bar.js): the ember gradient, the compare as one dashed step line over the bars, the goal a dashed line. */
export function barChart({ series = [], compareSeries, format = 'money', goal, height = 240, marks, name = 'Value', compareName = 'Compare' } = {}) {
  const fmtY = fmtOf(format, true), fmtF = fmtOf(format, false);
  const v = vals(series), cv = vals(compareSeries);
  const all = [...v, ...cv, goal && goal.value].filter(ok);
  const scale = niceScale(Math.max(0, ...all), Math.min(0, ...all));
  let F = null, hl = -1, bars = [];
  const box = chartBox('bar', height, width => {
    const n = series.length;
    const f = F = frame({ width, height, n, lo: scale.lo, hi: scale.hi, scale, fmtY, labels: series.map(p => pointLabel(p)), goal, marks, series });
    const slot = f.iw / Math.max(1, n), bw = Math.max(2, Math.min(36, slot * 0.62));
    /* bars sit centered on X(i) over the full slot: re-map X for bars */
    f.X = i => f.left + slot * (i + 0.5);
    const zero = f.Y(Math.max(0, scale.lo));
    const gb = s('g', { class: 'bars' }); bars = [];
    v.forEach((x, i) => {
      const cx = f.X(i);
      if (!ok(x)) return;
      const y = f.Y(x), hgt = Math.max(1, Math.abs(zero - y)), dw = bw;
      const r = barNode(cx - dw / 2, Math.min(y, zero), dw, hgt, { kind: x < 0 ? 'loss' : 'data', cls: 'bar', round: x < 0 ? 'all' : 'top' });
      gb.append(r); bars[i] = r;
    });
    f.svg.append(gb);
    /* the compare period: one dashed step line over the bars, each step across its slot */
    if (cv.some(ok)) { const st = stepMarkup(v.map((_, i) => (ok(cv[i]) ? { x0: f.X(i) - slot / 2, x1: f.X(i) + slot / 2, y: f.Y(cv[i]) } : null))); if (st) { const t = s('g', { class: 'bar-step' }); t.innerHTML = st; f.svg.append(t); } }
    /* x labels again with the slot mapping */
    f.svg.querySelector('.xax').replaceChildren(...series.map((p, i) => i % Math.max(1, Math.ceil(n / Math.max(2, Math.floor(f.iw / 64)))) === 0 ? s('text', { x: f.X(i), y: height - 6, 'text-anchor': 'middle', class: 'ax' }, pointLabel(p)) : null).filter(Boolean));
    drawGoal(f.svg, f, goal, width, fmtY);
    drawMarks(f.svg, f, marks, series, height);
    return f.svg;
  }, summaryOf(name, series, fmtF));
  wireHover(box, () => F, series.length, i => [h('b', { class: 'tip-h' }, pointLabel(series[i], { long: true })), tipRow('brand', name, fmtF(v[i])), cv.length ? tipRow('cmp', compareName + (compareSeries[i] ? ' (' + pointLabel(compareSeries[i]) + ')' : ''), fmtF(cv[i])) : null, markAt(marks, series[i])].filter(Boolean),
    i => { bars.forEach((b, j) => b && b.classList.toggle('dim', i >= 0 && j !== i)); hl = i; },
    i => ({ title: pointTitle(series[i]), rows: [
      { name, value: fmtF(v[i]), sw: 'bar', delta: cv.length && ok(cv[i]) && ok(v[i]) ? deltaPct(v[i], cv[i]) : null },
      cv.length && ok(cv[i]) ? { name: compareName + (compareSeries[i] ? ' (' + pointLabel(compareSeries[i]) + ')' : ''), value: fmtF(cv[i]), sw: 'dash' } : null],
      notes: [markText(marks, series[i])] }),
    (i, f) => (ok(v[i]) ? f.Y(Math.max(0, v[i])) : null));
  return box;
}
const markText = (marks, p) => { const m = (marks || []).find(m => (m.date && p && m.date === p.date) || (m.hour != null && p && m.hour === p.hour)); return m ? m.label : null; };
/* the new look's tooltip title: 'Nov 27 (Fri)' for a day, '3pm' for an hour, the label as given otherwise */
function pointTitle(p) {
  if (!p) return '';
  if (p.label) return p.label;
  if (p.hour != null) return hourLabel(p.hour);
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(p.date || '');
  if (!m) return String(p.date ?? '');
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return MON[d.getMonth()] + ' ' + d.getDate() + ' (' + DOW[d.getDay()] + ')';
}
function markAt(marks, p) {
  const m = (marks || []).find(m => (m.date && p && m.date === p.date) || (m.hour != null && p && m.hour === p.hour));
  return m ? h('span', { class: 'tip-m' }, m.label) : null;
}

/** lineChart({ series, compareSeries, format, goal, height, marks, second: { series, name, format }, band })
    A monotone ember line with no fill, the compare dashed and muted, an optional slate second series on its own axis.
    band: { from, to, name } draws a soft goal band. */
export function lineChart({ series = [], compareSeries, format = 'money', goal, height = 240, marks, second, band, name = 'Value', compareName = 'Compare' } = {}) {
  const fmtY = fmtOf(format, true), fmtF = fmtOf(format, false);
  const v = vals(series), cv = vals(compareSeries), sv = second ? vals(second.series) : [];
  const fmtR = second ? fmtOf(second.format || format, true) : null, fmtRF = second ? fmtOf(second.format || format, false) : null;
  const all = [...v, ...cv, goal && goal.value, band && band.to, ...(second && !second.ownAxis ? sv : [])].filter(ok);
  const lo0 = Math.min(...all), hi0 = Math.max(...all);
  /* ratios and shares read better on a scale that starts near the data; money and counts start at zero */
  const scale = (format === 'ratio' || format === 'pct') && lo0 > 0 ? niceScale(hi0 * 1.05, lo0 * 0.85) : niceScale(Math.max(0, ...all), Math.min(0, ...all));
  const rscale = second && second.ownAxis ? niceScale(Math.max(0, ...sv.filter(ok))) : null;
  let F = null, dot = null, dot2 = null, dotc = null;
  const path = (arr, X, Y) => monotonePath(arr.map((x, i) => (ok(x) ? [X(i), Y(x)] : null)));
  const box = chartBox('line', height, width => {
    const n = series.length;
    const f = F = frame({ width, height, n, lo: scale.lo, hi: scale.hi, scale, fmtY, labels: series.map(p => pointLabel(p)), goal, marks, series, rightScale: rscale, fmtR });
    const g = defs(f.svg);
    if (band && ok(band.from) && ok(band.to)) f.svg.append(s('rect', { x: f.left, width: f.iw, y: f.Y(band.to), height: Math.max(1, f.Y(band.from) - f.Y(band.to)), class: 'band-r' }));
    if (cv.some(ok)) f.svg.append(s('path', { d: path(cv, f.X, f.Y), class: 'line-c' }));
    if (second) {
      const R = rscale ? (x => f.top + f.ih - ((x - rscale.lo) / ((rscale.hi - rscale.lo) || 1)) * f.ih) : f.Y;
      f.svg.append(s('path', { d: path(sv, f.X, R), class: 'line-2' }));
      dot2 = s('circle', { r: 3.5, class: 'dot-2', cx: 0, cy: 0, visibility: 'hidden' }); dot2._R = R;
    }
    const d = path(v, f.X, f.Y);
    const firstI = v.findIndex(ok), lastI = v.length - 1 - [...v].reverse().findIndex(ok);
    /* no fill under the line (it is not a total) */
    f.svg.append(s('path', { d, class: 'line-1', stroke: 'var(--data)' }));
    if (lastI >= 0) f.svg.append(s('circle', { cx: f.X(lastI), cy: f.Y(v[lastI]), r: 3.5, class: 'spark-end' }));
    drawGoal(f.svg, f, goal, width, fmtY);
    drawMarks(f.svg, f, marks, series, height);
    dotc = s('circle', { r: 3, class: 'dot-c', cx: 0, cy: 0, visibility: 'hidden' });
    dot = s('circle', { r: 4.5, class: 'dot-1', cx: 0, cy: 0, visibility: 'hidden' });
    f.svg.append(dotc, ...(dot2 ? [dot2] : []), dot);
    return f.svg;
  }, summaryOf(name, series, fmtF));
  wireHover(box, () => F, series.length, i => [
    h('b', { class: 'tip-h' }, pointLabel(series[i], { long: true })),
    tipRow('brand', name, fmtF(v[i])),
    second ? tipRow('slate', second.name || 'Second', fmtRF(sv[i])) : null,
    cv.length ? tipRow('cmp', compareName + (compareSeries[i] ? ' (' + pointLabel(compareSeries[i]) + ')' : ''), fmtF(cv[i])) : null,
    markAt(marks, series[i])].filter(Boolean),
  i => {
    const f = F; if (!f || !dot) return;
    if (isV7()) return; /* the shared guide and dot draw instead */
    const place = (c, x, Y) => { if (i >= 0 && ok(x)) { c.setAttribute('cx', f.X(i)); c.setAttribute('cy', Y(x)); c.removeAttribute('visibility'); } else c.setAttribute('visibility', 'hidden'); };
    place(dot, v[i], f.Y); place(dotc, cv[i], f.Y); if (dot2) place(dot2, sv[i], dot2._R);
  },
  i => ({ title: pointTitle(series[i]), rows: [
    { name, value: fmtF(v[i]), sw: 'line', delta: cv.length && ok(cv[i]) && ok(v[i]) ? deltaPct(v[i], cv[i]) : null },
    second ? { name: second.name || 'Second', value: fmtRF(sv[i]), sw: 'line2' } : null,
    cv.length && ok(cv[i]) ? { name: compareName + (compareSeries[i] ? ' (' + pointLabel(compareSeries[i]) + ')' : ''), value: fmtF(cv[i]), sw: 'dash' } : null],
    notes: [markText(marks, series[i])] }),
  (i, f) => (ok(v[i]) ? f.Y(v[i]) : null));
  return box;
}

/** stackedBar({ rows: [{ label, value, id, kind }], format, height }): one horizontal share bar, the one stack bar
    (kit/bar.js stackBar). A row's color is ignored (rule 3: never by color); the legend names each part. */
export function stackedBar({ rows = [], format = 'money', height = 12, label = 'Share', legend = false } = {}) {
  return stackBar({ parts: rows.map(r => ({ id: r.id, label: r.label, value: r.value, kind: r.kind })), format, height, label, legend });
}

/** legend([{ label, kind: 'brand'|'cmp'|'slate'|'goal', color }]) */
export function legend(items) {
  return h('ul', { class: 'legend' }, items.map(it => h('li', null, h('i', { class: 'lg ' + (it.kind || ''), style: it.color ? { background: it.color } : null, 'aria-hidden': 'true' }), it.label)));
}
