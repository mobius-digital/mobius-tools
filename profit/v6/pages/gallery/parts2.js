/* #/gallery chart forms, batch 1b second round (the review of 2026-11-29). Same rules as parts.js: inline SVG or a
   real table, every number printed or in the tooltip, one tab stop per chart with a hover AND keyboard tooltip,
   marks only for facts (goal, break-even, cost, median, Now). Candidates for kit/ once Cole picks. */

import { monotonePath } from '../../kit/curve.js';
import { h, tooltip } from '../../kit.js';
import { numText } from '../../kit/number.js';
import { fmtValue } from '../../fmt.js';
import { niceStep, sourceColor, pointName } from '../../kit/ember.js';
import { chart, t3, pctText, dayText, hourName } from './parts.js';

const r1 = n => Math.round(n * 10) / 10;
const ok = v => v != null && isFinite(+v);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nt = (v, f) => numText(v, f || 'count');
const ax = (v, f) => fmtValue(v, f || 'count', { compact: true });
const PW = w => (typeof matchMedia === 'function' && matchMedia('(max-width: 600px)').matches ? 380 : w);
let PID = 0;
const hatchDef = id => `<defs><pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" class="gx-hb"/><rect width="2.6" height="6" class="gx-hl"/></pattern></defs>`;

/* a nice axis that always has a tick at or above the top of the data */
function axisOf(lo, hi, n = 3) {
  const step = niceStep(Math.max(1e-9, hi - lo) / n) || 1;
  const a = Math.floor(lo / step + 1e-9) * step, z = Math.ceil(hi / step - 1e-9) * step;
  const top = z <= a ? a + step : z;
  const ticks = []; for (let v = a; v <= top + step / 2; v += step) ticks.push(+v.toFixed(6));
  return { lo: a, hi: top, ticks };
}

/* ---------- segmented bars on one scale (claimed vs real, share bars) ---------- */
/** segBars({ bars: [{ label, parts: [{ label, value, cls, src, hatch, key, legend }], tick, tickLabel }], max, format,
    title, drop: { from, over, label }, legend })
    One legend entry per color (parts that share a color share an entry: "Meta" and "Meta only"); a part wide enough
    carries its own label inline. hatch: the part is hatched, its swatch too. tick: a hollow mark on the bar's own
    scale (the previous period). drop: a thin line from the end of bar `from` through bar `over`; the part of bar
    `over` past the line is hatched and labeled (the double count). */
export function segBars(o = {}) {
  const B = o.bars || [], f = o.format || 'count', max = o.max || Math.max(1e-9, ...B.map(b => b.parts.reduce((t, p) => t + p.value, 0)));
  const W = o.width || PW(600), padL = o.labelW || 170, rowH = B.some(b => ok(b.tick) && b.tickLabel) ? 46 : 34, padT = o.drop ? 20 : 6, H = padT + B.length * rowH + 6, room = W - padL - 64;
  const flat = [], ends = [], pid = 'gxh' + (++PID), hatch = `url(#${pid})`;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Bars')}">${hatchDef(pid)}`;
  B.forEach((b, i) => {
    const y = padT + i * rowH; let x = padL; const tot = b.parts.reduce((t, p) => t + p.value, 0);
    s += `<text class="gx-lab" x="${padL - 10}" y="${y + 15}" text-anchor="end">${esc(b.label)}</text>`;
    b.parts.forEach(p => {
      const w = (p.value / max) * room, k = flat.length; flat.push({ b, p, tot });
      const fill = p.hatch ? hatch : p.src ? sourceColor(p.src) : null;
      s += `<rect data-i="${k}" class="gx-seg ${p.cls || ''}" x="${r1(x)}" y="${y + 2}" width="${r1(Math.max(0, w - 1))}" height="${rowH - 14}" rx="3"${fill ? ` style="fill:${fill}"` : ''}/>`;
      const txt = (p.inline || p.label) + ' ' + nt(p.value, f);
      if (w > txt.length * 6.4 + 12) s += `<text class="gx-in${p.hatch || p.cls === 's3' ? ' dk' : ''}" x="${r1(x + 6)}" y="${y + 15}">${esc(txt)}</text>`;
      x += w;
    });
    ends.push(x);
    s += `<text class="gx-val b" x="${r1(x + 6)}" y="${y + 15}">${esc(nt(tot, f))}</text>`;
    if (ok(b.tick)) { const tx = r1(padL + (b.tick / max) * room); s += `<g class="gx-tick"><line x1="${tx}" x2="${tx}" y1="${y - 2}" y2="${y + rowH - 10}"/>${b.tickLabel ? `<text x="${tx}" y="${y + rowH - 1}" text-anchor="middle">${esc(b.tickLabel)}</text>` : ''}</g>`; }
  });
  if (o.drop && ends[o.drop.from] != null && ends[o.drop.over] != null) {
    const x = ends[o.drop.from], yo = padT + o.drop.over * rowH, yf = padT + o.drop.from * rowH + rowH - 12;
    if (ends[o.drop.over] > x) s += `<rect class="gx-dbl" x="${r1(x)}" y="${yo + 2}" width="${r1(ends[o.drop.over] - x)}" height="${rowH - 14}" style="fill:${hatch}"/>`;
    s += `<line class="gx-drop" x1="${r1(x)}" x2="${r1(x)}" y1="${yo - 4}" y2="${yf}"/>`;
    if (o.drop.label) s += `<text class="gx-dropt" x="${r1(Math.min(x + 4, W - 170))}" y="${yo - 7}">${esc(o.drop.label)}</text>`;
  }
  const el = chart(s + '</svg>', o.title || 'Bars', flat.length, i => { const { b, p, tot } = flat[i]; return `<div class="t1">${esc(b.label)}</div><div class="t2">${esc(nt(p.value, f))}</div>${t3([[p.label, pctText(p.value / (tot || 1)) + ' of the bar'], ok(b.tick) && [b.tickLabel || 'Mark', nt(b.tick, f)]])}`; });
  const keys = [];
  B.forEach(b => b.parts.forEach(p => { const id = p.key || (p.hatch ? 'hatch' : p.src ? 'src:' + p.src : 'cls:' + (p.cls || '')); const k = keys.find(q => q.id === id); if (!k) keys.push({ id, p, label: p.legend || p.label }); else if (!p.legend && p.label.length < k.label.length) k.label = p.label; }));
  return h('div', { class: 'labox' }, o.legend === false ? null : h('div', { class: 'ch-legend' }, keys.map(k => h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw sq gx-sw ' + (k.p.hatch ? 'hatch' : k.p.cls || ''), style: k.p.src && !k.p.hatch ? { background: sourceColor(k.p.src) } : null }), k.label))), el);
}

/* ---------- came back by day: a step line on a TRUE day axis ---------- */
/** dayStep({ points: [{ days, value, n, k, note }], yMax, median, medianLabel, title })
    x is days (linear: 90 to 180 is three times as wide as 30 to 60). A point under 50 customers is hollow and the
    step into it thin; a point from a different group (note) is drawn dotted. The ladder under the axis prints day,
    share and customers counted; on a phone only 30, 90 and the last day keep their labels. */
export function dayStep(o = {}) {
  const P = (o.points || []).filter(p => ok(p.value)).sort((a, b) => a.days - b.days);
  const W = o.width || PW(640), padL = 44, padR = 22, padT = 18, chH = 150, ladH = 46, H = padT + chH + ladH;
  const maxD = Math.max(30, ...P.map(p => p.days));
  const A = axisOf(0, Math.max(o.yMax || 0, ...P.map(p => p.value)), 3);
  const X = d => padL + (d / maxD) * (W - padL - padR), base = padT + chH, Y = v => padT + (1 - (v - A.lo) / (A.hi - A.lo)) * chH;
  const few = p => ok(p.n) && p.n < 50;
  const phone = W < 500, show = p => !phone || [30, 90].includes(p.days) || p === P[P.length - 1];
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Came back by day')}">`;
  A.ticks.forEach(v => { const y = r1(Y(v)); s += `<line class="ch-gl" x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/><text class="ch-ax" x="${padL - 6}" y="${y + 3.5}" text-anchor="end">${esc(ax(v, 'pct'))}</text>`; });
  s += `<line class="ch-base" x1="${padL}" x2="${W - padR}" y1="${base + 0.5}" y2="${base + 0.5}"/>`;
  let px = X(0), py = Y(0);
  P.forEach(p => { const x = X(p.days), y = Y(p.value); s += `<path class="gx-step${few(p) ? ' thin' : ''}${p.note ? ' other' : ''}" d="M${r1(px)},${r1(py)} H${r1(x)} V${r1(y)}"/>`; px = x; py = y; });
  if (ok(o.median)) { const x = X(o.median); s += `<g class="hc-mk go"><line x1="${r1(x)}" x2="${r1(x)}" y1="${padT - 4}" y2="${base}"/><text x="${r1(Math.min(x + 4, W - padR - 170))}" y="${padT - 6}">${esc(o.medianLabel || 'Median ' + dayText(o.median) + ' days')}</text></g>`; }
  P.forEach((p, i) => {
    const x = X(p.days), y = Y(p.value);
    s += `<g data-i="${i}"><circle class="gx-pt${few(p) ? ' hollow' : ''}" cx="${r1(x)}" cy="${r1(y)}" r="4.5"/><rect class="gx-hit" x="${r1(x - 16)}" y="${padT}" width="32" height="${chH + ladH}"/></g>`;
    if (show(p)) { const anchor = x > W - padR - 20 ? 'end' : 'middle'; s += `<text class="ch-ax" x="${r1(x)}" y="${base + 14}" text-anchor="${anchor}">Day ${p.days}</text><text class="gx-val b" x="${r1(x)}" y="${base + 29}" text-anchor="${anchor}">${esc(numText(p.value, 'pct'))}</text><text class="ch-ax" x="${r1(x)}" y="${base + 42}" text-anchor="${anchor}">${esc(ok(p.n) ? nt(p.n) : '')}</text>`; }
  });
  return chart(s + '</svg>', o.title || 'Came back by day', P.length, i => { const p = P[i]; return `<div class="t1">By day ${p.days}</div><div class="t2">${esc(numText(p.value, 'pct'))}</div>${t3([ok(p.n) && ['Customers counted', nt(p.n)], ok(p.k) && ['Came back', nt(p.k)], few(p) && ['Note', 'Under 50 customers'], p.note && ['Group', p.note]])}`; });
}

/* ---------- LTV lines on a true day axis, one line in focus, a cost line and payback ---------- */
/** ltvLines({ series: [{ label, points: [{ days, value, n }] }], focus, cost, costLabel, title })
    x is days. The line in focus is ember, the rest gray, each labeled at its end. A point counting fewer customers
    than the point before is a different, smaller group (the line can dip) and is drawn hollow. cost: a dashed line;
    the payback drop line falls where the focused line first reaches it. The ladder prints the focused line's value
    and customers at each day. A name in the legend focuses its line. */
export function ltvLines(o = {}) {
  const box = h('div', { class: 'labox gx-ltv' });
  let focus = Math.max(0, o.focus || 0);
  const draw = () => {
    const S = (o.series || []).filter(x => (x.points || []).some(p => ok(p.value)));
    if (!S.length) return box.replaceChildren(h('p', { class: 'muted' }, 'No data'));
    focus = Math.min(focus, S.length - 1);
    const W = o.width || PW(760), phone = W < 500, padL = 50, padR = phone ? 18 : 185, padT = 16, chH = 210, ladH = 46, H = padT + chH + ladH;
    const days = [...new Set(S.flatMap(x => x.points.filter(p => ok(p.value)).map(p => p.days)))].sort((a, b) => a - b), maxD = Math.max(...days);
    const vals = S.flatMap(x => x.points.map(p => p.value)).filter(ok).concat(ok(o.cost) ? [o.cost] : []);
    const A = axisOf(0, Math.max(...vals), 4);
    const X = d => padL + (d / maxD) * (W - padL - padR), base = padT + chH, Y = v => padT + (1 - (v - A.lo) / (A.hi - A.lo)) * chH;
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Lines')}">`;
    A.ticks.forEach(v => { const y = r1(Y(v)); s += `<line class="ch-gl" x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/><text class="ch-ax" x="${padL - 6}" y="${y + 3.5}" text-anchor="end">${esc(ax(v, 'money'))}</text>`; });
    s += `<line class="ch-base" x1="${padL}" x2="${W - padR}" y1="${base + 0.5}" y2="${base + 0.5}"/>`;
    if (ok(o.cost)) { const y = r1(Y(o.cost)); s += `<g class="gx-cost"><line x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/><text x="${padL + 6}" y="${y - 6}">${esc((o.costLabel || 'Cost per new customer') + ' ' + numText(o.cost, 'money'))}</text></g>`; }
    const order = S.map((x, k) => k).filter(k => k !== focus).concat([focus]);
    const ends = [];
    order.forEach(k => {
      const x = S[k], P = x.points.filter(p => ok(p.value)), on = k === focus;
      s += `<path class="gx-ml${on ? ' on' : ''}" d="${monotonePath(P.map(p => `${r1(X(p.days))},${r1(Y(p.value))}`).map(q => q.split(',').map(Number)))}"/>`;
      P.forEach((p, i) => { const hollow = i > 0 && ok(p.n) && ok(P[i - 1].n) && p.n < P[i - 1].n; s += `<circle class="gx-mp${on ? ' on' : ''}${hollow ? ' hollow' : ''}" cx="${r1(X(p.days))}" cy="${r1(Y(p.value))}" r="${on ? 4.5 : 3}"/>`; });
      const last = P[P.length - 1]; ends.push({ y: Y(last.value), x: X(last.days), label: x.label, on });
    });
    if (!phone) { ends.sort((a, b) => a.y - b.y); for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 13) ends[i].y = ends[i - 1].y + 13; ends.forEach(e => { s += `<text class="gx-end${e.on ? ' on' : ''}" x="${r1(e.x + 8)}" y="${r1(e.y + 4)}">${esc(String(e.label).slice(0, 26))}</text>`; }); }
    let pay = null;
    if (ok(o.cost)) {
      const F = S[focus].points.filter(p => ok(p.value)), hit = F.find(p => p.value >= o.cost);
      if (hit) { pay = hit.days; const x = X(hit.days); s += `<g class="hc-mk go"><line x1="${r1(x)}" x2="${r1(x)}" y1="${r1(Y(hit.value))}" y2="${base}"/><text x="${r1(Math.min(x + 5, W - padR - 130))}" y="${base - 7}">Paid back by day ${hit.days}</text></g>`; }
      else s += `<text class="gx-dropt" x="${W - padR}" y="${r1(Y(o.cost) + 15)}" text-anchor="end">Not paid back by day ${maxD}</text>`;
    }
    const F = S[focus];
    days.forEach((d, i) => {
      const p = F.points.find(q => q.days === d && ok(q.value)), x = X(d), anchor = x > W - padR - 24 ? 'end' : 'middle';
      s += `<rect class="gx-hit" data-i="${i}" x="${r1(x - 18)}" y="${padT}" width="36" height="${chH + ladH}"/><text class="ch-ax" x="${r1(x)}" y="${base + 14}" text-anchor="${anchor}">Day ${d}</text>${p ? `<text class="gx-val b" x="${r1(x)}" y="${base + 29}" text-anchor="${anchor}">${esc(numText(p.value, 'money'))}</text><text class="ch-ax" x="${r1(x)}" y="${base + 42}" text-anchor="${anchor}">${esc(ok(p.n) ? nt(p.n) : '')}</text>` : ''}`;
    });
    const el = chart(s + '</svg>', o.title || 'Lines', days.length, i => { const d = days[i]; return `<div class="t1">Day ${d}</div>${t3(S.map(x => { const p = x.points.find(q => q.days === d); return p && ok(p.value) ? [x.label + (ok(p.n) ? ' (' + nt(p.n) + ')' : ''), numText(p.value, 'money')] : null; }))}${ok(o.cost) ? t3([['Cost per new customer', numText(o.cost, 'money')], pay != null && ['Paid back by', 'Day ' + pay]]) : ''}`; }, { xAt: i => X(days[i]) / W });
    const legend = h('div', { class: 'ch-legend gx-lg-pick', role: 'group', 'aria-label': 'Line in focus' },
      S.map((x, k) => h('button', { type: 'button', class: 'lg-i gx-lgb' + (k === focus ? ' on' : ''), 'aria-pressed': String(k === focus), onClick: () => { focus = k; draw(); } }, h('i', { class: 'lg-sw gx-mlsw' + (k === focus ? ' on' : ''), 'aria-hidden': 'true' }), x.label)),
      ok(o.cost) ? h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw gx-costsw', 'aria-hidden': 'true' }), o.costLabel || 'Cost per new customer') : null);
    box.replaceChildren(legend, el);
  };
  draw();
  return box;
}

/* ---------- cohort grid: share, or money shaded against each row's own cost ---------- */
/** cohortGrid({ rows: [{ label, note, cost, cells: [v|null] }], cols, mode: 'pct'|'money', title, rowHead })
    pct: the shade follows the share and the lowest step is still tinted; the number is printed in every cell.
    money: a cell under the row's own cost is gray, at or over it ember; the first cell that reaches the cost is
    outlined, so the outlines step across the rows as a payback staircase. Arrows move by cell. */
export function cohortGrid(o = {}) {
  const R = o.rows || [], C = o.cols || [], money = o.mode === 'money';
  const max = Math.max(1e-9, ...R.flatMap(r => r.cells.filter(ok)));
  const txt = v => (money ? numText(v, 'money') : numText(v, 'pct'));
  const head = h('thead', null, h('tr', null, h('th', { scope: 'col', class: 'hm-corner' }, o.rowHead || ''), money ? h('th', { scope: 'col' }, 'Cost') : null, C.map(c => h('th', { scope: 'col' }, c))));
  const body = h('tbody', null, R.map((r, ri) => {
    const payAt = money && ok(r.cost) ? r.cells.findIndex(v => ok(v) && v >= r.cost) : -1;
    return h('tr', null, h('th', { scope: 'row' }, h('span', null, r.label), r.note ? h('small', null, r.note) : null),
      money ? h('td', { class: 'gx-cc num' }, ok(r.cost) ? numText(r.cost, 'money') : 'No data') : null,
      C.map((c, ci) => {
        const v = r.cells[ci];
        if (!ok(v)) return h('td', { class: 'gx-gc nil', dataset: { r: ri, c: ci }, 'aria-label': `${r.label}, ${c}: not reached yet` });
        let cls = 'gx-gc num', a;
        if (money) { const over = ok(r.cost) && v >= r.cost; cls += over ? ' over' : ' under'; a = over ? Math.min(1, 0.3 + (v / r.cost - 1) * 0.7) : 0.35; if (ci === payAt) cls += ' pay'; }
        else { a = 0.12 + 0.88 * (v / max); if (a > 0.6) cls += ' hot'; }
        const td = h('td', { class: cls, style: { '--a': a.toFixed(3) }, dataset: { r: ri, c: ci }, tabindex: '-1', 'aria-label': `${r.label}, ${c}: ${txt(v)}` }, txt(v));
        tooltip(td, () => [h('b', null, `${r.label}, ${c}`), h('span', null, txt(v) + (money ? ' per customer so far' : ' ordered again')), money && ok(r.cost) ? h('span', null, 'Cost per new customer ' + numText(r.cost, 'money') + (v >= r.cost ? ', paid back' : ', not yet')) : null, r.note ? h('span', null, r.note) : null], { delay: 0 });
        return td;
      }));
  }));
  const table = h('table', { class: 'hx gx-gt' + (money ? ' money' : ''), role: 'grid', 'aria-label': o.title || 'Cohorts' }, h('caption', { class: 'sr' }, o.title || 'Cohorts'), head, body);
  const first = [...table.querySelectorAll('td.gx-gc')].find(td => !td.classList.contains('nil'));
  if (first) first.tabIndex = 0;
  table.addEventListener('keydown', e => {
    const td = e.target.closest && e.target.closest('td.gx-gc'); if (!td) return;
    let r = +td.dataset.r, c = +td.dataset.c;
    if (e.key === 'ArrowRight') c++; else if (e.key === 'ArrowLeft') c--; else if (e.key === 'ArrowDown') r++; else if (e.key === 'ArrowUp') r--; else return;
    e.preventDefault();
    const next = table.querySelector(`td.gx-gc[data-r="${Math.max(0, Math.min(R.length - 1, r))}"][data-c="${Math.max(0, Math.min(C.length - 1, c))}"]`);
    if (next) { td.tabIndex = -1; next.tabIndex = 0; next.focus(); }
  });
  return h('div', { class: 'hx-wrap', role: 'region', 'aria-label': (o.title || 'Cohorts') + ', scrolls sideways', tabindex: '-1' }, table);
}

/* ---------- one column per month, too-new months hatched, customers counted under each ---------- */
/** monthCols({ cols: [{ label, value, n, k, tooNew, fill }], ref, refLabel, title }) */
export function monthCols(o = {}) {
  const C = o.cols || [], W = o.width || PW(760), padL = 42, padT = 16, chH = 150, padB = 36, H = padT + chH + padB;
  const A = axisOf(0, Math.max(...C.map(c => c.value).filter(ok), ok(o.ref) ? o.ref : 0), 3);
  const cw = (W - padL) / Math.max(1, C.length), bw = Math.max(4, cw - 6), base = padT + chH, Y = v => padT + (1 - v / A.hi) * chH;
  const pid = 'gxh' + (++PID), phone = W < 500;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'By month')}">${hatchDef(pid)}`;
  A.ticks.forEach(v => { const y = r1(Y(v)); s += `<line class="ch-gl" x1="${padL}" x2="${W}" y1="${y}" y2="${y}"/><text class="ch-ax" x="${padL - 6}" y="${y + 3.5}" text-anchor="end">${esc(ax(v, 'pct'))}</text>`; });
  C.forEach((c, i) => {
    const x = padL + i * cw + 3, lab = !phone || i % 3 === 0 || i === C.length - 1;
    s += `<g data-i="${i}"><rect class="gx-hit" x="${r1(x - 3)}" y="${padT}" width="${r1(cw)}" height="${chH + padB}"/>`;
    if (c.tooNew || !ok(c.value)) s += `<rect class="gx-new" x="${r1(x)}" y="${r1(padT + chH * 0.6)}" width="${r1(bw)}" height="${r1(chH * 0.4)}" rx="3" style="fill:url(#${pid})"/>${phone ? '' : `<text class="ch-ax" x="${r1(x + bw / 2)}" y="${r1(padT + chH * 0.6 - 5)}" text-anchor="middle">Too new</text>`}`;
    else { const y = Y(c.value); s += `<rect class="gx-seg s0" x="${r1(x)}" y="${r1(y)}" width="${r1(bw)}" height="${r1(base - y)}" rx="3"/>${phone ? '' : `<text class="gx-val" x="${r1(x + bw / 2)}" y="${r1(y - 4)}" text-anchor="middle">${esc(numText(c.value, 'pct'))}</text>`}`; }
    if (lab) s += `<text class="ch-ax" x="${r1(x + bw / 2)}" y="${base + 14}" text-anchor="middle">${esc(c.label)}</text><text class="ch-ax" x="${r1(x + bw / 2)}" y="${base + 28}" text-anchor="middle">${esc(nt(c.n))}</text>`;
    s += '</g>';
  });
  if (ok(o.ref)) { const y = r1(Y(o.ref)); s += `<g class="hc-mk be"><line x1="${padL}" x2="${W}" y1="${y}" y2="${y}"/><text x="${W}" y="${y - 5}" text-anchor="end">${esc(o.refLabel || '')}</text></g>`; }
  return chart(s + '</svg>', o.title || 'By month', C.length, i => { const c = C[i]; return `<div class="t1">${esc(c.label)}</div><div class="t2">${c.tooNew || !ok(c.value) ? 'Too new' : esc(numText(c.value, 'pct'))}</div>${t3([['First-time customers', nt(c.n)], ok(c.k) && ['Came back within 90 days', nt(c.k)], c.fill && ['Can be read from', c.fill]])}`; });
}

/* ---------- two small panels, each with its own axis, one shared x (CTR and frequency) ---------- */
/** panelPair({ labels, a: { label, values, format }, b: { ... }, divider, dividerLabel, title }) each panel prints
    its first and last value; a divider marks a fact day (day 7). */
export function panelPair(o = {}) {
  const L = o.labels || [], n = L.length, W = o.width || PW(640), padL = 50, padR = 12, pH = 72, gap = 30, padT = 20, H = padT + pH * 2 + gap + 20;
  const X = i => padL + (n < 2 ? 0 : (i / (n - 1)) * (W - padL - padR));
  const fmtA = (v, f) => (f === 'pct' ? numText(v, 'pct') : f === 'ratio' ? numText(v, 'ratio') : ax(v, f));
  const panel = (p, top) => {
    const V = p.values.filter(ok), A = axisOf(Math.min(...V), Math.max(...V), 2), Y = v => top + (1 - (v - A.lo) / (A.hi - A.lo)) * pH;
    let s = `<text class="gx-lab b" x="${padL}" y="${top - 6}">${esc(p.label)}</text><text class="gx-val" x="${W - padR}" y="${top - 6}" text-anchor="end">${esc(fmtA(p.values[0], p.format) + ' to ' + fmtA(p.values[n - 1], p.format))}</text>`;
    [A.lo, A.hi].forEach(v => { const y = r1(Y(v)); s += `<line class="ch-gl" x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/><text class="ch-ax" x="${padL - 6}" y="${y + 3.5}" text-anchor="end">${esc(fmtA(v, p.format))}</text>`; });
    return s + `<path class="gx-ml on" d="${monotonePath(p.values.map((v, i) => (ok(v) ? `${r1(X(i))},${r1(Y(v))}` : '')).filter(Boolean).map(q => q.split(',').map(Number)))}"/>`;
  };
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Two panels')}">` + panel(o.a, padT) + panel(o.b, padT + pH + gap);
  if (ok(o.divider)) { const x = r1(X(o.divider)); s += `<g class="hc-mk be"><line x1="${x}" x2="${x}" y1="${padT}" y2="${padT + pH * 2 + gap}"/><text x="${r1(+x + 4)}" y="${padT + pH + 14}">${esc(o.dividerLabel || '')}</text></g>`; }
  [0, n - 1].forEach(i => { if (L[i]) s += `<text class="ch-ax" x="${r1(X(i))}" y="${H - 3}" text-anchor="${i ? 'end' : 'start'}">${esc(L[i])}</text>`; });
  const cw = (W - padL - padR) / Math.max(1, n - 1);
  L.forEach((_, i) => { s += `<rect class="gx-hit" data-i="${i}" x="${r1(X(i) - cw / 2)}" y="${padT}" width="${r1(cw)}" height="${pH * 2 + gap}"/>`; });
  return chart(s + '</svg>', o.title || 'Two panels', n, i => `<div class="t1">${esc(L[i])}</div>${t3([[o.a.label, numText(o.a.values[i], o.a.format)], [o.b.label, fmtA(o.b.values[i], o.b.format)]])}`, { xAt: i => X(i) / W });
}

/* ---------- squares ladder (creator: 8 squares, filled = live videos, a gap at the own-ad-set bar) ---------- */
/** squares({ rows: [{ label, live, waiting }], slots, bar, barLabel, title }) */
export function squares(o = {}) {
  const N = o.slots || 8, bar = o.bar || 3;
  return h('div', { class: 'gx-sq', role: 'list', 'aria-label': o.title || 'Ladder' }, h('div', { class: 'ch-legend' }, h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw sq gx-sw s0' }), 'Live'), h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw sq gx-sw hatch' }), 'Waiting'), h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw gx-barsw' }), o.barLabel || 'Own ad set at ' + bar)),
    (o.rows || []).map(r => {
      const row = h('div', { class: 'gx-sqr', role: 'listitem', tabindex: '0', 'aria-label': `${r.label}: ${r.live} live, ${r.waiting || 0} waiting` }, h('span', { class: 'gx-sql' }, r.label),
        h('span', { class: 'gx-sqs', 'aria-hidden': 'true' }, Array.from({ length: N }, (_, i) => h('i', { class: (i < r.live ? 'on' : i < r.live + (r.waiting || 0) ? 'wait' : '') + (i === bar ? ' bar' : '') }))),
        h('span', { class: 'gx-sqv num' }, String(r.live)));
      tooltip(row, () => [h('b', null, r.label), h('span', null, `${r.live} live, ${r.waiting || 0} waiting`), h('span', null, r.live >= bar ? 'Own ad set' : 'Shared ad set')], { delay: 0 });
      return row;
    }));
}

/* ---------- hour panels on one hour axis, a phase strip on top (sale day) ---------- */
/** hourPanels({ phases: [{ from, to, label }], panels: [{ label, values (24), format, kind: 'bar'|'line' }], now }) */
export function hourPanels(o = {}) {
  const Pn = o.panels || [], W = o.width || PW(760), padL = 84, padR = 10, stripH = 20, pH = 52, gap = 12, padT = 6, H = padT + stripH + 10 + Pn.length * (pH + gap) + 12;
  const cw = (W - padL - padR) / 24, X = i => padL + i * cw;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Sale day by hour')}">`;
  (o.phases || []).forEach((p, k) => { const w = (p.to - p.from) * cw; s += `<rect class="gx-ph p${k % 3}" x="${r1(X(p.from))}" y="${padT}" width="${r1(w - 2)}" height="${stripH}" rx="5"/>${w > 40 ? `<text class="gx-lt" x="${r1(X(p.from) + 6)}" y="${padT + 14}">${esc(p.label.slice(0, Math.floor(w / 7)))}</text>` : ''}`; });
  Pn.forEach((p, k) => {
    const top = padT + stripH + 10 + k * (pH + gap), V = p.values, mx = Math.max(1e-9, ...V.filter(ok)), Y = v => top + pH - (v / mx) * pH;
    const lastI = V.map((v, i) => (ok(v) ? i : -1)).filter(i => i >= 0).pop();
    if (lastI != null) s += `<text class="gx-val b" x="${r1(X(lastI) + cw + 4)}" y="${r1(Math.max(top + 10, Y(V[lastI]) + 4))}">${esc(numText(V[lastI], p.format))}</text>`;
    s += `<text class="gx-lab" x="${padL - 8}" y="${top + pH / 2 + 4}" text-anchor="end">${esc(p.label)}</text><line class="ch-base" x1="${padL}" x2="${W - padR}" y1="${top + pH + 0.5}" y2="${top + pH + 0.5}"/>`;
    if (p.kind === 'line') s += `<path class="gx-ml on" d="${monotonePath(V.map((v, i) => (ok(v) ? `${r1(X(i) + cw / 2)},${r1(Y(v))}` : '')).filter(Boolean).map(q => q.split(',').map(Number)))}"/>`;
    else V.forEach((v, i) => { if (ok(v)) s += `<rect class="gx-seg s0" x="${r1(X(i) + 1)}" y="${r1(Y(v))}" width="${r1(cw - 2)}" height="${r1(top + pH - Y(v))}"/>`; });
  });
  [0, 6, 12, 18, 23].forEach(i => { s += `<text class="ch-ax" x="${r1(X(i) + cw / 2)}" y="${H - 2}" text-anchor="middle">${hourName(i)}</text>`; });
  if (ok(o.now)) { const x = r1(X(o.now) + cw); s += `<g class="hc-mk go"><line x1="${x}" x2="${x}" y1="${padT}" y2="${H - 14}"/><text x="${r1(+x + 4)}" y="${padT + stripH + 8}">Now</text></g>`; }
  for (let i = 0; i < 24; i++) s += `<rect class="gx-hit" data-i="${i}" x="${r1(X(i))}" y="${padT}" width="${r1(cw)}" height="${H - padT - 14}"/>`;
  return chart(s + '</svg>', o.title || 'Sale day by hour', 24, i => `<div class="t1">${hourName(i)} to ${hourName((i + 1) % 24)}</div>${t3(Pn.map(p => [p.label, ok(p.values[i]) ? numText(p.values[i], p.format) : 'Not yet']))}`);
}

/* ---------- profit columns under a stepped spend line, a miss shown as a hatched cap ---------- */
/** profitSteps({ series: [{ label, profit, plan, spend }], title }) columns = contribution after ads; where a day fell
    short of its plan the missing part is a hatched cap up to the plan. The panel under it steps the ad spend. */
export function profitSteps(o = {}) {
  const S = o.series || [], W = o.width || PW(760), padL = 52, padT = 12, cH = 140, sH = 60, gap = 40, H = padT + cH + gap + sH + 20;
  const hi = Math.max(1, ...S.map(x => Math.max(x.profit, x.plan || 0))), lo = Math.min(0, ...S.map(x => x.profit));
  const A = axisOf(lo, hi, 3), cw = (W - padL) / Math.max(1, S.length), bw = cw - 4;
  const Y = v => padT + (1 - (v - A.lo) / (A.hi - A.lo)) * cH, zero = Y(0);
  const sMax = axisOf(0, Math.max(...S.map(x => x.spend)), 2), sTop = padT + cH + gap, SY = v => sTop + (1 - v / sMax.hi) * sH;
  const pid = 'gxh' + (++PID);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Profit and spend by day')}">${hatchDef(pid)}`;
  A.ticks.forEach(v => { const y = r1(Y(v)); s += `<line class="ch-gl" x1="${padL}" x2="${W}" y1="${y}" y2="${y}"/><text class="ch-ax" x="${padL - 6}" y="${y + 3.5}" text-anchor="end">${esc(ax(v, 'money'))}</text>`; });
  s += `<line class="ch-base" x1="${padL}" x2="${W}" y1="${r1(zero)}" y2="${r1(zero)}"/>`;
  S.forEach((x, i) => {
    const cx = padL + i * cw + 2, y = Y(Math.max(0, x.profit)), hh = Math.abs(Y(x.profit) - zero);
    s += `<g data-i="${i}"><rect class="gx-hit" x="${r1(cx - 2)}" y="${padT}" width="${r1(cw)}" height="${H - padT - 20}"/><rect class="gx-seg ${x.profit < 0 ? 'neg' : 's0'}" x="${r1(cx)}" y="${r1(x.profit < 0 ? zero : y)}" width="${r1(bw)}" height="${r1(Math.max(1, hh))}"/>`;
    if (ok(x.plan) && x.plan > Math.max(0, x.profit)) s += `<rect x="${r1(cx)}" y="${r1(Y(x.plan))}" width="${r1(bw)}" height="${r1(Y(Math.max(0, x.profit)) - Y(x.plan))}" style="fill:url(#${pid})"/>`;
    s += '</g>';
  });
  sMax.ticks.forEach(v => { const y = r1(SY(v)); s += `<line class="ch-gl" x1="${padL}" x2="${W}" y1="${y}" y2="${y}"/><text class="ch-ax" x="${padL - 6}" y="${y + 3.5}" text-anchor="end">${esc(ax(v, 'money'))}</text>`; });
  let d = ''; S.forEach((x, i) => { const y = r1(SY(x.spend)), a = r1(padL + i * cw), b = r1(padL + (i + 1) * cw); d += (d ? ` L${a},${y}` : `M${a},${y}`) + ` L${b},${y}`; });
  s += `<path class="st-line" d="${d}"/><text class="gx-lab b" x="${padL}" y="${sTop - 14}">Ad spend</text>`;
  [0, S.length - 1].forEach(i => { if (S[i]) s += `<text class="ch-ax" x="${r1(padL + i * cw + bw / 2)}" y="${H - 4}" text-anchor="${i ? 'end' : 'start'}">${esc(pointName(S[i].label))}</text>`; });
  return h('div', { class: 'labox' }, h('div', { class: 'ch-legend' }, h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw sq gx-sw s0' }), 'Left after ads'), h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw sq gx-sw hatch' }), 'Short of the plan'), h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw gx-stsw' }), 'Ad spend')),
    chart(s + '</svg>', o.title || 'Profit and spend by day', S.length, i => { const x = S[i]; return `<div class="t1">${esc(pointName(x.label))}</div><div class="t2">${esc(numText(x.profit, 'money'))}</div>${t3([ok(x.plan) && ['Plan', numText(x.plan, 'money')], ok(x.plan) && x.plan > x.profit && ['Short by', numText(x.plan - x.profit, 'money')], ['Ad spend', numText(x.spend, 'money')]])}`; }));
}
