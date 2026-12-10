# Locus audit: Products (Stock, Buying, Drops)

Date: 2026-11-23. Read-only. No repo file changed, nothing posted or written.
Sources are marked "from code" or "from live data". Anything not proven is marked UNVERIFIED.

## The short answer to Cole's question

- **Is Products needed in Locus? Not in its current shape.** Today it is Lucky Golf's buying tool (the old Supply app) moved into Locus. From live data, **Lucky is the only brand with any stock, buying or drops data.** Every other brand checked returns an empty list.
- **The promise on screen is not true.** Stock says other brands get it "once the brand installs the Mobius Digital Shopify app". From code, that app writes to `p_shopify` in the Locus database, and Stock reads a different system (the Supply engine) where the store list is hard-coded. Installing the app would not switch Stock on. Also from live data, no brand has the app installed (every brand reads "not_connected").
- **Recommendation: per-brand switch, and change what the page is.**
  - Keep **Buying** and **Drops** (new designs) for Lucky only, behind the existing per-brand switch. If Lucky's HQ app already does factory orders and design dates, remove them from Locus and link out. Lucky HQ's own code is not in this repo (UNVERIFIED what it covers), so this is Cole's call. What the repo does show (from code, profit/hq.js): Lucky HQ (hq.luckygolf.com) opens Locus inside a frame, Lucky only, and that frame carries the ad pages only (calendar, calls, launch, campaigns, ads, changes, updates). Stock, Buying and Drops are not in that list. So HQ already treats Locus as "the ads part", not the stock part.
  - Replace **Stock** with one lean **Products** page that every brand gets, built on data Locus already has (ad spend and orders per product from Triple Whale). Stock risk becomes one column on that page for brands that have a stock feed.
  - In Agency view, no Products rail item. Show stock risk as one line on the ads pages instead (the chips already exist).

## 1) Inventory

### Rail and navigation (from code)

| Item | What it is | Where |
|---|---|---|
| Rail button "Products" (`#railProducts`) | Opens Stock. Tooltip "Stock, Buying, Drops". Hidden in Agency view and for brands with no stock feed. | profit/index.html:2326, 2337, 5877 |
| NAV group `products` | Tabs: Stock, Buying, Drops | profit/index.html:5267, 5305 |
| Tab filter `SupplyTab.tabOk` | Stock needs a Supply brand row. Buying needs `brands.buys`. Drops needs `brands.makes`. For "all", only Stock. | profit/supply.js:1169-1174 |
| Purpose lines (TAB_PURPOSE) | One sentence each for stock, buying, drops. Present and clear. | profit/index.html:3695-3697 |
| "Answers / when / to do" lines | Present for all three. | profit/index.html:3361-3363 |
| Breadcrumb | Products > Stock / Buying / Drops. An older map still says Money > Stock. | profit/index.html:3760, 3767, 5286 |
| Page help | Stock has a help essay. Buying and Drops have none of their own. | profit/index.html:5093, 5315 |
| Ask-bar suggestions | 4 questions per page. | profit/index.html:6251-6253 |
| Deep links | `?open=stock&product=<id>`, `?open=drops&design=<id>` (from Asana). | profit/supply.js:1164-1165 |

### Stock page, one brand (from code: profit/supply.js:234-357)

| Piece | Shows | Data source | For | What you can do |
|---|---|---|---|---|
| Lead sentence | The low-stock product with the most ad spend, when it runs out, whether a restock lands first | Supply worker `/api/state` + profit `/api/hub/stockads` | Buyer, brand owner | Read |
| "Stock read from Shopify at..." + Refresh | When Shopify was last read | Supply `lastRun` | All | Refresh (POST `/api/shopify/snapshot`) |
| Tile: Ad spend on low stock | Meta spend, 30 days, on products that will run out | stockads (Triple Whale orders) | Buyer | Read |
| Tiles: Ease off / Safe to scale / Push to clear | Product counts, 12-week sales sparkline | `judge()` supply.js:138 | Buyer | Click to filter the table |
| Table "Every product / Every variant" | On hand, sold a day, days left bar with lead-time tick, restock date, ads 30 days, ad call chip | Supply state + stockads | Buyer, brand owner | By product or by variant, filter by call, "Only with ads", sort, click a row |
| "..." menu on the table | What the words mean (4 lines) | Static | All | Read |

### Stock page, Agency view (from code: supply.js:367-392)

One table, one row per client: ad spend on low stock, out now, run out by Cyber Monday, safe to scale, too much stock, stock feed chip. Click a row to open that brand. Brands with no feed show "Shows here once the brand installs the Mobius Digital Shopify app" and "Not connected".
From code the rail button is hidden in Agency view (index.html:5877), so this table has no door. See Problems.

### Product sheet (side sheet) (from code: supply.js:405-476)

| Section | Shows | Do |
|---|---|---|
| Summary | Verdict sentence, 5 stats (on hand, sold per day, runs out on, restock landing, ads behind it) | "Add to an order" (buying brands), "Shopify" link out |
| Stock ahead | One chart, units on the shelf for 6 months, size by size, restock steps, hover per day | Hover |
| By size | Per size: on hand, pace, days left, on the way, suggested order (buying brands) | Read |
| Kind of product | Core / Limited drop / Winding down / Discontinued | Change it (writes to Supply) |
| Try an order | "What if I order X on date Y" | Type a number, see the dashed line (buying brands) |

### Buying page, Lucky only (from code: supply.js:622-800)

| Piece | Shows | Do |
|---|---|---|
| 4 tiles | Factory orders to place, Due now, On the way, Next landing | Read |
| One card per factory | Why now, products, units, at cost, lands if placed today, per-product rows | In / Out per product, "Build this order" |
| Order builder (sheet) | Sizes and quantities per product | Save as draft, or "Copy the order text and mark placed" |
| On the way | Stepper per order: Placed, In production, Ships, Lands | Open an order, move its stage |
| "Log an order" (modal) | An order placed outside Locus | Add it |
| Coming up | Products whose order-by date is within 14 days | Read |
| Drafts, landed (folded) | Old orders | Open |

### Drops page, Lucky only (from code: supply.js:808-992)

| Piece | Shows | Do |
|---|---|---|
| Drop picker, New drop, Edit | The drop (new designs that go on the site the same day) | Create, edit |
| 4 tiles | On the site date, Designs in it, Next step, Late steps | Read |
| "The dates for <drop>" | Stepper: brief, design, tech pack, sample, order, live, worked back from the drop date | Read |
| Designs table + Coming due | Each design and what it owes next | Add designs, open a design sheet, "Make the missing Asana tasks" |
| "Started in Asana, not in a drop" | Asana cards with no drop | "Make it a design" |
| Keep or cut (per product group) | The rule in a sentence, bars of units sold, rule says vs your call | Keep / Cut, "Use the rule" |

### Brand settings > Stock and factories (from code: supply.js:996-1120, index.html:3728, 11919)

Cards: Stock data (days of history, "Read Shopify stock now"), Rules (buffer days, cover days and so on), Factories (add, edit), Product groups (add, edit, "Sort product types into groups"), Stock in Slack (team only), Asana design project (team only). Also the switches that turn Buying and Drops on for the brand.

### Stock in other places (from code)

| Where | What | File |
|---|---|---|
| Ads > Campaigns table | Chip on ad set and ad rows: "Stock runs out Nov 27", "Stock OK to scale", "Overstocked: push it" | supply.js:1131-1147 (called from v2.js) |
| Ad preview | One box: "Before scaling: X runs out..." | supply.js:1149-1161 |
| Calendar | Supply drops show as dates, with "Open Drops" | profit/calendar.js:761 |
| Slack | Monday stock post and alerts from the Supply engine (hourly cron) | supply/engine/wrangler.toml:10, settings row at index.html:12088 |
| Strategist (Slack and ask bar) | A `stock` view: summary, products, skus, orders, drops | account-health/worker/src/stock.js:96-115 |
| War Room | Stock on the hero products | profit/CLAUDE.md:2558 |

### Back end (from code)

- `supply/worker` (mobius-supply): the buying brain, its own D1 (brands, factories, categories, lines, products, orders, collections, slots; supply/db/schema.sql). The only place a status or date is computed.
- `supply/engine`: reads Shopify every hour. The store list is a hard-coded array `STORES` (supply/engine/src/worker.js:26) with a Shopify secret per store. Adding a brand is a code change plus a secret.
- `account-health/worker/src/stock.js`: the Strategist's stock view, and the proxy a client login uses (`/api/supply/client`, `/api/supply/*`).
- `profit/worker/src/hub.js:1340` `stockAds`: which products each Meta ad sells, from Triple Whale orders, 30 days. Works for any brand with Triple Whale orders synced.
- `account-health/worker/src/drops.js`: a DIFFERENT feature also called drops. "Drops and sales": when a sale ends or sells out, Locus pauses and locks every ad carrying that tag. Its screen is in profit/buyer.js:858-908, not under Products.
- `supply/index.html`: the old standalone app, still in the repo with a "moved to Locus" banner. `restock/` (the app Supply replaced) is no longer a folder in the repo, but the Restock worker is still alive: `supply/engine` deploys under the name `mobius-restock` and the Supply worker signs every request in through it.
- `supply/worker/src/buyer.js`: Supply's own AI "Buyer" (routes `/api/ask/*`: ask, findings, proposals, nightly run, briefing). Its screen is only in the old app (`supply/buyer-ui.js`). Locus never calls it.

## 2) Per view

### What real data exists (from live data, 2026-11-23)

| Brand | Stock feed (`/api/supply/client?what=brands`) | Buying | Drops (designs) | Meta spend tied to a product, 30 days (`/api/hub/stockads`) | Mobius Shopify app (`/api/connections`) |
|---|---|---|---|---|---|
| Lucky Golf | Yes | Yes | Yes | $17,239 of $30,297 | not connected |
| Dartee Golf | No | No | No | $14,682 of $25,218 | not connected |
| Grunk Dolfer | No | No | No | $10,315 of $16,565 | not connected |
| Bonk Golf | No | No | No | $11,579 of $13,153 | not connected |
| Ice & Gold | No | No | No | $4,887 of $8,995 | not connected |
| Dental Fresh | No (checked by the verifier) | No | No | $0 of $5,317 | not connected, no shop set |
| Yak Sports | No | No | No | $963 of $1,900 (checked by the verifier) | not connected |
| VetriPaws, Party Patch, Veterinary Formula, The Golf Sock | No | No | No | UNVERIFIED (the all-brands reply was cut off after 6 brands) | not connected (VetriPaws has no shop set) |
| SpeedIn | No (checked by the verifier) | No | No | none (no Meta account in Locus) | not connected, no shop set |

Lucky's stock state is live and fresh: last Shopify read 2026-11-23 22:00 UTC, 183 days of history. Headline: 17 products to order, 16 overdue, 1 order on the way (2,580 units, landing date Nov 11, already 12 days past), $37,427 revenue at risk, 295 dead units. So the buying side has data but looks unattended. UNVERIFIED whether Cole works these in HQ instead.

"Drops and sales" (the ad lock feature): 0 rows for Lucky and 0 for Grunk (from live data, `/api/drops`). Built 2026-10-31 and not used during the biggest sale of the year.

### Agency view (all brands)

- From code the Products rail button is hidden (`rp.hidden = inAgency() || ...`, index.html:5877). `tabOk('stock','all')` still returns true, so the all-clients stock table exists in supply.js. But it cannot be reached at all: Stock is a "one client" page (`tabScope`, index.html:5416), so `show('stock')` in Agency view switches to the last client first (index.html:5818). Even a direct link lands on one brand. The table is dead code, not just missing a door.
- If it were reached, it would show one useful row (Lucky) and 11 rows saying "Not connected".
- Nothing else about products exists at agency level (no best sellers across brands, no "which brand is advertising something about to run out").

### One brand picked (team)

- Lucky: Products shows with Stock, Buying, Drops. Full controls.
- Every other brand: no Products item at all (from code + live data). The team has no product view for 11 of 12 brands.
- Stock chips on the Campaigns table and ad preview only appear for Lucky, for the same reason.

### Client login

- From code a client sees the same three tabs as the team for its own brand, with every control: place factory orders, edit factories, keep or cut (profit/supply.js:24-30; account-health/worker/src/stock.js:133-192; index.html:5388-5395).
- Hidden for a client: Stock in Slack, the Asana design project.
- In practice (from live data) no outside client would ever see Products: every real client has no feed. One exception (from code): a Lucky HQ login is a client login pinned to Lucky (brandguard.js:99-108). Inside the HQ frame only the ad pages show (hq.js), but the server rules for `/api/supply/*` are not limited to non-HQ logins, so an HQ login could call them. UNVERIFIED in practice.
- Nothing leaks to the wrong view. The issue is the reverse: a feature built for a brand owner exists only for the one brand whose owner is Cole.

## 3) Problems

### Structure and purpose

1. **Products is a Lucky-only tool inside an agency product.** From live data 1 of 12 brands has it. It answers "what do I order from the factory", which is a brand operator's job. The agency question is "what should we advertise, and can the stock take it".
2. **False promise in the empty states.** "Stock reads itself from Shopify once the brand installs the Mobius Digital Shopify app" (supply.js:202, 383, 389). index.html:3728 says "Stock is on for every brand with the Shopify app". From code the Supply engine has a hard-coded store list (Lucky only) and its own Shopify credentials per store. A Supply brand row is only created by the seed (`POST /api/reseed`, supply/worker/src/worker.js:104-108, 821), and the seed reads the engine's raw feed, so it only works for a store already in that hard-coded list. `PUT /api/brand` only updates. Installing the app does nothing for Stock. The same false line is also fed to the Strategist (account-health stock.js: "Stock reads from Shopify once the brand installs the Mobius Digital Shopify app"), so it repeats it in Slack.
3. **Two features are both called "Drops".** Products > Drops = new product designs with tech packs and samples. The buyer's "Drops and sales" = lock ads when a sale ends. The Calendar's "Sales and drops" channel is a third use. A buyer told to "check Drops" could land in any of them.
4. **The name "Products" does not match the content.** No best sellers, no price, no margin, no product-level ad results. It is stock and factory orders. "Buying" also collides with "media buying", which is what the agency does all day.
5. **The Agency view Stock table is dead code.** It is built in supply.js but the rail button is hidden in Agency view and `show()` bounces Stock to one client.
6. **Stale crumb map.** `TAB_CRUMB` at index.html:3767 still says Money > Stock, Money > Buying, Money > Drops. Line 5286 overrides it for v4. Two maps disagree in the source.
7. **Role lists: not a real problem.** `ROLE_TABS` (index.html:3784) lists none of stock, buying, drops, but the role switch it serves (`#roleSeg`) has no element in the page any more and `applyRole()` only clears a class. `ROLE_TABS` is dead code. Nothing hides Products from a buyer. Delete the dead code; do not add Products to it.

### Page length and layout

8. **Stock** length is fine (lead, 4 tiles, one table). But the table defaults to "By variant" when any product has sizes (supply.js:312), which for Lucky is a very long list before the first decision. Default should be By product with the Ease off filter on.
9. **Buying** stacks six blocks on one scroll (tiles, factory cards, on the way, drafts, landed, coming up). Split into 3 sub tabs: To order, On the way, History.
10. **Drops** stacks the drop, its dates, designs, coming due, Asana strays, then a Keep or cut block per product group. Split into 2 sub tabs: This drop, and Keep or cut.
11. **Brand settings > Stock and factories** holds six cards. Factories and Product groups only matter to a buying brand and should hide when Buying and Drops are off.

### Bugs, dead or half-built

12. **The run-out rule is tied to Cyber Monday.** `season()` (supply.js:132-137) picks this year's Black Friday and, once Cyber Monday has passed, jumps to next year's. From Dec 1 "runs out by Cyber Monday" means "within about a year", so almost every selling product with no restock becomes "Ease off" (supply.js:155). It is wrong all year, not only in December: on June 1 the window is about 180 days, and because the Ease off test runs before the Safe to scale test, a product with 120 days of stock and no restock reads "Ease off" instead of "Safe to scale". The page was built in October, so it has only ever been seen close to the sale. The same rule is copied in account-health stock.js. Needs a fixed look-ahead or the next Calendar sale date.
13. **Lucky's buying data looks stale** (from live data): the next landing is dated Nov 11 and still counted as on the way, 16 products are overdue, and the latest order-by date reads 2034-09-17. Either nobody marks orders landed, or the work happens elsewhere.
14. **A password-only login gets an error.** Stock calls the Supply worker with the Google session, so a team member signed in by password sees "Stock needs the Google sign-in" (supply.js:84).
15. **The judgement logic exists in three places** kept in step by hand: supply.js `judge()`, account-health stock.js, and the two copies of `stockAds` (hub.js, stock.js). The code comments say so. A drift means the Strategist and the screen disagree. The drift has already happened (from code): since 2026-10-18 the Strategist's copy counts a product with nothing on hand and no sales when units are on the way (`p.incoming > 0`, stock.js); the screen's `judge()` (supply.js:160) does not, so that product is missing from the Stock page tiles and lists.
16. **"Drops and sales" ad lock is unused** (0 rows, from live data). The team turned sale ads off by hand on Nov 17 and Nov 20.
17. **Old app still a full app.** `supply/index.html` was due to become a redirect after a week (profit/CLAUDE.md:2155).
18. **Product ids without names.** `stockads` returns Shopify product ids only. Names come from Supply state, so for brands with no feed the data cannot be shown as is. The Customers page already solves this with the store's public products.json (cached titles), so the fix exists.
19. **Dental Fresh ties $0 of $5,317 to a product** (from live data). Its Triple Whale order sync or shop mapping is not working. Not a Products bug, but any product view would be empty there.

### Empty states

20. A brand with no feed gets no Products item, so there is no empty state to read. Good for the rail. Bad for discovery: nobody knows the feature exists or how to get it.
21. "Buying is off" and "Drops is off" states are clear and carry a button to settings. Fine.

## 4) Data we have but do not show, and work still done outside Locus

### Data Locus already holds (from code + live data)

- **Ad spend, orders and number of ads per product, per brand, 30 days** (`/api/hub/stockads`). Live for Lucky, Dartee, Grunk, Bonk, Ice & Gold at least. Shown only as a stock column on Lucky. Example from live data: one Grunk product took $1,082 of spend for 45 orders from 4 ads; another took $1,018 for 76 orders from 40 ads. Nobody can see that in Locus today.
- **Which products each ad set sells** (same route, `adsets[].products`). Example from live data: Grunk "364 | Still" sells one product 39 times. This would answer "what is this ad set actually selling" on the Campaigns page for every brand.
- **Products in every order** (`tw_orders.products_json`, up to 400 days). Enough for best sellers by orders, first product bought, and what people buy next. It is already used in four places (from code): the Customers page, the Store page card "What goes in the cart" (top 12 products, orders and shared order value, profit/v2.js:2478 from hub.js:1287), the Black Friday plan's top 6 products (profit/worker/src/season.js:333-343), and stockads. So a first best-seller list exists for every brand today, under Store.
- **Product titles and prices** from each store's public products.json (titles cached 24h; price not used). A second route, `/api/studio/products`, already returns each brand's full product list from the storefront for the Studio picker. Product names can also be fixed by hand per brand (setting `productNames:<act>`), with no screen for it.
- **Unit cost per product and variant** inside Supply (Lucky only). Used for "at cost" totals, never shown as margin per product.
- **Sell-through per design and size** (Drops > Keep or cut). The creative team never sees it, though it says which designs deserve ads.
- **Store "Products and refunds" placeholder** ("Needs the Shopify app", index.html:7368) sits in `renderStore`, which nothing calls any more (the Store page is drawn by v2.js). It is dead code, not a live gap. The live Store page already shows "What goes in the cart" and says "Exact units per product arrive with the Shopify app".

### Still done outside Locus

| Job | Where it happens now | Could Locus do it |
|---|---|---|
| Check a product is in stock before scaling an ad (11 of 12 brands) | Shopify admin, or ask the client in Slack | Yes, once each brand has a stock feed |
| See best sellers and units by product | Shopify analytics, Triple Whale. A short list (orders, not units) is already on Locus Store | Yes, from tw_orders today |
| Margin per product | Client's sheet, Triple Whale costs | Partly. Needs unit cost (Shopify cost field once the app is live) |
| Product-level ad results (ROAS by product) | Triple Whale product analytics | Yes, extend stockads with revenue |
| Tell the calendar a new product is launching | Asana, Slack, the client call | Lucky only today. Other brands need a plain "new product on <date>" Calendar entry |
| Check for discontinued products before loading ads (the Bonk rule) | Memory and the Shopify catalog | Yes. A status column plus a warning at launch |
| Place factory orders, track shipments | Email and chat with factories; Locus copies the order text | Operator work. Leave to Lucky |
| Tech packs, samples | Asana, the tech pack skill | Operator work. Leave to Lucky |
| Turn sale ads off when a sale ends | By hand | Built ("Drops and sales"), unused |

## 5) Recommendations

Sizes: S = under a day, M = a few days, L = a week or more.

### The decision

| # | Do | Why | Size |
|---|---|---|---|
| 1 | **Per-brand switch, default off, for Buying and Drops.** Keep them for Lucky only. Do not offer them to clients. | Only Lucky has data. No client asked. It is operator work. | S |
| 2 | **Pick Lucky's home: HQ or Locus, not both.** If HQ covers factory orders and design dates, remove Buying and Drops from Locus and link to HQ from Lucky's brand page. | The standing note "Locus = Mobius only" already sends Lucky's own business tools to Lucky apps. 16 overdue order dates suggest nobody runs buying in Locus. | S, Cole's call |
| 3 | **Build one lean Products page for every brand** and make stock a column on it. | A product view for 12 brands instead of 1, mostly from data already synced. | M |

### The lean per-brand Products page

Purpose line: "What sells, what the ads are pushing, and whether the stock can take it." One table, one row per product, sorted by ad spend.

| Column | Source | Status |
|---|---|---|
| Product (image, name, price) | Store products.json | Have |
| Orders, 30 days, with trend (best sellers) | tw_orders | Have |
| Share of new-customer first orders | tw_orders (Customers journey logic) | Have |
| Ad spend, ad-driven orders, cost per order, number of ads | `/api/hub/stockads` | Have |
| Revenue and ROAS by product | Extend stockads with order totals | Small build |
| Stock: days left and the ad call (Ease off, OK to scale, Push it) | Shopify inventory per brand | Needs a feed (rec 5) |
| Margin per product | Shopify unit cost; the brand's flat margin until then | Needs the app |
| Status: active, discontinued, launching on a date | Shopify status + Calendar | Small build |

Click a row: the ads selling it (thumbnail, spend, orders), the weekly sales chart, and stock by size where a feed exists.
Sub tabs, three at most: **Best sellers**, **Stock risk** (only when a feed exists), **New and coming** (launch dates, feeds the Calendar).
Client login: the same page, read-only, cost and margin hidden unless the brand turns them on.
Agency view: no page. One exception line per brand on the ads home.

### Other moves

| # | Do | Why | Size |
|---|---|---|---|
| 4 | Fix the empty-state copy now: drop "installs the Mobius Digital Shopify app" until it is true. | False from code, and no brand has the app. | S |
| 5 | Give other brands a stock feed through the Locus Shopify app token (inventory read), not the Supply engine's hard-coded list. Start with Grunk, Dartee, Bonk. | Makes the promise true and puts stock chips on every brand's ads. Waits on the Shopify app review. Note (from code, profit/shopify.app.toml:52): the app asks for read_orders, read_customers, read_products, read_reports, write_products, write_discounts. There is no read_inventory. UNVERIFIED whether read_products alone gives enough (a variant's total quantity likely yes; stock per location and unit cost likely need read_inventory). Adding a scope after review means every store re-approves. Decide before approval lands. | L |
| 6 | Replace the Cyber Monday rule with a fixed look-ahead or the next Calendar sale. | From Dec 1 the current rule flags nearly everything as Ease off. | S |
| 7 | Rename "Buying" to "Factory orders" and Products > "Drops" to "New designs". Rename the ad lock "Sale end" and hang it on the Calendar sale it belongs to. | "Buying" reads as media buying. "Drops" means three things. | S |
| 8 | Agency view: remove or wire the orphan all-clients Stock table. Add one line per brand on the ads home: "2 advertised products run out in 14 days". | The agency needs the exception, not a 12-row table. | S |
| 9 | Show "what this ad set sells" (top 3 products) on the Campaigns table for every brand. | Data exists. Answers a daily buyer question. | S |
| 10 | Move the Store page card "What goes in the cart" onto the new Products page (or link it there), and delete the dead `renderStore` with its "Products and refunds" placeholder. | The best-seller start already exists under Store; one home for product facts. | S |
| 11 | Let any brand add a new product launch to the Calendar with a plain entry. Keep the Supply drop link for Lucky. | New launches should feed the calendar without the whole Supply stack. | S |
| 12 | If they stay: split Factory orders into To order / On the way / History, and New designs into This drop / Keep or cut. Default the Stock table to By product + Ease off. | Long single scrolls. | S |
| 13 | Move the ad-call rule to one server place read by the screen, the chips and the Strategist. | Three hand-synced copies today. | M |
| 14 | Retire `supply/index.html` to a redirect. Remove the stale Money > Stock crumbs. Delete the dead `ROLE_TABS` and the dead Agency stock table. Point Mobius HQ's "Supply" tile (hq/index.html:138) at Locus. Let password logins read Stock through the account-health proxy. | Clean-up after the move. | S |
| 15 | Fix Dental Fresh's Triple Whale order mapping before it gets a Products page (after Synergy is ours, per Cole 11-20). | The page would be empty. | S, later |
| 16 | Use the "Sale end" ad lock on Dec 1 for Black Friday and Cyber Monday ads, or cut it. | Built, never used, and Dec 1 is exactly its job. | S |

### What not to build

- Do not extend factory orders or tech-pack tracking to client brands. No demand, high upkeep, and it pulls Locus away from what the agency does.
- Do not add a Supply engine store by hand for each client. Use the one Shopify app path.

## Verification

Second pass by a skeptic, 2026-11-23. Read-only. Each claim was checked against the code and, where it was a live claim, against read-only Locus data. Wrong statements above were fixed in place; this section says what changed.

### Confirmed

| # | Claim | Verdict | Proof |
|---|---|---|---|
| V1 | Lucky is the only brand with a stock feed, Buying or Drops | CONFIRMED (from live data) | `/api/supply/client?what=brands`: Lucky returns one row (buys true, makes true). Grunk, Dental Fresh and SpeedIn return an empty list. From code the engine's store list holds Lucky only (supply/engine/src/worker.js:26-33), so no other brand can have one. |
| V2 | No brand has the Mobius Shopify app installed | CONFIRMED (from live data) | `/api/connections`: all 12 active brands read "not_connected". Dental Fresh, SpeedIn and VetriPaws have no shop set. One unmatched install exists: a test store (quickstart-f7ea6f9b), 2026-11-15. |
| V3 | The empty-state promise is false | CONFIRMED (from code) | supply.js:202, 383, 389; index.html:3728. Stock reads the Supply worker, which reads the engine, which has the hard-coded list. Nothing reads `p_shopify` for stock. |
| V4 | Rail button hidden in Agency view | CONFIRMED (from code) | index.html:5877 and 5881. |
| V5 | tabOk rules (Stock needs a Supply brand, Buying needs buys, Drops needs makes) | CONFIRMED (from code) | supply.js:1169-1174. |
| V6 | A client login gets all three tabs with every control | CONFIRMED (from code) | index.html:5388-5395; stock.js SUPPLY_ROUTES and CLIENT_STOCK_RULES; brandguard.js:356-370. Only Slack and the Asana project are held back. |
| V7 | Two features called "Drops" | CONFIRMED (from code) | Products > Drops (supply.js) and "Drops and sales" (account-health drops.js, screen in profit/buyer.js:844-908). Its routes are team only. |
| V8 | "Drops and sales" ad lock has 0 rows | CONFIRMED (from live data) for Lucky and Dartee | `/api/drops` returns an empty list for both. Grunk not re-checked. |
| V9 | Cyber Monday rule bug | CONFIRMED (from code), and worse than stated | supply.js:132-137 and 155; same in stock.js. The window is "days until the next Cyber Monday" all year. Fixed in place in problem 12. |
| V10 | Table defaults to By variant | CONFIRMED (from code) | supply.js:311-312. |
| V11 | Password-only login gets an error | CONFIRMED (from code) | The engine accepts only an `mds.` Google session for an @go-mobius-digital.com email, its own password, or the admin token (supply/engine/src/worker.js:792-818). supply.js:84 shows the error text. UNVERIFIED how many team members sign in by password. |
| V12 | Judgement logic is copied by hand | CONFIRMED (from code), and already out of step | See problem 15, fixed in place. |
| V13 | Old app still a full app | CONFIRMED (from code) | supply/index.html has the banner and forwards `?slot=` only. profit/CLAUDE.md:2155 says retire it after a week. |
| V14 | stockads returns product ids without names, works for any brand | CONFIRMED (from live data) | Yak Sports: $963 of $1,900 tied to 22 products, 2 ad sets with their top products. Ids only. |
| V15 | Stock chips on Campaigns and the ad preview are Lucky only | CONFIRMED (from code) | supply.js `prime()` returns nothing without a Supply brand. v2.js:1440 and 795. |
| V16 | Stale crumb map | CONFIRMED (from code) | index.html:3767 vs 5286. |
| V17 | Calendar shows Supply drops with "Open Drops" | CONFIRMED (from code) | profit/calendar.js:761. |

### Wrong, now fixed in place

| # | Claim | What is true |
|---|---|---|
| W1 | "The all-clients stock table has no door" (half-wired) | It cannot be reached at all. `show('stock')` in Agency view switches to one client (index.html:5416, 5818). Dead code. |
| W2 | "No route creates a Supply brand" | A seed does (`POST /api/reseed`, supply worker:104-108, 821). It only works for a store in the engine's hard-coded list, so the conclusion stands. |
| W3 | "ROLE_TABS lists no product pages; unknown what a buyer sees" | `ROLE_TABS` is dead. The role switch `#roleSeg` has no element in the page. Nothing hides Products by role. Recommendation 14 changed. |
| W4 | "Only the Customers page uses products_json" | Four users: Customers, the Store card "What goes in the cart", the Black Friday plan top products, stockads. |
| W5 | "Money > Store 'Products and refunds' is a live placeholder" | It is in `renderStore`, which nothing calls. The live Store page is v2.js and already lists the top 12 products by orders. Recommendation 10 changed. |
| W6 | "I could not see inside the HQ app" | Still true for Lucky HQ's own code. But the repo shows how the two fit: Lucky HQ frames Locus for ad pages only (profit/hq.js). Separately, `hq/` in this repo is "Mobius HQ", a tool launcher, and it still links to the old Supply app as "live". |
| W7 | "No client login would ever see Products" | Lucky HQ logins are client logins pinned to Lucky. The frame hides Products, the server does not. |
| W8 | "restock/ is gone" | The folder is gone. The worker is alive as `mobius-restock` (supply/engine) and is the sign-in gate for all of Supply. |

### Unverified

| # | Claim | Why |
|---|---|---|
| U1 | Lucky's live numbers (17 to order, 16 overdue, order landing Nov 11, $37,427 at risk, 295 dead units, order-by date 2034-09-17) | Not re-read. The full state reply is very large. Treat as the first agent's read. The "nobody runs buying in Locus" conclusion rests on it. |
| U2 | Spend-per-product figures for Lucky, Dartee, Grunk, Bonk, Ice & Gold, Dental Fresh | Not re-pulled. The route and shape are confirmed on Yak. |
| U3 | stockads for VetriPaws, Party Patch, Veterinary Formula, The Golf Sock | Not checked by either pass. |
| U4 | "The team turned sale ads off by hand on Nov 17 and Nov 20" | Comes from Cole's notes, not from code or the Change Log. |
| U5 | What Lucky HQ itself offers for stock and factory orders | Its code is not in this repo. |
| U6 | Whether the Shopify app's scopes are enough for a stock feed | No read_inventory in profit/shopify.app.toml:52. Needs a check against Shopify's docs before the app is approved. |

## Missed

Things in this area the first pass did not list. All from code unless marked.

1. **Supply's AI Buyer has no home in Locus.** `supply/worker/src/buyer.js` plus routes `/api/ask`, `/api/ask/findings`, `/api/ask/finding`, `/api/ask/reports`, `/api/ask/brief`, `/api/ask/playbook`, `/api/ask/apply`, `/api/ask/run`, `/api/ask/briefing`. A per-brand assistant with memory, nightly findings and proposals. Its screen is only in the old app (`supply/buyer-ui.js`). profit/supply.js never calls it. Either retire it (the Locus Strategist has a `stock` view) or say it is gone. Two AI buyers for one brand is confusing.
2. **Supply routes with no Locus screen:** `GET /api/changelog` (who changed what in Supply; only the old app reads it), `POST /api/reseed`, `PUT/DELETE /api/categories` (allowed for clients in the proxy, never called by supply.js), `POST /api/shopify/digest`, `POST /api/shopify/set-type`, `POST /api/shopify/password`. The Supply changelog is a second change log beside the Locus Change Log. A stock or order change made in Locus does not show in the Locus Change Log.
3. **Supply is shaped around golf.** The seed sorts products into Clubs, Apparel, Accessories and guesses groups from words like wedge, putter, hybrid, driver (supply worker:96-112). Size logic talks about loft and hand. Opening it to Dartee belts or Ice & Gold jewellery is not just a switch. This backs the "do not extend Supply to clients" advice.
4. **The Strategist repeats the false Shopify-app promise** (stock.js stockView note). Fix the copy there too when fixing the empty states.
5. **The Strategist can write to Supply.** `/api/supply/*` on the team side is stamped "via the Strategist" (stock.js handleSupplyProxy): orders, designs, factories, rules. Up to 10 designs in one approval. Worth listing with the other Strategist actions.
6. **`/api/drops` answers "stock: true" for Lucky only** (from live data; Dartee answers false). The ad lock can mark a sale sold out by itself when its products hit 0 in Supply (drops.js:201), but only for Lucky. For every other brand the screen says "Stock is not connected for this brand" (buyer.js:869). One more Lucky-only stock tie-in.
7. **A third store view exists:** `?store=<token>` draws "Your store at a glance" for a Shopify app install (index.html:2865, worker `/api/store-view`), with "What sold most" by units (top 8). It is the only place real units per product would show, and no brand can see it because no app is installed.
8. **`/api/studio/products`** (profit worker studio.js:681) returns a brand's product list straight from its storefront. Works today for any brand with a shop set. It is a ready-made source for the Product column of the lean page. Brands with no shop set (Dental Fresh, SpeedIn, VetriPaws, from live data) would be empty.
9. **Hand-set product names** (`productNames:<act>` setting, profit worker.js:1316) have no screen. A wrong or missing title can only be fixed in the database.
10. **Mobius HQ still sends people to the old Supply app.** `hq/index.html:138` links `../supply/` with a "live" chip, and the old app's sign-in bounces through `../hq/?next=/supply/` (supply/gate.js:61). The engine's dashboard link constant still points at tools.go-mobius-digital.com/supply/ (engine worker:36). UNVERIFIED whether any Slack post still uses that link.
11. **The War Room and Black Friday plan have their own product list.** Season plan top 6 products from orders (season.js:333-343) plus "Stock checked" on the hero products, read from Supply in the browser, so it only works for Lucky. Product facts now live in four places: Stock, Store, Customers, the Black Friday plan.
12. **The stock box is switched off in a client's ad preview** (v2.js:795, `!PV_CLIENT`), while the same client may open the whole Stock page. Small inconsistency.
13. **The Agency copy is trapped in the dead table.** The agency sentence ("One line per client: is the stock there for what we advertise...") exists only inside the unreachable table. If the one-line-per-brand exception is built (recommendation 8), reuse that copy.
14. **Supply tables with no Locus screen:** `changelog` (see 2). `categories` is read but cannot be edited in Locus. `type_map` is edited only through "Sort product types into groups". No table is fully orphaned.
15. **Two sign-in systems.** Stock is the only Locus page that calls a different worker straight from the browser with a different session rule (Google only). The account-health proxy (`/api/supply/client`) already serves "a client login or the team", so the team could use it too and the Google-only error would go away. This also removes the hard-coded worker address in supply.js:33.
