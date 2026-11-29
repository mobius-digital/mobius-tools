# v6 status

## 2026-11-29: Batch 1 integrated (Home, Ads, metric panel, Reports, foundation)

Built and opening in the app: Home (`home/index` is in `router.js` BUILT), Ads (Meta, Google, TikTok, Amazon tabs),
the shared metric panel (loaded once by `app.js`; every page and every `?panel=<key>` link opens it; Home tiles open
it, an hour on Home's chart keeps Home's hour view), Reports (weekly, monthly, sale recaps). Walked on real data, read
only, on one brand for Yesterday (Nov 28): Home tile, metric panel, Back closes it; Home, Ads tabs, ad row, ad detail
with its thumbnail; Reports week and month; theme toggle (profile menu, saved per person, Light, Dark, System); tiles
resize, remove, add, Done, reload keeps the layout, Reset; column picker and a saved view; breakdown to ad set
(address `?by=adset`); compare last year; block share menu, Download PNG and Download PDF both saved files. No page
errors and no request other than GET in any walk. Copy as image was not tried headless.

Shared changes made in this pass:
- Router: `home/index` in BUILT (the ads tabs and reports were already there).
- Metrics layer (`metrics.js`): Home's sums moved in (`dayHours`, `hoursArray`, `runningMer`, `sameHours`,
  `sameHoursChange`, `sourceRows` with `outside`, `monthPace`, `paceScale`, `rebaseMer`, `lastPoint`, `cumulative`,
  `compareDay`, `foldChanges`, `adsDecision`, `goalStatus`, `liveSource`, `connected`; homedata.js re-exports them).
  Today's compare is the same completed hours (`sameHoursCompare`): store sales, ad spend and Store MER carry it
  (`compare.sameHours`); orders, AOV and new customers say `compareNote` "Same hours: not read by the hour yet".
  `todayByHour` gives the running MER per hour and, with `{ yesterday: true }`, yesterday's hours. Meta daily ROAS and
  cost per sale divide by sales campaign spend from `series[].camps` (`salesSpendByDay`); with lead campaigns and no
  split the day line is not drawn and `seriesNote` says why. `metaDaily` (series with camps, sales spend by day, prev,
  purchases compare) and `adCreatives` (thumbnails) moved in from the Ads page. `adsTable` compares last year (or a
  week back) with a second read matched by id, never the previous period, and the total row carries spend,
  purchases, cost per sale, ROAS and sales compares. `ads()` says whether its read answered (`list.state`) and
  `adsState()` answers `{ rows, state, stateNote }`. `runningEstimate` feeds the Running total estimate line. Ad spend
  has a one day series.
- Compare: a new "A week back" choice (`week`; on Today "Same hours last week"), in the shell, the metric panel and
  the Ads pages.
- Sample world (`data.js sampleAnswer`): the fixture week answers any window. Days inside the week keep their numbers,
  other days take the week's days in turn, today takes the live hourly read, totals are the sum of the days. Store
  sales today equal the sum of the hours (test in tests/home.mjs). `hub-paid-meta.json` carries `series[].camps`.
- Kit: `bullet()` takes a status (under goal mutes the fill), caps near the goal and draws an overflow arrow;
  `miniBullet()` for table cells; `bulletScale`, `goalStatus`. `lineArea()` takes `extra` lines (the dotted estimate).
  Table compare cells are labeled ("prev" or "last year") in the column's format and the brand currency. The panel
  focuses its title on open (no ring on a mouse open). The hourly chart's goal and break-even names sit at the left
  end (the MER line ends on the right). An `edit` icon (the Reports Edit buttons use it).
- Shell: no "Compare:" or "Attribution:" prefix on the top bar pickers (they truncated at 1440); the rail column keeps
  its color down a long page.
- Pages, small: Home's hero compares the two days' store totals on a closed day (it compared Shopify's day with Triple
  Whale's hourly sum); Home top ads and Reports best ads show real thumbnails; ad names stay visible on a phone; Meta
  changes on the Ads page fold echoes and print the brand's time zone (they printed the viewer's); the metric panel's
  one day view is the hourly dot chart with the compare day's line and, for Store MER, the running MER.
- Tests: `tests/layer.mjs` added (sales spend by day, Meta ROAS by day, metaDaily, ads state, last year table compare,
  running MER, sample plan, bullet scale, running estimate, week compare). Every app file passes every test;
  `public.mjs` and `readonly.mjs` fail one check each on `mockups/a|b|c|d` only (excluding them needs Cole's yes).

Not connected yet (a quiet state on screen, never a number): outbound clicks (CTR outbound, cost per outbound click:
no field in hub/paid or hub/creative), landing page views, account payment and limit, rejected ads, Conversions API
match quality, Google bid strategy and impression share, Merchant Center, same hours compare for orders, AOV and new
customers, Email and SMS as its own live row, spend by type, new customers by platform, report opens, the previous
period by day on a frozen report, conversion and add to cart rate, open asks.

Open:
- The preview proxy cuts any app read over 60,000 characters (the MCP `locus_get` cap), so 7 day Meta reads on the
  big brands fail in the preview (Home's 7 day and month MER, month pace ad spend, the Ads 7 day chart on a one day
  window). The final screens use Yesterday on one brand; creative and activity reads were closed after their last
  whole row by the preview proxy (biggest or newest first), so Top ads and Changes show the top of the list. Check the
  7 day and month views on the live app before sign-off.
- The address is still `?panel=<key>`; stacked sheets (`sheet=metric:<id>`) are not built. Change lane shapes, before
  and after shading, a 7 day average past 31 days and weekly bars past 120 days are not built.
- Not built (should): sortable Comparison table, a day strip per breakdown row, the order path block, the model
  spread line, change and send pins on the hourly chart, the linked day strip crosshair, before and after on Changes
  (activity rows do not carry them).
- Data, not code: on one brand the store read's 7 day ad spend is far above the platforms' (MER about 24x for that
  window); on another, credited Meta orders match no campaign. Both need a look in the worker.
- Screenshot scripts in Git Bash need `MSYS_NO_PATHCONV=1`, or an argument like `#/brand/x` is rewritten to a Windows
  path (that, not the router, was the "one brand opens another" report).

## 2026-11-29: Ember Night foundation

- The approved look (mockup D) is the v6 shell and design system: tokens light and dark (system or the person's pick,
  saved per person, toggle in the profile menu), slim rail, pill top bar, phone chip and the one phone tab bar,
  Data only / Suggestions switch (default Data only). Cole's fixes folded in: no hero underline glow in light and a
  bright orange (never brown), dark glow down to .62, the hourly chart keeps the dots with a lighter last-week line and
  legend toggles for the MER and last-week lines plus a promo render (`#/design?promo=1`), one color per source
  (`--src-*`, never orange), small text 4.5:1 in both themes (tests/theme.mjs).
- New kit parts (kit/README.md): blocks with the share menu, hero number, delta chip, the Ember charts, the tile grid,
  saved table views and the phone scroll hint, breakdown and compare pickers in the address, share as image / PNG /
  PDF (the v5 export, ported), the metric panel shell. `#/design` opens with the Ember kit section.
- Router: page state rides after `?` in the hash and survives; a change there fires `lx:query` and does not redraw.
- Tests: `kit.mjs` and `theme.mjs` added. `public.mjs` and `readonly.mjs` still fail on the old `mockups/a|b|c` files
  (product name and network calls in throwaway prototypes); the app files pass. Excluding mockups/ from those scans
  needs Cole's yes (it changes a safety test).
- Screens: screens/v6/batch1/ in the rebuild folder.

## 2026-11-29: metric panel, review fixes (pages/metric)

- Fixed: a part click or a second open no longer blanks the panel (one state holder; a closing panel clears only its
  own state; one run counter across panels; range and model listeners registered once). The "Ads now off or not
  matched" row is now "Not matched $X (N% of credited sales)", warns with a Why over 2%, and "adds up" shows only when
  the named rows land on the total alone. Ratio goal text names both numbers ("64.54x against a 2.50x goal (+62.04)")
  with a check-the-data hint past 3x. The bullet is capped near the goal or break-even with an overflow arrow, and has
  the break-even tick (store MER, the sale plan's hold line). Today: the header says the same hours are not read yet,
  and store MER draws its two parts by hour. Ratio compare outlines are built from the parts when the layer has them,
  else one line says the day by day compare is not read yet. Day bands 0 / 1-7 / 8-30 / 31-90 / 90+ with a line when
  over a quarter clicked 28+ days before. Retry on every error, Read again when stale, a Set a goal link, a Chart /
  Table toggle on bars and hourly charts, the change lane hidden when the log errors, a thin-sample chip (under 50 new
  customers). Look: ember gradient lead number with small cents, warm top edge and glow, D's mini bars, change bars
  colored per row, waterfall total bar and 3px steps, one minus glyph, no -$0, rounding-aware tolerance, the tab
  underline slides, a redraw keeps the dimmed view (no skeleton), no focus ring on a mouse open. Phone: value, chip
  and was on one line, the formula on one scrolling line, compact control chips in one row, sticky name column with
  ROAS and cost per sale next to it, SVGs drawn at the view's width.
- Still to build (must): the `sheet=metric:<id>` address grammar with stacked sheets (the panel still writes
  `?panel=` and a part click replaces the panel; settle this before the app.js import lands); change-lane shapes by
  type, the 3-day before/after shading on click and the change sheet; a 7-day average line past 31 days and weekly
  bars past 120 (ratios need weekly parts, not a sum of daily ratios).
- Still to build (should): a sortable Comparison table with click-a-row narrowing and before/after averages per
  change; a day strip per breakdown row; the order path block (block 11, from an order row); the model-spread line
  under the controls ("ROAS runs 2.1x to 2.9x across models"); the running MER by hour and same hours yesterday in
  metrics.js (todayByHour), then a compare line on the hourly charts; a day by day compareSeries for store ratios and
  for platform ratios whose prev block matches (metrics.js), so every compare draws outlines.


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

## Home, round 5 (review fixes)

Done: the running MER line is rebased so it ends on the day's Store MER (test in tests/home.mjs), or says it is
Triple Whale's own hourly MER and prints the value at Now; today names one source (Triple Whale live) in the chip,
the sub line, the chart and the panel; the hero follows the compare picker (same hours yesterday on today) and the
last-week line stays as Cole asked; tiles show a same hours change with words and an hourly line for store sales,
ad spend and Store MER; month pace scales past its plan ("Plan reached", "+$X over plan"); under goal is a word and
a muted fill on the MER bullet and every ROAS cell (small bullet with the goal tick); Store MER by day always draws
the last 7 days plus today; Sources has Platform says, inline share bars, rows that open the platform's Ads page,
and Amazon kept out of the remainder (store sales are website only); Changes folds echoes within 2 minutes and drops
"Pending Process"; not-connected states are one quiet line with Connect; By hour / Running total toggle; a click (or
Enter) on an hour opens the panel on that hour; "No break-even set" when there is none; layout follows the width
live; 44px hit areas on a phone.

Still open on Home:
- Same hours compare for orders, AOV, new customers, new customer MER and CAC: the live hourly read carries sales and
  spend only. Needs orders and new customers by hour in metrics.js (todayByHour) or the worker.
- Running total has no estimate line (lineArea draws one series and one compare).
- No change or send pins on the hourly chart and no linked day-strip crosshair (IMP-02).
- Changes show no before and after: activity rows do not carry them.
- Top ads, Store MER for 7 days and month to date, and month pace ad spend are UNVERIFIED on real data: the preview
  proxy answers 502 on large reads (the MCP cuts the body), so the 7 day creative and Meta paid reads never loaded.
  Check against the live worker before sign-off.
- Sample mode fixtures ignore the window (hero today $9,800 vs Store MER block $90,500 for the same day): needs the
  sample reader in data.js to scale fixtures by window, then a test that sample store_sales today equals the hourly sum.
- router.js BUILT does not list home/index (screenshots add it at runtime).
