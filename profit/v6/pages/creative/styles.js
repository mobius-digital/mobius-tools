/* Creative > Production styles: Ember tokens only (tokens.css), no new colors except the sample pictures' own
   backgrounds, which come from the data. Phone (under 768px): one column of cards, 44px targets. */
export const CSS = `
.pr { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--sp-4); grid-column: 1 / -1; width: 100%; min-width: 0; }
.pr .muted { color: var(--muted); }
.pr-top { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-2) var(--sp-3); }
.pr-top .sp { flex: 1; }
.pr-tiles { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--sp-3); }
.pr-tile { display: grid; gap: 2px; text-align: left; padding: var(--sp-3) var(--sp-4); border: 0; border-radius: var(--r-card); background: var(--surface); box-shadow: var(--sh-1); color: var(--ink); cursor: pointer; font: inherit; min-height: var(--hit); }
.pr-tile b { font-family: var(--display); font-size: var(--fs-24); line-height: var(--lh-24); font-weight: 600; font-variant-numeric: tabular-nums; }
.pr-tile span { font-size: var(--fs-13); color: var(--ink-2); }
.pr-tile[aria-pressed="true"] { box-shadow: inset 0 0 0 2px var(--ember-500), var(--sh-1); }
.pr-tile.bad b { color: var(--bad); }
@media (hover: hover) { .pr-tile:hover { background: var(--row-hover); } }
.pr-week { font-size: var(--fs-13); color: var(--ink-2); }
.pr-week b { color: var(--ink); }
.pr-board { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: var(--sp-3); align-items: start; }
.pr-col { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--sp-2); padding: var(--sp-2); border-radius: var(--r-card); background: var(--bg-sunk); min-width: 0; align-content: start; }
.pr-col-h { display: flex; justify-content: space-between; align-items: center; padding: 4px 6px 0; font-size: var(--fs-13); font-weight: 600; }
.pr-col-h span { color: var(--muted); font-weight: 500; font-variant-numeric: tabular-nums; }
.pr-none { padding: 4px 6px 8px; font-size: var(--fs-12); color: var(--faint); }
.pr-card { display: grid; gap: 6px; width: 100%; min-width: 0; padding: var(--sp-2); border: 0; border-radius: var(--r-ctl); background: var(--surface); box-shadow: var(--sh-1); text-align: left; cursor: pointer; font: inherit; color: var(--ink); }
.pr-card:focus-visible { outline: 2px solid var(--ember-500); outline-offset: 2px; }
@media (hover: hover) { .pr-card:hover { background: var(--surface-2); } }
.pr-meta { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: var(--fs-12); color: var(--muted); min-width: 0; }
.pr-meta b { color: var(--ink); font-variant-numeric: tabular-nums; }
.pr-t { font-size: var(--fs-13); font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; }
.pr-foot { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: var(--fs-12); color: var(--muted); min-width: 0; }
.pr-foot .late { color: var(--bad); font-weight: 600; }
.pr-foot .sp { flex: 1; }
.pr-pic { position: relative; width: 100%; aspect-ratio: 16 / 9; border-radius: var(--r-chip); background: var(--surface-3); overflow: hidden; display: grid; place-items: center; color: var(--muted); }
.pr-pic.tall { aspect-ratio: 4 / 5; }
.pr-pic img { width: 100%; height: 100%; object-fit: cover; display: block; }
.pr-pic .ic { width: 22px; height: 22px; }
.pr-pic .pr-art { padding: 10%; color: #fff; font-weight: 700; font-size: var(--fs-14); line-height: 1.15; letter-spacing: -0.01em; text-align: left; align-self: end; justify-self: start; }
.pr-pic .pr-play { position: absolute; left: 6px; bottom: 6px; width: 22px; height: 22px; border-radius: 50%; background: rgba(22,19,15,.72); color: #fff; display: grid; place-items: center; }
.pr-pic .pr-play .ic { width: 12px; height: 12px; }

/* the card sheet */
.ps { display: grid; gap: var(--sp-4); min-width: 0; }
.ps section { display: grid; gap: var(--sp-2); min-width: 0; }
.ps h3 { font-size: var(--fs-14); font-weight: 600; }
.ps-kick { display: flex; gap: var(--sp-2); flex-wrap: wrap; align-items: center; font-size: var(--fs-12); color: var(--muted); }
.ps-ad { display: grid; grid-template-columns: minmax(0, 200px) minmax(0, 1fr); gap: var(--sp-4); align-items: start; }
.ps-side { display: grid; gap: var(--sp-2); min-width: 0; align-content: start; }
.ps-side p { font-size: var(--fs-13); overflow-wrap: anywhere; }
.ps-cap { font-size: var(--fs-12); color: var(--muted); font-weight: 500; }
.ps-strip { display: flex; gap: 6px; flex-wrap: wrap; }
.ps-strip button { display: grid; gap: 2px; min-width: 64px; min-height: var(--hit); padding: 4px 8px; border: 0; border-radius: var(--r-chip); background: var(--surface); box-shadow: inset 0 0 0 1px var(--line-strong); color: var(--ink); text-align: left; cursor: pointer; font: inherit; font-size: var(--fs-12); }
.ps-strip button[aria-pressed="true"] { box-shadow: inset 0 0 0 2px var(--ember-500); }
.ps-acts { display: flex; gap: var(--sp-2); flex-wrap: wrap; align-items: center; }
.ps-do { display: grid; gap: var(--sp-3); padding: var(--sp-3) var(--sp-4); border-radius: var(--r-card); box-shadow: inset 0 0 0 1px var(--line-strong); }
.ps-row { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: var(--sp-3); align-items: center; }
.ps-brief { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 6px var(--sp-3); margin: 0; }
.ps-brief dt { font-size: var(--fs-12); color: var(--muted); padding-top: 2px; }
.ps-brief dd { margin: 0; font-size: var(--fs-13); overflow-wrap: anywhere; }
.ps-notes { display: grid; }
.ps-note { display: grid; gap: 2px; padding: var(--sp-2) 0; border-top: 1px solid var(--line); font-size: var(--fs-13); }
.ps-note:first-child { border-top: 0; }
.ps-note .h { color: var(--ink-2); display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.ps-note .h time { color: var(--faint); font-size: var(--fs-12); }
.ps-note p { overflow-wrap: anywhere; }
.ps-ta { width: 100%; min-height: 76px; padding: var(--sp-2) var(--sp-3); border: 0; border-radius: var(--r-chip); background: var(--surface); box-shadow: inset 0 0 0 1px var(--line-strong); color: var(--ink); font: inherit; font-size: var(--fs-13); resize: vertical; }
.ps-ta:focus-visible { outline: none; box-shadow: inset 0 0 0 1px var(--ember-500), 0 0 0 3px var(--ember-100); }
.ps-quiet { font-size: var(--fs-12); color: var(--muted); }

/* the Load sheet */
.ld { display: grid; gap: var(--sp-4); min-width: 0; }
.ld-box { display: grid; gap: 4px; padding: var(--sp-3) var(--sp-4); border-radius: var(--r-ctl); background: var(--bg-sunk); font-size: var(--fs-13); }
.ld-warn { display: grid; gap: 4px; padding: var(--sp-3) var(--sp-4); border-radius: var(--r-ctl); background: var(--warn-bg); color: var(--ink); font-size: var(--fs-13); }
.ld-where { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: var(--sp-3); }
.ld-f { display: grid; gap: 4px; min-width: 0; }
.ld-f small { font-size: var(--fs-12); color: var(--muted); }
.ld-f p { font-size: var(--fs-13); overflow-wrap: anywhere; }
.ld-f p.none { color: var(--bad); }
.ld-ads { display: grid; gap: var(--sp-2); }
.ld-ad { display: grid; grid-template-columns: 44px 72px minmax(0, 1fr); gap: var(--sp-3); align-items: start; padding: var(--sp-2); border-radius: var(--r-ctl); box-shadow: inset 0 0 0 1px var(--line); min-width: 0; }
.ld-ad.off { opacity: .6; }
.ld-ad.held { background: var(--bg-sunk); }
.ld-pick { display: grid; place-items: center; width: 44px; height: 44px; cursor: pointer; }
.ld-pick input { width: 20px; height: 20px; accent-color: var(--ember-500); }
.ld-adb { display: grid; gap: var(--sp-2); min-width: 0; }
.ld-adh { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: var(--fs-12); color: var(--muted); }
.ld-adh b { color: var(--ink); font-size: var(--fs-14); }
.ld-dry { display: grid; gap: var(--sp-2); padding: var(--sp-3) var(--sp-4); border-radius: var(--r-ctl); box-shadow: inset 0 0 0 1px var(--line-strong); font-size: var(--fs-13); }
.ld-ba { display: grid; grid-template-columns: 1fr 1fr; gap: var(--sp-3); }
.ld-dry ul { display: grid; gap: 4px; padding-left: 18px; margin: 0; }
.ld-dry li.bad { color: var(--bad); }
.ld-msg { font-size: var(--fs-13); min-height: 1em; }
.ld-msg.bad { color: var(--bad); font-weight: 500; }
.ld-msg.ok { color: var(--good); }
.ld-foot { display: flex; gap: var(--sp-2); justify-content: flex-end; flex-wrap: wrap; }
.ld-res { display: flex; justify-content: space-between; gap: var(--sp-2); align-items: center; flex-wrap: wrap; padding: var(--sp-2) 0; border-top: 1px solid var(--line); font-size: var(--fs-13); }
.ld-res:first-child { border-top: 0; }

/* the client's review */
.rv { display: grid; gap: var(--sp-4); min-width: 0; }
.rv-list { display: flex; gap: var(--sp-2); flex-wrap: wrap; }
.rv-main { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 320px); gap: var(--sp-4); align-items: start; }
.rv-stage { display: grid; gap: var(--sp-2); padding: var(--sp-4); border-radius: var(--r-card); background: var(--bg-sunk); justify-items: center; }
.rv-stage .pr-pic { max-width: 360px; }
.rv-nav { display: flex; gap: var(--sp-2); align-items: center; justify-content: center; font-size: var(--fs-13); color: var(--muted); }
.rv-bar { position: sticky; bottom: var(--sp-3); z-index: 5; display: flex; align-items: center; gap: var(--sp-2); flex-wrap: wrap; padding: var(--sp-3); border-radius: var(--r-card); background: var(--surface); box-shadow: var(--sh-1); }
.rv-bar p { flex: 1 1 200px; font-size: var(--fs-13); color: var(--ink-2); min-width: 0; }
.rv-coming { display: grid; }
.rv-coming div { display: flex; gap: var(--sp-2); align-items: center; padding: var(--sp-2) 0; border-top: 1px solid var(--line); font-size: var(--fs-13); flex-wrap: wrap; }
.rv-coming div:first-child { border-top: 0; }
.rv-coming .sp { flex: 1; }

@media (max-width: 1100px) { .pr-board { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) {
  .pr-tiles { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--sp-2); }
  .pr-tile { padding: var(--sp-2) var(--sp-3); }
  .pr-board { grid-template-columns: minmax(0, 1fr); }
  .pr-card { grid-template-columns: 76px minmax(0, 1fr); align-items: center; min-height: var(--hit); }
  .pr-card .pr-body { display: grid; gap: 4px; min-width: 0; }
  .ps-ad { grid-template-columns: minmax(0, 1fr); }
  .ps-ad .pr-pic { max-width: 240px; }
  .ps-row, .ps-brief { grid-template-columns: minmax(0, 1fr); }
  .ps-acts .btn { flex: 1 1 140px; min-height: var(--hit); }
  .ld-where, .ld-ba { grid-template-columns: minmax(0, 1fr); }
  .ld-ad { grid-template-columns: 44px 56px minmax(0, 1fr); }
  .ld-ad .ld-adb { grid-column: 1 / -1; }
  .ld-foot .btn { flex: 1 1 140px; min-height: var(--hit); }
  .rv-main { grid-template-columns: minmax(0, 1fr); }
  .rv-bar .btn { flex: 1 1 120px; min-height: var(--hit); }
}
`;
