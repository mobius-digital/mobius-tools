/* Canvas core: sample data, formatting, logos, URL state, popovers, toasts, the sheet frame and the figure travel.
   Reads only the sample fixtures in profit/v6/pages/_sample. Never calls a live route. */
import { ic } from './icons.js';
import { BRAND_MARKS } from '../../icons.js';

export { ic };
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isPhone = () => matchMedia('(max-width: 767px)').matches;
export const fine = () => matchMedia('(hover: hover) and (pointer: fine)').matches;

/* ---- the motion gate: anything started from a key is instant ---- */
export let lastInput = 'pointer';
addEventListener('keydown', e => { if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) lastInput = 'key'; }, true);
addEventListener('pointerdown', () => { lastInput = 'pointer'; }, true);

/* ---- logos (Simple Icons CC0 from profit/v6/icons.js). Triple Whale and Klaviyo have no file yet: text only. ---- */
const SLUG = { shopify: 'shopify', meta: 'meta', google: 'googleads', tiktok: 'tiktok', amazon: 'amazon' };
export function logo(id, s = 14) {
  const slug = SLUG[id]; if (!slug) return '';
  const m = BRAND_MARKS[slug];
  const fill = slug === 'tiktok' ? 'var(--ink)' : m.hex;
  return `<svg class="logo" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="${fill}" d="${m.d}"/></svg>`;
}
export const logos = (ids, s = 14) => `<span style="display:inline-flex;gap:3px;align-items:center">${ids.map(i => logo(i, s)).join('')}</span>`;
export const LOCUS_MARK = `<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.8 4.6v8.6a4.4 4.4 0 0 0 4.4 4.4h5.6" fill="none" stroke="#FF7A1A" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/* ---- formatting ---- */
const nf0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
export const int = v => nf0.format(Math.round(v));
const plural = new Intl.PluralRules('en-US');
export const count = (n, one, many) => `${int(n)} ${plural.select(n) === 'one' ? one : many}`;
/** figure money: whole dollars from $1,000, real cents with a real decimal point under it ($36.33, never a raised 33) */
export function figMoney(v, { compact = false } = {}) {
  if (v == null) return '<span class="muted">n/a</span>';
  const neg = v < 0, a = Math.abs(v);
  let b;
  if (compact && a >= 10000) b = `<span class="cur">$</span>${(a / 1000).toFixed(a >= 100000 ? 0 : 1)}<span class="u">K</span>`;
  else if (a >= 1000) b = `<span class="cur">$</span>${int(a)}`;
  else b = `<span class="cur">$</span>${a.toFixed(2)}`;
  return `<span class="m">${neg ? '-' : ''}${b}</span>`;
}
export const figRatio = v => v == null ? '<span class="muted">n/a</span>' : `${v.toFixed(2)}<span class="u">x</span>`;
export const figPct = v => `${(v * 100).toFixed(2)}<span class="pct">%</span>`;
export const figCount = v => int(v);
/** plain text money for cells and sentences */
export function money(v, { sign = false, cents = null } = {}) {
  if (v == null) return 'n/a';
  const a = Math.abs(v);
  const showCents = cents ?? (a < 1000 && Math.abs(a - Math.round(a)) > 0.004);
  const s = showCents ? a.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : int(a);
  return `<span class="m">${v < 0 ? '-' : sign ? '+' : ''}$${s}</span>`;
}
export const moneyT = (v, o) => money(v, o).replace(/<[^>]+>/g, '');
export const ratio = v => v == null ? 'n/a' : `${v.toFixed(2)}x`;
export const pct1 = v => `${(v * 100).toFixed(1)}%`;
export const compactMoney = v => Math.abs(v) >= 1000 ? `$${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}K` : `$${Math.round(v)}`;

/** delta line: kind pct | pts | abs | ratio. cost flips good and bad and adds a word. */
export function delta(cur, prev, { kind = 'pct', cost = false, basis = '', unit = '' } = {}) {
  if (prev == null || cur == null) return '';
  let d, txt;
  if (kind === 'pct') { d = (cur - prev) / prev; txt = `${d >= 0 ? '+' : '-'}${Math.abs(d * 100).toFixed(1)}%`; }
  else if (kind === 'pts') { d = (cur - prev) * 100; txt = `${d >= 0 ? '+' : '-'}${Math.abs(d).toFixed(2)} pts`; d = d / 100; }
  else if (kind === 'ratio') { d = cur - prev; txt = `${d >= 0 ? '+' : '-'}${Math.abs(d).toFixed(2)}`; }
  else { d = cur - prev; txt = (d >= 0 ? '+' : '-') + unit + int(Math.abs(d)); }
  const rel = kind === 'pct' ? Math.abs(d) : Math.abs((cur - prev) / (prev || 1));
  if (rel < 0.01 && kind !== 'ratio') return `<span class="delta">${ic('minus', 14)}<span class="dv">${txt}</span> ${basis}</span>`;
  const up = cur > prev, good = cost ? !up : up;
  const word = cost ? (good ? ', better' : ', worse') : '';
  if (kind === 'ratio' && Math.abs(cur - prev) < 0.005) return `<span class="delta">${ic('minus', 14)}<span class="dv">flat</span> ${basis}</span>`;
  return `<span class="delta ${good ? 'up' : 'dn'}">${ic(up ? 'arrow-up-right' : 'arrow-down-right', 14)}<span class="dv">${txt}${word}</span> ${basis}</span>`;
}

/* ---- sample data ---- */
const SAMPLE = '../../pages/_sample/';
const files = ['client', 'hub-store', 'hub-paid-meta', 'hub-paid-google', 'season-war', 'activities', 'ad-days', 'hub-creative', 'brand-rules', 'definitions', 'hub-orders', 'buyer-list', 'brands', 'hub-live'];
export const D = {};
const short = iso => { const d = new Date(iso + 'T12:00:00'); return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
const wd = iso => new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' });
export { short, wd };
export async function loadData() {
  const got = await Promise.all(files.map(f => fetch(SAMPLE + f + '.json').then(r => { if (!r.ok) throw new Error(f); return r.json(); })));
  const F = Object.fromEntries(files.map((f, i) => [f, got[i]]));
  const c = F.client, pw = c._windows['2026-11-14..2026-11-20'];
  const store = F['hub-store'].brands[0], meta = F['hub-paid-meta'].brands[0], google = F['hub-paid-google'].brands[0];
  const war = F['season-war'];
  Object.assign(D, {
    F, brand: F.brands.brands[0], brands: F.brands.brands,
    rows: c.rows, prevRows: pw.rows, t: c.totals, p: pw.totals, mtd: c.mtd, plan: c.plan, goals: c.goals,
    store, meta, google, war, live: war.live, rules: F['brand-rules'].rules,
    creative: F['hub-creative'].ads, orders: F['hub-orders'].orders, adDays: F['ad-days'],
    defs: Object.fromEntries(F.definitions.metrics.map(m => [m.id, m])), buyer: F['buyer-list'].rows.filter(r => r.act_id === 'brand_northlake_golf'),
  });
  /* the Change Log: the Locus write and Meta's echo of it fold into one row */
  const acts = F.activities.rows.filter(a => a.act_id === 'brand_northlake_golf');
  D.changes = acts.filter(a => !(a.manual === 0 && acts.some(b => b !== a && b.manual === 1 && b.object_id === a.object_id && b.summary === a.summary)))
    .map(a => ({ ...a, date: a.event_time.slice(0, 10) }));
  D.cum = []; let s = 0, sp = 0;
  for (const h of D.live.hours) { s += h.sales; sp += h.spend; D.cum.push({ hour: h.hour, sales: s, spend: sp, mer: s / sp }); }
  return D;
}

/* ---- URL state (range, cmp, model, sheet grammar) ---- */
export function getQ() { return Object.fromEntries(new URLSearchParams(location.search)); }
export function setQ(patch, push = false) {
  const q = new URLSearchParams(location.search);
  for (const [k, v] of Object.entries(patch)) { if (v == null || v === '') q.delete(k); else q.set(k, v); }
  const url = location.pathname + (q.toString() ? '?' + q : '');
  history[push ? 'pushState' : 'replaceState']({ q: q.toString() }, '', url);
}
export const state = { range: '7d', cmp: 'prev', model: 'lpc', mode: 'data' };
/** Home opens on Today so far (the hourly read, Cole rule 10); Ads opens on Last 7 days (the Meta sample covers 7 days). */
const defaultRange = () => document.body.dataset.range || (document.body.dataset.page === 'home' ? 'today' : '7d');
export function readState() {
  const q = getQ();
  state.range = ['7d', 'today', 'yday'].includes(q.range) ? q.range : defaultRange();
  state.cmp = ['prev', 'none', 'year'].includes(q.cmp) ? q.cmp : 'prev';
  state.model = ['lpc', 'meta'].includes(q.model) ? q.model : 'lpc';
  try { state.mode = localStorage.getItem('cv-mode') === 'sug' ? 'sug' : 'data'; } catch { state.mode = 'data'; }
}
/** the window, compare and attribution are always in the address, so a shared link lands on the same read */
export function writeScope() { setQ({ range: state.range, cmp: state.cmp, model: state.model }); }

/* ---- live region ---- */
export function say(msg) { const r = $('#live'); if (!r) return; r.textContent = ''; requestAnimationFrame(() => { r.textContent = msg; }); }

/* ---- toasts (Undo, 8s, pause on hover) ---- */
export function toast(msg, undo) {
  const host = $('#toasts');
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status');
  t.innerHTML = `<span>${msg}</span>${undo ? `<button type="button">${ic('arrow-back-up', 14)}Undo</button>` : ''}`;
  host.append(t);
  let left = 8000, start = Date.now(), timer;
  const kill = () => { t.classList.add('out'); setTimeout(() => t.remove(), 400); };
  const run = () => { start = Date.now(); timer = setTimeout(kill, left); };
  t.addEventListener('pointerenter', () => { clearTimeout(timer); left -= Date.now() - start; });
  t.addEventListener('pointerleave', run);
  if (undo) t.querySelector('button').onclick = () => { clearTimeout(timer); undo(); kill(); };
  run();
}

/* ---- popovers ---- */
let openPop = null;
export function closePop(restore = true) {
  if (!openPop) return;
  const { el, anchor, onClose } = openPop;
  openPop = null;
  el.classList.remove('open');
  anchor?.setAttribute('aria-expanded', 'false');
  setTimeout(() => { if (!el.classList.contains('open')) el.remove(); }, 160);
  onClose?.();
  if (restore && anchor && document.contains(anchor)) anchor.focus({ preventScroll: true });
}
export function pop(anchor, html, { cls = '', align = 'left', label = 'Menu', onOpen, onClose, width } = {}) {
  if (openPop && openPop.anchor === anchor) { closePop(); return null; }
  closePop(false);
  const el = document.createElement('div');
  el.className = 'pop ' + cls; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', label);
  el.innerHTML = html;
  document.body.append(el);
  const r = anchor.getBoundingClientRect();
  const w = width || el.offsetWidth;
  let left = align === 'right' ? r.right - w : r.left;
  left = Math.max(8, Math.min(left, innerWidth - w - 8));
  let top = r.bottom + 6;
  if (top + el.offsetHeight > innerHeight - 8 && r.top - el.offsetHeight - 6 > 8) top = r.top - el.offsetHeight - 6;
  Object.assign(el.style, { left: left + 'px', top: top + 'px' });
  el.style.transformOrigin = `${(r.left + r.width / 2) - left}px ${top > r.top ? 0 : el.offsetHeight}px`;
  anchor.setAttribute('aria-expanded', 'true');
  openPop = { el, anchor, onClose };
  if (lastInput === 'key' || reduced()) el.style.transition = 'none';
  requestAnimationFrame(() => {
    el.classList.add('open');
    const f = el.querySelector('input:not([type=hidden]), [aria-checked="true"], button:not([disabled]), a');
    if (f && (lastInput === 'key' || (f.tagName === 'INPUT' && fine()))) f.focus({ preventScroll: true });
  });
  onOpen?.(el);
  return el;
}
document.addEventListener('pointerdown', e => {
  if (openPop && !openPop.el.contains(e.target) && !openPop.anchor.contains(e.target)) closePop(false);
}, true);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && openPop) { e.stopPropagation(); closePop(); }
  if (openPop && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    const items = $$('.menu-item:not([disabled]), .brow, .sr-item, .cat-item', openPop.el);
    if (!items.length || document.activeElement?.tagName === 'INPUT' && !items.includes(document.activeElement) && e.key === 'ArrowUp') return;
    e.preventDefault();
    const i = items.indexOf(document.activeElement);
    const n = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
    items[n].focus();
  }
}, true);

/* ---- definition cards: 350ms first, instant while warm ---- */
let warmUntil = 0, defTimer;
export function wireDefs(root = document) {
  root.addEventListener('pointerover', e => {
    const t = e.target.closest('[data-def]'); if (!t || !fine()) return;
    clearTimeout(defTimer);
    const show = () => showTip(t, `<div class="tt">${esc(t.dataset.defName || t.textContent)}</div><div>${esc(t.dataset.def)}</div>${t.dataset.formula ? `<hr><div class="r"><span>Formula</span>${esc(t.dataset.formula)}</div>` : ''}`);
    Date.now() < warmUntil ? show() : (defTimer = setTimeout(show, 350));
  });
  root.addEventListener('pointerout', e => {
    const t = e.target.closest('[data-def]'); if (!t) return;
    clearTimeout(defTimer); hideTip(); warmUntil = Date.now() + 600;
  });
}
export function showTip(anchorOrXY, html) {
  const tip = $('#tip'); tip.innerHTML = html; tip.style.display = 'block';
  let x, y;
  if (anchorOrXY instanceof Element) { const r = anchorOrXY.getBoundingClientRect(); x = r.left; y = r.bottom + 8; }
  else ({ x, y } = anchorOrXY);
  const w = tip.offsetWidth, h = tip.offsetHeight;
  if (x + w > innerWidth - 8) x = innerWidth - w - 8;
  if (y + h > innerHeight - 8) y = y - h - 24;
  tip.style.left = Math.max(8, x) + 'px'; tip.style.top = Math.max(8, y) + 'px';
}
export const hideTip = () => { const t = $('#tip'); if (t) t.style.display = 'none'; };

/* ---------------------------------------------------------------------------------------------
   The sheet frame: desktop right sheet / phone bottom sheet, stacking (2 levels), history, focus,
   the figure travel, and the phone drag. Each sheet kind registers a renderer.
   --------------------------------------------------------------------------------------------- */
const KINDS = {};
export const registerSheet = (kind, fn) => { KINDS[kind] = fn; };
export const stack = [];
export function refreshSheets() { for (const e of stack) rerenderSheet(e); }
export function rerenderSheet(e) { KINDS[e.kind](e.el, e.id, e); wirePhoneDrag(e.el); const h = e.el.querySelector('[data-sheet-title]'); if (h) h.tabIndex = -1; }   // [{kind,id,el,opener}]
export function sheetParam() { return stack.map(s => `${s.kind}:${s.id}`).join(','); }

function sheetEl(level) {
  let el = $('#sheet' + level);
  if (!el) {
    el = document.createElement('aside');
    el.id = 'sheet' + level; el.className = 'sheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.tabIndex = -1;
    document.body.append(el);
    el.addEventListener('keydown', trapFocus);
  }
  return el;
}
function trapFocus(e) {
  if (e.key !== 'Tab') return;
  const f = $$('button:not([disabled]), a[href], input, select, [tabindex="0"]', e.currentTarget).filter(x => x.offsetParent !== null);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

/** openSheet('metric','store_mer',{from: figureButton, view:'bars', push:true}) */
export function openSheet(kind, id, { from = null, view = null, push = true, instant = false } = {}) {
  const level = stack.length + 1;
  if (level > 2) return;
  const el = sheetEl(level);
  const scrim = $('#scrim');
  el.className = 'sheet' + (level === 2 ? ' stacked' : '') + (kind === 'ad' ? ' ad' : '');
  el.style.transform = ''; el.style.transition = '';
  const entry = { kind, id, el, opener: from || document.activeElement, view, pushed: false };
  stack.push(entry);
  KINDS[kind](el, id, entry);
  el.setAttribute('aria-labelledby', el.querySelector('[data-sheet-title]')?.id || '');
  wirePhoneDrag(el);
  if (push) { setQ({ sheet: sheetParam(), sview: entry.view || null }, true); entry.pushed = true; }

  const quick = instant || lastInput === 'key';
  const target = el.querySelector('[data-fig-target]');
  const srcVal = from?.querySelector?.('.fig-value');
  let fly = null;
  if (!quick && !reduced() && srcVal && target && frameOK()) {
    // measure both rects before the first frame: the sheet sits at translate(100%), so shift by its size
    const phone = isPhone();
    const tr = target.getBoundingClientRect();
    const off = phone ? el.offsetHeight : el.offsetWidth;
    const tx = tr.left - (phone ? 0 : off), ty = tr.top - (phone ? off : 0);
    const sr = srcVal.getBoundingClientRect();
    const sFont = parseFloat(getComputedStyle(srcVal).fontSize), tFont = parseFloat(getComputedStyle(target).fontSize);
    const k = tFont / sFont;
    const clone = srcVal.cloneNode(true);
    clone.classList.add('flyer'); clone.removeAttribute('id');
    Object.assign(clone.style, { left: sr.left + 'px', top: sr.top + 'px', width: sr.width + 'px', height: sr.height + 'px', lineHeight: sr.height + 'px' });
    document.body.append(clone);
    const dy = ty - sr.top + (tr.height - sr.height * k) / 2;
    target.style.visibility = 'hidden'; srcVal.style.visibility = 'hidden';
    fly = clone.animate([{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${tx - sr.left}px, ${dy}px) scale(${k})` }],
      { duration: phone ? 500 : 300, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'forwards' });
    fly.onfinish = fly.oncancel = () => { target.style.visibility = ''; srcVal.style.visibility = ''; clone.remove(); };
  }
  if (quick) { el.style.transition = 'none'; scrim.style.transition = 'none'; }
  el.getBoundingClientRect();
  el.classList.add('open');
  if (level === 1) scrim.classList.add('open');
  document.documentElement.style.overflow = 'hidden';
  if (quick) requestAnimationFrame(() => { el.style.transition = ''; scrim.style.transition = ''; });
  const h = el.querySelector('[data-sheet-title]');
  if (h && !h.hasAttribute('tabindex')) h.tabIndex = -1;
  (h || el).focus({ preventScroll: true });
  return entry;
}
let frameBudget = null;
function frameOK() { return frameBudget !== false; }
export function closeTop({ push = true } = {}) {
  const top = stack.pop(); if (!top) return;
  const { el, opener } = top;
  if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
  const quick = lastInput === 'key';
  el.style.transform = '';
  if (quick || reduced()) { el.classList.remove('open', 'closing'); }
  else {
    el.classList.remove('open'); el.classList.add('closing');
    setTimeout(() => el.classList.remove('closing'), isPhone() ? 300 : 200);
  }
  if (!stack.length) { $('#scrim').classList.remove('open'); $('#scrim').style.opacity = ''; document.documentElement.style.overflow = ''; }
  if (push) setQ({ sheet: sheetParam() || null, sview: stack.at(-1)?.view || null, sday: stack.length ? getQ().sday || null : null }, true);
}
addEventListener('popstate', () => {
  const want = (getQ().sheet || '').split(',').filter(Boolean);
  while (stack.length > want.length) closeTop({ push: false });
  writeScope();   // a window picked inside a sheet outlives the sheet: the page entry takes the live scope
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && stack.length && !document.querySelector('.pop.open')) { e.preventDefault(); history.back(); }
});

/* phone: drag the handle or header down 1:1; scrim follows; flick or 40% dismisses */
function wirePhoneDrag(el) {
  const zones = [el.querySelector('.handle'), el.querySelector('.sheet-head')].filter(Boolean);
  for (const z of zones) {
    z.onpointerdown = e => {
      if (!isPhone() || e.button !== 0 || e.target.closest('button, a, input, select')) return;
      const h = el.offsetHeight, y0 = e.clientY, scrim = $('#scrim');
      let last = y0, lastT = performance.now(), v = 0, dy = 0;
      z.setPointerCapture(e.pointerId);
      el.classList.add('dragging');
      const move = ev => {
        dy = ev.clientY - y0;
        const shown = dy < 0 ? dy * 0.2 : dy;
        el.style.transform = `translateY(${shown}px)`;
        if (stack.length === 1) scrim.style.opacity = String(Math.max(0, 1 - Math.max(0, dy) / h));
        const now = performance.now(); v = (ev.clientY - last) / Math.max(1, now - lastT); last = ev.clientY; lastT = now;
      };
      const up = () => {
        z.removeEventListener('pointermove', move); z.removeEventListener('pointerup', up); z.removeEventListener('pointercancel', up);
        el.classList.remove('dragging');
        scrim.style.transition = 'opacity 300ms cubic-bezier(0.32, 0.72, 0, 1)'; scrim.style.opacity = '';
        setTimeout(() => { scrim.style.transition = ''; }, 320);
        if (dy > h * 0.4 || v > 0.11) { lastInput = 'pointer'; history.back(); }
        else { el.style.transition = 'transform 300ms cubic-bezier(0.32, 0.72, 0, 1)'; el.style.transform = ''; setTimeout(() => { el.style.transition = ''; }, 320); }
      };
      z.addEventListener('pointermove', move); z.addEventListener('pointerup', up); z.addEventListener('pointercancel', up);
    };
  }
}

/* ---- tabs inside a sheet: crossfade 140ms with a 2px blur on the outgoing view; underline slides ---- */
export function wireTabs(tablist, onPick) {
  const tabs = $$('[role="tab"]', tablist);
  const ul = tablist.querySelector('.ul');
  const place = (t, anim) => {
    if (!ul || !t) return;
    if (!anim) ul.style.transition = 'none';
    ul.style.width = t.offsetWidth - 16 + 'px'; ul.style.transform = `translateX(${t.offsetLeft + 8}px)`;
    if (!anim) { ul.getBoundingClientRect(); ul.style.transition = ''; }
  };
  requestAnimationFrame(() => place(tabs.find(t => t.getAttribute('aria-selected') === 'true'), false));
  const pick = (t, fromKey) => {
    if (t.getAttribute('aria-disabled') === 'true' && !fromKey) { /* still show its reason */ }
    tabs.forEach(x => { x.setAttribute('aria-selected', String(x === t)); x.tabIndex = x === t ? 0 : -1; });
    place(t, !fromKey && !reduced());
    onPick(t.dataset.view, fromKey);
  };
  tabs.forEach(t => t.addEventListener('click', () => pick(t, false)));
  tablist.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = tabs.indexOf(document.activeElement);
    const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
    n.focus(); pick(n, true);
  });
}
export function swapView(host, html, instant) {
  const old = host.querySelector(':scope > .view:not(.ghost)');
  const wrap = document.createElement('div');
  wrap.className = 'view'; wrap.innerHTML = html;
  host.querySelectorAll(':scope > .ghost').forEach(g => g.remove());
  if (instant || reduced() || !old) { if (old) old.remove(); host.prepend(wrap); return wrap; }
  Object.assign(old.style, { position: 'absolute', left: old.offsetLeft + 'px', top: old.offsetTop + 'px', width: old.offsetWidth + 'px', pointerEvents: 'none' });
  old.classList.add('ghost');
  wrap.classList.add('entering');
  host.prepend(wrap);
  requestAnimationFrame(() => { old.classList.add('leaving'); wrap.classList.remove('entering'); });
  setTimeout(() => old.remove(), 170);
  return wrap;
}

/* ---- skeleton -> content: 150ms once per block ---- */
export function reveal(el) { if (reduced()) return; el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease' }); }

/* ---- draw in once per chart per session (clip-path wipe at true values) ---- */
export function drawOnce(id, g) {
  if (!g) return;
  let seen = true;
  try { seen = sessionStorage.getItem('cv-drawn-' + id) === '1'; if (!seen) sessionStorage.setItem('cv-drawn-' + id, '1'); } catch { seen = true; }
  if (seen) return;
  g.classList.add('wipe');
  requestAnimationFrame(() => requestAnimationFrame(() => g.classList.add('go')));
  setTimeout(() => g.classList.remove('wipe', 'go'), 500);
}
