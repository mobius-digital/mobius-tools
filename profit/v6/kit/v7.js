/* The v7 shared parts (profit/DESIGN.md, locked 2026-12-05). Every page rebuilt on the new look takes its parts
   from here, so a card, a chart tooltip or the AI card looks and moves the same everywhere. Styles: v7-system.css
   (section 3). How to use each part: kit/V7-PARTS.md.
     fig(value, fmt)            a number that counts up once when it comes into view
     card / tile / well         the three surfaces (card > tile or well; never a card in a card)
     stateChip(tone, text)      Good / Under goal / neutral pill
     heroPanel({...})           the glow panel with grain and the frosted glass (once per page)
     heroLine({...})            this period over the last, scrub for a crosshair and the tooltip
     aiCard({...})              the AI card: ember rim, "Suggested by <AI name>", reason, worth, Yes / Not now / Why
     barChart({...})            bars that brighten and never lift, quiet y-axis, ember best bar, scrub, pin
     showTip / hideTip          the one chart tooltip
     menu(anchor, {...})        one popover pick list
     sheet7({...})              side panel on a desk, bottom sheet on a phone (grabber, rubber band, flick)
     metricPop({...})           the metric pop-up (a sheet with the number, its window and its parts)
     cardLibrary({...})         the "Add a card" library (grouped, searchable, previews)
     rise(el)                   rise once when it comes into view; adds .in so bars and gauges grow
   Nothing here reads data or writes anywhere; pages pass what to draw. */

import { h, ic } from '../kit.js';
import { AI_NAME } from '../config.js';

const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('still'); } catch { return false; } };
const phone = () => { try { return matchMedia('(max-width: 767px)').matches; } catch { return false; } };
const okN = v => v != null && isFinite(+v);

/* ---------- arrival ---------- */
let IO = null;
const seen = new WeakSet();
/** Rise once when it comes into view (and add .in, which grows bars, gauges and figures inside). */
export function rise(el, delay = 0) {
  if (!el) return el;
  el.classList.add('l7-rise');
  el.style.setProperty('--d', delay);
  if (reduced() || typeof IntersectionObserver === 'undefined') { el.classList.add('in'); return el; }
  if (!IO) IO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); IO.unobserve(e.target); e.target.dispatchEvent(new CustomEvent('l7:in')); } }), { rootMargin: '0px 0px -8% 0px' });
  IO.observe(el);
  return el;
}

/* ---------- figures ---------- */
/** A number at display size. fmt(value) -> text. Counts up from zero once, the first time it is seen; later values land at once. */
export function fig(value, fmt, { cls = '', label } = {}) {
  const el = h('span', { class: 'l7-num ' + cls, 'aria-label': label || null });
  const final = okN(value) ? fmt(+value) : fmt(null);
  el.textContent = final;
  if (!okN(value) || reduced()) return el;
  const v = +value;
  const run = () => {
    if (seen.has(el)) return; seen.add(el);
    const t0 = performance.now(), dur = 1300;
    const step = t => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = k < 1 ? fmt(v * e) : final;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if (typeof IntersectionObserver === 'undefined') return el;
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); run(); } });
  requestAnimationFrame(() => io.observe(el));
  return el;
}

/* ---------- surfaces ---------- */
/** A card: title (t3), the window it covers, an answer line. Returns the element; append parts to it. */
export function card({ title, win, answer, cls = '', ai = false, head = null, id } = {}) {
  const el = h('section', { class: 'l7-card' + (ai ? ' l7-ai' : '') + (cls ? ' ' + cls : ''), 'aria-label': typeof title === 'string' ? title : null, id: id || null });
  if (title || win || head) el.append(h('div', { class: 'l7-card-h' }, typeof title === 'string' ? h('h2', null, title) : title, head, win ? h('span', { class: 'l7-win' }, win) : null));
  if (answer) el.append(h('p', { class: 'l7-ans' }, answer));
  return el;
}
/** A tile: label, number, window. onClick makes it a button (everything with a number is touchable). */
export function tile({ label, value, fmt, text, win, sub, onClick, cls = '', aria } = {}) {
  const kids = [h('div', { class: 'l7-lbl' }, label), text != null ? h('span', { class: 'l7-num' }, text) : fig(value, fmt), sub || null, win ? h('div', { class: 'l7-wn' }, win) : null];
  return onClick ? h('button', { type: 'button', class: 'l7-tile ' + cls, 'aria-label': aria || null, onclick: onClick }, ...kids) : h('div', { class: 'l7-tile ' + cls }, ...kids);
}
export const well = (cls, ...kids) => h('div', { class: 'l7-well' + (cls ? ' ' + cls : '') }, ...kids);
/** good | bad | null, with its words. Color is never the only signal: the icon and the words say it too. */
export function stateChip(tone, text) {
  return h('span', { class: 'l7-state' + (tone ? ' ' + tone : '') }, tone === 'good' ? ic('check') : tone === 'bad' ? ic('alert') : null, text);
}
export const btn = (label, { kind = '', onClick, aria, icon, disabled } = {}) => {
  const b = h('button', { type: 'button', class: 'l7-btn' + (kind ? ' ' + kind : ''), 'aria-label': aria || null, disabled: disabled ? '' : null }, icon ? ic(icon) : null, label ? h('span', null, label) : null);
  if (onClick) b.addEventListener('click', onClick);
  return b;
};

/* ---------- the one chart tooltip ---------- */
let TIP = null;
function tipEl() { if (!TIP) { TIP = h('div', { class: 'l7-tip', role: 'status', 'aria-live': 'polite' }); document.body.append(TIP); } return TIP; }
/** Show the tooltip beside a point (x, y in viewport px). parts: { t: title, v: value, s: sub }. */
export function showTip(x, y, { t, v, s } = {}) {
  const el = tipEl();
  el.replaceChildren(t ? h('div', { class: 'tt' }, t) : '', v != null ? h('div', { class: 'tv' }, v) : '', s ? h('div', { class: 'ts' }, s) : '');
  el.classList.add('on');
  const w = el.offsetWidth, ht = el.offsetHeight, vw = innerWidth;
  let left = x - w / 2, top = y - ht - 14;
  if (top < 8) top = y + 18;
  left = Math.max(8, Math.min(vw - w - 8, left));
  el.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
}
export function hideTip() { if (TIP) TIP.classList.remove('on'); }

/* ---------- bars ---------- */
/** A niceish top for a y-axis: 1, 2, 2.5 or 5 times a power of ten above the highest value. */
export function niceTop(v) {
  if (!(v > 0)) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}
/** Bars. points: [{ label, sub, value, prev, next, tip: {t, v, s} }]. axis(v) -> short y label ($5K).
    best: ember on the highest real bar with a flag. inWell: drawn in a well. onPick(i, point, anchorEl). */
export function barChart({ points = [], axis = v => String(v), legend = null, best = true, bestLabel = 'Best day', inWell = false, onPick, height, labelEvery } = {}) {
  const n = points.length;
  const vals = points.map(p => (okN(p.value) ? +p.value : 0)), prevs = points.map(p => (okN(p.prev) ? +p.prev : 0));
  const top = niceTop(Math.max(...vals, ...(n <= 14 ? prevs : [0]), 0));
  const bi = best ? vals.reduce((bI, v, i) => (!points[i].next && v > (vals[bI] ?? -1) ? i : bI), -1) : -1;
  const wrap = h('div', { class: 'l7-bars' + (inWell ? ' in-well' : '') });
  if (legend) wrap.append(h('div', { class: 'l7-legend' }, legend));
  const plot = h('div', { class: 'l7-plot' });
  if (height) plot.style.height = height + 'px';
  const grid = h('div', { class: 'l7-grid', 'aria-hidden': 'true' },
    [0, .5, 1].map(f => h('div', { class: 'l7-gl' + (f === 0 ? ' base' : ''), style: `bottom:${f * 100}%` }, h('span', null, axis(top * f)))));
  const cols = h('div', { class: 'l7-cols' + (n > 45 ? ' thin' : n > 20 ? ' mid' : ''), role: 'list', style: `grid-template-columns:repeat(${n},minmax(0,1fr))` });
  const colEls = points.map((p, i) => {
    const hpct = top > 0 ? (vals[i] / top) * 100 : 0;
    const ppct = top > 0 && okN(p.prev) && n <= 14 ? (prevs[i] / top) * 100 : null;
    const c = h('button', { type: 'button', role: 'listitem', class: 'l7-col' + (i === bi ? ' best' : '') + (p.next ? ' next' : '') + (ppct != null && ppct < hpct ? ' up' : ''),
      style: `--h:${hpct.toFixed(2)}%;--i:${Math.min(i, 30)}` + (ppct != null ? `;--p:${ppct.toFixed(2)}%` : ''),
      'aria-label': p.tip ? [p.tip.t, p.tip.v, p.tip.s].filter(Boolean).join(', ') : p.label },
      h('span', { class: 'l7-bw' }, h('span', { class: 'l7-bar' })),
      ppct != null ? h('span', { class: 'l7-prev', 'aria-hidden': 'true' }) : null,
      i === bi && bestLabel && n <= 40 ? h('span', { class: 'l7-flag', 'aria-hidden': 'true' }, bestLabel) : null);
    return c;
  });
  cols.append(...colEls);
  plot.append(grid, cols);
  wrap.append(plot);
  const every = labelEvery || (n <= 10 ? 1 : n <= 16 ? 2 : Math.ceil(n / 8));
  wrap.append(h('div', { class: 'l7-xl', 'aria-hidden': 'true', style: `grid-template-columns:repeat(${n},minmax(0,1fr))` },
    points.map((p, i) => h('span', null, i % every === 0 || i === n - 1 ? [i === bi ? h('b', null, p.label) : p.label, p.sub ? h('small', null, p.sub) : null] : ''))));
  /* hover: brighten the one, dim the rest, tooltip beside it; touch: scrub with the finger */
  let hot = -1;
  const setHot = i => {
    if (i === hot) return;
    if (hot >= 0) colEls[hot].classList.remove('hot');
    hot = i;
    cols.classList.toggle('hov', i >= 0);
    if (i < 0) return hideTip();
    const c = colEls[i]; c.classList.add('hot');
    const r = c.querySelector('.l7-bw').getBoundingClientRect(), cr = c.getBoundingClientRect();
    const p = points[i];
    showTip(cr.left + cr.width / 2, Math.min(r.top, cr.bottom - 8), p.tip || { t: p.label, v: String(p.value) });
  };
  const at = x => { const r = cols.getBoundingClientRect(); return Math.max(0, Math.min(n - 1, Math.floor(((x - r.left) / r.width) * n))); };
  cols.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) setHot(at(e.clientX)); });
  cols.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') setHot(at(e.clientX)); });
  cols.addEventListener('pointerleave', () => setHot(-1));
  cols.addEventListener('pointercancel', () => setHot(-1));
  addEventListener('scroll', () => { if (hot >= 0) setHot(-1); }, { passive: true });
  colEls.forEach((c, i) => {
    c.addEventListener('focus', () => setHot(i));
    c.addEventListener('blur', () => setHot(-1));
    c.addEventListener('click', () => { colEls.forEach(x => x.classList.remove('sel')); c.classList.add('sel'); hideTip(); onPick && onPick(i, points[i], c); });
  });
  return wrap;
}

/* ---------- the hero line ---------- */
/** cur / prev: [{ label, value, tip }] (prev may be shorter or empty). Draws the area, the line, the dashed last
    period and a crosshair that follows the pointer or the finger. */
export function heroLine({ cur = [], prev = [], legend = ['This period', 'Last period'], from = '', to = '', fmt = v => String(v) } = {}) {
  const n = cur.length;
  const top = Math.max(...cur.map(p => +p.value || 0), ...prev.map(p => +p.value || 0), 1) * 1.08;
  const X = i => (n <= 1 ? 50 : (i / (n - 1)) * 100), Y = v => 100 - ((+v || 0) / top) * 100;
  const path = arr => arr.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(2) + ' ' + Y(p.value).toFixed(2)).join(' ');
  const svg = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${n > 1 ? `<path class="sa" d="${path(cur)} L100 100 L0 100 Z"/>` : ''}${prev.length > 1 ? `<path class="sp" d="${path(prev.slice(0, n))}"/>` : ''}${n > 1 ? `<path class="sl" d="${path(cur)}"/>` : ''}</svg>`;
  const box = h('div', { class: 'l7-hsv', tabindex: '0', role: 'img', 'aria-label': legend[0] + ' by day' });
  box.innerHTML = svg;
  const xl = h('i', { class: 'xl' }), xd = h('i', { class: 'xd' });
  box.append(xl, xd);
  let k = -1;
  const show = i => {
    if (i < 0 || !n) { box.classList.remove('on'); hideTip(); k = -1; return; }
    k = i;
    const r = box.getBoundingClientRect(), x = (X(i) / 100) * r.width, y = (Y(cur[i].value) / 100) * r.height;
    xl.style.transform = `translateX(${x}px)`; xd.style.transform = `translate(${x}px, ${y}px)`;
    box.classList.add('on');
    const p = cur[i], q = prev[i];
    showTip(r.left + x, r.top + y, p.tip || { t: p.label, v: fmt(p.value), s: q ? legend[1] + ' ' + fmt(q.value) : null });
  };
  const at = cx => { const r = box.getBoundingClientRect(); return Math.round(Math.max(0, Math.min(1, (cx - r.left) / r.width)) * (n - 1)); };
  box.addEventListener('pointermove', e => show(at(e.clientX)));
  box.addEventListener('pointerdown', e => show(at(e.clientX)));
  box.addEventListener('pointerleave', () => show(-1));
  box.addEventListener('blur', () => show(-1));
  box.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { show(Math.min(n - 1, k + 1)); e.preventDefault(); } else if (e.key === 'ArrowLeft') { show(Math.max(0, k < 0 ? n - 1 : k - 1)); e.preventDefault(); } else if (e.key === 'Escape') show(-1); });
  return h('div', { class: 'l7-hspark' },
    h('div', { class: 'l7-hsl', 'aria-hidden': 'true' }, h('span', null, h('i'), legend[0]), prev.length ? h('span', null, h('i', { class: 'k2' }), legend[1]) : null),
    box, h('div', { class: 'l7-hsx', 'aria-hidden': 'true' }, h('span', null, from), h('span', null, to)));
}

/* ---------- hero glow panel ---------- */
/** The glow panel (once per page): kids go inside; glass is a node (or null) pinned 8px outside the corner;
    chips (or null) replace the glass under 1000px. */
export function heroPanel({ kids = [], glass = null, chips = null, label = 'Overview' } = {}) {
  const glow = h('div', { class: 'l7-glow', 'aria-hidden': 'true' }, h('div', { class: 'l7-mesh' }, ['l5', 'l1', 'l2', 'l4', 'l3'].map(c => h('i', { class: c }))), h('div', { class: 'l7-grain' }));
  const el = h('section', { class: 'l7-hero', 'aria-label': label }, glow, ...kids, glass, chips);
  if (glass && !reduced()) {
    el.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = glass.getBoundingClientRect(); glass.style.setProperty('--tx', Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / 400)).toFixed(3)); glass.style.setProperty('--ty', Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / 400)).toFixed(3)); });
    el.addEventListener('pointerleave', () => { glass.style.setProperty('--tx', 0); glass.style.setProperty('--ty', 0); });
  }
  return el;
}
/** The frosted glass: one metric the person picks. */
export function glass({ switcher, value, ok, goal, be, fill, ticks = [] } = {}) {
  return h('div', { class: 'l7-glass' }, h('div', { class: 'l7-sheen', 'aria-hidden': 'true' }), switcher,
    h('div', { class: 'l7-gn' }, value, ok || null),
    fill != null ? h('div', { class: 'l7-gauge', role: 'img', 'aria-label': [goal, be].filter(Boolean).join(', ') || null },
      h('i', { style: `width:${Math.max(0, Math.min(100, fill)).toFixed(1)}%` }),
      ticks.map(t => h('span', { class: 'l7-tick ' + t.kind + (t.at > 70 ? ' rt' : ''), style: `left:${Math.max(0, Math.min(100, t.at)).toFixed(1)}%` }, h('span', null, t.label)))) : null);
}

/* ---------- menu ---------- */
let MENU = null, MENU_ANCHOR = null;
function closeMenu() { if (!MENU) return; MENU.classList.remove('on'); MENU_ANCHOR && MENU_ANCHOR.setAttribute('aria-expanded', 'false'); const a = MENU_ANCHOR; MENU_ANCHOR = null; a && a.focus && a.focus(); }
/** One pick list. items: [{ label, note, checked, disabled, soon, onPick }]. */
export function menu(anchor, { title, note, items = [], multi = false } = {}) {
  if (MENU_ANCHOR === anchor) return closeMenu();
  if (!MENU) {
    MENU = h('div', { class: 'l7-menu', role: 'menu' });
    document.body.append(MENU);
    document.addEventListener('pointerdown', e => { if (MENU_ANCHOR && !MENU.contains(e.target) && !MENU_ANCHOR.contains(e.target)) closeMenu(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && MENU_ANCHOR) closeMenu(); });
    addEventListener('resize', closeMenu);
  }
  const btns = items.map(it => {
    const b = h('button', { type: 'button', role: multi ? 'menuitemcheckbox' : 'menuitemradio', 'aria-checked': String(!!it.checked), disabled: it.disabled ? '' : null },
      h('span', null, it.label, it.note ? h('small', null, it.note) : null), it.soon ? h('em', { class: 'l7-soon' }, 'Soon') : ic('check'));
    b.addEventListener('click', () => { if (it.disabled) return; closeMenu(); it.onPick && it.onPick(); });
    return b;
  });
  MENU.replaceChildren(title ? h('h3', null, title) : '', note ? h('p', null, note) : '', ...btns);
  MENU_ANCHOR = anchor; anchor.setAttribute('aria-expanded', 'true');
  const r = anchor.getBoundingClientRect();
  MENU.classList.add('on');
  const w = MENU.offsetWidth, ht = MENU.offsetHeight;
  let left = Math.max(8, Math.min(innerWidth - w - 8, r.left)), top = r.bottom + 8;
  if (top + ht > innerHeight - 8) top = Math.max(8, r.top - ht - 8);
  MENU.style.left = left + 'px'; MENU.style.top = top + 'px';
  (MENU.querySelector('[aria-checked="true"]') || btns[0])?.focus();
}

/* ---------- sheet ---------- */
let SHEET = null, SCRIM = null, LAST_FOCUS = null;
function closeSheet() {
  if (!SHEET || !SHEET.classList.contains('on')) return;
  SHEET.classList.remove('on'); document.documentElement.classList.remove('l7-sheets-open');
  SHEET.style.transform = '';
  LAST_FOCUS && LAST_FOCUS.focus && LAST_FOCUS.focus();
  SHEET._onClose && SHEET._onClose();
}
/** A side panel on a desk, a bottom sheet on a phone. body: a node. Returns { el, close }. */
export function sheet7({ title, body, wide = false, onClose } = {}) {
  if (!SHEET) {
    SCRIM = h('div', { class: 'l7-scrim', 'aria-hidden': 'true' });
    SHEET = h('div', { class: 'l7-sheet', role: 'dialog', 'aria-modal': 'true', tabindex: '-1' });
    document.body.append(SCRIM, SHEET);
    SCRIM.addEventListener('click', closeSheet);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && SHEET.classList.contains('on')) closeSheet(); });
  }
  LAST_FOCUS = document.activeElement;
  const grab = h('button', { type: 'button', class: 'l7-grab', 'aria-label': 'Close' }, h('i'), h('i'));
  const x = h('button', { type: 'button', class: 'l7-x', 'aria-label': 'Close' }, ic('x'));
  x.addEventListener('click', closeSheet); grab.addEventListener('click', closeSheet);
  SHEET.className = 'l7-sheet l7' + (wide ? ' wide' : '');
  SHEET.setAttribute('aria-label', title || 'Details');
  SHEET._onClose = onClose || null;
  SHEET.replaceChildren(grab, h('div', { class: 'l7-sh-h' }, h('h2', null, title || ''), x), h('div', { class: 'l7-sh-b' }, body));
  SHEET.scrollTop = 0;
  /* phone: drag the grabber down, rubber band upward, a flick or half way closes */
  let y0 = null, t0 = 0, dy = 0;
  grab.onpointerdown = e => { if (!phone()) return; y0 = e.clientY; t0 = performance.now(); dy = 0; grab.setPointerCapture(e.pointerId); SHEET.classList.remove('snap'); SHEET.style.transition = 'none'; };
  grab.onpointermove = e => {
    if (y0 == null) return;
    dy = e.clientY - y0;
    const d = dy < 0 ? -Math.sqrt(-dy) * 2 : dy;
    SHEET.style.transform = `translateY(${d}px)`;
    grab.style.setProperty('--bend', Math.max(-14, Math.min(14, dy / 6)).toFixed(1));
  };
  grab.onpointerup = () => {
    if (y0 == null) return;
    const v = dy / Math.max(1, performance.now() - t0);
    SHEET.style.transition = ''; SHEET.classList.add('snap'); grab.style.setProperty('--bend', 0); y0 = null;
    if (dy > SHEET.offsetHeight * 0.4 || v > 0.6) closeSheet(); else SHEET.style.transform = '';
  };
  requestAnimationFrame(() => { SHEET.classList.add('on'); document.documentElement.classList.add('l7-sheets-open'); SHEET.focus({ preventScroll: true }); });
  return { el: SHEET, close: closeSheet };
}
/** The metric pop-up: the number big, what window it covers, its parts as rows, a plain read, actions. */
export function metricPop({ title, value, win, rows = [], text, actions = [] } = {}) {
  return sheet7({ title, body: h('div', null,
    value != null ? h('span', { class: 'l7-num' }, value) : null,
    win ? h('span', { class: 'l7-win' }, win) : null,
    rows.length ? well('l7-kv', rows.map(([k, v]) => h('div', null, h('span', null, k), h('b', null, v)))) : null,
    text ? h('p', null, text) : null,
    actions.length ? h('div', { class: 'l7-sh-acts' }, actions) : null) });
}

/* ---------- the card library ---------- */
/** groups: [{ name, items: [{ id, label, note, on, preview: [numbers] }] }]. onAdd(id) adds; a card already on the
    page shows "On Home" and takes it off again (onRemove). */
export function cardLibrary({ groups = [], onAdd, onRemove, title = 'Add a card' } = {}) {
  const q = h('input', { type: 'search', class: 'l7-lib-q', placeholder: 'Search cards', 'aria-label': 'Search cards' });
  const list = h('div', { class: 'l7-lib' });
  const pv = nums => { const m = Math.max(...nums, 1); return h('span', { class: 'pv', 'aria-hidden': 'true' }, nums.map((v, i) => h('i', { class: i === nums.indexOf(Math.max(...nums)) ? 'hot' : '', style: `height:${Math.max(12, (v / m) * 100)}%` }))); };
  const draw = () => {
    const s = q.value.trim().toLowerCase();
    list.replaceChildren(...groups.map(g => {
      const items = g.items.filter(it => !s || (it.label + ' ' + (it.note || '') + ' ' + g.name).toLowerCase().includes(s));
      if (!items.length) return '';
      return h('div', { class: 'l7-lib-g' }, h('h3', null, g.name), h('div', { class: 'l7-lib-list' }, items.map(it => {
        const b = h('button', { type: 'button', class: 'l7-lib-i', 'aria-pressed': String(!!it.on), disabled: it.soon ? '' : null },
          h('b', null, it.label), h('small', null, it.soon ? 'Soon' : it.note || ''), it.on ? h('span', { class: 'on-tag' }, 'On Home') : null, pv(it.preview || [3, 5, 4, 7, 6, 8, 5]));
        b.addEventListener('click', () => { if (it.soon) return; it.on = !it.on; it.on ? onAdd && onAdd(it.id) : onRemove && onRemove(it.id); draw(); });
        return b;
      })));
    }));
    if (!list.children.length || [...list.children].every(c => !c.tagName)) list.replaceChildren(h('p', { class: 'l7-empty' }, 'No card matches that.'));
  };
  q.addEventListener('input', draw);
  draw();
  const s = sheet7({ title, wide: true, body: h('div', null, q, list) });
  setTimeout(() => q.focus(), 60);
  return s;
}

/* ---------- the AI card ---------- */
/** moves: [{ id, title, reason, worth, worthTone ('cut' for a saving), thumb, kind, onYes, onNo, onWhy }].
    read: what it read ("Read today's Triple Whale sales and Meta spend"). head: the headline node. */
export function aiCard({ moves = [], read, head, none = 'Nothing to change right now. It checks again with the next read.', onAllDone } = {}) {
  const el = card({ ai: true, cls: 'l7-aic', title: h('span', { class: 'l7-ai-mark' }, h('span', { class: 'l7-ring', 'aria-hidden': 'true' }), AI_NAME) });
  el.append(h('p', { class: 'l7-ai-read' }, 'Suggested by ' + AI_NAME + (read ? '. ' + read : '')));
  if (!moves.length) { el.append(h('p', { class: 'l7-ai-none' }, none)); return el; }
  const pips = h('div', { class: 'l7-pips', 'aria-hidden': 'true' }, moves.map(() => h('i')));
  el.append(h('div', { class: 'l7-ai-head' }, head, pips));
  let done = 0;
  const list = h('div', { class: 'l7-moves' });
  moves.forEach((m, i) => {
    const after = h('div', { class: 'l7-after', 'aria-live': 'polite' });
    const finish = (word, skip, undo) => {
      row.classList.add('done'); if (skip) row.classList.add('skip');
      after.replaceChildren(ic(skip ? 'x' : 'check'), h('span', null, word), undo ? btn('Undo', { onClick: () => { row.classList.remove('done', 'skip'); pips.children[i].classList.remove('on', 'skip'); done--; undo(); } }) : null);
      pips.children[i].classList.add(skip ? 'skip' : 'on');
      if (++done === moves.length) onAllDone && onAllDone();
    };
    const yes = btn('Yes', { kind: 'yes', aria: 'Yes: ' + m.title, onClick: () => (m.onYes ? m.onYes(r => r !== false && finish(typeof r === 'string' ? r : 'Done', false, null)) : finish('Done')) });
    const no = btn('Not now', { kind: 'no', aria: 'Not now: ' + m.title, onClick: () => (m.onNo ? m.onNo(r => r !== false && finish('Not now', true, null)) : finish('Not now', true, () => {})) });
    const why = btn('', { kind: 'ico', icon: 'info', aria: 'Why: ' + m.title, onClick: () => m.onWhy && m.onWhy() });
    const canAct = m.canAct !== false;
    const thumb = m.thumb === false ? null : h('div', { class: 'l7-thumb', 'aria-hidden': 'true' }, m.thumb ? h('img', { src: m.thumb, alt: '', loading: 'lazy' }) : [ic(m.icon || 'image'), m.kind || '']);
    const row = h('div', { class: 'l7-tile l7-move' + (thumb ? '' : ' nothumb') }, thumb,
      h('div', { class: 'l7-mm' },
        h('div', { class: 'l7-mbody' },
          h('div', { class: 'l7-mh' }, h('h3', null, m.title), m.worth ? h('span', { class: 'l7-worth' + (m.worthTone === 'cut' ? ' cut' : '') }, m.worth) : null),
          m.reason ? h('p', null, m.reason) : null,
          h('div', { class: 'l7-acts' }, canAct ? yes : null, canAct ? no : null, why)),
        after));
    list.append(row);
  });
  el.append(list);
  return el;
}
