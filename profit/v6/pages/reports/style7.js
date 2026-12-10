/* Reports on v7: the page-level rules the kit does not carry (the page grid, the period stepper, the read card with its
   editor, the month pace bars, the ad grid, the change list). Tokens from v7-system.css only. */
import { addStyles } from '../../kit.js';

const CSS = `
.l7.rp7 { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; padding-top: 8px; }
.rp7-busy { opacity: .55; pointer-events: none; transition: opacity var(--d-fast, .18s); }
.rp7-ask { margin: 0 12px 4px; }
.rp7-ask b { font-size: 16px; font-weight: 600; color: var(--ink); text-wrap: balance; }
.rp7-mini { font-size: var(--t1); color: var(--muted); display: inline-flex; align-items: center; gap: 6px; }
.rp7-mini.rp7-warn { color: var(--warn, #B54708); font-weight: 600; }
.rp7-mini .ic { width: 14px; height: 14px; }
.rp7-note { margin: 12px 0 0; display: flex; gap: 6px; align-items: flex-start; font-size: var(--t1); line-height: 1.5; color: var(--muted); }
.rp7-note .ic { width: 14px; height: 14px; flex: none; margin-top: 2px; }
.rp7-note.off { color: var(--ink-2); }
.rp7-h3 { margin: 20px 0 8px; font-size: 14px; font-weight: 600; color: var(--ink); }

/* the hero: eyebrow, the period with its steps and state, the number, the sentence */
.rp7-hhead { position: relative; padding: 0 12px; }
.rp7-eye { margin: 0 0 6px; display: inline-flex; align-items: center; gap: 8px; font-size: var(--t1); font-weight: 600; letter-spacing: .02em; color: var(--ink); }
.rp7-eye::before { content: ''; width: 8px; height: 8px; border-radius: 50%; background: var(--ember); box-shadow: 0 0 0 3px color-mix(in oklab, var(--ember) 25%, transparent); }
.rp7-period { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 10px; }
.rp7-pname { margin: 0; font: 600 clamp(22px, 3vw, 30px)/1.15 var(--display, inherit); letter-spacing: -.01em; color: var(--ink); text-wrap: balance; }
.rp7-step { display: inline-grid; place-items: center; width: 36px; height: 36px; border-radius: var(--pill); border: 1px solid var(--line); color: var(--ink-2); background: var(--surface); position: relative; }
.rp7-step::after { content: ''; position: absolute; inset: -4px; }
.rp7-step .ic { width: 16px; height: 16px; }
@media (hover: hover) { a.rp7-step:hover { color: var(--ember); border-color: color-mix(in oklab, var(--ember) 45%, var(--line)); } }
a.rp7-step:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
.rp7-step.off { opacity: .35; }
.rp7-st { display: inline-flex; align-items: center; gap: 5px; height: 26px; padding: 0 10px; border-radius: var(--pill); font-size: var(--t1); font-weight: 600; color: var(--ink-2); background: color-mix(in oklab, var(--ink) 7%, transparent); border: 1px solid transparent; white-space: nowrap; }
.rp7-st .ic { width: 13px; height: 13px; }
.rp7-st.good { color: var(--good); background: color-mix(in oklab, var(--good) 12%, transparent); }
.rp7-st.warn { color: var(--ink); background: color-mix(in oklab, var(--ember) 16%, transparent); }
.rp7 .rp7-lbl, .rp7-lbl { margin: 36px 12px 4px; font-size: var(--t1); font-weight: 600; color: var(--ink-2); position: relative; }
.rp7-big { padding: 0 12px 14px; align-items: center; }
.rp7-say { position: relative; z-index: 1; margin: 6px 12px 12px; padding: 8px 12px; margin-left: 0; border-radius: var(--r2); background: color-mix(in oklab, var(--surface) 72%, transparent); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); max-width: 64ch; font-size: 15px; line-height: 1.5; color: var(--ink-2); text-wrap: pretty; }
.rp7-bars { position: relative; margin: 4px 12px 8px; }
.rp7 .l7-col.up .l7-prev { border: 0; border-top: 2px dashed color-mix(in oklab, var(--ink) 72%, transparent); border-radius: 0; }
.rp7 .l7-prev { border-color: color-mix(in oklab, var(--ink) 55%, transparent); }
.rp7-days .l7-legend { margin-bottom: 44px; }
.rp7-tiles { margin-top: 8px; align-items: stretch; }
.rp7-tiles .l7-hstat { justify-content: flex-start; align-items: flex-start; text-align: left; }
.rp7-hact { margin-left: auto; display: inline-flex; align-items: center; gap: 8px; }
.rp7-every { display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 12px; border-radius: var(--pill); border: 1px solid var(--line); background: var(--surface); color: var(--ink-2); font: 600 var(--t1) var(--sans); cursor: pointer; }
.rp7-every .ic { width: 14px; height: 14px; }
.rp7-hact .rp-every-btn { display: inline-flex; align-items: center; gap: 6px; width: auto; height: 36px; margin: 0; padding: 0 12px; border-radius: var(--pill); border: 1px solid var(--line); background: var(--surface); color: var(--ink-2); font: 600 var(--t1) var(--sans); box-shadow: none; cursor: pointer; }
.rp7-hact .rp-every-btn .ic { width: 14px; height: 14px; }
.rp7-hact .rp-every-btn span { display: inline; }
@media (hover: hover) { .rp7-hact .rp-every-btn:hover { color: var(--ink); border-color: var(--line-strong); } }
.rp7-hact .rp-every-btn:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
.rp7-hact .shr-btn.page { display: inline-flex; align-items: center; gap: 6px; width: auto; max-width: none; height: 36px; margin: 0; padding: 0 14px; border-radius: var(--pill); background: var(--surface); color: var(--ink-2); box-shadow: inset 0 0 0 1px var(--line); font: 600 var(--t1) var(--sans); }
.rp7-hact .shr-btn.page .ic { width: 14px; height: 14px; }
@media (hover: hover) { .rp7-hact .shr-btn.page:hover { color: var(--ink); box-shadow: inset 0 0 0 1px var(--line-strong); } }
@media (hover: hover) { .rp7-every:hover { color: var(--ink); border-color: var(--line-strong); } }
.rp7-every:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
.rp7-tsub { display: flex; flex-direction: column; gap: 4px; align-items: flex-start; min-width: 0; max-width: 100%; }
.rp7-tsub .l7-state { max-width: 100%; white-space: normal; height: auto; min-height: 24px; padding-top: 3px; padding-bottom: 3px; line-height: 1.3; text-align: left; }
.rp7-frz { position: relative; margin: 14px 12px 0; display: flex; gap: 6px; align-items: flex-start; font-size: var(--t1); color: var(--muted); }
.rp7-frz .ic { width: 14px; height: 14px; flex: none; margin-top: 2px; }

/* the page grid: 12 columns; a card spans by what its data holds (DESIGN.md 5i) */
.rp7-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: var(--gap); align-items: start; min-width: 0; }
.rp7-grid > * { min-width: 0; }
.rp7-w12 { grid-column: span 12; } .rp7-w7 { grid-column: span 7; } .rp7-w5 { grid-column: span 5; }
.rp7-col { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; }

/* Summary: the send button carries the brand color; the card itself stays neutral (12-06 review: one ember) */
.rp7-readc { box-shadow: var(--sh-card, none); }
.rp7-read { padding: 0 12px 4px; max-width: 68ch; }
.rp7-read p { margin: 0 0 12px; font-size: 16px; line-height: 1.6; color: var(--ink); text-wrap: pretty; }
.rp7-read h3 { margin: 16px 0 6px; font-size: 14px; font-weight: 600; color: var(--ink-2); }
.rp7-read h3:first-child { margin-top: 0; }
.rp7-team { padding: 0 12px 4px; display: flex; flex-direction: column; gap: 14px; }
.rp7-team .l7-ans { padding: 0; }
.rp7-team .rp7-read { padding: 0; }
.rp7-status { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
.rp7-warn { display: inline-flex; align-items: center; gap: 6px; font-size: var(--t1); font-weight: 600; color: var(--ink); }
.rp7-warn .ic { width: 14px; height: 14px; color: var(--bad); }
.rp7-f > label { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
.rp7-ta { height: auto; min-height: 88px; padding: 12px 14px; font: 400 16px/1.55 var(--sans); resize: vertical; }
.rp7-ed { min-height: 180px; }
.rp7-btns { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.rp7-btns .l7-btn[disabled] { opacity: .45; cursor: not-allowed; }
.rp7-links { border-top: 1px solid var(--line); padding-top: 12px; }
.rp7-links .l7-btn { height: 40px; }
.rp7-sentl { margin: 0; }
.rp7-err { margin: 0; font-size: var(--t2); font-weight: 600; color: var(--bad); }
.rp7-err[hidden] { display: none; }
.rp7-pts, .rp7-more { border: 1px solid var(--line); border-radius: var(--r2); padding: 0 14px; }
.rp7-pts > summary, .rp7-more > summary { min-height: 44px; display: flex; align-items: center; cursor: pointer; font-size: var(--t2); font-weight: 600; color: var(--ink-2); }
.rp7-pts > summary:focus-visible, .rp7-more > summary:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; border-radius: 6px; }
.rp7-pts ul { margin: 0 0 12px; padding-left: 18px; font-size: var(--t2); line-height: 1.5; color: var(--ink); }
.rp7-pts small { color: var(--muted); }
.rp7-more[open] { padding-bottom: 14px; }
.rp7-more > .l7-field { margin-bottom: 12px; }

/* month pace */
.rp7-pacel { display: flex; flex-direction: column; gap: 18px; padding: 0 12px; }
.rp7-prow { display: flex; flex-direction: column; gap: 6px; }
.rp7-ptop { display: flex; align-items: baseline; gap: 8px; font-size: var(--t2); color: var(--ink-2); }
.rp7-ptop b { margin-left: auto; font-size: 16px; color: var(--ink); }
.rp7-ptrack { position: relative; height: 10px; border-radius: var(--pill); background: color-mix(in oklab, var(--ink) 8%, transparent); }
.rp7-ptrack i { position: absolute; inset: 0 auto 0 0; border-radius: var(--pill); background: linear-gradient(90deg, var(--ember-lo), var(--ember)); }
.rp7-ptrack i.sp { background: color-mix(in oklab, var(--ink) 55%, var(--surface)); }
.rp7-tick { position: absolute; top: -4px; bottom: -4px; width: 2px; margin-left: -1px; border-radius: 1px; background: var(--ink); }
.rp7-pace .rp7-note { padding: 0 12px; }

/* the plan */
.rp7-steps, .rp7-need { margin: 0; padding: 0 12px 0 32px; display: flex; flex-direction: column; gap: 8px; font-size: 15px; line-height: 1.5; color: var(--ink); }
.rp7-steps li::marker { color: var(--ink-2); font-weight: 700; }
.l7-card.rp7-plan h3.rp7-h3 { margin: 20px 0 8px; padding: 0 12px; }

/* channels and days */
.rp7-ch .rp7-note, .rp7-days .rp7-note { padding: 0 12px; }
.rp7-ch .l7-tbl tr.go { cursor: pointer; }

/* the store */
.rp7-kv { margin: 0; padding: 0 12px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 20px; }
.rp7-kv div { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.rp7-kv dt { font-size: var(--t1); font-weight: 600; color: var(--ink-2); }
.rp7-kv dd { margin: 0; display: flex; flex-direction: column; gap: 2px; }
.rp7-kv dd b { font-size: 22px; font-weight: 600; color: var(--ink); }
.rp7-store .rp7-note { padding: 0 12px; }

/* best ads */
.rp7-adg { list-style: none; margin: 0; padding: 0 12px; display: grid; grid-template-columns: repeat(var(--n, 4), minmax(0, 1fr)); gap: 16px; }
@media (max-width: 1099px) { .rp7-adg { grid-template-columns: repeat(var(--n2, 2), minmax(0, 1fr)); } }
.rp7-ad { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.rp7-th { display: block; position: relative; aspect-ratio: 4 / 5; border-radius: var(--r3); overflow: hidden; background: var(--surface-2); border: 1px solid var(--line); padding: 0; width: 100%; }
.rp7-th img { width: 100%; height: 100%; object-fit: cover; display: block; }
.rp7-pacel-np { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.rp7-pnp { display: grid; gap: 4px; padding: 12px; border-radius: var(--r2); background: color-mix(in oklab, var(--text) 4%, transparent); }
.rp7-pnp b { font-size: 24px; font-weight: 650; letter-spacing: -0.01em; }
.rp7-noimg { display: grid; place-content: center; justify-items: center; gap: 8px; width: 100%; height: 100%; padding: 12px; color: var(--muted); text-align: center;
  background: repeating-linear-gradient(135deg, transparent 0 10px, color-mix(in oklab, var(--ink) 4%, transparent) 10px 20px); border: 1px dashed var(--line-strong); border-radius: inherit; }
.rp7-noimg small { font-size: var(--t1); font-weight: 500; line-height: 1.3; max-width: 16ch; }
.rp7-noimg .ic { width: 22px; height: 22px; }
.rp7-adb { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.rp7-adn { font-size: var(--t2); font-weight: 600; line-height: 1.35; color: var(--ink); overflow: hidden; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.rp7-adb dl { margin: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(64px, 1fr)); gap: 6px 10px; }
.rp7-adb dl div { display: flex; flex-direction: column; min-width: 0; }
.rp7-adb dt { font-size: 11px; color: var(--muted); }
.rp7-adb dd { margin: 0; font-size: var(--t2); font-weight: 600; color: var(--ink); white-space: nowrap; }
.rp7-ads .rp7-note { padding: 0 12px; }

/* what we changed */
.rp7-chl { list-style: none; margin: 0; padding: 0 12px; display: flex; flex-direction: column; }
.rp7-chl li { display: grid; grid-template-columns: 80px 20px minmax(0, 1fr); gap: 10px; padding: 12px 0; border-top: 1px solid var(--line); align-items: start; }
.rp7-chl li:first-child { border-top: 0; padding-top: 0; }
.rp7-chd { font-size: var(--t1); color: var(--muted); padding-top: 2px; }
.rp7-chm svg { width: 16px; height: 16px; margin-top: 2px; }
.rp7-cht { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.rp7-cht b { font-size: var(--t2); font-weight: 600; color: var(--ink); }
.rp7-why { font-size: var(--t2); color: var(--ink-2); }
.rp7-more-l { display: inline-flex; align-items: center; gap: 4px; margin: 12px 12px 0; min-height: 44px; font-size: var(--t2); font-weight: 600; color: var(--ink); }
.rp7-more-l .ic { width: 14px; height: 14px; }

/* every report sheet */
.rp7-evl { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
.rp7-evl a { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 48px; padding: 0 12px; border-radius: var(--r2); color: var(--ink); text-decoration: none; font-weight: 500; }
.rp7-evl a.on { background: color-mix(in oklab, var(--ember) 10%, transparent); box-shadow: inset 3px 0 0 var(--ember); }
@media (hover: hover) { .rp7-evl a:hover { background: color-mix(in oklab, var(--ink) 6%, transparent); } }
.rp7-evl a:focus-visible { outline: 2px solid var(--ink); outline-offset: -2px; }

/* tablet: cards stack, the read and its side pair stay two across down to 900 */
@media (max-width: 1100px) {
  .rp7-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); } .rp7-w7, .rp7-w5 { grid-column: span 12; } .rp7-col { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); } .rp7-col > :only-child { grid-column: span 2; } }
@media (max-width: 767px) {
  .rp7-col { display: flex; }
  .rp7-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .rp7-chl li { grid-template-columns: 64px 18px minmax(0, 1fr); gap: 8px; }
  .rp7-adg { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .rp7 .l7-tbl tbody th > span, .rp7 .l7-tbl tbody td { white-space: normal; overflow-wrap: anywhere; text-overflow: clip; }
  .rp7 .rp7-lng { display: none; }
  .rp7 .l7-tbl .l7-nm-l { white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; }
  .rp7-btns .l7-btn.yes { flex: 1 1 100%; }
  .rp7-pname { font-size: 22px; }
  .rp7-hact { margin-left: 0; flex-basis: 100%; flex-wrap: wrap; }
  .rp7-hact { flex-wrap: nowrap; } .rp7-hact button { padding: 0 12px !important; } .rp7-hact button > span:not(.ic) { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  .rp7-hact .rp7-every, .rp7-hact .rp-every-btn, .rp7-hact .shr-btn.page { height: 44px; min-width: 44px; justify-content: center; }   /* a phone tap target (step 10, the 44px rule) */
  .rp7-hact .shr-btn.page { padding: 0 12px; } .rp7-hact .shr-btn.page > span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
}
/* prior week marks stay readable on the glass hero in light mode */
.rp7 .l7-prev { opacity: 1; border-width: 2px; border-color: color-mix(in oklab, var(--ink) 78%, transparent); }
.rp7 .l7-col.up .l7-prev { border-top-color: var(--ink); }
.rp7 .l7-legend .ds { border-width: 2px; border-color: color-mix(in oklab, var(--ink) 78%, transparent); }
/* the Chart/Table switch sits on the legend row, not above it */
@media (min-width: 768px) {
  .rp7 .l7-withtbl:has(> .l7-view .l7-legend) > .l7-view-sw { position: relative; z-index: 2; height: 0; overflow: visible; display: flex; justify-content: flex-end; }
  .rp7 .l7-withtbl:has(> .l7-view .l7-legend) > .l7-view-sw > .l7-segc { transform: translateY(6px); }
  .rp7 .l7-withtbl .l7-legend { padding-right: 140px; min-height: 32px; align-items: center; }
}
/* the Meta mark's blue is too dark on dark cards */
[data-theme=dark] .rp7 .src-logo path[fill="#0467DF"] { fill: #5AA2FF; }
`;
export const addReport7Css = () => addStyles('rp7-css', CSS);
