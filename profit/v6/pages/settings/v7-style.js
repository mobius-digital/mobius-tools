/* Brand settings on v7 (pages/settings/v7.js): only the page-level rules the kit does not carry. Every rule sits under
   .l7.st7 (the page) or .st7-ask7 / .st7-form (its sheets, which also carry .l7); tokens from v7-system.css only.
   Ember goes on the primary actions (save, add a cost, install) and the measure the calls judge on. */

import { addStyles } from '../../kit.js';

export const ST7_CSS = `
.l7.st7 { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; padding-top: 8px; }
.st7 > * { min-width: 0; }
.st7-ask { margin: 0 12px; display: grid; gap: 8px; }
.st7-q { margin: 0; font-family: var(--display); font-size: clamp(22px, 2.4vw, 28px); line-height: 1.15; font-weight: 700; letter-spacing: -.02em; color: var(--ink); text-wrap: balance; max-width: 34ch; }
.st7-say { margin: 0; max-width: 72ch; min-height: 1.5em; font-size: 15px; line-height: 1.5; color: var(--ink-2); text-wrap: pretty; }

/* one row of tiles that fit their words; each opens its section */
.st7-krow { display: grid; grid-template-columns: repeat(auto-fit, minmax(176px, 1fr)); gap: 12px; }
.st7-krow .l7-skel { grid-column: 1 / -1; }
/* five tiles: one row when they fit, else three over two (never four and an orphan) */
.st7-krow[data-n="5"] { grid-template-columns: repeat(5, minmax(0, 1fr)); }
@media (min-width: 601px) and (max-width: 1180px) {
  .st7-krow[data-n="5"] { grid-template-columns: repeat(6, minmax(0, 1fr)); }
  .st7-krow[data-n="5"] > .l7-tile { grid-column: span 2; }
  .st7-krow[data-n="5"] > .l7-tile:nth-child(n+4) { grid-column: span 3; }
}
/* the browser's own surfaces carry the page color */
.l7.st7 ::selection, .l7-sheet .st7-form ::selection { background: color-mix(in oklab, var(--ember) 26%, transparent); color: var(--ink); }
.l7.st7 input, .l7-sheet .st7-form input, .l7-sheet .st7-form textarea { caret-color: var(--ember); }
.st7 .st7-krow .l7-tile { text-align: left; gap: 6px; min-height: 0; }
.st7 .st7-krow .l7-num { font-size: var(--t4); }
/* a long label (or a longer language) wraps inside its tile, never past the screen */
.st7 .st7-krow .l7-lbl { min-width: 0; }
.st7 .st7-krow .l7-lbl span, .st7 .st7-krow .l7-num, .st7-tsub { white-space: normal; overflow-wrap: anywhere; }
.st7-tsub { font-size: var(--t1); color: var(--muted); }
.st7-tabs { margin: 8px 4px 0; overflow-x: auto; scrollbar-width: none; }
.st7-tabs::-webkit-scrollbar { display: none; }

/* the section grid: 12 columns, full width under 1000px */
.st7-sec { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; }
.st7-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: var(--gap); align-items: start; min-width: 0; }
.st7-grid > * { min-width: 0; }
.st7-w7 { grid-column: span 7; } .st7-w6 { grid-column: span 6; } .st7-w5 { grid-column: span 5; }
.st7-col { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; }
.st7-sticky { position: sticky; top: 16px; }
@media (max-width: 1180px) and (min-width: 1001px) { .st7-fields.three { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 1000px) { .st7-grid > [class*='st7-w'] { grid-column: span 12; } .st7-sticky { position: static; } }

/* inside a card: the 12px card padding plus 12px, so text lines up with the card title */
.st7-in { padding: 0 12px 12px; display: flex; flex-direction: column; gap: 16px; }
.st7-meas { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; }
/* a segmented control wider than a phone scrolls inside its own row, never the page */
.st7-segw { max-width: 100%; overflow-x: auto; scrollbar-width: none; padding: 2px; margin: -2px; }
.st7-segw::-webkit-scrollbar { display: none; }
.st7-lbl { font-size: var(--t1); font-weight: 600; color: var(--ink-2); }
.st7-ro { font-size: var(--t2); font-weight: 600; color: var(--ink); }
.st7-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 20px; }
.st7-fields.three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.st7-in > div:empty { display: none; }
.st7-fields .l7-field > label { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 8px; min-height: 20px; }
/* the kit's High Contrast rule (.l7 :is(... input) border transparent) outranks .l7-in, so fields lost their edge:
   put the field edge back on this page and in its sheet (a kit fix belongs in v7-system.css) */
.l7.st7 .l7-in, .l7-sheet .st7-form .l7-in, .l7-sheet .st7-form .l7-dd { border-color: color-mix(in oklab, var(--ink) 16%, transparent); }
.l7.st7 .l7-field.bad .l7-in, .l7-sheet .st7-form .l7-field.bad .l7-in { border-color: var(--bad); }
.l7.st7 .st7-judged .l7-in { border-color: color-mix(in oklab, var(--ember) 60%, transparent); }
.st7-tag { font-style: normal; font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: var(--pill); color: var(--ink); background: color-mix(in oklab, var(--ember) 16%, var(--surface)); }
.st7-pl { display: inline-flex; align-items: center; gap: 8px; }
.st7-pl svg { width: 16px; height: 16px; flex: none; }
.st7-h3 { margin: 8px 0 0; font-family: var(--display); font-size: 15px; font-weight: 700; color: var(--ink); }
.st7-sub { margin: 0; font-size: var(--t2); line-height: 1.5; color: var(--ink-2); max-width: 64ch; }
.st7-h3 + .st7-sub { margin-top: -8px; }
.st7-note { display: flex; gap: 8px; align-items: flex-start; margin: 4px 12px 8px; font-size: var(--t1); line-height: 1.5; color: var(--muted); max-width: 72ch; }
.st7-in .st7-note { margin: 0; }
.st7-note .ic { width: 14px; height: 14px; flex: none; margin-top: 2px; }
.st7-note.warn { color: var(--ink-2); }
.st7-lock { display: flex; gap: 8px; align-items: center; margin: 4px 12px 8px; font-size: var(--t1); color: var(--muted); }
.st7-lock .ic { width: 14px; height: 14px; flex: none; }
.st7-err { margin: 8px 12px 0; font-size: var(--t2); color: var(--bad); }
.st7-err[hidden] { display: none; }

/* the ad rules as sentences, number boxes inline */
.st7-rules { padding: 0 12px 12px; display: grid; gap: 4px; }
.st7-rule { margin: 0; padding: 12px 0; font-size: 15px; line-height: 2.4; color: var(--ink-2); border-top: 1px solid var(--line); text-wrap: pretty; }
.st7-rule:first-child { border-top: 0; padding-top: 0; }
.st7-rule > b { color: var(--ink); font-weight: 600; }
.st7-nb { display: inline-flex; align-items: center; gap: 4px; height: 36px; padding: 0 10px; margin: 0 2px; vertical-align: middle; border-radius: var(--pill);
  border: 1px solid color-mix(in oklab, var(--ink) 14%, transparent); background: var(--surface); line-height: 1; }
.st7-nb i { font-style: normal; font-size: var(--t1); color: var(--muted); }
.l7.st7 .st7-ni { border: 0; background: none; padding: 0; height: 100%; min-width: 0; font: 600 var(--t2) var(--sans); color: var(--ink); font-variant-numeric: tabular-nums; text-align: right; outline: none; width: 72px; }
@supports (field-sizing: content) { .l7.st7 .st7-ni { field-sizing: content; width: auto; min-width: 2ch; max-width: 12ch; } }
.st7-ni::placeholder { color: var(--muted); font-weight: 500; }
.st7-nb:focus-within { border-color: var(--ink); box-shadow: 0 0 0 1px var(--ink); }
.st7-nb.off { background: var(--sunk); opacity: .7; }

/* a list of label / value rows inside a card (no card inside a card) */
.st7-list { list-style: none; margin: 0; padding: 0 12px 8px; display: grid; }
.st7-list li { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 56px; padding: 8px 0; border-top: 1px solid var(--line); }
.st7-list li:first-child { border-top: 0; }
.st7-lt { display: grid; gap: 2px; min-width: 0; }
.st7-lt b { font-size: var(--t2); font-weight: 600; color: var(--ink); overflow-wrap: break-word; }
.st7-lt small { font-size: var(--t1); color: var(--muted); overflow-wrap: anywhere; }
.st7-lv { font-family: var(--display); font-size: var(--t3); font-weight: 700; color: var(--ink); text-align: right; font-variant-numeric: tabular-nums; }
.st7-in .st7-list { padding: 0; }
.st7-lv.word { font-family: var(--sans); font-size: var(--t2); font-weight: 600; max-width: 28ch; text-wrap: balance; }
.l7.st7 .l7-tbl .st7-lt { display: grid; white-space: normal; }
.st7-lv.none { font-family: var(--sans); font-size: var(--t2); font-weight: 500; color: var(--muted); }
.st7 .st7-pill { flex: none; font-size: var(--t1); padding: 4px 10px 4px 8px; }
.st7 .st7-pill .ic { width: 14px; height: 14px; }
.st7-links { display: flex; flex-wrap: wrap; gap: 8px; padding: 8px 12px 12px; }
.st7-links a, .st7-cx a { text-decoration: none; }

/* the sticky save bar under the goal sheet */
.st7-save { position: sticky; bottom: 16px; z-index: 3; display: flex; align-items: center; flex-wrap: wrap; gap: 8px 12px; padding: 12px 12px 12px 20px; border-radius: var(--r1);
  background: linear-gradient(180deg, var(--surface), var(--surface-b)); box-shadow: var(--sh-card); }
.st7-save { transition: box-shadow var(--d-fast) var(--ease-out); }
/* only unsaved changes float over the page; a clean sheet's bar rests at the end, out of the way.
   It floats above the app's Send a note pill (fixed, bottom right) */
.st7-save:not(.dirty) { position: static; }
.st7-save.dirty { bottom: 76px; }
.st7-save.dirty { box-shadow: var(--sh-card), 0 0 0 1px color-mix(in oklab, var(--ember) 45%, transparent); }
.st7-save.dirty .st7-count { color: var(--ink); font-weight: 600; }
.st7-save .sp { flex: 1; }
.st7-count { font-size: var(--t2); color: var(--ink-2); }
.st7-save .st7-err { margin: 0; flex-basis: 100%; order: 9; }
.st7-save .l7-btn[disabled] { opacity: .5; cursor: not-allowed; }

/* fixed cost rows */
.st7-ra { display: inline-flex; gap: 0; justify-content: flex-end; }
.st7-ra .l7-btn { height: 36px; padding: 0 10px; }
/* fixed costs in a narrow card: the name gets the whole first line, the amount and Edit / Remove share the second */
@container (max-width: 600px) {
  .l7.st7 #st7-fixed .l7-tbl tr { grid-template-columns: minmax(0, 1fr) auto; gap: 6px 12px; }
  .l7.st7 #st7-fixed .l7-tbl tbody th { grid-column: 1 / -1; max-width: none; }
  .l7.st7 #st7-fixed .l7-tbl td.keep { align-items: flex-start; }
  .l7.st7 #st7-fixed .l7-tbl td.keep::before { content: none; }
  .l7.st7 #st7-fixed .l7-tbl td.keep:last-child { align-items: flex-end; }
}

/* connections */
.st7-cons { list-style: none; margin: 0; padding: 0 12px 8px; display: grid; }
.st7-cons li { display: grid; grid-template-columns: minmax(180px, 1fr) 232px minmax(0, 1.5fr) 184px; align-items: center; gap: 12px 20px; min-height: 64px; padding: 10px 0; border-top: 1px solid var(--line); }
.st7-cons li:first-child { border-top: 0; }
.st7-cn { display: flex; align-items: center; gap: 12px; min-width: 0; }
.st7-logo { display: grid; place-items: center; width: 40px; height: 40px; flex: none; border-radius: var(--r3); background: var(--tile); box-shadow: var(--sh-tile); }
.st7-cd { display: flex; flex-direction: column; gap: 2px; font-size: var(--t1); color: var(--muted); min-width: 0; overflow-wrap: anywhere; }
.st7-cd b { color: var(--ink); font-weight: 600; }
.st7-cd .bad { display: inline-flex; gap: 6px; align-items: flex-start; color: var(--bad); }
.st7-cd .bad .ic { width: 14px; height: 14px; flex: none; margin-top: 1px; }
.st7-cx { justify-self: end; }
@media (max-width: 900px) { .st7-cons li { grid-template-columns: minmax(0, 1fr) auto; } .st7-cd { grid-column: 1 / -1; } .st7-cx { grid-column: 1 / -1; justify-self: start; } .st7-cx:empty { display: none; } }

/* hands off */
.st7-ho { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px 24px; padding: 4px 12px 16px; }
.st7-big { font-family: var(--display); font-size: var(--t4) !important; font-weight: 700; letter-spacing: -.02em; line-height: 1.1; }

/* the switch (role=switch): flat track, a knob that slides; ember when on */
.st7-swl { display: flex; align-items: center; justify-content: space-between; gap: 16px; cursor: pointer; }
.st7-swl > span { display: grid; gap: 2px; }
.st7-swl b { font-size: var(--t2); font-weight: 600; color: var(--ink); }
.st7-swl small { font-size: var(--t1); color: var(--muted); }
.st7-sw { position: relative; flex: none; width: 52px; height: 32px; border-radius: var(--pill); border: 1px solid color-mix(in oklab, var(--ink) 16%, transparent);
  background: color-mix(in oklab, var(--ink) 10%, var(--surface)); cursor: pointer; transition: background-color var(--d-fast) var(--ease-out), transform var(--d-press) var(--ease-out); }
.st7-sw i { position: absolute; top: 3px; left: 3px; width: 24px; height: 24px; border-radius: 50%; background: var(--surface); box-shadow: 0 1px 3px var(--shade-s);
  transition: transform var(--d-fast) var(--spring); }
.st7-sw[aria-checked='true'] { background: var(--ember); border-color: var(--ember-lo); }
.st7-sw[aria-checked='true'] i { transform: translateX(20px); }
.st7-sw:active { transform: scale(.97); }
.st7-sw:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
.st7-sw[disabled] { opacity: .5; cursor: not-allowed; }

/* the before and after review, and the cost sheet */
.st7-ask7 { display: grid; gap: 16px; }
.st7-diff { list-style: none; margin: 0; padding: 4px 16px; border-radius: var(--r2); background: var(--tile); box-shadow: var(--sh-tile); }
.st7-diff li { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; padding: 12px 0; border-top: 1px solid var(--line); font-size: var(--t2); }
.st7-diff li:first-child { border-top: 0; }
.st7-diff li > span { flex-basis: 100%; font-size: var(--t1); font-weight: 600; color: var(--ink-2); }
.st7-diff s { color: var(--muted); text-decoration-thickness: 1px; font-variant-numeric: tabular-nums; }
.st7-diff b { color: var(--ink); font-weight: 600; font-variant-numeric: tabular-nums; }
.st7-diff .ic { width: 14px; height: 14px; color: var(--muted); }
.st7-diff small { flex-basis: 100%; font-size: var(--t1); color: var(--muted); }
.st7-form { display: grid; gap: 16px; }
.st7-two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; align-items: start; }
.st7-two > div { display: grid; gap: 4px; justify-items: start; }
.st7-two > div > .l7-field { width: 100%; }
.st7-form .st7-err { margin: 0; }

/* the phone bar sits at the bottom edge: the save bar stays above it */
@media (max-width: 767px) { .st7-save.dirty { bottom: calc(136px + env(safe-area-inset-bottom, 0px)); } }
@media (max-width: 600px) {
  .st7-krow, .st7-krow[data-n] { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .st7-krow > .l7-tile, .st7-krow[data-n] > .l7-tile { grid-column: auto; }
  .st7-krow > .l7-tile:last-child:nth-child(odd), .st7-krow[data-n] > .l7-tile:last-child:nth-child(odd) { grid-column: 1 / -1; }
  .st7-fields, .st7-fields.three, .st7-two { grid-template-columns: minmax(0, 1fr); }
  .st7-save { padding: 12px; }
  .st7-save .sp { display: none; }
  .st7-count { flex-basis: 100%; }
  .st7-save .l7-btn.yes { flex: 1; }
  .st7-rule { line-height: 2.6; }
  .st7-ni { font-size: 16px; }
}
@media (prefers-reduced-motion: reduce) { .st7-sw, .st7-sw i { transition: none; } }
`;
export function addSt7Css() { addStyles('st7-css', ST7_CSS); }
