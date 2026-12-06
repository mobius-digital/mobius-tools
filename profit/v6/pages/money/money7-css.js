/* Agency > Money, the new look: the page's own layout (the parts' styles live in v7-system.css). Added only in the
   new look, by money7.js. Tokens only, no new colors. Ember is spent once: the Margin tile. */
export const MONEY7_CSS = `
.l7-mn { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--gap); min-width: 0; }
.l7-mn > *, .l7-mn .l7-card > * { min-width: 0; }
.l7-mn-head { display: flex; align-items: center; }
.l7-mn-head .l7-dd { min-width: 168px; }
@media (max-width: 1000px) { .l7-mn-head .l7-dd { min-width: 0; max-width: 150px; } .l7-mn-head .l7-dd-v { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } }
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
.l7-mn-nx { display: grid; justify-items: start; gap: 1px; }
.l7-mn-nx small { font-size: var(--t1); color: var(--muted); font-weight: 500; }
.l7-mn-sts { display: inline-flex; flex-wrap: wrap; gap: 6px; }
.l7-mn-totline { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 16px; padding: 12px 4px 0; border-top: 1px solid var(--line); font-size: var(--t2); color: var(--ink-2); }
.l7-mn-totline b { font-family: var(--display); font-size: var(--t3); color: var(--ink); font-variant-numeric: tabular-nums; }
.l7-mn-ok { display: inline-flex; align-items: center; gap: 4px; margin-left: auto; font-size: var(--t1); color: var(--good); }
.l7-mn-ok .ic { width: 14px; height: 14px; }
.l7-mn-foot { display: flex; flex-wrap: wrap; gap: 8px; }
.l7-mn-foot a.l7-btn { text-decoration: none; }
.l7-mn .l7-tbl { max-height: none; }

/* the diverging bar (local part): name | track with the $0 line | value. Losses left of 0 in --bad with the word */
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
.l7-mn-dr.un .l7-mn-dn b { font-style: italic; font-weight: 500; color: var(--ink-2); }
.l7-mn-dt { position: relative; height: 22px; padding: 0; border-radius: var(--pill); overflow: hidden; }
.l7-mn-z { position: absolute; top: 3px; bottom: 3px; left: var(--z); width: 2px; margin-left: -1px; border-radius: 1px; background: color-mix(in oklab, var(--ink) 45%, transparent); }
.l7-mn-dt i { position: absolute; top: 4px; bottom: 4px; border-radius: 4px; background: color-mix(in oklab, var(--ink) 34%, var(--sunk)); transform-origin: var(--z) 50%; }
.l7-mn-dt i.neg { background: var(--bad); }
.l7-mn-dv { display: inline-flex; align-items: center; justify-content: flex-end; gap: 8px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.l7-mn-dv b { font-family: var(--display); font-size: var(--t2); font-weight: 700; color: var(--ink); }
.l7-mn-dv small { font-size: var(--t1); color: var(--ink-2); min-width: 44px; text-align: right; }
.l7-mn-dv.neg b { color: var(--bad); }
.l7-mn-dv.q { font-size: var(--t1); color: var(--muted); white-space: normal; text-align: right; }

/* the client sheet */
.l7-mn-sh { display: grid; gap: 16px; }
.l7-mn-sh h3 { margin: 8px 0 0; font-size: var(--t2); font-weight: 600; color: var(--ink); }
.l7-mn-sh .l7-kv { margin: 0; }
.l7-mn-months .l7-tbl { max-height: none; }

@media (max-width: 760px) {
  .l7-mn-dr { grid-template-columns: minmax(0, 1fr) auto; gap: 6px 12px; padding: 10px 8px; }
  .l7-mn-dt { grid-column: 1 / -1; grid-row: 2; }
  .l7-mn-dv { justify-content: flex-end; }
  .l7-mn-body { padding: 0 4px 8px; }
  .l7-mn-ok { margin-left: 0; }
  .l7-mn-head .l7-dd { min-width: 0; }
}
@media (prefers-reduced-motion: reduce) { .l7-mn-dr { transition: background-color var(--d-fast) ease; } .l7-mn-dr:active { transform: none; } }
`;
