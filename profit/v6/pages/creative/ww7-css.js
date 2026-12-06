/* Creative > What works, the new look: the page's own layout (the parts' styles live in v7-system.css). Added only in the
   new look, by ww7.js. */
export const WW7_CSS = `
.l7-ww { display: grid; gap: var(--gap); }
.l7-ww-tools { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin: 4px 0 20px; }
.l7-ww-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.l7-ww-more { display: flex; justify-content: center; margin-top: 20px; }
.l7-ww-more:empty { display: none; }
.l7-ww-seg { margin: 4px 0 16px; }
.l7-ww-tire .l7-bars { margin-top: 8px; }
.l7-ww-tools .l7-dd { width: auto; min-width: 180px; }
.l7-ww-watch .l7-tbl th > span { display: block; max-width: none; white-space: normal; }
.l7-ww-adc { display: inline-flex; align-items: center; gap: 12px; min-width: 0; font-weight: 600; }
.l7-ww-adc img, .l7-ww-ph { flex: none; width: 40px; height: 50px; border-radius: 8px; object-fit: cover; background: var(--sunk); border: 1px solid var(--line); }
.l7-ww-ph { display: grid; place-items: center; color: var(--muted); }
.l7-ww-ph svg { width: 18px; height: 18px; }
.l7-ww-adc > span:last-child { overflow-wrap: anywhere; }
.l7-ww-say { display: grid; gap: 4px; justify-items: start; }
.l7-ww-watch td { white-space: normal; }
.l7-ww-say small { color: var(--ink-2); font-size: var(--t1); line-height: 1.4; }
.l7-ww-sheet { display: grid; gap: 24px; }
.l7-ww-shtop { display: grid; grid-template-columns: 220px minmax(0, 1fr); gap: 20px; align-items: start; }
.l7-ww-shpic .l7-at-body { display: none; }
.l7-ww-shfacts { display: grid; gap: 10px; min-width: 0; }
.l7-ww-shfacts > a { font-size: var(--t1); color: var(--ink-2); overflow-wrap: anywhere; }
.l7-ww-tired { display: flex; gap: 10px; align-items: flex-start; margin: 0; padding: 12px 14px; border-radius: var(--r3); background: var(--sunk); font-size: var(--t2); color: var(--ink); line-height: 1.45; }
.l7-ww-tired svg { flex: none; width: 18px; height: 18px; margin-top: 2px; color: var(--ink-2); }
@media (max-width: 640px) { .l7-ww-shtop { grid-template-columns: 1fr; } .l7-ww-shpic { max-width: 240px; } }
`;
