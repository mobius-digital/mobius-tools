/* The one chart hover tooltip of the new look (v7, look.js isV7). Cole, Dec 2: the old chart tooltips felt clunky
   (a delay, a jump, a box over the dot, odd spots, and some stayed stuck after the mouse left). This is the one
   replacement every new-look chart uses; the old look keeps its own wiring untouched.

   What it does
     - One small calm box (Triple Whale's white box): the bucket's name ("Nov 27 (Fri)", "Week of Nov 24", "3 PM"),
       then one row per series: a swatch, the name, the value, and the change against the compare period. Text wears
       the text tokens, never the series color; the swatch alone carries identity.
     - A vertical guide and a highlighted dot snap to the nearest bucket. The box sits BESIDE the point: right of the
       guide and above the dot, flipping left or below near the chart's edges, and never past the viewport (it is
       position: fixed on <body>, so no card's overflow can clip it).
     - It shows at once (no open delay) and glides between buckets: a 140ms ease-out on transform and opacity only.
       The first show, keyboard moves and reduced motion never glide.
     - It always goes away: pointerleave, a document-level check that the pointer is still over the chart (catches a
       fast or diagonal exit that skipped the last pointermove, and a chart redrawn under the pointer), scroll,
       window blur, a tab switch, Escape, pointercancel, a route change. Touch: a tap shows it, a tap outside hides it.
     - No requestAnimationFrame anywhere (a hidden pane does not run rAF): every update is synchronous.

   API (one shared box for the whole app, one guide and dot per chart)
     chartHover(wrap, target, o)   bucket charts. wrap: the focusable box; target: the svg (or box) the pointer reads.
         o.n            the bucket count
         o.xAt(i)       the bucket's x as a share (0..1) of the target's width      (or o.xPx(i, rect) in px)
         o.yAt(i)       the highlighted dot's y as a share of the target's height    (or o.yPx(i, rect); null: no dot)
         o.plot         [top, bottom] shares of the target height the guide spans  (default [0, 1]; or o.plotPx(rect))
         o.pick(e)      optional hit test -> an index or null (marks with data-i); falls back to the nearest x
         o.content(i)   -> a model { title, rows: [{ name, value, sw, delta, compare }], notes: [] } or legacy html
         o.start        the bucket keyboard focus opens on (default the last)
         o.onMove(i)    the chart's own highlight (-1 when hidden)
         o.dotKind      the dot's ring color: 'data' (default), 'slate', 'part'
       -> { show(i, opts), hide(), at() }
     tipAt(wrap, content, { x, y })   free-form marks (the overlap circles, flow bands) at a viewport point;
                                      hideFor(wrap) hides it.
     markHover(el, content)           one mark (a heatmap cell, a stack segment, a bullet): the box beside its rect.
     Pure parts for tests: nearestIndex, placeTip, tipTitle, withWeekday, deltaPct, deltaText, legacyModel. */

import { reduced } from '../motion.js';

export const GLIDE_MS = 140;
export const GAP = 12;
const EDGE = 8;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const ISO = /^(\d{4})-(\d{2})-(\d{2})/;
const fin = v => v != null && v !== '' && isFinite(+v);

/* ---------- pure parts (node tests) ---------- */

/** The bucket nearest a pointer at share f (0..1) of the width. xAt(i) -> share. */
export function nearestIndex(f, n, xAt) {
  let best = 0, bd = Infinity;
  for (let i = 0; i < n; i++) { const d = Math.abs(xAt(i) - f); if (d < bd) { bd = d; best = i; } }
  return n > 0 ? best : -1;
}

const dayOf = iso => { const m = ISO.exec(String(iso || '')); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null; };
/** The name of a bucket: a day 'Nov 27 (Fri)', a week 'Week of Nov 24', a month 'November 2026', an hour '3 PM'. */
export function tipTitle(key, grain = 'day') {
  if (grain === 'hour') { const hr = +key; return fin(hr) ? (hr % 12 || 12) + (hr < 12 ? ' AM' : ' PM') : String(key ?? ''); }
  const d = dayOf(key);
  if (!d) return String(key ?? '');
  if (grain === 'month') return MONTH[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
  const short = MON[d.getUTCMonth()] + ' ' + d.getUTCDate();
  if (grain === 'week') return 'Week of ' + short;
  return short + ' (' + DOW[d.getUTCDay()] + ')';
}
/** A day label that starts with the short date ('Nov 27', 'Nov 27 so far') gets the weekday: 'Nov 27 (Fri) so far';
    'Fri, Nov 27' turns into 'Nov 27 (Fri)'. Anything else (a week, an hour, a label that already names the weekday) is kept as it is. */
export function withWeekday(label, iso) {
  const d = dayOf(iso), s = String(label ?? '');
  /* the app's other day form 'Sat, Nov 28' reads the same way: 'Nov 28 (Sat)' */
  const lead = /^(Sun|Mon|Tue|Wed|Thu|Fri|Sat),? ((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{1,2})(?!\d)(.*)$/.exec(s);
  if (lead) return lead[2] + ' (' + lead[1] + ')' + lead[3];
  if (!d || /^Week of /.test(s) || /\((Sun|Mon|Tue|Wed|Thu|Fri|Sat)\)/.test(s) || /^(Sun|Mon|Tue|Wed|Thu|Fri|Sat)/.test(s)) return s;
  const short = MON[d.getUTCMonth()] + ' ' + d.getUTCDate();
  if (!s) return tipTitle(iso, 'day');
  return s.startsWith(short) && !/^\d/.test(s.slice(short.length)) ? short + ' (' + DOW[d.getUTCDay()] + ')' + s.slice(short.length) : s;
}
/** The change from prev to cur as a share, or null when either is missing or prev is 0. */
export function deltaPct(cur, prev) {
  if (!fin(cur) || !fin(prev) || +prev === 0) return null;
  return (+cur - +prev) / Math.abs(+prev);
}
/** '+12%', '−5%', '0%'; under 1% reads '+0.4%'. */
export function deltaText(d) {
  if (d == null || !isFinite(d)) return '';
  const a = Math.abs(d) * 100;
  const n = a === 0 ? '0' : a < 1 ? a.toFixed(1) : a < 1000 ? String(Math.round(a)) : Math.round(a).toLocaleString('en-US');
  return (d > 0 ? '+' : d < 0 ? '−' : '') + n + '%';
}

/** Where the box goes. x: the guide's x, y: the dot's y (viewport px); w, h: the box; chart and bounds: rects
    ({ left, right, top, bottom }). The box sits right of the guide and above the dot; it flips left when the right
    side would cross the chart (or the bounds), below when there is no room above, and is clamped inside the bounds.
    mid: true puts the box beside a mark instead (vertically centered on y, never above or below it), and xl is the
    mark's left edge for the left side (x its right edge), so the box never sits inside a tall mark.
    -> { left, top, side: 'right' | 'left', below } */
export function placeTip({ x, xl = x, y, w, h, chart, bounds, gap = GAP, mid = false }) {
  const B = bounds, C = chart || bounds;
  const fitsR = lim => x + gap + w <= lim, fitsL = lim => xl - gap - w >= lim;
  let side;
  if (fitsR(Math.min(C.right, B.right))) side = 'right';
  else if (fitsL(Math.max(C.left, B.left))) side = 'left';
  else if (fitsR(B.right)) side = 'right';
  else if (fitsL(B.left)) side = 'left';
  else side = B.right - x >= xl - B.left ? 'right' : 'left';
  let left = side === 'right' ? x + gap : xl - gap - w;
  left = Math.max(B.left, Math.min(B.right - w, left));
  if (mid) return { left: Math.round(left), top: Math.round(Math.max(B.top, Math.min(B.bottom - h, y - h / 2))), side, below: false };
  const up = y - gap - h, down = y + gap;
  let below;
  if (up >= Math.max(C.top, B.top)) below = false;
  else if (down + h <= Math.min(C.bottom, B.bottom)) below = true;
  else if (up >= B.top) below = false;
  else below = down + h <= B.bottom;
  let top = below ? down : up;
  top = Math.max(B.top, Math.min(B.bottom - h, top));
  return { left: Math.round(left), top: Math.round(top), side, below };
}

/** The old .t1 / .t2 / .t3 tooltip html as a model: .t1 the title, .t2 the lead value (named o.name), each
    span + b pair in .t3 a row, a lone span a note. */
export function legacyModel(html, o = {}) {
  if (typeof document === 'undefined' || !document.createElement) return { title: '', rows: [], notes: [String(html || '')] };
  const box = document.createElement('div');
  box.innerHTML = String(html || '');
  const q = s => (box.querySelector ? box.querySelector(s) : null);
  const t1 = q('.t1'), t2 = q('.t2');
  const rows = [], notes = [];
  if (t2) rows.push({ name: o.name || '', value: t2.textContent.trim(), sw: o.sw || 'bar' });
  (box.querySelectorAll ? [...box.querySelectorAll('.t3')] : []).forEach(t3 => {
    const kids = [...t3.children];
    for (let k = 0; k < kids.length; k++) {
      const a = kids[k], b = kids[k + 1];
      if (a.tagName === 'SPAN' && b && b.tagName === 'B') {
        const name = a.textContent.trim();
        rows.push({ name, value: b.textContent.trim(), sw: /compare|last|before|previous|prior|same day|dashed/i.test(name) ? 'dash' : /mer|roas|ratio/i.test(name) ? 'line' : null });
        k++;
      } else if (a.textContent.trim()) notes.push(a.textContent.trim());
    }
  });
  if (!t1 && !t2 && !rows.length) notes.push(box.textContent.trim());
  return { title: t1 ? t1.textContent.trim() : '', rows, notes };
}
/** The kit tooltip's content (text, nodes or an array of them; the first <b> is the title) as a model. */
export function nodesModel(content) {
  const list = (Array.isArray(content) ? content : [content]).filter(c => c != null && c !== false && c !== '');
  const text = c => (typeof c === 'string' || typeof c === 'number' ? String(c) : (c && c.textContent) || '');
  let title = '';
  const notes = [];
  list.forEach((c, k) => {
    const t = text(c).trim();
    if (!t) return;
    if (!title && k === 0 && (typeof c === 'string' ? list.length > 1 : c.tagName === 'B')) title = t;
    else t.split('\n').forEach(l => l.trim() && notes.push(l.trim()));
  });
  return { title, rows: [], notes };
}

/* ---------- the one box ---------- */

const T = { el: null, ctl: null, on: false, wired: false, px: null, py: null, ptype: '' };
const doc = () => (typeof document !== 'undefined' ? document : null);
const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = String(text); return e; };

function tipEl() {
  if (T.el) return T.el;
  const el = mk('div', 'vtip');
  el.id = 'v7-tip'; el.setAttribute('role', 'tooltip'); el.setAttribute('aria-hidden', 'true');
  document.body.append(el);
  T.el = el;
  wireGlobal();
  return el;
}

/** Hide the box now (any chart). */
export function hideTip() { hideNow(); }
function hideNow() {
  const c = T.ctl;
  T.ctl = null;
  if (c && c._off) c._off();
  if (!T.on || !T.el) { T.on = false; return; }
  T.on = false;
  T.el.classList.remove('on');
  T.el.setAttribute('aria-hidden', 'true');
  if (MO) { MO.disconnect(); MO = null; }
}

/* is the pointer at (x, y) still over the owner's target? A 1px slack keeps the edge pixel inside. */
const inside = (ctl, x, y) => {
  if (!ctl || !ctl.target || !ctl.target.isConnected) return false;
  const r = ctl.target.getBoundingClientRect();
  return x >= r.left - 1 && x <= r.right + 1 && y >= r.top - 1 && y <= r.bottom + 1;
};

function wireGlobal() {
  if (T.wired || typeof addEventListener !== 'function') return;
  T.wired = true;
  const d = document;
  const hideTip = () => { if (!pinned()) hideNow(); };
  const opts = { capture: true, passive: true };
  /* the safety net: every pointer move or over anywhere checks the pointer is still over the owner chart */
  const check = e => {
    T.px = e.clientX; T.py = e.clientY; T.ptype = e.pointerType || '';
    if (!T.on || !T.ctl) return;
    if (!T.ctl.wrap.isConnected) return hideTip();
    if (e.pointerType === 'touch') return;
    if (e.type === 'pointerover' && e.target && !T.ctl.wrap.contains(e.target) && !inside(T.ctl, e.clientX, e.clientY)) return hideTip();
    if (!inside(T.ctl, e.clientX, e.clientY) && !(T.ctl.kbd && T.ctl.wrap.contains(d.activeElement))) hideTip();
  };
  d.addEventListener('pointermove', check, opts);
  d.addEventListener('pointerover', check, opts);
  /* a tap or click anywhere outside the chart hides it */
  d.addEventListener('pointerdown', e => { if (T.on && T.ctl && !(e.target && T.ctl.wrap.contains(e.target))) hideTip(); }, opts);
  d.addEventListener('pointercancel', () => { if (T.on) hideTip(); }, opts);
  /* the pointer left the window (no element gets the last move) */
  d.addEventListener('pointerout', e => { if (T.on && !e.relatedTarget && e.pointerType !== 'touch') hideTip(); }, opts);
  /* only a scroll that moves the chart hides it (the page or a box around it); a ticker or carousel elsewhere that
     scrolls by itself must not keep killing the box */
  d.addEventListener('scroll', e => { if (!T.on || !T.ctl) return; const s = e.target; if (!s || s === d || s === d.documentElement || s === d.body || (s.contains && s.contains(T.ctl.wrap))) hideTip(); }, opts);
  d.addEventListener('visibilitychange', () => hideTip());
  d.addEventListener('keydown', e => { if (e.key === 'Escape' && T.on) hideTip(); }, true);
  addEventListener('blur', () => hideTip());
  addEventListener('resize', () => { if (T.on) hideTip(); });
  addEventListener('hashchange', () => hideTip());
}

function swatch(kind, from) {
  const i = mk('i', 'vtip-sw');
  i.setAttribute('aria-hidden', 'true');
  /* a color the chart scopes to itself (var(--cv-o2) on .cv) is read off the chart: the box lives on <body> */
  const v = kind && /^var\((--[\w-]+)\)$/.exec(kind);
  if (v && from) { try { const c = getComputedStyle(from).getPropertyValue(v[1]).trim(); if (c) kind = c; } catch {} }
  if (kind && /^(#|rgb|hsl|var\()/.test(kind)) { i.classList.add('k-bar'); i.style.background = kind; }
  else i.classList.add('k-' + (kind || 'none'));
  return i;
}
/** Draw a model into the box (textContent only: names come from data). */
export function renderModel(el, m, from) {
  el.replaceChildren();
  if (m.title) el.append(mk('div', 'vtip-t', withWeekday(m.title)));
  const rows = (m.rows || []).filter(Boolean);
  if (rows.length) {
    const g = mk('div', 'vtip-g');
    const four = rows.some(r => r.delta != null || r.compare);
    if (four) g.classList.add('four');
    rows.forEach(r => {
      g.append(swatch(r.sw, from));
      g.append(mk('span', 'vtip-n', r.name || ''));
      g.append(mk('b', 'vtip-v', r.value == null || r.value === '' ? 'No data' : r.value));
      if (four) g.append(mk('span', 'vtip-d', r.delta != null ? deltaText(r.delta) : r.compare ? 'vs ' + r.compare : ''));
    });
    el.append(g);
  }
  (m.notes || []).filter(Boolean).forEach(n => el.append(mk('div', 'vtip-x', n)));
}

const viewport = () => ({ left: EDGE, top: EDGE, right: (innerWidth || 0) - EDGE, bottom: (innerHeight || 0) - EDGE });
const still = () => { try { return reduced(); } catch { return false; } };

/** Show the box for ctl: model at anchor { x, y } (viewport px), chart rect for the flips. glide: move smoothly from
    where it was (same chart, already showing). */
function present(ctl, model, anchor, chartRect, { glide = true } = {}) {
  const el = tipEl();
  if (T.ctl && T.ctl !== ctl) { const prev = T.ctl; T.ctl = null; if (prev._off) prev._off(); }
  const was = T.on && T.ctl === ctl;
  T.ctl = ctl;
  renderModel(el, typeof model === 'string' ? legacyModel(model, ctl.legacy || {}) : model || { title: '', rows: [] }, ctl.wrap);
  const w = el.offsetWidth || 180, h = el.offsetHeight || 60;
  const p = placeTip({ x: anchor.x, xl: anchor.xl, y: anchor.y, mid: anchor.mid, w, h, chart: chartRect, bounds: viewport() });
  const snap = !was || !glide || still();
  el.classList.toggle('snap', snap);
  el.dataset.side = p.side; el.dataset.below = p.below ? '1' : '0';
  el.style.transform = `translate3d(${p.left}px, ${p.top}px, 0)`;
  if (snap) void el.offsetWidth; // commit the jump before the opacity fade, so a first show never slides in
  el.classList.add('on');
  el.setAttribute('aria-hidden', 'false');
  T.on = true;
  watchRedraw();
  return p;
}

/* a chart redrawn under a pointer that has not moved: the old drawing leaves the page, so its box goes with it (a
   redraw in the same box hands the reading to the new drawing, see chartHover). Watched only while the box shows. */
let MO = null;
function watchRedraw() {
  if (MO || typeof MutationObserver !== 'function' || typeof document === 'undefined') return;
  MO = new MutationObserver(() => { if (T.on && T.ctl && !(T.ctl.target && T.ctl.target.isConnected) && !pinned()) hideNow(); });
  MO.observe(document.body, { childList: true, subtree: true });
}

/* ---------- bucket charts ---------- */

/** chartHover(wrap, target, o): see the header. */
export function chartHover(wrap, target, o = {}) {
  const n = () => (typeof o.n === 'function' ? o.n() : o.n) || 0;
  let at = -1, guide = null, dot = null;
  const ctl = { wrap, target, kbd: false, legacy: o.legacy };
  /* a chart drawn again in the same box (a resize, a new read) takes over the reading: the old drawing's box goes,
     and the new drawing shows the same bucket again when the pointer is still over it (or the shot hook pinned it) */
  if (T.ctl && T.ctl.wrap === wrap) { if (T.on && T.ctl.at) wrap.__vrepin = T.ctl.at(); hideNow(); }
  const parts = () => {
    if (guide && guide.parentNode === wrap) return;
    try { if (getComputedStyle(wrap).position === 'static') wrap.style.position = 'relative'; } catch {}
    guide = mk('div', 'vtip-guide'); dot = mk('div', 'vtip-dot' + (o.dotKind ? ' k-' + o.dotKind : ''));
    guide.setAttribute('aria-hidden', 'true'); dot.setAttribute('aria-hidden', 'true');
    wrap.append(guide, dot);
  };
  const xIn = (i, r) => (o.xPx ? o.xPx(i, r) : (o.xAt ? o.xAt(i) : (i + 0.5) / Math.max(1, n())) * r.width);
  const yIn = (i, r) => { const v = o.yPx ? o.yPx(i, r) : o.yAt ? o.yAt(i) : null; return v == null || !isFinite(v) ? null : o.yPx ? v : v * r.height; };
  ctl.at = () => at;
  ctl._off = () => {
    at = -1; ctl.kbd = false;
    if (guide) { guide.classList.remove('on'); dot.classList.remove('on'); }
    if (o.onMove) o.onMove(-1);
  };
  const show = (i, { glide = true, py = null, kbd = false } = {}) => {
    const N = n(); if (!N) return;
    i = Math.max(0, Math.min(N - 1, i));
    const tr = target.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
    if (!tr.width) return;
    const same = T.on && T.ctl === ctl;
    at = i; ctl.kbd = kbd;
    parts();
    const plot = o.plotPx ? o.plotPx(tr).map(v => v / tr.height) : o.plot || [0, 1];
    const gx = xIn(i, tr), gy = yIn(i, tr);
    /* the guide and dot live inside wrap: a scaled box (a pop-up opening) draws them in its own px */
    const sx = wrap.offsetWidth ? wr.width / wrap.offsetWidth : 1, sy = wrap.offsetHeight ? wr.height / wrap.offsetHeight : 1;
    const lx = (tr.left - wr.left + gx) / (sx || 1), top = (tr.top - wr.top + plot[0] * tr.height) / (sy || 1), ht = ((plot[1] - plot[0]) * tr.height) / (sy || 1);
    const snap = !same || !glide || still();
    guide.classList.toggle('snap', snap); dot.classList.toggle('snap', snap);
    guide.style.height = Math.max(0, ht) + 'px';
    guide.style.transform = `translate3d(${Math.round(lx * 2) / 2}px, ${Math.round(top)}px, 0)`;
    guide.classList.add('on');
    if (gy != null) {
      dot.style.transform = `translate3d(${Math.round(lx * 2) / 2}px, ${Math.round((tr.top - wr.top + gy) / (sy || 1))}px, 0)`;
      dot.classList.add('on');
    } else dot.classList.remove('on');
    /* the box's anchor: the dot, or (no dot) the pointer's height inside the plot, or the plot's middle */
    const plotTop = tr.top + plot[0] * tr.height, plotBot = tr.top + plot[1] * tr.height;
    const ay = gy != null ? tr.top + gy : py != null ? Math.max(plotTop, Math.min(plotBot, py)) : (plotTop + plotBot) / 2;
    if (o.onMove) o.onMove(i);
    present(ctl, o.content(i), { x: tr.left + gx, y: ay }, { left: tr.left, right: tr.right, top: tr.top, bottom: tr.bottom }, { glide: !snap });
  };
  const hide = () => { if (T.ctl === ctl) hideTip(); else ctl._off(); };
  const indexAt = e => {
    if (o.pick) { const k = o.pick(e); if (k != null && k >= 0) return k; if (o.pickOnly) return null; }
    const r = target.getBoundingClientRect(); if (!r.width) return null;
    const N = n(), f = (e.clientX - r.left) / r.width;
    return nearestIndex(f, N, i => xIn(i, r) / r.width);
  };
  let py0 = null;
  const move = e => {
    const i = indexAt(e);
    if (i == null) return;
    const showing = T.on && T.ctl === ctl;
    /* the same bucket: place it again where the chart is now (a pop-up still sliding in, a page that moved), at the
       same height, so the box never drifts from its guide; a new bucket takes the pointer's height */
    if (!(showing && i === at)) py0 = e.clientY;
    show(i, { py: py0 });
  };
  /* listeners bind once per element: a chart that draws again into the same box (metric/v7.js sized) swaps the
     handlers below instead of stacking new ones */
  bindOnce(target, 'vt', {
    pointermove: move,
    pointerleave: e => { if (e.pointerType !== 'touch') hide(); },
    pointercancel: hide,
    /* touch: a tap reads the nearest bucket and keeps it until a tap elsewhere; a vertical pan still scrolls */
    pointerup: e => { if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return; const i = indexAt(e); if (i != null) { py0 = e.clientY; show(i, { glide: false, py: py0 }); } } });
  try { target.style.touchAction = 'pan-y'; } catch {}
  /* keyboard: focus opens on start, Left / Right / Home / End move without a glide (keyboard moves never animate) */
  bindOnce(wrap, 'vw', {
    focus: () => { let fv = false; try { fv = wrap.matches(':focus-visible'); } catch {} if (fv) show(at < 0 ? (o.start != null ? o.start : n() - 1) : at, { glide: false, kbd: true }); },
    blur: hide,
    keydown: e => {
      const N = n(), cur = at < 0 ? (o.start != null ? o.start : N - 1) : at;
      const j = e.key === 'ArrowRight' ? cur + 1 : e.key === 'ArrowLeft' ? cur - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? N - 1 : null;
      if (j == null) { if (e.key === 'Escape') hide(); return; }
      e.preventDefault(); show(j, { glide: false, kbd: true });
    } });
  const api = { show, hide, at: () => at, ctl, n };
  if (demoOn()) { REG.push(api); if (REG.length > 200) REG.shift(); }
  /* a redraw under a still pointer (or the shot hook's pin) reads the same bucket off the newest drawing */
  wrap.__vcur = api;
  if (wrap.__vrepin >= 0) setTimeout(() => {
    if (wrap.__vcur !== api) return;
    const k = wrap.__vrepin; wrap.__vrepin = -1;
    if (k >= 0 && (pinned() || (T.px != null && inside(ctl, T.px, T.py)))) show(k, { glide: false });
  }, 0);
  demoSoon();
  return api;
}

/* bindOnce(el, key, { type: handler }): the first call adds one listener per type; later calls only swap handlers */
function bindOnce(el, key, handlers) {
  const k = '__' + key;
  const had = !!el[k];
  el[k] = handlers;
  if (had) return;
  Object.keys(handlers).forEach(t => el.addEventListener(t, e => { const hs = el[k]; if (hs && hs[t]) hs[t](e); }));
}

/* ---------- the screenshot hook: ?hoverdemo=<n | last | .selector>&hoverat=<i | last> ----------
   Pins one new-look chart's tooltip open after the page draws (headless shots cannot hover). n counts the charts on
   the page top to bottom; a selector ('.mp', '.ht') picks the k-th chart inside it (hovern, default 0). Timers only, no rAF. */
const REG = [];
let DEMO = 0, WANT = null;
/* the registry exists only for the hook: off unless the address asks for a pinned shot */
const demoOn = () => { if (WANT == null) { try { WANT = /[?&]hoverdemo=/.test(String(location.search) + '&' + String(location.hash).split('?')[1]); } catch { WANT = false; } } return WANT; };
function demoSoon() {
  if (DEMO || !demoOn() || typeof setTimeout !== 'function') return;
  let q; try { q = new URLSearchParams(location.search + '&' + (String(location.hash).split('?')[1] || '')); } catch { return; }
  const which = q.get('hoverdemo'); if (which == null) return;
  DEMO = 1;
  let tries = 0;
  const run = () => {
    /* charts on the page, top to bottom (then left to right) */
    const live = REG.filter(c => c.ctl.wrap.isConnected && c.ctl.target.getBoundingClientRect().width > 0 && c.n() > 0)
      .sort((a, b) => { const p = a.ctl.target.getBoundingClientRect(), r = b.ctl.target.getBoundingClientRect(); return p.top - r.top || p.left - r.left; });
    const pool = /^[.#\[]/.test(which) ? live.filter(c => c.ctl.wrap.closest && c.ctl.wrap.closest(which)) : live;
    const k = q.get('hovern'), c = which === 'last' ? pool[pool.length - 1] : /^[.#\[]/.test(which) ? pool[k === 'last' ? pool.length - 1 : +(k || 0)] : pool[+which];
    if (!c) { if (++tries < 40) setTimeout(run, 400); return; }
    if (q.get('hoverscroll')) try {
      /* scroll only the chart's own scroller (scrollIntoView also moves the app shell) */
      let s = c.ctl.wrap.parentElement;
      while (s && s !== document.body && !/(auto|scroll)/.test(getComputedStyle(s).overflowY)) s = s.parentElement;
      const r = c.ctl.wrap.getBoundingClientRect(), dy = r.top + r.height / 2 - innerHeight / 2;
      if (s && s !== document.body) s.scrollTop += dy; else scrollBy(0, dy);
    } catch {}
    const at = q.get('hoverat'), N = c.n();
    setTimeout(() => { DEMO = 2; c.show(at === 'last' ? N - 1 : at != null ? +at : Math.floor(N / 2), { glide: false }); }, 600);
  };
  setTimeout(run, +(q.get('hoverwait') || 3000));
}
/** true while the screenshot hook pins a tooltip (the safety net then leaves it alone). */
const pinned = () => DEMO === 2;

/* ---------- free-form marks ---------- */

/** tipAt(wrap, content, { x, y, chart, kbd }): show the box for a free-form mark at a viewport point (the overlap
    circles, a flow band). wrap owns it: the document check hides it once the pointer leaves wrap. kbd: a keyboard
    read (no glide, and the pointer check leaves it while wrap has focus). */
const FREE = new WeakMap();
export function tipAt(wrap, content, { x, y, chart, kbd = false, onOff, key = null } = {}) {
  let ctl = FREE.get(wrap);
  if (!ctl) { ctl = { wrap, target: wrap, kbd: false, _off: () => { if (ctl.onOff) ctl.onOff(); } }; FREE.set(wrap, ctl); }
  ctl.kbd = kbd; ctl.onOff = onOff;
  const r = wrap.getBoundingClientRect();
  /* a new mark glides to its spot; moving inside the same mark tracks the pointer exactly (no lag behind it) */
  const glide = T.on && T.ctl === ctl && !kbd && key !== ctl.key;
  ctl.key = key;
  return present(ctl, content, { x, y }, chart || { left: r.left, right: r.right, top: r.top, bottom: r.bottom }, { glide });
}
/** hideFor(wrap): hide the box if wrap's chart owns it. */
export function hideFor(wrap) { if (T.ctl && T.ctl.wrap === wrap) hideTip(); }

/** markHover(el, content): one mark's readout BESIDE it, right of the mark (left near the edge), centered on its
    middle, never inside a tall mark (the kit tooltip's chart marks in the new look). content: a model, legacy html,
    or the kit tooltip's text / nodes (or a function returning any of them). */
export function markHover(el, content) {
  const ctl = { wrap: el, target: el, kbd: false, _off: () => {} };
  const show = kbd => {
    const c = typeof content === 'function' ? content() : content;
    if (c == null || c === '') return;
    const model = c && typeof c === 'object' && !c.nodeType && !Array.isArray(c) && ('rows' in c || 'title' in c) ? c : typeof c === 'string' && /class="t[123]/.test(c) ? c : nodesModel(c);
    const r = el.getBoundingClientRect();
    ctl.kbd = kbd;
    present(ctl, model, { x: r.right, xl: r.left, y: r.top + r.height / 2, mid: true }, { left: r.left, right: r.right, top: r.top, bottom: r.bottom }, { glide: !kbd });
  };
  el.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') show(false); });
  el.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch' && T.ctl === ctl) hideTip(); });
  el.addEventListener('pointerup', e => { if (e.pointerType === 'touch' || e.pointerType === 'pen') show(false); });
  el.addEventListener('focus', () => { let fv = false; try { fv = el.matches(':focus-visible'); } catch {} if (fv) show(true); });
  el.addEventListener('blur', () => { if (T.ctl === ctl) hideTip(); });
  return el;
}

/** For tests and the debug hook: the box's state. */
export const tipState = () => ({ on: T.on, owner: T.ctl, el: T.el });
