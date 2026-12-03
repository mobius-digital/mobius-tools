/* Ads > Meta and Ads > Google, the top of the page in the new look (look.js isV7). The old look never calls this:
   meta-view.js and google-view.js ask isV7() first.
     tiles   the headline tiles of Home and Store > Sales (kit/tile.js kpiTile in one even grid, no sparklines): Ad
             spend, Sales, ROAS, Orders, CPA, each with its change chip and the compare period's value under it; ROAS
             and CPA read "under goal" or "over goal" when they miss; the goal itself is the chart's dashed line
             and the table's subtitle (the new look's tile hides its foot line, so the goal words are not on the tile). The numbers are the ones the
             old look's tiles carry (the same items go in), never worked out again here.
     chart   spend and sales by day (or week or month) against the previous period: spend columns in the light
             orange, sales the orange line, the previous period's sales the gray dashed line, and the goal as the
             sales the spend would need at goal ROAS (dashed). One shared tooltip (kit/hovertip.js through
             metric/v7.js hoverLayer).
   Attribution stays where it was: spend is the platform's own, sales and ROAS are credited by the model in the top
   bar (Triple Whale unless the brand has none). Empty values read as kit/channels.js emptyWord. */

import { h, addStyles } from '../../kit.js';
import { numText } from '../../kit/number.js';
import { kpiTile } from '../../kit/tile.js';
import { emptyWord } from '../../kit/channels.js';
import { tipTitle } from '../../kit/hovertip.js';
import { sized, hoverLayer, niceMax, axisText, barPath, esc, V7_CSS } from '../metric/v7.js';

const NS = 'http://www.w3.org/2000/svg';
const okN = v => v != null && v !== '' && isFinite(+v);
const V = ':root[data-look="v7"]';

const CSS = `
${V} .ads7-top { display: grid; gap: 8px; }
${V} .ads7-tiles { display: grid; grid-template-columns: repeat(var(--tc, 5), minmax(0, 1fr)); gap: 1px; background: var(--line); border-radius: var(--r-card); overflow: hidden; box-shadow: var(--sh-1); }
${V} .ads7-tiles > .ht { background: var(--surface); padding: 14px 16px 12px; align-content: start; }
${V} .ads7-scope { margin: 0; font-size: 12px; color: var(--muted); }
${V} .ads7-lg { display: flex; flex-wrap: wrap; gap: 8px 18px; margin: 0 0 6px; font-size: 12px; color: var(--muted); }
${V} .ads7-lg span { display: inline-flex; align-items: center; gap: 6px; }
${V} .ads7-lg .sw { display: inline-block; width: 10px; height: 10px; border-radius: 3px; }
${V} .ads7-lg .sw.bar { background: var(--data-2); }
${V} .ads7-lg .sw.ln { height: 0; width: 14px; border-radius: 0; border-top: 2.25px solid var(--data); }
${V} .ads7-lg .sw.dsh { height: 0; width: 14px; border-radius: 0; border-top: 2px dashed var(--v7-cmp); }
${V} .ads7-lg .sw.gl { height: 0; width: 14px; border-radius: 0; border-top: 1.25px dashed var(--ink-2); }
${V} .v7c-spend { fill: var(--data-2); transition: opacity 120ms ease; }
${V} .v7c svg:hover .v7c-spend:not(.on) { opacity: .55; }
${V} .v7c-gp { fill: none; stroke: var(--ink-2); stroke-width: 1.25; stroke-dasharray: 4 4; }
@media (max-width: 1180px) { ${V} .ads7-tiles { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 600px) {
  ${V} .ads7-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  ${V} .ads7-tiles > .ht { padding: 10px 12px; }
  ${V} .ads7-tiles > .ht:last-child:nth-child(odd) { grid-column: 1 / -1; }
}
@media (prefers-reduced-motion: reduce) { ${V} .v7c-spend { transition: none; } }
`;
export const topStyles = () => { addStyles('mx-v7-styles', V7_CSS); addStyles('ads7-styles', CSS); };

/* the empty word for one tile: what is missing, in the words of the tables */
function noneFor(key, items, partial) {
  const by = k => (items.find(t => new RegExp('_' + k + '$').test(t.key)) || {}).value;
  const r = { spend: by('spend'), sales: by('sales') };
  if (/_spend$/.test(key)) return emptyWord('spend', r, partial) || 'No spend';
  if (/_sales$/.test(key)) return emptyWord('sales', r, partial) || 'No sales';
  if (/_roas$/.test(key)) return emptyWord('roas', r, partial) || 'No data';
  if (/_orders$|_cpa$/.test(key)) return !(okN(r.spend) && +r.spend > 0) ? 'No spend' : partial ? 'Not yet' : 'No sales';
  return 'No data';
}

/** tilesV7({ items, cur, cmpWord, scope, partial }): the headline tiles. items: the old look's tile items ({ key,
    label, logo, value, format, compare, goal, goalText, state }), so both looks print the same numbers.
    -> <section class="ads7-top"> */
export function tilesV7({ items = [], cur, cmpWord = null, scope = null, partial = false, name = 'Ads' } = {}) {
  topStyles();
  const els = items.map(t => {
    const live = !t.state || t.state === 'ok';
    const c = live && t.compare && okN(t.compare.value) ? t.compare : null;
    const cmp = c ? (c.window && c.window.dates ? c.window.dates + ' ' : 'Was ') + numText(+c.value, t.format, { cur }) : '';
    return kpiTile({ key: t.key, label: t.label, logo: t.logo, value: t.value, format: t.format, cur, state: t.state || 'ok', errorText: t.errorText,
      change: c && okN(c.deltaPct) ? +c.deltaPct : null, changeLabel: cmpWord, cmp, goal: t.goal, foot: t.goalText || '',
      none: noneFor(t.key, items, partial), trendKind: 'none', connectHref: false });
  });
  return h('section', { class: 'ads7-top', 'aria-label': name },
    h('div', { class: 'ads7-tiles', style: { '--tc': String(els.length) } }, els),
    scope ? h('p', { class: 'ads7-scope' }, scope) : null);
}

/** spendSalesV7({ rows, grain, goal, cur, cmpName, partial, height }): spend columns, the sales line, the previous
    period's sales dashed, and the sales at goal ROAS dashed. rows: model.js grainDays ({ date, spend, salesSpend,
    sales, roas, compareSales, days, full }). -> element (legend + chart) */
export function spendSalesV7({ rows = [], grain = 'day', goal = null, cur, cmpName = null, partial = false, height = 280 } = {}) {
  topStyles();
  const n = rows.length;
  const spend = rows.map(r => (okN(r.spend) ? +r.spend : null));
  const sales = rows.map(r => (okN(r.sales) ? +r.sales : null));
  const prev = rows.some(r => okN(r.compareSales)) ? rows.map(r => (okN(r.compareSales) ? +r.compareSales : null)) : null;
  /* the goal on a dollar axis: what the sales side of the spend would need to bring at goal ROAS */
  const atGoal = okN(goal) && +goal > 0 ? rows.map(r => { const base = okN(r.salesSpend) ? +r.salesSpend : null; return base == null ? null : base * +goal; }) : null;
  const all = [...spend, ...sales, ...(prev || []), ...(atGoal || [])].filter(okN).map(Number);
  const { top, step } = niceMax(Math.max(0, ...all) * 1.04);
  const L = 52, R = 8, T = 12, B = 26, H = height;
  const fmt = v => numText(v, 'money', { cur });
  const draw = W => {
    const pw = W - L - R, ph = H - T - B, slot = pw / Math.max(1, n), bw = Math.min(26, slot * 0.56);
    const x = i => L + slot * i + slot / 2, y = v => T + ph - (v / top) * ph;
    const path = a => { let d = '', pen = false; a.forEach((v, i) => { if (!okN(v)) { pen = false; return; } d += (pen ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(v).toFixed(1); pen = true; }); return d; };
    let s = `<svg xmlns="${NS}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Spend and sales by ${esc(grain)}${prev ? ', against the previous period' : ''}">`;
    for (let v = 0; v <= top + 1e-9; v += step) s += `<line class="v7c-g${v === 0 ? ' base' : ''}" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="v7c-ax" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${esc(axisText(v, 'money'))}</text>`;
    const every = Math.ceil(n / Math.max(2, Math.floor(pw / 56)));
    for (let i = 0; i < n; i++) {
      if (okN(spend[i]) && spend[i] > 0) { const hh = Math.max(1, (spend[i] / top) * ph); s += `<path class="v7c-spend" data-i="${i}" d="${barPath(x(i) - bw / 2, y(spend[i]), bw, hh)}"/>`; }
      if (i % every === 0 || i === n - 1) s += `<text class="v7c-ax" x="${x(i)}" y="${H - 8}" text-anchor="middle">${esc(tipTitle(rows[i].date, grain).replace(/ \(.*\)$/, ''))}</text>`;
    }
    if (atGoal) s += `<path class="v7c-gp" d="${path(atGoal)}"/>`;
    if (prev) s += `<path class="v7c-pl" d="${path(prev)}"/>`;
    s += `<path class="v7c-cl" d="${path(sales)}"/>`;
    for (let i = 0; i < n; i++) { if (okN(sales[i])) s += `<circle class="v7c-dot" data-i="${i}" cx="${x(i)}" cy="${y(sales[i])}" r="4"/>`; if (prev && okN(prev[i])) s += `<circle class="v7c-dot cmp" data-i="${i}" cx="${x(i)}" cy="${y(prev[i])}" r="3.5"/>`; }
    return s + '</svg>';
  };
  const rowsAt = i => {
    const r = rows[i], last = partial && i === n - 1;
    const e = { spend: r.spend, sales: r.sales };
    const roas = okN(r.roas) ? numText(+r.roas, 'ratio') : emptyWord('roas', { spend: r.salesSpend ?? r.spend, sales: r.sales }, last) || 'No data';
    return {
      title: tipTitle(r.date, grain) + (r.full === false ? ` (${r.days} days)` : ''),
      lines: [
        { cls: 'spend', label: 'Spend', value: okN(r.spend) ? fmt(+r.spend) : emptyWord('spend', e, last) || 'No spend' },
        { cls: 'cur', label: 'Sales', value: okN(r.sales) ? fmt(+r.sales) : emptyWord('sales', e, last) || 'No sales' },
        { cls: 'none', label: 'ROAS', value: roas },
        prev ? { cls: 'cmp', label: 'Sales, ' + (cmpName || 'before'), value: okN(r.compareSales) ? fmt(+r.compareSales) : 'No data' } : null,
        atGoal && okN(atGoal[i]) ? { cls: 'goal', label: 'Sales at goal ' + numText(+goal, 'ratio'), value: fmt(atGoal[i]) } : null,
      ],
      note: null,
    };
  };
  const chart = sized(draw, { height: H, hover: (box, svg, tip, W) => {
    const pw = W - L - R, ph = H - T - B, slot = pw / Math.max(1, n);
    const y = v => T + ph - (v / top) * ph;
    hoverLayer(box, svg, tip, { n, x: i => L + slot * i + slot / 2, y: i => (okN(sales[i]) ? y(sales[i]) : null), plotTop: T, plotBottom: H - B,
      sw: { spend: 'part', cur: 'line', cmp: 'dash', goal: 'goal', none: 'none' }, rows: rowsAt });
  } });
  const legend = h('div', { class: 'ads7-lg' },
    h('span', null, h('i', { class: 'sw bar' }), 'Spend'), h('span', null, h('i', { class: 'sw ln' }), 'Sales'),
    prev ? h('span', null, h('i', { class: 'sw dsh' }), 'Sales, ' + (cmpName || 'before')) : null,
    atGoal ? h('span', null, h('i', { class: 'sw gl' }), 'Sales at goal ' + numText(+goal, 'ratio')) : null);
  return h('div', { class: 'ads7-chart' }, legend, chart);
}
