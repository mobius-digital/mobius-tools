/* Store > Website, the new look (look.js isV7; Cole's Dec 1 walkthrough: "unclear purpose. Funnel line on bars
   unexplained. Wants to view the landing page itself. Views/columns pickers weird"). Drawn by website.js render()
   when html[data-look="v7"] is on; the old look never runs a line of it.

   One page, no view or column pickers, top to bottom:
     sentence   what the page is for and what stands out (model.js websiteSentence)
     numbers    the old look's four tiles
     funnel     every step labeled with its count and share of sessions; with the compare on, a slim gray
                "Last period" bar under each step, named in the legend and in the shared tooltip (kit/hovertip.js)
     by day     conversion by day against the last period (metric/v7.js linesChart)
     devices    conversion by device as bars
     pages      the top landing pages by sessions as bars, then a compact table; a row opens the page's pop-up with
                "Open the page" (stores refuse to be framed: model.js LANDING_PREVIEW), its numbers, days and ads
   Every number comes from websiteRead (metrics.js); nothing here works one out beyond widths of a bar. */

import { h, addStyles, numText, dataTable, empty, errorState, sheet, adCard, skeleton, swap, ic } from '../../kit.js';
import { markHover, deltaText } from '../../kit/hovertip.js';
import { emptyWord } from '../../kit/channels.js';
import { pointName } from '../../kit/ember.js';
import { withModel } from '../../sources.js';
import { linesChart, V7_CSS } from '../metric/v7.js';
import { ST7_CSS } from './sales7.js';
import { drillRead } from './reads.js';
import { pageName, pageKind, websiteSentence, pageUrl } from './model.js';

const okN = v => v != null && v !== '' && isFinite(+v);
const isPhone = () => typeof matchMedia === 'function' && matchMedia('(max-width: 600px)').matches;
const pc = v => (okN(v) ? numText(+v, 'pct') : 'No visits');

function card(title, when, ...kids) {
  return h('section', { class: 'st7-card' }, h('header', { class: 'st7-h' }, h('h2', null, title), when ? h('span', { class: 'st7-when' }, when) : null), ...kids);
}

/** Bar rows: a label, a bar (and an optional slim "Last period" bar under it), the value at the end. Each row is one
    hover target with the shared tooltip, and a button when it opens something. */
export function barRows(rows, { max, tip, onRow, label } = {}) {
  const top = max || Math.max(0, ...rows.map(r => Math.max(okN(r.value) ? +r.value : 0, okN(r.prev) ? +r.prev : 0))) || 1;
  const w = v => (okN(v) && +v > 0 ? Math.max(0.6, (+v / top) * 100).toFixed(2) + '%' : '0');
  return h('div', { class: 'sw7-rows', role: 'list', 'aria-label': label || null }, rows.map(r => {
    const row = h(onRow ? 'button' : 'div', { class: 'sw7-row' + (onRow ? ' tap' : ''), role: 'listitem', type: onRow ? 'button' : null, tabindex: onRow ? null : '0', 'aria-label': r.aria || null },
      h('span', { class: 'sw7-l' }, h('b', null, r.label), r.sub ? h('small', null, r.sub) : null),
      h('span', { class: 'sw7-trk' }, h('i', { class: 'sw7-br', style: { width: w(r.value) } }), r.prev !== undefined ? h('i', { class: 'sw7-gh', style: { width: w(r.prev) } }) : null),
      h('span', { class: 'sw7-v num' }, r.valueText, r.chip || null));
    if (tip) markHover(row, () => tip(r));
    if (onRow) row.addEventListener('click', () => onRow(r));
    return row;
  }));
}

/** The funnel: each step labeled; with the compare on, the last period as a named slim gray bar. */
export function funnelCard(ctx, f) {
  const cmp = ctx.compare === 'previous' && !!f.hasPrev;
  const rows = f.steps.map(st => ({ id: st.id, label: st.label, value: st.value, prev: cmp ? (okN(st.prev) ? st.prev : null) : undefined, st,
    sub: st.id === 'sessions' ? 'Every visit' : okN(st.rate) ? numText(st.rate, 'pct') + ' of sessions' : null, valueText: okN(st.value) ? numText(st.value, 'count') : 'Not read' }));
  const tip = r => {
    const st = r.st;
    const share = v => (st.id === 'sessions' || !okN(v) ? '' : ' · ' + numText(v, 'pct') + ' of sessions');
    return { title: st.label, rows: [{ name: 'This period', value: okN(st.value) ? numText(st.value, 'count') + share(st.rate) : 'Not read', sw: 'bar' },
      cmp ? { name: 'Last period', value: okN(st.prev) ? numText(st.prev, 'count') + share(st.prevRate) : 'Not read', sw: 'muted' } : null].filter(Boolean),
      notes: [cmp && okN(st.change) ? deltaText(st.change) + ' against the last period' : null] };
  };
  const legend = cmp ? h('div', { class: 'st7-lg sw7-lg' }, h('span', null, h('i', { class: 'sw bar' }), 'This period, ' + ctx.win.dates), h('span', null, h('i', { class: 'sw ghost' }), 'Last period')) : null;
  return card('Conversion funnel', ctx.win.dates + ' · each step as a share of sessions', legend, barRows(rows, { tip, label: 'Conversion funnel' }));
}

function byDayCard(ctx, f) {
  if (!f.days || f.days.length < 2) return null;
  const cmp = ctx.compare === 'previous' && f.prevDays && f.prevDays.length === f.days.length;
  const cur = f.days.map(p => (okN(p.rate) ? +p.rate : null));
  const prev = cmp ? f.prevDays.map(p => (okN(p.rate) ? +p.rate : null)) : null;
  const labels = f.days.map(p => pointName(p.date));
  const tipTitle = (i, v, pv) => ({ title: f.days[i].date, lines: [{ cls: 'cur', label: 'This period', value: okN(v) ? numText(v, 'pct') : 'No data' },
    prev ? { cls: 'cmp', label: 'Last period, ' + pointName(f.prevDays[i].date), value: okN(pv) ? numText(pv, 'pct') : 'No data' } : null].filter(Boolean), note: null });
  return card('Conversion by day', ctx.win.dates + ' · orders / sessions',
    h('div', { class: 'st7-lg' }, h('span', null, h('i', { class: 'sw ln' }), 'This period'), prev ? h('span', null, h('i', { class: 'sw dsh' }), 'Last period') : null),
    linesChart({ cur, prev, labels, format: 'pct', height: isPhone() ? 190 : 230, fill: false, names: { cur: 'Conversion', prev: 'Last period' }, tipTitle }));
}

function devicesCard(ctx, f) {
  const list = (f.devices || []).filter(d => okN(d.sessions)).sort((a, b) => (b.sessions || 0) - (a.sessions || 0));
  if (!list.length) return null;
  const rows = list.map(d => ({ label: d.label, sub: numText(d.sessions, 'count') + ' sessions · ' + (okN(d.orders) ? numText(d.orders, 'count') : '0') + ' orders', value: d.conversion, valueText: pc(d.conversion), d }));
  const tip = r => ({ title: r.d.label, rows: [{ name: 'Sessions', value: numText(r.d.sessions, 'count'), sw: 'none' }, { name: 'Orders', value: okN(r.d.orders) ? numText(r.d.orders, 'count') : 'No data', sw: 'none' },
    { name: 'Conversion', value: pc(r.d.conversion), sw: 'bar' }, { name: 'Add to cart rate', value: pc(r.d.atcRate), sw: 'none' }] });
  return card('Conversion by device', ctx.win.dates, barRows(rows, { tip, label: 'Conversion by device' }));
}

/** A landing page's pop-up: "Open the page" first (stores block framing), then its numbers, days and ads. */
export function openPageV7(ctx, d, r) {
  const cur = ctx.brand.currency, L = d.landing, url = pageUrl(L, r);
  const kv = (k, v) => h('div', null, h('small', null, k), h('b', null, v));
  const daysBox = h('div', null, skeleton('chart'));
  const open = url
    ? h('a', { class: 'sw7-open', href: url, target: '_blank', rel: 'noopener noreferrer' }, h('span', null, h('b', null, 'Open the page'), h('small', null, url)), ic('external'))
    : h('div', { class: 'sw7-open off' }, h('span', null, h('b', null, r.page), h('small', null, 'The store address is not known yet')));
  const api = sheet({ title: pageName(r), sub: r.outside ? r.page : pageKind(r.page) + ' · ' + r.page, body: h('div', { class: 'st-sheet sw7-sheet' }, open,
    h('div', { class: 'st-kv' }, kv('Sessions', okN(r.sessions) ? numText(r.sessions, 'count') : 'No visits'), kv('Conversion', pc(r.conversion)), kv('Add to cart rate', pc(r.atcRate)), kv('Bounce', pc(r.bounce)),
      kv('Page sales', okN(r.pageSales) ? numText(r.pageSales, 'money', { cur }) : 'No sales'),
      kv('Meta spend', okN(r.adSpend) ? numText(r.adSpend, 'money', { cur }) : L.adsState === 'error' ? 'Did not load' : emptyWord('spend', { spend: r.adSpend })),
      kv(withModel('ROAS', L.model, 'meta'), okN(r.roas) ? numText(r.roas, 'ratio') : emptyWord('roas', { spend: r.adSpend, sales: r.adSales }) || 'No sales')),
    h('h4', { class: 'st-h4' }, 'Sessions by day'), daysBox,
    h('h4', { class: 'st-h4' }, r.ads.length ? `Ads pointing here (${r.ads.length})` : 'No Meta ad points here'),
    r.ads.length ? h('div', { class: 'st-ads' }, r.ads.map(a => adCard(a, { size: 'md', metrics: ['spend', 'roas'], mode: 'data' }))) : null) });
  drillRead(ctx.brand, ctx.win, d.ga, r).then(x => {
    const days = (x && x.days) || [];
    swap(daysBox, days.length > 1 ? linesChart({ cur: days.map(p => (okN(p.sessions) ? +p.sessions : null)), prev: null, labels: days.map(p => pointName(p.date)), format: 'count', height: 170, fill: true,
      names: { cur: 'Sessions' }, tipTitle: (i, v) => ({ title: days[i].date, lines: [{ cls: 'cur', label: 'Sessions', value: okN(v) ? numText(v, 'count') : 'No data' }], note: null }) })
      : h('p', { class: 'st7-note' }, r.gaPage ? 'No day by day numbers for this page in these dates.' : 'This page is not in Google Analytics landing pages for these dates.'));
  }).catch(() => swap(daysBox, h('p', { class: 'st7-note' }, 'The days did not load.')));
  return { api, url };
}

function pagesCards(ctx, d) {
  const L = d.landing, cur = ctx.brand.currency;
  if (!L.rows.length && L.state === 'error') return [errorState({ title: 'Landing pages did not load', text: [L.gaNote, L.adsNote].filter(Boolean).join('. ') })];
  if (!L.rows.length) return [empty({ title: L.gaNote || 'No landing pages in these dates', text: L.stateNote || 'Pick a longer range at the top.', icon: 'plug' })];
  const open = r => openPageV7(ctx, d, r);
  const topRows = L.rows.filter(r => okN(r.sessions)).slice(0, 8);
  const chart = topRows.length ? barRows(topRows.map(r => ({ label: pageName(r), sub: r.page, value: r.sessions, valueText: numText(r.sessions, 'count'), r, aria: 'Open ' + pageName(r) })),
    { label: 'Top landing pages by sessions', onRow: x => open(x.r),
      tip: x => ({ title: pageName(x.r), rows: [{ name: 'Sessions', value: numText(x.r.sessions, 'count'), sw: 'bar' }, { name: 'Conversion', value: pc(x.r.conversion), sw: 'none' },
        { name: 'Meta spend', value: okN(x.r.adSpend) ? numText(x.r.adSpend, 'money', { cur }) : emptyWord('spend', { spend: x.r.adSpend }), sw: 'none' }], notes: ['Click to open the page'] }) }) : null;
  const roasLabel = withModel('ROAS', L.model, 'meta');
  const columns = [
    { id: 'name', label: 'Page', format: 'text', pinned: true, value: r => r.page, cell: r => h('span', null, pageName(r), h('small', { class: 'muted', style: { display: 'block' } }, r.page)) },
    { id: 'sessions', label: 'Sessions', format: 'count', cell: r => (okN(r.sessions) ? numText(r.sessions, 'count') : 'No visits') },
    { id: 'conversion', label: 'Conversion', format: 'pct', cell: r => pc(r.conversion) },
    { id: 'atcRate', label: 'Add to cart rate', format: 'pct', cell: r => pc(r.atcRate) },
    { id: 'adSpend', label: 'Meta spend', format: 'money', cell: r => (okN(r.adSpend) ? numText(r.adSpend, 'money', { cur }) : L.adsState === 'error' ? 'Did not load' : emptyWord('spend', { spend: r.adSpend })) },
    { id: 'roas', label: roasLabel, format: 'ratio', cell: r => (okN(r.roas) ? numText(r.roas, 'ratio') : L.adsState === 'error' ? 'Did not load' : emptyWord('roas', { spend: r.adSpend, sales: r.adSales }) || 'No sales') },
  ];
  const t = dataTable({ id: 'store.website.pages.v7', label: 'Landing pages', columns, rows: L.rows.map(r => ({ ...r, id: r.page })), currency: cur, wrapNames: true, chooser: false, views: false, onRow: open });
  return [chart ? card('Top landing pages', ctx.win.dates + ' · by sessions · click a page to open it', chart) : null,
    card('Every landing page', ctx.win.dates + ' · ' + L.rows.length + ' pages · ' + roasLabel, h('div', { class: 'st7-days' }, t.el))].filter(Boolean);
}

/** renderWebsiteV7(el, ctx, d, { tiles }): appends the page. tiles(): the old look's four tiles (shared, same numbers). */
export function renderWebsiteV7(el, ctx, d, { tiles }) {
  addStyles('mx-v7-styles', V7_CSS);
  addStyles('st7-styles', ST7_CSS);
  addStyles('sw7-styles', CSS);
  const f = d.funnel;
  const page = h('div', { class: 'st st7 sw7' });
  const say = websiteSentence(f, { pct: v => numText(v, 'pct') });
  if (say) page.append(h('p', { class: 'st7-say' }, say));
  if (f.state === 'ok') {
    page.append(tiles());
    if (f.via === 'pixel') page.append(h('p', { class: 'st7-note' }, f.source.note + '.'));
    page.append(...[funnelCard(ctx, f), byDayCard(ctx, f), devicesCard(ctx, f)].filter(Boolean));
  } else if (f.state === 'error') page.append(errorState({ title: 'Visits did not load', text: f.stateNote }));
  else page.append(empty({ title: 'No visits read', text: f.stateNote, icon: 'plug' }));
  page.append(...pagesCards(ctx, d));
  el.append(page);
}

const V = ':root[data-look="v7"] .sw7';
const CSS = `
${V} .sw7-rows { display: grid; gap: 2px; }
${V} .sw7-row { display: grid; grid-template-columns: minmax(120px, 240px) minmax(0, 1fr) minmax(64px, auto); align-items: center; gap: 14px; min-height: 44px; padding: 6px 8px; margin: 0 -8px;
  border: 0; border-radius: 8px; background: transparent; font: inherit; color: inherit; text-align: left; width: calc(100% + 16px); transition: background-color 120ms ease; }
${V} .sw7-row.tap { cursor: pointer; }
${V} .sw7-row:hover, ${V} .sw7-row:focus-visible { background: var(--hover, rgba(127,127,127,.08)); outline: none; }
${V} .sw7-row:focus-visible { box-shadow: var(--focus); }
${V} .sw7-row.tap:active { transform: scale(.995); }
${V} .sw7-l { display: grid; min-width: 0; }
${V} .sw7-l b { font-size: 13.5px; font-weight: 600; color: var(--ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
${V} .sw7-l small { font-size: 12px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
${V} .sw7-trk { display: grid; gap: 3px; align-content: center; min-width: 0; }
${V} .sw7-br { display: block; height: 14px; border-radius: 0 4px 4px 0; background: var(--data); }
${V} .sw7-gh { display: block; height: 5px; border-radius: 0 3px 3px 0; background: var(--v7-cmp); }
${V} .sw7-v { display: inline-flex; align-items: center; justify-content: flex-end; gap: 8px; font-size: 13.5px; font-weight: 600; color: var(--ink); font-variant-numeric: tabular-nums; white-space: nowrap; }
${V} .st7-lg .sw.ghost { height: 5px; width: 14px; border-radius: 2px; background: var(--v7-cmp); }
${V} .sw7-chip { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 999px; font-size: 11.5px; font-weight: 600; background: var(--good-bg); color: var(--good); }
${V} .sw7-chip.warn { background: var(--warn-bg); color: var(--warn, var(--ink-2)); }
${V} .sw7-chip.bad { background: var(--bad-bg, var(--warn-bg)); color: var(--bad, var(--ink-2)); }
${V} .sw7-chip svg { width: 12px; height: 12px; }
:root[data-look="v7"] .sw7-sheet .sw7-open { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 18px 20px; border-radius: 12px; background: var(--surface-2, var(--surface));
  box-shadow: inset 0 0 0 1px var(--line); color: var(--ink); text-decoration: none; transition: box-shadow 120ms ease, transform 120ms ease; }
:root[data-look="v7"] .sw7-sheet a.sw7-open:hover { box-shadow: inset 0 0 0 1.5px var(--data); }
:root[data-look="v7"] .sw7-sheet a.sw7-open:active { transform: scale(.99); }
:root[data-look="v7"] .sw7-sheet a.sw7-open:focus-visible { outline: none; box-shadow: var(--focus); }
:root[data-look="v7"] .sw7-sheet .sw7-open span { display: grid; gap: 2px; min-width: 0; }
:root[data-look="v7"] .sw7-sheet .sw7-open b { font-size: 18px; font-weight: 650; }
:root[data-look="v7"] .sw7-sheet .sw7-open small { font-size: 12.5px; color: var(--muted); overflow-wrap: anywhere; }
@media (max-width: 600px) { ${V} .sw7-row { grid-template-columns: minmax(0, 1fr) minmax(64px, auto); gap: 4px 10px; } ${V} .sw7-trk { grid-column: 1 / -1; grid-row: 2; } }
@media (prefers-reduced-motion: reduce) { ${V} .sw7-row, :root[data-look="v7"] .sw7-open { transition: none; } ${V} .sw7-row.tap:active, :root[data-look="v7"] .sw7-sheet a.sw7-open:active { transform: none; } }
`;
export { CSS as SW7_CSS };
