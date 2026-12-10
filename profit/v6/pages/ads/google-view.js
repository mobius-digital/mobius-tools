/* Ads > Google: the Google tiles (the same five as Meta), "Spend and sales by day", "Google by campaign type", then one
   tabbed body: Campaigns | Search terms ("Search term spend" on top) | Performance Max | Ads | Changes (the tab rides in
   the address). Chart decisions 2026-11-29. Spend is Google's own; the tiles' sales are credited by the model picked in
   the top bar; the tables are Google's own count, and every Sales, ROAS and CPA column names its model. Read only in
   the old look. The new look (look.js isV7, the plan, step 3): plain tables (no spend bars or goal ticks; the goal read
   is the word "under" on the number), and for someone who may write a campaign's on or off switch and its daily budget
   edited in place (v7-write.js: POST /api/google/write, pause, resume and budget only; a shared budget is not offered). */

import { edgeFade } from '../../kit/edgefade.js';
import { h, ic, swap, segmented, tooltip, numText, grainFor, grainToggle, lastLoadedChart, pointName, gateChart, trendKind } from '../../kit.js';
import { hbar, stackBar, cellBar, BAR } from '../../kit/bar.js';
import { wholeColumn, columnText } from '../../kit/number.js';
import { windowFor, addDays, compareWindow } from '../../window.js';
import { block, notConnected, shareButton, skeleton, errorState, empty, dataTable } from '../../kit.js';
import { platformSpend, creditedSales, roas, cpa, adsTable } from '../../metrics.js';
import { modelLabel, modelOf, withModel, pixelModel } from '../../sources.js';
import { fmtValue, relativeTime, NONE } from '../../fmt.js';
import { dailyChart, fitChart } from './chart.js';
import { googleCampaigns, googleTerms, googleAds, googleChanges, googleCredit } from './reads.js';
import { googleRows, byType, typeRowOf, termRows, searchSplit, remainderRow, sumRows, deliveryOf, chartDays, matches, grainDays, zeroResult, tileSeries } from './model.js';
import { changeList } from './changes.js';
import { tileRow, goalUnder, srcChip, healthLine, syncedItem, shortNote, pageNow, setPage, fmtv, platformEmpty, pageCompare, hintAbove, dayHourChart } from './shared.js';
import { isV7 } from '../../look.js';
import { tilesV7, spendSalesV7 } from './top-v7.js';
import { isSample } from '../../data.js';
import { setWriter } from '../../write.js';
import { sampleWrite, sampleGoogle } from './write-sample.js';
import { v7Styles, goalNum, onOff, budgetCell } from './v7-table.js';
import { goalTone, switchState, controlsFor, googleBudgetOk, budgetText } from './v7-model.js';
import { googleSwitch, googleBudgetCheck } from './v7-write.js';

/** The page is going: sample mode puts the real write door back (the new look's switches use the sample writer). */
export function cleanupGoogle() { if (isSample()) setWriter(null); }

const G = 'Google';
export async function loadGoogle(ctx) {
  const b = ctx.brand, win = ctx.win, opts = { compare: ctx.compare, model: ctx.attribution };
  const spend = await platformSpend(b, 'google', win, opts);
  if (spend.state === 'not_connected') return { notConnected: true, spend };
  const send = (modelOf(ctx.attribution) || {}).send || 'lastPlatformClick';
  const [sales, ro, cp, tree, camps, credit] = await Promise.all([creditedSales(b, 'google', win, opts), roas(b, 'google', win, opts), cpa(b, 'google', win, opts), adsTable(b, 'google', win, opts), googleCampaigns(b, win),
    /* Triple Whale's credit per campaign (audit 2026-12-06: hub/paid sends no Google campaign rows) */
    googleCredit(b, win, send).catch(e => ({ state: 'error', stateNote: String((e && e.message) || e), byId: new Map(), rest: null }))]);
  /* the chart's compare line: the same-length earlier period's credited sales by day */
  let cmpSeries = sales.compareSeries && sales.compareSeries.length ? sales.compareSeries : null;
  if (!cmpSeries && win.days > 1 && ctx.compare && ctx.compare !== 'none') {
    const cw = compareWindow(win, ctx.compare);
    const c = cw ? await creditedSales(b, 'google', cw, { compare: 'none', model: ctx.attribution, breakdown: false }).catch(() => null) : null;
    if (c && c.state !== 'error' && (c.series || []).length) cmpSeries = c.series;
  }
  return { spend, sales, ro, cp, tree, camps, credit, cmpSeries };
}

export function renderGoogle(el, ctx, d) {
  const brand = ctx.brand, win = ctx.win, cur = brand.currency;
  if (d.notConnected) { el.append(platformEmpty({ name: 'Google Ads', brandName: brand.name, holds: ['Ad spend, sales, ROAS, orders and CPA', 'Campaigns, search terms, Performance Max and ads'] })); return; }
  const { spend, sales, ro, cp, tree, camps } = d;
  const mName = modelLabel(ctx.attribution, 'google');
  const goal = ro.goal && ro.goal.value != null ? +ro.goal.value : null;
  const goalCost = cp.goal && cp.goal.value != null ? +cp.goal.value : null;
  /* a goal that did not load says so; "No goal set" only when neither ROAS nor CPA has one (one word, not two rules) */
  const noGoal = g => (g && g.notLoaded ? 'Goal not loaded' : goal == null && goalCost == null ? 'No goal set' : null);
  const rows = googleRows(camps.rows);
  const t = (tree && tree.total) || {};
  /* the new look: who sees a campaign's switch and budget; sample mode answers them in this tab (nothing is sent) */
  const V7 = isV7();
  const v7 = V7 ? { ctl: controlsFor(ctx.session, brand) } : null;
  if (V7) { v7Styles(); if (isSample()) { setWriter(sampleWrite); sampleGoogle(rows); } }
  ctx.setHead({
    asOf: spend.asOf,
    sources: [{ id: 'google', name: 'Google Ads', asOf: spend.asOf ? Date.parse(spend.asOf) : null, state: spend.state }, { id: sales.source ? sales.source.id : 'triple_whale', name: (sales.source ? sales.source.name : 'Triple Whale') + ' (results)', asOf: sales.asOf ? Date.parse(sales.asOf) : null, state: sales.state }],
    actions: [shareButton({ page: true, title: 'Ads, Google', range: win.dates, source: 'Spend: Google Ads · Results: ' + mName, brand: brand.name, target: () => el })],
  });
  /* one compare word with the top bar; a part day (Today) shows no compare that is not the same hours */
  const pc = pageCompare(ctx, G);
  const cmpWord = pc.word;
  const hl = healthLine([
    syncedItem('Google Ads', spend.asOf), syncedItem(sales.source ? sales.source.name : 'Triple Whale', sales.asOf),
    { label: 'Bid strategy and status', value: 'not connected yet', tone: 'unread' },
    { label: 'Impression share', value: 'not connected yet', tone: 'unread' },
    { label: 'Merchant Center feed', value: 'not connected yet', tone: 'unread' },
    ...([spend, sales].filter(m => m.state === 'error').map(m => ({ label: (m.source ? m.source.name : 'A read') + ' did not answer', value: null, tip: shortNote(m.stateNote).replace(/^./, c => c.toUpperCase()), tone: 'bad', icon: 'alert' }))),
  ]);

  /* the tiles: the same five as Meta (Ad spend, Sales, ROAS, Orders, CPA), the goal under ROAS and CPA. Orders and CPA
     have no read by day for Google, so they carry no line. */
  const oneDay = win.days === 1;
  /* one day: Google has no hourly read, so the tiles carry no line (review.json "Tiles on one day" cut) */
  const tGrain = oneDay ? 'day' : (g0 => (g0 === 'hour' ? 'day' : g0))(grainFor({ from: win.from, to: win.to }, pageNow().grain).grain);
  const ts = oneDay ? { labels: [], spend: null, sales: null, roas: null } : tileSeries(chartDays({ spend: spend.series || [], sales: sales.series || [] }), tGrain, { from: win.from, to: win.to });
  const resultSrcId = sales.source && sales.source.id;
  const tileItems = [
      { key: 'google_spend', label: 'Ad spend', logo: 'google', value: spend.value, format: 'money', compare: pc.keep(spend.compare), trend: ts.spend, state: spend.state === 'error' ? 'error' : 'ok' },
      { key: 'google_sales', label: 'Sales', logo: resultSrcId, value: sales.value, format: 'money', compare: pc.keep(sales.compare), trend: ts.sales, state: sales.state === 'error' ? 'error' : 'ok' },
      { key: 'google_roas', label: 'ROAS', value: ro.value, format: 'ratio', compare: pc.keep(ro.compare), trend: ts.roas, goal, goalText: ro.state === 'error' ? null : goalUnder(goal, 'ratio', cur) || noGoal(ro.goal), state: ro.state === 'error' ? 'error' : 'ok' },
      { key: 'google_orders', label: 'Orders', logo: resultSrcId, value: t.purchases ?? null, format: 'count' },
      { key: 'google_cpa', label: 'CPA', value: cp.value, format: 'money_precise', compare: pc.keep(cp.compare), goal: goalCost, goalText: cp.state === 'error' ? null : goalUnder(goalCost, 'money', cur) || noGoal(cp.goal), state: cp.state === 'error' ? 'error' : 'ok' },
  ];
  /* the new look: the headline tiles of Home and Store > Sales, the same items (so the same numbers), no sparklines */
  const tiles = V7
    ? tilesV7({ items: tileItems, cur, cmpWord: pc.today ? null : cmpWord, partial: !!win.partial, name: G, scope: 'Spend: Google Ads. Sales and ROAS: ' + mName + '.' })
    : tileRow({ name: G, logo: 'google', sub: win.dates + ', ' + mName, cur, cmpWord: pc.today ? null : cmpWord, labels: ts.labels, trendKind: oneDay ? 'none' : trendKind({ key: 'google_spend', oneDay, grain: tGrain }), caption: null,
      tiles: tileItems });

  /* "Spend and sales by day" (the same chart as Meta). Google has no hourly read: one day is the store's sales by hour. */
  const dayHrs = win.days === 1;
  const wide = typeof innerWidth !== 'undefined' && innerWidth >= 768;
  const gw = () => (wide ? 1000 : Math.max(300, innerWidth - 40));
  const goalLabel = goal != null ? 'Goal ' + numText(goal, 'ratio') : null;
  const chartBox = h('div', { class: 'ads-chart' }), chartActs = h('span', { class: 'ads-gt' });
  const chartSource = dayHrs ? 'Store, Google Ads' : pixelModel(modelOf(ctx.attribution)) ? 'Google Ads, pixel' : 'Google Ads';
  let metaEl = null, chartRange = win.dates + ', ' + mName;
  const setRange = txt => { chartRange = txt; if (metaEl) metaEl.textContent = txt; };
  /* the title follows the grain (one chart, never a by-day and a by-week copy) */
  let chartTitle = 'Spend and sales by day';
  const setTitle = t => { chartTitle = t; const el = metaEl && metaEl.closest('.eb') && metaEl.closest('.eb').querySelector('.eb-title'); if (el) el.textContent = t; };
  const lastDay = () => lastLoadedChart({ date: win.to, back: 7, dayName: pointName,
    load: async dt => {
      const w1 = windowFor(brand, { preset: 'custom', from: dt, to: dt });
      const o1 = { compare: 'none', model: ctx.attribution, breakdown: false };
      const [s1, c1] = await Promise.all([platformSpend(brand, 'google', w1, o1), creditedSales(brand, 'google', w1, o1)]);
      return s1.state === 'error' || s1.value == null ? null : { date: dt, spend: s1.value, sales: c1.value, roas: c1.value != null && s1.value ? c1.value / s1.value : null };
    },
    isEmpty: x => !x, render: (x, dt) => { setRange('Showing ' + pointName(dt) + ', the last day that loaded, ' + mName);
      return fitChart(width => dailyChart({ days: [x], goal, width, goalLabel, salesLabel: 'Sales' }), gw()); } });
  const drawChart = () => {
    if (dayHrs) {
      const c = dayHourChart({ brand, date: win.to, platform: G, spend: spend.value, cur, onRange: setRange });
      setRange(c.range); swap(chartActs, srcChip(chartSource)); swap(chartBox, c.el);
      return;
    }
    let days = chartDays({ spend: spend.series || [], sales: (sales && sales.series) || [], roas: (ro && ro.series) || [], compare: d.cmpSeries || null });
    let chip = null;
    if (days.length < 2 && spend.value != null && spend.state !== 'error') {
      if (!days.length) days = [{ date: win.to, spend: spend.value, salesSpend: spend.value, sales: sales.value, roas: ro.value, compareSales: null }];
      const last = days[days.length - 1].date;
      if (last !== win.to) chip = h('span', { class: 'pill quiet ads-daychip' }, pointName(last));
    }
    const g = grainFor({ from: win.from, to: win.to }, pageNow().grain);
    const grain = g.grain === 'hour' ? 'day' : g.grain;
    const rws = grainDays(days, grain, { from: win.from, to: win.to });
    setTitle('Spend and sales by ' + (grain === 'week' ? 'week' : grain === 'month' ? 'month' : 'day'));
    const noRows = !rws.length && spend.state === 'error';
    swap(chartActs, noRows || days.length < 2 ? null : grainToggle({ info: g, onChange: v => { setPage({ grain: v === g.default ? null : v }); drawChart(); } }), srcChip(chartSource));
    setRange(noRows ? 'Finding the last day that loaded' : (days.length < 2 ? pointName(days[0] ? days[0].date : win.to) + ' only' : win.dates) + ', ' + mName);
    swap(chartBox, chip, rws.length
      ? V7 ? spendSalesV7({ rows: rws, grain, goal, cur, cmpName: cmpWord ? cmpWord.replace('vs ', '') : null, partial: !!win.partial, height: wide ? 280 : 220 })
        : fitChart(width => dailyChart({ days: rws, grain, goal, width, goalLabel, partial: !!win.partial, salesLabel: 'Sales', compareLabel: cmpWord ? 'Sales, ' + cmpWord.replace('vs ', '') : null }), gw())
      : spend.state === 'error' ? lastDay() : h('p', { class: 'muted' }, 'No Google spend from ' + win.dates + '.'));
  };
  drawChart();
  const chartBlock = gateChart('ads-spend-and-sales-by-day', () => block({ title: dayHrs ? 'Store sales by hour' : chartTitle, range: chartRange, brand: brand.name, actions: [chartActs] }, chartBox));
  metaEl = chartBlock && chartBlock.querySelector('.eb-meta');
  if (metaEl) metaEl.textContent = chartRange;

  /* "Google by campaign type": a ranked table (no stacked bars, no teal palette, no legend). Spend carries its share
     of Google spend as the one orange bar; Sales, ROAS (goal tick) and CPA are Google's own count, named. The total row
     is the tiles' spend, so a remainder row holds spend not in a listed campaign. */
  const typeBody = !rows.length ? (camps.state === 'ok' ? h('p', { class: 'muted' }, 'No campaigns spent in this window.') : notConnected(camps.stateNote || 'Campaigns: not read'))
    : typeTable({ rows, spend, goal, cur, v7 });
  const typeBlock = gateChart('ads-google-by-campaign-type', () => block({ title: 'Google by campaign type', range: win.dates + ', sorted by spend, ' + G, brand: brand.name, flush: true, cls: 'g-typeblock', actions: [srcChip('Google Ads')] }, typeBody));

  /* tabs */
  const TABS = [{ id: 'campaigns', label: 'Campaigns' }, { id: 'terms', label: 'Search terms' }, { id: 'pmax', label: 'Performance Max' }, { id: 'ads', label: 'Ads' }, { id: 'changes', label: 'Changes' }];
  let tab = TABS.some(x => x.id === pageNow().tab) ? pageNow().tab : 'campaigns';
  const tabBar = edgeFade(h('div', { class: 'g-tabs', role: 'tablist', 'aria-label': 'Google views' }));
  const body = h('div', { class: 'g-body', role: 'tabpanel' });
  const drawTabs = () => swap(tabBar, ...TABS.map(x => { const b = h('button', { type: 'button', role: 'tab', 'aria-selected': String(x.id === tab) }, x.label); b.addEventListener('click', () => { tab = x.id; setPage({ tab: x.id === 'campaigns' ? null : x.id }); drawTabs(); drawBody(); }); return b; }));
  const drawBody = () => {
    swap(body, skeleton('line', 6));
    const views = { campaigns: campaignsView, terms: termsView, pmax: pmaxView, ads: adsView, changes: changesView };
    Promise.resolve(views[tab]({ brand, win, cur, rows, spend, goal, camps, tz: brand.tz, v7 })).then(n => swap(body, n), e => swap(body, errorState({ text: String((e && e.message) || e) })));
  };
  drawTabs(); drawBody();

  el.append(h('div', { class: 'ads' }, hl, gateChart('ads-meta', () => tiles),
    chartBlock, typeBlock,
    block({ title: 'Google Ads', range: win.dates + ', ' + G, brand: brand.name, flush: true, actions: [srcChip('Google Ads' + (camps.asOf && !V7 ? ', read ' + relativeTime(camps.asOf) : ''))] }, tabBar, body)));
}

/** "Google by campaign type" as a table: Search, Performance Max, Shopping, Brand search, YouTube, Display, sorted by
    spend. Spend with its share of Google spend (track = 100%), Sales, ROAS with the goal tick, CPA. */
function typeTable({ rows, spend, goal, cur, v7 = null }) {
  const types = byType(rows);
  const total = { name: 'Total', spend: spend.value != null ? spend.value : sumRows(types, ['spend']).spend, ...sumRows(types, ['value', 'conversions']) };
  const listed = sumRows(types, ['spend']).spend;
  total.roas = listed ? total.value / listed : null; total.cpa = total.conversions ? listed / total.conversions : null;
  const rem = remainderRow(types, { spend: total.spend }, ['spend'], { name: 'Not in a listed campaign' });
  const all = rem ? [...types, rem] : types;
  const whole = wholeColumn(all.map(r => r.spend).concat(total.spend), 'money');
  const n = (id, label, format, x = {}) => ({ id, label, format, align: 'right', ...x, value: r => (r.level === 'remainder' ? null : r[id]) });
  return dataTable({ rowHeight: 'roomy', id: 'ads.google.types', label: 'Google by campaign type', currency: cur, sort: { by: 'spend', dir: 'desc' }, rows: all, total, wrapNames: true,
    columns: [
      { id: 'name', label: 'Campaign type', pinned: true, format: 'text', width: 200, value: r => r.name, cell: r => h('span', { class: 'c-nm' }, h('span', { class: 'c-nmt' }, r.name), r.campaigns > 1 ? h('span', { class: 'c-sub' }, r.campaigns + ' campaigns') : null), totalCell: false },
      { id: 'spend', label: 'Spend', format: 'money', align: 'right', width: 150, source: 'google', value: r => r.spend,
        cell: r => (r.spend == null ? '' : v7 || r.level === 'remainder' || r.name === 'Total' ? columnText(r.spend, 'money', { cur, whole }) : cellBar({ value: r.spend, max: total.spend || listed, format: 'money', cur, whole })) },
      n('value', withModel('Sales', 'platform', 'google'), 'money', { source: 'google' }),
      { ...n('roas', withModel('ROAS', 'platform', 'google'), 'ratio'), cell: r => (r.roas == null ? '' : v7 ? plainRoas(r.roas, goal, r.name === 'Total') : roasCell(r.roas, goal, r.name === 'Total')) },
      n('cpa', withModel('CPA', 'platform', 'google'), 'money_precise'),
    ] }).el;
}

function campaignsView({ brand, win, cur, rows, spend, camps, goal, v7 = null }) {
  if (!rows.length) return camps.state === 'ok' ? empty({ title: 'No campaigns spent from ' + win.dates }) : notConnected(camps.stateNote || 'Campaigns: not read');
  const total = { name: 'Total', spend: spend.value, ...sumRows(rows, ['clicks', 'impressions', 'conversions', 'value']) };
  total.spend = spend.value;
  /* total CTR, cost per click and CPA from the summed clicks, impressions and conversions over the listed
     campaigns' spend (the same rows the clicks come from) */
  const listedSpend = sumRows(rows, ['spend']).spend;
  total.ctr = total.impressions ? total.clicks / total.impressions : null;
  total.cpc = total.clicks ? listedSpend / total.clicks : null;
  total.cpa = total.conversions ? listedSpend / total.conversions : null;
  const rem = remainderRow(rows, total, ['spend'], { name: 'Not in a listed campaign' });
  const whole = wholeColumn(rows.map(r => r.spend).concat(total.spend), 'money');
  const n = (id, label, format, x = {}) => ({ id, label, format, align: 'right', ...x, value: r => (r.level === 'remainder' ? null : r[id]) });
  let status = 'all', q = '';
  const keep = r => (status === 'all' || (deliveryOf(r.status) || 'Off') === status) && matches(r.name, q);
  const shown = () => { const f = rows.filter(keep); return rem && status === 'all' && !q ? [...f, rem] : f; };
  /* v7: a write lands on the row at once (the next read is fresh), Undo puts it back */
  const ctl = !!(v7 && v7.ctl);
  const moved = e => { const r = rows.find(x => String(x.id) === String(e.id)); if (!r) return; if (e.status) r.status = e.status; if (e.budget != null) r.budget = e.budget; if (t.el.isConnected) { t.update(shown()); drawSeg(); } };
  const go = { brand, onDone: moved, onUndo: moved };
  const nameCell = r => {
    const nm = h('span', { class: 'c-nm' }, h('span', { class: 'c-nmt' }, r.name), r.type ? h('span', { class: 'c-sub' }, typeRowOf(r)) : null);
    if (!ctl || r.level === 'remainder' || !switchState(r.status).can) return nm;
    return h('span', { class: 'v7-row' }, onOff({ on: switchState(r.status).on, name: r.name, level: 'Google campaign', onToggle: next => googleSwitch(go, r, next) }), nm);
  };
  /* v7: cents when the budget has them ($171.50), whole dollars when it is whole (2026-12-02) */
  const budgetWhole = v7 ? 'cents' : wholeColumn(rows.map(x => x.budget), 'money');
  const budgetOf = r => {
    if (r.budget == null) return '';
    if (v7 && ctl && googleBudgetOk(r)) return budgetCell({ value: r.budget, cur, whole: budgetWhole, name: r.name, check: amt => googleBudgetCheck(go, r, amt) });
    return h('span', { class: 'c-nm' }, v7 ? budgetText(r.budget, cur) : columnText(r.budget, 'money', { cur, whole: budgetWhole }), r.budgetShared ? h('span', { class: 'c-sub' }, 'Shared') : null);
  };
  const t = dataTable({ rowHeight: 'roomy', id: 'ads.google.campaigns', label: 'Google campaigns', currency: cur, sort: { by: 'spend', dir: 'desc' }, total: { ...total, roas: listedSpend ? total.value / listedSpend : null },
    wrapNames: true, zeroFlag: { test: r => zeroResult(r, 'conversions'), label: 'No sales' },
    ...(v7 ? { rowClass: r => (r.level !== 'remainder' && r.name !== 'Total' && deliveryOf(r.status) === 'Off' ? 'v7-off' : '') } : {}),
    rows: shown(), empty: { title: 'No campaigns on this tab', text: 'Pick another tab or clear the search.' },
    columns: [
      { id: 'name', label: 'Campaign', pinned: true, format: 'text', width: 260, value: r => r.name, cell: v7 ? nameCell : r => h('span', { class: 'c-nm' }, h('span', { class: 'c-nmt' }, r.name), r.type ? h('span', { class: 'c-sub' }, typeRowOf(r)) : null), totalCell: false },
      { id: 'delivery', label: 'Status', value: r => deliveryOf(r.status), cell: r => { const dl = deliveryOf(r.status); return dl ? h('span', { class: 'c-tag' + (dl === 'Live' ? ' live' : '') }, h('i'), dl) : ''; } },
      { ...n('budget', v7 ? 'Daily budget' : 'Budget a day', 'money', { source: 'google' }), ...(v7 ? { width: 112 } : {}), cell: v7 ? budgetOf : r => (r.budget == null ? '' : h('span', { class: 'c-nm' }, columnText(r.budget, 'money', { cur, whole: wholeColumn(rows.map(x => x.budget), 'money') }), r.budgetShared ? h('span', { class: 'c-sub' }, 'Shared') : null)) },
      { ...n('spend', 'Spend', 'money', { source: 'google' }), width: 120, cell: r => (r.spend == null ? '' : v7 || r.level === 'remainder' || r.name === 'Total' ? columnText(r.spend, 'money', { cur, whole }) : cellBar({ value: r.spend, max: total.spend || listedSpend, format: 'money', cur, whole })) },
      n('value', withModel('Sales', 'platform', 'google'), 'money', { source: 'google' }), n('conversions', 'Orders, Google', 'count', { source: 'google' }),
      { ...n('roas', withModel('ROAS', 'platform', 'google'), 'ratio'), cell: r => (r.roas == null ? '' : v7 ? plainRoas(r.roas, goal, r.level === 'total' || r.name === 'Total') : roasCell(r.roas, goal, r.level === 'total' || r.name === 'Total')) }, n('cpa', withModel('CPA', 'platform', 'google'), 'money_precise'),
      n('impressions', 'Impressions', 'count', { source: 'google' }), n('clicks', 'Clicks', 'count', { source: 'google' }), n('ctr', 'CTR', 'pct'), n('cpc', 'Cost per click', 'money_precise'),
    ] });
  const count = s => rows.filter(r => (s === 'all' || (deliveryOf(r.status) || 'Off') === s) && matches(r.name, q)).length;
  const segBox = h('span', { class: 'ads-status' });
  const drawSeg = () => swap(segBox, segmented([{ id: 'all', label: 'All ' + count('all') }, { id: 'Live', label: 'Live ' + count('Live') }, { id: 'Off', label: 'Off ' + count('Off') }], status,
    v => { status = v; t.update(shown()); }, { label: 'Delivery of campaigns', size: 'sm' }), h('span', { class: 'ads-lvl' }, 'campaigns'));
  const search = h('input', { class: 'ads-search', type: 'search', placeholder: 'Search campaign name', 'aria-label': 'Search campaign name', autocomplete: 'off' });
  let tm = 0;
  search.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => { q = search.value.trim(); t.update(shown()); drawSeg(); }, 160); });
  drawSeg();
  const tools = t.el.querySelector('.tbl-tools');
  if (tools) tools.prepend(segBox, search);
  return h('div', { class: 'nc-list' }, t.el, h('p', { class: 'g-hl' }, 'Sales, orders, ROAS and CPA here are Google’s own count. Pixel credit per Google campaign is not wired yet; the tiles carry it for the whole account.'),
    notConnected('Bid strategy, Learning or Limited status and impression share per campaign: not connected yet'), notConnected('Keywords with match type, max CPC and quality score: not connected yet'));
}

/* "Search term spend" (chart decision): one bar, three parts: got a sale (orange), no sale (light orange), hidden by
   Google (outline). Each part filters the term list. */
async function termsView({ brand, win, cur, rows: campRows = [] }) {
  const r = await googleTerms(brand, win);
  if (r.state !== 'ok') return notConnected(r.stateNote);
  const rows = termRows(r.rows).sort((a, b) => (b.spend || 0) - (a.spend || 0));
  if (!rows.length) return empty({ title: 'No search terms from ' + win.dates });
  /* the campaigns the term report covers (named on its rows; Search and Shopping), so hidden = their spend less the listed terms' */
  const named = new Set(rows.map(x => x.campaign).filter(Boolean));
  const covered = named.size ? campRows.filter(c => named.has(c.name)) : campRows.filter(c => ['Search', 'Brand search'].includes(typeRowOf(c)));
  const searchSpend = covered.length ? sumRows(covered, ['spend']).spend : null;
  const sp = searchSplit(rows, searchSpend);
  const money = v => fmtv(v, 'money', cur), share = v => (v == null ? '' : ' (' + Math.round(v * 100) + '%)');
  const parts = [
    { id: 'sold', label: 'Got a sale ' + money(sp.sold.spend) + share(sp.sold.share), value: sp.sold.spend, kind: 'data', logo: false },
    { id: 'none', label: 'No sale ' + money(sp.none.spend) + share(sp.none.share), value: sp.none.spend, kind: 'part', logo: false },
    ...(sp.hidden && sp.hidden.spend > 0 ? [{ id: 'hidden', label: 'Hidden by Google ' + money(sp.hidden.spend) + share(sp.hidden.share), value: sp.hidden.spend, kind: 'miss', logo: false }] : []),
  ];
  const n = (id, label, format) => ({ id, label, format, align: 'right', value: x => x[id] });
  let filter = null;
  const shown = () => (filter === 'sold' ? rows.filter(x => +x.conversions > 0) : filter === 'none' ? rows.filter(x => !(+x.conversions > 0)) : filter === 'hidden' ? [] : rows);
  const t = dataTable({ rowHeight: 'roomy', id: 'ads.google.terms', label: 'Search terms', currency: cur, rows: shown(), sort: { by: 'spend', dir: 'desc' },
    wrapNames: true, zeroFlag: { test: x => zeroResult(x, 'conversions'), label: 'No sale' },
    empty: { title: 'Google does not list these terms', text: 'Search spend Google keeps back from the term report. Pick another part of the bar.' },
    columns: [{ id: 'name', label: 'Search term', pinned: true, format: 'text', width: 260, value: x => x.name, cell: x => h('span', { class: 'c-nm' }, h('span', { class: 'c-nmt' }, x.name), h('span', { class: 'c-sub' }, [x.campaign, x.adGroup].filter(Boolean).join(' › '))) },
      { id: 'status', label: 'Status', value: x => x.status, cell: x => x.status || '' }, n('impressions', 'Impressions', 'count'), n('clicks', 'Clicks', 'count'), n('spend', 'Spend', 'money_precise'), n('cpc', 'Cost per click', 'money_precise'),
      n('conversions', 'Orders, Google', 'count'), n('value', withModel('Sales', 'platform', 'google'), 'money'), n('roas', withModel('ROAS', 'platform', 'google'), 'ratio')] });
  const bar = stackBar({ parts, total: sp.total || null, format: 'money', label: 'Search term spend', height: 12, values: false });
  const filterLine = h('p', { class: 'g-hl g-filter', 'aria-live': 'polite' });
  const drawFilter = () => {
    const p = parts.find(x => x.id === filter);
    if (!p) { swap(filterLine, 'Pick a part of the bar to list its terms.'); return; }
    const all = h('button', { type: 'button', class: 'cell-link' }, 'Show every term');
    all.addEventListener('click', () => { filter = null; t.update(shown()); drawFilter(); });
    swap(filterLine, 'Showing: ', h('b', null, p.label.replace(/ \$.*$/, '')), ' · ', all);
  };
  /* each part opens its list of terms: the stack's parts are in the order given */
  bar.querySelectorAll('.bk-stack .bk').forEach((seg, i) => {
    const p = parts.filter(x => +x.value > 0)[i]; if (!p) return;
    seg.style.cursor = 'pointer';
    const pick = () => { filter = filter === p.id ? null : p.id; t.update(shown()); drawFilter(); };
    seg.addEventListener('click', pick); seg.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
  });
  drawFilter();
  const head = gateChart('ads-search-term-spend', () => h('div', { class: 'g-terms' }, h('h3', { class: 'adp-s' }, 'Search term spend', h('small', null, win.dates + ', campaigns in the term report')), bar, filterLine,
    sp.hidden == null ? h('p', { class: 'g-hl' }, 'Hidden spend is not shown: the search campaign total did not load.') : null));
  return h('div', { class: 'nc-list' }, head, t.el, notConnected('The keyword and match type each term came in on: not connected yet'));
}

async function pmaxView({ brand, win, cur }) {
  const r = await googleAds(brand, win);
  if (r.state !== 'ok') return notConnected(r.stateNote);
  const g = (r.groups || []).map((x, i) => ({ id: 'g' + i, name: x.name || 'Asset group', campaign: x.campaign || null, strength: x.strength || null, spend: num(x.spend), clicks: num(x.clicks), conversions: num(x.conversions), value: num(x.value) }));
  const n = (id, label, format) => ({ id, label, format, align: 'right', value: x => x[id] });
  const list = !g.length ? h('p', { class: 'muted' }, r.groupsError ? 'Asset groups: ' + r.groupsError : 'No Performance Max asset groups spent in this window.') :
    dataTable({ rowHeight: 'roomy', id: 'ads.google.pmax', label: 'Performance Max asset groups', currency: cur, rows: g, sort: { by: 'spend', dir: 'desc' }, wrapNames: true,
      zeroFlag: { test: x => zeroResult(x, 'conversions'), label: 'No sales' },
      columns: [{ id: 'name', label: 'Asset group', pinned: true, format: 'text', width: 260, value: x => x.name, cell: x => h('span', { class: 'c-nm' }, h('span', { class: 'c-nmt' }, x.name), x.campaign ? h('span', { class: 'c-sub' }, x.campaign) : null) },
        { id: 'strength', label: 'Strength', value: x => x.strength, cell: x => x.strength || '' }, n('spend', 'Spend', 'money'), n('clicks', 'Clicks', 'count'), n('conversions', 'Orders, Google', 'count'), n('value', withModel('Sales', 'platform', 'google'), 'money')] }).el;
  return h('div', { class: 'nc-list' }, list, notConnected('Where Performance Max spends (Search, Shopping, Display, YouTube): not connected yet'), notConnected('Products in Performance Max: not connected yet'), notConnected('Asset labels (Best, Good, Low): not connected yet'));
}

async function adsView({ brand, win, cur }) {
  const r = await googleAds(brand, win);
  if (r.state !== 'ok') return notConnected(r.stateNote);
  const a = (r.rows || []).map((x, i) => {
    const heads = (x.headlines || []).map(k => k.text).filter(Boolean);
    return { id: 'a' + i, name: x.name || (x.type ? x.type.charAt(0).toUpperCase() + x.type.slice(1) : 'Ad'), path: [x.campaign, x.ad_group].filter(Boolean).join(' › '),
      heads: heads.length ? heads.slice(0, 3).join(' · ') + (heads.length > 3 ? ' · +' + (heads.length - 3) + ' more' : '') : null,
      strength: x.strength || null, spend: num(x.spend), clicks: num(x.clicks), conversions: num(x.conversions), value: num(x.value) };
  });
  if (!a.length) return empty({ title: 'No ads from ' + win.dates });
  const n = (id, label, format) => ({ id, label, format, align: 'right', value: x => x[id] });
  const t = dataTable({ rowHeight: 'roomy', id: 'ads.google.ads', label: 'Google ads', currency: cur, rows: a, sort: { by: 'spend', dir: 'desc' }, wrapNames: true,
    zeroFlag: { test: x => zeroResult(x, 'conversions'), label: 'No sales' },
    columns: [{ id: 'name', label: 'Ad', pinned: true, format: 'text', width: 300, value: x => x.name, cell: x => h('span', { class: 'c-nm' }, h('span', { class: 'c-nmt' }, x.name), x.path ? h('span', { class: 'c-sub' }, x.path) : null, x.heads ? h('span', { class: 'g-heads' }, x.heads) : null) },
      { id: 'strength', label: 'Strength', value: x => x.strength, cell: x => x.strength || '' }, n('spend', 'Spend', 'money'), n('clicks', 'Clicks', 'count'), n('conversions', 'Orders, Google', 'count'), n('value', withModel('Sales', 'platform', 'google'), 'money')] });
  return h('div', { class: 'nc-list' }, t.el, notConnected('Results per headline and description: not connected yet'));
}

async function changesView({ brand, win }) {
  const r = await googleChanges(brand, win);
  if (r.state !== 'ok') return notConnected(r.stateNote);
  if (!r.rows.length) return empty({ title: 'No Google changes from ' + win.dates });
  const rows = r.rows.map(c => ({ at: c.at ? c.at.replace(' ', 'T') : null, who: c.who ? c.who.split('@')[0] : null, what: c.summary || '', why: [c.campaign, c.via].filter(Boolean).join(' · ') || null }));
  return h('div', null, changeList({ rows, platform: 'Google', tz: brand.tz, limit: 50, empty: 'No Google changes from ' + win.dates + '.' }),
    r.truncated ? h('p', { class: 'g-hl' }, 'Showing the first changes Google sent; the list was cut short.') : null);
}

const num = v => (v == null || v === '' || !isFinite(+v) ? null : +v);
/** v7: the ROAS number alone, the goal read as the word "under" on it (a total reads none). */
const plainRoas = (v, goal, total) => goalNum(numText(v, 'ratio'), total ? {} : goalTone(v, goal));
/** A ROAS cell: the number, the goal tick on the kit's one bar (an outline under goal) and the word under goal
    (never color alone). */
function roasCell(v, goal, total) {
  const under = goal != null && v < goal;
  const max = Math.max(v, goal || 0) * 1.25 || 1;
  return h('span', { class: 'c-gb' }, goal != null ? h('span', { class: 'c-gbar' }, hbar({ value: v, max, kind: under ? 'miss' : 'data', height: BAR.cell, tick: goal, tickLabel: 'Goal ' + numText(goal, 'ratio') })) : null,
    h('span', null, numText(v, 'ratio')), under && !total ? h('span', { class: 'c-under' }, 'under') : null);
}
