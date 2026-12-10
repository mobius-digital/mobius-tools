# Round 3: what Locus needs Triple Whale for, and how to report without it

Date: 2026-11-24. Read-only research. Nothing in the repo (other than this file), Locus, Triple Whale, Shopify or Meta was changed.

Short names used below: `ah/` = `account-health/worker/src/`, `pw/` = `profit/worker/src/`. "Live" = read from Locus today through the Locus connector (`/api/accounts`, `/api/connections`, `/api/client`, `/api/buyer-list`, `/api/integrations`).

## 1. The answer

**Cole asked: "I thought we used Triple Whale for the pixel. Shouldn't we be able to see everything top to bottom from Shopify even without it?"**

Yes, he is right about what Triple Whale should be, and no, Locus cannot do it today.

- Triple Whale does two jobs for Locus. Job 1 is the pixel: which ad a sale came from and the clicks before it. Job 2 is being Locus's only door into the store: sales, orders, new against returning, costs, customers. Job 2 is Shopify's own data that Triple Whale passes along. Locus's own code says so: "Store money is Shopify through Triple Whale" (`pw/hub.js:177`).
- Locus has no working Shopify connection. The Mobius Shopify app is installed on 0 of 12 brands (live, `/api/connections`: every brand `not_connected`, one unmatched test store `quickstart-f7ea6f9b` installed 2026-11-15).
- So a brand with no Triple Whale shop gets Meta spend and delivery, GA4, Klaviyo and nothing about the store. Three brands are in that state today: VetriPaws, Dental Fresh, SpeedIn (live, `/api/accounts`, `tw_shop: null`).
- Everything in Job 2 can come from Shopify. Most of Job 1 can too, in a simpler form (last click per ad, and the visits before an order inside 30 days). What only a pixel like Triple Whale gives: first-click and multi-touch models across devices and long windows.
- The work: get the Shopify app onto stores, pull orders into the same tables Locus already reads, and add a source order per number. Size: one small fix now, then one medium to large build. Details in section 7.

## 2. Which brands have Triple Whale (live, 2026-11-24)

Source: `/api/accounts` (`tw_shop`), `/api/connections` (Shopify), `/api/integrations` (notes), `integrations.md` section 1c for GA4, Klaviyo and Google Ads columns (read 2026-11-23, not re-read today).

| Brand | Triple Whale shop | Shopify app | Shopify install link exists | GA4 | Email tool | Google Ads direct |
|---|---|---|---|---|---|---|
| Bonk Golf | 9f63c4-2.myshopify.com | Not installed | Yes | Yes | Klaviyo key | Yes |
| Dartee Golf | dartee-dev.myshopify.com | Not installed | Yes | Yes | Klaviyo key | Yes |
| Grunk Dolfer | grunk-dolfer.myshopify.com | Not installed | Yes | Yes | Klaviyo key | Yes |
| Ice & Gold | iceandgld.myshopify.com | Not installed | Yes | Yes | Attentive, no connection | No |
| Lucky Golf | lucky-wedges.myshopify.com | Not installed (12 old cohort months, as of 2026-08-23) | Yes | Yes | Klaviyo key | Yes |
| Party Patch | party-patch-1.myshopify.com | Not installed | Yes | Yes | Klaviyo key | Yes |
| Yak Sports | hockeyak.myshopify.com | Not installed | Yes | Yes | Klaviyo key | No |
| Veterinary Formula | better-soft-chew.myshopify.com (per-ad history still backfilling: `tw_attr_done: 0`) | Not installed | Yes | Yes | Through Triple Whale only, no key | No |
| **VetriPaws** | **None** | Not installed | **No** | Yes | Klaviyo key | No |
| **Dental Fresh** | **None** | Not installed | **No** | Yes | None | No |
| **SpeedIn** | **None** (no Meta account either) | Not installed | **No** | Yes | None | No |
| The Golf Sock (paused) | thegolfsock.myshopify.com | Not installed | Yes | not read | not read | Yes |

Two things to notice:

1. **The three brands with no Triple Whale are the same three that cannot be sent a Shopify install link.** Locus has no field for a store address of its own. It builds the install link from `tw_shop` (`pw/worker.js:2561`, `:2579`) and matches a newly installed store to a brand by `tw_shop` (`pw/worker.js:374-376`). No Triple Whale shop means no link and no match. The only way in is the manual map route after an install (`pw/worker.js:2610-2620`).
2. Dental Fresh has no store in our Triple Whale login at all. The Triple Whale connector lists 13 stores for Cole's login and Dental Fresh is not one of them (Veterinary Formula is). Guess: the client has no Triple Whale for that store. Not confirmed with the client.

## 3. What Locus uses Triple Whale for

One key for all stores (`TW_API_KEY`), three Triple Whale doors:

| Door | What comes back | Locus table | Code |
|---|---|---|---|
| Summary page (`summary-page/get-data`) | About 188 store numbers a day: sales, orders, new and returning revenue, tax, shipping, product cost, fees, spend per platform, Klaviyo revenue, Amazon totals. Also today so far, by hour | `tw_daily` | `ah/worker.js:1825`, `:1962-1976` |
| Orders with journeys (`attribution/get-orders-with-journeys-v2`) | Every order with the customer, the cart and the ad clicks before it, under 7 attribution models | `tw_ad_attr` (sales per ad per day), `tw_orders` (one row per order, 400 days), `tw_order_touch` (each click on an order) | `ah/worker.js:1567`, `:1599-1610`, `:1751-1758`, `:1780-1789` |
| SQL warehouse (`orcabase/api/sql`) | Any table. Locus uses one, `orders_table` | none (read live) | `ah/stratdata.js:58`, `ah/worker.js:3401-3405` |

How deep it runs (grep of both workers, 2026-11-24): 51 source files mention Triple Whale or its tables. SQL reads by table: `tw_daily` 57, `tw_ad_attr` 46, `tw_orders` 32, `tw_order_touch` 12.

### Page by page: where each number comes from today

| Number | Where Locus shows it | Source today | Code |
|---|---|---|---|
| Sales, orders, order value, tax, shipping charged | Home, Results, P&L, daily brief, weekly report, War Room, alerts | Triple Whale `tw_daily` (`netSales`, `totalSales`, `totalOrders`) | `pw/worker.js:437-446`, `:456-463`; `ah/worker.js:1886` |
| New against returning revenue, new customers | Home, Results, Customers, War Room ladder | Triple Whale `tw_daily` (`newCustomerSales`, `rcRevenue`, `newCustomersOrders`), cleaned with `tw_orders` | `pw/worker.js:471-472`; `ah/worker.js:1951-1955` |
| Ad spend, all platforms together | MER, P&L, briefs | Triple Whale `blendedAds` first. Falls back to Meta's own spend plus Triple Whale's Google spend | `pw/worker.js:469-470`; `ah/worker.js:2126-2142` |
| Meta spend, CPM, CTR, frequency, video | Ads > Meta | Meta directly (`daily_insights`, `ad_daily`). No Triple Whale | `pw/hub.js:177-178`; `ah/worker.js:5805-5809` |
| Google spend | Home channels, P&L | Triple Whale `ga_adCost`. The direct Google Ads read exists too but only feeds the Google pages | `pw/worker.js:469`; `ah/google.js:224` |
| TikTok spend and sales | Ads > TikTok | Triple Whale only. No TikTok app yet (live, `/api/integrations`: "No TikTok developer app yet") | `ah/integrations.js:144-145` |
| Sales, ROAS, cost per sale per ad, ad set, campaign | Ads > Meta, Suggested changes (the buyer list), creative calls, creators, Studio winners, Asana results | Triple Whale `tw_ad_attr`, last platform click | `ah/worker.js:5805-5835`; `pw/hub.js:291-292`, `:376`; `ah/trybe.js:205`; `ah/creatorengine.js:122` |
| Opener or closer (first click against last click) | Ads, Leaks | Triple Whale `tw_ad_attr`, two models | `ah/leakctx.js:173-180` |
| New customers per ad, 90-day value per ad | Ads | Triple Whale `tw_order_touch` joined to `tw_orders` | `pw/hub.js:378-389`, `:1207-1256` |
| One customer's path: orders and the ads clicked before each | Customers drill-down | Triple Whale `tw_orders` + `tw_order_touch` | `pw/hub.js:1315-1328` |
| LTV at 30, 60, 90, 180, 365 days, repeat rate, time to second order, what they buy first and next | Customers | Triple Whale `tw_orders`. Products are cart events, not the receipt ("a signal, labelled as one, until Shopify is connected") | `pw/worker.js:1296-1308`, `:1336-1340` |
| Cohorts by first-order month | Customers | Shopify (ShopifyQL), the one number built on Shopify. Only Lucky has rows, from August | `pw/worker.js:1058-1062`; live `/api/connections` |
| Email revenue on money pages, campaigns against flows | Home, Results | Triple Whale's copy of Klaviyo's number (`klaviyoPlacedOrderSales`) | `pw/worker.js:489`, `:923`; `pw/hub.js:1399-1400` |
| Email and SMS detail: lists, segments, flows, campaigns, revenue by day | Email and SMS | Klaviyo directly, one key per brand. No Triple Whale | `ah/klaviyo.js:2-13` |
| Attentive revenue (Ice & Gold) | Email and SMS | Triple Whale only: orders it credits to Attentive links | `ah/klaviyo.js:440-448` |
| Website funnel: sessions, add to cart, checkout, purchase, landing pages, devices | Website | GA4 directly. No Triple Whale | `ah/google.js:126-128`, `:496-520` |
| Organic search | Website > Search | Search Console directly | `ah/google.js:197` |
| Product cost, shipping cost, payment fees, contribution margin | P&L | Triple Whale `tw_daily` (the client types costs into Triple Whale) | `pw/worker.js:463-465`, `:478`; `pw/expenses.js:5` |
| Today so far, by hour, "normal by now" | Right now check, War Room | Triple Whale live summary. Meta's hourly spend is Meta's | `ah/checknow.js:69-79`, `:156-162`; `pw/worker.js:585-598` |
| Amazon sales (Bonk) | Daily and weekly reports | Triple Whale `orders_table` by SQL, or Triple Whale's Amazon summary numbers | `ah/worker.js:3394-3405`, `:3902-3911` |
| Top products, which product each ad sells, stock per ad | Results, Stock | Triple Whale `tw_orders` carts | `pw/hub.js:1287-1288`, `:1335-1343`; `ah/stock.js:44` |
| Product names and photos | Customers, Results | The store's public `products.json`, but the address is taken from `tw_shop` | `pw/worker.js:1310-1323` |
| Post-purchase survey against the ad that got the click | Customers survey card | Survey tool + Triple Whale `tw_orders` | `ah/survey.js:272-274` |
| Ask Locus store questions (units per order, code use, bundles) | Ask | Triple Whale SQL | `ah/stratdata.js:41-48` |

So three things already do not need Triple Whale: Meta delivery, the GA4 website funnel, and Klaviyo detail. Everything about the store and every attributed sale does.

## 4. What breaks for a brand with no Triple Whale (checked live on VetriPaws)

| Where | What the brand gets | Proof |
|---|---|---|
| Home, Results, P&L | Nothing. Zero rows, every total blank, **including Meta spend**, which Locus does have. A day with no Triple Whale sales number is dropped whole | Live `/api/client?act=brand_vetripaws`: `"rows":[]`, `"meta_spend":null`. Cause: `pw/worker.js:457-458` |
| Suggested changes (buyer list) | **A false zero.** Every ad reads "Sales 0, ROAS 0". The AI headline says "VetriPaws spent $884 in 7 days with 0 Triple Whale sales" when there is no Triple Whale to count them. Meta's own count (5) rides along as a side fact. The top row tells the buyer to pause a set on that basis | Live `/api/buyer-list?act=brand_vetripaws` |
| Today, War Room | Spend by hour only. "No Triple Whale store for this brand, so Locus sees ad spend only and cannot grade the day" | `pw/worker.js:592-598`; `pw/season.js:245-246` |
| Customers | "No order history from Triple Whale yet" | `pw/worker.js:1340` |
| Daily brief, weekly report | Spend rebuilt from platforms; no store sales; no attributed channel numbers | `ah/worker.js:2139-2142`, `:1623`, `:1668`, `:1964` |
| Amazon line | Blank | `ah/worker.js:3402` |
| Product names | Blank | `pw/worker.js:1311` |
| Shopify install | No link can be made (section 2) | `pw/worker.js:2561` |
| Health and setup lists | Flagged: "no Triple Whale shop set, so every blended figure is built from platform data alone"; "No Triple Whale shop, so no store numbers" | `ah/worker.js:2253-2256`; `pw/hub.js:1568` |

What still works for that brand: Ads > Meta spend and delivery, GA4 website funnel, Klaviyo pages (if a key is pasted), Clarity, creative work, the calendar.

The attribution rule makes the gap wider on purpose. The code refuses to fall back to Meta's own purchase count when Triple Whale has nothing: "returns null for its attributed figures rather than quietly falling back to Meta's number" (`ah/worker.js:5817-5820`). That is right for a brand that has Triple Whale and wrong for one that never will, where 0 is not a count, it is a missing source.

## 5. Is there a Shopify connection in Locus now?

In code, yes. In use, no.

**What is built** (`pw/worker.js`, `pw/shopifyapp.js`, `ah/shopifywrite.js`):
- Install and sign-in flow for the public "Mobius Digital" app (`pw/worker.js:1933-1978`), uninstall and privacy webhooks (`pw/worker.js:1987-2002`).
- Scopes asked: `read_orders, read_customers, read_products, read_reports, write_products, write_discounts` (`profit/shopify.app.toml:52`).
- Cohorts by first-order month, 3 years back, through ShopifyQL (`pw/worker.js:1052-1062`).
- A 30-day report inside the Shopify admin: orders, revenue, order value, top products, 25 products with stock and price (`pw/shopifyapp.js:57-75`).
- Writes: product status, title, tags, price; discount codes (`ah/shopifywrite.js`, per `integrations.md:78`).

**What is not built:** any sync of Shopify orders into Locus. No daily sales from Shopify, no new against returning, no line items stored, no source per order, no live order feed. The only webhook is uninstall.

**State of the app:**
- Live: 0 brands connected. One test store installed 2026-11-15 15:08 and not matched to a brand (`/api/connections`).
- Review: memory note `shopify-app-review.md` says Shopify paused review 131577 on Oct 18, the fix was released and the app was **submitted 2026-11-15**, waiting on a reviewer, issues come to Cole by email. The code comment agrees on the Oct 18 pause and its reasons (`pw/shopifyapp.js:2-5`).
- **Not checked today:** whether Shopify has answered since Nov 15. That needs the Partner dashboard or Cole's inbox; I did not open either.
- The Integrations page in Locus still tells the team "Shopify paused the app review on 2026-08-31 ... Being fixed" (live `/api/integrations`, Shopify card). That text is stale and the date does not match the code or the memory note.
- A second mismatch I did not resolve: the memory note says the Nov 15 release moved to "managed install + token exchange", while `profit/shopify.app.toml:57` still says `use_legacy_install_flow = true`. One of them is out of date.

**Limits that matter for "report from Shopify alone"** (Shopify docs, read today):
- `read_orders` only reaches orders from the last 60 days. Older orders need `read_all_orders`, and an app made under a Partner account must ask Shopify for approval first; an app made inside the merchant's own organisation does not (https://shopify.dev/docs/api/usage/access-scopes).
- Customer details are "protected customer data", reviewed separately; the API "won't return data from non-development stores until your app is configured and approved" (same page). This is what gave the reviewer a 403 in October (`pw/shopifyapp.js:3`).
- LTV needs full history, so `read_all_orders` is not optional. It is not in the scope list today.

## 6. Each number: needs Triple Whale, could come from Shopify, could come from the platform

"Shopify today?" means: would it work with the app as built, if a store installed it.

| Number | Needs Triple Whale? | From Shopify | Shopify today? | From the platform |
|---|---|---|---|---|
| Sales, orders, order value, tax, shipping, refunds | No | Yes. Orders, or ShopifyQL `sales` (the app already has `read_reports`) | Partly: a 30-day total inside the admin page only. No sync into Locus | GA4 purchases as a rough check (`ah/google.js:126`) |
| New against returning | No | Yes. Each order carries the customer's order number (`customerOrderIndex`, https://shopify.dev/docs/api/admin-graphql/latest/objects/CustomerJourneySummary) | No | GA4 first-time purchasers, weak |
| Meta spend and delivery | No | n/a | n/a | Meta, already direct |
| Google spend | No | n/a | n/a | Google Ads API, already read by day (`ah/google.js:224`), linked for 6 brands |
| TikTok spend | Today yes | n/a | n/a | TikTok API once the Mobius TikTok app exists (`ah/tiktok.js`, off) |
| Amazon ad spend | Not in Locus code at all (grep found no Amazon Ads call) | n/a | n/a | Amazon Ads API, not built. See note on "Data Drive" below |
| Sales per ad, last click | No, with limits | Yes. Each order has the last visit before it with its landing page and UTM tags (https://shopify.dev/docs/api/admin-graphql/latest/objects/CustomerVisit). Our Meta ads already carry `utm_content={{ad.name}}` and `tw_adid={{ad.id}}` in the link (memory note `meta-tracking-tags.md`, 2026-10-20), so the ad id is in the landing page | No | Meta's own purchase count, already stored (`daily_insights.purchases`, `ah/worker.js:2223`) and already offered as a "platform" model (`pw/hub.js:41`) |
| "Clicked this ad, then this ad, then bought" | For long windows and across devices, yes | Partly. Shopify lists the visits before each order (`moments`) inside a 30-day window (same Shopify page: "the 30-day attribution window") | No | No. Meta does not give per-order paths |
| First-click, linear and other models | Yes, as stored today | Can be worked out from the same visit list, inside 30 days, same device only | No | No |
| LTV, repeat rate, time between orders | No | Yes, and better than today: full history with `read_all_orders`, real receipts | Cohorts only | No |
| What people buy next, by product and category | No | Yes, better: real line items and product types. Today's are cart events (`pw/worker.js:1306-1307`) | No | No |
| Email revenue | No | n/a | n/a | Klaviyo directly, already built (`ah/klaviyo.js`); 7 brands have a key |
| Attentive revenue | Today yes | Orders whose last visit has `utm_source=attentive` | No | Attentive API, not built |
| Website funnel | No | Also possible: ShopifyQL `sessions` (`round2/int-meta-shopify.md:177-183`; field names not confirmed) | No | GA4, already direct, linked on all 11 brands |
| Product cost | No | Yes: cost per item on the product, or ShopifyQL `profitability` (`round2/int-meta-shopify.md:185`). Guess: needs `read_inventory` | No | No |
| Shipping cost, payment fees | No | Not cleanly. Guess: Shopify Payments fees are readable, label costs only if bought in Shopify | No | Brand settings (a rate the team types in) |
| Today so far, by hour | No | Yes: order webhooks, faster than Triple Whale's sync (`round2/int-meta-shopify.md:194`) | No | No |
| Amazon sales | No | Only where Amazon orders are synced into Shopify (Bonk: memory note `shopify-app-review.md`, `source_name = amazon`) | No | Amazon Selling Partner API, not built |
| Product names, photos | No | Yes | Yes (25 products) | n/a |

**Amazon and "Data Drive".** No tool by that name, or close to it, appears anywhere in either worker or the audit files (grep for DataDrive, Data Drive, DataDive, Data Dive: nothing). Guess only: it may be DataDive, an Amazon seller tool. Hamza runs Amazon for Bonk (`ah/checkin.js:44`) and is the person to ask what it is and whether it has an export or an API. Today the only Amazon number in Locus is the order count and sales read from Triple Whale (`ah/worker.js:3394-3405`). A memory note from 11-17 says Amazon ad spend is read from Triple Whale's `ads_table`; I could not find `ads_table` in the code on this branch, so treat that as unverified.

## 7. What it would take

In order. Sizes: S = under a day, M = a few days, L = a week or more.

**Step 0. Stop the false zero (S, no new connection).**
For a brand with no Triple Whale shop: show Meta spend on Home and Results even when sales are unknown (`pw/worker.js:457-458` drops the day today), and in Suggested changes show Meta's own count under the label "Meta's count", never "0 sales". This is the one place the Triple Whale rule should bend, because for these brands there is no Triple Whale number to protect.

**Step 1. Get stores connected (S to chase, M if review drags).**
- Find out where the Nov 15 review stands.
- Give every brand its own store address field, so the install link and the match stop depending on `tw_shop` (`pw/worker.js:374-376`, `:2561`).
- If review is still stuck: a custom app made inside each store's own admin needs no review and no `read_all_orders` approval (`round2/int-meta-shopify.md:227`; Shopify scopes page). Seven stores, one token each. Guess on effort: an hour per store with the client on a call.
- Add scopes once, before clients approve: `read_all_orders` (must), `read_inventory`, `read_discounts`, `read_returns` (`round2/int-meta-shopify.md:137-142`). Each added scope later means every store approves again.

**Step 2. Pull Shopify orders into the tables Locus already reads (M to L).**
- One nightly job per store plus an order webhook for today. History by bulk export.
- Write each order in the same shape as `tw_orders` (order, customer, date, total, products, source), with real line items, and each pre-order visit in the shape of `tw_order_touch`. Add a `src` column (`tw` or `shopify`).
- Write daily totals into `tw_daily` under the same metric names the pages read (`netSales`, `totalOrders`, `newCustomerSales`, `rcRevenue`, `newCustomersOrders`, tax, shipping), also tagged with the source.
- Because about 100 queries already read those four tables, every page lights up for a no-Triple-Whale brand without touching the pages. Renaming the tables can wait.

**Step 3. Spend without Triple Whale (S to M).**
Blended spend = Meta (have) + Google Ads by day (the read exists, `ah/google.js:224`; store it) + TikTok and Amazon when their connections exist. Today the fallback already adds Meta and Google but takes Google from Triple Whale (`ah/worker.js:2141`).

**Step 4. Sales per ad from Shopify (M).**
Read the ad id from each order's last-visit landing page, write rows into `tw_ad_attr` under a new model name such as `shopifyLastClick`. Honest limits to print on the page: last click only, same device, 30 days, and only orders where Shopify saw the visit. Not tested on a real store; the first job is to run it beside Triple Whale on Lucky for two weeks and see how far apart they are.

**Step 5. Email and costs (S each).**
Email revenue on money pages from Klaviyo directly when there is no Triple Whale. Product cost from Shopify; shipping and fee rates from Brand settings.

**Not worth doing:** building our own pixel. Triple Whale stays the best source for multi-touch where the client pays for it.

## 8. The fallback design: source order per number

Rule: each number has an ordered list. Locus takes the first source the brand has, and shows a small source chip on the tile (the gameplan already asks for this, `gameplan.md:524`). A missing source shows "not connected" with the one step to fix it. It never shows 0.

| Number | 1st | 2nd | 3rd | If none |
|---|---|---|---|---|
| Sales, orders, order value | Triple Whale | Shopify | GA4 purchases, marked "website only, rough" | "Connect the store" |
| New against returning | Triple Whale | Shopify | none | blank |
| Meta spend, delivery | Meta | | | |
| Google spend | Google Ads | Triple Whale | | blank |
| TikTok spend | TikTok | Triple Whale | | blank |
| Total spend, MER | Sum of the platform lines above | Triple Whale blended | | spend only, no MER |
| Sales per ad | Triple Whale (last platform click) | Shopify last click | Meta's count, labelled, team only | "no sales source" (never 0) |
| Path to purchase | Triple Whale clicks | Shopify visits, 30 days | none | hidden |
| LTV, repeat, time between orders, next product | Shopify (full history, real receipts) | Triple Whale orders (400 days, carts) | none | hidden |
| Email revenue | Klaviyo | Triple Whale's copy | Shopify orders by `utm_source` | blank |
| Website funnel | GA4 | Shopify sessions | Clarity | blank |
| Product cost and margin | Triple Whale (client-entered) | Shopify cost per item | Brand settings rate | no margin shown |
| Today so far | Shopify webhook | Triple Whale live | none | spend only |
| Amazon sales | Amazon (when built) | Shopify orders tagged Amazon | Triple Whale orders table | hidden |

Note the one place Shopify goes first even when a brand has Triple Whale: customers and LTV. Shopify has every order ever and the real receipt; Locus's Triple Whale copy holds 400 days of carts (`ah/worker.js:1595`, `pw/worker.js:1306`). That is also how WelLTV does it: a free Shopify app that "backfills full order history" (`round2/welltv-x.md`, distribution line).

### What a brand without Triple Whale would and would not see

**After Step 0 only (this week):** Meta spend, delivery and creative reads; Meta's own sales count, labelled; GA4 funnel; Klaviyo pages; no store sales, no MER, no customers.

**After Steps 1 to 5 (Shopify connected):**

Would see:
- Sales, orders, order value, new against returning, by day and today by hour.
- MER and cost per new customer (store sales over platform spend).
- Sales and cost per sale for each ad, last click, from Shopify, marked as such.
- The visits before an order ("this ad, then this ad, then bought") inside 30 days.
- LTV, cohorts, repeat rate, time between orders, what people buy next by product and category. Better than a Triple Whale brand gets today.
- Email revenue from Klaviyo, website funnel from GA4, top products, product cost and a margin.
- The same daily and weekly reports as every other brand.

Would not see:
- First-click, linear and the other Triple Whale models as Triple Whale works them out. So the Opener and Closer chips would be thinner or absent.
- Journeys across devices or longer than 30 days.
- TikTok numbers until the TikTok app exists.
- Amazon ad spend until an Amazon connection exists.
- Shipping cost and payment fees unless typed into Brand settings.
- Triple Whale's peer benchmarks (`ah/worker.js:3811`).
- Attentive detail (sends, opens). Revenue by link only.

## 9. Not checked, and guesses

- Whether Shopify has replied to the Nov 15 submission.
- Whether `moments` and `lastVisit` return usable data on our stores, and how close Shopify last click lands to Triple Whale. Read from Shopify's docs only; no store was queried.
- The exact scope for cost per item (guessed `read_inventory`) and whether Shopify Payments fees are readable.
- ShopifyQL `sessions` field names (flagged in `round2/int-meta-shopify.md:183` as not confirmed).
- What "Data Drive" is. Ask Hamza.
- Whether Dental Fresh and VetriPaws have a Triple Whale account we simply have not been added to. For VetriPaws the fastest fix may still be adding the shop, if one exists (`integrations.md:352`).
- GA4, Klaviyo and Google Ads columns in section 2 come from the 11-23 audit, not from a fresh read today.
- The Golf Sock and Harborline (demo) were left out of the analysis.
