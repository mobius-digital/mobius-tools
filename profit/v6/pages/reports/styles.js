/* Reports styles: Ember tokens only (tokens.css), no new colors. Home-level flair on the cover only (the glow block
   and the gradient hero number); everything else is Linear-dense: hairlines, quiet type, orange only to point. */
export const CSS = `
.rp { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--sp-4); grid-column: 1 / -1; width: 100%; min-width: 0; position: relative; }
.rp-row { display: grid; gap: var(--sp-4); min-width: 0; }
.rp-row-75 { grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); }
.rp-row-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.rp-row-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.rp-inner { gap: var(--sp-6); margin-bottom: var(--sp-4); }
.rp .muted { color: var(--muted); }

/* cover */
.rp-cover { padding: var(--sp-6) var(--sp-6) var(--sp-5); }
.rp-cv { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 6fr); gap: var(--sp-8); align-items: start; }
.rp-cv-l { display: flex; flex-direction: column; gap: var(--sp-3); min-width: 0; }
.rp-cv-head { display: flex; flex-direction: column; gap: 2px; margin-bottom: var(--sp-2); }
.rp-eyebrow { font-size: var(--fs-12); line-height: var(--lh-12); color: var(--muted); font-weight: 500; }
.rp-period { display: flex; align-items: center; gap: var(--sp-2); flex-wrap: wrap; }
.rp-pname { font-family: var(--display); font-size: var(--fs-32); line-height: var(--lh-32); font-weight: 600; letter-spacing: -0.02em; }
.rp-step { display: inline-grid; place-items: center; width: 28px; height: 28px; border-radius: var(--r-ctl); color: var(--ink-2); box-shadow: inset 0 0 0 1px var(--line); text-decoration: none; }
.rp-step:hover { color: var(--ink); background: var(--row-hover); text-decoration: none; }
.rp-step.off { opacity: .35; }
.rp-step .ic { width: 14px; height: 14px; }
.rp-dates { font-size: var(--fs-12); line-height: var(--lh-12); }
.rp-vs { display: flex; align-items: center; gap: var(--sp-2); flex-wrap: wrap; font-size: var(--fs-13); }
.rp-cv-spark { width: 100%; margin-top: var(--sp-2); }
.rp-cv-r { display: flex; flex-direction: column; gap: var(--sp-4); min-width: 0; }
.rp-read { border-radius: var(--r-card); box-shadow: 0 0 0 1px var(--line); background: var(--surface); padding: var(--sp-4) var(--sp-5); }
.rp-read-h { display: flex; align-items: baseline; gap: var(--sp-3); margin-bottom: var(--sp-2); }
.rp-read-h h3 { font-size: var(--fs-14); font-weight: 600; }
.rp-read-h .muted { font-size: var(--fs-12); flex: 1; }
.rp-read-t p { margin: 0 0 var(--sp-2); white-space: pre-line; }
.rp-read-t .rp-read-k { font-size: var(--fs-12); font-weight: 600; letter-spacing: .02em; color: var(--muted); margin: var(--sp-3) 0 var(--sp-1); }
.rp-read-t .rp-read-k:first-child { margin-top: 0; }
.rp-read-t { font-size: var(--fs-14); line-height: var(--lh-20); color: var(--ink); margin: 0; }
.rp-read-ph { font-size: var(--fs-13); line-height: var(--lh-20); margin: 0; }
.rp-edit-btn { font: inherit; font-size: var(--fs-12); color: var(--ink-2); background: none; border: 0; box-shadow: inset 0 0 0 1px var(--line); border-radius: var(--r-ctl); padding: 2px 10px; min-height: 28px; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; }
.rp-edit-btn svg { width: 14px; height: 14px; }
.rp-edit-btn:hover { color: var(--ink); background: var(--row-hover); }
.rp-edit { margin-top: var(--sp-3); }
.rp-frz { display: flex; gap: 6px; align-items: center; font-size: var(--fs-12); line-height: var(--lh-12); margin: 0; }
.rp-frz .ic, .rp-chip-model .ic { width: 13px; height: 13px; flex: none; }
.rp-chip-model { display: inline-flex; gap: 6px; align-items: center; align-self: flex-start; font-size: var(--fs-12); line-height: var(--lh-12); color: var(--ink); background: var(--ember-50); box-shadow: inset 0 0 0 1px var(--ember-line); border-radius: 999px; padding: 4px 10px; margin: 0; }
.rp-busy { opacity: .55; pointer-events: none; transition: opacity .15s; }
.rp-pace-g { display: grid; grid-template-columns: auto auto minmax(0, 1fr); gap: var(--sp-6); align-items: center; }
.rp-pace-dl { display: flex; gap: var(--sp-6); margin: 0; }
.rp-pace-dl dt { font-size: var(--fs-12); color: var(--muted); }
.rp-pace-dl dd { margin: 0; font-size: var(--fs-16); font-weight: 500; }
.rp-pace-b svg.bul { width: 100%; height: auto; display: block; }
.rp-err { display: flex; align-items: center; gap: var(--sp-2); font-size: var(--fs-13); padding: var(--sp-2) var(--sp-3); border-radius: var(--r-ctl); box-shadow: inset 0 0 0 1px var(--line); margin-bottom: var(--sp-3); }
.rp-err > .ic { width: 14px; height: 14px; color: var(--warn); flex: none; }
.rp-err > span { flex: 1; min-width: 0; }
.rp-quiet { display: flex; align-items: center; gap: var(--sp-2); font-size: var(--fs-13); margin: 0 0 var(--sp-3); }
.rp-quiet .ic { width: 14px; height: 14px; }
.rp-note { font-size: var(--fs-12); line-height: var(--lh-12); margin: 0; }
.rp-t tbody tr.lit { background: var(--row-hover); box-shadow: inset 2px 0 0 var(--brand); }
.rp-pl-a { color: var(--ink); font-weight: 500; text-decoration: none; }
.rp-pl-a:hover { text-decoration: underline; }
.rp-days-tall { display: none; }
.rp-drawer { display: flex; flex-direction: column; gap: var(--sp-3); }
.rp-drawer .rp-list { grid-template-columns: minmax(0, 1fr); }
.rp-drawer-h { margin-top: var(--sp-4); }
.rp-drawer-p { font-size: var(--fs-13); margin: 0; }
.rp-every-btn { display: inline-flex; align-items: center; gap: 6px; }
.rp-every-btn .ic { width: 14px; height: 14px; }
.rp-cv-spark svg { width: 100%; height: auto; display: block; }
.rp-spark-k { display: flex; gap: var(--sp-4); font-size: var(--fs-11); line-height: var(--lh-11); margin-top: 4px; }
.rp-k { display: inline-block; width: 14px; height: 0; border-top: 2px solid var(--ember-500); vertical-align: middle; margin-right: 6px; }
.rp-k.ghost { border-top: 1.5px dashed var(--ch-ghost); }
.rp-model { font-size: var(--fs-12); line-height: var(--lh-12); max-width: 56ch; }
.rp-state { display: flex; gap: var(--sp-2); align-items: flex-start; font-size: var(--fs-12); line-height: var(--lh-12); color: var(--warn); margin: 0; }
.rp-state .ic { width: 14px; height: 14px; flex: none; margin-top: 1px; }

.rp-tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1px; background: var(--line); border-radius: var(--r-card); overflow: hidden; box-shadow: 0 0 0 1px var(--line); }
.rp-tile { background: var(--surface); padding: var(--sp-4) var(--sp-5); display: flex; flex-direction: column; gap: 4px; min-width: 0; text-align: left; font: inherit; color: inherit; border: 0; border-radius: 0; cursor: pointer; }
.rp-tile:hover { background: var(--surface-2); }
.rp-tile:focus-visible { outline: none; box-shadow: inset 0 0 0 2px var(--ember-500); }
.rp-tile { overflow: hidden; }
.rp-tile-vr { display: flex; align-items: flex-end; justify-content: space-between; gap: 4px var(--sp-3); flex-wrap: wrap; min-width: 0; }
.rp-tile-sp { flex: 0 1 72px; min-width: 0; max-width: 100%; }
.rp-tile-sp svg { width: 100%; max-width: 72px; height: 24px; display: block; }
.rp-tile-h { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-2); }
.rp-tile-l { font-size: var(--fs-12); line-height: var(--lh-12); color: var(--ink-2); font-weight: 500; }
.rp-tile-v { font-family: var(--display); font-size: var(--fs-32); line-height: var(--lh-32); font-weight: 500; letter-spacing: -0.02em; }
.rp-tile-v .bn { font-size: inherit; }
/* bigNumber tone muted also matches the global .muted text class (gray) and keeps the light gradient box: a tile number is ink */
:root .rp-tile-v .bn.muted { background: none; color: var(--ink); -webkit-text-fill-color: var(--ink); }
.rp-tile-s, .rp-tile-f { font-size: var(--fs-12); line-height: var(--lh-12); }
.rp-tile-f { color: var(--muted); margin-top: auto; padding-top: var(--sp-2); }
.rp-tile-gap { display: flex; align-items: center; gap: 6px; font-size: var(--fs-12); line-height: var(--lh-12); color: var(--warn); }
.rp-tile-gap .ic { width: 13px; height: 13px; flex: none; }
.rp-tile-g { font-size: var(--fs-12); line-height: var(--lh-12); color: var(--ink-2); }
.rp-tile-x { margin-top: 2px; min-width: 0; }
/* the goal bullet (rpcharts.js goalBullet): HTML labels at 11px, clamped inside the bullet */
.rpb { position: relative; width: 100%; min-width: 0; outline: none; border-radius: 6px; padding: 2px 0 0; }
.rpb:focus-visible { box-shadow: var(--focus); }
.rpb-lbs { position: relative; margin-bottom: 4px; }
.rpb-lb { position: absolute; white-space: nowrap; font-size: 11px; line-height: 14px; font-weight: 600; font-variant-numeric: tabular-nums; }
.rpb-lb.go { color: var(--ch-goal); } .rpb-lb.be { color: var(--ch-be); }
.rpb-tr { position: relative; height: 8px; border-radius: 4px; background: var(--surface-3); margin: 5px 0; }
.rpb-fill { position: absolute; left: 0; top: 0; bottom: 0; border-radius: var(--bar-r); background: linear-gradient(180deg, var(--data-hi), var(--data-lo)); }
.rpb-end { position: absolute; top: 50%; width: 11px; height: 11px; margin: -5.5px 0 0 -5.5px; border-radius: 50%; background: var(--surface); box-shadow: inset 0 0 0 2.5px var(--ember-500); }
.rpb-tk { position: absolute; top: -5px; bottom: -5px; width: 1.5px; margin-left: -0.75px; }
.rpb-tk.go { background: var(--ch-goal); } .rpb-tk.be { background: var(--ch-be); }
.rpb.under .rpb-fill { background: transparent; box-shadow: inset 0 0 0 1.5px var(--data); }
.rpb.under .rpb-end { box-shadow: inset 0 0 0 2.5px var(--muted); }
.rpb-ax { display: flex; justify-content: space-between; font-size: 11px; line-height: 14px; color: var(--muted); font-variant-numeric: tabular-nums; }
.rp-pace-b .rpb { max-width: 460px; }
/* a long sent read: it runs full width under the cover (report.js cover), one column at a reading width */
.rp-cv-read { margin-top: var(--sp-5); }
.rp-cv-read .rp-read-t { columns: auto; max-width: 80ch; }  /* one column: a read never flows down then across */

.rp-msplit { margin-top: var(--sp-2); }
.rp-msplit .split { height: 6px; }
.rp-msplit .src-legend { gap: 2px var(--sp-3); font-size: var(--fs-11); line-height: var(--lh-11); }

/* day charts (rpcharts.js). Bars are solid ember, never faded (faded orange read as brown on dark and peach on
   light). Light: ember-600 (3.05:1 on white), the last or hovered bar ember-700 (3.33:1). Dark: ember-600 (6.1:1),
   the last or hovered bar ember-400, brighter. */
.rpc { position: relative; outline: none; border-radius: var(--r-ctl); width: 100%; min-width: 0; }
.rpc:focus-visible { box-shadow: var(--focus); }
.rpc-svg svg { display: block; overflow: visible; }
.rpc-gl { stroke: var(--line); stroke-width: 1; }
.rpc-base { stroke: var(--line-strong); stroke-width: 1; }
.rpc-ax { fill: var(--muted); font-size: 11px; font-family: var(--sans); font-variant-numeric: tabular-nums; }
.rpc-ax.now { fill: var(--ink-2); font-weight: 600; }
.rpc-bar { fill: url(#lx-bar-grad) var(--data); }
.rpc-bar.lit, .rpc-bar.on { fill: url(#lx-bar-grad) var(--data); }
.rpc-step { fill: none; stroke: var(--ink-2); stroke-width: 1.5; }
.rpc-ghost { fill: none; stroke: var(--ch-ghost); stroke-width: 1.5; stroke-dasharray: 3 3; }
.rpc-mk circle { fill: var(--ink-2); }
.rpc-mk.on circle { fill: var(--ember-700); }
.rpc-line { fill: none; stroke: var(--data); stroke-width: 2; stroke-linejoin: round; }
.rpc-dot { fill: var(--surface); stroke: var(--data); stroke-width: 1.6; }
.rpc-dot.on { fill: var(--data); }
.rpc-dot.sm { opacity: 0; }
.rpc-dot.sm.on { opacity: 1; }
.rpc-area { fill: var(--data); opacity: .07; stroke: none; }
.rpc-cap path { fill: none; stroke: var(--data); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.rpc-goal line { stroke: var(--ch-goal); stroke-width: 1.25; stroke-dasharray: 4 3; }
.rpc-goal text { fill: var(--ch-goal); font-size: 11px; font-weight: 600; paint-order: stroke; stroke: var(--surface); stroke-width: 3px; }
.rpc-tip { position: absolute; top: 4px; z-index: 5; min-width: 150px; transform: translateX(-50%); padding: 8px 10px; border-radius: 10px; background: var(--tip-bg); color: var(--tip-fg); box-shadow: var(--sh-3); pointer-events: none; opacity: 0; font-size: 11px; }
.rpc-tip.vis { opacity: 1; }
.rpc-tip .t1 { color: var(--tip-muted); }
.rpc-tip .t2 { font-family: var(--display); font-size: 17px; font-weight: 500; margin: 1px 0 3px; font-variant-numeric: tabular-nums; }
.rpc-tip .t2 span { font-family: var(--sans); font-size: 11px; color: var(--tip-muted); font-weight: 400; }
.rpc-tip .t3 { display: flex; justify-content: space-between; gap: 10px; color: var(--tip-muted); }
.rpc-tip .t3 b { color: var(--tip-fg); font-weight: 500; font-variant-numeric: tabular-nums; }


.rp-lg { display: flex; flex-wrap: wrap; gap: 2px var(--sp-4); font-size: var(--fs-11); line-height: var(--lh-11); margin-bottom: var(--sp-2); }
.rp-k.bar { width: 10px; height: 10px; border: 0; border-radius: 2px; background: var(--ember-600); }
.rp-k.step { border-top: 1.5px solid var(--ink-2); }
.rp-k.goal { border-top: 1.5px dashed var(--ch-goal); }
.rp-k.mk { width: 7px; height: 7px; border: 0; border-radius: 50%; background: var(--ink-2); }


/* our read, pace */
.rp-field { display: flex; flex-direction: column; gap: var(--sp-2); }
.rp-ta { width: 100%; resize: vertical; min-height: 96px; font: inherit; font-size: var(--fs-14); line-height: var(--lh-20); color: var(--ink); background: var(--bg-sunk); border: 0; box-shadow: inset 0 0 0 1px var(--line); border-radius: var(--r-ctl); padding: var(--sp-3); }
.rp-ta::placeholder { color: var(--muted); }
.rp-ta:focus { outline: none; box-shadow: inset 0 0 0 1px var(--ember-line), 0 0 0 3px var(--focus); }
.rp-ta-note { display: flex; align-items: center; gap: 6px; font-size: var(--fs-11); line-height: var(--lh-11); color: var(--muted); }
.rp-ta-note .ic { width: 12px; height: 12px; }
.rp-big { font-family: var(--display); font-size: var(--fs-32); line-height: var(--lh-32); font-weight: 500; letter-spacing: -0.02em; }
.rp-pace-s { font-size: var(--fs-12); line-height: var(--lh-12); margin: 2px 0 var(--sp-3); }
.rp-pace svg.bul { width: 100%; max-width: 460px; height: auto; display: block; }

/* by platform */
.rp-split { padding: 0 var(--sp-6) var(--sp-3); }
.rp-tw { overflow-x: auto; min-width: 0; }
.rp-t { width: 100%; border-collapse: collapse; font-size: var(--fs-13); line-height: var(--lh-20); font-variant-numeric: tabular-nums; }
.rp-t th, .rp-t td { padding: 0 var(--sp-3); height: 40px; border-top: 1px solid var(--line); text-align: left; white-space: nowrap; font-weight: 400; }
.rp-t thead th { height: 32px; border-top: 0; font-size: var(--fs-11); line-height: var(--lh-11); color: var(--muted); font-weight: 500; }
.rp-t .n { text-align: right; }
.rp-t th:first-child, .rp-t td:first-child { padding-left: var(--sp-6); }
.rp-t th:last-child, .rp-t td:last-child { padding-right: var(--sp-6); }
.rp-t tbody tr:hover { background: var(--row-hover); }
.rp-t tfoot th, .rp-t tfoot td { font-weight: 600; border-top: 1px solid var(--line-strong); }
.rp-t .b { font-weight: 600; }
.rp-pl { display: inline-flex; align-items: center; gap: var(--sp-2); }
.rp-pl b { font-weight: 500; }
.rp-pl small { font-size: var(--fs-12); }
.rp-pl svg { flex: none; }
.rp-sw { display: inline-block; flex: none; align-self: center; width: 12px; height: 12px; border-radius: 3px; margin: 0 2px; }
.rp-plat-f { padding: var(--sp-3) var(--sp-6) var(--sp-5); display: flex; flex-direction: column; gap: var(--sp-2); border-top: 1px solid var(--line); }
.rp-adds { display: flex; align-items: center; gap: var(--sp-2); font-size: var(--fs-13); margin: 0; }
.rp-adds .ic { width: 14px; height: 14px; flex: none; }
.rp-adds.ok .ic { color: var(--good); }
.rp-adds.ok { color: var(--good); font-weight: 500; }
.rp-adds.warn { color: var(--warn); }

/* day by day */
.rp-sub { font-size: var(--fs-12); line-height: var(--lh-12); color: var(--ink-2); font-weight: 500; margin-bottom: var(--sp-2); }
.rp-days th:first-child, .rp-days td:first-child { padding-left: 0; }
.rp-days th:last-child, .rp-days td:last-child { padding-right: 0; }
.rp-days tbody th { color: var(--ink-2); }
.rp-days .rp-tot th, .rp-days .rp-tot td { font-weight: 600; border-top: 1px solid var(--line-strong); }
.rp-det summary { cursor: pointer; font-size: var(--fs-13); color: var(--ink-2); padding: var(--sp-2) 0; }

/* best ads */
.rp-ads { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--sp-4); margin-bottom: var(--sp-3); }

/* changes */
.rp-ch { list-style: none; margin: 0 0 var(--sp-3); padding: 0; }
.rp-ch li { display: grid; grid-template-columns: 88px 20px minmax(0, 1fr); gap: var(--sp-3); align-items: start; padding: var(--sp-2) 0; border-top: 1px solid var(--line); }
.rp-ch li:first-child { border-top: 0; }
.rp-ch-d { font-size: var(--fs-12); color: var(--muted); line-height: 20px; }
.rp-ch li > svg { margin-top: 2px; }
.rp-ch-m { display: flex; flex-direction: column; min-width: 0; font-size: var(--fs-13); line-height: var(--lh-20); }
.rp-ch-m b { font-weight: 500; overflow-wrap: anywhere; }
.rp-ch-m .muted { font-size: var(--fs-12); }
.rp-ch-why { font-size: var(--fs-12); color: var(--ink-2); }
.rp-ch li.ev .rp-ch-m b { font-weight: 400; color: var(--ink-2); }
.rp-ch-bar { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-3); margin: 0 0 var(--sp-2); font-size: var(--fs-12); }
.rp-tgl { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 10px; border-radius: 999px; border: 1px solid var(--line); background: transparent; color: var(--ink-2); font: inherit; font-size: var(--fs-12); cursor: pointer; white-space: nowrap; }
.rp-tgl small { color: var(--muted); font-size: var(--fs-11); }
.rp-tgl-sw { width: 22px; height: 12px; border-radius: 6px; background: var(--line-2, var(--line)); position: relative; flex: none; transition: background .15s; }
.rp-tgl-sw::after { content: ''; position: absolute; top: 2px; left: 2px; width: 8px; height: 8px; border-radius: 50%; background: var(--surface); box-shadow: 0 0 0 1px var(--line); transition: transform .15s; }
.rp-tgl[aria-pressed="true"] .rp-tgl-sw { background: var(--ember-500); }
.rp-tgl[aria-pressed="true"] .rp-tgl-sw::after { transform: translateX(10px); }
.rp-tgl:focus-visible { outline: 2px solid var(--ember-500); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { .rp-tgl-sw, .rp-tgl-sw::after { transition: none; } }
.rp-more { display: inline-flex; align-items: center; gap: 4px; font-size: var(--fs-13); margin-bottom: var(--sp-3); }
.rp-more .ic { width: 14px; height: 14px; }

/* store strip */
.rp-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: var(--sp-4); margin-bottom: var(--sp-3); }
.rp-stat { display: flex; flex-direction: column; gap: 2px; }
.rp-stat b { font-family: var(--display); font-size: var(--fs-24); line-height: var(--lh-24); font-weight: 500; }
.rp-stat .muted { font-size: var(--fs-12); }

/* every report */
.rp-list { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 0 var(--sp-6); }
.rp-list li a { display: flex; align-items: center; gap: var(--sp-2); height: 40px; border-top: 1px solid var(--line); color: var(--ink); text-decoration: none; font-size: var(--fs-13); }
.rp-list li a:hover { background: var(--row-hover); }
.rp-list li.on a { box-shadow: inset 2px 0 0 var(--brand); padding-left: var(--sp-2); font-weight: 600; }
.rp-l-n { flex: 1; min-width: 0; }
.rp-l-d { font-size: var(--fs-12); }

@media (max-width: 1100px) {
  .rp-cv { grid-template-columns: minmax(0, 1fr); gap: var(--sp-5); }
  .rp-pace-g { grid-template-columns: auto minmax(0, 1fr); }
  .rp-pace-b { grid-column: 1 / -1; }
  .rp-ads { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .rp-row-3 { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 767px) {
  .rp-row-75, .rp-row-2 { grid-template-columns: minmax(0, 1fr); }
  .rp-step { width: 44px; height: 44px; }
  .rp-days-wide { display: none; }
  .rp-days-tall { display: table; }
  .rp-pace-g { grid-template-columns: minmax(0, 1fr); gap: var(--sp-3); }
  .rp-pace-dl { gap: var(--sp-4); flex-wrap: wrap; }
  .rp-read { padding: var(--sp-3) var(--sp-4); }
  .rp-every-btn span { display: none; }
  .rp-cover { padding: var(--sp-4); }
  .rp-pname { font-size: var(--fs-24); line-height: var(--lh-24); }
  .rp-tile { padding: var(--sp-3) var(--sp-4); }
  .rp-tile-v { font-size: var(--fs-24); line-height: var(--lh-24); }
  .rp-tile-vr { flex-direction: column; align-items: flex-start; }
  .rp-tile-sp { flex: none; width: 100%; }
  .rp-tile-sp svg { width: 72px; max-width: 100%; }
  .rp-hide-s { display: none; }
  .rp-plat .rp-t { font-size: var(--fs-12); }
  .rp-plat .rp-t th[scope=row] { white-space: normal; min-width: 96px; }
  .rp-plat .rp-t th, .rp-plat .rp-t td { padding-left: var(--sp-2); padding-right: var(--sp-2); }
  .rp-pl { align-items: flex-start; }
  .rp-ta { min-height: 72px; }
  .rp-tiles { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .rp-tile-h { flex-wrap: wrap; gap: 4px; }
  .rp-split { padding: 0 var(--sp-4) var(--sp-3); }
  .rp-t th:first-child, .rp-t td:first-child { padding-left: var(--sp-4); }
  .rp-t th:last-child, .rp-t td:last-child { padding-right: var(--sp-4); }
  .rp-days th:first-child, .rp-days td:first-child { padding-left: 0; }
  .rp-plat-f { padding: var(--sp-3) var(--sp-4) var(--sp-4); }
  .rp-ads { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; gap: var(--sp-3); }
  .rp-ads > * { flex: 0 0 72%; scroll-snap-align: start; }
  .rp-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .rp-ch li { grid-template-columns: 64px 18px minmax(0, 1fr); gap: var(--sp-2); }
}

/* decisions pass: the shared tile inside the cover, the Store sales bars, Day by
   day tables (kit bar, tokens only: --data, --data-2, --data-cmp, --data-track) */
.rp-tile .ht { flex: 1; }
.rp-tile .ht-c .spk { height: 40px; }
.rp-cv-bars { margin-top: var(--sp-4); min-width: 0; }
.rp-cv-bars .rp-sub { margin: 0 0 var(--sp-2); }
.rp-cv-bars .chwrap svg { width: 100%; height: auto; display: block; }
.rp-dd .cbar { min-width: 88px; }
.rp-mer.under { color: var(--warn); }
.rp-mer small { font-size: var(--fs-11); font-weight: 600; }
.rp-dd tbody th { color: var(--ink-2); }
@media (max-width: 767px) {
  .rp-dd .cbar { min-width: 64px; }
}
/* the team panel (panel.js): under the cover, team only */
.rpp { display: grid; gap: var(--sp-3); padding: var(--sp-4); border-radius: var(--r-card, 16px); background: var(--surface); box-shadow: var(--sh-1); min-width: 0; }
.rpp-head { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-2); }
.rpp-t { margin: 0; font-size: var(--fs-16, 16px); font-weight: 600; margin-right: var(--sp-2); }
.rpp-who, .rpp-ai { font-size: var(--fs-12, 12px); display: inline-flex; align-items: center; gap: 6px; }
.rpp-scope, .rpp-frz { margin: 0; font-size: var(--fs-13, 13px); }
.rpp-warn, .rpp-sent { margin: 0; display: flex; gap: 8px; align-items: flex-start; font-size: var(--fs-13, 13px); padding: var(--sp-2) var(--sp-3); border-radius: var(--r-ctl); }
.rpp-warn { background: var(--warn-bg); color: var(--warn); }
.rpp-sent { background: var(--good-bg); color: var(--good); }
.rpp-pts summary { cursor: pointer; font-size: var(--fs-13, 13px); font-weight: 600; color: var(--ink-2); }
.rpp-pts ul, .rpp-call ul { margin: var(--sp-2) 0 0; padding-left: 18px; display: grid; gap: 4px; font-size: var(--fs-13, 13px); }
.rpp-calls { display: grid; gap: var(--sp-3); }
@media (min-width: 768px) { .rpp-calls { grid-template-columns: 1fr 1fr; } }
.rpp-call h3 { margin: 0; font-size: var(--fs-12, 12px); font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: .06em; }
.rpp-notes, .rpp-ed { display: grid; gap: var(--sp-2); }
.rpp-l { display: flex; justify-content: space-between; gap: var(--sp-2); font-size: var(--fs-12, 12px); font-weight: 600; color: var(--ink-2); }
.rpp-count { font-weight: 400; }
.rpp-btns { display: flex; flex-wrap: wrap; gap: var(--sp-2); align-items: center; }
.rpp-err { margin: 0; padding: var(--sp-2) var(--sp-3); border-radius: var(--r-ctl); background: var(--bad-bg); color: var(--bad); font-size: var(--fs-13, 13px); }
.rpp-err[hidden] { display: none; }
/* report layout (builder.js, 2026-12-01): the chip beside the state, the one-column cover, the builder drawer */
.rp-cv.rp-cv-solo { grid-template-columns: minmax(0, 1fr); }
.rp-lay-chip { display: inline-flex; align-items: center; gap: 4px; font-size: var(--fs-12); line-height: var(--lh-12); color: var(--ink-2); background: var(--surface-2); box-shadow: inset 0 0 0 1px var(--line-strong); border-radius: var(--r-pill); padding: 3px 9px; }
.rp-lay-chip .ic { width: 12px; height: 12px; }
.rp-bld { display: flex; flex-direction: column; gap: var(--sp-3); }
.rp-bld-p { margin: 0; font-size: var(--fs-13); line-height: var(--lh-13); color: var(--ink-2); }
.rp-bld-st { margin: 0; font-size: var(--fs-12); line-height: var(--lh-12); min-height: var(--lh-12); }
.rp-bld-st.muted { color: var(--muted); }
.rp-bld-st.bad { color: var(--bad); }
.rp-bld .rp-sub { margin: var(--sp-2) 0 0; }
.rp-bld-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--sp-2); }
.rp-bld-list:focus { outline: none; }
.rp-bld-list:focus-visible { outline: none; box-shadow: var(--focus); border-radius: var(--r-ctl); }
.rp-bld-row[aria-disabled="true"] { opacity: .6; }
.rp-bld-note { margin: 0; font-size: var(--fs-12); line-height: var(--lh-12); }
.rp-bld-note.muted { color: var(--muted); }
.rp-bld-note[hidden] { display: none; }
.rp-bld-row { display: flex; align-items: center; gap: var(--sp-2); min-height: 56px; padding: var(--sp-1) var(--sp-1) var(--sp-1) var(--sp-3); border-radius: var(--r-ctl); background: var(--surface); box-shadow: inset 0 0 0 1px var(--line-strong); }
.rp-bld-row.top { background: var(--surface-2); }
.rp-bld-row[draggable="true"] { cursor: grab; }
.rp-bld-row.lifted { opacity: .5; }
.rp-bld-row.over { box-shadow: inset 0 0 0 2px var(--brand); }
.rp-bld-grip { display: inline-flex; color: var(--faint); flex: none; }
.rp-bld-grip .ic { width: 16px; height: 16px; }
.rp-bld-n { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.rp-bld-n b { font-size: var(--fs-14); line-height: var(--lh-14); font-weight: 600; color: var(--ink); }
.rp-bld-m { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: var(--fs-12); line-height: var(--lh-12); color: var(--muted); }
.rp-bld-chip { font-size: var(--fs-11); line-height: var(--lh-11); color: var(--ink-2); background: var(--surface-3); border-radius: var(--r-pill); padding: 1px 8px; }
.rp-bld-acts { display: flex; gap: 2px; flex: none; }
.rp-bld-b { width: 44px; height: 44px; display: inline-flex; align-items: center; justify-content: center; border: 0; border-radius: var(--r-ctl); background: none; color: var(--ink-2); cursor: pointer; }
.rp-bld-b .ic { width: 16px; height: 16px; }
.rp-bld-b:hover:not(:disabled) { background: var(--row-hover); color: var(--ink); }
.rp-bld-b:focus-visible, .rp-bld-addb:focus-visible { outline: none; box-shadow: var(--focus); }
.rp-bld-b:disabled { color: var(--faint); opacity: .45; cursor: default; }
.rp-bld-add { display: flex; flex-direction: column; gap: var(--sp-3); }
.rp-bld-g h4 { margin: 0 0 var(--sp-1); font-size: var(--fs-12); line-height: var(--lh-12); font-weight: 600; color: var(--muted); }
.rp-bld-gb { display: flex; flex-wrap: wrap; gap: var(--sp-2); }
.rp-bld-addb { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 var(--sp-3); border: 0; border-radius: var(--r-ctl); background: var(--surface); box-shadow: inset 0 0 0 1px var(--line-strong); color: var(--ink); font: inherit; font-size: var(--fs-13); cursor: pointer; }
.rp-bld-addb .ic { width: 14px; height: 14px; color: var(--brand-ink, var(--ink-2)); }
.rp-bld-addb small { font-size: var(--fs-11); color: var(--muted); }
.rp-bld-addb:hover { background: var(--row-hover); }
.rp-bld-none { margin: 0; font-size: var(--fs-13); }
.rp-bld-f { display: flex; justify-content: flex-start; padding-top: var(--sp-3); border-top: 1px solid var(--line); margin-top: var(--sp-2); }
.rp-bld-reset { min-height: 44px; }
@media (max-width: 767px) {
  .rp-bld-row { padding-left: var(--sp-2); }
  .rp-bld-acts { gap: 0; }
}
`;
