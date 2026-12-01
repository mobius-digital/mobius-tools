/* Agency > Money styles: tokens only (tokens.css), no new colors. The strip, cards and tables are the shared
   All brands ones (pages/all-brands/style.js); every class here starts with mn-. */
export const CSS = `
.mn{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--sp-5);min-width:0}
.mn>*{min-width:0}
.mn .ab-scroll{display:block;overflow-x:auto}
.mn-stamp{margin:0 0 0 auto;font-size:var(--fs-12);color:var(--muted)}
.mn-top{display:flex;flex-wrap:wrap;align-items:center;gap:var(--sp-3);min-width:0}
.mn-top .sp{flex:1}
.mn-top .tabs{margin:0}
.mn-fig .v.state{font-family:inherit;font-size:var(--fs-14);line-height:var(--lh-20, 20px);font-weight:600;color:var(--warn);white-space:normal}
.mn-fig .v small{font-size:var(--fs-14);font-weight:500;color:var(--muted);margin-left:6px}
.mn-trust{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;margin:0;font-size:var(--fs-12);color:var(--muted)}
.mn-trust .pill{cursor:default}
.mn-model{margin:0;font-size:var(--fs-12);line-height:1.5;color:var(--muted);max-width:90ch}
.mn-say{margin:0;padding:12px 16px;border-radius:var(--r-card);background:var(--surface-2);font-size:var(--fs-13);line-height:1.5}
.mn-say b{font-weight:600;margin-right:6px}
.mn-t td.nil,.mn-t .nil{color:var(--muted)}
.mn-t td.neg{color:var(--bad)}
.mn-t tr.un th,.mn-t tr.un td{color:var(--muted);font-style:italic}
.mn-t tbody tr.static{cursor:default}
.mn-t th[scope=row]{text-align:left;padding-left:20px;font-size:var(--fs-14);font-weight:600;color:var(--ink);position:static;border-bottom:0;border-top:1px solid var(--line);background:none}
.mn-t tfoot th[scope=row]{background:var(--surface-2);border-top:1px solid var(--line-strong)}
.mn-foot{display:flex;flex-wrap:wrap;align-items:center;gap:var(--sp-3);padding:12px 20px 16px;font-size:var(--fs-12);color:var(--muted)}
.mn-foot .sp{flex:1}
.mn-warn{margin:0;padding:10px 20px;font-size:var(--fs-13);color:var(--warn);background:var(--warn-bg)}
.mn-err{color:var(--bad)}
.mn-up{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 16px;padding:0 20px 8px;font-size:var(--fs-14);font-variant-numeric:tabular-nums}
.mn-up span:nth-child(2n){text-align:right}
.mn-up .tot{font-weight:600;border-top:1px solid var(--line);padding-top:8px}
.mn-sheet{display:grid;gap:var(--sp-4)}
.mn-kv{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 16px;margin:0;font-size:var(--fs-14);font-variant-numeric:tabular-nums}
.mn-kv dt{color:var(--muted)}
.mn-kv dd{margin:0;text-align:right;font-weight:600}
.mn-sub{margin:0;font-size:var(--fs-13);font-weight:600;color:var(--ink-2)}
@media (max-width:767px){
  .mn-top{gap:var(--sp-2)}
  .mn-top .sp{display:none}
}
`;
