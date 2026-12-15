/* Agency > Team, the new look: the page's own layout (the parts' styles live in v7-system.css). Added only in the new
   look, by team7.js. Rows brighten on hover and press to .985; nothing lifts (DESIGN 6, motion crisp). */
export const TEAM7_CSS = `
.t7 { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; max-width: 100%; padding-top: 8px; }
.t7 > *, .t7 .l7-card > * { min-width: 0; }
.t7-answer { margin: 0 0 4px; max-width: 100%; }
.t7-eyebrow { font-size: 13px; font-weight: 600; color: var(--muted); margin-bottom: -10px; }
/* the answer leads: bigger than the page title above it */
.t7-answer > b { font-size: clamp(var(--t4), 3.4vw, var(--t5)); line-height: 1.12; letter-spacing: -.02em; text-wrap: balance; }
.t7-answer .l7-ask-a { font-size: 16px; }
.t7-warn { margin: 0; font-size: 13px; color: var(--bad); display: flex; gap: 8px; align-items: flex-start; }
.t7-warn .ic { width: 16px; height: 16px; flex: none; margin-top: 2px; }

/* the load list: who | bar against the line | numbers | state | cards. A row is a div: the name's button stretches
   over the whole row (::after), and the open comments count sits above it as its own button. */
.t7-load { display: grid; gap: 2px; padding: 0 4px 4px; }
.t7-cols, .t7-row { display: grid; grid-template-columns: minmax(170px, 1.1fr) minmax(160px, 1.6fr) 150px 176px minmax(150px, 1fr); align-items: center; column-gap: 20px; }
.t7-cols { padding: 0 40px 8px 12px; font-size: 12px; font-weight: 600; color: var(--muted); }
.t7-cols span:nth-child(3) { text-align: right; }
.t7-row { position: relative; min-height: 64px; padding: 10px 40px 10px 12px; border-radius: var(--r3); cursor: pointer; transition: background-color var(--d-fast) var(--ease-out), transform var(--d-press) var(--ease-out); }
.t7-row:has(.t7-open:focus-visible) { box-shadow: var(--focus); }
@media (hover: hover) { .t7-row:hover { background: var(--row-hover); } }
.t7-row:has(.t7-open:active) { transform: scale(.985); background: var(--row-hover); }
.t7-chev { position: absolute; right: 12px; top: 50%; translate: 0 -50%; display: grid; color: var(--muted); pointer-events: none; transition: translate var(--d-fast) var(--ease-out), color var(--d-fast) var(--ease-out); }
.t7-chev .ic { width: 18px; height: 18px; }
@media (hover: hover) { .t7-row:hover .t7-chev { color: var(--ink); translate: 2px -50%; } }
.t7-open { all: unset; display: block; min-width: 0; cursor: pointer; }
.t7-open::after { content: ''; position: absolute; inset: 0; border-radius: inherit; }
.t7-who { display: grid; min-width: 0; }
.t7-nm { display: block; font-weight: 600; font-size: 14px; color: var(--ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.t7-role { font-size: 12px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.t7-bar { position: relative; height: 12px; border-radius: var(--pill); background: var(--sunk); box-shadow: var(--sh-sunk); }
.t7-fill { position: absolute; left: 0; top: 0; bottom: 0; border-radius: var(--pill); background: color-mix(in oklab, var(--ink) 34%, transparent); transform-origin: left center; }
.t7-fill.over { background: color-mix(in oklab, var(--ink) 78%, transparent); }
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
.t7-nums.big b { color: var(--ink); font-size: 56px; }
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
.t7-key i.lt { height: 3px; background: var(--bad); }

/* Over the line: the kit's glow panel, its content on the panel's own ink */
.t7-hero { min-height: 0; --ink: var(--hero-ink); --ink-2: var(--hero-ink-2); --muted: var(--hero-ink-2); }
.t7-hero-in { display: grid; gap: 4px; padding: 12px 4px 4px; }
.t7-hero .t7-bar { background: color-mix(in oklab, var(--surface) 70%, transparent); }
.t7-hero .t7-cmt { background: var(--surface); }
/* the cards cell sits on the glow's hot corner: frosted, so its words keep their contrast in both modes */
.t7-hero .t7-cards { width: fit-content; padding: 6px 10px; border-radius: var(--r3); color: var(--ink); background: color-mix(in oklab, var(--surface) 78%, transparent); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); }

/* lists inside cards (mentions, no owner, the sheet) */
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
.t7-sh .t7-nodate { margin: 12px 0 4px; color: var(--ink-2); font-weight: 700; font-size: 14px; }

/* Today: one row per person. who + state | every plan item (links into Tasks) and tomorrow's | when, wrap-up */
/* two columns of plans on desktop, tiles stretched to the row; no plan and out sit in one strip under them */
.t7-days { position: relative; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-rows: 4px; column-gap: 33px; row-gap: 0; align-items: start; padding: 0 12px 4px; margin: 0; list-style: none; }
/* one hairline between the two columns, hairlines between people; no boxes inside the card */
.t7-days::before { content: ''; position: absolute; left: 50%; top: 0; bottom: 16px; width: 1px; background: var(--line); }
.t7-days > li { padding-bottom: 12px; }
.t7-dayrow { display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: 'who side' 'what what'; column-gap: 16px; row-gap: 10px; align-items: center; padding: 14px 0 4px; border-top: 1px solid var(--line); }
.t7-wrap { display: inline-flex; align-items: center; gap: 5px; font-size: 13px; color: var(--muted); white-space: nowrap; }
.t7-wrap.ok { color: var(--good); font-weight: 600; }
.t7-wrap .ic { width: 14px; height: 14px; }
.t7-dwho { grid-area: who; } .t7-dwhat { grid-area: what; } .t7-dside { grid-area: side; }
.t7-dwho { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; min-width: 0; }
.t7-dwho b { font-size: 14px; font-weight: 600; color: var(--ink); overflow-wrap: anywhere; }
.t7-dwho .l7-state, .t7-dside .l7-state { font-size: 12px; padding: 4px 10px 4px 7px; white-space: normal; }
.t7-dayrow.is-out .t7-dwho b { color: var(--ink-2); }
.t7-dwhat { display: grid; gap: 6px; min-width: 0; justify-items: start; }
.t7-plan { display: grid; gap: 0; margin: 0; padding: 0; list-style: none; width: 100%; }
.t7-plan li { position: relative; padding-left: 16px; font-size: 14px; line-height: 1.4; color: var(--ink); overflow-wrap: anywhere; }
.t7-plan li::before { content: ''; position: absolute; left: 3px; top: .72em; width: 5px; height: 5px; border-radius: 50%; background: color-mix(in oklab, var(--ink) 38%, transparent); }
.t7-plan a, .t7-plan span { display: inline-block; padding: 3px 0; min-height: 24px; color: inherit; text-decoration: none; border-radius: 4px; }
.t7-plan a { text-underline-offset: 3px; }
@media (hover: hover) { .t7-plan a:hover { text-decoration: underline; } }
.t7-plan a:focus-visible { outline: none; box-shadow: var(--focus); }
.t7-plan-more { margin-left: 8px; }
.t7-day-none { margin: 0; padding-top: 4px; font-size: 13px; color: var(--muted); }
.t7-day-need { display: flex; align-items: center; gap: 6px; margin: 0; font-size: 13px; font-weight: 600; color: var(--ink-2); }
.t7-day-need .ic { width: 14px; height: 14px; flex: none; }
.t7-ahead { display: grid; gap: 2px; width: 100%; margin-top: 4px; padding: 10px 0 0; border-top: 1px solid var(--line); }
.t7-ahead h4 { margin: 0 0 2px; font-size: 12px; font-weight: 600; color: var(--muted); }
.t7-ahead .t7-plan li { font-size: 13px; color: var(--ink-2); }
.t7-dside { display: flex; align-items: center; justify-content: flex-end; text-align: right; }
.t7-dside small { font-size: 12px; }

/* the person sheet */
.t7-sh { display: grid; gap: 20px; }
.t7-sh h3 { margin: 0 0 4px; font-size: 14px; font-weight: 700; }
.t7-sh .t7-list { padding: 0; margin: 0 -12px; }
.t7-sh .l7-sgrid { grid-template-columns: repeat(2, minmax(0, 1fr)); border-bottom: 1px solid var(--line); }
.t7-sh-note { margin: 0; font-size: 12px; color: var(--muted); line-height: 1.45; }
.t7-wk { overflow-x: auto; overscroll-behavior-x: contain; margin: 0 -4px; padding: 4px; }
.t7-wkg { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
.t7-wkg span { text-align: center; font-size: 12px; color: var(--muted); white-space: nowrap; }
.t7-wkg span.now { color: var(--ink); font-weight: 700; }
.t7-wkg i { display: grid; place-items: center; height: 40px; border-radius: 10px; font-style: normal; font-size: 13px; font-weight: 700; color: var(--ink-2); background: var(--sunk); }
.t7-wkg i.z { color: var(--muted); font-weight: 500; }
.t7-wkg i.late { background: var(--bad-bg); color: var(--bad); }
.t7-wkg i.peak { background: var(--grad-bar); color: var(--on-ember); }
.t7-wkg i.now { box-shadow: inset 0 0 0 2px var(--ink); }
.t7-ext { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 600; color: var(--ink-2); }
.t7-ext .ic { width: 13px; height: 13px; }


@media (max-width: 1100px) {
  .t7-cols { display: none; }
  .t7-row { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: 'who nums' 'bar bar' 'st cards'; row-gap: 10px; }
  .t7-who { grid-area: who; } .t7-bar { grid-area: bar; } .t7-nums { grid-area: nums; } .t7-st { grid-area: st; } .t7-cards { grid-area: cards; text-align: right; }
}
@media (max-width: 1000px) { .t7-days { grid-template-columns: minmax(0, 1fr); grid-auto-rows: auto; } .t7-days::before { display: none; } }
@media (max-width: 767px) {
  .t7-days { padding: 0 8px 4px; }
  .t7-dayrow { grid-template-columns: minmax(0, 1fr); grid-template-areas: 'who' 'side' 'what'; row-gap: 8px; }
  .t7-dside { justify-content: flex-start; }
  .t7-dside:empty { display: none; }
  .t7-sh .t7-list { margin: 0 -8px; }
  .t7-wkg { gap: 4px; }
  .t7-wkg span { font-size: 11px; letter-spacing: -.01em; }
  .t7-row { padding: 12px 36px 12px 8px; }
  .t7-chev { right: 8px; }
  .t7-cards { text-align: left; grid-column: 1 / -1; }
  .t7-row { grid-template-areas: 'who nums' 'bar bar' 'st st' 'cards cards'; }
  .t7-item { padding: 12px 8px; }
  .t7-side { grid-column: 1 / -1; justify-items: start; }
  .t7-ment .t7-side { grid-column: 2; grid-row: 1; justify-items: end; }
}
@media (prefers-reduced-motion: reduce) { .t7-row, .t7-item, .t7-cmt { transition: none; } .t7-row:has(.t7-open:active), a.t7-item:active, button.t7-item:active, .t7-cmt:active { transform: none; } }
`;
