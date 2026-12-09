/* Buying check-in: layout only. Every button, card, tile, chip, state and table is a v7 part (v7-system.css); this
   file only places them (the top row, the brand tiles, the step row, the held list) and marks the open brand and the
   weak funnel step. No colors of its own: ink for the open brand, the bad token for the weak step. */
import { addStyles } from '../../kit.js';

const CSS = `
.ci7{padding-bottom:40px}
.ci7-top{display:flex;align-items:center;gap:12px 16px;flex-wrap:wrap;margin-bottom:var(--gap)}
.ci7-asof{margin-left:auto}
.ci7 .ci7-brands .l7-tile[aria-pressed="true"]{box-shadow:inset 0 0 0 2px var(--ink)}
.ci7-bsub{display:flex;flex-wrap:wrap;gap:4px 10px;margin-top:6px}
.ci7-bsub b{color:var(--ink);font-weight:600}
.ci7 .l7-move .l7-acts{justify-content:flex-start}
.ci7 .l7-move .l7-acts .l7-btn.yes,.ci7 .l7-move .l7-acts .l7-btn.no{flex:0 0 auto;min-width:104px}
.ci7-held{padding:8px 0 0}
.ci7-heldh{display:flex;align-items:center;gap:8px;padding-bottom:4px}
.ci7-sech{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;margin:16px 4px -8px}
.ci7-sech h2{font-family:var(--display);font-size:var(--t3);font-weight:700}
.ci7-why{display:flex;flex-direction:column;gap:var(--gap)}
.ci7-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px}
.ci7-tiles.ci7-3{grid-template-columns:repeat(3,minmax(0,1fr))}
.ci7-tiles .ci7-hero{grid-column:span 2}
.ci7-steps{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px}
.ci7-steps .l7-tile{height:100%}
.ci7 .ci7-steps .l7-tile.ci7-weak{box-shadow:inset 0 0 0 1.5px var(--bad)}
.ci7-steps .l7-tile.ci7-na .l7-num{color:var(--muted)}
.ci7-steps .l7-state{font-size:var(--t1);padding:2px 8px 2px 4px;margin-top:4px}
.ci7-list{padding:0 12px 4px 30px;margin:0}
.ci7-list li{margin:6px 0;color:var(--ink-2)}
.ci7-list b{color:var(--ink);font-weight:600}
.ci7-h3{font-size:var(--t2);font-weight:600;padding:12px 12px 0}
textarea.ci7-no{width:100%;height:auto;padding:10px 14px;margin-top:8px}
@media (max-width:1100px){.ci7-steps{grid-template-columns:repeat(4,minmax(0,1fr))}}
@media (max-width:767px){
  .ci7-asof{margin-left:0;width:100%}
  .ci7-steps{grid-template-columns:repeat(2,minmax(0,1fr))}
  .ci7-tiles.ci7-3{grid-template-columns:minmax(0,1fr)}
  .ci7-tiles .ci7-hero{grid-column:1/-1}
  .ci7 .l7-move .l7-acts .l7-btn.yes,.ci7 .l7-move .l7-acts .l7-btn.no{flex:1}
}
`;
export const css = () => addStyles('ci7-css', CSS);
