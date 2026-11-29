/* Reports: the two day charts, drawn at their real width (no viewBox scaling, so labels stay 11px on a phone).
   LOCAL HELPER, listed as open: the kit's barsChart / lineArea put y labels inside the plot, scale the SVG down on
   a phone and show two decimals on ratio ticks; these fix that for Reports until the kit takes it.
     dayBars({ days: [{ date, value }], spend, ghost, marks, format, title, ghostLabel })
       bars = store sales by day (solid ember, the last or hovered bar brightest), spend = a step line, ghost = the
       previous period as a dashed line, marks = change counts by day index (a quiet lane under the axis)
     merLine({ days: [{ date, value }], goal, goalLabel, title })
       the goal is named in the legend above the chart (a label on the line ran into the data); the y top is capped near 3x the goal; a day above it is drawn at the top with a cap mark
     salesLine({ days: [{ date, value }], ghost, ghostLabel, title, height })
       the cover's store sales line: day labels, 2 or 3 y ticks, the previous period as a dashed line, the same
       tooltip as the day by day charts
   One tab stop per chart; Left and Right read each day; hover shows the same tooltip. Nothing fetches. */

import { h, tooltip } from '../../kit.js';
import { money } from '../../fmt.js';
import { pointName, goalStatus } from '../../kit/ember.js';
import { numText } from '../../kit/number.js';
import { axisTicks, merScale, bulletLayout } from './model.js';

const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const r1 = n => Math.round(n * 10) / 10;
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const wd = s => WD[new Date(s + 'T12:00:00Z').getUTCDay()];
const fmtAxis = (v, f) => (f === 'ratio' ? (Math.round(v * 10) / 10).toFixed(v >= 10 ? 0 : 1) + 'x' : money(v, { compact: v >= 1000 }));
const fmtTip = (v, f) => (v == null ? 'Not read' : numText(v, f === 'ratio' ? 'ratio' : 'money'));

function frame(o, draw) {
  const tip = h('div', { class: 'rpc-tip', role: 'status', 'aria-live': 'polite' });
  const host = h('div', { class: 'rpc-svg' });
  const wrap = h('div', { class: 'rpc', tabindex: '0', 'aria-label': (o.title || 'Chart') + '. Use the Left and Right keys to read each day.' }, host, tip);
  let idx = -1, geo = null, lastW = 0;
  const paint = () => {
    const w = Math.round(wrap.clientWidth || o.width || 560);
    if (!w || w === lastW) return;
    lastW = w;
    const res = draw(w, w < 480);
    host.innerHTML = res.svg;
    geo = res;
    show(idx);
  };
  const show = i => {
    idx = i;
    host.querySelectorAll('.on').forEach(x => x.classList.remove('on'));
    if (!geo || i < 0 || i >= geo.n) { tip.classList.remove('vis'); return; }
    host.querySelectorAll(`[data-i="${i}"]`).forEach(x => x.classList.add('on'));
    tip.innerHTML = geo.tip(i);
    tip.classList.add('vis');
    const x = geo.x(i), half = 70;
    tip.style.left = Math.max(half, Math.min(lastW - half, x)) + 'px';
  };
  wrap.addEventListener('pointermove', e => { if (!geo) return; const r = wrap.getBoundingClientRect(); show(geo.at(e.clientX - r.left)); });
  wrap.addEventListener('pointerleave', () => show(-1));
  wrap.addEventListener('blur', () => show(-1));
  wrap.addEventListener('keydown', e => {
    if (!geo) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); show(Math.max(0, Math.min(geo.n - 1, (idx < 0 ? (e.key === 'ArrowRight' ? -1 : geo.n) : idx) + (e.key === 'ArrowRight' ? 1 : -1)))); }
    else if (e.key === 'Escape') show(-1);
  });
  try { new ResizeObserver(() => { lastW = lastW && Math.abs((wrap.clientWidth || 0) - lastW) < 2 ? lastW : 0; paint(); }).observe(wrap); } catch {}
  requestAnimationFrame(paint);
  setTimeout(paint, 0);
  return wrap;
}

const xLabels = (days, phone) => {
  const n = days.length;
  if (n <= 7) return days.map((_, i) => i);
  const want = phone ? 3 : 6, step = Math.max(1, Math.round((n - 1) / (want - 1)));
  const out = []; for (let i = 0; i < n; i += step) out.push(i);
  if (out[out.length - 1] !== n - 1) { if (n - 1 - out[out.length - 1] < step / 2) out.pop(); out.push(n - 1); }
  return out;
};
const dayLabel = (d, n) => (n <= 7 ? wd(d) + ' ' + +d.slice(8, 10) : pointName(d));
/* an x label: a week on a phone reads "Mon" over "16" (two lines, never a lone T or S); else one line */
const xText = (cls, x, y, anchor, d, n, phone) => (phone && n <= 7
  ? `<text class="${cls}" x="${r1(x)}" y="${y}" text-anchor="${anchor}"><tspan x="${r1(x)}">${wd(d)}</tspan><tspan x="${r1(x)}" dy="12">${+d.slice(8, 10)}</tspan></text>`
  : `<text class="${cls}" x="${r1(x)}" y="${y}" text-anchor="${anchor}">${esc(dayLabel(d, n))}</text>`);
const twoLine = (n, phone) => (phone && n <= 7 ? 12 : 0);

/** Store sales by day with ad spend as a step line, the previous period as a ghost and change marks. */
export function dayBars(o = {}) {
  const D = o.days || [], S = o.spend || [], G = o.ghost || null, marks = o.marks || null;
  const f = o.format || 'money';
  return frame(o, (W, phone) => {
    const lane = marks && marks.some(Boolean) ? 14 : 0;
    const H = (o.height || (phone ? 180 : 200)) + twoLine(D.length, phone), padL = phone ? 40 : 46, padR = 6, padT = 10, padB = 22 + lane + twoLine(D.length, phone);
    const vals = [...D.map(d => d.value), ...S, ...(G || [])].filter(v => v != null);
    const ticks = axisTicks(Math.max(1, ...vals) * 1.04, phone ? 3 : 4), max = ticks[ticks.length - 1] || 1;
    const n = Math.max(1, D.length), slot = (W - padL - padR) / n, bw = Math.max(2, slot * (n > 20 ? 0.72 : 0.62));
    const base = H - padB, Y = v => base - (v / max) * (base - padT), X = i => padL + slot * i + slot / 2;
    /* one bar color; only a hovered or focused bar lights (o.lit marks one on purpose) */
    const lit = o.lit == null ? -1 : o.lit;
    let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Store sales by day')}">`;
    ticks.forEach(t => { const y = r1(Y(t)); s += `<line class="rpc-gl" x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/><text class="rpc-ax" x="${padL - 6}" y="${y + 3.5}" text-anchor="end">${esc(fmtAxis(t, f))}</text>`; });
    D.forEach((d, i) => { if (d.value == null) return; const y = Y(Math.max(0, d.value)); s += `<rect class="rpc-bar${i === lit ? ' lit' : ''}" data-i="${i}" x="${r1(X(i) - bw / 2)}" y="${r1(y)}" width="${r1(bw)}" height="${r1(Math.max(1, base - y))}" rx="${Math.min(3, bw / 3)}"/>`; });
    if (G && G.some(v => v != null)) {
      const pts = G.map((v, i) => (v == null ? null : `${r1(X(i))},${r1(Y(v))}`)).filter(Boolean);
      s += `<polyline class="rpc-ghost" points="${pts.join(' ')}"/>`;
    }
    if (S.some(v => v != null)) {
      let d = '';
      /* steps meet between bars; a run's first and last step end at their bar's edge, never past it to the axis */
      S.forEach((v, i) => { if (v == null) return; const y = r1(Y(v)), x0 = r1(X(i) - (S[i - 1] == null ? bw / 2 : slot / 2)), x1 = r1(X(i) + (S[i + 1] == null ? bw / 2 : slot / 2)); d += (d && S[i - 1] != null ? ` L${x0},${y}` : ` M${x0},${y}`) + ` L${x1},${y}`; });
      s += `<path class="rpc-step" d="${d.trim()}"/>`;
    }
    s += `<line class="rpc-base" x1="${padL}" x2="${W - padR}" y1="${base + 0.5}" y2="${base + 0.5}"/>`;
    xLabels(D, phone).forEach(i => { s += xText('rpc-ax' + (i === lit ? ' now' : ''), X(i), base + 15, 'middle', D[i].date, n, phone); });
    if (lane) marks.forEach((c, i) => { if (c) s += `<g class="rpc-mk" data-i="${i}"><circle cx="${r1(X(i))}" cy="${H - 6}" r="3.2"/></g>`; });
    s += '</svg>';
    return { svg: s, n, x: X, at: px => Math.max(0, Math.min(n - 1, Math.floor((px - padL) / slot))),
      tip: i => `<div class="t1">${esc(pointName(D[i].date))}, ${wd(D[i].date)}</div><div class="t2">${esc(fmtTip(D[i].value, f))} <span>sales</span></div>`
        + (S.length ? `<div class="t3"><span>Ad spend</span><b>${esc(fmtTip(S[i], 'money'))}</b></div>` : '')
        + (G ? `<div class="t3"><span>${esc(o.ghostLabel || 'Previous')}</span><b>${esc(fmtTip(G[i], f))}</b></div>` : '')
        + (marks && marks[i] ? `<div class="t3"><span>Changes</span><b>${marks[i]}</b></div>` : '') };
  });
}

/** Store MER by day with the goal as a labeled line; one huge day is capped, never allowed to flatten the rest. */
export function merLine(o = {}) {
  const D = o.days || [];
  return frame(o, (W, phone) => {
    const H = (o.height || (phone ? 180 : 200)) + twoLine(D.length, phone), padL = phone ? 40 : 46, padR = 8, padT = 16, padB = 22 + twoLine(D.length, phone);
    const sc = merScale(D.map(d => d.value), o.goal);
    const ticks = axisTicks(sc.max, phone ? 3 : 4).filter(t => t <= sc.max + 1e-9), max = sc.max;
    const n = Math.max(1, D.length), slot = (W - padL - padR) / n;
    const base = H - padB, Y = v => base - (Math.min(v, max) / max) * (base - padT), X = i => padL + slot * i + slot / 2;
    let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Store MER by day')}">`;
    ticks.forEach(t => { const y = r1(Y(t)); s += `<line class="rpc-gl" x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/><text class="rpc-ax" x="${padL - 6}" y="${y + 3.5}" text-anchor="end">${esc(fmtAxis(t, 'ratio'))}</text>`; });
    if (o.goal != null) { const y = r1(Y(o.goal)); s += `<g class="rpc-goal"><title>${esc(o.goalLabel || 'Goal')}</title><line x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/></g>`; }
    const pts = D.map((d, i) => (d.value == null ? null : [X(i), Y(d.value)]));
    const segs = []; let cur = [];
    pts.forEach(p => { if (p) cur.push(p); else if (cur.length) { segs.push(cur); cur = []; } }); if (cur.length) segs.push(cur);
    segs.forEach(sg => { s += `<polyline class="rpc-line" points="${sg.map(p => r1(p[0]) + ',' + r1(p[1])).join(' ')}"/>`; });
    pts.forEach((p, i) => { if (!p) return; const cap = sc.clipped.includes(i); s += cap ? `<g class="rpc-cap" data-i="${i}"><path d="M${r1(p[0] - 5)},${r1(p[1] + 2)} L${r1(p[0])},${r1(p[1] - 4)} L${r1(p[0] + 5)},${r1(p[1] + 2)}"/></g>` : `<circle class="rpc-dot" data-i="${i}" cx="${r1(p[0])}" cy="${r1(p[1])}" r="3"/>`; });
    s += `<line class="rpc-base" x1="${padL}" x2="${W - padR}" y1="${base + 0.5}" y2="${base + 0.5}"/>`;
    xLabels(D, phone).forEach(i => { s += xText('rpc-ax', X(i), base + 15, 'middle', D[i].date, n, phone); });
    s += '</svg>';
    return { svg: s, n, x: X, at: px => Math.max(0, Math.min(n - 1, Math.floor((px - padL) / slot))),
      tip: i => `<div class="t1">${esc(pointName(D[i].date))}, ${wd(D[i].date)}</div><div class="t2">${esc(fmtTip(D[i].value, 'ratio'))} <span>MER</span></div>${sc.clipped.includes(i) ? '<div class="t3"><span>Above the chart top</span></div>' : ''}` };
  });
}

/** The cover's store sales line: area under a line, day labels on x, 2 or 3 y ticks, the previous period dashed. */
export function salesLine(o = {}) {
  const D = o.days || [], G = o.ghost || null;
  return frame(o, (W, phone) => {
    const H = (o.height || (phone ? 170 : 190)) + twoLine(D.length, phone), padL = phone ? 40 : 46, padR = 10, padT = 10, padB = 22 + twoLine(D.length, phone);
    const vals = [...D.map(d => d.value), ...(G || [])].filter(v => v != null);
    const ticks = axisTicks(Math.max(1, ...vals) * 1.04, phone ? 2 : 3), max = ticks[ticks.length - 1] || 1;
    const n = Math.max(1, D.length), span = W - padL - padR;
    const base = H - padB, Y = v => base - (Math.max(0, v) / max) * (base - padT), X = i => padL + (n < 2 ? span / 2 : (i / (n - 1)) * span);
    let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Store sales by day')}">`;
    ticks.forEach(t => { const y = r1(Y(t)); s += `<line class="rpc-gl" x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/><text class="rpc-ax" x="${padL - 6}" y="${y + 3.5}" text-anchor="end">${esc(fmtAxis(t, 'money'))}</text>`; });
    if (G && G.some(v => v != null)) {
      const pts = G.map((v, i) => (v == null ? null : `${r1(X(i))},${r1(Y(v))}`)).filter(Boolean);
      s += `<polyline class="rpc-ghost" points="${pts.join(' ')}"/>`;
    }
    const pts = D.map((d, i) => (d.value == null ? null : [X(i), Y(d.value)]));
    const segs = []; let cur = [];
    pts.forEach(p => { if (p) cur.push(p); else if (cur.length) { segs.push(cur); cur = []; } }); if (cur.length) segs.push(cur);
    segs.forEach(sg => {
      const line = sg.map(p => r1(p[0]) + ',' + r1(p[1])).join(' ');
      if (sg.length > 1) s += `<polygon class="rpc-area" points="${r1(sg[0][0])},${base} ${line} ${r1(sg[sg.length - 1][0])},${base}"/>`;
      s += `<polyline class="rpc-line rpc-sales" points="${line}"/>`;
    });
    pts.forEach((p, i) => { if (p) s += `<circle class="rpc-dot${n > 14 ? ' sm' : ''}" data-i="${i}" cx="${r1(p[0])}" cy="${r1(p[1])}" r="3"/>`; });
    s += `<line class="rpc-base" x1="${padL}" x2="${W - padR}" y1="${base + 0.5}" y2="${base + 0.5}"/>`;
    xLabels(D, phone).forEach(i => { s += xText('rpc-ax', X(i), base + 15, n > 1 && i === 0 ? 'start' : n > 1 && i === n - 1 ? 'end' : 'middle', D[i].date, n, phone); });
    s += '</svg>';
    return { svg: s, n, x: X, at: px => Math.max(0, Math.min(n - 1, n < 2 ? 0 : Math.round((px - padL) / (span / (n - 1))))),
      tip: i => `<div class="t1">${esc(pointName(D[i].date))}, ${wd(D[i].date)}</div><div class="t2">${esc(fmtTip(D[i].value, 'money'))} <span>sales</span></div>`
        + (G ? `<div class="t3"><span>${esc(o.ghostLabel || 'Previous')}</span><b>${esc(fmtTip(G[i], 'money'))}</b></div>` : '')};
  });
}

/** goalBullet({ value, goal, breakEven, max, format, label, better }): the tile and pace bullet, in HTML so its
    labels stay 11px at any width. Labels clamp inside the bullet and stack when the ticks are close (model.js
    bulletLayout). Under goal mutes the fill (the tooltip says it in words). Hover or focus reads the exact numbers. */
export function goalBullet(o = {}) {
  const f = o.format || 'ratio';
  const L = bulletLayout(o);
  const t = v => numText(v, f === 'ratio' ? 'ratio' : 'money');
  const status = o.value == null ? null : goalStatus(o.value, o.goal, o.better || 'up');
  const pct = x => (Math.round(x * 10000) / 100) + '%';
  const labels = L.ticks.map(k => h('span', { class: 'rpb-lb ' + k.cls, style: { left: pct(k.at), transform: `translateX(-${pct(k.at)})`, top: k.row ? '15px' : '0' } }, k.word + ' ' + t(k.value)));
  const marks = L.ticks.map(k => h('i', { class: 'rpb-tk ' + k.cls, style: { left: pct(k.at) } }));
  const el = h('div', { class: 'rpb' + (status ? ' ' + status : ''), tabindex: '0', role: 'img',
    'aria-label': `${o.label || 'Value'} ${t(o.value)}${o.goal != null ? ', goal ' + t(o.goal) : ''}${o.breakEven != null ? ', break-even ' + t(o.breakEven) : ''}${status === 'under' ? ', under goal' : ''}` },
  L.ticks.length ? h('div', { class: 'rpb-lbs', style: { height: (L.rows * 15) + 'px' }, 'aria-hidden': 'true' }, labels) : null,
  h('div', { class: 'rpb-tr', 'aria-hidden': 'true' }, L.fill != null ? h('i', { class: 'rpb-fill', style: { width: pct(L.fill) } }) : null, ...marks,
    L.fill != null ? h('i', { class: 'rpb-end', style: { left: pct(L.fill) } }) : null),
  h('div', { class: 'rpb-ax', 'aria-hidden': 'true' }, h('span', null, t(0)), h('span', null, t(L.max))));
  tooltip(el, () => [h('b', null, (o.label || 'Value') + ' ' + t(o.value)), o.goal != null ? h('span', null, 'Goal ' + t(o.goal)) : null, o.breakEven != null ? h('span', null, 'Break-even ' + t(o.breakEven)) : null,
    status === 'under' ? h('span', null, 'Under goal') : status === 'met' ? h('span', null, 'At or over goal') : null].filter(Boolean));
  return el;
}
