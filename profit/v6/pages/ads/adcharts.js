/* Ads page: the ad sheet's cards (chart decisions, 2026-11-29). Pure DOM builders; the data comes in.
     setShare()      "Share of ad set spend"      ranked rows, one color, track = 100% of the set's spend, Anchor tag
     attrTable()     "Sales by attribution model" one row per model (rule 4 names), orders bar, picked model marked
     placements()    "Spend by placement"         ranked rows, track = 100% of the ad's spend (the scale fix)
     retention()     "Video retention"            this ad in orange, the brand median in gray, 0 / 3 sec / 25..100%
     ctrFrequency()  "CTR and frequency by day"   two stacked line panels on one day axis, last 7 days shaded
     timeline()      "Ad timeline"                on spans in orange, a labeled mark per change
   Every bar is the kit's one bar (kit/bar.js hbar); money columns follow the whole-dollar rule (kit/number.js). */

import { monotonePath } from '../../kit/curve.js';
import { h, svgNode, tooltip, numText } from '../../kit.js';
import { hbar, BAR } from '../../kit/bar.js';
import { wholeColumn, columnText } from '../../kit/number.js';
import { pointName } from '../../kit/ember.js';
import { fmtValue, NONE } from '../../fmt.js';
import { clientView } from '../../kit/blocks.js';
import { APP_NAME } from '../../config.js';
import { isV7 } from '../../look.js';
import { markHover } from '../../kit/hovertip.js';
import { retentionPoints, RETENTION_STEPS } from './model.js';

const r1 = n => Math.round(n * 10) / 10;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pct = v => (v == null ? NONE : fmtValue(v, 'pct'));
const ratio = v => (v == null ? NONE : numText(v, 'ratio'));
/** A money column formatter under the whole-dollar rule. */
const col = (values, cur) => { const whole = wholeColumn(values, 'money'); return v => columnText(v, 'money', { whole, cur }); };
/** The ROAS cell with the goal tick (the kit's one bar, the tick at the goal) and the word under goal. */
function roasCell(v, goal) {
  if (v == null) return h('span', { class: 'c-dash' }, NONE);
  const max = Math.max(v, goal || 0) * 1.25 || 1;
  const under = goal != null && v < goal;
  return h('span', { class: 'ac-roas' }, goal != null ? hbar({ value: v, max, kind: under ? 'miss' : 'data', height: BAR.cell, tick: goal, tickLabel: 'Goal ' + ratio(goal) }) : null,
    h('span', { class: 'num' }, ratio(v)), under ? h('span', { class: 'c-under' }, 'under') : null);
}

/* ---------- Share of ad set spend ---------- */
/** setShare({ rows (model.setShareRows), adId, set: { name, spend, roas }, goal, cur, onOpen }) */
export function setShare({ rows = [], adId, set = {}, goal = null, cur, onOpen } = {}) {
  const m = col(rows.map(r => r.spend).concat(set.spend), cur);
  const head = h('p', { class: 'ac-head' }, h('b', null, set.name || 'This ad set'), ': ' + m(set.spend) + (set.roas != null ? ', ' + ratio(set.roas) + ' ROAS' : ''));
  const list = h('div', { class: 'ac-rows ac-set', role: 'table', 'aria-label': 'Share of ad set spend' },
    h('div', { class: 'ac-r ac-th', role: 'row' }, h('span', { role: 'columnheader' }, 'Ad'), h('span', { role: 'columnheader' }, 'Share of set spend'), h('span', { class: 'r', role: 'columnheader' }, 'Spend'), h('span', { class: 'r', role: 'columnheader' }, 'Orders'), h('span', { class: 'r', role: 'columnheader' }, 'ROAS')),
    rows.map((r, i) => {
      const me = String(r.id) === String(adId);
      const name = me ? h('b', null, r.name || 'This ad') : (() => { const b = h('button', { type: 'button', class: 'cell-link' }, r.name || 'Ad'); b.addEventListener('click', () => onOpen && onOpen(r)); return b; })();
      return h('div', { class: 'ac-r' + (me ? ' me' : '') + (i >= TOP && !me ? ' ac-more' : ''), role: 'row' },
        h('span', { class: 'ac-n', role: 'cell' }, name, r.anchor ? h('span', { class: 'ac-tag' }, 'Anchor') : null),
        h('span', { class: 'ac-b', role: 'cell' }, hbar({ value: r.share || 0, max: 1, height: BAR.row, label: (r.name || 'Ad') + ' share of set spend', format: 'pct' }), h('span', { class: 'num' }, pct(r.share))),
        h('span', { class: 'r num', role: 'cell' }, m(r.spend)), h('span', { class: 'r num', role: 'cell' }, r.purchases == null ? NONE : fmtValue(r.purchases, 'count')),
        h('span', { class: 'r', role: 'cell' }, roasCell(r.roas, goal)));
    }));
  /* the top 10 by spend (this ad always shown); the rest one tap away, so a set of 50 ads stays readable */
  const more = rows.filter((r, i) => i >= TOP && String(r.id) !== String(adId)).length;
  let btn = null;
  if (more) { btn = h('button', { type: 'button', class: 'ads-more ac-all' }, 'Show all ' + rows.length + ' ads'); btn.addEventListener('click', () => { list.classList.add('open'); btn.remove(); }); }
  return h('div', { class: 'ac' }, head, list, btn);
}
const TOP = 10;

/* ---------- Sales by attribution model ---------- */
/** attrTable({ rows (model.attrRows), picked: model id, cur }) */
export function attrTable({ rows = [], picked, cur } = {}) {
  const ready = rows.filter(r => r.ready);
  const maxO = Math.max(1, ...ready.map(r => r.orders || 0));
  const ms = col(ready.map(r => r.sales), cur), mc = col(ready.map(r => r.cpa), cur);
  /* rule 2: the orders bar's track is the largest row, said once under the table */
  /* a model with no read is a team-only row in the plain words of fix 6; a client sees only the models that have numbers */
  const client = clientView();
  rows = client ? rows.filter(r => r.ready) : rows;
  const table = h('div', { class: 'ac-rows ac-attr', role: 'table', 'aria-label': 'Sales by attribution model' },
    h('div', { class: 'ac-r ac-th', role: 'row' }, h('span', { role: 'columnheader' }, 'Model'), h('span', { role: 'columnheader' }, 'Orders'), h('span', { class: 'r', role: 'columnheader' }, 'Sales'), h('span', { class: 'r', role: 'columnheader' }, 'ROAS'), h('span', { class: 'r', role: 'columnheader' }, 'CPA')),
    rows.map(r => h('div', { class: 'ac-r' + (r.id === picked ? ' me' : '') + (r.ready ? '' : ' nc'), role: 'row', 'aria-current': r.id === picked ? 'true' : null },
      h('span', { class: 'ac-n', role: 'cell' }, r.label, r.id === picked ? h('span', { class: 'ac-tag' }, 'Picked') : null),
      r.ready ? h('span', { class: 'ac-b', role: 'cell' }, hbar({ value: r.orders || 0, max: maxO, height: BAR.row, label: r.label + ' orders', format: 'count' }), h('span', { class: 'num' }, r.orders == null ? NONE : fmtValue(r.orders, 'count')))
        : h('span', { class: 'ac-b muted', role: 'cell', title: 'Team only: a part with no read yet, not an error' }, 'Not in ' + APP_NAME + ' yet'),
      h('span', { class: 'r num', role: 'cell' }, r.ready ? ms(r.sales) : ''), h('span', { class: 'r num', role: 'cell' }, r.ready ? ratio(r.roas) : ''), h('span', { class: 'r num', role: 'cell' }, r.ready ? mc(r.cpa) : ''))));
  return ready.length > 1 ? h('div', null, table, h('p', { class: 'ac-note' }, 'Order bars to the largest row.')) : table;
}

/* ---------- Spend by placement ---------- */
/** placements({ data (model.placementRows), cur }) */
export function placements({ data, cur } = {}) {
  const m = col(data.rows.map(r => r.spend), cur), mc = col(data.rows.map(r => r.cpa), cur);
  const o = data.showOrders;
  return h('div', { class: 'ac' },
    h('div', { class: 'ac-rows ac-pl' + (o ? '' : ' no-o'), role: 'table', 'aria-label': 'Spend by placement' },
      h('div', { class: 'ac-r ac-th', role: 'row' }, h('span', { role: 'columnheader' }, 'Placement'), h('span', { role: 'columnheader' }, 'Share of spend'), h('span', { class: 'r', role: 'columnheader' }, 'Spend'),
        o ? h('span', { class: 'r', role: 'columnheader' }, 'Orders (Meta)') : null, o ? h('span', { class: 'r', role: 'columnheader' }, 'CPA (Meta)') : null),
      data.rows.map((r, i) => h('div', { class: 'ac-r' + (i >= 8 ? ' ac-more' : ''), role: 'row' }, h('span', { class: 'ac-n', role: 'cell' }, r.name),
        h('span', { class: 'ac-b', role: 'cell' }, hbar({ value: r.share || 0, max: 1, height: BAR.row, label: r.name + ' share of spend', format: 'pct' }), h('span', { class: 'num' }, pct(r.share))),
        h('span', { class: 'r num', role: 'cell' }, m(r.spend)),
        o ? h('span', { class: 'r num', role: 'cell' }, r.orders == null ? NONE : fmtValue(r.orders, 'count')) : null, o ? h('span', { class: 'r num', role: 'cell' }, r.cpa == null ? h('span', { class: 'c-dash' }, 'No sales') : mc(r.cpa)) : null))),
    data.rows.length > 8 ? (() => { const b = h('button', { type: 'button', class: 'ads-more ac-all' }, 'Show all ' + data.rows.length + ' placements'); b.addEventListener('click', e => { e.currentTarget.previousElementSibling.classList.add('open'); e.currentTarget.remove(); }); return b; })() : null,
    h('p', { class: 'ac-note' }, o ? 'Orders and CPA are Meta’s count; the pixel does not split by placement.' : 'Orders by placement are hidden under 5 orders.'));
}

/* ---------- small SVG line chart (retention, CTR, frequency) ---------- */
function lineSvg({ series, labels, W = 640, H = 150, yMax, yTicks = [], yFmt, shadeFrom = null, title, endLabels = false, rule = false }) {
  const padL = 44, padR = endLabels ? 56 : 14, top = 10, bot = 22;
  const n = labels.length;
  const X = i => padL + (n < 2 ? 0 : (i / (n - 1)) * (W - padL - padR));
  const Y = v => top + (1 - v / (yMax || 1)) * (H - top - bot);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">`;
  if (shadeFrom != null && shadeFrom < n) {
    const x0 = shadeFrom > 0 ? (X(shadeFrom - 1) + X(shadeFrom)) / 2 : padL;
    /* the new look marks the last 7 days with a labeled rule, never a filled block (Cole, Dec 1: no cream) */
    s += rule ? (shadeFrom > 0 ? `<line class="ac-rule" x1="${r1(x0)}" x2="${r1(x0)}" y1="${top}" y2="${H - bot}"/><text class="ac-rule-t" x="${r1(x0) + 4}" y="${H - bot - 5}">Last 7 days</text>` : '')
      : `<rect class="ac-shade" x="${r1(x0)}" y="${top}" width="${r1(W - padR - x0)}" height="${r1(H - top - bot)}"/>`;
  }
  yTicks.forEach(t => { const y = r1(Y(t)); s += `<line class="ch-gl" x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/><text class="ch-ax" x="${padL - 6}" y="${y + 3.5}" text-anchor="end">${esc(yFmt(t))}</text>`; });
  s += `<line class="ch-base" x1="${padL}" x2="${W - padR}" y1="${H - bot + 0.5}" y2="${H - bot + 0.5}"/>`;
  series.forEach(sr => {
    const pts = sr.values.map((v, i) => (v == null ? null : [X(i), Y(v)])).filter(Boolean);
    if (rule) {
      /* the new look: an Off day (no reading) breaks the line, as the day chart does; a lone day is a dot */
      let run = [];
      const flush = () => { if (run.length > 1) s += `<path class="${sr.cls}" d="${monotonePath(run)}"/>`; else if (run.length === 1) s += `<circle class="ac-lone ${sr.cls}-dot" cx="${r1(run[0][0])}" cy="${r1(run[0][1])}" r="2.6"/>`; run = []; };
      sr.values.forEach((v, i) => { if (v == null) flush(); else run.push([X(i), Y(v)]); });
      flush();
    } else if (pts.length) s += `<path class="${sr.cls}" d="${monotonePath(pts)}"/>`;
    if (sr.dots) pts.forEach(p => { s += `<circle class="${sr.cls}-dot" cx="${r1(p[0])}" cy="${r1(p[1])}" r="2.6"/>`; });
    if (endLabels) {
      const first = sr.values.findIndex(v => v != null), last = sr.values.length - 1 - [...sr.values].reverse().findIndex(v => v != null);
      if (first >= 0) s += `<text class="ch-ax ac-end" x="${r1(X(first))}" y="${r1(Y(sr.values[first])) - 6}" text-anchor="start">${esc(yFmt(sr.values[first]))}</text>`;
      if (last > first) s += `<text class="ch-ax ac-end" x="${r1(X(last)) + 6}" y="${r1(Y(sr.values[last])) + 3.5}" text-anchor="start">${esc(yFmt(sr.values[last]))}</text>`;
    }
  });
  const every = n <= 8 ? 1 : Math.ceil(n / 7);
  labels.forEach((l, i) => { if (i % every && i !== n - 1) return; s += `<text class="ch-ax" x="${r1(X(i))}" y="${H - 6}" text-anchor="middle">${esc(l)}</text>`; });
  return svgNode(s + '</svg>');
}

/* ---------- Video retention ---------- */
/** retention({ curve, median, width }) -> node; a still image has no curve. */
export function retention({ curve, median, width = 640 } = {}) {
  const a = retentionPoints(curve);
  if (!a) return h('p', { class: 'ac-note' }, 'Still image: no video retention.');
  const b = retentionPoints(median);
  const svg = lineSvg({ title: 'Video retention: this ad against the brand median', W: width, H: 170, labels: RETENTION_STEPS, yMax: 1, yTicks: [0, 0.5, 1], yFmt: v => Math.round(v * 100) + '%',
    series: [...(b ? [{ values: b.map(p => p.value), cls: 'ac-med' }] : []), { values: a.map(p => p.value), cls: 'ac-line', dots: true }] });
  const legend = h('div', { class: 'ch-legend' }, h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw line ac-sw-line', 'aria-hidden': 'true' }), h('span', null, 'This ad')),
    b ? h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw line ac-sw-med', 'aria-hidden': 'true' }), h('span', null, 'Brand median video')) : h('span', { class: 'lg-i muted' }, 'Median needs 3 videos with views'));
  const cells = a.map((p, i) => h('span', null, h('small', null, p.label), h('b', { class: 'num' }, pct(p.value)), b && b[i] && b[i].value != null && i ? h('small', null, 'median ' + pct(b[i].value)) : null));
  return h('div', { class: 'ac' }, legend, h('div', { class: 'ac-svg' }, svg), h('div', { class: 'ac-steps' }, cells));
}

/* ---------- CTR and frequency by day ---------- */
/** ctrFrequency({ days: [{ date, ctr, frequency }], fade (model.fadeRead), words, width, rule }). rule (the new look):
    the last 7 days marked by a labeled rule instead of a shaded block. */
export function ctrFrequency({ days = [], fade = null, words = null, width = 640, rule = false } = {}) {
  if (days.length < 2) return h('p', { class: 'ac-note' }, 'Not enough days in this range to draw a line.');
  const labels = days.map(d => pointName(d.date));
  const shadeFrom = fade ? days.findIndex(d => d.date >= fade.from) : null;
  const ctrMax = Math.max(1e-6, ...days.map(d => d.ctr || 0)) * 1.2, fMax = Math.max(1, ...days.map(d => d.frequency || 0)) * 1.15;
  const p1 = lineSvg({ title: 'CTR by day', W: width, H: 130, labels, yMax: ctrMax, yTicks: [ctrMax / 1.2 / 2, ctrMax / 1.2], yFmt: v => fmtValue(v, 'pct'), shadeFrom: shadeFrom >= 0 ? shadeFrom : null, endLabels: true, rule,
    series: [{ values: days.map(d => d.ctr), cls: 'ac-line' }] });
  const p2 = lineSvg({ title: 'Frequency by day', W: width, H: 130, labels, yMax: fMax, yTicks: [fMax / 1.15 / 2, fMax / 1.15], yFmt: v => (+v).toFixed(2), shadeFrom: shadeFrom >= 0 ? shadeFrom : null, endLabels: true, rule,
    series: [{ values: days.map(d => d.frequency), cls: 'ac-line2' }] });
  return h('div', { class: 'ac' },
    h('div', { class: 'ac-panel' }, h('span', { class: 'ac-pt' }, 'CTR (link)'), h('div', { class: 'ac-svg' }, p1)),
    h('div', { class: 'ac-panel' }, h('span', { class: 'ac-pt' }, 'Frequency'), h('div', { class: 'ac-svg' }, p2)),
    h('p', { class: 'ac-note' }, fade ? h('span', null, rule ? null : 'Last 7 days shaded. ', words ? h('b', null, words) : null, ', last 7 days against the 7 before.') : 'The fading read needs 14 days of this ad.'));
}

/* ---------- Ad timeline ---------- */
/** timeline({ spans, changes: [{ at, actor, summary }], from, to, tz, onPick }) */
export function timeline({ spans = [], changes = [], from, to, tz, logRead = true } = {}) {
  if (!from || !to) return h('p', { class: 'ac-note' }, 'No days with spend.');
  const t0 = Date.parse(from + 'T00:00:00Z'), t1 = Date.parse(to + 'T00:00:00Z') + 864e5;
  const span = Math.max(864e5, t1 - t0);
  const pos = t => Math.max(0, Math.min(100, ((t - t0) / span) * 100));
  const dayT = d => Date.parse(d + 'T00:00:00Z');
  const localDay = at => { try { return new Date(at).toLocaleDateString('en-CA', { timeZone: tz || undefined }); } catch { return String(at).slice(0, 10); } };
  const when = at => { try { return new Date(at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: tz || undefined }); } catch { return ''; } };
  const detail = h('p', { class: 'ac-note ac-pick', 'aria-live': 'polite' }, changes.length ? 'Pick a mark to read the change.' : logRead ? 'No changes logged for this ad.' : '');
  const onRow = h('div', { class: 'tl-row' }, h('span', { class: 'tl-l' }, 'On'),
    h('div', { class: 'tl-track' }, spans.map(s => { const el = h('b', { class: 'bk bk-data tl-span', style: { left: pos(dayT(s.from)) + '%', width: Math.max(0.6, pos(dayT(s.to) + 864e5) - pos(dayT(s.from))) + '%' } });
      const spanTitle = pointName(s.from) + (s.to !== s.from ? ' to ' + pointName(s.to) : ''), spanDays = s.days + (s.days === 1 ? ' day' : ' days') + ' with spend';
      /* the new look: the one shared box, at once, beside the span (kit/hovertip.js); the old look keeps its tooltip */
      if (isV7()) markHover(el, () => ({ title: spanTitle, rows: [], notes: [spanDays] }));
      else tooltip(el, () => [h('b', null, spanTitle), h('span', null, spanDays)]);
      return el; })));
  const marks = changes.map(c => {
    const d = localDay(c.at);
    const b = h('button', { type: 'button', class: 'tl-mk', style: { left: pos(dayT(d) + 432e5) + '%' }, 'aria-label': when(c.at) + ': ' + (c.summary || 'Change') });
    const show = () => { detail.replaceChildren(h('b', null, when(c.at)), ' ' + (c.summary || 'Change') + (c.actor ? ', by ' + c.actor : '')); };
    b.addEventListener('click', show); b.addEventListener('focus', show);
    if (isV7()) markHover(b, () => ({ title: when(c.at), rows: [], notes: [c.summary || 'Change'] }));
    else tooltip(b, () => [h('b', null, when(c.at)), h('span', null, c.summary || 'Change')]);
    return b;
  });
  const labels = h('ol', { class: 'tl-list' }, changes.slice(0, 8).map(c => h('li', null, h('span', { class: 'num' }, pointName(localDay(c.at))), ' ' + (c.summary || 'Change'))));
  const chRow = h('div', { class: 'tl-row' }, h('span', { class: 'tl-l' }, 'Changes'), h('div', { class: 'tl-track tl-ch' }, marks));
  const axis = h('div', { class: 'tl-axis' }, h('span', null, pointName(from)), h('span', null, pointName(to)));
  return h('div', { class: 'ac tl' }, onRow, chRow, axis, detail, changes.length ? labels : null);
}
