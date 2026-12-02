/* Sales by channel: ONE table for Home and Reports (review.json "Sales by channel", both areas).
     salesByChannel({ t, model, spendFails, links, label, platformModel })
       t:          metrics.js sourceRows(...) output ({ rows, total }), so spend adds up to Ad spend and sales to
                   Store sales through the remainder row
       model:      the picked attribution model id (sources.js); Sales and ROAS name it, Spend never changes
       spendFails: platform names whose spend did not load (the spend total then reads "Incomplete")
       links:      { meta: '#/...', ... } a row name opens that platform's page for the same dates
     Columns: Channel, Spend, Sales (model), ROAS (model), New customers, Cost per new customer, Platform reports
     (gray, "Meta: $X"). The remainder row is "Not credited to an ad", in gray. In-cell bars (kit/bar.js cellBar) on
     Spend and Sales, each column to its largest row. Any money column holding $1,000 or more is whole dollars all the
     way down (rule 5). Platforms are named with their logo, never told apart by color.
     channelRows(t) -> the rows as the table prints them (pure; tests read it). */

import { h, svgNode, addStyles, srcIcon } from '../kit.js';
import { cellBar, SCALE_NOTE } from './bar.js';
import { numText, wholeColumn, columnText } from './number.js';
import { sourceLogo } from '../icons.js';
import { modelLabel } from '../sources.js';
import { isV7 } from '../look.js';

const NAME = { meta: 'Meta', google: 'Google', tiktok: 'TikTok', snapchat: 'Snapchat', pinterest: 'Pinterest', youtube: 'YouTube', amazon: 'Amazon ads', email: 'Email and SMS', extra: 'Custom ad spend' };
const LOGO = { email: 'klaviyo', extra: 'app', direct: null };
const OWN = ['meta', 'google', 'tiktok', 'snapchat', 'youtube', 'amazon'];
const okNum = v => v != null && v !== '' && isFinite(+v);
/** ROAS of a row: the read one, else sales over spend (a real zero is 0). */
export const roasOf = r => (okNum(r.roas) ? +r.roas : +r.sales / +r.spend);
/** emptyWord(kind, row, partial): the word a missing cell shows in the new look, picked from the cause; null when the
    number is real (a real zero prints as $0 / 0.00x). kind: spend | sales | roas | nc | cpn.
      spend   missing or 0                    -> 'No spend' (a ratio over it does not exist)
      sales   missing                         -> 'No sales' ('Not yet' while today is still being credited)
      roas    spend missing or 0              -> 'No spend'; sales missing -> 'No sales'
      nc      missing                         -> 'No new customers'
      cpn     spend missing or 0              -> 'No spend'; new customers missing or 0 -> 'No new customers' */
export function emptyWord(kind, r, partial = false) {
  const spend = okNum(r.spend) && +r.spend > 0, sales = okNum(r.sales), nc = okNum(r.nc);
  const notYet = w => (partial ? 'Not yet' : w);
  if (kind === 'spend') return spend || (okNum(r.spend) && +r.spend === 0) ? null : 'No spend';
  if (kind === 'sales') return sales ? (partial && +r.sales === 0 ? 'Not yet' : null) : notYet('No sales');
  if (kind === 'roas') return !spend ? 'No spend' : !sales ? notYet('No sales') : partial && +r.sales === 0 ? 'Not yet' : null;
  if (kind === 'nc') return nc ? null : notYet('No new customers');
  if (kind === 'cpn') return !spend ? 'No spend' : !nc || +r.nc === 0 ? notYet('No new customers') : okNum(r.cpn) ? null : 'No new customers';
  return null;
}

export const REMAINDER_LABEL = 'Not credited to an ad';

/** The table's rows: the remainder renamed, Amazon marked outside store sales. */
export function channelRows(t) {
  return ((t && t.rows) || []).map(r => ({ ...r, label: r.remainder ? REMAINDER_LABEL : NAME[r.id] || r.label, logo: r.remainder ? null : LOGO[r.id] !== undefined ? LOGO[r.id] : r.id,
    platformText: r.platform != null && OWN.includes(r.id) ? `${NAME[r.id] || r.label}: ${numText(r.platform, 'money')}` : null }));
}

const CSS = `
.sbc-cap { caption-side: bottom; text-align: left; padding: var(--sp-2) 10px 0; font-size: var(--fs-12); color: var(--muted); }
.sbc-note { margin: 6px 0 0; font-size: 12px; color: var(--muted); }
.sbc-wrap { overflow-x: auto; -webkit-overflow-scrolling: touch; max-width: 100%; }
.sbc { width: 100%; border-collapse: collapse; font-size: var(--fs-13); font-variant-numeric: tabular-nums; }
.sbc th, .sbc td { padding: 9px 10px; text-align: left; vertical-align: middle; white-space: nowrap; }
.sbc thead th { font-size: 11.5px; font-weight: 500; color: var(--muted); box-shadow: inset 0 -1px 0 var(--line); }
.sbc tbody tr { box-shadow: inset 0 -1px 0 var(--line); }
.sbc .n { text-align: right; }
.sbc .cbar { display: inline-grid; gap: 3px; min-width: 92px; justify-items: end; }
.sbc .cbar .bk-h { width: 100%; }
.sbc th[scope=row] { position: sticky; left: 0; background: var(--surface); font-weight: 400; z-index: 1; }
.sbc-ch { display: inline-flex; align-items: center; gap: 8px; color: inherit; text-decoration: none; }
.sbc-ch b { font-weight: 500; }
.sbc-ch small { color: var(--muted); font-size: 11.5px; }
a.sbc-ch:hover b { text-decoration: underline; }
.sbc tr.rest th, .sbc tr.rest td, .sbc .gray { color: var(--muted); }
.sbc tfoot th, .sbc tfoot td { font-weight: 600; box-shadow: inset 0 1px 0 var(--line); }
.sbc tfoot th[scope=row] { font-weight: 600; }
.sbc-warn { color: var(--warn, var(--muted)); font-weight: 500; }
.sbc-none { color: var(--faint); cursor: help; }
/* wider than its card (tablet): the channel column stays put and the right edge fades as a scroll hint */
.sbc-wrap { -webkit-mask-image: linear-gradient(90deg, #000 calc(100% - 28px), transparent); mask-image: linear-gradient(90deg, #000 calc(100% - 28px), transparent); }
.sbc-wrap.fit { -webkit-mask-image: none; mask-image: none; }
/* a phone: each channel is a row card (Spend, Sales, ROAS, then the rest), no sideways scroll */
@media (max-width: 767px) {
  .sbc-wrap { -webkit-mask-image: none; mask-image: none; overflow: visible; }
  .sbc, .sbc tbody, .sbc tfoot { display: block; }
  .sbc thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  .sbc tr { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px 12px; padding: 12px 4px; }
  .sbc th[scope=row] { grid-column: 1 / -1; position: static; background: none; padding: 0; }
  .sbc td { padding: 0; white-space: normal; display: grid; gap: 2px; text-align: left; }
  .sbc td.n { text-align: left; }
  .sbc td::before { content: attr(data-l); font-size: 11px; color: var(--muted); font-weight: 400; }
  .sbc td:empty, .sbc td.gray:empty { display: none; }
  .sbc td.gray { grid-column: 1 / -1; }
  .sbc .cbar { min-width: 0; justify-items: start; }
  .sbc-cap { display: block; padding: var(--sp-2) 4px 0; }
}
`;

export function salesByChannel({ t, model = 'tw_pixel', spendFails = [], links = {}, label = 'Sales by channel', platform = 'meta', partial = false } = {}) {
  addStyles('kit-channels', CSS);
  const rows = channelRows(t);
  const total = (t && t.total) || {};
  const mName = modelLabel(model, platform);
  const spends = [...rows.map(r => r.spend), total.spend], sales = [...rows.map(r => r.sales), total.sales], cpns = [...rows.map(r => r.cpn), total.cpn];
  const wS = wholeColumn(spends), wR = wholeColumn(sales), wC = wholeColumn(cpns), wP = wholeColumn(rows.map(r => r.platform));
  const maxS = Math.max(1e-9, ...rows.map(r => +r.spend || 0)), maxR = Math.max(1e-9, ...rows.filter(r => !r.outside).map(r => +r.sales || 0), ...rows.map(r => +r.sales || 0));
  const fails = spendFails || [];
  const nameCell = r => {
    /* a linked row keeps a plain logo (no focusable inside a link); the link's page names the source */
    const kids = [r.logo ? (links[r.id] ? svgNode(sourceLogo(r.logo, 16)) : srcIcon(r.logo, { size: 16 })) : null, h('b', null, r.label), r.outside ? h('small', null, 'Not in store sales') : null];
    return links[r.id] ? h('a', { class: 'sbc-ch', href: links[r.id], 'aria-label': `${r.label}, open its page for the same dates` }, ...kids) : h('span', { class: 'sbc-ch' }, ...kids);
  };
  const spendCell = r => (r.spend == null ? (fails.includes(r.label) ? h('span', { class: 'sbc-warn' }, 'Did not load') : '') : cellBar({ value: r.spend, max: maxS, format: 'money', whole: wS }));
  /* an empty cell says so in a muted word with a tip ("Not yet" on a window that holds today, else "None"), never a
     blank that reads as missing; a row with nothing credited shows no ROAS (0.00x on a part day is not a result) */
  const dash = (tip, word) => h('span', { class: 'sbc-none', title: tip }, partial ? 'Not yet' : isV7() && word ? word : 'None');
  const noSales = r => !(+r.sales > 0);
  /* new look: a missing number says why (emptyWord), a real zero prints as $0 / 0.00x */
  const v7 = isV7();
  const w7 = (kind, r) => emptyWord(kind, r, partial);
  const cell7 = (kind, r, num) => { const w = w7(kind, r); return w ? h('span', { class: 'sbc-none' }, w) : num(); };
  const tr = r => v7 && !r.remainder ? h('tr', null,
    h('th', { scope: 'row' }, nameCell(r)),
    h('td', { class: 'n', 'data-l': 'Spend' }, r.spend == null && fails.includes(r.label) ? spendCell(r) : cell7('spend', r, () => spendCell(r))),
    h('td', { class: 'n', 'data-l': 'Sales' }, cell7('sales', r, () => cellBar({ value: +r.sales, max: maxR, format: 'money', whole: wR }))),
    h('td', { class: 'n', 'data-l': 'ROAS' }, cell7('roas', r, () => numText(roasOf(r), 'ratio'))),
    h('td', { class: 'n', 'data-l': 'New customers' }, cell7('nc', r, () => numText(r.nc, 'count'))),
    h('td', { class: 'n', 'data-l': 'Cost per new customer' }, cell7('cpn', r, () => columnText(r.cpn, 'money', { whole: wC }))),
    h('td', { class: 'gray', 'data-l': 'Platform reports' }, r.platformText ? `${NAME[r.id] || r.label}: ${columnText(r.platform, 'money', { whole: wP })}` : ''))
  : h('tr', { class: r.remainder ? 'rest' : null },
    h('th', { scope: 'row' }, nameCell(r)),
    h('td', { class: 'n', 'data-l': 'Spend' }, spendCell(r) || (r.remainder ? '' : dash('No spend in this window'))),
    h('td', { class: 'n', 'data-l': 'Sales' }, r.sales == null || (noSales(r) && !r.remainder) ? (r.remainder ? '' : dash(partial ? 'Nothing credited yet; today is still being credited' : 'Nothing credited in this window')) : r.remainder ? columnText(r.sales, 'money', { whole: wR }) : cellBar({ value: r.sales, max: maxR, format: 'money', whole: wR })),
    h('td', { class: 'n', 'data-l': 'ROAS' }, r.roas == null || noSales(r) ? (r.remainder ? '' : dash('No credited sales, so no ROAS')) : numText(r.roas, 'ratio')),
    h('td', { class: 'n', 'data-l': 'New customers' }, r.nc == null ? (r.remainder ? '' : dash('No new customers credited')) : numText(r.nc, 'count')),
    h('td', { class: 'n', 'data-l': 'Cost per new customer' }, r.cpn == null ? (r.remainder ? '' : dash('No new customers credited, so no cost per new customer')) : columnText(r.cpn, 'money', { whole: wC })),
    h('td', { class: 'gray', 'data-l': 'Platform reports' }, r.platformText ? `${NAME[r.id] || r.label}: ${columnText(r.platform, 'money', { whole: wP })}` : ''));
  /* rule 2: the in-cell bars run to the largest row of their column, said once under the table */
  const table = h('table', { class: 'sbc', 'aria-label': label }, h('caption', { class: 'sbc-cap' }, SCALE_NOTE.largest),
    h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Channel'), h('th', { scope: 'col', class: 'n' }, 'Spend'), h('th', { scope: 'col', class: 'n' }, `Sales, ${mName}`),
      h('th', { scope: 'col', class: 'n' }, `ROAS, ${mName}`), h('th', { scope: 'col', class: 'n' }, 'New customers'), h('th', { scope: 'col', class: 'n' }, 'Cost per new customer'),
      h('th', { scope: 'col' }, 'Platform reports'))),
    h('tbody', null, rows.map(tr)),
    h('tfoot', null, h('tr', null, h('th', { scope: 'row' }, 'Total'),
      h('td', { class: 'n', 'data-l': 'Spend' }, fails.length ? h('span', { class: 'sbc-warn', title: fails.join(' and ') + ' spend did not load' }, 'Incomplete') : columnText(total.spend, 'money', { whole: wS })),
      h('td', { class: 'n', 'data-l': 'Sales' }, total.sales == null ? '' : columnText(total.sales, 'money', { whole: wR })),
      h('td', { class: 'n' }), h('td', { class: 'n', 'data-l': 'New customers' }, total.nc == null ? '' : numText(total.nc, 'count')),
      h('td', { class: 'n', 'data-l': 'Cost per new customer' }, total.cpn == null || fails.length ? '' : columnText(total.cpn, 'money', { whole: wC })), h('td', { class: 'gray' }))));
  /* NUM-5: the channels' new customers overlap, the total is the store's (metrics.js sourceRows ncNote) */
  const wrap = h('div', { class: 'sbc-wrap', tabindex: '0', role: 'region', 'aria-label': label }, table, t && t.ncNote ? h('p', { class: 'sbc-note' }, t.ncNote) : null);
  /* the fade only when the table is wider than its card, and gone once scrolled to the end */
  const fit = () => { try { wrap.classList.toggle('fit', wrap.scrollWidth <= wrap.clientWidth + 2 || wrap.scrollLeft + wrap.clientWidth >= wrap.scrollWidth - 2); } catch {} };
  try { requestAnimationFrame(fit); wrap.addEventListener('scroll', fit, { passive: true }); if (typeof ResizeObserver !== 'undefined') new ResizeObserver(fit).observe(wrap); } catch {}
  return wrap;
}
