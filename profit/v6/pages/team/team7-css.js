/* Agency > Team, the new look: the page's own layout (the parts' styles live in v7-system.css). Added only in the new
   look, by team7.js. Rows brighten on hover and press to .985; nothing lifts (DESIGN 6, motion crisp). */
export const TEAM7_CSS = `
.t7 { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; max-width: 100%; padding-top: 8px; }
.t7 > *, .t7 .l7-card > * { min-width: 0; }
.t7-warn { margin: 0; font-size: 13px; color: var(--bad); display: flex; gap: 8px; align-items: flex-start; }
.t7-warn .ic { width: 16px; height: 16px; flex: none; margin-top: 2px; }

/* the load list: who | bar against the line | numbers | state | cards. A row is a div: the name's button stretches
   over the whole row (::after), and the open comments count sits above it as its own button. */
.t7-load { display: grid; gap: 2px; padding: 0 4px 4px; }
.t7-cols, .t7-row { display: grid; grid-template-columns: minmax(170px, 1.1fr) minmax(160px, 1.6fr) 104px 176px minmax(150px, 1fr); align-items: center; column-gap: 20px; }
.t7-cols { padding: 0 12px 8px; font-size: 12px; font-weight: 600; color: var(--muted); }
.t7-cols span:nth-child(3) { text-align: right; }
.t7-row { position: relative; min-height: 64px; padding: 10px 12px; border-radius: var(--r3); cursor: pointer; transition: background-color var(--d-fast) var(--ease-out), transform var(--d-press) var(--ease-out); }
.t7-row:has(.t7-open:focus-visible) { box-shadow: var(--focus); }
@media (hover: hover) { .t7-row:hover { background: var(--row-hover); } }
.t7-row:has(.t7-open:active) { transform: scale(.985); background: var(--row-hover); }
.t7-open { all: unset; display: block; min-width: 0; cursor: pointer; }
.t7-open::after { content: ''; position: absolute; inset: 0; border-radius: inherit; }
.t7-who { display: grid; min-width: 0; }
.t7-nm { display: block; font-weight: 600; font-size: 14px; color: var(--ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.t7-role { font-size: 12px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.t7-bar { position: relative; height: 12px; border-radius: var(--pill); background: var(--sunk); box-shadow: var(--sh-sunk); }
.t7-fill { position: absolute; left: 0; top: 0; bottom: 0; border-radius: var(--pill); background: color-mix(in oklab, var(--ink) 34%, transparent); transform-origin: left center; }
.t7-fill.over { background: var(--grad-bar); }
.t7-late { position: absolute; left: 0; bottom: -7px; height: 3px; border-radius: 2px; background: var(--bad); }
.t7-line { position: absolute; top: -4px; bottom: -4px; width: 2px; margin-left: -1px; border-radius: 1px; background: var(--ink); }
.t7-nums { text-align: right; font-variant-numeric: proportional-nums; font-feature-settings: 'cv11', 'pnum'; line-height: 1.3; }
.t7-nums b { display: block; font-size: 15px; color: var(--ink); }
.t7-nums small { font-size: 12px; color: var(--muted); }
.t7-nums small.bad { color: var(--bad); font-weight: 600; }
/* the page's one large figure: the busiest person's open count */
.t7-row.hot { min-height: 96px; }
/* proportional figures on the big numeral: the font's default tnum set 11 as "1 1" */
.t7-nums.big b { font-size: 48px; line-height: 1; font-weight: 700; letter-spacing: -.02em; margin-bottom: 4px; font-variant-numeric: proportional-nums; font-feature-settings: 'cv11', 'pnum'; }
.t7-nums.big small { display: block; }
.t7-st { justify-self: start; }
.t7-st .l7-state { font-size: 12px; padding: 4px 10px 4px 7px; font-variant-numeric: proportional-nums; font-feature-settings: 'cv11', 'pnum'; }
.t7-cards { font-size: 13px; color: var(--ink-2); line-height: 1.35; }
.t7-cards small { display: block; font-size: 12px; color: var(--muted); }
.t7-cmt { position: relative; z-index: 1; display: flex; width: fit-content; align-items: center; gap: 4px; margin-top: 3px; padding: 4px 10px 4px 8px; border: 0; border-radius: var(--pill); font: inherit; font-size: 12px; font-weight: 600; color: var(--ink-2); background: color-mix(in oklab, var(--ink) 7%, transparent); cursor: pointer; white-space: nowrap; transition: background-color var(--d-fast) var(--ease-out), transform var(--d-press) var(--ease-out); }
.t7-cmt .ic { width: 13px; height: 13px; }
@media (hover: hover) { .t7-cmt:hover { background: color-mix(in oklab, var(--ink) 13%, transparent); } }
.t7-cmt:active { transform: scale(.97); }
.t7-cmt:focus-visible { outline: none; box-shadow: var(--focus); }
.t7-key { display: flex; flex-wrap: wrap; gap: 6px 18px; padding: 8px 12px 6px; font-size: 12px; color: var(--muted); }
.t7-key span { display: inline-flex; align-items: center; gap: 6px; }
.t7-key i { display: inline-block; width: 14px; height: 8px; border-radius: 4px; }
.t7-key i.ln { width: 2px; height: 12px; border-radius: 1px; background: var(--ink); }
.t7-key i.ov { background: var(--grad-bar); }
.t7-key i.lt { height: 3px; background: var(--bad); }

/* lists inside cards (mentions, no owner, check-in, the sheet) */
.t7-list { display: grid; gap: 2px; padding: 0 4px 4px; margin: 0; list-style: none; }
.t7-item { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 12px; align-items: start; padding: 12px; border-radius: var(--r3); color: inherit; text-decoration: none; transition: background-color var(--d-fast) var(--ease-out), transform var(--d-press) var(--ease-out); }
a.t7-item, button.t7-item { cursor: pointer; width: 100%; border: 0; background: none; font: inherit; text-align: left; }
a.t7-item:focus-visible, button.t7-item:focus-visible { outline: none; box-shadow: var(--focus); }
@media (hover: hover) { a.t7-item:hover, button.t7-item:hover { background: var(--row-hover); } }
a.t7-item:active, button.t7-item:active { transform: scale(.985); background: var(--row-hover); }
.t7-it { display: grid; gap: 3px; min-width: 0; }
.t7-it b { font-size: 14px; font-weight: 600; color: var(--ink); overflow-wrap: anywhere; }
.t7-it small { font-size: 12px; color: var(--muted); overflow-wrap: anywhere; }
.t7-ment { padding: 14px 12px; }
.t7-ment .t7-it { gap: 6px; }
.t7-ment q { font-size: 17px; line-height: 1.4; font-weight: 500; color: var(--ink); overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.t7-sub { margin: 8px 12px 0; font-size: 13px; font-weight: 600; color: var(--muted); }
.t7-focus:focus { outline: none; }
.t7-side { display: grid; justify-items: end; gap: 6px; font-size: 12px; color: var(--muted); white-space: nowrap; }
.t7-new { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; color: var(--ink); }
.t7-new::before { content: ''; width: 8px; height: 8px; border-radius: 50%; background: var(--ink); }
.t7-due { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--muted); white-space: nowrap; }
.t7-due.bad { color: var(--bad); font-weight: 600; }
.t7-due .ic { width: 14px; height: 14px; }
.t7-more { padding: 4px 12px 12px; }
.t7-cnt { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 600; color: var(--ink-2); padding: 3px 9px; border-radius: var(--pill); background: color-mix(in oklab, var(--ink) 7%, transparent); white-space: nowrap; }
.t7-cnt .ic { width: 13px; height: 13px; }
.t7-cirow { display: grid; grid-template-columns: repeat(auto-fill, minmax(124px, 1fr)); gap: 8px; padding: 0 4px 4px; margin: 0; list-style: none; }
.t7-ci-i { display: grid; gap: 6px; align-content: start; justify-items: start; height: 100%; padding: 12px; border-radius: var(--r3); background: color-mix(in oklab, var(--ink) 4%, transparent); }
.t7-ci-i b { font-size: 14px; font-weight: 600; color: var(--ink); overflow-wrap: anywhere; }
.t7-ci-i small { font-size: 12px; color: var(--muted); line-height: 1.4; overflow-wrap: anywhere; }
.t7-ci .l7-state { font-size: 12px; padding: 4px 10px 4px 7px; white-space: normal; }

/* the person sheet */
.t7-sh { display: grid; gap: 20px; }
.t7-sh h3 { margin: 0 0 4px; font-size: 14px; font-weight: 700; }
.t7-sh .t7-list { padding: 0; margin: 0 -12px; }
.t7-sh-note { margin: 0; font-size: 12px; color: var(--muted); line-height: 1.45; }
.t7-wk { overflow-x: auto; overscroll-behavior-x: contain; margin: 0 -4px; padding: 4px; }
.t7-wkg { display: grid; grid-template-columns: repeat(7, minmax(40px, 1fr)); gap: 6px; min-width: 300px; }
.t7-wkg span { text-align: center; font-size: 12px; color: var(--muted); }
.t7-wkg span.now { color: var(--ink); font-weight: 700; }
.t7-wkg i { display: grid; place-items: center; height: 40px; border-radius: 10px; font-style: normal; font-size: 13px; font-weight: 700; color: var(--ink-2); background: var(--sunk); }
.t7-wkg i.z { color: var(--muted); font-weight: 500; }
.t7-wkg i.late { background: var(--bad-bg); color: var(--bad); }
.t7-wkg i.peak { background: var(--grad-bar); color: var(--on-ember); }
.t7-wkg i.now { box-shadow: inset 0 0 0 2px var(--ink); }
.t7-ext { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 600; color: var(--ink-2); }
.t7-ext .ic { width: 13px; height: 13px; }

/* the pair at the foot: No owner + Today's check-in */
.t7-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--gap); align-items: stretch; }

@media (max-width: 1100px) {
  .t7-cols { display: none; }
  .t7-row { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: 'who nums' 'bar bar' 'st cards'; row-gap: 10px; }
  .t7-who { grid-area: who; } .t7-bar { grid-area: bar; } .t7-nums { grid-area: nums; } .t7-st { grid-area: st; } .t7-cards { grid-area: cards; text-align: right; }
}
@media (max-width: 900px) { .t7-pair { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 767px) {
  .t7-row { padding: 12px 8px; }
  .t7-cards { text-align: left; grid-column: 1 / -1; }
  .t7-row { grid-template-areas: 'who nums' 'bar bar' 'st st' 'cards cards'; }
  .t7-item { padding: 12px 8px; }
  .t7-side { grid-column: 1 / -1; justify-items: start; }
  .t7-ment .t7-side { grid-column: 2; grid-row: 1; justify-items: end; }
}
@media (prefers-reduced-motion: reduce) { .t7-row, .t7-item, .t7-cmt { transition: none; } .t7-row:has(.t7-open:active), a.t7-item:active, button.t7-item:active, .t7-cmt:active { transform: none; } }
`;
