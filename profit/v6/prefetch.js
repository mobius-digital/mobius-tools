/* Read ahead (Cole 11-30, fix 3). After a brand page has drawn and its own reads are done, the reads it made are
   made again for Today, Yesterday, Last 7 days and Last 30 days (with their compare windows), two at a time when the
   browser is idle, so switching the date range draws from the session cache at once. GET only (data.js readAhead),
   never in sample mode, never the agency view, stopped when the brand changes. */

import { prefetch as readAhead, readsInFlight, isSample } from './data.js';
import { windowFor, compareWindow } from './window.js';
import { onSession } from './session.js';
import { PREFETCH_PRESETS } from './kit/cache.js';

const QUIET_MS = 1000;      // the page's own reads have been done this long
const GIVE_UP_MS = 45e3;    // a page that never goes quiet is not read ahead
let ctl = null, brandOn = null, timer = null;

if (typeof window !== 'undefined') onSession(s => { const id = s && s.brand ? s.brand.id : null; if (ctl && id !== brandOn) stop(); });

function stop() { if (ctl) ctl.abort(); ctl = null; if (timer) clearTimeout(timer); timer = null; }

/** The windows to read ahead for a brand, each with its compare window. Pure (now for tests). */
export function targetsFor(brand, compare, now = Date.now()) {
  return PREFETCH_PRESETS.map(id => {
    const w = windowFor(brand, { preset: id, compare }, now);
    const c = compareWindow(w, compare);
    return { id, from: w.from, to: w.to, partial: w.partial, cmp: c ? { from: c.from, to: c.to } : null };
  });
}

/** Called by the router once a page has drawn. ctx: the router's ctx (brand, win, compare). since: when the page
    started (ms), so only its own reads are moved. */
export function afterShow(ctx, since) {
  if (isSample() || !ctx || !ctx.brand || !ctx.win || typeof window === 'undefined') return;
  const b = ctx.brand;
  if (ctl && brandOn !== b.id) stop();
  if (timer) clearTimeout(timer);
  const my = (ctl = ctl || new AbortController());
  brandOn = b.id;
  const cmpW = compareWindow(ctx.win, ctx.compare);
  const cur = { from: ctx.win.from, to: ctx.win.to, cmp: cmpW ? { from: cmpW.from, to: cmpW.to } : null };
  const t0 = Date.now();
  let quietSince = null;
  const tick = () => {
    timer = null;
    if (my.signal.aborted) return;
    const now = Date.now();
    if (readsInFlight() > 0) quietSince = null; else if (quietSince == null) quietSince = now;
    if (now - t0 > GIVE_UP_MS) return;
    if (quietSince == null || now - quietSince < QUIET_MS) { timer = setTimeout(tick, 250); return; }
    const targets = targetsFor(b, ctx.compare);
    const ages = Object.fromEntries(targets.map(t => [t.id, t.partial ? 60e3 : 5 * 60e3]));
    readAhead({ brandId: b.id, cur, targets, since, signal: my.signal, maxAgeFor: id => ages[id] || 5 * 60e3 })
      .then(r => { if (typeof window !== 'undefined' && window.__lxPrefetch !== undefined) window.__lxPrefetch = r; })
      .catch(() => {});
  };
  timer = setTimeout(tick, 250);
}
