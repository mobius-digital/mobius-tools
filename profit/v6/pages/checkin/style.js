/* Buying check-in styles: the approved mock (2026-12-09, dark ember, Bricolage Grotesque + Onest) on the v7 tokens,
   everything under .ci. Green and red only for goal state and the tags; ember on the open brand and the glow. */
import { addStyles } from '../../kit.js';

const CSS = `
.ci{font-family:var(--sans);color:var(--ink);font-size:var(--t2);line-height:1.45;padding-bottom:40px}
.ci *{box-sizing:border-box;min-width:0}
.ci h1,.ci h2,.ci .big,.ci .v{font-family:var(--display)}
.ci button{font:inherit;color:inherit;border:1px solid transparent;background:none;cursor:pointer}
.ci :is(button,a,[tabindex]):focus-visible{outline:2px solid var(--ink);outline-offset:3px}
.ci .good{color:var(--good)}.ci .bad{color:var(--bad)}.ci .warn{color:#D9962B}
.ci-top{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px}
.ci-top h1{font-size:var(--t4);font-weight:800;letter-spacing:-.02em;margin:0}
.ci-seg{display:inline-flex;gap:2px;padding:3px;border-radius:var(--pill);background:var(--tile-b);box-shadow:var(--sh-sunk)}
.ci-seg button{min-height:34px;padding:0 14px;border-radius:var(--pill);font-size:var(--t1);font-weight:600;color:var(--muted)}
.ci-seg button[aria-pressed="true"]{background:var(--ember);color:var(--on-ember)}
.ci-asof{font-size:var(--t1);color:var(--muted);margin-left:auto}
.ci-chips{display:flex;gap:10px;overflow-x:auto;padding:2px 2px 10px;margin:0 -2px 6px;scroll-snap-type:x proximity}
.ci-chip{flex:1 0 150px;max-width:220px;scroll-snap-align:start;text-align:left;background:linear-gradient(180deg,var(--surface),var(--surface-b));border-radius:var(--r2);box-shadow:var(--sh-card);padding:11px 14px;position:relative;transition:transform var(--d-press) var(--ease-out)}
.ci-chip:active{transform:scale(.98)}
.ci-chip[aria-pressed="true"]{box-shadow:0 0 0 2px var(--ember),0 10px 30px -12px color-mix(in oklab,var(--ember) 60%,transparent)}
.ci-chip .n{font-weight:600;font-size:var(--t1);display:block;padding-right:58px}
.ci-chip .v{font-size:var(--t4);font-weight:800;margin-top:2px;display:block;font-variant-numeric:tabular-nums}
.ci-chip .l{color:var(--muted);font-size:var(--t1);display:block}
.ci-chip .cnt{position:absolute;right:10px;top:10px;background:var(--tile-b);border-radius:var(--pill);font-size:11px;padding:2px 8px;color:var(--muted);font-weight:600}
.ci-chip .cnt.on{background:var(--ember);color:var(--on-ember)}
.ci-grid{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:16px;align-items:start}
.ci-stack{display:flex;flex-direction:column;gap:16px}
.ci-card{background:linear-gradient(180deg,var(--surface),var(--surface-b));border-radius:var(--r1);box-shadow:var(--sh-card);padding:18px}
.ci-card h2{font-size:var(--t3);font-weight:700;margin:0 0 10px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.ci-pill{font-family:var(--sans);font-size:11px;font-weight:600;background:var(--tile-b);color:var(--muted);padding:2px 8px;border-radius:var(--pill)}
.ci-hero{position:relative;overflow:hidden;isolation:isolate}
.ci-hero::before{content:"";position:absolute;inset:0;z-index:-1;background:radial-gradient(120% 140% at 0% 0%,color-mix(in oklab,var(--ember) 30%,transparent),transparent 55%)}
.ci-k{color:var(--muted);font-size:var(--t1);font-weight:600}
.ci .big{font-size:56px;font-weight:800;letter-spacing:-.03em;line-height:1;font-variant-numeric:tabular-nums;margin:4px 0}
.ci-row{display:flex;gap:22px;flex-wrap:wrap;margin-top:12px}
.ci-stat .v{font-size:var(--t4);font-weight:700;display:block;font-variant-numeric:tabular-nums}
.ci-stat .l{color:var(--muted);font-size:var(--t1)}
.ci-say{margin:12px 0 0;font-size:var(--t2)}
.ci-funnel{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
.ci-f{background:var(--tile-b);border-radius:var(--r2);padding:9px 8px;text-align:center;border:1px solid transparent}
.ci-f .v{font-weight:700;font-size:var(--t3);display:block;font-variant-numeric:tabular-nums}
.ci-f .l{color:var(--muted);font-size:11px;display:block}
.ci-f .r{font-size:11px;display:block;margin-top:2px;color:var(--ink-2)}
.ci-f.brk{border-color:var(--bad);background:var(--bad-bg)}
.ci-f.na{opacity:.5}
.ci-diag{margin:10px 0 0;font-size:var(--t1);background:var(--tile-b);border-radius:var(--r2);padding:9px 12px}
.ci-attr{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.ci-a{background:var(--tile-b);border-radius:var(--r2);padding:11px}
.ci-a .v{font-size:var(--t3);font-weight:700;display:block;font-variant-numeric:tabular-nums}
.ci-a .l{color:var(--muted);font-size:var(--t1)}
.ci-a.third{opacity:.8}
.ci-read{margin:8px 0 0;font-size:var(--t1);color:var(--muted)}
.ci-move{display:flex;gap:10px;align-items:flex-start;padding:11px 0;border-top:1px solid var(--line)}
.ci-move:first-child{border-top:0;padding-top:2px}
.ci-thumb{width:40px;height:50px;border-radius:8px;object-fit:cover;background:var(--tile-b);flex:none}
.ci-tag{font-size:11px;font-weight:700;padding:3px 8px;border-radius:var(--pill);white-space:nowrap;margin-top:2px;flex:none}
.t-raise,.t-on{background:var(--good-bg);color:var(--good)}.t-cut,.t-off{background:var(--bad-bg);color:var(--bad)}
.t-new{background:color-mix(in oklab,#D9962B 18%,transparent);color:#D9962B}.t-done,.t-hold{background:var(--tile-b);color:var(--muted)}
.ci-move .d{flex:1;font-size:var(--t2)}
.ci-move .w{color:var(--muted);font-size:var(--t1);margin-top:2px}
.ci-yn{display:flex;gap:6px;flex:none}
.ci-btn{min-height:36px;padding:0 13px;border-radius:12px;background:var(--btn-a);font-weight:700;font-size:var(--t1);transition:transform var(--d-press) var(--ease-out)}
.ci-btn:active{transform:scale(.95)}
.ci-btn.y{background:var(--ember);color:var(--on-ember)}
.ci-btn:disabled{opacity:.5;cursor:not-allowed;transform:none}
.ci-said{font-size:var(--t1);color:var(--muted);flex:none;max-width:42%;text-align:right}
.ci-said b{color:var(--ink)}
.ci-said button{text-decoration:underline;color:var(--muted);padding:0 0 0 6px}
.ci-note{font-size:var(--t1);color:var(--muted);margin:0}
.ci-miss{margin:0 0 12px;padding:10px 14px;border-radius:var(--r2);background:color-mix(in oklab,#D9962B 14%,transparent);font-size:var(--t1)}
.ci-rules{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.ci-rules ol,.ci-rules ul{padding-left:18px;margin:6px 0 0}.ci-rules li{margin:5px 0}
.ci-rules table{width:100%;border-collapse:collapse;font-size:var(--t1);margin-top:6px}
.ci-rules td,.ci-rules th{text-align:left;padding:7px 6px;border-top:1px solid var(--line);vertical-align:top}
.ci-rules th{color:var(--muted);font-weight:600}
.ci-rules .wide{grid-column:1/-1}
.ci-q{display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-top:1px solid var(--line)}
.ci-q:first-of-type{border-top:0}
.ci-q .d{flex:1}.ci-q .who{color:var(--muted);font-size:var(--t1);margin-top:3px}
.ci-btn[aria-pressed="true"].y{box-shadow:0 0 0 2px var(--good)}.ci-btn[aria-pressed="true"].n{background:var(--bad);color:#fff}
@media (max-width:900px){.ci-grid,.ci-rules{grid-template-columns:1fr}.ci-asof{margin-left:0;width:100%}}
@media (max-width:600px){
  .ci .big{font-size:44px}.ci-funnel{grid-template-columns:repeat(4,minmax(0,1fr))}.ci-f .r{display:none}
  .ci-attr{grid-template-columns:1fr 1fr 1fr}.ci-a .v{font-size:var(--t2)}
  .ci-move{flex-wrap:wrap}.ci-yn,.ci-said{margin-left:auto}.ci-said{max-width:100%}
  .ci-row{gap:14px}.ci-card{padding:14px}
}
`;
export const css = () => addStyles("ci-css", CSS);
