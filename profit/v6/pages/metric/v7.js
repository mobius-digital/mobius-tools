/* The metric pop-up, v7 look (Cole's Dec 1 walkthrough; benchmark: Triple Whale's metric compare). Drawn by
   pages/metric/index.js mount() when html[data-look="v7"] is on; the open, close, address and state machinery stay
   there, so a v6 panel and a v7 panel read the same Metric (metrics.js) and cannot disagree.

   The order, top to bottom, and nothing else:
     head      title, then the window chip and the compare picker beside the expand and close buttons, a ⋯ menu
               (copy link, download CSV, picture) instead of a footer of buttons
     number    the big number, the change, "was" the compare number; a ratio shows its two parts as a plain
               equation; a goal shows as one thin bar with the goal tick
     compare   a chart, never a table: by day (orange) against the compare period (gray), or running total; one day
               is drawn by the hour as a running total against the compare day, like Triple Whale's compare
     parts     a picture of what the number is made of: a waterfall when parts subtract (store sales), bars with a
               share when they add up (orders, spend by platform), the two parts by day for a ratio

   Read only: every number comes from metrics.js; nothing here sends anything. */

import { h, ic, svgNode, toast, select, menuButton } from '../../kit.js';
import * as M from '../../metrics.js';
import { numText } from '../../kit/number.js';
import { changeChip, betterOf } from '../../kit/tile.js';
import { compareWindow } from '../../window.js';
import { compareOptions, winText, csvOf } from './logic.js';
import { shareButton } from '../../kit/share.js';

const NS = 'http://www.w3.org/2000/svg';
export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const okN = v => v != null && v !== '' && isFinite(+v);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const dayName = d => { const t = new Date(d + 'T12:00:00Z'); return DOW[t.getUTCDay()] + ' ' + MON[t.getUTCMonth()] + ' ' + t.getUTCDate(); };
const shortDay = d => { const t = new Date(d + 'T12:00:00Z'); return MON[t.getUTCMonth()] + ' ' + t.getUTCDate(); };
const hourName = hr => (hr % 12 || 12) + (hr < 12 ? 'am' : 'pm');
const SUMS = new Set(['money', 'money_precise', 'count']);

/* ---------- the chart kit for this panel: SVG with one hover layer, widths from the box they sit in ---------- */
/** A box that draws itself at its own width now and again when it resizes. draw(width) -> svg string. */
export function sized(draw, { height, hover } = {}) {
  const box = h('div', { class: 'v7c', style: { height: height + 'px' } });
  const tip = h('div', { class: 'v7c-tip', role: 'status', 'aria-live': 'polite' });
  let w = 0;
  const paint = () => {
    const nw = Math.round(box.clientWidth); if (!nw || nw === w) return; w = nw;
    const svg = svgNode(draw(w)); box.replaceChildren(svg, tip);
    if (hover) hover(box, svg, tip, w);
  };
  try { new ResizeObserver(() => paint()).observe(box); } catch { requestAnimationFrame(paint); }
  return box;
}
/** Nice axis steps: two or three lines under the top. */
export function niceMax(max) {
  if (!(max > 0)) return { top: 1, step: 0.5 };
  const raw = max / 4, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p;
  const step = (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 3 ? 3 : m <= 4 ? 4 : m <= 5 ? 5 : 10) * p;
  return { top: Math.ceil(max / step) * step, step };
}
export const axisText = (v, f) => (f === 'ratio' ? (+v).toFixed(1) + 'x' : f === 'pct' ? Math.round(v * 100) + '%' : f === 'count' ? (v >= 1000 ? (v / 1000).toFixed(v % 1000 ? 1 : 0) + 'K' : String(Math.round(v))) : v >= 1000 ? '$' + (v / 1000).toFixed(v % 1000 ? 1 : 0) + 'K' : '$' + Math.round(v));

/** The hover: a crosshair band over the nearest point, and a tip with every series at that point. */
export function hoverLayer(box, svg, tip, { n, x, plotTop, plotBottom, rows }) {
  const band = document.createElementNS(NS, 'line');
  band.setAttribute('class', 'v7c-x'); band.setAttribute('y1', plotTop); band.setAttribute('y2', plotBottom); band.style.opacity = '0';
  svg.append(band);
  const at = i => {
    band.setAttribute('x1', x(i)); band.setAttribute('x2', x(i)); band.style.opacity = '1';
    svg.querySelectorAll('[data-i]').forEach(el => el.classList.toggle('on', +el.dataset.i === i));
    const r = rows(i);
    tip.replaceChildren(...[h('b', null, r.title), ...r.lines.filter(Boolean).map(l => h('span', { class: 'v7c-l' }, h('i', { class: 'sw ' + l.cls }), h('span', null, l.label), h('b', { class: 'num' }, l.value))), r.note ? h('span', { class: 'v7c-n' }, r.note) : null].filter(Boolean));
    tip.classList.add('on');
    const bw = box.clientWidth, tw = tip.offsetWidth, px = x(i);
    tip.style.transform = `translate(${Math.max(0, Math.min(bw - tw, px + 14 + tw > bw ? px - tw - 14 : px + 14))}px, 8px)`;
  };
  const off = () => { band.style.opacity = '0'; tip.classList.remove('on'); svg.querySelectorAll('[data-i].on').forEach(el => el.classList.remove('on')); };
  const pick = e => { const b = svg.getBoundingClientRect(); const px = e.clientX - b.left; let best = 0, d = Infinity; for (let i = 0; i < n; i++) { const dd = Math.abs(x(i) - px); if (dd < d) { d = dd; best = i; } } at(best); };
  svg.addEventListener('pointermove', pick); svg.addEventListener('pointerdown', pick); svg.addEventListener('pointerleave', off);
  box.tabIndex = 0; box.setAttribute('aria-label', 'Chart. Arrow keys move along the days.');
  let cur = -1;
  box.addEventListener('keydown', e => { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; e.preventDefault(); cur = Math.max(0, Math.min(n - 1, cur + (e.key === 'ArrowRight' ? 1 : -1))); at(cur); });
  box.addEventListener('blur', off);
}

/** Columns by day: this period in orange, the compare period as a slim gray column beside it. */
export function columnsChart({ cur, prev, labels, tipTitle, format, goal, height = 240, names }) {
  const n = cur.length;
  const max = Math.max(...cur.filter(okN), ...(prev || []).filter(okN), okN(goal) ? goal : 0);
  const { top, step } = niceMax(max);
  const L = 46, R = 8, T = 10, B = 26, H = height;
  const draw = W => {
    const pw = W - L - R, ph = H - T - B, slot = pw / n, bw = Math.min(28, slot * (prev ? 0.42 : 0.6)), cw = prev ? Math.min(10, bw * 0.45) : 0;
    const y = v => T + ph - (v / top) * ph;
    let s = `<svg xmlns="${NS}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(names.cur)} by day">`;
    for (let v = 0; v <= top + 1e-9; v += step) s += `<line class="v7c-g${v === 0 ? ' base' : ''}" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="v7c-ax" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${esc(axisText(v, format))}</text>`;
    const every = Math.ceil(n / Math.max(2, Math.floor(pw / 56)));
    for (let i = 0; i < n; i++) {
      const cx = L + slot * i + slot / 2;
      if (prev && okN(prev[i]) && prev[i] > 0) { const hh = Math.max(1, (prev[i] / top) * ph); s += `<rect class="v7c-cmp" data-i="${i}" x="${cx - bw / 2 - cw - 2}" y="${y(prev[i])}" width="${cw}" height="${hh}" rx="${Math.min(3, cw / 2)}"/>`; }
      if (okN(cur[i]) && cur[i] > 0) { const hh = Math.max(1, (cur[i] / top) * ph); const x0 = prev ? cx - bw / 2 : cx - bw / 2; s += `<path class="v7c-bar" data-i="${i}" d="${barPath(x0, y(cur[i]), bw, hh)}"/>`; }
      if (i % every === 0 || i === n - 1) s += `<text class="v7c-ax" x="${cx}" y="${H - 8}" text-anchor="middle">${esc(labels[i])}</text>`;
    }
    if (okN(goal)) s += `<line class="v7c-goal" x1="${L}" x2="${W - R}" y1="${y(goal)}" y2="${y(goal)}"/><text class="v7c-gl" x="${W - R}" y="${y(goal) - 5}" text-anchor="end">Goal ${esc(numText(goal, format))}</text>`;
    return s + '</svg>';
  };
  return sized(draw, { height: H, hover: (box, svg, tip, W) => {
    const pw = W - L - R, slot = pw / n;
    hoverLayer(box, svg, tip, { n, x: i => L + slot * i + slot / 2, plotTop: T, plotBottom: H - B, rows: i => tipTitle(i, cur[i], prev ? prev[i] : null) });
  } });
}
/* a column with a 4px round top and a square foot on the baseline */
export function barPath(x, y, w, hh) { const r = Math.min(4, w / 2, hh); return `M${x},${y + hh}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + hh}Z`; }

/** Lines: this period (orange, a soft fill under it) against the compare period (gray, dashed). */
export function linesChart({ cur, prev, labels, tipTitle, format, goal, goalLabel = 'Goal', height = 240, names, fill = true, prevSolid = false, xs = null, fit = false, marker = null }) {
  const n = Math.max(cur.length, prev ? prev.length : 0);
  const all = [...cur.filter(okN), ...(prev || []).filter(okN), ...(okN(goal) ? [goal] : [])].map(Number);
  const max = Math.max(...all, 0);
  /* a ratio line is read for its shape: fit the axis to the values (and the goal) instead of starting at zero */
  let lo = 0;
  const span = fit && all.length ? Math.max(...all) - Math.min(...all) : 0;
  const nm = fit && all.length ? niceMax(Math.max(span, max * 0.15)) : niceMax(max * 1.04);
  const step = nm.step;
  if (fit && all.length) lo = Math.max(0, Math.floor((Math.min(...all) - step * 0.5) / step) * step);
  const top = fit && all.length ? Math.ceil((max + step * 0.25) / step) * step : nm.top;
  const L = 46, R = 8, T = 12, B = 26, H = height;
  /* x: even steps, or real positions when xs is given (days 0 to 365 spaced as days) */
  const xAt = (pw, i) => (xs ? L + (pw * (xs[i] - xs[0])) / Math.max(1, xs[xs.length - 1] - xs[0]) : L + (n === 1 ? pw / 2 : (pw * i) / (n - 1)));
  const draw = W => {
    const pw = W - L - R, ph = H - T - B;
    const x = i => xAt(pw, i), y = v => T + ph - ((v - lo) / (top - lo)) * ph;
    const path = a => { let d = '', pen = false; a.forEach((v, i) => { if (!okN(v)) { pen = false; return; } d += (pen ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(v).toFixed(1); pen = true; }); return d; };
    let s = `<svg xmlns="${NS}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(names.cur)}${names.prev ? ' against ' + esc(names.prev) : ''}">`;
    s += `<defs><linearGradient id="v7fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--data)" stop-opacity=".18"/><stop offset="1" stop-color="var(--data)" stop-opacity="0"/></linearGradient></defs>`;
    for (let v = lo; v <= top + 1e-9; v += step) s += `<line class="v7c-g${v === lo ? ' base' : ''}" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="v7c-ax" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${esc(axisText(v, format))}</text>`;
    const every = xs ? 1 : Math.ceil(n / Math.max(2, Math.floor(pw / 56)));
    let lastX = -1e9;
    for (let i = 0; i < n; i++) {
      if (!(i % every === 0 || i === n - 1)) continue;
      if (xs && x(i) - lastX < (lastX === L ? 92 : 56) && i !== n - 1) continue;
      if (xs && i === n - 1 && x(i) - lastX < 52 && lastX > -1e8) continue;
      lastX = x(i);
      s += `<text class="v7c-ax" x="${x(i)}" y="${H - 8}" text-anchor="${i === 0 && n > 1 ? 'start' : i === n - 1 && n > 1 ? 'end' : 'middle'}">${esc(labels[i] || '')}</text>`;
    }
    if (okN(goal)) s += `<line class="v7c-goal" x1="${L}" x2="${W - R}" y1="${y(goal)}" y2="${y(goal)}"/><text class="v7c-gl" x="${W - R}" y="${y(goal) - 6}" text-anchor="end">${esc(goalLabel)} ${esc(numText(goal, format))}</text>`;
    const lastCur = cur.reduce((k, v, i) => (okN(v) ? i : k), -1);
    if (fill && lastCur > 0) { const first = cur.findIndex(okN); s += `<path fill="url(#v7fill)" d="${path(cur)}L${x(lastCur)},${y(lo)}L${x(first)},${y(lo)}Z"/>`; }
    if (prev) s += `<path class="v7c-pl${prevSolid ? ' solid' : ''}" d="${path(prev)}"/>`;
    s += `<path class="v7c-cl" d="${path(cur)}"/>`;
    for (let i = 0; i < n; i++) { if (okN(cur[i])) s += `<circle class="v7c-dot" data-i="${i}" cx="${x(i)}" cy="${y(cur[i])}" r="4"/>`; if (prev && okN(prev[i])) s += `<circle class="v7c-dot cmp${prevSolid ? ' aft' : ''}" data-i="${i}" cx="${x(i)}" cy="${y(prev[i])}" r="3.5"/>`; }
    if (lastCur >= 0) s += `<circle class="v7c-end" cx="${x(lastCur)}" cy="${y(cur[lastCur])}" r="4.5"/>`;
    /* a marked moment (payback): a dot on the line and its words */
    if (marker && okN(marker.x) && okN(marker.y) && xs) {
      const mx = L + (pw * (marker.x - xs[0])) / Math.max(1, xs[xs.length - 1] - xs[0]), my = y(marker.y);
      s += `<line class="v7c-mk" x1="${mx}" x2="${mx}" y1="${my}" y2="${y(lo)}"/><circle class="v7c-mkd" cx="${mx}" cy="${my}" r="5.5"/><text class="v7c-mkt" x="${mx + 9}" y="${my - 10}">${esc(marker.label)}</text>`;
    }
    return s + '</svg>';
  };
  return sized(draw, { height: H, hover: (box, svg, tip, W) => {
    const pw = W - L - R;
    hoverLayer(box, svg, tip, { n, x: i => xAt(pw, i), plotTop: T, plotBottom: H - B, rows: i => tipTitle(i, cur[i], prev ? prev[i] : null) });
  } });
}

const SHORT = { 'Gross sales': 'Gross', 'Shipping charged': 'Shipping', 'Discounts': 'Discounts', 'Refunds': 'Refunds', 'Taxes': 'Taxes' };
/** Waterfall: gross, minus each deduction, plus each addition, to the total. Columns, 2px gaps, labels under. */
function waterfall(rows, total, format) {
  const steps = [];
  let run = 0;
  rows.filter((r, i) => i === 0 || Math.abs(+r.value || 0) >= 0.5).forEach((r, i) => {
    const v = +r.value || 0;
    if (i === 0 && !r.negative) { steps.push({ label: r.label, from: 0, to: v, kind: 'start', value: v }); run = v; return; }
    const to = r.negative ? run - v : run + v;
    steps.push({ label: r.label, from: run, to, kind: r.negative ? 'down' : 'up', value: r.negative ? -v : v }); run = to;
  });
  steps.push({ label: 'Total', from: 0, to: okN(total) ? +total : run, kind: 'total', value: okN(total) ? +total : run });
  const max = Math.max(...steps.map(s => Math.max(s.from, s.to)));
  const { top, step } = niceMax(max);
  const L = 46, R = 8, T = 22, B = 34, H = 230, n = steps.length;
  const draw = W => {
    const pw = W - L - R, ph = H - T - B, slot = pw / n, bw = Math.min(64, slot * 0.62);
    const y = v => T + ph - (v / top) * ph;
    let s = `<svg xmlns="${NS}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="What the number is made of">`;
    for (let v = 0; v <= top + 1e-9; v += step) s += `<line class="v7c-g${v === 0 ? ' base' : ''}" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="v7c-ax" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${esc(axisText(v, format))}</text>`;
    steps.forEach((st, i) => {
      const cx = L + slot * i + slot / 2, hi = Math.max(st.from, st.to), lo = Math.min(st.from, st.to), hh = Math.max(1, ((hi - lo) / top) * ph);
      const cls = st.kind === 'down' ? 'v7c-wd' : st.kind === 'up' ? 'v7c-wu' : 'v7c-bar';
      s += st.kind === 'start' || st.kind === 'total' ? `<path class="${cls}" d="${barPath(cx - bw / 2, y(hi), bw, hh)}"/>` : `<rect class="${cls}" x="${cx - bw / 2}" y="${y(hi)}" width="${bw}" height="${hh}" rx="3"/>`;
      if (i < n - 1) { const nx = L + slot * (i + 1) + slot / 2 - bw / 2; s += `<line class="v7c-wl" x1="${cx + bw / 2}" x2="${nx}" y1="${y(st.to)}" y2="${y(st.to)}"/>`; }
      const sign = st.kind === 'down' ? '-' : st.kind === 'up' ? '+' : '';
      const narrow = slot < 92;
      const val = narrow ? axisText(Math.abs(st.value), format) : numText(Math.abs(st.value), format);
      const lbl = narrow ? (SHORT[st.label] || st.label.split(' ')[0]) : st.label;
      s += `<text class="v7c-wv" x="${cx}" y="${y(hi) - 6 - (narrow && i % 2 ? 12 : 0)}" text-anchor="middle">${esc(sign + val)}</text>`;
      s += `<text class="v7c-ax lbl" x="${cx}" y="${H - 14}" text-anchor="middle">${esc(lbl)}</text>`;
    });
    return s + '</svg>';
  };
  return sized(draw, { height: H });
}

/** Parts that add up: one bar each, the value and the share, biggest first. Logos where the part is a source. */
function shareBars(rows, format, { logoOf } = {}) {
  const list = rows.filter(r => okN(r.value) && +r.value > 0).sort((a, b) => b.value - a.value);
  const max = Math.max(...list.map(r => +r.value), 1);
  const total = list.reduce((t, r) => t + +r.value, 0);
  return h('div', { class: 'v7-sb', role: 'list' }, list.map(r => h('div', { class: 'v7-sb-r', role: 'listitem' },
    h('span', { class: 'v7-sb-n' }, logoOf ? logoOf(r) : null, h('span', null, r.label)),
    h('span', { class: 'v7-sb-t' }, h('i', { style: { width: Math.max(2, (r.value / max) * 100) + '%' } })),
    h('b', { class: 'num' }, numText(r.value, r.format || format)),
    h('span', { class: 'v7-sb-p num' }, total ? Math.round((r.value / total) * 100) + '%' : ''))));
}

/* ---------- the panel ---------- */
/** Draw the v7 panel into body. S: the panel state from index.js; io: { read, redraw, writeAddress, logo }. */
export async function mountV7(body, S, io) {
  const my = S.run;
  /* the first draw runs inside openPanel, before index.js has the panel api: wait one turn for it */
  if (!S.api) await Promise.resolve();
  if (!S.api || my !== S.run) return;
  S.api.el.classList.add('v7-mx');
  headControls(S, io);
  if (!body.querySelector('.v7m')) body.replaceChildren(h('div', { class: 'v7m' }, h('div', { class: 'v7-sk' }, h('i'), h('i'), h('i', { class: 'tall' }))));
  else body.querySelector('.v7m').classList.add('dim');
  let m;
  try { m = await io.read(S.key); } catch (e) { if (my !== S.run) return; body.replaceChildren(h('div', { class: 'v7m' }, failed('This number did not load.', io))); return; }
  if (my !== S.run) return;
  S.m = m;
  const fmt = m.format || 'money';
  const cur = m.currency || (S.brand && S.brand.currency) || 'USD';
  const oneDay = S.win.from === S.win.to;

  /* the number, the change, the was, the parts as an equation, the goal bar */
  const better = betterOf(S.key);
  const hasCmp = S.cmp !== 'none' && m.compare && okN(m.compare.value);
  const chip = hasCmp && okN(m.compare.deltaPct) ? changeChip({ key: S.key, better, change: m.compare.deltaPct }) : null;
  const was = hasCmp ? h('span', { class: 'v7-was' }, 'was ', h('b', { class: 'num' }, numText(m.compare.value, fmt, { cur })), ' ' + cmpWords(S)) : null;
  const big = h('div', { class: 'v7-big num' + (m.value == null ? ' none' : '') }, m.value == null ? stateWords(m) : numText(m.value, fmt, { cur }));
  const eq = m.breakdown && m.breakdown.kind === 'formula' && m.breakdown.rows.length === 2
    ? h('div', { class: 'v7-eq' }, m.breakdown.rows.map((r, i) => [i ? h('span', { class: 'v7-op' }, r.op === '÷' ? '÷' : r.op || '÷') : null,
      h('span', { class: 'v7-part' }, io.logo(r.source, 13), h('span', null, r.label), h('b', { class: 'num' }, numText(r.value, r.format, { cur })))]).flat().filter(Boolean))
    : null;
  const goal = m.goal && okN(m.goal.value) ? +m.goal.value : null;
  const goalBar = goal != null && okN(m.value) ? goalLine(m.value, goal, fmt, better, S.be) : null;
  const top = h('section', { class: 'v7-num' }, h('div', { class: 'v7-row' }, big, chip, was), eq, goalBar);

  /* the compare chart */
  const chart = h('section', { class: 'v7-sec' });
  const parts = h('section', { class: 'v7-sec' });
  const root = h('div', { class: 'v7m' }, top, chart, parts);
  body.replaceChildren(root);
  try { await drawCompare(chart, S, m, { fmt, cur, oneDay, goal }); } catch { chart.replaceChildren(failed('The chart did not load.', io)); }
  if (my !== S.run) return;
  try { await drawParts(parts, S, m, { fmt, cur, logo: io.logo }); } catch { parts.replaceChildren(); }
}

function failed(text, io) {
  const b = h('button', { type: 'button', class: 'btn secondary sm' }, ic('refresh'), 'Try again');
  b.addEventListener('click', () => io.again());
  return h('div', { class: 'v7-fail' }, ic('alert'), h('span', null, text), b);
}
const stateWords = m => ({ pending: 'Not in yet', not_connected: 'Not connected', error: 'Did not load', partial_day: 'Not in yet' })[m.state] || 'No data';
function cmpWords(S) { const w = S.cmp !== 'none' ? compareWindow(S.win, S.cmp) : null; return w ? (S.cmp === 'year' ? 'last year' : w.dates ? 'on ' + w.dates : '') : ''; }

/** One thin bar: where the number sits against the goal (and break-even when the sale plan has one). */
function goalLine(v, goal, fmt, better, be) {
  const max = Math.max(v, goal, be || 0) * 1.25;
  const met = better === 'down' ? v <= goal : v >= goal;
  const pct = x => Math.min(100, (x / max) * 100) + '%';
  return h('div', { class: 'v7-goal ' + (met ? 'met' : 'miss') },
    h('div', { class: 'v7-goal-t' }, h('i', { class: 'fillv', style: { width: pct(v) } }), be ? h('i', { class: 'tick be', style: { left: pct(be) }, title: 'Break-even ' + numText(be, fmt) }) : null, h('i', { class: 'tick', style: { left: pct(goal) } })),
    h('div', { class: 'v7-goal-l' }, h('span', { class: 'st' }, ic(met ? 'check' : 'alert'), met ? (better === 'down' ? 'Under goal' : 'On goal') : (better === 'down' ? 'Over goal' : 'Under goal')),
      h('span', null, 'Goal ', h('b', { class: 'num' }, numText(goal, fmt))), be ? h('span', null, 'Break-even ', h('b', { class: 'num' }, numText(be, fmt))) : null));
}

/* the head: window chip, compare picker, ⋯ menu, all beside the expand and close buttons (Cole: at the top) */
function headControls(S, io) {
  const head = S.api.el.querySelector('.mp-h'); if (!head) return;
  let box = head.querySelector('.v7-hc');
  if (!box) { box = h('div', { class: 'v7-hc' }); const anchor = head.querySelector('.mx-x2') || head.querySelector('.mp-x'); anchor.before(box); }
  const opts = compareOptions(S.win).map(o => { const w = o.value === 'none' ? null : compareWindow(S.win, o.value); return { value: o.value, label: o.label, note: w ? w.dates : null }; });
  const cmp = select({ value: S.cmp, label: 'Compare', size: 'sm', options: opts, onChange: v => { S.cmp = v; io.writeAddress(); io.redraw(); } });
  cmp.classList.add('v7-cmp');
  const win = h('span', { class: 'v7-win' }, ic('calendar'), h('span', null, winText(S.win)));
  const more = menuButton('More', [
    { label: 'Copy link', icon: 'link', onPick: async () => { try { await navigator.clipboard.writeText(location.href); toast('Link copied'); } catch { toast('This browser would not copy the link', { tone: 'bad' }); } } },
    { label: 'Download CSV', icon: 'arrow-down', onPick: () => downloadCsv(S) },
    ...(['store_mer', 'new_customer_mer', 'cac'].includes(S.key) && S.brand && S.brand.slug ? [{ label: 'Edit costs', icon: 'edit', onPick: () => { location.hash = `#/brand/${encodeURIComponent(S.brand.slug)}/settings/index?s=costs`; } }] : []),
    { label: 'Copy as a picture', icon: 'image', onPick: () => { const b = shareButton({ target: () => S.body.querySelector('.v7m'), title: (S.m && S.m.label) || '', range: winText(S.win), brand: S.brand && S.brand.name }); b.style.display = 'none'; document.body.append(b); b.click(); setTimeout(() => b.remove(), 30000); } },
  ], { iconOnly: true, icon: 'more', size: 'sm' });
  box.replaceChildren(win, cmp, more);
}
function downloadCsv(S) {
  const m = S.m; if (!m || !(m.series || []).length) return toast('Nothing to download yet');
  const prev = cmpSeries(m) || [];
  const rows = m.series.map((p, i) => [p.date, p.value, prev[i] ? prev[i].value : '']);
  const text = csvOf({ title: m.label, brand: (S.brand && S.brand.name) || 'All brands', window: winText(S.win), source: (m.source && m.source.name) || '' }, [{ label: 'Day', get: r => r[0] }, { label: m.label, get: r => r[1] }, { label: 'Compare', get: r => r[2] }], rows);
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/csv' })), download: [(S.brand && S.brand.name) || 'all', m.label, S.win.from].join(' ').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.csv' });
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

/** The compare series by day: the metric's own, or a ratio worked from its two parts' compare series. */
function cmpSeries(m) {
  if ((m.compareSeries || []).length) return m.compareSeries;
  const p = m.parts;
  if (p && p.numC && p.denC && p.numC.length) return p.numC.map((x, i) => ({ date: x.date, value: okN(x.value) && p.denC[i] && +p.denC[i].value ? x.value / p.denC[i].value : null }));
  return null;
}

/* ---------- the compare chart ---------- */
async function drawCompare(el, S, m, { fmt, cur, oneDay, goal }) {
  const ratio = fmt === 'ratio' || fmt === 'pct' || S.info.group === 'ratio';
  const cmpOn = S.cmp !== 'none';
  const cw = cmpOn ? compareWindow(S.win, S.cmp) : null;
  const names = { cur: winText(S.win), prev: cw ? cw.dates : null };
  /* the legend names the compare only when a compare line is drawn (set again below once the series is known) */
  /* one day: by the hour, running total, against the compare day's same hours (Triple Whale's compare) */
  if (oneDay && ['store_sales', 'ad_spend', 'store_mer'].includes(S.key) && S.brand && S.brand !== 'all') {
    const [d, c] = await Promise.all([M.dayHours(S.brand, S.win.from), cw ? M.dayHours(S.brand, cw.from).catch(() => null) : null]);
    const run = (d0, key) => {
      if (!d0 || !d0.sales) return null;
      let s = 0, p = 0; const out = [];
      for (let i = 0; i < 24; i++) {
        if (d0.today && d0.now != null && i > d0.now) { out.push(null); continue; }
        s += +d0.sales[i] || 0; p += +(d0.spend || [])[i] || 0;
        out.push(key === 'store_mer' ? (p > 50 ? s / p : null) : key === 'ad_spend' ? p : s);
      }
      return out;
    };
    const a = run(d, S.key), b = c ? run(c, S.key) : null;
    if (a && a.some(okN)) {
      const labels = a.map((_, i) => hourName(i));
      el.replaceChildren(secHead(ratio ? 'Running ' + m.label + ' by the hour' : m.label + ' so far, by the hour', names, !!b),
        linesChart({ cur: a, prev: b, labels, format: fmt, goal: ratio ? goal : null, names, fill: !ratio, fit: ratio,
          tipTitle: (i, v, pv) => ({ title: 'By ' + hourName(i + 1 > 23 ? 23 : i + 1), lines: [{ cls: 'cur', label: shortDay(S.win.from), value: numText(v, fmt, { cur }) }, b ? { cls: 'cmp', label: shortDay(cw.from), value: numText(pv, fmt, { cur }) } : null].filter(Boolean), note: deltaNote(v, pv, fmt) }) }));
      return;
    }
  }
  const series = m.series || [];
  if (series.length < 2) { el.replaceChildren(); return; }
  let prevS = cmpOn ? cmpSeries(m) : null;
  /* no compare series came with the number (a ratio whose parts carry none): read the same number over the compare
     window, by day, through the same metrics.js door */
  if (cmpOn && !prevS && cw && S.brand) {
    try { const pm = await M.metric(S.key, S.brand, cw, { compare: 'none', series: true, breakdown: false, model: S.model }); prevS = (pm && pm.series && pm.series.length) ? pm.series : null; } catch {}
  }
  const curV = series.map(p => (okN(p.value) ? +p.value : null));
  let prevV = prevS ? series.map((_, i) => (prevS[i] && okN(prevS[i].value) ? +prevS[i].value : null)) : null;
  if (prevV && (!prevV.some(okN) || prevV.every((v, i) => v === curV[i]))) { prevV = null; prevS = null; }
  const labels = series.map(p => shortDay(p.date));
  const tip = (vals, pvals) => (i, v, pv) => ({ title: dayName(series[i].date), lines: [{ cls: 'cur', label: 'This period', value: numText(v, fmt, { cur }) }, pvals ? { cls: 'cmp', label: prevS[i] ? shortDay(prevS[i].date) : 'Compare', value: numText(pv, fmt, { cur }) } : null].filter(Boolean), note: deltaNote(v, pv, fmt) });
  if (ratio || !SUMS.has(fmt)) {
    el.replaceChildren(secHead(m.label + ' by day', names, !!prevV), linesChart({ cur: curV, prev: prevV, labels, format: fmt, goal, names, fill: false, fit: true, tipTitle: tip(curV, prevV) }));
    return;
  }
  /* a sum: by day as columns, or the running total as lines (the switch remembers per panel) */
  const mode = S.v7mode === 'running' ? 'running' : 'day';
  const runOf = a => { let t = 0; return a.map(v => (okN(v) ? (t += v) : null)); };
  const seg = h('div', { class: 'v7-seg', role: 'group', 'aria-label': 'Chart' }, [['day', 'By day'], ['running', 'Running total']].map(([id, label]) => {
    const b = h('button', { type: 'button', 'aria-pressed': String(mode === id) }, label);
    b.addEventListener('click', () => { if (S.v7mode === id) return; S.v7mode = id; drawCompare(el, S, m, { fmt, cur, oneDay, goal }); });
    return b;
  }));
  const body = mode === 'running'
    ? linesChart({ cur: runOf(curV), prev: prevV ? runOf(prevV) : null, labels, format: fmt, names, tipTitle: tip(null, prevV) })
    : columnsChart({ cur: curV, prev: prevV, labels, format: fmt, names, tipTitle: tip(curV, prevV) });
  el.replaceChildren(secHead(mode === 'running' ? m.label + ', running total' : m.label + ' by day', names, !!prevV, seg), body);
}
function deltaNote(v, pv, fmt) {
  if (!okN(v) || !okN(pv) || !+pv) return null;
  const d = v / pv - 1;
  if (Math.abs(d) < 0.005) return 'No change';
  return (d >= 0 ? 'Up ' : 'Down ') + Math.abs(Math.round(d * 100)).toLocaleString('en-US') + '%' + (fmt === 'ratio' ? '' : ', ' + (v - pv >= 0 ? '+' : '-') + numText(Math.abs(v - pv), fmt));
}
function secHead(title, names, withCmp, right) {
  return h('header', { class: 'v7-sh' }, h('h3', null, title), h('span', { class: 'sp' }),
    h('span', { class: 'v7-lg' }, h('span', null, h('i', { class: 'sw cur' }), names.cur), withCmp && names.prev ? h('span', null, h('i', { class: 'sw cmp' }), names.prev) : null), right || null);
}

/* ---------- what it is made of ---------- */
async function drawParts(el, S, m, { fmt, cur, logo }) {
  const bd = m.breakdown;
  /* a ratio: its two parts by day, side by side, each a small column chart */
  if (bd && bd.kind === 'formula' && m.parts && m.parts.num && m.parts.den) {
    const [a, b] = bd.rows;
    const small = (r, s) => h('div', { class: 'v7-mini' }, h('div', { class: 'v7-mini-h' }, logo(r.source, 13), h('span', null, r.label), h('b', { class: 'num' }, numText(r.value, r.format, { cur }))),
      columnsChart({ cur: s.map(p => (okN(p.value) ? +p.value : null)), prev: null, labels: s.map(p => shortDay(p.date)), format: r.format, height: 150, names: { cur: r.label },
        tipTitle: (i, v) => ({ title: dayName(s[i].date), lines: [{ cls: 'cur', label: r.label, value: numText(v, r.format, { cur }) }] }) }));
    const kids = [h('header', { class: 'v7-sh' }, h('h3', null, 'The two parts, by day')), h('div', { class: 'v7-two' }, small(a, m.parts.num), small(b, m.parts.den))];
    /* and where the spend went, when the bottom part is ad spend */
    if (b && b.id === 'ad_spend' && S.brand && S.brand !== 'all') {
      try {
        const sp = await M.metric('ad_spend', S.brand, S.win, { compare: 'none', breakdown: true, series: false });
        if (sp && sp.breakdown && sp.breakdown.rows && sp.breakdown.rows.length > 1) kids.push(h('header', { class: 'v7-sh' }, h('h3', null, 'Where the ad spend went')), shareBars(sp.breakdown.rows, 'money', { logoOf: r => logo(r.source || r.id, 14) }));
      } catch {}
    }
    el.replaceChildren(...kids);
    return;
  }
  if (!bd || !bd.rows || !bd.rows.length) { el.replaceChildren(); return; }
  const rows = bd.rows.filter(r => okN(r.value));
  if (bd.kind === 'sum' && rows.some(r => r.negative)) {
    el.replaceChildren(h('header', { class: 'v7-sh' }, h('h3', null, 'From gross to ' + m.label.toLowerCase())), waterfall(rows, bd.total, fmt));
    return;
  }
  if (rows.length > 1) el.replaceChildren(h('header', { class: 'v7-sh' }, h('h3', null, 'What it is made of')), shareBars(rows, fmt, { logoOf: r => (r.source ? logo(r.source, 14) : null) }));
  else el.replaceChildren();
}

export const V7_CSS = `
.mp.v7-mx { width: min(880px, 100vw) !important; }
.mp.v7-mx.mx-wide { width: min(1240px, 100vw) !important; }
.v7-mx .mp-h { align-items: center; gap: 12px; }
.v7-mx .mp-sub { display: none; }
.v7-mx .mp-title { font-family: var(--font-display, inherit); font-size: 20px; font-weight: 650; letter-spacing: -.01em; }
.v7-hc { display: flex; align-items: center; gap: 8px; margin-left: auto; flex-wrap: wrap; justify-content: flex-end; }
.v7-win { display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 12px; border-radius: var(--r-pill); background: var(--surface-2); box-shadow: inset 0 0 0 1px var(--line); font-size: 12.5px; font-weight: 500; color: var(--ink); white-space: nowrap; }
.v7-win .ic { width: 14px; height: 14px; color: var(--muted); }
.v7m { display: grid; grid-template-columns: minmax(0, 1fr); gap: 28px; padding: 4px 2px 32px; transition: opacity 160ms ease; min-width: 0; }
.v7m > *, .v7-sec > *, .v7-two > * { min-width: 0; }
.v7m.dim { opacity: .55; }
.v7-num { display: grid; gap: 14px; }
.v7-row { display: flex; align-items: baseline; flex-wrap: wrap; gap: 10px 14px; }
.v7-big { font-family: 'Bricolage Grotesque', var(--font-display, inherit); font-size: 52px; line-height: 1; font-weight: 600; letter-spacing: -.02em; color: var(--data); font-variant-numeric: tabular-nums; }
.v7-big.none { font-size: 28px; color: var(--muted); }
.v7-was { color: var(--muted); font-size: 13px; }
.v7-was b { color: var(--ink-2); font-weight: 600; }
.v7-eq { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.v7-part { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 12px; border-radius: var(--r-pill); background: var(--surface-2); box-shadow: inset 0 0 0 1px var(--line); font-size: 12.5px; color: var(--ink-2); }
.v7-part b { color: var(--ink); font-weight: 600; }
.v7-op { color: var(--muted); font-size: 16px; }
.v7-goal { display: grid; gap: 8px; max-width: 520px; }
.v7-goal-t { position: relative; height: 8px; border-radius: 99px; background: var(--surface-3); }
.v7-goal-t .fillv { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 99px; background: var(--good); }
.v7-goal.miss .v7-goal-t .fillv { background: var(--bad); }
.v7-goal-t .tick { position: absolute; top: -4px; bottom: -4px; width: 2px; margin-left: -1px; border-radius: 2px; background: var(--ink); }
.v7-goal-t .tick.be { background: var(--muted); }
.v7-goal-l { display: flex; flex-wrap: wrap; gap: 6px 16px; font-size: 12.5px; color: var(--muted); }
.v7-goal-l b { color: var(--ink); font-weight: 600; }
.v7-goal-l .st { display: inline-flex; align-items: center; gap: 4px; font-weight: 600; }
.v7-goal-l .st .ic { width: 13px; height: 13px; }
.v7-goal.met .st { color: var(--good); }
.v7-goal.miss .st { color: var(--bad); }
.v7-sec { display: grid; gap: 12px; min-width: 0; }
.v7-sh { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 14px; }
.v7-sh h3 { margin: 0; font-size: 14px; font-weight: 600; color: var(--ink); }
.v7-sh .sp { flex: 1; }
.v7-lg { display: inline-flex; gap: 14px; font-size: 12px; color: var(--muted); }
.v7-lg span { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
.sw { display: inline-block; width: 10px; height: 10px; border-radius: 3px; flex: none; }
.sw.cur { background: var(--data); }
.sw.cmp { background: var(--v7-cmp); }
.v7-seg { display: inline-flex; padding: 3px; gap: 2px; border-radius: var(--r-pill); background: var(--surface-2); box-shadow: inset 0 0 0 1px var(--line); }
.v7-seg button { height: 26px; padding: 0 12px; border: 0; border-radius: var(--r-pill); background: none; color: var(--muted); font-size: 12px; font-weight: 500; }
.v7-seg button[aria-pressed="true"] { background: var(--surface); color: var(--ink); box-shadow: 0 1px 2px rgba(0,0,0,.12), inset 0 0 0 1px var(--line); }
.v7c { position: relative; width: 100%; min-width: 0; outline-offset: 4px; touch-action: pan-y; }
.v7c svg { display: block; overflow: visible; }
.v7c-g { stroke: var(--line); stroke-width: 1; }
.v7c-g.base { stroke: var(--line-strong); }
.v7c-ax { fill: var(--muted); font-size: 11px; font-variant-numeric: tabular-nums; }
.v7c-ax.lbl { fill: var(--ink-2); font-size: 11.5px; }
.v7c-bar { fill: var(--data); transition: opacity 120ms ease; }
.v7c-cmp { fill: var(--v7-cmp); transition: opacity 120ms ease; }
.v7c-wd { fill: var(--v7-cmp); }
.v7c-wu { fill: var(--data-2); }
.v7c-wl { stroke: var(--line-strong); stroke-dasharray: 2 3; }
.v7c-wv { fill: var(--ink-2); font-size: 11.5px; font-weight: 600; font-variant-numeric: tabular-nums; }
.v7c-cl { fill: none; stroke: var(--data); stroke-width: 2.25; stroke-linejoin: round; stroke-linecap: round; }
.v7c-pl { fill: none; stroke: var(--v7-cmp); stroke-width: 2; stroke-dasharray: 5 4; stroke-linejoin: round; }
.v7c-pl.solid { stroke: var(--data-2); stroke-dasharray: none; }
.v7c-dot { fill: var(--surface); stroke: var(--data); stroke-width: 2; opacity: 0; transition: opacity 120ms ease; }
.v7c-dot.cmp { stroke: var(--v7-cmp); }
.v7c-dot.on { opacity: 1; }
.v7c-end { fill: var(--data); stroke: var(--surface); stroke-width: 2; }
.v7c-goal { stroke: var(--ink-2); stroke-width: 1.25; stroke-dasharray: 4 4; }
.v7c-gl { fill: var(--ink-2); font-size: 11px; font-weight: 600; paint-order: stroke; stroke: var(--surface); stroke-width: 4px; }
.v7c-dot.aft { stroke: var(--data-2); }
.v7c-mk { stroke: var(--ink-2); stroke-width: 1; stroke-dasharray: 2 3; }
.v7c-mkd { fill: var(--surface); stroke: var(--ink); stroke-width: 2.5; }
.v7c-mkt { fill: var(--ink); font-size: 12px; font-weight: 650; paint-order: stroke; stroke: var(--surface); stroke-width: 4px; }
.v7c-x { stroke: var(--line-strong); stroke-width: 1; pointer-events: none; transition: opacity 100ms ease; }
.v7c svg:hover .v7c-bar:not(.on), .v7c svg:hover .v7c-cmp:not(.on) { opacity: .55; }
.v7c-tip { position: absolute; left: 0; top: 0; z-index: 2; display: grid; gap: 4px; min-width: 170px; padding: 10px 12px; border-radius: 10px; background: var(--tip-bg); color: var(--tip-fg); font-size: 12px; pointer-events: none; opacity: 0; transition: opacity 120ms ease; box-shadow: var(--sh-2); }
.v7c-tip.on { opacity: 1; }
.v7c-tip > b { font-weight: 600; margin-bottom: 2px; }
.v7c-l { display: grid; grid-template-columns: 10px 1fr auto; align-items: center; gap: 8px; }
.v7c-l b { font-weight: 600; }
.v7c-n { color: var(--tip-muted); margin-top: 2px; }
.v7-sb { display: grid; gap: 2px; }
.v7-sb-r { display: grid; grid-template-columns: minmax(120px, 200px) 1fr auto 44px; align-items: center; gap: 14px; padding: 9px 0; box-shadow: inset 0 -1px 0 var(--line); font-size: 13px; }
.v7-sb-r:last-child { box-shadow: none; }
.v7-sb-n { display: inline-flex; align-items: center; gap: 8px; min-width: 0; color: var(--ink); }
.v7-sb-n span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.v7-sb-t { height: 10px; border-radius: 99px; background: var(--surface-3); overflow: hidden; }
.v7-sb-t i { display: block; height: 100%; border-radius: 99px; background: var(--grad-h); }
.v7-sb-r b { font-weight: 600; text-align: right; }
.v7-sb-p { color: var(--muted); text-align: right; font-size: 12px; }
.v7-two { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
.v7-mini { display: grid; gap: 8px; min-width: 0; padding: 14px 14px 6px; border-radius: 14px; box-shadow: inset 0 0 0 1px var(--line); }
.v7-mini-h { display: flex; align-items: center; gap: 6px; font-size: 12.5px; color: var(--ink-2); }
.v7-mini-h b { margin-left: auto; color: var(--ink); font-weight: 600; }
.v7-fail { display: flex; align-items: center; gap: 10px; padding: 14px; border-radius: 12px; background: var(--bad-bg); color: var(--bad); font-size: 13px; }
.v7-fail .btn { margin-left: auto; }
.v7-sk { display: grid; gap: 14px; }
.v7-sk i { display: block; height: 18px; width: 40%; border-radius: 8px; background: var(--surface-3); }
.v7-sk i:first-child { height: 46px; width: 30%; }
.v7-sk i.tall { height: 240px; width: 100%; }
@media (max-width: 767px) {
  .v7-mx .mp-h { flex-wrap: wrap; }
  .v7-hc { order: 3; width: 100%; justify-content: flex-start; margin-left: 0; flex-wrap: wrap; }
  .v7-hc .v7-win { flex: 1 1 100%; }
  .v7-hc .v7-cmp { flex: 1 1 auto; }
  .v7-win { min-width: 0; overflow: hidden; } .v7-win span { overflow: hidden; text-overflow: ellipsis; }
  .v7-lg { flex-wrap: wrap; gap: 4px 12px; } .v7-lg span { white-space: normal; }
  .v7-big { font-size: 42px; }
  .v7-two { grid-template-columns: 1fr; }
  .v7-sb-r { grid-template-columns: minmax(90px, 1fr) 1fr auto; }
  .v7-sb-p { display: none; }
}
`;
