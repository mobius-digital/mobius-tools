/* Store pages on v7: the few page-level layout rules the kit does not carry (the page column, the tile row, the
   two-across pairs, the quiet note lines, the page preview in a sheet). Tokens from v7-system.css only. */
import { addStyles } from '../../kit.js';
import { h } from '../../kit/v7-dom.js';

const CSS = `
.l7.st7 { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; padding-top: 8px; }
.st7 .l7-hero-n { padding-right: 12px; }
.st7-say { margin: 0 12px 16px; max-width: 62ch; font-size: 15px; line-height: 1.5; color: var(--ink-2); }
.st7-scope { margin: 12px 12px 0; font-size: 12px; color: var(--muted); }
.st7-note { margin: 12px 0 0; font-size: 12px; line-height: 1.5; color: var(--muted); }
.st7-note.off { color: var(--ink-2); }
.st7-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--gap); min-width: 0; }
.st7-pair.one { grid-template-columns: minmax(0, 1fr); }
.st7-half { min-width: 0; }
.st7-fig { display: flex; align-items: baseline; flex-wrap: wrap; gap: 8px 12px; margin: 4px 0 12px; }
.st7-figN { font-size: 32px; }
.st7-main { min-width: 0; }
.st7-tiles { display: grid; grid-template-columns: repeat(var(--n, 4), minmax(0, 1fr)); gap: 12px; }
.st7-h3, .l7-sheet .st7-sheet .st7-h3 { margin: 28px 0 10px; font-size: 14px; font-weight: 600; color: var(--ink); }
.st7-sheet .l7-kv { margin-top: 0; }
.st7-link { display: inline-flex; align-items: center; gap: 6px; margin: 12px 0 4px; min-height: 32px; font-size: 14px; font-weight: 600; color: var(--ink); text-decoration: underline; text-underline-offset: 3px; }
.st7-link:focus-visible { outline: 2px solid var(--ember, #F26411); outline-offset: 2px; border-radius: 4px; }
.st7-prev { display: grid; grid-template-columns: 200px minmax(0, 1fr); gap: 16px; align-items: start; }
.st7-prev img { width: 100%; aspect-ratio: 1.91 / 1; object-fit: cover; border-radius: 10px; border: 1px solid var(--line); background: var(--surface-2, var(--line)); display: block; }
.st7-prev h4 { margin: 0 0 4px; font-size: 15px; font-weight: 600; line-height: 1.35; }
.st7-prev p { margin: 0; font-size: 12px; color: var(--muted); overflow-wrap: anywhere; }
.st7-goto { margin: 0; font-size: 14px; color: var(--ink-2); }
.st7-goto a { color: var(--ink); font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
/* the Store question (every Store page) and the page's own part of it */
.st7-ask { margin: 0 12px 4px; display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px; }
.st7-ask b { font-size: 16px; font-weight: 600; color: var(--ink); }
.st7-ask span { font-size: 15px; color: var(--ink-2); }
/* the page grid: 12 columns, cards span by what their data holds (DESIGN.md 5i) */
.st7-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: var(--gap); align-items: start; min-width: 0; }
.st7-grid > * { min-width: 0; }
.st7-w12 { grid-column: span 12; } .st7-w8 { grid-column: span 8; } .st7-w7 { grid-column: span 7; } .st7-w6 { grid-column: span 6; } .st7-w5 { grid-column: span 5; } .st7-w4 { grid-column: span 4; }
.st7-col { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; }
.st7-grid.stretch { align-items: stretch; }
/* Website: the page list and the open page side by side */
.st7-detail { position: sticky; top: 16px; }
.st7-detail .st7-sheet { padding: 0 12px 4px; }
.st7 .l7-rank-r.on { background: color-mix(in oklab, var(--ember, #F26411) 9%, transparent); border-radius: 10px; }
/* Funnel: the funnel beside the leak */
.st7-fun { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); gap: 24px; align-items: start; }
.st7-leak { padding: 16px; border-radius: 14px; border: 1px solid var(--line); background: var(--surface-2, transparent); }
.st7-leak h3 { margin: 0 0 6px; font-size: 13px; font-weight: 600; color: var(--muted); }
.st7-leak p { margin: 0; font-size: 15px; line-height: 1.5; color: var(--ink); }
.st7-leak .st7-big { display: block; font-size: 28px; font-weight: 700; margin: 4px 0 8px; font-variant-numeric: tabular-nums; }
/* Products: a mover's line */
.st7-mv { list-style: none; margin: 0; padding: 0; }
.st7-mv li + li { border-top: 1px solid var(--line); }
.st7-mv button { all: unset; box-sizing: border-box; width: 100%; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 12px; padding: 10px 4px; min-height: 44px; cursor: pointer; border: 1px solid transparent; border-radius: 10px; }
.st7-mv button:hover { background: color-mix(in oklab, var(--ink) 4%, transparent); }
.st7-mv button:focus-visible { outline: 2px solid var(--ember, #F26411); outline-offset: 2px; }
.st7-mv b { font-size: 14px; font-weight: 600; color: var(--ink); }
.st7-mv small { grid-column: 1; font-size: 12px; color: var(--muted); }
.st7-mv .l7-state { grid-row: 1 / span 2; grid-column: 2; align-self: center; }
/* chips and tile labels wrap instead of clipping or widening the page (tablet and phone) */
.st7 .l7-tile .l7-state, .st7 .l7-hstat .l7-state { white-space: normal; max-width: 100%; }
.st7 .l7-tile .l7-lbl > span:first-child { white-space: normal; overflow: visible; text-overflow: clip; }
/* review 12-05: kv well needs air around it in the open-page panel */
.st7-detail .l7-kv { margin: 0 0 4px; } .st7-h3.gap { margin-top: 24px; }
/* tablet: Store tables wrap their headers and cells instead of scrolling sideways */
@media (min-width: 768px) and (max-width: 1000px) {
  .st7 .l7-tbl thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  .st7 .l7-tbl tr { display: grid; grid-template-columns: repeat(auto-fit, minmax(72px, 1fr)); gap: 6px 12px; padding: 12px; border-bottom: 1px solid var(--line); }
  .st7 .l7-tbl tbody th, .st7 .l7-tbl tbody td, .st7 .l7-tbl tfoot th, .st7 .l7-tbl tfoot td { height: auto; padding: 0; border: 0; position: static; }
  .st7 .l7-tbl tbody th, .st7 .l7-tbl tfoot th { grid-column: 1 / -1; max-width: none; }
  .st7 .l7-tbl td, .st7 .l7-tbl td.n { display: flex; flex-direction: column; align-items: flex-start; justify-content: space-between; text-align: left; white-space: normal; color: var(--ink); }
  .st7 .l7-tbl td::before { content: attr(data-label); font-size: 12px; color: var(--muted); }
}
@media (min-width: 1001px) and (max-width: 1180px) { .st7 .l7-tbl thead th, .st7 .l7-tbl td { white-space: normal; padding: 0 8px; line-height: 1.3; } .st7 .l7-tbl thead th { height: auto; padding-top: 8px; padding-bottom: 8px; vertical-align: bottom; } .st7 .l7-tbl tbody th { max-width: 180px; padding: 0 8px; } }
/* Products movers stay two across on tablet; Running out takes the row under them */
@media (min-width: 600px) and (max-width: 1000px) { .st7-grid.keep2 > [class*='st7-w'] { grid-column: span 6; } .st7-grid.keep2 > :nth-child(3):last-child { grid-column: span 12; } }
@media (max-width: 1000px) { .st7-grid > [class*='st7-w'] { grid-column: span 12; } .st7-fun { grid-template-columns: minmax(0, 1fr); } .st7-detail { display: none; } .st7-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); } .st7 .l7-hstats { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 767px) {
  .st7-pair { grid-template-columns: minmax(0, 1fr); }
  .st7-tiles { gap: 8px; }
  .st7-tiles > :last-child:nth-child(odd) { grid-column: 1 / -1; }
  .st7-prev { grid-template-columns: minmax(0, 1fr); }
  .st7-say { margin: 0 12px 12px; }
  .st7 .l7-hstat .l7-state { font-size: 12px; align-items: flex-start; padding: 4px 8px 4px 6px; line-height: 1.35; }
  .st7 .l7-hstat .l7-state .ic { width: 14px; height: 14px; margin-top: 1px; flex: none; }
}
`;
export const addStore7Css = () => addStyles('store-pages-v7', CSS);

/** The one question Store answers, and this page's part of it (DESIGN.md 5i: every page names its question). */
const PART = {
  sales: 'Sales: how much, and which way it is going.',
  products: 'Products: what sells, what is rising, what is fading.',
  website: 'Website: which pages turn visits into orders.',
  funnel: 'Funnel: where visitors drop before they buy, and where to fix it first.',
};
/* the question only: the part line under it was the build brief on the page (audit 2026-12-05); PART stays for aria */
export const storeAsk = tab => h('div', { class: 'st7-ask', title: PART[tab] || null }, h('b', null, 'Is the shop selling, and what is selling?'));
