/* Ask panel styles: tokens only (tokens.css), no new colors, so light and dark come for free.
   1800px and wider: the panel docks at the right and the page narrows to make room (body.lx-ask-on .main).
   768 to 1799px: it lies over the page from the right, so the top bar keeps its words (the brand, the dates) and the
   charts keep their size (audit DESIGN-7: docked at 1280 to 1440 the bar shrank to bare icons). Under 768px: a bottom sheet over a dimmed page. */
export const PANEL_W = 420;
export const DOCK_MIN = 1800;

export const CSS = `
.ask-panel { position: fixed; top: 0; right: 0; bottom: 0; width: ${PANEL_W}px; max-width: 100vw; z-index: 45; display: flex; flex-direction: column;
  background: var(--surface); color: var(--ink); box-shadow: -1px 0 0 var(--line-strong), var(--sh-3); outline: none; }
.ask-panel[hidden], .ask-scrim[hidden] { display: none; }
.ask-scrim { display: none; }
@media (min-width: ${DOCK_MIN}px) {
  body.lx-ask-on .main { padding-right: ${PANEL_W}px; }
  .ask-panel { box-shadow: -1px 0 0 var(--line-strong); }
}

.ask-h { display: flex; align-items: center; gap: var(--sp-3); padding: var(--sp-4) var(--sp-4) var(--sp-3) var(--sp-5); box-shadow: 0 1px 0 var(--line); }
.ask-gem { flex: none; width: 32px; height: 32px; border-radius: 10px; display: grid; place-items: center; background: var(--grad); color: var(--on-brand); }
.ask-gem .ic { width: 18px; height: 18px; }
.ask-t { flex: 1; min-width: 0; display: grid; gap: 1px; }
.ask-t h2 { margin: 0; font-size: var(--fs-16); line-height: var(--lh-16); font-weight: 650; letter-spacing: -.01em; }
.ask-t p { margin: 0; font-size: var(--fs-12); line-height: var(--lh-12); color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.ask-b { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; padding: var(--sp-4) var(--sp-5); display: grid; align-content: start; gap: var(--sp-4); }
.ask-ctx { display: flex; gap: var(--sp-2); align-items: flex-start; margin: 0; font-size: var(--fs-12); line-height: 1.45; color: var(--muted); }
.ask-ctx .ic { width: 15px; height: 15px; flex: none; margin-top: 1px; }
.ask-sug { display: flex; flex-wrap: wrap; gap: var(--sp-2); align-items: center; }
.ask-sug .lab { width: 100%; font-size: var(--fs-12); font-weight: 600; color: var(--muted); }
.ask-try { border: 0; cursor: pointer; padding: 7px 12px; border-radius: var(--r-pill); background: var(--surface); box-shadow: inset 0 0 0 1px var(--line-strong);
  font: inherit; font-size: var(--fs-13); font-weight: 500; color: var(--ink-2); text-align: left; line-height: 1.35; max-width: 100%; }
@media (hover: hover) { .ask-try:hover { background: var(--row-hover); color: var(--ink); } }
.ask-try:focus-visible { outline: none; box-shadow: inset 0 0 0 1px var(--ember-500), 0 0 0 3px var(--ember-100); }
.ask-try[aria-disabled="true"] { opacity: .55; cursor: default; }

.ask-list { display: grid; gap: var(--sp-5); min-width: 0; }
.ask-list:empty { display: none; }
.ask-a { display: grid; gap: var(--sp-2); min-width: 0; }
.ask-q { display: flex; justify-content: flex-end; }
.ask-q span { max-width: 88%; padding: 9px 14px; border-radius: 16px 16px 4px 16px; background: var(--ink); color: var(--bg); font-size: var(--fs-14); font-weight: 500; line-height: 1.4; overflow-wrap: anywhere; }
.ask-card { display: grid; gap: var(--sp-3); padding: var(--sp-4); border-radius: var(--r-card); background: var(--surface-2); box-shadow: inset 0 0 0 1px var(--line); min-width: 0; }
.ask-by { font-size: var(--fs-11); font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--brand-ink); }
.ask-w { display: grid; gap: var(--sp-2); font-size: var(--fs-14); line-height: 1.5; color: var(--ink-2); overflow-wrap: anywhere; }
.ask-w p { margin: 0; }
.ask-a.err .ask-w { color: var(--bad); }
.ask-foot { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-2) var(--sp-3); padding-top: var(--sp-3); border-top: 1px solid var(--line); }
.ask-foot:empty { display: none; }
.ask-src, .ask-cost { font-size: var(--fs-12); color: var(--muted); }
.ask-sp { flex: 1; }
.ask-open { font-size: var(--fs-13); font-weight: 600; color: var(--ink); text-decoration: none; }
.ask-open:hover { text-decoration: underline; text-underline-offset: 3px; }

.ask-p { display: grid; gap: var(--sp-2); padding: var(--sp-3) var(--sp-4); border-radius: 14px; background: var(--surface); box-shadow: inset 0 0 0 1px var(--line-strong); }
.ask-p-k { font-size: var(--fs-11); font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); }
.ask-p b { font-size: var(--fs-14); font-weight: 600; color: var(--ink); line-height: 1.4; }
.ask-p ul, .ask-p ol { margin: 0; padding-left: 18px; display: grid; gap: 2px; font-size: var(--fs-13); color: var(--ink-2); line-height: 1.45; }
.ask-p ol small { display: block; color: var(--muted); font-size: var(--fs-12); }
.ask-p-act { display: flex; gap: var(--sp-2); flex-wrap: wrap; padding-top: var(--sp-1); }
.ask-p-st { margin: 0; font-size: var(--fs-13); line-height: 1.45; color: var(--ink-2); white-space: pre-line; }
.ask-p-st.good { color: var(--good); }
.ask-p-st.bad { color: var(--bad); }
.ask-p-st.warn { color: var(--warn); }
.ask-p.warn { box-shadow: inset 0 0 0 1px var(--warn-dot); background: var(--warn-bg); }
.ask-p-st.quiet { color: var(--muted); }

.ask-wait { margin: 0; display: flex; gap: var(--sp-2); align-items: center; font-size: var(--fs-13); color: var(--muted); }
.ask-wait[hidden] { display: none; }
.ask-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--ember-500); flex: none; animation: ask-pulse 1.2s ease-in-out infinite; }
@keyframes ask-pulse { 0%, 100% { opacity: .35; } 50% { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .ask-dot { animation: none; } }

.ask-f { padding: var(--sp-3) var(--sp-4) var(--sp-4); box-shadow: 0 -1px 0 var(--line); display: grid; gap: var(--sp-2); background: var(--surface); }
.ask-row { display: flex; gap: var(--sp-2); align-items: flex-end; }
/* the box takes the row, the button keeps its own width (audit DESIGN-6: a phone button rule stretched it) */
.ask-in { flex: 1 1 auto; width: 0; min-width: 0; min-height: 40px; max-height: 160px; resize: none; box-sizing: border-box; padding: 9px 12px; border: 0; border-radius: var(--r-ctl);
  background: var(--surface); color: var(--ink); font: inherit; font-size: var(--fs-14); line-height: 1.45; box-shadow: inset 0 0 0 1px var(--line-strong); }
.ask-in::placeholder { color: var(--faint); }
.ask-in:focus-visible { outline: none; box-shadow: inset 0 0 0 1px var(--ember-500), 0 0 0 3px var(--ember-100); }
.ask-row .btn { flex: none; width: auto; height: 40px; }
.ask-note { margin: 0; font-size: var(--fs-11); line-height: var(--lh-11); color: var(--muted); }

@media (max-width: 767px) {
  .ask-panel { top: auto; left: 0; width: auto; height: min(86vh, 720px); border-radius: var(--r-card) var(--r-card) 0 0; padding-bottom: env(safe-area-inset-bottom); box-shadow: var(--sh-3); }
  .ask-scrim { display: block; position: fixed; inset: 0; z-index: 44; background: var(--scrim); }
  .ask-grab { width: 36px; height: 4px; border-radius: 2px; background: var(--line-strong); margin: 8px auto 0; flex: none; }
  .ask-h { padding: var(--sp-2) var(--sp-3) var(--sp-3) var(--sp-4); }
  .ask-b { padding: var(--sp-3) var(--sp-4); }
  .ask-in { font-size: 16px; }
  .ask-row .btn { flex: none; width: auto; min-height: var(--hit); height: var(--hit); }
}
@media (min-width: 768px) { .ask-grab { display: none; } }
@media print { .ask-panel, .ask-scrim { display: none; } body.lx-ask-on .main { padding-right: 0; } }
body.mt-present .ask-panel, body.mt-present .ask-scrim { display: none; }
body.mt-present.lx-ask-on .main { padding-right: 0; }
`;
