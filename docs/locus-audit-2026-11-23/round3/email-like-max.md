# Round 3: Email & SMS and Customers, following Max's menu

Date: 2026-11-24. Read only. Nothing was written, posted or changed in Locus, Klaviyo or anywhere else. Live reads made today: `GET /api/klaviyo?what=can` for 12 brands, `GET /api/hub/email?act=all&days=30`, `locus_brands`, `locus_routes`.

Tags: **[code]** read in this worktree. **[live]** seen in a live read today. **[doc]** from an earlier audit file. **GUESS** and **NOT CHECKED** are said plainly.

Short paths: `AH` = `account-health/worker/src`, `PF` = `profit`, `audit` = `docs/locus-audit-2026-11-23`.

---

## 0. The answer

Max's three groups hold 31 pages. For Mobius (ads and creative first, some email) that becomes **10 pages**: 4 under Email & SMS, 6 under Customers.

| | Count | Pages |
|---|---|---|
| Build as its own page | 10 | Email & SMS: Snapshot, Campaigns, Flows, List Growth. Customers: Snapshot, Acquisition, Cohort LTV, Repurchase Rate, Customer Journey, LTV Drivers |
| Fold into another page | 17 | Experiments, Subject Lines, Send Time, Flow Map, Retention, Forms, Unsubscribes, Segments, KPI Snapshot, Cohort Breakdown, Repurchase Breakdown, Time Between Orders, Landing Pages, Collections, Discounts, Product Baskets, Product Journey |
| Skip | 4 | Property Compare, Holdout Tests, Prospect Funnel, Funnel Builder |

Why so few: Max runs an email agency with 118 brands (`audit/round2/welltv-x.md:52`). His menu went from about 15 pages to about 50 in four months (`welltv-x.md:17`). We send email for 7 brands. A page per idea would be mostly empty charts.

Data today, in one line each:
- **Email & SMS**: 7 of 12 brands have Klaviyo connected [live]. All 4 pages can open on data Locus already pulls. The pieces that are missing are forms, segment growth, A/B results and the first-time against returning split per campaign.
- **Customers**: all 6 pages can open on the order history Locus already stores from Triple Whale (`PF/worker/src/worker.js:1296-1308`, 400 days, `AH/worker.js:1595`). Three need more: Customer Journey past the second order, LTV Drivers by ad and by discount, and anything for a brand with no Triple Whale shop.

Two words fixed everywhere on these pages: **LTV** (never "Lifetime value"; the first Customers mock still has it once, `audit/mocks/project/Customers.dc.html`) and Max's page names where we keep a page.

---

## 1. Who has what today [live, 2026-11-24]

`GET /api/klaviyo?what=can` per brand. This probe only tests the flows, campaigns and templates scopes. It does not test profiles, forms or segments reads, so those stay NOT CHECKED (same gap noted in `audit/round2/int-data.md:225`).

| Brand | Email tool | Connected in Locus | Email & SMS sales, Oct 25 to Nov 23 (Triple Whale) |
|---|---|---|---|
| Lucky Golf | Klaviyo | Yes, all three write scopes | $16,957, 26% of store |
| Dartee Golf | Klaviyo | Yes | $11,501, 22% |
| Grunk Dolfer | Klaviyo | Yes | $10,311, 32% |
| Party Patch | Klaviyo | Yes | $7,123, 48% |
| Bonk Golf | Klaviyo | Yes | $3,082, 6% |
| Yak Sports | Klaviyo | Yes | $422, 3% |
| VetriPaws | Klaviyo | Yes | none (no Triple Whale email number) |
| Ice & Gold | Attentive | No. Locus refuses: "sends email and SMS with Attentive, which is not connected directly" | reads as 0% |
| Dental Fresh | not connected | No | none |
| Veterinary Formula | not connected | No | $108, 6% |
| SpeedIn | not connected | No | none |
| The Golf Sock | not connected (paused brand) | No | none |

Still broken in the live read, as the first audit found (`audit/email-sms.md:150-155`): the flows against campaigns split from Triple Whale is empty for Grunk and Bonk (both `null`) and only starts on Nov 14 for Lucky ($5,589 + $1,997 of $16,957). Klaviyo's own daily read already has the split (`AH/klaviyo.js:413` per `audit/email-sms.md:155`). Every page below takes the split from Klaviyo, and the headline sales number from Triple Whale.

Ice & Gold shows 0% share, which looks like "email makes nothing". The cause is in our code (`audit/email-sms.md:159`). Its Snapshot should say "not tracked" until that read is fixed.

---

## 2. Email & SMS: Max's 15 pages

What WelLTV shows is known for only two of these 15 (Campaigns and Unsubscribes, `welltv-x.md:39-40`). The rest are names in a menu (`welltv-x.md:69`). Where I describe what a page "would be", that is a GUESS from the name.

| # | Max's page | Decision | Why, in one line | Data Locus needs | Has it today? |
|---|---|---|---|---|---|
| 1 | Snapshot | **Build** | The one screen that says if email is doing its job; today that is 12 cards in one scroll (`audit/email-sms.md:13`) | Email sales and share of store by day; flows against campaigns; list size | **Yes.** `/api/hub/email` (`PF/worker/src/hub.js:1046,1298`) and Klaviyo `daily` (`AH/klaviyo.js:304`) |
| 2 | Campaigns | **Build** | What we sent and what goes out next; the page Max is known for (`welltv-x.md:40`) | Sent and upcoming campaigns with results; first-time against returning sales per campaign; audience per send | **Mostly.** List and 10 stats: yes (`AH/klaviyo.js:228-268`). Audience: pulled, not shown (`audit/email-sms.md:284`). First-time against returning: **no**, needs a join to new-customer orders (`int-data.md:87`) |
| 3 | Experiments | **Fold into Campaigns** | A/B results are a row you open on a campaign, not a place you go; we run few tests (GUESS) | Results by variation | **No.** Klaviyo reports take `group_by variation`; Locus never sends it (`int-data.md:46`) |
| 4 | Property Compare | **Skip** | Nobody knows what is in it (`welltv-x.md:69`); sounds like an email analyst's tool | unknown | n/a |
| 5 | Holdout Tests | **Skip** | Needs a held-back group on every send; we do not run those and are not an email agency | unknown | n/a |
| 6 | Subject Lines | **Fold into Campaigns** | Already a card built from the same campaign rows (`PF/v2.js:2496`) | Sent campaigns with open rate and sales per recipient | **Yes**, but the card hides itself under 8 campaigns, so Yak and VetriPaws never see it (`audit/email-sms.md:225`) |
| 7 | Send Time | **Fold into Campaigns** | Same card as Subject Lines today (best day, best time) | Same rows | **Yes** (`PF/v2.js:2496`) |
| 8 | Flows | **Build** | The always-on money; Lucky has no cart, checkout or browse flow live (`audit/email-sms.md:510`) | Every flow, status, sales, per message results | **Yes** (`AH/klaviyo.js:275,305`) |
| 9 | Flow Map | **Fold into Flows** | It is one flow drawn as steps; open it from the flow's row | Flow steps, delays, splits | **No.** Flow structure is not pulled (`audit/email-sms.md:246`) |
| 10 | Retention | **Fold into Customers > Repurchase Rate** | "Does email bring people back" is one bar on the repeat page, not an email page | Source of repeat orders against first orders | **Yes.** `sources.first` and `sources.repeat` (`PF/worker/src/worker.js:1418-1424`) |
| 11 | List Growth | **Build** | The list is where paid traffic lands; joined against left is the health check | Joined and left by day, email and SMS apart | **Yes** for the account total (`audit/email-sms.md:36`). SMS gained and lost is pulled and not charted (`audit/email-sms.md:289`) |
| 12 | Forms | **Fold into List Growth** | Answers "where did they join from"; one block, not a page, until it has data | Views, submits, submit rate per popup | **No.** Not pulled. The Klaviyo report exists (`int-data.md:44`) |
| 13 | Unsubscribes | **Fold into List Growth** | It is the "left" half of the same chart | Unsubscribe rate by day and per send; who left (buyer or not) | **Half.** Rates: yes (`audit/email-sms.md:35`). Who left and the LTV lost (`welltv-x.md:39`): no, needs profile reads, NOT CHECKED if keys allow it |
| 14 | Segments | **Fold into List Growth** | A table of who we can send to; matters to us mainly as a future Meta audience | Every segment with size and change | **Thin.** Names yes; only the first 4 are counted (`audit/email-sms.md:161`). Growth report not pulled (`int-data.md:45`) |
| 15 | Prospect Funnel | **Skip for now** | Name only (`welltv-x.md:69`). GUESS: subscribers who have not bought yet. Worth a second look for the giveaway lists, as one block on List Growth | People who joined and later bought | **No.** Needs profile reads |

Result: **4 pages** (Snapshot, Campaigns, Flows, List Growth). The gameplan had 3 (Campaigns, Flows, List, `audit/gameplan.md:187-189`). This adds Snapshot and renames List to Max's "List Growth".

---

## 3. Max's Retention group: 8 pages

Only four are known from screenshots: Snapshot, KPI Snapshot, Time Between Orders and the journey sankey (`welltv-x.md:33-36`).

| # | Max's page | Decision | Why, in one line | Data Locus needs | Has it today? |
|---|---|---|---|---|---|
| 1 | Snapshot | **Build** as Customers > Snapshot | One screen: is a customer worth more than they cost | New against returning sales, repeat share, LTV against CAC | **Yes** (`PF/worker/src/worker.js:1432-1438`: `ltv_cac`, `repeat_rate_ever`, `window`) |
| 2 | KPI Snapshot | **Fold into Results > Month** | It is a weekly grid on the client's own targets (`welltv-x.md:34`), a results page, not a customer page | Daily store numbers against goals | **Yes.** 188 daily metrics stored, few shown (`int-data.md:120`) |
| 3 | Customer Journey | **Build** | Cole asked for it: "what people purchase next, how quickly, what category" | Products in each customer's 1st, 2nd, 3rd, 4th order | **Half.** First then next product exists (`PF/worker/src/worker.js:1398-1413`), but from cart events not receipts (`worker.js:1306-1307`) and only since Dec 2025 (`AH/stratdata.js:4-5`). Real line items are in Triple Whale's warehouse, not pulled for this |
| 4 | Cohort LTV | **Build** | The WelLTV signature chart; ours is a table today (`audit/gameplan.md:714`) | Spend per customer by first month and months since | **Yes** at 30, 60, 90, 180, 365 days (`worker.js:1309,1366`), last 14 months (`worker.js:1437`) |
| 5 | Cohort Breakdown | **Fold into Cohort LTV** | Same grid with a "split by" switch | Cohorts split by first product, source, discount | **Part.** Source: yes. First product: yes with the cart caveat. Discount: no |
| 6 | Repurchase Rate | **Build** | Max pins this one himself (`welltv-x.md:7`); it tells the buyer how much a first order is really worth | Share who ordered again by 30, 60, 90, 180, 365 days | **Yes** (`worker.js:1366`, `repeat_rate` per horizon and per cohort `:1390`) |
| 7 | Repurchase Breakdown | **Fold into Repurchase Rate** | Same number by first product or source | Repeat rate by first product | **Yes**, for products with 10+ customers (`worker.js:1414`) |
| 8 | Time Between Orders | **Fold into Repurchase Rate** | It is the second chart on the same question; the gameplan already said "a block, not its own tab" (`audit/gameplan.md:715`) | Days from first to second order, per customer | **Computed, not returned.** Each customer's gap is worked out (`worker.js:1358`) but only the median goes to the page (`worker.js:1371,1436`). Small change |

---

## 4. Max's Insights group: 8 pages

All eight are names only. None was seen in a screenshot (`welltv-x.md:30-41` lists the pages seen; none of these is there). Everything about their content is a GUESS. Max's own line for the group is the useful part: "which funnels on ads produce the highest LTV customers, to report back to the acquisition team" (`welltv-x.md:50`). We are the acquisition team, so this group matters more to us than to him.

| # | Max's page | Decision | Why, in one line | Data Locus needs | Has it today? |
|---|---|---|---|---|---|
| 1 | Acquisition | **Build** | The cost side: what a new customer costs and whether the first order pays it back, month by month | New customers, CAC, first order, payback per month | **Yes, and unused.** `/api/customers` returns a monthly `series` that no screen draws (`audit/money.md:327,546`) |
| 2 | Landing Pages | **Fold into Website > Pages** | Conversion by landing page is a website question and already has a home (`audit/gameplan.md:179`) | Sessions and conversion by landing page | **Yes** from GA4 (`AH/google.js:151`). LTV by landing page: no, orders carry no landing page (`account-health/worker/schema.sql:213-224`) |
| 3 | Collections | **Fold into Results > Sales > Products** | What sold, by collection, is a sales view | Sales per collection | **No.** Triple Whale has it per product and collection; not pulled (`int-data.md:86`) |
| 4 | Discounts | **Fold into LTV Drivers** | The question for us is "do discount buyers come back", one switch on that page | Discount code per first order | **No** in Locus's order table. It is in Triple Whale's warehouse, reachable today only through the AI's `store_sql` (`AH/stratdata.js:41,48`) |
| 5 | LTV Drivers | **Build** | The page that ties ads to customer value: which ad, angle, product or offer brings the best customers | LTV grouped by first-order source, ad, product, discount | **Part.** By source: yes (`worker.js:1418-1424`). By ad: first click per ad exists as a tag only (`int-data.md:121`), not joined to LTV. By discount: no |
| 6 | Product Baskets | **Fold into Results > Sales > Products** | "Bought together" feeds bundles and offers; a block on Products | Line items per order | **No.** Cart ids only (`schema.sql:220`); receipts are in Triple Whale's warehouse (`AH/stratdata.js:4`) |
| 7 | Product Journey | **Fold into Customer Journey** | Same picture as Retention > Customer Journey | Same | Same as Customer Journey |
| 8 | Funnel Builder | **Skip** | A build-your-own tool; Website > Funnel is the fixed funnel, and the AI button covers one-off asks (WelLTV's own AI draws a funnel on request, `welltv-x.md:32`) | n/a | n/a |

---

## 5. The final Email & SMS menu

Own item in the left menu, as the gameplan already decided (`audit/gameplan.md:95`). Max's words kept. Each page: 4 tiles, one lead chart, one sentence under it that reads the chart (his pattern, `welltv-x.md:19-28`). The rest sits lower or folded.

| Page | Answers | The one chart that leads | Folded in below | Data today |
|---|---|---|---|---|
| **Snapshot** | Is email doing its job? | Email & SMS sales by day, stacked flows against campaigns, with share of store as a line | Email against SMS split; "needs a look" flags; next 7 days of sends | Ready. Take the split from Klaviyo, not Triple Whale |
| **Campaigns** | What did we send, and who bought? | One bar per send, stacked first-time against returning buyers (Max's Campaign deep dive, `welltv-x.md:40`) | Upcoming sends as thumbnails; Subject Lines; Send Time (a day by hour heat grid); Experiments on the row | Ready except the first-time split. Until then the bar is one colour: sales per send |
| **Flows** | Which automations are on, and what does each earn? | Must-have flows as a row of tiles: on or off, and sales per recipient against the mark for that flow type | Every flow with messages; Flow Map when you open one | Ready. Flow Map waits on a new read |
| **List Growth** | Is the list growing, and where from? | Joined against left by week, email and SMS as two colours, net as a line | Forms (submit rate per popup); Unsubscribes; Segments table | Chart ready. Forms and segment growth wait on new reads |

Rules for the group:
- Sales numbers are Triple Whale. Klaviyo's own count is a small second number, labelled. Same rule as every other page (`CLAUDE.md` attribution rule; `audit/email-sms.md:157`).
- A brand on Attentive or with nothing connected gets Snapshot only, with "not connected" on the others. That is 5 of 12 brands today [live].
- The agency view gets one board: one row per brand, 8 columns. It is built and cannot be opened today (`audit/email-sms.md:148`).
- The sentence under each chart is written by the AI and says so ("AI read"). One "Ask AI" button top right on every page, same as Max's Well/AI (`welltv-x.md:32`). The AI's name is Cole's call.
- Write buttons (schedule, flow on or off) stay where they are on Campaigns and Flows. Whether a client login may press them is still an open decision (`audit/email-sms.md:134`).

---

## 6. The final Customers area

Replaces the gameplan's three sections (Overview, Cohorts, Repeat orders, `audit/gameplan.md:177`). "LTV" everywhere.

| Page | Answers | The one chart that leads | Folded in below | Data today |
|---|---|---|---|---|
| **Snapshot** | Is a customer worth more than they cost? | LTV curve against the CAC line: what a customer has spent by day 30, 60, 90, 180, 365, with CAC and 3x CAC drawn across | New against returning sales tiles; repeat share | Ready (`worker.js:1366,1437`) |
| **Acquisition** | What does a new customer cost, and is it rising? | CAC and first order value by month, two lines, with the gap shaded | New customers by source; payback per month | Ready, the series is returned and never drawn (`audit/money.md:327`) |
| **Cohort LTV** | Which month's customers were worth the most? | Heat grid: first month down the side, months since across, colour = spend per customer | Cohort Breakdown as a "split by" switch | Ready at 5 time marks. A true month by month grid needs one more pass over the same rows |
| **Repurchase Rate** | How many come back, and how fast? | Share who ordered again by day 30, 60, 90, 180, 365, one rising line | Time Between Orders (days to second order as bars, peak window, 50% mark); Repurchase Breakdown by first product; do repeat orders need ads (email's share lives here) | Rate ready. Time Between Orders needs the gaps sent to the page, they are already computed (`worker.js:1358`) |
| **Customer Journey** | What do they buy first, next, and after that? | Flow picture (sankey) from 1st to 4th order by product, as Max shows it (`welltv-x.md:36`) | Table of first product, then next product | First to second order ready from cart events since Dec 2025. Orders 3 and 4 and real receipts need Triple Whale's warehouse |
| **LTV Drivers** | Which ad, product or offer brings the best customers? | Ranked bars: 90-day LTV by what the first order came from, with a switch for source, ad angle, first product, discount | Discounts | By source ready. By first product ready with the cart caveat. By ad angle and by discount need new joins |

What moves out of Customers:
- KPI Snapshot goes to Results > Month.
- Landing Pages goes to Website > Pages.
- Collections and Product Baskets go to Results > Sales > Products.

One thing this does not cover: the ad click path Cole described ("they click on this ad and then this ad and then purchase"). That is the path of ad touches before one order, not the path of products across orders. Locus stores the touches per order with click dates and does nothing with them yet (`int-data.md:121-122`). It belongs with the ads and full funnel work, with a link from Customer Journey.

---

## 7. Without Triple Whale

Cole asked if Locus can see this from Shopify alone. For Customers, today, no.

- All six Customers pages read `tw_orders`, which is filled from Triple Whale (`PF/worker/src/worker.js:1296-1298`).
- A Shopify cohort back end exists with no screen: `GET /api/cohorts`, table `p_cohorts` (`PF/worker/src/worker.js:1110,2624`; `audit/money.md:562`). NOT CHECKED whether any brand has rows in it.
- The earlier audit says zero stores have our Shopify app installed (`int-data.md:86`), and the app is waiting on Shopify's review (memory note, submitted 11-15).
- VetriPaws, Dental Fresh and SpeedIn have no Triple Whale shop (`int-data.md:142`), so their Customers pages are empty until one of the two doors opens.

Shopify has everything these pages need (orders, customers, line items, discount codes, landing page). So the honest plan is: Shopify becomes the source for Customers once the app is approved, and Triple Whale stays the source for which ad gets the credit. Email & SMS does not depend on Triple Whale except for the headline sales number.

---

## 8. What to build first, for these two areas only

All sizes are guesses.

1. Email & SMS as 4 pages on today's data, split taken from Klaviyo. Small to medium.
2. Customers as 6 pages on today's data: draw the unused monthly series (Acquisition), turn the cohort table into the heat grid, send the order gaps to the page (Time Between Orders). Medium.
3. Campaigns: first-time against returning per send. Medium.
4. List Growth: Forms and segment growth. Medium.
5. Customer Journey and LTV Drivers on real receipts, discounts and ad angle. Medium to large.
6. Flow Map and Experiments. Later.

---

## 9. What I did not check

- What is inside WelLTV's Experiments, Property Compare, Holdout Tests, Flow Map, Retention (email), Prospect Funnel, and all eight Insights pages. Names only (`welltv-x.md:69`). Decisions on those rest on the name.
- Whether each brand's Klaviyo key can read profiles, forms and segment reports. The live probe tests only flows, campaigns and templates.
- `/api/customers` live for each brand today. The fields are from code, not from a live call in this pass.
- Whether `/api/cohorts` has any rows.
- How any of this looks in a browser. No UI was opened.
- Klaviyo API details for forms, segment growth and A/B by variation come from `int-data.md` (checked against Klaviyo's docs on 11-23), not re-read today.
- "We run few A/B tests" and "we do not run holdouts" are my guesses about the team's habits.
