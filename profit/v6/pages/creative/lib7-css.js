/* Creative > Library, the new look: the page's own layout (the parts' styles live in v7-system.css). Added only in the
   new look, by lib7.js. */
export const LIB7_CSS = `
.l7-lib { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--gap); }
.l7-lib > *, .l7-lib-card > * { min-width: 0; }
.l7-lib-acts { display: flex; flex-wrap: wrap; gap: 8px; margin-left: auto; }
.l7-lib-acts a.l7-btn { text-decoration: none; }
.l7-lib-tabs { margin: 0 0 16px; }
.l7-lib-tools { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-bottom: 12px; }
.l7-lib-tools .l7-search { flex: 1 1 280px; max-width: 460px; }
.l7-lib-chips { display: grid; gap: 8px; margin-bottom: 20px; }
.l7-lib-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.l7-lib-sep { flex: none; width: 1px; height: 20px; margin: 0 4px; background: var(--line-strong); }
/* Make an ad from this, on the tile: shown on hover or focus with a mouse, always on a touch screen */
.l7-lib-item { position: relative; min-width: 0; }
/* it sits on the photo's bottom right corner (clear of the badge): the name below is two fixed lines, the meta one */
.l7-lib-tmake { position: absolute; right: 8px; bottom: calc(2 * 1.35 * 13px + 16px + 8px + 8px); z-index: 1; display: inline-flex; align-items: center; gap: 4px; height: 32px; padding: 0 10px; border: 0; border-radius: 999px; font: inherit; font-size: 12px; font-weight: 600; color: #fff; background: var(--ember, #e8590c); box-shadow: 0 2px 8px rgba(0,0,0,.25); cursor: pointer; transition: opacity .15s var(--ease-out), transform .15s var(--ease-out); }
.l7-lib-tmake svg { width: 14px; height: 14px; }
.l7-lib-tmake:focus-visible { outline: none; box-shadow: var(--focus); }
.l7-lib-tmake:active { transform: scale(.96); }
@media (hover: hover) and (pointer: fine) {
  .l7-lib-tmake { opacity: 0; transform: translateY(2px); }
  .l7-lib-item:hover .l7-lib-tmake, .l7-lib-item:focus-within .l7-lib-tmake { opacity: 1; transform: none; }
}
.l7-lib-k { font-size: 12px; color: var(--muted); min-width: 56px; }
.l7-lib-n { margin: 0; font-size: 13px; color: var(--muted); }
.l7-lib-more { display: flex; justify-content: center; }
.l7-lib-more:empty { display: none; }
.l7-lib-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 24px 16px; align-items: start; }
.l7-lib-grid.refs { grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); }
.l7-lib-grid > .l7-sbox { grid-column: 1 / -1; }
.l7-lib-tile { display: grid; gap: 4px; width: 100%; margin: 0; padding: 0; text-align: left; font: inherit; color: inherit; background: none; border: 0; cursor: pointer; border-radius: 12px; }
.l7-lib-tile:focus-visible { outline: none; } .l7-lib-tile:focus-visible .l7-lib-pic { box-shadow: var(--focus); }
.l7-lib-pic { position: relative; display: grid; place-items: center; width: 100%; overflow: hidden; border-radius: 10px; background: var(--sunk); color: var(--muted); box-shadow: 0 0 0 1px var(--line); transition: transform .18s var(--ease-out), box-shadow .18s var(--ease-out); }
.l7-lib-pic.ref { aspect-ratio: 4 / 5; }
.l7-lib-pic img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
@media (hover: hover) { .l7-lib-tile:hover .l7-lib-pic { transform: translateY(-2px); box-shadow: 0 0 0 1px var(--line), var(--sh-2); } }
.l7-lib-tile:active .l7-lib-pic { transform: scale(.98); transition-duration: .08s; }
/* Made by us: every file in one 4:5 frame (cropped, never stretched); a video shows its first frame and the play mark */
.l7-lib-grid.made .l7-lib-pic { aspect-ratio: 4 / 5; }
.l7-lib-pic video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; pointer-events: none; }
.l7-lib-play { position: absolute; right: 8px; bottom: 8px; display: grid; place-items: center; width: 28px; height: 28px; border-radius: 999px; color: #fff; background: rgba(0,0,0,.62); }
.l7-lib-play svg { width: 14px; height: 14px; }
.l7-lib-badge.on::before { content: ''; display: inline-block; width: 7px; height: 7px; margin-right: 6px; border-radius: 50%; background: var(--good); vertical-align: 1px; }
.l7-lib-pic.big { width: 100%; aspect-ratio: 4 / 5; max-height: 50vh; box-shadow: none; }
.l7-lib-vid { display: block; width: 100%; max-height: 72vh; background: #000; }
.l7-lib-shpic.tall { min-height: 0; }
.l7-lib-badge { position: absolute; left: 8px; top: 8px; padding: 3px 8px; border-radius: 999px; font-size: 12px; font-weight: 600; color: #fff; background: rgba(0,0,0,.62); backdrop-filter: blur(6px); }
.l7-lib-t { font-size: 13px; font-weight: 600; line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; min-height: calc(2 * 1.35em); }
.l7-lib-m { font-size: 12px; line-height: 16px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
/* the head row holds only the folder link and Add now (no title): keep it right-aligned; the photo sheet's one action */
.l7-lib-hrow { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; width: 100%; min-width: 0; }
.l7-lib-hrow .l7-lib-tabs { margin: 0; min-width: 0; max-width: 100%; }
.l7-lib-card > .l7-card-h { margin-bottom: 16px; }
.l7-lib-make .l7-btn { justify-self: start; }
.l7-lib-note { font-size: 12.5px; line-height: 1.4; color: var(--ink-2); display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.l7-lib-tile.new .l7-lib-pic { box-shadow: 0 0 0 2px var(--ember); }
.l7-lib-tile:focus-visible .l7-lib-pic { box-shadow: 0 0 0 1px var(--line), var(--focus); }
.l7-lib-art { padding: 18px; font-size: 17px; font-weight: 800; line-height: 1.15; text-align: center; color: #fff; text-wrap: balance; }
.l7-lib-face { display: grid; gap: 4px; justify-items: center; padding: 16px; text-align: center; }
.l7-lib-face small { font-size: 12px; color: var(--muted); }
.l7-lib-face b { font-size: 13px; color: var(--ink); }
.l7-lib-face.big b { font-size: 16px; }
.l7-lib-sh { display: grid; grid-template-columns: minmax(0, 220px) minmax(0, 1fr); gap: 24px; align-items: start; }
/* the file itself is the point of its sheet: it takes the sheet's full width, the facts under it */
.l7-lib-sh.made { grid-template-columns: minmax(0, 1fr); gap: 20px; }
.l7-lib-sh.made .l7-lib-shpic { max-width: none; }
.l7-lib-sh.made .l7-lib-shpic > img { height: auto; max-height: 62vh; object-fit: contain; }
.l7-lib-shpic { position: relative; overflow: hidden; border-radius: 12px; background: var(--sunk); display: grid; place-items: center; min-height: 160px; }
.l7-lib-shpic > img { width: 100%; height: 100%; object-fit: cover; display: block; }
.l7-lib-shpic .l7-lib-pic { border-radius: 0; }
.l7-lib-shfacts { display: grid; gap: 16px; align-content: start; min-width: 0; }
.l7-lib-shfacts a.l7-btn { justify-self: start; text-decoration: none; }
.l7-lib-tags { display: flex; flex-wrap: wrap; gap: 6px; }
.l7-lib-tags span { padding: 3px 10px; border-radius: 999px; font-size: 12px; background: var(--sunk); }
.l7-lib-dl { display: grid; grid-template-columns: minmax(0, max-content) minmax(0, 1fr); gap: 6px 16px; margin: 0; font-size: 13px; }
.l7-lib-dl dt { color: var(--muted); }
.l7-lib-dl dt, .l7-lib-dl dd { min-width: 0; overflow-wrap: break-word; }
.l7-lib-dl dd { margin: 0; }
.l7-lib-notebox { display: grid; gap: 8px; }
.l7-lib-notebox h3 { margin: 0; font-size: 13px; }
.l7-lib-notebox p { margin: 0; }
.l7-lib-ta { width: 100%; min-height: 84px; resize: vertical; font: inherit; }
.l7-lib-shacts { margin-left: 0; }
.l7-lib-add { display: grid; gap: 16px; max-width: 520px; }
@media (max-width: 767px) {
  .l7-lib-grid, .l7-lib-grid.refs { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px 12px; }
  .l7-lib-sh { grid-template-columns: minmax(0, 1fr); }
  .l7-lib-shpic { max-width: 360px; }
  .l7-lib-acts { width: 100%; margin-left: 0; }
  /* three tabs on a phone: tighter, and the row scrolls sideways if a count makes it wider than the card */
  .l7-lib-tabs .l7-tabs button { padding-inline: 8px; }
  .l7-lib-tabs .l7-tabs { scrollbar-width: none; -webkit-mask-image: linear-gradient(90deg, #000 calc(100% - 24px), transparent); mask-image: linear-gradient(90deg, #000 calc(100% - 24px), transparent); }
  .l7-lib-tabs .l7-tabs::-webkit-scrollbar { display: none; }
  /* one filter row that scrolls sideways, an edge fade saying more is there, so the photos start higher */
  .l7-lib-chips { margin-bottom: 14px; }
  .l7-lib-chips .l7-lib-row { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; padding: 2px; margin: -2px; -webkit-mask-image: linear-gradient(90deg, #000 calc(100% - 28px), transparent); mask-image: linear-gradient(90deg, #000 calc(100% - 28px), transparent); }
  .l7-lib-chips .l7-lib-row::-webkit-scrollbar { display: none; }
  .l7-lib-chips .l7-lib-row > * { flex: none; }
  .l7-lib-chips .l7-lib-row::after { content: ''; flex: none; width: 20px; }
  .l7-lib-tmake { right: 6px; bottom: calc(2 * 1.35 * 13px + 16px + 8px + 6px); height: 30px; padding: 0 9px; }
}
@media (prefers-reduced-motion: reduce) { .l7-lib-pic { transition: none; } .l7-lib-tile:hover .l7-lib-pic, .l7-lib-tile:active .l7-lib-pic { transform: none; } }
`;
