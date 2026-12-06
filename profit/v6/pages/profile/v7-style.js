/* Profile on v7 (pages/profile/v7.js): only the page-level rules the kit does not carry. Every rule sits under
   .l7.pf7; tokens from v7-system.css only; type on the DESIGN.md scale (--t1 12, --t2 14, --t4 28 display).
   Ember marks two things only: the preset in use and a switch that is on. Everything else that is picked (a channel
   pill, a kind's check, the Custom line) is neutral ink. Idle control borders (an empty check box, an empty radio)
   use --muted, not the kit's --line-strong (rgba .16 / .15, about 1.4:1 light and 1.5:1 dark), so they clear 3:1. The choice cards, pills, checks and the switch are this
   page's own parts (the kit has no switch, check or choice card). Every control is 44px tall or has a 44px hit area
   on a phone. */

export const PF7_CSS = `
.l7.pf7 { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; padding-top: 8px; max-width: 1180px; }
.l7.pf7 > * { min-width: 0; }
.l7.pf7 .pf7-ask { margin: 0 24px 4px; display: grid; gap: 8px; }
.l7.pf7 .pf7-q { margin: 0; font-family: var(--display); font-size: var(--t4); line-height: 1.1; font-weight: 700; letter-spacing: -.02em; color: var(--ink); text-wrap: balance; max-width: 34ch; }
.l7.pf7 .pf7-say { margin: 0; max-width: 72ch; font-size: var(--t2); line-height: 1.45; color: var(--ink-2); text-wrap: pretty; }
.l7.pf7 .pf7-who { margin: 0; display: flex; align-items: flex-start; gap: 8px; font-size: var(--t1); color: var(--muted); min-width: 0; overflow-wrap: anywhere; }
.l7.pf7 .pf7-who .ic { width: 14px; height: 14px; flex: none; margin-top: 1px; }
.l7.pf7 .pf7-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: var(--gap); align-items: start; min-width: 0; }
.l7.pf7 .pf7-grid > * { min-width: 0; }
.l7.pf7 .pf7-w7 { grid-column: span 7; } .l7.pf7 .pf7-w5 { grid-column: span 5; }
.l7.pf7 .pf7-side { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; }
.l7.pf7 .pf7-body { display: grid; gap: 12px; padding: 0 12px 12px; min-width: 0; }
.l7.pf7 .pf7-h3 { margin: 0; font-size: var(--t2); font-weight: 600; color: var(--ink); }
.l7.pf7 .pf7-note { display: flex; gap: 8px; align-items: flex-start; margin: 0; font-size: var(--t1); line-height: 1.45; color: var(--muted); max-width: 72ch; }
.l7.pf7 .pf7-note .ic { width: 14px; height: 14px; flex: none; margin-top: 2px; }
.l7.pf7 .pf7-quiet { font-size: var(--t2); color: var(--muted); }
.l7.pf7 .pf7-status { margin: 0; padding: 0 12px 8px; font-size: var(--t2); color: var(--muted); }
.l7.pf7 .pf7-status:empty { padding: 0; }
.l7.pf7 .pf7-status.good { color: var(--good); }
.l7.pf7 .pf7-status.warn { color: var(--ink); }
.l7.pf7 .pf7-status.bad { color: var(--bad); font-weight: 600; }

/* presets: four choice cards in one row on a desk, two on a tablet, one on a phone */
.l7.pf7 .pf7-choices { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.l7.pf7 .pf7-choice { position: relative; display: grid; grid-template-columns: 20px minmax(0, 1fr); gap: 10px; align-items: start; min-height: 88px; padding: 14px; border: 1px solid var(--line-strong); border-radius: var(--r3);
  background: var(--surface); color: var(--ink); font: inherit; text-align: left; cursor: pointer; transition: background var(--d-fast) var(--ease-out), border-color var(--d-fast) var(--ease-out), transform var(--d-press) var(--ease-out); }
.l7.pf7 .pf7-choice b { display: block; font-size: var(--t2); font-weight: 600; line-height: 1.3; }
.l7.pf7 .pf7-choice small { display: block; margin-top: 4px; font-size: var(--t1); line-height: 1.45; color: var(--muted); }
@media (hover: hover) and (pointer: fine) { .l7.pf7 .pf7-choice:hover { background: var(--row-hover); } }
.l7.pf7 .pf7-choice:active { transform: scale(.97); }
.l7.pf7 .pf7-choice:focus-visible { outline: none; box-shadow: var(--focus); }
.l7.pf7 .pf7-choice[aria-checked="true"] { background: var(--selected); border-color: var(--ember); box-shadow: inset 0 0 0 1px var(--ember); }
.l7.pf7 .pf7-choice[aria-checked="true"]:focus-visible { box-shadow: inset 0 0 0 1px var(--ember), var(--focus); }
.l7.pf7 .pf7-radio { width: 18px; height: 18px; margin-top: 1px; border-radius: 999px; border: 1.5px solid var(--muted); background: var(--sunk); display: grid; place-items: center; transition: border-color var(--d-fast) var(--ease-out); }
.l7.pf7 .pf7-radio::after { content: ''; width: 8px; height: 8px; border-radius: 999px; background: var(--ember); opacity: 0; transform: scale(.4); transition: transform var(--d-fast) var(--ease-out), opacity var(--d-fast) var(--ease-out); }
.l7.pf7 .pf7-choice[aria-checked="true"] .pf7-radio { border-color: var(--ember); }
.l7.pf7 .pf7-choice[aria-checked="true"] .pf7-radio::after { opacity: 1; transform: scale(1); }
.l7.pf7 .pf7-custom { display: flex; align-items: flex-start; gap: 8px; margin: 0; padding: 10px 14px; border-radius: var(--r3); background: var(--sunk); border: 1px solid var(--line); font-size: var(--t2); line-height: 1.45; color: var(--ink); }
.l7.pf7 .pf7-custom .ic { width: 14px; height: 14px; flex: none; margin-top: 3px; color: var(--ink-2); }

/* Also send to: a heading with the plain "Always in" label beside it, then the channel pills */
.l7.pf7 .pf7-also { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 16px; margin-top: 4px; }
.l7.pf7 .pf7-always { display: inline-flex; align-items: center; gap: 6px; margin: 0; font-size: var(--t1); color: var(--muted); }
.l7.pf7 .pf7-always .ic { width: 14px; height: 14px; flex: none; }
.l7.pf7 .pf7-pills { display: flex; flex-wrap: wrap; gap: 8px; min-width: 0; }
.l7.pf7 .pf7-pill { display: inline-flex; align-items: center; gap: 6px; min-height: 40px; padding: 0 16px; border: 1px solid var(--line-strong); border-radius: var(--pill); background: transparent; color: var(--ink-2);
  font: inherit; font-size: var(--t2); white-space: nowrap; cursor: pointer; transition: background var(--d-fast) var(--ease-out), border-color var(--d-fast) var(--ease-out), transform var(--d-press) var(--ease-out); }
.l7.pf7 .pf7-pill .ic { width: 14px; height: 14px; flex: none; }
.l7.pf7 .pf7-pill small { font-size: var(--t1); color: var(--muted); }
@media (hover: hover) and (pointer: fine) { .l7.pf7 .pf7-pill:not([aria-disabled="true"]):hover { background: var(--row-hover); } }
.l7.pf7 .pf7-pill:not([aria-disabled="true"]):active { transform: scale(.97); }
.l7.pf7 .pf7-pill:focus-visible { outline: none; box-shadow: var(--focus); }
.l7.pf7 .pf7-pill[aria-pressed="true"] { background: var(--sunk); border-color: var(--ink); color: var(--ink); font-weight: 600; }
.l7.pf7 .pf7-pill[aria-disabled="true"] { border-style: dashed; color: var(--muted); cursor: not-allowed; }

/* settings rows: label and note on the left, the control on the right */
.l7.pf7 .pf7-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px 24px; align-items: center; min-height: 60px; padding: 12px 0; border-top: 1px solid var(--line); }
.l7.pf7 .pf7-rows > .pf7-row:first-child { border-top: 0; padding-top: 0; }
.l7.pf7 .pf7-rl { display: grid; gap: 2px; min-width: 0; }
.l7.pf7 .pf7-rl b { font-size: var(--t2); font-weight: 600; color: var(--ink); overflow-wrap: anywhere; }
.l7.pf7 .pf7-rl small { font-size: var(--t1); line-height: 1.45; color: var(--muted); overflow-wrap: anywhere; }
.l7.pf7 .pf7-rc { display: flex; align-items: center; justify-content: flex-end; gap: 10px; min-width: 0; max-width: 100%; }
.l7.pf7 .pf7-rc .l7-segc { max-width: 100%; overflow-x: auto; scrollbar-width: none; }
.l7.pf7 .pf7-rc .l7-segc button { white-space: nowrap; }
.l7.pf7 .pf7-device .pf7-row { grid-template-columns: minmax(0, 1fr); align-items: start; }
.l7.pf7 .pf7-device .pf7-rc { justify-content: flex-start; }

/* the switch: 48 x 28 drawn, a 44px hit area around it */
.l7.pf7 .pf7-sw { position: relative; flex: none; width: 48px; height: 28px; padding: 0; border: 0; border-radius: 999px; background: var(--line-strong); cursor: pointer; transition: background var(--d-fast) var(--ease-out); }
.l7.pf7 .pf7-sw::before { content: ''; position: absolute; inset: -8px -4px; }
.l7.pf7 .pf7-sw i { position: absolute; top: 3px; left: 3px; width: 22px; height: 22px; border-radius: 999px; background: var(--surface); box-shadow: 0 1px 3px rgba(0,0,0,.25); transform-origin: left center; transition: transform var(--d-fast) var(--ease-out); }
.l7.pf7 .pf7-sw[aria-checked="true"] { background: var(--ember); }
.l7.pf7 .pf7-sw[disabled] { cursor: not-allowed; opacity: .5; }
.l7.pf7 .pf7-sw[aria-checked="true"] i { transform: translateX(20px); transform-origin: right center; }
.l7.pf7 .pf7-sw:active i { transform: scaleX(1.18); }
.l7.pf7 .pf7-sw[aria-checked="true"]:active i { transform: translateX(20px) scaleX(1.18); }
.l7.pf7 .pf7-sw:focus-visible { outline: none; box-shadow: var(--focus); }
.l7.pf7 .pf7-sw-l { font-size: var(--t2); font-weight: 600; color: var(--ink-2); min-width: 3ch; text-align: right; }

/* the kinds table: one header row, a name column and a narrow check column per channel */
.l7.pf7 .pf7-kt { width: 100%; border-collapse: collapse; table-layout: auto; }
.l7.pf7 .pf7-kt thead th { position: sticky; top: 0; padding: 0 0 8px; font-size: var(--t1); font-weight: 600; color: var(--muted); text-align: center; background: transparent; }
.l7.pf7 .pf7-kt thead th:first-child { text-align: left; }
.l7.pf7 .pf7-kt th[scope="row"] { padding: 10px 16px 10px 0; text-align: left; font-weight: 400; vertical-align: middle; }
.l7.pf7 .pf7-kt th[scope="row"] b { display: block; font-size: var(--t2); font-weight: 600; color: var(--ink); overflow-wrap: anywhere; }
.l7.pf7 .pf7-kt th[scope="row"] small { display: block; margin-top: 2px; font-size: var(--t1); line-height: 1.45; color: var(--muted); overflow-wrap: anywhere; }
.l7.pf7 .pf7-kt td { width: 76px; text-align: center; vertical-align: middle; }
.l7.pf7 .pf7-k { border-top: 1px solid var(--line); }
.l7.pf7 .pf7-gr th { padding: 20px 0 6px; text-align: left; font-size: var(--t1); font-weight: 600; color: var(--muted); }
.l7.pf7 tbody .pf7-gr:first-child th { padding-top: 4px; }
.l7.pf7 .pf7-fixed { display: inline-grid; place-items: center; width: 44px; height: 44px; color: var(--muted); }
.l7.pf7 .pf7-fixed .ic { width: 16px; height: 16px; }
.l7.pf7 .pf7-cell { display: inline-grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 0; border-radius: var(--r3); background: transparent; cursor: pointer; transition: transform var(--d-press) var(--ease-out); }
.l7.pf7 .pf7-cell i { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 6px; border: 1.5px solid var(--muted); background: var(--surface); color: var(--surface); transition: background var(--d-fast) var(--ease-out), border-color var(--d-fast) var(--ease-out); }
.l7.pf7 .pf7-cell i .ic { width: 14px; height: 14px; stroke-width: 2.6; }
.l7.pf7 .pf7-cell[aria-checked="true"] i { background: var(--ink); border-color: var(--ink); }
.l7.pf7 .pf7-cell[aria-disabled="true"] { cursor: not-allowed; }
.l7.pf7 .pf7-cell[aria-disabled="true"] i { border-style: dashed; background: transparent; }
@media (hover: hover) and (pointer: fine) { .l7.pf7 .pf7-cell:not([aria-disabled="true"]):hover { background: var(--row-hover); } }
.l7.pf7 .pf7-cell:not([aria-disabled="true"]):active { transform: scale(.94); }
.l7.pf7 .pf7-cell:focus-visible { outline: none; box-shadow: var(--focus); }

/* saved columns */
.l7.pf7 .pf7-cl { list-style: none; margin: 0; padding: 0; display: grid; }
.l7.pf7 .pf7-count { margin: 0; font-size: var(--t1); color: var(--muted); }
.l7.pf7 .pf7-cols .pf7-body > .l7-btn { justify-self: start; }
.l7.pf7 .pf7-c { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 12px; align-items: center; min-height: 60px; padding: 8px 0; border-top: 1px solid var(--line); }
.l7.pf7 .pf7-c:first-child { border-top: 0; }
.l7.pf7 .pf7-cols .l7-sbox { flex-direction: column; align-items: center; text-align: center; }
.l7.pf7 .pf7-cols .l7-sbox p { margin-left: auto; margin-right: auto; }

@media (max-width: 1000px) {
  .l7.pf7 .pf7-grid > [class*='pf7-w'] { grid-column: span 12; }
  /* one column: the alerts table, then On this device, then the saved columns */
  .l7.pf7 .pf7-side { display: contents; }
  .l7.pf7 .pf7-side > * { grid-column: span 12; min-width: 0; }
  .l7.pf7 .pf7-choices { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 600px) {
  .l7.pf7 .pf7-ask { margin: 0 12px 4px; }
  .l7.pf7 .pf7-choices { grid-template-columns: minmax(0, 1fr); }
  .l7.pf7 .pf7-choice { min-height: 0; }
  .l7.pf7 .pf7-row { grid-template-columns: minmax(0, 1fr); }
  .l7.pf7 .pf7-rc { justify-content: flex-start; }
  /* the morning brief keeps its On label and switch on the title's row, at the right */
  .l7.pf7 .pf7-row.pf7-mrow { grid-template-columns: minmax(0, 1fr) auto; align-items: start; }
  .l7.pf7 .pf7-mrow .pf7-rc { justify-content: flex-end; }
  .l7.pf7 .pf7-pill { min-height: 44px; }
  .l7.pf7 .pf7-kt td { width: 52px; }
}
@media (prefers-reduced-motion: reduce) {
  .l7.pf7 .pf7-choice, .l7.pf7 .pf7-pill, .l7.pf7 .pf7-cell { transition: background var(--d-fast) ease, border-color var(--d-fast) ease; }
  .l7.pf7 .pf7-sw i, .l7.pf7 .pf7-radio::after { transition: opacity var(--d-fast) ease; }
  .l7.pf7 .pf7-choice:active, .l7.pf7 .pf7-pill:not([aria-disabled="true"]):active, .l7.pf7 .pf7-cell:not([aria-disabled="true"]):active, .l7.pf7 .pf7-sw:active i { transform: none; }
  .l7.pf7 .pf7-sw[aria-checked="true"] i, .l7.pf7 .pf7-sw[aria-checked="true"]:active i { transform: translateX(20px); }
  .l7.pf7 .pf7-choice:active, .l7.pf7 .pf7-pill:not([aria-disabled="true"]):active { background: var(--row-hover); }
}
`;
