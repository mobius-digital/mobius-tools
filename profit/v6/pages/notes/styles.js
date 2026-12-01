/* Notes styles: tokens only (tokens.css), no new colors. The note button, the sheet and the Agency > Notes inbox. */
export const CSS = `
.note-fab { position: fixed; right: var(--sp-4); bottom: var(--sp-4); z-index: 40; height: 36px; padding: 0 var(--sp-3) 0 10px; border: 0; border-radius: 18px;
  display: inline-flex; align-items: center; gap: 6px; background: var(--surface); color: var(--ink); font: inherit; font-size: var(--fs-13); font-weight: 600;
  box-shadow: var(--sh-2), inset 0 0 0 1px var(--line); cursor: pointer; }
.note-fab:hover { background: var(--row-hover); }
.note-fab:focus-visible { outline: none; box-shadow: var(--sh-2), inset 0 0 0 1px var(--ember-500), 0 0 0 3px var(--ember-100); }
.note-fab .ic { width: 16px; height: 16px; color: var(--brand-ink, var(--ink)); }
@media (max-width: 767px) { .note-fab { bottom: calc(var(--tabbar-h, 56px) + env(safe-area-inset-bottom) + var(--sp-3)); right: var(--sp-3); } .note-fab span { display: none; } .note-fab { width: 40px; height: 40px; padding: 0; justify-content: center; border-radius: 20px; } }
body.mt-present .note-fab { display: none; }
@media print { .note-fab { display: none; } }

.nt-form { display: grid; gap: var(--sp-3); }
.nt-about { font-size: var(--fs-12); color: var(--muted); }
.nt-form label.nt-l { font-size: var(--fs-13); font-weight: 600; color: var(--ink); }
.nt-form textarea { width: 100%; box-sizing: border-box; min-height: 120px; font: inherit; font-size: var(--fs-14); color: var(--ink); background: var(--surface);
  border: 0; border-radius: var(--r-ctl); box-shadow: inset 0 0 0 1px var(--line-strong); padding: 10px 12px; resize: vertical; }
.nt-form textarea:focus-visible { outline: none; box-shadow: inset 0 0 0 1px var(--ember-500), 0 0 0 3px var(--ember-100); }
.nt-pic { display: flex; align-items: center; gap: var(--sp-3); font-size: var(--fs-13); color: var(--ink-2); }
.nt-pic input { width: 16px; height: 16px; accent-color: var(--ember-500); }
.nt-pic img { width: 96px; height: 60px; object-fit: cover; object-position: top; border-radius: 6px; box-shadow: inset 0 0 0 1px var(--line); background: var(--bg-sunk); }
.nt-pic .nt-ph { width: 96px; height: 60px; border-radius: 6px; background: var(--bg-sunk); display: grid; place-items: center; font-size: var(--fs-11); color: var(--muted); text-align: center; padding: 4px; box-sizing: border-box; }
.nt-when { font-size: var(--fs-12); color: var(--muted); }
.nt-err { font-size: var(--fs-12); color: var(--bad); min-height: 16px; }
.nt-mine { display: grid; gap: var(--sp-2); margin-top: var(--sp-5); }
.nt-mine h3 { font-size: var(--fs-13); font-weight: 600; margin: 0; }
.nt-list { list-style: none; margin: 0; padding: 0; display: grid; }
.nt-item { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px var(--sp-3); padding: var(--sp-2) 0; border-bottom: 1px solid var(--line); }
.nt-item:last-child { border-bottom: 0; }
.nt-item p { margin: 0; font-size: var(--fs-13); color: var(--ink); overflow-wrap: anywhere; }
.nt-item small { font-size: var(--fs-12); color: var(--muted); grid-column: 1; }
.nt-item .pill { grid-row: 1; grid-column: 2; align-self: start; }
.nt-reply { grid-column: 1 / -1; font-size: var(--fs-12); color: var(--ink-2); background: var(--bg-sunk); border-radius: 6px; padding: 6px 8px; }

.ni { display: grid; gap: var(--sp-4); grid-column: 1 / -1; width: 100%; min-width: 0; }
.ni-bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-2) var(--sp-3); }
.ni-seg { display: inline-flex; background: var(--bg-sunk); border-radius: 10px; padding: 2px; }
.ni-seg button { height: 28px; padding: 0 var(--sp-3); border: 0; border-radius: 8px; background: none; color: var(--ink-2); font: inherit; font-size: var(--fs-13); cursor: pointer; }
.ni-seg button[aria-pressed="true"] { background: var(--surface); color: var(--ink); font-weight: 600; box-shadow: var(--sh-1, 0 1px 2px rgba(0,0,0,.08)); }
.ni-counts { display: flex; flex-wrap: wrap; gap: var(--sp-2); }
.ni-night { font-size: var(--fs-13); color: var(--ink-2); }
.ni-group { background: var(--surface); border-radius: var(--r-card); box-shadow: var(--sh-1, 0 1px 2px rgba(0,0,0,.06)), inset 0 0 0 1px var(--line); overflow: hidden; }
.ni-gh { display: flex; align-items: baseline; gap: var(--sp-2); padding: var(--sp-3) var(--sp-4); border-bottom: 1px solid var(--line); }
.ni-gh h2 { margin: 0; font-size: var(--fs-14); font-weight: 600; }
.ni-gh small { color: var(--muted); font-size: var(--fs-12); }
.ni-row { display: grid; grid-template-columns: 112px minmax(0, 1fr) auto; gap: var(--sp-3); padding: var(--sp-3) var(--sp-4); border-bottom: 1px solid var(--line); align-items: start; }
.ni-row:last-child { border-bottom: 0; }
.ni-shot { width: 112px; height: 70px; border: 0; padding: 0; border-radius: 6px; background: var(--bg-sunk); color: var(--muted); font: inherit; font-size: var(--fs-11); cursor: pointer; overflow: hidden; box-shadow: inset 0 0 0 1px var(--line); }
.ni-shot img { width: 100%; height: 100%; object-fit: cover; object-position: top; display: block; }
.ni-shot[disabled] { cursor: default; }
.ni-body { display: grid; gap: 4px; min-width: 0; }
.ni-body p { margin: 0; font-size: var(--fs-14); color: var(--ink); overflow-wrap: anywhere; white-space: pre-line; }
.ni-meta { font-size: var(--fs-12); color: var(--muted); }
.ni-meta a { color: inherit; }
.ni-reply { display: flex; gap: var(--sp-2); align-items: center; }
.ni-reply input { flex: 1; min-width: 0; }
.ni-side { display: grid; gap: var(--sp-2); justify-items: end; }
@media (max-width: 767px) { .ni-row { grid-template-columns: minmax(0, 1fr); } .ni-shot { width: 100%; height: 140px; } .ni-side { justify-items: start; } }
`;
