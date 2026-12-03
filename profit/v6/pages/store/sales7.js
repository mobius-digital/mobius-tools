/* Store > Sales, the new look (look.js isV7; Cole's Dec 1 walkthrough: "decent but unclear what to look at; sales-by-day
   table weird"). Drawn by sales.js render() when html[data-look="v7"] is on; the old look never runs a line of it.
   Benchmark: Triple Whale's Summary and its sales pop-up (the number, the change, then the period against the one before).

   Top to bottom, and nothing else:
     sentence   what to look at, in one plain sentence from the tiles' own changes (model.js salesSentence)
     numbers    Store sales, Orders, AOV, New customers, each with its change
     chart      store sales by day (week or month on a long range) against the compare period, the shared tooltip
                (kit/hovertip.js chartHover through metric/v7.js columnsChart); one day draws by the hour as before
     parts      orders and AOV (store sales = orders x AOV) as two lines against the compare period; new and returning
                orders as one split bar; the sales channels as a split bar when Amazon or TikTok Shop sold
     walk       the sales breakdown, unchanged (the Refunds row and its "N cancelled orders ($X) not counted" line)
     days       the day table, folded under "Show the days"
   Every number comes from salesRead (metrics.js); nothing here works one out beyond shares of a whole. */

import { h, addStyles, numText, dataTable, errorState, grainFor, grainLabel, grainToggle, bucketize, bucketRatio, bucketTick } from '../../kit.js';
import { block } from '../../kit/blocks.js';
import { addsUp } from '../../kit/layout.js';
import { pointName } from '../../kit/ember.js';
import { tipTitle, deltaPct, deltaText, markHover } from '../../kit/hovertip.js';
import { settingNow, saveSetting } from '../../data.js';
import { scopeOf } from '../../metrics.js';
import { columnsChart, linesChart, V7_CSS } from '../metric/v7.js';
import { salesSentence, splitParts } from './model.js';

const okN = v => v != null && v !== '' && isFinite(+v);
const isPhone = () => typeof matchMedia === 'function' && matchMedia('(max-width: 600px)').matches;

/** The day table folded under "Show the days" (closed). d.days: salesByDay; its total row is the tiles. */
export function daysFold(ctx, d) {
  const t = d.days, cur = ctx.brand.currency;
  if (!t || !t.rows || !t.rows.length) return null;
  const rows = t.rows.map(r => ({ ...r, id: r.date, name: pointName(r.date) }));
  const check = addsUp(rows, t.total, ['sales', 'orders', 'newCustomers', 'spend']);
  const columns = [
    { id: 'name', label: 'Day', format: 'text', pinned: true, value: r => r.date, cell: r => r.name },
    { id: 'sales', label: 'Store sales', format: 'money' },
    { id: 'orders', label: 'Orders', format: 'count' },
    { id: 'aov', label: 'AOV', format: 'money_precise' },
    { id: 'newCustomers', label: 'New customers', format: 'count' },
    { id: 'spend', label: 'Ad spend', format: 'money' },
    { id: 'mer', label: 'Store MER', format: 'ratio' },
  ];
  const tb = dataTable({ id: 'store.sales.days', label: 'Sales by day', columns, rows, total: { ...t.total, name: 'Total' }, currency: cur, sort: { by: 'name', dir: 'desc' }, chooser: false, views: false });
  const off = check.off.map(o => ({ sales: 'store sales', orders: 'orders', newCustomers: 'new customers', spend: 'ad spend' }[o.key]));
  return h('details', { class: 'st7-fold' },
    h('summary', null, h('span', null, 'Show the days'), h('small', null, rows.length + (rows.length === 1 ? ' day' : ' days'))),
    h('div', { class: 'st7-days' }, tb.el,
      !check.ok ? h('p', { class: 'st7-note' }, 'The days do not add up to the total for ' + off.join(' and ') + (t.spendNote ? ': ' + t.spendNote : '') + '.') : null));
}

/** One split bar: the parts of one whole side by side, the share on each, a row per part under it. */
export function splitBar(parts, { format = 'count', cur, label } = {}) {
  const P = splitParts(parts);
  if (!P.length) return null;
  const val = v => numText(v, format, { cur });
  const pct = s => Math.round(s * 100) + '%';
  const bar = h('div', { class: 'st7-split', role: 'img', 'aria-label': (label ? label + ': ' : '') + P.map(p => p.label + ' ' + pct(p.share)).join(', ') },
    P.map((p, i) => {
      const seg = h('div', { class: 'st7-sp k' + i, style: { flexGrow: String(p.value) } }, p.share >= 0.12 ? h('span', null, pct(p.share)) : null);
      markHover(seg, () => ({ title: p.label, rows: [{ name: format === 'count' ? 'Orders' : 'Sales', value: val(p.value), sw: 'none' }, { name: 'Share', value: pct(p.share), sw: 'none' }] }));
      return seg;
    }));
  const list = h('ul', { class: 'st7-sl' }, P.map((p, i) => h('li', null, h('i', { class: 'k' + i, 'aria-hidden': 'true' }), h('span', null, p.label), h('b', { class: 'num' }, val(p.value)), h('small', { class: 'num' }, pct(p.share)))));
  return h('div', { class: 'st7-splitbox' }, bar, list);
}

function card(title, when, ...kids) {
  return h('section', { class: 'st7-card' }, h('header', { class: 'st7-h' }, h('h2', null, title), when ? h('span', { class: 'st7-when' }, when) : null), ...kids);
}

/* one headline number for a small chart: the number, its change against the compare period */
function headline(m, cmpWord) {
  const c = m && m.compare && okN(m.compare.deltaPct) ? m.compare.deltaPct : null;
  const tone = c == null || Math.abs(c) < 0.005 ? '' : c > 0 ? ' up' : ' down';
  return h('div', { class: 'st7-hl' }, h('span', { class: 'st7-hl-l' }, m.label),
    h('b', { class: 'num' }, okN(m.value) ? numText(+m.value, m.format, { cur: m.currency }) : 'Not in yet'),
    c != null ? h('span', { class: 'st7-chg' + tone }, deltaText(c) + (cmpWord ? ' ' + cmpWord : '')) : null);
}

/* the series at a grain: buckets of this period, the compare buckets slot by slot */
function seriesAt(m, g, win, cw) {
  const bk = bucketize(m.series || [], g, { from: win.from, to: win.to });
  const cb = cw && m.compareSeries ? bucketize(m.compareSeries, g, { from: cw.from, to: cw.to }) : null;
  return { bk, cb };
}
const tipFor = ({ bk, cb, g, name, cmpName, format, cur }) => (i, v, pv) => ({
  title: tipTitle(bk[i] && bk[i].key, g) + (bk[i] && bk[i].full === false ? ` (${bk[i].days} days)` : ''),
  lines: [{ cls: 'cur', label: name, value: okN(v) ? numText(v, format, { cur }) : 'No data' },
    cb && cb[i] ? { cls: 'cmp', label: cmpName + ', ' + tipTitle(cb[i].key, g), value: okN(pv) ? numText(pv, format, { cur }) : 'No data' } : null].filter(Boolean),
  note: okN(v) && okN(pv) && deltaPct(v, pv) != null ? deltaText(deltaPct(v, pv)) + ' against ' + cmpName.toLowerCase() : null });

/** renderSalesV7(el, ctx, d, parts): appends the page. parts: { tileFor, walkBlock, hourChart, sampleCharts } from sales.js
    (the old look's own pieces, shared so both looks print the same tiles and the same walk). */
export function renderSalesV7(el, ctx, d, { tileFor, walkBlock, hourChart, sampleCharts }) {
  addStyles('mx-v7-styles', V7_CSS);
  addStyles('st7-styles', CSS);
  const win = ctx.win, cur = ctx.brand.currency, s = d.sales;
  const cw = s.compare && s.compare.window ? s.compare.window : null;
  const cmpWord = cw ? 'vs ' + cw.dates : null;
  const cmpName = cw ? (cw.kind === 'year' ? 'Last year' : cw.kind === 'week' ? 'A week back' : 'Before') : null;
  const page = h('div', { class: 'st st7' });

  /* 1. the sentence, then the headline numbers */
  const say = salesSentence(d, win, { money: v => numText(v, 'money', { cur }), count: v => numText(v, 'count') });
  if (say) page.append(h('p', { class: 'st7-say' }, say));
  page.append(h('div', { class: 'st-tiles', style: { '--tc': '4' } }, [tileFor(s, { cmpWord }), tileFor(d.orders, { cmpWord }), tileFor(d.aov, { cmpWord }), tileFor(d.nc, { cmpWord })]),
    h('p', { class: 'st-scope' }, 'Store sales: ' + scopeOf(s).label));

  /* 2. the main chart, and the orders and AOV lines at the same grain */
  if (win.days === 1) {
    page.append(hourChart());
  } else {
    const main = h('div'), pair = h('div', { class: 'st7-pair' });
    const segBox = h('div', { class: 'st7-seg' });
    const when = h('span', { class: 'st7-when' });
    const draw = () => {
      const info = grainFor(win, settingNow('store:sales:grain', null));
      const g = info.grain;
      const S = seriesAt(s, g, win, cw);
      when.textContent = win.dates + ' · ' + grainLabel(g);
      segBox.replaceChildren(...[grainToggle({ info, onChange: id => { saveSetting('store:sales:grain', id); draw(); } })].filter(Boolean));
      if (!S.bk.length) { main.replaceChildren(errorState({ title: 'Store sales did not load', text: s.stateNote || 'Nothing was read for these dates.' })); pair.replaceChildren(); return; }
      const curV = S.bk.map(b => (okN(b.value) ? +b.value : null));
      const prevV = S.cb ? S.bk.map((_, i) => (S.cb[i] && okN(S.cb[i].value) ? +S.cb[i].value : null)) : null;
      const labels = S.bk.map(b => bucketTick(b, g));
      main.replaceChildren(...[
        h('div', { class: 'st7-lg' }, h('span', null, h('i', { class: 'sw bar' }), win.dates), prevV ? h('span', null, h('i', { class: 'sw cmpc' }), cw.dates) : null),
        columnsChart({ cur: curV, prev: prevV, labels, format: 'money', height: isPhone() ? 220 : 300, names: { cur: 'Store sales', prev: cw ? cw.dates : null },
          tipTitle: tipFor({ bk: S.bk, cb: S.cb, g, name: 'Store sales', cmpName: cmpName || 'Before', format: 'money', cur }) }),
        s.seriesNote ? h('p', { class: 'st7-note' }, s.seriesNote + '.') : null].filter(Boolean));
      /* orders (a count by bucket) and AOV (sales over orders per bucket, never a mean of daily AOVs) */
      const o = d.orders;
      const O = seriesAt(o, g, win, cw);
      const A = bucketRatio(s.series || [], o.series || [], g, { from: win.from, to: win.to });
      const AC = cw && s.compareSeries && o.compareSeries ? bucketRatio(s.compareSeries, o.compareSeries, g, { from: cw.from, to: cw.to }) : null;
      const line = (m, bk, cb, format) => {
        if (!bk.length || !bk.some(b => okN(b.value))) return null;
        const v = bk.map(b => (okN(b.value) ? +b.value : null));
        const p = cb ? bk.map((_, i) => (cb[i] && okN(cb[i].value) ? +cb[i].value : null)) : null;
        const pp = p && p.some(okN) ? p : null;
        return h('div', { class: 'st7-mini' }, headline(m, null),
          h('div', { class: 'st7-lg' }, h('span', null, h('i', { class: 'sw ln' }), win.dates), pp && cw ? h('span', null, h('i', { class: 'sw dsh' }), cw.dates) : null),
          linesChart({ cur: v, prev: pp, labels: bk.map(b => bucketTick(b, g)), format, height: 170, fill: false, fit: format !== 'count', names: { cur: m.label, prev: cw ? cw.dates : null },
            tipTitle: tipFor({ bk, cb, g, name: m.label, cmpName: cmpName || 'Before', format, cur }) }));
      };
      pair.replaceChildren(...[line(o, O.bk, O.cb, 'count'), line(d.aov, A, AC, 'money_precise')].filter(Boolean));
    };
    draw();
    page.append(card('Store sales ' + (cw ? 'against ' + (cw.kind === 'year' ? 'last year' : cw.kind === 'week' ? 'a week back' : 'the period before') : 'by day'), null, h('div', { class: 'st7-row' }, when, segBox), main));
    /* orders and AOV are the online store's: the equation only holds when Store sales is the online store alone */
    const mixed = Array.isArray(s.channelsIncluded) && s.channelsIncluded.length > 0;
    const pairCard = card('Orders and AOV', mixed ? 'Online store only' : 'Store sales = orders × AOV', pair);
    if (pair.children.length) page.append(pairCard);
  }

  /* 3. who bought and where: new and returning orders, and the channels when Amazon or TikTok Shop sold */
  const br = d.orders && d.orders.breakdown && Array.isArray(d.orders.breakdown.rows) ? d.orders.breakdown.rows : null;
  const nr = br ? splitBar(br.filter(r => r.id === 'new' || r.id === 'returning').map(r => ({ id: r.id, label: r.id === 'new' ? 'New customers' : 'Returning customers', value: r.value })), { format: 'count', label: 'Orders by new and returning customers' }) : null;
  const ch = d.channels && d.channels.show ? splitBar(d.channels.rows.map(r => ({ id: r.id, label: r.label, value: r.sales })), { format: 'money', cur, label: 'Sales by channel' }) : null;
  if (nr || ch) {
    const newShare = nr ? splitParts(br.filter(r => r.id === 'new' || r.id === 'returning').map(r => ({ id: r.id, value: r.value }))).find(p => p.id === 'new') : null;
    page.append(h('div', { class: 'st7-two' + (nr && ch ? '' : ' one') },
      nr ? card('New and returning orders', win.dates, newShare ? h('p', { class: 'st7-lead' }, Math.round(newShare.share * 100) + '% of orders came from new customers.') : null, nr) : null,
      ch ? card('Sales by channel', win.dates, ch) : null));
  }

  /* 4. the sales breakdown as it is (the Refunds row and its cancelled orders line), 5. the days folded */
  const walk = walkBlock();
  if (walk) page.append(walk);
  const fold = daysFold(ctx, d);
  if (fold) page.append(fold);
  const [heat, hist] = sampleCharts();
  page.append(...[heat, hist].filter(Boolean));
  el.append(page);
}

const V = ':root[data-look="v7"] .st7';
const CSS = `
${V} { gap: 20px; }
${V} > * { min-width: 0; }
${V} .st7-say { margin: 4px 0 0; max-width: 62ch; font-family: 'Bricolage Grotesque', inherit; font-size: 23px; line-height: 1.32; font-weight: 500; letter-spacing: -.012em; color: var(--ink); text-wrap: pretty; }
${V} .st-scope { margin: -10px 0 0; }
${V} .st7-card { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; padding: 20px 24px; border-radius: var(--r-card); background: var(--surface); box-shadow: var(--sh-1); min-width: 0; }
${V} .st7-card > * { min-width: 0; }
${V} .st7-h { display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 14px; }
${V} .st7-h h2 { margin: 0; font-size: 16px; font-weight: 650; color: var(--ink); letter-spacing: -.005em; }
${V} .st7-when { font-size: 12.5px; color: var(--muted); }
${V} .st7-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: -8px; }
${V} .st7-seg:empty { display: none; }
${V} .st7-lg { display: flex; flex-wrap: wrap; gap: 8px 18px; margin-bottom: 6px; font-size: 12px; color: var(--muted); }
${V} .st7-lg span { display: inline-flex; align-items: center; gap: 6px; }
${V} .st7-lg .sw { display: inline-block; width: 10px; height: 10px; border-radius: 3px; }
${V} .st7-lg .sw.bar { background: var(--data); }
${V} .st7-lg .sw.cmpc { background: var(--v7-cmp); width: 5px; }
${V} .st7-lg .sw.ln { height: 0; width: 14px; border-radius: 0; border-top: 2.25px solid var(--data); }
${V} .st7-lg .sw.dsh { height: 0; width: 14px; border-radius: 0; border-top: 2px dashed var(--v7-cmp); }
${V} .st7-note { margin: 0; font-size: 12px; color: var(--muted); }
${V} .st7-lead { margin: 0; font-size: 15px; line-height: 1.45; font-weight: 600; color: var(--ink); }
${V} .st7-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 28px; }
${V} .st7-mini { display: grid; gap: 8px; min-width: 0; }
${V} .st7-hl { display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 10px; }
${V} .st7-hl-l { width: 100%; font-size: 12.5px; color: var(--muted); font-weight: 500; }
${V} .st7-hl b { font-family: 'Bricolage Grotesque', inherit; font-size: 24px; line-height: 1.1; font-weight: 600; letter-spacing: -.01em; color: var(--ink); font-variant-numeric: tabular-nums; }
${V} .st7-chg { font-size: 12.5px; color: var(--ink-2); font-variant-numeric: tabular-nums; }
${V} .st7-chg.up { color: var(--good, var(--ink-2)); }
${V} .st7-chg.down { color: var(--bad, var(--ink-2)); }
${V} .st7-two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
${V} .st7-two.one { grid-template-columns: minmax(0, 1fr); }
${V} .st7-splitbox { display: grid; gap: 14px; }
${V} .st7-split { display: flex; gap: 2px; height: 40px; }
${V} .st7-sp { flex-basis: 0; min-width: 6px; display: flex; align-items: center; padding: 0 12px; border-radius: 6px; font-size: 13px; font-weight: 650; font-variant-numeric: tabular-nums; color: #1D1915; overflow: hidden; white-space: nowrap; transition: opacity 120ms ease; }
${V} .st7-split:hover .st7-sp:not(:hover) { opacity: .7; }
${V} .k0 { background: var(--data); }
${V} .k1 { background: var(--data-2); }
${V} .k2 { background: var(--v7-cmp); }
${V} .st7-sl { display: grid; gap: 2px; margin: 0; padding: 0; list-style: none; }
${V} .st7-sl li { display: grid; grid-template-columns: 10px minmax(0, 1fr) auto 44px; align-items: center; gap: 10px; min-height: 30px; font-size: 13px; color: var(--ink-2); border-bottom: 1px solid var(--line); }
${V} .st7-sl li:last-child { border-bottom: 0; }
${V} .st7-sl i { width: 10px; height: 10px; border-radius: 3px; }
${V} .st7-sl b { font-weight: 600; color: var(--ink); text-align: right; font-variant-numeric: tabular-nums; }
${V} .st7-sl small { font-size: 12px; color: var(--muted); text-align: right; font-variant-numeric: tabular-nums; }
${V} .st7-fold { border-radius: var(--r-card); background: var(--surface); box-shadow: var(--sh-1); padding: 0 20px; }
${V} .st7-fold > summary { display: flex; align-items: center; gap: 8px; min-height: 48px; cursor: pointer; list-style: none; font-size: 13.5px; font-weight: 600; color: var(--ink); border-radius: 6px; }
${V} .st7-fold > summary::-webkit-details-marker { display: none; }
${V} .st7-fold > summary::before { content: ''; width: 7px; height: 7px; margin: 0 4px 0 2px; border-right: 1.5px solid var(--muted); border-bottom: 1.5px solid var(--muted); transform: rotate(-45deg); transition: transform 160ms var(--ease-out, ease-out); }
${V} .st7-fold[open] > summary::before { transform: rotate(45deg); }
${V} .st7-fold > summary small { font-weight: 400; font-size: 12px; color: var(--muted); }
${V} .st7-fold > summary:focus-visible { outline: none; box-shadow: var(--focus); }
${V} .st7-days { display: grid; gap: 8px; padding: 0 0 16px; min-width: 0; overflow-x: auto; }
@media (max-width: 900px) { ${V} .st7-pair, ${V} .st7-two { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 600px) {
  ${V} .st7-say { font-size: 19px; }
  ${V} .st7-card { padding: 16px; }
  ${V} .st7-fold { padding: 0 14px; }
}
@media (prefers-reduced-motion: reduce) { ${V} .st7-fold > summary::before, ${V} .st7-sp { transition: none; } }
`;
/* shared with the other Store pages in the new look (website7.js, products7.js) */
export { CSS as ST7_CSS };
