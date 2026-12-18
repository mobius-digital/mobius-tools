/* Morning report styles: the approved mock (2026-12-08), on the v7 tokens, everything under .mr. The detail opens in
   the shared sheet (kit/v7.js sheet7) widened by .mr-sheet. Six type sizes, ember only on the glow, the primary button
   and the best bar; green and red only for goal state. */
import { addStyles } from '../../kit.js';

const CSS = `
.mr{--gap:16px;font-family:var(--sans);color:var(--ink);font-size:var(--t2);line-height:1.45;padding-bottom:48px}
.mr *{box-sizing:border-box;min-width:0}
.mr .num{font-family:var(--display);font-variant-numeric:tabular-nums;letter-spacing:-.02em;line-height:1}
.mr .num small{font-family:var(--sans);font-weight:500;font-size:var(--t2);opacity:.62;letter-spacing:0;margin-left:1px}
.mr .g{color:var(--good)}.mr .b{color:var(--bad)}
.mr .lab{font-size:var(--t1);font-weight:600;color:var(--muted)}
.mr button:not(.l7-btn){font:inherit;color:inherit;border:1px solid transparent;background:none;cursor:pointer}
.mr button.l7-btn{font-family:inherit;cursor:pointer}
.mr :is(button,a,[tabindex]):focus-visible{outline:2px solid var(--ink);outline-offset:3px}

.mr-hero{position:relative;border-radius:var(--r1);overflow:hidden;background:var(--glow-ground);box-shadow:var(--sh-card);color:var(--hero-ink);padding:28px 32px 30px;isolation:isolate}
.mr-hero::before,.mr-hero::after{content:"";position:absolute;inset:-20%;z-index:-1;pointer-events:none}
.mr-hero::before{background:radial-gradient(42% 58% at 88% 40%,color-mix(in oklab,var(--ember) 62%,#FFD9C4),transparent 72%),radial-gradient(30% 40% at 72% 85%,color-mix(in oklab,var(--ember) 34%,#F9DFE3),transparent 70%),radial-gradient(20% 30% at 92% 30%,color-mix(in oklab,var(--ember) 80%,transparent),transparent 70%);animation:mr-drift 12s ease-in-out infinite alternate}
:root[data-theme="dark"] .mr-hero::before,.l7-dark .mr-hero::before{background:radial-gradient(40% 55% at 88% 40%,color-mix(in oklab,var(--ember) 85%,transparent),transparent 70%),radial-gradient(28% 38% at 80% 70%,color-mix(in oklab,var(--ember) 60%,#FFD884),transparent 70%),radial-gradient(45% 60% at 60% 110%,color-mix(in oklab,var(--ember-lo) 55%,transparent),transparent 70%)}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .mr-hero::before{background:radial-gradient(40% 55% at 88% 40%,color-mix(in oklab,var(--ember) 85%,transparent),transparent 70%),radial-gradient(28% 38% at 80% 70%,color-mix(in oklab,var(--ember) 60%,#FFD884),transparent 70%),radial-gradient(45% 60% at 60% 110%,color-mix(in oklab,var(--ember-lo) 55%,transparent),transparent 70%)}}
.mr-hero::after{background:radial-gradient(55% 70% at 10% 10%,var(--glow-ground),transparent 70%);animation:mr-drift2 9s ease-in-out infinite alternate}
@keyframes mr-drift{to{transform:translate(-3%,2%) scale(1.04)}}
@keyframes mr-drift2{to{transform:translate(2%,1%)}}
@media (prefers-reduced-motion:reduce){.mr-hero::before,.mr-hero::after{animation:none}}
.mr-hero .kick{font-size:var(--t1);font-weight:600;color:var(--hero-ink-2)}
.mr-hero h1{font:800 var(--t5)/1.02 var(--display);letter-spacing:-.03em;margin:8px 0 22px;text-wrap:balance;padding-right:220px}
.mr-lines{display:grid;gap:14px;max-width:min(760px,calc(100% - 240px))}
.mr-line{margin:0;display:grid;grid-template-columns:8em minmax(0,1fr);gap:12px;align-items:baseline;font-size:var(--t3);line-height:1.4}
.mr-line .who{font-size:var(--t1);font-weight:600;color:var(--hero-ink-2)}
.mr-line b{font-family:var(--display);font-weight:700;font-variant-numeric:tabular-nums}
.mr-glass{position:absolute;right:24px;top:24px;width:188px;padding:16px 18px;border-radius:var(--r2);backdrop-filter:blur(18px) saturate(1.3);-webkit-backdrop-filter:blur(18px) saturate(1.3);background:linear-gradient(180deg,rgba(255,255,255,.27),rgba(255,255,255,.10));box-shadow:inset 0 1px 0 rgba(255,255,255,.5),0 0 0 1px rgba(255,255,255,.18),0 18px 40px -18px rgba(0,0,0,.5);text-align:left;color:var(--hero-ink)}
.mr-glass .lab{color:var(--hero-ink-2)}
.mr-glass .num{font-size:var(--t5);font-weight:800;margin:6px 0 4px}
.mr-glass .s{font-size:var(--t1);color:var(--hero-ink-2)}
.mr-when{display:flex;gap:8px;align-items:center;margin:0 0 12px;flex-wrap:wrap}
.mr-seg{display:inline-flex;gap:2px;padding:3px;border-radius:var(--pill);background:var(--tile-b);box-shadow:var(--sh-sunk)}
.mr-seg button{min-height:36px;padding:0 14px;border-radius:var(--pill);font-size:var(--t1);font-weight:600;color:var(--muted)}
.mr-seg button[aria-pressed="true"]{background:var(--act-bg);color:var(--act-ink)}
.mr-asof{font-size:var(--t1);color:var(--muted)}

.mr-ruler{position:static;margin:20px 0 8px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center;padding:8px 8px 8px 20px;border-radius:var(--pill);background:color-mix(in oklab,var(--surface) 88%,transparent);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);box-shadow:var(--sh-tile)}
.mr-ruler .what{font-size:var(--t1);color:var(--muted)}
.mr-ruler .what b{color:var(--ink);font-weight:600}
.mr-cols3{display:flex;gap:6px}
.mr-cols3 span{display:inline-flex;flex-direction:column;justify-content:center;min-height:40px;padding:0 14px;border-radius:var(--pill);background:var(--tile-b);font-size:var(--t1);font-weight:600;line-height:1.25}
.mr-cols3 span i{font-style:normal;font-weight:500;color:var(--muted)}

.mr-sec{margin-top:40px}
.mr-sech{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;margin:0 4px 14px}
.mr-sech h2{font:800 var(--t4)/1.1 var(--display);letter-spacing:-.02em;margin:0}
.mr-sech p{margin:0;color:var(--muted)}
.mr-grid4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
@media (max-width:1399px){.mr-grid4{grid-template-columns:repeat(2,minmax(0,1fr))}}
.mr-card{background:linear-gradient(180deg,var(--surface),var(--surface-b));border-radius:var(--r1);box-shadow:var(--sh-card);padding:20px;text-align:left;width:100%;position:relative;display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;transition:transform var(--d-press) var(--ease-out),background var(--d-fast)}
button.mr-card:active{transform:scale(.985)}
@media (hover:hover){button.mr-card:hover{background:linear-gradient(180deg,color-mix(in oklab,var(--surface) 94%,var(--ink)),var(--surface-b))}}
.mr-card.flagged{box-shadow:0 0 0 1.5px var(--bad),var(--sh-card)}
.mr-card.total{background:var(--sunk);box-shadow:var(--sh-sunk)}
.mr-hd{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:14px}
.mr-hd .nm{font:700 var(--t3) var(--display);letter-spacing:-.01em;line-height:1.2;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.mr-hd .src{font-size:var(--t1);color:var(--muted);white-space:nowrap}
.mr-pill{display:inline-flex;align-items:center;gap:4px;min-height:26px;padding:0 10px;border-radius:var(--pill);font-size:var(--t1);font-weight:600;white-space:nowrap}
.mr-pill.good{background:var(--good-bg);color:var(--good)}.mr-pill.bad{background:var(--bad-bg);color:var(--bad)}.mr-pill.quiet{background:var(--tile-b);color:var(--muted)}
.mr-three{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}
.mr-three > div{padding:0 10px;border-left:1px solid var(--line)}
.mr-three > div:first-child{padding-left:0;border-left:0}
.mr-three .l{font-size:var(--t1);color:var(--muted);white-space:nowrap}
.mr-three .num{font-size:var(--t4);font-weight:700;margin:6px 0;white-space:nowrap}
.mr-three .s{font-size:var(--t1);color:var(--muted);white-space:nowrap;font-variant-numeric:tabular-nums}
.mr-arr{font-size:var(--t1);font-family:var(--sans);margin-left:2px;vertical-align:.5em}
.mr-spark{display:block;width:100%;height:56px;margin-top:16px}
.mr-foot{display:flex;justify-content:space-between;gap:8px;font-size:var(--t1);color:var(--muted);margin-top:4px}
.mr-foot .fl{color:var(--ink);font-weight:600;white-space:nowrap}
.mr-fdot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--bad);margin-right:6px;vertical-align:middle}
.mr-note{margin:8px 0 0;font-size:var(--t1);color:var(--muted)}
.mr-three .mr-on{display:block;margin-top:auto;padding-top:6px;border-top:1px solid var(--line);font-variant-numeric:normal}
.mr-three .l7-tile > .s:has(+ .mr-on){margin-bottom:8px}
.mr-three .mr-onk{display:block;font-size:var(--t1);color:var(--muted);font-weight:400}
.mr-three .mr-on.far{color:var(--ink);font-weight:700;font-size:var(--t2)}
.mr-extra{display:flex;flex-wrap:wrap;gap:4px 18px;margin-top:14px;padding-top:12px;border-top:1px solid var(--line);font-size:var(--t1);color:var(--muted)}
.mr-extra b{font:700 var(--t2) var(--display);color:var(--ink);font-variant-numeric:tabular-nums;margin-left:4px}
.mr-extra b.g{color:var(--good)}.mr-extra b.b{color:var(--bad)}
.mr-off{background:none!important;box-shadow:none!important;border:1.5px dashed var(--line-strong)}
.mr-off .why{margin:0 0 8px;color:var(--muted)}
.mr-off .why b{color:var(--ink)}
.mr-notc{font-size:var(--t1);color:var(--muted);border:1px dashed var(--line-strong);border-radius:var(--pill);padding:2px 10px;white-space:nowrap}
.mr-stack{display:grid;gap:16px;margin-top:16px}
.mr-grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.mr-grid2>.mr-off{align-self:start}
.mr-cardh{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:12px}
.mr-cardh h3{font:700 var(--t3) var(--display);margin:0;letter-spacing:-.01em}
.mr-cardh .s{font-size:var(--t1);color:var(--muted)}
.mr-ans{margin:-4px 0 12px;color:var(--ink-2)}
.mr-rows{list-style:none;margin:0;padding:0}
.mr-rows li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center;padding:10px 0;border-top:1px solid var(--line)}
.mr-rows li:first-child{border-top:0}
.mr-rows .t{font-weight:600}
.mr-rows .t small{display:block;font-weight:500;color:var(--muted);font-size:var(--t1)}
.mr-rows .v{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap;color:var(--muted);font-size:var(--t1)}
.mr-rows .v b{font:700 var(--t3) var(--display);color:var(--ink);margin-right:4px}
.mr-sub{font-weight:600;color:var(--muted);margin:0 0 4px}
.mr-split{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:32px}
.mr-ads{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.mr-sheet .mr-ads{grid-template-columns:minmax(0,1fr)}
.mr-ad{display:grid;grid-template-columns:72px minmax(0,1fr);gap:12px;padding:10px;border-radius:var(--r2);background:linear-gradient(180deg,var(--tile-a),var(--tile-b));box-shadow:var(--sh-tile)}
.mr-thumb{width:72px;aspect-ratio:4/5;border-radius:var(--r3);background:linear-gradient(160deg,color-mix(in oklab,var(--muted) 30%,var(--sunk)),var(--sunk));box-shadow:var(--sh-sunk);position:relative;overflow:hidden}
.mr-thumb img{width:100%;height:100%;object-fit:cover;display:block}
.mr-thumb.v::after{content:"";position:absolute;left:50%;top:50%;transform:translate(-35%,-50%);border-left:12px solid #fff;border-top:8px solid transparent;border-bottom:8px solid transparent;opacity:.8;filter:drop-shadow(0 1px 2px rgba(0,0,0,.5))}
.mr-ad .an{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mr-ad .am{display:grid;grid-template-columns:repeat(3,auto);justify-content:start;gap:2px 16px;margin-top:10px;font-size:var(--t1);color:var(--muted)}
.mr-ad .am b{display:block;font:700 var(--t3) var(--display);color:var(--ink);font-variant-numeric:tabular-nums}
.mr-ad .rk{font-size:var(--t1);font-weight:600;color:var(--muted);margin-bottom:2px}

.mr-flags{padding:8px 20px}
.mr-flag{display:grid;grid-template-columns:10px minmax(0,1fr) auto;gap:14px;align-items:center;padding:14px 0;border-top:1px solid var(--line);border-radius:var(--r3);transition:background var(--d-fast)}
.mr-flag:first-child{border-top:0}
.mr-flag.picking{background:var(--tile-b);margin:0 -12px;padding:14px 12px}
.mr-flag .mk{width:10px;height:10px;border-radius:50%;background:var(--bad);box-shadow:0 0 0 4px var(--bad-bg)}
.mr-flag .ft{font-weight:600}
.mr-flag .ft small{display:block;font-weight:500;color:var(--muted);font-size:var(--t1);margin-top:2px}
.mr-flag .ft .why{display:block;font-weight:500;color:var(--ink-2);font-size:var(--t1);margin-top:2px}
.mr-btns{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.mr-flag.done .mk{background:var(--muted);box-shadow:0 0 0 4px var(--tile-b)}
.mr-flag.done .ft{color:var(--muted)}
.mr-flag .state{font-size:var(--t1);color:var(--muted);text-align:right}
.mr-flag .state b{color:var(--ink)}
.mr-link{color:var(--ink);text-decoration:underline;text-underline-offset:2px;font-weight:600;font-size:var(--t1);margin-left:6px;min-height:36px}
.mr-none{color:var(--muted);margin:12px 0}

.mr-pop{position:absolute;z-index:70;width:380px;padding:16px;border-radius:var(--r2);background:var(--tip-bg);color:var(--ink);border:1px solid var(--line);box-shadow:0 8px 24px var(--shade-s);transform-origin:top right;animation:mr-pop var(--d-fast) var(--ease-out);font-family:var(--sans);font-size:var(--t2)}
@keyframes mr-pop{from{opacity:0;transform:scale(.95)}}
.mr-pop h4{margin:0 0 4px;font:700 var(--t3) var(--display)}
.mr-pop .about{font-size:var(--t1);color:var(--muted);margin:0 0 6px}
.mr-pop .lab{display:block;margin:12px 0 6px;font-size:var(--t1);font-weight:600;color:var(--muted)}
.mr-picks{display:flex;flex-wrap:wrap;gap:6px}
.mr-picks button{min-height:36px;padding:0 12px;border-radius:var(--pill);border:1px solid var(--line);background:var(--btn-a);font-size:var(--t2);font-weight:600;color:var(--ink);cursor:pointer}
.mr-picks button[aria-pressed="true"]{background:var(--act-bg);color:var(--act-ink);border-color:transparent}
.mr-pop textarea{width:100%;min-height:64px;resize:vertical;border-radius:var(--r3);border:1px solid var(--line-strong);background:var(--surface);color:var(--ink);font:inherit;font-size:16px;padding:8px 10px}
.mr-msg{white-space:pre-wrap;margin:0;padding:10px 12px;border-radius:var(--r3);background:var(--sunk);box-shadow:var(--sh-sunk);font-size:var(--t1);color:var(--ink-2);font-family:var(--sans);line-height:1.45;overflow-wrap:anywhere;max-height:220px;overflow-x:hidden;overflow-y:auto}
.mr-pop .go{display:flex;justify-content:space-between;align-items:center;margin-top:14px;gap:10px}
.mr-pop .go small{color:var(--muted);font-size:var(--t1)}
.mr-pop .err{color:var(--bad);font-size:var(--t1);margin:8px 0 0}

.l7-sheet.mr-sheet{width:760px}
/* a Yes or No from the brand sheet opens the Buyer list decision sheet: it sits above this one */
body:has(.l7-sheet.mr-sheet.on) .sheet-host{z-index:96 !important}
.mr-sh{font-family:var(--sans);font-size:var(--t2);color:var(--ink)}
.mr-sh .mr-pill{margin-bottom:12px}
.mr-mt{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
.mr-mt th{font-size:var(--t1);font-weight:600;color:var(--muted);text-align:right;padding:8px 12px;border-bottom:1px solid var(--line)}
.mr-mt th small{display:block;font-weight:500}
.mr-mt th:first-child,.mr-mt td:first-child{text-align:left;padding-left:0}
.mr-mt td{text-align:right;padding:11px 12px;border-bottom:1px solid var(--line);font:700 var(--t3) var(--display)}
.mr-mt td:first-child{font:600 var(--t2) var(--sans);color:var(--ink-2)}
.mr-mt td.g{color:var(--good)}.mr-mt td.b{color:var(--bad)}
.mr-shs{margin-top:28px}
.mr-shs .mr-cardh{margin-bottom:6px}
.mr-vt{display:inline-flex;gap:2px;padding:3px;border-radius:var(--pill);background:var(--tile-b)}
.mr-vt button{min-height:32px;padding:0 12px;border-radius:var(--pill);font-size:var(--t1);font-weight:600;color:var(--muted);border:0;background:none;cursor:pointer}
.mr-vt button[aria-pressed="true"]{background:var(--act-bg);color:var(--act-ink)}
.mr-chart{position:relative;height:240px;border-radius:var(--r2);background:var(--sunk);box-shadow:var(--sh-sunk);padding:16px 16px 28px 48px}
.mr-chart svg{width:100%;height:100%;display:block;overflow:visible}
.mr-ctab{max-height:240px;overflow:auto;border-radius:var(--r2);background:var(--sunk);box-shadow:var(--sh-sunk);padding:4px 16px}
.mr-ctab table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
.mr-ctab th,.mr-ctab td{padding:8px 0;border-bottom:1px solid var(--line);text-align:right;font-size:var(--t2)}
.mr-ctab th{font-size:var(--t1);color:var(--muted);font-weight:600;position:sticky;top:0;background:var(--sunk)}
.mr-ctab th:first-child,.mr-ctab td:first-child{text-align:left}
.mr-ctab td.g{color:var(--good)}.mr-ctab td.b{color:var(--bad)}
.mr-tip{position:absolute;z-index:5;pointer-events:none;padding:8px 12px;border-radius:var(--r3);background:var(--tip-bg);border:1px solid var(--line);box-shadow:0 8px 24px var(--shade-s);font-size:var(--t1);white-space:nowrap;opacity:0;transition:opacity 80ms}
.mr-tip b{display:block;font:700 var(--t3) var(--display);margin-top:2px}
.mr-tip.on{opacity:1}
.mr-legend{display:flex;gap:16px;flex-wrap:wrap;font-size:var(--t1);color:var(--muted);margin:0 0 10px}
.mr-legend i{display:inline-block;width:14px;height:0;border-top:2px dashed var(--good);vertical-align:middle;margin-right:6px}
.mr-legend i.be{border-top:2px dotted var(--muted)}
.mr-legend i.bar{width:10px;height:10px;border:0;background:var(--muted)}
.mr-threel{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.mr-lst{padding:14px;border-radius:var(--r2);background:linear-gradient(180deg,var(--tile-a),var(--tile-b));box-shadow:var(--sh-tile)}
.mr-lst h4{display:flex;justify-content:space-between;align-items:baseline;margin:0 0 6px;font:700 var(--t2) var(--sans)}
.mr-lst h4 .num{font-size:var(--t3)}
.mr-lst ul{list-style:none;padding:0;margin:0}
.mr-lst li{padding:8px 0;border-top:1px solid var(--line);font-size:var(--t2)}
.mr-lst li small{display:block;color:var(--muted);font-size:var(--t1)}
/* 2026-12-08: the parts that open (top ads, calls, launches, asks), one tap Yes, the campaigns panel */
button.mr-ad.tap{font:inherit;color:inherit;text-align:left;border:0;cursor:pointer;width:100%;transition:transform var(--d-press) var(--ease-out),box-shadow var(--d-press)}
button.mr-ad.tap:hover{box-shadow:var(--sh-tile),0 0 0 2px color-mix(in oklab,var(--ember) 45%,transparent)}
button.mr-ad.tap:active{transform:scale(.985)}
.mr-row{display:flex;justify-content:space-between;align-items:center;gap:10px;color:inherit;text-decoration:none;min-height:40px;border-radius:8px}
.mr-row:hover .go,.mr-row:focus-visible .go{color:var(--ember)}
.mr-row .go{color:var(--muted);font-weight:700;flex:none}
.mr-lst li:has(.mr-row){padding:4px 0}
.mr-yn{display:flex;gap:8px}
.mr-yn .l7-btn{min-width:64px}
.mr-said{display:grid;gap:6px;justify-items:end;text-align:right;max-width:340px}
.mr-said .cl{font-size:var(--t1);color:var(--ink-2)}
.mr-said q{font-style:italic}
.mr-said textarea,.mr-cs-ed input,.mr-said input{font:inherit;font-size:var(--t2);color:var(--ink);background:var(--surface,transparent);border:1px solid color-mix(in oklab,var(--ink) 18%,transparent);border-radius:10px;padding:8px 10px;width:100%;box-sizing:border-box}
.mr-lab{display:grid;gap:4px;font-size:var(--t1);color:var(--muted);width:100%;text-align:left}
.mr-back{font:inherit;font-weight:600;font-size:var(--t1);color:var(--ink-2);background:none;border:0;padding:0;margin:0 0 10px;cursor:pointer;min-height:36px}
.mr-back:hover{color:var(--ember)}
.mr-call-what{font:700 var(--t3) var(--display);margin:0 0 4px}
.mr-call-on{margin:0 0 14px;color:var(--ink-2)}
.mr-call-on small{display:block;color:var(--muted);font-size:var(--t1)}
.mr-call-on .st{display:inline-block;margin-right:8px;padding:2px 8px;border-radius:var(--pill);background:var(--btn-a);font-size:var(--t1);font-weight:600}
.mr-facts{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px;margin:0 0 14px}
.mr-facts>div{padding:10px 12px;border-radius:var(--r2);background:linear-gradient(180deg,var(--tile-a),var(--tile-b));box-shadow:var(--sh-tile)}
.mr-facts span{display:block;font-size:var(--t1);color:var(--muted)}
.mr-facts b{font:700 var(--t3) var(--display);font-variant-numeric:tabular-nums}
.mr-facts .b b{color:var(--bad)}.mr-facts .g b{color:var(--good)}
.mr-callact{margin:16px 0}
.mr-callact .mr-said{justify-items:start;text-align:left;max-width:none}
.mr-adwrap{display:grid;grid-template-columns:minmax(0,320px) minmax(0,1fr);gap:16px;align-items:start}
.mr-adpic{display:block;border-radius:var(--r2);overflow:hidden;background:var(--btn-a);aspect-ratio:4/5;position:relative}
.mr-adpic img{width:100%;height:100%;object-fit:cover;display:block}
.mr-adpic.v::after{content:'▶';position:absolute;left:12px;bottom:10px;color:#fff;font-size:20px;text-shadow:0 1px 6px #0008}
.mr-adpic.none{display:grid;place-items:center;padding:16px;text-align:center;color:var(--muted);font-size:var(--t1)}
.mr-adwrap .mr-facts{grid-template-columns:repeat(2,minmax(0,1fr))}
.l7-sheet.full .mr-adwrap{grid-template-columns:minmax(0,460px) minmax(0,1fr)}
.mr-shfoot{display:flex;gap:10px;flex-wrap:wrap}
.mr-shfoot a.l7-btn{display:inline-flex;align-items:center;text-decoration:none;color:inherit}
.mr-shfoot a.l7-btn.yes{color:var(--on-ember)}
.mr .l7-btn.red{background:var(--bad);color:#fff;border-color:var(--bad)!important}
.mr-cs-tools{display:flex;align-items:center;gap:10px}
.mr-cs-camp{padding:10px 0;border-top:1px solid var(--line)}
.mr-cs-camp:first-child{border-top:0}
.mr-cs-sets{list-style:none;margin:4px 0 0;padding:0 0 0 22px;border-left:2px solid var(--line)}
.mr-cs-row{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;gap:10px;align-items:center;min-height:44px}
.mr-cs-row.campaign .mr-cs-n b{font-weight:700}
.mr-cs-n{min-width:0}
.mr-cs-n b{display:block;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mr-cs-n small{display:block;color:var(--muted);font-size:var(--t1)}
.mr-cs-m{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.mr-cs-v{font-size:var(--t1);font-variant-numeric:tabular-nums;white-space:nowrap}
.mr-cs-v.q{color:var(--muted)}
.mr-cs-v.btn{font:inherit;font-size:var(--t1);font-weight:600;color:var(--ink);background:var(--btn-a);border:1px solid color-mix(in oklab,var(--ink) 13%,transparent);border-radius:var(--pill);padding:0 12px;min-height:34px;cursor:pointer}
.mr-cs-v.btn:hover{border-color:var(--ember)}
.mr-sw{width:44px;height:26px;border-radius:13px;border:0;background:color-mix(in oklab,var(--muted) 45%,transparent);position:relative;cursor:pointer;flex:none;padding:0;transition:background var(--d-press)}
.mr-sw i{position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 3px #0003;transition:transform var(--d-press) var(--ease-out)}
.mr-sw.on{background:var(--good)}
.mr-sw.on i{transform:translateX(18px)}
.mr-cs-ed{margin:6px 0 10px 54px;padding:12px;border-radius:var(--r2);background:linear-gradient(180deg,var(--tile-a),var(--tile-b));box-shadow:var(--sh-tile);display:grid;gap:10px}
.mr-cs-ins{display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap}
.mr-cs-in{display:grid;gap:4px;font-size:var(--t1);color:var(--muted)}
.mr-cs-in input{width:140px}
.mr-cs-msg p{margin:0 0 4px;font-size:var(--t1);line-height:1.45}
.mr-cs-l.bad{color:var(--bad);font-weight:600}.mr-cs-l.warn{color:var(--ink);font-weight:600}.mr-cs-l.note{color:var(--muted)}
.mr-cs-go{display:flex;gap:8px;justify-content:flex-end}
.mr-shfoot{margin-top:24px;display:flex;justify-content:flex-end}

/* 2026-12-09: Send to clients (the first section), the sheet's number cards, the day cards, the campaigns cards */
.mr-cl .mr-sech .l7-btn{margin-left:auto}
.mr-cl-from{margin:0 4px 4px;color:var(--ink-2)}
.mr-cl-from.warn{color:var(--bad)}
.mr-cl-day{margin:0 4px 14px;color:var(--muted);font-size:var(--t1)}
.mr-cl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:16px;align-items:start}
.mr-cl-card{gap:12px}
.mr-cl-card.sent,.mr-cl-card.skipped{background:var(--sunk);box-shadow:var(--sh-sunk)}
.mr-cl-hd{display:flex;justify-content:space-between;align-items:center;gap:8px}
.mr-cl-hd h3{font:700 var(--t3) var(--display);letter-spacing:-.01em;margin:0}
.mr-pill.warn{background:color-mix(in oklab,var(--ember) 16%,transparent);color:var(--ink)}
.mr-cl-pv{padding:14px 16px;border-radius:var(--r2);background:var(--surface);box-shadow:inset 3px 0 0 color-mix(in oklab,var(--ink) 22%,transparent),var(--sh-tile);font-size:var(--t2);line-height:1.5;white-space:normal;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
.mr-cl-pv b{font-weight:700}
.mr-cl textarea{font:inherit;font-size:var(--t2);color:var(--ink);background:var(--surface,transparent);border:1px solid color-mix(in oklab,var(--ink) 18%,transparent);border-radius:10px;padding:8px 10px;width:100%;box-sizing:border-box;resize:vertical}
.mr-cl-edit{font-family:var(--mono,ui-monospace,monospace)!important;font-size:var(--t1)!important}
.mr-cl-edw{display:grid;gap:8px}
.mr-cl-go{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}
.mr-cl-wk{display:flex;flex-direction:column;gap:10px;padding:12px;border:1px solid var(--line,rgba(127,127,127,.25));border-radius:12px;margin:8px 0}
.mr-cl-wk textarea{width:100%;box-sizing:border-box}
.mr-cl-wk .mr-cl-go{align-items:center}
.mr-cl-pts{margin:0;padding-left:18px;display:flex;flex-direction:column;gap:4px}
.mr-cl-msg{margin:0;color:var(--bad);font-size:var(--t1)}
.mr-goal{display:grid;gap:8px;margin-top:8px;padding-top:8px;border-top:1px solid var(--line)}
.mr-goal .mr-note{margin:0}
.mr-goal-f{display:flex;flex-wrap:wrap;gap:8px;align-items:end}
.mr-goal-f .mr-lab{width:auto;flex:1 1 120px}
.mr-goal-f input{min-width:0}
.mr-cl-msg:empty{display:none}
.mr-cl-done{display:flex;justify-content:space-between;align-items:center;gap:10px;font-weight:600;color:var(--good)}
.mr-mc{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:0 0 14px}
.mr-mcard{padding:12px 14px;border-radius:var(--r2);background:linear-gradient(180deg,var(--tile-a),var(--tile-b));box-shadow:var(--sh-tile)}
.mr-mcl{font-size:var(--t1);font-weight:600;color:var(--ink-2);margin-bottom:8px}
.mr-mc3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.mr-mc3 span{display:block;font-size:12px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mr-mc3 b{font:700 var(--t3) var(--display);font-variant-numeric:tabular-nums;white-space:nowrap}
.mr-mc3 b.g{color:var(--good)}.mr-mc3 b.b{color:var(--bad)}
.mr-days{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;max-height:360px;overflow:auto;padding:2px}
.mr-days[hidden]{display:none}
.mr-day{padding:10px 12px;border-radius:var(--r2);background:linear-gradient(180deg,var(--tile-a),var(--tile-b));box-shadow:var(--sh-tile);font-variant-numeric:tabular-nums}
.mr-day .d{font-weight:700;margin-bottom:6px}
.mr-day .r{display:flex;justify-content:space-between;gap:8px;font-size:var(--t1)}
.mr-day .r span{color:var(--muted)}
.mr-day .r b.g{color:var(--good)}.mr-day .r b.b{color:var(--bad)}
.mr-cs-sum{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:4px 0 14px}
.mr-cs-sum>div{padding:10px 12px;border-radius:var(--r2);background:var(--sunk);box-shadow:var(--sh-sunk)}
.mr-cs-sum span{display:block;font-size:var(--t1);color:var(--muted)}
.mr-cs-sum b{font:700 var(--t3) var(--display);font-variant-numeric:tabular-nums}
.mr-cs-list{display:grid;gap:12px}
.mr-cs .mr-cs-camp{padding:12px 14px;border:0;border-radius:var(--r2);background:linear-gradient(180deg,var(--tile-a),var(--tile-b));box-shadow:var(--sh-tile)}
.mr-cs .mr-cs-camp.off{opacity:.8}
.mr-cs .mr-cs-camp:first-child{border-top:0}
.mr-cs .mr-cs-sets{border-left:0;padding:0;margin:8px 0 0;display:grid;gap:6px}
.mr-cs .mr-cs-sets>li{padding:2px 10px;border-radius:10px;background:var(--surface);box-shadow:var(--sh-tile)}
.mr-cs-n small.lv{color:var(--muted);font-size:12px;text-transform:none}
.mr-cs-none{margin:6px 0 0;color:var(--muted);font-size:var(--t1)}

@media (max-width:1100px){.mr-ruler{grid-template-columns:1fr;padding:8px}.mr-ruler .what{display:none}.mr-cols3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (max-width:767px){
  .mr-hero{padding:22px 20px 20px}
  .mr-hero h1{padding-right:0}
  .mr-lines{max-width:none}
  .mr-line{grid-template-columns:1fr;gap:2px}
  .mr-glass{position:static;width:auto;margin-top:18px;display:flex;align-items:center;gap:14px;background:rgba(255,255,255,.14);backdrop-filter:none;-webkit-backdrop-filter:none}
  .mr-glass .num{margin:0;font-size:var(--t4)}
  .mr-ruler{border-radius:var(--r2);position:static}
  .mr-cols3 span{padding:0 10px;min-height:38px}
  .mr-grid4,.mr-grid2,.mr-ads,.mr-threel,.mr-split{grid-template-columns:minmax(0,1fr)}
  .mr-split{gap:16px}
  #mr-brands .mr-spark{display:none}
  .mr-flag{grid-template-columns:10px minmax(0,1fr)}
  .mr-flag .mr-btns,.mr-flag .state{grid-column:2;justify-content:flex-start;text-align:left}
  .mr-mt td{font-size:var(--t2);padding:10px 6px}
  .mr-mt th{padding:8px 6px}
  .mr-pop{position:fixed;z-index:95;left:12px!important;right:12px;width:auto;top:auto!important;bottom:calc(88px + env(safe-area-inset-bottom));max-height:calc(100dvh - 120px);overflow-y:auto;overscroll-behavior:contain}
  .mr-vt button,.mr-picks button,.mr-link,.mr-seg button{min-height:44px}
  .l7-sheet.mr-sheet{width:auto}
  .mr-adwrap,.l7-sheet.full .mr-adwrap{grid-template-columns:1fr}
  .mr-cs-row{grid-template-columns:auto minmax(0,1fr) auto}
  .mr-cs-row>.mr-link{display:none}
  .mr-cs-m{grid-column:2/4;justify-content:flex-start}
  .mr-cs-ed{margin-left:0}
  .mr-cs-sets{padding-left:10px}
  .mr-calls li{grid-template-columns:1fr}
  .mr-said{justify-items:start;text-align:left}
  .mr-cl-grid{grid-template-columns:minmax(0,1fr)}
  .mr-cl .mr-sech .l7-btn{margin-left:0;width:100%;min-height:44px}
  .mr-cl-go .l7-btn{flex:1;min-height:44px}
  .mr-mc{grid-template-columns:minmax(0,1fr)}
  .mr-days{grid-template-columns:repeat(2,minmax(0,1fr))}
  .mr-cs-sum{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
  .mr-cs-sum b{font-size:var(--t2)}
  .mr-dl-go{width:100%}
  .mr-dl-go .l7-btn{flex:1;min-height:44px}
  .mr-sech .mr-sendall{margin-left:0;width:100%;min-height:44px}
}

/* 2026-12-09 fixes: the daily lives on the brand card (a card is a wrapper: the open button, then the daily strip,
   never a button inside a button), the daily preview in the approved format, the charts' hover */
.mr-bc{padding:0;gap:0}
.mr-bc-open{font:inherit;color:inherit;background:none;border:0;border-radius:var(--r1) var(--r1) 0 0;padding:20px 20px 12px;text-align:left;width:100%;display:flex;flex-direction:column;align-items:stretch;cursor:pointer;transition:background var(--d-fast)}
.mr-bc-open:active{transform:scale(.99)}
@media (hover:hover){.mr-bc-open:hover{background:color-mix(in oklab,var(--ink) 4%,transparent)}}
.mr-bc-open:focus-visible{outline:2px solid var(--ember);outline-offset:-2px}
.mr-dl{display:grid;gap:8px;padding:12px 20px 16px;border-top:1px solid var(--line)}
.mr-dl-row{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.mr-dl-go{display:flex;gap:6px;flex-wrap:wrap;margin-left:auto}
.mr .l7-btn.sm{height:36px;padding:0 12px;font-size:var(--t1)}
.mr-dl textarea,.mr-dlb textarea{font:inherit;font-size:var(--t2);color:var(--ink);background:var(--surface,transparent);border:1px solid color-mix(in oklab,var(--ink) 18%,transparent);border-radius:10px;padding:8px 10px;width:100%;resize:vertical}
.mr-sech .mr-sendall{margin-left:auto;align-self:center}
.mr-dl-only{margin-top:20px}
.mr-dl-onlyh{font:700 var(--t2) var(--sans);color:var(--muted);margin:0 4px 10px}
.mr-dlb{display:grid;gap:10px}
.mr-dlb .mr-cardh{margin-bottom:0;align-items:center;flex-wrap:wrap;gap:8px}
.mr-dlb .mr-cardh h3{white-space:nowrap}
.mr-dlb-s{display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:flex-end}
.mr-sh .mr-dlb .mr-pill{margin-bottom:0}
.mr-dlb .mr-cl-from{margin:0}
/* the daily as the client sees it (round 2, 2026-12-09 night): drawn like a Slack message. The app's avatar (the ember
   tile with its L and dot), the name line with the APP tag, the blocks, each attachment with its colored bar, "1 reply"
   that opens the thread, the note as the person's own message under it. Slack's own light look on any theme. */
.mr-sk{--sk-ink:#1D1C1D;--sk-mute:#616061;--sk-line:#DDDDDD;background:#fff;color:var(--sk-ink);border-radius:var(--r2);box-shadow:var(--sh-tile);padding:14px 16px 10px;display:grid;gap:12px;font:15px/1.46 -apple-system,BlinkMacSystemFont,"Segoe UI",Lato,Helvetica,Arial,sans-serif;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.mr-sk-msg{display:grid;grid-template-columns:36px minmax(0,1fr);gap:8px;align-items:start}
.mr-sk-msg[hidden]{display:none}
.mr-sk-av{width:36px;height:36px;border-radius:8px;display:grid;place-items:center;flex:none;overflow:hidden}
.mr-sk-av.app{background:radial-gradient(120% 120% at 30% 20%,#FF9A45,#FF4D00 60%,#C93A00);box-shadow:inset 0 0 0 1px rgba(255,170,110,.35)}
.mr-sk-av.app svg{width:21px;height:21px}
.mr-sk-av.you{background:#4A154B;color:#fff;font:700 13px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
.mr-sk-main{display:grid;gap:2px}
.mr-sk-who{display:flex;align-items:baseline;gap:6px;flex-wrap:wrap}
.mr-sk-who b{font-weight:900;font-size:15px}
.mr-sk-tag{font-size:10px;font-weight:700;letter-spacing:.03em;color:var(--sk-mute);background:#EBEBEB;border-radius:3px;padding:1px 4px;line-height:1.3}
.mr-sk-time{font-size:12px;color:var(--sk-mute)}
.mr-sk-body{display:grid;gap:6px}
.mr-sk-hd{font-weight:900;font-size:18px;line-height:1.33;margin-top:2px}
.mr-sk-cx{font-size:12.5px;color:var(--sk-mute);display:flex;gap:8px;flex-wrap:wrap}
.mr-sk-cx b{color:var(--sk-ink)}
.mr-sk-hr{border:0;border-top:1px solid var(--sk-line);margin:4px 0;width:100%}
.mr-sk-tx b{font-weight:700}
.mr-sk-tx i,.mr-sk-f i{color:var(--sk-mute);font-size:13px}
.mr-sk-fl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 16px;margin-top:2px}
.mr-sk-f b{font-weight:700}
.mr-sk-att{display:grid;gap:4px;padding:2px 0 2px 12px;border-left:4px solid var(--bar);border-radius:2px;margin-top:2px}
.mr-sk-ac{display:flex;gap:8px;flex-wrap:wrap;margin-top:4px}
.mr-sk-btn{display:inline-flex;align-items:center;min-height:30px;padding:0 12px;border:1px solid #BBBBBB;border-radius:6px;font-weight:700;font-size:13px;color:var(--sk-ink);text-decoration:none;background:#fff}
@media (hover:hover){a.mr-sk-btn:hover{background:#F8F8F8}}
.mr-sk .mr-sk-rep{display:inline-flex;align-items:center;gap:6px;margin-top:6px;padding:3px 8px 3px 3px;border:1px solid transparent;border-radius:6px;font-size:13px;color:#1264A3;justify-self:start;cursor:pointer;background:none;font-family:inherit}
@media (hover:hover){.mr-sk .mr-sk-rep:hover{background:#fff;border-color:var(--sk-line)}}
.mr-sk-rep .mr-sk-av{width:22px;height:22px;border-radius:5px}
.mr-sk-rep .mr-sk-av svg{width:13px;height:13px}
.mr-sk-rep b{font-weight:700}
.mr-sk-rep span:not(.mr-sk-av){color:var(--sk-mute)}
.mr-sk-rep .mr-sk-arr{color:#1264A3}
.mr-sk-thread{margin-left:44px;padding:10px 0 4px 12px;border-left:2px solid var(--sk-line)}
.mr-sk-thread[hidden]{display:none}
.mr-sk-msg.note{padding-top:10px;border-top:1px solid #F0F0F0}
.mr-dlb .mr-cl-go .l7-btn{white-space:nowrap}
.mr-sk :is(button,a):focus-visible{outline:2px solid #1264A3;outline-offset:2px}
@media (max-width:640px){.mr-sk{padding:12px 12px 8px}.mr-sk-thread{margin-left:0}.mr-sk-fl{gap:8px 12px}.mr-sk-hd{font-size:17px}}
/* the sparkline's hover box sits beside the guide (kit/hovertip.js) */
.mr-spw{position:relative;margin-top:16px}
.mr-spw .mr-spark{margin-top:0}
/* 2026-12-15 redesign (Construct reviewed mock v3): the kit's glow with all brands' MER, brand cards of kit tiles and
   state chips, the ember line, flags with big counts and late launches folded into one row */
.mr-top{display:flex;align-items:center;justify-content:flex-end;gap:12px;flex-wrap:wrap;margin:-8px 0 16px}
.mr-top h1{font:800 var(--t4)/1.1 var(--display);letter-spacing:-.02em;margin:0 auto 0 4px}
.mr-top .mr-when{margin:0;gap:10px}
.mr-hero7{min-height:0;padding:28px 32px}
.mr-hb{display:grid;grid-template-columns:auto minmax(200px,1fr) auto;gap:24px 40px;align-items:end}
.mr-hline{align-self:end;padding-bottom:4px;color:var(--hero-ink)}
.mr-hline .k{display:block;font-size:var(--t1);font-weight:600;color:var(--hero-ink-2);margin-bottom:6px}
.mr .mr-hline .mr-spw{padding-left:0}
.mr .mr-hline .mr-spark{height:64px}
.mr-hline .dot{box-shadow:none}
.mr-hb .lbl{font-size:var(--t2);font-weight:600;color:var(--hero-ink)}
.mr-hb .big{font:800 clamp(64px,8vw,104px)/.95 var(--display);letter-spacing:-.03em;margin:6px 0 10px;font-variant-numeric:tabular-nums}
.mr-hb .chg{font-size:var(--t2);font-weight:600;color:var(--hero-ink);margin:-2px 0 16px}
.mr-hb .facts{display:flex;gap:28px;flex-wrap:wrap}
.mr-hb .facts div{font-size:var(--t2);color:var(--hero-ink-2)}
.mr-hb .facts b{display:block;font:700 22px/1.2 var(--display);color:var(--hero-ink);font-variant-numeric:tabular-nums}
.mr-hb .act{display:flex;flex-direction:column;align-items:flex-end;gap:8px}
.mr-hb .act .l7-btn{height:44px;padding:0 20px;font-size:var(--t2)}
.mr-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:16px}
.mr .l7-card.mr-bc{padding:0;gap:0}
.mr .l7-card.mr-bc.be{box-shadow:0 0 0 2px var(--bad),var(--sh-card)}
.mr-bc-open{gap:14px}
.mr-ch{display:flex;align-items:center;gap:8px 10px;flex-wrap:wrap}
.mr-ch h3{font:700 var(--t3)/1.2 var(--display);letter-spacing:-.01em;margin:0 auto 0 0}
.mr .mr-three{grid-template-columns:1.3fr 1fr 1fr;gap:8px}
.mr .mr-three > .l7-tile{padding:12px;border-left:0;border-radius:var(--r2);display:flex;flex-direction:column}
.mr-three .k{display:block;font-size:var(--t1);color:var(--muted);font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mr-three .v{display:block;font:700 22px/1.15 var(--display);letter-spacing:-.02em;margin-top:2px;font-variant-numeric:tabular-nums;white-space:nowrap}
.mr-three .l7-tile:first-child .v{font-size:28px}
.mr-three .s{display:block;font-size:var(--t1);color:var(--muted);font-variant-numeric:tabular-nums}
.mr-three .v.good{color:var(--good)}.mr-three .v.bad{color:var(--bad)}
.mr .mr-spw{position:relative;margin-top:0;padding:0 46px 0 34px;color:var(--ink)}
.mr .mr-spw .mr-spark{height:44px;overflow:visible}
.mr-spw .dot{position:absolute;right:46px;width:8px;height:8px;margin:-4px -4px 0 0;border-radius:50%;background:var(--ember);box-shadow:0 0 0 3px var(--surface)}
.mr-spw .ev{position:absolute;right:0;transform:translateY(-50%);font-size:var(--t1);font-weight:600;font-variant-numeric:tabular-nums}
.mr-spw .gl{position:absolute;left:0;transform:translateY(-50%);font-size:var(--t1);color:var(--muted)}
.mr-cf{display:grid;gap:8px;padding:12px 20px 16px;border-top:1px solid var(--line)}
.mr-cf .g{font-size:var(--t1);color:var(--muted)}
.mr-cf .mr-dl{padding:0;border-top:0}
.mr-flags{display:grid;gap:10px;padding:0}
.mr .mr-flag{grid-template-columns:56px minmax(0,1fr) auto;gap:6px 16px;padding:14px 16px;border-top:0;border-radius:var(--r2);background:linear-gradient(180deg,var(--surface),var(--surface-b));box-shadow:var(--sh-tile)}
.mr-flag .flc{font:800 32px/1 var(--display);color:var(--bad);text-align:center;font-variant-numeric:tabular-nums}
.mr-flag .flc.calm,.mr-flag.done .flc{color:var(--ink)}
.mr-flag .flc .mk{display:inline-block;vertical-align:middle}
.mr-flag .flc.long{font-size:22px}
.mr-flag .tag{font-size:var(--t1);font-weight:600;color:var(--bad);margin-right:6px}
.mr-flag.picking{margin:0;padding:14px 16px}
details.mr-late{display:block}
details.mr-late summary{list-style:none;display:grid;grid-template-columns:56px minmax(0,1fr) auto;align-items:center;gap:16px;cursor:pointer}
details.mr-late summary::-webkit-details-marker{display:none}
details.mr-late summary:focus-visible{outline:2px solid var(--ink);outline-offset:3px;border-radius:var(--r3)}
.mr-late .chev{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:var(--sunk);transition:transform var(--d-fast) var(--ease-out)}
.mr-late[open] .chev{transform:rotate(180deg)}
.mr-late ul{margin:12px 0 0 72px;padding:0;list-style:none;display:grid}
.mr-late li{display:grid;grid-template-columns:140px 40px minmax(0,1fr);gap:10px;font-size:var(--t2);align-items:baseline;padding:8px 0;border-top:1px solid var(--line)}
.mr-late li .n{font:700 var(--t2) var(--display);font-variant-numeric:tabular-nums}
.mr-late li span:last-child{color:var(--ink-2)}
.mr-next{margin:32px 4px 0;color:var(--ink-2)}
.mr-next a,.mr-sech a{color:var(--ink);font-weight:600;text-decoration:underline;text-underline-offset:3px}
@media (pointer:coarse){.mr .l7-btn.sm,.mr .l7-segc button{min-height:44px}}
@media (max-width:767px){
  .mr-top{justify-content:flex-start;margin-top:0}
  .mr-hero7{padding:22px}
  .mr-hb{grid-template-columns:minmax(0,1fr)}
  .mr-top .mr-when{justify-content:flex-start;width:100%}
  .mr-hb .facts{display:grid;grid-template-columns:1fr 1fr;gap:16px}
  .mr-hb .act{align-items:stretch}.mr-hb .act .l7-btn{justify-content:center}
  .mr .mr-three{grid-template-columns:1fr 1fr}.mr-three .l7-tile:first-child{grid-column:1/-1}
  #mr-brands .mr-spark{display:block}
  .mr .mr-flag{grid-template-columns:44px minmax(0,1fr)}.mr-flag .mr-btns,.mr-flag .state{grid-column:2}
  .mr-flag .flc{font-size:26px}
  details.mr-late summary{grid-template-columns:44px minmax(0,1fr) auto}
  .mr-late ul{margin-left:0}.mr-late li{grid-template-columns:minmax(0,1fr) auto;gap:2px 10px}.mr-late li span:last-child{grid-column:1/-1}
}
`;
export const css = () => addStyles('mr-css', CSS);
