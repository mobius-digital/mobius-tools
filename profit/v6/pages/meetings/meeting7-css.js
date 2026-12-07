/* Meetings on the v7 look: a layer over styles.js, scoped under html[data-look="v7"] .mt7, added only when isV7().
   The call screen keeps every class meeting.js draws; this file only restyles them, plus the v7 parts (clock7.js,
   the figures line, the decisions card). Order of the page (page plan): head with the clock, the steps, the step and
   its typed band, decisions so far, Back / Next. Past meetings on v7 is past7.js (its own layout at the end). */
const S = 'html[data-look="v7"] .mt7';
export const MEET7_CSS = `
${S} { gap: var(--gap); }
${S} .mt-dup, ${S} .mt-bh h2 { display: none; }
${S} .mt-head { display: grid; gap: 0; }
${S} .l7-ask { margin: 0; }
${S} .l7-ask > span { font-variant-numeric: tabular-nums; }
${S} .mt7-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin-top: 8px; }
${S} .mt7-meta .sp { flex: 1; }
${S} .mt-week { font-size: var(--t2); color: var(--ink-2); }
${S} .mt-model { margin: 8px 0 0; font-size: var(--t1); color: var(--muted); }
${S} .mt-save { font-size: var(--t1); }

/* the head card: where we are and the clock, then the steps */
${S} .mt7-top, ${S} .mt-band, ${S} .mt7-decided { background: linear-gradient(180deg, var(--surface), var(--surface-b)); border-radius: var(--r1); box-shadow: var(--sh-card); padding: 24px 28px; min-width: 0; }
${S} .mt7-top { display: grid; gap: 20px; }
${S} .mt7-top-r { display: grid; grid-template-columns: minmax(0, 1fr) minmax(320px, 460px); gap: 24px; align-items: start; min-width: 0; }
${S} .mt7-where { display: grid; gap: 4px; min-width: 0; }
${S} .mt7-count { font-size: var(--t1); line-height: 1.5; font-weight: 600; color: var(--muted); font-variant-numeric: tabular-nums; }
/* wide: the clock starts one count line down, so "Scoreboard" and "46 min left" sit on the same line */
@media (min-width: 1100px) { ${S} .mt7-top-r:has(.mt7-where .mt7-count) .mt7-clock { margin-top: calc(var(--t1) * 1.5 + 4px); } }
${S} .mt7-now { margin: 0; font-family: var(--display); font-size: var(--t4); line-height: 1.1; font-weight: 700; letter-spacing: -.01em; overflow-wrap: anywhere; }
${S} .mt7-strat { font-size: var(--t2); color: var(--ink-2); }
${S} .mt-clock-slot:empty { display: none; }

/* the clock */
${S} .mt7-clock { position: relative; display: grid; gap: 10px; min-width: 0; }
${S} .mt7-ck-top { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px; min-width: 0; }
${S} .mt7-ck-mark { align-self: center; display: inline-grid; color: var(--ink-2); }
${S} .mt7-ck-mark .ic { width: 20px; height: 20px; }
${S} .mt7-ck-big { font-family: var(--display); font-size: var(--t4); line-height: 1.1; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: -.01em; }
${S} .mt7-ck-sub { font-size: var(--t2); color: var(--ink-2); font-variant-numeric: tabular-nums; }
${S} .mt7-clock[data-mode="idle"] .mt7-ck-big { color: var(--ink-2); }
${S} .mt7-clock.over .mt7-ck-big, ${S} .mt7-clock.over .mt7-ck-mark { color: var(--bad); }
${S} .mt7-ck-bar { position: relative; height: 8px; border-radius: var(--pill); background: var(--sunk); box-shadow: var(--sh-sunk); overflow: hidden; }
${S} .mt7-ck-fill { position: absolute; inset: 0; transform-origin: 0 50%; transform: scaleX(0); border-radius: inherit; background: linear-gradient(90deg, var(--ember-hi), var(--ember)); transition: transform var(--d-grow) var(--ease-slide); }
${S} .mt7-clock.over .mt7-ck-fill { background: var(--bad); }
${S} .mt7-ck-tick { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: var(--surface); opacity: .7; }
${S} .mt7-ck-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; min-width: 0; }
${S} .mt7-ck-row .sp { display: none; }
${S} .mt7-ck-row .mt7-ck-step { flex-basis: 100%; }
${S} .mt7-ck-step { font-size: var(--t1); color: var(--muted); font-variant-numeric: tabular-nums; }
${S} .mt7-ck-step.long { color: var(--ink); font-weight: 600; }
${S} .mt7-ck-row .mt7-ck-min { flex: none; width: auto; min-width: 112px; }
${S} .mt7-ck-reset[hidden] { display: none; }
/* wide: the clock's controls share one line with the step time, so the head card has no empty well under the title */
@media (min-width: 1100px) {
  ${S} .mt7-top-r { grid-template-columns: minmax(0, 1fr) minmax(320px, 620px); align-items: center; } ${S} .mt7-top { gap: 16px; } ${S} .mt7-top-r:has(.mt7-where .mt7-count) .mt7-clock { margin-top: 0; }
  ${S} .mt7-clock { grid-template-columns: minmax(0, 1fr) auto auto auto; gap: 8px; align-items: center; }
  ${S} .mt7-ck-top { grid-column: 1; grid-row: 1; } ${S} .mt7-ck-row { display: contents; } ${S} .mt7-ck-row .sp { display: none; }
  ${S} .mt7-ck-row > :not(.mt7-ck-step) { grid-row: 1; } ${S} .mt7-ck-bar { grid-column: 1 / -1; grid-row: 2; } ${S} .mt7-ck-row .mt7-ck-step { grid-column: 1 / -1; grid-row: 3; }
}

/* the steps: one row, done steps checked, the current step in ember */
${S} .mt-pills { display: block; overflow: visible; padding: 0; min-width: 0; }
${S} .mt7-steps { list-style: none; margin: 0; padding: 2px; display: flex; gap: 4px; overflow-x: auto; scrollbar-width: thin; scroll-snap-type: x proximity; overscroll-behavior-x: contain; }
${S} .mt7-steps { --fl: 0px; --fr: 0px; -webkit-mask-image: linear-gradient(90deg, transparent 0, #000 var(--fl), #000 calc(100% - var(--fr)), transparent 100%); mask-image: linear-gradient(90deg, transparent 0, #000 var(--fl), #000 calc(100% - var(--fr)), transparent 100%); }
${S} .mt7-steps.fade-l { --fl: 40px; }
${S} .mt7-steps.fade-r { --fr: 56px; }
${S} .mt7-steps li { flex: none; display: flex; align-items: center; scroll-snap-align: start; }
${S} .mt7-steps li + li::before { content: ''; width: 12px; height: 2px; margin-right: 4px; border-radius: 1px; background: var(--line-strong); }
${S} .mt7-st { display: inline-flex; align-items: center; gap: 8px; height: 44px; padding: 0 16px 0 8px; border: 0; border-radius: var(--pill); background: none; color: var(--ink-2); font: 600 var(--t2) var(--sans); white-space: nowrap; cursor: pointer;
  transition: transform var(--d-press) var(--ease-out), background-color var(--d-fast) ease, color var(--d-fast) ease; }
${S} .mt7-st-dot { display: inline-grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; background: var(--sunk); box-shadow: var(--sh-sunk); font-size: var(--t1); font-variant-numeric: tabular-nums; color: var(--ink-2); }
${S} .mt7-st-dot .ic { width: 14px; height: 14px; stroke-width: 2.4; }
${S} .mt7-st.done { color: var(--ink); }
${S} .mt7-st.done .mt7-st-dot { background: var(--ink); color: var(--surface); box-shadow: none; }
${S} .mt7-st.notrun { color: var(--muted); }
${S} .mt7-st.notrun .mt7-st-dot { background: none; box-shadow: inset 0 0 0 1.5px var(--line-strong); color: var(--muted); }
${S} .mt7-st.cur { color: var(--on-ember); background: linear-gradient(180deg, var(--ember-hi), var(--ember) 60%, var(--ember-lo)); }
${S} .mt7-st.cur .mt7-st-dot { background: rgba(255,255,255,.32); color: var(--on-ember); box-shadow: none; }
${S} .mt7-st:focus-visible { outline: none; box-shadow: var(--focus); }
${S} .mt7-st:active { transform: scale(.97); }
@media (hover: hover) { ${S} .mt7-st:not(.cur):hover { background: var(--row-hover); color: var(--ink); } }

/* the step: blocks, the week's figures, the typed band right under it */
${S} .mt-step, ${S} .mt-row { gap: var(--gap); }
${S} .mt7-figs { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 16px 0; margin: 16px 0 0; }
${S} .mt7-figs > div { display: grid; align-content: start; gap: 2px; padding: 0 16px; border-left: 1px solid var(--line); min-width: 0; }
${S} .mt7-figs > div:first-child { padding-left: 0; border-left: 0; }
${S} .mt7-figs dt { font-size: var(--t1); font-weight: 600; color: var(--muted); }
${S} .mt7-figs dd { margin: 0; }
${S} .mt7-fig-v { font-family: var(--display); font-size: 24px; line-height: 1.2; font-weight: 700; color: var(--ink); font-variant-numeric: tabular-nums; }
${S} .mt7-fig-s { display: flex; align-items: center; gap: 4px; font-size: var(--t1); color: var(--muted); }
${S} .mt7-fig-s.bad { color: var(--bad); font-weight: 600; }
${S} .mt7-fig-s .ic { width: 14px; height: 14px; flex: none; }
${S} .mt-band h2, ${S} .mt7-dec-h h2 { margin: 0 0 16px; font-family: var(--display); font-size: var(--t3); font-weight: 700; color: var(--ink); }
${S} .mt-band-g { gap: 24px; }
${S} .mt-box label, ${S} .mt-box .mt-bl { font-size: var(--t2); font-weight: 600; color: var(--ink); }
${S} .mt-box .mt-goes { font-size: var(--t1); color: var(--muted); }
${S} .mt-box textarea, ${S} .mt-box input[type=text] { font-size: var(--t2); color: var(--ink); background: var(--sunk); border: 0; border-radius: var(--r3); box-shadow: var(--sh-sunk); padding: 10px 14px; transition: box-shadow var(--d-fast) ease; }
${S} .mt-box input[type=text] { min-height: 44px; }
${S} .mt-box textarea:focus, ${S} .mt-box input:focus { outline: none; box-shadow: var(--sh-sunk), var(--focus); }
${S} .mt-list li { font-size: var(--t2); min-height: 44px; }
${S} .mt-list .mt-w { font-size: var(--t1); }
${S} .mt-x { width: 36px; height: 36px; border-radius: var(--pill); }
${S} .mt-x:focus-visible, ${S} .mt-notes summary:focus-visible, ${S} .mt-fold > summary:focus-visible { outline: none; box-shadow: var(--focus); }
${S} .mt-x:hover { background: none; }
@media (hover: hover) { ${S} .mt-x:hover { background: var(--row-hover); color: var(--ink); } }
${S} .mt-notes summary { font-size: var(--t2); min-height: 44px; display: flex; align-items: center; border-radius: var(--r3); }

/* the scoreboard, drawn as table7 */
${S} .mt-sb { border-collapse: separate; border-spacing: 0; font-size: var(--t2); font-variant-numeric: tabular-nums; }
${S} .mt-sb thead th { height: 40px; padding: 0 12px; font-size: var(--t1); font-weight: 600; color: var(--muted); border-bottom: 1px solid var(--line); background: var(--surface); }
${S} .mt-sb tbody th, ${S} .mt-sb tbody td { height: 44px; padding: 0 12px; border-bottom: 1px solid var(--line); color: var(--ink-2); }
${S} .mt-sb tbody th { color: var(--ink); font-weight: 600; }
${S} .mt-sb tbody tr:last-child > * { border-bottom: 0; }
${S} .mt-sb tbody tr:hover { background: none; }
@media (hover: hover) { ${S} .mt-sb tbody tr:hover > * { background: var(--row-hover); } }
${S} .mt-sb tbody tr:focus-visible { outline: none; box-shadow: var(--focus); }
${S} .mt-sb tbody tr:active > * { background: var(--row-hover); }
${S} .mt-sb .under { color: var(--bad); }
${S} .mt-sb small { font-size: var(--t1); }
${S} .mt-sb .c-brand .c-strat, ${S} .mt-sb .c-mer small { display: block; margin-left: 0; color: var(--muted); font-weight: 400; line-height: 1.3; }
${S} .mt-sb td.c-none { color: var(--muted); text-align: left; white-space: normal; }
/* the scoreboard card: the v7 card (no inset rim), room under the last row, and the title on the 28px card padding */
${S} .eb.eb-flush:has(.mt-sb) { background: linear-gradient(180deg, var(--surface), var(--surface-b)); box-shadow: var(--sh-card); border: 0; padding-bottom: 14px; }
${S} .eb.eb-flush:has(.mt-sb) > .eb-h { padding: 24px 28px 12px; }
@media (min-width: 1100px) { ${S} .mt-sb tr > :first-child { padding-left: 28px; } ${S} .mt-sb tr > :last-child { padding-right: 28px; } }
@media (max-width: 767px) { ${S} .eb.eb-flush:has(.mt-sb) > .eb-h { padding: 16px 16px 12px; } }

/* a long block folded closed (meeting.js folds them when the screen is narrow): a card with its count, at any width */
${S} .mt-fold { background: linear-gradient(180deg, var(--surface), var(--surface-b)); border-radius: var(--r2); box-shadow: var(--sh-card); min-width: 0; }
${S} .mt-fold > summary { list-style: none; display: flex; align-items: center; gap: 8px; min-height: 52px; padding: 0 16px; font-size: var(--t2); font-weight: 700; color: var(--ink); cursor: pointer; border-radius: inherit; }
${S} .mt-fold > summary::-webkit-details-marker { display: none; }
${S} .mt-fold > summary .mt-fold-t { flex: 1; }
${S} .mt-fold-n { font-weight: 500; color: var(--muted); font-variant-numeric: tabular-nums; }
${S} .mt-fold > summary .ic { width: 16px; height: 16px; color: var(--muted); transition: transform var(--d-fast) var(--ease-out); }
${S} .mt-fold[open] > summary .ic { transform: rotate(180deg); }
${S} .mt-fold > .eb { box-shadow: none; background: none; padding-top: 0; }
${S} .mt-fold > .eb > .eb-h .eb-t { display: none; }

/* decisions so far */
${S} .mt7-dec-h { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px 12px; }
${S} .mt7-dec-h h2 { margin-right: auto; }
${S} .mt7-dec-g { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 60ch)); gap: 24px 40px; }
${S} .mt7-dec-b { min-width: 0; }
${S} .mt7-dec-b h3 { margin: 0 0 8px; font-size: var(--t2); font-weight: 700; }
${S} .mt7-dec-b dl { margin: 0; display: grid; gap: 8px; }
${S} .mt7-dec-b dt { font-size: var(--t1); font-weight: 600; color: var(--muted); }
${S} .mt7-dec-b dd { margin: 0; font-size: var(--t2); color: var(--ink); overflow-wrap: anywhere; }
${S} .mt7-dec-b dd ul { margin: 0; padding-left: 1.1em; }
${S} .mt7-dec-none { margin: 0; font-size: var(--t2); color: var(--muted); max-width: 60ch; }
${S} .mt7-decided:has(> .mt7-dec-none) { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 16px; padding-block: 16px; }
${S} .mt7-decided:has(> .mt7-dec-none) .mt7-dec-h h2 { margin: 0; }
${S} .mt-fin li { font-size: var(--t2); }

@media (max-width: 1099px) {
  ${S} .mt-tw { overflow: visible; }
  ${S} .mt-sb, ${S} .mt-sb tbody { display: block; }
  ${S} .mt-sb thead { display: none; }
  ${S} .mt-sb tr { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 16px; padding: 10px 12px; min-height: 44px; border-bottom: 1px solid var(--line); }
  ${S} .mt-sb tbody tr:last-child { border-bottom: 0; }
  ${S} .mt-sb tbody th, ${S} .mt-sb tbody td { height: auto; padding: 0; border-bottom: 0; white-space: normal; text-align: left; }
  ${S} .mt-sb .c-brand { flex: 1 1 60%; }
  ${S} .mt-sb .c-rep { flex: none; }
  ${S} .mt-sb .c-brand .c-strat, ${S} .mt-sb .c-nc, ${S} .mt-sb .c-cac { display: none; }
  ${S} .mt-sb .c-sales { order: 2; } ${S} .mt-sb .c-vs { order: 3; color: var(--muted); } ${S} .mt-sb .c-spend { order: 4; } ${S} .mt-sb .c-mer { order: 5; } ${S} .mt-sb .c-tasks { order: 6; }
  ${S} .mt-sb td[data-l]::before { content: attr(data-l) ' '; color: var(--muted); font-size: var(--t1); }
  ${S} .mt-sb tr::after { content: ''; order: 1; flex-basis: 100%; height: 0; }
  ${S} .mt7-top-r { grid-template-columns: minmax(0, 1fr); gap: 16px; align-items: start; }
  ${S} .mt7-figs { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  ${S} .mt7-figs > div:nth-child(4) { padding-left: 0; border-left: 0; }
}

/* the phone: the clock pinned compact, the steps one sideways row with the current step in view, stacked rows,
   the band full width, Back / Next above the tab bar, nothing wider than the screen */
@media (max-width: 767px) {
  ${S} { --gap: 16px; overflow-x: clip; }
  ${S} .mt7-meta .mt-present-b { display: none; }
  ${S} .mt-model { display: none; }
  ${S} .mt7-top { display: contents; }
  ${S} .mt7-top-r { position: sticky; top: 8px; z-index: 21; display: block; padding: 12px 14px; border-radius: var(--r2); background: linear-gradient(180deg, var(--surface), var(--surface-b)); box-shadow: var(--sh-card); }
  ${S} .mt7-top-r:has(.mt-clock-slot:empty) { position: static; }
  ${S} .mt7-where { display: none; }
  ${S} .mt7-top-r:has(.mt-clock-slot:empty) .mt7-where { display: grid; }
  ${S} .mt7-clock { gap: 8px; }
  ${S} .mt7-ck-big { font-size: var(--t3); }
  ${S} .mt7-ck-mark .ic { width: 16px; height: 16px; }
  ${S} .mt7-ck-sub { font-size: var(--t1); }
  ${S} .mt7-ck-bar { height: 6px; }
  ${S} .mt7-ck-next { display: none; }
  ${S} .mt7-clock[data-mode="run"] .mt7-ck-top { padding-right: 116px; }
  ${S} .mt7-clock[data-mode="run"] .mt7-ck-row { position: absolute; top: -4px; right: 0; }
  ${S} .mt7-clock[data-mode="run"] .mt7-ck-step, ${S} .mt7-clock[data-mode="run"] .mt7-ck-min, ${S} .mt7-clock[data-mode="run"] .mt7-ck-reset, ${S} .mt7-clock[data-mode="run"] .mt7-ck-row .sp { display: none; }
  ${S} .mt7-ck-step { flex-basis: 100%; }
  ${S} .mt-pills { margin: 0 calc(-1 * var(--pad-page, 16px)); }
  ${S} .mt7-steps { padding: 2px var(--pad-page, 16px); scrollbar-width: none; scroll-padding-inline: var(--pad-page, 16px); }
  ${S} .mt7-steps::-webkit-scrollbar { display: none; }
  ${S} .mt7-figs { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
  ${S} .mt7-figs > div, ${S} .mt7-figs > div:nth-child(4) { padding: 0; border-left: 0; }
  ${S} .mt7-figs > div:first-child { grid-column: 1 / -1; }
  ${S} .mt-band, ${S} .mt7-decided { padding: 16px; border-radius: var(--r2); }
  ${S} .mt-band-g { grid-template-columns: minmax(0, 1fr); gap: 16px; }
  ${S} .mt-box textarea, ${S} .mt-box input[type=text] { font-size: 16px; }
  ${S} .mt-x { width: 44px; height: 44px; }
  ${S} .mt-sb tr { padding: 10px 12px; }
  ${S} .mt-sb .c-spend { display: none; }
  ${S} .mt-sb tbody th, ${S} .mt-sb tbody td { height: auto; padding: 0; border-bottom: 0; }
  ${S} .mt-pager { bottom: calc(92px + env(safe-area-inset-bottom)); margin: 0; padding: 8px; border-radius: var(--r2); background: linear-gradient(180deg, var(--surface), var(--surface-b)); box-shadow: var(--sh-card); -webkit-backdrop-filter: none; backdrop-filter: none; }
  ${S} .mt7-dec-g { grid-template-columns: minmax(0, 1fr); gap: 16px; }
}
@media (prefers-reduced-motion: reduce) {
  ${S} .mt7-ck-fill, ${S} .mt7-st, ${S} .mt-box textarea, ${S} .mt-box input, ${S} .mt-fold > summary .ic { transition: none; }
  ${S} .mt7-st:active { transform: none; background-color: var(--row-hover); }
}

/* ---------- Past meetings (past7.js) ---------- */
.l7.mt7p { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--gap); width: 100%; min-width: 0; grid-column: 1 / -1; }
.mt7p .l7-ask { margin: 0; }
.mt7p-chips { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 0 16px; }
.mt7p-chips .sp { flex: 1; }
.mt7p-kind { font-size: var(--t1); color: var(--muted); }
.mt7p .l7-tbl tbody th .mt7p-name { display: grid; gap: 2px; min-width: 0; white-space: normal; }
.mt7p-name b, .mt7p-name small { display: block; }
.mt7p-name b { font-weight: 600; color: var(--ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mt7p-name small { font-size: var(--t1); font-weight: 500; color: var(--ink-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mt7p-name small.none { color: var(--muted); }
.mt7p .l7-tbl tbody th { max-width: 420px; padding-block: 10px; }
/* the ember bar sits on every row with open work (the answer line counts the same rows) */
.mt7p .l7-tbl tbody tr:has(.mt7p-name.work) > th { box-shadow: inset 3px 0 0 var(--ember); }
.mt7p-ans { margin: -4px 0 16px; font-size: var(--t2); line-height: 1.5; color: var(--ink-2); max-width: 80ch; }
/* the newest filed meeting's decisions, inline above the table */
.mt7p-last { display: grid; gap: 8px; margin: 0 0 16px; padding: 14px 16px; border-radius: var(--r2); background: linear-gradient(180deg, var(--tile-a), var(--tile-b)); box-shadow: var(--sh-tile); min-width: 0; }
.mt7p-last-h { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; }
.mt7p-last-h b { font-size: var(--t2); font-weight: 700; color: var(--ink); }
.mt7p-last-h small { font-size: var(--t1); color: var(--muted); }
.mt7p-last-h .l7-btn { margin-left: auto; }
.mt7p-last ul { margin: 0; padding-left: 1.1em; display: grid; gap: 4px; font-size: var(--t2); color: var(--ink); }
.mt7p-last li { overflow-wrap: anywhere; }
.mt7p-dash { color: var(--muted); }
.mt7p .l7-tbl tbody th > span { white-space: normal; }
.mt7p-open { display: inline-flex; align-items: center; gap: 4px; }
.mt7p-open .ic { width: 14px; height: 14px; }
.mt7p-open.bad { color: var(--bad); font-weight: 600; }
.mt7p-open.warn { color: var(--warn); font-weight: 600; }
.mt7p-note { margin: 0 0 12px; font-size: var(--t1); color: var(--muted); }
.mt7p-err { display: flex; align-items: center; gap: 8px; margin: 0 0 12px; font-size: var(--t2); color: var(--ink-2); }
.mt7p-err .ic { width: 16px; height: 16px; color: var(--bad); flex: none; }
.mt7p-fold { display: flex; align-items: center; gap: 8px; margin: 12px 0 0; font-size: var(--t2); color: var(--ink-2); }
/* the sheet */
.mt7s { display: grid; gap: 24px; }
.mt7s h3 { margin: 0 0 8px; font-size: var(--t2); font-weight: 700; color: var(--ink); }
.mt7s-sec { display: grid; gap: 12px; }
.mt7s-sec > h3 { margin: 0; font-family: var(--display); font-size: var(--t3); }
.mt7s-b { display: grid; gap: 8px; padding: 16px; border-radius: var(--r2); background: linear-gradient(180deg, var(--tile-a), var(--tile-b)); box-shadow: var(--sh-tile); min-width: 0; }
.mt7s-b dl { margin: 0; display: grid; gap: 8px; }
.mt7s-b dt { font-size: var(--t1); font-weight: 600; color: var(--muted); }
.mt7s-b dd { margin: 0; font-size: var(--t2); color: var(--ink); overflow-wrap: anywhere; }
.mt7s-b ul { margin: 0; padding-left: 1.1em; font-size: var(--t2); }
.mt7s-links { display: flex; flex-wrap: wrap; gap: 8px; }
.mt7s-links a { text-decoration: none; }
.mt7s-warn { display: flex; gap: 8px; align-items: flex-start; margin: 0; font-size: var(--t2); color: var(--ink); }
.mt7s-warn .ic { width: 16px; height: 16px; color: var(--bad); flex: none; margin-top: 2px; }
.mt7s-k { margin: 0; font-size: var(--t1); font-weight: 600; color: var(--muted); }
.mt7s-none { margin: 0; font-size: var(--t2); color: var(--muted); }
.mt7s-pull { display: grid; gap: 8px; }
.mt7s-pull label { display: flex; align-items: flex-start; gap: 10px; min-height: 44px; font-size: var(--t2); }
.mt7s-pull input { width: 20px; height: 20px; margin-top: 2px; accent-color: var(--ink); }
.mt7s-pull small { display: block; font-size: var(--t1); color: var(--muted); }
.mt7s a:focus-visible, .mt7s input:focus-visible { outline: none; box-shadow: var(--focus); border-radius: 6px; }
/* every meeting shows: the kit caps a table box at 520px with an inner scroll, which hid the last row with no cue */
.mt7p-list .l7-tbl { max-height: none; overflow: visible; }
/* phone: the meeting name gets its own line (stacked rows squeezed it to "Team ..."), date and filed under it */
@media (max-width: 599px) { .mt7p-list tbody tr { grid-template-columns: auto minmax(0, 1fr) 76px !important; } .mt7p-list tbody tr > :first-child { grid-column: 1 / -1; } .mt7p-name b { white-space: normal; }
  .mt7p-list tbody tr > td.keep:nth-child(2) { align-items: flex-start; } .mt7p .l7-tbl tbody tr:has(.mt7p-name.work) > th { box-shadow: none; } .mt7p .l7-tbl tbody tr:has(.mt7p-name.work) { box-shadow: inset 3px 0 0 var(--ember); } }
/* the list's own box under 600px (a tablet card too): name on its own line, then Date, Filed and Still open on one */
@container (max-width: 600px) { .mt7p-list .l7-tbl tbody tr { grid-template-columns: auto minmax(0, 1fr) 76px !important; } .mt7p-list .l7-tbl tbody tr > :first-child { grid-column: 1 / -1; }
  .mt7p-list .l7-tbl tbody tr > td.keep:nth-child(2) { align-items: flex-start; } .mt7p-list .mt7p-name b { white-space: normal; }
  .mt7p .l7-tbl tbody tr:has(.mt7p-name.work) > th { box-shadow: none; } .mt7p .l7-tbl tbody tr:has(.mt7p-name.work) { box-shadow: inset 3px 0 0 var(--ember); } }
@media (max-width: 767px) { .l7.mt7p { --gap: 16px; } .mt7p-chips { flex-wrap: nowrap; overflow-x: auto; margin-left: -4px; margin-right: -4px; padding: 2px 4px; scrollbar-width: none; } .mt7p-chips::-webkit-scrollbar { display: none; } .mt7p-chips > * { flex: none; }
  .mt7p-list .l7-tbl tbody td.keep { min-width: 0; white-space: normal; text-align: right; }
  .mt7p-chips { -webkit-mask-image: linear-gradient(90deg, #000 calc(100% - 32px), transparent); mask-image: linear-gradient(90deg, #000 calc(100% - 32px), transparent); padding-right: 28px; } }
`;
