/* Home's own styles (Ember Night, mockup D). Reads tokens.css only; kit parts keep their kit.css look. */
export const HOME_CSS = `
.hm { position: relative; isolation: isolate; grid-column: 1 / -1; width: 100%; min-width: 0; }
.hm .tiles { display: grid; gap: var(--sp-3); }
.hm .tbar { display: flex; align-items: center; gap: var(--sp-2); flex-wrap: wrap; }
.hm-tb-note { font-size: var(--fs-12); color: var(--muted); }

/* a block tile: the block is the card, the tile adds no second frame */
.tgrid:not(.editing) .tile:has(> .hb-blk) { padding: 0; background: none; box-shadow: none; }
.tile.t-open:has(> .hb-blk) { cursor: default; transform: none !important; }
.tgrid:not(.editing) .tile.t-open:has(> .hb-blk):hover { box-shadow: none; }
.hb-blk, .hb-blk > .eb { height: 100%; }
/* a number-only tile (no trend on a one-day range: New customer MER, Cost per new customer, Orders) keeps its own
   height instead of stretching to the tallest card in its row */
.tgrid:not(.editing) .tile:has(.ht[data-trend="none"]) { align-self: start; }
.hm-slot { min-width: 0; }
.hm-link { display: inline-flex; align-items: center; gap: 2px; white-space: nowrap; height: 32px; padding: 0 8px; border-radius: 8px; font-size: var(--fs-12); color: var(--muted); text-decoration: none; }
.hm-link .ic { width: 14px; height: 14px; }
@media (hover: hover) { .hm-link:hover { color: var(--ink); background: var(--surface-2); } }
.hm-fn { margin: 0; font-size: var(--fs-12); line-height: var(--lh-12); color: var(--muted); }
.hm-fn.warn, .hm-warn { color: var(--warn); }
.hm-ok { display: inline-flex; align-items: center; gap: 4px; color: var(--good); font-weight: 500; }
.hm-ok .ic { width: 14px; height: 14px; }
.hm-empty { margin: 0; padding: var(--sp-2) 0; font-size: var(--fs-13); }
.hm-stat { display: grid; gap: 2px; min-width: 0; }
.hm-stat-l { font-size: var(--fs-12); color: var(--muted); }
.hm-stat b { font-size: 20px; line-height: 26px; font-weight: 600; letter-spacing: -0.01em; }
.hm-stat small { font-size: var(--fs-11); color: var(--muted); display: inline-flex; align-items: center; gap: 4px; }
.hm-stat.warn small { color: var(--warn); } .hm-stat small .ic { width: 12px; height: 12px; }
.hm-big { font-family: var(--display); font-size: 52px; line-height: 1; font-weight: 500; letter-spacing: -0.04em; display: inline-flex; align-items: baseline; }
.hm-big .u { font-size: 24px; color: var(--muted); margin-left: 2px; letter-spacing: 0; }
.hm-big.grad { background: var(--grad); -webkit-background-clip: text; background-clip: text; color: transparent; }

/* ---------- the hero ---------- */
.hm-hero { padding: 0; }
.hm-hero-in { position: relative; display: grid; grid-template-columns: minmax(280px, 360px) minmax(0, 1fr); min-height: 420px; }
.hm-hl { display: grid; align-content: start; gap: var(--sp-4); padding: var(--sp-6) var(--sp-8) var(--sp-6) var(--sp-6); box-shadow: inset -1px 0 0 var(--line); }
/* the gutter between the day panel and the chart (Cole fix 3): the divider never sits on the chart title */
.hm-hr { min-width: 0; padding: var(--sp-6) var(--sp-6) var(--sp-4) calc(var(--sp-8) + var(--sp-2)); }
.hm-hr .eb-h { margin-bottom: var(--sp-2); }
.hm-dayrow { display: flex; align-items: center; gap: var(--sp-2); }
.hm-day { font-size: var(--fs-14); font-weight: 600; min-width: 0; flex: 1; text-align: center; }
.hm-daybtn { width: 36px; height: 36px; border: 0; border-radius: 10px; display: grid; place-items: center; background: var(--surface-2); color: var(--ink-2); box-shadow: inset 0 0 0 1px var(--line-strong); }
.hm-daybtn .ic { width: 16px; height: 16px; }
.hm-daybtn[disabled] { opacity: .4; cursor: default; }
@media (hover: hover) { .hm-daybtn:not([disabled]):hover { color: var(--ink); box-shadow: inset 0 0 0 1px var(--ember-500); } }
.hm-cmp { display: flex; align-items: center; gap: var(--sp-2); flex-wrap: wrap; font-size: var(--fs-13); color: var(--ink-2); min-height: 24px; }
.hm-stats { display: grid; grid-template-columns: 1fr 1fr; box-shadow: inset 0 1px 0 var(--line); }
.hm-stats .hm-stat { padding: var(--sp-3) var(--sp-3) var(--sp-3) 0; box-shadow: inset 0 -1px 0 var(--line); }
.hm-stats .hm-stat:nth-child(2n) { padding-left: var(--sp-4); box-shadow: inset 1px 0 0 var(--line), inset 0 -1px 0 var(--line); }
.hm-chips { display: flex; flex-wrap: wrap; gap: var(--sp-3); }
.hm-chip { display: inline-flex; align-items: center; gap: 6px; font-size: var(--fs-12); color: var(--muted); }
.hm-nohours { display: flex; gap: var(--sp-3); align-items: flex-start; padding: var(--sp-8) var(--sp-4); color: var(--ink-2); }
.hm-nohours .ic { width: 20px; height: 20px; color: var(--muted); flex: none; }
.hm-nohours p { margin: 4px 0 0; font-size: var(--fs-13); }
.hm-hero.promo { --glow-a: .9; }
@media (max-width: 1100px) {
  .hm-hero-in { grid-template-columns: minmax(0, 1fr); }
  .hm-hl { box-shadow: inset 0 -1px 0 var(--line); }
}
.hm-tail { display: grid; gap: var(--sp-3); padding: 0 var(--sp-4) var(--sp-4); }
@media (max-width: 767px) {
  .hm-tb-note { display: none; }
  .hm-hl { box-shadow: none; padding-bottom: 0; }
  .hm-hl { padding: var(--sp-4) var(--sp-4) 0; gap: var(--sp-3); }
  .hm-hr { padding: var(--sp-4) var(--sp-3) var(--sp-3); }
  .hm-stats { grid-template-columns: 1fr 1fr; }
  .hm-big { font-size: 40px; }
}

/* ---------- Store MER ---------- */
.hm-mer { display: grid; gap: var(--sp-3); }
.hm-mer-top { display: flex; align-items: center; gap: var(--sp-3); flex-wrap: wrap; }
.hm-mer .bul { width: 100%; height: auto; max-width: 520px; }
.hm-formula { margin: 0; font-size: var(--fs-13); color: var(--ink-2); font-variant-numeric: tabular-nums; }
.hm-trio { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--sp-3); padding-top: var(--sp-3); box-shadow: inset 0 1px 0 var(--line); }

/* ---------- month pace ---------- */
.hm-pace { display: grid; gap: var(--sp-4); }
.hm-pace-top { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--sp-4); }
.hm-pace-ch { display: grid; gap: var(--sp-2); }
/* bars: the kit bar (kit/bar.js), one flat --data fill (rule 3) */
.hm { --hm-bar: color-mix(in srgb, var(--ember-500) 36%, var(--surface-3)); }
.hm-pace-ch .chwrap svg { width: 100%; height: auto; display: block; }
.hm-pace-l { display: grid; gap: var(--sp-2); }
.hm-pbar { position: relative; height: 8px; border-radius: var(--bar-r); background: var(--data-track); margin: var(--sp-3) 0 var(--sp-1); }
.hm-pbar .f { position: absolute; left: 0; top: 0; bottom: 0; border-radius: var(--bar-r); background: linear-gradient(180deg, var(--data-hi), var(--data-lo)); }
.hm-pbar .n { position: absolute; top: -5px; width: 2px; height: 18px; margin-left: -1px; border-radius: 1px; background: var(--ch-goal); }
.hm-pbar .o { position: absolute; top: -3px; width: 14px; height: 14px; margin-left: -7px; border-radius: 50%; border: 2px solid var(--ink-2); background: var(--surface); }
.hm .lg-sw.ring { width: 10px; height: 10px; border-radius: 50%; border: 2px solid var(--ink-2); background: none; }
.hm-quad { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--sp-3); padding-top: var(--sp-3); box-shadow: inset 0 1px 0 var(--line); }
@media (max-width: 767px) { .hm-pace-top { grid-template-columns: minmax(0, 1fr); } .hm-quad { grid-template-columns: 1fr 1fr; } .hm-trio { grid-template-columns: 1fr 1fr 1fr; } }

/* ---------- sources ---------- */
.hm-src { display: grid; }
.hm-src-empty { padding: 0 var(--sp-6) var(--sp-5); }
.hm-src-top { display: grid; gap: var(--sp-2); padding: 0 var(--sp-6) var(--sp-3); }
.hm-srcbars { display: grid; gap: var(--sp-2); }
.hm-srcbar { display: grid; grid-template-columns: 88px minmax(0, 1fr) 96px; align-items: center; gap: var(--sp-3); }
.hm-srcbar b { text-align: right; font-size: var(--fs-13); }
.hm-srcbar .splitbox { min-width: 0; }
.hm-src-desk .tbl-tools { display: none; }
.hm-src-desk .tbl.grid { min-width: 980px; }
.hm-roas b { font-weight: 600; } .hm-roas small { color: var(--muted); font-size: var(--fs-11); }
.hm-src-notes { display: flex; flex-wrap: wrap; gap: var(--sp-2) var(--sp-5); padding: var(--sp-3) var(--sp-6) var(--sp-4); font-size: var(--fs-12); box-shadow: inset 0 1px 0 var(--line); }
.hm-srclist { display: none; list-style: none; margin: 0; padding: 0 var(--sp-4); }
.hm-srclist li { display: grid; grid-template-columns: 28px minmax(0, 1fr) auto; gap: var(--sp-3); align-items: center; padding: var(--sp-3) 0; box-shadow: inset 0 -1px 0 var(--line); }
.hm-srclist li.tot { box-shadow: none; }
.hm-sl-n, .hm-sl-v { display: grid; gap: 2px; min-width: 0; }
.hm-sl-n b { font-weight: 600; font-size: var(--fs-14); } .hm-sl-n small, .hm-sl-v small { font-size: var(--fs-12); color: var(--muted); }
.hm-sl-v { text-align: right; } .hm-sl-v b { font-size: var(--fs-16); font-weight: 600; }
@media (max-width: 767px) {
  .hm-src-desk { display: none; } .hm-srclist { display: block; }
  .hm-src-top { padding: 0 var(--sp-4) var(--sp-2); }
  .hm-srcbar { grid-template-columns: 72px minmax(0, 1fr); } .hm-srcbar b { display: none; }
  .hm-src-notes { padding: var(--sp-3) var(--sp-4); }
}

/* ---------- tables: Linear dense ---------- */
.hm-scroll { overflow-x: auto; margin: 0 calc(var(--sp-6) * -1); padding: 0 var(--sp-6); }
.hm-tbl { width: 100%; border-collapse: collapse; font-size: var(--fs-13); font-variant-numeric: tabular-nums; }
.hm-tbl th, .hm-tbl td { padding: 8px 6px; text-align: left; vertical-align: middle; }
.hm-tbl thead th { font-size: 11.5px; font-weight: 500; color: var(--muted); box-shadow: inset 0 -1px 0 var(--line); white-space: nowrap; }
.hm-tbl tbody tr { box-shadow: inset 0 -1px 0 var(--line); }
.hm-tbl tbody th { font-weight: 400; }
.hm-tbl tfoot th, .hm-tbl tfoot td { font-weight: 600; font-size: var(--fs-12); color: var(--ink-2); }
.hm-tbl tfoot th { font-weight: 400; color: var(--muted); }
.hm-tbl .num { text-align: right; white-space: nowrap; }
.hm-ad { display: flex; align-items: center; gap: var(--sp-3); min-width: 0; }
.hm-th { flex: none; width: 36px; height: 44px; border-radius: 8px; overflow: hidden; display: grid; place-items: center; background: var(--surface-3); color: var(--muted); }
.hm-th img { width: 100%; height: 100%; object-fit: cover; }
.hm-th .ic { width: 16px; height: 16px; }
.hm-ad-n { display: grid; gap: 2px; min-width: 0; }
.hm-ad-n b { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 260px; }
.hm-ad-n small { display: flex; align-items: center; gap: 4px; color: var(--muted); font-size: var(--fs-11); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 260px; }
@media (max-width: 767px) { .hm-scroll { margin: 0 calc(var(--sp-4) * -1); padding: 0 var(--sp-4); } .hm-ad-n b, .hm-ad-n small { max-width: 150px; } .hm-ad { min-width: 176px; } .hm-ad-n { min-width: 120px; } }

/* ---------- changes and coming up ---------- */
.hm-ch, .hm-up { list-style: none; margin: 0; padding: 0; }
.hm-ch li { display: grid; grid-template-columns: 108px 20px minmax(0, 1fr) auto; gap: var(--sp-3); align-items: center; padding: var(--sp-3) 0; box-shadow: inset 0 -1px 0 var(--line); }
.hm-ch li:last-child { box-shadow: none; }
.hm-ch-t { font-size: var(--fs-12); color: var(--muted); }
@media (min-width: 768px) { .hm-ch-t { white-space: nowrap; } }
.hm-ch-b { display: grid; gap: 2px; min-width: 0; }
.hm-ch-b b { font-weight: 500; font-size: var(--fs-13); overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.hm-ch-b small { font-size: var(--fs-12); color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.hm-undo { display: inline-flex; align-items: center; gap: 4px; height: 28px; padding: 0 10px; border: 0; border-radius: var(--r-pill); background: none; color: var(--ink-2); font-size: var(--fs-12); box-shadow: inset 0 0 0 1px var(--line-strong); }
.hm-undo .ic { width: 13px; height: 13px; }
.hm-up li { display: grid; grid-template-columns: 44px minmax(0, 1fr); gap: var(--sp-3); align-items: center; padding: var(--sp-2) 0; }
.hm-up-d { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 10px; background: var(--surface-2); box-shadow: inset 0 0 0 1px var(--line-strong); line-height: 1; }
.hm-up-d small { font-size: 10px; color: var(--muted); font-weight: 600; letter-spacing: .04em; }
.hm-up-d b { font-size: 17px; font-weight: 600; }
.hm-up-d.sale { box-shadow: inset 0 0 0 1px var(--ember-500); background: var(--ember-50); }
.hm-up-d.sale b { color: var(--brand-ink); }
.hm-up-b { display: grid; gap: 2px; min-width: 0; }
.hm-up-b b { font-weight: 500; font-size: var(--fs-13); }
.hm-up-b small { font-size: var(--fs-12); color: var(--muted); }
@media (max-width: 767px) { .hm-ch li { grid-template-columns: 56px 18px minmax(0, 1fr); } .hm-ch li > .hm-undo, .hm-ch li > span:last-child { grid-column: 3; justify-self: start; } }

/* ---------- custom tiles and the panel ---------- */
.hm-mt { display: grid; gap: var(--sp-3); }
.hm-ct { display: grid; gap: var(--sp-2); }
.hm-ct-h { display: flex; align-items: center; gap: 6px; font-size: var(--fs-13); color: var(--ink-2); font-weight: 500; }
.hm-ct-h .sp { flex: 1; }
.hm-ct-v { font-size: 28px; line-height: 32px; font-weight: 600; letter-spacing: -0.02em; }
.hm-ct-f { margin: 0; font-size: var(--fs-11); color: var(--muted); }
.hm-pv { display: flex; align-items: center; gap: var(--sp-3); flex-wrap: wrap; margin-bottom: var(--sp-4); }
.hm-pv b { font-family: var(--display); font-size: 36px; line-height: 1; font-weight: 500; letter-spacing: -0.03em; }
.hm-bd { width: 100%; border-collapse: collapse; font-size: var(--fs-13); }
.hm-bd th, .hm-bd td { padding: 8px 4px; text-align: left; box-shadow: inset 0 -1px 0 var(--line); }
.hm-bd th { font-weight: 400; }
.hm-bd .hm-thi { display: inline-flex; align-items: center; gap: 6px; vertical-align: middle; }
.hm-bd td.num { text-align: right; font-variant-numeric: tabular-nums; }
.hm-bd tfoot th, .hm-bd tfoot td { font-weight: 600; box-shadow: none; }

/* ---------- round 5 ---------- */
.hm-busy { opacity: .55; transition: opacity var(--dur-2) var(--ease-out); pointer-events: none; }
@media (prefers-reduced-motion: reduce) { .hm-busy { transition: none; } }
.hm-off { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 2px 6px; font-size: var(--fs-13); color: var(--muted); white-space: nowrap; }
.hm-off .ic { width: 14px; height: 14px; }
.hm-conn { color: var(--brand-ink); font-size: var(--fs-12); text-decoration: underline; text-underline-offset: 2px; }
.hm-stat.off .hm-off { min-height: 26px; }
.hm-cmpw { margin: 0; padding: 0 var(--sp-1); font-size: var(--fs-12); line-height: var(--lh-12); color: var(--ink-2); font-variant-numeric: tabular-nums; }
.hm-bulw { display: flex; align-items: center; gap: var(--sp-3); flex-wrap: wrap; }
.hm-bulw .bul { flex: 1 1 280px; }
.hm-bulw.under .bul-fill { fill: var(--muted); opacity: .55; }
.hm-bulw.under .bul-end { stroke: var(--muted); }
.hm-gs { display: inline-flex; align-items: center; gap: 4px; font-size: var(--fs-12); font-weight: 600; color: var(--ink-2); padding: 2px 8px; border-radius: var(--r-pill); box-shadow: inset 0 0 0 1px var(--line-strong); }
.hm-gs.under { color: var(--warn); box-shadow: inset 0 0 0 1px currentColor; }
.hm-gs .ic { width: 12px; height: 12px; }
.hm-byday { display: grid; gap: var(--sp-1); }
.hm-pbar .p { position: absolute; top: -6px; width: 3px; height: 20px; margin-left: -1.5px; border-radius: 1px; background: var(--ink); }
.hm .lg-sw.tick { width: 3px; height: 12px; border-radius: 1px; background: var(--ink); }
.hm-over { color: var(--good); font-weight: 600; }
.hm-roas { display: inline-flex; align-items: center; gap: 6px; justify-content: flex-end; white-space: nowrap; }
.hm-mb .t { fill: var(--dot-off); } .hm-mb .f { fill: var(--ember-500); } .hm-mb .g { stroke: var(--ink); stroke-width: 1.5; }
.hm-mb.under .f { fill: var(--muted); opacity: .6; }
.hm-under { color: var(--warn); font-weight: 600; }
.hm-share { display: inline-grid; grid-template-columns: auto 40px; align-items: center; gap: 6px; justify-content: end; }
.hm-share i { display: block; height: 4px; border-radius: 2px; background: var(--dot-off); overflow: hidden; }
.hm-share i b { display: block; height: 100%; border-radius: 2px; }
.hm-srcname { display: inline-flex; align-items: center; gap: 4px; color: inherit; text-decoration: none; min-height: 32px; }
.hm-srcname > .ic { width: 14px; height: 14px; color: var(--muted); }
@media (hover: hover) { .hm-srcname:hover b { text-decoration: underline; text-underline-offset: 2px; } }
.hm-src-notes span { min-width: 0; overflow-wrap: anywhere; }
/* phone: every control has a 44px hit area; the drawn size stays */
@media (max-width: 767px) {
  .hm-undo, .hm-daybtn, .hm-link, .hm .lg-t, .hm-conn, .hm-srcname { position: relative; }
  .hm-undo::after, .hm-daybtn::after, .hm-link::after, .hm .lg-t::after, .hm-conn::after { content: ''; position: absolute; left: 50%; top: 50%; width: max(100%, 44px); height: 44px; transform: translate(-50%, -50%); }
  .hm .ch-legend { row-gap: 14px; }
  .hm-hr .eb-h { flex-wrap: wrap; row-gap: var(--sp-2); }
  .hm-hr .eb-t { flex: 1 1 100%; }
  .hm-hr .eb-r { flex: 1 1 100%; justify-content: space-between; }
}

/* ---------- batch 1b: tiles (one anatomy), spend and new customer cards, the changes switch ---------- */
.hm-sc { display: grid; gap: var(--sp-3); }
.hm-sc .hm-note { margin: 0; font-size: 12px; color: var(--muted); }
.hm-sc-top { display: grid; gap: var(--sp-1); }
.hm-sc .hm-big { font-size: 32px; }
.hm-sc .chwrap svg, .hm-sc .labox svg { width: 100%; height: auto; display: block; }
.hm-sr { list-style: none; margin: 0; padding: 0; display: grid; }
.hm-sr li { display: grid; grid-template-columns: 16px minmax(0, 1fr) minmax(40px, 72px) auto; align-items: center; gap: var(--sp-2); padding: 6px 0; box-shadow: inset 0 1px 0 var(--line); font-size: var(--fs-12); }
.hm-sr-n { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ink-2); }
.hm-sr-b { display: block; height: 4px; border-radius: 2px; background: var(--dot-off); overflow: hidden; }
.hm-sr-b b { display: block; height: 100%; border-radius: 2px; }
.hm-sr li > b { font-weight: 600; text-align: right; }
.hm-sr-dot { display: grid; place-items: center; color: var(--muted); } .hm-sr-dot .ic { width: 14px; height: 14px; }
.hm-tgl { display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 10px; border: 0; border-radius: var(--r-pill); background: none; color: var(--muted); font-size: var(--fs-12); }
.hm-tgl-sw { position: relative; width: 24px; height: 14px; border-radius: 7px; background: var(--dot-off); box-shadow: inset 0 0 0 1px var(--line-strong); flex: none; }
.hm-tgl-sw::after { content: ''; position: absolute; top: 2px; left: 2px; width: 10px; height: 10px; border-radius: 50%; background: var(--ink-2); transition: transform var(--dur-2) var(--ease-out); }
.hm-tgl[aria-pressed="true"] { color: var(--ink); } .hm-tgl[aria-pressed="true"] .hm-tgl-sw { background: var(--ember-500); box-shadow: none; }
.hm-tgl[aria-pressed="true"] .hm-tgl-sw::after { transform: translateX(10px); background: #fff; }
@media (prefers-reduced-motion: reduce) { .hm-tgl-sw::after { transition: none; } }
@media (hover: hover) { .hm-tgl:hover { color: var(--ink); background: var(--surface-2); } }
.hm-ch li.meta .hm-ch-b b { font-weight: 400; color: var(--ink-2); }
.hm .llc { position: relative; } .hm .llc-chip { position: absolute; top: 0; right: 0; z-index: 1; }
.hm-hr .chwrap svg { width: 100%; height: auto; display: block; }
@media (max-width: 767px) {
  .hm-hl { padding: var(--sp-4) var(--sp-4) 0; }
  .hm-hr { padding: var(--sp-4) var(--sp-3) var(--sp-3); }
  .hm-tgl { position: relative; } .hm-tgl::after { content: ''; position: absolute; left: 0; right: 0; top: 50%; height: 44px; transform: translateY(-50%); }
}

/* ---------- batch 1c: review fixes ---------- */
/* Fix 7: the last whole day in place of a failed window */
.hm-ll { display: flex; flex-direction: column; gap: 2px; }
.hm-thru { font-size: 12px; color: var(--muted); }
/* "Incomplete" sits at the stat size with its warning chip, never a headline number */
.hm-inc { display: grid; gap: 4px; justify-items: start; min-width: 0; }
.hm-inc-chip { display: inline-flex; align-items: center; gap: 4px; padding: 2px 10px; border-radius: var(--r-pill); font-size: var(--fs-13); font-weight: 600; color: var(--warn); box-shadow: inset 0 0 0 1px currentColor; }
.hm-inc-chip .ic { width: 13px; height: 13px; }
.hm-inc small { font-size: var(--fs-12); color: var(--muted); }
/* the hero number fits its panel: capped by the panel width over the number's length (set as --hm-k) */
.hm-hl { container-type: inline-size; }
.hm-hl .bn-hero { font-size: min(var(--fs-hero), calc(100cqi * var(--hm-k, 1))); }
.hm-chfail { position: relative; display: grid; }
.hm-chfail > .skel, .hm-chfail > :first-child { grid-area: 1 / 1; opacity: .35; }
.hm-chfail > .errst { grid-area: 1 / 1; align-self: center; justify-self: center; position: relative; z-index: 1; background: var(--surface); border-radius: 12px; padding: var(--sp-4); }
/* a tile's foot keeps to two lines, the compare line names itself on hover (title) */
/* Changes: the switch and All changes get their own row once the card is narrow, the title and its line keep theirs */
.hm-chg > .eb-h { flex-wrap: wrap; row-gap: var(--sp-2); }
.hm-chg > .eb-h > .eb-t { flex: 1 1 260px; min-width: 0; }
.hm-chg > .eb-h > .eb-r { flex-wrap: wrap; }
@media (max-width: 767px) {
  .hm-chg > .eb-h > .eb-t { flex-basis: 100%; }
  .hm-chg > .eb-h > .eb-r { flex: 1 1 100%; justify-content: space-between; }
}
/* the small blocks (Spend by source, New customers) read full width on a phone; the metric tiles stay two up */
@media (max-width: 480px) { .tgrid .tile.sz-s:has(> .hb-blk), .tgrid .tile.sz-m:has(> .hb-blk) { grid-column: 1 / -1; } }
/* sources table: the 7 day ROAS column fits at 1440; a cell with no line says so */
.hm-src-desk .tbl.grid { min-width: 0; }
.hm-src-desk .hm-share { grid-template-columns: auto 28px; }
.hm-src-desk .hm-mb { width: 40px; }
.hm-nod { color: var(--muted); }
.hm-src-desk .tbl th, .hm-src-desk .tbl td { padding: 0 8px; }
.hm-src-desk .tbl .stick { padding-left: var(--sp-5); }
.hm-src-desk .hm-roas { gap: 4px; }
/* a tile made Large or Wide: the same trend as a full chart (axes, the compare dashed, hover) */

/* review.json decisions (2026-11-29) */
/* Ad spend: the ranked list and its total */
.hm-sp-tot { display: flex; justify-content: space-between; align-items: baseline; padding-top: var(--sp-2); margin-top: var(--sp-2); box-shadow: inset 0 1px 0 var(--line); font-size: var(--fs-13); }
.hm-sp-tot span { color: var(--muted); }
.hm-sp-tot b { font-weight: 600; }
/* Changes: a log table; a row opens the side sheet */
.hm-chtbl tbody tr { cursor: pointer; }
.hm-chtbl tbody tr:focus-visible { outline: none; box-shadow: var(--focus); }
@media (hover: hover) { .hm-chtbl tbody tr:hover { background: var(--surface-2); } }
.hm-chtbl .hm-ch-t { white-space: nowrap; }
.hm-chtbl .hm-ch-who { color: var(--ink-2); font-size: var(--fs-12); min-width: 90px; }
.hm-chtbl .hm-ch-what { min-width: 200px; white-space: normal; }
.hm-ch-wi { display: inline-flex; gap: 6px; align-items: flex-start; }
.hm-ch-wi svg { flex: none; margin-top: 2px; }
.hm-chtbl .hm-ch-on { color: var(--muted); font-size: var(--fs-12); white-space: normal; min-width: 110px; }
.hm-chtbl tr.meta td { color: var(--muted); }
.hm-chs { display: grid; gap: var(--sp-4); }
.hm-chs dl { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: var(--sp-2) var(--sp-3); margin: 0; font-size: var(--fs-13); }
.hm-chs dt { color: var(--muted); }
.hm-chs dd { margin: 0; overflow-wrap: anywhere; }
.hm-chs .hm-undo { justify-self: start; }
.hm-chr { display: grid; gap: var(--sp-2); padding-top: var(--sp-3); border-top: 1px solid var(--line); }
.hm-chr h3 { margin: 0; font-size: var(--fs-13); font-weight: 600; }
.hm-chr-s { margin: 0; font-size: var(--fs-12); }
.hm-chr-t th, .hm-chr-t td { text-align: right; font-variant-numeric: tabular-nums; }
.hm-chr-t th:first-child { text-align: left; font-weight: 400; color: var(--muted); }
/* Coming up: day ruler, phases (orange outline), scheduled changes, dashed today line */
.hm-tl { position: relative; display: grid; gap: var(--sp-2); }
.hm-tl-ruler, .hm-tl-body { position: relative; margin-left: 0; }
.hm-tl-ruler { height: 30px; box-shadow: inset 0 -1px 0 var(--line); }
.hm-tl-day { position: absolute; top: 0; display: grid; justify-items: center; line-height: 1.1; }
.hm-tl-day small { font-size: 10px; color: var(--muted); }
.hm-tl-day b { font-size: 12px; font-weight: 500; font-variant-numeric: tabular-nums; }
.hm-tl-day.now b { color: var(--brand-ink); font-weight: 700; }
.hm-tl-body { display: grid; gap: var(--sp-3); padding-top: 2px; }
.hm-tl-today { position: absolute; top: -32px; bottom: 0; width: 0; border-left: 1.5px dashed var(--ink-2); z-index: 2; pointer-events: none; }
.hm-tl-lane { display: grid; gap: 4px; }
.hm-tl-lt { font-size: 11px; color: var(--muted); padding-left: 6px; }
.hm-tl-rows { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
.hm-tl-row { position: relative; height: 24px; border-radius: 6px; }
.hm-tl-row:focus-visible { outline: none; box-shadow: var(--focus); }
.hm-tl-bar { position: absolute; top: 3px; bottom: 3px; border-radius: var(--bar-r); }
.hm-tl-bar.phase { background: linear-gradient(180deg, var(--data-hi), var(--data-lo)); opacity: .9; }
.hm-tl-bar.phase.past { opacity: .35; }
.hm-tl-bar.change { background: var(--ink-2); border-radius: 50%; top: 7px; bottom: auto; height: 10px; width: 10px !important; margin-left: -5px; }
.hm-tl-name { position: absolute; top: 0; line-height: 24px; font-size: var(--fs-12); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--ink); }
.hm-tl-name.out { max-width: none; }
/* v7 change log (blocks7 era): a list, not a table */
.hm-chlog { list-style: none; margin: 0; padding: 0; display: grid; }
.hm-chlog > li { display: grid; grid-template-columns: 124px minmax(0, 1fr); gap: var(--sp-3); align-items: baseline; padding: 10px var(--sp-2); border-radius: var(--r-chip); cursor: pointer; box-shadow: inset 0 -1px 0 var(--line); outline: none; transition: background-color 120ms ease; }
.hm-chlog > li:last-child { box-shadow: none; }
@media (hover: hover) and (pointer: fine) { .hm-chlog > li:hover { background: var(--line); } }
.hm-chlog > li:focus-visible { box-shadow: var(--focus); }
.hm-chlog > li.meta { color: var(--muted); }
.hm-chlog-t { font-size: var(--fs-12); color: var(--muted); font-variant-numeric: tabular-nums; white-space: nowrap; }
.hm-chlog-w { display: grid; gap: 2px; min-width: 0; }
.hm-chlog-w b { font-weight: 500; font-size: var(--fs-13); display: inline-flex; gap: 6px; align-items: center; }
.hm-chlog-w small { font-size: var(--fs-12); color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
`;
