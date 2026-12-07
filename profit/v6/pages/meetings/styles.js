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

/* By platform on a brand step: Platform, Spend, Sales, ROAS; the Total row is the sum of the rows */
.mt-pt { width: 100%; border-collapse: collapse; font-size: var(--fs-13, 13px); font-variant-numeric: tabular-nums; }
.mt-pt th, .mt-pt td { padding: 9px 10px; text-align: left; white-space: nowrap; box-shadow: inset 0 -1px 0 var(--line); }
.mt-pt thead th { font-size: 12px; font-weight: 500; color: var(--muted); }
.mt-pt tbody th { font-weight: 400; }
.mt-pt .n { text-align: right; }
.mt-pt tr.rest th, .mt-pt tr.rest td, .mt-pt .muted { color: var(--muted); }
.mt-pt tfoot th, .mt-pt tfoot td { font-weight: 600; box-shadow: none; }
.mt-pt-ch { display: inline-flex; align-items: center; gap: 8px; color: inherit; text-decoration: none; }
.mt-pt-ch small { color: var(--muted); font-size: 12px; }
a.mt-pt-ch:hover span { text-decoration: underline; }
.mt-pt-note { margin: 6px 0 0; font-size: 12px; color: var(--muted); }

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
.mt-sb .c-brand .c-strat, .mt-sb .c-mer small { display: block; margin-left: 0; font-weight: 400; line-height: 1.3; }
.mt-sb tbody th.c-brand, .mt-sb td.c-mer { padding-top: 4px; padding-bottom: 4px; }
.mt-sb td.c-none { color: var(--muted); text-align: left; white-space: normal; }

/* finish */
.mt-fin { list-style: none; margin: 0; padding: 0; }
.mt-fin li { display: flex; flex-wrap: wrap; gap: var(--sp-2) var(--sp-3); align-items: baseline; min-height: 36px; padding: 6px 0; border-bottom: 1px solid var(--line); font-size: var(--fs-14); }
.mt-fin li b { min-width: 160px; }
.mt-fin a { font-size: var(--fs-13); }
.mt-warn { color: var(--warn); font-size: var(--fs-13); }

/* the clock bar (B4): a 4px track of the planned minutes, elapsed in the ember fill, a tick per step */
.mt-clock { display: grid; gap: 6px; }
.mt-clock-track { position: relative; height: 4px; border-radius: 2px; background: var(--bg-sunk); overflow: hidden; }
.mt-clock-fill { position: absolute; left: 0; top: 0; bottom: 0; width: 0; background: var(--brand); border-radius: 2px; transition: width .4s ease; }
.mt-clock-tick { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--line); }
.mt-clock.over .mt-clock-fill { background: var(--warn); }
.mt-clock.over .mt-clock-l { color: var(--warn); font-weight: 600; }
.mt-clock-row { display: flex; align-items: center; gap: var(--sp-2); font-size: var(--fs-12); color: var(--muted); }
.mt-clock-row .sp { flex: 1; }
.mt-clock-l { font-variant-numeric: tabular-nums; }
.mt-clock-min { font: inherit; font-size: var(--fs-12); color: var(--ink-2); background: var(--bg-sunk); border: 1px solid var(--line); border-radius: var(--r-ctl); height: 28px; padding: 0 6px; }
.mt-pager .mt-pg { display: none; }
.mt-fold-n { color: var(--muted); font-weight: 400; }
@media (prefers-reduced-motion: reduce) { .mt-clock-fill { transition: none; } }

/* Past meetings (B4) */
.mt-past { list-style: none; margin: 0; padding: 0; }
.mt-past li { border-bottom: 1px solid var(--line); }
.mt-past li:last-child { border-bottom: 0; }
.mt-past-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px var(--sp-3); align-items: center; padding: 10px 0; min-height: 44px; color: inherit; text-decoration: none; }
a.mt-past-row:hover .mt-past-t { color: var(--brand); }
.mt-past-t { font-size: var(--fs-14); font-weight: 600; min-width: 0; overflow-wrap: anywhere; }
.mt-past-s { grid-column: 1; font-size: var(--fs-12); color: var(--muted); }
.mt-past-r { grid-row: 1 / span 2; grid-column: 2; display: flex; align-items: center; gap: var(--sp-2); }
a.mt-past-row .mt-past-r > .ic { width: 16px; height: 16px; color: var(--muted); transform: rotate(-90deg); }
.mt-pull { display: grid; gap: var(--sp-2); padding: 0 0 var(--sp-3); }
.mt-pull label { display: flex; align-items: flex-start; gap: var(--sp-2); font-size: var(--fs-13); min-height: 32px; }
.mt-pull label input { margin-top: 3px; }
.mt-pull small { display: block; color: var(--muted); }
.mt-typed h3 { font-size: var(--fs-14); font-weight: 600; margin: var(--sp-2) 0 var(--sp-1); }
.mt-typed dl { margin: 0; display: grid; gap: var(--sp-2); }
.mt-typed dt { font-size: var(--fs-12); color: var(--muted); font-weight: 600; }
.mt-typed dd { margin: 0; font-size: var(--fs-14); }
.mt-typed dd ul { margin: 0; padding-left: 1.1em; }
.mt-back { display: inline-flex; align-items: center; gap: 6px; font-size: var(--fs-13); min-height: 32px; }

@media (max-width: 1099px) { .mt-tiles { grid-template-columns: repeat(3, minmax(0, 1fr)); } .mt-ads { grid-template-columns: repeat(2, minmax(0, 1fr)); } .mt-cols { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
/* the phone (B4): one column, only the pill row (and the best ads strip) moves sideways, nothing else; 44px targets */
@media (max-width: 767px) {
  .mt { gap: var(--sp-3); }
  .mt-row, .mt-band-g { grid-template-columns: minmax(0, 1fr); }
  .mt-title { font-size: var(--fs-20); line-height: var(--lh-20); }
  .mt-model, .mt-dup, .mt-present-b { display: none; }
  .mt-pills { overflow-x: auto; margin: 0 calc(-1 * var(--sp-4)); padding: 0 var(--sp-4) 2px; scroll-snap-type: x proximity; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
  .mt-pills::-webkit-scrollbar { display: none; }
  .mt-pill { min-height: 44px; height: 44px; padding: 0 var(--sp-4); border-radius: 22px; font-size: var(--fs-14); scroll-snap-align: start; }
  .mt-clock-min { height: 44px; min-height: 44px; }
  .mt-clock-row .btn { min-height: 44px; }
  .mt-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .mt-tiles > * { order: 2; min-width: 0; }
  .mt-tiles > :nth-child(1) { order: 0; grid-column: 1 / -1; }
  .mt-tiles > :nth-child(3) { order: 1; grid-column: 1 / -1; }
  .mt-tiles > :nth-child(5) { grid-column: 1 / -1; }
  .mt-ads { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; gap: var(--sp-3); margin: 0 calc(-1 * var(--sp-4)); padding: 0 var(--sp-4) 4px; scrollbar-width: none; }
  .mt-ads::-webkit-scrollbar { display: none; }
  .mt-ads > * { flex: 0 0 72%; min-width: 0; scroll-snap-align: start; }
  .mt-cols { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .mt-fold { background: var(--surface); border-radius: var(--r-card); box-shadow: var(--sh-1), 0 0 0 1px var(--line); }
  .mt-fold > summary { list-style: none; display: flex; align-items: center; gap: var(--sp-2); min-height: 44px; padding: 0 var(--sp-4); font-size: var(--fs-14); font-weight: 600; cursor: pointer; }
  .mt-fold > summary::-webkit-details-marker { display: none; }
  .mt-fold > summary .mt-fold-t { flex: 1; }
  .mt-fold > summary .ic { width: 14px; height: 14px; color: var(--muted); transition: transform .2s ease; }
  .mt-fold[open] > summary .ic { transform: rotate(180deg); }
  .mt-fold > .eb { box-shadow: none; background: none; padding-top: 0; }
  .mt-fold > .eb > .eb-h .eb-t { display: none; }
  .mt-band { position: static; padding: var(--sp-3); }
  .mt-box textarea, .mt-box input[type=text] { min-height: 44px; font-size: 16px; }
  .mt-x { width: 44px; height: 44px; }
  .mt-list li, .mt-fin li { min-height: 44px; }
  .mt-list input[type=checkbox] { width: 22px; height: 22px; }
  .mt-notes summary { min-height: 44px; display: flex; align-items: center; }
  .mt-ch li { grid-template-columns: 64px 18px minmax(0, 1fr); }
  .mt-fin li b { min-width: 0; flex-basis: 100%; }
  /* the scoreboard: each brand is a two line row (name and report state, then the numbers), no sideways table */
  .mt-tw { overflow: visible; }
  .mt-sb, .mt-sb tbody { display: block; }
  .mt-sb thead { display: none; }
  .mt-sb tr { display: flex; flex-wrap: wrap; align-items: center; gap: 2px var(--sp-3); padding: 10px var(--sp-4); min-height: 44px; border-bottom: 1px solid var(--line); }
  .mt-sb th, .mt-sb td { height: auto; padding: 0; border: 0; white-space: normal; text-align: left; }
  .mt-sb .c-brand { flex: 1 1 60%; font-size: var(--fs-14); font-weight: 600; }
  .mt-sb .c-rep { flex: none; }
  .mt-sb .c-brand .c-strat, .mt-sb .c-spend, .mt-sb .c-nc, .mt-sb .c-cac { display: none; }
  .mt-sb .c-sales { order: 2; flex-basis: auto; }
  .mt-sb .c-vs { order: 3; color: var(--muted); }
  .mt-sb .c-mer { order: 4; }
  .mt-sb .c-tasks { order: 5; color: var(--ink-2); }
  .mt-sb .c-sales, .mt-sb .c-mer, .mt-sb .c-tasks { font-size: var(--fs-13); }
  .mt-sb td[data-l]::before { content: attr(data-l) ' '; color: var(--muted); font-size: var(--fs-12); }
  .mt-sb .c-sales { margin-left: 0; }
  .mt-sb tr::after { content: ''; order: 1; flex-basis: 100%; height: 0; }
  /* the sticky foot: Back, "3 of 9 brands", Next, above the tab bar */
  .mt-pager { position: sticky; bottom: calc(var(--tabbar-h) + env(safe-area-inset-bottom)); z-index: 5; margin: 0 calc(-1 * var(--sp-4)); padding: var(--sp-2) var(--sp-4); background: color-mix(in srgb, var(--bg) 88%, transparent); -webkit-backdrop-filter: blur(16px); backdrop-filter: blur(16px); box-shadow: 0 -1px 0 var(--line); flex-wrap: nowrap; }
  .mt-pager .mt-where, .mt-pager .mt-will, .mt-pager > .sp { display: none; }
  .mt-pager .mt-pg { display: block; flex: 1; text-align: center; font-size: var(--fs-13); color: var(--ink-2); font-variant-numeric: tabular-nums; }
  .mt-pager .btn, .mt-foot .btn, .mt-head .btn { min-height: 44px; }
  .mt-past-row { min-height: 56px; }
}

/* Present: the call on a shared screen */
body.mt-present .rail, body.mt-present .top, body.mt-present .tabbar, body.mt-present .mstrip, body.mt-present .phead { display: none !important; }
body.mt-present .mt { font-size: 16px; }
body.mt-present .mt-box textarea, body.mt-present .mt-box input, body.mt-present .mt-list li, body.mt-present .mt-ch li, body.mt-present .mt-sb { font-size: 16px; }
body.mt-present .mt-notes { display: none; }
body.mt-present .mt-clock-slot { display: none; }
`;
