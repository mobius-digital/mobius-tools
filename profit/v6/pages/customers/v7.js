/* Customers, v7 look (Cole's Dec 1 walkthrough). Drawn by pages/customers/value.js when html[data-look="v7"] is on.
   Benchmarks: Wellcopy / Lifetimely "time between orders" (repeat timing), Peel (LTV by cohort grid, audience
   overlap Venn), Triple Whale (cohorts with payback).

   Top to bottom, every block saying the window it uses in its head (Cole: "unclear what window it uses"):
     tiles        90-day LTV, cost to win a customer, LTV / cost, repeat rate
     worth        what a customer is worth over time against what one costs to win (and payback, with product costs)
     timing       days to the 2nd, 3rd and 4th order, side by side, one scale, the median on each
     overlap      a Venn of the two biggest ad channels: orders only one touched, orders both touched (the range)
     cohorts      the cohort grid: sales per customer by month since the first order, shaded, payback outlined
   Numbers come from metrics.js shapers and the /api/customers answer; nothing is worked out beyond shares. */

import { h, addStyles, svgNode, empty } from '../../kit.js';
import { numText } from '../../kit/number.js';
import * as M from '../../metrics.js';
import { sized, niceMax, hoverLayer, esc, linesChart, V7_CSS } from '../metric/v7.js';
import { monthName } from './model.js';
import { sourceLogo } from '../../icons.js';

const okN = v => v != null && v !== '' && isFinite(+v);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const longDate = d => (d && /^\d{4}-\d{2}-\d{2}/.test(d) ? MON[+d.slice(5, 7) - 1] + ' ' + +d.slice(8, 10) + ', ' + d.slice(0, 4) : '');
const binLabel = b => (b.to == null ? b.from + '+' : b.from + '-' + b.to);
const ORD = { 2: '2nd order', 3: '3rd order', 4: '4th order' };
const CH = { meta: 'Meta', google: 'Google', tiktok: 'TikTok', pinterest: 'Pinterest' };
const chId = name => { const n = String(name || '').toLowerCase(); return Object.keys(CH).find(k => n.includes(k)) || null; };

function sec(title, when, ...kids) {
  return h('section', { class: 'cv-sec' }, h('header', { class: 'cv-h' }, h('h2', null, title), when ? h('span', { class: 'cv-when' }, when) : null), ...kids);
}
function tile(label, value, line, tone) {
  return h('div', { class: 'cv-tile' + (tone ? ' ' + tone : '') }, h('span', { class: 'cv-tl' }, label), h('b', { class: 'cv-tv num' }, value), h('span', { class: 'cv-ts' }, line));
}

/** render(el, ctx, d, { cur }) -> appends the page. d: { answer, cost, paths } from value.js load(). */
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

  /* the tiles */
  const t = tiles;
  const ratioTone = okN(t.ratio.value) ? (t.ratio.value >= 1 ? 'good' : 'bad') : null;
  page.append(h('div', { class: 'cv-tiles' },
    tile('90-day LTV', okN(t.ltv.value) ? numText(t.ltv.value, 'money', { cur }) : 'Not in yet', 'Sales per customer in their first 90 days'),
    tile('Cost to win a customer', okN(t.cost.value) ? numText(t.cost.value, 'money', { cur }) : 'Not in yet', 'Ad spend over new customers, last 90 days'),
    tile('LTV / cost', okN(t.ratio.value) ? numText(t.ratio.value, 'ratio') : 'Not in yet', okN(t.ratio.value) ? (t.ratio.value >= 1 ? 'A customer pays back their cost in 90 days' : 'Not paid back in 90 days') : (t.ratio.stateNote || ''), ratioTone),
    tile('Repeat rate', okN(t.repeat.value) ? numText(t.repeat.value, 'pct') : 'Not in yet', 'Customers who ordered 2 or more times')));

  /* worth vs cost */
  if (curve.points.length > 1) {
    const pts = curve.points;
    const labels = pts.map(p => 'Day ' + p.days);
    const cost = curve.cost;
    const payback = curve.payback === 'first_order' ? 'The first order already pays back the cost to win, after product cost.'
      : curve.payback === 'about' ? `Paid back in about ${curve.paybackDays} days, after product cost.`
      : curve.payback === 'never' ? 'Not paid back within a year, after product cost.'
      : curve.margin == null ? 'Add product costs in Brand settings to see when a customer pays back.' : '';
    const chart = linesChart({ cur: pts.map(p => p.ltv), prev: curve.margin != null ? pts.map(p => p.afterCost) : null, prevSolid: true, labels, format: 'money', goal: cost, goalLabel: 'Cost to win',
      names: { cur: 'Sales per customer' }, height: 260, fill: true,
      tipTitle: i => ({ title: labels[i] + (pts[i].customers != null ? ', ' + numText(pts[i].customers, 'count') + ' customers' : ''), lines: [{ cls: 'cur', label: 'Sales per customer', value: numText(pts[i].ltv, 'money', { cur }) },
        curve.margin != null ? { cls: 'aft', label: 'After product cost', value: numText(pts[i].afterCost, 'money', { cur }) } : null].filter(Boolean),
        note: cost != null && okN(pts[i].ltv) ? (pts[i].ltv >= cost ? numText(pts[i].ltv / cost, 'ratio') + ' the cost to win' : 'Under the cost to win') : null }) });
    page.append(sec('What a customer is worth over time', allHist,
      h('div', { class: 'cv-lg' }, h('span', null, h('i', { class: 'sw cur' }), 'Sales per customer'), curve.margin != null ? h('span', null, h('i', { class: 'sw aft' }), 'After product cost') : null, cost != null ? h('span', null, h('i', { class: 'sw dash' }), 'Cost to win a customer, last 90 days') : null),
      chart, payback ? h('p', { class: 'cv-say' }, payback) : null));
  }

  /* repeat timing, by order number */
  const byOrder = (j.gap_by_order && j.gap_by_order.length ? j.gap_by_order : [{ order: 2, median_days: j.days_to_second, customers: (j.gap_buckets || []).reduce((s, b) => s + (+b.customers || 0), 0), buckets: j.gap_buckets || [] }])
    .filter(g => g && g.buckets && g.buckets.length && g.customers > 0);
  if (byOrder.length) {
    const share = g => g.buckets.map(b => (g.customers ? (+b.customers || 0) / g.customers : 0));
    const top = niceMax(Math.max(...byOrder.flatMap(share))).top;
    const panels = byOrder.map(g => repeatPanel(g, share(g), top));
    const one = byOrder.length === 1;
    page.append(sec('How long until they buy again', allHist + ', days since the order before',
      h('div', { class: 'cv-rt' + (one ? ' one' : '') }, panels),
      one ? h('p', { class: 'cv-say muted' }, 'The 3rd and 4th order show here after the next customer data update.') : null));
  }

  /* channel overlap: a Venn of the two biggest ad channels (the range at the top) */
  const ov = d.paths ? M.overlapFrom(d.paths, mctx) : null;
  const venn = ov && ov.state === 'ok' ? vennBlock(ov) : null;
  if (venn) page.append(sec('Which ad channels reached the same buyers', (ctx.win.label ? ctx.win.label + ', ' : '') + (ctx.win.dates || '') + ', orders with a paid ad click', venn));

  /* the cohort grid */
  const grid = cohortGrid(j.cohorts || [], cur);
  if (grid) page.append(sec('Sales per customer, by first order month', allHist + '. Each row is the customers whose first order was that month', grid));

  el.append(page);
}

/* one order number's timing: % of those customers in each bin, the median as the headline, one scale for all three */
function repeatPanel(g, shares, top) {
  const n = shares.length, labels = g.buckets.map(binLabel);
  const med = okN(g.median_days) ? Math.round(+g.median_days) : null;
  const medBin = med == null ? -1 : g.buckets.findIndex(b => med >= b.from && (b.to == null || med <= b.to));
  const H = 190, L = 8, R = 8, T = 22, B = 28;
  const draw = W => {
    const pw = W - L - R, ph = H - T - B, slot = pw / n, bw = Math.min(30, slot * 0.66);
    const y = v => T + ph - (v / top) * ph;
    let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(ORD[g.order] || 'Order ' + g.order)}: days since the order before">`;
    s += `<line class="v7c-g base" x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}"/>`;
    shares.forEach((v, i) => {
      const cx = L + slot * i + slot / 2, hh = Math.max(v > 0 ? 2 : 0, (v / top) * ph);
      if (hh) { const x = cx - bw / 2, yy = y(0) - hh, r = Math.min(4, bw / 2, hh); s += `<path class="cv-bar${i === medBin ? ' med' : ''}" data-i="${i}" d="M${x},${yy + hh}V${yy + r}Q${x},${yy} ${x + r},${yy}H${x + bw - r}Q${x + bw},${yy} ${x + bw},${yy + r}V${yy + hh}Z"/>`; }
      if (v >= 0.005) s += `<text class="cv-bv" x="${cx}" y="${y(v) - 6}" text-anchor="middle">${Math.round(v * 100)}%</text>`;
      s += `<text class="v7c-ax" x="${cx}" y="${H - 10}" text-anchor="middle">${esc(labels[i])}</text>`;
    });
    return s + '</svg>';
  };
  const chart = sized(draw, { height: H, hover: (box, svg, tip, W) => {
    const slot = (W - L - R) / n;
    hoverLayer(box, svg, tip, { n, x: i => L + slot * i + slot / 2, plotTop: T, plotBottom: H - B, rows: i => ({ title: labels[i] + ' days', lines: [{ cls: 'cur', label: 'Customers', value: numText(+g.buckets[i].customers || 0, 'count') }],
      note: Math.round(shares[i] * 100) + '% of ' + (ORD[g.order] || 'these') + 's came this long after the order before' }) });
  } });
  return h('div', { class: 'cv-rp' }, h('div', { class: 'cv-rph' }, h('span', null, ORD[g.order] || 'Order ' + g.order), h('span', { class: 'muted' }, numText(g.customers, 'count') + ' customers')),
    h('div', { class: 'cv-rpm' }, med != null ? [h('b', { class: 'num' }, String(med)), h('span', null, med === 1 ? ' day, median' : ' days, median')] : h('span', { class: 'muted' }, 'No median yet')),
    chart, h('span', { class: 'cv-axl' }, 'Days since the order before'));
}

/* the Venn: two circles sized by orders touched, overlapping by the orders both touched (area-true by bisection) */
function vennBlock(ov) {
  const { labels, counts } = ov.matrixPct || {};
  if (!labels || labels.length < 2) return null;
  const order = labels.map((l, i) => i).sort((a, b) => (counts[b][b] || 0) - (counts[a][a] || 0));
  const [a, b] = order;
  const nA = counts[a][a] || 0, nB = counts[b][b] || 0, both = Math.min(counts[a][b] || 0, nA, nB);
  if (!nA || !nB) return null;
  const S = 120 / Math.sqrt(Math.max(nA, nB));
  const rA = Math.sqrt(nA) * S, rB = Math.sqrt(nB) * S;
  const lens = (d) => { if (d >= rA + rB) return 0; if (d <= Math.abs(rA - rB)) return Math.PI * Math.min(rA, rB) ** 2;
    const x = (d * d + rA * rA - rB * rB) / (2 * d * rA), y = (d * d + rB * rB - rA * rA) / (2 * d * rB);
    return rA * rA * Math.acos(Math.max(-1, Math.min(1, x))) + rB * rB * Math.acos(Math.max(-1, Math.min(1, y))) - 0.5 * Math.sqrt(Math.max(0, (-d + rA + rB) * (d + rA - rB) * (d - rA + rB) * (d + rA + rB))); };
  const want = both * S * S * Math.PI;
  let lo = Math.abs(rA - rB), hi = rA + rB;
  for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (lens(mid) > want) lo = mid; else hi = mid; }
  const dist = (lo + hi) / 2;
  const W = Math.max(360, rA + rB + dist + 40), H = Math.max(rA, rB) * 2 + 24;
  const cxA = 20 + rA, cxB = cxA + dist, cy = H / 2;
  const nameA = CH[chId(labels[a])] || labels[a], nameB = CH[chId(labels[b])] || labels[b];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px" role="img" aria-label="${esc(nameA)} and ${esc(nameB)} overlap">
    <circle class="cv-va" cx="${cxA}" cy="${cy}" r="${rA}"/><circle class="cv-vb" cx="${cxB}" cy="${cy}" r="${rB}"/></svg>`;
  const pct = (x, n) => (n ? Math.round((x / n) * 100) + '%' : '');
  const logo = id => { const n = id ? svgNode(sourceLogo(id, 16)) : null; if (n) n.setAttribute('aria-hidden', 'true'); return n; };
  const stat = (cls, title, n, sub) => h('div', { class: 'cv-vs ' + cls }, h('span', { class: 'cv-vk' }, title), h('b', { class: 'num' }, numText(n, 'count')), h('span', { class: 'muted' }, sub));
  const others = order.slice(2).filter(i => (counts[i][i] || 0) > 0).map(i => h('li', null, logo(chId(labels[i])), h('span', null, CH[chId(labels[i])] || labels[i]),
    h('span', { class: 'muted' }, numText(counts[i][i], 'count') + ' orders, ' + numText(Math.min(counts[i][a] || 0, counts[i][i]), 'count') + ' also ' + nameA + ', ' + numText(Math.min(counts[i][b] || 0, counts[i][i]), 'count') + ' also ' + nameB)));
  return h('div', { class: 'cv-venn' },
    h('div', { class: 'cv-vpic' }, svgNode(svg)),
    h('div', { class: 'cv-vside' },
      stat('a', nameA + ' only', nA - both, pct(nA - both, nA) + ' of ' + nameA + ' orders'),
      stat('ab', 'Both', both, 'Each channel claims these. ' + pct(both, nA + nB - both) + ' of orders with an ad click'),
      stat('b', nameB + ' only', nB - both, pct(nB - both, nB) + ' of ' + nameB + ' orders'),
      ov.doublePct != null && ov.doublePct > 0 ? h('p', { class: 'cv-say' }, 'Added up, the channels claim ' + Math.round(ov.doublePct * 100) + '% more orders than happened.') : null,
      others.length ? h('ul', { class: 'cv-vo' }, others) : null));
}

/* the cohort grid: months since first order across, cumulative sales per customer, shaded; outlined once paid back */
function cohortGrid(cohorts, cur) {
  const rows = cohorts.filter(c => c && c.customers > 0).slice(-12);
  if (!rows.length) return null;
  const hasMonths = rows.some(r => Array.isArray(r.ltv_by_month) && r.ltv_by_month.some(okN));
  const cols = hasMonths ? Array.from({ length: 12 }, (_, i) => ({ id: i, label: 'Month ' + (i + 1), get: r => (r.ltv_by_month || [])[i] }))
    : [{ id: 'ltv_90', label: 'Day 90', get: r => r.ltv_90 }, { id: 'ltv_365', label: 'Day 365', get: r => r.ltv_365 }, { id: 'ltv_now', label: 'So far', get: r => r.ltv_now }];
  const vals = rows.flatMap(r => cols.map(c => c.get(r))).filter(okN).map(Number);
  if (!vals.length) return null;
  const lo = Math.min(...vals), hi = Math.max(...vals);
  const shade = v => { const t = hi > lo ? (v - lo) / (hi - lo) : 0.5; return `color-mix(in oklab, var(--data) ${Math.round(8 + t * 72)}%, var(--surface))`; };
  const ink = v => ((hi > lo ? (v - lo) / (hi - lo) : 0.5) > 0.62 ? 'var(--on-brand)' : 'var(--ink)');
  const head = h('tr', null, h('th', { class: 'l' }, 'First order'), h('th', null, 'Customers'), h('th', null, 'Cost to win'), cols.map(c => h('th', null, c.label)));
  const body = rows.slice().reverse().map(r => h('tr', null,
    h('th', { class: 'l', scope: 'row' }, monthName(r.month)),
    h('td', { class: 'num' }, numText(r.customers, 'count')),
    h('td', { class: 'num' }, okN(r.cac) ? numText(r.cac, 'money', { cur }) : ''),
    cols.map(c => { const v = c.get(r); if (!okN(v)) return h('td', { class: 'cv-e' });
      const paid = okN(r.cac) && +v >= +r.cac;
      return h('td', { class: 'cv-c num' + (paid ? ' paid' : ''), style: { background: shade(+v), color: ink(+v) }, title: monthName(r.month) + ', ' + c.label + ': ' + numText(v, 'money', { cur }) + ' per customer' + (paid ? ', paid back' : '') }, numText(v, 'money_precise', { cur }).replace(/\.\d+$/, '')); })));
  return h('div', { class: 'cv-grid' },
    h('div', { class: 'cv-gwrap' }, h('table', { class: 'cv-gt' }, h('thead', null, head), h('tbody', null, body))),
    h('div', { class: 'cv-lg' }, h('span', null, h('i', { class: 'sw ramp' }), 'Darker = more sales per customer'), h('span', null, h('i', { class: 'sw paid' }), 'Outlined = paid back the cost to win'),
      hasMonths ? h('span', null, 'Blank = the cohort is not that old yet') : null));
}

const CSS = `
.cv { display: grid; gap: 20px; }
.cv-tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
.cv-tile { display: grid; gap: 6px; padding: 18px 20px; border-radius: var(--r-card); background: var(--surface); box-shadow: var(--sh-1); min-width: 0; }
.cv-tl { font-size: 12.5px; color: var(--muted); font-weight: 500; }
.cv-tv { font-family: 'Bricolage Grotesque', inherit; font-size: 32px; line-height: 1.05; font-weight: 600; letter-spacing: -.015em; color: var(--data); }
.cv-tile.good .cv-tv { color: var(--good); } .cv-tile.bad .cv-tv { color: var(--bad); }
.cv-ts { font-size: 12.5px; color: var(--ink-2); }
.cv-sec { display: grid; gap: 14px; padding: 22px 24px 20px; border-radius: var(--r-card); background: var(--surface); box-shadow: var(--sh-1); min-width: 0; }
.cv-h { display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 14px; }
.cv-h h2 { margin: 0; font-size: 16px; font-weight: 650; color: var(--ink); letter-spacing: -.005em; }
.cv-when { font-size: 12.5px; color: var(--muted); }
.cv-say { margin: 0; font-size: 13px; color: var(--ink-2); }
.cv-say.muted, .cv .muted { color: var(--muted); }
.cv-lg { display: flex; flex-wrap: wrap; gap: 8px 18px; font-size: 12px; color: var(--muted); }
.cv-lg span { display: inline-flex; align-items: center; gap: 6px; }
.sw.aft { background: var(--data-2); }
.sw.dash { height: 0; width: 14px; border-radius: 0; border-top: 2px dashed var(--ink-2); }
.sw.ramp { background: linear-gradient(90deg, color-mix(in oklab, var(--data) 10%, var(--surface)), var(--data)); width: 22px; }
.sw.paid { background: var(--surface); box-shadow: inset 0 0 0 2px var(--ink); }
.v7c-l .sw.aft { background: var(--data-2); }
.cv-rt { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.cv-rt.one { grid-template-columns: minmax(0, 1fr); max-width: 560px; }
.cv-rp { display: grid; gap: 4px; padding: 16px 16px 10px; border-radius: 14px; box-shadow: inset 0 0 0 1px var(--line); min-width: 0; }
.cv-rph { display: flex; justify-content: space-between; gap: 8px; font-size: 12.5px; font-weight: 600; color: var(--ink); }
.cv-rph .muted { font-weight: 400; }
.cv-rpm { display: flex; align-items: baseline; gap: 2px; margin-bottom: 4px; font-size: 13px; color: var(--ink-2); }
.cv-rpm b { font-family: 'Bricolage Grotesque', inherit; font-size: 30px; font-weight: 600; color: var(--data); letter-spacing: -.01em; margin-right: 4px; }
.cv-bar { fill: color-mix(in oklab, var(--data) 45%, var(--surface)); transition: opacity 120ms ease; }
.cv-bar.med { fill: var(--data); }
.cv-bv { fill: var(--ink-2); font-size: 10.5px; font-weight: 600; font-variant-numeric: tabular-nums; }
.cv-axl { font-size: 11px; color: var(--muted); text-align: center; }
.cv-venn { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: 24px; align-items: center; }
.cv-vpic { display: grid; place-items: center; }
.cv-va { fill: color-mix(in oklab, var(--src-meta) 22%, transparent); stroke: var(--src-meta); stroke-width: 1.5; }
.cv-vb { fill: color-mix(in oklab, var(--src-google) 22%, transparent); stroke: var(--src-google); stroke-width: 1.5; }
.cv-vside { display: grid; gap: 10px; }
.cv-vs { display: grid; grid-template-columns: 1fr auto; gap: 2px 12px; padding: 12px 14px; border-radius: 12px; box-shadow: inset 0 0 0 1px var(--line); }
.cv-vs .cv-vk { font-size: 12.5px; font-weight: 600; color: var(--ink); display: inline-flex; align-items: center; gap: 8px; }
.cv-vs .cv-vk::before { content: ''; width: 10px; height: 10px; border-radius: 3px; }
.cv-vs.a .cv-vk::before { background: var(--src-meta); }
.cv-vs.b .cv-vk::before { background: var(--src-google); }
.cv-vs.ab .cv-vk::before { background: linear-gradient(90deg, var(--src-meta) 50%, var(--src-google) 50%); }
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
.cv-gt td.cv-c.paid { box-shadow: inset 0 0 0 1.5px var(--ink); }
.cv-gt td.cv-e { background: var(--surface-2); }
@media (max-width: 1100px) { .cv-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); } .cv-rt { grid-template-columns: minmax(0, 1fr); } .cv-venn { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 600px) { .cv-sec { padding: 16px; } .cv-tv { font-size: 26px; } .cv-tile { padding: 14px; } .cv-tiles { gap: 10px; } }
`;
