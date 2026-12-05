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
     rise(el)                   adds .in when it comes into view, which starts the bar and gauge grow-ins
     chip / seg / tabs7         filter chip, segmented control, tabs (all keyboard driven)
     table7({...})              a real <table>: sortable headers, totals row, stacked rows on a phone
     lineChart / stackBar / donut / funnel / heatmap / spark   the other chart types, all on the one tooltip
     stateBox / skeleton7 / loading7 / staleTag / relTime      empty, filtered, loading, stale, error, no access
     toast7({...})              a toast from its edge, 4s or more, role=status, Undo, swipe away
     dateMenu(anchor, {...})    the date range pick list, with Custom range (customRange)
     field({...})               a labeled form field: input, select, date; checked when left; disabled says why
     withTable(chart, table)    the Chart / Table switch every chart carries
     channelLines({...})        one line per channel (Meta, Google, Amazon, TikTok Shop...), one crosshair
     stateParam / byState       ?state=empty in the address shows that state on a card, for review
   Nothing here reads data or writes anywhere; pages pass what to draw. */

import { h, ic } from './v7-dom.js';
import { AI_NAME } from '../config.js';

const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('still'); } catch { return false; } };
const phone = () => { try { return matchMedia('(max-width: 767px)').matches; } catch { return false; } };
const okN = v => v != null && isFinite(+v);
/* A floating part (tooltip, menu, sheet) takes the mode of the pane it was opened from, when the page shows a mode
   on one element (.l7-light / .l7-dark, the kit gallery); otherwise it follows the page. */
let LAST_PT = null;
if (typeof addEventListener !== 'undefined') addEventListener('pointerover', e => { LAST_PT = e.target; }, { passive: true, capture: true });
function modeFrom(node, el) {
  const pane = node && node.closest ? node.closest('.l7-light, .l7-dark') : null;
  el.classList.toggle('l7-light', !!pane && pane.classList.contains('l7-light'));
  el.classList.toggle('l7-dark', !!pane && pane.classList.contains('l7-dark'));
}

/* ---------- arrival ---------- */
let IO = null;
const seen = new WeakSet();
const COUNTED = new Set(); // a figure counts up once per session: a redraw of the same number lands at once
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
  const key = (label || '') + '|' + final;
  if (!okN(value) || reduced() || COUNTED.has(key)) return el;
  COUNTED.add(key);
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
  // an arrow and a word, never color alone: the arrow follows the direction the words say, else the tone
  const t = String(text || ''), dirIc = /^(up|above)/i.test(t) ? 'arrow-up' : /^(down|under|below)/i.test(t) ? 'arrow-down' : tone === 'good' ? 'arrow-up' : tone === 'bad' ? 'arrow-down' : null;
  return h('span', { class: 'l7-state' + (tone ? ' ' + tone : '') }, dirIc ? ic(dirIc) : null, text);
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
  modeFrom(document.activeElement && document.activeElement !== document.body && document.activeElement.closest && document.activeElement.closest('.l7-light, .l7-dark') && !LAST_PT?.closest?.('.l7-light, .l7-dark') ? document.activeElement : LAST_PT, el);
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
    c.addEventListener('click', () => {
      colEls.forEach(x => x.classList.remove('sel')); c.classList.add('sel'); hideTip();
      // the pin lasts while its pop-up is open
      document.addEventListener('l7:sheet-closed', () => c.classList.remove('sel'), { once: true });
      onPick && onPick(i, points[i], c);
    });
  });
  return rise(wrap); // the chart grows itself when it comes into view, whatever holds it
}

/* ---------- the hero line ---------- */
/** cur / prev: [{ label, value, tip }] (prev may be shorter or empty). Draws the area, the line, the dashed last
    period and a crosshair that follows the pointer or the finger. */
export function heroLine({ cur = [], prev = [], legend = ['This period', 'Last period'], from = '', to = '', fmt = v => String(v), axis } = {}) {
  const n = cur.length;
  const top = niceTop(Math.max(...cur.map(p => +p.value || 0), ...prev.map(p => +p.value || 0), 1)); // a round top, so the three axis lines read as round numbers
  const X = i => (n <= 1 ? 50 : (i / (n - 1)) * 100), Y = v => 100 - ((+v || 0) / top) * 100;
  const path = arr => arr.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(2) + ' ' + Y(p.value).toFixed(2)).join(' ');
  const svg = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${n > 1 ? `<path class="sa" d="${path(cur)} L100 100 L0 100 Z"/>` : ''}${prev.length > 1 ? `<path class="sp" d="${path(prev.slice(0, n))}"/>` : ''}${n > 1 ? `<path class="sl" d="${path(cur)}"/>` : ''}</svg>`;
  const box = h('div', { class: 'l7-hsv', tabindex: '0', role: 'img', 'aria-label': legend[0] + ' by day' });
  box.innerHTML = svg;
  const xl = h('i', { class: 'xl' }), xd = h('i', { class: 'xd' });
  const ax = axis || fmt;
  // quiet y-axis: three lines (0, half, top) with their values, like the bar charts
  const grid = h('div', { class: 'l7-hgrid', 'aria-hidden': 'true' }, [1, 0.5, 0].map(f => h('i', { class: f === 0 ? 'base' : '', style: `top:${(100 - f * 100).toFixed(1)}%` }, h('span', null, ax(top * f)))));
  box.prepend(grid);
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
  return el;
}
/** The frosted glass: one metric the person picks. */
export function glass({ switcher, value, ok, goal, be, fill, ticks = [] } = {}) {
  return rise(h('div', { class: 'l7-glass' }, h('div', { class: 'l7-sheen', 'aria-hidden': 'true' }), switcher,
    h('div', { class: 'l7-gn' }, value, ok || null),
    fill != null ? h('div', { class: 'l7-gauge', role: 'img', 'aria-label': [goal, be].filter(Boolean).join(', ') || null },
      h('i', { style: `width:${Math.max(0, Math.min(100, fill)).toFixed(1)}%` }),
      ticks.map(t => h('span', { class: 'l7-tick ' + t.kind + (t.at > 70 ? ' rt' : ''), style: `left:${Math.max(0, Math.min(100, t.at)).toFixed(1)}%` }, h('span', null, t.label)))) : null));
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
  MENU_ANCHOR = anchor; anchor.setAttribute('aria-expanded', 'true'); modeFrom(anchor, MENU);
  const r = anchor.getBoundingClientRect();
  MENU.classList.add('on');
  const w = MENU.offsetWidth, ht = MENU.offsetHeight;
  const vw = document.documentElement.clientWidth || innerWidth;
  let left = Math.max(12, Math.min(vw - w - 12, r.left)), top = r.bottom + 8;
  const up = top + ht > innerHeight - 8;
  if (up) top = Math.max(8, r.top - ht - 8);
  MENU.style.left = left + 'px'; MENU.style.top = top + 'px';
  MENU.style.setProperty('--origin', (r.left + r.width / 2 - left) + 'px ' + (up ? '100%' : '0'));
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
  document.dispatchEvent(new CustomEvent('l7:sheet-closed'));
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
  const x = h('button', { type: 'button', class: 'l7-x', 'aria-label': 'Close' }, ic('close'));
  x.addEventListener('click', closeSheet); grab.addEventListener('click', closeSheet);
  SHEET.className = 'l7-sheet l7' + (wide ? ' wide' : '');
  SHEET.setAttribute('aria-label', title || 'Details');
  SHEET._onClose = onClose || null;
  modeFrom(LAST_FOCUS, SHEET); modeFrom(LAST_FOCUS, SCRIM);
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
  return sheet7({ title, body: h('div', { class: 'l7-mpop' },
    value != null ? h('span', { class: 'l7-num' }, value) : null,
    win ? h('span', { class: 'l7-win' }, win) : null,
    rows.length ? well('l7-kv', rows.map(([k, v]) => h('div', null, h('span', null, k), h('b', null, v)))) : null,
    text ? h('p', null, text) : null,
    actions.length ? h('div', { class: 'l7-sh-acts' }, actions) : null) });
}

/* ---------- the card library ---------- */
/** groups: [{ name, items: [{ id, label, note, on, preview: [numbers] }] }]. onAdd(id) adds; a card already on the
    page shows "On Home" and takes it off again (onRemove). */
/* a stand-in preview shape that differs per card (seeded by its name), until a card gives its own */
const shapeOf = name => { let x = 7; for (const ch of String(name)) x = (x * 31 + ch.charCodeAt(0)) % 9973; return Array.from({ length: 7 }, (_, i) => 2 + ((x >> i) % 7)); };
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
          h('b', null, it.label), h('small', null, it.soon ? 'Soon' : it.note || ''), it.on ? h('span', { class: 'on-tag' }, 'On Home') : null, pv(it.preview || shapeOf(it.label)));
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
      after.replaceChildren(ic(skip ? 'close' : 'check'), h('span', null, word), undo ? btn('Undo', { onClick: () => { row.classList.remove('done', 'skip'); pips.children[i].classList.remove('on', 'skip'); done--; undo(); } }) : null);
      pips.children[i].classList.add(skip ? 'skip' : 'on');
      if (++done === moves.length) onAllDone && onAllDone();
    };
    const yes = btn('Yes', { kind: 'yes', aria: 'Yes: ' + m.title, onClick: () => (m.onYes ? m.onYes(r => r !== false && finish(typeof r === 'string' ? r : 'Done', false, null)) : finish('Done')) });
    const no = btn('Not now', { kind: 'no', aria: 'Not now: ' + m.title, onClick: () => (m.onNo ? m.onNo(r => r !== false && finish('Not now', true, null)) : finish('Not now', true, () => {})) });
    const why = btn('Why', { kind: 'quiet', aria: 'Why: ' + m.title, onClick: () => m.onWhy && m.onWhy() });
    const canAct = m.canAct !== false;
    // the ad's own picture when there is one; no empty well inside the tile (never card > tile > well)
    const thumb = m.thumb ? h('div', { class: 'l7-thumb', 'aria-hidden': 'true' }, h('img', { src: m.thumb, alt: '', loading: 'lazy' })) : null;
    const row = h('div', { class: 'l7-tile l7-move' + (thumb ? '' : ' nothumb') }, thumb,
      h('div', { class: 'l7-mm' },
        h('div', { class: 'l7-mbody' },
          h('div', { class: 'l7-mh' }, h('h3', null, m.kind && !m.thumb ? h('span', { class: 'l7-mk' }, m.kind) : null, m.title), m.worth ? h('span', { class: 'l7-worth' + (m.worthTone === 'cut' ? ' cut' : '') }, m.worth) : null),
          m.reason ? h('p', null, m.reason) : null,
          h('div', { class: 'l7-acts' }, canAct ? yes : null, canAct ? no : null, why)),
        after));
    list.append(row);
  });
  el.append(list);
  return el;
}

/* ---------- controls ---------- */
/** A filter chip. aria-pressed carries the on state; count shows a small number beside the label. */
export function chip(label, { on = false, icon, count, disabled = false, onClick, aria, cls = '', menu: hasMenu = false } = {}) {
  const b = h('button', { type: 'button', class: 'l7-chip' + (cls ? ' ' + cls : ''), 'aria-pressed': hasMenu ? null : String(!!on), 'aria-haspopup': hasMenu ? 'menu' : null, 'aria-expanded': hasMenu ? 'false' : null, disabled: disabled ? '' : null, 'aria-label': aria || null },
    icon ? ic(icon) : null, h('span', null, label), count != null ? h('em', null, String(count)) : null, hasMenu ? ic('chevron', 'cv') : null);
  b.addEventListener('click', () => { if (b.disabled) return; if (!hasMenu) b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); onClick && onClick(b); });
  return b;
}
function radioKeys(btns, pick) {
  btns.forEach((b, i) => b.addEventListener('keydown', e => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return; e.preventDefault();
    const n = btns[(i + d + btns.length) % btns.length]; n.focus(); pick(n.dataset.id);
  }));
}
/** A segmented control: a sunk track with a raised thumb that slides to the pick. items: ['A', 'B'] or [{ id, label }]. */
export function seg({ items = [], value, onChange, label = 'Choose' } = {}) {
  const wrap = h('div', { class: 'l7-segc', role: 'radiogroup', 'aria-label': label });
  const thumb = h('i', { class: 'l7-segc-t', 'aria-hidden': 'true' });
  const btns = items.map(it => { const id = typeof it === 'string' ? it : it.id; return h('button', { type: 'button', role: 'radio', 'data-id': id }, typeof it === 'string' ? it : it.label); });
  const place = (still) => { const b = btns.find(x => x.dataset.id === value) || btns[0]; if (!b) return; if (still) thumb.style.transition = 'none'; thumb.style.width = b.offsetWidth + 'px'; thumb.style.transform = `translateX(${b.offsetLeft - 4}px)`; if (still) requestAnimationFrame(() => (thumb.style.transition = '')); };
  const pick = (id, fire = true) => { value = id; btns.forEach(b => { const on = b.dataset.id === id; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; }); place(false); fire && onChange && onChange(id); };
  btns.forEach(b => b.addEventListener('click', () => pick(b.dataset.id)));
  radioKeys(btns, pick);
  wrap.append(thumb, ...btns);
  pick(value ?? btns[0]?.dataset.id, false);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => place(true)).observe(wrap);
  return wrap;
}
/** Tabs: words on the card, a 2px ink line under the open one that slides. items as for seg. */
export function tabs7({ items = [], value, onChange, label = 'Sections' } = {}) {
  const wrap = h('div', { class: 'l7-tabs', role: 'tablist', 'aria-label': label });
  const line = h('i', { class: 'l7-tabs-l', 'aria-hidden': 'true' });
  const btns = items.map(it => { const id = typeof it === 'string' ? it : it.id; return h('button', { type: 'button', role: 'tab', 'data-id': id }, typeof it === 'string' ? it : it.label, it.count != null ? h('em', null, String(it.count)) : null); });
  const place = (still) => { const b = btns.find(x => x.dataset.id === value) || btns[0]; if (!b) return; if (still) line.style.transition = 'none'; line.style.width = b.offsetWidth + 'px'; line.style.transform = `translateX(${b.offsetLeft}px)`; if (still) requestAnimationFrame(() => (line.style.transition = '')); };
  const pick = (id, fire = true) => { value = id; btns.forEach(b => { const on = b.dataset.id === id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; }); place(false); fire && onChange && onChange(id); };
  btns.forEach(b => b.addEventListener('click', () => pick(b.dataset.id)));
  radioKeys(btns, pick);
  wrap.append(...btns, line);
  pick(value ?? btns[0]?.dataset.id, false);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => place(true)).observe(wrap);
  return wrap;
}

/* ---------- table ---------- */
/** A real table. cols: [{ key, label, num, fmt(v, row), sort: false }]. rows: objects. total: an object for the
    totals row (or null). onRow(row) makes rows open something (Enter works too). Density: 'comfy' 44px or 'compact' 32px.
    On a phone each row stacks: the first column, then the columns marked keep (the two that matter). */
export function table7({ cols = [], rows = [], total = null, sortKey, sortDir = 'desc', onRow, caption, density = 'comfy', empty = 'Nothing to show.' } = {}) {
  let key = sortKey || null, dir = sortDir;
  const wrap = h('div', { class: 'l7-tbl' + (density === 'compact' ? ' compact' : '') });
  const table = h('table');
  const thead = h('thead'), tbody = h('tbody'), tfoot = total ? h('tfoot') : null;
  const cell = (c, r) => { const v = r[c.key]; return c.fmt ? c.fmt(v, r) : v == null ? '' : String(v); };
  const draw = () => {
    const sorted = key ? [...rows].sort((a, b) => { const x = a[key], y = b[key]; const k = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? '')); return dir === 'asc' ? k : -k; }) : rows;
    thead.replaceChildren(h('tr', null, cols.map(c => {
      const s = key === c.key ? (dir === 'asc' ? 'ascending' : 'descending') : 'none';
      const inner = c.sort === false ? c.label : h('button', { type: 'button', class: 'l7-th' }, h('span', null, c.label), ic(key === c.key ? (dir === 'asc' ? 'arrow-up' : 'arrow-down') : 'sort', 'si'));
      const th = h('th', { scope: 'col', class: c.num ? 'n' : '', 'aria-sort': c.sort === false ? null : s }, inner);
      if (c.sort !== false) th.firstChild.addEventListener('click', () => { if (key === c.key) dir = dir === 'asc' ? 'desc' : 'asc'; else { key = c.key; dir = c.num ? 'desc' : 'asc'; } draw(); });
      return th;
    })));
    tbody.replaceChildren(...(sorted.length ? sorted.map(r => {
      const tr = h('tr', { class: onRow ? 'go' : '', tabindex: onRow ? '0' : null }, cols.map((c, i) => i === 0 ? h('th', { scope: 'row', title: String(cell(c, r)) }, h('span', null, cell(c, r))) : h('td', { class: (c.num ? 'n' : '') + (c.keep ? ' keep' : ''), 'data-label': c.label }, cell(c, r))));
      if (onRow) { tr.addEventListener('click', () => onRow(r, tr)); tr.addEventListener('keydown', e => { if (e.key === 'Enter') onRow(r, tr); }); }
      return tr;
    }) : [h('tr', null, h('td', { colspan: String(cols.length), class: 'l7-tbl-empty' }, empty))]));
    if (tfoot) tfoot.replaceChildren(h('tr', null, cols.map((c, i) => i === 0 ? h('th', { scope: 'row' }, total[c.key] ?? 'Total') : h('td', { class: (c.num ? 'n' : '') + (c.keep ? ' keep' : ''), 'data-label': c.label }, total[c.key] == null ? '' : cell(c, total)))));
  };
  draw();
  if (caption) table.append(h('caption', null, caption));
  table.append(thead, tbody); if (tfoot) table.append(tfoot);
  wrap.append(table);
  return wrap;
}

/* ---------- more charts, all on the one tooltip ---------- */
const tipAt = (el, parts) => { const r = el.getBoundingClientRect(); showTip(r.left + r.width / 2, r.top, parts); };
function hoverTip(el, parts) {
  el.addEventListener('pointerenter', () => tipAt(el, typeof parts === 'function' ? parts() : parts));
  el.addEventListener('pointerleave', hideTip);
  el.addEventListener('focus', () => tipAt(el, typeof parts === 'function' ? parts() : parts));
  el.addEventListener('blur', hideTip);
}
/** A line in a card: this period solid, the last one dashed, crosshair and tooltip (the hero line in card ink). */
export function lineChart(opts = {}) { return h('div', { class: 'l7-linec' }, heroLine(opts)); }
/** A split bar: one total split into parts, colored by channel (never by rank). parts: [{ label, value, color, tip }]. */
export function stackBar({ parts = [], fmt = v => String(v), label = 'Split' } = {}) {
  const sum = parts.reduce((a, p) => a + (+p.value || 0), 0) || 1;
  const bar = h('div', { class: 'l7-split', role: 'img', 'aria-label': label + ': ' + parts.map(p => p.label + ' ' + fmt(p.value)).join(', ') });
  parts.forEach(p => { const b = h('button', { type: 'button', class: 'l7-split-s', style: `flex:${(+p.value || 0) / sum};background:${p.color}`, 'aria-label': p.label + ', ' + fmt(p.value) }); hoverTip(b, p.tip || { t: p.label, v: fmt(p.value), s: Math.round(((+p.value || 0) / sum) * 100) + '% of the total' }); bar.append(b); });
  const key = h('div', { class: 'l7-key' }, parts.map(p => h('span', null, h('i', { style: `background:${p.color}` }), p.label, h('b', null, Math.round(((+p.value || 0) / sum) * 100) + '%'))));
  return h('div', { class: 'l7-splitw' }, well('l7-split-well', bar), key);
}
/** A donut for a part of a whole (five slices at most; more is a table). parts as for stackBar, center: { v, l }. */
export function donut({ parts = [], fmt = v => String(v), center, label = 'Share' } = {}) {
  const sum = parts.reduce((a, p) => a + (+p.value || 0), 0) || 1;
  const R = 42, C = 2 * Math.PI * R, gap = parts.length > 1 ? 1.6 : 0;
  let at = 0;
  const svg = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="trk" cx="50" cy="50" r="${R}"/>${parts.map((p, i) => { const len = Math.max(0, ((+p.value || 0) / sum) * C - gap); const s = `<circle class="sl" data-i="${i}" cx="50" cy="50" r="${R}" stroke="${p.color}" stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-at).toFixed(2)}"/>`; at += ((+p.value || 0) / sum) * C; return s; }).join('')}</svg>`;
  const ring = h('div', { class: 'l7-donut', role: 'img', 'aria-label': label + ': ' + parts.map(p => p.label + ' ' + fmt(p.value)).join(', '), html: svg });
  if (center) ring.append(h('div', { class: 'l7-donut-c' }, h('b', null, center.v), h('span', null, center.l)));
  ring.querySelectorAll('.sl').forEach(c => { const p = parts[+c.dataset.i]; c.addEventListener('pointermove', e => { ring.classList.add('hov'); c.classList.add('hot'); showTip(e.clientX, e.clientY - 6, p.tip || { t: p.label, v: fmt(p.value), s: Math.round(((+p.value || 0) / sum) * 100) + '% of the total' }); }); c.addEventListener('pointerleave', () => { ring.classList.remove('hov'); c.classList.remove('hot'); hideTip(); }); });
  const key = h('div', { class: 'l7-key col' }, parts.map(p => { const k = h('button', { type: 'button' }, h('i', { style: `background:${p.color}` }), p.label, h('b', null, fmt(p.value))); hoverTip(k, p.tip || { t: p.label, v: fmt(p.value), s: Math.round(((+p.value || 0) / sum) * 100) + '% of the total' }); return k; }));
  return h('div', { class: 'l7-donutw' }, ring, key);
}
/** A funnel: steps from the first, each bar as wide as its share of the first, the step rate beside it.
    The biggest drop is named in words (never a fourth color). */
export function funnel({ steps = [], fmt = v => String(v) } = {}) {
  const first = +steps[0]?.value || 1;
  let worst = -1, worstRate = 2;
  steps.forEach((s, i) => { if (i) { const r = (+s.value || 0) / (+steps[i - 1].value || 1); if (r < worstRate) { worstRate = r; worst = i; } } });
  const list = h('ol', { class: 'l7-fun' }, steps.map((s, i) => {
    const pctOfFirst = ((+s.value || 0) / first) * 100, rate = i ? ((+s.value || 0) / (+steps[i - 1].value || 1)) * 100 : null;
    const row = h('li', { tabindex: '0' },
      h('div', { class: 'l7-fun-h' }, h('span', null, s.label), h('b', null, fmt(s.value))),
      well('l7-fun-t', h('i', { class: i === worst ? 'drop' : '', style: `width:${Math.max(1.5, pctOfFirst).toFixed(2)}%` })),
      h('div', { class: 'l7-fun-r' }, rate == null ? 'Start' : rate.toFixed(1) + '% of the step before', i === worst ? h('em', null, 'Biggest drop') : null));
    hoverTip(row, { t: s.label, v: fmt(s.value), s: rate == null ? 'Where the funnel starts' : rate.toFixed(1) + '% of ' + steps[i - 1].label.toLowerCase() + ', ' + pctOfFirst.toFixed(1) + '% of the start' });
    return row;
  }));
  return list;
}
/** A heatmap: three steps plus grey (calm, busy at ember 40%, peak at ember). A missing cell is a dashed ring.
    rows / cols: labels; cells[r][c]: a number or null; tip(r, c, v) -> { t, v, s }. */
export function heatmap({ rows = [], cols = [], cells = [], fmt = v => String(v), tip, label = 'Heatmap' } = {}) {
  const vals = cells.flat().filter(v => v != null).sort((a, b) => a - b);
  const q = f => vals[Math.min(vals.length - 1, Math.floor(f * vals.length))] ?? 0;
  const busy = q(.6), peak = q(.9);
  const grid = h('div', { class: 'l7-heat', role: 'table', 'aria-label': label, style: `grid-template-columns:auto repeat(${cols.length},minmax(0,1fr))` });
  grid.append(h('span', { role: 'columnheader', class: 'hx' }), ...cols.map(c => h('span', { role: 'columnheader', class: 'hx' }, c)));
  rows.forEach((r, ri) => {
    grid.append(h('span', { role: 'rowheader', class: 'hy' }, r));
    cols.forEach((c, ci) => {
      const v = cells[ri]?.[ci];
      const step = v == null ? 'gap' : v >= peak ? 'peak' : v >= busy ? 'busy' : 'calm';
      const b = h('button', { type: 'button', role: 'cell', class: 'hc ' + step, 'aria-label': r + ' ' + c + ': ' + (v == null ? 'no data' : fmt(v)) });
      hoverTip(b, () => (tip ? tip(ri, ci, v) : { t: r + ' ' + c, v: v == null ? 'No data' : fmt(v) }));
      grid.append(b);
    });
  });
  const key = h('div', { class: 'l7-key' }, h('span', null, h('i', { class: 'hk calm' }), 'Calm'), h('span', null, h('i', { class: 'hk busy' }), 'Busy'), h('span', null, h('i', { class: 'hk peak' }), 'Peak'), h('span', null, h('i', { class: 'hk gap' }), 'No data'));
  return h('div', { class: 'l7-heatw' }, grid, key);
}
/** A sparkline: a small trend with the last point marked; hover any point for the tooltip. points: [{ label, value }]. */
export function spark({ points = [], fmt = v => String(v), label = 'Trend', w = 120, ht = 36 } = {}) {
  const n = points.length, vs = points.map(p => +p.value || 0), lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || 1;
  const X = i => (n <= 1 ? w / 2 : (i / (n - 1)) * (w - 4) + 2), Y = v => ht - 3 - ((v - lo) / span) * (ht - 6);
  const d = vs.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join(' ');
  const el = h('div', { class: 'l7-spark', role: 'img', 'aria-label': label + ', last ' + fmt(vs[n - 1]), html: `<svg viewBox="0 0 ${w} ${ht}" width="${w}" height="${ht}" aria-hidden="true"><path d="${d}"/><circle cx="${X(n - 1)}" cy="${Y(vs[n - 1])}" r="3"/></svg>` });
  el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); const i = Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1)))); showTip(r.left + (X(i) / w) * r.width, r.top + (Y(vs[i]) / ht) * r.height, { t: points[i].label, v: fmt(vs[i]) }); });
  el.addEventListener('pointerleave', hideTip);
  return el;
}

/* ---------- states (DESIGN 5e) ---------- */
/** Relative near now, absolute further back; the exact time goes in title. */
export function relTime(when, now = Date.now()) {
  const t = new Date(when).getTime(), m = Math.round((now - t) / 60000);
  if (!isFinite(m)) return '';
  if (m < 1) return 'just now'; if (m < 60) return m + ' min ago';
  const hr = Math.round(m / 60); if (hr < 24) return hr + (hr === 1 ? ' hour ago' : ' hours ago');
  return new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
export function staleTag(when, { now } = {}) {
  return h('span', { class: 'l7-stale', title: new Date(when).toLocaleString('en-US') }, ic('clock'), 'Updated ' + relTime(when, now));
}
/** A card's state: kind = empty | filtered | error | noaccess | stale. Says what happened and what to do. */
export function stateBox({ kind = 'empty', title, text, action, onAction } = {}) {
  const icons = { empty: 'empty', filtered: 'filter', error: 'alert', noaccess: 'lock', stale: 'clock' };
  const b = action ? btn(action, { kind: kind === 'error' ? 'yes' : '', icon: kind === 'error' ? 'refresh' : null, onClick: onAction }) : null;
  return h('div', { class: 'l7-sbox ' + kind, role: kind === 'error' ? 'alert' : null }, h('span', { class: 'l7-sbox-i', 'aria-hidden': 'true' }, ic(icons[kind] || 'empty')), h('div', null, h('h3', null, title), text ? h('p', null, text) : null, b));
}
/** A skeleton shaped like the card: 'bars' | 'tiles' | 'rows' | 'line'. Shimmer holds still under reduced motion. */
export function skeleton7(shape = 'bars', { n } = {}) {
  const box = h('div', { class: 'l7-skel ' + shape, 'aria-busy': 'true', 'aria-label': 'Loading' });
  if (shape === 'bars') box.append(...Array.from({ length: n || 14 }, (_, i) => h('i', { style: `height:${30 + ((i * 37) % 60)}%` })));
  else if (shape === 'tiles') box.append(...Array.from({ length: n || 4 }, () => h('i')));
  else if (shape === 'rows') box.append(...Array.from({ length: n || 5 }, () => h('i')));
  else box.append(h('i'));
  return box;
}
/** Show a skeleton only if the wait passes 300ms, then swap in what the promise draws. draw(result) -> node. */
export function loading7(host, promise, draw, shape = 'bars') {
  const t = setTimeout(() => host.replaceChildren(skeleton7(shape)), 300);
  return promise.then(r => { clearTimeout(t); host.replaceChildren(draw(r)); }, e => { clearTimeout(t); host.replaceChildren(stateBox({ kind: 'error', title: 'This did not load', text: String(e && e.message || e), action: 'Retry' })); });
}

/* ---------- toast (DESIGN 5f) ---------- */
let TOASTS = null;
/** A toast from its edge: 4s or more (longer for long text, paused while the pointer is on it), role=status, Undo, swipe away. */
export function toast7({ text, undo, ms } = {}) {
  if (!TOASTS) { TOASTS = h('div', { class: 'l7-toasts l7', role: 'status', 'aria-live': 'polite' }); document.body.append(TOASTS); }
  const life = Math.max(4000, ms || 0, 2500 + String(text).length * 60);
  const t = h('div', { class: 'l7-toast' }, ic('check'), h('span', null, text));
  let timer, left = life, t0;
  const close = () => { clearTimeout(timer); t.classList.add('out'); setTimeout(() => t.remove(), 182); };
  if (undo) t.append(btn('Undo', { kind: 'quiet', onClick: () => { undo(); close(); } }));
  t.append(h('button', { type: 'button', class: 'l7-toast-x', 'aria-label': 'Dismiss', onclick: close }, ic('close')));
  const run = () => { t0 = Date.now(); timer = setTimeout(close, left); };
  t.addEventListener('pointerenter', () => { clearTimeout(timer); left -= Date.now() - t0; });
  t.addEventListener('pointerleave', run);
  let x0 = null;
  t.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; x0 = e.clientX; t.setPointerCapture(e.pointerId); t.style.transition = 'none'; });
  t.addEventListener('pointermove', e => { if (x0 != null) t.style.transform = `translateX(${e.clientX - x0}px)`; });
  t.addEventListener('pointerup', e => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; t.style.transition = ''; if (Math.abs(dx) > 80) close(); else t.style.transform = ''; });
  modeFrom(document.activeElement, t);
  TOASTS.append(t);
  requestAnimationFrame(() => t.classList.add('on'));
  run();
  return { close };
}

/* ---------- date range ---------- */
export const RANGES = [
  { id: 'today', label: 'Today' }, { id: 'yesterday', label: 'Yesterday' }, { id: '7d', label: 'Last 7 days' }, { id: '30d', label: 'Last 30 days' },
  { id: 'mtd', label: 'Month to date' }, { id: 'lm', label: 'Last month' }, { id: '90d', label: 'Last 90 days', note: 'Bars by week' }, { id: 'ytd', label: 'Year to date', note: 'Bars by month' },
];
/** The date range pick list, from the date chip. value: a RANGES id; onPick(id). custom: false shows Custom range as soon. */
export function dateMenu(anchor, { value = '30d', onPick, onCustom, compare, today, first } = {}) {
  menu(anchor, { title: 'Date range', note: compare ? 'Compared with ' + compare : null,
    items: [...RANGES.map(r => ({ label: r.label, note: r.note, checked: r.id === value, onPick: () => onPick && onPick(r.id) })),
      { label: 'Custom range', note: 'Pick a start and an end', checked: value === 'custom', onPick: () => customRange({ today, first, onApply: (a, b) => { onCustom ? onCustom(a, b) : onPick && onPick('custom', a, b); } }) }] });
}
/** Custom range: two dates in a sheet, checked when a field is left and on Apply. today / first: 'YYYY-MM-DD' limits. */
export function customRange({ from = '', to = '', today, first, onApply } = {}) {
  const max = today || new Date().toISOString().slice(0, 10);
  const a = field({ label: 'From', type: 'date', value: from, max, min: first, required: true });
  const b = field({ label: 'To', type: 'date', value: to || max, max, min: first, required: true });
  const check = () => {
    const x = a.input.value, y = b.input.value;
    a.setError(!x ? 'Pick a start date.' : first && x < first ? 'Data starts ' + first + '.' : '');
    b.setError(!y ? 'Pick an end date.' : y > max ? 'The end cannot be after today.' : x && y < x ? 'The end is before the start.' : '');
    return !a.error() && !b.error();
  };
  const apply = btn('Use this range', { kind: 'yes', onClick: () => { if (check()) { s.close(); onApply && onApply(a.input.value, b.input.value); } } });
  const s = sheet7({ title: 'Custom range', body: h('div', { class: 'l7-form' }, h('p', null, 'Compared with the same number of days before it.'), a.el, b.el, h('div', { class: 'l7-sh-acts' }, apply, btn('Cancel', { kind: 'quiet', onClick: () => s.close() }))) });
  return s;
}

/* ---------- forms ---------- */
let FID = 0;
/** A labeled field (DESIGN 5f): the label above, never a placeholder as the label, a hint, checked when the field is
    left (validate(value) returns an error sentence or ''). type: text, number, date, email or 'select' with options. */
export function field({ label, type = 'text', value = '', hint, options = [], disabled = false, why, validate, required = false, min, max, placeholder, onInput } = {}) {
  const id = 'l7f' + (++FID), hid = id + '-h', eid = id + '-e';
  const input = type === 'select'
    ? h('select', { id, class: 'l7-in', disabled: disabled ? '' : null, 'aria-describedby': hid + ' ' + eid }, options.map(o => { const op = h('option', { value: o.value ?? o }, o.label ?? o); if ((o.value ?? o) === value) op.selected = true; return op; }))
    : h('input', { id, class: 'l7-in', type, value: value ?? '', disabled: disabled ? '' : null, min, max, placeholder, required: required ? '' : null, 'aria-describedby': hid + ' ' + eid, inputmode: type === 'number' ? 'decimal' : null });
  const err = h('span', { class: 'l7-err', id: eid, role: 'alert' });
  const el = h('div', { class: 'l7-field' + (disabled ? ' off' : '') }, h('label', { for: id }, label), type === 'select' ? h('span', { class: 'l7-sel' }, input, ic('chevron')) : input,
    h('span', { class: 'l7-hint', id: hid }, disabled && why ? why : hint || ''), err);
  let msg = '';
  const setError = m => { msg = m || ''; err.textContent = msg; el.classList.toggle('bad', !!msg); input.setAttribute('aria-invalid', msg ? 'true' : 'false'); };
  const run = () => setError(validate ? validate(input.value) : required && !input.value ? label + ' is needed.' : '');
  input.addEventListener('blur', run);
  input.addEventListener('input', () => { if (msg) run(); onInput && onInput(input.value); });
  return { el, input, setError, error: () => msg, check: () => { run(); return !msg; } };
}

/* ---------- table view ---------- */
/** Every chart has a table view (DESIGN 5g): a Chart / Table switch above it, the table built only when asked for.
    table: { cols, rows, total } for table7 (compact rows). */
export function withTable(chart, table, { label = 'Show as' } = {}) {
  const box = h('div', { class: 'l7-view' });
  let tbl = null;
  const sw = seg({ items: ['Chart', 'Table'], value: 'Chart', label, onChange: v => {
    if (v === 'Table') { if (!tbl) { const cols = table.cols.some(c => c.keep) ? table.cols : (() => { let k = 0; return table.cols.map(c => (c.num && k++ < 2 ? { ...c, keep: true } : c)); })(); tbl = table7({ density: 'compact', ...table, cols }); } box.replaceChildren(tbl); } else box.replaceChildren(chart);
  } });
  box.append(chart);
  return h('div', { class: 'l7-withtbl' }, h('div', { class: 'l7-view-sw' }, sw), box);
}

/* ---------- several lines, one per channel ---------- */
/** One line per channel, colored by the channel (never by rank), one y-axis, a legend, one crosshair whose tooltip
    lists every channel at that day. series: [{ label, color, values: [numbers] }]; labels: x labels. */
export function channelLines({ series = [], labels = [], fmt = v => String(v), axis, label = 'Sales by channel', height = 240 } = {}) {
  const n = labels.length, ax = axis || fmt;
  const top = niceTop(Math.max(1, ...series.flatMap(s => s.values.map(v => +v || 0))));
  const X = i => (n <= 1 ? 50 : (i / (n - 1)) * 100), Y = v => 100 - ((+v || 0) / top) * 100;
  const svg = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${series.map(s => `<path class="ml" stroke="${s.color}" d="${s.values.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(2) + ' ' + Y(v).toFixed(2)).join(' ')}"/>`).join('')}</svg>`;
  const box = h('div', { class: 'l7-hsv l7-mlv', tabindex: '0', role: 'img', 'aria-label': label + ': ' + series.map(s => s.label + ' ' + fmt(s.values.reduce((a, v) => a + (+v || 0), 0))).join(', '), html: svg });
  box.prepend(h('div', { class: 'l7-hgrid', 'aria-hidden': 'true' }, [1, 0.5, 0].map(f => h('i', { class: f === 0 ? 'base' : '', style: `top:${(100 - f * 100).toFixed(1)}%` }, h('span', null, ax(top * f))))));
  const xl = h('i', { class: 'xl' }); box.append(xl);
  const dots = series.map(s => { const d = h('i', { class: 'xd md', style: `background:${s.color}` }); box.append(d); return d; });
  let k = -1;
  const show = i => {
    if (i < 0) { box.classList.remove('on'); hideTip(); k = -1; return; }
    k = i; const r = box.getBoundingClientRect(), x = (X(i) / 100) * r.width;
    xl.style.transform = `translateX(${x}px)`;
    series.forEach((s, j) => { dots[j].style.transform = `translate(${x}px, ${(Y(s.values[i]) / 100) * r.height}px)`; });
    box.classList.add('on');
    const ys = Math.min(...series.map(s => Y(s.values[i])));
    showTip(r.left + x, r.top + (ys / 100) * r.height, { t: labels[i], v: series.map(s => s.label + ' ' + fmt(s.values[i])).join(', ') });
  };
  const at = cx => { const r = box.getBoundingClientRect(); return Math.round(Math.max(0, Math.min(1, (cx - r.left) / r.width)) * (n - 1)); };
  box.addEventListener('pointermove', e => show(at(e.clientX)));
  box.addEventListener('pointerdown', e => show(at(e.clientX)));
  box.addEventListener('pointerleave', () => show(-1));
  box.addEventListener('blur', () => show(-1));
  box.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { show(Math.min(n - 1, k + 1)); e.preventDefault(); } else if (e.key === 'ArrowLeft') { show(Math.max(0, k < 0 ? n - 1 : k - 1)); e.preventDefault(); } else if (e.key === 'Escape') show(-1); });
  const key = h('div', { class: 'l7-key' }, series.map(s => h('span', null, h('i', { style: `background:${s.color}` }), s.label)));
  const wrap = h('div', { class: 'l7-linec l7-mline', style: `height:${height}px` }, key, box, h('div', { class: 'l7-hsx', 'aria-hidden': 'true' }, h('span', null, labels[0] || ''), h('span', null, labels[n - 1] || '')));
  return wrap;
}

/* ---------- states by address ---------- */
export const STATES = ['empty', 'filtered', 'loading', 'stale', 'error', 'noaccess'];
/** The state a card should show for review (?state=empty), or null. */
export function stateParam() { try { const v = new URLSearchParams(location.search).get('state'); return STATES.includes(v) ? v : null; } catch { return null; } }
/** draw(): the card body. states: { empty: node, ... }. With ?state=X in the address the card shows that state instead. */
export function byState(draw, states = {}) { const s = stateParam(); return s && states[s] ? (typeof states[s] === 'function' ? states[s]() : states[s]) : draw(); }
