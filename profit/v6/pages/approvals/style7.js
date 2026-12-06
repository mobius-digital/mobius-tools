/* Agency pages on v7 (Approvals, All brands, Clients): the page rules the kit does not carry. Tokens from
   v7-system.css only. Spacing: 24 between cards (--gap), 12 inside a row, 16 between rows of a list. */
import { addStyles } from '../../kit.js';

const CSS = `
.l7.ag7 { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; padding-top: 8px; }
.ag7 .l7-ask { margin: 0; }  /* the question on the page title's edge */

/* tiles: one row, they wrap to 3 then 2 across; a tile that filters shows it is on with the ember ring */
.ag7-tiles { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 12px; }
.ag7-tiles.four { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.ag7-tiles.three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
@media (max-width: 560px) { .ag7 .ag7-tiles.three { grid-template-columns: repeat(2, minmax(0, 1fr)); } .ag7-tiles.three > :last-child { grid-column: span 2; } }
/* All brands: what waits on a yes, by brand (a short list of links, the count on the right) */
.ag7-wls { display: flex; flex-direction: column; padding: 0 12px 4px; }
.ag7-wl { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 48px; padding: 8px 0; border-top: 1px solid var(--line); color: var(--ink); text-decoration: none; font-weight: 500; }
.ag7-wl:first-child { border-top: 0; }
.ag7-wl b { font: 600 var(--t3)/1 var(--display, inherit); font-variant-numeric: tabular-nums; }
.ag7-wl:hover span { text-decoration: underline; text-underline-offset: 3px; }
.ag7-wl:focus-visible { outline: 2px solid var(--ember); outline-offset: 2px; border-radius: 8px; }
.ag7-tiles .l7-tile { min-width: 0; text-align: left; display: flex; flex-direction: column; justify-content: flex-start; }
.ag7-tiles .l7-tile .l7-num { margin-top: 8px; }

/* All brands: the MER bars; the goal is a dashed tick at 100% of goal; under goal tinted, at goal ember */
.ag7-mer .l7-rank-t { position: relative; }
@media (min-width: 601px) { .ag7-mer .l7-rank-r { grid-template-columns: minmax(160px, 220px) minmax(0, 1fr) auto; } }
.ag7-mer .l7-rank-l b { white-space: normal; }
.ag7-warn.in { margin: 0 12px 12px; }
.ag7-mer li.nodata .l7-rank-t::after { display: none; }
.ag7-mer li.nodata .l7-rank-v { color: var(--muted); font-weight: 500; }
.ag7-mer .l7-rank-t::after { content: ''; position: absolute; top: -3px; bottom: -3px; left: var(--goal-at, 100%); border-left: 2px dashed var(--ink-2); opacity: .55; pointer-events: none; }
.ag7-mer li.under .l7-rank-t i { background: var(--bad); }  /* the brand in trouble is the strongest bar */
.ag7-mer li.at .l7-rank-t i { background: linear-gradient(90deg, color-mix(in oklab, var(--ink) 30%, var(--surface)), color-mix(in oklab, var(--ink) 19%, var(--surface))); }  /* at goal needs nothing: neutral */
.ag7-nosync { margin: 4px 12px 0; font-size: var(--t1); color: var(--muted); }
.ag7-mer li.nogoal .l7-rank-t::after { display: none; }
.ag7-dash { color: var(--muted); }
.ag7-ph { display: none !important; }
/* a name with a line under it needs a taller row than the kit's 44px, or the line touches the divider */
/* the table box decides, as the kit's own stacking does (container 600px), never the screen */
.ag7 .l7-tbl { max-height: none; }
@container (min-width: 601px) { .ag7 .l7-tbl tbody th, .ag7 .l7-tbl tbody td { height: 60px; padding-top: 8px; padding-bottom: 8px; } }
@container (max-width: 600px) { .ag7-ph { display: block !important; } }
/* creative review: the cards themselves, small and 4:5 */
.ag7-thumbs { display: flex; gap: 8px; }
.ag7-row.has-lead { grid-template-columns: 56px minmax(0, 1fr) auto; }
@media (max-width: 760px) { .ag7-row.has-lead { grid-template-columns: 56px minmax(0, 1fr); } .ag7-row.has-lead > .ag7-acts { grid-column: 2; } }
.ag7-acts .l7-btn { white-space: nowrap; }
.ag7 .l7-btn.solid { background: var(--act-bg); color: var(--act-ink); border-color: var(--act-bg); }
:root[data-theme="dark"] .ag7 .l7-btn.solid { background: var(--chipon-bg, #F2F3F5); color: var(--chipon-ink, #15171C); border-color: var(--chipon-bg, #F2F3F5); }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) .ag7 .l7-btn.solid { background: var(--chipon-bg, #F2F3F5); color: var(--chipon-ink, #15171C); border-color: var(--chipon-bg, #F2F3F5); } }
/* phone: a row's buttons share one line, equal widths, so "Do not send" never wraps alone */
@media (max-width: 560px) { .ag7-row .ag7-acts:has(> .l7-btn + .l7-btn) { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); width: 100%; } .ag7-row .ag7-acts .l7-btn { justify-content: center; padding-inline: 8px; }
  /* three buttons do not fit as equal thirds ("Send to the client" spilled out): each takes its own width, the row wraps */
  .ag7-row .ag7-acts:has(> .l7-btn + .l7-btn + .l7-btn) { display: flex; flex-wrap: wrap; } .ag7-row .ag7-acts:has(> .l7-btn + .l7-btn + .l7-btn) > .l7-btn { flex: 1 1 auto; min-width: 0; } }
.ag7-thumbs .b7-thumb { position: relative; width: 56px; aspect-ratio: 4 / 5; border-radius: 8px; overflow: hidden; display: grid; place-items: center; background: var(--surface-2); color: var(--muted); box-shadow: inset 0 0 0 1px var(--line); }
.ag7-thumbs .b7-thumb img { width: 100%; height: 100%; object-fit: cover; }
.ag7-thumbs .pr-art { padding: 4px; font-size: 0; }  /* a 56px placeholder carries no words (under the 12px floor) */
.ag7-thumbs .pr-play { position: absolute; right: 4px; bottom: 4px; width: 16px; height: 16px; border-radius: 50%; display: grid; place-items: center; background: rgba(0,0,0,.55); color: #fff; }
.ag7-thumbs .pr-play .ic { width: 9px; height: 9px; }
.ag7-thumbs .ic { width: 18px; height: 18px; }
.ag7-kt.zero .l7-num { color: var(--muted); }
.ag7-kt.on { box-shadow: 0 0 0 2px var(--ember) inset; }
.ag7-kt.on .l7-lbl span { color: var(--ink); }
@media (max-width: 1100px) { .ag7-tiles { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 900px) { .ag7-tiles.four { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 560px) { .ag7-tiles, .ag7-tiles.four { grid-template-columns: repeat(2, minmax(0, 1fr)); } }

.ag7-seg { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 12px; }
.ag7-segb { display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 14px; border-radius: var(--r-pill); border: 1px solid var(--line); background: var(--surface); color: var(--ink-2); font: 600 var(--t1)/1 var(--sans); cursor: pointer; transition: background-color .15s, border-color .15s, transform .1s; }
.ag7-segb b { font-variant-numeric: tabular-nums; color: var(--ink); }
.ag7-segb.zero { color: var(--muted); } .ag7-segb.zero b { color: var(--muted); font-weight: 400; }
.ag7-segb:hover { border-color: var(--line-strong); }
.ag7-segb:active { transform: scale(.97); }
.ag7-segb.on { border-color: var(--ember); background: color-mix(in oklab, var(--ember) 12%, var(--surface)); color: var(--ink); }
.ag7-segb:focus-visible { outline: 2px solid var(--ember); outline-offset: 2px; }
@media (max-width: 640px) { .ag7-segb { height: 40px; } }
.ag7-filter { display: flex; align-items: center; gap: 12px; margin: -8px 12px 0; font-size: var(--t1); color: var(--ink-2); }
.ag7-warn { margin: -8px 12px 0; max-width: 90ch; font-size: var(--t1); line-height: 1.5; color: var(--muted); }

/* the grid: cards two across where they pair, wide only for long lists and tables */
.ag7-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: var(--gap); align-items: start; }
.ag7-w12 { grid-column: span 12; } .ag7-w7 { grid-column: span 7; } .ag7-w5 { grid-column: span 5; } .ag7-w6 { grid-column: span 6; } .ag7-w4 { grid-column: span 4; } .ag7-w8 { grid-column: span 8; }
.ag7-col { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; }
@media (max-width: 980px) { .ag7-grid > * { grid-column: span 12; } }

/* a list of rows: what it is on the left, the buttons on the right, on the same line */
.ag7-rows { display: flex; flex-direction: column; margin-top: 4px; padding: 0 12px; container-type: inline-size; }
.ag7-rows.two > .ag7-row { align-items: start; }
.ag7-rows.two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 32px; }
@media (max-width: 980px) { .ag7-rows.two { grid-template-columns: minmax(0, 1fr); } }
.ag7-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 8px 16px; padding: 16px 0; border-top: 1px solid var(--line); }
.ag7-rows > .ag7-row:first-child, .ag7-rows.two > .ag7-row:nth-child(2) { border-top: 0; }
@media (max-width: 980px) { .ag7-rows.two > .ag7-row:nth-child(2) { border-top: 1px solid var(--line); } }
.ag7-what { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.ag7-what > b { font-size: var(--t2); font-weight: 600; color: var(--ink); line-height: 1.3; }
.ag7-what > small { font-size: var(--t1); color: var(--muted); line-height: 1.45; }
.ag7-what > small.warn { color: var(--ink-2); }
.ag7-top { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 10px; font-size: var(--t1); color: var(--muted); }
.ag7-brand { display: inline-flex; align-items: center; gap: 6px; font-weight: 600; color: var(--ink-2); min-width: 0; }
.ag7-brand i { display: none; }  /* a brand is a name: no colored dot that reads as a status */
.ag7-brand span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ag7-type::before, .ag7-age::before { content: ''; display: inline-block; width: 3px; height: 3px; border-radius: 50%; background: currentColor; opacity: .6; margin-right: 10px; vertical-align: middle; }
.ag7-age.old { color: var(--ink); font-weight: 600; }  /* ember never marks a status (DESIGN 9.1) */
.ag7-acts { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 8px; }
.ag7-acts .l7-btn { height: 36px; padding: 0 14px; }
a.l7-btn { text-decoration: none; display: inline-flex; align-items: center; justify-content: center; }
/* a narrow card (or a phone): the buttons go under what the row is, left aligned */
@container (max-width: 560px) {
  .ag7-row { grid-template-columns: minmax(0, 1fr); gap: 12px; }
  .ag7-acts { justify-content: flex-start; }
}
/* a short row (a name, a count, one button) keeps its button beside it in any width */
.ag7-rows.tight > .ag7-row { grid-template-columns: minmax(0, 1fr) auto; padding: 12px 0; }
.ag7-rows.tight .ag7-acts { justify-content: flex-end; }
@media (max-width: 640px) { .ag7-acts .l7-btn { height: 44px; } }

/* sheets */
.ag7-sheet { display: flex; flex-direction: column; gap: 12px; }
.ag7-sheet p { margin: 0; line-height: 1.5; }
.ag7-note { font-size: var(--t1); color: var(--muted); }
.ag7-lab { margin: 4px 0 0; font-size: var(--t1); font-weight: 600; color: var(--ink-2); }
.ag7-lab.row { display: flex; justify-content: space-between; align-items: baseline; }
.ag7-count { font-weight: 400; color: var(--muted); font-variant-numeric: tabular-nums; }
.ag7-err { color: var(--bad); font-size: var(--t1); }
.ag7-hold { padding: 10px 12px; border-radius: var(--r-ctl); background: color-mix(in oklab, var(--ink) 6%, transparent); color: var(--ink); font-size: var(--t1); }
.ag7-post { white-space: pre-wrap; padding: 12px 14px; border-radius: var(--r-ctl); background: var(--surface-2); border: 1px solid var(--line); font-size: 14px; line-height: 1.5; color: var(--ink); max-height: 320px; overflow: auto; }
.ag7-ta { width: 100%; box-sizing: border-box; min-height: 160px; padding: 12px 14px; border-radius: var(--r-ctl); border: 1px solid var(--line-strong); background: var(--surface); color: var(--ink); font: 14px/1.5 var(--sans); resize: vertical; }
.ag7-ta:focus-visible { outline: 2px solid var(--ember); outline-offset: 1px; }
.l7-sh-acts.wrap { flex-wrap: wrap; }
.ag7-ask { display: flex; flex-direction: column; gap: 8px; padding: 14px 16px; border-radius: var(--r-ctl); border: 1px solid color-mix(in oklab, var(--ember) 40%, var(--line)); background: color-mix(in oklab, var(--ember) 7%, var(--surface)); }
.ag7-ask b { font-size: 15px; color: var(--ink); }
.ag7-ask p { font-size: var(--t1); color: var(--ink-2); }
.ag7-ask .l7-sh-acts { margin: 4px 0 0; }
.ag7-blist { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
.ag7-blist li { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid var(--line); }
.ag7-blist li:first-child { border-top: 0; }
.ag7-blist li > div { display: flex; flex-direction: column; min-width: 0; }
.ag7-blist small { color: var(--muted); font-size: var(--t1); }
.ag7-bst { flex: none; font-size: var(--t1); font-weight: 600; color: var(--muted); }
.ag7-bst.on { color: var(--ink); font-weight: 600; } .ag7-bst.good { color: var(--good); } .ag7-bst.bad { color: var(--bad); }

/* All brands and Clients: the name cell and small figures */
.ag7-name { display: inline-flex; align-items: center; gap: 8px; min-width: 0; }
.ag7-name i { width: 10px; height: 10px; border-radius: 50%; background: var(--dot, var(--muted)); flex: none; }
.ag7-name span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ag7-sub { display: block; font-size: var(--t1); color: var(--muted); font-weight: 400; margin-top: 2px; white-space: normal; }
.ag7-link { color: var(--ink); font-weight: 600; text-decoration: underline; text-decoration-color: var(--line-strong); text-underline-offset: 3px; }
.ag7-link.zero { color: var(--muted); font-weight: 400; text-decoration: none; }
/* a count that links (All brands, Clients): a 24px target at least, 44px on a phone */
.ag7-cnt { display: inline-flex; align-items: center; justify-content: center; min-width: 24px; min-height: 24px; padding: 0 4px; border-radius: 6px; box-sizing: border-box; }
.ag7-cnt:focus-visible { outline: 2px solid var(--ember); outline-offset: 1px; }
@media (max-width: 640px), (pointer: coarse) { .ag7-cnt { min-width: 44px; min-height: 44px; } }
.ag7-steps { display: flex; flex-wrap: wrap; gap: 6px; }
.ag7-step { display: inline-flex; align-items: center; gap: 4px; height: 26px; padding: 0 10px; border-radius: var(--r-pill); font-size: var(--t1); font-weight: 600; background: color-mix(in oklab, var(--ink) 6%, transparent); color: var(--muted); }
.ag7-step.done { background: var(--good-bg); color: var(--good); }
/* setup as a five-step track: a dot per step on one rule, the label under it; done = a green check, partly done = a half dot */
.ag7-steps.line { display: grid; grid-template-columns: repeat(var(--n, 5), minmax(0, 1fr)); gap: 0; align-items: start; width: 100%; max-width: 520px; }
.ag7-steps.line .ag7-sep { display: none; }
.ag7-steps.line .ag7-step { position: relative; display: flex; flex-direction: column; align-items: center; gap: 4px; height: auto; padding: 0 2px; background: none; color: var(--muted); font-weight: 600; text-align: center; line-height: 1.2; }
.ag7-steps.line .ag7-step::before { content: ''; position: absolute; top: 8px; left: -50%; width: 100%; height: 2px; background: var(--line); z-index: 0; }
.ag7-steps.line .ag7-step:first-child::before { content: none; }
.ag7-steps.line .ag7-step.done::before, .ag7-steps.line .ag7-step.half::before { background: color-mix(in oklab, var(--good) 55%, var(--line)); }
.ag7-steps.line .ag7-dot { position: relative; z-index: 1; width: 18px; height: 18px; border-radius: 50%; display: grid; place-items: center; background: var(--surface); box-shadow: inset 0 0 0 2px var(--line-strong); color: #fff; }
.ag7-steps.line .ag7-step.done { color: var(--ink); }
.ag7-steps.line .ag7-step.done .ag7-dot { background: var(--good); box-shadow: none; }
.ag7-steps.line .ag7-step.half .ag7-dot { background: linear-gradient(90deg, var(--good) 50%, var(--surface) 50%); box-shadow: inset 0 0 0 2px var(--good); }
.ag7-steps.line .ag7-dot .ic { display: block; width: 11px; height: 11px; }
.ag7-steps.line .ag7-step > .ic { display: none; }
.ag7-steps.line .ag7-lbl { font-size: var(--t1); overflow-wrap: normal; }
.ag7-steps.line .ag7-lbl small { display: block; white-space: nowrap; font-size: var(--t1); font-weight: 500; color: var(--muted); }
.ag7-step .ic { display: none; }
.ag7-steps.line .ag7-step + .ag7-step::after { content: none; }
.ag7-steps.line .ag7-sep { width: 18px; height: 2px; margin: 0 6px; background: var(--line); border-radius: 1px; }
.ag7-step .ic { width: 13px; height: 13px; }
.ag7-people { display: flex; flex-direction: column; padding: 0 12px; }
.ag7-sheet .ag7-people { padding: 0; }
.ag7-headbtn { margin-left: auto; }
.ag7-chip { display: inline-flex; align-items: center; height: 26px; padding: 0 10px; border-radius: var(--r-pill); font-size: var(--t1); font-weight: 600; white-space: nowrap; color: var(--ink-2); background: color-mix(in oklab, var(--ink) 6%, transparent); }
.ag7-chip.us { color: var(--bad); background: var(--bad-bg); }
.ag7-chip.none { color: var(--muted); background: none; font-weight: 400; padding: 0; }
.ag7-person { display: flex; justify-content: space-between; gap: 12px; padding: 10px 0; border-top: 1px solid var(--line); }
.ag7-person:first-child { border-top: 0; }
.ag7-person small { display: block; color: var(--muted); font-size: var(--t1); }
.ag7-person span:last-child { flex: none; color: var(--muted); font-size: var(--t1); }
`;

export const addAgency7Css = () => addStyles('agency7', CSS);
