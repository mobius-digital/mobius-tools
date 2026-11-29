/* Ads > Google: KPI strip, daily chart beside "By campaign type", then one tabbed body: Campaigns | Search terms |
   Performance Max | Ads | Changes (the tab rides in the address). Spend is Google's own; credited sales are
   Triple Whale's by the model picked; Google's own conversions sit beside them, named. Read only. */

import { h, ic, swap, segmented } from '../../kit.js';
import { windowFor, addDays } from '../../window.js';
import { block, notConnected, shareButton, skeleton, errorState, empty, dataTable } from '../../kit.js';
import { platformSpend, creditedSales, roas, cpa, adsTable } from '../../metrics.js';
import { modelLabel } from '../../sources.js';
import { fmtValue, relativeTime, NONE } from '../../fmt.js';
import { dailyChart, fitChart } from './chart.js';
import { googleCampaigns, googleTerms, googleAds, googleChanges } from './reads.js';
import { googleRows, byType, termRows, termSplit, remainderRow, sumRows, deliveryOf, chartDays, matches } from './model.js';
import { kpiStrip, healthLine, syncedItem, shortNote, pageNow, setPage, fmtv, platformEmpty, logo } from './shared.js';

export async function loadGoogle(ctx) {
  const b = ctx.brand, win = ctx.win, opts = { compare: ctx.compare, model: ctx.attribution };
  const spend = await platformSpend(b, 'google', win, opts);
  if (spend.state === 'not_connected') return { notConnected: true, spend };
  const [sales, ro, cp, tree, camps] = await Promise.all([creditedSales(b, 'google', win, opts), roas(b, 'google', win, opts), cpa(b, 'google', win, opts), adsTable(b, 'google', win, opts), googleCampaigns(b, win)]);
  /* a one-day window: the 7 days to it, so the chart still shows pace on Today or Yesterday */
  let trail = null;
  if (win.days === 1) {
    const w7 = windowFor(b, { preset: 'custom', from: addDays(win.to, -6), to: win.to });
    const o7 = { compare: 'none', model: ctx.attribution, breakdown: false };
    const [s7, c7, r7] = await Promise.all([platformSpend(b, 'google', w7, o7), creditedSales(b, 'google', w7, o7), roas(b, 'google', w7, { ...o7, goal: false })]).catch(() => [null, null, null]);
    if (s7 && (s7.series || []).length > 1) trail = { win: w7, spend: s7, sales: c7, ro: r7 };
  }
  return { spend, sales, ro, cp, tree, camps, trail };
}

const tbl = (heads, rows, foot) => h('div', { class: 'st-wrap' }, h('table', { class: 'st' },
  h('thead', null, h('tr', null, heads.map(x => h('th', { class: x.r ? 'r' : '' }, x.t)))),
  h('tbody', null, rows), foot ? h('tfoot', null, foot) : null));
const td = (v, r) => h('td', { class: r ? 'r' : '' }, v == null ? '' : v);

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
  const cmpWord = ctx.compare === 'year' ? 'vs last year' : ctx.compare === 'week' ? 'vs a week back' : ctx.compare === 'previous' ? 'vs previous period' : null;
  const vals = s => (s || []).map(p => p.value);
  const cells = [
    { label: 'Spend', value: spend.value, format: 'money', src: 'google', delta: spend.compare, spark: vals(spend.series), big: true, def: (spend.source && spend.source.note) || 'Spend as Google Ads reports it.' },
    { label: 'Credited sales', value: sales.value, format: 'money', src: sales.source && sales.source.id, delta: sales.compare, spark: vals(sales.series), big: true,
      sub: own.value > 0 ? 'Google says ' + fmtValue(own.value, 'money', { cur, compact: true }) : null, def: 'Sales credited to Google by ' + mName + '. Google’s own conversion value is the second line.' },
    { label: 'ROAS', value: ro.value, format: 'ratio', delta: ro.compare, goal, goalLabel: 'Goal', big: true },
    { label: 'Cost per sale', value: cp.value, format: 'money_precise', delta: cp.compare, goal: goalCost, goalLabel: 'Goal', big: true },
    { label: 'Google conversions', value: rows.length ? own.conversions : null, format: 'count', src: 'google', def: 'Conversions as Google Ads counts them.' },
    { label: 'Clicks', value: t.clicks ?? (rows.length ? own.clicks : null), format: 'count', src: 'google' },
    { label: 'CTR', value: t.ctr ?? null, format: 'pct', src: 'google' },
    { label: 'Cost per click', value: t.cpc ?? null, format: 'money_precise', src: 'google' },
  ];
  const note = [win.dates, cmpWord, 'Results: ' + mName].filter(Boolean).join(' · ');
  const hl = healthLine([
    syncedItem('Google Ads', spend.asOf), syncedItem(sales.source ? sales.source.name : 'Triple Whale', sales.asOf),
    { label: 'Bid strategy and status', value: 'not connected yet', tone: 'unread' },
    { label: 'Impression share', value: 'not connected yet', tone: 'unread' },
    { label: 'Merchant Center feed', value: 'not connected yet', tone: 'unread' },
    ...([spend, sales].filter(m => m.state === 'error').map(m => ({ label: (m.source ? m.source.name : 'A read') + ' did not answer', value: shortNote(m.stateNote), tone: 'bad', icon: 'alert' }))),
  ]);

  /* daily chart + by type */
  const one = d.trail || null;
  const cs = one || { spend, sales, ro, win };
  const days = chartDays({ spend: cs.spend.series || [], sales: (cs.sales && cs.sales.series) || [], roas: (cs.ro && cs.ro.series) || [] });
  const wide = typeof innerWidth !== 'undefined' && innerWidth >= 768;
  const chart = days.length > 1 ? fitChart(width => dailyChart({ days, goal, width, goalLabel: 'Google goal ' + (goal != null ? goal + 'x' : ''), partial: !!cs.win.partial, highlight: one ? days.length - 1 : null }), wide ? 1000 : Math.max(300, innerWidth - 40))
    : h('p', { class: 'muted' }, spend.state === 'error' ? 'Google Ads did not answer, so the chart is not drawn.' : days.length || spend.value ? 'One day picked and the 7 days to it did not load, so the chart is not drawn.' : 'No Google spend from ' + win.dates + '.');
  const chartNote = one ? h('p', { class: 'ads-cnote' }, 'One day picked, so this shows the 7 days to it. The picked day is marked.') : null;
  /* by campaign type: one compact share bar with its numbers beside each type */
  const types = byType(rows);
  const typeRem = remainderRow(types, { spend: spend.value }, ['spend'], { name: 'Not in a listed campaign' });
  const TCLS = ['t1', 't2', 't3', 't4', 't5', 't6'];
  const typeBody = !rows.length ? (camps.state === 'ok' ? h('p', { class: 'muted' }, 'No campaigns spent in this window.') : notConnected(camps.stateNote || 'Campaigns: not read'))
    : h('div', { class: 'g-types' },
      h('div', { class: 'g-tbar', role: 'img', 'aria-label': types.map(r => r.name + ' ' + fmtv(r.spend, 'money', cur)).join(', ') },
        types.map((r, i) => h('i', { class: TCLS[i % TCLS.length], style: { width: Math.max(0.5, (r.share || 0) * 100) + '%' } }))),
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
    Promise.resolve(views[tab]({ brand, win, cur, rows, spend, goal, camps })).then(n => swap(body, n), e => swap(body, errorState({ text: String((e && e.message) || e) })));
  };
  drawTabs(); drawBody();

  el.append(h('div', { class: 'ads' }, hl, kpiStrip(cells, cur, note),
    block({ title: 'By campaign type', range: win.dates, source: 'Google Ads, its own conversions', brand: brand.name, cls: 'g-typeblock' }, typeBody),
    block({ title: 'Spend and credited sales by day', range: cs.win.dates, source: 'Spend: Google Ads · Credited sales: ' + mName, brand: brand.name }, chartNote, chart),
    block({ title: 'Google Ads', range: win.dates, source: 'Google Ads' + (camps.asOf ? ', read ' + relativeTime(camps.asOf) : ''), brand: brand.name, flush: true }, tabBar, body)));
}

function campaignsView({ win, cur, rows, spend, camps }) {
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
  const n = (id, label, format, x = {}) => ({ id, label, format, align: 'right', ...x, value: r => (r.level === 'remainder' ? null : r[id]), cell: r => (r[id] == null ? '' : fmtValue(r[id], format, { cur })) });
  let status = 'all', q = '';
  const keep = r => (status === 'all' || (deliveryOf(r.status) || 'Off') === status) && matches(r.name, q);
  const shown = () => { const f = rows.filter(keep); return rem && status === 'all' && !q ? [...f, rem] : f; };
  const t = dataTable({ id: 'ads.google.campaigns', label: 'Google campaigns', currency: cur, sort: { by: 'spend', dir: 'desc' }, total: { ...total, roas: listedSpend ? total.value / listedSpend : null },
    rows: shown(), empty: { title: 'No campaigns on this tab', text: 'Pick another tab or clear the search.' },
    columns: [
      { id: 'name', label: 'Campaign', pinned: true, format: 'text', width: 260, value: r => r.name, cell: r => h('span', { class: 'c-nm' }, h('span', { class: 'trunc' }, r.name), r.type ? h('span', { class: 'c-sub' }, r.type) : null), totalCell: false },
      { id: 'delivery', label: 'Status', value: r => deliveryOf(r.status), cell: r => { const dl = deliveryOf(r.status); return dl ? h('span', { class: 'c-tag' + (dl === 'Live' ? ' live' : '') }, h('i'), dl) : ''; } },
      { ...n('budget', 'Budget a day', 'money', { source: 'google' }), cell: r => (r.budget == null ? '' : h('span', { class: 'c-nm' }, fmtValue(r.budget, 'money', { cur }), r.budgetShared ? h('span', { class: 'c-sub' }, 'Shared') : null)) },
      n('spend', 'Spend', 'money', { source: 'google' }), n('impressions', 'Impressions', 'count', { source: 'google' }), n('clicks', 'Clicks', 'count', { source: 'google' }),
      n('ctr', 'CTR', 'pct'), n('cpc', 'Cost per click', 'money_precise'), n('conversions', 'Google conversions', 'count', { source: 'google' }), n('value', 'Google value', 'money', { source: 'google' }),
      n('roas', 'Google ROAS', 'ratio'), n('cpa', 'Cost per conversion', 'money_precise'),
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
    h('div', { class: 'g-split', role: 'img', 'aria-label': `Converted ${fmtv(sp.sold.spend, 'money', cur)}, no conversion ${fmtv(sp.none.spend, 'money', cur)}` },
      h('i', { class: 'a', style: { width: (tot ? sp.sold.spend / tot * 100 : 0) + '%' } }), h('i', { class: 'b', style: { width: (tot ? sp.none.spend / tot * 100 : 0) + '%' } })),
    h('p', { class: 'g-hl' }, h('b', null, fmtv(sp.sold.spend, 'money', cur)), ' on ' + sp.sold.count + ' terms that converted · ', h('b', null, fmtv(sp.none.spend, 'money', cur)), ' on ' + sp.none.count + ' with no conversion'));
  const n = (id, label, format) => ({ id, label, format, align: 'right', value: x => x[id], cell: x => (x[id] == null ? '' : fmtValue(x[id], format, { cur })) });
  const t = dataTable({ id: 'ads.google.terms', label: 'Search terms', currency: cur, rows, sort: { by: 'spend', dir: 'desc' },
    columns: [{ id: 'name', label: 'Search term', pinned: true, format: 'text', width: 260, value: x => x.name, cell: x => h('span', { class: 'c-nm' }, h('span', { class: 'trunc' }, x.name), h('span', { class: 'c-sub' }, [x.campaign, x.adGroup].filter(Boolean).join(' › '))) },
      { id: 'status', label: 'Status', value: x => x.status, cell: x => x.status || '' }, n('impressions', 'Impressions', 'count'), n('clicks', 'Clicks', 'count'), n('spend', 'Spend', 'money_precise'), n('cpc', 'Cost per click', 'money_precise'),
      n('conversions', 'Conversions', 'count'), n('value', 'Value', 'money'), n('roas', 'ROAS', 'ratio')] });
  return h('div', { class: 'nc-list' }, head, t.el, notConnected('The keyword and match type each term came in on: not connected yet'));
}

async function pmaxView({ brand, win, cur }) {
  const r = await googleAds(brand, win);
  if (r.state !== 'ok') return notConnected(r.stateNote);
  const g = (r.groups || []).slice().sort((a, b) => (b.spend || 0) - (a.spend || 0));
  const list = !g.length ? h('p', { class: 'muted' }, r.groupsError ? 'Asset groups: ' + r.groupsError : 'No Performance Max asset groups spent in this window.') :
    tbl([{ t: 'Asset group' }, { t: 'Campaign' }, { t: 'Strength' }, { t: 'Spend', r: 1 }, { t: 'Clicks', r: 1 }, { t: 'Conv.', r: 1 }, { t: 'Value', r: 1 }],
      g.map(x => h('tr', null, td(x.name), td(x.campaign), td(x.strength || ''), td(fmtv(x.spend, 'money', cur), 1), td(fmtv(x.clicks, 'count'), 1), td(fmtv(x.conversions, 'count'), 1), td(fmtv(x.value, 'money', cur), 1))));
  return h('div', { class: 'nc-list' }, list, notConnected('Where Performance Max spends (Search, Shopping, Display, YouTube): not connected yet'), notConnected('Products in Performance Max: not connected yet'), notConnected('Asset labels (Best, Good, Low): not connected yet'));
}

async function adsView({ brand, win, cur }) {
  const r = await googleAds(brand, win);
  if (r.state !== 'ok') return notConnected(r.stateNote);
  const a = (r.rows || []).slice().sort((x, y) => (y.spend || 0) - (x.spend || 0));
  if (!a.length) return empty({ title: 'No ads from ' + win.dates });
  return h('div', { class: 'nc-list' }, tbl([{ t: 'Ad' }, { t: 'Strength' }, { t: 'Spend', r: 1 }, { t: 'Clicks', r: 1 }, { t: 'Conv.', r: 1 }, { t: 'Value', r: 1 }],
    a.map(x => {
      const heads = (x.headlines || []).map(k => k.text).filter(Boolean);
      return h('tr', null, h('td', null, h('span', { class: 'c-nm' }, h('span', null, x.name || (x.type ? x.type.charAt(0).toUpperCase() + x.type.slice(1) : 'Ad')), h('span', { class: 'c-sub' }, [x.campaign, x.ad_group].filter(Boolean).join(' › ')),
        heads.length ? h('span', { class: 'g-heads' }, heads.slice(0, 3).join(' · ') + (heads.length > 3 ? ' · +' + (heads.length - 3) + ' more' : '')) : null)),
        td(x.strength || ''), td(fmtv(x.spend, 'money', cur), 1), td(fmtv(x.clicks, 'count'), 1), td(fmtv(x.conversions, 'count'), 1), td(fmtv(x.value, 'money', cur), 1));
    })), notConnected('Results per headline and description: not connected yet'));
}

async function changesView({ brand, win }) {
  const r = await googleChanges(brand, win);
  if (r.state !== 'ok') return notConnected(r.stateNote);
  if (!r.rows.length) return empty({ title: 'No Google changes from ' + win.dates });
  return h('div', { class: 'chg-wrap' }, h('table', { class: 'chg' }, h('tbody', null, r.rows.slice(0, 50).map(c => h('tr', null,
    h('td', { class: 't' }, c.at ? new Date(c.at.replace(' ', 'T')).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''),
    h('td', { class: 'w' }, c.who ? c.who.split('@')[0] : 'Google'),
    h('td', null, c.summary || '', h('span', { class: 'why' }, [c.campaign, c.via].filter(Boolean).join(' · '))))))),
    r.truncated ? h('p', { class: 'g-hl' }, 'Showing the first changes Google sent; the list was cut short.') : null);
}
