/* Creative > What works, the new look: the page's own layout (the parts' styles live in v7-system.css). Added only in the
   new look, by ww7.js. */
export const WW7_CSS = `
.l7-ww { display: grid; gap: var(--gap); }
.l7-ww-shpic .l7-at-open { display: none; }
.l7-ww-tools { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin: 4px 0 20px; }
.l7-ww-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.l7-ww-more { display: flex; justify-content: center; margin-top: 20px; }
.l7-ww-more:empty { display: none; }
.l7-ww-seg { margin-left: auto; }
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
/* Make a new version: the ad, the card's name, the brief */
.l7-ww-new { display: grid; gap: 16px; }
.l7-ww-newad { display: flex; align-items: center; gap: 12px; }
.l7-ww-newad img { width: 48px; height: 60px; border-radius: 8px; object-fit: cover; flex: none; }
.l7-ww-newad span { display: grid; gap: 2px; min-width: 0; }
.l7-ww-newad small { color: var(--ink-2); font-size: var(--t1); }
.l7-ww-ta { width: 100%; min-height: 132px; resize: vertical; font: inherit; line-height: 1.5; padding: 10px 12px; }
.l7-ww-err { margin: 0; color: var(--bad); font-size: var(--t2); }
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
.l7-ww-sli { border-top: 1px solid var(--line); padding-bottom: 14px; }
.l7-ww-stack li:first-child { border-top: 0; }
.l7-ww-sdo .l7-btn { width: 100%; justify-content: center; }
.l7-ww-srow { display: grid; gap: 10px; width: 100%; padding: 14px 0 12px; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.l7-ww-srow:focus-visible { outline: none; box-shadow: var(--focus); border-radius: var(--r2); }
.l7-ww-snums { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 0; font-size: var(--t1); }
.l7-ww-snums dt { color: var(--muted); }
.l7-ww-snums dd { margin: 0; font-variant-numeric: tabular-nums; }
.l7-ww-snums small { display: block; color: var(--ink-2); }
.l7-ww-groups .l7-card-h { row-gap: 10px; }
@media (max-width: 640px) { .l7-ww-seg { margin-left: 0; width: 100%; } }
@media (max-width: 899px) { .l7-ww-wtbl { display: none; } .l7-ww-stack { display: block; } }
@media (max-width: 640px) { .l7-ww-shtop { grid-template-columns: 1fr; } .l7-ww-shpic { max-width: 240px; } }
@media (min-width: 768px) and (max-width: 1099px) { .l7-ww .l7-krow { grid-template-columns: repeat(2, minmax(0, 1fr)); } .l7-ww .l7-krow .l7-tile:last-child:nth-child(odd) { grid-column: 1 / -1; } }
`;
