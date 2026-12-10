# Round 2: unused abilities, part 2 (Klaviyo, Triple Whale, GA4, Clarity, Search Console)

Date: 2026-11-23. Read-only research. Nothing in the repo, Locus, Klaviyo, Triple Whale or Google was changed. One read-only count query was run against Lucky's Triple Whale warehouse to see which tables hold data.

How to read this:
- `ah/` = `account-health/worker/src/`. File and line cites are from this worktree.
- "Docs" = the vendor's own page, link given. "Guess" and "UNVERIFIED" are said plainly.
- Page names use the new menu from `gameplan.md` (Results, Website, Email and SMS, Leaks, Customers, Ads > By platform).
- Effort: S = under a day, M = a few days, L = a week or more. All effort numbers are guesses.
- This adds to `integrations.md` section 4 and `email-sms.md` section 4a. It does not repeat them. Where those files said UNVERIFIED about an API, this file says what the docs now confirm.

## 0. The short answer

1. **The biggest unused thing is Triple Whale's warehouse, not any new API.** Locus calls it for exactly one table, `orders_table` (`ah/stratdata.js:17`, `ah/worker.js:3404`). The same door lists 60+ tables: email and SMS by message per day, post-purchase survey answers, reviews, subscriptions, refunds, shipping, product performance, sessions and on-site journeys, Core Web Vitals, Search Console queries, GA4 tables, AI visibility, support tickets. Several screens Locus built a separate integration for (survey, list growth) or has on the backlog (products, refunds, subscriptions) could be fed from here with one SQL each.
2. **Klaviyo: four things are confirmed in the docs and unused**: forms and popups reports, segment growth reports, A/B results by variation, and per-profile predictions (predicted CLV, churn probability, expected next order date). All work with the keys Locus already holds, if the key has the right read scope.
3. **GA4: Locus draws the funnel from event counts. GA4 has a real funnel report** (who moved step to step, by device, with "what they did next"). Also unused: site search terms, product-level view to cart to purchase rates, ad name on site (utm_content), coupon, city.
4. **Clarity is the tightest API**: 10 calls a day, last 3 days, 1,000 rows, no heatmaps, no recordings. Locus spends at most 4 of the 10. The other 6 could answer "which campaign sends rage-click traffic" and "phone against desktop per page". Recordings stay a link out.
5. **Search Console**: Locus uses 3 of 8 dimensions. Google now classifies branded against non-branded itself (since Feb 21, 2026); Locus guesses it from a word list. URL inspection can check that a sale page is indexed before Black Friday.

Top 10 to build, ranked by value over effort, is in section 7.

---

## 1. What Locus uses today (from code)

| Tool | Calls made | Where it shows | Cite |
|---|---|---|---|
| Klaviyo | accounts, lists, segments (names + a few counts), flows, flow-messages, campaigns (email + SMS), campaign-messages, templates, template-render, metrics, metric-aggregates (180 days), campaign-values-reports, flow-values-reports. Writes: flow status, draft, schedule, unschedule, cancel, clone | Email and SMS, Calendar, Ask Locus | `ah/klaviyo.js:213-336`, `:256`, `:283`, `:380`; `ah/klaviyowrite.js` |
| Triple Whale | `summary-page/get-data` (daily store metrics), `attribution/get-orders-with-journeys-v2` (7 models per order), `orcabase/api/sql` on `orders_table` only | Every money page, every ad surface, Customers, reports, Ask Locus `store_sql`, Bonk Amazon | `ah/worker.js:1826`, `:1568`, `:1543`; `ah/stratdata.js:17`, `:41-45`; `ah/worker.js:3404` |
| GA4 | `runReport` only. Dimensions: date, channel group, landing page, source / medium, device, new vs returning, event name. 10 metrics | Website, Leaks | `ah/google.js:119-135`, `:139-180`, `:500-510` |
| Search Console | `sites` list, `searchAnalytics/query` with date, query (200 rows), page (15 rows). Brand split by a word list in Locus | Website > Search | `ah/google.js:61`, `:192-215` |
| Clarity | `project-live-insights`, two shapes: 3 days by URL (every 8 hours), 1 day whole site (once a day into a 90-day history). Max 4 calls a day | Website > Behaviour | `ah/clarity.js:1-17`, `:117-135` |

Known limits already written in the code: Klaviyo reporting endpoints allow about 1 call a second, 2 a minute, 225 a day (`ah/klaviyo.js:23`, `:99`); metric-aggregates allow 60 a minute (`ah/klaviyo.js:358`). Locus is pinned to Klaviyo revision 2025-07-15 (`ah/klaviyo.js:16`); the newest is 2026-10-15 (https://developers.klaviyo.com/en/reference/api_overview).

---

## 2. Klaviyo: what the API can do that Locus does not use

Confirmed sources: reporting overview (https://developers.klaviyo.com/en/reference/reporting_api_overview), Get Profiles (https://developers.klaviyo.com/en/reference/get_profiles), API overview with the resource groups and endpoint counts (https://developers.klaviyo.com/en/reference/api_overview).

| # | Unused ability | What it is | Locus page | Value | Effort |
|---|---|---|---|---|---|
| K1 | **Forms and popups report** | `POST /api/form-values-reports` and `form-series-reports`. Stats: `viewed_form`, `submits`, `submit_rate`, `closed_form`, `qualified_form`, step views and step submits, by form and by form version, hourly to monthly. Forms group has 12 endpoints. Docs: reporting overview | Email and SMS > List: a "Popups" block | High. A popup is the top of the email list, and paid traffic lands on it. "Popup submit rate fell from 6% to 3% after the new theme" is a leak nobody sees today. Version grouping gives popup A/B results. This closes gameplan E9, whose API facts were marked UNVERIFIED: they are now confirmed | M |
| K2 | **Segment growth report** | `segment-values-reports` and `segment-series-reports`: `total_members`, `members_added`, `members_removed`, `net_members_changed`, over time. Docs: reporting overview | Email and SMS > List | Medium to high. Shows whether "Engaged 30 days", "VIP", "Giveaway entrants" are growing or shrinking. Replaces the slow one-by-one profile counts (`ah/klaviyo.js:85-93`, one call a second) with one report call | S to M |
| K3 | **A/B results** | `campaign-values-reports` and `flow-values-reports` accept `group_by` `variation` and `variation_name`. Locus never sends a group_by (`ah/klaviyo.js:256`, `:283`). Docs: reporting overview | Email and SMS > Campaigns, row expand | Medium. "Subject A beat subject B by 4 points of open rate" feeds the subject line view Cole liked in WelLTV. gameplan E13 called the API UNVERIFIED: confirmed | S |
| K4 | **Per-profile predictions** | `GET /api/profiles?additional-fields[profile]=predictive_analytics` returns `historic_clv`, `predicted_clv`, `total_clv`, `historic_number_of_orders`, `predicted_number_of_orders`, `average_days_between_orders`, `average_order_value`, `churn_probability`, `expected_date_of_next_order`, `ranked_channel_affinity`, `discount_affinity`. 100 profiles a page, 10 a second, 150 a minute with this field. Scope `profiles:read`. Docs: Get Profiles | Results > Customers | High for an ad agency, and the piece most like WelLTV. Nightly roll-up, no emails stored: (a) how many customers are due to reorder in the next 30 days, (b) how many are at high churn risk, (c) predicted 12-month value against what we paid to get them, (d) joined to `tw_orders` first click: which ad or angle brings customers with the highest predicted value. Klaviyo only computes these when the account has enough order history; small brands (Yak) may return blanks. Whether each brand's key has `profiles:read` is UNVERIFIED | M |
| K5 | **Flow series report** | `flow-series-reports`: any stat by hour, day, week or month per flow message. Locus rebuilds the daily line by hand from metric-aggregates (`ah/klaviyo.js:389-437`) | Email and SMS > Flows | Low to medium. Cleaner per-flow trend ("abandoned cart click rate by week"). Costs reporting quota (225 a day), so only on open | S |
| K6 | **More stats on the calls Locus already makes** | Same request, more names in the `statistics` array: `click_to_open_rate`, `delivery_rate`, `opens_unique`, `clicks_unique`, `bounced_or_failed_rate`, `failed`, `average_order_value`, `conversion_uniques`. Docs: reporting overview | Campaigns and Flows tables | Low effort, real gain. Click-to-open is the honest measure now that Apple inflates opens. AOV per campaign shows which sends sell bundles | S |
| K7 | **SMS cost and return** | `text_message_spend`, `text_message_credit_usage_amount`, `text_message_roi`, `message_segment_count_sum` on campaigns and flows with SMS. Docs: reporting overview | Email and SMS, SMS split card | Medium for SMS brands. SMS is the only email-side channel with a per-send cost, and Locus shows its revenue with no cost | S |
| K8 | **Group results by tag** | `group_by` `tag_name` on campaign and flow reports; Tags group has 26 endpoints. Docs: reporting overview, API overview | Email and SMS > Campaigns | Medium if the team tags sends ("BFCM", "Launch", "Giveaway"). Then "all BFCM emails: $X" is one call, and it lines up with the Calendar's season phases. Depends on tagging discipline, which is a guess | S |
| K9 | **Custom date ranges and year over year** | Reports take `start` and `end` up to 1 year, back to June 1, 2023. Locus always asks `last_90_days` (`ah/klaviyo.js:256`, `:282`). Docs: reporting overview | Email and SMS, period control | High this week: last year's Black Friday email results are one call away. gameplan E12 ("store daily Klaviyo numbers, no year over year for Black Friday") is partly solved without storing anything | S |
| K10 | **Other conversion metrics** | Any metric id can be the `conversion_metric_id`, or be read through metric-aggregates: Started Checkout, Added to Cart, Viewed Product, Active on Site. Locus only uses Placed Order (`ah/klaviyo.js:350-355`) | Email and SMS > Flows | Medium. "Abandoned cart flow: 40% of recipients came back to checkout, 12% bought" tells you whether the email or the checkout is the problem | S to M |
| K11 | **Deliverability by inbox** | metric-aggregates can group by a property. Grouping Bounced, Opened and Marked as Spam by email domain gives Gmail against Yahoo against Apple. UNVERIFIED: the exact property name ("Email Domain") is from my memory of the docs, not checked today | Email and SMS > List, a "Deliverability" block | Medium. gameplan parks this as "later, only if asked" (E13). Cheap on the 60-a-minute endpoint. Worth it the first time a brand's opens drop | M |
| K12 | **Tracking settings** | Tracking Settings group, 3 endpoints: the account's UTM settings. Docs: API overview. Field detail UNVERIFIED | Integrations, Klaviyo card: a "links are tagged" check | Medium. Triple Whale can only credit email if links carry UTMs. A brand with UTM tracking off shows low email revenue in Triple Whale and nobody knows why. One read per brand turns that into a card state | S |
| K13 | **Coupons** | Coupons group, 17 endpoints: create a coupon and bulk codes, read code status. Docs: API overview | Email and SMS > Campaigns (draft form), Calendar | Medium. Unique codes per send. Needs `coupons:write` on the key. gameplan E18 parks it | M |
| K14 | **Reviews** | Reviews group, 3 endpoints. Docs: API overview | Brand brain, Make | Only useful if a brand uses Klaviyo Reviews. Guess: none of ours do. Check one account before building. Triple Whale's `reviews_table` (Okendo, Yotpo) is the other door, see T8 | S to check |
| K15 | **Webhooks** | Webhooks group, 7 endpoints. Klaviyo pushes events to us instead of Locus polling every 6 hours. Docs: API overview. Which topics exist is UNVERIFIED | Calendar ticks, Changes made | Medium, fits Cole's "events, not timers" rule: "campaign sent" could tick the Calendar step the minute it happens. Webhooks may need an OAuth app or a paid tier (UNVERIFIED) | M |
| K16 | **Profile consent and source** | `additional-fields[profile]=subscriptions` gives consent per channel (email, SMS, push, WhatsApp) with timestamps. Docs: Get Profiles | Email and SMS > List | Low to medium. "Of 40,000 profiles, 22,000 can be emailed, 6,000 can be texted" in one nightly roll-up with K4 (same paging pass) | S once K4 exists |
| K17 | **Catalog and back in stock** | Catalogs group, 55 endpoints, including back-in-stock subscriptions. Docs: API overview | Stock (Lucky), Products | Low to medium. "312 people are waiting on the 56 degree wedge" is a buying signal for Supply. Guess on how many brands use back in stock | M |
| K18 | **Billing** | Billing group, 2 endpoints, new since our revision. What they return is UNVERIFIED | Integrations card | Low. Might show plan size against profile count so we warn a client before they hit a plan limit mid-BFCM. Check before promising | S to check |

Not available by API (so do not plan it): Klaviyo's peer benchmarks. No benchmark group appears in the API overview's resource list. Locus's hard-coded averages stay (email-sms.md 4a).

Also confirmed unused but already listed in `email-sms.md` 4a, so not repeated: recipient estimate, flow structure, flow create, suppressions, images, segment members to a Meta audience.

Quota note: K1, K2, K3, K5 all draw on the same reporting quota (about 225 calls a day per account, `ah/klaviyo.js:99`). With the 6-hour cache Locus has today, adding three report types costs about 12 more calls a day per brand. Fine.

---

## 3. Triple Whale: what is reachable that Locus does not use

### 3a. The finding

Locus's own code calls the SQL door "the Moby SQL API, the same data as Triple Whale's Moby" (`ah/stratdata.js:3`, `:41`) and uses it for one table. I listed the tables on that warehouse through the Triple Whale connector (`get-available-tables`, Lucky's shop, 2026-11-23). There are 60+. Table docs: https://triplewhale.readme.io/v1.0/docs/table-classification-by-business-object.

Caveats, said plainly:
- The table list came through the Moby connector. That Locus's `TW_API_KEY` on `orcabase/api/sql` reaches every one of these tables is likely (same warehouse, per the code's own note) but UNVERIFIED. Each needs one probe query. Remember the rule in `account-health/CLAUDE.md`: a 403 or 404 from Triple Whale is not proof of anything until a known-good call runs with the same key.
- A table existing does not mean a brand has data in it. It fills only when the brand connected that tool inside Triple Whale. Measured on Lucky, last 30 days: `email_sms_table` 5,465 rows (one provider), `web_performance_events_table` 1,501 events in 7 days (p75 load of the main content: 1,169 ms), `post_purchase_survey_table` 0, `subscription_metrics_table` 0, `reviews_table` 0 in 12 months.
- Attribution rule stays: attributed sales are `tw_ad_attr`, last platform click. Several tables below (`ads_table`, `email_sms_table`, `keywords_table`) hold the platform's own conversion counts. Use them for delivery and for email's own view only, labelled, never as attributed sales.

### 3b. Table by table

| # | Unused ability | What it is | Locus page | Value | Effort |
|---|---|---|---|---|---|
| T1 | **Products, refunds, bundles** | `product_analytics_tvf` (revenue, units, ad spend per product, variant, collection per day), `refunds_table` (refund by product, by refund date), `products_table` (catalog, out of stock) | Results > Sales, the lean Products section (gameplan K12) | High. This is the stand-in for Shopify while zero stores have the app (`integrations.md` problem 1). `integrations.md` rec 24 named it; this confirms the tables exist | M |
| T2 | **New against returning, cohorts, time between orders, from the source** | `orders_table` already has `is_new_customer` and `customer_id` for every order back to store start (`ah/stratdata.js:41`). Triple Whale publishes ready SQL for orders per customer (https://triplewhale.readme.io/v1.0/docs/sql-example-purchase-frequency-distribution-orders-per-customer). Locus's own `tw_orders` only has product ids from Dec 2025 (`ah/stratdata.js:5`) | Results > Customers (gameplan R1, R2, R3) | High. People-based repeat tiles, the cohort grid and time between orders can run on full history today. Also: campaign revenue from repeat against first-time buyers (gameplan E8, WelLTV's headline) by joining Klaviyo's attributed order ids, or simply email-attributed orders in `pixel_orders_table`, to `is_new_customer` | M |
| T3 | **Email and SMS by message per day, every provider** | `email_sms_table`: sent, delivered, opened, clicks, conversions, value, list subscribes and unsubscribes, per campaign and flow message per day and hour, with `channel` = the provider. `email_sms_settings_table`: subject lines and message copy | Email and SMS | Two uses. (1) **Possible Attentive door for Ice & Gold**: if Fela's Attentive is connected in Triple Whale, sends and results would be here with no Attentive API. UNVERIFIED: the doc's example providers are klaviyo and smsbump; run one probe on Ice & Gold. (2) Stored history: it keeps per-day rows, which Locus does not store for Klaviyo (gameplan E12). Also carries `flow_trigger_sonar_enabled`, so Locus can see if a brand uses Triple Whale's Sonar on a flow | S to probe, M to use |
| T4 | **Post-purchase survey** | `post_purchase_survey_table`: question, answer, order id, standardised source, `survey_type` KNO, FAIRING or TW-survey | Results > Customers survey card | High, because it removes a blocker. Locus built direct Fairing and Kno connections that need a key per brand; no brand has one and the card is empty everywhere (`integrations.md` 1b item 15). Triple Whale has its own free survey (TW-survey) and also ingests Fairing and Kno. If a brand turns on any of the three inside Triple Whale, Locus reads it with the key it already holds. Lucky has 0 rows, so somebody still has to switch a survey on | S for the read, plus one client step |
| T5 | **Site speed** | `web_performance_events_table`: LCP, INP, CLS, TTFB per page view, from the Triple Whale pixel. Has data on Lucky today | Website, and a Leaks rule | Medium to high, and brand new: Locus has no speed number anywhere. "Phone pages take 4.1 seconds to show the main image since the theme change" explains a conversion drop that ads cannot fix. One SQL, p75 by day | S |
| T6 | **Sessions and on-site journeys** | `sessions_table` (one row per visit: source, landing page, device, new or returning), `customer_journey_table` (every step: page view, add to cart, purchase), `web_analytics_table` (conversion rate by landing page, device, country) | Website funnel (gameplan F1), Leaks | High. This is funnel data on the same pixel that does attribution, so sessions and sales agree with the ad numbers. GA4 and Triple Whale disagree today and the funnel has "five drawings, three sources" (gameplan F1). Also what powers Triple Whale's own Product Journeys and path views | M |
| T7 | **Ad level, attributed, with new customers, by SQL** | `pixel_joined_tvf`: spend plus attributed revenue, new customer orders and new customer revenue per ad per day. `pixel_orders_table`: one row per order per touch with click time | Ads (new-customer CPA per ad), Suggested changes | Medium. Locus builds `tw_ad_attr` by paging orders with journeys (`ah/worker.js:1531-1568`). The table adds new-customer splits per ad without the paging. Use it to cross-check, not to replace, until numbers match to the cent | M |
| T8 | **Reviews** | `reviews_table`: text, rating, product, sentiment, verified. Okendo and Yotpo only per the table doc | Brand brain (voice of customer), Make | Medium, only for brands on Okendo or Yotpo that connected it. Lucky: 0 rows. `integrations.md` ranked a reviews integration 5th to build; this may make it a read, not a build | S to probe |
| T9 | **Subscriptions** | `subscription_metrics_table` (active, new, churned, recurring revenue per day), `subscriptions_table` (status, interval, cancel reason). Recharge and others | Results > Customers, for the pet and consumable brands | High for VetriPaws, Veterinary Formula, Dental Fresh, Party Patch if they use Recharge and connect it. VetriPaws and Dental Fresh have no Triple Whale shop yet (`integrations.md` problem 8), so this waits on that. `integrations.md` ranked subscriptions 6th to build | S to probe |
| T10 | **Search terms, paid and organic, in one table** | `search_terms_table`: Google Ads, Amazon and Search Console queries per day. `keywords_table`: quality score and impression share. `pixel_keywords_joined_tvf`: attributed revenue per keyword | Leaks > Search terms, Ads > By platform > Google | Medium. Fixes two gaps at once: Search Console is not linked for Bonk and Grunk, and Google Ads direct is missing on 6 brands (`integrations.md` 1c). If those brands connected Google inside Triple Whale, the data is already here. Attributed revenue per keyword is new | M |
| T11 | **Shopping and PMax by product** | `ads_product_metrics_table`: spend and results per product in Shopping and Performance Max | Ads > By platform > Google, Leaks | Medium. "PMax spends 60% on one putter" is the classic Shopping leak | S to M |
| T12 | **Creative by asset** | `creatives_table`: one row per image, video or copy asset per ad per day, with watch-through | Ads creative pages | Low to medium. Locus already groups by asset (`ads.asset_key`). Useful for Google and TikTok creative, where Locus has no asset view | M |
| T13 | **Amazon traffic** | `amazon_sales_traffic_table` (no description given) | Ads > By platform > Amazon row (gameplan A36) | Medium for Bonk. Would add sessions and conversion to the order count Locus already reads. Contents UNVERIFIED | S to probe |
| T14 | **Shipping** | `shipping_table`: shipment status, cost, on-time rate, from ShipStation or ShipBob | Calendar order-by cutoffs, Results > Profit | Medium in December. Real ship times against the order-by dates in the plan. Only if the brand connected a shipping tool. `integrations.md` ranked this 11th to build | S to probe |
| T15 | **AI visibility** | `ai_visibility_table`: how often the brand shows up in AI answers, with competitors and cited sources | Website > Search | Low now, rising. New ground no agency dashboard shows. Likely a paid Triple Whale add-on (guess) | S to probe |
| T16 | **Support tickets** | `cs_tickets_table`, `cs_messages_table`, `cs_agg_metrics_table` | Leaks, Brand brain | Medium during BFCM: "where is my order" spikes, objections for copy. Only if a helpdesk is connected in Triple Whale. `integrations.md` ranked a helpdesk 8th to build | S to probe |
| T17 | **Social comments and page stats** | `social_media_comments_table` (sentiment, risk), `social_media_posts_table`, `social_media_pages_table` | Social | Low to medium. Ad comment sentiment is a real signal on a bad offer. Guess: needs Triple Whale's social add-on | S to probe |
| T18 | **Segments and identity** | `customer_segmentation_table`, `customers_table` (has `statistic_predicted_spend_tier` LOW, MEDIUM, HIGH and consent status), `id_graph_table` | Results > Customers | Low to medium. A second, cruder prediction than Klaviyo's (K4) that needs no Klaviyo scope | S |

### 3c. Triple Whale features with no API found

I searched the Triple Whale docs for Sonar, Marketing Mix Model, Benchmarks, Product Journeys, Cohorts, Creative Cockpit and Total Impact. The public API reference covers API keys, the summary page, attribution and Data-In only (https://triplewhale.readme.io/reference, https://github.com/Triple-Whale/triple-whale-public-apis). So, as far as I could find:

| Feature | Can Locus read it? | What to do |
|---|---|---|
| Cohorts, Product Journeys, Creative Cockpit | Not as finished screens. The data under them is in the tables above (T2, T6, T12) | Rebuild the two views that matter (cohort grid, time between orders) from `orders_table` |
| Benchmarks (industry CPM, CPA, ROAS by peer group) | No API or table found. UNVERIFIED that none exists | Keep the Breezeway file Locus already reads (`ah/market.js:25`) for the market line. A person can read Triple Whale's benchmark screen for a client call |
| Marketing Mix Model, Total Impact attribution | No API or table found. Total Impact is a paid model (guess on plan) | Skip. Locus's rule is last platform click. The post-purchase survey (T4) is the cheap reality check |
| Sonar (sends richer events to Klaviyo and Meta) | Not a read. `email_sms_table` shows whether a flow trigger uses it | An Integrations card line: "Sonar: on or off" per brand. If on, abandoned-cart flows reach more people; that is a client upsell note, not a Locus feature |
| Moby (their AI) | Locus already talks to the same warehouse by SQL | Nothing. `moby_action_history_table` exists but is their chat log |
| Data-In API (push data INTO Triple Whale) | Yes, write side, 25,000 requests a minute (https://triplewhale.readme.io/reference/api-setup-guide-for-custom-sales-platform) | One real use: push Lucky's Whatnot sales in as external revenue so store MER is whole. Locus is Mobius only, so park it |

### 3d. Already pulled from Triple Whale, thinly shown

- 188 summary metrics a day are stored in `tw_daily` and few reach a screen (gameplan line 932).
- Seven attribution models are stored per ad (`ah/worker.js:1543`). Only last platform click is shown, by rule. First click is shown as a tag. Linear is never shown. One honest use: a "how many touches before buying" number per brand from the journey lengths, which costs nothing new.
- Touchpoints carry `clickDate` (`account-health/CLAUDE.md`, attribution section). Days from first click to order is derivable today and is not computed. It tells the buyer how long to wait before judging an ad, which is exactly what the "wait until 3 days" call rule assumes.

---

## 4. GA4: what the Data API can do that Locus does not use

Sources: funnel guide (https://developers.google.com/analytics/devguides/reporting/data/v1/funnels), dimension and metric list (https://developers.google.com/analytics/devguides/reporting/data/v1/api-schema).

| # | Unused ability | What it is | Locus page | Value | Effort |
|---|---|---|---|---|---|
| G1 | **Real funnel report** | `runFunnelReport`: steps built from events, counts users who went step to step, with a breakdown (device, channel; first 5 values by default), "next action" after a step, and a trended funnel by date. v1alpha only, so it can change. Can be sampled. Locus counts sessions per event name instead (`ah/google.js:507`), which is not a true funnel | Website funnel (gameplan F1), Leaks | High. "Of people who started checkout on a phone, 38% finished; on desktop 61%" and "after add to cart, most people went to /cart and left" are the questions the one-funnel component is meant to answer. Risk: alpha API. Keep the current count method as the fallback | M |
| G2 | **Site search terms** | Dimension `searchTerm` | Website, a "People searched for" block; Brand brain | Medium. What shoppers type into the store search is free product and copy research ("left handed", "gift card", "size chart"). Only works if the theme's search fires the event. Guess: most Shopify themes do | S |
| G3 | **Product page funnel** | `itemName` with `itemsViewed`, `itemsAddedToCart`, `cartToViewRate`, `purchaseToViewRate` | Results > Sales > Products (gameplan K12) | High. "The burgundy polo gets 4,000 views and a 2% add to cart; the navy gets 9%" is a page or price problem, and it tells the buyer which product to send ads to | S |
| G4 | **Ad name on site** | `sessionManualAdContent` (utm_content), `sessionCampaignName` with engaged sessions, add to carts, checkouts | Ads, per-ad drawer; Leaks | High. Sessions, engagement and add to cart per ad, to sit beside spend and Triple Whale sales. It is how the Grunk "$382, 345 clicks, 5 add to carts" read on 11-11 was done by hand. Depends on the UTM template in each ad account (memory note `meta-tracking-tags`). T6 can do the same from Triple Whale's pixel; pick one | M |
| G5 | **Every page, not only landing pages** | `pagePath` with views, engagement time, `scrolledUsers` | Website | Medium. The cart, the sale page and the size guide are rarely landing pages, so they are invisible today | S |
| G6 | **Coupon and shipping choice** | `orderCoupon`, `shippingTier` on purchases | Results > Sales, Calendar offers | Medium. Code use per day without Shopify. Triple Whale `orders_table.discount_code` is the better source (already reachable, `ah/stratdata.js:41`); GA4 is the backup | S |
| G7 | **City and region** | `city`, `region` | Results > Sales, a small map or list | Low to medium. Geo for creator events, retail, and Meta geo tests | S |
| G8 | **Hour and day of week** | `hour`, `dayOfWeek` | Email send-time view, Right now check | Low. When people shop, to time emails and judge intraday pace. Triple Whale hourly already feeds the Right now curve | S |
| G9 | **Checkout sub-steps** | Events `add_shipping_info`, `add_payment_info` in the event filter Locus already uses (`ah/google.js:507` lists add_to_cart, begin_checkout, purchase). UNVERIFIED that Shopify's GA4 app sends both | Website funnel | Medium. Splits "checkout drop" into shipping-cost shock and payment failure. One line change if the events exist | S |
| G10 | **Realtime** | `runRealtimeReport`: last 30 minutes. From my knowledge of the API, not re-read today | Live now header, launch day | Low to medium. "212 people on the sale page right now" at midnight on Black Friday. Triple Whale live summary already gives sales | S |
| G11 | **First-time purchasers** | `firstTimePurchasers`, `totalPurchasers` | Results > Customers | Low. Triple Whale is the truth for new customers. Skip unless a brand has no Triple Whale shop (VetriPaws, Dental Fresh, SpeedIn all have GA4 and no Triple Whale: there it is the only source) | S |
| G12 | **Batch calls** | `batchRunReports` runs up to 5 reports in one request (from knowledge, UNVERIFIED today). Locus fires about 9 single calls per Website open (`ah/google.js:144-147`, `:505-510`) | none, plumbing | Cuts subrequests, which the worker budget cares about | S |

Housekeeping that blocks all of this: gameplan X10 says Dartee may read the wrong GA4 property (UNVERIFIED there too). Fix before adding views.

---

## 5. Microsoft Clarity

Source: Microsoft's export API page, re-read today (https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-data-export-api). It confirms the header comment in `ah/clarity.js:1-17`.

**Hard limits (confirmed):** 10 requests per project per day. Last 1, 2 or 3 days only. Up to 3 dimensions per request. 1,000 rows, no paging. Results in UTC. Only project admins can make a token.

**Dimensions allowed:** Browser, Device, Country/Region, OS, Source, Medium, Campaign, Channel, URL. Locus uses URL, and no dimension for the site total. It never asks Device, Campaign, Source or Channel.

**Not in the API at all:** heatmap images, session recordings, recording links, funnels, per-element click data. The metrics are counts and percentages: traffic, scroll depth, engagement time, dead clicks, rage clicks, quick backs, excessive scroll, script errors, error clicks.

| # | Unused ability | What it is | Locus page | Value | Effort |
|---|---|---|---|---|---|
| C1 | **Phone against desktop per page** | One call a day: `dimension1=URL&dimension2=Device` | Website > Behaviour | High. Rage and dead clicks are nearly always a phone problem. Today's read mixes devices, so a broken phone button hides behind a fine desktop page | S |
| C2 | **Which ads send frustrated traffic** | One call a day: `dimension1=Campaign` (or `Source`, `Medium`) | Leaks, and the ad set scorecard | High, and nobody else shows it. "Visitors from campaign X scroll 18% and quick-back 40%" is a landing page mismatch, not a bad ad. Depends on UTMs. Campaign values are utm_campaign text, so they need matching to Meta names | M |
| C3 | **Use the unused calls** | Locus uses up to 4 of 10 a day (`ah/clarity.js:11`). C1 and C2 take 2 more. That still leaves 4 for a manual refresh | none | Free | none |
| C4 | **Store more than the site total** | The 90-day history holds whole-site rows only (`ah/clarity.js:125-129`). Page rows are overwritten every 8 hours. Clarity never gives more than 3 days back, so anything not stored is gone | Website > Behaviour, Leaks alerts (gameplan N4) | High. Store the top 20 pages a day, folded by path (gameplan X7). Then "rage clicks on /products/x doubled after Tuesday's theme push" becomes possible. Only reads when someone opens the page today (gameplan N4); move it to the daily tick | M |
| C5 | **Recordings and heatmaps as links** | No API. Locus can link out to the Clarity project with the page pre-filtered. The deep-link URL format is a guess and needs one test | Website > Behaviour, a "Watch sessions on this page" link per row | Medium. It is what Cole first expected to see (`ah/clarity.js:2`). A link is the honest version | S |
| C6 | **Clarity's MCP server** | Microsoft ships one with `query-analytics-dashboard` and `list-session-recordings` (filters: URL, device, browser, OS, country, city), plus newer AI citation and bot-activity tools (https://github.com/microsoft/clarity-mcp-server). It signs in with OAuth as a person; token sign-in is being retired. Whether the recordings tool returns links is not stated | Ask Locus only, if at all | Low for now. It is built for a person's chat client, not a worker with one token per brand. Worth a second look only if Cole wants "show me 5 recordings of people who rage-clicked on checkout" inside Ask Locus | L, uncertain |

Coverage is still the first problem: Clarity is linked on 3 of 11 brands, with three more waiting on a token from Cole (`integrations.md` problem 6). Triple Whale's site speed table (T5) is live for more brands than Clarity is.

---

## 6. Google Search Console

Sources: API index (https://developers.google.com/webmaster-tools/v1/api_reference_index), query method (https://developers.google.com/webmaster-tools/v1/searchanalytics/query).

The whole API is four things: search analytics, sitemaps, sites, URL inspection. Locus uses search analytics with 3 of its 8 dimensions.

| # | Unused ability | What it is | Locus page | Value | Effort |
|---|---|---|---|---|---|
| S1 | **Google's own brand split** | Dimension `brandedClassification`, data from Feb 21, 2026. Locus guesses brand queries from a word list per brand (`ah/google.js:207-209`) | Website > Search | High for an ad agency. Branded search clicks are the cleanest free read on whether ads are building demand: spend goes up, branded searches should follow. Google's split is more accurate than a word list and needs no setup per brand | S |
| S2 | **Page and query together** | `dimensions: ['page','query']`. Locus asks them apart, pages capped at 15 (`ah/google.js:202-203`). Row limit is 25,000 | Website > Search, page drill | Medium. Which searches land on which page; two pages fighting for one search; queries sitting at position 5 to 15 that one title change could lift | S |
| S3 | **Device and country** | `device`, `country` | Website > Search | Low to medium. Phone position is often worse than desktop | S |
| S4 | **Search appearance** | `searchAppearance`: product results, merchant listings, review snippets and so on | Website > Search | Medium for stores. Shows whether product rich results are earning clicks. Ties to the Merchant Center gap in `integrations.md` | S |
| S5 | **Other search types** | `type`: image, video, discover, googleNews. Default is web only | Website > Search | Low to medium. Image search matters for jewelry and apparel (Ice & Gold, Grunk). Guess on size | S |
| S6 | **Today, by the hour** | `dataState: hourly_all` with the `hour` dimension; `all` includes fresh days. Locus takes the default, final data only, which runs 2 to 3 days behind | Right now check, launch days | Low to medium. Branded search by hour during a launch or a creator post | S |
| S7 | **Is this page in Google** | `urlInspection.index.inspect`: index status of one URL. Daily quota per site is from memory about 2,000, UNVERIFIED | Calendar countdown step, Website | Medium. A new sale or product page that Google has not indexed gets no free traffic. One check per Calendar date with a landing page: "Black Friday page: indexed, last crawled Nov 19" | S to M |
| S8 | **Sitemaps** | `sitemaps.list`: submitted sitemaps, errors, warnings, last read | Integrations card or Leaks | Low. A broken sitemap after a theme or domain change. One call per brand a day | S |
| S9 | **Keep history** | Search Console holds 16 months (from memory, UNVERIFIED). Locus caches one hour and stores nothing (`ah/google.js:195`) | Website > Search | Medium. A weekly stored row per brand makes year over year for branded search possible in 2027 | S |

Coverage: missing on Bonk, Grunk, Dental Fresh, SpeedIn, VetriPaws (`integrations.md` 1c). T10 may cover some of those through Triple Whale.

---

## 7. What I would build first

Ranked by value over effort. All sit on access Locus already holds.

| Rank | Item | Why first | Effort | Fits gameplan |
|---|---|---|---|---|
| 1 | Probe pass: one query per Triple Whale table per brand through Locus's own key, plus `profiles:read` on each Klaviyo key. Output: a grid of which brand has data where | Every item below depends on it. Half a day. It also answers whether Ice & Gold's Attentive is already readable (T3) | S | new, before Phase 5 |
| 2 | T4 survey through Triple Whale | Fills a card that is empty on every brand, with no new key | S | Customers |
| 3 | K9 last year's BFCM email, K6 more stats, K3 A/B rows | Three small changes to calls Locus already makes | S each | E12, E13 |
| 4 | T5 site speed line on Website, with a Leaks rule | New number, data already flowing | S | N4 neighbour |
| 5 | S1 Google's brand split, S2 page plus query | Small, and branded search is the demand signal for ads | S | Website |
| 6 | C1 device split and C2 campaign split in Clarity, C4 stored daily | Uses calls already paid for | S to M | N4, X7 |
| 7 | K1 popups and K2 segment growth | Biggest missing Klaviyo area, now confirmed | M | E9 |
| 8 | T1 products and refunds, G3 product page funnel | The Products section without Shopify | M | K12 |
| 9 | T2 cohorts and repeat on full history, with email revenue split new against repeat | The WelLTV-shaped pages | M | R1 to R3, E8 |
| 10 | K4 predictions roll-up | The most "WelLTV" number Locus could own: predicted value against cost to acquire, by ad | M | Customers, later |

Then, by which brands turn out to have data: T9 subscriptions (pet brands), T10 search terms, G1 real funnel, S7 index check on Calendar dates.

## 8. What Cole would approve here

- Yes or no to the probe pass (rank 1). It is read only.
- For T4: which brands should switch on a post-purchase survey inside Triple Whale. That is a client step, not code.
- For K4: is it fine to read customer profiles nightly and keep only totals (no emails or names stored)?
- For C2 and G4: these lean on UTM tags being the same in every ad account. Confirm the house UTM template is the rule.

## 9. What I could not verify

- That `TW_API_KEY` on `orcabase/api/sql` reaches every table the Moby connector lists. Likely, not tested.
- Which Triple Whale tables hold data for brands other than Lucky.
- Whether Attentive data lands in `email_sms_table` for Ice & Gold.
- Which scopes each brand's Klaviyo key carries beyond flows, campaigns and templates (only those three were probed, `account-health/CLAUDE.md` 2026-10-09).
- Klaviyo: the exact property name for grouping by inbox provider (K11), webhook topics and plan needs (K15), what Billing returns (K18), whether any brand uses Klaviyo Reviews (K14).
- Triple Whale: that Benchmarks, MMM and Total Impact have no API. I found none; absence is not proof.
- GA4: realtime and batch methods were not re-read today; whether Shopify sends `add_shipping_info` and `add_payment_info`; whether themes fire site search.
- Clarity: the deep-link URL format for recordings filtered to a page; whether the MCP recordings tool returns links.
- Search Console: URL inspection quota and the 16-month history figure are from memory.
- All effort sizes are guesses.
