/* Agency > Automations, the new look: the page's own layout (the parts' styles live in v7-system.css). Added by
   index.js. Ember is the builder's alone (its AI rim and its one button); the switches here are ink when on.
   Rows brighten on hover and press to .985; nothing lifts (DESIGN 6, motion crisp). */
export const AUTO7_CSS = `
.au7 { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; max-width: 100%; padding-top: 8px; }
.au7 > *, .au7 .l7-card > * { min-width: 0; }
.au7-ans { margin: -8px 0 0; color: var(--ink-2); font-size: var(--t2); }

/* row 1: the workspace switch beside the builder */
.au7-top { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: var(--gap); align-items: stretch; }
.au7-top.solo { grid-template-columns: minmax(0, 1fr); }
.au7-rl { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.au7-rl li { display: grid; gap: 2px; }
.au7-rl li span { color: var(--muted); font-size: 13px; }
.au7-pw { justify-content: flex-start; }
.au7-pw-b { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 0 12px 8px; }
.au7-pw-st { font-family: var(--display); font-size: var(--t4); font-weight: 700; letter-spacing: -.02em; line-height: 1; }
.au7-pw-p { margin: 0; padding: 4px 12px 12px; color: var(--ink-2); font-size: var(--t2); line-height: 1.45; text-wrap: pretty; }
.au7-pw-who { font-size: var(--t1); color: var(--muted); padding: 0 12px 8px; }

/* the builder (the one AI card on the page) */
.au7-bd { gap: 0; }
.au7-bd-f { display: grid; gap: 8px; padding: 0 12px 12px; }
.au7-bd-f label { font-size: var(--t1); font-weight: 600; color: var(--ink-2); }
.au7-ta { height: auto; min-height: 88px; padding: 12px 14px; line-height: 1.45; resize: vertical; font-size: 16px; }
@media (min-width: 601px) { .au7-ta { font-size: var(--t2); } }
.au7-bd-h { font-size: var(--t1); color: var(--muted); margin: 0; }
.au7-bd-a { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 0 12px 12px; }
.au7-bd-out { margin: 0 12px 12px; padding: 12px 14px; border-radius: var(--r2); background: color-mix(in oklab, var(--ink) 5%, transparent); display: grid; gap: 8px; }
.au7-bd-out p { margin: 0; font-size: var(--t2); color: var(--ink-2); line-height: 1.45; }
.au7-bd-out.bad p { color: var(--bad); }
.au7-bd-out .au7-s { font-size: var(--t2); }

/* one automation as its sentence; the words a person can change are bold and underlined (ink, never ember) */
.au7-s { margin: 0; font-size: 15px; line-height: 1.5; color: var(--ink-2); text-wrap: pretty; }
.au7-s b { color: var(--ink); font-weight: 600; text-decoration: underline; text-decoration-color: color-mix(in oklab, var(--ink) 35%, transparent); text-decoration-thickness: 1.5px; text-underline-offset: 3px; }
.au7-s.big { font-family: var(--display); font-size: var(--t3); font-weight: 600; line-height: 1.4; color: var(--ink-2); letter-spacing: -.005em; }
.au7-s.big b { font-weight: 700; }
.au7-s.dim { color: var(--muted); }
.au7-s.dim b { color: inherit; font-weight: 500; text-decoration: none; }

/* rows: sentence | switch. The sentence's button stretches over the row (::after); the switch sits above it */
.au7-list { display: grid; gap: 2px; padding: 0 4px 4px; }
.au7-row { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px 20px; align-items: center; padding: 14px 12px; border-radius: var(--r3);
  transition: background-color var(--d-fast) var(--ease-out), transform var(--d-press) var(--ease-out); }
.au7-row + .au7-row { box-shadow: inset 0 1px 0 var(--line); }
@media (hover: hover) { .au7-row.go:hover { background: var(--row-hover); } }
.au7-row.go:has(.au7-open:active) { transform: scale(.985); background: var(--row-hover); }
.au7-row:has(.au7-open:focus-visible) { box-shadow: var(--focus); }
.au7-open { all: unset; display: grid; gap: 6px; min-width: 0; cursor: pointer; }
.au7-open::after { content: ''; position: absolute; inset: 0; border-radius: inherit; }
.au7-row:not(.go) .au7-open { cursor: default; }
.au7-row:not(.go) .au7-open::after { display: none; }
.au7-h { display: grid; gap: 4px; margin-bottom: calc(var(--gap) * -.5); padding: 0 4px; }
.au7-h h2 { margin: 0; font-family: var(--display); font-size: var(--t4); font-weight: 700; letter-spacing: -.02em; line-height: 1.1; }
.au7-h p { margin: 0; color: var(--ink-2); font-size: var(--t2); }
.au7-meta { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: var(--t1); color: var(--muted); align-items: center; }
.au7-meta > span { display: inline-flex; gap: 6px; align-items: center; min-width: 0; }
.au7-meta .ic { width: 14px; height: 14px; flex: none; }
.au7-meta b { color: var(--ink-2); font-weight: 600; }
.au7-last { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; font-size: var(--t1); color: var(--muted); }
.au7-last b { color: var(--ink-2); font-weight: 600; }
.au7-side { position: relative; z-index: 1; display: flex; align-items: center; gap: 10px; }
.au7-side small { font-size: var(--t1); color: var(--muted); white-space: nowrap; }
.au7-tag { font-size: var(--t1); font-weight: 500; padding: 3px 9px; border-radius: var(--pill); color: var(--ink-2); background: color-mix(in oklab, var(--ink) 7%, transparent); white-space: nowrap; }
.au7-tag.good { color: var(--good); background: var(--good-bg); }
.au7-tag.bad { color: var(--bad); background: var(--bad-bg); }
.au7-tag.warn { color: var(--ink); background: color-mix(in oklab, var(--ink) 12%, transparent); }

/* the switch (role=switch): flat track, a knob that slides; ink when on (ember is the builder's) */
.au7-sw { position: relative; flex: none; width: 52px; height: 32px; border-radius: var(--pill); border: 1px solid color-mix(in oklab, var(--ink) 16%, transparent);
  background: color-mix(in oklab, var(--ink) 10%, var(--surface)); cursor: pointer; transition: background-color var(--d-fast) var(--ease-out), transform var(--d-press) var(--ease-out); }
.au7-sw i { position: absolute; top: 3px; left: 3px; width: 24px; height: 24px; border-radius: 50%; background: var(--surface); box-shadow: 0 1px 3px var(--shade-s); transition: transform var(--d-fast) var(--spring); }
.au7-sw[aria-checked='true'] { background: var(--ink); border-color: var(--ink); }
.au7-sw[aria-checked='true'] i { transform: translateX(20px); }
.au7-sw:active { transform: scale(.97); }
.au7-sw:disabled { opacity: .5; cursor: default; }
.au7-sw:focus-visible { outline: 2px solid var(--ink); outline-offset: 3px; }

/* the library: one card per thing it watches, two across */
/* two stacks, groups dealt left and right, so a short card leaves no hole and opening "not ready" only grows its own stack */
.au7-lib { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--gap); align-items: start; }
.au7-stack { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; }
.au7-lib .l7-card-h p { flex-basis: 100%; order: 3; margin: -6px 0 0; font-size: var(--t1); color: var(--muted); }
.au7-lib .l7-card-h .l7-win { order: 2; }
.au7-more { padding: 0 4px 4px; }
.au7-more > summary { list-style: none; display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 12px; border-radius: var(--pill); cursor: pointer; font-size: var(--t2); font-weight: 600; color: var(--ink-2); }
.au7-more > summary::-webkit-details-marker { display: none; }
.au7-more > summary .ic { width: 16px; height: 16px; transition: transform var(--d-fast) var(--ease-out); }
.au7-more[open] > summary .ic { transform: rotate(180deg); }
@media (hover: hover) { .au7-more > summary:hover { background: var(--row-hover); color: var(--ink); } }
.au7-more > summary:focus-visible { box-shadow: var(--focus); outline: none; }
.au7-none { margin: 0; padding: 4px 16px 12px; font-size: var(--t2); color: var(--ink-2); }
.au7-row.wait { grid-template-columns: minmax(0, 1fr); }
.au7-row .au7-chg { position: relative; z-index: 1; justify-self: start; height: 32px; padding: 0 10px; margin-left: -10px; }

/* the editor (a sheet) */
.au7-ed { display: grid; gap: 20px; }
.au7-ed-s { padding: 16px; border-radius: var(--r2); background: color-mix(in oklab, var(--ink) 5%, transparent); }
.au7-ed-from { margin: 0; font-size: var(--t1); color: var(--muted); }
.au7-ed-from b { color: var(--ink-2); }
.au7-sec { display: grid; gap: 10px; }
.au7-sec > h3 { margin: 0; font-family: var(--display); font-size: var(--t3); font-weight: 700; letter-spacing: -.01em; }
.au7-sec > p { margin: -4px 0 0; font-size: var(--t1); color: var(--muted); }
.au7-fl { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 12px; align-items: start; }
.au7-item { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 12px; align-items: end; padding: 12px; border-radius: var(--r2); box-shadow: inset 0 0 0 1px var(--line); }
.au7-item .au7-fl { grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); }
.au7-item > p { grid-column: 1 / -1; margin: 0; font-size: var(--t1); color: var(--muted); }
.au7-add { display: flex; flex-wrap: wrap; gap: 8px; }
.au7-notes { margin: 0; padding-left: 18px; display: grid; gap: 4px; font-size: var(--t1); color: var(--ink-2); }
.au7-try { display: grid; gap: 6px; padding: 12px 14px; border-radius: var(--r2); background: color-mix(in oklab, var(--ink) 5%, transparent); font-size: var(--t2); }
.au7-try ul { margin: 0; padding-left: 18px; display: grid; gap: 4px; }
.au7-err { margin: 0; color: var(--bad); font-size: var(--t2); font-weight: 500; }
.au7-ed-a { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; align-items: center; padding-top: 12px; box-shadow: inset 0 1px 0 var(--line); }
.au7-ed-a .gap { flex: 1; }

/* the run log: the sentence and what it did wrap (two lines of the sentence, the rest on hover), no sideways scroll */
@container (min-width: 601px) {
  .au7-log .l7-tbl table { table-layout: fixed; width: 100%; }
  .au7-log .l7-tbl :is(th, td) { vertical-align: top; white-space: normal; }
  .au7-log .l7-tbl :is(th, td):nth-child(1) { width: 112px; }
  .au7-log .l7-tbl :is(th, td):nth-child(2) { width: 38%; }
  .au7-log .l7-tbl :is(th, td):nth-child(4) { width: 172px; }
}
.au7-phn { font-weight: 500; font-size: var(--t1); color: var(--ink-2); margin-top: 2px; white-space: normal; }
.au7-nm { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; color: var(--ink); }
.au7-log small { display: block; color: var(--muted); font-size: var(--t1); }
.au7-did { color: var(--ink-2); }

@media (max-width: 1000px) { .au7-top { grid-template-columns: minmax(0, 1fr); } .au7-lib { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 600px) {
  .au7-row { grid-template-columns: minmax(0, 1fr); padding: 14px 8px; }
  .au7-side { justify-content: space-between; }
  .au7-s.big { font-size: 17px; }
  .au7-item { grid-template-columns: minmax(0, 1fr); }
  .au7-ed-a .l7-btn { flex: 1 1 auto; }
}
`;
