/* Agency > Money, the new look: the page's own layout (the parts' styles live in v7-system.css). Added only in the
   new look, by money7.js. Tokens only, no new colors. Ember: the Margin tile and the kept share of each client's bar. */
export const MONEY7_CSS = `
.l7-mn { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--gap); min-width: 0; }
.l7-mn > *, .l7-mn .l7-card > * { min-width: 0; }
.l7-mn-head { display: flex; align-items: center; }
/* the month picker: in the top bar from 1100px up, in the page head (beside the question, under it on a phone) below */
.l7-mn-top { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 8px 16px; min-width: 0; }
.l7-mn-top > :first-child { flex: 1 1 320px; min-width: 0; }
.l7-mn-pick { display: none; }
@media (max-width: 1099px) { .l7 .l7-mn-head, .l7-mn-head { display: none; } .l7-mn-pick { display: block; } .l7-mn-pick .l7-dd { min-width: 168px; } }
.l7-mn-head .l7-dd { min-width: 168px; }
.l7-mn-tiles { grid-auto-rows: 1fr; }
@media (max-width: 760px) { .l7-mn-tiles { grid-auto-rows: auto; align-content: start; } .l7-mn-tiles > .l7-tile { align-content: start; } }
@media (min-width: 761px) { .l7-mn-tiles { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.l7-mn-st .l7-num { font-family: var(--sans, inherit); font-size: var(--t3); line-height: 1.25; white-space: normal; letter-spacing: 0; }
.l7-mn-pct, .l7-mn-tiles .l7-wn { margin-top: 6px; font-size: var(--t1); color: var(--ink-2); }
/* the one ember highlight: the Margin tile, an ember rim and a soft aura, never a fill */
.l7-mn-tiles .l7-tile.l7-mn-hot { background: linear-gradient(180deg, color-mix(in oklab, var(--ember) 9%, var(--tile-a)), var(--tile-b));
  box-shadow: var(--sh-tile), inset 0 0 0 1px color-mix(in oklab, var(--ember) 42%, transparent), 0 14px 36px -18px color-mix(in oklab, var(--ember) 70%, transparent); }
.l7-mn-tiles .l7-tile.l7-mn-hot:focus-visible { box-shadow: var(--focus); }
.l7-mn-trust { display: grid; gap: 8px; }
.l7-mn-trust:empty { display: none; }
.l7-mn-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.l7-mn-w { white-space: normal; font-size: var(--t1); padding: 4px 10px 4px 8px; }
.l7-mn-w .ic { width: 14px; height: 14px; flex: none; }
.l7-mn-model { margin: 0; font-size: var(--t1); line-height: 1.5; color: var(--muted); max-width: 90ch; }
.l7-mn-body { display: grid; gap: 16px; padding: 0 12px 12px; }
.l7-mn-body > .l7-sbox, .l7-mn-body > .l7-skel { margin: 0; }
.l7-mn-warn { display: flex; align-items: flex-start; gap: 8px; margin: 0; padding: 10px 12px; border-radius: var(--r3); font-size: var(--t2); color: var(--bad); background: var(--bad-bg); }
.l7-mn-warn .ic { width: 16px; height: 16px; flex: none; margin-top: 2px; }
.l7-mn-q { color: var(--muted); font-weight: 500; }
.l7-mn-nil { color: var(--muted); }
.l7-mn-neg { color: var(--bad); }
.l7-mn-kv { display: inline-flex; align-items: center; gap: 8px; }
.l7-mn-kv.neg { color: var(--bad); }
.l7-mn-cn { display: grid; gap: 1px; min-width: 0; }
.l7-mn-cn small { font-size: var(--t1); font-weight: 500; color: var(--muted); }
.l7-mn-cn.un { font-style: italic; color: var(--ink-2); }
.l7-mn-nx { display: grid; justify-items: start; gap: 1px; padding-block: 6px; }
/* Money coming in on a phone: the client name gets its own full-width first line, the chips wrap under it */
@media (max-width: 599px) {
  .l7-mn-intbl tbody tr { grid-template-columns: auto minmax(0, 1fr) !important; gap: 6px 16px !important; }
  .l7-mn-intbl tbody tr > :first-child { grid-column: 1 / -1; }
  .l7-mn-intbl tbody td.keep:nth-child(2) { align-items: flex-start; }
  .l7-mn-intbl tbody td.keep { white-space: normal; min-width: 0; }
  .l7-mn-intbl .l7-mn-sts { justify-content: flex-end; }
}
/* collapsed (a card under 600px wide, 600 to 767 on screen): fixed columns so every row's invoice and status line up */
@container (max-width: 600px) { .l7-mn-intbl .l7-tbl tbody tr { grid-template-columns: minmax(0, 1fr) 112px 200px; } }
/* the past due row: a red rule at its start */
.l7-mn-intbl tbody tr:has(.l7-mn-cn.late) > th { box-shadow: inset 3px 0 0 var(--bad); }
.l7-mn-intbl tbody tr:has(.l7-mn-cn.late) > * { background: color-mix(in oklab, var(--bad) 5%, transparent); }
@container (max-width: 600px) { .l7-mn-intbl tbody tr:has(.l7-mn-cn.late) { box-shadow: inset 3px 0 0 var(--bad); background: color-mix(in oklab, var(--bad) 5%, transparent); } .l7-mn-intbl tbody tr:has(.l7-mn-cn.late) > th, .l7-mn-intbl tbody tr:has(.l7-mn-cn.late) > td { box-shadow: none; background: none; } }
.l7-mn-nx small { font-size: var(--t1); color: var(--muted); font-weight: 500; }
.l7-mn-sts { display: inline-flex; flex-wrap: wrap; gap: 6px; }
.l7-mn-totline { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 16px; padding: 12px 4px 0; border-top: 1px solid var(--line); font-size: var(--t2); color: var(--ink-2); }
.l7-mn-totline b { font-family: var(--display); font-size: var(--t3); color: var(--ink); font-variant-numeric: tabular-nums; }
.l7-mn-ok { display: inline-flex; align-items: center; gap: 4px; margin-left: auto; font-size: var(--t1); color: var(--good); }
.l7-mn-ok .ic { width: 14px; height: 14px; }
.l7-mn-foot { display: flex; flex-wrap: wrap; gap: 8px; }
.l7-mn-foot a.l7-btn { text-decoration: none; height: auto; min-height: 40px; white-space: normal; text-align: left; max-width: 100%; }
.l7-mn .l7-tbl { max-height: none; }

/* the margin bar (local part): name | bar | value. The bar is money in: the cost share sunk, the kept share in ember
   (--grad-bar). A loss runs the cost past money in, in --bad, with the word. No input: no bar, a line saying what. */
.l7-mn-chart { display: grid; gap: 8px; }
.l7-mn-leg { display: flex; flex-wrap: wrap; gap: 6px 16px; padding: 0 12px; font-size: var(--t1); color: var(--ink-2); }
.l7-mn-leg span { display: inline-flex; align-items: center; gap: 6px; }
.l7-mn-leg i { width: 12px; height: 12px; border-radius: 3px; flex: none; }
.l7-mn-leg i.k { background: var(--grad-bar); }
.l7-mn-leg i.c { background: color-mix(in oklab, var(--ink) 18%, var(--sunk)); }
.l7-mn-leg i.o { background: var(--bad); }
.l7-mn-div { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }
.l7-mn-dr { width: 100%; display: grid; grid-template-columns: minmax(140px, 28%) minmax(0, 1fr) minmax(150px, auto); align-items: center; gap: 16px;
  min-height: 52px; padding: 6px 12px; border: 1px solid transparent; border-radius: var(--r3); background: none; font: inherit; color: inherit; text-align: left; cursor: pointer;
  transition: background-color var(--d-fast) var(--ease-out), opacity var(--d-fast) var(--ease-out), transform var(--d-press) var(--ease-out); }
.l7-mn-dr:focus-visible { outline: none; box-shadow: var(--focus); }
@media (hover: hover) { .l7-mn-dr:hover { background: color-mix(in oklab, var(--ink) 5%, transparent); } .l7-mn-div.hov .l7-mn-dr:not(:hover) { opacity: .6; } }
.l7-mn-dr:active { transform: scale(.985); }
.l7-mn-dn { display: grid; gap: 1px; min-width: 0; }
.l7-mn-dn b { font-size: var(--t2); font-weight: 600; color: var(--ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.l7-mn-dn small { font-size: var(--t1); color: var(--muted); }
.l7-mn-dt { position: relative; height: 22px; min-width: 0; }
.l7-mn-dt i { position: absolute; top: 2px; bottom: 2px; }
.l7-mn-cost { background: color-mix(in oklab, var(--ink) 18%, var(--sunk)); border-radius: 5px 0 0 5px; }
.l7-mn-kept { background: var(--grad-bar); border-radius: 0 5px 5px 0; }
.l7-mn-over { background: var(--bad); border-radius: 0 5px 5px 0; }
.l7-mn-dt .l7-mn-edge { position: absolute; top: -2px; bottom: -2px; width: 2px; margin-left: -1px; border-radius: 1px; background: var(--ink); }
.l7-mn-dv { display: inline-flex; align-items: center; justify-content: flex-end; gap: 8px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.l7-mn-dv b { font-family: var(--display); font-size: var(--t2); font-weight: 700; color: var(--ink); }
.l7-mn-dv small { font-size: var(--t1); color: var(--ink-2); min-width: 64px; text-align: right; }
.l7-mn-dv.neg b { color: var(--bad); }
.l7-mn-dr.q { grid-template-columns: minmax(140px, 28%) minmax(0, 1fr); }
.l7-mn-need { display: inline-flex; align-items: center; gap: 8px; min-width: 0; font-size: var(--t2); color: var(--ink-2); }
.l7-mn-need .ic { width: 16px; height: 16px; flex: none; color: var(--muted); }
.l7-mn-fn { padding: 0 4px; }

/* the client sheet */
.l7-mn-sh { display: grid; gap: 16px; }
.l7-mn-sh h3 { margin: 8px 0 0; font-size: var(--t2); font-weight: 600; color: var(--ink); }
.l7-mn-sh .l7-kv { margin: 0; }
.l7-mn-months .l7-tbl { max-height: none; }

@media (max-width: 760px) {
  .l7-mn-dr { grid-template-columns: minmax(0, 1fr) auto; gap: 6px 12px; padding: 10px 8px; }
  .l7-mn-dt { grid-column: 1 / -1; grid-row: 2; }
  .l7-mn-dr.q { grid-template-columns: minmax(0, 1fr); }
  .l7-mn-leg { padding: 0 8px; }
  .l7-mn-dv { justify-content: flex-end; }
  .l7-mn-body { padding: 0 4px 8px; }
  .l7-mn-ok { margin-left: 0; }
}
@media (prefers-reduced-motion: reduce) { .l7-mn-dr { transition: background-color var(--d-fast) ease; } .l7-mn-dr:active { transform: none; } }
`;
