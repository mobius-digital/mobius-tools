# v7 parts: what to reuse when you rebuild a page

The design system is `profit/DESIGN.md` (locked 2026-12-05). This file says where each part lives in code, so every
page session builds from the same parts instead of drawing its own. Everything sits behind the v7 switch
(`html[data-look="v7"]`, `?v7=1`, look.js). v6 pages are untouched.

## Files

| File | What it holds |
|---|---|
| `v7-system.css` | 1. tokens (light and Charcoal dark; the v6 token names are mapped onto them, so pages not rebuilt yet already wear the colors, radii and shadows). 2. the shell (rail, chip bar, phone bar). 3. the parts below. 4. Home only. |
| `kit/v7.js` | the parts, as functions that return DOM nodes. No data reads, no writes. |
| `shell.js` | v7 only: rail labels as tooltips (`data-label`), the light / dark switch in the rail foot (`modeButton`), the Refresh chip that says "Updated 10:58 AM". |
| `pages/home/v7.js` | the first page built on all of it. Read it as the worked example. |
| `kit/v7-dom.js` | `h` and `ic`, the two DOM helpers the parts use, with no app state (so the kit sheet runs on its own). |
| `pages/kit/` | the kit sheet: every part in light and Charcoal side by side on a real data snapshot (`data.js`). In the app at `#/kit` (v7, owner), standalone at `kit.html`, published at https://claude.ai/artifact/HMLpRoBkdpszcaTFtBJy7H. Add any new shared part here first. |

## Rules that come with the parts

- Put the page in a root with class `l7`. Cards go in a column with `gap: var(--gap)` (24px, 16px on a phone).
- One main chart per full-width card. Never two charts side by side. Nothing squished.
- Surfaces nest one level: a card holds tiles or wells. Never a card inside a card.
- Every number says its window (`win` on `card` and `tile`), and every number is touchable (`onClick` opens
  `metricPop`).
- Color has four jobs only: ember (the AI card (`AI_NAME`), the best bar, the primary button), good, bad, and the platform marks.
- Say ROAS and MER. MER is online store sales over all ad spend; with Amazon or TikTok Shop counted in Brand settings (Sales channels that count in MER),
  say "MER incl. Amazon" and give no verdict.
- Attribution is Triple Whale (the picked model, `modelLabel(model.id)`); spend and delivery are each platform's own.
- The product name comes from `config.js` (`APP_NAME`, `AI_NAME`). tests/public.mjs fails on the bare word anywhere else.
- No em dashes, no exclamation marks, no Title Case, American English.

## The parts (`kit/v7.js`)

| Part | Use |
|---|---|
| `card({ title, win, sub, answer, how, ai, cls })` | The card: t3 title, the window pill, the sentence under the title (`sub`), a one-line answer, and the How it's calculated fold (`how`). Append the body. `ai: true` gives the ember rim and aura. |
| `tile({ label, value, fmt, text, win, sub, src, onClick, vs })` | A tile with a t4 number. `fmt` formats the value (it counts up once). `text` instead of value for words. `src` ('shopify', 'meta', 'tw', 'google', 'klaviyo', 'amazon', 'tts') adds the source badge (`srcBadge`, `SOURCES`). |
| `well(cls, ...kids)` | The sunk surface for a chart or a stack bar. Sunk is only for wells; buttons are flat. |
| `stateChip(tone, text)` | `'good'`, `'bad'` or null. Always words plus an icon, never color alone. |
| `btn(label, { kind, icon, onClick })` | Flat pill button: one fill, 1px border, press darkens and scales to .97. `kind: 'yes'` is the ember primary, `'ico'` is a 44px round icon button. |
| `fig(value, fmt)` | A display number, printed final from the first paint (never counts up from 0: a loading state must never read 0); lands once with a short rise. |
| `rise(el, i)` | The element rises once when it comes into view; adds `.in`, which grows bars and gauges inside. |
| `heroPanel({ kids, glass, chips })` | The glow panel (once per page): drifting ember lobes, grain, light or Charcoal recipe. |
| `glass({ switcher, value, ok, fill, ticks })` | The frosted glass pinned 8px outside the hero corner: one metric the person picks, with goal and break-even ticks. Under 1000px the page shows `.l7-gchips` instead. |
| `heroLine({ cur, prev, fmt, from, to, legend })` | This period against the last, scrub (pointer, finger, arrow keys) for a crosshair and the tooltip. |
| `paceLine({ days, run, plan, proj, goal, fmt, axis, legend, tip, from, to })` | A month on the hero: the running total so far, the even pace to the goal, where it lands, the goal line and a today marker; scrub for a crosshair. Plan > Pace. |
| `posNegBars({ points, axis, height, labelEvery, label })` | Bars above and below a zero line (a loss day goes red below it). Each bar is a button with a tooltip. Plan > Profit. |
| `barChart({ points, axis, legend, inWell, onPick, height, goal })` | Bars that brighten and never lift; others dim on hover; ember on the best with a flag; dashed outline for the period before (14 bars or fewer); quiet y-axis with 3 lines; touch scrub; a click pins the bar and calls `onPick`. `points[i].next` draws a dashed future bar. `goal: { value, label }` draws a dashed ink goal line (cost to win, a target) with its words at the right end (gallery #goalbars). `bestAt: i` marks bar i in ember (the bar the page talks about, e.g. day 90) instead of the tallest. |
| `stackBars({ series, points, axis, onPick, height, labelEvery, label })` | Columns split into parts by series (`series` = [{ id, label, color }], bottom first; `points[i].parts` = { id: number }): a channel and its parts, e.g. email inside store sales. Colored by series, never by rank, so no ember best bar; key above; same hover, scrub, focus and table view as `barChart`; without `onPick` the columns read only. |
| `groupBars({ series, points, axis, onPick, height, label })` | Grouped columns: one group per bucket, one bar per series side by side (`points[i].values` = { id: number }), so series compare inside a bucket, e.g. 2nd, 3rd and 4th orders by time since the order before (Customers > Value). Colored by series on one neutral ramp, key above, no ember best bar; same hover, scrub and focus as `barChart`. |
| `showTip(x, y, { t, v, s })` / `hideTip()` | The one chart tooltip, beside the point, instant. Use it for any custom chart. |
| `niceTop(v)` | A round axis top above the highest value. |
| `menu(anchor, { title, note, items })` | One popover pick list (`menuitemradio`, checked mark, `soon` pill). |
| `sheet7({ title, body, wide })` | Side panel on a desk, bottom sheet on a phone with a bending grabber, rubber band and flick to close. Escape and the scrim close it; focus goes back. |
| `metricPop({ title, value, win, rows, text, actions })` | The metric pop-up: the number, its window, its parts as rows, a plain read. |
| `cardLibrary({ groups, onAdd, onRemove, size })` | "Add a card": grouped (Store, Ads per platform, Customers, Email and SMS, Creative, Creators), searchable, small previews, `soon` items disabled, source badges, a Size choice (`CARD_SIZES`: tile, card, wide); `onAdd(id, size)`. |
| `metricPicker({ platforms, value, onPick, title })` | Pick a pinned tile's metric from any platform: search, platform chips, metrics of a platform that is not connected are disabled with "Connect X in Settings". |
| `aiCard({ moves, head, read, none })` | the AI card (`AI_NAME`): ember rim and aura, the ring mark (never a sparkle), "Suggested by the AI card (`AI_NAME`)" and what it read, the reason in numbers, the worth pill, Yes / Not now / Why, progress pips, a done state. Wire Yes and Not now to `pages/ads/act.js` `sayYes` / `sayNo` so every move goes through the Meta check and the decision log. Show worth only when the call carries a real number. |
| `chip(label, { on, icon, count, disabled, onClick, menu })` | Filter chip: flat, `on` is an ink fill, `menu` adds the chevron and `aria-haspopup`. |
| `seg({ items, value, onChange, label })` | Segmented control: sunk track, flat thumb. For two to four views of the same thing. |
| `tabs7({ items, value, onChange })` | Tabs with a sliding ink line, for sections of a page. |
| `table7({ cols, rows, total, sortKey, sortDir, onRow, density })` | The table (DESIGN 5d): real `<table>`, sortable headers, numbers right, sticky head and totals row, 44 or 32px rows, stacked rows on a phone (`keep` marks the columns a phone shows). Status cells carry an arrow and a word. A column with `shade: 'high'` or `'low'` (and `shadeBy`) is rank shaded with a key line above (DESIGN 5o). |
| `howFold7(how)` | The How it's calculated fold (DESIGN 5o). `card({ how })` adds it for you, last in the card. |
| `vsLine(now, before, opts)` | The change pill and "vs X the period before" (DESIGN 5o). `tile({ vs })` adds it under the number. Pass the read's own `change` (deltaPct) and `better` so tone follows the metric, and `compareWords(window)` for the words. |
| `shadeCell(text, level)`, `shadeKey({ low })` | A rank shaded cell and the key line; `table7` uses both. |
| `trendControl({ value, onChange, spans, grains })` | The over time window chips (DESIGN 5o); pair with `trendChoice`, `setTrend` and `trendWindow` from `window.js`. Math in `kit/habits.js`. |
| `lineChart(opts)` | `heroLine` inside a card: this period solid ember, the one before dashed, scrub for the tooltip. |
| `stackBar({ parts, fmt, label })` | One total split in parts, colored by channel (`--meta`, `--email`, `--direct`...), legend under it. |
| `donut({ parts, fmt, center })` | Share of a total, five slices or fewer, the total in the middle. |
| `funnel({ steps, fmt })` | Each step as a share of the first, the step rate under it, the biggest drop named in words. |
| `rankBars({ rows, best, onPick, label })` | Ranked rows for long names (products, pages, devices): name and sub, a bar in a well, the value and an optional chip; ember on the top row; hover dims the rest; `onPick(row, el)` makes rows buttons. The bar drops under the name on a phone. |
| `heatmap({ rows, cols, cells, fmt, tip, xTitle, yTitle, colLabel, key, keyTitle })` | Calm grey, busy ember 40%, peak ember, a dashed ring for no data, legend under it. Axis titles and `colLabel(c, i)` (return '' to skip a label). `key` = the four legend words (low, mid, high, gap) and `keyTitle` = what they measure ("Sales per send:"): use them, Calm/Busy/Peak alone tells nobody what was counted. Never scrolls sideways. |
| `cohortTable({ cohorts, cols, label, fmtSize, fmt, shadeFirst, tip })` | Customers grouped by first month, each later month shaded by its value. `fmt` formats a cell (default a share, `Math.round(v * 100) + '%'`; pass money for sales per customer), `shadeFirst` shades the first column too (from the lowest value up), `tip(cohort, i, v)` gives a hover line. |
| `comboBars({ sets, rows, onPick, label })` | Combinations, an UpSet chart (Customers > Channel overlap): which sets happen together when a Venn stops reading (over three, or any time the areas would be guessed). `sets` = [{ id, label, color }] as columns of dots; `rows` = [{ members, value, valueText, sub, tip }] biggest first, a dot per set joined by a line, a bar in a well, ember on the top row. `onPick(row, el)` makes rows buttons. Gallery #combo. Logo mode: every set has `logo` (an SVG string, icons.js `sourceLogo`), then each row leads with the logos joined by "+" and `row.name`, no dot matrix (gallery #combologo). `row.hl` picks which bars are ember (else the top row). |
| `stepChart({ points, fmt, axis, label, from, to })` | A value that changes in jumps (budgets, prices). |
| `histogram({ values, bins, fmt, unit, label, height })` | How values spread (order sizes, cost per sale), built on `barChart`. |
| `spark({ points, fmt, label })` | The one small chart a tile may hold. |
| `stateBox({ kind, title, text, action, onAction })` | The states (DESIGN 5e): `empty`, `filtered`, `error` (with Retry), `noaccess`. |
| `skeleton7(shape)` / `loading7(host, promise, draw, shape)` | Loading shaped like the card (`bars`, `tiles`, `rows`, `line`), shown only after 300ms. |
| `staleTag()` / `relTime(when)` | staleTag prints nothing: the top-bar Refresh is the only freshness control. relTime is "14 min ago" for lists of events. |
| `toast7({ text, undo, ms })` | From the bottom edge, `role=status`, 4s or more, paused on hover, swipe away, Undo. Never for an error that needs action. |
| `rangePicker(anchor, { value, today, first, compare, onPick, inline, months })` | The date range picker: presets (`PRESETS`: Today, Yesterday, Last 7 days, Last 30 days, Month to date, Last month, Custom), a two-month calendar (Monday first, future days off, arrows and PageUp/PageDown), summary with the compare period, Cancel / Apply. A bottom sheet with one month on a phone. `inline: true` returns the body. `presetRange(id, today)` and `fmtRange` are exported. |
| `RANGES` / `dateMenu(anchor, opts)` / `customRange(opts)` | Kept names; both open `rangePicker`. |
| `treeTable7({ cols, rows, total, sortKey, sortDir, open, onToggle, onRow, kids, caption, density, empty })` -> `{ el, redraw, opened }` | Parents and children in one table (campaigns > ad sets > ads). `name: true` marks the tree column, `ctl: true` a switch column. A disclosure button opens a parent (aria-expanded), the info button calls `onRow`; a leaf row calls `onRow`. ArrowRight / ArrowLeft / Enter; each level sorts inside its parent; depth shades the row. Stacks on a phone: the name on its own line, the `keep` numbers under it. Gallery: Tree table and search. |
| `search7({ value, label, placeholder, onInput })` -> `{ el, input, set }` | Search by name: 150ms debounce, Escape clears, a clear button. Pair it with filters in the address (`history.replaceState`). |
| `.l7-krow` (CSS) | One row of KPI tiles that fit their numbers (auto-fit, 168px minimum), never a full-width band; two a row on a phone, an odd last tile spans. A narrow tile shows the short source name. |
| `select7({ value, options, onChange, label, disabled, id })` | Our dropdown instead of a native select: button trigger, listbox popover from the trigger, arrows, Home/End, Enter/Space, Esc, Tab, typeahead. |
| `openPop(anchor, el, { onClose, width })` / `closePop()` | The one shared popover: grows from its anchor, closes on outside press, Escape and resize. |
| `field({ label, type, value, hint, options, disabled, why, validate })` | A form field (DESIGN 5f): label above, hint, error under it with `role=alert`, checked when the field is left, `select` uses `select7`, `date` opens the calendar, `number` takes typing and arrow keys (no wheel, no drag), disabled says why. 16px on a phone. |
| `adSetRow({ set, ads, more })` | The ad set first (DESIGN, ad set rule): `set` = { name, sub, state {tone, text}, stats [{label, src, value, tone}], call (a node: the suggested move, its own line), note, onClick } as the scorecard; `ads` = [{ name, thumb, video, tag, share (0 to 1 of the set's spend), stats [{label, value}], call (a node), onClick }] as 4:5 picture cards; `more` = { text, onClick }. A value may be a node (use `.l7-gc` with a `.l7-sr` word for a goal cell with an arrow). One column under 900px; ads scroll sideways on a phone. Stack rows in `.l7-rows`; put two cards side by side with `.l7-pair`. |
| `statGrid(items)` | The figures for one object inside a sheet: `items` = [{ label, value (string or node), src (a source key for srcBadge), sub (a second line, e.g. what the other source claims) }] as a `dl.l7-sgrid`, two columns. Use `.l7-gc` cells for goal colors. Gallery #statgrid. |
| `pageAsk({ q, src })` | A page's one question (DESIGN 5i) in bold; `src` = badge nodes after it. The old `a` explainer line is no longer drawn (audit 12-05: it was the build brief printed on the page). Not a card. Gallery #adwall. |
| `adTile({ ad, state, stats, set, onOpen, play })` | One ad as a picture card: `ad` = { name, thumb, mediaType 'video'\|'image'\|'carousel' } (4:5 picture, never stretched; no picture says it loads from Meta); `state` = { tone, text } in words; `stats` = up to 3 [{ label, value (string or node) }]; `set` = { name, share 0 to 1 } (the ad set first: which set, how much of it this ad carries, as a bar and words); `play(ad, done)` returns a playing frame (kit/admedia.js videoPlayer) so a video plays in place from its play mark; the whole card calls `onOpen(ad)`. Gallery #adwall. |
| `adWall(tiles, { label })` | `adTile`s in a grid of as many 200px cards as fit (two on a phone), `role=list`. Show whole rows first (columns x 2) and a Show all button. Gallery #adwall. |
| `withTable(chart, { cols, rows, total })` | The Chart / Table switch every chart carries (DESIGN 5g). The table is a compact `table7`, built only when asked for, never clipped in a nested scroll. Inside a card the switch docks itself into the card head (right side); do not move it by hand. |
| `sankey({ left, right, links, pick, onPick, onPickRight, tip, nodeTip, quiet, narrow })` (kit/sankey.js) | Two-column flow chart: where people started on the left, where they went next on the right, band thickness = people. One accent: the picked left node and its bands are ember, the rest ink at a low mix. Labels are HTML chips beside the nodes (never stretched with the SVG). Nodes size to the larger of their count and their bands, so overlapping carts never overflow. Give it a Chart / Table switch. |
| `splitRows([{ title, parts, fmt }])` | Several splits as titled rows in ONE card (new vs returning, where it sold), so no card holds just two numbers (DESIGN 5i). |
| `channelLines({ series, labels, fmt, axis })` | One line per channel (Meta, Google, Email, Amazon `--amz`, TikTok Shop `--tts`), one y-axis, a legend, one crosshair naming every channel. |
| `STATES` / `stateParam()` / `byState(draw, states)` | `?state=empty` (filtered, loading, stale, error, noaccess) in the address makes a card show that state, for review. |

Charts grow on their own the first time they come into view (`barChart` and `glass` call `rise` on themselves), so a
card never needs `rise` for its bars to appear. Floating parts (tooltip, menu, sheet, toast) take the mode of the pane
they were opened from, so a Charcoal card inside a light page opens Charcoal pop-ups.

## Tokens you will want

`--t1..--t6` (12, 14, 18, 28, 44, clamp 64 to 104), `--r1` 32 card / `--r2` 20 tile / `--r3` 12 inner / `--pill`,
`--sh-card`, `--sh-tile`, `--sh-sunk`, `--ease-out`, `--ease-slide`, `--spring` (no overshoot), `--d-press` 100ms,
`--d-fast` 180ms / `--d-fast-out` 126ms, `--d-sheet` 260ms / `--d-sheet-out` 182ms, `--d-grow` 900ms. Colors: `--ink`,
`--ink-2`, `--muted`, `--surface`, `--surface-b`, `--tile-a/b`, `--sunk`, `--ember`, `--ember-hi`, `--ember-lo`, `--good`,
`--bad`, platform marks `--meta`, `--google`, `--email`, `--direct` (slate), `--amz` (gold), `--tts` (pink).

## Modes

Light and Charcoal follow the system until the person presses the sun / moon in the rail foot (theme.js setting
`theme`, first paint `lx6_theme`, mirrored under `pf_theme`). One element can carry a mode of its own with `.l7-light` or
`.l7-dark` (the kit sheet does this). Any token built from other tokens (the `--sh-*` shadows) is declared again on
those classes, because a `var()` inside a custom property resolves where it is declared. A new composite token needs the
same.

## Motion (crisp)

Press = scale(.97) in 100ms (rows .985). Hover brightens, never lifts. Menus and pop-ups grow from their trigger from
.95, 180ms in and 126ms out; sheets 260 / 182. Cards are visible in their first paint; only bars and gauges grow in, once.
Reduced motion keeps press as a tint and lands numbers final; reduced transparency makes the glass solid; the glass never
tilts.

## Frame pass (audit 2026-12-05): what every page gets without asking
- The Chart / Table switch docks into its card's head row. One per head (the card's first chart).
- A card's window pill hides when it repeats the top bar's date chip (shell writes `<html data-page-win>`) or a pill already shown higher on the page. Pass `win` only when a card covers other dates.
- Charts paint at full size from the first frame. Only a chart on screen when drawn grows in (`.arm` then `.in`).
- x labels thin themselves to the width (`fitLabels`); the last label always shows.
- Tiles: label, number, sub line top-aligned; labels in one row share one height. A tile inside a card is drawn flat (a hairline stat), never a box in a box. Hero tiles excepted.
- Source badges on a phone show the short name (TW, Meta, Shopify), never a bare dot.
- An ad with no picture shows its own words on a toned panel (`.l7-nopic`).
- Text blocks that sit straight in a card (`p`, footnotes) take the card head's 12px inset.
- Table captions are for screen readers only; the card title says what the table is.
- Send a note lives in the rail foot, the profile menu and the top of the phone More sheet; never floating.
