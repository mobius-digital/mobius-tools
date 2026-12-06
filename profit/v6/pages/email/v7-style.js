/* Email / SMS on v7 (pages/email/v7.js): only the page-level rules the kit does not carry. Every rule sits under .em7
   or the send and flow sheets' own classes; tokens from v7-system.css only. Purple (--email) marks the channel only
   beside the rest of the store; everything else is ember, the page accent. */

export const EM7_CSS = `
.l7.em7 { --em7-soft: color-mix(in oklab, var(--ember) 40%, var(--surface)); --em7-rest: color-mix(in oklab, var(--ink) 14%, var(--surface));
  display: flex; flex-direction: column; gap: var(--gap); min-width: 0; padding-top: 8px; }
.em7 > * { min-width: 0; }
.em7-ask { margin: 0 12px 4px; display: grid; gap: 6px; }
.em7-q { margin: 0; font-size: clamp(22px, 2.4vw, 28px); line-height: 1.15; font-weight: 700; color: var(--ink); text-wrap: balance; max-width: 34ch; }
.em7-say { margin: 0; max-width: 72ch; font-size: 15px; line-height: 1.5; color: var(--ink-2); text-wrap: pretty; }
.em7-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: var(--gap); align-items: stretch; min-width: 0; }
.em7-grid > * { min-width: 0; }
.em7-w12 { grid-column: span 12; } .em7-w8 { grid-column: span 8; } .em7-w7 { grid-column: span 7; } .em7-w6 { grid-column: span 6; } .em7-w5 { grid-column: span 5; } .em7-w4 { grid-column: span 4; }
@media (max-width: 1000px) { .em7-grid > [class*='em7-w'] { grid-column: span 12; } .em7 .em7-krow { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
/* a tile label wraps instead of hiding under the source badge, at every width */
.em7 .l7-tile .l7-lbl { align-items: flex-start; } .em7 .l7-tile .l7-lbl > span:first-child { white-space: normal; overflow: visible; text-overflow: clip; }
.em7-note { display: flex; gap: 8px; align-items: flex-start; margin: 12px 0 0; font-size: 12px; line-height: 1.5; color: var(--muted); max-width: 72ch; }
.em7-note .ic { width: 14px; height: 14px; flex: none; margin-top: 2px; }
.em7-note.warn { color: var(--ink-2); }
.em7-quiet { margin: 0; font-size: 14px; color: var(--muted); }
.em7-foot { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
.em7-ext { text-decoration: none; }
.em7-h3 { margin: 20px 0 8px; font-size: 13px; font-weight: 600; color: var(--ink); }
.em7-h3:first-of-type { margin-top: 4px; }
/* the change under a tile's number gets its own row, clear of the number above and the dates below */
.em7-delta { display: flex; margin: 10px 0 8px; }
.em7-tag { display: inline-flex; align-items: center; height: 20px; padding: 0 8px; margin-left: 8px; border-radius: 999px; font-size: 11px; font-weight: 600;
  color: var(--ink); background: var(--sunk); }
.em7 .l7-rank-l b, .em7 .l7-rank-l small { overflow-wrap: anywhere; }

/* lists: scheduled sends, core flows */
.em7-list { list-style: none; margin: 0; padding: 0; display: grid; }
.em7-list li { display: grid; grid-template-columns: 148px minmax(0, 1fr) 40px; gap: 12px; align-items: center; min-height: 52px; padding: 6px 0; border-top: 1px solid var(--line); }
.em7-list li:first-child { border-top: 0; }
.em7-when { font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; }
.em7-what { display: grid; min-width: 0; }
.em7-what b { font-size: 14px; font-weight: 600; color: var(--ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.em7-what small { font-size: 12px; color: var(--muted); }
.em7-open { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 999px; color: var(--ink-2); }
.em7-open:hover { background: var(--row-hover); color: var(--ink); }
.em7-open:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
.em7-open .ic { width: 16px; height: 16px; }
.em7-core { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px 16px; }
.em7-core li { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 36px; font-size: 14px; color: var(--ink); }
.em7-core .l7-state { flex: none; white-space: nowrap; }
.em7-next { margin: 4px 0 0; padding: 12px 14px; border-radius: 12px; background: color-mix(in oklab, var(--ember) 9%, var(--surface)); box-shadow: inset 3px 0 0 var(--ember); font-size: 14px; line-height: 1.45; color: var(--ink); }
.em7-next b { font-weight: 600; }
.em7-core.big { grid-template-columns: minmax(0, 1fr); gap: 0; }
.em7-core.big li { min-height: 56px; border-top: 1px solid var(--line); }
.em7-core.big li:first-child { border-top: 0; }
.em7-core.big li > span:first-child { display: grid; min-width: 0; }
.em7-core.big small { font-size: 12px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@media (max-width: 767px) { .em7-list li { grid-template-columns: minmax(0, 1fr) 40px; } .em7-when { grid-column: 1 / -1; } }

/* calendar */
.em7-mnav { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.em7-mon { margin: 0; min-width: 9ch; text-align: center; font-size: 17px; font-weight: 600; }
.em7-cal { display: grid; gap: 4px; margin-top: 12px; }
.em7-dow, .em7-wk { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
.em7-dow span { padding: 4px 8px; font-size: 12px; font-weight: 600; color: var(--muted); }
.em7-day { min-height: 112px; padding: 8px; border-radius: 10px; background: var(--surface); box-shadow: inset 0 0 0 1px var(--line); display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.em7-day.out { opacity: .5; }
.em7-day.today { box-shadow: inset 0 0 0 2px var(--ink); }
.em7-dn { display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; color: var(--ink-2); font-variant-numeric: tabular-nums; }
.em7-dn .wd { display: none; }
.em7-today { font-size: 11px; font-weight: 600; color: var(--ink); }
.em7-chip { display: grid; gap: 2px; width: 100%; padding: 6px 8px; border: 0; border-radius: 8px; text-align: left; font: inherit; color: var(--ink); cursor: pointer; text-decoration: none;
  background: color-mix(in oklab, var(--ember) 10%, var(--surface)); box-shadow: inset 3px 0 0 var(--ember); min-width: 0; }
.em7-chip.sms { background: color-mix(in oklab, var(--ember) 5%, var(--surface)); box-shadow: inset 3px 0 0 var(--em7-soft); }
.em7-chip.up { background: none; box-shadow: inset 0 0 0 1px var(--line); border: 1px dashed color-mix(in oklab, var(--ember) 50%, var(--line)); }
.em7-chip:hover { filter: brightness(.97); }
.em7-chip:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
.em7-ct { display: flex; align-items: center; gap: 4px; font-size: 11px; color: var(--muted); }
.em7-ct .ic { width: 12px; height: 12px; }
.em7-cs { font-size: 12px; font-weight: 600; line-height: 1.3; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow-wrap: anywhere; }
.em7-cv { font-size: 12px; font-variant-numeric: tabular-nums; }
.em7-dash { display: inline-block; width: 10px; height: 10px; border-radius: 3px; border: 1px dashed var(--muted); }
@media (max-width: 1000px) {
  .em7-dow { display: none; }
  .em7-wk { grid-template-columns: minmax(0, 1fr); }
  .em7-day { min-height: 0; }
  .em7-day.empty, .em7-day.out { display: none; }
  .em7-dn .wd { display: inline; } .em7-dn .dd { display: none; }
}

/* the send sheet: the email beside its numbers */
@media (min-width: 768px) { .l7-sheet:has(.em7-send) { width: min(1040px, calc(100% - 32px)); } }
.em7-send { display: grid; grid-template-columns: minmax(0, 1fr) 280px; gap: 24px; align-items: start; }
.em7-look { display: grid; gap: 12px; min-width: 0; }
.em7-env { display: grid; gap: 4px; font-size: 13px; color: var(--ink-2); }
.em7-env .em7-sent, .em7-from { display: inline-flex; align-items: center; gap: 6px; color: var(--muted); font-size: 12px; }
.em7-env .ic { width: 14px; height: 14px; }
.em7-subj { font-size: 16px; color: var(--ink); }
.em7-prev { margin: 0; color: var(--muted); }
.em7-bar { display: flex; justify-content: flex-start; }
.em7-stage { min-height: 360px; border-radius: 12px; background: var(--bg); box-shadow: inset 0 0 0 1px var(--line); overflow: hidden; display: grid; place-items: start center; }
.em7-stage > .em7-note, .em7-stage > .em7-quiet, .em7-stage > .l7-skel { margin: 16px; place-self: stretch; }
.em7-frame { display: block; width: 100%; height: 72vh; min-height: 480px; border: 0; background: #fff; }
.em7-stage.phone .em7-frame { width: 390px; max-width: 100%; }
.em7-stage.sms { place-items: center; padding: 24px; }
.em7-sms { display: grid; gap: 8px; max-width: 320px; }
.em7-bubble { padding: 10px 14px; border-radius: 18px 18px 18px 4px; background: var(--surface); box-shadow: var(--sh-1); font-size: 14px; line-height: 1.45; white-space: pre-wrap; overflow-wrap: anywhere; }
.em7-sms-img { max-width: 100%; border-radius: 12px; }
.em7-side { display: grid; gap: 12px; position: sticky; top: 0; }
.em7-side .l7-sgrid, .em7-flow .l7-sgrid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
@media (max-width: 767px) {
  .em7-send { grid-template-columns: minmax(0, 1fr); }
  .em7-side { position: static; }
  .em7-bar { display: none; }
  .em7-frame { height: 64vh; min-height: 360px; }
}
`;
