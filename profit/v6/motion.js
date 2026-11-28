/* Motion: the durations, curves and hover timing every component uses (spec 4.5).
   UI motion stays under 300ms, enters with ease-out, animates transform and opacity only,
   exits at about 70% of the enter time. Reduced motion drops transforms and keeps a 120ms fade. */

export const DUR = { press: 120, pop: 180, sheet: 240, fast: 120, chart: 400 };
export const EASE = { out: 'cubic-bezier(.23, 1, .32, 1)', inOut: 'cubic-bezier(.77, 0, .175, 1)' };
/* Tooltips open after 350ms, close after 120ms; once one is open the next opens at once for 300ms. */
export const HOVER = { open: 350, close: 120, warm: 300 };

/** Is reduced motion on right now (the system setting, or the design sheet switch)? */
export function reduced() {
  if (typeof document !== 'undefined' && document.documentElement.dataset.motion === 'reduced') return true;
  try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

/* From and to for each kind. Sheets slide 16px (right on desktop, up on a phone), popovers scale from .96,
   toasts rise 8px. */
function frames(el, kind) {
  const phone = typeof innerWidth === 'number' && innerWidth < 768;
  switch (kind) {
    case 'sheet': return phone ? ['translateY(16px)', 'translateY(0)'] : ['translateX(16px)', 'translateX(0)'];
    case 'popover': return ['scale(.96)', 'scale(1)'];
    case 'toast': return ['translateY(8px)', 'translateY(0)'];
    default: return [null, null];
  }
}
const durOf = kind => kind === 'sheet' ? DUR.sheet : kind === 'fade' ? DUR.fast : DUR.pop;

/** enter(el, 'sheet' | 'popover' | 'toast' | 'fade'): resolves when done. */
export function enter(el, kind = 'fade') {
  if (!el || !el.animate) return Promise.resolve();
  const [a, b] = frames(el, kind);
  const r = reduced();
  const from = { opacity: 0 }, to = { opacity: 1 };
  if (!r && a) { from.transform = a; to.transform = b; }
  const anim = el.animate([from, to], { duration: r ? DUR.fast : durOf(kind), easing: EASE.out });
  return anim.finished.catch(() => {});
}

/** leave(el, kind): the exit, faster than the entrance. Resolves when done (the caller removes the node). */
export function leave(el, kind = 'fade') {
  if (!el || !el.animate) return Promise.resolve();
  const [a, b] = frames(el, kind);
  const r = reduced();
  const from = { opacity: 1 }, to = { opacity: 0 };
  if (!r && a) { from.transform = b; to.transform = a; }
  const anim = el.animate([from, to], { duration: Math.round((r ? DUR.fast : durOf(kind)) * 0.7), easing: EASE.out, fill: 'forwards' });
  return anim.finished.catch(() => {});
}
