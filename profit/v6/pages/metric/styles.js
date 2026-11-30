/* The metric panel's own rules (Ember Night, the precise side: hairlines, quiet type, dense rows, orange only to
   point). Added once with addStyles; every color is a token from tokens.css so light and dark both work. */

export const CSS = `
.mx { display: flex; flex-direction: column; gap: 0; }
.mx-top { padding: 0; }
.mx-tabbar { position: sticky; top: calc(-1 * var(--sp-4)); z-index: 3; background: var(--surface); margin: var(--sp-3) calc(-1 * var(--sp-5)) 0; padding: 0 var(--sp-5); box-shadow: inset 0 -1px 0 var(--line); }
.mx-hd { display: grid; grid-template-columns: 1fr auto; gap: 2px var(--sp-4); align-items: end; }
.mx-def { grid-column: 1 / -1; display: flex; align-items: center; gap: 6px; font-size: var(--fs-12); color: var(--muted); min-width: 0; }
.mx-def svg { flex: none; }
.mx-def span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mx-val { display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px var(--sp-3); min-width: 0; }
.mx-was { font-size: var(--fs-13); color: var(--muted); }
.mx-was b { color: var(--ink-2); font-weight: 600; }
.mx-asof { text-align: right; font-size: var(--fs-12); color: var(--muted); white-space: nowrap; padding-bottom: 6px; }
.mx-asof.stale { color: var(--warn); }
.mx-state { grid-column: 1 / -1; margin-top: 4px; display: flex; align-items: flex-start; gap: 6px; font-size: var(--fs-12); color: var(--ink-2); background: var(--warn-bg); border-radius: var(--r-chip); padding: 5px 8px; }
.mx-state.err { background: var(--bad-bg); }
.mx-state i { width: 6px; height: 6px; border-radius: 50%; background: var(--warn-dot); margin-top: 5px; flex: none; }
.mx-goalrow { grid-column: 1 / -1; display: grid; grid-template-columns: minmax(0, 360px) 1fr; gap: var(--sp-4); align-items: center; margin-top: 2px; }
.mx-goalrow .bul { width: 100%; height: auto; display: block; }
.mx-goaltxt { font-size: var(--fs-12); color: var(--ink-2); }
.mx-goaltxt small { display: block; color: var(--muted); font-size: var(--fs-11); margin-top: 2px; }
.mx-nogoal { grid-column: 1 / -1; font-size: var(--fs-12); color: var(--muted); margin-top: 4px; }
.mx-frac { grid-column: 1 / -1; display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin-top: var(--sp-2); font-size: var(--fs-12); color: var(--muted); }
.mx-part { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px; border-radius: var(--r-ctl); border: 0; background: var(--surface-2); color: var(--ink-2); font-size: var(--fs-12); box-shadow: inset 0 0 0 1px var(--line); }
.mx-part b { color: var(--ink); font-weight: 600; font-variant-numeric: tabular-nums; }
button.mx-part:hover { box-shadow: inset 0 0 0 1px var(--ember-500); }
button.mx-part:focus-visible { box-shadow: var(--focus); outline: none; }
.mx-op { font-weight: 600; color: var(--muted); }
.mx-ctl { display: flex; flex-wrap: wrap; gap: var(--sp-2); align-items: center; margin-top: var(--sp-3); }
.mx-win { display: inline-flex; align-items: center; gap: 6px; height: var(--ctl-sm); padding: 0 10px; border-radius: var(--r-ctl); background: var(--surface-2); color: var(--ink-2); font-size: var(--fs-12); box-shadow: inset 0 0 0 1px var(--line); }
.mx-win b { color: var(--ink); font-weight: 600; }
.mx-ctl .sel { height: var(--ctl-sm); font-size: var(--fs-12); }
.mx-tabs { display: flex; gap: var(--sp-1); overflow-x: auto; scrollbar-width: none; }
.mx-tabs button { position: relative; height: 38px; padding: 0 var(--sp-3); border: 0; background: none; color: var(--muted); font-weight: 500; font-size: var(--fs-13); white-space: nowrap; }
.mx-tabs button:hover { color: var(--ink); }
.mx-tabs button[aria-selected="true"] { color: var(--ink); font-weight: 600; }
.mx-tabs { position: relative; }
.mx-ind { position: absolute; left: 0; bottom: 0; height: 2px; width: 0; border-radius: 2px; background: var(--grad-h); transform-origin: left; pointer-events: none; }
.mx-ind[data-on] { transition: transform 180ms cubic-bezier(.22,1,.36,1), width 180ms cubic-bezier(.22,1,.36,1); }
@media (prefers-reduced-motion: reduce) { .mx-ind[data-on] { transition: none; } }
.mx-tabs button:focus-visible { outline: none; box-shadow: var(--focus); border-radius: var(--r-chip); }
.mx-view { padding-top: var(--sp-4); min-height: 260px; }
.mx-view.dim { opacity: .55; transition: opacity var(--dur-2) var(--ease-out); }
.mx-sec { margin-top: var(--sp-5); }
.mx-sec:first-child { margin-top: 0; }
.mx-h3 { display: flex; align-items: baseline; justify-content: space-between; gap: var(--sp-3); font-size: var(--fs-13); font-weight: 600; color: var(--ink); margin-bottom: var(--sp-2); }
.mx-h3 small { font-weight: 400; color: var(--muted); font-size: var(--fs-12); }
.mx-legend { display: flex; flex-wrap: wrap; gap: 4px var(--sp-4); font-size: var(--fs-12); color: var(--muted); margin-bottom: 6px; }
.mx-legend i { display: inline-block; width: 10px; height: 10px; border-radius: var(--bar-r); vertical-align: -1px; margin-right: 6px; }
.mx-legend .sw-b { background: linear-gradient(180deg, var(--data-hi), var(--data-lo)); }
.mx-legend .sw-o { height: 0; width: 16px; border-top: 1.6px dashed var(--ch-step); border-radius: 0; vertical-align: 3px; }   /* the compare period: the dashed step line (note 3) */
.mx-legend .sw-g { height: 0; border-top: 1.5px dashed var(--ch-goal); border-radius: 0; width: 14px; vertical-align: 3px; }
.mx-legend .sw-c { border-radius: 50%; background: var(--ink-2); width: 8px; height: 8px; }
.mx-legend .sw-h { background: repeating-linear-gradient(45deg, var(--data-2) 0 2.4px, transparent 2.4px 6px); box-shadow: inset 0 0 0 1px var(--data-2); }
.mx-bars { width: 100%; height: auto; display: block; overflow: visible; }
/* bars: the kit's one bar (kit/bar.js, svg .bk-data / .bk-cmp / .bk-wait in kit.css); nothing here repaints them */
.mx-bars .mx-dl { fill: var(--muted); font-size: 10px; }
.mx-bars .mx-dl.now { fill: var(--ch-now); font-weight: 600; }
.mx-bars .mx-b.on { opacity: 1; stroke: var(--ink); stroke-width: 1.5; }
.mx-bars .mx-wknd { fill: var(--ink); opacity: .035; }
.mx-bars .mx-goal line { stroke: var(--ch-goal); stroke-width: 1.4; stroke-dasharray: 5 4; }
.mx-bars .mx-goal text { fill: var(--ch-goal); font-size: 11px; font-weight: 600; }
.mx-bars .mx-be line { stroke: var(--ch-be); stroke-width: 1.4; stroke-dasharray: 2 4; }
.mx-bars .mx-be text { fill: var(--ch-be); font-size: 11px; font-weight: 600; }
.mx-bars .mx-gt { paint-order: stroke; stroke: var(--surface); stroke-width: 4px; stroke-linejoin: round; font-family: var(--sans); }
.mx-legend .sw-be { height: 0; border-top: 1.5px dashed var(--ch-be); border-radius: 0; width: 14px; vertical-align: 3px; }
.mx-barhd { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px var(--sp-3); margin-bottom: 6px; padding-right: 118px; min-height: 28px; }
.mx-barhd .mx-legend { margin-bottom: 0; }
.mx-val .bn { line-height: 1.05; }
.mx-bars .mx-lbl { fill: var(--ink-2); font-size: 10.5px; font-weight: 600; font-variant-numeric: tabular-nums; paint-order: stroke; stroke: var(--surface); stroke-width: 3px; stroke-linejoin: round; }
.mx-bars .mx-last { fill: var(--ch-now); font-weight: 600; }
.mx-bars .mx-lane { fill: var(--surface-2); }
.mx-bars .mx-chg rect { fill: var(--ink-2); }
.mx-bars .mx-chg text { fill: var(--surface); font-size: 11px; font-weight: 700; font-family: var(--sans); }
.mx-bars .mx-cur { stroke: var(--line-strong); opacity: 0; }
.mx-tchg { flex-direction: column; align-items: flex-start !important; gap: 2px; }
.mx-chart { position: relative; }
.mx-parts { display: grid; gap: var(--sp-2); margin-top: var(--sp-3); }
.mx-prow { display: grid; grid-template-columns: 150px 1fr; gap: var(--sp-3); align-items: center; }
.mx-prow .pl { font-size: var(--fs-12); color: var(--muted); display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.mx-prow .pl b { color: var(--ink); font-size: var(--fs-13); font-variant-numeric: tabular-nums; }
.mx-prow .pl span { display: flex; align-items: center; gap: 5px; }
.mx-note { font-size: var(--fs-12); color: var(--muted); margin-top: var(--sp-2); }
.mx-note b { color: var(--ink-2); font-weight: 600; }
.mx-tw { width: 100%; overflow-x: auto; overscroll-behavior-x: contain; border-radius: var(--r-chip); }
.mx-t { width: 100%; border-collapse: collapse; font-size: var(--fs-12); font-variant-numeric: tabular-nums; }
.mx-t th { text-align: right; font-weight: 500; color: var(--muted); font-size: var(--fs-11); padding: 6px 8px; box-shadow: inset 0 -1px 0 var(--line); white-space: nowrap; position: sticky; top: 0; background: var(--surface); }
.mx-t th:first-child, .mx-t td:first-child { text-align: left; }
.mx-t td { padding: 0 8px; height: 32px; text-align: right; color: var(--ink-2); box-shadow: inset 0 -1px 0 var(--line); white-space: nowrap; }
.mx-t td.nm { color: var(--ink); max-width: 300px; white-space: normal; line-height: 15px; padding-top: 5px; padding-bottom: 5px; }
.mx-t td.nm .in { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; }
.mx-t td.nm .in > span { overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow-wrap: anywhere; }
.mx-t td.nm small { display: block; color: var(--muted); font-size: var(--fs-11); line-height: 13px; overflow: hidden; text-overflow: ellipsis; }
.mx-t tr.lv1 td.nm { padding-left: 28px; color: var(--ink-2); }
.mx-t tr.lv2 td.nm { padding-left: 44px; color: var(--ink-2); }
.mx-t tfoot td { font-weight: 600; color: var(--ink); box-shadow: inset 0 1px 0 var(--line-strong); height: 36px; }
.mx-t tfoot .ok { color: var(--good); font-weight: 500; font-size: var(--fs-11); margin-left: 6px; }
.mx-t tfoot .off { color: var(--warn); font-weight: 500; font-size: var(--fs-11); margin-left: 6px; }
.mx-t td.mono { font-family: var(--mono); font-size: var(--fs-11); }
.mx-t .tg { display: inline-flex; align-items: center; justify-content: center; width: 18px; height: 18px; border: 0; background: none; color: var(--muted); border-radius: 4px; margin-left: -4px; }
.mx-t .tg svg { width: 12px; height: 12px; transition: transform var(--dur-1) var(--ease-out); }
.mx-t .tg[aria-expanded="true"] svg { transform: rotate(90deg); }
.mx-t .tg:hover { color: var(--ink); background: var(--row-hover); }
.mx-share { display: inline-block; width: 64px; vertical-align: middle; }
.mx-gap { display: inline-grid; grid-template-columns: 40px 40px; width: 80px; height: 8px; vertical-align: middle; position: relative; }
.mx-gap::after { content: ''; position: absolute; left: 40px; top: -3px; bottom: -3px; width: 1px; background: var(--line-strong); }
/* change bars: the data orange both ways (rule 3: red and green only on the change words and chips) */
.mx-gap i { display: block; height: 8px; border-radius: var(--bar-r); background: linear-gradient(180deg, var(--data-hi), var(--data-lo)); }
.mx-gap .l { justify-self: end; } .mx-gap .r { justify-self: start; }
.mx-chgv { display: inline-block; min-width: 62px; }
.mx-up { color: var(--good); } .mx-down { color: var(--bad); }
/* a goal miss in a table cell: the number stays ink, the status word says it (rule 3: red only on status words) */
.mx-under { margin-left: 6px; font-size: var(--fs-11); font-weight: 600; color: var(--bad); }
.mx-chip { display: inline-flex; align-items: center; height: 18px; padding: 0 6px; border-radius: var(--r-chip); font-size: var(--fs-11); font-weight: 600; background: var(--surface-2); color: var(--ink-2); box-shadow: inset 0 0 0 1px var(--line); }
.mx-chip.new { color: var(--good); background: var(--good-bg); box-shadow: none; }
.mx-strip { display: grid; grid-template-columns: 1fr 1fr 1.3fr; gap: var(--sp-3); margin-bottom: var(--sp-4); }
.mx-cell { background: var(--surface-2); border-radius: var(--r-chip); padding: var(--sp-3); box-shadow: inset 0 0 0 1px var(--line); min-width: 0; }
.mx-cell .k { font-size: var(--fs-11); color: var(--muted); }
.mx-cell .v { font-family: var(--display); font-size: var(--fs-20); font-weight: 600; color: var(--ink); margin-top: 2px; font-variant-numeric: tabular-nums; }
.mx-cell .s { font-size: var(--fs-11); color: var(--muted); margin-top: 2px; }
/* new (data orange) and returning (light orange, the second part of a stack), with the kit's one gap and radius */
.mx-split2 { display: flex; gap: var(--bar-gap); height: 6px; margin-top: 8px; }
.mx-split2 i { display: block; min-width: 2px; border-radius: var(--bar-r); }
.mx-split2 i:first-child { background: linear-gradient(180deg, var(--data-hi), var(--data-lo)); } .mx-split2 i:last-child { background: var(--data-2); }
.mx-hist { display: flex; align-items: flex-end; gap: 4px; height: 40px; margin-top: 6px; }
.mx-hist div { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 3px; min-width: 0; }
.mx-hist i { display: block; width: 100%; background: linear-gradient(180deg, var(--data-hi), var(--data-lo)); border-radius: var(--bar-r) var(--bar-r) 0 0; min-height: 1px; }
.mx-hist span { font-size: 9.5px; color: var(--muted); white-space: nowrap; }
.mx-wf { position: relative; display: inline-block; width: 90px; height: 10px; vertical-align: middle; }
/* waterfall: what adds is the data orange, what takes away (discounts, returns) light orange, the total orange */
.mx-wf i { position: absolute; top: 0; height: 10px; border-radius: var(--bar-r); background: linear-gradient(180deg, var(--data-hi), var(--data-lo)); }
.mx-wf i.neg { background: var(--data-2); }
.mx-wf i.tot { background: linear-gradient(180deg, var(--data-hi), var(--data-lo)); }
.mx-tbar { display: flex; align-items: center; gap: var(--sp-2); flex-wrap: wrap; margin-bottom: var(--sp-3); }
.mx-tbar .sp { flex: 1; }
.mx-tbar .sel { height: var(--ctl-sm); font-size: var(--fs-12); }
.mx-foot { margin-top: var(--sp-6); padding-top: var(--sp-3); box-shadow: inset 0 1px 0 var(--line); display: flex; flex-direction: column; gap: var(--sp-3); }
.mx-src { display: flex; flex-wrap: wrap; align-items: center; gap: 6px var(--sp-3); font-size: var(--fs-12); color: var(--muted); }
.mx-src .who { display: inline-flex; align-items: center; gap: 6px; color: var(--ink-2); }
.mx-acts { display: flex; flex-wrap: wrap; gap: var(--sp-2); align-items: center; }
.mx-acts .sp { flex: 1; }
.mx-acts .shr-btn { width: var(--ctl-sm); height: var(--ctl-sm); }
.mx-x2 { display: inline-flex; align-items: center; justify-content: center; }
.mx-empty { padding: var(--sp-6) 0; text-align: center; color: var(--muted); font-size: var(--fs-13); }
.mx-sk { display: grid; gap: 8px; }
.mx-sk i { display: block; height: 14px; border-radius: 4px; background: linear-gradient(90deg, var(--sk-a), var(--sk-b), var(--sk-a)); background-size: 200% 100%; animation: mxsk 1.4s linear infinite; }
@keyframes mxsk { to { background-position: -200% 0; } }
@media (prefers-reduced-motion: reduce) { .mx-sk i { animation: none; } }
.mx .notconn { margin-top: var(--sp-3); }
.mp.mx-wide { width: min(1180px, calc(100vw - 72px)) !important; }
.mp-right.mx-panel { transition: transform var(--dur-3) var(--ease-out), width var(--dur-2) var(--ease-out); }
.mx-hrow { display: flex; align-items: center; gap: var(--sp-2); }
/* Ember Night's signature on the panel: a warm top edge and a faint radial glow behind the number */
.mp.mx-panel { isolation: isolate; }
/* the accent sits inside the panel's own rounded corner (Cole 11-30, fix 4): the layer covers the whole panel with the
   panel's radius and paints a 2px strip at its top, so the corner clips it; clip-path holds it on any browser */
.mp.mx-panel::before { content: ''; position: absolute; inset: 0; border-radius: inherit; clip-path: inset(0 round var(--mx-r, 0)); background: var(--grad-h) top left / 100% 2px no-repeat; opacity: .9; z-index: 2; pointer-events: none; }
.mp-right.mx-panel { --mx-r: var(--r-card) 0 0 var(--r-card); }
.mp-bottom.mx-panel { --mx-r: 20px 20px 0 0; }
.mp.mx-panel::after { content: ''; position: absolute; left: -10%; right: 20%; top: -120px; height: 380px; pointer-events: none; z-index: -1; opacity: calc(var(--glow-a) * .55); background: radial-gradient(closest-side, rgba(255,92,10,.34), rgba(255,77,0,.10) 55%, transparent 78%); filter: blur(24px); }
.mp-title:focus { outline: none; }
.mx-sofar { color: var(--brand-ink); background: var(--ember-50); box-shadow: inset 0 0 0 1px var(--ember-200); }
.mx-thin { gap: 4px; color: var(--ink-2); background: var(--warn-bg); box-shadow: none; }
.mx-thin svg { width: 11px; height: 11px; }
.mx-again { border: 0; background: none; padding: 0; color: var(--brand-ink); font: inherit; font-weight: 600; text-decoration: underline; text-underline-offset: 2px; cursor: pointer; }
.mx-link { color: var(--brand-ink); font-weight: 600; text-decoration: underline; text-underline-offset: 2px; }
.mx-check { color: var(--warn); }
.mx-bul .mx-over { fill: var(--data); } .mx-bul.under .mx-over { fill: none; stroke: var(--data); stroke-width: 1.5; }
.mx-bul .mx-overv { fill: var(--ink); font-size: 11px; font-weight: 600; }
.mx-err { padding: var(--sp-6) 0; display: flex; flex-direction: column; align-items: center; gap: var(--sp-2); text-align: center; color: var(--ink-2); font-size: var(--fs-13); }
.mx-err small { color: var(--muted); font-size: var(--fs-12); max-width: 46ch; }
.mx-cot { position: relative; }
.mx-sw { position: absolute; right: 0; top: -30px; display: inline-flex; padding: 2px; gap: 2px; border-radius: var(--r-ctl); background: var(--surface-2); box-shadow: inset 0 0 0 1px var(--line); z-index: 1; }
.mx-sw button { height: 22px; padding: 0 8px; border: 0; border-radius: calc(var(--r-ctl) - 2px); background: none; color: var(--muted); font-size: var(--fs-11); font-weight: 500; cursor: pointer; }
.mx-sw button[aria-pressed="true"] { background: var(--surface); color: var(--ink); box-shadow: var(--sh-1); }
.mx-sw button:focus-visible { outline: none; box-shadow: var(--focus); }
.mx-sec > .mx-legend { padding-right: 120px; min-height: 22px; }
.mx-h3x { margin-bottom: 0; }
.mx-gaprow td { color: var(--ink-2); }
.mx-gaprow.warn td.nm .in > span:last-child { color: var(--warn); font-weight: 600; }
.mx-gaprow .tg svg, .mx-t tfoot .off svg { width: 12px; height: 12px; vertical-align: -2px; }
.mx-why { border: 0; background: none; padding: 0; margin-left: 4px; color: var(--brand-ink); font: inherit; font-weight: 600; text-decoration: underline; text-underline-offset: 2px; cursor: pointer; }
.mx-gapsm { color: var(--muted); font-weight: 500; font-size: var(--fs-11); margin-left: 6px; }
.mx-whytxt { color: var(--ink-2); }
.mx-old { color: var(--muted); }
.mx-state .mx-again { margin-left: auto; flex: none; }
/* review round 2 */
.mx-stick .mx-t td:first-child, .mx-stick .mx-t th:first-child { position: sticky; left: 0; z-index: 1; background: var(--surface); }
.mx-stick .mx-t th:first-child { z-index: 2; }
.mx-stick.mx-scrolled .mx-t td:first-child, .mx-stick.mx-scrolled .mx-t th:first-child { box-shadow: inset 0 -1px 0 var(--line), 6px 0 8px -6px rgba(0,0,0,.35); }
.mx-stick .mx-t tfoot td:first-child { background: var(--surface); }
.mx-nosale { margin-left: 6px; height: 16px; color: var(--bad); background: var(--bad-bg); box-shadow: none; flex: none; white-space: nowrap; display: inline-flex !important; }
.mx-totnote { display: block; font-weight: 500; color: var(--muted); font-size: var(--fs-11); }
.mx-bars .mx-pill { fill: var(--surface); stroke-width: 1; opacity: .96; }
.mx-bars .mx-goal .mx-pill { stroke: var(--ch-goal); } .mx-bars .mx-be .mx-pill { stroke: var(--ch-be); }
.mx-bars .mx-cl { fill: none; stroke: var(--ch-step); stroke-width: 1.6; stroke-dasharray: 5 3; }
.mx-legend .sw-l { height: 0; border-top: 1.6px dashed var(--ch-step); border-radius: 0; width: 16px; vertical-align: 3px; }
.mx-src-chip { margin-top: 3px; font-weight: 500; color: var(--muted); }
.mx-part-ch { position: relative; border-radius: 4px; }
.mx-part-ch:focus-visible { outline: none; box-shadow: var(--focus); }
.mx-part-ch .chtip { top: -6px; }
.mx-h3s { flex-direction: column; align-items: flex-start; gap: 1px; padding-right: 128px; }
/* .mx-closed bars: the kit bar color */
.mx-closed .hc-now { fill: var(--muted); font-weight: inherit; }
.mx-inc { display: inline-flex; align-items: center; gap: 5px; height: 22px; padding: 0 8px; border-radius: var(--r-chip); background: var(--warn-bg); color: var(--ink-2); font-size: var(--fs-12); font-weight: 600; }
.mx-inc svg { width: 12px; height: 12px; color: var(--warn); }
.mx-inc-lg { height: 30px; font-size: var(--fs-15, 15px); padding: 0 10px; }
.mx-inc-t { color: var(--warn) !important; }
.mx-incv { padding: var(--sp-5) 0; display: flex; flex-direction: column; align-items: flex-start; gap: 6px; font-size: var(--fs-13); color: var(--ink-2); }
.mx-incv p { margin: 0; }
.mx-hist { height: 52px; margin-top: 12px; }
.mx-hist b { font-size: 10px; font-weight: 600; color: var(--ink-2); font-variant-numeric: tabular-nums; }
.mx-hist div { border-radius: 3px; cursor: default; }
.mx-hist div:focus-visible { outline: none; box-shadow: var(--focus); }
.mx-hist div:hover i { opacity: 1; }
@media (max-width: 767px) {
  .mx-ctl { flex-wrap: wrap; }
  .mx-ctl::-webkit-scrollbar { display: none; }
  .mx-ctl > * { flex: none; }
  .mx-ctl .sel, .mx-ctl .mx-win { height: 32px; min-height: 32px; font-size: var(--fs-12); padding: 0 10px; }
  .mx-val { flex-wrap: nowrap; white-space: nowrap; overflow: hidden; }
  .mx-val .mx-was { overflow: hidden; text-overflow: ellipsis; min-width: 0; }
  .mx-val .mx-thin, .mx-val .mx-sofar { display: none; }
  .mx-frac { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; white-space: nowrap; }
  .mx-frac::-webkit-scrollbar { display: none; }
  .mx-frac > * { flex: none; }
  .mx-stick .mx-t td.nm { max-width: 132px; }
  .mx-sw { top: -28px; }
  .mx-t tfoot td:first-child { white-space: normal; max-width: 150px; line-height: 15px; padding-top: 6px; padding-bottom: 6px; }
  .mx-t tfoot td:first-child .ok, .mx-t tfoot td:first-child .off, .mx-t tfoot td:first-child .mx-gapsm { display: block; margin-left: 0; margin-top: 2px; }
  .mx-tbar .sel { height: 32px; min-height: 32px; }
  .mx-goaltxt small { display: none; }
  .mx-ctl::after { content: ''; flex: none; width: 1px; }
  .mx-hidephone { display: none; }
  .mx-goalrow { grid-template-columns: 1fr; gap: 2px; }
  .mx-asof { grid-column: 1 / -1; text-align: left; padding: 0; }
  .mx-hd { grid-template-columns: 1fr; }
  .mx-strip { grid-template-columns: 1fr 1fr; }
  .mx-strip .mx-cell:last-child { grid-column: 1 / -1; }
  .mx-prow { grid-template-columns: 1fr; gap: 2px; }
  .mx-prow .pl { flex-direction: row; justify-content: space-between; }
  .mx-t td.nm { max-width: 150px; }
  .mx-hide-sm { display: none; }
}
`;
