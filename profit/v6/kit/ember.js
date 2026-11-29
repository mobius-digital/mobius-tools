/* Ember chart primitives (mockup D). Inline SVG, tabular numbers, tooltips on hover AND keyboard focus (the chart
   is one tab stop; Left and Right move through the points). Marks are facts only: goal, break-even, Now.
   Pages hand these the numbers the metrics layer returned; nothing here works a number out beyond placing it.
     hourlyChart(o)  dot pillars by hour, last-week step line, running MER line, goal / break-even / Now, toggles, promo
     lineArea(o)     line with a soft area and a compare ghost
     barsChart(o)    one bar per point, the last (or a picked one) lit
     spark(values, o)  tiny line, optional ghost and goal
     bullet(o)       one bar on a scale with goal and break-even ticks, under goal status and an overflow arrow
     miniBullet(o)   the table cell bullet (goal tick, muted under goal)
     bulletScale, goalStatus  the scale and the under / met word the bullets use
     splitBar(o)     100% split by source, each source its own color, with a labeled legend
     sourceColor(id), sourceLegend(rows)
   Colors come from tokens.css: --src-* for sources, --ember-* for the app's own orange. */

import { h, svgNode, nextId } from '../kit.js';
import { fmtValue } from '../fmt.js';
import { reduced } from '../motion.js';

const r1 = n => Math.round(n * 10) / 10;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (v, f, compact) => fmtValue(v, f || 'money', { compact: !!compact });
const hourName = hr => (hr % 12 || 12) + (hr < 12 ? ' AM' : ' PM');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** A point label: an ISO date reads 'Nov 21'; anything else as given. */
export const pointName = l => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(l || '')); return m ? MON[+m[2] - 1] + ' ' + (+m[3]) : String(l == null ? '' : l); };
const hourTick = hr => (hr === 0 ? '12a' : hr < 12 ? hr + 'a' : hr === 12 ? '12p' : (hr - 12) + 'p');

/* source colors: one per source, light and dark, never the app's orange */
const SRC_VAR = { meta: 'meta', facebook: 'meta', instagram: 'meta', google: 'google', googleads: 'google', tiktok: 'tiktok', amazon: 'amazon',
  email: 'email', klaviyo: 'email', attentive: 'email', sms: 'email', direct: 'direct', organic: 'direct', other: 'other' };
/** The CSS color for a source id ('meta', 'google', 'tiktok', 'amazon', 'email', 'direct', 'other'). */
export const sourceColor = id => `var(--src-${SRC_VAR[id] || 'other'})`;
export const SOURCE_ORDER = ['meta', 'google', 'tiktok', 'amazon', 'email', 'direct', 'other'];

function smooth(pts, t = 0.18) {
  if (pts.length < 2) return pts.length ? `M${pts[0][0]},${pts[0][1]}` : '';
  let d = `M${r1(pts[0][0])},${r1(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    d += ` C${r1(p1[0] + (p2[0] - p0[0]) * t)},${r1(p1[1] + (p2[1] - p0[1]) * t)} ${r1(p2[0] - (p3[0] - p1[0]) * t)},${r1(p2[1] - (p3[1] - p1[1]) * t)} ${r1(p2[0])},${r1(p2[1])}`;
  }
  return d;
}
/** A round step for an axis: 1, 2, 2.5, 5 x 10^n at or above v. */
export function niceStep(v) {
  if (!(v > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(v)), m = v / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
}
/** The value one dot stands for so the tallest column fits in `rows` dots: 10, 25, 50, 100, 250, ... */
export function dotUnit(max, rows = 26) {
  const steps = [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000];
  return steps.find(s => max / s <= rows) || steps[steps.length - 1];
}

/* one tooltip per chart: hover a column, or focus the chart and use Left and Right */
function wireTip(wrap, svg, { n, xAt, html, start = n - 1, onMove }) {
  const tip = h('div', { class: 'chtip', role: 'status', 'aria-live': 'polite' });
  wrap.append(tip);
  let at = -1;
  const show = i => {
    at = Math.max(0, Math.min(n - 1, i));
    tip.innerHTML = html(at);
    const W = wrap.clientWidth, x = xAt(at) * (svg.getBoundingClientRect().width || W);
    const right = x + 16 + 180 < W;
    tip.style.left = (right ? x + 14 : x - 14) + 'px';
    tip.classList.toggle('left', !right);
    tip.classList.add('on');
    onMove && onMove(at);
  };
  const hide = () => { tip.classList.remove('on'); onMove && onMove(-1); };
  svg.addEventListener('pointermove', e => { const r = svg.getBoundingClientRect(); const f = (e.clientX - r.left) / r.width; let best = 0, bd = 9; for (let i = 0; i < n; i++) { const d = Math.abs(xAt(i) - f); if (d < bd) { bd = d; best = i; } } show(best); });
  svg.addEventListener('pointerleave', () => { if (document.activeElement !== wrap) hide(); });
  wrap.addEventListener('focus', () => { if (wrap.matches(':focus-visible')) show(at < 0 ? start : at); });
  wrap.addEventListener('blur', hide);
  wrap.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); show((at < 0 ? start : at) + (e.key === 'ArrowRight' ? 1 : -1)); }
    else if (e.key === 'Home') { e.preventDefault(); show(0); } else if (e.key === 'End') { e.preventDefault(); show(n - 1); } else if (e.key === 'Escape') hide();
  });
  return { show, hide };
}
const legendItem = (cls, text, toggle) => {
  const kids = [h('i', { class: 'lg-sw ' + cls, 'aria-hidden': 'true' }), h('span', null, text)];
  if (!toggle) return h('span', { class: 'lg-i' }, ...kids);
  const b = h('button', { type: 'button', class: 'lg-i lg-t', 'aria-pressed': String(toggle.on) }, ...kids);
  b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); toggle.onChange(on); });
  return b;
};

/** hourlyChart({ hours, lastWeek, mer, goal, breakEven, now, unit, format, title, lastLabel, showMer, showLast, promo, onToggle })
    hours: 24 values (null for hours not reached); lastWeek: 24 values for the compare day (step line); mer: 24 running
    MER values (null where it means nothing, e.g. before the ads ramp); goal / breakEven: MER marks (right axis);
    now: the current hour (the lit column), or null for a closed day. unit: the value of one dot (auto when absent).
    The two lines can be switched off from the legend; promo: everything on and the glow up (marketing renders).
    Returns { el, setLines({ mer, last }) }. */
export function hourlyChart(o = {}) {
  const uid = nextId('hc');
  const hours = (o.hours || []).slice(0, 24); while (hours.length < 24) hours.push(null);
  const last = o.lastWeek || null, mer = o.mer || null;
  const promo = !!o.promo;
  let showMer = promo || o.showMer !== false, showLast = promo || o.showLast !== false;
  const rows = o.rows || 24;
  const maxV = Math.max(1, ...hours.map(v => +v || 0), ...(last || []).map(v => +v || 0));
  const unit = o.unit || dotUnit(maxV, rows);
  const W = o.width || 920, padL = 44, padR = mer ? 44 : 14, padT = 26, padB = 24, pitch = o.pitch || 11, r = o.dot || 3.8;
  const plotW = W - padL - padR, colW = plotW / 24, plotH = rows * pitch, H = padT + plotH + padB, base = padT + plotH;
  const cx = i => padL + colW * (i + 0.5);
  const yV = v => base - (v / unit) * pitch;
  /* the MER axis shares the grid: the top of the plot is merMax */
  const merMax = Math.max(4, Math.ceil(Math.max(o.goal || 0, o.breakEven || 0, ...(mer || []).filter(v => v != null)) + 0.5));
  const yM = m => base - (m / merMax) * plotH;
  const nowH = o.now == null ? -1 : o.now;
  const step = niceStep(rows * unit / 4);
  let s = `<svg viewBox="0 0 ${W} ${H}" class="hc-svg${promo ? ' promo' : ''}" role="img" aria-label="${esc(o.title || 'Sales by hour')}, one dot is ${esc(fmt(unit, o.format))}"><defs>
    <linearGradient id="${uid}g" gradientUnits="userSpaceOnUse" x1="0" y1="${base}" x2="0" y2="${padT}"><stop offset="0" style="stop-color:var(--hc-lo)"/><stop offset="1" style="stop-color:var(--hc-hi)"/></linearGradient>
    <filter id="${uid}f" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="4"/></filter></defs>`;
  for (let v = step; v <= rows * unit + 0.001; v += step) {
    const y = r1(yV(v));
    s += `<line class="ch-gl" x1="${padL - 6}" x2="${W - padR}" y1="${y}" y2="${y}"/><text class="ch-ax" x="${padL - 8}" y="${y + 3.5}" text-anchor="end">${esc(fmt(v, o.format, true))}</text>`;
  }
  if (mer) for (let m = 1; m < merMax; m++) s += `<text class="ch-ax ch-ax2 hc-m" x="${W - padR + 8}" y="${r1(yM(m)) + 3.5}">${m}x</text>`;
  for (let i = 0; i < 24; i++) {
    const n = hours[i] == null ? 0 : Math.max(hours[i] > 0 ? 1 : 0, Math.round(hours[i] / unit));
    const cur = i === nowH;
    let g = `<g class="hc-col${cur ? ' cur' : ''}" data-i="${i}">`;
    if (cur) g += `<rect class="hc-nowbg" x="${r1(cx(i) - colW / 2 + 1)}" y="${padT - 6}" width="${r1(colW - 2)}" height="${plotH + 10}" rx="8"/>`;
    for (let k = 0; k < rows; k++) {
      const y = r1(base - pitch * (k + 0.5));
      g += k < n ? `<circle class="hc-d${cur ? ' now' : ''}" style="--d:${i * 22 + k * 10}ms" fill="url(#${uid}g)" cx="${r1(cx(i))}" cy="${y}" r="${r}"/>` : `<circle class="hc-off" cx="${r1(cx(i))}" cy="${y}" r="${r1(r * 0.6)}"/>`;
    }
    s += g + '</g>';
  }
  if (last) {
    let d = ''; last.forEach((v, i) => { if (v == null) return; const y = r1(yV(v)), x0 = r1(cx(i) - colW / 2), x1 = r1(cx(i) + colW / 2); d += (d ? ` L${x0},${y}` : `M${x0},${y}`) + ` L${x1},${y}`; });
    s += `<path class="hc-last" d="${d}"/>`;
  }
  /* the mark's name sits at the left end: the MER line ends on the right (Now), so a right label sat on its end dot */
  const mark = (m, cls, label, dy) => { const y = r1(yM(m)); return `<g class="hc-mk ${cls}"><line x1="${padL - 6}" x2="${W - padR}" y1="${y}" y2="${y}"/><text x="${padL + 2}" y="${y + dy}" text-anchor="start">${esc(label)}</text></g>`; };
  if (mer && o.goal) s += mark(o.goal, 'go', `MER goal ${o.goal}x`, -5);
  if (mer && o.breakEven) s += mark(o.breakEven, 'be', `Break-even ${o.breakEven}x`, 12);
  if (mer) {
    const pts = mer.map((m, i) => (m == null ? null : [cx(i), yM(Math.min(m, merMax))])).filter(Boolean);
    if (pts.length > 1) {
      const d = smooth(pts); const e = pts[pts.length - 1];
      s += `<g class="hc-merg"><path class="hc-merglow" d="${d}" filter="url(#${uid}f)"/><path class="hc-mer" d="${d}"/><circle class="hc-merend" cx="${r1(e[0])}" cy="${r1(e[1])}" r="4"/></g>`;
    }
  }
  for (let i = 0; i < 24; i += 3) if (Math.abs(i - nowH) >= 1) s += `<text class="ch-ax" x="${r1(cx(i))}" y="${H - 6}" text-anchor="middle">${hourTick(i)}</text>`;
  if (nowH >= 0) s += `<text class="ch-ax hc-now" x="${r1(cx(nowH))}" y="${H - 6}" text-anchor="middle">Now</text>`;
  s += '</svg>';
  const svg = svgNode(s);
  const wrap = h('div', { class: 'chwrap hc', tabindex: '0', 'aria-label': (o.title || 'Sales by hour') + '. Use the arrow keys to read each hour.' }, svg);
  const apply = () => { svg.classList.toggle('no-mer', !showMer); svg.classList.toggle('no-last', !showLast); };
  apply();
  const last24 = Math.max(0, ...hours.map((v, i) => (v != null ? i : 0)));
  wireTip(wrap, svg, { n: 24, xAt: i => cx(i) / W, start: nowH >= 0 ? nowH : last24,
    html: i => {
      const v = hours[i];
      const lines = [];
      if (last && last[i] != null) lines.push(`<span>${esc(o.lastLabel || 'Last week')}</span><b>${esc(fmt(last[i], o.format))}</b>`);
      if (mer && mer[i] != null) lines.push(`<span>Running MER</span><b>${mer[i].toFixed(2)}x</b>`);
      return `<div class="t1">${hourName(i)}${i === nowH ? ' so far' : ''}</div><div class="t2">${v == null ? 'Not yet' : esc(fmt(v, o.format === 'money' || !o.format ? 'money_precise' : o.format))}</div><div class="t3">${lines.join('')}</div>`;
    },
    onMove: i => { svg.querySelectorAll('.hc-col.on').forEach(c => c.classList.remove('on')); if (i >= 0) svg.querySelector(`.hc-col[data-i="${i}"]`)?.classList.add('on'); svg.classList.toggle('focus', i >= 0); } });
  const legend = h('div', { class: 'ch-legend', role: 'group', 'aria-label': 'Chart lines' },
    legendItem('dot', `${o.dayLabel || 'Today'}, 1 dot = ${fmt(unit, o.format)}`),
    last ? legendItem('step', o.lastLabel || 'Last week', promo ? null : { on: showLast, onChange: v => { showLast = v; apply(); o.onToggle && o.onToggle({ mer: showMer, last: showLast }); } }) : null,
    mer ? legendItem('line', 'Store MER, right axis', promo ? null : { on: showMer, onChange: v => { showMer = v; apply(); o.onToggle && o.onToggle({ mer: showMer, last: showLast }); } }) : null,
    mer && o.goal ? legendItem('goal', `MER goal ${o.goal}x`) : null,
    mer && o.breakEven ? legendItem('be', `Break-even ${o.breakEven}x`) : null);
  const el = h('div', { class: 'hcbox' + (promo ? ' promo' : '') }, legend, wrap);
  if (!reduced() && !promo) svg.classList.add('enter');
  return { el, svg, unit, setLines({ mer: m, last: l } = {}) { if (m != null) showMer = !!m; if (l != null) showLast = !!l; apply(); } };
}

/** lineArea({ series: [{ label, value }], compare: [{ label, value }], extra: [{ series, label }], goal, goalLabel, format,
    height, title, compareLabel, area })
    A line with a soft area under it and the compare period as a dashed ghost. Goal is a labeled hairline. extra: more
    lines on the same scale (an estimate), drawn dotted with their own legend name and tooltip row. */
export function lineArea(o = {}) {
  const S = o.series || [], C = o.compare || null, E = (o.extra || []).filter(x => x && Array.isArray(x.series) && x.series.length);
  const W = o.width || 640, H = o.height || 200, padL = 44, padR = 12, padT = 12, padB = 22;
  const all = [...S, ...(C || []), ...E.flatMap(x => x.series)].map(p => p.value).filter(v => v != null).concat(o.goal != null ? [o.goal] : []);
  const lo = Math.min(0, ...all), hi = Math.max(1e-9, ...all) * 1.08;
  const n = Math.max(S.length, C ? C.length : 0, ...E.map(x => x.series.length));
  const X = i => padL + (n < 2 ? 0 : (i / (n - 1)) * (W - padL - padR)), Y = v => padT + (1 - (v - lo) / (hi - lo || 1)) * (H - padT - padB);
  const step = niceStep((hi - lo) / 3);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Line chart')}">`;
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) { const y = r1(Y(v)); s += `<line class="ch-gl" x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/><text class="ch-ax" x="${padL - 6}" y="${y + 3.5}" text-anchor="end">${esc(fmt(v, o.format, true))}</text>`; }
  if (o.goal != null) { const y = r1(Y(o.goal)); s += `<g class="hc-mk go"><line x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/><text x="${W - padR}" y="${y - 5}" text-anchor="end">${esc(o.goalLabel || 'Goal ' + fmt(o.goal, o.format))}</text></g>`; }
  const pts = S.map((p, i) => (p.value == null ? null : [X(i), Y(p.value)])).filter(Boolean);
  if (C) { const cp = C.map((p, i) => (p.value == null ? null : [X(i), Y(p.value)])).filter(Boolean); s += `<path class="la-ghost" d="${smooth(cp, 0.16)}"/>`; }
  E.forEach(x => { const ep = x.series.map((p, i) => (p.value == null ? null : [X(i), Y(p.value)])).filter(Boolean); if (ep.length > 1) s += `<path class="la-est" d="${smooth(ep, 0.16)}"/>`; });
  if (pts.length) {
    const d = smooth(pts, 0.16), e = pts[pts.length - 1];
    if (o.area !== false) s += `<path class="la-area" d="${d} L${r1(e[0])},${H - padB} L${r1(pts[0][0])},${H - padB} Z"/>`;
    s += `<path class="la-line" d="${d}"/><circle class="la-end" cx="${r1(e[0])}" cy="${r1(e[1])}" r="3.6"/>`;
  }
  const ticks = n <= 7 && W >= 480 ? [...Array(n).keys()] : [0, Math.floor((n - 1) / 2), n - 1];
  ticks.forEach(i => { const p = S[i] || (C && C[i]); if (p) s += `<text class="ch-ax" x="${r1(X(i))}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}">${esc(pointName(p.label))}</text>`; });
  s += `<line class="la-cur" x1="0" x2="0" y1="${padT}" y2="${H - padB}"/></svg>`;
  const svg = svgNode(s);
  const wrap = h('div', { class: 'chwrap', tabindex: '0', 'aria-label': (o.title || 'Line chart') + '. Use the arrow keys to read each point.' }, svg);
  const cur = svg.querySelector('.la-cur');
  wireTip(wrap, svg, { n, xAt: i => X(i) / W, html: i => {
    const p = S[i] || {}, c = C && C[i];
    const ex = E.map(x => (x.series[i] && x.series[i].value != null ? `<span>${esc(x.label || 'Estimate')}</span><b>${esc(fmt(x.series[i].value, o.format))}</b>` : '')).join('');
    const lab = p.label || (c && c.label) || (E[0] && E[0].series[i] && E[0].series[i].label);
    return `<div class="t1">${esc(pointName(lab))}</div><div class="t2">${p.value == null ? 'Not yet' : esc(fmt(p.value, o.format))}</div>${c || ex ? `<div class="t3">${c ? `<span>${esc(o.compareLabel || 'Compare')}${c.label && c.label !== p.label ? ', ' + esc(pointName(c.label)) : ''}</span><b>${esc(fmt(c.value, o.format))}</b>` : ''}${ex}</div>` : ''}`;
  }, onMove: i => { if (i < 0) { cur.style.opacity = 0; return; } cur.setAttribute('x1', X(i)); cur.setAttribute('x2', X(i)); cur.style.opacity = 1; } });
  const legend = C || E.length ? h('div', { class: 'ch-legend' }, legendItem('line', o.seriesLabel || 'This period'), C ? legendItem('step', o.compareLabel || 'Compare') : null,
    ...E.map(x => legendItem('est', x.label || 'Estimate'))) : null;
  return h('div', { class: 'labox' }, legend, wrap);
}

/** barsChart({ series: [{ label, value }], lit (index, default last), goal, goalLabel, format, height, title, ticks }) */
export function barsChart(o = {}) {
  const S = o.series || [];
  const W = o.width || 560, H = o.height || 180, padT = 14, padB = 20, gap = S.length > 40 ? 1 : 3;
  const max = Math.max(1e-9, ...S.map(p => +p.value || 0), o.goal || 0) * 1.06;
  const bw = (W - gap * (S.length - 1)) / Math.max(1, S.length), base = H - padB, Y = v => base - (v / max) * (H - padT - padB);
  const lit = o.lit == null ? S.length - 1 : o.lit;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Bar chart')}"><line class="ch-base" x1="0" x2="${W}" y1="${base + 0.5}" y2="${base + 0.5}"/>`;
  const step = niceStep(max / 2.5);
  for (let v = step; v < max; v += step) { const y = r1(Y(v)); s += `<line class="ch-gl" x1="0" x2="${W}" y1="${y}" y2="${y}"/><text class="ch-ax ch-ax-in" x="2" y="${y - 4}">${esc(fmt(v, o.format, true))}</text>`; }
  S.forEach((p, i) => { if (p.value == null) return; const y = Y(p.value); s += `<rect class="bc-b${i === lit ? ' lit' : ''}" data-i="${i}" x="${r1(i * (bw + gap))}" y="${r1(y)}" width="${r1(bw)}" height="${r1(base - y)}" rx="${Math.min(3, bw / 2)}"/>`; });
  if (o.goal != null) { const y = r1(Y(o.goal)); s += `<g class="hc-mk go"><line x1="0" x2="${W}" y1="${y}" y2="${y}"/><text x="${W}" y="${y - 5}" text-anchor="end">${esc(o.goalLabel || 'Goal')}</text></g>`; }
  const tk = o.ticks || [0, Math.floor(S.length / 2), S.length - 1];
  tk.forEach(i => { if (S[i]) s += `<text class="ch-ax${i === lit ? ' hc-now' : ''}" x="${r1(i * (bw + gap) + (i === S.length - 1 ? bw : i === 0 ? 0 : bw / 2))}" y="${H - 4}" text-anchor="${i === 0 ? 'start' : i === S.length - 1 ? 'end' : 'middle'}">${esc(pointName(S[i].label))}</text>`; });
  s += '</svg>';
  const svg = svgNode(s);
  const wrap = h('div', { class: 'chwrap', tabindex: '0', 'aria-label': (o.title || 'Bar chart') + '. Use the arrow keys to read each bar.' }, svg);
  wireTip(wrap, svg, { n: S.length, xAt: i => (i * (bw + gap) + bw / 2) / W, html: i => `<div class="t1">${esc(pointName(S[i].label))}</div><div class="t2">${esc(fmt(S[i].value, o.format))}</div>`,
    onMove: i => { svg.querySelectorAll('.bc-b.on').forEach(b => b.classList.remove('on')); if (i >= 0) svg.querySelector(`.bc-b[data-i="${i}"]`)?.classList.add('on'); } });
  return wrap;
}

/** spark(values, { ghost, goal, goalLabel, width, height, label }): a tiny line with an end dot. Decorative unless label. */
export function spark(values, o = {}) {
  const v = (values || []).filter(x => x != null);
  const W = o.width || 200, H = o.height || 44;
  const all = [...v, ...(o.ghost || []).filter(x => x != null), ...(o.goal != null ? [o.goal] : [])];
  const lo = Math.min(...all), hi = Math.max(...all), n = Math.max(v.length, (o.ghost || []).length);
  const X = i => (n < 2 ? 0 : (i / (n - 1)) * W), Y = x => H - 4 - ((x - lo) / (hi - lo || 1)) * (H - 10);
  let s = `<svg viewBox="0 0 ${W} ${H}" class="spk" ${o.label ? `role="img" aria-label="${esc(o.label)}"` : 'aria-hidden="true"'}>`;
  if (o.goal != null) s += `<line class="spk-goal" x1="0" x2="${W}" y1="${r1(Y(o.goal))}" y2="${r1(Y(o.goal))}"/>${o.goalLabel ? `<text class="spk-gt" x="0" y="${r1(Y(o.goal)) - 4}">${esc(o.goalLabel)}</text>` : ''}`;
  if (o.ghost) s += `<path class="la-ghost" d="${smooth(o.ghost.map((x, i) => (x == null ? null : [X(i), Y(x)])).filter(Boolean), 0.16)}"/>`;
  const pts = v.map((x, i) => [X(i), Y(x)]);
  if (pts.length) { const e = pts[pts.length - 1]; s += `<path class="la-line" d="${smooth(pts, 0.16)}"/><circle class="la-end" cx="${r1(e[0])}" cy="${r1(e[1])}" r="3.2"/>`; }
  return svgNode(s + '</svg>');
}

/** The bullet's scale: the top runs to 1.2x the larger of the value and its marks, capped at twice the goal (or
    break-even) so a far-off value never squashes the goal tick; past the cap the value is drawn as an arrow.
    -> { max, over } */
export function bulletScale(value, goal, breakEven, format) {
  const v = +value || 0, mark = Math.max(+goal || 0, +breakEven || 0);
  const cap = mark > 0 ? mark * 2 : Infinity;
  const top = Math.min(Math.max(v, mark) * 1.2, cap);
  if (!(top > 0)) return { max: 1, over: false };
  let max;
  if (format === 'ratio' || !format) max = top >= 2 ? Math.ceil(top) : Math.ceil(top * 2) / 2;
  else { const p = 10 ** Math.floor(Math.log10(top)); max = Math.ceil(top / p) * p; }
  return { max, over: v > max };
}
/** Under or at goal: 'under' | 'met' | null. better: 'up' (MER, ROAS) or 'down' (cost per). */
export function goalStatus(value, goal, better = 'up') {
  if (value == null || goal == null || !isFinite(value) || !isFinite(goal) || goal <= 0) return null;
  return (better === 'down' ? value <= goal : value >= goal) ? 'met' : 'under';
}

/** bullet({ value, goal, breakEven, max, format, label, width, status, better }): one precise bar with goal and
    break-even ticks. status 'under' mutes the fill (shape and the page's word carry it, never color alone); it is
    worked out from value and goal when not given (null turns it off). A value past the top of the scale ends in an
    arrow with its value. */
export function bullet(o = {}) {
  const W = o.width || 360, H = 46, y = 24, f = o.format || 'ratio';
  const sc = o.max ? { max: o.max, over: (+o.value || 0) > o.max } : bulletScale(o.value, o.goal, o.breakEven, f);
  const max = sc.max, over = sc.over && o.value != null;
  const status = o.status !== undefined ? o.status : goalStatus(o.value, o.goal, o.better || 'up');
  const room = over ? 58 : 0, track = W - room;
  const X = v => (Math.min(Math.max(+v || 0, 0), max) / max) * track;
  let s = `<svg viewBox="0 0 ${W} ${H}" class="bul${status ? ' ' + status : ''}" role="img" aria-label="${esc(o.label || 'Value')} ${esc(fmt(o.value, f))}${o.goal != null ? ', goal ' + esc(fmt(o.goal, f)) : ''}${o.breakEven != null ? ', break-even ' + esc(fmt(o.breakEven, f)) : ''}${status === 'under' ? ', under goal' : ''}${over ? ', past the end of the scale' : ''}">`;
  s += `<rect class="bul-track" x="0" y="${y - 4}" width="${r1(track)}" height="8" rx="4"/>`;
  if (o.value != null) {
    const end = X(o.value);
    s += `<rect class="bul-fill" x="0" y="${y - 4}" width="${r1(end)}" height="8" rx="4"/>`;
    if (over) s += `<path class="bul-over" d="M${r1(track + 2)} ${y - 7} L${r1(track + 12)} ${y} L${r1(track + 2)} ${y + 7} Z"/><text class="bul-overv" x="${r1(track + 16)}" y="${y + 4}">${esc(fmt(o.value, f))}</text>`;
    else s += `<circle class="bul-end" cx="${r1(end)}" cy="${y}" r="5.5"/>`;
  }
  const ticks = [[o.breakEven, 'Break-even', 'be'], [o.goal, 'Goal', 'go']].filter(t => t[0] != null);
  ticks.forEach(([v, l, cls]) => {
    const tx = X(v);
    /* labels sit above; when both ticks are close, break-even reads to the left and goal to the right */
    const near = ticks.length === 2 && Math.abs(X(ticks[0][0]) - X(ticks[1][0])) < 110;
    const anchor = near ? (cls === 'be' ? 'end' : 'start') : tx > track - 80 ? 'end' : 'start';
    s += `<line class="bul-tk ${cls}" x1="${r1(tx)}" x2="${r1(tx)}" y1="${y - 9}" y2="${y + 9}"/><text class="bul-lb ${cls}" x="${r1(tx + (anchor === 'end' ? -3 : 3))}" y="${y - 12}" text-anchor="${anchor}">${l} ${esc(fmt(v, f))}</text>`;
  });
  s += `<text class="ch-ax" x="0" y="${H - 1}">${esc(fmt(0, f))}</text><text class="ch-ax" x="${r1(track)}" y="${H - 1}" text-anchor="end">${esc(fmt(max, f))}</text>`;
  return svgNode(s + '</svg>');
}
/** miniBullet({ value, goal, better, width }): the table cell bullet, 52 x 10, the goal as a tick. Decorative (the
    cell prints the number and the word); under goal mutes the fill, past the scale it ends in a small arrow. */
export function miniBullet(o = {}) {
  const W = o.width || 52, v = +o.value || 0, g = +o.goal || 0;
  if (!(g > 0) || o.value == null) return null;
  const status = goalStatus(o.value, o.goal, o.better || 'up');
  const max = Math.min(Math.max(v, g) * 1.15, g * 2), over = v > max, track = over ? W - 6 : W;
  const x = n => Math.max(1, Math.min(track - 1, (n / max) * track)).toFixed(1);
  return svgNode(`<svg class="mbul ${status || ''}" viewBox="0 0 ${W} 10" width="${W}" height="10" aria-hidden="true"><rect class="t" x="0" y="3" width="${track}" height="4" rx="2"/><rect class="f" x="0" y="3" width="${x(v)}" height="4" rx="2"/>${over ? `<path class="o" d="M${track} 1 L${W} 5 L${track} 9 Z"/>` : ''}<line class="g" x1="${x(g)}" x2="${x(g)}" y1="0" y2="10"/></svg>`);
}

/** splitBar({ rows: [{ id, label, value }], format, label, legend }): a 100% bar, one color per source, labeled. */
export function splitBar(o = {}) {
  const rows = (o.rows || []).filter(r => r && r.value > 0);
  const total = rows.reduce((a, r) => a + r.value, 0) || 1;
  const bar = h('div', { class: 'split', role: 'img', 'aria-label': (o.label || 'Split') + ': ' + rows.map(r => `${r.label} ${Math.round((r.value / total) * 100)}%`).join(', ') },
    rows.map(r => h('i', { style: { flexGrow: String(r.value), background: sourceColor(r.id) } })));
  return h('div', { class: 'splitbox' }, bar, o.legend === false ? null : sourceLegend(rows, { format: o.format, total }));
}
/** sourceLegend(rows, { format, total }): a swatch, the name and (with format) the value and share for each source. */
export function sourceLegend(rows, { format, total } = {}) {
  return h('div', { class: 'ch-legend src-legend' }, rows.map(r => h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw sq', style: { background: sourceColor(r.id) }, 'aria-hidden': 'true' }), h('span', null, r.label),
    format && r.value != null ? h('b', { class: 'num' }, fmt(r.value, format) + (total ? ' · ' + Math.round((r.value / total) * 100) + '%' : '')) : null)));
}
