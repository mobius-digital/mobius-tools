/* Sale day styles: Ember tokens only (tokens.css), no new colors. Phone (under 768px): one column, the MER labels
   above their bars, the cells two across, the day table scrolls inside its card. */
export const CSS = `
.sd { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--sp-4); grid-column: 1 / -1; width: 100%; min-width: 0; }
.sd .num { font-variant-numeric: tabular-nums; }
.sd-empty { font-size: var(--fs-13); color: var(--muted); padding: var(--sp-2) 0; }
.sd-note { margin-top: var(--sp-2); font-size: var(--fs-12); color: var(--muted); }
.sd-note a, .sd-link { color: var(--ink); font-size: var(--fs-13); display: inline-flex; align-items: center; gap: 2px; text-decoration: none; }
.sd-link:hover, .sd-note a:hover { text-decoration: underline; }
.sd-warn { color: var(--warn); }

/* 1. header */
.sd-head { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: var(--sp-3) var(--sp-5); padding: var(--sp-4) var(--sp-6); background: var(--surface); border-radius: var(--r-card); box-shadow: var(--sh-1); min-width: 0; }
.sd-head-l { display: grid; gap: var(--sp-2); min-width: 0; }
.sd-name { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px var(--sp-3); }
.sd-name b { font-size: var(--fs-20); line-height: var(--lh-20); font-weight: 600; }
.sd-lead { font-size: var(--fs-14); color: var(--ink-2); }
.sd-lead.end { color: var(--ink); font-weight: 500; }
.sd-pips { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.sd-pip { min-width: 32px; height: 32px; padding: 0 6px; border-radius: var(--r-pill); border: 1.5px solid var(--line-strong); background: transparent; color: var(--ink-2); font: inherit; font-size: var(--fs-12); font-weight: 600; cursor: pointer; font-variant-numeric: tabular-nums; }
.sd-pip.done { background: var(--data-track); color: var(--ink); border-color: transparent; }
.sd-pip.today { border-color: var(--ember-500); color: var(--ink); }
.sd-pip.future { cursor: default; color: var(--faint); border-style: dashed; }
.sd-pip.on { background: var(--ember-500); color: var(--on-brand); border-color: var(--ember-500); }
.sd-pip:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
@media (hover: hover) { .sd-pip.done:not(.on):hover, .sd-pip.today:not(.on):hover { background: var(--row-hover); } }
.sd-pips .btn { margin-left: var(--sp-2); }
.sd-showing { font-size: var(--fs-12); color: var(--muted); }
.sd-showing b { color: var(--ink); font-weight: 500; }
.sd-head-r { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: var(--sp-2) var(--sp-4); font-size: var(--fs-12); color: var(--muted); min-width: 0; }
.sd-clock { display: inline-flex; align-items: center; gap: 4px; color: var(--ink-2); font-variant-numeric: tabular-nums; }
.sd-clock svg { width: 14px; height: 14px; }

/* 2. scoreboard: MER rows on one scale */
.sd-merwrap { margin-bottom: var(--sp-5); }
.sd-mer { display: grid; grid-template-columns: minmax(120px, 190px) minmax(0, 1fr) minmax(96px, 150px); column-gap: var(--sp-4); row-gap: 10px; align-items: center; position: relative; }
.sd-mer-marks { grid-column: 2; position: relative; height: 18px; }
.sd-mk { position: absolute; bottom: 0; transform: translateX(4px); white-space: nowrap; font-size: var(--fs-11); line-height: var(--lh-11); color: var(--muted); }
.sd-mk.left { transform: translateX(calc(-100% - 4px)); }
.sd-mk.go { color: var(--ink-2); font-weight: 600; }
.sd-mer-l { display: grid; gap: 1px; min-width: 0; }
.sd-mer-l b { font-size: var(--fs-13); font-weight: 500; }
.sd-mer-l small { font-size: var(--fs-11); color: var(--muted); }
.sd-mer-t { grid-column: 2; position: relative; height: 10px; border-radius: var(--bar-r); background: var(--data-track); }
.sd-mer-t.thick { height: 18px; }
.sd-fill { position: absolute; left: 0; top: 0; bottom: 0; border-radius: var(--bar-r); background: var(--grad-h, var(--data)); }
.sd-fill.bad, .sd-fill.mid { background: var(--data-lo); }
.sd-few { position: absolute; left: 8px; top: 50%; transform: translateY(-50%); font-size: var(--fs-11); color: var(--muted); white-space: nowrap; }
.sd-mer-t:has(.sd-few) { background: transparent; box-shadow: inset 0 0 0 1px var(--line); height: 18px; }
.sd-mer-v { display: flex; align-items: baseline; gap: var(--sp-2); min-width: 0; }
.sd-mer-v b { font-family: var(--display); font-size: var(--fs-16); font-weight: 600; }
.sd-st { font-size: var(--fs-12); color: var(--muted); white-space: nowrap; }
.sd-st.good { color: var(--good); }
.sd-st.bad { color: var(--bad); }
.sd-tk { position: absolute; top: -6px; bottom: -6px; width: 0; border-left: 1.5px dashed var(--ch-be); }
.sd-tk.go { border-left: 2px solid var(--ch-goal); }
.sd-mer-axis { grid-column: 2; display: flex; justify-content: space-between; font-size: var(--fs-11); color: var(--faint); font-variant-numeric: tabular-nums; }
.sd-mer-c0 { grid-column: 1; }
/* the Triple Whale live row since the check-in: apart from the store rows, under a rule, a lighter fill */
.sd-live { margin-top: var(--sp-3); padding-top: var(--sp-3); border-top: 1px dashed var(--line-strong); }
.sd-live .sd-fill, .sd-live .sd-fill.mid, .sd-live .sd-fill.bad { background: var(--data-2); }
.sd-live .sd-mer-l small { color: var(--ink-2); }

.sd-paces { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sp-4) var(--sp-6); margin-bottom: var(--sp-5); }
.sd-pace { display: grid; gap: 6px; min-width: 0; }
.sd-pace-h { font-size: var(--fs-13); font-weight: 500; }
.sd-pace-t { font-size: var(--fs-12); color: var(--ink-2); font-variant-numeric: tabular-nums; }

.sd-cells { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); border-top: 1px solid var(--line); }
.sd-cell { display: grid; gap: 2px; align-content: start; padding: var(--sp-3) var(--sp-4) 0 0; min-width: 0; }
.sd-cell + .sd-cell { padding-left: var(--sp-4); box-shadow: inset 1px 0 0 var(--line); }
.sd-cell span { font-size: var(--fs-12); color: var(--muted); }
.sd-cell b { font-family: var(--display); font-size: var(--fs-20); line-height: var(--lh-20); font-weight: 600; }
.sd-cell small { font-size: var(--fs-11); color: var(--faint); }

/* 4. channels */
.sd-ch { padding: 0 var(--sp-4) var(--sp-4); }
.sd-notes { display: flex; flex-wrap: wrap; gap: 4px var(--sp-4); padding: var(--sp-3) 10px 0; font-size: var(--fs-12); color: var(--muted); }

/* 5. the day table */
.sd-tw { overflow-x: auto; -webkit-overflow-scrolling: touch; padding: 0 var(--sp-4) var(--sp-4); }
.sd-days { width: 100%; border-collapse: collapse; font-size: var(--fs-13); font-variant-numeric: tabular-nums; }
.sd-days th, .sd-days td { padding: 9px 10px; text-align: left; white-space: nowrap; }
.sd-days .n { text-align: right; }
.sd-days thead th { font-size: 11.5px; font-weight: 500; color: var(--muted); box-shadow: inset 0 -1px 0 var(--line); }
.sd-days tbody tr { box-shadow: inset 0 -1px 0 var(--line); }
.sd-days tbody th { font-weight: 400; }
.sd-days tr.future th, .sd-days tr.future td { color: var(--muted); }
.sd-days tr.on { background: var(--selected); }
.sd-days small { color: var(--muted); font-size: var(--fs-11); }
.sd-days td.up { color: var(--good); }
.sd-days td.down { color: var(--bad); }
.sd-days tfoot th, .sd-days tfoot td { font-weight: 600; box-shadow: inset 0 1px 0 var(--line-strong); }
.sd-dl { border: 0; background: none; padding: 0; font: inherit; color: var(--ink); cursor: pointer; text-align: left; }
.sd-dl:hover { text-decoration: underline; }
.sd-dl:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; border-radius: 4px; }

/* 6. changes */
.sd-chg { list-style: none; display: grid; gap: 0; margin: 0; padding: 0; }
.sd-chg li { display: grid; grid-template-columns: 64px minmax(0, 1fr) auto; gap: var(--sp-3); align-items: baseline; padding: 8px 0; box-shadow: inset 0 -1px 0 var(--line); font-size: var(--fs-13); }
.sd-chg li:last-child { box-shadow: none; }
.sd-chg time { color: var(--muted); font-variant-numeric: tabular-nums; font-size: var(--fs-12); }
.sd-chg-s { min-width: 0; overflow-wrap: anywhere; }
.sd-chg small { color: var(--muted); font-size: var(--fs-12); white-space: nowrap; }

/* 7. top ads */
.sd-ads { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: var(--sp-3); }

@media (max-width: 1100px) { .sd-ads { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) {
  .sd-head { padding: var(--sp-4); }
  .sd-head-r { justify-content: flex-start; }
  .sd-mer { grid-template-columns: minmax(0, 1fr) auto; row-gap: 4px; column-gap: var(--sp-3); }
  .sd-mer-c0, .sd-mer > span[aria-hidden] { display: none; }
  .sd-mer-marks, .sd-mer-axis { grid-column: 1; }
  .sd-mer-l { grid-column: 1 / -1; margin-top: var(--sp-2); }
  .sd-mer-t { grid-column: 1; }
  .sd-mer-v { grid-column: 2; }
  .sd-paces { grid-template-columns: minmax(0, 1fr); }
  .sd-cells { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .sd-cell, .sd-cell + .sd-cell { padding: var(--sp-3) var(--sp-2) 0 0; box-shadow: none; }
  .sd-chg li { grid-template-columns: 56px minmax(0, 1fr); }
  .sd-chg small { grid-column: 2; }
  .sd-ads { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
`;
