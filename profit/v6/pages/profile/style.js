/* Profile: Ember tokens only (tokens.css), no new colors. Preset cards and channel pills are the page's own parts
   (the kit has no such control; no kit edit). */
import { addStyles } from '../../kit.js';

const CSS = `
.pf { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--sp-4); grid-column: 1 / -1; width: 100%; max-width: 920px; min-width: 0; }
.pf-who { display: flex; align-items: center; gap: var(--sp-3); flex-wrap: wrap; }
.pf-who b { font-size: var(--fs-16, 16px); }
.pf-who small { display: block; color: var(--muted); font-size: var(--fs-13); }
.pf-dev { margin: var(--sp-2) 0 0; font-size: var(--fs-12); color: var(--muted); }
.pf-row { display: grid; gap: var(--sp-2); }
.pf-row .seg { max-width: 100%; overflow-x: auto; scrollbar-width: none; flex-wrap: nowrap; }
.pf-presets { display: grid; gap: var(--sp-2); grid-template-columns: repeat(2, minmax(0, 1fr)); }
.pf-preset { display: grid; gap: 2px; width: 100%; min-height: 56px; padding: 12px 14px; border: 1px solid var(--line); border-radius: var(--r-card); background: var(--surface); color: inherit; font: inherit; text-align: left; cursor: pointer; }
.pf-preset b { font-size: var(--fs-14); font-weight: 600; }
.pf-preset span { font-size: var(--fs-12); color: var(--muted); line-height: 1.45; }
.pf-preset:hover { border-color: var(--line-strong); }
.pf-preset[aria-pressed="true"] { background: var(--selected); border-color: var(--ember-500, var(--brand)); }
.pf-preset[aria-pressed="true"] b { color: var(--brand-ink); }
.pf-preset.custom { cursor: default; grid-column: 1 / -1; }
.pf-pills { display: flex; flex-wrap: wrap; gap: var(--sp-2); }
.pf-pill { display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 0 14px; border: 1px solid var(--line-strong); border-radius: 999px; background: transparent; color: inherit; font: inherit; font-size: var(--fs-13); cursor: pointer; }
.pf-pill[aria-pressed="true"] { background: var(--selected); border-color: var(--ember-500, var(--brand)); color: var(--brand-ink); font-weight: 600; }
.pf-pill.locked { cursor: default; background: var(--bg-sunk); border-color: var(--line); color: var(--ink-2); }
.pf-pill[aria-disabled="true"] { opacity: .5; cursor: not-allowed; }
.pf-pill small { font-size: var(--fs-12); opacity: .8; }
.pf-why { margin: 0; font-size: var(--fs-12); color: var(--muted); line-height: 1.5; }
.pf-g + .pf-g { margin-top: var(--sp-4); }
.pf-g h4 { margin: 0 0 4px; font-size: var(--fs-12); font-weight: 600; color: var(--muted); letter-spacing: .02em; }
.pf-t { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--sp-2) var(--sp-3); align-items: center; padding: var(--sp-3) 0; border-top: 1px solid var(--line); min-width: 0; }
.pf-t:first-of-type { border-top: 0; }
.pf-t b { font-size: var(--fs-14); font-weight: 600; }
.pf-t p { margin: 0; font-size: var(--fs-12); color: var(--muted); }
.pf-t .pf-pill { min-height: 30px; padding: 0 10px; font-size: var(--fs-12); }
.pf-saved { margin: var(--sp-2) 0 0; font-size: var(--fs-12); color: var(--good); min-height: 16px; }
.pf-cols { display: grid; }
.pf-col { display: flex; align-items: center; gap: var(--sp-3); padding: var(--sp-2) 0; border-top: 1px solid var(--line); }
.pf-col:first-child { border-top: 0; }
.pf-col div { flex: 1; min-width: 0; }
.pf-col small { display: block; color: var(--muted); font-size: var(--fs-12); }
@media (max-width: 767px) {
  .pf-presets { grid-template-columns: minmax(0, 1fr); }
  .pf-t { grid-template-columns: minmax(0, 1fr); }
}
`;
export const css = () => addStyles('lx6-profile-css', CSS);
