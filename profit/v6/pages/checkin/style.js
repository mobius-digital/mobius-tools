/* Buying check-in: layout only. Every button, card, tile, chip, state, table, search and select is a v7 part
   (v7-system.css); this file only places them: the top row, the brand tiles, the MER strip, the account list's
   columns (the header sticks while scrolling; on a phone the columns fold into one line under the name and the pill
   stays on the right), the call strip, the write lines, the funnel tiles, the ad cards and the lower sections.
   Colors are the kit's tokens only (good, bad, muted, ink); no shapes of its own. */
import { addStyles } from '../../kit.js';

const COLS = 'minmax(0,2.4fr) repeat(6,minmax(64px,.8fr)) minmax(156px,1.2fr)';
const CSS = `
.ci7-bbar{display:flex;align-items:center;gap:8px 12px;flex-wrap:wrap;flex:1 1 360px;min-width:0}
.ci7-bbar .l7-dd{width:auto;min-width:240px;flex:0 1 340px}
.ci7-store{padding:12px}
.ci7-stiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.ci7-tsub{margin-top:6px;min-width:0}
.ci7-stiles>*{min-width:0}
.ci7-tsub .l7-state{white-space:normal}
.l7-card.ci7-store > p.ci7-online{margin:12px 0 4px;padding:0 16px;font-variant-numeric:normal}
.ci7-online b{color:var(--ink-2);font-weight:600}
.ci7-nw{white-space:nowrap}
.ci7-other.far .ci7-on{color:var(--ink);font-weight:700}
.ci7-plat{display:grid;gap:12px;min-width:0}
.ci7-plat>*,#ci7-platbody>*{min-width:0}
.ci7-plath{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex-wrap:wrap}
.ci7-sech{margin:0;font-size:var(--t4,24px);font-family:var(--display,inherit)}
.ci7-pad{padding:0 12px 12px;margin:0}
.ci7-crcall{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 12px 12px;flex-wrap:wrap}
.ci7-crs{list-style:none;margin:0;padding:0 12px 8px}
.ci7-cr{display:grid;grid-template-columns:minmax(0,2fr) repeat(4,minmax(72px,auto));gap:8px 16px;align-items:center;padding:10px 0;border-top:1px solid var(--line)}
.ci7-crneed{grid-column:1/-1}
.ci7-week{list-style:none;margin:0 12px 12px;padding:0;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}
.ci7-week li{display:flex;flex-direction:column;gap:2px;padding:8px;min-width:0;font-size:var(--t1)}
.ci7-week li b{font-size:var(--t1)}
.ci7-week li span{overflow-wrap:anywhere}
.ci7-week li.is-today{box-shadow:inset 0 0 0 1.5px var(--ink)}
.ci7-lstage{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.ci7-goes{display:flex;align-items:center;gap:6px}
.ci7-goes .ic{width:14px;height:14px}
.ci7-colh{display:flex;justify-content:space-between;align-items:center}
.ci7-colh em{font-style:normal;color:var(--muted)}
.ci7-pcard{display:grid;gap:2px;width:100%;text-decoration:none;color:inherit;padding:10px 12px}
.ci7-pcard b{font-weight:600;overflow-wrap:anywhere}
.ci7-pcard.is-late{box-shadow:inset 3px 0 0 var(--bad)}
.ci7-colnone{margin:4px 0}
@media (max-width:1100px){.ci7-week{grid-template-columns:repeat(4,minmax(0,1fr))}}
@media (max-width:767px){
  .ci7-stiles{grid-template-columns:1fr 1fr}
  .ci7-bbar .l7-dd{min-width:0;flex:1 1 100%}
  .ci7-week{grid-template-columns:1fr 1fr}
  .ci7-cr{grid-template-columns:minmax(0,1fr) auto auto}
  .ci7-cr .ci7-name{grid-column:1/-1}
}
.ci7{padding-bottom:40px;min-width:0}
.ci7-bsub{display:flex;flex-direction:column;gap:4px}
.ci7-bneed{font-size:var(--t1);color:var(--muted)}
.ci7-bneed.is-need{color:var(--ink);font-weight:600}
.ci7-facts{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:2px}
.ci7-facts li{line-height:1.4}
.ci7-odd{margin:2px 0 0;padding:8px 10px;line-height:1.45}
.ci7-weekl{list-style:none;margin:0 12px 8px;padding:0;display:flex;flex-direction:column;gap:4px}
.ci7-cardlink{font-weight:600;color:inherit;text-decoration:none;overflow-wrap:anywhere}
.ci7-cardlink:hover{text-decoration:underline}
.ci7-top{display:flex;align-items:center;gap:12px 16px;flex-wrap:wrap;margin-bottom:var(--gap)}
.ci7-asof{margin-left:auto}
.ci7-brands{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px;margin-bottom:var(--gap)}
.ci7 .ci7-brands .l7-tile[aria-pressed="true"]{box-shadow:inset 0 0 0 2px var(--ink)}
.ci7-bsub{margin-top:6px}
.ci7-mer{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,2fr);gap:12px 20px;align-items:center;padding:16px}
.ci7-merrow{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:4px 0}
.ci7-big{font-size:var(--t5,40px);line-height:1}
.ci7-mert{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.ci7-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;padding:0 12px 12px}
.ci7-acct{padding-bottom:8px}
.ci7-tools{display:flex;align-items:center;gap:8px 12px;flex-wrap:wrap;padding:0 12px 8px}
.ci7-chead,.ci7-crow{display:grid;grid-template-columns:${COLS};gap:8px;align-items:center;padding:8px 12px}
.ci7-chead{font-size:var(--t1);color:var(--muted);font-weight:600;border-bottom:1px solid var(--line)}
.ci7-chead span:not(:first-child){text-align:right}
.ci7-camp{border-bottom:1px solid var(--line)}
.ci7-crow{width:100%;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;min-height:56px}
@media (hover:hover){.ci7-crow:hover{background:color-mix(in oklab,var(--ink) 4%,transparent)}}
.ci7-name{display:flex;flex-direction:column;gap:2px;min-width:0}
.ci7-name b{overflow-wrap:anywhere;font-weight:600}
.ci7-ph{display:none}
.ci7-n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.ci7-pill{display:flex;justify-content:flex-end}
.ci7-cpa{display:inline-flex;align-items:center;gap:2px}
.ci7-cpa .ic{width:12px;height:12px}
.ci7-cpa.is-good{color:var(--good)}
.ci7-cpa.is-bad{color:var(--bad)}
.ci7-cpa.is-thin{color:var(--muted)}
.ci7-strip{padding:0 12px 12px;display:flex;flex-direction:column;gap:6px}
.ci7-line{margin:0;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.ci7-line.is-quiet{color:var(--muted)}
.ci7-line.is-bad{color:var(--bad)}
.ci7-line .ic{width:16px;height:16px}
.ci7-winrow{display:grid!important;grid-template-columns:56px 1fr auto;gap:12px;align-items:center}
.ci7-winth .ad-th{width:56px;aspect-ratio:4/5}
@media (max-width:640px){.ci7-winrow{grid-template-columns:56px 1fr}.ci7-winrow>.ci7-acts{grid-column:1/-1}}
.ci7-money{grid-column:1/-1;width:100%;border-collapse:collapse;margin-top:12px;font-size:var(--t2, 14px)}
.ci7-money th,.ci7-money td{padding:6px 10px;text-align:right}
.ci7-money thead th{font-weight:600}
.ci7-money tbody th{text-align:left;font-weight:500}
.ci7-pick{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:4px}
.ci7-pick label{display:flex;align-items:center;gap:10px;min-height:36px;padding:4px 8px;cursor:pointer}
.ci7-pick input{width:18px;height:18px;flex:none}
.ci7-pn{font-weight:600;flex:1;min-width:0;overflow-wrap:anywhere}
.ci7-changed,.ci7-since{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0}
.ci7-acts{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.ci7-why{padding:4px 12px 16px;display:flex;flex-direction:column;gap:12px}
.ci7-call{display:flex;flex-direction:column;gap:8px}
.ci7-call p{margin:0}
.ci7-picker{display:flex;align-items:center;gap:8px 12px;flex-wrap:wrap}
.ci7-pct{width:96px;flex:none}
.ci7-writes{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}
.ci7-w{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(120px,auto) minmax(0,1.6fr) auto;gap:4px 12px;align-items:center;padding:8px 0;border-top:1px solid var(--line)}
.ci7-wn{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
.ci7-wv{font-variant-numeric:tabular-nums;white-space:nowrap}
.ci7-w.is-cut .ci7-wv{color:var(--bad)}
.ci7-wb{display:flex;justify-content:flex-end}
.ci7-risk{margin:0}
.ci7-h3{font-size:var(--t2);font-weight:600;margin:0 0 6px}
.ci7 .l7-card > .ci7-h3{padding:12px 12px 0}
.ci7-list{padding:0 12px 4px 30px;margin:0}
.ci7-list li{margin:6px 0;color:var(--ink-2)}
.ci7-list b{color:var(--ink);font-weight:600}
.ci7-chart{display:flex;flex-direction:column;gap:6px}
.ci7-scope{margin-bottom:-6px}
.ci7-steps{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:8px}
.ci7-step{text-align:left;display:flex;flex-direction:column;gap:4px;cursor:pointer;min-height:44px}
.ci7 .ci7-step.is-on{box-shadow:inset 0 0 0 2px var(--ink)}
.ci7-step .l7-state{font-size:var(--t1);padding:2px 8px 2px 4px;align-self:flex-start}
.ci7-win{display:flex;flex-direction:column;gap:2px;font-size:var(--t1);color:var(--muted)}
.ci7-win span{display:flex;justify-content:space-between;gap:6px}
.ci7-win b{color:var(--ink);font-weight:600;font-variant-numeric:tabular-nums}
.ci7-ads{display:flex;flex-direction:column;gap:8px}
.ci7-adsh{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.ci7-adg{display:flex;flex-direction:column;gap:6px}
.ci7-adcards{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px}
.ci7-adc{display:flex;flex-direction:column;gap:0;overflow:hidden}
.ci7-adc .ad-th{aspect-ratio:4/5;max-height:260px}
.ci7-fstep{display:inline-grid;grid-template-columns:auto auto;align-items:baseline;justify-content:end;column-gap:6px;row-gap:3px;white-space:nowrap}.ci7-fstep .ci7-fbar{grid-column:1/-1;grid-row:2;display:block;height:4px;overflow:hidden;background:var(--sunk);box-shadow:var(--sh-sunk)}.ci7-fstep .ci7-fbar i{display:block;height:100%;background:var(--ink-2)}.ci7-fstep.low .ci7-fbar i,.ci7-fbr.low .ci7-bar i,.ci7-fline .ci7-fbar.low i{background:var(--bad)}.ci7-fstep.low small,.ci7-fstep .ci7-flow,.ci7-fbr.low small,.ci7-fline small.low{color:var(--bad);font-weight:600}.ci7-fstep b{font-weight:inherit;min-width:2.6em;text-align:right}.ci7-fstep small{font-size:var(--t1);color:var(--muted);min-width:4.2em;text-align:right}
.ci7-src{max-width:none}
.ci7-fun{display:flex;flex-direction:column;gap:3px;margin-top:4px}.ci7-funh{font-size:var(--t1);font-weight:600}.ci7-funrow{display:grid;grid-template-columns:72px minmax(0,1fr);gap:6px;align-items:baseline;font-size:var(--t1)}.ci7-funrow .ci7-fstep{justify-content:flex-start}.ci7-funrow .ci7-fstep b{text-align:left;min-width:3em;font-variant-numeric:tabular-nums}
.ci7-fline{display:flex;flex-wrap:wrap;column-gap:12px}.ci7-fpair{white-space:nowrap}.ci7-fpair small{font-size:var(--t1);color:var(--muted);margin-left:5px}.ci7-fline .ci7-funh{grid-column:1/-1;color:var(--muted)}
.ci7 .l7-tbl thead th:first-child,.ci7 .l7-tbl tbody th:has(.ci7-tnth){min-width:200px;padding-top:6px;padding-bottom:6px}.ci7 .l7-tbl tbody th .ci7-tnth .ci7-tnt{white-space:normal;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;text-overflow:clip}
.ci7-adb{all:unset;box-sizing:border-box;text-align:left;display:flex;flex-direction:column;gap:6px;cursor:pointer;min-height:44px;padding:10px 12px 12px}
.ci7 .l7-tbl tbody th .ci7-tn.ci7-tnth{display:grid;grid-template-columns:40px 1fr;column-gap:10px;align-items:center}.ci7 .l7-tbl tbody th .ci7-tnth .ci7-tnt{grid-row:1/4;align-self:center}
.ci7 .l7-tbl td:last-child{padding-right:14px}
.ci7-tnth>:not(.ci7-th):not(.ad-pth){grid-column:2}
.ci7-th{grid-row:1/span 3;width:40px;height:50px;overflow:hidden;display:grid;place-items:center;padding:0;border:0;position:relative}
.ci7-th img{width:100%;height:100%;object-fit:cover}
.ci7-noth{opacity:.55;display:grid;place-items:center;width:100%;height:100%}.ci7 .l7-tbl tbody th span.ci7-th,.ci7 .l7-tbl tbody th span.ci7-noth{display:grid;place-items:center}
.ci7-adb .l7-state{align-self:flex-start;font-size:var(--t1);padding:2px 8px 2px 4px}
.ci7-bars{display:flex;flex-direction:column;gap:3px}
.ci7-barrow{display:grid;grid-template-columns:72px minmax(0,1fr) 28px;gap:6px;align-items:center;font-size:var(--t1)}
.ci7-barrow b{text-align:right;font-variant-numeric:tabular-nums}
.ci7-barrow.ci7-fbr{grid-template-columns:72px minmax(0,1fr) 28px;row-gap:1px}.ci7-fbr small{grid-column:2/-1;margin-top:-1px;font-size:var(--t1);color:var(--muted);white-space:nowrap;font-variant-numeric:tabular-nums}
.ci7-bar{display:block;height:6px;background:color-mix(in oklab,var(--ink) 8%,transparent)}
.ci7-bar i{display:block;height:100%;background:var(--ink-2)}
.ci7-adacts{display:inline-flex;align-items:center;gap:4px}
.ci7-am-a{display:inline-grid;place-items:center;width:44px;height:44px;color:var(--ink-2)}
.ci7-am{margin:0}
.ci7-am a{display:inline-flex;align-items:center;gap:6px;min-height:44px;color:var(--ink)}
.ci7-am .ic,.ci7-am-a .ic{width:16px;height:16px}
.ci7-empty{padding:16px 12px}
.ci7-links{display:flex;flex-direction:column;gap:8px}
.ci7-week{list-style:none;margin:0;padding:0 12px 12px;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}
.ci7-week li{display:flex;flex-direction:column;gap:2px;padding:8px;background:var(--sunk);min-width:0;overflow-wrap:anywhere}
.ci7 .ci7-week li.is-today{box-shadow:inset 0 0 0 2px var(--ink)}
.ci7-launch,.ci7-clist,.ci7-changes{list-style:none;margin:0;padding:0 12px 8px}
.ci7-lrow{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(170px,auto) minmax(150px,auto) minmax(200px,1fr);gap:8px 12px;align-items:center;padding:8px 0;border-top:1px solid var(--line)}
.ci7-field{display:flex;flex-direction:column;gap:2px;min-width:0}
.ci7-date{height:44px}
.ci7-crow2{display:flex;align-items:center;justify-content:space-between;gap:8px 16px;flex-wrap:wrap;padding:8px 0;border-top:1px solid var(--line)}
.ci7-crow2 .ci7-name{flex:1 1 280px}
.ci7-chans{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;padding:0 12px 12px}
.ci7-chan{display:flex;flex-direction:column;gap:8px}
.ci7-changes li{display:flex;flex-direction:column;gap:2px;padding:8px 0;border-top:1px solid var(--line)}
.ci7-changes .l7-state{margin-left:8px}
textarea.ci7-no{width:100%;height:auto;padding:10px 14px;margin-top:8px}
@media (max-width:1100px){
  .ci7-steps{grid-template-columns:repeat(4,minmax(0,1fr))}
  .ci7-lrow{grid-template-columns:minmax(0,1fr) auto}
}
.ci7 .l7-tbl tbody th .ci7-tn{display:flex;flex-direction:column;gap:4px;min-width:0;white-space:normal;overflow:visible}
.ci7 .l7-tbl tbody th .ci7-ph{display:none}
.ci7 .l7-tbl tbody th .ci7-ph span{display:inline;white-space:normal;overflow:visible}
.ci7 .l7-tbl tbody th .ci7-ph .l7-state{display:inline-flex;white-space:nowrap;align-self:flex-start}
.ci7 .l7-tbl tbody th .ci7-ph .l7-btn{display:inline-flex}
.ci7 .ci7-camp .l7-tbl{max-height:none}
@media (max-width:767px){
  .ci7 .l7-acts .l7-btn{min-height:44px;min-width:44px}
  .ci7-asof{margin-left:0;width:100%}
  .ci7-brands{grid-template-columns:repeat(2,minmax(0,1fr))}
  .ci7-mer{grid-template-columns:minmax(0,1fr)}
  .ci7-chead{display:none}
  .ci7-crow{grid-template-columns:minmax(0,1fr) auto}
  .ci7-crow .ci7-n{display:none}
  .ci7-ph{display:block}
  .ci7-w{grid-template-columns:minmax(0,1fr) auto}
  .ci7-wnote{grid-column:1/-1}
  .ci7-wb{grid-column:1/-1;justify-content:stretch}
  .ci7-wb .l7-btn{flex:1}
  .ci7-steps{grid-template-columns:repeat(2,minmax(0,1fr))}
  .ci7-week{grid-template-columns:repeat(2,minmax(0,1fr))}
  .ci7-lrow{grid-template-columns:minmax(0,1fr) auto}
  .ci7-lrow .ci7-field{grid-column:1/-1}
  .ci7-acts .l7-btn{min-height:44px}
  .ci7 .l7-tbl tbody th .ci7-ph{display:block;white-space:normal;overflow:visible;font-weight:500}
  .ci7 .l7-tbl tbody th:has(.ci7-tn){grid-column:1/-1;max-width:none}
  .ci7 .l7-tbl.compact tbody th,.ci7 .l7-tbl.compact tbody td{height:auto}
  .ci7 .l7-tbl tbody th span.ci7-ph:has(.l7-state),.ci7 .l7-tbl tbody th span.ci7-ph:has(.l7-btn){display:flex;gap:8px;flex-wrap:wrap}
  .ci7 .l7-tbl tbody th span.ci7-ph.ci7-fline{display:grid;grid-template-columns:76px 40px minmax(0,1fr);column-gap:10px;row-gap:2px;align-items:baseline}
  .ci7 .l7-tbl tbody th span.ci7-fline .ci7-fn{text-align:right;font-weight:600;color:var(--ink);font-variant-numeric:tabular-nums}
  .ci7 .l7-tbl tbody th span.ci7-fline small{font-size:var(--t1);color:var(--muted);font-variant-numeric:tabular-nums}
  .ci7 .l7-tbl tbody th span.ci7-fline .ci7-fbar{grid-column:3;display:block;height:3px;max-width:140px;margin:1px 0 3px;background:color-mix(in oklab,var(--ink) 8%,transparent)}.ci7 .l7-tbl tbody th span.ci7-fline .ci7-fbar i{display:block;height:100%;background:var(--ink-2)}
  .ci7 .l7-tbl tbody th .ci7-tn.ci7-tnth{align-items:start}.ci7 .l7-tbl tbody th span.ci7-fline small.low,.ci7 .l7-tbl tbody th span.ci7-fline .ci7-flow{color:var(--bad);font-weight:600;font-style:normal}.ci7 .l7-tbl tbody th span.ci7-fline .ci7-fbar.low i{background:var(--bad)}.ci7 .l7-tbl tbody th .ci7-tnth .ci7-tnt{grid-row:auto;align-self:start}
  .ci7 .l7-tbl tbody th .ci7-tn .l7-btn{min-height:44px}
}
.ci7-nd{margin-left:10px;font-weight:500}
.ci7-goalh{display:flex;gap:12px;justify-content:space-between;align-items:flex-start;flex-wrap:wrap}
.ci7-goalh h2{margin:0 0 4px;font-size:18px}
.ci7-goalf{display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end;margin-top:12px}
.ci7-goalf .l7-in{width:140px}
.ci7-goalb{display:flex;gap:8px}
.ci7-goalerr:empty{display:none}
.ci7-go-list{display:grid;gap:10px;margin-top:8px}
.ci7-go{padding:12px 14px;min-width:0}
.ci7-go-list>li{min-width:0}
.ci7-goh{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.ci7-goh .ci7-name{flex:1 1 220px;display:grid;gap:2px}
.ci7-gowait{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.ci7-gob{display:grid;gap:12px;margin-top:12px}
.ci7-goads{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:6px;overscroll-behavior-x:contain}
.ci7-goad{flex:none;width:140px;scroll-snap-align:start;display:grid;gap:4px}
.ci7-goad .ad-th{aspect-ratio:4/5;width:140px}
.ci7-goad.is-blocked{opacity:.8;cursor:default}
.ci7-goad{align-content:start}
.ci7-goadl{display:flex;gap:6px;align-items:flex-start;font-size:13px;font-weight:600;line-height:1.3}
.ci7-goadl{cursor:pointer;min-height:44px}
.ci7-goadl input{width:20px;height:20px;flex:none;margin:0}
.ci7-gonote{font-size:12px}
.ci7-gopick{display:flex;gap:14px;flex-wrap:wrap;align-items:flex-start}
.ci7-gowhere{flex:1 1 300px}
.ci7-gopick .ci7-field{display:grid;gap:6px}
.ci7-gofoot{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding-top:4px}
.ci7-gofoot .l7-wn{flex:1 1 240px}
.ci7-gowarn{margin:0}
.ci7-making{margin-top:12px;padding:0 12px}
.ci7-storef{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 16px;padding:0 16px}
.ci7-storef .ci7-making{margin:0;padding:0;min-width:0;max-width:100%;overflow-x:auto}
.ci7-storef .ci7-making[open]{flex:1 1 100%}
.ci7-fold{list-style:none;display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:600}
.ci7-fold::-webkit-details-marker{display:none}
.ci7-fold svg{flex:none;transition:transform .16s ease}
details[open]>.ci7-fold svg{transform:rotate(90deg)}
@media (prefers-reduced-motion:reduce){.ci7-fold svg{transition:none}}
.ci7 input[type=checkbox]{accent-color:var(--brand)}
.ci7-rows>.ci7-camp:last-child{border-bottom:0}
.ci7-plath .l7-tabs{max-width:100%;overflow-x:auto;overscroll-behavior-x:contain}
.ci7 .l7-segc{max-width:100%}
.ci7-gopick>*{min-width:0;max-width:100%}
.ci7-gowhen .l7-segc{flex-wrap:wrap}
.ci7-goh .ci7-name{min-width:0}
.ci7-making>summary{cursor:pointer;font-weight:600;padding:8px 0;min-height:44px;display:flex;align-items:center}
.ci7-team{padding:12px 14px;display:grid;gap:8px;margin-bottom:8px}
.ci7-teamh{display:grid;gap:2px}
.ci7-teamtxt{width:100%;font:inherit;line-height:1.45;resize:vertical;min-height:72px}
.ci7-teamb{display:flex;justify-content:flex-end}
.ci7-board{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;margin-top:10px;padding:0 12px 12px}
@media (max-width:900px){.ci7-board{grid-template-columns:1fr 1fr}}
@media (max-width:520px){.ci7-board{grid-template-columns:1fr}}
.ci7-col{display:grid;gap:6px;align-content:start;min-width:0}
.ci7-colcards{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.ci7-colcards li{display:grid;gap:2px;justify-items:start;min-width:0}
.ci7-colcards .ci7-cardlink{overflow-wrap:anywhere}
.ci7-chan2{padding:12px 14px;display:grid;gap:6px;margin-top:8px}
.ci7-orow{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 12px;align-items:center;padding:8px 0}
.ci7-orow>.l7-wn{grid-column:1/-1}
@media (max-width:520px){.ci7-orow{grid-template-columns:1fr}}
.ci7-score{margin-top:12px}
.ci7-score>summary{cursor:pointer;font-weight:600;padding:8px 0;min-height:44px;display:flex;align-items:center}
@media (max-width:640px){
  .ci7-goads{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));overflow:visible;scroll-snap-type:none}
  .ci7-goad{width:auto}
  .ci7-gowhere{flex:1 1 100%}
  .ci7-goh{flex-wrap:nowrap;align-items:flex-start}
  .ci7-goh .ci7-name{flex:1 1 0}
  .ci7 .ci7-week{display:flex;flex-wrap:wrap}
  .ci7 .ci7-week li{flex:1 1 140px}
  .ci7 .ci7-week li:not(.has):not(.is-today){display:none}
}
`;
export const css = () => addStyles('ci7-css', CSS);
