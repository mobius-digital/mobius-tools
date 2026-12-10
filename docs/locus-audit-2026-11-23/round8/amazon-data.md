# Round 8: Amazon. What to track, what Data Dive adds, what to ask Hamza

Written 2026-11-24. Read only everywhere (Slack, Fireflies, Drive, Triple Whale, web). Nothing was sent, posted or changed. The only file written is this one.

Proof tags: **[V: source]** = I saw it today at that source. **[R3] [R5] [R6]** = taken from `round3/amazon-datadive.md`, `round5/amazon.md`, `round6/amazon-access.md`, not re-run. **[NV]** = not verified: a guess, general knowledge, or a third party claim.

Cole asked: "What information is good to have on Amazon? I have no idea. Do I need to ask Hamza everything he would need? We will probably do a lot with Data Dive."

---

## The answers

1. **No, do not ask Hamza for everything.** What a good Amazon operator tracks is a known list (Part 2). Ask him only the 10 things that cannot be looked up (Part 6).
2. **Good to have on Amazon, in order:** total Amazon sales against sales from ads, ad cost of ad sales (ACoS) and of all Amazon sales (TACoS), the searches that spend with no sale, visits and conversion per product, where the brand ranks and its share of the main searches, profit per unit after Amazon's fee. That is the whole page.
3. **Most of it can be built now from Triple Whale.** New today: Bonk's **Amazon search terms are already in Triple Whale** (937 terms, $1,671 spend, Oct 25 to Nov 23). **[V: Triple Whale `search_terms_table`, channel amazon, Bonk, queried today]**. So the wasted spend view, the thing Hamza does by hand, needs no Amazon approval.
4. **Hamza already uses Data Dive.** His Sep 18 update: "Created rank radar in Data Dive for tracking the organic ranks." **[V: Slack #bonk, https://mobiusdigitalhq.slack.com/archives/C09LEBG54S0/p1789757834361459]**. Round 3 said no Slack message names it. That was wrong.
5. **Data Dive is a research and rank tool, not a numbers feed.** Keep it for Hamza's desk. Do not upgrade to the $149 plan for Locus yet (Part 3).
6. **I would flip the build order.** Amazon Ads API last, not second. Triple Whale already carries campaigns, products and search terms. The gap is the store side: visits, conversion, search share, fees.
7. **Three tabs: Overview, Search, Products.** One question, one chart each (Part 5).

---

## Part 1. What is wrong today

| # | What is wrong | Proof | What I would do |
|---|---|---|---|
| 1 | **The client gets two Amazon reports that disagree.** Hamza's Monday PDF says TACoS 18.9%. Triple Whale gives 9% for Oct 25 to Nov 23. | PDF text **[V: Drive file 1MN7W6VEowKeJre8Dzgzy9Y0yjV-2aYYW]**; 9% **[R3]**. Why they differ: **[NV]**, likely different date ranges | One set of numbers, in Locus. Hamza stops making the PDF and writes only "done" and "next" |
| 2 | **Hamza's PDF contradicts itself.** Top tile: monthly sales $15,816. Body: total sales $8,844. The 18.9% is $1,680 over $8,844; over $15,816 it is 10.6%. ACoS "from 42.4%" in the tile, "from 42.2%" in the body. | Same PDF **[V]**. Arithmetic is mine | Same fix. A machine does not drift |
| 3 | **The same line went out two weeks running.** "from $6,991 to $8,844 (MoM)" on Nov 16 and again Nov 23. The Nov 23 file is named 09/15/26 to 09/21/26. | **[V: Slack #bonk p1794844467446549 and p1795457377489459]** | Same fix |
| 4 | **Bonk's MER is overstated.** Amazon sales are in the sales line. Amazon ad spend is outside Triple Whale's blended spend. | **[V: `profit/v2.js:243-257`]**, the note says "the tile, MER and contribution margin leave them out". Whether the Slack daily post has the same gap: **[NV]** | Add Amazon ad spend to spend whenever Amazon sales are in sales |
| 5 | **The call screen says "Amazon ad spend is not in Locus yet". It is.** | Text **[V: `profit/callscreen.js:955`]**. Spend is read at **[V: `profit/worker/src/hub.js:1091`, `:1101`]** and shown in the Nov 18 daily post ("Amazon: $38") **[V: Slack p1795086439856019]** | Delete the sentence, show spend, ACoS, TACoS in that block |
| 6 | **Mock: "Ad cost share 9%" is a made up name.** Hamza and Floyd read "TACoS" and "ACoS" every Monday. ACoS, Hamza's headline number, is not on the page. | Mock **[V: `Amazon.png`, `Amazon.dc.html`]**; PDF **[V]** | Two tiles with both names: "Ad cost of ad sales (ACoS)" and "Ad cost of all sales (TACoS)" |
| 7 | **Mock: campaign ROAS is invented.** Footer: "Campaign ROAS is worked out from ad cost share." | **[V: `Amazon.dc.html` footer]** | Real ad sales per campaign are in Triple Whale **[R3]**. Use them |
| 8 | **Mock: the Nov 2 spike reads as a win.** It was one bulk order of 50 hats, $2,147.50. | **[V: Slack #bonk, Floyd, p1793709996839099]** | Mark it "one bulk order". Leave it out of the trend line |
| 9 | **Mock has no search tab.** The one job Hamza reports most (cutting searches that spend and do not sell: "$2,070.76 in wasteful ad spend", 69 keywords paused) has no home. | **[V: Slack p1789757834361459]**; mock tabs are Overview and Products **[V: `Amazon.png`]** | Add Search (Part 5) |
| 10 | **Lucky's Amazon is not a business yet.** $1,593, 12 orders, Nov 1 to 19. Its ads console shows an expired card. Triple Whale has had Seller Central access since 2023 but the traffic table has 0 rows since Aug 1. | **[V: Slack #lucky-ads p1795181959282709]**; card **[R6]**; 0 rows **[V: Triple Whale, Lucky, queried today]** | No Lucky Amazon page. One Amazon row on Lucky's Sales page. Decide if Lucky Amazon is worth running at all (question 10) |

---

## Part 2. What a strong Amazon operator tracks weekly, and what Bonk needs

Sources for the list: Seller Labs' weekly report list (Business Reports: sessions, unit session percentage, ordered product sales; ad reports: search terms, campaign ACoS; Search Query Performance; inventory; returns; fees) **[V: https://www.sellerlabs.com/blog/top-amazon-reports-weekly-review/]**. ACoS for campaigns, TACoS for the whole account; a falling TACoS on steady sales means sales without ads are growing **[V: web search summary of sellerlabs.com and junglescout.com KPI guides; pages not opened one by one]**. Search Query Performance gives, per search, the market total and the brand's count and share at four steps: impressions, clicks, cart adds, purchases; brand registered sellers only **[V: web search summary of sell.amazon.com/blog/brand-analytics and amalytix.com]**. No source gave one agreed agency checklist; the keep or cut column is my call.

| What | Plain meaning | Bonk: keep or cut | Why |
|---|---|---|---|
| Total sales against ad sales | Is Amazon growing on its own | **Keep, the headline** | Already the mock's chart |
| TACoS and ACoS | Ad cost over all sales, and over ad sales | **Keep, two tiles** | Hamza reports both weekly **[V: PDF]** |
| Search terms and negatives | Searches we pay for that do not sell | **Keep, own tab** | 51% of ad spend went to terms with no sale in the window **[V: Triple Whale today]** |
| Campaign types (Products, Brands, Display) | Where the ad money goes | **Keep as a tag on the campaign table, no tab** | Products is 94% of all spend since June: $15,643 of $16,602 **[R3]** |
| Sessions and conversion (unit session %) | Visits to a listing and how many buy | **Keep, needs one connection** | Tells a traffic problem from a listing problem. Hamza's listing work (titles, bullets, merged reviews 80 to 106) is aimed at this number **[V: Fireflies "Bonk Amazon" Oct 20, 01:18 and 01:44]** and nobody can see it |
| Organic rank for main keywords | Where a hat shows without paying | **Keep, 10 keywords at most** | Hamza already tracks it in Data Dive **[V: Slack Sep 18]** |
| Share of the search (Search Query Performance) | Of everyone who searched "golf hat", what share saw, clicked and bought Bonk | **Keep, later** | Better than rank: it shows where shoppers drop. Needs Brand Registry (Bonk: **[NV]**) |
| Fees and profit per unit | What is left after Amazon's cut and shipping | **Keep, as one typed % first** | Fee column is empty for Bonk in Triple Whale **[R3]** |
| Stockouts | A top hat at zero | **Keep as an alert only** | One happened: "Added 50 units to snap back, which had gone out of stock" **[V: Slack Sep 18]** |
| Reviews and rating | Count and stars per listing | **One small number per product, later** | Hamza named reviews as a conversion lever **[V: Fireflies 01:18]**. No clean feed found **[NV]** |
| Refunds | Returned orders | **Keep, small** | Hamza: "Fix the variation names to lower the refund rate" **[V: Slack Sep 18]** |
| Buy box % | Does Bonk's own offer win the Add to Cart button | **Cut as a tile. Alert only if under 95%** | Bonk is the brand owner. It only drops if a reseller appears **[NV: my judgement]** |
| FBA days of cover | Days of stock at Amazon's warehouse | **Cut** | Bonk has no FBA: "Due to not having FBA... Floyd said he doesn't want to contribute towards FBA" **[V: Slack #bonk-internal p1794569966564329]**. Stock is Bonk's own |
| Subscribe and Save | Repeat delivery | **Cut** | Hats. And it is tied to FBA **[NV: general knowledge]** |
| New to brand | First time buyers from ads | **Cut** | Amazon reports it for Brands and Display ads **[NV: general knowledge]**, which are $959 of spend since June **[R3]** |
| Share of voice | Share of ad slots on a search | **Cut. Use search term impression share inside Search, after the Ads API** | Hamza did this once by hand **[V: Slack Sep 18]**, not weekly |
| Competitor tracking, listing score | | **Cut from Locus. Stays in Data Dive** | Research, not a weekly number |

---

## Part 3. Exactly what Data Dive adds, and on which plan

All plan facts **[V: https://datadive.tools/pricing, opened today]** unless marked.

| | Starter (Mobius pays this, $39) | Standard ($149, or $124 paid yearly) | Enterprise ($490) |
|---|---|---|---|
| Rank Radar keywords (daily rank tracking) | **25** | 1,000 | 12,000 |
| Niches (a product plus its competitors and all their keywords) | 100 | 500 | 100,000 |
| Competitors per dive | 15 | 30 | 50 |
| Listing Builder, score tracker, "Battle of the Listings" | yes | yes | yes |
| AI Copywriter runs | 10 | 50 | 250 |
| PPC campaign builder, deploy to Amazon, bulk file | yes | yes | yes |
| Profit calculator | yes | yes | yes |
| Seats | **1** | 10 | 100,000 |
| Seller Central accounts | **1** | up to 10 | up to 200 |
| **Data Dive API** | **no** | yes | yes |
| Claude connector | no **[R3: Data Dive's own email]** | yes | yes |

What each part is for:
- **Niche and keyword research:** every keyword the competitors rank for, with search volume. Used once per listing, to write titles and bullets. Hamza did this for Snapbacks ("master keyword list") **[V: Slack Sep 18, Oct 30]**.
- **Rank Radar:** where a product sits for chosen keywords, organic and paid, day by day **[V: web search summary of datadive.tools; vendor's own claim]**.
- **Listing score ("Ranking Juice"):** how well a listing covers its keywords, title weighted most **[NV: review sites]**.
- **Alerts:** wasted spend and growth emails, only for products with a niche and Rank Radar on **[R3]**.
- **Not in Data Dive:** sales, ad spend, sessions, fees. **[NV: no source says it has them]**

**My call on "we will probably do a lot with Data Dive":**
- Hamza does a lot with it. Locus should not. Locus needs one thing from it: **rank for about 10 keywords, weekly**.
- 25 keywords covers Bonk (one product family). Do not pay $110 a month more for an API to move 10 numbers.
- Bridge: Hamza drops one Rank Radar export (or types 10 ranks) into Locus each Monday. Whether Rank Radar exports a file: **[NV]**, question 3.
- Upgrade to Standard on the day one of these is true: a second brand's Seller Central must be linked (Starter allows 1), or Hamza hits the 25 keyword cap, or a second person needs a seat.
- Longer term, Amazon's own Search Query Performance report beats rank and costs nothing. Data Dive rank is the stand in until that is connected.

---

## Part 4. What Locus reads today

| What | Where | Tag |
|---|---|---|
| Amazon orders per day from Triple Whale's orders table (source "amazon"), cancelled out | `account-health/worker/src/worker.js:3395-3411` | **[V]** |
| Triple Whale's own Amazon totals for a directly connected store (sales, orders, net, refunds; fees in the profit worker) | `account-health/worker/src/worker.js:3902-3911`, `profit/worker/src/hub.js:1263`, `:1280` | **[V]** |
| Amazon ad spend and ad sales, totals only (`amazonAds`, `amazonAdsConversionValue`) | `profit/worker/src/hub.js:1023`, `:1091`, `:1101` | **[V]** |
| Amazon line in the client daily and weekly posts | `account-health/worker/src/clientpost.js:86-95`, `:195` | **[V]** |
| Amazon block on the call screen (sales, orders, average order, Hamza's plan) | `profit/callscreen.js:945-958` | **[V]** |
| Hamza's weekly plan, Bonk only | `account-health/worker/src/checkin.js:44` | **[V]** |
| A link to the Amazon ads console, no feed | `account-health/worker/src/pulse.js:28` | **[V]** |
| No call to any Amazon API | grep of both workers today | **[V]** |

In Triple Whale but **not read by Locus yet**:
- Amazon campaigns and advertised products (48 campaigns since June) **[R3]**.
- **Amazon search terms.** Bonk, Oct 25 to Nov 23: 937 terms, $1,671 spend, $6,958 ad sales. **862 terms with no sale took $845, 51% of spend.** Top spenders: "mens golf hat" $156, 14 orders; "bonk golf hat" $122, 27 orders; "golf visor womens" $41, 64 clicks, 0 orders; "golf" $25, 0 orders; "golf accessories for men" $20, 0 orders. **[V: Triple Whale `search_terms_table`, queried today]**. Caution: most of the 862 are a few cents each, so the page must only flag terms with real spend.
- Sessions and conversion per product: the table exists, **0 rows for Bonk and for Lucky** since Aug 1. **[V: Triple Whale `amazon_sales_traffic_table`, queried today]**

---

## Part 5. The Amazon area

**Where:** brand view, Ads > Amazon, as in the mock. Three tabs. No agency Amazon page until a second brand spends (Round 6 cut stands, `round6/agency-needs.md:188`).

### The tabs

| Tab | The one question | The one chart | The numbers |
|---|---|---|---|
| **Overview** | Is Amazon growing without ads? | Daily sales bars, split "from ads" and "not from ads" (the mock's chart, bulk orders marked) | Amazon sales and share of all sales. Orders. Ad spend. ACoS. TACoS. Each against the period before. Below: campaign table (type tag, spend, ad sales, ACoS against target) and Hamza's plan |
| **Search** | Which searches are we paying for that do not sell? | One ranked bar list of searches by spend, each bar coloured sold or no sale. Headline: "$845 of $1,671 went to searches with no sale" | Per search: spend, clicks, orders, ACoS. Split brand name searches from the rest. Flag only terms over $10 or 15 clicks with 0 orders (my threshold, **[NV]**) |
| **Products** | Which hats sell on Amazon, and which cost too much to sell? | Product photo tiles ranked by sales, a bar under each split from ads and not | Per product: sales, units, refunds, ad spend, ACoS. Later columns: visits, conversion, rank, profit per unit |

### Stage 1. Now (Triple Whale only, no approval, no new cost)

| Piece | Source |
|---|---|
| Overview: sales, orders, share | Triple Whale `orders_table`, source amazon (as `worker.js:3401`) |
| Overview: spend, ad sales, ACoS, TACoS, campaigns with real ad sales | Triple Whale `ads_table`, channel amazon **[R3]** |
| Search: all of it | Triple Whale `search_terms_table`, channel amazon **[V today]** |
| Products: sales, units, ad spend per product | Triple Whale orders (product lines present on all orders **[R3]**) and `ads_table` by product |
| Products: profit per unit | One typed "Amazon fee %" and "shipping per order" in Brand settings (question 8) |
| Products: rank for 10 keywords | Weekly upload or typed, from Hamza's Data Dive Rank Radar (question 3). Skip if he says it is a chore |
| Fix MER: add Amazon ad spend to spend | `profit/v2.js:243` already detects the gap |
| One small line on the page: "Ad sales are Amazon's own count" | Amazon purchases happen on Amazon; the Triple Whale pixel cannot see them **[R3]**. This is the one platform where the platform's number is the right one |

Size: W5 in `round6/steps.md:138` is "Triple Whale's ad table for Amazon, S". Add the search terms query to the same route. Still small.

### Stage 1.5. One click by the brand (do this before either Amazon API)

Bonk's Seller Central owner connects Seller Central inside Triple Whale. Fills **visits and conversion per product** (the table's columns: sessions, page views, units, unit session percentage **[V: schema today]**) and Triple Whale's fee estimate. Risk: Bonk's Amazon orders already arrive through Shopify, so sales could count twice. **[NV]**. Test one week.

For Lucky the connection has existed since 2023 **[R6]** and the table is still empty **[V today]**. So the click may not be enough. **[NV why]**. Test on Lucky first, it is Cole's own account.

### Stage 2. After the Amazon Ads API

Honest size of the gain: small for reading, real for acting.

| Adds | To which tab |
|---|---|
| Keyword and target level: bid, match type, the negative list | Search |
| Search term impression share (how often our ad showed for a search) | Search |
| Placements (top of search against the rest), campaigns that ran out of budget | Overview campaign table |
| **Do it from Locus:** pause a keyword, add a negative, move a budget, with the Change Log and undo | Search, Overview |
| Works for a brand with no Triple Whale | all |

Report names are from Amazon's ad console as I know it, not opened today. **[NV]**

One application in Mobius's name covers every brand; Amazon says review "may take up to 1 business day" **[R6]**. File it, it is free. Build only when Hamza says he wants to make changes from Locus (question 9) or a brand without Triple Whale sells on Amazon.

### Stage 3. After the Selling Partner API (private app in the brand's own Seller Central)

| Adds | To which tab | Report | Tag |
|---|---|---|---|
| **Search share:** for the top searches, Bonk's share of impressions, clicks, cart adds and purchases | Search | Search Query Performance, needs Brand Registry | **[R5]** |
| Visits, conversion, buy box % per product, direct from Amazon | Products | Sales and Traffic | **[R5]** |
| Real Amazon fees and payouts, so profit per unit is exact | Products | Finance role | **[R5]**, report page not opened |
| Repeat buyers on Amazon | Overview, one tile | Repeat Purchase | **[R5]** |
| Stock at Amazon, only if Bonk ever funds FBA | Products alert | Inventory role | **[R5]** |

Cheaper bridge for search share before any API: Hamza downloads the Search Query Performance file once a week and drops it in Locus. Whether the file downloads cleanly: **[NV]**. Lucky's account has the report open **[R6]**; Bonk's is not checked.

### The order I would run

1. Stage 1 now. It kills the two report problem and gives Hamza a search tab.
2. Send Hamza the 10 questions.
3. Stage 1.5 on Lucky first (test), then ask Floyd after Cyber Monday.
4. File the Ads API application (free). Build nothing.
5. Selling Partner app only for search share and exact fees, only if Amazon stays near 38% of Bonk's sales **[R3]** or a second brand joins.

### What I would cut

- The weekly PDF. Locus posts the numbers; Hamza writes work done and next in Post my week.
- A Campaigns tab (already merged in Round 6), any Display or Brands tab, an agency Amazon page.
- Buy box tile, Subscribe and Save, new to brand, FBA days of cover, share of voice.
- Data Dive Standard, the Data Dive API and the Claude connector, for now.
- An Ads API build for reading. Triple Whale has it.
- A Lucky Amazon page.
- The mock's "Read this for me" and "Ask why" buttons on the chart: keep one.

---

## Part 6. The message to Hamza (10 questions)

Draft only. Not sent. Internal channel, not the client channel.

> Hamza, we are building an Amazon page in Locus so you do not have to make the Monday PDF. Ten quick ones:
>
> 1. Where do the numbers in your Monday PDF come from (Seller Central business reports, the ads console, a tool), and what dates does "MoM" cover? Last week's PDF shows TACoS 18.9%; Triple Whale shows about 9% for the last 30 days.
> 2. Which Amazon reports do you open every week, in the order you open them?
> 3. Data Dive: which Bonk products and how many keywords are in Rank Radar? Do you hit the 25 keyword cap? Can Rank Radar export a file? What else in Data Dive do you use? Whose Seller Central is linked to it?
> 4. What are the 5 to 10 searches Bonk must win, and where does it rank for each today?
> 5. What ACoS and TACoS are you aiming for, on brand name searches and on everything else? Has Floyd agreed to those?
> 6. Is Bonk in Brand Registry? Who is the main (owner) Seller Central user? Can your login open Brand Analytics > Search Query Performance?
> 7. Stock: is everything shipped by Bonk (no FBA)? What happened to the 5 FBA SKUs you made in October? How do you find out today when a hat is out of stock on Amazon?
> 8. Per hat sold on Amazon, what % does Amazon take, and what does shipping cost Bonk? We want profit per hat on the page.
> 9. What do you check by hand every morning that you would rather see on one screen? And what would you want to do from Locus (pause a keyword, add a negative, move a budget) against keep doing in the ads console?
> 10. You are a user on Lucky Golf's Seller Central. Are you doing any work there? What would it take to make Lucky's Amazon worth running?

Why each one:
- 1, 2: one set of numbers; build what he reads, in his order.
- 3, 4: decides Data Dive Starter against Standard, and upload against nothing.
- 5: the green or red line on every ACoS number. Locus has no Amazon goal today **[NV: no Amazon goal field found in the grep]**.
- 6: decides whether Stage 1.5 and Stage 3 are even possible, and who must click.
- 7: confirms cutting the stock tiles.
- 8: profit per unit without an API.
- 9: decides whether the Ads API build ever happens.
- 10: decides whether Lucky gets anything.

One thing for Cole to ask Floyd, not Hamza, after Cyber Monday: connect Seller Central inside Triple Whale (5 minutes) **[R5]**.

---

## Not verified

- Why Hamza's TACoS (18.9%) and Triple Whale's (9%) differ. Likely date ranges. His PDF's source is unknown.
- Whether the Slack daily post's MER includes Amazon ad spend. The app's own note says the tile and MER leave it out.
- Bonk: Brand Registry, the primary Seller Central user, whether cole@ can sign in (sign in wall in Round 6).
- Whether connecting Seller Central in Triple Whale double counts Bonk's Shopify copied orders, and why Lucky's traffic table is empty with the connection active.
- Whether Data Dive Rank Radar and Amazon's Search Query Performance export files Locus can read. Data Dive's API endpoint list (docs returned 403 in Round 5).
- Which products and keywords are in Hamza's Rank Radar, and whose Seller Central is linked to Data Dive.
- Amazon's fee % and Bonk's shipping cost per Amazon order.
- New to brand limited to Brands and Display ads, Subscribe and Save tied to FBA, buy box risk for a brand owner: general knowledge, no page opened today.
- The Ads API report names in Stage 2, and everything in Stage 3 marked [R5].
- The $10 or 15 clicks flag for a wasted search term is my proposal, not tested. The 51% figure counts every term with no sale in a 30 day window, including terms that spent cents.
- Web: no source gave one agreed weekly Amazon checklist. The keep or cut calls are mine. KPI guide pages were read through search summaries except the Seller Labs weekly reports page.
- Round 3's campaign and product figures were not re-run today.
- Live Locus and the live Amazon consoles were not opened today.

## Sources opened today

- Slack #bonk (client): p1789757834361459 (Sep 18 work done), p1793385842165699 (Oct 30), p1794234485959619 (Nov 9 report), p1794844467446549 (Nov 16 report), p1795457377489459 (Nov 23 report), p1793709996839099 (bulk order), p1795086439856019 (Nov 18 daily). #bonk-internal p1794569966564329 (no FBA). #lucky-ads p1795181959282709.
- Drive: Bonk_Amazon_Report PDF, file 1MN7W6VEowKeJre8Dzgzy9Y0yjV-2aYYW.
- Fireflies: "Bonk Amazon", Oct 20 2026, https://app.fireflies.ai/view/01M5AJ2DJ507Q0K0NX804CT516
- Triple Whale warehouse, Bonk Golf and Lucky Golf: `search_terms_table`, `amazon_sales_traffic_table` (schemas and read only queries).
- Code: `account-health/worker/src/worker.js`, `clientpost.js`, `checkin.js`, `pulse.js`; `profit/worker/src/hub.js`; `profit/v2.js`; `profit/callscreen.js`.
- Mock: `Amazon.dc.html`, `Amazon.png`.
- https://datadive.tools/pricing
- https://www.sellerlabs.com/blog/top-amazon-reports-weekly-review/
- Web search summaries: sell.amazon.com/blog/brand-analytics, amalytix.com (Search Query Performance), sellerlabs.com and junglescout.com KPI guides, datadive.tools and review sites (Rank Radar, Listing Builder).
