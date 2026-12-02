/* The ONE Store sales chart and the Store MER line (section notes, merges: one 'Store sales' bar component on
   Home, Reports, Store > Sales and Plan). grainChart({ store: true }) draws storeSalesBars for any grain but the hour.
     storeSalesMarkup(o) / storeSalesBars(o)  Store sales bars by day, week or month: the one gradient bar (kit/bar.js),
       the compare period as ONE dashed step line over the bars, a partial week or month in the light orange (kind 'part') with
       "(4 of 7 days)" on hover, and an optional Store MER line on a right axis with its goal behind a legend switch.
       series: [{ key, value, full, days, of, tick, tip, cmpTip }]; compare: [values]; mer: [ratios] | null; goal.
       -> { el, svg, wrap }
     straightLineMarkup(o) / straightLine(o)  the Store MER line: a monotone cubic (kit/curve.js, no overshoot; the
       name stays for the callers), a dot on every point and no fill, the ratio axis at 2 decimals, goal and break-even as thin dashed labeled lines whose names sit at the end
       of the chart farther from the line. series: [{ value, tick, tip }]; marks: [{ value, label, kind: 'go'|'be' }].
   Pure SVG text for the marks (node tests read the *Markup functions), the kit's tooltip (.chtip) for hover and the
   arrow keys. */

import { h, svgNode } from '../kit.js';
import { isV7 } from '../look.js';
import { columnMarkup, stepMarkup } from './bar.js';
import { monotonePath } from './curve.js';
import { niceStep, chartTip, legendItem } from './ember.js';
import { withWeekday, deltaPct } from './hovertip.js';
import { numText } from './number.js';
import { fmtValue } from '../fmt.js';

const r1 = n => Math.round(n * 10) / 10;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const axis = (v, f) => (f === 'ratio' ? numText(v, 'ratio') : fmtValue(v, f || 'money', { compact: true }));
const val = (v, f) => numText(v, f || 'money');

const ticksFor = max => {
  let step = niceStep(max / 2.5);
  if (Math.ceil(max / step - 1e-9) > 3) step = niceStep(max / 2);
  const top = Math.max(step, Math.ceil(max / step - 1e-9) * step);
  const out = []; for (let v = step; v <= top + 1e-9; v += step) out.push(v);
  return { step, top, ticks: out };
};

/** Pure markup of the Store sales bars (node tests read it). series: [{ key, value, full, days, tick, tip }];
    compare: [values] same slots; mer: [ratios] or null; goal: the MER goal. -> { svg, cx, W, n } */
export function storeSalesMarkup(o = {}) {
  const S = o.series || [], n = S.length, C = o.compare || null, mer = o.mer || null;
  const W = o.width || 920, H = o.height || 340, padL = 44, padR = mer ? 46 : 12, padT = 16, padB = 24;
  const plotW = W - padL - padR, plotH = H - padT - padB, base = padT + plotH;
  const raw = Math.max(1e-9, ...S.map(p => +p.value || 0), ...(C || []).map(v => +v || 0));
  const { top, ticks } = ticksFor(raw);
  const Y = v => base - (v / (top * 1.04)) * plotH;
  const slot = plotW / Math.max(1, n), bw = Math.max(2, slot - (n > 40 ? 1 : 4));
  const cx = i => padL + slot * (i + 0.5);
  let s = `<svg viewBox="0 0 ${W} ${H}" class="bc-svg ss-svg${o.showMer ? '' : ' no-mer'}" role="img" aria-label="${esc(o.title || 'Store sales')}"><line class="ch-base" x1="${padL - 6}" x2="${W - padR}" y1="${base + 0.5}" y2="${base + 0.5}"/>`;
  ticks.forEach(v => { const y = r1(Y(v)); s += `<line class="ch-gl" x1="${padL - 6}" x2="${W - padR}" y1="${y}" y2="${y}"/><text class="ch-ax" x="${padL - 8}" y="${y + 3.5}" text-anchor="end">${esc(axis(v, o.format))}</text>`; });
  S.forEach((p, i) => {
    const v = p.value;
    s += columnMarkup({ x: cx(i) - bw / 2, w: bw, y: v == null || !(v > 0) ? null : Y(v), base, kind: 'data',
      cls: 'bc-b' + (p.full === false ? ' ss-part' : '') + (i === o.lit ? ' lit' : ''), attrs: `data-i="${i}"` });
  });
  /* the compare period: one dashed step line over the bars, each step across its bar's slot (design note 3) */
  if (C) s += stepMarkup(S.map((p, i) => (C[i] == null || !(C[i] >= 0) ? null : { x0: cx(i) - slot / 2, x1: cx(i) + slot / 2, y: Y(C[i]) })), { cls: 'bc-cmp' });
  if (mer && mer.some(v => v != null)) {
    const mMax = Math.max(2, Math.ceil(Math.max(o.goal || 0, ...mer.filter(v => v != null)) + 0.5));
    const yM = m => base - (m / mMax) * plotH;
    s += '<g class="ss-merg">';
    for (let m = 1; m <= mMax; m++) s += `<text class="ch-ax ch-ax2" x="${W - padR + 6}" y="${r1(yM(m)) + 3.5}">${numText(m, 'ratio')}</text>`;
    if (o.goal) { const y = r1(yM(+o.goal)); s += `<g class="hc-mk go"><line x1="${padL - 6}" x2="${W - padR}" y1="${y}" y2="${y}"/><text x="${padL + 2}" y="${y - 5}">${esc('Store MER goal ' + numText(+o.goal, 'ratio'))}</text></g>`; }
    const pts = mer.map((m, i) => (m == null ? null : [r1(cx(i)), r1(yM(Math.min(m, mMax)))])).filter(Boolean);
    if (pts.length > 1) s += `<path class="hc-mer" d="${monotonePath(pts)}"/>`;
    pts.forEach(p => { s += `<circle class="hc-merend" cx="${p[0]}" cy="${p[1]}" r="2.6"/>`; });
    s += '</g>';
  }
  const every = n <= 10, tk = every ? [...Array(n).keys()] : [0, Math.floor((n - 1) / 2), n - 1];
  tk.forEach(i => { if (S[i]) s += `<text class="ch-ax${i === o.lit ? ' hc-now' : ''}" x="${r1(cx(i))}" y="${H - 6}" text-anchor="middle">${esc(S[i].tick || '')}</text>`; });
  return { svg: s + '</svg>', cx, W, n, H, Y, padT, base };
}

/** storeSalesBars({ series, compare, compareLabel, seriesLabel, mer, goal, showMer, onToggle, lit, width, height, title })
    -> { el, svg } (a click on a bar is the page's to handle: data-i on each bar) */
export function storeSalesBars(o = {}) {
  /* v7: one axis only, so no Store MER line on a right axis */
  let showMer = !isV7() && !!o.showMer;
  const m = storeSalesMarkup({ ...o, showMer });
  const svg = svgNode(m.svg);
  const wrap = h('div', { class: 'chwrap', tabindex: '0', 'aria-label': (o.title || 'Store sales') + '. Use the arrow keys to read each bar.' }, svg);
  const S = o.series || [], C = o.compare || null, mer = o.mer || null;
  chartTip(wrap, svg, { n: S.length, xAt: i => m.cx(i) / m.W, start: o.lit != null && o.lit >= 0 ? o.lit : S.length - 1,
    yAt: i => (S[i] && S[i].value > 0 ? m.Y(S[i].value) / m.H : null), plot: [m.padT / m.H, m.base / m.H],
    rows: i => {
      const p = S[i] || {}, c = C && C[i] != null ? C[i] : null;
      return { title: withWeekday((p.tip || '') + (p.full === false && p.days ? ` (${p.days} of ${p.of || 7} days)` : ''), p.key || p.date), rows: [
        { name: o.seriesLabel || 'Store sales', value: p.value == null ? 'No data' : val(p.value, o.format), sw: p.full === false ? 'part' : 'bar', delta: c != null && p.value != null ? deltaPct(p.value, c) : null },
        c != null ? { name: (o.compareLabel || 'Compare') + (p.cmpTip ? ' (' + p.cmpTip + ')' : ''), value: val(c, o.format), sw: 'dash' } : null,
        showMer && mer && mer[i] != null ? { name: 'Store MER', value: numText(mer[i], 'ratio'), sw: 'line' } : null] };
    },
    html: i => {
      const p = S[i] || {};
      const rows = [];
      if (C && C[i] != null) rows.push(`<span>${esc(o.compareLabel || 'Compare')}${p.cmpTip ? ', ' + esc(p.cmpTip) : ''}</span><b>${esc(val(C[i], o.format))}</b>`);
      if (showMer && mer && mer[i] != null) rows.push(`<span>Store MER</span><b>${numText(mer[i], 'ratio')}</b>`);
      return `<div class="t1">${esc(p.tip || '')}${p.full === false && p.days ? esc(` (${p.days} of ${p.of || 7} days)`) : ''}</div><div class="t2">${p.value == null ? 'No data' : esc(val(p.value, o.format))}</div>${rows.length ? `<div class="t3">${rows.join('')}</div>` : ''}`;
    },
    onMove: i => { svg.querySelectorAll('.bc-b.on').forEach(b => b.classList.remove('on')); svg.classList.toggle('focus', i >= 0); if (i >= 0) svg.querySelector(`.bc-b[data-i="${i}"]`)?.classList.add('on'); } });
  const partial = S.some(p => p.full === false);
  const legend = h('div', { class: 'ch-legend', role: 'group', 'aria-label': 'Chart lines' },
    legendItem('sq bar', o.seriesLabel || 'This period'),
    C ? legendItem('step', 'Dashed: ' + (o.compareLabel || 'Compare')) : null,
    partial ? h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw bar ss-part', 'aria-hidden': 'true' }), h('span', null, 'Part week or month')) : null,
    mer && !isV7() ? legendItem('line', 'Store MER (right axis)', { on: showMer, onChange: v => { showMer = v; svg.classList.toggle('no-mer', !v); o.onToggle && o.onToggle(v); } }) : null,
    mer && o.goal ? legendItem('goal', 'Store MER goal ' + numText(+o.goal, 'ratio')) : null);
  return { el: h('div', { class: 'labox' }, legend, wrap), svg, wrap };
}

/** Pure markup of the straight line (node tests read it). */
export function straightLineMarkup(o = {}) {
  const S = o.series || [], n = S.length;
  const W = o.width || 560, H = o.height || 220, padL = 46, padR = 12, padT = 14, padB = 24;
  const marks = (o.marks || []).filter(m => m && m.value != null);
  const vals = S.map(p => p.value).filter(v => v != null).concat(marks.map(m => +m.value));
  const { top, ticks } = ticksFor(Math.max(1e-9, ...vals));
  const hi = top * 1.04;
  const X = i => padL + (n < 2 ? (W - padL - padR) / 2 : (i / (n - 1)) * (W - padL - padR));
  const Y = v => padT + (1 - v / hi) * (H - padT - padB);
  let s = `<svg viewBox="0 0 ${W} ${H}" class="sl-svg" role="img" aria-label="${esc(o.title || 'Line chart')}"><line class="ch-base" x1="${padL}" x2="${W - padR}" y1="${H - padB + 0.5}" y2="${H - padB + 0.5}"/>`;
  ticks.forEach(v => { const y = r1(Y(v)); s += `<line class="ch-gl" x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/><text class="ch-ax" x="${padL - 6}" y="${y + 3.5}" text-anchor="end">${esc(axis(v, o.format))}</text>`; });
  /* names at the right end; two close marks step apart */
  const placed = marks.map(m => ({ ...m, y: Y(+m.value) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < placed.length; i++) if (placed[i].y - placed[i - 1].y < 14) placed[i].dy = 13;
  const pts = S.map((p, i) => (p.value == null ? null : [r1(X(i)), r1(Y(p.value))]));
  /* each name sits at the end where the line is farther from its mark, never on top of the end point */
  const ends = pts.filter(Boolean), first = ends[0], last = ends[ends.length - 1];
  placed.forEach(m => {
    const y = r1(m.y);
    let left = first && last ? Math.abs(first[1] - m.y) > Math.abs(last[1] - m.y) : false, dy = m.dy || -5;
    /* new look: the name never sits on the line. Try above then below the mark, at the end the rule picked and then the
       other end; a side is clear when the end segment (end point and its neighbor) stays out of the name's band */
    if (isV7() && !m.dy && ends.length) {
      const seg = l => (l ? ends.slice(0, 2) : ends.slice(-2)).map(p => p[1]);
      const clear = (l, up) => { const ys = seg(l), lo = Math.min(...ys), hi = Math.max(...ys); return up ? hi < y - 16 || lo > y - 1 : hi < y + 1 || lo > y + 16; };
      const pick = [[left, true], [left, false], [!left, true], [!left, false]].find(([l, up]) => clear(l, up));
      if (pick) { left = pick[0]; dy = pick[1] ? -5 : 13; }
    }
    s += `<g class="hc-mk ${m.kind === 'be' ? 'be' : 'go'}"><line x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/><text x="${left ? padL + 2 : W - padR - 2}" y="${r1(y + dy)}" text-anchor="${left ? 'start' : 'end'}">${esc(m.label)}</text></g>`;
  });
  /* a monotone cubic through the points; a gap stays a gap */
  const d = monotonePath(pts);
  if (d) s += `<path class="sl-line" d="${d}"/>`;
  pts.forEach((p, i) => { if (p) s += `<circle class="sl-dot" data-i="${i}" cx="${p[0]}" cy="${p[1]}" r="3.2"/>`; });
  const tk = n <= 8 ? [...Array(n).keys()] : [0, Math.floor((n - 1) / 2), n - 1];
  tk.forEach(i => { if (S[i]) s += `<text class="ch-ax" x="${r1(X(i))}" y="${H - 6}" text-anchor="${n > 1 && i === 0 ? 'start' : n > 1 && i === n - 1 ? 'end' : 'middle'}">${esc(S[i].tick || '')}</text>`; });
  return { svg: s + '</svg>', X, W, n, H, Y, padT, padB };
}

/** straightLine({ series: [{ value, tick, tip }], marks: [{ value, label, kind: 'go'|'be' }], format, width, height, title, seriesLabel }) */
export function straightLine(o = {}) {
  const m = straightLineMarkup(o);
  const svg = svgNode(m.svg);
  const wrap = h('div', { class: 'chwrap', tabindex: '0', 'aria-label': (o.title || 'Line chart') + '. Use the arrow keys to read each point.' }, svg);
  const S = o.series || [];
  chartTip(wrap, svg, { n: S.length, xAt: i => m.X(i) / m.W, name: o.seriesLabel || 'Store MER', sw: 'line',
    yAt: i => (S[i] && S[i].value != null ? m.Y(S[i].value) / m.H : null), plot: [m.padT / m.H, (m.H - m.padB) / m.H],
    html: i => `<div class="t1">${esc(S[i] && S[i].tip || '')}</div><div class="t2">${S[i] && S[i].value != null ? esc(val(S[i].value, o.format)) : 'No data'}</div>`,
    onMove: i => { svg.querySelectorAll('.sl-dot.on').forEach(c => c.classList.remove('on')); if (i >= 0) svg.querySelector(`.sl-dot[data-i="${i}"]`)?.classList.add('on'); } });
  const marks = (o.marks || []).filter(x => x && x.value != null);
  const legend = h('div', { class: 'ch-legend' }, legendItem('line', o.seriesLabel || 'Store MER'), ...marks.map(x => legendItem(x.kind === 'be' ? 'be' : 'goal', x.label)));
  return h('div', { class: 'labox' }, legend, wrap);
}
