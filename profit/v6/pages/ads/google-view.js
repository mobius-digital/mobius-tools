/* Ads > Google: KPI strip, daily chart beside "By campaign type", then one tabbed body: Campaigns | Search terms |
   Performance Max | Ads | Changes (the tab rides in the address). Spend is Google's own; credited sales are
   Triple Whale's by the model picked; Google's own conversions sit beside them, named. Read only. */

import { h, ic, swap, segmented, tooltip, numText, miniBullet, goalStatus, grainFor, grainLabel, grainToggle, lastLoadedChart, pointName } from '../../kit.js';
import { windowFor, addDays, compareWindow } from '../../window.js';
import { block, notConnected, shareButton, skeleton, errorState, empty, dataTable } from '../../kit.js';
import { platformSpend, creditedSales, roas, cpa, adsTable } from '../../metrics.js';
import { modelLabel } from '../../sources.js';
import { fmtValue, relativeTime, NONE } from '../../fmt.js';
import { dailyChart, fitChart } from './chart.js';
import { googleCampaigns, googleTerms, googleAds, googleChanges } from './reads.js';
import { googleRows, byType, termRows, termSplit, remainderRow, sumRows, deliveryOf, chartDays, matches, grainDays, zeroResult } from './model.js';
import { changeList } from './changes.js';
import { kpiStrip, healthLine, syncedItem, shortNote, pageNow, setPage, fmtv, platformEmpty, logo, pageCompare, hintAbove, dayHourChart } from './shared.js';

export async function loadGoogle(ctx) {
  const b = ctx.brand, win = ctx.win, opts = { compare: ctx.compare, model: ctx.attribution };
  const spend = await platformSpend(b, 'google', win, opts);
  if (spend.state === 'not_connected') return { notConnected: true, spend };
  const [sales, ro, cp, tree, camps] = await Promise.all([creditedSales(b, 'google', win, opts), roas(b, 'google', win, opts), cpa(b, 'google', win, opts), adsTable(b, 'google', win, opts), googleCampaigns(b, win)]);
  /* a one-day window: the 7 days to it, so the chart still shows pace on Today or Yesterday */
  let trail = null;
  if (false) { /* one day is drawn by hour now (dayHourChart) */
    const w7 = windowFor(b, { preset: 'custom', from: addDays(win.to, -6), to: win.to });
    const o7 = { compare: 'none', model: ctx.attribution, breakdown: false };
    const [s7, c7, r7] = await Promise.all([platformSpend(b, 'google', w7, o7), creditedSales(b, 'google', w7, o7), roas(b, 'google', w7, { ...o7, goal: false })]).catch(() => [null, null, null]);
    if (s7 && (s7.series || []).length > 1) trail = { win: w7, spend: s7, sales: c7, ro: r7 };
  }
  /* the chart's compare line: the same-length earlier period's credited sales by day */
  let cmpSeries = sales.compareSeries && sales.compareSeries.length ? sales.compareSeries : null;
  if (!cmpSeries && win.days > 1 && ctx.compare && ctx.compare !== 'none') {
    const cw = compareWindow(win, ctx.compare);
    const c = cw ? await creditedSales(b, 'google', cw, { compare: 'none', model: ctx.attribution, breakdown: false }).catch(() => null) : null;
    if (c && c.state !== 'error' && (c.series || []).length) cmpSeries = c.series;
  }
  return { spend, sales, ro, cp, tree, camps, trail, cmpSeries };
}


export function renderGoogle(el, ctx, d) {
  const brand = ctx.brand, win = ctx.win, cur = brand.currency;
  if (d.notConnected) { el.append(platformEmpty({ name: 'Google Ads', brandName: brand.name, holds: ['Spend, credited sales and ROAS', 'Campaigns, search terms, Performance Max and ads'] })); return; }
  const { spend, sales, ro, cp, tree, camps } = d;
  const mName = modelLabel(ctx.attribution, 'google');
  const goal = ro.goal && ro.goal.value != null ? +ro.goal.value : null;
  const goalCost = cp.goal && cp.goal.value != null ? +cp.goal.value : null;
  const rows = googleRows(camps.rows);
  const own = sumRows(rows, ['spend', 'conversions', 'value', 'clicks', 'impressions']);
  const t = (tree && tree.total) || {};
  ctx.setHead({
    asOf: spend.asOf,
    sources: [{ id: 'google', name: 'Google Ads', asOf: spend.asOf ? Date.parse(spend.asOf) : null, state: spend.state }, { id: sales.source ? sales.source.id : 'triple_whale', name: (sales.source ? sales.source.name : 'Triple Whale') + ' (results)', asOf: sales.asOf ? Date.parse(sales.asOf) : null, state: sales.state }],
    actions: [shareButton({ page: true, title: 'Ads, Google', range: win.dates, source: 'Spend: Google Ads · Results: ' + mName, brand: brand.name, target: () => el })],
  });
  /* one compare word with the top bar; a part day (Today) shows no compare that is not the same hours */
  const pc = pageCompare(ctx, 'Google');
  const cmpWord = pc.word;
  const vals = s => (s || []).map(p => p.value);
  const dates = s => (s || []).map(p => p.date);
  const cells = [
    { label: 'Spend', value: spend.value, format: 'money', src: 'google', delta: pc.keep(spend.compare), spark: vals(spend.series), sparkLabels: dates(spend.series), big: true, def: (spend.source && spend.source.note) || 'Spend as Google Ads reports it.' },
    { label: 'Credited sales', value: sales.value, format: 'money', src: sales.source && sales.source.id, delta: pc.keep(sales.compare), spark: vals(sales.series), sparkLabels: dates(sales.series), big: true,
      sub: own.value > 0 ? 'Google says ' + fmtv(own.value, 'money', cur) : null, def: 'Sales credited to Google by ' + mName + '. Google’s own conversion value is the second line.' },
    { label: 'ROAS', value: ro.value, format: 'ratio', delta: pc.keep(ro.compare), goal, goalLabel: 'Goal', big: true },
    { label: 'Cost per sale', value: cp.value, format: 'money_precise', delta: pc.keep(cp.compare), goal: goalCost, goalLabel: 'Goal', lowerIsBetter: true, big: true },
    { label: 'Google conversions', value: rows.length ? own.conversions : null, format: 'count', src: 'google', def: 'Conversions as Google Ads counts them.' },
    { label: 'Clicks', value: t.clicks ?? (rows.length ? own.clicks : null), format: 'count', src: 'google' },
    { label: 'CTR', value: t.ctr ?? null, format: 'pct', src: 'google' },
    { label: 'Cost per click', value: t.cpc ?? null, format: 'money_precise', src: 'google' },
  ];
  const note = [win.dates, pc.note || cmpWord, 'Results: ' + mName].filter(Boolean).join(' · ');
  const hl = healthLine([
    syncedItem('Google Ads', spend.asOf), syncedItem(sales.source ? sales.source.name : 'Triple Whale', sales.asOf),
    { label: 'Bid strategy and status', value: 'not connected yet', tone: 'unread' },
    { label: 'Impression share', value: 'not connected yet', tone: 'unread' },
    { label: 'Merchant Center feed', value: 'not connected yet', tone: 'unread' },
    ...([spend, sales].filter(m => m.state === 'error').map(m => ({ label: (m.source ? m.source.name : 'A read') + ' did not answer', value: shortNote(m.stateNote), tone: 'bad', icon: 'alert' }))),
  ]);

  /* the chart: grain follows the range (Cole fix 4). Google has no hourly read, so one day shows the 7 days to it
     by day; 2 to 31 days by day; 32 to 120 Day / Week; 121+ Week / Month; the compare at the same grain. */
  const one = null;
  const dayHrs = win.days === 1;
  const cs = one || { spend, sales, ro, win };
  const wide = typeof innerWidth !== 'undefined' && innerWidth >= 768;
  const gw = () => (wide ? 1000 : Math.max(300, innerWidth - 40));
  const goalLabel = 'Google goal ' + (goal != null ? numText(goal, 'ratio') : '');
  const chartBox = h('div', { class: 'ads-chart' }), chartActs = h('span', { class: 'ads-gt' });
  const chartSource = dayHrs ? 'Sales: the store · Spend: Google Ads' : 'Spend: Google Ads · Credited sales: ' + mName;
  let metaEl = null, chartRange = cs.win.dates;
  const lastDay = () => lastLoadedChart({ date: win.to, back: 7, dayName: pointName,
    load: async dt => {
      const w1 = windowFor(brand, { preset: 'custom', from: dt, to: dt });
      const o1 = { compare: 'none', model: ctx.attribution, breakdown: false };
      const [s1, c1] = await Promise.all([platformSpend(brand, 'google', w1, o1), creditedSales(brand, 'google', w1, o1)]);
      return s1.state === 'error' || s1.value == null ? null : { date: dt, spend: s1.value, sales: c1.value, roas: c1.value != null && s1.value ? c1.value / s1.value : null };
    },
    isEmpty: x => !x, render: (x, dt) => { chartRange = 'Showing ' + pointName(dt) + ', the last day that loaded'; if (metaEl) metaEl.textContent = chartRange + ' · ' + chartSource;
      return fitChart(width => dailyChart({ days: [x], goal, width, goalLabel }), gw()); } });
  const drawChart = () => {
    if (dayHrs) {
      /* one day: by hour, as on Home and the Meta tab; Google has no hourly read, so the dots are store sales */
      const c = dayHourChart({ brand, date: win.to, platform: 'Google', spend: spend.value, cur, onRange: t => { chartRange = t; if (metaEl) metaEl.textContent = t + ' · ' + chartSource; } });
      chartRange = c.range; swap(chartActs); swap(chartBox, c.el);
      return;
    }
    let days = chartDays({ spend: cs.spend.series || [], sales: (cs.sales && cs.sales.series) || [], roas: (cs.ro && cs.ro.series) || [], compare: one ? null : d.cmpSeries || null });
    let chip = null;
    if (days.length < 2 && spend.value != null && spend.state !== 'error') {
      if (!days.length) days = [{ date: win.to, spend: spend.value, salesSpend: spend.value, sales: sales.value, roas: ro.value, compareSales: null }];
      const last = days[days.length - 1].date;
      if (last !== win.to) chip = h('span', { class: 'pill quiet ads-daychip' }, pointName(last));
    }
    const g = grainFor({ from: cs.win.from, to: cs.win.to }, pageNow().grain);
    const grain = g.grain === 'hour' ? 'day' : g.grain;
    const rows = grainDays(days, grain, { from: cs.win.from, to: cs.win.to });
    const noRows = !rows.length && spend.state === 'error';
    swap(chartActs, noRows || days.length < 2 ? null : grainToggle({ info: g, onChange: v => { setPage({ grain: v === g.default ? null : v }); drawChart(); } }));
    /* Google has no hourly read: one day shows the 7 days to it, named as such (open item: an hourly source) */
    chartRange = noRows ? 'Finding the last day that loaded' : days.length < 2 ? pointName(days[0] ? days[0].date : win.to) + ' only' : (one ? '7 days to ' + pointName(win.to) : cs.win.dates) + ' · ' + grainLabel(grain);
    if (metaEl) metaEl.textContent = chartRange + ' · ' + chartSource;
    swap(chartBox, chip, rows.length
      ? fitChart(width => dailyChart({ days: rows, grain, goal, width, goalLabel, partial: !!cs.win.partial, highlight: one ? rows.length - 1 : null, compareLabel: !one && cmpWord ? 'Credited sales, ' + cmpWord.replace('vs ', '') : null }), gw())
      : spend.state === 'error' ? lastDay() : h('p', { class: 'muted' }, 'No Google spend from ' + win.dates + '.'));
  };
  drawChart();
  const chartBlock = block({ title: dayHrs ? 'Store sales by hour' : 'Spend and credited sales', range: chartRange, source: chartSource, brand: brand.name, actions: [chartActs] }, chartBox);
  metaEl = chartBlock.querySelector('.eb-meta');
  /* by campaign type: one compact share bar with its numbers beside each type */
  const types = byType(rows);
  const typeRem = remainderRow(types, { spend: spend.value }, ['spend'], { name: 'Not in a listed campaign' });
  const TCLS = ['t1', 't2', 't3', 't4', 't5', 't6'];
  const typeBody = !rows.length ? (camps.state === 'ok' ? h('p', { class: 'muted' }, 'No campaigns spent in this window.') : notConnected(camps.stateNote || 'Campaigns: not read'))
    : h('div', { class: 'g-types' },
      hoverBar('g-tbar', 'Spend by campaign type', types.map((r, i) => ({ cls: TCLS[i % TCLS.length], width: Math.max(0.5, (r.share || 0) * 100), label: r.name, lines: [fmtv(r.spend, 'money', cur) + (r.share == null ? '' : ', ' + fmtValue(r.share, 'pct') + ' of spend'), 'Google ROAS ' + fmtv(r.roas, 'ratio') + ', ' + fmtv(r.conversions, 'count') + ' conversions'] }))),
      h('div', { class: 'g-tlist' }, types.map((r, i) => h('span', { class: 'g-ti' }, h('i', { class: 'sw ' + TCLS[i % TCLS.length], 'aria-hidden': 'true' }),
        h('b', null, r.name + (r.campaigns > 1 ? ' (' + r.campaigns + ')' : '')), h('span', null, fmtv(r.spend, 'money', cur) + (r.share == null ? '' : ', ' + fmtValue(r.share, 'pct'))),
        h('span', { class: 'm' }, 'Google ROAS ' + fmtv(r.roas, 'ratio') + ', ' + fmtv(r.conversions, 'count') + ' conv.'))),
        typeRem ? h('span', { class: 'g-ti m' }, typeRem.name + ' ' + fmtv(typeRem.spend, 'money', cur)) : null));

  /* tabs */
  const TABS = [{ id: 'campaigns', label: 'Campaigns' }, { id: 'terms', label: 'Search terms' }, { id: 'pmax', label: 'Performance Max' }, { id: 'ads', label: 'Ads' }, { id: 'changes', label: 'Changes' }];
  let tab = TABS.some(x => x.id === pageNow().tab) ? pageNow().tab : 'campaigns';
  const tabBar = h('div', { class: 'g-tabs', role: 'tablist', 'aria-label': 'Google views' });
  const body = h('div', { class: 'g-body', role: 'tabpanel' });
  const drawTabs = () => swap(tabBar, ...TABS.map(x => { const b = h('button', { type: 'button', role: 'tab', 'aria-selected': String(x.id === tab) }, x.label); b.addEventListener('click', () => { tab = x.id; setPage({ tab: x.id === 'campaigns' ? null : x.id }); drawTabs(); drawBody(); }); return b; }));
  const drawBody = () => {
    swap(body, skeleton('line', 6));
    const views = { campaigns: campaignsView, terms: termsView, pmax: pmaxView, ads: adsView, changes: changesView };
    Promise.resolve(views[tab]({ brand, win, cur, rows, spend, goal, camps, tz: brand.tz })).then(n => swap(body, n), e => swap(body, errorState({ text: String((e && e.message) || e) })));
  };
  drawTabs(); drawBody();

  el.append(h('div', { class: 'ads' }, hl, kpiStrip(cells, cur, note),
    block({ title: 'By campaign type', range: win.dates, source: 'Google Ads, its own conversions', brand: brand.name, cls: 'g-typeblock' }, typeBody),
    chartBlock,
    block({ title: 'Google Ads', range: win.dates, source: 'Google Ads' + (camps.asOf ? ', read ' + relativeTime(camps.asOf) : ''), brand: brand.name, flush: true }, tabBar, body)));
}

function campaignsView({ win, cur, rows, spend, camps, goal }) {
  if (!rows.length) return camps.state === 'ok' ? empty({ title: 'No campaigns spent from ' + win.dates }) : notConnected(camps.stateNote || 'Campaigns: not read');
  const total = { name: 'Total', spend: spend.value, ...sumRows(rows, ['clicks', 'impressions', 'conversions', 'value']) };
  total.spend = spend.value;
  /* total CTR, cost per click and cost per conversion from the summed clicks, impressions and conversions over the
     listed campaigns' spend (the same rows the clicks come from) */
  const listedSpend = sumRows(rows, ['spend']).spend;
  total.ctr = total.impressions ? total.clicks / total.impressions : null;
  total.cpc = total.clicks ? listedSpend / total.clicks : null;
  total.cpa = total.conversions ? listedSpend / total.conversions : null;
  const rem = remainderRow(rows, total, ['spend'], { name: 'Not in a listed campaign' });
  const n = (id, label, format, x = {}) => ({ id, label, format, align: 'right', ...x, value: r => (r.level === 'remainder' ? null : r[id]), cell: r => (r[id] == null ? '' : fmtv(r[id], format, cur)) });
  let status = 'all', q = '';
  const keep = r => (status === 'all' || (deliveryOf(r.status) || 'Off') === status) && matches(r.name, q);
  const shown = () => { const f = rows.filter(keep); return rem && status === 'all' && !q ? [...f, rem] : f; };
  const t = dataTable({ id: 'ads.google.campaigns', label: 'Google campaigns', currency: cur, sort: { by: 'spend', dir: 'desc' }, total: { ...total, roas: listedSpend ? total.value / listedSpend : null },
    wrapNames: true, zeroFlag: { test: r => zeroResult(r, 'conversions'), label: 'No conversions' },
    rows: shown(), empty: { title: 'No campaigns on this tab', text: 'Pick another tab or clear the search.' },
    columns: [
      { id: 'name', label: 'Campaign', pinned: true, format: 'text', width: 260, value: r => r.name, cell: r => h('span', { class: 'c-nm' }, h('span', { class: 'c-nmt' }, r.name), r.type ? h('span', { class: 'c-sub' }, r.type) : null), totalCell: false },
      { id: 'delivery', label: 'Status', value: r => deliveryOf(r.status), cell: r => { const dl = deliveryOf(r.status); return dl ? h('span', { class: 'c-tag' + (dl === 'Live' ? ' live' : '') }, h('i'), dl) : ''; } },
      { ...n('budget', 'Budget a day', 'money', { source: 'google' }), cell: r => (r.budget == null ? '' : h('span', { class: 'c-nm' }, fmtv(r.budget, 'money', cur), r.budgetShared ? h('span', { class: 'c-sub' }, 'Shared') : null)) },
      n('spend', 'Spend', 'money', { source: 'google' }), n('impressions', 'Impressions', 'count', { source: 'google' }), n('clicks', 'Clicks', 'count', { source: 'google' }),
      n('ctr', 'CTR', 'pct'), n('cpc', 'Cost per click', 'money_precise'), n('conversions', 'Google conversions', 'count', { source: 'google' }), n('value', 'Google value', 'money', { source: 'google' }),
      { ...n('roas', 'Google ROAS', 'ratio'), cell: r => (r.roas == null ? '' : roasCell(r.roas, goal, r.level === 'total')) }, n('cpa', 'Cost per conversion', 'money_precise'),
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
  return h('div', { class: 'nc-list' }, t.el, h('p', { class: 'g-hl' }, 'Results here are Google’s own count. Triple Whale credit per Google campaign is not wired yet; the tiles carry it for the whole account.'),
    notConnected('Bid strategy, Learning or Limited status and impression share per campaign: not connected yet'), notConnected('Keywords with match type, max CPC and quality score: not connected yet'));
}

async function termsView({ brand, win, cur }) {
  const r = await googleTerms(brand, win);
  if (r.state !== 'ok') return notConnected(r.stateNote);
  const rows = termRows(r.rows).sort((a, b) => (b.spend || 0) - (a.spend || 0));
  if (!rows.length) return empty({ title: 'No search terms from ' + win.dates });
  const sp = termSplit(rows), tot = (sp.sold.spend || 0) + (sp.none.spend || 0);
  const head = h('div', { class: 'nc-list' },
    hoverBar('g-split', 'Search term spend', [{ cls: 'a', width: tot ? sp.sold.spend / tot * 100 : 0, label: 'Terms that converted', lines: [fmtv(sp.sold.spend, 'money', cur) + ' on ' + sp.sold.count + ' terms'] },
      { cls: 'b', width: tot ? sp.none.spend / tot * 100 : 0, label: 'No conversion', lines: [fmtv(sp.none.spend, 'money', cur) + ' on ' + sp.none.count + ' terms'] }]),
    h('p', { class: 'g-hl' }, h('b', null, fmtv(sp.sold.spend, 'money', cur)), ' on ' + sp.sold.count + ' terms that converted · ', h('b', null, fmtv(sp.none.spend, 'money', cur)), ' on ' + sp.none.count + ' with no conversion'));
  const n = (id, label, format) => ({ id, label, format, align: 'right', value: x => x[id], cell: x => (x[id] == null ? '' : fmtv(x[id], format, cur)) });
  const t = dataTable({ id: 'ads.google.terms', label: 'Search terms', currency: cur, rows, sort: { by: 'spend', dir: 'desc' },
    wrapNames: true, zeroFlag: { test: r => zeroResult(r, 'conversions'), label: 'No conversions' },
    columns: [{ id: 'name', label: 'Search term', pinned: true, format: 'text', width: 260, value: x => x.name, cell: x => h('span', { class: 'c-nm' }, h('span', { class: 'c-nmt' }, x.name), h('span', { class: 'c-sub' }, [x.campaign, x.adGroup].filter(Boolean).join(' › '))) },
      { id: 'status', label: 'Status', value: x => x.status, cell: x => x.status || '' }, n('impressions', 'Impressions', 'count'), n('clicks', 'Clicks', 'count'), n('spend', 'Spend', 'money_precise'), n('cpc', 'Cost per click', 'money_precise'),
      n('conversions', 'Conversions', 'count'), n('value', 'Value', 'money'), n('roas', 'ROAS', 'ratio')] });
  return h('div', { class: 'nc-list' }, head, t.el, notConnected('The keyword and match type each term came in on: not connected yet'));
}

async function pmaxView({ brand, win, cur }) {
  const r = await googleAds(brand, win);
  if (r.state !== 'ok') return notConnected(r.stateNote);
  const g = (r.groups || []).map((x, i) => ({ id: 'g' + i, name: x.name || 'Asset group', campaign: x.campaign || null, strength: x.strength || null, spend: num(x.spend), clicks: num(x.clicks), conversions: num(x.conversions), value: num(x.value) }));
  const n = (id, label, format) => ({ id, label, format, align: 'right', value: x => x[id], cell: x => (x[id] == null ? '' : fmtv(x[id], format, cur)) });
  const list = !g.length ? h('p', { class: 'muted' }, r.groupsError ? 'Asset groups: ' + r.groupsError : 'No Performance Max asset groups spent in this window.') :
    dataTable({ id: 'ads.google.pmax', label: 'Performance Max asset groups', currency: cur, rows: g, sort: { by: 'spend', dir: 'desc' }, wrapNames: true,
      zeroFlag: { test: x => zeroResult(x, 'conversions'), label: 'No conversions' },
      columns: [{ id: 'name', label: 'Asset group', pinned: true, format: 'text', width: 260, value: x => x.name, cell: x => h('span', { class: 'c-nm' }, h('span', { class: 'c-nmt' }, x.name), x.campaign ? h('span', { class: 'c-sub' }, x.campaign) : null) },
        { id: 'strength', label: 'Strength', value: x => x.strength, cell: x => x.strength || '' }, n('spend', 'Spend', 'money'), n('clicks', 'Clicks', 'count'), n('conversions', 'Conversions', 'count'), n('value', 'Value', 'money')] }).el;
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
  const n = (id, label, format) => ({ id, label, format, align: 'right', value: x => x[id], cell: x => (x[id] == null ? '' : fmtv(x[id], format, cur)) });
  const t = dataTable({ id: 'ads.google.ads', label: 'Google ads', currency: cur, rows: a, sort: { by: 'spend', dir: 'desc' }, wrapNames: true,
    zeroFlag: { test: x => zeroResult(x, 'conversions'), label: 'No conversions' },
    columns: [{ id: 'name', label: 'Ad', pinned: true, format: 'text', width: 300, value: x => x.name, cell: x => h('span', { class: 'c-nm' }, h('span', { class: 'c-nmt' }, x.name), x.path ? h('span', { class: 'c-sub' }, x.path) : null, x.heads ? h('span', { class: 'g-heads' }, x.heads) : null) },
      { id: 'strength', label: 'Strength', value: x => x.strength, cell: x => x.strength || '' }, n('spend', 'Spend', 'money'), n('clicks', 'Clicks', 'count'), n('conversions', 'Conversions', 'count'), n('value', 'Value', 'money')] });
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
/** A Google ROAS cell: the number, the kit's small goal bar and the word under goal (never color alone). */
function roasCell(v, goal, total) {
  const st = goalStatus(v, goal, 'up');
  return h('span', { class: 'c-gb' }, goal != null ? miniBullet({ value: v, goal, width: 44 }) : null, h('span', null, numText(v, 'ratio')), st === 'under' && !total ? h('span', { class: 'c-under' }, 'under') : null);
}
/** A thin share bar whose parts read on hover and on focus (Left / Right), each with its exact numbers. */
function hoverBar(cls, label, parts) {
  const segs = parts.map(p => { const i = h('i', { class: p.cls, tabindex: '-1', style: { width: p.width + '%' }, 'aria-label': p.label + ': ' + p.lines.join(', ') }); tooltip(i, () => [h('b', null, p.label), ...p.lines.map(l => h('span', null, l))], { delay: 0 }); return i; });
  const bar = h('div', { class: cls, role: 'group', tabindex: '0', 'aria-label': label + '. Use the arrow keys to read each part.' }, segs);
  let at = -1;
  bar.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault(); at = Math.max(0, Math.min(segs.length - 1, at + (e.key === 'ArrowRight' ? 1 : -1))); segs[at].focus();
  });
  segs.forEach((sg, i) => sg.addEventListener('focus', () => { at = i; }));
  return bar;
}
