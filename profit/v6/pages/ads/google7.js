/* Ads > Google on the v7 design system (DESIGN.md, 2026-12-05). The old look keeps google-view.js; google.js picks.
   DESIGN.md 5i (Cole 12-06): the page opens on the work. Top to bottom: one tile row (Ad spend, Sales, ROAS, CPA),
   the Google Ads card with tabs Campaigns | Search terms | Performance Max | Ads | Changes (the tab rides in the
   address; Campaigns carries on/off and budget), Google spend by day (chart and table), Google by campaign type.
   DATA FIX (walk page: "Google tables are Google's own count"): campaign and type rows now carry Triple Whale's credit
   per campaign (metrics.js adsTable, the same read as the tiles), with Google's own count beside it as "Google says".
   Search terms, asset groups and ads have no Triple Whale credit in any read, so they show Google's count, named.
   Writes: a campaign's on or off switch and daily budget, for someone who may (v7-model.js controlsFor, v7-write.js:
   POST /api/google/write, pause, resume and budget; a shared budget is not offered). Everything else is read only.
   THE TREE (2026-12-06, Cole): Campaigns opens each campaign onto its ad groups and their ads (a Performance Max
   campaign onto its asset groups), like the Meta tree (kit treeTable7). One more read, GET /api/google/ads-tree (team
   only), lands behind the campaigns, which paint first. Below a campaign every number is Google's own count; ad groups
   and ads have a status dot, not a switch: the write route moves campaigns only. */

import { trendChoice } from '../../window.js';
import { h, ic } from '../../kit.js';
import { card, table7, treeTable7, tabs7, seg, field, stateBox, stateChip, metricPop, skeleton7, byState, rankBars, withTable } from '../../kit/v7.js';
import { isSample } from '../../data.js';
import { clientView } from '../../kit/blocks.js';
import { setWriter } from '../../write.js';
import { googleRows, typeRowOf, termRows, searchSplit, deliveryOf, matches } from './model.js';
import { googleTerms, googleAds, googleChanges, googleTree } from './reads.js';
import { pageNow, setPage } from './shared.js';
import { sampleWrite, sampleGoogle } from './write-sample.js';
import { v7Styles, onOff, budgetCell } from './v7-table.js';
import { switchState, controlsFor, googleBudgetOk, budgetText } from './v7-model.js';
import { googleSwitch, googleBudgetCheck } from './v7-write.js';
import { root, platformTiles, popFor, spendCard, wantsSpendCard, dayRows, moneyOf, ratio, count, pct, div, okN, creditBy, md, winText } from './ads7.js';

const G = 'Google';
const lc = s => String(s || '').trim().toLowerCase();

/** Google's campaign rows with Triple Whale's credit joined on. credit = the per-campaign read (GET
    /api/google/ads-credit: Triple Whale credits Google AD ids, the worker maps them to campaigns; audit 2026-12-06,
    the hub sends no Google campaign rows, so every row read "No data"). A campaign the read did not credit sold 0 by
    that model; a read that failed leaves every row empty (null), never a made-up 0. The platform model takes
    Google's own count. tree.campaigns is the older hub shape, kept as a fallback by id then name. Pure. */
export function withCredit(rows, credit, tree) {
  const out = (r, sales, orders) => ({ ...r, sales, orders, twRoas: div(sales, r.spend), twCpa: div(r.spend, orders), gSales: r.value, gOrders: r.conversions });
  if (credit && credit.state === 'platform') return rows.map(r => out(r, okN(r.value) ? +r.value : null, okN(r.conversions) ? +r.conversions : null));
  if (credit && credit.state === 'ok' && credit.byId) {
    return rows.map(r => { const c = credit.byId.get(String(r.id)); return out(r, c ? c.revenue : 0, c ? c.purchases : 0); });
  }
  const tw = (tree && tree.campaigns) || [];
  const byId = new Map(tw.map(c => [String(c.id), c])), byName = new Map(tw.map(c => [lc(c.name), c]));
  const read = tw.length > 0;
  return rows.map(r => {
    const t = byId.get(String(r.id)) || byName.get(lc(r.name)) || null;
    return out(r, t ? t.revenue : read ? 0 : null, t ? t.purchases : read ? 0 : null);
  });
}
/** The credit Triple Whale gave Google that no one campaign holds, as rows under the campaigns, each saying what it
    is: clicks Triple Whale saw with no ad named (Performance Max and some Search clicks; never guessed onto a
    campaign), and ads Google no longer lists. No spend, no switch, no budget. Empty when there is none. Pure. */
export function restRows(credit) {
  if (!credit || credit.state !== 'ok') return [];
  const has = x => x && ((okN(x.revenue) && +x.revenue > 0) || (okN(x.purchases) && +x.purchases > 0));
  const row = (id, name, kind, x) => ({ id, level: 'rest', name, kind, spend: null, sales: +x.revenue || 0, orders: +x.purchases || 0, twRoas: null, twCpa: null, gSales: null, clicks: null });
  return [has(credit.noAd) ? row('rest-noad', 'Clicks with no ad named', 'Triple Whale saw the Google click but no ad id (Performance Max or Search)', credit.noAd) : null,
    has(credit.rest) ? row('rest-gone', 'Ads Google no longer lists', 'Triple Whale credited these ads; Google did not say which campaign', credit.rest) : null].filter(Boolean);
}
/** Finding 26 (audit 2026-12-06): a big gap between Triple Whale and Google's own count is flagged, never hidden.
    Checked live first: Lucky's Google recorded 0 conversions Dec 3 to 5 while it spent, so Triple Whale read 165 orders
    against Google's 65. That is Google's conversion tracking going quiet, not a bad read. days: Google's own days
    ({ date, spend, conversions }). -> { title, text } or null. Pure. */
export function googleGap({ twOrders, gOrders, days = [], money = v => String(v) } = {}) {
  const md = d => { const [, m, dd] = String(d).split('-'); return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+m - 1] + ' ' + +dd; };
  const quiet = (days || []).filter(d => d && 'conversions' in d && okN(d.conversions) && +d.conversions === 0 && okN(d.spend) && +d.spend > 0);
  const quietSpend = quiet.reduce((t, d) => t + +d.spend, 0);
  if (quiet.length >= 2 && quietSpend >= 50) {
    const names = quiet.map(d => md(d.date));
    const list = names.length > 4 ? names.slice(0, 3).join(', ') + ' and ' + (names.length - 3) + ' more days' : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
    return { title: 'Google recorded no sales on ' + quiet.length + ' days it spent', text: 'Google counted 0 conversions on ' + list + ' while it spent ' + money(quietSpend) + '. Check its conversion tracking in Google Ads. Triple Whale’s numbers here do not depend on it.' };
  }
  if (okN(twOrders) && okN(gOrders) && +twOrders >= 10 && +gOrders < +twOrders / 2) {
    return { title: 'Google counts far fewer orders than Triple Whale', text: 'Triple Whale credits Google with ' + Math.round(twOrders) + ' orders; Google’s own count is ' + Math.round(gOrders) + '. A gap this big usually means Google’s conversion tracking is missing sales. Check it in Google Ads.' };
  }
  return null;
}
/** The rows summed by campaign type (Search, Brand search, Performance Max, Shopping...), sorted by spend. Pure. */
export function typeRows(rows) {
  const m = new Map();
  rows.forEach(r => {
    const k = typeRowOf(r);
    const t = m.get(k) || { name: k, campaigns: 0, spend: 0, sales: null, orders: null, gSales: 0 };
    t.campaigns++; t.spend += okN(r.spend) ? +r.spend : 0; t.gSales += okN(r.gSales) ? +r.gSales : 0;
    if (okN(r.sales)) t.sales = (t.sales || 0) + +r.sales;
    if (okN(r.orders)) t.orders = (t.orders || 0) + +r.orders;
    m.set(k, t);
  });
  const all = [...m.values()].reduce((s, x) => s + x.spend, 0);
  return [...m.values()].map(t => ({ ...t, share: all ? t.spend / all : null, roas: div(t.sales, t.spend), cpa: div(t.spend, t.orders) })).sort((a, b) => b.spend - a.spend);
}

export function renderGoogle7(el, ctx, d) {
  const brand = ctx.brand, win = ctx.win, cur = brand.currency || 'USD', model = ctx.attribution;
  const money = moneyOf(cur), page = root('l7-g7');
  el.append(page);
  if (d.notConnected) {
    const nc = card({ title: 'Google Ads is not connected', sub: 'Google spend and sales show here once the account is connected.', answer: 'Then spend, sales credited by Triple Whale, campaigns, search terms and ads show here.' });
    nc.append(stateBox({ kind: 'empty', title: 'Connect Google Ads for ' + brand.name, text: 'Connect it in Brand settings.', action: 'Open Brand settings', onAction: () => { location.hash = '#/brand/' + encodeURIComponent(brand.slug || brand.id) + '/settings/index'; } }));
    page.append(nc);
    return;
  }
  v7Styles();
  const { spend, sales, ro, cp, tree, camps, credit } = d;
  const goal = ro.goal && okN(ro.goal.value) ? +ro.goal.value : null;
  const goalCpa = cp.goal && okN(cp.goal.value) ? +cp.goal.value : null;
  const orders = tree && tree.total ? tree.total.purchases : null;
  const rows = withCredit(googleRows(camps.rows), credit, tree);
  const ctl = controlsFor(ctx.session, brand);
  if (isSample()) { setWriter(sampleWrite); sampleGoogle(rows); }

  ctx.setHead({ title: 'Ads', asOf: spend.asOf,
    sources: [{ id: 'google', name: 'Google Ads (spend)', asOf: spend.asOf ? Date.parse(spend.asOf) : null, state: spend.state },
      { id: sales.source ? sales.source.id : 'triple_whale', name: (sales.source ? sales.source.name : 'Triple Whale') + ' (results)', asOf: sales.asOf ? Date.parse(sales.asOf) : null, state: sales.state }] });

  const platformSays = { orders: (tree && tree.total && tree.total.platformPurchases) ?? rows.reduce((s, r) => s + (+r.gOrders || 0), 0), roas: div(rows.reduce((s, r) => s + (+r.gSales || 0), 0), spend.value) };
  const days = dayRows(spend.series, sales.series);
  const hv = { name: G, win, cur, spend: spend.value, sales: sales.value, orders, cpaV: cp.value, roasV: ro.value, goal, goalCpa, model, platformSays, days };
  /* DESIGN.md 5i: Google opens on its campaigns. One tile row, then the campaigns card (on/off and budget in the
     rows), then spend by day and the campaign type table under it. */
  page.append(byState(() => platformTiles({ name: G, platform: 'google', spend, sales, roasV: ro.value, goal, orders, cpaV: cp.value, goalCpa, cur, model, days, onOpen: k => popFor(k, hv) }),
  { error: stateBox({ kind: 'error', title: 'Google did not load', text: 'Google Ads did not respond. Try again in a minute.', action: 'Retry', onAction: () => location.reload() }) }));
  if (spend.state === 'error') page.append(stateBox({ kind: 'error', title: 'Google spend did not load', text: String(spend.stateNote || '').slice(0, 160), action: 'Retry', onAction: () => location.reload() }));

  /* finding 26: a big gap between Triple Whale and Google's own count is said, not hidden */
  const gap = googleGap({ twOrders: orders, gOrders: platformSays.orders, days: camps.days || [], money });
  if (gap) page.append(card({ title: gap.title, answer: gap.text, cls: 'l7-warn' }));

  /* the tabbed card */
  const TABS = [{ id: 'campaigns', label: 'Campaigns', count: rows.length }, { id: 'terms', label: 'Search terms' }, { id: 'pmax', label: 'PMax', title: 'Performance Max' }, { id: 'ads', label: 'Ads' }, { id: 'changes', label: 'Changes' }];
  let tab = TABS.some(x => x.id === pageNow().tab) ? pageNow().tab : 'campaigns';
  const body = h('div', { role: 'tabpanel' });
  const draw = () => {
    body.replaceChildren(skeleton7('rows'));
    const v = { campaigns: () => campaignsTab({ rows, ctl, brand, cur, goal, win, model, spend, tree, credit, onChange: draw }), terms: () => termsTab({ brand, win, cur, rows }), pmax: () => pmaxTab({ brand, win, cur }), ads: () => adsTab({ brand, win, cur }), changes: () => changesTab({ brand, win }) }[tab];
    Promise.resolve(v()).then(n => body.replaceChildren(n), e => body.replaceChildren(stateBox({ kind: 'error', title: 'This tab did not load', text: String((e && e.message) || e), action: 'Retry', onAction: draw })));
  };
  const tabsCard = card({ title: 'Google Ads', win: winText(win), sub: 'Campaigns, search terms, Performance Max, ads and account changes, one tab each.' });
  tabsCard.append(h('div', { class: 'l7-bar7' }, tabs7({ items: TABS, value: tab, label: 'Google views', onChange: id => { tab = id; setPage({ tab: id === 'campaigns' ? null : id }); draw(); } })), body);
  page.append(tabsCard);
  draw();

  /* spend by day: a card only past 14 bars; a short range draws its days inside the Ad spend tile */
  /* or whenever the person keeps a longer over time window (it reaches past the dates at the top) */
  if (wantsSpendCard(win, days) || trendChoice().span !== 'match') page.append(spendCard({ name: G, rows: days, win, cur, model, brand, platform: 'google' }));

  /* Google by campaign type: only when a type holds more than one campaign (else it repeats the campaigns row for row) */
  const types = typeRows(rows);
  if (camps.state === 'ok' && !types.some(t => t.campaigns > 1)) return;
  const tc = card({ title: 'ROAS by campaign type', win: winText(win), sub: 'Search, Shopping, Performance Max and the rest, each with what it spent and the sales it was credited with.',
    how: { text: 'Campaigns are grouped by their Google type. Spend is Google’s own. Sales, orders, ROAS and CPA are ' + creditBy(model) + '. Sales, Google says is Google’s own count, shown for the gap.', limits: 'Performance Max can show ads on search, shopping and video at once, so its type covers all of them.' },
    answer: types.length ? typeAnswer(types, money) : camps.state === 'ok' ? 'No campaign spent in these dates.' : 'Campaigns did not load.' });
  if (types.length) {
    /* finding 45 (audit 2026-12-06): the chart first, ROAS per type as ranked bars, the table one switch away */
    const cols = [
      { key: 'name', label: 'Campaign type', fmt: (v, r) => h('span', { class: 'l7-nm-t' }, h('span', { class: 'l7-nm-l' }, v), h('small', null, r.campaigns + (r.campaigns === 1 ? ' campaign' : ' campaigns'))), title: r => r.name },
      { key: 'spend', label: 'Spend', num: true, fmt: money, keep: true },
      { key: 'share', label: 'Share', num: true, fmt: v => (okN(v) ? Math.round(v * 100) + '%' : '') },
      { key: 'sales', label: 'Sales', num: true, fmt: money, shade: 'high' },
      { key: 'orders', label: 'Orders', num: true, fmt: count },
      { key: 'roas', label: 'ROAS', num: true, fmt: (v, r) => roasCell(v, goal, r.name === 'Total'), keep: true, shade: 'high' },
      { key: 'cpa', label: 'CPA', num: true, fmt: money, shade: 'low' },
      { key: 'gSales', label: 'Sales, Google says', num: true, fmt: money }];
    tc.append(withTable(typeChart(types, { money, goal }), { sortKey: 'spend', caption: 'Google by campaign type. Spend is Google’s own. Sales, Orders, ROAS and CPA are ' + creditBy(model) + '.', cols, rows: types }));
  } else tc.append(stateBox({ kind: camps.state === 'ok' ? 'empty' : 'error', title: camps.state === 'ok' ? 'No campaigns spent from ' + win.dates : 'Campaigns did not load', text: camps.state === 'ok' ? null : String(camps.stateNote || '') }));
  page.append(tc);
}

/** ROAS by campaign type as ranked bars, best ROAS first; a type with no credited sales sits last with its spend. */
export function typeChart(types, { money, goal } = {}) {
  const rows = [...types].sort((a, b) => (okN(b.roas) ? +b.roas : -1) - (okN(a.roas) ? +a.roas : -1)).map(t => ({
    label: t.name, sub: money(t.spend) + ' spent' + (okN(t.share) ? ', ' + Math.round(t.share * 100) + '% of Google' : ''),
    value: okN(t.roas) ? +t.roas : null, valueText: okN(t.roas) ? ratio(t.roas) : 'No sales credited',
    chip: okN(t.roas) && okN(goal) && +t.roas < +goal ? h('small', { class: 'l7-under' }, 'under goal') : null,
    tip: { t: t.name, v: okN(t.roas) ? ratio(t.roas) + ' ROAS' : 'No sales credited', s: money(t.spend) + ' spent, ' + money(t.sales) + ' in sales' } }));
  return rankBars({ rows, label: 'ROAS by campaign type' });
}
function typeAnswer(types, money) {
  const paid = types.filter(t => okN(t.roas));
  if (!paid.length) return types[0].name + ' took the most: ' + money(types[0].spend) + '.';
  const best = paid.reduce((a, b) => (b.roas > a.roas ? b : a));
  return types[0].name + ' took the most, ' + money(types[0].spend) + '. ' + (best.name === types[0].name ? 'It also had the best ROAS, ' : best.name + ' had the best ROAS, ') + ratio(best.roas) + '.';
}

/** A ROAS number with its goal word: "under goal" says it in words and an arrow, never color alone. */
function roasCell(v, goal, total) {
  if (!okN(v)) return '';
  if (total || !okN(goal)) return ratio(v);
  if (+v >= +goal) return ratio(v);
  /* under goal: a red arrow in the cell with the words for screen readers and on hover, so the number keeps its column */
  return h('span', { class: 'l7-under', title: 'Under the ' + ratio(goal) + ' goal' }, ic('arrow-down'), ratio(v), h('span', { class: 'l7-sr' }, ', under the ' + ratio(goal) + ' goal'));
}

/* ---------- Campaigns (a tree: campaign > ad group > ad; a Performance Max campaign > asset group) ---------- */
const AD_TYPE = { 'responsive search ad': 'Responsive search ad', 'responsive display ad': 'Responsive display ad', 'demand gen multi asset ad': 'Demand Gen ad',
  'demand gen video responsive ad': 'Demand Gen video ad', 'video responsive ad': 'Video ad', 'shopping product ad': 'Shopping ad', 'expanded text ad': 'Text ad' };
const adLabel = a => (a.headlines && a.headlines.length ? a.headlines.join(' · ') : a.name || AD_TYPE[String(a.type || '').toLowerCase()] || 'Ad');
const childNode = (level, x, extra = {}) => ({ id: level + ':' + x.id, level, gid: String(x.id), name: x.name || '', status: x.status || null, strength: x.strength || null,
  spend: n0(x.spend), clicks: n0(x.clicks), impressions: n0(x.impressions), gSales: n0(x.value), gOrders: n0(x.conversions), sales: null, orders: null, twRoas: null, twCpa: null, ...extra });
/** The campaign rows with what sits under each hung on as children (the tree read, GET /api/google/ads-tree): ad groups
    with their ads, and a Performance Max campaign's asset groups. A child carries Google's own count only (gSales,
    gOrders): Triple Whale credits campaigns, never an ad group or an ad. An ad whose ad group is not in the read sits
    under its campaign. Pure; the campaign rows are copied, never changed. */
export function withTree(rows, t) {
  if (!t) return rows.map(r => ({ ...r }));
  const groups = new Map(), byCamp = new Map();
  const push = (cid, n) => { const k = String(cid); if (!byCamp.has(k)) byCamp.set(k, []); byCamp.get(k).push(n); };
  (t.groups || []).forEach(g => { const n = childNode('group', g, { kind: 'Ad group', children: [] }); groups.set(String(g.id), n); push(g.campaign_id, n); });
  (t.ads || []).forEach(a => { const n = childNode('ad', a, { name: adLabel(a), kind: AD_TYPE[String(a.type || '').toLowerCase()] || 'Ad' }); const g = groups.get(String(a.group_id)); if (g) g.children.push(n); else push(a.campaign_id, n); });
  (t.assetGroups || []).forEach(x => push(x.campaign_id, childNode('asset', x, { kind: 'Asset group' })));
  groups.forEach(g => { if (!g.children.length) delete g.children; });
  return rows.map(r => { const k = byCamp.get(String(r.id)); return k && k.length ? { ...r, level: 'campaign', children: k } : { ...r, level: 'campaign' }; });
}
/** The tree filtered: Live or Off and words in a name at any level. A campaign stays when it or anything under it
    matches; open lists the campaigns to open so a match under one shows. Pure. */
export function filterGoogle(rows, { status = 'all', q = '' } = {}) {
  const needle = String(q || '').trim().toLowerCase();
  const hit = n => !!needle && String(n.name || '').toLowerCase().includes(needle);
  const below = n => (n.children || []).some(k => hit(k) || below(k));
  const open = new Set();
  const out = rows.filter(r => {
    if (status !== 'all' && (deliveryOf(r.status) || 'Off') !== status) return false;
    if (!needle || hit(r)) return true;
    if (below(r)) { open.add(String(r.id)); (r.children || []).forEach(k => { if (below(k)) open.add(String(k.id)); }); return true; }
    return false;
  });
  return { rows: out, open };
}

function campaignsTab({ rows: flat, ctl, brand, cur, goal, win, model, spend, tree, credit, onChange }) {
  const money = moneyOf(cur);
  if (!flat.length) return stateBox({ kind: 'empty', title: 'No campaigns spent from ' + win.dates });
  /* the ad groups and ads under each campaign are the team's read (ah /api/google/ads-tree is not open to a client
     login): a client reads the campaigns, with no "did not load" line */
  const teamTree = !clientView();
  let status = 'all', q = '', rows = withTree(flat, null), treeState = teamTree ? 'loading' : 'off', treeNote = '';
  const opened = new Set();
  const box = h('div');
  const moved = e => { [flat, rows].forEach(list => { const r = list.find(x => String(x.id) === String(e.id)); if (!r) return; if (e.status) r.status = e.status; if (e.budget != null) r.budget = e.budget; }); drawTable(); };
  const go = { brand, onDone: moved, onUndo: moved };
  const stop = n => { n.addEventListener('click', e => e.stopPropagation()); n.addEventListener('keydown', e => e.stopPropagation()); return n; };
  const dot = on => h('span', { class: 'l7-tdot' + (on ? ' on' : ''), title: on ? 'On' : 'Off' }, h('span', { class: 'l7-sr' }, on ? 'On' : 'Off'));
  const switchOf = r => {
    if (!r || !r.level || r.level === 'rest') return '';
    const s = switchState(r.status);
    if (r.level !== 'campaign' || !ctl || !s.can) return dot(s.on);
    return stop(onOff({ on: s.on, name: r.name, level: 'Google campaign', onToggle: next => googleSwitch(go, r, next) }));
  };
  const nameCell = (v, r) => {
    if (!r.level) return h('span', null, 'Total');
    if (r.level === 'rest') return h('span', { class: 'l7-nm-t' }, h('span', { class: 'l7-nm-l' }, r.name), h('small', null, r.kind));
    const sub = r.level === 'campaign' ? [typeRowOf(r), deliveryOf(r.status) || 'Off'] : [r.kind, deliveryOf(r.status) || 'Off', r.strength ? 'Strength ' + r.strength : null];
    return h('span', { class: 'l7-nm-t' }, h('span', { class: 'l7-nm-l' }, r.name), h('small', null, sub.filter(Boolean).join(' · ')));
  };
  const budgetOf = (v, r) => {
    if (!r.level || r.level !== 'campaign' || !okN(r.budget)) return '';
    if (ctl && googleBudgetOk(r)) return stop(budgetCell({ value: r.budget, cur, whole: 'cents', name: r.name, check: amt => googleBudgetCheck(go, r, amt) }));
    return budgetText(r.budget, cur) + (r.budgetShared ? ' shared' : '');
  };
  const counts = s => filterGoogle(rows, { status: s, q }).rows.length;
  const segBox = h('span');
  const tableBox = h('div');
  const say = h('p', { class: 'l7-note g7-tree-say', 'aria-live': 'polite' });
  const drawSeg = () => segBox.replaceChildren(seg({ label: 'Delivery', value: status, items: [{ id: 'all', label: 'All ' + counts('all') }, { id: 'Live', label: 'Live ' + counts('Live') }, { id: 'Off', label: 'Off ' + counts('Off') }], onChange: v => { status = v; drawTable(); } }));
  const tot = credit && credit.state === 'ok' && credit.total ? credit.total : tree && tree.total ? tree.total : null;
  const total = tot ? { name: 'Total', spend: spend.value, sales: tot.revenue, orders: tot.purchases, twRoas: div(tot.revenue, spend.value), twCpa: div(spend.value, tot.purchases), gSales: flat.reduce((s, r) => s + (+r.gSales || 0), 0), clicks: flat.reduce((s, r) => s + (+r.clicks || 0), 0) } : null;
  const drawSay = () => {
    const nKids = rows.reduce((s, r) => s + (r.children ? r.children.length : 0), 0);
    say.textContent = treeState === 'off' ? 'Every campaign that spent from ' + win.dates + '.'
      : treeState === 'loading' ? 'Reading the ad groups and ads under each campaign.'
      : treeState === 'error' ? 'Ad groups and ads did not load: ' + treeNote + '. The campaigns are all here.'
      : nKids ? 'Open a campaign for its ad groups and ads (Performance Max: its asset groups).' + (treeNote ? ' ' + treeNote : '')
      : 'No ad group or ad spent from ' + win.dates + '.';
  };
  const drawTable = () => {
    const f = filterGoogle(rows, { status, q });
    f.open.forEach(id => opened.add(id));
    if (status === 'all' && !q) f.rows = [...f.rows, ...restRows(credit)];
    tableBox.replaceChildren(f.rows.length ? treeTable7({ sortKey: 'spend', total, open: [...opened], kids: r => (r.level === 'group' ? 'ads' : r.children && r.children.some(k => k.level === 'asset') ? 'asset groups' : 'ad groups and ads'),
      caption: 'Google campaigns. Spend, budget and clicks: Google. Sales, Orders, ROAS and CPA: ' + creditBy(model) + ', per campaign. Under a campaign, Google’s own count.',
      onToggle: (id, isOpen) => { if (isOpen) opened.add(id); else opened.delete(id); },
      onRow: r => (r.level === 'campaign' ? campaignPop(r, { cur, goal, win, model }) : r.level && r.level !== 'rest' ? childPop(r, { cur, win }) : null),
      cols: [
        { key: 'on', label: 'On or off', ctl: true, sort: false, fmt: (v, r) => switchOf(r) },
        { key: 'name', label: 'Campaign', name: true, fmt: nameCell },
        { key: 'budget', label: 'Daily budget', num: true, fmt: budgetOf, cls: 'bud' },
        { key: 'spend', label: 'Spend', num: true, fmt: money, keep: true },
        { key: 'sales', label: 'Sales', num: true, fmt: money },
        { key: 'orders', label: 'Orders', num: true, fmt: count },
        { key: 'twRoas', label: 'ROAS', num: true, fmt: (v, r) => roasCell(v, goal, !r.level), keep: true },
        { key: 'twCpa', label: 'CPA', num: true, fmt: money },
        { key: 'gSales', label: 'Sales, Google says', num: true, fmt: money },
        { key: 'clicks', label: 'Clicks', num: true, fmt: count }],
      rows: f.rows }).el : stateBox({ kind: 'filtered', title: q ? 'Nothing matches “' + q + '”' : 'No campaigns here', action: 'Clear', onAction: () => { status = 'all'; q = ''; search.input.value = ''; drawSeg(); drawTable(); } }));
    drawSeg(); drawSay();
  };
  let tm = 0;
  const search = field({ label: 'Find a campaign, ad group or ad', type: 'search', placeholder: 'Name or headline', onInput: v => { clearTimeout(tm); tm = setTimeout(() => { q = String(v || '').trim(); drawTable(); }, 160); } });
  /* first paint: the campaign with the most spend opens once its ad groups land, so the tree shows its depth */
  if (teamTree) googleTree(brand, win).then(t => {
    if (t.state !== 'ok') { treeState = 'error'; treeNote = String(t.stateNote || 'Google did not answer'); drawSay(); return; }
    rows = withTree(flat, t);
    treeState = 'ok';
    const cut = t.cut || {};
    treeNote = [t.errors.length ? 'Part of it did not load: ' + t.errors.join('; ') + '.' : '', cut.ads || cut.groups ? 'Only the top ad groups and ads by spend are listed.' : ''].filter(Boolean).join(' ');
    const top = rows.filter(r => r.children).sort((a, b) => (+b.spend || 0) - (+a.spend || 0))[0];
    if (top && !opened.size) opened.add(String(top.id));
    if (box.isConnected !== false) drawTable();
  }, e => { treeState = 'error'; treeNote = String((e && e.message) || e); drawSay(); });
  drawTable();
  /* the per-campaign credit read failed: say so in plain words; the cells stay empty, never $0 (review of PR #540) */
  const creditErr = credit && credit.state === 'error' ? h('p', { class: 'l7-note g7-credit-err', role: 'status' }, 'Sales, Orders, ROAS and CPA per campaign did not load: ' + String(credit.stateNote || 'no answer') + '. The totals above are not affected.') : null;
  /* append() writes a null as the text "null": only real nodes go in (walk Dec 6) */
  box.append(...[h('div', { class: 'l7-bar7' }, segBox, search.el), creditErr, say, tableBox].filter(Boolean));
  return box;
}

/** An ad group, ad or asset group: Google's own numbers in the shared pop-up. */
function childPop(r, { cur, win }) {
  const money = moneyOf(cur);
  metricPop({ title: r.name, value: money(r.spend), win: winText(win), text: r.kind + ', ' + (deliveryOf(r.status) || 'Off') + '. Spend and results as Google counts them; Triple Whale credits the campaign.',
    rows: [['Spend', money(r.spend)], ['Sales, Google says', money(r.gSales)], ['Conversions, Google says', count(r.gOrders)], ['ROAS, Google says', ratio(div(r.gSales, r.spend))],
      ['Clicks', count(r.clicks)], ['CTR', pct(div(r.clicks, r.impressions))], ['Cost per click', money(div(r.spend, r.clicks))], ...(r.strength ? [['Strength', r.strength]] : [])] });
}

function campaignPop(r, { cur, goal, win, model }) {
  const money = moneyOf(cur);
  metricPop({ title: r.name, value: money(r.sales), win: winText(win), text: typeRowOf(r) + ', ' + (deliveryOf(r.status) || 'Off') + '. Sales credited by ' + creditBy(model) + '.',
    rows: [['Spend', money(r.spend)], ['Orders', count(r.orders)], ['ROAS', ratio(r.twRoas) + (okN(goal) && okN(r.twRoas) && r.twRoas < goal ? ', under the ' + ratio(goal) + ' goal' : '')], ['CPA', money(r.twCpa)],
      ['Google says', money(r.gSales) + ', ' + count(r.gOrders) + ' conversions'], ['Clicks', count(r.clicks)], ['CTR', pct(r.ctr)], ['Cost per click', money(r.cpc)], ['Daily budget', okN(r.budget) ? budgetText(r.budget, cur) : 'Not set']] });
}

/* ---------- Search terms ---------- */
async function termsTab({ brand, win, cur, rows: campRows }) {
  const money = moneyOf(cur);
  const r = await googleTerms(brand, win);
  if (r.state !== 'ok') return stateBox({ kind: 'error', title: 'Search terms did not load', text: String(r.stateNote || ''), action: 'Retry', onAction: () => location.reload() });
  const rows = termRows(r.rows).sort((a, b) => (b.spend || 0) - (a.spend || 0));
  if (!rows.length) return stateBox({ kind: 'empty', title: 'No search terms from ' + win.dates });
  const named = new Set(rows.map(x => x.campaign).filter(Boolean));
  const covered = named.size ? campRows.filter(c => named.has(c.name)) : campRows.filter(c => ['Search', 'Brand search'].includes(typeRowOf(c)));
  const sp = searchSplit(rows, covered.length ? covered.reduce((s, c) => s + (+c.spend || 0), 0) : null);
  let filter = 'all';
  const tbox = h('div');
  const draw = () => {
    const shown = filter === 'sold' ? rows.filter(x => +x.conversions > 0) : filter === 'none' ? rows.filter(x => !(+x.conversions > 0)) : rows;
    tbox.replaceChildren(table7({ sortKey: 'spend', rows: shown,
      cols: [
        { key: 'name', label: 'Search term', fmt: (v, x) => h('span', { class: 'l7-nm-t' }, h('span', { class: 'l7-nm-l' }, x.name), h('small', null, [x.campaign, x.adGroup].filter(Boolean).join(' › '))), title: x => x.name },
        { key: 'spend', label: 'Spend', num: true, fmt: money, keep: true },
        { key: 'clicks', label: 'Clicks', num: true, fmt: count },
        { key: 'cpc', label: 'Cost per click', num: true, fmt: money },
        { key: 'conversions', label: 'Orders, Google says', num: true, fmt: count, keep: true },
        { key: 'value', label: 'Sales, Google says', num: true, fmt: money }] }));
  };
  const share = v => (okN(v) ? ' ' + Math.round(v * 100) + '%' : '');
  const answer = 'Terms that got a sale took ' + money(sp.sold.spend) + share(sp.sold.share) + '. Terms with no sale took ' + money(sp.none.spend) + share(sp.none.share) + (sp.hidden && sp.hidden.spend > 0 ? '. Google kept ' + money(sp.hidden.spend) + share(sp.hidden.share) + ' back from the report.' : '.');
  draw();
  return h('div', null, h('p', { class: 'l7-ans' }, answer),
    h('div', { class: 'l7-bar7' }, seg({ label: 'Which terms', value: filter, items: [{ id: 'all', label: 'All ' + rows.length }, { id: 'sold', label: 'Got a sale' }, { id: 'none', label: 'No sale' }], onChange: v => { filter = v; draw(); } })),
    tbox, h('p', { class: 'l7-note' }, 'Orders and sales per search term are Google’s own count. Triple Whale does not credit search terms.'));
}

/* ---------- Performance Max and Ads (one read) ---------- */
const n0 = v => (okN(v) ? +v : null);
async function pmaxTab({ brand, win, cur }) {
  const money = moneyOf(cur);
  const r = await googleAds(brand, win);
  if (r.state !== 'ok') return stateBox({ kind: 'error', title: 'Performance Max did not load', text: String(r.stateNote || ''), action: 'Retry', onAction: () => location.reload() });
  const g = (r.groups || []).map(x => ({ name: x.name || 'Asset group', campaign: x.campaign || '', strength: x.strength || '', spend: n0(x.spend), clicks: n0(x.clicks), conversions: n0(x.conversions), value: n0(x.value) }));
  if (!g.length) return stateBox({ kind: 'empty', title: r.groupsError ? 'Asset groups did not load' : 'No Performance Max asset groups spent from ' + win.dates, text: r.groupsError || null });
  return h('div', null, table7({ sortKey: 'spend', rows: g, cols: [
    { key: 'name', label: 'Asset group', fmt: (v, x) => h('span', { class: 'l7-nm-t' }, h('span', { class: 'l7-nm-l' }, x.name), x.campaign ? h('small', null, x.campaign) : null), title: x => x.name },
    { key: 'strength', label: 'Strength' },
    { key: 'spend', label: 'Spend', num: true, fmt: money, keep: true },
    { key: 'clicks', label: 'Clicks', num: true, fmt: count },
    { key: 'conversions', label: 'Orders, Google says', num: true, fmt: count, keep: true },
    { key: 'value', label: 'Sales, Google says', num: true, fmt: money }] }),
  h('p', { class: 'l7-note' }, 'Google’s own count per asset group. Triple Whale credits the campaign, in the Campaigns tab.'));
}
async function adsTab({ brand, win, cur }) {
  const money = moneyOf(cur);
  const r = await googleAds(brand, win);
  if (r.state !== 'ok') return stateBox({ kind: 'error', title: 'Google ads did not load', text: String(r.stateNote || ''), action: 'Retry', onAction: () => location.reload() });
  const a = (r.rows || []).map(x => {
    const heads = (x.headlines || []).map(k => k.text).filter(Boolean);
    return { name: x.name || (x.type ? x.type.charAt(0).toUpperCase() + x.type.slice(1) : 'Ad'), path: [x.campaign, x.ad_group].filter(Boolean).join(' › '), heads: heads.slice(0, 3).join(' · '),
      strength: x.strength || '', spend: n0(x.spend), clicks: n0(x.clicks), conversions: n0(x.conversions), value: n0(x.value) };
  });
  if (!a.length) return stateBox({ kind: 'empty', title: 'No Google ads spent from ' + win.dates });
  return h('div', null, table7({ sortKey: 'spend', rows: a, cols: [
    { key: 'name', label: 'Ad', fmt: (v, x) => h('span', { class: 'l7-nm-t' }, h('span', { class: 'l7-nm-l' }, x.heads || x.name), h('small', null, x.path || x.name)), title: x => x.heads || x.name },
    { key: 'strength', label: 'Strength' },
    { key: 'spend', label: 'Spend', num: true, fmt: money, keep: true },
    { key: 'clicks', label: 'Clicks', num: true, fmt: count },
    { key: 'conversions', label: 'Orders, Google says', num: true, fmt: count, keep: true },
    { key: 'value', label: 'Sales, Google says', num: true, fmt: money }] }),
  h('p', { class: 'l7-note' }, 'Google’s own count per ad. Results per headline aren’t in yet.'));
}

/* ---------- Changes ---------- */
async function changesTab({ brand, win }) {
  const r = await googleChanges(brand, win);
  if (r.state !== 'ok') return stateBox({ kind: 'error', title: 'Google changes did not load', text: String(r.stateNote || ''), action: 'Retry', onAction: () => location.reload() });
  if (!r.rows.length) return stateBox({ kind: 'empty', title: 'No Google changes from ' + win.dates });
  const when = at => { const s = String(at || '').replace(' ', 'T'); const t = /T(\d{2}):(\d{2})/.exec(s); return md(s.slice(0, 10)) + (t ? ', ' + ((+t[1] % 12) || 12) + ':' + t[2] + (+t[1] < 12 ? ' AM' : ' PM') : ''); };
  const rows = r.rows.slice(0, 100).map(c => ({ at: c.at || '', when: when(c.at), what: c.summary || 'A change', who: c.who ? c.who.split('@')[0] : 'Google', where: [c.campaign, c.via].filter(Boolean).join(' · ') }));
  return h('div', null, table7({ sortKey: 'at', density: 'compact', rows, cols: [
    { key: 'what', label: 'What changed', title: x => x.what },
    { key: 'when', label: 'When', sort: false, keep: true },
    { key: 'who', label: 'Who', keep: true },
    { key: 'where', label: 'Campaign' }] }),
  r.truncated || r.rows.length > 100 ? h('p', { class: 'l7-note' }, 'The newest changes Google sent. The list was cut short.') : null);
}
