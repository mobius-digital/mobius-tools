/* Ads page: the daily chart (Page book: Ads > Meta block 3). Local to the page until the kit takes it (open item).
   Two stacked panels on one day axis and one crosshair:
     top     spend as bars, credited sales as the line, "sales needed for goal" as a dashed step (sales campaign
             spend x goal; lead ads are left out), the gap between sales and needed lightly filled (ahead in ember,
             short as a light cool hatch)
     bottom  ROAS by day against the flat goal line
   One tab stop; Left and Right read each day. Numbers come from the metrics layer series; nothing is worked out
   here but the needed line (spend x goal), which is the goal itself drawn in dollars. */

import { h, svgNode } from '../../kit.js';
import { fmtValue } from '../../fmt.js';
import { numText } from '../../kit/number.js';
import { niceStep, pointName } from '../../kit/ember.js';
import { bucketLabel, bucketTick } from '../../kit/grain.js';

const r1 = n => Math.round(n * 10) / 10;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (v, compact) => (v == null ? 'No data' : compact ? fmtValue(v, 'money', { compact }) : numText(v, 'money'));

/** dailyChart({ days: [{ date, spend, salesSpend, sales, roas, compareSales, days, full }], grain, goal, partial, highlight, title, salesLabel, compareLabel, ratioLabel, width, needNote })
    grain: 'day' (default), 'week' or 'month' (days are then grainDays() buckets: date = the bucket's first day).
    goal: the platform ROAS goal (null = no needed line and no goal line; never invented). partial: the last day is today.
    salesSpend: the needed line's base (sales campaigns only); a day without it has no needed step. highlight: a day index
    marked as the picked day. width: the real pixel width, so axis text stays at its px size (see fitChart). */
let UID = 0;
export function dailyChart(o = {}) {
  const D = o.days || [];
  const n = D.length;
  const grain = o.grain === 'week' || o.grain === 'month' ? o.grain : 'day';
  const tickOf = d => (grain === 'day' ? pointName(d.date) : bucketTick(d.date, grain));
  const nameOf = d => (grain === 'day' ? pointName(d.date) : bucketLabel(d.date, grain) + (d.full === false ? ` (${d.days} ${d.days === 1 ? 'day' : 'days'})` : ''));
  const W = o.width || 1000, small = W < 600, padL = small ? 40 : 52, padR = small ? 8 : 16, top = 12, H1 = small ? 150 : 168, gap = 30, H2 = small ? 48 : 54, axis = 20;
  const H = top + H1 + gap + H2 + axis;
  if (!n) return h('p', { class: 'muted' }, 'No days in this window.');
  const goal = o.goal != null && isFinite(o.goal) ? +o.goal : null;
  const base = d => (d.salesSpend !== undefined ? d.salesSpend : d.spend);
  const need = D.map(d => (goal != null && base(d) != null ? base(d) * goal : null));
  const uid = 'adc' + (++UID);
  const hl = o.highlight != null && o.highlight >= 0 && o.highlight < n ? o.highlight : null;
  const vals = D.flatMap((d, i) => [d.spend, d.sales, d.compareSales, need[i]]).filter(v => v != null && isFinite(v));
  const hi = Math.max(1e-9, ...vals) * 1.08;
  const slot = (W - padL - padR) / n, bw = Math.max(3, Math.min(28, slot * 0.46));
  const X = i => padL + slot * i + slot / 2;
  const Y = v => top + (1 - v / hi) * H1;
  const rv = D.map(d => d.roas).filter(v => v != null && isFinite(v)).concat(goal != null ? [goal] : []);
  const rhi = Math.max(1e-9, ...rv) * 1.15;
  const y2 = top + H1 + gap;
  const R = v => y2 + (1 - v / rhi) * H2;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Spend and credited sales by day')}">`;
  const step = niceStep(hi / 3);
  for (let v = step; v < hi; v += step) { const y = r1(Y(v)); s += `<line class="ch-gl" x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/><text class="ch-ax" x="${padL - 6}" y="${y + 3.5}" text-anchor="end">${esc(money(v, true))}</text>`; }
  s += `<line class="ch-base" x1="${padL}" x2="${W - padR}" y1="${top + H1 + 0.5}" y2="${top + H1 + 0.5}"/>`;
  /* spend bars; today's bar is hatched and labeled so far */
  s += `<defs><pattern id="${uid}-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" class="adc-hbg"/><line x1="0" y1="0" x2="0" y2="5" class="adc-hl"/></pattern>`
    + `<pattern id="${uid}-short" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><line x1="0" y1="0" x2="0" y2="6" class="adc-shl"/></pattern></defs>`;
  if (hl != null) s += `<rect class="adc-pick" x="${r1(X(hl) - slot / 2)}" y="${top}" width="${r1(slot)}" height="${r1(H1 + gap + H2)}" rx="4"/>`;
  D.forEach((d, i) => {
    if (d.spend == null) return;
    const y = Y(d.spend), part = o.partial && i === n - 1;
    s += `<rect class="adc-bar${part ? ' part' : ''}" data-i="${i}" x="${r1(X(i) - bw / 2)}" y="${r1(y)}" width="${r1(bw)}" height="${r1(top + H1 - y)}" rx="2" ${part ? `fill="url(#${uid}-hatch)"` : ''}/>`;
  });
  /* gap fill between the sales line and the needed step, per day: ahead in ember, short in slate */
  if (goal != null) {
    const sy = i => (D[i] && D[i].sales != null ? Y(D[i].sales) : null);
    D.forEach((d, i) => {
      if (d.sales == null || need[i] == null) return;
      const xl = X(i) - slot / 2, xr = X(i) + slot / 2, yc = sy(i), ny = Y(need[i]);
      const yl = i > 0 && sy(i - 1) != null ? (sy(i - 1) + yc) / 2 : yc, yr = i < n - 1 && sy(i + 1) != null ? (sy(i + 1) + yc) / 2 : yc;
      s += `<path class="adc-gap ${d.sales >= need[i] ? 'ahead' : 'short'}"${d.sales >= need[i] ? '' : ` fill="url(#${uid}-short)"`} d="M${r1(xl)},${r1(ny)} L${r1(xr)},${r1(ny)} L${r1(xr)},${r1(yr)} L${r1(X(i))},${r1(yc)} L${r1(xl)},${r1(yl)} Z"/>`;
    });
  }
  /* needed for goal: a dashed step */
  if (goal != null) {
    let d = '';
    need.forEach((v, i) => { if (v == null) return; const x0 = X(i) - slot / 2, x1 = X(i) + slot / 2, y = r1(Y(v)); d += (d ? ` L${r1(x0)},${y}` : `M${r1(x0)},${y}`) + ` L${r1(x1)},${y}`; });
    if (d) s += `<path class="adc-need" d="${d}"/>`;
  }
  /* compare sales (dimmed) and sales */
  const line = key => { const pts = D.map((d, i) => (d[key] == null ? null : [X(i), Y(d[key])])).filter(Boolean); return pts.map((p, i) => (i ? 'L' : 'M') + r1(p[0]) + ',' + r1(p[1])).join(' '); };
  if (D.some(d => d.compareSales != null)) s += `<path class="la-ghost" d="${line('compareSales')}"/>`;
  const sl = line('sales');
  if (sl) s += `<path class="la-line" d="${sl}"/>`;
  D.forEach((d, i) => { if (d.sales != null) s += `<circle class="adc-dot${o.partial && i === n - 1 ? ' open' : ''}" cx="${r1(X(i))}" cy="${r1(Y(d.sales))}" r="2.6"/>`; });
  if (o.partial && D[n - 1] && D[n - 1].spend != null) s += `<text class="ch-ax adc-sofar" x="${r1(X(n - 1))}" y="${r1(Y(Math.max(D[n - 1].spend, D[n - 1].sales || 0)) - 8)}" text-anchor="middle">so far</text>`;
  /* bottom strip: ROAS by day vs goal */
  s += `<text class="ch-ax adc-strip-t" x="${padL - 6}" y="${y2 - 8}" text-anchor="end">${esc(o.ratioLabel || 'ROAS')}</text>`;
  s += `<line class="ch-base" x1="${padL}" x2="${W - padR}" y1="${y2 + H2 + 0.5}" y2="${y2 + H2 + 0.5}"/>`;
  /* the goal line's label sits at the right end above the line, on a knockout so the ROAS line never runs through it */
  if (goal != null) { const y = r1(R(goal)), gl = goalWords(o.goalLabel, goal), tw = Math.round(gl.length * 6.2) + 8;
    s += `<g class="hc-mk go"><line x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/><rect class="adc-knock" x="${r1(W - padR - tw)}" y="${r1(y - 16)}" width="${tw}" height="13" rx="3"/><text x="${W - padR - 4}" y="${y - 5}" text-anchor="end">${esc(gl)}</text></g>`; }
  const rp = D.map((d, i) => (d.roas == null ? null : [X(i), R(d.roas)]));
  let rd = ''; rp.forEach(p => { if (!p) return; rd += (rd ? ' L' : 'M') + r1(p[0]) + ',' + r1(p[1]); });
  if (rd) s += `<path class="adc-roas" d="${rd}"/>`;
  rp.forEach((p, i) => { if (p) s += `<circle class="adc-rdot" cx="${r1(p[0])}" cy="${r1(p[1])}" r="2.4"/>`; });
  s += `<text class="ch-ax" x="${padL - 6}" y="${r1(y2 + H2) + 3}" text-anchor="end">0x</text>`;
  /* one tick at the strip's top so the ROAS line can be read against a number */
  const rtop = rhi / 1.15;
  if (rv.length && rtop > 0) s += `<text class="ch-ax" x="${padL - 6}" y="${r1(R(rtop)) + 3}" text-anchor="end">${esc(numText(rtop, 'ratio'))}</text><line class="ch-gl" x1="${padL}" x2="${W - padR}" y1="${r1(R(rtop))}" y2="${r1(R(rtop))}"/>`;
  /* day ticks */
  const every = small ? Math.max(1, Math.ceil(n / 4)) : n <= 10 ? 1 : n <= 20 ? 2 : Math.ceil(n / 10);
  D.forEach((d, i) => { if (i % every && i !== n - 1 && i !== hl) return; s += `<text class="ch-ax${(o.partial && i === n - 1) || i === hl ? ' hc-now' : ''}" x="${r1(X(i))}" y="${H - 4}" text-anchor="middle">${esc(o.partial && i === n - 1 ? (grain === 'day' ? 'Today' : tickOf(d)) : tickOf(d))}</text>`; });
  s += `<line class="adc-cur" x1="0" x2="0" y1="${top}" y2="${y2 + H2}"/></svg>`;
  const svg = svgNode(s);
  const wrap = h('div', { class: 'chwrap adc', tabindex: '0', 'aria-label': (o.title || 'Spend and credited sales by day') + '. Use the arrow keys to read each day.' }, svg);
  const tip = h('div', { class: 'chtip', role: 'status', 'aria-live': 'polite' });
  wrap.append(tip);
  const cur = svg.querySelector('.adc-cur');
  let at = -1;
  const show = i => {
    at = Math.max(0, Math.min(n - 1, i));
    const d = D[at];
    const rows = [['Spend', money(d.spend)], [o.salesLabel || 'Credited sales', money(d.sales)], [o.ratioLabel || 'ROAS', d.roas == null ? 'No data' : numText(d.roas, 'ratio')]];
    if (need[at] != null) rows.push(['Needed for goal', money(need[at])]);
    if (d.salesSpend != null && d.spend != null && Math.abs(d.salesSpend - d.spend) > 0.5) rows.push(['Spend, sales campaigns', money(d.salesSpend)]);
    if (d.compareSales != null) rows.push([o.compareLabel || 'Compare', money(d.compareSales)]);
    tip.innerHTML = `<div class="t1">${esc(nameOf(d))}${o.partial && at === n - 1 ? ', so far' : ''}</div><div class="t3">${rows.map(([k, v]) => `<span>${esc(k)}</span><b>${esc(v)}</b>`).join('')}</div>`;
    const rw = svg.getBoundingClientRect().width || wrap.clientWidth, x = (X(at) / W) * rw;
    const right = x + 196 < wrap.clientWidth;
    tip.style.left = (right ? x + 14 : x - 14) + 'px';
    tip.classList.toggle('left', !right); tip.classList.add('on');
    cur.setAttribute('x1', X(at)); cur.setAttribute('x2', X(at)); cur.style.opacity = 1;
  };
  const hide = () => { tip.classList.remove('on'); cur.style.opacity = 0; };
  svg.addEventListener('pointermove', e => { const r = svg.getBoundingClientRect(); const f = ((e.clientX - r.left) / r.width) * W; show(Math.floor((f - padL) / slot)); });
  tapToRead(wrap);
  svg.addEventListener('pointerleave', () => { if (document.activeElement !== wrap) hide(); });
  wrap.addEventListener('focus', () => { try { if (wrap.matches(':focus-visible')) show(at < 0 ? n - 1 : at); } catch {} });
  wrap.addEventListener('blur', hide);
  wrap.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); show((at < 0 ? n - 1 : at) + (e.key === 'ArrowRight' ? 1 : -1)); }
    else if (e.key === 'Home') { e.preventDefault(); show(0); } else if (e.key === 'End') { e.preventDefault(); show(n - 1); } else if (e.key === 'Escape') hide();
  });
  const lg = (cls, t) => h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw ' + cls, 'aria-hidden': 'true' }), h('span', null, t));
  const needOn = need.some(v => v != null);
  const legend = h('div', { class: 'ch-legend' }, lg('sq adc-sw-bar', 'Spend'), lg('line', o.salesLabel || 'Credited sales'),
    goal != null && needOn ? lg('goal', 'Sales needed for goal ' + numText(goal, 'ratio')) : null, D.some(d => d.compareSales != null) ? lg('step', o.compareLabel || 'Compare') : null,
    goal != null && needOn ? lg('sq adc-sw-ahead', 'Ahead of goal') : null, goal != null && needOn ? lg('sq adc-sw-short', 'Short of goal') : null,
    o.needNote ? h('span', { class: 'lg-i adc-note' }, o.needNote) : null);
  return h('div', { class: 'adcbox' }, legend, wrap);
}

/** The goal words with the goal in the one number rule: "Meta goal 2x" reads "Meta goal 2.00x". */
export function goalWords(label, goal) {
  if (!label) return 'Goal ' + numText(goal, 'ratio');
  return String(label).replace(/(\d+(?:\.\d+)?)x(?![a-z])/gi, (_, n) => numText(+n, 'ratio'));
}

/** tapToRead(root): a tap on a phone reads a chart the way hover does on a desk. Any chart under root whose read
    follows pointermove (this page's daily chart, the kit's grainChart) gets: a touch tap focuses the chart's box (so
    the lift of the finger does not hide the tooltip) and sends the tap's point as a pointermove; the tooltip stays
    until a tap outside blurs the box. touch-action: pan-y keeps a sideways swipe on the chart and lets the page
    scroll up and down. */
export function tapToRead(root) {
  if (!root || root.__tap) return root;
  root.__tap = true;
  root.addEventListener('pointerup', e => {
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    const svg = e.target && e.target.closest ? e.target.closest('svg') : null;
    if (!svg || !root.contains(svg)) return;
    const box = svg.closest('[tabindex]') || root;
    try { box.focus({ preventScroll: true }); } catch {}
    const at = { clientX: e.clientX, clientY: e.clientY, bubbles: true, pointerType: 'touch' };
    const send = () => { try { svg.dispatchEvent(new PointerEvent('pointermove', at)); } catch { svg.dispatchEvent(new MouseEvent('pointermove', at)); } };
    send(); setTimeout(send, 0);
  });
  return root;
}

/** fitChart(make, guess): a box that draws make(width) at its real pixel width and draws it again when the box
    changes width (rotation, window resize, the side panel), debounced. guess: the first width before layout. */
export function fitChart(make, guess = 1000) {
  const box = h('div', { class: 'adc-fit' });
  let w = 0, t = 0;
  const draw = width => { w = width; box.replaceChildren(make(Math.max(300, Math.round(width)))); };
  draw(guess);
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(es => {
      const cw = es[0] && es[0].contentRect ? es[0].contentRect.width : 0;
      if (!cw || Math.abs(cw - w) < 8) return;
      clearTimeout(t); t = setTimeout(() => { if (!box.isConnected) { ro.disconnect(); return; } draw(cw); }, w === guess ? 0 : 120);
    });
    ro.observe(box);
  }
  return box;
}
