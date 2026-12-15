# Locus design system (v7)

Locked 2026-12-05. Replaces the old blue and Inter system. Every Locus screen follows this page.
If a request breaks a rule here, say so before building it (Prompt Book, play 5).

Written from three Construct library designs, picked from three different tastes:

| Source | Taste it carries | What Locus takes from it |
|---|---|---|
| **Ember** (`ember`, app) | dark one light, light as data | The hero glow panel, the frosted card over its corner, chunky radii, the dark ground |
| **Plotline** (`plotline`, app) | object in light, one hot colour | Light mode: white cards on a calm ground, one warm glow, one accent that mixes every tint |
| **Rota** (`rota`, website) | product is hero, one hot colour | The data board: heat steps, figures that count and roll, dark mode as its own scene |

Every rule below ends with its source in brackets. **[Locus]** means it is Locus's own identity, kept on purpose
(ember orange, Bricolage + Onest, the rail, the chips), or one of Cole's standing rules.

The reference build is the v7 Home mock (link in the hand-over note). The tokens in section 2 and 3 are the
exact values to paste.

---

## 1. Faces and scale

- **Bricolage Grotesque** (600 to 800) for display: page titles, card titles, every big number. **[Locus]**
- **Onest** (400 to 600) for everything else: labels, body, chips, table cells. **[Locus]**
- One face carries the figures, and it is the display face, set big with the unit small and light beside it
  (`$87,910`, `3.62` + `x` at 55%). **[Ember: "€8,214" 31/600 with ".60" at 17/600 and 62% opacity]**
- Every figure is tabular (`font-variant-numeric: tabular-nums`) so columns and rolling digits never jump. **[Rota: "Figures always tabular"]**
- Tracking: display tightens as it grows: -0.01em at 18, -0.02em at 28, -0.03em at 44, -0.045em at hero.
  Line height 1.0 on numbers, 1.45 on body. **[Rota: headline -0.055em, line-height 0.98]**
- White text in dark mode is one weight heavier than the same text on light (500 not 400). **[Ember, dark-one-light]**

**Six sizes, no others:** **[Locus, with Plotline's "one loud title, everything else quiet"]**

| Token | Size | Face / weight | Job |
|---|---|---|---|
| `--t1` | 12px | Onest 500 | labels, axis, meta, chip sub-text |
| `--t2` | 14px | Onest 400/500 | body, table cells, chips |
| `--t3` | 18px | Bricolage 700 | card titles, tile figures |
| `--t4` | 28px | Bricolage 700 | secondary numbers (MER, ROAS tiles) |
| `--t5` | 44px | Bricolage 800 | page title, the one big number of a card |
| `--t6` | `clamp(64px, 7vw, 104px)` | Bricolage 800 | the hero number, once per page |

Phone (under 600px): `--t5` 34px, `--t6` `clamp(52px, 15vw, 72px)`. Never below 12px. **[Rota: phone is recomposed, not shrunk]**

## 2. Colour: one job per token

Ember orange is the only warm colour in Charcoal and the only saturated colour in Light. It goes on few,
large things: the hero glow, the primary action, Locus AI, the best bar of a chart. Never on small icons,
never a status, never a tint over a whole page. **[Plotline + Rota, one-hot: "The accent goes on few, large things"] [Locus: Cole 11-24]**

Every tint of ember is mixed from the one value with `color-mix(in oklab, var(--ember) N%, <ground>)`,
never a second hand-picked orange. **[Plotline: "Derive every tint from one accent with color-mix"]**

### Shared (both modes)

| Token | Value | One job |
|---|---|---|
| `--ember` | `#F26411` | the brand: primary action, Locus AI, hero glow core, best bar **[Locus]** |
| `--ember-hi` | `#FF8A3D` | top of an ember gradient (bar tops, button highlight) |
| `--ember-lo` | `#E2540A` | bottom of an ember gradient, pressed primary |
| `--on-ember` | `#1A0D04` | text on an ember fill (contrast 6.9:1) |
| `--meta` `--google` `--tiktok` `--tts` `--email` `--amazon` `--direct` | `#2563EB` `#0D9488` `#111827`/`#E5E7EB` `#DB2777` `#7C3AED` `#CA8A04` `#64748B` | data series only, never chrome. Amazon is gold, not orange (ember owns orange); Direct is slate, not green (green owns goal state). Run dataviz `validate_palette.js` on these in both modes before a page ships. **[Locus; dataviz: status colors are reserved]** |

### Light (the "Light" route) **[Plotline: soft white ground, white cards, one warm glow]**

| Token | Value | One job |
|---|---|---|
| `--ground` | `#FBF9F6` to `#F2EFEB` (top to bottom) | the page |
| `--surface` | `#FFFFFF` | cards |
| `--tile` | `#FAF8F5` | a block inside a card |
| `--sunk` | `#F1EEEA` | wells, bar tracks, input fields |
| `--ink` | `#1B1A1A` | names, numbers, titles |
| `--ink-2` | `#474443` | body sentences |
| `--muted` | `#6B6765` | labels, axis (4.9:1 on white) |
| `--line` | `rgba(30,25,20,.10)` | hairlines, table rules |
| `--good` / `--good-bg` | `#1A6B3D` / `rgba(46,129,80,.12)` | above goal, up (only on the signed figure; 4.9:1 on its tint) |
| `--bad` / `--bad-bg` | `#B83A2B` / `rgba(188,68,52,.10)` | under goal, down |
| `--glow-ground` | `#FFF6EF` | the light hero panel's pale base |

### Dark (the "Charcoal" route) **[Ember: one point of light on a deep ground] [Rota: dark is its own scene]**

Cool grey-black that keeps a blue hue, so ember reads as the only warm thing on screen.

| Token | Value | One job |
|---|---|---|
| `--ground` | `#101216` to `#0A0C0F` | the page |
| `--surface` | `#1A1D23` to `#14161B` (top to bottom) | cards |
| `--tile` | `#252931` to `#1C1F26` | a block inside a card |
| `--sunk` | `#0C0E12` | wells, bar tracks, inputs |
| `--ink` | `#F2F4F8` | names, numbers, titles |
| `--ink-2` | `#C3C8D2` | body sentences |
| `--muted` | `#9097A5` | labels, axis (6.1:1 on surface) |
| `--line` | `rgba(220,230,255,.09)` | hairlines |
| `--good` / `--good-bg` | `#5FD9A0` / `rgba(95,217,160,.14)` | above goal, up |
| `--bad` / `--bad-bg` | `#FF9482` / `rgba(255,120,95,.16)` | under goal, down |
| `--glow-ground` | `#0A0C10` | the dark hero panel's smoke corner |

In Charcoal the ember stays at full strength and the surfaces drop, so the hot things glow. **[Ember + Rota: "keeps the hot colour at full strength, lowers the surfaces"]**
The Locus AI card follows the mode like every card; it is marked by its ember ring and name, never by a different ground. (Cole 12-05: a light card in dark mode read as strange.) **[Locus]**

Heat and steps (calendars, heatmaps, funnel steps) use three steps plus grey: grey = calm, ember 40% mix = busy,
ember = peak. A gap or missing data is a dashed ring, never a fourth colour. **[Rota: heat palette from one prop]**

The mode is chosen per person (`pf_theme`: `light` or `dark`), switched in the rail foot. With nothing saved,
follow `prefers-color-scheme`. **[Locus]**

## 3. Radii: four, nested

| Token | Value | Used on |
|---|---|---|
| `--r1` | 32px | cards, the hero panel, sheets (top corners) |
| `--r2` | 20px | tiles inside a card (card padding 12px, so 32 - 12 = 20) |
| `--r3` | 12px | parts inside a tile: wells, thumbnails (tile padding 8px, 20 - 8 = 12). Chart bars are the exception: 4px tops, square base (5g) |
| `--pill` | 999px | chips, state pills, buttons, the rail's active marker |

Inner radius = outer radius minus the padding between them, so every corner is concentric. **[Ember: panel 46, glass card 24, tiles 42, icon wells 17: chunky and nested] [Locus: the 32/20/12 ladder from the routes mock]**
Phone: `--r1` 28px, the rest unchanged.

## 4. Surfaces, depth and the one light

- **One light, top left, on cards and tiles only.** Cards and tiles carry a 1px inset highlight on the top-left edge.
  Controls (buttons, chips, segmented controls) are flat: no bevel, no inset edges. **[Locus: Cole 12-05, "trying too hard"]** **[Ember: frosted card with a brighter top edge; Plotline: one glow at the top only]**
- **Three depth levels, one shadow each.** No other shadows exist.
  - `--sh-card` (cards): `inset 1px 1px 0 var(--hl), inset -1px -1px 0 var(--lo), 2px 3px 6px var(--shade-s), 16px 26px 52px -20px var(--shade)`
  - `--sh-tile` (tiles only, never a control): `inset 1px 1px 0 var(--hl2), inset -1px -1px 0 var(--lo), 1px 2px 3px var(--shade-s), 8px 12px 24px -12px var(--shade)`
  - `--sh-sunk` (wells, tracks): `inset 2px 2px 5px var(--sunk-sh), inset -1px -1px 0 var(--sunk-hl)`
  - Hover brightens the surface or reveals detail. Nothing moves up, no `-up` shadow. **[Construct components taste: "Hover: light and material, never a lift"]**
  - Light values: `--hl #FFFFFF`, `--lo rgba(60,50,40,.05)`, `--shade rgba(50,40,32,.20)`, `--shade-s rgba(50,40,32,.07)`.
    Charcoal values: `--hl rgba(220,230,255,.10)`, `--lo rgba(0,0,0,.5)`, `--shade rgba(0,0,0,.6)`, `--shade-s rgba(0,0,0,.3)`.
- **Cards are not all the same.** A page has at most three kinds: the hero glow panel (once), cards, and tiles inside
  cards. A card never sits inside a card. **[Rota: cards and a lighter ghost tab; review rule: no cards inside cards]**
- **The hero glow panel (the signature).** Once per page, on the page's main number. A flat fill of the glow
  ground with five soft radial lobes drifting on their own clocks (7.5 to 15s, ease in-out, back and forth),
  drawn in CSS gradients, with 3% film grain (SVG fractal noise, overlay) so it never bands.
  - Charcoal: smoke `#0A0C10` holds the top left so the white number reads; ember burns on the right;
    a pale lobe (`#FFD884` mixed from ember) gives the hottest point. **[Ember: deep, pale, hot, cream, smoke lobes]**
  - Light: pale `--glow-ground` base, a peach wash (ember 62% into `#FFD9C4`), a rose ball (ember 34% into `#F9DFE3`),
    the ember core as a rotated ellipse, a cream corner keeping the top left calm for dark ink. **[Plotline: the glow]**
  - A frosted glass card may float over one corner of the panel (8px outside its edge), holding one secondary figure:
    a blurred copy of the glow behind it, a white 27% to 10% gradient, a 1px rim with a brighter top edge. **[Ember: the glass]**
  - Only glass on the page. Glass never sits on glass, never on plain content, never tilts with the pointer. On tablet and phone the glass chips are solid tiles on the glow. **[Ember; review rule; Construct slop guide: tilted cards, glass everywhere]**
- **Ember bars glow.** The best bar of a chart is a vertical ember gradient (`--ember-hi` to `--ember-lo`) with a
  soft ember shadow under it (`0 8px 24px -8px` ember 50%). Other bars are neutral. **[Locus "Ember" mock, which Cole liked; Ember: "Keep the hot colour at full strength"]**

## 5. Layout

- **The rail**: open by default, 240px, left, with labels in small-caps groups (Numbers, Work, Agency); a line
  with pages gets a chevron that opens them in place (one open at a time). The fold button (remembered per person)
  turns it into the 72px icon rail (24px line icons, 1.5px stroke, a pill marker behind the active one), where
  hovering or focusing an icon opens a flyout card with its pages. The mode switch, bell and person sit in its
  foot. On phones it becomes a bottom bar of 5 plus More, grouped the same way. **[Locus: Menu v2, 12-09]**
- **The breadcrumb**: Area > Page in the top bar after the brand chip, the area clickable; only where the area has
  pages. **[Locus: Menu v2]**
- **The chip bar**: one row at the top: brand chip, date chip, compare chip, then Updated, Share, the person.
  Chips are flat pills: one fill, a 1px border. **[Locus: Cole 12-05]**
- **The grid**: 12 columns, 24px gaps, page max 1440px, 32px side margins (16px on phones).
- **One main chart per full-width row.** Never two main charts side by side; pages scroll. **[Locus: Cole 11-24]**
- Rhythm: only main charts take a full row. Secondary cards (What a new customer is worth, the library's small cards) pair two across on desktop, so the page does not read as one stack of equal bars. **[Construct review: rhythm; Rota: mixed card widths]**
- Fewer than four left edges per screen; tight groups (8 to 12px) and generous breaks (32 to 48px). **[Construct review rubric]**
- **The phone is recomposed, not shrunk**: hero number first at full width, tiles go two across, charts keep their
  height and scroll sideways if they must. **[Rota: "Recomposed, not shrunk"]**

## 5b. Charts and controls (Cole's Home review, 2026-12-05)

- Every chart is hoverable and scrubbable: a crosshair, a dot on the point, one shared tooltip beside it, instant, drag to scrub on touch. **[Locus: chart-hover rule; Ember: "follows the finger"]**
- Bars never lift on hover. Hover brightens the bar and dims the rest a step; click pins the detail (popover on desktop, bottom sheet on phone). **[Locus: Cole 12-05]**
- Every chart has a quiet y-axis: 3 gridlines with short labels ($5K, $10K). **[Locus: Cole 12-05]**
- The bucket follows the range: up to 30 days = day bars, 90 days or a custom range over 60 days = weeks, over a year = months; the title says which ("Sales by week"). **[Locus]**
- Bars share one look: neutral gradient with a light top edge, ember only on the best one. **[Locus "Ember" mock]**
- Buttons are flat: one fill, a 1px border (ink 13%), no bevel and no inset look. On press they darken a step and scale to .97. The primary button is the ember gradient (`--ember-hi` to `--ember-lo`) with an `--ember-lo` border and a soft ember glow, flat shape, no bevel. **[Locus: Cole 12-10 and 12-15]** **[Locus: Cole 12-05, kit notes]**
- Floating parts (tooltips, hover cards, menus, popovers, the dropdown list, the date picker) share ONE even shadow: `0 8px 24px` at low alpha (`--shade-s` in light, black 45% in Charcoal), no x offset, plus a 1px border. Never an offset shadow to the right and bottom. **[Locus: Cole 12-05]**
- The chip bar carries Attribution (Triple Whale default, Platform, Locus later) and Store scope (Online store default, + Amazon, + TikTok Shop), and "Edit home" (drag, hide, saved per person). **[Locus: MER = online store rule]**
- The hero glass holds one metric the person picks (MER default, new customer MER, Blended ROAS, cost per new customer). On tablet and phone the glass becomes a row of glass chips inside the panel, under the number. **[Ember: the glass; Locus]**

## 5c. Locus AI, color, and what Home holds (Cole, 2026-12-05)

**Locus AI has its own component, the same everywhere AI speaks.** It must be the second thing you notice after the hero.
- An ember edge: a 1.5px ember gradient rim (`--ember-hi` to `--ember-lo`) with a soft ember aura behind the card, the only card on a page with a colored edge. **[Ember: the glow is the brand; Locus: Cole 11-24 "AI button in orange"]**
- A label that says what it is: "Suggested by Locus AI" plus what it read ("Read 14 days of Meta and Triple Whale"), never just "Locus AI".
- Every suggestion shows its reason in numbers, what it is worth, and Yes / Not now / Why. Nothing changes without a Yes.
- Never a sparkle. **[Construct review scan]**

**Flat vs sunk has one meaning.** A flat fill with a 1px border = you can press it. Sunk (`--sh-sunk`) = a well that holds data (bar tracks, chart wells) and a disabled field. Enabled fields (text, number, dropdown, date) are one flat look: surface fill, 1px border. A button never looks sunk; a well never looks pressable. **[Locus routes mock; kit notes, Cole 12-05]**

**Color has four jobs and nothing else gets color.** **[Plotline + Rota one-hot; Locus: "color must never pull attention from the numbers"]**
1. Ember = the brand: the hero glow, the primary action, Locus AI, the best bar.
2. Green / red = goal state only, on a signed figure or a state pill (above / under goal, up / down).
3. Channel colors = data series only (Meta, Google, Email...), so a line or bar says which channel it is.
4. Everything else is neutral ink on neutral surfaces, so the numbers lead.
A card that looks gray is correct when it holds no goal state, no AI and no series; give it life with depth and charts, not with color.

**Everything with a number is touchable.** Hover shows the detail; click opens the metric pop-up or the page behind it (a channel row opens that channel, a glass chip opens its metric). Nothing that looks like data is dead. **[Locus: Cole 12-05]**

**Home is a summary you curate; the card library is where everything lives.** **[Locus: Cole 12-05, modelled on Triple Whale's summary]**
- Home ships with a default set (the main card, Locus AI, Sales by channel, New customer value).
- **Home's main card (Cole, 2026-12-10)** replaced the hero line, Sales by day and Today so far, which said the same thing three times. One ember card: four numbers side by side (Store sales, Ad spend, MER, Cost per new customer, each with its change pill and vs line; new customers sit in the cost tile's sub line), 2 x 2 on a phone. Under them one chart for the picked dates: pointing at a day shows all four numbers for that day in the one shared tooltip, and pressing a number switches what the chart draws, pressing the charted number again opens its panel (store sales bars by default, saved on this device in `home7:chart`; spend bars, MER and cost per new customer as lines with the goal dashed). Store sales keeps the period before as slim gray columns. The over time chips (5o) stay. On the Today window the chart is hour by hour (`metrics.todayByHour`); cost per new customer has no hourly chart because new customers are not read by the hour. MER and cost per new customer by day come from the same day series as the tiles (`homedata.js dayRows`, `bucketRows`): a missing part is a gap, never $0, and a week or month is sum over sum on the days that have both parts, and its tooltip says how many days a ratio left out. The period before is lined up bucket by bucket over the same number of days (`alignPrev`). The glass is gone: all four numbers show at once. The fold took Sales by day's How it's calculated.
- "Edit home" = drag to reorder, Remove (it goes back to the library, nothing is deleted), and "Add a card", which opens the card library.
- The card library = every metric and chart Locus has, grouped by section (Store, Ads per platform, Customers, Email / SMS, Creative, Creators), searchable, each with a small preview. Pins from any page land here too.
- A separate **Metrics** page shows the whole library as one long scroll of categories (pinned first), the "see everything" view.
- Metrics say ROAS, MER, CAC, AOV, never invented phrases like "back for every $1".

## 5d. Tables **[web-designer app.md]**

- Text left, numbers right, tabular figures, a sticky header, the name column strongest.
- Long values get an ellipsis, full value on hover and focus. One visible action per row, the rest in a menu.
- A real `<table>` with `th scope`, even when rows are clickable (the channel list on Home included).
- Density: comfortable 44px rows or compact 32px, chosen per person.
- On phones a table becomes stacked rows (name, then the two numbers that matter), never a sideways scroll.

## 5e. States **[web-designer app.md; agent-supervisor ux.md; impeccable harden]**

- Every card ships empty, filtered-empty ('No ads match "paymnt"' + Clear), loading, stale, error and no-permission.
- Loading = skeletons shaped like the card, shown only after 300ms. Never a spinner on a blank card.
- Stale says "Updated 14 min ago". Error says what happened, has Retry, keeps the person's input.
- Each state opens by URL (`?state=empty`) so it can be reviewed.

## 5f. Forms, filters, toasts, keyboard **[web-designer app.md; FEEL; phone guide]**

- Labels above fields, never a placeholder as the label. Inputs 16px on phones. Validate when a field is left. A disabled button says why.
- **No native select or date input.** Pick lists use our dropdown (`select7`): a button trigger and a listbox popover that grows from it; arrows, Home/End, Enter/Space, Esc, Tab and typeahead all work. Dates use our range picker (`rangePicker`): presets on the left (Today, Yesterday, Last 7 days, Last 30 days, Month to date, Last month, Custom), a two-month calendar (weeks start Monday, future days off), a summary line with the compare period, Cancel / Apply. On a phone it is a bottom sheet with one month. Triple Whale's picker is the benchmark. A single date field opens the same calendar. **[Locus: Cole 12-05]**
- Number inputs take typing and arrow keys (Shift for ten steps). No drag to scrub, no wheel. **[Locus: Cole 12-05]**
- Filters, date range, tabs and the open item live in the URL.
- Toasts come from their edge, stay 4s or more (longer for long text, paused on hover), are `role=status`, swipe away, confirm and offer Undo. An error that needs action is never a toast.
- Ctrl+K command palette (Cmd on a Mac); shortcuts shown in tooltips; a visible focus ring that reads on the glow and on ember fills.
- Time: relative near now ("12 min ago"), absolute further back, exact time on hover.

## 5g. Charts, status and composition **[dataviz; Construct color + slop guides]**

- A color follows the channel, never its rank. One y-axis, never two. Bars: 4px rounded tops, square base on the baseline, 2px gap. Legend from 2 series up. Every chart has a table view. Labels use text inks, never the series color.
- Good and bad always carry an arrow and a word, never color alone.
- **Pick the chart by the question** (the kit's Charts section shows each one):
  - Line: how a number moved over time. Bar: compare days or items. Donut: shares of one whole, five parts at most.
  - Funnel: where people drop between steps. Heatmap: when something happens (weekday by hour).
  - Cohort table: how a group of customers behaves month after month. Step line: a value that changes in jumps (budgets, prices).
  - Histogram: how values spread (order sizes, cost per sale).
- A heatmap has a title that says what it shows ("When people buy"), labelled weekday and hour axes, and a legend (calm, busy, peak, no data).
- Cards come in three sizes: tile = a number + sparkline, card = one chart, wide = chart + table. The card library offers the size when you add.
- Every pinned KPI tile names its source with a badge (Shopify, Meta, Triple Whale, Google...). The metric picker offers any metric from any connected platform; a platform that is not connected shows its metrics disabled with "Connect X in Settings".
- At most one row of KPI tiles per page. Anything more is a chart or a table. Never card > tile > well: a well sits directly in a card. **[Construct slop: the "dashboard" face (rail, KPI row, everything a rounded box)]**
- No initials avatars for people or brands; a person is a name, a brand is a name. **[web-designer slop tells]**

## 5h. Everyone's computer **[Construct platforms guide]**

- `scrollbar-gutter: stable`. Never 100vh or 100vw: use svh, dvh or %.
- Every button, chip, card and input has `border: 1px solid transparent` so it survives Windows High Contrast.
- Bricolage and Onest self-hosted, preloaded, with metric-matched fallbacks. Stack: Onest, system-ui, "Segoe UI", Roboto, Arial.
- No hard-coded colors outside the tokens.
- Check at 1280x720, 1536x864, 1920, 768, 390 and 320.
- The phone is the triage view: today's number, Locus AI moves, alerts first.

## 5i. Every page has its own shape (Cole, 2026-12-06)

The system is shared (faces, colour, parts, motion). The layout is not. Cole: "the best apps in the world don't set every page up the same." **[Locus: Cole 12-06]**

- Before any page is built, write its one question and its one job: what the reader decides here, and what they DO here. A page that only shows data and lets you do nothing must say why. If a page cannot name its question, merge it into the page that can.
- No default template. The glow hero is only for a page whose answer is one number moving over time (Home, Store). Ads opens on the work: the tree of campaigns, ad sets and ads. A list page opens on the list. A funnel page opens on the funnel.
- **Card size = how much the data holds, never how important it feels.**
  - Tile: one number, plus a delta and maybe a sparkline. Several tiles sit in one row. Orders and AOV are tiles.
  - Card: one chart or one short list, paired two or three across.
  - Wide: only for something that needs the width, like a daily chart over 30+ points, a table with 5+ columns, or the ads tree.
  - A full-width section holding one or two numbers is a bug.
- A page with one card is not a page. Either give it the depth that earns the page (a funnel broken down by source, device and landing page, step drop-off by day) or fold it into its parent.
- Where the reader would act, let them act on the page: pause or resume, a budget, a filter or a drill-down. Every write goes through Locus `meta_write`, with undo in the Change Log. Triple Whale's Ads view and Ads Manager are the bar.

## 5j. Creative across every platform (Hiro game plan step 4, 2026-12-10)

Creative reads like Email / SMS: the new look's tabs are Overview, What works, Themes, Wearing out, Tests (menu.js `TABS_V7.creative`; the old look keeps What works, Production, Library). Each page owns one question:

- **Overview**: what sold on each platform, and which ads need a new version? One tile row (spend, sales, ROAS, ads), then spend and sales by platform (wide), best ads paired with wearing out, active tests paired with new ads by week (its own 12 week window).
- **What works**: every ad. A platform chip row (All, Meta, Google, TikTok...), Tiles or List. Google ads have no picture: the tile shows the ad type and first headline with the Google mark. The goal chips and the ad set first sheet stay Meta's.
- **Themes**: ads grouped by angle, format or hook (`?by=`), one table per grouping, a row opens its ads (`?group=`). Tags exist for Meta only; Google joins Format with its own ad type. A platform with no tags gets a note, never a made up group.
- **Wearing out**: CTR down 20% or more with frequency up, last 7 days against the 7 before. The word is Refresh, never Cut.
- **Tests**: anything named as a test (ad set, ad group, campaign), or named by the team in the app. One shared test card and verdict engine (5n).

Parts these pages share (`pages/creative/all/view.js`):

- **Blue note** (`.cx-note`, the `--slate` token): why a platform has nothing here and what to do next. Info only, never good or bad.
- **Change pill + "vs $X the period before"** under every big number: the state chip says Up or Down with an arrow; lower is better flips the tone for cost per sale.
- **Rank shading** (`.cx-sh s0..s4`): a number cell darkens with its rank in its column (neutral ink, never ember or green, so color keeps its four jobs). Cost per sale: the lowest is darkest. A blank is never shaded, and a key above the table says what dark means.
- **How it's calculated** fold closes every page. Loading is grey shapes plus one line of words.
- Sales are Triple Whale's last click credit per ad, never a platform's own purchases, so these pages have no attribution picker (What works keeps its own). A brand with no Triple Whale shows spend and clicks with a note. A cell that cannot be filled says why on tap ("Not credited ?"), never a made up 0. Spend, CTR, CPM and frequency are the platform's.
- Rank shading skips zeros, a column of one, and gives ties the same shade.

## 5k. Customers: lifecycle, retention, paths and groups (Hiro game plan step 5, 2026-12-10)

Customers' new look tabs are Overview (the Value page), Lifecycle, Retention, Product paths, Groups, Channel overlap (menu.js `TABS_V7.customers`; the old look keeps Overview and Channel overlap, and a link to a new tab opens its Customers page). Everyone sees them, clients too, so the words are plain and there is no team only control and no sync button. Each page owns one question:

- **Lifecycle**: who bought for the first, second or third time, and did an ad or email bring them? ONE segmented bar of orders by order number. Solid = an ad or email click came first (Triple Whale's last click), striped = no click; the stripes are a pattern, so the split never rests on color alone. A legend under it carries each count, its share and its pill. Then one card with four views (`?view=`): First-time customers, Returning customers, Time between orders, Winbacks (a gap of 90+ days). Hiro credits email only; we split ad click, email or SMS click and no click.
- **Retention**: how fast do first-time buyers order again? The come-back curve (share back by weeks since the first order, 1, 3, 6 and 12 months marked, ember line on its gradient, arrow keys walk the weeks) keeps its own window: all order history. Its 3 month tile compares the newest 90 days of buyers who are all 90 days in with the 90 days before. Then a shaded month table (the stronger the color the better, a dash with "Too new to judge" when not every buyer of the month is that far in). Spend since first order stays the cohort table on Overview, linked, not drawn twice.
- **Product paths**: what do they buy first, second and third? Three stepped columns that follow the picks (`?first=`, `?then=`), then a table (started with, next bought, people, share) shaded by rank. A path needs 5 or more people. No change pill: paths read the whole history, so there is no honest period before.
- **Groups**: who are the customers now, and how did they move? Eight plain groups, first match wins (Gone a year, Best customers, Came back, New, Bought once recently, Big spenders slipping, Slipping away, Bought once and gone quiet). One named bar per group with its change on the period before, a table with pills (fewer is better for the slipping groups) and a row opens who came in and went out (`?group=`).

Where the numbers come from: `/api/customers` `journey.lifecycle`, worked out in the worker by `lifecycle.js` from Triple Whale's order history. The same file sits in three places (profit worker, engine worker, `pages/customers/life/core.js` for the sample world); a test fails if they differ. Paying orders only ($0 orders and guest checkouts out). Products are only what is new in a cart. Customers first seen in the first 60 days of history are left out of Retention and Paths. No Triple Whale, an answer from before this, or no paying orders: a blue note with why and what happens next, never a 0.

## 5l. Store: offers and bought together (Hiro game plan step 6, 2026-12-10)

Store's new look tabs are Overview, Products, Bought together, Offers, Website, Funnel (menu.js `TABS_V7.store`; the old look keeps Sales, Stock and Website, and a link to a new tab opens its Store sales page). Everyone sees them, clients too: plain words, no team only control.

- **Offers**: how much of our sales needed a discount, and how deep? Two bars on one scale per measure (after an ad or email click, all store sales), the gap in points in a neutral pill, the change on the period before in points. Then discount depth: two 100% bars (Full price, under 10%, 10 to 30%, 30 to 50%, 50% or more) on a neutral to ember ramp (full price is quiet ink, the deepest discount is full ember, each part says its share in words on hover and focus), the ramp's legend, and a table of sales, share, gap and AOV. Then two small weekly lines (share with a discount, average discount) on their own 12 weeks, and a code table, rank shaded, where a code takes the calendar sale's name when every use of it fell inside that sale. Discounts are neither good nor bad here, so the pills stay neutral.
- **Bought together**: which products sell together? Tiles for orders with 2+ products and the AOV of those orders against one product orders; the exact combinations (5 or more orders) as ranked bars and a shaded table; "Added alongside" picks a product (`?with=`) and ranks what else was in its orders (3 or more). Product or product type (`?by=`) is a new read, so it is a segmented switch, not a filter.

Where the numbers come from: `/api/store/offers` and `/api/store/together` (account-health worker, `offers.js`), read only, from Triple Whale's order table through the warehouse SQL. Locus keeps no discount codes or line items, so this is the only source. The SQL uses only what Locus's working reads already use (the Amazon orders read plus `ARRAY JOIN products_info AS p` with `p.field`); every value of uncertain type is read as text and judged in `offerscore.js`, which is copied as `pages/store/offers/core.js` for the sample world (a test fails if they differ). Sales are product sales after discounts (no shipping, no tax, refunds not taken off); paying orders only (canceled and $0 orders out, free orders counted and said). Offers counts the online store only (Store MER's sales) and falls back to every channel, saying so, when Triple Whale marks no order "web"; Bought together counts every channel. Depth rounds to the nearest half point before banding, so cents never move an order. Reads come in 14 day slices: closed slices are cached a day, a slice that fails or comes back short of its count is named in a blue note while the rest shows. After a click joins each order to its Triple Whale last click in `tw_orders` (read a day wider each side); under 8 in 10 orders with a click record, the page says so. No Triple Whale or a failed read: a blue note with why and what happens next; the warehouse's own error words go to the worker log only.

One time live check after deploy (the SQL has never run against Triple Whale): open Offers and Bought together for one brand with Triple Whale, 7 days and 90 days. A failed read shows a note; the worker log line "store offers" holds the reason.

## 5m. Email / SMS: themes, health and tests (2026-12-10)

Email / SMS's new look tabs are Overview, Calendar, Campaigns, Flows, Themes, Health, Tests (menu.js `EMAIL_V7`; the old look keeps its three tabs and sends a link to a new tab to Overview). Everyone sees them, clients too: plain words, read only, nothing sends or edits. Code: `pages/email/themes.js`, `health.js`, `tests.js`, with the shared parts in `pages/email/more/` (label.js the labels, model.js the math, reads.js the reads, view.js the drawing parts).

- **Themes**: which offers and angles sell? Sends grouped by offer (Buy one get one, Free shipping, Free gift, Bundle, % off, $ off, Early access, No offer) or by angle (Last chance, Limited time, Holiday, Back in stock, Launch, Social proof, Education, Product highlight, Not labeled), `?by=`. A table with campaigns, recipients, open rate, click rate, sales per recipient, sales per campaign and sales, rank shaded, each with its change on the period before (rates in points). "Over time" (`?view=time`) draws one line per group, the four that sold the most, on their own 12 weeks (ember first, the rest neutral ink told apart by dash and legend, never by color alone; sales are $0 in a week with no send, rates a gap). A row opens its campaigns (`?group=`). Then subject lines by open rate (sends to 500 or more, A/B tests left out) and send timing by day or hour (`?timing=`) on the last 90 days: a day or hour needs 4 sends for a pill against the average send, and sends in each person's own time zone or at smart send time are left out of the hours (Klaviyo's `send_strategy`, said in a note).
- **Labels**: deterministic keyword rules in `more/label.js` (no AI), read from each send's subject, preview text and name, first rule wins, a test case for every rule and for the known false matches ("Feel free to reply", "Free returns", "Is back pain", "Review your order"). When the words name no offer, the calendar's sale or drop on the send day gives it, and the table says how many came from the calendar. Klaviyo campaign tags are not read yet; the labeler takes them when they come.
- **Health**: email gets one score out of 100, the average of a grade per metric (Excellent 100, Good 80, Fair 55, Poor 25), with the line for each grade written under its row: open, click (Excellent 2.5%, Good 1.2%, Fair 0.6%), bounce, unsubscribe, spam complaint rate. A change under half a grade step reads Flat; rates under 0.1% show three decimals. Texts (`?ch=sms`, only when the brand sends texts) get two grades, click and unsubscribe rate, and no score (Klaviyo gives no bounce or spam count for texts; a note says text clicks can include link previews). From Klaviyo's counts by day (campaigns and flows); if those fail, from each campaign's own results, said in a blue note, and compared only inside Klaviyo's results. Score by week on its own 12 weeks. The tables list campaigns and flows (250 recipients or more) with a Poor open or click rate, or a Fair or Poor bounce, unsubscribe or spam complaint rate, the cell shaded with its grade in words; a phone shows one "To look at" column.
- **Tests**: campaign A/B tests from one Klaviyo campaign values report (`what=campaign_tests`, worker `klaviyo.js`), grouped by campaign_id, campaign_message_id, variation and variation_name (Klaviyo requires the first two; `group_by` is documented from revision 2026-04-15, sent on this call only), rows added up per campaign and version, last 90 days, newest first. Versions side by side, shaded within the test, the call by the chosen measure (`?test_by=`, sales per recipient first): a winner when every version has 1,000 recipients and the gap passes a two-proportion test at about 90% (sales per recipient: the order rate passes, or 30 orders on every version); else "Leading, not sure yet" or "Too early to call", each with why. The fold says Klaviyo sends the winner to the rest of the list, so versions differ in size and send time. Flow splits are not read yet (Klaviyo's flow report can group by variation; a later step): a blue note says so.

Sales are Klaviyo's attributed sales, labeled as such. A brand on Attentive (I&G) gets a note naming Attentive and pointing at Overview; a brand with no Klaviyo gets a note naming the fix. A count Klaviyo did not return is a blue note, never a 0.

Worker answers for tests: a refusal that names the grouping is `tests_error`, kept one hour (`keep_until`); any other 400, a 429 or a 5xx is a "could not be read" note, not kept ("Klaviyo was busy, try again in about a minute"); rows with no version key at all are `tests_error` (never "no tests") and one raw row goes to the worker log. Cache key `campaign_tests:2`.

One time live check after deploy (never run against Klaviyo): open Tests for one Klaviyo brand that ran an A/B test, and read the worker log line "klaviyo campaign_tests first row".

## 5n. Tests: one card for every test (Hiro game plan step 8, 2026-12-10)

One test card (`pages/testcard/card.js`) used by Email / SMS > Tests and Creative > Tests, and by landing page tests when they come. One verdict engine (`pages/testcard/verdict.js`) calls every test. Everyone sees the cards, clients too; only the team (session `can()`, never a client or See as client) names a test, sets its read day or marks it read.

- **The card**: the test's name, where it runs and its dates; a status chip (Running = quiet with a clock, Ready to read = the one ember chip on its gradient, Over = muted with a check for a send that ended with nobody asking for a read, Read = quiet with a check; never color alone); the question it answers as the plain sentence under the title; the status line ("Read on Dec 14"); the verdict in words with why (Winner with a trophy, "Leading, not sure yet" with about how many more orders would settle it, "Too early to call"); once read, "What we learned" in plain text; the versions side by side (on a phone the name gets its own line and the kept numbers sit under it, so a long subject never prints over them), every number rank shaded within the test (`.cx-sh`, cost per sale: the lowest is darkest; spend and recipients are not shaded), the measure the call is on kept on a phone, a trophy and Winner on the winning row, a quiet Leading tag on a leader; a Details fold with the facts and the team's buttons (Name this test / Edit question or read day, Mark read / Edit what we learned, Stop tracking in the sheet).
- **Page tools**: status chips (All, Running, Ready to read, Over only when a test is over, Read with counts, `?status=`), "Highlight winners by" (`?test_by=`), the shade key with the trophy, and on Creative the platform chips and the team's "Name a test".
- **The engine**: a rate (open, click, order rate, CTR) wins when the gap passes a two-proportion test at about 90% (z 1.645) and every version has its minimum (1,000 recipients; 1,000 impressions). Money per (sales per recipient, ROAS, cost per sale) wins only with a lead of 10% or more, and when its gate rate passes (order rate; sales per click) or every version reaches a count (30 orders; 20 sales). The call compares the top two. "About N more" is said only when the leader's gate rate is also ahead. An ad leads only with 3 sales. An ad with spend and no sale loses on cost per sale rather than leaving the test uncalled. Creative keeps Triple Whale for sales; a platform with no sales split is called on CTR with a note.
- **Status**: Read when the team wrote a takeaway. With a read day: Running before it ("Read on Dec 14"), Ready to read on and after it, unless the test is still too early. Ad tests are too early until the two ads the call compares (not every ad: a campaign budget set starves some on purpose) have each spent 2x the goal cost per sale in the dates read, and the test has run 3 days. Days are the longer of the oldest ad's run (its age or first spend day) and a start day the team gave; with neither (Google, TikTok) they count from the first day read. No goal cost per sale: the goal ROAS over the test's own average order, else days only. The status chip uses the days part only, so it does not move with the date picker. An email test that sent is Over (quiet) unless the team named it, and never Ready to read beside Too early to call.
- **Named tests**: a Locus record, never a platform write. `p_test` in the account-health D1 (`src/abtests.js`, made on first use; also `schema.sql` and `profit/worker/migrations/tests-001.sql`), keyed by brand and the test key the pages already use, by the platform id when the read has one so a rename keeps the test (`meta:<ad set id>`, `meta:c<campaign id>` else `meta:<campaign>`, `google:g<ad group id>` else `google:<campaign>|<ad group>`, `google:c<campaign id>` else `google:<campaign>`, `tiktok:<campaign id>`, `klaviyo:<campaign id>`). A named test not found in the dates is listed as "Not found in these dates. It may have been renamed or removed." with Stop tracking for the team. `started` is stored only when the team gives one. Saves are one upsert; read days sit within a year of today; the level must fit the platform. GET `/api/abtests?act=` for everyone with the brand (brandguard CLIENT_RULES, no team names in a client's rows); POST `/api/abtests` (name or edit), POST `/api/abtests/read` (takeaway, or unread), DELETE `/api/abtests?act=&id=` (a body also works) are the team's. An unexpected failure is logged and answers a plain line, never the raw error. Writes go through `write.js` (`tests.save`, `tests.read`, `tests.remove`); the sample world keeps them in memory (`pages/testcard/named.js`). A named test with no ad spend in the dates is listed in one card under the tests, with its question and takeaway.
- **Forms**: a sheet (`sheet7`) with labels above fields (each names its control), Enter saves, the pick list (`select7`) for where it runs and for the read day (the next 30 days, no native date input), one line inputs, errors in words on the sheet, Saving on the button (busy, and a second press does nothing), a toast after, focus back on the button that opened it. Stop tracking asks once (Yes, stop tracking / Keep it) and says Removing.
- **Landing pages**: not read yet; both Tests pages say "Landing page tests come later".

## 5o. Card habits on every page (Hiro game plan step 9, 2026-12-10)

Every v7 card follows the same few habits. They live once in the kit (`kit/habits.js` for the math, `kit/v7.js` for the parts) as defaults and options, so an old call keeps drawing what it drew before.

- **The sentence under the title**: `card({ sub })` prints one plain sentence (`.l7-csub`) under the head that says what the card shows. A card with an `answer` (the one-line read of its numbers) may skip it. A card that shows numbers with neither is a bug; a form or a settings card whose title already says what it holds may skip both. Short words, no jargon, no em dashes.
- **Change pill with a vs line**: `vsLine(now, before, { fmt, lowBetter, neutral, pts, word })` and `tile({ vs: { before, ... } })` draw the pill (Up 12% / Down 3% / Flat) and "vs $14K the period before" beside it. A cost (`lowBetter`) is good when it falls; spend (`neutral`) has no color; a rate (`pts`) moves in points ("Up 1.2 pts"), never in percent. Nothing before says "Nothing to compare with the period before", never a pill on a fake zero. Math: `changeOf`, `pillOf`, `ptsPillOf`.
- **Shaded cells on ranking tables**: a `table7` column takes `shade: 'high' | 'low'` (and `shadeBy` for the value). Each cell gets a rank shade 0 to 4 (`.l7-rk s1` to `s4`: ink at 3, 6, 10 and 15%, the same steps as Creative's `.cx-sh`; not ember, since ember keeps its few jobs: the AI card, the best bar, the primary button), darker is better within its column; for a cost the lowest is darkest. Zeros and blanks are never shaded, one row alone is not shaded, ties share a level, the total row is never shaded. A key line (`.l7-shkey`) above the table says what dark means, only when a cell is really shaded; on a phone it hides when no shaded column is one a phone shows (the first or a `keep` column). `shadeKey: false` hides it. Shade only tables that rank things (products, sources, campaigns, sends), never a day-by-day table.
- **How it's calculated**: `card({ how })` adds a closed `details.l7-how` fold at the foot of the card (it is the card's last child in the DOM: later appends go in before it; `order: 99` backs that up). `how` is a string, a list, or `{ text, limits }`: a plain paragraph on where the number comes from and how it is worked out, then "Limits." with what it cannot see. Every card whose number is worked out (a ratio, a share, a credit, a break-even) gets one; a plain count does not need it.
- **The over time window**: a trend chart can carry `trendControl({ value, onChange, spans, grains })`, two chips: how far back (Match the dates, Last 90 days, Last 12 months) and the grain (Auto, Day, Week, Month). It is separate from the date bar: only that chart changes. The choice is saved on this device in the settings key `trend` (`setTrend` / `trendChoice` through `window.js`, like `range`). `trendWindow(win, choice)` gives the dates and grain: a longer span ends on the date bar's last day, and is labeled Last 90 days or Last 12 months only when that day is today or yesterday (else by its dates); Auto is day up to 60 days, week up to a year, then month; a day grain over 120 days becomes week; a month grain under 56 days falls back to Auto. A window that is not the date bar's turns the compare off. Only charts whose existing read takes any dates get it (no new routes): Home's main card and Store > Sales > Store sales by day. Charts on a fixed backend window (Offers weekly lines, Email themes over time and health by week, Creative new ads by week, each 12 weeks), Customers curves (all history) and the Ads and Meta day charts do not.
- **Layout**: the fold summary and the trend chips are 44px tall on every screen; at 375px the chips wrap under the title and the fold opens full width. Ember orange stays the one accent.

## 5p. Alerts and the monthly deck (Hiro game plan step 10, 2026-12-10)

Two new automations triggers and a slide export. Both triggers follow the automations rules: their gallery templates are ready but off (a draft until someone switches one on), the workspace switch stays off by default, an event is told once (its key), the repeat rule runs on its `thing`, clients only ever get a held draft, and the sentence builder reads them in plain words. Every skipped brand is said in words in the run log, never a silent zero.

- **A number fell below its usual range** (`usual_range`, template `number_unusual`, `account-health src/usualrange.js`): "When store sales yesterday fell well below its usual range, for any brand, tell the brand owner and the buyer." The numbers are store sales, orders, new customers, ad spend, MER, CPA, AOV and Meta ROAS (Triple Whale), labeled from the alerts.js metric list (`metricdefs.js`). The usual range is the lowest to the highest of the same weekday over the 8 weeks before yesterday, from Triple Whale's daily numbers (store sales are net of tax; ad spend is Triple Whale's blended spend, or Meta's own spend when that is missing; ROAS is Triple Whale's Meta credit over Meta spend). It needs 6 of those 8 days with data; fewer says how many it has. Days with no data are left out of the range, never read as zero. It fires only more than 15% under the lowest (a cost, CPA: more than 15% over the highest), which on a steady number with a weekend dip is about 1 day in 50 or fewer (simulated in test-usualrange.mjs) while a real 40% drop fires. Yesterday with no data, or synced before it ended in the brand's own zone (a part day), is "no data", never a drop. One read per brand and number a day: a key already told is not read again. Runs after 8am in the brand's zone. Key `usual:<brand>:<metric>:<day>`, thing `usual:<brand>:<metric>`.
- **An email flow stopped sending** (`flow_stopped`, template `flow_stopped`, `account-health src/flowstop.js`): a Klaviyo flow that sent 20 or more in the 28 days before, and so would send 5 or more in the last N days (default 2, 1 to 14) at that pace, has sent nothing or under a tenth of that. Two reads per brand through the existing Klaviyo flows report (cached 6 hours), 8 to 10am in the brand's zone. Flows Klaviyo marks manual or draft, archived flows and flows no longer in Klaviyo's list (deleted) are off on purpose and left out, said by name. The two reads keep one cached row per brand each (not one per date range), with the brand's own zone for the dates. A flow whose status Klaviyo did not give is counted, and the alert says so. A failed read is "could not be read", never a stop. Brands on Attentive and brands with no Klaviyo key are skipped with "This needs Klaviyo". Key `flow:<brand>:<flow>:<day>`, thing `flow:<brand>:<flow>`.
- **Export as slides** (`pages/reports/deck.js`, `deckmodel.js`, `pptx.js`): a hero button on a monthly report, for the team only (never a client or See as client); 44px on a phone, icon only there like its neighbors. It opens a wide sheet: one sentence on what it is, the AI line, Write the notes (the one ember button), Save notes, Download .pptx, then the seven slides (title with the brand and month; the month in numbers with the change vs the month before by name; sales; ads with spend by platform, Triple Whale ROAS and top ads; email; what worked; next month) as small 16:9 previews (11px text at least) with an editable notes box each. Every slide holds 7 lines at most of 90 characters at most, cut at a word; ads show their headline (or "a video ad"), never the ad's code; what worked shows the team's own plain words for a change (client_why) and a count of the rest, never a Change Log summary (labels above, 16px text so a phone does not zoom; one column under 600px). A number that is missing says No data, a slide with nothing says so, and a month with no report yet gets a blue note and Write the notes is off.
- **The notes**: AI writes them from the report's frozen numbers (account-health `src/reportdeck.js`, `POST /api/report-deck/notes`), one call for all seven, on the report read's model, within the automations AI day limit and logged as its cost (over the limit: no call, plain words, write them by hand). A person's edits are saved (`PUT /api/report-deck`) and kept when AI writes again; boxes changed but not saved are saved first when Write the notes is pressed; emptying a box clears that mark. The page sends its own slide outline (deckmodel.js) with the press, so the AI writes about the slides drawn. The cost is counted the moment the AI answers, a bad answer included, and one press per brand and month runs at a time. Monthly only; a teammate held to some brands reaches only those. Stored in `p_report_deck` (made on first use; also `schema.sql` and `profit/worker/migrations/deck-001.sql`). Team only on the worker too. The sample world never calls anything: notes come from the slides' own lines and stay in the tab.
- **The file**: a real .pptx written in the browser with no library (zipped XML, stored entries, the same zip method as Brand > Voice), because it opens in PowerPoint, Keynote and Google Slides and carries speaker notes, which a print view cannot. White slides, ink text, an ember bar and title mark, the brand and "N of 7" on every slide; the title slide is the brand on ember.

## 6. Motion

| Token | Value | Job | Source |
|---|---|---|---|
| `--ease-out` | `cubic-bezier(.2,.8,.2,1)` | anything that follows a finger or arrives | Ember, Rota |
| `--ease-slide` | `cubic-bezier(.22,.9,.26,1)` | bars growing, sheets, page changes | Plotline |
| `--spring` | `cubic-bezier(.3,1,.5,1)` (no overshoot) | ticks, toggles, state pills. Overshoot only on a thrown sheet | FEEL crisp tone; apple-design: damping 1 unless a gesture carried momentum |
| `--d-press` | 100ms | press: scale to .97 (rows .985), back | FEEL crisp |
| `--d-fast` | 180ms in, 126ms out | hover, colour, menus, popovers, chips | FEEL crisp |
| `--d-sheet` | 260ms in, 182ms out | sheets, metric pop-up, library | FEEL crisp; exits are 70% of the enter |
| `--d-grow` | 900ms | bars and lines drawing in, staggered 40ms | Plotline, Rota |
| `--d-count` | 1300ms first, 700ms roll | a figure counts up once on arrival, rolls on change | Rota |

- A figure counts up once when its card first appears, then only changed digits roll. **[Rota: "Every figure counts up from 0 over 1.3 s and rolls over 0.7 s"; Ember: "only the digits that change roll"]**
- The glow drifts forever (it is the one continuous thing); everything else moves only on arrival or on an action. No self-playing demo in the product. **[Ember; Locus: "Everything must feel instant"]**
- Press feedback on every button, chip and bar. Sheets slide up from the bottom on phones. **[Construct review; Locus: phone-native feel]**
- Animate transform and opacity only. **[Rota]**
- Tone: **crisp** (FEEL's dashboard tone), written once as tokens. **[FEEL]**
- Cards are visible in their first paint. No fade-up stagger, no `opacity:0` waiting on a scroll handler. Figures may count once per session. **[Construct motion guide; FEEL: content visible by default]**
- Popovers and menus grow from their trigger (transform-origin), from .95, never from 0. After the first tooltip opens, the next open instantly. Keyboard-driven actions are not animated. **[emil-design-eng]**
- Reduced motion: the glow holds still, numbers land final, no grow-ins, but press feedback stays as a tint. Never kill every transition globally. `prefers-reduced-transparency`: glass turns solid. `prefers-contrast: more`: solid borders. **[Ember, Rota, Plotline; impeccable audit; apple-design]**

## 7. Imagery

- No stock photos and no AI people. Pictures in Locus are the brand's own: real ad thumbnails, real product photos
  from the store, creators' real frames. **[Locus: no-AI-people rule]**
- Thumbnails are the ad's own first frame at 2x, never upscaled; a missing image is a marked slot naming the ad. **[Prompt Book play 5: how pictures are shot]**
- Ad thumbnails sit in `--r3` frames on a `--sunk` well, cropped to the ad's own ratio, never stretched. **[Rota: photographs in rounded frames inside cards]**
- Platforms are shown by their real logo glyph plus the name. Brands are names, never client logos. **[Locus: Cole 11-24]**
- The only drawn atmosphere is the hero glow. No other gradients, blobs or mesh backgrounds. **[Ember: "The glow is the brand"]**
- Grain 3% on the glow only. **[Ember, light-as-data]**

## 8. Words on screen

- Say ROAS (one platform, campaign or ad) and MER (whole store over all ad spend). **[Locus: Cole 11-24]**
- A card's title is the question, the sentence under it is the answer, with the real number in it. **[Locus]**
- Real, uneven data in mocks ($87,910, 3.62x, Nov 28), never 1,234 or round placeholders. **[Rota: "the data is the user's world, uneven and specific"]**
- No em dashes, no exclamation marks, no Title Case, American spelling. **[Locus]**

## 9. Five things Locus never does

1. **Orange as wallpaper.** Ember never tints a whole page, never marks a status, never sits on small icons. Good is green, bad is red, ember is the brand. **[Plotline + Rota, one-hot; Locus: "colour must never pull attention from the numbers"]**
2. **A second glow.** One glow per screen, on the hero panel. No mesh gradient behind white cards, no purple, no blurred blobs. **[Ember: "The glow is the brand"; one-hot's generated twin]**
3. **The same white card for everything.** Three kinds of surface (hero panel, card, tile), never cards inside cards, never 20 corner sizes or more than one shadow per depth. **[Rota + Ember; Construct review]**
4. **Squish.** Never two main charts side by side, never a number shrunk to fit a tile. Pages scroll. **[Locus: Cole 11-24]**
5. **A sparkle for AI or a greeting header.** Locus AI is marked by an ember ring and its name, never a sparkle icon; the page opens on the number, never "Good morning". **[Construct review scan; Ember: no tab bar, no greeting, the glow first]**
