/* Plan: the looks the kit does not have (the tile row, the month stepper, the statement, the cost strip, the calendar
   month with layers, the live strip). Tokens only; every number keeps tabular figures. Phone at 767px. */
import { addStyles } from '../../kit.js';

const CSS = `
.pl { display: grid; gap: var(--sp-6); min-width: 0; grid-column: 1 / -1; }
.pl > * { min-width: 0; }
.pl-head { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 14px; margin: 0; font-size: var(--fs-13); color: var(--muted); }
.pl-head b { color: var(--ink); font-weight: 600; }
.pl-step { display: inline-flex; align-items: center; gap: 4px; }
.pl-step .btn { min-width: 32px; }
.pl-step b { min-width: 120px; text-align: center; font-size: var(--fs-15, 15px); color: var(--ink); }
.pl-nogoal { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 14px; margin: 0; padding: var(--sp-4) var(--sp-5); border-radius: var(--r-card); background: var(--surface); box-shadow: var(--sh-1); font-weight: 600; }
.pl-nogoal a { font-weight: 500; color: var(--brand-ink); }
.pl-tiles { display: grid; grid-template-columns: repeat(var(--tc, 4), minmax(0, 1fr)); gap: 1px; background: var(--line); border-radius: var(--r-card); overflow: hidden; box-shadow: var(--sh-1); }
.pl-tiles > .ht { background: var(--surface); padding: 14px 16px 12px; align-content: start; }
.pl-tag { display: inline-flex; align-items: center; height: 20px; padding: 0 8px; border-radius: var(--r-pill); font-size: 11.5px; font-weight: 500; background: var(--surface-3); color: var(--ink-2); }
.pl-sent { margin: var(--sp-3) 0 0; font-size: var(--fs-13); color: var(--ink-2); }
.pl-fn { margin: var(--sp-2) 0 0; font-size: var(--fs-12); color: var(--muted); }
.pl-chart .labox, .pl-chart .chwrap { width: 100%; }
.pl-chart svg { width: 100%; height: auto; display: block; }
.pl-need { display: grid; gap: var(--sp-3); }
.pl-figs { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: var(--sp-4); margin-bottom: var(--sp-3); }
.pl-figs > div { display: grid; gap: 2px; min-width: 0; }
.pl-figs small { font-size: var(--fs-12); color: var(--muted); }
.pl-figs b { font-size: 22px; font-weight: 600; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
.pl-figs span { font-size: var(--fs-12); color: var(--muted); }
.pl-two { display: grid; gap: var(--sp-4); }

/* cost status strip */
.pl-cost { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 16px; padding: var(--sp-4) var(--sp-5); background: var(--surface); border-radius: var(--r-card); box-shadow: var(--sh-1); }
.pl-cost.held { box-shadow: inset 0 0 0 1px var(--bad, #c0392b), var(--sh-1); }
.pl-cost .pl-cv { font-weight: 600; }
.pl-cost p { margin: 0; flex: 1 1 260px; font-size: var(--fs-13); color: var(--ink-2); }
.pl-cost a { font-size: var(--fs-13); color: var(--brand-ink); white-space: nowrap; }

/* statement */
.pl-st { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.pl-st th, .pl-st td { padding: 9px 8px; text-align: right; border-top: 1px solid var(--line); font-size: var(--fs-13); white-space: nowrap; }
.pl-st thead th { border-top: 0; font-size: var(--fs-12); font-weight: 600; color: var(--muted); }
.pl-st th:first-child, .pl-st td:first-child { text-align: left; white-space: normal; padding-left: 0; }
.pl-st td.trk { width: 38%; min-width: 120px; }
.pl-st .trkb { position: relative; height: 10px; border-radius: 3px; background: var(--data-track, var(--surface-3)); }
.pl-st .trkb i { position: absolute; top: 0; bottom: 0; border-radius: 3px; background: linear-gradient(180deg, var(--data-hi), var(--data-lo)); }
.pl-st tr.cost .trkb i { background: var(--data-2, var(--surface-3)); box-shadow: inset 0 0 0 1px var(--line-strong, var(--line)); }
.pl-st tr.sub td, .pl-st tr.total td { font-weight: 600; color: var(--ink); }
.pl-st tr.sub td:first-child, .pl-st tr.total td:first-child { font-weight: 600; }
.pl-st tr.neg .v { color: var(--bad); }
.pl-st small { display: block; font-size: 11.5px; font-weight: 400; color: var(--muted); white-space: normal; }
.pl-st .held { color: var(--muted); font-weight: 400; }
.pl-adds { margin: var(--sp-2) 0 0; font-size: var(--fs-12); color: var(--muted); }
.pl-be { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--sp-4); align-items: center; }
.pl-be .bul, .pl-be svg { width: 100%; max-width: 560px; }
.pl-be dl { margin: 0; display: grid; gap: 6px; min-width: 180px; }
.pl-be dt { font-size: var(--fs-12); color: var(--muted); }
.pl-be dd { margin: 0; font-size: 18px; font-weight: 600; font-variant-numeric: tabular-nums; }
.pl-fixed { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.pl-fixed td, .pl-fixed th { padding: 8px 0; border-top: 1px solid var(--line); font-size: var(--fs-13); text-align: right; }
.pl-fixed td:first-child, .pl-fixed th:first-child { text-align: left; }
.pl-fixed tfoot td { font-weight: 600; }

/* calendar */
.pl-live { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: var(--sp-3); }
.pl-lc { display: grid; gap: 4px; align-content: start; min-height: 112px; padding: var(--sp-3) var(--sp-4); border-radius: var(--r-card); background: var(--surface); box-shadow: var(--sh-1); text-align: left; font: inherit; color: inherit; border: 0; cursor: pointer; }
.pl-lc:hover { background: var(--surface-2); }
.pl-lc:focus-visible { outline: none; box-shadow: inset 0 0 0 2px var(--ember-500); }
.pl-lc small { font-size: var(--fs-12); color: var(--muted); }
.pl-lc b { font-size: 15px; font-weight: 600; }
.pl-lc .w { font-size: var(--fs-12); color: var(--ink-2); }
.pl-tools { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 12px; }
.pl-tools .sp { flex: 1; }
.pl-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.pl-chip { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 12px; border-radius: var(--r-pill); border: 1px solid var(--line); background: var(--surface); font: inherit; font-size: var(--fs-13); color: var(--ink-2); cursor: pointer; }
.pl-chip[aria-pressed="true"] { background: var(--surface-3); color: var(--ink); border-color: var(--line-strong, var(--line)); font-weight: 600; }
.pl-chip i { width: 10px; height: 10px; border-radius: 3px; background: var(--data); }
.pl-chip i.launch { background: var(--ink-2); }
.pl-chip i.send { background: transparent; box-shadow: inset 0 0 0 1.5px var(--ink-2); border-radius: 50%; }
.pl-chip i.chg { background: var(--surface-3); box-shadow: inset 0 0 0 1px var(--ink-2); }
.pl-cal { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); border-top: 1px solid var(--line); border-left: 1px solid var(--line); }
.pl-cal > .hd { padding: 6px 8px; font-size: var(--fs-12); font-weight: 600; color: var(--muted); border-right: 1px solid var(--line); border-bottom: 1px solid var(--line); }
.pl-cd { position: relative; display: flex; flex-direction: column; gap: 3px; min-height: 112px; padding: 6px; border-right: 1px solid var(--line); border-bottom: 1px solid var(--line); background: var(--surface); text-align: left; font: inherit; color: inherit; border-top: 0; border-left: 0; cursor: pointer; min-width: 0; }
.pl-cd:hover { background: var(--surface-2); }
.pl-cd:focus-visible { outline: none; box-shadow: inset 0 0 0 2px var(--ember-500); }
.pl-cd.nil { background: var(--bg-sunk, var(--surface-2)); cursor: default; }
.pl-cd.today .n { background: var(--ember-500); color: #fff; }
.pl-cd .n { align-self: flex-start; min-width: 22px; height: 22px; padding: 0 5px; border-radius: 11px; display: inline-grid; place-items: center; font-size: var(--fs-12); font-weight: 600; }
.pl-ev { display: block; max-width: 100%; padding: 2px 6px; border-radius: 4px; font-size: 11.5px; line-height: 1.3; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; background: color-mix(in srgb, var(--data) 18%, var(--surface)); color: var(--ink); }
.pl-ev.launches { background: var(--surface-3); }
.pl-ev.send { background: transparent; box-shadow: inset 0 0 0 1px var(--line-strong, var(--line)); }
.pl-ev.send.planned { box-shadow: inset 0 0 0 1px var(--line-strong, var(--line)); border: 1px dashed var(--ink-2); }
.pl-ev.chg { background: transparent; color: var(--muted); padding-left: 0; }
.pl-cd .ft { margin-top: auto; font-size: 11.5px; color: var(--muted); font-variant-numeric: tabular-nums; }
.pl-sheet { display: grid; gap: var(--sp-4); }
.pl-sheet h3 { margin: 0 0 6px; font-size: var(--fs-13); font-weight: 600; color: var(--muted); }
.pl-sheet ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 6px; }
.pl-sheet li { display: flex; flex-wrap: wrap; gap: 4px 10px; font-size: var(--fs-13); }
.pl-sheet li small { color: var(--muted); }
.pl-sheet a { color: var(--brand-ink); font-size: var(--fs-13); }
.pl-dfig { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--sp-3); }
.pl-dfig div { display: grid; gap: 2px; }
.pl-dfig small { font-size: var(--fs-12); color: var(--muted); }
.pl-dfig b { font-size: 18px; font-weight: 600; font-variant-numeric: tabular-nums; }

@media (max-width: 1180px) { .pl-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 767px) {
  .pl { gap: var(--sp-4); }
  .pl-tiles > .ht { padding: 10px 12px; }
  .pl-cal > .hd { padding: 4px 2px; text-align: center; font-size: 11px; }
  .pl-cd { min-height: 58px; padding: 3px; gap: 2px; }
  .pl-ev { font-size: 0; height: 5px; padding: 0; border-radius: 2px; }
  .pl-ev.chg { font-size: 10px; height: auto; }
  .pl-cd .ft { display: none; }
  .pl-st .pc, .pl-st .po { display: none; }
  .pl-st td.trk { width: 30%; min-width: 60px; }
  .pl-be { grid-template-columns: minmax(0, 1fr); }
  .pl-dfig b { font-size: 16px; }
}
`;
export const style = () => addStyles('plan-v6', CSS);

/* ---------- small DOM helpers the three Plan pages share ---------- */
/** The part of the hash after '?'. */
export const hashQuery = () => (typeof location !== 'undefined' ? String(location.hash).split('?')[1] || '' : '');
/** Merge params into the hash query (replaceState, no history entry). null removes a key. */
export function setParams(patch) {
  if (typeof location === 'undefined') return;
  const [path, q] = String(location.hash || '#/').split('?');
  const p = new URLSearchParams(q || '');
  for (const [k, v] of Object.entries(patch)) { if (v == null || v === '') p.delete(k); else p.set(k, v); }
  const s = p.toString();
  try { history.replaceState(history.state, '', location.pathname + location.search + path + (s ? '?' + s : '')); } catch {}
}
/** A typed or pasted ?m= on the same page (the router only fires lx:query for a change after '?'): read the page
    again when the month moved. Returns the unsubscribe for the page's cleanup. */
let unwatch = null;
export function watchMonth(month, read, onChange) {
  if (unwatch) unwatch();
  if (typeof window === 'undefined') return () => {};
  const fn = () => { if (read(hashQuery()) !== month) onChange(); };
  window.addEventListener('lx:query', fn);
  unwatch = () => { window.removeEventListener('lx:query', fn); unwatch = null; };
  return unwatch;
}
export const stopWatch = () => { if (unwatch) unwatch(); };
