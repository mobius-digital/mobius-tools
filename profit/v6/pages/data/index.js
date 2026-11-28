/* #/data: the proof page. Every metric for the brand on screen as a plain table, with its source, window, as-of,
   state, compare and whether its breakdown adds up; then the goals, the calls and the changes. Plain DOM only
   (no kit), so it proves the foundation on its own. */

import { CATALOG } from '../../defs.js';
import { metrics, changes, todayByHour } from '../../metrics.js';
import { goalFor, breakEvenFor } from '../../goals.js';
import { callsFor, toDecide, warRoomCall } from '../../calls.js';
import { fmtValue, relativeTime, pct, NONE } from '../../fmt.js';
import { modelLabel } from '../../sources.js';
import { session } from '../../session.js';

const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null) n.setAttribute(k, v);
  for (const k of kids.flat()) if (k != null) n.append(k.nodeType ? k : String(k));
  return n;
};
const cell = (v, cls) => el('td', cls ? { class: cls } : {}, v == null || v === '' ? '' : v);
function table(caption, heads, rows) {
  return el('section', { class: 'dp-sec' }, el('h2', {}, caption),
    el('div', { class: 'dp-scroll' }, el('table', { class: 'dp-t' },
      el('thead', {}, el('tr', {}, heads.map(x => el('th', { scope: 'col' }, x)))),
      el('tbody', {}, rows))));
}
const sumOf = bd => bd.rows.reduce((t, r) => t + (r.negative ? -r.value : r.value), 0);
const addsUp = m => {
  const bd = m.breakdown;
  if (!bd) return '';
  if (bd.kind === 'formula') return 'formula';
  return Math.abs(sumOf(bd) - (m.value || 0)) < 0.011 ? `yes (${bd.rows.length} rows)` : `NO: ${sumOf(bd).toFixed(2)}`;
};
const STYLE = `.dp{display:grid;grid-template-columns:minmax(0,1fr);gap:24px;max-width:1680px;grid-column:1/-1;width:100%}.dp-sec h2{margin:0 0 8px;font-size:16px;line-height:24px;font-weight:600}
.dp-scroll{overflow-x:auto;border-radius:10px;box-shadow:0 0 0 1px var(--line,rgba(28,20,10,.08))}
.dp-t{width:100%;border-collapse:collapse;font-size:13px;line-height:20px;font-variant-numeric:tabular-nums}
.dp-t th{position:sticky;top:0;text-align:left;font-size:12px;font-weight:600;color:var(--muted,#6B655D);background:var(--surface-2,#FAF8F5);padding:4px 8px;white-space:nowrap}
.dp-t td{padding:4px 8px;border-top:1px solid var(--line,rgba(28,20,10,.08));white-space:nowrap;vertical-align:top}
.dp-t td.n{text-align:right}.dp-t td.w{white-space:normal;min-width:240px;max-width:520px}.dp-t td.bad{color:var(--bad,#C9184A);font-weight:600}
.dp-note{margin:0;font-size:13px;color:var(--muted,#6B655D)}`;

export default {
  title: 'Data',
  controls: ['range', 'compare', 'attribution', 'mode'],
  async load(ctx) {
    const brand = ctx.brand || (ctx.route.view === 'agency' ? 'all' : session().brands[0] || 'all');
    const win = brand === 'all' ? ctx.win : ctx.win;
    const opts = { compare: ctx.compare, model: ctx.attribution };
    const keys = Object.keys(CATALOG);
    const [list, calls, decide, war, hours, ch, goals, be] = await Promise.all([
      metrics(keys, brand, win, opts),
      callsFor(brand, { win }), toDecide(brand), brand === 'all' ? null : warRoomCall(brand),
      brand === 'all' ? null : todayByHour(brand), changes(brand, win),
      Promise.all(['store_mer', 'roas', 'cpa', 'sales', 'spend'].map(m => goalFor(brand, m, { platform: m === 'roas' || m === 'cpa' ? 'meta' : undefined }))),
      Promise.all(['store_mer', 'roas'].map(m => breakEvenFor(brand, m))),
    ]);
    return { brand, win, list, calls, decide, war, hours, ch, goals, be };
  },
  render(root, ctx, d) {
    const style = el('style'); style.textContent = STYLE;
    const name = d.brand === 'all' ? 'All brands' : d.brand.name;
    const head = el('p', { class: 'dp-note' }, `${name}. ${d.win.label}, ${d.win.dates} (${d.win.tz}). Results by ${modelLabel(ctx.attribution, 'meta')}. Mode: ${d.calls.mode}.`);
    const mrows = d.list.map(m => el('tr', {},
      cell(m.key), cell(m.label), cell(fmtValue(m.value, m.format, { cur: m.currency }), 'n'),
      cell(m.source ? m.source.name : NONE), cell(m.source && m.source.note), cell(m.window.dates), cell(m.asOf ? relativeTime(m.asOf) : ''),
      cell(m.state, m.state === 'error' ? 'bad' : null), cell(m.stateNote, 'w'),
      cell(m.compare ? `${fmtValue(m.compare.value, m.format)} (${m.compare.deltaPct == null ? NONE : pct(m.compare.deltaPct, { signed: true, digits: 1 })})` : '', 'n'),
      cell(m.goal ? `${m.goal.name} [${m.goal.rung}]` : ''), cell(m.attribution ? modelLabel(m.attribution, 'meta') : ''), cell(m.includes),
      cell(addsUp(m), /^NO/.test(addsUp(m)) ? 'bad' : null), cell(m.ordersRoute ? `${m.ordersRoute.by} ${m.ordersRoute.id}` : '')));
    const grows = [...d.goals, ...d.be].map(g => el('tr', {}, cell(g.measure), cell(g.name), cell(g.value == null ? NONE : fmtValue(g.value, g.format), 'n'), cell(g.rung), cell(g.source ? g.source.note || g.source.name : '')));
    const all = d.war ? [d.war, ...d.calls.calls] : d.calls.calls;
    const crows = all.map(c => el('tr', {}, cell(c.level), cell(c.objectName), cell(c.label), cell(c.kind), cell(c.origin), cell(c.reason, 'w'), cell(c.rule, 'w'),
      cell(c.facts.map(f => `${f.label}: ${f.value}`).join('; '), 'w'), cell(c.goal ? c.goal.name : ''), cell(c.action ? c.action.summary : 'No action'),
      cell(c.expired ? 'yes' : ''), cell(c.handsOff ? 'yes' : ''), cell(c.aiNote, 'w')));
    const hrows = d.hours && d.hours.hours.length ? d.hours.hours.map(x => el('tr', {}, cell(x.hour), cell(fmtValue(x.sales, 'money'), 'n'), cell(fmtValue(x.spend, 'money'), 'n'), cell(fmtValue(x.mer, 'ratio'), 'n'))) : [el('tr', {}, cell(d.hours ? d.hours.stateNote : 'All brands: per brand only'))];
    const chrows = d.ch.rows.map(r => el('tr', {}, cell(r.at), cell(r.brandName), cell(r.actor), cell(r.category), cell(r.objectName), cell(r.summary, 'w'), cell(r.folded ? 'folded ' + r.folded : '')));
    root.append(style, el('div', { class: 'dp' }, head,
      table('Metrics', ['Key', 'Label', 'Value', 'Source', 'Source note', 'Window', 'As of', 'State', 'State note', 'Compare', 'Goal', 'Attribution', 'Includes', 'Adds up', 'Orders'], mrows),
      table('Goals and break-even', ['Measure', 'Name', 'Value', 'Rung', 'From'], grows),
      table(`Suggestions (${d.decide.count} to decide)`, ['Level', 'Object', 'Chip', 'Kind', 'Origin', 'Reason', 'Rule', 'Facts', 'Goal', 'Action', 'Expired', 'Hands off', 'AI note'], crows.length ? crows : [el('tr', {}, cell(d.calls.mode === 'data' ? 'Data only mode: no suggestions' : 'No suggestions'))]),
      table('Today by the hour', ['Hour', 'Sales', 'Spend', 'MER'], hrows),
      table(`Changes (${d.ch.counts.total}, ${d.ch.counts.folded} folded)`, ['At', 'Brand', 'Who', 'Category', 'Object', 'Summary', 'Echo'], chrows)));
    ctx.setHead({ title: 'Data', sub: name + ', every number with its source' });
  },
};
