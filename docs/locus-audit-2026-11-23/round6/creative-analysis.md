# Round 6: strategy pages for the ads side ("What works")

Written 2026-11-24. Brand used for every real pull: Dartee Golf (`brand_dartee_golf`, Meta `act_963898971023823`, Triple Whale store `dartee-dev.myshopify.com`). Window: Oct 25 to Nov 23, 2026 (30 days). Everything was read only.

Marks: **[V]** = verified today, source named. **[NV]** = not verified, my reading or a vendor's claim.

Platforms covered by everything below: **Meta only**. Google and TikTok have landing pages and copy too, but none of the pulls here touched them.

---

## 1. The short answers

| Cole's question | Answer | Worth building |
|---|---|---|
| (a) Every ad cross analysed with the landing page it sends to | **Possible today.** Triple Whale already holds, per ad, the page the ad points at, visits, add to carts, checkouts and orders. Locus does not read it yet. | **Yes, first.** Biggest gap, data is already there. |
| (b) Which products shown in ads do better | **Possible with one new tag.** Locus tags whether a product is the hero or in use, but not WHICH product or how many. | Yes, small. Second wave. |
| (c) Copy: every primary text and headline, grouped by what it talks about | **Possible today** for the numbers. The grouping needs one new AI pass over the text (cheap). | **Yes, second.** |
| (d) Creative attributes: people or not, one product or several, video or still, creator or brand | **Mostly built already.** Locus tags every ad (format, hook, person, product role, text on image, offer). Nobody can see a rollup of it. Missing: number of products, creator vs brand as a tag. | **Yes, it is nearly free.** Only a screen is missing. |
| (e) Hook bank and split tests | Hook rate per video exists. The spoken hook does not (Locus only looks at the cover frame). Tests exist as a library, not as a scoreboard. | Hook bank: yes after transcripts. Split test board: yes, small. |

One warning that applies to all five: **Dartee makes about 240 Meta orders a month.** Split that into more than 3 or 4 groups and every group is noise. The pages must say "not enough yet" in grey instead of showing a number. Floors are in section 8.

---

## 2. What Locus already has (repo)

| Thing | Where | State |
|---|---|---|
| AI tag per creative: format, hook, person, product role, text on image, offer, message, notes | `account-health/worker/src/creative.js` (`ad_tag` table, Claude Haiku, about a fifth of a cent per ad, hourly) **[V: code]** | Built, running. 40 of the top 40 Dartee ads have tags **[V: `/api/hub/creative`]** |
| Tags are read by the look alike check only | `profit/worker/src/hub.js` `lookAlikeGroups`, `creativeBrand` **[V: code]** | No "which attribute wins" rollup exists anywhere |
| Angle per ad | batch number in the ad name -> `p_br_batch` -> `p_br_angle` (cleaned 2026-10-15) **[V: hub.js]** | Works only for ads with a batch number. 17 of Dartee's top 34 sales ads have no angle ($6,108 of $13,922) **[V: pull]** |
| The words of each ad (primary text, headline, link) | `adThumbnails` in `account-health/worker/src/worker.js` reads `object_story_spec` and `asset_feed_spec` **[V: code line 4325 to 4342]** | Read live for cards, 40 ads at a time. Not stored per ad, not rolled up |
| Hook rate and hold rate per video | `/api/hub/creative` returns `hook` and `hold` **[V: pull, e.g. 418-43 Video hook 36%]** | Built |
| First click vs last click per ad (funnel role), 90 day customer value per ad | hub.js `creativeBrand` **[V: code]** | Built |
| Landing pages | GA4 only: `google.js` (`landingPage` dimension), leak finder `landing_page` area, Store > Website **[V: code + `/api/google/website`]** | Per page, not per ad. No join between an ad and its page |
| UTMs + `tw_adid` on ads | url_tags pass 2026-10-20 (memory note meta-tracking-tags) | This is what makes the per ad landing data below work |
| Transcripts | Only for Atria reference ads (`atria.js`) and meetings **[V: grep]** | Our own video ads are never transcribed |
| Atria | Locus connects to Atria's MCP, read only, for reference ads **[V: atria.js header]**. This session also lists Atria tools named `analytics_creative_tagging_*` and `analytics_creative_transcript_*` | Not called today. Whether Atria's own tagging of OUR ad account is usable from Locus is **[NV]** |

So the honest picture: the tagging engine was built in October and then nothing was built on top of it. (d) is a screen, not a project.

---

## 3. What the data can do (checked with real pulls)

| Source | What it gives | Checked |
|---|---|---|
| Triple Whale `pixel_joined_tvf` | Per ad per day: `destination_url`, spend, impressions, outbound clicks, sessions, add to carts, checkouts, orders, revenue, ad copy, headline, ad type | **[V]** pulled |
| Triple Whale `sessions_table` | One row per visit: `ad_id`, `landing_page` (the page they really landed on), device, new or returning | **[V]** 14,045 Meta visits in the window, 14,040 with an ad id |
| Triple Whale `pixel_orders_table` | One row per order per credited ad: `landing_page`, `session_id`, `ad_id`, model | **[V]** 165 Last Click Meta orders, 150 with a landing page |
| Triple Whale `customer_journey_table` | Every page view and add to cart with `session_id` and `page_type` | **[V]** used for add to cart per visit |
| Triple Whale `creatives_table` (asset_type copy) | Each primary text and headline with spend, clicks, orders | **[V]** pulled. Its own AI tag columns (`tag_theme`, `tag_hook_tactic`, `tag_offer_type` and 10 more) are **empty for Dartee** **[V]** |
| GA4 through Locus `/api/google/website` | Landing page x sessions, add to carts, purchases; by channel | **[V]** works, but see trap 1 |
| Locus `/api/hub/creative` | Every ad with its AI tags and Triple Whale last platform click numbers | **[V]** |
| Meta API | `title_asset`, `body_asset`, `link_url_asset` breakdowns exist but only for dynamic creative / flexible ads, with a limited set of metrics **[NV: Meta docs via search, not called]**. We run few of those (Cole 11-16: no flexible ads for BF) |

### Five traps found in the pulls (each one changes the build)

1. **GA4 counted zero purchases for Dartee from Oct 25 to Nov 10** and only starts on Nov 11 **[V: `/api/google/website` daily rows]**. GA4 cannot be the conversion source for landing pages on this brand. Use the Triple Whale pixel for orders; GA4 only as a second opinion on visits.
2. **Meta gives no destination URL for 103 ads ($4,658, 25% of sales spend)** **[V]**. Mostly creator and partnership ads. The Triple Whale visit table still knows where those visitors landed, so the page must read "landed on", not "set to".
3. **Fake visits.** On Nov 22, 323 different ads sent 872 visits to `/pages/black-friday-sale` in one day with zero add to carts, on a page no live ad pointed at **[V: sessions by day]**. Looks like Meta's review crawler opening newly loaded Black Friday ads **[NV: cause]**. Rule for the build: only count visits from an ad on a day that ad spent money.
4. **The same copy is counted as several copies.** "Golf belts hadn't changed in fifty years..." shows up 3 times because of a line break and a dash; "The #1 belt in golf" twice because of capitals **[V]**. Normalise the text (lower case, strip spaces and punctuation) before grouping.
5. **Two "last click" numbers.** Locus uses Triple Whale last platform click (ad 418-16: 28 orders); the warehouse "Last Click" model gives 21 for the same ad and window **[V]**. Pick one per page and print it under the chart. Tables below say which they use.

---

## 4. (a) Landing pages

**Status: possible today.** Source: Triple Whale warehouse. Locus needs a nightly read of ad x landing page x (visits, add to carts, orders), stored in a small table. No new tracking, no client work.

### REAL TABLE A1. Page type, Dartee, Meta sales ads, Oct 25 to Nov 23

Source: `pixel_joined_tvf`, grouped by the page the ad points at. Orders = Triple Whale Last Click, lifetime window. Giveaway and VIP sign up campaigns left out (they buy leads, not sales). **[V]**

| Page type | Ads that spent | Spend | Visits | Add to cart rate | Orders | Visit to order | ROAS | Enough to trust? |
|---|---|---|---|---|---|---|---|---|
| Custom landing page (`/pages/black-friday`) | 258 | $9,271 | 7,098 | 14.3% | 93 | 1.31% | 1.49 | Yes |
| Not recorded by Meta (creator and partnership ads) | 103 | $4,658 | 2,101 | 4.6% | 34 | 1.62% | 0.96 | Yes, but it is a mix of pages |
| Collection (`/collections/golf-belts` and one more) | 447 | $2,428 | 1,683 | 3.5% | 21 | 1.25% | 1.18 | Borderline |
| Homepage (`/`) | 57 | $1,918 | 1,055 | 4.4% | 10 | 0.95% | 0.75 | Borderline (10 orders) |
| Product page (10 pages) | 24 | $401 | 200 | 7.0% | 5 | 2.50% | 1.55 | **No.** 5 orders |

What it says, honestly: the custom sale page gets people to add to cart 3 to 4 times as often as the collection or the homepage (14% vs 3.5 to 4.4%), and that gap is far too big to be chance. Visit to order is about the same on the sale page and the collection (1.31% vs 1.25%). The homepage looks weakest. The product page number (2.5%) is 5 orders and means nothing yet.

The catch: the sale page also carried the BOGO offer and the best stills. Page type and offer cannot be pulled apart from this data. Only a deliberate test (same ad, two pages) can. That is why (e) matters.

### REAL TABLE A2. Exact pages people landed on, Dartee, Meta, same window

Source: `sessions_table` (where the visit really landed), add to cart from `customer_journey_table`, orders from `pixel_orders_table` Last Click. Includes giveaway era traffic on the homepage. **[V]**

| Page landed on | Visits | Ads sending there | Visits with an add to cart | Orders | Visit to order |
|---|---|---|---|---|---|
| `/pages/black-friday` | 6,255 | 208 | 999 (16.0%) | 69 | 1.10% |
| `/collections/golf-belts` | 3,502 | 791 | 112 (3.2%) | 26 | 0.74% |
| `/` (homepage) | 1,137 | 129 | 42 (3.7%) | 22 | 1.93% |
| `/pages/black-friday-sale` | 905 | 332 | 0 | 0 | fake visits, see trap 3 |
| `/products/50-shades-of-gator` | 613 | 3 | 22 (3.6%) | 7 | 1.14% |
| `/pages/vip` | 431 | 8 | 5 | 0 | sign up page |
| `/collections/muni-collection` | 322 | 20 | 17 (5.3%) | 3 | not enough |
| `/collections/belts` | 125 | 31 | 24 (19.2%) | 6 | not enough |
| `/pages/return-policy` | 117 | 69 | 0 | 0 | fake visits, same pattern |
| `/products/grey-eyed-gator-1` | 77 | 4 | 6 | 3 | not enough |
| every other page (50 more) | under 75 each | | | | not enough |

Tables A1 and A2 do not match line for line on purpose: A1 is "where the ad points", A2 is "where the visit landed", and A2 counts fewer orders because 15 of the 165 orders have no landing page recorded **[V]**. The build should use A2's method (it covers the 103 ads Meta gives no URL for) with the spend rule from trap 3.

### REAL TABLE A3. Ad by landing page, top 12 sales ads by spend

Source: `pixel_joined_tvf`, Last Click. **[V]**

| Ad | Type | Sends to | Spend | Visits | Add to carts | Orders | Visit to order | ROAS |
|---|---|---|---|---|---|---|---|---|
| 418-16 Still | image | `/pages/black-friday` | $2,843 | 2,412 | 327 | 21 | 0.87% | 1.12 |
| E38 Still | image | `/pages/black-friday` | $2,009 | 1,249 | 208 | 26 | 2.08% | 2.07 |
| 373-15 | image | not recorded (visits land on `/products/50-shades-of-gator` **[NV: inferred from matching visit counts]**) | $1,335 | 639 | 31 | 14 | 2.19% | 1.57 |
| E25 Still | image | `/pages/black-friday` | $530 | 369 | 75 | 7 | 1.90% | 1.96 |
| E36 Still | image | `/pages/black-friday` | $529 | 321 | 69 | 7 | 2.18% | 1.56 |
| 418-43 Video | video | `/pages/black-friday` | $513 | 475 | 59 | 5 | 1.05% | 1.36 |
| 291-2 UGC Remake | video | `/` | $473 | 240 | 12 | 0 | 0% | 0 |
| Andy Wilkerson, Midnight Black Caiman (creator) | video | `/` | $450 | 137 | 6 | 3 | not enough | 1.01 |
| Anthony Kaminski, Albino Gator (creator) | video | `/collections/golf-belts` | $444 | 281 | 19 | 6 | 2.14% | 2.28 |
| 418-34 Still | image | `/pages/black-friday` | $433 | 310 | 71 | 7 | 2.26% | 1.97 |
| 291-3 UGC Remake | video | `/` | $356 | 180 | 9 | 2 | not enough | 1.13 |
| Jett Slepak product video (creator) | video | not recorded | $315 | 128 | 10 | 3 | not enough | 0.86 |

The useful read is in the first two rows: same page, same offer, 418-16 turns 0.87% of its visits into orders and E38 turns 2.08%. With 2,412 and 1,249 visits that gap is real, not chance. 418-16 gets the click and loses the sale; that is a message match problem, and it is the single biggest ad in the account. This is exactly the kind of thing the page should surface on its own.

### Minimum sample

- Show a page's conversion rate only at **300 visits and 5 orders**. Under that, grey "not enough visits yet".
- To call one page better than another: about **2,300 visits each** if one converts twice as well (1% vs 2%), about **7,700 each** for a smaller gap (1% vs 1.5%). Dartee gets about 14,000 Meta visits a month, so it can settle one two way question a month, not ten.
- Per ad by page: only the top 5 to 8 ads ever have enough. The rest roll up into their page.
- Add to cart rate needs far fewer visits (about 500 per page) because it happens 5 to 15 times as often. Lead with it when orders are thin, and say so.

### How to show it

One full width chart: **horizontal bars, one per page type, bar length = visit to order rate**, with visits and orders written at the end of each bar and a thin second mark for add to cart rate. Grey bars for "not enough yet". Click a bar and it opens into its exact pages; click a page and it opens into the ads sending there (table A3). One sentence above the chart written by Locus: "Sale page turns 14% of visits into carts, the collection 3.5%."

Under it, one small card: **"Ads that get the click and lose the sale"** = ads above the account's click rate and below half its visit to order rate (418-16 today).

**Worth building: yes, first.** Lives in Creative > What works > Landing pages. Store > Website keeps its GA4 page list for all traffic and links here for paid.

---

## 5. (b) Products shown in ads

**Status: possible with one new tag field.** Today's tag only says the product's role (hero / in use / in background / not shown). In the top 34 Dartee sales ads: hero 28 ads, in use 6, so that field tells us nothing **[V]**.

What is needed: two fields added to the existing Haiku tag pass.
- `products`: names picked from the brand's own Shopify product list (pass the list in the prompt, never free text).
- `product_count`: one / two or three / many.

Until then, three free signals already name the product: creator ad names (`AnthonyKaminski_AlbinoGator_...`), headlines, and the product page an ad points at.

### REAL TABLE B1. Headlines that name a belt, Dartee, Oct 25 to Nov 23

Source: `creatives_table` (copy). Orders = Triple Whale default model (Triple Attribution), which differs from Locus's model. **[V]**

| Product named in the headline | Ads | Spend | Outbound click rate | Orders | ROAS |
|---|---|---|---|---|---|
| Bubble Gum Gator (+ BOGO) | 3 | $2,281 | 1.29% | 36 | 2.52 |
| Volcanic Ash (+ BOGO) | 3 | $714 | 1.26% | 13 | 2.68 |
| Gray Eyed Gator | 1 | $148 | 0.81% | 2 | not enough |
| Purple Reign (2 headlines) | 4 | $213 | 0.67% | 2 | not enough |
| No product named, same offer ("2nd belt 50% off.") | 120 | $5,760 | 1.39% | 67 | 1.73 |

Read: naming one belt next to the offer sold better (2.5 to 2.7) than the generic offer line (1.7) at the same click rate. 49 orders against 67, so it is a direction worth a test, not a law.

Also possible, schema checked but **not pulled [NV]**: what people bought after clicking an ad for product X (`pixel_orders_table` holds the order's products). That answers "does showing the pink belt sell the pink belt or just get the click".

**Minimum sample:** 30 orders per product before a ROAS is shown; click rate from 5,000 impressions. Dartee has about 40 belt styles, so most will be grey. Group by collection (Gator, Muni, Storm) when single products are thin.

**How to show it:** a full width row of product tiles (the Shopify product photo), sorted by spend, each with one bar: ROAS against the account's ROAS line. Second line of small text: click rate, ads, orders. A switch for "one product on screen / several".

**Worth building: yes, small, after (a), (c), (d).** Lives in Creative > What works > Products.

---

## 6. (c) Copy

**Status: numbers possible today, grouping needs one new AI pass.** Source: Triple Whale `creatives_table` gives each distinct primary text and headline with spend, clicks and orders **[V]**. Or Locus can store the words itself: it already reads them from Meta for ad cards.

The themes below are my own labels, done by reading. In the build they come from a second Haiku pass over the text only (no image, cheaper than the picture pass): theme (picked from the brand's active angles in `p_br_angle` plus "Offer" and "Giveaway"), offer named (yes / no), tone (plain / funny / premium), length (short under 125 characters / medium / long), opening line type (offer, problem, claim, question, story). Labels are picked from a fixed list, never invented, so they can be grouped.

### REAL TABLE C1. Top 15 primary texts by spend, Dartee, Oct 25 to Nov 23

Source: `creatives_table`, asset type copy, Meta. Orders and ROAS = Triple Whale default model (Triple Attribution). Click rate = outbound clicks / impressions. Three near identical texts are merged in row 10. **[V]**

| # | Primary text (first words) | My theme label | Ads | Spend | Click rate | Orders | ROAS |
|---|---|---|---|---|---|---|---|
| 1 | "BOGO 50% off, Nov 1 to 16: buy any belt, the second one is half off. Two $99 textured belts, $148.50 for both..." | Offer, with the price maths | 171 | $9,102 | 1.34% | 120 | 2.01 |
| 2 | "Win 25 Dartee belts. Then your buddy gets 25 too..." | Giveaway (lead ad) | 12 | $5,589 | 3.35% | leads | n/a |
| 3 | "Your clubs aren't the only thing that should look dialed. Patented magnetic buckle. Ratchet fit..." | Style, then features | 4 | $1,413 | 1.79% | 17 | 1.76 |
| 4 | "Your clubs aren't the only thing that matter on the course. The right belt, marker, and accessories..." | Style, vague benefits | 13 | $1,268 | 1.21% | 7 | 0.64 |
| 5 | "Real golfers don't overcomplicate it. They just come prepared..." | Identity, everything on your belt | 4 | $915 | 0.60% | 2 | 0.23 |
| 6 | "We're giving away 50 belts. 25 for you, 25 for your buddy. That's $4,500 in belts..." | Giveaway (lead ad) | 6 | $673 | 4.55% | leads | n/a |
| 7 | "Buy a Dartee belt, get the second one 50% off... The easiest gift for the golfer on your list." | Offer + gift | 6 | $630 | 1.61% | 8 | 1.94 |
| 8 | "The belt that does more than hold your pants up. Magnetic ball marker in the buckle..." | Features (does more) | 5 | $561 | 0.92% | 7 | 1.52 |
| 9 | "Every foursome has these guys..." (Muni Collection) | New collection, funny | 6 | $494 | 1.38% | 4 | 0.83 |
| 10 | "Golf belts hadn't changed in fifty years. Dartee rebuilt one from the buckle out..." (3 versions) | Reinvention story + proof (20K golfers, lifetime) | 41 | $925 | 1.22% | 7 | 1.12 |
| 11 | "The golf belt built for the course... The easiest gift for the golfer on your list." | Features + gift | 17 | $370 | 1.18% | 5 | 1.50 |
| 12 | "If you're still digging through your pockets for your marker, tees, or glove..." | Problem (pocket digging) | 7 | $345 | 1.30% | 4 | 0.80 |
| 13 | "The Dartee Signature Belt brings the fit and function..." | Product description | 5 | $344 | 0.62% | 3 | 1.17 |
| 14 | "The #1 belt in golf, and it's not close... Performance belts start at $69.99." | Big claim + price | 1 | $210 | 2.67% | 1 | not enough |
| 15 | "Belt holes are for belts that don't know your size..." | Fit (no holes) | 2 | $204 | 1.06% | 1 | not enough |

Rolled up by theme (sales copy only, rows 1, 3 to 5, 7 to 15) **[V: sums of the rows above]**:

| Theme | Spend | Click rate | Orders | ROAS | Enough? |
|---|---|---|---|---|---|
| Offer (rows 1, 7) | $9,732 | 1.35% | 128 | 2.01 | Yes |
| Style and identity (3, 4, 5) | $3,596 | 1.08% | 26 | 0.98 | Borderline |
| Features, "does more" (8, 11, 13) | $1,275 | 0.83% | 15 | 1.42 | No |
| Reinvention story (10) | $925 | 1.22% | 7 | 1.12 | No |
| Everything else (9, 12, 14, 15) | $1,253 | 1.45% | 10 | 0.85 | No |

Row 3 against row 4 is the real lesson and it is two openings of the same idea: "should look dialed" plus hard features (1.76, 17 orders) against "matter on the course" plus vague benefits (0.64, 7 orders). Specific beats vague. Small numbers, but it is the kind of pair a strategist wants put side by side.

### REAL TABLE C2. Top 15 headlines by spend, Dartee, same window and source **[V]**

| # | Headline | My label | Ads | Spend | Click rate | Orders | ROAS |
|---|---|---|---|---|---|---|---|
| 1 | 2nd belt 50% off. | Offer | 120 | $5,760 | 1.39% | 67 | 1.73 |
| 2 | Win 50 belts. | Giveaway | 6 | $5,405 | 3.33% | leads | n/a |
| 3 | Bubble Gum Gator. BOGO 50% off. | Product name + offer | 3 | $2,281 | 1.29% | 36 | 2.52 |
| 4 | Classic Game. Uncommon Belt. | Brand line | 4 | $1,413 | 1.79% | 17 | 1.76 |
| 5 | (no headline) | none | 45 | $1,224 | 1.37% | 9 | 0.94 |
| 6 | idk man real golfers wear Dartee. | Identity, funny | 4 | $915 | 0.60% | 2 | 0.23 |
| 7 | The All in One Golf Belts | What it is | 16 | $802 | 0.99% | 7 | 1.09 |
| 8 | Volcanic Ash. BOGO 50% off. | Product name + offer | 3 | $714 | 1.26% | 13 | 2.68 |
| 9 | The All-In-One Golf Belt | What it is | 34 | $708 | 1.28% | 4 | 0.84 |
| 10 | Performance Is In The Details | Brand line | 6 | $707 | 1.53% | 3 | 0.53 |
| 11 | Second belt 50% off | Offer | 13 | $633 | 1.61% | 8 | 1.93 |
| 12 | The #1 belt in golf | Big claim | 5 | $561 | 0.92% | 7 | 1.52 |
| 13 | Yes, it's real. Enter free. | Giveaway | 1 | $525 | 5.22% | leads | n/a |
| 14 | The belt golfers ask about | Curiosity | 17 | $370 | 1.18% | 5 | 1.50 |
| 15 | The #1 Belt In Golf | Big claim (same as 12, capitals differ) | 1 | $210 | 2.67% | 1 | not enough |

By label: product name + offer $2,995, 49 orders, ROAS 2.56. Plain offer $6,393, 75 orders, 1.75. "What it is" $1,510, 11 orders, 0.97. Brand line $2,120, 20 orders, 1.35.

### Minimum sample

- Click rate: 5,000 impressions per text. Almost every text clears that in a week.
- ROAS or cost per sale: **30 orders per theme**, 10 per single text to show a number at all. On Dartee only 2 themes clear 30 in a month. So: group by theme first, show single texts inside a theme, and use 60 or 90 days as the default window on this tab.
- The same text on different pictures is not a fair test of the text. The page should show "runs on N ads" and warn when one ad carries 80% of a text's spend.

### How to show it

One full width chart: **a bar per theme, length = ROAS (or cost per sale, the brand's goal measure), with the account's line drawn across**, spend written on each bar. A switch at the top: Primary text / Headline. Click a theme and its texts list underneath as cards showing the actual words (not a table of metrics): text, the 3 numbers that matter (spend, click rate, ROAS), and the ads using it. A "Copy" button on each card so a winner goes straight into a brief.

**Worth building: yes, second.** Lives in Creative > What works > Copy. It also feeds Make > brief writing (the copy desk can be told "the top 5 texts for this brand are...").

---

## 7. (d) Creative attributes

**Status: the data is built. Only the screen is missing.**

### REAL TABLE D1. Dartee's top 34 sales ads by spend ($13,922, about three quarters of sales spend), Oct 25 to Nov 23

Source: Locus `/api/hub/creative` (AI tags from `ad_tag`, orders = Triple Whale last platform click). Click rate = link clicks / impressions. The response was cut at 40 ads, so this is the top of the account, not all of it. **[V]**

| Question | Group | Ads | Spend | Click rate | Orders | ROAS | Cost per sale |
|---|---|---|---|---|---|---|---|
| **People?** | No person | 12 | $5,965 | 1.32% | 92 | 2.32 | $65 |
| | Face | 7 | $4,428 | 1.51% | 48 | 1.66 | $92 |
| | Hands only | 15 | $3,529 | 0.93% | 28 | 1.02 | $126 |
| **Video or still?** | Still | 15 | $9,134 | 1.35% | 123 | 2.06 | $74 |
| | Video | 19 | $4,788 | 1.16% | 45 | 1.24 | $106 |
| **Creator or brand?** (from ad name) | Brand made | 23 | $11,373 | 1.30% | 140 | 1.86 | $81 |
| | Creator | 11 | $2,549 | 1.25% | 28 | 1.43 | $91 |
| **Offer on screen?** | Discount | 10 | $7,056 | 1.42% | 90 | 1.96 | $78 |
| | Bundle or gift | 4 | $1,322 | 1.24% | 27 | 3.19 | $49 |
| | None | 20 | $5,544 | 1.10% | 51 | 1.21 | $109 |
| **Words on the image?** | Heavy | 15 | $9,198 | 1.36% | 123 | 2.09 | $75 |
| | Light | 19 | $4,723 | 1.14% | 45 | 1.17 | $105 |
| **Opening** | Offer or price | 11 | $7,593 | 1.41% | 104 | 2.13 | $73 |
| | Bold claim | 15 | $3,757 | 0.99% | 36 | 1.39 | $104 |
| | Curiosity | 3 | $1,614 | 1.69% | 21 | 1.71 | $77 |
| **Format** | Product demo | 11 | $5,208 | 1.27% | 65 | 1.87 | $80 |
| | Studio product shot | 7 | $3,469 | 1.18% | 50 | 2.21 | $69 |
| | Unboxing | 6 | $2,855 | 1.14% | 25 | 1.21 | $114 |
| | Creator demo | 4 | $1,027 | 1.47% | 14 | 1.96 | $73 |
| | Creator talking to camera | 3 | $865 | 2.55% | 10 | 1.40 | $87 |

**The honest warning, and it must be on the page:** these rows are not independent. "Still", "heavy words", "discount" and "offer opening" are the same 10 Early Black Friday BOGO stills counted four ways. The table does not prove stills beat video; it proves the BOGO stills beat everything. A real attribute read compares inside one offer and one time window. The build needs a "same offer only" switch, on by default.

What does survive that warning: hands only product clips are the weakest group on both click rate (0.93%) and ROAS (1.02) across 15 ads and $3,529, and most of them had no offer. Talking to camera gets the best click rate by far (2.55%) and middling sales. Those are worth a brief.

### Gaps in the tags

| Cole asked | Today | Fix |
|---|---|---|
| One product or several | Not tagged | Add `product_count` (same pass as section 5) |
| People or no people | Tagged (none / hands / face / several) **[V]** | None |
| Creator or brand | Only by ad name pattern (`trybe=`) or campaign | Write it as a tag at launch; Locus knows which cards are creator videos |
| Video hook | Tag is made from the **cover frame and the copy**, not the first 3 seconds or the spoken line **[V: creative.js prompt]** | Transcript + 3 frames, see section 9 |
| Setting (course, studio, home) | Not tagged | Optional, cheap to add |

**Minimum sample:** 30 orders and 5 ads per group. One ad can never stand for an attribute. With about 240 orders a month, Dartee supports 2 to 4 groups per question, which is what the table shows. Use a 60 day default.

**How to show it:** not the table above. **One question per full width row, drawn as two or three thick bars** ("No person 2.32 / Face 1.66 / Hands only 1.02"), with the 3 best ads of each group as thumbnails under its bar so the claim can be checked by eye. Rows that fail the floor fold into one grey line: "Not enough yet: setting, product count." Sorted so the question with the biggest gap is first. Six questions, six rows, no metric grid.

**Worth building: yes, right after (a). It is a front end job on data that already exists.** Lives in Creative > What works > On screen.

---

## 8. Sample floors in one place

| What | Show a number at | Call a winner at |
|---|---|---|
| Click rate (ad, text, attribute) | 5,000 impressions | 20,000 impressions per side for a 1.0% vs 1.3% gap |
| Add to cart rate (page) | 300 visits | 500 per side |
| Visit to order (page) | 300 visits and 5 orders | 2,300 visits per side for 2x; 7,700 for 1.5x |
| ROAS or cost per sale (theme, attribute, product) | 10 orders | 30 orders per side, 5+ ads per side |
| Hook rate (video) | 2,000 impressions | 10,000 per side |

Under the first column: grey, with the words "not enough yet". Between the two columns: the number shows with "early" beside it. These are rules of thumb from standard two group maths at 80% power, not a statistics engine **[NV as a rule for our accounts: worth checking against 3 months of real data]**.

Brands smaller than Dartee (Yak, VetriPaws, I&G at current spend) will be grey almost everywhere on orders. For them the page leads with click rate and add to cart rate and says why.

---

## 9. (e) Hook bank and split tests

### Hook bank

- **Today:** hook rate (3 second views / impressions) and hold rate per video exist in Locus **[V]**. Triple Whale also holds 25 / 50 / 75 / 100% watch counts per video **[V: schema]**.
- **Missing:** what the hook actually IS. Locus tags a video from its cover image. The first spoken line and the first 3 seconds on screen are never read.
- **Possible with:** a transcript per video ad (Whisper or similar on the video file Locus already pulls for cards; a few cents per video **[NV: cost]**) plus 3 early frames in the existing tag pass. Then store: first line said, first words on screen, opening type.
- **Sample:** hook rate is the one number here that needs almost no money: 2,000 impressions. A hook bank works even for the small brands.
- **Show it:** a wall of cards, one per opening, biggest hook rate first: the first frame, the first line in quotes, hook rate as one bar against the brand's average, and "used in N ads". A second sort: "great hook, weak sales" (hook rate top third, ROAS bottom third) because that is the recut list.
- **Worth it:** yes, but third. It needs the transcript job first. Do not ship a "hook bank" built from cover frames; it would be wrong for every video.

### Split tests

- **Today:** the test library exists (batch number in the ad name -> angle), and Meta's own A/B test tool exists in Ads Manager **[NV: not opened]**. Nothing in Locus says "this was a test of X against Y, and X won".
- **What is worth building:** a plain **test board**. One card per test: what was tested (page / headline / hook / product), the two sides, visits or impressions so far against the floor in section 8 as a progress bar, and a verdict only when the floor is met: "A wins", "B wins" or "no difference, stop". This is the only way to answer the page versus offer question in section 4.
- **Rule:** a test changes one thing. Same ad to two pages (duplicate the ad, change the link, same ad set) is the cleanest one we can run and costs nothing extra.
- **Worth it:** yes, small. Lives in Creative > What works > Tests.

---

## 10. How the paid tools do it (web, vendor claims)

| Tool | What it does | Source |
|---|---|---|
| Motion | AI tags: visual format, messaging angle, hook tactic, headline tactic, seasonality, offer type, intended audience. 8 ready made comparison reports appear after tagging. Meta only for AI tags. Landing pages: no report found; a tutorial suggests click to add to cart ratios | motionapp.com release note Nov 2025 and help centre **[NV: vendor]** |
| Atria | AI tags by "Raya": persona, hook, emotion, key message, visual hook, offer type. Custom tags were "coming" in Dec 2025. Radar ranks creatives. No separate headline or primary text report found | Atria help centre and blog **[NV: vendor; Cole says Atria does copy grouping, I could not confirm it from public pages]** |
| Triple Whale Creative Cockpit | Views by visual, by copy, or by picture + copy pair; segments you build yourself. The warehouse has 13 AI tag columns, empty for Dartee | triplewhale.com **[NV]**, warehouse **[V]** |
| Foreplay Lens | AI metadata: persona, hooks, themes, auto transcripts; comparison reports by hook and angle. Headline, copy and landing page analysis not confirmed | foreplay.co **[NV: vendor]** |
| Meta itself | Breakdown by headline, text and URL only for dynamic creative / flexible ads, limited metrics. `creative_fatigue` and similarity fields come back empty (memory note 2026-10-17) | Meta docs **[NV today]**, memory note |

Two things nobody sells, as far as I could find **[NV]**: (1) ad crossed with landing page down to visit to order, and (2) tags tied to a brand's own angle list and product catalog. Both are things Locus can do because it holds the Triple Whale visit data and the brand's own lists. That is the reason to build rather than buy.

### What AI tagging needs to be trusted

1. **A fixed list per field.** Free text tags cannot be grouped. Locus already does this ("never invent a new one").
2. **The brand's own lists in the prompt:** active angles, product names. Otherwise "theme" drifts.
3. **The real opening of a video,** not the cover: transcript + first frames.
4. **One tag per creative, not per ad** (Locus keys on the asset, so 171 ads sharing one image are tagged once) **[V]**.
5. **A way to fix a wrong tag by hand** and keep the fix. Not built **[V: no edit route found in creative.js]**.
6. **A spot check.** Before any of this is shown to a client: 50 ads, a person marks each tag right or wrong. Not done **[NV: tag accuracy is unknown]**.
7. Cost is not the problem: about $0.002 per creative for the picture pass **[V: code comment]**; a text only pass is less.

---

## 11. Where it lives

**Creative > What works** (new page, one brand; the all brands copy shows one uniform card per brand with its top lesson per tab). Says under the title: "Meta ads. Google and TikTok are not in this page yet."

| Tab | Lead chart (one, full width) | Data | Build |
|---|---|---|---|
| **Landing pages** | Bars by page type, visit to order; opens to pages, then ads | Triple Whale visits + orders (new nightly read) | Worker + front end |
| **Copy** | Bars by theme; switch Primary text / Headline; text cards under | Copy per ad (store it) + one text tag pass | Worker + front end |
| **On screen** | One row per question, 2 or 3 thick bars, thumbnails under | `ad_tag` (exists) | Front end, plus 2 tag fields |
| **Products** | Product tiles with one ROAS bar each | New `products` tag + Shopify list | Small, after the above |
| **Hooks** | Wall of openings by hook rate | Transcripts (new) | Third wave |
| **Tests** | Test cards with a progress bar to the floor | Test library + the floors | Small |

A strip above the tabs, three lines at most, written by Locus from whatever cleared the floors this month: "Naming the belt in the headline: 2.6 against 1.8." "418-16 gets clicks and loses the sale." "Hands only clips are the weakest group." That strip is what a strategist reads on Monday; the tabs are where they check it.

Order to build, given "today and tomorrow":
1. **On screen** (data exists, front end only).
2. **Landing pages** (one nightly Triple Whale read, one table, one screen).
3. **Copy** (store the words, one cheap tag pass, one screen).
4. Tests, Products, Hooks after the sale.

Mocks can be drawn today for all six from the real tables in this file.

### Clutter to remove if this page exists

- **Ads > Meta > "By angle" and "Tests" tabs** (round 3 menu): they are creative lessons, not buying screens. Move both here so they live once. **[NV: I did not open those mocks today]**
- **Meta > Top ads** stays (it is a ranking), but drop any tag chips from it except the look alike warning; the tags now have a home.
- **Store > Website** keeps one landing page list (all traffic, GA4) and a link "paid traffic by ad" to here. Do not draw the ad by page chart twice.
- Do not add a seventh tab for "angles". Angle is the theme list on the Copy tab and a filter everywhere else.

---

## 12. Not verified, in one list

- Why 323 ads hit `/pages/black-friday-sale` on Nov 22 (Meta review crawler is my guess).
- That ad 373-15 lands on `/products/50-shades-of-gator` (matched by visit counts, not by a per ad pull).
- Which Triple Whale model the copy tables use: I did not set one, so it is the store default (Triple Attribution). Locus pages use last platform click; numbers will differ by 10 to 30%.
- Table D1 covers the top 40 ads only (response cut off at 60,000 characters). The full account may move small groups.
- Tag accuracy. Nobody has checked the AI tags against a person's eye.
- "What did they buy after clicking an ad for product X": the columns exist, my query failed on a column name and I did not retry.
- Meta's headline / text / URL breakdowns: from Meta's docs through search, not called.
- Everything in section 10 except the Triple Whale warehouse columns is vendor marketing.
- Atria's analytics tagging tools appear in this session's tool list; I did not call them, so whether they tag our own ad accounts is unknown.
- GA4 landing page data filtered to paid social only: the Locus drill route returned empty for my parameters; the unfiltered landing list worked.
- Google and TikTok: nothing here was checked for them.
- Sample floors are standard maths, not tuned to our accounts.

Sources (web): [Motion AI Tagging release](https://www.motionapp.com/releases/introducing-ai-tagging), [Motion help: getting started with AI tagging](https://help.motionapp.com/en/articles/12461770-getting-started-with-ai-tagging-in-motion), [Atria: automate creative tagging](https://www.tryatria.com/blog/automate-creative-tagging-stop-manually-tagging-your-ads), [Atria help: Raya's AI creative tagging](https://intercom.help/atria-e5456f8f6b7b/en/articles/13885360-find-winning-ad-formulas-with-raya-s-ai-creative-tagging), [Triple Whale Creative Cockpit](https://www.triplewhale.com/blog/creative-cockpit), [Foreplay Lens](https://foreplay.co/lens-creative-analytics), [Meta Insights API breakdowns](https://developers.facebook.com/docs/marketing-api/insights/breakdowns).
