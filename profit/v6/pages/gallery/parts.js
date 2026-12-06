/* #/gallery: the chart forms the Page book asks for that the kit does not have yet. Drawn here so Cole can judge
   them before batch 2; each one is a candidate to move into kit/ (the foundation decides). Same rules as the kit:
   inline SVG or real HTML, the number is always printed or in the tooltip, every chart is one tab stop with a hover
   AND keyboard tooltip of exact values (Left / Right walk the marks), marks only for facts, no written reads. */

import { monotonePath } from '../../kit/curve.js';
import { h, svgNode, tooltip } from '../../kit.js';
import { isV7 } from '../../look.js';
import { chartHover } from '../../kit/hovertip.js';
import { numText } from '../../kit/number.js';
import { fmtValue } from '../../fmt.js';
import { niceStep, pointName, legendItem, sourceColor } from '../../kit/ember.js';
import { sourceLogo } from '../../icons.js';

const r1 = n => Math.round(n * 10) / 10;
const ok = v => v != null && isFinite(+v);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nt = (v, f) => numText(v, f || 'count');
const ax = (v, f) => fmtValue(v, f || 'count', { compact: true });
/* drawing width: a phone draws at phone width so the text stays readable when the SVG scales to its box */
const PW = w => (typeof matchMedia === 'function' && matchMedia('(max-width: 600px)').matches ? 380 : w);
/* every percent a person reads goes through numText (one decimal: 3.0%, 13.4%) */
export const pctText = v => (ok(v) ? numText(v, 'pct') : 'No data');
/* days with at most one decimal (median 22, 25.5) */
export const dayText = v => (ok(v) ? (Number.isInteger(+v) ? String(+v) : (+v).toFixed(1)) : 'No data');
const isPhone = () => typeof matchMedia === 'function' && matchMedia('(max-width: 600px)').matches;
/* 12a, 1p: the hour labels the hourly hero uses */
export const hourName = i => ((i % 12) || 12) + (i < 12 ? 'a' : 'p');

/* one tooltip per chart: marks carry data-i; hover a mark, or focus the chart and use Left / Right */
function wireMarks(wrap, svg, n, html, { xAt } = {}) {
  /* the new look: the one shared box (kit/hovertip.js); the guide and dot sit on the mark under the pointer */
  if (isV7()) {
    const mark = i => svg.querySelector(`[data-i="${i}"]`);
    return chartHover(wrap, svg, { n, start: 0, content: i => html(i),
      ...(xAt ? { xAt } : { pickOnly: true,
        xPx: (i, r) => { const el = mark(i); if (!el) return r.width / 2; const b = el.getBoundingClientRect(); return b.left - r.left + b.width / 2; },
        yPx: (i, r) => { const el = mark(i); return el ? el.getBoundingClientRect().top - r.top : null; } }),
      pick: e => { const t = e.target.closest && e.target.closest('[data-i]'); return t ? +t.dataset.i : null; },
      onMove: i => { svg.querySelectorAll('.gx-on').forEach(e => e.classList.remove('gx-on')); if (i >= 0) svg.querySelectorAll(`[data-i="${i}"]`).forEach(e => e.classList.add('gx-on')); } });
  }
  const tip = h('div', { class: 'chtip', role: 'status', 'aria-live': 'polite' });
  wrap.append(tip);
  let at = -1;
  const place = (i, px) => {
    const W = wrap.clientWidth;
    const el = svg.querySelector(`[data-i="${i}"]`);
    let x = px;
    if (x == null) {
      if (xAt) x = xAt(i) * (svg.getBoundingClientRect().width || W);
      else if (el) { const r = el.getBoundingClientRect(), w = wrap.getBoundingClientRect(); x = r.left - w.left + r.width / 2; }
      else x = W / 2;
    }
    const tw = tip.offsetWidth || 180, right = x + 16 + tw < W;
    tip.style.left = (right ? Math.min(x + 14, Math.max(0, W - tw)) : Math.max(tw, x - 14)) + 'px';
    tip.classList.toggle('left', !right);
  };
  const show = (i, px) => {
    at = Math.max(0, Math.min(n - 1, i));
    tip.innerHTML = html(at);
    svg.querySelectorAll('.gx-on').forEach(e => e.classList.remove('gx-on'));
    svg.querySelectorAll(`[data-i="${at}"]`).forEach(e => e.classList.add('gx-on'));
    place(at, px); tip.classList.add('on');
  };
  const hide = () => { tip.classList.remove('on'); svg.querySelectorAll('.gx-on').forEach(e => e.classList.remove('gx-on')); };
  svg.addEventListener('pointermove', e => {
    const t = e.target.closest && e.target.closest('[data-i]');
    const r = wrap.getBoundingClientRect();
    if (t) return show(+t.dataset.i, e.clientX - r.left);
    if (xAt) { const sr = svg.getBoundingClientRect(); const f = (e.clientX - sr.left) / sr.width; let best = 0, bd = 9; for (let i = 0; i < n; i++) { const d = Math.abs(xAt(i) - f); if (d < bd) { bd = d; best = i; } } show(best, e.clientX - r.left); }
  });
  svg.addEventListener('pointerleave', () => { if (document.activeElement !== wrap) hide(); });
  wrap.addEventListener('focus', () => { if (wrap.matches(':focus-visible')) show(at < 0 ? 0 : at); });
  wrap.addEventListener('blur', hide);
  wrap.addEventListener('keydown', e => {
    if (['ArrowRight', 'ArrowDown'].includes(e.key)) { e.preventDefault(); show((at < 0 ? -1 : at) + 1); }
    else if (['ArrowLeft', 'ArrowUp'].includes(e.key)) { e.preventDefault(); show((at < 0 ? n : at) - 1); }
    else if (e.key === 'Escape') hide();
  });
}
export const chart = (svgStr, title, n, html, o) => {
  const svg = svgNode(svgStr);
  const wrap = h('div', { class: 'chwrap gx-ch', tabindex: '0', 'aria-label': title + '. Use the arrow keys to read each part.' }, svg);
  wireMarks(wrap, svg, n, html, o);
  return wrap;
};
export const t3 = pairs => `<div class="t3">${pairs.filter(Boolean).map(([k, v]) => `<span>${esc(k)}</span><b>${esc(v)}</b>`).join('')}</div>`;

/* ---------- labeled-bin histogram (unequal bins, the median placed inside its own bin) ---------- */
/** binHist({ bins: [{ label, from, to, count }], median, unit, title, total })
    Bars are equal width per named bin (0-7, 8-14, ... days). The median line sits inside the bin that holds it, at its
    place between that bin's edges, so it never lands under the wrong bar. */
export function binHist(o = {}) {
  const B = o.bins || [], W = o.width || PW(560), H = o.height || 180, padT = 30, padB = 22, gap = 4;
  const total = o.total || B.reduce((t, b) => t + b.count, 0) || 1;
  const max = Math.max(1, ...B.map(b => b.count)) * 1.1;
  const bw = (W - gap * (B.length - 1)) / Math.max(1, B.length), base = H - padB, Y = c => base - (c / max) * (H - padT - padB);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Histogram')}"><line class="ch-base" x1="0" x2="${W}" y1="${base + 0.5}" y2="${base + 0.5}"/>`;
  B.forEach((b, i) => { const y = Y(b.count), x = i * (bw + gap); s += `<rect class="gx-bar" data-i="${i}" x="${r1(x)}" y="${r1(y)}" width="${r1(bw)}" height="${r1(Math.max(0, base - y))}" rx="3"/><text class="gx-val" x="${r1(x + bw / 2)}" y="${r1(y - 4)}" text-anchor="middle">${esc(nt(b.count))}</text><text class="ch-ax" x="${r1(x + bw / 2)}" y="${H - 6}" text-anchor="middle">${esc(b.label)}</text>`; });
  let medX = null;
  if (ok(o.median)) {
    const k = B.findIndex(b => o.median >= b.from && o.median <= b.to);
    if (k >= 0) { const b = B[k], span = isFinite(b.to) ? b.to - b.from + 1 : 1; medX = k * (bw + gap) + bw * Math.min(1, (o.median - b.from + 0.5) / span); }
  }
  if (medX != null) s += `<g class="hc-mk go"><line x1="${r1(medX)}" x2="${r1(medX)}" y1="10" y2="${base}"/><text x="${r1(Math.min(medX + 4, W - 110))}" y="8">Median ${esc(dayText(o.median))} days</text></g>`;
  return chart(s + '</svg>', o.title || 'Histogram', B.length, i => { const b = B[i]; return `<div class="t1">${esc(b.label)} days</div><div class="t2">${esc(nt(b.count))} ${esc(o.unit || 'customers')}</div>${t3([['Share', pctText(b.count / total)], ok(o.median) && ['Median', dayText(o.median) + ' days'], b.note && ['Note', b.note]])}`; });
}

/* ---------- stacked columns ---------- */
/** stackCols({ series: [{ label, parts: [{ id, value }] }], keys: [{ id, label, cls }], format, title, marks })
    The first key sits on the baseline (New on the baseline). One tooltip per column lists every part and the total. */
export function stackCols(o = {}) {
  const S = o.series || [], K = o.keys || [], f = o.format || 'money';
  const W = o.width || PW(620), H = o.height || 190, padL = 44, padT = 12, padB = 22, gap = 3;
  const tot = c => c.parts.reduce((t, p) => t + (+p.value || 0), 0);
  const max = Math.max(1e-9, ...S.map(tot)) * 1.08;
  const cw = (W - padL) / Math.max(1, S.length), bw = Math.max(2, cw - gap), base = H - padB, Y = v => (v / max) * (H - padT - padB);
  const step = niceStep(max / 2.5);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Stacked columns')}">`;
  for (let v = step; v <= max; v += step) { const y = r1(base - Y(v)); s += `<line class="ch-gl" x1="${padL}" x2="${W}" y1="${y}" y2="${y}"/><text class="ch-ax" x="${padL - 6}" y="${y + 3.5}" text-anchor="end">${esc(ax(v, f))}</text>`; }
  S.forEach((c, i) => {
    let y = base; const x = padL + i * cw;
    s += `<g data-i="${i}" class="gx-col">`;
    K.forEach(k => { const p = c.parts.find(q => q.id === k.id); const v = p ? +p.value || 0 : 0; const hh = Y(v); if (hh > 0) s += `<rect class="gx-seg ${k.cls || ''}" x="${r1(x)}" y="${r1(y - hh)}" width="${r1(bw)}" height="${r1(hh)}"/>`; y -= hh; });
    s += `<rect class="gx-hit" x="${r1(x)}" y="${padT}" width="${r1(cw)}" height="${base - padT}"/></g>`;
  });
  const tk = S.length <= 8 ? S.map((_, i) => i) : [0, Math.floor((S.length - 1) / 2), S.length - 1];
  tk.forEach(i => { s += `<text class="ch-ax" x="${r1(padL + i * cw + bw / 2)}" y="${H - 6}" text-anchor="middle">${esc(pointName(S[i].label))}</text>`; });
  const el = chart(s + '</svg>', o.title || 'Stacked columns', S.length, i => { const c = S[i]; return `<div class="t1">${esc(o.tipLabel ? o.tipLabel(c) : pointName(c.label))}</div><div class="t2">${esc(nt(tot(c), f))}</div>${t3(K.map(k => { const p = c.parts.find(q => q.id === k.id); return [k.label, nt(p ? p.value : 0, f)]; }))}`; });
  return h('div', { class: 'labox' }, h('div', { class: 'ch-legend' }, K.map(k => h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw sq gx-sw ' + (k.cls || ''), 'aria-hidden': 'true' }), h('span', null, k.label)))), el);
}

/* ---------- mirrored columns (joined up, left down, net line) ---------- */
export function mirrorCols(o = {}) {
  const S = o.series || [], W = o.width || PW(620), H = o.height || 190, padL = 40, padT = 10, padB = 22;
  const max = Math.max(1, ...S.map(x => Math.max(x.up, x.down))) * 1.1;
  const mid = padT + (H - padT - padB) / 2, half = (H - padT - padB) / 2, cw = (W - padL) / Math.max(1, S.length), bw = cw - 3;
  const Y = v => (v / max) * half;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Joined and left')}"><line class="ch-base" x1="${padL}" x2="${W}" y1="${mid}" y2="${mid}"/><text class="ch-ax" x="${padL - 6}" y="${mid - half + 8}" text-anchor="end">${esc(ax(max))}</text><text class="ch-ax" x="${padL - 6}" y="${mid + half}" text-anchor="end">${esc(ax(-max))}</text>`;
  const net = [];
  S.forEach((x, i) => { const cx = padL + i * cw; s += `<g data-i="${i}"><rect class="gx-seg s0" x="${r1(cx)}" y="${r1(mid - Y(x.up))}" width="${r1(bw)}" height="${r1(Y(x.up))}"/><rect class="gx-seg s3" x="${r1(cx)}" y="${mid}" width="${r1(bw)}" height="${r1(Y(x.down))}"/><rect class="gx-hit" x="${r1(cx)}" y="${padT}" width="${r1(cw)}" height="${H - padT - padB}"/></g>`; net.push(`${r1(cx + bw / 2)},${r1(mid - Y(x.up - x.down))}`); });
  s += `<path class="gx-net" d="${monotonePath(net.map(q => q.split(',').map(Number)))}"/>`;
  [0, S.length - 1].forEach(i => { if (S[i]) s += `<text class="ch-ax" x="${r1(padL + i * cw + bw / 2)}" y="${H - 6}" text-anchor="${i ? 'end' : 'start'}">${esc(pointName(S[i].label))}</text>`; });
  const el = chart(s + '</svg>', o.title || 'Joined and left', S.length, i => { const x = S[i]; return `<div class="t1">${esc(pointName(x.label))}</div><div class="t2">${x.up - x.down >= 0 ? '+' : ''}${esc(nt(x.up - x.down))} net</div>${t3([['Joined', nt(x.up)], ['Left', nt(x.down)]])}`; });
  return h('div', { class: 'labox' }, h('div', { class: 'ch-legend' }, h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw sq gx-sw s0' }), 'Joined'), h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw sq gx-sw s3' }), 'Left'), legendItem('line', 'Net')), el);
}

/* ---------- diverging columns (above and below zero) ---------- */
export function diverging(o = {}) {
  const S = o.series || [], f = o.format || 'money', W = o.width || PW(620), H = o.height || 180, padL = 48, padT = 10, padB = 22;
  const hi = Math.max(1, ...S.map(x => x.value)), lo = Math.min(0, ...S.map(x => x.value)), span = (hi - lo) * 1.1 || 1;
  const Y = v => padT + ((hi * 1.05 - v) / span) * (H - padT - padB), zero = Y(0), cw = (W - padL) / Math.max(1, S.length), bw = cw - 3;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Above and below zero')}"><line class="ch-base" x1="${padL}" x2="${W}" y1="${r1(zero)}" y2="${r1(zero)}"/><text class="ch-ax" x="${padL - 6}" y="${r1(zero) + 3.5}" text-anchor="end">$0</text><text class="ch-ax" x="${padL - 6}" y="${r1(Y(hi)) + 8}" text-anchor="end">${esc(ax(hi, f))}</text>${lo < 0 ? `<text class="ch-ax" x="${padL - 6}" y="${r1(Y(lo))}" text-anchor="end">${esc(ax(lo, f))}</text>` : ''}`;
  S.forEach((x, i) => { const y = Y(Math.max(0, x.value)), hh = Math.abs(Y(x.value) - zero); s += `<rect data-i="${i}" class="gx-seg ${x.value < 0 ? 'neg' : 's0'}" x="${r1(padL + i * cw)}" y="${r1(x.value < 0 ? zero : y)}" width="${r1(bw)}" height="${r1(Math.max(1, hh))}"/>`; });
  [0, S.length - 1].forEach(i => { if (S[i]) s += `<text class="ch-ax" x="${r1(padL + i * cw + bw / 2)}" y="${H - 6}" text-anchor="${i ? 'end' : 'start'}">${esc(pointName(S[i].label))}</text>`; });
  return chart(s + '</svg>', o.title || 'Above and below zero', S.length, i => { const x = S[i]; return `<div class="t1">${esc(pointName(x.label))}</div><div class="t2">${esc(nt(x.value, f))}</div>${x.note ? t3(x.note) : ''}`; });
}

/* ---------- dumbbell rows (before and after, or two counts) ---------- */
export function dumbbell(o = {}) {
  const R = o.rows || [], f = o.format || 'money', W = o.width || PW(560), rowH = 30, padL = o.labelW || 190, padR = 70, H = R.length * rowH + 24;
  const vals = R.flatMap(r => [r.a, r.b, r.c]).filter(ok), max = Math.max(1e-9, ...vals) * 1.1, min = o.zero === false ? Math.min(...vals) * 0.9 : 0;
  const X = v => padL + ((v - min) / (max - min || 1)) * (W - padL - padR);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Dumbbell')}">`;
  R.forEach((r, i) => {
    const y = 14 + i * rowH;
    s += `<g data-i="${i}"><rect class="gx-hit" x="0" y="${y - 12}" width="${W}" height="${rowH}"/><text class="gx-lab" x="${padL - 10}" y="${y + 4}" text-anchor="end">${esc(String(r.label).slice(0, 30))}</text><line class="ch-gl" x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/>`;
    if (ok(r.a) && ok(r.b)) s += `<line class="gx-db" x1="${r1(X(r.a))}" x2="${r1(X(r.b))}" y1="${y}" y2="${y}"/>`;
    if (ok(r.a)) s += `<circle class="gx-dot a" cx="${r1(X(r.a))}" cy="${y}" r="5"/>`;
    if (ok(r.c)) s += `<rect class="gx-dot c" x="${r1(X(r.c) - 4.5)}" y="${y - 4.5}" width="9" height="9" rx="1.5"/>`;
    if (ok(r.b)) s += `<circle class="gx-dot b" cx="${r1(X(r.b))}" cy="${y}" r="5"/><text class="gx-val" x="${W - padR + 8}" y="${y + 4}">${esc(nt(r.b, f))}</text>`;
    s += '</g>';
  });
  if (ok(o.mark)) { const x = r1(X(o.mark)); s += `<g class="hc-mk go"><line x1="${x}" x2="${x}" y1="2" y2="${H - 14}"/><text x="${x + 4}" y="${H - 2}">${esc(o.markLabel || '')}</text></g>`; }
  const el = chart(s + '</svg>', o.title || 'Dumbbell', R.length, i => { const r = R[i]; return `<div class="t1">${esc(r.label)}</div><div class="t2">${esc(nt(r.b, f))}</div>${t3([[o.aLabel || 'Before', ok(r.a) ? nt(r.a, f) : 'Not live'], [o.bLabel || 'After', nt(r.b, f)], o.cLabel && [o.cLabel, nt(r.c, f)]])}`; });
  return h('div', { class: 'labox' }, h('div', { class: 'ch-legend' }, h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw gx-dsw a' }), o.aLabel || 'Before'), h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw gx-dsw b' }), o.bLabel || 'After'), o.cLabel ? h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw sq gx-dsw c' }), o.cLabel) : null), el);
}

/* ---------- waterfall as statement rows ---------- */
/** waterfall({ rows: [{ label, value, kind: 'total' | undefined }], format }) a minus value steps left, a total is a
    full bar from zero. Reads down the page like a statement. */
export function waterfall(o = {}) {
  const R = o.rows || [], f = o.format || 'money', W = o.width || PW(560), rowH = 28, padL = o.labelW || 160, padR = 86, H = R.length * rowH + 8;
  let run = 0; const steps = R.map(r => { if (r.kind === 'total') { run = r.value; return { a: 0, b: r.value }; } const a = run; run += r.value; return { a, b: run }; });
  const max = Math.max(1e-9, ...steps.flatMap(x => [x.a, x.b])) * 1.04, min = Math.min(0, ...steps.flatMap(x => [x.a, x.b]));
  const X = v => padL + ((v - min) / (max - min || 1)) * (W - padL - padR);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Waterfall')}">`;
  R.forEach((r, i) => {
    const y = 4 + i * rowH, st = steps[i], x0 = X(Math.min(st.a, st.b)), x1 = X(Math.max(st.a, st.b));
    s += `<g data-i="${i}"><rect class="gx-hit" x="0" y="${y}" width="${W}" height="${rowH}"/><text class="gx-lab${r.kind === 'total' ? ' b' : ''}" x="${padL - 10}" y="${y + 18}" text-anchor="end">${esc(r.label)}</text><rect class="gx-seg ${r.kind === 'total' ? 's0' : r.value < 0 ? 'neg' : 's1'}" x="${r1(x0)}" y="${y + 6}" width="${r1(Math.max(2, x1 - x0))}" height="${rowH - 12}" rx="3"/><text class="gx-val${r.kind === 'total' ? ' b' : ''}" x="${W - 4}" y="${y + 18}" text-anchor="end">${r.value < 0 ? '−' : ''}${esc(nt(Math.abs(r.value), f))}</text></g>`;
  });
  const first = R.find(r => r.kind === 'total');
  return chart(s + '</svg>', o.title || 'Waterfall', R.length, i => { const r = R[i]; return `<div class="t1">${esc(r.label)}</div><div class="t2">${r.value < 0 ? '−' : ''}${esc(nt(Math.abs(r.value), f))}</div>${first && first.value ? t3([['Share of ' + first.label.toLowerCase(), pctText(Math.abs(r.value) / first.value)]]) : ''}`; });
}

/* ---------- ranked bars (pictures or a logo chain beside the name) ---------- */
/** rankBars({ rows: [{ label, value, thumb, chain: [source ids], prev, note }], format, unit, title }) */
export function rankBars(o = {}) {
  const R = o.rows || [], f = o.format || 'count', max = Math.max(1e-9, ...R.map(r => Math.max(r.value, r.prev || 0)));
  const total = o.total || R.reduce((t, r) => t + r.value, 0);
  const list = h('ol', { class: 'gx-rank', 'aria-label': o.title || 'Ranked list' }, R.map(r => {
    const li = h('li', { tabindex: '0' },
      h('span', { class: 'gx-rk-n' }, r.thumb ? h('img', { src: r.thumb, alt: '', width: 28, height: 28, loading: 'lazy', class: 'gx-th' }) : null,
        r.chain ? h('span', { class: 'gx-chain' }, r.chain.map((c, k) => [k ? h('span', { class: 'gx-arr', 'aria-hidden': 'true' }, '›') : null, svgNode(sourceLogo(c.id, 16)), h('span', { class: 'gx-cn' }, c.label)])) : h('span', { class: 'gx-nm' }, r.label)),
      h('span', { class: 'gx-rk-bar', 'aria-hidden': 'true' }, h('b', { style: { width: (r.value / max * 100).toFixed(1) + '%' } }), ok(r.prev) ? h('i', { style: { left: (r.prev / max * 100).toFixed(1) + '%' } }) : null),
      h('span', { class: 'gx-rk-v num' }, nt(r.value, f), o.share && total ? h('small', null, ' ' + pctText(r.value / total)) : null));
    tooltip(li, () => [h('b', null, r.label), h('span', null, `${nt(r.value, f)} ${o.unit || ''}`.trim()), total ? h('span', null, pctText(r.value / total) + ' of all') : null, ok(r.prev) ? h('span', null, 'Previous period ' + nt(r.prev, f)) : null], { delay: 0 });
    return li;
  }));
  return list;
}

/* ---------- meter rows (budget pace) ---------- */
/** meterRows({ rows: [{ id, label, value, max, tick, tickLabel }], format }) bar = spent of budget, tick = where it
    should be by today. */
export function meterRows(o = {}) {
  const f = o.format || 'money';
  return h('div', { class: 'gx-meters' }, (o.rows || []).map(r => {
    const w = Math.min(1, r.value / (r.max || 1));
    const row = h('div', { class: 'gx-mt', tabindex: '0' },
      h('span', { class: 'gx-mt-l' }, r.id ? svgNode(sourceLogo(r.id, 16)) : null, h('span', null, r.label)),
      h('span', { class: 'gx-mt-bar', 'aria-hidden': 'true' }, h('b', { style: { width: (w * 100).toFixed(1) + '%' } }), ok(r.tick) ? h('i', { style: { left: (r.tick * 100).toFixed(1) + '%' } }) : null),
      h('span', { class: 'gx-mt-v num' }, nt(r.value, f), h('small', null, ' of ' + nt(r.max, f))));
    tooltip(row, () => [h('b', null, r.label), h('span', null, `${nt(r.value, f)} of ${nt(r.max, f)} (${pctText(r.value / r.max)})`), ok(r.tick) ? h('span', null, (r.tickLabel || 'Month gone') + ' ' + pctText(r.tick)) : null], { delay: 0 });
    return row;
  }));
}

export { segBars } from './parts2.js';

/* ---------- lanes on a day ruler (coming up, restocks) ---------- */
/** lanes({ start, days, today, lanes: [{ label, items: [{ from, to, label, late }] }] }) day offsets from start. */
export function lanes(o = {}) {
  const L = o.lanes || [], n = o.days || 14, W = o.width || PW(640), padL = 90, laneH = 30, padT = 22, H = padT + L.length * laneH + 6;
  const cw = (W - padL) / n, X = d => padL + d * cw;
  const day = i => { const t = new Date(o.start + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + i); return t.toISOString().slice(0, 10); };
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Lanes')}">`;
  for (let i = 0; i < n; i += Math.max(1, Math.round(n / 7))) s += `<text class="ch-ax" x="${r1(X(i) + 2)}" y="12">${esc(pointName(day(i)))}</text><line class="ch-gl" x1="${r1(X(i))}" x2="${r1(X(i))}" y1="16" y2="${H}"/>`;
  const flat = [];
  L.forEach((ln, li) => {
    const y = padT + li * laneH;
    s += `<text class="gx-lab" x="${padL - 10}" y="${y + 18}" text-anchor="end">${esc(ln.label)}</text>`;
    ln.items.forEach(it => { const k = flat.length; flat.push({ ln, it }); const x0 = X(it.from), x1 = X(it.to + 1); s += `<g data-i="${k}"><rect class="gx-lane${it.late ? ' late' : ''}" x="${r1(x0 + 1)}" y="${y + 5}" width="${r1(Math.max(6, x1 - x0 - 2))}" height="${laneH - 10}" rx="6"/>${x1 - x0 > 70 ? `<text class="gx-lt" x="${r1(x0 + 8)}" y="${y + 19}">${esc(it.label.slice(0, Math.floor((x1 - x0) / 7)))}</text>` : ''}</g>`; if (it.late) s += `<rect class="gx-late" x="${r1(x1 - 1)}" y="${y + 5}" width="${r1(it.late * cw)}" height="${laneH - 10}" rx="6"/>`; });
  });
  if (ok(o.today)) { const x = r1(X(o.today) + cw / 2); s += `<g class="hc-mk go"><line x1="${x}" x2="${x}" y1="14" y2="${H}"/><text x="${x + 4}" y="${H - 2}">Today</text></g>`; }
  return chart(s + '</svg>', o.title || 'Lanes', flat.length, i => { const { ln, it } = flat[i]; return `<div class="t1">${esc(ln.label)}</div><div class="t2" style="font-size:15px">${esc(it.label)}</div>${t3([['From', pointName(day(it.from))], ['To', pointName(day(it.to))], it.late && ['Late by', it.late + ' days']])}`; });
}

/* ---------- funnel steps ---------- */
export function funnelSteps(o = {}) {
  const S = o.steps || [], top = (S[0] && S[0].value) || 1, W = o.width || PW(600), rowH = 34, padL = 120, H = S.length * rowH + 4;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Funnel')}">`;
  S.forEach((st, i) => { const y = 2 + i * rowH, w = Math.max(3, (st.value / top) * (W - padL - 120)); s += `<g data-i="${i}"><rect class="gx-hit" x="0" y="${y}" width="${W}" height="${rowH}"/><text class="gx-lab" x="${padL - 10}" y="${y + 20}" text-anchor="end">${esc(st.label)}</text><rect class="gx-seg s0" x="${padL}" y="${y + 6}" width="${r1(w)}" height="${rowH - 12}" rx="3" style="opacity:${(1 - i * 0.13).toFixed(2)}"/><text class="gx-val" x="${r1(padL + w + 8)}" y="${y + 20}">${esc(nt(st.value))}${i ? '  ' + pctText(st.value / S[i - 1].value) : ''}</text></g>`; });
  return chart(s + '</svg>', o.title || 'Funnel', S.length, i => { const st = S[i]; return `<div class="t1">${esc(st.label)}</div><div class="t2">${esc(nt(st.value))}</div>${t3([i && ['Of the step before', pctText(st.value / S[i - 1].value)], ['Of the first step', pctText(st.value / top)]])}`; });
}

/* ---------- month grid (calendar with a sales column per day) ---------- */
export function monthGrid(o = {}) {
  const D = o.days || [], f = o.format || 'money', max = Math.max(1e-9, ...D.map(d => d.value || 0));
  if (!D.length) return h('p', { class: 'muted' }, 'No days');
  const first = new Date(D[0].date + 'T12:00:00Z').getUTCDay(), lead = (first + 6) % 7;
  const cells = [...Array(lead).fill(null), ...D];
  return h('div', { class: 'gx-cal', role: 'table', 'aria-label': o.title || 'Month' },
    h('div', { class: 'gx-cal-h', role: 'row' }, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => h('span', { role: 'columnheader' }, d))),
    h('div', { class: 'gx-cal-b' }, cells.map(c => {
      if (!c) return h('span', { class: 'gx-cd nil', 'aria-hidden': 'true' });
      const el = h('span', { class: 'gx-cd' + (c.sale ? ' sale' : ''), tabindex: '0', role: 'cell' }, h('small', null, +c.date.slice(8)), ok(c.value) ? h('i', { style: { height: (c.value / max * 100).toFixed(0) + '%' }, 'aria-hidden': 'true' }) : null, c.sale ? h('em', null, c.sale) : null);
      tooltip(el, () => [h('b', null, pointName(c.date)), h('span', null, ok(c.value) ? nt(c.value, f) + ' store sales' : 'Not over yet'), c.sale ? h('span', null, c.sale) : null], { delay: 0 });
      return el;
    })));
}

/* ---------- 24 slot micro bars (one per brand row) ---------- */
export function microBars(values, o = {}) {
  const V = values || [], W = 120, H = 24, max = Math.max(1e-9, ...V), bw = W / 24;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label || 'By hour')}">`;
  V.forEach((v, i) => { const hh = Math.max(1, (v / max) * (H - 2)); s += `<rect data-i="${i}" class="gx-seg s0" x="${r1(i * bw + 0.5)}" y="${r1(H - hh)}" width="${r1(bw - 1)}" height="${r1(hh)}"/>`; });
  const el = chart(s + '</svg>', o.label || 'By hour', V.length, i => `<div class="t1">${hourName(i)} to ${hourName((i + 1) % 24)}</div><div class="t2">${esc(nt(V[i], 'money'))}</div>`, { xAt: i => (i + 0.5) / 24 });
  el.classList.add('gx-micro');
  return el;
}
