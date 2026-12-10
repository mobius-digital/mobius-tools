/* Ads > TikTok on the v7 design system (DESIGN.md, 2026-12-05). The old look keeps other-view.js; tiktok.js picks.
   DESIGN.md 5i (Cole 12-06): opens on the work. One tile row (Ad spend, Sales, ROAS, CPA), the campaigns table (on or
   off in words; no switch: there is no TikTok write route), TikTok spend by day (chart and table, with the goal note),
   and what is not read yet. DATA FIX (walk page: TikTok "never touched"): the campaign table carried TikTok's own complete_payment count as
   its Orders and ROAS; it now carries Triple Whale's credit per campaign (metrics.js adsTable, the tiles' read) with
   TikTok's own count beside it as "TikTok says". The header now names Triple Whale for results, not only TikTok.
   Read only. */

import { trendChoice } from '../../window.js';
import { h, ic } from '../../kit.js';
import { card, table7, stateBox, stateChip, metricPop } from '../../kit/v7.js';
import { tiktokGoal } from './other-view.js';
import { root, platformTiles, popFor, spendCard, wantsSpendCard, dayRows, moneyOf, ratio, count, pct, div, okN, creditBy, winText } from './ads7.js';

const T = 'TikTok';
const lc = s => String(s || '').trim().toLowerCase();
/** TikTok's status words as people say them. */
const onWord = st => (/ENABLE|ACTIVE|DELIVERY_OK/i.test(String(st || '')) ? 'On' : st ? 'Off' : 'Status unknown');
const n0 = v => (v == null || v === '' || !isFinite(+v) ? null : +v);

/** TikTok's campaign rows with Triple Whale's credit joined on (id, then name). Pure. */
export function tiktokRows(list = [], tree) {
  const tw = (tree && tree.campaigns) || [];
  const byId = new Map(tw.map(c => [String(c.id), c])), byName = new Map(tw.map(c => [lc(c.name), c]));
  const read = tw.length > 0;
  return list.map((c, i) => {
    const id = String(c.campaign_id ?? c.id ?? 'tt' + i), name = c.name || c.campaign_name || 'Campaign';
    const spend = n0(c.spend), tOrders = n0(c.complete_payment ?? c.purchases), tRoas = n0(c.complete_payment_roas ?? c.roas);
    const t = byId.get(id) || byName.get(lc(name)) || null;
    const sales = t ? t.revenue : read ? 0 : null, orders = t ? t.purchases : read ? 0 : null;
    return { id, name, status: c.status || c.operation_status || null, spend, impressions: n0(c.impressions), clicks: n0(c.clicks),
      ctr: div(n0(c.clicks), n0(c.impressions)) ?? (n0(c.ctr) != null ? n0(c.ctr) / 100 : null), /* TikTok sends CTR as a percent (0.6 = 0.6%) */ cpm: n0(c.cpm),
      sales, orders, roas: div(sales, spend), cpa: div(spend, orders), tOrders, tSales: okN(tRoas) && okN(spend) ? tRoas * spend : null };
  });
}

export function renderTiktok7(el, ctx, d) {
  const brand = ctx.brand, win = ctx.win, cur = brand.currency || 'USD', model = ctx.attribution;
  const money = moneyOf(cur), page = root('l7-t7');
  el.append(page);
  if (d.notConnected) {
    const nc = card({ title: 'TikTok Ads is not connected', sub: 'TikTok spend and sales show here once the account is connected.', answer: 'Then spend, sales credited by Triple Whale, ROAS and campaigns show here.' });
    nc.append(stateBox({ kind: 'empty', title: 'Connect TikTok Ads for ' + brand.name, text: 'Connect it in Brand settings.', action: 'Open Brand settings', onAction: () => { location.hash = '#/brand/' + encodeURIComponent(brand.slug || brand.id) + '/settings/index'; } }));
    page.append(nc);
    return;
  }
  const { spend, sales, ro, cp, tree, camps } = d;
  const goal = tiktokGoal(ro), goalCpa = tiktokGoal(cp);
  const orders = tree && tree.total ? tree.total.purchases : null;
  const rows = tiktokRows(camps.rows || [], tree);
  ctx.setHead({ title: 'Ads', asOf: spend.asOf,
    sources: [{ id: 'tiktok', name: 'TikTok (spend)', asOf: spend.asOf ? Date.parse(spend.asOf) : null, state: spend.state },
      { id: sales.source ? sales.source.id : 'triple_whale', name: (sales.source ? sales.source.name : 'Triple Whale') + ' (results)', asOf: sales.asOf ? Date.parse(sales.asOf) : null, state: sales.state }] });

  const tSales = rows.reduce((s, r) => s + (+r.tSales || 0), 0);
  const days = dayRows(spend.series, sales.series);
  const platformSays = { orders: rows.reduce((s, r) => s + (+r.tOrders || 0), 0), roas: div(tSales, spend.value) };
  const hv = { name: T, win, cur, spend: spend.value, sales: sales.value, orders, cpaV: cp ? cp.value : null, roasV: ro.value, goal, goalCpa, model, platformSays, days };
  /* DESIGN.md 5i: TikTok opens on its campaigns. One tile row, the campaigns card, then spend by day. */
  page.append(platformTiles({ name: T, platform: 'tiktok', spend, sales, roasV: ro.value, goal, orders, cpaV: cp ? cp.value : null, goalCpa, cur, model, days, onOpen: k => popFor(k, hv) }));
  const best = rows.filter(r => okN(r.roas) && r.spend > 0).sort((a, b) => b.roas - a.roas)[0];
  const top = rows.slice().sort((a, b) => (b.spend || 0) - (a.spend || 0))[0];
  const c = card({ title: 'ROAS by campaign', win: winText(win), sub: 'Each TikTok campaign, what it spent and the sales it was credited with.',
    how: { text: 'Spend, impressions, clicks, CTR and CPM are TikTok’s own. Sales, orders, ROAS and CPA are ' + creditBy(model) + '. Orders, TikTok says is TikTok’s own count, shown for the gap.', limits: 'Credited sales count only orders the credit could tie to a TikTok ad, so someone who watched an ad and bought later by another way is not counted here.' },
    answer: !rows.length ? (camps.state === 'ok' ? 'No TikTok campaign spent in these dates.' : 'Campaigns did not load.') : top.name + ' took the most, ' + money(top.spend) + '.' + (best ? ' ' + (best.id === top.id ? 'It also' : best.name) + ' had the best ROAS, ' + ratio(best.roas) + '.' : '') });
  if (camps.state !== 'ok') c.append(stateBox({ kind: 'error', title: 'TikTok campaigns did not load', text: String(camps.stateNote || '') }));
  else if (!rows.length) c.append(stateBox({ kind: 'empty', title: 'No TikTok campaigns spent from ' + win.dates }));
  else {
    const total = tree && tree.total ? { name: 'Total', spend: spend.value, sales: tree.total.revenue, orders: tree.total.purchases, roas: div(tree.total.revenue, spend.value), cpa: div(spend.value, tree.total.purchases), tOrders: platformSays.orders } : null;
    const roasCell = (v, r) => (!okN(v) ? '' : r.name === 'Total' || !okN(goal) ? ratio(v) : +v >= +goal ? ratio(v) : h('span', { class: 'l7-under', title: 'Under the ' + ratio(goal) + ' goal' }, ic('arrow-down'), ratio(v), h('span', { class: 'l7-sr' }, ', under the ' + ratio(goal) + ' goal')));
    c.append(table7({ sortKey: 'spend', total, rows,
      onRow: r => metricPop({ title: r.name, value: money(r.sales), win: winText(win), text: 'Sales credited by ' + creditBy(model) + '.',
        rows: [['Spend', money(r.spend)], ['Orders', count(r.orders)], ['ROAS', ratio(r.roas)], ['CPA', money(r.cpa)], ['TikTok says', count(r.tOrders) + ' orders, ' + money(r.tSales)], ['Impressions', count(r.impressions)], ['Clicks', count(r.clicks)], ['CTR', pct(r.ctr)], ['CPM', money(r.cpm)]] }),
      cols: [
        { key: 'name', label: 'Campaign', title: r => r.name, fmt: (v, r) => (r.name === 'Total' ? 'Total' : h('span', { class: 'l7-nm-t' }, h('span', { class: 'l7-nm-l' }, r.name), h('small', null, onWord(r.status)))) },
        { key: 'spend', label: 'Spend', num: true, fmt: money, keep: true },
        { key: 'sales', label: 'Sales', num: true, fmt: money, shade: 'high' },
        { key: 'orders', label: 'Orders', num: true, fmt: count },
        { key: 'roas', label: 'ROAS', num: true, fmt: roasCell, keep: true, shade: 'high' },
        { key: 'cpa', label: 'CPA', num: true, fmt: money, shade: 'low' },
        { key: 'tOrders', label: 'Orders, TikTok says', num: true, fmt: count },
        { key: 'ctr', label: 'CTR', num: true, fmt: pct },
        { key: 'cpm', label: 'CPM', num: true, fmt: money }] }),
    h('p', { class: 'l7-note' }, 'Spend, CTR and CPM are TikTok’s own. Sales, Orders, ROAS and CPA: ' + creditBy(model) + '. Orders, TikTok says: TikTok’s own count of completed payments. Turn campaigns on or off and change budgets in TikTok Ads Manager. That can’t be done here yet.'));
  }
  page.append(c);
  if (goal == null && goalCpa == null) {
    const slug = encodeURIComponent(brand.slug || brand.id);
    c.append(h('p', { class: 'l7-note' }, 'No TikTok goal set, so ROAS and CPA aren’t judged against one. ', h('a', { class: 'l7-quiet-a', href: '#/brand/' + slug + '/settings/index' }, 'Set a TikTok goal')));
  }
  /* spend by day: a card only past 14 bars; a short range draws its days inside the Ad spend tile */
  /* or whenever the person keeps a longer over time window (it reaches past the dates at the top) */
  if (wantsSpendCard(win, days) || trendChoice().span !== 'match') page.append(spendCard({ name: T, rows: days, win, cur, model, brand, platform: 'tiktok' }));
}
