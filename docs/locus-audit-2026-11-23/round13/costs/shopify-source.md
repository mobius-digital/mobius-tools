# Can Shopify alone replace Triple Whale for store money?

Researched 2026-11-25. Every claim is tagged VERIFIED (the line or the page was read today) or NOT VERIFIED.
This file lives under docs/ and must never be committed (public repo).

## Short answer

- Shopify can replace Triple Whale for every STORE-LEVEL money number: orders, revenue, discounts, refunds, taxes, shipping charged, product cost, Shopify Payments fees, new vs returning. Most of it is reachable with the scopes the app already has, through ShopifyQL (`read_reports`). No scope change is needed for the first wave.
- Shopify cannot replace Triple Whale for: per-ad attribution (the Triple Whale pixel), blended ad spend, real shipping cost when labels are bought outside Shopify, 3PL pick and pack fees, fees of non Shopify Payments gateways, and sales made off Shopify (Amazon, wholesale paid elsewhere).
- Real shipping cost is the weak spot. The Admin GraphQL objects carry no label cost. ShopifyQL has a `shipping_labels` dataset with `shipping_label_costs`, but which labels it covers is not stated. For ShipStation, ShipBob and Shippo the cost comes from their own APIs.
- The biggest unknown is not a scope, it is protected customer data: Shopify's page for `shopifyqlQuery` lists a Level 2 protected customer data requirement. If the app has not been granted that, ShopifyQL may be refused or redacted on a client store. Check this before building anything.

## 1. What the repo has today

| Fact | Where | Status |
|---|---|---|
| Required scopes: `read_orders,read_customers,read_products,read_reports,read_inventory,read_returns` | `profit/shopify.app.toml` line 67; `profit/worker/src/worker.js` line 246 (`SHOPIFY_SCOPES`) | VERIFIED |
| Optional scopes: `write_products`, `write_discounts` | `profit/shopify.app.toml` line 74 | VERIFIED |
| `read_all_orders` is NOT declared; the file says it is a separate request in the Dev Dashboard (Settings > Access requests) | `profit/shopify.app.toml` lines 65 to 66 | VERIFIED |
| API version pinned to `2026-07` (webhooks and worker) | toml line 32; worker.js line 251 | VERIFIED |
| Webhooks subscribed: `app/uninstalled`, `app/scopes_update`, and the 3 compliance topics. No `orders/create`, no `refunds/create`, no `bulk_operations/finish` | toml lines 35 to 54 | VERIFIED |
| Managed install, embedded app, expiring offline tokens via `shopToken()` | toml lines 26, 82; worker.js lines 237 to 238 | VERIFIED |
| ShopifyQL helper `shopifyql()` exists and checks `parseErrors` and null `tableData` | worker.js lines 1040 to 1059 | VERIFIED |
| The only ShopifyQL in use: `FROM customers SHOW new_customer_records, total_amount_spent, total_number_of_orders GROUP BY month` and the same filtered to `customer_number_of_orders > 1`, written to `p_cohorts` | worker.js lines 1085 to 1091 | VERIFIED |
| The only raw order read: `orders(first: 50)` with `createdAt`, `currentTotalPriceSet`, `customer { numberOfOrders }`, `lineItems { title quantity }`, 20 pages max, last 30 days (store report) | worker.js lines 302 to 312 | VERIFIED |
| Embedded app report: same shape, 10 pages of 50, 7/30/90 days, plus `products(first: 25)` with `totalInventory` and price | `profit/worker/src/shopifyapp.js` lines 59 to 60, 76, 87 | VERIFIED |
| NOT pulled anywhere: `unitCost`, order transactions or fees, refunds, discounts, taxes, shipping lines, `FROM sales`, bulk operations, Shopify Payments balance transactions | grep of `profit/worker/src` for these terms returned only the lines above | VERIFIED |
| `read_inventory` and `read_returns` were added 2026-11-24 but no code reads cost or returns yet | toml lines 63 to 64; grep above | VERIFIED |
| Revenue definition in Locus: Shopify Total Sales minus sales tax | `profit/CLAUDE.md` "REVENUE HAS ONE DEFINITION" | VERIFIED |
| Whether any client store has the app installed today (`p_shopify` rows) | `profit/CLAUDE.md` says the table was empty on 2026-10-05; live state not checked | NOT VERIFIED |

## 2. Number by number

"Scope change" means a change to `scopes` in the toml. "In hand" means the app already declares it.

| Number | Best source | Field or metric | Scope | Scope change? | Status |
|---|---|---|---|---|---|
| Orders (count) | ShopifyQL `FROM sales` | `orders`, `orders_first_time`, `orders_returning` | `read_reports` (in hand) | No | Metric names VERIFIED on the schema page. Not run against a store: NOT VERIFIED live |
| Revenue | ShopifyQL `FROM sales` | `total_sales` minus `taxes` = the Locus definition. Also `gross_sales`, `net_sales` | `read_reports` | No | VERIFIED on the page. `total_sales` "including taxes, shipping, duties, and fees" |
| Discounts | ShopifyQL `FROM sales` | `discounts`, `line_item_discounts`, `order_level_discounts`, `shipping_charge_discounts` | `read_reports` | No | VERIFIED on the page |
| Discounts per order | Admin GraphQL `Order` | `totalDiscountsSet`, `currentTotalDiscountsSet` | `read_orders` (in hand) | No | VERIFIED on the page |
| Refunds and returns | ShopifyQL `FROM sales` | `sales_reversals`, `net_sales_reversals`, `shipping_reversals`, `tax_reversals`, `total_sales_reversals`. The old `returns`, `net_returns` names are deprecated since 2026-10 | `read_reports` | No | VERIFIED on the page. Which names are valid on the pinned 2026-07 version: NOT VERIFIED |
| Refunds per order | Admin GraphQL `Order` | `refunds`, `totalRefundedSet`, `totalRefundedShippingSet`, `netPaymentSet` | `read_orders` (in hand) | No | VERIFIED on the page |
| Taxes | ShopifyQL `FROM sales` | `taxes`, `shipping_charge_taxes`, `tax_reversals`, `duties` | `read_reports` | No | VERIFIED on the page |
| Taxes per order | Admin GraphQL `Order` | `totalTaxSet`, `currentTotalTaxSet` | `read_orders` | No | VERIFIED on the page |
| Shipping charged to customers | ShopifyQL `FROM sales` | `shipping_charges` (after shipping discounts, before shipping tax), `gross_shipping_charges`, `total_shipping_charges` | `read_reports` | No | VERIFIED on the page |
| Shipping charged per order | Admin GraphQL `Order` | `totalShippingPriceSet`, `currentShippingPriceSet`, `shippingLines` | `read_orders` | No | VERIFIED on the page |
| Product cost, current, per item | Admin GraphQL `InventoryItem` | `unitCost` (MoneyV2, nullable, shop currency) | `read_inventory` or `read_products` (both in hand) | No | VERIFIED on the page. The page also says the user needs the "View product costs" permission once granular product permissions are on. How that applies to an app's offline token: NOT VERIFIED |
| Product cost of what sold (COGS) | ShopifyQL `FROM sales` | `cost_of_goods_sold`, `gross_profit`, `gross_margin`, `net_sales_with_cost_recorded`, `net_sales_without_cost_recorded` | `read_reports` | No | VERIFIED on the page. Whether COGS uses the cost at the time of sale or today's cost: NOT VERIFIED |
| Payment fees, Shopify Payments, totals | ShopifyQL `FROM fees` | `shopify_payments_processing_fees`, `foreign_exchange_fees`, `managed_markets_fees`, `international_fees`; dimension `order_id` | `read_reports` | No | VERIFIED on the page |
| Payment fees per order | Admin GraphQL `OrderTransaction.fees` > `TransactionFee` | `amount`, `flatFee`, `rate`, `rateName`, `taxAmount`, `type` | `read_orders` (in hand) | No | VERIFIED on both pages. "Only present for Shopify Payments transactions" |
| Payment fees from the payout ledger | Admin GraphQL `ShopifyPaymentsAccount.balanceTransactions` > `ShopifyPaymentsBalanceTransaction` | `amount`, `fee`, `net`, `type`, `associatedOrder`, `sourceOrderTransactionId` | Account object: `read_shopify_payments` (Shopify approval required) or `read_shopify_payments_accounts`. Balance transactions are listed under `read_shopify_payments_payouts` on the scopes page | YES, a new scope | VERIFIED on the pages. Not needed if the two rows above are enough |
| Real shipping cost (labels bought in Shopify) | ShopifyQL `FROM shipping_labels` | `shipping_label_costs`, `average_shipping_label_cost`, `shipping_labels`; dimensions `order_id`, `order_name`, `shipping_carrier`, `shipping_service` | `read_reports` per the `shopifyqlQuery` page; the schema page itself names no scope | No | Dataset and metrics VERIFIED on the page. Which labels are covered (Shopify Shipping only, or also third party): NOT VERIFIED, the page does not say. Not run live: NOT VERIFIED |
| Real shipping cost, blended per order | ShopifyQL `FROM profitability` | `average_store_shipping_costs` ("including label costs and label adjustments"), `average_shipping_label_adjustment_costs`, `average_store_costs_before_returns` | `read_reports` | No | VERIFIED on the page. Averages only, no product dimension |
| New vs returning customers | ShopifyQL `FROM sales` | metrics `new_customers`, `returning_customers`, `total_sales_first_time`, `total_sales_returning`, `orders_first_time`, `orders_returning`; dimension `new_or_returning_customer` | `read_reports` | No | VERIFIED on the page |
| New vs returning per order | Admin GraphQL `Order.customer.numberOfOrders` | already used in worker.js line 318 | `read_orders` + `read_customers` | No | VERIFIED in code. It is the customer's count TODAY, not at the time of the order, so an old first order by a now repeat buyer reads as returning |
| Orders older than 60 days, raw | Admin GraphQL `Order` | all fields | `read_all_orders` on top of `read_orders` | YES, and a Shopify approval | VERIFIED: "Only the last 60 days' worth of orders from a store are accessible from the Order object by default" |

### What stays impossible from Shopify alone

| Gap | Why | Status |
|---|---|---|
| Label cost on the Admin GraphQL objects | `ShippingLabel` fields are `cancellable`, `id`, `location`, `printed`, `shippingDocuments`, `trackingInfo`: no cost. `Fulfillment` has no cost field either | VERIFIED on both pages |
| Label cost in the Shopify Payments ledger | The enum has `SHIPPING_LABEL`, `SHIPPING_LABEL_ADJUSTMENT` and four more, but every description says "Managed Markets" shipment. Normal Shopify Shipping labels are billed on the Shopify bill, not there | Enum VERIFIED. "billed on the Shopify bill": NOT VERIFIED |
| Labels bought in ShipStation, Shippo, a 3PL or directly with a carrier | Shopify never sees the purchase | NOT VERIFIED from a Shopify page (no page states it); consistent with the object pages above. Shopify community threads ask for per-order label cost on the API and report it missing: https://community.shopify.com/t/feature-request-expose-shipping-label-purchase-cost-per-order-in-admin-graphql-api/658706 (search result, thread not opened: NOT VERIFIED) |
| 3PL pick, pack, storage, packaging | Not Shopify data | NOT VERIFIED (no page; by nature of the data) |
| Fees of gateways that are not Shopify Payments (PayPal direct, Amazon Pay, Afterpay direct) | `OrderTransaction.fees` is "Only present for Shopify Payments transactions"; the ShopifyQL `fees` metrics are Shopify Payments, FX and Managed Markets only | VERIFIED on the pages |
| Cost of an item when the merchant never typed a cost | `unitCost` is nullable. ShopifyQL exposes `net_sales_without_cost_recorded` so the gap can be sized | VERIFIED |
| Historical cost per item (what it cost on the sale date) from `unitCost` | `unitCost` is one current value | VERIFIED field shape; no cost history field was looked for beyond this page: NOT VERIFIED |
| Per-ad attribution, blended ad spend, first click, TW pixel journeys | Not Shopify data. ShopifyQL has UTM and last click dimensions, which is Shopify's own attribution, not Triple Whale's. Standing rule: attribution stays Triple Whale | Dimensions VERIFIED on the `shipping_labels` page list; the rule is ours |
| Sales off Shopify (Amazon, wholesale paid outside) | Not in the store | By nature; NOT VERIFIED from a page |

## 3. Shopify platform facts

| Topic | Fact | Source | Status |
|---|---|---|---|
| `shopifyqlQuery` scope | "Requires `read_reports` access scope." | https://shopify.dev/docs/api/admin-graphql/latest/queries/shopifyqlQuery | VERIFIED |
| `shopifyqlQuery` protected data | The same page lists "Level 2 access to Customer data including name, address, phone, and email fields." | same | VERIFIED that the page says it. Whether aggregate queries with no customer fields are refused without Level 2: NOT VERIFIED |
| ShopifyQL datasets | sales, discounts, returns, sales_taxes, subscriptions, fulfillments, profitability, shipping_labels, customers, chargebacks, fees, gift_cards, payment_attempts, payments, payouts, inventory (5), marketing (5), sessions (11) | https://shopify.dev/docs/api/shopifyql/latest/schemas | VERIFIED |
| ShopifyQL not bound by the 60 day order window | Only our own cohort test says so (`profit/CLAUDE.md`, run 2026-08-24, 3 years back) | repo | VERIFIED in the repo note; no Shopify page read on it: NOT VERIFIED |
| `read_all_orders` | "Doesn't grant access on its own." Partner organization apps must "request Shopify approval before declaring the scope": Dev Dashboard, Access requests, "Next to Read all orders, click Request access." | https://shopify.dev/docs/api/usage/access-scopes | VERIFIED |
| Scopes needing Shopify approval | `read_shopify_payments`; the three fulfillment order read scopes; `read_all_orders` for Partner apps. No approval label on `read_reports`, `read_inventory`, `read_shopify_payments_payouts`, `read_shopify_payments_accounts`, `read_shipping`, `read_fulfillments` | same page | VERIFIED (as summarised from the page table) |
| Fulfillment data | `Fulfillment`: status, `trackingInfo`, `service`, `location`, `fulfillmentLineItems`, `fulfillmentOrders`, dates. Readable with `read_orders`. No cost | https://shopify.dev/docs/api/admin-graphql/latest/objects/Fulfillment | VERIFIED |
| Bulk operations | `bulkOperationRunQuery`, JSONL result, URL expires after one week, 10 day run limit, max 5 connections and 2 nesting levels, up to 5 bulk queries per shop at once from API 2026-01, execution does not count against rate limits, finish webhook `bulk_operations/finish`. Dev Dashboard apps must enable bulk queries first (granted at once, lapses after 31 idle days) | https://shopify.dev/docs/api/usage/bulk-operations/queries | VERIFIED |
| Rate limits | Standard 100 points per second, Advanced 200, Plus 1,000, enterprise 2,000. "A single query may not exceed a cost of 1,000 points, regardless of plan limits." | https://shopify.dev/docs/apps/build/apis/graphql-admin/rate-limits | VERIFIED |
| Other limits | Pagination caps at 25,000 objects; input arrays max 250 | https://shopify.dev/docs/api/usage/limits | VERIFIED |
| Webhook `orders/create` | Needs `read_orders`; payload carries customer email and addresses, so protected customer data applies | https://shopify.dev/docs/api/webhooks/latest | Payload contents VERIFIED (sample payloads seen). The scope line for the topic was not reached on the page: NOT VERIFIED |
| Adding a required scope | "Merchants are prompted to approve the updated access scopes when they open your app." `app/scopes_update` fires when they approve. Until then the store keeps the old grant | https://shopify.dev/docs/apps/build/authentication-authorization/manage-access-scopes | VERIFIED |
| Adding an optional scope | Nothing changes for a store until the app asks and the merchant grants | same | VERIFIED |
| Scope review | Since 2025-02-01 Shopify checks scopes on every submitted app: "Apps that have unnecessary scopes, or are using scopes for non-approved use cases will have these scopes removed." | https://shopify.dev/changelog/apps-will-be-reviewed-for-necessary-scopes | VERIFIED |
| Protected customer data | Requested in Dev Dashboard, Settings > Access requests > Protected customer data. Public apps must then "Submit your app for review". Orders, refunds, transactions and order webhooks are covered | https://shopify.dev/docs/apps/launch/protected-customer-data | VERIFIED |

### Does a scope change force re-review? (app submitted Nov 15, waiting)

- No Shopify page read today says that adding a scope to an app that is in review, or already approved, restarts review. NOT VERIFIED either way.
- What is VERIFIED: scopes are part of what the reviewer checks (changelog above); the requirements checklist says apps "that no longer reflect the original core functionality" must be resubmitted (https://shopify.dev/docs/apps/launch/app-requirements-checklist); a protected customer data request on a public app ends with "Submit your app for review".
- Practical reading: every scope the reviewer has not seen is a new thing to justify, and the two scopes added Nov 24 (`read_inventory`, `read_returns`) currently have no code using them. An unused scope is exactly what the scope check removes.
- So: change NO scope while the review is open. Everything in wave 1 and 2 below needs none.

| Change | Toml scope change | Shopify approval | Re-review risk |
|---|---|---|---|
| ShopifyQL `FROM sales`, `fees`, `shipping_labels`, `profitability` | No | No | None from scopes. Depends on protected customer data level (open question 1) |
| `InventoryItem.unitCost` | No (`read_inventory` in hand) | No | None. It also gives the Nov 24 scope a visible use |
| `Order` money fields, `refunds`, `transactions.fees`, last 60 days | No | No | None |
| `orders/create`, `refunds/create` webhooks | No scope; toml webhook block changes and needs `shopify app deploy` | No | Low, but a deploy during review changes what the reviewer tests: wait |
| Raw orders older than 60 days | Yes, `read_all_orders` | Yes, access request first | Real. Do after approval |
| Payout ledger (`balanceTransactions`) | Yes, `read_shopify_payments_payouts` plus an account scope | `read_shopify_payments` needs approval; the `_accounts` alternative has no approval label | Real. Do after approval, and only if `OrderTransaction.fees` proves short |

## 4. Shipping tools: is the actual label cost exposed?

| Tool | Exposed? | How | Auth | Join to the Shopify order | Status |
|---|---|---|---|---|---|
| ShipStation API v1 | Yes | `GET https://ssapi.shipstation.com/shipments` returns `shipmentCost`, `insuranceCost`, `orderId`, `orderNumber`. "Only valid shipments with labels generated in ShipStation will be returned" | Basic HTTP auth, API Key as user and API Secret as password. 40 requests per minute per key pair | `orderNumber` (the store's order number) | VERIFIED: https://www.shipstation.com/docs/api/shipments/list/ and https://www.shipstation.com/docs/api/requirements/ (fields seen in the sample response, no formal schema on the page) |
| ShipStation API v2 | Yes | `GET /v2/labels`: `shipment_cost` ("The cost of shipping, delivery confirmation, and other carrier charges", excludes insurance), `insurance_cost`, `shipment_id`, `external_order_id` | API key ("Security: api_keys"). Header name not shown on the page: NOT VERIFIED | `external_order_id` ("ID that the Order Source assigned") | VERIFIED: https://docs.shipstation.com/openapi/labels/list_labels |
| ShipBob | Yes, as billing transactions, not one field on the order | `POST https://api.shipbob.com/2026-07/transactions:query` with `reference_ids` and `reference_types` (`Shipment`, `Return`, `WRO`, `URO`); each item has `amount`, `transaction_fee`, `transaction_type`, `reference_id`, `reference_type`, `charge_date`, `invoiced_status`. Sum the rows of one shipment. This includes pick and pack fees, which Shopify can never give | Bearer token (Personal Access Token or OAuth2). A `billing_read` scope was named in a search result only: NOT VERIFIED | Shipment id from ShipBob's order and shipment endpoints, which carry the store order reference: that mapping was NOT VERIFIED today | Endpoint and fields VERIFIED: https://developer.shipbob.com/api/billing/search-transactions.md |
| Shippo | Yes | `GET https://api.goshippo.com/transactions/` lists labels; each transaction has `rate`, which is either a rate id or a rate object with `amount` and `currency`, plus `tracking_number`, `status`, `metadata` | `Authorization: ShippoToken <API_TOKEN>` | Weak: the transaction has no order field. Join on `tracking_number` against Shopify `Fulfillment.trackingInfo`, or on `metadata` if the merchant fills it. Shippo's Orders API as a join: NOT VERIFIED | VERIFIED: https://docs.goshippo.com/api-reference/transactions/list-all-shipping-labels.md. That `rate.amount` is the final billed cost after carrier adjustments: NOT VERIFIED |

Each of these needs a credential per client, pasted by the client or the owner, never by Claude. None is built in the repo: a case-insensitive grep of `profit/worker/src` for shipstation, shipbob and shippo returned 0 matches (VERIFIED). The account-health worker was not searched (NOT VERIFIED).

## 5. Migration order, least risk first

Rule for all waves: run Shopify beside Triple Whale and compare day by day before any screen switches. Triple Whale stays the source for attribution and ad spend in every wave.

1. Wave 0, before any code: confirm ShopifyQL answers on one connected store with the app's own token for `FROM sales SHOW total_sales, taxes, shipping_charges, discounts, orders GROUP BY day SINCE -30d`. Read only, no scope change, uses the existing `shopifyql()` helper. This settles the protected customer data question and the 2026-07 metric names. Nothing ships until this passes.
2. Wave 1, revenue line (no scope change): orders, gross sales, discounts, reversals, shipping charged, taxes, total sales from `FROM sales`, per day, into a new `p_` table. Reconcile `total_sales - taxes` against the Triple Whale based figure the app shows today; the repo already measured them 0.03% apart for one store in July 2026. Lowest risk because Shopify is the origin of these numbers and Triple Whale's field names were the source of a past 4 to 13% error.
3. Wave 2, new vs returning (no scope change): `orders_first_time`, `orders_returning`, `total_sales_first_time`, `total_sales_returning`. This removes the "rebase the split onto the revenue line" workaround, since both sides come from one dataset. Check the definition against Triple Whale's new customer count before switching aMER and CAC, because email and SMS first orders and $0 sample orders are handled by our own rules today.
4. Wave 3, product cost (no scope change): `cost_of_goods_sold` and `net_sales_without_cost_recorded` from `FROM sales`, plus `InventoryItem.unitCost` per variant for the per item view. Show "cost missing on $X of sales" where it is. Medium risk: depends on each merchant having typed costs in Shopify; some keep them only in Triple Whale.
5. Wave 4, payment fees (no scope change): `FROM fees` for totals, `OrderTransaction.fees` for per order. Stores with heavy PayPal or other gateways keep a typed rate for that share.
6. Wave 5, real shipping cost: first test `FROM shipping_labels SHOW shipping_label_costs GROUP BY day` on a store that buys labels in Shopify. If it answers, use it for those stores. For the rest, add the ShipStation, ShipBob or Shippo pull one client at a time; until then keep the cost the brand configured (the standing rule: flag only what is missing).
7. Wave 6, after the app review closes: request `read_all_orders`, then a bulk operation backfill of raw orders for per product profit over long windows; add `orders/create` and `refunds/create` webhooks for intraday numbers.
8. Never moved: per-ad attribution, ad spend, first click roles, the hourly blended view. These stay on Triple Whale.

## 6. Open questions for the owner

1. Protected customer data: what level has the app requested and been granted in the Dev Dashboard (Settings > Access requests)? The `shopifyqlQuery` page lists Level 2. The repo already shows a "Shopify has not approved order data yet" fallback (shopifyapp.js line 105).
2. Which client stores have the app installed right now? Wave 0 needs one.
3. Per brand, where are labels bought: Shopify Shipping, ShipStation, ShipBob, Shippo, or a 3PL invoice? That decides wave 5 per brand.
4. Per brand, are product costs typed into Shopify (Cost per item), or only into Triple Whale?
5. Which stores take a meaningful share of payments outside Shopify Payments?
6. Is it acceptable to leave `read_inventory` and `read_returns` (added Nov 24, unused in code) as they are during review, or should wave 3 be hurried so the reviewer sees them used?
7. Should the reviewer's reply be awaited before any `shopify app deploy`, including webhook additions?
8. Amazon and wholesale revenue: stay on their current sources, since Shopify cannot see them?

## Sources

- https://shopify.dev/docs/api/admin-graphql/latest/objects/InventoryItem
- https://shopify.dev/docs/api/admin-graphql/latest/objects/Order
- https://shopify.dev/docs/api/admin-graphql/latest/objects/OrderTransaction
- https://shopify.dev/docs/api/admin-graphql/latest/objects/TransactionFee
- https://shopify.dev/docs/api/admin-graphql/latest/objects/ShopifyPaymentsAccount
- https://shopify.dev/docs/api/admin-graphql/latest/objects/ShopifyPaymentsBalanceTransaction
- https://shopify.dev/docs/api/admin-graphql/latest/enums/ShopifyPaymentsTransactionType
- https://shopify.dev/docs/api/admin-graphql/latest/objects/ShippingLabel
- https://shopify.dev/docs/api/admin-graphql/latest/objects/Fulfillment
- https://shopify.dev/docs/api/admin-graphql/latest/queries/shopifyqlQuery
- https://shopify.dev/docs/api/shopifyql
- https://shopify.dev/docs/api/shopifyql/latest/schemas
- https://shopify.dev/docs/api/shopifyql/latest/schemas/sales_revenue/sales
- https://shopify.dev/docs/api/shopifyql/latest/schemas/orders/profitability
- https://shopify.dev/docs/api/shopifyql/latest/schemas/orders/shipping_labels
- https://shopify.dev/docs/api/shopifyql/latest/schemas/finance_and_payments/fees
- https://shopify.dev/docs/api/shopifyql/latest/schemas/finance_and_payments/payments
- https://shopify.dev/docs/api/usage/access-scopes
- https://shopify.dev/docs/api/usage/limits
- https://shopify.dev/docs/apps/build/apis/graphql-admin/rate-limits
- https://shopify.dev/docs/api/usage/bulk-operations/queries
- https://shopify.dev/docs/api/webhooks/latest
- https://shopify.dev/docs/apps/build/authentication-authorization/manage-access-scopes
- https://shopify.dev/docs/apps/launch/protected-customer-data
- https://shopify.dev/docs/apps/launch/app-requirements-checklist
- https://shopify.dev/changelog/apps-will-be-reviewed-for-necessary-scopes
- https://www.shipstation.com/docs/api/shipments/list/
- https://www.shipstation.com/docs/api/requirements/
- https://docs.shipstation.com/openapi/labels/list_labels
- https://docs.shipstation.com/openapi/shipments/list_shipments
- https://developer.shipbob.com/api/billing/search-transactions.md
- https://docs.goshippo.com/api-reference/transactions/list-all-shipping-labels.md
