/* v6 Direction A "Refined": working mock. Shell, Home (tiles + edit mode + hourly panel), Ads > Meta (tree, ad sheet,
   Change sheet) and the metric sheet. Every number is read from ../../pages/_sample at boot; values the fixtures do not
   have yet are marked "(estimate)" and live in SUGGESTED below. Charts are hand-built SVG and never animate. Nothing here calls a
   live route; Save change writes to the sample activity list in memory only. */
import { BRAND_MARKS, sourceLogo } from '../../icons.js';
import { APP_NAME } from '../../config.js';

/* ------------------------------------------------------------------ basics */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MINUS = '−';
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const PHONE = matchMedia('(max-width: 760px)');
const HOVER = matchMedia('(hover: hover) and (pointer: fine)');
const PAGE = document.body.dataset.page;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let lastInput = 'pointer';
addEventListener('pointerdown', () => { lastInput = 'pointer'; }, true);
addEventListener('keydown', e => { if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) lastInput = 'key'; }, true);
const byKey = () => lastInput === 'key';

/* A spring as a CSS linear() easing, so drops and snaps are plain interruptible transitions. */
function springEase(duration = 0.35, bounce = 0.1) {
  const zeta = 1 - bounce, w0 = (2 * Math.PI) / duration, wd = w0 * Math.sqrt(1 - zeta * zeta);
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const t = (i / 40) * duration;
    const v = 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + ((zeta * w0) / wd) * Math.sin(wd * t));
    pts.push(+v.toFixed(4));
  }
  pts[pts.length - 1] = 1;
  return `linear(${pts.join(', ')})`;
}
const SPRING_DROP = springEase(0.35, 0.1);
const SPRING_SHEET = springEase(0.5, 0.2);

/* ------------------------------------------------------------------ format */
const money = (v, compact) => {
  if (v == null || Number.isNaN(v)) return '';
  if (v === 0) return '$0';
  const a = Math.abs(v), neg = v < 0 ? MINUS : '';
  if (compact && a >= 1000) return neg + '$' + (a / 1000).toFixed(a >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'K';
  return neg + '$' + (a >= 100 ? Math.round(a).toLocaleString('en-US') : a.toFixed(2));
};
const x2 = v => v.toFixed(2) + 'x';
const moneyG = v => (Number.isInteger(v) ? '$' + v.toLocaleString('en-US') : money(v));
const pctU = v => { const a = Math.abs(v * 100); return (a < 10 ? a.toFixed(1) : String(Math.round(a))) + '%'; };
const sgnPct = v => (Math.abs(v) < 0.0005 ? '' : v > 0 ? '+' : MINUS) + pctU(v);
const int = v => Math.round(v).toLocaleString('en-US');
const plural = (n, one, many) => `${int(n)} ${new Intl.PluralRules('en-US').select(n) === 'one' ? one : many}`;
const DAG = '<span class="est" data-tip="Sample estimate. The live read does not hold this yet.">(estimate)</span>';
function delta(cur, prev, basis) {
  if (prev == null || cur == null) return '';
  const d = (cur - prev) / prev;
  const zero = Math.abs(d) < 0.0005;
  const icn = zero ? 'minus' : d > 0 ? 'arrow-up-right' : 'arrow-down-right';
  return `<span class="delta">${ic(icn, 's14')}<span class="num">${zero ? '0.0%' : sgnPct(d)}</span></span> <span>${basis}</span>`;
}
/* goal gap in points or percent, never x */
function goalGap(value, goal, dir = 'up', kind = 'ratio') {
  const diff = value - goal;
  const better = dir === 'up' ? diff >= 0 : diff <= 0;
  const amt = kind === 'ratio' ? Math.abs(diff).toFixed(2) : money(Math.abs(diff));
  return { amt, signed: (diff >= 0 ? '+' : MINUS) + amt, word: diff >= 0 ? 'over' : 'under', pct: pctU(Math.abs(diff) / goal), better };
}
function status(better, dir) {
  return better ? `<span class="stat good">${ic('circle-check', 's14')}${dir === 'down' ? 'better' : 'on goal'}</span>`
    : `<span class="stat bad">${ic('alert-triangle', 's14')}${dir === 'down' ? 'worse' : 'under goal'}</span>`;
}
const dayName = d => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' });
const dayLong = d => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const hourLabel = h => (h % 12 === 0 ? 12 : h % 12) + (h < 12 ? ' AM' : ' PM');

/* ------------------------------------------------------------------ icons (Tabler, pinned) and logos */
const TABLER = 'https://cdn.jsdelivr.net/npm/@tabler/icons@3.44.0/icons/outline/';
const ICONS = ['home', 'speakerphone', 'photo', 'building-store', 'users', 'calendar-event', 'file-analytics', 'history', 'layout-grid',
  'users-group', 'coin', 'briefcase', 'checklist', 'settings', 'sun', 'moon', 'device-desktop', 'search', 'message-question', 'bell',
  'chevron-down', 'chevron-right', 'chevron-left', 'x', 'arrow-up-right', 'arrow-down-right', 'minus', 'circle-check', 'alert-triangle',
  'dots', 'grip-vertical', 'arrows-diagonal-2', 'plus', 'adjustments-horizontal', 'external-link', 'link', 'download', 'table',
  'chart-bar', 'pencil', 'arrow-back-up', 'arrows-maximize', 'arrows-minimize', 'menu-2', 'refresh', 'info-circle', 'columns-3', 'arrows-sort',
  'player-play', 'mail', 'share', 'eye-off', 'user', 'logout', 'check', 'arrow-left'];
const ic = (n, c = '') => `<svg class="ic ${c}" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><use href="#i-${n}"/></svg>`;
async function loadIcons() {
  const host = document.createElement('div');
  host.innerHTML = '<svg id="sprite" width="0" height="0" style="position:absolute" aria-hidden="true"></svg>';
  document.body.prepend(host.firstChild);
  const texts = await Promise.all(ICONS.map(n => fetch(TABLER + n + '.svg').then(r => (r.ok ? r.text() : '')).catch(() => '')));
  $('#sprite').innerHTML = texts.map((t, i) => {
    const m = t.match(/<svg[^>]*>([\s\S]*?)<\/svg>/);
    return m ? `<symbol id="i-${ICONS[i]}" viewBox="0 0 24 24">${m[1]}</symbol>` : '';
  }).join('');
}
function logo(id, size = 14) {
  const slug = { google: 'googleads' }[id] || id;
  const m = BRAND_MARKS[slug];
  if (!m) return '';
  const fill = slug === 'tiktok' || slug === 'x' ? 'var(--ink)' : m.hex;
  return `<svg class="logo" width="${size}" height="${size}" viewBox="0 0 24 24" role="img" aria-label="${m.title}"><path fill="${fill}" d="${m.d}"/></svg>`;
}

/* ------------------------------------------------------------------ data (sample world) */
const F = {};
const FILES = ['season-war', 'hub-paid-meta', 'hub-paid-google', 'overview', 'hub-store', 'hub-paid-all', 'ad-days', 'activities', 'brands', 'brand-rules', 'client'];
/* Values the fixtures do not have yet (brief section 18). Every use says "(estimate)" in words. */
const SUGGESTED = { newCustToday: 68, newRevToday: 5920, metaToday: 2170, googleToday: 530, ySales: 9940, ySpend: 2650 };
let D;
function buildModel() {
  const sw = F['season-war'], meta = F['hub-paid-meta'].brands[0], goog = F['hub-paid-google'].brands[0];
  const ov = F.overview.accounts[0], store = F['hub-store'].brands[0].cur, storePrev = F['hub-store'].brands[0].prev;
  const all = F['hub-paid-all'].brands[0], rules = F['brand-rules'].rules, client = F.client;
  const prevRows = client._windows['2026-11-14..2026-11-20'].rows;
  /* today by hour; yesterday is shaped like today and sums to the suggested total */
  const H = sw.live.hours;
  const wob = [1.04, 0.97, 1.02, 0.99, 1.03, 0.96, 1.01, 1.02, 0.98, 1.0, 1.01, 0.99, 1.0];
  const yRaw = H.map((h, i) => h.sales * wob[i]);
  const yK = SUGGESTED.ySales / yRaw.reduce((a, b) => a + b, 0);
  const gPerHour = SUGGESTED.googleToday / H.length;
  let cs = 0, cp = 0, cy = 0;
  const hours = Array.from({ length: 24 }, (_, h) => {
    const r = H.find(x => x.hour === h);
    if (!r) return { i: h, label: hourLabel(h), future: true };
    cs += r.sales; cp += r.spend; const ys = Math.round(yRaw[h] * yK); cy += ys;
    return { i: h, label: hourLabel(h), sales: r.sales, spend: r.spend, orders: r.orders, google: gPerHour, meta: r.spend - gPerHour, extra: 0,
      cmp: ys, cumSales: cs, cumSpend: cp, cumCmp: cy, mer: cs / cp, partial: h === 12 };
  });
  let ds = 0, dp = 0;
  const pmer = prevRows.map(r => r.sales / r.spend);
  const days = ov.series.map((r, i) => {
    const s = all.series[i];
    ds += r.sales; dp += r.spend;
    const extra = r.spend - s.meta - s.google;
    return { i, date: r.date, label: dayName(r.date) + ' ' + +r.date.slice(8), sales: r.sales, spend: r.spend, meta: s.meta, google: s.google, extra,
      orders: r.orders, newOrders: r.new_orders, newRev: r.new_rev, cmp: prevRows[i].sales, cmpSpend: prevRows[i].spend, cmpMer: pmer[i],
      prev: prevRows[i], cumSales: ds, cumSpend: dp, mer: r.sales / r.spend, dayMer: r.sales / r.spend, weekend: [0, 6].includes(new Date(r.date + 'T12:00:00').getDay()),
      sale: r.date >= sw.sale.start && r.date <= sw.sale.end };
  });
  const saleDays = days.filter(d => d.sale);
  const saleMer = saleDays.reduce((a, d) => a + d.sales, 0) / saleDays.reduce((a, d) => a + d.spend, 0);
  const acts = F.activities.rows.filter(r => r.act_id === sw.act_id && r.manual);
  return {
    sw, meta, goog, ov, store, storePrev, all, rules, client, hours, days, saleMer, acts,
    asOf: '12:02 PM',
    goals: { mer: sw.goals_list.find(g => g.metric === 'mer').target, be: sw.war.thresholds.hold, saleSales: sw.goals_list.find(g => g.metric === 'revenue').target,
      metaRoas: rules.goal_meta, cpa: rules.target_cpa, ncpa: rules.goal_ncpa, cpl: rules.goal_cpl, amer: ov.goals.amer, monthSales: ov.goals.sales, monthSpend: ov.goals.spend },
    today: { sales: sw.live.today.sales, spend: sw.live.today.spend, mer: sw.live.today.mer, orders: sw.live.today.orders },
    week: ov.window, prev: ov.prev, mtd: client.mtd,
  };
}
/* window values for tiles, by range */
function V(range) {
  const g = D.goals;
  if (range === 'today') {
    const t = D.today, nc = SUGGESTED.newCustToday;
    return { range, basis: 'vs same hours yesterday', sales: t.sales, salesPrev: SUGGESTED.ySales, spend: t.spend, spendPrev: SUGGESTED.ySpend, mer: t.sales / t.spend,
      merPrev: SUGGESTED.ySales / SUGGESTED.ySpend, orders: t.orders, aov: t.sales / t.orders, newCust: nc, ncpa: t.spend / nc, amer: SUGGESTED.newRevToday / t.spend,
      meta: SUGGESTED.metaToday, google: SUGGESTED.googleToday, extra: 0, dag: true, merGoal: g.mer, merGoalName: 'Store MER goal, sale plan', be: g.be };
  }
  const w = D.week, p = D.prev;
  return { range, basis: 'vs Nov 14 to 20', sales: w.sales, salesPrev: p.sales, spend: w.spend, spendPrev: p.spend, mer: w.sales / w.spend, merPrev: p.sales / p.spend,
    orders: w.orders, ordersPrev: p.orders, aov: w.sales / w.orders, aovPrev: p.sales / p.orders, newCust: w.new_orders, newCustPrev: p.new_orders,
    ncpa: w.spend / w.new_orders, ncpaPrev: p.spend / p.new_orders, amer: w.new_rev / w.spend, amerPrev: p.new_rev / p.spend,
    meta: w.meta_spend, google: w.google_spend, extra: w.ad_expense, dag: false, merGoal: null, be: null };
}

/* ------------------------------------------------------------------ state in the URL */
const Q = new URLSearchParams(location.search);
const DEF = { index: { range: 'today' }, ads: { range: '7d', tab: 'meta', open: 'cmp_nl_bfcm,as_nl_np' }, metric: { range: '7d', sheet: 'metric:store_mer', sview: 'breakdown' } }[PAGE] || {};
for (const [k, v] of Object.entries(DEF)) if (!Q.has(k)) Q.set(k, v);
const S = { range: Q.get('range'), model: Q.get('model') || 'lastPlatformClick', cmp: Q.get('cmp') || 'default' };
function writeURL(push) {
  const qs = '?' + Q.toString();
  if (push) history.pushState(history.state, '', qs); else history.replaceState(history.state, '', qs);
}
const brandParam = 'northlake-golf';
Q.set('brand', brandParam);

/* theme: Light, Dark, System. ?theme= wins for screenshots; local storage is a convenience only */
function getTheme() { try { return Q.get('theme') || localStorage.getItem('v6a.theme') || 'system'; } catch { return Q.get('theme') || 'system'; } }
function applyTheme(t) {
  if (t === 'system') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', t);
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  $$('meta[name="theme-color"]').forEach(m => m.remove());
  const m = document.createElement('meta'); m.name = 'theme-color'; m.content = dark ? '#13110F' : '#FAF8F4'; document.head.appendChild(m);
}
applyTheme(getTheme());

/* ------------------------------------------------------------------ popovers, tooltips, sheets, toasts */
let pop = null, popTrig = null;
function openPop(trig, html, { cls = '', align = 'left', onOpen, role = 'dialog' } = {}) {
  const same = popTrig === trig;
  closePop(true);
  if (same) return;
  const el = document.createElement('div');
  el.className = 'pop ' + cls; el.setAttribute('role', role); el.innerHTML = html;
  document.body.appendChild(el);
  const r = trig.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
  let left = align === 'right' ? r.right - w : r.left;
  left = clamp(left, 8, innerWidth - w - 8);
  let top = r.bottom + 6;
  if (top + h > innerHeight - 8 && r.top - h - 6 > 8) top = r.top - h - 6;
  el.style.left = left + 'px'; el.style.top = top + 'px';
  el.style.transformOrigin = `${align === 'right' ? 'right' : 'left'} ${top < r.top ? 'bottom' : 'top'}`;
  const instant = byKey();
  if (instant) el.classList.add('kbd');
  el.getBoundingClientRect();
  el.classList.add('open');
  pop = el; popTrig = trig; trig.setAttribute('aria-expanded', 'true');
  onOpen?.(el);
  if (instant || PHONE.matches) (el.querySelector('[aria-checked="true"], [aria-current="true"]') || el.querySelector('button, input, a'))?.focus({ preventScroll: true });
  return el;
}
function closePop(instant, refocus) {
  if (!pop) return;
  const el = pop, t = popTrig;
  pop = null; popTrig = null;
  t?.setAttribute('aria-expanded', 'false');
  el.classList.remove('open'); el.style.pointerEvents = 'none';
  if (instant || el.classList.contains('kbd') || RM.matches) el.remove();
  else setTimeout(() => el.remove(), 320);
  if (refocus) t?.focus();
}
document.addEventListener('pointerdown', e => {
  if (pop && !pop.contains(e.target) && !popTrig?.contains(e.target)) closePop();
});

let tipEl = null, tipTimer = 0, warmUntil = 0;
function showTip(t) {
  const text = t.dataset.tip; if (!text) return;
  if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'tip'; tipEl.setAttribute('role', 'tooltip'); document.body.appendChild(tipEl); }
  tipEl.textContent = text;
  tipEl.classList.remove('on', 'warm');
  const r = t.getBoundingClientRect();
  tipEl.style.left = '0px'; tipEl.style.top = '0px';
  const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  tipEl.style.left = clamp(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8) + 'px';
  tipEl.style.top = (r.top - h - 6 < 8 ? r.bottom + 6 : r.top - h - 6) + 'px';
  if (Date.now() < warmUntil) tipEl.classList.add('warm');
  tipEl.getBoundingClientRect();
  tipEl.classList.add('on');
}
function hideTip() { clearTimeout(tipTimer); if (tipEl?.classList.contains('on')) { warmUntil = Date.now() + 600; tipEl.classList.remove('on', 'warm'); } }
document.addEventListener('pointerover', e => {
  const t = e.target.closest('[data-tip]'); if (!t || !HOVER.matches) return;
  clearTimeout(tipTimer);
  tipTimer = setTimeout(() => showTip(t), Date.now() < warmUntil ? 0 : 350);
});
document.addEventListener('pointerout', e => { if (e.target.closest('[data-tip]')) hideTip(); });
document.addEventListener('focusin', e => { const t = e.target.closest?.('[data-tip]'); if (t && byKey()) showTip(t); });
document.addEventListener('focusout', hideTip);

const stack = [];
let scrim;
function ensureScrim() {
  if (scrim) return scrim;
  scrim = document.createElement('div'); scrim.className = 'scrim';
  scrim.addEventListener('click', () => closeTop());
  document.body.appendChild(scrim);
  return scrim;
}
/* open a sheet: right side panel on desktop, bottom sheet on phone. Each sheet is one history entry, so Back closes it. */
function openSheet({ key, cls = '', html, onOpen, drag = true, url = {}, instant, history: hist = 'push' }) {
  ensureScrim();
  const el = document.createElement('aside');
  el.className = 'side ' + cls; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.dataset.key = key;
  el.innerHTML = (drag ? '<div class="handle" aria-hidden="true"></div>' : '') + html;
  document.body.appendChild(el);
  const inst = instant ?? byKey();
  const opener = document.activeElement;
  el._opener = opener;
  if (inst) { el.classList.add('instant'); scrim.classList.add('instant'); } else scrim.classList.remove('instant');
  el.getBoundingClientRect();
  el.classList.add('open');
  scrim.classList.add('on');
  if (stack.length) el.classList.add('stack');
  stack.push(el);
  for (const [k, v] of Object.entries(url)) Q.set(k, v);
  if (hist === 'push') history.pushState({ depth: stack.length - 1 }, '', '?' + Q.toString());
  else if (hist === 'initial') { const base = new URLSearchParams(Q); for (const k of Object.keys(url)) base.delete(k); history.replaceState(null, '', '?' + base); history.pushState({ depth: 0 }, '', '?' + Q.toString()); }
  el._urlKeys = Object.keys(url);
  if (inst) setTimeout(() => { el.classList.remove('instant'); scrim.classList.remove('instant'); }, 30);
  onOpen?.(el);
  wireSheetDrag(el);
  if (byKey()) (el.querySelector('[data-autofocus]') || el.querySelector('.xbtn'))?.focus({ preventScroll: true });
  else { el.tabIndex = -1; (el.querySelector('[data-autofocus]') || el).focus({ preventScroll: true }); }
  return el;
}
function closeTop(viaHistory) {
  const el = stack[stack.length - 1]; if (!el) return;
  if (!viaHistory && history.state && history.state.depth === stack.length - 1) { history.back(); return; }
  stack.pop();
  el._urlKeys?.forEach(k => Q.delete(k));
  if (!viaHistory) history.replaceState(history.state, '', '?' + Q.toString());
  const inst = byKey() || RM.matches;
  el.classList.add('closing'); el.classList.remove('open'); el.style.pointerEvents = 'none';
  if (inst) el.classList.add('instant');
  el.style.transform = '';
  if (!stack.length) { scrim.classList.toggle('instant', inst); scrim.classList.remove('on'); scrim.style.opacity = ''; }
  setTimeout(() => el.remove(), inst ? 0 : (PHONE.matches ? 320 : 200));
  el._onClose?.();
  el._opener?.focus?.({ preventScroll: true });
}
addEventListener('popstate', e => {
  const depth = e.state?.depth ?? -1;
  while (stack.length > depth + 1) closeTop(true);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (pop) { closePop(true, true); e.preventDefault(); return; }
    if (stack.length) { lastInput = 'key'; closeTop(); e.preventDefault(); }
  }
  if (e.key === 'Tab' && stack.length && !pop) {
    const el = stack[stack.length - 1];
    const f = $$('button:not([disabled]), a[href], input, textarea, [tabindex="0"]', el).filter(n => n.offsetParent !== null);
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { f[f.length - 1].focus(); e.preventDefault(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { f[0].focus(); e.preventDefault(); }
  }
});
/* phone: drag the handle or header down to close; the body scrolls and never closes the sheet */
function wireSheetDrag(el) {
  const zones = [el.querySelector('.handle'), el.querySelector('.sh-h')].filter(Boolean);
  zones.forEach(z => z.addEventListener('pointerdown', e => {
    if (!PHONE.matches || e.target.closest('button, a, input')) return;
    const id = e.pointerId, y0 = e.clientY, h = el.offsetHeight;
    let dy = 0, samples = [{ y: y0, t: performance.now() }];
    z.setPointerCapture(id);
    el.classList.add('dragging');
    const move = ev => {
      if (ev.pointerId !== id) return;
      const raw = ev.clientY - y0;
      dy = raw < 0 ? raw * 0.2 : raw;
      el.style.transform = `translateY(${dy}px)`;
      scrim.style.opacity = String(clamp(1 - dy / h, 0, 1));
      samples.push({ y: ev.clientY, t: performance.now() }); if (samples.length > 6) samples.shift();
    };
    const up = ev => {
      if (ev.pointerId !== id) return;
      z.removeEventListener('pointermove', move); z.removeEventListener('pointerup', up); z.removeEventListener('pointercancel', up);
      const a = samples[0], b = samples[samples.length - 1];
      const v = (b.y - a.y) / Math.max(1, b.t - a.t);
      el.classList.remove('dragging');
      if (dy > h * 0.4 || v > 0.11) {
        if (RM.matches) { el.style.transition = 'opacity 150ms ease'; }
        else el.style.transition = 'transform 300ms var(--ease-drawer)';
        el.style.transform = 'translateY(100%)';
        scrim.style.opacity = '';
        closeTop();
        setTimeout(() => { el.style.transition = ''; }, 320);
      } else {
        el.style.transition = RM.matches ? 'none' : `transform 500ms ${SPRING_SHEET}`;
        el.style.transform = '';
        scrim.style.opacity = '';
        setTimeout(() => { el.style.transition = ''; }, 520);
      }
    };
    z.addEventListener('pointermove', move); z.addEventListener('pointerup', up); z.addEventListener('pointercancel', up);
  }));
}
function toast(msg, { undo, ms = 8000 } = {}) {
  let host = $('.toasts');
  if (!host) { host = document.createElement('div'); host.className = 'toasts'; host.setAttribute('aria-live', 'polite'); document.body.appendChild(host); }
  const t = document.createElement('div'); t.className = 'toast';
  t.innerHTML = `<span>${msg}</span>${undo ? '<button type="button" class="press">Undo</button>' : ''}`;
  host.appendChild(t);
  let left = ms, last = Date.now(), paused = false, timer;
  const tick = () => { if (!paused) { left -= Date.now() - last; } last = Date.now(); if (left <= 0) return dismiss(); timer = setTimeout(tick, 200); };
  const dismiss = () => { clearTimeout(timer); t.classList.add('out'); setTimeout(() => t.remove(), RM.matches ? 200 : 400); };
  t.addEventListener('pointerenter', () => { paused = true; }); t.addEventListener('pointerleave', () => { paused = false; last = Date.now(); });
  document.addEventListener('visibilitychange', () => { paused = document.hidden; last = Date.now(); });
  t.querySelector('button')?.addEventListener('click', () => { undo(); dismiss(); });
  tick();
}
const announce = msg => { let a = $('#live'); if (!a) { a = document.createElement('div'); a.id = 'live'; a.className = 'sr'; a.setAttribute('aria-live', 'assertive'); document.body.appendChild(a); } a.textContent = ''; setTimeout(() => { a.textContent = msg; }, 30); };

/* ------------------------------------------------------------------ the goal rule (signature) */
function goalRule({ value, goal, goalName, be, beName, dir = 'up', color = 'var(--s-store)', fmt = x2, noGoalText }) {
  const max = Math.max(goal ? goal * 1.5 : value * 1.4, value * 1.1, be ? be * 1.3 : 0);
  const p = v => clamp((v / max) * 100, 0, 100);
  const lab = (v, text, cls) => { const pv = p(v); return pv > 55 ? `<span class="${cls}" style="right:${100 - pv}%;max-width:${pv}%" title="${text}">${text}</span>` : `<span class="${cls}" style="left:${pv}%;max-width:${100 - pv}%" title="${text}">${text}</span>`; };
  return `<div class="gr" role="img" aria-label="${esc(fmt(value))}${goal ? ', ' + esc(goalName) + ' ' + esc(fmt(goal)) : ', no goal set'}">
    ${goal ? `<div class="gr-labels">${lab(goal, esc(goalName) + ' ' + fmt(goal), '')}</div>` : ''}
    <div class="gr-track"><span class="base"></span><span class="fill" style="width:${p(value)}%;background:${color}"></span>
      ${be ? `<span class="be" style="left:${p(be)}%"></span>` : ''}${goal ? `<span class="notch" style="left:${p(goal)}%"></span>` : ''}</div>
    ${be ? `<div class="gr-labels">${lab(be, esc(beName) + ' ' + fmt(be), '')}</div>` : ''}
    ${!goal && noGoalText ? `<div class="gr-dist muted">${noGoalText}</div>` : ''}
  </div>`;
}
function smallRule(value, goal, dir = 'up', kind = 'meta') {
  const max = Math.max(goal ? goal * 1.5 : value * 1.4, value * 1.1);
  const tip = goal ? `${dir === 'down' ? 'Lower is better. ' : ''}Goal ${kind === 'money' ? moneyG(goal) : x2(goal)}` : 'No goal set';
  return `<span class="gr-sm ${kind === 'money' ? '' : kind}" data-tip="${tip}" aria-hidden="true"><span class="base"></span><span class="fill" style="width:${clamp(value / max * 100, 0, 100)}%"></span>${goal ? `<span class="notch" style="left:${goal / max * 100}%"></span>` : ''}</span>`;
}

/* ------------------------------------------------------------------ shell */
const NAV1 = [['home', 'Home', 'index.html'], ['speakerphone', 'Ads', 'ads.html'], ['photo', 'Creative'], ['building-store', 'Store'], ['users', 'Customers']];
const NAV2 = [['calendar-event', 'Plan'], ['file-analytics', 'Reports'], ['history', 'Changes']];
const NAV3 = [['layout-grid', 'All brands'], ['users-group', 'Team'], ['coin', 'Money'], ['briefcase', 'Clients']];
const CUR = PAGE === 'ads' ? 'Ads' : 'Home';
function navItem([icn, label, href, count]) {
  const cur = label === CUR;
  return `<a href="${href || '#'}" ${href ? '' : 'data-soon'} ${cur ? 'aria-current="page"' : ''}>${ic(icn)}<span>${label}</span>${count ? `<span class="count num">${count}</span>` : ''}</a>`;
}
function shellHTML() {
  const th = getTheme();
  return `<div class="app">
  <nav class="rail" aria-label="Main">
    <div class="mark">${sourceLogo('app', 24)}<span>${APP_NAME}</span></div>
    <div class="nav">${NAV1.map(navItem).join('')}</div>
    <div class="nav">${NAV2.map(navItem).join('')}</div>
    <div class="nav agency"><div class="nav-h">Agency</div>${NAV3.map(navItem).join('')}</div>
    <div class="rail-foot">
      <div class="person"><span class="avatar">SR</span><span>Sam Rivera</span></div>
      <a href="#" data-soon class="ghost">${ic('settings')}Settings</a>
      <div class="theme-switch" role="group" aria-label="Theme">
        <button type="button" data-theme-set="light" aria-pressed="${th === 'light'}" aria-label="Light">${ic('sun', 's16')}</button>
        <button type="button" data-theme-set="dark" aria-pressed="${th === 'dark'}" aria-label="Dark">${ic('moon', 's16')}</button>
        <button type="button" data-theme-set="system" aria-pressed="${th === 'system'}" aria-label="System">${ic('device-desktop', 's16')}</button>
      </div>
    </div>
  </nav>
  <div class="main">
    <header class="topbar">
      <button type="button" class="brandsw press" id="brandBtn" aria-haspopup="dialog" aria-expanded="false"><span class="bav">NG</span><span class="bname">Northlake Golf</span>${ic('chevron-down', 's16')}</button>
      <label class="search"><span class="sr">Search</span>${ic('search', 's16')}<input id="searchIn" placeholder="Search campaigns, ads, orders" autocomplete="off"><span class="kbd">Ctrl K</span></label>
      <span class="top-sp"></span>
      <button type="button" class="iconbtn s-icon press" id="searchM" aria-label="Search">${ic('search')}</button>
      <button type="button" class="ghost ask press" id="askBtn">${ic('message-question')}Ask</button>
      <button type="button" class="ghost myday-t press" id="myDayBtn">My day <span class="cnt num">4</span></button>
      <button type="button" class="iconbtn myday-i press" id="myDayM" aria-label="My day, 4 waiting">${ic('checklist')}<span class="cnt num">4</span></button>
      <button type="button" class="iconbtn press" id="bellBtn" aria-label="Notifications, 6 unread" aria-haspopup="dialog" aria-expanded="false">${ic('bell')}<span class="cnt num">6</span></button>
      <button type="button" class="iconbtn me press" id="meBtn" aria-label="Account menu" aria-haspopup="menu" aria-expanded="false"><span class="avatar">SR</span></button>
    </header>
    <div class="scroll" id="scroll"><main class="page" id="page"></main></div>
  </div>
</div>
<nav class="tabbar" aria-label="Main">
  <a href="index.html" ${CUR === 'Home' ? 'aria-current="page"' : ''}>${ic('home')}Home</a>
  <a href="ads.html" ${CUR === 'Ads' ? 'aria-current="page"' : ''}>${ic('speakerphone')}Ads</a>
  <a href="#" data-soon>${ic('photo')}Creative</a>
  <a href="#" data-soon>${ic('building-store')}Store</a>
  <button type="button" id="moreBtn">${ic('menu-2')}More</button>
</nav>`;
}
const RANGES = { today: 'Today so far, through 12:02 PM', '7d': 'Last 7 days: Nov 21 to 27' };
const RANGES_SHORT = { today: 'Today', '7d': 'Last 7 days' };
const CMP = { today: ['vs same hours yesterday', '(Fri Nov 27)', 'vs yesterday'], '7d': ['vs Nov 14 to 20', '(same weekdays)', 'vs Nov 14 to 20'] };
const MODELS = { lastPlatformClick: 'Last platform click', firstClick: 'First click', lastClick: 'Last click', linear: 'Linear', meta: "Meta's own count", google: "Google's own count" };
function controlsHTML({ attribution = true, rangeLocked } = {}) {
  const c = CMP[S.range];
  const m = MODELS[S.model];
  const plat = S.model === 'meta' ? logo('meta') + ' ' : S.model === 'google' ? logo('google') + ' ' : '';
  return `<button type="button" class="ctl press" id="dateBtn" aria-haspopup="dialog" aria-expanded="false">${ic('calendar-event', 's16')}<span class="long">${RANGES[S.range]}</span><span class="hide-d">${RANGES_SHORT[S.range]}</span>${ic('chevron-down', 's16')}</button>
    <button type="button" class="ctl press" id="cmpBtn" aria-haspopup="menu" aria-expanded="false"><span class="long">${S.cmp === 'none' ? 'No compare' : c[0] + ' <span class="sub">' + c[1] + '</span>'}</span><span class="hide-d">${S.cmp === 'none' ? 'No compare' : c[2]}</span>${ic('chevron-down', 's16')}</button>
    ${attribution ? `<button type="button" class="ctl press" id="attrBtn" aria-haspopup="dialog" aria-expanded="false">${plat}<span class="long">${plat ? '' : 'Triple Whale, '}${m}</span><span class="hide-d">${plat ? m.replace("'s own count", '') : 'TW ' + m.replace('Last platform click', 'Last click')}</span>${ic('chevron-down', 's16')}</button>
    ${S.model !== 'lastPlatformClick' ? `<span class="chipreset hide-m">Not the brand default. <button type="button" id="attrReset">Reset</button></span>` : ''}` : ''}`;
}
function sourcesLine(list) {
  const shape = { live: ['live', 'Live'], sync: ['sync', 'Syncing'] };
  return `<div class="srcline" aria-label="Sources">${list.map(([id, name, t, st]) => `<span class="src ${st === 'sync' ? 'is-sync' : ''}">${logo(id)}${name} <span class="t num">${t}</span><span class="st ${shape[st][0]}" aria-hidden="true"></span>${shape[st][1]}</span>`).join('')}<span class="grow"></span>${modeSegHTML()}</div>
  <button type="button" class="stamp-m" id="stampM"><span>Updated 11:31 AM · 1 syncing · ${sugOn ? "Suggestions on" : "Data only"}</span><span class="grow"></span>${ic('chevron-right', 's16')}</button>`;
}
const SOURCES = [['shopify', 'Shopify', '12:02 PM', 'live'], ['meta', 'Meta', '11:58 AM', 'live'], ['google', 'Google Ads', '11:40 AM', 'live'], ['', 'Triple Whale', '11:31 AM', 'sync']];

function wireShell() {
  document.addEventListener('click', e => {
    const soon = e.target.closest('[data-soon]');
    if (soon) { e.preventDefault(); toast(`${soon.textContent.trim() || 'That page'} is not part of this mock.`, { ms: 3000 }); }
    const ts = e.target.closest('[data-theme-set]');
    if (ts) { const t = ts.dataset.themeSet; try { localStorage.setItem('v6a.theme', t); } catch {} Q.delete('theme'); applyTheme(t); $$('[data-theme-set]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.themeSet === t))); redrawCharts(); }
  });
  $('#brandBtn').addEventListener('click', e => openPop(e.currentTarget, brandPopHTML(), { cls: 'brandpop', onOpen: el => {
    const inp = el.querySelector('input');
    if (!PHONE.matches && !matchMedia('(pointer: coarse)').matches) inp.focus();
    inp.addEventListener('input', () => { const q = inp.value.toLowerCase(); $$('.brow', el).forEach(b => { b.hidden = !b.textContent.toLowerCase().includes(q); }); });
    el.addEventListener('keydown', ev => {
      const rows = $$('.brow:not([hidden])', el), i = rows.indexOf(document.activeElement);
      if (ev.key === 'ArrowDown') { (rows[i + 1] || rows[0]).focus(); ev.preventDefault(); }
      if (ev.key === 'ArrowUp') { (rows[i - 1] || rows[rows.length - 1]).focus(); ev.preventDefault(); }
    });
    el.addEventListener('click', ev => { const b = ev.target.closest('.brow'); if (b && b.getAttribute('aria-current') !== 'true') { closePop(true); toast(`${b.dataset.name} is outside this mock; it shows Northlake Golf only.`, { ms: 3500 }); } });
  } }));
  $('#bellBtn').addEventListener('click', e => openPop(e.currentTarget, bellHTML(), { cls: 'bellpop', align: 'right' }));
  $('#meBtn').addEventListener('click', e => openPop(e.currentTarget, `<div class="menu" role="menu">
      <button role="menuitem" data-soon>${ic('user', 's16')}Profile</button>
      <button role="menuitem" id="hideAmt">${ic('eye-off', 's16')}${document.body.classList.contains('hide-amounts') ? 'Show amounts' : 'Hide amounts'}</button>
      <div class="sep"></div><button role="menuitem" data-soon>${ic('logout', 's16')}Sign out</button></div>`, { align: 'right', role: 'menu', onOpen: el => {
    el.querySelector('#hideAmt').addEventListener('click', () => { document.body.classList.toggle('hide-amounts'); closePop(true); });
  } }));
  const myDay = () => openSheet({ key: 'myday', cls: 'w420 fit', url: { sheet: 'myday' }, html: myDayHTML() });
  $('#myDayBtn').addEventListener('click', myDay); $('#myDayM').addEventListener('click', myDay);
  $('#askBtn').addEventListener('click', () => openSheet({ key: 'ask', cls: 'w420', url: { sheet: 'ask' }, html: askHTML() }));
  $('#moreBtn').addEventListener('click', e => openPop(e.currentTarget, `<div class="menu" role="menu">${[...NAV1.slice(4), ...NAV2].map(([i, l]) => `<button role="menuitem" data-soon>${ic(i, 's16')}${l}</button>`).join('')}
    <div class="sep"></div><div class="mh">Agency</div>${NAV3.map(([i, l, , c]) => `<button role="menuitem" data-soon>${ic(i, 's16')}${l}${c ? ` <span class="cnt num">${c}</span>` : ''}</button>`).join('')}
    <div class="sep"></div><button role="menuitem" data-soon>${ic('settings', 's16')}Settings</button><button role="menuitem" data-soon>${ic('user', 's16')}Profile</button>
    <button role="menuitem" id="askM">${ic('message-question', 's16')}Ask</button></div>`, { role: 'menu', onOpen: el => {
    el.querySelector('#askM').addEventListener('click', () => { closePop(true); $('#askBtn').click(); });
  } }));
  const search = $('#searchIn');
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); search.focus(); search.select(); }
  });
  search.addEventListener('input', () => {
    const q = search.value.trim().toLowerCase();
    if (!q) { closePop(true); return; }
    const hits = allRows().filter(r => r.name.toLowerCase().includes(q) && r.kind !== 'rem').slice(0, 8);
    if (pop && popTrig === search.parentElement) pop.innerHTML = searchHTML(hits, q);
    else { lastInput = 'key'; openPop(search.parentElement, searchHTML(hits, q), { cls: 'kbd' }); search.focus(); }
  });
  search.addEventListener('keydown', e => { if (e.key === 'Enter') { const b = pop?.querySelector('button'); b?.click(); } });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-goto]');
    if (b) { closePop(true); location.href = 'ads.html?' + b.dataset.goto; }
  });
  $('#searchM').addEventListener('click', e => openPop(e.currentTarget, `<div class="brandpop"><div class="bs"><input placeholder="Search campaigns, ads, orders" id="searchM2"></div><div class="menu" id="sm2"></div></div>`, { onOpen: el => {
    const i = el.querySelector('input'); i.addEventListener('input', () => { const q = i.value.trim().toLowerCase(); el.querySelector('#sm2').innerHTML = q ? searchHTML(allRows().filter(r => r.name.toLowerCase().includes(q) && r.kind !== 'rem').slice(0, 8), q) : ''; });
  } }));
}
function searchHTML(hits, q) {
  if (!hits.length) return `<div class="menu"><div class="mh">No campaigns or ads match "${esc(q)}".</div></div>`;
  return `<div class="menu" role="listbox">${hits.map(r => `<button type="button" data-goto="${r.kind === 'ad' ? 'sheet=ad:' + r.id : 'open=' + [r.parent?.parent?.id, r.parent?.id, r.id].filter(Boolean).join(',')}">${ic(r.kind === 'ad' ? 'photo' : 'speakerphone', 's16')}<span>${esc(r.name)}</span><span class="muted" style="margin-left:auto;font-size:12px">${{ cmp: 'Campaign', set: 'Ad set', ad: 'Ad' }[r.kind]}</span></button>`).join('')}</div>`;
}
function brandPopHTML() {
  const rows = F.overview.accounts.map(a => {
    const cur = a.act_id === D.sw.act_id;
    const read = cur ? `${money(D.today.sales)} today, MER ${x2(D.today.mer)}` : `Last 7 days ${money(a.window.sales)}${a.window.mer ? ', MER ' + x2(a.window.mer) : ''}`;
    const b = F.brands.brands.find(x => x.id === a.act_id);
    const ini = a.name.replace(/&/g, '').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
    return `<button type="button" class="brow" data-name="${esc(a.name)}" ${cur ? 'aria-current="true"' : ''}><span class="bav" style="background:${b?.color || '#3D3731'}">${ini}</span><span><span>${esc(a.name)}</span><small class="num">${read}</small></span></button>`;
  });
  return `<div class="bs"><input type="search" placeholder="Find a brand" aria-label="Find a brand"></div>
    <div class="menu"><div class="mh">Pinned</div>${rows[0]}<div class="mh">All brands</div>${rows.slice(1).join('')}</div>`;
}
function bellHTML() {
  const row = (icn, text, when, link) => `<div class="bi">${ic(icn, 's16')}<span>${text}</span><span class="w num">${when}</span><span></span><a href="${link}">${link.includes('ads') ? 'Open Ads' : 'Open Home'}</a><span></span></div>`;
  return `<div class="grp">Today</div>
    ${row('refresh', 'Triple Whale is syncing. Credited sales on Ads are as of 11:31 AM.', '31 min ago', 'index.html')}
    <div class="grp">Waiting on your yes, all brands · 3 <span class="muted">(agency)</span></div>
    ${row('checklist', 'Copper Kettle Pets: Black Friday | All dogs budget $120 to $140/day.', '1 hr ago', 'index.html')}
    ${row('checklist', 'Harbor &amp; Pine: weekly report for Nov 16 to 22 is ready to send.', '2 hr ago', 'index.html')}
    ${row('checklist', 'Copper Kettle Pets: client update draft for Black Friday.', '3 hr ago', 'index.html')}
    <div class="grp">Earlier</div>
    ${row('history', 'Sam Rivera raised BFCM 2026 from $1,200/day to $1,500/day.', 'Fri 9:02 AM', 'ads.html')}
    ${row('history', 'Sam Rivera turned off Driver drop | Static.', 'Thu 2:15 PM', 'ads.html')}
    ${row('plus', 'Pat Doyle launched Past buyer | Video.', 'Wed 11:40 AM', 'ads.html')}
    ${row('calendar-event', 'Cyber Monday ads switch on Mon Nov 30.', 'Wed 9:00 AM', 'index.html')}`;
}
function myDayHTML() {
  return `<div class="sh-h"><div class="sh-top"><h2>My day</h2><span class="grow"></span><button class="xbtn" type="button" aria-label="Close" onclick="this.dispatchEvent(new CustomEvent('x',{bubbles:true}))">${ic('x')}</button></div></div>
  <div class="sh-body">
    <div class="subh">Waiting on you <span class="note">2</span></div>
    <ul class="list"><li style="grid-template-columns:1fr auto"><span>Copper Kettle Pets: Black Friday | All dogs budget $120 to $140/day</span><a href="#" data-soon>Review</a></li>
    <li style="grid-template-columns:1fr auto"><span>Harbor &amp; Pine: weekly report for Nov 16 to 22</span><a href="#" data-soon>Review</a></li></ul>
    <div class="subh">Rechecks due today <span class="note">1</span></div>
    <ul class="list"><li style="grid-template-columns:1fr auto"><span>Northlake Golf: Past buyer | Video, day 4 of 7</span><a href="ads.html?sheet=ad:ad_nl_112">Open</a></li></ul>
    <div class="subh">Scheduled today <span class="note">1</span></div>
    <ul class="list"><li style="grid-template-columns:1fr auto"><span>Northlake Golf: sale day read at 4 PM</span><span class="muted">4:00 PM</span></li></ul>
  </div>`;
}
function askHTML() {
  return `<div class="sh-h"><div class="sh-top">${ic('message-question')}<h2>Ask</h2><span class="grow"></span><button class="xbtn" type="button" aria-label="Close">${ic('x')}</button></div></div>
  <div class="sh-body"><p class="muted" style="max-width:52ch">Ask about any number on this page. Answers name their source and window. The mock does not call the model.</p>
  <div class="form" style="padding:16px 0"><label>Your question<textarea data-autofocus placeholder="Why is Meta cost per sale over goal this week?"></textarea></label><div><button class="btn primary press" type="button" data-soon>Ask</button></div></div></div>`;
}
document.addEventListener('x', () => closeTop());
document.addEventListener('click', e => { if (e.target.closest('.side .xbtn')) closeTop(); });

/* shared page header with pickers */
function wireControls(onChange) {
  const date = $('#dateBtn'), cmp = $('#cmpBtn'), attr = $('#attrBtn');
  date?.addEventListener('click', () => openPop(date, datePopHTML(), { cls: '', onOpen: el => {
    el.addEventListener('click', ev => {
      const b = ev.target.closest('[data-range]'); if (!b) return;
      const r = b.dataset.range;
      closePop(true, true);
      if (r !== 'today' && r !== '7d') { toast(`The sample world holds Today and Last 7 days only.`, { ms: 3500 }); return; }
      if (r !== S.range) { S.range = r; Q.set('range', r); writeURL(true); onChange('range'); }
    });
  } }));
  cmp?.addEventListener('click', () => {
    const c = CMP[S.range];
    const opts = S.range === 'today' ? [['default', c[0] + ' ' + c[1]], ['week', 'Same hours last week'], ['none', 'No compare']] : [['default', 'Previous period, Nov 14 to 20'], ['year', 'Previous year, Nov 21 to 27, 2025'], ['none', 'No compare']];
    openPop(cmp, `<div class="menu" role="menu">${opts.map(([k, l]) => `<button role="menuitemradio" aria-checked="${S.cmp === k}" data-cmp="${k}">${l}</button>`).join('')}</div>`, { role: 'menu', onOpen: el => el.addEventListener('click', ev => {
      const b = ev.target.closest('[data-cmp]'); if (!b) return;
      closePop(true, true);
      if (b.dataset.cmp === 'week' || b.dataset.cmp === 'year') { toast('That compare is not stored in the sample world.', { ms: 3000 }); return; }
      S.cmp = b.dataset.cmp; Q.set('cmp', S.cmp); writeURL(true); onChange('cmp');
    }) });
  });
  attr?.addEventListener('click', () => openPop(attr, attrPopHTML(), { cls: '', onOpen: el => {
    const r = el.querySelector('.r');
    el.addEventListener('pointerover', ev => { const b = ev.target.closest('[data-model]'); if (b) r.innerHTML = useWhen(b.dataset.model); });
    el.addEventListener('focusin', ev => { const b = ev.target.closest('[data-model]'); if (b) r.innerHTML = useWhen(b.dataset.model); });
    el.addEventListener('click', ev => {
      const b = ev.target.closest('[data-model]'); if (!b) return;
      closePop(true, true);
      S.model = b.dataset.model; Q.set('model', S.model); writeURL(true); onChange('model');
      if (S.model !== 'lastPlatformClick') toast('The sample world credits sales one way, so the numbers stay the same here.', { ms: 3500 });
    });
  } }));
  $('#attrReset')?.addEventListener('click', () => { S.model = 'lastPlatformClick'; Q.delete('model'); writeURL(true); onChange('model'); });
  $('#stampM')?.addEventListener('click', () => openSheet({ key: 'sources', cls: 'w420 fit', url: { sheet: 'sources' }, html: `<div class="sh-h"><div class="sh-top"><h2>Sources</h2><span class="grow"></span><button class="xbtn" type="button" aria-label="Close">${ic('x')}</button></div></div>
    <div class="sh-body"><ul class="list">${SOURCES.map(([id, n, t, st]) => `<li style="grid-template-columns:auto 1fr auto"><span>${logo(id, 16)}</span><span>${n}</span><span class="num">${t} · ${st === 'sync' ? 'Syncing' : 'Live'}</span></li>`).join('')}</ul>
    <div style="padding-top:12px"><button class="btn press" type="button" data-soon>${ic('refresh', 's16')}Refresh now</button></div></div>` }));
}
function useWhen(m) {
  const t = {
    lastPlatformClick: '<b>Use when</b> you judge ads day to day. The last ad platform a buyer clicked before ordering gets the sale.',
    firstClick: '<b>Use when</b> you want to see which ads open the door. The first click gets the sale.',
    lastClick: '<b>Use when</b> you want the last touch of any kind, email included, to get the sale.',
    linear: '<b>Use when</b> several ads share the path. Each click gets an equal part of the sale.',
    meta: "<b>Use when</b> you need to match Ads Manager. Meta's own count includes views and runs high.",
    google: "<b>Use when</b> you need to match Google Ads. Google's own count runs high next to Triple Whale.",
  }[m];
  return `<p>${t}</p><p class="muted">Window: shown once it is verified in code.</p>`;
}
function attrPopHTML() {
  const b = (k, l, lg = '') => `<button role="menuitemradio" aria-checked="${S.model === k}" data-model="${k}">${lg}${l}</button>`;
  return `<div class="attrpop"><div class="l menu"><div class="mh">Triple Whale</div>${b('lastPlatformClick', 'Last platform click')}${b('firstClick', 'First click')}${b('lastClick', 'Last click')}${b('linear', 'Linear')}
    <div class="sep"></div><div class="mh">Platform's own count</div>${b('meta', "Meta's own count", logo('meta', 16))}${b('google', "Google's own count", logo('google', 16))}</div>
    <div class="r">${useWhen(S.model)}</div></div><div class="pf">Changes credited sales and ROAS. Never changes spend.</div>`;
}
function datePopHTML() {
  const presets = [['today', 'Today'], ['yesterday', 'Yesterday'], ['7d', 'Last 7 days'], ['14d', 'Last 14 days'], ['30d', 'Last 30 days'], ['90d', 'Last 90 days'], ['mtd', 'Month to date'], ['lm', 'Last month'], ['sale', 'Sale: Nov 26 to 30'], ['custom', 'Custom']];
  const month = (y, m, name) => {
    const first = new Date(y, m, 1).getDay(), dim = new Date(y, m + 1, 0).getDate();
    let cells = '<tr>' + '<td></td>'.repeat(first);
    for (let d = 1; d <= dim; d++) {
      const iso = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const sel = S.range === 'today' ? iso === '2026-11-28' : iso === '2026-11-21' || iso === '2026-11-27';
      const inr = S.range === '7d' && iso > '2026-11-21' && iso < '2026-11-27';
      cells += `<td class="${sel ? 'sel' : inr ? 'in' : ''} ${iso > '2026-11-28' ? 'fut' : ''}"><span class="num">${d}</span></td>`;
      if ((first + d) % 7 === 0) cells += '</tr><tr>';
    }
    return `<table><caption>${name}</caption><thead><tr>${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${cells}</tr></tbody></table>`;
  };
  return `<div class="datepop"><div class="presets" role="menu">${presets.map(([k, l]) => `<button role="menuitemradio" aria-checked="${S.range === k}" data-range="${k}">${l}</button>`).join('')}</div>
    <div class="cal">${month(2026, 9, 'October 2026')}${month(2026, 10, 'November 2026')}</div></div>
    <div class="pf">Last N days ends yesterday. Times are Central.</div>`;
}

/* ------------------------------------------------------------------ charts */
let UID = 0;
function hatchDefs(id, color) {
  return `<pattern id="${id}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" style="fill:var(--surface)"/><line x1="0" y1="0" x2="0" y2="5" style="stroke:${color}" stroke-width="2.2"/></pattern>`;
}
const barPath = (x, y, w, h, up = true, r = 4) => {
  if (h <= 0.5) return '';
  r = Math.min(r, h, w / 2);
  return up ? `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
    : `M${x},${y}V${y + h - r}Q${x},${y + h} ${x + r},${y + h}H${x + w - r}Q${x + w},${y + h} ${x + w},${y + h - r}V${y}Z`;
};
const niceMax = v => { const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v / p; return (n <= 1.2 ? 1.2 : n <= 1.5 ? 1.5 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 3 ? 3 : n <= 4 ? 4 : n <= 5 ? 5 : n <= 6 ? 6 : n <= 8 ? 8 : 10) * p; };

/* The hourly panel: dollars band (sales up, spend down, one dollar scale), pin lane, running MER band. Also the day view. */
function drawHourly(box, st) {
  const W = Math.max(280, box.clientWidth), H = Math.max(240, box.clientHeight);
  const day = st.range !== 'today';
  const cols = day ? D.days : D.hours;
  const n = cols.length;
  const L = PHONE.matches ? 42 : 52, R = 10, T = 18;
  const pw = W - L - R, cw = pw / n;
  const axisH = 20, pinH = 26, gap = 12;
  const merH = Math.round(clamp(H * 0.27, 64, 120));
  const dollarsH = H - T - axisH - pinH - merH - gap * 2;
  const drawn = cols.filter(c => !c.future);
  const run = st.mode === 'run';
  const showCmp = S.cmp !== 'none';
  const upMax = niceMax(Math.max(...drawn.map(c => run ? Math.max(c.cumSales, showCmp ? c.cumCmp ?? 0 : 0, planCum(c, day)) : Math.max(c.sales, showCmp ? c.cmp ?? 0 : 0))));
  const downMax = run ? 0 : Math.max(...drawn.map(c => c.spend));
  const k = dollarsH / (upMax + downMax);
  const y0 = T + upMax * k;
  const id = 'h' + (++UID);
  const cx = i => L + cw * (i + 0.5);
  const bw = Math.min(cw * (day ? 0.5 : 0.62), day ? 44 : 22);
  let s = `<defs>${hatchDefs(id + 's', 'var(--s-store)')}${hatchDefs(id + 'g', 'var(--s-google)')}${hatchDefs(id + 'o', 'var(--s-other)')}</defs>`;
  /* weekend tint (day view) */
  if (day) cols.forEach((c, i) => { if (c.weekend) s += `<rect x="${L + cw * i}" y="${T - 6}" width="${cw}" height="${H - T - axisH + 6}" style="fill:var(--sunk)"/>`; });
  /* grid + ticks */
  [0.5, 1].forEach(f => { const y = y0 - upMax * f * k; s += `<line class="grid-l" x1="${L}" x2="${W - R}" y1="${y}" y2="${y}"/><text class="ax" x="${L - 6}" y="${y + 4}" text-anchor="end">${money(upMax * f, true)}</text>`; });
  s += `<text class="ax" x="${L - 6}" y="${y0 + 4}" text-anchor="end">$0</text>`;
  if (!run) s += `<text class="axl" x="${PHONE.matches ? 0 : L - 6}" y="${y0 + downMax * k + 4}" text-anchor="${PHONE.matches ? 'start' : 'end'}">Spend</text>`;
  s += `<text class="axl" x="${L}" y="${T - 6}">Sales</text>`;
  if (!run) {
    cols.forEach((c, i) => {
      const x = cx(i) - bw / 2;
      if (c.future) { s += `<line class="base-l" x1="${cx(i)}" x2="${cx(i)}" y1="${y0}" y2="${y0 + 4}"/>`; return; }
      const h = c.sales * k;
      s += `<path d="${barPath(x, y0 - h - 1, bw, h)}" style="fill:${c.partial ? `url(#${id}s)` : 'var(--s-store)'};${c.partial ? 'stroke:var(--s-store);stroke-width:1' : ''}"/>`;
      if (c.partial) { s += `<line x1="${x - 2}" x2="${x + bw + 2}" y1="${y0 - h - 1}" y2="${y0 - h - 1}" style="stroke:var(--ink)" stroke-width="2"/><text class="lab" x="${x + bw + 6}" y="${y0 - h + 16}">${c.label} so far</text>`; }
      /* spend hangs down: Meta solid, Google hatched, extra ad costs hatched gray; 2px gaps */
      let y = y0 + 1;
      const segs = [[c.meta, 'var(--s-meta)'], [c.google, `url(#${id}g)`], [c.extra, `url(#${id}o)`]].filter(z => z[0] > 0);
      segs.forEach(([v, fill], j) => { const hh = Math.max(1, v * k - (j < segs.length - 1 ? 2 : 0)); s += `<path d="${j === segs.length - 1 ? barPath(x, y, bw, hh, false, 3) : `M${x},${y}h${bw}v${hh}h${-bw}Z`}" style="fill:${fill}"/>`; y += hh + 2; });
    });
    if (showCmp && drawn.some(c => c.cmp)) {
      let d = '';
      drawn.forEach((c, i) => { const y = y0 - c.cmp * k, xa = L + cw * c.i, xb = xa + cw; d += (i ? `L${xa},${y}` : `M${xa},${y}`) + `L${xb},${y}`; });
      s += `<path d="${d}" fill="none" style="stroke:var(--s-compare)" stroke-width="1.5" stroke-dasharray="4 3"/>`;
      const lc = drawn[drawn.length - 1];
      if (!PHONE.matches) s += `<text class="lab" x="${L + cw * (lc.i + 1) + 4}" y="${y0 - lc.cmp * k - 4}">${day ? 'Nov 14 to 20' : 'Yesterday'}</text>`;
    }
  } else {
    const line = key => drawn.map((c, i) => `${i ? 'L' : 'M'}${cx(c.i)},${y0 - c[key] * k}`).join('');
    if (showCmp) {
      const area = drawn.map((c, i) => `${i ? 'L' : 'M'}${cx(c.i)},${y0 - c.cumSales * k}`).join('') + drawn.slice().reverse().map(c => `L${cx(c.i)},${y0 - c.cumCmp * k}`).join('') + 'Z';
      s += `<path d="${area}" style="fill:var(--s-compare);opacity:.16"/><path d="${line('cumCmp')}" fill="none" style="stroke:var(--s-compare)" stroke-width="1.5" stroke-dasharray="4 3"/>`;
    }
    const plan = drawn.map((c, i) => `${i ? 'L' : 'M'}${cx(c.i)},${y0 - planCum(c, day) * k}`).join('');
    s += `<path d="${plan}" fill="none" style="stroke:var(--ink)" stroke-width="1" stroke-dasharray="1 3"/>`;
    s += `<path d="${line('cumSales')}" fill="none" style="stroke:var(--s-store)" stroke-width="2"/>`;
    const lc = drawn[drawn.length - 1];
    s += `<text class="labk" x="${cx(lc.i) + 8}" y="${y0 - lc.cumSales * k + 4}">${money(lc.cumSales)}</text>`;
    s += `<text class="lab" x="${cx(lc.i) + 8}" y="${y0 - planCum(lc, day) * k + 4}">Sale plan pace${day ? '' : ' ' + money(planCum(lc, day))}</text>`;
  }
  s += `<line class="base-l" x1="${L}" x2="${W - R}" y1="${y0}" y2="${y0}"/>`;
  /* pin lane */
  const yP = T + dollarsH + gap, yPc = yP + pinH / 2;
  if (!PHONE.matches) s += `<text class="axl" x="${L - 6}" y="${yPc + 4}" text-anchor="end">Changes</text>`;
  const pins = day ? pinList() : [];
  if (!pins.length) {
    s += `<text class="ax" x="${L + 4}" y="${yPc + 4}">${PHONE.matches ? 'No changes today. Last: Fri Nov 27, 9:02 AM' : 'No changes today. Last: Fri Nov 27, 9:02 AM, BFCM 2026 budget $1,200 to $1,500/day (Sam Rivera)'}</text>`;
  } else pins.forEach(p => { const i = cols.findIndex(c => c.date === p.date); if (i >= 0) s += pinShape(p.kind, cx(i), yPc, p.tip); });
  /* running MER band */
  const yM0 = yP + pinH + gap, yM1 = yM0 + merH;
  const mk = merH / 4;
  const ym = v => yM1 - clamp(v, 0, 4) * mk;
  [0, 2, 4].forEach(v => { s += `<line class="grid-l" x1="${L}" x2="${W - R}" y1="${ym(v)}" y2="${ym(v)}"/><text class="ax" x="${L - 6}" y="${ym(v) + 4}" text-anchor="end">${v}x</text>`; });
  if (!PHONE.matches) s += `<text class="axl" x="${L + 4}" y="${yM0 - 3}">Running MER</text>`;
  const goal = D.goals.mer, be = D.goals.be;
  const covered = cols.map(c => (day ? c.sale : true));
  const ci = covered.indexOf(true);
  if (ci >= 0) {
    const xa = L + cw * ci, xb = W - R;
    s += `<line x1="${xa}" x2="${xb}" y1="${ym(goal)}" y2="${ym(goal)}" style="stroke:var(--ink)" stroke-width="1" stroke-dasharray="5 3"/><line x1="${xb - 1}" x2="${xb - 1}" y1="${ym(goal) - 7}" y2="${ym(goal) + 7}" style="stroke:var(--ink)" stroke-width="2"/>`;
    s += `<text class="lab" x="${xb - 6}" y="${ym(goal) - 5}" text-anchor="end">${PHONE.matches ? 'Goal 2.60x' : 'Store MER goal, sale plan ' + x2(goal)}</text>`;
    s += `<line x1="${xa}" x2="${xb}" y1="${ym(be)}" y2="${ym(be)}" style="stroke:var(--ink-2)" stroke-width="1" stroke-dasharray="1 3"/><text class="lab" x="${xb - 6}" y="${ym(be) + 13}" text-anchor="end">${PHONE.matches ? 'Break-even 2.00x' : 'Break-even, sale plan ' + x2(be)}</text>`;
    if (ci > 0) s += `<text class="ax" x="${L + 4}" y="${ym(0.5)}">No store MER goal for ${cols[0].label.split(' ')[0]} Nov ${cols[0].date.slice(8)} to ${cols[ci - 1].date.slice(8)}</text>`;
  }
  const mpts = drawn.map(c => [cx(c.i), ym(c.mer), c]);
  s += `<path d="${mpts.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join('')}" fill="none" style="stroke:var(--ink)" stroke-width="2" stroke-linejoin="round"/>`;
  const lp = mpts[mpts.length - 1];
  s += `<circle cx="${lp[0]}" cy="${lp[1]}" r="4" style="fill:${lp[2].partial ? 'var(--surface)' : 'var(--ink)'};stroke:var(--ink)" stroke-width="2"/><text class="labk" x="${lp[0] + 8}" y="${lp[1] - 6}">${x2(lp[2].mer)}</text>`;
  const cross = mpts.findIndex((p, i) => i > 0 && covered[p[2].i] && p[2].mer >= goal && mpts[i - 1][2].mer < goal);
  if (cross > 0) { const p = mpts[cross]; s += `<line x1="${p[0]}" x2="${p[0]}" y1="${p[1] - 4}" y2="${p[1] - 14}" style="stroke:var(--ink-2)"/><text class="lab" x="${p[0] - 4}" y="${p[1] - 18}" text-anchor="end">Crossed ${x2(goal)} at ${p[2].label}</text>`; }
  /* x axis on the shared column grid */
  cols.forEach((c, i) => {
    if (!day && i % (PHONE.matches ? 6 : 3)) return;
    s += `<text class="ax" x="${cx(i)}" y="${H - 4}" text-anchor="middle">${day ? (PHONE.matches ? c.label.split(' ')[0] : c.label) : c.label.replace(' ', ' ')}</text>`;
  });
  /* crosshair */
  s += `<g class="xh" style="display:none"><line y1="${T - 6}" y2="${H - axisH}" style="stroke:var(--ink-2)" stroke-width="1"/></g>`;
  s += `<rect class="hit" x="${L}" y="0" width="${pw}" height="${H}" fill="transparent"/>`;
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${day ? 'Sales, spend and MER by day' : 'Sales, spend and running MER by hour'}">${s}</svg>`;
  box._geom = { L, cw, n, cols, day };
}
function planCum(c, day) {
  /* the sale plan: $120,000 over Nov 26 to 30, spread evenly by day and by hour */
  const perDay = D.goals.saleSales / 5;
  if (!day) return (perDay / 24) * (c.i + 1);
  const saleBefore = D.days.filter(d => d.sale && d.i <= c.i).length;
  return saleBefore ? c.cumSales - D.days.filter(d => d.sale && d.i <= c.i).reduce((a, d) => a + d.sales, 0) + perDay * saleBefore : c.cumSales;
}
function pinList() {
  return D.acts.map(a => ({ date: a.event_time.slice(0, 10), kind: a.category === 'budget' ? 'up' : a.category === 'campaign_paused' ? 'off' : 'launch',
    tip: `${dayLong(a.event_time.slice(0, 10))}: ${a.object_name}, ${a.summary} (${a.actor})` }));
}
function pinShape(kind, x, y, tip) {
  const t = `<title>${esc(tip)}</title>`;
  if (kind === 'up') return `<g>${t}<path d="M${x},${y - 6}L${x + 6},${y + 5}H${x - 6}Z" style="fill:var(--ink)"/></g>`;
  if (kind === 'off') return `<g>${t}<circle cx="${x}" cy="${y}" r="5" style="fill:var(--surface);stroke:var(--ink)" stroke-width="1.75"/></g>`;
  if (kind === 'on') return `<g>${t}<circle cx="${x}" cy="${y}" r="5" style="fill:var(--ink)"/></g>`;
  return `<g>${t}<path d="M${x - 5},${y}H${x + 5}M${x},${y - 5}V${y + 5}" style="stroke:var(--ink)" stroke-width="2"/></g>`;
}
function readoutText(st, i) {
  const day = st.range !== 'today';
  const cols = day ? D.days : D.hours;
  const drawn = cols.filter(c => !c.future);
  if (i == null) {
    const c = drawn[drawn.length - 1];
    if (st.mode === 'run') return day ? `Nov 21 to 27: <b>${money(c.cumSales)}</b> sales${S.cmp !== 'none' ? `; Nov 14 to 20 had ${money(D.prev.sales)}` : ''}` : `At this hour yesterday you had ${money(SUGGESTED.ySales)}${DAG}; today <b>${money(c.cumSales)}</b>, ${money(Math.abs(SUGGESTED.ySales - c.cumSales))} ${c.cumSales < SUGGESTED.ySales ? 'behind' : 'ahead'}`;
    i = c.i;
  }
  const c = cols[i];
  if (!c || c.future) return `${c?.label || ''}: not reached yet`;
  const cmp = S.cmp === 'none' ? '' : day ? ` (Nov 14 to 20: ${money(c.cmp)})` : ` (yesterday ${money(c.cmp)}, an estimate)`;
  return `${c.label}${c.partial ? ' so far' : ''}: sales <b>${money(c.sales)}</b>${cmp} · spend <b>${money(c.spend)}</b> · ${day ? 'MER ' + x2(c.dayMer) + ', running ' : 'running MER '}<b>${x2(c.mer)}</b>`;
}
function wireHourly(tile, st) {
  const box = tile.querySelector('.hchart'), ro = tile.querySelector('.readout');
  const set = i => {
    const g = box._geom; if (!g) return;
    const xh = box.querySelector('.xh');
    if (i == null) { xh.style.display = 'none'; ro.innerHTML = readoutText(st); return; }
    xh.style.display = ''; xh.setAttribute('transform', `translate(${g.L + g.cw * (i + 0.5)},0)`);
    ro.innerHTML = readoutText(st, i);
  };
  const idx = e => { const g = box._geom, svg = box.querySelector('svg'); const r = svg.getBoundingClientRect(); const x = (e.clientX - r.left) * (svg.viewBox.baseVal.width / r.width); return clamp(Math.floor((x - g.L) / g.cw), 0, g.n - 1); };
  box.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) { st.sel = idx(e); set(st.sel); } });
  box.addEventListener('pointerdown', e => { st.sel = idx(e); set(st.sel); });
  box.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { st.sel = null; set(null); } });
  box.addEventListener('keydown', e => {
    const g = box._geom; const last = g.cols.filter(c => !c.future).length - 1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { st.sel = clamp((st.sel ?? last) + (e.key === 'ArrowRight' ? 1 : -1), 0, g.n - 1); set(st.sel); e.preventDefault(); }
    if (e.key === 'Home') { st.sel = 0; set(0); } if (e.key === 'End') { st.sel = last; set(last); }
  });
  box.addEventListener('blur', () => { st.sel = null; set(null); });
  set(null);
}
function sparkSVG(vals, cmpVals, { h = 28, partial, color = 'var(--s-store)', axis } = {}) {
  const W = 200, H = h, pad = 4;
  const all = vals.concat(cmpVals || []);
  const mx = Math.max(...all), mn = Math.min(0, ...all);
  const n = Math.max(vals.length, cmpVals?.length || 0, 2);
  const X = i => pad + (i / (n - 1)) * (W - pad * 2), Y = v => H - pad - ((v - mn) / (mx - mn || 1)) * (H - pad * 2);
  const path = a => a.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join('');
  const li = vals.length - 1;
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" width="100%" height="${H}" aria-hidden="true">
    ${cmpVals ? `<path d="${path(cmpVals)}" fill="none" style="stroke:var(--s-compare)" stroke-width="1.5" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>` : ''}
    <path d="${path(vals)}" fill="none" style="stroke:${color}" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
  </svg>${axis ? `<div class="tx num" style="display:flex;justify-content:space-between"><span>${axis[0]}</span><span>${axis[1]}</span></div>` : ''}`;
}

/* ------------------------------------------------------------------ metrics catalog */
const CAT = {
  hourly: { label: 'Sales and MER by hour', sizes: ['L', 'XL'], group: 'Store' },
  mer: { label: 'Store MER', src: 'shopify', group: 'Store', sizes: ['S', 'M', 'L'] },
  store_sales: { label: 'Store sales', src: 'shopify', group: 'Store', sizes: ['S', 'M', 'L'] },
  ad_spend: { label: 'Ad spend', group: 'Store', sizes: ['S', 'M', 'L'] },
  new_customers: { label: 'New customers', src: 'shopify', group: 'Customers', sizes: ['S', 'M', 'L'] },
  amer: { label: 'New-customer MER', group: 'Customers', sizes: ['S', 'M', 'L'] },
  ncpa: { label: 'Cost per new customer', group: 'Customers', sizes: ['S', 'M', 'L'] },
  orders: { label: 'Orders', src: 'shopify', group: 'Store', sizes: ['S', 'M', 'L'] },
  aov: { label: 'AOV', src: 'shopify', group: 'Store', sizes: ['S', 'M', 'L'] },
  meta_spend: { label: 'Meta spend', src: 'meta', group: 'Meta', sizes: ['S', 'M', 'L'] },
  meta_roas: { label: 'Meta ROAS', src: 'meta', group: 'Meta', sizes: ['S', 'M', 'L'] },
  google_spend: { label: 'Google spend', src: 'google', group: 'Google', sizes: ['S', 'M', 'L'] },
  google_roas: { label: 'Google ROAS', src: 'google', group: 'Google', sizes: ['S', 'M', 'L'] },
  email_sales: { label: 'Email and SMS sales', group: 'Email and SMS', sizes: ['S', 'M', 'L'] },
};
const DEFAULT_LAYOUT = [{ id: 'hourly', size: 'XL' }, { id: 'mer', size: 'L' }, { id: 'store_sales', size: 'M' }, { id: 'ad_spend', size: 'S' }, { id: 'new_customers', size: 'S' },
  { id: 'amer', size: 'S' }, { id: 'ncpa', size: 'S' }, { id: 'orders', size: 'S' }, { id: 'aov', size: 'S' }];
const DEF_DESC = {
  mer: 'Store sales divided by all ad spend (every platform plus ad costs added by hand).',
  store_sales: 'Shopify total sales minus tax: gross, less discounts and returns, plus shipping charged.',
  ad_spend: 'Meta plus Google plus ad costs added by hand.',
  new_customers: 'Orders from first-time buyers, from Shopify.',
  amer: 'New-customer revenue divided by all ad spend.',
  ncpa: 'All ad spend divided by new customers. Lower is better.',
  orders: 'Paid orders above $0.', aov: 'Store sales divided by orders.',
};
function metricValue(id, v) {
  const w = D.week;
  switch (id) {
    case 'mer': return x2(v.mer); case 'store_sales': return money(v.sales); case 'ad_spend': return money(v.spend);
    case 'new_customers': return int(v.newCust); case 'amer': return x2(v.amer); case 'ncpa': return money(v.ncpa);
    case 'orders': return int(v.orders); case 'aov': return money(v.aov);
    case 'meta_spend': return v.range === 'today' ? money(SUGGESTED.metaToday) : money(D.meta.cur.spend);
    case 'meta_roas': return v.range === 'today' ? 'Not credited yet' : x2(D.meta.cur.revenue / D.meta.cur.spend);
    case 'google_spend': return v.range === 'today' ? money(SUGGESTED.googleToday) : money(D.goog.cur.spend);
    case 'google_roas': return v.range === 'today' ? 'Not credited yet' : x2(D.goog.cur.revenue / D.goog.cur.spend);
    case 'email_sales': return v.range === 'today' ? 'Not read today' : money(D.all.rows.find(r => r.id === 'email').revenue);
    default: if (id.startsWith('custom:')) { const c = customs[id]; return c ? c.fmt(c.calc(v)) : ''; } return w ? '' : '';
  }
}
const customs = {};
/* today's new-customer numbers are an estimate until Triple Whale syncs: say so on the tile, with yesterday's real count */
function estLine(v, id) {
  if (!v.dag) return '';
  if (id !== 'new_customers') return `<div class="tx">Estimate: today's new customers are not in the live read yet.</div>`;
  return `<div class="tx num">Estimate: not in today's live read yet. Yesterday ${int(D.days[D.days.length - 1].newOrders)} new.</div>`;
}
function tileBody(t, v) {
  const id = t.id, size = t.size, c = CAT[id] || customs[id] || { label: id };
  const lab = `<div class="tl">${c.src ? logo(c.src) : ''}<span class="def" data-tip="${esc(DEF_DESC[id] || c.desc || '')}">${esc(c.label)}</span></div>`;
  const dg = v.dag ? DAG : '';
  const val = (txt, d) => `<div class="tv num">${txt}${d || ''}</div>`;
  const cmpOn = S.cmp !== 'none';
  const basis = (size === 'S' || PHONE.matches) && v.range === 'today' ? 'vs yesterday' : v.basis;
  const dl = (cur, prev, d) => cmpOn && prev != null ? `<div class="td" data-tip="${v.basis}">${delta(cur, prev, basis)}${d || ''}</div>` : '';
  const sparkVals = key => v.range === 'today' ? D.hours.filter(h => !h.future).map(h => key === 'sales' ? h.cumSales : h.cumSpend) : D.days.map(d => d[key]);
  const sparkCmp = key => !cmpOn ? null : v.range === 'today' ? D.hours.filter(h => !h.future).map(h => key === 'sales' ? h.cumCmp : null).filter(x => x != null) : D.days.map(d => key === 'sales' ? d.cmp : d.cmpSpend);
  switch (id) {
    case 'mer': {
      if (size !== 'L') {
        const g = v.merGoal ? goalGap(v.mer, v.merGoal) : null;
        return lab + val(x2(v.mer)) + (g ? `<div class="td">${status(g.better)}<span class="num">${g.signed} over goal ${x2(v.merGoal)} (${g.pct})</span></div>` : `<div class="td muted">No store MER goal covers Nov 21 to 27</div>`) + (size === 'M' ? `<div class="tx num">${money(v.sales)} store sales / ${money(v.spend)} ad spend</div>` : '');
      }
      if (v.merGoal) {
        const g = goalGap(v.mer, v.merGoal);
        return lab + val(x2(v.mer)) + goalRule({ value: v.mer, goal: v.merGoal, goalName: 'Store MER goal, sale plan', be: v.be, beName: 'Break-even' })
          + `<div class="gr-dist">${status(g.better)}<span class="num">${g.signed} over Store MER goal, sale plan ${x2(v.merGoal)} (${g.pct})</span></div>`
          + `<div class="tx num">${money(v.sales)} store sales / ${money(v.spend)} ad spend</div><div class="tx">Website only. Amazon not in.</div>`;
      }
      const sg = goalGap(D.saleMer, D.goals.mer);
      return lab + val(x2(v.mer)) + `<div class="td">${cmpOn ? delta(v.mer, v.merPrev, v.basis) : ''}</div>` + goalRule({ value: v.mer, goal: null, noGoalText: '' })
        + `<div class="gr-dist"><span>No store MER goal covers the whole window. Sale days (Nov 26 to 27): <span class="num">${x2(D.saleMer)}</span>, ${sg.signed} over the sale plan ${x2(D.goals.mer)} (${sg.pct})</span></div>`
        + `<div class="tx num">${money(v.sales)} store sales / ${money(v.spend)} ad spend</div>`;
    }
    case 'store_sales':
      return lab + val(money(v.sales)) + dl(v.sales, v.salesPrev, v.dag ? DAG : '') + (size !== 'S' ? sparkSVG(sparkVals('sales'), sparkCmp('sales'), { h: size === 'L' ? 56 : 28, axis: size === 'L' ? (v.range === 'today' ? ['12 AM', 'now'] : ['Sat Nov 21', 'Fri Nov 27']) : null }) : '');
    case 'ad_spend': {
      const parts = [['Meta', v.meta, 'var(--s-meta)', 'meta'], ['Google', v.google, 'var(--s-google)', 'google'], ['Added by hand', v.extra, 'var(--s-other)', '']].filter(p => p[1] > 0);
      return lab + val(money(v.spend)) + dl(v.spend, v.spendPrev, dg)
        + `<div class="mixbar" role="img" aria-label="${parts.map(p => p[0] + ' ' + money(p[1])).join(', ')}">${parts.map(p => `<span style="flex:${p[1]};background:${p[2]}" data-tip="${p[0]} ${money(p[1])}${v.dag && p[0] !== 'Added by hand' ? ' (suggested sample value)' : ''}"></span>`).join('')}</div>`
        + (size !== 'S' ? `<div class="mixlegend">${parts.map(p => `<span>${p[3] ? logo(p[3], 12) : ''}${p[0]} <b class="num">${money(p[1])}</b></span>`).join('')}</div>` : '');
    }
    case 'new_customers': {
      const g = goalGap(v.ncpa, D.goals.ncpa, 'down', 'money');
      return lab + val(int(v.newCust)) + `<div class="td num">${money(v.ncpa)} each · goal ${moneyG(D.goals.ncpa)}</div><div class="td">${status(g.better, 'down')}<span class="num">${g.amt} ${g.word}</span></div>` + estLine(v, 'new_customers');
    }
    case 'ncpa': {
      const g = goalGap(v.ncpa, D.goals.ncpa, 'down', 'money');
      return lab + val(money(v.ncpa)) + (size === 'L' ? goalRule({ value: v.ncpa, goal: D.goals.ncpa, goalName: 'Cost per new customer goal', dir: 'down', fmt: money }) : '') + `<div class="td">${status(g.better, 'down')}<span class="num">${g.amt} ${g.word} ${moneyG(D.goals.ncpa)}</span></div>` + estLine(v, 'x');
    }
    case 'amer': {
      const g = goalGap(v.amer, D.goals.amer);
      return lab + val(x2(v.amer)) + (size === 'L' ? goalRule({ value: v.amer, goal: D.goals.amer, goalName: 'New-customer MER goal, November' }) : '') + `<div class="td">${status(g.better)}<span class="num">${g.signed} over goal ${x2(D.goals.amer)}</span></div>` + estLine(v, 'x');
    }
    case 'orders':
      return lab + val(int(v.orders)) + (v.range === 'today' ? `<div class="td muted">Same hours yesterday not stored</div>` : dl(v.orders, v.ordersPrev)) + (size !== 'S' ? sparkSVG(v.range === 'today' ? D.hours.filter(h => !h.future).map(h => h.orders) : D.days.map(d => d.orders), null, { h: 28 }) : '');
    case 'aov':
      return lab + val(money(v.aov)) + (v.range === 'today' ? '' : dl(v.aov, v.aovPrev)) + `<div class="tx num">${money(v.sales)} / ${int(v.orders)} orders</div>`;
    case 'meta_roas': {
      if (v.range === 'today') return lab + `<div class="tv" style="font-size:16px">Not credited yet</div><div class="tx">Credit lands after Triple Whale syncs.</div>`;
      const r = D.meta.cur.revenue / D.meta.cur.spend, g = goalGap(r, D.goals.metaRoas);
      return lab + val(x2(r)) + `<div class="td">${status(g.better)}<span class="num">${g.signed} over Meta ROAS goal ${x2(D.goals.metaRoas)}</span></div>`;
    }
    case 'google_roas':
      if (v.range === 'today') return lab + `<div class="tv" style="font-size:16px">Not credited yet</div>`;
      return lab + val(x2(D.goog.cur.revenue / D.goog.cur.spend)) + `<div class="td muted">No Google goal set</div>`;
    default:
      return lab + val(metricValue(id, v)) + ((id === 'meta_spend' || id === 'google_spend') && v.dag ? `<div class="tx">Estimate: Meta and Google report spend by day.</div>` : '') + (id === 'email_sales' ? `<div class="tx">Klaviyo's own count. Overlaps with ads.</div>` : '');
  }
}

/* ------------------------------------------------------------------ HOME */
let layout, savedLayout, editing = false, hourSt = { mode: 'hour', sel: null, table: false };
function layoutKey() { return 'v6a.layout.' + brandParam; }
function loadLayout() { try { const s = JSON.parse(localStorage.getItem(layoutKey())); if (Array.isArray(s) && s.length) return s; } catch {} return structuredClone(DEFAULT_LAYOUT); }
function tileHTML(t) {
  const v = V(S.range);
  const c = CAT[t.id] || customs[t.id] || { label: t.id };
  const ctl = `<button type="button" class="tmenu press" aria-label="${esc(c.label)} tile menu" aria-haspopup="menu" aria-expanded="false" data-tmenu>${ic('dots', 's16')}</button>
    <span class="grab" data-grab aria-hidden="true">${ic('grip-vertical')}</span><span class="rsz" data-rsz aria-hidden="true">${ic('arrows-diagonal-2')}</span>`;
  if (t.id === 'hourly') {
    return `<div class="tile" data-id="hourly" data-size="${t.size}"><section class="hp" aria-labelledby="hpT">
      <div class="ph2"><h2 id="hpT">${S.range === 'today' ? 'Sales and MER by hour' : 'Sales and MER by day'}</h2><span class="grow"></span>
        <div class="seg sm" role="group" aria-label="Chart mode"><button type="button" data-hmode="hour" aria-pressed="${hourSt.mode === 'hour'}">${S.range === 'today' ? 'By hour' : 'By day'}</button><button type="button" data-hmode="run" aria-pressed="${hourSt.mode === 'run'}">Running total</button></div>
        <button type="button" class="btn quiet press" data-htable style="height:30px" aria-pressed="${hourSt.table}">${ic('table', 's16')}Table</button>
        <button type="button" class="tmenu press" style="position:static;opacity:1" aria-label="Chart tile menu" aria-haspopup="menu" aria-expanded="false" data-tmenu>${ic('dots', 's16')}</button></div>
      <div class="readout num" aria-live="polite"></div>
      ${hourSt.table ? `<div class="chart-table">${hourTable()}</div>` : `<div class="hchart" tabindex="0" aria-label="Chart. Use left and right arrows to read each ${S.range === 'today' ? 'hour' : 'day'}."></div>`}
      <div class="foot">${S.range === 'today' ? 'Sales by hour: Triple Whale live. Spend by hour: Meta; Google reports by day and is spread across the hours so far.' : 'Sales: Shopify. Spend: Meta and Google by day, plus ad costs added by hand (hatched gray).'}</div>
    </section><span class="grab" data-grab aria-hidden="true">${ic('grip-vertical')}</span><span class="rsz" data-rsz aria-hidden="true">${ic('arrows-diagonal-2')}</span></div>`;
  }
  return `<div class="tile" data-id="${t.id}" data-size="${t.size}"><button type="button" class="tile-hit" data-open="${t.id}" aria-label="${esc(c.label)}: ${esc(metricValue(t.id, v))}. Open details"></button>${tileBody(t, v)}${ctl}</div>`;
}
function hourTable() {
  const day = S.range !== 'today';
  const rows = (day ? D.days : D.hours.filter(h => !h.future)).map(c => `<tr><td>${c.label}${c.partial ? ' so far' : ''}</td><td class="r">${money(c.sales)}</td><td class="r">${S.cmp === 'none' ? '' : money(c.cmp) + (day ? '' : DAG)}</td><td class="r">${money(c.spend)}</td><td class="r">${x2(c.mer)}</td></tr>`).join('');
  return `<table class="t"><thead><tr><th>${day ? 'Day' : 'Hour'}</th><th class="r">Sales</th><th class="r">${day ? 'Nov 14 to 20' : 'Yesterday'}</th><th class="r">Spend</th><th class="r">Running MER</th></tr></thead><tbody>${rows}</tbody></table>`;
}
function phoneOrder(list) {
  const first = ['mer', 'store_sales', 'ad_spend', 'new_customers', 'ncpa'];
  const a = first.map(id => list.find(t => t.id === id)).filter(Boolean);
  const h = list.filter(t => t.id === 'hourly');
  return [...a, ...h, ...list.filter(t => !first.includes(t.id) && t.id !== 'hourly')];
}
function renderTiles() {
  const grid = $('#tiles');
  const list = PHONE.matches ? phoneOrder(layout) : layout;
  grid.innerHTML = list.map(tileHTML).join('') + `<div class="tile add" data-size="M" data-add><button type="button" class="press" id="addTileBtn">${ic('plus', 's16')}Add tile</button></div>`;
  grid.classList.toggle('editing', editing);
  drawHourTile();
}
function drawHourTile() {
  const t = $('#tiles .tile[data-id="hourly"]'); if (!t) return;
  const box = t.querySelector('.hchart');
  if (box) { drawHourly(box, { range: S.range, mode: hourSt.mode }); wireHourly(t, { range: S.range, mode: hourSt.mode, sel: null }); }
  else t.querySelector('.readout').innerHTML = readoutText({ range: S.range, mode: hourSt.mode });
}
let chartRedraws = [];
function redrawCharts() { drawHourTile(); chartRedraws.forEach(f => f()); }

function homeHTML() {
  return `<div class="ph"><h1>Home</h1>${controlsHTML()}<span class="grow"></span>
      <div class="seg hide-m" role="group" aria-label="View"><button type="button" aria-pressed="true">Tiles</button><button type="button" data-soon>Table</button></div>
      <button type="button" class="btn press hide-m" id="editBtn">${ic('pencil', 's16')}Edit</button>
      </div>
    ${sourcesLine(SOURCES)}
    <div class="editbar" id="editbar" role="region" aria-label="Edit layout"><b>Editing Home layout for Northlake Golf</b><span class="muted hide-m">Drag the grip to move, the corner to resize. Space picks up a tile.</span><span class="grow"></span>
      <button type="button" class="btn press" id="addTile2">${ic('plus', 's16')}Add tile</button><button type="button" class="btn quiet press" id="resetLayout">Reset to default</button><button type="button" class="btn quiet press" id="cancelEdit">Cancel</button><button type="button" class="btn primary press" id="saveLayout">Save layout</button></div>
    <div class="sheetwrap"><div class="tiles" id="tiles"></div></div>
    <div id="below"></div>`;
}
function belowHTML() {
  const v7 = 'Last 7 days: Nov 21 to 27';
  const meta = D.all.rows.find(r => r.id === 'meta'), goog = D.all.rows.find(r => r.id === 'google'), email = D.all.rows.find(r => r.id === 'email');
  const w = D.week, extra = w.ad_expense;
  const direct = w.sales - meta.revenue - goog.revenue - email.revenue;
  const directNc = w.new_orders - meta.nc - goog.nc - email.nc;
  const sh = (v, t) => pctU(v / t);
  const mr = meta.revenue / meta.spend, gr = goog.revenue / goog.spend;
  const mg = goalGap(mr, D.goals.metaRoas);
  const srcRows = `
    <tr><td><span class="nm">${logo('meta', 16)}Meta</span></td><td class="r">${money(meta.spend)}</td><td class="r">${sh(meta.spend, w.spend)}</td><td class="r">${money(meta.revenue)}</td><td class="r">${sh(meta.revenue, w.sales)}</td>
      <td class="r"><span class="num">${x2(mr)}</span>${smallRule(mr, D.goals.metaRoas)}<span class="sub2">Meta ROAS goal ${x2(D.goals.metaRoas)}, ${mg.signed}</span></td><td class="r">${int(meta.nc)}</td><td class="r">${money(meta.spend / meta.nc)}</td><td class="r">${money(meta.platform_revenue)}</td></tr>
    <tr><td><span class="nm">${logo('google', 16)}Google</span></td><td class="r">${money(goog.spend)}</td><td class="r">${sh(goog.spend, w.spend)}</td><td class="r">${money(goog.revenue)}</td><td class="r">${sh(goog.revenue, w.sales)}</td>
      <td class="r"><span class="num">${x2(gr)}</span>${smallRule(gr, null, 'up', 'google')}<span class="sub2">No Google goal set</span></td><td class="r">${int(goog.nc)}</td><td class="r">${money(goog.spend / goog.nc)}</td><td class="r">${money(goog.platform_revenue)}</td></tr>
    <tr><td>Email and SMS</td><td class="r muted">No spend</td><td></td><td class="r">${money(email.revenue)}</td><td class="r">${sh(email.revenue, w.sales)}</td><td></td><td class="r">${int(email.nc)}</td><td></td><td class="r muted">Klaviyo own count</td></tr>
    <tr><td>Extra ad costs <span class="sub2">Added by hand</span></td><td class="r">${money(extra)}</td><td class="r">${sh(extra, w.spend)}</td><td></td><td></td><td></td><td></td><td></td><td></td></tr>
    <tr><td>Direct, organic and not credited</td><td></td><td></td><td class="r">${money(direct)}</td><td class="r">${sh(direct, w.sales)}</td><td></td><td class="r">${int(directNc)}</td><td></td><td></td></tr>
    <tr class="total"><td>Total</td><td class="r">${money(w.spend)}<span class="sub2">= Ad spend</span></td><td class="r">100%</td><td class="r">${money(w.sales)}<span class="sub2">= Store sales</span></td><td class="r">100%</td><td class="r">MER ${x2(w.sales / w.spend)}</td><td class="r">${int(w.new_orders)}</td><td class="r">${money(w.spend / w.new_orders)}</td><td class="r"><span class="chk">${ic('circle-check', 's14')}Adds up</span></td></tr>`;
  const card = (name, val, bits, cls = '') => `<li class="${cls}"><span class="sn">${name}</span><span class="sv num">${val}</span><span class="sd num">${bits.filter(Boolean).join('')}</span></li>`;
  const srcCards = `<ul class="srccards" aria-label="Sources">
    ${card(logo('meta', 16) + 'Meta', money(meta.revenue), [`<span>Spend <b>${money(meta.spend)}</b> (${sh(meta.spend, w.spend)})</span>`, `<span>ROAS <b>${x2(mr)}</b>, goal ${x2(D.goals.metaRoas)}, ${mg.signed}</span>`, `<span>New <b>${int(meta.nc)}</b> at ${money(meta.spend / meta.nc)}</span>`, `<span>Meta says ${money(meta.platform_revenue)}</span>`])}
    ${card(logo('google', 16) + 'Google', money(goog.revenue), [`<span>Spend <b>${money(goog.spend)}</b> (${sh(goog.spend, w.spend)})</span>`, `<span>ROAS <b>${x2(gr)}</b>, no Google goal set</span>`, `<span>New <b>${int(goog.nc)}</b> at ${money(goog.spend / goog.nc)}</span>`, `<span>Google says ${money(goog.platform_revenue)}</span>`])}
    ${card('Email and SMS', money(email.revenue), [`<span>No spend</span>`, `<span>${sh(email.revenue, w.sales)} of store sales</span>`, `<span>New <b>${int(email.nc)}</b></span>`, `<span>Klaviyo own count</span>`])}
    ${card('Extra ad costs', money(extra) + ' spend', [`<span>Added by hand, ${sh(extra, w.spend)} of ad spend</span>`])}
    ${card('Direct, organic and not credited', money(direct), [`<span>${sh(direct, w.sales)} of store sales</span>`, `<span>New <b>${int(directNc)}</b></span>`])}
    ${card('Total', 'MER ' + x2(w.sales / w.spend), [`<span>Ad spend <b>${money(w.spend)}</b></span>`, `<span>Store sales <b>${money(w.sales)}</b></span>`, `<span>New <b>${int(w.new_orders)}</b> at ${money(w.spend / w.new_orders)}</span>`, `<span class="chk">${ic('circle-check', 's14')}Adds up</span>`], 'tot')}</ul>`;
  const bar = (parts, total, label) => `<div style="display:grid;grid-template-columns:140px 1fr;gap:12px;align-items:center;margin-bottom:8px"><span class="ink2" style="font-size:12px">${label}</span><div class="mixbar" style="margin:0" role="img" aria-label="${label}">${parts.map(([v, c, t]) => `<span style="flex:${v};background:${c}" data-tip="${t} ${money(v)} (${pctU(v / total)})"></span>`).join('')}</div></div>`;
  const hatchO = 'repeating-linear-gradient(45deg, var(--s-other) 0 2px, var(--surface) 2px 5px)';
  const hatchU = 'repeating-linear-gradient(45deg, var(--s-uncredited) 0 2px, var(--surface) 2px 5px)';
  /* November pace */
  const mtd = D.mtd, g = D.goals;
  const daysLeft = 3, need = (g.monthSales - mtd.sales) / daysLeft, avg7 = w.sales / 7;
  const projS = mtd.sales + avg7 * 3, projP = mtd.spend + (w.spend / 7) * 3;
  const saleSoFar = D.days.filter(d => d.sale).reduce((a, d) => a + d.sales, 0) + D.today.sales;
  const bul = (val, plan, max, nowAt, proj) => `<div class="bul"><span class="tr"></span><span class="bar" style="width:${val / max * 100}%"></span><span class="plan" style="left:${plan / max * 100}%"></span>${nowAt != null ? `<span class="nowk" style="left:${nowAt / max * 100}%" title="Where today should be"></span>` : ''}${proj != null ? `<span class="proj" style="left:${Math.min(100, proj / max * 100)}%" title="Projected month end"></span>` : ''}</div>`;
  const pace = `<div class="pace">
    <div><div class="pl"><span>Sales goal, November <b class="num">${money(g.monthSales)}</b></span><b class="num">${money(mtd.sales)}</b></div>${bul(mtd.sales, g.monthSales, g.monthSales * 1.1, g.monthSales * 27 / 30, projS)}<div class="pn num">${pctU(mtd.sales / g.monthSales)} of goal through Nov 27. Projected ${money(projS)}.</div></div>
    <div><div class="pl"><span>Ad spend plan, November <b class="num">${money(g.monthSpend)}</b></span><b class="num">${money(mtd.spend)}</b></div>${bul(mtd.spend, g.monthSpend, g.monthSpend * 1.1, g.monthSpend * 27 / 30, projP)}<div class="pn num">Projected ${money(projP)}.</div></div>
    <div><div class="pl"><span>Store MER vs plan <b class="num">${x2(g.monthSales / g.monthSpend)}</b></span><b class="num">${x2(mtd.mer)}</b></div>${bul(mtd.mer, g.monthSales / g.monthSpend, 5)}<div class="pn num">The plan implies ${x2(g.monthSales / g.monthSpend)}; it is not a set goal.</div></div>
    <div><div class="pl"><span>Sales goal, sale (Nov 26 to 30) <b class="num">${money(g.saleSales)}</b></span><b class="num">${money(saleSoFar)}</b></div>${bul(saleSoFar, g.saleSales, g.saleSales * 1.1, g.saleSales * 2.5 / 5)}<div class="pn num">${money(D.days[5].sales)} + ${money(D.days[6].sales)} + ${money(D.today.sales)} so far today.</div></div>
    <p class="num" style="font-size:13px;color:var(--ink-2);max-width:65ch">Needs ${money(need)} a day for the 3 days left, today included. Last 7 days averaged ${money(avg7)}.</p></div>`;
  const mc = D.meta.cur, gc = D.goog.cur;
  const band = (lg, name, c, goalR, goalC, deliv) => `<div class="pband"><div class="pn">${logo(lg, 16)}${name}</div>
    <div><div class="k">Spend</div><div class="v num">${money(c.spend)}</div></div><div><div class="k">Credited sales</div><div class="v num">${money(c.revenue)}</div></div>
    <div><div class="k">ROAS</div><div class="v num">${x2(c.revenue / c.spend)}${smallRule(c.revenue / c.spend, goalR, 'up', lg)}</div><div class="k">${goalR ? 'Goal ' + x2(goalR) : 'No goal set'}</div></div>
    <div><div class="k">Cost per sale</div><div class="v num">${money(c.spend / c.purchases)}${smallRule(c.spend / c.purchases, goalC, 'down', 'money')}</div><div class="k">Goal ${moneyG(goalC)}</div></div>
    <div><div class="k">Delivery</div><div class="num" style="font-size:12px;color:var(--ink-2)">${deliv}</div></div></div>`;
  const st = D.store;
  const lad = [['Gross sales', st.gross], ['Discounts', -st.discounts], ['Returns', -st.returns], ['Shipping charged', st.shipping]];
  const best = D.meta.campaigns.flatMap(c => c.adsets.flatMap(s => s.ads)).sort((a, b) => b.revenue - a.revenue).slice(0, 4);
  const acts = D.acts;
  const FOLD = PHONE.matches ? '' : 'open ';
  return `
  <section class="block" aria-labelledby="srcT"><div class="bh"><h2 id="srcT">Sources that add up</h2><span class="note">${v7}${S.range === 'today' ? ". Today's credit lands after Triple Whale syncs (11:31 AM)." : ''}</span><span class="grow"></span><button class="btn quiet press" type="button" data-soon>${ic('download', 's16')}CSV</button></div>
    <div style="padding:14px 16px 6px">${bar([[meta.spend, 'var(--s-meta)', 'Meta'], [goog.spend, 'var(--s-google)', 'Google'], [extra, hatchO, 'Added by hand']], w.spend, 'Ad spend by source')}
    ${bar([[meta.revenue, 'var(--s-meta)', 'Meta'], [goog.revenue, 'var(--s-google)', 'Google'], [email.revenue, 'var(--s-email)', 'Email and SMS'], [direct, hatchU, 'Direct, organic and not credited']], w.sales, 'Store sales by source')}</div>
    <div class="tablebox fade stickycol srctable" tabindex="0" aria-label="Sources table, scrolls sideways"><table class="t"><thead><tr><th>Source</th><th class="r">Spend</th><th class="r">Share</th><th class="r">Credited sales</th><th class="r">Share</th><th class="r">ROAS vs goal</th><th class="r">New customers</th><th class="r">Cost per new</th><th class="r">Platform says</th></tr></thead><tbody>${srcRows}</tbody></table></div>${srcCards}
    <div class="bfoot">Credited sales: Triple Whale, Last platform click. Spend: each platform. Store sales: Shopify.</div></section>
  <div class="row2"><section class="block c4" aria-labelledby="paceT"><div class="bh"><h2 id="paceT">November pace</h2><span class="note">Through Nov 27</span></div>${pace}</section>
    <details class="block c8" data-fold ${FOLD}aria-labelledby="platT"><summary class="bh"><h2 id="platT">Ad platforms</h2><span class="note">${v7}</span><span class="foldchev" aria-hidden="true">${ic('chevron-down', 's16')}</span><span class="peek num">Meta ${money(mc.spend)} at ${x2(mc.revenue / mc.spend)} · Google ${money(gc.spend)} at ${x2(gc.revenue / gc.spend)} · last 7 days</span></summary>
      ${band('meta', 'Meta', mc, D.goals.metaRoas, D.goals.cpa, `CPM ${money(mc.cpm)} · CTR ${pctU(mc.ctr)} · Frequency ${mc.frequency}`)}
      ${band('google', 'Google', gc, null, D.goog.goals.cpa, `CPM ${money(gc.cpm)} · CTR ${pctU(gc.ctr)}`)}
      <div class="pband off"><div class="pn">${logo('tiktok', 16)}TikTok</div><div style="grid-column:span 4">Not connected. Ad spend is Meta and Google only.</div><div><button class="btn press" type="button" data-soon>Connect</button></div></div></details></div>
  <div class="row2"><details class="block c7" data-fold ${FOLD}aria-labelledby="storeT"><summary class="bh"><h2 id="storeT">${logo('shopify', 16)} Store</h2><span class="note">${v7}</span><span class="foldchev" aria-hidden="true">${ic('chevron-down', 's16')}</span><span class="peek num">Store sales ${money(st.revenue)} · ${int(st.orders)} orders · last 7 days</span></summary>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:0">
        <div style="padding:12px 16px;border-right:1px solid var(--rule)"><div class="subh">Gross to store sales</div>
          <table class="t" style="font-size:13px"><tbody>${lad.map(([l, v]) => `<tr><td style="white-space:nowrap">${l}</td><td class="r">${v < 0 ? MINUS + money(-v) : money(v)}</td><td style="width:40%"><span style="display:block;height:6px;border-radius:2px;width:${Math.abs(v) / st.gross * 100}%;background:${v < 0 ? 'transparent' : 'var(--s-store)'};box-shadow:${v < 0 ? 'inset 0 0 0 1.5px var(--s-store)' : 'none'}"></span></td></tr>`).join('')}
          <tr class="total"><td>Store sales</td><td class="r">${money(st.revenue)}</td><td></td></tr></tbody></table>
          <p class="notice num" style="margin-top:8px">Tax ${money(st.taxes)} collected, not in store sales.</p></div>
        <div style="padding:12px 16px"><div class="subh">Funnel</div>
          <table class="t"><tbody><tr><td>Sessions</td><td class="r">${int(st.sessions)}</td><td class="r muted"></td></tr><tr><td>Add to carts</td><td class="r">${int(st.carts)}</td><td class="r muted">${pctU(st.carts / st.sessions)} of sessions</td></tr><tr><td>Orders</td><td class="r">${int(st.orders)}</td><td class="r muted">${pctU(st.orders / st.carts)} of carts</td></tr></tbody></table>
          <div class="subh" style="margin-top:14px">New vs returning orders</div><div class="splitbar"><span style="flex:${st.new_orders};background:var(--s-store)"></span><span style="flex:${st.returning_orders};background:var(--rule-strong)"></span></div>
          <div class="mixlegend num"><span>New ${int(st.new_orders)} (${pctU(st.new_orders / st.orders)})</span><span>Returning ${int(st.returning_orders)}</span></div></div></div>
      <div class="tablebox"><table class="t"><thead><tr><th>Top products</th><th class="r">Orders</th><th class="r">Sales</th></tr></thead><tbody>${F['hub-store'].brands[0].products.map(p => `<tr><td>${esc(p.title)}</td><td class="r">${int(p.orders)}</td><td class="r">${money(p.revenue)}</td></tr>`).join('')}</tbody></table></div></details>
    <details class="block c5" data-fold ${FOLD}aria-labelledby="emT"><summary class="bh"><h2 id="emT">Email and SMS</h2><span class="note">Klaviyo</span><span class="foldchev" aria-hidden="true">${ic('chevron-down', 's16')}</span><span class="peek num">${money(email.revenue)}, ${pctU(email.revenue / w.sales)} of store sales · Klaviyo</span></summary>
      <div style="padding:14px 16px"><div class="ink2" style="font-size:13px">Email and SMS sales</div><div class="num" style="font-size:32px;line-height:36px;font-weight:500;letter-spacing:-.02em;margin:4px 0">${money(email.revenue)}</div>
      <div class="td" style="font-size:12px">${delta(email.revenue, email.prev_revenue, 'vs Nov 14 to 20')}</div>
      <table class="t" style="margin-top:12px"><tbody><tr><td>Orders</td><td class="r">${int(email.purchases)}</td></tr><tr><td>New customers</td><td class="r">${int(email.nc)}</td></tr><tr><td>Share of store sales</td><td class="r">${pctU(email.revenue / w.sales)}</td></tr></tbody></table>
      <p class="notice" style="margin-top:10px">Klaviyo's own count. Overlaps with ads, so it is never added to them.</p></div></details></div>
  <div class="row2"><section class="block c7" aria-labelledby="bestT"><div class="bh"><h2 id="bestT">Best ads</h2><span class="note">${v7}.${S.range === 'today' ? " Today's sales are not credited yet." : ''}</span><span class="grow"></span><a href="ads.html" class="btn quiet press">All ads ${ic('chevron-right', 's16')}</a></div>
      <div class="adcards">${best.map(a => `<button type="button" class="adcard press" data-adsheet="${a.id}"><div class="media">${creativeSVG(a.id)}<span class="lbl" title="Sample creative, drawn for the sample world">Sample</span></div><span class="an">${esc(a.name)}</span>
        <dl><div><dt>Spend</dt><dd class="num">${money(a.spend)}</dd></div><div><dt>Credited sales</dt><dd class="num">${money(a.revenue)}</dd></div><div><dt>ROAS</dt><dd class="num">${x2(a.revenue / a.spend)}</dd></div><div><dt>Cost per sale</dt><dd class="num">${money(a.spend / a.purchases)}</dd></div></dl></button>`).join('')}</div></section>
    <details class="block c5" data-fold ${FOLD}aria-labelledby="upT"><summary class="bh"><h2 id="upT">Coming up</h2><span class="note">Next 14 days</span><span class="foldchev" aria-hidden="true">${ic('chevron-down', 's16')}</span><span class="peek">Cyber Monday ads switch on Mon Nov 30</span></summary>${ribbonHTML()}</details></div>
  <section class="block" aria-labelledby="chT"><div class="bh"><h2 id="chT">Changes</h2><span class="note">${plural(acts.length, 'change', 'changes')} in the last 7 days</span><span class="grow"></span><a href="#" data-soon class="btn quiet press">All changes ${ic('chevron-right', 's16')}</a></div>
    <ul class="list">${acts.map(changeRow).join('')}</ul></section>`;
}
function changeRow(a) {
  const t = new Date(a.event_time);
  const when = t.toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago' });
  const what = a.category === 'budget' ? `${a.object_name} budget ${a.summary}` : a.category === 'new_creative' ? `New ad ${a.object_name}` : `${a.object_name} ${a.summary.toLowerCase()}`;
  const open = !!a.live; /* the sample world's now is Sat Nov 28, 12:02 PM: only changes made in this session are inside 24 hours */
  return `<li><span class="w num">${when.replace(',', '').replace(/,(?=[^,]*$)/, ',')}</span><span>${esc(a.actor)}</span><span>${esc(what)}${a.reason ? ` <span class="why">"${esc(a.reason)}"</span>` : ''}</span><span class="w act">${open ? `<span class="left">23h left</span><button class="btn quiet press" type="button" data-undo="${a.id}">${ic('arrow-back-up', 's16')}Undo</button>` : `<button class="btn quiet press" type="button" data-soon data-tip="Past 24 hours, so this opens a new change that sets it back">${ic('arrow-back-up', 's16')}Put it back</button>`}</span></li>`;
}
function ribbonHTML() {
  const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(2026, 10, 28 + i); return d; });
  const col = 100 / 14;
  return `<div class="ribbon"><div class="days">${days.map((d, i) => `<span class="${i === 0 ? 'today' : ''}">${d.toLocaleDateString('en-US', { weekday: 'narrow' })}<br><span class="num">${d.getDate()}</span></span>`).join('')}</div>
    <div class="lane"><span class="sale" style="left:0;width:${col * 3}%" aria-hidden="true"></span><span class="pin" style="left:calc(${col * 3}% + 6px);top:6px">Black Friday sale, Thu Nov 26 to Mon Nov 30</span></div>
    <div class="lane" style="height:24px"><span class="pin" style="left:${col * 2}%">${pinSVG('on')}Cyber Monday ads on</span></div>
    <p class="notice" style="margin-top:8px">Sale started Thu Nov 26. December plans are not in the sample yet.</p></div>`;
}
const pinSVG = k => `<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">${k === 'on' ? '<circle cx="6" cy="6" r="5" style="fill:var(--ink)"/>' : ''}</svg>`;
/* sample creatives: drawn ad scenes for the Northlake world (clubs, balls, turf, a headline), labeled "Sample creative" */
let artN = 0;
function creativeSVG(id) {
  const k = ++artN, u = n => n + '_' + k;
  const head = (x, y, r, sc = 1, face = '#C9CCD1') => '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ') scale(' + sc + ')"><line x1="15.5" y1="-1" x2="18" y2="-34" stroke="#A7ADB5" stroke-width="1.3" stroke-linecap="round"/><path d="M0 0 L15 -3 Q19 -3 18.5 1.5 L17 8 Q16 11 12 11 L2 10 Q-2 9 -1 4 Z" fill="' + face + '"/><path d="M2.5 2.6 H15.5 M2.2 5.1 H15.6 M2.4 7.6 H15" stroke="#7F858D" stroke-width=".45"/><path d="M0 0 L15 -3 Q19 -3 18.5 1.5" fill="none" stroke="#EEF0F2" stroke-width=".6"/></g>';
  const ball = (cx, cy, r) => '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="url(#' + u('ball') + ')"/>' + [[-.35, -.2], [.1, -.4], [.35, .05], [-.1, .25], [.25, .4], [-.4, .3]].map(([a, b]) => '<circle cx="' + (cx + a * r) + '" cy="' + (cy + b * r) + '" r="' + r * .09 + '" fill="#C7CBD0"/>').join('');
  const word = (x, y, c, a = 'start') => '<text x="' + x + '" y="' + y + '" font-size="3.6" font-weight="700" letter-spacing=".8" fill="' + c + '" text-anchor="' + a + '">NORTHLAKE</text>';
  const t = (x, y, size, c, txt, w = 700, a = 'start') => '<text x="' + x + '" y="' + y + '" font-size="' + size + '" font-weight="' + w + '" fill="' + c + '" text-anchor="' + a + '">' + txt + '</text>';
  const defs = '<defs><radialGradient id="' + u('ball') + '" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".7" stop-color="#ECEEF0"/><stop offset="1" stop-color="#C9CDD2"/></radialGradient>'
    + '<radialGradient id="' + u('spot') + '" cx=".5" cy=".62" r=".6"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".22"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>'
    + '<linearGradient id="' + u('sky') + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8DB8DC"/><stop offset="1" stop-color="#E4EEF4"/></linearGradient>'
    + '<linearGradient id="' + u('turf') + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5F9150"/><stop offset="1" stop-color="#3B6431"/></linearGradient></defs>';
  const stripes = (y0, c) => [0, 1, 2, 3].map(i => '<rect x="0" y="' + (y0 + i * 12) + '" width="80" height="6" fill="' + c + '" opacity=".18"/>').join('');
  const scenes = {
    ad_nl_101: () => '<rect width="80" height="100" fill="#173023"/><rect width="80" height="100" fill="url(#' + u('spot') + ')"/>'
      + t(8, 16, 9.5, '#F4EFE3', 'BLACK', 800) + t(8, 26, 9.5, '#F4EFE3', 'FRIDAY', 800) + t(8, 34, 4.6, '#E2D6B8', 'The bundle, 30% off', 500)
      + '<ellipse cx="40" cy="90" rx="30" ry="3.5" fill="#0C1A12" opacity=".7"/>' + head(14, 80, -8) + head(28, 82, 0) + head(42, 80, 8) + '<g transform="translate(56 84)"><line x1="4" y1="0" x2="9" y2="-36" stroke="#A7ADB5" stroke-width="1.3"/><rect x="-6" y="-1" width="16" height="6" rx="2" fill="#2E3238"/><rect x="1.5" y="-1" width=".7" height="6" fill="#F4EFE3"/></g>' + word(72, 96, '#C9BC9A', 'end'),
    ad_nl_102: () => '<rect width="80" height="100" fill="#EFE7D8"/>' + t(8, 15, 7.2, '#1F2B22', 'Wedges + putter', 800) + t(8, 22, 4.4, '#55504A', 'One price, through Nov 30', 500)
      + head(10, 72, -62, 1.05) + head(30, 74, -62, 1.05) + head(50, 76, -62, 1.05)
      + '<circle cx="64" cy="36" r="10.5" fill="#B8462F"/>' + t(64, 35, 5.6, '#FFF6EA', '30%', 800, 'middle') + t(64, 41, 3.8, '#FFF6EA', 'OFF', 700, 'middle') + word(72, 96, '#6B6358', 'end'),
    ad_nl_103: () => '<rect width="80" height="100" fill="url(#' + u('sky') + ')"/><path d="M0 58 Q40 50 80 58 V100 H0 Z" fill="url(#' + u('turf') + ')"/>' + stripes(62, '#FFFFFF')
      + '<rect x="7" y="8" width="58" height="11" rx="5.5" fill="#FFFFFF"/>' + t(11, 15.4, 4.4, '#111', 'ok this driver is unreal', 600)
      + '<line x1="50" y1="86" x2="50" y2="80" stroke="#F4EFE3" stroke-width="1.4"/>' + ball(50, 76.5, 3.6)
      + '<g transform="translate(14 84) rotate(-6) scale(1.5)"><line x1="20" y1="-2" x2="28" y2="-48" stroke="#2A2D31" stroke-width="1.4"/><path d="M0 0 Q2 -9 14 -9 Q22 -8 22 -1 Q22 5 12 6 Q1 6 0 0 Z" fill="#23262B"/><path d="M3 -1 Q12 -6 20 -2" fill="none" stroke="#5B6068" stroke-width=".6"/></g>',
    ad_nl_111: () => '<rect width="80" height="100" fill="#1E2C44"/>' + t(8, 16, 7, '#F4EFE3', 'Gifts for', 800) + t(8, 24.5, 7, '#F4EFE3', 'the golfer', 800) + t(8, 31, 4.2, '#C9D1DE', 'Ships by Dec 17', 500)
      + '<rect x="18" y="52" width="44" height="34" rx="1.5" fill="#B8462F"/><rect x="15" y="46" width="50" height="8" rx="1.5" fill="#C9543B"/><rect x="37" y="46" width="6" height="40" fill="#E9D9A8"/><rect x="15" y="49" width="50" height="3" fill="#E9D9A8" opacity=".0"/>'
      + '<path d="M40 46 Q30 36 26 42 Q24 47 40 46 Z M40 46 Q50 36 54 42 Q56 47 40 46 Z" fill="#E9D9A8"/>' + word(72, 96, '#8E9BB2', 'end'),
    ad_nl_112: () => '<rect width="80" height="100" fill="url(#' + u('turf') + ')"/>' + stripes(4, '#FFFFFF') + '<ellipse cx="48" cy="74" rx="8" ry="3" fill="#13210F"/><line x1="48" y1="74" x2="48" y2="30" stroke="#EDEDED" stroke-width="1.1"/><path d="M48 30 L62 34 L48 38 Z" fill="#E9D9A8"/>' + ball(30, 80, 3.4)
      + '<rect x="0" y="0" width="80" height="22" fill="#0E1A0B" opacity=".45"/>' + t(8, 10, 5.4, '#FFFFFF', 'You played it.', 700) + t(8, 17, 5.4, '#FFFFFF', 'Now gift it.', 700),
    ad_nl_121: () => '<rect width="80" height="100" fill="#22401E"/>' + Array.from({ length: 26 }, (_, i) => '<path d="M' + (i * 3.2) + ' 100 L' + (i * 3.2 + 1.2) + ' ' + (80 + (i * 7) % 9) + '" stroke="#3E6B32" stroke-width="1.1"/>').join('')
      + '<path d="M14 70 Q34 40 58 58" fill="none" stroke="#E9D9A8" stroke-width=".9" stroke-dasharray="2 2"/><path d="M20 76 Q38 52 60 64" fill="none" stroke="#E9D9A8" stroke-width=".6" stroke-dasharray="1.5 2" opacity=".7"/>' + ball(58, 62, 4.2)
      + t(8, 16, 7.6, '#F4EFE3', 'Stops on', 800) + t(8, 25, 7.6, '#F4EFE3', 'a dime.', 800) + word(8, 34, '#9FBF8F'),
    ad_nl_122: () => '<rect width="80" height="100" fill="#E7DFCE"/><rect x="62" y="0" width="18" height="100" fill="#D8CDB6"/>' + head(14, 70, -30, 1.25) + t(8, 15, 6.4, '#1F2B22', '52, 56, 60', 800) + t(8, 22, 4.2, '#55504A', 'Swipe the set', 500)
      + '<g transform="translate(70 50)"><circle r="4.5" fill="#FFFFFF" opacity=".9"/><path d="M-1 -2 L1.5 0 L-1 2" fill="none" stroke="#1F2B22" stroke-width=".9"/></g>' + word(58, 96, '#6B6358', 'end'),
    ad_nl_131: () => '<rect width="80" height="100" fill="#4E7D43"/>' + stripes(10, '#FFFFFF') + '<g transform="translate(40 58) rotate(-12)"><rect x="-16" y="-6" width="32" height="12" rx="5" fill="#2B2F35"/><rect x="-.5" y="-6" width="1" height="12" fill="#F4EFE3"/><line x1="0" y1="-6" x2="6" y2="-60" stroke="#A7ADB5" stroke-width="1.4"/></g>' + ball(40, 78, 3.6)
      + t(8, 14, 5.6, '#FFFFFF', 'Milled. Balanced.', 800) + t(8, 21, 5.6, '#FFFFFF', 'Yours.', 800),
    ad_nl_141: () => '<rect width="80" height="100" fill="#26231F"/>' + [[12, 40], [66, 22], [58, 70], [18, 82], [70, 52], [30, 30]].map(([x, y], i) => '<rect x="' + x + '" y="' + y + '" width="3" height="1.4" fill="' + ['#E9D9A8', '#8DB8DC', '#C9543B'][i % 3] + '" transform="rotate(' + (i * 35) + ' ' + x + ' ' + y + ')"/>').join('')
      + t(40, 52, 20, '#F4EFE3', 'WIN', 800, 'middle') + t(40, 61, 4.6, '#D9CFBA', 'the full Northlake set', 500, 'middle') + word(40, 14, '#8C847A', 'middle'),
  };
  const fallback = () => '<rect width="80" height="100" fill="#2B2620"/>' + head(30, 74, 0, 1.3) + word(72, 96, '#8C847A', 'end');
  return '<svg viewBox="0 0 80 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + defs + (scenes[id] || fallback)() + '</svg>';
}

function renderHome() {
  $('#page').innerHTML = homeHTML();
  renderTiles();
  $('#below').innerHTML = belowHTML();
  wireControls(() => { rerenderHome(); });
  wireHomeEvents();
}
function rerenderHome() {
  const ph = $('.ph');
  ph.outerHTML; // keep focus behavior simple: rebuild controls
  const tmp = document.createElement('div'); tmp.innerHTML = homeHTML();
  ph.replaceWith(tmp.querySelector('.ph'));
  wireControls(() => rerenderHome());
  wireHeaderButtons();
  renderTiles();
  $('#below').innerHTML = belowHTML();
}
/* Data only is the default (Cole rule 3). Suggestions is a layer you switch on; it never replaces the data. */
let sugOn = Q.get('sug') === '1';
function modeSegHTML() {
  return `<div class="seg mode hide-m" role="group" aria-label="What this page shows"><button type="button" data-mode="data" aria-pressed="${!sugOn}">Data only</button><button type="button" data-mode="sug" aria-pressed="${sugOn}" aria-haspopup="dialog">Suggestions</button></div>`;
}
function wireModeSeg(where) {
  $$('[data-mode]').forEach(b => b.addEventListener('click', e => {
    const on = b.dataset.mode === 'sug';
    sugOn = on; if (on) Q.set('sug', '1'); else Q.delete('sug'); writeURL();
    $$('[data-mode]').forEach(x => x.setAttribute('aria-pressed', String((x.dataset.mode === 'sug') === on)));
    if (on) openPop(e.currentTarget, `<div style="padding:14px 16px;max-width:320px"><p style="font-weight:600;margin-bottom:6px">Suggestions on</p><p class="muted" style="margin-bottom:12px">Rule and AI reads open in a side panel beside ${where}. The numbers stay the same. Nothing is waiting for Nov 21 to 27 in this sample.</p><button class="btn press" type="button" id="backData">Back to Data only</button></div>`, { align: 'right', onOpen: el => el.querySelector('#backData').addEventListener('click', () => { closePop(true); $('[data-mode="data"]').click(); }) });
    else closePop(true);
  }));
}
function wireHeaderButtons() {
  $('#editBtn')?.addEventListener('click', () => setEditing(true));
  wireModeSeg('the tiles');
}
function wireHomeEvents() {
  wireHeaderButtons();
  /* the fold is a phone affordance only: on desktop the summary does not collapse the section */
  $('#page').addEventListener('click', e => { const s = e.target.closest('details[data-fold] > summary'); if (s && !PHONE.matches) e.preventDefault(); });
  const grid = $('#tiles');
  grid.addEventListener('click', e => {
    const open = e.target.closest('[data-open]');
    if (open && !editing) { openMetricSheet(open.dataset.open, { opener: open }); return; }
    const m = e.target.closest('[data-tmenu]');
    if (m) { tileMenu(m); return; }
    const hm = e.target.closest('[data-hmode]');
    if (hm) { hourSt.mode = hm.dataset.hmode; refreshTile('hourly'); return; }
    if (e.target.closest('[data-htable]')) { hourSt.table = !hourSt.table; refreshTile('hourly'); return; }
    if (e.target.closest('#addTileBtn')) { if (!editing) setEditing(true); openAddTile(); }
  });
  $('#page').addEventListener('click', e => { const a = e.target.closest('[data-adsheet]'); if (a) location.href = 'ads.html?sheet=ad:' + a.dataset.adsheet; });
  $('#cancelEdit').addEventListener('click', () => { layout = structuredClone(savedLayout); setEditing(false); renderTiles(); toast('Layout changes canceled.', { ms: 3000 }); });
  $('#saveLayout').addEventListener('click', () => { try { localStorage.setItem(layoutKey(), JSON.stringify(layout)); } catch {} savedLayout = structuredClone(layout); setEditing(false); toast('Home layout saved for Northlake Golf.', { ms: 4000 }); });
  $('#resetLayout').addEventListener('click', () => { flip(() => { layout = structuredClone(DEFAULT_LAYOUT); renderTiles(); }); });
  $('#addTile2').addEventListener('click', openAddTile);
  wireTileDrag(grid);
  grid.addEventListener('keydown', tileKeys);
  new ResizeObserver(() => { if (!dragging) drawHourTile(); }).observe(grid);
  PHONE.addEventListener('change', () => renderTiles());
  if (Q.get('edit') === '1') setEditing(true);
}
function refreshTile(id) {
  const el = $(`#tiles .tile[data-id="${id}"]`); if (!el) return;
  const t = layout.find(x => x.id === id);
  const tmp = document.createElement('div'); tmp.innerHTML = tileHTML(t);
  el.replaceWith(tmp.firstElementChild);
  if (id === 'hourly') drawHourTile();
}
function setEditing(on) {
  if (on && !editing) savedLayout = structuredClone(layout);
  editing = on;
  $('#tiles').classList.toggle('editing', on);
  $('#editbar').classList.toggle('on', on);
  $('#editBtn')?.setAttribute('aria-pressed', String(on));
  if (on) { Q.set('edit', '1'); announce('Editing Home layout. Drag the grip to move a tile, or focus a tile and press Space.'); } else Q.delete('edit');
  writeURL(false);
}
function tileMenu(btn) {
  const tileEl = btn.closest('.tile'), id = tileEl.dataset.id, t = layout.find(x => x.id === id), c = CAT[id] || customs[id];
  const sizes = (c?.sizes || ['S', 'M', 'L']);
  openPop(btn, `<div class="menu" role="menu">${id !== 'hourly' ? `<button role="menuitem" data-a="open">${ic('arrows-maximize', 's16')}Open details</button><div class="sep"></div>` : ''}
    <button role="menuitem" data-a="up">Move up</button><button role="menuitem" data-a="down">Move down</button><div class="sep"></div>
    <div class="mh">Size</div>${sizes.map(s => `<button role="menuitemradio" aria-checked="${t.size === s}" data-a="size" data-s="${s}">Size ${s}</button>`).join('')}
    <div class="sep"></div><button role="menuitem" class="danger" data-a="remove">Remove</button></div>`, { align: 'right', role: 'menu', onOpen: el => el.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const kb = byKey();
    closePop(true);
    const i = layout.indexOf(t);
    const apply = fn => (kb ? (fn(), renderTiles(), focusTile(id)) : flip(() => { fn(); renderTiles(); }));
    if (b.dataset.a === 'open') openMetricSheet(id, { opener: tileEl.querySelector('.tile-hit') });
    if (b.dataset.a === 'up' && i > 0) { apply(() => layout.splice(i - 1, 0, layout.splice(i, 1)[0])); announce(`${c.label} moved to position ${i} of ${layout.length}`); }
    if (b.dataset.a === 'down' && i < layout.length - 1) { apply(() => layout.splice(i + 1, 0, layout.splice(i, 1)[0])); announce(`${c.label} moved to position ${i + 2} of ${layout.length}`); }
    if (b.dataset.a === 'size') { apply(() => { t.size = b.dataset.s; }); announce(`${c.label} is now size ${t.size}`); }
    if (b.dataset.a === 'remove') removeTile(id);
  }) });
}
function focusTile(id) { $(`#tiles .tile[data-id="${id}"] .tile-hit, #tiles .tile[data-id="${id}"] .hchart`)?.focus({ preventScroll: true }); }
function removeTile(id) {
  const el = $(`#tiles .tile[data-id="${id}"]`); if (!el) return;
  const i = layout.findIndex(t => t.id === id), t = layout[i];
  const grid = $('#tiles'), gr = grid.getBoundingClientRect(), r = el.getBoundingClientRect();
  const ghost = el.cloneNode(true);
  Object.assign(ghost.style, { position: 'absolute', left: r.left - gr.left + 'px', top: r.top - gr.top + 'px', width: r.width + 'px', height: r.height + 'px', zIndex: 2, pointerEvents: 'none', transition: 'opacity 150ms var(--ease-out), scale 150ms var(--ease-out)' });
  flip(() => { layout.splice(i, 1); renderTiles(); });
  if (!RM.matches) { grid.appendChild(ghost); ghost.getBoundingClientRect(); ghost.style.opacity = '0'; ghost.style.scale = '0.97'; setTimeout(() => ghost.remove(), 170); }
  const label = (CAT[id] || customs[id])?.label || 'Tile';
  toast(`${label} tile removed.`, { undo: () => { flip(() => { layout.splice(i, 0, t); renderTiles(); }); } });
  if (!editing) { try { localStorage.setItem(layoutKey(), JSON.stringify(layout)); } catch {} }
}
/* FLIP: neighbors glide to their new slot (transform only), duration by distance */
function flip(mutate, except) {
  const grid = $('#tiles');
  const first = new Map($$('.tile[data-id]', grid).map(e => [e.dataset.id, e.getBoundingClientRect()]));
  mutate();
  if (RM.matches) return;
  $$('.tile[data-id]', grid).forEach(e => {
    if (except && e.dataset.id === except) return;
    const f = first.get(e.dataset.id); if (!f) return;
    e.style.transition = 'none'; e.style.translate = '';
    const l = e.getBoundingClientRect();
    const dx = f.left - l.left, dy = f.top - l.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    const d = Math.hypot(dx, dy), ms = clamp(d * 2, 150, 270);
    e.style.translate = `${dx}px ${dy}px`;
    e.getBoundingClientRect();
    e.style.transition = `translate ${ms}ms var(--ease-in-out)`;
    e.style.translate = '';
    clearTimeout(e._ft); e._ft = setTimeout(() => { e.style.transition = ''; }, ms + 20);
  });
}
let dragging = null;
function wireTileDrag(grid) {
  grid.addEventListener('pointerdown', e => {
    if (!editing || dragging) return;
    const grab = e.target.closest('[data-grab]'), rsz = e.target.closest('[data-rsz]');
    if (!grab && !rsz) return;
    e.preventDefault();
    const tile = (grab || rsz).closest('.tile');
    (grab || rsz).setPointerCapture(e.pointerId);
    if (grab) startMove(tile, e, grab); else startResize(tile, e, rsz);
  });
}
function startMove(tile, e, handle) {
  const grid = $('#tiles'), id = tile.dataset.id;
  const r0 = tile.getBoundingClientRect();
  const off = { x: e.clientX - r0.left, y: e.clientY - r0.top };
  let nat = { x: r0.left, y: r0.top }, lifted = false, ghost = null, rects = [];
  dragging = { id, pid: e.pointerId };
  const cacheRects = () => { rects = $$('.tile[data-id]', grid).filter(t => t !== tile).map(t => { const tr = t.style.translate; t.style.translate = ''; const r = t.getBoundingClientRect(); t.style.translate = tr; return { id: t.dataset.id, r }; }); };
  const placeGhost = () => {
    const gr = grid.getBoundingClientRect();
    const tr = tile.style.translate; tile.style.translate = ''; const r = tile.getBoundingClientRect(); tile.style.translate = tr;
    nat = { x: r.left, y: r.top };
    if (!ghost) { ghost = document.createElement('div'); ghost.className = 'ghostslot'; grid.appendChild(ghost); }
    Object.assign(ghost.style, { left: r.left - gr.left + 4 + 'px', top: r.top - gr.top + 4 + 'px', width: r.width - 8 + 'px', height: r.height - 8 + 'px' });
  };
  const move = ev => {
    if (ev.pointerId !== e.pointerId) return;
    if (!lifted) {
      if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 4) return;
      lifted = true; tile.classList.add('lifted');
      if (!RM.matches) { tile.style.transition = 'scale 120ms var(--ease-out), box-shadow 120ms var(--ease-out)'; tile.style.scale = '1.02'; }
      cacheRects(); placeGhost();
      announce(`${CAT[id]?.label || 'Tile'} picked up`);
    }
    tile.style.translate = `${ev.clientX - off.x - nat.x}px ${ev.clientY - off.y - nat.y}px`;
    const hit = rects.find(o => ev.clientX > o.r.left + o.r.width * 0.2 && ev.clientX < o.r.right - o.r.width * 0.2 && ev.clientY > o.r.top + o.r.height * 0.2 && ev.clientY < o.r.bottom - o.r.height * 0.2);
    if (hit) {
      const from = layout.findIndex(t => t.id === id), to = layout.findIndex(t => t.id === hit.id);
      if (from !== to) {
        flip(() => {
          layout.splice(to, 0, layout.splice(from, 1)[0]);
          const ref = grid.querySelector(`.tile[data-id="${hit.id}"]`);
          if (to > from) ref.after(tile); else ref.before(tile);
        }, id);
        cacheRects(); placeGhost();
        tile.style.translate = `${ev.clientX - off.x - nat.x}px ${ev.clientY - off.y - nat.y}px`;
      }
    }
  };
  const up = ev => {
    if (ev.pointerId !== e.pointerId) return;
    handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', up);
    ghost?.remove();
    dragging = null;
    if (!lifted) return;
    if (RM.matches) { tile.style.translate = ''; tile.classList.remove('lifted'); tile.style.scale = ''; drawHourTile(); return; }
    tile.style.transition = `translate 350ms ${SPRING_DROP}, scale 200ms var(--ease-out), box-shadow 200ms var(--ease-out)`;
    tile.style.translate = ''; tile.style.scale = '';
    setTimeout(() => { tile.classList.remove('lifted'); tile.style.transition = ''; drawHourTile(); }, 360);
    announce(`${CAT[id]?.label || 'Tile'} dropped at position ${layout.findIndex(t => t.id === id) + 1} of ${layout.length}`);
  };
  handle.addEventListener('pointermove', move); handle.addEventListener('pointerup', up); handle.addEventListener('pointercancel', up);
}
const SIZE_DIM = { S: [2, 1], M: [4, 1], L: [4, 2], XL: [8, 4] };
function startResize(tile, e, handle) {
  const grid = $('#tiles'), id = tile.dataset.id, t = layout.find(x => x.id === id);
  const allowed = (CAT[id] || customs[id])?.sizes || ['S', 'M', 'L'];
  const r = tile.getBoundingClientRect(), gr = grid.getBoundingClientRect();
  const colW = gr.width / 12, rowH = parseFloat(getComputedStyle(grid).gridAutoRows) || 120;
  const line = document.createElement('div'); line.className = 'rszline'; line.innerHTML = '<span></span>'; grid.appendChild(line);
  let pick = t.size;
  dragging = { id, pid: e.pointerId };
  const show = () => { const [c, rr] = SIZE_DIM[pick]; Object.assign(line.style, { left: r.left - gr.left + 'px', top: r.top - gr.top + 'px', width: Math.min(c * colW, gr.right - r.left) + 'px', height: rr * rowH + 'px' }); line.firstChild.textContent = 'Size ' + pick; };
  show();
  const move = ev => {
    const cw = (ev.clientX - r.left) / colW, rh = (ev.clientY - r.top) / rowH;
    pick = allowed.reduce((best, s) => { const [c, rr] = SIZE_DIM[s], d = Math.hypot(c - cw, (rr - rh) * 1.6); return d < best.d ? { s, d } : best; }, { s: t.size, d: Infinity }).s;
    show();
  };
  const up = () => {
    handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', up);
    line.remove(); dragging = null;
    if (pick !== t.size) { flip(() => { t.size = pick; renderTiles(); }); announce(`${CAT[id]?.label} is now size ${pick}`); }
  };
  handle.addEventListener('pointermove', move); handle.addEventListener('pointerup', up); handle.addEventListener('pointercancel', up);
}
let picked = null;
function tileKeys(e) {
  if (!editing) return;
  const tileEl = e.target.closest('.tile[data-id]'); if (!tileEl) return;
  const id = tileEl.dataset.id, label = (CAT[id] || customs[id])?.label || 'Tile';
  if (e.key === ' ' && (e.target.classList.contains('tile-hit') || e.target.classList.contains('hchart'))) {
    e.preventDefault();
    if (!picked) { picked = { id, from: layout.findIndex(t => t.id === id) }; tileEl.classList.add('picked'); announce(`${label} picked up, position ${picked.from + 1} of ${layout.length}. Arrows move, Shift and arrows resize, Space drops, Escape cancels.`); }
    else { picked = null; $$('.tile.picked').forEach(t => t.classList.remove('picked')); announce(`${label} dropped at position ${layout.findIndex(t => t.id === id) + 1} of ${layout.length}`); }
    return;
  }
  if (!picked || picked.id !== id) return;
  const i = layout.findIndex(t => t.id === id), t = layout[i];
  const fwd = e.key === 'ArrowRight' || e.key === 'ArrowDown', back = e.key === 'ArrowLeft' || e.key === 'ArrowUp';
  if (e.key === 'Escape') {
    e.preventDefault(); e.stopPropagation();
    layout.splice(picked.from, 0, layout.splice(i, 1)[0]); picked = null; renderTiles(); focusTile(id); announce(`${label} move canceled`); return;
  }
  if (!fwd && !back) return;
  e.preventDefault();
  if (e.shiftKey) {
    const sizes = (CAT[id] || customs[id])?.sizes || ['S', 'M', 'L'];
    const j = clamp(sizes.indexOf(t.size) + (e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : -1), 0, sizes.length - 1);
    t.size = sizes[j]; announce(`${label} size ${t.size}`);
  } else {
    const j = clamp(i + (fwd ? 1 : -1), 0, layout.length - 1);
    layout.splice(j, 0, layout.splice(i, 1)[0]); announce(`${label}, position ${j + 1} of ${layout.length}`);
  }
  renderTiles(); /* keyboard actions are instant */
  const n = $(`#tiles .tile[data-id="${id}"]`); n?.classList.add('picked'); focusTile(id);
}
function openAddTile() {
  const v = V(S.range);
  const groups = ['Store', 'Customers', 'Meta', 'Google', 'TikTok', 'Amazon', 'Email and SMS', 'Plan'];
  const gl = { Meta: 'meta', Google: 'google', TikTok: 'tiktok', Amazon: 'amazon', Store: 'shopify' };
  const rows = g => {
    if (g === 'TikTok' || g === 'Amazon') return `<li style="grid-template-columns:1fr auto"><span class="muted">${g} is not connected</span><a href="#" data-soon>Connect</a></li>`;
    if (g === 'Plan') return `<li style="grid-template-columns:1fr auto"><span class="muted">Pace tiles live in the November pace block below.</span><span></span></li>`;
    return Object.entries(CAT).filter(([, c]) => c.group === g).map(([id, c]) => { const on = layout.some(t => t.id === id); return `<li style="grid-template-columns:1fr auto auto;align-items:center"><span>${esc(c.label)}</span><span class="num ink2">${id === 'hourly' ? '' : metricValue(id, v)}</span>${on ? '<span class="muted" style="font-size:12px">On Home</span>' : `<button class="btn press" type="button" data-addtile="${id}" style="height:32px">${ic('plus', 's16')}Add</button>`}</li>`; }).join('');
  };
  const html = `<div class="sh-h"><div class="sh-top"><h2>Add a tile</h2><span class="grow"></span><button class="xbtn" type="button" aria-label="Close">${ic('x')}</button></div>
    <input class="tsearch" style="width:100%;margin-top:10px" placeholder="Find a metric" data-autofocus id="tileQ"></div>
    <div class="sh-body" id="tileCat">
      <details class="block" style="margin:0 0 16px;padding:0"><summary class="bh" style="cursor:pointer;min-height:44px"><b>Custom formula</b><span class="note">Name, formula, format</span></summary>
        <div class="form" style="padding:12px 16px"><label>Name<input id="cfName" value="Sales per new customer"></label>
        <label>Formula<span style="display:flex;gap:6px;flex-wrap:wrap"><select id="cfA" class="tsearch" style="width:auto">${['store_sales', 'ad_spend', 'orders', 'new_customers'].map(k => `<option value="${k}">${CAT[k].label}</option>`).join('')}</select>
          <select id="cfOp" class="tsearch" style="width:auto"><option>/</option><option>x</option><option>+</option><option>${MINUS}</option></select>
          <select id="cfB" class="tsearch" style="width:auto">${['new_customers', 'orders', 'ad_spend', 'store_sales'].map(k => `<option value="${k}">${CAT[k].label}</option>`).join('')}</select></span></label>
        <label>Format<select id="cfFmt" class="tsearch" style="width:auto"><option value="money">Money</option><option value="ratio">Ratio (x)</option><option value="int">Count</option></select></label>
        <div><button class="btn primary press" type="button" id="cfAdd">Add custom tile</button></div></div></details>
      ${groups.map(g => `<div class="subh" data-g>${gl[g] ? logo(gl[g], 14) : ''}${g}</div><ul class="list" style="border:1px solid var(--rule);border-radius:8px">${rows(g)}</ul>`).join('')}</div>`;
  openSheet({ key: 'addtile', cls: 'w420', url: { sheet: 'addtile' }, html, onOpen: el => {
    el.querySelector('#tileQ').addEventListener('input', ev => { const q = ev.target.value.toLowerCase(); $$('#tileCat li', el).forEach(li => { li.hidden = !li.textContent.toLowerCase().includes(q); }); });
    el.addEventListener('click', ev => {
      const b = ev.target.closest('[data-addtile]');
      if (b) { addTile({ id: b.dataset.addtile, size: b.dataset.addtile === 'hourly' ? 'XL' : 'S' }); closeTop(); }
      if (ev.target.closest('#cfAdd')) {
        const a = el.querySelector('#cfA').value, op = el.querySelector('#cfOp').value, bb = el.querySelector('#cfB').value, f = el.querySelector('#cfFmt').value, name = el.querySelector('#cfName').value || 'Custom';
        const val = (k, vv) => ({ store_sales: vv.sales, ad_spend: vv.spend, orders: vv.orders, new_customers: vv.newCust }[k]);
        const id = 'custom:' + Date.now().toString(36);
        customs[id] = { label: name, sizes: ['S', 'M'], desc: `${CAT[a].label} ${op} ${CAT[bb].label}`, calc: vv => { const p = val(a, vv), q = val(bb, vv); return op === '/' ? p / q : op === 'x' ? p * q : op === '+' ? p + q : p - q; }, fmt: f === 'money' ? money : f === 'ratio' ? x2 : int };
        addTile({ id, size: 'S' }); closeTop();
      }
    });
  } });
}
function addTile(t) {
  layout.push(t);
  renderTiles();
  const el = $(`#tiles .tile[data-id="${CSS.escape(t.id)}"]`);
  if (!el) return;
  el.scrollIntoView({ block: 'nearest', behavior: RM.matches ? 'auto' : 'smooth' });
  if (!RM.matches) { el.classList.add('entering'); el.getBoundingClientRect(); el.classList.add('entered'); el.classList.remove('entering'); setTimeout(() => el.classList.remove('entered'), 200); }
  announce(`${(CAT[t.id] || customs[t.id]).label} tile added at the end`);
}

/* ------------------------------------------------------------------ METRIC SHEET */
const MS = {
  mer: { name: 'Store MER', f: 'sales / ad spend', src: 'shopify', get: d => d.sales / d.spend, fmt: x2, kind: 'ratio' },
  store_sales: { name: 'Store sales', f: 'Shopify, minus tax', src: 'shopify', get: d => d.sales, fmt: money, kind: 'money' },
  ad_spend: { name: 'Ad spend', f: 'all platforms plus typed costs', src: null, get: d => d.spend, fmt: money, kind: 'money' },
  new_customers: { name: 'New customers', f: 'first-time buyers', src: 'shopify', get: d => d.newOrders ?? d.new_orders, fmt: int, kind: 'count' },
  ncpa: { name: 'Cost per new customer', f: 'ad spend / new customers', src: null, get: d => d.spend / (d.newOrders ?? d.new_orders), fmt: money, kind: 'money', dir: 'down' },
  amer: { name: 'New-customer MER', f: 'new-customer sales / ad spend', src: null, get: d => (d.newRev ?? d.new_rev) / d.spend, fmt: x2, kind: 'ratio' },
  orders: { name: 'Orders', f: 'paid orders', src: 'shopify', get: d => d.orders, fmt: int, kind: 'count' },
  aov: { name: 'AOV', f: 'store sales / orders', src: 'shopify', get: d => d.sales / d.orders, fmt: money, kind: 'money' },
};
function openMetricSheet(id, { opener, view, history: hist, instant } = {}) {
  const def = MS[id];
  if (!def) { toast('Details for this tile are not in the sample yet.', { ms: 3000 }); return; }
  const st = { id, view: view || Q.get('sview') || 'bars', range: S.range, mode: 'hour' };
  const el = openSheet({ key: 'metric', cls: '', url: { sheet: 'metric:' + (id === 'mer' ? 'store_mer' : id), sview: st.view }, history: hist, instant, html: '<div class="mwrap" style="display:contents"></div>', onOpen: el => {
    paintMetric(el, st);
  } });
  el._st = st;
}
function paintMetric(el, st) {
  const def = MS[st.id];
  const today = st.range === 'today';
  const v = V(st.range);
  const val = { mer: v.mer, store_sales: v.sales, ad_spend: v.spend, new_customers: v.newCust, ncpa: v.ncpa, amer: v.amer, orders: v.orders, aov: v.aov }[st.id];
  const prev = { mer: v.merPrev, store_sales: v.salesPrev, ad_spend: v.spendPrev, new_customers: v.newCustPrev, ncpa: v.ncpaPrev, amer: v.amerPrev, orders: v.ordersPrev, aov: v.aovPrev }[st.id];
  const dg = today && ['mer', 'new_customers', 'ncpa', 'amer'].includes(st.id) ? DAG : '';
  const pdg = today ? DAG : '';
  const diff = prev != null ? val - prev : null;
  const dtxt = diff == null ? '' : def.kind === 'ratio' ? `${diff >= 0 ? '+' : MINUS}${Math.abs(diff).toFixed(2)} (${pctU(Math.abs(diff) / prev)})` : `${diff >= 0 ? '+' : MINUS}${def.fmt(Math.abs(diff))} (${pctU(Math.abs(diff) / prev)})`;
  let goalBlock = '';
  if (st.id === 'mer') {
    if (today) { const g = goalGap(val, D.goals.mer); goalBlock = goalRule({ value: val, goal: D.goals.mer, goalName: 'Store MER goal, sale plan', be: D.goals.be, beName: 'Break-even, sale plan' }) + `<div class="gr-dist">${status(g.better)}<span class="num">${g.signed} over Store MER goal, sale plan ${x2(D.goals.mer)} (${g.pct})</span></div>`; }
    else { const g = goalGap(D.saleMer, D.goals.mer); goalBlock = goalRule({ value: val, goal: D.goals.mer, goalName: 'Store MER goal, sale plan', be: D.goals.be, beName: 'Break-even, sale plan' }) + `<div class="gr-dist"><span>No store MER goal covers the whole window. Sale days in it (Thu Nov 26 to Fri Nov 27): <b class="num">${x2(D.saleMer)}</b> vs Store MER goal, sale plan ${x2(D.goals.mer)}, ${g.signed} over (${g.pct}).</span>${status(g.better)}</div>`; }
  } else if (st.id === 'ncpa' || st.id === 'new_customers') {
    const g = goalGap(v.ncpa, D.goals.ncpa, 'down', 'money');
    goalBlock = goalRule({ value: v.ncpa, goal: D.goals.ncpa, goalName: 'Cost per new customer goal', dir: 'down', fmt: money }) + `<div class="gr-dist">${status(g.better, 'down')}<span class="num">${g.amt} ${g.word} Cost per new customer goal ${moneyG(D.goals.ncpa)}. Lower is better.</span></div>`;
  } else if (st.id === 'amer') {
    const g = goalGap(v.amer, D.goals.amer);
    goalBlock = goalRule({ value: v.amer, goal: D.goals.amer, goalName: 'New-customer MER goal, November' }) + `<div class="gr-dist">${status(g.better)}<span class="num">${g.signed} over (${g.pct})</span></div>`;
  }
  const formula = st.id === 'mer' ? `${logo('shopify')} <a href="#" data-ms="store_sales">Store sales ${money(v.sales)}</a> / <a href="#" data-ms="ad_spend">Ad spend ${money(v.spend)}</a>${dg ? '' : ''}
      <br>= ${logo('meta')} Meta ${money(v.meta)}${pdg} + ${logo('google')} Google ${money(v.google)}${pdg} + extra ad costs ${money(v.extra)}<br><span class="muted">Triple Whale shows this the other way round: ${Math.round(100 / val)}% there is ${x2(val)} here.</span>`
    : st.id === 'aov' ? `<a href="#" data-ms="store_sales">Store sales ${money(v.sales)}</a> / <a href="#" data-ms="orders">Orders ${int(v.orders)}</a>`
    : st.id === 'ncpa' ? `<a href="#" data-ms="ad_spend">Ad spend ${money(v.spend)}</a> / <a href="#" data-ms="new_customers">New customers ${int(v.newCust)}</a>${dg}` : `<span class="muted">${esc(DEF_DESC[st.id] || def.f)}</span>`;
  const tabs = [['bars', 'Bars'], ['cmp', 'Comparison'], ['breakdown', 'Breakdown'], ['orders', 'Orders', today ? int(v.orders) : int(D.week.orders)]];
  el.querySelector('.mwrap').innerHTML = `
    <div class="sh-h"><div class="sh-top">${def.src ? logo(def.src, 18) : ''}<h2>${def.name}</h2><span class="f">${def.f}</span><span class="grow"></span>
      <button class="btn quiet press hide-m" type="button" data-expand aria-pressed="${el.classList.contains('wide')}">${ic(el.classList.contains('wide') ? 'arrows-minimize' : 'arrows-maximize', 's16')}${el.classList.contains('wide') ? 'Collapse' : 'Expand'}</button>
      <button class="xbtn" type="button" aria-label="Close">${ic('x')}</button></div>
      <div class="sh-val"><span class="v num">${def.fmt(val)}${dg}</span>${prev != null && S.cmp !== 'none' ? `<span class="was num">was ${def.fmt(prev)}${pdg}</span><span class="delta num">${ic(diff >= 0 ? 'arrow-up-right' : 'arrow-down-right', 's14')}${dtxt}</span>` : ''}<span class="grow"></span><span class="muted hide-m" style="font-size:12px">Updated 12:02 PM</span></div>
      ${goalBlock}<div class="formula num">${formula}</div></div>
    <div class="sh-ctl"><button class="ctl press" type="button" data-srange aria-haspopup="menu" aria-expanded="false">${ic('calendar-event', 's16')}${RANGES[st.range]}${ic('chevron-down', 's16')}</button><span class="ctl" style="border-style:dashed">${S.cmp === 'none' ? 'No compare' : CMP[st.range][0] + ' ' + CMP[st.range][1]}</span></div>
    <div class="sh-tabs" role="tablist">${tabs.map(([k, l, c]) => `<button role="tab" type="button" aria-selected="${st.view === k}" data-sv="${k}">${l}${c ? `<span class="c num">${c}</span>` : ''}</button>`).join('')}</div>
    <div class="sh-body" role="tabpanel"></div>
    <div class="sh-foot"><span class="src">${logo('shopify')} read 12:02 PM · Amazon ${money(D.store.amazon.sales)} not in · TikTok Shop none · Email first orders in · Tax ${money(D.store.taxes)} out · Returns ${money(D.store.returns)} taken out</span><span class="grow"></span>
      <button class="btn quiet press" type="button" data-copy>${ic('link', 's16')}<span class="long">Copy link</span></button><button class="btn quiet press" type="button" data-soon>${ic('download', 's16')}<span class="long">Download CSV</span></button><button class="btn quiet press" type="button" id="askNum">${ic('message-question', 's16')}<span class="long">Ask about this number</span></button></div>`;
  paintMetricBody(el, st);
  if (!el._wired) {
    el._wired = true;
    el.addEventListener('click', e => {
      const t = e.target.closest('[data-sv]');
      if (t) { st.view = t.dataset.sv; Q.set('sview', st.view); writeURL(false); $$('[data-sv]', el).forEach(b => b.setAttribute('aria-selected', String(b === t))); paintMetricBody(el, st); return; }
      const ms = e.target.closest('[data-ms]');
      if (ms) { e.preventDefault(); st.id = ms.dataset.ms; st.view = 'bars'; Q.set('sheet', 'metric:' + st.id); writeURL(true); paintMetric(el, st); return; }
      if (e.target.closest('[data-expand]')) { el.classList.toggle('wide'); paintMetric(el, st); return; }
      if (e.target.closest('[data-copy]')) { navigator.clipboard?.writeText(location.href).catch(() => {}); toast('Link copied. It opens this exact view.', { ms: 3000 }); return; }
      if (e.target.closest('#askNum')) { $('#askBtn').click(); return; }
      const sr = e.target.closest('[data-srange]');
      if (sr) openPop(sr, `<div class="menu" role="menu"><button role="menuitemradio" aria-checked="${st.range === 'today'}" data-r="today">Today so far</button><button role="menuitemradio" aria-checked="${st.range === '7d'}" data-r="7d">Last 7 days: Nov 21 to 27</button></div>`, { role: 'menu', onOpen: p => p.addEventListener('click', ev => {
        const b = ev.target.closest('[data-r]'); if (!b) return; closePop(true);
        if (b.dataset.r === st.range) return;
        const body = el.querySelector('.sh-body'); body.classList.add('reading');
        setTimeout(() => { st.range = b.dataset.r; Q.set('srange', st.range); writeURL(false); paintMetric(el, st); }, 380);
      }) });
    });
    el.addEventListener('keydown', e => {
      if (e.target.closest('[role="tab"]') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        const tabs = $$('[data-sv]', el), i = tabs.indexOf(e.target), n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
        n.focus(); n.click();
      }
    });
    const ro = new ResizeObserver(() => { if (st.view === 'bars' || st.view === 'cmp') paintMetricBody(el, st); });
    setTimeout(() => ro.observe(el.querySelector('.sh-body') || el), 250);
    el._onClose = () => ro.disconnect();
  }
}
function paintMetricBody(el, st) {
  const body = el.querySelector('.sh-body'); if (!body) return;
  body.classList.remove('reading');
  const def = MS[st.id], today = st.range === 'today';
  if (st.view === 'bars') {
    if (today) {
      body.innerHTML = `<div class="readout num" style="padding:0 0 6px"></div><div class="hchart" tabindex="0" style="height:360px" aria-label="Chart. Arrows read each hour."></div><p class="notice" style="margin-top:8px">Sales by hour: Triple Whale live. Spend by hour: Meta; Google reports by day and is spread across the hours so far.</p>`;
      const box = body.querySelector('.hchart'); drawHourly(box, { range: 'today', mode: 'hour' }); wireHourly(body, { range: 'today', mode: 'hour' });
      return;
    }
    body.innerHTML = `<div class="readout num" style="padding:0 0 6px" aria-live="polite"></div><div class="mchart"></div>${metricLanes(st)}${st.id === 'mer' ? `<div class="subh" style="margin-top:14px">Dollars behind it <span class="note">one dollar scale, sales up, spend down</span></div><div class="mchart" data-dollars></div><p class="notice">${x2(V('7d').mer)} is the whole window: total sales / total spend, not the average of the days.</p>` : ''}`;
    drawDaily(body.querySelector('.mchart'), st, body.querySelector('.readout'));
    if (st.id === 'mer') drawDollars(body.querySelector('[data-dollars]'));
    return;
  }
  if (st.view === 'cmp') {
    const rows = D.days.map(d => { const a = def.get(d), b = def.get(d.prev); return `<tr><td>${dayLong(d.date)}</td><td class="r">${def.fmt(a)}</td><td class="r">${def.fmt(b)}</td><td class="r">${def.kind === 'ratio' ? (a - b >= 0 ? '+' : MINUS) + Math.abs(a - b).toFixed(2) : sgnPct((a - b) / b)}</td></tr>`; }).join('');
    const v = V('7d'); const tot = { mer: [v.mer, v.merPrev], store_sales: [v.sales, v.salesPrev], ad_spend: [v.spend, v.spendPrev], new_customers: [v.newCust, v.newCustPrev], ncpa: [v.ncpa, v.ncpaPrev], amer: [v.amer, v.amerPrev], orders: [v.orders, v.ordersPrev], aov: [v.aov, v.aovPrev] }[st.id];
    body.innerHTML = `${today ? '<p class="notice" style="margin-bottom:10px">Comparison by day uses Last 7 days; today has no stored compare by hour.</p>' : ''}<div class="mchart"></div><div class="tablebox" style="margin-top:12px"><table class="t"><thead><tr><th>Date</th><th class="r">Now</th><th class="r">Then (Nov 14 to 20)</th><th class="r">Change</th></tr></thead><tbody>${rows}
      <tr class="total"><td>Whole window</td><td class="r">${def.fmt(tot[0])}</td><td class="r">${def.fmt(tot[1])}</td><td class="r">${def.kind === 'ratio' ? (tot[0] - tot[1] >= 0 ? '+' : MINUS) + Math.abs(tot[0] - tot[1]).toFixed(2) : sgnPct((tot[0] - tot[1]) / tot[1])}</td></tr></tbody></table></div>`;
    drawCompare(body.querySelector('.mchart'), st);
    return;
  }
  if (st.view === 'breakdown') { body.innerHTML = breakdownHTML(st); wireBreakdown(body); return; }
  const w = today ? { orders: D.today.orders, sales: D.today.sales } : { orders: D.week.orders, sales: D.week.sales };
  body.innerHTML = `<div class="fstrip"><div><div class="k">Orders</div><div class="v num">${int(w.orders)}</div></div><div><div class="k">Sum</div><div class="v num">${money(w.sales)}</div></div>
    <div><div class="k">New vs returning</div>${today ? `<div class="s">Split for today lands with the Shopify sync.</div>` : `<div class="splitbar"><span style="flex:${D.week.new_orders};background:var(--s-store)"></span><span style="flex:${D.week.orders - D.week.new_orders};background:var(--rule-strong)"></span></div><div class="s num">New ${int(D.week.new_orders)} · returning ${int(D.week.orders - D.week.new_orders)}</div>`}</div></div>
    <p class="empty-teach">Orders behind store sales are not listed yet. When they are, each row shows the order, its first and last click, and whether the buyer was new. The total at the bottom always matches ${money(w.sales)}.</p>`;
}
function metricLanes(st) {
  const L = 52;
  return `<div class="subh" style="margin-top:6px">Changes <span class="note">${plural(D.acts.length, 'change', 'changes')}, on the same days as the chart</span></div><div class="mchart" data-lane style="height:26px"></div>
    <div class="notice" style="display:flex;gap:6px;align-items:center;margin-top:4px">${logo('shopify')} Source: Shopify, all 7 days</div>`;
}
function drawDaily(box, st, ro) {
  const def = MS[st.id];
  const W = Math.max(300, box.clientWidth || 680), H = PHONE.matches ? 200 : 250, L = 44, R = 10, T = 22, B = 22;
  const days = D.days, n = days.length, cw = (W - L - R) / n;
  const vals = days.map(def.get), cmp = S.cmp === 'none' ? null : days.map(d => def.get(d.prev));
  const mx = niceMax(Math.max(...vals, ...(cmp || []), st.id === 'mer' ? D.goals.mer : 0) * 1.08);
  const ph = H - T - B, y = v => T + ph - (v / mx) * ph;
  const id = 'd' + (++UID);
  let s = '';
  days.forEach((d, i) => { if (d.weekend) s += `<rect x="${L + cw * i}" y="${T - 10}" width="${cw}" height="${ph + 10}" style="fill:var(--sunk)"/>`; });
  [0.5, 1].forEach(f => { s += `<line class="grid-l" x1="${L}" x2="${W - R}" y1="${y(mx * f)}" y2="${y(mx * f)}"/><text class="ax" x="${L - 6}" y="${y(mx * f) + 4}" text-anchor="end">${def.kind === 'money' ? money(mx * f, true) : def.kind === 'ratio' ? (mx * f).toFixed(1) + 'x' : int(mx * f)}</text>`; });
  const bw = Math.min(cw * 0.5, 40);
  const iMax = vals.indexOf(Math.max(...vals)), iMin = vals.indexOf(Math.min(...vals));
  days.forEach((d, i) => {
    const x = L + cw * (i + 0.5) - bw / 2, h = (vals[i] / mx) * ph;
    s += `<path d="${barPath(x, y(vals[i]), bw, h)}" style="fill:var(--s-store)" data-i="${i}"/>`;
    if (i === iMax || i === iMin || i === n - 1) s += `<text class="labk" x="${x + bw / 2}" y="${y(vals[i]) - 6}" text-anchor="middle">${def.kind === 'ratio' ? vals[i].toFixed(2) : def.fmt(vals[i])}</text>`;
    s += `<text class="ax" x="${x + bw / 2}" y="${H - 6}" text-anchor="middle">${PHONE.matches ? d.label.split(' ')[0].slice(0, 1) : d.label}</text>`;
  });
  if (cmp) { let p = ''; cmp.forEach((v, i) => { const xa = L + cw * i, xb = xa + cw; p += (i ? 'L' : 'M') + `${xa},${y(v)}L${xb},${y(v)}`; }); s += `<path d="${p}" fill="none" style="stroke:var(--s-compare)" stroke-width="1.5" stroke-dasharray="4 3"/>`; }
  if (st.id === 'mer') {
    const ci = days.findIndex(d => d.sale), xa = L + cw * ci, xb = W - R;
    s += `<line x1="${xa}" x2="${xb}" y1="${y(D.goals.mer)}" y2="${y(D.goals.mer)}" style="stroke:var(--ink)" stroke-dasharray="5 3"/><line x1="${xb - 1}" x2="${xb - 1}" y1="${y(D.goals.mer) - 7}" y2="${y(D.goals.mer) + 7}" style="stroke:var(--ink)" stroke-width="2"/>`;
    s += `<text class="lab" x="${xb - 4}" y="${y(D.goals.mer) + 14}" text-anchor="end">Goal ${x2(D.goals.mer)}, sale only</text>`;
    s += `<line x1="${xa}" x2="${xb}" y1="${y(D.goals.be)}" y2="${y(D.goals.be)}" style="stroke:var(--ink-2)" stroke-dasharray="1 3"/><text class="lab" x="${xb - 4}" y="${y(D.goals.be) + 14}" text-anchor="end">Break-even ${x2(D.goals.be)}</text>`;
    s += `<text class="ax" x="${L + 4}" y="${T - 8}">No store MER goal for Nov 21 to 25</text>`;
  }
  s += `<line class="base-l" x1="${L}" x2="${W - R}" y1="${T + ph}" y2="${T + ph}"/><g class="xh" style="display:none"><line y1="${T - 10}" y2="${T + ph}" style="stroke:var(--ink-2)"/></g>`;
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${def.name} by day" tabindex="0">${s}</svg>`;
  const lane = box.parentElement.querySelector('[data-lane]');
  if (lane) { let p = ''; pinList().forEach(pn => { const i = days.findIndex(d => d.date === pn.date); if (i >= 0) p += pinShape(pn.kind, L + cw * (i + 0.5), 13, pn.tip); }); lane.innerHTML = `<svg viewBox="0 0 ${W} 26" width="${W}" height="26" role="img" aria-label="Changes on the chart's days"><line class="grid-l" x1="${L}" x2="${W - R}" y1="13" y2="13"/>${p}</svg>`; }
  const svg = box.querySelector('svg'), xh = svg.querySelector('.xh');
  const say = i => { if (i == null) { xh.style.display = 'none'; ro.innerHTML = `${def.name}, Nov 21 to 27: <b>${def.fmt(def.get({ ...D.week, newOrders: D.week.new_orders, newRev: D.week.new_rev }))}</b> for the whole window`; return; }
    xh.style.display = ''; xh.setAttribute('transform', `translate(${L + cw * (i + 0.5)},0)`);
    ro.innerHTML = `${dayLong(days[i].date)}: <b>${def.fmt(vals[i])}</b>${cmp ? ` (then ${def.fmt(cmp[i])})` : ''}`; };
  let sel = null;
  const idx = e => { const r = svg.getBoundingClientRect(); return clamp(Math.floor(((e.clientX - r.left) * (W / r.width) - L) / cw), 0, n - 1); };
  svg.addEventListener('pointermove', e => { sel = idx(e); say(sel); });
  svg.addEventListener('pointerdown', e => { sel = idx(e); say(sel); });
  svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { sel = null; say(null); } });
  svg.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { sel = clamp((sel ?? n - 1) + (e.key === 'ArrowRight' ? 1 : -1), 0, n - 1); say(sel); e.preventDefault(); } });
  say(null);
}
function drawDollars(box) {
  const W = Math.max(300, box.clientWidth || 680), H = 120, L = 44, R = 10, days = D.days, n = days.length, cw = (W - L - R) / n;
  const up = Math.max(...days.map(d => d.sales)), dn = Math.max(...days.map(d => d.spend)), k = (H - 10) / (up + dn), y0 = 4 + up * k, bw = Math.min(cw * 0.5, 40);
  const id = 'dd' + (++UID);
  let s = `<defs>${hatchDefs(id + 'g', 'var(--s-google)')}${hatchDefs(id + 'o', 'var(--s-other)')}</defs>`;
  days.forEach((d, i) => {
    const x = L + cw * (i + 0.5) - bw / 2;
    s += `<path d="${barPath(x, y0 - d.sales * k - 1, bw, d.sales * k)}" style="fill:var(--s-store)"><title>${dayLong(d.date)}: sales ${money(d.sales)}</title></path>`;
    let yy = y0 + 1;
    [[d.meta, 'var(--s-meta)'], [d.google, `url(#${id}g)`], [d.extra, `url(#${id}o)`]].filter(z => z[0] > 0).forEach(([v, f]) => { const hh = v * k - 1; s += `<rect x="${x}" y="${yy}" width="${bw}" height="${hh}" style="fill:${f}"><title>${money(v)}</title></rect>`; yy += hh + 2; });
  });
  s += `<line class="base-l" x1="${L}" x2="${W - R}" y1="${y0}" y2="${y0}"/><text class="axl" x="${L - 6}" y="12" text-anchor="end">Sales</text><text class="axl" x="${L - 6}" y="${H - 2}" text-anchor="end">Spend</text>`;
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Sales above the line and spend below it, on one dollar scale">${s}</svg>`;
}
function drawCompare(box, st) {
  const def = MS[st.id];
  const W = Math.max(300, box.clientWidth || 680), H = 200, L = 44, R = 70, T = 14, B = 22, days = D.days, n = days.length;
  const a = days.map(def.get), b = days.map(d => def.get(d.prev));
  const mx = niceMax(Math.max(...a, ...b) * 1.05), mn = 0;
  const X = i => L + (i / (n - 1)) * (W - L - R), Y = v => T + (H - T - B) * (1 - (v - mn) / (mx - mn));
  const p = arr => arr.map((v, i) => `${i ? 'L' : 'M'}${X(i)},${Y(v)}`).join('');
  let s = [0.5, 1].map(f => `<line class="grid-l" x1="${L}" x2="${W - R}" y1="${Y(mx * f)}" y2="${Y(mx * f)}"/><text class="ax" x="${L - 6}" y="${Y(mx * f) + 4}" text-anchor="end">${def.kind === 'money' ? money(mx * f, true) : def.kind === 'ratio' ? (mx * f).toFixed(1) + 'x' : int(mx * f)}</text>`).join('');
  s += `<path d="${p(b)}" fill="none" style="stroke:var(--s-compare)" stroke-width="1.5" stroke-dasharray="4 3"/><path d="${p(a)}" fill="none" style="stroke:var(--s-store)" stroke-width="2"/>`;
  s += `<text class="labk" x="${X(n - 1) + 8}" y="${Y(a[n - 1]) + 4}">Now</text><text class="lab" x="${X(n - 1) + 8}" y="${Y(b[n - 1]) + 16}">Then</text>`;
  days.forEach((d, i) => { s += `<text class="ax" x="${X(i)}" y="${H - 6}" text-anchor="middle">${PHONE.matches ? d.label.slice(0, 1) : d.label}</text>`; });
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Now vs then by day">${s}</svg>`;
}
function breakdownHTML(st) {
  const meta = D.meta, goog = D.goog;
  const mode = st.bd || (st.id === 'store_sales' ? 'sales' : 'spend');
  const w = D.week, p = D.prev;
  let rows;
  if (mode === 'spend') {
    rows = [
      { name: 'Meta', lg: 'meta', now: w.meta_spend, then: p.meta_spend, kids: [{ name: 'Sales campaigns', now: meta.cur.sales_spend, then: meta.prev.sales_spend }, { name: 'Lead campaigns', now: meta.cur.lead_spend, then: meta.prev.lead_spend }] },
      { name: 'Google', lg: 'google', now: w.google_spend, then: p.google_spend },
      { name: 'Extra ad costs (added by hand)', now: w.ad_expense, then: p.ad_expense },
      { name: 'Other / not matched', now: w.spend - w.meta_spend - w.google_spend - w.ad_expense, then: p.spend - p.meta_spend - p.google_spend - p.ad_expense },
    ];
  } else {
    const r = id => D.all.rows.find(x => x.id === id);
    const dNow = w.sales - r('meta').revenue - r('google').revenue - r('email').revenue, dThen = p.sales - r('meta').prev_revenue - r('google').prev_revenue - r('email').prev_revenue;
    rows = [{ name: 'Meta', lg: 'meta', now: r('meta').revenue, then: r('meta').prev_revenue }, { name: 'Google', lg: 'google', now: r('google').revenue, then: r('google').prev_revenue },
      { name: 'Email and SMS', now: r('email').revenue, then: r('email').prev_revenue }, { name: 'Direct, organic and not credited', now: dNow, then: dThen }];
  }
  const tot = rows.reduce((a, r) => ({ now: a.now + r.now, then: a.then + r.then }), { now: 0, then: 0 });
  const maxAbs = Math.max(...rows.flatMap(r => [r, ...(r.kids || [])]).map(r => Math.abs(r.now - r.then)), 1);
  const cb = c => `<span class="cbar" aria-hidden="true"><span class="mid"></span><i class="${c < 0 ? 'neg' : ''}" style="${c >= 0 ? `left:50%;width:${c / maxAbs * 50}%` : `right:50%;width:${-c / maxAbs * 50}%`}"></i></span>`;
  const sg = c => (c > 0 ? '+' : c < 0 ? MINUS : '') + money(Math.abs(c));
  const row = (r, kid) => `<tr ${kid ? 'class="kid"' : ''}><td style="${kid ? 'padding-left:32px' : ''}"><span class="nm">${r.lg ? logo(r.lg, 16) : ''}${esc(r.name)}</span></td><td class="r">${money(r.now)}</td><td class="r hide-phone">${pctU(r.now / tot.now)}</td><td class="r hide-phone">${money(r.then)}</td><td class="r">${sg(r.now - r.then)}</td><td class="hide-phone">${cb(r.now - r.then)}</td></tr>`;
  const v = V('7d');
  return `<div class="fstrip"><div><div class="k">${logo('shopify')} Store sales</div><div class="v num">${money(w.sales)}</div><div class="s num">vs ${money(p.sales)} (${sg(w.sales - p.sales)}, ${sgnPct((w.sales - p.sales) / p.sales)})</div></div>
      <div><div class="k">Ad spend</div><div class="v num">${money(w.spend)}</div><div class="s num">vs ${money(p.spend)} (${sg(w.spend - p.spend)}, ${sgnPct((w.spend - p.spend) / p.spend)})</div></div>
      <div><div class="k">MER</div><div class="v num">${x2(v.mer)}</div><div class="s num">vs ${x2(v.merPrev)} (+${(v.mer - v.merPrev).toFixed(2)})</div></div></div>
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px"><div class="seg sm" role="group" aria-label="Break down"><button type="button" data-bd="spend" aria-pressed="${mode === 'spend'}">Ad spend</button><button type="button" data-bd="sales" aria-pressed="${mode === 'sales'}">Store sales</button></div><span class="notice">Last 7 days vs Nov 14 to 20. Change bars add up to the total change.</span></div>
    <div class="tablebox stickycol"><table class="t"><thead><tr><th>${mode === 'spend' ? 'Platform' : 'Source'}</th><th class="r">Now</th><th class="r hide-phone">Share</th><th class="r hide-phone">Then</th><th class="r">Change</th><th class="hide-phone" style="width:150px">Change, from center</th></tr></thead>
    <tbody>${rows.map(r => row(r) + (r.kids || []).map(k => row(k, true)).join('')).join('')}
    <tr class="total"><td>Total</td><td class="r">${money(tot.now)}</td><td class="r hide-phone">100%</td><td class="r hide-phone">${money(tot.then)}</td><td class="r">${sg(tot.now - tot.then)}</td><td class="hide-phone"><span class="chk">${ic('circle-check', 's14')}= ${mode === 'spend' ? 'Ad spend' : 'Store sales'} in the header</span></td></tr></tbody></table></div>
    ${st.range === 'today' ? `<p class="notice" style="margin-top:10px">Today by platform: Meta ${money(SUGGESTED.metaToday)}${DAG} and Google ${money(SUGGESTED.googleToday)}${DAG}. The table shows Last 7 days, the window the fixtures break down.</p>` : ''}`;
}
function wireBreakdown(body) {
  body.addEventListener('click', e => { const b = e.target.closest('[data-bd]'); if (!b) return; const el = body.closest('.side'); el._st.bd = b.dataset.bd; body.innerHTML = breakdownHTML(el._st); wireBreakdown(body); }, { once: true });
}

/* ------------------------------------------------------------------ ADS */
let tree = [], openSet = new Set((Q.get('open') || '').split(',').filter(Boolean)), preset = Q.get('preset') || 'performance', filt = 'all', sortKey = null, sortDir = -1, liveActs = [];
function buildTree() {
  const m = D.meta;
  tree = m.campaigns.map(c => {
    const cr = { ...c, kind: 'cmp', children: [] };
    cr.children = c.adsets.map(s => { const sr = { ...s, kind: 'set', parent: cr, children: [] }; sr.children = s.ads.map(a => ({ ...a, kind: 'ad', parent: sr })); return sr; });
    return cr;
  });
  const sum = k => m.cur[k] - m.campaigns.reduce((a, c) => a + c[k], 0);
  tree.push({ id: 'rem', kind: 'rem', name: 'Ads now off or not matched', spend: sum('spend'), revenue: sum('revenue'), purchases: sum('purchases'), children: [] });
}
function allRows() { if (!tree.length && D) buildTree(); const out = []; const walk = r => { out.push(r); (r.children || []).forEach(walk); }; tree.forEach(walk); return out; }
const isLead = r => (r.kind === 'cmp' ? r.obj === 'leads' : r.parent ? isLead(r.parent) : false) || r.id === 'cmp_nl_lead';
const COLS = {
  budget: { h: 'Budget', w: 102, v: r => r.budget ?? -1, r: r => r.kind === 'cmp' ? `${money(r.budget)}/day` : r.kind === 'set' ? `<span class="muted" data-tip="Budget is set on the campaign">Campaign</span>` : '' },
  spend: { h: 'Spend', w: 108, v: r => r.spend, r: r => { const par = r.parent; const sh = par ? r.spend / par.spend : null; return `${money(r.spend)}${sh != null ? `<span class="share" data-tip="${pctU(sh)} of ${esc(par.name)}"><i style="width:${sh * 100}%"></i></span>` : ''}`; } },
  credited: { h: 'Credited sales', w: 96, v: r => r.revenue, r: r => isLead(r) && r.kind !== 'rem' ? `<span class="muted" data-tip="Credited to a lead campaign. It is judged on cost per lead.">${money(r.revenue)}</span>` : money(r.revenue) },
  credited_tc: { h: 'Credited sales', w: 130, v: r => r.revenue, r: r => `${money(r.revenue)}${r.platform_revenue ? `<span class="sub2">Meta says ${money(r.platform_revenue)}</span>` : ''}` },
  roas: { h: 'ROAS', w: 116, v: r => r.revenue / r.spend, r: r => {
    if (r.kind === 'rem') return '';
    if (isLead(r)) return `<span class="muted" data-tip="Lead campaign: judged on cost per lead">-</span>`;
    const v = r.revenue / r.spend; return `<span class="num">${x2(v)}</span>${smallRule(v, D.goals.metaRoas)}`; } },
  meta_roas: { h: "Meta's own ROAS", w: 120, v: r => (r.platform_revenue || 0) / r.spend, r: r => r.platform_revenue ? x2(r.platform_revenue / r.spend) : '' },
  gap: { h: 'Meta over TW', w: 100, v: r => (r.platform_revenue || 0) / (r.revenue || 1), r: r => r.platform_revenue ? '+' + pctU(r.platform_revenue / r.revenue - 1) : '' },
  cpa: { h: 'Cost per sale', w: 140, v: r => isLead(r) ? r.spend / (r.leads || 1) : r.spend / (r.purchases || 1), r: r => {
    if (r.kind === 'rem') return '';
    if (isLead(r)) { const c = r.spend / r.leads; return `${money(c)}/lead${smallRule(c, D.goals.cpl, 'down', 'money')}`; }
    const c = r.spend / r.purchases; return `${money(c)}${smallRule(c, D.goals.cpa, 'down', 'money')}`; } },
  purchases: { h: 'Purchases', w: 104, v: r => r.purchases, r: r => isLead(r) && r.kind !== 'rem' ? `<span data-tip="${int(r.purchases)} sales credited">${int(r.leads)} leads</span>` : int(r.purchases) },
  platform_purchases: { h: "Meta's count", w: 96, v: r => r.platform_purchases || 0, r: r => r.platform_purchases ? int(r.platform_purchases) : '' },
  d7: { h: 'Last 7 days', w: 76, v: () => 0, r: r => d7cell(r) },
  enough: { h: 'Enough data', w: 126, v: r => r.spend, r: r => r.kind === 'rem' ? '' : enoughCell(r) },
  impressions: { h: 'Impressions', w: 110, v: r => r.impressions || 0, r: r => r.impressions ? int(r.impressions) : '' },
  cpm: { h: 'CPM', w: 72, v: r => r.cpm || 0, r: r => r.cpm ? money(r.cpm) : '' },
  ctr: { h: 'CTR', w: 72, v: r => r.ctr || 0, r: r => r.ctr ? pctU(r.ctr) : '' },
  freq: { h: 'Frequency', w: 88, v: r => r.frequency || 0, r: r => r.frequency ?? '' },
  clicks: { h: 'Link clicks', w: 96, v: r => r.clicks || 0, r: r => r.clicks ? int(r.clicks) : '' },
  cpc: { h: 'CPC', w: 72, v: r => r.cpc || 0, r: r => r.cpc ? money(r.cpc) : '' },
  hook: { h: 'Hook rate', w: 88, v: r => r.hook || 0, r: r => r.hook ? pctU(r.hook) : '' },
  hold: { h: 'Hold rate', w: 88, v: r => r.hold || 0, r: r => r.hold ? pctU(r.hold) : '' },
  atc: { h: 'Add to carts', w: 100, v: r => r.atc || 0, r: r => r.atc ? int(r.atc) : '' },
  checkouts: { h: 'Checkouts', w: 92, v: r => r.checkouts || 0, r: r => r.checkouts ? int(r.checkouts) : '' },
  leads: { h: 'Leads', w: 88, v: r => r.leads || 0, r: r => r.leads ? int(r.leads) : '' },
  cpl: { h: 'Cost per lead', w: 120, v: r => r.leads ? r.spend / r.leads : 0, r: r => r.leads ? `${money(r.spend / r.leads)}${smallRule(r.spend / r.leads, D.goals.cpl, 'down', 'money')}` : '' },
};
const PRESETS = {
  performance: ['Performance', 'Spend, credited sales and goal reads for every level', ['budget', 'spend', 'credited', 'roas', 'cpa', 'purchases', 'd7', 'enough']],
  truth: ['Truth check', "Triple Whale's credit beside Meta's own count", ['spend', 'credited_tc', 'roas', 'meta_roas', 'gap', 'purchases', 'platform_purchases']],
  delivery: ['Delivery', 'Who saw it and what it cost to reach them', ['spend', 'impressions', 'cpm', 'ctr', 'freq', 'clicks', 'cpc']],
  creative: ['Creative', 'Did the ad stop the scroll and keep people watching', ['spend', 'hook', 'hold', 'ctr', 'roas', 'cpa']],
  funnel: ['Funnel', 'From click to purchase, step by step', ['spend', 'clicks', 'atc', 'checkouts', 'purchases', 'cpa']],
  leads: ['Leads', 'Lead campaigns, judged on cost per lead', ['spend', 'leads', 'cpl', 'd7']],
  budget: ['Budget', 'Where the daily budgets sit', ['budget', 'spend', 'credited', 'roas', 'd7']],
};
function d7cell(r) {
  let days = null;
  if (r.kind === 'total') days = D.meta.series.map(s => ({ r: s.revenue / s.spend }));
  if (r.id === 'ad_nl_101') days = F['ad-days'].days.map(d => ({ r: d.revenue / d.spend }));
  if (!days) return `<span class="muted" data-tip="Daily rows for this level are not in the sample">-</span>`;
  const g = D.goals.metaRoas, mx = Math.max(g * 1.6, ...days.map(d => d.r));
  const gl = 18 - (g / mx) * 18;
  return `<span class="d7" role="img" aria-label="${days.filter(d => d.r >= g).length} of 7 days at or over goal ${x2(g)}" data-tip="${days.map(d => d.r.toFixed(2)).join(', ')} against ${x2(g)}">${days.map(d => `<i class="${d.r >= g ? '' : 'under'}" style="height:${Math.max(3, (d.r / mx) * 18)}px"></i>`).join('')}<i class="open" style="height:18px"></i><span class="gl" style="top:${gl}px"></span></span>`;
}
function enoughCell(r) {
  const spendOk = r.spend >= D.rules.judge_spend;
  const day = r.id === 'ad_nl_112' ? 4 : 7;
  const daysOk = day >= D.rules.judge_days;
  return `<span class="pips" aria-hidden="true"><i class="${spendOk ? 'on' : ''}"></i><i class="${daysOk ? 'on' : ''}"></i></span><span data-tip="Brand rule: $${D.rules.judge_spend} spend and ${D.rules.judge_days} days">${spendOk && daysOk ? 'Ready to read' : `Day ${day} of ${D.rules.judge_days}`}</span>`;
}
function statusTag(r) {
  if (r.kind === 'rem' || r.kind === 'total') return '';
  const off = r.status === 'PAUSED' || r.off;
  return `<span class="tag"><span class="st ${off ? 'off' : 'live'}" aria-hidden="true"></span>${off ? 'Off' : 'Live'}</span>`;
}
function nameCell(r, depth) {
  const exp = r.children?.length;
  const sub = r.kind === 'cmp' ? `Campaign · ${isLead(r) ? 'Leads' : 'Sales'}` : r.kind === 'set' ? 'Ad set' : r.kind === 'ad' ? { video: 'Video', image: 'Image', carousel: 'Carousel' }[r.media_type] : r.kind === 'total' ? 'Equals the header' : 'Remainder, so rows add up';
  const chev = exp ? `<button type="button" class="chev" aria-expanded="${openSet.has(r.id)}" aria-label="${openSet.has(r.id) ? 'Collapse' : 'Expand'} ${esc(r.name)}" data-tog="${r.id}" tabindex="-1">${ic('chevron-right', 's16')}</button>` : r.kind === 'ad' ? '' : '<span style="width:24px;flex-shrink:0"></span>';
  const inner = `${r.kind === 'ad' ? `<span class="thumb">${creativeSVG(r.id)}</span>` : ''}<span class="nt"><b title="${esc(r.name)}">${esc(r.name)}</b><small>${sub}${statusTag(r)}</small></span>`;
  return `<div class="nm">${chev}${r.kind === 'ad' ? `<button type="button" class="open" data-ad="${r.id}" tabindex="-1">${inner}</button>` : inner}</div>`;
}
function sortedKids(list) {
  if (!sortKey) return list;
  const c = COLS[sortKey];
  return [...list].sort((a, b) => (a.kind === 'rem') - (b.kind === 'rem') || (c.v(a) - c.v(b)) * sortDir);
}
function visible(r) {
  const q = ($('#treeQ')?.value || '').trim().toLowerCase();
  const match = n => n.name.toLowerCase().includes(q) || n.children?.some(match);
  if (q && !match(r)) return false;
  if (filt === 'off') return r.kind !== 'ad' || r.status === 'PAUSED';
  return true;
}
function treeHTML() {
  const cols = PRESETS[preset][2];
  const m = D.meta.cur;
  const total = { kind: 'total', name: 'Total', id: 'total', budget: D.meta.campaigns.reduce((a, c) => a + (c.status === 'ACTIVE' ? c.budget : 0), 0), spend: m.spend, revenue: m.revenue, purchases: m.purchases,
    platform_revenue: m.platform_revenue, platform_purchases: m.platform_purchases, impressions: m.impressions, cpm: m.cpm, ctr: m.ctr, frequency: m.frequency, clicks: m.clicks, cpc: m.cpc, hook: m.hook, hold: m.hold, atc: m.atc, checkouts: m.checkouts, leads: m.leads };
  const nameW = 1166 - cols.reduce((a, k) => a + COLS[k].w, 0) - 44;
  const head = `<colgroup><col>${cols.map(k => `<col style="width:${COLS[k].w}px">`).join('')}<col style="width:44px"></colgroup>
    <thead><tr><th scope="col">Name</th>${cols.map(k => `<th scope="col" ${sortKey === k ? `aria-sort="${sortDir < 0 ? 'descending' : 'ascending'}"` : ''}><button type="button" data-sort="${k}">${COLS[k].h}${ic('arrows-sort', 's14')}</button></th>`).join('')}<th><span class="sr">Change</span></th></tr></thead>`;
  const rowHTML = (r, depth) => {
    const cls = { cmp: 'cmp', set: 'aset', ad: 'ad', rem: 'rem', total: 'totals' }[r.kind];
    const canChange = r.kind === 'cmp' || r.kind === 'set' || r.kind === 'ad';
    const tot = r.kind === 'total';
    const cells = cols.map(k => `<td class="num">${tot && k === 'budget' ? `<span data-tip="Sum of live daily budgets">${money(r.budget)}/day</span>` : tot && (k === 'roas') ? `${x2(r.revenue / r.spend)}${smallRule(r.revenue / r.spend, D.goals.metaRoas)}` : tot && k === 'cpa' ? `${money(r.spend / r.purchases)}${smallRule(r.spend / r.purchases, D.goals.cpa, 'down', 'money')}` : tot && k === 'enough' ? '' : tot && k === 'credited' ? money(r.revenue) : COLS[k].r(r)}</td>`).join('');
    return `<tr class="${cls}" data-id="${r.id}" tabindex="${r.id === focusId ? 0 : -1}" ${r.kind === 'ad' ? 'data-adrow' : ''} aria-level="${depth + 1}" ${r.children?.length ? `aria-expanded="${openSet.has(r.id)}"` : ''}><td>${nameCell(r, depth)}</td>${cells}<td>${canChange && !tot ? `<button type="button" class="rowchange press" data-change="${r.id}" aria-label="Change ${esc(r.name)}" tabindex="-1" data-tip="Change">${ic('adjustments-horizontal', 's16')}</button>` : ''}</td></tr>`;
  };
  let body = rowHTML(total, 0);
  const walk = (list, depth) => sortedKids(list).forEach(r => { if (!visible(r)) return; body += rowHTML(r, depth); if (r.children?.length && openSet.has(r.id)) walk(r.children, depth + 1); });
  walk(tree, 0);
  return `<table class="tree" role="treegrid" aria-label="Meta campaigns, ad sets and ads" style="min-width:${240 + cols.reduce((a, k) => a + COLS[k].w, 0) + 44}px">${head}<tbody>${body}</tbody></table>`;
}
let focusId = 'total';
function kpiHTML() {
  const c = D.meta.cur, p = D.meta.prev, g = D.goals, cmpOn = S.cmp !== 'none';
  const r = c.revenue / c.spend, cpa = c.spend / c.purchases;
  const rg = goalGap(r, g.metaRoas), cg = goalGap(cpa, g.cpa, 'down', 'money');
  const dl = (a, b) => cmpOn ? `<div class="s">${delta(a, b, '')}</div>` : '';
  const cell = (k, v, rest, src = 'meta') => `<div><div class="k">${src ? logo(src, 12) : ''}${k}</div><div class="v num">${v}</div>${rest}</div>`;
  return `<div class="kpis">
    ${cell('Spend', money(c.spend), dl(c.spend, p.spend) + `<div class="mixbar" style="height:6px;margin-top:6px" role="img" aria-label="Sales campaigns ${money(c.sales_spend)}, lead campaigns ${money(c.lead_spend)}"><span style="flex:${c.sales_spend};background:var(--s-meta)" data-tip="Sales campaigns ${money(c.sales_spend)}"></span><span style="flex:${c.lead_spend};background:var(--s-meta);opacity:.45" data-tip="Lead campaigns ${money(c.lead_spend)}"></span></div><div class="s m num">Sales ${money(c.sales_spend, true)} · Leads ${money(c.lead_spend, true)}</div>`)}
    ${cell('Credited sales', money(c.revenue), dl(c.revenue, p.revenue) + `<div class="s m num">Meta says ${money(c.platform_revenue)} (${(c.platform_revenue / c.revenue).toFixed(2)}x)</div>`, '')}
    ${cell('ROAS', x2(r), `<div class="s">${smallRule(r, g.metaRoas)} ${status(rg.better)}</div><div class="s m num">${rg.signed} over goal ${x2(g.metaRoas)}</div>`, '')}
    ${cell('Cost per sale', money(cpa), `<div class="s">${smallRule(cpa, g.cpa, 'down', 'money')} ${status(cg.better, 'down')}</div><div class="s m num">${cg.amt} ${cg.word} goal ${moneyG(g.cpa)}</div>`, '')}
    ${cell('Purchases', int(c.purchases), dl(c.purchases, p.purchases), '')}
    ${cell('New customers', int(D.all.rows.find(x => x.id === 'meta').nc), `<div class="s m num">${money(c.spend / D.all.rows.find(x => x.id === 'meta').nc)} each</div>`, '')}
    ${cell('CPM', money(c.cpm), dl(c.cpm, p.cpm))}
    ${cell('CTR', pctU(c.ctr), cmpOn ? `<div class="s num">${ic('arrow-down-right', 's14')}${MINUS}${((p.ctr - c.ctr) * 100).toFixed(1)} pt</div>` : '')}
    ${cell('Frequency', String(c.frequency), cmpOn ? `<div class="s num">${ic('minus', 's14')}0.0%</div><div class="s m">vs Nov 14 to 20</div>` : '')}
  </div>
  <div class="health"><span class="ok"><span class="st live" aria-hidden="true"></span>Account active</span><span>Payment OK</span><span>0 rejected</span><span class="num">Read 11:58 AM</span><span class="grow"></span><span class="num">Live budgets ${money(D.meta.campaigns.reduce((a, c) => a + c.budget, 0))}/day</span></div>`;
}
function drawMetaDaily(box) {
  const s = D.meta.series, g = D.goals.metaRoas, n = s.length;
  const W = Math.max(300, box.clientWidth), phone = PHONE.matches;
  if (phone) {
    const H = 150, L = 8, R = 8, T = 22, cw = (W - L - R) / n;
    const gaps = s.map(d => d.revenue - d.spend * g), mx = Math.max(...gaps) * 1.15, y0 = H - 40;
    let o = `<line class="base-l" x1="${L}" x2="${W - R}" y1="${y0}" y2="${y0}"/>`;
    gaps.forEach((v, i) => { const x = L + cw * (i + 0.5) - cw * 0.3, h = (v / mx) * (y0 - T); o += `<path d="${barPath(x, y0 - h, cw * 0.6, h)}" style="fill:var(--s-meta)"/><text class="lab" x="${x + cw * 0.3}" y="${y0 - h - 4}" text-anchor="middle">+${int(v)}</text><text class="ax" x="${x + cw * 0.3}" y="${y0 + 14}" text-anchor="middle">${dayName(s[i].date).slice(0, 1)}</text>`; });
    let p = ''; pinList().forEach(pn => { const i = s.findIndex(d => d.date === pn.date); if (i >= 0) p += pinShape(pn.kind, L + cw * (i + 0.5), H - 10, pn.tip); });
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Dollars ahead of the Meta ROAS goal, by day">${o}${p}</svg>`;
    return;
  }
  const H = 300, L = 52, R = 150, T = 16, mainH = 170, laneY = T + mainH + 22, roasY = laneY + 20, roasH = 50, cw = (W - L - R) / n;
  const mx = niceMax(Math.max(...s.map(d => Math.max(d.revenue, d.spend * g))) * 1.05);
  const y = v => T + mainH - (v / mx) * mainH;
  const id = 'm' + (++UID);
  let o = `<defs>${hatchDefs(id + 'p', 'var(--s-compare)')}</defs>`;
  [0.5, 1].forEach(f => { o += `<line class="grid-l" x1="${L}" x2="${W - R}" y1="${y(mx * f)}" y2="${y(mx * f)}"/><text class="ax" x="${L - 6}" y="${y(mx * f) + 4}" text-anchor="end">${money(mx * f, true)}</text>`; });
  o += `<text class="ax" x="${L - 6}" y="${y(0) + 4}" text-anchor="end">$0</text>`;
  const bw = Math.min(cw * 0.42, 36);
  s.forEach((d, i) => { const x = L + cw * (i + 0.5) - bw / 2; o += `<path d="${barPath(x, y(d.spend), bw, (d.spend / mx) * mainH)}" style="fill:var(--rule-strong)"><title>${dayLong(d.date)}: spend ${money(d.spend)}</title></path>`; });
  const cx = i => L + cw * (i + 0.5);
  let need = '', sales = '';
  s.forEach((d, i) => { need += `${i ? 'L' : 'M'}${L + cw * i},${y(d.spend * g)}L${L + cw * (i + 1)},${y(d.spend * g)}`; sales += `${i ? 'L' : 'M'}${cx(i)},${y(d.revenue)}`; });
  const area = s.map((d, i) => `${i ? 'L' : 'M'}${cx(i)},${y(d.revenue)}`).join('') + s.slice().reverse().map((d, j) => `L${cx(n - 1 - j)},${y(d.spend * g)}`).join('') + 'Z';
  o += `<path d="${area}" style="fill:var(--s-meta);opacity:.12"/><path d="${need}" fill="none" style="stroke:var(--ink)" stroke-width="1" stroke-dasharray="5 3"/><path d="${sales}" fill="none" style="stroke:var(--s-meta)" stroke-width="2"/>`;
  s.forEach((d, i) => { o += `<circle cx="${cx(i)}" cy="${y(d.revenue)}" r="${i === n - 1 ? 4 : 0}" style="fill:var(--s-meta)"/>`; });
  o += `<text class="labk" x="${W - R + 8}" y="${y(s[n - 1].revenue) + 4}">Credited ${money(s[n - 1].revenue)}</text><text class="lab" x="${W - R + 8}" y="${y(s[n - 1].spend * g) + 14}">Needed for 2.20x</text><text class="lab" x="${W - R + 8}" y="${y(s[n - 1].spend) + 4}">Spend ${money(s[n - 1].spend)}</text>`;
  o += `<line class="base-l" x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}"/>`;
  s.forEach((d, i) => { o += `<text class="ax" x="${cx(i)}" y="${T + mainH + 14}" text-anchor="middle">${dayName(d.date)} ${+d.date.slice(8)}</text>`; });
  o += `<text class="axl" x="${L - 6}" y="${laneY + 4}" text-anchor="end">Changes</text><line class="grid-l" x1="${L}" x2="${W - R}" y1="${laneY}" y2="${laneY}"/>`;
  pinList().forEach(pn => { const i = s.findIndex(d => d.date === pn.date); if (i >= 0) o += pinShape(pn.kind, cx(i), laneY, pn.tip); });
  const ry = v => roasY + roasH - ((v - 1.5) / 1.5) * roasH;
  o += `<text class="axl" x="${L - 6}" y="${roasY + 10}" text-anchor="end">ROAS</text><line x1="${L}" x2="${W - R}" y1="${ry(g)}" y2="${ry(g)}" style="stroke:var(--ink)" stroke-dasharray="5 3"/><line x1="${W - R}" x2="${W - R}" y1="${ry(g) - 7}" y2="${ry(g) + 7}" style="stroke:var(--ink)" stroke-width="2"/><text class="lab" x="${W - R + 8}" y="${ry(g) + 4}">Meta ROAS goal ${x2(g)}</text>`;
  s.forEach((d, i) => { o += `<text class="labk" x="${cx(i)}" y="${ry(d.roas) - 4}" text-anchor="middle">${d.roas.toFixed(2)}</text><circle cx="${cx(i)}" cy="${ry(d.roas)}" r="2.5" style="fill:var(--ink)"/>`; });
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Meta spend and credited sales by day against the sales needed for the ROAS goal">${o}</svg>`;
}
function adsHTML() {
  const tab = Q.get('tab') || 'meta';
  const tabs = [['meta', 'Meta', 'meta'], ['google', 'Google', 'google'], ['tiktok', 'TikTok', 'tiktok']];
  const ptabs = `<nav class="ptabs" role="tablist" aria-label="Ad platforms">${tabs.map(([k, l, lg]) => `<a href="?${new URLSearchParams({ ...Object.fromEntries(Q), tab: k }).toString()}" role="tab" aria-selected="${tab === k}" data-ptab="${k}">${logo(lg, 16)}<span class="bold" data-label="${l}">${l}</span>${k === 'tiktok' ? '<span class="nc">Not connected</span>' : ''}</a>`).join('')}</nav>`;
  const head = `<div class="ph show-h1"><h1>Ads</h1>${controlsHTML()}<span class="grow"></span></div>
    ${sourcesLine([['meta', 'Meta', '11:58 AM', 'live'], ['google', 'Google Ads', '11:40 AM', 'live'], ['', 'Triple Whale (sales)', '11:31 AM', 'sync']])}`;
  if (S.range === 'today') return head + ptabs + `<section class="block"><div class="bh"><h2>Today on Meta</h2></div><p class="empty-teach" style="padding:16px">Today's credited sales land after Triple Whale syncs. Spend so far today: ${money(SUGGESTED.metaToday)}${DAG}. Switch to Last 7 days to read the tree.</p></section>`;
  if (tab === 'tiktok') return head + ptabs + `<section class="block"><div class="bh"><h2>${logo('tiktok', 18)} TikTok</h2></div><div style="padding:16px"><p class="empty-teach">TikTok is not connected for Northlake Golf, so store MER counts Meta and Google spend only. Connect it and its campaigns show here in the same tree, with the same goal reads.</p><button class="btn press" type="button" data-soon>Connect TikTok</button></div></section>`;
  if (tab === 'google') {
    const g = D.goog;
    return head + ptabs + `<section class="block"><div class="kpis" style="grid-template-columns:repeat(5,minmax(0,1fr))">
      <div><div class="k">${logo('google', 12)}Spend</div><div class="v num">${money(g.cur.spend)}</div><div class="s">${delta(g.cur.spend, g.prev.spend, '')}</div></div>
      <div><div class="k">Credited sales</div><div class="v num">${money(g.cur.revenue)}</div><div class="s m num">Google says ${money(g.cur.platform_revenue)}</div></div>
      <div><div class="k">ROAS</div><div class="v num">${x2(g.cur.revenue / g.cur.spend)}</div><div class="s m">No Google goal set</div></div>
      <div><div class="k">Cost per sale</div><div class="v num">${money(g.cur.spend / g.cur.purchases)}</div><div class="s">${smallRule(g.cur.spend / g.cur.purchases, g.goals.cpa, 'down', 'money')} goal ${money(g.goals.cpa)}</div></div>
      <div><div class="k">Purchases</div><div class="v num">${int(g.cur.purchases)}</div><div class="s">${delta(g.cur.purchases, g.prev.purchases, '')}</div></div></div></section>
      <section class="block"><div class="tablebox"><table class="t"><thead><tr><th>Campaign</th><th class="r">Budget</th><th class="r">Spend</th><th class="r">Credited sales</th><th class="r">ROAS</th><th class="r">Cost per sale</th><th class="r">Purchases</th></tr></thead><tbody>
      ${g.campaigns.map(c => `<tr><td>${esc(c.name)}<span class="tag"><span class="st live"></span>Live</span></td><td class="r">${money(c.budget)}/day</td><td class="r">${money(c.spend)}</td><td class="r">${money(c.revenue)}</td><td class="r">${x2(c.revenue / c.spend)}</td><td class="r">${money(c.spend / c.purchases)}${smallRule(c.spend / c.purchases, g.goals.cpa, 'down', 'money')}</td><td class="r">${int(c.purchases)}</td></tr>`).join('')}
      <tr class="total"><td>Total</td><td class="r">${money(g.campaigns.reduce((a, c) => a + c.budget, 0))}/day</td><td class="r">${money(g.cur.spend)}</td><td class="r">${money(g.cur.revenue)}</td><td class="r">${x2(g.cur.revenue / g.cur.spend)}</td><td class="r">${money(g.cur.spend / g.cur.purchases)}</td><td class="r">${int(g.cur.purchases)}</td></tr></tbody></table></div></section>`;
  }
  const counts = { live: allRows().filter(r => r.kind === 'ad' && r.status === 'ACTIVE').length, off: 1 };
  const desk = `<section class="block" aria-label="Meta numbers">${kpiHTML()}<button type="button" class="btn quiet phone-only morek" data-morek style="width:100%;justify-content:space-between;border-top:1px solid var(--rule);border-radius:0;height:44px">More numbers (Purchases, New customers, CPM, CTR, Frequency)${ic('chevron-down', 's16')}</button></section>
    <section class="block" aria-labelledby="mdT"><div class="bh"><h2 id="mdT">Spend and credited sales by day</h2><span class="note">The gap above the dashed line is sales ahead of the Meta ROAS goal</span><span class="grow"></span><button class="btn quiet press" type="button" data-soon>${ic('table', 's16')}Table</button></div><div style="padding:10px 16px 6px" id="metaDaily"></div>
      <div class="bfoot">Ahead of the goal every day, by ${money(D.meta.series.reduce((a, d) => a + d.revenue - d.spend * D.goals.metaRoas, 0))} for the week. Spend: Meta. Credited sales: Triple Whale, Last platform click.</div></section>`;
  const treeBlock = `<section class="block" aria-labelledby="trT" style="overflow:visible">
      <div class="toolbar r1" role="tablist" aria-label="Column presets">${Object.entries(PRESETS).map(([k, [l]]) => `<button type="button" role="tab" class="ctab" aria-selected="${preset === k}" data-preset="${k}">${l}</button>`).join('')}<span style="flex:1"></span><button type="button" class="btn quiet press" data-soon>${ic('columns-3', 's16')}Columns</button></div>
      <div class="tdesc" id="trT">${PRESETS[preset][1]}</div>
      <div class="toolbar r2"><div role="group" aria-label="Filter by status" style="display:flex;gap:2px"><button type="button" class="fchip" data-filt="all" aria-pressed="${filt === 'all'}">Live <b class="num">${counts.live}</b></button><button type="button" class="fchip" data-soon>Scheduled <b class="num">0</b></button><button type="button" class="fchip" data-filt="off" aria-pressed="${filt === 'off'}">Off <b class="num">${counts.off}</b></button></div>
        <input class="tsearch" id="treeQ" placeholder="Name or card number" aria-label="Search the tree"><span style="flex:1"></span>
        <span class="muted hide-m" style="font-size:12px">Group: Tree</span><button type="button" class="btn quiet press" id="expandAll">${openSet.size > 2 ? 'Collapse all' : 'Expand all'}</button></div>
      <div class="tablebox" id="treeBox">${treeHTML()}</div>
      <div class="bfoot">Rows plus the remainder add up to the total, and the total equals the numbers above. Arrows move, Right opens, Left closes, Enter opens an ad.</div></section>
    <section class="block" aria-labelledby="mcT"><div class="bh"><h2 id="mcT">Changes on Meta</h2><span class="note">Last 10</span><span class="grow"></span><a href="#" data-soon class="btn quiet press">All changes ${ic('chevron-right', 's16')}</a></div><ul class="list" id="metaChanges">${[...liveActs, ...D.acts].map(changeRow).join('')}</ul></section>`;
  return head + ptabs + desk + `<div class="hide-phone">${treeBlock}</div><div class="phone-only" id="phoneTree"></div>`;
}
let phoneLevel = [];
function phoneTreeHTML() {
  const node = phoneLevel.length ? allRows().find(r => r.id === phoneLevel[phoneLevel.length - 1]) : null;
  const list = node ? node.children : tree.filter(r => r.kind !== 'rem');
  const crumb = `<div class="crumb"><button type="button" data-crumb="-1">Campaigns</button>${phoneLevel.map((id, i) => `${ic('chevron-right', 's12')}<button type="button" data-crumb="${i}">${esc(allRows().find(r => r.id === id).name)}</button>`).join('')}</div>`;
  const total = list.reduce((a, r) => a + r.spend, 0);
  return `<section class="block"><div class="bh"><h2>${node ? esc(node.name) : 'Campaigns'}</h2><span class="grow"></span><span class="muted" style="font-size:12px">Show: ROAS</span></div>${crumb}
    <ul class="mlist">${list.map(r => { const lead = isLead(r); const v = lead ? `${money(r.spend / r.leads)}/lead` : x2(r.revenue / r.spend);
      return `<li><button type="button" ${r.kind === 'ad' ? `data-ad="${r.id}"` : `data-down="${r.id}"`}><span class="n">${esc(r.name)}${statusTag(r)}</span><span class="m num">${v}${lead ? '' : smallRule(r.revenue / r.spend, D.goals.metaRoas)}</span>${ic('chevron-right', 's16')}
        <span class="bar num"><i style="width:${Math.max(4, (r.spend / total) * 120)}px"></i>${money(r.spend)}</span></button></li>`; }).join('')}</ul>
    <div class="bfoot num">Total ${money(total)}${node ? '' : ` · not matched ${money(tree.find(r => r.kind === 'rem').spend)}`}</div></section>
    <section class="block"><div class="bh"><h2>Changes</h2><span class="note">${D.acts.length}</span></div><ul class="list">${[...liveActs, ...D.acts].map(changeRow).join('')}</ul></section>`;
}
function renderAds() {
  buildTree();
  $('#page').innerHTML = adsHTML();
  const md = $('#metaDaily'); if (md) { drawMetaDaily(md); chartRedraws = [() => { const m = $('#metaDaily'); if (m) drawMetaDaily(m); }]; new ResizeObserver(() => drawMetaDaily(md)).observe(md); }
  const pt = $('#phoneTree'); if (pt) pt.innerHTML = phoneTreeHTML();
  wireControls(() => renderAds());
  wireModeSeg('the tree');
  wireTree();
}
function rerenderTree(keepFocus = true) {
  const box = $('#treeBox'); if (!box) return;
  box.innerHTML = treeHTML();
  if (keepFocus) box.querySelector(`tr[data-id="${focusId}"]`)?.focus({ preventScroll: true });
  Q.set('open', [...openSet].join(',')); Q.set('preset', preset); if (preset === 'performance') Q.delete('preset'); writeURL(false);
  const ea = $('#expandAll'); if (ea) ea.textContent = openSet.size > 2 ? 'Collapse all' : 'Expand all';
}
function wireTree() {
  const page = $('#page');
  page.addEventListener('click', e => {
    const t = e.target.closest('[data-tog]');
    if (t) { const id = t.dataset.tog; openSet.has(id) ? openSet.delete(id) : openSet.add(id); focusId = id; rerenderTree(); return; }
    const ad = e.target.closest('[data-ad]');
    if (ad) { openAdSheet(ad.dataset.ad); return; }
    const ch = e.target.closest('[data-change]');
    if (ch) { openChangeSheet(ch.dataset.change); return; }
    const so = e.target.closest('[data-sort]');
    if (so) { const k = so.dataset.sort; if (sortKey === k) sortDir *= -1; else { sortKey = k; sortDir = -1; } rerenderTree(false); return; }
    const pr = e.target.closest('[data-preset]');
    if (pr) { preset = pr.dataset.preset; $$('[data-preset]').forEach(b => b.setAttribute('aria-selected', String(b === pr))); $('#trT').textContent = PRESETS[preset][1]; rerenderTree(false); return; }
    const f = e.target.closest('[data-filt]');
    if (f) { filt = f.dataset.filt; $$('[data-filt]').forEach(b => b.setAttribute('aria-pressed', String(b === f))); rerenderTree(false); if (filt === 'off') toast('Driver drop | Static was turned off on Nov 26; its rows sit in "Ads now off or not matched".', { ms: 4000 }); return; }
    if (e.target.closest('#expandAll')) { if (openSet.size > 2) openSet.clear(); else allRows().forEach(r => r.children?.length && openSet.add(r.id)); rerenderTree(false); return; }
    const mk = e.target.closest('[data-morek]');
    if (mk) { const k = $('.kpis'); k.classList.toggle('more'); mk.setAttribute('aria-expanded', String(k.classList.contains('more'))); return; }
    const dn = e.target.closest('[data-down]');
    if (dn) { const r = allRows().find(x => x.id === dn.dataset.down); if (r.children?.length) { phoneLevel.push(r.id); $('#phoneTree').innerHTML = phoneTreeHTML(); } return; }
    const cr = e.target.closest('[data-crumb]');
    if (cr) { phoneLevel = phoneLevel.slice(0, +cr.dataset.crumb + 1); $('#phoneTree').innerHTML = phoneTreeHTML(); return; }
    const row = e.target.closest('.tree tbody tr');
    if (row) { focusId = row.dataset.id; $$('.tree tr[tabindex="0"]').forEach(r => r.tabIndex = -1); row.tabIndex = 0; }
  });
  $('#treeQ')?.addEventListener('input', () => rerenderTree(false));
  $('#treeBox')?.addEventListener('keydown', e => {
    const row = e.target.closest('tr[data-id]'); if (!row) return;
    const rows = $$('.tree tbody tr'), i = rows.indexOf(row), id = row.dataset.id, r = allRows().find(x => x.id === id);
    const go = j => { const n = rows[clamp(j, 0, rows.length - 1)]; focusId = n.dataset.id; rows.forEach(x => x.tabIndex = -1); n.tabIndex = 0; n.focus(); };
    if (e.key === 'ArrowDown') { go(i + 1); e.preventDefault(); }
    if (e.key === 'ArrowUp') { go(i - 1); e.preventDefault(); }
    if (e.key === 'Home') { go(0); e.preventDefault(); } if (e.key === 'End') { go(rows.length - 1); e.preventDefault(); }
    if (e.key === 'ArrowRight' && r?.children?.length) { if (!openSet.has(id)) { openSet.add(id); focusId = id; rerenderTree(); } else go(i + 1); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { if (r?.children?.length && openSet.has(id)) { openSet.delete(id); focusId = id; rerenderTree(); } else if (r?.parent) { focusId = r.parent.id; rerenderTree(); } e.preventDefault(); }
    if (e.key === 'Enter') { if (r?.kind === 'ad') openAdSheet(id); else if (r?.children?.length) { openSet.has(id) ? openSet.delete(id) : openSet.add(id); rerenderTree(); } e.preventDefault(); }
    if (e.key.toLowerCase() === 'c' && r && ['cmp', 'set', 'ad'].includes(r.kind)) openChangeSheet(id);
  });
}
function adsList() { return allRows().filter(r => r.kind === 'ad'); }
function openAdSheet(id, opts = {}) {
  const a = allRows().find(r => r.id === id); if (!a) return;
  const html = adSheetHTML(a);
  if (stack.length && stack[stack.length - 1].dataset.key === 'ad') { const el = stack[stack.length - 1]; el.querySelector('.adwrap').innerHTML = html; Q.set('sheet', 'ad:' + id); writeURL(false); el._ad = id; wireAdDays(el, a); return; }
  const el = openSheet({ key: 'ad', cls: 'w1120', url: { sheet: 'ad:' + id }, history: opts.history, instant: opts.instant, html: `<div class="adwrap" style="display:contents">${html}</div>`, onOpen: el => {
    el._ad = id;
    el.addEventListener('keydown', e => {
      if (e.target.matches('input, textarea')) return;
      if (e.key === 'j' || e.key === 'k') { const list = adsList(), i = list.findIndex(x => x.id === el._ad); const n = list[(i + (e.key === 'j' ? 1 : list.length - 1)) % list.length]; openAdSheet(n.id); el.querySelector('.xbtn')?.focus(); }
    });
    el.addEventListener('click', e => {
      const sib = e.target.closest('[data-sib]'); if (sib) { openAdSheet(sib.dataset.sib); return; }
      if (e.target.closest('[data-adchange]')) openChangeSheet(el._ad);
      const j = e.target.closest('[data-jump]'); if (j) { el.querySelector('#' + j.dataset.jump)?.scrollIntoView({ block: 'start', behavior: RM.matches || byKey() ? 'auto' : 'smooth' }); }
    });
  } });
  wireAdDays(el, a);
}
function adSheetHTML(a) {
  const set = a.parent, cmp = set.parent, g = D.goals;
  const roas = a.revenue / a.spend, cpa = a.spend / a.purchases;
  const rg = goalGap(roas, g.metaRoas), cg = goalGap(cpa, g.cpa, 'down', 'money');
  const days = a.id === 'ad_nl_101' ? F['ad-days'].days : null;
  const d3 = days ? days.slice(-3) : null;
  const sum = (arr, k) => arr.reduce((x, d) => x + d[k], 0);
  const sibs = set.children;
  const share = a.spend / set.spend;
  const list = adsList(), idx = list.findIndex(x => x.id === a.id);
  const funnel = [['Impressions', a.impressions, null, ''], ['Link clicks', a.clicks, a.clicks / a.impressions, 'of impressions'], ['Add to carts', a.atc, a.atc / a.clicks, 'of clicks'], ['Checkouts', a.checkouts, a.checkouts / a.atc, 'of carts'], ['Purchases', a.purchases, a.purchases / a.checkouts, 'of checkouts']];
  const setRate = [null, set.clicks / set.impressions, set.atc / set.clicks, set.checkouts / set.atc, set.purchases / set.checkouts];
  return `<div class="sh-h"><div class="sh-top"><button class="xbtn" type="button" aria-label="Close">${ic('x')}</button><h2>${esc(a.name)}</h2><span class="f num">${idx + 1} of ${list.length} · j / k</span><span class="grow"></span>
      <span class="ctl hide-m">${ic('calendar-event', 's16')}Last 7 days: Nov 21 to 27</span><span class="ctl hide-m">vs Nov 14 to 20</span><span class="ctl hide-m">Triple Whale, Last platform click</span></div>
    <div class="readline" style="margin-top:6px">Nov 21 to 27, vs prior 7 days, Triple Whale Last platform click</div>
    <div style="display:flex;gap:4px;margin-top:8px;flex-wrap:wrap" class="hide-phone">${['Numbers', 'Funnel', 'Days', 'Set', 'Changes'].map(j => `<button type="button" class="fchip" data-jump="ad-${j.toLowerCase()}">${j}</button>`).join('')}</div></div>
  <div class="adsheet">
    <div class="adrail"><div class="media">${creativeSVG(a.id)}<span class="lbl">Sample creative</span>${a.media_type === 'video' ? `<span class="play">${ic('player-play', 's14')}0:00 / 0:21</span>` : ''}</div>
      <dl class="facts"><dt>Status</dt><dd><span class="st live" aria-hidden="true"></span> Live, ${a.id === 'ad_nl_112' ? 'day 4' : 'day 12'}</dd><dt>Format</dt><dd>${{ video: 'Video', image: 'Image', carousel: 'Carousel' }[a.media_type]}</dd>
        <dt>Where</dt><dd>${logo('meta', 12)} ${esc(cmp.name)} > ${esc(set.name)}</dd><dt>Enough data</dt><dd>${enoughCell(a)}</dd></dl>
      <div class="copyrun"><b>Copy as run</b> <span class="muted">(sample)</span><br><b>Headline:</b> Black Friday: the bundle, 30% off<br><b>Text:</b> The wedge set and the putter, one price, through Mon Nov 30.<br><b>Button:</b> Shop now · /pages/black-friday</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn press" type="button" data-soon>${ic('external-link', 's16')}Ads Manager</button><button class="btn quiet press" type="button" data-soon>${ic('download', 's16')}Download</button></div></div>
    <div class="admain">
      <div class="setstrip" id="ad-set"><div class="top"><b>Ad set first</b><span>${esc(cmp.name)} > ${esc(set.name)}</span><span class="num">${money(set.spend)}</span><span class="num">${x2(set.revenue / set.spend)} (goal ${x2(g.metaRoas)})</span><span class="num">${money(set.spend / set.purchases)}/sale</span><span class="num">${plural(sibs.length, 'ad', 'ads')} live</span></div>
        <div class="setbar" role="img" aria-label="This ad is ${pctU(share)} of the ad set's spend">${sibs.map(s => `<span class="${s.id === a.id ? 'me' : ''}" style="flex:${s.spend}" data-tip="${esc(s.name)} ${money(s.spend)}"></span>`).join('')}<span class="anchor" style="left:70%" data-tip="Anchor line, 70% of spend"></span></div>
        <div class="readline num">This ad ${pctU(share)} of the set, rank ${[...sibs].sort((x, y) => y.spend - x.spend).findIndex(s => s.id === a.id) + 1} of ${sibs.length}. The anchor line is 70%.</div></div>
      <div class="kp6" id="ad-numbers">
        <div><div class="k">${logo('meta', 12)}Spend</div><div class="v num">${money(a.spend)}</div><div class="s">Set ${money(set.spend)}</div></div>
        <div><div class="k">Credited sales</div><div class="v num">${money(a.revenue)}</div><div class="s num">Meta says ${money(a.platform_revenue)}</div></div>
        <div><div class="k">ROAS</div><div class="v num">${x2(roas)}</div><div class="s">${smallRule(roas, g.metaRoas)} <span class="num">${rg.amt} ${rg.word}</span></div><div class="s">Set ${x2(set.revenue / set.spend)}</div></div>
        <div><div class="k">Cost per sale</div><div class="v num">${money(cpa)}</div><div class="s">${smallRule(cpa, g.cpa, 'down', 'money')} ${status(cg.better, 'down')}</div><div class="s num">Set ${money(set.spend / set.purchases)}</div></div>
        <div><div class="k">Purchases</div><div class="v num">${int(a.purchases)}</div><div class="s num">Meta ${int(a.platform_purchases)}</div></div>
        <div><div class="k">CTR</div><div class="v num">${pctU(a.ctr)}</div><div class="s num">CPM ${money(a.cpm)} · Freq ${a.frequency}</div></div></div>
      <div class="tablebox ladder"><table class="t"><thead><tr><th>Goal measures</th><th class="r">3 days</th><th class="r">7 days</th><th class="r">14 days</th><th class="r">30 days</th><th class="r">Goal</th></tr></thead><tbody>
        <tr><td>ROAS</td><td class="r">${d3 ? x2(sum(d3, 'revenue') / sum(d3, 'spend')) : '<span class="muted">Not read</span>'}</td><td class="r">${x2(roas)}</td><td class="r muted">Not read</td><td class="r muted">Not read</td><td class="r">${x2(g.metaRoas)}</td></tr>
        <tr><td>Cost per sale</td><td class="r">${d3 ? money(sum(d3, 'spend') / sum(d3, 'purchases')) : '<span class="muted">Not read</span>'}</td><td class="r">${money(cpa)}</td><td class="r muted">Not read</td><td class="r muted">Not read</td><td class="r">${money(g.cpa)}</td></tr></tbody></table></div>
      <div class="subh" id="ad-funnel" style="margin-top:18px">Funnel <span class="note">rates on one 0 to 100% track; the set's rate under each</span></div>
      <div class="funnel">${funnel.map(([k, v, r], i) => `<div><div class="k">${k}</div><div class="v num">${int(v)}</div>${r != null ? `<div class="rt"><i style="width:${Math.min(100, r * 100)}%"></i></div><div class="s num">${pctU(r)} ${funnel[i][3]}<br>Set ${pctU(setRate[i])}</div>` : `<div class="s">Base</div>`}</div>`).join('')}</div>
      <div class="subh" id="ad-days" style="margin-top:18px">Day by day <span class="note">${days ? 'ROAS every day against the goal line' : 'Daily rows for this ad are not in the sample'}</span></div>
      <div class="mchart" data-addays>${days ? '' : '<p class="empty-teach">The sample world stores daily rows for BF Bundle | Video A only. Press j to step to it.</p>'}</div>
      ${days ? `<p class="notice">Daily ROAS sat at ${x2(days[0].revenue / days[0].spend)} each day against ${x2(g.metaRoas)}: it has never worked at goal, rather than just breaking.</p>` : ''}
      <div class="subh" style="margin-top:18px">Ads in this ad set</div>
      <div class="tablebox"><table class="t"><thead><tr><th>Ad</th><th class="r">Share</th><th class="r">Spend</th><th class="r">ROAS</th><th class="r">Cost per sale</th><th class="r">CTR</th></tr></thead><tbody>
        ${[a, ...sibs.filter(s => s.id !== a.id)].map(s => `<tr ${s.id === a.id ? 'aria-selected="true" style="background:var(--sunk)"' : ''}><td><button type="button" class="nm" data-sib="${s.id}" style="text-align:left"><span class="thumb">${creativeSVG(s.id)}</span>${esc(s.name)}${s.id === a.id ? ' <span class="muted">(this ad)</span>' : ''}</button></td><td class="r">${pctU(s.spend / set.spend)}</td><td class="r">${money(s.spend)}</td><td class="r">${x2(s.revenue / s.spend)}</td><td class="r">${money(s.spend / s.purchases)}</td><td class="r">${pctU(s.ctr)}</td></tr>`).join('')}</tbody></table></div>
      <div class="subh" id="ad-changes" style="margin-top:18px">Changes on this ad</div>
      ${D.acts.filter(x => x.object_id === a.id).length ? `<ul class="list">${D.acts.filter(x => x.object_id === a.id).map(changeRow).join('')}</ul>` : `<p class="empty-teach">No changes on this ad in this window. Changes made in the app or in Meta show here with Undo for 24 hours.</p>`}
    </div></div>
  <div class="sh-foot"><span class="src">${logo('meta')} Spend and delivery: Meta, 11:58 AM · Sales: Triple Whale, 11:31 AM</span><span class="grow"></span><button class="btn quiet press" type="button" data-soon>${ic('link', 's16')}<span class="long">Copy link</span></button><button class="btn primary press" type="button" data-adchange>${ic('adjustments-horizontal', 's16')}Change</button></div>`;
}
function wireAdDays(el, a) {
  const box = el.querySelector('[data-addays]'); if (!box || a.id !== 'ad_nl_101') return;
  const days = F['ad-days'].days, g = D.goals.metaRoas;
  requestAnimationFrame(() => {
    const W = Math.max(300, box.clientWidth), H = 176, L = 44, R = 132, T = 8, n = days.length, cw = (W - L - R) / n;
    /* ROAS panel on top (0 to 3x, goal line), spend bars under it on the same day axis */
    const rTop = T + 6, rH = 64, ry = v => rTop + rH - (v / 3) * rH;
    const sTop = rTop + rH + 22, sH = 48;
    const mx = niceMax(Math.max(...days.map(d => d.spend)) * 1.1), y = v => sTop + sH - (v / mx) * sH;
    let s = `<text class="axl" x="${L - 6}" y="${rTop + 10}" text-anchor="end">ROAS</text><text class="ax" x="${L - 6}" y="${ry(0) + 4}" text-anchor="end">0x</text>`;
    s += `<line class="base-l" x1="${L}" x2="${W - R}" y1="${ry(0)}" y2="${ry(0)}"/>`;
    s += `<line x1="${L}" x2="${W - R}" y1="${ry(g)}" y2="${ry(g)}" style="stroke:var(--ink)" stroke-dasharray="5 3"/><line x1="${W - R}" x2="${W - R}" y1="${ry(g) - 7}" y2="${ry(g) + 7}" style="stroke:var(--ink)" stroke-width="2"/><text class="lab" x="${W - R + 8}" y="${ry(g) + 4}">Meta ROAS goal ${x2(g)}</text>`;
    s += `<path d="${days.map((d, i) => `${i ? 'L' : 'M'}${L + cw * (i + 0.5)},${ry(d.revenue / d.spend)}`).join('')}" fill="none" style="stroke:var(--s-meta)" stroke-width="2"/>`;
    days.forEach((d, i) => { const r = d.revenue / d.spend; s += `<circle cx="${L + cw * (i + 0.5)}" cy="${ry(r)}" r="3" style="fill:var(--s-meta)"><title>${dayLong(d.date)} ROAS ${x2(r)}</title></circle><text class="ax" x="${L + cw * (i + 0.5)}" y="${ry(r) + 16}" text-anchor="middle">${r.toFixed(2)}</text>`; });
    const lastR = days[n - 1].revenue / days[n - 1].spend;
    s += `<text class="labk" x="${W - R + 8}" y="${ry(lastR) + 18}">${x2(lastR)} on ${dayName(days[n - 1].date)}</text>`;
    s += `<text class="axl" x="${L - 6}" y="${sTop + 10}" text-anchor="end">Spend</text>`;
    days.forEach((d, i) => { const x = L + cw * (i + 0.5) - cw * 0.25; s += `<path d="${barPath(x, y(d.spend), cw * 0.5, (d.spend / mx) * sH)}" style="fill:var(--s-meta);opacity:.55"><title>${dayLong(d.date)} ${money(d.spend)}</title></path><text class="ax" x="${x + cw * 0.25}" y="${sTop + sH + 14}" text-anchor="middle">${dayName(d.date)}</text>`; });
    s += `<line class="base-l" x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}"/><text class="lab" x="${W - R + 8}" y="${y(days[n - 1].spend) + 4}">Spend ${money(days[n - 1].spend)} ${dayName(days[n - 1].date)}</text>`;
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Spend and ROAS by day for this ad">${s}</svg>`;
  });
}
function openChangeSheet(id) {
  const r = allRows().find(x => x.id === id); if (!r) return;
  const hasBudget = r.kind === 'cmp';
  const html = `<div class="sh-h"><div class="sh-top"><div><h2>Change</h2><div class="f">${esc(r.name)} · ${{ cmp: 'Campaign', set: 'Ad set', ad: 'Ad' }[r.kind]}</div></div><span class="grow"></span><button class="xbtn" type="button" aria-label="Close">${ic('x')}</button></div>
    <div class="readline" style="margin-top:8px">${ic('refresh', 's14')}Read from Meta 12:02 PM</div></div>
    <form class="form" id="chForm" novalidate>
      <div><div style="font-size:12px;font-weight:500;color:var(--ink-2);margin-bottom:6px">Delivery</div><div class="seg" role="group" aria-label="On or off"><button type="button" data-on="1" aria-pressed="true">On</button><button type="button" data-on="0" aria-pressed="false">Off</button></div></div>
      ${hasBudget ? `<label>Daily budget<input id="chBudget" inputmode="decimal" value="${r.budget}" data-autofocus aria-describedby="chPrev"></label><label>Spend cap <span class="muted" style="font-weight:400">optional</span><input inputmode="decimal" placeholder="No cap"></label>` : `<p class="notice">${r.kind === 'set' ? 'This ad set has no budget of its own: the budget is set on its campaign.' : 'Ads have no budget; their ad set or campaign holds it.'}</p>`}
      <div class="preview num" id="chPrev" aria-live="polite">${hasBudget ? `Budget ${money(r.budget)}/day, no change yet` : 'On, no change yet'}</div>
      <div id="chWarn"></div>
      <label>Why (the client sees this)<textarea id="chWhy" placeholder="Black Friday is running ahead of goal, so we gave it more budget."></textarea></label>
    </form>
    <div class="sh-foot"><span class="grow"></span><button class="btn quiet press" type="button" id="chCancel">Cancel</button><button class="btn primary press" type="button" id="chSave">Save change</button></div>`;
  openSheet({ key: 'change', cls: 'w420 fit', url: { sheet: 'change:' + id }, html, onOpen: el => {
    let on = true;
    const prevLine = () => {
      const b = el.querySelector('#chBudget'), nb = b ? parseFloat(b.value.replace(/[^0-9.]/g, '')) : r.budget;
      const parts = [];
      if (!on) parts.push('Turn off');
      if (b && nb && nb !== r.budget) parts.push(`Budget ${money(r.budget)}/day to ${money(nb)}/day (${sgnPct((nb - r.budget) / r.budget)})`);
      el.querySelector('#chPrev').textContent = parts.length ? parts.join('. ') : hasBudget ? `Budget ${money(r.budget)}/day, no change yet` : 'On, no change yet';
      el.querySelector('#chWarn').innerHTML = b && nb > r.budget * 1.5 ? `<div class="warnline">${ic('alert-triangle', 's16')}<span>This is ${sgnPct((nb - r.budget) / r.budget)}. Meta may reset learning.</span></div>` : '';
      return { nb, changed: parts.length > 0 };
    };
    el.addEventListener('click', e => { const s = e.target.closest('[data-on]'); if (s) { on = s.dataset.on === '1'; $$('[data-on]', el).forEach(b => b.setAttribute('aria-pressed', String(b === s))); prevLine(); } });
    el.querySelector('#chBudget')?.addEventListener('input', prevLine);
    el.querySelector('#chCancel').addEventListener('click', () => closeTop());
    el.querySelector('#chSave').addEventListener('click', () => {
      const { nb, changed } = prevLine();
      if (!changed) { el.querySelector('#chWarn').innerHTML = `<div class="warnline">${ic('info-circle', 's16')}<span>Nothing changed yet. Set a new budget or switch it off.</span></div>`; return; }
      const lines = el.querySelector('#chBudget') && nb !== r.budget ? `${money(r.budget)}/day to ${money(nb)}/day` : '';
      const old = r.budget;
      const act = { id: 'live_' + Date.now(), act_id: D.sw.act_id, event_time: '2026-11-28T18:02:00Z', actor: 'Sam Rivera', object_id: r.id, object_name: r.name, category: lines ? 'budget' : 'campaign_paused', summary: lines || 'Turned off', reason: el.querySelector('#chWhy').value.trim() || null, live: true };
      if (lines) r.budget = nb; if (!on) r.status = 'PAUSED';
      liveActs.unshift(act);
      closeTop();
      const msg = lines ? `${r.name} budget set to ${money(nb)}/day.` : `${r.name} turned off.`;
      setTimeout(() => {
        refreshAdsAfterChange();
        toast(msg, { undo: () => { r.budget = old; r.status = 'ACTIVE'; liveActs = liveActs.filter(x => x !== act); refreshAdsAfterChange(); toast('Change undone.', { ms: 3000 }); } });
      }, 60);
    });
  } });
}
function refreshAdsAfterChange() {
  rerenderTree(false);
  const mc = $('#metaChanges'); if (mc) mc.innerHTML = [...liveActs, ...D.acts].map(changeRow).join('');
  const pt = $('#phoneTree'); if (pt) pt.innerHTML = phoneTreeHTML();
  $('.health') && ($('.health').outerHTML = kpiHTML().split('<div class="health">')[1] ? '<div class="health">' + kpiHTML().split('<div class="health">')[1] : '');
}
document.addEventListener('click', e => {
  const u = e.target.closest('[data-undo]'); if (!u) return;
  const a = liveActs.find(x => x.id === u.dataset.undo); if (!a) return;
  const r = allRows().find(x => x.id === a.object_id); if (r) { if (a.category === 'budget') { const m = a.summary.match(/\$([\d,]+)\/day to/); if (m) r.budget = +m[1].replace(/,/g, ''); } r.status = 'ACTIVE'; }
  liveActs = liveActs.filter(x => x !== a); refreshAdsAfterChange(); toast('Change undone.', { ms: 3000 });
});

/* Schibsted's tnum also makes "," "." ":" a full figure wide (25px vs 11px at 40px). Digits stay tabular; the
   separators between digits get their proportional width back, so $19,800 never reads as "$19 , 800". */
const PUNCT = /[,.:]/;
function fixPunct(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => (PUNCT.test(n.nodeValue) && n.parentNode && !n.parentNode.closest?.('script, style, textarea, input, title, .pp, .ppw') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) });
  const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
  nodes.forEach(n => {
    const par = n.parentNode;
    if (!/tabular/.test(getComputedStyle(par).fontVariantNumeric)) return;
    const svg = par instanceof SVGElement;
    const parts = n.nodeValue.split(/([,.:])/);
    const host = svg ? document.createDocumentFragment() : Object.assign(document.createElement('span'), { className: 'ppw' });
    parts.forEach((t, i) => {
      if (i % 2) { const e = svg ? document.createElementNS('http://www.w3.org/2000/svg', 'tspan') : document.createElement('span'); e.setAttribute('class', 'pp'); e.textContent = t; host.appendChild(e); }
      else if (t) host.appendChild(document.createTextNode(t));
    });
    n.replaceWith(host);
  });
}
new MutationObserver(ms => { for (const m of ms) m.addedNodes.forEach(n => { if (n.nodeType === 1) fixPunct(n); else if (n.nodeType === 3 && n.parentNode) fixPunct(n.parentNode); }); }).observe(document.documentElement, { childList: true, subtree: true });

/* ------------------------------------------------------------------ boot */
async function boot() {
  document.body.insertAdjacentHTML('afterbegin', shellHTML());
  const iconsP = loadIcons();
  /* first paint: the final shape with real labels, gray value bars, no spinner */
  $('#page').innerHTML = `<div class="ph"><h1>${PAGE === 'ads' ? 'Ads' : 'Home'}</h1></div><div class="sheetwrap"><div class="tiles">${DEFAULT_LAYOUT.map(t => `<div class="tile skel-tile" data-size="${t.size}"><div class="tl">${esc(CAT[t.id].label)}</div><div class="skel v"></div><div class="skel" style="width:80%"></div></div>`).join('')}</div></div>`;
  try {
    await Promise.all(FILES.map(async n => { const r = await fetch('../../pages/_sample/' + n + '.json'); if (!r.ok) throw new Error(n); F[n] = await r.json(); }));
  } catch (err) {
    $('#page').innerHTML = `<section class="block" style="margin-top:24px"><div class="bh"><h2>Could not load the sample world</h2></div><p class="empty-teach" style="padding:16px">The page reads its numbers from pages/_sample. Serve the profit folder and open this page again. Try again.</p></section>`;
    return;
  }
  D = buildModel();
  wireShell();
  document.title = (PAGE === 'ads' ? 'Ads' : 'Home') + ' · ' + APP_NAME;
  if (PAGE === 'ads') {
    renderAds();
    const sh = Q.get('sheet');
    if (sh?.startsWith('ad:')) openAdSheet(sh.slice(3), { history: 'initial', instant: true });
  } else {
    layout = loadLayout(); savedLayout = structuredClone(layout);
    renderHome();
    const sh = Q.get('sheet');
    if (sh?.startsWith('metric:')) { const id = sh.slice(7) === 'store_mer' ? 'mer' : sh.slice(7); openMetricSheet(id, { history: 'initial', instant: true, view: Q.get('sview') || 'bars' }); }
  }
  writeURL(false);
  await iconsP;
  document.documentElement.classList.add('ready');
}
boot();
