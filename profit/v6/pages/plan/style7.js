/* Plan pages on v7 (Pace, Profit, Calendar): the page-level layout the kit does not carry. Tokens from v7-system.css
   only. The 12-column grid matches Store's (DESIGN.md 5i: a card spans what its data holds). */
import { addStyles } from '../../kit.js';
import { h } from '../../kit/v7-dom.js';
import { card } from '../../kit/v7.js';

const CSS = `
.l7.pl7 { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; padding-top: 8px; }
.pl7-ask { margin: 0 12px 4px; display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px; }
.pl7-ask b { font-size: var(--t3); font-weight: 600; color: var(--ink); }
.pl7-ask span { font-size: var(--t2); color: var(--ink-2); }
.l7 .pl7-say { margin: 0 12px 16px;  /* the hero's content inset: same x as its title */ max-width: 64ch; font-size: var(--t2); line-height: 1.5; color: var(--hero-ink, var(--ink)); }  /* full ink: the sentence sits on the glow */
.pl7-say b { color: var(--hero-ink, var(--ink)); font-weight: 600; }
.pl7-note { margin: 12px 0 0; font-size: 12px; line-height: 1.5; color: var(--muted); }
.pl7-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: var(--gap); align-items: start; min-width: 0; }
.pl7-grid > * { min-width: 0; }
.pl7-w12 { grid-column: span 12; } .pl7-w8 { grid-column: span 8; } .pl7-w7 { grid-column: span 7; } .pl7-w5 { grid-column: span 5; } .pl7-w4 { grid-column: span 4; }
.pl7-col { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; }
.pl7-step { display: inline-flex; align-items: center; gap: 4px; }
.pl7-step b { min-width: 9ch; text-align: center; font-size: 14px; font-weight: 600; color: var(--hero-ink, var(--ink)); }
.pl7-step .l7-btn { min-width: 36px; min-height: 36px; padding: 0; justify-content: center; }
.pl7 .l7-hero .l7-card-h { flex-wrap: wrap; gap: 8px 16px; }
.pl7 .l7-hero .l7-hero-n { padding-right: 12px; }
.pl7 .l7-hero .l7-hspark { min-height: 220px; }
.pl7 .l7-hero .l7-hspark .l7-hsv { min-height: 180px; }
/* the goal box: the three numbers, the one worked out, how reachable it is, Save */
.pl7-goal .l7-segc { margin: 0 12px 16px; }
/* the goal body sits on the card's one content inset, the same x as the title and the answer line */
.pl7-goal > div:not(.l7-card-h):not(.l7-segc) { padding: 0 12px; }
.pl7-gf { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.pl7-gf .l7-field { min-width: 0; }
.pl7-calc { display: flex; flex-direction: column; gap: 4px; padding: 10px 12px; border-radius: var(--r2, 10px); background: color-mix(in oklab, var(--ember) 8%, transparent); min-height: 44px; justify-content: center; }
.pl7-calc small { font-size: var(--t1); font-weight: 500; color: var(--muted); }
.pl7-calc b { font-size: 18px; font-weight: 600; font-variant-numeric: tabular-nums; color: var(--ink); }
.pl7-calc button { all: unset; cursor: pointer; font-size: 12px; font-weight: 600; color: var(--ink-2); text-decoration: underline; text-underline-offset: 3px; width: fit-content; }
.pl7-calc button:focus-visible { outline: 2px solid var(--ember); outline-offset: 2px; border-radius: 4px; }
.pl7-reach { margin: 14px 0 0; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; font-size: 14px; line-height: 1.5; color: var(--ink-2); }
.pl7-act { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-top: 16px; }
.pl7-act .pl7-note { margin: 0; }
.pl7-totalbox { display: grid; gap: 10px; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--line); }
.pl7-totalbox .l7-field { max-width: 360px; }
.pl7-whole { display: grid; gap: 6px; margin-top: 12px; padding: 12px 14px; border-radius: var(--r2, 10px); background: var(--surface-2, transparent); border: 1px solid var(--line); }
.pl7-totalbox .pl7-whole { margin-top: 0; }
.pl7-whole-h { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
.pl7-whole-h small { font-size: var(--t1); font-weight: 500; color: var(--muted); }
.pl7-whole-h b { font-size: 18px; font-weight: 600; font-variant-numeric: tabular-nums; color: var(--ink); }
.pl7-whole-bar { height: 8px; border-radius: 999px; background: var(--sunk, var(--line)); overflow: hidden; }
.pl7-whole-bar i { display: block; height: 100%; border-radius: inherit; background: var(--grad-bar, var(--ember)); }
.pl7-whole-n { margin: 0; font-size: var(--t2); color: var(--ink-2); }
.pl7-whole-n b { color: var(--ink); font-variant-numeric: tabular-nums; }
.pl7-whole .pl7-note { margin: 0; }
.pl7-ro { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.pl7-ro div { padding: 10px 12px; border-radius: var(--r2, 10px); background: var(--surface-2, transparent); border: 1px solid var(--line); }
.pl7-ro small { display: block; font-size: var(--t1); color: var(--muted); font-weight: 500; }
.pl7-ro b { font-size: 18px; font-weight: 600; font-variant-numeric: tabular-nums; }
/* Profit: where the money goes, as stepping bars */
.pl7-walk { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
.pl7-walk li { display: grid; grid-template-columns: minmax(120px, 13rem) minmax(0, 1fr) 7.5rem 4rem; gap: 12px; align-items: center; min-height: 40px; padding: 4px 0; }
.pl7-walk li + li { border-top: 1px solid var(--line); }
.pl7-walk .lb { font-size: 14px; color: var(--ink); }
.pl7-walk .lb small { display: block; font-size: 12px; color: var(--muted); }
.pl7-walk .tr { position: relative; height: 14px; border-radius: 4px; background: color-mix(in oklab, var(--ink) 5%, transparent); }
.pl7-walk .tr i { position: absolute; top: 0; bottom: 0; border-radius: 4px; background: color-mix(in oklab, var(--ink) 30%, var(--surface)); }
.pl7-walk li.sum .tr i { background: color-mix(in oklab, var(--ink) 75%, var(--surface)); }
.pl7-walk li.sum.hot .tr i { background: var(--ember); }
.pl7-walk li.neg .tr i { background: var(--bad); }
.pl7-walk li.sum .lb, .pl7-walk li.sum .v { font-weight: 600; }
.pl7-walk .v, .pl7-walk .p { text-align: right; font-variant-numeric: tabular-nums; font-size: 14px; }
.pl7-walk .p { color: var(--muted); font-size: 12px; }
.pl7-fixed { list-style: none; margin: 0; padding: 0; }
.pl7-fixed li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 12px; padding: 10px 0; font-size: 14px; }
.pl7-fixed li + li { border-top: 1px solid var(--line); }
.pl7-fixed li.t { font-weight: 600; }
.pl7-fixed span:last-child { font-variant-numeric: tabular-nums; }
.pl7-kv { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 16px; }
.pl7-kv div { padding: 10px 12px; border-radius: var(--r2, 10px); border: 1px solid var(--line); }
.pl7-kv small { display: block; font-size: var(--t1); color: var(--muted); font-weight: 500; }
.pl7-kv b { font-size: var(--t3); font-weight: 600; font-variant-numeric: tabular-nums; }
.pl7-kv b.hot { color: var(--ember-ink, var(--ember)); }
/* Calendar: the content month */
.pl7-tools { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin-bottom: 12px; }
.pl7-tools .sp { flex: 1; }
.pl7-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.pl7-chips .l7-chip i.dot { width: 8px; height: 8px; border-radius: 99px; display: inline-block; }
/* layer filters are a legend, not the loudest thing on the month: on = a quiet raised chip with the dot filled, off = muted with the dot hollow */
.l7 .pl7-chips .l7-chip[aria-pressed="true"] { background: var(--surface); color: var(--ink); border-color: var(--line-strong); box-shadow: var(--sh-tile); }
.l7 .pl7-chips .l7-chip[aria-pressed="true"] em { background: color-mix(in oklab, var(--ink) 8%, transparent); }
.l7 .pl7-chips .l7-chip[aria-pressed="false"] { color: var(--muted); background: transparent; }
.l7 .pl7-chips .l7-chip[aria-pressed="false"] i.dot { background: transparent !important; box-shadow: inset 0 0 0 1.5px var(--muted); }
.pl7-mo { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); border-top: 1px solid var(--line); border-left: 1px solid var(--line); }
.pl7-mo .hd { padding: 8px; font-size: var(--t1); font-weight: 600; color: var(--muted); border-right: 1px solid var(--line); border-bottom: 1px solid var(--line); }
.pl7-day { position: relative; min-height: 116px; padding: 6px; border-right: 1px solid var(--line); border-bottom: 1px solid var(--line); display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.pl7-day.nil { background: color-mix(in oklab, var(--ink) 2.5%, transparent); }
.pl7-day.past .pl7-n { color: var(--muted); }
.pl7-day.today { box-shadow: inset 0 0 0 2px var(--ink); }  /* one today style with Email > Calendar: an ink ring, ember is the sales color */
.pl7-day.drop { background: color-mix(in oklab, var(--ember) 10%, transparent); }
.pl7-dh { display: flex; align-items: center; justify-content: space-between; gap: 4px; min-height: 26px; }
.pl7-n { font-size: var(--t1); font-weight: 600; font-variant-numeric: tabular-nums; color: var(--ink); }
.pl7-day.today .pl7-n { color: var(--ink); }
.pl7-tdy { font-size: var(--t1); font-weight: 600; color: var(--ink); margin-left: 6px; }
.pl7-add { all: unset; box-sizing: border-box; width: 26px; height: 26px; border-radius: 8px; display: inline-grid; place-items: center; color: var(--muted); cursor: pointer; opacity: 0; transition: opacity var(--d-fast) var(--ease-out), background var(--d-fast) var(--ease-out); }
.pl7-day:hover .pl7-add, .pl7-add:focus-visible { opacity: 1; }
.pl7-add:hover { background: color-mix(in oklab, var(--ink) 7%, transparent); color: var(--ink); }
.pl7-add:focus-visible { outline: 2px solid var(--ember); outline-offset: 1px; }
.pl7-add svg { width: 16px; height: 16px; }
@media (hover: none) { .pl7-add { opacity: .7; } }
.pl7-it { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 6px; min-height: 24px; padding: 2px 6px; border-radius: 6px; font-size: 12px; line-height: 1.3; color: var(--ink); cursor: pointer; min-width: 0;
  background: color-mix(in oklab, var(--c, var(--ink)) 12%, transparent); border-left: 3px solid var(--c, var(--ink)); transition: transform var(--d-press) var(--ease-out), background var(--d-fast) var(--ease-out); }
.pl7-it span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.pl7-it.planned { background: transparent; border: 1px dashed var(--c, var(--ink)); border-left-width: 3px; border-left-style: solid; }
.pl7-it:hover { background: color-mix(in oklab, var(--c, var(--ink)) 20%, transparent); }
.pl7-it:active { transform: scale(.985); }
.pl7-it:focus-visible { outline: 2px solid var(--ember); outline-offset: 1px; }
.pl7-it[draggable="true"] { cursor: grab; }
.pl7-it.dragging { opacity: .4; }
.pl7-more { all: unset; cursor: pointer; font-size: 12px; font-weight: 600; color: var(--muted); padding: 2px 6px; border-radius: 6px; }
.pl7-more:hover { color: var(--ink); }
.pl7-more:focus-visible { outline: 2px solid var(--ember); outline-offset: 1px; }
.pl7-sale { font-size: var(--t1); color: var(--muted); margin-top: auto; font-variant-numeric: tabular-nums; }
.pl7 { --ly-sales: var(--ember); --ly-launches: #7A5AF8; --ly-sends: #1F7AE0; --ly-social: #C2338A; --ly-ads: #1A8A6E; }
:root[data-theme="dark"] .pl7, .l7-sheet .pl7-sh { --ly-sales: var(--ember); --ly-launches: #A992FF; --ly-sends: #6AB0FF; --ly-social: #F07BC0; --ly-ads: #4CC9A5; }
.pl7-up { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
.pl7-up li + li { border-top: 1px solid var(--line); }
.pl7-up button { all: unset; box-sizing: border-box; width: 100%; display: grid; grid-template-columns: 4.5rem minmax(0, 1fr) auto; gap: 2px 12px; align-items: center; padding: 10px 4px; min-height: 48px; cursor: pointer; border-radius: 10px; }
.pl7-up button:hover { background: color-mix(in oklab, var(--ink) 4%, transparent); }
.pl7-up button:focus-visible { outline: 2px solid var(--ember); outline-offset: 2px; }
.pl7-up .d { font-size: var(--t1); font-weight: 600; color: var(--ink); font-variant-numeric: tabular-nums; }
.pl7-up .d small { display: block; font-size: 12px; font-weight: 500; color: var(--muted); }
.pl7-up .t { min-width: 0; font-size: 14px; color: var(--ink); border-left: 3px solid var(--c, var(--ink)); padding-left: 10px; }
.pl7-up .t b { display: block; font-weight: 600; overflow-wrap: anywhere; }  /* the whole title on a phone, two lines when it needs them */
.pl7-up .t small { font-size: 12px; color: var(--muted); }
/* Coming up runs the card width: two columns of days at desktop, so it never leaves an empty column beside it */
@media (min-width: 1100px) { .pl7-next .pl7-up { display: block; columns: 2; column-gap: 24px; } .pl7-next .pl7-up li { break-inside: avoid; border-top: 0; border-bottom: 1px solid var(--line); } }
/* phone: the status chip moves under the title, so the title keeps the row's width */
@media (max-width: 600px) { .pl7-up button { grid-template-columns: 4.5rem minmax(0, 1fr); } .pl7-up button > .l7-state, .pl7-up button > :last-child:not(.t):not(.d) { grid-column: 2; justify-self: start; } }
.pl7-sh { display: flex; flex-direction: column; gap: 16px; }
.pl7-sh h3 { margin: 0 0 8px; font-size: 14px; font-weight: 600; }
.pl7-sh .l7-field + .l7-field { margin-top: 12px; }
.pl7-sh .pl7-two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.pl7-sh .pl7-two .l7-field + .l7-field { margin-top: 0; }
.pl7-sh .pl7-act { margin-top: 4px; }
.pl7-figs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.pl7-figs div { padding: 10px; border-radius: 10px; border: 1px solid var(--line); }
.pl7-figs small { display: block; font-size: var(--t1); color: var(--muted); }
.pl7-figs b { font-size: var(--t3); font-weight: 600; font-variant-numeric: tabular-nums; }
.pl7-pnh .l7-pn-g i { border-top-color: color-mix(in oklab, var(--hero-ink, var(--ink)) 14%, transparent); }
.pl7-pnh .l7-pn-g i.z { border-top-color: color-mix(in oklab, var(--hero-ink, var(--ink)) 45%, transparent); }
.pl7-pnh .l7-pn-g span, .pl7-pnh .l7-xl { color: var(--hero-ink-2, var(--muted)); }
.pl7-pnh { margin: 16px 12px 16px; padding-top: 16px; }  /* the top axis label sits clear of the sentence above */
.pl7-fix { color: inherit; font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
.pl7-kv b.bad { color: var(--bad); }
.pl7-head-act { margin-left: auto; }
/* Profit: how far above break-even, one bar */
.pl7-be { position: relative; margin: 16px 12px 4px; padding: 0 0 26px; }
.pl7-be-now { position: relative; display: flex; align-items: baseline; gap: 8px; margin-bottom: 10px; }
.pl7-be-now b { font-size: 28px; font-weight: 600; font-variant-numeric: tabular-nums; color: var(--ink); line-height: 1.1; }
.pl7-be.under .pl7-be-now b { color: var(--bad); }
.pl7-be-now small { font-size: var(--t1); font-weight: 500; color: var(--muted); }
.pl7-be-tr { position: relative; height: 14px; border-radius: var(--pill); background: var(--sunk); }
.pl7-be-tr .fill { position: absolute; left: 0; top: 0; bottom: 0; border-radius: var(--pill); background: linear-gradient(180deg, color-mix(in oklab, var(--ink) 30%, var(--surface)), color-mix(in oklab, var(--ink) 19%, var(--surface))); box-shadow: inset 0 1px 0 var(--hl2); }
.pl7-be.under .pl7-be-tr .fill { background: var(--bad); }
.pl7-be-tr .mk { position: absolute; top: -5px; bottom: -5px; width: 2px; margin-left: -1px; border-radius: 2px; background: var(--ink); }
.pl7-be-tr .mk.goal { background: none; border-left: 2px dashed var(--ink-2); width: 0; }
.pl7-be-lb { position: relative; height: 18px; margin-top: 8px; }
.pl7-be-lb span { position: absolute; transform: translateX(-50%); white-space: nowrap; font-size: var(--t1); font-weight: 500; color: var(--ink-2); font-variant-numeric: tabular-nums; }
.pl7-be-lb span.goal { color: var(--muted); }
.pl7 { padding-bottom: 72px; }
.l7 .pl7-say { margin-bottom: 22px; }
/* the Pace legend sits under the sentence with room above it */
.pl7 .l7-hero .l7-hero-line { margin-top: 16px; }
.pl7 .l7-hstat .l7-state, .pl7 .l7-hstat .l7-wn { white-space: normal; min-width: 0; max-width: 100%; }
.pl7 .l7-hstat { min-width: 0; }
.pl7 .l7-pace .sg { stroke: var(--hero-ink); stroke-width: 2; stroke-dasharray: 10 4 2 4; opacity: .9; }
.pl7 .l7-hsl .k4 { border: 0; height: 2px; background: repeating-linear-gradient(90deg, var(--hero-ink) 0 7px, transparent 7px 9px, var(--hero-ink) 9px 10px, transparent 10px 12px); }
.pl7-typed { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 0 14px; color: var(--ink-2); font-size: var(--t1); }
.pl7-goal .l7-in { border-color: color-mix(in oklab, var(--ink) 28%, transparent); background: var(--surface); }
@media (max-width: 1000px) { .pl7 .l7-hstats { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 1023px) {
  .pl7-mo { display: none; }
  .pl7-mo + .pl7-phone { display: block; }
  .pl7-next { display: none; }
}
@media (max-width: 1100px) {
  .pl7-w7, .pl7-w5, .pl7-w8, .pl7-w4 { grid-column: span 12; }
}
@media (max-width: 767px) {
  .pl7-gf, .pl7-ro { grid-template-columns: minmax(0, 1fr); }
  .pl7-walk li { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "lb v" "tr p"; row-gap: 6px; }
  .pl7-walk .lb { grid-area: lb; } .pl7-walk .tr { grid-area: tr; } .pl7-walk .v { grid-area: v; } .pl7-walk .p { grid-area: p; }
  .pl7-mo { display: none; }
  .pl7-kv { grid-template-columns: minmax(0, 1fr); }
  .pl7 .l7-hero .l7-hspark { min-height: 180px; }
  .pl7 .l7-hero .l7-hspark .l7-hsv { min-height: 140px; }
}
@media (min-width: 1024px) { .pl7-mo + .pl7-phone { display: none; } }
/* the glow stays behind the headline: a hero's table view sits on an opaque inset that scrolls (8 rows or so), and
   the profit bars sit on a light well so the best-day ember bar and the neutral bars read true, not muddy */
.pl7 .l7-hero .l7-view > .l7-tbl { --hero-ink: var(--ink); --hero-ink-2: var(--muted); max-height: 320px; overflow: auto; background: var(--surface); color: var(--ink); border-radius: 12px; box-shadow: 0 0 0 1px var(--line); }
/* the hero's Chart/Table switch sits on a solid pill like the date chip beside it, so the unpressed word reads on the glow */
.pl7 .l7-hero .l7-view-sw .l7-segc { background: var(--surface); border-radius: 999px; padding: 2px; box-shadow: 0 0 0 1px var(--line); }
.pl7 .l7-hero .l7-view-sw .l7-segc button { color: var(--muted); }
.pl7 .l7-hero .l7-view-sw .l7-segc button[aria-pressed="true"], .pl7 .l7-hero .l7-view-sw .l7-segc button[aria-checked="true"] { color: var(--ink); }
.pl7 .l7-hero .pl7-pnh .l7-view { --hero-ink: var(--ink); --hero-ink-2: var(--muted); background: color-mix(in oklab, var(--surface) 88%, transparent); border-radius: 12px; padding: 12px 12px 8px; }
.pl7 .l7-chip-n { display: inline-flex; align-items: center; height: 26px; padding: 0 10px; border-radius: 999px; font-size: var(--t1); font-weight: 600; color: var(--ink-2); background: color-mix(in oklab, var(--ink) 6%, transparent); }
.pl7-it.span { position: relative; z-index: 2; width: calc(var(--span) * 100% + (var(--span) - 1) * 13px); max-width: none; }
.pl7-it.cont { border-top-left-radius: 0; border-bottom-left-radius: 0; }
.pl7-gap { display: block; min-height: 24px; }
.pl7-sug { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.pl7-sug li { font-size: var(--t2); line-height: 1.45; color: var(--ink); }
.pl7-sug small { display: block; margin-top: 2px; font-size: 12px; color: var(--muted); }
`;

export const addPlan7Css = () => addStyles('plan-v7', CSS);
/** The question every Plan page answers, then this page's own part of it. */
export const planAsk = (q, part) => h('p', { class: 'pl7-ask' }, h('b', null, q), part ? h('span', null, part) : null);

/** Suggestions (Rules or AI mode only; Data only never shows one): each line says what to do, then the rule that fired. */
export function suggestCard(list) {
  const c = card({ title: 'Suggestions', win: 'From the numbers on this page', cls: 'pl7-w12', sub: 'What to do next, each with the rule that suggested it.' });
  c.append(h('ul', { class: 'pl7-sug' }, ...list.map(s => h('li', null, s.text, s.rule ? h('small', null, 'Why: ' + s.rule) : null))));
  return c;
}
