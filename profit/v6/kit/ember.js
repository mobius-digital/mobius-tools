/* Ember chart primitives (mockup D). Inline SVG, tabular numbers, tooltips on hover AND keyboard focus (the chart
   is one tab stop; Left and Right move through the points). Marks are facts only: goal, break-even, Now.
   Pages hand these the numbers the metrics layer returned; nothing here works a number out beyond placing it.
     hourlyChart(o)  gradient bars by hour, the compare day as a dashed step line, running MER line, goal /
                     break-even / Now, toggles; promo: dot columns (the #/design promo render only)
     lineArea(o)     a monotone line (soft area only for a total: area: true) and the compare dashed
     barsChart(o)    one gradient bar per point, the last (or a picked one) lit, the compare a dashed step line
     spark(values, o)  tiny line, optional ghost and goal
     bullet(o)       one bar on a scale with goal and break-even ticks, under goal status and an overflow arrow
     miniBullet(o)   the table cell bullet (goal tick, muted under goal)
     bulletScale, goalStatus  the scale and the under / met word the bullets use
     splitBar(o)     100% split by source: the one stack bar (kit/bar.js), parts named by logo and name
     sourceColor(id), sourceLegend(rows)
   Every bar here is the one bar (kit/bar.js): the ember gradient with rounded tops; the compare period is ONE dashed
   step line over the bars (never a gray bar). Every line is a monotone cubic (kit/curve.js: smooth, no overshoot).
   Sources are told apart by logo or name, never by bar color. */

import { h, svgNode, nextId, tooltip, srcIcon } from '../kit.js';
import { isV7 } from '../look.js';
import { fmtValue } from '../fmt.js';
import { numText } from './number.js';
import { bucketLabel, bucketTick } from './grain.js';
import { reduced } from '../motion.js';
import { BAR, barRect, columnMarkup, stepMarkup, stackBar, barSwatch } from './bar.js';
import { monotonePath } from './curve.js';
import { sourceLogo } from '../icons.js';
import { storeSalesBars } from './storesales.js';
import { chartHover, withWeekday, deltaPct } from './hovertip.js';

const r1 = n => Math.round(n * 10) / 10;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (v, f, compact) => (compact ? fmtValue(v, f || 'money', { compact: true }) : numText(v, f || 'money'));
const rx = v => numText(+v, 'ratio');
/** Where each fact line's name goes (Cole 11-29): at the RIGHT end of its line, inside the plot, right aligned, so it
    never meets a y tick on the left. Each name tries just above its line, then just below, then a step further out;
    a spot that would touch an avoid box (the last bar, its value, the last point) or a name already placed is skipped,
    and when no spot at the right end is clear it tries each `alt` right edge (left of the last bar or point).
    marks: [{ y, label }] -> each gets tx (right edge), ty (text baseline) and box. Returns marks.
      opts: { right, top, bottom, avoid: [[x0, y0, x1, y1]], alt: [right edges], charW, h, pad } */
export function markSpots(marks, { right, top = 0, bottom = Infinity, avoid = [], alt = [], charW = 6, h = 12, pad = 4 } = {}) {
  const hit = (a, b) => a[0] < b[2] + 1 && b[0] < a[2] + 1 && a[1] < b[3] + 1 && b[1] < a[3] + 1;
  const placed = [];
  marks.slice().sort((a, b) => a.y - b.y).forEach(m => {
    const w = String(m.label || '').length * charW + pad;
    const cs = [m.y - h / 2 - 2, m.y + h / 2 + 3, m.y - h * 1.5 - 3, m.y + h * 1.5 + 4, m.y - h * 2.5 - 4, m.y + h * 2.5 + 5];
    let pick = null;
    for (const r of [right, ...alt]) {
      for (const c of cs) {
        const box = [r - w, c - h / 2, r, c + h / 2];
        if (box[1] < top || box[3] > bottom) continue;
        if (avoid.some(a => hit(a, box)) || placed.some(p => hit(p, box))) continue;
        pick = { r, c, box }; break;
      }
      if (pick) break;
    }
    if (!pick) { const c = Math.max(top + h / 2, Math.min(bottom - h / 2, m.y - h / 2 - 2)); pick = { r: right, c, box: [right - w, c - h / 2, right, c + h / 2] }; }
    placed.push(pick.box);
    m.tx = pick.r; m.ty = pick.c + h / 2 - 2.5; m.box = pick.box;
  });
  return marks;
}
const hourName = hr => (hr % 12 || 12) + (hr < 12 ? ' AM' : ' PM');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** A point label: an ISO date reads 'Nov 21'; anything else as given. */
export const pointName = l => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(l || '')); return m ? MON[+m[2] - 1] + ' ' + (+m[3]) : String(l == null ? '' : l); };
const hourTick = hr => (hr === 0 ? '12a' : hr < 12 ? hr + 'a' : hr === 12 ? '12p' : (hr - 12) + 'p');

/* section rule 3: platforms are shown by logo or name, never by bar color. sourceColor stays as a shim for old
   callers and returns the one data orange for every id; a page names the source next to the mark. */
const SRC_VAR = { meta: 'meta', facebook: 'meta', instagram: 'meta', google: 'google', googleads: 'google', tiktok: 'tiktok', amazon: 'amazon',
  email: 'email', klaviyo: 'email', attentive: 'email', sms: 'email', direct: 'direct', organic: 'direct', other: 'other' };
/** The source group of an id ('meta', 'google', 'tiktok', 'amazon', 'email', 'direct', 'other'). */
export const sourceGroup = id => SRC_VAR[id] || 'other';
/** DEPRECATED shim: every source draws in the data orange (rule 3). Use a logo or the name to tell them apart. */
export const sourceColor = () => 'var(--data)';
export const SOURCE_ORDER = ['meta', 'google', 'tiktok', 'amazon', 'email', 'direct', 'other'];

/* Every line in the app is a monotone cubic (Cole 11-29, design note 5; kit/curve.js): smooth, never past the min or
   max of the two points it joins, so no peak or dip the data does not have. The promo render keeps its own curve. */
const linePath = pts => monotonePath(pts);
const smooth = pts => linePath(pts);
function curvePath(pts, t = 0.18) {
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
/** The dot ladder (the hourly hero, Home and the number panel, and the promo render): one dot is $10, 25, 50, 100,
    250, 500, 1K, 2.5K, 5K or 10K. */
export const DOT_LADDER = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000];
/** dotValue(maxHour): the value of one dot so the day's tallest hour is 15 to 25 dots, closest to 20 when several
    fit. When none fits (a very small or very large day) the step whose count is nearest 20 wins. Home and the metric
    panel pass the same day's hours, so they always agree. */
/** A closed day's name in a chart legend, the same on Home, the panel and Ads: "Sat, Nov 28". */
export const dayTag = l => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(l || '')); if (!m) return String(l == null ? '' : l);
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()] + ', ' + pointName(l); };
export function dotValue(maxHour) {
  const m = +maxHour || 0;
  if (!(m > 0)) return DOT_LADDER[0];
  const score = v => Math.abs(Math.log((m / v) / 20));
  const fits = DOT_LADDER.filter(v => m / v >= 15 && m / v <= 25);
  return (fits.length ? fits : DOT_LADDER).reduce((a, v) => (score(v) < score(a) ? v : a));
}

/* one tooltip per chart: hover a column, or focus the chart and use Left and Right */
/* the new look (look.js isV7): the one shared tooltip (kit/hovertip.js) with its guide, dot and glide. rows(i) gives
   the structured readout; without it the .t1 / .t2 / .t3 html is read as one. yAt / plot place the dot and guide. */
function wireTip(wrap, svg, { n, xAt, html, start = n - 1, onMove, rows, yAt, plot, name, sw, pick, pickOnly }) {
  if (isV7()) return chartHover(wrap, svg, { n, xAt, yAt, plot, start, onMove, pick, pickOnly, content: i => (rows ? rows(i) : html(i)), legacy: { name, sw } });
  const tip = h('div', { class: 'chtip', role: 'status', 'aria-live': 'polite' });
  wrap.append(tip);
  let at = -1;
  const show = i => {
    at = Math.max(0, Math.min(n - 1, i));
    tip.innerHTML = html(at);
    const W = wrap.clientWidth, x = xAt(at) * (svg.getBoundingClientRect().width || W);
    const tw = tip.offsetWidth || 180;
    const right = x + 16 + tw < W;
    /* clamped so a tooltip never pokes past either edge (a phone page must not scroll sideways) */
    tip.style.left = (right ? Math.min(x + 14, Math.max(0, W - tw)) : Math.max(tw, x - 14)) + 'px';
    tip.classList.toggle('left', !right);
    tip.classList.add('on');
    onMove && onMove(at);
  };
  const hide = () => { tip.classList.remove('on'); onMove && onMove(-1); };
  svg.addEventListener('pointermove', e => { const r = svg.getBoundingClientRect(); const f = (e.clientX - r.left) / r.width; let best = 0, bd = 9; for (let i = 0; i < n; i++) { const d = Math.abs(xAt(i) - f); if (d < bd) { bd = d; best = i; } } show(best); });
  svg.addEventListener('pointerleave', e => { if (e.pointerType === 'touch') return; if (document.activeElement !== wrap) hide(); });
  /* touch: a tap reads the nearest point and keeps it until the next tap or a tap elsewhere; vertical pans scroll */
  svg.style.touchAction = 'pan-y';
  svg.addEventListener('pointerup', e => { if (e.pointerType !== 'touch') return; const r = svg.getBoundingClientRect(); const f = (e.clientX - r.left) / r.width; let best = 0, bd = 9; for (let i = 0; i < n; i++) { const d = Math.abs(xAt(i) - f); if (d < bd) { bd = d; best = i; } } try { wrap.focus({ preventScroll: true }); } catch { /* old browsers */ } show(best); });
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

/** hourlyChart({ hours, lastWeek, mer, goal, breakEven, now, format, title, dayLabel, lastLabel, showMer, showLast, promo, onToggle })
    hours: 24 values (null for hours not reached); lastWeek: 24 values for the compare day (dashed step line); mer: 24
    running MER values (null where it means nothing, e.g. before the ads ramp); goal / breakEven: MER marks (right
    axis); now: the current hour (the lit column), or null for a closed day.
    Every hour is the ONE gradient bar (Cole 11-30, fix 1, desktop and phone alike) on a $ axis with 2 or 3 round
    ticks; the legend names the day. The compare day is ONE dashed step line over the bars. promo: true is the
    marketing render (#/design?promo=1 only): dot columns, its own ramp, every line on, glow up.
    The two lines can be switched off from the legend.
    Returns { el, svg, style: 'bars' | 'dots', unit (dots only), setLines({ mer, last }) }. */
/** hourlyMarkup(o, uid): the SVG text hourlyChart draws (no DOM, so node tests read it): dot columns, or bars with
    style: 'bars'. -> { svg, hours, last, mer, promo, dots, nowH, cx, W, unit } */
export function hourlyMarkup(o = {}, uid = 'hc0') {
  const hours = (o.hours || []).slice(0, 24); while (hours.length < 24) hours.push(null);
  const last = o.lastWeek || null, mer = o.mer || null;
  const promo = !!o.promo;
  /* ONE bar style everywhere (Cole 11-30, fix 1): the ember gradient bar by hour; dot columns only in the promo
     render on #/design */
  const dots = promo;
  const dayMax = Math.max(0, ...hours.map(v => +v || 0));
  /* the scale follows the day and the compare day UP TO NOW (audit: a whole compare day set a $2K axis and today's
     bars were slivers); the compare line past now is clipped at the top */
  const nowCut = o.now != null && o.now >= 0 ? o.now + 1 : 24;
  const allMax = Math.max(1e-9, dayMax, ...(last || []).slice(0, nowCut).map(v => +v || 0));
  const W = o.width || 920, padL = o.padL != null ? o.padL : 44, padR = o.padR != null ? o.padR : mer ? 44 : 14, padT = 26, padB = 24;
  const plotW = W - padL - padR, colW = plotW / 24;
  /* dots: the day's own tallest hour picks one dot (the compare line may run taller and is clipped at the top).
     bars: a round $ axis, 2 or 3 ticks, the top tick at or above the tallest hour and the compare line */
  let unit = null, rows = 0, pitch = 0, r = 0, plotH, top = 0;
  const ticks = [];
  if (dots) {
    unit = o.unit || dotValue(dayMax);
    rows = o.rows || Math.max(16, Math.min(34, Math.ceil(Math.max(1, allMax) / unit) + 1));
    pitch = o.pitch || Math.min(16, (o.plotH || 264) / rows); r = o.dot || Math.min(3.8, pitch * 0.35, colW * 0.36);
    plotH = rows * pitch;
    const step = niceStep(rows * unit / 4);
    for (let v = step; v <= rows * unit + 0.001; v += step) ticks.push(v);
  } else {
    plotH = o.plotH || 240;
    let step = niceStep(allMax / 2.5);
    if (Math.ceil(allMax / step - 1e-9) > 3) step = niceStep(allMax / 2);
    if (Math.ceil(allMax / step - 1e-9) > 3) step = niceStep(allMax / 1.5);
    top = Math.max(step, Math.ceil(allMax / step - 1e-9) * step);
    for (let v = step; v <= top + 1e-9; v += step) ticks.push(v);
  }
  const H = padT + plotH + padB, base = padT + plotH;
  const cx = i => padL + colW * (i + 0.5);
  const yV = dots ? v => base - (v / unit) * pitch : v => base - (v / (top * 1.04)) * plotH;
  /* the MER axis shares the grid: the top of the plot is merMax */
  const merMax = Math.max(4, Math.ceil(Math.max(o.goal || 0, o.breakEven || 0, ...(mer || []).filter(v => v != null)) + 0.5));
  const yM = m => base - (m / merMax) * plotH;
  const nowH = o.now == null ? -1 : o.now;
  const aria = dots ? `, one dot is ${esc(fmtValue(unit, o.format || 'money'))}` : ', bars by hour';
  /* dots run one ramp from the foot to the top of the dot area (--hc-lo to --hc-hi: the one orange in the app, the
     promo's own ramp there); the bars are the one gradient bar (kit/bar.js) */
  let s = `<svg viewBox="0 0 ${W} ${H}" class="hc-svg${promo ? ' promo' : dots ? ' hc-dots' : ' hc-bars'}" role="img" aria-label="${esc(o.title || 'Sales by hour')}${aria}">` + (dots ? `<defs>
    <linearGradient id="${uid}g" gradientUnits="userSpaceOnUse" x1="0" y1="${base}" x2="0" y2="${padT}"><stop offset="0" style="stop-color:var(--hc-lo)"/><stop offset="1" style="stop-color:var(--hc-hi)"/></linearGradient>${promo ? `
    <filter id="${uid}f" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="4"/></filter>` : ''}</defs>` : '');
  if (!dots) s += `<line class="ch-base" x1="${padL - 6}" x2="${W - padR}" y1="${base + 0.5}" y2="${base + 0.5}"/>`;
  ticks.forEach(v => {
    const y = r1(yV(v));
    s += `<line class="ch-gl" x1="${padL - 6}" x2="${W - padR}" y1="${y}" y2="${y}"/><text class="ch-ax" x="${padL - 8}" y="${y + 3.5}" text-anchor="end">${esc(fmt(v, o.format, true))}</text>`;
  });
  if (mer) for (let m = 1; m < merMax; m++) s += `<text class="ch-ax ch-ax2 hc-m" x="${W - padR + 8}" y="${r1(yM(m)) + 3.5}">${rx(m)}</text>`;
  /* bar mode: the one gradient bar per hour (kit/bar.js columnMarkup); the compare day is the step line below */
  const bw = Math.max(2, colW * 0.72);
  const yOf = v => (v == null || !(v > 0) ? null : Math.min(base - 1.5, yV(v)));
  for (let i = 0; i < 24; i++) {
    const cur = i === nowH;
    let g = `<g class="hc-col${cur ? ' cur' : ''}" data-i="${i}">`;
    if (cur) g += `<rect class="hc-nowbg" x="${r1(cx(i) - colW / 2 + 1)}" y="${padT - 6}" width="${r1(colW - 2)}" height="${plotH + 10}" rx="8"/>`;
    /* an invisible column so a click anywhere over the hour lands on it */
    if (!promo) g += `<rect class="hc-hit" x="${r1(cx(i) - colW / 2)}" y="${padT}" width="${r1(colW)}" height="${plotH}"/>`;
    if (dots) {
      const n = hours[i] == null ? 0 : Math.max(hours[i] > 0 ? 1 : 0, Math.round(hours[i] / unit));
      for (let k = 0; k < rows; k++) {
        const y = r1(base - pitch * (k + 0.5));
        g += k < n ? `<circle class="hc-d${cur ? ' now' : ''}" style="--d:${i * 22 + k * 10}ms" fill="url(#${uid}g)" cx="${r1(cx(i))}" cy="${y}" r="${r}"/>` : `<circle class="hc-off" cx="${r1(cx(i))}" cy="${y}" r="${r1(r * 0.6)}"/>`;
      }
    } else {
      g += columnMarkup({ x: cx(i) - bw / 2, w: bw, y: yOf(hours[i]), base, cls: 'hc-b' + (cur ? ' now' : ''), attrs: `style="--d:${i * 18}ms"` });
    }
    s += g + '</g>';
  }
  /* the compare day: ONE dashed step line over the columns, each hour's step across its own slot (design note 3) */
  /* today: the compare day's line stops at the hour in progress (the same hours the chip compares) */
  if (last) s += stepMarkup(last.slice(0, 24).map((v, i) => (i >= nowCut ? null : v)).map((v, i) => (v == null || !(v >= 0) ? null : { x0: cx(i) - colW / 2, x1: cx(i) + colW / 2, y: Math.max(padT - 4, dots ? yV(v) : Math.min(base - 0.5, yV(v))) })), { cls: 'hc-last' });
  /* the mark's name sits at the left end: the MER line ends on the right (Now), so a right label sat on its end dot */
  /* the mark's name sits at the RIGHT end inside the plot (as the tiles do), never across the left $ axis */
  const mark = (m, cls, label, dy) => { const y = r1(yM(m)); return `<g class="hc-mk ${cls}"><line x1="${padL - 6}" x2="${W - padR}" y1="${y}" y2="${y}"/><text x="${W - padR - 4}" y="${y + dy}" text-anchor="end">${esc(label)}</text></g>`; };
  /* goal above its line, break-even below; when the two lines sit close the names move apart */
  const close = mer && o.goal && o.breakEven && Math.abs(yM(+o.goal) - yM(+o.breakEven)) < 18;
  if (mer && o.goal) s += mark(+o.goal, 'go', `Store MER goal ${rx(o.goal)}`, close && yM(+o.goal) > yM(+o.breakEven) ? 14 : -5);
  if (mer && o.breakEven) s += mark(+o.breakEven, 'be', `Break-even ${rx(o.breakEven)}`, close && yM(+o.breakEven) < yM(+o.goal) ? -5 : 12);
  if (mer) {
    const pts = mer.map((m, i) => (m == null ? null : [cx(i), yM(Math.min(m, merMax))])).filter(Boolean);
    if (pts.length > 1) {
      const d = promo ? curvePath(pts) : linePath(pts); const e = pts[pts.length - 1];
      s += `<g class="hc-merg">${promo ? `<path class="hc-merglow" d="${d}" filter="url(#${uid}f)"/>` : ''}<path class="hc-mer" d="${d}"/><circle class="hc-merend" cx="${r1(e[0])}" cy="${r1(e[1])}" r="4"/></g>`;
    }
  }
  for (let i = 0; i < 24; i += 3) if (nowH < 0 || Math.abs(i - nowH) >= 2) s += `<text class="ch-ax" x="${r1(cx(i))}" y="${H - 6}" text-anchor="middle">${hourTick(i)}</text>`;
  if (nowH >= 0) s += `<text class="ch-ax hc-now" x="${r1(cx(nowH))}" y="${H - 6}" text-anchor="middle">Now</text>`;
  s += '</svg>';
  return { svg: s, hours, last, mer, promo, dots, nowH, cx, W, unit, H, padT, base, yOf };
}
export function hourlyChart(o = {}) {
  const { svg: markup, hours, last, mer, promo, dots, nowH, cx, W, unit, H, padT, base, yOf } = hourlyMarkup(o, nextId('hc'));
  /* v7: one axis only (dataviz), so no Store MER line on a right axis; MER has its own tile and pop-up */
  let showMer = !isV7() && (promo || o.showMer !== false), showLast = promo || o.showLast !== false;
  const svg = svgNode(markup);
  const wrap = h('div', { class: 'chwrap hc', tabindex: '0', 'aria-label': (o.title || 'Sales by hour') + '. Use the arrow keys to read each hour.' }, svg);
  const apply = () => { svg.classList.toggle('no-mer', !showMer); svg.classList.toggle('no-last', !showLast); };
  apply();
  const last24 = Math.max(0, ...hours.map((v, i) => (v != null ? i : 0)));
  wireTip(wrap, svg, { n: 24, xAt: i => cx(i) / W, start: nowH >= 0 ? nowH : last24,
    html: i => {
      const v = hours[i];
      const lines = [];
      if (last && last[i] != null) lines.push(`<span>${esc(o.lastLabel || 'Last week')}</span><b>${esc(fmt(last[i], o.format))}</b>`);
      if (mer && mer[i] != null) lines.push(`<span>Running MER</span><b>${rx(mer[i])}</b>`);
      return `<div class="t1">${hourName(i)}${i === nowH ? ' so far' : ''}</div><div class="t2">${v == null ? 'Not yet' : esc(fmt(v, o.format === 'money' || !o.format ? 'money_precise' : o.format))}</div><div class="t3">${lines.join('')}</div>`;
    },
    rows: i => {
      const v = hours[i], lv = last && last[i] != null ? last[i] : null;
      return { title: hourName(i) + (i === nowH ? ' so far' : ''), rows: [
        { name: o.dayLabel || 'Today', value: v == null ? 'Not yet' : fmt(v, o.format === 'money' || !o.format ? 'money_precise' : o.format), sw: 'bar', delta: v != null && lv != null ? deltaPct(v, lv) : null },
        lv != null ? { name: o.lastLabel || 'Last week', value: fmt(lv, o.format), sw: 'dash' } : null,
        showMer && mer && mer[i] != null ? { name: 'Running MER', value: rx(mer[i]), sw: 'line' } : null] };
    },
    yAt: i => (yOf(hours[i]) == null ? null : yOf(hours[i]) / H), plot: [padT / H, base / H],
    onMove: i => { svg.querySelectorAll('.hc-col.on').forEach(c => c.classList.remove('on')); if (i >= 0) svg.querySelector(`.hc-col[data-i="${i}"]`)?.classList.add('on'); svg.classList.toggle('focus', i >= 0); } });
  const legend = h('div', { class: 'ch-legend', role: 'group', 'aria-label': 'Chart lines' },
    dots ? legendItem('dot', `${o.dayLabel || 'Today'}, 1 dot = ${fmtValue(unit, o.format || 'money')}`) : legendItem('sq bar', o.dayLabel || 'Today'),
    last ? legendItem('step', 'Dashed: ' + (o.lastLabel || 'Last week'), promo ? null : { on: showLast, onChange: v => { showLast = v; apply(); o.onToggle && o.onToggle({ mer: showMer, last: showLast }); } }) : null,
    mer && !isV7() ? legendItem('line', 'Store MER (right axis)', promo ? null : { on: showMer, onChange: v => { showMer = v; apply(); o.onToggle && o.onToggle({ mer: showMer, last: showLast }); } }) : null,
    mer && o.goal ? legendItem('goal', `Store MER goal ${rx(o.goal)}`) : null,
    mer && o.breakEven ? legendItem('be', `Break-even ${rx(o.breakEven)}`) : null);
  const el = h('div', { class: 'hcbox' + (promo ? ' promo' : '') }, legend, wrap);
  if (!reduced() && !promo) svg.classList.add('enter');
  return { el, svg, unit: dots ? unit : null, style: dots ? 'dots' : 'bars', setLines({ mer: m, last: l } = {}) { if (m != null) showMer = !!m; if (l != null) showLast = !!l; apply(); } };
}

/** lineArea({ series: [{ label|date, value }], compare: [{ label|date, value }], extra: [{ series, label }], goal,
    goalLabel, format, height, width, title, seriesLabel, compareLabel, area, yTicks, xLabels, tick, tipLabel, marks })
    A monotone line (kit/curve.js) and the compare period as a DASHED line (same-length earlier period, same grain).
    No fill unless the line is a total: area: true (a running total) adds the soft area (design note 5). Always
    has x labels (every point when 8 or fewer, else first, middle, last; xLabels: 'all' forces every point), 2 or 3
    y ticks (yTicks), and the hover / keyboard tooltip with exact values. tick(point, i) -> the x label text;
    tipLabel(point, i) -> the tooltip's first line. marks: [{ value, label, kind: 'goal'|'be' }] fact lines.
    extra: more lines on the same scale (an estimate), drawn dotted with their own legend name and tooltip row. */
export function lineArea(o = {}) {
  const S = o.series || [], C = o.compare || null, E = (o.extra || []).filter(x => x && Array.isArray(x.series) && x.series.length);
  const W = o.width || 640, H = o.height || 200, padL = o.padL != null ? o.padL : 44, padR = o.padR != null ? o.padR : 12, padT = 12, padB = 22;
  const marks = [...(o.goal != null ? [{ value: o.goal, label: o.goalLabel || 'Goal ' + fmt(o.goal, o.format), kind: 'go' }] : []), ...(o.marks || []).map(m => ({ ...m, kind: m.kind === 'be' ? 'be' : 'go' }))];
  const all = [...S, ...(C || []), ...E.flatMap(x => x.series)].map(p => p.value).filter(v => v != null).concat(marks.map(m => m.value));
  const lo = Math.min(0, ...all), hi = Math.max(1e-9, ...all) * 1.08;
  const n = Math.max(S.length, C ? C.length : 0, ...E.map(x => x.series.length));
  const X = i => padL + (n < 2 ? (W - padL - padR) / 2 : (i / (n - 1)) * (W - padL - padR)), Y = v => padT + (1 - (v - lo) / (hi - lo || 1)) * (H - padT - padB);
  const step = niceStep((hi - lo) / (o.yTicks || 2.5));
  const lab = (p, i) => (o.tick ? o.tick(p, i) : pointName(p.label || p.date));
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Line chart')}">`;
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) { const y = r1(Y(v)); s += `<line class="ch-gl" x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/><text class="ch-ax" x="${padL - 6}" y="${y + 3.5}" text-anchor="end">${esc(fmt(v, o.format, true))}</text>`; }
  const pts = S.map((p, i) => (p.value == null ? null : [X(i), Y(p.value)])).filter(Boolean);
  /* a mark's name sits at the RIGHT end of its line, inside the plot (clear of the y ticks on the left); it steps
     above or below to stay off the last point, and close names move apart (markSpots) */
  { const e = pts[pts.length - 1]; const av = e ? [[e[0] - 7, e[1] - 7, e[0] + 7, e[1] + 7]] : [];
    markSpots(marks.map(m => Object.assign(m, { y: Y(m.value) })), { right: W - padR - 2, top: padT - 10, bottom: H - padB - 2, avoid: av, alt: e ? [e[0] - 10] : [] })
      .forEach(m => { const y = r1(m.y); s += `<g class="hc-mk ${m.kind}"><line x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/><text x="${r1(m.tx)}" y="${r1(m.ty)}" text-anchor="end">${esc(m.label)}</text></g>`; }); }
  if (C) { const cp = C.map((p, i) => (p.value == null ? null : [X(i), Y(p.value)])).filter(Boolean); if (cp.length) s += `<path class="la-ghost" d="${smooth(cp, 0.16)}"/>`; }
  E.forEach(x => { const ep = x.series.map((p, i) => (p.value == null ? null : [X(i), Y(p.value)])).filter(Boolean); if (ep.length > 1) s += `<path class="la-est" d="${smooth(ep, 0.16)}"/>`; });
  if (pts.length) {
    const d = smooth(pts, 0.16), e = pts[pts.length - 1];
    if (o.area === true && pts.length > 1) s += `<path class="la-area" d="${d} L${r1(e[0])},${H - padB} L${r1(pts[0][0])},${H - padB} Z"/>`;
    s += `<path class="la-line" d="${d}"/><circle class="la-end" cx="${r1(e[0])}" cy="${r1(e[1])}" r="3.6"/>`;
  }
  const every = o.xLabels === 'all' || n <= 8;
  const ticks = every ? [...Array(n).keys()] : [0, Math.floor((n - 1) / 2), n - 1];
  ticks.forEach(i => { const p = S[i] || (C && C[i]); if (p) s += `<text class="ch-ax" x="${r1(X(i))}" y="${H - 6}" text-anchor="${n > 1 && i === 0 ? 'start' : n > 1 && i === n - 1 ? 'end' : 'middle'}">${esc(lab(p, i))}</text>`; });
  s += `<line class="la-cur" x1="0" x2="0" y1="${padT}" y2="${H - padB}"/><circle class="la-dot" r="4" cx="-10" cy="-10"/></svg>`;
  const svg = svgNode(s);
  const wrap = h('div', { class: 'chwrap', tabindex: '0', 'aria-label': (o.title || 'Line chart') + '. Use the arrow keys to read each point.' }, svg);
  const cur = svg.querySelector('.la-cur'), dot = svg.querySelector('.la-dot');
  const isoOf = p => (p && (p.date || p.key || p.label)) || '';
  wireTip(wrap, svg, { n, xAt: i => X(i) / W,
    yAt: i => (S[i] && S[i].value != null ? Y(S[i].value) / H : null), plot: [padT / H, (H - padB) / H],
    rows: i => {
      const p = S[i] || {}, c = C && C[i];
      const src = S[i] || c || (E[0] && E[0].series[i]) || {};
      const first = o.tipLabel ? o.tipLabel(src, i) : pointName(src.label || src.date);
      const cl = c && (c.label || c.date) && (c.label || c.date) !== (p.label || p.date) ? ' (' + pointName(c.label || c.date) + ')' : '';
      return { title: withWeekday(first, isoOf(src)), rows: [
        { name: o.seriesLabel || (c ? 'This period' : o.title || 'Value'), value: p.value == null ? 'Not yet' : fmt(p.value, o.format), sw: 'line', delta: c && c.value != null && p.value != null ? deltaPct(p.value, c.value) : null },
        c && c.value != null ? { name: (o.compareLabel || 'Compare') + cl, value: fmt(c.value, o.format), sw: 'dash' } : null,
        ...E.map(x => (x.series[i] && x.series[i].value != null ? { name: x.label || 'Estimate', value: fmt(x.series[i].value, o.format), sw: 'dash' } : null))] };
    },
    html: i => {
    const p = S[i] || {}, c = C && C[i];
    const ex = E.map(x => (x.series[i] && x.series[i].value != null ? `<span>${esc(x.label || 'Estimate')}</span><b>${esc(fmt(x.series[i].value, o.format))}</b>` : '')).join('');
    const src = S[i] || c || (E[0] && E[0].series[i]) || {};
    const first = o.tipLabel ? o.tipLabel(src, i) : pointName(src.label || src.date);
    const cl = c && (c.label || c.date) && (c.label || c.date) !== (p.label || p.date) ? ', ' + esc(pointName(c.label || c.date)) : '';
    return `<div class="t1">${esc(first)}</div><div class="t2">${p.value == null ? 'Not yet' : esc(fmt(p.value, o.format))}</div>${c || ex ? `<div class="t3">${c ? `<span>${esc(o.compareLabel || 'Compare')}${cl}</span><b>${esc(fmt(c.value, o.format))}</b>` : ''}${ex}</div>` : ''}`;
  }, onMove: i => {
    if (isV7()) return; /* the shared guide and dot draw instead */
    if (i < 0) { cur.style.opacity = 0; dot.style.opacity = 0; return; }
    cur.setAttribute('x1', X(i)); cur.setAttribute('x2', X(i)); cur.style.opacity = 1;
    const v = S[i] && S[i].value; if (v != null) { dot.setAttribute('cx', X(i)); dot.setAttribute('cy', Y(v)); dot.style.opacity = 1; } else dot.style.opacity = 0;
  } });
  const legend = o.legend === false ? null : C || E.length ? h('div', { class: 'ch-legend' }, legendItem('line', o.seriesLabel || 'This period'), C ? legendItem('step', 'Dashed: ' + (o.compareLabel || 'Compare')) : null,
    ...E.map(x => legendItem('est', x.label || 'Estimate'))) : null;
  return h('div', { class: 'labox' }, legend, wrap);
}

/** barsChart({ series: [{ label|date, value }], compare: [values or { value }], lit, goal, goalLabel, marks, format,
    height, width, title, ticks, tick, tipLabel, compareLabel, seriesLabel })
    One gradient bar per point (a day, a week, a month, or an hour), the last (or a picked one) lit. compare: the
    same-length earlier period at the same grain, ONE dashed step line over the bars (never a gray bar). Hover and arrow keys read each
    bar with exact values. tick(point, i) -> the x label; tipLabel(point, i) -> the tooltip's first line. */
export function barsChart(o = {}) {
  const S = o.series || [];
  const CO = o.compare ? o.compare.map(c => (c != null && typeof c === 'object' ? c : { value: c })) : null;
  const C = CO ? CO.map(c => (c && c.value != null ? c.value : null)) : null;
  const W = o.width || 560, H = o.height || 180, padT = 14, padB = 20, gap = S.length > 40 ? 1 : BAR.gap;
  /* padL / padR: a fixed plot inset, so stacked rows (Today by hour) share one x axis; 0 by default (axis inside) */
  const pL = +o.padL || 0, pR = +o.padR || 0;
  const marks = [...(o.goal != null ? [{ value: o.goal, label: o.goalLabel || 'Goal', kind: 'go' }] : []), ...(o.marks || []).map(m => ({ ...m, kind: m.kind === 'be' ? 'be' : 'go' }))];
  /* 2 or 3 round ticks, the top one at or above the larger of the series, the compare and the marks */
  const rawMax = Math.max(1e-9, ...S.map(p => +p.value || 0), ...(C || []).map(v => +v || 0), ...marks.map(m => +m.value || 0));
  let step = niceStep(rawMax / 2.5);
  if (Math.ceil(rawMax / step - 1e-9) > 3) step = niceStep(rawMax / 2);
  if (Math.ceil(rawMax / step - 1e-9) > 3) step = niceStep(rawMax / 1.5);
  const topTick = Math.max(step, Math.ceil(rawMax / step - 1e-9) * step);
  const max = topTick * 1.04;
  /* a loss (a value under $0) gets room below the baseline, on the same scale, so it never runs into the x labels */
  const rawMin = Math.min(0, ...S.map(p => +p.value || 0));
  const below = rawMin < 0 ? Math.ceil(-rawMin / step - 1e-9) * step : 0;
  const plotH = H - padT - padB, unit = plotH / (max + below);
  const bw = (W - pL - pR - gap * (S.length - 1)) / Math.max(1, S.length), base = padT + max * unit, Y = v => base - v * unit;
  /* lit: null or absent lights the last bar; -1 lights none (a closed day) */
  const lit = o.lit == null ? S.length - 1 : o.lit;
  const lab = (p, i) => (o.tick ? o.tick(p, i) : pointName(p.label || p.date));
  let s = `<svg viewBox="0 0 ${W} ${H}" class="bc-svg" role="img" aria-label="${esc(o.title || 'Bar chart')}"><line class="ch-base" x1="0" x2="${W}" y1="${base + 0.5}" y2="${base + 0.5}"/>`;
  let axText = '';
  for (let v = step; v <= topTick + 1e-9; v += step) { const y = r1(Y(v)); s += `<line class="ch-gl" x1="0" x2="${W}" y1="${y}" y2="${y}"/>`; axText += `<text class="ch-ax ch-ax-in" x="2" y="${y - 4}">${esc(fmt(v, o.format, true))}</text>`; }
  /* the one gradient bar (kit/bar.js); a value under 0 is a loss drawn below the baseline in the same orange; the
     compare period is ONE dashed step line over the bars, each step across its bar's slot */
  S.forEach((p, i) => {
    const v = p.value;
    const x = pL + i * (bw + gap);
    if (v != null && v < 0) { s += barRect(x, base, bw, Math.max(1, Math.abs(v) * unit), { kind: 'loss', cls: 'bc-b' + (i === lit ? ' lit' : ''), attrs: `data-i="${i}"` }); return; }
    s += columnMarkup({ x, w: bw, y: v == null ? null : Y(Math.max(0, v)), base, cls: 'bc-b' + (i === lit ? ' lit' : ''), attrs: `data-i="${i}"` });
  });
  if (C) s += stepMarkup(S.map((p, i) => (C[i] == null ? null : { x0: pL + i * (bw + gap) - gap / 2, x1: pL + i * (bw + gap) + bw + gap / 2, y: Y(Math.max(0, C[i])) })), { cls: 'bc-cmp' });
  /* mark names at the RIGHT end of their lines (the y ticks sit at the left, so a name there ran into "2.00x"), right
     aligned, stepped above or below to stay off the last bar and its top, spread when close (markSpots); when the
     last bar stands in every spot at the right end, the name moves left of it. Tick labels go on after the bars. */
  { const li = S.length - 1, lb = li >= 0 && S[li] && S[li].value != null ? [pL + li * (bw + gap) - 2, Y(Math.max(0, S[li].value)) - 4, W, base] : null;
    markSpots(marks.map(m => Object.assign(m, { y: Y(m.value) })), { right: W - 2, top: 0, bottom: base - 1, avoid: lb ? [lb] : [], alt: lb ? [lb[0] - 4] : [] })
      .forEach(m => { const y = r1(m.y); s += `<g class="hc-mk ${m.kind}"><line x1="0" x2="${W}" y1="${y}" y2="${y}"/><text class="ch-ax-in" x="${r1(m.tx)}" y="${r1(m.ty)}" text-anchor="end">${esc(m.label)}</text></g>`; }); }
  s += axText;
  const tk = o.ticks || (S.length <= 8 ? [...S.keys()] : [0, Math.floor(S.length / 2), S.length - 1]);
  tk.forEach(i => { if (S[i]) s += `<text class="ch-ax${i === lit ? ' hc-now' : ''}" x="${r1(pL + i * (bw + gap) + (S.length > 1 && i === S.length - 1 ? bw : S.length > 1 && i === 0 ? 0 : bw / 2))}" y="${H - 4}" text-anchor="${S.length > 1 && i === 0 ? 'start' : S.length > 1 && i === S.length - 1 ? 'end' : 'middle'}">${esc(lab(S[i], i))}</text>`; });
  s += '</svg>';
  const svg = svgNode(s);
  const wrap = h('div', { class: 'chwrap', tabindex: '0', 'aria-label': (o.title || 'Bar chart') + '. Use the arrow keys to read each bar.' }, svg);
  wireTip(wrap, svg, { n: S.length, xAt: i => (pL + i * (bw + gap) + bw / 2) / W,
    yAt: i => (S[i] && S[i].value != null ? Y(Math.max(0, S[i].value)) / H : null), plot: [padT / H, base / H],
    rows: i => {
      const p = S[i], first = o.tipLabel ? o.tipLabel(p, i) : pointName(p.label || p.date);
      const co = CO && CO[i];
      const cl = (co && co.label ? ' (' + co.label + ')' : '') + (co && co.partial ? ' (partial)' : '');
      return { title: withWeekday(first, p.date || p.key || p.label), rows: [
        { name: o.seriesLabel || (C ? 'This period' : o.title || 'Value'), value: p.value == null ? 'Not yet' : fmt(p.value, o.format), sw: p.value != null && p.value < 0 ? 'part' : 'bar', delta: C && C[i] != null && p.value != null ? deltaPct(p.value, C[i]) : null },
        C && C[i] != null ? { name: (o.compareLabel || 'Compare') + cl, value: fmt(C[i], o.format), sw: 'dash' } : null] };
    },
    html: i => {
    const p = S[i], first = o.tipLabel ? o.tipLabel(p, i) : pointName(p.label || p.date);
    const co = CO && CO[i];
    const cl = (co && co.label ? ', ' + co.label : '') + (co && co.partial ? ' (partial)' : '');
    const cmp = C && C[i] != null ? `<div class="t3"><span>${esc((o.compareLabel || 'Compare') + cl)}</span><b>${esc(fmt(C[i], o.format))}</b></div>` : '';
    return `<div class="t1">${esc(first)}</div><div class="t2">${p.value == null ? 'Not yet' : esc(fmt(p.value, o.format))}</div>${cmp}`;
  }, onMove: i => { svg.querySelectorAll('.bc-b.on').forEach(b => b.classList.remove('on')); svg.classList.toggle('focus', i >= 0); if (i >= 0) svg.querySelector(`.bc-b[data-i="${i}"]`)?.classList.add('on'); } });
  /* compareLoading holds the legend slot while the earlier period is still being read */
  if (o.legend === false || (!C && !o.compareLoading)) return wrap;
  return h('div', { class: 'labox' }, h('div', { class: 'ch-legend' }, legendItem('sq bar', o.seriesLabel || 'This period'),
    C ? legendItem('step', 'Dashed: ' + (o.compareLabel || 'Compare')) : h('span', { class: 'lg-i lg-wait' }, (o.compareLabel || 'Compare') + ', reading')), wrap);
}

/** sparkFit(draw, w0): in the new look a tile's spark is drawn at its real width (a tile stretched to fill its row,
    kit/layout.js evenSpans, carries its line edge to edge, never a 280-wide drawing centered in the space). draw(width)
    returns the spark; the old look gets draw(w0) as before. */
export function sparkFit(draw, w0 = 280) {
  const first = draw(w0);
  if (!isV7() || typeof ResizeObserver !== 'function') return first;
  const box = h('div', { class: 'ht-spk' }, first);
  let w = w0;
  const ro = new ResizeObserver(() => { if (!box.isConnected) return; const nw = Math.round(box.clientWidth); if (nw > 0 && Math.abs(nw - w) > 2) { w = nw; box.replaceChildren(draw(nw)); } });
  ro.observe(box);
  return box;
}

/** spark(values, { ghost, goal, goalLabel, width, height, label, labels, format, ghostLabel }): a tiny line with an end
    dot. With labels (one per value: dates or names) it is a chart: hover and arrow keys read each point exactly
    (returns a .chwrap); without labels it is decoration (returns the svg, aria-hidden unless label). */
export function spark(values, o = {}) {
  const raw = values || [];
  const v = raw.filter(x => x != null);
  const W = o.width || 200, H = o.height || 44;
  const all = [...v, ...(o.ghost || []).filter(x => x != null), ...(o.goal != null ? [o.goal] : []), ...(o.breakEven != null ? [o.breakEven] : [])];
  const lo = Math.min(...all), hi = Math.max(...all), n = Math.max(raw.length, (o.ghost || []).length);
  const X = i => (n < 2 ? 0 : (i / (n - 1)) * W), Y = x => H - 4 - ((x - lo) / (hi - lo || 1)) * (H - 10);
  const live = Array.isArray(o.labels);
  let s = `<svg viewBox="0 0 ${W} ${H}" class="spk" ${o.label ? `role="img" aria-label="${esc(o.label)}"` : 'aria-hidden="true"'}>`;
  if (o.goal != null) {
    const gy = Y(o.goal);
    /* the name sits above the line at the left; in the new look it steps to the side (above or below, left or right
       end) the trend line stays out of, so it never reads through the line */
    let gx = 0, ga = 'start', ty = gy - 4;
    if (o.goalLabel && isV7()) {
      const ys = raw.map((x, i) => (x == null ? null : [X(i), Y(x)])).filter(Boolean);
      const reach = String(o.goalLabel).length * 5.4 + 6;
      const near = l => ys.filter(p => (l ? p[0] <= reach : p[0] >= W - reach)).map(p => p[1]);
      const ends = l => { const a = near(l); const k = l ? ys.slice(0, 2) : ys.slice(-2); return a.concat(k.map(p => p[1])); };
      const clear = (l, up) => { const v = ends(l); const lo = Math.min(...v), hi = Math.max(...v); return up ? hi < gy - 12 || lo > gy - 1 : hi < gy + 1 || lo > gy + 12; };
      const pick = [[true, true], [true, false], [false, true], [false, false]].find(([l, up]) => clear(l, up));
      if (pick) { gx = pick[0] ? 0 : W; ga = pick[0] ? 'start' : 'end'; ty = pick[1] ? gy - 4 : gy + 10; }
    }
    s += `<line class="spk-goal" x1="0" x2="${W}" y1="${r1(gy)}" y2="${r1(gy)}"/>${o.goalLabel ? `<text class="spk-gt" x="${gx}" y="${r1(ty)}" text-anchor="${ga}">${esc(o.goalLabel)}</text>` : ''}`;
  }
  if (o.breakEven != null) s += `<line class="spk-goal spk-be" x1="0" x2="${W}" y1="${r1(Y(o.breakEven))}" y2="${r1(Y(o.breakEven))}"/>`;
  if (o.ghost) s += `<path class="la-ghost" d="${smooth(o.ghost.map((x, i) => (x == null ? null : [X(i), Y(x)])).filter(Boolean), 0.16)}"/>`;
  const pts = raw.map((x, i) => (x == null ? null : [X(i), Y(x)])).filter(Boolean);
  if (pts.length) { const e = pts[pts.length - 1]; s += `<path class="la-line" d="${smooth(pts, 0.16)}"/><circle class="la-end" cx="${r1(e[0])}" cy="${r1(e[1])}" r="3.2"/>`; }
  if (live) s += `<circle class="la-dot" r="3.4" cx="-10" cy="-10"/>`;
  const svg = svgNode(s + '</svg>');
  if (!live) return svg;
  const wrap = h('div', { class: 'chwrap spkw', tabindex: '0', 'aria-label': (o.label || 'Trend') + '. Use the arrow keys to read each point.' }, svg);
  const dot = svg.querySelector('.la-dot');
  wireTip(wrap, svg, { n, xAt: i => X(i) / W, yAt: i => (raw[i] == null ? null : Y(raw[i]) / H),
    rows: i => ({ title: withWeekday(pointName(o.labels[i]), o.labels[i]), rows: [
      { name: o.seriesLabel || String(o.label || 'Value').split(',')[0], value: raw[i] == null ? 'No data' : fmt(raw[i], o.format || 'count'), sw: 'line', delta: o.ghost && o.ghost[i] != null && raw[i] != null ? deltaPct(raw[i], o.ghost[i]) : null },
      o.ghost && o.ghost[i] != null ? { name: o.ghostLabel || 'Compare', value: fmt(o.ghost[i], o.format || 'count'), sw: 'dash' } : null] }),
    html: i => `<div class="t1">${esc(pointName(o.labels[i]))}</div><div class="t2">${raw[i] == null ? 'No data' : esc(fmt(raw[i], o.format || 'count'))}</div>${o.ghost && o.ghost[i] != null ? `<div class="t3"><span>${esc(o.ghostLabel || 'Compare')}</span><b>${esc(fmt(o.ghost[i], o.format || 'count'))}</b></div>` : ''}`,
    onMove: i => { if (isV7()) return; if (i < 0 || raw[i] == null) { dot.style.opacity = 0; return; } dot.setAttribute('cx', X(i)); dot.setAttribute('cy', Y(raw[i])); dot.style.opacity = 1; } });
  return wrap;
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
  s += `<rect class="bul-track" x="0" y="${y - 4}" width="${r1(track)}" height="8" rx="3"/>`;
  if (o.value != null) {
    const end = X(o.value);
    s += barRect(0, y - 4, end, 8, { kind: status === 'under' ? 'miss' : 'data', cls: 'bul-fill' });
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
  const node = svgNode(s + '</svg>');
  /* hover and keyboard focus read the exact numbers (the kit tooltip) */
  node.setAttribute('tabindex', '0');
  tooltip(node, () => [h('b', null, (o.label || 'Value') + ' ' + fmt(o.value, f)), o.goal != null ? h('span', null, 'Goal ' + fmt(o.goal, f)) : null, o.breakEven != null ? h('span', null, 'Break-even ' + fmt(o.breakEven, f)) : null,
    status === 'under' ? h('span', null, 'Under goal') : status === 'met' ? h('span', null, 'At or over goal') : null].filter(Boolean), { chart: true });
  return node;
}
/** miniBullet({ value, goal, better, width }): the table cell bullet, 52 x 10, the goal as a tick. Decorative (the
    cell prints the number and the word); under goal mutes the fill, past the scale it ends in a small arrow. */
export function miniBullet(o = {}) {
  const W = o.width || 52, v = +o.value || 0, g = +o.goal || 0;
  if (!(g > 0) || o.value == null) return null;
  const status = goalStatus(o.value, o.goal, o.better || 'up');
  const max = Math.min(Math.max(v, g) * 1.15, g * 2), over = v > max, track = over ? W - 6 : W;
  const x = n => Math.max(1, Math.min(track - 1, (n / max) * track)).toFixed(1);
  return svgNode(`<svg class="mbul ${status || ''}" viewBox="0 0 ${W} 10" width="${W}" height="10" aria-hidden="true"><rect class="t" x="0" y="3" width="${track}" height="4" rx="2"/>${barRect(0, 3, +x(v), 4, { kind: status === 'under' ? 'miss' : 'data', cls: 'f' })}${over ? `<path class="o" d="M${track} 1 L${W} 5 L${track} 9 Z"/>` : ''}<line class="g" x1="${x(g)}" x2="${x(g)}" y1="0" y2="10"/></svg>`);
}

/** splitBar({ rows: [{ id, label, value }], format, label, legend }): a 100% bar split by source, on the one stack
    bar (kit/bar.js stackBar): the first part data orange, the next light orange, alternating; each part named in
    the legend by its logo and name with its value and share (never told apart by color). Hover and Left / Right
    read each part. */
export function splitBar(o = {}) {
  const rows = (o.rows || []).filter(r => r && r.value > 0);
  return stackBar({ parts: rows.map(r => ({ id: r.id, label: r.label, value: r.value, kind: r.kind })), format: o.format || 'money', label: o.label || 'Split', legend: o.legend, height: o.height });
}
/** sourceLegend(rows, { format, total }): the logo, the name and (with format) the value and share for each source. */
export function sourceLegend(rows, { format, total } = {}) {
  return h('div', { class: 'ch-legend src-legend' }, rows.map((r, i) => h('span', { class: 'lg-i' }, barSwatch(r.kind || (i % 2 === 0 ? 'data' : 'part')), r.id ? srcIcon(r.id, { size: 14 }) : null, h('span', null, r.label),
    format && r.value != null ? h('b', { class: 'num' }, fmt(r.value, format) + (total ? ' · ' + Math.round((r.value / total) * 100) + '%' : '')) : null)));
}

/* shared with kit/gallery.js: the one tooltip wiring and the legend chip */
export { wireTip as chartTip, legendItem };

/** The phone test the grain charts use: 480px and under draws bars at every grain. */
export const phoneWidth = () => typeof matchMedia === 'function' && matchMedia('(max-width: 480px)').matches;

/** grainChart({ grain, hours, lastWeek, mer, series, compare, format, phone, width, height, ...hourlyChart options })
    The one chart a date range asks for (Cole fixes 4 and 5): grain 'hour' is hourlyChart, on a desktop and a phone
    alike (gradient bars by hour, the running MER line, the compare day a dashed step line; style: 'bars' for plain bars by
    hour, which a phone draws as plain bars); any other grain is bars by day, week or month (series = bucketize(...) rows or
    [{ key|date, value }]), compare = the same-length earlier period at the same grain. store: true draws the ONE
    Store sales chart (kit/storesales.js storeSalesBars: mer, goal, showMer, onToggle pass through) for those grains.
    -> { el, kind: 'hour' | 'bars', style: 'bars' | 'dots', grain } */
export function grainChart(o = {}) {
  const grain = o.grain || 'day';
  const phone = o.phone != null ? !!o.phone : phoneWidth();
  if (grain === 'hour' && (!phone || o.style !== 'bars')) {
    /* a phone draws the same gradient bars at its own width */
    const c = hourlyChart(phone ? { ...o, width: o.width || 420, plotH: o.plotH || 180 } : o);
    return { ...c, kind: 'hour', grain };
  }
  if (grain === 'hour') {
    const hrs = (o.hours || []).slice(0, 24);
    const series = hrs.map((v, i) => ({ key: i, label: String(i), value: v }));
    const el = barsChart({ series, compare: o.lastWeek || null, compareLabel: o.lastLabel || 'Compare', seriesLabel: o.dayLabel || 'Today', compareLoading: o.compareLoading,
      format: o.format || 'money', width: o.width || 360, height: o.height || 160, title: o.title || 'Sales by hour', padL: o.padL, padR: o.padR,
      lit: o.now != null ? o.now : -1, ticks: [0, 6, 12, 18, 23], tick: p => bucketTick(+p.key, 'hour'), tipLabel: p => bucketLabel(+p.key, 'hour') + (o.now === +p.key ? ' so far' : '') });
    return { el, kind: 'bars', style: 'bars', unit: null, grain };
  }
  const series = (o.series || []).map(p => ({ ...p, key: p.key || p.date || p.label, value: p.value }));
  /* store: true -> the ONE Store sales chart (kit/storesales.js): bars by day, week or month, a partial bucket in the
     light orange with "(N of 7 days)" on hover, the compare a dashed step line, the optional Store MER line on a right axis */
  if (o.store) {
    const C = o.compare || null;
    const sS = series.map((p, i) => {
      const c = C ? C[i] : null, cObj = c != null && typeof c === 'object';
      const of = p.of || (grain === 'week' ? 7 : grain === 'month' && /^\d{4}-\d{2}/.test(String(p.key)) ? new Date(Date.UTC(+String(p.key).slice(0, 4), +String(p.key).slice(5, 7), 0)).getUTCDate() : null);
      return { ...p, of, tick: p.tick || bucketTick(p.key, grain), tip: p.tip || bucketLabel(p.key, grain),
        cmpTip: p.cmpTip || (cObj ? (c.key != null || c.date ? bucketLabel(c.key != null ? c.key : c.date, grain) : c.label || null) : null) };
    });
    const cmpVals = C ? C.map(c => (c != null && typeof c === 'object' ? c.value : c)) : null;
    const c = storeSalesBars({ ...o, series: sS, compare: cmpVals, format: o.format || 'money', width: o.width || 560, height: o.height || 200, lit: o.lit != null ? o.lit : -1 });
    return { ...c, kind: 'bars', style: 'bars', unit: null, grain };
  }
  /* each compare bucket carries its own dates: a { key, value, days, full } row reads 'Nov 3' or the week's name */
  const cmp = o.compare ? o.compare.map(c => (c != null && typeof c === 'object' ? { value: c.value, label: c.key != null || c.date ? bucketLabel(c.key != null ? c.key : c.date, grain) : c.label, partial: c.full === false } : c)) : null;
  const el = barsChart({ series, compare: cmp, compareLoading: o.compareLoading, seriesLabel: o.seriesLabel, compareLabel: o.compareLabel || 'Compare', format: o.format || 'money', width: o.width || 560, height: o.height || 180, title: o.title,
    goal: o.goal, goalLabel: o.goalLabel, marks: o.marks, lit: o.lit, tick: p => bucketTick(p.key, grain), tipLabel: p => bucketLabel(p.key, grain) + (p.full === false ? ` (${p.days} days)` : '') });
  return { el, kind: 'bars', style: 'bars', unit: null, grain };
}
