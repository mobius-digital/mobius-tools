/* Plan > Pace: is the month on course for its sales goal? One page for everyone (the client sees the same numbers).
   Order (plan 3.4): the head (month, day N of M, source, as-of), four figures (Store sales, Ad spend, Store MER against
   its goal, projected month end, "about"), Store sales vs plan (the running total, the even pace to the goal dashed,
   where the month lands as an estimate, the goal as a mark; full width), what each day left needs, the month on a
   calendar, ad spend by platform (no budget per platform is stored), past months. No goal typed for the month: one
   line "No goal set for <Month>" with a link to Brand settings, no plan line, no projection against a goal.
   The page has no range control: it goes by month (?m=YYYY-MM steps back up to 8 months). Every number comes from
   metrics.js (paceFrom and the store Metrics); the page prints. Read only. */

import { h, put, swap, iconButton, ic, addStyles, empty, errorState } from '../../kit.js';
import { block, notConnected, clientView } from '../../kit/blocks.js';
import { kpiTile } from '../../kit/tile.js';
import { lineArea } from '../../kit/ember.js';
import { barList } from '../../kit/bar.js';
import { dataTable } from '../../kit/table.js';
import { gateChart } from '../../kit/registry.js';
import { numText } from '../../kit/number.js';
import { monthGrid, meterRows } from '../gallery/parts.js';
import { GALLERY_CSS } from '../gallery/style.js';
import { isSample } from '../../data.js';
import { relativeTime, NONE } from '../../fmt.js';
import { localDate } from '../../window.js';
import { refresh } from '../../router.js';
import { loadPace } from './reads.js';
import { monthName, monthFrom, shiftMonth, span, dayName, settingsHref, isClientView } from './model.js';
import { style, hashQuery, setParams, watchMonth, stopWatch } from './style.js';
import { isV7 } from '../../look.js';
import { renderPaceV7 } from './pace7.js';

const money = v => (v == null ? NONE : numText(v, 'money'));
const ratio = v => (v == null ? NONE : numText(v, 'ratio'));
const pctOf = v => (v == null ? null : Math.round(v * 100) + '%');
const sourceText = (m, extra) => [m && m.source && m.source.name, extra, m && m.asOf ? 'as of ' + relativeTime(m.asOf) : null].filter(Boolean).join(' · ');

function stepper(month, today) {
  const cur = today.slice(0, 7), lo = shiftMonth(cur, -8);
  const go = m => { setParams({ m: m === cur ? null : m }); refresh(); };
  return h('span', { class: 'pl-step', role: 'group', 'aria-label': 'Month' },
    iconButton('chevron-left', { label: 'Month before', size: 'sm', disabled: month <= lo, onClick: () => go(shiftMonth(month, -1)) }),
    h('b', null, monthName(month) + ' ' + month.slice(0, 4)),
    iconButton('chevron-right', { label: 'Month after', size: 'sm', disabled: month >= cur, onClick: () => go(shiftMonth(month, 1)) }));
}

function tiles(d, P) {
  const cur = d.brand.currency || 'USD';
  const T = Object.fromEntries(P.tiles.map(t => [t.key, t]));
  const days = (d.sales.series || []).map(p => p.date);
  const trend = (m, format) => (m && m.series && m.series.filter(p => p.value != null).length > 1 ? { series: m.series.map(p => p.value), labels: m.series.map(p => dayName(p.date)), format } : null);
  const st = m => (m && m.state === 'error' ? 'error' : m && m.state === 'not_connected' ? 'not_connected' : 'ok');
  const s = T.store_sales, sp = T.ad_spend, mr = T.store_mer, pj = T.projected;
  const els = [
    kpiTile({ key: 'store_sales', label: 'Store sales', source: d.sales.source, value: s.value, format: 'money', cur, state: st(d.sales),
      cmp: s.plan ? `${pctOf(s.share)} of ${money(s.plan)} goal` : P.state === 'no_goal' ? 'No goal set for ' + monthName(d.month) : '',
      foot: s.planToDate > 0 ? 'Even pace to date ' + money(s.planToDate) : (days.length ? span(days[0], days[days.length - 1]) : ''), trend: trend(d.sales, 'money'), trendKind: 'day' }),
    kpiTile({ key: 'ad_spend', label: 'Ad spend', source: d.spend.source, value: sp.value, format: 'money', cur, state: st(d.spend),
      cmp: sp.plan ? `${pctOf(sp.share)} of ${money(sp.plan)} budget` : 'No budget set', foot: 'Spend from each platform', trend: trend(d.spend, 'money'), trendKind: 'day' }),
    kpiTile({ key: 'store_mer', label: 'Store MER', source: d.mer.source, value: mr.value, format: 'ratio', cur, state: st(d.mer), goal: mr.goal,
      cmp: mr.goal != null ? 'Goal ' + ratio(mr.goal) : 'No MER goal set', foot: 'Store sales over all ad spend', trend: trend(d.mer, 'ratio'), trendKind: 'day' }),
    kpiTile({ key: 'projected', label: pj.label, value: pj.value, format: 'money', cur, state: 'ok',
      cmp: pj.value == null ? (d.current ? 'Not enough days to project yet' : '') : pj.goal != null ? (pj.basis === 'about' ? 'About. ' : 'Final. ') + (pj.gap >= 0 ? money(pj.gap) + ' over the goal' : money(-pj.gap) + ' under the goal') : (pj.basis === 'about' ? 'About' : 'Final'),
      foot: d.current ? (P.projection ? P.projection.label : '') : 'The month is over' }),
  ];
  return h('div', { class: 'pl-tiles', style: { '--tc': '4' } }, els);
}

function paceChart(d, P) {
  const name = monthName(d.month);
  const goal = P.plan ? P.plan.sales : null;
  const extra = P.projectionLine ? [{ series: P.projectionLine.map(p => ({ label: p.date, value: p.value })), label: (P.projection.kind === 'forecast' ? 'If the budget is spent' : 'At this pace') + ', about ' + money(P.projection.value) }] : [];
  const chart = gateChart('plan-store-sales-vs-plan', () => lineArea({
    series: P.running.map(p => ({ label: p.date, value: p.value })),
    compare: P.planLine ? P.planLine.map(p => ({ label: p.date, value: p.value })) : null, compareLabel: 'Even pace to goal',
    extra, goal, goalLabel: goal != null ? 'Goal ' + money(goal) : null, area: true, format: 'money', width: 960, height: 320,
    seriesLabel: 'Store sales so far', title: 'Store sales vs plan, ' + name,
    tick: p => dayName(p.label), tipLabel: p => dayName(p.label) + (p.label === d.today ? ', so far' : ''),
  }));
  const say = !P.projection ? null : goal != null ? `About ${money(P.projection.value)} by ${dayName(P.running[P.running.length - 1].date)}. Goal ${money(goal)}.` : `About ${money(P.projection.value)} by the month end at this pace.`;
  return block({ title: 'Store sales vs plan', range: `${span(d.month + '-01', d.month + '-' + String(P.dim).padStart(2, '0'))} · running total by day` + (d.current ? ', today so far included' : ''), source: sourceText(d.sales), brand: d.brand.name, cls: 'pl-chart' },
    chart, say ? h('p', { class: 'pl-sent' }, say) : null,
    h('p', { class: 'pl-fn' }, 'Even pace is the goal split evenly over the days. The estimate is a scenario, not a range.' + (P.runningMatches ? '' : ' Some days are not synced yet, so the line ends under the tile.')));
}

function needBlock(d, P) {
  if (!d.current || P.state === 'no_goal' || !(P.left > 0)) return null;
  const rows = [
    P.need != null ? { label: 'Needed per day to hit the goal', value: P.need } : null,
    P.runRate != null ? { label: 'Last 7 days, per day', value: P.runRate, note: d.last7 && d.last7.window ? d.last7.window.dates : null } : null,
    P.perDay != null ? { label: 'Plan per day', value: P.perDay } : null,
  ].filter(Boolean);
  const list = rows.length ? barList({ rows, format: 'money', label: 'Store sales per day', cur: d.brand.currency }) : null;
  return block({ title: 'What each day left needs', range: `${P.left} ${P.left === 1 ? 'day' : 'days'} left in ${monthName(d.month)} · store sales per day`, source: 'Month goal and store sales', brand: d.brand.name },
    h('div', { class: 'pl-need' },
      h('div', { class: 'pl-figs' },
        h('div', null, h('small', null, 'Store sales per day to the goal'), h('b', null, P.need === 0 ? 'Goal met' : money(P.need)), h('span', null, 'the same each day left')),
        h('div', null, h('small', null, 'Ad budget left per day'), h('b', null, P.needSpend == null ? 'No budget set' : money(P.needSpend)), h('span', null, P.plan && P.plan.spend ? 'of a ' + money(P.plan.spend) + ' budget' : ''))),
      list ? list.el : null, list && list.note ? h('p', { class: 'pl-fn' }, list.note) : null));
}

function gridBlock(d, P) {
  addStyles('gallery-v6', GALLERY_CSS);
  const series = new Map((d.sales.series || []).map(p => [p.date, p.value]));
  const sale = date => { const p = d.phases.find(x => x.start && x.start <= date && (x.end || x.start) >= date); return p ? p.name : null; };
  const days = P.running.map(p => ({ date: p.date, value: p.date < d.today && series.get(p.date) != null ? series.get(p.date) : null, sale: sale(p.date) }));
  const g = gateChart('plan-store-sales', () => monthGrid({ days, format: 'money', title: 'Store sales by day, ' + monthName(d.month) }));
  return g ? block({ title: 'Store sales', range: monthName(d.month) + ' by day, closed days · sale days named', source: sourceText(d.sales), brand: d.brand.name }, g) : null;
}

function platformBlock(d) {
  const rows = ((d.spend.breakdown && d.spend.breakdown.rows) || []).filter(r => r.value != null && !r.negative).map(r => ({ label: r.label, logo: r.id === 'extra' || r.id === 'other' ? null : r.id, value: r.value }));
  const list = rows.length ? barList({ rows, format: 'money', share: true, label: 'Ad spend by platform', cur: d.brand.currency }) : null;
  const sample = gateChart('plan-budget-pace', () => meterRows({ rows: rows.map(r => ({ id: r.logo, label: r.label, value: r.value, max: Math.round(r.value / Math.max(0.05, d.pace.tiles[1].share || 0.5)), tick: d.pace.dayN && d.pace.dim ? d.pace.dayN / d.pace.dim : null, tickLabel: 'Month gone' })), format: 'money' }), { data: 'sample' });
  return block({ title: 'Ad spend by platform', range: `${monthName(d.month)} so far${list && list.note ? ' · ' + list.note : ''}`, source: sourceText(d.spend), brand: d.brand.name, actions: [h('span', { class: 'pl-tag' }, 'No budget per platform yet')] },
    list ? list.el : h('p', { class: 'pl-fn' }, 'No ad spend this month yet.'),
    sample ? h('div', null, h('h3', { class: 'pl-fn' }, 'Budget pace (sample numbers)'), sample) : null);
}

function historyBlock(d) {
  const H = d.history;
  if (!H.rows.length) return block({ title: 'Past months', range: 'Past months', source: 'Month plan', brand: d.brand.name }, h('p', { class: 'pl-fn' }, H.stateNote || 'No past months read yet'));
  const cols = [
    { id: 'name', label: 'Month', format: 'text' },
    { id: 'sales', label: 'Store sales', format: 'money' },
    { id: 'spend', label: 'Ad spend', format: 'money' },
    { id: 'mer', label: 'Store MER', format: 'ratio' },
  ];
  const lo = shiftMonth(d.today.slice(0, 7), -8);
  const rows = H.rows.map(r => ({ id: r.month, name: monthName(r.month) + ' ' + r.month.slice(0, 4), sales: r.sales, spend: r.spend, mer: r.mer, month: r.month }));
  const t = dataTable({ id: 'plan.pace.history', label: 'Past months', columns: cols, rows, views: false, chooser: false, currency: d.brand.currency,
    onRow: r => { if (r.month >= lo) { setParams({ m: r.month }); refresh(); } } });
  return block({ title: 'Past months', range: `Last ${H.rows.length} ${H.rows.length === 1 ? 'month' : 'months'} · open a month to see its pace`, source: H.source.name, brand: d.brand.name, flush: true }, t.el);
}

function render(el, ctx, d) {
  style();
  if (!ctx.brand) return put(el, empty({ title: 'Pick a brand', text: 'Pace shows one brand at a time. Choose one from the switcher at the top.' }));
  if (!d) return put(el, empty({ title: 'No numbers yet', text: 'This brand has nothing to show for this month yet.' }));
  const P = d.pace, name = monthName(d.month);
  const client = isClientView({ session: ctx.session, query: hashQuery(), sample: isSample() }) || clientView();
  /* Menu v2: the new look calls this tab Plan > Overview */
  ctx.setHead({ title: isV7() ? 'Overview' : 'Pace', sub: isV7() ? 'Store sales against the month plan' : null, ownPeriod: { label: name, reason: 'The plan goes by month' }, asOf: d.sales.asOf });
  /* the new look: its own page on the v7 kit (pace7.js), the goal set where it is read */
  if (isV7()) { el.replaceChildren(); renderPaceV7(el, d, { client, mode: ctx.mode }); return; }
  const head = h('p', { class: 'pl-head' }, stepper(d.month, d.today),
    h('span', null, d.current ? h('b', null, `Day ${P.dayN} of ${P.dim}`) : h('b', null, 'Final'), d.current ? `, ${P.left} left, today so far included` : ''),
    h('span', null, 'Store sales: ' + sourceText(d.sales)));
  const noGoal = P.state === 'no_goal' ? h('p', { class: 'pl-nogoal', role: 'status' }, 'No goal set for ' + name,
    client ? null : h('a', { href: settingsHref(d.brand) }, 'Set it in Brand settings', ic('chevron-right'))) : null;
  const missing = client ? null : notConnected('Budget pace by platform: not connected yet. No month budget per platform is stored, so each platform shows its spend and share only');
  put(el, h('div', { class: 'pl' }, head, noGoal, tiles(d, P), paceChart(d, P), needBlock(d, P), gridBlock(d, P), platformBlock(d), historyBlock(d),
    d.forecastError && !client ? h('p', { class: 'pl-fn' }, 'The forecast did not load: ' + d.forecastError + '. The estimate uses the pace so far.') : null,
    missing));
}

export default {
  title: () => (isV7() ? 'Overview' : 'Pace'),
  controls: ['mode'],
  async load(ctx) {
    if (!ctx.brand) return null;
    const today = localDate(ctx.brand.tz);
    return loadPace(ctx.brand, monthFrom(hashQuery(), today, { back: 8 }));
  },
  cleanup() { stopWatch(); },
  render(el, ctx, d) {
    if (d && ctx.brand) watchMonth(d.month, q => monthFrom(q, localDate(ctx.brand.tz), { back: 8 }), () => refresh());
    try { render(el, ctx, d); } catch (e) { console.error(e); swap(el, errorState({ title: 'Could not draw Pace', text: (e && e.message) || '' })); }
  },
};
