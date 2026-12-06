/* The ad pop-out's new look styles (adpop-v7.js). detail.js imports this module only when look.js isV7(), and every
   rule sits behind :root[data-look="v7"] .adx-v7, so the old look never sees a line of it. Cole, Dec 1: no cream
   anywhere; charts on a clean white surface with a light hairline grid; charts before tables. */
import { addStyles } from '../../kit.js';

const V = ':root[data-look="v7"] .adx-v7';
const CSS = `
:root[data-look="v7"] .adx-v7 { --v7-track: rgba(29,25,21,.06); --v7-off: rgba(29,25,21,.045); --v7-off-ink: rgba(29,25,21,.22); --data-track: var(--v7-track); }
@media (prefers-color-scheme: dark) { :root[data-look="v7"]:not([data-theme="light"]) .adx-v7 { --v7-track: rgba(255,255,255,.08); --v7-off: rgba(255,255,255,.05); --v7-off-ink: rgba(255,255,255,.26); } }
:root[data-look="v7"][data-theme="dark"] .adx-v7 { --v7-track: rgba(255,255,255,.08); --v7-off: rgba(255,255,255,.05); --v7-off-ink: rgba(255,255,255,.26); }

/* no cream: the old sunk and surface-3 fills become white with a hairline */
${V} .adx-media .ad-th { background: var(--surface); }
${V} .ac-tag { background: transparent; box-shadow: inset 0 0 0 1px var(--line-strong); }
${V} .ch-gl { stroke: var(--line); stroke-dasharray: none; }
${V} .adx-hero.nopic .adx-media { box-shadow: 0 0 0 1px var(--line); }
${V} .adx-sib img, ${V} .adx-sib .ph { background: var(--surface); box-shadow: inset 0 0 0 1px var(--line); }
${V} .adx-tags .pill.quiet { background: transparent; box-shadow: inset 0 0 0 1px var(--line-strong); }

/* a chart panel: white, one hairline ring, the title and its range on one line */
${V} .v7p { display: grid; gap: 12px; padding: 16px 18px 14px; border-radius: 14px; background: var(--surface); box-shadow: 0 0 0 1px var(--line); min-width: 0; }
${V} .v7p-h { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 10px; }
${V} .v7p-h h3 { margin: 0; font-size: 13.5px; font-weight: 600; color: var(--ink); letter-spacing: 0; }
${V} .v7p-h small { font-size: 12px; color: var(--muted); }
${V} .v7-note { margin: 0; font-size: 12px; line-height: 17px; color: var(--muted); }
${V} .v7-note b { color: var(--ink-2); font-weight: 600; }
${V} .v7-muted { color: var(--muted); }

/* the day chart */
${V} .v7-dc { display: grid; gap: 10px; min-width: 0; }
${V} .v7-chart { position: relative; outline: none; border-radius: 8px; touch-action: pan-y; }
${V} .v7-chart:focus-visible { box-shadow: var(--focus); }
${V} .v7-chart svg { display: block; width: 100%; height: auto; overflow: visible; }
${V} .v7-gl { stroke: var(--line); stroke-width: 1; }
${V} .v7-base { stroke: var(--line-strong); stroke-width: 1; }
${V} .v7-ax { fill: var(--muted); font-size: 11px; font-variant-numeric: tabular-nums; }
${V} .v7-sales { fill: none; stroke: var(--ink); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
${V} .v7-dot { fill: var(--ink); stroke: var(--surface); stroke-width: 1.5; }
${V} .v7-dot.open { fill: var(--surface); stroke: var(--ink); }
${V} .v7-goal { fill: none; stroke: var(--ch-goal); stroke-width: 1.4; stroke-dasharray: 5 4; }
${V} .v7-offmk { stroke: var(--v7-off-ink); stroke-width: 3; stroke-linecap: round; }
${V} .v7-hov { fill: var(--ink); opacity: 0; transition: opacity 120ms ease; pointer-events: none; }
${V} .v7-hov.on { opacity: .045; }
${V} .v7-legend { display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: 12px; color: var(--ink-2); }
${V} .v7-legend > span { display: inline-flex; align-items: center; gap: 7px; }
${V} .v7-sw { display: inline-block; flex: none; }
${V} .v7-sw.bar { width: 10px; height: 10px; border-radius: 3px; background: var(--data); }
${V} .v7-sw.line { width: 16px; height: 2px; border-radius: 1px; background: var(--ink); }
${V} .v7-sw.goal { width: 16px; height: 0; border-top: 1.5px dashed var(--ch-goal); }
${V} .v7-sw.off { width: 10px; height: 3px; border-radius: 2px; background: var(--v7-off-ink); }
${V} .v7-tip { width: 188px; }

/* on and off: labeled stretches, the off ones a quiet hatch, never an unlabeled gap */
${V} .v7-tl { display: grid; gap: 10px; min-width: 0; }
${V} .v7-tl-track { display: flex; gap: 2px; height: 36px; min-width: 0; }
${V} .v7-seg { position: relative; flex-basis: 0; min-width: 4px; border-radius: 6px; overflow: hidden; display: flex; align-items: center; }
${V} .v7-seg.on { background: var(--data); color: #1D1915; }
${V} .v7-seg.off { min-width: 30px; justify-content: center; background: repeating-linear-gradient(135deg, var(--v7-off) 0 5px, transparent 5px 10px), var(--surface); box-shadow: inset 0 0 0 1px var(--line-strong); color: var(--ink-2); }
${V} .v7-seg-t { display: flex; gap: 6px; align-items: baseline; padding: 0 10px; font-size: 12px; white-space: nowrap; overflow: hidden; min-width: 0; }
${V} .v7-seg-t b { font-weight: 650; }
${V} .v7-seg.on .v7-seg-t span { opacity: .8; }
${V} .v7-seg.off .v7-seg-t span { color: var(--muted); }
${V} .v7-tl-rail { position: relative; height: 14px; margin-top: -4px; display: flex; gap: 2px; min-width: 0; }
/* the rail's stretches match the bar's (.v7-seg: basis 0, 4px, an Off stretch 30px), so a mark keeps its day */
${V} .v7-rseg { position: relative; flex-basis: 0; min-width: 4px; }
${V} .v7-rseg.off { min-width: 30px; }
${V} .v7-mk { position: absolute; top: 0; width: 12px; height: 12px; margin-left: -6px; padding: 0; border: 0; border-radius: 50%; background: var(--surface); box-shadow: inset 0 0 0 2px var(--ink-2); cursor: pointer; transition: transform 140ms var(--ease-out), background-color 140ms ease; }
${V} .v7-mk::after { content: ''; position: absolute; inset: -8px; }
${V} .v7-mk:active { transform: scale(.9); }
${V} .v7-mk:focus-visible { outline: none; box-shadow: inset 0 0 0 2px var(--ink-2), var(--focus); }
@media (hover: hover) and (pointer: fine) { ${V} .v7-mk:hover { background: var(--ink-2); } }
${V} .v7-tl-axis { display: flex; justify-content: space-between; font-size: 11px; color: var(--muted); font-variant-numeric: tabular-nums; }
${V} .v7-segs { list-style: none; margin: 2px 0 0; padding: 0; display: grid; }
${V} .v7-segs li { display: grid; grid-template-columns: 10px 34px minmax(0, 1.3fr) 64px minmax(0, 1.4fr); gap: 10px; align-items: center; padding: 8px 0; box-shadow: inset 0 1px 0 var(--line); font-size: 12.5px; color: var(--ink-2); font-variant-numeric: tabular-nums; }
${V} .v7-segs li > i { width: 8px; height: 8px; border-radius: 2px; background: var(--data); }
${V} .v7-segs li.off > i { background: var(--surface); box-shadow: inset 0 0 0 1.5px var(--v7-off-ink); }
${V} .v7-segs li b { font-weight: 600; color: var(--ink); }
${V} .v7-segn { color: var(--muted); }
${V} .v7-segv { text-align: right; color: var(--ink-2); overflow-wrap: anywhere; }
${V} .v7-segs li.off .v7-segv { color: var(--muted); }

/* CTR and frequency: white, the last 7 days marked by a rule, no shaded block */
${V} .ac .ac-shade { fill: none; }
${V} .ac .ac-lone { stroke: var(--surface); stroke-width: 1.5; }
${V} .ac .ac-rule { stroke: var(--line-strong); stroke-width: 1; stroke-dasharray: 3 3; }
${V} .ac .ac-rule-t { fill: var(--muted); font-size: 10.5px; }
${V} .ac-panel { gap: 4px; }
${V} .ac-panel + .ac-panel { padding-top: 6px; box-shadow: inset 0 1px 0 var(--line); }

/* the day table, folded under the chart */
${V} .v7-fold { border-top: 1px solid var(--line); margin-top: 2px; }
${V} .v7-fold > summary { display: flex; align-items: center; gap: 8px; min-height: 40px; cursor: pointer; list-style: none; font-size: 13px; font-weight: 600; color: var(--ink); border-radius: 6px; }
${V} .v7-fold > summary::-webkit-details-marker { display: none; }
${V} .v7-fold > summary::before { content: ''; width: 7px; height: 7px; margin: 0 4px 0 2px; border-right: 1.5px solid var(--muted); border-bottom: 1.5px solid var(--muted); transform: rotate(-45deg); transition: transform 160ms var(--ease-out); }
${V} .v7-fold[open] > summary::before { transform: rotate(45deg); }
${V} .v7-fold > summary small { font-weight: 400; font-size: 12px; color: var(--muted); }
${V} .v7-fold > summary:focus-visible { outline: none; box-shadow: var(--focus); }
${V} .v7-st th { background: var(--surface); }
${V} .v7-st td { border-top-color: var(--line); }

/* the ad set strip: the set's scorecard stays beside the ad on every tab */
${V} .v7-set { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 24px; padding: 12px 16px; border-radius: 14px; background: var(--surface); box-shadow: 0 0 0 1px var(--line); }
${V} .v7-set-n { display: grid; gap: 1px; min-width: 0; flex: 1 1 200px; }
${V} .v7-set-n small { font-size: 11.5px; color: var(--muted); }
${V} .v7-set-n b { font-size: 13.5px; font-weight: 600; color: var(--ink); overflow-wrap: anywhere; }
${V} .v7-set-r { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--ink-2); }
${V} .v7-set-r i { width: 7px; height: 7px; border-radius: 50%; background: var(--dot-off); flex: none; }
${V} .v7-set-r.meeting i { background: var(--good); } ${V} .v7-set-r.under i { background: var(--bad); } ${V} .v7-set-r.early i { background: var(--warn-dot); }
${V} .v7-set dl { display: flex; gap: 22px; margin: 0; }
${V} .v7-set dt { font-size: 11.5px; color: var(--muted); white-space: nowrap; }
${V} .v7-set dd { margin: 0; font-size: 15px; font-weight: 600; color: var(--ink); font-variant-numeric: tabular-nums; }
${V} .v7-set .good dd { color: var(--good); } ${V} .v7-set .bad dd { color: var(--bad); }

${V}.adp { gap: 16px; }
@media (max-width: 767px) {
  ${V} .v7p { padding: 14px 14px 12px; }
  ${V} .v7-segs li { grid-template-columns: 10px 30px minmax(0, 1fr) auto; row-gap: 2px; }
  ${V} .v7-segs li .v7-segv { grid-column: 3 / -1; text-align: left; }
  ${V} .v7-set dl { gap: 16px; width: 100%; justify-content: space-between; }
  ${V} .v7-tl-track { height: 32px; }
}
@media (prefers-reduced-motion: reduce) { ${V} .v7-hov, ${V} .v7-mk, ${V} .v7-fold > summary::before { transition: none; } }
`;

export const adpopV7Styles = () => addStyles('adpop-v7', CSS);
export const ADPOP_V7_CSS = CSS;
