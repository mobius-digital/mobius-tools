# Round 12: the analytics apps people pay for, and where Locus stands next to them

Date: 2026-11-24. Read-only research. Only this file was written. Nothing in `profit/v5`, the live app, Meta, Slack, Shopify or Locus was changed or called.

## 1. The answer

- All eight tools sell the same core: connect Shopify and the ad accounts in minutes, see one summary page, see profit, see customers over time, ask an AI. Six of the eight now ship an MCP server so Claude or ChatGPT can read the data.
- None of the eight is built for an agency. The only public agency price is StoreHero's ($399 a month for 3 client stores, $130 for each one after). Triple Whale gives agencies a free partner login with three roles and nothing else. That is the open space.
- Locus is missing the things a stranger needs on day one: a way to sign up alone, a Shopify connection that does not need Triple Whale, a costs screen, a date picker, a plan and billing page, and exports.
- Locus is ahead on everything after the numbers: suggestions you approve and undo, loading ads, the creative pipeline, creators, the calendar and offers, client logins, meetings, requests, agency money. No tool here has those.
- Do not chase a pixel, MMM, a SQL editor, a dashboard builder or a peer benchmark network. Those are where the big ones spend their money and where their users complain most.

## 2. How to read this

Tags on every line:

- **VERIFIED** = I read the vendor page, the Shopify listing or the Locus file today. The URL or file:line is given.
- **UNVERIFIED** = from a search summary, a third-party site, or my own memory of the product. Treat as a lead, not a fact.

Limits:

- Triple Whale's own pricing page shows no prices now. Its Shopify listing says "not currently available on the Shopify App Store" (VERIFIED, https://apps.shopify.com/triplewhale-1). Plan detail comes from a third-party write-up dated 2026-11-04.
- Varos looks gone as an ecommerce benchmark product. See 3.8.
- Review text for 1 and 2 star reviews is hidden on Shopify listings. Complaint lists are thin and mostly from G2 and Trustpilot search summaries.
- No Reddit thread could be opened. Reddit complaints are not covered. UNVERIFIED gap.
- Earlier notes already cover menus and naming (`market.md`), Triple Whale dependence (`round3/tw-dependency.md`), alerts (`round8/alerts.md`), goals (`round8/settings-goals.md`), people and tasks (`round10/people-tasks.md`), settings (`round11/settings-audit.md`). This file does not repeat them. It adds pricing, onboarding, complaints and the gap list for selling Locus.

## 3. The eight tools

### 3.1 Triple Whale

- **Main screens.** Summary (pinned tiles by source), Pixel / Attribution (channel to ad table with model switch), Creative, Dashboards, SQL editor, Moby chat, Moby Agents and Automations, Sonar (sends better conversion data to ad platforms and email flows), Compass (MMM and incrementality), Benchmarks, Cohorts, Product journeys, Segments, post-purchase survey. UNVERIFIED in detail (help centre returns 403; list from search and `market.md`).
- **Attribution.** Own first-party pixel. Free plan has first and last click only. Paid plans have multi-touch and the "full model library". Orders placed before the pixel was installed show as not attributed. UNVERIFIED (https://getkanal.com/blog/triple-whale-pricing, search summary of kb.triplewhale.com).
- **AI.** Moby. Free plan has Moby chat. Foundation has "Moby as analyst". Automate adds Automations, Actions, Creative Studio, Landing Pages. Each paid plan has a monthly AI allowance. A banner shows at 80 percent. Moby stops at 100 percent until you top up. Top-up price not published. UNVERIFIED (same source).
- **Alerts.** Moby Agents watch for CAC spikes and creative fatigue. UNVERIFIED.
- **Benchmarks.** Yes, on Automate and up. Top 25 percent, median, bottom 25 percent by peer group. UNVERIFIED.
- **Pricing.** Free plan (10 users, 12 months of data). Foundation, Automate, Enterprise. Price = package x the store's order revenue over the last 365 days. Paid plans are 12-month contracts, unlimited users. Cannot pause during the term. 30 days notice to cancel. Growing into a new revenue band moves the price up unless the year was prepaid. Add-ons: Compass, Data Warehouse Sync, Retention and Conversion. One guide quotes Foundation from $219 and Automate from $749 a month at the lowest band. UNVERIFIED (https://getkanal.com/blog/triple-whale-pricing).
- **Agencies.** A free Partner Platform login. Roles: Owner, Admin, Marketer. The client approves or revokes the agency. Reports can be broken out by shop. UNVERIFIED (search summary of https://kb.triplewhale.com/en/articles/13267960).
- **Onboarding.** A wizard: create account, pick platform, authorize Shopify, connect Meta, install the pixel, set up the post-purchase survey, enter shipping costs (optional), invite the team, review, land on Summary. Headless stores need a developer. UNVERIFIED (search summary of https://kb.triplewhale.com/en/articles/5677051).
- **Integrations.** Shopify, Meta, Google, TikTok, Klaviyo, Amazon, plus dozens more. Count not confirmed. UNVERIFIED.
- **Complaints.** Too expensive under about seven figures of revenue. Add-ons push the bill up. Attribution numbers disputed, support slow on tracking tickets. Marketplace orders polluting channel attribution. A support tier was downgraded when a pricier plan launched. Slow on large data. Amazon limits. G2 4.5 of 5 on about 480 reviews. Trustpilot 3.1 of 5 on 43 reviews. UNVERIFIED (search summaries of https://www.g2.com/products/triple-whale/reviews and https://www.trustpilot.com/review/triplewhale.com).

### 3.2 Northbeam

- **Main screens.** Overview, Attribution (sales by channel, campaign, ad), Creative Analytics, Product analytics, Orders and customer paths, Correlation Analysis, Apex, MMM+, Incrementality. UNVERIFIED (search).
- **Attribution.** Own first-party multi-touch model. View-through through "Clicks + Deterministic Views". Apex sends its attribution back into Meta. VERIFIED (https://northbeam.io/pricing).
- **AI.** No named chat assistant on the pricing page. Every plan includes the Northbeam MCP. VERIFIED (same page).
- **Alerts.** Not on the pricing page. UNVERIFIED either way.
- **Benchmarks.** "Profit Benchmarks" are targets from your own profit, not peer data. UNVERIFIED (`market.md:49`).
- **Pricing.** Starter from $1,500 a month, month to month, usage based, for brands under $1.5M a year in ad spend, Shopify only. Professional from $3,500 a month, annual term, adds unlimited users, exports, any ecommerce platform, a media strategist. Enterprise custom. MMM+ is an Enterprise add-on. Incrementality is an add-on from Professional. Price is "informed by" pageviews. A "Growth" plan is sold through partner agencies. VERIFIED (https://northbeam.io/pricing).
- **Onboarding.** Not described on the pricing page. G2 has a review titled "Very Hard Onboarding with Northbeam". UNVERIFIED (search summary of https://www.g2.com/products/northbeam/reviews).
- **Integrations.** "All ad channels". Non-Shopify stores only from Professional. VERIFIED (pricing page).
- **Complaints.** Complex, needs hand-holding. Steep learning curve. Expensive for small brands. Exports are hard (and locked to Professional). Needs a lot of data to work well. G2 4.5 on 16 reviews. Trustpilot 2.5 on 5 reviews. UNVERIFIED (search).

### 3.3 Polar Analytics

- **Main screens.** Dashboard library grouped by question: P&L, Acquisition, Retention, Merchandising. Custom reports. Attribution. Ask Polar. Goals. Alerts and scheduled reports. Benchmarks. Klaviyo Audiences. Advertising Signals. VERIFIED for the Core list (https://apps.shopify.com/polar-analytics). Module detail UNVERIFIED (`market.md:44`).
- **Attribution.** Own first-party pixel with multi-touch models. Incrementality Testing is a paid add-on run with a data scientist. UNVERIFIED (`market.md:44`).
- **AI.** Ask Polar (chat that saves a report). Polar MCP is in the Core plan. VERIFIED for MCP (Shopify listing). "AI agents" on higher plans UNVERIFIED.
- **Alerts.** Configurable alerts when revenue, ROAS or CAC move out of range. Scheduled reports. UNVERIFIED (search).
- **Benchmarks.** Yes, against 4,000+ brands. UNVERIFIED (`market.md:44`).
- **Pricing.** Core from $750 a month, based on online GMV, discount for annual. Unlimited users, history and connectors. An older help article still says from $300. VERIFIED for $750 (Shopify listing).
- **Onboarding.** Not read today. UNVERIFIED.
- **Integrations.** Shopify, Amazon, GA, Klaviyo, Meta, Recharge, TikTok named on the listing. VERIFIED.
- **Complaints.** 4.9 on 116 Shopify reviews: 113 five-star, 3 one-star, nothing between. One-star text not shown. VERIFIED count, UNVERIFIED cause. The entry price more than doubled ($300 to $750). That is a likely churn reason for small brands. UNVERIFIED.

### 3.4 Lifetimely (by AMP)

- **Main screens.** Daily P&L. LTV cohorts by product, channel, segment. CAC payback. Dashboards for sales, acquisition, retention, contribution margin. Product analytics. Subscriptions. RFM. Forecast. Benchmarks. VERIFIED (https://apps.shopify.com/lifetimely-lifetime-value-and-profit-analytics).
- **Attribution.** No pixel of its own. Uses platform and store data. It publishes a "getting started with Triple Whale" guide, so some users pair the two. UNVERIFIED.
- **AI.** "Profit Agent" and a retention agent that work with your data, CRM and Slack. Lifetimely MCP on paid plans. VERIFIED (listing).
- **Alerts.** Daily P&L by email. UNVERIFIED (`market.md:84`).
- **Benchmarks.** Yes, on the free plan too. VERIFIED (listing).
- **Pricing.** By monthly orders. Free. S $49 (500 orders). M $149 (3,000). L $299 (7,000). Higher bands exist off the listing. Amazon data +$75 a month. Unlimited users and integrations on paid. 14-day trial. VERIFIED (listing).
- **Onboarding.** Install from Shopify, connect ad accounts, enter costs. Reviews praise onboarding. VERIFIED praise only.
- **Integrations.** Shopify, Google Ads, Meta Ads, Klaviyo, QuickBooks Online, Recharge, TikTok, Amazon. VERIFIED.
- **Complaints.** 4.9 on 642 reviews. 12 one-star, 4 two-star. One review says value fell after AMP bought it: more upsells, slower loading. UNVERIFIED (search summary, single review).

### 3.5 Peel Insights

- **Main screens.** Magic Dash (AI dashboard from a question), Daily Insights digest, RFM, Audiences (push to Klaviyo, Attentive, Facebook), Cohorts (30+ KPIs), Subscription analytics, Market basket, Product performance, Purchasing journey (1st to 4th order), chart annotations, goals. UNVERIFIED (`market.md:87`); the plan feature list is VERIFIED (https://peelinsights.com/pricing).
- **Attribution.** Lists "multi-touch attribution" under revenue and cost. Not a pixel product. VERIFIED that it is listed, UNVERIFIED how it works.
- **AI.** Magic Dash. No MCP seen. UNVERIFIED.
- **Alerts.** Daily Slack and email digest of what moved. Scheduled CSVs. VERIFIED (pricing page).
- **Benchmarks.** None seen. UNVERIFIED.
- **Pricing.** By monthly orders and number of stores. Core $199. Essentials $499 (3 stores). Accelerate $899 (7 stores). Tailored custom above 62,000 orders a month. Same features on every plan. A price tracker says Core was dropped in 2026 and the entry is now $449. The page still shows Core. VERIFIED page, UNVERIFIED tracker (https://pricingsaas.com/companies/peelinsights/diffs/2026W19).
- **Onboarding.** Connect stores in under 5 minutes. Dashboards ready within 24 hours. 30-day free trial that starts when data has loaded. CSM onboarding, monthly training, a Slack channel on higher plans. VERIFIED (pricing page).
- **Integrations.** Shopify, Amazon, GA4, Google, Meta, Klaviyo, Attentive, Fairing, Kno, Recharge, Skio, Smartrr, Stay.ai, Bold, Awtomic. Snowflake access. VERIFIED.
- **Complaints.** No mobile app. Pricey for what is retention reporting. UNVERIFIED (search).

### 3.6 Daasity

- **Main screens.** Report library. Flash dashboards (Daily, Weekly, vs Plan, Hourly). Sales, Marketing, Inventory, Promotion. Omnichannel: DTC + Amazon + retail. LTV and RFM. UNVERIFIED (`market.md:53`), themes VERIFIED (https://www.daasity.com/).
- **Attribution.** No pixel. Models vendor, GA and survey data in the warehouse. UNVERIFIED (memory).
- **AI.** An MCP server sold as "AI-ready commercial intelligence". VERIFIED (home page).
- **Alerts.** Emailed reports. UNVERIFIED.
- **Benchmarks.** None seen. UNVERIFIED.
- **Pricing.** Not published. "Less than the cost of a data engineer." Third-party sites say $199 and $1,899 a month. VERIFIED that it is unpublished; numbers UNVERIFIED.
- **Onboarding.** Starts with a "Tech Assessment" or a demo. A third-party page quotes a 30-day onboarding guarantee. UNVERIFIED.
- **Integrations.** "300+ data connections". VERIFIED claim (home page).
- **Complaints.** None found. G2 4.7 on about 15 reviews. UNVERIFIED.
- **Read.** It has moved up-market to brands that sell in retail stores. Not a Locus competitor for a $1M to $10M Shopify brand.

### 3.7 StoreHero

The closest tool to Locus in spirit. Read this one closely.

- **Main screens.** Sales and profit reports. Marketing reports. Profit by order, product, country. Profit LTV. Forecast builder and goal tracking. Creative performance. Weekly ranked actions with owners. Free tier: ad performance, web analytics, SEO reports. VERIFIED (https://apps.shopify.com/storehero-profit-analytics, https://www.storehero.ai/pricing).
- **Attribution.** No pixel. Contribution margin and blended numbers first. UNVERIFIED.
- **AI.** "Profit Agent" that runs inside Claude, ChatGPT and Slack. "Agents that monitor, analyse and draft." AI Insights only from the $299 plan on the Shopify listing. VERIFIED.
- **Alerts.** Notifications and report scheduling listed. VERIFIED (listing).
- **Benchmarks.** None seen. UNVERIFIED.
- **Pricing.** By trailing 12-month store revenue. Up to $1M: $179 a month. Up to $5M: $299. Bands run to $20M, range $179 to $899. One licence covers one store up to $10M. **Agency plan: $399 a month for the first 3 client stores, then $130 per store, up to 20 stores, 15 percent off yearly.** A second tier sells implementation and quarterly advisory at a custom price. VERIFIED (https://www.storehero.ai/pricing).
- **Onboarding.** Self-serve setup plus an Academy. 1:1 onboarding support. 7 or 14 day trial. VERIFIED.
- **Integrations.** Shopify, Google, Meta, TikTok, Klaviyo, ShipBob, ShipStation. VERIFIED (listing).
- **Complaints.** None visible. 5.0 on 27 reviews, all five-star. Too few to judge. VERIFIED count.

### 3.8 Varos

- **What it was.** Peer benchmarks. You connect Meta, Google, TikTok and Shopify. It shows your CPM, CTR, CPA, ROAS, repeat rate against companies like you (by category, spend and AOV). Free if you share data, paid for more peer groups. UNVERIFIED (memory and `market.md:153`).
- **Today.** The Shopify listing says "This app is not currently available on the Shopify App Store" (VERIFIED, https://apps.shopify.com/varos). varos.com/pricing now describes AI agents that run "micro-interviews" for enterprise discovery, with no ecommerce benchmarks on the page (VERIFIED, https://www.varos.com/pricing). G2 has 2 reviews.
- **Read.** A stand-alone benchmark product did not hold up. Benchmarks became a free feature inside Triple Whale, Polar, Lifetimely and Klaviyo. Do not build a benchmark network.

## 4. Patterns across the eight

| Thing | What the market does | Evidence |
|---|---|---|
| Price basis | Store revenue band (Triple Whale, Polar, StoreHero), monthly orders (Lifetimely, Peel), pageviews and ad spend (Northbeam). Nobody charges per seat. | VERIFIED pages above |
| Seats | Unlimited users on every paid plan except Northbeam Starter. | VERIFIED |
| Free tier | Triple Whale, Lifetimely, StoreHero have one. It is the top of their funnel. | VERIFIED listings; Triple Whale UNVERIFIED |
| Trial | 7 to 30 days. Peel starts the clock after data loads. | VERIFIED |
| Contract | Month to month at the low end. 12 months at Triple Whale and Northbeam Professional. | Mixed |
| Agency price | Only StoreHero publishes one. Triple Whale's partner login is free. | VERIFIED StoreHero |
| Time to first number | Minutes to 24 hours. Always: Shopify first, then ads, then costs. | VERIFIED Peel; others UNVERIFIED |
| AI | Chat on your data everywhere. MCP at Triple Whale, Northbeam, Polar, Lifetimely, StoreHero, Daasity. AI usage is metered at Triple Whale. | VERIFIED 5 of 6 |
| Top complaints | Price climbing with revenue. Add-ons. Attribution you cannot check. Hard setup. Slow pages. | UNVERIFIED (G2, Trustpilot summaries) |

## 5. What Locus is missing that buyers expect (table stakes)

Order = how soon a stranger hits it.

**T1. A stranger cannot sign up or pay.**
- What: there is no self-serve sign-up, no plan, no trial, no billing page for Locus itself. The Stripe code in Locus bills an agency's client retainer, not a Locus subscription.
- Where: `account-health/worker/src/newclient.js` holds 113 of the 144 Stripe and subscription matches in both workers (grep today). `profit/v5/menu.js:110` "Money > Billing" is the agency's own client billing. `profit/v5/README.md:35` the sign-in page "hands over to the live sign in".
- Why: every tool in section 3 is bought from a pricing page with a trial. Without this Locus can only be sold by hand.
- Fix: tenant table (agency or brand), plan field, Stripe subscription per tenant, trial clock that starts when the first data loads (Peel's rule), a Plan and billing tab in settings.
- Size: L. VERIFIED (grep and files read).

**T2. No store data without Triple Whale.**
- What: store sales, orders, new against returning and costs all arrive through Triple Whale. The Shopify app is installed on 0 of 12 brands.
- Where: `docs/locus-audit-2026-11-23/round3/tw-dependency.md:13-17`. `profit/worker/src/worker.js:2561` builds the install link from `tw_shop`.
- Why: step one of every competitor's onboarding is "connect Shopify". A Locus buyer would first have to buy a 12-month Triple Whale contract. That kills the brand edition.
- Fix: already scoped in round 3 section 7. Listed here because it is the first table stake. Shopify becomes the default source, Triple Whale an optional upgrade for multi-touch.
- Size: L. VERIFIED (earlier note read; not re-checked live today).

**T3. No onboarding wizard with a checklist.**
- What: adding a brand starts in Settings > Meta ad accounts and needs a Triple Whale shop set by hand. The New client flow is built around one agency's Asana template, Slack, Drive and contract.
- Where: `profit/CLAUDE.md` "Adding a client starts in Settings" rule. `account-health/worker/src/newclient.js` (`ROSTER`, template "MD - Template 2026 v2", per `profit/CLAUDE.md` 2026-10-02 section).
- Why: Triple Whale's wizard is 9 fixed steps and ends on a filled Summary. Peel promises dashboards in 24 hours. A blank first screen loses the trial.
- Fix: one wizard both editions share: connect store, connect ad accounts, enter costs, set goals, invite people. Show a checklist on Home until done. Agency edition adds one step in front: add a brand. Keep the Asana, Slack and contract steps as optional agency add-ons, not the core path.
- Size: L. VERIFIED (files read). UNVERIFIED how much of `newclient.js` is reusable.

**T4. No costs screen of Locus's own.**
- What: product cost, shipping, payment fees and other costs come through Triple Whale, or one flat margin override replaces the whole chain.
- Where: `profit/CLAUDE.md` rules "A flat margin override bypasses the whole cost chain" and "The brand configures its own fulfilment costs in Triple Whale". `accounts.goals_json.cm_pct`.
- Why: Lifetimely, StoreHero and Triple Whale all sell on "true profit" and all ask for costs in onboarding. Profit is the page a founder pays for.
- Fix: a Costs tab in Brand settings: product cost from Shopify (cost per item), shipping rule, payment fee percent, fixed monthly costs, custom lines. Show the source beside each. Falls back to the flat margin.
- Size: M once T2 lands. VERIFIED (file read).

**T5. No date range or compare picker.**
- What: every v5 page is fixed to its own window.
- Where: `profit/v5/STATUS.md:142` ("No date range picker in the shell").
- Why: date and compare-to is on the top row of every tool in section 3. A buyer tries it in the first minute.
- Fix: one picker in the shell (presets, custom, compare to previous period or last year). Pages that cannot honour it hide it, as the live app already does (`RANGE_TABS`).
- Size: M. VERIFIED.

**T6. The customer and product pages are not built in v5.**
- What: Customers > LTV, Repeat orders, What they buy next. Sales > By day, Products, Inventory. This month > Profit. All show the Coming page.
- Where: `profit/v5/STATUS.md:52-58`.
- Why: LTV cohorts and profit by product are the whole product at Lifetimely and Peel, and core at StoreHero (profit by order, product, country).
- Fix: port the live Customers and P&L pages first. Add profit by product when Shopify line items arrive (T2).
- Size: M for the ports, L for profit by product. VERIFIED.

**T7. No export and no emailed report.**
- What: no CSV download found. Reports go to Slack channels and a share link.
- Where: grep for `csv` and `text/csv` across `profit/index.html`, `profit/*.js`, `profit/worker/src/*.js` returned 0 matches today. `profit/CLAUDE.md` Reports rule (posted to `report_channel`, sent to `brief_channel`).
- Why: exports are a paid feature at Northbeam and Peel, and their absence is a named G2 complaint. A brand with no shared Slack channel gets nothing.
- Fix: "Download CSV" on every kit table (the v5 `table` already holds the rows). Email as a second delivery for the daily and weekly report.
- Size: S for CSV, M for email. VERIFIED by grep for the profit side. UNVERIFIED for account-health (email sending exists in `mail.js` per `profit/CLAUDE.md`).

**T8. Alerts are not set by the user, and the bell is empty.**
- What: the bell has no count and an empty panel. Notification settings are kept on the device only.
- Where: `profit/v5/STATUS.md:160` and `:106`. Suggested route `GET /api/notify/settings` at `STATUS.md:191`.
- Why: Polar and Triple Whale let the user pick a metric, a threshold and a channel. `round8/alerts.md` already found about 20 posts a day nobody answers, so this must be opt-in per person.
- Fix: per person, per brand: pick from a short list (spend pace, MER under goal, cost per new customer over goal, tracking broken, ad account spend limit), pick bell, Slack or email. Store on the server.
- Size: M. VERIFIED.

**T9. Benchmarks are fixed published numbers, used in one place.**
- What: Locus has published benchmarks with a named source and year inside the leak finder. No page shows a "you against typical" band.
- Where: `account-health/worker/src/leaks.js:55-67`.
- Why: 5 of 8 tools show a benchmark. Buyers ask "is it me or the market".
- Fix: reuse the `leaks.js` table. Show one quiet line under the main funnel and email tiles: "Typical: X (source, year)". Do not build a peer network (see S5).
- Size: S. VERIFIED.

**T10. No notes on charts.**
- What: no way to mark "sale started" or "site down" on a chart.
- Where: grep for `annotation` in `profit/index.html`, `profit/*.js`, `profit/worker/src/*.js` returned 0. `STATUS.md:172` suggests `GET /api/calendar/next` for "chart notes".
- Why: Peel and AgencyAnalytics have it. Locus already has a Calendar and Offers, so the notes can fill themselves.
- Fix: draw Calendar and Offers start dates and Change Log budget moves as marks on the kit `lineChart`. No typing.
- Size: S after the one kit chart (`STATUS.md:146` item 5). VERIFIED.

**T11. The AI door is one owner's key, not a product feature.**
- What: Locus has an MCP server, but it acts "as Cole (owner)". Six of eight competitors ship MCP to every paying customer.
- Where: `account-health/worker/src/mcp.js` (exists, 1 match in today's grep). The locus MCP server note in this session says every write is logged as the owner.
- Why: "works inside Claude and ChatGPT" is now on StoreHero's, Lifetimely's, Polar's and Northbeam's pricing pages.
- Fix: per person tokens scoped to their brands and role. Read-only by default. Writes only for roles allowed to approve. Meter AI use per tenant (Triple Whale pauses at 100 percent of the allowance).
- Size: M. UNVERIFIED (I did not read `mcp.js` beyond confirming it exists).

**T12. The attribution rule is fixed and not labelled per number.**
- What: every attributed number is Triple Whale last platform click. Competitors show the model and window beside the number and let you switch.
- Where: `profit/CLAUDE.md` "Name the SOURCE on every ROAS" rule. `STATUS.md:154` item 8 (TikTok page mixes "TikTok's own count" and "sales, Triple Whale").
- Why: "attribution I cannot check" is the top Triple Whale complaint. Locus's plain "who says so" label is a strength, but only if it is on every tile.
- Fix: the kit `kpi` already has `src`. Make it required for any sales, ROAS or cost per sale tile. One setting per brand: sales source (Shopify last click, Triple Whale, platform). No model switcher.
- Size: S. VERIFIED.

**T13. A brand owner cannot see whether data is fresh.**
- What: "Platform status" is team only and sits in the agency menu.
- Where: `profit/v5/menu.js:112`.
- Why: stale or missing data is the second most common complaint class (Triple Whale Trustpilot: "entire order blocks missing"). A brand edition user needs to see what is connected and when it last synced.
- Fix: show each connection's last sync on Brand settings > Integrations, and make that tab visible to the brand owner role.
- Size: S. VERIFIED.

**T14. The agency's name and one season are in the code.**
- What: the org name is a constant, and it names a menu group. "Black Friday" is a fixed menu line in both menus. The role model is three fixed roles.
- Where: `profit/v5/config.js:10` (`ORG_NAME = 'Mobius Digital'`), `profit/v5/menu.js:109` (group label from `ORG_SHORT`), `menu.js:66` and `:97` (Black Friday lines), `menu.js:131-136` (`owner | team | client`).
- Why: nothing may be hard coded to one agency. Triple Whale's partner login already has Owner, Admin, Marketer plus client-side approve and revoke.
- Fix: org name from the tenant record at boot. Rename the season line to the tenant's current season from Offers, hidden when none. Roles are covered in `round10/people-tasks.md`; not repeated here.
- Size: S. VERIFIED.

**T15. The demo mode shows real client names, in a public repo.**
- What: sample mode uses the real brand names Dartee Golf, Bonk, Lucky and Grunk. The repo is public on GitHub.
- Where: `profit/v5/STATUS.md:152` item 7. Fixtures at `profit/v5/pages/_sample/brands.json` and `pages/<line>/_sample/*.json` (paths from `README.md:37` and `:118`; files not opened).
- Why: `?sample=1` is the natural sales demo (AgencyAnalytics ships "Sales Demo Dashboards"). It cannot name real clients. If the fixture numbers were copied from live data, client figures are public today.
- Fix: one fictional brand set with made-up numbers, used by every fixture. Check each `_sample` file for real figures before the next push.
- Size: S. Names VERIFIED. Whether the numbers are real is UNVERIFIED.

## 6. What Locus has that they do not (its edge)

"Built" refers to the live app unless v5 is named. Most v5 routes are still the Coming page (`STATUS.md:13`: 18 of 113 built).

**E1. Suggestions you approve, with a change log and undo, per platform.**
- Where: `menu.js:38` (Meta > Suggestions, Load ads, Changes made), `:41` Google, `:44` TikTok. Change Log with undo per the user's memory notes and `profit/CLAUDE.md`.
- Why it matters: Triple Whale only added "Actions" on its Automate plan. Northbeam, Polar, Lifetimely, Peel, Daasity and StoreHero do not write to ad accounts. StoreHero's "ranked actions with owners" is a list, not a button.
- Keep: the approve step and the undo. Size: none. VERIFIED menu; live behaviour UNVERIFIED today.

**E2. The agency layer.**
- Where: `menu.js:81-119`: Today across all brands, To send, Shared links, Client list, Requests, Meetings (Agenda, Pre-read, Run, Past), Money (Billing, Margin), Team, client role trimming at `:134-138`, client phone tabs at `:181-187`.
- Why it matters: none of the eight has client logins with a trimmed menu, meetings, requests or agency margin. StoreHero's agency plan is a price, not a feature set.
- VERIFIED menu. Only Meetings Agenda and Pre-read are built in v5 (`STATUS.md:97-98`).

**E3. The creative pipeline in the same app as the numbers.**
- Where: `menu.js:52-62`: Creative review, What works (Learned, Hooks, Ad type, Copy, Angles, Landing pages, Competitors), Production board, Creators, Library.
- Why it matters: the eight stop at "which ad won". Brief to asset to live ad to result is a different purchase today (Motion, Atria, Foreplay, Frame). VERIFIED menu.

**E4. Calendar, Offers and a season plan that derive their own tasks.**
- Where: `menu.js:63-68`. Engine described in `profit/CLAUDE.md` Season section (`tasksFor()`).
- Why it matters: no tool here knows what the brand is selling next week. It also feeds chart notes (T10) for free. VERIFIED.

**E5. A plan the client agreed to, and pace against it.**
- Where: `menu.js:22-23` (This month: Pace, Week by week, Profit, Plan). Rules in `profit/CLAUDE.md` (pro-rated goals, the miss split into spend gap and MER gap).
- Why it matters: Daasity has "Flash vs Plan" and StoreHero a forecast builder. Neither has a sign-off or explains a miss. VERIFIED.

**E6. Reports written for a client, with what was done.**
- Where: `menu.js:69-73` (Reports, Documents, Requests), `:100` To send. Frozen snapshots per `profit/CLAUDE.md`.
- Why it matters: the eight send dashboards. Agencies still write the weekly note by hand. VERIFIED.

**E7. Every channel in one menu, each with the same five tabs.**
- Where: `menu.js:33-51`: Meta, Google, TikTok, Amazon, Email & SMS, each Overview, Live now, Top, Suggestions, Changes.
- Why it matters: competitors group by their own product names (Sonar, Compass, Apex). Locus groups by platform and question. That is also their most common usability complaint (Northbeam learning curve). VERIFIED.

**E8. No contract trap is possible.**
- Why it matters: the loudest complaints are price rising with revenue and 12-month terms. A flat price per brand, month to month, is a selling line by itself. Opinion, not a code finding.

## 7. What to deliberately skip

| # | Skip | Why | Evidence |
|---|---|---|---|
| S1 | Own pixel and multi-touch models | It is the top complaint source for the two biggest tools and their biggest cost. Use Shopify last click by default, plug in Triple Whale or Northbeam when a brand has it. | G2 and Trustpilot summaries, UNVERIFIED. `round8/gameplan.md:262` already parks it. |
| S2 | MMM and incrementality tests | Sold only above about $10M revenue (Triple Whale Compass) or as Enterprise add-ons (Northbeam). Not the Locus buyer. | VERIFIED Northbeam page |
| S3 | SQL editor, warehouse sync, Snowflake access | Analyst features. Locus's buyer is an owner or a buyer, not an analyst. | VERIFIED Peel page |
| S4 | Drag and drop dashboard builder | Fixed good pages beat a builder at this size. Offer pinned tiles on Home at most. | `market.md:421` |
| S5 | A peer benchmark network | Varos, the one company that sold only this, is off the Shopify App Store and its site now sells something else. Show published numbers with a source instead (T9). | VERIFIED |
| S6 | Server-side conversion feeds (Sonar, Apex, Advertising Signals) | Needs the pixel in S1. Shopify's own Meta and Google channels already send server events. | UNVERIFIED |
| S7 | Predictive LTV | Lifetimely's feature. Small brands do not have the order count for it to be right. Show measured LTV at 30, 60, 90 days. | VERIFIED listing |
| S8 | Audience push to Klaviyo and Meta | Peel and Polar do it. Useful later, not expected on day one. Revisit after T1 to T6. | VERIFIED Peel page |
| S9 | Retail store and wholesale data | Daasity's ground. Different buyer. | VERIFIED home page |
| S10 | Pricing by store revenue or by seat | Revenue bands are the most named complaint. Nobody charges per seat, so do not start. | VERIFIED pricing pages |
| S11 | A native phone app | Peel is faulted for having none, but the v5 phone tab bar (`menu.js:166`) covers it. | VERIFIED menu |
| S12 | AI image and landing page makers as a selling point | Triple Whale bundles them on Automate. Locus already has Studio for its own team. Do not put it on the pricing page until it is good. | UNVERIFIED |

## 8. Pricing, as a suggestion only

Opinion built from section 4. Not a finding.

- **Brand edition.** Flat price by revenue band, month to month, unlimited people, no pixel. Sits between Lifetimely ($49 to $299) and StoreHero ($179 to $899). Do not go near Polar ($750) or Triple Whale without a pixel.
- **Agency edition.** A base that includes 3 brands, then a price per extra brand. StoreHero's $399 + $130 is the only public anchor, and it has no client logins, no pipeline and no actions. Client logins free and unlimited.
- **Trial.** Starts when the first data has loaded, not at sign-up (Peel).
- **AI.** Include a monthly allowance and show the meter. Triple Whale pauses Moby at 100 percent; users will accept that if they can see it coming.
- **Free tier.** Consider the StoreHero shape: ad reports free, store profit paid. It needs only the ad connections Locus already has, and gets around T2 for the first visit.

## 9. Sources

Read today (VERIFIED where cited):

- https://northbeam.io/pricing
- https://www.storehero.ai/pricing
- https://apps.shopify.com/storehero-profit-analytics
- https://apps.shopify.com/polar-analytics
- https://apps.shopify.com/lifetimely-lifetime-value-and-profit-analytics
- https://peelinsights.com/pricing
- https://www.daasity.com/
- https://apps.shopify.com/triplewhale-1 (not available on the store)
- https://apps.shopify.com/varos (not available on the store)
- https://www.varos.com/pricing (now a different product)
- https://getkanal.com/blog/triple-whale-pricing (third party, a vendor in another category)

Search summaries only (UNVERIFIED):

- https://www.g2.com/products/triple-whale/reviews
- https://www.trustpilot.com/review/triplewhale.com
- https://www.g2.com/products/northbeam/reviews
- https://kb.triplewhale.com/en/articles/13267960-triple-whale-partner-platform-complete-feature-guide
- https://kb.triplewhale.com/en/articles/5677051-getting-started-onboarding-to-triple-whale
- https://pricingsaas.com/companies/peelinsights/diffs/2026W19
- https://www.g2.com/products/daasity/reviews
- https://apps.shopify.com/reviews/909656 (Lifetimely reviews)

Could not be read: https://www.daasity.com/pricing (404). No Reddit thread was opened.

Locus files read: `profit/v5/README.md`, `profit/v5/STATUS.md`, `profit/v5/menu.js`, `profit/CLAUDE.md` (first part), `docs/locus-audit-2026-11-23/market.md`, `round3/tw-dependency.md:1-45`. Grep only: `profit/v5/config.js` (lines 4-12), `account-health/worker/src/leaks.js`, and counts across both workers.
