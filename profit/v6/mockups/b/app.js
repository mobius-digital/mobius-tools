/* Canvas shell: graphite top bar by area, scope bar (date, compare, attribution, mode), phone tab bar,
   popovers, search, bell, My day, theme and hide amounts. Pages render into #main. */
import { D, loadData, state, readState, setQ, getQ, ic, esc, logo, LOCUS_MARK, pop, closePop, toast, say, wireDefs, openSheet, closeTop, stack,
  registerSheet, refreshSheets, isPhone, money, ratio, int, $, $$, lastInput, writeScope } from './core.js';
import { HATCH_DEFS } from './charts.js';
import { win, metric } from './metric.js';
import { renderHome } from './home.js';
import { renderAds, adById } from './ads.js';

const PAGE = document.body.dataset.page;   // home | ads
const AREAS = [['Home', 'index.html', 'home'], ['Ads', 'ads.html', 'speakerphone'], ['Creative', '', 'photo'], ['Store', '', 'building-store'], ['Customers', '', 'users'], ['Plan', '', 'calendar'], ['Reports', '', 'report-analytics'], ['Changes', '', 'history']];

/* ---- theme (system / light / dark), per person ---- */
function applyTheme() {
  let t = getQ().theme;
  try { t = t || localStorage.getItem('cv-theme') || 'system'; } catch { t = t || 'system'; }
  if (t === 'system') document.documentElement.removeAttribute('data-theme'); else document.documentElement.dataset.theme = t;
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  $$('meta[name="theme-color"]').forEach(m => m.remove());
  const mt = document.createElement('meta'); mt.name = 'theme-color'; mt.content = dark ? '#07080B' : '#171A1E'; document.head.append(mt);
  return t;
}
applyTheme();

function shell() {
  const cur = AREAS.find(a => a[2] === (PAGE === 'ads' ? 'speakerphone' : 'home'));
  document.body.insertAdjacentHTML('afterbegin', `
  ${HATCH_DEFS}
  <a class="skip" href="#main">Skip to numbers</a>
  <header class="topbar">
    <a class="mark" href="index.html" aria-label="Locus, Home">${LOCUS_MARK}<b>Locus</b></a>
    <button class="brandsw" type="button" id="brandsw" aria-haspopup="dialog" aria-expanded="false" title="${esc(D.brand.name)}"><span class="dot" style="background:${D.brand.color}"></span><span class="nm">${esc(D.brand.name)}</span>${ic('chevron-down', 16)}</button>
    <span class="divider-v" aria-hidden="true"></span>
    <nav class="areas" aria-label="Areas">${AREAS.map(a => `<a href="${a[1] || '#'}" ${a === cur ? 'aria-current="page"' : ''} ${a[1] ? '' : 'data-soon'}>${a[0]}</a>`).join('')}</nav>
    <button class="tb-btn menu-pop-btn" type="button" id="menubtn" aria-haspopup="dialog" aria-expanded="false">${ic('menu-2', 18)}Menu</button>
    <div class="tb-right">
      <button class="tb-btn tb-search" type="button" id="searchbtn" aria-label="Search, Control K">${ic('search', 16)}<span class="lbl">Search</span><kbd>Ctrl K</kbd></button>
      <button class="tb-btn tb-eye" type="button" id="eyebtn" aria-pressed="false" aria-label="Hide amounts">${ic('eye', 18)}</button>
      <button class="tb-btn tb-myday" type="button" id="mydaybtn" aria-label="My day, 4 items">${ic('calendar-check', 18)}<span class="hide-phone">My day</span><span class="count" style="position:static">4</span></button>
      <button class="tb-btn" type="button" id="bellbtn" aria-label="Notices, 3 new" aria-haspopup="dialog" aria-expanded="false">${ic('bell', 18)}<span class="count">3</span></button>
      <button class="avatar" type="button" id="avatarbtn" aria-label="Account menu" aria-haspopup="dialog" aria-expanded="false">SR</button>
    </div>
  </header>
  <div class="scope"><div class="scope-in" id="scope"></div></div>
  <main id="main" tabindex="-1"></main>
  <nav class="tabbar" aria-label="Areas">
    ${AREAS.slice(0, 4).map(a => `<a href="${a[1] || '#'}" ${a === cur ? 'aria-current="page"' : ''} ${a[1] ? '' : 'data-soon'}>${ic(a[2], 20)}${a[0]}</a>`).join('')}
    <button type="button" id="morebtn" aria-haspopup="dialog" aria-expanded="false">${ic('dots', 20)}More</button>
  </nav>
  <div class="scrim" id="scrim"></div>
  <div class="chart-tip" id="tip" role="tooltip"></div>
  <div class="toasts" id="toasts" aria-live="polite"></div>
  <div class="vh" id="live" aria-live="polite"></div>
  <aside class="sidepanel" id="sugpanel" aria-label="Suggestions"></aside>`);
}

export function scopeBar() {
  const w = win();
  const modelBtn = `<button class="ctl" type="button" data-scope="model" aria-haspopup="dialog" aria-expanded="false">${state.model === 'meta' ? logo('meta') + " Meta's own count" : `<span class="ink2" style="font-weight:520">Triple Whale</span> Last platform click`}${ic('chevron-down', 16)}</button>
    ${state.model !== 'lpc' ? `<button class="btn quiet" type="button" data-reset-model style="height:28px;font-size:12px">Not the brand default, Reset</button>` : ''}`;
  const acct = PAGE === 'ads' ? `<button class="ctl" type="button" data-scope="acct">${logo('meta')} All accounts (2)${ic('chevron-down', 16)}</button>` : '';
  $('#scope').innerHTML = `
    <div class="scope-row">
      <h1>${PAGE === 'ads' ? 'Ads' : 'Home'}</h1>
      ${acct}
      <button class="ctl" type="button" data-scope="date" aria-haspopup="dialog" aria-expanded="false">${ic('calendar', 16)}<span>${w.label}</span>${ic('chevron-down', 16)}</button>
      ${state.range === 'today' ? `<button class="ctl" type="button" data-scope="cmp">vs same hours yesterday${ic('chevron-down', 16)}</button>` : `<button class="ctl" type="button" data-scope="cmp" aria-haspopup="dialog" aria-expanded="false">${state.cmp === 'none' ? 'No compare' : state.cmp === 'year' ? 'vs last year' : w.cmp}${ic('chevron-down', 16)}</button>`}
      ${modelBtn}
      <div class="scope-right">
        <div class="seg" role="group" aria-label="Mode"><button type="button" data-mode="data" aria-pressed="${state.mode === 'data'}">Data only</button><button type="button" data-mode="sug" aria-pressed="${state.mode === 'sug'}">Suggestions</button></div>
        ${PAGE === 'ads' ? `<button class="btn" type="button" id="columnsbtn">${ic('adjustments-horizontal', 16)}Columns</button>` : `<button class="btn" type="button" id="customizebtn">${ic('layout-grid', 16)}Customize</button>`}
      </div>
    </div>
    <div class="sources" aria-label="Sources">
      ${srcChip('shopify', 'Shopify', '12:02 PM')}${srcChip('meta', 'Meta', '11:55 AM')}${srcChip('google', 'Google', '10:40 AM')}${srcChip('', 'Triple Whale', '11:48 AM', true)}${srcChip('', 'Klaviyo', '11:30 AM')}
      <span class="src">${logo('tiktok')}<span class="ttl">TikTok</span><span class="st"><span class="st-dot" style="background:transparent;box-shadow:inset 0 0 0 1.5px var(--ink-2)"></span>Not connected</span></span>
    </div>
    <button class="phone-stamp" type="button" data-scope="sources">Updated 11:48 AM, 1 syncing${ic('chevron-right', 16)}</button>`;
  /* phone: the four pickers fold into one 44px row that opens a bottom sheet */
  const short = { today: 'Today so far', yday: 'Yesterday', '7d': 'Last 7 days' }[state.range];
  const cmpS = state.range === 'today' ? 'vs same hours yesterday' : state.cmp === 'none' ? 'No compare' : state.cmp === 'year' ? 'vs last year' : 'vs the week before';
  $('#scope .scope-row').insertAdjacentHTML('beforeend', `<button class="scope-sum" type="button" data-scope-sheet aria-haspopup="dialog">${ic('calendar', 16)}<span class="w">${short}</span><span class="r">${cmpS}, ${state.model === 'meta' ? "Meta's own count" : 'Triple Whale'}, ${state.mode === 'sug' ? 'Suggestions' : 'Data only'}</span>${ic('chevron-down', 16)}</button>`);
}
registerSheet('scope', el => {
  const opt = (attr, k, label, on, hint = '') => `<button class="opt" type="button" role="menuitemradio" data-${attr}="${k}" aria-checked="${on}" ${hint ? 'disabled' : ''}><span>${label}</span>${hint ? `<span class="hint">${hint}</span>` : `<span class="ck">${ic('check', 18)}</span>`}</button>`;
  const cmps = state.range === 'today' ? [['prev', 'Same hours yesterday', 'Not stored in the sample']] : [['prev', 'Previous period, lined up by weekday', ''], ['year', 'Previous year', 'No last year'], ['none', 'None', '']];
  el.innerHTML = `<div class="handle" aria-hidden="true"></div><header class="sheet-head"><div class="sh-r1"><h2 class="t" data-sheet-title id="scope-t">${ic('calendar', 18)} Window and read</h2><div class="acts"><button class="icon-btn" type="button" data-x aria-label="Close">${ic('x', 20)}</button></div></div><p class="basis">Applies to every number on ${PAGE === 'ads' ? 'Ads' : 'Home'}. Kept in the address, so a shared link opens the same read.</p></header>
    <div class="sheet-body"><div class="view">
      <div class="opt-grp" role="group" aria-label="Date"><h3>Date</h3>${opt('srange', 'today', 'Today so far, through 12:02 PM', state.range === 'today')}${opt('srange', 'yday', 'Yesterday, Fri Nov 27', state.range === 'yday')}${opt('srange', '7d', 'Last 7 days, Nov 21 to 27', state.range === '7d')}${opt('srange', '', 'Last 30 days', false, 'Not in sample')}${opt('srange', '', 'Month to date', false, 'Not in sample')}</div>
      <div class="opt-grp" role="group" aria-label="Compare"><h3>Compare with</h3>${cmps.map(([k, l, h]) => opt('scmp', k, l, state.cmp === k && !h, h)).join('')}</div>
      <div class="opt-grp" role="group" aria-label="Attribution"><h3>Credited sales</h3>${opt('smodel', 'lpc', 'Triple Whale, last platform click (default)', state.model === 'lpc')}${opt('smodel', 'meta', "Meta's own count (second opinion)", state.model === 'meta')}</div>
      <div class="opt-grp" role="group" aria-label="Mode"><h3>Mode</h3>${opt('smode', 'data', 'Data only', state.mode === 'data')}${opt('smode', 'sug', 'Suggestions', state.mode === 'sug')}</div>
    </div></div>
    <footer class="sheet-foot"><button class="btn primary" type="button" data-x style="margin-left:auto">Done</button></footer>`;
  el.onclick = e => {
    if (e.target.closest('[data-x]')) { history.back(); return; }
    const b = e.target.closest('.opt'); if (!b || b.disabled) return;
    if (b.dataset.srange) state.range = b.dataset.srange;
    if (b.dataset.scmp) state.cmp = b.dataset.scmp;
    if (b.dataset.smodel) state.model = b.dataset.smodel;
    if (b.dataset.smode) { state.mode = b.dataset.smode; try { localStorage.setItem('cv-mode', state.mode); } catch {} }
    writeScope(); rerender(); say(`Window: ${win().label}`);
  };
});
const srcChip = (id, name, t, sync) => `<span class="src ${sync ? 'is-sync' : ''}">${logo(id)}<span class="ttl">${name}</span><span class="num">${t}</span><span class="st">${sync ? '<span class="st-half"></span>Syncing' : '<span class="st-dot"></span>Live'}</span></span>`;

/* ---- scope popovers (also used from inside a sheet) ---- */
function scopePop(anchor, kind) {
  if (kind === 'date') return datePop(anchor);
  if (kind === 'cmp') {
    const opts = state.range === 'today' ? [['same', 'Same hours yesterday', 'Not stored in the sample'], ['wk', 'Same hours, same weekday last week', 'Not stored in the sample']]
      : [['prev', 'Previous period, lined up by weekday', ''], ['year', 'Previous year', 'No last year for this brand'], ['none', 'None', '']];
    const el = pop(anchor, `<div class="ph2">Compare with</div>${opts.map(([k, l, h]) => `<button class="menu-item" type="button" role="menuitemradio" data-cmp="${k}" aria-checked="${state.cmp === k}" ${h && state.range === 'today' ? 'disabled' : ''}>${l}${h ? `<span class="hint">${h}</span>` : `<span class="ck">${ic('check', 16)}</span>`}</button>`).join('')}
      <div class="menu-sep"></div><p class="basis" style="padding:6px 14px 12px">When today is in the window, the compare ends at the same local time. Rates compare in points.</p>`, { label: 'Compare', width: 380 });
    el?.addEventListener('click', e => { const b = e.target.closest('[data-cmp]'); if (!b || b.disabled) return; state.cmp = b.dataset.cmp; writeScope(); closePop(); rerender(); });
    return;
  }
  if (kind === 'model') return modelPop(anchor);
  if (kind === 'acct') {
    pop(anchor, `<div class="ph2">Meta accounts</div>${D.brand.accounts.meta.map(a => `<button class="menu-item" type="button" aria-checked="true">${logo('meta')} ${esc(a.name)}<span class="ck">${ic('check', 16)}</span></button>`).join('')}<p class="basis" style="padding:6px 14px 12px">Both accounts are summed. The sample does not split them.</p>`, { label: 'Accounts', width: 320 });
    return;
  }
  if (kind === 'sources') return sourcesPop(anchor);
}
function datePop(anchor) {
  const presets = [['today', 'Today'], ['yday', 'Yesterday'], ['7d', 'Last 7 days'], ['', 'Last 14 days'], ['', 'Last 30 days'], ['', 'Last 90 days'], ['', 'Month to date'], ['', 'Last month'], ['', 'Sale day'], ['', 'Custom']];
  // 13-month strip, Nov 2025 to Nov 2026
  const t0 = Date.parse('2025-11-01'), t1 = Date.parse('2026-12-01'), X = d => ((Date.parse(d) - t0) / (t1 - t0) * 100);
  const sel = state.range === 'today' ? ['2026-11-28', '2026-11-29'] : state.range === 'yday' ? ['2026-11-27', '2026-11-28'] : ['2026-11-21', '2026-11-28'];
  const cmp = state.range === 'today' ? null : state.range === 'yday' ? ['2026-11-20', '2026-11-21'] : ['2026-11-14', '2026-11-21'];
  const months = Array.from({ length: 13 }, (_, i) => { const d = new Date(2025, 10 + i, 1); return [d.toISOString().slice(0, 10), d.toLocaleDateString('en-US', { month: 'short' })]; });
  const strip = `<div class="rstrip" aria-hidden="true"><div class="base"></div>
    ${months.map(([d, l], i) => `<span class="tk" style="left:${X(d)}%"></span>${i % 2 === 0 ? `<span class="mo" style="left:${X(d) + 3.8}%">${l}</span>` : ''}`).join('')}
    <span class="salew" style="left:${X('2026-11-26')}%;width:${X('2026-12-01') - X('2026-11-26')}%"></span><span class="salel" style="right:0">BFCM, Nov 26 to 30</span>
    ${cmp ? `<span class="cmpw" style="left:${X(cmp[0])}%;width:max(5px,${X(cmp[1]) - X(cmp[0])}%)"></span>` : ''}
    <span class="selw" style="left:${X(sel[0])}%;width:max(5px,${X(sel[1]) - X(sel[0])}%)"></span></div>`;
  const cal = (y, m) => {
    const first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate(), pad = first.getDay();
    const iso = d => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    let g = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => `<span class="wd">${d}</span>`).join('') + '<span></span>'.repeat(pad);
    for (let d = 1; d <= days; d++) {
      const k = iso(d); let c = '';
      if (k >= sel[0] && k < sel[1]) c = (k === sel[0] || iso(d + 1) === sel[1]) ? 'sel' : 'in';
      else if (cmp && k >= cmp[0] && k < cmp[1]) c = 'cm';
      else if (k > '2026-11-28') c = 'fut';
      g += `<span class="${c}">${d}</span>`;
    }
    return `<div class="month"><h4>${first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h4><div class="g">${g}</div></div>`;
  };
  const el = pop(anchor, `<div class="datepop"><div class="dpre" role="menu">${presets.map(([k, l]) => `<button class="menu-item" type="button" role="menuitemradio" ${k ? `data-range="${k}"` : 'disabled'} aria-checked="${state.range === k}">${l}${k ? `<span class="ck">${ic('check', 16)}</span>` : '<span class="hint">Not in sample</span>'}</button>`).join('')}</div>
    <div class="cal">${strip}<div class="months">${cal(2026, 9)}${cal(2026, 10)}</div><p class="basis" style="margin-top:10px">"Last N days" ends yesterday. Today is its own preset. Outline: the window. Dashed: the compare.</p></div></div>`, { label: 'Date range', width: 720 });
  el?.addEventListener('click', e => {
    const b = e.target.closest('[data-range]'); if (!b) return;
    state.range = b.dataset.range; writeScope(); closePop(); rerender();
    say(`Window: ${win().label}`);
  });
}
function modelPop(anchor) {
  const use = {
    lpc: 'Use when you judge an ad platform on the sales it can claim. Triple Whale gives each order to the last ad platform clicked.',
    fc: 'Use when you want to see which ads open the door for new buyers.', lca: 'Use when email and organic should get credit too.', lin: 'Use when every touch should share the order.',
    meta: "Use as a second opinion only. Meta counts views and clicks over its own window, so it claims more than it can prove.", google: 'Use as a second opinion only.',
  };
  const item = (k, label, ok, src = '') => `<button class="menu-item" type="button" role="menuitemradio" data-model="${k}" aria-checked="${state.model === k}" ${ok ? '' : 'disabled'}>${src}${label}${ok ? `<span class="ck">${ic('check', 16)}</span>` : '<span class="hint">No read in sample</span>'}</button>`;
  const el = pop(anchor, `<div class="attrpop"><div class="l">
      <div class="grp">Triple Whale</div>
      ${item('lpc', 'Last platform click <span class="muted" style="font-weight:450">(default)</span>', true)}${item('fc', 'First click', false)}${item('lca', 'Last click, all channels', false)}${item('lin', 'Linear', false)}
      <div class="grp">${logo('meta')} Meta</div>${item('meta', "Meta's own count", true)}
      <div class="grp">${logo('google')} Google</div>${item('google', "Google's own count", false)}
    </div><div class="r"><p data-use>${use[state.model]}</p><p class="basis">Changes credited sales and ROAS. Never changes spend.</p></div></div>`, { label: 'Attribution', width: 560 });
  if (!el) return;
  el.addEventListener('pointerover', e => { const b = e.target.closest('[data-model]'); if (b) el.querySelector('[data-use]').textContent = use[b.dataset.model]; });
  el.addEventListener('focusin', e => { const b = e.target.closest('[data-model]'); if (b) el.querySelector('[data-use]').textContent = use[b.dataset.model]; });
  el.addEventListener('click', e => { const b = e.target.closest('[data-model]'); if (!b || b.disabled) return; state.model = b.dataset.model; writeScope(); closePop(); rerender(); });
}
function sourcesPop(anchor) {
  pop(anchor, `<div class="ph2">Sources</div>
    ${[['shopify', 'Shopify', '12:02 PM', 'Live'], ['meta', 'Meta', '11:55 AM', 'Live'], ['google', 'Google', '10:40 AM', 'Live'], ['', 'Triple Whale', '11:48 AM', 'Syncing'], ['', 'Klaviyo', '11:30 AM', 'Live'], ['tiktok', 'TikTok', '', 'Not connected']]
      .map(([id, n, t, s]) => `<div class="menu-item">${logo(id)} ${n}<span class="hint">${t} ${s}</span></div>`).join('')}
    <div class="menu-sep"></div><button class="menu-item" type="button" data-refresh>${ic('refresh', 16)}Refresh</button>`, { label: 'Sources', width: 360 })
    ?.addEventListener('click', e => { if (e.target.closest('[data-refresh]')) { closePop(); toast('Sample: every source is already at its latest read.'); } });
}

/* ---- brand switcher ---- */
function brandPop(anchor) {
  const live = D.F['hub-live'].brands;
  const row = b => { const l = live.find(x => x.act_id === b.id); return `<button class="brow" type="button" data-brand="${b.id}" ${b.id === D.brand.id ? 'aria-current="true"' : ''}><span class="dot" style="background:${b.color}"></span><span>${esc(b.name)}<span class="sm">${l ? `Today ${money(l.sales)} sales, ${ratio(l.sales / l.spend)} MER, as of 12:02 PM` : 'No live read in the sample'}</span></span></button>`; };
  const el = pop(anchor, `<input type="search" placeholder="Find a brand" aria-label="Find a brand" enterkeyhint="search" autocapitalize="none"><div data-list>${D.brands.map(row).join('')}</div>`, { cls: 'brandpop', label: 'Switch brand', width: 400 });
  if (!el) return;
  el.querySelector('input').addEventListener('input', e => { const q = e.target.value.toLowerCase(); $$('.brow', el).forEach(b => { b.hidden = !b.textContent.toLowerCase().includes(q); }); });
  el.addEventListener('click', e => { const b = e.target.closest('[data-brand]'); if (!b) return; closePop(); if (b.dataset.brand !== D.brand.id) toast('Only Northlake Golf has sample numbers. Switching keeps the page, window, compare and attribution.'); });
}

/* ---- bell, My day, avatar, more ---- */
function bellPop(anchor) {
  pop(anchor, `<div class="sec-head" style="padding:12px 14px 0;margin:0"><h2 class="h3">Notices</h2><button class="link-btn" style="margin-left:auto" type="button" data-markread>Mark all read</button></div>
    <div class="bell-row"><span class="st-half" style="margin-top:6px"></span><div>Triple Whale is syncing. Credited sales are as of 11:48 AM.<div class="t">14 min ago, <a class="link-btn" href="#" data-src>Open sources</a></div></div></div>
    <div class="bell-row">${logo('google', 16)}<div>Google last read 10:40 AM. Google reports by day, so today's Google spend is spread across the hours.<div class="t">1 hr ago</div></div></div>
    <div class="bell-row">${ic('message-question', 16)}<div>Pat Doyle asked about BF Bundle | Video A: "Is the anchor carrying New people?"<div class="t">Yesterday, <a class="link-btn" href="ads.html?sheet=ad:ad_nl_101">Open the ad</a></div></div></div>`, { cls: 'bellpop', label: 'Notices', align: 'right', width: 420 })
    ?.addEventListener('click', e => { if (e.target.closest('[data-markread]')) { $('#bellbtn .count')?.remove(); closePop(); } if (e.target.closest('[data-src]')) { e.preventDefault(); closePop(); sourcesPop($('#bellbtn')); } });
}
registerSheet('myday', el => {
  const rows = [
    ['Recheck', 'BFCM 2026 budget raise, Nov 27', '2.67x ROAS', 'metric:meta_roas'],
    ['Recheck', 'Driver drop | UGC, under the Meta goal 7 days', '1.50x', 'ad:ad_nl_103'],
    ['Send', 'Client weekly report, Monday', '3.62x MER', 'metric:store_mer'],
    ['Pinned', 'Store MER, Last 7 days', '3.62x', 'metric:store_mer'],
  ];
  el.innerHTML = `<div class="handle" aria-hidden="true"></div><header class="sheet-head"><div class="sh-r1"><h2 class="t" data-sheet-title id="myday-t">${ic('calendar-check', 18)} My day</h2><div class="acts"><button class="icon-btn" type="button" data-x aria-label="Close">${ic('x', 20)}</button></div></div><p class="basis">Saturday, Nov 28. Brands you work on: Northlake Golf.</p></header>
    <div class="sheet-body"><div class="view"><p class="sv-title">Northlake Golf</p>
    ${rows.map(([k, t, v, o]) => `<div class="chg-row" style="grid-template-columns:72px 1fr auto"><span class="chip">${k}</span><span>${t}</span><button class="link-btn" type="button" data-go="${o}">${v}${ic('chevron-right', 14)}</button></div>`).join('')}
    <p class="basis" style="margin-top:16px">No Slack copies. The bell and My day are the only notices.</p></div></div>`;
  el.onclick = e => {
    if (e.target.closest('[data-x]')) history.back();
    const g = e.target.closest('[data-go]'); if (!g) return;
    const [k, id] = g.dataset.go.split(':');
    if (k === 'ad' && PAGE !== 'ads') { location.href = `ads.html?sheet=ad:${id}`; return; }
    openSheet(k, id, { from: g });
  };
});
function avatarPop(anchor) {
  let cur = 'system'; try { cur = localStorage.getItem('cv-theme') || 'system'; } catch {}
  const el = pop(anchor, `<div class="ph2">Sam Rivera, Northlake Golf</div>
    <button class="menu-item" type="button" disabled>${ic('user', 16)}Profile<span class="hint">Not in this mock</span></button>
    <button class="menu-item" type="button" disabled>${ic('adjustments-horizontal', 16)}Brand settings<span class="hint">Not in this mock</span></button>
    <div class="menu-sep"></div><div class="ph2" style="padding-top:4px">Theme</div>
    ${['system', 'light', 'dark'].map(t => `<button class="menu-item" type="button" role="menuitemradio" data-theme-set="${t}" aria-checked="${cur === t}">${t[0].toUpperCase() + t.slice(1)}<span class="ck">${ic('check', 16)}</span></button>`).join('')}
    <div class="menu-sep"></div><button class="menu-item" type="button" data-keys>Keyboard shortcuts<span class="hint">?</span></button>
    <button class="menu-item" type="button" disabled>Sign out<span class="hint">Sample</span></button>`, { label: 'Account', align: 'right', width: 280 });
  el?.addEventListener('click', e => {
    const t = e.target.closest('[data-theme-set]');
    if (t) { try { localStorage.setItem('cv-theme', t.dataset.themeSet); } catch {} setQ({ theme: null }); applyTheme(); closePop(); rerender(); }
    if (e.target.closest('[data-keys]')) { closePop(); keysHelp(); }
  });
}
function keysHelp() { toast('Ctrl K or / search. Esc closes the top sheet. In the tree: arrows move and open, Enter opens the sheet. J and K step through ads in the ad sheet.'); }
function morePop(anchor) {
  pop(anchor, `<div class="ph2">More areas</div>${AREAS.slice(4).map(a => `<button class="menu-item" type="button" data-soon-btn>${ic(a[2], 18)}${a[0]}<span class="hint">Not in this mock</span></button>`).join('')}
    <div class="menu-sep"></div><button class="menu-item" type="button" data-myday>${ic('calendar-check', 18)}My day<span class="count" style="margin-left:auto">4</span></button>
    <button class="menu-item" type="button" data-eye>${ic('eye', 18)}Hide amounts</button>`, { label: 'More', width: 320 })
    ?.addEventListener('click', e => { if (e.target.closest('[data-myday]')) { closePop(false); openSheet('myday', 'me', { from: anchor }); } if (e.target.closest('[data-eye]')) { closePop(); toggleEye(); } if (e.target.closest('[data-soon-btn]')) { closePop(); toast('That area is not part of this mock. Home and Ads are.'); } });
}
function menuPop(anchor) {
  pop(anchor, AREAS.map(a => `<a class="menu-item" href="${a[1] || '#'}" ${a[1] ? '' : 'data-soon'}>${ic(a[2], 18)}${a[0]}${a[0] === 'Ads' ? '<span class="hint">Meta, Google, TikTok, Amazon</span>' : ''}</a>`).join(''), { label: 'Areas', width: 300 });
}
function toggleEye() {
  const on = document.body.classList.toggle('hide-amounts');
  $('#eyebtn').setAttribute('aria-pressed', on); $('#eyebtn').innerHTML = ic(on ? 'eye-off' : 'eye', 18);
  try { localStorage.setItem('cv-eye', on ? '1' : '0'); } catch {}
  say(on ? 'Amounts hidden' : 'Amounts shown');
}

/* ---- search (Ctrl K, /) ---- */
function searchPop() {
  const anchor = $('#searchbtn');
  const items = [
    ...['Home', 'Ads > Meta', 'Ads > Google'].map(p => ({ g: 'Pages', t: p, go: p === 'Home' ? 'index.html' : 'ads.html' })),
    ...['store_mer', 'store_sales', 'ad_spend', 'new_customers', 'cac', 'amer', 'orders', 'aov'].map(id => ({ g: 'Metrics', t: metric(id).name, k: 'metric', id, meta: 'MER ' + (id === 'store_mer') })),
    ...D.meta.campaigns.map(c => ({ g: 'Campaigns', t: c.name, logo: 'meta', go: 'ads.html', f: 'platform:meta status:live spend:' + c.spend })),
    ...D.meta.campaigns.flatMap(c => c.adsets).map(s => ({ g: 'Ad sets', t: s.name, logo: 'meta', go: 'ads.html', f: 'platform:meta status:live spend:' + s.spend })),
    ...D.creative.map(a => ({ g: 'Ads', t: a.name, logo: 'meta', k: 'ad', id: a.id, f: 'platform:meta status:live spend:' + a.spend })),
    ...D.orders.slice(0, 6).map(o => ({ g: 'Orders', t: o.order_id, sub: `${money(o.total)} on ${o.date.slice(5)}`, k: 'order' })),
  ];
  const el = pop(anchor, `<input type="search" placeholder="Brands, pages, ads, orders, metrics. Try platform:meta spend:>2000" aria-label="Search" enterkeyhint="search" autocapitalize="none"><div data-res role="listbox"></div>`, { cls: 'searchpop', label: 'Search', align: 'right', width: 600 });
  if (!el) return;
  const input = el.querySelector('input');
  input.focus();
  const paint = () => {
    const q = input.value.trim().toLowerCase();
    const filters = [...q.matchAll(/(\w+):([<>]?)([\w.]+)/g)];
    const words = q.replace(/(\w+):([<>]?)([\w.]+)/g, '').trim();
    const hit = items.filter(i => {
      if (words && !i.t.toLowerCase().includes(words) && !(words === 'mer' && i.id === 'store_mer')) return false;
      for (const [, f, op, v] of filters) {
        const m = (i.f || '').match(new RegExp(f + ':([\\w.]+)')); if (!m) return false;
        if (op === '>' && !(+m[1] > +v)) return false; if (op === '<' && !(+m[1] < +v)) return false; if (!op && m[1] !== v) return false;
      }
      return true;
    }).slice(0, 14);
    let g = '';
    el.querySelector('[data-res]').innerHTML = hit.length ? hit.map(i => { const h = i.g !== g ? `<div class="sr-grp">${i.g}</div>` : ''; g = i.g; return h + `<button class="menu-item sr-item" type="button" role="option" data-i="${items.indexOf(i)}">${i.logo ? logo(i.logo) : ''}${esc(i.t)}${i.sub ? `<span class="hint">${i.sub}</span>` : ''}</button>`; }).join('')
      : `<p class="basis" style="padding:10px 14px 14px">Nothing matches "${esc(q)}".</p>`;
  };
  input.addEventListener('input', paint);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') el.querySelector('.sr-item')?.click(); if (e.key === 'ArrowDown') { e.preventDefault(); el.querySelector('.sr-item')?.focus(); } });
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-i]'); if (!b) return;
    const i = items[+b.dataset.i]; closePop(false);
    if (i.k === 'metric') openSheet('metric', i.id, { from: anchor });
    else if (i.k === 'ad') { if (PAGE === 'ads') openSheet('ad', i.id, { from: anchor }); else location.href = `ads.html?sheet=ad:${i.id}`; }
    else if (i.k === 'order') toast(`${i.t}: open it from the ad it credits (BF Bundle | Video A, Orders).`);
    else location.href = i.go;
  });
  paint();
}

/* ---- Suggestions (optional layer, default Data only) ---- */
function sugPanel() {
  const p = $('#sugpanel');
  if (state.mode !== 'sug') { p.classList.remove('open'); return; }
  const word = { cut: ['Cut', 'circle-x'], raise: ['Scale', 'arrow-up-right'], trim: ['Trim', 'minus'], refresh: ['Refresh', 'refresh'], wait: ['Wait', 'minus'] };
  const groups = {};
  D.buyer.forEach(r => { const k = r.adset || r.name; (groups[k] = groups[k] || []).push(r); });
  p.innerHTML = `<div class="sp-head"><h2 class="h3">Suggestions</h2><span class="muted" style="font-size:12px">${D.buyer.length} touch this brand</span><button class="icon-btn" style="margin-left:auto" type="button" data-sugx aria-label="Back to Data only">${ic('x', 18)}</button></div>
    <div class="sp-body"><p class="basis" style="padding:10px 0">Rules judge 7 days. Acting goes through the same confirm and Undo as the tree.</p>
    ${Object.entries(groups).map(([g, rs]) => `<p class="sv-title" style="margin:14px 0 4px">${esc(g)}</p>${rs.map(r => { const w = word[r.kind] || ['Look', 'minus']; return `<div class="sug"><span class="act">${ic(w[1], 16)}${w[0]}: ${esc(r.name)}</span><span class="ink2">${esc(r.card?.because || r.rule)}</span><span class="basis">Rule: ${esc(r.rule)}. Window: 7 days.</span><span><button class="btn" type="button" data-sug="${r.key}" style="height:30px">${esc(r.card?.do || 'Review')}</button></span></div>`; }).join('')}`).join('')}</div>`;
  requestAnimationFrame(() => p.classList.add('open'));
  p.onclick = e => {
    if (e.target.closest('[data-sugx]')) setMode('data');
    const b = e.target.closest('[data-sug]'); if (!b) return;
    const r = D.buyer.find(x => x.key === b.dataset.sug);
    const el = pop(b, `<div class="confirm"><b>${esc(r.card?.do || 'Review')}: ${esc(r.name)}</b><span class="live">Live status now: On, read 12:01 PM (sample)</span><span>${esc(r.card?.because || '')}</span><div class="acts"><button class="btn" type="button" data-no>Cancel</button><button class="btn primary" type="button" data-yes>${esc(r.card?.do || 'Do it')}</button></div></div>`, { label: 'Confirm', align: 'right', width: 340 });
    el?.addEventListener('click', ev => { if (ev.target.closest('[data-no]')) closePop(); if (ev.target.closest('[data-yes]')) { closePop(); toast(`${esc(r.card?.do || 'Done')}: ${esc(r.name)}. Logged in Changes (sample, no write).`, () => toast('Undone.')); } });
  };
}
function setMode(m) { state.mode = m; try { localStorage.setItem('cv-mode', m); } catch {} rerender(); }

/* ---- render ---- */
export function rerender() {
  scopeBar();
  if (PAGE === 'ads') renderAds($('#main')); else renderHome($('#main'));
  sugPanel();
  refreshSheets();
}

function wireShell() {
  document.addEventListener('click', e => {
    const s = e.target.closest('[data-soon]'); if (s) { e.preventDefault(); toast(`${s.textContent.trim()} is not part of this mock. Home and Ads are.`); return; }
    const sc = e.target.closest('[data-scope]'); if (sc) { scopePop(sc, sc.dataset.scope); return; }
    if (e.target.closest('[data-reset-model]')) { state.model = 'lpc'; writeScope(); rerender(); return; }
    const md = e.target.closest('[data-mode]'); if (md) { setMode(md.dataset.mode); return; }
    const ss = e.target.closest('[data-scope-sheet]'); if (ss) { openSheet('scope', 'all', { from: ss }); return; }
    const f = e.target.closest('[data-open]');
    if (f && !document.querySelector('.board.editing')?.contains(f)) { const [k, id] = f.dataset.open.split(':'); openSheet(k, id, { from: f }); return; }
  });
  $('#brandsw').onclick = e => brandPop(e.currentTarget);
  $('#bellbtn').onclick = e => bellPop(e.currentTarget);
  $('#avatarbtn').onclick = e => avatarPop(e.currentTarget);
  $('#mydaybtn').onclick = e => openSheet('myday', 'me', { from: e.currentTarget });
  $('#morebtn').onclick = e => morePop(e.currentTarget);
  $('#menubtn').onclick = e => menuPop(e.currentTarget);
  $('#searchbtn').onclick = () => searchPop();
  $('#eyebtn').onclick = toggleEye;
  try { if (localStorage.getItem('cv-eye') === '1') toggleEye(); } catch {}
  addEventListener('keydown', e => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
    if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) { e.preventDefault(); searchPop(); }
    if (e.key === '?' && !typing) keysHelp();
  });
  wireDefs(document);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme());
}

window.__cv = { scopePop, rerender };

(async function boot() {
  readState(); writeScope();
  try { await loadData(); }
  catch (err) {
    document.body.innerHTML = `<main style="padding:48px 24px;max-width:640px;margin:0 auto"><h1 style="font-size:25px">Could not load the sample numbers</h1><p style="margin-top:12px">${esc(err.message)}. Serve the profit folder over http and open this page again.</p></main>`;
    return;
  }
  shell(); wireShell(); rerender();
  /* open a sheet named in the address (shared links land on the same view) */
  const q = getQ();
  const want = q.sheet || document.body.dataset.sheet;
  if (want) {
    const parts = want.split(',');
    parts.forEach((p, i) => { const [k, id] = p.split(':'); openSheet(k, id, { instant: true, push: false, view: i === parts.length - 1 ? (q.sview || document.body.dataset.sview || null) : null }); });
    // a base entry under the sheet, so Back closes the sheet and never leaves the page
    const sv = q.sview || document.body.dataset.sview || null;
    setQ({ sheet: null, sview: null, sday: null });
    setQ({ sheet: want, sview: sv }, true);
    stack.forEach(e => { e.pushed = true; });
  }
  if (q.edit === '1' && PAGE === 'home') $('#customizebtn')?.click();
  document.body.dataset.ready = '1';
})();
