# Round 2: features Locus should have and does not

Date: 2026-11-23. Scope: what the best DTC agencies and operator tools give their team and clients, checked against the 213-item backlog in `gameplan.json` and against the Locus code. Only features that are NOT in the backlog are listed.

## How this was checked

- Read `gameplan.json` (all 213 backlog rows, the integrations block) and `market.md` sections 4 and 5, so nothing here repeats them.
- Grepped `profit/` and `account-health/` for each idea before calling it missing. Several things I expected to be missing are already built (list in section 4).
- Fetched vendor pages for proof. Where a page would not load or said nothing, that is stated.
- Tags: [page] = fetched page, [search] = search result summary only (weaker), [code] = this repo, [memory] = Cole's notes, GUESS = my opinion.

What could not be checked (say this plainly):

- Triple Whale's own pages (moby-agents, the knowledge base, the April product event post) all returned 403. Triple Whale facts below are from search summaries only.
- Pilothouse, Structured, Homestead, MuteSix and Fraser/ADmission publish almost nothing about their internal tools. Searches returned no dashboard or portal detail. Nothing from them is used as proof.
- Sharma Brands: one thing found. A Motion talk describes "SB CreativeOS", high-volume testing where an ad that does not work is cut within 6 days [search, https://motionapp.com/library/talk/the-ultimate-meta-ad-testing-program-guaranteed-to-scale/].
- Varos: the pages on varos.com that loaded today describe a different product (AI interviews of staff). The benchmark product is only confirmed by a search summary of https://varos.com/blog/science-behind-competitive-sets (peer groups by vertical, spend level and AOV).
- Kendall "Iris": no AI analyst by that name found. Iris Finance is a different company. Tydo was not checked.
- Parker closed and filed for bankruptcy in May 2026 [search, https://www.fulfill.com/partners/parker]. Not a reference any more.

## 1. The short answer

Locus already has more than I expected: a CTC-style month forecast, a contribution margin number on Home, alert rules, a post-purchase survey reader, a test win rate, an ad fatigue read. The backlog covers client health, onboarding, approvals, billing, SOPs, cohorts and Ask.

What the best operators have that Locus and its backlog do not, in order of value (GUESS on the order):

1. A target for every single day, and a spend target for every campaign (Common Thread Collective).
2. "Ads needed this month" against ads delivered (Common Thread Collective).
3. Creative hit rate and winners per month (Motion).
4. A machine check of every ad before it loads (Motion, Lebesgue).
5. Benchmarks that are real: our own brands side by side, plus Meta's peer numbers (Polar, Lebesgue, Meta).
6. What each past sale and email actually did (Common Thread Collective).
7. A watch that finds odd numbers without anyone writing a rule (Lebesgue, Triple Whale).

## 2. The missing features

Each row: what it is, who uses it, why, proof, what Locus has today, size (S under a day, M a few days, L a week or more).

### Plan and pace

**N1. A target for every day**
- What: each day of the month gets its own sales, ad spend and "kept" target, weighted by day of week and by what is on the calendar that day (sale, email, drop).
- Who: buyer, owner, client.
- Why: today the day target is the month goal divided by the days in the month (`profit/worker/src/worker.js:873`). A flat line makes a normal Tuesday look like a miss and Black Friday look like a miracle. Nobody can tell on the 12th if the month is really on track.
- Proof: CTC's daily dashboard shows "daily actuals vs. expectations" for contribution margin, sales, ad spend, MER, AOV and orders, a target for each every day [page, https://commonthreadco.com/pages/methodology-forecasting]. Drivepoint shows "variance to plan every morning" [page, https://www.drivepoint.ai/].
- Today: Results > Month has the forecast ring and weeks against target (`profit/v4.js:206`), from `/api/forecast` (`profit/worker/src/worker.js:2294`).
- Size: M. First version GUESS: day-of-week weights from the last 8 weeks plus the calendar's sale days.

**N2. A spend target per campaign, and a month ad budget pace line**
- What: for each live campaign, today's planned spend beside actual spend and the gap. One line per brand: "Month ad budget: 61% spent, 40% of the month gone."
- Who: buyer, owner.
- Why: Lucky had spent its whole month budget ($20.1K) by day 12 and it was found in a weekly read, not by Locus [memory, media-buying-call, call 2026-11-12]. The only overspend alert today is the sale-day one (`profit/desk.js:583`).
- Proof: CTC's campaign tracker shows, for every campaign every day, "target spend, projected spend, actual spend, spend delta" [page, https://commonthreadco.com/pages/methodology-forecasting]. Triple Whale lists an "Order & Revenue Pacing Agent" [search, https://www.triplewhale.com/moby-agents-agencies].
- Today: the plan holds a month ad spend number; All brands > Today gets a pace bar (backlog O1). No per-campaign target and no month budget alert.
- Size: S for the month pace line and alert, M for per campaign.

**N3. What each sale, drop and email did**
- What: one row per past event: dates, the offer, extra sales over a normal day, new customers, discount cost, kept. The same number feeds N1.
- Who: strategist, owner, client (plain version).
- Why: the team plans next year's calendar from memory. The backlog seeds the offer list (C5) but never scores an offer.
- Proof: CTC's Event Effect model: each event "carries a measured performance multiplier derived from historical data" [page, https://commonthreadco.com/pages/methodology-forecasting]. Lebesgue "Echo" reads competitors' launches and discounts [page, https://lebesgue.io/].
- Today: calendar items and season phases exist; no result is stored per event. "Add a change" on the Meta page records events by hand (`profit/meta.js:309`).
- Size: M. Needs daily Klaviyo numbers stored first (backlog E12).

**N4. Spend curve: "if we spend $X, a new customer costs $Y"**
- What: one chart per brand from its own history, showing where more spend stops paying.
- Who: owner, buyer. Client on a call.
- Why: the raise or hold question is asked every call. The forecast uses one efficiency number from the last 28 days (`profit/worker/src/worker.js:2326-2327`), not a curve. The War Room ladder (memory, bfcm-meta-structure 11-22) is a rule, not a prediction.
- Proof: CTC Model 01 "Spending Power" produces "a spend-to-efficiency curve" [page, same CTC URL]. Northbeam MMM+ "creates revenue forecasts and budget scenarios" [page, https://www.northbeam.io/]. Lebesgue "Prophet" predicts spending [page, https://lebesgue.io/].
- Size: M. GUESS: with small brands (Yak, I&G) the curve will be noisy. Show it only when there is enough spread in spend. Later, not first.

**N5. Ads needed this month, against ads delivered**
- What: per brand, a number of new ads needed (by format, by product), and how many were made, approved and loaded.
- Who: strategist, makers, owner. Client sees "promised 20, delivered 22".
- Why: it is the creative retainer in one line and it tells Ahsan what to brief. It also covers capacity without time tracking (backlog O14 parks capacity until April).
- Proof: CTC's Creative Demand Model recommends "how many ads you need to produce", with a video and image split and underserved products [page, https://commonthreadco.com/blogs/coachs-corner/how-the-profit-engine-works]. CTC shows clients forecasted against delivered ad counts [page, https://commonthreadco.com/pages/methodology-forecasting]. Motion: Enterprise accounts test 18.8 ads a week against 2.8 for the smallest [search, https://motionapp.com/library/research/creative-benchmarks-2026/testing-volume-by-tier].
- Today: a count per season phase only (`profit/worker/src/season.js:94`).
- Size: S for the count against Production cards, M with a suggested number.

### Creative

**N6. Creative hit rate and winners per month**
- What: per brand, month, angle, format, creator and maker: ads launched, winners, hit rate. A winner is defined once (GUESS: reached 3 sales at goal, the scale rule in ad-calls-v2).
- Who: strategist, owner. Client sees winners per month only.
- Why: it answers "is creative getting better" and "which maker and which angle wins". Lucky's Oct 27 batch (444 to 453) spent $2,719 for 6 sales [memory, media-buying-call 11-09]: a hit rate line would have shown it in a week.
- Proof: Motion defines hit rate as winners over launches and says to read it with winners per month and volume; benchmark 4.0% (smallest tier) to 8.8% (largest) [page, https://runneth.com/library/research/creative-benchmarks-2026/hit-rate-context; search, https://motionapp.com/library/research/creative-benchmarks-2026/winners-are-rare]. Motion also tracks whether top ads are gaining or losing week to week [page, https://www.motionapp.com/].
- Today: a "Test win rate" per person on the owner-only team scorecard (`profit/agency.js:324`, `account-health/worker/src/agency.js:326`). Not by brand, angle, format or creator, and not on any brand page.
- Size: M.

**N7. Tags on our own ads (hook, format, angle), and a compare view**
- What: every live ad tagged automatically, then "UGC against statics", "founder against creator" as one table.
- Who: strategist.
- Why: N6 by angle needs tags. Today tags depend on ad names.
- Proof: Motion "AI Tagging" and "Comparative reports" [page, https://www.motionapp.com/]. `market.md:386` recommended it; it never reached the backlog.
- Today: Atria tags are read for reference ads only (`account-health/worker/src/atria.js:248`). The Atria connector in this workspace also exposes `tag_ad_account_creatives` and `get_ad_account_creative_tags` for our own accounts (tool list of this session). UNVERIFIED: cost in Atria credits.
- Size: M.

**N8. A machine check on every ad before it loads**
- What: before an ad goes to Meta, Locus checks: the offer and dates match the calendar and the site, the link opens and the product is in stock and current, the copy has no banned phrase for that brand, the file is sharp enough, and it flags a possible AI person.
- Who: whoever loads ads; owner sees the fails.
- Why: every one of these has gone wrong this month: ads saying "Nov 1 to 16" after the date moved, Bonk bf-38 claiming free shipping under $80, I&G captions saying "Real 18K gold", I&G 26-3 sending traffic to a $149 page with 0 orders, Bonk discontinued hats [memory, media-buying-call 11-09, 11-17; MEMORY index Bonk and I&G notes]. Backlog K4 is a human tick list; this is the automatic pass before the human.
- Proof: Motion's pre-publish agent "reviews ads before they go live" [page, https://www.motionapp.com/]. Lebesgue "Auditor" audits accounts daily and detects errors [page, https://lebesgue.io/].
- Today: nothing (grep for preflight, precheck, pre-publish: no hits in `profit/` or `account-health/`).
- Size: M. The rules are already written in the memory notes.

**N9. Competitor watch**
- What: per brand, the 3 to 5 competitors already named in the Brand profile: new ads this week, the offer they run, the day their sale starts.
- Who: strategist, owner. Client on a call.
- Why: "what are others doing for Black Friday" is asked every season and answered by hand.
- Proof: Motion's competitor agent "finds rivals' latest ads" [page, https://www.motionapp.com/]. Lebesgue "Sentinel" monitors competitor ads and "Echo" their emails [page, https://lebesgue.io/].
- Today: competitors are a list on the Brand profile (`profit/brand.js:682`, `:1374`). No tracking call is made (grep for `set_advertiser_tracking`: none). The Atria connector has `set_advertiser_tracking` and `get_tracked_advertiser_stats`; the Meta connector has `ads_library_search` (tool list of this session).
- Note: `market.md:420` says do not build a swipe library. This is a watch list of named competitors, not a library.
- Size: M. UNVERIFIED: Atria's tracking allowance on the current plan.

**N10. Ads grouped by landing page, and a page test log**
- What: (a) one table: landing page, spend, clicks, add to cart, orders. (b) a log of page tests: A against B, dates, winner.
- Who: buyer, strategist, web dev.
- Why: I&G 26-3 was the top ad by Meta's count while its page sold nothing [memory, 11-09]. VetriPaws has ABC page tests planned with no home [MEMORY index, VetriPaws product LPs].
- Proof: Motion groups ads by landing page (`market.md:299`). Intelligems tests landing pages, prices, shipping and offers and targets profit per visitor [page, https://www.intelligems.io/].
- Today: Leaks has a "Landing pages (GA4)" area (`profit/leaks.js:13`). No ad-to-page table, no test log. "landing page" appears 0 times in `gameplan.md`.
- Size: S for the table, S for the log. Locus does not need to run the test.

### Benchmarks

**N11. Real benchmarks: our brands side by side, plus Meta's peer numbers**
- What: one table for CPM, CTR, hook rate, add to cart rate, checkout completion, AOV, MER across our own brands, with Meta's industry number beside it.
- Who: owner, buyer. Client sees their line against "similar brands".
- Why: backlog D2 only relabels today's benchmark numbers as guesses. Real ones answer "is it us or the market", which the Day check already asks for one day.
- Proof: Polar "compares key metrics across 4,000+ Polar brands" [page, https://www.polaranalytics.com/]. Lebesgue "Ecommerce Benchmarks" [page, https://lebesgue.io/]. Northbeam "Profit Benchmarks" [page, https://www.northbeam.io/]. Varos peer groups by vertical, spend and AOV [search].
- Today: Locus calls none of Meta's benchmark reads (grep for industry_benchmark, vs_peers, auction_ranking, opportunity_score: none). The Meta connector in this session has `ads_insights_industry_benchmark`, `ads_insights_performance_vs_peers`, `ads_insights_auction_ranking_benchmarks`, `ads_get_opportunity_score`. UNVERIFIED: whether Locus's own Meta token can call the same reads; the connector is a separate door.
- Size: S for our own brands (data is already stored), M for Meta's numbers.

### Watching

**N12. A watch that needs no rule, and a daily account check**
- What: every morning Locus compares each brand's key numbers with their own normal and lists only what is odd. Plus a daily check list: rejected ads, an ad whose link fails, an ad for a sold-out product, tracking gaps.
- Who: buyer, owner.
- Why: alerts today are rules someone has to write one at a time (`account-health/worker/src/alerts.js:1-25`). Things nobody wrote a rule for are missed.
- Proof: Lebesgue "Guardian" detects outliers and "Auditor" audits daily [page, https://lebesgue.io/]. Triple Whale names an "Anomaly Detection Agent" [search, https://triplewhale.com/moby-agents]. CTC: "Deviations are flagged" at campaign and channel level [page, CTC methodology URL].
- Rule 44 applies: the result rides on the morning card, no new Slack post.
- Size: M. Part of the check list overlaps backlog A7 and A18 (those are on Live now only).

**N13. Stock-aware ads for every brand**
- What: "this ad sells a product with under N days of stock" and, before a sale, "expected demand against stock".
- Who: buyer, owner, client.
- Why: stock is Lucky only today. A drop that sells out locks its ads (`account-health/worker/src/drops.js:5`, `buyerlist.js:613`) but only when a person marks it.
- Proof: Polar forecasts demand for sales and launches "to flag products at risk of running short" [page, https://www.polaranalytics.com/]. Lebesgue "Sentry" [page, https://lebesgue.io/]. Drivepoint demand planning by SKU [page, https://www.drivepoint.ai/].
- Size: M. Waits on the Mobius Shopify app and the read_inventory decision (gameplan integrations, rank 1).

### Tests

**N14. A tests log that uses Meta's own A/B and lift tests**
- What: a short list per brand: the question, the test, dates, the answer. Created through Meta's test tools.
- Who: owner, buyer.
- Why: Mobius has open questions only a test answers: do giveaways add sales (2/3 of spend, 1 sale each [memory, 11-14]), does the Past buyers set add sales or take credit, do DATOS audiences beat broad on Bonk (a 30-day hand-run test today).
- Proof: Polar runs incrementality tests with clients [page, https://www.polaranalytics.com/]. Northbeam lists Incrementality as a product [page, https://www.northbeam.io/]. The Meta connector has `ads_experiment_abtest_create_test`, `ads_experiment_lift_create_test`, `ads_experiment_check_eligibility` (tool list of this session).
- Note: `market.md:418` says do not build MMM or incrementality. Agreed. This uses Meta's free test and only logs it.
- Size: S for the log, M with create. GUESS: small accounts may fail Meta's eligibility check for lift tests.

### Customers

**N15. Switch on the post-purchase survey (built, on for nobody)**
- What: "How did you hear about us?" answers beside what ad tracking credited.
- Who: owner, client.
- Why: it is built (`profit/survey.js:1-4`) and off on every brand, never run on a real key (`integrations.md:121`, `:261`). "survey" appears 0 times in `gameplan.md`. It is the cheapest answer to "Triple Whale misses sales on I&G".
- Proof: Fairing and KnoCommerce are the two tools the code already reads (`profit/survey.js:2`).
- Size: S, plus one brand agreeing to install a survey app.

**N16. Customer value by where they came from**
- What: 90-day value of a customer by first channel, first ad set or first discount code.
- Who: owner, buyer.
- Why: backlog R2 and R4 cover cohorts and first product only. Value by source is what lets a goal cost per customer differ by campaign (giveaway leads against sale buyers).
- Proof: Lifetimely, LTV by acquisition channel (`market.md:300`). SourceMedium answers "return rate and net return cost by acquisition channel" [page, https://www.sourcemedium.com/].
- Today: value per ad shows as a tag, never moves the goal [memory, adset-first-rule 10-08]. Keep that rule.
- Size: M.

### Agency

**N17. Client yes on a big budget change, inside Locus**
- What: a raise over a set amount shows the client one line and a Yes button before it is applied.
- Who: client, owner.
- Why: `market.md:329` names "a client yes to a budget change" as a hand-off no tool closes. It is not in the backlog (P17 covers the plan page only).
- Proof: none found for an agency tool. Closest: Polar agents "act only with your approval" [page, https://www.polaranalytics.com/]. Treat as Mobius's own idea, GUESS on value.
- Size: S on top of Requests.

## 3. Asked about, and my answer is "do not add"

- Cash tools (Settle, Drivepoint cash, Parker): this is the brand's finance, and for Lucky it belongs to Lucky Ledger [MEMORY index, Locus = Mobius only]. Parker is gone. Settle keeps cash forecasting on paid plans [search, https://settle.com/pricing].
- MMM: needs more spend and history than these brands have. `market.md:418` already says no.
- A Slack AI agent as a product: Locus already answers in Slack [MEMORY index, Strategist Slack answers]. SourceMedium and Polar ship the same idea [page, https://www.sourcemedium.com/; https://www.polaranalytics.com/].
- Time tracking: backlog O4 and O14 already decided. N5 gives capacity without it.

## 4. Checked and already built or already in the backlog (do not add twice)

| Topic from the brief | Where it is |
|---|---|
| Forecast to a target | Built: `/api/forecast`, "CTC's two layers" (`profit/v4.js:208`). N1 and N2 add the daily and campaign layer |
| Contribution margin daily | Built: Home opens on "Yesterday you actually kept $X" (`profit/hero.js:2`) |
| Alerts | Built: rule alerts (`account-health/worker/src/alerts.js`). N12 adds the no-rule watch |
| Ad fatigue | Built (`profit/v2.js:1851`) |
| Payback | Built (`profit/v4.js:268`), backlog R2 |
| Client health and churn risk | Backlog P15, O3 |
| Onboarding flow | Backlog O6, O12 |
| Approvals | Backlog P10, E10, K4, P17 |
| Billing and retainers | Backlog O2, O2b, P9, O9 |
| Time and capacity | Backlog O4, O14 (parked) |
| SOPs and training | Backlog O8 |
| AI assistant | Backlog S15; alerts and scheduled tasks built |
| Offer and promo library | Backlog C5 (the list). N3 adds the results |
| Cohort LTV | Backlog R2, R3, R4 |
| Push ads into Meta from the tool | Built (`/api/launch/create`). CTC calls theirs "Push to Build" [page, CTC profit engine URL] |

## 5. What Cole would approve

1. Which of N1 to N17 go in the backlog. My pick for the first five: N2 (month budget pace, small), N15 (survey, small), N1, N6, N8.
2. Two definitions, in words, before any build: what a "winner" is (N6) and what a "normal day" is (N1, N12).
3. Mock-ups for four screens only: Results > Month with daily targets (N1, N2), the hit rate card (N6), "Ads needed" on Production (N5), the ad check result on Load ads (N8). The rest are tables and need no mock.

## Sources

- CTC forecasting method: https://commonthreadco.com/pages/methodology-forecasting
- CTC profit engine: https://commonthreadco.com/blogs/coachs-corner/how-the-profit-engine-works
- CTC 4 Quarter Accounting (search summary only): https://commonthreadco.com/blogs/sharpen-your-skills/4-quarter-accounting
- Motion home: https://www.motionapp.com/
- Motion hit rate: https://runneth.com/library/research/creative-benchmarks-2026/hit-rate-context
- Lebesgue: https://lebesgue.io/
- Polar: https://www.polaranalytics.com/
- Northbeam: https://www.northbeam.io/
- Drivepoint: https://www.drivepoint.ai/
- Intelligems: https://www.intelligems.io/
- SourceMedium: https://www.sourcemedium.com/
- Triple Whale agents (403 on fetch, search summary only): https://www.triplewhale.com/moby-agents-agencies
