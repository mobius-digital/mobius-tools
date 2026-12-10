# Round 3: journeys. Touch points before a purchase, and what people buy next

Date: 2026-11-24. Everything here was read only. Nothing was written, posted or changed in any system.
Store used for the proof: darteegolf (`dartee-dev.myshopify.com`), through the Triple Whale warehouse (moby tools).

## The answer

**Yes to both, and the data is already reachable with the key Locus holds.**

- **(a) Touch points before a purchase.** Triple Whale's warehouse returns every pixel-tracked order with its touches in order (channel, campaign, ad name, click time). I pulled Dartee's last 30 days: 430 orders, 153 of them (36%) had two or more touches, and the paths read "Meta ad 418-16, then Google ad, then bought". Locus today stores only part of this (paid ad touches, and only the last-click channel per order), so email and organic steps are missing from what Locus keeps. That is a storage gap, not a data gap.
- **(b) What people buy next, how quickly, which category.** Also yes. The warehouse has real line items per order (product name, product type). Dartee: 1,418 repeat buyers since Jan 2024; Golf Belt then Golf Belt is the main path (663 customers, median 41 days); belt then ball marker is 64 customers at 34 days. One real limit: for Dartee, product names are blank on about 90% of orders before July 2025 in Triple Whale's table. From July 2025 on, about 5% are blank.
- **Without Triple Whale:** part (b) works in full from Shopify orders alone. Part (a) works only in a thin form (first visit and last visit source per order). The blocker is that the Mobius Shopify app is installed on 0 brands today.

## 1. What I ran, and what came back

Rules followed: schemas first (`get-table-schemas` for `pixel_orders_table`, `orders_table`, `sessions_table`, `customer_journey_table`), examples searched first (`find-sql-examples`), every query filtered by `event_date`.

Tables that matter (from `get-available-tables`, store darteegolf):

| Table | What it holds | Use |
|---|---|---|
| `pixel_orders_table` | One row per order per attributed touch, with `channel`, `campaign_name`, `ad_name`, `click_ts`, `model`, `triple_id`, `landing_page` | Paths to purchase |
| `orders_table` | One row per order, with `customer_id`, `created_at`, `is_new_customer`, `platform` (shopify, amazon) and `products_info` (name, type, SKU, price, quantity per line) | What they buy next, days between |
| `sessions_table` | One row per site visit, with `triple_id`, `channel`, `ad_id`, `landing_page`, `session_start_ts` | Every visit, not only credited ones (not queried in this pass) |
| `customer_journey_table` | One row per event: `viewed_page`, `added_to_cart`, `placed_order`, with `source`, `ad_name`, `url`, `event_time` | The single-customer timeline, like Triple Whale's own journey panel (not queried in this pass) |
| `ga4_*` tables | GA4 totals by channel, campaign, landing page, category | Totals only, no paths (see section 5) |

### 1a. Paths to purchase, Dartee, Oct 25 to Nov 23 2026

Query shape: `pixel_orders_table`, `model = 'Linear All'` (one row per touch), touches sorted by `click_ts` per order, repeats of the same channel in a row folded, then counted.

Check first: all five models cover the same 430 orders. Linear All has 727 rows, so about 1.7 touches per order.

**How many touches before buying**

| Touches | Orders | Share |
|---|---|---|
| 1 | 277 | 64% |
| 2 | 72 | 17% |
| 3 | 46 | 11% |
| 4 | 23 | 5% |
| 5 or more | 12 | 3% |

**Top 15 channel paths**

| Path | Orders |
|---|---|
| Meta | 111 |
| Google | 51 |
| Excluded (Triple Whale's label; meaning not checked) | 47 |
| Direct | 28 |
| Organic and social | 16 |
| Meta > Google | 13 |
| Google > Meta | 11 |
| Organic and social > Meta | 11 |
| Klaviyo | 10 |
| Klaviyo > Meta | 8 |
| Shop app | 8 |
| Meta > Klaviyo | 7 |
| Google > Organic and social | 5 |
| Google > Organic and social > Meta | 5 |
| Organic and social > Meta > Google | 5 |

**Top multi-touch paths with the ad named** (same query, ad name added)

| Path | Orders | Avg days, first click to last |
|---|---|---|
| Meta "418-16 \| Still" > Google "Men's Golf Belts..." | 5 | 1.2 |
| Klaviyo > Meta "E38 \| Still" | 4 | 174 |
| Google > Organic and social | 3 | 0.3 |
| Meta "E38 \| Still" > Google "Men's Golf Belts..." | 2 | 4 |
| Klaviyo > Meta "299 C \| UGC" > Google "Men's Golf Belts..." | 2 | 169 |
| Meta "E25 \| Still" > Google "Men's Golf Belts..." | 2 | 0.5 |
| Google > Meta "E25 \| Still" | 2 | 156 |

What this proves: the "clicked this ad, then this ad, then email, then bought" view is one SQL query. At ad level the counts get small fast (5 orders is the biggest path in 30 days for a brand Dartee's size), so the page should lead with channel paths and let a person open the ads inside a path.

Limits, said plainly:
- These are touches Triple Whale credits under Linear All. It looks like one row per touch, but I did not prove that two clicks on the same ad show as two rows. `sessions_table` holds every visit and would settle it. Not checked.
- Only pixel-tracked orders. 430 orders in the pixel table for the window. I did not compare that to the full order count for the same days.
- Clicks only. Ad views with no click are not in this model.
- Long gaps (174 days, Klaviyo first) are old email clicks by people already on the list. The page should show the gap so nobody reads that as "email opened the journey last week".

### 1b. What repeat buyers buy next, Dartee, Jan 1 2024 to Nov 23 2026

Query shape: `orders_table`, Shopify orders only, paying orders only (`gross_product_sales > 0`), orders numbered per customer by `created_at`, order 1 joined to order 2. The order's "category" is the product type of its highest-priced line.

**How many orders each customer placed** (9,841 customers with a paid Shopify order)

| Orders placed | Customers |
|---|---|
| 1 | 8,423 |
| 2 | 1,037 |
| 3 | 253 |
| 4 | 72 |
| 5 or more | 56 |

So 1,418 customers (14%) came back at least once. That is the base for a sankey of orders 1 to 4.

**First category to second category, with days between**

| First order | Second order | Customers | Median days | Middle half (25th to 75th) |
|---|---|---|---|---|
| Golf Belt | Golf Belt | 663 | 41 | 10 to 118 |
| (name missing) | (name missing) | 290 | 40 | 13 to 113 |
| (name missing) | Golf Belt | 218 | 343 | 185 to 464 |
| Golf Belt | Ball marker | 64 | 34 | 12 to 69 |
| (name missing) | Ball marker | 49 | 151 | 57 to 356 |
| Golf Belt | Golf hat | 19 | 14 | 10 to 30 |
| Golf Belt | Golf Glove | 17 | 29 | 7 to 95 |
| Golf hat | Golf hat | 11 | 7 | 2 to 12 |

Product-name level works the same way (same query with `product_name`): for example "Shadow Storm Black" then "Shadow Storm Black", 16 customers, median 6 days.

**The limit that matters: old orders have no product name in Triple Whale.**

| Quarter | Shopify orders | No product name |
|---|---|---|
| 2024 Q1 to 2025 Q2 (six quarters) | 4,515 | 4,064 (90%) |
| 2025 Q3 to 2026 Q4 so far | 8,102 | 433 (5%) |

Why: not checked. A guess: the table says it returns "the latest product information, not necessarily the data at the time the order was placed" (schema text for `products_info`), so retired products may come back blank. Effect: a first-to-second product chart for Dartee is trustworthy for customers whose first order is July 2025 or later. Shopify's own order records keep the line item title as sold, so a direct Shopify read would not have this hole (not checked live, no store has the app).

Also seen: the same table holds Dartee's Amazon orders (1,802 orders, 790 customers, from Nov 2024). Amazon buyers cannot be joined to Shopify buyers, so the next-product chart should be Shopify only, with Amazon as its own count.

## 2. What Locus stores today

| Thing | Where | What it can and cannot do |
|---|---|---|
| `tw_orders` | `account-health/worker/src/worker.js:1599`, filled at `:1693-1700` | One row per order, 400 days (`:1595`). Has customer, date, total, `source` = last platform click only (`:1698-1700`), and `products_json` = product ids added to the cart, "Not the receipt" (`:1694-1697`). No product type, no line items. |
| `tw_order_touch` | `worker.js:1780-1781` | One row per order per **paid ad** touched, for four models (`:1776`), with click date. Touches with no ad id are dropped (`:1704-1705`), so email, organic and direct steps are not stored. No click time, only the date (`:1720`). |
| `tw_ad_attr` | `worker.js:1751-1765` | Revenue and orders per ad per day per model. Totals, no paths. |
| Customers page | `profit/worker/src/worker.js:1295-1308`, `1336` | Already shows LTV by days, repeat rate, median days to second order, first product then next product, from `tw_orders`. Products there are cart events, labelled as a signal (`:1306-1307`). |
| One customer's orders and ad touches | `profit/worker/src/hub.js:1324-1330` (`customerFor`) | A per-customer drill exists in the back end: orders, each with its paid ad touches. |
| Opener or closer tag per ad set | `account-health/worker/src/leakctx.js:173-178`, `:220`; `buyerai.js:137-145` | First click against last click credit. This is the only "journey" idea on screen today. |
| Warehouse SQL from the worker | `account-health/worker/src/stratdata.js:17`, `:39-49`, `:58` | Locus already calls Triple Whale's SQL endpoint with its own key, for the AI tool `store_sql`, on `orders_table`. So the queries in section 1 can run from Locus with no new access. The file itself says "Locus's tw_orders only holds cart product ids from Dec 2025" (`stratdata.js:4-5`). |
| Shopify cohorts | `profit/worker/src/worker.js:1034-1112` (`p_cohorts`, `/api/cohorts`) | Back end exists, no screen, and needs the Shopify app installed. |

Also true: the journeys API response Locus pulls every night carries each order's event list (`o.journey`, read at `worker.js:1697`) and every model's touches with `source`, `campaignId`, `adsetId`, `adId`, `clickDate` (`account-health/CLAUDE.md`, "What the endpoint actually returns"). Locus reads it and throws most of it away.

So: the sentence in the audit that "the data is in the order journeys" (`money.md:475`) is right for repeat timing, but for real product names and for non-paid touches the better source is the warehouse tables, which Locus can already query.

## 3. What is possible now, and the charts

All three can be built from warehouse SQL run nightly (or on open, cached), with no new connection for Triple Whale brands.

### Chart 1: Path to purchase (path list with counts)

- Top: three tiles. "Orders with 1 touch: 64%", "2 or more: 36%", "Typical days from first click to order" (number not pulled in this pass).
- Main: a horizontal bar list, one row per path, longest bar first. Each step is a coloured chip (Meta blue, Google, Email, Organic, Direct) joined by arrows, with the order count at the right. Top 10 rows, "Show all" for the rest.
- Click a row: it opens the ads inside that path (the ad thumbnail Locus already has for Meta ads, then the count), and the orders behind it.
- A switch: New customers / Returning. Returning buyers' paths are mostly email and direct, and mixing them hides how new people arrive.
- Small second chart: bars for 1, 2, 3, 4, 5+ touches.
- One customer view (the Triple Whale look): a vertical timeline for one order from `customer_journey_table`: saw ad, viewed product page, added to cart, came back from email, bought. Reached from any order in a drill. I did not query this table in this pass; the schema has the fields (`type`, `event_time`, `source`, `ad_name`, `url`).

### Chart 2: What they buy next (sankey of orders 1 to 4)

- Four columns: 1st order, 2nd, 3rd, 4th. Each column is stacked blocks by category (Golf Belt, Ball marker, Golf hat, Golf Glove, Other), plus a grey "Did not order again" block. Bands flow between columns, width = customers. This is the WelLTV "customer journey paths" shape (`round2/welltv-x.md:36`).
- Default by category (product type), with a switch to product. By product there are too many thin bands for most brands; show the top 8 and fold the rest into Other.
- Hover a band: "663 customers, belt then belt, median 41 days".
- Under it one plain sentence, written by the page: "Most second orders are another belt, about 41 days later. Ball markers are the main add-on."
- Dartee numbers to expect: 9,841 into column 1; 1,418 continue to column 2; 381 to column 3; 128 to column 4.
- Honest footer: "Customers whose first order is July 2025 or later" until product names are fixed for older orders.

### Chart 3: Days between orders

- The WelLTV page shape already noted in round 2: bars = share of second orders landing in each day bucket, a dashed line for the running share, markers at 50% and 80% (`round2/welltv-public.md:94-102`).
- Tiles: median days (Dartee belt to belt: 41), the middle half (10 to 118), repeat rate (14% since Jan 2024).
- Filter chips: first product or category, new-customer month, first-order channel.
- What it is for, in one line on the page: "Send the second-order email around day X." That ties it to Email & SMS.

## 4. Where each one lives in Locus

Using the names in the gameplan (Results > Customers with Overview, Cohorts, Repeat orders, `gameplan.md:177`, `:544`).

| View | Page | Why there |
|---|---|---|
| Path to purchase | A new section "Path to purchase" on the whole-business funnel page (Cole's "overview of everything top to bottom"), also linked from Results > Customers | It is the one view that shows Meta, Google, email and organic working together. It must not sit inside the Meta section, because it is about every channel. |
| "Opens journeys / closes sales" for one platform | Each platform section (Meta, Google, TikTok): one small card, "X% of orders this platform touched also touched another channel", with the top 3 partner paths | Keeps the platform pages about that platform, and answers "what is this number looking at". Built from the same query filtered to paths containing that channel. |
| What they buy next (sankey) | Results > Customers > Repeat orders | Gameplan item R3 already puts time between orders there (`gameplan.md:715`). |
| Days between orders | Same page, as the block under the sankey | Same data, same filters. |
| One customer timeline | A drill from any order row (gameplan N3, orders drill, `gameplan.md:721`) | Detail on demand, not a page. |
| The numbers for Email & SMS | Email & SMS gets one line from chart 3: "Most second orders land by day X" | Matches what WelLTV does with it (`round2/welltv-x.md:41`). |

Label notes from Cole's feedback: say "LTV", say "AI suggestion" on the written sentence under each chart, and put the source chip on every card ("Triple Whale pixel" for paths, "Shopify orders through Triple Whale" for products).

## 5. What GA4 could add

- GA4 is linked on every current brand (`ads-platforms.md:97`, `integrations.md:66`), including the brands with no Triple Whale.
- What Locus reads from GA4 today is totals: sessions, funnel steps, channel, source, landing page, device, new against returning (`account-health/CLAUDE.md`, "google.js: websiteReport"). The warehouse GA4 tables are the same kind of totals (`ga4_sessions_agg_table`, `ga4_campaigns_table`, `ga4_item_categories_table`).
- GA4 can add, for a brand with no pixel: sessions and purchases by channel, landing page and campaign, and views, carts and purchases by item category. That gives a funnel per channel, not a path per person.
- GA4 cannot give per-person click paths through the reporting API Locus uses. Its own "conversion paths" report and the raw event export to BigQuery could, but neither is connected and I did not check whether any brand has the BigQuery export on. Treat as not available.
- Known trap: Dartee's GA4 may read the wrong property (`gameplan.md:846`, marked unverified there).

## 6. A brand with no Triple Whale

Brands with no Triple Whale today: VetriPaws, Dental Fresh, SpeedIn (`integrations.md:166-169`). The Mobius Shopify app is on 0 of 12 brands, submitted for review 11-15 (`proposal-client-first.md:429`).

Cole's question was "shouldn't we see everything top to bottom from Shopify even without it?" The straight answer:

| Question | From Shopify orders alone | Notes |
|---|---|---|
| What they buy next, by product and category | Yes, in full | Orders carry customer, date and line items. Better than Triple Whale for old orders, since the title is kept as sold (not checked live). |
| Days between orders, repeat rate, LTV, cohorts | Yes, in full | The cohort back end already exists (`profit/worker/src/worker.js:1034-1112`). |
| Sankey of orders 1 to 4 | Yes | Same data. |
| Sales by channel | Partly | Shopify records a first visit and a last visit per order (source, UTM tags, landing page) and days to convert. That is from Shopify's developer docs, not checked on a store. It gives "first touch Meta, last touch email", not the steps in between. |
| Full click path, ad by ad | No | That needs a pixel on the site that follows a visitor across visits. That is what Triple Whale's pixel is. Cole's memory is right: Triple Whale is the pixel. |
| Ad name on the path | Only if the ads carry UTM tags | Depends on the UTM template in each ad account (`round2/int-data.md:135`). |

Two things stand in the way, both known:
1. The app is not installed anywhere, so there is no Shopify token for any brand (`integrations.md:159-170`, Shopify app column).
2. The app's order scope reaches back 60 days only. Older orders need `read_all_orders`, a separate Shopify approval (`profit/CLAUDE.md`, "read_orders only reaches back 60 DAYS"; scopes at `profit/worker/src/worker.js:236`). Without it a new brand's next-product chart starts empty and fills over months. Cohort totals avoid this because they come from Shopify's report query, but raw order lists do not.

Middle path for a no-Triple-Whale brand today: GA4 for the funnel by channel, Klaviyo for email, Meta for ad delivery, and a card that says "Paths need the Triple Whale pixel or the Shopify app" with the one button to fix it.

## 7. Build order (my suggestion, not a decision)

1. **Nightly warehouse pull for two small tables** per Triple Whale brand: `path -> orders` (chart 1) and `first category, second category, days` (charts 2 and 3). Reuses `twSql` (`stratdata.js:58`). Size S to M. No new access.
2. **Repeat orders page**: sankey + days between, on Results > Customers. Size M.
3. **Path to purchase section** on the whole-business page, with the per-platform card. Size M.
4. **One customer timeline** from `customer_journey_table` in the order drill. Size M. Query not proven yet.
5. **Shopify-only version** of step 2 once the app is approved and `read_all_orders` is granted. Size M after approval.

## 8. Not checked, and guesses

- Whether Linear All rows are one per click or one per channel per order. `sessions_table` would settle it.
- What "Excluded" means as a channel (47 orders). It is Triple Whale's label.
- Why product names are blank before July 2025 for Dartee, and whether other brands have the same hole. The retired-product reason is a guess.
- The 430 pixel orders against the full order count for the same 30 days.
- `customer_journey_table` and `sessions_table` were read as schemas only, not queried.
- Shopify's first and last visit fields per order: from memory of Shopify's developer docs, not opened today and not tried on a store.
- GA4 BigQuery export on any brand: not checked.
- Amazon (Bonk now, Lucky later) and the "Data Drive" subscription Cole mentioned: out of scope here. The only Amazon fact seen is that Dartee's Amazon orders are already in `orders_table` (1,802 orders since Nov 2024).
- Warehouse query cost and rate limits from the worker. The repeat query read about 127 million rows on Triple Whale's side (query stats), so it should run nightly and be stored, not on every page open.
