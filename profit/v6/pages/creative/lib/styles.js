/* Creative > Library styles: Ember tokens only (tokens.css), no new colors except the sample pictures' own
   backgrounds, which come from the data. Phone (under 768px): two pictures a row, 44px targets. */
export const CSS = `
.lb { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--sp-4); grid-column: 1 / -1; width: 100%; min-width: 0; }
.lb-main { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--sp-4); min-width: 0; }
.lb-top { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-2) var(--sp-3); min-width: 0; }
.lb-top .sp { flex: 1; }
.lb-top .tabs { flex: 0 1 auto; min-width: 0; }
.lb-folder { display: inline-flex; align-items: center; gap: 6px; height: 28px; max-width: 240px; padding: 0 var(--sp-3); border-radius: var(--r-pill); background: var(--bg-sunk); color: var(--ink-2); font-size: var(--fs-12); font-weight: 500; text-decoration: none; min-width: 0; }
.lb-folder span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lb-folder .ic { width: 14px; height: 14px; flex: none; }
@media (hover: hover) { .lb-folder:hover { background: var(--row-hover); color: var(--ink); } }
.lb-read { font-size: var(--fs-12); color: var(--muted); white-space: nowrap; }
.lb-add { display: grid; gap: var(--sp-3); padding: var(--sp-3) var(--sp-4); border-radius: var(--r-card); background: var(--surface); box-shadow: var(--sh-1); }
.lb-add h3 { font-size: var(--fs-14); font-weight: 600; }
.lb-add-f { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: var(--sp-3); align-items: start; }
.lb-acts { display: flex; gap: var(--sp-2); flex-wrap: wrap; align-items: center; }
.lb-msg { font-size: var(--fs-13); color: var(--bad); min-height: 1em; }
.lb-countline { margin: 0; display: flex; flex-wrap: wrap; gap: 4px 18px; font-size: var(--fs-13); color: var(--muted); }
.lb-countline b { color: var(--ink); font-weight: 600; font-variant-numeric: tabular-nums; }
.lb-counts { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: var(--sp-3); padding: var(--sp-3) var(--sp-4); border-radius: var(--r-card); background: var(--surface); box-shadow: var(--sh-1); }
.lb-count { display: grid; gap: 2px; min-width: 0; }
.lb-count b { font-family: var(--display); font-size: var(--fs-24); line-height: var(--lh-24); font-weight: 600; font-variant-numeric: tabular-nums; color: var(--ink); }
.lb-count span { font-size: var(--fs-13); color: var(--ink-2); }
.lb-count small { font-size: var(--fs-12); color: var(--muted); }
.lb-tools { display: grid; gap: var(--sp-2); min-width: 0; }
.lb-find { display: flex; gap: var(--sp-3); align-items: center; flex-wrap: wrap; min-width: 0; }
.lb-find .lb-q { position: relative; flex: 1 1 280px; min-width: 0; max-width: 480px; }
.lb-find .lb-q .ic { position: absolute; left: 10px; top: 50%; transform: translateY(-50%); width: 16px; height: 16px; color: var(--muted); pointer-events: none; }
.lb-find .lb-q .inp { padding-left: 34px; }
.lb-find .lb-n { font-size: var(--fs-12); color: var(--muted); }
.lb-chips { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; min-width: 0; }
.lb-chips > span { font-size: var(--fs-12); color: var(--muted); margin-right: 2px; }
.lb-chips .chip { cursor: pointer; font: inherit; font-size: var(--fs-12); gap: 6px; }
.lb-chips .chip i { font-style: normal; color: var(--muted); font-variant-numeric: tabular-nums; }
.lb-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(168px, 1fr)); gap: var(--sp-3); min-width: 0; }
.lb-grid.refs { grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); }
.lb-tile { display: grid; gap: 6px; align-content: start; width: 100%; min-width: 0; padding: var(--sp-2); border: 0; border-radius: var(--r-ctl); background: var(--surface); box-shadow: var(--sh-1); text-align: left; cursor: pointer; font: inherit; color: var(--ink); }
.lb-tile:focus-visible { outline: 2px solid var(--ember-500); outline-offset: 2px; }
@media (hover: hover) { .lb-tile:hover { background: var(--surface-2); } }
.lb-tile .t { font-size: var(--fs-13); font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.lb-tile .m { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; font-size: var(--fs-12); color: var(--muted); min-width: 0; }
.lb-tile .n { font-size: var(--fs-12); color: var(--ink-2); overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.lb-tile.new { box-shadow: inset 0 0 0 2px var(--ember-500), var(--sh-1); }
.lb-pic { position: relative; }
.lb-badge { position: absolute; left: 6px; top: 6px; height: 20px; padding: 0 var(--sp-2); border-radius: var(--r-chip); background: rgba(22,19,15,.72); color: #FBF8F3; font-size: var(--fs-11); font-weight: 600; display: inline-flex; align-items: center; }
.lb-face { width: 100%; aspect-ratio: 4 / 5; border-radius: var(--r-chip); background: var(--bg-sunk); display: grid; align-content: end; gap: 4px; padding: var(--sp-3); overflow: hidden; color: var(--ink); min-width: 0; }
.lb-face .ic { width: 20px; height: 20px; color: var(--muted); }
.lb-face small { font-size: var(--fs-12); color: var(--muted); overflow-wrap: anywhere; }
.lb-face b { font-size: var(--fs-14); line-height: 1.25; overflow-wrap: anywhere; }
.lb-face.big { aspect-ratio: 4 / 5; max-width: 320px; }
.lb-cap { font-size: var(--fs-12); color: var(--muted); justify-self: center; }
.lb-err { display: grid; }

/* the sheets */
.lbs { display: grid; gap: var(--sp-4); min-width: 0; }
.lbs section { display: grid; gap: var(--sp-2); min-width: 0; }
.lbs h3 { font-size: var(--fs-14); font-weight: 600; }
.lbs .pr-pic, .lbs .lb-face { max-width: 320px; }
.lbs-facts { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 6px var(--sp-3); margin: 0; }
.lbs-facts dt { font-size: var(--fs-12); color: var(--muted); padding-top: 2px; }
.lbs-facts dd { margin: 0; font-size: var(--fs-13); overflow-wrap: anywhere; }
.lbs-tags { display: flex; gap: 6px; flex-wrap: wrap; }
.lbs-tags span { height: 24px; padding: 0 var(--sp-2); border-radius: var(--r-pill); background: var(--bg-sunk); color: var(--ink-2); font-size: var(--fs-12); display: inline-flex; align-items: center; }
.lbs-quiet { font-size: var(--fs-12); color: var(--muted); }
.lbs-note { font-size: var(--fs-13); overflow-wrap: anywhere; white-space: pre-wrap; }
.lbs-ta { width: 100%; min-height: 76px; padding: var(--sp-2) var(--sp-3); border: 0; border-radius: var(--r-chip); background: var(--surface); box-shadow: inset 0 0 0 1px var(--line-strong); color: var(--ink); font: inherit; font-size: var(--fs-13); resize: vertical; }
.lbs-ta:focus-visible { outline: none; box-shadow: inset 0 0 0 1px var(--ember-500), 0 0 0 3px var(--ember-100); }

@media (max-width: 1100px) { .lb-counts { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) {
  .lb-counts { grid-template-columns: repeat(2, minmax(0, 1fr)); padding: var(--sp-3); }
  .lb-count b { font-size: var(--fs-20); line-height: var(--lh-20); }
  .lb-grid, .lb-grid.refs { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sp-2); }
  .lb-add-f { grid-template-columns: minmax(0, 1fr); }
  .lb-acts .btn { flex: 1 1 140px; min-height: var(--hit); }
  .lb-chips .chip { height: var(--hit); }
  .lb-folder { height: var(--hit); max-width: 100%; }
  .lbs-facts { grid-template-columns: minmax(0, 1fr); }
  .lb-top .tabs { width: 100%; }
  .lb-top .sp { display: none; }
  .lb-top > .btn:last-child { margin-left: auto; }
}
`;
