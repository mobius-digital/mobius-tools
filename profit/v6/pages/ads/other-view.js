/* Ads > TikTok and Ads > Amazon (Page book: ads-tiktok-amazon.md; chart decisions 2026-11-29).
   TikTok: the same five tiles as Meta (Ad spend, Sales, ROAS, Orders, CPA), the goal under ROAS and CPA, or "No TikTok
   goal set" linking to Brand settings; then its campaign report. The two slider gauges are gone.
   Amazon: the "Amazon ledger" is cut (no fees or refunds in any read; its end number looked like profit). Its place is
   an Amazon tile row: Amazon ad spend is real today (read through Triple Whale); Amazon sales, ROAS and TACOS have no
   read yet, so they are not drawn (one quiet line says so). The tag says whether Amazon is in Store MER, following Home's
   Include Amazon switch (Cole 12-06). */

import { h } from '../../kit.js';
import { block, notConnected, shareButton, dataTable, gateChart } from '../../kit.js';
import { platformSpend, creditedSales, roas, cpa, adsTable, adSpend, merChannelsFor } from '../../metrics.js';
import { modelLabel, withModel } from '../../sources.js';
import { tiktokCampaigns } from './reads.js';
import { tileRow, goalUnder, srcChip, healthLine, syncedItem, fmtv, platformEmpty, pageCompare } from './shared.js';
import { zeroResult } from './model.js';

export async function loadTiktok(ctx) {
  const b = ctx.brand, win = ctx.win, opts = { compare: ctx.compare, model: ctx.attribution };
  const spend = await platformSpend(b, 'tiktok', win, opts);
  if (spend.state === 'not_connected') return { notConnected: true, spend };
  const [sales, ro, cp, tree, camps] = await Promise.all([creditedSales(b, 'tiktok', win, opts), roas(b, 'tiktok', win, opts), cpa(b, 'tiktok', win, opts),
    adsTable(b, 'tiktok', win, opts).catch(() => null), tiktokCampaigns(b, win)]);
  return { spend, sales, ro, cp, tree, camps };
}

const TIKTOK_HOLDS = ['TikTok ads with video, spend, CTR and pixel credit per video', 'Watch time: 2 and 6 second views, 25 to 100% watched', 'Reach and frequency', 'Spark Ads creator and engagement', 'Ad groups with bid and learning status'];
/** A TikTok goal is one set for TikTok in Brand settings (goals.js rung 'platform'); the brand's own goal is not it. */
export const tiktokGoal = m => (m && m.goal && m.goal.rung === 'platform' && m.goal.value != null ? +m.goal.value : null);

export function renderTiktok(el, ctx, d) {
  const brand = ctx.brand, win = ctx.win, cur = brand.currency;
  if (d.notConnected) { el.append(h('div', { class: 'ads' }, platformEmpty({ name: 'TikTok', brandName: brand.name, holds: ['Ad spend, sales, ROAS, orders and CPA', ...TIKTOK_HOLDS] }))); return; }
  const { spend, sales, ro, cp, camps } = d;
  const mName = modelLabel(ctx.attribution, 'tiktok');
  ctx.setHead({ asOf: spend.asOf, sources: [{ id: 'tiktok', name: 'TikTok', asOf: spend.asOf ? Date.parse(spend.asOf) : null, state: spend.state }],
    actions: [shareButton({ page: true, title: 'Ads, TikTok', range: win.dates, source: 'Spend: TikTok · Results: ' + mName, brand: brand.name, target: () => el })] });
  const goal = tiktokGoal(ro), goalCost = tiktokGoal(cp);
  const pc = pageCompare(ctx, 'TikTok');
  const t = (d.tree && d.tree.total) || {};
  const settings = '#/brand/' + encodeURIComponent(brand.slug) + '/settings/index';
  const noGoal = goal == null && goalCost == null ? h('a', { class: 'ads-more ads-nogoal', href: settings }, 'No TikTok goal set') : null;
  const resultSrcId = sales.source && sales.source.id;
  const series = s => ((s && s.series) || []).map(p => p.value);
  const labels = ((spend && spend.series) || []).map(p => p.date);
  const tiles = tileRow({ name: 'TikTok', logo: 'tiktok', sub: win.dates + ', ' + mName, cur, cmpWord: pc.today ? null : pc.word, labels, trendKind: 'day', extra: noGoal,
    tiles: [
      { key: 'tiktok_spend', label: 'Ad spend', logo: 'tiktok', value: spend.value, format: 'money', compare: pc.keep(spend.compare), trend: series(spend), state: spend.state === 'error' ? 'error' : 'ok' },
      { key: 'tiktok_sales', label: 'Sales', logo: resultSrcId, value: sales.value, format: 'money', compare: pc.keep(sales.compare), trend: series(sales).length === labels.length ? series(sales) : null, state: sales.state === 'error' ? 'error' : 'ok' },
      { key: 'tiktok_roas', label: 'ROAS', value: ro.value, format: 'ratio', compare: pc.keep(ro.compare), goal, goalText: goalUnder(goal, 'ratio', cur) || 'No TikTok goal set', state: ro.state === 'error' ? 'error' : 'ok' },
      { key: 'tiktok_orders', label: 'Orders', logo: resultSrcId, value: t.purchases ?? null, format: 'count' },
      { key: 'tiktok_cpa', label: 'CPA', value: cp ? cp.value : null, format: 'money_precise', compare: cp ? pc.keep(cp.compare) : null, goal: goalCost, goalText: goalUnder(goalCost, 'money', cur) || 'No TikTok goal set', state: cp && cp.state === 'error' ? 'error' : 'ok' },
    ] });
  const num = v => (v == null || v === '' || !isFinite(+v) ? null : +v);
  const rows = (camps.rows || []).map((c, i) => {
    const spendV = num(c.spend), purch = num(c.complete_payment ?? c.purchases), ro2 = num(c.complete_payment_roas ?? c.roas);
    return { id: 'tt' + i, name: c.name || c.campaign_name || 'Campaign', spend: spendV, impressions: num(c.impressions), clicks: num(c.clicks),
      ctr: c.ctr != null ? num(c.ctr) / (c.ctr > 1 ? 100 : 1) : null, cpm: num(c.cpm), purchases: purch, roas: ro2, cpa: spendV != null && purch ? spendV / purch : null };
  });
  const n = (id, label, format) => ({ id, label, format, align: 'right', value: x => x[id] });
  const table = camps.state !== 'ok' ? notConnected(camps.stateNote || 'TikTok campaigns: not read') : !rows.length ? h('p', { class: 'muted' }, 'No TikTok campaigns spent from ' + win.dates + '.') :
    dataTable({ id: 'ads.tiktok.campaigns', label: 'TikTok campaigns', currency: cur, rows, sort: { by: 'spend', dir: 'desc' }, wrapNames: true,
      zeroFlag: { test: x => zeroResult(x, 'purchases'), label: 'No sales' },
      columns: [{ id: 'name', label: 'Campaign', pinned: true, format: 'text', width: 260, value: x => x.name },
        n('spend', 'Spend', 'money'), n('purchases', 'Orders, TikTok', 'count'), n('roas', withModel('ROAS', 'platform', 'tiktok'), 'ratio'), n('cpa', withModel('CPA', 'platform', 'tiktok'), 'money_precise'),
        n('impressions', 'Impressions', 'count'), n('clicks', 'Clicks', 'count'), n('ctr', 'CTR', 'pct'), n('cpm', 'CPM', 'money_precise')] }).el;
  el.append(h('div', { class: 'ads' },
    healthLine([syncedItem('TikTok', spend.asOf), { label: 'Ad level report', value: 'not connected yet', tone: 'unread' }]),
    gateChart('ads-tiktok', () => tiles),
    block({ title: 'Campaigns', range: win.dates + ', sorted by spend, TikTok', brand: brand.name, actions: [srcChip('TikTok')] }, table),
    block({ title: 'Still to connect', share: false, actions: [srcChip('TikTok ad level report')] }, h('div', { class: 'nc-list' }, TIKTOK_HOLDS.map(x => notConnected(x + ': not connected yet'))))));
}

export async function loadAmazon(ctx) {
  const all = await adSpend(ctx.brand, ctx.win, { compare: ctx.compare, breakdown: true, series: false, goal: false, allSpend: true });
  const row = all.breakdown && all.breakdown.rows.find(r => r.id === 'amazon' || /amazon/i.test(r.label || ''));
  /* whether Amazon counts in Store MER: the brand's own setting (Brand settings, Cole 12-07), read with the page */
  const amazonInMer = (await merChannelsFor(ctx.brand).catch(() => [])).includes('amazon');
  return { all, row, amazonInMer };
}

const AMAZON_HOLDS = ['Amazon by ad type (Sponsored Products, Brands, Display)', 'Amazon campaigns with ACoS on every row', 'Amazon search terms', 'Products: ad sales against organic sales and TACOS per ASIN', 'Listing health: suppressed listings, buy box, stranded stock'];

export function renderAmazon(el, ctx, d) {
  const brand = ctx.brand, win = ctx.win, cur = brand.currency;
  const r = d.row;
  if (!r) { el.append(h('div', { class: 'ads' }, platformEmpty({ name: 'Amazon Ads', brandName: brand.name, why: 'No Amazon ad spend came through for ' + win.dates + '. The Amazon Ads API is not connected yet.', holds: ['Amazon sales, Amazon ad spend, ROAS and TACOS', ...AMAZON_HOLDS] }))); return; }
  ctx.setHead({ asOf: d.all.asOf, sources: [{ id: 'amazon', name: 'Amazon ads (through Triple Whale)', asOf: d.all.asOf ? Date.parse(d.all.asOf) : null, state: d.all.state }],
    actions: [shareButton({ page: true, title: 'Ads, Amazon', range: win.dates, source: 'Amazon ad spend, read through Triple Whale', brand: brand.name, target: () => el })] });
  /* the Amazon tile row (replaces the cut ledger): only what a read carries. Amazon sales, ROAS and TACOS need
     Triple Whale's Amazon sales in a read the app makes (open item); until then they are not drawn. */
  /* the brand's "Sales channels that count in MER" (Brand settings) decides whether Amazon counts in Store MER */
  const tag = h('span', { class: 'ads-tag' }, d.amazonInMer ? 'In Store MER' : 'Not in Store MER (not counted in Brand settings)');
  const tiles = tileRow({ name: 'Amazon', logo: 'amazon', sub: win.dates, cur, extra: tag,
    tiles: [{ key: 'amazon_spend', label: 'Amazon ad spend', logo: 'amazon', value: r.value, format: 'money', foot: (r.source && r.source.note) || 'Read through Triple Whale' }] });
  el.append(h('div', { class: 'ads' },
    healthLine([syncedItem('Amazon spend', d.all.asOf), { label: 'Amazon Ads API', value: 'not connected yet', tone: 'unread' }]),
    tiles,
    notConnected('Amazon sales, ROAS and TACOS: no read carries Amazon sales yet, so they are not shown'),
    block({ title: 'Still to connect', share: false, actions: [srcChip('Amazon Ads API, Amazon seller reports')] }, h('div', { class: 'nc-list' }, AMAZON_HOLDS.map(x => notConnected(x + ': not connected yet'))))));
}
