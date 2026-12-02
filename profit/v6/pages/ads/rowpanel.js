/* v7 campaign tables: a campaign's or an ad set's drill-in (the charts moved out of the rows, the plan, step 3). Opens
   from the row's name with ?panel=row-<id> in the address. Read only, except the Change buttons for someone who may
   write (the full sheet, edit.js). What it shows:
     the numbers      spend, sales, ROAS and CPA (the goal read as words), orders, the daily budget
     Spend and sales by day      the row's ads summed by day (GET /api/hub/ad-days, its top 25 ads by spend; the line
                                 under the chart says how much of the row's spend they hold when it is not all)
     CTR and frequency by day    the same days (adcharts.js ctrFrequency)
     Its ads (an ad set)         Share of ad set spend (adcharts.js setShare); a tap opens the ad
     the day table               newest first */

import { h, swap, numText } from '../../kit.js';
import { openPanel, skeleton, errorState, empty } from '../../kit.js';
import { wholeColumn, columnText } from '../../kit/number.js';
import { pointName } from '../../kit/ember.js';
import { NONE } from '../../fmt.js';
import { modelLabel, modelOf, withModel } from '../../sources.js';
import { dailyChart, fitChart } from './chart.js';
import { adDaysAll } from './reads.js';
import { flattenAds, deliveryOf, fadeRead, fadeWords, setShareRows } from './model.js';
import { ctrFrequency, setShare } from './adcharts.js';
import { adsStyles } from './style.js';
import { goalTone } from './v7-model.js';
import { goalNum } from './v7-table.js';

const MAX_ADS = 25;
const panelWidth = () => (typeof innerWidth !== 'undefined' && innerWidth < 768 ? Math.max(300, innerWidth - 48) : 680);
const f = (v, k, cur) => (v == null ? NONE : numText(v, k, { cur }));
const section = (title, sub, body) => (body ? h('section', null, h('h3', { class: 'adp-s' }, title, sub ? h('small', null, sub) : null), body) : null);

/** The row's ads whose days add up to its chart: the top 25 by spend (the read takes 25 ids), and their share of spend. */
export function adsFor(row) {
  const all = row.level === 'campaign' ? flattenAds([row]) : (row.children || []).filter(a => a && a.level === 'ad');
  const top = all.slice().sort((x, y) => (y.spend || 0) - (x.spend || 0)).slice(0, MAX_ADS);
  const sum = list => list.reduce((t, a) => t + (+a.spend || 0), 0);
  const total = sum(all);
  return { ids: top.map(a => String(a.id)), count: all.length, share: total > 0 ? sum(top) / total : null };
}

/** openRowPanel({ row, campaign, brand, win, model, goal, goalCost, onOpenAd, actions }) */
export function openRowPanel(o) {
  const { row, brand, win } = o;
  const cur = brand && brand.currency;
  const model = modelLabel(o.model, 'meta');
  adsStyles();
  const level = row.level === 'adset' ? 'Ad set' : 'Campaign';
  return openPanel({
    key: 'row-' + row.id, title: row.name || level, sub: [level, row.level === 'adset' && o.campaign ? o.campaign.name : null].filter(Boolean).join(' in '),
    source: win.dates, width: 760,
    render(body) { body.append(rowBody(o, cur, model)); },
  });
}

function rowBody(o, cur, model) {
  const { row, goal, goalCost } = o;
  const del = deliveryOf(row.status);
  const roas = row.roasShown ?? row.roas, cpa = row.cpaShown ?? row.cpa;
  const stat = (label, value, sub) => h('div', null, h('dt', null, label), h('dd', { class: 'num' }, value, sub ? h('small', null, sub) : null));
  const nums = h('dl', { class: 'adp-grid' },
    stat('Spend', f(row.spend, 'money', cur)),
    stat(withModel('Sales', o.model, 'meta'), f(row.revenue, 'money', cur)),
    row.lead ? stat('Leads', f(row.leads, 'count')) : stat(withModel('ROAS', o.model, 'meta'), roas == null ? NONE : goalNum(numText(roas, 'ratio'), goalTone(roas, goal)), goal != null ? 'goal ' + numText(goal, 'ratio') : null),
    row.lead ? stat('Cost per lead', f(row.cpl, 'money_precise', cur)) : stat(withModel('CPA', o.model, 'meta'), cpa == null ? NONE : goalNum(f(cpa, 'money_precise', cur), goalTone(cpa, goalCost, true)), goalCost != null ? 'goal ' + f(goalCost, 'money', cur) : null),
    stat('Orders', f(row.purchases, 'count')),
    stat('Daily budget', row.budget > 0 ? f(row.budget, 'money', cur) : NONE, row.budget > 0 ? null : row.level === 'adset' ? 'its campaign holds it' : 'its ad sets hold them'));
  const tags = h('p', { class: 'adp-note' }, [del ? del : null, countText(o)].filter(Boolean).join('. ') + '.');

  const days = h('div', null, skeleton('chart'));
  const a = adsFor(row);
  if (!a.ids.length) swap(days, empty({ title: 'No ads under this ' + (row.level === 'adset' ? 'ad set' : 'campaign') + ' in ' + o.win.dates }));
  else adDaysAll(o.brand, a.ids.join(','), modelOf(o.model).send || 'lastPlatformClick').then(r => {
    if (!r || r.state !== 'ok') return swap(days, errorState({ text: (r && r.stateNote) || 'Its days did not load' }));
    const inWin = r.days.filter(d => d.date >= o.win.from && d.date <= o.win.to);
    if (!inWin.length) return swap(days, empty({ title: 'No days with spend in ' + o.win.dates }));
    const part = a.count > a.ids.length && a.share != null ? 'Its top ' + a.ids.length + ' of ' + a.count + ' ads by spend, ' + Math.round(a.share * 100) + '% of its spend.' : null;
    const rows = inWin.map(d => ({ date: d.date, spend: d.spend, sales: row.lead ? null : d.revenue, roas: d.spend && d.revenue != null && !row.lead ? d.revenue / d.spend : null }));
    const chart = section(row.lead ? 'Spend by day' : 'Spend and sales by day', o.win.dates + (row.lead ? ', Meta' : ', ' + model),
      h('div', null, fitChart(width => dailyChart({ days: rows, goal: row.lead ? null : goal, width, partial: !!o.win.partial, spendOnly: !!row.lead, salesLabel: 'Sales, ' + model, goalLabel: goal != null && !row.lead ? 'Goal ' + numText(goal, 'ratio') : null }), panelWidth()),
        part ? h('p', { class: 'adp-note' }, part) : null));
    const fade = fadeRead(r.days);
    const cf = inWin.map(x => ({ ...x, ctr: x.ctr != null ? x.ctr : x.impressions ? (x.clicks || 0) / x.impressions : null }));
    const ctr = cf.some(x => x.ctr != null) && cf.some(x => x.frequency != null)
      ? section('CTR and frequency by day', o.win.dates, ctrFrequency({ days: cf, fade, words: fadeWords(fade), width: panelWidth() })) : null;
    const wS = wholeColumn(inWin.map(d => d.spend), 'money'), wR = wholeColumn(inWin.map(d => d.revenue), 'money');
    const money = (v, whole) => (v == null ? NONE : columnText(v, 'money', { cur, whole }));
    const table = h('div', { class: 'st-wrap' }, h('table', { class: 'st' },
      h('thead', null, h('tr', null, h('th', null, 'Day'), h('th', { class: 'r' }, 'Spend'), h('th', { class: 'r' }, 'Sales, ' + model), h('th', { class: 'r' }, 'Orders'))),
      h('tbody', null, inWin.slice().reverse().map(d => h('tr', null, h('td', null, pointName(d.date) + (d.pending ? ' (sales not synced yet)' : '')), h('td', { class: 'r' }, money(d.spend, wS)), h('td', { class: 'r' }, money(d.revenue, wR)), h('td', { class: 'r' }, f(d.purchases, 'count')))))));
    swap(days, ...[chart, ctr, section('By day', null, table)].filter(Boolean));
  }, e => swap(days, errorState({ text: String((e && e.message) || e) })));

  /* an ad set: its ads by share of spend (the ad set first rule: read the set before any one ad) */
  const kids = row.level === 'adset' ? (row.children || []) : [];
  const shareRows = kids.length ? setShareRows(kids, row.spend) : null;
  const share = shareRows && shareRows.length ? section('Its ads, share of spend', o.win.dates,
    setShare({ rows: shareRows, adId: null, set: { name: row.name, spend: row.spend, roas }, goal, cur, onOpen: s => o.onOpenAd && o.onOpenAd(s) })) : null;

  return h('div', { class: 'adp' }, section('Numbers', o.win.dates + ', ' + model, h('div', null, nums, tags)), days, share,
    (o.actions && o.actions()) || null);
}
const countText = o => (o.row.level === 'campaign' && (o.row.children || []).length ? (o.row.children.length + (o.row.children.length === 1 ? ' ad set' : ' ad sets')) : o.row.level === 'adset' && (o.row.children || []).length ? o.row.children.length + (o.row.children.length === 1 ? ' ad' : ' ads') : null);
