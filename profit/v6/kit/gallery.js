/* The chart gallery's generic parts (batch 1b). Same rules as kit/ember.js: inline SVG or a real table, tabular
   numbers, every chart one tab stop with a hover AND keyboard tooltip that prints exact values, marks only for facts.
   Pages hand in numbers from metrics.js; nothing here works a number out beyond placing it (a histogram counts its
   own bins and finds the median of what it was given, which is placing, not a business number).
     stepChart(o)      a level that changes at points (budget, price, cumulative orders)
     histogram(o)      counts per bin with a Median mark (order values, days to second order)
     heatmap(o)        a grid of shares (cohort retention): rows x columns, a real <table>, arrows move by cell
     matrix(o)         the same grid, square, rows and columns the same list (channel overlap)
     flowChart(o)      2 or 3 columns of nodes joined by bands (first product -> next product), optional thumbnails,
                       a Chart / Table switch so every number also reads as a table
     multiLine(o)      several lines on one scale (LTV by cohort), one tooltip lists every line at that point
     cellBar(o)        re-exported from kit/bar.js (the one bar)
     grainToggle(o)    the Day / Week (or Week / Month) switch a range offers (kit/grain.js grainFor().toggle) */

import { h, svgNode, tooltip, segmented } from '../kit.js';
import { fmtValue } from '../fmt.js';
import { numText } from './number.js';
import { chartTip, legendItem, niceStep, pointName } from './ember.js';
import { isV7 } from '../look.js';
import { tipAt, hideFor } from './hovertip.js';
import { GRAIN_NAME } from './grain.js';
import { columnMarkup } from './bar.js';
import { monotonePath } from './curve.js';

const r1 = n => Math.round(n * 10) / 10;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (v, f, compact) => (compact ? fmtValue(v, f || 'count', { compact: true }) : numText(v, f || 'count'));
const ok = v => v != null && isFinite(+v);

/* ---------- step chart ---------- */
/** stepChart({ series: [{ label|date, value }], compare, format, width, height, title, marks, seriesLabel, compareLabel })
    The value holds flat until the next point (a budget, a price, a running count). compare is dashed. */
export function stepChart(o = {}) {
  const S = o.series || [], C = o.compare || null;
  const W = o.width || 560, H = o.height || 180, padL = 44, padR = 12, padT = 12, padB = 22;
  const marks = o.marks || [];
  const all = [...S, ...(C || [])].map(p => p.value).filter(ok).concat(marks.map(m => m.value));
  const lo = Math.min(0, ...all), hi = Math.max(1e-9, ...all) * 1.08, n = Math.max(S.length, C ? C.length : 0);
  const cw = (W - padL - padR) / Math.max(1, n);
  const X = i => padL + i * cw, Y = v => padT + (1 - (v - lo) / (hi - lo || 1)) * (H - padT - padB);
  const path = list => { let d = ''; list.forEach((p, i) => { if (!ok(p.value)) return; const y = r1(Y(p.value)); d += (d ? ` L${r1(X(i))},${y}` : `M${r1(X(i))},${y}`) + ` L${r1(X(i + 1))},${y}`; }); return d; };
  const step = niceStep((hi - lo) / 2.5);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Step chart')}">`;
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) { const y = r1(Y(v)); s += `<line class="ch-gl" x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/><text class="ch-ax" x="${padL - 6}" y="${y + 3.5}" text-anchor="end">${esc(fmt(v, o.format, true))}</text>`; }
  marks.forEach(m => { const y = r1(Y(m.value)); s += `<g class="hc-mk ${m.kind === 'be' ? 'be' : 'go'}"><line x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/><text x="${W - padR}" y="${y - 5}" text-anchor="end">${esc(m.label)}</text></g>`; });
  if (C) s += `<path class="la-ghost" d="${path(C)}"/>`;
  s += `<path class="st-line" d="${path(S)}"/>`;
  const tk = n <= 8 ? [...Array(n).keys()] : [0, Math.floor((n - 1) / 2), n - 1];
  tk.forEach(i => { const p = S[i]; if (p) s += `<text class="ch-ax" x="${r1(X(i) + cw / 2)}" y="${H - 6}" text-anchor="middle">${esc(pointName(p.label || p.date))}</text>`; });
  s += `<rect class="st-cur" x="0" y="${padT}" width="${r1(cw)}" height="${H - padT - padB}" rx="4"/></svg>`;
  const svg = svgNode(s);
  const wrap = h('div', { class: 'chwrap', tabindex: '0', 'aria-label': (o.title || 'Step chart') + '. Use the arrow keys to read each step.' }, svg);
  const cur = svg.querySelector('.st-cur');
  chartTip(wrap, svg, { n, xAt: i => (X(i) + cw / 2) / W, html: i => {
    const p = S[i] || {}, c = C && C[i];
    return `<div class="t1">${esc(pointName(p.label || p.date))}</div><div class="t2">${ok(p.value) ? esc(fmt(p.value, o.format)) : 'No data'}</div>${c && ok(c.value) ? `<div class="t3"><span>${esc(o.compareLabel || 'Compare')}</span><b>${esc(fmt(c.value, o.format))}</b></div>` : ''}`;
  }, onMove: i => { if (i < 0) { cur.style.opacity = 0; return; } cur.setAttribute('x', X(i)); cur.style.opacity = 1; } });
  const legend = C ? h('div', { class: 'ch-legend' }, legendItem('line', o.seriesLabel || 'This period'), legendItem('step', 'Dashed: ' + (o.compareLabel || 'Compare'))) : null;
  return h('div', { class: 'labox' }, legend, wrap);
}

/* ---------- histogram ---------- */
/** The median of a list (the middle value; the mean of the two middle values for an even count). */
export function median(values) {
  const v = (values || []).filter(ok).map(Number).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}
/** histogram({ values | bins: [{ from, to, count }], binCount, width, height, format (the x values), unit ('orders'),
    median (a number, or true to work it out from values), title })
    One bar per bin with a Median mark (a fact line). Hover / arrows: "From $20.00 to $30.00: 14 orders (12%)". */
export function histogram(o = {}) {
  let bins = o.bins;
  const vals = (o.values || []).filter(ok).map(Number);
  if (!bins) {
    const lo = Math.min(...vals), hi = Math.max(...vals);
    const k = o.binCount || Math.min(20, Math.max(5, Math.ceil(Math.sqrt(vals.length || 1))));
    const w = niceStep((hi - lo) / k || 1), start = Math.floor(lo / w) * w;
    const n = Math.max(1, Math.ceil((hi - start) / w + 1e-9));
    bins = Array.from({ length: n }, (_, i) => ({ from: start + i * w, to: start + (i + 1) * w, count: 0 }));
    vals.forEach(v => { const i = Math.min(n - 1, Math.floor((v - start) / w)); bins[i].count++; });
  }
  const total = bins.reduce((t, b) => t + b.count, 0) || 1;
  const med = o.median === true || (o.median == null && vals.length) ? median(vals) : ok(o.median) ? +o.median : null;
  const W = o.width || 560, H = o.height || 180, padT = 18, padB = 22, gap = 2;
  const lo = bins.length ? bins[0].from : 0, hi = bins.length ? bins[bins.length - 1].to : 1;
  const max = Math.max(1, ...bins.map(b => b.count)) * 1.08;
  const bw = (W - gap * (bins.length - 1)) / Math.max(1, bins.length), base = H - padB, Y = c => base - (c / max) * (H - padT - padB);
  const Xv = v => ((v - lo) / (hi - lo || 1)) * W;
  const unit = o.unit || 'count';
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Histogram')}${med != null ? ', median ' + esc(fmt(med, o.format)) : ''}"><line class="ch-base" x1="0" x2="${W}" y1="${base + 0.5}" y2="${base + 0.5}"/>`;
  /* the one gradient bar with a rounded top (kit/bar.js) */
  bins.forEach((b, i) => { s += columnMarkup({ x: i * (bw + gap), w: bw, y: b.count > 0 ? Y(b.count) : null, base, cls: 'bc-b', attrs: `data-i="${i}"` }); });
  if (med != null) { const x = r1(Xv(med)); s += `<g class="hc-mk go hg-med"><line x1="${x}" x2="${x}" y1="${padT - 6}" y2="${base}"/><text x="${x + 4}" y="${padT - 4}">Median ${esc(fmt(med, o.format))}</text></g>`; }
  [0, Math.floor(bins.length / 2), bins.length - 1].forEach((i, k) => { const b = bins[i]; if (b) s += `<text class="ch-ax" x="${r1(k === 0 ? 0 : k === 2 ? W : i * (bw + gap) + bw / 2)}" y="${H - 4}" text-anchor="${k === 0 ? 'start' : k === 2 ? 'end' : 'middle'}">${esc(fmt(k === 2 ? b.to : b.from, o.format, true))}</text>`; });
  const svg = svgNode(s + '</svg>');
  const wrap = h('div', { class: 'chwrap', tabindex: '0', 'aria-label': (o.title || 'Histogram') + '. Use the arrow keys to read each bin.' }, svg);
  chartTip(wrap, svg, { n: bins.length, xAt: i => (i * (bw + gap) + bw / 2) / W, html: i => { const b = bins[i]; return `<div class="t1">From ${esc(fmt(b.from, o.format))} to ${esc(fmt(b.to, o.format))}</div><div class="t2">${esc(numText(b.count, 'count'))} ${esc(unit)}</div><div class="t3"><span>Share</span><b>${Math.round((b.count / total) * 1000) / 10}%</b>${med != null ? `<span>Median</span><b>${esc(fmt(med, o.format))}</b>` : ''}</div>`; },
    onMove: i => { svg.querySelectorAll('.bc-b.on').forEach(b => b.classList.remove('on')); if (i >= 0) svg.querySelector(`.bc-b[data-i="${i}"]`)?.classList.add('on'); } });
  return wrap;
}

/* ---------- heatmap and matrix (a real table, roving focus) ---------- */
/** heatmap({ rows: [{ label, note, cells: [value|null] }], cols: [labels], format ('pct' shares 0..1), max, title,
    rowHead, cellText (value, row, col) -> string, square })
    Cohort retention: one row per first-order month, one column per month after. The shade follows the value (the
    printed number is always there, so color is never alone). Arrow keys move by cell; each cell's tooltip reads
    "Sep 2026 customers, month 3: 14.2%". Empty cells (not reached yet) stay blank. */
export function heatmap(o = {}) {
  const rows = o.rows || [], cols = o.cols || [], f = o.format || 'pct';
  const max = o.max || Math.max(1e-9, ...rows.flatMap(r => (r.cells || []).filter(ok).map(Number)));
  const txt = (v, r, c) => (o.cellText ? o.cellText(v, r, c) : f === 'pct' ? numText(v, 'pct') : fmt(v, f));
  const cap = o.title ? h('caption', { class: 'sr' }, o.title) : null;
  const head = h('thead', null, h('tr', null, h('th', { scope: 'col', class: 'hm-corner' }, o.rowHead || ''), cols.map(c => h('th', { scope: 'col' }, c))));
  const body = h('tbody', null, rows.map((r, ri) => h('tr', null, h('th', { scope: 'row' }, h('span', null, r.label), r.note ? h('small', null, r.note) : null),
    cols.map((c, ci) => {
      const v = (r.cells || [])[ci];
      if (!ok(v)) return h('td', { class: 'hx-c nil', 'aria-label': `${r.label}, ${c}: not reached yet`, dataset: { r: ri, c: ci } });
      const a = Math.max(0.06, Math.min(1, +v / max));
      const td = h('td', { class: 'hx-c num' + (a > 0.55 ? ' hot' : ''), style: { '--a': a.toFixed(3) }, dataset: { r: ri, c: ci }, 'aria-label': `${r.label}, ${c}: ${txt(+v, r, c)}` }, txt(+v, r, c));
      tooltip(td, () => [h('b', null, `${r.label}, ${c}`), h('span', null, txt(+v, r, c))], { delay: 0 });
      return td;
    }))));
  const table = h('table', { class: 'hx' + (o.square ? ' sq' : ''), role: 'grid', 'aria-label': o.title || 'Heatmap' }, cap, head, body);
  const box = h('div', { class: 'hx-wrap', role: 'region', 'aria-label': (o.title || 'Heatmap') + ', scrolls sideways', tabindex: '-1' }, table);
  /* roving focus: one tab stop, arrows move cell to cell */
  const cells = () => [...table.querySelectorAll('td.hx-c')];
  const first = cells().find(td => !td.classList.contains('nil')) || cells()[0];
  cells().forEach(td => { td.tabIndex = td === first ? 0 : -1; });
  table.addEventListener('keydown', e => {
    const td = e.target.closest && e.target.closest('td.hx-c'); if (!td) return;
    let r = +td.dataset.r, c = +td.dataset.c;
    if (e.key === 'ArrowRight') c++; else if (e.key === 'ArrowLeft') c--; else if (e.key === 'ArrowDown') r++; else if (e.key === 'ArrowUp') r--;
    else if (e.key === 'Home') c = 0; else if (e.key === 'End') c = cols.length - 1; else return;
    e.preventDefault();
    r = Math.max(0, Math.min(rows.length - 1, r)); c = Math.max(0, Math.min(cols.length - 1, c));
    const next = table.querySelector(`td.hx-c[data-r="${r}"][data-c="${c}"]`);
    if (next) { td.tabIndex = -1; next.tabIndex = 0; next.focus(); }
  });
  return box;
}
/** matrix({ labels: [names], values: [[v]] (row i, column j), format, title, diagonal ('self' shows the diagonal,
    default blank) }): the square grid for overlap between channels ("bought after Meta and Google: 312"). */
export function matrix(o = {}) {
  const L = o.labels || [];
  return heatmap({ square: true, title: o.title || 'Overlap', format: o.format || 'count', rowHead: o.rowHead || '', max: o.max,
    cols: L, rows: L.map((name, i) => ({ label: name, cells: L.map((_, j) => (i === j && o.diagonal !== 'self' ? null : (o.values[i] || [])[j])) })),
    cellText: o.cellText || ((v) => fmt(v, o.format || 'count')) });
}

/* ---------- flow (sankey with 2 or 3 columns) ---------- */
/** flowChart({ columns: [[{ id, label, value, thumb }]], links: [{ from, to, value }], format, title, width, height,
    columnLabels, view ('chart'|'table') })
    Bands join a node in one column to a node in the next, as wide as their value. A node may carry a thumbnail (a
    product or ad image) drawn beside its name. The Chart / Table switch shows the same links as a table (From, To,
    value, share of From). Hover or arrows on the chart read each link. */
export function flowChart(o = {}) {
  const cols = o.columns || [], links = (o.links || []).filter(l => ok(l.value) && l.value > 0), f = o.format || 'count';
  const W = o.width || 720, H = o.height || 320, padT = 22, padB = 8, nodeW = 10, gap = 10;
  const thumbs = cols.some(c => c.some(n => n.thumb)), labW = thumbs ? 150 : 120;
  const colX = i => (cols.length < 2 ? 0 : (i / (cols.length - 1)) * (W - nodeW - labW)) + (i === 0 ? 0 : 0);
  const pos = new Map();
  cols.forEach((col, ci) => {
    const tot = col.reduce((t, n) => t + (+n.value || 0), 0) || 1, room = H - padT - padB - gap * Math.max(0, col.length - 1);
    let y = padT;
    col.forEach(n => { const hgt = Math.max(3, (+n.value || 0) / tot * room); pos.set(n.id, { x: colX(ci), y, h: hgt, out: 0, in: 0, ci, n }); y += hgt + gap; });
  });
  const name = id => (pos.get(id) || { n: { label: id } }).n.label;
  const outTot = id => links.filter(l => l.from === id).reduce((t, l) => t + l.value, 0);
  let s = `<svg viewBox="0 0 ${W} ${H}" class="fl-svg" role="img" aria-label="${esc(o.title || 'Flow')}">`;
  (o.columnLabels || []).forEach((t, i) => { s += `<text class="ch-ax fl-ch" x="${r1(colX(i))}" y="12">${esc(t)}</text>`; });
  links.forEach((l, i) => {
    const a = pos.get(l.from), b = pos.get(l.to); if (!a || !b) return;
    const ta = a.h * (l.value / (+a.n.value || 1)), tb = b.h * (l.value / (+b.n.value || 1));
    const y0 = a.y + a.out, y1 = b.y + b.in; a.out += ta; b.in += tb;
    const x0 = a.x + nodeW, x1 = b.x, mx = (x0 + x1) / 2;
    s += `<path class="fl-l" data-i="${i}" d="M${r1(x0)},${r1(y0)} C${r1(mx)},${r1(y0)} ${r1(mx)},${r1(y1)} ${r1(x1)},${r1(y1)} L${r1(x1)},${r1(y1 + tb)} C${r1(mx)},${r1(y1 + tb)} ${r1(mx)},${r1(y0 + ta)} ${r1(x0)},${r1(y0 + ta)} Z"/>`;
  });
  pos.forEach(p => {
    s += `<rect class="fl-n" x="${r1(p.x)}" y="${r1(p.y)}" width="${nodeW}" height="${r1(p.h)}" rx="2"/>`;
    const tx = p.x + nodeW + 6, ty = p.y + p.h / 2;
    if (p.n.thumb) s += `<image href="${esc(p.n.thumb)}" x="${r1(tx)}" y="${r1(ty - 12)}" width="24" height="24" preserveAspectRatio="xMidYMid slice" clip-path="inset(0 round 4px)"/>`;
    const lx = tx + (p.n.thumb ? 30 : 0);
    s += `<text class="fl-t" x="${r1(lx)}" y="${r1(ty - 1)}">${esc(String(p.n.label).slice(0, 22))}</text><text class="fl-v" x="${r1(lx)}" y="${r1(ty + 11)}">${esc(fmt(p.n.value, f))}</text>`;
  });
  const svg = svgNode(s + '</svg>');
  const chart = h('div', { class: 'chwrap fl', tabindex: '0', 'aria-label': (o.title || 'Flow') + '. Use the arrow keys to read each link.' }, svg);
  const mid = l => { const a = pos.get(l.from); return a ? (a.x + nodeW + 40) / W : 0; };
  /* hover a band: its own tooltip; keyboard: Left / Right walk the links in order */
  const tipEl = h('div', { class: 'chtip', role: 'status', 'aria-live': 'polite' }); if (!isV7()) chart.append(tipEl);
  const linkHtml = l => { const share = outTot(l.from) ? Math.round((l.value / outTot(l.from)) * 1000) / 10 : null; return `<div class="t1">${esc(name(l.from))} to ${esc(name(l.to))}</div><div class="t2">${esc(fmt(l.value, f))}</div>${share != null ? `<div class="t3"><span>Share of ${esc(name(l.from))}</span><b>${share}%</b></div>` : ''}`; };
  let at = -1;
  const show = (i, x) => { at = i; const l = links[i]; if (!l) return; svg.querySelectorAll('.fl-l.on').forEach(e => e.classList.remove('on')); svg.querySelector(`.fl-l[data-i="${i}"]`)?.classList.add('on'); svg.classList.add('focus'); tipEl.innerHTML = linkHtml(l); const W0 = chart.clientWidth; const px = x != null ? x : mid(l) * W0; const right = px + 196 < W0; tipEl.style.left = (right ? px + 14 : px - 14) + 'px'; tipEl.classList.toggle('left', !right); tipEl.classList.add('on'); };
  const hide = () => { tipEl.classList.remove('on'); svg.classList.remove('focus'); svg.querySelectorAll('.fl-l.on').forEach(e => e.classList.remove('on')); };
  /* the new look: the one shared box (kit/hovertip.js) beside the pointer, or beside the band for a keyboard read */
  const v7 = isV7();
  const lit = i => { svg.querySelectorAll('.fl-l.on').forEach(e => e.classList.remove('on')); svg.querySelector(`.fl-l[data-i="${i}"]`)?.classList.add('on'); svg.classList.add('focus'); };
  const unlit = () => { svg.classList.remove('focus'); svg.querySelectorAll('.fl-l.on').forEach(e => e.classList.remove('on')); };
  const show7 = (i, e) => { at = i; const l = links[i]; if (!l) return; lit(i);
    let x = e && e.clientX, y = e && e.clientY;
    if (!e) { const b = svg.querySelector(`.fl-l[data-i="${i}"]`); const r = b ? b.getBoundingClientRect() : chart.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }
    tipAt(chart, linkHtml(l), { x, y, kbd: !e, onOff: unlit, key: i }); };
  if (v7) {
    svg.addEventListener('pointermove', e => { const t = e.target.closest && e.target.closest('.fl-l'); if (!t) { hideFor(chart); unlit(); return; } show7(+t.dataset.i, e); });
    svg.addEventListener('pointerup', e => { if (e.pointerType !== 'touch') return; const t = e.target.closest && e.target.closest('.fl-l'); if (t) show7(+t.dataset.i, e); });
    chart.addEventListener('focus', () => { if (chart.matches(':focus-visible')) show7(at < 0 ? 0 : at); });
    chart.addEventListener('blur', () => hideFor(chart));
    chart.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); show7(Math.min(links.length - 1, at + 1)); } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); show7(Math.max(0, at - 1)); } });
  } else {
  svg.addEventListener('pointermove', e => { const t = e.target.closest && e.target.closest('.fl-l'); if (!t) return hide(); const r = chart.getBoundingClientRect(); show(+t.dataset.i, e.clientX - r.left); });
  svg.addEventListener('pointerleave', () => { if (document.activeElement !== chart) hide(); });
  chart.addEventListener('focus', () => { if (chart.matches(':focus-visible')) show(at < 0 ? 0 : at); });
  chart.addEventListener('blur', hide);
  chart.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); show(Math.min(links.length - 1, at + 1)); } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); show(Math.max(0, at - 1)); } else if (e.key === 'Escape') hide(); });
  }
  /* the table: the same links, so no number lives only in a picture */
  const table = h('div', { class: 'fl-tbl' }, h('table', { class: 'tbl dense' }, h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'From'), h('th', { scope: 'col' }, 'To'), h('th', { scope: 'col', class: 'r' }, o.valueLabel || 'Count'), h('th', { scope: 'col', class: 'r' }, 'Share of from'))),
    h('tbody', null, links.map(l => { const a = pos.get(l.from), share = outTot(l.from) ? Math.round((l.value / outTot(l.from)) * 1000) / 10 + '%' : ''; return h('tr', null, h('th', { scope: 'row' }, a && a.n.thumb ? h('img', { src: a.n.thumb, alt: '', width: 20, height: 20, class: 'fl-th' }) : null, name(l.from)), h('td', null, name(l.to)), h('td', { class: 'r num' }, fmt(l.value, f)), h('td', { class: 'r num' }, share)); }))));
  const body = h('div', { class: 'fl-body' });
  let view = o.view === 'table' ? 'table' : 'chart';
  const draw = () => body.replaceChildren(view === 'table' ? table : chart);
  const sw = segmented([{ id: 'chart', label: 'Chart' }, { id: 'table', label: 'Table' }], view, v => { view = v; draw(); }, { label: 'Show as', size: 'sm' });
  draw();
  return h('div', { class: 'flbox' }, h('div', { class: 'fl-bar' }, sw), body);
}

/* ---------- several lines on one scale ---------- */
/** multiLine({ series: [{ label, points: [{ label|x, value }], strong }], format, title, width, height, xLabel, marks })
    LTV by cohort: one line per cohort, a sequential ember ramp (the first series strongest unless `strong` is set).
    Each line is a monotone cubic (kit/curve.js: smooth, no overshoot), no fill.
    The tooltip at a point lists every line's value there. */
export function multiLine(o = {}) {
  const S = o.series || [], f = o.format || 'money';
  const W = o.width || 640, H = o.height || 220, padL = 48, padR = 12, padT = 12, padB = 22;
  const n = Math.max(1, ...S.map(x => (x.points || []).length));
  const xs = (S.find(x => (x.points || []).length === n) || S[0] || { points: [] }).points.map(p => p.label != null ? p.label : p.x);
  const marks = o.marks || [];
  const all = S.flatMap(x => (x.points || []).map(p => p.value)).filter(ok).concat(marks.map(m => m.value));
  const lo = Math.min(0, ...all), hi = Math.max(1e-9, ...all) * 1.08;
  const X = i => padL + (n < 2 ? 0 : (i / (n - 1)) * (W - padL - padR)), Y = v => padT + (1 - (v - lo) / (hi - lo || 1)) * (H - padT - padB);
  const step = niceStep((hi - lo) / 2.5);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Lines')}">`;
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) { const y = r1(Y(v)); s += `<line class="ch-gl" x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/><text class="ch-ax" x="${padL - 6}" y="${y + 3.5}" text-anchor="end">${esc(fmt(v, f, true))}</text>`; }
  marks.forEach(m => { const y = r1(Y(m.value)); s += `<g class="hc-mk ${m.kind === 'be' ? 'be' : 'go'}"><line x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/><text x="${W - padR}" y="${y - 5}" text-anchor="end">${esc(m.label)}</text></g>`; });
  const strongAt = Math.max(0, S.findIndex(x => x.strong));
  S.forEach((x, k) => {
    const pts = (x.points || []).map((p, i) => (ok(p.value) ? [X(i), Y(p.value)] : null)).filter(Boolean);
    const a = k === strongAt ? 1 : Math.max(0.28, 0.8 - k * 0.12);
    if (pts.length) s += `<path class="ml-l${k === strongAt ? ' strong' : ''}" style="--a:${a.toFixed(2)}" d="${monotonePath(pts)}"/>`;
  });
  const tk = n <= 8 ? [...Array(n).keys()] : [0, Math.floor((n - 1) / 2), n - 1];
  tk.forEach(i => { if (xs[i] != null) s += `<text class="ch-ax" x="${r1(X(i))}" y="${H - 6}" text-anchor="${n > 1 && i === 0 ? 'start' : n > 1 && i === n - 1 ? 'end' : 'middle'}">${esc(pointName(xs[i]))}</text>`; });
  s += `<line class="la-cur" x1="0" x2="0" y1="${padT}" y2="${H - padB}"/></svg>`;
  const svg = svgNode(s);
  const wrap = h('div', { class: 'chwrap', tabindex: '0', 'aria-label': (o.title || 'Lines') + '. Use the arrow keys to read each point.' }, svg);
  const cur = svg.querySelector('.la-cur');
  chartTip(wrap, svg, { n, xAt: i => X(i) / W, html: i => `<div class="t1">${esc(o.xLabel ? o.xLabel + ' ' : '')}${esc(pointName(xs[i]))}</div><div class="t3 ml-t">${S.map(x => { const p = (x.points || [])[i]; return p && ok(p.value) ? `<span>${esc(x.label)}</span><b>${esc(fmt(p.value, f))}</b>` : ''; }).join('')}</div>`,
    onMove: i => { if (isV7()) return; if (i < 0) { cur.style.opacity = 0; return; } cur.setAttribute('x1', X(i)); cur.setAttribute('x2', X(i)); cur.style.opacity = 1; } });
  const legend = h('div', { class: 'ch-legend' }, S.map((x, k) => { const a = k === strongAt ? 1 : Math.max(0.28, 0.8 - k * 0.12); const it = legendItem('line', x.label); it.querySelector('.lg-sw').style.opacity = a.toFixed(2); return it; }));
  return h('div', { class: 'labox' }, legend, wrap);
}

/* ---------- table cell bar ---------- */
/* cellBar lives in kit/bar.js now (the one bar); re-exported here so old imports keep working. */
export { cellBar } from './bar.js';

/* ---------- grain toggle ---------- */
/** grainToggle({ info: grainFor(range, pick), onChange(grain) }): the Day / Week or Week / Month switch, or null
    when the range offers none (1 to 31 days). */
export function grainToggle({ info, onChange } = {}) {
  if (!info || !info.toggle) return null;
  return segmented(info.toggle.map(g => ({ id: g, label: GRAIN_NAME[g] })), info.grain, onChange, { label: 'Group by', size: 'sm' });
}

