/* All brands (and Clients and Team, which share the table and strip): the page's own CSS. */
import { addStyles } from '../../kit.js';

const CSS = `
.ab{display:grid;gap:var(--sp-6);min-width:0}
.ab>*{min-width:0}
.ab-strip{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:var(--sp-3)}
.ab-fig{display:grid;gap:2px;padding:16px 18px;border-radius:var(--r-card);background:var(--surface);box-shadow:var(--sh-1);color:inherit;text-decoration:none;min-width:0}
.ab-fig .l{font-size:var(--fs-12);font-weight:500;color:var(--muted)}
.ab-fig .v{font-family:var(--display);font-size:var(--fs-24);line-height:var(--lh-24);font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
.ab-fig .s{font-size:var(--fs-12);color:var(--muted)}
a.ab-fig:hover{box-shadow:var(--sh-2)}
.ab-card{border-radius:var(--r-card);background:var(--surface);box-shadow:var(--sh-1);overflow:hidden}
.ab-card>header{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 12px;padding:16px 20px 10px}
.ab-card>header h3{margin:0;font-size:var(--fs-16);font-weight:600}
.ab-card>header p{margin:0;font-size:var(--fs-13);color:var(--muted)}
.ab-scroll{overflow-x:auto}
.ab-t{width:100%;border-collapse:collapse;font-size:var(--fs-14)}
.ab-t th{position:sticky;top:0;background:var(--surface);text-align:right;font-size:var(--fs-12);font-weight:600;color:var(--muted);padding:8px 14px;border-bottom:1px solid var(--line);white-space:nowrap}
.ab-t th:first-child,.ab-t td:first-child{text-align:left;padding-left:20px}
.ab-t td{padding:10px 14px;border-top:1px solid var(--line);text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.ab-t tbody tr{cursor:pointer}
@media (hover:hover){.ab-t tbody tr:hover{background:var(--row-hover)}}
.ab-t tfoot td{background:var(--surface-2);font-weight:600;border-top:1px solid var(--line-strong)}
.ab-t td.l{text-align:left}
.ab-name{display:inline-flex;align-items:center;gap:10px;color:inherit;text-decoration:none;font-weight:600;max-width:240px}
.ab-name span{overflow:hidden;text-overflow:ellipsis}
.ab-name:hover span{text-decoration:underline}
.ab-sw{width:12px;height:12px;border-radius:4px;background:var(--dot,var(--faint));flex:none}
.ab-st{font-size:var(--fs-12);font-weight:400;color:var(--muted)}
.ab-q{color:var(--muted);font-weight:400}
.ab-link{color:inherit;text-decoration:none;font-weight:600}
.ab-link:hover{text-decoration:underline}
.ab-link.zero{color:var(--muted);font-weight:400}
.ab-mer{display:inline-grid;gap:4px;justify-items:end;min-width:120px}
.ab-rail{position:relative;width:120px;height:6px;border-radius:3px;background:var(--data-track)}
.ab-rail i{position:absolute;left:0;top:0;bottom:0;border-radius:3px;background:var(--data)}
.ab-rail i.under{background:none;box-shadow:inset 0 0 0 1.5px var(--data)}
.ab-rail b{position:absolute;top:-3px;bottom:-3px;width:2px;background:var(--ch-goal);left:62.5%}
.ab-list{display:none}
.ab-item{display:grid;gap:10px;padding:14px 16px;border-top:1px solid var(--line);color:inherit;text-decoration:none}
.ab-item-h{display:flex;align-items:center;gap:10px;min-width:0}
.ab-item-h>:last-child{margin-left:auto}
.ab-figs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 14px}
.ab-figs span{display:grid;gap:1px;min-width:0}
.ab-figs small{font-size:var(--fs-12);color:var(--muted)}
.ab-figs b{font-size:var(--fs-14);font-variant-numeric:tabular-nums}
.ab-note{margin:0;font-size:var(--fs-13);color:var(--muted)}
.ab-note{margin:0;font-size:var(--fs-12)}
.ab-warn{margin:0;padding:10px 14px;border-radius:12px;background:var(--warn-bg);color:var(--warn);font-size:var(--fs-13)}
@media (max-width:759px){
  .ab-scroll{display:none}
  .ab-list{display:block}
  .ab-strip{grid-template-columns:repeat(2,minmax(0,1fr))}
  .ab-fig .v{font-size:var(--fs-20)}
}`;
export const style = () => addStyles('ab-css', CSS);
