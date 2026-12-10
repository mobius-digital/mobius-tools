# Round 2: unused abilities, part 1 (Meta Marketing API and Shopify Admin API)

Date: 2026-11-23. Adds to `docs/locus-audit-2026-11-23/integrations.md` (sections 1, 5 and 4) and `gameplan.md` (A16, A24, I1, items 18 to 21, Phase 7). It does not repeat them. Where an idea is already in the gameplan, the row says so and only adds what is new.

How to read the tables: Value is for an agency running client accounts. Effort is a guess: S = under a day, M = 2 to 4 days, L = a week or more. "ah/" = `account-health/worker/src/`, "pw/" = `profit/worker/src/`.

Short paths used for sources:
- Meta docs: `MD/` = `https://developers.facebook.com/docs/`
- Shopify docs: `SD/` = `https://shopify.dev/docs/`

What I could not verify is marked GUESS or UNVERIFIED. Three Meta doc pages returned 404 to the fetch tool (insights field reference, ad rules execution spec, budget scheduling, dataset quality). Claims that lean on those pages are marked.

---

## 1) What Locus uses today (from code)

### Meta (Graph v23.0, `ah/metaaccess.js:11`)

| Area | What is read or written | Where |
|---|---|---|
| Account | `id, account_id, name, currency, timezone_name, account_status` | `ah/worker.js:507` |
| Structure | campaigns (objective, status, budgets, bid strategy), ad sets (budget, optimisation goal, min spend, start and end time) | `ah/worker.js:397`, `:398` |
| Insights | account daily; ad daily with spend, reach, clicks, outbound clicks, actions, video plays, thruplays, 25/50/75/100% watched | `ah/worker.js:710`, `:898`, `:903` to `:905` |
| Hourly | account spend by hour (`hourly_stats_aggregated_by_advertiser_time_zone`) | `ah/checknow.js:122` |
| Breakdowns | ONE ad at a time, on demand: placement, and age x gender | `ah/creative.js:208`, `:209` |
| Activity log | `event_type, actor_name, object_*, extra_data`. No `application_name`, no `date_time_in_timezone` | `ah/worker.js:857` |
| Spending limit | one field, `adtrust_dsl`. Falls back to numbers typed in by hand | `ah/standing.js:95`, `:32`, `:100` |
| Audiences | lists existing custom audiences (id, name) so a write can attach or exclude one | `ah/metawrite.js:680` |
| Previews | ad preview iframe | `ah/worker.js:4097` |
| Partner assets | which ad accounts, Pages, pixels and catalogs the agency holds. Names only, never opened | `ah/metaaccess.js:77` to `:81` |
| Writes | pause, resume, budget, min and cap, rename, duplicate, copy ad, create ad, ad copy, bid, targeting, schedule, create campaign, create ad set, undo | `ah/metawrite.js:347` to `:837` |
| Organic | publish to Facebook and Instagram, first comment | `ah/socialpost.js:120`, `:300` |
| Ad status | review and rejected states are read for Trybe creator ads only | `ah/trybe.js:175` |

Not found anywhere in `ah/` or `pw/` (grep, 2026-11-23): `adrules_library`, `ads_archive`, `reachestimate`, `delivery_estimate`, `ad_studies`, `leadgen_forms`, `/leads`, `adspixels`, `da_checks`, catalog `diagnostics`, `spend_cap`, `amount_spent`, `funding_source`, `disable_reason`, `learning_stage_info`, `issues_info`, `recommendations`, `quality_ranking`, `adset_schedule`, `frequency_control_specs`, `saved_audiences`, lookalike creation, `action_breakdowns`, `video_play_curve_actions`, and the asset breakdowns (`image_asset`, `video_asset`, `title_asset`, `body_asset`).

### Shopify (Admin GraphQL 2026-07, `pw/worker.js:239`)

| Area | What is read or written | Where |
|---|---|---|
| Scopes | `read_orders, read_customers, read_products, read_reports, write_products, write_discounts` | `profit/shopify.app.toml:52`, `pw/worker.js:236` |
| ShopifyQL | TWO queries only, both `FROM customers` (new customers, spend, order count, by month) | `pw/worker.js:1059`, `:1062` |
| Orders | last 30 days: total, customer order count, first 10 line item titles | `pw/worker.js:304`, `pw/shopifyapp.js:66` |
| Products | 25 newest: title, status, total stock, lowest price. Product search for writes | `pw/shopifyapp.js:60`, `ah/shopifywrite.js:48` |
| Writes | product status, title, tags, price; make a discount code; switch a code on or off | `ah/shopifywrite.js:97`, `:101`, `:141`, `:155` |
| Webhooks | `APP_UNINSTALLED` plus the three privacy webhooks every app must have | `pw/worker.js:256`, `profit/shopify.app.toml:36` to `:46` |
| Storefront | public `products.json` (no token) for titles and photos | `ah/stratmake.js:174`, `pw/worker.js:1323` |

Live state from the earlier audit: zero stores have the app installed (`integrations.md:80`, `:206`). So every Shopify row below is "ready to build", not "ready to use", until the review lands. The scope list is the thing to decide NOW, because adding a scope later makes every store approve the app again.

Stale comment found: `ah/shopifywrite.js:10` still says the app "asks only read scopes". The toml asks write scopes. Already noted in `integrations.md:207`.

---

## 2) Meta: abilities Locus does not use

### 2a) The short list (do these first)

| # | Ability | What it is | Locus page it feeds | Value | Effort |
|---|---|---|---|---|---|
| M1 | Real spending limit and billing | Ad account fields `spend_cap`, `amount_spent`, `balance`, `funding_source_details`, `disable_reason`, `min_daily_budget` | War Room headroom; Live now header; Integrations card | High | S |
| M2 | Why an ad set is not delivering | Ad set fields `learning_stage_info`, `issues_info`, `recommendations` | Live now (a chip on each ad set); Suggested changes | High | S |
| M3 | Ad set start and stop by clock | `adset_schedule` + `pacing_type` (day parting), and scheduled budget bumps (`budget_schedule_specs`) | Calendar phase flips; Live now | High | M |
| M4 | Automated rules that live in Meta | `adrules_library`: schedule or trigger rules that run inside Meta even if Locus is down | Goals and ad rules; Suggested changes | Medium to High | M |
| M5 | Build audiences | Create website, engagement, customer list and lookalike audiences | Live now > Audiences (new small tab) | High | M |
| M6 | Breakdowns for the whole account | Age, gender, placement, device, country for every ad, not one ad on click | Ad results; Reports | Medium | M |
| M7 | Comments on ads | Read, reply, hide comments on the ad's post | Ad results (ad card); a client "Comments" list | Medium to High | M |
| M8 | Tracking health | Pixel fields, Dataset Quality, catalog diagnostics | Integrations > Meta card | High | M |

Detail and sources:

**M1. Spending limit and billing.** The Ad Account object carries `spend_cap` ("maximum amount the account can spend"), `amount_spent`, `balance`, `funding_source`, `funding_source_details`, `account_status`, `disable_reason`, `min_daily_budget` (MD/marketing-api/reference/ad-account/). Locus asks for `adtrust_dsl` only (`ah/standing.js:95`), a field that is not on that reference page, and when Meta does not answer it uses six numbers Cole typed on 11-22 (`ah/standing.js:32`). `gameplan.md:928` already says "the limit read is broken". What is new here: the named replacement fields. `spend_cap` minus `amount_spent` is the account spending limit left. NOTE: Meta has two different limits. The account spending limit (`spend_cap`) is one. The daily spending limit Meta sets on newer accounts (what Grunk hit at about $993 a day) is the other, and that is what `adtrust_dsl` is meant to be. GUESS: `adtrust_dsl` still works on some accounts and returns nothing on others; test it live per brand before trusting either. Also free with this: a red banner when `account_status` is not 1 or a card fails (`disable_reason`, `funding_source_details`), plus billing events from the activity log (`ad_account_billing_charge`, `funding_event_successful`, MD/marketing-api/reference/ad-activity/).

**M2. Delivery problems.** `learning_stage_info` = "whether the ad set is still in the learning phase", `issues_info` = "issues that are preventing the ad set from delivering", `recommendations` = "suggested improvements ... returned only when recommendations exist" (MD/marketing-api/reference/ad-campaign/). Today a set that Meta is not delivering just looks like "on, no spend". This ties straight to Cole's 11-12 rule: "if a set gets no spend, find out why". Three extra fields on a read Locus already makes (`ah/worker.js:398`). The Meta ads connector in this session also exposes an "opportunity score" and "anomaly signal" (tool names `ads_get_opportunity_score`, `ads_insights_anomaly_signal`), so Meta treats these as first class. UNVERIFIED whether those two are on the public Graph API or only in Meta's own connector.

**M3. Scheduling.** Locus already sets start and end times (`ah/metawrite.js:739`). Not used:
- `adset_schedule` with `pacing_type` = run only certain hours or days (MD/marketing-api/reference/ad-campaign/). Works on lifetime budgets only (GUESS from memory of Ads Manager behaviour; the page did not say).
- `budget_schedule_specs`: planned budget increases for a set window ("high demand periods") with `time_start`, `time_end`, `budget_value`, `budget_value_type` (same page). This is the direct answer to the note in `bfcm-meta-structure` that "budgets are NOT scheduled in Meta (weekend jumps exceed Meta's cap)". UNVERIFIED: the limits on how big a scheduled jump may be; the budget scheduling doc page 404'd. Test on one campaign before promising it.
- Feeds: Calendar phase flips (Black Friday midnight, Cyber Monday add, order-by cutoffs) without anyone awake at 12:00am.

**M4. Automated rules.** `POST act_<id>/adrules_library` with `name`, `evaluation_spec`, `execution_spec`. Two kinds: schedule based (checks on a timer) and trigger based ("evaluates in real time, as soon as the relevant ad objects' metadata or Ad Insights data change") (MD/marketing-api/ad-rules/). Ad sets expose `adrules_governed` so a screen can show which rules watch a set (MD/marketing-api/reference/ad-campaign/). The actions list page 404'd; from memory the actions are pause, unpause, change budget, change bid, rebalance budget, notify, and ping a URL. UNVERIFIED.
- Honest take: Locus's own call rules use Triple Whale attribution and "ad set first" judgement. Meta rules only see Meta's numbers. So do NOT move the cut and scale rules into Meta. Use Meta rules for three safety nets only: (1) a hard stop if an ad set spends over X with zero Meta purchases in a day, (2) a ping to Locus when an ad is rejected or a set leaves learning (trigger rule with a webhook), (3) pause at a set time as a backup to the calendar. Value Medium to High because it works when the Locus cron is late.

**M5. Audiences.** `ads_management` is "required to create and update custom audiences"; types are customer file, website (pixel rules), engagement (Page, Instagram, lead form, video viewers) and lookalike; saved audiences are listable (MD/marketing-api/audiences/overview). Already in the gameplan as A16 and E14 (`gameplan.md:636`, `:701`). New details that change the plan:
- Customer list audiences have a terms step per ad account and Meta flags lists that hint at health or money status (blocked from new campaigns since 2025-09-02, `operation_status` 471). Relevant to VetriPaws and the Synergy pet health brands. Start with pixel and engagement audiences, which need no list.
- An audience not used in an active ad set for two years is flagged and deleted 90 days later (same page). Worth one line on the Audiences tab.
- The five audiences every brand needs, as one-tap presets: buyers 180 days (pixel Purchase), visitors 30 days, add to cart 14 days no purchase, Instagram and Facebook engagers 90 days, giveaway entrants (pixel Lead 30 days). Memory shows three of these were made by hand in November.

**M6. Breakdowns at account level.** The breakdown list: `age, gender, country, region, dma, impression_device, device_platform, publisher_platform, platform_position, product_id, frequency_value`, the asset breakdowns `image_asset, video_asset, title_asset, body_asset, call_to_action_asset, link_url_asset, description_asset`, and `pa_creator_ig_handle` (MD/marketing-api/insights/breakdowns). Locus uses placement and age x gender, one ad at a time (`ah/creative.js:208`). `gameplan.md:580` parks this as "not doing unless Cole asks". Three that are worth un-parking because they answer questions Cole already asks:
- `pa_creator_ig_handle`: results by creator handle for partnership ads. "Data is available from September 24, 2026" and it cannot be combined with other breakdowns. Feeds the Creators pages and the creator graduate rule (3+ live videos) with no ad-name parsing. NEW since the first audit. High for Lucky and the Trybe brands.
- `product_id`: which catalog product was shown. Only matters when catalog ads run. Low today.
- `frequency_value` with `reach`: how many people saw the ad 1, 2, 3, 4+ times. Feeds the refresh rule ("CTR down 20% AND frequency up").
- Limits to respect: purchases by `region` or `dma` are no longer returned; `impression_device`, `frequency_value` and the hourly breakdowns "may be unavailable for some accounts from August 6, 2026" unless switched on in feature settings (same page). The hourly one is what Right now uses (`ah/checknow.js:122`). CHECK that it still answers on every brand.
- Purchases in a breakdown are Meta's count, not Triple Whale. Label them, as `ah/creative.js` already does.

**M7. Comments on ads.** `GET /{object-id}/comments` reads; a Page token with the MODERATE task or `pages_manage_engagement` publishes replies; delete goes through the comment id (MD/graph-api/reference/object/comments/). The ad's post id is the creative's `effective_object_story_id` (GUESS on the exact field name, from memory; the page fetched did not cover ads). Hiding is `is_hidden` on the comment (from memory, UNVERIFIED). The token today has `pages_read_engagement` but NOT `pages_manage_engagement` (`integrations.md:46`), so reading is likely possible now and replying or hiding needs one more permission. Use: (1) objections and questions straight into the brand's voice-of-customer and the copy brief, (2) a "comments to answer" list during a sale, (3) auto hide of spam and competitor links. Agencies sell this as "community management". Medium to High in Q4.

**M8. Tracking health.** Already in `integrations.md:372` (item 20) and `gameplan.md:946` as a card. The exact reads:
- Pixel fields `last_fired_time`, `is_unavailable`, `enable_automatic_matching`, `automatic_matching_fields`, `first_party_cookie_status`, `match_rate_approx`, `event_stats`, and edges `stats` and `da_checks` (MD/marketing-api/reference/ads-pixel/).
- Catalog `GET /{catalog-id}/diagnostics`, filterable by type (attributes, image quality, policy, checkout), severity (must fix or opportunity) and affected channel (MD/marketing-api/reference/product-catalog/diagnostics/).
- Event match quality per event comes from the Dataset Quality API. Its doc page 404'd; the Meta connector in this session lists `ads_get_dataset_quality` and `ads_get_dataset_stats`, so it exists. UNVERIFIED: it may need the token to be the dataset's owner or a named partner.
- The VetriPaws "is checkout tracking working" question sat open for two weeks (media-buying notes 11-11 to 11-13). One read of `stats` by event would have answered it the same day.

### 2b) The rest

| # | Ability | What it is | Locus page | Value | Effort | Source and notes |
|---|---|---|---|---|---|---|
| M9 | A/B tests | `POST /<business>/ad_studies`, `type=SPLIT_TEST` (ad sets or campaigns) or `SPLIT_TEST_V2` creative test (2 to 7 ads, each cell one ad). Results: `high_performer_ids`, `confidence_by_ad_object_id`. Limits: 100 studies at once | Tests | Medium | M | MD/marketing-api/guides/split-testing. Fits "Angle / Concept / What we're testing". Lets a creative test get even spend, which answers "let it fight" without minimums. Meta picks the winner on Meta's numbers, so show TW beside it |
| M10 | Lift tests | Holdout test: does Meta cause sales at all | Money or Reports (one a quarter) | Medium | L | The split test page only says to ask a Meta rep. The session's Meta connector has `ads_experiment_lift_create_test`, so it can be self-serve. UNVERIFIED on the public API. Needs real spend; only Lucky and Dartee are big enough (GUESS) |
| M11 | Ad Library | `ads_archive`: search by keyword or up to 10 Page ids. Returns copy, start and stop dates, snapshot link, platforms | Research / Inspiration; a "Competitors" block on the brand page | Low to Medium | M | MD/graph-api/reference/ads_archive/, MD/graph-api/reference/archived-ad/. BIG LIMIT: for normal (non political) ads it only returns ads that reached the EU or UK, and never spend or impressions. US-only competitors will be missing. Atria already covers this better (`ah/atria.js`). Skip unless Atria goes away |
| M12 | Reach and delivery estimates | `delivery_estimate` on an ad set, `reachestimate` on the account: audience size and expected daily results for a targeting spec | New ad set sheet; Audiences tab | Low to Medium | S | MD/marketing-api/reference/ad-account/, .../ad-campaign/. Good guard: warn when a "Past buyers" set is too small to spend its budget (Bonk, I&G) |
| M13 | Minimum budgets | `minimum_budgets` edge | Budget sheet | Low | S | MD/marketing-api/reference/ad-account/. Explains "Meta refuses a CBO budget under the sum of ad set minimums" before the write fails |
| M14 | Targeting in plain words | `targetingsentencelines` on an ad set | Live now ad set row | Medium | S | MD/marketing-api/reference/ad-campaign/. Meta writes the sentence ("People who match: ... Exclude: ..."). Client-friendly and free. Shows at a glance whether the buyer exclusion is on, which was asked about three times in November |
| M15 | Quality rankings | `quality_ranking`, `engagement_rate_ranking`, `conversion_rate_ranking` per ad (below average / average / above) | Ad results card | Medium | S | From memory; the insights field page 404'd. UNVERIFIED. The session's Meta connector has `ads_insights_auction_ranking_benchmarks` and `ads_insights_industry_benchmark`. A plain "Meta rates this ad below average for quality" is a good refresh signal |
| M16 | Full video retention curve | `video_play_curve_actions` (percent still watching each second), `video_avg_time_watched_actions`, `video_30_sec_watched_actions` | Ad results video card; creator feedback | Medium | S | From memory, UNVERIFIED (page 404'd). Locus stores only the four quarter marks (`ah/worker.js:905`). The curve shows the exact second people leave, which is what an editor needs |
| M17 | Asset breakdowns | Results per headline, per primary text, per image inside one flexible or dynamic ad | Ad results | Low | M | MD/marketing-api/insights/breakdowns. Cole ruled out flexible ads for Black Friday (11-16), so low until that changes |
| M18 | Action breakdowns | `action_reaction` (love, angry, haha), `action_video_sound`, `action_carousel_card_id`, `action_destination` | Ad results | Low | S | Same page. Carousel card results are the one useful bit |
| M19 | Lead forms | `/<form>/leads`, `/<ad>/leads`, live webhook; needs `leads_retrieval` + `pages_manage_ads` | Giveaway and leads pages | Low today | M | MD/marketing-api/guides/lead-ads/retrieving. Giveaways run to a site page with the pixel Lead event, not Meta forms. Only worth it if a brand moves to instant forms (cheaper leads, lower quality). Would let Locus push leads to Klaviyo with no Zapier |
| M20 | Activity log, the missing fields | `application_name`, `actor_id`, `date_time_in_timezone` | Changes made | Medium | S | MD/marketing-api/reference/ad-activity/. `application_name` says WHICH tool made a change (Ads Manager, Mobius Tools, a client's other app). Cole's rule is "say who made a change"; on 11-17 a budget was reverted "by Mobius Tools 21 min later" and nobody knew which job. Locus asks for neither field (`ah/worker.js:858`). NOTE the doc says the edge "doesn't have any parameters" yet Locus passes `since, until` and it works; treat that as undocumented and keep the smaller page fallback |
| M21 | Catalog writes | Product sets, feeds, feed rules | Products | Low | L | Session Meta connector lists catalog create and update tools. No brand runs catalog ads as a main lane (GUESS). Read diagnostics (M8) first |
| M22 | Frequency caps | `frequency_control_specs` | none | Low | S | Only for Reach and ThruPlay goals (MD/.../ad-campaign/). Not used by sales campaigns |
| M23 | Attribution setting per ad set | `attribution_spec` | Live now ad set row | Low to Medium | S | Same page. One mixed-up ad set (1-day click vs 7-day click) makes Meta's numbers impossible to compare. A one-line check |
| M24 | Page and Instagram insights | Organic reach, followers, post results | Social | Medium | M | Already flagged UNVERIFIED in `integrations.md:278`. Not researched further here |

### 2c) One risk found on the way

Locus is pinned to Graph **v23.0** (`ah/metaaccess.js:11`, `account-health/CLAUDE.md` "Meta API notes"). Meta's docs today show **v27.0** in examples (MD/marketing-api/ad-rules/). Meta retires versions on a schedule, and `account-health/CLAUDE.md` already records one break from this (`?ids=` died "in v26.0+" and failed silently for months). GUESS: v23.0 has months, not years, left. Add a version bump to the worker backlog before any of the builds above, and re-test the hourly breakdown at the same time (see M6).

---

## 3) Shopify: abilities Locus does not use

### 3a) Decide the scopes now

Every new scope means each store must approve the app again, and public-app review looks at each one. The toml has six (`profit/shopify.app.toml:52`). Suggested additions, ranked:

| Scope | Unlocks | Add? | Source |
|---|---|---|---|
| `read_inventory` | Stock levels, `INVENTORY_LEVELS_UPDATE` webhook, ShopifyQL `inventory` tables | YES (already an open question in `gameplan.md:1271`) | SD/api/usage/access-scopes |
| `read_discounts` | List every live discount with its end date; discount webhooks | YES. Today the app can WRITE discounts but the scope to list them all is separate | same |
| `read_returns` | Returns and reasons; `RETURNS_REQUEST` webhook | Yes | same |
| `read_all_orders` | Orders older than 60 days. Needs Shopify approval for a Partner app | Yes, if LTV is to come from Shopify and not Triple Whale | same |
| `read_themes` | See which theme is live, `THEMES_PUBLISH` webhook | Yes (read only) | same |
| `read_content` / `read_online_store_pages` | List pages and blog posts (sale landing pages) | Maybe | same |
| `read_markets` | Markets and currencies | Only for brands selling outside the US | same |
| `write_themes` | Edit theme files. Needs a separate exemption from Shopify | NO for now | SD/api/admin-graphql/latest/mutations/themeFilesUpsert |
| `write_pixels` + `read_customer_events` | Install a web pixel from the app | No. Triple Whale and Meta already do this | SD/api/usage/access-scopes |
| `read_draft_orders` | Draft orders (wholesale, manual) | Low | same |
| `read_shopify_payments_payouts` / `_disputes` | Payouts, chargebacks | Low for Locus; this is Ledger territory | same |
| `read_own_subscription_contracts` | Only the app's OWN subscriptions. Does not read Recharge or Shopify Subscriptions data | No | same |

### 3b) Abilities

| # | Ability | What it is | Locus page it feeds | Value | Effort |
|---|---|---|---|---|---|
| S1 | ShopifyQL, all of it | 40 or so report tables through one query the app already has the scope for | Money, Products, Website, Live now | High | M |
| S2 | Discounts, read side | Every code and automatic discount with start, end, usage | Calendar "date drift check" (C6); Live now "offer on the site" row | High | S |
| S3 | Webhooks | Live events instead of polling | Right now, Changes made, Stock alerts | High | M |
| S4 | Abandoned checkouts | Open checkouts with value and items | Website funnel; email and SMS | Medium | S |
| S5 | Customer segments | Shopify's own segments incl. predicted spend and RFM | Customers; audience sync to Meta | Medium to High | M |
| S6 | Inventory | Stock by product, days left, sell-through | Stock; Suggested changes ("ease off, selling out") | High | M |
| S7 | Returns | Return rate and reasons by product | Money (true margin); Products | Medium | S |
| S8 | Themes and pages, read | Which theme is live, when it changed, list of pages | Changes made; Calendar | Medium | S |
| S9 | Metafields and metaobjects | Custom data on products (cost, launch date, review score) | Products; Studio product facts | Medium | S |
| S10 | Shop campaigns numbers | Results of Shopify's own Shop app ads | By platform | Low to Medium | S |
| S11 | Markets | Countries, currencies, local prices | Brand settings | Low | S |
| S12 | Draft orders | Manual and wholesale orders | Money | Low | S |
| S13 | Product reviews | Review text and stars | Brand brain (voice of customer); Studio | Medium | M |
| S14 | Marketing events back to Shopify | Tell Shopify about our campaigns so its reports credit them | none | Low | M |

Detail and sources:

**S1. ShopifyQL.** `shopifyqlQuery` "requires `read_reports`", which the app already asks for (SD/api/admin-graphql/latest/queries/shopifyqlQuery). Locus runs two queries, both on `customers` (`pw/worker.js:1059`, `:1062`). The full table list for 2026-10 (SD/api/shopifyql/2026-10/schemas):
- Sales: `sales`, `discounts`, `returns`, `sales_taxes`, `subscriptions`
- Orders: `fulfillments`, `profitability`, `shipping_labels`
- Sessions and behaviour: `sessions`, `searches`, `search_queries`, `search_conversions`, `web_performance`, `shopify_forms`, `shop_product_impressions`
- Inventory: `inventory`, `inventory_by_location`, `inventory_adjustment_history`
- Marketing: `campaign_sales`, `campaign_sessions`, `campaign_products`, `marketing_engagements`, `shop_campaign_insights`
- Money: `payments`, `payouts`, `chargebacks`, `fees`, `gift_cards`
- It also supports `COMPARE TO previous_period`, `TIMESERIES` and `WITH LAST_CLICK_ATTRIBUTION` (SD/api/shopifyql).

What this buys, in order of use:
1. `sessions`: the store's own funnel (sessions, added to cart, reached checkout, bought) by landing page, device and traffic source. This is the Grunk question from 11-14 ("BF deals page 0.19% vs home 2.2%") as a standing table, with no GA4 and no Clarity token. Field names were NOT listed on the page fetched; confirm on the `sessions` schema page before building. 
2. `sales` by product, variant, discount code and new vs returning: real line items (the gap named in `gameplan.md:945`).
3. `profitability`: Shopify's own gross profit using the cost per item the merchant typed in. A second opinion on the margin problem (Locus has Grunk at 0.83 margin, which is wrong per the 11-11 note).
4. `search_queries`: what shoppers type in the site search box. Free copy and product ideas. Nobody at Mobius looks at this today (GUESS).
5. `web_performance`: site speed from Shopify. A client-facing "site health" line.
6. `campaign_sales` / `campaign_sessions`: sales by UTM campaign as Shopify sees them. A third view beside Triple Whale and Meta. Label it clearly; Triple Whale stays the rule.
- Limit: customer name, address, phone, email need "Level 2 access to protected customer data" (same query page). Locus needs none of those for these reports.

**S2. Discounts, read side.** `read_discounts` covers "discount nodes, discount types" (SD/api/usage/access-scopes); `read_price_rules` is "removed in API 2026-10". The app has `write_discounts` but no read scope, so it can make a code yet cannot list what is live. Three real misses this month that a nightly read would have caught: Grunk's code and site said Nov 16 while the plan said Nov 20 (11-15), Dartee's banner said Nov 16 (11-17), Dartee's BFRAIN codes "not live yet" (11-19). This is the Calendar date drift check C6 (`gameplan.md:673`) with a concrete source. Also: code usage counts per creator code, for the creator pages.

**S3. Webhooks.** Locus subscribes to one event. Useful ones with the scope each needs (SD/api/admin-graphql/latest/enums/WebhookSubscriptionTopic):
- `ORDERS_CREATE`, `ORDERS_PAID`, `REFUNDS_CREATE` (`read_orders`, already held): live revenue for Right now and the War Room without waiting on Triple Whale's sync. On Black Friday the difference is minutes versus up to an hour.
- `DISCOUNTS_CREATE / UPDATE / DELETE` (`read_discounts`): "the client changed a code" lands in Changes made.
- `THEMES_PUBLISH` (`read_themes`): "the client published a new theme at 9:14pm" in Changes made. Catches the Cobalt-publishes-over-our-work case (memory: Grunk sale sitewide).
- `PRODUCTS_UPDATE` (held): price or status changed by the client. There is no price-only event; compare in code.
- `INVENTORY_LEVELS_UPDATE` (`read_inventory`): a size sold out, so pause the ad for it.
- `CHECKOUTS_CREATE / UPDATE` (held): live checkout starts. NOTE: from **December 1, 2026** public apps without access to all four protected customer fields stop getting `abandoned_checkout_url` in these payloads (same page). Not a blocker for counts.
- `BULK_OPERATIONS_FINISH`: needed if history is pulled with bulk queries.
- Caveat: `profit/shopify.app.toml:31` says app-wide subscriptions are rejected while `use_legacy_install_flow = true`, so each one is registered per shop in the OAuth callback, as `APP_UNINSTALLED` is today (`pw/worker.js:256`). Same pattern, more topics.

**S4. Abandoned checkouts.** `abandonedCheckouts` "requires the `read_orders` access scope" (already held) and returns the recovery URL, customer, line items and totals, filterable by `created_at`, `recovery_state`, `email_state` (SD/api/admin-graphql/latest/queries/abandonedCheckouts). Feeds: checkout drop-off by product and value (the Yak "checkout-drop note" on 11-13, Lucky "checkout completion 30 to 34%" on 11-14), and "recovered by email: yes or no" as a check on the Klaviyo or Attentive flow. Do not store emails; counts and values are enough.

**S5. Segments.** Covered by `read_customers` (held). `segments`, `segmentCreate`, `segmentUpdate` (SD/api/admin-graphql/latest/objects/Segment). The filter list includes `number_of_orders`, `amount_spent`, `last_order_date`, `first_order_date`, `products_purchased`, `abandoned_checkout_date`, `customer_tags`, `predicted_spend_tier`, `rfm_group`, `product_subscription_status`, `email_subscription_status`, `sms_subscription_status`, `storefront_event.product_viewed` (SD/api/shopifyql/segment-query-language-reference). Two uses:
- `rfm_group` and `predicted_spend_tier` are Shopify's own scoring (champions, at risk, and so on). That is a ready-made Customers page for brands with no Klaviyo key (I&G on Attentive) with no model of our own. This is the closest thing in either API to the WelLTV idea, for free.
- Segment to Meta audience (gameplan E14, parked). Needs emails, so it needs protected customer data approval. Keep parked; use pixel audiences (M5) first.

**S6. Inventory.** `read_inventory` = "inventory items and inventory levels" (SD/api/usage/access-scopes). ShopifyQL `inventory` covers "stock levels, units sold, days in stock or out of stock, sell-through rate, days remaining" (SD/api/shopifyql/2026-10/schemas). Today Stock only works for Lucky through the separate Supply worker (`ah/stock.js:83`, `integrations.md:502`). With this scope every brand gets "ease off / safe to scale / push to clear" per product, and Suggested changes can say "this ad's product has 6 days of stock left". High for a sale week.

**S7. Returns.** `read_returns` scope; ShopifyQL `returns` table; `RETURNS_REQUEST` webhook (sources as above). Return rate by product is the missing piece of real margin for apparel (Grunk, Dartee) and jewelry (I&G). Also a creative signal: an ad that sells a product people send back.

**S8. Themes and pages, read.** `read_themes` shows the live theme and fires `THEMES_PUBLISH`; `read_content` lists pages and blogs (SD/api/usage/access-scopes). Writing theme files needs `write_themes` AND "an exemption from Shopify to modify theme files" (SD/api/admin-graphql/latest/mutations/themeFilesUpsert). So `gameplan.md:1011` is right that theme edits stay in Shopify. What is worth having is the read: "what changed on the site and when" beside ad changes on one timeline. Page writes (create a sale landing page from Locus) are possible with `write_content` or `write_online_store_pages` and need no exemption (GUESS from the scope table; untested). That would cover the Dartee and VetriPaws landing page pushes done through Chrome this month. Medium, later.

**S9. Metafields.** Read with the owning resource's scope (products: held). GUESS, from memory; not fetched. Uses: cost per item, launch date, material facts ("18k gold PVD" for I&G) pulled into Studio and the brand brain as product facts, so copy claims come from the store and not from a brief. Review apps (Judge.me, Okendo, Loox) often write star rating and count into product metafields (GUESS), which is the cheap route to S13.

**S10. Shop campaigns.** ShopifyQL has a `shop_campaign_insights` table and `shop_product_impressions` (SD/api/shopifyql/2026-10/schemas). So results can be READ. Creating or changing a Shop campaign by API: I found no mutation; GUESS that it is admin only. Only matters if a brand runs Shop campaigns; I do not know that any does.

**S11 and S12.** `read_markets`, `read_draft_orders` (SD/api/usage/access-scopes). Low. Draft orders matter only to explain "wholesale orders paid outside Shopify" days that break the margin check (`pw/worker.js:1590`).

**S13. Product reviews.** There is no review object in the Admin API scope list (SD/api/usage/access-scopes). Shopify's own Product Reviews app was retired (from memory, UNVERIFIED). Reviews live in the review app each brand uses, read through that app's own API or through metafields (S9). Treat as a separate small integration per review app. Value is real: verbatim customer words are what the brand brain is short of.

**S14. Marketing events to Shopify.** `read_marketing_events` / `write_marketing_events` exist (SD/api/usage/access-scopes) but "the creation of new marketing activity app extensions is deprecated" (SD/apps/build/marketing-analytics/marketing-activities). Skip.

### 3c) The way around the review block (unchanged, one addition)

`integrations.md:292` already says Triple Whale SQL can stand in for product-level sales. Addition: of the list above, Triple Whale can cover S1 items 2 and 3 (sales by product, refunds) and nothing else. Discounts end dates (S2), live webhooks (S3), abandoned checkouts (S4), segments (S5), inventory (S6), theme changes (S8) and site search terms have NO stand-in. If the public app review drags on, a custom app per store (made in each store's admin, no review) gets all of them for the 7 brands that matter. `integrations.md:383` mentions this as a stopgap; the list here is the reason to actually do it. `read_all_orders` also needs no approval on a merchant-made app (SD/api/usage/access-scopes).

---

## 4) Ranked: what to build, if only ten

| Rank | Item | Why first | Effort | Needs |
|---|---|---|---|---|
| 1 | M1 real spend limit + billing banner | Replaces hand-typed limits in the War Room in Black Friday week | S | nothing |
| 2 | M2 learning / issues / Meta's own tips on each ad set | Answers "why no spend" on the Live now page being built in Phase 1 | S | nothing |
| 3 | M14 targeting in plain words + M23 attribution setting | Two more fields on the same read; client-readable | S | nothing |
| 4 | M20 "which tool made this change" | One field; fixes a real mystery from 11-17 | S | nothing |
| 5 | S2 discounts read + S3 discount and theme webhooks | The date drift check with a real source | S to M | add `read_discounts`, `read_themes`; one install |
| 6 | M8 tracking health card | Asked for by onboarding, never read | M | maybe a permission (UNVERIFIED) |
| 7 | M5 audience presets | Stops the last regular trips to Ads Manager | M | test `ads_management` live |
| 8 | S1 ShopifyQL sessions funnel + sales by product | Store funnel and line items | M | one install |
| 9 | S6 inventory | Stock for every brand, not only Lucky | M | add `read_inventory` |
| 10 | M7 ad comments (read first) | Customer words into briefs; sale-week moderation | M | reply and hide need `pages_manage_engagement` |

Then: M3 scheduling (test `budget_schedule_specs` on one campaign in December, not during Black Friday), M4 three safety rules, M6 creator-handle breakdown, M16 retention curve, M9 creative A/B tests, S5 Shopify RFM groups.

Not worth building: M11 Ad Library (EU/UK only for normal ads; Atria is better), M19 lead forms (no brand uses them), M21 catalog writes, M22 frequency caps, S14 marketing events, `write_themes`.

## 5) What Cole would need to approve

1. The Shopify scope list in 3a, before the review answer comes back. Suggested: add `read_inventory`, `read_discounts`, `read_returns`, `read_themes`. Decide on `read_all_orders`.
2. A custom app per store as the stopgap if review is not done by a date he picks.
3. One more Meta permission on the Mobius Tools token (`pages_manage_engagement`) if Locus should reply to or hide ad comments. Reading may work today (untested).
4. Whether Meta-side automated rules (M4) are allowed at all, given the standing rule that Locus suggests and a person approves. The three proposed are safety nets, not buying calls.
5. A Graph API version bump as its own small job before the Meta builds.

## 6) Open checks (not done here; each is one live call)

- Does `adtrust_dsl` answer on each brand, and does `spend_cap` hold the number Cole sees as the account limit?
- Does the hourly breakdown still answer on every account after the 2026-08-06 change (`ah/checknow.js:122`)?
- Can the current token read `/{pixel}/stats` and the Dataset Quality score on a client-owned pixel?
- Can the current Page tokens read comments on an ad post (dark post) without `pages_read_user_content`?
- Exact field names in ShopifyQL `sessions` and `sales` (the index page lists tables, not columns).
- Limits on `budget_schedule_specs` (how large a scheduled increase can be, how many windows).
- Which review app each brand uses, and whether it writes ratings to metafields.
