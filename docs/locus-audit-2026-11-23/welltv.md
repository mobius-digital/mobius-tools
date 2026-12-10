# Outside reference 1: WelLTV by Well Copy

Audit date: 2026-11-23. Read-only research. Nothing in the repo was changed.

## How this was checked

- Article: https://www.inboxnewsletter.com/p/introducing-welltv (Max Sturtevant, July 10, 2026). Read in full from the saved HTML.
- Screenshots: the article has only 5 product images (not "many"). All 5 were downloaded to `scratchpad/audit/welltv-dl/` (img1 to img5) and viewed. img6 and img7 are newsletter banners, not product.
- Shopify App Store listing `apps.shopify.com/welltv`: fetched. Launched June 18, 2026. Free. Developer Well Copy (Vancouver, WA).
- wellcopy.net home page: fetched. It does not mention WelLTV at all.
- Gamma deck (2026 Well Copy Slide Deck): returned HTTP 403. NOT READ. Everything about the deck is UNVERIFIED.
- Web search (2 queries): no other public write-up, demo video, podcast or LinkedIn post found. UNVERIFIED whether any exist.
- Locus side: "from code" only (profit/index.html, profit/worker/src/worker.js, account-health/worker/src/klaviyo.js). I did NOT call the Locus MCP, so every statement about what real brands show is UNVERIFIED against live data.

Limits to keep in mind: the WelLTV menu is visible only down to "List Growth". Anything below that (the subscription section the article promises) is cut off in every screenshot.

---

## A) The exact WelLTV menu tree (from screenshots img3 and img4)

Top of rail: lightning logo + "Welltv". Under it a search box "Search..." with a Cmd+K hint.

```
PINNED (star icon)                 <- the user's own shortcuts, repeated from below
  Snapshot
  Repurchase Rate
  Well/AI            [AI badge]

AGENCY  (collapsible)
  Portfolio

ASK  (collapsible)
  Well/AI            [AI badge]

RETENTION  (collapsible)
  Snapshot
  Cohort LTV
  Cohort Breakdown
  Repurchase Rate
  Repurchase Breakdown
  Time Between Orders

EMAIL & SMS  (collapsible)
  Snapshot
  Campaigns
  Subject Lines
  Flows
  Retention
  List Growth
  ... (cut off in the screenshot. UNVERIFIED what follows)

(Likely a SUBSCRIPTIONS group below. The article says "Subscription analytics + insights"
 for Skio, Recharge, Stay. No screenshot shows its menu. UNVERIFIED.)
```

Top bar (right side): a small search button (Cmd+K), a brand switcher (blacked out in the screenshots, green outline when active), the user avatar.

Things worth noticing about the menu:
- 4 groups, each a plain noun for a subject: Agency, Ask, Retention, Email & SMS. No verbs, no internal words.
- Every item is 1 to 3 words and names the thing you will see (Cohort LTV, Time Between Orders, Subject Lines, List Growth).
- "Snapshot" is the first item of every group. Same word, same job (the one-screen summary) each time.
- A "Breakdown" page sits right after its parent (Cohort LTV then Cohort Breakdown, Repurchase Rate then Repurchase Breakdown). Summary first, detail second, as two short pages, not one long page.
- The Agency group has exactly one item (Portfolio). Everything else is about the brand picked in the top bar.
- Pinned lets each person put their 3 pages at the top.
- About 14 visible items total. Locus NAV4 has 10 groups and about 45 tabs (profit/index.html:5294-5311).

---

## B) Every feature, one line each

From screenshots (seen):

| # | Feature | What it is | Source |
|---|---|---|---|
| 1 | Retention > Snapshot | 6 KPI cards for repeat customers, with period compare and a one-sentence read. | img3, App Store |
| 2 | Time period / comparison bar | "Last 12 months" vs "Previous period", with the compared date range printed. | img3 |
| 3 | Colorize toggle | Switch that turns heat colours on or off on the page. | img3 |
| 4 | KPI card | Label, source badge ("SHOPIFY"), big number, green or red change chip, "vs" prior value, sparkline. | img3 |
| 5 | Revenue mix card | Repeat vs new share, opening with a sentence: "72.7% of revenue comes from repeat customers: this is a retention-led period." | img3 |
| 6 | Cohort LTV | "Lifetime value by signup cohort": heatmap grid, net sales per customer by month since first order. | App Store shot 2 |
| 7 | Cohort Breakdown | Cohorts cut by another field (the article says by first product bought). Layout not shown. UNVERIFIED layout. | menu + article |
| 8 | Repurchase Rate | "Repeat-purchase rates by window": tiles for 30 to 365 days plus a trend chart, new vs returning. | App Store shot 4 |
| 9 | Repurchase Breakdown | Repurchase rate by product, including same-product repurchase (seen quoted in the Slack post: "8.2% same-product repurchase against a 14.8% total 90D repurchase rate"). | menu + img2 |
| 10 | Time Between Orders | "The window to a second order": headline window ("Day 0-24"), percentile tiles, filter chips (product, cohort, subscriber or not). | App Store shot 3 + article |
| 11 | Email & SMS > Snapshot | Summary of Klaviyo and SMS. Not shown. UNVERIFIED layout. | menu |
| 12 | Campaigns | Campaign list. Article claim: shows which campaigns drive REPEAT purchases vs first-time buyers. | menu + article |
| 13 | Subject Lines | Subject line performance. Not shown. UNVERIFIED layout. | menu |
| 14 | Flows | Flow performance. Not shown. | menu |
| 15 | Retention (email) | Retention as driven by email and SMS. Not shown. UNVERIFIED. | menu |
| 16 | List Growth | List size over time. Not shown. | menu |
| 17 | Subscription analytics | Dashboards on Skio, Recharge, Stay data. Example seen: subscription conversion rate by first-purchase product (bar chart + table with first-time customers, subscription customers, conversion %). | article + img5 |
| 18 | Ask Well/AI | Chat page. "Ask across Shopify, Klaviyo, and subscriptions: every answer traced to your live data." Answers in 20 to 30 seconds. | img4 + article |
| 19 | Recent Chats panel | Left panel, count (31), time filter ("All time"), grouped by "Previous 30 days", each chat titled by its question. Closable. | img4 |
| 20 | Result as a table | Answer rendered as a titled table ("Campaign performance by send hour (Pacific time)"), heat-shaded columns, time zone named in the title. | img4 |
| 21 | New Question / follow-up | "New Question" button top right, follow-up box at the bottom, a "SINGLE-SHOT" mode badge. | img4 |
| 22 | Agency > Portfolio | All client brands in one view. Not shown. UNVERIFIED layout. | menu |
| 23 | Pinned | Personal shortcuts at the top of the rail. | img3 |
| 24 | Global search | Cmd+K search in rail and top bar. | img3, img4 |
| 25 | Brand switcher | Top right, one brand at a time. | img3, img4 |
| 26 | Role / environment chips | "internal" and "dev" chips at the bottom right of the chat. Suggests the app knows staff from client. | img4 |

From the App Store listing (claimed):
- Auto sync of orders, customers, products. Full order history backfill, so LTV is right from day one.
- Read-only. Never writes to the store. Data deleted on uninstall.
- "Revenue concentration" analysis. Not seen in any screenshot. UNVERIFIED.
- Category tags: segmentation, LTV, loyalty analysis, cohort analysis, funnel analysis, UTM tracking, heatmaps, historical analysis.

From the article (claimed):
- Pulls Klaviyo, Shopify, the subscription tool and the SMS platform into one app and cross-references them.
- "Product journey mapping" named as part of retention. No page seen. UNVERIFIED.
- Used "to drive every single retention decision" on each account.

How it is actually used (img2, img5): account managers post findings in the client's Slack channel, written as plain bullets with the numbers bold, then "Based on all of this, here are the things we can do". Charts exported from the app are attached. The app is the source. Slack is the delivery.

---

## C) Labeling and page-header conventions

Every page seen follows the same 3-line header:

1. Eyebrow in small green caps: the group name ("RETENTION").
2. Title: the menu label, word for word ("Snapshot").
3. One purpose line, under 12 words, no verbs of instruction: "Repeat-customer revenue, retention, and the LTV levers."

Ask page: icon, "Ask Well/AI", then "Ask across Shopify, Klaviyo, and subscriptions: every answer traced to your live data."

Marketing shots use the same pattern as "title = the question, subtitle = what you get":
- "Retention & lifetime value, at a glance" / "Repeat-customer revenue, repeat rates, and LTV in one view."
- "Lifetime value by signup cohort" / net sales per customer by month since first order.
- "The window to a second order" / when repeat purchases concentrate after the first order.
- "Repeat-purchase rates by window" / 30 to 365 day repurchase rates.

Other conventions:
- Filters sit in ONE bar directly under the header, each with a tiny caps label above it (TIME PERIOD, TIME COMPARISON, COMPARED RANGE).
- Every card names its data source as a chip (SHOPIFY). You never wonder where a number came from.
- Every KPI card is identical in shape. Six fit above the fold in a 3 x 2 grid.
- A card that needs reading starts with one bold sentence that gives the answer, then the chart.
- Table titles say the unit and time zone.
- Summary and detail are separate menu items, so no page is long.
- The menu label, the page title and the eyebrow always agree. There is no second name for a page.

---

## D) Clients vs team

What is known:
- "Exclusive to our team and clients only." "Every client we onboard gets access." (article)
- It installs as a private, free Shopify app on the client's store, read-only. That install is also how the data arrives.
- One app for both audiences. The only team-only area visible is the AGENCY group (Portfolio). Everything else is the same pages for one brand.
- The chat footer shows "internal" and "dev" chips, so staff sessions are marked on screen. UNVERIFIED what a client sees there.
- In practice the client gets insight by Slack from the account manager (img2, img5), with charts from the app attached. The client reply in img5 shows this lands well.

What is NOT known (UNVERIFIED): whether a client login hides Portfolio, whether clients can use Well/AI, whether clients see other menu groups, any permissions screen.

Takeaway for Locus: their split is one line in the rail. "Agency" is a labelled group that only staff see. Nothing else changes between team and client. Locus tries to do the same (AGENCY_TABS, AGENCY_ONLY, VIEW_BOTH at profit/index.html:5386-5415) but spreads agency pages across Tools, Clients, My work and Ads instead of one labelled group.

---

## E) First-pass mapping: WelLTV feature -> Locus -> gap

All Locus references are "from code". None checked against live brand data.

| WelLTV | Locus today | Gap |
|---|---|---|
| Retention > Snapshot (6 repeat KPIs + compare + sparkline) | Money > Customers leads with "Is a customer worth more than they cost to get?" (index.html:11794 renderCustomers). Money > Store has "New against returning". | No repeat-customer KPI row with period compare and sparklines. Locus "repeat share" counts orders, not people (profit/CLAUDE.md). `tw_orders` has customer_id, so people counts are possible. Size M. |
| Period vs comparison bar | Range picker exists for some tabs (RANGE_TABS). Compare-to-previous as a page control: UNVERIFIED. | Likely gap. S to M. |
| Source chip on every card | Source is stated in purpose lines and footers (e.g. TAB_PURPOSE.meta, index.html:3679). | No per-card chip. S. |
| Cohort LTV heatmap | Cohort table by first-order month with CAC and LTV:CAC (worker.js:1336 customerJourney, 1388-1396). | Table, not a month-since-first-order heat grid. S to M. |
| Cohort Breakdown (LTV by first product) | "First product -> next product" exists (customerJourney). | LTV by first product bought is not computed. UNVERIFIED, I did not find it. M. |
| Repurchase Rate by window | "Ordered again" row at 30/60/90/180/365 days in the Customers table. | No trend over time, no own page. S. |
| Repurchase Breakdown (by product, same-product) | None found. | Gap. Note: tw_orders products are add-to-cart ids, not line items (profit/CLAUDE.md), so true per-product repurchase needs Shopify orders. M to L. |
| Time Between Orders | Median days to second order only (worker.js:1371 gapMedian). | No distribution, no product filter, no "send the email on day X" read. S to M. |
| Email & SMS > Snapshot | Money > Email (index.html:7257 renderEmail; klaviyo.js:208). Cards: What Klaviyo is running, Recent campaigns, Biggest lists and segments. | Exists, but it is one page under "Money". |
| Campaigns: repeat vs first-time buyers | Recent campaigns list. | Repeat vs first-time split per campaign not found. Gap. M. |
| Subject Lines | Subject lines are pulled with campaigns "for the subject-line and send-time views" (klaviyo.js:229 comment). | A visible Subject Lines view in the Email page: UNVERIFIED. |
| Flows | flows + flows_report (klaviyo.js:223, 275). | Exists as a card, not a page. |
| Retention (email) | None found. | Gap. |
| List Growth | "Biggest lists and segments" (sizes now). | Growth over time not found. UNVERIFIED. S to M. |
| Subscription analytics (Skio, Recharge, Stay) | None. The only "subscription" code is Stripe retainer billing (account-health newclient.js). | Gap. Only matters if a Mobius brand sells subscriptions. UNVERIFIED which do. L. |
| Ask Well/AI page | "Ask" button in the top bar (index.html:2408 tbAsk), Ask Locus engine (account-health strategist.js), "Ask Locus to build it" on Dashboards (index.html:7737-7771). | Locus is arguably ahead on power. It lacks a full page with a recent-chats list and no "traced to your live data" promise line. S to M. |
| Agency > Portfolio | Agency view (S.act === 'all'): Today > Morning, renderCustomersAll "Back per dollar of ads, brand by brand" (index.html:11749). | Exists, but there is no single group in the rail called Agency. |
| Pinned | None. Only "last tab per group" memory (NAV_LAST, index.html:5339). | Gap. S. |
| Cmd+K search | Search box in the top bar (index.html:2379 v2ask). | Exists. Cmd+K shortcut UNVERIFIED. |
| Insight posted to client Slack | Daily Brief, weekly and monthly reports, Ads > Updates with client_why. | Locus is ahead here. |
| Read-only Shopify app | Mobius Digital Shopify app, submitted 11-15, waiting on review. | Same idea. In progress. |

Where Locus is far wider than WelLTV: paid media (Calls, Launch, Meta, Google, TikTok), production, Studio, calendar, season, stock, P&L, client onboarding. WelLTV is a narrow analytics app. The thing to copy is the clarity, not the scope.

---

# The five required sections

## 1) Inventory (WelLTV pages, one line each)

| Page / part | Shows | Data source | For | What you can DO |
|---|---|---|---|---|
| Pinned | 3 shortcuts | user choice | each user | pin, jump |
| Agency > Portfolio | all brands (layout UNVERIFIED) | all stores | team | pick a brand (assumed) |
| Ask > Well/AI | chat, recent chats, result tables | Shopify, Klaviyo, subscriptions | team, clients UNVERIFIED | ask, follow up, reopen old chats |
| Retention > Snapshot | 6 repeat KPIs, revenue mix sentence | Shopify | team + client | change period, compare, colorize |
| Retention > Cohort LTV | LTV heat grid by cohort | Shopify | team + client | read, filter (UNVERIFIED) |
| Retention > Cohort Breakdown | cohorts by first product | Shopify | team + client | UNVERIFIED |
| Retention > Repurchase Rate | rate by 30 to 365 day window + chart | Shopify | team + client | read |
| Retention > Repurchase Breakdown | rate by product, same-product | Shopify | team + client | UNVERIFIED |
| Retention > Time Between Orders | window to second order, percentiles | Shopify | team + client | filter by product, cohort, subscriber |
| Email & SMS > Snapshot | channel summary | Klaviyo, SMS tool | team + client | UNVERIFIED |
| Email & SMS > Campaigns | campaigns, repeat vs first-time | Klaviyo + Shopify | team + client | UNVERIFIED |
| Email & SMS > Subject Lines | subject line results | Klaviyo | team + client | UNVERIFIED |
| Email & SMS > Flows | flow results | Klaviyo | team + client | UNVERIFIED |
| Email & SMS > Retention | UNVERIFIED | Klaviyo + Shopify | team + client | UNVERIFIED |
| Email & SMS > List Growth | list size over time | Klaviyo | team + client | UNVERIFIED |
| Subscriptions (group not seen) | conversion to subscription by first product, more | Skio, Recharge, Stay | team + client | UNVERIFIED |

Everything is read-only. There is no action that changes Klaviyo or Shopify. That is the big difference from Locus, which acts (meta_write, launch, send).

## 2) Per view

WelLTV:
- Agency view: the AGENCY group, one page (Portfolio).
- One brand picked: every other page. Brand switcher top right.
- Client login: UNVERIFIED. Most likely the same rail without AGENCY.

Locus, for the matching pages (from code):
- Agency view: Customers has an all-brands version (renderCustomersAll, index.html:11749). Email has an "Each brand" card (inside renderEmail). Good.
- One brand: Money > Customers, Money > Email, Money > Store.
- Client login: sees all of these (CLIENT_TABS is "everything not in AGENCY_TABS", index.html:5388).
- Wrong-view findings:
  - TAB_WHO marks `customers`, `profit`, `plan` as 'owner' = "Shows for Cole only" (index.html:3776-3777), yet a client login can open them. The label is stale (whoChip returns '' at 3779, so it is hidden, but the map is wrong and still feeds ROLE_TABS thinking).
  - ROLE_TABS (index.html:3784) still lists a per-role rail though the role filter was removed (comment at 3778). Dead code that still names tabs.
  - Agency-only pages are scattered: Tools > Agency economics, Team workload, Team scorecard (5310), Clients group (5309), My work (5296), Ads > Launch (in AGENCY_TABS, 5386). WelLTV puts all agency pages under one word.

## 3) Problems the comparison exposes in Locus (from code)

Labels:
- "Calls" means two things. Ads > Calls is tab id `buyer` (index.html:5304). Clients > Meetings is tab id `calls` (5309). Cole reads "Calls" as a meeting, and the code agrees with him.
- "Money" holds Email, Search and Site (5300). In WelLTV, Email & SMS is its own group. Nobody looks for Klaviyo under Money.
- Group names are a mix of nouns and verbs: Today, My work, Money, Ads, Products, Make, Calendar, Reports, Clients, Tools. WelLTV uses subject nouns only.
- "All" as a tab name (Ads > All, 5304) says nothing. Its crumb is set three different ways: 'All channels' (3758), 'Accounts' (3765), 'Overview' (3768), 'All' (5291). Last one wins, but four names exist for one page.
- Crumbs disagree with the menu. `email` is ['Email and SMS', 'Klaviyo'] at 3759 and ['Money', 'Email'] at 3767 and 5293. `customers` is ['Store', 'Customers'] at 3760 and ['Money', 'Customers'] at 3767. `production` is ['Clients', 'Production'] at 3754 and ['Make', 'Pipeline'] at 3769. WelLTV has exactly one name per page.
- Menu label and page title differ: Make > Pipeline is `production`, Make > Brand is `answers`, Calendar > Season is `warlive`, Reports > Daily is `brief`.

Purpose lines:
- Locus has them (TAB_PURPOSE, index.html:3648-3699) and the rule says "Keep them ONE sentence" (3646). Many are 2 to 3 sentences and 30 to 45 words (mywork 3649, buyer 3661, scorecard 3673, customers 3683, stock 3695, drops 3697). WelLTV's are under 12 words.
- Tabs with NO purpose line in TAB_PURPOSE: morning, month, website, search, adupdates, channels, campaigns, adcreative, changes, library, inspo, production, requests, calls, tasks, ccall, guide, warlive, warplan. (Some may set their own header in their own file. UNVERIFIED per page.)

Too long, should split the WelLTV way (summary page + breakdown page):
- Money > Customers: verdict, tiles, curve, cohort table, journey, sources on one page. Split into Snapshot / Cohorts / Repeat and timing / First product.
- Money > Email: brand cards, what Klaviyo runs, campaigns, lists, Triple Whale view on one page. Split into Snapshot / Campaigns / Flows / List.
- Money > Store: day by day, new vs returning, products and refunds on one page.

Duplicates:
- New vs returning appears on Store, Customers and P&L.
- Ask lives in three places: top bar Ask, Dashboards "Ask Locus to build it", Agency settings "Ask Locus".

Dead or half-built:
- ROLE_TABS, ROLE_HOME, TAB_WHO (3774-3788) after the role filter was removed.
- `clientCan()` always returns true (5390).
- Subject line and send-time data is fetched (klaviyo.js:229) but a page for it was not found. UNVERIFIED.

Empty states: Email shows "Klaviyo is not connected for <brand>" with steps. Good, matches WelLTV's honesty about source. Subscriptions: nothing.

## 4) Data Locus has but does not show, and work still done outside Locus

Data already in Locus that could feed WelLTV-style pages (from code):
- `tw_orders` (order_id, customer_id, date, total, products_json, source). Enough for: repeat customers as PEOPLE, time-between-orders distribution, repurchase rate trend, repeat vs first-time revenue by source (email, paid, own).
- Klaviyo campaigns with subject lines, send time, audiences, upcoming drafts (klaviyo.js:228-275). Enough for Subject Lines and best send hour pages.
- Klaviyo lists and segments with counts (klaviyo.js:213-222), plus a `daily` read (klaviyo.js:304, 389). List growth may be derivable. UNVERIFIED.
- Attentive view (klaviyo.js:441). SMS data exists for brands on Attentive.
- Cohort LTV at 30/60/90/180/365 days is computed but shown as a 4-row table, not a grid.

Still done outside Locus for this area:
- Klaviyo: building and editing flows and emails, reading flow-level and subject-line results, list growth charts.
- Shopify: per-product repeat purchase, real line items (tw_orders has cart events only), subscription app dashboards (Skio, Recharge).
- Slack: writing the retention insight for the client by hand. WelLTV staff do this too, so it is not a gap in itself, but Locus could draft it.
- Sheets: any LTV by first product analysis.

## 5) Recommendations

Structure and labels (copy WelLTV's clarity):
1. RENAME Ads > "Calls" to "Today's changes" (or "Ad changes"). Reason: "Calls" reads as meetings and the code already uses `calls` for Meetings. S.
2. MOVE Email, and SMS, out of Money into its own group "Email & SMS". Reason: matches how everyone thinks and how WelLTV groups it. S.
3. BUILD one rail group named "Agency" that holds every agency-only page (All clients, My work, Launch, Meetings, Tasks, Team workload, Agency economics, Team scorecard). Hide the whole group for a client login. Reason: this is WelLTV's entire team vs client split, one labelled group. M.
4. RENAME so menu label = page title = crumb, one name per page. Delete the three stacked TAB_CRUMB override blocks (3753-3771, 5291-5293) and keep one map. Reason: four names for "All channels" today. S.
5. ADD the 3-line header to every page: group eyebrow, title, purpose under 12 words. Rewrite every TAB_PURPOSE line to that limit and fill the 19 missing ones. Reason: Cole says pages do not say what they are for. S.
6. ADD "Snapshot" as the first tab of each group (Ads Snapshot = what is live right now, Money Snapshot, Email Snapshot). Reason: same word, same job, everywhere, and it answers "what is live in the ad account". M.
7. SPLIT long pages into Snapshot + Breakdown tabs: Customers (Snapshot / Cohorts / Repeat timing / First product), Email (Snapshot / Campaigns / Flows / List), Store. Reason: WelLTV never has a long page. M.
8. BUILD Pinned: a user's 3 to 5 pages at the top of the rail. Reason: a big menu becomes a small one per person. S.
9. ADD a source chip to every number card (Triple Whale, Shopify, Meta, Klaviyo). Reason: Locus's own rule "name the source on every ROAS" becomes visible. S.
10. ADD one filter bar under the header with Period and Compare to, same place on every page. Reason: consistency. M.
11. REMOVE dead role code: ROLE_TABS, ROLE_HOME, TAB_WHO, clientCan. Reason: it names pages for views that no longer exist. S.

Features worth building (retention, the WelLTV core):
12. BUILD Customers > Snapshot with 6 repeat KPI cards (repeat customers, repeat revenue, AOV, repeat AOV, repeat customer %, repeat revenue %) from tw_orders, counting people. S to M.
13. BUILD Time Between Orders as its own tab: distribution, percentiles, "send the follow-up on day X". M.
14. BUILD Cohort LTV as a heat grid (month since first order) from the data already computed. S.
15. BUILD LTV and repurchase by first product. Needs Shopify line items once the Shopify app is approved. M to L.
16. BUILD Email > Campaigns column "repeat vs first-time buyer revenue", and Subject Lines + best send hour tabs from Klaviyo data already fetched. M.
17. BUILD Email > List growth chart. S to M.
18. MERGE the three Ask entry points into one "Ask" page with a recent-questions list, answers as titled tables, and the line "Every answer comes from your live data". Keep the top-bar button as the shortcut. M.
19. BUILD "Draft the client note" on a Customers or Email page: turns the page's findings into a Slack draft in Cole's voice (never auto-send). Reason: that is how WelLTV is really used, and Locus already has the Slack draft path. M.
20. SKIP subscription analytics for now unless a brand sells subscriptions. Check first. L.

Do not copy: WelLTV is read-only. Locus's strength is that it acts. Keep actions, but put them on short, clearly named pages.
