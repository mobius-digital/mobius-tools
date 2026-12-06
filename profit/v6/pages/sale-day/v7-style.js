/* Sale day on v7 (pages/sale-day/v7.js): only the page-level rules the kit does not carry. Every rule sits under
   .l7.sd7; tokens from v7-system.css only. Ember is the primary action (Approve) and the best hour bar; good and bad
   are goal state only (the ladder fills, the gap chips); the break-even, hold and goal ticks are ink. */

export const SD7_CSS = `
.l7.sd7 .l7-card > .l7-card-h, .l7.sd7 .l7-card > .l7-ans, .l7.sd7 .l7-card > .l7-splitw, .l7.sd7 .l7-card > p, .l7.sd7 .l7-card > small { padding-left: 0; padding-right: 0; } /* kit follow-up: .l7-card-h sits 12px inside the card body */
.l7.sd7 { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; padding-top: 8px; }
.l7.sd7 > * { min-width: 0; }
.l7.sd7 .sd7-ask { margin: 0 0 4px; display: grid; gap: 8px; justify-items: start; }
.l7.sd7 .sd7-ask > * { justify-self: stretch; }
.l7.sd7 .sd7-vchip { display: none; justify-self: start; }
@media (max-width: 1000px) { .l7.sd7 .sd7-vchip { display: flex; } .l7.sd7 .sd7-vchip .l7-state { font-size: 14px; padding: 6px 12px 6px 9px; } }
.l7.sd7 .sd7-q { margin: 0; font-size: clamp(22px, 2.4vw, 28px); line-height: 1.15; font-weight: 700; color: var(--ink); text-wrap: balance; max-width: 34ch; }
.l7.sd7 .sd7-say { margin: 0; max-width: 72ch; font-size: 15px; line-height: 1.5; color: var(--ink-2); text-wrap: pretty; }
.l7.sd7 .sd7-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: var(--gap); align-items: stretch; min-width: 0; }
.l7.sd7 .sd7-grid > * { min-width: 0; }
.l7.sd7 .sd7-w12 { grid-column: span 12; } .l7.sd7 .sd7-w7 { grid-column: span 7; } .l7.sd7 .sd7-w6 { grid-column: span 6; } .l7.sd7 .sd7-w5 { grid-column: span 5; }
@media (max-width: 1000px) { .l7.sd7 .sd7-grid > [class*='sd7-w'] { grid-column: span 12; } .l7.sd7 .sd7-krow { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 600px) { .l7.sd7 .sd7-krow { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.l7.sd7 .l7-tile .l7-lbl { align-items: flex-start; } .l7.sd7 .l7-tile .l7-lbl > span:first-child { white-space: normal; overflow: visible; text-overflow: clip; }
.l7.sd7 .sd7-tsub { display: flex; margin: 10px 0 8px; min-height: 0; min-width: 0; max-width: 100%; }
.l7.sd7 .sd7-tsub .l7-state.sd7-over { min-width: 0; max-width: 100%; white-space: normal; overflow-wrap: anywhere; line-height: 1.25; } /* wraps inside the tile, never past it */
.l7.sd7 .sd7-tsub .l7-state.sd7-over .ic { flex: none; }
.l7.sd7 .sd7-sofar { display: inline-grid; justify-items: end; gap: 1px; line-height: 1.2; }
.l7.sd7 .sd7-sofar small { font-size: 11px; color: var(--muted); }
.l7.sd7 .sd7-quiet { font-size: 13px; color: var(--muted); font-variant-numeric: tabular-nums; }
.l7.sd7 .sd7-note { margin: 16px 0 0; font-size: 13px; line-height: 1.5; color: var(--muted); max-width: 72ch; }
.l7.sd7 .sd7-note a { color: var(--ink); text-underline-offset: 3px; }
.l7.sd7 .sd7-foot { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 20px; }
.l7.sd7 .sd7-foot a.l7-btn { text-decoration: none; }
.l7.sd7 .sd7-h3 { margin: 24px 0 8px; font-size: 13px; font-weight: 600; color: var(--ink); }

/* the sale strip: name, day pips, clock, model */
.l7.sd7 .sd7-strip { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; margin-top: 4px; }
.l7.sd7 .sd7-sale { display: inline-flex; align-items: center; gap: 8px; font-size: 14px; color: var(--ink-2); }
.l7.sd7 .sd7-sale b { color: var(--ink); font-weight: 600; }
.l7.sd7 .sd7-sale .ic { width: 16px; height: 16px; color: var(--ember); }
.l7.sd7 .sd7-pips { display: flex; gap: 6px; flex-wrap: wrap; }
.l7.sd7 .sd7-pip { width: 32px; height: 32px; border-radius: var(--pill); border: 1px solid var(--line-strong); background: var(--surface); color: var(--ink-2);
  font: inherit; font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; cursor: pointer; transition: transform var(--d-press) var(--ease-out), background var(--d-fast) var(--ease-out); }
@media (hover: hover) and (pointer: fine) { .l7.sd7 .sd7-pip:hover:not([disabled]) { background: var(--row-hover); color: var(--ink); } }
.l7.sd7 .sd7-pip:active:not([disabled]) { transform: scale(.96); }
.l7.sd7 .sd7-pip { position: relative; }
.l7.sd7 .sd7-pip::before { content: ''; position: absolute; inset: -6px -3px; } /* 44px tall, 38px wide hit area on a 32px pip; the 6px gap keeps neighbours apart */
.l7.sd7 .sd7-pip:focus-visible { outline: none; box-shadow: var(--focus); }
.l7.sd7 .sd7-pip.today { border-color: var(--ember); color: var(--ink); }
.l7.sd7 .sd7-pip.on { background: var(--ink); color: var(--bg); border-color: var(--ink); }
.l7.sd7 .sd7-pip.future { border-style: dashed; color: var(--muted); cursor: default; }
.l7.sd7 .sd7-meta { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: var(--muted); }
.l7.sd7 .sd7-meta b { color: var(--ink); font-weight: 600; }
.l7.sd7 .sd7-meta .ic { width: 14px; height: 14px; }

/* Raise, hold or cut? */
.l7.sd7 .sd7-verdict { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px 16px; margin-top: 4px; }
.l7.sd7 .sd7-word { display: inline-flex; align-items: center; gap: 8px; font-size: var(--t4); line-height: 1.1; font-weight: 700; letter-spacing: -.02em; color: var(--ink); }
.l7.sd7 .sd7-word .ic { width: 28px; height: 28px; stroke-width: 2.2; }
.l7.sd7 .sd7-word.good { color: var(--good); } .l7.sd7 .sd7-word.bad { color: var(--bad); }
.l7.sd7 .sd7-reason { margin: 12px 0 0; font-size: 15px; line-height: 1.5; color: var(--ink-2); max-width: 62ch; }
.l7.sd7 .sd7-call .l7-sgrid { margin-top: 16px; }
.l7.sd7 .sd7-moves { list-style: none; margin: 0; padding: 0; display: grid; }
.l7.sd7 .sd7-moves li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px 16px; align-items: center; padding: 12px 0; border-top: 1px solid var(--line); }
.l7.sd7 .sd7-moves li:first-child { border-top: 0; }
.l7.sd7 .sd7-mv-n { display: grid; gap: 2px; min-width: 0; }
.l7.sd7 .sd7-mv-n b { font-size: 14px; font-weight: 600; color: var(--ink); overflow-wrap: anywhere; }
.l7.sd7 .sd7-mv-n small { font-size: 13px; line-height: 1.45; color: var(--muted); }
.l7.sd7 .sd7-mv-n small.sd7-rebased { color: var(--ink-2); }
.l7.sd7 .sd7-mv-a { justify-self: end; display: inline-flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 600; color: var(--ink); font-variant-numeric: tabular-nums; text-align: right; }
.l7.sd7 .sd7-mv-a .ic { width: 16px; height: 16px; flex: none; }
.l7.sd7 .sd7-mv-a.good .ic { color: var(--good); } .l7.sd7 .sd7-mv-a.bad .ic { color: var(--bad); }
.l7.sd7 .sd7-moves li.hold .sd7-mv-a { font-weight: 500; color: var(--muted); }
.l7.sd7 .sd7-moves li.hold .sd7-mv-n b { color: var(--ink-2); font-weight: 500; }
@media (max-width: 600px) { .l7.sd7 .sd7-moves li { grid-template-columns: minmax(0, 1fr); } .l7.sd7 .sd7-mv-a { justify-self: start; text-align: left; } }
.l7.sd7 .sd7-approve { min-height: 44px; }

/* the ladder: store MER rows on one scale with break-even, hold and goal */
.l7.sd7 .sd7-marks, .l7.sd7 .sd7-lrow, .l7.sd7 .sd7-axis { display: grid; grid-template-columns: 96px minmax(0, 1fr) 132px; gap: 0 14px; align-items: center; }
.l7.sd7 .sd7-marks { margin-top: 8px; height: 54px; align-items: end; }
.l7.sd7 .sd7-mk-row { position: relative; height: 100%; }
.l7.sd7 .sd7-mk { position: absolute; bottom: calc(var(--row) * 18px); transform: translateX(-50%); font-size: 12px; font-weight: 600; color: var(--ink-2); white-space: nowrap; font-variant-numeric: tabular-nums; }
.l7.sd7 .sd7-mk.left { transform: translateX(-100%); }
.l7.sd7 .sd7-ladder { display: grid; gap: 14px; margin-top: 6px; }
.l7.sd7 .sd7-live { margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--line); }
.l7.sd7 .sd7-ll { display: grid; gap: 2px; min-width: 0; }
.l7.sd7 .sd7-ll b { font-size: 14px; font-weight: 600; color: var(--ink); }
.l7.sd7 .sd7-lsrc { display: block; margin-top: 8px; }
.l7.sd7 .sd7-lsub { grid-column: 1 / -1; margin-top: 6px; font-size: 12px; line-height: 1.4; color: var(--muted); }
.l7.sd7 .sd7-lv { display: grid; justify-items: end; gap: 4px; }
.l7.sd7 .sd7-lv .l7-num { font-size: var(--t3); font-weight: 700; color: var(--ink); font-variant-numeric: tabular-nums; }
.l7.sd7 .sd7-lv .l7-state { font-size: 12px; padding: 3px 9px 3px 6px; }
.l7.sd7 .sd7-lv .l7-state .ic { width: 13px; height: 13px; }
.l7.sd7 .sd7-track { position: relative; height: 14px; border-radius: var(--pill); background: var(--sunk); box-shadow: var(--sh-sunk); }
.l7.sd7 .sd7-lrow.thick .sd7-track { height: 22px; }
.l7.sd7 .sd7-track.big { height: 16px; }
.l7.sd7 .sd7-fill { position: absolute; left: 0; top: 0; bottom: 0; border-radius: var(--pill); background: color-mix(in oklab, var(--ink) 38%, var(--surface)); }
.l7.sd7 .sd7-fill.good { background: var(--good); } .l7.sd7 .sd7-fill.bad { background: var(--bad); }
.l7.sd7 .sd7-tk { position: absolute; top: -4px; bottom: -4px; width: 2px; margin-left: -1px; border-radius: 1px; background: var(--ink); }
.l7.sd7 .sd7-tk.be { background: var(--ink-2); } .l7.sd7 .sd7-tk.hold { background: var(--muted); }
.l7.sd7 .sd7-tk.now { background: var(--ink); top: -5px; bottom: -5px; }
.l7.sd7 .sd7-few { position: absolute; left: 10px; top: 50%; transform: translateY(-50%); font-size: 12px; color: var(--muted); white-space: nowrap; }
.l7.sd7 .sd7-axis { margin-top: 8px; font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; }
.l7.sd7 .sd7-axis > div { display: flex; justify-content: space-between; }
@media (max-width: 600px) {
  .l7.sd7 .sd7-marks, .l7.sd7 .sd7-lrow, .l7.sd7 .sd7-axis { grid-template-columns: minmax(0, 1fr) auto; }
  .l7.sd7 .sd7-marks > span, .l7.sd7 .sd7-axis > span { display: none; }
  .l7.sd7 .sd7-marks .sd7-mk-row, .l7.sd7 .sd7-axis > div { grid-column: 1 / -1; }
  .l7.sd7 .sd7-lt { grid-column: 1 / -1; grid-row: 2; margin-top: 8px; }
}

/* Are we on pace? */
.l7.sd7 .sd7-pb { display: grid; gap: 10px; margin-top: 16px; }
.l7.sd7 .sd7-pb + .sd7-pb { margin-top: 24px; }
.l7.sd7 .sd7-pb-h { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; font-size: 14px; color: var(--ink-2); }
.l7.sd7 .sd7-pb-h .l7-num { font-size: var(--t3); font-weight: 700; color: var(--ink); font-variant-numeric: tabular-nums; }
.l7.sd7 .sd7-pb-t { margin: 0; font-size: 13px; line-height: 1.45; color: var(--muted); font-variant-numeric: tabular-nums; }
.l7.sd7 .sd7-pb-t.sd7-hot-t { margin-top: 12px; color: var(--bad); font-weight: 600; }
.l7.sd7 .l7-tile.sd7-hot { outline: 1px solid color-mix(in oklab, var(--bad) 50%, transparent); outline-offset: -1px; }

/* What changed today */
.l7.sd7 .sd7-chl { list-style: none; margin: 4px 0 0; padding: 0; display: grid; }
.l7.sd7 .sd7-chl li { display: grid; grid-template-columns: 64px minmax(0, 1fr); gap: 12px; padding: 10px 0; border-top: 1px solid var(--line); }
.l7.sd7 .sd7-chl li:first-child { border-top: 0; }
.l7.sd7 .sd7-chl time { font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; padding-top: 2px; }
.l7.sd7 .sd7-chs { display: grid; gap: 2px; min-width: 0; font-size: 14px; line-height: 1.4; color: var(--ink); overflow-wrap: anywhere; }
.l7.sd7 .sd7-chs small { font-size: 12px; color: var(--muted); }

/* the hour axis: the page picks the labelled hours (12pm always among them); the kit's fit pass must not hide them */
.l7.sd7 .sd7-hours .l7-xl span.sd7-x { visibility: visible !important; }

/* channels and days */
.l7.sd7 .sd7-ch .l7-splitw { margin: 8px 0 16px; }
.l7.sd7 .sd7-ch .l7-split { height: 24px; } /* each channel segment is a 24px or larger target */
.l7.sd7 .sd7-ch .l7-split-s { min-width: 24px; }
.l7.sd7 .sd7-short { display: none; }
.l7.sd7 .sd7-days .l7-state { min-width: 0; max-width: 100%; }

/* Top ads: a tile with no picture is a short plate with the format mark top left; the name sits under it once, in two lines */
.l7.sd7 .sd7-ads .l7-ad-pic:has(.l7-ad-none) { aspect-ratio: 16 / 9; }
.l7.sd7 .sd7-ads .l7-ad-none b { display: none; }
.l7.sd7 .sd7-ads .l7-ad-none:has(~ .l7-ad-vid) > span { display: none; }
.l7.sd7 .sd7-ads .l7-ad-vid { top: 8px; bottom: auto; left: 8px; right: auto; height: auto; }
.l7.sd7 .sd7-ads .l7-ad-best { top: auto; bottom: 8px; left: 8px; right: auto; display: inline-flex; align-items: center; gap: 4px; } /* its own corner: never on top of the format pill on a narrow tile */
.l7.sd7 .sd7-ads .l7-ad-best .ic { width: 12px; height: 12px; }
.l7.sd7 .sd7-ads .l7-adwall.sd7-n6 { grid-template-columns: repeat(6, minmax(0, 1fr)); }
.l7.sd7 .sd7-ads .l7-adwall.sd7-n4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
@media (max-width: 1100px) { .l7.sd7 .sd7-ads .l7-adwall.sd7-n6 { grid-template-columns: repeat(3, minmax(0, 1fr)); } .l7.sd7 .sd7-ads .l7-adwall.sd7-n4 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 767px) { .l7.sd7 .sd7-ads .l7-adwall.sd7-n6 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.l7.sd7 .sd7-ads .l7-ad-n { display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; text-overflow: ellipsis; overflow-wrap: anywhere; }
.l7.sd7 .sd7-ads .l7-at-set > span:last-child { display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
.l7.sd7 .sd7-days .l7-state, .l7.sd7 .sd7-days .sd7-quiet { font-size: 12px; }
.l7.sd7 .sd7-days .l7-state { padding: 3px 9px 3px 6px; }
.l7.sd7 .sd7-days .l7-state .ic { width: 13px; height: 13px; }
/* phone hit areas: 44px on the day buttons, the Chart / Table switch and sort headers */
@media (max-width: 767px) {
  .l7.sd7 .sd7-pips { gap: 6px; }
  .l7.sd7 .sd7-pip { width: 44px; height: 44px; font-size: 14px; } /* the day button is the 44px target itself (measured at 390) */
  .l7.sd7 .sd7-pip::before { inset: 0; }
  .l7.sd7 .l7-view-sw .l7-segc button { height: 36px; }
  .l7.sd7 .l7-view-sw .l7-segc button::after { content: ''; position: absolute; inset: -8px -2px; } /* a 52px tall halo, 44px+ by an elementFromPoint measure */
  .l7.sd7 .l7-th { min-height: 44px; position: relative; }
}

/* the day table and the channel table: the full table from 480px wide (the kit stacks them under 600px) */
@container (min-width: 480px) and (max-width: 600px) {
  .l7.sd7 .l7-tbl thead { position: static; width: auto; height: auto; overflow: visible; clip: auto; }
  .l7.sd7 .l7-tbl tr { display: table-row; padding: 0; border: 0; }
  .l7.sd7 .l7-tbl tbody th, .l7.sd7 .l7-tbl tbody td, .l7.sd7 .l7-tbl tfoot th, .l7.sd7 .l7-tbl tfoot td { display: table-cell; height: 44px; padding: 0 6px; border-bottom: 1px solid var(--line); font-weight: inherit; }
  .l7.sd7 .l7-tbl thead th { padding: 0 6px; white-space: normal; line-height: 1.2; }
  .l7.sd7 .l7-tbl tbody th span { white-space: normal; overflow: visible; }
  .l7.sd7 .l7-tbl tbody th { max-width: 160px; }
  .l7.sd7 .l7-tbl tbody th { font-weight: 600; }
  .l7.sd7 .l7-tbl td { color: var(--ink-2); }
  .l7.sd7 .l7-tbl td.keep::before { content: none; }
  .l7.sd7 .l7-tbl tfoot th, .l7.sd7 .l7-tbl tfoot td { font-weight: 700; color: var(--ink); border-top: 1px solid var(--line-strong); border-bottom: 0; }
}
/* stacked on a phone: Goal, Actual and Gap (days), Ad spend, Credited sales and ROAS (channels) stay in the row; names wrap */
@container (max-width: 479.98px) {
  .l7.sd7 .sd7-ch .l7-tbl tr { grid-template-columns: minmax(0, 1fr) auto auto auto; gap: 2px 12px; }
  .l7.sd7 .sd7-days .l7-tbl tr { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px 10px; }
  .l7.sd7 .sd7-days .l7-tbl tr > th { grid-column: 1 / -1; }
  .l7.sd7 .sd7-days .l7-tbl td.keep { align-items: flex-start; min-width: 0; }
  .l7.sd7 .sd7-days .sd7-sofar { justify-items: start; }
  .l7.sd7 .sd7-days .l7-tbl tbody th span, .l7.sd7 .sd7-ch .l7-tbl tbody th span { white-space: normal; overflow: visible; }
  .l7.sd7 .sd7-days .l7-tbl td.keep .l7-state { font-size: 12px; padding: 2px 8px 2px 5px; }
  .l7.sd7 .sd7-days .sd7-long { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  .l7.sd7 .sd7-days .sd7-short { display: inline; }
}
@media (prefers-reduced-motion: reduce) { .l7.sd7 .sd7-pip { transition: background var(--d-fast) linear; } .l7.sd7 .sd7-pip:active:not([disabled]) { transform: none; background: var(--row-hover); } }
`;
