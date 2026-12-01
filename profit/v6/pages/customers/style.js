/* Customers: the page's own styles (the kit has no tile strip for four tiles, the payback note, the ranked path
   chains or the "How this is counted" footer). */
import { addStyles } from '../../kit.js';

const CSS = `
.cu{display:grid;gap:18px;min-width:0}
.cu > *{min-width:0}
.cu-tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1px;background:var(--line);border-radius:var(--r-card,14px);overflow:hidden;box-shadow:var(--sh-1)}
.cu-tiles > .ht{background:var(--surface);padding:14px 16px 12px;align-content:start}
.cu-say{margin:4px 0 0;font-size:14px;color:var(--ink);max-width:72ch}
.cu-note{margin:6px 0 0;font-size:12.5px;color:var(--muted);max-width:80ch}
.cu-low{display:inline-flex;align-items:center;gap:4px;font-size:12px;color:var(--muted)}
.cu-bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;justify-content:space-between}
.cu-bar .seg{max-width:100%}
.cu-tag{display:inline-block;padding:1px 7px;border-radius:999px;font-size:11.5px;color:var(--muted);box-shadow:inset 0 0 0 1px var(--line);white-space:nowrap}
.cu-chain{display:inline-flex;align-items:center;flex-wrap:wrap;gap:4px}
.cu-chain i{font-style:normal;color:var(--faint)}
.cu-chain span{display:inline-flex;align-items:center;gap:4px}
.cu-counted{margin:0;padding:0 0 0 18px;display:grid;gap:4px;font-size:13px;color:var(--muted)}
.cu-dbl{display:grid;gap:10px}
.cu-dbl-r{display:grid;grid-template-columns:minmax(120px,200px) minmax(0,1fr) 90px;align-items:center;gap:12px;font-size:13.5px}
.cu-dbl-r b{font-variant-numeric:tabular-nums;text-align:right;font-weight:600}
.cu-dbl-r .cu-n{display:inline-flex;align-items:center;gap:6px}
.cu-dbl-r.real{padding-top:8px;box-shadow:inset 0 1px 0 var(--line)}
.cu-flow .flbox{gap:10px}
.cu-flow .chwrap.fl{min-height:420px}
.cu-split{display:grid;gap:8px}
.cu-split-r{display:grid;grid-template-columns:minmax(110px,180px) minmax(0,1fr);gap:12px;align-items:center;font-size:13.5px}
.cu-fold summary{cursor:pointer;font-weight:600;font-size:14px}
.cu-fold ul{margin:8px 0 0;padding-left:18px;display:grid;gap:4px;font-size:13px;color:var(--muted)}
@media (max-width:900px){.cu-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:600px){
  .cu-dbl-r{grid-template-columns:minmax(0,1fr) 70px}
  .cu-dbl-r .bk-h{grid-column:1 / -1;grid-row:2}
  .cu-split-r{grid-template-columns:minmax(0,1fr)}
  .cu-flow .chwrap.fl{min-height:0}
}
`;
export const customersStyles = () => addStyles('customers-v6', CSS);
