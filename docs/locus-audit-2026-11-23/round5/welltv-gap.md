# Round 5: WelLTV against the new Locus menu, page by page

Date: 2026-11-24. Read only. Nothing was written, posted or changed anywhere except this file.

Read for this: `round2/welltv-x.md`, `round2/welltv-public.md`, `round2/round2.json` (the `welltv` block), `round3/email-like-max.md`, `round3/round3.md` (the new menu, lines 103 to 259), `round4/chart-fit.md`, `round4/today.md` (War Room and meetings), `money.md:327`, `integrations.md:151, 328, 388`. One live fetch today: https://apps.shopify.com/welltv.

How claims are marked: **[V: source]** = verified, with the file and line or the link. **[NV]** = not verified (a guess from a page name, or my judgement). "My call" = judgement.

---

## 1. Cole's four questions, answered first

**How does WelLTV have so many things off on the side?**

Three reasons, none of them is "more product".

1. **They give every question its own row in the menu. We put the same questions in tabs.** WelLTV: 49 pages, all flat in the left menu, no tabs [V: welltv-x.md:7-14]. Locus new menu: 18 to 23 rows in the left menu [V: round3.md:105], but about 69 screens once you count the tabs (my count from round3.md:111-182). So we already have more screens than they do. Theirs are all visible at once, ours are one click in.
2. **One template, copied.** Every page is the same: filter row, 4 tiles, one chart, one sentence, a table [V: welltv-x.md:19-28; welltv-public.md:115]. A new page is cheap for them, so the menu went from about 15 to about 50 in four months [V: welltv-x.md:17]. They even left copy errors from pasting the template ("30-30 days", "Cumulative reordered" on a churn chart) [V: welltv-public.md:114].
3. **32 of the 49 are email, subscription and retention depth** (Email & SMS 15, Subscriptions 9, Retention 8) [V: welltv-x.md:10-12]. That is their whole business: an email agency with 118 brands [V: welltv-x.md:52]. With 118 brands every page has data. With our 7 email brands most of those pages would be empty charts [V: email-like-max.md:21].

Also worth knowing: only 11 of the 49 pages have ever been seen in a screenshot. The other 38 are names in a menu [V: welltv-x.md:30-41, 69]. A long menu looks like a big product. It is not proof the pages are good.

**What do they have that we don't?** Five real things (section 3).

1. Subscription analytics, 9 pages. We have no connection to any subscription app at all [V: integrations.md:151, 328].
2. Deep email analysis: holdout tests, experiments, forms, who unsubscribes, flow map.
3. A weekly KPI grid on each client's own targets (8 weeks across, about 18 numbers down) [V: welltv-x.md:34].
4. Full order history straight from Shopify, with real line items and discount codes. This is a data gap, not a page gap, and it is the big one: their Shopify app backfills everything [V: Shopify listing, fetched today]. Ours is installed on 0 of 12 brands and Locus reads 400 days through Triple Whale [V: round3.md:9; email-like-max.md:25].
5. Pinned pages, and one page pattern used everywhere.

**Do we have everything they have?** No, and we should not.

| Of WelLTV's 49 pages | Count | |
|---|---|---|
| Already in the new Locus menu as a page or a tab | 20 | |
| Fold in as a switch, block or tab on a page we already have | 17 | 10 were already planned in round 3, 7 are new work |
| Skip | 12 | 9 are Subscriptions |

"In the menu" is not "built". Of the 20, Customers, Email & SMS and Ask are only partly built and Full funnel is not built [V: round3.md:122-123, 146, 190].

**Do we need to add more?** No new rows in the left menu. One new tab (This month > Week by week), six small blocks or switches on pages we already have, and a Pinned group. One page stays on hold: Subscriptions, only if a brand that sells subscriptions connects its app. Exact list in section 5.

My call on the whole thing: a longer menu is the wrong lesson from WelLTV. The right lessons are the Pinned group, the one-template habit, and the weekly grid. Cole already said the mocks had too much on them [V: round3.md:91-93]. Adding 20 rows to the rail goes the wrong way.

---

## 2. Every WelLTV page

"Seen" = a screenshot of the page was read. "Name only" = it is a word in their menu and what it shows is my guess [NV].

Verdict words: **HAVE** (already in our new menu), **FOLD** (goes inside a page we have), **ADD**, **SKIP**.

### Pinned (3 shortcuts, not pages)

| WelLTV | What it shows | In Locus new menu | Verdict |
|---|---|---|---|
| Snapshot, Repurchase Rate, Well/AI | The three pages this person picked, repeated at the top of the menu with a star [V: welltv-x.md:7] | No Pinned group. Parked as S11 and replaced by "opens on your own platform" [V: gameplan.md:600; round3.md:3] | **ADD the group.** See section 6. |

### Agency (2)

| WelLTV | What it shows | In Locus new menu | Verdict |
|---|---|---|---|
| Portfolio | Name only. Guess: every client in one table [NV] | All brands > Today, This month, Benchmarks [V: round3.md:196-200] | **HAVE.** Ours is deeper (suggestion counts per platform, pace, profit). |
| Creative Archive | Name only. Guess: every email they have designed [NV] | Creative > Library (Photos, Footage, Finished ads, Reference ads) [V: round3.md:156] | **HAVE.** Theirs is emails, ours is ads. Sent emails already show as thumbnails on Email & SMS > Campaigns. No new page. |

### Ask (3)

| WelLTV | What it shows | In Locus new menu | Verdict |
|---|---|---|---|
| Well/AI | Chat over Shopify, Klaviyo and subscriptions; answers come back as a table or chart; list of recent chats [V: welltv-public.md:117-131] | Ask Locus AI in the top bar of every page, tabs Ask, Recent, Saved charts [V: round3.md:190] | **HAVE.** Ours also reads ads, which theirs cannot. Partly built. |
| Reports | Name only. Guess: reports the AI built [NV] | Reports > Weekly, Monthly, Daily, and agency Reports > To send [V: round3.md:175, 220-223] | **HAVE.** Ours are sent to clients on a schedule; theirs is a person posting in Slack [V: welltv-x.md:45]. |
| Saved reports | Name only [NV] | Ask Locus AI > Saved charts [V: round3.md:190] | **HAVE** in the menu, not built. |

### Retention (8)

| WelLTV | What it shows | In Locus new menu | Verdict |
|---|---|---|---|
| Snapshot | Seen. Repeat customers, repeat sales, AOV, repeat share, each against last period [V: welltv-public.md:61-73] | Business > Customers > Snapshot [V: round3.md:123] | **HAVE.** |
| KPI Snapshot | Seen. Weekly grid on one client's own targets: 8 weeks across, about 18 numbers down. The client shared it with their growth team and Meta team [V: welltv-x.md:34] | Nothing like it. This month has Pace, Plan, Profit, Costs [V: round3.md:121] | **FOLD: new tab, Business > This month > Week by week.** The only WelLTV page a client is on record passing around. Data is already stored (188 daily numbers, few shown) [V: email-like-max.md:89]. For us the rows are ad numbers too (spend, MER, CAC, new customers), which their grid cannot show. |
| Customer Journey | Seen. Flow picture, 1st to 4th order by product [V: welltv-x.md:36] | Customers > What they buy next [V: round3.md:123, 542] | **HAVE.** Round 4 says: for a low repeat brand lead with the split bar and a ranked list, not the flow [V: chart-fit.md:16-22]. |
| Cohort LTV | Seen. Grid: first month down, months since across [V: welltv-public.md:76-81] | Customers > LTV [V: round3.md:123] | **HAVE.** The grid is a view inside the LTV tab. |
| Cohort Breakdown | Name only. Guess: the same grid split by product or source [NV] | Not named | **FOLD: a "split by" switch on Customers > LTV.** Already planned [V: email-like-max.md:92]. |
| Repurchase Rate | Seen. Share who ordered again by 30, 60, 90, 180, 365 days [V: welltv-public.md:84-92] | Customers > Repeat orders [V: round3.md:123] | **HAVE.** |
| Repurchase Breakdown | Name only. Numbers from it were quoted: repeat rate per product [V: welltv-public.md:137] | Not named | **FOLD: a "by first product" switch on Repeat orders.** Data exists for products with 10 or more customers [V: email-like-max.md:94]. |
| Time Between Orders | Seen. Days between orders as bars, peak window, halfway marker [V: welltv-public.md:94-104] | Customers > Repeat orders, second chart [V: round3.md:45, 277] | **HAVE.** Weekly bars for small brands, not daily [V: chart-fit.md:14]. |

### Email & SMS (15)

Only Campaigns and Unsubscribes were seen [V: email-like-max.md:58]. This group was already decided in round 3; the verdicts below are the same, shown in this format.

| WelLTV | What it shows | In Locus new menu | Verdict |
|---|---|---|---|
| Snapshot | Name only [NV] | Email & SMS > Snapshot [V: round3.md:146] | **HAVE.** |
| Campaigns | Seen. Per send: recipients, sales, first-time against returning buyers [V: welltv-x.md:40] | Email & SMS > Campaigns | **HAVE.** The first-time against returning split is not built [V: email-like-max.md:63]. |
| Experiments | Name only. Guess: A/B results [NV] | Not named | **FOLD: a row you open on a campaign.** Later. Not pulled today [V: email-like-max.md:64]. |
| Property Compare | Name only. Nobody knows [NV] | No | **SKIP.** An email analyst's tool. |
| Holdout Tests | Name only. Guess: sales from a group that was not emailed [NV] | No | **SKIP.** Needs a held-back group on every send. We do not run those [NV: my guess about the team]. |
| Subject Lines | Name only [NV] | Not named; a card exists today [V: email-like-max.md:67] | **FOLD: block on Campaigns.** Already built as a card. |
| Send Time | Name only [NV] | Same card [V: email-like-max.md:68] | **FOLD: block on Campaigns.** Already built. |
| Flows | Name only [NV] | Email & SMS > Flows | **HAVE.** |
| Flow Map | Name only. Guess: one flow drawn as steps [NV] | Not named | **FOLD: opens from a flow's row.** Later. Flow steps are not pulled [V: email-like-max.md:70]. |
| Retention | Name only. Guess: does email bring people back [NV] | Not named | **FOLD: one bar on Customers > Repeat orders** ("where repeat orders come from"). Data exists [V: email-like-max.md:71]. |
| List Growth | Name only [NV] | Email & SMS > List Growth | **HAVE.** |
| Forms | Name only [NV] | Not named | **FOLD: block on List Growth.** Later. Not pulled [V: email-like-max.md:73]. |
| Unsubscribes | Seen. Who leaves (buyer or not), when, and the value lost [V: welltv-x.md:39] | Not named | **FOLD: the "left" half of the List Growth chart.** Rates exist; who left does not [V: email-like-max.md:74]. |
| Segments | Name only [NV] | Not named | **FOLD: table on List Growth.** Thin today [V: email-like-max.md:75]. |
| Prospect Funnel | Name only. Guess: people on the list who have not bought yet [NV] | No | **FOLD, later: one block on List Growth, "Joined, then bought".** This is our giveaway question. Giveaways were about two thirds of Meta spend on Lucky and Grunk for one sale each [V: team note, call 2026-11-14]. Worth building before the next giveaway, not before. |

### Subscriptions (9)

Two seen: Days Until Churn and Take Rate [V: welltv-x.md:37-38].

| WelLTV | What it shows | In Locus new menu | Verdict |
|---|---|---|---|
| Snapshot | Name only [NV] | No | **SKIP** |
| Revenue | Name only [NV] | No | **SKIP** |
| Products | Name only [NV] | No | **SKIP** |
| Take Rate | Seen. Share of first orders that start on a subscription [V: welltv-x.md:38] | No | **SKIP** |
| Customers | Name only [NV] | No | **SKIP** |
| Growth | Name only [NV] | No | **SKIP** |
| Cohort Performance | Name only [NV] | No | **SKIP** |
| Churn & Pause | Name only [NV] | No | **SKIP** |
| Days Until Churn | Seen. Days from start to cancel [V: welltv-public.md:107-113] | No | **SKIP** |

Why skip all nine: our clients mostly sell one-off products (golf, belts, hats, jewelry), and Locus has no connection to Recharge, Skio or Shopify Subscriptions [V: integrations.md:151, 328]. The brands that might sell subscriptions are VetriPaws, Veterinary Formula, Dental Fresh and Party Patch. That list is a guess in the audit; nobody has checked [NV: integrations.md:388; gameplan.md:1295 lists it as an open question]. Lucky's subscription table in Triple Whale has 0 rows [V: round2/int-data.md:79].

If one of those brands does sell subscriptions: **one page, Business > Subscriptions, three tabs (Snapshot, Take rate, Churn), shown only for a brand with a subscription app connected.** Not nine pages. Triple Whale may already hold the data, so a probe is small [V: round2/int-data.md:94; the probe itself has not been run].

### Insights (8)

All eight are names only [V: email-like-max.md:101]. Max's line for the group: which ad funnels bring the highest value customers, "to report back to the acquisition team" [V: welltv-x.md:50]. We are the acquisition team, so this group matters more to us than the other three.

| WelLTV | What it shows | In Locus new menu | Verdict |
|---|---|---|---|
| Acquisition | Guess: new customers, cost and first order by month [NV] | Customers > Snapshot shows LTV against a CAC line; no month by month view [V: round3.md:123] | **FOLD: second chart on Customers > Snapshot, "Cost per new customer by month".** For a brand where few people come back, this is the customer chart that matters most: the first order has to pay [V: chart-fit.md:99]. The data is returned today and nothing draws it [V: money.md:327, 546]. |
| Landing Pages | Guess: conversion by landing page [NV] | Business > Website > Pages [V: round3.md:125] | **HAVE.** LTV by landing page is not possible today [V: email-like-max.md:106]. |
| Collections | Guess: sales by collection [NV] | Sales > Products, no collection view | **FOLD: "by collection" switch on Sales > Products.** Later. Not pulled [V: email-like-max.md:107]. |
| Discounts | Guess: results per discount code [NV] | Calendar > Offers lists the offers, no results [V: round3.md:166] | **FOLD: a results column on Calendar > Offers** (orders, sales, new against returning per code). My call: we run the offers, so "what did each offer sell" belongs beside the offer. Email-like-max put it under LTV Drivers, which is not in the menu. The query is close to written [V: round2.json, ideas_for_locus]; code data is not in Locus's order table yet [V: email-like-max.md:108]. |
| LTV Drivers | Guess: what makes a customer worth more [NV] | Not in the round 3 menu (round 3 cut Customers from 6 pages to 4 tabs) | **FOLD: a "split by" switch on Customers > LTV (channel, campaign, first product).** Not per ad: an ad with 21 orders and 8% coming back is 2 people [V: chart-fit.md:115]. Per ad, show first order value on Ads > Meta > Top ads, where the 90-day value tag already sits [V: email-like-max.md:109]. |
| Product Baskets | Guess: bought together [NV] | No | **FOLD, later: "Bought together" block on Sales > Products.** Feeds bundles. Needs real line items, which Locus does not pull [V: email-like-max.md:110]. |
| Product Journey | Guess: same picture as Customer Journey [NV] | Customers > What they buy next | **HAVE.** |
| Funnel Builder | Guess: build your own funnel [NV] | Business > Full funnel is the fixed one [V: round3.md:122] | **SKIP.** A do-it-yourself tool. Ask Locus AI covers one-off asks. |

### Admin (4)

| WelLTV | What it shows | In Locus new menu | Verdict |
|---|---|---|---|
| Brands | Name only [NV] | Clients > Client list, New clients [V: round3.md:225-230] | **HAVE.** |
| Brand Admin | Name only [NV] | Brand settings (8 tabs) [V: round3.md:192] | **HAVE.** |
| Integrations | Name only [NV] | Brand settings > Integrations; Mobius > Platform status [V: round3.md:192, 237] | **HAVE.** |
| Users | Name only [NV] | Brand settings > Logins; Mobius > Team [V: round3.md:192, 236] | **HAVE.** |

---

## 3. What they really have that we do not (the honest list)

1. **Subscriptions.** Nine pages, zero on our side, no data connection. Right to skip today. Becomes one page if Synergy or VetriPaws needs it.
2. **Full Shopify history with real receipts.** Their app backfills every order with line items [V: Shopify listing, fetched today; welltv-public.md:160]. Our Customers pages read 400 days through Triple Whale, and "what they buy next" comes from cart events since Dec 2025, not receipts [V: email-like-max.md:25, 90]. So even where the page name matches, ours is thinner until the Shopify app is approved or the Triple Whale warehouse pull is built [V: round3.md:562-563, 567]. This matters more than any menu row.
3. **The weekly KPI grid per client.** Small to build, proven to travel.
4. **Email depth** (holdouts, experiments, forms, who unsubscribes, flow map). Right to leave thin. We are not an email agency.
5. **Pinned, and one page pattern.** Not pages. Habits. Round 3 already took the pattern (tiles, source chip, "Read this for me") [V: round3.md:262-280].

Things on their list we do not need and should not feel behind on: Property Compare, Holdout Tests, Funnel Builder.

---

## 4. The reverse: what Locus has that WelLTV does not

WelLTV has no ad data, no creative, no actions, no reports, no calendar. A person posts its findings in Slack by hand [V: welltv-public.md:164, 250; welltv-x.md:45].

| Locus (new menu) | WelLTV |
|---|---|
| Ads per platform: All platforms, Meta, Google, TikTok, Amazon, each with Overview, Live now, Top ads, Changes made [V: round3.md:134-138] | Nothing. No Meta, Google, TikTok or Triple Whale connection. |
| Suggestions from Locus AI with Yes or No, written to Meta, logged with undo [V: round3.md:73-77] | Read only. It never changes anything. |
| Load ads into Meta [V: round3.md:19-21] | Nothing. |
| Business > Full funnel, with Path to purchase (this ad, then this ad, then the order) [V: round3.md:37-41] | No ad path page [V: chart-fit.md:106]. |
| Business > This month: plan, pace, profit, costs. Money leaks. Sales with inventory. Website from GA4 and Search Console [V: round3.md:121-126] | No plan, no profit, no stock, no website page that was seen. |
| Creative: Production board, Creators, Library [V: round3.md:154-156] | Creative Archive only (name only). No production. |
| Calendar: All dates, Week ahead, Offers, and the sale page in season [V: round3.md:164-167] | Nothing. |
| War Room for Black Friday: built today, the most finished of the three round 4 areas [V: round4/today.md:10, 133] | Nothing. |
| Meetings: four meeting runners plus Fireflies reading the recording into tasks [V: round4/today.md:9, 18-22] | Nothing. |
| Reports sent to clients (Weekly, Monthly, Daily), Documents with a public link, Requests [V: round3.md:175-182] | A Slack message written by a person. |
| Agency side: Client list, New clients, Billing, Margin, Team, Platform status, Playbook, Benchmarks [V: round3.md:196-238] | Portfolio and four Admin pages. |
| A client login with its own trimmed menu [V: round3.md:246-260] | Invite-only login; what a client sees is unknown [V: welltv-x.md:70]. |

Short version: WelLTV is one department's tool (retention) drawn very clearly. Locus is the whole agency. They win on the clarity of each page, not on what the product covers.

---

## 5. The exact list to add

**New rows in the left menu: none.**

**One new tab:**

| # | Add | Where | Size (guess) | Waits on |
|---|---|---|---|---|
| 1 | **Week by week** (8 weeks across; sales, spend, MER, new customers, CAC, email share and the brand's goals down) | Business > This month, fifth tab. Client sees it. | S to M | Nothing. Numbers are stored. |

**Six blocks or switches on pages already in the menu (new since round 3):**

| # | Add | Where | Size (guess) | Waits on |
|---|---|---|---|---|
| 2 | Cost per new customer by month (with first order value) | Customers > Snapshot, second chart | S | Nothing. Returned today, never drawn. |
| 3 | "Split by" switch: channel, campaign, first product | Customers > LTV | M | By channel and first product: nothing. By campaign: a new join. |
| 4 | Results per offer (orders, sales, new against returning per code) | Calendar > Offers | M | Discount codes from the Triple Whale warehouse or Shopify. |
| 5 | "By collection" switch | Sales > Products | S to M | Same pull. |
| 6 | "Bought together" block | Sales > Products | M | Real line items. Later. |
| 7 | "Joined, then bought" block | Email & SMS > List Growth | M | Klaviyo profile reads, not checked. Before the next giveaway. |

**Already planned in round 3, no change (10 folds):** Cohort Breakdown and Repurchase Breakdown as switches; Subject Lines, Send Time, Experiments on Campaigns; Flow Map on Flows; Forms, Unsubscribes, Segments on List Growth; email's share of repeat orders on Repeat orders.

**On hold, one page:** Business > Subscriptions (Snapshot, Take rate, Churn), only shown for a brand with a subscription app connected. First step is a question to the team: which brands sell subscriptions.

**The Pinned group:** yes, see below.

Build order, my call: 2, then 1, then Pinned. Those three are small and need no new data. 3 to 7 follow the data pulls already on the round 3 list.

---

## 6. Pinned: recommendation

**Build it. Keep it small.**

Why now, when it was parked as S11 [V: gameplan.md:600]: the menu changed. Round 3 moved the daily pages (Suggestions, Live now, Load ads) from menu rows into tabs inside each platform, and the buyer judge marked that down for click count [V: round3.md:3]. A pin gives that click back without making the menu longer for everyone.

Rules I would set:

1. **A pin can be a page or one tab.** "Meta · Suggestions" is a pin. That is the difference from WelLTV, whose pages have no tabs.
2. **Five pins at most, per person.** WelLTV's own menu shows the cost of no limit: Snapshot appears twice on screen.
3. **Pins follow the person across brands.** Pin "Meta · Suggestions" once, and it opens for whichever brand is picked. Agency pages (Today, Meetings) pin the same way.
4. **Starts filled by job, then it is theirs.** Buyer: their platform's Suggestions and Live now. Creative: Production and Creators > To review. Cole: Today, This month, and the War Room in sale season. This is the round 3 "opens on your own platform" idea, kept, with the person able to change it.
5. **Hidden when empty, and off for client logins at first.** A client's menu is already short [NV: not counted].
6. **Phone:** pins are the first rows of the More sheet. No extra bar.
7. Star on hover to pin, drag to reorder. No settings page for it.

Size: S (guess). It needs somewhere to save five links per person. Whether Locus already has a per-person settings store was not checked [NV].

What Pinned does not fix: it does not make the menu feel as "big" as WelLTV's. If Cole wants the side to look fuller, the honest way is to let a group unfold to show its tabs under the page name (Customers > Snapshot, LTV, Repeat orders, What they buy next), closed by default. That shows the 69 screens we already have without adding one. I would test that in a mock before building it [NV: not mocked, not tested].

---

## 7. Not verified

- **38 of WelLTV's 49 pages are names only.** Every "what it shows" marked [NV] is a guess from the name [V: welltv-x.md:69]. The verdicts on those rest on the name.
- **Today's Shopify listing fetch** confirmed four page names (retention snapshot, Cohort LTV, Time Between Orders, repurchase rate), free, 0 reviews, launched June 18, 2026. It gave no page list beyond those four. The 49-page menu is from Max's X screenshots, Aug to Oct 2026; it may have grown since. welltv.net is invite only and was not opened. wellcopy.net was not re-read today.
- **Which Mobius brands sell subscriptions.** Open since the first audit. Decides the one on-hold page.
- **My count of 69 Locus screens** is from the round 3 tables, counted by hand. Brand settings (8 tabs), Ask and Tasks are not in it.
- **"Built today"** for Locus pages is carried from round 3, which did not open a screen. No mock or live page was opened for this file.
- **Sizes** are guesses.
- **Whether Klaviyo keys can read profiles** (needed for "Joined, then bought" and who unsubscribes).
- **Whether discount codes and collections are in each brand's Triple Whale warehouse.** Stated in earlier audit files, not probed per brand.
- **The giveaway spend share** (two thirds, one sale each) is from the team's 11-14 call note, not re-pulled.
- **A per-person settings store for pins.** Not checked in code.
- "We do not run holdout tests" is a guess about the team's habits.
