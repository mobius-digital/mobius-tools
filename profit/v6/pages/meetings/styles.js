/* Meetings styles: Ember tokens only (tokens.css), no new colors. The page's own Present mode lives here: a body
   class hides the rail, the top bar and the phone tab bar and sets body text to 16px. */
export const CSS = `
.mt { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--sp-4); grid-column: 1 / -1; width: 100%; min-width: 0; }
.mt .muted { color: var(--muted); }
.mt-head { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-2) var(--sp-4); }
.mt-title { font-family: var(--display); font-size: var(--fs-24); line-height: var(--lh-24); font-weight: 600; letter-spacing: -0.01em; }
.mt-week { font-size: var(--fs-14); color: var(--ink-2); }
.mt-model { font-size: var(--fs-12); line-height: var(--lh-12); color: var(--muted); flex-basis: 100%; }
.mt-head .sp { flex: 1; }
.mt-save { font-size: var(--fs-12); color: var(--muted); min-height: 16px; }
.mt-save.bad { color: var(--bad); font-weight: 600; }
.mt-pills { display: flex; gap: var(--sp-1); overflow-x: auto; scrollbar-width: thin; padding-bottom: 2px; }
.mt-pill { flex: none; height: 28px; padding: 0 var(--sp-3); border-radius: 14px; border: 0; background: var(--bg-sunk); color: var(--ink-2); font: inherit; font-size: var(--fs-13); cursor: pointer; display: inline-flex; align-items: center; gap: 6px; }
.mt-pill:hover { color: var(--ink); background: var(--row-hover); }
.mt-pill[aria-current="step"] { background: var(--brand); color: var(--on-brand, #fff); font-weight: 600; }
.mt-pill .ic { width: 12px; height: 12px; }
.mt-step { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--sp-4); min-width: 0; }
.mt-row { display: grid; gap: var(--sp-4); grid-template-columns: repeat(2, minmax(0, 1fr)); min-width: 0; }
.mt-bh { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--sp-2) var(--sp-3); }
.mt-bh h2 { font-family: var(--display); font-size: var(--fs-20); line-height: var(--lh-20); font-weight: 600; }
.mt-bh .mt-note { font-size: var(--fs-12); color: var(--muted); }
.mt-tiles { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: var(--sp-3); margin-top: var(--sp-3); }
.mt-read { margin-top: var(--sp-3); font-size: var(--fs-14); white-space: pre-line; color: var(--ink-2); }
.mt-none { display: flex; align-items: center; gap: var(--sp-3); flex-wrap: wrap; }
.mt-err { display: flex; align-items: center; gap: var(--sp-2); color: var(--ink-2); font-size: var(--fs-13); }
.mt-err .ic { width: 14px; height: 14px; color: var(--warn); }
.mt-list { list-style: none; margin: 0; padding: 0; display: grid; }
.mt-list li { display: flex; align-items: center; gap: var(--sp-2); min-height: 36px; border-bottom: 1px solid var(--line); font-size: var(--fs-13); }
.mt-list li:last-child { border-bottom: 0; }
.mt-list .mt-t { flex: 1; min-width: 0; }
.mt-list .mt-w { color: var(--muted); font-size: var(--fs-12); white-space: nowrap; }
.mt-list .late { color: var(--bad); font-weight: 600; }
.mt-list .off .mt-t { text-decoration: line-through; color: var(--muted); }
.mt-x { border: 0; background: none; color: var(--muted); cursor: pointer; width: 28px; height: 28px; border-radius: var(--r-ctl); display: inline-grid; place-items: center; }
.mt-x:hover { color: var(--ink); background: var(--row-hover); }
.mt-x .ic { width: 12px; height: 12px; }
.mt-cols { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--sp-3); }
.mt-col h3 { font-size: var(--fs-12); color: var(--muted); font-weight: 600; margin-bottom: var(--sp-1); }
.mt-col ul { list-style: none; margin: 0; padding: 0; }
.mt-col li { font-size: var(--fs-13); min-height: 32px; padding: 4px 0; border-bottom: 1px solid var(--line); }
.mt-col li small { display: block; color: var(--muted); font-size: var(--fs-12); }
.mt-ch { list-style: none; margin: 0; padding: 0; }
.mt-ch li { display: grid; grid-template-columns: 76px 18px minmax(0, 1fr); gap: var(--sp-2); align-items: start; min-height: 40px; padding: 6px 0; border-bottom: 1px solid var(--line); font-size: var(--fs-13); }
.mt-ch li:last-child { border-bottom: 0; }
.mt-ch b { font-weight: 600; display: block; }
.mt-ch .mt-why { display: block; color: var(--ink-2); }
.mt-ads { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--sp-3); }

/* the typed band */
.mt-band { background: var(--surface); border-radius: var(--r-card); box-shadow: var(--sh-2, var(--sh-1)), 0 0 0 1px var(--line); padding: var(--sp-4) var(--sp-5); }
.mt-band h2 { font-size: var(--fs-14); font-weight: 600; margin-bottom: var(--sp-3); }
.mt-band-g { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sp-4); }
.mt-box { display: grid; gap: 4px; min-width: 0; }
.mt-box label, .mt-box .mt-bl { font-size: var(--fs-13); font-weight: 600; }
.mt-box .mt-goes { font-size: 12px; line-height: 16px; color: var(--muted); }
.mt-box textarea, .mt-box input[type=text] { width: 100%; font: inherit; font-size: var(--fs-14); color: var(--ink); background: var(--bg-sunk); border: 1px solid var(--line); border-radius: var(--r-ctl); padding: 8px 10px; resize: vertical; min-height: 36px; }
.mt-box textarea { min-height: 64px; }
.mt-box textarea:focus, .mt-box input:focus { outline: 2px solid var(--focus, var(--brand)); outline-offset: 1px; }
.mt-box textarea[readonly], .mt-box input[readonly] { opacity: .7; }
.mt-notes summary { cursor: pointer; font-size: var(--fs-13); font-weight: 600; }
.mt-notes[open] summary { margin-bottom: var(--sp-2); }

.mt-foot { display: flex; align-items: center; gap: var(--sp-3); flex-wrap: wrap; }
.mt-foot .sp { flex: 1; }
.mt-foot .mt-will { font-size: var(--fs-13); color: var(--ink-2); }

/* scoreboard */
.mt-tw { overflow-x: auto; }
.mt-sb { width: 100%; border-collapse: collapse; font-size: var(--fs-13); }
.mt-sb th, .mt-sb td { text-align: left; padding: 0 var(--sp-2); height: 40px; border-bottom: 1px solid var(--line); white-space: nowrap; }
.mt-sb thead th { font-size: var(--fs-12); color: var(--muted); font-weight: 600; height: 32px; }
.mt-sb .n { text-align: right; font-variant-numeric: tabular-nums; }
.mt-sb tbody tr { cursor: pointer; }
.mt-sb tbody tr:hover { background: var(--row-hover); }
.mt-sb .under { color: var(--bad); font-weight: 600; }
.mt-sb small { color: var(--muted); font-size: var(--fs-12); margin-left: 4px; }

/* finish */
.mt-fin { list-style: none; margin: 0; padding: 0; }
.mt-fin li { display: flex; flex-wrap: wrap; gap: var(--sp-2) var(--sp-3); align-items: baseline; min-height: 36px; padding: 6px 0; border-bottom: 1px solid var(--line); font-size: var(--fs-14); }
.mt-fin li b { min-width: 160px; }
.mt-fin a { font-size: var(--fs-13); }
.mt-warn { color: var(--warn); font-size: var(--fs-13); }

@media (max-width: 1099px) { .mt-tiles { grid-template-columns: repeat(3, minmax(0, 1fr)); } .mt-ads { grid-template-columns: repeat(2, minmax(0, 1fr)); } .mt-cols { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 767px) {
  .mt-tiles, .mt-row, .mt-band-g { grid-template-columns: minmax(0, 1fr); }
  .mt-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .mt-band { padding: var(--sp-3); }
  .mt-ch li { grid-template-columns: 64px 18px minmax(0, 1fr); }
}

/* Present: the call on a shared screen */
body.mt-present .rail, body.mt-present .top, body.mt-present .tabbar, body.mt-present .mstrip, body.mt-present .phead { display: none !important; }
body.mt-present .mt { font-size: 16px; }
body.mt-present .mt-box textarea, body.mt-present .mt-box input, body.mt-present .mt-list li, body.mt-present .mt-ch li, body.mt-present .mt-sb { font-size: 16px; }
body.mt-present .mt-notes { display: none; }
`;
