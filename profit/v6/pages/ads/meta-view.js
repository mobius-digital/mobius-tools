/* Ads > Meta: KPI strip, daily chart, the Ads Manager tree (campaign > ad set > ad) in the kit table with column
   presets, saved views, the column picker, status tabs, search, group by (the kit breakdown control), the credit
   picker (Triple Whale pixel, first click, last click, Meta's own), the health line, the changes, and the ad detail
   in the side panel. Read only: no switch, budget or Undo control is drawn; they open in the live app. */

import { h, ic, tooltip, segmented, swap, delta } from '../../kit.js';
import { block, dataTable, breakdownPicker, setQuery, crossNow, onQuery, openFromAddress, notConnected, shareButton, empty } from '../../kit.js';
import { platformSpend, creditedSales, roas, cpa, adsTable, ads, changes, foldChanges } from '../../metrics.js';
import { callsFor } from '../../calls.js';
import { setAttribution, modelLabel, modelOf } from '../../sources.js';
import { fmtValue, relativeTime, NONE } from '../../fmt.js';
import { windowFor, compareWindow, addDays } from '../../window.js';
import { dailyChart, fitChart } from './chart.js';
import { metaPaidRow, adCreatives } from './reads.js';
import { openAdPanel, openOrdersPanel } from './detail.js';
import { kpiStrip, healthLine, syncedItem, shortNote, pageNow, setPage, fmtv, platformEmpty } from './shared.js';
import { META_PRESETS, presetById, deliveryOf, flattenAds, remainderRow, derive, withShares, roleOf, enoughData,
  levelRows, levelCounts, LEVEL_WORD, reconcile, salesSpendDays, chartDays, compareFrom, trackingWords, phoneOrder } from './model.js';

let offQuery = null;
const isPhone = () => typeof innerWidth !== 'undefined' && innerWidth < 768;
const NO_TW = 'This brand has no Triple Whale, so only Meta’s own count is available.';

/* ---------- load ---------- */
export async function loadMeta(ctx) {
  const b = ctx.brand, win = ctx.win;
  /* a brand with no Triple Whale reads Meta's own count (Page book: Empty, no Triple Whale) */
  const noTw = Array.isArray(b.connections) && !b.connections.includes('triple_whale');
  const model = noTw ? 'platform' : ctx.attribution;
  const opts = { compare: ctx.compare, model };
  const [spend, sales, ro, cp] = await Promise.all([platformSpend(b, 'meta', win, opts), creditedSales(b, 'meta', win, opts), roas(b, 'meta', win, opts), cpa(b, 'meta', win, opts)]);
  if (spend.state === 'not_connected') return { notConnected: true, spend };
  const send = modelOf(model).send;
  const [tree, adList, ch, calls, paid] = await Promise.all([
    adsTable(b, 'meta', win, opts),
    ads(b, win, opts).catch(() => []),
    changes(b, win).catch(() => null),
    ctx.mode && ctx.mode !== 'data' ? callsFor(b, { win }).catch(() => null) : null,
    metaPaidRow(b, win, send).catch(() => null),
  ]);
  /* thumbnails and copy for the ads that spent most (the creative read), and for a one-day window the 7 days to
     it, so the chart still shows pace on Today or Yesterday */
  const adIds = flattenAds(tree.campaigns || []).sort((x, y) => (y.spend || 0) - (x.spend || 0)).slice(0, 200).map(a => a.id);
  let trail = null;
  const trailRead = async () => {
    if (win.days !== 1) return null;
    const w7 = windowFor(b, { preset: 'custom', from: addDays(win.to, -6), to: win.to });
    const o7 = { compare: 'none', model, breakdown: false };
    const [s7, c7, r7, p7] = await Promise.all([platformSpend(b, 'meta', w7, o7), creditedSales(b, 'meta', w7, o7), roas(b, 'meta', w7, { ...o7, goal: false }), metaPaidRow(b, w7, send).catch(() => null)]);
    return { win: w7, spend: s7, sales: c7, ro: r7, paid: p7 };
  };
  let creatives;
  [creatives, trail] = await Promise.all([adCreatives(adIds).catch(() => new Map()), trailRead().catch(() => null)]);
  return { spend, sales, ro, cp, tree, adList, ch, calls, model, noTw, paid, creatives, trail };
}

/* ---------- columns ---------- */
/* the compare under a cell: the previous value in the column's own format and the brand currency, labeled, and the
   change (the kit's compare line prints compact money with no label; open item to fix it in the kit) */
function cmpLine(cp, format, cur, word) {
  if (!cp) return null;
  return h('span', { class: 'cell-cmp' }, h('span', { class: 'num' }, cp.value == null ? '' : word + ' ' + fmtValue(cp.value, format, { cur })), delta(cp, { format }));
}
function columns(d, cur, goal, goalCost, callMap, cmpWord) {
  const rem = r => r.level === 'remainder';
  const withCmp = (main, r, key, format) => (cmpWord && r.compare && r.compare[key] ? h('span', { class: 'c-cmpw' }, main, cmpLine(r.compare[key], format, cur, cmpWord)) : main);
  const num = (id, label, format, extra = {}) => ({ id, label, format, align: 'right', ...extra,
    value: r => (rem(r) ? null : r[id]),
    cell: r => (r[id] == null ? (rem(r) ? '' : h('span', { class: 'c-dash' }, NONE)) : fmtValue(r[id], format, { cur })) });
  const share = r => (r.share != null && r.level !== 'campaign' && r.level !== 'total' && !rem(r) ? h('span', { class: 'tr' }, h('i', { style: { width: Math.max(2, r.share * 100) + '%' } })) : null);
  const gbar = (v, g, lowerBetter) => {
    if (v == null || g == null) return null;
    const max = Math.max(v, g) * 1.3 || 1;
    const good = lowerBetter ? v <= g : v >= g;
    return h('span', { class: 'mb', 'aria-hidden': 'true' }, h('i', { class: 'tr' }), h('i', { class: 'fl' + (good ? ' up' : ''), style: { width: Math.min(100, (v / max) * 100) + '%' } }), h('i', { class: 'tk', style: { left: (g / max) * 100 + '%' } }));
  };
  const nameCell = r => {
    if (rem(r)) return h('span', { class: 'c-nm' }, r.name);
    const sub = r.level === 'ad' && r.adsetName ? r.campaignName + ' › ' + r.adsetName : r.level === 'adset' && r.campaignName ? r.campaignName : null;
    return h('span', { class: 'c-nm' }, h('span', { class: 'trunc' }, r.name || NONE), sub ? h('span', { class: 'c-sub' }, sub) : null);
  };
  const cols = [
    { id: 'name', label: 'Name', pinned: true, format: 'text', width: isPhone() ? 168 : 300, value: r => r.name, cell: nameCell, totalCell: false },
    { id: 'delivery', label: 'Delivery', sortable: true, width: 92, value: r => deliveryOf(r.status), cell: r => { const dl = deliveryOf(r.status); return dl ? h('span', { class: 'c-tag' + (dl === 'Live' ? ' live' : '') }, h('i'), dl) : ''; } },
    { id: 'budget', label: 'Budget', align: 'right', width: 96, value: r => (rem(r) ? null : r.budget), cell: r => (r.budget == null ? '' : h('span', { class: 'c-nm' }, fmtValue(r.budget, 'money', { cur }), h('span', { class: 'c-sub' }, r.level === 'campaign' ? 'Campaign' : r.level === 'adset' ? 'Ad set' : ''))), source: 'meta', group: 'Meta delivery' },
    { id: 'spend', label: 'Spend', format: 'money', align: 'right', width: 104, source: 'meta', defKey: 'meta_spend', value: r => (rem(r) ? null : r.spend),
      cell: r => (r.spend == null ? '' : withCmp(h('span', { class: 'c-sp' }, h('span', null, fmtValue(r.spend, 'money', { cur })), share(r)), r, 'spend', 'money')) },
    num('revenue', 'Credited sales', 'money', { source: d.resultsSource.id, group: 'Results', orders: r => !!r.ordersRoute }),
    { id: 'roas', label: 'ROAS', format: 'ratio', align: 'right', width: 104, value: r => (rem(r) ? null : r.roasShown),
      cell: r => (r.lead ? h('span', { class: 'c-dash' }, 'Lead ads') : r.roasShown == null ? (rem(r) ? '' : h('span', { class: 'c-dash' }, NONE)) : h('span', { class: 'c-gb' }, gbar(r.roasShown, goal, false), h('span', null, fmtValue(r.roasShown, 'ratio')))) },
    { id: 'cpa', label: 'Cost per sale', format: 'money_precise', align: 'right', width: 112, value: r => (rem(r) ? null : r.cpaShown),
      cell: r => (r.lead || r.cpaShown == null ? (rem(r) ? '' : h('span', { class: 'c-dash' }, NONE)) : withCmp(h('span', { class: 'c-gb' }, gbar(r.cpaShown, goalCost, true), h('span', null, fmtValue(r.cpaShown, 'money_precise', { cur }))), r, 'cpa', 'money_precise')) },
    { ...num('purchases', 'Purchases', 'count', { source: d.resultsSource.id, group: 'Results', orders: r => !!r.ordersRoute }),
      cell: r => (r.purchases == null ? (rem(r) ? '' : h('span', { class: 'c-dash' }, NONE)) : withCmp(h('span', null, fmtValue(r.purchases, 'count')), r, 'purchases', 'count')) },
    num('impressions', 'Impressions', 'count', { source: 'meta' }),
    num('clicks', 'Link clicks', 'count', { source: 'meta' }),
    num('ctr', 'CTR (link)', 'pct', { source: 'meta', def: 'Link clicks over impressions. CTR (outbound) is not connected yet.' }),
    num('cpm', 'CPM', 'money_precise', { source: 'meta' }),
    num('cpc', 'Cost per click', 'money_precise', { source: 'meta' }),
    { ...num('frequency', 'Frequency', 'count', { source: 'meta' }), cell: r => (r.frequency == null ? '' : r.frequency.toFixed(2)) },
    num('hook', 'Hook rate', 'pct', { source: 'meta' }),
    num('hold', 'Hold rate', 'pct', { source: 'meta' }),
    num('atc', 'Adds to cart', 'count', { source: 'meta' }),
    num('atcRate', 'Cart rate', 'pct', { group: 'Funnel' }),
    num('checkouts', 'Checkouts', 'count', { source: 'meta' }),
    num('checkoutRate', 'Checkout rate', 'pct', { group: 'Funnel' }),
    num('buyRate', 'Purchase rate', 'pct', { group: 'Funnel' }),
    num('leads', 'Leads', 'count', { source: 'meta' }),
    num('cpl', 'Cost per lead', 'money_precise', { group: 'Leads' }),
    num('platformPurchases', "Meta's purchases", 'count', { source: 'meta', group: 'Truth check' }),
    num('platformRevenue', "Meta's sales", 'money', { source: 'meta', group: 'Truth check' }),
    { id: 'purchaseGap', label: 'Gap, purchases', align: 'right', group: 'Truth check', value: r => (rem(r) ? null : r.purchaseGap), cell: r => (r.purchaseGap == null ? '' : 'Meta ' + fmtValue(r.purchaseGap, 'ratio')) },
    { id: 'revenueGap', label: 'Gap, sales', align: 'right', group: 'Truth check', value: r => (rem(r) ? null : r.revenueGap), cell: r => (r.revenueGap == null ? '' : 'Meta ' + fmtValue(r.revenueGap, 'ratio')) },
    num('firstClick', 'First click', 'money', { source: 'triple_whale', group: 'Triple Whale results' }),
    { ...num('lastClick', 'Last click', 'money', { source: 'triple_whale', group: 'Triple Whale results' }) },
    { id: 'role', label: 'Role', group: 'Triple Whale results', value: r => roleOf(r.firstClick, r.lastClick), cell: r => roleOf(r.firstClick, r.lastClick) || '' },
    { ...num('age', 'Days live', 'count', { group: 'Creative' }), cell: r => (r.age == null ? '' : fmtValue(r.age, 'count')) },
    { id: 'enough', label: 'Enough data', group: 'Rules', value: r => (r.level === 'ad' ? enoughData({ spend: r.spend, days: r.age }, goalCost).words : null),
      cell: r => { if (r.level !== 'ad') return ''; const e = enoughData({ spend: r.spend, days: r.age }, goalCost); if (!e.words) return ''; return h('span', { class: 'c-pips', title: null }, h('i', { class: e.spendPip ? 'on' : '' }), h('i', { class: e.dayPip ? 'on' : '' }), e.words); } },
  ];
  if (callMap) cols.splice(1, 0, { id: 'suggestion', label: 'Suggestion', width: 110, value: r => (callMap.get(r.id) || {}).label || null,
    cell: r => { const c = callMap.get(r.id); if (!c) return ''; const el = h('span', { class: 'c-chip ' + (c.tone || '') }, c.label); tooltip(el, [c.reason, c.rule ? 'Rule: ' + c.rule : null].filter(Boolean).join('. ')); return el; } });
  return cols;
}

/* ---------- render ---------- */
export function renderMeta(el, ctx, d) {
  const brand = ctx.brand, win = ctx.win, cur = brand.currency;
  if (d.notConnected) {
    el.append(platformEmpty({ name: 'Meta', brandName: brand.name, holds: ['Spend, credited sales, ROAS and cost per sale', 'Campaigns, ad sets and ads with saved columns', 'The orders behind every result'] }));
    return;
  }
  const { spend, sales, ro, cp, tree } = d;
  const model = modelOf(d.model);
  const mName = modelLabel(d.model, 'meta');
  const goal = ro.goal && ro.goal.value != null ? +ro.goal.value : null;
  const goalCost = cp.goal && cp.goal.value != null ? +cp.goal.value : null;
  const goalName = (ro.goal && ro.goal.name) || 'Goal';

  /* merge the creative read (first and last click, days live, thumbs) onto the tree's ad rows */
  const byAd = new Map((d.adList || []).map(a => [a.id, a]));
  const crs = d.creatives || new Map();
  const enrich = r => {
    const a = r.level === 'ad' ? byAd.get(r.id) : null;
    const cr = r.level === 'ad' ? crs.get(r.id) : null;
    const out = a ? { ...r, firstClick: a.firstClickRevenue, lastClick: a.lastClickRevenue, firstClickRevenue: a.firstClickRevenue, lastClickRevenue: a.lastClickRevenue, age: a.age, thumb: a.thumb || undefined, tags: a.tags } : { ...r };
    if (cr) { if (cr.thumb) out.thumb = cr.thumb; out.creative = cr; }
    if (r.children) out.children = r.children.map(enrich);
    return out;
  };
  const baseRows = withShares((tree.campaigns || []).map(enrich).map(derive), tree.total && tree.total.spend);
  const cmpWord = ctx.compare === 'year' ? 'vs last year' : ctx.compare === 'week' ? 'vs a week back' : ctx.compare === 'previous' ? 'vs previous period' : null;
  const cmpShort = ctx.compare === 'year' ? 'last yr' : ctx.compare === 'week' ? 'wk back' : 'prev';
  /* the previous period's purchases, from the same paid read, only when its window is the one the page compares to */
  const cw = ctx.compare === 'previous' ? compareWindow(win, 'previous') : null;
  const paidPrevOk = !!(cw && d.paid && d.paid.prev && d.paid.window && d.paid.window.pf === cw.from && d.paid.window.pt === cw.to);
  const purchCmp = paidPrevOk && tree.total ? { ...compareFrom(tree.total.purchases, d.paid.prev.purchases, true), kind: 'previous', window: cw } : null;
  const total = tree.total ? { ...derive(tree.total), name: 'Total', roasShown: ro.value, cpaShown: cp.value, roas: ro.value, cpa: cp.value, lead: false, level: 'total',
    compare: tree.total.compare ? { ...tree.total.compare, purchases: purchCmp, cpa: cp.compare } : null } : null;
  const REM_KEYS = ['spend', 'revenue', 'purchases', 'leads'];
  const callMap = d.calls && d.calls.calls ? new Map(d.calls.calls.filter(c => c.objectId).map(c => [String(c.objectId), c])) : null;

  /* head: the as-of chip and the page share */
  const resultsSrc = tree.resultsSource || sales.source;
  ctx.setHead({
    asOf: tree.asOf || spend.asOf,
    sources: [{ id: 'meta', name: 'Meta', asOf: spend.asOf ? Date.parse(spend.asOf) : null, state: spend.state }, { id: resultsSrc.id, name: resultsSrc.name + ' (results)', asOf: sales.asOf ? Date.parse(sales.asOf) : null, state: sales.state }],
    actions: [shareButton({ page: true, title: 'Ads, Meta', range: win.dates, source: 'Spend: Meta · Results: ' + mName, brand: brand.name, target: () => el })],
  });

  /* 1. health line */
  const hl = healthLine([
    syncedItem('Meta', spend.asOf),
    syncedItem(resultsSrc.name, sales.asOf),
    { label: 'Account, payment and limit', value: 'not read yet', tone: 'unread' },
    { label: 'Rejected ads', value: 'not connected yet', tone: 'unread' },
    ...(() => { const tw = model.tw ? trackingWords(tree.total, 'Triple Whale') : null;
      return tw ? [{ label: 'Tracking', value: tw.value }, { label: 'Conversions API share, dedup and match quality', value: 'not connected yet', tone: 'unread' }]
        : [{ label: 'Tracking', value: model.tw ? 'no purchases to compare yet' : 'Meta’s own count in use', tone: 'unread' }]; })(),
    ...(win.partial ? [{ label: 'Pace today', value: 'not read yet', tone: 'unread' }] : []),
    ...(brand.handsOff ? [{ label: 'Hands off', value: 'read only', tone: 'bad', icon: 'lock' }] : []),
    ...([spend, sales].filter(m => m.state === 'error').map(m => ({ label: m.source ? m.source.name + ' did not answer' : 'A read failed', value: shortNote(m.stateNote), tone: 'bad', icon: 'alert' }))),
  ]);

  /* 2. KPI strip */
  const t = tree.total || {};
  const leadOn = t.leads > 0;
  const vals = s => (s || []).map(p => p.value);
  const pser = (d.paid && d.paid.series) || [];
  const pvals = k => (pser.length > 1 ? pser.map(x => (x[k] == null ? null : +x[k])) : null);
  const cells = [
    { label: 'Spend', value: spend.value, format: 'money', src: 'meta', delta: spend.compare, spark: vals(spend.series), big: true, def: 'Spend as Meta reports it, every campaign.' },
    { label: 'Credited sales', value: sales.value, format: 'money', src: sales.source && sales.source.id, delta: sales.compare, spark: vals(sales.series), big: true,
      sub: t.platformRevenue > 0 && model.tw ? 'Meta says ' + fmtValue(t.platformRevenue, 'money', { cur, compact: true }) : null, def: 'Sales credited to Meta by ' + mName + '.' },
    { label: 'ROAS', value: ro.value, format: 'ratio', delta: ro.compare, goal, goalText: /\d/.test(goalName) ? goalName : goalName + ' ' + goal + 'x', big: true, def: 'Credited sales over spend on sales campaigns. Lead ads are left out.' },
    { label: 'Cost per sale', value: cp.value, format: 'money_precise', delta: cp.compare, goal: goalCost, goalLabel: 'Goal', big: true, def: 'Sales campaign spend over credited purchases.' },
    { label: 'Purchases', value: t.purchases ?? null, format: 'count', src: sales.source && sales.source.id, delta: purchCmp, spark: pvals('purchases') },
    ...(leadOn ? [{ label: 'Leads', value: t.leads, format: 'count', src: 'meta', sub: total && total.cpl != null ? fmtValue(total.cpl, 'money_precise', { cur }) + ' per lead' : null }] : []),
    { label: 'CPM', value: t.cpm ?? null, format: 'money_precise', src: 'meta', spark: pvals('cpm') },
    { label: 'CTR (link)', value: t.ctr ?? null, format: 'pct', src: 'meta', spark: pvals('ctr'), def: 'Link clicks over impressions. CTR (outbound) is not connected yet, so this is link CTR.' },
    { label: 'Frequency', value: t.frequency ?? null, format: 'freq', src: 'meta', def: 'Impressions per person reached.' },
  ];
  const note = [win.dates, cmpWord, 'Results: ' + mName, spend.breakdown && spend.breakdown.rows.some(r => r.id === 'lead_ads') ? 'ROAS and cost per sale count sales campaigns only' : null].filter(Boolean).join(' · ');

  /* 3. daily chart */
  /* the needed line is built on sales campaign spend only; lead ads are left out, as in ROAS and the KPI strip */
  const leadSpend = !!(spend.breakdown && spend.breakdown.rows.some(r => r.id === 'lead_ads' && r.value > 0));
  const one = win.days === 1 && d.trail && d.trail.spend && (d.trail.spend.series || []).length > 1 ? d.trail : null;
  const cs = one || { spend, sales, ro, paid: d.paid, win };
  const salesSpend = salesSpendDays((cs.paid && cs.paid.series) || [], tree.campaigns || []);
  const days = chartDays({ spend: cs.spend.series || [], sales: cs.sales.series || [], roas: cs.ro.series || [], salesSpend, compare: one ? null : sales.compareSeries || null, leadSpend });
  const needNote = leadSpend && goal != null ? (salesSpend ? 'Needed line counts sales campaigns only' : 'Needed line not drawn: lead ad spend by day is not in the read') : null;
  const goalLabel = /\d/.test(goalName) ? goalName : goalName + ' ' + goal + 'x';
  const chart = days.length > 1
    ? fitChart(width => dailyChart({ days, goal, width, goalLabel, partial: !!cs.win.partial, highlight: one ? days.length - 1 : null, needNote, salesLabel: 'Credited sales', compareLabel: !one && cmpWord ? 'Credited sales, ' + cmpWord.replace('vs ', '') : null }), isPhone() ? Math.max(300, innerWidth - 40) : 1000)
    : h('p', { class: 'muted' }, spend.state === 'error' ? 'Meta did not answer, so the chart is not drawn.' : days.length || spend.value ? 'One day picked and the 7 days to it did not load, so the chart is not drawn.' : 'No Meta spend from ' + win.dates + '.');
  const chartNote = one ? h('p', { class: 'ads-cnote' }, 'One day picked, so this shows the 7 days to it. The picked day is marked.') : null;

  /* 4. tree */
  const st = pageNow();
  let preset = presetById(st.preset || 'performance');
  let status = st.status, q = st.q;
  const groupOf = () => { const by = crossNow({ by: 'campaign' }).by; return by === 'ad' ? 'ad' : by === 'adset' ? 'adset' : 'campaign'; };
  const cols = columns({ resultsSource: resultsSrc }, cur, goal, goalCost, callMap, cmpWord ? cmpShort : null);
  const colsFor = p => (isPhone() ? phoneOrder(p.columns) : p.columns);
  /* one walk for the rows and the tab counts: the count on a tab is the number of rows under it */
  const rowsNow = () => {
    const g = groupOf();
    let rows = levelRows(baseRows, { status, q, level: g });
    if (g !== 'campaign') rows = rows.map(r => ({ ...r, share: total && total.spend ? (r.spend || 0) / total.spend : null }));
    const rem = status === 'all' && !q ? remainderRow(rows, total, REM_KEYS) : null;
    if (rem) rows = [...rows, rem];
    return rows;
  };
  const openAd = r => {
    const c = baseRows.find(x => (x.children || []).some(s => (s.children || []).some(a => a.id === r.id)));
    const s = c && c.children.find(x => (x.children || []).some(a => a.id === r.id));
    const ad = (s && s.children.find(a => a.id === r.id)) || r;
    openAdPanel({ ad, adset: s, campaign: c, siblings: s ? s.children : [], goal, goalCost, brand, win, model: d.model, onOpen: openAd });
  };
  const table = dataTable({
    id: 'ads.meta.tree', label: 'Meta campaigns, ad sets and ads', columns: cols, rows: rowsNow(), total, currency: cur, compare: !!cmpWord,
    sort: { by: 'spend', dir: 'desc' }, presets: META_PRESETS.map(p => ({ label: p.label, text: p.text, columns: colsFor(p) })),
    empty: { title: q ? `No ads match "${q}"` : 'No rows on this tab', text: q ? 'Clear the search to see every row.' : 'Pick another tab.' },
    onRow: r => { if (r.level === 'ad') openAd(r); },
    onThumb: r => { if (r.level === 'ad') openAd(r); },
    onOrders: r => openOrdersPanel({ row: r, brand, win, model: d.model }),
  });
  const presetTabs = h('div', { class: 'ads-presets', role: 'tablist', 'aria-label': 'Column sets' });
  const pdesc = h('div', { class: 'ads-pdesc' });
  const drawPresets = () => {
    swap(presetTabs, ...META_PRESETS.map(p => { const b = h('button', { type: 'button', role: 'tab', 'aria-selected': String(p.id === preset.id) }, p.label); b.addEventListener('click', () => { preset = p; setPage({ preset: p.id }); table.setColumns(colsFor(p)); drawPresets(); }); return b; }));
    swap(pdesc, h('span', null, preset.text), preset.missing ? notConnected(preset.missing) : null);
  };
  drawPresets();
  if (st.preset || isPhone()) table.setColumns(colsFor(preset));
  const statusBox = h('span', { class: 'ads-status' });
  const drawStatus = () => {
    const g = groupOf(), n = levelCounts(baseRows, { q, level: g }), w = LEVEL_WORD[g];
    const items = [{ id: 'all', label: 'All ' + n.all }, { id: 'Live', label: 'Live ' + n.Live }, ...(n.Scheduled ? [{ id: 'Scheduled', label: 'Scheduled ' + n.Scheduled }] : []), { id: 'Off', label: 'Off ' + n.Off }];
    const seg = segmented(items, status, v => { status = v; setPage({ status: v }); table.update(rowsNow()); drawFoot(); }, { label: 'Delivery of ' + w[1], size: 'sm' });
    swap(statusBox, seg, h('span', { class: 'ads-lvl' }, w[1]));
  };
  const search = h('input', { class: 'ads-search', type: 'search', placeholder: 'Search name or card number', 'aria-label': 'Search name or card number', value: q, autocomplete: 'off' });
  const CREDIT = [{ id: 'tw_pixel', label: 'Pixel' }, { id: 'tw_first', label: 'First click' }, { id: 'tw_last', label: 'Last click' }, { id: 'platform', label: 'Meta' }];
  const curModel = CREDIT.some(c => c.id === d.model) ? d.model : 'tw_pixel';
  const credit = segmented(CREDIT, curModel, v => setAttribution(v), { label: 'Credit by', size: 'sm' });
  if (d.noTw) { credit.querySelectorAll('button').forEach(b => { if (b.dataset.id !== 'platform') { b.disabled = true; b.title = NO_TW; } }); tooltip(credit, NO_TW); }
  /* phones: the same choice as a compact select in the toolbar row */
  const creditSel = h('select', { class: 'ads-credit-sel', 'aria-label': 'Credit by' }, CREDIT.map(c => h('option', { value: c.id, selected: c.id === curModel, disabled: !!(d.noTw && c.id !== 'platform') }, 'Credit: ' + c.label)));
  creditSel.addEventListener('change', () => setAttribution(creditSel.value));
  const foot = h('div', { class: 'ads-foot' });
  const drawFoot = () => {
    const shown = rowsNow();
    const rc = total && status === 'all' && !q ? reconcile(shown, total, { keys: ['spend', 'revenue'], tol: 0.5, warnShare: 0.05 }) : null;
    const line = !rc ? h('span', null, 'Filtered: the total row is the whole account')
      : rc.state === 'ok' ? h('span', { class: 'ok' }, ic('check'), 'Rows add up to the total')
      : h('span', { class: rc.state === 'warn' ? 'warn' : '' }, rc.state === 'warn' ? ic('alert') : null,
        fmtv(rc.rem.spend, 'money', cur) + ' spend and ' + fmtv(rc.rem.revenue, 'money', cur) + ' sales are in ads now off or not matched' + (rc.state === 'warn' && rc.share != null ? ' (' + fmtValue(rc.share, 'pct') + ' of spend)' : ''));
    swap(foot, line, rc && rc.state !== 'ok' ? h('span', null, 'The muted last row holds them, so the table still meets the total.') : null,
      h('span', null, 'Spend and delivery: Meta. Results: ' + mName + '. Status and budgets as Meta held them at the read.'));
  };
  const treeEl = { set: null };
  const redraw = () => { lastBy = groupOf(); table.update(rowsNow()); drawStatus(); drawFoot(); if (treeEl.set) treeEl.set(groupOf()); };
  let st0 = 0;
  search.addEventListener('input', () => { clearTimeout(st0); st0 = setTimeout(() => { q = search.value.trim(); setPage({ q }); redraw(); }, 160); });
  const groupCtl = breakdownPicker({ value: groupOf(), options: ['campaign', 'adset', 'ad'], label: 'Rows', onChange: by => { setQuery({ by: by === 'none' ? null : by }); redraw(); } });
  const tools = table.el.querySelector('.tbl-tools');
  if (tools) { const sp = tools.querySelector('.sp'); tools.prepend(statusBox, search); if (sp) sp.after(h('span', { class: 'g-hl ads-credit' }, 'Credit by'), credit, creditSel, groupCtl); credit.classList.add('ads-credit'); }
  drawStatus();
  drawFoot();
  /* Rows changed from the address (Back, a pasted link): redraw the rows, not the page */
  let lastBy = groupOf();
  if (offQuery) offQuery();
  offQuery = onQuery(() => { const g = groupOf(); if (g !== lastBy && table.el.isConnected) { lastBy = g; redraw(); } });
  const treeBlock = block({ title: 'Campaigns, ad sets and ads', range: win.dates, source: 'Spend: Meta · Results: ' + mName, brand: brand.name, flush: true, cls: 'ads-tree',
    actions: callMap ? [h('span', { class: 'c-chip' }, (d.calls.calls || []).length + ' suggestions')] : [] }, presetTabs, pdesc, table.el, foot);
  treeEl.set = g => { treeBlock.dataset.rows = g; };
  treeEl.set(groupOf());

  /* 5. changes */
  /* echoes folded the way Home folds them (metrics.foldChanges): one change per object within 2 minutes, no status echoes */
  const metaRows = d.ch && d.ch.rows ? foldChanges(d.ch.rows.filter(r => !/google|klaviyo|shopify|tiktok/i.test((r.category || '') + ' ' + (r.objectType || '')))).rows.slice(0, 10) : null;
  const chBody = !d.ch || d.ch.state === 'error' ? notConnected('The change log did not answer, so changes are not shown') : !metaRows.length ? h('p', { class: 'muted' }, 'No Meta changes from ' + win.dates + '.') :
    h('div', { class: 'chg-wrap' }, h('table', { class: 'chg' }, h('tbody', null, metaRows.map(r => h('tr', null,
      h('td', { class: 't' }, (() => { try { return new Date(r.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: brand.tz || undefined }); } catch { return ''; } })()),
      h('td', { class: 'w' }, r.actor || 'Meta'),
      h('td', null, r.summary || r.objectName || '', (r.clientWhy || r.reason) ? h('span', { class: 'why' }, r.clientWhy || r.reason) : null))))));
  const allLink = h('a', { class: 'ads-more', href: '#/brand/' + encodeURIComponent(brand.slug) + '/changes/index' }, 'All changes', ic('chevron-right'));
  const chBlock = block({ title: 'Changes on Meta', range: win.dates, source: 'Change log' + (d.ch && d.ch.asOf ? ', read ' + relativeTime(d.ch.asOf) : ''), brand: brand.name, actions: [allLink] }, chBody);

  const noTwLine = d.noTw ? h('p', { class: 'notconn' }, 'This brand has no Triple Whale, so sales are Meta’s own count.') : null;
  el.append(h('div', { class: 'ads' }, hl, noTwLine,
    kpiStrip(cells, cur, note),
    block({ title: 'Spend and credited sales by day', range: cs.win.dates, source: 'Spend: Meta · Credited sales: ' + mName, brand: brand.name }, chartNote, chart),
    treeBlock, chBlock));

  /* a link with ?panel=ad-<id> opens that ad */
  openFromAddress(k => { if (/^ad-/.test(k)) { const id = k.slice(3); const a = flattenAds(baseRows).find(x => x.id === id); if (a) openAd(a); } });
}
