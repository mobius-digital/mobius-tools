# Triple Whale cost settings, and one cost model for Locus

Researched 2026-11-25. Nothing built, nothing written to a live system, no data queries run.
This file lives under docs/ and must never be committed (public repo).

Marking: **VERIFIED** = I read that page or that line today. **NOT VERIFIED** = inferred, or the page did not say.

## 1. Answer first

- Triple Whale has four per-order cost types (shipping, product cost, handling, payment fees) plus custom expenses. Locus today copies only the custom expenses (p_expense) and reads the other four as daily totals from Triple Whale.
- Proposal: one model where every per-order cost is a **source** (typed, sheet, or connection) holding dated **rules** or per-order **actuals**, resolved into one daily ledger that the profit math reads. Five additive tables, all p_ prefixed. p_expense stays as it is.
- Precedence: measured per order beats estimated. In practice connection beats sheet beats typed, with three exceptions spelled out in section 5.
- The big dependency: weight, country and per-item rules need order lines from Shopify. Locus has none stored today.

## 2. Pages read (all VERIFIED as read today)

| Page title | URL |
|---|---|
| Input Your Expenses & Track Profitability | https://kb.triplewhale.com/en/articles/6119764-input-your-expenses-track-profitability |
| Add Shipping Costs | https://kb.triplewhale.com/en/articles/8722714-add-shipping-costs |
| Set Your COGs | https://kb.triplewhale.com/en/articles/6953395-set-your-cogs |
| Payment Gateway Costs | https://kb.triplewhale.com/en/articles/9559040-payment-gateway-costs |
| Add Custom Expenses | https://kb.triplewhale.com/en/articles/6338626-add-custom-expenses |
| Allocate Custom Expenses by Country | https://kb.triplewhale.com/en/articles/17765967-allocate-custom-expenses-by-country |
| ShipStation Integration | https://kb.triplewhale.com/en/articles/8592789-shipstation-integration |
| ShipBob Integration | https://kb.triplewhale.com/en/articles/8638050-shipbob-integration |
| Custom Spend Table (developer docs) | https://triplewhale.readme.io/v1.0/docs/custom-spend-table |
| Shipping Table (developer docs) | https://triplewhale.readme.io/v1.0/docs/shipping-table |
| Why Is My COGS in Triple Whale Different From My Shopify COGS? | https://triplewhale.readme.io/v1.0/docs/why-is-my-cogs-in-triple-whale-different-from-my-shopify-cogs |

Seen in the index only, not opened (NOT VERIFIED): "Assigning Custom Expenses to Non-Integrated Channels" (articles/8178312), "Enrich Orders Data" and "Data-In API Use Cases" (developer reference), "Shopify Metafields in Triple Whale" (articles/15851302), the Amazon COGS page.

How the pages were read: the help centre refuses plain fetches (HTTP 403), so each page was opened in the browser pane and its text read. The Triple Whale app itself was not opened, so anything about the Cost Settings screen that the articles do not state is NOT VERIFIED.

## 3. How Triple Whale does it

### 3.1 Shipping cost ("Add Shipping Costs")

| Claim | Status |
|---|---|
| Lives in Settings > Cost Settings. Four methods, plus an API as "Option 5". | VERIFIED |
| Option 1: use Shopify shipping charges as the cost ("if your shipping costs are equal to what your customers are charged"). A switch, no numbers. | VERIFIED |
| Option 2: connect ShipBob or ShipStation; cost per order comes from the platform. | VERIFIED |
| Option 3: CSV with exactly two columns, `order_id` and `shipping_cost`. order_id may be the Shopify order number or the Shopify order id. Columns must not be added or renamed. | VERIFIED |
| Option 4: shipping profiles "based on country/region, weight and shipping method". A profile is Worldwide or one country or region. | VERIFIED |
| Profile rate types: **Fixed Rate** (one rate per order to that region) and **Weight-based tiered rates** (a rate per weight range per order). A "Fulfillment Methods" dropdown adds extra rates for the region. | VERIFIED |
| Dated rates: a clock or calendar icon in the rate field opens "Add a Cost" with the date the change took effect (their example: $5 in January, $6 in February). | VERIFIED |
| With an integration connected you can still add "product-specific, weight-based, or country-specific" costs as estimates. | VERIFIED that the sentence exists; how product-specific shipping is entered is NOT VERIFIED |
| Per item shipping rule (cost times units in the order). | NOT VERIFIED. No page describes it. |
| Shipping as a % of revenue. | NOT VERIFIED. No page offers it; the nearest thing is a variable custom expense. |
| Upload of a rate table (zones by weight) as a sheet. | NOT VERIFIED. The only shipping upload documented is the two-column per-order CSV. Profiles are built by hand. |
| Priority when several are set: 1) imported from Shopify Shipping, ShipStation or ShipBob, 2) cost equal to shipping charged, 3) CSV or API, 4) shipping profiles. | VERIFIED |
| An order whose weight fits no tier gets **no** shipping cost. Their advice: add a tier with a very high maximum. | VERIFIED |
| A new profile takes "a few hours" to recalculate costs and margins. | VERIFIED |
| Uploading a second CSV for the same orders **adds** to the earlier cost, it does not replace it. They recommend avoiding it. | VERIFIED |
| ShipStation: connect with API key and secret; the store name in ShipStation must equal the shop URL; two years of history imported; cost is at order level, not unit level; ShipStation must carry the Shopify order id as External Order ID or nothing matches. | VERIFIED |
| ShipBob: connect by an authorise screen (no keys pasted). | VERIFIED |
| Both: cost is dated by **Label Date** by default; a setting switches it to **Order Date**. | VERIFIED |
| Both: "Estimate Cost of Unfulfilled Orders": flat costs per country or per order, entered under Shipping in Cost Settings, used until the real shipment arrives. | VERIFIED |
| The warehouse Shipping table only holds integration data; manually set shipping costs do not appear there. | VERIFIED |
| Shopify Shipping label cost is pulled automatically. | VERIFIED only as a name in the priority list; no page explains how |

### 3.2 Product cost ("Set Your COGs")

| Claim | Status |
|---|---|
| Cost per item already entered in Shopify or BigCommerce is imported automatically. | VERIFIED |
| Manual: Cost Settings lists every product; type the cost in the Product Cost column; click a product to open its variants and cost each variant. | VERIFIED |
| Bi-Directional COGs: optional switch that writes Triple Whale edits back to Shopify or BigCommerce. Off by default. | VERIFIED |
| History: a time icon on Product Cost (or Handling Fees) opens the "Cost History Timeline"; "Add a Cost" with the date the change took effect. | VERIFIED |
| "Triple Whale saves COGS values over time", so a later change in Shopify does not rewrite earlier orders. | VERIFIED |
| Bulk upload for a Shopify store: none in Triple Whale. The answer given is to bulk edit in Shopify. | VERIFIED |
| CSV upload of product costs exists for WooCommerce stores only (Settings > COGS > Import Product Costs > Download Template > Import). WooCommerce costs do not come in by API. | VERIFIED |
| Refunds: the product cost is taken back on the day of the refund, at the cost the order had when placed. Shopify instead restates the original order day. Third-party return apps can leave restocks unseen. | VERIFIED |
| Amazon product cost is set on a separate page. | VERIFIED that the link exists; content NOT VERIFIED |

### 3.3 Handling fees (inside "Set Your COGs")

| Claim | Status |
|---|---|
| Two forms: a handling fee per product, or "Enable Fixed Handling Fee per Order" with one amount. | VERIFIED |
| A change takes up to 24 hours to reach all order data. | VERIFIED |
| Handling has the same dated history timeline as product cost. | VERIFIED |
| Whether per-product and per-order handling can both apply to one order. | NOT VERIFIED |

### 3.4 Payment gateway fees ("Payment Gateway Costs")

| Claim | Status |
|---|---|
| Entered per gateway in Cost Settings; "typically a flat fee plus a percentage of the order cost". | VERIFIED |
| Shopify Payments processing fees are imported automatically from Shopify. | VERIFIED |
| A gateway line with a non-number value (NaN) makes Net Profit show $0. Documented as a known cause. | VERIFIED (in "Input Your Expenses & Track Profitability") |
| Dated history for gateway rates. | NOT VERIFIED. The page shows no history control; it only says to update when fees change. |

### 3.5 Custom expenses ("Add Custom Expenses", "Custom Spend Table", "Allocate Custom Expenses by Country")

| Claim | Status |
|---|---|
| Two types: Fixed and Variable. Variable picks a base metric and a percent. Example base metrics in the developer docs: Blended Ads, COGS, Orders. | VERIFIED |
| Every expense has an amount and a date range; a fixed amount is spread evenly over the days of its range. | VERIFIED |
| Recurring (fixed only): repeat every N days or months, with an end date or "No End Date". Their example: $1,000 over five days is $200 a day, and recurring repeats that pattern each interval. | VERIFIED |
| Ad spend flag: counts in blended spend; can be tied to a traffic source and or campaign so that source gets a ROAS. | VERIFIED |
| Categories: free text, case-sensitive, optional. | VERIFIED |
| When a fixed cost lands in the day: Daily (default, at midnight), Hourly (1/24 each hour), Smart Distribution (by average sales per hour over 90 days). One setting for the account. | VERIFIED |
| Google Sheets sync for fixed expenses only: one sheet per account; columns ID, Title, Cost, Category, Start Date, End Date, Recurring, interval, frequency, Ad Spend, Source. | VERIFIED |
| Editing or deleting a row in the sheet does **not** edit or delete the expense in Triple Whale; that must be done in Cost Settings. | VERIFIED |
| Sync timing: the article says both "once per day" and "on an hourly basis". | VERIFIED that the page contradicts itself |
| Negative amounts allowed (an ad credit), can be marked as ad spend. | VERIFIED |
| Limit of 5,000 custom expenses per business. | VERIFIED |
| Editing or deleting an expense "will impact past, present, and future data". No version history for custom expenses is described. | VERIFIED |
| Access: an admin can hide Expenses; those users lose Net Profit and Cost Settings. | VERIFIED |
| Country allocation (paid plans): split by each day's revenue share by shipping country (default), or fixed percentages across chosen countries totalling 100%. Not importable from Google Sheets. | VERIFIED |
| Costs can also be attached to single orders through the Data-In API ("Enrich Orders Data", field `custom_expenses`). | VERIFIED that the Custom Spend Table page says so; the API page itself NOT VERIFIED |

### 3.6 How history and backdating work in Triple Whale, in one place

- Product cost, handling, shipping profile rates: dated. You add a cost with the date it took effect, and older orders keep the older cost. VERIFIED.
- Product cost pulled from Shopify: Triple Whale keeps its own record over time. VERIFIED.
- Custom expenses: not versioned. The date range is the history; an edit rewrites every period. VERIFIED.
- Gateway fees: no history shown. NOT VERIFIED either way.
- Recalculation after a change: "a few hours" (shipping profile), "up to 24 hours" (handling). VERIFIED.
- Integration history: two years from ShipStation. VERIFIED. ShipBob depth NOT VERIFIED.

## 4. What Locus has today

All from `profit/worker/src/expenses.js`, `profit/worker/src/worker.js` and `profit/worker/schema.sql`, read today.

| Claim | Status |
|---|---|
| `p_expense` columns: id, act_id, name, category, kind, amount, start_date, end_date, is_ad_spend, notes, created_by, created_name, created_at, updated_by, updated_at, legacy_id. (expenses.js lines 35 to 38) | VERIFIED |
| Kinds: `monthly` (amount each month, spread over that month's days), `once` (one date), `pct_revenue`, `pct_spend`, `per_order`. (lines 73 to 79, math in `dayValue` lines 94 to 103) | VERIFIED |
| Categories: team, software, rent, agency, marketing, other. (lines 65 to 72) | VERIFIED |
| `is_ad_spend` rows are added to each day's spend and MER, aMER and CM are recomputed (`applyAdSpend`, lines 128 to 140). Other rows come off contribution margin to give net profit. | VERIFIED |
| A save replaces the brand's whole list (DELETE then INSERT in one batch, lines 208 to 216). No version history: an edit rewrites the past, same as Triple Whale. Max 60 rows per brand (line 202). | VERIFIED |
| Negative amounts are impossible: `clean` strips everything except digits and the dot (line 168). | VERIFIED |
| Percent kinds are capped at 100 (line 170). | VERIFIED |
| Per-order costs are not stored in Locus. `dayEconomics` reads Triple Whale's daily totals: `totalProductCosts`, `totalShippingCosts`, `totalHandlingFees`, `totalPaymentGatewayCosts` (worker.js lines 491 to 509). | VERIFIED |
| A flat margin override replaces the whole cost chain: `grossProfit = sales * marginPct` (worker.js line 510). | VERIFIED |
| `costSources` reports 30-day totals per cost type plus the cost-health verdict; this is the "Where each cost comes from" list (worker.js lines 741 to 747). | VERIFIED |
| `p_sku_costs` already exists (act_id, sku, title, unit_cost, source shopify or manual, `sku = '*'` as the brand-wide fallback; schema.sql lines 7 to 15) and is read at worker.js line 2764. | VERIFIED |
| Whether `p_sku_costs` feeds any profit figure today. | NOT VERIFIED. I saw one read and did not trace it. |
| Locus stores no order lines, weights or shipping country. `tw_orders` holds order id, customer, date, total and add-to-cart product ids only. | VERIFIED in profit/CLAUDE.md, not re-checked in the database |
| Shopify raw orders older than 60 days need the `read_all_orders` permission. | VERIFIED in profit/CLAUDE.md |
| Briefs and reports do not read `p_expense`. | VERIFIED as stated in the expenses.js header (line 23); the report code was not opened |

## 5. The proposed model

### 5.1 The idea in four lines

1. There are four per-order **cost types**: `product`, `shipping`, `handling`, `fees`. Custom expenses stay in `p_expense`.
2. A brand can have several **sources** per cost type. A source has an **origin**: `typed` (a number someone entered), `sheet` (an uploaded CSV or Excel file), or `connection` (Shopify, ShipStation, ShipBob).
3. A source holds either dated **rules** (how to work a cost out) or per-order **actuals** (what was really billed).
4. A resolver turns all of it into one **daily ledger** row per brand, day and cost type. The profit math reads the ledger. If Locus has no source for a cost type, it falls back to the Triple Whale daily total it uses now, so nothing changes for a brand until someone sets something.

### 5.2 Tables (all new, all additive, no change to any existing table)

```sql
-- One row per way a brand supplies a cost.
CREATE TABLE IF NOT EXISTS p_cost_source (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  act_id      TEXT NOT NULL,
  cost        TEXT NOT NULL,              -- product | shipping | handling | fees
  origin      TEXT NOT NULL,              -- typed | sheet | connection
  provider    TEXT,                       -- shopify | shipstation | shipbob (connection only)
  label       TEXT,                       -- "US rate card 2026", "ShipStation"
  status      TEXT NOT NULL DEFAULT 'on', -- on | off | error
  rank        INTEGER,                    -- NULL = default order; a number = the brand's own order
  date_basis  TEXT DEFAULT 'order',       -- order | label (shipping actuals only)
  upload_id   INTEGER,                    -- the p_cost_upload this source was built from
  last_sync   TEXT, cursor TEXT, error TEXT,
  created_by  TEXT, created_name TEXT, created_at TEXT DEFAULT (datetime('now')),
  updated_by  TEXT, updated_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS p_cost_source_act ON p_cost_source(act_id, cost);

-- One row per rate line. A rate table is many rows sharing one source.
CREATE TABLE IF NOT EXISTS p_cost_rule (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  source_id   INTEGER NOT NULL,
  act_id      TEXT NOT NULL,
  cost        TEXT NOT NULL,
  rule        TEXT NOT NULL,   -- see 5.3
  -- what the line applies to; NULL means "any"
  sku         TEXT, variant_id TEXT, product_id TEXT,
  country     TEXT,            -- ISO code
  zone        TEXT,            -- brand's own zone name, mapped in p_cost_zone
  method      TEXT,            -- shipping method or service
  gateway     TEXT,            -- fees only
  weight_min  REAL, weight_max REAL, weight_unit TEXT,   -- min inclusive, max exclusive
  qty_min     INTEGER, qty_max INTEGER,
  -- the price
  amount      REAL,            -- money part
  pct         REAL,            -- percent part (0 to 100)
  per_extra   REAL,            -- each item or each weight unit after the first
  currency    TEXT,
  -- when it applies
  start_date  TEXT NOT NULL,
  end_date    TEXT,            -- NULL = still current
  replaced_by INTEGER,         -- the rule that took over; rows are closed, never overwritten
  created_by  TEXT, created_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS p_cost_rule_lookup ON p_cost_rule(act_id, cost, start_date);

-- Zone names to countries or regions, so a rate card can say "Zone 5".
CREATE TABLE IF NOT EXISTS p_cost_zone (
  act_id TEXT NOT NULL, zone TEXT NOT NULL, country TEXT NOT NULL, region TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (act_id, zone, country, region)
);

-- Every uploaded file, kept, with how its columns were read.
CREATE TABLE IF NOT EXISTS p_cost_upload (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  act_id      TEXT NOT NULL,
  kind        TEXT NOT NULL,   -- product_cost | shipping_rates | order_costs
  filename    TEXT, file_key TEXT, sha256 TEXT,
  map_json    TEXT,            -- which column meant what
  rows        INTEGER, rows_ok INTEGER, errors_json TEXT,
  start_date  TEXT,            -- the date the sheet's numbers take effect
  status      TEXT NOT NULL DEFAULT 'preview',   -- preview | live | replaced
  replaced_by INTEGER,
  uploaded_by TEXT, uploaded_name TEXT, uploaded_at TEXT DEFAULT (datetime('now'))
);

-- What was really billed for one order. Keyed so a re-send replaces, never adds.
CREATE TABLE IF NOT EXISTS p_cost_actual (
  act_id      TEXT NOT NULL,
  cost        TEXT NOT NULL,
  source_id   INTEGER NOT NULL,
  order_id    TEXT NOT NULL,
  part        TEXT NOT NULL DEFAULT '',   -- shipment id, so a split order has several rows
  amount      REAL NOT NULL, currency TEXT,
  order_date  TEXT, label_date TEXT,
  country     TEXT, weight REAL, items INTEGER,
  voided      INTEGER NOT NULL DEFAULT 0,
  updated_at  TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (act_id, cost, source_id, order_id, part)
);
CREATE INDEX IF NOT EXISTS p_cost_actual_day ON p_cost_actual(act_id, cost, order_date);

-- The resolved answer. One row per brand, day, cost type. This is what profit reads.
CREATE TABLE IF NOT EXISTS p_cost_day (
  act_id      TEXT NOT NULL,
  date        TEXT NOT NULL,
  cost        TEXT NOT NULL,
  amount      REAL NOT NULL,
  orders      INTEGER,          -- orders that day
  covered     INTEGER,          -- orders that got a cost
  actual_amt  REAL,             -- part of amount that was measured
  est_amt     REAL,             -- part that was estimated from a rule
  by_source   TEXT,             -- JSON {source_id: amount}
  computed_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (act_id, date, cost)
);
```

Notes on the tables:

- `p_sku_costs` already holds per-SKU cost with a source. It has no dates. Leave it alone; product cost rules go in `p_cost_rule` (rule `unit_cost`), and a one-time copy can seed them. NOT VERIFIED whether anything depends on `p_sku_costs` today, so do not drop or alter it.
- Connection secrets (ShipStation key and secret, ShipBob token) are **not** in these tables. They belong wherever Locus already keeps connection tokens. How that is done today was not read: NOT VERIFIED.
- `p_expense` is unchanged. Three small gaps against Triple Whale are listed in section 7 as separate, optional work.

### 5.3 Rule types

One column, `rule`, says how the line prices an order. The same set serves shipping, handling and fees; product cost uses two of them.

| rule | Meaning | Fields used | Needs order lines? |
|---|---|---|---|
| `per_order` | A flat amount on every order | amount | No. Day orders times amount. |
| `per_item` | An amount per unit sold; optional first item and each extra | amount, per_extra | Yes (units per order) |
| `pct_revenue` | A percent of the order's revenue | pct | No. Day revenue times percent. |
| `weight_tier` | A rate for a weight range | weight_min, weight_max, amount, per_extra | Yes (order weight) |
| `zone` | A rate by destination | country or zone, amount | Yes (shipping country) |
| `table` | A full rate card: zone by weight by method. It is simply many `zone` plus `weight_tier` lines under one source, matched on all the fields that are filled in. | country or zone, method, weight range, amount | Yes |
| `charged` | Cost equals the shipping the customer paid (Triple Whale's Option 1) | none | No. Uses the day's shipping revenue. |
| `unit_cost` | Product cost per unit for a SKU or variant; `sku = '*'` is the brand-wide fallback | sku or variant_id, amount | Yes (line items) |
| `pct_plus_fixed` | Payment fee: percent of the order plus a fixed amount, per gateway | gateway, pct, amount | Gateway per order if more than one gateway; otherwise no |

Matching inside one source: the line with the most filled-in fields wins (SKU beats product beats `*`; country plus weight beats country alone beats worldwide). Among equals, the latest `start_date` on or before the order date wins.

**Two grades of answer.** Rules marked "No" can be computed today from the daily totals Locus already has (orders, revenue, shipping revenue). Rules marked "Yes" need each order's lines, weight and country, which Locus does not store. Those need Shopify orders through the Mobius Shopify app, and history past 60 days needs `read_all_orders`. Until then a "Yes" rule can be saved but the page must say plainly that it is not being applied yet. Do not approximate it silently.

### 5.4 The three ways in

**Typed.** One number and a rule type per cost type, with a start date. "Shipping costs us $6.50 an order." This is a `typed` source with one rule. It is the floor every brand can reach in a minute.

**Sheet.** Three sheet kinds, each landing in the same tables:

| Sheet kind | Columns we look for | Becomes |
|---|---|---|
| `product_cost` | SKU or variant id, cost; optional title, handling, start date | one `unit_cost` rule per row (and a `per_item` handling rule if that column exists) |
| `shipping_rates` | country or zone, weight from, weight to, rate; optional method, each extra | `zone` / `weight_tier` / `table` rules |
| `order_costs` | order number or id, cost; optional cost type | `p_cost_actual` rows (these are measured, not estimated) |

Flow: upload, Locus guesses the columns and shows a preview (rows read, rows refused and why, how many of the last 30 days' SKUs or orders the sheet covers), the person confirms, the sheet goes live from its start date. A newer sheet of the same kind **replaces** the older one from its start date; the older file and its rules are kept, closed, not deleted. Excel and CSV both accepted.

**Connection.**

| Provider | Gives | Lands in |
|---|---|---|
| Shopify | cost per item per variant | `unit_cost` rules, dated the day the value was first seen or changed |
| Shopify | label cost for labels bought in Shopify; Shopify Payments fee per transaction | `p_cost_actual` |
| ShipStation | billed cost per shipment | `p_cost_actual` (part = shipment id) |
| ShipBob | billed cost per shipment | `p_cost_actual` |

Which Shopify permissions the label cost and the payment fee need, and whether the app has them, is NOT VERIFIED. An existing note in docs says label cost needs a new app permission and a re-review.

### 5.5 Precedence

**The rule: for each order and each cost type, a cost that was measured for that order beats a cost worked out from a rule. Inside each group, connection beats sheet beats typed.**

So the full order, top wins:

1. A person's pinned correction for that order or day (rare; always carries a note and a name).
2. Actual from a connection (ShipStation, ShipBob, Shopify label, Shopify Payments fee).
3. Actual from a sheet (`order_costs`).
4. Rule from a connection (Shopify cost per item).
5. Rule from a sheet (rate card, product cost sheet).
6. Rule that was typed.
7. Triple Whale's daily total, only when Locus has no source at all for that cost type on that day.

Why connection beats sheet beats typed:

- A connection is the bill itself, per order, and it keeps itself current. A sheet is someone's copy of the bill at one moment. A typed number is an average someone remembered. Each step down is further from what was paid and goes stale faster.
- It is the same direction Triple Whale chose (integrations first, profiles last), so a brand moving over sees no surprise. VERIFIED from their priority list.
- It degrades well: an order the connection has not billed yet falls to the rate card, and one the rate card cannot match falls to the typed number. Nothing is left at zero without saying so.

Three exceptions, on purpose:

- **A blank or zero from a connection never wins.** If Shopify has no cost per item for a SKU, that SKU falls through to the sheet, then to typed. Otherwise an empty Shopify field would wipe out a good sheet.
- **A brand can flip the order for one cost type** (`p_cost_source.rank`). The real case: Shopify's cost per item is filled in but wrong, and the brand's sheet is the truth. One switch, "my sheet wins for product cost", shown on the page.
- **`charged` (cost equals what the customer paid) is a typed rule, so it ranks last among rules**, where Triple Whale ranks it second, above sheets. A brand that uploaded a rate card clearly does not believe cost equals charge. Locus still reports the figure without judging it, as the existing rule in profit/CLAUDE.md requires.

Never add two sources together for the same order and cost type. One wins. (Handling per product plus handling per order is one source with two rules, and those do add.)

The flat margin override still beats everything, as it does now. When it is set, the page must say the cost chain is shown for reference and is not what profit uses.

### 5.6 Effective dates and backdating

- Every rule has `start_date` and an optional `end_date`. A rule covers start through end, both included, matching `p_expense`.
- A rule is picked by the **order date**, so cost sits on the same day as the revenue it belongs to.
- Shipping actuals carry both an order date and a label date. Default is order date, because Locus revenue is by order day. Triple Whale defaults to label date (VERIFIED); a brand comparing the two will see shipping shifted by a day or two unless `date_basis` is set to `label`.
- **Changing a rate never overwrites.** The old rule gets an `end_date` and `replaced_by`; the new one starts the next day. So "what did we think shipping cost in March" always has an answer.
- **Backdating is allowed and explicit.** Saving a rule with a past start date shows, before it is saved, how many days and how much money will change, then recomputes `p_cost_day` from that date forward.
- **Sent reports do not move.** They are frozen snapshots already. A live page for a past period shows the new figure with a small "costs changed on <date>" note.
- **Refunds:** follow Triple Whale so the two tools agree: product cost comes back on the refund day at the cost the order originally had. VERIFIED that this is their behaviour. That needs refund lines, so it waits on Shopify order data.
- **How far back:** day-grade rules can be recomputed as far back as `tw_daily` goes. Order-grade rules only as far back as stored orders go.

### 5.7 What the page shows per cost type

One line each for product, shipping, handling and fees: the amount for the period, where it came from ("ShipStation 82%, rate card 15%, typed 3%"), how much is measured against estimated, and **how many orders got no cost**. The last number is the only one treated as a problem, in line with the existing rule to flag what is missing and never what is merely surprising.

## 6. Where Locus would beat Triple Whale

Every Triple Whale half of these is VERIFIED from the pages above unless marked. The Locus half is a proposal; none of it is built.

| # | Triple Whale | Locus proposal |
|---|---|---|
| 1 | No product cost upload for Shopify stores (CSV is WooCommerce only; Shopify users are told to bulk edit in Shopify). | Upload a product cost sheet for any store, with a preview and a coverage count. |
| 2 | No rate card upload. Shipping profiles are built by hand, one region at a time. | Upload the carrier's or the warehouse's rate table as it is. |
| 3 | Re-uploading a shipping CSV for the same orders adds the costs together. | Keyed by order: a re-send replaces. Safe to upload twice. |
| 4 | An order whose weight fits no tier silently gets no shipping cost. | Falls through to the next source, and uncovered orders are counted on the page. |
| 5 | Editing a custom expense rewrites past, present and future; sheet edits and deletes do not reach Triple Whale at all. | Rate changes close the old row and keep it. A new sheet replaces the old one cleanly. |
| 6 | Priority is fixed. | Same default direction, plus one switch per cost type, and blanks never win. |
| 7 | "Cost equals shipping charged" outranks an uploaded CSV. | It ranks last among rules. |
| 8 | Shipping rules documented: fixed per order and weight tiers by region. Per item and % of revenue not documented (NOT VERIFIED that they are absent in the app). | Per order, per item, % of revenue, weight tier, country or zone, full table. |
| 9 | Gateway fee history not documented (NOT VERIFIED); a bad value can zero out Net Profit. | Dated fee rules like every other rule; a non-number is refused at save (the `clean` pattern in expenses.js already does this for expenses). |
| 10 | Recalculation takes "a few hours" to "24 hours". | Day-grade rules recompute at save. Order-grade speed is unknown until built: NOT VERIFIED. |
| 11 | One business at a time. | One agency view across brands: who has costs missing, who is on estimates. |
| 12 | Shows a total. | Shows the source split and measured against estimated for every figure. |

Where Triple Whale stays ahead, to be straight about it: hourly and smart distribution of fixed costs, country allocation of expenses, custom ad spend tied to a campaign or source for per-source ROAS, writing product cost back to Shopify, two years of ShipStation history on connect, Amazon product cost, and order lines for every store already in hand. Locus has none of these today.

## 7. Small gaps in p_expense against Triple Whale (separate, optional)

Not part of the model above; listed so they are not lost.

- No negative amounts (an ad credit cannot be entered). VERIFIED at expenses.js line 168.
- No "every N days or months" recurrence; `monthly` only. VERIFIED.
- No % of product cost base. Triple Whale lists COGS as a base metric. VERIFIED both sides.
- A save replaces the whole list and keeps no history. VERIFIED.
- 60 rows per brand against Triple Whale's 5,000. VERIFIED both sides.
- Categories are a fixed list of six; Triple Whale's are free text. VERIFIED both sides.

## 8. Build order suggested (after Black Friday; nothing frozen is touched)

1. Tables plus typed rules for the four day-grade rule types (`per_order`, `pct_revenue`, `charged`, `pct_plus_fixed` with one gateway), the `p_cost_day` ledger, and the fallback to Triple Whale. This alone serves a brand with no Triple Whale.
2. Product cost sheet and Shopify cost per item (needs order lines).
3. ShipStation, then ShipBob, as actuals. Order decided by who ships for which brand.
4. Rate card sheet with zones and weight tiers.

The files named as frozen (desk.js, buyer.js, season.js, standing.js, standingimg.js, buyerlist.js, metawrite.js) are not involved in any of this. The change point is `dayEconomics` in worker.js, which today takes the four cost figures from Triple Whale.

## 9. Open questions for the owner

1. Who ships for each brand (own warehouse, ShipStation, ShipBob, another 3PL, Shopify labels)? That decides which connection is built first.
2. For product cost, should the default be "Shopify beats the sheet" (as proposed) or "the sheet beats Shopify"? Brands whose Shopify costs are known to be wrong would want the second.
3. Shipping date: put shipping cost on the order day (proposed, matches Locus revenue) or on the label day (Triple Whale's default, matches their screens)?
4. When Locus has its own cost for a brand that also has Triple Whale, does Locus win from a chosen start date, or do we show both side by side for a month first?
5. May a client edit per-order costs on its own brand, as it can edit custom expenses today, or is that team only?
6. Is it worth asking Shopify for `read_all_orders` and the label cost permission now, given each needs approval time and the app is still in review?
7. Should the brand-wide flat margin override stay as the top-level switch once real costs exist, or be retired per brand as each one's costs are set?
8. Do we want the Triple Whale extras in section 6's last paragraph (country allocation, per-source custom ad spend), or leave them out on the simplicity rule?
