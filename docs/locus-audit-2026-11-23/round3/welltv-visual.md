# WelLTV: how it balances pictures and words, and the rules Locus should copy

Written 2026-11-24. Read only. Nothing was changed in any system.

## The answer first

1. WelLTV is not a low-word app. Its worst screen (Unsubscribes) shows about 170 words of sentences at once. Our mocks show about 110 to 150 words per screen height. The word count is close. That surprised me.
2. The real gap is words per chart. WelLTV puts a number or a chart next to every paragraph: roughly 40 to 60 words of sentences per chart. Our Customers mock has about 330 words and one chart. Live now and Suggestions have about 320 and 310 words and no chart at all.
3. WelLTV's sentences are small and grey (they recede). Ours are body size, dark, and one sits in a coloured banner at the top of every page, so the first thing the eye lands on is a paragraph.
4. WelLTV is also fairly flat. Its "polish" is discipline (one green, small caps labels, white cards on an off-white page, sparklines with a soft fill, tinted number cells), not depth. Cole's ask for a "dynamic" look with depth goes past what WelLTV does. Copying WelLTV alone will not deliver it.
5. Rule set at the bottom: 60 words of sentences per screen, 0 sentences inside a chart card by default, one highlighted takeaway of 16 words or fewer per page, and a "Read this for me" button (our AI) that produces the paragraph only when asked.

How to read the numbers below: I read 19 images. Word counts for WelLTV are my count of the sentences I could read in each screenshot; small grey text at this size is hard to read, so treat each count as plus or minus 10 words. "Share of screen" is an eyeball estimate of the content area (left menu excluded), not a pixel measurement. Counts for our mocks come from a script that strips the HTML tags and counts words per line, so those are exact for the static text.

Image folder (all file names below are the end of `mcp-claude-in-chrome-blob-*.jpg` in this folder):
`C:/Users/wetzl/.claude/projects/C--Users-wetzl-OneDrive-Apps-Desktop-Mobius-Digital-Mobius-Digital-Tools--claude-worktrees-fireflies-locus-funnel-analysis-031d50/6ec84a89-d826-4016-a7bf-a7d364380b32/tool-results`

## 1. What the 19 images are

| File ending | What it is | App screen? |
|---|---|---|
| 1795482479319-h0b12b | Shopify App Store listing for Welltv, with a marketing shot of the Snapshot page | Partly (a small Snapshot shot inside) |
| 1795482479322-dz976u | Ask Well/AI: recent chats and a results table | Yes |
| 1795482535761-m4vkyz | Customer journey paths (flow diagram, 1st to 4th order) | Yes (one card) |
| 1795482535761-nhlozc | Days Until Churn, with Max's own red arrows drawn on top | Yes |
| 1795482535760-iwrdbd | A Slack message from an account manager with two charts attached | No (how the app is used) |
| 1795482535761-a9wjc8 | A long Slack message "insights via WelLTV" | No (how the app is used) |
| 1795482602589-whwkhj | Max's slide comparing six Time Between Orders charts | No (six app cards pasted on a slide) |
| 1795482602590-2tw7bv | Unsubscribes, top of page, full left menu | Yes |
| 1795482602590-4ormwk | Unsubscribes, scrolled: over time + send frequency | Yes |
| 1795482602589-470tph | "Distribution of days between orders" card | Yes (one card) |
| 1795482602590-62dvji | Campaign deep dive: stacked bars over a table | Yes |
| 1795482602590-444ih5 | Unsubscribes, scrolled: send frequency chart + table | Yes |
| 1795482675693-zbkezn | Four email templates | No. Skipped |
| 1795482675694-b20irg | Take Rate, scrolled: "By first-order product" table | Yes |
| 1795482675693-gft7x4 | KPI Snapshot, scrolled: tiles and a stacked bar | Yes |
| 1795482675693-wgqmmb | Days Until Churn again (same shot as nhlozc) | Yes (duplicate) |
| 1795482675693-y1m84s | KPI Snapshot, top of page | Yes |
| 1795482675694-w75c86 | First-Order Subscription Take Rate, top of page | Yes |
| 1795482675694-ktsvte | KPI Snapshot, bottom: weekly detail grid | Yes |

## 2. Screen by screen

"Sentences" means prose a person has to read. Labels, column headers, axis ticks and numbers are not counted.

### KPI Snapshot, top (y1m84s)
- Share: about 85% numbers and charts, 5% sentences, 10% empty space.
- Sentences: about 36 words, all in one grey paragraph under the title ("One-time (spot) and subscription KPIs for [brand], tracked week by week across the selected range...").
- Where: under the title only. No sentence in or under any card.
- Tiles: 4 across. Tiny caps label, a source chip top right ("RECHARGE"), a very big bold number, a small tinted pill with the change (red down, green up), then a sparkline with a soft colour fill that fades to white. The sparkline is red when the number fell and green when it rose.
- Charts: grouped bar chart (green new, red cancelled, teal small third series), 8 weeks.
- Colour: green, crimson red, teal. Off-white page, white cards.
- Density: 4 tiles + 1 chart + 8 more tiles visible below the fold line. High but calm.
- This is the best looking WelLTV screen and it has the fewest sentences. That is not a coincidence.

### KPI Snapshot, scrolled (gft7x4)
- Share: about 95% numbers and chart, 0% sentences.
- Sentences: 0 words. Every tile has a small (i) icon for the definition instead of text.
- Tiles: 8 small ones (number + change pill + "L30D · vs previous period" in tiny caps), then 4 with a source chip ("SHOPIFY"), then a stacked bar chart (three greens), then 2 more tiles.
- 14 tiles on one screen. It reads fine because each tile is three things: label, number, pill.

### KPI Snapshot, bottom (ktsvte)
- Share: about 90% table, 10% sentences.
- Two grids, 9 rows by 8 week columns each, newest week in bold. Collapsible ("Hide").
- Sentences: a definitions footnote at the very bottom, about 50 words visible before the screenshot cuts off, in small grey type.
- No colour at all in the grid. This is the plainest screen. It works as a reference table, not as a visual.

### First-Order Subscription Take Rate, top (w75c86)
- Share: about 75% numbers and chart, 15% sentences, 10% space.
- Sentences: about 105 words. Subtitle 24 words. Takeaway strip 20 words. Chart "how to read" line about 30 words. Next card's intro about 30 words.
- Where: under the title; in one pale strip between the tiles and the chart; under each chart title.
- **The takeaway strip is the best idea on any screen.** One sentence in a pale band: "Your biggest acquirer, [product], brings 20,023 new customers at a 47.1% first-order take rate versus the 42.5% store average." The numbers are bold, the rest is grey. It is the only place the app gives a finding rather than a description.
- Tiles: 4, no sparkline, big number, a caps caption of 4 to 6 words under it ("OF NEW CUSTOMERS START ON A SUB").
- Chart: stacked bars (green started on a subscription, grey did not) with a black line for the rate on a second axis.
- Colour: green, grey, black. Source chip "RECHARGE" top right of the page.

### Take Rate, scrolled (b20irg)
- Share: about 90% table, 5% sentences.
- Sentences: one caption under the scatter chart above, about 30 words ("Each first-order product placed by new customers (x, log) × first-order take rate (y). Bubble size = ...").
- Table: every number has a thin bar under it showing its size against the column. Green take rate numbers. Search box, row count, DENSE, COLUMNS, CSV buttons. Total row at the bottom.
- The thin bars are what make a plain table look designed.

### Days Until Churn (nhlozc, wgqmmb)
- Share: about 80% numbers and chart, 10% sentences. (Ignore the red arrows and green box: Max drew those for his post.)
- Sentences: about 70 words. Subtitle 15. "How to read" under the chart title 21. Reading sentence under the chart about 35.
- Tiles: 4 in one joined strip, each with a coloured left edge (pink, orange, blue, purple), caps label, number, tiny caps caption. No change pill.
- Chart: bars for each day, the peak bar in dark green and the rest pale green, a dotted line for the running total, a "50%" marker line.
- Filters: 5 dropdowns in one row.
- The sentence under the chart: "The peak window holds 6.6% of all cancellations on its own, and 50% of churn lands by day 39. The smallest window covering half of all churn is 0-0 days → 38-38 days (50.7%)." The first half is useful. The second half is machine output nobody would say out loud.

### Distribution of days between orders (470tph)
- Share: about 75% chart, 15% sentences.
- Sentences: about 82 words. "How to read" 18. Under the chart about 64, of which the last 33 are a method caveat ("Pools every consecutive-order gap (1st→2nd, 2nd→3rd, ...) across all customers...").
- One nice touch: a one-word chip top right, "LONG-TAIL", that classifies the shape of the chart. One word does the job of a sentence.

### Unsubscribes, top (2tw7bv)
- Share: about 55% numbers and charts, 30% sentences, 15% space. **This is WelLTV's text heavy screen.**
- Sentences: about 170 words on one screen. Subtitle 45 words over three lines. Tile captions about 20. "Who unsubscribes" intro about 45. "When they unsubscribe" intro about 35. The start of "Unsubscribes over time" about 25 more.
- Tiles: 4, with a red change figure beside the number ("+467.7%") and a short caption.
- Charts: one horizontal bar split in three (red repeat buyers, orange one-time, slate non-customers) over a 3 row table; a crimson column chart.
- Colour: crimson, orange, slate. A different palette from the green pages, which makes the app feel less like one system.
- Left menu fully visible here (see section 3).

### Unsubscribes, scrolled (4ormwk, 444ih5)
- Share: about 65% charts and numbers, 20% sentences.
- Sentences: about 85 to 90 words per screen. Each card opens with a 3 line paragraph of about 40 to 45 words.
- One paragraph ends "...is the frequency ceiling Max asked about." That is an internal note left in the page copy. It shows these paragraphs were written by hand or by an AI per page and not edited.
- Charts: area chart (grey with a pink band), green column chart where the too-small bucket is greyed out, 3 small tiles, a table, then a footnote of about 30 words explaining the grey bar.
- "How they left" is done well: three label and number pairs in a row, the bad one in red. No sentence.

### Campaign deep dive (62dvji)
- Share: 100% chart and table. 0 sentences.
- Chart: stacked columns, green first-time and purple returning, with tick boxes to switch each series off.
- Table: 13 rows, 10 columns. Thin bars under the money figures, a two colour "audience mix" bar per row with "60% new", open rate in a pill that gets greener as it gets higher.
- This screen has zero prose and is the one Max chose to post. Good evidence for the rule.

### Customer journey paths (m4vkyz)
- Share: 100% diagram. 0 sentences.
- A flow diagram: 1st order on the left, then 2nd, 3rd, 4th. Each column says how many customers are left ("365K", "23K", "848", "56").
- One chip at the top does the reading: "TOP LOYALTY FLOW  Apparel-Ponchos  56 customers · same product, 4 orders deep".
- Colour: blues and greens with grey for "Other". Busy in the first column, almost empty by the third. It looks impressive and is hard to read. For "what do they buy next" a ranked table with bars would be easier (see rules).

### Ask Well/AI (dz976u)
- Share: about 60% results table, 25% chat list, 5% sentences.
- Sentences: 13 words under the title ("Ask across Shopify, Klaviyo, and subscriptions, every answer traced to your live data").
- The answer came back as a table with two colour-tinted columns, not as paragraphs. "New Question" button top right. "Recent Chats 31" panel on the left. Input box at the bottom with a "SINGLE-SHOT" chip.
- In the left menu Well/AI sits in Pinned and under "Ask", with a small green "AI" badge. The round2 notes say the same (round2/welltv-x.md:7-9).

### App Store listing (h0b12b)
- Not an app screen, but the marketing shot is the only place WelLTV uses depth: a dark green background with a glow, the app window floating on it. Inside the app there are no shadows or gradients on the page itself, only inside sparklines.

### The two Slack messages (iwrdbd, a9wjc8)
- Not app screens. They matter for one reason: **this is where the long writing goes.** The second message is about 350 words of bullets written by an account manager. The app holds the charts; the person writes the story in Slack. round2/welltv-x.md:45 says the same.

## 3. The left menu

Seen in 2tw7bv, y1m84s, w75c86, b20irg.

- White, same tone as the page. No dark rail. A thin line separates it from the content.
- About 215 px wide in a roughly 1,100 px screenshot.
- Logo at top (green bolt + "WelLTV"), then a search box with a keyboard shortcut chip.
- Small grey caps group labels with a chevron to fold each group: PINNED (with a green star), AGENCY, ASK, RETENTION, EMAIL & SMS, SUBSCRIPTIONS, INSIGHTS, ADMIN. Same list as round2/welltv-x.md:7-14.
- Each item: a thin outline icon and a short label, about 13 px. The current page is green text, in some shots on a pale green pill (dz976u) and in others with a green underline (w75c86). So the active state is not even consistent across their own screenshots.
- 22 to 25 items visible at once and it scrolls. About 50 pages in total (round2/welltv-x.md:17). That is a lot. It works for analysts. It would not work for Cole or a client.

## 4. What makes it look polished, and what does not

Polished:
- One accent colour (green) on most pages. Red only means "worse".
- Off-white page, white cards, hairline borders, small corner radius. Cards sit on the page by tone, not by shadow.
- Three sizes of type only: tiny grey caps for labels, big bold for the number, small grey for everything else.
- The change is always a small tinted pill beside the number, never a sentence.
- Sparklines with a soft fill under the line.
- Tables with thin bars under numbers and tinted cells.
- A source chip on tiles ("SHOPIFY", "RECHARGE").
- Definitions behind an (i) icon.

Not polished:
- It is flat. No layering, no elevation, no motion that I can see in stills. The palette is green on white. Cole's "it can look really flat whenever colors are just really plain" applies to WelLTV too.
- Unsubscribes uses crimson, orange, slate and pink; KPI Snapshot uses green, red, teal; Campaigns uses green and purple. Three palettes.
- Long intro paragraphs on Unsubscribes, with an internal note left in.
- Machine sentences under charts ("0-0 days → 38-38 days (50.7%)", "30-30 days" as a tile value).
- Dual axis charts and a log scale scatter with a 30 word caption to explain them. If a chart needs 30 words, it is the wrong chart.
- It says "LIFETIME VALUE AT RISK" on a tile and "LTV" everywhere else. Cole wants "LTV".

## 5. The same count for three of our mocks

Method: script strips tags and counts words per line (left menu excluded). Table rows that come from the data script are numbers and names and are not counted as sentences. The grey "Mock." note at the bottom of each page is counted separately because it would not ship.

| | Customers | Live now | Suggestions |
|---|---|---|---|
| Page height (from the file) | 2,200 px (Customers.dc.html:256) | 2,150 px (LiveNow.dc.html:325) | 1,700 px (Suggestions.dc.html:248) |
| All visible words, static | 506 | 605 | 523 |
| Words that are sentences | about 332 | about 320 | about 307 |
| Sentences | about 25 | about 41 | about 34 |
| Plus the "Mock." note | 39 words | 42 words | 39 words |
| Charts | 1 bar chart, 10 bars (Customers.dc.html:155) | 0. One thin limit bar (LiveNow.dc.html:128) | 0 |
| Tiles | 4 | 4 | 0 |
| Tables | 2 | 1 tree table | 0 (4 cards) |
| Sentence words per chart | 332 | no chart | no chart |
| Shadows or gradients in the file | 0 | 0 | 0 |

Where the sentences sit in Customers.dc.html:
- Line 94: subtitle, 14 words. Fine.
- Line 123: verdict banner, 35 words, 15 px, brown on amber. The largest block of colour on the page is a paragraph.
- Lines 130, 135, 140, 145: a sentence under every tile, 45 words in total. One is 18 words ("Of 4,558 people who first bought 90 or more days ago. November buyers are too early to count.").
- Line 176: "What this shows" under the chart, 39 words, 14 px, dark.
- Line 185: an explainer above the ads table, 34 words.
- Line 209: "What this shows" under the ads table, 44 words.
- Line 238: "What this shows" under the product table, 43 words.
- Lines 243 to 247: five definitions, 78 words.

Where they sit in LiveNow.dc.html:
- Line 95 subtitle 11. Lines 127 to 129 account limit, 21. Line 133 verdict, 33. Lines 140 to 155 tile captions, 33. Line 163, 14. Line 283 "What this shows", 37.
- Lines 292, 298, 304 "Everywhere else": Google, Email and Website as three paragraphs, 89 words. These are numbers written as sentences ("$180 a day. $96 spent today. $3.40 in sales per $1 of ads over 7 days.").
- Lines 313 to 315: the Black Friday plan as three paragraphs, 82 words. This is a timeline written as prose.

Where they sit in Suggestions.dc.html:
- Line 95 subtitle 15. Line 97 goal 12. Line 121 verdict 35 words in 5 sentences.
- Each of the 4 cards has a reason paragraph (lines 131, 152, 173, 208: 22, 22, 22, 18 words) and an ad set box with two more lines (lines 141 to 142, 162 to 163, 183 to 184, 218 to 219: about 30 words each). That is 50 to 55 words of sentences per card, about 200 for the four.
- Lines 187 and 198: 26 words around the "No" reasons. Line 229: 20 words.

The comparison that matters:

| | Sentence words per screen height (about 720 px) | Sentence words per chart |
|---|---|---|
| WelLTV KPI Snapshot | 0 to 36 | under 20 |
| WelLTV Campaign deep dive | 0 | 0 |
| WelLTV Take Rate | about 105 | about 50 |
| WelLTV Days Until Churn | about 70 | about 70 |
| WelLTV Unsubscribes (their worst) | about 170 | about 60 |
| Locus Customers | about 110 | 332 |
| Locus Live now | about 107 | no chart |
| Locus Suggestions | about 130 | no chart |

So Cole's reaction is right, but the cause is not only the word count. Three things make ours feel like a wall and theirs not:
1. Ours has almost no pictures to look at instead. Three pages, one chart.
2. Our sentences are 14 to 15 px in dark ink (Customers.dc.html:123, 176). Theirs are roughly 11 to 12 px grey (my estimate from the screenshots, not measured).
3. Ours repeats the same structure on every block: a sentence under every tile, a "What this shows" under every chart and table. WelLTV has the same habit on Unsubscribes, and that is its weakest page.

## 6. Hard rules for Locus pages

### Word budget
- **Per screen height: 60 words of sentences, maximum.** WelLTV's good screens sit at 0 to 70. Its bad one is 170.
- **Page subtitle: 12 words, one line.** It says what question the page answers. (WelLTV runs up to 45. Do not copy that.)
- **Tile: 0 sentences.** A tile is label, number, change pill, sparkline. One caption of 5 words at most, in small caps style, only when the number is ambiguous ("of 4,558 buyers"). The comparison ("was 209 in October") becomes the pill: "+22 vs Oct".
- **Chart card: a title of 8 words at most that is the question ("Days until a customer orders again"). 0 sentences shown by default.** No "how to read" line. If the chart needs one, change the chart.
- **Table card: 0 sentences.** Column headers of 3 words at most.
- **Suggestion card: 14 words.** The action as the title, then one line of numbers set as chips, not a sentence: "$936 spent · 2 sales · $468 per sale · goal $47 · 18 days". The ad set scorecard becomes a small bar or 3 chips. The paragraph goes behind "Why".
- **Definitions: none on the page.** They go behind an (i) on the label, the way WelLTV does on KPI Snapshot.
- **Whole page: 150 words of sentences at most, however long it scrolls.** Customers today is about 332.

### What replaces the verdict banner
- One **takeaway strip** per page, copied from WelLTV's Take Rate page: a pale band between the tiles and the first chart, one sentence, 16 words at most, the numbers in bold. Example: "A new customer costs **$111** and returns **$105** profit on the first order."
- Mark it as coming from our AI with a small spark icon and the AI's name. Cole asked that suggestions say they are from our AI, so the same mark goes here.
- The second sentence of today's verdict (Customers.dc.html:123) is cut. It is available from the button below.
- On pages that are lists of live things (Live now), no takeaway strip at all. Use status chips with counts instead: "5 spending · 3 waiting · 2 not spending · 1 banner out of date". Each chip filters the list.

### What replaces the sentence under every chart
Three things, in this order of preference:
1. **Put the finding on the chart.** A marker and a 3 word label at the point that matters ("Half by day 38"). Our Customers chart already does this (Customers.dc.html:265). Once it is on the chart, the 39 word paragraph under it (line 176) repeats it and can go.
2. **A one or two word shape chip** in the card corner, like WelLTV's "LONG-TAIL": "Front-loaded", "Slowing", "Top heavy", "Too early".
3. **A "Read this for me" button** in the card corner, with the AI's spark icon. Pressing it opens 2 or 3 sentences written by the AI for this chart, with "Ask a follow-up" (which opens the AI question box with the chart attached) and "Send to client Slack" (WelLTV's team does this by hand, round2/welltv-x.md:45). Hover on any bar or point shows the exact number in a tooltip. Nothing is written until someone asks.

This also gives Cole the AI button he asked for, in two places: one global "Ask" in the top bar and the left menu (WelLTV has both), and one per chart.

### Chart types to prefer, by question
| Question | Use | Not |
|---|---|---|
| How is this number doing? | Tile with big number, change pill, sparkline with soft fill | A sentence under the tile |
| Trend over time, one or two things | Line or area with soft fill | Table of weeks |
| Split over time (new vs returning, Meta vs Google vs TikTok vs Amazon) | Stacked columns, one fixed colour per platform everywhere | Separate paragraphs per platform (LiveNow.dc.html:292-304) |
| When do they come back? | Day bars with the peak bar dark and a "half by day N" marker | Dual axis with a cumulative line and a caption |
| What do they buy next? | Ranked rows: first product, a thin bar for share, an arrow, next product. Top 6 only | The four column flow diagram. It looks good in a post and is hard to read |
| How the whole funnel works together | One horizontal funnel: Ad click, site visit, add to cart, checkout, order, second order, with the drop between each step as the number | A paragraph |
| Touch points before a purchase | A row of small platform chips in order (Meta, Meta, Email, Purchase) with the count of customers on that path; top 5 paths | A flow diagram |
| Which ads bring customers who come back? | Table with ad thumbnail, thin bars under numbers, one status pill | "What this shows" paragraph |
| Share of a whole (who unsubscribes, budget used) | One horizontal bar split in 2 to 4 parts with a 3 row legend table | Pie chart, or sentences |
| Many numbers, many weeks | Plain grid, newest column bold, folded by default | Showing it open at the top |
| What is live and what is coming | A timeline strip with dots on dates | Three paragraphs (LiveNow.dc.html:313-315) |
| Is each ad set healthy? | Row with a small bar against the goal line and a pill | Two sentences per card |

### Look and depth (where to go past WelLTV)
- Keep from WelLTV: tiny caps labels, big number, tinted change pill, source chip on each tile, thin bars and tinted cells in tables, off-white page with white cards.
- Add what WelLTV lacks, because Cole asked for depth: a soft shadow under cards and a stronger one on hover; a soft gradient fill under every line and inside the main bars; one colour per platform (Meta, Google, TikTok, Amazon, Email) used on chips, charts and section headers so a glance says which platform a number belongs to. Our three mocks have no shadow and no gradient anywhere today (checked by search: 0 matches in each file).
- One palette across all pages. WelLTV breaks this; we should not.
- Whether to keep our dark left rail (Customers.dc.html, nav background #0F172A) or go light like WelLTV is a design call I have not tested. A dark rail does add contrast and depth, which is what Cole asked for. I would keep it and add icons, group folding and a Pinned group.

### Text blocks to delete from the current mocks
Customers.dc.html
- Line 123: cut the verdict to its first sentence, move it to a takeaway strip, 16 words.
- Lines 130, 135, 140, 145: delete all four tile sentences. Replace with change pills and sparklines.
- Line 176: delete. The "Half by day 38" marker already says it.
- Line 185: delete. Move "counts buyers from 90+ days ago" behind an (i).
- Lines 209 and 238: delete both "What this shows". Replace with "Read this for me".
- Lines 243 to 247: delete the definitions block. Put each behind an (i) on its label.
- Line 100: the tab says "Lifetime value". Change to "LTV" (Cole's word).
- Result: about 332 words of sentences down to about 35.

LiveNow.dc.html
- Line 133: delete the verdict. Replace with status chips.
- Lines 140, 145, 150, 155: delete tile sentences. Pills instead.
- Line 129: delete. The bar shows there is room.
- Line 163 and line 283: delete.
- Lines 292, 298, 304: delete the paragraphs. Each platform becomes a row of 3 numbers with its own colour, or its own section, which is what Cole asked for anyway.
- Lines 313 to 315: delete the paragraphs. Replace with a 3 dot timeline: Thu Nov 26 6pm, Mon Nov 30, Fri Dec 4.
- Result: about 320 down to about 25.

Suggestions.dc.html
- Line 121: cut to "4 to decide · moves about $320 a day" as chips beside the "Yes to all" button.
- Lines 131, 152, 173, 208: replace each reason paragraph with number chips.
- Lines 141 to 142, 162 to 163, 183 to 184, 218 to 219: replace with a goal bar and one pill ("Stays on", "Losing"). The sentence moves behind "Why", which already exists as a button (lines 135, 156, 177, 212).
- Lines 187 and 198: cut to "Why not?" above the reason buttons.
- Line 229: delete. "Too early. Judge on Nov 26" on each row already says it.
- Label the page as coming from our AI (name not decided).
- Result: about 307 down to about 70.

## 7. What I did not check
- I did not open WelLTV itself. Everything is from 19 screenshots taken from Max's public posts and the App Store page. I cannot see hover states, motion, or what the (i) icons show.
- Font sizes and pixel shares for WelLTV are estimates from small images.
- I did not see WelLTV's Snapshot, Cohort LTV, Product Journey, Flow Map, LTV Drivers or Acquisition pages at full size. Those may be more or less wordy.
- I read only three of our mocks, as asked. The other mock pages were not counted.
- The 60 word and 16 word budgets are my recommendation, set from the WelLTV screens that look best. They are a judgment, not a measured standard.
