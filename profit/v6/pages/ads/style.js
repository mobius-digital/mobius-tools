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
.adc .adc-bar { fill: var(--slate); opacity: .62; }
.adc .adc-bar.on { fill: var(--line-strong); }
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
.adp-s small { font-weight: 400; color: var(--muted); }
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
`;
export const adsStyles = () => addStyles('ads-page', CSS);
