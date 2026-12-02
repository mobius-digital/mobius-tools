/* Customers, v7 look (Cole's Dec 1 walkthrough). Drawn by pages/customers/value.js when html[data-look="v7"] is on.
   Benchmarks: Wellcopy / Lifetimely "time between orders" (repeat timing), Peel (LTV by cohort grid, audience
   overlap Venn), Triple Whale (cohorts with payback).

   Top to bottom, every block saying the window it uses in its head (Cole: "unclear what window it uses"):
     tiles        90-day LTV, cost to win a customer, LTV / cost, repeat rate
     worth        what a customer is worth over time (days spaced as days) against what one costs to win, payback marked
     timing       days to the 2nd, 3rd and 4th order side by side: 15 day bins, the running total, the median
     overlap      a Venn of the two biggest ad channels: orders only one touched, orders both touched (the range)
     cohorts      the cohort grid: sales per customer by month since the first order, shaded, payback month outlined
   Numbers come from metrics.js shapers and the /api/customers answer; nothing is worked out beyond shares and the
   customer-weighted average row. */

import { h, addStyles, svgNode } from '../../kit.js';
import { numText } from '../../kit/number.js';
import * as M from '../../metrics.js';
import { sized, hoverLayer, esc, linesChart, V7_CSS } from '../metric/v7.js';
import { monthName } from './model.js';
import { sourceLogo } from '../../icons.js';

const okN = v => v != null && v !== '' && isFinite(+v);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const longDate = d => (d && /^\d{4}-\d{2}-\d{2}/.test(d) ? MON[+d.slice(5, 7) - 1] + ' ' + +d.slice(8, 10) + ', ' + d.slice(0, 4) : '');
const ORD = { 2: '2nd order', 3: '3rd order', 4: '4th order' };
const CH = { meta: 'Meta', google: 'Google', tiktok: 'TikTok', pinterest: 'Pinterest' };
const chId = name => { const n = String(name || '').toLowerCase(); return Object.keys(CH).find(k => n.includes(k)) || null; };

function sec(title, when, ...kids) {
  return h('section', { class: 'cv-sec' }, h('header', { class: 'cv-h' }, h('h2', null, title), when ? h('span', { class: 'cv-when' }, when) : null), ...kids);
}
function tile(label, value, line, tone) {
  return h('div', { class: 'cv-tile' + (tone ? ' ' + tone : '') }, h('span', { class: 'cv-tl' }, label), h('b', { class: 'cv-tv num' }, value), h('span', { class: 'cv-ts' }, line));
}

/** renderV7(el, ctx, d): appends the page. d: { answer, cost, paths } from value.js load(). */
export function renderV7(el, ctx, d) {
  addStyles('mx-v7-styles', V7_CSS);
  addStyles('cv7-styles', CSS);
  const cur = (ctx.brand && ctx.brand.currency) || 'USD';
  const j = d.answer.journey;
  const mctx = { brand: ctx.brand, win: ctx.win, asOf: d.asOf };
  const tiles = M.valueTilesFrom(d.answer, d.cost, mctx);
  const curve = M.ltvCurveFrom(d.answer, tiles.cost, mctx);
  const hist = j.history || {};
  const allHist = 'All order history, ' + longDate(hist.from) + ' to ' + longDate(hist.to);
  const page = h('div', { class: 'cv' });

  /* the tiles: headline numbers in the app's data orange (Cole's one orange rule); green or red only for the one goal
     state (LTV over cost) */
  const t = tiles;
  const ratioTone = okN(t.ratio.value) ? (t.ratio.value >= 1 ? 'good' : 'bad') : null;
  page.append(h('div', { class: 'cv-tiles' },
    tile('90-day LTV', okN(t.ltv.value) ? numText(t.ltv.value, 'money', { cur }) : 'Not in yet', 'Sales per customer in their first 90 days'),
    tile('Cost to win a customer', okN(t.cost.value) ? numText(t.cost.value, 'money', { cur }) : 'Not in yet', 'Ad spend over new customers, last 90 days'),
    tile('LTV / cost', okN(t.ratio.value) ? numText(t.ratio.value, 'ratio') : 'Not in yet', okN(t.ratio.value) ? (t.ratio.value >= 1 ? 'Pays back their cost within 90 days' : 'Not paid back within 90 days') : (t.ratio.stateNote || ''), ratioTone),
    tile('Repeat rate', okN(t.repeat.value) ? numText(t.repeat.value, 'pct') : 'Not in yet', 'Customers who ordered 2 or more times')));

  /* worth vs cost: days spaced as days from the first order, the payback day marked on the chart */
  if (curve.points.filter(p => okN(p.ltv) && !p.low).length >= 1) {
    const first = okN(j.first_aov) ? +j.first_aov : null;
    /* thin points (under 30 customers old enough) and empty ones are left out, so the line ends at the last real
       point; a running total never steps down, so a later point that reads lower (fewer, different customers) is
       held at the one before it */
    const real = curve.points.filter(p => okN(p.ltv) && !p.low);
    let hold = first != null ? first : 0, holdA = first != null && curve.margin != null ? first * curve.margin : 0;
    const steady = real.map(p => { hold = Math.max(hold, +p.ltv); holdA = curve.margin != null ? Math.max(holdA, hold * curve.margin) : null; return { ...p, ltv: hold, afterCost: holdA }; });
    const pts = [...(first != null ? [{ days: 0, ltv: first, afterCost: curve.margin != null ? first * curve.margin : null, customers: null }] : []), ...steady];
    const labels = pts.map(p => (p.days === 0 ? 'First order' : 'Day ' + p.days));
    const cost = curve.cost;
    const payback = curve.payback === 'first_order' ? 'The first order already pays back the cost to win, after product cost.'
      : curve.payback === 'about' ? `After product cost, a new customer pays back what they cost to win in about ${curve.paybackDays} days.`
      : curve.payback === 'never' ? 'Not paid back within a year, after product cost.'
      : curve.margin == null ? 'Add product costs in Brand settings to see when a customer pays back.' : '';
    const marker = curve.payback === 'about' && cost != null ? { x: curve.paybackDays, y: cost, label: 'Paid back, day ' + curve.paybackDays } : null;
    const chart = linesChart({ cur: pts.map(p => p.ltv), prev: curve.margin != null ? pts.map(p => p.afterCost) : null, prevSolid: true, labels, xs: pts.map(p => p.days), format: 'money',
      goal: cost, goalLabel: 'Cost to win', names: { cur: 'Sales per customer' }, height: 280, fill: false, marker,
      tipTitle: i => ({ title: labels[i] + (pts[i].customers != null ? ', ' + numText(pts[i].customers, 'count') + ' customers' : ''), lines: [{ cls: 'cur', label: 'Sales per customer', value: numText(pts[i].ltv, 'money', { cur }) },
        curve.margin != null ? { cls: 'aft', label: 'After product cost', value: numText(pts[i].afterCost, 'money', { cur }) } : null].filter(Boolean),
        note: cost != null && okN(pts[i].ltv) ? (pts[i].ltv >= cost ? numText(pts[i].ltv / cost, 'ratio') + ' the cost to win' : 'Under the cost to win') : null }) });
    page.append(sec('What a customer is worth over time', allHist,
      h('div', { class: 'cv-lg' }, h('span', null, h('i', { class: 'sw cur' }), 'Sales per customer'), curve.margin != null ? h('span', null, h('i', { class: 'sw aft' }), 'After product cost') : null, cost != null ? h('span', null, h('i', { class: 'sw dash' }), 'Cost to win a customer, last 90 days') : null),
      chart, payback ? h('p', { class: 'cv-say' }, payback) : null));
  }

  /* when they buy again: plain counts in five ranges, one card per order number, a sentence on top (Cole: "Most
     people who buy again do it 31 to 60 days later"). No percentages, no medians. */
  const byOrder = (j.gap_by_order && j.gap_by_order.length ? j.gap_by_order : [{ order: 2, customers: (j.gap_buckets || []).reduce((s2, x) => s2 + (+x.customers || 0), 0), buckets: j.gap_buckets || [] }])
    .filter(g => g && g.buckets && g.buckets.length && g.customers > 0);
  if (byOrder.length) {
    const one = byOrder.length === 1;
    page.append(sec('When customers buy again', allHist,
      h('div', { class: 'cv-rt' + (one ? ' one' : '') }, byOrder.map(g => againCard(g))),
      one ? h('p', { class: 'cv-say muted' }, 'The 3rd and 4th order show here after the next customer data update.') : null));
  }

  /* which ads buyers clicked: the order paths ranked with plain counts, the way Triple Whale's Customer Journey lists
     them (Triple Whale and Peel do not use a Venn for channels; this reads faster) */
  const ov = d.paths ? M.overlapFrom(d.paths, mctx) : null;
  const paths = ov && ov.state === 'ok' ? pathList(ov) : null;
  /* the Venn first (Triple Whale's Channel Overlap), the ranked paths under it */
  const venn = d.paths ? vennPicker(d.paths, cur) : null;
  if (venn) page.append(sec('Which ad channels reached the same buyers', (ctx.win.label ? ctx.win.label + ', ' : '') + (ctx.win.dates || '') + ', orders with an ad click', venn));
  if (paths) page.append(sec('Which ads buyers clicked before they ordered', (ctx.win.label ? ctx.win.label + ', ' : '') + (ctx.win.dates || '') + ', orders with an ad click', paths));

  /* the cohort grid */
  const grid = cohortGrid(j.cohorts || [], cur);
  if (grid) page.append(sec('Sales per customer, by first order month', grid.dataset.range + '. Each row is the customers whose first order was that month (30 or more)', grid));

  el.append(page);
}

/* five plain ranges, whatever bins the server sent (15 day bins, or the older 7 / 30 / 60 / 90 / 180 / 365 ones) */
const RANGES = [
  { from: 0, to: 30, label: 'Within a month' },
  { from: 31, to: 60, label: '1 to 2 months' },
  { from: 61, to: 90, label: '2 to 3 months' },
  { from: 91, to: 180, label: '3 to 6 months' },
  { from: 181, to: null, label: 'Over 6 months' },
];
const WORDS = { 'Within a month': 'within a month', '1 to 2 months': '1 to 2 months later', '2 to 3 months': '2 to 3 months later', '3 to 6 months': '3 to 6 months later', 'Over 6 months': 'over 6 months later' };
/** A bin goes to the range its middle day falls in. */
function rangesOf(buckets) {
  const out = RANGES.map(r => ({ ...r, n: 0 }));
  for (const bk of buckets || []) {
    const mid = bk.to == null ? bk.from + 1 : (bk.from + bk.to) / 2;
    const r = out.find(x => mid >= x.from - 0.5 && (x.to == null || mid <= x.to + 0.5)) || out[out.length - 1];
    r.n += +bk.customers || 0;
  }
  return out;
}
/* one order number: "Most people who place a 2nd order do it within a month", then five rows with counts */
function againCard(g) {
  const rows = rangesOf(g.buckets);
  const total = rows.reduce((t, r) => t + r.n, 0);
  const top = rows.reduce((m, r) => (r.n > m.n ? r : m), rows[0]);
  const max = Math.max(1, ...rows.map(r => r.n));
  const nth = ORD[g.order] || 'order ' + g.order;
  return h('div', { class: 'cv-ag' },
    h('div', { class: 'cv-ag-h' }, h('span', null, nth[0].toUpperCase() + nth.slice(1)), h('span', { class: 'muted' }, numText(total, 'count') + ' people')),
    h('p', { class: 'cv-ag-say' }, 'The biggest group places its ' + nth + ' ', h('b', null, WORDS[top.label]), ' (' + numText(top.n, 'count') + ' of ' + numText(total, 'count') + ' people).'),
    h('div', { class: 'cv-ag-rows', role: 'list' }, rows.map(r => h('div', { class: 'cv-ag-r' + (r === top ? ' is-top' : ''), role: 'listitem' },
      h('span', { class: 'cv-ag-l' }, r.label),
      h('span', { class: 'cv-ag-t' }, h('i', { style: { width: Math.max(r.n ? 2 : 0, (r.n / max) * 100) + '%' } })),
      h('b', { class: 'num' }, numText(r.n, 'count'))))));
}

/* the order paths, ranked: only one ad channel, two together, and the rest; counts of orders, biggest first */
function pathList(ov) {
  const { labels, counts } = ov.matrixPct || {};
  if (!labels || !labels.length) return null;
  const name = i => CH[chId(labels[i])] || labels[i];
  const id = i => chId(labels[i]);
  const n = labels.length;
  const rows = [];
  for (let i = 0; i < n; i++) {
    const touched = counts[i][i] || 0;
    let shared = 0;
    for (let k = 0; k < n; k++) if (k !== i) shared += counts[i][k] || 0;
    const only = Math.max(0, touched - shared);
    if (only > 0) rows.push({ ids: [id(i)], label: name(i) + ' ads only', n: only });
  }
  for (let i = 0; i < n; i++) for (let k = i + 1; k < n; k++) {
    const both = Math.min(counts[i][k] || 0, counts[i][i] || 0, counts[k][k] || 0);
    if (both > 0) rows.push({ ids: [id(i), id(k)], label: name(i) + ' and ' + name(k), n: both, both: true });
  }
  if (!rows.length) return null;
  rows.sort((x, y) => y.n - x.n);
  const max = rows[0].n;
  const logo = cid => { const el = cid ? svgNode(sourceLogo(cid, 16)) : null; if (el) el.setAttribute('aria-hidden', 'true'); return el; };
  const top = rows[0], bothRows = rows.filter(r => r.both), bothN = bothRows.reduce((t, r) => t + r.n, 0);
  const say = [h('span', null, 'Most ad-clicked orders came from ', h('b', null, top.label.replace(' ads only', ' alone').toLowerCase().replace(/^./, c => c.toUpperCase())), ' (' + numText(top.n, 'count') + ' orders).'),
    bothN > 0 ? h('span', null, ' ' + numText(bothN, 'count') + ' orders clicked ads on two channels, and each channel counts them as its own sale.') : null];
  return h('div', { class: 'cv-pl' },
    h('p', { class: 'cv-say' }, ...say.filter(Boolean)),
    h('div', { class: 'cv-pl-rows', role: 'list' }, rows.slice(0, 8).map(r => h('div', { class: 'cv-pl-r' + (r.both ? ' both' : ''), role: 'listitem' },
      h('span', { class: 'cv-pl-l' }, h('span', { class: 'cv-pl-ic' }, ...r.ids.map(logo).filter(Boolean)), h('span', null, r.label)),
      h('span', { class: 'cv-ag-t' }, h('i', { style: { width: Math.max(2, (r.n / max) * 100) + '%' } })),
      h('b', { class: 'num' }, numText(r.n, 'count') + ' orders')))),
    ov.doublePct != null && ov.doublePct > 0 ? h('p', { class: 'cv-say muted' }, 'Added up, the ad channels claim ' + Math.round(ov.doublePct * 100) + '% more orders than really happened.') : null);
}

/* The channel overlap Venn (Triple Whale's Channel Overlap; Cole wants it back). Up to three ad channels, the ones
   that touched the most orders, as circles sized by the orders they touched (area true) and placed so each pair
   overlaps by the orders both touched. Every region carries its exact count from the paths answer's `sets` (orders
   whose paid clicks were exactly those channels); orders that touched only other channels are left out and said so.
   Hover a region: which channels, the orders and the sales. */
let VENN_ID = 0;
const VCOL = { Meta: '--src-meta', Google: '--src-google', TikTok: '--src-tiktok', Pinterest: '--src-pinterest', Snapchat: '--src-snapchat' };
function vennOverlap(paths, cur, pick) {
  const chans = (paths && paths.channels) || [];
  if (chans.length < 2) return null;
  const top = (pick && pick.length >= 2 ? chans.filter(c => pick.includes(c)) : chans).slice(0, 3);
  const k = top.length;
  /* region counts by membership mask over the top channels (bit i = top[i]) */
  const region = new Map();
  let outside = 0;
  const sets = Array.isArray(paths.sets) && paths.sets.length ? paths.sets : null;
  if (sets) {
    for (const s of sets) {
      let mask = 0;
      (s.set || []).forEach(c => { const i = top.indexOf(c); if (i >= 0) mask |= 1 << i; });
      if (!mask) { outside += +s.orders || 0; continue; }
      const r = region.get(mask) || { orders: 0, revenue: 0 };
      r.orders += +s.orders || 0; r.revenue += +s.revenue || 0; region.set(mask, r);
    }
  } else {
    /* an older answer without sets: two channels from the matrix only */
    const m = paths.matrix || [];
    const a = (m[0] || [])[0] || 0, b = (m[1] || [])[1] || 0, ab = Math.min((m[0] || [])[1] || 0, a, b);
    region.set(1, { orders: a - ab, revenue: null }); region.set(2, { orders: b - ab, revenue: null }); region.set(3, { orders: ab, revenue: null });
    top.length = 2;
  }
  const kk = top.length;
  const tot = i => [...region].filter(([m]) => m & (1 << i)).reduce((t, [, r]) => t + r.orders, 0);
  const pair = (i, j) => [...region].filter(([m]) => (m & (1 << i)) && (m & (1 << j))).reduce((t, [, r]) => t + r.orders, 0);
  const n = top.map((_, i) => tot(i));
  if (n.filter(x => x > 0).length < 2) return null;
  /* geometry in abstract units: radius = sqrt(orders); pair distance from the lens area by bisection */
  const R = n.map(x => Math.sqrt(Math.max(x, 0.0001) / Math.PI));
  const lens = (r1, r2, d) => {
    if (d >= r1 + r2) return 0;
    if (d <= Math.abs(r1 - r2)) return Math.PI * Math.min(r1, r2) ** 2;
    const a = Math.acos(Math.max(-1, Math.min(1, (d * d + r1 * r1 - r2 * r2) / (2 * d * r1)))), b = Math.acos(Math.max(-1, Math.min(1, (d * d + r2 * r2 - r1 * r1) / (2 * d * r2))));
    return r1 * r1 * a + r2 * r2 * b - 0.5 * Math.sqrt(Math.max(0, (-d + r1 + r2) * (d + r1 - r2) * (d - r1 + r2) * (d + r1 + r2)));
  };
  const dist = (i, j) => {
    const want = pair(i, j);
    let lo = Math.abs(R[i] - R[j]), hi = R[i] + R[j];
    if (want <= 0) return hi * 1.04;
    for (let t = 0; t < 60; t++) { const mid = (lo + hi) / 2; if (lens(R[i], R[j], mid) > want) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  };
  const P = [{ x: 0, y: 0 }, { x: dist(0, 1), y: 0 }];
  if (kk === 3) {
    const d02 = dist(0, 2), d12 = dist(1, 2), d01 = P[1].x;
    let cx = (d02 * d02 - d12 * d12 + d01 * d01) / (2 * d01);
    let cy2 = d02 * d02 - cx * cx;
    if (cy2 < 0) { cx = Math.max(-d02, Math.min(d02, cx)); cy2 = Math.max(0, d02 * d02 - cx * cx); }
    P.push({ x: cx, y: Math.sqrt(cy2) });
  }
  /* fit into the drawing box */
  /* three circles: a 110 wide callout column (logos + a count) is kept on the right from the start, so small parts never shrink the text */
  const Wc = 560, W = kk === 3 ? 670 : 560, H = kk === 3 ? 440 : 320, pad = 40;
  const minX = Math.min(...P.map((p, i) => p.x - R[i])), maxX = Math.max(...P.map((p, i) => p.x + R[i]));
  const minY = Math.min(...P.map((p, i) => p.y - R[i])), maxY = Math.max(...P.map((p, i) => p.y + R[i]));
  const sc = Math.min((Wc - 2 * pad) / (maxX - minX), (H - 2 * pad) / (maxY - minY));
  const C = P.map((p, i) => ({ x: pad + (p.x - minX) * sc + ((Wc - 2 * pad) - (maxX - minX) * sc) / 2, y: pad + (p.y - minY) * sc + ((H - 2 * pad) - (maxY - minY) * sc) / 2, r: R[i] * sc }));
  const maskAt = (x, y) => C.reduce((m, c, i) => ((x - c.x) ** 2 + (y - c.y) ** 2 <= c.r * c.r ? m | (1 << i) : m), 0);
  /* label spots: the middle of each region, from a grid of sample points */
  const acc = new Map();
  for (let x = 0; x < W; x += 4) for (let y = 0; y < H; y += 4) { const m = maskAt(x, y); if (!m) continue; const a = acc.get(m) || { x: 0, y: 0, n: 0 }; a.x += x; a.y += y; a.n++; acc.set(m, a); }
  const name = i => top[i];
  const regionName = m => { const inn = top.filter((_, i) => m & (1 << i)), out = top.filter((_, i) => !(m & (1 << i))); return inn.length === 1 ? inn[0] + ' only' : inn.join(' and ') + (out.length ? ', not ' + out.join(' or ') : ''); };
  /* Craft (2026-12-02, Cole: "ours looks like Canva", Triple Whale's blends): each circle is a soft radial wash of its
     channel color that multiplies where circles meet, so overlaps mix like ink; the channel's logo sits in its own part.
     A part too small for its words gets them outside, on a short leader line, so labels never sit on each other. */
  const uid = 'vg' + (++VENN_ID);
  const total = [...region.values()].reduce((t, r) => t + r.orders, 0);
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="max-width:100%;height:auto" role="img" aria-label="Orders by the ad channels they clicked: ${esc(top.join(', '))}"><defs>`;
  C.forEach((c, i) => { const v = 'var(' + (VCOL[name(i)] || '--muted') + ')';
    svg += `<radialGradient id="${uid}-${i}" cx="50%" cy="42%" r="62%"><stop offset="0%" style="stop-color:${v};stop-opacity:.18"/><stop offset="72%" style="stop-color:${v};stop-opacity:.34"/><stop offset="100%" style="stop-color:${v};stop-opacity:.50"/></radialGradient>`; });
  svg += '</defs><g class="cv-vcs">';
  C.forEach((c, i) => { svg += `<circle class="cv-vc" cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${c.r.toFixed(1)}" fill="url(#${uid}-${i})" style="--vc: var(${VCOL[name(i)] || '--muted'})"/>`; });
  svg += '</g>';
  const gx = C.reduce((t, c) => t + c.x, 0) / C.length, gy = C.reduce((t, c) => t + c.y, 0) / C.length;
  const logoAt = (id, x, y, size) => sourceLogo(id, size).replace('<svg class="src-logo"', `<svg class="src-logo cv-vlogo" x="${(x - size / 2).toFixed(1)}" y="${(y - size / 2).toFixed(1)}"`);
  const placed = [], outsideList = [];
  let extentR = W, extentL = 0;
  const clash = (x, y, w, hh) => placed.some(p => Math.abs(p.x - x) < (p.w + w) / 2 + 4 && Math.abs(p.y - y) < (p.h + hh) / 2 + 2);
  for (const [m, r] of [...region].sort((a, b) => b[1].orders - a[1].orders)) {
    const a = acc.get(m); if (!a || !r.orders) continue;
    const rx = a.x / a.n, ry = a.y / a.n, single = (m & (m - 1)) === 0, area = a.n * 16;
    const count = esc(numText(r.orders, 'count'));
    const idx = single ? Math.log2(m) : -1, lid = single ? chId(top[idx]) : null;
    const needW = single ? 78 : 40, needH = single ? (lid ? 70 : 42) : 24;
    const fits = [[-needW / 2, 0], [needW / 2, 0], [0, -needH / 2], [0, needH / 2]].every(([dx, dy]) => maskAt(rx + dx, ry + dy) === m);
    if (area >= needW * needH * 1.6 && fits && !clash(rx, ry, needW, needH)) {
      placed.push({ x: rx, y: ry, w: needW, h: needH });
      if (single && lid) svg += logoAt(lid, rx, ry - 24, 22);
      svg += `<text class="cv-vn" x="${rx.toFixed(1)}" y="${(single ? ry + (lid ? 10 : 2) : ry + 6).toFixed(1)}" text-anchor="middle">${count}</text>`;
      if (single) svg += `<text class="cv-vl" x="${rx.toFixed(1)}" y="${(ry + (lid ? 27 : 20)).toFixed(1)}" text-anchor="middle">${esc(top[idx])} only</text>`;
      continue;
    }
    outsideList.push({ m, r, rx, ry, single, idx, lid, count });
  }
  /* Parts too small for their words: a callout column beside the circles (right, or left if the right has no room),
     sorted top to bottom so leader lines never cross, each line led by the channel logo(s). */
  if (outsideList.length) {
    const right = Math.max(...C.map(c => c.x + c.r)), left = Math.min(...C.map(c => c.x - c.r));
    const midParts = outsideList.reduce((t, o) => t + o.rx, 0) / outsideList.length;
    const onRight = W - right >= 150 || midParts >= (left + right) / 2;
    const colX = onRight ? right + 30 : left - 30;
    const items = outsideList.sort((p, q) => p.ry - q.ry);
    let y = -Infinity;
    items.forEach(o => { o.ly = Math.max(o.ry, y + 20); y = o.ly; });
    const over = y - (H - 8); if (over > 0) items.forEach(o => { o.ly -= over; });
    for (const o of items) {
      const ids = top.filter((_, i) => o.m & (1 << i)).map(chId).filter(Boolean);
      const lx = colX, lw = ids.length * 16;
      svg += `<path class="cv-vlead" d="M${o.rx.toFixed(1)} ${o.ry.toFixed(1)} L${(onRight ? lx - 6 : lx + 6).toFixed(1)} ${o.ly.toFixed(1)}"/><circle class="cv-vdot" cx="${o.rx.toFixed(1)}" cy="${o.ry.toFixed(1)}" r="2.5"/>`;
      ids.forEach((id, k) => { const x = onRight ? lx + k * 16 + 7 : lx - lw + k * 16 + 7; svg += logoAt(id, x, o.ly, 13); });
      const words = o.single ? `${o.count} only` : o.count;
      const tw = words.length * 7.2 + lw + 8; extentR = Math.max(extentR, onRight ? lx + tw : lx); extentL = Math.min(extentL, onRight ? lx : lx - tw);
      svg += `<g class="cv-vcall"><title>${esc(o.single ? top[o.idx] + ' only' : top.filter((_, i) => o.m & (1 << i)).join(' and '))}: ${o.count}</title>`;
      svg += `<text class="cv-vo" x="${(onRight ? lx + lw + 4 : lx - lw - 4).toFixed(1)}" y="${(o.ly + 4).toFixed(1)}" text-anchor="${onRight ? 'start' : 'end'}">${words}</text></g>`;
    }
  }
  svg += '</svg>';
  /* the callout column can run past the circles' box: widen the picture to hold it (it scales down to fit) */
  if (extentR > W || extentL < 0) { const x0 = extentL < 0 ? Math.floor(extentL - 6) : 0, w2 = Math.ceil(Math.max(W, extentR + 6) - x0);
    svg = svg.replace(`viewBox="0 0 ${W} ${H}" width="${W}"`, `viewBox="${x0} 0 ${w2} ${H}" width="${w2}"`); }
  const pic = h('div', { class: 'cv-vpic' }, svgNode(svg));
  const tip = h('div', { class: 'v7c-tip' });
  pic.append(tip);
  const svgEl = pic.querySelector('svg');
  const hover = e => {
    const b = svgEl.getBoundingClientRect(), vb = svgEl.viewBox.baseVal; const x = vb.x + (e.clientX - b.left) * (vb.width / b.width), y = vb.y + (e.clientY - b.top) * (vb.height / b.height);
    const m = maskAt(x, y), r = m ? region.get(m) : null;
    svgEl.querySelectorAll('.cv-vc').forEach((c, i) => c.classList.toggle('on', !!(m & (1 << i))));
    svgEl.classList.toggle('hov', !!m);
    if (!r) { tip.classList.remove('on'); return; }
    tip.replaceChildren(h('b', null, regionName(m)), h('span', { class: 'v7c-l' }, h('i', { class: 'sw cur' }), h('span', null, 'Orders'), h('b', { class: 'num' }, numText(r.orders, 'count'))),
      r.revenue != null ? h('span', { class: 'v7c-l' }, h('i', { class: 'sw cmp' }), h('span', null, 'Sales'), h('b', { class: 'num' }, numText(r.revenue, 'money', { cur }))) : null,
      h('span', { class: 'v7c-n' }, Math.round((r.orders / Math.max(1, total)) * 100) + '% of the orders in the picture'));
    tip.classList.add('on');
    const pw = pic.clientWidth, tw = tip.offsetWidth, px = e.clientX - pic.getBoundingClientRect().left, py = e.clientY - pic.getBoundingClientRect().top;
    tip.style.transform = `translate(${Math.max(0, Math.min(pw - tw, px + 14))}px, ${Math.max(0, py - 10)}px)`;
  };
  svgEl.addEventListener('pointermove', hover);
  svgEl.addEventListener('pointerleave', () => { tip.classList.remove('on'); svgEl.classList.remove('hov'); svgEl.querySelectorAll('.cv-vc.on').forEach(c => c.classList.remove('on')); });
  /* the side: one line per region, biggest first, so the numbers read without the picture too */
  const rows = [...region].filter(([, r]) => r.orders > 0).sort((a, b) => b[1].orders - a[1].orders);
  const shared = rows.filter(([m]) => m & (m - 1)).reduce((t, [, r]) => t + r.orders, 0);
  const side = h('div', { class: 'cv-vside' },
    h('p', { class: 'cv-say' }, h('b', null, numText(shared, 'count') + ' of ' + numText(total, 'count')), ' orders clicked ads on more than one of these channels. Each of those channels counts the order as its own sale.'),
    h('div', { class: 'cv-ag-rows', role: 'list' }, rows.map(([m, r]) => h('div', { class: 'cv-ag-r', role: 'listitem' },
      h('span', { class: 'cv-ag-l' }, regionName(m)), h('span', { class: 'cv-ag-t' }, h('i', { style: { width: Math.max(2, (r.orders / rows[0][1].orders) * 100) + '%' } })), h('b', { class: 'num' }, numText(r.orders, 'count'))))),
    outside > 0 ? h('p', { class: 'cv-say muted' }, numText(outside, 'count') + ' more orders clicked only other ad channels and are not in the picture.') : null);
  return h('div', { class: 'cv-venn3' + (kk === 3 ? ' three' : '') }, pic, side);
}

/* the channel chips under the Venn, like Triple Whale: pick two or three channels to compare (the three that touched
   the most orders to start); the Venn redraws in place */
function vennPicker(paths, cur) {
  const chans = ((paths && paths.channels) || []).filter(c => c !== 'Other ads');
  if (chans.length < 2) return null;
  let pick = chans.slice(0, 3);
  const sets = Array.isArray(paths.sets) && paths.sets.length ? paths.sets : null;
  const totalOf = c => (sets ? sets.filter(s => (s.set || []).includes(c)).reduce((t, s) => t + (+s.orders || 0), 0) : null);
  const box = h('div', { class: 'cv-vbox' });
  const chips = h('div', { class: 'cv-vchips', role: 'group', 'aria-label': 'Channels to compare' });
  const draw = () => {
    const v = vennOverlap(paths, cur, pick);
    box.replaceChildren(...[v, chips].filter(Boolean));
    chips.replaceChildren(...chans.slice(0, 6).map(c => {
      const on = pick.includes(c);
      const id = chId(c);
      const n = totalOf(c);
      const b = h('button', { type: 'button', class: 'cv-vchip' + (on ? ' on' : ''), 'aria-pressed': String(on), style: { '--vc': 'var(' + (VCOL[c] || '--muted') + ')' } },
        id ? (() => { const n = svgNode(sourceLogo(id, 14)); n.setAttribute('aria-hidden', 'true'); return n; })() : null, h('span', null, c), n != null ? h('b', { class: 'num' }, numText(n, 'count')) : null);
      b.addEventListener('click', () => {
        if (on) { if (pick.length <= 2) return; pick = pick.filter(x => x !== c); }
        else { pick = [...pick, c]; if (pick.length > 3) pick = pick.slice(1); }
        draw();
      });
      return b;
    }));
  };
  draw();
  return box;
}

/* the cohort grid (Peel / Triple Whale style): oldest first so the triangle reads down, months since first order
   across, cumulative sales per customer shaded, the month each cohort paid back its cost to win outlined, and the
   average weighted by customers */
function cohortGrid(cohorts, cur) {
  const has = r => Array.isArray(r.ltv_by_month) && r.ltv_by_month.some(okN);
  const hasMonths = cohorts.some(has);
  const cols = hasMonths ? Array.from({ length: 12 }, (_, i) => ({ id: i, label: 'Month ' + (i + 1), get: r => (r.ltv_by_month || [])[i] }))
    : [{ id: 'ltv_90', label: 'Day 90', get: r => r.ltv_90 }, { id: 'ltv_365', label: 'Day 365', get: r => r.ltv_365 }, { id: 'ltv_now', label: 'So far', get: r => r.ltv_now }];
  const rows = cohorts.filter(c => c && c.customers >= 30 && cols.some(col => okN(col.get(c)))).slice(-12);
  if (!rows.length) return null;
  const vals = rows.flatMap(r => cols.map(c => c.get(r))).filter(okN).map(Number);
  const lo = Math.min(...vals), hi = Math.max(...vals);
  const tOf = v => (hi > lo ? (v - lo) / (hi - lo) : 0.5);
  const shade = v => `color-mix(in oklab, var(--data) ${Math.round(10 + tOf(v) * 80)}%, var(--surface))`;
  const ink = v => (tOf(v) > 0.5 ? 'var(--on-brand)' : 'var(--ink)');
  const cell = (v, extra, title) => (okN(v) ? h('td', { class: 'cv-c num' + (extra || ''), style: { background: shade(+v), color: ink(+v) }, title }, '$' + Math.round(+v).toLocaleString('en-US')) : h('td', { class: 'cv-e' }));
  const head = h('tr', null, h('th', { class: 'l' }, 'First order'), h('th', null, 'Customers'), h('th', null, 'Cost to win'), cols.map(c => h('th', null, c.label)));
  const body = rows.map(r => {
    const paidAt0 = okN(r.cac) ? cols.findIndex(c => okN(c.get(r)) && +c.get(r) >= +r.cac) : -1;
    const paidAt = hasMonths && paidAt0 === 0 ? -1 : paidAt0;
    return h('tr', null, h('th', { class: 'l', scope: 'row' }, monthName(r.month)), h('td', { class: 'num' }, numText(r.customers, 'count')), h('td', { class: 'num' }, okN(r.cac) ? numText(r.cac, 'money', { cur }) : ''),
      cols.map((c, i) => cell(c.get(r), i === paidAt ? ' paid' : '', monthName(r.month) + ', ' + c.label + ': ' + numText(c.get(r), 'money', { cur }) + ' per customer' + (i === paidAt ? ', paid back here' : ''))));
  });
  const avg = cols.map(c => { let t = 0, n = 0, k = 0; rows.forEach(r => { const v = c.get(r); if (okN(v)) { t += +v * r.customers; n += r.customers; k++; } }); return n && k >= 3 ? t / n : null; });
  let cn = 0, ct = 0;
  rows.forEach(r => { if (okN(r.cac)) { ct += +r.cac * r.customers; cn += r.customers; } });
  const foot = h('tr', { class: 'cv-avg' }, h('th', { class: 'l', scope: 'row' }, 'Average'), h('td', { class: 'num' }, numText(rows.reduce((t, r) => t + r.customers, 0), 'count')), h('td', { class: 'num' }, cn ? numText(ct / cn, 'money', { cur }) : ''),
    avg.map(v => (okN(v) ? h('td', { class: 'num' }, '$' + Math.round(v).toLocaleString('en-US')) : h('td'))));
  return h('div', { class: 'cv-grid', dataset: { range: 'First orders ' + monthName(rows[0].month) + ' to ' + monthName(rows[rows.length - 1].month) } },
    h('div', { class: 'cv-gwrap' }, h('table', { class: 'cv-gt' }, h('thead', null, head), h('tbody', null, body), h('tfoot', null, foot))),
    h('div', { class: 'cv-lg' }, h('span', null, h('i', { class: 'sw ramp' }), 'Stronger color = more sales per customer'), h('span', null, h('i', { class: 'sw paid' }), 'Outlined = the month it paid back its cost to win (blank when the first month already did)'),
      hasMonths ? h('span', null, 'Blank = not that old yet') : null));
}

const CSS = `
.cv-vbox { display: grid; gap: 14px; }
.cv-vchips { display: flex; flex-wrap: wrap; gap: 8px; }
.cv-vchip { display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 12px; border: 0; border-radius: 999px; background: var(--surface-2); color: var(--muted); font: 500 12.5px inherit; box-shadow: inset 0 0 0 1px var(--line); cursor: pointer; transition: transform 160ms var(--ease-out), background-color 160ms ease; }
.cv-vchip:active { transform: scale(.97); }
.cv-vchip.on { background: color-mix(in oklab, var(--vc) 12%, var(--surface)); color: var(--ink); box-shadow: inset 0 0 0 1.5px var(--vc); }
.cv-vchip .ic, .cv-vchip svg { width: 14px; height: 14px; }
.cv-venn3 { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 28px; align-items: center; }
.cv-venn3.three { grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); }
.cv-venn3 .cv-vpic { position: relative; display: grid; place-items: center; min-width: 0; }
.cv-venn3 .cv-vpic svg { overflow: visible; }
.cv-vcs { isolation: isolate; }
.cv-vc { stroke: color-mix(in oklab, var(--vc) 55%, transparent); stroke-width: 1; mix-blend-mode: multiply; transition: opacity 160ms ease, stroke-width 160ms ease; }
:root[data-theme="dark"] .cv-vc { mix-blend-mode: screen; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) .cv-vc { mix-blend-mode: screen; } }
svg.hov .cv-vc:not(.on) { opacity: .35; }
.cv-vc.on { stroke-width: 1.75; stroke: var(--vc); }
.cv-vlogo { pointer-events: none; }
.cv-vlead { fill: none; stroke: var(--muted); stroke-width: 1; opacity: .7; }
.cv-vdot { fill: var(--ink-2); }
.cv-vo { fill: var(--ink-2); font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; paint-order: stroke; stroke: var(--surface); stroke-width: 3px; }
.cv-vchip .num { font-weight: 650; color: var(--ink); margin-left: 2px; font-variant-numeric: tabular-nums; }
.cv-venn3 .cv-vside { display: grid; gap: 12px; }
@media (max-width: 1000px) { .cv-venn3, .cv-venn3.three { grid-template-columns: minmax(0, 1fr); } }
.cv { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; min-width: 0; }
.cv > *, .cv-sec > * { min-width: 0; }
.cv-tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
.cv-tile { display: grid; gap: 6px; padding: 18px 20px; border-radius: var(--r-card); background: var(--surface); box-shadow: var(--sh-1); min-width: 0; }
.cv-tl { font-size: 12.5px; color: var(--muted); font-weight: 500; }
.cv-tv { font-family: 'Bricolage Grotesque', inherit; font-size: 32px; line-height: 1.05; font-weight: 600; letter-spacing: -.015em; color: var(--data); }
.cv-tile.good .cv-tv { color: var(--good); } .cv-tile.bad .cv-tv { color: var(--bad); }
.cv-ts { font-size: 12.5px; color: var(--ink-2); }
.cv-sec { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; padding: 22px 24px 20px; border-radius: var(--r-card); background: var(--surface); box-shadow: var(--sh-1); min-width: 0; }
.cv-h { display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 14px; }
.cv-h h2 { margin: 0; font-size: 16px; font-weight: 650; color: var(--ink); letter-spacing: -.005em; }
.cv-when { font-size: 12.5px; color: var(--muted); }
.cv-say { margin: 0; font-size: 13px; color: var(--ink-2); }
.cv-say.muted, .cv .muted { color: var(--muted); }
.cv-lg { display: flex; flex-wrap: wrap; gap: 8px 18px; font-size: 12px; color: var(--muted); }
.cv-lg span { display: inline-flex; align-items: center; gap: 6px; }
.sw.aft, .v7c-l .sw.aft { background: var(--data-2); }
.sw.dash { height: 0; width: 14px; border-radius: 0; border-top: 2px dashed var(--ink-2); }
.sw.ramp { background: linear-gradient(90deg, color-mix(in oklab, var(--data) 10%, var(--surface)), var(--data)); width: 22px; }
.sw.paid { background: var(--surface); box-shadow: inset 0 0 0 2px var(--ink); }
.sw.bar { background: var(--data); }
.sw.cum, .v7c-l .sw.cum { background: var(--v7-cmp); border-radius: 50%; }
.sw.med { width: 0; height: 12px; border-radius: 0; border-left: 2px dashed var(--ink); }
.cv-rt { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.cv-rt.one { grid-template-columns: minmax(0, 1fr); max-width: 620px; }
.cv-rp { display: grid; gap: 4px; padding: 16px 16px 10px; border-radius: 14px; box-shadow: inset 0 0 0 1px var(--line); min-width: 0; }
.cv-rph { display: flex; justify-content: space-between; gap: 8px; font-size: 12.5px; font-weight: 600; color: var(--ink); }
.cv-rph .muted { font-weight: 400; }
.cv-rpm { display: flex; align-items: baseline; gap: 2px; margin-bottom: 4px; font-size: 13px; color: var(--ink-2); }
.cv-rpm b { font-family: 'Bricolage Grotesque', inherit; font-size: 30px; font-weight: 600; color: var(--ink); letter-spacing: -.01em; margin-right: 4px; }
.cv-bar { fill: var(--data); transition: opacity 120ms ease; }
.cv-cum { fill: none; stroke: var(--v7-cmp); stroke-width: 2; stroke-linejoin: round; }
.cv-cumd { fill: var(--surface); stroke: var(--v7-cmp); stroke-width: 2; }
.cv-med { stroke: var(--ink); stroke-width: 1.5; stroke-dasharray: 3 3; }
.cv-bv { fill: var(--ink-2); font-size: 10px; font-weight: 600; font-variant-numeric: tabular-nums; }
.cv-medt { fill: var(--ink); font-size: 11px; font-weight: 650; paint-order: stroke; stroke: var(--surface); stroke-width: 4px; }
.cv-axl { font-size: 11px; color: var(--muted); text-align: center; }
.cv-ag { display: grid; gap: 10px; padding: 16px 18px; border-radius: 14px; box-shadow: inset 0 0 0 1px var(--line); min-width: 0; align-content: start; }
.cv-ag-h { display: flex; justify-content: space-between; gap: 8px; font-size: 13px; font-weight: 650; color: var(--ink); }
.cv-ag-h .muted { font-weight: 400; }
.cv-ag-say { margin: 0; font-size: 14px; line-height: 1.45; color: var(--ink-2); text-wrap: pretty; }
.cv-ag-say b { color: var(--ink); }
.cv-ag-rows, .cv-pl-rows { display: grid; gap: 2px; }
.cv-ag-r, .cv-pl-r { display: grid; grid-template-columns: minmax(96px, 120px) 1fr auto; align-items: center; gap: 12px; padding: 7px 0; font-size: 13px; color: var(--ink-2); }
.cv-ag-r.is-top .cv-ag-l { color: var(--ink); font-weight: 650; }
.cv-ag-t { height: 10px; border-radius: 99px; background: var(--surface-3); overflow: hidden; }
.cv-ag-t i { display: block; height: 100%; border-radius: 99px; background: color-mix(in oklab, var(--data) 55%, var(--surface)); }
.cv-ag-r.is-top .cv-ag-t i, .cv-pl-r:first-child .cv-ag-t i { background: var(--data); }
.cv-ag-r b, .cv-pl-r b { color: var(--ink); font-weight: 650; text-align: right; }
.cv-pl { display: grid; gap: 12px; max-width: 860px; }
.cv-pl-r { grid-template-columns: minmax(180px, 260px) 1fr auto; }
.cv-pl-l { display: inline-flex; align-items: center; gap: 8px; min-width: 0; color: var(--ink); }
.cv-pl-ic { display: inline-flex; gap: 2px; }
.cv-pl-r.both .cv-ag-t i { background: color-mix(in oklab, var(--data) 35%, var(--surface)); }
@media (max-width: 600px) { .cv-pl-r { grid-template-columns: minmax(0, 1fr) auto; } .cv-pl-r .cv-ag-t { grid-column: 1 / -1; grid-row: 2; } }
.cv-venn { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 24px; align-items: center; }
.cv-vpic { display: grid; place-items: center; min-width: 0; }
.cv-va { fill: color-mix(in oklab, var(--src-meta) 20%, transparent); stroke: var(--src-meta); stroke-width: 1.5; }
.cv-vb { fill: color-mix(in oklab, var(--src-google) 20%, transparent); stroke: var(--src-google); stroke-width: 1.5; }
.cv-vn { fill: var(--ink); font-size: 17px; font-weight: 700; font-variant-numeric: tabular-nums; paint-order: stroke; stroke: var(--surface); stroke-width: 4px; }
.cv-vl { fill: var(--ink-2); font-size: 12px; font-weight: 600; }
.cv-vside { display: grid; gap: 10px; }
.cv-vs { display: grid; grid-template-columns: 1fr auto; gap: 2px 12px; padding: 12px 14px; border-radius: 12px; box-shadow: inset 0 0 0 1px var(--line); }
.cv-vs .cv-vk { font-size: 12.5px; font-weight: 600; color: var(--ink); display: inline-flex; align-items: center; gap: 8px; }
.cv-vs .cv-vk::before { content: ''; width: 10px; height: 10px; border-radius: 3px; }
.cv-vs.a .cv-vk::before { background: var(--src-meta); }
.cv-vs.b .cv-vk::before { background: var(--src-google); }
.cv-vs.ab .cv-vk::before { background: color-mix(in oklab, var(--src-meta) 50%, var(--src-google)); }
.cv-vs b { font-size: 20px; font-weight: 650; text-align: right; grid-row: span 2; align-self: center; }
.cv-vs .muted { font-size: 12px; }
.cv-vo { list-style: none; margin: 4px 0 0; padding: 0; display: grid; gap: 6px; font-size: 12.5px; }
.cv-vo li { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.cv-gwrap { overflow-x: auto; margin: 0 -4px; padding: 0 4px 4px; }
.cv-gt { border-collapse: separate; border-spacing: 3px; width: 100%; font-size: 12px; font-variant-numeric: tabular-nums; }
.cv-gt th { font-weight: 500; color: var(--muted); text-align: right; padding: 6px 8px; white-space: nowrap; }
.cv-gt th.l { text-align: left; color: var(--ink); font-weight: 600; position: sticky; left: 0; background: var(--surface); z-index: 1; }
.cv-gt thead th.l { color: var(--muted); font-weight: 500; }
.cv-gt td { padding: 7px 8px; text-align: right; white-space: nowrap; color: var(--ink-2); border-radius: 6px; }
.cv-gt td.cv-c { font-weight: 600; }
.cv-gt td.cv-c.paid { box-shadow: inset 0 0 0 2px var(--ink); }
.cv-gt td.cv-e { background: var(--surface-2); }
.cv-gt tfoot th, .cv-gt tfoot td { padding-top: 10px; font-weight: 650; color: var(--ink); text-align: right; box-shadow: inset 0 1px 0 var(--line-strong); border-radius: 0; }
.cv-gt tfoot th.l { text-align: left; }
@media (max-width: 1100px) { .cv-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); } .cv-rt { grid-template-columns: minmax(0, 1fr); } .cv-venn { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 600px) { .cv-sec { padding: 16px; } .cv-tv { font-size: 26px; } .cv-tile { padding: 14px; } .cv-tiles { gap: 10px; } }
`;
