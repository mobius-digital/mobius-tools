/* Ads page styles: Linear-precise (hairlines, quiet type, dense rows, orange only to point). Tokens from tokens.css. */
import { addStyles } from '../../kit.js';

const CSS = `
.ads { display: grid; gap: var(--sp-4); min-width: 0; }
.ads .eb { padding: var(--sp-4) var(--sp-5); }
.ads .eb.eb-flush { padding: 0; }
.ads .eb.eb-flush > .eb-h { padding: var(--sp-4) var(--sp-5) var(--sp-2); margin-bottom: 0; }

/* health line: one quiet line, problems first */
.ads-health { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 18px; padding: 8px 14px; border-radius: var(--r-ctl); background: var(--surface); box-shadow: 0 0 0 1px var(--line); font-size: var(--fs-12); color: var(--muted); min-height: 36px; }
.ads-health .hi { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; min-width: 0; max-width: 100%; }
.ads-health .hi b { overflow: hidden; text-overflow: ellipsis; }
.ads-health .hi b { color: var(--ink-2); font-weight: 500; }
.ads-health .hi .ic { width: 13px; height: 13px; }
.ads-health .hi.ok .ic { color: var(--good); }
.ads-health .hi.bad { color: var(--bad); } .ads-health .hi.bad b { color: var(--bad); }
.ads-health .hi.unread b { color: var(--faint); font-weight: 400; }
.ads-health .sp { flex: 1; }
.ads-health .hi.ph { display: none; }

/* KPI strip: one band, hairline dividers */
.kpis { display: grid; grid-template-columns: repeat(var(--kc, 9), minmax(0, 1fr)); border-radius: var(--r-card); background: var(--surface); box-shadow: var(--sh-1); overflow: hidden; }
.kpi { position: relative; display: grid; align-content: start; gap: 4px; padding: 14px 16px 12px; min-width: 0; border-left: 1px solid var(--line); }
.kpi:first-child { border-left: 0; }
.kpi.big .kv { font-family: var(--display); font-size: 26px; line-height: 30px; letter-spacing: -0.02em; font-weight: 500; }
.kpi .kl { display: flex; align-items: center; gap: 6px; font-size: var(--fs-12); color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.kpi .kl svg { flex: none; }
.kpi .kv { font-size: 17px; line-height: 24px; font-weight: 500; color: var(--ink); font-variant-numeric: tabular-nums; white-space: nowrap; }
.kpi .kv.none { color: var(--faint); font-size: 14px; font-weight: 400; }
.kpi .ks { display: flex; align-items: center; gap: 6px; min-height: 20px; font-size: var(--fs-12); color: var(--muted); flex-wrap: wrap; }
.kpi .ks .num { color: var(--ink-2); }
.kpi .spk { width: 100%; height: 26px; }
.kpi .mb { position: relative; height: 18px; margin-top: 2px; }
.kpi .mb i { position: absolute; left: 0; top: 7px; height: 4px; border-radius: 2px; }
.kpi .mb .tr { right: 0; background: var(--surface-3); }
.kpi .mb .fl { background: var(--ember-500); }
.kpi .mb .tk { top: 2px; width: 2px; height: 14px; border-radius: 1px; background: var(--ch-goal); }
.kpi .gl { font-size: 11px; color: var(--muted); }
.kpi-note { padding: 6px 16px 10px; font-size: 11.5px; color: var(--muted); grid-column: 1 / -1; border-top: 1px solid var(--line); }

/* daily chart */
.adc .adc-hbg { fill: var(--surface-3); } .adc .adc-hl { stroke: var(--line-strong); stroke-width: 2; }
.adc .adc-gap.ahead { fill: var(--ember-500); opacity: .14; }
.adc .adc-gap.short { opacity: 1; }
.adc .adc-shl { stroke: var(--slate); stroke-width: 1.2; opacity: .45; }
.adc .adc-pick { fill: var(--ember-500); opacity: .07; }
.adc-fit { min-width: 0; width: 100%; }
.adc-fit svg { display: block; width: 100%; height: auto; }
.lg-i.adc-note { color: var(--muted); font-size: 11.5px; }
.ads-cnote { font-size: var(--fs-12); color: var(--muted); margin: 0 0 6px; }
.adc .adc-need { fill: none; stroke: var(--ch-goal); stroke-width: 1.3; stroke-dasharray: 5 4; }
.adc .adc-dot { fill: var(--ember-500); } .adc .adc-dot.open { fill: var(--surface); stroke: var(--ember-500); stroke-width: 1.6; }
.adc .adc-roas { fill: none; stroke: var(--ink-2); stroke-width: 1.5; }
.adc .adc-rdot { fill: var(--ink-2); }
.adc .adc-cur { stroke: var(--line-strong); opacity: 0; }
.adc .ch-base { stroke: var(--line-strong); }
.adc .adc-sofar { fill: var(--muted); }
.lg-sw.adc-sw-bar { background: color-mix(in srgb, var(--slate) 62%, transparent); }
.lg-sw.adc-sw-ahead { background: color-mix(in srgb, var(--ember-500) 30%, transparent); }
.lg-sw.adc-sw-short { background: repeating-linear-gradient(-45deg, color-mix(in srgb, var(--slate) 55%, transparent) 0 1.2px, transparent 1.2px 4px); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--slate) 35%, transparent); }

/* table toolbar */
.ads-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; padding: 0 var(--sp-5) var(--sp-3); }
.ads-bar .sp { flex: 1; }
.ads-presets { display: flex; gap: 2px; overflow-x: auto; scrollbar-width: none; padding: 0 var(--sp-5); border-bottom: 1px solid var(--line); }
.ads-presets::-webkit-scrollbar { display: none; }
.ads-presets button { flex: none; height: 34px; padding: 0 10px; border: 0; background: none; font: inherit; font-size: var(--fs-13); color: var(--muted); border-bottom: 2px solid transparent; margin-bottom: -1px; cursor: pointer; }
.ads-presets button[aria-selected="true"] { color: var(--ink); border-bottom-color: var(--ember-500); font-weight: 500; }
@media (hover: hover) { .ads-presets button:hover { color: var(--ink); } }
.ads-pdesc { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; padding: 10px var(--sp-5) 6px; font-size: var(--fs-12); color: var(--muted); }
.ads-pdesc .notconn { padding: 4px 10px; }
.ads-search { height: 32px; width: 220px; max-width: 100%; padding: 0 10px; border-radius: var(--r-ctl); border: 0; background: var(--surface-2); box-shadow: inset 0 0 0 1px var(--line-strong); color: var(--ink); font: inherit; font-size: var(--fs-13); }
.ads-search:focus-visible { outline: none; box-shadow: var(--focus); }
.ads .dtable .tbl-tools { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; padding: 4px var(--sp-5) var(--sp-3); }
.ads .dtable .tbl-wrap { border-top: 1px solid var(--line); }
.ads-foot { display: flex; flex-wrap: wrap; gap: 6px 16px; align-items: center; padding: 10px var(--sp-5) 14px; font-size: var(--fs-12); color: var(--muted); border-top: 1px solid var(--line); }
.ads-foot .ic { width: 13px; height: 13px; }
.ads-foot .ok { color: var(--good); display: inline-flex; gap: 6px; align-items: center; }
.ads-foot .bad { color: var(--bad); display: inline-flex; gap: 6px; align-items: center; }
.ads-foot .warn { color: var(--warn); display: inline-flex; gap: 6px; align-items: center; }
.ads-status { display: inline-flex; align-items: center; gap: 8px; }
.ads-lvl { font-size: var(--fs-12); color: var(--muted); }
.ads-credit-sel { display: none; height: 32px; padding: 0 8px; border-radius: var(--r-ctl); border: 0; background: var(--surface-2); box-shadow: inset 0 0 0 1px var(--line-strong); color: var(--ink); font: inherit; font-size: var(--fs-13); }
.ads-credit-sel:focus-visible { outline: none; box-shadow: var(--focus); }
.c-cmpw { display: inline-grid; justify-items: end; gap: 2px; }
.c-cmpw .cell-cmp { display: flex; }

/* rows that open the ad panel look clickable; quiet feedback on tabs and segments */
.ads-tree .tbl tbody tr.lvl2, .ads-tree[data-rows="ad"] .tbl tbody tr:not(.muted) { cursor: pointer; }
@media (hover: hover) {
  .ads-tree .tbl tbody tr.lvl2:hover th, .ads-tree .tbl tbody tr.lvl2:hover td,
  .ads-tree[data-rows="ad"] .tbl tbody tr:not(.muted):hover th, .ads-tree[data-rows="ad"] .tbl tbody tr:not(.muted):hover td { background: var(--row-hover); }
  .g-tabs button:hover { color: var(--ink); }
}
.ads-presets button, .g-tabs button, .ads .seg button, .ads .tbl .th-b { transition: color 120ms ease, background-color 120ms ease, border-color 120ms ease; }
.ads .tbl .th-b:active, .ads .seg button:active { opacity: .7; }
@media (prefers-reduced-motion: reduce) { .ads-presets button, .g-tabs button, .ads .seg button, .ads .tbl .th-b { transition: none; } }

/* in-cell marks */
.c-sp { display: inline-grid; justify-items: end; gap: 3px; min-width: 64px; }
.c-sp i { display: block; height: 3px; border-radius: 2px; background: var(--ember-500); opacity: .75; justify-self: start; }
.c-sp .tr { width: 100%; height: 3px; border-radius: 2px; background: var(--surface-3); position: relative; }
.c-sp .tr i { position: absolute; left: 0; top: 0; }
/* the kit hbar under the spend: no width of its own in this grid, so it stretches to the cell (track = 100%) */
.c-sp > .bk-h { justify-self: stretch; width: 100%; min-width: 56px; }
.c-gb { display: inline-flex; align-items: center; gap: 8px; justify-content: flex-end; }
.c-gb .mb { display: inline-block; position: relative; width: 44px; height: 12px; flex: none; }
.c-gb .mb .tr { position: absolute; left: 0; right: 0; top: 5px; height: 3px; border-radius: 2px; background: var(--surface-3); }
.c-gb .mb .fl { position: absolute; left: 0; top: 5px; height: 3px; border-radius: 2px; background: var(--ink-2); }
.c-gb .mb .fl.up { background: var(--ember-500); }
.c-gb .mb .tk { position: absolute; top: 0; width: 2px; height: 12px; border-radius: 1px; background: var(--ch-goal); }
.c-tag { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: var(--muted); white-space: nowrap; }
.c-tag i { width: 6px; height: 6px; border-radius: 50%; background: var(--faint); }
.c-tag.live { color: var(--ink-2); } .c-tag.live i { background: var(--good); }
.c-sub { display: block; font-size: 11px; color: var(--faint); line-height: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.c-nm { display: inline-flex; flex-direction: column; min-width: 0; line-height: 17px; }
.c-dash { color: var(--faint); }
.c-pips { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--muted); white-space: nowrap; }
.c-pips i { width: 7px; height: 7px; border-radius: 50%; box-shadow: inset 0 0 0 1.4px var(--faint); }
.c-pips i.on { background: var(--ink-2); box-shadow: none; }
.c-role { font-size: 11px; color: var(--muted); margin-left: 6px; }
.c-chip { display: inline-flex; align-items: center; height: 20px; padding: 0 8px; border-radius: var(--r-pill); font-size: 11.5px; font-weight: 500; background: var(--surface-3); color: var(--ink-2); }
.c-chip.raise, .c-chip.good { background: var(--good-bg); color: var(--good); }
.c-chip.cut, .c-chip.bad { background: var(--bad-bg); color: var(--bad); }
.tbl tr.muted th, .tbl tr.muted td { color: var(--muted); font-style: normal; }
.tbl tr.lvl1 th.stick, .tbl tr.lvl1 td { background: color-mix(in srgb, var(--surface-2) 70%, transparent); }

.ads .tbl td.r .cell-link { display: block; margin-left: auto; text-align: right; }
.ads .tbl td.r .cell-cmp { justify-content: flex-end; }
/* changes */
.chg { width: 100%; border-collapse: collapse; font-size: var(--fs-13); }
.chg td { padding: 8px 10px; border-top: 1px solid var(--line); vertical-align: top; }
.chg td.t { color: var(--muted); white-space: nowrap; width: 1%; font-variant-numeric: tabular-nums; }
.chg td.w { color: var(--ink-2); white-space: nowrap; width: 1%; }
.chg td .why { display: block; color: var(--muted); font-size: 12px; margin-top: 2px; }
.chg-wrap { overflow-x: auto; }
.ads-more { font-size: var(--fs-12); color: var(--muted); text-decoration: none; display: inline-flex; gap: 4px; align-items: center; }
@media (hover: hover) { .ads-more:hover { color: var(--ink); } }

/* simple tables (Google) */
.st { width: 100%; border-collapse: collapse; font-size: var(--fs-13); font-variant-numeric: tabular-nums; }
.st th { text-align: left; font-size: 12px; font-weight: 500; color: var(--muted); padding: 6px 10px; border-bottom: 1px solid var(--line); white-space: nowrap; }
.st td { padding: 7px 10px; border-top: 1px solid var(--line); white-space: nowrap; }
.st th.r, .st td.r { text-align: right; }
.st tfoot td { font-weight: 600; border-top: 1px solid var(--line-strong); }
.st tr.muted td { color: var(--muted); }
.st-wrap { overflow-x: auto; }
.g-row { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr); gap: var(--sp-4); }
.g-types { display: grid; gap: 10px; }
.g-tbar { display: flex; height: 10px; border-radius: 5px; overflow: hidden; gap: 2px; background: var(--surface-3); }
.g-tbar i { display: block; height: 100%; }
.g-tlist { display: flex; flex-wrap: wrap; gap: 6px 22px; font-size: var(--fs-12); color: var(--ink-2); font-variant-numeric: tabular-nums; }
.g-ti { display: inline-flex; align-items: center; gap: 6px; }
.g-ti b { font-weight: 500; color: var(--ink); }
.g-ti .m, .g-ti.m { color: var(--muted); }
.g-ti .sw { width: 9px; height: 9px; border-radius: 2px; }
.g-types .t1 { background: var(--slate); } .g-types .t2 { background: var(--ink-2); } .g-types .t3 { background: color-mix(in srgb, var(--slate) 55%, transparent); }
.g-types .t4 { background: color-mix(in srgb, var(--ink-2) 40%, transparent); } .g-types .t5 { background: color-mix(in srgb, var(--slate) 30%, transparent); } .g-types .t6 { background: var(--line-strong); }
.ads .tbl td .c-nm { padding: 3px 0; }
.g-tabs { display: flex; gap: 2px; padding: 0 var(--sp-5); border-bottom: 1px solid var(--line); overflow-x: auto; }
.g-tabs button { flex: none; height: 36px; padding: 0 12px; border: 0; background: none; font: inherit; font-size: var(--fs-13); color: var(--muted); border-bottom: 2px solid transparent; margin-bottom: -1px; cursor: pointer; }
.g-tabs button[aria-selected="true"] { color: var(--ink); border-bottom-color: var(--ember-500); font-weight: 500; }
.g-body { padding: var(--sp-3) var(--sp-5) var(--sp-4); display: grid; gap: var(--sp-3); min-width: 0; }
.g-split { display: flex; height: 8px; border-radius: 4px; overflow: hidden; background: var(--surface-3); }
.g-split i { display: block; }
.g-split .a { background: var(--ember-500); } .g-split .b { background: var(--slate); opacity: .55; }
.g-hl { font-size: 12px; color: var(--muted); }
.g-hl b { color: var(--ink-2); font-weight: 500; }
.g-heads { display: block; color: var(--muted); font-size: 12px; white-space: normal; max-width: 420px; }
.nc-list { display: grid; gap: 6px; }

/* ad panel */
.adp { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; min-width: 0; }
.adp > *, .adp-h > * { min-width: 0; }
.ads > *, .g-row > * { min-width: 0; }
.adp-h { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 14px; align-items: start; }
.adp-media { width: 96px; height: 120px; border-radius: 10px; background: var(--surface-3); display: grid; place-items: center; text-align: center; color: var(--faint); font-size: 11px; padding: 8px; overflow: hidden; }
.adp-media img { width: 100%; height: 100%; object-fit: cover; }
.adp-media.none span { display: grid; gap: 4px; color: var(--muted); font-size: 12px; }
.adp-media.none small { color: var(--faint); font-size: 10.5px; line-height: 13px; }
.adp-copy { display: grid; gap: 6px; padding: 10px 12px; border-radius: 10px; box-shadow: 0 0 0 1px var(--line); font-size: 12.5px; }
.adp-copy b { font-weight: 600; color: var(--ink); }
.adp-copy p { margin: 0; color: var(--ink-2); white-space: pre-line; }
.adp-copy a { color: var(--muted); font-size: 12px; overflow-wrap: anywhere; }
.adp-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; }
.adp-path { font-size: 12px; color: var(--muted); }
.adp-s { font-size: 12px; font-weight: 600; color: var(--ink-2); letter-spacing: .01em; margin: 0 0 6px; display: flex; gap: 8px; align-items: baseline; }
.adp-s small { font-weight: 400; color: var(--muted); font-size: 12px; }
.adp-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1px; background: var(--line); border-radius: 10px; overflow: hidden; box-shadow: 0 0 0 1px var(--line); }
.adp-grid > div { background: var(--surface); padding: 10px 12px; display: grid; gap: 2px; min-width: 0; }
.adp-grid dt { font-size: 11.5px; color: var(--muted); display: flex; gap: 5px; align-items: center; }
.adp-grid dd { margin: 0; font-size: 16px; font-weight: 500; font-variant-numeric: tabular-nums; }
.adp-grid dd small { font-size: 11px; color: var(--muted); font-weight: 400; margin-left: 4px; }
.fun { display: grid; gap: 6px; }
.fun-r { display: grid; grid-template-columns: 130px 70px minmax(0, 1fr) 120px; gap: 10px; align-items: center; font-size: 12.5px; }
.fun-r .n { text-align: right; font-variant-numeric: tabular-nums; color: var(--ink); }
.fun-r .bar { height: 6px; border-radius: 3px; background: var(--surface-3); position: relative; overflow: hidden; }
.fun-r .bar i { position: absolute; left: 0; top: 0; bottom: 0; background: var(--ink-2); border-radius: 3px; }
.fun-r .b { color: var(--muted); font-size: 11.5px; }
.fun-r.nc { color: var(--faint); }
.adp-note { font-size: 12px; color: var(--muted); }
.adp-ro { font-size: 11.5px; color: var(--faint); border-top: 1px solid var(--line); padding-top: 10px; }

/* the ad sheet: the ad big and first, six numbers, the read beside its ad set, a small chart, the rest folded */
.adx-sheet { gap: 22px; }
.adx-hero { display: grid; grid-template-columns: minmax(0, 260px) minmax(0, 1fr); gap: 24px; align-items: start; }
.adx-media .ad-th { aspect-ratio: 4 / 5; border-radius: 14px; box-shadow: var(--sh-2), 0 0 0 1px var(--line); background: var(--bg-sunk); }
.adx-media .ad-th.playing { aspect-ratio: auto; background: #000; }
.adx-media video { width: 100%; max-height: 70vh; display: block; }
/* no picture: a short strip, so the numbers lead */
.adx-hero.nopic { grid-template-columns: minmax(0, 1fr); gap: 14px; }
.adx-hero.nopic .adx-media { display: flex; align-items: center; gap: 12px; padding: 8px 12px 8px 8px; border-radius: 12px; background: var(--surface); box-shadow: inset 0 1px 0 var(--hi), 0 0 0 1px var(--line); }
.adx-hero.nopic .adx-media .ad-th { width: 56px; height: 70px; margin: 0; flex: none; aspect-ratio: auto; border-radius: 8px; box-shadow: none; }
.adx-nopic { font-size: var(--fs-13); color: var(--muted); }
.adx-link { font-size: var(--fs-12); color: var(--muted); overflow-wrap: anywhere; }
@media (hover: hover) { .adx-link:hover { color: var(--ink); } }
.adx-warn { color: var(--ink-2); }
.adx-sibs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 4px; }
.adx-sib { display: grid; gap: 4px; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; min-width: 0; }
.adx-sib img, .adx-sib .ph { width: 100%; aspect-ratio: 4 / 5; object-fit: cover; border-radius: 8px; background: var(--bg-sunk); display: grid; place-items: center; color: var(--faint); }
.adx-sib .ph .ic { width: 18px; height: 18px; }
.adx-sibn { font-size: 12px; line-height: 15px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.adx-sib:focus-visible { outline: 2px solid var(--ember-500); outline-offset: 2px; border-radius: 8px; }
@media (hover: hover) { .adx-sib:hover .adx-sibn { color: var(--ink); } }
.adx-side { display: grid; gap: 14px; align-content: start; min-width: 0; }
.adx-tags { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.adx-key { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin: 0; }
@media (max-width: 1099px) { .adx-key > .adx-k:last-child:nth-child(odd) { grid-column: 1 / -1; } }
.adx-groups { display: grid; gap: 10px; }
.adx-kh { margin: 4px 0 0; font-size: var(--fs-12); font-weight: 600; color: var(--muted); }
@media (min-width: 1100px) { .adx-key.g4 { grid-template-columns: repeat(2, minmax(0, 1fr)); } .adx-hero.nopic .adx-key.g4 { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
.adx-groups { container-type: inline-size; }
.adx-route { list-style: none; margin: 0; padding: 14px 16px; display: grid; grid-template-columns: auto minmax(56px, 1fr) auto minmax(56px, 1fr) auto minmax(56px, 1fr) auto; align-items: start; column-gap: 10px; border-radius: 12px; background: var(--surface); box-shadow: inset 0 1px 0 var(--hi), 0 0 0 1px var(--line); }
.adx-rs { display: grid; gap: 4px; justify-items: start; min-width: 0; }
.adx-rp { display: inline-flex; align-items: center; gap: 5px; padding: 3px 9px; border-radius: 999px; background: linear-gradient(var(--tile-a, var(--surface)), var(--tile-b, var(--surface))); box-shadow: inset 0 1px 0 var(--hi), 0 0 0 1px var(--line-strong); font-size: var(--fs-12); font-weight: 600; color: var(--muted); white-space: nowrap; }
.adx-rs b { font-size: 26px; line-height: 32px; font-weight: 600; letter-spacing: -.01em; color: var(--ink); font-variant-numeric: tabular-nums; }
.adx-rs small, .adx-rt small { font-size: var(--fs-12); font-weight: 400; color: var(--muted); }
.adx-rh { display: grid; gap: 6px; justify-items: center; padding-top: 8px; min-width: 0; }
.adx-rh .bk-h { background: var(--sunk, var(--data-track)); box-shadow: var(--sh-sunk, inset 0 1px 1px rgba(0,0,0,.08)); }
.adx-key.g2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.adx-rh .bk-h > .bk { min-width: 12px; }
.adx-rh .bk-h { width: 100%; }
.adx-rt { font-size: var(--fs-12); font-weight: 600; text-align: center; color: var(--ink); font-variant-numeric: tabular-nums; white-space: nowrap; }
.adx-rh.cross .adx-rt { font-weight: 500; color: var(--muted); }
.adx-rt small { display: block; line-height: 16px; }
.adx-rl.dash { display: block; width: 100%; height: 0; margin-top: 1px; border-top: 2px dashed var(--line-strong); }
@container (max-width: 560px) {
  .adx-route { grid-template-columns: minmax(0, 1fr); row-gap: 0; }
  .adx-rs { grid-template-columns: minmax(0, 1fr) auto; align-items: center; column-gap: 10px; }
  .adx-rs b { grid-column: 2; grid-row: 1; justify-self: end; font-size: 20px; line-height: 26px; }
  .adx-rs small { grid-column: 2; justify-self: end; }
  .adx-rh { grid-template-columns: minmax(0, 1fr) auto; justify-items: start; align-items: center; column-gap: 10px; margin-left: 13px; padding: 8px 0 8px 16px; border-left: 1px solid var(--line-strong); }
  .adx-rh.cross { border-left-style: dashed; }
  .adx-rt small { display: inline; }
  .adx-rh.cross .adx-rl { display: none; }
  .adx-rh .bk-h, .adx-rl.dash { width: 100%; }
}
.adx-k { display: grid; gap: 4px; align-content: start; padding: 12px 14px; border-radius: 12px; background: var(--surface); box-shadow: inset 0 1px 0 var(--hi), 0 0 0 1px var(--line); min-width: 0; }
.adx-k dt { display: flex; gap: 6px; align-items: center; font-size: var(--fs-12); color: var(--muted); }
.adx-k dd { margin: 0; font-size: 22px; line-height: 28px; font-weight: 600; letter-spacing: -.01em; color: var(--ink); font-variant-numeric: tabular-nums; }
.adx-k.good dd { color: var(--good); }
.adx-k.bad dd { color: var(--bad); }
.adx-kg { font-size: var(--fs-12); color: var(--muted); }
.adx-src { display: flex; gap: 6px; align-items: flex-start; margin: 0; font-size: var(--fs-12); line-height: 17px; color: var(--muted); }
.adx-src > :first-child:not(:only-child) { flex: none; margin-top: 2px; }
.adx-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.adx-pair.one { grid-template-columns: minmax(0, 1fr); }
.adx-card { display: grid; gap: 8px; align-content: start; padding: 14px 16px; border-radius: 14px; background: var(--surface); box-shadow: inset 0 1px 0 var(--hi), 0 0 0 1px var(--line); min-width: 0; }
.adx-card .adp-s { margin: 0; }
.adx-card .adp-note { margin: 0; }
.adx-verdict { display: flex; align-items: center; gap: 8px; font-size: var(--fs-16); }
.adx-verdict i { width: 10px; height: 10px; border-radius: 50%; background: var(--dot-off); flex: none; }
.adx-verdict.meeting i { background: var(--good); } .adx-verdict.under i { background: var(--bad); } .adx-verdict.early i { background: var(--warn-dot); }
.adx-callrow { display: flex; gap: 8px; align-items: center; }
.adx-why { margin: 0; font-size: var(--fs-14); color: var(--ink); }
.adx-setn { font-size: var(--fs-14); font-weight: 600; color: var(--ink); overflow-wrap: anywhere; }
.adx-mini { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 12px; margin: 0; }
.adx-mini dt { font-size: var(--fs-12); color: var(--muted); }
.adx-mini dd { margin: 0; font-size: var(--fs-16); font-weight: 600; font-variant-numeric: tabular-nums; }
.adx-mini .good dd { color: var(--good); } .adx-mini .bad dd { color: var(--bad); }
.adx-more { border-top: 1px solid var(--line); padding-top: 12px; }
.adx-more > summary { display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: baseline; cursor: pointer; list-style: none; font-size: var(--fs-14); font-weight: 600; color: var(--ink); min-height: 32px; }
.adx-more > summary::-webkit-details-marker { display: none; }
.adx-more > summary::before { content: '+'; display: inline-grid; place-items: center; width: 20px; height: 20px; border-radius: 50%; box-shadow: 0 0 0 1px var(--line-strong); color: var(--muted); font-weight: 500; }
.adx-more[open] > summary::before { content: '\\2212'; }
.adx-more > summary small { font-weight: 400; font-size: var(--fs-12); color: var(--muted); }
.adx-more > .adp { margin-top: 16px; }
@media (min-width: 1100px) { .adx-key { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) {
  .adx-hero { grid-template-columns: minmax(0, 1fr); gap: 16px; }
  .adx-media .ad-th { width: min(100%, 45vh); margin: 0 auto; }
  .adx-pair { grid-template-columns: minmax(0, 1fr); }
  .adx-k dd { font-size: 20px; line-height: 26px; }
}

/* batch 1b: the folded checks chip, tile miss, table under word, two-line names, grain toggle, change toggle */
.ads-health .hi.fold { cursor: default; border-radius: var(--r-pill); padding: 2px 10px 2px 8px; box-shadow: inset 0 0 0 1px var(--line); }
.ads-health .hi.fold b { color: var(--muted); font-weight: 500; }
.ads-health .hi.fold:focus-visible { outline: none; box-shadow: var(--focus); }
.hl-tip { display: grid; gap: 3px; font-size: 12px; } .hl-tip small { color: var(--muted); }
.kpi .mb.under .fl { background: var(--muted); opacity: .55; }
.kpi .mb.met .fl { background: var(--ember-500); }
.kpi .mb:focus-visible { outline: none; box-shadow: var(--focus); border-radius: 4px; }
.kpi .gl { display: flex; flex-wrap: wrap; gap: 2px 8px; align-items: center; }
.kpi .gl .gw { display: inline-flex; align-items: center; gap: 3px; color: var(--ink-2); font-weight: 600; }
.kpi .gl .gw .ic { width: 11px; height: 11px; }
.kpi .kv .bn-tile { font-size: inherit; letter-spacing: inherit; }
/* the kit's light-theme gradient rule outranks .bn.muted (needs_shared: kit.css); keep the tile number plain ink */
.kpi .kv .bn.muted { background: none; background-image: none; }
.kpi .dchip { cursor: default; } .kpi .dchip:focus-visible { outline: none; box-shadow: var(--focus); }
.kpi .kgl { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-top: 4px; font-size: 11.5px; color: var(--muted); }
.kpi .kmb { display: inline-flex; border-radius: 4px; }
.kpi .kmb:focus-visible { outline: none; box-shadow: var(--focus); }
.c-under { font-size: 10.5px; font-weight: 600; color: var(--muted); letter-spacing: .01em; }
.c-gb .mbul { flex: none; }
.ads .tbl .c-nm { display: flex; flex-direction: column; min-width: 0; white-space: normal; }
.ads .tbl .c-nmt { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; line-height: 17px; }
.ads .tbl .stick .wrap2 { display: block; -webkit-line-clamp: unset; overflow: visible; min-width: 0; flex: 1 1 auto; }
.ads-gt { display: inline-flex; }
.ads-chart { display: grid; gap: 8px; min-width: 0; }
.ads-chart .ads-daychip { justify-self: start; }
.tbl.cmp td.num > .c-gb, .tbl.cmp td.num > .c-cmpw .c-gb { display: inline-flex; }
.chg-bar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 0 0 8px; font-size: var(--fs-12); color: var(--muted); }
.chg-tg { display: inline-flex; align-items: center; gap: 7px; height: 28px; padding: 0 10px; border: 0; border-radius: var(--r-pill); background: var(--surface-2); box-shadow: inset 0 0 0 1px var(--line-strong); color: var(--ink-2); font: inherit; font-size: var(--fs-12); cursor: pointer; }
.chg-tg small { color: var(--muted); font-size: 11px; }
.chg-tg .chg-box-i { width: 12px; height: 12px; border-radius: 3px; box-shadow: inset 0 0 0 1.5px var(--faint); }
.chg-tg[aria-pressed="true"] .chg-box-i { background: var(--ember-500); box-shadow: none; }
.chg-tg:focus-visible { outline: none; box-shadow: var(--focus); }
.chg tr.ev td { color: var(--muted); }
.chg-none { margin: 4px 0; }
.ads .g-body .dtable .tbl-tools { padding-left: 0; padding-right: 0; }

/* batch 1c: phone taps read the charts, goal label knockout, failed tree read, long names, tile fit */
.ads-chart svg, .adc svg { touch-action: pan-y; -webkit-tap-highlight-color: transparent; }
.adc .adc-knock { fill: var(--surface); opacity: .92; }
.ads-tree-fail { padding: var(--sp-4) var(--sp-5) var(--sp-5); }
.ads-tree-fail .errst { margin: 0; }
.ads .tbl .stick .wrap2 { overflow-wrap: anywhere; word-break: break-word; }
.ads .tbl .stick .wrap2:not(:has(.c-nm)) { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.ads .tbl .stick .cell-n { min-width: 0; }
.ads .tbl .c-nm, .ads .tbl .c-sub { max-width: 100%; }
.ads .tbl .c-nmt { word-break: break-word; }
.kpi { container-type: inline-size; }
.kpi.big .kv { font-size: clamp(16px, 19cqi, 26px); line-height: 1.15; overflow: hidden; text-overflow: ellipsis; }
.kpi .kv-c { font-family: var(--display); }
.ads-cnote-t { font-size: var(--fs-12); color: var(--muted); }

@media (max-width: 1180px) { .kpis { grid-template-columns: repeat(5, minmax(0, 1fr)); } .kpi:nth-child(6) { border-left: 0; } .kpi:nth-child(n+6) { border-top: 1px solid var(--line); } .g-row { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 767px) {
  .ads { gap: var(--sp-3); }
  .ads .eb { padding: var(--sp-3) var(--sp-4); }
  .ads .eb.eb-flush > .eb-h { padding: var(--sp-3) var(--sp-4) var(--sp-2); }
  .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .kpi { border-left: 0; border-top: 1px solid var(--line); padding: 10px 12px; }
  .kpi:nth-child(2n) { border-left: 1px solid var(--line); }
  .kpi:nth-child(-n+2) { border-top: 0; }
  .kpi.big .kv { font-size: 21px; line-height: 26px; }
  .kpi.odd-last { grid-column: 1 / -1; border-left: 0; }
  .ads-health .hi { white-space: normal; } .ads-health .hi b { overflow: visible; text-overflow: clip; }
  .ads .dtable .tbl-hint.above { position: static; width: max-content; margin: 0 var(--sp-4) 6px auto; box-shadow: none; }
  .ads .dtable.scrolled .tbl-hint { display: none !important; }
  .ads-bar, .ads-pdesc, .ads-foot { padding-left: var(--sp-4); padding-right: var(--sp-4); }
  .ads-presets, .g-tabs { padding: 0 var(--sp-4); }
  .ads .dtable .tbl-tools { padding: 0 var(--sp-4) var(--sp-2); }
  .ads-search { width: 100%; }
  .ads-health { font-size: 11.5px; gap: 4px 12px; }
  
  .ads-credit { display: none !important; }
  .ads-credit-sel { display: inline-block; }
  .ads .tbl .c-nm .trunc { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
  .ads-lvl { display: none; }
  .chg, .chg tbody { display: block; }
  .chg tr { display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: 10px; border-top: 1px solid var(--line); padding: 8px 0; }
  .chg td { border-top: 0; padding: 0; width: auto !important; }
  .chg td.w { overflow: hidden; text-overflow: ellipsis; }
  .chg td:nth-child(3) { grid-column: 1 / -1; margin-top: 3px; }
  .kpi:not(.big) { padding: 8px 12px; } .kpi:not(.big) .ks:empty { display: none; }
  .g-body { padding: var(--sp-3) var(--sp-4); }
  .adp-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .fun-r { grid-template-columns: 100px 56px minmax(0, 1fr); } .fun-r .b { grid-column: 1 / -1; }
}
/* chart decisions 2026-11-29: section header + the shared tile row, the source chip, the one daily chart */
.ads-sec { display: grid; gap: 10px; min-width: 0; }
.ads-sec-h { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; }
.ads-sec-h svg { align-self: center; }
.ads-sec-h h2 { margin: 0; font-size: var(--fs-16, 16px); font-weight: 600; color: var(--ink); letter-spacing: -0.01em; }
.ads-sec-s { font-size: var(--fs-12); color: var(--muted); }
.ads-sec-n { font-size: var(--fs-12); color: var(--muted); }
.ads-tiles { display: grid; grid-template-columns: repeat(var(--tc, 5), minmax(0, 1fr)); gap: 1px; background: var(--line); border-radius: var(--r-card); overflow: hidden; box-shadow: var(--sh-1); }
.ads-tiles > .ht { background: var(--surface); padding: 14px 16px 12px; align-content: start; }
/* rule 5: the ratio x at full size (2.10x); the kit draws it at .7em until kit.css takes the rule */
.ads-tiles[style*="--tc: 1"] { grid-template-columns: minmax(0, 360px); background: none; box-shadow: none; }
.ads-tiles[style*="--tc: 1"] > .ht { border-radius: var(--r-card); box-shadow: var(--sh-1); }
.ads-src { display: inline-flex; align-items: center; min-height: 22px; padding: 3px 9px; border-radius: 11px; font-size: 11.5px; line-height: 1.3; color: var(--muted); box-shadow: inset 0 0 0 1px var(--line); white-space: normal; max-width: 420px; overflow-wrap: anywhere; }
.ads-tag { display: inline-flex; align-items: center; height: 20px; padding: 0 8px; border-radius: var(--r-pill); font-size: 11.5px; font-weight: 500; background: var(--surface-3); color: var(--ink-2); }
.ads-nogoal { text-decoration: underline; text-underline-offset: 2px; }
.ads-gt { display: inline-flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
.adc .adc-sales { fill: none; stroke: var(--ink); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
.adc .adc-dot { fill: var(--ink); } .adc .adc-dot.open { fill: var(--surface); stroke: var(--ink); stroke-width: 1.6; }
.adc .adc-roas { fill: none; stroke: var(--ink-2); stroke-width: 1.5; }
.adc .adc-goal line { stroke-dasharray: 5 4; }
.lg-sw.adc-sw-sales { background: var(--ink); height: 2px; }
.g-terms { display: grid; gap: 8px; }
.g-filter .cell-link { display: inline; }
.c-gbar { display: inline-block; width: 44px; flex: none; }
.g-typeblock > .muted, .g-typeblock > .notconn { margin: 0 var(--sp-5) var(--sp-4); }

/* the ad sheet's cards (adcharts.js) */
.ac { display: grid; gap: 8px; min-width: 0; }
.ac-head { margin: 0; font-size: 12.5px; color: var(--ink-2); } .ac-head b { font-weight: 600; color: var(--ink); }
.ac-note { margin: 0; font-size: 12px; color: var(--muted); } .ac-note b { color: var(--ink-2); font-weight: 600; }
.ac-rows { display: grid; font-size: 12.5px; font-variant-numeric: tabular-nums; min-width: 0; }
.ac-rows:not(.open) > .ac-more { display: none; }
.ac-all { justify-self: start; border: 0; background: none; padding: 2px 0; cursor: pointer; font: inherit; font-size: var(--fs-12); }
.ac-r { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(80px, 1fr) 64px 52px 132px; gap: 10px; align-items: center; padding: 7px 0; border-top: 1px solid var(--line); min-width: 0; }
.ac-attr .ac-r { grid-template-columns: minmax(0, 1.4fr) minmax(90px, 1.2fr) 84px 60px 76px; }
.ac-pl .ac-r { grid-template-columns: minmax(0, 1.2fr) minmax(90px, 1.4fr) 84px 84px 84px; }
.ac-pl.no-o .ac-r { grid-template-columns: minmax(0, 1.2fr) minmax(90px, 1.6fr) 84px; }
.ac-r.ac-th { border-top: 0; padding: 0 0 4px; font-size: 11.5px; color: var(--muted); font-weight: 500; }
.ac-r .r { text-align: right; justify-self: end; }
.ac-n { display: flex; align-items: center; gap: 6px; min-width: 0; overflow-wrap: anywhere; }
.ac-n .cell-link { text-align: left; }
.ac-r.me .ac-n { font-weight: 600; color: var(--ink); }
.ac-r.nc { color: var(--faint); }
.ac-b { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; align-items: center; min-width: 0; }
.ac-b.muted { display: block; color: var(--faint); font-size: 12px; }
.ac-tag { display: inline-flex; align-items: center; height: 18px; padding: 0 7px; border-radius: var(--r-pill); font-size: 10.5px; font-weight: 600; background: var(--surface-3); color: var(--ink-2); flex: none; }
.ac-roas { display: inline-flex; align-items: center; gap: 6px; justify-content: flex-end; min-width: 0; }
.ac-roas .c-under { min-width: 30px; }
.ac-roas .bk-h { width: 40px; flex: none; }
.ac-svg svg { display: block; width: 100%; height: auto; }
.ac .ac-line { fill: none; stroke: var(--data); stroke-width: 2; stroke-linejoin: round; } .ac .ac-line-dot { fill: var(--data); }
.ac .ac-line2 { fill: none; stroke: var(--data); stroke-width: 2; stroke-linejoin: round; }
.ac .ac-med { fill: none; stroke: var(--data-cmp); stroke-width: 2; stroke-linejoin: round; }
.ac .ac-shade { fill: var(--surface-3); opacity: .6; }
.ac .ac-end { fill: var(--ink-2); font-weight: 600; }
.lg-sw.ac-sw-line { background: var(--data); height: 2px; } .lg-sw.ac-sw-med { background: var(--data-cmp); height: 2px; }
.ac-steps { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 6px; font-size: 11.5px; }
.ac-steps span { display: grid; gap: 1px; } .ac-steps small { color: var(--muted); font-size: 10.5px; } .ac-steps b { font-weight: 600; color: var(--ink); }
.ac-panel { display: grid; gap: 2px; } .ac-pt { font-size: 11.5px; color: var(--muted); font-weight: 500; }
.adp-sh { align-items: center; } .adp-th { width: 28px; height: 28px; border-radius: 4px; object-fit: cover; flex: none; }
.tl { gap: 6px; }
.tl-row { display: grid; grid-template-columns: 64px minmax(0, 1fr); gap: 10px; align-items: center; }
.tl-l { font-size: 11.5px; color: var(--muted); }
.tl-track { position: relative; height: 14px; border-radius: var(--bar-r, 3px); background: var(--data-track); }
.tl-span { position: absolute; top: 0; bottom: 0; display: block; border-radius: var(--bar-r, 3px); }
.tl-ch { background: none; box-shadow: inset 0 -1px 0 var(--line); height: 20px; }
.tl-mk { position: absolute; top: 2px; width: 12px; height: 12px; margin-left: -6px; border: 0; padding: 0; border-radius: 50%; background: var(--surface); box-shadow: inset 0 0 0 2px var(--ink-2); cursor: pointer; }
.tl-mk:focus-visible { outline: none; box-shadow: inset 0 0 0 2px var(--ink-2), var(--focus); }
@media (hover: hover) { .tl-mk:hover { background: var(--ink-2); } }
.tl-axis { display: flex; justify-content: space-between; margin-left: 74px; font-size: 11px; color: var(--muted); }
.tl-list { margin: 4px 0 0; padding: 0; list-style: none; display: grid; gap: 3px; font-size: 12px; color: var(--ink-2); }
.tl-list .num { color: var(--muted); margin-right: 6px; }
.fun-r .bar { background: none; overflow: visible; } .fun-r .bar .bk-h { width: 100%; }
@media (max-width: 1180px) { .ads-tiles { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) {
  .ads-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ads-tiles > .ht { padding: 10px 12px; }
  .ads-tiles > .ht:last-child:nth-child(odd) { grid-column: 1 / -1; }
  .ac-r { grid-template-columns: minmax(0, 1fr) repeat(3, auto); row-gap: 4px; column-gap: 12px; }
  .ac-r > :nth-child(2) { grid-column: 1 / -1; grid-row: 2; }
  .ac-attr .ac-r, .ac-pl .ac-r { grid-template-columns: minmax(0, 1fr) repeat(3, auto); }
  .ac-pl.no-o .ac-r { grid-template-columns: minmax(0, 1fr) auto; }
  .ac-steps { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .ads-src { max-width: 100%; }
  .ads .eb-h { flex-wrap: wrap; row-gap: 8px; }
  .ads .eb-h > .eb-t { flex: 1 1 100%; min-width: 0; }
  .g-typeblock > .muted, .g-typeblock > .notconn { margin: 0 var(--sp-4) var(--sp-3); }
}
`;
export const adsStyles = () => addStyles('ads-page', CSS);
