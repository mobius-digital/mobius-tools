/* Home blocks in the new look (v7, look.js isV7), chart first (Cole, Dec 1 walkthrough: "tables where a chart is
   clearer"). The old look never calls any of this: index.js asks isV7() before each one. No metric is worked out
   here: the rows are metrics.js sourceRows / kit/monthpace.js paceRow outputs, the same numbers the old tables print.
     salesSplit7({ t, model, links, spendFails, partial })  Sales by channel: one split bar of store sales (100% = the
                       store), then ranked bars, a row per channel with its sales, share of the store and ROAS beside.
                       The full table stays folded under "Show the table".
     spendRank7({ t, total, fails, mer, cur })             Ad spend: ranked bars with share, the channel's ROAS beside,
                       the total and Store MER at the foot.
     paceMarkup(o) / paceChart7({ rows, day, series })     Month pace: month to date against the even pace line and
                       the plan line (store sales), ad spend as one bar to its plan with the day tick.
     adsRank7({ ads, thumb, goal })                        Top ads: ranked bars of credited sales, spend and ROAS beside.
     fold(label, node)                                     a folded table (details), closed by default.
   Hover: the one shared tooltip (kit/hovertip.js) through kit.js tooltip(..., { delay: 0 }) and chartHover. */

import { h, svgNode, addStyles, tooltip } from '../../kit.js';
import { sourceLogo } from '../../icons.js';
import { hbar, stackBar } from '../../kit/bar.js';
import { numText, wholeColumn, columnText } from '../../kit/number.js';
import { chartHover, tipTitle } from '../../kit/hovertip.js';
import { channelRows, salesByChannel, emptyWord, roasOf } from '../../kit/channels.js';
import { paceRow, paceWord, monthGone, monthPaceRows } from '../../kit/monthpace.js';
import { modelLabel } from '../../sources.js';
import { fmtValue } from '../../fmt.js';
import { cumulative } from '../../metrics.js';

const ok = v => v != null && v !== '' && isFinite(+v);
const pctText = s => Math.round(s * 100) + '%';
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const CSS = `
.h7 { display: grid; gap: var(--sp-4); min-width: 0; }
/* fixed value and side columns, so every bar track starts and ends at the same x */
.h7-rank > li { grid-template-columns: minmax(120px, 24%) minmax(0, 1fr) 112px 112px; }
.h7-v { font-variant-numeric: tabular-nums; font-size: var(--fs-13); font-weight: 600; color: var(--ink); white-space: nowrap; text-align: right; }
.h7-v small { font-weight: 400; color: var(--muted); margin-left: 4px; }
.h7-side { display: grid; justify-items: end; gap: 1px; font-size: var(--fs-12); color: var(--muted); font-variant-numeric: tabular-nums; white-space: nowrap; }
.h7-side b { font-weight: 600; color: var(--ink); font-size: var(--fs-13); }
.h7-side .h7-under { color: var(--warn); }
.h7-out .bk-nm { color: var(--muted); }
.h7-ads > li { grid-template-columns: minmax(150px, 38%) minmax(0, 1fr) 88px 132px; min-height: 44px; }
.h7-ads .bk-n { align-items: center; }
.h7-ad { display: grid; gap: 1px; min-width: 0; }
.h7-ad .bk-nm, .h7-ad small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.h7-n, .h7-n a { display: inline-flex; align-items: center; gap: var(--sp-2); min-width: 0; }
.h7-n a { color: inherit; text-decoration: none; }
.h7-lg { width: 16px; height: 16px; flex: none; display: inline-grid; place-items: center; } .h7-lg svg { display: block; } .h7-n a:hover .bk-nm { text-decoration: underline; }
.h7-th { width: 28px; height: 28px; border-radius: 6px; object-fit: cover; flex: none; display: inline-grid; place-items: center; overflow: hidden; background: var(--line); }
.h7-th img { width: 100%; height: 100%; object-fit: cover; }
.h7-foot { display: flex; flex-wrap: wrap; justify-content: space-between; gap: var(--sp-2) var(--sp-4); padding-top: var(--sp-3); box-shadow: inset 0 1px 0 var(--line); font-size: var(--fs-13); }
.h7-foot span { color: var(--muted); } .h7-foot b { color: var(--ink); font-weight: 600; font-variant-numeric: tabular-nums; margin-left: 6px; }
.h7-fold > summary { cursor: pointer; font-size: var(--fs-12); color: var(--muted); list-style: none; display: inline-flex; gap: 6px; align-items: center; padding: 4px 0; }
.h7-fold > summary::-webkit-details-marker { display: none; }
.h7-fold > summary::before { content: ''; width: 6px; height: 6px; border-right: 1.5px solid currentColor; border-bottom: 1.5px solid currentColor; transform: rotate(-45deg); transition: transform 160ms cubic-bezier(.23,1,.32,1); }
.h7-fold[open] > summary::before { transform: rotate(45deg); }
.h7-fold > summary:hover { color: var(--ink); }
.h7-fold[open] > :not(summary) { margin-top: var(--sp-2); }
.h7-ph { display: flex; justify-content: space-between; align-items: baseline; gap: var(--sp-3); flex-wrap: wrap; font-size: var(--fs-13); }
.h7-ph b { font-weight: 500; } .h7-ph span { color: var(--ink-2); font-variant-numeric: tabular-nums; } .h7-ph .h7-w { color: var(--ink); font-weight: 600; }
.h7-pace svg { width: 100%; height: auto; display: block; overflow: visible; }
.h7-pace .p-grid { stroke: var(--line); }
.h7-pace .p-ax { fill: var(--faint); font-size: 11px; font-variant-numeric: tabular-nums; }
.h7-pace .p-area { fill: var(--data); opacity: .12; }
.h7-pace .p-act { fill: none; stroke: var(--data); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
.h7-pace .p-pace { fill: none; stroke: var(--ink-2); stroke-width: 1.5; stroke-dasharray: 4 4; }
.h7-pace .p-goal { stroke: var(--ink); stroke-width: 1; stroke-dasharray: 2 3; }
.h7-pace .p-lbl { fill: var(--ink-2); font-size: 11px; }
.h7-pace .p-end { fill: var(--data); stroke: var(--surface); stroke-width: 2; }
.h7-leg { display: flex; flex-wrap: wrap; gap: var(--sp-1) var(--sp-4); font-size: var(--fs-12); color: var(--muted); }
.h7-leg i { display: inline-block; width: 14px; height: 0; vertical-align: middle; margin-right: 6px; border-top: 2px solid var(--data); }
.h7-leg i.d { border-top: 1.5px dashed var(--ink-2); } .h7-leg i.g { border-top: 1px dotted var(--ink); }
@media (max-width: 767px) {
  .h7-rank > li { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: 'n v' 'b b' 's s'; row-gap: 4px; padding: 6px var(--sp-2); }
  .h7-rank > li > .bk-n { grid-area: n; } .h7-rank > li > .bk-bars { grid-area: b; } .h7-rank > li > .h7-v { grid-area: v; }
  .h7-rank > li > .h7-side { grid-area: s; grid-auto-flow: column; justify-content: start; gap: var(--sp-3); }
}
`;
const css = () => addStyles('home-v7-blocks', CSS);

/** A folded table: closed by default, one plain summary line. */
export function fold(label, node) {
  css();
  return h('details', { class: 'h7-fold' }, h('summary', null, label), node);
}

/** The name cell of a ranked row: logo (or picture), the name, a link when there is one. */
function nameCell(r, link) {
  /* the same plain logo box on every row, linked or not, so the names line up (no focusable icon inside a link) */
  const kids = [r.thumbEl || h('span', { class: 'h7-lg', 'aria-hidden': 'true' }, r.logo ? svgNode(sourceLogo(r.logo, 16)) : null), h('span', { class: 'bk-nm' }, r.label), r.note ? h('small', null, r.note) : null];
  return h('span', { class: 'bk-n h7-n' }, link ? h('a', { href: link, 'aria-label': `${r.label}, open its page` }, ...kids) : kids);
}

/* ======================= Sales by channel ======================= */

/** The split and the ranked rows from sourceRows output (pure). parts: the store's sales by channel plus the part no
    ad is credited with (100% = store sales; claims past the store make the parts their own 100%). rows: channels with
    credited sales or spend, largest sales first; Amazon marketplace (outside store sales) last. */
export function salesSplitModel(t) {
  const all = channelRows(t);
  const store = t && t.total && ok(t.total.sales) ? +t.total.sales : null;
  const parts = all.filter(r => !r.outside && +r.sales > 0).sort((a, b) => (a.remainder ? 1 : 0) - (b.remainder ? 1 : 0) || b.sales - a.sales)
    .map(r => ({ id: r.remainder ? null : r.id, logo: r.remainder ? false : undefined, label: r.label, value: +r.sales, color: chColor(r) }));
  const rows = all.filter(r => !r.remainder && (+r.sales > 0 || +r.spend > 0))
    .sort((a, b) => (a.outside ? 1 : 0) - (b.outside ? 1 : 0) || (+b.sales || 0) - (+a.sales || 0) || (+b.spend || 0) - (+a.spend || 0));
  const rest = all.find(r => r.remainder) || null;
  return { parts, rows, rest, store, total: t && t.over ? null : store };
}

/* one color per channel, the channel's own source token (the same everywhere in the app): fixed by the channel, never
   by its rank, never cycled. Anything else (custom ad spend, the not credited rest) is the neutral other. */
const CH_COLOR = { meta: '--src-meta', google: '--src-google', tiktok: '--src-tiktok', amazon: '--src-amazon', email: '--src-email', klaviyo: '--src-email', attentive: '--src-email', direct: '--src-direct', own: '--src-direct', organic: '--src-direct' };
export const chColor = r => 'var(' + (r.remainder ? '--src-other' : CH_COLOR[r.id] || '--src-other') + ')';

export function salesSplit7({ t, model = 'tw_pixel', links = {}, spendFails = [], partial = false, label = 'Sales by channel' } = {}) {
  css();
  const m = salesSplitModel(t);
  const mName = modelLabel(model, 'meta');
  const max = Math.max(1e-9, ...m.rows.map(r => +r.sales || 0));
  const wS = wholeColumn(m.rows.map(r => r.sales)), wP = wholeColumn(m.rows.map(r => r.spend));
  const stack = m.parts.length ? stackBar({ parts: m.parts, total: m.total, format: 'money', label: 'Store sales by channel', height: 14 }) : null;
  const list = h('ol', { class: 'bk-list h7-rank', 'aria-label': `${label}, ranked by sales` }, m.rows.map(r => {
    const share = r.salesShare != null ? pctText(r.salesShare) : null;
    const salesTxt = emptyWord('sales', r, partial) || columnText(+r.sales, 'money', { whole: wS });
    const roasTxt = emptyWord('roas', r, partial) || numText(roasOf(r), 'ratio');
    const li = h('li', { tabindex: '0', class: r.outside ? 'h7-out' : null },
      nameCell({ ...r, note: r.outside ? 'Not in store sales' : null }, links[r.id]),
      h('span', { class: 'bk-bars' }, hbar({ value: +r.sales || 0, max })),
      h('span', { class: 'h7-v' }, salesTxt, share && +r.sales > 0 ? h('small', null, share) : null),
      h('span', { class: 'h7-side' }, h('span', null, 'ROAS ', h('b', null, roasTxt)),
        r.spend != null ? h('span', null, 'Spend ' + columnText(r.spend, 'money', { whole: wP })) : spendFails.includes(r.label) ? h('span', null, 'Spend did not load') : roasTxt === 'No spend' ? null : h('span', null, 'No spend')));
    tooltip(li, () => ({ title: r.label, rows: [
      { name: 'Sales, ' + mName, value: +r.sales > 0 ? numText(r.sales, 'money') : salesTxt, sw: 'bar' },
      share ? { name: 'Share of store sales', value: share } : null,
      { name: 'Spend', value: r.spend != null ? numText(r.spend, 'money') : 'No spend' },
      { name: 'ROAS, ' + mName, value: roasTxt },
      r.nc != null ? { name: 'New customers', value: numText(r.nc, 'count') } : null].filter(Boolean) }), { delay: 0 });
    return li;
  }));
  return h('div', { class: 'h7 h7-split' }, stack, m.rows.length ? list : null,
    fold('Show the table', salesByChannel({ t, model, spendFails, links, label, partial })));
}

/* ======================= Ad spend ======================= */

/** Spend rows, largest first, with share of the total and the channel's ROAS (pure; sourceRows output). */
export function spendRankModel(t, total) {
  const tot = ok(total) ? +total : t && t.total ? t.total.spend : null;
  return ((t && t.rows) || []).filter(r => !r.remainder && +r.spend > 0).sort((a, b) => b.spend - a.spend)
    .map(r => ({ id: r.id, label: r.id === 'extra' ? 'Other ad costs' : r.label, logo: r.id === 'extra' ? 'app' : r.id, value: +r.spend,
      share: tot > 0 ? r.spend / tot : null, roas: +r.sales > 0 ? r.roas : null, sales: r.sales }));
}

export function spendRank7({ t, total, fails = [], mer = null, model = 'tw_pixel' } = {}) {
  css();
  const rows = spendRankModel(t, total);
  const max = Math.max(1e-9, ...rows.map(r => r.value));
  const whole = wholeColumn(rows.map(r => r.value));
  const mName = modelLabel(model, 'meta');
  const list = h('ol', { class: 'bk-list h7-rank', 'aria-label': 'Ad spend by platform' }, rows.map(r => {
    const li = h('li', { tabindex: '0' }, nameCell(r),
      h('span', { class: 'bk-bars' }, hbar({ value: r.value, max })),
      h('span', { class: 'h7-v' }, columnText(r.value, 'money', { whole }), r.share != null ? h('small', null, pctText(r.share)) : null),
      h('span', { class: 'h7-side' }, h('span', null, 'ROAS ', h('b', null, r.roas != null ? numText(r.roas, 'ratio') : emptyWord('roas', { spend: r.value, sales: r.sales }) || numText(0, 'ratio')))));
    tooltip(li, () => ({ title: r.label, rows: [{ name: 'Spend', value: numText(r.value, 'money'), sw: 'bar' },
      r.share != null ? { name: 'Share of ad spend', value: pctText(r.share) } : null,
      { name: 'ROAS, ' + mName, value: r.roas != null ? numText(r.roas, 'ratio') : 'No sales credited' }].filter(Boolean) }), { delay: 0 });
    return li;
  }));
  const foot = h('div', { class: 'h7-foot' },
    h('span', null, 'Total', fails.length ? h('b', { class: 'hm-warn', title: fails.join(' and ') + ' spend did not load' }, 'Incomplete') : h('b', { class: 'num' }, numText(total, 'money'))),
    mer != null && !fails.length ? h('span', null, 'Store MER', h('b', { class: 'num' }, numText(mer, 'ratio'))) : null);
  return h('div', { class: 'h7 h7-spend' }, list, foot);
}

/* ======================= Month pace ======================= */

/** Pure markup: month to date (series by day, cumulative) against the even pace line from 0 to the plan at the month's
    end, and the plan as a flat line. -> { svg, W, H, padT, base, x, y, cum, dim, n } */
export function paceMarkup({ series = [], plan = null, day, format = 'money', width = 560, height = 200 } = {}) {
  const dim = new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7), 0)).getUTCDate();
  const vals = series.filter(p => p && p.date && p.date.slice(0, 7) === day.slice(0, 7) && p.date <= day).sort((a, b) => (a.date < b.date ? -1 : 1));
  const cum = cumulative(vals.map(p => p.value));
  const dates = vals.map(p => p.date);
  const W = width, H = height, padL = 44, padR = 12, padT = 14, padB = 22, base = H - padB;
  const last = cum.length ? cum[cum.length - 1] || 0 : 0;
  const top = Math.max(ok(plan) ? +plan : 0, last, 1) * 1.08;
  const x = d => padL + (d / dim) * (W - padL - padR);     /* the end of day d: month to date and the pace line on the same days */
  const x0 = padL, xEnd = W - padR;
  const y = v => base - (Math.max(0, v) / top) * (base - padT);
  const ax = v => (format === 'ratio' ? numText(v, 'ratio') : fmtValue(v, format, { compact: true }));
  /* gridlines at 0 and half the plan (the plan line names itself); no plan: 0 and half the top */
  const ticks = [0, ok(plan) && +plan > 0 ? +plan / 2 : top / 2];
  const parts = [];
  ticks.forEach(v => parts.push(`<line class="p-grid" x1="${x0}" x2="${xEnd}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/>`, `<text class="p-ax" x="${x0 - 6}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${esc(ax(v))}</text>`));
  [1, Math.ceil(dim / 2), dim].forEach(d => parts.push(`<text class="p-ax" x="${x(d).toFixed(1)}" y="${H - 6}" text-anchor="middle">${d}</text>`));
  if (ok(plan) && +plan > 0) {
    parts.push(`<line class="p-pace" x1="${x0}" y1="${base}" x2="${xEnd}" y2="${y(+plan).toFixed(1)}"/>`);
    parts.push(`<line class="p-goal" x1="${x0}" x2="${xEnd}" y1="${y(+plan).toFixed(1)}" y2="${y(+plan).toFixed(1)}"/>`);
    parts.push(`<text class="p-lbl" x="${x0 + 4}" y="${(y(+plan) - 5).toFixed(1)}">Plan ${esc(ax(+plan))}</text>`);
  }
  if (cum.length) {
    const pts = cum.map((v, i) => [x(+dates[i].slice(8, 10)), y(v || 0)]);
    const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    parts.push(`<path class="p-area" d="${line} L${pts[pts.length - 1][0].toFixed(1)} ${base} L${pts[0][0].toFixed(1)} ${base} Z"/>`);
    parts.push(`<path class="p-act" d="${line}"/>`);
    const e = pts[pts.length - 1];
    parts.push(`<circle class="p-end" cx="${e[0].toFixed(1)}" cy="${e[1].toFixed(1)}" r="4"/>`);
  }
  const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Month to date against the pace to plan" xmlns="http://www.w3.org/2000/svg">${parts.join('')}</svg>`;
  return { svg, W, H, padT, base, x, y, cum, dates, dim, n: cum.length };
}

/** The pace block body. rows: the same rows the old look passes monthPaceRows ([Store sales, Ad spend]); series: the
    store sales by day this month. The words over the chart are paceRow / paceWord, the old look's words. */
export function paceChart7({ rows = [], day, series = null, width = 560, height = 200 } = {}) {
  css();
  const [sales, ...rest] = rows;
  const p = sales ? paceRow(sales) : null;
  const word = p ? paceWord(p, sales.kind) : null;
  const head = sales ? h('div', { class: 'h7-ph' }, h('b', null, sales.label), h('span', null, p ? p.text : sales.missing || 'No data', word ? h('span', { class: 'h7-w' }, ' · ' + word) : null)) : null;
  let chart = null;
  if (p && sales.plan > 0 && Array.isArray(series) && series.length) {
    const m = paceMarkup({ series, plan: sales.plan, day, format: sales.format || 'money', width, height });
    const svg = svgNode(m.svg);
    const wrap = h('div', { class: 'chwrap', tabindex: '0', 'aria-label': `${sales.label} month to date against pace. Use the arrow keys to read each day.` }, svg);
    if (m.n) chartHover(wrap, svg, { n: m.n, xAt: i => m.x(+m.dates[i].slice(8, 10)) / m.W, yAt: i => m.y(m.cum[i] || 0) / m.H, plot: [m.padT / m.H, m.base / m.H],
      content: i => {
        const d = +m.dates[i].slice(8, 10), pace = sales.plan * (d / m.dim);
        return { title: tipTitle(m.dates[i], 'day'), rows: [
          { name: 'Month to date', value: numText(m.cum[i], sales.format || 'money'), sw: 'line' },
          { name: 'Pace to plan', value: numText(pace, sales.format || 'money'), sw: 'dash' },
          { name: 'Share of plan', value: pctText((m.cum[i] || 0) / sales.plan) }] };
      } });
    chart = h('div', { class: 'h7-pace' }, wrap,
      h('div', { class: 'h7-leg', 'aria-hidden': 'true' }, h('span', null, h('i'), 'Month to date'), h('span', null, h('i', { class: 'd' }), 'Even pace to plan'), h('span', null, h('i', { class: 'g' }), 'Plan')));
  } else if (sales) {
    chart = monthPaceRows({ rows: [sales], day, label: sales.label });
  }
  return h('div', { class: 'h7 h7-pacebox' }, head, chart, rest.length ? monthPaceRows({ rows: rest, day, label: 'Ad spend pace' }) : null);
}

/* ======================= Top ads ======================= */

export function adsRank7({ ads = [], thumb, goal = null, model = 'tw_pixel' } = {}) {
  css();
  const max = Math.max(1e-9, ...ads.map(a => +a.revenue || 0));
  const wR = wholeColumn(ads.map(a => a.revenue)), wS = wholeColumn(ads.map(a => a.spend));
  const mName = modelLabel(model, 'meta');
  return h('ol', { class: 'bk-list h7-rank h7-ads', 'aria-label': 'Top ads, ranked by sales' }, ads.map(a => {
    const under = goal != null && a.roas != null && a.roas < goal;
    const li = h('li', { tabindex: '0' },
      h('span', { class: 'bk-n h7-n' }, thumb ? h('span', { class: 'h7-th' }, thumb(a)) : null,
        h('span', { class: 'h7-ad' }, h('span', { class: 'bk-nm' }, a.name || 'Ad'), a.adsetName || a.campaign ? h('small', null, a.adsetName || a.campaign) : null)),
      h('span', { class: 'bk-bars' }, hbar({ value: +a.revenue || 0, max })),
      h('span', { class: 'h7-v' }, a.revenue != null ? columnText(a.revenue, 'money', { whole: wR }) : 'No data'),
      h('span', { class: 'h7-side' }, a.revenue == null ? null : h('span', { class: under ? 'h7-under' : null }, 'ROAS ', h('b', null, a.roas != null ? numText(a.roas, 'ratio') : emptyWord('roas', { spend: a.spend, sales: a.revenue }) || numText(roasOf({ spend: a.spend, sales: a.revenue }), 'ratio')), under ? ' under goal' : ''),
        h('span', null, 'Spend ' + columnText(a.spend, 'money', { whole: wS }))));
    tooltip(li, () => ({ title: a.name || 'Ad', rows: [
      { name: 'Sales, ' + mName, value: a.revenue != null ? numText(a.revenue, 'money') : 'No data', sw: 'bar' },
      { name: 'Spend', value: numText(a.spend, 'money') },
      a.roas != null ? { name: 'ROAS, ' + mName, value: numText(a.roas, 'ratio') + (under ? ', under goal' : '') } : null,
      a.purchases != null ? { name: 'Orders', value: String(a.purchases) } : null].filter(Boolean) }), { delay: 0 });
    return li;
  }));
}
