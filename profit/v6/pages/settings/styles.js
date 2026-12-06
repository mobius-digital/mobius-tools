/* Brand settings styles: Ember tokens only (tokens.css), no new colors. Every class starts with st6-. */
export const CSS = `
.st6 { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--sp-4); grid-column: 1 / -1; width: 100%; min-width: 0; }
.st6 .muted { color: var(--muted); }
.st6-body, .st6-stack { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--sp-4); min-width: 0; }
#st6-fixed { scroll-margin-top: 96px; }
.st6-ro { display: flex; align-items: center; gap: var(--sp-2); margin: 0; font-size: var(--fs-13); color: var(--muted); }
.st6-ro .ic { width: 14px; height: 14px; }
.st6-rows { display: grid; min-width: 0; }
.st6-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--sp-2) var(--sp-6); align-items: center; padding: var(--sp-3) 0; border-top: 1px solid var(--line); min-width: 0; }
.st6-rows > :first-child { border-top: 0; }
.st6-row .k { font-size: var(--fs-14); font-weight: 600; display: flex; align-items: center; gap: var(--sp-2); }
.st6-row .hint { margin-top: 2px; font-size: var(--fs-12); line-height: 1.45; color: var(--muted); max-width: 64ch; }
.st6-row .c { display: flex; align-items: center; gap: var(--sp-2); flex-wrap: wrap; justify-content: flex-end; min-width: 0; }
.st6-pl { display: inline-flex; align-items: center; gap: var(--sp-2); }
.st6-sub { margin: var(--sp-4) 0 var(--sp-1); font-size: var(--fs-13); font-weight: 600; color: var(--ink-2); }
.st6-box { display: inline-flex; align-items: center; gap: 2px; min-height: 36px; padding: 0 var(--sp-2); border-radius: var(--r-ctl); background: var(--surface); box-shadow: inset 0 0 0 1px var(--line-strong); font-variant-numeric: tabular-nums; vertical-align: middle; }
.st6-box:focus-within { box-shadow: inset 0 0 0 1.5px var(--ember-500); }
.st6-box i { font-style: normal; font-size: var(--fs-13); color: var(--muted); }
.st6-num { width: 56px; border: 0; outline: 0; background: transparent; font: inherit; font-size: var(--fs-14); font-weight: 600; color: var(--ink); text-align: right; padding: 0; -moz-appearance: textfield; appearance: textfield; }
.st6-num::placeholder { font-weight: 400; color: var(--faint); font-size: var(--fs-12); }
.st6-num::-webkit-outer-spin-button, .st6-num::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
.st6-v { font-weight: 600; color: var(--ink); }
.st6-v.none { font-weight: 400; color: var(--muted); }
.st6-say { margin: 0; padding: var(--sp-2) 0; border-top: 1px solid var(--line); font-size: var(--fs-14); line-height: 2.4; color: var(--ink-2); }
.st6-say:first-of-type { border-top: 0; }
.st6-say b { color: var(--ink); }
.st6-say .st6-box { margin: 0 3px; min-height: 32px; }
.st6-bar { display: flex; align-items: center; gap: var(--sp-3); flex-wrap: wrap; position: sticky; bottom: 0; z-index: 2; padding: var(--sp-3); border-radius: var(--r-card, 12px); background: var(--surface); box-shadow: var(--sh-1); }
.st6-bar .sp { flex: 1; }
.st6-n { font-size: var(--fs-13); color: var(--muted); }
.st6-err { flex-basis: 100%; margin: 0; padding: var(--sp-2) var(--sp-3); border-radius: var(--r-ctl); background: var(--bad-bg, var(--bg-sunk)); color: var(--bad); font-size: var(--fs-13); font-weight: 500; overflow-wrap: anywhere; }
.st6-err[hidden] { display: none; }
.st6-warn { display: flex; align-items: center; gap: var(--sp-2); font-size: var(--fs-13); color: var(--ink-2); }
.st6-warn .ic { width: 14px; height: 14px; color: var(--warn); }
.st6-tbl { width: 100%; border-collapse: collapse; font-size: var(--fs-13); }
.st6-tbl th { text-align: left; font-size: var(--fs-12); font-weight: 600; color: var(--muted); padding: var(--sp-2) var(--sp-2) var(--sp-2) 0; border-bottom: 1px solid var(--line); }
.st6-tbl td { padding: var(--sp-2) var(--sp-2) var(--sp-2) 0; border-bottom: 1px solid var(--line); vertical-align: top; overflow-wrap: anywhere; }
.st6-tbl tr:last-child td { border-bottom: 0; }
.st6-line { display: inline-flex; align-items: center; gap: var(--sp-2); flex-wrap: wrap; justify-content: flex-end; }
.st6-acts { display: flex; gap: var(--sp-2); flex-wrap: wrap; margin-top: var(--sp-3); }
.st6-con { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.2fr); gap: var(--sp-2) var(--sp-4); align-items: center; padding: var(--sp-3) 0; border-top: 1px solid var(--line); min-width: 0; }
.st6-con .nm { display: flex; align-items: center; gap: var(--sp-2); min-width: 0; }
.st6-con .nm b { display: block; font-size: var(--fs-14); }
.st6-con .nm small { display: block; font-size: var(--fs-12); color: var(--muted); overflow-wrap: anywhere; }
.st6-con .st { display: grid; gap: var(--sp-1); justify-items: start; min-width: 0; }
.st6-con .scopes { display: flex; gap: var(--sp-1); flex-wrap: wrap; }
.st6-con .meta { display: flex; flex-wrap: wrap; gap: var(--sp-1) var(--sp-3); align-items: center; font-size: var(--fs-12); color: var(--muted); min-width: 0; }
.st6-con .meta .bad { color: var(--bad); }
.st6-form { display: grid; gap: var(--sp-3); min-width: 0; }
.st6-fl { display: grid; gap: var(--sp-1); font-size: var(--fs-12); font-weight: 500; color: var(--ink-2); min-width: 0; }
.st6-fl .inp { width: 100%; }
.st6-fl .seg { flex-wrap: wrap; height: auto; }
.st6-two { display: grid; grid-template-columns: 1fr 1fr; gap: var(--sp-3); }
@media (max-width: 767px) {
  .st6-row { grid-template-columns: minmax(0, 1fr); }
  .st6-row .c { justify-content: flex-start; }
  .st6-line { justify-content: flex-start; }
  .st6-con { grid-template-columns: minmax(0, 1fr); }
  .st6 .seg { flex-wrap: wrap; height: auto; }
  .st6 .btn { min-height: 44px; }
  .st6-two { grid-template-columns: minmax(0, 1fr); }
  .st6-tbl th:nth-child(3), .st6-tbl td:nth-child(3) { display: none; }
}
`;
