/* Ads > TikTok and Ads > Amazon (Page book: ads-tiktok-amazon.md). Most of both is "Not connected yet" today:
   TikTok shows spend, credited sales and its campaign report when the brand has TikTok; Amazon shows its ad spend
   as the all-channels read carries it (through Triple Whale). Every missing block is a quiet state, never a number. */

import { h } from '../../kit.js';
import { block, notConnected, shareButton, dataTable } from '../../kit.js';
import { platformSpend, creditedSales, roas, adSpend } from '../../metrics.js';
import { modelLabel } from '../../sources.js';
import { fmtValue } from '../../fmt.js';
import { tiktokCampaigns } from './reads.js';
import { kpiStrip, healthLine, syncedItem, fmtv, platformEmpty, pageCompare } from './shared.js';
import { zeroResult } from './model.js';

export async function loadTiktok(ctx) {
  const b = ctx.brand, win = ctx.win, opts = { compare: ctx.compare, model: ctx.attribution };
  const spend = await platformSpend(b, 'tiktok', win, opts);
  if (spend.state === 'not_connected') return { notConnected: true, spend };
  const [sales, ro, camps] = await Promise.all([creditedSales(b, 'tiktok', win, opts), roas(b, 'tiktok', win, opts), tiktokCampaigns(b, win)]);
  return { spend, sales, ro, camps };
}

const TIKTOK_HOLDS = ['TikTok ads with video, spend, CTR and Triple Whale credit per video', 'Watch time: 2 and 6 second views, 25 to 100% watched', 'Reach and frequency', 'Spark Ads creator and engagement', 'Ad groups with bid and learning status'];

export function renderTiktok(el, ctx, d) {
  const brand = ctx.brand, win = ctx.win, cur = brand.currency;
  if (d.notConnected) { el.append(h('div', { class: 'ads' }, platformEmpty({ name: 'TikTok', brandName: brand.name, holds: ['Spend, credited sales, ROAS and cost per sale', ...TIKTOK_HOLDS] }))); return; }
  const { spend, sales, ro, camps } = d;
  const mName = modelLabel(ctx.attribution, 'tiktok');
  ctx.setHead({ asOf: spend.asOf, sources: [{ id: 'tiktok', name: 'TikTok', asOf: spend.asOf ? Date.parse(spend.asOf) : null, state: spend.state }],
    actions: [shareButton({ page: true, title: 'Ads, TikTok', range: win.dates, source: 'Spend: TikTok · Results: ' + mName, brand: brand.name, target: () => el })] });
  const goal = ro.goal && ro.goal.value != null ? +ro.goal.value : null;
  const pc = pageCompare(ctx, 'TikTok');
  const cells = [
    { label: 'Spend', value: spend.value, format: 'money', src: 'tiktok', delta: pc.keep(spend.compare), spark: (spend.series || []).map(p => p.value), sparkLabels: (spend.series || []).map(p => p.date), big: true, def: spend.source && spend.source.note },
    { label: 'Credited sales', value: sales.value, format: 'money', src: sales.source && sales.source.id, delta: pc.keep(sales.compare), big: true },
    { label: 'ROAS', value: ro.value, format: 'ratio', delta: pc.keep(ro.compare), goal, goalLabel: 'Goal', big: true },
  ];
  const num = v => (v == null || v === '' || !isFinite(+v) ? null : +v);
  const rows = (camps.rows || []).map((c, i) => ({ id: 'tt' + i, name: c.name || c.campaign_name || 'Campaign', spend: num(c.spend), impressions: num(c.impressions), clicks: num(c.clicks),
    ctr: c.ctr != null ? num(c.ctr) / (c.ctr > 1 ? 100 : 1) : null, cpm: num(c.cpm), purchases: num(c.complete_payment ?? c.purchases), roas: num(c.complete_payment_roas ?? c.roas) }));
  const n = (id, label, format) => ({ id, label, format, align: 'right', value: x => x[id], cell: x => (x[id] == null ? '' : fmtv(x[id], format, cur)) });
  const table = camps.state !== 'ok' ? notConnected(camps.stateNote || 'TikTok campaigns: not read') : !rows.length ? h('p', { class: 'muted' }, 'No TikTok campaigns spent from ' + win.dates + '.') :
    dataTable({ id: 'ads.tiktok.campaigns', label: 'TikTok campaigns', currency: cur, rows, sort: { by: 'spend', dir: 'desc' }, wrapNames: true,
      zeroFlag: { test: x => zeroResult(x, 'purchases'), label: 'No sales' },
      columns: [{ id: 'name', label: 'Campaign', pinned: true, format: 'text', width: 260, value: x => x.name },
        n('spend', 'Spend', 'money'), n('impressions', 'Impressions', 'count'), n('clicks', 'Clicks', 'count'), n('ctr', 'CTR', 'pct'), n('cpm', 'CPM', 'money_precise'), n('purchases', 'Purchases', 'count'), n('roas', 'TikTok ROAS', 'ratio')] }).el;
  el.append(h('div', { class: 'ads' },
    healthLine([syncedItem('TikTok', spend.asOf), { label: 'Ad level report', value: 'not connected yet', tone: 'unread' }]),
    kpiStrip(cells, cur, [win.dates, pc.note || pc.word, 'Results: ' + mName].filter(Boolean).join(' · ')),
    block({ title: 'TikTok campaigns', range: win.dates, source: "TikTok's own report", brand: brand.name }, table),
    block({ title: 'Still to connect', source: 'Needs the TikTok ad level report', share: false }, h('div', { class: 'nc-list' }, TIKTOK_HOLDS.map(t => notConnected(t + ': not connected yet'))))));
}

export async function loadAmazon(ctx) {
  const all = await adSpend(ctx.brand, ctx.win, { compare: 'none', breakdown: true, series: false, goal: false });
  const row = all.breakdown && all.breakdown.rows.find(r => r.id === 'amazon' || /amazon/i.test(r.label || ''));
  return { all, row };
}

const AMAZON_HOLDS = ['Amazon by ad type (Sponsored Products, Brands, Display)', 'Amazon campaigns with ACoS on every row', 'Amazon search terms', 'Products: ad sales against organic sales and TACOS per ASIN', 'Listing health: suppressed listings, buy box, stranded stock'];

export function renderAmazon(el, ctx, d) {
  const brand = ctx.brand, win = ctx.win, cur = brand.currency;
  const r = d.row;
  if (!r) { el.append(h('div', { class: 'ads' }, platformEmpty({ name: 'Amazon Ads', brandName: brand.name, why: 'No Amazon ad spend came through for ' + win.dates + '. The Amazon Ads API is not connected yet.', holds: ['Ad spend, ad sales, ROAS, ACoS and TACOS', ...AMAZON_HOLDS] }))); return; }
  ctx.setHead({ asOf: d.all.asOf, sources: [{ id: 'amazon', name: 'Amazon ads (through Triple Whale)', asOf: d.all.asOf ? Date.parse(d.all.asOf) : null, state: d.all.state }],
    actions: [shareButton({ page: true, title: 'Ads, Amazon', range: win.dates, source: 'Amazon ad spend, read through Triple Whale', brand: brand.name, target: () => el })] });
  el.append(h('div', { class: 'ads' },
    healthLine([syncedItem('Amazon spend', d.all.asOf), { label: 'Amazon Ads API', value: 'not connected yet', tone: 'unread' }]),
    kpiStrip([{ label: 'Amazon ad spend', value: r.value, format: 'money', src: 'amazon', big: true, def: (r.source && r.source.note) || 'Read through Triple Whale' },
      { label: 'Share of all ad spend', value: r.share ?? null, format: 'pct', def: 'Amazon ad spend over all ad spend in this window.' },
      { label: 'Ad sales, ROAS, ACoS', value: null, none: 'Not connected yet' }], cur, [win.dates, 'Spend read through Triple Whale'].join(' · ')),
    block({ title: 'Still to connect', source: 'Needs the Amazon Ads API and Amazon seller reports', share: false }, h('div', { class: 'nc-list' }, AMAZON_HOLDS.map(t => notConnected(t + ': not connected yet'))))));

}
