# Round 3: "Data Drive" and Amazon in Locus

Written 2026-11-24. Everything external was read only. Nothing was sent, posted or changed.

## The answer in six lines

1. The tool is **Data Dive** (datadive.tools), an Amazon keyword, listing and rank tracking tool. Mobius pays **$39 a month for the Starter tier**.
2. Starter has **no API, no Claude connector, one seat, one Seller Central account and 25 tracked keywords**. So it cannot feed Locus today, and it cannot hold Lucky as a second Amazon account. Standard ($149 a month) can do both.
3. Data Dive is a research and rank tool. It is **not** where Amazon sales or ad spend should come from, on any plan.
4. **New finding: Bonk's Amazon Ads are already inside Triple Whale.** Last 30 days: $1,684 spend, $6,904 ad sales, 48 campaigns since June. Locus does not read it. The call screen still says "Amazon ad spend is not in Locus yet".
5. Bonk's Amazon **sales** reach Locus only as orders that a sync app copies into Shopify: 383 orders, $18,413 in the last 30 days, 39% of all Bonk orders. No sessions, no conversion rate, no Amazon fees, because Seller Central is not connected to Triple Whale.
6. So the first Amazon area for Bonk can be built **now, from Triple Whale alone**, with no Amazon approval. Amazon's own APIs (Selling Partner API, Amazon Ads API) are a later step and only worth it if Amazon becomes a service Mobius sells to several brands.

---

## Part 1. What "Data Drive" is

### What I found (Gmail and Slack, read only)

| Fact | Source |
|---|---|
| The product is **Data Dive**, site datadive.tools | Stripe receipt "Your receipt from Data Dive #2607-8843", Gmail thread 1a1da0c94d7c9be8 |
| Plan: **"DataDive Starter Tier", quantity 1, $39.00**, period Nov 14 to Dec 14, 2026. Monthly billing. | Same receipt |
| Three receipts exist (#2248-6214, #2526-3069, #2607-8843). The Ledger logged $39.00 on 2026-09-14 and 2026-11-14. I did not open the two older receipts, so the first billing date is a GUESS: September 2026. | Gmail search result list; Slack #mobius-finance, https://mobiusdigitalhq.slack.com/archives/C0C0RC1KFQ8/p1789560039838319 and https://mobiusdigitalhq.slack.com/archives/C0C0RC1KFQ8/p1794819648820489 |
| The card statement name is "Seller Systems Software LLC" | Slack #mobius-finance, first link above |
| The account sends a "weekly alerts summary". The Nov 23 one listed 3 "Potential Wasted Spend" and 2 "Growth Opportunity" alerts, and said alerts only exist for products "with a niche and Rank Radar enabled". | Gmail thread 1a20612d7c521357 |
| Data Dive has a Claude connector, "available only on Standard and Enterprise tiers" | Data Dive's own email of 2026-10-22, Gmail thread 1a1649a5f7ce14ee |

### Who uses it

- The receipts go to Cole's address. The account emails (welcome, sign-in codes, weekly alerts) go to the shared Mobius info address. So it is a **Mobius account, paid by Mobius**, not Bonk's.
- **Hamza runs Amazon** for Mobius and only for Bonk: `account-health/worker/src/checkin.js:44`, `account-health/worker/src/agency.js:340`.
- I found **no Slack message that names Data Dive**. Searches for "data dive" and "datadive" returned only the Ledger's receipt lines. So "Hamza is the one using it" is a GUESS that fits the facts. **Ask Hamza**: does he use it, for what, and whose Amazon account is linked to it.
- The "wasted spend" alerts mean the account watches ad spend on tracked products. Which brand's products are tracked was NOT checked (I did not sign in to Data Dive). GUESS: Bonk.

### What Data Dive does (public)

Source: https://datadive.tools/pricing (read 2026-11-24).

- An Amazon seller tool for product research, keyword research, listing writing, PPC campaign building and rank tracking.
- The main parts: **Niche Dives** (pick a product, it pulls the competitors and every keyword they rank for), **Rank Radar** (daily tracking of where a product ranks for chosen keywords), a **Listing Builder** with a score, an AI copywriter, and a PPC tool that builds a bulk upload file.

| | Starter (what Mobius has) | Standard | Enterprise |
|---|---|---|---|
| Price, monthly | **$39** | $149 | $490 |
| Rank Radar keywords | **25** | 1,000 | 12,000 |
| Seats | **Main seat only** | 10 | 100,000 |
| Seller Central accounts | **1** | up to 10 | up to 200 |
| Data Dive API | **Not included** | Included | Included |

### Does it have an API or exports?

- **API: yes, but not on Starter.** Standard and Enterprise only (pricing page above). A third party review counts 21 endpoints and 6 webhook alert types, docs at developer.datadive.tools: https://revenuegeeks.com/software/datadive/api . I did not open the developer docs myself.
- **What the API returns** (same review): niche keyword lists, competitor data, listing scores, Rank Radar history, seller catalogs. The review does **not** say sales or ad spend are in the API.
- **Claude connector (MCP): yes, Standard and up.** Data Dive's own email (thread 1a1649a5f7ce14ee) and the npm package `@datadive-tools/mcp`: https://www.pkgstats.com/pkg:@datadive-tools/mcp .
- **Exports:** the pricing page only names the PPC bulk file download, on every plan. Other exports were NOT checked.

### What this means for Locus

- On Starter, Locus cannot read Data Dive at all. Nothing to build.
- If Lucky's Amazon is added, Starter's limit of 1 Seller Central account is hit. That is the natural moment to move to Standard ($149). Standard also opens the API and the Claude connector, so the AI in Locus could then answer "where does Bonk rank for golf hats this week".
- Even on Standard, the useful Locus piece is small: **keyword rank over time** and the **alerts**. Sales and ad spend should come from Triple Whale or Amazon directly.

---

## Part 2. Amazon in Locus today

### What exists (code)

| What | Where |
|---|---|
| Amazon orders per day, read from Triple Whale's `orders_table` by SQL. Sales = gross product sales minus product discounts, cancelled orders out. | `account-health/worker/src/worker.js:3395-3410` |
| Why: Bonk's Amazon orders reach Shopify through a sync app, so Triple Whale's own Amazon metric is empty for Bonk. | Comment at `account-health/worker/src/worker.js:3395-3400` |
| A second path for brands with Amazon connected straight into Triple Whale: `totalAmazonSales`, `totalAmazonOrders`, `amazonNetSales`, `totalAmazonRefunds`. | `account-health/worker/src/worker.js:3902-3911` |
| Used in the client daily post ("Amazon: $X (N orders)"). | `account-health/worker/src/worker.js:3422-3425`, `account-health/worker/src/clientpost.js:86-87` |
| Used in the weekly and monthly report as an Amazon row. | `account-health/worker/src/worker.js:4659-4666`, `account-health/worker/src/clientpost.js:195` |
| The Monday call screen has an Amazon block: sales, orders, average order, plus Hamza's plan. It says "Amazon ad spend is not in Locus yet". | `profit/callscreen.js:945-956` |
| Hamza posts a weekly Amazon focus per brand through Post my week. | `account-health/worker/src/checkin.js:38-46`, `:343-359` |
| Platform status only has a link to Amazon Ads, no feed. | `account-health/worker/src/pulse.js:28` |
| No call to Amazon's own APIs anywhere. | `docs/locus-audit-2026-11-23/integrations.md:149-151` |
| No Amazon page in the menu. The gameplan has it as item A36, "report only". | `docs/locus-audit-2026-11-23/gameplan.md:657`, `:399` |

Outside Locus: Hamza posts a weekly Amazon PDF report and a work list in the Bonk client channel (example: https://mobiusdigitalhq.slack.com/archives/C09LEBG54S0/p1793021067525539 ). On Nov 14 the client asked for Amazon inside the daily summary "even though Hamza reports independently" (https://mobiusdigitalhq.slack.com/archives/C09LEBG54S0/p1794660923725939 ). That is the request the Nov 16 code answered.

### What I measured in Triple Whale for Bonk (read only SQL, 2026-11-24)

Window Oct 25 to Nov 23, 2026. Sales use the same formula as the Locus code.

| Check | Result |
|---|---|
| Orders by source | Website 528 orders, $28,468. **Amazon 383 orders, $18,413.** Other sources 62 orders, about $1,790. |
| Amazon share | **39% of orders, 38% of sales.** |
| How Amazon orders are stored | Platform "shopify", source "amazon". So they are Shopify copies, not a direct Amazon connection. Amazon fee column is empty. |
| Product lines on Amazon orders | Present on all 383. So "which products sell on Amazon" is possible today. This settles the open question in `round2/int-work.md:258`. |
| Amazon sessions and conversion (`amazon_sales_traffic_table`) | **0 rows.** Seller Central is not connected to Triple Whale. This settles `round2/int-data.md:98`. |
| **Amazon Ads (`ads_table`, channel "amazon")** | **Connected. $1,684 spend, $6,904 ad sales in the window, data through Nov 23.** |
| Amazon Ads history | Since 2026-06-19. Sponsored Products: 39 campaigns, 105 products, $15,643 spend, $49,725 sales. Sponsored Brands: 6 campaigns, $731. Sponsored Display: 3 campaigns, $228. |

Worked numbers for the window: ad cost of sales (ACOS) 24%, Amazon ROAS 4.1x, ad spend as a share of all Amazon sales (TACOS) 9%.

NOT checked:
- Whether Amazon ad spend is already inside the "blended spend" number Locus uses for MER. If it is, Bonk's MER already counts it. If not, MER is overstated for Bonk. Check before showing either number.
- Whether Triple Whale's `search_terms_table` has Amazon search terms for Bonk. Its description says it covers Amazon (`round2/int-data.md:95`), not opened.
- Amazon-reported ad sales and the Shopify-copied orders are two different counts. The ACOS above is Amazon's own number, which is the normal way to judge Amazon ads.

---

## Part 3. The real options to connect Amazon

### Option A. More from Triple Whale (no new approval)

- **Gives today:** Amazon orders, sales, products, new vs returning (from the Shopify copies). Amazon ad spend, clicks, impressions, ad sales by campaign, by ad type and by product (from the Amazon Ads connection that already exists).
- **Gives if Bonk also connects Seller Central inside Triple Whale:** sessions, page views and conversion rate per product (the table schema has these columns), plus Amazon's estimated fees per order. Triple Whale's help says Seller Central and Amazon Ads are connected separately and the brand signs in to authorise: https://kb.triplewhale.com/en/articles/6867575-amazon-integration (I could not open the page, it returned 403; this is from the search summary).
- **Risk:** Bonk's Amazon orders already arrive through Shopify. Connecting Seller Central too could count them twice. NOT checked how Triple Whale handles that. Test on a short window before trusting it.
- **Approval:** none for Mobius. The brand owner clicks Connect.
- **Size:** small for ads and products. Small to medium for traffic.
- **Limit:** only works for brands that have Triple Whale. Cole's own point: some brands do not.

### Option B. Amazon Selling Partner API (sales, traffic, search data direct)

- **Gives:** orders, fees and settlements, stock, Sales and Traffic by product, and the Brand Analytics reports (what shoppers searched, share of clicks and buys, what is bought together, repeat purchase). Report list: https://developer-docs.amazon.com/sp-api/docs/report-type-values-analytics . Brand Analytics needs the brand to be in Amazon Brand Registry (`round2/int-work.md:253`).
- **Two kinds of app** (https://developer-docs.amazon.com/sp-api/docs/sp-api-registration-overview ):
  - **Private app:** for your own organisation, "self-authorized". Needs a professional Seller Central account. **Mobius has no seller account, so Mobius cannot register one itself.**
  - **Public app:** other sellers authorise it by sign-in. Must be listed in Amazon's app store and pass Amazon's review: business checks, security questions and a data security assessment (https://developer-docs.amazon.com/sp-api/docs/register-as-a-public-developer ).
- **What an agency without a seller account can do:**
  1. **Per client private app.** Bonk's account owner registers a private app inside Bonk's own Seller Central and hands Mobius the keys. No app store listing. This is the realistic path for one or two brands. It is from general knowledge of how agencies do it, not from an Amazon page I read today. The brand's primary account user has to do the registration.
  2. **Public app.** Weeks of review and a security assessment. Only worth it at many Amazon clients.
- **Cost:** Amazon announced a $1,400 yearly fee plus per-call fees for third party developers in late 2025, then cancelled them: https://developer.amazonservices.com/spp-announcement and https://ppc.land/amazon-drops-sp-api-fees-after-developer-pushback . So no fee today, but it could return.
- **Size:** large. New auth, slow report jobs, new tables.

### Option C. Amazon Ads API (ad data direct)

- **Gives:** Sponsored Products, Brands and Display campaigns, spend, sales, search terms, and the ability to change bids and budgets.
- **Access:** Amazon must approve an application before any access, tied to a Login with Amazon profile: https://m.media-amazon.com/images/G/01/decassets/Amazon_Ads_API_onboarding_guide.pdf . Advertisers who use someone else's tool do not apply themselves; they just grant access (https://advertising.amazon.com/about-api ).
- **How hard:** a third party guide says about 2 to 3 business days for a direct advertiser and several weeks for agencies and tool providers. That timing is not from Amazon's own page, so treat it as a rough guide.
- **For an agency:** Mobius applies once as an agency or tool provider. Each client then signs in and grants access to its ad account. No seller account needed.
- **Size:** large. And for reading, Triple Whale already has the same numbers for Bonk.

### Option D. Data Dive

- **Gives:** keyword rank history, competitor and niche data, alerts. Not sales, not ad spend.
- **Access:** needs the Standard plan ($149 a month) for the API or the Claude connector.
- **Size:** small once on Standard.

### Recommendation

| Step | What | Why |
|---|---|---|
| 1, now | Build the Amazon area from Triple Whale (Option A, what is already there) | No approval, no new cost, covers sales and ads for Bonk today |
| 2, ask | Ask Hamza: does he use Data Dive, whose account is linked, would Seller Central in Triple Whale double count | Three open facts above |
| 3, when Lucky starts on Amazon | Move Data Dive to Standard, add keyword rank to the Amazon area and to the AI | Starter cannot hold a second account anyway |
| 4, later | A per client private Selling Partner app for Bonk, only if the brand wants search share and repeat purchase data in Locus | The only data Triple Whale does not carry |
| Not now | Public Selling Partner app, own Amazon Ads API app | Weeks of approval for data Triple Whale already has |

For brands **without** Triple Whale: Amazon is the one channel where Shopify cannot fill the gap, unless the brand runs the same kind of sync app as Bonk. Then the Shopify orders carry source "amazon" and Locus could read orders and products from Shopify alone. Ads would still need Triple Whale or Option C.

---

## Part 4. What the "Amazon" area should show for Bonk first

One page under the platform sections (Meta, Google, TikTok, Amazon), owner Hamza. Visual first, almost no text. Everything below except the last row can be built from data that is in Triple Whale today.

**Top strip, four big numbers with a small trend line each**
- Amazon sales (and share of all Bonk sales: 38% last 30 days)
- Amazon orders
- Ad spend
- ACOS and TACOS, side by side (24% and 9% last 30 days)

**Chart 1. Sales by day, split into "from ads" and "not from ads"**
Stacked area. Answers "is Amazon growing on its own or only when we pay".

**Chart 2. Amazon next to the website**
Two lines, same axis, 90 days, with Meta spend as a faint bar behind. This is the "whole funnel working together" view Cole asked for: does Amazon rise when Meta spend rises.

**Chart 3. Products**
Product photo tiles ranked by Amazon sales, each with units, ad spend and ACOS. Tap one for its trend.

**Chart 4. Campaigns**
One row per campaign: spend bar, ACOS coloured against a goal, a tag for Sponsored Products, Brands or Display. Sorted by spend. A "wasting money" filter: spend with no orders. This mirrors what Hamza already reports by hand (paused campaigns and keywords with zero orders).

**What Hamza is working on**
His Post my week lines for Bonk, the same list the call screen shows (`profit/callscreen.js:956`). This is the team coordination part.

**AI button**
"Ask about Amazon", using the same numbers. Label suggestions as coming from the Locus AI, per Cole's note.

**Greyed out tiles, shown as "connect to unlock"**
- Sessions and conversion rate per product (needs Seller Central in Triple Whale)
- Keyword rank (needs Data Dive Standard)
- Search share and repeat purchase (needs the Selling Partner API)

**One rule for the numbers:** ad sales, ACOS and ROAS on this page are Amazon's own reported figures, and the page should say so in one small line. Amazon purchases happen on Amazon, so the Triple Whale pixel cannot see them. This is the one platform page where the platform's own number is the right one. It does not change the Triple Whale rule for Meta, Google and TikTok.

---

## Open questions for people

1. **Hamza:** do you use Data Dive, for which products, and is Bonk's Seller Central linked to it?
2. **Hamza or Floyd:** who connected Amazon Ads to Bonk's Triple Whale, and can Seller Central be connected the same way without double counting orders?
3. **Cole:** is Amazon going to be a service for more brands (Lucky, the Synergy brands)? That decides whether Option B and a Data Dive upgrade are worth it.

## Sources

- Gmail threads 1a1da0c94d7c9be8 (receipt), 1a20612d7c521357 (weekly alerts), 1a1649a5f7ce14ee (Claude connector announcement)
- Slack: links inline above
- Triple Whale warehouse, Bonk Golf store, queried 2026-11-24 (orders_table, ads_table, amazon_sales_traffic_table)
- https://datadive.tools/pricing
- https://revenuegeeks.com/software/datadive/api
- https://www.pkgstats.com/pkg:@datadive-tools/mcp
- https://developer-docs.amazon.com/sp-api/docs/sp-api-registration-overview
- https://developer-docs.amazon.com/sp-api/docs/register-as-a-public-developer
- https://developer-docs.amazon.com/sp-api/docs/report-type-values-analytics
- https://developer.amazonservices.com/spp-announcement
- https://ppc.land/amazon-drops-sp-api-fees-after-developer-pushback
- https://m.media-amazon.com/images/G/01/decassets/Amazon_Ads_API_onboarding_guide.pdf
- https://advertising.amazon.com/about-api
- https://kb.triplewhale.com/en/articles/6867575-amazon-integration (not opened, 403)
