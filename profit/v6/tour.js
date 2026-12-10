/* The welcome tour (new look only, 2026-12-07). Shown once per person, the first time they open the app in the new
   look: five short steps, each pointing at the real thing on screen (a spotlight and a small card, Next / Back / Skip,
   Esc closes). On a phone the card is a bottom sheet, like every other phone panel (phone-native-feel).
     tourSteps({ client, canNote, phone, brands })   the steps this person sees (pure, tests/tour-v7.mjs)
     shouldStart({ ... })                            may the tour start now? (pure)
     maybeStartTour()                                app.js, after the first page drew: reads "seen", starts if not
     startTour()                                     the profile menu's "Show the tour again"
   Seen is kept per login in the worker (account-health /api/me/prefs tour_seen, so it follows the person to every
   device) and in this browser (data.js setting 'tour_seen', so it is never asked twice here). A client sees the same
   five places in client words; a view only teammate (no notes) gets no note step. Nothing is ever written while the
   owner sees the app as a client (write.js refuses it too). Reduce motion: the spotlight jumps, nothing slides. */

import { h, ic } from './kit/v7-dom.js';
import { settingNow, saveSetting, isSample } from './data.js';
import { session, viewOnly } from './session.js';
import { isV7 } from './look.js';
import { preview } from './config.js';
import { reduced } from './motion.js';

export const TOUR_ID = 'v7-welcome-1';
export const SEEN_KEY = 'tour_seen';
const PHONE_W = 720;

/** The steps for this person. Each: { id, title, text, targets: [css selectors, first visible wins] }. A step whose
    target is not on screen is skipped when the tour runs (stepsOnScreen). */
export function tourSteps({ client = false, canNote = true, phone = false, brands = 2 } = {}) {
  const one = client && brands <= 1;
  const steps = [
    { id: 'brand', title: one ? 'Your brand' : 'Pick a brand',
      text: one ? 'Your brand sits here. Every page shows its numbers.' : 'Switch brands here. Every page shows the brand you pick.',
      targets: phone ? ['.top-phone .brand-sw', '.brand-sw'] : ['.top-desk .brand-sw', '.brand-sw'] },
    { id: 'menu', title: 'The menu',
      text: (phone ? 'Home, Ads, Creative and Store sit along the bottom; the rest is under More. ' : '') +
        'Home is the summary. Ads, Creative, Store and Email show each part. Plan holds the month goal. Reports and Changes show what was sent and done.' +
        (client ? '' : ' Agency pages sit below the line.'),
      targets: phone ? ['.tabbar', '.rail .rail-nav'] : ['.rail .rail-nav', '.rail', '.tabbar'] },
    { id: 'dates', title: 'The dates',
      text: phone ? 'Tap here to change the days every number covers. The Compare switch sits beside it.' : 'Pick the days every number on the page covers. Compare with the period before or last year.',
      targets: phone ? ['.pchip-row:not([hidden]) .db', '.pchip-row:not([hidden]) .pchip', '.ctlrow .db'] : ['.ctlrow .db', '.pchip-row:not([hidden]) .db', '.pchip-row:not([hidden]) .pchip'] },
    { id: 'number', title: 'Every number opens',
      text: phone ? 'Tap a number to see what it is made of, day by day, and where it comes from. On Home the first tap charts it and the next tap opens it.' : 'Hover a number for the detail. Click it to see what it is made of, day by day, and where it comes from. On Home the first click charts it and the next click opens it.',
      /* Home: the number the chart draws (a tap on it opens it); a tap on another number switches the chart */
      targets: ['#content button.l7-pick.on', '#content button.l7-tile', '#content .l7-hero-n', '#content .l7-num'] },
  ];
  if (canNote) steps.push({ id: 'note', title: 'Send a note', last: true,
    text: 'One button for anything: something broken, an idea or a question. One thing per note, and add a picture if it helps. We read every note at 9pm Central each night. Open it again to see New, Fixing or Fixed and our reply.' +
      (phone ? ' It sits under More.' : ''),
    targets: phone ? ['.tabbar .tb-i:last-child', '.rail .v7-note'] : ['.rail .v7-note', '.tabbar .tb-i:last-child'] });
  return steps;
}

/** May the tour start on its own? The new look, a person signed in, not the owner seeing as a client, not seen here or
    on the worker, and the worker answered (a failed read waits for next time rather than risk showing it twice). */
export function shouldStart({ v7, previewing, localSeen, serverSeen, serverOk }) {
  if (!v7 || previewing) return false;
  if (localSeen) return false;
  if (!serverOk) return false;
  return !serverSeen;
}

/** Where the card goes for a target box on a desktop: below, else above, else beside; kept inside the window. */
export function cardSpot(rect, card, view) {
  const gap = 14, pad = 12;
  const clampX = x => Math.max(pad, Math.min(view.w - card.w - pad, x));
  const clampY = y => Math.max(pad, Math.min(view.h - card.h - pad, y));
  if (rect.bottom + gap + card.h <= view.h - pad) return { x: clampX(rect.left), y: rect.bottom + gap, side: 'below' };
  if (rect.top - gap - card.h >= pad) return { x: clampX(rect.left), y: rect.top - gap - card.h, side: 'above' };
  if (rect.right + gap + card.w <= view.w - pad) return { x: rect.right + gap, y: clampY(rect.top), side: 'right' };
  return { x: clampX(rect.left - gap - card.w), y: clampY(rect.top), side: 'left' };
}

/** On a phone: 'bottom' (the usual sheet) unless the target's middle sits in the lower half, then 'top'. */
export const phoneEdge = (rect, h) => ((rect.top + rect.bottom) / 2 > h * 0.5 ? 'top' : 'bottom');

/* ---------- seen ---------- */
const localSeen = () => settingNow(SEEN_KEY, null) === TOUR_ID;
async function serverSeen() {
  if (isSample()) return { ok: true, seen: false };
  try {
    const { load } = await import('./reads.js');
    const r = await load('/api/me/prefs', 'ah', { maxAge: 0, fresh: true });
    if (!r || !r.data) return { ok: false, seen: false };
    const p = r.data.prefs || {};
    return { ok: true, seen: p.tour_seen === TOUR_ID };
  } catch { return { ok: false, seen: false }; }
}
/** Mark the tour seen for this login: this browser at once, the worker in the background (never in a preview). */
export async function markSeen() {
  saveSetting(SEEN_KEY, TOUR_ID);
  if (isSample() || preview()) return;
  try { const { write } = await import('./write.js'); await write('me.prefs', { tour_seen: TOUR_ID }); } catch { /* this browser remembers; the worker is asked again next sign in */ }
}

/* ---------- the tour on screen ---------- */
let OPEN = null;
const isPhone = () => typeof innerWidth !== 'undefined' && innerWidth < PHONE_W;
const visible = el => { if (!el || !el.getBoundingClientRect) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth; };
function findTarget(step) {
  for (const sel of step.targets) {
    let list = [];
    try { list = Array.from(document.querySelectorAll(sel)); } catch {}
    const el = list.find(visible);
    if (el) return el;
  }
  return null;
}
function stepsFor() {
  const ss = session() || {};
  const client = ss.role === 'client' || !!ss.asClient;
  return tourSteps({ client, canNote: !viewOnly(ss), phone: isPhone(), brands: (ss.brands || []).length });
}

/** maybeStartTour(): once per page load, after the shell and the first page drew. */
export async function maybeStartTour() {
  if (OPEN || typeof document === 'undefined') return;
  const ok = shouldStart({ v7: isV7(), previewing: !!preview(), localSeen: localSeen(), serverSeen: false, serverOk: true });
  if (!ok) return;
  const s = await serverSeen();
  if (s.seen) { saveSetting(SEEN_KEY, TOUR_ID); return; }
  if (!shouldStart({ v7: isV7(), previewing: !!preview(), localSeen: localSeen(), serverSeen: s.seen, serverOk: s.ok })) return;
  /* wait for the page to draw a number (at most about 4 seconds), so step 4 has something to point at */
  for (let i = 0; i < 20 && !document.querySelector('#content .l7-num'); i++) await new Promise(r => setTimeout(r, 200));
  if (document.querySelector('[role="dialog"][aria-modal="true"]:not(.tour)')) return;   // a sheet is open: next time
  startTour();
}

/** startTour(): draw it now (also "Show the tour again"). */
export function startTour() {
  if (typeof document === 'undefined') return;
  if (OPEN) OPEN.close(false);
  const steps = stepsFor().filter(s => findTarget(s));
  if (!steps.length) return;
  const back0 = document.activeElement;
  const still = reduced();
  const spot = h('div', { class: 'tour-spot' + (still ? ' still' : ''), 'aria-hidden': 'true' });
  const count = h('span', { class: 'tour-count' });
  const title = h('h2', { id: 'tour-t', class: 'tour-title' });
  const text = h('p', { id: 'tour-d', class: 'tour-text' });
  const skip = h('button', { type: 'button', class: 'tour-skip' }, 'Skip');
  const back = h('button', { type: 'button', class: 'tour-btn' }, 'Back');
  const next = h('button', { type: 'button', class: 'tour-btn yes' }, 'Next');
  const close = h('button', { type: 'button', class: 'tour-x', 'aria-label': 'Close the tour' }, ic('close'));
  const card = h('div', { class: 'tour-card' + (still ? ' still' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'tour-t', 'aria-describedby': 'tour-d' },
    h('div', { class: 'tour-top' }, count, close), title, text, h('div', { class: 'tour-act' }, skip, h('span', { class: 'tour-sp' }), back, next));
  const layer = h('div', { class: 'tour', 'data-phone': String(isPhone()) }, h('div', { class: 'tour-block' }), spot, card);
  let i = 0;
  const place = () => {
    const s = steps[i], el = findTarget(s);
    layer.dataset.phone = String(isPhone());
    if (!el) { spot.style.opacity = '0'; return; }
    const r = el.getBoundingClientRect(), p = 6;
    const box = { left: Math.max(4, r.left - p), top: Math.max(4, r.top - p), right: Math.min(innerWidth - 4, r.right + p), bottom: Math.min(innerHeight - 4, r.bottom + p) };
    Object.assign(spot.style, { opacity: '1', left: box.left + 'px', top: box.top + 'px', width: (box.right - box.left) + 'px', height: (box.bottom - box.top) + 'px' });
    /* phone: a sheet from the bottom, or from the top when the thing it points at sits low (the tab bar, More), so the
       sheet never covers what it is talking about */
    if (isPhone()) { card.style.left = ''; card.style.top = ''; card.dataset.at = phoneEdge(box, innerHeight); return; }
    const cr = card.getBoundingClientRect();
    const at = cardSpot(box, { w: cr.width || 340, h: cr.height || 200 }, { w: innerWidth, h: innerHeight });
    card.style.left = at.x + 'px'; card.style.top = at.y + 'px'; card.dataset.side = at.side;
  };
  const show = n => {
    i = Math.max(0, Math.min(steps.length - 1, n));
    const s = steps[i];
    const el = findTarget(s);
    if (el && el.scrollIntoView && !visible(el)) el.scrollIntoView({ block: 'nearest' });
    count.textContent = `${i + 1} of ${steps.length}`;
    title.textContent = s.title; text.textContent = s.text;
    back.hidden = i === 0;
    next.textContent = i === steps.length - 1 ? 'Done' : 'Next';
    place();
    next.focus();
  };
  const end = (keep = true) => {
    removeEventListener('keydown', onKey, true); removeEventListener('resize', place); removeEventListener('scroll', place, true);
    layer.remove(); OPEN = null;
    if (keep) markSeen();
    try { if (back0 && back0.focus) back0.focus(); } catch {}
  };
  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(); return; }
    if (e.key === 'ArrowRight' && document.activeElement && card.contains(document.activeElement)) { e.preventDefault(); i < steps.length - 1 ? show(i + 1) : end(); return; }
    if (e.key === 'ArrowLeft' && document.activeElement && card.contains(document.activeElement)) { e.preventDefault(); show(i - 1); return; }
    if (e.key === 'Tab') {   /* focus stays in the card */
      const f = Array.from(card.querySelectorAll('button')).filter(b => !b.hidden);
      const a = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(a + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  };
  skip.addEventListener('click', () => end());
  close.addEventListener('click', () => end());
  back.addEventListener('click', () => show(i - 1));
  next.addEventListener('click', () => (i < steps.length - 1 ? show(i + 1) : end()));
  addStyles();
  document.body.append(layer);
  addEventListener('keydown', onKey, true); addEventListener('resize', place); addEventListener('scroll', place, true);
  OPEN = { close: end };
  show(0);
}

/* ---------- styles (the new look only: html[data-look="v7"]) ---------- */
function addStyles() {
  if (document.getElementById('tour-css')) return;
  const st = document.createElement('style');
  st.id = 'tour-css';
  st.textContent = `
.tour { position: fixed; inset: 0; z-index: 9000; }
.tour-block { position: absolute; inset: 0; }
.tour-spot { position: fixed; border-radius: 14px; box-shadow: 0 0 0 9999px rgba(14,12,10,.58), 0 0 0 2px var(--ember, #F26411), 0 0 24px 2px color-mix(in oklab, var(--ember, #F26411) 55%, transparent);
  transition: left 260ms var(--ease-out, ease), top 260ms var(--ease-out, ease), width 260ms var(--ease-out, ease), height 260ms var(--ease-out, ease), opacity 180ms; pointer-events: none; }
.tour-card { position: fixed; width: min(360px, calc(100vw - 24px)); padding: 18px 18px 14px; border-radius: 20px; background: var(--surface, #1C2027); color: var(--ink, #F2F4F8);
  box-shadow: 0 0 0 1px var(--ring, rgba(0,0,0,.08)), 0 18px 48px -12px rgba(0,0,0,.45), inset 0 1px 0 var(--hl, rgba(255,255,255,.1));
  background-image: radial-gradient(120% 80% at 0% 0%, color-mix(in oklab, var(--ember, #F26411) 14%, transparent), transparent 60%);
  font-family: var(--sans, system-ui); animation: tour-in 220ms var(--ease-out, ease) both; }
.tour-card.still, .tour-spot.still { animation: none; transition: none; }
@keyframes tour-in { from { opacity: 0; transform: translateY(6px) scale(.98); } to { opacity: 1; transform: none; } }
.tour-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
.tour-count { font-size: 12px; font-weight: 600; color: var(--brand-ink, #B4460A); letter-spacing: .02em; }
.tour-x { all: unset; cursor: pointer; display: grid; place-items: center; width: 32px; height: 32px; border-radius: 999px; color: var(--muted, #6B6765); }
.tour-x svg { width: 16px; height: 16px; }
.tour-x:hover { background: var(--row-hover, rgba(0,0,0,.05)); }
.tour-title { margin: 0 0 6px; font-family: var(--display, var(--sans)); font-size: 22px; font-weight: 700; line-height: 1.15; letter-spacing: -.01em; }
.tour-text { margin: 0 0 14px; font-size: 14px; line-height: 1.5; color: var(--ink-2, #474443); }
.tour-act { display: flex; align-items: center; gap: 8px; }
.tour-sp { flex: 1; }
.tour-skip { all: unset; cursor: pointer; font-size: 13px; font-weight: 600; color: var(--muted, #6B6765); padding: 8px 4px; }
.tour-skip:hover { color: var(--ink); }
.tour-btn { all: unset; cursor: pointer; font-size: 14px; font-weight: 600; padding: 9px 16px; min-height: 22px; border-radius: 999px; background: var(--btn-b, #F5F2EE); color: var(--ink); box-shadow: 0 0 0 1px var(--line, rgba(0,0,0,.1)); }
.tour-btn.yes { background: var(--grad, var(--ember)); color: var(--on-ember, #1A0D04); box-shadow: var(--sh-bar, none); }
.tour-btn[hidden] { display: none; }
.tour-btn:active, .tour-skip:active { transform: scale(.97); }
.tour-card button:focus-visible { outline: 2px solid var(--ember, #F26411); outline-offset: 2px; }
.tour[data-phone="true"] .tour-card { left: 0 !important; right: 0; bottom: 0; top: auto !important; width: auto; border-radius: 24px 24px 0 0; padding: 10px 20px calc(16px + env(safe-area-inset-bottom));
  animation-name: tour-up; animation-duration: 260ms; }
.tour[data-phone="true"] .tour-card::before { content: ''; display: block; width: 40px; height: 5px; margin: 0 auto 10px; border-radius: 999px; background: var(--line-strong, rgba(0,0,0,.3)); }
.tour[data-phone="true"] .tour-btn { padding: 12px 20px; }
@keyframes tour-up { from { transform: translateY(100%); } to { transform: none; } }
.tour[data-phone="true"] .tour-card[data-at="top"] { top: 0 !important; bottom: auto; border-radius: 0 0 24px 24px; padding: calc(14px + env(safe-area-inset-top)) 20px 12px; animation-name: tour-down; }
.tour[data-phone="true"] .tour-card[data-at="top"]::before { display: none; }
@keyframes tour-down { from { transform: translateY(-100%); } to { transform: none; } }
@media (prefers-reduced-motion: reduce) { .tour-card, .tour-spot { animation: none !important; transition: none !important; } }
`;
  document.head.append(st);
}
