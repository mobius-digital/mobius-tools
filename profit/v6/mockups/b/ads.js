/* Ads > Meta: KPI strip, health line, daily chart, the tree (campaign > ad set > ad) with write controls in a menu,
   and the ad sheet. Writes in this mock go to a sample Change Log with Undo; no route is called. */
import { D, state, ic, esc, logo, money, ratio, int, pct1, short, wd, compactMoney, toast, say, pop, closePop, openSheet, closeTop, registerSheet,
  reduced, isPhone, lastInput, stack, $, $$, figMoney, figRatio, delta, count, rerenderSheet, moneyT, writeScope } from './core.js';
import { adsDaily, spark } from './charts.js';
import { figure, metric, mb, bullet, win, ordersTable } from './metric.js';
import { thumbArt } from './home.js';

const GOAL = 2.2, GOAL_CPA = 35, GOAL_CPL = 0.75;
const live = { status: {}, budget: {} };          // sample write state
const log = [];                                   // sample Change Log rows written in this session
const expanded = new Set(['cmp_nl_bfcm', 'as_nl_np']);
let preset = 'performance', sort = { key: null, dir: -1 }, query = '', density = 'compact', phoneAt = { c: 'cmp_nl_bfcm', s: null }, phoneShow = 'roas', gapView = 'gap';
let cleanups = [];
const mdl = () => state.model === 'meta';
const rev = o => mdl() ? o.platform_revenue : o.revenue;
const pur = o => mdl() ? o.platform_purchases : o.purchases;
const isLead = c => c.objective === 'OUTCOME_LEADS';
const creativeOf = id => D.creative.find(a => a.id === id) || {};
const statusOf = o => live.status[o.id] || o.status;
export const allAds = () => D.meta.campaigns.flatMap(c => c.adsets.flatMap(s => s.ads.map(a => ({ ...a, set: s, camp: c }))));
export const adById = id => allAds().find(a => a.id === id);
const thumbSeed = id => allAds().findIndex(a => a.id === id);

/* -------------------------------------------------- page -------------------------------------------------- */
export function renderAds(main) {
  cleanups.forEach(f => f()); cleanups = [];
  const c = D.meta.cur, p = D.meta.prev;
  const w = win();
  main.innerHTML = `
    <h1 class="page-h1">Ads</h1>
    <nav class="ptabs" aria-label="Ad platforms">
      <a href="ads.html" aria-current="page">${logo('meta', 16)}Meta</a>
      <a href="#" data-soon>${logo('google', 16)}Google</a>
      <a href="#" data-soon>${logo('tiktok', 16)}TikTok <span class="nc">Not connected</span></a>
      <a href="#" data-soon>${logo('amazon', 16)}Amazon <span class="nc">Not connected</span></a>
    </nav>
    ${state.range !== '7d' ? `<div class="empty-note" style="margin-bottom:16px">Meta numbers in the sample cover Last 7 days only. ${state.range === 'today' ? 'Today' : 'Yesterday'} is not read for Meta yet. <button class="link-btn" type="button" data-to7>Show Last 7 days</button></div>` : ''}
    <section class="surface work" aria-label="Meta">
      <div class="kpis">
        ${figure('meta_spend', 'hero', { noBasis: true, extra: `<span class="share" style="margin-top:6px;max-width:200px"><i style="width:${c.sales_spend / c.spend * 100}%;background:var(--p-meta)"></i><i class="hatch-n" style="width:${c.lead_spend / c.spend * 100}%"></i></span><span class="basis">Sales ${money(c.sales_spend)} | Leads ${money(c.lead_spend)}</span>` })}
        ${figure('meta_sales', 'hero', { noBasis: true, extra: mdl() ? `<span class="basis">Triple Whale credits ${money(c.revenue)}</span>` : `<span class="basis">Meta says ${money(c.platform_revenue)} (${ratio(c.platform_revenue / c.revenue)})</span>` })}
        ${figure('meta_roas', 'hero', { noBasis: true, withBullet: true, extra: '<span class="basis">All Meta spend</span>' })}
        ${figure('meta_cpa', 'hero', { noBasis: true, withBullet: true, extra: '<span class="basis">All Meta spend</span>' })}
        ${figure('meta_purchases', 'hero', { noBasis: true })}
        <div class="fig" style="cursor:default"><span class="fig-label">New customers</span><span class="fig-value fv-hero">330</span><span class="basis">${money(c.spend / 330)} each</span></div>
        <div class="fig dlv" style="cursor:default"><span class="fig-label">CPM</span><span class="fig-value fv-small">${figMoney(c.cpm)}</span>${delta(c.cpm, p.cpm, { cost: true })}</div>
        <div class="fig dlv" style="cursor:default"><span class="fig-label">CTR</span><span class="fig-value fv-small">${(c.ctr * 100).toFixed(2)}<span class="pct">%</span></span>${delta(c.ctr, p.ctr, { kind: 'pts' })}</div>
        <div class="fig dlv" style="cursor:default"><span class="fig-label">Frequency</span><span class="fig-value fv-small">${c.frequency.toFixed(1)}</span><span class="delta">${ic('minus', 14)}flat</span></div>
      </div>
      <div class="kpis-foot"><span>Leads ${int(c.leads)}, ${money(c.lead_spend / c.leads)} per lead, on the lead goal of ${money(GOAL_CPL)}</span><span class="muted">vs Nov 14 to 20. ROAS and cost per sale include the ${money(c.lead_spend)} lead spend.</span></div>
      <div class="health"><span class="ok">${ic('circle-check', 16)}Account active</span><span class="ok">${ic('circle-check', 16)}Payment OK</span><span class="muted">Spending limit: not read yet</span><span class="x">0 rejected ads</span><span class="x muted">Meta synced 11:55 AM (7 min ago), credited sales 11:48 AM</span></div>
      <div class="daily hide-phone"><div class="dp-head"><h2 class="h3">Spend and credited sales by day</h2><span class="meta-line">Gap shaded indigo when ahead of the Meta goal, ochre when short</span>
        <div class="right"><button class="btn quiet" type="button" data-cmpline aria-pressed="false" style="height:28px">Show Nov 14 to 20</button></div></div><div class="chart-host" id="adsdaily"></div></div>
      <div class="daily show-phone" style="height:auto">${gapBars()}</div>
      <div class="toolbar">
        <div class="presets" role="group" aria-label="Column presets">${[['performance', 'Performance'], ['truth', 'Truth check'], ['delivery', 'Delivery'], ['creative', 'Creative'], ['funnel', 'Funnel'], ['leads', 'Leads'], ['budget', 'Budget']].map(([k, l]) => `<button type="button" data-preset="${k}" aria-pressed="${preset === k}">${l}</button>`).join('')}</div>
        <button class="btn quiet" type="button" id="colsbtn2" style="height:32px">${ic('adjustments-horizontal', 16)}Columns</button>
        <div class="right">
          <span class="stabs" aria-label="Status"><span><b>Live</b> ${allAds().filter(a => statusOf(a) === 'ACTIVE').length}</span><span>Scheduled 0</span><span>Off ${1 + allAds().filter(a => statusOf(a) !== 'ACTIVE').length}</span></span>
          <input class="fld" type="search" placeholder="Search name or card #" aria-label="Search ads by name or card number" value="${esc(query)}" data-q>
          <div class="seg sm" role="group" aria-label="Density"><button type="button" data-dens="compact" aria-pressed="${density === 'compact'}">Compact</button><button type="button" data-dens="full" aria-pressed="${density === 'full'}">Full</button></div>
          <button class="btn quiet" type="button" data-csv style="height:32px">${ic('download', 16)}CSV</button>
        </div>
      </div>
      <div class="tree-wrap" role="region" aria-label="Campaigns, ad sets and ads" tabindex="-1">${treeTable()}</div>
      <div class="m-rows">${phoneTree()}</div>
    </section>
    ${changesOnMeta()}`;
  wire(main);
}

/* ---- columns ---- */
const share = (v, parent) => parent ? `<span class="inbar"><i style="width:${Math.max(2, v / parent * 40)}px"></i><span>${money(v)}</span><span class="muted" style="width:32px;text-align:right">${Math.round(v / parent * 100)}%</span></span>` : money(v);
const roasCell = (o, lead) => {
  if (lead) return `<span class="muted" title="Lead campaign, judged on cost per lead">n/a</span>`;
  const r = rev(o) / o.spend, ok = r >= GOAL;
  return `<span class="inbar">${ratio(r)} ${mb(r, GOAL, false, 5)}<span class="word">${ic(ok ? 'check' : 'minus', 14)}${ok ? 'ok' : 'short'}</span></span>`;
};
const cpaCell = (o, lead) => {
  if (lead) return `<span class="inbar">${money(o.spend / o.leads)} /lead ${mb(o.spend / o.leads, GOAL_CPL, true, 1.2)}</span>`;
  const v = o.spend / pur(o);
  return `<span class="inbar">${money(v)} ${mb(v, GOAL_CPA, true, 70)}</span>`;
};
/* Days for any row. The sample stores real days for the total and for BF Bundle | Video A; every other row lays its own
   7-day totals on the account's day shape with a small per-row lean, so spend, credited sales and purchases add back
   to the row exactly (largest remainder). Daily ROAS is then always credited sales / spend for that day. */
const hash = str => [...str].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
const alloc = (total, w, unit = 1) => {
  const T = Math.round(total / unit), sw = w.reduce((a, b) => a + b, 0), raw = w.map(x => x / sw * T), fl = raw.map(Math.floor);
  let left = T - fl.reduce((a, b) => a + b, 0);
  raw.map((x, i) => [x - fl[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { fl[i]++; left--; } });
  return fl.map(x => x * unit);
};
export function rowDays(o) {
  const ser = D.meta.series;
  if (o.id === 'total') return ser.map(d => ({ date: d.date, spend: d.spend, revenue: mdl() ? d.platform_revenue : d.revenue, purchases: d.purchases }));
  if (o.id === D.adDays.ad && !mdl()) return D.adDays.days.map(d => ({ ...d }));
  const h = hash(o.id), lean = ser.map((_, i) => 1 + ((((h >>> (i * 4)) & 15) - 7.5) / 30));
  const sp = alloc(o.spend, ser.map(d => d.spend)), rv = alloc(rev(o), ser.map((d, i) => d.revenue * lean[i]), 0.01), pu = alloc(pur(o) || 0, ser.map((d, i) => d.purchases * lean[i]));
  return ser.map((d, i) => ({ date: d.date, spend: sp[i], revenue: Math.round(rv[i] * 100) / 100, purchases: pu[i] }));
}
const heat = o => {
  if (o.lead) return '<span class="muted" title="Lead campaign, judged on cost per lead">n/a</span>';
  const days = rowDays(o);
  const label = days.map(d => `${wd(d.date)} ${(d.revenue / d.spend).toFixed(2)}x`).join(', ');
  return `<span class="heat" role="img" aria-label="ROAS by day against the 2.20x goal: ${label}" title="Each day against the 2.20x goal. ${label}">${days.map(d => `<i class="${d.revenue / d.spend >= GOAL ? 'a' : 's'}"></i>`).join('')}</span>`;
};
const enough = o => {
  const age = o.level === 'ad' ? creativeOf(o.id).age : 7, sp = o.spend >= D.rules.judge_spend, dy = age >= D.rules.judge_days;
  return `<span class="pips" title="Spend ${moneyT(o.spend)} vs judge spend ${moneyT(D.rules.judge_spend)}; ${age} days vs ${D.rules.judge_days}"><i class="${sp ? '' : 'e'}"></i><i class="${dy ? '' : 'e'}"></i>${sp && dy ? 'Ready' : `Day ${age} of ${D.rules.judge_days}`}</span>`;
};
const lastChange = o => {
  const l = log.find(x => x.id === o.id); if (l) return 'Today, you';
  return { cmp_nl_bfcm: 'Yesterday, Sam', as_nl_pb: 'Nov 25, Pat', ad_nl_112: 'Nov 25, Pat' }[o.id] || '';
};
const sugFor = o => { const r = D.buyer.find(b => (b.ad_id || b.adset_id && b.level === 'adset' && b.adset_id || b.campaign_id) === o.id && (b.level === o.level)); return r ? `<span class="sug-chip">${ic(r.kind === 'raise' ? 'arrow-up-right' : 'circle-x', 14)}${r.kind === 'raise' ? 'Scale' : 'Cut'}</span>` : ''; };
const PRESETS = {
  performance: [
    ['Budget', 96, false, o => o.level === 'campaign' ? `${money(live.budget[o.id] ?? o.budget)}/day<span class="sub2">Campaign</span>` : ''],
    ['Spend', 140, true, (o, par) => share(o.spend, par?.spend), 'spend'],
    ['Credited sales', 104, true, o => `${money(rev(o))}${density === 'full' && !mdl() ? `<span class="sub2">Meta says ${money(o.platform_revenue)}</span>` : ''}`, 'rev'],
    ['ROAS', 148, true, o => roasCell(o, o.lead), 'roas'],
    ['Cost per sale', 120, true, o => cpaCell(o, o.lead), 'cpa'],
    ['Purchases', 80, true, o => o.lead ? `${int(o.leads)} leads` : `<button class="num-link" type="button" data-orders="${o.id}" aria-label="${int(pur(o))} purchases, open the orders">${int(pur(o))}</button>`, 'pur'],
    ['Last 7 days', 96, false, heat],
    ['Enough data', 104, false, enough],
    ['Last change', 104, false, lastChange],
  ],
  truth: [
    ['Spend', 120, true, o => money(o.spend), 'spend'],
    [`${logo('meta')} Purchases`, 110, true, o => int(o.platform_purchases)], ['Triple Whale', 110, true, o => int(o.purchases)], ['Gap', 120, true, o => gapCell(o.platform_purchases / o.purchases)],
    [`${logo('meta')} Sales`, 110, true, o => money(o.platform_revenue)], ['Triple Whale ', 110, true, o => money(o.revenue)], ['Gap ', 120, true, o => gapCell(o.platform_revenue / o.revenue)],
  ],
  delivery: [['Spend', 120, true, o => money(o.spend), 'spend'], ['Impressions', 120, true, o => int(o.impressions)], ['CPM', 90, true, o => money(o.cpm)], ['CTR', 90, true, o => (o.ctr * 100).toFixed(2) + '%'], ['CPC', 90, true, o => money(o.cpc)], ['Frequency', 100, true, o => o.frequency.toFixed(1)]],
  creative: [['Spend', 120, true, o => money(o.spend), 'spend'], ['Hook rate', 100, true, o => o.hook != null ? pct1(o.hook) : ''], ['Hold rate', 100, true, o => o.hold != null ? pct1(o.hold) : ''], ['CTR', 90, true, o => (o.ctr * 100).toFixed(2) + '%'], ['Format', 100, false, o => o.media_type ? { video: 'Video', image: 'Static', carousel: 'Carousel' }[o.media_type] : '']],
  funnel: [['Clicks', 100, true, o => int(o.clicks)], ['Add to cart', 110, true, o => int(o.atc)], ['Checkouts', 110, true, o => int(o.checkouts)], ['Purchases', 100, true, o => int(pur(o))], ['Click to purchase', 130, true, o => pct1(pur(o) / o.clicks)]],
  leads: [['Spend', 120, true, o => money(o.spend), 'spend'], ['Leads', 100, true, o => o.leads ? int(o.leads) : '<span class="muted">n/a</span>'], ['Cost per lead', 150, true, o => o.leads ? `<span class="inbar">${money(o.spend / o.leads)} ${mb(o.spend / o.leads, GOAL_CPL, true, 1.2)}</span>` : '<span class="muted">n/a</span>']],
  budget: [['Budget', 140, false, o => o.level === 'campaign' ? `${money(live.budget[o.id] ?? o.budget)}/day<span class="btag">Campaign</span>` : '<span class="muted">Campaign budget</span>'], ['Spend', 170, true, (o, par) => share(o.spend, par?.spend), 'spend'], ['Spend per day', 120, true, o => money(o.spend / 7)], ['Last change', 140, false, lastChange]],
};
const gapCell = g => `<span class="inbar">Meta ${g.toFixed(2)}x <span class="mb"><i></i><b style="left:${Math.min(50, 50 / 1.5)}%;width:${Math.min(50, (g - 1) * 50)}%"></b><s style="left:calc(33% - 1px)"></s></span></span>`;

function rowsFlat() {
  const camps = D.meta.campaigns.map(c => ({ ...c, level: 'campaign', lead: isLead(c), children: c.adsets.map(s => ({ ...s, level: 'adset', lead: isLead(c), parent: c, children: s.ads.map(a => ({ ...a, ...pick(creativeOf(a.id)), level: 'ad', lead: isLead(c), parent: s, camp: c })) })) }));
  const key = { spend: o => o.spend, rev: o => rev(o), roas: o => rev(o) / o.spend, cpa: o => o.spend / pur(o), pur: o => pur(o) }[sort.key];
  const srt = arr => key ? [...arr].sort((a, b) => (key(a) - key(b)) * sort.dir) : arr;
  const q = query.trim().toLowerCase();
  const out = [];
  for (const c of srt(camps)) {
    const kids = srt(c.children).map(s => ({ s, ads: srt(s.children).filter(a => !q || a.name.toLowerCase().includes(q)) })).filter(x => !q || x.ads.length || x.s.name.toLowerCase().includes(q));
    if (q && !kids.length && !c.name.toLowerCase().includes(q)) continue;
    out.push(c);
    if (expanded.has(c.id) || q) for (const { s, ads } of kids) { out.push(s); if (expanded.has(s.id) || q) out.push(...ads); }
  }
  return out;
}
const pick = c => ({ hook: c.hook, hold: c.hold, age: c.age, fc_rev: c.fc_rev, lc_rev: c.lc_rev });
function treeTable() {
  const cols = PRESETS[preset];
  const rows = rowsFlat();
  const c = D.meta.cur;
  const total = { id: 'total', level: 'total', spend: c.spend, revenue: c.revenue, platform_revenue: c.platform_revenue, purchases: c.purchases, platform_purchases: c.platform_purchases, impressions: c.impressions, cpm: c.cpm, ctr: c.ctr, cpc: c.cpc, frequency: c.frequency, clicks: c.clicks, atc: c.atc, checkouts: c.checkouts, hook: c.hook, hold: c.hold, leads: c.leads };
  const remRev = c.revenue - D.meta.campaigns.reduce((a, x) => a + x.revenue, 0), remPur = c.purchases - D.meta.campaigns.reduce((a, x) => a + x.purchases, 0);
  const sugCol = state.mode === 'sug';
  const head = `<tr><th style="width:272px">Name</th>${sugCol ? '<th>Suggestion</th>' : ''}${cols.map(([h, w, n, , k]) => `<th class="${n ? 'n' : ''}" style="width:${w}px;min-width:${w}px" ${k ? `aria-sort="${sort.key === k ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none'}"` : ''}>${k ? `<button type="button" data-sort="${k}">${h}${sort.key === k ? ic(sort.dir > 0 ? 'arrow-up-right' : 'arrow-down-right', 12) : ''}</button>` : h}</th>`).join('')}<th style="width:40px"><span class="vh">More actions</span></th></tr>`;
  const cellsFor = (o, par) => cols.map(([, , n, f]) => `<td class="${n ? 'n' : ''}">${f(o, par)}</td>`).join('');
  const body = rows.map((o, i) => {
    const lvl = o.level, st = statusOf(o), on = st === 'ACTIVE';
    const hasKids = lvl !== 'ad';
    const open = expanded.has(o.id) || (query && hasKids);
    const par = lvl === 'campaign' ? null : o.parent;
    const dlv = lvl === 'campaign' ? `${o.lead ? 'Leads' : 'Sales'}, ${on ? 'Live' : 'Off'}` : on ? (lvl === 'ad' && creativeOf(o.id).age < 7 ? 'Learning' : 'Live') : 'Off';
    return `<tr class="lv-${lvl} ${lvl === 'campaign' && i === 0 ? 'first-c' : ''}" role="row" aria-level="${lvl === 'campaign' ? 1 : lvl === 'adset' ? 2 : 3}" ${hasKids ? `aria-expanded="${open}"` : ''} data-id="${o.id}" data-level="${lvl}" tabindex="${i === 0 ? 0 : -1}">
      <td><div class="nm-cell">
        ${hasKids ? `<button class="chev ${open ? 'open' : ''}" type="button" data-tog="${o.id}" tabindex="-1" aria-label="${open ? 'Collapse' : 'Expand'} ${esc(o.name)}">${ic('chevron-right', 16)}</button>` : ''}
        <span class="sdot ${on ? '' : 'off'}" aria-hidden="true"></span>
        ${lvl === 'ad' ? `<button class="tthumb" type="button" data-ad="${o.id}" tabindex="-1" aria-label="Open ${esc(o.name)}">${thumbArt(thumbSeed(o.id), false)}</button>` : ''}
        <span style="min-width:0">${lvl === 'ad' ? `<button type="button" class="nm" data-ad="${o.id}" tabindex="-1" style="text-align:left">${esc(o.name)}</button>` : `<span class="nm">${esc(o.name)}</span>`}<span class="dlv">${on ? '' : '<span class="vh">Status </span>'}${dlv}</span></span>
      </div></td>${sugCol ? `<td>${sugFor(o)}</td>` : ''}${cellsFor(o, par)}
      <td><button class="more-btn" type="button" data-more="${o.id}" tabindex="-1" aria-label="More actions for ${esc(o.name)}">${ic('dots', 18)}</button></td></tr>`;
  }).join('');
  const rem = { id: 'rem', level: 'rem', spend: 0, revenue: remRev, platform_revenue: 0, purchases: remPur, platform_purchases: 0 };
  const remCells = preset === 'performance' ? `<td></td><td class="n">$0</td><td class="n">${mdl() ? 'n/a' : money(remRev)}</td><td></td><td></td><td class="n">${mdl() ? '' : remPur}</td><td></td><td></td><td></td>` : `<td colspan="${cols.length}" class="muted">Spend $0, credited ${money(remRev)}, ${remPur} purchases</td>`;
  return `<table class="tree" role="treegrid" aria-label="Meta campaigns, ad sets and ads">
    <thead>${head}</thead>
    <tbody>
      <tr class="total"><td><div class="nm-cell"><span class="nm" style="padding-left:32px">Total, matches strip</span></div></td>${sugCol ? '<td></td>' : ''}${cols.map(([, , n, f, k]) => `<td class="${n ? 'n' : ''}">${k === 'spend' || (preset === 'performance' && ['Credited sales', 'Purchases', 'ROAS', 'Cost per sale', 'Last 7 days'].includes(cols.find(x => x[3] === f)[0])) || preset !== 'performance' ? f(total, null) : ''}</td>`).join('')}<td></td></tr>
      ${body}
      ${query ? '' : `<tr class="rem"><td><div class="nm-cell"><span style="padding-left:32px">Ads now off or not matched</span></div></td>${sugCol ? '<td></td>' : ''}${remCells}<td></td></tr>`}
      ${query && !rows.length ? `<tr><td colspan="${cols.length + 2}" style="height:64px">No ads match "${esc(query)}". <button class="link-btn" type="button" data-clearq>Clear search</button></td></tr>` : ''}
    </tbody></table>`;
}

/* phone: one level at a time with a breadcrumb */
function phoneTree() {
  const camps = D.meta.campaigns;
  const val = o => phoneShow === 'roas' ? (isLead(o.camp || o) ? `${money(o.spend / (o.leads || 1))}/lead` : `${ratio(rev(o) / o.spend)} ${mb(rev(o) / o.spend, GOAL)} ${rev(o) / o.spend >= GOAL ? 'ok' : 'short'}`) : phoneShow === 'cpa' ? money(o.spend / pur(o)) : '';
  const showSel = `<label class="basis" style="display:flex;gap:6px;align-items:center;margin-left:auto">Show <select data-pshow style="height:36px;font-size:16px;border-radius:6px;border:0;box-shadow:inset 0 0 0 1px var(--control-line);background:var(--surface);padding:0 6px"><option value="roas" ${phoneShow === 'roas' ? 'selected' : ''}>ROAS</option><option value="cpa" ${phoneShow === 'cpa' ? 'selected' : ''}>Cost per sale</option><option value="share" ${phoneShow === 'share' ? 'selected' : ''}>Spend share</option></select></label>`;
  const row = (o, parent, kind) => `<button class="m-row lv-${kind}" type="button" ${kind === 'ad' ? `data-ad="${o.id}"` : `data-pgo="${kind}:${o.id}"`}>
    <span class="nm"><span class="sdot ${statusOf(o) === 'ACTIVE' ? '' : 'off'}"></span>${esc(o.name)}</span><span class="v">${money(o.spend)}</span>
    <span class="l2">${phoneShow === 'share' ? `${Math.round(o.spend / parent.spend * 100)}% of spend` : val({ ...o, camp: parent.camp || parent })}</span><span class="l2" style="justify-content:flex-end">${isLead(parent.camp || parent) ? `${int(o.leads || 0)} leads` : `${int(pur(o))} purchases`}</span>
    <span class="sharebar"><i style="width:${o.spend / parent.spend * 100}%"></i></span></button>`;
  if (!phoneAt.c) {
    return `<div class="bc"><span>Campaigns</span>${showSel}</div>${camps.map(c => row(c, D.meta.cur, 'campaign')).join('')}<div class="m-row"><span>Total</span><span class="v">${money(D.meta.cur.spend)}</span></div>`;
  }
  const c = camps.find(x => x.id === phoneAt.c);
  if (!phoneAt.s) {
    return `<div class="bc"><button type="button" data-pgo="root">Campaigns</button>${ic('chevron-right', 14)}<span>${esc(c.name)}</span></div>
      <div class="m-head"><span class="basis">${isLead(c) ? 'Leads' : 'Sales'}, Live, ${money(live.budget[c.id] ?? c.budget)}/day Campaign</span>
        <span style="display:flex;gap:14px;align-items:baseline"><span class="fv-small fig-value">${figMoney(c.spend)}</span><span>${isLead(c) ? `${money(c.spend / c.leads)} per lead` : `${ratio(rev(c) / c.spend)} ${mb(rev(c) / c.spend, GOAL)} ${rev(c) / c.spend >= GOAL ? 'ok' : 'short'} vs 2.20x`}</span></span></div>
      <div class="bc"><span>Ad sets (${c.adsets.length})</span>${showSel}</div>
      ${c.adsets.map(s => row(s, { ...c, camp: c }, 'adset')).join('')}
      <div class="m-row"><span>Total</span><span class="v">${money(c.spend)}</span><span class="l2">${money(rev(c))} credited</span><span class="l2" style="justify-content:flex-end">${int(pur(c))} purchases</span></div>`;
  }
  const s = c.adsets.find(x => x.id === phoneAt.s);
  return `<div class="bc"><button type="button" data-pgo="root">Campaigns</button>${ic('chevron-right', 14)}<button type="button" data-pgo="campaign:${c.id}">${esc(c.name)}</button>${ic('chevron-right', 14)}<span>${esc(s.name)}</span></div>
    <div class="bc"><span>Ads (${s.ads.length})</span>${showSel}</div>${s.ads.map(a => row(a, { ...s, camp: c }, 'ad')).join('')}
    <div class="m-row"><span>Total</span><span class="v">${money(s.spend)}</span></div>`;
}
function gapBars() {
  const ser = D.meta.series;
  const gaps = ser.map(s => (mdl() ? s.platform_revenue : s.revenue) - s.spend * GOAL);
  const mx = Math.max(...gaps.map(Math.abs));
  return `<div class="dp-head" style="height:auto"><h2 class="h3">Ahead or short of the Meta goal, by day</h2></div>
    <p class="basis">Credited sales minus spend × 2.20, every day ${gaps.every(g => g >= 0) ? 'ahead' : 'shown with its sign'}</p>
    <div style="display:grid;gap:6px;margin-top:10px">${ser.map((s, i) => `<div style="display:grid;grid-template-columns:52px 1fr 96px;align-items:center;gap:8px;font-size:12px;white-space:nowrap"><span class="muted">${wd(s.date)} ${s.date.slice(8)}</span>
      <span style="position:relative;height:12px"><i style="position:absolute;left:0;top:2px;height:8px;border-radius:2px;width:${Math.abs(gaps[i]) / mx * 100}%;background:var(${gaps[i] >= 0 ? '--ahead' : '--short'})"></i></span><span class="num" style="text-align:right">${gaps[i] >= 0 ? '+' : '-'}$${int(Math.abs(gaps[i]))} ${gaps[i] >= 0 ? 'ahead' : 'short'}</span></div>`).join('')}</div>`;
}
function changesOnMeta() {
  const rows = [...log.map(l => ({ ...l, mine: true })), ...D.changes.map(c => ({ date: c.date, actor: c.actor, what: `${c.object_name}: ${c.summary}`, why: c.reason, undo: c.date === '2026-11-27' }))];
  return `<section class="surface section" aria-labelledby="h-chm"><div class="sec-head"><h2 id="h-chm">Changes on Meta (${rows.length})</h2><a class="open" href="#" data-soon>All changes ${ic('chevron-right', 16)}</a></div>
    <div class="chg-list">${rows.map(r => `<div class="chg-row"><span class="muted">${r.mine ? 'Today' : short(r.date)}</span><span class="who2">${esc(r.actor)}</span><span class="what">${esc(r.what)}</span><span class="why">${r.why ? `"${esc(r.why)}"` : ''}</span><span class="since muted">Too soon to read</span><span>${r.undo || r.mine ? `<button class="link-btn" type="button" data-undo-log="${r.mine ? r.key : 'act'}">${ic('arrow-back-up', 14)}Undo</button>` : ''}</span></div>`).join('')}</div></section>`;
}

/* ---- wiring ---- */
function wire(main) {
  const host = main.querySelector('#adsdaily');
  let showCmp = false;
  const drawDaily = () => {
    cleanups.forEach(f => f()); cleanups = [];
    const ser = D.meta.series;
    cleanups.push(adsDaily(host, {
      id: 'ads-daily', labels: ser.map(s => `${wd(s.date)} ${s.date.slice(8)}`), spend: ser.map(s => s.spend), sales: ser.map(s => mdl() ? s.platform_revenue : s.revenue), needed: ser.map(s => s.spend * GOAL),
      roas: ser.map(s => (mdl() ? s.platform_revenue : s.revenue) / s.spend), goal: GOAL, goalLabel: 'Meta goal 2.20x', showCmp, cmpSales: D.meta.prev_series.map(s => s.revenue),
      pins: ser.map(s => D.changes.filter(c => c.date === s.date)), aria: 'Meta spend, credited sales and the sales needed for the 2.20x goal by day, then ROAS by day.',
      tip: i => { const s = ser[i], r = mdl() ? s.platform_revenue : s.revenue; return `<div class="tt">${wd(s.date)} ${short(s.date)}</div><div class="r"><span>Spend</span>$${int(s.spend)}</div><div class="r"><span>Credited sales</span>$${int(r)}</div><div class="r"><span>Needed for 2.20x</span>$${int(s.spend * GOAL)}</div><div class="r"><span>ROAS</span>${(r / s.spend).toFixed(2)}x</div><hr><div class="r"><span>${short(D.meta.prev_series[i].date)}</span>$${int(D.meta.prev_series[i].revenue)}</div>`; },
      readout: i => { const s = ser[i]; return `${short(s.date)}: spend $${int(s.spend)}, credited $${int(s.revenue)}, ROAS ${s.roas.toFixed(2)}x`; },
      onPin: (i, el) => openSheet('change', D.changes.find(c => c.date === ser[i].date).id, { from: el }),
    }));
  };
  if (host) drawDaily();
  main.querySelector('[data-cmpline]')?.addEventListener('click', e => { showCmp = !showCmp; e.currentTarget.setAttribute('aria-pressed', showCmp); drawDaily(); });
  main.querySelector('[data-to7]')?.addEventListener('click', () => { state.range = '7d'; writeScope(); window.__cv.rerender(); });
  const repaintTree = () => { main.querySelector('.tree-wrap').innerHTML = treeTable(); main.querySelector('.m-rows').innerHTML = phoneTree(); };
  main.addEventListener('click', e => {
    const t = e.target;
    const tog = t.closest('[data-tog]'); if (tog) { toggle(tog.dataset.tog); repaintTree(); focusRow(main, tog.dataset.tog); return; }
    const ad = t.closest('[data-ad]'); if (ad) { openSheet('ad', ad.dataset.ad, { from: ad }); return; }
    const so = t.closest('[data-sort]'); if (so) { const k = so.dataset.sort; sort = { key: k, dir: sort.key === k ? -sort.dir : -1 }; repaintTree(); main.querySelector(`[data-sort="${k}"]`)?.focus(); return; }
    const pr = t.closest('[data-preset]'); if (pr) { preset = pr.dataset.preset; $$('[data-preset]', main).forEach(b => b.setAttribute('aria-pressed', b === pr)); repaintTree(); return; }
    const dn = t.closest('[data-dens]'); if (dn) { density = dn.dataset.dens; $$('[data-dens]', main).forEach(b => b.setAttribute('aria-pressed', b === dn)); repaintTree(); return; }
    const mo = t.closest('[data-more]'); if (mo) { moreMenu(mo, mo.dataset.more, repaintTree, main); return; }
    const od = t.closest('[data-orders]'); if (od) { const a = adById(od.dataset.orders); if (a) openSheet('ad', a.id, { from: od, view: 'orders' }); else openSheet('metric', 'meta_purchases', { from: od, view: 'orders' }); return; }
    const pg = t.closest('[data-pgo]'); if (pg) { const [k, id] = pg.dataset.pgo.split(':'); if (k === 'root') phoneAt = { c: null, s: null }; else if (k === 'campaign') phoneAt = { c: id, s: null }; else phoneAt = { c: phoneAt.c, s: id }; main.querySelector('.m-rows').innerHTML = phoneTree(); main.querySelector('.m-rows').scrollIntoView({ block: 'nearest' }); return; }
    if (t.closest('[data-clearq]')) { query = ''; main.querySelector('[data-q]').value = ''; repaintTree(); return; }
    if (t.closest('[data-csv]')) { toast('CSV of the rows on screen, window and model in the first lines. Sample: nothing downloaded.'); return; }
    if (t.closest('#colsbtn2')) { columnsPop(t.closest('#colsbtn2')); return; }
    const ul = t.closest('[data-undo-log]'); if (ul) { if (ul.dataset.undoLog === 'act') toast('Sample: Undo would set BFCM 2026 back to $1,200/day.'); else undoLog(ul.dataset.undoLog, repaintTree, main); return; }
    const row = t.closest('.tree tbody tr[data-id]'); if (row && !t.closest('button')) { row.focus(); }
  });
  main.addEventListener('change', e => { if (e.target.matches('[data-pshow]')) { phoneShow = e.target.value; main.querySelector('.m-rows').innerHTML = phoneTree(); } });
  main.querySelector('[data-q]').addEventListener('input', e => { query = e.target.value; main.querySelector('.tree-wrap').innerHTML = treeTable(); });
  /* treegrid keys */
  main.querySelector('.tree-wrap').addEventListener('keydown', e => {
    const row = e.target.closest('tr[data-id]'); if (!row || e.target !== row) return;
    const rows = $$('.tree tbody tr[data-id]', main), i = rows.indexOf(row), id = row.dataset.id, lvl = row.dataset.level;
    const go = r => { if (!r) return; rows.forEach(x => x.tabIndex = -1); r.tabIndex = 0; r.focus(); };
    if (e.key === 'ArrowDown') { e.preventDefault(); go(rows[i + 1]); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); go(rows[i - 1]); }
    else if (e.key === 'ArrowRight' && lvl !== 'ad') { e.preventDefault(); if (!expanded.has(id)) { expanded.add(id); repaintTree(); focusRow(main, id); } else go(rows[i + 1]); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); if (lvl !== 'ad' && expanded.has(id)) { expanded.delete(id); repaintTree(); focusRow(main, id); } else { const pl = lvl === 'ad' ? 'adset' : 'campaign'; for (let k = i - 1; k >= 0; k--) if (rows[k].dataset.level === pl) { go(rows[k]); break; } } }
    else if (e.key === 'Enter') { e.preventDefault(); if (lvl === 'ad') openSheet('ad', id, { from: row }); else openSheet('row', id, { from: row }); }
    else if ((e.key === 'F10' && e.shiftKey) || e.key === 'ContextMenu') { e.preventDefault(); moreMenu(row.querySelector('[data-more]'), id, repaintTree, main); }
  });
}
function toggle(id) { expanded.has(id) ? expanded.delete(id) : expanded.add(id); }
function focusRow(main, id) { const r = main.querySelector(`.tree tr[data-id="${id}"]`); if (r) { $$('.tree tbody tr[data-id]', main).forEach(x => x.tabIndex = -1); r.tabIndex = 0; if (lastInput === 'key') r.focus(); } }
function columnsPop(anchor) {
  const groups = [['meta', 'Meta', ['Spend', 'Impressions', 'CPM', 'CTR', 'CPC', 'Frequency', 'Hook rate', 'Hold rate', "Meta's own purchases"]], ['', 'Triple Whale', ['Credited sales', 'Purchases', 'ROAS', 'Cost per sale']], ['', 'Locus', ['Last 7 days', 'Enough data', 'Last change']]];
  pop(anchor, `<div style="display:grid;grid-template-columns:1fr 1fr;width:560px"><div style="border-right:1px solid var(--line)"><input type="search" placeholder="Find a column" aria-label="Find a column" style="width:calc(100% - 24px);margin:12px;height:34px;border-radius:6px;border:0;box-shadow:inset 0 0 0 1px var(--control-line);background:var(--surface);padding:0 10px">
    ${groups.map(([lg, n, cs]) => `<div class="sr-grp" style="display:flex;gap:6px;align-items:center">${lg ? logo(lg) : ''}${n}</div>${cs.map(c => `<div class="menu-item">${c}</div>`).join('')}`).join('')}</div>
    <div><div class="ph2">Chosen, in order</div>${PRESETS[preset].map(([h]) => `<div class="menu-item">${ic('grip-vertical', 16)}${h}<span class="hint">Move up / down</span></div>`).join('')}<div style="padding:12px 14px"><button class="btn" type="button" disabled>Save as</button><p class="basis" style="margin-top:8px">The column chooser is drawn here for review; presets above are wired.</p></div></div></div>`, { label: 'Columns', align: 'right', width: 560 });
}

/* ---- write controls: More actions > confirm (re-reads the live value first) > toast with Undo ---- */
function findNode(id) { for (const c of D.meta.campaigns) { if (c.id === id) return { o: c, level: 'campaign', camp: c }; for (const s of c.adsets) { if (s.id === id) return { o: s, level: 'adset', camp: c }; for (const a of s.ads) if (a.id === id) return { o: a, level: 'ad', camp: c, set: s }; } } return null; }
function moreMenu(anchor, id, repaint, main) {
  const n = findNode(id); if (!n) return;
  const on = statusOf(n.o) === 'ACTIVE';
  const el = pop(anchor, `<div class="ph2">${esc(n.o.name)}</div>
    <button class="menu-item" type="button" data-w="toggle">${ic(on ? 'circle-x' : 'circle-check', 16)}${on ? 'Turn off' : 'Turn on'}</button>
    ${n.level === 'campaign' ? `<button class="menu-item" type="button" data-w="budget">${ic('adjustments-horizontal', 16)}Change budget</button>` : ''}
    ${n.level === 'adset' ? `<button class="menu-item" type="button" disabled>${ic('adjustments-horizontal', 16)}Change cap<span class="hint">No cap on this set</span></button>` : ''}
    <button class="menu-item" type="button" disabled>${ic('external-link', 16)}Open in Ads Manager<span class="hint">Sample</span></button>
    <div class="menu-sep"></div>
    <button class="menu-item" type="button" data-w="name">Copy name</button><button class="menu-item" type="button" data-w="id">Copy id</button>`, { label: 'More actions', align: 'right', width: 260 });
  el?.addEventListener('click', e => {
    const w = e.target.closest('[data-w]')?.dataset.w; if (!w) return;
    if (w === 'name' || w === 'id') { try { navigator.clipboard?.writeText(w === 'name' ? n.o.name : n.o.id); } catch {} closePop(); toast(`Copied the ${w === 'name' ? 'name' : 'id'}.`); return; }
    closePop(false); confirmWrite(anchor, n, w, repaint, main);
  });
}
function confirmWrite(anchor, n, kind, repaint, main) {
  const on = statusOf(n.o) === 'ACTIVE';
  const cur = live.budget[n.o.id] ?? n.o.budget;
  const html = kind === 'toggle'
    ? `<div class="confirm"><b>${on ? 'Turn off' : 'Turn on'} ${n.level === 'adset' ? 'ad set' : n.level}</b><span class="live">Live status now: ${on ? 'On' : 'Off'}, read 12:01 PM</span><span>${esc(n.o.name)} ${on ? `stops spending. It spent ${money(n.o.spend)} in the window${n.level === 'ad' ? `, ${Math.round(n.o.spend / n.set.spend * 100)}% of its ad set` : ''}.` : 'starts spending again.'}</span>
       ${n.level === 'ad' && n.o.spend / n.set.spend > 0.5 ? `<span class="warn" style="display:flex;gap:6px">${ic('alert-triangle', 16)}This ad carries most of its ad set. Read the set first.</span>` : ''}
       <div class="acts"><button class="btn" type="button" data-no>Cancel</button><button class="btn primary" type="button" data-yes>${on ? 'Turn off' : 'Turn on'} ${n.level === 'adset' ? 'ad set' : n.level}</button></div></div>`
    : `<div class="confirm"><b>Change budget</b><span class="live">Live budget now ${money(cur)}/day, read 12:01 PM</span>
       <label>New daily budget<input type="text" inputmode="decimal" enterkeyhint="done" value="${Math.round(cur * 1.2)}" data-bud aria-label="New daily budget in dollars"></label>
       <span class="basis" data-eff>Up ${Math.round(20)}%, about ${money(cur * 0.2 * 7)} more a week.</span>
       <div class="acts"><button class="btn" type="button" data-no>Cancel</button><button class="btn primary" type="button" data-yes>Set ${money(Math.round(cur * 1.2))}/day</button></div></div>`;
  const el = pop(anchor, html, { label: 'Confirm', align: 'right', width: 340 });
  if (!el) return;
  const inp = el.querySelector('[data-bud]');
  inp?.addEventListener('input', () => { const v = parseFloat(inp.value.replace(/[$,]/g, '')) || 0; const pc = Math.round((v - cur) / cur * 100); el.querySelector('[data-eff]').textContent = `${pc >= 0 ? 'Up' : 'Down'} ${Math.abs(pc)}%, about ${moneyPlain(Math.abs(v - cur) * 7)} ${pc >= 0 ? 'more' : 'less'} a week.`; el.querySelector('[data-yes]').textContent = `Set ${moneyPlain(v)}/day`; });
  inp?.focus();
  el.addEventListener('click', e => {
    if (e.target.closest('[data-no]')) closePop();
    if (!e.target.closest('[data-yes]')) return;
    const key = 'w' + Date.now().toString(36);
    if (kind === 'toggle') {
      const before = statusOf(n.o); live.status[n.o.id] = on ? 'PAUSED' : 'ACTIVE';
      log.unshift({ key, id: n.o.id, actor: 'You', what: `${n.o.name}: ${on ? 'turned off' : 'turned on'}`, why: '', undo: () => { live.status[n.o.id] = before; } });
      closePop(); repaint(); refreshChanges(main);
      toast(`${esc(n.o.name)} turned ${on ? 'off' : 'on'}. Logged in Changes.`, () => undoLog(key, repaint, main));
    } else {
      const v = parseFloat(inp.value.replace(/[$,]/g, '')) || cur;
      live.budget[n.o.id] = v;
      log.unshift({ key, id: n.o.id, actor: 'You', what: `${n.o.name} budget: ${moneyPlain(cur)}/day to ${moneyPlain(v)}/day`, why: '', undo: () => { live.budget[n.o.id] = cur; } });
      closePop(); repaint(); refreshChanges(main);
      toast(`Budget set to ${moneyPlain(v)}/day. Logged in Changes.`, () => undoLog(key, repaint, main));
    }
  });
}
const moneyPlain = v => '$' + Math.round(v).toLocaleString('en-US');
function undoLog(key, repaint, main) {
  const i = log.findIndex(l => l.key === key); if (i < 0) return;
  log[i].undo(); log.splice(i, 1); repaint(); refreshChanges(main); say('Undone.');
}
function refreshChanges(main) { const s = main.querySelector('[aria-labelledby="h-chm"]'); if (s) s.outerHTML = changesOnMeta(); }

/* -------------------------------------------------- ad sheet -------------------------------------------------- */
registerSheet('ad', (el, id, entry) => {
  const a = adById(id); if (!a) { el.innerHTML = '<div class="sheet-body">Ad not found.</div>'; return; }
  const cr = creativeOf(id), s = a.set, c = a.camp;
  const r = rev(a) / a.spend, cpa = a.spend / pur(a);
  const order = flatAdOrder();
  const k = order.indexOf(id);
  const siblings = [a, ...s.ads.filter(x => x.id !== id)];
  const days = rowDays({ ...a, id });
  const dayRoas = days.map(d => d.revenue / d.spend), flat = Math.max(...dayRoas) - Math.min(...dayRoas) < 0.01;
  const cpas = days.map(d => d.spend / (d.purchases || 1));
  const ords = D.orders.filter(o => o.ads.includes(id));
  const kfig = (label, v, sub = '') => `<div class="fig" style="cursor:default"><span class="fig-label">${label}</span><span class="fig-value fv-small" style="font-size:24px;line-height:28px">${v}</span>${sub}</div>`;
  const rm = { roas: { cur: r, goal: { value: GOAL } }, cpa: { cur: cpa, goal: { value: GOAL_CPA } } };
  el.innerHTML = `<div class="handle" aria-hidden="true"></div>
    <header class="sheet-head">
      <div class="sh-r1"><span class="basis" style="display:inline-flex;gap:6px;align-items:center">${logo('meta')} ${esc(c.name)} ${ic('chevron-right', 12)} ${esc(s.name)}</span>
        <div class="acts"><button class="icon-btn" type="button" data-step="-1" aria-label="Previous ad (K)" ${k <= 0 ? 'disabled' : ''}>${ic('chevron-right', 18).replace('<svg', '<svg style="transform:rotate(180deg)"')}</button><button class="icon-btn" type="button" data-step="1" aria-label="Next ad (J)" ${k >= order.length - 1 ? 'disabled' : ''}>${ic('chevron-right', 18)}</button>
        <button class="icon-btn" type="button" data-act="copy" aria-label="Copy link">${ic('link', 18)}</button><button class="icon-btn" type="button" data-act="close" aria-label="Close">${ic('x', 20)}</button></div></div>
      <div class="ad-head" data-swipe>
        <div class="thumb">${thumbArt(thumbSeed(id), 'Sample')}</div>
        <div><h2 class="t" data-sheet-title id="ad-t-${id}" style="font-size:20px;line-height:28px;font-weight:540">${esc(a.name)}</h2>
          <p class="basis"><span class="sdot" style="display:inline-block;margin-right:4px"></span>${statusOf(a) === 'ACTIVE' ? 'Live' : 'Off'}, ${{ video: 'Video', image: 'Static', carousel: 'Carousel' }[a.media_type]}, running ${cr.age} days. ${cr.angle ? `Angle: ${esc(cr.angle)}.` : ''}</p>
          <p class="basis">Ad ${k + 1} of ${order.length} in the tree's order. J and K step through ads.</p>
          <div class="jump" aria-label="Jump to">${[['days', 'Day by day'], ['set', 'Ad set first'], ['funnel', 'Funnel'], ['clicks', 'First vs last click'], ['orders', 'Orders'], ['changes', 'Changes']].map(([h, l]) => `<a href="#ad-${h}" data-jump="${h}">${l}</a>`).join('')}</div>
        </div></div>
      <div class="kstrip">
        ${kfig('Spend', figMoney(a.spend), `<span class="basis">${Math.round(a.spend / s.spend * 100)}% of its ad set</span>`)}
        ${kfig(mdl() ? "Meta's own sales" : 'Credited sales', figMoney(rev(a)), mdl() ? '' : `<span class="basis">Meta says ${money(a.platform_revenue)}</span>`)}
        ${kfig('ROAS', figRatio(r), `${bullet(rm.roas, { max: 5 })}<span class="basis">Meta goal 2.20x, ${r >= GOAL ? '+' : '-'}${Math.abs(r - GOAL).toFixed(2)} ${r >= GOAL ? 'over' : 'under'}</span>`)}
        ${kfig('Cost per sale', figMoney(cpa), `<span class="basis">Goal $35, ${money(Math.abs(cpa - GOAL_CPA))} ${cpa <= GOAL_CPA ? 'under, better' : 'over, worse'}</span>`)}
        ${kfig('Purchases', int(pur(a)), `<span class="basis">${money(a.spend / a.clicks)} per click</span>`)}
        ${kfig('CTR', `${(a.ctr * 100).toFixed(2)}<span class="pct">%</span>`, `<span class="basis">Hook ${pct1(cr.hook)}, hold ${pct1(cr.hold)}</span>`)}
      </div>
    </header>
    <div class="sheet-body"><div class="view">
      <h3 class="sv-title" id="ad-days">Day by day</h3>
      <div class="chart-host" id="ad-chart"></div>
      <p class="basis" style="margin-top:6px">${flat ? `ROAS held at ${dayRoas[0].toFixed(2)}x every day (credited sales rose in step with spend), so the strip shows cost per sale instead: ${money(Math.min(...cpas))} to ${money(Math.max(...cpas))} against the $35 goal.` : `ROAS each day is that day's credited sales / that day's spend. The 7 days add to ${money(a.spend)} spend and ${money(rev(a))} credited.`}</p>
      <h3 class="sv-title" id="ad-set">Ad set first: ${esc(s.name)}</h3>
      <p class="basis" style="margin-bottom:8px">Set ROAS ${ratio(rev(s) / s.spend)} vs the 2.20x Meta goal, ${money(s.spend)} spend. ${a.spend / s.spend > 0.5 ? `This ad is the set's anchor at ${Math.round(a.spend / s.spend * 100)}% of spend: it warms people the smaller ads convert. Replace it with a better opener; do not just switch it off.` : 'Read this ad against its set.'}</p>
      <div class="share" style="max-width:520px">${siblings.map((x, i) => `<i style="width:${x.spend / s.spend * 100}%;background:${i === 0 ? 'var(--p-meta)' : 'var(--spend-fill)'}"></i>`).join('')}</div>
      <table class="tbl" style="margin-top:12px"><thead><tr><th>Ad</th><th class="n">Spend</th><th class="n ph-x">Share of set</th><th class="n">ROAS</th><th class="n ph-x">Cost per sale</th><th class="n ph-x">Purchases</th></tr></thead><tbody>
        ${siblings.map((x, i) => `<tr class="click" data-sib="${x.id}" ${i === 0 ? 'style="background:var(--ember-50)"' : ''}><td><span class="cell-name"><span class="tthumb" style="width:40px;height:40px">${thumbArt(thumbSeed(x.id), false)}</span>${esc(x.name)}${i === 0 ? ' <span class="basis">this ad</span>' : ''}</span></td><td class="n">${money(x.spend)}</td><td class="n ph-x">${Math.round(x.spend / s.spend * 100)}%</td><td class="n">${ratio(rev(x) / x.spend)} ${mb(rev(x) / x.spend, GOAL, false, 5)}</td><td class="n ph-x">${money(x.spend / pur(x))}</td><td class="n ph-x">${int(pur(x))}</td></tr>`).join('')}
      </tbody><tfoot><tr><td>Ad set total</td><td class="n">${money(s.spend)}</td><td class="n ph-x">100%</td><td class="n">${ratio(rev(s) / s.spend)}</td><td class="n ph-x">${money(s.spend / pur(s))}</td><td class="n ph-x">${int(pur(s))}</td></tr></tfoot></table>
      <h3 class="sv-title" id="ad-funnel">Funnel</h3>
      <div class="funnel" style="grid-template-columns:repeat(5,1fr)">
        <div><span class="basis">Impressions</span><div class="fv-small fig-value">${int(a.impressions)}</div></div>
        <div><span class="basis">Clicks</span><div class="fv-small fig-value">${int(a.clicks)}</div><span class="basis">${(a.ctr * 100).toFixed(2)}% of impressions</span></div>
        <div><span class="basis">Add to cart</span><div class="fv-small fig-value">${int(a.atc)}</div><span class="basis">${pct1(a.atc / a.clicks)} of clicks</span></div>
        <div><span class="basis">Checkouts</span><div class="fv-small fig-value">${int(a.checkouts)}</div><span class="basis">${pct1(a.checkouts / a.atc)} of carts</span></div>
        <div><span class="basis">Purchases (TW)</span><div class="fv-small fig-value">${int(a.purchases)}</div><span class="basis">${pct1(a.purchases / a.checkouts)} of checkouts</span></div>
      </div>
      <h3 class="sv-title" id="ad-clicks">First vs last click</h3>
      <p class="basis" style="margin-bottom:8px">${cr.fc_rev && cr.lc_rev ? (cr.fc_rev / cr.lc_rev >= 1.2 ? `Opener: first click sales ${(cr.fc_rev / cr.lc_rev).toFixed(1)}x last click.` : cr.lc_rev / cr.fc_rev >= 1.2 ? `Closer: last click sales ${(cr.lc_rev / cr.fc_rev).toFixed(2)}x first click.` : 'Both: opens and closes about equally.') : ''}</p>
      <table class="tbl"><thead><tr><th></th><th class="n">Triple Whale first click</th><th class="n">Triple Whale last platform click</th><th class="n">${logo('meta')} Meta's own</th></tr></thead><tbody>
        <tr><td>Sales</td><td class="n">${money(cr.fc_rev)}</td><td class="n">${money(cr.lc_rev)}</td><td class="n">${money(a.platform_revenue)}</td></tr>
        <tr><td>ROAS</td><td class="n">${ratio(cr.fc_rev / a.spend)}</td><td class="n">${ratio(cr.lc_rev / a.spend)}</td><td class="n">${ratio(a.platform_revenue / a.spend)}</td></tr>
        <tr><td>Purchases</td><td class="n muted">n/a</td><td class="n">${int(a.purchases)}</td><td class="n">${int(a.platform_purchases)}</td></tr></tbody></table>
      <h3 class="sv-title" id="ad-orders">Orders behind it</h3>
      ${ords.length ? `<div class="sum-strip"><div><span class="basis">Orders and sum</span><div class="fv-small fig-value">${int(ords.length)}</div><span class="basis">${money(ords.reduce((x, o) => x + o.total, 0))} = credited sales</span></div>
          <div><span class="basis">New vs returning</span><div class="share" style="margin-top:10px"><i style="width:${ords.filter(o => o.new).length / ords.length * 100}%;background:var(--ahead)"></i><i class="hatch" style="width:${ords.filter(o => !o.new).length / ords.length * 100}%"></i></div><span class="basis">New ${ords.filter(o => o.new).length} | Returning ${ords.filter(o => !o.new).length}</span></div>
          <div><span class="basis">Days from click to order</span>${daysHist(ords)}</div></div>
        <p class="basis" style="margin-bottom:6px">All ${ords.length} orders. No names, emails, phones or addresses.</p>${ordersTable(ords.slice(0, 60))}${ords.length > 60 ? `<p class="basis" style="margin-top:6px">Showing the 60 newest of ${ords.length}. Totals cover all ${ords.length}.</p>` : ''}`
        : `<div class="empty-note">Order rows for this ad are not in the sample. Totals: ${int(pur(a))} purchases, ${money(rev(a))}.</div>`}
      <h3 class="sv-title" id="ad-changes">Changes on this ad, its set and campaign</h3>
      ${D.changes.filter(x => [a.id, s.id, c.id].includes(x.object_id)).map(x => `<div class="chg-row" style="grid-template-columns:76px 120px 1fr 1fr"><span class="muted">${short(x.date)}</span><span>${esc(x.actor)}</span><span class="what">${esc(x.object_name)}: ${esc(x.summary)}</span><span class="muted">Too soon to read</span></div>`).join('') || '<p class="basis">No changes in this window.</p>'}
    </div></div>
    <footer class="sheet-foot"><button class="btn" type="button" data-more-ad>${ic('dots', 16)}More actions</button><button class="btn quiet" type="button" data-act="ask">${ic('message-question', 16)}Ask about this ad</button><span class="basis" style="margin-left:auto">Thumbnails are sample creative.</span></footer>`;
  if (days) {
    const host = el.querySelector('#ad-chart');
    requestAnimationFrame(() => adsDaily(host, {
      id: 'ad-days-' + id, labels: days.map(d => `${wd(d.date)} ${d.date.slice(8)}`), spend: days.map(d => d.spend), sales: days.map(d => d.revenue), needed: days.map(d => d.spend * GOAL),
      ...(flat ? { roas: cpas, goal: GOAL_CPA, stripLabel: 'Cost per sale', stripGoalLabel: 'Goal $35', stripFmt: v => '$' + v.toFixed(2) } : { roas: dayRoas, goal: GOAL }),
      goalLabel: 'Meta goal 2.20x', pins: days.map(() => []), aria: `This ad by day: spend, credited sales, sales needed for the goal, and ${flat ? 'cost per sale (ROAS held flat)' : 'ROAS'}.`,
      tip: i => `<div class="tt">${short(days[i].date)}</div><div class="r"><span>Spend</span>$${int(days[i].spend)}</div><div class="r"><span>Credited</span>$${int(days[i].revenue)}</div><div class="r"><span>ROAS</span>${dayRoas[i].toFixed(2)}x</div><div class="r"><span>Purchases</span>${days[i].purchases}</div><div class="r"><span>Cost per sale</span>${moneyT(cpas[i])}</div>`,
      readout: i => `${short(days[i].date)}: spend $${int(days[i].spend)}, credited $${int(days[i].revenue)}`,
    }));
  }
  el.onclick = e => {
    const st = e.target.closest('[data-step]'); if (st && !st.disabled) { stepAd(el, entry, +st.dataset.step); return; }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'close') history.back();
    if (act === 'copy') { try { navigator.clipboard?.writeText(location.href); } catch {} toast('Link copied. It opens this ad.'); }
    if (act === 'ask') toast('Pin a day or a row first, then add a note. It goes to the bell for the team.');
    const j = e.target.closest('[data-jump]'); if (j) { e.preventDefault(); el.querySelector('#ad-' + j.dataset.jump)?.scrollIntoView({ behavior: reduced() || lastInput === 'key' ? 'auto' : 'smooth', block: 'start' }); }
    const sib = e.target.closest('[data-sib]'); if (sib && sib.dataset.sib !== id) { entry.id = sib.dataset.sib; registerSheetRender(el, entry); }
    if (e.target.closest('[data-more-ad]')) moreMenu(e.target.closest('[data-more-ad]'), id, () => { const m = $('#main'); if (m.querySelector('.tree-wrap')) { m.querySelector('.tree-wrap').innerHTML = treeTable(); } }, $('#main'));
  };
  el.onkeydown = e => {
    if (e.target.matches('input, select, textarea')) return;
    if (e.key === 'j' || e.key === 'J') stepAd(el, entry, 1);
    if (e.key === 'k' || e.key === 'K') stepAd(el, entry, -1);
  };
  if (entry.view === 'orders') requestAnimationFrame(() => el.querySelector('#ad-orders')?.scrollIntoView({ block: 'start' }));
  wireSwipe(el, entry);
});
function daysHist(ords) {
  const b = [0, 0, 0]; ords.forEach(o => { const d = Math.round((new Date(o.date) - new Date(o.click_date)) / 864e5); b[Math.min(2, d)]++; });
  const mx = Math.max(...b);
  return `<div style="display:flex;gap:8px;align-items:flex-end;height:36px;margin-top:6px">${b.map((v, i) => `<span style="display:grid;gap:2px;justify-items:center;font-size:11px;color:var(--muted)"><i style="display:block;width:22px;height:${v / mx * 24}px;background:var(--spend-fill);border-radius:2px 2px 0 0"></i>${i === 2 ? '2+' : i}d</span>`).join('')}</div>`;
}
const flatAdOrder = () => rowsFlatAll().map(a => a.id);
function rowsFlatAll() { return D.meta.campaigns.flatMap(c => c.adsets.flatMap(s => s.ads)); }
let registerSheetRender = () => {};
function stepAd(el, entry, dir) {
  const order = flatAdOrder(), k = order.indexOf(entry.id), n = order[k + dir];
  if (!n) return;
  entry.id = n;
  const body = el.querySelector('.sheet-body');
  const swap = () => { registerSheetRender(el, entry); el.querySelector('[data-sheet-title]')?.focus({ preventScroll: true }); };
  if (lastInput === 'key' || reduced()) swap();
  else { const h = el.querySelector('.sheet-head'); h.animate([{ transform: 'none' }, { transform: `translateX(${-dir * 24}px)`, opacity: 0.4 }], { duration: 120, easing: 'ease-out' }).onfinish = () => { swap(); el.querySelector('.sheet-head').animate([{ transform: `translateX(${dir * 24}px)`, opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }); }; }
  const q = new URLSearchParams(location.search); q.set('sheet', q.get('sheet').replace(/ad:[\w]+/, 'ad:' + n)); history.replaceState(null, '', location.pathname + '?' + q);
  say(`${adById(n).name}`);
}
function wireSwipe(el, entry) {
  const z = el.querySelector('[data-swipe]'); if (!z) return;
  z.style.touchAction = 'pan-y';
  z.onpointerdown = e => {
    if (e.pointerType === 'mouse' || e.target.closest('a,button')) return;
    const x0 = e.clientX, w = z.offsetWidth; let dx = 0, last = x0, t = performance.now(), v = 0, active = false;
    const mv = ev => {
      dx = ev.clientX - x0;
      if (!active && Math.abs(dx) > 8) { active = true; z.setPointerCapture(e.pointerId); }
      if (!active) return;
      z.style.transform = `translateX(${dx}px)`;
      const now = performance.now(); v = (ev.clientX - last) / Math.max(1, now - t); last = ev.clientX; t = now;
    };
    const up = () => {
      z.removeEventListener('pointermove', mv); z.removeEventListener('pointerup', up); z.removeEventListener('pointercancel', up);
      if (active && (Math.abs(dx) > w * 0.3 || Math.abs(v) > 0.11)) { z.style.transition = 'transform 240ms cubic-bezier(0.23, 1, 0.32, 1)'; z.style.transform = `translateX(${dx > 0 ? w : -w}px)`; setTimeout(() => stepAd(el, entry, dx > 0 ? -1 : 1), 240); }
      else { z.style.transition = 'transform 200ms cubic-bezier(0.23, 1, 0.32, 1)'; z.style.transform = ''; setTimeout(() => { z.style.transition = ''; }, 210); }
    };
    z.addEventListener('pointermove', mv); z.addEventListener('pointerup', up); z.addEventListener('pointercancel', up);
  };
}

/* the scope sheet for a campaign or ad set (Enter on its row) */
registerSheet('row', (el, id) => {
  const n = findNode(id); const o = n.o;
  const kids = n.level === 'campaign' ? o.adsets : o.ads;
  const lead = isLead(n.camp);
  el.innerHTML = `<div class="handle" aria-hidden="true"></div><header class="sheet-head"><div class="sh-r1"><h2 class="t" data-sheet-title id="row-${id}">${logo('meta', 16)} ${esc(o.name)}</h2><div class="acts"><button class="icon-btn" type="button" data-x aria-label="Close">${ic('x', 20)}</button></div></div>
    <div class="sh-r2"><span class="fig-value fv-sheet" data-fig-target>${figMoney(o.spend)}</span><span class="was">spend, ${lead ? `${money(o.spend / o.leads)} per lead` : `${ratio(rev(o) / o.spend)} ROAS`}</span></div>
    ${lead ? '' : `<div class="sh-r3">${bullet({ cur: rev(o) / o.spend, goal: { value: GOAL } }, { width: 400, max: 5 })}<span class="gap-line">Meta goal 2.20x, ${rev(o) / o.spend >= GOAL ? '+' : '-'}${Math.abs(rev(o) / o.spend - GOAL).toFixed(2)} ${rev(o) / o.spend >= GOAL ? 'over' : 'under'}</span></div>`}</header>
    <div class="sheet-body"><div class="view"><p class="sv-title">Breakdown</p><table class="tbl"><thead><tr><th>${n.level === 'campaign' ? 'Ad set' : 'Ad'}</th><th class="n">Spend</th><th class="n">Credited</th><th class="n">ROAS</th></tr></thead><tbody>
      ${kids.map(k => `<tr><td>${esc(k.name)}</td><td class="n">${money(k.spend)}</td><td class="n">${money(rev(k))}</td><td class="n">${lead ? 'n/a' : ratio(rev(k) / k.spend)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td>Total</td><td class="n">${money(o.spend)}</td><td class="n">${money(rev(o))}</td><td class="n">= header</td></tr></tfoot></table>
      <div class="empty-note" style="margin-top:16px">Bars, Comparison and Orders for one ${n.level === 'adset' ? 'ad set' : 'campaign'} need its daily read, which the sample does not store.</div></div></div>`;
  el.onclick = e => { if (e.target.closest('[data-x]')) history.back(); };
});
/* re-render helper for stepping inside the ad sheet */
registerSheetRender = (el, entry) => rerenderSheet(entry);
