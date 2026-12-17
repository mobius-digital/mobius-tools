/* Creative > Production in the new look: its own stylesheet (added by board7.js only when look.js isV7, so the old
   look never loads a rule of it). Every rule sits under :root[data-look="v7"] and the page's own .b7 / .b7p / .b7n
   roots. Tokens only (tokens.css); the status dots reuse the meaning colors. Benchmarks: Asana and ClickUp boards,
   calm columns with counts, compact cards, a side panel for the card. */
const R = ':root[data-look="v7"]';
export const BOARD7_CSS = `
${R} .b7 { --b7-col: 288px; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--sp-4); grid-column: 1 / -1; width: 100%; min-width: 0; }
${R} .b7 .sp { flex: 1; }
${R} .b7-dot { width: 8px; height: 8px; border-radius: 50%; flex: none; background: var(--faint); }
${R} .b7-dot.making { background: var(--slate); }
${R} .b7-dot.review { background: var(--warn-dot); }
${R} .b7-dot.ready, ${R} .b7-dot.scheduled { background: var(--good); }
${R} .b7-dot.live { background: var(--good); }

/* ---------- the bar: views, filters, New card ---------- */
/* one row: the view switch left, the filter chips, then the week's count beside New card (audit 2026-12-06) */
${R} .b7-end { display: inline-flex; align-items: center; gap: var(--sp-3); margin-left: auto; }
${R} .b7-bar .b7-chips { flex-wrap: nowrap; }
${R} .b7-bar .b7-brandsel { min-width: 170px; }
${R} .b7-bar .b7-brandsel .l7-dd { width: auto; min-width: 170px; }
/* a person on a card is their first name in neutral ink (DESIGN 5g: no initials avatars) */
${R} .b7-person { flex: none; font-size: var(--fs-12); color: var(--ink-2); font-weight: 500; white-space: nowrap; max-width: 12ch; overflow: hidden; text-overflow: ellipsis; }
/* number, type, notes, the date and the owner: whole words only; when they do not fit, the date and owner wrap to a
   second line instead of cutting the type to "S..." (audit 2026-12-06) */
${R} .b7-card .b7-meta { flex-wrap: wrap; row-gap: 4px; }
${R} .b7-card .b7-meta > span { flex: none; white-space: nowrap; }
${R} .b7-card .b7-meta > .b7-bn { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
${R} .b7-card .b7-meta > .sp { flex: 1 0 0; min-width: 0; }
${R} .b7-card .b7-meta > .b7-person { margin-left: 4px; }
${R} .b7-person.none { color: var(--muted); font-weight: 400; }
/* the board scrolls sideways when the columns do not fit: an edge fade says more is there */
${R} .b7-board.fade-r { -webkit-mask-image: linear-gradient(90deg, #000 calc(100% - 56px), transparent); mask-image: linear-gradient(90deg, #000 calc(100% - 56px), transparent); }
${R} .b7-board.fade-l { -webkit-mask-image: linear-gradient(90deg, transparent, #000 56px); mask-image: linear-gradient(90deg, transparent, #000 56px); }
${R} .b7-board.fade-l.fade-r { -webkit-mask-image: linear-gradient(90deg, transparent, #000 56px, #000 calc(100% - 56px), transparent); mask-image: linear-gradient(90deg, transparent, #000 56px, #000 calc(100% - 56px), transparent); }
${R} .b7-bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-2) var(--sp-3); }
${R} .b7-views { display: inline-flex; padding: 3px; gap: 2px; border-radius: 10px; background: var(--bg-sunk); box-shadow: inset 0 0 0 1px var(--line); }
${R} .b7-views button { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 12px; border: 0; border-radius: 8px; background: transparent; color: var(--ink-2); font: inherit; font-size: var(--fs-13); font-weight: 500; cursor: pointer; transition: background-color 140ms ease, color 140ms ease, transform 140ms var(--ease-out); }
${R} .b7-views button .ic { width: 15px; height: 15px; }
${R} .b7-views button[aria-pressed="true"] { background: var(--surface); color: var(--ink); font-weight: 600; box-shadow: 0 0 0 1px var(--line), 0 1px 2px rgba(0,0,0,.06); }
${R} .b7-views button:active { transform: scale(.97); }
@media (hover: hover) { ${R} .b7-views button[aria-pressed="false"]:hover { color: var(--ink); } }
@media (max-width: 400px) { ${R} .b7-views { display: flex; max-width: 100%; } ${R} .b7-views button { flex: 1 1 0; min-width: 0; justify-content: center; padding: 0 6px; } ${R} .b7-views button .ic { display: none; } }
${R} .b7-chips { display: flex; flex-wrap: wrap; gap: 6px; }
${R} .b7-brands { flex-basis: 100%; }
${R} .b7-bn { font-weight: 600; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 12em; }
${R} a.b7-every { text-decoration: none; }
${R} .b7-chip { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 11px; border: 0; border-radius: var(--r-pill); background: var(--surface); color: var(--ink-2); font: inherit; font-size: var(--fs-12); font-weight: 500; cursor: pointer; box-shadow: inset 0 0 0 1px var(--line-strong); transition: background-color 140ms ease, transform 140ms var(--ease-out); }
${R} .b7-chip b { font-weight: 600; color: var(--ink); font-variant-numeric: tabular-nums; }
${R} .b7-chip.bad b { color: var(--bad); }
${R} .b7-chip.warn b { color: var(--warn); }
${R} .b7-chip .ic { width: 14px; height: 14px; }
/* the selected chip is the kit's chip (Library, What works): one style for the same control, ink fill, never ember */
${R} .b7-chip[aria-pressed="true"] { background: var(--act-bg); color: var(--act-ink); box-shadow: inset 0 0 0 1px var(--act-bg); }
${R} .b7-chip[aria-pressed="true"] b { color: inherit; }
${R} .b7-chip:active { transform: scale(.97); }
@media (hover: hover) { ${R} .b7-chip[aria-pressed="false"]:hover { background: var(--surface-2); } }
/* the page's question and its answer line; "This week 3 of 4 ready" leads the answer */
${R} .b7-head { display: grid; gap: 4px; min-width: 0; }
${R} .b7-head .l7-ask { margin: 0; }
${R} .b7-place { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 8px; font-size: var(--fs-13); color: var(--muted); }
${R} .b7-place .area { display: inline-flex; align-items: center; gap: 6px; }
${R} .b7-place .area .ic { width: 14px; height: 14px; }
${R} .b7-place .sep { color: var(--muted); }
${R} .b7-place b { font-weight: 600; color: var(--ink); }
${R} .b7-place .b7-quiet { font-weight: 400; color: var(--muted); }
${R} .b7-siblings { display: inline-flex; gap: 4px; margin-left: 6px; }
${R} .b7-siblings a { padding: 3px 9px; border-radius: var(--r-pill); color: var(--ink-2); text-decoration: none; box-shadow: inset 0 0 0 1px var(--line); }
${R} .b7-siblings a:focus-visible { outline: 2px solid var(--ember-500); outline-offset: 1px; }
@media (hover: hover) { ${R} .b7-siblings a:hover { background: var(--surface-2); color: var(--ink); } }
${R} .b7-ans { margin: 0; font-size: var(--fs-14); line-height: 1.45; color: var(--ink-2); text-wrap: pretty; }
${R} .b7-ans .b7-sig { color: var(--ink); font-weight: 600; }
${R} .b7-ans .b7-sig b { font-weight: 700; color: var(--ink); }
${R} .b7-ans b.late { color: var(--bad); font-weight: 600; }

/* ---------- Board ---------- */
${R} .b7-board { display: flex; gap: 10px; overflow-x: auto; overscroll-behavior-x: contain; padding-bottom: 12px; scroll-snap-type: x proximity; scrollbar-width: thin; scrollbar-color: var(--line-strong) transparent; align-items: flex-start; }
${R} .b7-col { flex: 1 1 0; min-width: 164px; max-width: 340px; display: flex; flex-direction: column; max-height: calc(100dvh - 230px); border-radius: 14px; background: var(--bg-sunk); scroll-snap-align: start; transition: box-shadow 140ms ease, background-color 140ms ease; }
${R} .b7-col.drop { background: var(--selected); box-shadow: inset 0 0 0 2px var(--ember-500); }
${R} .b7-col-h { display: flex; align-items: center; gap: 8px; height: 44px; padding: 4px 10px 0 14px; font-size: var(--fs-13); font-weight: 600; color: var(--ink); }
${R} .b7-col-h .n { color: var(--muted); font-weight: 500; font-variant-numeric: tabular-nums; }
${R} .b7-col-h .b7-add { margin-left: auto; }
${R} .b7-notes { display: inline-flex; align-items: center; gap: 3px; }
${R} .b7-notes .ic { width: 12px; height: 12px; }
${R} .b7-cards { display: flex; flex-direction: column; gap: 8px; padding: 2px 8px 10px; overflow-y: auto; overscroll-behavior-y: contain; min-height: 56px; scrollbar-width: thin; }
${R} .b7-none { padding: 14px 8px; border-radius: 10px; font-size: var(--fs-12); color: var(--muted); text-align: center; box-shadow: inset 0 0 0 1px var(--line); }
${R} .b7-icon { display: inline-grid; place-items: center; width: 26px; height: 26px; padding: 0; border: 0; border-radius: 7px; background: transparent; color: var(--muted); cursor: pointer; flex: none; transition: background-color 120ms ease, color 120ms ease; }
${R} .b7-icon .ic { width: 16px; height: 16px; }
@media (hover: hover) { ${R} .b7-icon:hover { background: var(--surface-3); color: var(--ink); } }
${R} .b7-icon:focus-visible { outline: 2px solid var(--ember-500); outline-offset: 1px; }

${R} .b7-card { position: relative; display: grid; gap: 8px; padding: 10px 11px; border-radius: 10px; background: var(--surface); box-shadow: 0 0 0 1px var(--line), 0 1px 2px rgba(0,0,0,.05); color: var(--ink); cursor: default; text-align: left; transition: box-shadow 140ms ease, transform 140ms var(--ease-out), opacity 140ms ease; }
${R} .b7-card:focus-visible { outline: 2px solid var(--ember-500); outline-offset: 2px; }
@media (hover: hover) { ${R} .b7-card:hover { box-shadow: 0 0 0 1px var(--line-strong), 0 4px 12px rgba(0,0,0,.07); } }
${R} .b7-card.moving { box-shadow: 0 0 0 1px var(--ember-500), 0 4px 12px rgba(0,0,0,.07); }
${R} .b7.dragon .b7-card { cursor: grabbing; }
/* ---------- the drag (drag7.js, 2026-12-07): lift, follow, gap, settle. Crisp: no bounce, 180 ms settle ---------- */
${R} .b7-board.can-drag .b7-card { cursor: grab; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
${R} .b7-board.can-drag .b7-card:active { transform: scale(.985); }
${R} .b7-card.pressing { transform: scale(.97); box-shadow: 0 0 0 1px var(--ember-500), 0 6px 16px rgba(0,0,0,.10); transition: transform 320ms linear, box-shadow 140ms ease; }
${R} .b7-card.lifted { display: none; }
${R} .b7-card.landing { visibility: hidden; }
${R} .b7-card.b7-ghost { position: fixed; z-index: 2000; margin: 0; pointer-events: none; cursor: grabbing; transform-origin: 50% 40%; will-change: transform;
  box-shadow: 0 0 0 1px var(--line-strong), 0 18px 38px -8px rgba(30,16,6,.30), 0 6px 14px rgba(30,16,6,.12); }
${R} .b7-card.b7-ghost .b7-more { opacity: 0; }
${R} .b7-card.b7-ghost.settling { box-shadow: 0 0 0 1px var(--line), 0 1px 2px rgba(0,0,0,.05); }
${R} .b7-gap { flex: none; border-radius: 10px; background: color-mix(in oklab, var(--ember-500) 10%, transparent); box-shadow: inset 0 0 0 1.5px color-mix(in oklab, var(--ember-500) 55%, transparent); }
${R} .b7-col.from:not(.drop) .b7-gap { background: transparent; box-shadow: inset 0 0 0 1.5px var(--line-strong); }
${R} .b7-board.dragon { scroll-snap-type: none; }
${R} .b7-board.dragon .b7-col { transition: box-shadow 120ms ease, background-color 120ms ease, opacity 120ms ease; }
${R} .b7-col.nodrop { opacity: .6; }
${R} .b7-why { margin: 0 8px 6px; padding: 6px 8px; border-radius: 8px; font-size: var(--fs-12); color: var(--ink-2); background: var(--surface); box-shadow: 0 0 0 1px var(--line); }
${R}.b7-dragging, ${R}.b7-dragging * { cursor: grabbing !important; }
@media (prefers-reduced-motion: reduce) { ${R} .b7-card.pressing { transition: box-shadow 140ms ease; transform: none; } }
${R} .b7-thumb { position: relative; aspect-ratio: 16 / 9; border-radius: 6px; overflow: hidden; background: var(--surface-3); display: grid; place-items: center; color: var(--muted); }
${R} .b7-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; -webkit-user-drag: none; user-select: none; }
${R} .b7-thumb .ic { width: 20px; height: 20px; }
${R} .b7-thumb .pr-art { padding: 8% 9%; color: #fff; font-weight: 700; font-size: var(--fs-12); line-height: 1.15; align-self: end; justify-self: start; }
${R} .b7-thumb .pr-play { position: absolute; left: 6px; bottom: 6px; width: 20px; height: 20px; border-radius: 50%; background: rgba(22,19,15,.72); color: #fff; display: grid; place-items: center; }
${R} .b7-thumb .pr-play .ic { width: 11px; height: 11px; }
${R} .b7-title { font-size: 13.5px; font-weight: 600; line-height: 1.35; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; padding-right: 22px; }
${R} .b7-meta { display: flex; align-items: center; gap: 6px; min-width: 0; font-size: var(--fs-12); color: var(--muted); }
${R} .b7-meta .num { font-variant-numeric: tabular-nums; }
${R} .b7-flag { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; color: var(--warn); font-weight: 600; }
${R} .b7-flag .ic { width: 12px; height: 12px; }
${R} .b7-more { position: absolute; top: 6px; right: 6px; opacity: 0; }
${R} .b7-card:focus-within .b7-more, ${R} .b7-more[aria-expanded="true"] { opacity: 1; }
@media (hover: hover) { ${R} .b7-card:hover .b7-more { opacity: 1; } }
@media (hover: none) { ${R} .b7-more { opacity: 1; } }

${R} .b7-due { display: inline-flex; align-items: center; gap: 4px; height: 20px; padding: 0 7px; border-radius: 6px; font-size: 12px; font-weight: 500; white-space: nowrap; background: var(--surface-3); color: var(--ink-2); font-variant-numeric: tabular-nums; }
${R} .b7-due .ic { width: 12px; height: 12px; }
${R} .b7-due.bad { background: var(--bad-bg); color: var(--bad); font-weight: 600; }
${R} .b7-due.warn { background: var(--warn-bg); color: var(--warn); font-weight: 600; }
${R} .b7-due.done { background: transparent; color: var(--muted); padding: 0; }
${R} .b7 .ava, ${R} .b7p .ava { box-shadow: 0 0 0 2px var(--surface); }
${R} .b7-nobody { display: inline-grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; color: var(--faint); box-shadow: inset 0 0 0 1px var(--line-strong); flex: none; }
${R} .b7-nobody .ic { width: 12px; height: 12px; }

/* ---------- List ---------- */
${R} .b7-list { display: grid; gap: 18px; }
${R} .b7-group-h { display: flex; align-items: center; gap: 8px; padding: 0 4px 6px; font-size: var(--fs-13); font-weight: 600; }
${R} .b7-group-h .n { color: var(--muted); font-weight: 500; }
${R} .b7-rows { border-radius: 12px; background: var(--surface); box-shadow: 0 0 0 1px var(--line); overflow: hidden; }
${R} .b7-lhead, ${R} .b7-row { display: grid; grid-template-columns: 44px minmax(0, 1fr) 112px 160px 108px 140px 34px; align-items: center; gap: 12px; padding: 0 10px 0 12px; }
${R} .b7-lhead { height: 34px; font-size: 12px; color: var(--muted); font-weight: 500; box-shadow: inset 0 -1px 0 var(--line); }
${R} .b7-row { min-height: 52px; cursor: pointer; box-shadow: inset 0 -1px 0 var(--line); transition: background-color 120ms ease; }
${R} .b7-row:last-child { box-shadow: none; }
@media (hover: hover) { ${R} .b7-row:hover { background: var(--row-hover); } }
${R} .b7-row:focus-visible { outline: 2px solid var(--ember-500); outline-offset: -2px; }
${R} .b7-row .b7-thumb { width: 44px; aspect-ratio: 1; border-radius: 6px; }
${R} .b7-row .b7-thumb .pr-art, ${R} .b7-row .b7-thumb .pr-play { display: none; }
${R} .b7-row .t { min-width: 0; display: grid; gap: 1px; }
${R} .b7-row .t b { font-size: 13.5px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
${R} .b7-row .t span { font-size: var(--fs-12); color: var(--muted); }
${R} .b7-status { display: inline-flex; align-items: center; gap: 6px; font-size: var(--fs-12); font-weight: 500; color: var(--ink-2); white-space: nowrap; }
${R} .b7-who { display: inline-flex; align-items: center; gap: 8px; min-width: 0; font-size: var(--fs-13); color: var(--ink-2); }
${R} .b7-who span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
${R} .b7-brand { font-size: var(--fs-12); color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
${R} .b7-empty-row { padding: 14px 16px; font-size: var(--fs-12); color: var(--muted); }

/* ---------- Calendar ---------- */
${R} .b7-cal { display: grid; gap: 10px; }
${R} .b7-cal-h { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
${R} .b7-cal-h h3 { font-size: var(--fs-16); font-weight: 600; margin: 0 6px 0 2px; min-width: 9.5em; }
${R} .b7-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); border-radius: 12px; overflow: hidden; background: var(--line); gap: 1px; box-shadow: 0 0 0 1px var(--line); }
${R} .b7-dow { padding: 8px 10px; background: var(--surface); font-size: 12px; font-weight: 500; color: var(--muted); }
${R} .b7-day { min-height: 116px; padding: 6px 6px 8px; background: var(--surface); display: flex; flex-direction: column; gap: 4px; min-width: 0; }
${R} .b7-day.out { background: var(--surface-2); }
${R} .b7-day.out .d { color: var(--muted); }
${R} .b7-day .d { align-self: flex-start; display: inline-grid; place-items: center; min-width: 24px; height: 24px; padding: 0 4px; border-radius: 12px; font-size: var(--fs-12); font-weight: 500; color: var(--ink-2); font-variant-numeric: tabular-nums; }
${R} .b7-day.today .d { background: var(--brand); color: var(--on-brand); font-weight: 600; }
${R} .b7-ev { display: flex; align-items: center; gap: 6px; width: 100%; min-width: 0; height: 24px; padding: 0 7px; border: 0; border-radius: 6px; background: var(--surface-3); color: var(--ink); font: inherit; font-size: 12px; text-align: left; cursor: pointer; transition: background-color 120ms ease; }
${R} .b7-ev span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
${R} .b7-ev .num { color: var(--muted); flex: none; font-variant-numeric: tabular-nums; }
${R} .b7-ev.late { background: var(--bad-bg); }
@media (hover: hover) { ${R} .b7-ev:hover { background: var(--line-strong); } }
${R} .b7-ev:focus-visible { outline: 2px solid var(--ember-500); outline-offset: 1px; }
${R} .b7-more-ev { border: 0; background: none; padding: 2px 7px; font: inherit; font-size: 12px; color: var(--muted); text-align: left; cursor: pointer; }
${R} .b7-tray { display: grid; gap: 6px; }
${R} .b7-tray h4 { margin: 4px 2px 0; font-size: var(--fs-12); font-weight: 500; color: var(--muted); }
${R} .b7-tray .evs { display: flex; flex-wrap: wrap; gap: 6px; }
${R} .b7-tray .b7-ev { width: auto; max-width: 280px; }
${R} .b7-tray.old h4 { color: var(--warn); font-weight: 600; }

/* ---------- the menu (Move to) ---------- */
${R} .b7-menu { display: grid; padding: 4px; min-width: 200px; }
${R} .b7-menu .cap { padding: 6px 10px 4px; font-size: 12px; color: var(--muted); font-weight: 500; }
${R} .b7-menu button { display: flex; align-items: center; gap: 8px; height: 32px; padding: 0 10px; border: 0; border-radius: 7px; background: none; color: var(--ink); font: inherit; font-size: var(--fs-13); text-align: left; cursor: pointer; }
${R} .b7-menu button[aria-disabled="true"] { color: var(--muted); cursor: default; }
${R} .b7-menu button .ic { width: 14px; height: 14px; margin-left: auto; color: var(--brand); }
${R} .b7-menu button:focus-visible, ${R} .b7-menu button:not([aria-disabled="true"]):hover { background: var(--surface-3); outline: none; }

/* ---------- the card panel (the kit drawer: page stays live behind it) ---------- */
${R} .b7p { display: grid; gap: 22px; min-width: 0; padding-bottom: 24px; }
${R} .b7p-acts { position: sticky; top: calc(var(--sp-4) * -1); z-index: 2; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: calc(var(--sp-4) * -1) calc(var(--sp-4) * -1) 0; padding: 10px var(--sp-4); background: var(--surface); box-shadow: inset 0 -1px 0 var(--line); }
${R} .b7p-move { display: inline-flex; align-items: center; gap: 8px; height: 32px; padding: 0 10px 0 12px; border: 0; border-radius: 8px; background: var(--surface); color: var(--ink); font: inherit; font-size: var(--fs-13); font-weight: 600; cursor: pointer; box-shadow: inset 0 0 0 1px var(--line-strong); transition: transform 140ms var(--ease-out), background-color 140ms ease; }
${R} .b7p-move .ic { width: 14px; height: 14px; color: var(--muted); }
${R} .b7p-move:active { transform: scale(.97); }
${R} .b7p-move[aria-disabled="true"] { cursor: default; }
@media (hover: hover) { ${R} .b7p-move:not([aria-disabled="true"]):hover { background: var(--surface-2); } }
${R} .b7p-head { display: grid; gap: 6px; }
${R} .b7p-crumb { display: flex; align-items: center; gap: 8px; font-size: var(--fs-12); color: var(--muted); }
${R} .b7p-title { width: 100%; margin: 0; padding: 4px 6px; margin-left: -6px; border: 0; border-radius: 8px; background: transparent; color: var(--ink); font: inherit; font-family: var(--display); font-size: 22px; line-height: 1.25; font-weight: 600; letter-spacing: -0.01em; resize: none; overflow: hidden; display: block; height: auto; min-height: 0; }
${R} .b7p-title:hover { background: var(--surface-2); }
${R} .b7p-title:focus { outline: none; background: var(--surface); box-shadow: inset 0 0 0 1px var(--line-strong), var(--focus); }
${R} .b7p-fields { display: grid; grid-template-columns: 118px minmax(0, 1fr); gap: 2px 12px; align-items: center; margin: 0; }
${R} .b7p-fields dt { display: flex; align-items: center; gap: 8px; height: 36px; font-size: var(--fs-13); color: var(--muted); }
${R} .b7p-fields dt .ic { width: 15px; height: 15px; color: var(--faint); }
${R} .b7p-fields dd { margin: 0; min-width: 0; display: flex; align-items: center; gap: 8px; min-height: 36px; font-size: var(--fs-13); }
${R} .b7p-fields .sel { min-width: 180px; max-width: 100%; }
${R} .b7p-date { height: 32px; padding: 0 10px; border: 0; border-radius: 8px; background: var(--surface); color: var(--ink); font: inherit; font-size: var(--fs-13); box-shadow: inset 0 0 0 1px var(--line-strong); color-scheme: light dark; }
${R} .b7p-date:focus-visible { outline: none; box-shadow: inset 0 0 0 1px var(--ember-500), var(--focus); }
${R} .b7p-fields .ro { color: var(--ink-2); }
${R} .b7p h3 { margin: 0 0 10px; font-size: var(--fs-14); font-weight: 600; display: flex; align-items: center; gap: 8px; }
${R} .b7p h3 .n { color: var(--muted); font-weight: 500; }
${R} .b7p-quiet { font-size: var(--fs-13); color: var(--muted); margin: 0; }
${R} .b7p-files { display: grid; grid-template-columns: repeat(auto-fill, minmax(116px, 1fr)); gap: 10px; }
${R} .b7p-file { display: grid; gap: 6px; padding: 0; border: 0; background: none; text-align: left; font: inherit; color: var(--ink); cursor: pointer; border-radius: 8px; }
${R} .b7p-file .b7-thumb { aspect-ratio: 4 / 5; border-radius: 8px; box-shadow: 0 0 0 1px var(--line); transition: box-shadow 140ms ease; }
${R} .b7p-file[aria-pressed="true"] .b7-thumb { box-shadow: 0 0 0 2px var(--ember-500); }
${R} .b7p-file .cap { display: grid; gap: 2px; font-size: var(--fs-12); color: var(--ink-2); min-width: 0; }
${R} .b7p-file .cap b { font-weight: 600; color: var(--ink); }
${R} .b7p-file:focus-visible { outline: 2px solid var(--ember-500); outline-offset: 2px; }
${R} .b7p-ad { margin-top: 12px; display: grid; gap: 10px; padding: 12px; border-radius: 12px; background: var(--surface-2); box-shadow: inset 0 0 0 1px var(--line); }
${R} .b7p-ad .row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: var(--fs-13); }
${R} .b7p-ad textarea { width: 100%; }
${R} .b7p-brief { display: grid; grid-template-columns: 118px minmax(0, 1fr); gap: 8px 12px; margin: 0; font-size: var(--fs-13); line-height: 1.5; }
${R} .b7p-brief dt { color: var(--muted); }
${R} .b7p-brief dd { margin: 0; color: var(--ink); max-width: 68ch; }
${R} .b7p-links { display: flex; flex-wrap: wrap; gap: 8px; }
${R} .b7p-link { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 11px; border-radius: 8px; font-size: var(--fs-13); color: var(--ink); text-decoration: none; box-shadow: inset 0 0 0 1px var(--line-strong); background: var(--surface); }
${R} .b7p-link .ic { width: 14px; height: 14px; color: var(--muted); }
@media (hover: hover) { ${R} .b7p-link:hover { background: var(--surface-2); } }
${R} .b7p-feed { display: grid; gap: 14px; }
${R} .b7p-c { display: grid; grid-template-columns: 28px minmax(0, 1fr); gap: 10px; }
${R} .b7p-c .h { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; font-size: var(--fs-13); }
${R} .b7p-c .h b { font-weight: 600; }
${R} .b7p-c .h time { font-size: var(--fs-12); color: var(--muted); }
${R} .b7p-c p { margin: 3px 0 0; font-size: var(--fs-13); line-height: 1.5; color: var(--ink); overflow-wrap: anywhere; white-space: pre-wrap; }
${R} .b7p-c p .at { color: var(--brand-ink); font-weight: 600; }
${R} .b7p-c.sys p, ${R} .b7p-c.sys .h { color: var(--muted); }
${R} .b7p-c.sys .ava { opacity: .6; }
${R} .b7p-compose { position: relative; display: grid; gap: 8px; padding: 10px; border-radius: 12px; background: var(--surface); box-shadow: inset 0 0 0 1px var(--line-strong); }
${R} .b7p-compose:focus-within { box-shadow: inset 0 0 0 1px var(--ember-500), var(--focus); }
${R} .b7p-compose textarea { width: 100%; min-height: 64px; border: 0; padding: 2px; background: none; color: var(--ink); font: inherit; font-size: var(--fs-13); line-height: 1.5; resize: vertical; outline: none; }
${R} .b7p-compose .row { display: flex; align-items: center; gap: 8px; }
${R} .b7p-compose .hint { font-size: var(--fs-12); color: var(--ink-2); }
${R} .b7p-mention { position: absolute; left: 10px; bottom: calc(100% - 6px); z-index: 3; display: grid; padding: 4px; min-width: 200px; border-radius: 10px; background: var(--surface); box-shadow: var(--sh-3); }
${R} .b7p-mention button { display: flex; align-items: center; gap: 8px; height: 32px; padding: 0 8px; border: 0; border-radius: 7px; background: none; color: var(--ink); font: inherit; font-size: var(--fs-13); text-align: left; cursor: pointer; }
${R} .b7p-mention button.act { background: var(--surface-3); }

/* the card pop-up: two columns, the card on the left, the activity on the right (ClickUp / Asana) */
${R} .b7p-cols { display: grid; grid-template-columns: minmax(0, 1fr); gap: 22px; min-width: 0; }
${R} .b7p-main { display: grid; gap: 22px; min-width: 0; align-content: start; }
${R} .b7p-side { min-width: 0; }
${R} .b7p-act { display: grid; gap: 12px; }
${R} .b7p-act h3 { margin: 0; }
${R} .b7p-replies { display: grid; gap: 10px; margin-top: 10px; padding-left: 12px; box-shadow: inset 2px 0 0 var(--line-strong); }
${R} .b7p-c.reply { grid-template-columns: 22px minmax(0, 1fr); gap: 8px; }
/* ---------- the card pop-up, one column top to bottom (2026-12-07, emil-design-eng pass) ----------
   head -> facts -> next step -> brief -> files -> comments -> activity. Sections sit on hairlines, not boxes in
   boxes; the drop zone is the one dashed shape on the card, so "where do I upload" has one answer. */
@media (min-width: 768px) {
  ${R} .sheet.b7p-sheet { inset: 0; margin: auto; height: min(900px, calc(100dvh - 48px)); border-radius: var(--r-card); }
  ${R} .sheet.b7p-sheet .sheet-b:has(> .b7p) { padding: 0; overflow: hidden; display: flex; flex-direction: column; }
  ${R} .sheet.b7p-sheet .b7p { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 0; padding: 0; }
  ${R} .sheet.b7p-sheet .b7p-main { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 8px 32px 40px; scrollbar-width: thin; scrollbar-gutter: stable; }
}
${R} .b7p-main { display: grid; gap: 0; min-width: 0; align-content: start; }
${R} .b7p-main > .b7p-head { padding-top: 4px; }
${R} .b7p-crumb b { font-weight: 600; color: var(--ink-2); }
${R} .b7p-crumb .sep { color: var(--muted); }
${R} .b7p-crumb .num { font-variant-numeric: tabular-nums; }
${R} .b7p-facts { display: flex; flex-wrap: wrap; gap: 10px 18px; margin-top: 14px; }
${R} .b7p-fact { display: grid; gap: 4px; min-width: 0; }
${R} .b7p-fact .k { font-size: 11.5px; font-weight: 600; letter-spacing: .02em; text-transform: uppercase; color: var(--muted); }
${R} .b7p-fact .v { display: flex; align-items: center; gap: 8px; min-height: 32px; font-size: var(--fs-13); }
${R} .b7p-fact .v .sel { min-width: 120px; }
${R} .b7p-fact .ro { color: var(--ink-2); }
${R} .b7p-main > .b7p-acts { position: sticky; top: 0; z-index: 3; margin: 16px -32px 0; padding: 10px 32px; background: color-mix(in oklab, var(--surface) 92%, transparent); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); box-shadow: inset 0 1px 0 var(--line), inset 0 -1px 0 var(--line); }
${R} .b7p-sec { padding: 22px 0 4px; }
${R} .b7p-sec + .b7p-sec { box-shadow: inset 0 1px 0 var(--line); margin-top: 18px; }
${R} .b7p-sec > h3 { margin: 0 0 12px; font-family: var(--display); font-size: 15px; font-weight: 600; letter-spacing: -0.005em; }
${R} .b7p-sec > h3 .btn { margin: -4px 0; }
${R} .b7p-briefed { min-height: 180px; max-height: 60vh; overflow: auto; white-space: normal; overflow-wrap: anywhere; cursor: text; }
${R} .b7p-briefed:empty::before { content: attr(data-ph); color: var(--muted); pointer-events: none; }
${R} .b7p-briefhtml, ${R} .b7p-briefed { font-size: var(--fs-13); line-height: 1.55; color: var(--ink); overflow-wrap: anywhere; }
${R} .b7p-briefhtml { max-height: 320px; overflow: hidden; position: relative; max-width: 72ch; }
${R} .b7p-briefhtml:not(.open) { -webkit-mask-image: linear-gradient(to bottom, #000 calc(100% - 64px), transparent); mask-image: linear-gradient(to bottom, #000 calc(100% - 64px), transparent); }
${R} .b7p-briefhtml.open { max-height: none; }
${R} .b7p-briefhtml p, ${R} .b7p-briefed p { margin: 0 0 8px; }
${R} .b7p-briefhtml div, ${R} .b7p-briefed div { margin: 0 0 8px; }
${R} .b7p-briefhtml ul, ${R} .b7p-briefed ul { margin: 0 0 8px; }
${R} .b7p-briefhtml ol, ${R} .b7p-briefed ol { margin: 0 0 8px; }
${R} .b7p-briefhtml blockquote, ${R} .b7p-briefed blockquote { margin: 0 0 8px; }
${R} .b7p-briefhtml pre, ${R} .b7p-briefed pre { margin: 0 0 8px; }
${R} .b7p-briefhtml h1, ${R} .b7p-briefed h1 { margin: 0 0 8px; font-size: var(--fs-13); font-weight: 650; }
${R} .b7p-briefhtml h2, ${R} .b7p-briefed h2 { margin: 0 0 8px; font-size: var(--fs-13); font-weight: 650; }
${R} .b7p-briefhtml h3, ${R} .b7p-briefed h3 { margin: 0 0 8px; font-size: var(--fs-13); font-weight: 650; }
${R} .b7p-briefhtml h4, ${R} .b7p-briefed h4 { margin: 0 0 8px; font-size: var(--fs-13); font-weight: 650; }
${R} .b7p-briefhtml h5, ${R} .b7p-briefed h5 { margin: 0 0 8px; font-size: var(--fs-13); font-weight: 650; }
${R} .b7p-briefhtml h6, ${R} .b7p-briefed h6 { margin: 0 0 8px; font-size: var(--fs-13); font-weight: 650; }
${R} .b7p-briefhtml ul, ${R} .b7p-briefed ul { padding-left: 20px; }
${R} .b7p-briefhtml ol, ${R} .b7p-briefed ol { padding-left: 20px; }
${R} .b7p-briefhtml strong, ${R} .b7p-briefhtml b { font-weight: 650; }
${R} .b7p-briefhtml a, ${R} .b7p-briefed a { color: var(--ember-600, var(--ember-500)); text-decoration: underline; text-underline-offset: 2px; }
${R} .b7p-briefhtml img, ${R} .b7p-briefed img { display: block; max-width: 100%; height: auto; border-radius: 8px; margin: 8px 0; }
${R} .b7p-briefhtml table { border-collapse: collapse; display: block; overflow-x: auto; }
${R} .b7p-briefhtml td, ${R} .b7p-briefhtml th { border: 1px solid var(--line); padding: 4px 8px; }
${R} .b7p-editbox .row { align-items: center; flex-wrap: wrap; }
${R} .b7p-editbox .hint { font-size: var(--fs-12); }
/* Files: the drop zone first and big; the ads; the chosen ad big with its decisions beside it */
${R} .b7p-up:not(.b7p-prog) { margin-top: 0; padding: 0; background: none; box-shadow: none; gap: 8px; }
${R} .b7p-up .row .lbl { font-weight: 500; color: var(--muted); }
${R} .b7p-drop { position: relative; display: grid; justify-items: center; text-align: center; cursor: pointer; padding: 26px 16px; gap: 6px; border-radius: 14px; background-color: color-mix(in oklab, var(--ember-500) 3%, var(--surface)); transition: background-color 140ms ease, box-shadow 140ms ease, transform 140ms var(--ease-out); }
${R} .b7p-drop { background-image: url("data:image/svg+xml,%3csvg width='100%25' height='100%25' xmlns='http://www.w3.org/2000/svg'%3e%3crect width='100%25' height='100%25' fill='none' rx='14' ry='14' stroke='%23A8998A' stroke-width='1.5' stroke-dasharray='7%2c6' stroke-linecap='round'/%3e%3c/svg%3e"); box-shadow: none; }
@media (hover: hover) { ${R} .b7p-drop:hover { background-image: url("data:image/svg+xml,%3csvg width='100%25' height='100%25' xmlns='http://www.w3.org/2000/svg'%3e%3crect width='100%25' height='100%25' fill='none' rx='14' ry='14' stroke='%23F26411' stroke-width='1.5' stroke-dasharray='7%2c6' stroke-linecap='round'/%3e%3c/svg%3e"); } }
${R} .b7p-drop:active { transform: scale(.99); }
${R} .b7p-dropic { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; background: color-mix(in oklab, var(--ember-500) 14%, transparent); }
${R} .b7p-dropic .ic { width: 18px; height: 18px; color: var(--ember-500) !important; }
${R} .b7p-drop b { font-size: var(--fs-14); }
${R} .b7p-drop.over, ${R} .b7p-drop:focus-within { background-image: none; background-color: var(--selected); box-shadow: inset 0 0 0 2px var(--ember-500); }
${R} .b7p-files { margin-top: 14px; grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); gap: 8px; }
${R} .b7p-ad { margin-top: 14px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; padding: 0; background: none; box-shadow: none; }
@media (min-width: 640px) { ${R} .b7p-ad { grid-template-columns: minmax(0, 300px) minmax(0, 1fr); align-items: start; } }
${R} .b7p-preview { position: relative; border-radius: 12px; overflow: hidden; background: var(--surface-3); box-shadow: 0 0 0 1px var(--line); }
${R} .b7p-preview .b7-thumb { aspect-ratio: 4 / 5; border-radius: 0; }
${R} .b7p-preview .b7-thumb img { object-fit: contain; background: var(--surface-3); }
${R} .b7p-preview video { display: block; width: 100%; max-height: 420px; background: #000; }
${R} .b7p-full { position: absolute; top: 8px; right: 8px; display: grid; place-items: center; width: 30px; height: 30px; border-radius: 8px; background: rgba(22,19,15,.62); color: #fff; }
${R} .b7p-full .ic { width: 15px; height: 15px; }
${R} .b7p-full::before { content: ''; position: absolute; inset: -7px; }
${R} .b7p-full:focus-visible { outline: 2px solid var(--ember-500); outline-offset: 2px; }
${R} .b7p-adside { display: grid; gap: 10px; align-content: start; min-width: 0; }
${R} .b7p-adside .row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: var(--fs-13); }
${R} .b7p-adside .ad { font-size: var(--fs-14); }
${R} .b7p-adside .kv { display: grid; gap: 2px; font-size: var(--fs-13); line-height: 1.45; }
${R} .b7p-adside .kv .k { font-size: var(--fs-12); color: var(--muted); }
${R} .b7p-ask { display: grid; gap: 8px; }
${R} .b7p-ask textarea { width: 100%; }
${R} .b7p-ask .row { display: flex; gap: 8px; }
/* Comments sit on the page (no side rail); Activity is a quiet list */
${R} .b7p-act { display: grid; gap: 14px; }
${R} .b7p-act > h3 { margin: 0; }
/* a comment with no team photo (no initials stand-in, DESIGN 5g): the words take the whole row */
${R} .b7p-c:not(:has(> .ava)) { grid-template-columns: minmax(0, 1fr); }
${R} .b7p-act .b7p-feed { gap: 16px; }
${R} .b7p-log ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 0; }
${R} .b7p-log li { display: grid; grid-template-columns: 14px minmax(0, 1fr) auto; gap: 10px; align-items: baseline; padding: 6px 0; font-size: var(--fs-13); color: var(--ink-2); }
${R} .b7p-log li i { width: 6px; height: 6px; border-radius: 50%; background: var(--line-strong); justify-self: center; transform: translateY(-1px); }
${R} .b7p-log li .w { font-size: var(--fs-12); color: var(--muted); white-space: nowrap; }
@media (max-width: 767px) {
  ${R} .b7p-main > .b7p-acts { margin: 14px calc(var(--sp-4) * -1) 0; padding: 10px var(--sp-4); top: calc(var(--sp-3) * -1); }
  ${R} .b7p-log li { grid-template-columns: 14px minmax(0, 1fr); }
  ${R} .b7p-log li .w { grid-column: 2; white-space: normal; }
  ${R} .b7p-fact .v .sel { min-width: 132px; }
}
}

/* ---------- New card ---------- */
${R} .b7n { display: grid; gap: 16px; }
${R} .b7n label.f { display: grid; gap: 6px; font-size: var(--fs-13); font-weight: 500; color: var(--ink); }
${R} .b7n .b7n-opt { color: var(--muted); font-weight: 400; }
${R} .b7n input[type=text], ${R} .b7n input[type=date], ${R} .b7n textarea { width: 100%; height: 38px; padding: 0 12px; border: 1px solid var(--line-strong); border-radius: 9px; background: var(--bg-sunk); color: var(--ink); font: inherit; font-size: var(--fs-14); box-shadow: none; color-scheme: light dark; }
${R} .b7n textarea { height: auto; min-height: 128px; padding: 10px 12px; line-height: 1.5; resize: vertical; }
${R} .b7n input:focus-visible, ${R} .b7n textarea:focus-visible { outline: none; box-shadow: inset 0 0 0 1px var(--ember-500), var(--focus); }
${R} .b7n [aria-invalid="true"] { box-shadow: inset 0 0 0 1px var(--bad) !important; }
${R} .b7n .err { font-size: var(--fs-12); color: var(--bad); font-weight: 500; }
${R} .b7n .two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
${R} .b7n .types { display: flex; flex-wrap: wrap; gap: 6px; }
${R} .b7n .types button { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 12px; border: 0; border-radius: 9px; background: var(--surface); color: var(--ink-2); font: inherit; font-size: var(--fs-13); cursor: pointer; box-shadow: inset 0 0 0 1px var(--line-strong); transition: transform 140ms var(--ease-out); }
${R} .b7n .types button .ic { width: 15px; height: 15px; }
${R} .b7n .types button[aria-checked="true"] { color: var(--brand-ink); font-weight: 600; background: var(--selected); box-shadow: inset 0 0 0 1px var(--ember-500); }
${R} .b7n .types button:active { transform: scale(.97); }
${R} .b7n .sel { width: 100%; }
${R} .b7n .hint { font-size: var(--fs-12); color: var(--muted); font-weight: 400; }
${R} .b7n-foot { display: flex; justify-content: flex-end; gap: 8px; }

${R} .b7-day.drop { background: var(--selected); box-shadow: inset 0 0 0 2px var(--ember-500); }
@media (min-width: 768px) {
  ${R} .sheet.b7n-sheet { inset: 0; margin: auto; height: fit-content; max-height: calc(100dvh - 48px); border-radius: var(--r-card); }
}

/* a tablet: two whole columns and a peek of the third, so the edge fade lies over the peek, never over card text */
@media (min-width: 768px) and (max-width: 1099px) {
  ${R} .b7-col { flex: 0 0 calc((100% - 24px) / 2.35); min-width: 0; max-width: none; }
  ${R} .b7-board.fade-r { -webkit-mask-image: linear-gradient(90deg, #000 calc(100% - 40px), transparent); mask-image: linear-gradient(90deg, #000 calc(100% - 40px), transparent); }
  ${R} .b7-board.fade-l { -webkit-mask-image: linear-gradient(90deg, transparent, #000 24px); mask-image: linear-gradient(90deg, transparent, #000 24px); }
  ${R} .b7-board.fade-l.fade-r { -webkit-mask-image: linear-gradient(90deg, transparent, #000 24px, #000 calc(100% - 40px), transparent); mask-image: linear-gradient(90deg, transparent, #000 24px, #000 calc(100% - 40px), transparent); }
}
/* ---------- phone ---------- */
@media (max-width: 767px) {
  ${R} .b7-col { flex: 0 0 82%; min-width: 0; max-width: none; }
  ${R} .b7-col { max-height: none; }
  /* the chips wrap to a second line on a phone: nothing is cut at the edge */
  ${R} .b7-bar .b7-chips { width: 100%; flex-wrap: wrap; overflow: visible; }
  ${R} .b7-bar .b7-chip { flex: none; }
  ${R} .b7-bar .b7-brandsel { width: 100%; }
  ${R} .b7-end { width: 100%; justify-content: space-between; margin-left: 0; }
  ${R} .b7-lhead { display: none; }
  ${R} .b7-row { grid-template-columns: 40px minmax(0, 1fr) auto auto; padding: 8px 10px; }
  ${R} .b7-row .c-status, ${R} .b7-row .c-brand, ${R} .b7-row .c-more { display: none; }
  ${R} .b7-day { min-height: 64px; padding: 4px 3px; }
  ${R} .b7-ev span:not(.num) { display: none; }
  ${R} .b7-ev { padding: 0 4px; justify-content: center; }
  ${R} .b7-dow { padding: 6px 4px; text-align: center; }
  ${R} .b7n .two { grid-template-columns: minmax(0, 1fr); }
  ${R} .b7p-fields { grid-template-columns: 96px minmax(0, 1fr); }
  ${R} .b7p-brief { grid-template-columns: minmax(0, 1fr); gap: 2px; }
  ${R} .b7p-brief dd { margin-bottom: 8px; }
}
/* ---------- Mentions (mentions7.js), comment edit and delete, Update and versions (2026-12-02) ---------- */
${R} .b7-ment .at { font-weight: 700; color: var(--ink-2); }
${R} .b7-count { display: inline-grid; place-items: center; min-width: 18px; height: 18px; padding: 0 5px; border-radius: var(--r-pill); background: var(--surface-3); color: var(--ink); font-size: 12px; font-weight: 600; font-variant-numeric: tabular-nums; }
${R} .b7m { display: grid; gap: 12px; max-width: 860px; }
${R} .b7m-h { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
${R} .b7m-h h3 { margin: 0; font-size: var(--fs-16); font-weight: 600; color: var(--ink); }
${R} .b7m-sub { font-size: var(--fs-12); color: var(--muted); }
${R} .b7m-list { display: grid; border-radius: 14px; background: var(--surface); box-shadow: 0 0 0 1px var(--line); overflow: hidden; }
${R} .b7m-list > div + div { box-shadow: inset 0 1px 0 var(--line); }
${R} .b7m-row { display: grid; grid-template-columns: 8px 28px minmax(0, 1fr) 16px; align-items: start; gap: 10px; width: 100%; padding: 12px 14px; border: 0; background: transparent; color: var(--ink); font: inherit; text-align: left; cursor: pointer; transition: background-color 120ms ease; }
${R} .b7m-row .dot { width: 8px; height: 8px; margin-top: 10px; border-radius: 50%; background: transparent; }
${R} .b7m-row.unread .dot { background: var(--ember-500); }
${R} .b7m-row.unread .b7m-top b { font-weight: 700; }
${R} .b7m-row > .ic { width: 16px; height: 16px; margin-top: 6px; color: var(--faint); }
${R} .b7m-row:focus-visible { outline: 2px solid var(--ember-500); outline-offset: -2px; }
@media (hover: hover) { ${R} .b7m-row:hover { background: var(--surface-2); } }
${R} .b7m-t { display: grid; gap: 3px; min-width: 0; }
${R} .b7m-top { font-size: var(--fs-13); color: var(--ink-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
${R} .b7m-top b { font-weight: 600; color: var(--ink); }
${R} .b7m-brand { margin-left: 8px; padding: 1px 7px; border-radius: var(--r-pill); background: var(--surface-3); font-size: var(--fs-12); color: var(--muted); }
${R} .b7m-body { font-size: var(--fs-13); line-height: 1.5; color: var(--ink); overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
${R} .b7m-body .at { color: var(--brand-ink); font-weight: 600; }
${R} .b7m-meta { display: flex; gap: 8px; font-size: var(--fs-12); color: var(--muted); }

${R} .b7p-c .h .edited { font-size: var(--fs-12); color: var(--muted); font-style: italic; }
${R} .b7p-c .h .b7p-cmenu { margin-left: auto; align-self: center; opacity: .55; transition: opacity 120ms ease; }
${R} .b7p-c:hover .b7p-cmenu, ${R} .b7p-c:focus-within .b7p-cmenu { opacity: 1; }
${R} .b7p-c .h .b7p-cmenu .btn { width: 24px; height: 24px; min-height: 0; }
${R} .b7p-c.gone p { color: var(--muted); font-style: italic; }
${R} .b7p-c.hl { margin: -6px; padding: 6px; border-radius: 10px; background: var(--selected); box-shadow: inset 0 0 0 1px var(--ember-500); }
${R} .b7p-editbox { display: grid; gap: 8px; margin-top: 6px; }
${R} .b7p-editbox .row { display: flex; gap: 8px; }
${R} .b7p-edit { width: 100%; min-height: 64px; padding: 8px; border: 0; border-radius: 8px; background: var(--surface); color: var(--ink); font: inherit; font-size: var(--fs-13); line-height: 1.5; resize: vertical; box-shadow: inset 0 0 0 1px var(--ember-500), var(--focus); outline: none; }

${R} .b7p { position: relative; }
${R} .b7p-up { display: grid; gap: 10px; margin-top: 12px; padding: 12px; border-radius: 12px; background: var(--surface-2); box-shadow: inset 0 0 0 1px var(--line); font-size: var(--fs-13); color: var(--ink-2); }
${R} .b7p-up[role="status"] { display: flex; align-items: center; gap: 10px; }
${R} .b7p-up .row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
${R} .b7p-up .lbl { font-weight: 600; color: var(--ink); }
${R} .b7p-drop b { font-weight: 600; color: var(--ink); }
${R} .b7p-drop span { font-size: var(--fs-12); color: var(--muted); }
${R} .b7p-file-in { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
${R} .b7p-bar { height: 6px; border-radius: 3px; background: var(--line); overflow: hidden; }
${R} .b7p-bar > i { display: block; height: 100%; width: 0; border-radius: inherit; background: var(--ember-500); transition: width 240ms ease; }
${R} .b7p-prog [data-pct] { font-variant-numeric: tabular-nums; color: var(--ink); }
${R} .b7p-prog [data-bytes] { font-variant-numeric: tabular-nums; }
${R} .b7p-spin { width: 14px; height: 14px; border-radius: 50%; border: 2px solid var(--line-strong); border-top-color: var(--ember-500); animation: spin 800ms linear infinite; flex: none; }
${R} .b7p-dropnote { display: none; }
${R} .b7p.b7p-dropping .b7p-dropnote { position: absolute; inset: 8px; z-index: 5; display: flex; align-items: center; justify-content: center; gap: 10px; border-radius: 14px; background: color-mix(in srgb, var(--surface) 88%, transparent); box-shadow: inset 0 0 0 2px var(--ember-500); font-size: var(--fs-16); color: var(--ink); pointer-events: none; }
${R} .b7p.b7p-dropping .b7p-dropnote .ic { width: 22px; height: 22px; color: var(--ember-500); }
${R} .b7p-vers { display: grid; gap: 6px; padding-top: 10px; box-shadow: inset 0 1px 0 var(--line); }
${R} .b7p-vers .cap { font-size: var(--fs-12); font-weight: 600; color: var(--muted); }
${R} .b7p-vers ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
${R} .b7p-vers li { display: flex; align-items: center; gap: 10px; font-size: var(--fs-13); color: var(--ink-2); }
${R} .b7p-vers li b { min-width: 24px; font-weight: 600; color: var(--ink); font-variant-numeric: tabular-nums; }
${R} .b7p-vers li time { color: var(--muted); font-size: var(--fs-12); }
${R} .b7p-vers li .now { padding: 1px 7px; border-radius: var(--r-pill); background: var(--good-bg, var(--surface-3)); color: var(--good, var(--ink-2)); font-size: var(--fs-12); font-weight: 500; }
${R} .b7p-vers li a { margin-left: auto; display: inline-grid; place-items: center; width: 24px; height: 24px; border-radius: 6px; color: var(--muted); }
${R} .b7p-vers li a .ic { width: 14px; height: 14px; }
@media (hover: hover) { ${R} .b7p-vers li a:hover { background: var(--surface-3); color: var(--ink); } }
@media (prefers-reduced-motion: reduce) {
  ${R} .b7 *, ${R} .b7p * { transition-duration: 1ms !important; }
  ${R} .b7p-spin { animation-duration: 2400ms; }
}
`;
