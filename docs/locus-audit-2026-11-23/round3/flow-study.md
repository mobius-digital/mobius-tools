# Round 3: flow study. How WelLTV draws it, and Dartee's real numbers for our mocks

Date: 2026-11-24. Read only. Nothing was written, posted or changed in any system.
Sources: `round2/welltv-x.md`, 19 screenshots of Max's posts (session tool-results folder, files `mcp-claude-in-chrome-blob-*.jpg`, named below by their last six characters), `round3/journeys.md`, and the Triple Whale warehouse for darteegolf (`dartee-dev.myshopify.com`).

What Cole asked for, in short: (1) the flow picture (blocks joined by curved ribbons) for what people buy next, and the same picture for which ads and channels people clicked before buying; (2) big clear bars of when people order again; (3) phone and tablet that feel like an Apple app.

Every number below is marked **real** (pulled today from the warehouse) or **example** (made up to fill a gap, do not present as fact).

---

## 1. How WelLTV draws each chart

### 1a. "Customer journey paths" (the flow chart Cole means)

File: `m4vkyz`.

- **Type:** sankey. Four columns of blocks, curved ribbons between neighbouring columns. One white card, no filters visible in the shot.
- **Card header:** tiny grey capitals "1ST → 4TH ORDER PRODUCT FLOW", then the title "Customer journey paths" in bold. Top right, tiny grey capitals: "365,170 CUSTOMERS ACROSS 200 PATHS".
- **One-line read, as a pill under the title:** a coloured dot, "TOP LOYALTY FLOW", the product name in bold, "56 customers" in green, then "SAME PRODUCT, 4 ORDERS DEEP". On the right of the same row: "63 PRODUCTS GROUPED AS 'OTHER'".
- **Column headings (3 lines each, sitting over the column):** "1ST ORDER" in tiny capitals, "365K customers" in bold, then a small grey line that says how many dropped: "343K fewer in charted paths" (2nd), "22K fewer" (3rd), "792 fewer" (4th).
- **Blocks:** a narrow vertical bar (about 8px wide) per product, stacked with small gaps. 8 products plus a grey "Other" at the bottom. Height = customers.
- **Labels:** to the right of each bar, inside the ribbon area: product name in bold dark text, then the count in small grey monospace ("4.2K", "802").
- **Colour:** one family, blue-teal to green. Each product keeps its own shade in every column. "Other" is light grey.
- **Ribbons:** take the colour of the block they leave, at roughly 35 to 45% opacity, so crossings stay readable. Same-product ribbons run flat and thick; switches curve. "Other" ribbons are very pale grey and sit behind.
- **Drop-off is not drawn.** People who never order again are not a block. They are only the "343K fewer" caption. So column 1 only shows the roughly 25K who continue.
- **Scale is true across columns.** 2nd order (23K) fills the full height, 3rd order (848) is a sliver at the top, 4th order (56) is a hairline.

Why it reads well: one colour family, labels sit on the blocks (no legend to look up), the headline number per column is in the heading, and the pill tells you the single most useful path in words.

Where it is weak (fix these in ours):
- Columns 3 and 4 are too thin to read. Ours should give each column its own height scale, or a minimum block height, and say so ("each column scaled to itself").
- Hiding the people who stop makes repeat look bigger than it is. Ours should draw a grey "Did not order again" block per step. For Dartee that block is 86% of the people leaving column 1, so draw it compressed (a short hatched block) with the real number on it.

### 1b. "Distribution of days between orders" (the bars Cole means)

File: `470tph`.

- **Type:** bar chart (one bar per day, day 1 to day 89) plus a dashed running-total line on a second axis.
- **Header:** tiny capitals "ALL REPEAT ORDERS · 1-DAY BUCKETS", title, then the how-to-read line: "Bars = share of repeats landing in each window · dashed line = cumulative share reordered by that day." Top right: an amber pill tag naming the shape ("LONG-TAIL").
- **Bars:** pale green for all days, one dark green bar for the peak day. Bars near the peak are a mid green, fading to pale further out.
- **Axes:** left = share of repeat orders (0 to 4%). Right = running share (0 to 100%). X labels every second day ("1d, 3d, 5d").
- **The 50% marker:** a thin dashed vertical line where half have reordered, with a small "50%" tag at the top (day 21 in the shot). Some of Max's versions carry a second marker further right (likely 80%, not confirmed).
- **Legend, bottom left:** "Peak window" (dark square), "Other windows" (pale square), "Cumulative reordered" (dashed line). Bottom right, tiny capitals: "RIGHT AXIS = CUMULATIVE %".
- **The sentence under it:** "The peak window holds **12.2%** of repeat orders on its own, and **50%** of all repeats land by **day 21**. 20.7% of repeats take 100+ days." Numbers in bold, the day in green.

Why it reads well: one dark bar tells you the peak, one dashed line tells you the halfway day, and the sentence says both in words. You do not need the axes.

### 1c. "Days Until Churn" (same chart, with the full page around it)

Files: `nhlozc`, `wgqmmb`.

- **Page top:** green group label "SUBSCRIPTIONS", title, one sentence saying what the page answers (how long from subscription start to cancel, by product, by cadence, and why).
- **Filter row (one card, five dropdowns, each with a tiny capital label above):** Product, Started (Last 12 months), Cadence, Window (First 60d), Bucket (Daily).
- **Four tiles in one strip, each with a coloured left edge (red, orange, blue, purple):** "Churned subscriptions 11,603", "Avg days to churn 63.07 d", "Peak window 30-30 days" (sub-line "6.6% of churn here"), "Median (50%) day 39" (sub-line "half of churn by this day"). Each tile: tiny capital label, big number, one tiny grey line saying what it counts.
- **Chart:** identical grammar to 1b (pale bars, one dark peak bar at day 30, dashed running line, dashed 50% marker at day 39, same legend, same kind of sentence underneath).
- The red arrows and the green "Onboarding Period" box in the shot are Max's own notes for the post, not part of the app. They do show how the team uses it: mark the days where an email should go.

### 1d. "1 → 2 Repeat Purchase Time Between Orders" grid

File: `whwkhj`. This is a slide Max made from the app, not an app page.

- Dark slide, big white title. Two columns: "Clothing / Accessories" (charts outlined red) and "CPG (Beverage, supplement, etc)" (charts outlined blue).
- Under each column heading, two short lines that give the takeaway: "Biggest spike 4-7 days after purchase / Continues until day 14-21 ish" and "No major spike, consistent high purchases days 10-35 ish / Very low repeat orders first 5-7 days".
- Three small copies of the 1b chart per column (six in total), one per brand. Same axes, so the shapes can be compared by eye. One chart has a shaded band behind the peak days.

Why it reads well: the same chart six times, the takeaway written above, a colour outline saying which group. Use for Locus: an agency view that puts every brand's reorder shape side by side. Dartee is an accessories brand, and its real shape (section 4) matches Max's left column: the busiest stretch is the first two weeks.

### 1e. "Campaign Deep Dive"

File: `62dvji`.

- **Top:** a stacked bar chart, "Revenue over time", sub-label "19 SENDS · $49,926". One bar per send. Green = first-time buyers, purple = returning. Legend top right as two tick boxes (click to hide one).
- **Table under it, one row per campaign.** Columns: tick box, Campaign, Sent (sortable), Recipients, Revenue, First-time $, Returning $, Audience mix, Open, Click, CVR, Rev / recip.
- **In-cell bars:** every money cell has a thin bar under the number (grey track, green fill) so the column can be scanned without reading.
- **Audience mix:** a two-colour split bar (green + purple) with "60% new" under it.
- **Open rate:** a green pill, darker = better.

Why it reads well: the picture on top and the table use the same two colours, and the table can be read as bars. Use for Locus: the same row design for the ads inside a path (thumbnail, orders, a split bar for new against returning).

### 1f. "First-Order Subscription Take Rate"

Files: `w75c86` (page top), `b20irg` (table lower down).

- **Page top:** green label "SUBSCRIPTIONS", title, one sentence. Top right: a source chip ("RECHARGE") and one date dropdown ("Last 24 months").
- **Four tiles:** "First-order take rate 42.5%", "New customers 41,584", "Started on subscription 17,669", "Take-rate trend +5.9%". A tiny grey line under each.
- **One-line read in a pale band between tiles and chart:** "Your biggest acquirer, [product], brings **20,023** new customers at a **47.1%** first-order take rate versus the **42.5%** store average."
- **Chart "Take rate over time":** monthly stacked bars (green = started on a subscription, grey = did not) on the left axis, a black line with dots for the rate on the right axis. Legend centred under the chart.
- **Below:** a bubble chart (x = new customers on a log scale, y = take rate, dashed line = store average, one-line how-to-read under it), then a table "By first-order product" with search, row count, Dense, Columns, CSV, in-cell bars, a totals row, and a note "≥ 25 new customers" (thin rows left out).

### 1g. Also seen, worth copying

- A **sideways ranked bar chart** in a Slack shot (`iwrdbd`): one green bar per first-order product, longest on top, value at the bar end. This may be part of the "sideways chart" Cole remembers.
- **KPI tiles with a sparkline** inside and a source chip (SHOPIFY, RECHARGE) top right (`y1m84s`).
- **One split bar + three rows** for "who" (`2tw7bv`): a single horizontal bar cut in 3 colours, then a 3-row table with a coloured dot per row.

### 1h. The shared grammar (what makes all of them read at a glance)

1. Tiny capital label, bold title, one sentence that says what the page answers.
2. One filter row. Never more than five controls.
3. Four tiles. Big number, tiny line that says what it counts.
4. One chart per card, with a how-to-read line under the title.
5. One accent: everything pale, the one thing that matters dark.
6. Labels on the marks, legend only as a backup.
7. A sentence under the chart that reads it out, key numbers bold.
8. Thin or small groups are greyed and tagged "thin", never hidden silently.

### 1i. Phone and tablet notes for these charts (Cole: "its own iPhone app")

These are design directions from me, not findings.

- **Phone, flow chart:** do not shrink four columns to 390px. Show two columns at a time (1st → 2nd) at full width, with a segmented control on top ("1 → 2", "2 → 3", "3 → 4") and a sideways swipe between steps. Tap a block: the other ribbons fade, and a bottom sheet slides up with the list ("Shadow Storm Black, then: another belt 63, ball marker 5...").
- **Phone, bars:** weekly buckets by default, a toggle for daily. The 50% marker stays. On a phone the sentence sits above the chart, because it is the answer.
- **Phone chrome:** large title that shrinks on scroll, tiles as a 2 x 2 grid, filters as a chip row that opens bottom sheets, tab bar at the bottom, safe-area padding, 44pt touch targets, no hover states.
- **Tablet:** all four columns fit. Put the tapped block's detail in a side panel on the right instead of a sheet.

---

## 2. Flow A: what Dartee customers buy next (orders 1 to 4)

**All numbers in this section are real**, pulled 2026-11-24 from `orders_table`, except the days in 2b, which are real but from a wider base (said there).

How it was counted:
- Shopify orders only, paying orders only (`gross_product_sales > 0`), ranked per customer by `created_at`, history read from 2020-01-01 to 2026-11-23.
- **Only customers whose first order is 2025-07-01 or later** (5,958 customers). Before that date about 90% of orders have no product name in the warehouse (`journeys.md` section 1b).
- An order's product = the name of its highest-priced line.
- Caveat: recent customers have had less time to come back, so "did not order again" is overstated for anyone who first bought in the last few months.
- Totals check against a separate count: 5,958 / 807 / 198 / 64 customers reach order 1 / 2 / 3 / 4.

Headline tiles (real): 5,958 customers. 807 (13.5%) ordered a 2nd time. 198 a 3rd. 64 a 4th.

### 2a. Product view (top 6 products by first order, plus Other)

"Other" here = every other belt colour plus ball markers, hats and gloves.

Blocks per column

| Block | 1st order | 2nd order | 3rd order | 4th order |
|---|---|---|---|---|
| Shadow Storm Black | 877 | 49 | 5 | 1 |
| Midnight Black Caiman | 638 | 62 | 16 | 3 |
| Storm Trooper White | 593 | 36 | 0 | 1 |
| Albino Gator | 374 | 40 | 6 | 1 |
| Sahara Sunset | 337 | 51 | 14 | 7 |
| Bayou Brown Gator | 319 | 39 | 8 | 5 |
| Other | 2820 | 530 | 149 | 46 |
| **Total in column** | **5958** | **807** | **198** | **64** |
| Stopped after this order (grey block in the next column) | 5151 | 609 | 134 | n/a |

Links, order 1 to order 2

| From (order 1) | To (order 2) | Customers |
|---|---|---|
| Shadow Storm Black | Shadow Storm Black | 16 |
| Shadow Storm Black | Midnight Black Caiman | 2 |
| Shadow Storm Black | Storm Trooper White | 10 |
| Shadow Storm Black | Albino Gator | 5 |
| Shadow Storm Black | Sahara Sunset | 1 |
| Shadow Storm Black | Bayou Brown Gator | 2 |
| Shadow Storm Black | Other | 35 |
| Shadow Storm Black | Did not order again | 806 |
| Midnight Black Caiman | Midnight Black Caiman | 9 |
| Midnight Black Caiman | Storm Trooper White | 4 |
| Midnight Black Caiman | Albino Gator | 6 |
| Midnight Black Caiman | Sahara Sunset | 5 |
| Midnight Black Caiman | Bayou Brown Gator | 5 |
| Midnight Black Caiman | Other | 65 |
| Midnight Black Caiman | Did not order again | 544 |
| Storm Trooper White | Shadow Storm Black | 8 |
| Storm Trooper White | Midnight Black Caiman | 5 |
| Storm Trooper White | Storm Trooper White | 9 |
| Storm Trooper White | Albino Gator | 1 |
| Storm Trooper White | Sahara Sunset | 2 |
| Storm Trooper White | Bayou Brown Gator | 2 |
| Storm Trooper White | Other | 31 |
| Storm Trooper White | Did not order again | 535 |
| Albino Gator | Shadow Storm Black | 3 |
| Albino Gator | Midnight Black Caiman | 8 |
| Albino Gator | Storm Trooper White | 2 |
| Albino Gator | Albino Gator | 4 |
| Albino Gator | Sahara Sunset | 4 |
| Albino Gator | Bayou Brown Gator | 5 |
| Albino Gator | Other | 40 |
| Albino Gator | Did not order again | 308 |
| Sahara Sunset | Midnight Black Caiman | 3 |
| Sahara Sunset | Storm Trooper White | 1 |
| Sahara Sunset | Albino Gator | 1 |
| Sahara Sunset | Sahara Sunset | 4 |
| Sahara Sunset | Bayou Brown Gator | 4 |
| Sahara Sunset | Other | 30 |
| Sahara Sunset | Did not order again | 294 |
| Bayou Brown Gator | Shadow Storm Black | 1 |
| Bayou Brown Gator | Midnight Black Caiman | 6 |
| Bayou Brown Gator | Storm Trooper White | 2 |
| Bayou Brown Gator | Sahara Sunset | 2 |
| Bayou Brown Gator | Bayou Brown Gator | 6 |
| Bayou Brown Gator | Other | 34 |
| Bayou Brown Gator | Did not order again | 268 |
| Other | Shadow Storm Black | 21 |
| Other | Midnight Black Caiman | 29 |
| Other | Storm Trooper White | 8 |
| Other | Albino Gator | 23 |
| Other | Sahara Sunset | 33 |
| Other | Bayou Brown Gator | 15 |
| Other | Other | 295 |
| Other | Did not order again | 2396 |

Links, order 2 to order 3

| From (order 2) | To (order 3) | Customers |
|---|---|---|
| Shadow Storm Black | Shadow Storm Black | 1 |
| Shadow Storm Black | Other | 3 |
| Shadow Storm Black | Did not order again | 45 |
| Midnight Black Caiman | Midnight Black Caiman | 2 |
| Midnight Black Caiman | Sahara Sunset | 1 |
| Midnight Black Caiman | Bayou Brown Gator | 1 |
| Midnight Black Caiman | Other | 14 |
| Midnight Black Caiman | Did not order again | 44 |
| Storm Trooper White | Albino Gator | 1 |
| Storm Trooper White | Bayou Brown Gator | 1 |
| Storm Trooper White | Other | 6 |
| Storm Trooper White | Did not order again | 28 |
| Albino Gator | Midnight Black Caiman | 3 |
| Albino Gator | Albino Gator | 1 |
| Albino Gator | Other | 10 |
| Albino Gator | Did not order again | 26 |
| Sahara Sunset | Midnight Black Caiman | 1 |
| Sahara Sunset | Sahara Sunset | 2 |
| Sahara Sunset | Other | 7 |
| Sahara Sunset | Did not order again | 41 |
| Bayou Brown Gator | Midnight Black Caiman | 2 |
| Bayou Brown Gator | Bayou Brown Gator | 1 |
| Bayou Brown Gator | Other | 4 |
| Bayou Brown Gator | Did not order again | 32 |
| Other | Shadow Storm Black | 4 |
| Other | Midnight Black Caiman | 8 |
| Other | Albino Gator | 4 |
| Other | Sahara Sunset | 11 |
| Other | Bayou Brown Gator | 5 |
| Other | Other | 105 |
| Other | Did not order again | 393 |

Links, order 3 to order 4

| From (order 3) | To (order 4) | Customers |
|---|---|---|
| Shadow Storm Black | Other | 1 |
| Shadow Storm Black | Did not order again | 4 |
| Midnight Black Caiman | Sahara Sunset | 1 |
| Midnight Black Caiman | Other | 3 |
| Midnight Black Caiman | Did not order again | 12 |
| Albino Gator | Other | 1 |
| Albino Gator | Did not order again | 5 |
| Sahara Sunset | Midnight Black Caiman | 1 |
| Sahara Sunset | Other | 1 |
| Sahara Sunset | Did not order again | 12 |
| Bayou Brown Gator | Storm Trooper White | 1 |
| Bayou Brown Gator | Other | 2 |
| Bayou Brown Gator | Did not order again | 5 |
| Other | Shadow Storm Black | 1 |
| Other | Midnight Black Caiman | 2 |
| Other | Albino Gator | 1 |
| Other | Sahara Sunset | 6 |
| Other | Bayou Brown Gator | 5 |
| Other | Other | 38 |
| Other | Did not order again | 96 |

Read (real): for the six named belts, coming back for the same colour is rare (Shadow Storm Black: 71 came back, 16 for the same belt). People come back for a different colour.

Design warning: at product level "Other" is 47% of column 1 and 66% of column 2. Dartee sells about 34 belt colours, so six names cannot carry the picture. The category view below is the cleaner story, and the best picture for Dartee is likely the mixed set described in 2c.

### 2b. Category view (5 blocks)

Golf Belt = any belt. Ball marker includes marker packs.

Blocks per column

| Block | 1st order | 2nd order | 3rd order | 4th order |
|---|---|---|---|---|
| Golf Belt | 5756 | 674 | 154 | 50 |
| Ball marker | 49 | 82 | 29 | 8 |
| Golf hat | 74 | 29 | 8 | 3 |
| Golf Glove | 9 | 19 | 6 | 3 |
| Other | 70 | 3 | 1 | 0 |
| **Total in column** | **5958** | **807** | **198** | **64** |
| Stopped after this order (grey block in the next column) | 5151 | 609 | 134 | n/a |

Links, order 1 to order 2

| From (order 1) | To (order 2) | Customers |
|---|---|---|
| Golf Belt | Golf Belt | 661 |
| Golf Belt | Ball marker | 79 |
| Golf Belt | Golf hat | 19 |
| Golf Belt | Golf Glove | 17 |
| Golf Belt | Other | 3 |
| Golf Belt | Did not order again | 4977 |
| Ball marker | Golf Belt | 3 |
| Ball marker | Ball marker | 1 |
| Ball marker | Golf hat | 1 |
| Ball marker | Did not order again | 44 |
| Golf hat | Golf Belt | 1 |
| Golf hat | Golf hat | 9 |
| Golf hat | Golf Glove | 1 |
| Golf hat | Did not order again | 63 |
| Golf Glove | Golf Belt | 1 |
| Golf Glove | Golf Glove | 1 |
| Golf Glove | Did not order again | 7 |
| Other | Golf Belt | 8 |
| Other | Ball marker | 2 |
| Other | Did not order again | 60 |

Links, order 2 to order 3

| From (order 2) | To (order 3) | Customers |
|---|---|---|
| Golf Belt | Golf Belt | 138 |
| Golf Belt | Ball marker | 24 |
| Golf Belt | Golf hat | 3 |
| Golf Belt | Golf Glove | 3 |
| Golf Belt | Other | 1 |
| Golf Belt | Did not order again | 505 |
| Ball marker | Golf Belt | 11 |
| Ball marker | Ball marker | 4 |
| Ball marker | Did not order again | 67 |
| Golf hat | Golf Belt | 2 |
| Golf hat | Golf hat | 5 |
| Golf hat | Did not order again | 22 |
| Golf Glove | Golf Belt | 3 |
| Golf Glove | Ball marker | 1 |
| Golf Glove | Golf Glove | 3 |
| Golf Glove | Did not order again | 12 |
| Other | Did not order again | 3 |

Links, order 3 to order 4

| From (order 3) | To (order 4) | Customers |
|---|---|---|
| Golf Belt | Golf Belt | 41 |
| Golf Belt | Ball marker | 4 |
| Golf Belt | Golf hat | 2 |
| Golf Belt | Did not order again | 107 |
| Ball marker | Golf Belt | 9 |
| Ball marker | Ball marker | 4 |
| Ball marker | Did not order again | 16 |
| Golf hat | Golf hat | 1 |
| Golf hat | Did not order again | 7 |
| Golf Glove | Golf Glove | 3 |
| Golf Glove | Did not order again | 3 |
| Other | Did not order again | 1 |

Read (real): 661 of the 807 second orders (82%) are belt then belt. The main add-on is the ball marker: 79 belt buyers bought a marker next. Markers are bought second more often than first (82 as a 2nd order against 49 as a 1st).

Days for the ribbon hover (real, but from a wider base: all customers since Jan 2024, `journeys.md` 1b): belt → belt median 41 days; belt → ball marker 34; belt → hat 14; belt → glove 29. The per-ribbon medians for the July 2025 group were not pulled (three query shapes failed with a generic error).

### 2c. Full detail (11 blocks) to build any grouping

Real. Blocks: the six named belts, "Other belts", "Ball marker", "Golf hat", "Golf Glove", "Other". Format: `from_order,from_block,to_block,customers`. A suggested mixed set for the mock: the 6 named belts + Other belts + Add-ons (marker, hat, glove merged) = 8 blocks, all derivable from this list.

```
1,Albino Gator,Did not order again,308
1,Albino Gator,Other belts,30
1,Albino Gator,Midnight Black Caiman,8
1,Albino Gator,Ball marker,6
1,Albino Gator,Bayou Brown Gator,5
1,Albino Gator,Albino Gator,4
1,Albino Gator,Sahara Sunset,4
1,Albino Gator,Golf Glove,3
1,Albino Gator,Shadow Storm Black,3
1,Albino Gator,Storm Trooper White,2
1,Albino Gator,Golf hat,1
1,Ball marker,Did not order again,44
1,Ball marker,Other belts,2
1,Ball marker,Ball marker,1
1,Ball marker,Bayou Brown Gator,1
1,Ball marker,Golf hat,1
1,Bayou Brown Gator,Did not order again,268
1,Bayou Brown Gator,Other belts,24
1,Bayou Brown Gator,Ball marker,7
1,Bayou Brown Gator,Bayou Brown Gator,6
1,Bayou Brown Gator,Midnight Black Caiman,6
1,Bayou Brown Gator,Golf hat,2
1,Bayou Brown Gator,Sahara Sunset,2
1,Bayou Brown Gator,Storm Trooper White,2
1,Bayou Brown Gator,Golf Glove,1
1,Bayou Brown Gator,Shadow Storm Black,1
1,Golf Glove,Did not order again,7
1,Golf Glove,Golf Glove,1
1,Golf Glove,Other belts,1
1,Golf hat,Did not order again,63
1,Golf hat,Golf hat,9
1,Golf hat,Golf Glove,1
1,Golf hat,Sahara Sunset,1
1,Midnight Black Caiman,Did not order again,544
1,Midnight Black Caiman,Other belts,42
1,Midnight Black Caiman,Ball marker,19
1,Midnight Black Caiman,Midnight Black Caiman,9
1,Midnight Black Caiman,Albino Gator,6
1,Midnight Black Caiman,Bayou Brown Gator,5
1,Midnight Black Caiman,Sahara Sunset,5
1,Midnight Black Caiman,Golf Glove,4
1,Midnight Black Caiman,Storm Trooper White,4
1,Other,Did not order again,60
1,Other,Other belts,5
1,Other,Ball marker,2
1,Other,Albino Gator,1
1,Other,Midnight Black Caiman,1
1,Other,Storm Trooper White,1
1,Other belts,Did not order again,2222
1,Other belts,Other belts,218
1,Other belts,Ball marker,34
1,Other belts,Sahara Sunset,32
1,Other belts,Midnight Black Caiman,28
1,Other belts,Albino Gator,22
1,Other belts,Shadow Storm Black,21
1,Other belts,Bayou Brown Gator,14
1,Other belts,Golf hat,10
1,Other belts,Golf Glove,8
1,Other belts,Storm Trooper White,7
1,Other belts,Other,2
1,Sahara Sunset,Did not order again,294
1,Sahara Sunset,Other belts,25
1,Sahara Sunset,Ball marker,4
1,Sahara Sunset,Bayou Brown Gator,4
1,Sahara Sunset,Sahara Sunset,4
1,Sahara Sunset,Midnight Black Caiman,3
1,Sahara Sunset,Albino Gator,1
1,Sahara Sunset,Golf hat,1
1,Sahara Sunset,Storm Trooper White,1
1,Shadow Storm Black,Did not order again,806
1,Shadow Storm Black,Other belts,27
1,Shadow Storm Black,Shadow Storm Black,16
1,Shadow Storm Black,Storm Trooper White,10
1,Shadow Storm Black,Albino Gator,5
1,Shadow Storm Black,Ball marker,5
1,Shadow Storm Black,Bayou Brown Gator,2
1,Shadow Storm Black,Golf hat,2
1,Shadow Storm Black,Midnight Black Caiman,2
1,Shadow Storm Black,Golf Glove,1
1,Shadow Storm Black,Sahara Sunset,1
1,Storm Trooper White,Did not order again,535
1,Storm Trooper White,Other belts,23
1,Storm Trooper White,Storm Trooper White,9
1,Storm Trooper White,Shadow Storm Black,8
1,Storm Trooper White,Midnight Black Caiman,5
1,Storm Trooper White,Ball marker,4
1,Storm Trooper White,Golf hat,3
1,Storm Trooper White,Bayou Brown Gator,2
1,Storm Trooper White,Sahara Sunset,2
1,Storm Trooper White,Albino Gator,1
1,Storm Trooper White,Other,1
2,Albino Gator,Did not order again,26
2,Albino Gator,Other belts,7
2,Albino Gator,Ball marker,3
2,Albino Gator,Midnight Black Caiman,3
2,Albino Gator,Albino Gator,1
2,Ball marker,Did not order again,67
2,Ball marker,Other belts,7
2,Ball marker,Ball marker,4
2,Ball marker,Midnight Black Caiman,2
2,Ball marker,Sahara Sunset,1
2,Ball marker,Shadow Storm Black,1
2,Bayou Brown Gator,Did not order again,32
2,Bayou Brown Gator,Ball marker,2
2,Bayou Brown Gator,Midnight Black Caiman,2
2,Bayou Brown Gator,Other belts,2
2,Bayou Brown Gator,Bayou Brown Gator,1
2,Golf Glove,Did not order again,12
2,Golf Glove,Golf Glove,3
2,Golf Glove,Ball marker,1
2,Golf Glove,Bayou Brown Gator,1
2,Golf Glove,Other belts,1
2,Golf Glove,Shadow Storm Black,1
2,Golf hat,Did not order again,22
2,Golf hat,Golf hat,5
2,Golf hat,Other belts,1
2,Golf hat,Sahara Sunset,1
2,Midnight Black Caiman,Did not order again,44
2,Midnight Black Caiman,Other belts,10
2,Midnight Black Caiman,Ball marker,3
2,Midnight Black Caiman,Midnight Black Caiman,2
2,Midnight Black Caiman,Bayou Brown Gator,1
2,Midnight Black Caiman,Golf hat,1
2,Midnight Black Caiman,Sahara Sunset,1
2,Other,Did not order again,3
2,Other belts,Did not order again,289
2,Other belts,Other belts,65
2,Other belts,Ball marker,12
2,Other belts,Sahara Sunset,9
2,Other belts,Midnight Black Caiman,6
2,Other belts,Albino Gator,4
2,Other belts,Bayou Brown Gator,4
2,Other belts,Golf Glove,3
2,Other belts,Golf hat,2
2,Other belts,Shadow Storm Black,2
2,Other belts,Other,1
2,Sahara Sunset,Did not order again,41
2,Sahara Sunset,Other belts,4
2,Sahara Sunset,Ball marker,3
2,Sahara Sunset,Sahara Sunset,2
2,Sahara Sunset,Midnight Black Caiman,1
2,Shadow Storm Black,Did not order again,45
2,Shadow Storm Black,Other belts,2
2,Shadow Storm Black,Ball marker,1
2,Shadow Storm Black,Shadow Storm Black,1
2,Storm Trooper White,Did not order again,28
2,Storm Trooper White,Other belts,6
2,Storm Trooper White,Albino Gator,1
2,Storm Trooper White,Bayou Brown Gator,1
3,Albino Gator,Did not order again,5
3,Albino Gator,Other belts,1
3,Ball marker,Did not order again,16
3,Ball marker,Other belts,7
3,Ball marker,Ball marker,4
3,Ball marker,Bayou Brown Gator,2
3,Bayou Brown Gator,Did not order again,5
3,Bayou Brown Gator,Ball marker,1
3,Bayou Brown Gator,Other belts,1
3,Bayou Brown Gator,Storm Trooper White,1
3,Golf Glove,Golf Glove,3
3,Golf Glove,Did not order again,3
3,Golf hat,Did not order again,7
3,Golf hat,Golf hat,1
3,Midnight Black Caiman,Did not order again,12
3,Midnight Black Caiman,Other belts,2
3,Midnight Black Caiman,Ball marker,1
3,Midnight Black Caiman,Sahara Sunset,1
3,Other,Did not order again,1
3,Other belts,Did not order again,69
3,Other belts,Other belts,19
3,Other belts,Sahara Sunset,6
3,Other belts,Bayou Brown Gator,3
3,Other belts,Ball marker,2
3,Other belts,Golf hat,2
3,Other belts,Midnight Black Caiman,2
3,Other belts,Albino Gator,1
3,Other belts,Shadow Storm Black,1
3,Sahara Sunset,Did not order again,12
3,Sahara Sunset,Midnight Black Caiman,1
3,Sahara Sunset,Other belts,1
3,Shadow Storm Black,Did not order again,4
3,Shadow Storm Black,Other belts,1
```

---

## 3. Flow B: which channels people clicked before buying (Dartee, last 30 days)

**Real unless marked example.** `pixel_orders_table`, `model = 'Linear All'`, order dates 2026-10-25 to 2026-11-23, 430 pixel-tracked orders.

How it was counted:
- Touches sorted by click time per order. The same channel twice in a row is folded into one step.
- Channels: Meta = `facebook-ads`. Google = `google-ads`. Email = `klaviyo`. Organic and social = `organic_and_social`. Direct = `Direct`. Other = everything else (Triple Whale's "Excluded" 47 orders, Shop app 23, and a few small ones).
- Found today: this model gives one row per channel per order for paid channels (Meta: 237 rows, 237 orders). So a "touch" here means "a channel the order clicked", not every single click. That mostly settles one open question in `journeys.md`.
- Clicks only. Ad views with no click are not in it.

### Bought after how many touches (real)

| Touches before buying | Orders | Share |
|---|---|---|
| 1 | 279 | 65% |
| 2 | 71 | 17% |
| 3 | 49 | 11% |
| 4 or more | 31 | 7% |

(`journeys.md` shows 277 / 72 / 46 / 35 because it kept the small channels separate. Same data.)

Orders that touched each channel at any step (real): Meta 223, Google 143, Organic and social 99, Other 83, Email 75, Direct 28.

### Blocks and links (real)

| Block | Touch 1 | Touch 2 | Touch 3 |
|---|---|---|---|
| Meta | 144 | 53 | 26 |
| Google | 94 | 31 | 18 |
| Email | 32 | 29 | 14 |
| Organic and social | 67 | 22 | 20 |
| Direct | 28 | 0 | 0 |
| Other | 65 | 16 | 2 |
| **Orders reaching this touch** | **430** | **151** | **80** |

Links out of touch 1

| From (touch 1) | To | Orders |
|---|---|---|
| Meta | Google (touch 2) | 16 |
| Meta | Email (touch 2) | 8 |
| Meta | Organic and social (touch 2) | 5 |
| Meta | Other (touch 2) | 4 |
| Meta | Bought | 111 |
| Google | Meta (touch 2) | 15 |
| Google | Email (touch 2) | 11 |
| Google | Organic and social (touch 2) | 13 |
| Google | Other (touch 2) | 4 |
| Google | Bought | 51 |
| Email | Meta (touch 2) | 14 |
| Email | Google (touch 2) | 4 |
| Email | Organic and social (touch 2) | 4 |
| Email | Bought | 10 |
| Organic and social | Meta (touch 2) | 22 |
| Organic and social | Google (touch 2) | 11 |
| Organic and social | Email (touch 2) | 10 |
| Organic and social | Other (touch 2) | 8 |
| Organic and social | Bought | 16 |
| Direct | Bought | 28 |
| Other | Meta (touch 2) | 2 |
| Other | Bought | 63 |

Links out of touch 2

| From (touch 2) | To | Orders |
|---|---|---|
| Meta | Google (touch 3) | 11 |
| Meta | Email (touch 3) | 5 |
| Meta | Organic and social (touch 3) | 6 |
| Meta | Other (touch 3) | 1 |
| Meta | Bought | 30 |
| Google | Meta (touch 3) | 6 |
| Google | Email (touch 3) | 4 |
| Google | Organic and social (touch 3) | 3 |
| Google | Other (touch 3) | 1 |
| Google | Bought | 17 |
| Email | Meta (touch 3) | 9 |
| Email | Google (touch 3) | 4 |
| Email | Organic and social (touch 3) | 6 |
| Email | Bought | 10 |
| Organic and social | Meta (touch 3) | 9 |
| Organic and social | Google (touch 3) | 3 |
| Organic and social | Email (touch 3) | 3 |
| Organic and social | Bought | 7 |
| Other | Meta (touch 3) | 2 |
| Other | Email (touch 3) | 2 |
| Other | Organic and social (touch 3) | 5 |
| Other | Bought | 7 |

Links out of touch 3

| From (touch 3) | To | Orders |
|---|---|---|
| Meta | Bought | 16 |
| Meta | Bought after more touches | 10 |
| Google | Bought | 13 |
| Google | Bought after more touches | 5 |
| Email | Bought | 10 |
| Email | Bought after more touches | 4 |
| Organic and social | Bought | 8 |
| Organic and social | Bought after more touches | 12 |
| Other | Bought | 2 |

Draw it as four columns: Touch 1, Touch 2, Touch 3, Bought. "Bought" is one tall block on the right that every ribbon ends in (430 orders). "Bought after more touches" (31 orders had a 4th touch or more) can be a thin dotted ribbon into the same Bought block.

### Top paths in words (real)

| Path | Orders |
|---|---|
| Meta → bought | 111 |
| Other → bought | 63 |
| Google → bought | 51 |
| Direct → bought | 28 |
| Organic and social → bought | 16 |
| Meta → Google → bought | 13 |
| Organic and social → Meta → bought | 11 |
| Google → Meta → bought | 11 |
| Email → bought | 10 |
| Email → Meta → bought | 8 |
| Meta → Email → bought | 7 |
| Google → Organic and social → bought | 5 |
| Google → Organic and social → Meta → bought | 5 |
| Organic and social → Meta → Google → bought | 5 |

One-line read for the pill (real): "Meta is the first click on 144 of 430 orders and closes 111 of them alone. When a Meta click is followed by something else, it is most often Google (16)."

### Ads inside the top paths (real)

Path "Meta → bought" (111 orders), top ads:

| Campaign | Ad | Orders |
|---|---|---|
| BFCM 2026 | E38, Still | 21 |
| BFCM 2026 | 418-16, Still | 18 |
| [MD] CBO # 2 | 373 - 15 | 11 |
| BFCM 2026 | 418-34, Still | 5 |
| BFCM 2026 | E36, Still | 5 |

Path "Google → bought" (51 orders), top campaigns (Pmax rows carry no ad name):

| Campaign | Ad | Orders |
|---|---|---|
| Search, General | "Men's Golf Belts Available In Black, Tan, White..." | 21 |
| [MD] Pmax, Belts | (none) | 17 |
| [MD] Pmax, FDO, TOF, NB | (none) | 8 |

Path "Meta → Google → bought" (13 orders). Every one ends on the same Google search ad (Search, General, "Men's Golf Belts..."):

| Meta ad clicked first | Orders |
|---|---|
| BFCM 2026, 418-16, Still | 5 |
| BFCM 2026, E38, Still | 2 |
| BFCM 2026, E25, Still | 2 |

Not pulled: days from first click to order per path. For the mock use **example** values: Meta → bought "same day"; Meta → Google → bought "about 1 day" (`journeys.md` has a real 1.2 days for the 418-16 pair); Email → Meta → bought "long gap, old email click" (`journeys.md` has a real 174 days for one pair).

---

## 4. Bars: days between a first and a second order (Dartee)

**All real.** `orders_table`, Shopify paying orders, first orders from 2022-10-13 (the earliest in the table) to 2026-11-23. Product names are not needed here, so the full history is used.

Tiles (real):
- Customers with a paid Shopify order: 11,185. Came back at least once: 1,573 (14.1%).
- **Half of repeat buyers have reordered by day 55.** (Exact median. Running count at day 55 = 787 of 1,573.)
- Middle half: day 13 to day 185. 80% by day 249.
- 937 (59.6%) reorder inside 90 days. 636 (40.4%) take longer.
- Peak day: same day (70). Next peak: day 7 (41). Peak week: days 1 to 7 (171), almost tied with days 8 to 14 (169).
- Among only those who reorder inside 90 days, half have done so by day 19.

### Buckets (real)

| Bucket | Customers | Share of all repeat buyers | Running share |
|---|---|---|---|
| Same day | 70 | 4.5% | 4.5% |
| Day 1 to 7 | 171 | 10.9% | 15.3% |
| Day 8 to 14 | 169 | 10.7% | 26.1% |
| Day 15 to 21 | 95 | 6.0% | 32.1% |
| Day 22 to 30 | 98 | 6.2% | 38.3% |
| Day 31 to 45 | 115 | 7.3% | 45.6% |
| Day 46 to 60 | 106 | 6.7% | 52.4% |
| Day 61 to 75 | 61 | 3.9% | 56.3% |
| Day 76 to 90 | 52 | 3.3% | 59.6% |
| After day 90 | 636 | 40.4% | 100% |

### Weekly bars (real). Same day (70) is drawn as its own bar.

| Week | Days | Customers |
|---|---|---|
| 1 | 1 to 7 | 171 |
| 2 | 8 to 14 | 169 |
| 3 | 15 to 21 | 95 |
| 4 | 22 to 28 | 83 |
| 5 | 29 to 35 | 58 |
| 6 | 36 to 42 | 47 |
| 7 | 43 to 49 | 60 |
| 8 | 50 to 56 | 40 |
| 9 | 57 to 63 | 43 |
| 10 | 64 to 70 | 33 |
| 11 | 71 to 77 | 19 |
| 12 | 78 to 84 | 26 |
| 13 (short) | 85 to 90 | 23 |

### Daily bars, day 0 to 90 (real). Format `day:customers`.

```
0:70, 1:17, 2:22, 3:16, 4:22, 5:24, 6:29, 7:41, 8:36, 9:29, 10:24, 11:23, 12:25, 13:18, 14:14,
15:17, 16:16, 17:15, 18:8, 19:13, 20:19, 21:7, 22:11, 23:7, 24:11, 25:16, 26:12, 27:13, 28:13, 29:10, 30:5,
31:11, 32:3, 33:14, 34:5, 35:10, 36:6, 37:7, 38:10, 39:9, 40:5, 41:4, 42:6, 43:8, 44:10, 45:7,
46:10, 47:8, 48:8, 49:9, 50:10, 51:6, 52:3, 53:2, 54:7, 55:6, 56:6, 57:5, 58:9, 59:9, 60:8,
61:1, 62:3, 63:8, 64:7, 65:4, 66:4, 67:6, 68:2, 69:5, 70:5, 71:1, 72:4, 73:3, 74:4, 75:4,
76:1, 77:2, 78:6, 79:3, 80:5, 81:3, 82:1, 83:4, 84:4, 85:1, 86:3, 87:2, 88:8, 89:4, 90:5
after day 90: 636
```

How to draw it like Max: pale bars, days 1 to 14 in the mid shade, day 7 dark (the peak after same day), a dashed running line on the right axis reaching 59.6% at day 90, a dashed vertical marker at day 55 tagged "50%". Sentence under it (real numbers): "Half of Dartee's repeat buyers are back by **day 55**. The busiest window is the first two weeks: **340** of 1,573 reorder between day 1 and day 14."

---

## 5. Not pulled, and gaps

- **LTV curve:** not pulled in this pass. Locus already holds LTV by days on the Customers page (`journeys.md` section 2). For the mock, use that page's numbers or mark the curve **example**.
- **Median days per ribbon for the July 2025 group:** not pulled (query errors). The Jan 2024 base medians in 2b are real.
- **Days from first click to order per channel path:** not pulled. Example values given in section 3.
- **"Excluded" (47 orders)** sits inside "Other". Its meaning is still unchecked (Triple Whale's label).
- **Pixel orders (430) against all Shopify orders for the same 30 days:** still not compared.
- The Meta ad list also holds creator ads with the creator's name in the ad name (4 orders or fewer each). They are left out of the tables above; keep them out of any client-facing mock.
