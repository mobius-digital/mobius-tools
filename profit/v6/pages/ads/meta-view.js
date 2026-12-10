/* Ads > Meta: the Meta tiles, "Spend and sales by day", "Campaigns" (the Ads Manager tree, campaign > ad set > ad, in
   the kit table with column presets incl. "Meta vs pixel", saved views, the column picker, status tabs, search, group
   by), the health line, the changes, and the ad detail in the side panel. Chart decisions 2026-11-29. The attribution
   picker is the top bar's (rule 4 names); every Sales, ROAS and CPA column names its model. A change is made from a
   suggestion (the Suggestion column's chip and the count chip open the Suggestions panel, suggest.js; Yes, No and Undo
   are act.js), or by hand from any row: someone who may write gets a Change button in the name cell and in the ad
   detail (on or off, daily budget; edit.js, edit-model.js). ?sg=side opens the panel on load.
   The new look (look.js isV7, the plan, step 3): Triple Whale's plain table. Rows carry numbers only (no share bars,
   goal bars or ticks; the goal read is the word "under" or "over" on the number), an on or off switch in the name cell
   and the daily budget edited in place for someone who may write (v7-table.js, v7-write.js; the same meta.check and
   meta.write door, so every change is in the Change Log with Undo), paused rows quiet, and a campaign's or an ad set's
   name opens its drill-in with the day by day charts (rowpanel.js). The old look is untouched. */

import { edgeFade } from '../../kit/edgefade.js';
import { h, ic, tooltip, segmented, swap, delta, numText, miniBullet, goalStatus, grainFor, grainToggle, grainChart, pointName, lastLoadedChart, gateChart, trendKind } from '../../kit.js';
import { hbar, BAR } from '../../kit/bar.js';
import { wholeColumn, columnText } from '../../kit/number.js';
import { block, dataTable, breakdownPicker, setQuery, crossNow, onQuery, openFromAddress, notConnected, shareButton, empty } from '../../kit.js';
import { platformSpend, creditedSales, roas, cpa, adsTable, ads, changes, foldChanges, foldSame } from '../../metrics.js';
import { callsFor } from '../../calls.js';
import { modelLabel, modelOf, withModel, pixelModel } from '../../sources.js';
import { fmtValue, relativeTime, NONE } from '../../fmt.js';
import { windowFor, compareWindow, addDays, adRowsWindow } from '../../window.js';
import { dailyChart, fitChart, tapToRead } from './chart.js';
import { metaPaidRow, adCreatives, metaPacing } from './reads.js';
import { fillCreatives } from '../../metrics.js';
import { openAdPanel, openOrdersPanel } from './detail.js';
import { tileRow, goalUnder, srcChip, healthLine, syncedItem, shortNote, pageNow, setPage, fmtv, platformEmpty, pageCompare, hintAbove, treeFailed, dayHourChart } from './shared.js';
import { changeList } from './changes.js';
import { openSuggest, closeSuggest, suggestOpen, sgNow, suggestChip, liveCall, openCount, onSuggest, suggestStyles } from './suggest.js';
import { setWriter } from '../../write.js';
import { isSample } from '../../data.js';
import { sampleWrite, sampleObjects } from './write-sample.js';
import { editButton, openEdit, adEditActions } from './edit.js';
import { applyEdit, treeOf } from './edit-model.js';
import { isV7 } from '../../look.js';
import { v7Styles, goalNum, onOff, budgetCell, platformCount } from './v7-table.js';
import { goalTone, carriesBudget, canSwitch, switchState, controlsFor } from './v7-model.js';
import { metaSwitch, metaBudgetCheck } from './v7-write.js';
import { openRowPanel } from './rowpanel.js';
import { tilesV7, spendSalesV7 } from './top-v7.js';
import { editStyles } from './edit.js';
import { canWrite } from './act-model.js';
import { META_PRESETS, presetById, deliveryOf, flattenAds, remainderRow, derive, withShares, roleOf, enoughData,
  levelRows, levelCounts, LEVEL_WORD, reconcile, salesSpendDays, chartDays, compareFrom, trackingWords, phoneOrder, grainDays, hoursFromCum, zeroResult, tileSeries } from './model.js';

let offQuery = null, offSuggest = null;
/** The page is going: the panel closes and sample mode puts the real write door back. */
/* the background cover fill of the page on screen: a new render or leaving the page ends it */
let fillGen = 0;
export function cleanupMeta() { fillGen++; closeSuggest(); if (offSuggest) { offSuggest(); offSuggest = null; } if (isSample()) setWriter(null); }
const isPhone = () => typeof innerWidth !== 'undefined' && innerWidth < 768;
const LEVEL_NAME = { campaign: 'campaign', adset: 'ad set', ad: 'ad' };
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
  /* today alone has no ad rows until the night read: the campaign list and the ad list read yesterday (window.js) */
  const rowsWin = adRowsWindow(win);
  const [tree, rowsTree, adList, ch, calls, paid] = await Promise.all([
    adsTable(b, 'meta', win, opts),
    rowsWin === win ? null : adsTable(b, 'meta', rowsWin, opts),
    ads(b, rowsWin, opts).catch(() => []),
    changes(b, win).catch(() => null),
    ctx.mode && ctx.mode !== 'data' ? callsFor(b, { win }).catch(() => null) : null,
    metaPaidRow(b, win, send).catch(() => null),
  ]);
  /* thumbnails and copy for the ads that spent most (the creative read), and for a one-day window the 7 days to
     it, so the chart still shows pace on Today or Yesterday */
  const rows = rowsTree || tree;
  const adIds = flattenAds(rows.campaigns || []).sort((x, y) => (y.spend || 0) - (x.spend || 0)).slice(0, 200).map(a => a.id);
  /* the chart's compare line: the same-length earlier period's credited sales by day, when the sales read did not
     already bring them (it does not when the paid read held the previous period) */
  const cmpRead = async () => {
    if (win.days < 2 || !ctx.compare || ctx.compare === 'none' || (sales.compareSeries && sales.compareSeries.length)) return null;
    const cw = compareWindow(win, ctx.compare);
    if (!cw) return null;
    const c = await creditedSales(b, 'meta', cw, { compare: 'none', model, breakdown: false });
    return c && c.state !== 'error' && (c.series || []).length ? c.series : null;
  };
  let creatives, hours = null, cmpSeries = null;
  /* the first pass only: the page paints on it and renderMeta fills the rest in the background (fillCovers) */
  [creatives, hours, cmpSeries] = await Promise.all([adCreatives(adIds, { fill: false }).catch(() => new Map()),
    win.days === 1 && win.partial ? metaPacing(b).catch(() => null) : null, cmpRead().catch(() => null)]);
  return { spend, sales, ro, cp, tree, rowsTree: rows, rowsWin, adList, ch, calls, model, noTw, paid, creatives, adIds, hours, cmpSeries: (sales.compareSeries && sales.compareSeries.length ? sales.compareSeries : cmpSeries) };
}

/* ---------- columns ---------- */
/* the compare under a cell: the previous value in the column's own format and the brand currency, labeled, and the
   change (the kit's compare line prints compact money with no label; open item to fix it in the kit) */
function cmpLine(cp, format, cur, word, whole = false) {
  if (!cp) return null;
  /* rule 5: the compare under a whole-dollar column is whole dollars too */
  const prev = cp.value == null ? '' : whole && /^money/.test(format) ? columnText(cp.value, format, { cur, whole: true }) : fmtv(cp.value, format, cur);
  return h('span', { class: 'cell-cmp' }, h('span', { class: 'num' }, cp.value == null ? '' : word + ' ' + prev), delta(cp, { format }));
}
function columns(d, cur, goal, goalCost, callMap, cmpWord, openRow, editFor, v7 = null) {
  const rem = r => r.level === 'remainder';
  /* rule 5: a money column holding $1,000 or more anywhere (every level and the total) prints whole dollars on every row */
  const W = d.whole || {};
  const money = (v, format, id) => columnText(v, format, { cur, whole: !!W[id] });
  const withCmp = (main, r, key, format) => (cmpWord && r.compare && r.compare[key] ? h('span', { class: 'c-cmpw' }, main, cmpLine(r.compare[key], format, cur, cmpWord, !!W[key])) : main);
  const num = (id, label, format, extra = {}) => ({ id, label, format, align: 'right', ...extra,
    value: r => (rem(r) ? null : r[id]),
    cell: r => (r[id] == null ? (rem(r) ? '' : h('span', { class: 'c-dash' }, NONE)) : money(r[id], format, id)) });
  /* the share of spend under the number: the kit's one bar, the track = 100% of the parent's spend (a campaign: of all spend) */
  const share = r => (!v7 && r.share != null && r.level !== 'total' && !rem(r) ? hbar({ value: r.share, max: 1, height: BAR.cell }) : null);
  /* the table's goal read (the kit's miniBullet: goal tick, muted fill under goal) and the word, never color alone */
  const gbar = (v, g, lowerBetter) => (v == null || g == null ? null : miniBullet({ value: v, goal: g, better: lowerBetter ? 'down' : 'up', width: 44 }));
  const under = (v, g, lowerBetter) => (goalStatus(v, g, lowerBetter ? 'down' : 'up') === 'under' ? h('span', { class: 'c-under' }, lowerBetter ? 'over' : 'under') : null);
  /* v7: the number alone, the goal read as the word on it (a total reads no verdict) */
  const plainGoal = (text, v, g, lowerBetter, r) => goalNum(text, r.level === 'total' ? {} : goalTone(v, g, lowerBetter));
  /* v7: an ad set or ad in a lead campaign reads "Lead ads", never a red ROAS or CPA (v6 keeps its own reading) */
  const leadRow = r => !!r.lead || !!(v7 && v7.isLead && v7.isLead(r));
  /* v7: Meta's own count under the pixel's, on every row whose read carries it (never on the platform model, where the
     main number already is Meta's) */
  const ordersCell = r => (v7 && d.pixel && !rem(r)
    ? platformCount(fmtv(r.purchases, 'count'), { platform: 'Meta', count: r.platformPurchases, countText: r.platformPurchases == null ? '' : fmtv(r.platformPurchases, 'count'), mainText: fmtv(r.purchases, 'count'), credited: (d.resultsSource && d.resultsSource.name) || 'Triple Whale' })
    : h('span', null, fmtv(r.purchases, 'count')));
  const nameCell = r => {
    if (rem(r)) return h('span', { class: 'c-nm' }, r.name);
    const sub = r.level === 'ad' && r.adsetName ? r.campaignName + ' › ' + r.adsetName : r.level === 'adset' && r.campaignName ? r.campaignName : null;
    const nm = h('span', { class: 'c-nm' }, h('span', { class: 'c-nmt' }, r.name || NONE), sub ? h('span', { class: 'c-sub' }, sub) : null);
    if (v7) { const sw = v7.toggleFor(r); return sw ? h('span', { class: 'v7-row' }, sw, nm) : nm; }
    /* the by-hand Change button (edit.js), only for someone who may write here */
    const eb = editFor ? editFor(r) : null;
    return eb ? h('span', { class: 'me-nm' }, nm, eb) : nm;
  };
  const cols = [
    { id: 'name', label: 'Name', pinned: true, format: 'text', width: isPhone() ? (v7 ? 200 : 168) : 300, value: r => r.name, cell: nameCell, totalCell: false },
    { id: 'delivery', label: 'Delivery', sortable: true, width: 92, value: r => deliveryOf(r.status), cell: r => { const dl = deliveryOf(r.status); return dl ? h('span', { class: 'c-tag' + (dl === 'Live' ? ' live' : '') }, h('i'), dl) : ''; } },
    { id: 'budget', label: v7 ? 'Daily budget' : 'Budget', align: 'right', width: v7 ? 112 : 96, value: r => (rem(r) ? null : r.budget), cell: r => (r.budget == null ? '' : v7 ? (v7.budgetFor(r) || money(r.budget, 'money', 'budget')) : h('span', { class: 'c-nm' }, money(r.budget, 'money', 'budget'), h('span', { class: 'c-sub' }, r.level === 'campaign' ? 'Campaign' : r.level === 'adset' ? 'Ad set' : ''))), source: 'meta', group: 'Meta delivery' },
    { id: 'spend', label: 'Spend', format: 'money', align: 'right', width: 104, source: 'meta', defKey: 'meta_spend', value: r => (rem(r) ? null : r.spend),
      cell: r => (r.spend == null ? '' : withCmp(h('span', { class: 'c-sp' }, h('span', null, money(r.spend, 'money', 'spend')), share(r)), r, 'spend', 'money')) },
    num('revenue', withModel('Sales', d.model, 'meta'), 'money', { source: d.resultsSource.id, group: 'Results', orders: r => !!r.ordersRoute }),
    { id: 'roas', label: withModel('ROAS', d.model, 'meta'), format: 'ratio', align: 'right', width: 132, value: r => (rem(r) ? null : r.roasShown),
      cell: r => (leadRow(r) ? h('span', { class: 'c-dash' }, 'Lead ads') : r.roasShown == null ? (rem(r) ? '' : h('span', { class: 'c-dash' }, NONE)) : v7 ? plainGoal(numText(r.roasShown, 'ratio'), r.roasShown, goal, false, r) : h('span', { class: 'c-gb' }, gbar(r.roasShown, goal, false), h('span', null, numText(r.roasShown, 'ratio')), r.level === 'total' ? null : under(r.roasShown, goal, false))) },
    { id: 'cpa', label: withModel('CPA', d.model, 'meta'), format: 'money_precise', align: 'right', width: 112, value: r => (rem(r) ? null : r.cpaShown),
      cell: r => (leadRow(r) || r.cpaShown == null ? (rem(r) ? '' : h('span', { class: 'c-dash' }, NONE)) : withCmp(v7 ? plainGoal(money(r.cpaShown, 'money', 'cpa'), r.cpaShown, goalCost, true, r) : h('span', { class: 'c-gb' }, gbar(r.cpaShown, goalCost, true), h('span', null, money(r.cpaShown, 'money', 'cpa')), r.level === 'total' ? null : under(r.cpaShown, goalCost, true)), r, 'cpa', 'money_precise')) },
    { ...num('purchases', 'Orders', 'count', { source: d.resultsSource.id, group: 'Results', orders: r => !!r.ordersRoute }),
      cell: r => (r.purchases == null ? (rem(r) ? '' : h('span', { class: 'c-dash' }, NONE)) : withCmp(ordersCell(r), r, 'purchases', 'count')) },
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
    num('buyRate', 'Order rate', 'pct', { group: 'Funnel' }),
    num('leads', 'Leads', 'count', { source: 'meta' }),
    num('cpl', 'Cost per lead', 'money_precise', { group: 'Leads' }),
    /* Meta vs pixel (rule 4, vendor neutral): Meta's own order count beside the pixel's; the gap is how many times
       higher Meta is, 'No sales' when the pixel shows none */
    num('platformPurchases', 'Orders (Meta)', 'count', { source: 'meta', group: 'Meta vs pixel' }),
    { ...num('pixelPurchases', 'Orders (pixel)', 'count', { source: 'triple_whale', group: 'Meta vs pixel' }), value: r => (rem(r) || !d.pixel ? null : r.purchases),
      cell: r => (!d.pixel || r.purchases == null ? '' : fmtv(r.purchases, 'count')) },
    num('platformRevenue', 'Sales (Meta)', 'money', { source: 'meta', group: 'Meta vs pixel' }),
    { id: 'purchaseGap', label: 'Gap', align: 'right', group: 'Meta vs pixel', def: 'Orders Meta claims over orders the pixel credits: 1.44x means Meta claims 44% more.', value: r => (rem(r) ? null : r.purchaseGap),
      cell: r => (r.purchaseGap != null ? numText(r.purchaseGap, 'ratio') : !rem(r) && r.purchases === 0 && r.platformPurchases > 0 ? h('span', { class: 'c-dash' }, 'No sales') : '') },
    { id: 'revenueGap', label: 'Gap, sales', align: 'right', group: 'Meta vs pixel', value: r => (rem(r) ? null : r.revenueGap), cell: r => (r.revenueGap == null ? '' : numText(r.revenueGap, 'ratio')) },
    num('firstClick', 'Sales, First click', 'money', { source: 'triple_whale', group: 'By attribution model' }),
    { ...num('lastClick', 'Sales, Last click', 'money', { source: 'triple_whale', group: 'By attribution model' }) },
    { id: 'role', label: 'Role', group: 'By attribution model', value: r => roleOf(r.firstClick, r.lastClick), cell: r => roleOf(r.firstClick, r.lastClick) || '' },
    { ...num('age', 'Days live', 'count', { group: 'Creative' }), cell: r => (r.age == null ? '' : fmtValue(r.age, 'count')) },
    { id: 'enough', label: 'Enough data', group: 'Rules', value: r => (r.level === 'ad' ? enoughData({ spend: r.spend, days: r.age }, goalCost).words : null),
      cell: r => { if (r.level !== 'ad') return ''; const e = enoughData({ spend: r.spend, days: r.age }, goalCost); if (!e.words) return ''; return h('span', { class: 'c-pips', title: null }, h('i', { class: e.spendPip ? 'on' : '' }), h('i', { class: e.dayPip ? 'on' : '' }), e.words); } },
  ];
  /* the chip is a button: it opens the Suggestions panel on that row (a decision made there shows here at once) */
  if (callMap) cols.splice(1, 0, { id: 'suggestion', label: 'Suggestion', width: 120, value: r => { const c = liveCall(callMap.get(r.id)); return c ? (c.decided ? (c.decided.decision === 'yes' ? 'Done' : 'Said no') : c.label) : null; },
    cell: r => { const c = callMap.get(r.id); if (!c) return ''; return suggestChip(c, { onOpen: openRow }); } });
  return cols;
}

/* ---------- render ---------- */
export function renderMeta(el, ctx, d) {
  const brand = ctx.brand, win = ctx.win, cur = brand.currency;
  if (d.notConnected) {
    el.append(platformEmpty({ name: 'Meta', brandName: brand.name, holds: ['Ad spend, sales, ROAS, orders and CPA', 'Campaigns, ad sets and ads with saved columns', 'The orders behind every result'] }));
    return;
  }
  const { spend, sales, ro, cp, tree } = d;
  /* the campaign list's own read: yesterday's on a window of today alone (no ad rows until the night read) */
  const rowsTree = d.rowsTree || tree, rw = d.rowsWin || win, yest = rw !== win;
  const model = modelOf(d.model);
  const mName = modelLabel(d.model, 'meta');
  const goal = ro.goal && ro.goal.value != null ? +ro.goal.value : null;
  const goalCost = cp.goal && cp.goal.value != null ? +cp.goal.value : null;
  /* a goal that did not load says so; "No goal set" only when neither ROAS nor CPA has one (one word, not two rules) */
  const noGoal = g => (g && g.notLoaded ? 'Goal not loaded' : goal == null && goalCost == null ? 'No goal set' : null);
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
  const baseRows = withShares((rowsTree.campaigns || []).map(enrich).map(derive), rowsTree.total && rowsTree.total.spend);
  /* sample mode: a by-hand change dry runs on what these rows show (nothing is sent) */
  if (isSample()) sampleObjects(baseRows);
  /* one compare word with the top bar; a part day (Today) shows no compare that is not the same hours */
  const pc = pageCompare(ctx, 'Meta');
  const cmpWord = pc.word, cmpShort = pc.short, tableCmp = pc.table && !yest ? cmpWord : null;
  /* yesterday's list is judged on its own total; today's spend says nothing about it */
  const failed = yest ? treeFailed(rowsTree, null) : treeFailed(tree, spend);
  /* the previous period's purchases, from the same paid read, only when its window is the one the page compares to */
  const cw = ctx.compare === 'previous' ? compareWindow(win, 'previous') : null;
  const paidPrevOk = !!(cw && d.paid && d.paid.prev && d.paid.window && d.paid.window.pf === cw.from && d.paid.window.pt === cw.to);
  const purchCmp = paidPrevOk && pc.table && tree.total ? { ...compareFrom(tree.total.purchases, d.paid.prev.purchases, true), kind: 'previous', window: cw } : null;
  const total = yest ? (rowsTree.total ? { ...derive(rowsTree.total), name: 'Total', lead: false, level: 'total', compare: null } : null)
    : tree.total ? { ...derive(tree.total), name: 'Total', roasShown: ro.value, cpaShown: cp.value, roas: ro.value, cpa: cp.value, lead: false, level: 'total',
    compare: tree.total.compare && pc.table ? { ...tree.total.compare, purchases: purchCmp, cpa: pc.keep(cp.compare) } : null } : null;
  const REM_KEYS = ['spend', 'revenue', 'purchases', 'leads'];
  const callMap = d.calls && d.calls.calls ? new Map(d.calls.calls.filter(c => c.objectId).map(c => [String(c.objectId), c])) : null;
  /* sample mode: Yes, No and Undo run against the sample writer (nothing is sent); cleanupMeta puts the door back */
  if (isSample()) setWriter(sampleWrite);
  suggestStyles();
  const openRow = call => openSuggest(ctx, { row: call ? call.id : null });
  /* "N to decide" only for someone who may write here; anyone else reads a plain count */
  const mayWriteBrand = () => canWrite(ctx.session, brand);

  /* head: the as-of chip and the page share */
  const resultsSrc = tree.resultsSource || sales.source;
  ctx.setHead({
    asOf: tree.asOf || spend.asOf,
    sources: [{ id: 'meta', name: 'Meta', asOf: spend.asOf ? Date.parse(spend.asOf) : null, state: spend.state }, { id: resultsSrc.id, name: resultsSrc.name + ' (results)', asOf: sales.asOf ? Date.parse(sales.asOf) : null, state: sales.state }],
    actions: [shareButton({ page: true, title: 'Ads, Meta', range: win.dates, source: 'Spend: Meta · Results: ' + mName, brand: brand.name, target: () => el })],
  });

  /* 1. health line. The new look names no read times here (Cole, Dec 2: one Refresh at the top of the page, whose
     tooltip carries each source's time): a read that has not answered yet still says so. */
  const readItem = (name, asOf) => (isV7() && asOf ? [] : [syncedItem(name, asOf)]);
  const hl = healthLine([
    ...readItem('Meta', spend.asOf),
    ...(resultsSrc.id === 'meta' ? [] : readItem(resultsSrc.name, sales.asOf)),
    { label: 'Account, payment and limit', value: 'not read yet', tone: 'unread' },
    { label: 'Rejected ads', value: 'not connected yet', tone: 'unread' },
    ...(failed ? [{ label: 'Campaign list', value: 'did not load', tone: 'bad', icon: 'alert' }] : []),
    ...(() => { const tw = pixelModel(model) ? trackingWords(tree.total) : null;
      return tw ? [{ label: tw.label, value: tw.value }, { label: 'Conversions API share, dedup and match quality', value: 'not connected yet', tone: 'unread' }]
        : [{ label: 'Meta vs pixel', value: pixelModel(model) ? 'no orders to compare yet' : 'Meta’s own count in use', tone: 'unread' }]; })(),
    ...(win.partial ? [{ label: 'Pace today', value: 'not read yet', tone: 'unread' }] : []),
    ...(brand.handsOff ? [{ label: 'Hands off', value: 'read only', tone: 'bad', icon: 'lock' }] : []),
    ...([spend, sales].filter(m => m.state === 'error').map(m => ({ label: m.source ? m.source.name + ' did not answer' : 'A read failed', value: null, tip: shortNote(m.stateNote).replace(/^./, c => c.toUpperCase()), tone: 'bad', icon: 'alert' }))),
  ]);

  /* 2. the Meta tiles (chart decision "Meta"): section header 'Meta', subtitle = dates and model; five shared
     tiles, Ad spend, Sales, ROAS, Orders, CPA, the goal under ROAS and CPA and dashed in their lines. The lines
     follow the page grain; one day draws a line only where a read goes by the hour. */
  const t = tree.total || {};
  const leadSpend = !!(spend.breakdown && spend.breakdown.rows.some(r => r.id === 'lead_ads' && r.value > 0));
  /* one day (review.json "Tiles on one day" cut): a line only where a read goes by the hour, as on Home. Today the
     Ad spend tile is Meta's own spend as a running total by hour; every other tile, and a closed day, has no line. */
  const oneDay = win.days === 1;
  const hourCum = oneDay && d.hours && d.hours.state === 'ok' && (d.hours.cum || []).length ? d.hours.cum.map(v => (v == null ? null : +v)) : null;
  let ts, tKind;
  if (oneDay) {
    ts = { labels: hourCum ? hourCum.map((_, i) => (i === 0 ? '12 AM' : i < 12 ? i + ' AM' : i === 12 ? '12 PM' : (i - 12) + ' PM')) : [], spend: hourCum, sales: null, roas: null, orders: null, cpa: null };
    tKind = 'hour';
  } else {
    const tPaid = (d.paid && d.paid.series) || [];
    const tDays = chartDays({ spend: spend.series || [], sales: sales.series || [], salesSpend: salesSpendDays(tPaid, tree.campaigns || []), leadSpend });
    const purch = new Map(tPaid.map(x => [x.date, x.purchases == null ? null : +x.purchases]));
    tDays.forEach(x => { x.purchases = purch.has(x.date) ? purch.get(x.date) : null; });
    const tGrain = (g0 => (g0 === 'hour' ? 'day' : g0))(grainFor({ from: win.from, to: win.to }, pageNow().grain).grain);
    ts = tileSeries(tDays, tGrain, { from: win.from, to: win.to });
    tKind = trendKind({ key: 'meta_spend', oneDay, grain: tGrain });
  }
  const resultSrcId = sales.source && sales.source.id;
  const salesBad = sales.state === 'error';
  const tileItems = [
      { key: 'meta_spend', label: 'Ad spend', logo: 'meta', value: spend.value, format: 'money', compare: pc.keep(spend.compare), trend: ts.spend, state: spend.state === 'error' ? 'error' : 'ok' },
      { key: 'meta_sales', label: 'Sales', logo: resultSrcId, value: sales.value, format: 'money', compare: pc.keep(sales.compare), trend: ts.sales, state: sales.state === 'error' ? 'error' : 'ok' },
      /* a ratio whose sales did not load never shows a number or a goal verdict (audit) */
      { key: 'meta_roas', label: 'ROAS', value: salesBad ? null : ro.value, format: 'ratio', compare: salesBad ? null : pc.keep(ro.compare), trend: salesBad ? null : ts.roas, goal, goalText: ro.state === 'error' || salesBad ? null : goalUnder(goal, 'ratio', cur) || noGoal(ro.goal), state: ro.state === 'error' || salesBad ? 'error' : 'ok' },
      { key: 'meta_orders', label: 'Orders', logo: resultSrcId, value: t.purchases ?? null, format: 'count', compare: purchCmp, trend: ts.orders, state: treeFailed(tree, spend) && t.purchases == null ? 'error' : 'ok' },
      { key: 'meta_cpa', label: 'CPA', value: salesBad ? null : cp.value, format: 'money_precise', compare: salesBad ? null : pc.keep(cp.compare), trend: salesBad ? null : ts.cpa, goal: goalCost, goalText: cp.state === 'error' || salesBad ? null : goalUnder(goalCost, 'money', cur) || noGoal(cp.goal), state: cp.state === 'error' || salesBad ? 'error' : 'ok' },
  ];
  /* the new look: the headline tiles of Home and Store > Sales, the same items (so the same numbers), no sparklines */
  const tiles = isV7()
    ? tilesV7({ items: tileItems, cur, cmpWord: pc.today ? null : cmpWord, partial: !!win.partial, name: 'Meta',
      scope: 'Spend: Meta. Sales and ROAS: ' + mName + '.' + (leadSpend ? ' ROAS and CPA count sales campaigns only.' : '') })
    : tileRow({ name: 'Meta', logo: 'meta', sub: win.dates + ', ' + mName, cur, cmpWord: pc.today ? null : cmpWord, labels: ts.labels, trendKind: tKind, caption: null,
      tiles: tileItems, extra: leadSpend ? h('span', { class: 'ads-sec-n' }, 'ROAS and CPA count sales campaigns only') : null });

  /* 3. "Spend and sales by day" (chart decision): one chart, spend bars and the sales line on one dollar axis, the
     previous period the only muted series, a thin ROAS strip with the goal dashed. Grain follows the range. One
     day is by hour: Meta's own spend by hour today, or the store's sales by hour on a closed day (Meta has no hourly
     read for a closed day). Subtitle: dates and model only; the source is a chip. */
  const goalLabel = goal == null ? null : 'Goal ' + numText(goal, 'ratio');
  const hoursOk = !!(win.days === 1 && d.hours && d.hours.state === 'ok' && d.hours.cum.length);
  const dayHrs = win.days === 1 && !hoursOk;
  const chartSource = hoursOk ? 'Meta' : dayHrs ? 'Store, Meta' : pixelModel(model) ? 'Meta, pixel' : 'Meta';
  const chartBox = h('div', { class: 'ads-chart' });
  const chartActs = h('span', { class: 'ads-gt' });
  let metaEl = null, chartRange = win.dates + ', ' + mName;
  const setRange = txt => { chartRange = txt; if (metaEl) metaEl.textContent = txt; };
  /* the title follows the grain (one chart, never a by-day and a by-week copy) */
  let chartTitle = 'Spend and sales by day';
  const setTitle = t => { chartTitle = t; const el = metaEl && metaEl.closest('.eb') && metaEl.closest('.eb').querySelector('.eb-title'); if (el) el.textContent = t; };
  const drawChart = () => {
    if (hoursOk) {
      /* today: Meta's own spend by hour, the usual day (last 7 days) as the step line; bars by hour */
      const hrs = hoursFromCum(d.hours.cum), usual = hoursFromCum(d.hours.usual);
      while (hrs.length < 24) hrs.push(null);
      const now = hrs.reduce((a, v, i) => (v != null ? i : a), null);
      const c = grainChart({ grain: 'hour', style: 'bars', hours: hrs, lastWeek: usual.length ? usual : null, now, format: 'money', title: 'Ad spend by hour', dayLabel: 'Today', lastLabel: 'Usual day, last 7 days', width: isPhone() ? Math.max(300, innerWidth - 40) : 1000 });
      setRange(d.hours.today ? pointName(d.hours.today) : win.dates);
      swap(chartActs, srcChip(chartSource)); swap(chartBox, tapToRead(c.el));
      return;
    }
    if (dayHrs) {
      const c = dayHourChart({ brand, date: win.to, platform: 'Meta', spend: spend.value, cur, onRange: setRange });
      setRange(c.range); swap(chartActs, srcChip(chartSource)); swap(chartBox, c.el);
      return;
    }
    const salesSpend = salesSpendDays((d.paid && d.paid.series) || [], tree.campaigns || []);
    let days = chartDays({ spend: spend.series || [], sales: sales.series || [], roas: ro.series || [], salesSpend, compare: d.cmpSeries || null, leadSpend });
    let chip = null;
    if (days.length < 2 && spend.value != null && spend.state !== 'error') {
      if (!days.length) days = [{ date: win.to, spend: spend.value, salesSpend: leadSpend ? null : spend.value, sales: sales.value, roas: ro.value, compareSales: null }];
      const last = days[days.length - 1].date;
      if (last !== win.to) chip = h('span', { class: 'pill quiet ads-daychip' }, pointName(last));
    }
    const g = grainFor({ from: win.from, to: win.to }, pageNow().grain);
    const grain = g.grain === 'hour' ? 'day' : g.grain;
    const rows = grainDays(days, grain, { from: win.from, to: win.to });
    setTitle('Spend and sales by ' + (grain === 'week' ? 'week' : grain === 'month' ? 'month' : 'day'));
    const noRows = !rows.length && spend.state === 'error';
    swap(chartActs, noRows || days.length < 2 ? null : grainToggle({ info: g, onChange: v => { setPage({ grain: v === g.default ? null : v }); drawChart(); } }), srcChip(chartSource));
    setRange(noRows ? 'Finding the last day that loaded' : (days.length < 2 ? pointName(days[0] ? days[0].date : win.to) + ' only' : win.dates) + ', ' + mName);
    swap(chartBox, chip, rows.length
      ? isV7() ? spendSalesV7({ rows, grain, goal, cur, cmpName: cmpWord ? cmpWord.replace('vs ', '') : null, partial: !!win.partial, height: isPhone() ? 220 : 280 })
        : fitChart(width => dailyChart({ days: rows, grain, goal, width, goalLabel, partial: !!win.partial, salesLabel: 'Sales', compareLabel: cmpWord ? 'Sales, ' + cmpWord.replace('vs ', '') : null, roasStrip: !leadSpend || !!salesSpend }), isPhone() ? Math.max(300, innerWidth - 40) : 1000)
      : spend.state === 'error' ? lastDay() : h('p', { class: 'muted' }, 'No Meta spend from ' + win.dates + '.'));
  };
  /* the window's read failed: the newest single day that does load, named by a chip (kit lastLoadedChart) */
  function lastDay() {
    const o1 = { compare: 'none', model: d.model, breakdown: false };
    return lastLoadedChart({ date: win.to, back: 7, dayName: pointName,
      load: async dt => {
        const w1 = windowFor(brand, { preset: 'custom', from: dt, to: dt });
        const [s1, c1] = await Promise.all([platformSpend(brand, 'meta', w1, o1), creditedSales(brand, 'meta', w1, o1)]);
        return s1.state === 'error' || s1.value == null ? null : { date: dt, spend: s1.value, salesSpend: leadSpend ? null : s1.value, sales: c1.value, roas: !leadSpend && c1.value != null && s1.value ? c1.value / s1.value : null, compareSales: null };
      },
      isEmpty: x => !x,
      render: (x, dt) => { setRange('Showing ' + pointName(dt) + ', the last day that loaded, ' + mName);
        return fitChart(width => dailyChart({ days: [x], goal, width, goalLabel, salesLabel: 'Sales' }), isPhone() ? Math.max(300, innerWidth - 40) : 1000); } });
  }
  drawChart();
  const chartBlock = gateChart('ads-spend-and-sales-by-day', () => block({ title: hoursOk ? 'Ad spend by hour' : dayHrs ? 'Store sales by hour' : chartTitle, range: chartRange, brand: brand.name, actions: [chartActs] }, chartBox));
  metaEl = chartBlock && chartBlock.querySelector('.eb-meta');
  if (metaEl) metaEl.textContent = chartRange;

  /* 4. tree */
  const st = pageNow();
  let preset = presetById(!pixelModel(model) && st.preset === 'truth' ? 'performance' : st.preset || 'performance');
  let status = st.status, q = st.q;
  const groupOf = () => { const by = crossNow({ by: 'campaign' }).by; return by === 'ad' ? 'ad' : by === 'adset' ? 'adset' : 'campaign'; };
  const allRows = [...baseRows, ...baseRows.flatMap(c => c.children || []), ...flattenAds(baseRows), ...(total ? [total] : [])];
  const whole = Object.fromEntries(['budget', 'spend', 'revenue', 'platformRevenue', 'firstClick', 'lastClick', 'cpa', 'cpm', 'cpc', 'cpl'].map(k => [k, wholeColumn(allRows.map(r => (k === 'cpa' ? r.cpaShown : r[k])), 'money')]));
  /* a change by hand (edit.js): the row shows the new status or budget at once, and Undo puts it back */
  const moved = e => { if (applyEdit(baseRows, e) && table.el.isConnected) { table.update(rowsNow()); drawStatus(); drawFoot(); } };
  const editOpts = { brand, rows: baseRows, win, model: d.model, goal, goalCost, onDone: moved, onUndo: moved };
  const editRow = r => openEdit({ ...editOpts, row: r });
  /* the new look: no pencil; the switch and the budget sit in the row, the full sheet stays one tap away in the drill-in */
  const V7 = isV7();
  const editFor = !V7 && mayWriteBrand() && !failed ? r => editButton(r, brand, editRow) : null;
  let v7cells = null;
  if (V7) {
    v7Styles(); editStyles();
    const ctl = controlsFor(ctx.session, brand, { failed });
    const v7o = { brand, rows: baseRows, win, model: d.model, goal, goalCost, editOpts, onDone: moved, onUndo: moved };
    /* the rows under a lead campaign (its ad sets and ads carry no objective of their own) */
    const leadIds = new Set(baseRows.filter(c => c.lead).flatMap(c => [...(c.children || []), ...flattenAds([c])]).map(x => String(x.id)));
    v7cells = {
      isLead: r => leadIds.has(String(r.id)),
      toggleFor: r => (ctl && ['campaign', 'adset', 'ad'].includes(r.level) && canSwitch(r)
        ? onOff({ on: switchState(r.status).on, name: r.name, level: LEVEL_NAME[r.level], onToggle: () => metaSwitch(v7o, r) }) : null),
      budgetFor: r => (ctl && carriesBudget(r, treeOf(baseRows, r).campaign)
        ? budgetCell({ value: r.budget, cur, whole: !!whole.budget, name: r.name, check: amt => metaBudgetCheck(v7o, r, amt) }) : null),
    };
  }
  const cols = columns({ resultsSource: resultsSrc, model: d.model, pixel: pixelModel(model), whole }, cur, goal, goalCost, callMap, tableCmp ? cmpShort : null, openRow, editFor, v7cells);
  const colsFor = p => (isPhone() ? phoneOrder(p.columns) : p.columns);
  /* one walk for the rows and the tab counts: the count on a tab is the number of rows under it */
  const rowsNow = () => {
    const g = groupOf();
    let rows = levelRows(baseRows, { status, q, level: g });
    if (g !== 'campaign') rows = rows.map(r => ({ ...r, share: total && total.spend ? (r.spend || 0) / total.spend : null }));
    const rem = status === 'all' && !q && !failed ? remainderRow(rows, total, REM_KEYS) : null;
    if (rem) rows = [...rows, rem];
    return rows;
  };
  const openAd = r => {
    const c = baseRows.find(x => (x.children || []).some(s => (s.children || []).some(a => a.id === r.id)));
    const s = c && c.children.find(x => (x.children || []).some(a => a.id === r.id));
    const ad = (s && s.children.find(a => a.id === r.id)) || r;
    openAdPanel({ ad, adset: s, campaign: c, siblings: s ? s.children : [], goal, goalCost, brand, win: rw, model: d.model, onOpen: openAd,
      actions: mayWriteBrand() ? () => adEditActions({ ...editOpts, row: ad }) : null });
  };
  /* v7: a campaign's or an ad set's name opens its drill-in (the charts that left the rows) */
  const openRowV7 = r => {
    const t = treeOf(baseRows, r);
    const node = (r.level === 'campaign' ? t.campaign : t.adset) || r;
    openRowPanel({ row: node, campaign: t.campaign, brand, win: rw, model: d.model, goal, goalCost, onOpenAd: openAd,
      actions: mayWriteBrand() && !failed ? () => rowChange(node, t.campaign) : null });
  };
  /* the drill-in's foot for someone who may write: the full sheet (goal read, house rules, the why) */
  const rowChange = (node, camp) => {
    const on = switchState(node.status).on;
    const b = (label, start) => { const x = h('button', { type: 'button', class: 'btn md secondary' }, label); x.addEventListener('click', () => openEdit({ ...editOpts, row: node, start })); return x; };
    return h('section', { class: 'me-acts', 'aria-label': 'Change this ' + LEVEL_NAME[node.level] },
      h('h3', null, 'Change'),
      h('div', { class: 'row' }, canSwitch(node) ? b(on ? 'Turn off' : 'Turn on', 'status') : null, carriesBudget(node, camp) ? b('Daily budget', 'budget') : null),
      h('p', null, 'A dry run with Meta first, then the write. Logged in Changes with Undo for 24 hours.'));
  };
  /* a brand with no Triple Whale has no pixel to compare: the Meta vs pixel set is not offered */
  const PRESETS_HERE = META_PRESETS.filter(p => pixelModel(model) || p.id !== 'truth');
  const table = dataTable({
    id: 'ads.meta.tree', label: 'Meta campaigns, ad sets and ads', columns: cols, rows: failed ? [] : rowsNow(), total: failed ? null : total, currency: cur, compare: !!tableCmp,
    ...(V7 ? { rowHeight: 'roomy', rowClass: r => (['campaign', 'adset', 'ad'].includes(r.level) && deliveryOf(r.status) === 'Off' ? 'v7-off' : '') } : {}),
    wrapNames: true, zeroFlag: { test: r => zeroResult(r, 'purchases'), label: 'No sales' },
    sort: { by: 'spend', dir: 'desc' }, presets: PRESETS_HERE.map(p => ({ label: p.label, text: p.text, columns: colsFor(p) })),
    /* read at each draw, so a search with no match says so (q changes after the table is built) */
    get empty() { return { title: q ? `No ads match "${q}"` : 'No rows on this tab', text: q ? 'Clear the search to see every row.' : 'Pick another tab.' }; },
    /* on a phone the Change button is not in the name cell: a tap on a campaign or ad set row opens the sheet there */
    onRow: r => { if (r.level === 'ad') openAd(r); else if (V7 && (r.level === 'campaign' || r.level === 'adset')) openRowV7(r); else if (mayWriteBrand() && !failed && isPhone() && (r.level === 'campaign' || r.level === 'adset')) editRow(r); },
    onThumb: r => { if (r.level === 'ad') openAd(r); },
    onOrders: r => openOrdersPanel({ row: r, brand, win: rw, model: d.model }),
  });
  const presetTabs = edgeFade(h('div', { class: 'ads-presets', role: 'tablist', 'aria-label': 'Column sets' }));
  const pdesc = h('div', { class: 'ads-pdesc' });
  const drawPresets = () => {
    swap(presetTabs, ...PRESETS_HERE.map(p => { const b = h('button', { type: 'button', role: 'tab', 'aria-selected': String(p.id === preset.id) }, p.label); b.addEventListener('click', () => { preset = p; setPage({ preset: p.id }); table.setColumns(colsFor(p)); drawPresets(); }); return b; }));
    swap(pdesc, h('span', null, preset.text), preset.missing ? notConnected(preset.missing) : null);
  };
  drawPresets();
  if (st.preset || isPhone()) table.setColumns(colsFor(preset));
  const statusBox = h('span', { class: 'ads-status' });
  const drawStatus = () => {
    if (failed) { swap(statusBox); return; }
    const g = groupOf(), n = levelCounts(baseRows, { q, level: g }), w = LEVEL_WORD[g];
    const items = [{ id: 'all', label: 'All ' + n.all }, { id: 'Live', label: 'Live ' + n.Live }, ...(n.Scheduled ? [{ id: 'Scheduled', label: 'Scheduled ' + n.Scheduled }] : []), { id: 'Off', label: 'Off ' + n.Off }];
    const seg = segmented(items, status, v => { status = v; setPage({ status: v }); table.update(rowsNow()); drawFoot(); }, { label: 'Delivery of ' + w[1], size: 'sm' });
    swap(statusBox, seg, h('span', { class: 'ads-lvl' }, w[1]));
  };
  const search = h('input', { class: 'ads-search', type: 'search', placeholder: 'Search name or card number', 'aria-label': 'Search name or card number', value: q, autocomplete: 'off' });
  /* the attribution picker lives in the top bar (rule 4 names, sources.js pickerModels); the table's own copy with
     the old names ('Pixel', 'Last click' for any channel) is gone, and every Sales, ROAS and CPA column names it */
  const foot = h('div', { class: 'ads-foot' });
  const drawFoot = () => {
    if (failed) { swap(foot, h('span', null, 'Spend in the tiles: Meta. The campaign list is a separate read; it did not answer, so no rows are shown.')); return; }
    const shown = rowsNow();
    const rc = total && status === 'all' && !q ? reconcile(shown, total, { keys: ['spend', 'revenue'], tol: 0.5, warnShare: 0.05 }) : null;
    const line = !rc ? h('span', null, 'Filtered: the total row is the whole account')
      : rc.state === 'ok' ? h('span', { class: 'ok' }, ic('check'), 'Rows add up to the total')
      : h('span', { class: rc.state === 'warn' ? 'warn' : '' }, rc.state === 'warn' ? ic('alert') : null,
        columnText(rc.rem.spend, 'money', { cur, whole: whole.spend }) + ' spend and ' + columnText(rc.rem.revenue, 'money', { cur, whole: whole.revenue }) + ' sales are in ads now off or not matched' + (rc.state === 'warn' && rc.share != null ? ' (' + fmtValue(rc.share, 'pct') + ' of spend)' : ''));
    swap(foot, line, rc && rc.state !== 'ok' ? h('span', null, 'The muted last row holds them, so the table still meets the total.') : null,
      h('span', null, 'Spend and delivery: Meta. Sales, orders, ROAS and CPA: ' + mName + '. Status and budgets as Meta held them at the read.'));
  };
  const treeEl = { set: null };
  const redraw = () => { lastBy = groupOf(); table.update(rowsNow()); drawStatus(); drawFoot(); if (treeEl.set) treeEl.set(groupOf()); };
  let st0 = 0;
  search.addEventListener('input', () => { clearTimeout(st0); st0 = setTimeout(() => { q = search.value.trim(); setPage({ q }); redraw(); }, 160); });
  const groupCtl = breakdownPicker({ value: groupOf(), options: ['campaign', 'adset', 'ad'], label: 'Rows', rowsOnly: true, onChange: by => { setQuery({ by: by === 'none' ? null : by }); redraw(); } });
  /* phone: the Change button is not drawn in the name cell; one line says a row tap opens it */
  if (editFor && isPhone()) table.el.prepend(h('p', { class: 'me-hint' }, 'Tap a campaign or ad set to change it. Tap an ad to open it.'));
  const tools = table.el.querySelector('.tbl-tools');
  if (tools) { const sp = tools.querySelector('.sp'); tools.prepend(statusBox, search); if (sp) sp.after(groupCtl); }
  drawStatus();
  drawFoot();
  hintAbove(table.el);
  if (failed) table.setState('error', { title: 'Campaign list did not load', text: (yest ? 'The campaigns, ad sets and ads for ' + rw.dates + ' did not load.' : 'Meta spend for ' + rw.dates + ' came back' + (spend.value != null ? ' (' + fmtv(spend.value, 'money', cur) + ')' : '') + ', but the campaigns, ad sets and ads did not.') + ' An empty list here does not mean an ad is off.' + (rowsTree.stateNote ? ' ' + shortNote(rowsTree.stateNote).replace(/^./, c => c.toUpperCase()) + '.' : '') });
  /* Rows changed from the address (Back, a pasted link): redraw the rows, not the page */
  let lastBy = groupOf();
  if (offQuery) offQuery();
  offQuery = onQuery(() => {
    const g = groupOf(); if (g !== lastBy && table.el.isConnected) { lastBy = g; redraw(); }
    /* a pasted link with ?sg=side on this same page opens the Suggestions panel */
    if (table.el.isConnected && sgNow().sg === 'side' && !suggestOpen()) openSuggest(ctx);
  });
  /* "Campaigns" (chart decision, keep): the goal printed once in the subtitle, every result column names its model */
  const goalLine = [goal != null ? 'ROAS goal ' + numText(goal, 'ratio') : null, goalCost != null ? 'CPA goal ' + numText(goalCost, 'money', { cur }) : null].filter(Boolean).join(', ');
  /* the count chip: how many suggestions wait for a Yes or No (this tab's decisions applied); it opens the panel */
  const sgChip = callMap ? h('button', { type: 'button', class: 'c-chip ads-sgbtn', 'aria-haspopup': 'dialog' }) : null;
  const drawSg = () => {
    if (!sgChip) return;
    const all = d.calls.calls || [], n = mayWriteBrand() ? openCount(all) : 0;
    swap(sgChip, brand.handsOff ? ic('lock') : null, brand.handsOff ? all.length + (all.length === 1 ? ' suggestion' : ' suggestions') + ', hands off' : n ? n + ' to decide' : all.length + (all.length === 1 ? ' suggestion' : ' suggestions'));
    sgChip.setAttribute('aria-label', 'Open Suggestions: ' + sgChip.textContent);
  };
  if (sgChip) { sgChip.addEventListener('click', () => openSuggest(ctx)); drawSg(); }
  const yestNote = yest ? h('p', { class: 'ads-pdesc' }, h('span', null, 'Meta sends campaign, ad set and ad rows once a night, so this list is yesterday, ' + rw.dates + '. The tiles above are today.')) : null;
  const treeBlock = block({ title: yest ? 'Campaigns, yesterday' : 'Campaigns', range: [rw.dates, mName, goalLine].filter(Boolean).join(', '), brand: brand.name, flush: true, cls: 'ads-tree',
    actions: [sgChip, srcChip(pixelModel(model) ? 'Meta, pixel' : 'Meta')].filter(Boolean) }, yestNote, presetTabs, pdesc, table.el, foot);
  treeEl.set = g => { treeBlock.dataset.rows = g; };
  treeEl.set(groupOf());

  /* a decision in the panel: the count chip and the Suggestion column follow at once */
  if (offSuggest) offSuggest();
  offSuggest = onSuggest(() => { if (!table.el.isConnected) return; drawSg(); table.update(rowsNow()); });

  /* 5. changes */
  /* echoes folded the way Home folds them (metrics.foldChanges + foldSame): one change per object within 2 minutes, no
     status echoes, and the tool's echo or 'Relaunched' line of the same change within 5 minutes */
  /* team and app actions by default; Meta's own events ("Ad delivered", "Account billed") behind the toggle */
  const metaRows = d.ch && d.ch.rows ? foldSame(foldChanges(d.ch.rows.filter(r => !/google|klaviyo|shopify|tiktok/i.test((r.category || '') + ' ' + (r.objectType || '')))).rows) : null;
  const chBody = !d.ch || d.ch.state === 'error' ? notConnected('The change log did not answer, so changes are not shown')
    : changeList({ rows: metaRows.map(r => ({ at: r.at, who: r.actor, what: r.summary || r.objectName || '', why: r.clientWhy || r.reason || null })), platform: 'Meta', tz: brand.tz, limit: 10, empty: 'No Meta changes from ' + win.dates + '.' });
  const allLink = h('a', { class: 'ads-more', href: '#/brand/' + encodeURIComponent(brand.slug) + '/changes/index' }, 'All changes', ic('chevron-right'));
  const chBlock = block({ title: 'Changes on Meta', range: win.dates, brand: brand.name, actions: [srcChip('Change log' + (!isV7() && d.ch && d.ch.asOf ? ', read ' + relativeTime(d.ch.asOf) : '')), allLink] }, chBody);

  const noTwLine = d.noTw ? h('p', { class: 'notconn' }, 'This brand has no Triple Whale, so sales are Meta’s own count.') : null;
  el.append(h('div', { class: 'ads' }, hl, noTwLine,
    gateChart('ads-meta', () => tiles),
    chartBlock,
    treeBlock, chBlock));
  fillCovers(el, baseRows, d);

  /* a link with ?sg=side opens the Suggestions panel (on ?sgrow=<key> when set) */
  if (sgNow().sg === 'side') openSuggest(ctx);
  /* a link with ?panel=ad-<id> opens that ad */
  openFromAddress(k => {
    if (/^ad-/.test(k)) { const id = k.slice(3); const a = flattenAds(baseRows).find(x => x.id === id); if (a) openAd(a); }
    else if (V7 && /^row-/.test(k)) { const id = k.slice(4); const r = [...baseRows, ...baseRows.flatMap(c => c.children || [])].find(x => String(x.id) === id); if (r) openRowV7(r); }
  });
}

/** The covers the first creative read left out, asked once in the background (metrics.js fillCreatives) after the
    page has painted. Each answer goes into the rows (so a later redraw keeps it) and into the thumbnails on screen in
    place (kit/table.js tthumb data-adid), never a full redraw. A new render, cleanupMeta (route change, brand switch)
    or the page leaving the document stops it. -> the fill's promise (tests) */
export function fillCovers(el, rows, d) {
  const gen = ++fillGen;
  const ids = d && d.adIds ? d.adIds : [];
  const have = d && d.creatives ? d.creatives : new Map();
  if (!ids.length || ids.every(id => (have.get(String(id)) || {}).thumb)) return Promise.resolve(have);
  const alive = () => gen === fillGen && el.isConnected !== false;
  const byId = new Map();
  const walk = list => (list || []).forEach(r => { if (r.level === 'ad') { const k = String(r.id); if (!byId.has(k)) byId.set(k, []); byId.get(k).push(r); } walk(r.children); });
  walk(rows);
  return fillCreatives(ids, have, { alive, onBatch: got => got.forEach((cr, id) => {
    (byId.get(id) || []).forEach(r => { if (cr.thumb) r.thumb = cr.thumb; r.creative = cr; });
    if (!cr.thumb || typeof el.querySelectorAll !== 'function') return;
    el.querySelectorAll('.tthumb[data-adid="' + id + '"]').forEach(b => { if (!b.querySelector('img')) b.replaceChildren(h('img', { src: cr.thumb, alt: '', width: 24, height: 24, loading: 'lazy' })); });
  }) }).catch(() => have);
}
