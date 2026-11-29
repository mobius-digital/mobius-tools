/* Home: the board (day panel, month pace, tiles; move, resize, add, remove) and the quiet column of sections that add up. */
import { D, state, ic, esc, logo, logos, money, ratio, int, pct1, short, wd, compactMoney, toast, say, pop, closePop, openSheet, registerSheet,
  reduced, isPhone, lastInput, $, $$, figMoney, figRatio, delta, count, writeScope } from './core.js';
import { dayPanel, spark, pinKind } from './charts.js';
import { figure, metric, hourSlots, mb, win, defAttrs } from './metric.js';

/* ---------------- layout ---------------- */
const SZ = { S: [3, 1], M: [3, 2], L: [6, 2], XL: [9, 5], XLW: [12, 5], P: [3, 5], PW: [4, 5] };
const ALLOWED = { day: ['XL', 'XLW'], pace: ['P', 'PW'], metric: ['S', 'M', 'L'], custom: ['S', 'M'] };
const SIZE_NAME = { S: 'S', M: 'M', L: 'L', XL: 'Large', XLW: 'Full', P: 'Narrow', PW: 'Wide' };
const DEFAULT = [{ k: 'day', size: 'XL' }, { k: 'pace', size: 'P' }, { k: 'cac', size: 'S' }, { k: 'amer', size: 'S' }, { k: 'orders', size: 'S' }, { k: 'aov', size: 'S' }];
const KEY = 'cv-home-tiles:sam:brand_northlake_golf';
const kindOf = t => t.k === 'day' ? 'day' : t.k === 'pace' ? 'pace' : t.k.startsWith('custom') ? 'custom' : 'metric';
let layout = load(), snapshot = null, editing = false, dirty = false;
function load() { try { const v = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(v) && v.length) return v; } catch {} return DEFAULT.map(x => ({ ...x })); }
function save() { try { localStorage.setItem(KEY, JSON.stringify(layout)); } catch {} }
const tname = t => t.k === 'day' ? 'Day panel' : t.k === 'pace' ? 'Month pace' : t.name || metric(t.k).name;
let runMode = (() => { try { return localStorage.getItem('cv-run') === '1'; } catch { return false; } })();
let showTable = false;
let cleanups = [];

export function renderHome(main) {
  cleanups.forEach(f => f()); cleanups = [];
  main.innerHTML = `
    <div style="display:flex;align-items:center;gap:8px"><h1 class="page-h1">Home</h1><button class="btn quiet hide-desk" type="button" id="arrangebtn" style="margin-left:auto;display:none">${ic('layout-grid', 16)}Arrange</button></div>
    <div class="board" id="board" aria-label="Your numbers">${layout.map(tileHtml).join('')}<div class="ph" aria-hidden="true"></div><div class="rz-outline" aria-hidden="true"></div></div>
    ${sections()}
    <div class="editbar" role="toolbar" aria-label="Customize Home">
      <span class="lbl hide-phone">Drag a tile by its handle. Corner to resize. Space to pick up with the keyboard.</span>
      <button class="btn" type="button" data-ed="add">${ic('plus', 16)}Add tile</button>
      <button class="btn quiet" type="button" data-ed="reset">Reset to default</button>
      <button class="btn quiet" type="button" data-ed="cancel">Cancel</button>
      <button class="btn primary" type="button" data-ed="done">Done</button>
    </div>`;
  if (isPhone()) $('#arrangebtn').style.display = 'inline-flex';
  $$('.tile', main).forEach(mountTile);
  wireSections(main);
  $('#customizebtn')?.addEventListener('click', () => editing ? exitEdit(true) : enterEdit());
  $('#arrangebtn').onclick = e => openSheet('arrange', 'home', { from: e.currentTarget });
  main.querySelector('.editbar').addEventListener('click', onEditbar);
  if (editing) { editing = false; enterEdit(true); }
}

function tileHtml(t, i) {
  const [c, r] = SZ[t.size];
  const kind = kindOf(t);
  return `<div class="tile sz-${t.size} k-${kind}" data-idx="${i}" data-k="${t.k}" style="grid-column:span ${c};grid-row:span ${r}">${tileInner(t)}${toolsHtml(t)}</div>`;
}
function toolsHtml(t) {
  const sizes = ALLOWED[kindOf(t)];
  return `<div class="tile-tools">
    <button class="t-grip" type="button" aria-label="Move ${esc(tname(t))}. Space to pick up, arrows to move, Shift and arrows to resize." aria-roledescription="draggable tile">${ic('grip-vertical', 18)}</button>
    <div class="t-size"><div class="seg sm" role="group" aria-label="Size">${sizes.map(s => `<button type="button" data-size="${s}" aria-pressed="${t.size === s}">${SIZE_NAME[s]}</button>`).join('')}</div></div>
    <button class="t-rm" type="button" aria-label="Remove ${esc(tname(t))}">${ic('x', 16)}</button>
    <div class="t-resize" aria-hidden="true"><i></i></div></div>`;
}
function tileInner(t) {
  const kind = kindOf(t);
  if (kind === 'day') return dayTile();
  if (kind === 'pace') return paceTile();
  if (kind === 'custom') return customTile(t);
  const m = metric(t.k);
  let sp = '';
  if (t.size !== 'S' && m.series && state.range !== 'today') {
    const color = m.unit === 'ratio' ? 'var(--ink)' : t.k.startsWith('meta') ? 'var(--p-meta)' : 'var(--store-cap)';
    sp = spark(m.series, state.cmp === 'prev' ? m.prevSeries : null, { h: t.size === 'L' ? 64 : 40, color, ends: t.size === 'L' ? [`Nov 21`, `Nov 27`] : null });
  }
  return figure(t.k, 'tile', { sparkHtml: sp });
}
function customTile(t) {
  const a = metric(t.a), b = metric(t.b);
  const v = a.cur == null || b.cur == null ? null : t.op === '/' ? a.cur / b.cur : t.op === '-' ? a.cur - b.cur : t.op === '+' ? a.cur + b.cur : a.cur * b.cur;
  const val = v == null ? '<span class="muted" style="font-size:16px">Not in today\'s read</span>' : t.unit === 'ratio' ? figRatio(v) : t.unit === 'count' ? int(v) : figMoney(v);
  return `<div class="fig" style="cursor:default"><span class="fig-label">${ic('adjustments-horizontal', 14)}<span>${esc(t.name)}</span></span><span class="fig-value fv-tile">${val}</span>
    <span class="basis">${esc(a.name)} ${t.op === '*' ? '×' : t.op} ${esc(b.name)}. <button class="link-btn" type="button" data-open="metric:${t.a}" style="min-height:0">Open ${esc(a.name)}</button></span></div>`;
}

/* ---- day panel tile ---- */
function dayTile() {
  const r = state.range;
  const w = win();
  const share = r === '7d' ? (() => {
    const t = D.t; const p = [[t.meta_spend, 'var(--p-meta)', 'Meta', logo('meta')], [t.google_spend, 'var(--p-google)', 'Google', logo('google')], [t.ad_expense, null, 'Extra', ic('receipt', 12)]];
    return `<span class="share" style="margin-top:6px;max-width:220px" aria-label="Meta 79.2%, Google 19.2%, extra ad costs 1.6%">${p.map(([v, c]) => `<i style="width:${v / t.spend * 100}%;${c ? `background:${c}` : ''}" class="${c ? '' : 'hatch-n'}"></i>`).join('')}</span>`;
  })() : '';
  const mer = metric('store_mer');
  const merExtra = `<span class="basis">${money(r === 'today' ? D.live.today.sales : r === 'yday' ? D.rows[6].sales : D.t.sales)} / ${money(r === 'today' ? D.live.today.spend : r === 'yday' ? D.rows[6].spend : D.t.spend)}</span>`;
  /* the chart picks its own window: hour by hour for any one day (stepper), or day by day for the last 7 */
  const dayName = r === 'today' ? 'Sat Nov 28' : 'Fri Nov 27';
  const head = r === '7d' ? (runMode ? 'Nov 21 to 27, running total' : 'Nov 21 to 27') : `${dayName}${r === 'today' ? '<span class="hide-phone">, so far</span>' : ''}`;
  const stepper = r === '7d' ? `<h2 class="h3">${head}</h2>`
    : `<div class="daystep" role="group" aria-label="Day shown by hour">
        <button class="step-btn" type="button" data-range-go="yday" ${r === 'yday' ? 'disabled title="Hours before Fri Nov 27 are not in the sample"' : ''} aria-label="Previous day">${ic('chevron-left', 18)}</button>
        <h2 class="h3" aria-live="polite">${head}</h2>
        <button class="step-btn" type="button" data-range-go="today" ${r === 'today' ? 'disabled title="Today is the latest day"' : ''} aria-label="Next day">${ic('chevron-right', 18)}</button></div>`;
  return `<div class="dp">
    <div class="dp-figs">${figure('store_sales', 'hero')}${figure('ad_spend', 'hero', { extra: share })}${figure('store_mer', 'hero', { withBullet: true, extra: merExtra })}${figure('new_customers', 'hero')}</div>
    <div class="dp-body">
      <div class="dp-head">
        <div class="seg sm" role="group" aria-label="Chart window"><button type="button" data-range-go="today" aria-pressed="${r !== '7d'}">By hour</button><button type="button" data-range-go="7d" aria-pressed="${r === '7d'}">By day</button></div>
        ${stepper}<span class="meta-line hide-phone">${r === 'today' ? 'Through 12:02 PM. Hours not reached are blank.' : r === '7d' ? 'Outlines are Nov 14 to 20, lined up by weekday' : ''}</span>
        <div class="right">${r !== 'yday' ? `<div class="seg sm" role="group" aria-label="Chart form"><button type="button" data-run="0" aria-pressed="${!runMode}">Bars</button><button type="button" data-run="1" aria-pressed="${runMode}">Running total</button></div>` : ''}
        <button class="btn quiet sm-btn" type="button" data-table aria-pressed="${showTable}">${ic(showTable ? 'chart-bar' : 'table', 16)}${showTable ? 'Chart' : 'Table'}</button></div></div>
      <div class="chart-host ${showTable ? 'show-table' : ''}" id="daychart"></div>
      <p class="foot">${r === 'today' ? `Spend by hour is Meta. Google reports by day, so its spend is spread evenly across the hours so far. Sales by hour: Triple Whale.` : r === '7d' ? `MER for the whole window is ${ratio(D.t.mer)}: total sales / total spend, not the average of days. Spend on Fri: Meta $3,900, Google $900, extra $400.` : ''}</p>
    </div></div>`;
}
function daySlots() {
  const rows = D.rows, prev = D.prevRows;
  const slots = rows.map((x, i) => ({
    label: `${wd(x.date)} ${short(x.date)}`, tick: `${wd(x.date)} ${x.date.slice(8)}`, sales: x.sales, cmp: state.cmp === 'prev' ? prev[i].sales : null, spend: x.spend, mer: x.mer,
    parts: [{ v: x.meta_spend, cls: 'ch-spend' }, { v: x.google_spend, cls: 'ch-hatch-spend' }, { v: x.ad_expense, cls: 'ch-hatch-spend' }],
    weekend: [0, 6].includes(new Date(x.date + 'T12:00').getDay()), pins: D.changes.filter(c => c.date === x.date), date: x.date,
  }));
  return {
    id: 'home-day', mode: 'day', slots, tall: true, running: runMode, windowMer: D.t.mer,
    goalSteps: [{ from: 0, value: 2.5, label: 'Store MER goal 2.50x' }, { from: 5, value: 2.6, label: 'Sale plan 2.60x' }],
    aria: 'Store sales, MER and ad spend by day, Nov 21 to 27. Use left and right arrows to read each day.',
    tip: i => { const s = slots[i], p = prev[i]; return `<div class="tt">${s.label}</div><div class="r"><span>Store sales</span>$${int(s.sales)}</div><div class="r"><span>Ad spend</span>$${int(s.spend)}</div><div class="r"><span>Meta / Google / extra</span>$${int(s.parts[0].v)} / $${int(s.parts[1].v)} / $${int(s.parts[2].v)}</div><div class="r"><span>MER</span>${s.mer.toFixed(2)}x</div>${s.pins.length ? `<div class="r"><span>Change</span>${esc(s.pins[0].summary)}</div>` : ''}<hr><div class="r"><span>${wd(p.date)} ${short(p.date)}</span>$${int(p.sales)}, ${p.mer.toFixed(2)}x</div>`; },
    readout: i => { const s = slots[i]; return `${s.label}: sales $${int(s.sales)}, spend $${int(s.spend)}, MER ${s.mer.toFixed(2)}x`; },
    onPin: (i, el) => openSheet('change', slots[i].pins[0].id, { from: el }),
  };
}
function dayTable(o) {
  return `<div class="chart-table"><table class="tbl"><thead><tr><th>${o.mode === 'hour' ? 'Hour' : 'Day'}</th><th class="n">Sales</th>${o.mode === 'day' ? '<th class="n">Then</th>' : ''}<th class="n">Ad spend</th><th class="n">MER${o.mode === 'hour' ? ' so far' : ''}</th></tr></thead><tbody>
    ${o.slots.filter(s => s.sales != null).map(s => `<tr><td>${s.label}${s.partial ? ', so far' : ''}</td><td class="n">${money(s.sales)}</td>${o.mode === 'day' ? `<td class="n muted">${s.cmp == null ? 'n/a' : money(s.cmp)}</td>` : ''}<td class="n">${money(s.spend)}</td><td class="n">${s.mer.toFixed(2)}x</td></tr>`).join('')}</tbody></table></div>`;
}

/* ---- month pace ---- */
function paceTile() {
  const mtd = D.mtd, plan = D.plan;
  const avg = D.t.sales / 7, left = 3, proj = mtd.sales + avg * left, needs = (plan.sales - mtd.sales) / left;
  const spProj = mtd.spend + D.t.spend / 7 * left;
  const row = (label, cur, of, projV, fmt) => {
    const mx = Math.max(of, projV) * 1.08;
    return `<div class="pace-row"><div class="top"><b>${label}</b><span class="fv-small fig-value">${fmt(cur)}</span></div>
      <div class="pace-bar" aria-hidden="true"><div class="trk"></div><div class="val" style="width:${cur / mx * 100}%"></div><span class="notch" style="left:${of * 0.9 / mx * 100}%"></span><span class="proj" style="left:${projV / mx * 100}%"></span><span class="plan" style="left:${of / mx * 100}%"></span></div>
      <span class="basis">of ${fmt(of)} plan, ${pct1(cur / of)}</span></div>`;
  };
  const saleSoFar = state.range === 'today' ? 14900 + 18400 + D.live.today.sales : 14900 + 18400;
  return `<div class="pace">
    <div><h2 class="h3">November pace</h2><p class="basis">Through Nov 27, day 27 of 30</p></div>
    ${row('Sales', mtd.sales, plan.sales, proj, v => money(v))}
    ${row('Spend', mtd.spend, plan.spend, spProj, v => money(v))}
    <div class="pace-row"><div class="top"><b>MER</b><span class="fv-small fig-value">${ratio(mtd.mer)}</span></div><span class="basis">The plan implies ${ratio(plan.sales / plan.spend)}; it is not a set goal. Store MER goal 2.50x, sale plan 2.60x.</span></div>
    <div class="pace-key" aria-hidden="true"><span><i style="width:2px;height:10px;background:var(--ink);display:inline-block"></i>plan</span><span><i class="notch" style="position:static;display:inline-block;border-left:4px solid transparent;border-right:4px solid transparent;border-top:5px solid var(--ink-2)"></i>where Nov 27 should be</span><span><i style="width:8px;height:8px;border-radius:50%;box-shadow:inset 0 0 0 2px var(--ink-2);display:inline-block"></i>at the last 7 days' pace</span></div>
    <p>Needs ${money(needs)} a day for the 3 days left. Last 7 days averaged ${money(avg)}. At that pace November ends near ${money(Math.round(proj / 100) * 100)} (estimate).</p>
    <div class="sale"><b class="h3" style="font-size:14px">Sale: BFCM, Nov 26 to 30</b>
      <div class="pace-bar" aria-hidden="true"><div class="trk"></div><div class="val" style="width:${saleSoFar / 120000 * 100}%"></div></div>
      <p>${money(saleSoFar)} of ${money(120000)} ${state.range === 'today' ? 'so far' : 'by Nov 27'} (${pct1(saleSoFar / 120000)}), day ${state.range === 'today' ? '3 of 5' : '2 of 5 done'}.</p></div>
  </div>`;
}

function mountTile(el) {
  const t = layout[+el.dataset.idx];
  if (t.k === 'day') {
    const host = el.querySelector('#daychart');
    if (state.range === 'yday') { host.innerHTML = `<div class="empty-note" style="margin-top:12px">Hours for Fri Nov 27 are not stored in the sample, so there is no hourly chart for that day. The day itself: ${money(D.rows[6].sales)} sales, ${money(D.rows[6].spend)} spend, ${ratio(D.rows[6].mer)} MER. <button class="link-btn" type="button" data-range-go="today">Back to today by hour</button></div>`; }
    else {
      const o = state.range === 'today' ? { ...hourSlots('home-hour'), running: runMode } : daySlots();
      if (state.range === 'today' && runMode) o.cmpMissing = '';
      host.insertAdjacentHTML('beforeend', '');
      const chartWrap = document.createElement('div'); chartWrap.className = 'chart-svg-wrap'; host.append(chartWrap);
      host.insertAdjacentHTML('beforeend', dayTable(o));
      cleanups.push(dayPanel(chartWrap, o));
      if (state.range === 'today' && runMode) host.insertAdjacentHTML('afterend', `<p class="basis">At this pace today ends near ${money(Math.round(D.live.today.sales / 13 * 24 / 100) * 100)} (estimate, straight line from the hours so far). Yesterday's hours are not stored, so there is no compare line.</p>`);
    }
    el.querySelectorAll('[data-run]').forEach(b => b.onclick = () => { runMode = b.dataset.run === '1'; try { localStorage.setItem('cv-run', runMode ? '1' : '0'); } catch {} rerenderTile(el); });
    el.querySelector('[data-table]').onclick = () => { showTable = !showTable; rerenderTile(el); };
    el.querySelectorAll('[data-range-go]').forEach(b => b.addEventListener('click', () => { if (b.disabled) return; state.range = b.dataset.rangeGo; writeScope(); window.__cv.rerender(); say(`Window: ${win().label}`); }));
  }
  wireTileTools(el);
}
function rerenderTile(el) {
  const i = +el.dataset.idx, t = layout[i];
  const fresh = document.createElement('div'); fresh.innerHTML = tileHtml(t, i);
  const n = fresh.firstElementChild; el.replaceWith(n); mountTile(n);
}

/* ---------------- sections below the board ---------------- */
function sections() {
  const today = state.range !== '7d';   // a one-day read: the sections below fall back to the last 7 days and say so
  return `${sourcesSection(today)}${bandsSection(today)}
    <div class="cols-2">${storeSection(today)}${emailSection(today)}</div>
    <div class="cols-2b">${bestAdsSection(today)}${comingSection()}</div>
    ${changesSection()}`;
}
const notToday = '<span class="muted">Not read for today yet</span>';
/* the live read carries totals only, so these sections read the last 7 days and carry the window in their head */
const fbChip = fb => fb ? `<span class="win-chip" title="${state.range === 'today' ? "Today's live read carries totals only" : 'The sample stores these for the 7-day window only'}">${ic('calendar', 14)}Last 7 days, Nov 21 to 27</span>` : '';
function sourcesSection(today) {
  const t = D.t, mc = D.meta.cur, g = D.google.cur;
  const metaSales = state.model === 'meta' ? mc.platform_revenue : mc.revenue;
  const spendBar = [[t.meta_spend, 'var(--p-meta)', 'meta', 'Meta'], [t.google_spend, 'var(--p-google)', 'google', 'Google'], [t.ad_expense, '', '', 'Extra ad costs']];
  const salesBar = [[metaSales, 'var(--p-meta)', 'meta', 'Meta'], [g.revenue, 'var(--p-google)', 'google', 'Google'], [9800, 'var(--p-email)', '', 'Email and SMS'], [t.sales - mc.revenue - g.revenue - 9800, '', '', 'Direct, organic and not credited']];
  const bar = (parts, total) => `<div class="share">${parts.map(([v, c]) => `<i style="width:${v / total * 100}%;${c ? `background:${c}` : ''}" class="${c ? '' : 'hatch'}"></i>`).join('')}</div>
    <div class="share-legend">${parts.map(([v, c, lg, n]) => `<span>${lg ? logo(lg, 12) : `<span class="sw ${c ? '' : 'hatch'}" style="${c ? `background:${c}` : ''}"></span>`}${n} ${pct1(v / total)}</span>`).join('')}</div>`;
  const rows = [
    ['meta', 'Meta', t.meta_spend, metaSales, `${ratio(metaSales / mc.spend)} ${mb(metaSales / mc.spend, 2.2)}`, 330, money(mc.spend / 330), `Meta says ${money(mc.platform_revenue)}`, true],
    ['google', 'Google', t.google_spend, g.revenue, `${ratio(g.roas)} <span class="basis">No Google goal set</span>`, 96, money(t.google_spend / 96), `Google says ${money(g.platform_revenue)}`, true],
    ['', 'Email and SMS', 0, 9800, '<span class="muted">n/a</span>', 18, '<span class="muted">n/a</span>', "Klaviyo's own count", false],
    ['', 'Extra ad costs', t.ad_expense, null, '', null, '', '', false],
    ['', 'Direct, organic and not credited', null, t.sales - mc.revenue - g.revenue - 9800, '', 184, '', '', false],
  ];
  const sharePct = (v, tot) => v == null ? '' : pct1(v / tot);
  return `<section class="surface section" aria-labelledby="h-src">
    <div class="sec-head"><h2 id="h-src">Sources that add up</h2>${fbChip(today)}<span class="meta">${state.model === 'meta' ? "Meta row uses Meta's own count, so rows no longer add to store sales" : 'Credited by Triple Whale, last platform click'}</span><a class="open" href="ads.html">Open in Ads ${ic('chevron-right', 16)}</a></div>
    <div class="src-bars"><div><div class="lab">Ad spend by source</div>${bar(spendBar, t.spend)}</div><div><div class="lab">Store sales by source</div>${bar(salesBar, t.sales)}</div></div>
    <div style="overflow:auto" role="region" tabindex="0" aria-label="Sources table"><table class="tbl ph-stack" style="min-width:0">
      <thead><tr><th>Source</th><th class="n">Spend</th><th class="n ph-x">Share</th><th class="n">Credited sales</th><th class="n ph-x">Share</th><th class="ph-x">ROAS vs goal</th><th class="n ph-x">New customers</th><th class="n ph-x">Cost per new</th><th class="ph-x">Platform says</th></tr></thead>
      <tbody>${rows.map(([lg, n, sp, sa, ro, nc, cpn, ps, chev], i) => `<tr ${i === 4 ? 'style="background-image:repeating-linear-gradient(45deg,transparent 0 6px,color-mix(in srgb,var(--line) 60%,transparent) 6px 7px)"' : ''}>
        <td><span class="cell-name">${chev && lg === 'meta' ? `<button class="chev" type="button" data-src-tog aria-expanded="false" aria-label="Show Meta campaigns">${ic('chevron-right', 16)}</button>` : '<span style="width:24px;flex:none"></span>'}${lg ? logo(lg) : i === 3 ? ic('receipt', 14) : i === 2 ? ic('mail', 14) : ''}${n}</span></td>
        <td class="n">${sp == null ? '' : money(sp)}</td><td class="n ph-x">${sp ? sharePct(sp, t.spend) : sp === 0 ? 'n/a' : ''}</td><td class="n">${sa == null ? 'n/a' : money(sa)}</td><td class="n ph-x">${sharePct(sa, t.sales)}</td>
        <td class="ph-x">${ro}</td><td class="n ph-x">${nc ?? ''}</td><td class="n ph-x">${cpn}</td><td class="ph-x muted">${ps}</td></tr>
        ${lg === 'meta' ? D.meta.campaigns.map(c => `<tr class="kid-src" hidden><td style="padding-left:56px">${esc(c.name)}${c.objective === 'OUTCOME_LEADS' ? ' <span class="basis">lead spend</span>' : ''}</td><td class="n">${money(c.spend)}</td><td class="ph-x"></td><td class="n">${money(state.model === 'meta' ? c.platform_revenue : c.revenue)}</td><td colspan="5" class="ph-x"></td></tr>`).join('') + `<tr class="kid-src" hidden><td style="padding-left:56px" class="muted">Not matched to a campaign</td><td class="n muted">$0</td><td class="ph-x"></td><td class="n muted">${money(D.meta.cur.revenue - D.meta.campaigns.reduce((a, c) => a + c.revenue, 0))}</td><td colspan="5" class="ph-x"></td></tr>` : ''}`).join('')}</tbody>
      <tfoot><tr><td>Total<span class="sub2">= Ad spend, = Store sales</span></td><td class="n">${money(t.spend)}</td><td class="n ph-x">100%</td><td class="n">${money(state.model === 'meta' ? t.sales - mc.revenue + mc.platform_revenue : t.sales)}</td><td class="n ph-x">${state.model === 'meta' ? '' : '100%'}</td><td class="ph-x">MER ${ratio(t.mer)}</td><td class="n ph-x">${int(t.new_orders)}</td><td class="n ph-x">${money(t.cac)}</td><td class="ph-x">${state.model === 'meta' ? '<span class="warn">Rows overlap: platform counts</span>' : `<span class="check-line">${ic('check', 16)}Adds up${today ? ' for Nov 21 to 27' : ''}</span>`}</td></tr></tfoot>
    </table></div></section>`;
}
function bandsSection(today) {
  const mc = D.meta.cur, mp = D.meta.prev, g = D.google.cur, gp = D.google.prev;
  const ms = D.meta.series, gs = D.google.series;
  const cell = (label, val, dl, sp, cls = '') => `<div class="${cls}"><span class="cl">${label}</span><span class="fv-small fig-value">${val}</span>${dl}${sp || ''}</div>`;
  const sp = (vals, prev, color) => spark(vals, state.cmp === 'prev' ? prev : null, { h: 20, color });
  const metaSales = state.model === 'meta' ? mc.platform_revenue : mc.revenue, metaSalesP = state.model === 'meta' ? mp.platform_revenue : mp.revenue;
  return `<section class="surface section" aria-labelledby="h-bands"><div class="sec-head"><h2 id="h-bands">Ad platforms</h2>${fbChip(today)}<span class="meta">Credited sales: Triple Whale. Spend and delivery: each platform.</span><a class="open" href="ads.html">Open in Ads ${ic('chevron-right', 16)}</a></div>
    <div class="bands">
      <div class="band"><div class="who">${logo('meta', 18)}Meta</div>
        ${cell('Spend', figMoney(mc.spend), `${delta(mc.spend, mp.spend, { basis: '' })}<span class="basis">incl. ${money(mc.lead_spend)} lead spend</span>`, sp(ms.map(s => s.spend), D.meta.prev_series.map(s => s.spend), 'var(--p-meta)'))}
        ${cell('Credited sales', figMoney(metaSales), delta(metaSales, metaSalesP), sp(ms.map(s => s.revenue), D.meta.prev_series.map(s => s.revenue), 'var(--p-meta)'))}
        ${cell('ROAS', figRatio(metaSales / mc.spend), `<span class="basis" style="display:flex;gap:6px;align-items:center">${mb(metaSales / mc.spend, 2.2)} vs 2.20x goal</span>`, '')}
        ${cell('Cost per sale', figMoney(mc.cpa), `<span class="basis bad" style="color:var(--ink-2)">Goal $35, ${money(mc.cpa - 35)} over, worse</span>`, '')}
        ${cell('CPM', figMoney(mc.cpm), delta(mc.cpm, mp.cpm, { cost: true }), '', 'x')}
        ${cell('CTR', `${(mc.ctr * 100).toFixed(2)}<span class="pct">%</span>`, delta(mc.ctr, mp.ctr, { kind: 'pts' }), '', 'x')}
        ${cell('Frequency', mc.frequency.toFixed(1), `<span class="delta">${ic('minus', 14)}flat</span>`, '', 'x')}
      </div>
      <div class="band"><div class="who">${logo('google', 18)}Google</div>
        ${cell('Spend', figMoney(g.spend), delta(g.spend, gp.spend), sp(gs.map(s => s.spend), null, 'var(--p-google)'))}
        ${cell('Credited sales', figMoney(g.revenue), delta(g.revenue, gp.revenue), sp(gs.map(s => s.revenue), null, 'var(--p-google)'))}
        ${cell('ROAS', figRatio(g.roas), '<span class="basis">No Google goal set. <a class="link-btn" href="#" data-soon style="min-height:0">Set a goal</a></span>', '')}
        ${cell('Cost per sale', figMoney(g.cpa), delta(g.cpa, gp.cpa, { cost: true }), '')}
        ${cell('Clicks', int(g.clicks), delta(g.clicks, gp.clicks), '', 'x')}
        ${cell('CPC', figMoney(g.cpc), delta(g.cpc, gp.cpc, { cost: true }), '', 'x')}
        <div class="x"></div>
      </div>
      <div class="band off"><div class="who" style="padding-left:16px">${logo('tiktok', 18)}TikTok</div><div class="muted">Not connected. No numbers are shown, and nothing is counted as zero.</div><div><button class="btn" type="button" data-soon>Connect</button></div></div>
    </div></section>`;
}
function storeSection(today) {
  const c = D.store.cur, p = D.store.prev;
  const mx = c.gross;
  const lr = (l, v, pv, neg, strong) => `<tr${strong ? ' style="font-weight:560"' : ''}><td>${l}</td><td class="n">${money(v, { sign: !strong && !neg && l !== 'Gross sales' })}</td><td class="bar ph-x"><div class="lbar"><i class="${neg ? 'neg' : ''}" style="width:${Math.abs(v) / mx * 100}%"></i></div></td><td class="n muted ph-x">${money(pv)}</td><td class="n">${money(v - pv, { sign: true })}</td></tr>`;
  const prods = [...c.products ?? D.store.products, { title: 'Other products', revenue: c.revenue - D.store.products.reduce((a, x) => a + x.revenue, 0) }];
  return `<section class="surface section" aria-labelledby="h-store"><div class="sec-head"><h2 id="h-store">${logo('shopify', 16)} Store</h2>${fbChip(today)}<span class="meta">Shopify. Website only; Amazon ${money(c.amazon.sales)} not in the total.</span></div>
    ${state.range === 'today' ? `<p class="today-line">Today so far: ${int(D.live.today.orders)} orders, ${money(D.live.today.sales)}, AOV ${money(D.live.today.sales / D.live.today.orders)}. The ladder, funnel and products below are the last 7 days.</p>` : ''}
    <table class="tbl ladder ph-stack"><thead><tr><th>Gross to net</th><th class="n">Now</th><th class="ph-x"></th><th class="n ph-x">Then</th><th class="n">Change</th></tr></thead><tbody>
      ${lr('Gross sales', c.gross, p.gross)}${lr('Discounts', -c.discounts, -p.discounts, true)}${lr('Returns', -c.returns, -p.returns, true)}${lr('Shipping', c.shipping, p.shipping)}${lr('= Store sales', c.revenue, p.revenue, false, true)}</tbody></table>
    <div class="funnel">
      <div><span class="basis">Sessions</span><div class="fv-small fig-value">${int(c.sessions)}</div></div>
      <div><span class="basis">Add to carts</span><div class="fv-small fig-value">${int(c.carts)}</div><span class="basis">${pct1(c.carts / c.sessions)} of sessions</span></div>
      <div><span class="basis">Orders</span><div class="fv-small fig-value">${int(c.orders)}</div><span class="basis">${pct1(c.orders / c.carts)} of carts. Conversion ${(c.conversion * 100).toFixed(2)}% vs ${(p.conversion * 100).toFixed(2)}%</span></div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:20px" class="store-split">
      <div><p class="sv-title" style="margin-top:0">New and returning</p><div class="share"><i style="width:${c.new_orders / c.orders * 100}%;background:var(--ahead)"></i><i class="hatch" style="width:${c.returning_orders / c.orders * 100}%"></i></div>
        <p class="basis" style="margin-top:8px">New ${int(c.new_orders)} orders, ${money(c.new_revenue)}. Returning ${int(c.returning_orders)}, ${money(c.returning_revenue)}.</p></div>
      <div><p class="sv-title" style="margin-top:0">Top products</p><table class="tbl"><tbody>${prods.map(x => `<tr><td>${esc(x.title)}</td><td class="n">${money(x.revenue)}</td></tr>`).join('')}</tbody><tfoot><tr><td>Total</td><td class="n">${money(c.revenue)}</td></tr></tfoot></table></div>
    </div></section>`;
}
function emailSection(today) {
  return `<section class="surface section" aria-labelledby="h-email"><div class="sec-head"><h2 id="h-email">${ic('mail', 16)} Email and SMS</h2>${fbChip(today)}</div>
    <p class="basis">Klaviyo's own count. Overlaps with ads.</p>
    ${`<div style="margin-top:12px"><span class="basis">Revenue credited by Triple Whale</span><div class="fig-value fv-tile">${figMoney(9800)}</div><span class="basis">${pct1(9800 / D.t.sales)} of store sales, 18 first orders</span></div>
    <p class="sv-title">Sends</p><p class="basis">Send times are not in the sample, so no send pins are drawn on the day panel.</p>`}</section>`;
}
export function thumbArt(seed, label = true) {
  const hues = [['#14532D', '#E8E2D0'], ['#1F3A5F', '#F1E7D2'], ['#3B2F2F', '#E9E4DA'], ['#25402E', '#DDE8D5'], ['#2E2A40', '#E6E1F0'], ['#44351F', '#F2E8D4']];
  const [a, b] = hues[seed % hues.length];
  return `<svg class="ph-art" viewBox="0 0 80 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="80" height="100" fill="${b}"/><path d="M0 70 Q40 ${56 + (seed % 3) * 4} 80 66 V100 H0Z" fill="${a}"/><circle cx="${24 + (seed * 13) % 36}" cy="${30 + (seed * 7) % 18}" r="7" fill="#fff" stroke="${a}" stroke-width="1.2"/><rect x="10" y="12" width="${30 + seed % 3 * 6}" height="4" rx="2" fill="${a}" opacity=".7"/></svg>${label ? `<span class="tag">${label === true ? 'Sample creative' : label}</span>` : ''}`;
}
function bestAdsSection(today) {
  const ads = [...D.creative].filter(a => a.obj === 'sales').sort((x, y) => y.revenue - x.revenue).slice(0, 5);
  return `<section class="surface section" aria-labelledby="h-best"><div class="sec-head"><h2 id="h-best">Best ads</h2>${fbChip(today)}<span class="meta">Most credited sales on Meta</span><a class="open" href="ads.html">Open in Ads ${ic('chevron-right', 16)}</a></div>
    <div class="ads-row">${ads.map((a, i) => `<button class="adcard" type="button" data-open="ad:${a.id}" aria-label="${esc(a.name)}, open the ad"><div class="thumb">${thumbArt(i)}<span class="rank">${i + 1}</span></div>
      <div class="nm">${esc(a.name)}</div><div class="grid4"><div><span>Spend</span><b>${money(a.spend)}</b></div><div><span>Sales</span><b>${money(a.revenue)}</b></div><div><span>ROAS</span><b>${ratio(a.roas)}</b></div><div><span>Cost per sale</span><b>${money(a.cpa)}</b></div></div></button>`).join('')}</div></section>`;
}
function comingSection() {
  const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(2026, 10, 28 + i); return d; });
  return `<section class="surface section" aria-labelledby="h-coming"><div class="sec-head"><h2 id="h-coming">Coming up</h2></div>
    <div class="ribbon" aria-hidden="true">${days.map((d, i) => `<span class="d ${i === 0 ? 'today' : ''}">${d.toLocaleDateString('en-US', { weekday: 'narrow' })}<br>${d.getDate()}</span>`).join('')}<span class="sale" style="grid-column:1 / 4">Sale to Nov 30</span></div>
    <div class="agenda"><div><span class="when">Today</span><span>BFCM day 3 of 5. Sale plan goal 2.60x MER.</span></div><div><span class="when">Mon Nov 30</span><span>Cyber Monday ads switch on in BFCM 2026.</span></div><div><span class="when">Tue Dec 1</span><span>Sale ends. Holiday ads run to the order-by date.</span></div></div></section>`;
}
function changesSection() {
  const byDay = {};
  D.changes.forEach(c => { (byDay[c.date] = byDay[c.date] || []).push(c); });
  return `<section class="surface section" aria-labelledby="h-chg"><div class="sec-head"><h2 id="h-chg">Changes, ${D.changes.length} ${state.range === '7d' ? 'in this window' : 'in the last 7 days'}</h2><a class="open" href="#" data-soon>All changes ${ic('chevron-right', 16)}</a></div>
    <div class="chg-list">${Object.entries(byDay).map(([d, cs]) => `<div class="daygrp">${wd(d)} ${short(d)}</div>${cs.map(c => `<div class="chg-row" data-date="${c.date}">
      <span class="muted">${new Date(c.event_time).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago' })}</span><span class="who2">${esc(c.actor)}</span>
      <span class="what">${esc(c.object_name)}: ${esc(c.summary)}</span><span class="why">${esc(c.reason || '')}</span><span class="since muted">Too soon to read</span>
      <span>${c.date === '2026-11-27' ? `<button class="link-btn" type="button" data-undo="${c.id}">${ic('arrow-back-up', 14)}Undo</button>` : ''}</span></div>`).join('')}`).join('')}</div></section>`;
}
function wireSections(main) {
  main.querySelector('[data-src-tog]')?.addEventListener('click', e => {
    const b = e.currentTarget, open = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', open); b.classList.toggle('open', open);
    $$('.kid-src', main).forEach(r => { r.hidden = !open; });
  });
  $$('.chg-row', main).forEach(r => {
    r.addEventListener('pointerenter', () => { const i = D.rows.findIndex(x => x.date === r.dataset.date); $$(`#daychart .pin[data-i="${i}"]`).forEach(p => p.classList.add('lit')); });
    r.addEventListener('pointerleave', () => $$('#daychart .pin.lit').forEach(p => p.classList.remove('lit')));
  });
  $$('[data-undo]', main).forEach(b => b.addEventListener('click', () => toast('Sample: Undo would set BFCM 2026 back to $1,200/day and log the change.')));
}

/* ---------------- customize ---------------- */
function enterEdit(silent) {
  editing = true; dirty = false; if (!snapshot) snapshot = JSON.parse(JSON.stringify(layout));
  $('#board').classList.add('editing'); document.body.classList.add('is-editing');
  const b = $('#customizebtn'); if (b) { b.setAttribute('aria-pressed', 'true'); }
  if (!silent) say('Customize on. Drag tiles by the handle, or focus a handle and press Space.');
}
function exitEdit(keep) {
  if (!keep && snapshot) { layout = snapshot; }
  else save();
  snapshot = null; editing = false; dirty = false;
  document.body.classList.remove('is-editing');
  window.__cv.rerender();
  say(keep ? 'Layout saved.' : 'Changes discarded.');
}
addEventListener('beforeunload', e => { if (editing && dirty) { e.preventDefault(); e.returnValue = ''; } });
function onEditbar(e) {
  const a = e.target.closest('[data-ed]')?.dataset.ed; if (!a) return;
  if (a === 'done') exitEdit(true);
  if (a === 'cancel') exitEdit(false);
  if (a === 'reset') { layout = DEFAULT.map(x => ({ ...x })); dirty = true; repaintBoard(); toast('Back to the default layout. Done saves it.'); }
  if (a === 'add') catalog(e.target.closest('[data-ed]'));
}
function repaintBoard() {
  cleanups.forEach(f => f()); cleanups = [];
  const board = $('#board');
  board.innerHTML = layout.map(tileHtml).join('') + '<div class="ph" aria-hidden="true"></div><div class="rz-outline" aria-hidden="true"></div>';
  $$('.tile', board).forEach(mountTile);
}
const domOrder = () => $$('#board .tile').map(t => +t.dataset.idx);
function syncLayoutFromDom() {
  const order = domOrder(); layout = order.map(i => layout[i]);
  $$('#board .tile').forEach((t, i) => { t.dataset.idx = i; });
  dirty = true;
}
/* FLIP neighbors around a DOM change */
function flip(change, except, dur = 200, ease = 'cubic-bezier(0.23, 1, 0.32, 1)') {
  const tiles = $$('#board .tile').filter(t => t !== except);
  const before = new Map(tiles.map(t => [t, [t.offsetLeft, t.offsetTop]]));
  change();
  if (reduced() || lastInput === 'key') return;
  for (const t of tiles) {
    if (!document.contains(t)) continue;
    const [x, y] = before.get(t), dx = x - t.offsetLeft, dy = y - t.offsetTop;
    if (!dx && !dy) continue;
    t.style.transition = 'none'; t.style.transform = `translate(${dx}px, ${dy}px)`;
    t.getBoundingClientRect();
    t.style.transition = `transform ${dur}ms ${ease}`; t.style.transform = '';
    setTimeout(() => { t.style.transition = ''; }, dur + 20);
  }
}
function wireTileTools(el) {
  const grip = el.querySelector('.t-grip'), rz = el.querySelector('.t-resize'), rm = el.querySelector('.t-rm');
  const board = $('#board'), ph = () => board.querySelector('.ph');
  /* move: pointer */
  grip.addEventListener('pointerdown', e => {
    if (!editing || e.button !== 0) return;
    e.preventDefault();
    const startOrder = domOrder();
    const br = board.getBoundingClientRect();
    const gx = e.clientX - br.left - el.offsetLeft, gy = e.clientY - br.top - el.offsetTop;
    grip.setPointerCapture(e.pointerId);
    el.classList.add('dragging');
    const lift = reduced() ? '' : ' scale(1.02)';
    el.style.transition = 'transform 120ms ease-out'; el.style.transform = `translate3d(0,0,0)${lift}`;
    const P = ph(); const placePh = () => Object.assign(P.style, { display: 'block', left: el.offsetLeft + 'px', top: el.offsetTop + 'px', width: el.offsetWidth + 'px', height: el.offsetHeight + 'px' });
    placePh();
    let moved = false;
    const move = ev => {
      if (!moved) { el.style.transition = 'none'; moved = true; }
      const b = board.getBoundingClientRect();
      const px = ev.clientX - b.left, py = ev.clientY - b.top;
      el.style.transform = `translate3d(${px - gx - el.offsetLeft}px, ${py - gy - el.offsetTop}px, 0)${lift}`;
      const over = $$('.tile', board).find(t => t !== el && px > t.offsetLeft && px < t.offsetLeft + t.offsetWidth && py > t.offsetTop && py < t.offsetTop + t.offsetHeight);
      if (over) {
        const tiles = $$('.tile', board), from = tiles.indexOf(el), to = tiles.indexOf(over);
        // move the neighbors, never the captured tile: re-inserting it would drop pointer capture
        flip(() => {
          if (from > to) { const ref = el.nextSibling; tiles.slice(to, from).forEach(n => board.insertBefore(n, ref)); }
          else tiles.slice(from + 1, to + 1).forEach(n => board.insertBefore(n, el));
        }, el);
        el.style.transform = `translate3d(${px - gx - el.offsetLeft}px, ${py - gy - el.offsetTop}px, 0)${lift}`;
        placePh();
      }
    };
    const finish = cancel => {
      grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', cxl); grip.removeEventListener('lostpointercapture', cxl);
      if (cancel) { const tiles = $$('.tile', board); flip(() => startOrder.forEach(i => board.insertBefore(tiles.find(t => +t.dataset.idx === i), P)), el); }
      el.style.transition = reduced() ? 'none' : 'transform 220ms ease-out, box-shadow 220ms ease-out';
      el.style.transform = '';
      setTimeout(() => { el.classList.remove('dragging'); el.style.transition = ''; }, 230);
      P.style.display = 'none';
      if (!cancel) { syncLayoutFromDom(); say(`Moved ${tname(layout[+el.dataset.idx])} to position ${+el.dataset.idx + 1}.`); }
    };
    const up = () => finish(false), cxl = () => finish(true);
    grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', cxl); grip.addEventListener('lostpointercapture', cxl, { once: true });
  });
  /* move + resize: keyboard */
  let picked = null;
  grip.addEventListener('keydown', e => {
    if (!editing) return;
    const i = +el.dataset.idx, t = layout[i];
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (picked == null) { picked = domOrder(); el.classList.add('picked'); say(`Picked up ${tname(t)}, position ${i + 1} of ${layout.length}. Arrows move, Shift and arrows resize, Space drops, Escape cancels.`); }
      else { picked = null; el.classList.remove('picked'); syncLayoutFromDom(); say(`Dropped ${tname(t)} at position ${+el.dataset.idx + 1}.`); }
      return;
    }
    if (e.key === 'Escape' && picked != null) {
      e.preventDefault(); e.stopPropagation();
      const tiles = $$('.tile', board); picked.forEach(k => board.insertBefore(tiles.find(x => +x.dataset.idx === k), board.querySelector('.ph')));
      picked = null; el.classList.remove('picked'); grip.focus(); say(`${tname(t)} put back.`); return;
    }
    if (picked == null || !/^Arrow/.test(e.key)) return;
    e.preventDefault();
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
    if (e.shiftKey) {
      const al = ALLOWED[kindOf(t)], k = al.indexOf(t.size), n = al[Math.max(0, Math.min(al.length - 1, k + dir))];
      if (n !== t.size) { setSize(el, n, true); say(`${tname(t)} is now size ${SIZE_NAME[n]}.`); }
      return;
    }
    const tiles = $$('.tile', board), from = tiles.indexOf(el), to = Math.max(0, Math.min(tiles.length - 1, from + dir));
    if (to === from) return;
    board.insertBefore(el, dir > 0 ? tiles[to].nextSibling : tiles[to]);
    grip.focus();
    say(`${tname(t)}, position ${to + 1} of ${tiles.length}.`);
  });
  /* resize */
  rz.addEventListener('pointerdown', e => {
    if (!editing || e.button !== 0) return;
    e.preventDefault(); rz.setPointerCapture(e.pointerId);
    const t = layout[+el.dataset.idx], al = ALLOWED[kindOf(t)];
    const cols = parseInt(getComputedStyle(board).gridTemplateColumns.split(' ').length);
    const gap = 16, colW = (board.clientWidth - gap * (cols - 1)) / cols + gap, rowH = 112 + gap;
    const [c0, r0] = SZ[t.size], x0 = e.clientX, y0 = e.clientY;
    const out = board.querySelector('.rz-outline');
    const mv = ev => {
      const c = c0 + (ev.clientX - x0) / colW, r = r0 + (ev.clientY - y0) / rowH;
      const best = al.reduce((a, s) => { const d = Math.hypot(SZ[s][0] - c, SZ[s][1] - r); return d < a[1] ? [s, d] : a; }, [t.size, 1e9])[0];
      Object.assign(out.style, { display: 'block', left: el.offsetLeft + 'px', top: el.offsetTop + 'px', width: Math.max(colW, Math.round(c) * colW - gap) + 'px', height: Math.max(rowH, Math.round(r) * rowH - gap) + 'px' });
      if (best !== layout[+el.dataset.idx].size) setSize(el, best);
    };
    const up = () => { out.style.display = 'none'; rz.removeEventListener('pointermove', mv); rz.removeEventListener('pointerup', up); rz.removeEventListener('pointercancel', up); };
    rz.addEventListener('pointermove', mv); rz.addEventListener('pointerup', up); rz.addEventListener('pointercancel', up);
  });
  el.querySelectorAll('[data-size]').forEach(b => b.addEventListener('click', () => setSize(el, b.dataset.size)));
  /* remove */
  rm.addEventListener('click', () => removeTile(el));
}
function setSize(el, size, instant) {
  const i = +el.dataset.idx, t = layout[i];
  const r0 = [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight];
  let fresh;
  flip(() => {
    t.size = size;
    const wrap = document.createElement('div'); wrap.innerHTML = tileHtml(t, i);
    fresh = wrap.firstElementChild; el.replaceWith(fresh); mountTile(fresh);
  }, null);
  dirty = true;
  if (instant || reduced() || lastInput === 'key') return;
  const dw = Math.abs(fresh.offsetWidth - r0[2]) + Math.abs(fresh.offsetHeight - r0[3]);
  const ms = Math.round(Math.min(270, Math.max(150, dw / 500 * 1000)));
  fresh.style.transformOrigin = '0 0'; fresh.style.transition = 'none';
  fresh.style.transform = `translate(${r0[0] - fresh.offsetLeft}px, ${r0[1] - fresh.offsetTop}px) scale(${r0[2] / fresh.offsetWidth}, ${r0[3] / fresh.offsetHeight})`;
  fresh.getBoundingClientRect();
  fresh.style.transition = `transform ${ms}ms cubic-bezier(0.77, 0, 0.175, 1)`; fresh.style.transform = '';
  setTimeout(() => { fresh.style.transition = ''; fresh.style.transformOrigin = ''; }, ms + 20);
}
function removeTile(el) {
  const i = +el.dataset.idx, t = layout[i];
  const board = $('#board');
  const fade = () => { el.remove(); };
  if (!reduced() && lastInput !== 'key') {
    const ghost = el.cloneNode(true);
    Object.assign(ghost.style, { position: 'absolute', left: el.offsetLeft + 'px', top: el.offsetTop + 'px', width: el.offsetWidth + 'px', height: el.offsetHeight + 'px', zIndex: 5, transition: 'opacity 150ms ease', pointerEvents: 'none' });
    board.append(ghost); requestAnimationFrame(() => { ghost.style.opacity = '0'; }); setTimeout(() => ghost.remove(), 170);
  }
  flip(fade, null);
  layout.splice(i, 1); $$('#board .tile').forEach((x, k) => { x.dataset.idx = k; }); dirty = true;
  toast(`Removed ${esc(tname(t))}.`, () => { layout.splice(i, 0, t); dirty = true; flip(() => repaintBoard(), null); });
}

/* ---- add tile: catalog + custom formula ---- */
const CATALOG = [
  ['shopify', 'Shopify', [['store_sales', 'Revenue after discounts and returns'], ['orders', 'Paid orders'], ['aov', 'Average order value'], ['new_customers', 'First paid orders']]],
  ['meta', 'Meta', [['meta_spend', 'Spend on every campaign'], ['meta_sales', 'Sales Triple Whale credits to Meta'], ['meta_roas', 'Credited sales per dollar'], ['meta_cpa', 'Spend per credited purchase'], ['meta_purchases', 'Credited purchases']]],
  ['google', 'Google', [['', 'Google spend and ROAS tiles are not in this mock']]],
  ['', 'Klaviyo', [['', 'Email and SMS revenue: not in the tile catalog yet']]],
  ['', 'Locus math', [['store_mer', 'Store sales per ad dollar'], ['amer', 'First-order sales per ad dollar'], ['cac', 'Ad spend per new customer'], ['', 'Profit after ads: add your costs first']]],
];
function catalog(anchor) {
  const fmtPrev = id => { const m = metric(id); return m.cur == null ? 'n/a today' : m.unit === 'ratio' ? ratio(m.cur) : m.unit === 'count' ? int(m.cur) : money(m.cur); };
  const opts = CATALOG.flatMap(g => g[2]).filter(x => x[0]).map(([id]) => `<option value="${id}">${metric(id).name}</option>`).join('');
  const el = pop(anchor, `<div class="cat"><input type="search" placeholder="Find a metric" aria-label="Find a metric" autocapitalize="none" enterkeyhint="search"><div data-list>
    ${CATALOG.map(([lg, name, items]) => `<div class="sr-grp" style="display:flex;gap:6px;align-items:center">${lg ? logo(lg) : ''}${name}</div>${items.map(([id, d]) => id ? `<button class="cat-item" type="button" data-add="${id}"><span class="mn">${metric(id).name}</span><span class="md">${d}</span><span class="pv">${fmtPrev(id)}</span></button>` : `<div class="cat-item" style="cursor:default"><span class="md">${d}</span></div>`).join('')}`).join('')}</div>
    <div class="builder"><b class="h3" style="font-size:14px">Custom formula</b>
      <div class="row"><select aria-label="First metric" data-a>${opts}</select><select aria-label="Operator" data-op><option value="/">divided by</option><option value="-">minus</option><option value="+">plus</option><option value="*">times</option></select><select aria-label="Second metric" data-b>${opts.replace('value="orders"', 'value="orders" selected')}</select></div>
      <div class="row"><input data-name placeholder="Name it" aria-label="Name" value="Sales per order"><select aria-label="Unit" data-unit><option value="money">Money</option><option value="ratio">Ratio</option><option value="count">Count</option></select><span class="basis" data-prev></span></div>
      <div class="row"><button class="btn" type="button" data-addcustom>${ic('plus', 16)}Add custom tile</button></div></div></div>`, { label: 'Add tile', width: 560 });
  if (!el) return;
  const pv = () => { const a = metric(el.querySelector('[data-a]').value), b = metric(el.querySelector('[data-b]').value), op = el.querySelector('[data-op]').value, u = el.querySelector('[data-unit]').value;
    const v = a.cur == null || b.cur == null ? null : op === '/' ? a.cur / b.cur : op === '-' ? a.cur - b.cur : op === '+' ? a.cur + b.cur : a.cur * b.cur;
    el.querySelector('[data-prev]').textContent = v == null ? 'Preview: not in this window' : `Preview for ${win().short}: ${u === 'ratio' ? v.toFixed(2) + 'x' : u === 'count' ? int(v) : '$' + v.toLocaleString('en-US', { maximumFractionDigits: 2 })}`; };
  el.addEventListener('change', pv); el.addEventListener('input', e => { if (e.target.matches('input[type=search]')) { const q = e.target.value.toLowerCase(); $$('[data-add]', el).forEach(b => { b.hidden = !b.textContent.toLowerCase().includes(q); }); } });
  pv();
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-add]');
    if (b) { addTile({ k: b.dataset.add, size: 'S' }); return; }
    if (e.target.closest('[data-addcustom]')) addTile({ k: 'custom-' + Date.now().toString(36), size: 'S', a: el.querySelector('[data-a]').value, b: el.querySelector('[data-b]').value, op: el.querySelector('[data-op]').value, unit: el.querySelector('[data-unit]').value, name: el.querySelector('[data-name]').value || 'Custom' });
  });
}
function addTile(t) {
  closePop(false);
  layout.push(t); dirty = true;
  const board = $('#board');
  const wrap = document.createElement('div'); wrap.innerHTML = tileHtml(t, layout.length - 1);
  const el = wrap.firstElementChild;
  board.insertBefore(el, board.querySelector('.ph'));
  mountTile(el);
  el.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
  if (!reduced()) el.animate([{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
  el.querySelector('.t-grip').focus({ preventScroll: true });
  say(`Added ${tname(t)}.`);
}

/* ---- phone: Arrange Home sheet (vertical reorder 1:1 by handle, size, remove) ---- */
registerSheet('arrange', (el) => {
  const paint = () => {
    el.innerHTML = `<div class="handle" aria-hidden="true"></div><header class="sheet-head"><div class="sh-r1"><h2 class="t" data-sheet-title id="arr-t">Arrange Home</h2><div class="acts"><button class="icon-btn" type="button" data-x aria-label="Close">${ic('x', 20)}</button></div></div><p class="basis">Drag the handle to reorder. Saved for you on Northlake Golf.</p></header>
      <div class="sheet-body"><div class="view" data-list>${layout.map((t, i) => `<div class="m-row arr-row" data-i="${i}" style="grid-template-columns:44px 1fr auto auto;min-height:56px">
        <button class="t-grip" type="button" style="position:static;touch-action:none" aria-label="Move ${esc(tname(t))}">${ic('grip-vertical', 18)}</button><span class="nm">${esc(tname(t))}</span>
        <select aria-label="Size of ${esc(tname(t))}" data-sz="${i}" style="height:36px;font-size:16px;border-radius:6px;border:0;box-shadow:inset 0 0 0 1px var(--control-line);background:var(--surface);padding:0 6px">${ALLOWED[kindOf(t)].map(s => `<option value="${s}" ${s === t.size ? 'selected' : ''}>${SIZE_NAME[s]}</option>`).join('')}</select>
        <button class="icon-btn" type="button" data-rm="${i}" aria-label="Remove ${esc(tname(t))}">${ic('x', 18)}</button></div>`).join('')}</div></div>
      <footer class="sheet-foot"><button class="btn" type="button" data-addp>${ic('plus', 16)}Add tile</button><button class="btn primary" type="button" data-x style="margin-left:auto">Done</button></footer>`;
    wireArr();
  };
  const wireArr = () => {
    el.querySelector('.sheet-head').onclick = e => { if (e.target.closest('[data-x]')) { save(); history.back(); window.__cv.rerender(); } };
    el.querySelector('.sheet-foot').onclick = e => { if (e.target.closest('[data-x]')) { save(); history.back(); window.__cv.rerender(); } if (e.target.closest('[data-addp]')) catalog(e.target.closest('[data-addp]')); };
    $$('[data-sz]', el).forEach(s => s.onchange = () => { layout[+s.dataset.sz].size = s.value; save(); });
    $$('[data-rm]', el).forEach(b => b.onclick = () => { const i = +b.dataset.rm, t = layout.splice(i, 1)[0]; save(); paint(); toast(`Removed ${esc(tname(t))}.`, () => { layout.splice(i, 0, t); save(); paint(); }); });
    $$('.arr-row .t-grip', el).forEach(g => g.onpointerdown = e => {
      const row = g.closest('.arr-row'), list = el.querySelector('[data-list]'); const y0 = e.clientY;
      g.setPointerCapture(e.pointerId); row.style.position = 'relative'; row.style.zIndex = 2; row.style.background = 'var(--sheet)'; row.style.boxShadow = 'var(--sh-lift)';
      let base = row.offsetTop;
      const mv = ev => {
        row.style.transform = `translateY(${ev.clientY - y0 - (row.offsetTop - base)}px)`;
        const rows = $$('.arr-row', list), mid = ev.clientY;
        const over = rows.find(r => r !== row && mid > r.getBoundingClientRect().top && mid < r.getBoundingClientRect().bottom);
        if (over) { const before = rows.indexOf(over) < rows.indexOf(row); list.insertBefore(over, before ? row.nextSibling : row); row.style.transform = `translateY(${ev.clientY - y0 - (row.offsetTop - base)}px)`; }
      };
      const up = () => { g.removeEventListener('pointermove', mv); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up);
        row.style.transition = 'transform 200ms cubic-bezier(0.23, 1, 0.32, 1)'; row.style.transform = ''; setTimeout(() => { row.removeAttribute('style'); }, 210);
        layout = $$('.arr-row', list).map(r => layout[+r.dataset.i]); save(); setTimeout(paint, 220); };
      g.addEventListener('pointermove', mv); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
    });
  };
  paint();
});
