/* Store pages on v7: the few page-level layout rules the kit does not carry (the page column, the tile row, the
   two-across pairs, the quiet note lines, the page preview in a sheet). Tokens from v7-system.css only. */
import { addStyles } from '../../kit.js';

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
/* chips and tile labels wrap instead of clipping or widening the page (tablet and phone) */
.st7 .l7-tile .l7-state, .st7 .l7-hstat .l7-state { white-space: normal; max-width: 100%; }
.st7 .l7-tile .l7-lbl > span:first-child { white-space: normal; overflow: visible; text-overflow: clip; }
@media (max-width: 1000px) { .st7-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); } .st7 .l7-hstats { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 767px) {
  .st7-pair { grid-template-columns: minmax(0, 1fr); }
  .st7-tiles { gap: 8px; }
  .st7-tiles > :last-child:nth-child(odd) { grid-column: 1 / -1; }
  .st7-prev { grid-template-columns: minmax(0, 1fr); }
  .st7-say { margin: 0 4px 12px; }
}
`;
export const addStore7Css = () => addStyles('store-pages-v7', CSS);
