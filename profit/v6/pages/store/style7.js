/* Store pages on v7: the few page-level layout rules the kit does not carry (the page column, the tile row, the
   two-across pairs, the quiet note lines, the page preview in a sheet). Tokens from v7-system.css only. */
import { addStyles } from '../../kit.js';
import { h } from '../../kit/v7-dom.js';

const CSS = `
.l7.st7 { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; padding-top: 8px; }
.st7 .l7-hero-n { padding-right: 12px; }
.st7-say { margin: 0 12px 16px; max-width: 62ch; font-size: 15px; line-height: 1.5; color: var(--ink-2); }
.st7-scope { margin: 12px 12px 0; font-size: 12px; color: var(--muted); }
.st7-note { margin: 16px 0 0; font-size: 12px; line-height: 1.5; color: var(--muted); }
.st7-note.off { color: var(--ink-2); }
/* audit B-19: the period-before marker is one dashed ink outline in every bar, the same as the legend's dashed box
   (the kit draws a solid ground-colored line inside a bar that beat it; Reports overrides it the same way) */
.st7 .l7-prev, .st7 .l7-legend .ds { border-color: color-mix(in oklab, var(--ink) 55%, transparent); }
.st7 .l7-col.up .l7-prev { z-index: 2; border: 0; border-top: 2px dashed color-mix(in oklab, var(--ink) 72%, transparent); border-radius: 0; }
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
/* Funnel: a real narrowing funnel (bars centered, as wide as their share of the first step), the drop between steps */
.st7-nf { list-style: none; margin: 4px 0 0; padding: 0 12px; display: flex; flex-direction: column; }
.st7-nf-step { display: grid; grid-template-columns: minmax(140px, 200px) minmax(0, 1fr); gap: 16px; align-items: center; min-height: 56px; }
.st7-nf-l { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.st7-nf-l span { font-size: 13px; color: var(--ink-2); }
.st7-nf-l b { font-size: 20px; font-weight: 650; color: var(--ink); }
.st7-nf-l small { font-size: 12px; color: var(--muted); }
.st7-nf-t { display: flex; justify-content: center; height: 32px; }
.st7-nf-t i { display: block; height: 100%; border-radius: 8px; background: color-mix(in oklab, var(--ink) 62%, var(--surface)); transition: width .4s cubic-bezier(.2,.8,.2,1); }
.st7-nf-drop { display: flex; align-items: center; gap: 10px; margin-left: min(216px, 30%); padding: 6px 0 6px 14px; border-left: 2px dashed var(--line); font-size: 13px; color: var(--muted); }
.st7-nf-drop.big { border-left: 3px solid var(--ember, #F26411); color: var(--ink); font-weight: 600; font-size: 15px; padding-top: 10px; padding-bottom: 10px; }
.st7-nf-drop b { font-size: 12px; font-weight: 600; padding: 2px 8px; border-radius: 999px; color: var(--ember-ink, var(--ink)); background: color-mix(in oklab, var(--ember, #F26411) 16%, transparent); }
/* Fix this first: the page's ember moment, its own card */
.st7 .st7-fix { align-self: start; }
.st7 .st7-fix > :not(.l7-card-h) { margin-left: 12px; margin-right: 12px; }
.st7 .l7-card.st7-fix > p { margin-left: 12px; margin-right: 12px; padding-left: 0; padding-right: 0; }
.st7 .st7-fix-k { display: block; font-size: 13px; font-weight: 600; color: var(--ink-2); margin-top: 4px; }
.st7 .st7-fix-n { display: block; font-size: 34px; line-height: 1.1; font-weight: 700; margin: 6px 0 12px; color: var(--ink); }
.st7 .st7-fix-p { font-size: 15px; line-height: 1.5; color: var(--ink); max-width: 46ch; }
.st7 button.st7-link { all: unset; display: inline-flex; align-items: center; min-height: 44px; margin-top: 8px; font-size: 14px; font-weight: 600; color: var(--ink); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.st7 button.st7-link:focus-visible { outline: 2px solid var(--ember, #F26411); outline-offset: 2px; border-radius: 4px; }
/* Store line charts: ink, not ember (ember marks the one thing to act on) */
.st7 .l7-linec .l7-hsv .sl { stroke: var(--ink); }
.st7 .l7-hstats { margin-top: 8px; }
.st7 .l7-tile .l7-lbl { flex-wrap: wrap; row-gap: 4px; }
/* Conversion by day: the line alone, no filled area on a 0 to 3% axis */
.st7-cday .l7-hsv .sa { display: none; }
/* Website: plain signed change under a tile; the list and the open page share one height */
.st7 .st7-delta { font-variant-numeric: tabular-nums; color: var(--ink-2); }
.st7-web { align-items: start; }
/* Products: Turn off the ads of a product with no stock */
.st7-pause { margin: 0 0 16px; padding: 14px 16px; border-radius: 12px; border: 1px solid color-mix(in oklab, var(--ember, #F26411) 45%, var(--line)); background: color-mix(in oklab, var(--ember, #F26411) 6%, transparent); }
.st7-pause p { font-size: 14px; line-height: 1.5; color: var(--ink); }
.st7-pause-a { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin-top: 10px; }
.st7-pause-q { font-size: 14px; color: var(--ink-2); }
.st7-low li { display: flex; flex-direction: column; align-items: flex-start; }
.st7-low li > .l7-btn { margin: 0 0 10px 4px; }
/* Products: What moved, two lists in one card */
.st7-mv2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; padding: 0 8px; }
.st7-mvh h3 { margin: 0 0 4px; font-size: 13px; font-weight: 600; color: var(--muted); }
.st7-mvbar { grid-column: 1 / -1; position: relative; height: 4px; border-radius: 2px; background: color-mix(in oklab, var(--ink) 8%, transparent); margin-top: 6px; }
.st7-mvbar i { position: absolute; inset: 0 auto 0 0; border-radius: 2px; background: color-mix(in oklab, var(--ink) 55%, var(--surface)); }
.st7-mvbar em { position: absolute; top: -3px; width: 2px; height: 10px; margin-left: -1px; background: var(--muted); }
/* Products: a mover's line */
.st7-mv { list-style: none; margin: 0; padding: 0; }
.st7-mv li + li { border-top: 1px solid var(--line); }
.st7-mv li > button:not(.l7-btn) { all: unset; box-sizing: border-box; width: 100%; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 12px; padding: 10px 4px; min-height: 44px; cursor: pointer; border: 1px solid transparent; border-radius: 10px; }
.st7-mv li > button:not(.l7-btn):hover { background: color-mix(in oklab, var(--ink) 4%, transparent); }
.st7-mv li > button:not(.l7-btn):focus-visible { outline: 2px solid var(--ember, #F26411); outline-offset: 2px; }
.st7-mv b { font-size: 14px; font-weight: 600; color: var(--ink); }
.st7-mv small { grid-column: 1; font-size: 12px; color: var(--muted); }
.st7-mv .l7-state { grid-row: 1 / span 2; grid-column: 2; align-self: center; }
.st7 .st7-who .l7-splits > div + div { margin-top: 16px; }
/* chips and tile labels wrap instead of clipping or widening the page (tablet and phone) */
.st7 .l7-tile .l7-state, .st7 .l7-hstat .l7-state { white-space: normal; max-width: 100%; }
.st7 .l7-tile .l7-lbl > span:first-child { white-space: normal; overflow: visible; text-overflow: clip; }
/* review 12-05: kv well needs air around it in the open-page panel */
.st7-detail .l7-kv { margin: 0 0 4px; } .st7-h3.gap { margin-top: 24px; }
/* tablet: Store tables wrap their headers and cells instead of scrolling sideways */
@media (min-width: 768px) and (max-width: 1000px) {
  .st7 .l7-tbl { max-height: none; overflow: visible; }
  .st7 .l7-tbl td:has(.l7-state) { grid-column: 1 / -1; }
  .st7 .l7-tbl td:empty, .st7 .l7-tbl td.st7-none { display: none; }
  .st7 .l7-tbl thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  .st7 .l7-tbl tr { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px 16px; padding: 12px; border-bottom: 1px solid var(--line); }
  .st7 .l7-tbl tbody th, .st7 .l7-tbl tbody td, .st7 .l7-tbl tfoot th, .st7 .l7-tbl tfoot td { height: auto; padding: 0; border: 0; position: static; }
  .st7 .l7-tbl tbody th, .st7 .l7-tbl tfoot th { grid-column: 1 / -1; max-width: none; }
  .st7 .l7-tbl td, .st7 .l7-tbl td.n { display: flex; flex-direction: column; align-items: flex-start; justify-content: space-between; text-align: left; white-space: normal; color: var(--ink); }
  .st7 .l7-tbl td::before { content: attr(data-label); font-size: 12px; color: var(--muted); }
}
@media (min-width: 1001px) and (max-width: 1180px) { .st7 .l7-tbl thead th, .st7 .l7-tbl td { white-space: normal; padding: 0 8px; line-height: 1.3; } .st7 .l7-tbl thead th { height: auto; padding-top: 8px; padding-bottom: 8px; vertical-align: bottom; } .st7 .l7-tbl tbody th { max-width: 180px; padding: 0 8px; } }
@media (max-width: 1000px) { .st7-grid > [class*='st7-w'] { grid-column: span 12; } .st7-detail { display: none; } .st7-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); } .st7 .l7-hstats { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 767px) {
  .st7-pair { grid-template-columns: minmax(0, 1fr); }
  .st7-tiles { gap: 8px; }
  .st7-tiles > :last-child:nth-child(odd) { grid-column: 1 / -1; }
  .st7-prev { grid-template-columns: minmax(0, 1fr); }
  .st7-mv2 { grid-template-columns: minmax(0, 1fr); gap: 16px; }
  .st7-nf-step { grid-template-columns: minmax(0, 1fr); gap: 6px; min-height: 0; padding: 6px 0; }
  .st7-nf-t { height: 28px; }
  .st7-nf-drop { margin-left: 8px; }

  .st7-say { margin: 0 12px 12px; }
  .st7 .l7-hstat .l7-state { font-size: 12px; align-items: flex-start; padding: 4px 8px 4px 6px; line-height: 1.35; }
  .st7 .l7-hstat .l7-state .ic { width: 14px; height: 14px; margin-top: 1px; flex: none; }
}
/* phone and narrow boxes: a state pill (Biggest leak) takes its own line under the name, never over a number */
@media (max-width: 767px) { .st7 .l7-tbl td:empty { display: none; } .st7 .l7-tbl td.keep:has(.l7-state) { grid-column: 1 / -1; grid-row: 2; align-items: flex-start; } .st7 .l7-tbl td.keep:has(.l7-state)::before { display: none; } }
@container (max-width: 600px) { .st7 .l7-tbl td.keep:has(.l7-state) { grid-column: 1 / -1; grid-row: 2; align-items: flex-start; } .st7 .l7-tbl td.keep:has(.l7-state)::before { display: none; } }
`;
export const addStore7Css = () => addStyles('store-pages-v7', CSS);

/** Each Store tab names its own question (DESIGN.md 5i: every page names its question; one line shared by four tabs
    said nothing about the tab you were on, review 2026-12-06). */
const ASK = {
  sales: 'How much is the shop selling, and which way is it going?',
  products: 'What sells, what is rising, and what is running out?',
  website: 'Which pages turn visits into orders?',
  funnel: 'Where do visitors drop before they buy?',
};
export const storeAsk = tab => h('div', { class: 'st7-ask' }, h('b', null, ASK[tab] || 'Is the shop selling, and what is selling?'));

