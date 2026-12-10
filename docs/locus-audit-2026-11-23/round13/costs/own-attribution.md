# Round 13, costs: what it takes for Locus to do its own attribution

Date: 2026-11-25. Read-only research. Nothing was changed in Locus, Triple Whale, Shopify or Meta. No write route was called. Only this file was written. This folder is never committed (public repo).

Tags: **[V]** = verified today (I read the code line or the page today, source given). **[NV]** = not verified today (search excerpt, older note, or a guess; said which).

Short names: `ah/` = `account-health/worker/src/`. "TW" = Triple Whale. Builds on `round4/tw-pixel.md` (11-24); where that file already proved something I point to it and tag it [NV] here unless I re-read the source today.

---

## 0. The answer in 10 lines

1. Locus already stores seven TW models side by side, at zero extra API calls. Every order in the journeys response carries all of them. **[V]** `ah/worker.js:1533-1544`, `:1703`
2. The journeys endpoint has no model parameter and no window parameter. You cannot ask it for one model. You do not need to. **[V]** TW API reference, read today
3. What Locus does NOT have: attribution windows (1, 7, 14, 28 days), the views model, and Total Impact. Those come from a different door (TW SQL, or the TW connector), one call per model per window. **[V]** TW Pixel Orders Table doc; connector tool schema
4. So "let every screen and the AI compare models" is mostly a screen job, not a data job. The data for seven click models is in `tw_ad_attr` today.
5. Shopify gives first visit, last visit and every visit before an order, with landing page, referrer and UTM fields, on every order, with the `read_orders` scope we already ask for. 30-day window. No plan limit stated. **[V]** shopify.dev, read today
6. Our ads already carry `tw_adid={{ad.id}}` in the link, so the Meta ad id sits in Shopify's landing page URL. **[V]** `ah/metawrite.js:467`. That the query string survives in Shopify's `landingPage` field on our stores: **[NV]**, no store queried.
7. Our own pixel is a real build with real limits: it loads only after cookie consent, Safari cuts a script cookie to 7 days (24 hours when the visit came in on a click id), and it starts with no history. **[V]** shopify.dev pixel privacy; webkit.org
8. Adding a pixel to the Mobius Shopify app adds two scopes, a protected customer data request, and a new review pass. **[V]** shopify.dev build guide and protected data page
9. Size: stage 1 about a week of build plus 2 to 4 weeks running beside TW. Stage 2 about 2 to 3 weeks plus review, then permanent upkeep. Stage 3 a few days on top of stage 2. Estimates, **[NV]**.
10. Views and Total Impact cannot be copied. Locus shows neither today.

---

## Part A. How far Triple Whale goes

### A1. Models TW offers

| TW name (screen) | Key in the journeys API | What it does | Stored in Locus? | Status |
|---|---|---|---|---|
| Triple Attribution (TW default) | `lastPlatformClick` | Each platform gets the whole order for its own last click. Channel totals add up to more than store revenue, by design | Yes, the house model | **[V]** `ah/worker.js:1547`; TW Pixel Orders doc: "Under Triple Attribution, an order can appear on multiple rows, and each row carries the order's full order_revenue" |
| Last Click | `lastClick` | Whole order to the last click | Yes | **[V]** stored `ah/worker.js:1543`; name mapping **[NV]** |
| First Click | `firstClick` | Whole order to the first click | Yes | same |
| (no screen name found) | `fullFirstClick`, `fullLastClick` | First / last click, believed to count non-paid sources too | Yes, `fullFirstClick` drives Opener or Closer | **[V]** stored and used `ah/buyerai.js:137`, `ah/leakctx.js:173`; meaning of "full" **[NV]** |
| Linear Paid | `linear` | Order split evenly across paid clicks | Yes | **[V]** stored; TW doc: rows "scaled to that touchpoint's share of the order" |
| Linear All | `linearAll` | Split across all clicks, organic included | Yes | **[V]** same |
| Triple Attribution + Views | not in the journeys API | Adds ad views to the default model | No | **[V]** listed as a `model` value on the Pixel Orders Table |
| Clicks & Views (Clicks and Deterministic Views) | not in the journeys API | Views from platform impression data, built-in time decay, window not adjustable | No | **[V]** exists as a model in the connector tool; mechanics **[NV]** (kb.triplewhale.com returns 403, search excerpt only) |
| Total Impact | not in the journeys API | Clicks plus survey answers plus a model. Fixed 7-day window | No | **[V]** exists as a model in the connector tool; 7-day window **[NV]** (search excerpt) |

- Total Impact and Clicks & Views do not exist per order. TW: they "are not supported on the Pixel Orders table because this table exposes order-level attribution rows, and those models are not available at the per-order row level". **[V]** https://triplewhale.readme.io/v1.0/docs/pixel-orders-table
- Count check: the code stores seven keys. `account-health/CLAUDE.md:440` says "six models" and then lists seven. Seven is right. **[V]** `ah/worker.js:1543-1544`

### A2. Attribution windows

- Values: `1_day`, `7_days`, `14_days`, `28_days`, `lifetime`. Default `lifetime`. **[V]** Pixel Orders Table doc, column `attribution_window`
- "The Triple Attribution model and Lifetime attribution window are applied by default." **[V]** same page
- An older help article says the default is 28 days and adjustable. **[NV]** search excerpt; conflicts with the line above. Trust the developer doc.
- The journeys endpoint has no window setting, so the seven models Locus stores are at whatever window that endpoint uses. Which one: **[NV]**. Likely lifetime.

### A3. How the pixel identifies people

| Piece | What is known | Status |
|---|---|---|
| Storefront script | Theme app embed loads on every page, gives the browser a `triple_id` | **[NV]** today; read 11-24, `round4/tw-pixel.md:30-35` |
| Checkout | A Shopify web pixel extension (same thing we would build) | **[NV]** today; search excerpt 11-24 |
| Ad tags | Reads `tw_source` and `tw_adid` from the landing URL. Locus writes them on every ad it creates | **[V]** `ah/metawrite.js:465-467` |
| Order join | Shopify sends TW the order by webhook; TW joins it to the pixel's purchase event by checkout token and email or phone | **[NV]** today; read 11-24 |
| Identity graph | "links all identifiers for a single person into one `global_id`, combining customer IDs, emails, and Pixel `triple_ids` across platforms" | **[V]** https://triplewhale.readme.io/v1.0/docs/id-graph-table, read today |
| Guess-matching | The 11-24 read quoted "probabilistically matching". Method not published | **[NV]** today |
| Cookie name, lifetime, server-set or not | Unknown | **[NV]** no page states it |
| Post-purchase survey | TW has a survey table and a "Create Post-Purchase Survey Record" API. Feeds Total Impact | **[V]** page titles in TW docs search today; details **[NV]** |
| Views | From platform impression data TW gets as a partner | **[NV]** search excerpt |

### A4. What the API returns, and how Locus calls it today

Endpoint: `POST https://api.triplewhale.com/api/v2/attribution/get-orders-with-journeys-v2`, header `x-api-key`. **[V]** `ah/worker.js:1568-1570`; https://triplewhale.readme.io/reference/get-customer-journey-attribution-data

| Fact | Detail | Status |
|---|---|---|
| Request fields in the spec | `shop`, `startDate`, `endDate`, `page` (max 10000), `pageSize` (default 50, max 100), `excludeJourneyData` | **[V]** TW reference, read today |
| Model or window in the request | None. The spec has no such field | **[V]** same |
| What Locus sends | `shopDomain`, `shop`, both date spellings, `page`. No `pageSize` | **[V]** `ah/worker.js:1575-1576` |
| Response, per order | `order_id`, `created_at`, `order_name`, `customer_id`, `total_price`, `currency`, `attribution`, `journey` | **[V]** TW reference |
| Touchpoint | `source`, `campaignId`, `adsetId`, `adId`, `clickDate` | **[V]** TW reference |
| Journey events | `time`, `event` ("page loaded" or "add2c"), `path`, `productId`. No line items | **[V]** TW reference; `ah/worker.js:1697` |
| Model keys | The spec documents only `firstClick`. The other six keys are real (seen live, stored nightly) but undocumented | **[V]** spec read today; **[V]** code `ah/worker.js:1702-1703` records what TW actually sends in `models_seen` |
| Rate limit | Response carries a `RateLimit-Policy` header; the spec's example is `100;w=60` (100 calls a minute). A 429 carries `Retry-After` | **[V]** spec example; our real quota **[NV]** (read the header on a live call) |

Risk worth knowing: six of the seven models Locus stores are not in TW's published spec. TW can rename or drop them without notice. `models_seen` in the sync result would show it. **[V]** for the gap; nobody checks `models_seen` today **[NV]**.

How the sync runs:
- Nightly: last 7 days per brand, window deleted then rewritten, all seven models rolled up to (date, ad, model) in `tw_ad_attr`. **[V]** `ah/worker.js:1666-1771`, `:7880`
- Same night: one older 14-day slice for per-ad history, one for orders (to 400 days), one for order touches. Each is its own walk of the endpoint. **[V]** `ah/worker.js:7900`, `:7912-7913`, `:1595`
- `tw_order_touch` (order by order, for drill-downs) keeps only 4 of the 7 models: `lastPlatformClick`, `fullFirstClick`, `fullLastClick`, `linearAll`. **[V]** `ah/worker.js:1776`
- Per-ad history kept: 120 days. **[V]** `ah/worker.js:1586`

### A5. Can the model be switched per request? What does side-by-side cost?

**Switch per request: no, and it does not matter.** All seven come back in every response. Locus stores all seven already. Cost of the extra six: zero calls. **[V]** `ah/worker.js:1533-1537`

**What it costs today, in calls.** Calls per sync = orders in the window / page size. Locus does not send `pageSize`, so it gets the default.
- If the default is 50 (as the spec says): a brand with 100 orders a day costs 14 calls for the nightly 7 days. **[NV]** that the live default is 50
- Sending `pageSize: 100` would halve every sync. One-line change. **[NV]** untested; the request body is fussy (`ah/worker.js:1571-1574`), so test with a control call first
- Possible silent cut: the loop stops at 40 pages. At 50 a page that is 2,000 orders per window. A brand passing 2,000 orders in 7 days (Black Friday week) would lose the tail of the window with no error. **[V]** the cap `ah/worker.js:1680`; **[NV]** whether any brand hits it. Worth a look this week: compare `orders` in the sync result with `totalForRange` in the response.

**What is missing for a real comparison, and its cost.**

| Want | Where it comes from | Calls | Status |
|---|---|---|---|
| 7 click models per ad per day | Already in `tw_ad_attr` | 0 extra | **[V]** |
| 7 click models per order | Add 3 names to `TOUCH_MODELS` | 0 extra calls, more D1 rows | **[V]** `ah/worker.js:1776` |
| Same model at 1 / 7 / 14 / 28 day windows | TW SQL (`pixel_orders_table`, filter `model` and `attribution_window`). Locus already has this door for Ask Locus | 1 query per brand per window per night | **[V]** columns exist (TW doc); door exists `ah/stratdata.js:17`, `:62`; query not written or run **[NV]** |
| Triple Attribution + Views | Same SQL table, `model = 'Triple Attribution + Views'` | 1 query per brand per night | **[V]** listed value; **[NV]** untested |
| Total Impact, Clicks & Views | Not per order. TW connector tool takes `model` (7 choices) and `attributionWindow` (1, 7, 14, 28, lifetime) per call, by source / campaign / ad set / ad | 1 call per brand per model per night | **[V]** tool schema; I ran one call today (First Click, 7-day, one store, one day) and it was accepted. Whether the worker can reach the same data through the API key: **[NV]** |

Worked example: 3 extra windows + the views model = 4 SQL queries per brand per night. 13 stores = 52 calls a night. Small. SQL rate limit and row caps: **[NV]**.

Bottom line for Part A: storing models side by side costs nothing more than Locus spends now. The comparison Cole wants is one model picker on the screens plus one tool argument for the AI (the Strategist tool already documents a `model` field, **[V]** `ah/strategist.js:134`). Windows and views are a small nightly add. None of this reduces the TW dependency; it uses more of it.

---

## Part B. Building our own

### B1. What Shopify gives for free on every order

Object: `Order.customerJourneySummary`. **[V]** https://shopify.dev/docs/api/admin-graphql/latest/objects/CustomerJourneySummary (read today)

| Field | Shopify's words | Status |
|---|---|---|
| `firstVisit` | "The customer's first session going into the shop." | **[V]** |
| `lastVisit` | "The last session before an order is made." | **[V]** |
| `moments` | "The events preceding a customer's order, such as shop sessions." Paged list | **[V]** |
| `momentsCount` | "Returns null if the order is still in the process of being attributed." | **[V]** |
| `ready` | "Whether the attributed sessions for the order have been created yet." | **[V]** |
| `customerOrderIndex` | "The position of the current order within the customer's order history." 1 = new customer | **[V]** |
| `daysToConversion` | First session "since the last order, or the first session within the 30 day attribution window" | **[V]** |

Each visit (`CustomerVisit`): `landingPage` ("URL of the first page the customer landed on for the session"), `referrerUrl`, `source` ("a platform (Facebook, Google), email, direct"), `sourceType`, `sourceDescription`, `referralCode` (reads `ref`, `source` or `r` from the link), `occurredAt`, `utmParameters`. **[V]** https://shopify.dev/docs/api/admin-graphql/latest/objects/CustomerVisit

`utmParameters` has five fields only: `campaign`, `content`, `medium`, `source`, `term`. **[V]** https://shopify.dev/docs/api/admin-graphql/latest/objects/UTMParameters

| Question | Answer | Status |
|---|---|---|
| Scope | `read_orders`. Already in the app | **[V]** docs; `profit/shopify.app.toml:67` |
| Plan | No plan limit on either the API page or the help page | **[V]** that none is stated. Absence is not proof; confirm on a Basic-plan store |
| Window | 30 days | **[V]** |
| Delay | "can take up to 48 hours to appear". Read each order again after 2 days, not only on the webhook | **[V]** https://help.shopify.com/en/manual/fulfillment/managing-orders/analytics/conversion-summary |
| When it is empty | "Apps and private browsers are preventing cookie tracking"; the order was a draft; "The order didn't come from your Online Store or Hydrogen sales channels" | **[V]** same page |
| Does consent blank it | The help page does not say. A merchant thread says yes | **[NV]** `round4/tw-pixel.md:114` |
| Click ids (fbclid, gclid, ttclid) | Not fields. They would sit inside the `landingPage` URL if Shopify keeps the query string | **[NV]** not tested on a store. This is the first thing to test |
| Meta ad id | Our ads add `tw_adid={{ad.id}}` and `utm_content={{ad.name}}` to every link, so the ad id is in the landing URL and the ad name is in `utmParameters.content` | **[V]** tag `ah/metawrite.js:467`; **[NV]** survival in `landingPage` |
| Google / TikTok ad id | `gclid` and `ttclid` are opaque. Use URL tags instead (Google tracking template with campaign and creative ids, TikTok link macros) | **[NV]** not checked on our accounts |
| Orders older than 60 days | "Only the last 60 days' worth of orders from a store are accessible" without `read_all_orders`, a separate request | **[V]** shopify.dev REST Order page; requirement 3.2.1 |
| Old REST fields `landing_site`, `referring_site` | REST Admin is "a legacy API as of October 1, 2024. Starting April 1, 2025, all new public apps must be built exclusively with the GraphQL Admin API." Do not build on them | **[V]** REST Order page. Field descriptions not read **[NV]** |

Plain read: stage 1 is last click and first click, same browser, 30 days, from data Shopify already collects. No new scope, no pixel, no consent work of our own.

### B2. Our own web pixel (Shopify app pixel extension)

| Topic | Fact | Status |
|---|---|---|
| What it is | Code in our app that subscribes to Shopify's customer events and posts them to our server | **[V]** https://shopify.dev/docs/apps/build/marketing-analytics/pixels |
| Sandbox | App pixels run in a `strict` sandbox (a web worker). `runtime_context` "must be set to `strict`" | **[V]** pixels page; build guide |
| What it cannot touch | "Traditional JavaScript pixels that use browser APIs such as `window.document` won't work in this environment." No page scraping | **[V]** |
| What it can use | `fetch` (our server must allow CORS), timers, `console`. "must not rely on any other globals being available" | **[V]** |
| Storage | `browser.cookie.get` / `set`, `localStorage`, `sessionStorage`, all async, "execute in the top frame". Cookie set accepts an `expires` in the string | **[V]** https://shopify.dev/docs/api/web-pixels-api/standard-api/browser |
| Sending | `sendBeacon` is deprecated; use `fetch` with `keepalive: true` | **[V]** same page |
| Where it runs | "storefront, checkout and post-purchase pages" | **[V]** pixels page |
| Plans | Web pixels on all plans; old Additional Scripts stopped for Plus on 2025-08-28 and for other plans on 2026-08-26 | **[NV]** search summary, not read on shopify.com |
| Events | 15 standard: `page_viewed`, `product_viewed`, `collection_viewed`, `search_submitted`, `cart_viewed`, `product_added_to_cart`, `product_removed_from_cart`, `checkout_started`, `checkout_contact_info_submitted`, `checkout_address_info_submitted`, `checkout_shipping_info_submitted`, `payment_info_submitted`, `checkout_completed`, `alert_displayed`, `ui_extension_errored` | **[V]** https://shopify.dev/docs/api/web-pixels-api/standard-events |
| Every event carries | `clientId` ("The client-side ID of the customer, provided by Shopify"), `timestamp`, `context.document.location.href` (full URL, so UTMs and click ids) | **[V]** checkout_completed page |
| Purchase event | "triggered once for each checkout, typically on the Thank you page". With an upsell app it fires on the first upsell page instead. If that page "fails to load, then the checkout_completed event isn't triggered at all" | **[V]** https://shopify.dev/docs/api/web-pixels-api/standard-events/checkout_completed |
| Purchase payload | `checkout.order.id`, `order.customer.id`, `order.customer.isFirstOrder`, `token`, `totalPrice`, `lineItems`, `discountApplications`. `email` and `phone` are gated behind customer email / phone access | **[V]** same page |
| Scopes | `write_pixels` ("to write the web pixel merchant settings") and `read_customer_events` ("to gain access to customer events") | **[V]** https://shopify.dev/docs/apps/build/marketing-analytics/build-web-pixels |
| Switching it on | Per store, by the `webPixelCreate` mutation after install. Settings are text fields only | **[V]** same |
| Deeper events | `read_advanced_dom_pixel_events` is only for "heatmap or session recording functionality on checkout pages". We do not need it and must not ask | **[V]** App Store requirement 3.2.4 |

What UTMs and click ids we can capture: anything in the page URL at the time of the event. That covers `utm_*`, `fbclid`, `gclid`, `gbraid`, `wbraid`, `ttclid`, `tw_adid`, `tw_source`, and any tag we add ourselves. **[V]** that the URL is in the event; **[NV]** that Shopify passes the full query string untouched on the first `page_viewed` (test on a dev store).

Because the purchase is not guaranteed to fire in the browser, the order itself must come from the server side (order webhook or the Admin API), never from the pixel. The pixel only supplies visits. Same design TW uses. **[V]** for the Shopify caveat; design is my call.

### B3. Consent

- Shopify loads an app pixel "only ... if there is visitor permission for all of the settings" the pixel declares. **[V]** https://shopify.dev/docs/api/web-pixels-api/pixel-privacy
- Defaults if we declare nothing: `marketing: true`, `analytics: true`, `sale_of_data: "enabled"`. **[V]** build guide
- Shopify defines marketing consent as "Marketing, attribution and targeted advertising from the merchant". Attribution is named. Our pixel must declare `marketing = true`. **[V]** https://shopify.dev/docs/api/customer-privacy
- In regions set to need consent, "app extension callbacks are executed only after consent is given", and earlier events are then replayed. In opt-out regions it runs until the shopper opts out. **[V]** pixels page
- "You can't call the Customer Privacy API from a web pixel app extension." The pixel can read consent state and subscribe to `visitorConsentCollected`. **[V]** pixels page; pixel-privacy page
- `sale_of_data`: `enabled` = pixel stops when a shopper opts out of data sale; `disabled` = we state it is not a sale; `ldu` = limited use. We do not sell the data. Which value is right for an agency tool reading a client's store: **[NV]**, a question for the lawyer, not for code.
- Whether the consent banner is even switched on for US visitors on each of our stores: **[NV]**. If it is not, consent costs us almost nothing in the US. If it is, it costs TW the same amount it costs us.

### B4. Limits no pixel escapes

| Limit | Fact | Status |
|---|---|---|
| Safari, script cookies | ITP "deletes all cookies created in JavaScript and all other script-writeable storage after 7 days of no user interaction" | **[V]** https://webkit.org/tracking-prevention/ |
| Safari, visits that arrive on a click id | "ITP detects such link decoration and caps the expiry of cookies created in JavaScript on the landing webpage to 24 hours" | **[V]** same |
| Safari, server-set cookies from a third party behind our domain | Capped at 7 days under third-party CNAME or IP cloaking | **[V]** same |
| What that means for us | Our visitor id is set by script (`browser.cookie.set`), so on iPhone Safari an ad click may be remembered for 24 hours to 7 days. Most of our ad traffic is iPhone | **[V]** mechanism; **[NV]** that Shopify's cookie setter is treated as a script cookie (it should be), and **[NV]** the iPhone share |
| Way around | Use Shopify's own `clientId` as the visitor key as well as our cookie, and tie visitor to customer the moment an email appears. Lifetime of Shopify's own id on Safari: **[NV]** |
| In-app browsers | A tap inside Instagram opens Instagram's own browser, with its own cookies. Buy later in Safari = a different visitor unless an email links them | **[NV]** known behaviour, not measured |
| Ad blockers | Can block calls to our collector once the domain is on a list. Orders still arrive (server side); visits are lost | **[NV]** size unknown |
| Private browsing, Safari link cleaning | May strip click ids from links | **[NV]** not on the WebKit page I read |
| Cross-device | Only when the same email or customer id shows on both devices. No guess-matching, no cross-store graph | design fact |
| Views | No public source of who saw an ad | **[NV]** `round4/tw-pixel.md:125` |
| History | Starts at zero on install day | fact |

### B5. Server-side storage and identity stitching

Proposed shape (design, nothing built):
- Collector: one public route on a Locus worker, CORS open to storefront origins, accepts a small JSON event, answers 204. No cookies set by the server.
- Keep only what attribution needs: a visit row when a session starts or arrives with a tag (shop, visitor id, Shopify `clientId`, time, landing URL, referrer, parsed UTMs and click ids), plus add to cart, checkout started and purchase. Do not store every page view. That cuts volume by a large factor. **[NV]** factor not measured
- Identity table: visitor id to Shopify customer id, written at `checkout_completed` (and at `checkout_contact_info_submitted` if we hold email access). Email stored only as a SHA-256 hash, never raw. No IP stored.
- Join: when the order arrives by webhook, find every visit for that customer id (all linked visitor ids), inside a window we choose (90 days is cheap), and write touches into a table shaped like `tw_order_touch` with new model names (`ownLastPlatformClick`, and so on). Screens then need only a model picker.
- D1 fit: `tw_order_touch` already holds one row per order per ad per model (`ah/worker.js:1780-1781`). Visits are the new volume. D1 size limits and write costs: **[NV]** not checked today; see `round13/infrastructure.md`.
- Deletion: Shopify's `customers/redact` and `shop/redact` webhooks must also delete that customer's visit and identity rows. The app already declares the compliance webhooks. **[V]** `profit/shopify.app.toml:54`; the delete logic for new tables is new work

### B6. Privacy and consent duties

| Duty | Detail | Status |
|---|---|---|
| Protected customer data, level 1 | Needed for any customer-linked data (customer id on orders). Nine requirements, including: process the minimum, tell merchants what and why, respect consent and opt-outs, privacy agreements with merchants, retention periods, "Encrypt data at rest and in transit." | **[V]** https://shopify.dev/docs/apps/launch/protected-customer-data |
| Level 2 | Needed for name, address, phone or email. Adds: encrypted backups, test and production data kept apart, staff access limits, "Keep an access log to protected customer data.", an incident response policy. Each field asked for one by one with a reason | **[V]** same |
| Review | Public apps need review for both levels. Shopify "might" run a data protection review later, more likely with more fields and longer retention | **[V]** same |
| Which level the Mobius app holds today | Unknown | **[NV]** |
| Do pixel events count as protected data | The page lists Admin and Customer Account APIs and does not mention pixel events. The purchase event's `email` and `phone` are gated by customer email / phone access | **[V]** for the gate; **[NV]** for the rule as a whole |
| Privacy policy and data agreement | Must name the pixel, what it collects, how long it is kept, and that Mobius acts for the merchant. Drafts exist in `round13/legal/` and do not cover a pixel | **[NV]** I did not re-read those drafts today |
| Europe and UK visitors | Consent before any non-essential cookie. Shopify's gate handles the loading; our duty is to declare honestly and keep the record | **[NV]** legal reading, not a lawyer's |
| Cheapest safe choice | Stitch on Shopify customer id only (level 1), skip email and phone. Loses the "typed an email in a popup, bought on another device" link, keeps everything else | my recommendation |

### B7. What a pixel adds to the Shopify app review

Today the app config says, in its own comment: "Do NOT add write_pixels or read_customer_events until the app ships a pixel: access with nothing to show for it is what gets an app sent back." **[V]** `profit/shopify.app.toml:72-73`

Adding the pixel means:
1. Two new scopes, `write_pixels` and `read_customer_events`. **[V]** build guide. Requirement 3.2: "Your app must request only the access scopes that are necessary for your app to function properly." **[V]** https://shopify.dev/docs/apps/launch/shopify-app-store/app-store-requirements
2. The extension itself, shipped in the same app version, visibly doing something a reviewer can see (an attribution screen fed by it).
3. A protected customer data request with a written reason per data type, and per field if we want email. **[V]** protected data page
4. An updated privacy policy and listing text that state the tracking.
5. A new review pass. Whether the scopes can be made optional (like `write_products` is today) so stores that do not want the pixel are not asked: **[NV]**. If they can, do that.
6. Every store that already installed must approve the new scopes. Installed count today: 0 per the 11-23 audit. **[NV]** today. If still 0, add the scopes before anyone installs.
7. Status of the review sent 11-15: **[NV]**, not checked. Do not touch the scope list while that review is open without deciding to restart it.

No requirement in the App Store list names web pixels specifically (I searched the page for it today). The pixel is judged under scopes (3.2) and protected customer data. **[V]** that none is named; **[NV]** that reviewers apply nothing extra.

---

## Part C. Honest size, in stages

Sizes are my estimates. **[NV]** all of them. "Days" = focused build days, not calendar time.

### Stage 1. Shopify's own order journey fields only

| | |
|---|---|
| What gets built | Nightly pull + order webhook; read `customerJourneySummary` (first visit, last visit, moments) once `ready`, and again after 48 hours; parse `tw_adid` / UTMs from each landing URL; write per-ad sales into `tw_ad_attr` and `tw_order_touch` under new model names so every screen works unchanged; a side-by-side view against TW |
| Build | 4 to 6 days |
| Waiting | App approved and installed on at least one store (blocker, not our time). Then 2 to 4 weeks running beside TW |
| New scopes, review, consent work | None |
| Gives | Last click, first click, last click per platform, linear across moments. New vs returning for free (`customerOrderIndex`) |
| Does not give | Anything past 30 days, cross-device, visits Shopify did not record, any history before the 60-day order limit unless `read_all_orders` is granted |
| The one number it produces | Share of orders Shopify ties to an ad vs TW, per brand. Everything else in this document waits on that number |
| First test, half a day | On one store: does `landingPage` keep `tw_adid` and `fbclid`? If not, stage 1 can still use `utmParameters.content` (the ad name) and match by name, which is weaker |

### Stage 2. Our own web pixel

| | |
|---|---|
| What gets built | Pixel extension (small), collector route, visit and identity tables, order join, redact handling, switch-on per store, a health check that compares pixel purchases with real orders daily |
| Build | 10 to 15 days, plus a dev-store test week |
| Waiting | Review pass with the two new scopes and the protected data request |
| Upkeep | Permanent. Shopify changes checkout and consent behaviour several times a year; a silent pixel is the normal failure. Budget a few hours a month and an alert |
| Gives over stage 1 | Windows longer than 30 days, cross-device where a customer id links the browsers, our own funnel per ad (visits, carts, checkouts), no dependence on how Shopify sums a journey |
| Does not give | Shoppers who decline cookies, Safari's 24-hour / 7-day cut (softened, not removed, by stitching on customer id), ad-blocked visits, views, any history |
| Build it only if | Stage 1's gap against TW is too big to accept |

### Stage 3. Multi-touch models

| | |
|---|---|
| Rule-based models (first, last, last per platform, linear, position-based, time decay) | Pure arithmetic over the touch table. 2 to 4 days including the picker on screens and the AI tool argument. Works on stage 1 data too, inside its 30-day limit |
| Survey beside the click | Already built for Fairing and KnoCommerce (`ah/survey.js:1-24`, **[V]**). Needs a brand to connect a key |
| Data-driven model (TW's Total Impact style) | Do not build. Needs far more orders per brand than ours have, and nobody can audit it |
| Views | Cannot be built. Keep Meta's own count as the labelled second opinion |

### What not to do

- Do not switch TW off on any brand before stage 1 has run beside it and the gap is written down.
- Do not add the pixel scopes while the current app review is open without choosing to.
- Do not store raw email, phone or IP for attribution.
- Do not promise "the same numbers as Triple Whale". The honest promise is "the same question, answered from data we own, with a known gap".

---

## Sources (all opened today unless marked)

Triple Whale
- Journeys API reference: https://triplewhale.readme.io/reference/get-customer-journey-attribution-data
- Pixel Orders Table (models, windows): https://triplewhale.readme.io/v1.0/docs/pixel-orders-table
- ID Graph Table: https://triplewhale.readme.io/v1.0/docs/id-graph-table
- API errors and rate limit headers: https://triplewhale.readme.io/reference/troubleshooting-common-triple-whale-api-errors
- Developer portal intro (API key vs OAuth app): https://triplewhale.readme.io/v1.0/reference/introduction-to-the-developer-portal
- Help centre, blocked (403), search excerpts only: https://kb.triplewhale.com/en/articles/5960333-attribution-models-in-triple-pixel , https://kb.triplewhale.com/en/articles/7128379-the-total-impact-attribution-model , https://kb.triplewhale.com/en/articles/12400283-triple-whale-clicks-views-attribution-model
- TW connector `pixel-attribution` tool: schema read; one read-only call made

Shopify
- https://shopify.dev/docs/api/admin-graphql/latest/objects/CustomerJourneySummary
- https://shopify.dev/docs/api/admin-graphql/latest/objects/CustomerVisit
- https://shopify.dev/docs/api/admin-graphql/latest/objects/UTMParameters
- https://help.shopify.com/en/manual/fulfillment/managing-orders/analytics/conversion-summary
- https://shopify.dev/docs/api/admin-rest/latest/resources/order (first 100,000 characters only)
- https://shopify.dev/docs/apps/build/marketing-analytics/pixels
- https://shopify.dev/docs/apps/build/marketing-analytics/build-web-pixels
- https://shopify.dev/docs/api/web-pixels-api
- https://shopify.dev/docs/api/web-pixels-api/standard-api/browser
- https://shopify.dev/docs/api/web-pixels-api/standard-events
- https://shopify.dev/docs/api/web-pixels-api/standard-events/checkout_completed
- https://shopify.dev/docs/api/web-pixels-api/pixel-privacy
- https://shopify.dev/docs/api/customer-privacy
- https://shopify.dev/docs/apps/launch/protected-customer-data
- https://shopify.dev/docs/apps/launch/shopify-app-store/app-store-requirements
- https://shopify.dev/docs/apps/launch/app-requirements-checklist
- Checkout upgrade dates (search summary only): https://help.shopify.com/en/manual/checkout-settings/checkout-extensibility/checkout-upgrade

Browsers
- https://webkit.org/tracking-prevention/

Repo (lines read today)
- `account-health/worker/src/worker.js:1524-1796`, `:7880-7913`, `:9769-9792`
- `account-health/worker/src/metawrite.js:465-467`
- `account-health/worker/src/stratdata.js:17`, `:62`
- `account-health/worker/src/survey.js:1-24`
- `account-health/worker/src/buyerai.js:137`, `leakctx.js:173`, `strategist.js:134`
- `account-health/CLAUDE.md:438-514`
- `profit/shopify.app.toml:54-82`
- `docs/locus-audit-2026-11-23/round4/tw-pixel.md` (whole file)

---

## Open questions for the owner

1. Is the goal to drop Triple Whale, or to stop trusting one number? If it is the second, Part A is enough: turn on the model picker and add windows. No Shopify work.
2. What does Triple Whale cost per brand per month, and who pays (us or the client)? Without it the saving side of this is blank.
3. Where does the Shopify app review from 11-15 stand, and is the app installed on any store yet? Stage 1 cannot start until one store has it.
4. May I run the half-day test on your own store once the app is installed (read 20 recent orders, check whether the landing page keeps `tw_adid` and `fbclid`)? It is read-only.
5. If stage 1 lands within some gap of TW, what gap is acceptable to you? 10 percent fewer orders tied to an ad? 20? Decide before the numbers come in.
6. Pixel and email: are you fine stitching on Shopify customer id only (simpler review, less data held), or do you want email-level stitching (stronger cross-device, level 2 data duties)?
7. `sale_of_data` setting and the privacy wording for a pixel: does the lawyer who reads `round13/legal/` need to see this before any build?
8. Does any brand have Triple Whale's Sonar (events sent to Meta) switched on? Removing the TW pixel from that store would cost Meta a signal.
9. This week, unrelated to the plan: should someone check whether any brand passes 2,000 orders in 7 days over Black Friday? The nightly sync stops at 40 pages and would drop the rest without an error (`ah/worker.js:1680`). I changed nothing.
