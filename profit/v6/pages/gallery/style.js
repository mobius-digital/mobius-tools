/* #/gallery styles. Reads tokens.css only. Gallery-local chart parts (parts.js) carry their look here until the
   foundation moves them into kit/kit.css. */
export const GALLERY_CSS = `
.gx { display: flex; flex-direction: column; gap: var(--sp-8); width: 100%; min-width: 0; grid-column: 1 / -1; }
.gx-head { display: flex; flex-direction: column; gap: var(--sp-3); }
.gx-lead { margin: 0; color: var(--ink-2); font-size: var(--fs-14); line-height: var(--lh-14); }
.gx-nav { position: sticky; top: calc(var(--top-h) + 4px); z-index: 4; display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; padding: 6px; margin: 0 -6px; border-radius: var(--r-pill); background: var(--glass); backdrop-filter: blur(10px); }
.gx-nav::-webkit-scrollbar { display: none; }
.gx-nav a { flex: none; height: 32px; display: inline-flex; align-items: center; padding: 0 14px; border-radius: var(--r-pill); font-size: var(--fs-13); color: var(--ink-2); text-decoration: none; background: var(--surface); box-shadow: var(--sh-1); }
@media (hover: hover) { .gx-nav a:hover { color: var(--ink); background: var(--selected); } }
.gx-nav a:focus-visible { box-shadow: var(--focus); outline: none; }
.gx-group { display: flex; flex-direction: column; gap: var(--sp-4); scroll-margin-top: calc(var(--top-h) + 64px); min-width: 0; }
.gx-gh { margin: 0; font-family: var(--display); font-size: var(--fs-24); line-height: var(--lh-24); font-weight: 600; letter-spacing: -0.01em; }
.gx-gh::before { content: ''; display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 10px; background: var(--grad); vertical-align: middle; box-shadow: 0 0 12px rgba(255,100,20,.5); }
.gx-sub { margin: var(--sp-2) 0 0; font-size: var(--fs-16); font-weight: 600; color: var(--ink-2); }
.gx-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sp-4); align-items: start; min-width: 0; }
.gx-item { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.gx-item.wide { grid-column: 1 / -1; }
@media (max-width: 1100px) { .gx-grid { grid-template-columns: minmax(0, 1fr); } }
.gx-cap { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; margin: 0 4px; font-size: var(--fs-12); line-height: var(--lh-12); color: var(--muted); }
.gx-cap .gx-on { color: var(--ink-2); font-weight: 500; }
.gx-sep { color: var(--faint); }
.gx-tag { display: inline-flex; align-items: center; height: 20px; padding: 0 8px; border-radius: var(--r-pill); font-size: var(--fs-11); font-weight: 600; letter-spacing: .02em; color: var(--ink-2); background: var(--surface-3); }
.gx-tag.real { color: var(--on-brand); background: var(--grad); }
.gx-tools { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-2); margin-bottom: var(--sp-3); }
.gx-tl { font-size: var(--fs-12); color: var(--muted); }
.gx-pad { padding: 0 var(--sp-6) var(--sp-3); }
@media (max-width: 767px) { .gx-pad { padding: 0 var(--sp-4) var(--sp-3); } }
.gx-bul { max-width: 460px; }
.gx-stack { display: flex; flex-direction: column; gap: var(--sp-4); }

/* hero and tiles */
.gx-hero { display: flex; flex-direction: column; gap: var(--sp-3); min-width: 0; }
.gx-hero-n { display: flex; align-items: baseline; flex-wrap: wrap; gap: var(--sp-3); }
.gx-tiles { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: var(--sp-3); }
@media (max-width: 1280px) { .gx-tiles { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 600px) { .gx-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.gx-tile, .gx-kpi { display: flex; flex-direction: column; gap: 6px; min-width: 0; padding: var(--sp-3); border-radius: 14px; background: var(--surface-2); box-shadow: inset 0 0 0 1px var(--line); }
.gx-tv { display: flex; align-items: baseline; flex-wrap: wrap; gap: 6px; }
.gx-kpis { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: var(--sp-3); }
@media (max-width: 1100px) { .gx-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.gx-wall { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--sp-3); }
@media (max-width: 1100px) { .gx-wall { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.gx-rc { display: inline-flex; align-items: center; gap: 8px; justify-content: flex-end; }

/* parts.js marks */
.gx-ch svg { display: block; width: 100%; height: auto; overflow: visible; }
.gx-bar { fill: color-mix(in srgb, var(--ember-500) 78%, var(--ink)); opacity: .85; }
.gx-bar.gx-on, .gx-col.gx-on .gx-seg, g.gx-on .gx-seg { filter: brightness(1.12); }
.gx-bar.gx-on { opacity: 1; }
.gx-seg { fill: var(--surface-3); }
.gx-seg.s0, .gx-sw.s0 { fill: var(--ember-500); background: var(--ember-500); }
.gx-seg.s1, .gx-sw.s1 { fill: var(--ember-300); background: var(--ember-300); }
.gx-seg.s2, .gx-sw.s2 { fill: var(--slate); background: var(--slate); }
.gx-seg.s3, .gx-sw.s3 { fill: color-mix(in srgb, var(--ink) 40%, var(--surface)); background: color-mix(in srgb, var(--ink) 40%, var(--surface)); }
.gx-seg.neg, .gx-sw.neg { fill: var(--bad); background: var(--bad); opacity: .8; }
.gx-seg.e1, .gx-sw.e1 { fill: var(--src-email); background: var(--src-email); }
.gx-seg.e2, .gx-sw.e2 { fill: color-mix(in srgb, var(--src-email) 50%, var(--surface)); background: color-mix(in srgb, var(--src-email) 50%, var(--surface)); }
.gx-seg.both, .gx-sw.both { fill: var(--src-other); background: repeating-linear-gradient(45deg, var(--src-other) 0 3px, transparent 3px 6px); }
.gx-seg.g0, .gx-sw.g0 { fill: var(--src-google); background: var(--src-google); }
.gx-seg.g1, .gx-sw.g1 { fill: color-mix(in srgb, var(--src-google) 75%, var(--surface)); background: color-mix(in srgb, var(--src-google) 75%, var(--surface)); }
.gx-seg.g2, .gx-sw.g2 { fill: color-mix(in srgb, var(--src-google) 55%, var(--surface)); background: color-mix(in srgb, var(--src-google) 55%, var(--surface)); }
.gx-seg.g3, .gx-sw.g3 { fill: color-mix(in srgb, var(--src-google) 38%, var(--surface)); background: color-mix(in srgb, var(--src-google) 38%, var(--surface)); }
.gx-seg.g4, .gx-sw.g4 { fill: var(--slate); background: var(--slate); }
.gx-seg.g5, .gx-sw.g5 { fill: var(--src-other); background: var(--src-other); }
.gx-hit { fill: transparent; }
g.gx-on .gx-hit { fill: var(--row-hover); opacity: .5; }
.gx-net { fill: none; stroke: var(--ink-2); stroke-width: 1.6; stroke-linejoin: round; }
.gx-lab { font-size: 12px; fill: var(--ink-2); font-family: var(--sans); }
.gx-lab.b, .gx-val.b { font-weight: 600; fill: var(--ink); }
.gx-val { font-size: 12px; fill: var(--ink-2); font-family: var(--sans); font-variant-numeric: tabular-nums; }
.gx-db { stroke: var(--line-strong); stroke-width: 3; stroke-linecap: round; }
.gx-dot.a { fill: var(--surface); stroke: var(--ch-ghost); stroke-width: 2; }
.gx-dot.b { fill: var(--ember-500); }
.lg-sw.gx-dsw.a { background: var(--surface); box-shadow: inset 0 0 0 2px var(--ch-ghost); }
.lg-sw.gx-dsw.b { background: var(--ember-500); }
.gx-lane { fill: color-mix(in srgb, var(--ember-500) 22%, var(--surface-2)); stroke: var(--ember-500); stroke-width: 1; }
g.gx-on .gx-lane { fill: color-mix(in srgb, var(--ember-500) 40%, var(--surface-2)); }
.gx-late { fill: none; stroke: var(--bad); stroke-dasharray: 3 3; }
.gx-lt { font-size: 11px; fill: var(--ink); font-family: var(--sans); pointer-events: none; }
.gx-micro { max-width: 160px; }
.gx-mrows { display: flex; flex-direction: column; gap: 6px; }
.gx-mrow { display: grid; grid-template-columns: minmax(0, 1fr) 160px; align-items: center; gap: var(--sp-3); font-size: var(--fs-13); }

/* histograms side by side */
.gx-hists { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--sp-4); }
@media (max-width: 1100px) { .gx-hists { grid-template-columns: minmax(0, 1fr); } }
.gx-hist p { margin: 0 0 6px; }

/* ranked bars */
.gx-rank { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.gx-rank li { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(60px, 1fr) auto; align-items: center; gap: var(--sp-3); min-height: 36px; padding: 2px 6px; border-radius: 8px; outline: none; }
.gx-rank li:focus-visible { box-shadow: var(--focus); }
@media (hover: hover) { .gx-rank li:hover { background: var(--row-hover); } }
.gx-rk-n { display: flex; align-items: center; gap: 8px; min-width: 0; font-size: var(--fs-13); }
.gx-nm { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gx-th { flex: none; width: 28px; height: 28px; border-radius: 6px; object-fit: cover; background: var(--surface-3); }
.gx-chain { display: inline-flex; align-items: center; gap: 4px; flex-wrap: wrap; }
.gx-chain .src-logo { flex: none; }
.gx-cn { font-size: var(--fs-12); color: var(--ink-2); }
.gx-arr { color: var(--faint); }
.gx-rk-bar { position: relative; height: 10px; border-radius: 5px; background: var(--surface-3); }
.gx-rk-bar b { position: absolute; inset: 0 auto 0 0; border-radius: 5px; background: var(--grad-h); }
.gx-rk-bar i { position: absolute; top: -3px; bottom: -3px; width: 2px; background: var(--ink-2); }
.gx-rk-v { font-size: var(--fs-13); font-weight: 600; text-align: right; min-width: 56px; }

/* meters */
.gx-meters { display: flex; flex-direction: column; gap: 6px; }
.gx-mt { display: grid; grid-template-columns: 120px minmax(0, 1fr) auto; align-items: center; gap: var(--sp-3); min-height: 36px; padding: 2px 6px; border-radius: 8px; outline: none; font-size: var(--fs-13); }
.gx-mt:focus-visible { box-shadow: var(--focus); }
.gx-mt-l { display: flex; align-items: center; gap: 6px; }
.gx-mt-bar { position: relative; height: 12px; border-radius: 6px; background: var(--surface-3); }
.gx-mt-bar b { position: absolute; inset: 0 auto 0 0; border-radius: 6px; background: var(--grad-h); }
.gx-mt-bar i { position: absolute; top: -4px; bottom: -4px; width: 2px; background: var(--ink); }
.gx-mt-v { font-weight: 600; text-align: right; }
.gx-mt-v small { font-weight: 400; color: var(--muted); font-size: var(--fs-12); }
@media (max-width: 600px) { .gx-mt { grid-template-columns: 80px minmax(0, 1fr); } .gx-mt-v { grid-column: 1 / -1; text-align: left; } }

/* month grid */
.gx-cal { display: flex; flex-direction: column; gap: 4px; }
.gx-cal-h, .gx-cal-b { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
.gx-cal-h span { font-size: var(--fs-11); color: var(--muted); text-align: center; }
.gx-cd { position: relative; height: 56px; border-radius: 8px; background: var(--surface-2); box-shadow: inset 0 0 0 1px var(--line); overflow: hidden; outline: none; }
.gx-cd.nil { background: none; box-shadow: none; }
.gx-cd.sale { box-shadow: inset 0 0 0 1.5px var(--ember-500); }
.gx-cd:focus-visible { box-shadow: var(--focus); }
.gx-cd small { position: absolute; top: 4px; left: 6px; font-size: var(--fs-11); color: var(--muted); z-index: 1; }
.gx-cd i { position: absolute; left: 30%; right: 30%; bottom: 0; border-radius: 3px 3px 0 0; background: var(--grad-bar); opacity: .85; }
.gx-cd em { position: absolute; top: 4px; right: 5px; font-size: 9px; font-style: normal; font-weight: 600; color: var(--brand-ink); z-index: 1; }

/* light and dark panes */
.gx-panes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sp-4); }
@media (max-width: 1100px) { .gx-panes { grid-template-columns: minmax(0, 1fr); } }
.gx-pane { display: flex; flex-direction: column; gap: var(--sp-3); min-width: 0; padding: var(--sp-4); border-radius: calc(var(--r-card) + 6px); background: var(--bg); color: var(--ink); box-shadow: 0 0 0 1px var(--line-strong); }
.gx-pl { margin: 0; font-size: var(--fs-12); font-weight: 600; color: var(--muted); letter-spacing: .04em; text-transform: uppercase; }
.gx-pane.theme-dark .hcbox { --hc-lo: #9A2E04; --hc-hi: #FFA060; }

/* second round (review 2026-11-29) */
.gx-come { font-size: var(--fs-12); color: var(--muted); }
.gx-come summary { cursor: pointer; width: max-content; }
.gx-come ul { margin: 6px 0 0; padding-left: 18px; }
.gx-fig { margin: 0 0 var(--sp-2); font-size: var(--fs-13); color: var(--ink-2); }
.gx-fig b { font-size: var(--fs-16); color: var(--ink); font-variant-numeric: tabular-nums; }
.gx-kpi.nr .bn.none { color: var(--muted); font-size: var(--fs-20); }
.gx-nr, .gx-nrp { font-size: var(--fs-12); color: var(--muted); }
.gx-nrp { margin: var(--sp-3) 0; padding: var(--sp-4); border-radius: 12px; background: var(--surface-2); text-align: center; }
.gx-hb { fill: color-mix(in srgb, var(--ink) 6%, var(--surface)); }
.gx-hl { fill: color-mix(in srgb, var(--ink) 45%, var(--surface)); }
.lg-sw.gx-sw.hatch { background: repeating-linear-gradient(45deg, color-mix(in srgb, var(--ink) 45%, var(--surface)) 0 2.5px, color-mix(in srgb, var(--ink) 6%, var(--surface)) 2.5px 5px); }
.gx-in { font-size: 11px; font-weight: 600; fill: var(--ink); paint-order: stroke; stroke: var(--surface); stroke-width: 3px; stroke-linejoin: round; font-family: var(--sans); pointer-events: none; font-variant-numeric: tabular-nums; }
.gx-in.dk { fill: var(--ink); paint-order: stroke; stroke: var(--surface); stroke-width: 3px; }
.gx-tick line { stroke: var(--ink); stroke-width: 2; }
.gx-tick text, .gx-dropt { font-size: 10.5px; font-weight: 600; fill: var(--ink-2); font-family: var(--sans); }
.gx-drop { stroke: var(--ink); stroke-width: 1.2; stroke-dasharray: 3 3; }
.gx-step { fill: none; stroke: var(--ember-500); stroke-width: 2.2; stroke-linejoin: round; }
.gx-step.thin { stroke-width: 1.2; stroke-dasharray: 3 3; }
.gx-step.other { stroke-dasharray: 2 4; }
.gx-pt { fill: var(--ember-500); stroke: var(--surface); stroke-width: 2; }
.gx-pt.hollow, .gx-mp.hollow { fill: var(--surface); stroke: var(--ember-500); stroke-width: 2; }
.gx-ml { fill: none; stroke: var(--ch-ghost); stroke-width: 1.4; stroke-linejoin: round; }
.gx-ml.on { stroke: var(--ember-500); stroke-width: 2.4; }
.gx-mp { fill: var(--ch-ghost); }
.gx-mp.on { fill: var(--ember-500); }
.gx-mp.hollow:not(.on) { stroke: var(--ch-ghost); }
.gx-end { font-size: 11px; fill: var(--muted); font-family: var(--sans); }
.gx-end.on { fill: var(--ink); font-weight: 600; }
.gx-cost line { stroke: var(--ink-2); stroke-width: 1.4; stroke-dasharray: 6 4; }
.gx-cost text { font-size: 10.5px; font-weight: 600; fill: var(--ink-2); font-family: var(--sans); paint-order: stroke; stroke: var(--surface); stroke-width: 4px; }
.gx-lg-pick { flex-wrap: wrap; }
.gx-lgb { border: 0; background: none; cursor: pointer; padding: 2px 6px; border-radius: var(--r-pill); color: var(--muted); font: inherit; }
.gx-lgb.on { color: var(--ink); font-weight: 600; background: var(--selected); }
.gx-lgb:focus-visible { box-shadow: var(--focus); outline: none; }
.lg-sw.gx-mlsw { background: var(--ch-ghost); height: 3px; }
.lg-sw.gx-mlsw.on { background: var(--ember-500); }
.lg-sw.gx-costsw { height: 0; border-top: 2px dashed var(--ink-2); background: none; }
.lg-sw.gx-stsw { height: 3px; background: var(--ember-500); }
.lg-sw.gx-barsw { width: 3px; height: 14px; background: var(--ink); }
.gx-dot.c { fill: none; stroke: var(--ink-2); stroke-width: 1.8; }
.lg-sw.gx-dsw.c { background: none; box-shadow: inset 0 0 0 2px var(--ink-2); border-radius: 2px; }
.gx-ph.p0 { fill: color-mix(in srgb, var(--ember-500) 22%, var(--surface-2)); }
.gx-ph.p1 { fill: color-mix(in srgb, var(--ember-500) 40%, var(--surface-2)); }
.gx-ph.p2 { fill: color-mix(in srgb, var(--slate) 30%, var(--surface-2)); }
/* the cohort grid (own cost per row) */
.gx-gt .gx-gc { min-width: 56px; height: 30px; padding: 0 8px; text-align: center; border-radius: 6px; color: var(--ink); background: color-mix(in srgb, var(--ember-500) calc(var(--a) * 85%), var(--surface-2)); outline: none; }
.gx-gt .gx-gc.hot { color: #1A0D04; font-weight: 600; }
.gx-gt.money .gx-gc.under { background: color-mix(in srgb, var(--ink) 9%, var(--surface-2)); color: var(--ink-2); }
.gx-gt .gx-gc.pay { box-shadow: inset 0 0 0 2px var(--ink); font-weight: 700; }
.gx-gt .gx-gc.nil { background: none; }
.gx-gt .gx-gc:focus-visible { box-shadow: var(--focus); }
.gx-gt .gx-cc { color: var(--ink-2); text-align: right; padding: 0 8px; font-size: var(--fs-12); }
/* kit marks inside the gallery: the lowest heat step still tinted, flow bands visible in light (to move into kit.css) */
.gx .hx-c { background: color-mix(in srgb, var(--ember-500) calc(14% + var(--a) * 72%), var(--surface-2)); }
.gx .fl-l { fill: color-mix(in srgb, var(--ember-500) 80%, var(--ink)); opacity: .26; }
.gx .fl-svg.focus .fl-l { opacity: .1; }
.gx .fl-l.on, .gx .fl-svg.focus .fl-l.on { opacity: .55; }
/* creator squares */
.gx-sq { display: flex; flex-direction: column; gap: 6px; }
.gx-sqr { display: grid; grid-template-columns: 110px auto 1fr; align-items: center; gap: var(--sp-3); min-height: 32px; padding: 2px 6px; border-radius: 8px; outline: none; font-size: var(--fs-13); }
.gx-sqr:focus-visible { box-shadow: var(--focus); }
.gx-sqs { display: inline-flex; gap: 4px; }
.gx-sqs i { width: 16px; height: 16px; border-radius: 4px; box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--ink) 30%, var(--surface)); }
.gx-sqs i.on { background: var(--grad); box-shadow: none; }
.gx-sqs i.wait { background: repeating-linear-gradient(45deg, color-mix(in srgb, var(--ink) 45%, var(--surface)) 0 2.5px, transparent 2.5px 5px); }
.gx-sqs i.bar { margin-left: 10px; }
.gx-sqv { font-weight: 600; }
/* first product table */
.gx-ptbl { display: flex; flex-direction: column; gap: 4px; font-size: var(--fs-13); }
.gx-pr { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(90px, 1fr) 90px minmax(0, 2fr); align-items: center; gap: var(--sp-3); min-height: 40px; padding: 2px 6px; border-radius: 8px; }
.gx-phd { min-height: 24px; font-size: var(--fs-11); color: var(--muted); }
.gx-pn { display: flex; align-items: center; gap: 8px; min-width: 0; }
.gx-pn > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gx-chips { display: flex; flex-wrap: wrap; gap: 4px; }
.gx-chip { display: inline-flex; align-items: center; gap: 4px; height: 26px; padding: 0 8px 0 3px; border-radius: var(--r-pill); background: var(--surface-2); box-shadow: inset 0 0 0 1px var(--line); font-size: var(--fs-12); white-space: nowrap; }
.gx-chip img { width: 20px; height: 20px; border-radius: 50%; object-fit: cover; }
@media (max-width: 600px) { .gx-pr { grid-template-columns: minmax(0, 1fr) 80px; } .gx-pr > :nth-child(3) { display: none; } .gx-pr > :nth-child(4) { grid-column: 1 / -1; } .gx-phd > :nth-child(4) { display: none; } }
.gx-rk-v small { font-weight: 400; color: var(--muted); font-size: var(--fs-12); }
.gx .flbox, .gx .fl-body { min-width: 0; max-width: 100%; }
.gx .fl-tbl { max-width: 100%; overflow-x: auto; }
.gx-tcap { display: block; font-size: var(--fs-11); color: var(--muted); line-height: 1.35; }
`;
