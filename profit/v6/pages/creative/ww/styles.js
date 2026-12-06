/* Creative > What works styles: Ember tokens only (tokens.css). Phone (under 768px): tiles two by two, the wall two
   cards wide (app.css .adgrid), tables scroll inside their own box, 44px targets. */
export const CSS = `
.ww { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--sp-5); grid-column: 1 / -1; width: 100%; min-width: 0; }
.ww .muted { color: var(--muted); }
.ww-top { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-2) var(--sp-3); font-size: var(--fs-13); color: var(--ink-2); }
.ww-top .sp { flex: 1; }
.ww-src { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
.ww-src svg { flex: none; }
.ww-tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--sp-3); }
.ww-tile { display: grid; gap: 6px; align-content: start; padding: var(--sp-3) var(--sp-4); border-radius: var(--r-card); background: var(--surface); box-shadow: var(--sh-1); min-width: 0; }
.ww-tile > span { font-size: var(--fs-13); color: var(--ink-2); }
.ww-tile > b { font-family: var(--display); font-size: var(--fs-24); line-height: var(--lh-24); font-weight: 600; font-variant-numeric: tabular-nums; }
.ww-tile small { font-size: var(--fs-12); color: var(--muted); }
.ww-tile .spark { width: 100%; max-width: 160px; }
.ww-split { display: flex; height: 10px; border-radius: var(--r-pill); overflow: hidden; background: var(--bg-sunk); gap: 2px; }
.ww-split button { border: 0; padding: 0; margin: 0; min-width: 4px; cursor: pointer; }
.ww-split button.meeting { background: var(--good); }
.ww-split button.under { background: var(--bad); }
.ww-split button.early { background: var(--line-strong); }
.ww-split button[aria-pressed="true"] { outline: 2px solid var(--ember-500); outline-offset: 1px; }
.ww-keys { display: flex; flex-wrap: wrap; gap: 2px 10px; font-size: var(--fs-12); color: var(--muted); }
.ww-keys i { display: inline-block; width: 8px; height: 8px; border-radius: 2px; margin-right: 4px; vertical-align: 0; }
.ww-keys i.meeting { background: var(--good); } .ww-keys i.under { background: var(--bad); } .ww-keys i.early { background: var(--line-strong); }
.ww-thumbs { display: flex; gap: 4px; }
.ww-thumbs img, .ww-thumbs span { width: 24px; height: 24px; border-radius: 4px; object-fit: cover; background: var(--surface-3); }
.ww-sec { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--sp-3); min-width: 0; }
.ww-sec > div { min-width: 0; }
.ww-sec > h2 { font-size: var(--fs-16); font-weight: 600; margin: 0; display: flex; align-items: baseline; gap: var(--sp-2); flex-wrap: wrap; }
.ww-sec > h2 small { font-size: var(--fs-13); font-weight: 400; color: var(--muted); }
.ww-tools { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-2); }
.ww-tools .sp { flex: 1; }
.ww-chips { display: flex; flex-wrap: wrap; gap: var(--sp-1); }
.ww-chips .chip b { font-variant-numeric: tabular-nums; margin-left: 4px; }
.ww-more { justify-self: center; }
.ww-groups { display: grid; gap: 2px; }
.ww-g { display: grid; grid-template-columns: minmax(120px, 1.4fr) minmax(120px, 2fr) 64px 72px; align-items: center; gap: var(--sp-3); padding: 8px var(--sp-3); border: 0; border-radius: var(--r-ctl); background: var(--surface); color: var(--ink); text-align: left; font: inherit; cursor: pointer; min-height: var(--hit); }
.ww-g[aria-pressed="true"] { box-shadow: inset 0 0 0 2px var(--ember-500); }
@media (hover: hover) { .ww-g:hover { background: var(--row-hover); } }
.ww-g.small { color: var(--muted); }
.ww-g .n { display: grid; gap: 2px; min-width: 0; }
.ww-g .n b { font-weight: 600; overflow-wrap: anywhere; }
.ww-g .n small { font-size: var(--fs-12); color: var(--muted); }
.ww-g .pair { display: grid; gap: 3px; font-size: var(--fs-12); color: var(--muted); }
.ww-g .pair span { display: grid; grid-template-columns: 44px minmax(0, 1fr) 36px; align-items: center; gap: 6px; }
.ww-g .pair em { font-style: normal; text-align: right; font-variant-numeric: tabular-nums; }
.ww-g .v { text-align: right; font-variant-numeric: tabular-nums; font-size: var(--fs-13); }
.ww-g.head { background: none; cursor: default; min-height: 0; padding-top: 0; padding-bottom: 0; font-size: var(--fs-12); color: var(--muted); }
.ww-tbl { overflow-x: auto; border-radius: var(--r-card); background: var(--surface); box-shadow: var(--sh-1); }
.ww-tbl table { width: 100%; border-collapse: collapse; font-size: var(--fs-13); }
.ww-tbl th, .ww-tbl td { padding: 8px var(--sp-3); text-align: right; white-space: nowrap; border-bottom: 1px solid var(--line); }
.ww-tbl th { font-weight: 500; color: var(--muted); font-size: var(--fs-12); }
.ww-tbl th:first-child, .ww-tbl td:first-child { text-align: left; white-space: normal; }
.ww-tbl td { font-variant-numeric: tabular-nums; }
.ww-tbl tr:last-child td { border-bottom: 0; }
.ww-ad { display: inline-flex; align-items: center; gap: 8px; border: 0; background: none; padding: 0; color: var(--ink); font: inherit; text-align: left; cursor: pointer; min-height: 32px; }
.ww-ad img, .ww-ad span.ph { width: 32px; height: 32px; border-radius: 6px; object-fit: cover; background: var(--surface-3); flex: none; }
.ww-ad:focus-visible { outline: 2px solid var(--ember-500); outline-offset: 2px; }
.ww-fade td .dn { color: var(--bad); }
.ww-note { font-size: var(--fs-12); color: var(--muted); }
.ww-under { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; font-size: var(--fs-12); color: var(--muted); text-align: center; }
.ww-under .small { font-style: italic; }
.ww-chart { border-radius: var(--r-card); background: var(--surface); box-shadow: var(--sh-1); padding: var(--sp-3); min-width: 0; }
@media (max-width: 1100px) { .ww-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 767px) {
  .ww { gap: var(--sp-4); }
  .ww-g { grid-template-columns: minmax(0, 1fr) 64px; }
  .ww-g .pair { grid-column: 1 / -1; grid-row: 2; }
  .ww-g .v.cpa { display: none; }
  .ww-g.head { display: none; }
  .ww-under { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .ww-tools .chip { min-height: 32px; }
}
/* the new look's fatigue watch list (watch-view.js) */
.wl-tools { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-2); }
.wl-tools .sp { flex: 1; }
.wl-tools .muted { font-size: var(--fs-13); }
.wl-prog { margin: 0; display: flex; align-items: center; gap: var(--sp-3); font-size: var(--fs-12); color: var(--muted); font-variant-numeric: tabular-nums; }
.wl-bar { flex: 0 0 120px; height: 3px; border-radius: var(--r-pill); background: var(--data-track); overflow: hidden; }
.wl-bar i { display: block; height: 100%; background: var(--data); transition: width 240ms var(--ease-out); }
.wl { display: grid; border-radius: var(--r-card); background: var(--surface); box-shadow: var(--sh-1); overflow: hidden; }
.wl-row { display: grid; grid-template-columns: minmax(180px, 1.5fr) minmax(150px, 1fr) minmax(150px, 1fr) 84px minmax(200px, 1.5fr); align-items: center; gap: var(--sp-4); padding: 10px var(--sp-4); border-bottom: 1px solid var(--line); min-width: 0; }
.wl-row:last-child { border-bottom: 0; }
.wl-row.head { padding-top: 8px; padding-bottom: 8px; font-size: var(--fs-12); color: var(--muted); font-weight: 500; }
.wl-row .r { text-align: right; }
.wl-ad, .wl-m, .wl-do { min-width: 0; }
.wl-name { display: grid; gap: 1px; min-width: 0; }
.wl-name b { font-weight: 600; font-size: var(--fs-13); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wl-name small { font-size: var(--fs-12); color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wl-m { display: grid; grid-template-columns: auto; gap: 2px; }
.wl-k { display: none; font-size: var(--fs-11); color: var(--muted); }
.wl-n { font-size: var(--fs-12); color: var(--ink-2); font-variant-numeric: tabular-nums; white-space: nowrap; }
.wl-n em { font-style: normal; color: var(--muted); }
.wl-n em.dn { color: var(--bad); font-weight: 600; }
.wl-spark { display: block; overflow: visible; }
.wl-sw { display: block; position: relative; width: max-content; max-width: 100%; border-radius: 4px; outline: none; }
.wl-sw:focus-visible { box-shadow: var(--focus); }
.wl-spark.none { width: 120px; height: 30px; }
.wl-spark .wl-late { fill: var(--bg-sunk); }
.wl-spark .wl-avg { stroke: var(--line-strong); stroke-width: 1; stroke-dasharray: 2 2; }
.wl-spark .wl-line { fill: none; stroke: var(--slate); stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
.wl-spark .wl-end { fill: var(--slate); stroke: var(--surface); stroke-width: 1.5; }
.wl-spark.bad .wl-line { stroke: var(--bad); }
.wl-spark.bad .wl-end { fill: var(--bad); }
.wl-spark .wl-hit { fill: transparent; }
@media (hover: hover) { .wl-spark .wl-hit:hover { fill: color-mix(in srgb, var(--data) 10%, transparent); } }
.wl-spend { font-variant-numeric: tabular-nums; font-size: var(--fs-13); }
.wl-do { display: flex; align-items: flex-start; gap: var(--sp-2); font-size: var(--fs-13); line-height: 1.35; }
.wl-do .pill { flex: none; }
.wl-say.muted { color: var(--muted); }
@media (max-width: 1100px) { .wl-row { grid-template-columns: minmax(150px, 1.3fr) minmax(130px, 1fr) minmax(130px, 1fr) 72px minmax(170px, 1.3fr); gap: var(--sp-3); } }
@media (max-width: 767px) {
  .wl-tools .muted { display: none; }
  .wl-row { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); grid-template-areas: "ad spend" "ctr freq" "do do"; gap: var(--sp-2) var(--sp-3); padding: 12px var(--sp-3); }
  .wl-row.head { display: none; }
  .wl-ad { grid-area: ad; } .wl-spend { grid-area: spend; align-self: start; }
  .wl-m:nth-child(2) { grid-area: ctr; } .wl-m:nth-child(3) { grid-area: freq; }
  .wl-do { grid-area: do; }
  .wl-k { display: block; }
  .wl-spark { width: 100%; max-width: 160px; }
}
`;
