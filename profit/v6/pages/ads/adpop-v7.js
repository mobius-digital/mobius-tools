/* The ad pop-out in the new look (look.js isV7; Cole's Dec 1 walkthrough: "CTR/frequency chart has a cream background;
   'ad on timeline' bar with a gap is unclear; day-by-day table is weird"). detail.js draws these only in the new look;
   the old look keeps adcharts.js timeline() and its own day table. Styles: adpop-v7-style.js (loaded only in v7).
     onOffSegments()  every day from launch to the end, grouped into On and Off stretches: no gap is left unlabeled
     offReason()      the Change Log row that explains a stretch, by its category (ad_paused, ad_relaunched, ...), or none
     dayRows()        the day chart's rows: every date in the range, a missing day is an Off day (no spend)
     dayChart()       spend bars and a sales line on one dollar axis, a tooltip per day (hover, tap, arrow keys)
     onOffTimeline()  the labeled On and Off stretches with dates, the changes marked under them
     daysFold()       the day table, folded under "Show the days"
     setStrip()       the ad set's scorecard on the Day by day tab (ad set first: the set stays in view)
   Numbers are the page's own: spend from Meta, sales and orders by the attribution model in use, ROAS = sales / spend
   per day (as the old day chart worked it out). Nothing here reads or writes. */

import { h, svgNode, numText } from '../../kit.js';
import { markHover } from '../../kit/hovertip.js';
import { barRect } from '../../kit/bar.js';
import { niceStep, pointName } from '../../kit/ember.js';
import { monotonePath } from '../../kit/curve.js';
import { wholeColumn, columnText } from '../../kit/number.js';
import { fmtValue, NONE } from '../../fmt.js';
import { tapToRead } from './chart.js';
import { DEFAULT_TZ } from '../../window.js';

const r1 = n => Math.round(n * 10) / 10;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ok = v => v != null && v !== '' && isFinite(+v);
const iso = /^\d{4}-\d{2}-\d{2}$/;

/** The next calendar day of an ISO date. */
export const nextDay = d => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10); };
/** Every ISO date from a to b, both in. */
export function datesBetween(a, b) {
  const out = [];
  if (!iso.test(a || '') || !iso.test(b || '') || a > b) return out;
  for (let d = a; d <= b && out.length < 800; d = nextDay(d)) out.push(d);
  return out;
}
/** "Nov 3" or "Nov 3 to Nov 12". */
export const rangeText = (a, b) => (a === b ? pointName(a) : pointName(a) + ' to ' + pointName(b));

/** onOffSegments(days, { from, to }) -> [{ state: 'on' | 'off', from, to, days, spend }]
    A day is On when it has spend. from defaults to the first day with spend (launch), to to the last day read. A day
    with no row is Off, so every stretch between from and to belongs to a labeled segment. */
export function onOffSegments(days = [], { from, to } = {}) {
  const spendOn = new Map();
  (days || []).forEach(d => { if (d && iso.test(d.date || '')) spendOn.set(d.date, ok(d.spend) && +d.spend > 0 ? +d.spend : 0); });
  const onDates = [...spendOn.entries()].filter(([, s]) => s > 0).map(([d]) => d).sort();
  const start = from || onDates[0];
  const end = to || [...spendOn.keys()].sort().pop();
  if (!start || !end || start > end) return [];
  const out = [];
  datesBetween(start, end).forEach(d => {
    const s = spendOn.get(d) || 0, state = s > 0 ? 'on' : 'off';
    const last = out[out.length - 1];
    if (last && last.state === state) { last.to = d; last.days += 1; last.spend += s; }
    else out.push({ state, from: d, to: d, days: 1, spend: s });
  });
  out.forEach(x => { x.spend = Math.round(x.spend * 100) / 100; if (x.state === 'off') x.spend = 0; });
  return out;
}

/* The Change Log's own categories say what a row did. A summary is never read for it: Meta's lines carry both words
   ('Turn off ad "X": ACTIVE to PAUSED'), and a copy edit can say "off" too. A row with no category names nobody. */
export const OFF_CATEGORIES = new Set(['ad_paused', 'adset_paused', 'campaign_paused']);
export const ON_CATEGORIES = new Set(['ad_relaunched', 'adset_relaunched', 'campaign_relaunched']);
/** Is this Change Log row an on or off of the ad, its ad set or its campaign? */
export const isOnOff = c => !!c && (OFF_CATEGORIES.has(c.category) || ON_CATEGORIES.has(c.category));
/** The change that explains a segment: for Off, one turning it off from the day before to its last day; for On, one
    turning it on from the day before to its first day. changes: [{ day, at, actor, summary, category }]. */
export function offReason(seg, changes = []) {
  if (!seg) return null;
  const before = (() => { const t = new Date(seg.from + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - 1); return t.toISOString().slice(0, 10); })();
  const until = seg.state === 'off' ? seg.to : seg.from;
  const cats = seg.state === 'off' ? OFF_CATEGORIES : ON_CATEGORIES;
  return (changes || []).find(c => c && cats.has(c.category) && c.day >= before && c.day <= until) || null;
}

/** dayRows(days, { from, to }) -> [{ date, spend, sales, roas, orders, pending, off }] for the day chart: the window's
    days from its first read day to its last, a missing day an Off row (no spend). ROAS = sales / spend that day. */
export function dayRows(days = [], { from, to } = {}) {
  const inWin = (days || []).filter(d => d && iso.test(d.date || '') && (!from || d.date >= from) && (!to || d.date <= to));
  if (!inWin.length) return [];
  const by = new Map(inWin.map(d => [d.date, d]));
  const dates = inWin.map(d => d.date).sort();
  return datesBetween(dates[0], dates[dates.length - 1]).map(date => {
    const d = by.get(date);
    if (!d) return { date, spend: null, sales: null, roas: null, orders: null, pending: false, off: true };
    const spend = ok(d.spend) ? +d.spend : null, sales = ok(d.revenue) ? +d.revenue : null;
    return { date, spend, sales, roas: spend ? (sales == null ? null : sales / spend) : null, orders: ok(d.purchases) ? +d.purchases : null, pending: !!d.pending, off: !(spend > 0) };
  });
}

/** The dollar scale: a nice step and a top that holds the largest spend or sales. */
export function dayScale(rows = [], goal = null) {
  const g = goal != null && isFinite(goal) && +goal > 0 ? +goal : null;
  const vals = rows.flatMap(r => [r.spend, r.sales, g != null && !r.off && r.spend != null ? r.spend * g : null]).filter(v => v != null && isFinite(v) && v > 0);
  const hi = Math.max(1e-9, ...vals);
  const step = niceStep(hi / 3);
  return { step, top: Math.ceil((hi * 1.04) / step) * step };
}

/* ---------- a chart panel: the white v7 surface, a hairline ring ---------- */
export function panel(title, sub, ...body) {
  return h('section', { class: 'v7p' }, h('header', { class: 'v7p-h' }, h('h3', null, title), sub ? h('small', null, sub) : null), ...body);
}

/* ---------- Spend and sales by day ---------- */
/** dayChart({ rows (dayRows), salesLabel, partial, cur, width, height, spendOnly, goal }) -> node. goal: the ROAS goal,
    drawn as the sales that would meet it each day (spend x goal), dashed; sales over it beat the goal. */
export function dayChart(o = {}) {
  const D = o.rows || [];
  const n = D.length;
  if (!n) return h('p', { class: 'v7-note' }, 'No days with spend in this range.');
  const W = o.width || 680, small = W < 560;
  const padL = small ? 44 : 52, padR = 10, top = 14, H1 = o.height || (small ? 170 : 200), axis = 22, H = top + H1 + axis;
  const { step, top: hi } = dayScale(D, o.spendOnly ? null : o.goal);
  const slot = (W - padL - padR) / n, bw = Math.max(2, Math.min(22, slot * 0.56));
  const X = i => padL + slot * i + slot / 2;
  const Y = v => top + (1 - v / hi) * H1;
  const money = (v, compact) => (v == null ? NONE : compact ? fmtValue(v, 'money', { compact: true, cur: o.cur }) : numText(v, 'money', { cur: o.cur }));
  const title = o.spendOnly ? 'Ad spend by day' : 'Ad spend and ' + (o.salesLabel || 'sales') + ' by day';
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">`;
  for (let v = step; v <= hi + 1e-9; v += step) { const y = r1(Y(v)); s += `<line class="v7-gl" x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/><text class="v7-ax" x="${padL - 8}" y="${y + 3.5}" text-anchor="end">${esc(money(v, true))}</text>`; }
  s += `<text class="v7-ax" x="${padL - 8}" y="${r1(top + H1) + 3.5}" text-anchor="end">${esc(money(0, true))}</text>`;
  s += `<rect class="v7-hov" x="0" y="${top}" width="${r1(slot)}" height="${H1}" rx="4"/>`;
  D.forEach((d, i) => {
    if (d.off) { s += `<line class="v7-offmk" stroke="currentColor" stroke-opacity=".25" stroke-width="3" stroke-linecap="round" x1="${r1(X(i) - bw / 2)}" x2="${r1(X(i) + bw / 2)}" y1="${r1(top + H1 - 1.5)}" y2="${r1(top + H1 - 1.5)}"/>`; return; }
    const y = Y(d.spend), part = o.partial && i === n - 1;
    s += barRect(X(i) - bw / 2, y, bw, top + H1 - y, { kind: part ? 'wait' : 'data', cls: 'v7-bar', round: 'top' });
  });
  s += `<line class="v7-base" x1="${padL}" x2="${W - padR}" y1="${top + H1 + 0.5}" y2="${top + H1 + 0.5}"/>`;
  const goal = !o.spendOnly && o.goal != null && isFinite(o.goal) && +o.goal > 0 ? +o.goal : null;
  if (goal != null) {
    let g = [];
    const gflush = () => { if (g.length > 1) s += `<path class="v7-goal" fill="none" stroke="currentColor" stroke-opacity=".55" stroke-width="1.4" stroke-dasharray="5 4" d="M${g.map(p => r1(p[0]) + ' ' + r1(p[1])).join('L')}"/>`; g = []; };
    D.forEach((d, i) => { if (d.off || d.spend == null) { gflush(); return; } g.push([X(i), Y(Math.min(hi, d.spend * goal))]); });
    gflush();
  }
  if (!o.spendOnly) {
    /* the line breaks across an Off day: no sales were made there to join */
    let run = [];
    const flush = () => { if (run.length > 1) s += `<path class="v7-sales" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" d="${monotonePath(run)}"/>`; run = []; };
    D.forEach((d, i) => { if (d.sales == null || d.off) { flush(); return; } run.push([X(i), Y(d.sales)]); });
    flush();
    D.forEach((d, i) => { if (d.sales != null && !d.off) s += `<circle class="v7-dot${d.pending ? ' open' : ''}" fill="currentColor" cx="${r1(X(i))}" cy="${r1(Y(d.sales))}" r="${n > 45 ? 2 : 3}"/>`; });
  }
  const every = Math.max(1, Math.ceil(n / (small ? 4 : 7)));
  D.forEach((d, i) => { if (i % every && i !== n - 1) return; if (i !== n - 1 && n - 1 - i < every * 0.6) return; s += `<text class="v7-ax" x="${r1(X(i))}" y="${H - 5}" text-anchor="middle">${esc(pointName(d.date))}</text>`; });
  const svg = svgNode(s + '</svg>');
  const tip = h('div', { class: 'chtip v7-tip', role: 'status', 'aria-live': 'polite' });
  const wrap = h('div', { class: 'chwrap v7-chart', tabindex: '0', 'aria-label': title + '. Use the arrow keys to read each day.' }, svg, tip);
  const hov = svg.querySelector ? svg.querySelector('.v7-hov') : null;
  let at = -1;
  const show = i => {
    at = Math.max(0, Math.min(n - 1, i));
    const d = D[at];
    const rows = d.off ? [['Ad spend', 'Off, no spend']]
      : o.spendOnly ? [['Ad spend', money(d.spend)]]
        : [['Ad spend', money(d.spend)], [o.salesLabel || 'Sales', d.sales == null ? 'No data' : money(d.sales)], ['ROAS', d.roas == null ? NONE : numText(d.roas, 'ratio')], ['Orders', d.orders == null ? NONE : fmtValue(d.orders, 'count')]]
          .concat(goal != null ? [['Sales at goal', money(d.spend * goal)]] : []);
    tip.innerHTML = `<div class="t1">${esc(pointName(d.date))}${d.pending ? ', sales not synced yet' : o.partial && at === n - 1 ? ', so far' : ''}</div><div class="t3">${rows.map(([k, v]) => `<span>${esc(k)}</span><b>${esc(v)}</b>`).join('')}</div>`;
    const rw = (svg.getBoundingClientRect && svg.getBoundingClientRect().width) || wrap.clientWidth || W, x = (X(at) / W) * rw;
    const right = x + 196 < (wrap.clientWidth || rw);
    tip.style.left = (right ? x + 14 : x - 14) + 'px';
    tip.classList.toggle('left', !right); tip.classList.add('on');
    if (hov) { hov.setAttribute('x', r1(X(at) - slot / 2)); hov.classList.add('on'); }
  };
  const hide = () => { tip.classList.remove('on'); if (hov) hov.classList.remove('on'); };
  svg.addEventListener('pointermove', e => { const r = svg.getBoundingClientRect(); const f = ((e.clientX - r.left) / (r.width || 1)) * W; show(Math.floor((f - padL) / slot)); });
  svg.addEventListener('pointerleave', () => { if (document.activeElement !== wrap) hide(); });
  tapToRead(wrap);
  wrap.addEventListener('focus', () => { try { if (wrap.matches(':focus-visible')) show(at < 0 ? n - 1 : at); } catch {} });
  wrap.addEventListener('blur', hide);
  wrap.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); show((at < 0 ? n - 1 : at) + (e.key === 'ArrowRight' ? 1 : -1)); }
    else if (e.key === 'Home') { e.preventDefault(); show(0); } else if (e.key === 'End') { e.preventDefault(); show(n - 1); } else if (e.key === 'Escape') hide();
  });
  const anyOff = D.some(d => d.off);
  /* the legend and the lines carry their own basic look (2026-12-18, Cole's 226 A screenshot): when the look-scoped
     stylesheet did not apply, the paths filled black and the legend ran together as one word */
  const legend = h('div', { class: 'v7-legend', style: 'display:flex;flex-wrap:wrap;gap:4px 16px;align-items:center' },
    h('span', { style: 'display:inline-flex;align-items:center;gap:7px' }, h('i', { class: 'v7-sw bar', 'aria-hidden': 'true' }), 'Ad spend, Meta'),
    o.spendOnly ? null : D.some(d => d.sales != null) ? h('span', { style: 'display:inline-flex;align-items:center;gap:7px' }, h('i', { class: 'v7-sw line', 'aria-hidden': 'true' }), o.salesLabel || 'Sales') : h('span', { class: 'v7-muted' }, 'Sales did not load'),
    goal != null ? h('span', { style: 'display:inline-flex;align-items:center;gap:7px' }, h('i', { class: 'v7-sw goal', 'aria-hidden': 'true' }), 'Sales at goal ' + numText(goal, 'ratio')) : null,
    anyOff ? h('span', { style: 'display:inline-flex;align-items:center;gap:7px' }, h('i', { class: 'v7-sw off', 'aria-hidden': 'true' }), 'Off, no spend') : null);
  return h('div', { class: 'v7-dc' }, legend, wrap);
}

/* ---------- On and off ---------- */
const localDayOf = (at, tz) => { try { return new Date(at).toLocaleDateString('en-CA', { timeZone: tz || DEFAULT_TZ }); } catch { return String(at).slice(0, 10); } };
const whenOf = (at, tz) => { try { return new Date(at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: tz || DEFAULT_TZ }); } catch { return ''; } };
/** The changes with the brand's day on each: [{ at, actor, summary }] -> [{ day, at, actor, summary }]. */
export const changesWithDay = (changes = [], tz) => (changes || []).map(c => ({ ...c, day: localDayOf(c.at, tz) }));

/** Where a change mark sits: the stretch that holds its day (index) and the day's middle as a share of that stretch
    (left, 0..100). A day outside every stretch lands on the nearest end. */
export function markAt(segments, day) {
  const n = segments.length;
  if (!n) return { seg: -1, left: 0 };
  let i = segments.findIndex(x => day >= x.from && day <= x.to);
  if (i < 0) i = day < segments[0].from ? 0 : n - 1;
  const x = segments[i];
  const k = Math.max(0, Math.min(x.days - 1, Math.round((Date.parse(day + 'T00:00:00Z') - Date.parse(x.from + 'T00:00:00Z')) / 864e5)));
  return { seg: i, left: Math.round(((k + 0.5) / x.days) * 10000) / 100 };
}

/** onOffTimeline({ segments, changes: [{ at, actor, summary, category }], tz, cur, logRead }) -> node */
export function onOffTimeline({ segments = [], changes = [], tz, cur, logRead = true } = {}) {
  if (!segments.length) return h('p', { class: 'v7-note' }, 'No days with spend yet.');
  const ch = changesWithDay(changes, tz);
  const from = segments[0].from, to = segments[segments.length - 1].to;
  const total = segments.reduce((t, x) => t + x.days, 0) || 1;
  const stateWord = x => (x.state === 'on' ? 'On' : 'Off');
  const daysWord = k => k + (k === 1 ? ' day' : ' days');
  const why = x => { const c = offReason(x, ch); return c ? (x.state === 'off' ? 'Turned off ' : 'Turned on ') + pointName(c.day) + (c.actor ? ' by ' + c.actor : '') : null; };
  const track = h('div', { class: 'v7-tl-track', role: 'img', 'aria-label': segments.map(x => stateWord(x) + ' ' + rangeText(x.from, x.to)).join(', ') },
    segments.map(x => {
      /* the label only where it fits whole: a narrow stretch is named in the list under the bar and on hover */
      const share = x.days / total;
      const seg = h('div', { class: 'v7-seg ' + x.state, style: { flexGrow: String(x.days) } },
        share >= 0.08 ? h('span', { class: 'v7-seg-t' }, h('b', null, stateWord(x)), share >= 0.3 ? h('span', null, rangeText(x.from, x.to)) : null) : null);
      markHover(seg, () => ({ title: stateWord(x) + ', ' + rangeText(x.from, x.to), rows: [], notes: [daysWord(x.days) + (x.state === 'on' ? ', ' + numText(x.spend, 'money', { cur }) + ' spent' : ', no spend'), why(x)] }));
      return seg;
    }));
  const detail = h('p', { class: 'v7-note v7-pick', 'aria-live': 'polite' });
  const marks = ch.filter(c => c.day >= from && c.day <= to).map(c => {
    const at = markAt(segments, c.day);
    const b = h('button', { type: 'button', class: 'v7-mk', style: { left: at.left + '%' }, 'data-seg': String(at.seg), 'aria-label': whenOf(c.at, tz) + ': ' + (c.summary || 'Change') });
    const say = () => detail.replaceChildren(h('b', null, whenOf(c.at, tz)), ' ' + (c.summary || 'Change') + (c.actor ? ', by ' + c.actor : ''));
    b.addEventListener('click', say); b.addEventListener('focus', say);
    markHover(b, () => ({ title: whenOf(c.at, tz), rows: [], notes: [(c.summary || 'Change') + (c.actor ? ', by ' + c.actor : '')] }));
    return b;
  });
  /* the rail mirrors the bar's stretches (same grow, same minimum widths), and each mark sits inside the stretch that
     holds its day at that day's middle, so a tiny Off stretch widened to its minimum never pushes a mark off its day */
  const rail = marks.length ? h('div', { class: 'v7-tl-rail', 'aria-label': 'Changes from the Change Log' },
    segments.map((x, i) => h('div', { class: 'v7-rseg ' + x.state, style: { flexGrow: String(x.days) } }, marks.filter(b => b.getAttribute('data-seg') === String(i))))) : null;
  const axis = h('div', { class: 'v7-tl-axis' }, h('span', null, pointName(from)), h('span', null, pointName(to)));
  const list = h('ol', { class: 'v7-segs' }, segments.slice().reverse().map(x => h('li', { class: x.state },
    h('i', { 'aria-hidden': 'true' }), h('b', null, stateWord(x)), h('span', { class: 'v7-segd' }, rangeText(x.from, x.to)),
    h('span', { class: 'v7-segn' }, daysWord(x.days)),
    h('span', { class: 'v7-segv' }, x.state === 'on' ? numText(x.spend, 'money', { cur }) + ' spent' : why(x) || 'No spend'))));
  const note = !logRead ? 'The Change Log did not load, so changes are not marked.' : marks.length ? null : 'No changes logged for this ad.';
  return h('div', { class: 'v7-tl' }, track, rail, axis, marks.length ? detail : null, list, note ? h('p', { class: 'v7-note' }, note) : null);
}

/* ---------- the day table, folded ---------- */
/** daysFold({ days (the read's rows in the window), model, cur }) -> <details> "Show the days" (closed), or null. */
export function daysFold({ days = [], model, cur } = {}) {
  if (!days.length) return null;
  const wS = wholeColumn(days.map(d => d.spend), 'money'), wR = wholeColumn(days.map(d => d.revenue), 'money');
  const money = (v, whole) => (v == null ? NONE : columnText(v, 'money', { cur, whole }));
  const table = h('div', { class: 'st-wrap' }, h('table', { class: 'st v7-st' },
    h('thead', null, h('tr', null, h('th', null, 'Day'), h('th', { class: 'r' }, 'Spend'), h('th', { class: 'r' }, 'Sales, ' + model), h('th', { class: 'r' }, 'Orders'))),
    h('tbody', null, days.slice().reverse().map(d => h('tr', null, h('td', null, pointName(d.date) + (d.pending ? ' (sales not synced yet)' : '')),
      h('td', { class: 'r' }, money(d.spend, wS)), h('td', { class: 'r' }, money(d.revenue, wR)), h('td', { class: 'r' }, d.purchases == null ? NONE : fmtValue(d.purchases, 'count')))))));
  return h('details', { class: 'v7-fold' }, h('summary', null, h('span', null, 'Show the days'), h('small', null, days.length + (days.length === 1 ? ' day' : ' days'))), table);
}

/* ---------- the ad set, beside the ad ---------- */
/** setStrip(sc (model.setCard), { goal, goalCost, cur }) -> node or null */
export function setStrip(sc, { goal, goalCost, cur } = {}) {
  if (!sc) return null;
  const f = (v, k) => (v == null ? NONE : numText(v, k, { cur }));
  const cell = (label, value, tone) => h('div', { class: tone || '' }, h('dt', null, label), h('dd', { class: 'num' }, value));
  return h('section', { class: 'v7-set', 'aria-label': 'Its ad set' },
    h('div', { class: 'v7-set-n' }, h('small', null, 'Its ad set'), h('b', null, sc.name), h('span', { class: 'v7-set-r ' + (sc.read.state || 'none') }, h('i', { 'aria-hidden': 'true' }), sc.read.words)),
    h('dl', null,
      cell('Spend', f(sc.spend, 'money')),
      sc.lead ? null : cell('ROAS', f(sc.roas, 'ratio'), sc.read.state === 'meeting' ? 'good' : sc.read.state === 'under' ? 'bad' : ''),
      sc.lead ? null : cell(goal == null && goalCost != null ? 'CPA' : 'Sales', goal == null && goalCost != null ? f(sc.cpa, 'money_precise') : sc.purchases == null ? NONE : fmtValue(sc.purchases, 'count')),
      cell('This ad’s share', sc.share == null ? NONE : Math.round(sc.share * 100) + '%')));
}
