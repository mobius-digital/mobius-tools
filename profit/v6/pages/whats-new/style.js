/* What's new: the page's own rules, on the v7 tokens only (no new colors). Phone first: the chips row, then from
   1024px the sticky date rail beside the list. */
export const CSS = `
.wn { grid-column: 1 / -1; width: 100%; min-width: 0; max-width: 1180px; }
.wn-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--gap); align-items: start; }
.wn-list { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; }

/* phone and tablet: the dates as one row of chips that scrolls sideways */
.wn-chips { display: flex; gap: 8px; overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: none; padding: 2px 2px 12px; margin: 0 -2px; scroll-snap-type: x proximity; }
.wn-chips::-webkit-scrollbar { display: none; }
.wn-chip { flex: none; scroll-snap-align: start; border: 1px solid transparent; font-variant-numeric: tabular-nums; }
.wn-chip[aria-current="true"] { background: var(--chipon-bg, var(--act-bg)); color: var(--chipon-ink, var(--act-ink)); }
.wn-rail { display: none; }

/* desktop: a sticky rail of dates, the one in view open to its items */
@media (min-width: 1024px) {
  .wn-chips { display: none; }
  .wn-grid { grid-template-columns: 216px minmax(0, 1fr); gap: 32px; }
  .wn-rail { display: block; position: sticky; top: 88px; max-height: calc(100dvh - 112px); overflow-y: auto; scrollbar-width: thin; padding: 4px 4px 12px 0; }
}
.wn-rail ol, .wn-rail ul { list-style: none; margin: 0; padding: 0; }
.wn-rail ol { display: flex; flex-direction: column; gap: 2px; }
.wn-rd { width: 100%; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; text-align: left; padding: 10px 14px; border: 1px solid transparent; border-radius: var(--r3); background: none; transition: background-color var(--d-fast) ease, transform var(--d-press) var(--ease-out); }
.wn-rd b { font-family: var(--display); font-size: var(--t3); font-weight: 700; letter-spacing: -.01em; color: var(--ink-2); font-variant-numeric: tabular-nums; line-height: 1.2; }
.wn-rd small { font-size: var(--t1); color: var(--muted); font-weight: 500; line-height: 1.35; }
.wn-rd:active { transform: scale(.985); }
@media (hover: hover) { .wn-rd:hover { background: color-mix(in oklab, var(--ink) 5%, transparent); } .wn-rd:hover b { color: var(--ink); } }
.wn-rd[aria-current="true"] { background: linear-gradient(180deg, var(--surface), var(--surface-b)); box-shadow: var(--sh-tile); }
.wn-rd[aria-current="true"] b { color: var(--ink); }
.wn-rs { display: flex; flex-direction: column; padding: 6px 0 10px 14px !important; margin-left: 14px !important; border-left: 1px solid var(--line); }
.wn-rs[hidden] { display: none; }
.wn-rs button { width: 100%; text-align: left; padding: 6px 8px; border: 1px solid transparent; border-radius: 8px; background: none; font-size: var(--t1); font-weight: 500; line-height: 1.35; color: var(--muted); }
@media (hover: hover) { .wn-rs button:hover { color: var(--ink); background: color-mix(in oklab, var(--ink) 5%, transparent); } }

/* one release = one card */
.wn-rel { padding: 12px; scroll-margin-top: 88px; }
.wn-rel-h { padding: 14px 14px 6px; display: flex; flex-direction: column; gap: 4px; }
.wn-rel-h h2 { font-family: var(--display); font-size: var(--t4); font-weight: 700; letter-spacing: -.02em; line-height: 1.05; font-variant-numeric: tabular-nums; outline-offset: 4px; }
.wn-rel-h p { color: var(--ink-2); font-size: var(--t2); display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; }
.wn-n { font-size: var(--t1); color: var(--muted); font-weight: 500; }

.wn-items { display: flex; flex-direction: column; }
.wn-item { padding: 22px 14px; scroll-margin-top: 88px; }
.wn-item + .wn-item { border-top: 1px solid var(--line); }
.wn-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin-bottom: 10px; }
.wn-tag { font-size: var(--t1); font-weight: 600; line-height: 1; padding: 6px 10px; border-radius: var(--pill); border: 1px solid transparent; white-space: nowrap; }
.wn-tag.t-new { background: var(--chipon-bg, var(--act-bg)); color: var(--chipon-ink, var(--act-ink)); }
.wn-tag.t-imp { background: color-mix(in oklab, var(--ink) 8%, transparent); color: var(--ink); }
.wn-tag.t-fix { border-color: var(--line-strong); color: var(--ink-2); }
.wn-where { font-size: var(--t1); font-weight: 500; color: var(--muted); }
.wn-item h3, .wn-tile h3 { font-family: var(--display); font-size: var(--t3); font-weight: 700; letter-spacing: -.01em; line-height: 1.25; text-wrap: balance; outline-offset: 4px; }
.wn-text { margin-top: 6px !important; color: var(--ink-2); font-weight: var(--w-body, 400); line-height: 1.5; max-width: 66ch; text-wrap: pretty; }
.wn-bul { list-style: none; margin: 12px 0 0; padding: 0; display: flex; flex-direction: column; gap: 8px; max-width: 66ch; }
.wn-bul li { position: relative; padding-left: 18px; color: var(--ink-2); line-height: 1.5; text-wrap: pretty; }
.wn-bul li::before { content: ''; position: absolute; left: 3px; top: .62em; width: 6px; height: 6px; border-radius: 50%; background: var(--muted); }
.wn-bul b { color: var(--ink); font-weight: 600; }
.wn-go { display: inline-flex; align-items: center; gap: 8px; margin-top: 16px; min-height: 44px; padding: 0 16px; border-radius: var(--pill); border: 1px solid color-mix(in oklab, var(--ink) 13%, transparent);
  background: linear-gradient(180deg, var(--btn-a), var(--btn-b)); color: var(--ink); font-weight: 600; font-size: var(--t2); text-decoration: none; max-width: 100%; touch-action: manipulation; -webkit-tap-highlight-color: transparent;
  transition: transform var(--d-press) var(--ease-out), border-color var(--d-fast) ease; }
.wn-go span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wn-go .ic { width: 16px; height: 16px; flex: none; transition: transform var(--d-fast) var(--ease-out); }
.wn-go:active { transform: scale(.97); }
@media (hover: hover) { .wn-go:hover { border-color: color-mix(in oklab, var(--ink) 30%, transparent); text-decoration: none; } .wn-go:hover .ic { transform: translateX(2px); } }
.wn-go.sm { min-height: 36px; margin-top: 12px; padding: 0 14px; font-size: var(--t1); }
@media (max-width: 767px), (pointer: coarse) { .wn-go.sm { min-height: 44px; } }

/* an item's picture: the app's own screen, after the text, at most 760 wide and 580 tall (a 4:3 picture shows whole), tap for full size */
.wn-pic { display: block; margin: 16px 0 0; padding: 0; width: 100%; max-width: 760px; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; background: var(--surface-b); cursor: zoom-in;
  -webkit-tap-highlight-color: transparent; touch-action: manipulation; transition: border-color var(--d-fast) ease, transform var(--d-press) var(--ease-out); }
.wn-pic img { display: block; width: 100%; height: auto; max-height: 580px; object-fit: cover; object-position: top center; }
.wn-pic.phone { width: 260px; max-width: 100%; }
.wn-pic.phone img { max-height: none; }
.wn-pic:active { transform: scale(.99); }
@media (hover: hover) { .wn-pic:hover { border-color: var(--line-strong); } }
.wn-pic + .wn-bul { margin-top: 16px; }

/* small items: tiles two across inside the card */
.wn-small { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; padding: 8px 2px 2px; }
@media (min-width: 700px) { .wn-small { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.wn-tile { padding: 18px; scroll-margin-top: 88px; display: flex; flex-direction: column; align-items: flex-start; }
.wn-tile .wn-meta { margin-bottom: 8px; }
.wn-tile .wn-text { font-size: var(--t2); margin-bottom: 12px; }
.wn-tile .wn-go { margin-top: auto; }

.wn :focus-visible { outline: 2px solid var(--ember); outline-offset: 2px; }
@media (max-width: 599px) { .wn-rel { padding: 8px; } .wn-rel-h { padding: 12px 10px 4px; } .wn-item { padding: 18px 10px; } .wn-tile { padding: 16px; } }
@media (prefers-reduced-motion: reduce) { .wn-go .ic, .wn-rd, .wn-go, .wn-pic { transition: none; } }
`;
