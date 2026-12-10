# Round 2: what analytics tools call things, against the Locus "Results" labels

Date: 2026-11-23. Adds to `docs/locus-audit-2026-11-23/market.md` (which listed features and modules, mostly not menus) and to the label doubts table in `gameplan.md:236-252`. It does not repeat them.

## How to read this

Every menu below carries one of three tags:

- **[read]** = I opened the vendor's own page today and the labels are quoted from it.
- **[search]** = from a search summary of the vendor's own help page. The page itself refused the fetcher (403 or 404). Labels are probably right, order may not be.
- **[memory]** = from my own knowledge of the product, not re-checked today. Treat as a guess.

Limits, said plainly:

- Nobody outside a logged-in account can see these apps' real sidebars. Help docs are the best public stand-in. Where a help centre names its sections after the app's report groups (Lifetimely, Northbeam, Shopify) I treat that as the menu. That is an inference.
- Triple Whale's help centre (kb.triplewhale.com) and blog returned 403 again, same as round 1 (`market.md:18`). This time a search summary of its own navigation guide gave the workspace names, and the Triple Whale docs connector gave the page names used in its FAQ titles.
- Polar Analytics and Varos: I could not get a menu from any first-party page. What is below is thin and marked.
- Mobius pays for Triple Whale and every client uses Shopify admin. Ten minutes logged in to each would replace every [search] and [memory] tag for those two. That is the cheapest way to finish this.

---

## 1) Each tool's menu

### Shopify admin and Shopify Analytics (the one every client already knows)

- Left sidebar, top level: Home, Orders, Products, Customers, Marketing, Discounts, Content, Markets, Finance, Analytics, then Sales channels and Apps, Settings at the foot. **[memory]** for the full list and order. Shopify's own overview page only confirms "orders, products, customers, analytics and reports, marketing and promotions, and discounts", then "Sales channels and apps", then "Settings", and says Home shows sales and traffic, tasks and tips. **[read]** https://help.shopify.com/en/manual/shopify-admin/shopify-admin-overview
- The sidebar also holds an "Alerts" feed, and Sidekick opens from every page. **[search]** same page.
- Under Analytics: the overview dashboard (metric cards, "today compared to yesterday" by default), **Reports**, **Live View**. **[read]** https://help.shopify.com/en/manual/reports-and-analytics/shopify-reports/overview-dashboard and https://help.shopify.com/en/manual/reports-and-analytics/shopify-reports/live-view ("go to Analytics > Live View").
- Report categories, verbatim: Acquisition reports, Behavior reports, Customers reports, Finance reports, Fraud reports, Inventory reports, Marketing reports, Order reports, Profit reports, Retail sales reports, Sales reports. **[read]** https://help.shopify.com/en/manual/reports-and-analytics/shopify-reports/report-types/default-reports
- Live View tiles, verbatim: Visitors right now, Total sales, Total sessions, Total orders, Top locations, Customers, Top products, Customer behavior (Active carts, Checking out, Purchased). **[read]** live-view page above.
- Shopify lets you set targets on metrics in reports. **[read]** overview-dashboard page ("Setting targets for metrics in your Shopify reports").

### Triple Whale

- Sidebar, top down: business selector, Moby, workspaces, then Data, Help, Settings at the foot. **[search]** https://kb.triplewhale.com/en/articles/12117524-a-guide-to-triple-whale-s-navigation
- "Core Workspaces", verbatim: **Summary**, **Marketing Acquisition**, **Creative Analysis**, **Website Conversion**. They cannot be deleted, only hidden per user ("Customize Navigation"). **[search]** same article.
- Multi-store view is now called **Portfolio View** (article title: "Managing Multiple Businesses: Portfolio View"; it used to be Pods View). **[search]** https://kb.triplewhale.com/en/articles/6224580-managing-multiple-shops-multi-shop-view
- Page names Triple Whale uses in its own FAQ titles: "Summary Page", "Cohort Page", "LTV Cohorts", "Pixel Report (Pixel > All)", "Ads Breakdown (Pixel > Ads > TikTok)", "Attribution Page", "Web Analytics", "Product Analytics", "Affluencer Hub". **[read]** via the Triple Whale docs connector, for example https://triplewhale.readme.io/v1.0/docs/why-is-my-ncpa-on-the-summary-page-different-from-the-ncpa-in-the-cohort-page and https://triplewhale.readme.io/v1.0/docs/why-do-tiktok-shop-purchases-show-a-different-number-in-the-pixel-report-pixel-all-compared-to-the-ads-breakdown-pixel-ads-tiktok
- Older menu (undated blog post, before workspaces): Pods View, Metrics, Product Analytics, Product Journeys, Cart Analysis, Pixel, with Creative Cockpit under Pixel; settings on a gear at the foot. **[search]** https://www.triplewhale.com/blog/new-look
- What I could not confirm: where Cohorts, Product Analytics and Benchmarks sit inside today's workspaces.

### Northbeam

- Main pages, verbatim from the docs index: **Overview** (Home Page), **Attribution** (Home Page) containing **Sales**, **Creative Analytics**, **Product Analytics**, **Orders**; **Metrics Explorer**; **Subscription Analytics**; plus Profit Benchmarks and Northbeam AI as features. **[read]** https://docs.northbeam.io/llms.txt and https://docs.northbeam.io/docs/navigating-northbeam
- Overview is "the first page you see when you log in". It is tiles you add and rearrange, with model, window, "Accounting Modes" (Cash Snapshot, Accrual Performance), Granularity, Time Period, Time Comparison. **[read]** https://docs.northbeam.io/docs/overview-page
- Note: Northbeam's "Sales" page is not what sold. It is the attribution table (spend and revenue by channel, campaign, ad). **[read]** navigating-northbeam page.
- Sales has saved views in a top-left dropdown. **[read]** same page.

### Lifetimely (AMP)

- Help centre sections, which match the app's report groups: Profit Agent, Cost & Expenses, **Profit & Loss Reports**, **Lifetime Value Reports**, **Customer Behavior Reports**, **Attribution Reports**, App Integrations, Amazon, **Dashboards & Custom Metrics**. **[read]** https://help.useamp.com/category/640-lifetime-value-reports
- Inside Lifetime Value: LTV Cohort Report, Subscriptions Report, Predictive LTV, LTV Drivers. Path given in its own article: left-side menu > "Lifetime Value" > "Cohorts". **[read]** same page; **[search]** https://help.useamp.com/article/1124-ltv-cohort-report-overview
- App store wording: "P&L report", "Customer Lifetime Value", "Dashboards", "Reports", "Daily profit & loss", "Benchmarks", "Sales Forecast reporting". **[read]** https://apps.shopify.com/lifetimely-lifetime-value-and-profit-analytics

### Peel Insights

- Named places in the app: **Home Page** (it is the RFM view), **Dashboards** ("click on Dashboards in the navigation"), **Magic Dash**, **Audiences** (Overview, Overlap, Traits, Filters), **Explore** and **Slices**, **Goals**, **Template Library**, Daily Reports. **[read]** https://help.peelinsights.com/llms.txt , https://help.peelinsights.com/docs/rfm-analysis , https://help.peelinsights.com/docs/explore ; **[search]** https://help.peelinsights.com/docs/magic-dashboards
- Report names: Customer Cohorts, Weekly Cohorts, Repurchase Rate, RFM Analysis, Product Performance, Market Basket Analysis, Customer Purchasing Journey, Channel Attribution, Marketing Metrics, Subscription Analytics. **[read]** https://www.peelinsights.com/product
- Explore's field groups: Customers, Orders, Attribution, Products, Marketing, Subscriptions (plus tag groups). **[read]** explore page.
- I could not get the literal sidebar order.

### StoreHero

- App tabs, verbatim: **Dashboard**, **Chat**, **Metrics**, **Reports**, **More**. **[read]** https://storehero.ai/
- Features: Unified Dashboard, Profit Agent, **Goals & Forecasting**, **Profit Reporting** (has a **P&L** tab), Profit Lifetime Value, Agent Reports, AI Search. **[read]** same page.
- View names seen on the page: Profit Overview, Goal performance, Key goals, "Pacing, September", and for agencies **Client health** under "Track every client's profit against target". **[read]** same page.
- Agents: **Spend Advisor**, **Weekly Action Plan**, New Customer Offer Analyst, Inventory Checker, Creative Strategist, **Daily Anomaly Alert**. **[read]** same page.
- Report families on its Shopify listing: Ad Performance Reports, Web Analytics Reports, SEO Reports, Sales & Profit Reports, Marketing Reports, Profit LTV, Profit by Order / Product / Country, Forecasting & Goal Tracking. **[read]** https://apps.shopify.com/storehero-profit-analytics

### Daasity

- Flash dashboards, verbatim: **Daily Flash**, **Daily Flash vs. Plan**, **Weekly Flash**, **Hourly Flash**. **[read]** https://help.daasity.com/core-concepts/dashboards/report-library/ecommerce-performance/flash-dashboards
- They sit in Report Library > **Ecommerce Performance** ("key metrics to track Product Performance and Revenue"). **[read]** https://help.daasity.com/core-concepts/dashboards/report-library/ecommerce-performance
- The rest of the library (inventory, repurchase rate, site funnels, LTV and RFM, omnichannel) is as listed in round 1 (`market.md:52`). I could not open the full list today; the page came back empty.

### Polar Analytics

- No sidebar found on any first-party page. The help centre groups by job: paid marketing, retention marketing, merchandising (products and inventory), attribution, and "Custom Analytics" (Custom Dashboards, Tables, Charts, **Key Indicator Sections**). **[search]** https://intercom.help/polar-app/en
- "Custom Reports" was renamed **Custom Tables & Charts**. **[search]** https://intercom.help/polar-app/en/articles/5973031-understanding-custom-reports
- Other named places: Home, Connections (connectors), Ask Polar, Alerts, Goals, Custom Metrics, Custom Dimensions. **[search]** https://intercom.help/polar-app/en/articles/12803344-getting-started-with-polar and https://intercom.help/polar-app/en/articles/7834432-user-roles-permissions
- Round 1 had its dashboard library as P&L, Acquisition, Retention, Merchandising (`market.md:44`). Nothing today contradicts that.

### Varos

- No menu found. Its public pages only describe one dashboard filtered to a "Default Peer Group", with filters for vertical, sub-vertical, spend level and AOV range, and a weekly snapshot email. **[search]** https://varos.com/blog/varos-dashboard-v2 and https://varos.com/blog/filter-by-sub-vertical . The help article 404'd.
- The word it owns is **Benchmarks**, and the question "did peers see the same highs and lows". **[search]** same.

---

## 2) The words the market agrees on

Counted across the nine tools above (only labels I could source):

| Idea | Word most tools use | Who | Odd ones out |
|---|---|---|---|
| First page | **Home** / **Overview** / **Summary** / **Dashboard** | Shopify and Peel say Home, Northbeam Overview, Triple Whale Summary, StoreHero Dashboard | Daasity "Daily Flash" |
| Profit | **P&L** or **Profit & Loss** | Lifetimely, StoreHero, Polar, Shopify ("Profit reports", "Finance reports") | none say "Kept" |
| Plan against actual | **Goals**, **Targets**, **Pacing**, **vs. Plan** | StoreHero, Peel, Polar, Shopify, Daasity | nobody names it after a time period |
| Customers over time | **Lifetime Value**, **Cohorts**, **Retention** | Lifetimely, Triple Whale, Peel, Polar | Shopify uses "Customers" for the customer list |
| What sold | **Sales**, **Products** / **Product Analytics** | Shopify, Triple Whale, Northbeam, Peel | Northbeam's "Sales" means attribution |
| Site funnel | **Website Conversion**, **Web Analytics**, **Behavior** | Triple Whale, StoreHero, Shopify | |
| Which channel got the sale | **Attribution** | Triple Whale, Northbeam, Lifetimely, Peel, Polar | Triple Whale's workspace is "Marketing Acquisition", Shopify "Acquisition" |
| Us against others | **Benchmarks** | Triple Whale, Northbeam, Lifetimely, Varos, Klaviyo | |
| Things that need attention | **Alerts**, **Action Plan**, **Advisor** | Shopify, Polar, Northbeam, StoreHero | nobody says "Leaks" |
| All stores at once | **Portfolio View**, **Client health**, Multi-store | Triple Whale, StoreHero | |

Two patterns matter more than any single word:

1. **Menu items are subjects, not time periods.** Every tool names pages after a thing (Profit, Customers, Products, Website). Time is a control on the page (date picker, "today compared to yesterday"). Daasity's Flash is the one exception, and it still says what it is first ("Flash") and when second ("Daily").
2. **The market does not write for clients.** "Attribution", "Cohorts", "Accounting Modes", "Key Indicator Sections", "Slices" are analyst words. Shopify is the only one written for an owner, and it is the one Locus clients open every day. Where Locus has to pick, Shopify's word is the safest, the analyst tools' word is the riskiest.

---

## 3) Locus "Results" labels, one by one

Locus labels are from `gameplan.json` (menu.brand) and `gameplan.md:175-180`.

### Home (verdict: keep, it is the best word available)

- Locus: "Home: How the brand is doing, what we did, what we need." (`gameplan.md:175`)
- Market: Home (Shopify, Peel), Overview (Northbeam), Summary (Triple Whale), Dashboard (StoreHero), Daily Flash (Daasity).
- Ours is as clear or clearer. Shopify's Home does the same job (numbers, tasks, tips), so a client already knows what "Home" means. "Summary" and "Overview" promise numbers only; the Locus page also holds "what we did" and "waiting on you", which "Home" covers and those words do not.
- Nothing to change.

### Month (verdict: the weakest of the six. Change it)

- Locus: "Month: This month against the plan: revenue, ad spend, MER, profit." Tabs: This month, Plan, Profit, Costs. (`gameplan.md:176`)
- Market: P&L / Profit & Loss Reports (Lifetimely, StoreHero), Goals & Forecasting, "Pacing, September", Goal performance (StoreHero), Daily Flash vs. Plan (Daasity), Profit reports and Finance reports (Shopify).
- Ours is worse, for four reasons:
  1. It is a time period next to four subjects (Customers, Sales, Website, Leaks). A client looking for profit or for the plan has no reason to open "Month". No tool sourced here names a page after a period alone.
  2. The first tab repeats the parent: Month > This month.
  3. The same page is "This month" in the agency menu and "Month" in the brand menu (`gameplan.json` menu.agency vs menu.brand). One thing, two names.
  4. The tab is "Profit" but the gameplan's own rule is that the bottom line is always called "Kept" (`gameplan.json` renames, last row). So the menu says Profit and the page says Kept.
- Choices to show Cole in the mock (my pick first; this is judgment, not data):
  - **Profit** with tabs **This month, Plan, P&L, Costs**. Matches what Lifetimely, StoreHero and Shopify call it. Client knows what is behind it.
  - **This month** in both views, tabs **Pace, Plan, P&L, Costs**. Keeps the time framing but fixes 2 and 3.
  - **Plan and profit**. Says both jobs, longer.
- On "Kept": no tool uses it. They say Net profit, Contribution margin or P&L. "Kept" is plain and I would not drop it, but the first time it shows on a page it needs "(net profit)" beside it, or a client who also reads Triple Whale will not match the two. That is a guess about clients, not something I tested.

### Customers (verdict: keep the label, fix one tab)

- Locus: "Customers: Is a customer worth more than they cost to get?" Tabs: Overview, Cohorts, Repeat orders. (`gameplan.md:177`)
- Market: Lifetime Value Reports and Customer Behavior Reports (Lifetimely), Cohort Page / LTV Cohorts (Triple Whale), Customer Cohorts, RFM, Audiences, Repurchase Rate (Peel), Retention (Polar), Customers reports (Shopify).
- Ours is clearer than "Retention", "Cohorts" or "LTV" as a menu word. One risk: in Shopify, "Customers" is the list of people. A client may expect to look someone up. The purpose line handles it. Keep.
- The tab "Cohorts" is the market's word and an analyst's word. A client reads it cold. Options: **Lifetime value** (Lifetimely's word, and the thing the table actually shows), or **By first order month** (says what the rows are). I would use "Lifetime value". Guess, not tested.
- "Repeat orders" is clearer than the market's "Repurchase Rate" and "Customer Purchasing Journey". Keep.

### Sales (verdict: keep the label, fix two tabs)

- Locus: "Sales: What sold, to new and returning buyers, day by day." Tabs: Sales, Products, Stock (Lucky). (`gameplan.md:178`)
- Market: Sales reports and "Total sales" (Shopify), Product Analytics (Triple Whale, Northbeam), Product Performance (Peel), Ecommerce Performance (Daasity).
- Ours matches Shopify exactly and is clearer than the old "Store". Keep. Worth knowing: in Northbeam "Sales" means the ad attribution table. Not a problem for clients (none use Northbeam, as far as I know), but a buyer hired from a Northbeam shop would misread it once.
- Tab "Sales > Sales" repeats the parent. Call the first tab **By day** or **Overview**.
- "Stock" is plain English, but Shopify's word is **Inventory** (sidebar and "Inventory reports"), and the client sees that word daily. I would use Inventory so the two screens match. Low stakes, Lucky only.

### Website (verdict: keep, clearer than the market; one tab is unclear)

- Locus: "Website: Where visitors drop between landing and buying." Tabs: Funnel, Pages, Search. (`gameplan.md:179`)
- Market: Website Conversion and Web Analytics (Triple Whale), Behavior reports and Online Store (Shopify), Web Analytics Reports and SEO Reports (StoreHero), site funnels (Daasity).
- Ours is clearer than "Behavior" and shorter than "Website Conversion". Keep.
- Tab "Search" can mean three things: search on the store, Google organic (Search Console), or Google Ads search terms. The gameplan means Search Console (`gameplan.md:420`, `gameplan.md:933`), and "Search terms" is also a section of Leaks and a block under Ads > By platform > Google (`gameplan.md:210`). Rename the tab **Google search** (or **SEO**, StoreHero's word). "Google search" is plainer.
- "Funnel" is the market's word too (Clarity, Daasity, Lifetimely "Funnel analysis"). Fine.

### Leaks (verdict: nobody else uses it. Clear, but check the tone with clients)

- Locus: "Leaks: Where money is being lost, ranked, with the fix." Sections: Ads, Search terms, Website, Email. (`gameplan.md:180`)
- Market: Alerts (Shopify sidebar, Polar, Northbeam), Daily Anomaly Alert, Weekly Action Plan, Spend Advisor (StoreHero), Radar: scale / iterate / leave alone (Atria, `market.md:74`). No tool sourced here has a page that prices the problems and ranks them, which is what Leaks does. So there is no market word for the same thing, only for the neighbours.
- Is ours clearer? Clearer than "Alerts" or "Insights": one word, concrete, and it says money. Two risks, both guesses:
  1. It is client-visible, and it reads as "money lost on the agency's watch". The market frames the same list as things to gain (Action Plan, Advisor, opportunities). The gameplan's own second choice, "Lost money" (`gameplan.md:247`), makes that worse, not better.
  2. It sits beside Ads > Suggested changes, which is also a list of fixes. A client could ask which list is the real one. The difference (Leaks = found problems with a price, Suggested changes = ad account moves waiting for a yes) is not in either name.
- Choices for the mock: **Leaks** (keep), **Fixes**, **Opportunities**. I would keep Leaks, drop "Lost money" as the second choice and show "Fixes" instead, since "with the fix" is already the page's promise. Whatever the word, the number must stop double counting first (`gameplan.md:541`, `gameplan.md:837`), or the label will not be the thing a client remembers.

---

## 4) Things this turned up outside the six labels

Short, because other round 2 reports own these areas.

- **The group word "Results"** sits near "Reports" (rail group) and "Ad results" (Ads tab): three R words for three different things, and "Results" is also Meta's own column name for an ad's outcomes. Shopify's word for the group is "Analytics"; StoreHero's is "Metrics". "Results" is plainer than both, so I would keep it and rename the tab instead: "Ad results" to **Best ads** or **Top ads** (Motion's "Top Performing", `market.md:57`). The gameplan already flags this pair (`gameplan.md:246`).
- **"Us or everyone"**: every tool that answers this question calls it **Benchmarks** (Triple Whale, Northbeam, Lifetimely, Varos, Klaviyo). "Us or everyone" is the oddest wording in the menu. It is agency only, so the analyst word is safe here. The gameplan's second choice "Market check" (`gameplan.md:241`) is also better than the first.
- **"All brands"**: Triple Whale renamed its multi-store view to "Portfolio View", the word the gameplan dropped (`gameplan.json` renames, "Portfolio"). "All brands" is still plainer. StoreHero's agency page is "Client health", which is already a Locus tab under Clients > All clients. No change.
- **Compare default**: Shopify's dashboard opens on "today compared to yesterday". If Locus Home opens on a different default, a client comparing the two screens will see different numbers and blame one of them. Worth stating the default on the page. (I did not check what Locus Home defaults to.)
- **Targets on a tile**: Shopify, StoreHero, Peel and Polar all let the user set a target on a metric and show pace against it. Locus has goals in Brand settings > Goals and ad rules; the market puts the goal on the tile itself.
- **Hide what you do not use**: Triple Whale lets each user hide workspaces without changing anyone else's menu. That is a cheaper answer to "24 items is too many" (`gameplan.md:1357`) than merging pages.

---

## 5) What I would put in front of Cole

One mock screen, the brand rail's Results group, with a tap choice on each row where there is a real question:

| Row | First choice | Second choice | Why it is a question |
|---|---|---|---|
| Month | Profit | This month | Only time-period label in the group; market says P&L / Profit |
| Month > tabs | This month, Plan, P&L, Costs | Pace, Plan, P&L, Costs | First tab repeats the parent; "Profit" tab clashes with "Kept" |
| Customers > Cohorts | Lifetime value | By first order month | Analyst word on a client page |
| Sales > Sales | By day | Overview | Tab repeats the parent |
| Sales > Stock | Inventory | Stock | Shopify says Inventory |
| Website > Search | Google search | SEO | "Search" means three things in Locus |
| Leaks | Leaks | Fixes | Tone on a client page; no market word exists |

No change proposed: Home, Customers, Sales, Website, Results.

To finish the evidence: open Triple Whale (any Mobius store) and one client's Shopify admin, screenshot the sidebar and the Analytics sub menu. That turns every [search] and [memory] tag for the two tools clients actually see into [read].

## Sources

- Shopify: https://help.shopify.com/en/manual/shopify-admin/shopify-admin-overview , https://help.shopify.com/en/manual/reports-and-analytics/shopify-reports/report-types/default-reports , https://help.shopify.com/en/manual/reports-and-analytics/shopify-reports/overview-dashboard , https://help.shopify.com/en/manual/reports-and-analytics/shopify-reports/live-view
- Triple Whale: https://kb.triplewhale.com/en/articles/12117524-a-guide-to-triple-whale-s-navigation (search summary only), https://kb.triplewhale.com/en/articles/6224580-managing-multiple-shops-multi-shop-view (search summary only), https://www.triplewhale.com/blog/new-look (search summary only), https://triplewhale.readme.io/v1.0/docs/why-is-my-ncpa-on-the-summary-page-different-from-the-ncpa-in-the-cohort-page , https://triplewhale.readme.io/v1.0/docs/why-do-conversions-in-web-analytics-not-match-the-pixel-report
- Northbeam: https://docs.northbeam.io/llms.txt , https://docs.northbeam.io/docs/navigating-northbeam , https://docs.northbeam.io/docs/overview-page
- Lifetimely: https://help.useamp.com/category/640-lifetime-value-reports , https://help.useamp.com/article/1124-ltv-cohort-report-overview , https://apps.shopify.com/lifetimely-lifetime-value-and-profit-analytics
- Peel: https://help.peelinsights.com/llms.txt , https://help.peelinsights.com/docs/explore , https://help.peelinsights.com/docs/rfm-analysis , https://help.peelinsights.com/docs/magic-dashboards , https://www.peelinsights.com/product
- StoreHero: https://storehero.ai/ , https://apps.shopify.com/storehero-profit-analytics
- Daasity: https://help.daasity.com/core-concepts/dashboards/report-library/ecommerce-performance/flash-dashboards , https://help.daasity.com/core-concepts/dashboards/report-library/ecommerce-performance
- Polar: https://intercom.help/polar-app/en , https://intercom.help/polar-app/en/articles/5973031-understanding-custom-reports , https://intercom.help/polar-app/en/articles/7834432-user-roles-permissions (all search summaries only)
- Varos: https://varos.com/blog/varos-dashboard-v2 , https://varos.com/blog/filter-by-sub-vertical (search summaries only)
- Locus: `docs/locus-audit-2026-11-23/gameplan.json` (menu, renames), `docs/locus-audit-2026-11-23/gameplan.md:175-180, 210, 236-252, 420, 541, 837, 933, 1357`, `docs/locus-audit-2026-11-23/market.md:18, 44, 52, 57, 74`
