# Round 7: the pro look

Cole, 2026-11-24: "It looks a little dinky, especially the cut, hold, raise thing and the thing above it. Like something made in Canva rather than a super professional, analytical, data-driven SaaS. I want the entire app to have that very professional look."

He is right. This note says what reads as Canva, screen by screen, the rules that fix it, and what replaces the War Room ladder and the ring. The new parts are in `look.css` under `/* round 7: pro */` and shown in `scratchpad/prev/pro-demo.html` (render: `pro-demo.png`).

Screens looked at (verified, I opened each PNG): WarRoom, MeetingTeam, MeetingTeamMeta, LandingPages, CopyAnalysis, CreativeAnalysis, Meta, Main, Customers, PathToPurchase.

## The short answer

The mocks are not badly laid out. They look home-made for five reasons, all fixable in CSS:

1. **Colour is used as decoration.** Gradient fills on bars, tinted pills everywhere, washes behind the AI strip, purple and navy blocks. Pro tools use colour for two jobs only: a state (good, warn, bad) and a data series.
2. **Marks are chunky and round.** 20 to 44px bars with 8 to 12px corners, fat ring strokes, pill-shaped segments, a thick marker with a white hole. Pro tools draw thin, square-ended marks: 4 to 8px bars, 1.5px lines, 2px markers.
3. **Everything is a pill.** WarRoom has about 40 pills on one screen, MeetingTeam about 35. When every label has a coloured box, nothing stands out. Pro tools write status as a 6px dot and a word.
4. **Everything is a floating card.** Four KPI cards with shadows, cards inside cards, a card per brand. Pro tools use one panel with hairline dividers and let the grid do the grouping.
5. **Numbers are not treated as numbers.** Mixed sizes (17, 22, 24, 28, 40px) with no rule, bold everywhere, numbers left aligned or centred inside bars. Pro tools use one number scale, tabular figures, right alignment, and consistent decimals.

## What the best tools do (research)

| Rule | Where it comes from | Status |
|---|---|---|
| Right aligned numbers, tabular figures, muted gridlines, tables first and charts only where a trend needs a shape | Stripe Dashboard, as described by several design write-ups | Not verified against Stripe's own docs. Secondary sources only (adminlte.io, saasframe.io, uxdesign.cc) |
| Monochrome system, colour only carries meaning | Vercel, per the same write-ups | Not verified against Vercel's own docs |
| Borders and separators stay, but soft and low contrast, so structure is felt and not seen. Fewer of them, more density | Linear, "Behind the latest design refresh" and "How we redesigned the Linear UI" (linear.app/now) | Verified from search summary of Linear's own posts. I did not open the full posts |
| Bullet graph: one measure bar, a thin comparison marker, two to five qualitative ranges as shades of one hue, on one linear scale | Stephen Few, Bullet Graph Design Specification (Perceptual Edge, 2013) | Verified from search summary of the spec. Exact marker sizes not checked |
| Triple Whale, Northbeam, Amplitude, PostHog, Attio, Mercury, Ramp | General knowledge of these products: dense tables, small uppercase column heads, thin line charts, text deltas, grey scale with one accent | Not verified. I did not open these products today |

## What reads as Canva, by screen

### War Room (WarRoom.png): the worst one

| Element | Why it reads home-made | Replace with |
|---|---|---|
| **The cut / hold / raise ladder**: four fat rounded blocks in salmon, grey, mint and dark green, with a thick black pill marker with a white hole | Four saturated colours with no scale. You cannot see how far the brand is from the next line, only which box it is in. The marker looks like a toggle switch. The break-even number sits off to the side, not on the scale | `lk-gauge` with zones (see "The new ladder" below) |
| **"The thing above it"**: the big "1.92x" with "break-even 1.50x" floating right, and the phase strip at the top (grey, blue, black "Today" bubble) | The number and its comparison are not tied to the picture under them. The phase strip is four thick rounded bars with pills on top | Number and break-even ratio on one line directly above the gauge. `lk-phase` for the season strip |
| **The ring** (75%, 73%, 80%) | A ring says one number that is already printed inside it. It takes 56px square, cannot show pace, and "no goal" is an empty grey ring | A thin bar with a pace tick: `lk-gauge thin` with `.fill` and `.goal` |
| Two brand cards per row, each with its own mini chart | Seven small charts with identical shapes, none readable. This is what makes it "squished" | One brand per full-width row (`lk-wrows` / `lk-wrow`). The hourly chart opens on click |
| Status pills top right (Needs your yes, On plan, Under break-even, Near Meta limit, Watch only, Too early) plus "+22% vs last year" pills plus "near" pills | Three pill colours per card, seven cards | `lk-stat` dot and word under the brand name. `lk-delta` as text |
| Meta limit bar in brown, spend bar in blue | Two more colours with no meaning | One ink bar. The word "Near Meta limit" with a warn dot carries the state |
| "Ads that switch on by themselves": 12 mini cards with "Ready" pills | A table drawn as cards | `lk-dt`: brand, what turns on, when, count, status dot |

**How it is sorted today:** no stated order (not verified in the source, it reads as hand-placed: Dartee, Lucky, Bonk, Grunk, Yak, I&G, VetriPaws). **Rule:** needs your yes first, then under break-even, then by ad spend today, and the order is printed in the header so nobody has to ask.

### Team meeting (MeetingTeam.png, MeetingTeamMeta.png)

- Five KPI cards each with a source pill and a delta pill and a goal pill: 12 pills in one row. Use `lk-kpis` (one panel, hairline dividers), source as faint text, delta as `lk-delta`, goal as a tick on a thin gauge.
- "What we changed last week": coloured action pills (Lowered budget, Turned off, New ads, Built, Turned on) in a fixed-width column. This is a log. Use `lk-dt` with the action as plain text in a column, date left, who right.
- Rechecks due (MeetingTeamMeta): six big pill-shaped lozenges holding sentences. Sentences never go in pills. Use rows: date, text, `lk-stat`.
- Store funnel: two stacked rounded bars per step plus a "was 7.4%" pill. Use number, `lk-delta`, and one thin gauge with the previous week as a `.goal` tick.
- Meta campaigns table: the giant coloured ROAS numbers (1.12x in gold, 0.30x in red, 2.43x in green at 20px) shout. Keep the table, make ROAS the same size as other cells, colour only the ones under goal (`.neg`).
- The ad cards at the bottom (green, navy, brown thumbnails with pills) are fine as cards because they hold a creative. Drop the tinted verdict pills to `lk-stat`.
- On Cole's "is it cluttered": yes, mostly from pills and from two columns of half-width cards. One job per row fixes it without removing any detail.

### What works: Copy (CopyAnalysis.png)

- The theme chart: 44px tall bars with a blue gradient and the value printed inside the bar in white. This is the single most Canva-looking chart in the set. Use `lk-gauge tall`: a 4px measure bar in a 12px track, goal as a tick, value as text left of the bar.
- "enough" and "thin" pills: jargon in a coloured box. Say "128 orders" or "7 orders, too few to trust" in plain muted text.
- Six cards for six texts, each with four pills and a mini goal bar. Use `lk-wrows`: the text on the left, then spend, CTR, orders, ROAS with a thin gauge, then "Use again".

### What works: On screen (CreativeAnalysis.png)

- Three sections of very large numbers (2.32x at 40px) over 38px gradient bars with a thick black goal line. Same fix: `lk-gauge tall`, number at 18 to 22px.
- "Best", "thin", "+1.30x", "10 stills are BOGO ads", "Creator side is thin": five pill styles. Winner gets the brand colour on its bar, nothing else. Caveats are a muted sentence.
- Products shown: five mini cards with two gradient bars each. This is a table: product, ads, spend, orders, ROAS, CTR. Use `lk-dt` with a thumbnail.

### What works: Landing pages (LandingPages.png)

- Closest to right. The page table is good. Fix: the expanded row turns into a blue tinted box holding six cards holding gradient bars holding a tinted AI strip (four levels of nesting). Flatten to a sub-table of ads under the page row.
- The dashed "not enough yet" bar reads as a placeholder graphic. Show the number in muted text and no bar.

### Home, Meta, Customers (Main.png, Meta.png, Customers.png)

- KPI tiles with area-filled sparklines bleeding to the card edge: the fill is decoration, and all four sparklines look the same. Use `lk-spark` (thin line, no fill, end dot) or drop it.
- Main chart: area gradient under a 2px line, dotted gridlines, legend as pills. Use `lk-plot`: 1.5px line, no fill, solid faint gridlines, legend as text with a line sample (`lk-legend`), value labels on the last point.
- Meta chart: grey rounded bars plus a blue area plus a dashed line in one plot. Three encodings. Keep spend as thin square columns (`.col.dim`) and sales as one line.
- Customers "Same or something new?": three 70px blocks in navy, blue and purple with white numbers. This is the Canva look in one picture. Use a three-row `lk-dt` with `lk-cellbar`, or one 8px gauge with three zones and the numbers as text.
- Customers LTV chart: the green pill callout and red dashed line are fine in idea; make the callout plain text and the fill go away.
- The tinted Locus AI strip on every page (blue border, wash, pill): one plain sentence with a small "LOCUS AI" label does the same job (`lk-read`).

### Full funnel: Path to purchase (PathToPurchase.png)

- The flow chart is good and is the kind of thing a team would research with. Keep it. Tone the pastel ribbons to one grey with only the hovered path in colour.
- "Top paths" bars: 10px rounded gradient bars. Use `lk-dt` with `lk-cellbar`.

## The rules (apply to every screen from now on)

**Colour**
1. Colour means a state (good, warn, bad) or a data series. Never decoration. No gradients on any data mark.
2. One accent series per chart (Sky). Everything it is compared against is grey or ink.
3. Brand squares and platform squares stay, at 10px. They are identity, not state.

**Marks**
4. Bars are 4px in a table cell, 8px in a gauge, 12px at most. Corners 1 to 2px. No pill-shaped data marks.
5. Lines are 1.5px. No area fill unless the area is the point (a stacked share).
6. Gridlines are solid, 1px, at the `--line` tint. One axis line at the bottom. No dots, no dashes except a reference or comparison line.
7. Label the data directly (last value, the min or max that matters). Legends are text with a line sample, not pills.
8. No rings. No donuts. A share of a goal is a thin bar with a tick.

**Status and labels**
9. Status is `lk-stat`: a 6px dot and a word. Pills are kept for counts in tabs and for one live marker per page, at most 3 pills on a screen.
10. A change is `lk-delta`: a small triangle and a number, green or red only when the direction is good or bad. Spend going down is not red (`.plain`).
11. Never put a sentence in a pill. Never put jargon ("thin", "enough") in a pill. Say the number.

**Numbers and type**
12. Three number sizes only: 22px for a KPI (28px for the one hero number on a page), 18px in a wide row, 13px in a table. Weight 600 for the value, 400 to 500 for everything else.
13. Tabular figures everywhere. Right align every number column. Same decimals down a column (1.12x, 0.30x, never 1.1x beside 0.30x).
14. Column heads and small labels: 11px, uppercase, 0.04em tracking, muted. Section titles: 13px, weight 600, with a hairline under them (`lk-sec`). Page title 22px. Nothing else gets a size.
15. Muted text for context ("of $12,000", "goal 2.50x") sits on the same baseline as the number it explains.

**Surfaces**
16. Data sits in a flat panel: hairline border, 8px corner, no shadow (`lk-panel`, `lk-kpis`, `lk-wrows`). Shadows are for things that float: menus, the sheet, the primary button.
17. No card inside a card. A group inside a panel is a hairline and a small label.
18. One list, one panel. Rows are divided by hairlines, not by gaps between cards.

**Layout**
19. Each main chart or list gets its own full-width row. No two-up charts.
20. A list of brands, ads or pages is one item per full-width row, with the same columns in the same place for every item (uniform treatment of brands).
21. Say how a list is sorted in its header.

## The new War Room ladder

**Before:** four chunky coloured blocks (Cut 25%, Hold, Raise 25%, Raise 50%), a thick toggle-like marker, and "break-even 1.50x" printed off to the side. You learn which box, not how close to the next one.

**After (`lk-gauge` with zones, in pro-demo):**

- One line above: **1.92x** then in muted text "1.28x break-even. Store MER 3.39x". ROAS is not used here: this is a whole-store measure, so it is MER.
- One 8px track on a real scale: 0.8x to 1.6x of the brand's break-even. Every brand uses the same scale, so the marker positions compare across brands.
- Four zones as very light tints: cut (light red), hold (light grey), raise 25% and raise 50% (light greens). Only the zone the brand is in is drawn stronger.
- A 2px ink marker at the brand's value. It sits where the value is, so "1.28 against a 1.2 line" is visibly just past the line.
- Tick labels under the three boundaries with the brand's own numbers (Dartee: 1.50x, 1.80x, 2.10x). Break-even is now on the scale.
- Zone names under the ticks in faint text, the active one in ink.
- The call is written once, in words, in its own column: "Raise 25%. $3,200 to $4,000 a day", with Approve and Not now only on rows that need a yes.

The rule behind it (verified, memory note bfcm-meta-structure 11-22 and PR #314): 1.4x break-even raise 50%, 1.2x raise 25%, 1.0x to 1.2x hold, under 1.0x cut 25%; store MER under the hold line blocks a raise. The gauge draws exactly those lines. Not drawn yet: the store MER block. Suggest a second `.goal` tick or the words "blocked by store MER" in the call.

## The ring replacement

**Before:** a 56px ring with "75%" inside, beside "$8,940, goal $12,000".

**After:** "$8,940 of $12,000" then a 4px bar (`lk-gauge thin`) filled to 74.5%, with a 1px tick at where the day should be by now (pace). Under it: a `lk-delta` against last year and "ahead of pace" or "behind pace". The bar turns red only when behind pace. This adds information the ring could not show (pace) in a third of the space.

## One brand per row

Cole asked if one card per row would be better. Yes. In the demo each brand is one row about 105px tall with five fixed columns: brand and status, sales today against goal, new-customer MER against break-even (the gauge, widest column), ad spend today with the Meta limit, the call. Seven brands fit in about 800px with nothing squeezed, and the eye can run down any one column to compare brands. The hourly chart, orders and average order move to the row's opened state (not in the demo yet).

## New classes (all in look.css, section "round 7: pro")

| Class | Use |
|---|---|
| `lk-sec` (+ `.note`, `.act`) | Quiet section header: 13px title, muted note, right side links, hairline under |
| `lk-cap` | 11px uppercase label above a number or column |
| `lk-panel` (+ `.flush`) | Flat data surface: hairline, no shadow. `.flush` for a table that runs edge to edge |
| `lk-stat` (+ `.good .warn .bad .info .off .strong`) | Status as a 6px dot and a word. Replaces most pills |
| `lk-delta` (+ `.up .down .plain`, `.vs`) | Change as text with a small triangle. `.plain` when direction is not good or bad |
| `lk-kpis`, `lk-kpi` (+ `.l .v .s`, `.src`, `.lg`) | KPI strip in one panel with hairline dividers. Small label, 22px number, one context line |
| `lk-spark` (+ `.inline`, `.ln .cmp .ref .end`) | Thin sparkline, no fill. `.inline` for inside a table cell |
| `lk-gauge` (+ `.thin .tall`), `lk-gauge-track`, `.z` (`.bad .hold .good .good2 .on`), `.fill`, `.mark`, `.goal` | Bullet graph and range gauge. Zones as tints, measure as bar or 2px marker, goal as 1px tick. Positions set inline as percentages |
| `lk-gauge-ticks` (+ `.l .r .on`) | Tick labels under a gauge, each placed with `--at` |
| `lk-gauge-zones` (+ `.on`) | Zone names centred under each zone |
| `lk-gauge-row` | A value on the left, a gauge filling the rest of the line |
| `lk-dt` (+ `.num .name .sub .dim .neg .pos .strong`, `tr.total`, `th.sorted`, `.roomy`) | Compact data table: 36px hairline rows, right aligned tabular numbers, uppercase 11px heads |
| `lk-cellbar` (+ `.brand .bad .good`) | 4px flat bar inside a table cell, width with `--v` |
| `lk-wrows`, `lk-wrow` (+ `.head .on .dim`, `.who .cell .k .v .s .num .do`) | One item per full-width row. Columns set per page with `--cols` |
| `lk-call` (+ `.good .bad .warn`, `.do`) | The decision in words: bold verb, muted reason, optional buttons |
| `lk-phase` (+ `.done .now`) | Thin season track with a marker for today |
| `lk-plot` (+ `.gl .ax .tk .s1 .s2 .cmp .ref .ev .col .dot .dl .nt`) | Chart helpers on an svg: thin axes, solid faint gridlines, 1.5px series, direct labels |
| `lk-legend` (+ `.dash .sq`) | Legend as text with a line sample |
| `lk-read` (+ `.by`) | One plain sentence under a chart. Replaces the tinted AI strip |

Nothing above the round 7 line in look.css was changed (verified: the first 346 lines match the copy in prev/). Old classes (`lk-pill`, `lk-tile`, `lk-prog`, `lk-rank`, `lk-funnel`, `lk-take`) still work, so no mock breaks. Builders should stop reaching for them on data.

## What to rebuild first

1. War Room: `lk-phase`, then `lk-wrows` with the gauge. Fixes "dinky" and "squished" in one go.
2. Copy and On screen: swap every gradient bar for `lk-gauge tall`, every pill for text, cards for rows.
3. Team meeting: `lk-kpis`, log and rechecks as `lk-dt`.
4. Home, Meta, Customers: `lk-plot` charts, `lk-spark`, replace the three colour blocks.

## Not verified

- Stripe, Vercel, Mercury, Ramp, Triple Whale, Northbeam, Amplitude, PostHog and Attio were not opened today. The rules above match widely repeated descriptions of them and my own knowledge, not a fresh look.
- Linear and Stephen Few points come from search summaries of their own pages, not a full read.
- Pill counts per screen are estimates from the screenshots.
- How the current War Room mock sorts brands was read from the screenshot, not from the mock's source.
- The demo is light theme only. The new classes use the existing tokens so dark should follow, but it was not rendered.
- The demo was not checked at phone or tablet width. `lk-wrow` needs a stacked layout under about 900px.
- The gauge scale (0.8x to 1.6x of break-even) is my choice. A brand far above 1.6x pins to the right edge.
- All numbers in the demo are the mock's example numbers.
