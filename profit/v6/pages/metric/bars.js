/* The metric panel's day bars (a local helper; the kit's barsChart has no compare outline, weekend tint, change
   lane or partial day). One series of ember bars; behind each a hollow outline of the compare day; a dashed named
   goal line (only where a per day goal means something: ratios and costs); weekend columns tinted; labels on the
   highest, lowest and last bar; today hatched "so far". A change lane under the axis marks the days something was
   changed (a fact, from the change log). One tab stop; Left and Right read each day.
     dayBars({ series, compare, goal, goalLabel, format, partialLast, changes: { 'YYYY-MM-DD': [Change] }, title,
               compareLabel, height, small })
   Returns the element. Nothing here works a number out: it places what the metrics layer returned. */

import { h, svgNode } from '../../kit.js';
import { fmtValue } from '../../fmt.js';
import { pointName, niceStep } from '../../kit/ember.js';
import { labelIndexes, bulletScale } from './logic.js';

const r1 = n => Math.round(n * 10) / 10;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const dow = d => (/^\d{4}-\d{2}-\d{2}$/.test(d || '') ? new Date(d + 'T12:00:00Z').getUTCDay() : null);
let seq = 0;

export function dayBars(o = {}) {
  const S = o.series || [], C = o.compare || null, f = o.format || 'money';
  const n = S.length;
  const W = o.width || 700, small = !!o.small, H = o.height || (small ? 64 : 220);
  const lane = !small && o.changes ? 22 : 0;
  const dayLbl = small && o.labels && n <= 14;
  const padL = small ? 0 : 44, padR = small ? 0 : 8, padT = small ? 4 : 18, padB = small ? (dayLbl ? 15 : 4) : 22;
  const plotH = H - padT - padB;
  const vals = [...S, ...(C || [])].map(p => (p ? p.value : null)).filter(v => v != null && isFinite(v));
  const max = Math.max(1e-9, ...vals, o.goal != null ? o.goal : 0) * 1.08;
  const colW = (W - padL - padR) / Math.max(1, n);
  const bw = Math.max(2, Math.min(36, colW * (n > 40 ? 0.86 : 0.62)));
  const outline = !!C && n <= 31 && !small;
  const x = i => padL + colW * i + colW / 2;
  const base = padT + plotH, Y = v => base - (Math.max(0, v) / max) * plotH;
  const id = 'db' + (++seq);
  let s = `<svg viewBox="0 0 ${W} ${H + lane}" class="mx-bars${small ? ' sm' : ''}" role="img" aria-label="${esc(o.title || 'Bars by day')}"><defs>
    <linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="mx-g0"/><stop offset="1" class="mx-g1"/></linearGradient>
    <pattern id="${id}h" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" class="mx-hatch-bg"/><line x1="0" y1="0" x2="0" y2="6" class="mx-hatch"/></pattern></defs>`;
  if (!small) {
    S.forEach((p, i) => { const d = dow(p && p.date); if (d === 0 || d === 6) s += `<rect class="mx-wknd" x="${r1(padL + colW * i)}" y="${padT - 6}" width="${r1(colW)}" height="${plotH + 6}"/>`; });
    const step = niceStep(max / 3);
    for (let v = step; v < max; v += step) { const y = r1(Y(v)); s += `<line class="ch-gl" x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/><text class="ch-ax" x="${padL - 6}" y="${y + 3.5}" text-anchor="end">${esc(fmtValue(v, f, { compact: true }))}</text>`; }
  }
  s += `<line class="ch-base" x1="${padL}" x2="${W - padR}" y1="${base + 0.5}" y2="${base + 0.5}"/>`;
  if (outline) C.forEach((p, i) => { if (!p || p.value == null || i >= n) return; const y = Y(p.value); s += `<rect class="mx-out" x="${r1(x(i) - bw / 2 - 3)}" y="${r1(y)}" width="${r1(bw + 6)}" height="${r1(base - y)}" rx="3"/>`; });
  S.forEach((p, i) => {
    if (!p || p.value == null) return;
    const y = Y(p.value), part = o.partialLast && i === n - 1, last = i === n - 1;
    /* main bars: the ember gradient; small part bars: muted past days, the last day in ember (mockup D's mini bars) */
    const cls = 'mx-b' + (part ? ' part' : '') + (small ? (last ? ' now' : ' dim') : '');
    const fill = part ? ` fill="url(#${id}h)"` : (!small || last ? ` fill="url(#${id}g)"` : '');
    s += `<rect class="${cls}" data-i="${i}" x="${r1(x(i) - bw / 2)}" y="${r1(y)}" width="${r1(bw)}" height="${r1(Math.max(1, base - y))}" rx="${Math.min(4, bw / 3)}"${fill}/>`;
  });
  if (dayLbl) S.forEach((p, i) => { const d = dow(p && p.date); if (d == null) return; s += `<text class="mx-dl${i === n - 1 ? ' now' : ''}" x="${r1(x(i))}" y="${H - 2}" text-anchor="middle">${DOW[d].slice(0, 2)}</text>`; });
  if (o.goal != null && !small) {
    const y = r1(Y(o.goal));
    s += `<g class="mx-goal"><line x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/></g>`;
  }
  if (!small) {
    labelIndexes(S).forEach(i => { const p = S[i]; const y = Y(p.value); s += `<text class="mx-lbl" x="${r1(x(i))}" y="${r1(Math.max(padT + 2, y - 6))}" text-anchor="middle">${esc(fmtValue(p.value, f, { compact: true }))}</text>`; });
    const every = n <= 8 ? 1 : n <= 16 ? 2 : n <= 31 ? 4 : Math.ceil(n / 7);
    S.forEach((p, i) => {
      if (i % every && i !== n - 1) return;
      if (i !== n - 1 && n - 1 - i < every / 2 + 0.5 && every > 1) return;
      const last = i === n - 1;
      const label = n <= 8 ? (DOW[dow(p.date)] || '') + ' ' + pointName(p.date).split(' ')[1] : pointName(p.date);
      s += `<text class="ch-ax${last ? ' mx-last' : ''}" x="${r1(x(i))}" y="${H - 6}" text-anchor="middle">${esc(last && o.partialLast ? 'Today' : label)}</text>`;
    });
  }
  if (lane) {
    const ly = H + 4;
    s += `<rect class="mx-lane" x="${padL}" y="${ly}" width="${W - padL - padR}" height="14" rx="3"/>`;
    S.forEach((p, i) => { const c = o.changes[p && p.date]; if (!c || !c.length) return; s += c.length > 1 ? `<g class="mx-chg"><circle cx="${r1(x(i))}" cy="${ly + 7}" r="6"/><text x="${r1(x(i))}" y="${ly + 10}" text-anchor="middle">${c.length}</text></g>` : `<g class="mx-chg one"><circle cx="${r1(x(i))}" cy="${ly + 7}" r="3.5"/></g>`; });
  }
  s += `<line class="mx-cur" x1="0" x2="0" y1="${padT}" y2="${base}"/></svg>`;
  const svg = svgNode(s);
  if (small) return h('div', { class: 'mx-part-ch' }, svg);
  const tip = h('div', { class: 'chtip', role: 'status', 'aria-live': 'polite' });
  const wrap = h('div', { class: 'chwrap mx-chart', tabindex: '0', 'aria-label': (o.title || 'Bars by day') + '. Use the arrow keys to read each day.' }, svg, tip);
  const cur = svg.querySelector('.mx-cur');
  let at = -1;
  const show = i => {
    if (!n) return;
    at = Math.max(0, Math.min(n - 1, i));
    const p = S[at], c = C && C[at], chg = o.changes && o.changes[p.date];
    const part = o.partialLast && at === n - 1;
    tip.innerHTML = `<div class="t1">${esc((DOW[dow(p.date)] || '') + ' ' + pointName(p.date))}${part ? ' so far' : ''}</div><div class="t2">${esc(fmtValue(p.value, f === 'money' ? 'money_precise' : f))}</div>`
      + (c ? `<div class="t3"><span>${esc(o.compareLabel || 'Compare')}, ${esc(pointName(c.date))}</span><b>${esc(fmtValue(c.value, f === 'money' ? 'money_precise' : f))}</b></div>` : '')
      + (chg && chg.length ? `<div class="t3 mx-tchg">${chg.slice(0, 3).map(x => `<span>${esc(x.summary || 'Change')}</span>`).join('')}${chg.length > 3 ? `<span>+${chg.length - 3} more</span>` : ''}</div>` : '');
    const Wpx = wrap.clientWidth, px = (x(at) / W) * (svg.getBoundingClientRect().width || Wpx);
    const right = px + 200 < Wpx;
    tip.style.left = (right ? px + 14 : px - 14) + 'px'; tip.classList.toggle('left', !right); tip.classList.add('on');
    cur.setAttribute('x1', x(at)); cur.setAttribute('x2', x(at)); cur.style.opacity = 1;
    svg.querySelectorAll('.mx-b.on').forEach(b => b.classList.remove('on')); svg.querySelector(`.mx-b[data-i="${at}"]`)?.classList.add('on');
  };
  const hide = () => { tip.classList.remove('on'); cur.style.opacity = 0; svg.querySelectorAll('.mx-b.on').forEach(b => b.classList.remove('on')); };
  svg.addEventListener('pointermove', e => { const r = svg.getBoundingClientRect(); const fx = ((e.clientX - r.left) / r.width) * W; show(Math.floor((fx - padL) / colW)); });
  svg.addEventListener('pointerleave', () => { if (document.activeElement !== wrap) hide(); });
  wrap.addEventListener('focus', () => { if (wrap.matches(':focus-visible')) show(at < 0 ? n - 1 : at); });
  wrap.addEventListener('blur', hide);
  wrap.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); show((at < 0 ? n - 1 : at) + (e.key === 'ArrowRight' ? 1 : -1)); } else if (e.key === 'Home') { e.preventDefault(); show(0); } else if (e.key === 'End') { e.preventDefault(); show(n - 1); } else if (e.key === 'Escape') hide(); });
  return wrap;
}

/* The goal bullet (a local helper; the kit's bullet clamps a value past its top and has no arrow). The scale is
   capped at about twice the goal or break-even, so the goal tick keeps its place; a value past the top ends the
   bar in an arrow with the value printed. Ticks: goal, and break-even where the brand has one.
     goalBullet({ value, goal, breakEven, format, label, width }) */
export function goalBullet(o = {}) {
  const W = o.width || 360, H = 46, y = 24, f = o.format || 'ratio';
  const { max, over } = bulletScale(o.value, o.goal, o.breakEven, f);
  const room = over ? 54 : 0, track = W - room;
  const X = v => (Math.min(Math.max(+v || 0, 0), max) / max) * track;
  const F = v => fmtValue(v, f);
  let s = `<svg viewBox="0 0 ${W} ${H}" class="bul mx-bul" role="img" aria-label="${esc(o.label || 'Value')} ${esc(F(o.value))}${o.goal != null ? ', goal ' + esc(F(o.goal)) : ''}${o.breakEven != null ? ', break-even ' + esc(F(o.breakEven)) : ''}${over ? ', past the end of the scale' : ''}">`;
  s += `<rect class="bul-track" x="0" y="${y - 4}" width="${r1(track)}" height="8" rx="4"/>`;
  if (o.value != null) {
    const end = X(o.value);
    s += `<rect class="bul-fill" x="0" y="${y - 4}" width="${r1(end)}" height="8" rx="4"/>`;
    if (over) s += `<path class="mx-over" d="M${r1(track + 2)} ${y - 7} L${r1(track + 12)} ${y} L${r1(track + 2)} ${y + 7} Z"/><text class="mx-overv" x="${r1(track + 16)}" y="${y + 4}">${esc(F(o.value))}</text>`;
    else s += `<circle class="bul-end" cx="${r1(end)}" cy="${y}" r="5.5"/>`;
  }
  const ticks = [[o.breakEven, 'Break-even', 'be'], [o.goal, 'Goal', 'go']].filter(t => t[0] != null);
  ticks.forEach(([v, l, cls], i) => {
    const tx = X(v);
    /* labels sit above; when both ticks are close, break-even reads to the left and goal to the right */
    const near = ticks.length === 2 && Math.abs(X(ticks[0][0]) - X(ticks[1][0])) < 110;
    const anchor = near ? (cls === 'be' ? 'end' : 'start') : tx > track - 80 ? 'end' : 'start';
    s += `<line class="bul-tk ${cls}" x1="${r1(tx)}" x2="${r1(tx)}" y1="${y - 9}" y2="${y + 9}"/><text class="bul-lb ${cls}" x="${r1(tx + (anchor === 'end' ? -3 : 3))}" y="${y - 12}" text-anchor="${anchor}">${l} ${esc(F(v))}</text>`;
  });
  s += `<text class="ch-ax" x="0" y="${H - 1}">${esc(F(0))}</text><text class="ch-ax" x="${r1(track)}" y="${H - 1}" text-anchor="end">${esc(F(max))}</text>`;
  return svgNode(s + '</svg>');
}

/* Chart or table (DV-13): one quiet two-button switch over a chart; Table shows the same numbers as rows.
     chartOrTable(chartEl, { columns: [{ label, get, num }], rows, title })   -> element */
export function chartOrTable(chartEl, { columns, rows, title } = {}) {
  if (!columns || !rows || !rows.length) return chartEl;
  const box = h('div', { class: 'mx-cot' });
  const tbl = h('div', { class: 'mx-tw mx-cot-t', hidden: true }, h('table', { class: 'mx-t' },
    h('thead', null, h('tr', null, columns.map(c => h('th', null, c.label)))),
    h('tbody', null, rows.map((r, i) => h('tr', null, columns.map(c => h('td', null, c.get(r, i) == null ? '' : String(c.get(r, i)))))))));
  const btn = (id, label) => h('button', { type: 'button', 'data-v': id, 'aria-pressed': String(id === 'chart') }, label);
  const sw = h('div', { class: 'mx-sw no-export', role: 'group', 'aria-label': (title || 'Chart') + ': chart or table' }, btn('chart', 'Chart'), btn('table', 'Table'));
  sw.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const t = b.dataset.v === 'table';
    chartEl.hidden = t; tbl.hidden = !t;
    sw.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  });
  box.append(sw, chartEl, tbl);
  return box;
}
