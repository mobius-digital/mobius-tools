/* Creative > Production, the board's drag (2026-12-07). Cole: "if I want to hold and drag, the drag doesn't work, you
   don't really see the card drag itself." Built with the gestures and feel skills (tone: crisp):
     track    the card lifts (a copy, shadow, scale 1.03) and sits under the pointer 1:1, no easing while held; it leans
              a little into the way it is carried (DRAG.maxLean), never more
     where    the column under it lights and opens a gap where the card will land (landIndex, the column's own sort);
              a column that will not take it says why in one line; the counts tick as it goes
     edges    near the board's sides it scrolls sideways, near a column's top or bottom that column scrolls
     release  the copy settles into the card's new place (180 ms ease-out, no bounce); a drop nowhere goes back home;
              Escape puts it back
     touch    a long press (320 ms, the finger still) picks it up, so a swipe still scrolls the board on a phone
   Decisions are pure in board7-model.js (dragDecision, leanFor, columnAt, edgeSpeed, landIndex, dropFor).
   attachDrag(boardEl, { cardOf, colCards, onDrop, onSettle }) -> detach(). onDrop(card, to) runs the move at once (and
   redraws the board, so the new card sits hidden under the copy); onSettle(id) shows it when the copy lands. */

import { DRAG, dragDecision, leanFor, columnAt, edgeSpeed, landIndex, dropFor } from './board7-model.js';

const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

export function attachDrag(boardEl, { cardOf, colCards, onDrop, onSettle = () => {}, onIdle = () => {} } = {}) {
  let press = null;   // { el, card, id, x, y, t, type, timer }
  let drag = null;    // the live drag
  let flying = 0;     // copies still settling

  const cols = () => [...boardEl.querySelectorAll('.b7-col')].map(el => { const r = el.getBoundingClientRect(); return { id: el.dataset.col, el, left: r.left, right: r.right }; });

  function down(e) {
    if (drag || press || e.button > 0 || !e.isPrimary) return;
    const el = e.target.closest && e.target.closest('.b7-card');
    if (!el || !boardEl.contains(el) || e.target.closest('button, a, input, textarea, select')) return;
    const card = cardOf(el.dataset.card);
    if (!card) return;
    press = { el, card, id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), type: e.pointerType || 'mouse' };
    if (press.type === 'touch') {
      el.classList.add('pressing');
      press.timer = setTimeout(() => { if (press && dragDecision({ pointerType: 'touch', ms: DRAG.holdMs }) === 'start') begin(press.x, press.y); }, DRAG.holdMs);
    }
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancelPress);
  }
  function clearPress() {
    if (!press) return;
    clearTimeout(press.timer);
    press.el.classList.remove('pressing');
    press = null;
  }
  function unlisten() {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', cancelPress);
  }
  function cancelPress() { if (drag) end(null); clearPress(); unlisten(); if (!drag && !flying) onIdle(); }

  function move(e) {
    if (press && !drag) {
      if (e.pointerId !== press.id) return;
      const k = dragDecision({ pointerType: press.type, dx: e.clientX - press.x, dy: e.clientY - press.y, ms: performance.now() - press.t });
      if (k === 'cancel') { clearPress(); unlisten(); if (!flying) onIdle(); return; }
      if (k === 'start') begin(e.clientX, e.clientY);
      else { press.lx = e.clientX; press.ly = e.clientY; }
      return;
    }
    if (!drag || e.pointerId !== drag.id) return;
    e.preventDefault();
    track(e.clientX, e.clientY);
  }

  function begin(x, y) {
    const { el, card, id, type } = press;
    clearTimeout(press.timer);
    el.classList.remove('pressing');
    const r = el.getBoundingClientRect();
    const ghost = el.cloneNode(true);
    ghost.classList.add('b7-ghost');
    ghost.removeAttribute('tabindex'); ghost.setAttribute('aria-hidden', 'true');
    Object.assign(ghost.style, { width: r.width + 'px', height: r.height + 'px', left: r.left + 'px', top: r.top + 'px' });
    document.body.append(ghost);
    /* the gap the card leaves, and the gap where it will land: one element that moves between columns */
    const gap = document.createElement('div');
    gap.className = 'b7-gap'; gap.style.height = r.height + 'px'; gap.setAttribute('aria-hidden', 'true');
    const home = el.parentElement, next = el.nextSibling;
    home.insertBefore(gap, el);
    el.classList.add('lifted');
    document.documentElement.classList.add('b7-dragging');
    if (navigator.vibrate && type === 'touch') { try { navigator.vibrate(8); } catch {} }
    drag = { id, el, card, ghost, gap, home, next, ox: press.x - r.left, oy: press.y - r.top, r, x, y, lx: x, lt: performance.now(), vx: 0, over: null, raf: 0, homeCol: el.closest('.b7-col') };
    press = null;
    drag.homeCol.classList.add('from');
    boardEl.classList.add('dragon');
    window.addEventListener('keydown', key, true);
    track(x, y);
    drag.raf = requestAnimationFrame(scroll);
  }
  const stopScroll = e => { if (drag) e.preventDefault(); };
  const key = e => { if (drag && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(null); unlisten(); } };

  function track(x, y) {
    const d = drag, now = performance.now(), dt = Math.max(1, now - d.lt);
    d.vx = d.vx * 0.7 + ((x - d.lx) / dt) * 0.3; d.lx = x; d.lt = now; d.x = x; d.y = y;
    const lean = reduced() ? 0 : leanFor(d.vx);
    d.ghost.style.transform = `translate3d(${x - d.ox - d.r.left}px, ${y - d.oy - d.r.top}px, 0) rotate(${lean}deg) scale(1.03)`;
    place(x, y);
  }

  /* the column under the pointer, the gap in it, the counts */
  function place(x, y) {
    const d = drag, list = cols(), id = columnAt(list, x);
    const col = list.find(c => c.id === id);
    const res = dropFor(d.card, id);
    if (d.over !== id) {
      list.forEach(c => c.el.classList.remove('drop', 'nodrop'));
      boardEl.querySelectorAll('.b7-why').forEach(n => n.remove());
      if (col && res.ok) col.el.classList.add('drop');
      else if (col && res.why) {
        col.el.classList.add('nodrop');
        const w = document.createElement('div'); w.className = 'b7-why'; w.textContent = res.why;
        col.el.querySelector('.b7-col-h').after(w);
      }
      d.over = id;
      counts(res.ok ? id : null);
    }
    const target = res.ok ? col.el.querySelector('.b7-cards') : d.home;
    if (res.ok) {
      const others = [...target.querySelectorAll('.b7-card:not(.lifted)')];
      const i = landIndex(colCards(id), d.card);
      const before = others[i] || null;
      if (d.gap.parentElement !== target || d.gap.nextSibling !== before) { target.insertBefore(d.gap, before); empties(); }
    } else if (d.gap.parentElement !== d.home || d.gap.nextSibling !== d.el) { d.home.insertBefore(d.gap, d.el); empties(); }
  }
  /* "Nothing here" hides while the gap sits in an empty column */
  function empties() { boardEl.querySelectorAll('.b7-cards').forEach(l => { const n = l.querySelector('.b7-none'); if (n) n.hidden = !!l.querySelector('.b7-gap'); }); }
  function counts(to) {
    const d = drag;
    boardEl.querySelectorAll('.b7-col').forEach(c => {
      const n = c.querySelector('.b7-col-h .n');
      if (!n) return;
      if (n.dataset.was == null) n.dataset.was = n.textContent;
      const base = +n.dataset.was;
      n.textContent = String(base - (c === d.homeCol && to ? 1 : 0) + (c.dataset.col === to ? 1 : 0));
    });
  }

  function scroll() {
    if (!drag) return;
    const b = boardEl.getBoundingClientRect();
    const sx = edgeSpeed(drag.x, b.left, b.right);
    if (sx) { boardEl.scrollLeft += sx; place(drag.x, drag.y); }
    const col = cols().find(c => c.id === drag.over);
    if (col) {
      const list = col.el.querySelector('.b7-cards'), r = list.getBoundingClientRect();
      const sy = list.scrollHeight > list.clientHeight ? edgeSpeed(drag.y, r.top, r.bottom, 40, 12) : 0;
      if (sy) list.scrollTop += sy;
    }
    drag.raf = requestAnimationFrame(scroll);
  }

  function up(e) {
    if (press && !drag) { clearPress(); unlisten(); if (!flying) onIdle(); return; }  // a click: the card's own click opens it
    if (!drag || e.pointerId !== drag.id) return;
    const res = dropFor(drag.card, columnAt(cols(), e.clientX));
    end(res.ok ? res.to : null);
    unlisten();
  }

  /* release: the copy flies to the gap (or home), then the real card shows; the move runs at once, not after */
  function end(to) {
    const d = drag;
    if (!d) return;
    drag = null;
    flying++;
    cancelAnimationFrame(d.raf);
    window.removeEventListener('keydown', key, true);
    /* a click fires after pointerup on the card under it: swallow that one */
    const eat = ev => { ev.stopPropagation(); ev.preventDefault(); };
    window.addEventListener('click', eat, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', eat, { capture: true }), 0);
    const land = to ? d.gap.getBoundingClientRect() : (d.home.insertBefore(d.gap, d.el), d.gap.getBoundingClientRect());
    const settle = () => {
      d.ghost.remove(); d.gap.remove(); d.el.classList.remove('lifted');
      boardEl.classList.remove('dragon');
      document.documentElement.classList.remove('b7-dragging');
      boardEl.querySelectorAll('.b7-col').forEach(c => { c.classList.remove('drop', 'nodrop', 'from'); const n = c.querySelector('.b7-col-h .n'); if (n && n.dataset.was != null) { n.textContent = n.dataset.was; delete n.dataset.was; } });
      boardEl.querySelectorAll('.b7-why').forEach(n => n.remove());
      empties();
    };
    const idle = () => { flying = Math.max(0, flying - 1); if (!drag && !press && !flying) onIdle(); };
    const fly = (r, done) => {
      if (reduced()) { d.ghost.style.transition = 'opacity 120ms linear'; d.ghost.style.opacity = '0'; setTimeout(done, 120); return; }
      d.ghost.style.transition = `transform ${DRAG.settleMs}ms ${EASE}, box-shadow ${DRAG.settleMs}ms ${EASE}`;
      d.ghost.classList.add('settling');
      d.ghost.style.transform = `translate3d(${r.left - d.r.left}px, ${r.top - d.r.top}px, 0) rotate(0deg) scale(1)`;
      let fin = false; const go = () => { if (!fin) { fin = true; done(); } };
      d.ghost.addEventListener('transitionend', go, { once: true });
      setTimeout(go, DRAG.settleMs + 60);
    };
    if (!to) { fly(land, () => { settle(); d.el.focus({ preventScroll: true }); idle(); }); return; }
    fly(land, () => { settle(); onSettle(d.card.id); idle(); });
    onDrop(d.card, to);
  }

  boardEl.addEventListener('pointerdown', down);
  /* a finger: stop the page scrolling under the carried card. Registered ONCE here, non-passive, before any touch (iOS
     Safari ignores a touchmove listener added in the middle of a touch); it only stops the scroll while a card is carried */
  window.addEventListener('touchmove', stopScroll, { passive: false });
  /* a picture in a card: never the browser's own image or link drag (it would steal the pointer and the card flies home) */
  const noNative = e => { if (e.target && e.target.closest && e.target.closest('.b7-card')) e.preventDefault(); };
  boardEl.addEventListener('dragstart', noNative);
  /* a long press on a phone must not open the text menu or select words */
  boardEl.addEventListener('contextmenu', e => { if (e.target.closest('.b7-card') && (drag || (press && press.type === 'touch'))) e.preventDefault(); });
  const detach = () => { boardEl.removeEventListener('pointerdown', down); boardEl.removeEventListener('dragstart', noNative); window.removeEventListener('touchmove', stopScroll); if (drag) end(null); clearPress(); unlisten(); };
  /* busy while a card is held, carried or still flying to its place: the board waits to redraw until then (onIdle) */
  detach.active = () => !!(drag || press || flying);
  return detach;
}
