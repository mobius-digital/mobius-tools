/* PRODUCTION V2 (2026-10-14; approved mock https://claude.ai/artifact/Tw9a67Zb4qLg5ZgFDApUMj, boards 1, 3 and 4).
 *   ProdSheet.open(H, id, opts)   the card's sheet: Brief / Files / Comments. The brief is ONE WRITTEN PAGE (v9 of the
 *                                 mock, after Cole read the team's real Asana briefs): a toolbar (bold, italic, underline,
 *                                 strike, heading, lists, quote, link, picture, @), grey hints that vanish when typed over,
 *                                 pictures and videos in the flow, starting pages (new test / iteration / resize / blank),
 *                                 "Write it with AI" fills the hints and tints its words; Format and Sizes under the page.
 *                                 Files: a drop zone (several files, no size limit, parts for big ones with a progress
 *                                 bar), versions automatic per ad from the file name (48-3), Compare v1 and v2.
 *   ProdSheet.review(H, id, opts) one ad's versions in the review viewer (review-ui.js): drawing, notes, Approve.
 *   ProdSheet.client(H)           a client login's Production: Needs you, then Coming up (list or calendar).
 *   ProdSheet.mirrorCard(el, H)   Agency settings > Integrations: the Asana mirror switch and the cards not in Locus yet.
 *   ProdSheet.photos(H)           the team's photos by first name (Google sign-in, else Slack).
 * Data: account-health /api/production/* (prodwork.js). The sheet is V2UI.panel (the right-hand drawer, wide). Own
 * closure, CSS #ps-css, classes .ps-*, tokens only. In-app modals only. */
(() => {
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const short = iso => iso ? new Date(String(iso).slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }) : '';
const when = iso => { if (!iso) return ''; const t = Date.parse(/Z|[+-]\d\d:?\d\d$/.test(iso) ? iso : String(iso).replace(' ', 'T') + 'Z'); return t ? new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''; };
const HUE = { Cole: 'var(--brand)', Ahsan: 'var(--c-tiktok)', Noma: 'var(--c-email)', William: 'var(--c-google)', Ravo: 'var(--c-else)', Radhesh: 'var(--c-meta)', Hamza: 'var(--c-amazon)', Mobius: 'var(--muted)' }; /* never good / warn / bad: those mean status */
const FMT = { Static: 'var(--brand)', Video: 'var(--c-email)', UGC: 'var(--c-tiktok)', Carousel: 'var(--c-google)' }; /* never good / warn / bad: those mean status */
const FORMATS = ['Static', 'Video', 'UGC', 'Carousel'];
const SIZES = ['1:1', '4:5', '9:16', '1.91:1', '15s cut', '6s cut'];
const STAGE = { brief: 'Brief', making: 'Making', review: 'Review', ready: 'Ready', scheduled: 'Scheduled', live: 'Live', off: 'Off', done: 'Done' };
const EVENT = { launched: 'Launched', paused: 'Paused', resumed: 'Back on', off: 'Off', scheduled: 'Scheduled' };
let PHOTOS = null, PHOTOS_P = null;

function css() {
  if ($('#ps-css')) return;
  const s = document.createElement('style'); s.id = 'ps-css';
  s.textContent = `
.ps{display:flex;flex-direction:column;min-height:100%;color:var(--ink);font-size:14px}
.ps-h{display:flex;flex-direction:column;gap:12px;padding:4px 0 0}
.ps-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.ps-top .num{font-size:12px;font-weight:700;color:var(--muted)}
.ps-top .br{font-size:12px;font-weight:500;color:var(--muted)}
.ps-top .sp{flex:1}
.ps-top .saved{font-size:12px;font-weight:500;color:var(--muted)}
.ps-title{font:inherit;font-size:18px;font-weight:700;color:var(--ink);background:transparent;border:1px solid transparent;border-radius:var(--r-sm,6px);padding:4px 6px;margin:0 -6px;width:calc(100% + 12px);box-sizing:border-box}
.ps-title:hover,.ps-title:focus{border-color:var(--line-strong);background:var(--surface-2);outline:none}
.ps-meta{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px}
.ps-kv{display:flex;flex-direction:column;gap:4px;min-width:0;font-size:14px}
.ps-kv>span:first-child,.ps-lab{font-size:12px;color:var(--muted);font-weight:500}
.ps-kv b{font-weight:500;color:var(--ink);min-height:var(--ctl-h,32px);display:flex;align-items:center}
/* the kit pill (2026-10-20): the value is the label, a click opens the board's own menu (ProductionTab.pickMenu) */
.ps-pill{height:var(--ctl-h,32px);width:100%;min-width:0;padding:0 8px 0 10px;border-radius:var(--r-sm,6px);border:1px solid var(--line-strong);background:var(--surface);color:var(--ink);font:inherit;font-size:13px;font-weight:550;cursor:pointer;display:inline-flex;align-items:center;gap:6px;text-align:left;box-sizing:border-box;transition:border-color var(--t-fast,.12s) var(--ease,ease)}
.ps-pill:hover{border-color:var(--ink-2)}
.ps-pill:focus-visible{outline:2px solid var(--brand);outline-offset:2px}
.ps-pill .v{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ps-pill .v.none{color:var(--muted);font-weight:500}
.ps-pill .dot{width:8px;height:8px;border-radius:50%;flex:none}
.ps-pill svg{flex:none;color:var(--muted)}
.ps-pill .ps-av{width:18px;height:18px;font-size:9px}
.ps-pill.fit{width:auto;max-width:100%;align-self:flex-start}
.ps-tabs{display:flex;gap:4px;border-bottom:1px solid var(--line);margin-top:2px}
.ps-tab{height:36px;padding:0 12px;border:0;border-bottom:2px solid transparent;background:transparent;color:var(--muted);font:inherit;font-size:14px;font-weight:550;cursor:pointer;border-radius:var(--r-sm,6px) var(--r-sm,6px) 0 0}
.ps-tab:hover{background:var(--surface-2);color:var(--ink)}
.ps-tab.on{color:var(--ink);border-bottom-color:var(--brand)}
.ps-b{padding:18px 0 28px;display:flex;flex-direction:column;gap:16px}
.ps-f{display:flex;flex-direction:column;gap:6px;min-width:0}
.ps-f textarea,.ps-f input,.ps-in{font:inherit;font-size:14px;color:var(--ink);background:var(--surface-2);border:1px solid var(--line-strong);border-radius:var(--r-sm,6px);padding:8px 10px;width:100%;box-sizing:border-box;resize:vertical;line-height:1.45}
.ps textarea{resize:none;overflow:hidden;field-sizing:content;min-height:38px}
.ps-f textarea.ai,.ps-in.ai{border-color:var(--brand-line);background:var(--brand-tint)}
.ps-ai{color:var(--brand);font-weight:600}
.ps-2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.ps-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.ps-st3{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,2fr) minmax(0,1fr);gap:12px}
.ps-seg{display:flex;flex-wrap:wrap}
.ps-seg button{height:var(--ctl-h,32px);padding:0 12px;border:1px solid var(--line-strong);background:transparent;color:var(--ink-2);font:inherit;font-size:12px;font-weight:600;cursor:pointer;margin-left:-1px}
.ps-seg button:first-child{border-radius:var(--r-sm,6px) 0 0 var(--r-sm,6px);margin-left:0}.ps-seg button:last-child{border-radius:0 var(--r-sm,6px) var(--r-sm,6px) 0}
.ps-seg button.on{background:var(--ink);color:var(--surface);border-color:var(--ink);position:relative}
.ps-chips{display:flex;gap:6px;flex-wrap:wrap}
.ps-chip{height:var(--ctl-h,32px);padding:0 11px;border-radius:var(--r-sm,6px);border:1px solid var(--line-strong);background:transparent;color:var(--ink-2);font:inherit;font-size:13px;font-weight:550;cursor:pointer}
.ps-chip.on{background:var(--brand);border-color:var(--brand);color:var(--surface);font-weight:600}
.ps-bar{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--line);border-radius:var(--r-lg,8px);background:var(--surface-2);flex-wrap:wrap}
.ps-bar span{flex:1;min-width:200px;color:var(--ink-2);font-size:14px}
.ps-btn{height:32px;padding:0 12px;border-radius:var(--r-sm,8px);border:1px solid var(--line-strong);background:var(--surface);color:var(--ink);font:inherit;font-size:13px;font-weight:550;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;gap:7px;text-decoration:none;transition:background var(--t-fast,.15s) var(--ease,ease),border-color var(--t-fast,.15s) var(--ease,ease),filter var(--t-fast,.15s)}
.ps-btn:hover{border-color:var(--ink-2)}
.ps-btn.ghost{border-color:transparent;background:transparent;color:var(--ink-2)}.ps-btn.ghost:hover{background:var(--surface-2);color:var(--ink)}
.ps-btn:disabled{opacity:.5;cursor:default}
.ps-btn:focus-visible{outline:2px solid var(--brand);outline-offset:2px}
.ps-btn.pri{background:var(--brand);border-color:var(--brand);color:var(--on-brand,var(--surface))}
.ps-btn.pri:hover,.ps-btn.ok:hover{filter:brightness(1.06)}
.ps-btn.ok{background:var(--good);border-color:var(--good);color:var(--surface)}
.ps-btn.g{background:transparent;border-color:transparent;color:var(--brand);padding:0 4px}
.ps-btn:disabled{opacity:.5;cursor:default}
.ps-sec{font-size:14px;font-weight:700;margin:4px 0 0;color:var(--ink)}
.ps-card{border:1px solid var(--line);border-radius:var(--r-lg,8px);background:var(--surface);padding:12px;display:flex;gap:12px;align-items:center}
.ps-thumb{width:56px;height:56px;border-radius:var(--r-sm,6px);background:var(--surface-2);flex:none;object-fit:cover;display:flex;align-items:center;justify-content:center;font-size:11px;color:var(--muted);overflow:hidden}
.ps-thumb img{width:100%;height:100%;object-fit:cover}
.ps-x{width:28px;height:32px;border:0;background:transparent;color:var(--muted);cursor:pointer;font-size:16px;border-radius:var(--r-sm,6px)}
.ps-x:hover{color:var(--bad);background:var(--surface-2)}
.ps-add{height:32px;border:1px dashed var(--line-strong);border-radius:var(--r-sm,6px);background:transparent;color:var(--muted);font:inherit;font-size:11px;cursor:pointer;padding:0 8px}
.ps-add:hover{color:var(--ink);border-color:var(--ink-2)}
.ps-hint{font-size:12px;font-weight:500;color:var(--muted)}
.ps-deliv{margin-top:8px;padding:8px 10px;border:1px solid var(--line);border-radius:10px;font-size:13px}.ps-deliv.w{border-color:color-mix(in srgb,var(--warn) 45%,transparent);background:color-mix(in srgb,var(--warn) 8%,transparent)}.ps-deliv details{margin-top:4px}.ps-deliv summary,.ps-raw summary{cursor:pointer;color:var(--muted);font-size:12px;font-weight:600}.ps-deliv ul{margin:6px 0 0;padding-left:18px;max-height:220px;overflow:auto}.ps-raw{margin-top:12px}.ps-raw pre{white-space:pre-wrap;font-size:12px;line-height:1.5;background:color-mix(in srgb,var(--ink) 4%,transparent);padding:10px;border-radius:8px;max-height:320px;overflow:auto}
.ps-foot{display:flex;gap:10px;align-items:center;border-top:1px solid var(--line);padding-top:14px;flex-wrap:wrap}
.ps-foot .ps-hint{flex:1;min-width:220px}
.ps-c{display:flex;gap:10px}
.ps-c .bd{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.ps-c .hd{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:12px;font-weight:500;color:var(--muted)}
.ps-c .hd b{color:var(--ink);font-size:14px;font-weight:600}
.ps-c .tx{color:var(--ink-2);line-height:1.45;font-size:14px;white-space:pre-wrap;overflow-wrap:anywhere}
.ps-sys{font-size:12px;font-weight:500;color:var(--muted)}
.ps-tag{font-size:11px;padding:2px 7px;border-radius:var(--r-xs,4px);font-weight:600;white-space:nowrap;color:var(--tc,var(--muted));background:color-mix(in srgb,var(--tc,var(--muted)) 14%,transparent)}
.ps-av{width:24px;height:24px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;color:var(--surface);flex:none;object-fit:cover}
.ps-ro{display:flex;flex-direction:column;gap:4px}
.ps-ro p{margin:0;color:var(--ink-2);line-height:1.5;white-space:pre-wrap;font-size:14px}
.ps-err{color:var(--bad);font-size:12.5px}
.ps-wait{border:1px solid var(--warn);border-radius:var(--r-lg,8px);padding:10px 12px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.ps-wait span{flex:1;min-width:200px;font-size:14px;color:var(--ink-2)}
/* the page */
.ps-start{display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:12px;font-weight:500;color:var(--muted)}
.ps-tb{display:flex;gap:2px;flex-wrap:wrap;align-items:center;border:1px solid var(--line);border-bottom:0;border-radius:var(--r-lg,8px) var(--r-lg,8px) 0 0;padding:6px;background:var(--surface-2)}
.ps-tb button[data-tool]{height:28px;min-width:28px;padding:0 8px;border:0;border-radius:var(--r-sm,6px);background:transparent;color:var(--ink-2);font:inherit;font-size:12.5px;font-weight:600;cursor:pointer}
.ps-tb button[data-tool]:hover{background:var(--surface);color:var(--ink)}
.ps-tb .sep{width:1px;height:18px;background:var(--line);margin:0 4px}
.ps-doc{border:1px solid var(--line);border-radius:0 0 var(--r-lg,8px) var(--r-lg,8px);padding:16px 18px;min-height:320px;background:var(--surface);color:var(--ink);line-height:1.55;font-size:14px;outline:none;overflow-wrap:anywhere}
.ps-doc:focus{border-color:var(--line-strong)}
.ps-doc.over{border-color:var(--brand);background:var(--brand-tint)}
.ps-doc.ro{border-radius:var(--r-lg,8px);min-height:0}
.ps-doc h1{font-size:20px;margin:14px 0 6px;font-weight:700}.ps-doc h2{font-size:16px;margin:18px 0 6px;font-weight:700}.ps-doc h3{font-size:14px;margin:12px 0 4px;font-weight:700}
.ps-doc>h1:first-child,.ps-doc>h2:first-child{margin-top:0}
.ps-doc p{margin:0 0 6px}.ps-doc ol,.ps-doc ul{margin:0 0 8px;padding-left:24px}.ps-doc li{margin:2px 0}
.ps-doc blockquote{margin:6px 0;padding:4px 12px;border-left:3px solid var(--line-strong);color:var(--ink-2)}
.ps-doc pre,.ps-doc code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12.5px;background:var(--surface-2);border-radius:4px;padding:1px 4px;white-space:pre-wrap}
.ps-doc a{color:var(--brand);text-decoration:underline;text-underline-offset:2px;cursor:pointer}
.ps-lb{position:fixed;z-index:1000;display:flex;align-items:center;gap:4px;max-width:min(440px,calc(100vw - 24px));background:var(--surface);border:1px solid var(--line-strong);border-radius:var(--r-lg,8px);padding:4px 4px 4px 10px;box-shadow:0 6px 24px rgba(0,0,0,.18);font-size:12.5px}
.ps-lb .u{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--ink-2)}
.ps-lb button,.ps-lb a{font:inherit;font-size:12.5px;font-weight:600;color:var(--brand);background:none;border:0;padding:4px 8px;border-radius:6px;cursor:pointer;text-decoration:none;white-space:nowrap}
.ps-lb button:hover,.ps-lb a:hover{background:var(--surface-2)}
.ps-lb .x{color:var(--muted)}
.ps-doc img{max-width:min(100%,420px);max-height:360px;border-radius:var(--r-lg,8px);display:block;margin:8px 0;border:1px solid var(--line)}
.ps-doc video{max-width:min(100%,480px);border-radius:var(--r-lg,8px);display:block;margin:8px 0;background:var(--ink)}
.ps-doc [data-ph]{color:var(--muted);font-style:italic}
.ps-doc [data-ai]{background:var(--brand-tint);border-radius:3px;box-shadow:0 0 0 2px var(--brand-tint)}
.ps-doc hr{border:0;border-top:1px solid var(--line);margin:12px 0}
/* files */
.ps-drop{border:1.5px dashed var(--line-strong);border-radius:var(--r-lg,8px);padding:22px 16px;text-align:center;display:flex;flex-direction:column;gap:6px;align-items:center;background:var(--surface-2);cursor:pointer}
.ps-drop:hover,.ps-drop:focus{border-color:var(--ink-2);outline:none}
.ps-drop.over{border-color:var(--brand);background:var(--brand-tint)}
.ps-drop b{font-size:14px;color:var(--ink)}
.ps-prog{height:6px;border-radius:3px;background:var(--line);overflow:hidden;width:100%}
.ps-prog i{display:block;height:100%;background:var(--brand);width:0;transition:width .2s}
.ps-grp{display:flex;flex-direction:column;gap:8px}
.ps-grp .gh{display:flex;align-items:center;gap:10px;font-size:13px;font-weight:700;color:var(--ink)}
/* Files tab as cards (2026-10-14 review redesign, artboard A): every ad big enough to judge, the whole picture opens the
   review, the call is made on the card. */
.ps-fbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.ps-fchip{height:var(--ctl-h,32px);padding:0 11px;border-radius:var(--r-sm,6px);border:1px solid var(--line-strong);background:transparent;color:var(--ink-2);font:inherit;font-size:13px;font-weight:550;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.ps-fchip .n{opacity:.7;font-weight:500}
.ps-fchip.on{background:var(--ink);color:var(--surface);border-color:var(--ink)}
.ps-ads{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px;align-items:start}
.ps-ad{background:var(--surface);border:1px solid var(--line);border-radius:var(--r-lg,8px);overflow:hidden;display:flex;flex-direction:column}
.ps-ad:hover{border-color:var(--line-strong)}
.ps-pv{position:relative;display:block;width:100%;aspect-ratio:4/5;background:var(--surface-2);border:0;padding:0;cursor:pointer;overflow:hidden}
.ps-pv img,.ps-pv video{width:100%;height:100%;object-fit:contain;display:block;pointer-events:none}
.ps-pv:focus-visible{outline:2px solid var(--brand);outline-offset:-2px}
.ps-pv.car{cursor:default;display:flex;align-items:center;gap:6px;padding:10px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:thin}
.ps-pv.car .cd{position:relative;flex:0 0 72%;height:100%;border:0;padding:0;background:var(--surface);border-radius:var(--r-sm,6px);overflow:hidden;cursor:pointer;scroll-snap-align:center}
.ps-pv.car .cd:focus-visible{outline:2px solid var(--brand);outline-offset:-2px}
.ps-pv.car .cd .ov{left:6px;bottom:6px}
.ps-pv .ov{position:absolute;display:inline-flex;align-items:center;gap:5px;height:24px;padding:0 8px;border-radius:var(--r-sm,6px);background:var(--surface);color:var(--ink);font-size:11.5px;font-weight:700;box-shadow:0 1px 4px rgba(0,0,0,.2)}
.ps-pv .open{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--bg) 45%,transparent);opacity:0;transition:opacity .15s}
@media (hover:hover){.ps-pv:hover .open{opacity:1}}.ps-pv:focus-visible .open{opacity:1}   /* hover only on a device that hovers: iOS keeps :hover after a tap, so the Open review overlay stayed over the card while scrolling */
.ps-pv .open span{height:36px;padding:0 16px;border-radius:999px;background:var(--ink);color:var(--surface);font-weight:700;font-size:13px;display:inline-flex;align-items:center;gap:8px}
.ps-adb{padding:12px 14px 14px;display:flex;flex-direction:column;gap:10px}
.ps-st{display:inline-flex;align-items:center;gap:6px;height:24px;padding:0 9px;border-radius:999px;font-size:11.5px;font-weight:700;color:var(--sc);background:color-mix(in srgb,var(--sc) 14%,transparent);white-space:nowrap}
.ps-st i{width:7px;height:7px;border-radius:50%;background:currentColor}
.ps-adb .row{display:flex;gap:8px;align-items:center}
.ps-adb .row .ps-btn{flex:1 1 auto;justify-content:center;min-width:0;padding:0 10px}
.ps-adb .row{flex-wrap:wrap}
.ps-la{position:fixed;inset:0;z-index:9800;background:color-mix(in srgb,#000 38%,transparent);display:flex;align-items:flex-end;justify-content:center}
.ps-la-s{background:var(--surface);color:var(--ink);width:min(720px,100%);max-height:86vh;display:flex;flex-direction:column;border-radius:14px 14px 0 0;box-shadow:0 -8px 30px rgba(0,0,0,.2);padding:14px 16px 12px;gap:10px;box-sizing:border-box}
@media (min-width:760px){.ps-la{align-items:center}.ps-la-s{border-radius:14px}}
.ps-la-s input[type=search]{height:36px;font:inherit;font-size:14px;color:var(--ink);background:var(--bg);border:1px solid var(--line-strong);border-radius:8px;padding:0 10px}
.ps-la-l{overflow:auto;flex:1;min-height:120px;border:1px solid var(--line);border-radius:10px}
.ps-la-r{display:flex;gap:10px;align-items:flex-start;padding:9px 10px;border-bottom:1px solid var(--line);cursor:pointer;font-size:13px}
.ps-la-r:last-child{border-bottom:0}.ps-la-r:hover{background:var(--surface-2)}
.ps-la-r input{margin-top:2px;width:16px;height:16px;flex:0 0 auto}
.ps-la-r b{font-weight:600;word-break:break-word}.ps-la-r .ps-hint{display:block;margin-top:2px}
.ps-la-f{display:flex;gap:8px;align-items:center}
.ps-adb textarea{font:inherit;font-size:14px;color:var(--ink);background:var(--bg);border:1px solid var(--line-strong);border-radius:var(--r-sm,6px);padding:8px 10px;width:100%;box-sizing:border-box;resize:vertical;line-height:1.45}
.ps-lnk{font:inherit;font-size:12px;font-weight:600;color:var(--brand);background:none;border:0;padding:0;cursor:pointer;text-align:left}
.ps-lnk.mute{color:var(--muted);font-weight:500}.ps-lnk.mute:hover{color:var(--bad)}
.ps-dropline{display:flex;align-items:center;gap:10px;border:1px dashed var(--line-strong);border-radius:var(--r-lg,8px);padding:12px 14px;color:var(--muted);font-size:12px;font-weight:500;cursor:pointer;background:transparent;font-family:inherit;text-align:left;width:100%}
.ps-dropline:hover,.ps-dropline:focus-visible{border-color:var(--ink-2);outline:none}
.ps-b.over{outline:2px dashed var(--brand);outline-offset:-6px;border-radius:var(--r-lg,8px)}
.ps-ups{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px}
/* a Copy button beside the line under the pointer (the media buyer copies a headline in one click) */
.ps-cpy{position:fixed;z-index:1000;height:24px;padding:0 8px;border-radius:var(--r-sm,6px);border:1px solid var(--line-strong);background:var(--surface);color:var(--ink-2);font:inherit;font-size:11.5px;font-weight:600;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.12)}
.ps-cpy:hover{color:var(--ink);border-color:var(--ink-2)}
/* the modal look, also here so a confirm works wherever the sheet opens (same rules as production.js) */
.pd-scrim{position:fixed;inset:0;background:rgba(10,10,12,.5);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;z-index:9850;padding:16px;animation:pd-fade var(--t,.2s) var(--ease,ease) both}
.pd-modal{background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:var(--r-xl,18px);padding:22px 22px 18px;width:min(440px,100%);display:flex;flex-direction:column;gap:12px;box-shadow:var(--sh-sheet,0 30px 70px -20px rgba(0,0,0,.6));animation:pd-pop var(--t,.2s) var(--ease,ease) both}
@keyframes pd-fade{from{opacity:0}to{opacity:1}}@keyframes pd-pop{from{opacity:0;transform:translateY(6px) scale(.985)}to{opacity:1;transform:none}}
.pd-modal h3{margin:0;font-size:16px;font-weight:650;letter-spacing:-.005em}
.pd-modal p{margin:0;font-size:14px;line-height:1.5;color:var(--ink-2)}
.pd-modal label{display:flex;flex-direction:column;gap:5px;font-size:12px;font-weight:500;color:var(--muted)}
.pd-modal input,.pd-modal select,.pd-modal textarea{font:inherit;font-size:14px;color:var(--ink);background:var(--surface-2);border:1px solid var(--line-strong);border-radius:var(--r-sm,6px);padding:7px 10px;width:100%;box-sizing:border-box}
.pd-modal input,.pd-modal select{height:var(--ctl-h,32px);padding:0 10px}
.pd-modal textarea{min-height:56px;resize:vertical}
.pd-modal .pd-hint{font-size:12px;font-weight:500;color:var(--muted)}
.pd-modal .row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.pd-modal .ft{display:flex;justify-content:flex-end;gap:8px;margin-top:4px}
.pd-modal .err{color:var(--bad);font-size:12.5px}
@media (max-width:760px){.ps-meta{grid-template-columns:repeat(2,minmax(0,1fr))}.ps-2,.ps-3,.ps-st3{grid-template-columns:minmax(0,1fr)}}
/* the client's page and the mirror card */
.pc{display:flex;flex-direction:column;gap:22px;max-width:1080px;min-width:0}
.pc h1{font-size:22px;font-weight:700;margin:0 0 4px;color:var(--ink)}
.pc h2{margin:0 0 10px;font-size:15px;color:var(--ink)}
.pc .lead{margin:0;color:var(--ink-2);font-size:14px}
.pc-need{border:1px solid color-mix(in srgb,var(--warn) 45%,var(--line));border-radius:var(--r-lg,8px);background:var(--surface);padding:12px 14px;display:flex;gap:14px;align-items:center;flex-wrap:wrap}
.pc-need .bd{flex:1;min-width:180px;display:flex;flex-direction:column;gap:3px}
.pc-row{display:grid;grid-template-columns:56px minmax(0,1fr) 110px 120px 140px;gap:12px;align-items:center;padding:10px 14px;border:1px solid var(--line);border-radius:var(--r-lg,8px);background:var(--surface);cursor:pointer;text-align:left;font:inherit;color:inherit;width:100%}
.pc-row:hover{border-color:var(--line-strong)}
.pc-th{display:grid;grid-template-columns:56px minmax(0,1fr) 110px 120px 140px;gap:12px;padding:0 14px;font-size:11px;color:var(--muted);font-weight:600;text-transform:uppercase;letter-spacing:.4px}
.pc-cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}
.pc-day{min-height:84px;border:1px solid var(--line);border-radius:var(--r-sm,6px);background:var(--surface-2);padding:6px;display:flex;flex-direction:column;gap:4px;min-width:0}
.pc-day.today{border-color:var(--brand)}
.pc-day .d{font-size:11px;color:var(--muted)}
.pc-day button{font:inherit;font-size:11px;text-align:left;color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:4px;padding:3px 5px;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pc-mo{display:flex;align-items:center;gap:8px}
@media (max-width:760px){.pc-th{display:none}.pc-row{grid-template-columns:48px minmax(0,1fr)}.pc-row>*:nth-child(n+3){grid-column:2}.pc-cal{grid-template-columns:repeat(7,minmax(36px,1fr));overflow-x:auto}}
.pm-cols{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:12px 0}
.pm-box{background:var(--surface-2);border:1px solid var(--line);border-radius:var(--r-lg,8px);padding:12px 14px}
.pm-box b{display:block;margin:0 0 6px;color:var(--ink)}
.pm-box ul{margin:0;padding-left:18px;color:var(--ink-2);line-height:1.6;font-size:13px}
.pm-miss{display:flex;gap:12px;align-items:center;border:1px solid var(--warn);border-radius:var(--r-lg,8px);padding:10px 12px;flex-wrap:wrap}
.pm-miss .n{font-size:20px;font-weight:700;color:var(--warn)}
@media (max-width:760px){.pm-cols{grid-template-columns:minmax(0,1fr)}}
`;
  document.head.appendChild(s);
}

const api = (H, path, opts = {}) => H.apiAH(path, opts.method && opts.method !== 'GET' ? { method: opts.method, body: JSON.stringify(opts.body || {}) } : { fresh: true });
const post = (H, path, body) => api(H, path, { method: 'POST', body });
const ico = (name, size = 14) => window.icon ? window.icon(name, { size }) : '';
const toast = (msg, bad) => { const t = document.createElement('div'); t.setAttribute('role', 'status'); t.className = 'lx-toast' + (bad ? ' bad' : ''); t.style.zIndex = '9900'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 4000); };
const isClient = H => H.S && (H.S.role === 'client' || !!H.S.client);

/** The team's photos by first name, loaded once a session (team only). */
function photos(H) {
  if (PHOTOS) return Promise.resolve(PHOTOS);
  if (isClient(H)) return Promise.resolve(PHOTOS = {});
  return PHOTOS_P || (PHOTOS_P = api(H, '/api/production/photos').then(r => (PHOTOS = (r && r.photos) || {})).catch(() => (PHOTOS = {})));
}
function av(name, size = 24) {
  const n = String(name || '').split(' ')[0];
  if (!n) return `<span class="ps-av" style="background:var(--line-strong);color:var(--ink);width:${size}px;height:${size}px" title="Nobody yet">?</span>`;
  const p = PHOTOS && PHOTOS[n];
  if (p) return `<img class="ps-av" src="${esc(p)}" alt="" title="${esc(name)}" style="width:${size}px;height:${size}px" referrerpolicy="no-referrer">`;
  return `<span class="ps-av" title="${esc(name)}" style="background:${HUE[n] || 'var(--line-strong)'};width:${size}px;height:${size}px">${esc(n[0])}</span>`;
}

/** A text box as tall as its words (Asana and ClickUp descriptions): no inner scrollbar, nothing to drag. */
const grow = t => { if (!t || (window.CSS && CSS.supports && CSS.supports('field-sizing', 'content'))) return; t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; };

/* ---------- repaint without blanking the pictures: a media node whose src did not change is kept (2026-10-14) ---------- */
function keepMedia(root, repaint) {
  const old = new Map();
  if (root) root.querySelectorAll('img[src], video[src]').forEach(n => { if (!old.has(n.getAttribute('src'))) old.set(n.getAttribute('src'), n); });
  repaint();
  if (!root || !old.size) return;
  root.querySelectorAll('img[src], video[src]').forEach(n => {
    const o = old.get(n.getAttribute('src'));
    if (o && o !== n && o.tagName === n.tagName && !n.isSameNode(o)) { for (const a of n.attributes) if (a.name !== 'src') o.setAttribute(a.name, a.value); n.replaceWith(o); }
  });
}

/* ---------- a confirm that sits above the sheet (Locus's own confirmModal opened behind it, 2026-10-14) ---------- */
function confirmBox(title, text, ok = 'OK') {
  return new Promise(res => {
    const w = document.createElement('div'); w.className = 'pd-scrim';
    w.innerHTML = `<div class="pd-modal" role="alertdialog" aria-modal="true" aria-label="${esc(title)}"><h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ''}
      <div class="ft"><button type="button" class="ps-btn" data-x>Cancel</button><button type="button" class="ps-btn pri" data-ok>${esc(ok)}</button></div></div>`;
    document.body.appendChild(w);
    const done = v => { w.remove(); document.removeEventListener('keydown', key, true); res(v); };
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); done(false); } if (e.key === 'Enter') { e.preventDefault(); done(true); } };
    document.addEventListener('keydown', key, true);
    w.querySelector('[data-x]').onclick = () => done(false);
    w.querySelector('[data-ok]').onclick = () => done(true);
    w.addEventListener('mousedown', e => { if (e.target === w) done(false); });
    w.querySelector('[data-ok]').focus();
  });
}

/* ---------- a small in-app modal (text or link) ---------- */
function ask(title, label, { placeholder = '', value = '', ok = 'Add', multi = false, hint = '' } = {}) {
  return new Promise(res => {
    const w = document.createElement('div'); w.className = 'pd-scrim';
    w.innerHTML = `<div class="pd-modal" role="dialog" aria-modal="true" aria-label="${esc(title)}"><h3>${esc(title)}</h3>${hint ? `<p>${esc(hint)}</p>` : ''}
      <label>${esc(label)}${multi ? `<textarea data-v placeholder="${esc(placeholder)}">${esc(value)}</textarea>` : `<input data-v value="${esc(value)}" placeholder="${esc(placeholder)}">`}</label>
      <div class="ft"><button class="pd-btn" data-x>Cancel</button><button class="pd-btn pri" data-ok>${esc(ok)}</button></div></div>`;
    document.body.appendChild(w);
    const done = v => { w.remove(); document.removeEventListener('keydown', key); res(v); };
    const key = e => { if (e.key === 'Escape') done(null); if (e.key === 'Enter' && !multi) done($('[data-v]', w).value.trim()); };
    document.addEventListener('keydown', key);
    $('[data-x]', w).onclick = () => done(null);
    $('[data-ok]', w).onclick = () => done($('[data-v]', w).value.trim());
    w.addEventListener('mousedown', e => { if (e.target === w) done(null); });
    $('[data-v]', w).focus();
  });
}

/** Upload one file to the card: a version, inspiration or a picture for the page. Under 20MB it is one request;
 *  above that it goes up in parts (R2 multipart, three parts at a time, every part retried), so there is no size limit
 *  and a bad second does not restart the file. onProgress(0..1). */
const ONE_SHOT = 20 * 1024 * 1024;
const fmtMB = n => n >= 1024 * 1024 * 1024 ? `${(n / 1024 / 1024 / 1024).toFixed(2)} GB` : n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 1 : 0)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
const xhrJson = (method, url, body, { type, tok, onProgress } = {}) => new Promise((res, rej) => {
  const x = new XMLHttpRequest();
  x.open(method, url);
  x.setRequestHeader('Authorization', 'Bearer ' + tok);
  if (type) x.setRequestHeader('Content-Type', type);
  if (onProgress) x.upload.onprogress = e => { if (e.lengthComputable) onProgress(e.loaded, e.total); };
  x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText || '{}'); } catch {} if (x.status >= 200 && x.status < 300 && !j.error) res(j); else rej(new Error(j.error || `Upload failed (${x.status}).`)); };
  x.onerror = () => rej(new Error('The connection dropped. Try again.'));
  x.send(body);
});
/* the file's size (9x16, 4x5...) read in the browser before it goes up, so the review can show sizes as a toggle
   (2026-12-13). The worker measures pictures too; a video only gets its size here. '' when it cannot be read. */
const ASPECT_OF = [['9x16', 9 / 16], ['4x5', 4 / 5], ['2x3', 2 / 3], ['1x1', 1], ['191x1', 1.91], ['16x9', 16 / 9]];
const aspectOf = file => new Promise(res => {
  const t = (file.type || '').split('/')[0], done = (w, h) => { let best = '', d = 1; if (w > 0 && h > 0) for (const [k, r] of ASPECT_OF) { const x = Math.abs(Math.log((w / h) / r)); if (x < d) { d = x; best = k; } } res(d <= 0.04 ? best : ''); };
  if (t !== 'image' && t !== 'video') return res('');
  const url = URL.createObjectURL(file), end = (w, h) => { URL.revokeObjectURL(url); done(w, h); };
  const timer = setTimeout(() => end(0, 0), 4000);
  if (t === 'image') { const i = new Image(); i.onload = () => { clearTimeout(timer); end(i.naturalWidth, i.naturalHeight); }; i.onerror = () => { clearTimeout(timer); end(0, 0); }; i.src = url; }
  else { const v = document.createElement('video'); v.preload = 'metadata'; v.muted = true; v.onloadedmetadata = () => { clearTimeout(timer); end(v.videoWidth, v.videoHeight); }; v.onerror = () => { clearTimeout(timer); end(0, 0); }; v.src = url; }
});
/* A video's poster frame (2026-12-13): the review grids show it and load the video only when it is opened. Made in the
   browser (a Worker cannot read video): from the file being uploaded, or, for a video uploaded before, from the video
   when the team opens the card. Best effort: a failure leaves the plain play tile. */
const postPoster = async (H, fid, blob) => {
  if (!blob) return false;
  const r = await fetch(`${H.AH_URL}/api/production/poster?file=${encodeURIComponent(fid)}`, { method: 'POST', headers: { Authorization: 'Bearer ' + H.S.tok, 'Content-Type': blob.type || 'image/jpeg' }, body: blob }).catch(() => null);
  return !!(r && r.ok);
};
const POSTERED = new Set();
async function fillPosters(H, files) {
  if (!window.ReviewUI || !window.ReviewUI.frameOf) return 0;
  let n = 0;
  for (const f of (files || []).filter(x => x.kind === 'version' && x.video && !x.thumb && !POSTERED.has(x.id)).slice(0, 12)) {
    POSTERED.add(f.id);
    if (await postPoster(H, f.id, await window.ReviewUI.frameOf(f.url).catch(() => null))) n++;
  }
  return n;
}
async function upload(H, id, file, kind, onProgress = () => {}) {
  const r = await uploadRaw(H, id, file, kind, onProgress);
  const f = r && r.file;
  if (f && f.video && kind === 'version' && window.ReviewUI && window.ReviewUI.frameOf) {
    const b = await window.ReviewUI.frameOf(file).catch(() => null);
    if (await postPoster(H, f.id, b)) POSTERED.add(f.id);
  }
  return r;
}
async function uploadRaw(H, id, file, kind, onProgress = () => {}) {
  const tok = H.S.tok;
  const aspect = kind === 'version' ? await aspectOf(file).catch(() => '') : '';
  const type = file.type || ({ mov: 'video/quicktime', mp4: 'video/mp4', webm: 'video/webm', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif' }[(file.name || '').split('.').pop().toLowerCase()] || 'application/octet-stream');
  const q = `id=${encodeURIComponent(id)}&kind=${kind}&name=${encodeURIComponent(file.name || kind)}${aspect ? `&aspect=${aspect}` : ''}`;
  if (file.size <= ONE_SHOT) return xhrJson('POST', `${H.AH_URL}/api/production/upload?${q}`, file, { type, tok, onProgress: (l, t) => onProgress(l / Math.max(1, t)) });
  const st = await xhrJson('POST', `${H.AH_URL}/api/production/upload/start?${q}&type=${encodeURIComponent(type)}&size=${file.size}`, null, { tok });
  const PART = st.part || 24 * 1024 * 1024, total = Math.ceil(file.size / PART);
  const sent = new Array(total).fill(0), parts = [];
  const tick = () => onProgress(Math.min(0.999, sent.reduce((a, b) => a + b, 0) / file.size));
  let next = 1;
  const worker = async () => {
    while (next <= total) {
      const n = next++;
      const chunk = file.slice((n - 1) * PART, Math.min(file.size, n * PART));
      for (let tries = 0; ; tries++) {
        try { const r = await xhrJson('PUT', `${H.AH_URL}/api/production/upload/part?id=${encodeURIComponent(id)}&key=${encodeURIComponent(st.key)}&uploadId=${encodeURIComponent(st.uploadId)}&n=${n}`, chunk, { type: 'application/octet-stream', tok, onProgress: l => { sent[n - 1] = l; tick(); } }); parts.push({ partNumber: r.partNumber, etag: r.etag }); sent[n - 1] = chunk.size; tick(); break; }
        catch (e) { if (tries >= 4) throw e; await new Promise(r => setTimeout(r, 1500 * (tries + 1))); }
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(3, total) }, worker));
  onProgress(1);
  const res = await fetch(`${H.AH_URL}/api/production/upload/finish`, { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify({ id, key: st.key, uploadId: st.uploadId, parts, name: file.name, type, size: file.size, kind, ...(aspect ? { aspect } : {}) }) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error) throw new Error(j.error || `Upload failed (${res.status}).`);
  return j;
}
const pickFiles = (accept, multi = false) => new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = multi; i.onchange = () => res([...i.files]); i.click(); });

/* ================================================================================================================ */
/*  THE SHEET                                                                                                        */
/* ================================================================================================================ */
async function open(H, id, opts = {}) {
  css();
  const photosP = photos(H);
  const P = window.V2UI && window.V2UI.panel;
  if (!P) { toast('This page did not load. Hard-refresh (Ctrl+Shift+R).'); return; }
  P.wide = true;
  const pb = P('Loading the card...', '<p class="ps-hint" style="padding:12px 0">Loading the card...</p>');
  const host = pb && pb.closest ? pb : $('#v2panel .pb');
  const T = { id, tab: opts.tab || 'brief', data: null, B: null, dirty: false, saving: false, savedAt: null, err: '', client: isClient(H), fresh: null };
  const reload = async () => {
    T.data = await api(H, `/api/production/card?id=${encodeURIComponent(id)}`);
    if (!T.dirty) {
      T.B = JSON.parse(JSON.stringify(T.data.brief || { v: 2, html: '', format: 'Static', sizes: [] }));
      /* a page with no words yet opens on the "new test" starting page; nothing is saved until someone types */
      if (!T.client && T.data.brief && T.data.brief.blank && T.data.templates) { T.B.html = T.data.templates.new; T.fresh = 'new'; }
    }
  };
  try { await Promise.all([reload(), photosP]); } catch (e) { host.innerHTML = `<p class="ps-err">${esc(e.message || 'Could not open the card.')}</p>`; return; }
  if (!T.client) fillPosters(H, T.data.files).catch(() => {});   // videos uploaded before posters existed get one now, quietly
  const changed = () => { if (opts.onChange) opts.onChange(); };
  const c = () => T.data.card;
  const fileUrl = fid => (T.data.files.find(f => f.id === fid) || {}).url || '';
  const versions = () => T.data.files.filter(f => f.kind === 'version');
  const paintProg = () => { UP.forEach((u, i) => { const bar = $$('.ps-prog i', host)[i]; if (bar) bar.style.width = `${Math.round(u.pct * 100)}%`; const t = $$('.ps-thumb', host)[i]; if (t && !u.err) t.textContent = `${Math.round(u.pct * 100)}%`; }); };

  /* ---------- save (debounced; Save does it now) ---------- */
  let timer = null;
  const touch = () => { T.dirty = true; clearTimeout(timer); timer = setTimeout(save, 2500); paintSaved(); };
  async function save() {
    clearTimeout(timer);
    if (T.client || T.saving || !T.dirty) return;
    T.saving = true; paintSaved();
    const head = { title: ($('.ps-title', host) || {}).value, owner: ($('[data-meta="owner"]', host) || {}).value, due: ($('[data-meta="due"]', host) || {}).value, launch_on: ($('[data-meta="launch"]', host) || {}).value };
    try {
      const r = await post(H, '/api/production/save', { id, ...head, brief: T.B });
      if (r.error) throw new Error(r.error);
      T.dirty = false; T.savedAt = Date.now(); T.err = '';
      if (r.asana && !r.asana.written && r.asana.why && !/mirror is off|no Asana task/.test(r.asana.why)) T.err = `Saved in Locus. Asana did not take it: ${r.asana.why}`;
      Object.assign(T.data.card, { title: head.title || c().title, owner: head.owner, due: head.due, launch_on: head.launch_on });
      changed();
    } catch (e) { T.err = e.message || 'Could not save. Try again.'; }
    T.saving = false; paintSaved();
  }
  function paintSaved() {
    const el = $('[data-saved]', host); if (!el) return;
    el.textContent = T.saving ? 'Saving...' : T.err ? T.err : T.dirty ? 'Not saved yet' : T.savedAt ? 'Saved' : '';
    el.style.color = T.err ? 'var(--bad)' : '';
  }

  /* ---------- the pills: owner, due, launch, format ---------- */
  const chev = () => ico('chevron-down', 14) || '<span aria-hidden="true">⌄</span>';
  function pillInner(kind, v) {
    if (kind === 'owner') return `${av(v, 18)}<span class="v${v ? '' : ' none'}">${esc(v || 'Nobody yet')}</span>${chev()}`;
    if (kind === 'format') { const f = v || 'Static'; return `<span class="dot" style="background:${FMT[f] || 'var(--brand)'}"></span><span class="v">${esc(f)}</span>${chev()}`; }
    return `<span class="v${v ? '' : ' none'}">${esc(short(v) || (kind === 'launch' ? 'Not set' : 'No date'))}</span>${chev()}`;
  }
  const PILL_LABEL = { owner: 'Owner', due: 'Due date', launch: 'Launch date', format: 'Format' };
  const pill = (kind, v, cls = '') => `<button type="button" class="ps-pill${cls ? ' ' + cls : ''}" data-pick="${kind}" aria-haspopup="menu" aria-label="${PILL_LABEL[kind]}">${pillInner(kind, v)}</button>`;
  function wirePills() {
    $$('[data-pick]', host).forEach(b => b.onclick = () => {
      const kind = b.dataset.pick;
      const PT = window.ProductionTab;
      if (!PT || !PT.pickMenu) { toast('This page did not load. Hard-refresh (Ctrl+Shift+R).'); return; }
      const hid = kind === 'format' ? null : $(`[data-meta="${kind}"]`, host);
      const cur = kind === 'format' ? (T.B.format || 'Static') : (hid ? hid.value : '');
      PT.pickMenu({ kind, value: cur, anchor: b, team: T.data.team || [], onPick: v => {
        if (kind === 'format') { const ti = $('.ps-title', host); if (ti && ti.value.trim()) T.data.card.title = ti.value; T.B.format = v; touch(); paint(); return; }
        if (hid) hid.value = v;
        T.data.card[{ owner: 'owner', due: 'due', launch: 'launch_on' }[kind]] = v;   /* a repaint (Format, Sizes) keeps the pick until save() confirms it */
        b.innerHTML = pillInner(kind, v);
        touch();
      } });
    });
  }

  /* ---------- header ---------- */
  function headHtml() {
    const k = c();
    const fmt = T.B.format || 'Static';
    const appr = k.needs_client ? `Waiting on the client${k.client_due ? `, by ${short(k.client_due)}` : ''}` : k.approved_by ? `Approved by ${k.approved_by}${k.approved_at ? `, ${short(k.approved_at)}` : ''}` : 'Not sent';
    const metaRo = `<div class="ps-kv"><span>Stage</span><b>${esc(STAGE[k.board] || k.board)}</b></div>
      <div class="ps-kv"><span>Owner</span><b style="display:flex;gap:6px;align-items:center">${av(k.owner)}${esc(k.owner || 'Nobody yet')}</b></div>
      <div class="ps-kv"><span>Due</span><b>${esc(short(k.due) || 'No date')}</b></div>
      <div class="ps-kv"><span>Launch</span><b>${esc(short(k.launch_on) || 'Not set')}</b></div>`;
    /* kit pills (2026-10-20): the value is the label; a hidden input per field keeps save() reading [data-meta] as before */
    const metaRw = `<div class="ps-kv"><span>Stage</span><b>${esc(STAGE[k.board] || k.board)}</b></div>
      <div class="ps-kv"><span>Owner</span>${pill('owner', k.owner)}<input type="hidden" data-meta="owner" value="${esc(k.owner || '')}"></div>
      <div class="ps-kv"><span>Due</span>${pill('due', k.due)}<input type="hidden" data-meta="due" value="${esc(k.due || '')}"></div>
      <div class="ps-kv"><span>Launch</span>${pill('launch', k.launch_on)}<input type="hidden" data-meta="launch" value="${esc(k.launch_on || '')}"></div>`;
    const tabs = [['brief', 'Brief'], ['files', `${(T.data.ads || []).length === 1 ? 'Ad' : 'Ads'} ${(T.data.ads || []).length}`], ['comments', `Comments ${T.data.comments.filter(x => x.kind !== 'system').length}`]];
    return `<div class="ps-h">
      <div class="ps-top"><span class="ps-tag" style="--tc:${FMT[fmt] || 'var(--brand)'}">${esc(fmt)}</span><span class="sp"></span>
        ${T.client ? '' : `<span class="saved" data-saved aria-live="polite"></span><button class="ps-btn pri" data-save>Save</button>`}
        ${k.asana_url ? `<a class="ps-btn" href="${esc(k.asana_url)}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;text-decoration:none">Asana</a>` : ''}</div>
      ${T.client ? `<div style="font-size:18px;font-weight:700">${esc(k.title || 'Untitled brief')}</div>` : `<input class="ps-title" aria-label="Title" value="${esc(k.title || '')}" placeholder="Name this brief">`}
      <div class="ps-meta">${T.client ? metaRo : metaRw}<div class="ps-kv"><span>Client approval</span><b>${esc(appr)}</b></div></div>
      ${T.client ? '' : deliveryHtml(k)}
      <div class="ps-tabs" role="tablist">${tabs.map(([key, l]) => `<button class="ps-tab${T.tab === key ? ' on' : ''}" role="tab" aria-selected="${T.tab === key}" data-tab="${key}">${esc(l)}</button>`).join('')}</div></div>`;
  }

  /* ---------- Meta's part (2026-11-11): live since, the pause timer, off, and the dated history per ad ---------- */
  function deliveryHtml(k) {
    const d = k.delivery;
    const link = '<button type="button" class="ps-btn" data-link style="height:26px;margin-left:8px">Link ads</button>';
    if (d && !d.ads?.length && ['live', 'scheduled', 'ready'].includes(k.board))
      return `<div class="ps-deliv w"><b>Locus found no ads in Meta for this card.</b>${link}<div class="ps-hint" style="margin-top:4px">Tap Link ads and pick them. After that, Meta moves this card on its own.</div></div>`;
    if (!d || (!d.ads?.length && !d.events?.length)) return '';
    const line = k.board === 'off' ? `Off since ${short(d.off_on)}${d.paused_on ? `, paused ${short(d.paused_on)}` : ''}`
      : d.pause ? `Paused day ${d.pause.day} of ${d.pause.of}, since ${short(d.pause.paused_on)}. Moves to Off after 7 days unless an ad comes back on.`
      : k.board === 'live' ? `Live since ${short(d.live_on)}${d.last_spend_on ? `, last spend ${short(d.last_spend_on)}` : ''}`
      : k.board === 'scheduled' ? 'In Meta, not delivering yet.' : '';
    const ev = (d.events || []).slice().reverse().slice(0, 60).map(e => `<li><b>${esc(short(e.on_date))}</b> ${esc(EVENT[e.kind] || e.kind)}${e.ad ? `: ${esc(e.ad)}` : e.ad_id ? '' : ' (the card)'}${e.adset ? ` <span class="ps-hint">in ${esc(e.adset)}</span>` : ''}</li>`).join('');
    const ads = (d.ads || []).map(a => `<li>${esc(a.name || a.ad_id)} <span class="ps-hint">${a.adset ? `${esc(a.adset)} · ` : ''}${a.first_spend ? `${esc(short(a.first_spend))} to ${esc(short(a.last_spend))}` : 'not delivered'}${a.paused_on ? `, paused ${esc(short(a.paused_on))}` : ''} · $${Math.round(a.spend || 0).toLocaleString('en-US')}</span></li>`).join('');
    return `<div class="ps-deliv${d.pause ? ' w' : ''}">${line ? `<b>${esc(line)}</b>` : ''}${link}<details><summary>History and ads (${(d.ads || []).length})</summary>${ev ? `<ul>${ev}</ul>` : ''}${ads ? `<p class="ps-lab" style="margin-top:8px">Ads</p><ul>${ads}</ul>` : ''}</details></div>`;
  }

  /* ---------- the brief: one written page ---------- */
  const STARTS = [['new', 'New test'], ['iter', 'Iteration'], ['resize', 'Resize or cut'], ['blank', 'Blank page']];
  const TOOLS = [['bold', 'B', 'Bold (Ctrl+B)'], ['italic', 'I', 'Italic (Ctrl+I)'], ['underline', 'U', 'Underline (Ctrl+U)'], ['strike', 'S', 'Strike through'], null,
    ['h2', 'Heading', 'Heading'], ['ul', '• List', 'Bullet list'], ['ol', '1. List', 'Numbered list'], ['quote', 'Quote', 'Quote block'], null,
    ['link', 'Link', 'Add a link'], ['pic', 'Picture', 'Put a picture or video in the page'], ['at', '@', 'Mention someone']];
  const noHints = html => String(html || '').replace(/<span data-ph>[\s\S]*?<\/span>/g, '');
  function briefHtml() {
    const B = T.B;
    if (T.client) return briefRo();
    const start = T.data.templates ? `<div class="ps-start"><span>${T.fresh ? 'Starting page' : 'Start again from'}</span>${STARTS.map(([k, l]) => `<button type="button" class="ps-chip${T.fresh === k ? ' on' : ''}" data-start="${k}">${esc(l)}</button>`).join('')}<span style="flex:1"></span><span>Grey words are hints. Type over them.</span></div>` : '';
    const tb = `<div class="ps-tb" role="toolbar" aria-label="Formatting">${TOOLS.map(t => t ? `<button type="button" data-tool="${t[0]}" title="${esc(t[2])}" aria-label="${esc(t[2])}"${t[0] === 'bold' ? ' style="font-weight:800"' : t[0] === 'italic' ? ' style="font-style:italic"' : t[0] === 'underline' ? ' style="text-decoration:underline"' : t[0] === 'strike' ? ' style="text-decoration:line-through"' : ''}>${esc(t[1])}</button>` : '<span class="sep"></span>').join('')}
      <span style="flex:1"></span><button type="button" class="ps-btn" data-ai style="height:28px">Write it with AI</button></div>`;
    const doc = `<div class="ps-doc" contenteditable="true" data-doc spellcheck="true" aria-label="The brief">${B.html || '<p><br></p>'}</div>`;
    const k = c();
    const sent = k.needs_client === 'idea';
    const foot = `<div class="ps-foot">${sent ? `<span class="ps-hint">With the client${k.client_due ? `, answer due ${short(k.client_due)}` : ''}. Their answer lands here.</span><button class="ps-btn" data-send="">Take it back</button>`
      : `<button class="ps-btn" data-send="idea">Send the idea to the client</button><span class="ps-hint">Goes to their Needs you list before the ad is made.</span>`}</div>`;
    return `${start}<div>${tb}${doc}</div>
      <div class="ps-2"><div class="ps-f"><span class="ps-lab">Format</span>${pill('format', B.format, 'fit')}</div>
        <div class="ps-f"><span class="ps-lab">Sizes</span><div class="ps-chips">${SIZES.map(sz => `<button type="button" class="ps-chip${(B.sizes || []).includes(sz) ? ' on' : ''}" data-size="${esc(sz)}">${esc(sz)}</button>`).join('')}</div></div></div>
      <span class="ps-hint" style="margin-top:-8px">Saved to this card${T.data.mirror ? ' and its Asana task' : ''}. Pictures stay on the card; a pasted link stays a link.</span>${foot}
      ${k.asana_raw ? `<details class="ps-raw"><summary>Original Asana text${k.brief_fmt ? ' (the page above was laid out from it)' : ''}</summary><pre>${esc(k.asana_raw)}</pre></details>` : ''}`;
  }
  function briefRo() {
    const B = T.B, k = c();
    const decide = k.needs_client === 'idea' ? `<div class="ps-wait"><span>Mobius would like your OK on this idea before they make it${k.client_due ? `, by ${short(k.client_due)}` : ''}.</span><button class="ps-btn ok" data-decide="yes">Approve the idea</button><button class="ps-btn" data-decide="no">Ask for changes</button></div>` : '';
    const page = noHints(B.html).replace(/<span data-ai>|<\/span>/g, '');
    const body = page.replace(/<p><br><\/p>/g, '').trim() ? `<div class="ps-doc ro">${page.replace(/<a href=/g, '<a target="_blank" rel="noopener" href=')}</div>` : '<p class="ps-hint">The brief is still being written.</p>';
    return `${decide}${body}<p class="ps-hint" style="margin:0">${esc(B.format)}${B.sizes && B.sizes.length ? ` · ${esc(B.sizes.join(', '))}` : ''}</p>`;
  }

  /* ---------- files: drop zone, one group per ad, versions automatic ---------- */
  const UP = [];   // files on their way up: {name, size, pct, err}
  const adLabel = ad => ad ? `Ad ${ad}` : 'The ad';
  function filesHtml() {
    const k = c();
    const ads = T.data.ads || [];
    const sentAd = k.needs_client === 'ad';
    const canCall = !T.client || k.needs_client === 'ad' || !!k.client_sent_at;
    const ff = T.ff || 'all';
    const n = st => ads.filter(a => st === 'all' || a.status === st).length;
    const shown = ads.filter(a => ff === 'all' || a.status === ff);
    const filesOfAd = ad => T.data.files.filter(f => f.kind === 'version' && (f.ad || '') === ad).sort((x, y) => (x.version || 0) - (y.version || 0));
    const chips = ads.length > 1 ? [['all', 'All'], ['review', T.client ? 'Waiting for you' : 'To review'], ['changes', 'Changes asked'], ['approved', 'Approved']].filter(([st]) => st === 'all' || n(st))
      .map(([st, l]) => `<button type="button" class="ps-fchip${ff === st ? ' on' : ''}" data-ff="${st}">${l} <span class="n">${n(st)}</span></button>`).join('') : '';
    const bar = `<div class="ps-fbar">${chips}<span style="flex:1"></span>
      ${T.client ? '' : '<button type="button" class="ps-btn" data-upload>Upload</button>'}
      ${!T.client && ads.length ? (sentAd ? '<button type="button" class="ps-btn" data-send="">Take it back from the client</button>' : '<button type="button" class="ps-btn" data-send="ad">Send to the client</button>') + '<button type="button" class="ps-btn" data-share>Copy client link</button>' : ''}
      ${ads.length ? `<button type="button" class="ps-btn" data-dlall>Download all (${ads.length})</button>` : ''}
      ${!T.client && n('approved') > 1 && window.LaunchToMeta && window.LaunchToMeta.openBatch ? `<button type="button" class="ps-btn" data-launchall>Launch ${n('approved')} to Meta</button>` : ''}
      ${n('review') > 1 && canCall ? `<button type="button" class="ps-btn" data-allok>Approve all ${n('review')}</button>` : ''}
      ${n('review') && canCall ? `<button type="button" class="ps-btn pri" data-allrev>${n('review') === 1 ? 'Review it' : `Review all ${n('review')}`}</button>` : ads.length ? '<button type="button" class="ps-btn" data-allrev>Open the review</button>' : ''}</div>`;
    const ups = UP.length ? `<div class="ps-ups">${UP.map(u => `<div class="ps-card"><div class="ps-thumb">${u.err ? '!' : `${Math.round(u.pct * 100)}%`}</div><div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:5px"><b style="font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(u.name)}</b>${u.err ? `<span class="ps-err">${esc(u.err)}</span>` : `<div class="ps-prog"><i style="width:${Math.round(u.pct * 100)}%"></i></div><span class="ps-hint">${u.pct >= 1 ? 'Finishing...' : `${fmtMB(u.size * u.pct)} of ${fmtMB(u.size)}`}</span>`}</div></div>`).join('')}</div>` : '';
    const STAT = { review: [T.client ? 'Waiting for you' : 'Needs review', 'var(--warn)'], changes: ['Changes asked', 'var(--bad)'], approved: ['Approved', 'var(--good)'] };
    const card = a => {
      const vs = filesOfAd(a.ad), top = a.carousel ? T.data.files.find(f => f.id === a.file_id) : vs[vs.length - 1];
      if (!top) return '';
      /* a Carousel card's ad is ONE carousel: its cards in swipe order (2026-10-21) */
      const cards = a.carousel ? a.cards.map(c => ({ k: c.k, f: T.data.files.find(f => f.id === c.file_id) })).filter(c => c.f) : null;
      const st = STAT[a.status] || STAT.review;
      const asking = T.asking === a.file_id;
      const media = top.video && !top.thumb ? `<video src="${esc(top.url)}#t=0.5" muted preload="metadata" playsinline></video>` : `<img src="${esc(top.thumb || top.url)}" alt="" loading="lazy" decoding="async">`;
      const by = a.status !== 'review' && a.by ? `${a.status === 'approved' ? 'Approved' : 'Sent back'} by ${a.by}${a.at ? `, ${short(a.at)}` : ''}` : `${T.client ? '' : `${top.by || 'Someone'}, `}${short(top.created_at)}`;
      const owner = !T.client && k.owner ? ` ${esc(k.owner.split(' ')[0])} gets it in Slack.` : '';
      let acts = '';
      if (a.status === 'review' && canCall) {
        acts = asking
          ? `<label class="ps-f" style="gap:6px"><span class="ps-hint">What needs to change?${owner}</span><textarea rows="2" data-askbody placeholder="Headline bigger, logo bottom right"></textarea></label>
             <div class="row" style="justify-content:flex-end"><button type="button" class="ps-btn" data-dec="cancel" data-file="${esc(a.file_id)}" style="flex:0 0 auto">Cancel</button><button type="button" class="ps-btn pri" data-dec="send" data-file="${esc(a.file_id)}" style="flex:0 0 auto">Send back</button></div>`
          : `<div class="row"><button type="button" class="ps-btn ok" data-dec="ok" data-file="${esc(a.file_id)}">Approve</button><button type="button" class="ps-btn" data-dec="ask" data-file="${esc(a.file_id)}">Ask for changes</button></div>`;
      } else if (a.status !== 'review' && canCall) {
        acts = `<div class="row" style="justify-content:space-between"><span class="ps-hint">${esc(by)}</span><button type="button" class="ps-btn" data-dec="reopen" data-file="${esc(a.file_id)}" style="flex:0 0 auto">Change</button></div>`;
      }
      /* what the media buyer does with an approved ad: download it, or launch it to Meta paused */
      const dl = `<a class="ps-btn ghost" href="${esc(top.download || top.url)}" download title="Download v${top.version}" style="flex:0 0 auto">${'<svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v12M7 11l5 5 5-5M5 20h14"/></svg>'}Download</a>`;
      const ship = a.status === 'approved' && !T.client && window.LaunchToMeta ? (cards ? (window.LaunchToMeta.openBatch ? '<button type="button" class="ps-btn pri" data-launchcar style="flex:1 1 auto">Launch the carousel to Meta</button>' : '')
        : `<button type="button" class="ps-btn pri" data-launchf="${esc(top.id)}" style="flex:1 1 auto">Launch to Meta</button>`) : '';
      const dlc = cards ? `<button type="button" class="ps-btn ghost" data-dlcar="${esc(a.ad)}" title="Download every card" style="flex:0 0 auto">${'<svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v12M7 11l5 5 5-5M5 20h14"/></svg>'}Download ${cards.length}</button>` : dl;
      acts += `<div class="row">${ship}${dlc}</div>`;
      if (cards) return `<article class="ps-ad">
        <div class="ps-pv car" role="group" aria-label="${esc(adLabel(a.ad))}, ${cards.length} cards in swipe order">${cards.map(c => `<button type="button" class="cd" data-open="${esc(c.f.id)}" aria-label="Open card ${c.k} to review">${c.f.video && !c.f.thumb ? `<video src="${esc(c.f.url)}#t=0.5" muted preload="metadata" playsinline></video>` : `<img src="${esc(c.f.thumb || c.f.url)}" alt="" loading="lazy" decoding="async">`}<span class="ov">Card ${c.k}</span></button>`).join('')}
          <span class="ov" style="top:10px;left:10px;z-index:1">${esc(adLabel(a.ad))}</span>
          <span class="ov" style="top:10px;right:10px;z-index:1">Carousel · ${cards.length} cards</span>
          ${a.open ? `<span class="ov" style="bottom:10px;right:10px;z-index:1">${a.open} open note${a.open === 1 ? '' : 's'}</span>` : ''}</div>
        <div class="ps-adb">
          <div style="display:flex;align-items:center;gap:8px"><span class="ps-st" style="--sc:${st[1]}"><i></i>${st[0]}</span><span style="flex:1"></span>${a.status === 'review' || !canCall ? `<span class="ps-hint">${esc(by)}</span>` : ''}</div>
          ${acts}
          <span class="ps-hint">One call for the whole carousel. Tap a card to review it.</span>
        </div></article>`;
      return `<article class="ps-ad">
        <button type="button" class="ps-pv" data-open="${esc(top.id)}" aria-label="Open ${esc(adLabel(a.ad))} to review">${media}
          <span class="ov" style="top:10px;left:10px">${esc(adLabel(a.ad))}</span>
          <span class="ov" style="top:10px;right:10px" title="${vs.length} version${vs.length === 1 ? '' : 's'}">v${top.version}</span>
          ${a.open ? `<span class="ov" style="bottom:10px;right:10px">${a.open} open note${a.open === 1 ? '' : 's'}</span>` : ''}
          ${top.video ? '<span class="ov" style="bottom:10px;left:10px">Video</span>' : ''}
          <span class="open"><span>Open review</span></span></button>
        <div class="ps-adb">
          <div style="display:flex;align-items:center;gap:8px"><span class="ps-st" style="--sc:${st[1]}"><i></i>${st[0]}</span><span style="flex:1"></span>${a.status === 'review' || !canCall ? `<span class="ps-hint">${esc(by)}</span>` : ''}</div>
          ${acts}
          ${vs.length > 1 || !T.client ? `<div class="row" style="justify-content:space-between;gap:10px">${vs.length > 1 ? `<button type="button" class="ps-lnk" data-cmp="${esc(top.id)}">Compare v${vs[vs.length - 2].version} and v${top.version}</button>` : '<span></span>'}${T.client ? '' : `<button type="button" class="ps-lnk mute" data-fdel="${esc(top.id)}" data-fv="v${top.version} of ${esc(adLabel(a.ad))}" title="Delete this version">Delete v${top.version}</button>`}</div>` : ''}
        </div></article>`;
    };
    const grid = shown.length ? `<div class="ps-ads">${shown.map(card).join('')}</div>` : ads.length ? '<p class="ps-hint">No ads match. Clear the filter.</p>' : '';
    const nums = esc(k.num ? `${k.num}-1, ${k.num}-2` : '48-1, 48-2');
    const drop = T.client ? '' : `<button type="button" class="ps-dropline" data-drop><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 20h16"/></svg>
      <span>${ads.length ? `Drop more here. Name files ${nums} to land on their ad.` : `<b style="color:var(--ink)">No ads yet. Drop the finished ads here.</b> Name files ${nums} to land on their ad.`}</span></button>`;
    const empty = !ads.length && T.client ? '<p class="ps-hint">No ad yet. Check back soon.</p>' : '';
    return bar + ups + grid + drop + empty;
  }
  /* ---------- comments ---------- */
  function commentsHtml() {
    const vOf = fid => (T.data.files.find(f => f.id === fid) || {}).version;
    const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    const rows = T.data.comments.map(x => {
      if (x.kind === 'system') return `<div class="ps-sys">${esc(x.who)}: ${esc(x.body)} ${esc(when(x.created_at))}</div>`;
      const tag = x.kind === 'change_request' ? ['Changes asked', 'var(--bad)'] : x.kind === 'approval' ? ['Approved', 'var(--good)'] : x.file_id ? [`Note on v${vOf(x.file_id) || '?'}${x.at != null ? ` at ${mmss(x.at)}` : ''}`, 'var(--c-tiktok)'] : x.from_asana ? ['From Asana', 'var(--muted)'] : x.role === 'client' ? ['Client', 'var(--c-tiktok)'] : null;
      return `<div class="ps-c">${av(x.who)}<div class="bd"><div class="hd"><b>${esc(x.who)}</b><span>${esc(when(x.created_at))}</span>${tag ? `<span class="ps-tag" style="--tc:${tag[1]}">${esc(tag[0])}</span>` : ''}</div><div class="tx">${esc(x.body)}</div>${x.pending ? '<span class="ps-hint">Posting...</span>' : x.can_delete ? `<button type="button" class="ps-lnk" data-cdel="${esc(x.id)}" style="color:var(--muted)">Delete</button>` : ''}</div></div>`;
    }).join('');
    return `${rows || '<p class="ps-hint">No comments yet. Write the first.</p>'}
      <label class="ps-f" style="padding-top:6px"><span class="ps-lab">Comment</span><textarea rows="3" data-cbody placeholder="${T.client ? 'Ask Mobius anything about this ad.' : '@William can the glove be on the left side instead?'}"></textarea></label>
      <div style="display:flex;align-items:center;gap:8px"><span class="ps-hint" style="flex:1">${T.client ? 'Goes to the Mobius team.' : 'Goes to this card; @Name also sends a Slack DM.'}</span><button class="ps-btn pri" data-cpost>Post</button></div>`;
  }

  /* ---------- Link ads (2026-11-11): tap the Meta ads that belong to this card; Meta then moves it ---------- */
  async function linkAds() {
    const box = document.createElement('div');
    box.className = 'ps-la';
    box.innerHTML = '<div class="ps-la-s" role="dialog" aria-modal="true" aria-label="Link ads"><b style="font-size:16px">Link ads to #' + esc(c().num) + '</b><p class="ps-hint" style="margin:0">Loading the ads in Meta...</p></div>';
    document.body.appendChild(box);
    const onKey = e => { if (e.key === 'Escape') close(); };
    const close = () => { box.remove(); document.removeEventListener('keydown', onKey); };
    document.addEventListener('keydown', onKey);
    box.addEventListener('click', e => { if (e.target === box) close(); });
    let res;
    try { res = await api(H, `/api/production/link-ads?id=${encodeURIComponent(id)}`); if (res.error) throw new Error(res.error); }
    catch (e) { $('.ps-la-s p', box).textContent = e.message || 'Could not load the ads.'; return; }
    const was = new Set(res.ads.filter(a => a.on).map(a => a.ad_id));
    const pick = new Set(was);
    const money = n => '$' + Math.round(n || 0).toLocaleString('en-US');
    const row = a => `<label class="ps-la-r" data-ad="${esc(a.ad_id)}"><input type="checkbox"${pick.has(a.ad_id) ? ' checked' : ''}><span><b>${esc(a.name || a.ad_id)}</b>
      <span class="ps-hint">${esc([a.adset, a.campaign].filter(Boolean).join(' · '))}${a.last ? ` · last spend ${esc(short(a.last))}, ${money(a.spend)}` : ' · no spend yet'}${a.other ? ` · now on ${esc(a.other)}` : ''}</span></span></label>`;
    const s = $('.ps-la-s', box);
    s.innerHTML = `<div style="display:flex;align-items:center;gap:8px"><b style="font-size:16px;flex:1">Link ads to #${esc(c().num)}</b><button type="button" class="ps-btn" data-x>Close</button></div>
      <input type="search" placeholder="Search ad, ad set or campaign" aria-label="Search ads">
      <div class="ps-la-l"></div>
      <div class="ps-la-f"><span class="ps-hint" data-n style="flex:1"></span><button type="button" class="ps-btn pri" data-go>Save</button></div>`;
    const list = $('.ps-la-l', s), find = $('input[type=search]', s), cnt = $('[data-n]', s), go = $('[data-go]', s);
    const count = () => { const add = [...pick].filter(x => !was.has(x)).length, rem = [...was].filter(x => !pick.has(x)).length; cnt.textContent = `${pick.size} on this card${add ? `, ${add} to add` : ''}${rem ? `, ${rem} to take off` : ''}`; go.disabled = !add && !rem; };
    const draw = () => {
      const w = find.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const shown = res.ads.filter(a => !w.length || w.every(x => `${a.name} ${a.adset} ${a.campaign}`.toLowerCase().includes(x))).slice(0, 250);
      list.innerHTML = shown.length ? shown.map(row).join('') : '<p class="ps-hint" style="padding:12px">No ad matches that.</p>';
      $$('.ps-la-r input', list).forEach(i => i.onchange = () => { const k = i.closest('[data-ad]').dataset.ad; if (i.checked) pick.add(k); else pick.delete(k); count(); });
    };
    find.oninput = draw;
    $('[data-x]', s).onclick = close;
    go.onclick = async () => {
      go.disabled = true; go.textContent = 'Saving...';
      try {
        const r = await post(H, '/api/production/link-ads', { id, add: [...pick].filter(x => !was.has(x)), remove: [...was].filter(x => !pick.has(x)) });
        if (r.error) throw new Error(r.error);
        close();
        toast(r.board ? `Saved. Meta has this card in ${STAGE[r.board] || r.board}.` : 'Saved.');
        await reload(); paint(); changed();
      } catch (e) { go.disabled = false; go.textContent = 'Save'; toast(e.message || 'Could not save.', true); }
    };
    draw(); count(); find.focus();
  }

  /* ---------- paint + wire ---------- */
  function paint() {
    const keep = host.scrollTop;
    document.querySelectorAll('.ps-cpy').forEach(x => x.remove());
    keepMedia(host, () => { host.innerHTML = `<div class="ps">${headHtml()}<div class="ps-b">${T.tab === 'brief' ? briefHtml() : T.tab === 'files' ? filesHtml() : commentsHtml()}</div></div>`; });
    const hb = $('#v2panel .ph b'); if (hb) hb.textContent = `${c().num ? `#${c().num} · ` : ''}${c().brand}`;
    host.scrollTop = keep;
    wire(); paintSaved();
  }
  function wire() {
    $$('textarea', host).forEach(t => { grow(t); t.addEventListener('input', () => grow(t)); });
    $$('[data-tab]', host).forEach(b => b.onclick = () => { T.tab = b.dataset.tab; paint(); });
    const sv = $('[data-save]', host); if (sv) sv.onclick = () => { T.dirty = true; save(); };
    $$('.ps-title,[data-meta]', host).forEach(i => { i.oninput = touch; i.onchange = touch; });
    wirePills();
    const lk = $('[data-link]', host); if (lk) lk.onclick = () => linkAds();
    /* the page: the model follows every keystroke, no repaint while typing */
    const doc = $('[data-doc]', host);
    if (doc) {
      const sync = () => { T.B.html = doc.innerHTML; if (T.fresh) { T.fresh = null; const l = $('.ps-start span', host); if (l) l.textContent = 'Start again from:'; $$('[data-start].on', host).forEach(b => b.classList.remove('on')); } touch(); };
      const inside = (sel, node) => { let n = sel.anchorNode; while (n && n !== doc) { if (n.nodeType === 1 && n.matches(sel.sel || node)) return n; n = n.parentNode; } return null; };
      /* a grey hint vanishes the moment someone types over it: the typed letters take its place as plain text (never
         inside the bold label before it); the AI tint goes when its words are edited */
      doc.addEventListener('beforeinput', e => {
        const s = window.getSelection(); if (!s || !s.anchorNode || !doc.contains(s.anchorNode)) return;
        let n = s.anchorNode; let ph = null, ai = null;
        while (n && n !== doc) { if (n.nodeType === 1) { if (n.hasAttribute('data-ph')) ph = n; if (n.hasAttribute('data-ai')) ai = n; } n = n.parentNode; }
        if (ph) {
          const typed = e.inputType === 'insertText' && e.data ? e.data : '​';   // a zero-width space keeps the caret out of the bold label; the worker strips it
          const t = document.createTextNode(typed);
          ph.replaceWith(t);
          const r = document.createRange(); r.setStart(t, typed.length); r.collapse(true); s.removeAllRanges(); s.addRange(r);
          if (typed !== '​' || /^delete/.test(e.inputType || '')) { e.preventDefault(); if (typed !== '​') sync(); }
        }
        if (ai) ai.replaceWith(...ai.childNodes);
      });
      doc.addEventListener('input', sync);
      doc.addEventListener('keydown', e => {
        if ((e.ctrlKey || e.metaKey) && !e.shiftKey) { const k = e.key.toLowerCase(); if (k === 'b' || k === 'i' || k === 'u') { e.preventDefault(); document.execCommand({ b: 'bold', i: 'italic', u: 'underline' }[k]); sync(); } if (k === 's') { e.preventDefault(); T.dirty = true; save(); } }
      });
      doc.addEventListener('paste', async e => {
        const items = [...((e.clipboardData && e.clipboardData.items) || [])].filter(x => x.kind === 'file');
        if (items.length) { e.preventDefault(); for (const it of items) { const f = it.getAsFile(); if (f) await putInline(f); } return; }
        /* A pasted web address goes in as a link: over selected words it links them, on its own it is the link. */
        const plain = ((e.clipboardData && e.clipboardData.getData('text/plain')) || '').trim();
        if (/^https?:\/\/\S+$/.test(plain)) {
          e.preventDefault();
          const sel = window.getSelection();
          if (sel && sel.toString().trim()) document.execCommand('createLink', false, plain);
          else document.execCommand('insertHTML', false, `<a href="${esc(plain)}">${esc(plain)}</a>&nbsp;`);
          sync(); return;
        }
        const html = e.clipboardData && e.clipboardData.getData('text/html');
        if (html) { e.preventDefault(); document.execCommand('insertHTML', false, html.replace(/<meta[^>]*>|<!--[\s\S]*?-->/g, '').replace(/ style="[^"]*"| class="[^"]*"/g, '')); sync(); }
      });
      doc.addEventListener('dragover', e => { if ([...(e.dataTransfer.types || [])].includes('Files')) { e.preventDefault(); doc.classList.add('over'); } });
      doc.addEventListener('dragleave', () => doc.classList.remove('over'));
      doc.addEventListener('drop', async e => { doc.classList.remove('over'); const fs = [...(e.dataTransfer.files || [])]; if (!fs.length) return; e.preventDefault(); for (const f of fs) await putInline(f); });
      /* A link in an editable page cannot open on a plain click (the click places the cursor), so a click shows a bubble
         under it: the address, Open, Edit, Remove. Ctrl / Cmd + click still opens it straight away. */
      const closeLb = () => { const b = document.querySelector('.ps-lb'); if (b) b.remove(); document.removeEventListener('mousedown', lbAway, true); };
      const lbAway = e => { if (!e.target.closest('.ps-lb')) closeLb(); };
      doc.addEventListener('click', e => {
        const a = e.target.closest('a[href]'); closeLb();
        if (!a || !doc.contains(a)) return;
        if (e.ctrlKey || e.metaKey) { window.open(a.href, '_blank', 'noopener'); e.preventDefault(); return; }
        const r = a.getBoundingClientRect(), lb = document.createElement('div');
        lb.className = 'ps-lb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-label', 'Link');
        lb.innerHTML = `<span class="u" title="${esc(a.href)}">${esc(a.href.replace(/^https?:\/\//, ''))}</span><a href="${esc(a.href)}" target="_blank" rel="noopener">Open ↗</a><button type="button" data-lb="edit">Edit</button><button type="button" class="x" data-lb="rm">Remove</button>`;
        document.body.appendChild(lb);
        const w = lb.offsetWidth; lb.style.left = Math.max(12, Math.min(r.left, window.innerWidth - w - 12)) + 'px'; lb.style.top = (r.bottom + 6 + lb.offsetHeight > window.innerHeight ? r.top - lb.offsetHeight - 6 : r.bottom + 6) + 'px';
        lb.querySelector('a').onclick = () => setTimeout(closeLb, 0);
        lb.querySelector('[data-lb="rm"]').onclick = () => { closeLb(); a.replaceWith(...a.childNodes); sync(); };
        lb.querySelector('[data-lb="edit"]').onclick = async () => {
          closeLb();
          const url = await ask('Edit the link', 'Link', { value: a.getAttribute('href') || '', ok: 'Save' });
          if (!url) return;
          if (!/^https?:\/\/\S+$/.test(url)) { toast('That is not a link. It should start with https://'); return; }
          if (a.textContent === a.getAttribute('href')) a.textContent = url;
          a.setAttribute('href', url); sync();
        };
        setTimeout(() => document.addEventListener('mousedown', lbAway, true), 0);
      });
      doc.addEventListener('keydown', closeLb); host.addEventListener('scroll', closeLb, true);
      let savedRange = null;
      const keepSel = () => { const s = window.getSelection(); if (s && s.rangeCount && doc.contains(s.anchorNode)) savedRange = s.getRangeAt(0).cloneRange(); };
      const backSel = () => { doc.focus(); const s = window.getSelection(); if (savedRange) { s.removeAllRanges(); s.addRange(savedRange); } };
      $$('[data-tool]', host).forEach(b => b.onmousedown = e => e.preventDefault());
      $$('[data-tool]', host).forEach(b => b.onclick = async () => {
        const t = b.dataset.tool;
        keepSel(); backSel();
        if (t === 'bold' || t === 'italic' || t === 'underline') document.execCommand(t);
        else if (t === 'strike') document.execCommand('strikeThrough');
        else if (t === 'h2') { const cur = inside({ sel: 'h2' }); document.execCommand('formatBlock', false, cur ? 'p' : 'h2'); }
        else if (t === 'quote') { const cur = inside({ sel: 'blockquote' }); document.execCommand('formatBlock', false, cur ? 'p' : 'blockquote'); }
        else if (t === 'ul') document.execCommand('insertUnorderedList');
        else if (t === 'ol') document.execCommand('insertOrderedList');
        else if (t === 'at') document.execCommand('insertText', false, '@');
        else if (t === 'link') {
          const sel = window.getSelection(); const picked = sel ? sel.toString() : '';
          const url = await ask('Add a link', 'Link', { placeholder: 'https://www.facebook.com/ads/library/?id=...', value: /^https?:\/\//.test(picked) ? picked : '' });
          if (!url) return;
          if (!/^https?:\/\/\S+$/.test(url)) { toast('That is not a link. It should start with https://'); return; }
          backSel();
          if (picked) document.execCommand('createLink', false, url); else document.execCommand('insertHTML', false, `<a href="${esc(url)}">${esc(url)}</a>&nbsp;`);
        }
        else if (t === 'pic') { const fs = await pickFiles('image/*,video/*', true); backSel(); for (const f of fs) await putInline(f); }
        sync();
      });
      async function putInline(f) {
        if (!/^(image|video)\//.test(f.type || '')) { toast('Only a picture or a video goes in the page. Links go in as links.'); return; }
        const ph = document.createElement('span'); ph.setAttribute('data-ph', ''); ph.textContent = `Uploading ${f.name}...`;
        backSel();
        const s = window.getSelection();
        if (s && s.rangeCount && doc.contains(s.anchorNode)) { const r = s.getRangeAt(0); r.collapse(false); r.insertNode(ph); } else doc.appendChild(ph);
        try {
          const r = await upload(H, id, f, 'inline', pct => { ph.textContent = `Uploading ${f.name} ${Math.round(pct * 100)}%`; });
          T.data.files.push({ ...r.file, kind: 'inline' });
          const el = document.createElement(r.file.video ? 'video' : 'img');
          el.setAttribute('data-file', r.file.id); el.src = r.file.view || r.file.url; if (r.file.video) el.controls = true;
          ph.replaceWith(el);
          const after = document.createElement('p'); after.innerHTML = '<br>'; el.after(after);
          const range = document.createRange(); range.setStart(after, 0); range.collapse(true); const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
        } catch (e) { ph.remove(); toast(e.message || 'Upload failed.'); }
        sync();
      }
      if (T.fresh) { const first = $('[data-ph]', doc); if (first) { const r = document.createRange(); r.setStartBefore(first); r.collapse(true); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); } }
    }
    $$('[data-start]', host).forEach(b => b.onclick = async () => {
      const kind = b.dataset.start;
      if (!T.fresh && !(await confirmBox('Start the page again?', 'What is on the page now is replaced by the starting page. Pictures already uploaded stay on the card.', 'Start again'))) return;
      T.B.html = (T.data.templates || {})[kind] || '<p><br></p>'; T.fresh = kind; if (kind !== 'blank') touch(); paint();
    });
    /* structural changes: repaint (the Format pill is wired in wirePills) */
    $$('[data-size]', host).forEach(b => b.onclick = () => { const s = new Set(T.B.sizes || []); s.has(b.dataset.size) ? s.delete(b.dataset.size) : s.add(b.dataset.size); T.B.sizes = SIZES.filter(x => s.has(x)); touch(); paint(); });
    const ai = $('[data-ai]', host); if (ai) ai.onclick = async () => {
      ai.disabled = true; ai.textContent = 'Writing...';
      try {
        const r = await post(H, '/api/production/ai', { id, title: ($('.ps-title', host) || {}).value, brief: T.B });
        if (r.error) throw new Error(r.error);
        if (!r.filled) { toast(r.why || 'Nothing to fill.'); ai.disabled = false; ai.textContent = 'Write it with AI'; return; }
        T.B = { ...T.B, html: r.brief.html }; T.fresh = null; touch(); paint();
        toast(`Filled ${r.filled} spot${r.filled === 1 ? '' : 's'}. Tinted words are the AI's.`);
      } catch (e) { toast(e.message || 'The AI did not answer. Try again.'); ai.disabled = false; ai.textContent = 'Write it with AI'; }
    };
    $$('[data-send]', host).forEach(b => b.onclick = async () => {
      const what = b.dataset.send;
      if (what && !(await confirmBox(what === 'idea' ? 'Send the idea to the client?' : 'Send the ad to the client?', what === 'idea' ? 'Goes to their Needs you list for a yes or changes.' : 'The newest version goes to their Needs you list for notes, a yes or changes.', 'Send it'))) return;
      if (T.dirty) await save();
      b.disabled = true;
      try { const r = await post(H, '/api/production/send', { id, what }); if (r.error) throw new Error(r.error); await reload(); paint(); changed(); toast(what ? 'Sent. It is waiting on the client.' : 'Taken back from the client.'); }
      catch (e) { toast(e.message || 'Could not send it.'); b.disabled = false; }
    });
    /* Files tab: upload (button, the drop line, or a drop anywhere on the tab), the filters, the call on each card. */
    const take = async fs => {
      fs = fs.filter(f => /^(image|video)\//.test(f.type || '') || /\.(mov|mp4|webm|png|jpe?g|gif|webp|avif)$/i.test(f.name || ''));
      if (!fs.length) { toast('Drop an image or a video.'); return; }
      const slots = fs.map(f => { const u = { name: f.name, size: f.size, pct: 0, err: '' }; UP.push(u); return u; });
      paint();
      let moved = false, n = 0;
      await Promise.all(fs.map(async (f, i) => {
        const u = slots[i];
        try { const r = await upload(H, id, f, 'version', pct => { u.pct = pct; paintProg(); }); n++; if (r.moved) moved = true; UP.splice(UP.indexOf(u), 1); }
        catch (e) { u.err = e.message || 'Upload failed.'; }
        await reload(); paint(); changed();
      }));
      if (n) toast(`${n === 1 ? 'The ad is up.' : `${n} files are up.`}${moved ? ' The card moved to Review.' : ''}`);
      setTimeout(() => { for (let i = UP.length - 1; i >= 0; i--) if (UP[i].err) UP.splice(i, 1); paint(); }, 6000);
    };
    if (T.tab === 'files' && !T.client) {
      const fbody = $('.ps-b', host);
      $$('[data-upload],[data-drop]', host).forEach(b => b.onclick = async () => take(await pickFiles('image/*,video/*', true)));
      if (fbody) {
        fbody.ondragover = e => { if ([...(e.dataTransfer.types || [])].includes('Files')) { e.preventDefault(); fbody.classList.add('over'); } };
        fbody.ondragleave = e => { if (!fbody.contains(e.relatedTarget)) fbody.classList.remove('over'); };
        fbody.ondrop = e => { if (![...(e.dataTransfer.files || [])].length) return; e.preventDefault(); fbody.classList.remove('over'); take([...e.dataTransfer.files]); };
      }
    }
    /* Copy beside the line under the pointer, in the brief (written or read only): one click copies that line's words,
       hints left out. The label sits on its own line above (splitLabels), so a triple-click works too. */
    const cdoc = $('.ps-doc', host);
    if (cdoc) {
      let cb = null, tgt = null;
      const hideCb = () => { if (cb) cb.remove(); cb = null; tgt = null; };
      const wordsOf = el => { const x = el.cloneNode(true); x.querySelectorAll('[data-ph]').forEach(n => n.remove()); return (x.innerText || x.textContent || '').replace(/​/g, '').trim(); };
      cdoc.addEventListener('mousemove', e => {
        const blk = e.target.closest && e.target.closest('p,li,h2,h3,blockquote');
        if (!blk || !cdoc.contains(blk) || blk === tgt) return;
        hideCb();
        const words = wordsOf(blk);
        if (!words) return;
        tgt = blk;
        cb = document.createElement('button'); cb.type = 'button'; cb.className = 'ps-cpy'; cb.textContent = 'Copy'; cb.setAttribute('aria-label', 'Copy this line');
        const r = blk.getBoundingClientRect(), d = cdoc.getBoundingClientRect();
        document.body.appendChild(cb);
        cb.style.left = `${Math.max(d.left, Math.min(d.right, window.innerWidth - 8) - cb.offsetWidth - 6)}px`;
        cb.style.top = `${r.top + Math.max(0, (Math.min(r.height, 28) - cb.offsetHeight) / 2)}px`;
        cb.onmousedown = ev => ev.preventDefault();
        cb.onclick = async () => { try { await navigator.clipboard.writeText(words); cb.textContent = 'Copied'; setTimeout(hideCb, 900); } catch { toast('Could not copy. Select the line and press Ctrl+C.'); } };
        cb.onmouseleave = ev => { if (!cdoc.contains(ev.relatedTarget)) hideCb(); };
      });
      cdoc.addEventListener('mouseleave', e => { if (!(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.ps-cpy'))) hideCb(); });
      cdoc.addEventListener('keydown', hideCb);
      if (!host.dataset.cpy) { host.dataset.cpy = '1'; host.addEventListener('scroll', () => document.querySelectorAll('.ps-cpy').forEach(x => x.remove()), { passive: true }); }
    }
    $$('[data-ff]', host).forEach(b => b.onclick = () => { T.ff = b.dataset.ff; paint(); });
    const sh = $('[data-share]', host); if (sh) sh.onclick = async () => { try { const r = await post(H, '/api/production/share', { id }); await navigator.clipboard.writeText(r.url).catch(() => {}); toast('Client link copied. It opens with no login.'); } catch (e) { toast(e.message); } };
    const afterRev = async () => { await reload(); paint(); changed(); };
    /* the card shows the call the moment it is clicked (the server confirms it a moment later) */
    const guess = (fid, status) => { T.data.ads = (T.data.ads || []).map(a => a.file_id === fid ? { ...a, status, by: status === 'review' ? null : 'You', at: status === 'review' ? null : new Date().toISOString() } : a); paint(); };
    /* a call answers with every ad's state: the cards change at once, the comment list catches up behind */
    const applyDecision = r => {
      if (Array.isArray(r.ads)) T.data.ads = r.ads;
      if (r.moved) T.data.card.board = r.moved;
      if (r.all_approved && !T.client) T.data.card.needs_client = '';
      paint(); changed();
      reload().then(paint).catch(() => {});
    };
    $$('[data-open]', host).forEach(b => b.onclick = () => review(H, id, { version: b.dataset.open, onChange: afterRev, data: T.data }));
    $$('[data-cmp]', host).forEach(b => b.onclick = () => review(H, id, { version: b.dataset.cmp, compare: true, onChange: afterRev, data: T.data }));
    /* delete an uploaded version (team only): the card falls back to the version before, or the ad leaves the tab */
    $$('[data-fdel]', host).forEach(b => b.onclick = async () => {
      if (!(await confirmBox(`Delete ${b.dataset.fv}?`, 'Leaves the card and the client link; notes stay. The ad falls back to the version before.', 'Delete'))) return;
      b.disabled = true; b.textContent = 'Deleting...';
      try { const r = await post(H, '/api/production/file/delete', { file_id: b.dataset.fdel }); if (r.error) throw new Error(r.error); toast(`Deleted ${r.deleted || 'it'}.`); await afterRev(); }
      catch (e) { b.disabled = false; b.textContent = 'Delete'; toast(e.message || 'Could not delete it.', true); }
    });
    const ar = $('[data-allrev]', host); if (ar) ar.onclick = () => { const a = (T.data.ads || []).find(x => x.status === 'review') || (T.data.ads || [])[0]; review(H, id, { version: a && a.file_id, onChange: afterRev, data: T.data }); };
    $$('[data-launchf]', host).forEach(b => b.onclick = () => window.LaunchToMeta.open({ act: c().act_id, tok: H.S.tok, workFile: b.dataset.launchf, onDone: afterRev }));
    /* a carousel launches as ONE Meta carousel through the batch window (it reads the cards from the card) */
    $$('[data-launchcar]', host).forEach(b => b.onclick = () => window.LaunchToMeta.openBatch({ act: c().act_id, tok: H.S.tok, cardId: id, onDone: afterRev, onBrief: () => { T.tab = 'brief'; paint(); } }));
    $$('[data-dlcar]', host).forEach(b => b.onclick = async () => {
      const a = (T.data.ads || []).find(x => x.carousel && x.ad === b.dataset.dlcar); if (!a) return;
      for (const cd of a.cards) { const f = T.data.files.find(x => x.id === cd.file_id); if (!f) continue; const x = document.createElement('a'); x.href = f.download || f.url; x.download = f.name || ''; document.body.appendChild(x); x.click(); x.remove(); await new Promise(r => setTimeout(r, 400)); }
      toast(`${a.cards.length} cards downloading.`);
    });
    /* every approved ad of the card into one ad set, with the brief's copy (2026-10-14) */
    const la = $('[data-launchall]', host); if (la) la.onclick = () => window.LaunchToMeta.openBatch({ act: c().act_id, tok: H.S.tok, cardId: id, onDone: afterRev, onBrief: () => { T.tab = 'brief'; paint(); } });
    const dla = $('[data-dlall]', host); if (dla) dla.onclick = async () => {
      const files = (T.data.ads || []).flatMap(a => a.carousel ? a.cards.map(c => c.file_id) : [a.file_id]).map(fid => T.data.files.find(f => f.id === fid)).filter(Boolean);
      for (const f of files) { const x = document.createElement('a'); x.href = f.download || f.url; x.download = f.name || ''; document.body.appendChild(x); x.click(); x.remove(); await new Promise(r => setTimeout(r, 400)); }
      toast(`${files.length} file${files.length === 1 ? '' : 's'} downloading.`);
    };
    const askBody = $('[data-askbody]', host); if (askBody) askBody.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); const sb = $('[data-dec="send"]', host); if (sb) sb.click(); } };
    $$('[data-dec]', host).forEach(b => b.onclick = async () => {
      const what = b.dataset.dec, fid = b.dataset.file;
      if (what === 'ask') { T.asking = fid; paint(); const t = $('[data-askbody]', host); if (t) t.focus(); return; }
      if (what === 'cancel') { T.asking = null; paint(); return; }
      const body = what === 'send' ? (($('[data-askbody]', host) || {}).value || '').trim() : '';
      if (what === 'send' && !body) { const t = $('[data-askbody]', host); if (t) t.focus(); toast('Say what needs to change.'); return; }
      b.disabled = true;
      const keep = T.data.ads;
      T.asking = null; guess(fid, what === 'ok' ? 'approved' : what === 'reopen' ? 'review' : 'changes');
      try {
        const r = await post(H, '/api/production/decide', { id, file_id: fid, ok: what === 'ok', reset: what === 'reopen', body });
        if (r.error) throw new Error(r.error);
        toast(what === 'ok' ? (r.all_approved ? (T.client ? 'All approved. Thank you.' : 'Every ad is approved. The card moved to Ready.') : 'Approved.') : what === 'send' ? (T.client ? 'Sent to Mobius.' : 'Sent back to be fixed.') : 'Open for review again.');
        applyDecision(r);
      } catch (e) { T.data.ads = keep; paint(); toast(e.message || 'That did not save.', true); }
    });
    const allOk = $('[data-allok]', host); if (allOk) allOk.onclick = async () => {
      const n = (T.data.ads || []).filter(a => a.status === 'review').length;
      if (!(await confirmBox(`Approve all ${n} ads?`, T.client ? 'Mobius is told at once.' : 'Every ad still waiting is approved and the card moves to Ready.', 'Approve all'))) return;
      allOk.disabled = true;
      const keep = T.data.ads;
      (T.data.ads || []).filter(a => a.status === 'review').forEach(a => guess(a.file_id, 'approved'));
      try {
        const r = await post(H, '/api/production/decide', { id, all: true });
        if (r.error) throw new Error(r.error);
        toast(T.client ? 'All approved. Thank you.' : 'Every ad is approved. The card moved to Ready.');
        applyDecision(r);
      } catch (e) { T.data.ads = keep; paint(); toast(e.message || 'That did not save.', true); }
    };
    const cbody = $('[data-cbody]', host); if (cbody) cbody.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); const b = $('[data-cpost]', host); if (b) b.click(); } };
    $$('[data-cdel]', host).forEach(b => b.onclick = async () => {
      if (!(await confirmBox('Delete this comment?', 'It is removed for everyone.', 'Delete'))) return;
      const keep = T.data.comments; T.data.comments = keep.filter(x => x.id !== b.dataset.cdel && x.parent_id !== b.dataset.cdel); paint();
      try { const r = await post(H, '/api/production/comment/delete', { comment_id: b.dataset.cdel }); if (r.error) throw new Error(r.error); toast('Deleted.'); await reload(); paint(); }
      catch (e) { T.data.comments = keep; paint(); toast(e.message || 'Could not delete it.', true); }
    });
    const cp = $('[data-cpost]', host); if (cp) cp.onclick = async () => {
      const t = $('[data-cbody]', host), body = t.value.trim(); if (!body) { t.focus(); return; }
      /* shown at once, saved behind */
      T.data.comments = [...T.data.comments, { id: 'tmp' + Date.now(), who: 'You', role: T.client ? 'client' : 'team', body, kind: 'comment', created_at: new Date().toISOString(), pending: true }];
      paint(); const nt = $('[data-cbody]', host); if (nt) nt.focus();
      cp.disabled = true;
      try { const r = await post(H, '/api/production/comment', { id, body }); if (r.error) throw new Error(r.error); await reload(); paint(); changed(); if (r.mentions && r.mentions.length) toast(`Sent to ${r.mentions.filter(m => m.sent).map(m => m.name).join(', ') || 'nobody (Slack did not find them)'} in Slack.`); }
      catch (e) { toast(e.message || 'Could not post.'); cp.disabled = false; }
    };
    $$('[data-decide]', host).forEach(b => b.onclick = async () => {
      const ok = b.dataset.decide === 'yes';
      const body = ok ? '' : await ask('Ask for changes', 'What should change?', { multi: true, ok: 'Send it' });
      if (!ok && !body) return;
      try { const r = await post(H, '/api/production/decide', { id, ok, body }); if (r.error) throw new Error(r.error); await reload(); paint(); changed(); toast(ok ? 'Approved. Mobius can make it.' : 'Sent to Mobius.'); }
      catch (e) { toast(e.message || 'Could not send it.'); }
    });
  }
  paint();
  if (opts.tab === 'review' && versions().length) review(H, id, { onChange: async () => { await reload(); paint(); changed(); } });
}

/* ================================================================================================================ */
/*  REVIEW                                                                                                           */
/* ================================================================================================================ */
async function review(H, id, opts = {}) {
  if (!window.ReviewUI) { toast('This page did not load. Hard-refresh (Ctrl+Shift+R).'); return; }
  let data = opts.data && opts.data.card && opts.data.card.id === id ? opts.data : null;   /* the sheet's own copy: the viewer opens at once */
  if (!data) {
    await photos(H);
    try { data = await api(H, `/api/production/card?id=${encodeURIComponent(id)}`); } catch (e) { toast(e.message || 'Could not open the card.'); return; }
  }
  const client = isClient(H);
  const k = data.card;
  const label = ad => ad ? `Ad ${ad}` : 'The ad';
  /* every ad of the test goes in (the strip along the bottom); the file asked for picks where it opens */
  /* every file of the ad goes in (2026-12-13): review-ui.js sorts them into slides, sizes and versions; an old Carousel
     card's cards keep their place by `card`. One call for the whole ad, on its file_id. */
  const adsOf = d => (d.ads || []).map(a => ({ ad: a.ad, label: label(a.ad), status: a.status, by: a.by, file_id: a.file_id, carousel: !!a.carousel,
    files: d.files.filter(f => f.kind === 'version' && (f.ad || '') === a.ad).map(f => { const c = (a.cards || []).find(x => x.file_id === f.id); return c ? { ...f, card: c.k } : f; }) }));
  const canDecide = d => client ? (d.card.needs_client === 'ad' || !!d.card.client_sent_at) : true;
  const startFile = opts.version && data.files.find(f => f.id === opts.version);
  const fail = r => { if (r && r.error) throw new Error(r.error); return r; };
  return window.ReviewUI.open({
    title: k.title, num: `${k.num ? `#${k.num}` : k.brand}`, format: data.brief.format, formatColor: FMT[data.brief.format],
    ads: adsOf(data), comments: data.comments, mode: client ? 'client' : 'team', startAd: startFile ? startFile.ad || '' : undefined,
    start: opts.compare ? 'compare' : opts.version || null, canDecide: canDecide(data),
    api: {
      note: (fid, body, shape, at, name, parentId) => post(H, '/api/production/comment', { id, file_id: fid, body, shape, at, parent_id: parentId || undefined }).then(fail),
      decide: (ok, body, fid, name, reset) => post(H, '/api/production/decide', { id, ok: !!ok, reset: !!reset, body, file_id: fid }).then(fail).then(r => { toast(reset ? 'Open for review again.' : ok ? (r.all_approved ? (client ? 'All approved. Thank you.' : 'Every ad is approved. The card moved to Ready.') : 'Approved.') : (client ? 'Sent to Mobius.' : 'Sent back to be fixed.')); return r; }),
      fixed: (cid, on) => post(H, '/api/production/fixed', { comment_id: cid, fixed: on }).then(fail),
      del: cid => post(H, '/api/production/comment/delete', { comment_id: cid }).then(fail),
      share: client ? null : () => post(H, '/api/production/share', { id }).then(r => r.url),
      reload: async () => { const d = await api(H, `/api/production/card?id=${encodeURIComponent(id)}`); if (opts.data && opts.data.card && opts.data.card.id === id) Object.assign(opts.data, d); return { ads: adsOf(d), comments: d.comments, canDecide: canDecide(d) }; },
    },
    onClose: () => { if (opts.onChange) opts.onChange(); },
  });
}

/* ================================================================================================================ */
/*  THE CLIENT'S PRODUCTION                                                                                          */
/* ================================================================================================================ */
let CV = 'list';
try { CV = localStorage.getItem('pc_view') || 'list'; } catch {}
async function client(H) {
  css();
  const main = $('#main');
  const act = H.S.act;
  main.innerHTML = `<div class="pc"><div><h1>Production</h1><p class="lead">Loading...</p></div></div>`;
  let D;
  try { D = await api(H, `/api/production?act=${encodeURIComponent(act)}`); } catch (e) { main.innerHTML = `<div class="pc"><div><h1>Production</h1><p class="lead" style="color:var(--bad)">${esc(e.message || 'Could not load it.')}</p></div></div>`; return; }
  const paint = () => {
    const live = D.coming.filter(x => x.stage === 'Live').length, making = D.coming.filter(x => x.stage !== 'Live').length;
    const thisWeek = D.coming.filter(x => x.launch && x.launch >= D.today && x.launch <= addDays(D.today, 7) && x.stage !== 'Live').length;
    const lead = `${D.needs.length ? `${D.needs.length} thing${D.needs.length === 1 ? ' needs' : 's need'} your OK. ` : 'Nothing needs you right now. '}${making} ad${making === 1 ? '' : 's'} in the works${thisWeek ? `, ${thisWeek} going live this week` : ''}.`;
    const stCol = { Idea: 'var(--muted)', Making: 'var(--brand)', Ready: 'var(--good)', Live: 'var(--c-email)' };
    const thumb = x => `<div class="ps-thumb" style="width:48px;height:48px">${x.thumb ? `<img src="${esc(x.thumb)}" alt="">` : ''}</div>`;
    const needs = D.needs.map(x => `<div class="pc-need">${thumb(x)}<div class="bd"><div style="display:flex;gap:8px;align-items:center"><span class="ps-hint" style="font-weight:700">#${esc(x.num)}</span><span class="ps-tag" style="--tc:${x.what === 'idea' ? 'var(--brand)' : 'var(--good)'}">${x.what === 'idea' ? 'Idea' : 'Finished ad'}</span></div>
        <b style="font-weight:600">${esc(x.title)}</b><span class="ps-hint">${x.what === 'idea' ? 'Approve the idea before Mobius makes it' : 'Watch it, leave notes, then approve or ask for changes'}${x.due ? ` · please answer by ${short(x.due)}` : ''}${x.launch ? ` · goes live ${short(x.launch)}` : ''}</span></div>
        <button class="ps-btn" data-open="${esc(x.id)}" data-what="${x.what}">${x.what === 'idea' ? 'Read the idea' : 'Watch and comment'}</button></div>`).join('');
    const list = `<div class="pc-th"><span></span><span>Ad</span><span>Format</span><span>Where it is</span><span>Goes live</span></div>
      ${D.coming.map(x => `<button class="pc-row" data-open="${esc(x.id)}">${thumb(x)}<span style="display:flex;flex-direction:column;gap:2px;min-width:0"><span class="ps-hint" style="font-weight:700">#${esc(x.num)}</span><span style="overflow:hidden;text-overflow:ellipsis">${esc(x.title)}</span></span><span class="ps-hint">${esc(x.format)}</span><span style="font-weight:600;color:${stCol[x.stage]}">${esc(x.stage)}</span><span>${x.stage === 'Live' ? `Live since ${esc(short(x.launch))}` : esc(short(x.launch) || 'Not set yet')}</span></button>`).join('') || '<p class="ps-hint">Nothing in the works yet.</p>'}`;
    main.innerHTML = `<div class="pc">
      <div style="display:flex;align-items:flex-end;gap:16px;flex-wrap:wrap"><div style="flex:1;min-width:220px"><h1>Production</h1><p class="lead">${esc(lead)}</p></div>
        <div class="ps-seg" role="group" aria-label="View"><button class="${CV === 'list' ? 'on' : ''}" data-cv="list">List</button><button class="${CV === 'cal' ? 'on' : ''}" data-cv="cal">Calendar</button></div></div>
      ${D.needs.length ? `<section><h2 style="color:var(--warn)">Needs you · ${D.needs.length}</h2><div style="display:flex;flex-direction:column;gap:10px">${needs}</div></section>` : ''}
      <section><h2>${CV === 'cal' ? 'By launch date' : 'Coming up'}</h2>${CV === 'cal' ? calendar(D) : `<div style="display:flex;flex-direction:column;gap:8px">${list}</div>`}</section>
      <p class="ps-hint" style="margin:0">Your ads, from idea to live. Leave notes on anything; Mobius sees them right away.</p></div>`;
    $$('[data-cv]', main).forEach(b => b.onclick = () => { CV = b.dataset.cv; try { localStorage.setItem('pc_view', CV); } catch {} paint(); });
    $$('[data-open]', main).forEach(b => b.onclick = () => {
      const refresh = async () => { D = await api(H, `/api/production?act=${encodeURIComponent(act)}`).catch(() => D); paint(); };
      if (b.dataset.what === 'ad') review(H, b.dataset.open, { onChange: refresh });
      else open(H, b.dataset.open, { onChange: refresh, tab: 'brief' });
    });
  };
  let MO = null;
  const calendar = () => {
    const base = MO || D.today.slice(0, 7);
    const [y, m] = base.split('-').map(Number);
    const first = new Date(Date.UTC(y, m - 1, 1)), start = new Date(first); start.setUTCDate(1 - ((first.getUTCDay() + 6) % 7));
    const days = [];
    for (let i = 0; i < 42; i++) { const d = new Date(start); d.setUTCDate(start.getUTCDate() + i); days.push(d.toISOString().slice(0, 10)); }
    const items = D.coming.concat(D.needs.map(x => ({ ...x, stage: 'Needs you' })));
    const label = first.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    setTimeout(() => {
      $$('[data-mo]').forEach(b => b.onclick = () => { const d = new Date(Date.UTC(y, m - 1 + (+b.dataset.mo), 1)); MO = d.toISOString().slice(0, 7); paint(); });
    });
    return `<div class="pc-mo"><button class="ps-btn" data-mo="-1" aria-label="Previous month">‹</button><b>${esc(label)}</b><button class="ps-btn" data-mo="1" aria-label="Next month">›</button></div>
      <div class="pc-cal" style="margin-top:10px">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<span class="ps-hint">${d}</span>`).join('')}
      ${days.map(d => `<div class="pc-day${d === D.today ? ' today' : ''}" style="${d.slice(0, 7) !== base ? 'opacity:.45' : ''}"><span class="d">${+d.slice(8)}</span>${items.filter(x => x.launch === d).map(x => `<button data-open="${esc(x.id)}" ${x.what ? `data-what="${x.what}"` : ''} title="${esc(x.title)}">#${esc(x.num)} ${esc(x.title)}</button>`).join('')}</div>`).join('')}</div>`;
  };
  paint();
}
const addDays = (ymd, n) => { const d = new Date(`${ymd}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/* ================================================================================================================ */
/*  THE ASANA MIRROR CARD (Agency settings > Integrations)                                                           */
/* ================================================================================================================ */
async function mirrorCard(el, H) {
  if (!el) return;
  css();
  el.innerHTML = `<div class="card set-card"><h3>Asana mirror for Production</h3><p class="hint set-why">Reading Asana...</p></div>`;
  let M;
  try { M = await api(H, '/api/production/mirror'); } catch (e) { el.innerHTML = `<div class="card set-card"><h3>Asana mirror for Production</h3><p class="hint" style="color:var(--bad)">${esc(e.message)}</p></div>`; return; }
  const paint = () => {
    el.innerHTML = `<div class="card set-card"><div style="display:flex;align-items:flex-start;gap:16px;flex-wrap:wrap"><div style="flex:1;min-width:240px"><h3>Asana mirror for Production</h3>
        <p class="hint set-why">While it is on, Production and Asana stay in step both ways. Turn it off when the team works only in Locus. Nothing in Asana is archived or deleted by Locus.</p></div>
        <div class="ps-seg" role="group" aria-label="Asana mirror"><button class="${M.on ? 'on' : ''}" data-m="on">On</button><button class="${M.on ? '' : 'on'}" data-m="off">Off</button></div></div>
      <div class="pm-cols"><div class="pm-box"><b>${M.on ? 'What it does now' : 'Stopped (mirror is off)'}</b><ul><li>Moving a card moves the Asana task to the matching section</li><li>Comments copy to the Asana task, Asana comments copy back</li><li>The hourly sync from Asana (cards, briefs, due dates)</li><li>New briefs create an Asana task</li></ul></div>
        <div class="pm-box"><b>Keeps working either way</b><ul><li>The tagger and results read Locus briefs already</li><li>Studio, the Strategist and Launch to Meta</li><li>Every card, brief, comment and file in Locus</li></ul></div></div>
      ${M.total ? `<div class="pm-miss"><span class="n">${M.total}</span><span style="flex:1;min-width:200px">Cards not yet in Locus: open Asana tasks in the creative sections with no Locus card (${M.missing.filter(x => x.n).map(x => `${esc(x.name)} ${x.n}`).join(', ')}).</span><button class="ps-btn" data-see>See them</button></div>
        <div data-list hidden style="margin-top:10px">${M.missing.filter(x => x.n).map(x => `<p class="hint" style="margin:6px 0 2px"><b>${esc(x.name)}</b></p>${x.tasks.map(t => `<div style="font-size:13px">${t.url ? `<a href="${esc(t.url)}" target="_blank" rel="noopener">${esc(t.name)}</a>` : esc(t.name)}</div>`).join('')}`).join('')}</div>`
        : '<p class="hint" style="margin:0">Every open Asana card in the creative sections is in Locus.</p>'}
      ${M.missing.some(x => x.error) ? `<p class="hint" style="color:var(--warn)">Could not read: ${M.missing.filter(x => x.error).map(x => `${esc(x.name)} (${esc(x.error)})`).join(', ')}</p>` : ''}
      ${M.changed_at ? `<p class="hint" style="margin:8px 0 0">Turned ${M.on ? 'on' : 'off'} ${esc(when(M.changed_at))}${M.changed_by ? ` by ${esc(M.changed_by)}` : ''}</p>` : ''}</div>`;
    $$('[data-m]', el).forEach(b => b.onclick = async () => {
      const on = b.dataset.m === 'on'; if (on === M.on) return;
      if (!(await confirmBox(on ? 'Turn the Asana mirror back on?' : 'Turn the Asana mirror off?', on ? 'Cards, comments and briefs go to Asana again.' : 'Nothing goes to Asana until it is back on. Nothing in Asana is deleted.', on ? 'Turn it on' : 'Turn it off'))) return;
      try { const r = await api(H, '/api/production/mirror', { method: 'PUT', body: { on } }); M.on = r.on; M.changed_at = new Date().toISOString(); paint(); } catch (e) { toast(e.message); }
    });
    const see = $('[data-see]', el); if (see) see.onclick = () => { const l = $('[data-list]', el); l.hidden = !l.hidden; see.textContent = l.hidden ? 'See them' : 'Hide them'; };
  };
  paint();
}

const photoOf = n => (PHOTOS && PHOTOS[String(n || '').split(' ')[0]]) || null;
window.ProdSheet = { grow, open, review, client, mirrorCard, photos, photoOf, av, css };
})();
