/* Email / SMS, the new look's styles (pages/email/v7.js). Only ever added in the new look; every rule sits under .emv
   or the Send pop-up's own classes, so the old look's em- styles are untouched. Colors are the app's tokens: orange
   (--data) is email, slate is a text, the muted column is store sales, light orange (--data-2) is flows. */

export const EMV_CSS = `
.emv { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; min-width: 0; }
.emv > * { min-width: 0; }
.emv-say { margin: 0; max-width: 72ch; font-size: 15px; line-height: 1.5; color: var(--ink); text-wrap: pretty; }
.emv-quiet { margin: 0; font-size: 13px; color: var(--muted); }
.emv-stats { display: flex; flex-wrap: wrap; gap: 10px 32px; margin: 2px 0 6px; }
.emv-stats.inline { margin: 0; gap: 6px 24px; }
.emv-st { display: grid; gap: 2px; min-width: 0; }
.emv-st > span { font-size: 12px; color: var(--muted); }
.emv-st > b { font-size: 20px; line-height: 1.15; font-weight: 600; color: var(--ink); white-space: pre; font-variant-numeric: tabular-nums; letter-spacing: -.01em; }
.emv-stats.inline .emv-st > b { font-size: 15px; }
.emv-st.data > b { color: var(--data); }
.emv-lg { display: flex; flex-wrap: wrap; gap: 6px 16px; font-size: 12px; color: var(--muted); }
.emv-lg span { display: inline-flex; align-items: center; gap: 6px; }
.emv-sw { display: inline-block; width: 10px; height: 10px; border-radius: 3px; flex: none; }
.emv-sw.data { background: var(--data); } .emv-sw.part { background: var(--data-2); } .emv-sw.store { background: var(--data-cmp); }
.emv-sw.sms { background: var(--slate); } .emv-sw.rest { background: repeating-linear-gradient(135deg, var(--data-2) 0 2px, transparent 2px 4px); box-shadow: inset 0 0 0 1px var(--data-2); }
.emv-sw.up { background: none; box-shadow: inset 0 0 0 1.5px var(--line-strong); border: 0; outline: 1.5px dashed var(--muted); outline-offset: -1.5px; }
.emv-store { fill: var(--data-cmp); transition: opacity 120ms ease; }
.emv-flow { fill: var(--data-2); transition: opacity 120ms ease; }
.emv-rest { fill: var(--data-2); opacity: .45; }
.emv-sms { fill: var(--slate); transition: opacity 120ms ease; }
.emv-zero { fill: var(--line-strong); }
.v7c svg:hover .emv-store:not(.on), .v7c svg:hover .emv-flow:not(.on), .v7c svg:hover .emv-sms:not(.on) { opacity: .55; }
.emv-click { cursor: pointer; }

/* the fold: the tables live under the charts, drawn on first open */
.emv-fold { border-radius: var(--r-card); background: var(--surface); box-shadow: var(--sh-1); }
.emv-fold > summary { display: flex; align-items: center; gap: 10px; padding: 16px 22px; list-style: none; cursor: pointer; font-size: 14px; font-weight: 600; color: var(--ink); border-radius: var(--r-card); }
.emv-fold > summary::-webkit-details-marker { display: none; }
.emv-fold > summary .ic { width: 16px; height: 16px; color: var(--muted); transform: rotate(-90deg); transition: transform 180ms var(--ease-out); }
.emv-fold[open] > summary .ic { transform: none; }
.emv-fold > summary:focus-visible { outline: 2px solid var(--data); outline-offset: 2px; }
.emv-fold-b { display: grid; gap: 16px; padding: 0 16px 16px; }
.emv-fold-b .eb { box-shadow: inset 0 0 0 1px var(--line); }

/* flows: sorted bars */
.emv-fb { display: grid; gap: 0; }
.emv-fb-r { display: grid; grid-template-columns: minmax(140px, 260px) minmax(0, 1fr) 88px 44px; align-items: center; gap: 14px; padding: 9px 0; box-shadow: inset 0 -1px 0 var(--line); font-size: 13px; }
.emv-fb-r:last-child { box-shadow: none; }
.emv-fb-n { display: inline-flex; align-items: center; gap: 8px; min-width: 0; color: var(--ink); }
.emv-fb-n > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.emv-fb-t { height: 12px; border-radius: 0 4px 4px 0; background: var(--surface-3); overflow: hidden; }
.emv-fb-t i { display: block; height: 100%; border-radius: 0 4px 4px 0; background: var(--data); }
.emv-fb-r b { font-weight: 600; text-align: right; color: var(--ink); }
.emv-fb-p { color: var(--muted); text-align: right; font-size: 12px; }
.emv-dot { width: 8px; height: 8px; border-radius: 50%; flex: none; background: var(--muted); }
.emv-dot.live { background: var(--good); }
.emv-core { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; }
.emv-slot { display: grid; gap: 6px; padding: 12px 14px; border-radius: 12px; background: var(--surface-2); box-shadow: inset 0 0 0 1px var(--line); font-size: 13px; color: var(--ink); min-width: 0; }
.emv-slot > span:first-child { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.emv-slot.miss { background: var(--bad-bg, var(--surface-2)); }

/* the send calendar */
.emv-calbox { display: grid; gap: 14px; padding: 20px 22px 22px; }
.emv-mnav { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 10px; }
.emv-mnav .sp { flex: 1; }
.emv-mon { margin: 0 6px; min-width: 9.5ch; font-size: 20px; font-weight: 650; letter-spacing: -.01em; color: var(--ink); text-align: center; }
.emv-cal { display: grid; border-radius: 12px; box-shadow: inset 0 0 0 1px var(--line); overflow: hidden; }
.emv-dow, .emv-wk { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); }
.emv-dow span { padding: 8px 10px; font-size: 11.5px; font-weight: 500; color: var(--muted); box-shadow: inset 0 -1px 0 var(--line); }
.emv-day { display: flex; flex-direction: column; gap: 4px; min-height: 112px; min-width: 0; padding: 6px 6px 8px; box-shadow: inset -1px 0 0 var(--line), inset 0 -1px 0 var(--line); }
.emv-wk:last-child .emv-day { box-shadow: inset -1px 0 0 var(--line); }
.emv-day:last-child { box-shadow: inset 0 -1px 0 var(--line); }
.emv-wk:last-child .emv-day:last-child { box-shadow: none; }
.emv-day.out { background: color-mix(in oklab, var(--surface-2) 70%, transparent); }
.emv-day.out .dd { color: var(--muted); opacity: .6; }
.emv-dn { display: flex; justify-content: flex-end; padding: 2px 4px 0; }
.emv-dn .wd { display: none; }
.emv-dn .dd { display: inline-grid; place-items: center; min-width: 24px; height: 24px; padding: 0 5px; border-radius: 99px; font-size: 12px; font-weight: 500; color: var(--ink-2); }
.emv-day.today .dd { background: var(--data); color: #fff; font-weight: 650; }
.emv-chip { display: grid; gap: 2px; width: 100%; min-width: 0; padding: 6px 8px 7px; border: 0; border-radius: 8px; text-align: left; font: inherit; color: var(--ink); text-decoration: none; cursor: pointer;
  background: color-mix(in oklab, var(--data) 11%, var(--surface)); box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--data) 28%, transparent);
  transition: transform 140ms var(--ease-out), background-color 140ms ease, box-shadow 140ms ease; }
.emv-chip.sms { background: color-mix(in oklab, var(--slate) 12%, var(--surface)); box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--slate) 30%, transparent); }
.emv-chip.up { background: transparent; box-shadow: none; outline: 1.5px dashed var(--line-strong); outline-offset: -1.5px; color: var(--ink-2); }
@media (hover: hover) and (pointer: fine) {
  .emv-chip:hover { background: color-mix(in oklab, var(--data) 18%, var(--surface)); }
  .emv-chip.sms:hover { background: color-mix(in oklab, var(--slate) 20%, var(--surface)); }
  .emv-chip.up:hover { background: var(--surface-2); }
}
.emv-chip:active { transform: scale(.97); }
.emv-chip:focus-visible { outline: 2px solid var(--data); outline-offset: 1px; }
.emv-ct { display: flex; align-items: center; gap: 5px; font-size: 11px; color: var(--muted); }
.emv-ct .ic { width: 12px; height: 12px; }
.emv-cs { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 12px; line-height: 1.3; font-weight: 500; }
.emv-cv { font-size: 12.5px; font-weight: 650; color: var(--ink); }

/* the Send pop-up: the email beside its results */
.emv-send { display: grid; grid-template-columns: minmax(0, 1fr) 280px; gap: 24px; align-items: start; }
.emv-look { display: grid; gap: 12px; min-width: 0; }
.emv-env { display: grid; gap: 4px; }
.emv-from { font-size: 12.5px; color: var(--muted); } .emv-from b { color: var(--ink-2); font-weight: 600; }
.emv-subj { font-size: 17px; line-height: 1.3; font-weight: 650; color: var(--ink); text-wrap: balance; }
.emv-prev { margin: 0; font-size: 13.5px; color: var(--ink-2); }
.emv-bar { display: flex; align-items: center; gap: 10px; }
.emv-stage { display: grid; justify-items: center; padding: 16px; border-radius: 14px; background: var(--surface-2); box-shadow: inset 0 0 0 1px var(--line); min-height: 320px; }
.emv-stage > .skel, .emv-stage > p { width: 100%; }
.emv-frame { display: block; width: 100%; max-width: 680px; height: min(72vh, 900px); border: 0; border-radius: 8px; background: #fff; box-shadow: var(--sh-1); transition: max-width 220ms var(--ease-out); }
.emv-stage.phone .emv-frame { max-width: 390px; }
.emv-stage.sms { align-items: start; }
.emv-sms-ph { display: grid; gap: 8px; width: min(340px, 100%); padding: 18px 14px; border-radius: 22px; background: var(--surface); box-shadow: inset 0 0 0 1px var(--line); }
.emv-sms-b { justify-self: start; max-width: 90%; padding: 10px 12px; border-radius: 16px 16px 16px 4px; background: var(--surface-3); color: var(--ink); font-size: 14px; line-height: 1.4; white-space: pre-wrap; overflow-wrap: anywhere; }
.emv-sms-img { max-width: 70%; border-radius: 12px; }
.emv-side { position: sticky; top: 0; display: grid; gap: 12px; padding: 16px; border-radius: 14px; box-shadow: inset 0 0 0 1px var(--line); }
.emv-sidet { margin: 0; font-size: 12px; font-weight: 600; color: var(--muted); }
.emv-kv { display: grid; gap: 0; margin: 0; }
.emv-kv > div { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; box-shadow: inset 0 -1px 0 var(--line); font-size: 13px; }
.emv-kv dt { color: var(--muted); } .emv-kv dd { margin: 0; color: var(--ink); font-weight: 600; text-align: right; }
.emv-kv > div.big dd { color: var(--data); font-size: 15px; }
.emv-side .btn { justify-self: start; }

@media (max-width: 1100px) { .emv-core { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 900px) { .emv-send { grid-template-columns: minmax(0, 1fr); } .emv-side { position: static; } }
@media (max-width: 767px) {
  .emv-calbox { padding: 16px; }
  .emv-bar { display: none; }
  .emv-stage { padding: 8px; }
  .emv-mnav .sp { display: none; }
  .emv-stats.inline { width: 100%; }
  .emv-dow { display: none; }
  .emv-cal { box-shadow: none; border-radius: 0; gap: 0; }
  .emv-wk { display: grid; grid-template-columns: minmax(0, 1fr); }
  .emv-day { min-height: 0; padding: 10px 0; box-shadow: inset 0 -1px 0 var(--line) !important; }
  .emv-day.empty, .emv-day.out { display: none; }
  .emv-dn { justify-content: flex-start; padding: 0 0 4px; }
  .emv-dn .wd { display: inline; font-size: 13px; font-weight: 600; color: var(--ink); }
  .emv-dn .dd { display: none; }
  .emv-core { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .emv-fb-r { grid-template-columns: minmax(90px, 1fr) minmax(0, 1fr) auto; }
  .emv-fb-p { display: none; }
  .emv-st > b { font-size: 17px; }
  .emv-fold > summary { padding: 14px 16px; }
  .emv-fold-b { padding: 0 8px 8px; }
}
@media (prefers-reduced-motion: reduce) { .emv-chip, .emv-frame, .emv-fold > summary .ic { transition: none; } }
`;
