/* The metric panel's day bars (a local helper; the kit's barsChart has no change lane or partial
   day). Every bar is the kit's one bar (kit/bar.js columnMarkup): the ember gradient with a rounded top, and the
   compare period as ONE dashed step line over the bars (Cole 11-29, design note 3: never a gray bar); a dashed named
   goal line (only where a per day goal means something: ratios and costs); no weekend tint (a gray band behind a bar
   would read as the compare, rule 3); labels on the
   highest, lowest and last bar; today hatched "so far" (hatched = waiting, nothing else). A change lane under the axis marks the days something was
   changed (a fact, from the change log). One tab stop; Left and Right read each day.
     dayBars({ series, compare, goal, goalLabel, breakEven, beLabel, format, partialLast, changes: { 'YYYY-MM-DD': [Change] },
               title, compareLabel, height, small, tick(p, i), tipLabel(p, i), noWeekend })
   A week or month grain passes its buckets as series (date = the bucket start) with tick / tipLabel naming them
   and noWeekend. The goal and break-even names sit at the RIGHT end of their lines, stepped off the last bar, over a
   halo so they read across a bar; every number in the tooltip is exact (the one number rule).
   Returns the element. Nothing here works a number out: it places what the metrics layer returned. */

import { h, svgNode } from '../../kit.js';
import { columnMarkup, stepMarkup, barRect, BAR } from '../../kit/bar.js';
import { fmtValue } from '../../fmt.js';
import { showNum } from './logic.js';
import { pointName, niceStep } from '../../kit/ember.js';
import { labelIndexes, bulletScale, axisStep, barLabeler, nudgeMarks, boxesHit } from './logic.js';

const r1 = n => Math.round(n * 10) / 10;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const dow = d => (/^\d{4}-\d{2}-\d{2}$/.test(d || '') ? new Date(d + 'T12:00:00Z').getUTCDay() : null);
let seq = 0;

export function dayBars(o = {}) {
  const S = o.series || [], C = o.compare || null, f = o.format || 'money';
  const n = S.length;
  const W = o.width || 700, small = !!o.small, H = o.height || (small ? 64 : 220);
  const lane = !small && o.changes ? 26 : 0;
  const dayLbl = small && o.labels && n <= 14;
  /* goal and break-even names sit in a right gutter OUTSIDE the plot (audit: on the plot they hid the last bar) */
  const gutter = !small && (o.goal != null || o.breakEven != null) ? Math.max(...[o.goalLabel, o.beLabel].filter(Boolean).map(t => String(t).length * 6.2 + 16), 0) : 0;
  const padL = small ? 0 : 44, padR = small ? 0 : 8 + gutter, padT = small ? 4 : 18, padB = small ? (dayLbl ? 15 : 4) : 22;
  const plotH = H - padT - padB;
  const vals = [...S, ...(C || [])].map(p => (p ? p.value : null)).filter(v => v != null && isFinite(v));
  const max = Math.max(1e-9, ...vals, o.goal != null ? o.goal : 0, o.breakEven != null ? o.breakEven : 0) * 1.08;
  const colW = (W - padL - padR) / Math.max(1, n);
  const bw = Math.max(2, Math.min(36, colW * (n > 40 ? 0.86 : 0.72)));
  /* the compare period: one dashed step line over the bars, at any count */
  const cline = !!C && !small;
  /* one compact precision for every value label in this chart ($362.0K beside $408.4K, never $362K) */
  const lbl = barLabeler(Math.max(0, ...vals.map(Math.abs)), f, v => fmtValue(v, f, { compact: true }));
  const x =i => padL + colW * i + colW / 2;
  const base = padT + plotH, Y = v => base - (Math.max(0, v) / max) * plotH;
  seq++;
  let s = `<svg viewBox="0 0 ${W} ${H + lane}" class="mx-bars${small ? ' sm' : ''}" role="img" aria-label="${esc(o.title || 'Bars by day')}">`;
  if (!small) {
    if (o.weekend) S.forEach((p, i) => { const d = dow(p && p.date); if (d === 0 || d === 6) s += `<rect class="mx-wknd" x="${r1(padL + colW * i)}" y="${padT - 6}" width="${r1(colW)}" height="${plotH + 6}"/>`; });
    /* at least two gridlines (Cole: 2-3 y ticks) */
    const step = axisStep(max, niceStep);
    for (let v = step; v < max - 1e-9; v += step) { const y = r1(Y(v)); s += `<line class="ch-gl" x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/><text class="ch-ax" x="${padL - 6}" y="${y + 3.5}" text-anchor="end">${esc(f === 'ratio' ? showNum(v, f) : fmtValue(v, f, { compact: true }))}</text>`; }
  }
  s += `<line class="ch-base" x1="${padL}" x2="${W - padR}" y1="${base + 0.5}" y2="${base + 0.5}"/>`;
  S.forEach((p, i) => {
    const has = !!p && p.value != null;
    if (!has) return;
    /* hatched: today so far, or a week or month missing days (a shorter bucket, not a drop) */
    const last = i === n - 1, part = has && !small && ((o.partialLast && last) || p.full === false);
    const y = has ? Math.min(base - 1, Y(p.value)) : null;
    s += columnMarkup({ x: x(i) - bw / 2, w: bw, y, base, kind: part ? 'wait' : 'data', cls: 'mx-b' + (part ? ' part' : ''), attrs: `data-i="${i}"` });
  });
  if (cline) s += stepMarkup(S.map((p, i) => { const c = C[i]; return c && c.value != null ? { x0: x(i) - colW / 2, x1: x(i) + colW / 2, y: Y(c.value) } : null; }), { cls: 'mx-cl' });
  if (small && o.labels && o.tick && n <= 14) {
    /* week or month names: as many as fit (about 52px each), the last always, ending at the right edge */
    const step = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(W / 52))));
    S.forEach((p, i) => { const last = i === n - 1; if (!last && (i % step || n - 1 - i < step * 0.75)) return; s += `<text class="mx-dl${last ? ' now' : ''}" x="${r1(last ? W : i === 0 ? 0 : x(i))}" y="${H - 2}" text-anchor="${last ? 'end' : i === 0 ? 'start' : 'middle'}">${esc(o.tick(p, i))}</text>`; });
  }
  else if (dayLbl) S.forEach((p, i) => { const d = dow(p && p.date); if (d == null) return; s += `<text class="mx-dl${i === n - 1 ? ' now' : ''}" x="${r1(x(i))}" y="${H - 2}" text-anchor="middle">${DOW[d].slice(0, 2)}</text>`; });
  /* fact lines: goal and break-even. Each name is a small pill at the RIGHT end of its line (Cole 11-29: on the left
     it ran into the y ticks), over a surface backing. The value labels go first; each pill then steps above or below
     its line to stay off them and off the last bar (kit markSpots), and close pills move apart. A value label a pill
     still touches is left out, never the last bar's (the line and the tooltip still give the exact number). */
  const marks = [[o.goal, o.goalLabel, 'mx-goal'], [o.breakEven, o.beLabel, 'mx-be']].filter(t => t[0] != null && !small)
    .map(([v, label, cls]) => ({ v, label, cls, y: Y(v) }));
  const vlabels = [];
  if (!small) {
    /* value labels on the highest, lowest and last bar; one too close to a kept label is dropped (the last wins) */
    const keep = [];
    labelIndexes(S).sort((a, b) => b - a).forEach(i => { if (!keep.some(k => Math.abs(x(k) - x(i)) < 38)) keep.push(i); });
    keep.forEach(i => { const p = S[i], y = Y(p.value), ty = Math.max(padT + 2, y - 6), t = String(lbl(p.value)), w = t.length * 6.2; vlabels.push({ i, t, ty, box: [x(i) - w / 2, ty - 10, x(i) + w / 2, ty + 2] }); });
  }
  /* each pill in the gutter at its line's height; two close pills move apart */
  const gx = W - padR + 6;
  marks.filter(mk => mk.label).sort((a, b) => a.y - b.y).forEach((mk, k, arr) => {
    let y0 = mk.y - 7.5;
    if (k && arr[k - 1].box && y0 < arr[k - 1].box[3] + 2) y0 = arr[k - 1].box[3] + 2;
    y0 = Math.max(0, Math.min(base - 15, y0));
    mk.box = [gx, y0, gx + String(mk.label).length * 6.2 + 12, y0 + 15];
  });
  const pills = [];
  let tags = '';
  marks.forEach(mk => {
    s += `<g class="${mk.cls}"><line x1="${padL}" x2="${W - padR + 4}" y1="${r1(mk.y)}" y2="${r1(mk.y)}"/></g>`;
    if (!mk.label || !mk.box) return;
    const [x0, y0, x1] = mk.box;
    pills.push(mk.box);
    tags += `<g class="${mk.cls}"><rect class="mx-pill" x="${r1(x0)}" y="${r1(y0)}" width="${r1(x1 - x0)}" height="15" rx="4"/><text class="mx-gt" x="${r1(x0 + 6)}" y="${r1(y0 + 11.3)}">${esc(mk.label)}</text></g>`;
  });
  if (!small) {
    vlabels.forEach(v => {
      if (v.i !== n - 1 && pills.some(bx => boxesHit(bx, v.box))) return;
      s += `<text class="mx-lbl" x="${r1(x(v.i))}" y="${r1(v.ty)}" text-anchor="middle">${esc(v.t)}</text>`;
    });
    s += tags;
    /* label spacing by room as well as count: a phone fits fewer names than a desktop */
    const fit = Math.max(2, Math.floor((W - padL - padR) / (n <= 8 ? 52 : 58)));
    const every = Math.max(n <= 8 ? 1 : n <= 16 ? 2 : n <= 31 ? 4 : Math.ceil(n / 7), Math.ceil(n / fit));
    S.forEach((p, i) => {
      if (i % every && i !== n - 1) return;
      if (i !== n - 1 && n - 1 - i < every * 0.75 && every > 1) return;
      const last = i === n - 1;
      const label = o.tick ? o.tick(p, i) : n <= 8 ? (DOW[dow(p.date)] || '') + ' ' + pointName(p.date).split(' ')[1] : pointName(p.date);
      const endA = last && n > 8;   /* the last name ends at the plot's right edge, never past it */
      s += `<text class="ch-ax${last ? ' mx-last' : ''}" x="${r1(endA ? Math.min(W - padR, x(i) + colW / 2) : x(i))}" y="${H - 6}" text-anchor="${endA ? 'end' : 'middle'}">${esc(last && o.partialLast ? 'Today' : label)}</text>`;
    });
  }
  if (lane) {
    const ly = H + 4;
    s += `<rect class="mx-lane" x="${padL}" y="${ly}" width="${W - padL - padR}" height="14" rx="3"/>`;
    /* each day's changes as a small count pill (18px tall, as wide as its digits), never a dot; named for screen readers */
    S.forEach((p, i) => { const c = o.changes[p && p.date]; if (!c || !c.length) return; const t = String(c.length), w = Math.max(18, t.length * 7 + 10);
      const name = (o.tipLabel ? o.tipLabel(p, i) : pointName(p.date)) + ': ' + c.length + (c.length === 1 ? ' change' : ' changes');
      s += `<g class="mx-chg" role="img" aria-label="${esc(name)}"><title>${esc(name)}</title><rect x="${r1(x(i) - w / 2)}" y="${ly - 2}" width="${w}" height="18" rx="9"/><text x="${r1(x(i))}" y="${ly + 11}" text-anchor="middle">${t}</text></g>`; });
  }
  s += `<line class="mx-cur" x1="0" x2="0" y1="${padT}" y2="${base}"/></svg>`;
  const svg = svgNode(s);
  /* small part bars read like the main bars: hover and arrow keys give the date and the exact value */
  const tip = h('div', { class: 'chtip', role: 'status', 'aria-live': 'polite' });
  const wrap = h('div', { class: 'chwrap mx-chart' + (small ? ' mx-part-ch' : ''), tabindex: '0', 'aria-label': (o.title || 'Bars by day') + '. Use the arrow keys to read each ' + (o.unit || 'day') + '.' }, svg, tip);
  const cur = svg.querySelector('.mx-cur');
  let at = -1;
  const show = i => {
    if (!n) return;
    at = Math.max(0, Math.min(n - 1, i));
    const p = S[at], c = C && C[at];
    if (!p) return;
    const chg = o.changes && o.changes[p.date];
    const part = o.partialLast && at === n - 1;
    const name = o.tipLabel ? o.tipLabel(p, at) : (DOW[dow(p.date)] || '') + ' ' + pointName(p.date);
    tip.innerHTML = `<div class="t1">${esc(name)}${part ? ' so far' : ''}</div><div class="t2">${p.value == null ? 'No data' : esc(showNum(p.value, f))}</div>`
      + (c && c.value != null ? `<div class="t3"><span>${esc(o.compareLabel || 'Compare')}${c.date && !o.tipLabel ? ', ' + esc(pointName(c.date)) : ''}</span><b>${esc(showNum(c.value, f))}</b></div>` : '')
      + [[o.goal, 'Goal'], [o.breakEven, 'Break-even']].filter(t => t[0] != null).map(([v, l]) => `<div class="t3"><span>${l}</span><b>${esc(showNum(v, f))}</b></div>`).join('')
      + (chg && chg.length ? `<div class="t3 mx-tchg">${chg.slice(0, 3).map(x => `<span>${esc(x.summary || 'Change')}</span>`).join('')}${chg.length > 3 ? `<span>+${chg.length - 3} more</span>` : ''}</div>` : '');
    const Wpx = wrap.clientWidth, px = (x(at) / W) * (svg.getBoundingClientRect().width || Wpx);
    const right = px + (small ? 150 : 200) < Wpx;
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
   bar in an arrow with the value printed. Ticks: goal, and break-even where the brand has one. Track and fill are
   the kit's one bar (kit/bar.js barRect); a value on the wrong side of its goal draws as an outline (rule 3:
   outline = missed), and the sentence beside it says so in words.
     goalBullet({ value, goal, breakEven, format, label, width, better: 'up' | 'down' }) */
export function goalBullet(o = {}) {
  const W = o.width || 360, H = 46, y = 24, f = o.format || 'ratio';
  const { max, over } = bulletScale(o.value, o.goal, o.breakEven, f);
  const room = over ? 54 : 0, track = W - room;
  const X = v => (Math.min(Math.max(+v || 0, 0), max) / max) * track;
  const F = v => showNum(v, f);
  const under = o.value != null && o.goal != null && (o.better === 'down' ? +o.value > +o.goal : +o.value < +o.goal);
  let s = `<svg viewBox="0 0 ${W} ${H}" class="bul mx-bul${under ? ' under' : ''}" role="img" aria-label="${esc(o.label || 'Value')} ${esc(F(o.value))}${o.goal != null ? ', goal ' + esc(F(o.goal)) : ''}${o.breakEven != null ? ', break-even ' + esc(F(o.breakEven)) : ''}${over ? ', past the end of the scale' : ''}${under ? ', missed the goal' : ''}">`;
  s += `<rect class="bul-track" x="0" y="${y - 4}" width="${r1(track)}" height="8" rx="${BAR.radius}"/>`;
  if (o.value != null) {
    const end = X(o.value);
    s += barRect(under ? 0.75 : 0, y - 4 + (under ? 0.75 : 0), Math.max(0, end - (under ? 1.5 : 0)), under ? 6.5 : 8, { kind: under ? 'miss' : 'data', cls: 'bul-fill' });
    if (over) s += `<path class="mx-over bul-over" d="M${r1(track + 2)} ${y - 7} L${r1(track + 12)} ${y} L${r1(track + 2)} ${y + 7} Z"/><text class="mx-overv" x="${r1(track + 16)}" y="${y + 4}">${esc(F(o.value))}</text>`;
    else s += `<circle class="bul-end" cx="${r1(end)}" cy="${y}" r="5.5"/>`;
  }
  const ticks = [[o.breakEven, 'Break-even', 'be'], [o.goal, 'Goal', 'go']].filter(t => t[0] != null);
  /* labels sit above their ticks and never leave the bar or overlap: break-even prefers the left of its tick, goal
     the right; a label that would run off an edge flips; two that would still touch become one label */
  const place = ticks.map(([v, l, cls]) => { const tx = X(v), text = l + ' ' + F(v); return { tx, text, cls, w: text.length * 6.3 + 4 }; });
  const span = (p, a) => (a === 'end' ? [p.tx - 3 - p.w, p.tx - 3] : [p.tx + 3, p.tx + 3 + p.w]);
  place.forEach(p => { let a = p.cls === 'be' && place.length === 2 ? 'end' : 'start'; const [x0, x1] = span(p, a); if (x0 < 0) a = 'start'; else if (x1 > W) a = 'end'; p.a = a; });
  if (place.length === 2) { const [p, q] = place, [a0, a1] = span(p, p.a), [b0, b1] = span(q, q.a); if (a0 < b1 + 6 && b0 < a1 + 6) { const lo = p.tx <= q.tx ? p : q; const one = { ...lo, text: place.map(r => r.text).join(', '), cls: lo.cls }; one.w = one.text.length * 6.3 + 4; one.a = span(one, 'start')[1] > W ? 'end' : 'start'; place.splice(0, 2, one); } }
  ticks.forEach(([v, , cls]) => { const tx = X(v); s += `<line class="bul-tk ${cls}" x1="${r1(tx)}" x2="${r1(tx)}" y1="${y - 9}" y2="${y + 9}"/>`; });
  place.forEach(p => { s += `<text class="bul-lb ${p.cls}" x="${r1(p.tx + (p.a === 'end' ? -3 : 3))}" y="${y - 12}" text-anchor="${p.a}">${esc(p.text)}</text>`; });
  s += `<text class="ch-ax" x="0" y="${H - 1}">${esc(fmtValue(0, f, { compact: true }))}</text><text class="ch-ax" x="${r1(track)}" y="${H - 1}" text-anchor="end">${esc(fmtValue(max, f, { compact: true }))}</text>`;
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
