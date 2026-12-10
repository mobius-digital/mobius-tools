/* Creative > What works, the new look: the page's own layout (the parts' styles live in v7-system.css). Added only in the
   new look, by ww7.js. */
export const WW7_CSS = `
.l7-ww { display: grid; gap: var(--gap); }
.l7-ww-shpic .l7-at-open { display: none; }
.l7-ww-tools { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin: 4px 0 20px; }
.l7-ww-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.l7-ww-more { display: flex; justify-content: center; margin-top: 20px; }
.l7-ww-more:empty { display: none; }
.l7-ww-seg { margin: 0 0 12px; }
.l7-ww-tire .l7-bars { margin-top: 8px; }
.l7-ww-tools .l7-dd { width: auto; min-width: 180px; }
.l7-ww-watch .l7-tbl th > span { display: block; max-width: none; white-space: normal; }
/* the tired-ads table: one line per ad, a 40px picture beside its name */
.l7-ww-adc { display: flex; flex-wrap: nowrap; align-items: center; gap: 12px; min-width: 0; font-weight: 600; }
.l7-ww-adc img, .l7-ww-ph { flex: none; width: 40px; height: 40px; border-radius: 8px; object-fit: cover; background: var(--sunk); border: 1px solid var(--line); }
.l7-ww-ph { display: grid; place-items: center; color: var(--muted); }
.l7-ww-ph svg { width: 18px; height: 18px; }
.l7-ww-adn { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.l7-ww-wtbl td { white-space: nowrap; vertical-align: middle; }
.l7-ww-wtbl tbody th { width: 100%; max-width: 0; }
.l7-ww-wtbl tbody th .l7-ww-adc { display: flex; overflow: visible; white-space: nowrap; }
.l7-ww-wtbl tbody th .l7-ww-ph { display: grid; }
.l7-ww-wtbl tbody th > span:has(.l7-ww-adc) { overflow: visible; }
.l7-ww-wtbl .l7-btn { min-height: 36px; height: 36px; }
.l7-ww-src { margin: 0; font-size: var(--t1); color: var(--ink-2); line-height: 1.45; }
/* tiles: label, number, one line, top aligned */
.l7-ww .l7-krow .l7-tile { display: flex; flex-direction: column; justify-content: flex-start; align-items: stretch; }
.l7-ww-one { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.l7-ww-sheet { display: grid; gap: 24px; }
.l7-ww-shtop { display: grid; grid-template-columns: 220px minmax(0, 1fr); gap: 20px; align-items: start; }
.l7-ww-shpic .l7-at-body { display: none; }
.l7-ww-shfacts { display: grid; gap: 10px; min-width: 0; }
.l7-ww-shfacts > a { font-size: var(--t1); color: var(--ink-2); overflow-wrap: anywhere; }
.l7-ww-tired { display: flex; gap: 10px; align-items: flex-start; margin: 0; padding: 12px 14px; border-radius: var(--r3); background: var(--sunk); font-size: var(--t2); color: var(--ink); line-height: 1.45; }
.l7-ww-tired svg { flex: none; width: 18px; height: 18px; margin-top: 2px; color: var(--ink-2); }
.l7-ww-wtbl .l7-tbl { max-height: none; }
.l7-ww-stack { display: none; list-style: none; margin: 0; padding: 0; }
.l7-ww-sli { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 10px; border-top: 1px solid var(--line); }
.l7-ww-stack li:first-child { border-top: 0; }
.l7-ww-sdo .l7-btn { min-height: 36px; height: 36px; padding: 0 12px; font-size: var(--t1); }
.l7-ww-sdo .l7-btn svg { display: none; }
.l7-ww-srow { display: block; min-width: 0; width: 100%; padding: 10px 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.l7-ww-srow:focus-visible { outline: none; box-shadow: var(--focus); border-radius: var(--r2); }
.l7-ww-sname { display: grid; gap: 2px; min-width: 0; }
.l7-ww-sname small { font-size: var(--t1); font-weight: 400; color: var(--ink-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
/* the ad sheet: Pause / Turn on and Make a new version stay in reach, pinned to the sheet's bottom edge */
.l7-ww-sheet > .l7-sh-foot { position: sticky; bottom: -12px; z-index: 2; margin: 0 -24px -24px; padding: 12px 24px; justify-content: flex-start; background: var(--surface-b); border-top: 1px solid var(--line); }
.l7-ww-sheet > .l7-sh-foot { flex-wrap: nowrap; gap: 8px; }
.l7-ww-sheet > .l7-sh-foot .l7-btn { white-space: nowrap; flex: none; }
.l7-ww-deep { justify-self: start; display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 0; border: 0; background: none; font: inherit; font-size: var(--t2); font-weight: 600; color: var(--ink); text-decoration: underline; text-decoration-color: var(--line-strong); text-underline-offset: 3px; cursor: pointer; }
.l7-ww-deep svg { width: 15px; height: 15px; }
@media (hover: hover) { .l7-ww-deep:hover { text-decoration-color: currentColor; } }
.l7-ww-deep:focus-visible { outline: none; box-shadow: var(--focus); border-radius: var(--r1); }
@media (max-width: 767px) { .l7-ww-sheet > .l7-sh-foot { bottom: calc(-16px - env(safe-area-inset-bottom)); padding-bottom: calc(12px + env(safe-area-inset-bottom)); } }
/* How long an ad lasts: the ages over the goal cost per sale */
.l7-ww-tire .l7-col.over .l7-bar { background: var(--bad); opacity: .78; }
.l7-ww-tire .l7-col.over.hot .l7-bar, .l7-ww-tire .l7-col.over.sel .l7-bar { opacity: 1; }
/* the two cards side by side are one height */
.l7-ww .l7-pair { align-items: stretch; }
.l7-ww .l7-pair > .l7-card { height: 100%; }
.l7-ww-groups .l7-card-h { row-gap: 10px; }
@media (max-width: 640px) { .l7-ww-seg { width: 100%; } }
@media (max-width: 899px) { .l7-ww-wtbl { display: none; } .l7-ww-stack { display: block; } }
@media (max-width: 640px) { .l7-ww-shtop { grid-template-columns: minmax(0, 1fr); } .l7-ww-shpic { max-width: none; } }
/* the group and age tables: real column headers whenever the card is wider than a phone column; they stack only under
   360px of card width, the name on its own line and every number under it */
@container (min-width: 361px) {
  :is(.l7-ww-groups, .l7-ww-tire) .l7-tbl thead { position: static; width: auto; height: auto; overflow: visible; clip: auto; }
  :is(.l7-ww-groups, .l7-ww-tire) .l7-tbl tr { display: table-row; padding: 0; border: 0; }
  :is(.l7-ww-groups, .l7-ww-tire) .l7-tbl tbody th, :is(.l7-ww-groups, .l7-ww-tire) .l7-tbl tbody td { display: table-cell; height: 32px; padding: 0 12px; border-bottom: 1px solid var(--line); }
  :is(.l7-ww-groups, .l7-ww-tire) .l7-tbl td.keep { display: table-cell; font-weight: 400; color: var(--ink-2); }
  :is(.l7-ww-groups, .l7-ww-tire) .l7-tbl td.keep::before { content: none; }
}
.l7-ww-groups .l7-tbl tbody tr { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.l7-ww-tire .l7-tbl tbody tr { grid-template-columns: repeat(3, minmax(0, 1fr)); }
:is(.l7-ww-groups, .l7-ww-tire) .l7-tbl tbody tr > th { grid-column: 1 / -1; }
/* a phone: the four tiles are one compact strip (label and number, no line under), so the ad wall starts in view */
@media (max-width: 767px) {
  .l7-ww .l7-krow { gap: 8px; }
  .l7-ww .l7-krow .l7-tile { padding: 10px 12px; gap: 0; min-height: 0; }
  .l7-ww .l7-krow .l7-tile > .l7-lbl { min-height: 0; font-size: var(--t1); }
  .l7-ww .l7-krow .l7-tile > .l7-lbl > span:first-child { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .l7-ww .l7-krow .l7-tile .l7-num { font-size: var(--t3); margin-top: 2px; line-height: 1.2; }
  .l7-ww .l7-krow .l7-tile > :not(.l7-lbl):not(.l7-num) { display: none; }
  .l7-ww .l7-krow .l7-tile:last-child:nth-child(odd) { grid-column: auto; }
}
@media (min-width: 768px) and (max-width: 1099px) { .l7-ww .l7-krow { grid-template-columns: repeat(2, minmax(0, 1fr)); } .l7-ww .l7-krow .l7-tile:last-child:nth-child(odd) { grid-column: 1 / -1; } }
.l7-ww .l7-ww-off { left: 8px; right: auto; }
.l7-ww .l7-ww-wall .l7-ad-st { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 12px; }
.l7-ww .l7-ww-yday { font-weight: 600; }
/* every platform (2026-12-10): the platform chips, the sort and Tiles / List together, Google's mark on a tile */
.l7-ww-plat:not(:empty) { margin: 0 0 12px; }
.l7-ww-tr { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.l7-ww .l7-ww-gtag { display: inline-flex; align-items: center; gap: 4px; left: 8px; right: auto; }
.l7-ww .l7-ww-gtag svg { width: 14px; height: 14px; }
.l7-ww-heads { margin: 0; padding-left: 18px; display: grid; gap: 4px; font-size: var(--t2); }
.l7-ww .l7-ww-wall + .cx-note, .l7-ww .l7-ww-wall ~ .cx-note { margin-top: 12px; }
`;
