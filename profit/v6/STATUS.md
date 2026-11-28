# v6 status

Updated 2026-11-28, after the fixer pass on the design review and the data review.

## Where it stands

- Foundation, kit, shell, `#/data` and `#/design` are built. Every other line is the workshop placeholder.
- Tests: 7 files, 69 checks, all pass (`for f in tests/[a-z]*.mjs; do node "$f"; done`).
- Served on 127.0.0.1:8768: no console errors on `#/design` and `#/data` at 1440 and 390, light and dark; no
  horizontal page scroll at 390. Final screens: `screens/v6/final/` in the rebuild folder.
- Nothing commits from here; the orchestrator commits.

## Data review: fixed

1. Real `/api/brands`: `brandOf` always runs; connection objects map to source ids, `google_ads` to google,
   disconnected rows dropped (test on the engine sample shape).
2. AI rows are `kind: 'ai'`; the AI note reads `ai.why || ai.reason`; an AI-changed row shows the rule's call in
   My rules and the AI's in Rules + AI; `Call.rule` is always a string.
3. War Room activities read sends `from=&limit=500` (no `to`).
4. Decided rows and `card.decide === false` carry no action, so `toDecide` matches v5; `decided` is on the Call.
5. Google spend on all brands and the Google/TikTok spend part of ROAS say "read through Triple Whale"; all brands
   TikTok, Pinterest and Amazon ads come from `channels[]`; the per brand ad spend series is built from the platform
   reads.
6. Lead campaigns split on `obj` (fixtures carry Meta's raw `objective` plus `obj`).
7. Meta ROAS and CPA divide by `sales_spend`; the spend part says "sales campaigns only".
8. The platform model sends `model=platform` and reads `revenue` / `purchases` (sample reader answers the same way).
9. `adsetName` reads `adset.name` when the adset is an object.
10. Missing days: a closed day absent from rows is pending (today excluded).
11. Month goals only for the current month, "(full month)" on Month to date; the sale goal only when the window
    sits inside the sale.
12. The `be_*` branch is gone: break-even is the sale plan's hold line only.
13. A saved copy drawn while a newer answer comes in fires `lx:fresh` and the router redraws; a copy older than
    6 hours waits for the fresh read.
14. Ad spend compare adds the other platforms' `prev_spend` when the hub's prev window matches.
15. Change log: `limit=2000`, `capped` flag, read a day wider and filtered by the brand's local date.
16. Wait rule: no age check (rows carry none); spend under 2x the goal cost, with a ROAS brand's CPA goal as the cost.
17. Carried War Room brands use `checked_at`.
18. Kinds map by `r.kind` first: `minoff` is a hold ("Take the minimum off") and is never dropped, `fix` a quiet note,
    `stalled` a hold, `creator` a raise.
19. Orders: `capped` from the touch count; copy says "From the newest 300 touches".
20. Sample mode compares the prev block's `kind`, so Previous year never shows the previous period.
21. The platform model has no fake logo; pickers use `modelsOn(platform)`; kit names models through `modelLabel`.
22. A single brand compare reads `/api/client` for the compare window, never the all brands overview.
23. A window with today notes "Today is Triple Whale live".

## Design review: fixed

1. `[hidden] { display: none !important }`: sheet tabs switch, tree rows and the empty sheet footer hide.
2. Date popover opens from the button's start, its own 760px max width, and the bottom clamps on screen.
3. Phone table: the sticky name column is `min(44vw, 168px)` with truncation and a kit tooltip.
4. Phone frame: tiles in a 2 column grid, the action a full width row.
5. Density: value and sparkline share one row; hero spans 2 columns and 1 row; the Store page is 1 hero + 10 tiles,
   two full rows of six (302px at 1440).
6. Font preloads removed; Google Fonts via `<link>`, not a render blocking `@import`. No console errors.
7. Attribution prints in full on its own line in `--muted` ("By Triple Whale pixel"); labels wrap to two lines.
8. Tooltips open on keyboard focus only (`:focus-visible`), never on programmatic focus or touch.
9. Bars tab draws a sum goal per day ("Day goal $17,143").
10. Orders tab: the note wraps, only the table scrolls sideways, one line about the model.
11. Order cells are ink with a dotted underline; ember only on hover and focus.
12. Small ad rows are 56px: the call chip sits in the same row as the stats.
13. Toasts move clear of an open sheet (top on a phone, beside the right sheet on a desktop); dark toasts sit on
    `--surface-2` with `--sh-3`.
14. The design sheet is the fixture world: $90,500 sales, $25,000 spend, 3.62x MER, the same Meta tree; CPM and CTR
    vary per row.
15. Today offers "Same hours yesterday" in the sheet's compare control and legend.
16. Previous year prints its year ("Nov 21 to 27, 2025").
17. Chart goal name sits in a row above the plot; marks carry a short tag; the two series now diverge.
18. A drawer on a phone opens as the sheet, with a scrim.
19. Same root cause as 1.
20. Collapsed rail shows the Meta, Google and TikTok logos.
21. Hit areas: tree toggles, order cells, toggles and chooser handles grow to 24px on a desktop; segmented items,
    tabs, drag handles, tree toggles and order cells to 44px on a phone.
22. Dark skeletons use `--sk-a` / `--sk-b` (8% and 14% warm white).
23. One h1 (the top bar); rail group labels are not headings; the sticky bar has no label; the page head title
    shows only on a phone, where the top bar title is visually hidden.
24. Radii mapped to tokens, `b, strong` at 600, `scrollbar-gutter: stable` on html.
25. No native `title=`: table names, order ads and share bar segments use the kit tooltip.
26. Toasts read "Last 30 days, Oct 29 to Nov 27" and "Compare: Previous period"; a row click fires once (clicks on
    controls inside a row are theirs).
27. The open AI note shows all its text.
28. Grids align to the top, the ad grid is 4 across (8 cards, two rows), state names are chips above their cards,
    the phone frame column is 360px.
29. Alpha tokens composite over the surface before measuring; surfaces show no ratio.
30. Theme and width stay in the address; unbuilt lines open the placeholder without a failed import.

## Open (left on purpose, with the reason)

- Fonts are not self hosted yet: downloading the Geist files was not approved in this pass. The `@font-face` rules
  are written in `tokens.css`, waiting for the files and `OFL.txt`.
- Off-grid spacing (6px paddings, 2px gaps) was not swept file by file; radii, weights and the gutter were.
- Tiles with a goal and an attribution line run about 145px, over the 96 to 112 target; tiles without them are
  about 104px.
- Toasts stay above modal layers in z-order so an Undo is always reachable; they move position instead.
- Google Ads is still read per compare window (cached 6 hours for closed windows) because the compare must be the
  platform's own spend.
- The orders list cannot prove it adds up to the metric (the platform filter differs from credited sales); the
  `capped` flag is an estimate from touch counts.
- The change log echo fold needs the Meta row and the app row to share `summary` text; not checked against real rows.
- Ad thumbnails, video, landing page and status wait on the `/api/ad-creatives` read.

## Next

- Build the first real pages (Home, Store, Meta) on the interfaces in README.md and add them to `BUILT`.
- Self host the fonts.
- Check the echo fold and the orders total against real rows on a read only session.
