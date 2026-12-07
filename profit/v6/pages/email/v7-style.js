/* Email / SMS on v7 (pages/email/v7.js): only the page-level rules the kit does not carry. Every rule sits under .em7
   or the send and flow sheets' own classes; tokens from v7-system.css only. Email data is the brand's data color
   (--data, ember), set from v7.js (C); the second part of a split is the neutral gray --em7-rest (campaigns against
   flows is the gray pair --em7-ink and --em7-rest). */

export const EM7_CSS = `
.l7.em7 { --em7-rest: color-mix(in oklab, var(--ink) 22%, var(--surface)); --em7-ink: color-mix(in oklab, var(--ink) 58%, var(--surface));
  --em7-busy: color-mix(in oklab, var(--ember) 40%, var(--surface)); --em7-bad: color-mix(in oklab, var(--bad) 72%, var(--ink));
  display: flex; flex-direction: column; gap: var(--gap); min-width: 0; padding-top: 8px; }
.em7 > * { min-width: 0; }
.em7-top { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 420px); gap: var(--gap); align-items: end; }
.em7-ans { display: grid; gap: 10px; padding: 0 12px; min-width: 0; }
.em7-ans .l7-ask { margin: 0; }
.em7-ans .l7-ask > b { font-size: var(--t2); font-weight: 600; color: var(--ink-2); font-family: var(--sans); letter-spacing: 0; }
.em7-big { display: grid; gap: 4px; justify-items: start; padding: 0; border: 1px solid transparent; background: none; text-align: left; font: inherit; color: inherit; cursor: pointer; border-radius: var(--r3);
  transition: transform var(--d-press) var(--ease-out); }
.em7-big:active { transform: scale(.985); }
.em7-big:focus-visible { outline: 2px solid var(--focus); outline-offset: 4px; }
.em7-big-l { font-size: var(--t2); color: var(--muted); font-weight: 500; }
.em7-big-n { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; }
.em7-big-n .l7-num { font-family: var(--display); font-size: var(--t5); font-weight: 800; letter-spacing: -.03em; line-height: 1; font-variant-numeric: tabular-nums; color: var(--ink); }
.em7-cmp { font-size: var(--t1); color: var(--muted); }
.em7-say { margin: 0; max-width: 64ch; font-size: 14px; line-height: 1.5; color: var(--ink-2); text-wrap: pretty; }
.em7-top .em7-krow { grid-template-columns: repeat(2, minmax(0, 1fr)); }
@media (max-width: 1000px) { .em7-top { grid-template-columns: minmax(0, 1fr); } }
.em7-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: var(--gap); align-items: stretch; min-width: 0; }
.em7-grid > * { min-width: 0; }
.em7-w12 { grid-column: span 12; } .em7-w8 { grid-column: span 8; } .em7-w7 { grid-column: span 7; } .em7-w6 { grid-column: span 6; } .em7-w5 { grid-column: span 5; } .em7-w4 { grid-column: span 4; }
@media (max-width: 1000px) { .em7-grid > [class*='em7-w'] { grid-column: span 12; } }
/* tiles: label, number, sub line top-aligned on one grid; a label wraps instead of hiding under the source badge */
.em7 .l7-tile { display: grid; grid-template-rows: auto auto 1fr; align-content: start; align-items: start; }
.em7 .l7-tile .l7-lbl { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; min-height: 2.9em; }
.em7 .l7-tile .l7-lbl > span:first-child { white-space: normal; overflow: visible; text-overflow: clip; }
/* one left edge per card: stat blocks, lists, footnotes and buttons sit on the card head's 12px inset */
.em7 .l7-card > .l7-sgrid, .em7 .l7-card > .em7-list, .em7 .l7-card > .em7-core, .em7 .l7-card > .em7-h3, .em7 .l7-card > .em7-foot, .em7 .l7-card > .em7-quiet, .em7 .l7-card > .em7-note, .em7 .l7-card > .l7-key, .em7 .l7-card > .em7-cal { margin-left: 12px; margin-right: 12px; }
.em7 .l7-card > .l7-sgrid { margin-top: 16px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
.em7-note { display: flex; gap: 8px; align-items: flex-start; margin: 12px 0 0; padding: 0 !important; font-size: 12px; line-height: 1.5; color: var(--muted); max-width: 72ch; }
.em7-note .ic { width: 14px; height: 14px; flex: none; margin-top: 2px; }
.em7-note.warn { color: var(--ink-2); }
.em7-quiet { margin: 0; padding: 0 !important; font-size: 14px; color: var(--muted); }
.em7-foot { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
.em7-ext { text-decoration: none; }
.em7-h3 { margin: 20px 0 8px; font-size: 14px; font-weight: 600; color: var(--ink); }
/* the AI card's headline */
.em7-aihead { margin: 0; font-family: var(--display); font-size: var(--t3); font-weight: 700; color: var(--ink) !important; }
/* a flow's sales as an inline bar in the table: the number, then a track; the top seller in ember */
.em7-ib { display: inline-grid; grid-template-columns: auto 72px; align-items: center; gap: 10px; justify-content: end; }
.em7-ib-t { display: block; height: 6px; border-radius: 999px; background: var(--sunk); box-shadow: var(--sh-sunk); overflow: hidden; }
.em7-ib-t i { display: block; height: 100%; border-radius: inherit; background: var(--em7-rest); }
.em7-ib.best .em7-ib-t i { background: linear-gradient(90deg, var(--ember-lo), var(--ember-hi)); }
@media (max-width: 600px) { .em7-ib { grid-template-columns: auto; } .em7-ib-t { display: none; } }
.em7-tag { display: inline-flex; align-items: center; height: 20px; padding: 0 8px; margin-left: 8px; border-radius: 999px; font-size: 12px; font-weight: 600;
  color: var(--ink); background: var(--sunk); }
.em7 .l7-rank-l b, .em7 .l7-rank-l small { overflow-wrap: anywhere; }

/* the heatmap's middle step: in Charcoal a pale ember turns brown, so it mixes toward the light gray instead */
:root[data-theme="dark"] .l7.em7 { --em7-busy: color-mix(in oklab, var(--ember) 60%, var(--muted)); }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) .l7.em7 { --em7-busy: color-mix(in oklab, var(--ember) 60%, var(--muted)); } }
.em7 .hc.busy, .em7 .hk.busy { background: var(--em7-busy); }
/* heatmap column words: the long word, or the short one on a phone */
.em7 .em7-hs { display: none; }
@media (max-width: 600px) { .em7 .em7-hl { display: none; } .em7 .em7-hs { display: inline; } .em7 .l7-heat .hx { word-spacing: normal; } }
/* text on the red tint reads 4.5:1 in light (a step darker than the kit's red) */
.em7 .l7-state.bad { color: var(--em7-bad); }

/* ranked rows sit on the card's 12px inset: the row's own 10px padding is pulled back out (kit follow-up) */
.em7 .l7-rank { padding-left: 12px; padding-right: 12px; }
.em7 .l7-rank-r { margin-left: -10px; margin-right: -10px; width: calc(100% + 20px); }
/* top campaigns, top flows, best times: a long name wraps to two lines; the line under it stays one */
.em7 .em7-rk .l7-rank-l b { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; line-height: 1.3; }
.em7 .em7-rk .l7-rank-l small { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; overflow-wrap: normal; }
@media (min-width: 601px) { .em7 .em7-rk .l7-rank-r { grid-template-columns: minmax(0, 1.4fr) minmax(64px, 1fr) auto; } }
/* the AI card: its own height (no stretched moves), and Why on the same left edge as the reason */
.em7-grid > .em7-next { align-self: start; }
.em7-next .l7-moves, .em7-next .l7-move { flex: none; }
.em7-next .l7-acts { flex-wrap: wrap; }
.em7-next .l7-acts .l7-btn.quiet, .em7-next .l7-acts .em7-ext { flex: none; height: 36px; padding: 0 14px; margin: 0; border: 1px solid var(--line-strong); border-radius: var(--pill); background: none; box-shadow: none; color: var(--ink); font-size: 14px; }
@media (hover: hover) and (pointer: fine) { .em7-next .l7-acts .l7-btn.quiet:hover, .em7-next .l7-acts .em7-ext:hover { background: var(--row-hover); } }
.em7-next .l7-acts .em7-ext .ic { width: 14px; height: 14px; }
/* Flows: Core is a mark on the flow's name */
.em7 .em7-fname { display: flex; align-items: center; gap: 8px; overflow: visible; min-width: 0; }
.em7 .em7-fname > span:first-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.em7 .em7-fname .em7-tag { display: inline-flex; flex: none; margin-left: 0; }
@media (max-width: 600px) { .em7 .em7-ftbl .l7-tbl tbody th > span, .em7 .em7-ftbl .em7-fname > span:first-child { white-space: normal; overflow: visible; overflow-wrap: anywhere; } }
/* Flows table: a real table down to a 600px screen; the stacked rows start under it (the kit stacks under a 768
   screen or a 600px box). Between 600 and 1000 it keeps Flow, Status, Sales and Per person sent; the rest is in the flow's sheet. */
@media (min-width: 601px) and (max-width: 1000px) { .em7 .em7-ftbl .em7-ib { grid-template-columns: auto 44px; gap: 8px; } .em7 .em7-ftbl .l7-tbl thead th, .em7 .em7-ftbl .l7-tbl tbody th, .em7 .em7-ftbl .l7-tbl tbody td { padding: 0 8px !important; } .em7 .em7-ftbl .l7-tbl tr > :nth-child(4), .em7 .em7-ftbl .l7-tbl tr > :nth-child(5), .em7 .em7-ftbl .l7-tbl tr > :nth-child(6) { display: none; } }
@media (min-width: 601px) {
  .em7 .em7-ftbl .l7-tbl thead { position: static; width: auto; height: auto; overflow: visible; clip: auto; }
  .em7 .em7-ftbl .l7-tbl tr { display: table-row; padding: 0; border-bottom: 0; }
  .em7 .em7-ftbl .l7-tbl tbody th, .em7 .em7-ftbl .l7-tbl tbody td:not(:nth-child(4)):not(:nth-child(5)):not(:nth-child(6)) { display: table-cell; }
  .em7 .em7-ftbl .l7-tbl tbody th, .em7 .em7-ftbl .l7-tbl tbody td { position: static; height: 44px; padding: 0 12px; border-bottom: 1px solid var(--line); }
  .em7 .em7-ftbl .l7-tbl td.keep { display: table-cell; font-weight: 400; color: var(--ink-2); }
  .em7 .em7-ftbl .l7-tbl td.keep::before { content: none; }
}
/* the gap banner above the Flows table: one line per core flow that is not live, with its Klaviyo link */
.em7 .l7-card > .em7-gaps { margin: 4px 12px 12px; }
.em7-gaps { list-style: none; padding: 0 12px; display: grid; border-radius: var(--r3); background: var(--bad-bg); }
.em7-gaps li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; padding: 8px 0; border-top: 1px solid var(--line); }
.em7-gaps li:first-child { border-top: 0; }
.em7-gt { display: grid; min-width: 0; }
.em7-gaps b { font-size: 14px; color: var(--em7-bad); }
.em7-gaps small { font-size: 12px; color: var(--ink-2); }
.em7-gaps .em7-ext { height: 36px; padding: 0 14px; font-size: 14px; }
/* the split legend: one pressable line per part, with its share, dollars and detail */
.em7 .em7-skey { display: grid; gap: 0; padding: 8px 0 0; }
.em7-sk { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 8px; margin: 0 -8px; border: 0; border-radius: var(--r3); background: none; font: inherit; font-size: 14px; color: var(--ink-2); text-align: left; cursor: pointer;
  transition: background-color var(--d-fast) ease, transform var(--d-press) var(--ease-out); }
.em7-sk:active { transform: scale(.985); }
@media (hover: hover) and (pointer: fine) { .em7-sk:hover { background: var(--row-hover); } }
.em7-sk:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
.em7-sk i { width: 10px; height: 10px; border-radius: 3px; flex: none; }
.em7-sk b { color: var(--ink); font-weight: 600; }
/* a status in a list is the same pill as everywhere else */
.em7-what small { display: flex; align-items: center; gap: 8px; }
.em7 .em7-pill { padding: 2px 10px; font-size: 12px; }
/* the empty heatmap square is a faint flat fill, not a dashed ring */
.em7 .hc.gap, .em7 .hk.gap { outline: 0; box-shadow: none; background: color-mix(in oklab, var(--ink) 4%, transparent); }
/* the daily chart: bars never get wider than 32px on a short range */
.em7 .em7-main .l7-stkw .l7-bw { max-width: 32px; margin-left: auto; margin-right: auto; }
/* phone: the Chart / Table switch keeps its small look; a 44px invisible hit area around each button */
@media (max-width: 767px) { .em7 .l7-view-sw .l7-segc button { position: relative; } .em7 .l7-view-sw .l7-segc button::after { content: ''; position: absolute; inset: -9px -2px; } }
/* phone: 44px targets for this page's tabs (only while Email / SMS is on screen); the Chart / Table switch keeps the kit halo */
@media (max-width: 767px) { body:has(.em7) .ptabs .ptab { min-height: 44px; } }

/* lists: scheduled sends, core flows */
.em7-list { list-style: none; margin: 0; padding: 0; display: grid; }
.em7-list li { display: grid; grid-template-columns: 148px minmax(0, 1fr) 44px; gap: 12px; align-items: center; min-height: 52px; padding: 6px 0; border-top: 1px solid var(--line); }
.em7-list li:first-child { border-top: 0; }
.em7-when { font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; }
.em7-what { display: grid; min-width: 0; }
.em7-what b { font-size: 14px; font-weight: 600; color: var(--ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.em7-what small { font-size: 12px; color: var(--muted); }
.em7-open { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 999px; color: var(--ink-2); }
.em7-open:hover { background: var(--row-hover); color: var(--ink); }
.em7-open:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
.em7-open .ic { width: 16px; height: 16px; }
.em7-core { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 24px; }
.em7-core li { display: grid; grid-template-columns: minmax(0, 1fr) auto 44px; align-items: center; gap: 8px; min-height: 48px; border-top: 1px solid var(--line); font-size: 14px; color: var(--ink); }
.em7-core li:nth-child(-n+2) { border-top: 0; }
.em7-cn { display: grid; min-width: 0; }
.em7-core .l7-state { justify-self: end; white-space: nowrap; }
@media (max-width: 600px) { .em7-core { grid-template-columns: minmax(0, 1fr); } .em7-core li:nth-child(2) { border-top: 1px solid var(--line); } }
@media (max-width: 767px) { .em7-list li { grid-template-columns: minmax(0, 1fr) 44px; } .em7-when { grid-column: 1 / -1; } }

/* calendar */
.em7-mnav { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.em7-mon { margin: 0; min-width: 9ch; text-align: center; font-size: 17px; font-weight: 600; }
.em7-cal { display: grid; gap: 0; margin-top: 12px; }
.em7-dow, .em7-wk { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 0; }
.em7-wk { border-left: 1px solid var(--line); }
.em7-dow + .em7-wk { border-top: 1px solid var(--line); }
.em7-dow span { padding: 4px 8px; font-size: 12px; font-weight: 600; color: var(--muted); }
.em7-day { min-height: 112px; padding: 8px; border-right: 1px solid var(--line); border-bottom: 1px solid var(--line); display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.em7-day.out { opacity: .5; }
.em7-day.today { box-shadow: inset 0 0 0 2px var(--ember); }
.em7-wk.quiet .em7-day { min-height: 40px; }
.em7-dn { display: flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 600; color: var(--ink-2); font-variant-numeric: tabular-nums; }
.em7-dn .wd { display: none; }
.em7-today { font-size: 12px; font-weight: 600; color: var(--ink); }
.em7-day.today .dd { color: var(--ink); }
.em7-chip { display: grid; gap: 2px; width: 100%; padding: 6px 8px; border: 1px solid var(--line); border-radius: 8px; text-align: left; font: inherit; color: var(--ink); cursor: pointer; text-decoration: none;
  background: var(--surface-b, var(--surface)); min-width: 0; transition: transform var(--d-press) var(--ease-out), background-color var(--d-fast) var(--ease-out); }
.em7-chip.up { background: none; border-style: dashed; border-color: var(--muted); }
.em7-chip:active { transform: scale(.97); }
@media (hover: hover) and (pointer: fine) { .em7-chip:hover { background: var(--row-hover); } }
.em7-cic { display: inline-flex; }
.em7-chip:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
.em7-ct { display: flex; align-items: center; gap: 4px; font-size: 12px; color: var(--muted); }
.em7-ct .ic { width: 12px; height: 12px; }
.em7-cs { font-size: 12px; font-weight: 600; line-height: 1.3; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow-wrap: anywhere; }
.em7-cv { font-size: 12px; font-variant-numeric: tabular-nums; }
.em7-dash { display: inline-block; width: 10px; height: 10px; border-radius: 3px; border: 1px dashed var(--muted); }
@media (max-width: 1000px) {
  .em7-dow { display: none; }
  .em7-wk { grid-template-columns: minmax(0, 1fr); border-left: 0; }
  .em7-cal > .em7-wk { border-top: 0; }
  .em7-day, .em7-wk.quiet .em7-day { min-height: 0; padding: 12px 0; border-right: 0; border-bottom: 0; border-top: 1px solid var(--line); gap: 8px; }
  .em7-day.today { box-shadow: none; }
  .em7-day.today .em7-today { padding: 2px 8px; border-radius: var(--pill); box-shadow: inset 0 0 0 1.5px var(--ember); }
  .em7-day.empty, .em7-day.out { display: none; }
  .em7-day.today.empty:not(.out) { display: flex; }
  .em7-dn .wd { display: inline; } .em7-dn .dd { display: none; }
}

/* the send sheet: the email beside its numbers */
@media (min-width: 768px) { .l7-sheet:has(.em7-send) { width: min(1040px, calc(100% - 32px)); } }
.em7-send { display: grid; grid-template-columns: minmax(0, 1fr) 280px; gap: 24px; align-items: start; }
.em7-look { display: grid; gap: 12px; min-width: 0; }
.em7-env { display: grid; gap: 4px; font-size: 14px; color: var(--ink-2); }
.em7-env .em7-sent, .em7-from { display: inline-flex; align-items: center; gap: 6px; color: var(--muted); font-size: 12px; }
.em7-env .ic { width: 14px; height: 14px; }
.em7-subj { font-size: 16px; color: var(--ink); }
.em7-prev { margin: 0; color: var(--muted); }
.em7-bar { display: flex; justify-content: flex-start; }
.em7-stage { min-height: 360px; border-radius: 12px; background: var(--bg); box-shadow: inset 0 0 0 1px var(--line); overflow: hidden; display: grid; place-items: start center; }
.em7-stage > .em7-note, .em7-stage > .em7-quiet, .em7-stage > .l7-skel { margin: 16px; place-self: stretch; }
.em7-frame { display: block; width: 100%; height: 72vh; min-height: 480px; border: 0; background: #fff; }
.em7-stage.phone .em7-frame { width: 390px; max-width: 100%; }
.em7-stage.sms { place-items: center; padding: 24px; }
.em7-sms { display: grid; gap: 8px; max-width: 320px; }
.em7-bubble { padding: 10px 14px; border-radius: 18px 18px 18px 4px; background: var(--surface); box-shadow: var(--sh-1); font-size: 14px; line-height: 1.45; white-space: pre-wrap; overflow-wrap: anywhere; }
.em7-sms-img { max-width: 100%; border-radius: 12px; }
.em7-side { display: grid; gap: 12px; position: sticky; top: 0; }
.em7-side .l7-sgrid, .em7-flow .l7-sgrid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
@media (max-width: 767px) {
  .em7-send { grid-template-columns: minmax(0, 1fr); }
  .em7-side { position: static; order: -1; }
  .em7-bar { display: none; }
  .em7-frame { height: 64vh; min-height: 360px; }
}
/* Campaigns: the newest sends as pictures of the email (audit 12-06) */
.em7-pics { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; }
.em7-pic { display: grid; grid-template-rows: auto 1fr; gap: 8px; padding: 8px; border: 1px solid var(--line); border-radius: var(--r3); background: var(--surface); text-align: left; font: inherit; color: var(--ink); cursor: pointer; min-width: 0; }
.em7-pic:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
@media (hover: hover) and (pointer: fine) { .em7-pic:hover { background: var(--row-hover); } }
.em7-pic-s { position: relative; height: 180px; overflow: hidden; border-radius: 8px; background: var(--row-hover); display: grid; place-items: center; }
.em7-pic-f { position: absolute; top: 0; left: 0; width: 400%; height: 400%; border: 0; transform: scale(.25); transform-origin: 0 0; pointer-events: none; background: #fff; }
.em7-pic-sms { padding: 10px; font-size: var(--t1); color: var(--ink-2); overflow: hidden; display: -webkit-box; -webkit-line-clamp: 8; -webkit-box-orient: vertical; }
.em7-pic-t { display: grid; gap: 2px; min-width: 0; }
.em7-pic-t b { font-size: var(--t2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.em7-pic-t small { font-size: var(--t1); color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.em7-pic-v { font-weight: 600; font-variant-numeric: tabular-nums; }
/* a send Klaviyo still calls Sending after its time */
.em7-chip.up.stuck { border-style: solid; border-color: var(--em7-bad); color: var(--em7-bad); }
/* Flows: the off and draft flows folded under the live ones */
.em7-fold { margin-top: 12px; }
.em7-fold > summary { cursor: pointer; font-weight: 600; padding: 8px 0; }
`;
