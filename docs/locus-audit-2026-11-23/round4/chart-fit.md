# Round 4: chart fit. Is each chart the right one?

Date: 2026-11-24. Read only. Nothing was written, posted or changed in Meta, Slack, Shopify, Locus or anywhere else. Only this file was created.

Read for this: `round3/flow-study.md`, `round2/welltv-x.md`, `round3/journeys.md` (lines 86, 158, 159), and the three mock screens `BuyNext.png`, `PathToPurchase.png`, `Customers.png` (looked at, full size). Web research on 15 tools, sources at the bottom.

How claims are marked: **[V: source]** = verified today, with the file and line or the URL. **[NV]** = not verified today (from memory of the product, or my judgement). Judgement lines are labelled "my call".

---

## 1. Short answers to Cole's four questions

**1. Are these charts good for each thing?** Three are right, three are the wrong tool for Dartee's numbers.

| Mock | Verdict | Why |
|---|---|---|
| Days-to-reorder bars + running line (Customers) | Keep, change to weekly bars for Dartee | Right chart. But daily bars on 1,573 repeat buyers are noise: most days have 1 to 10 people [V: flow-study.md:754-759]. Max's version had 365K customers [V: flow-study.md:19]. |
| LTV line against cost per new customer (Customers) | Keep the idea, fix three things | Axis starts at $100, so $111 to $135 looks like a rocket. It is sales before product cost against a cost line, so "Above cost" is not true yet. "Passes $111 in week 1" is really "passes on the first order" ($116). All three read off `Customers.png`. |
| "Same or something new" split bar (BuyNext, bottom right) | Keep. This is the real answer for Dartee | One bar, three rows: same belt 48, different colour 271, add-on 64. Readable in 2 seconds. |
| Big product flow, 4 columns (BuyNext) | Demote. Not the hero for Dartee | See section 3. About half the ribbons carry 5 people or fewer. |
| Mini belt flow on Snapshot (Customers, bottom left) | Drop | It misleads. See section 3d. |
| Channel flow, 3 touches (PathToPurchase) | Keep at channel level only, behind a ranked path list | 65% of orders are one click [V: flow-study.md:562]. The big flat ribbons are a bar chart drawn the hard way. |

**2. Is a horizontal flow chart per product the right way?** Not for Dartee, yes for a brand with 5 to 8 products and high repeat. With 34 belt colours the flow has to fold 28 colours into "Other belts", and that block becomes the biggest thing on screen (2,618 of 5,958 in column 1, read off `BuyNext.png`). A flow chart is good when there are few blocks and big flows. Better for Dartee: the split bar, a ranked "best next offer" list, and a small grid (first product down the side, next product across the top) for whoever wants detail. Keep the flow as a second tab at category level.

**3. Who came up with these, Max or the platforms?** Neither invented the chart types. They are standard charts, and the Shopify analytics apps packaged them years before WelLTV.

- The flow chart (sankey) is from 1898 (Matthew Sankey, steam engine paper), and Minard drew the same idea in 1869 [V: https://en.wikipedia.org/wiki/Sankey_diagram].
- "1st to 4th order product flow" is a Lifetimely feature called Product Journey: four columns, thicker links for more common paths, one-time buyers left out, hover for the exact count, click a product for its summary [V: web search result quoting Lifetimely help article 669 "Product Journey Walkthrough", help.useamp.com; I could not open the page itself, it returned 404]. Peel has the same thing as "Purchasing Journey": first purchase to 2nd, 3rd and 4th, with average time between [V: https://www.peelinsights.com/post/product-analytics-purchasing-journey]. Max's card is literally titled "1ST → 4TH ORDER PRODUCT FLOW" [V: flow-study.md:19]. Same template. WelLTV launched June 2026 [V: welltv-x.md:3].
- "Time between orders" bars: a plain histogram with a running-total line. Lifetimely and Triple Whale both have a report with that name [V: search results, help.useamp.com article 645; triplewhale.com blog "Analytics → Time Between Orders"].
- What is Max's own: the page grammar. One dark bar on pale bars, the 50% marker, the pill that names the top path, the sentence under the chart that reads it out, "63 products grouped as Other" said out loud [V: flow-study.md:20, 41-47, 97-106]. That is the part worth copying, and it is design, not a chart type.
- The channel flow in our mock: closest ancestor is the old Google Analytics "Behavior Flow" [NV: from memory, the search did not confirm the look]. GA4 replaced it with a tree graph called path exploration [V: https://support.google.com/analytics/answer/9317498].

**4. What other ways do platforms show this that we do not use?** Section 6 has 11 worth building and section 7 has what to skip. The top three: a "layer cake" (Daasity), a "what moved" strip with thumbnails (Motion), and benchmark bands behind our numbers (Varos, Google).

---

## 2. What "category" should mean

- **Category = Shopify product type.** One value per product, set in the Shopify product page. [V: journeys.md:86 "The order's category is the product type of its highest-priced line".]
- For Dartee that gives: **Belt, Ball marker, Hat, Glove** (plus Other). [V: flow-study.md:279-285, labels there are "Golf Belt, Ball marker, Golf hat, Golf Glove".]
- Not collections (one product sits in many, so people get counted twice). Not tags (free text, messy). [NV: my call, standard Shopify behaviour.]
- The problem for Dartee: category is too coarse. 5,756 of 5,958 first orders are a belt, and 661 of 807 second orders are belt then belt [V: flow-study.md:281, 293]. Product is too fine (34 colours). So Dartee needs **three zoom levels**:
  1. Category (product type): Belt, Ball marker, Hat, Glove.
  2. Group (new, optional per brand): for Dartee a belt family, for example Black, White, Brown, Bright, or Gator, Caiman, Solid. Would come from a tag or a small map in Brand settings. [NV: my call, not built, needs Cole or Dartee to say which grouping matters.]
  3. Product: the single colour. Only as a filter or in the grid, never as 34 blocks.
- Bundles need a rule (count as the category of the highest-priced line, as now) and the page should say so in one grey line.

---

## 3. The sankey, honestly

### 3a. When it works
- 4 to 8 blocks per column. Big flows (hundreds per ribbon). Two or three columns. A story where the *switch* is the news ("starter kit buyers move to refills").
- High-repeat brands: consumables with a handful of products. [NV: my call. Applies to gum, patches, supplements. I did not pull a high-repeat brand's numbers.]

### 3b. When it is a hairball
- **Per product with 34 colours.** In the product view, 24 of the 46 order-1-to-order-2 ribbons between the six named belts and Other carry 5 customers or fewer [V: counted from flow-study.md:152-206]. A ribbon of 2 people is not a finding.
- **Columns 3 and 4 for Dartee.** 198 and 64 customers [V: flow-study.md:130]. Every ribbon is 1 to 14 people. Drop these columns for Dartee, keep them for brands where 4th order is more than about 500 people. [NV: the 500 line is my call.]
- **Per ad.** The top path has ads with 21, 18, 11, 5, 5 orders [V: flow-study.md:678-684]. Split across 3 touches that is ribbons of 1 and 2. Never draw it.
- **Per campaign.** Same problem unless the brand has 4 or fewer live campaigns.
- **When most people take one step.** 279 of 430 orders are one click [V: flow-study.md:562]. In `PathToPurchase.png` the top half of the chart is five flat ribbons (Meta only 111, Google only 51 and so on). The interesting part, 151 orders, is squeezed into thin crossing lines at the bottom.

### 3c. What interaction it must have (or do not ship it)
All [NV: design requirements, my call. Lifetimely's hover and click are verified above.]
1. Hover or tap a block: its ribbons go full colour, everything else drops to about 10%.
2. Hover a ribbon: a label with from, to, count, share, median days.
3. Click a block: it filters the whole page (tiles, lists, the sentence) to that product or channel. Click again to clear.
4. A minimum ribbon size. Anything under about 10 people is folded into one pale "small paths" ribbon and listed in a table.
5. "Did not order again" always drawn, squeezed, with the real number on it. Max hides it [V: flow-study.md:26]; that makes repeat look bigger than it is.
6. Phone: two columns at a time, tap opens a bottom sheet [V: flow-study.md:112, already the plan].
7. Always a "show as list" switch. Some people will never read a flow chart.

### 3d. One thing in the mock that misleads
The mini flow on the Snapshot page shows only the top 4 belts on both sides. It says "Shadow Storm Black, 33 came back" and "Same belt again: 38 of 92" (41%) [V: read off `Customers.png`]. The real numbers are 71 came back and 48 of 383 (13%) rebought the same belt [V: flow-study.md:140, 161, 269 and `BuyNext.png` tile]. Cutting the picture to four belts turns a 13% story into a 41% story. Replace it with the split bar from the BuyNext page.

---

## 4. Question by question

Format per question: what is used in the wild, who originated it, best for Dartee, best for a high-repeat brand, what to drop. "Dartee-like" = 34 colours, 13.5% come back [V: flow-study.md:130].

### 4.1 What do they buy next?
- **In the wild:** flow chart across 4 orders (Lifetimely Product Journey, Peel Purchasing Journey, WelLTV) [V: section 1]. Polar lists "product journey visualization" and repeat rate by first product and by repurchased product at 30/60/90/365 days [V: https://www.polaranalytics.com/alternatives/lifetimely, vendor page]. Triple Whale has "Product Journeys" [V: page exists, https://www.triplewhale.com/university/product-journeys; its look is NV, page returned 403]. For same-basket: Peel's Market Basket Analysis with product images and sort [V: https://www.peelinsights.com/post/automated-market-basket-analysis-for-ecommerce].
- **Origin:** standard chart (sankey). The 4-order ecommerce version is a platform feature (Lifetimely, Peel), not Max's.
- **Best for Dartee:** (1) the split bar "same belt / different colour / add-on", (2) ranked list "best next offer per first product" with the count shown and a "thin" tag under about 30 people (Shadow Storm Black to Storm Trooper White is 10 of 71 people, shown as "14%" in the mock [V: flow-study.md:156 and `BuyNext.png`]), (3) a grid of first product by next product for detail. Flow at category or group level on a second tab.
- **Best for high repeat:** the flow chart is right. Top 6 to 8 products, 3 columns, with the interaction in 3c.
- **Drop:** columns 3 and 4 for Dartee, the mini flow on Snapshot, the "Top loyalty flow, 16 customers" pill (16 people is not a headline).

### 4.2 When do they come back?
- **In the wild:** histogram of days between orders (Lifetimely Time Between Orders with buckets and an order-number filter [V: search result quoting help.useamp.com article 645]; Triple Whale; WelLTV with the 50% marker [V: flow-study.md:35-47]). Cohort grid: Shopify's customer cohort report is a heat grid by first-order month, with a retention-curve view [V: https://help.shopify.com/manual/reports-and-analytics/shopify-reports/report-types/customers-reports and shopify.com/blog/cohort-retention-analysis].
- **Origin:** standard charts (histogram, running-total line, cohort grid). The 50% marker and peak bar are Max's styling.
- **Best for Dartee:** weekly bars (13 bars: 171, 169, 95, 83 ... [V: flow-study.md:735-749]) plus a separate "after day 90: 636 (40%)" bar, because 40% of repeats are off the chart [V: flow-study.md:731]. Keep the running line and the day-55 marker. Put the sentence first.
- **Best for high repeat:** daily bars exactly like Max's, plus the cohort grid.
- **Drop:** daily bars for any brand under about 5,000 repeat buyers [NV: threshold is my call]. The peak tag "Day 7: 41" for Dartee, since same-day (70) is the true peak and day 7 is 41 people [V: flow-study.md:715].

### 4.3 LTV against cost per new customer
- **In the wild:** cumulative LTV line per cohort (Polar "Cohort Evolution Graph" [V: https://intercom.help/polar-app/en/articles/5649397-understanding-cohort-analysis]). Cohort table with a green break-even marker when accumulated gross margin passes CAC (Lifetimely [V: https://help.useamp.com/article/1124-ltv-cohort-report-overview]). LTV by acquisition channel and "max CAC I can afford" (Polar [V: vendor page, polaranalytics.com/claude-for-ecommerce/skills/ltv-by-channel]). Predicted CLV (Klaviyo [V: help.klaviyo.com/hc/en-us/articles/17797865070235]).
- **Origin:** standard (cumulative line, cohort table). The payback marker is a platform feature.
- **Best for Dartee:** one line of **margin** per customer over days, a flat line for cost per new customer, and the day they cross called out ("pays back on day X" or "has not paid back by day 365"). Axis from $0. With 13.5% repeat the line is nearly flat, and the honest picture is that Dartee must make money on the first order. Say that in the sentence.
- **Best for high repeat:** the same chart, one line per first-order quarter (3 or 4 lines), so you see if new cohorts are better or worse.
- **Drop:** the "Above cost" pill while the line is sales before product cost. Predicted LTV for low-repeat brands.

### 4.4 What do they click before buying (channel / campaign / ad)?
- **In the wild:** GA4 path exploration is a tree graph [V: support.google.com/analytics/answer/9317498]. Northbeam's Orders page gives average touchpoints before converting and the most common touchpoints [V: https://docs.northbeam.io/docs/orders-page-1]. Shopify shows a per-order "conversion summary" with a timeline of visits [V: https://help.shopify.com/en/manual/orders/conversion-summary]. Triple Whale says you can "follow the exact customer journey" of each order [V: vendor page triplewhale.com/attribution; the screen itself NV]. The classic is a ranked "top conversion paths" table (old Google Analytics) [NV: memory].
- **Origin:** standard (ranked table; sankey and tree for the picture). None of this is Max's; WelLTV has no ad-path page that we saw [V: welltv-x.md:7-14 menu list].
- **Best for Dartee:** a "touches before buying" bar (1 / 2 / 3 / 4+: 279, 71, 49, 31) and a ranked list of the top 10 paths drawn as chips ("Meta → Google → bought, 13") [V: flow-study.md:560-670]. Then the "Inside the top path" cards, which are already the best part of the mock. The channel flow can sit under a "see as a flow" switch.
- **Campaign level:** ranked chip list only. **Ad level:** the two-card "first click, second click" view only.
- **Best for high repeat:** same. Path length depends on price and channel mix, not on repeat.
- **Drop:** the flow at campaign or ad level. The "Other" channel as a coloured block until someone checks what Triple Whale's "Excluded" means [V: flow-study.md:772].

### 4.5 Which ads bring customers who come back?
- **In the wild:** LTV or repeat rate by first-touch channel or first product in a table or bars (Polar, Lifetimely cohort filters) [V for Polar by channel, vendor page; Lifetimely filters NV]. WelLTV does it for email campaigns: first-time against returning revenue, split bar per row [V: flow-study.md:69-77]. Nobody I found does it per ad with a chart. [NV: absence is not proof.]
- **Origin:** standard ranked bars. Platform feature at channel level.
- **Best for Dartee:** not per ad. An ad with 21 orders and an 8% comeback rate is 2 people. Show it by channel, by campaign, and by first product, with the count beside every bar and a "thin" tag. For low-repeat brands swap the question to something that is known on day 1: first-order value and margin per new customer, by ad. [NV: my call.]
- **Best for high repeat:** per ad works once an ad has roughly 200+ first customers. Ranked bars with thumbnail, 90-day comeback rate, store average as a tick.
- **Drop:** the mock card's per-ad percentages (14%, 11%, 9%, 6%). They are example numbers [V: `Customers.png` footer] and would be noise if real.

### 4.6 Where do people drop on the site?
- **In the wild:** funnel bars. Shopify's online store conversion report: sessions, added to cart, reached checkout, converted [V: help.shopify.com conversion summary page, section on the online store conversion report]. GA4 funnel exploration with open and closed funnels and a "trended funnel" that draws each step over time [V: https://support.google.com/analytics/answer/9327974]. Lifetimely has a funnel report [V: help.useamp.com article 671 exists; look NV].
- **Origin:** standard chart.
- **Best for both:** horizontal step bars with the drop between steps as the big number, a benchmark tick on each step, and the trended funnel underneath (so you can see the day checkout broke). Split by phone / desktop and by top landing page as small side-by-side copies.
- **Drop:** a flow chart for this. Steps are fixed, so bars say it faster.

### 4.7 Is the month on plan?
- **In the wild:** running total against a goal line; bullet bars (a bar with a target tick, a standard chart by Stephen Few [NV: memory]). WelLTV's weekly KPI grid, 8 weeks by about 18 numbers [V: welltv-x.md:34]. Varos shows your number next to low, median and top performers [V: https://varos.com/blog/varos-dashboard-v2].
- **Origin:** standard.
- **Best for both:** one running-total line for sales against the plan line, with a dotted "where the month lands" projection, and three bullet bars under it (spend, MER, new customers). One sentence: "On pace for $X, $Y short of plan."
- **Drop:** gauges and dials. A sparkline in every tile (the mock's tile sparklines are example data [V: `BuyNext.png` footer], and a trend of "bought the same again" has no meaning).

### 4.8 Which ads are winning?
- **In the wild:** Motion: top-ten leaderboard, a "performance shifts" section (scaling, declining, newly launched), comparative reports that group ads by a shared trait and show a bar per group plus a table, click a bar to see the ads [V: https://help.motionapp.com/en/articles/8757626-identify-creative-trends-with-comparative-reports and motionapp.com pages]. Triple Whale creative dashboard: Card, Bar and Line views, select creatives to compare trends, previous-period value beside each number, group by tag [V: https://kb.triplewhale.com/en/articles/6362638-analyze-creative-performance-with-creative-cockpit]. Atria Radar: grades each ad, two tabs "Winners" and "High Iteration Potential", grading on hook, retention, click-through, conversion [V: https://intercom.help/atria-e5456f8f6b7b/en/articles/16845172-what-is-radar].
- **Origin:** the tool makers' own idea (thumbnail-first cards came from the creative tools, Motion first as far as I know [NV]). Bars and tables are standard.
- **Best for both:** thumbnail cards ranked by the brand's goal measure, each with one bar and a verdict word. Above it, bars by group (angle, creator, format). This matches "ad set first": show the set's scorecard beside the ad.
- **Drop:** line charts of 20 ads at once. Letter grades that hide the number.

### 4.9 What changed?
- **In the wild:** previous-period value beside each number (Triple Whale [V: same KB article]). "Performance shifts" lists (Motion [V]). Klaviyo's RFM report has a "group change over time" view of customers moving between groups [V: help.klaviyo.com/hc/en-us/articles/17797889315355; the exact chart type NV]. Notes pinned on a trend line (old Google Analytics annotations [NV: memory]).
- **Origin:** standard.
- **Best for both:** the main trend line (MER or sales) with small markers on the days we changed something, pulled from the Locus Change Log. Tap a marker to see the change. No other tool has our change log, so this is the one chart only Locus can draw. [NV: the Change Log exists per team notes; I did not check its data shape today.]
- **Drop:** a separate "changes" table with no link to the numbers.

---

## 5. Dartee against a high-repeat brand, on one screen

| Question | Dartee-like (many variants, low repeat) | High repeat, few products |
|---|---|---|
| Buy next | Split bar + ranked next-offer list + grid | Flow chart, 3 columns, 6 to 8 blocks |
| Come back when | Weekly bars + "after day 90" bar | Daily bars, Max style, plus cohort grid |
| LTV vs cost | One margin line, mostly flat, be honest | One line per quarter cohort, payback day |
| Ads that bring repeat buyers | By channel and first product only | Per ad, ranked bars with thumbnails |
| Path to purchase | Touch-count bar + ranked chip list | Same |

Rule for the build [NV: my call]: every chart picks its form from the data. Under a set number of people per mark, it falls back to the simpler form and says why ("too few repeat buyers for a daily view").

---

## 6. Visual ideas from these tools that Locus does not have yet

"Not in Locus" was checked only by a word search of `profit/` and `account-health/worker/src` on 2026-11-24. "sankey", "layer cake", "small multiples" return 0 files [V: grep]. "cohort", "scatter", "benchmark", "payback" do appear in a few files, so parts of items 2, 6 and 9 may exist in some form [NV: not opened].

| # | Idea | Seen at | Why it is worth it | Data needed |
|---|---|---|---|---|
| 1 | **Layer cake.** Sales per month stacked by the quarter the customer first bought | Daasity [V: https://help.daasity.com/core-concepts/dashboards/report-library/acquisition-marketing/ltv-and-rfm] | One picture of "is this business living on new customers". For Dartee it will be almost all top layer, which is the true story for the client call | Orders with customer id and first-order date. Have it |
| 2 | **Payback marker.** Margin per customer over time with a green dot the day it passes cost per new customer | Lifetimely [V: help.useamp.com/article/1124] | Answers "can we afford this CAC" with one dot | Orders, COGS or margin % per brand, ad spend, new customers. Margin settings need fixing first (Grunk's is wrong per the 11-11 notes) |
| 3 | **First product by next product grid** (shade = share, number in the cell) | Standard chart; Polar has the table form [V: vendor page] | Shows 10 x 10 products without one crossing line. The answer to 34 colours | Order line items. Have it from July 2025 for Dartee [V: flow-study.md:125] |
| 4 | **Ranked path chips** ("Meta → Google → bought, 13") | Old GA top conversion paths [NV]; Northbeam common touchpoints [V] | Readable at campaign and ad level where a flow is not | `pixel_orders_table`, already pulled [V: flow-study.md:550] |
| 5 | **One order's journey** as a timeline (click an order, see each click with date and ad thumbnail) | Shopify conversion summary [V]; Triple Whale order journey [V page, NV screen] | Makes attribution feel real in a client call. Three real orders beat one average | Pixel touches with click time per order. Have it for TW brands |
| 6 | **Every brand's reorder shape side by side**, same axes | Max's slide [V: flow-study.md:59-67] | Agency view. Tells us at a glance which brands deserve a win-back flow and when | The 4.2 query per brand |
| 7 | **"What moved" strip**: Scaling, Dropping, New this week, with thumbnails | Motion performance shifts [V] | It is the media buying call in one row | Ad spend and TW sales, this week against last. Have it |
| 8 | **Bars by group** (angle, creator, format), click a bar to open its ads | Motion comparative reports [V]; Triple Whale tags [V] | Judges the idea, not the single ad. Fits "ad set first" and the creator sets | Ad names or tags mapped to angle and creator. Partly have it |
| 9 | **Benchmark band** behind a number (low, typical, top) | Varos tiers [V]; Google Analytics peer band, 25th to 75th percentile [V: support.google.com/analytics/answer/13771577] | Stops the "is 1.9% good?" question | A benchmark source. Our own brands are too few; needs Varos or Meta's benchmark data [NV: not checked what we can get] |
| 10 | **Which part is weak** per ad: four tiny bars for hook, hold, click, convert, with "close to a winner" as its own tab | Atria Radar [V] | Tells the editor what to recut, not just that the ad lost | Meta delivery numbers (3-second views, hold, CTR) plus TW conversion. Have it |
| 11 | **Change markers on the trend line**, from the Change Log | GA annotations [NV]; nobody has our log | Only Locus can draw it. Answers "what changed" on the same chart as "what happened" | Change Log rows with date and brand [NV: shape not checked] |

Also worth a look later [NV]: GA4's trended funnel (4.6) and Klaviyo's "expected date of next order" as a "due back this week" list, for high-repeat brands only.

---

## 7. Not worth building

1. A flow chart per ad or per campaign. Ribbons of 1 and 2 orders.
2. The per-product flow with 34 colours as the default view.
3. 3rd and 4th order columns for any brand where they hold under a few hundred people.
4. Daily bars for small brands. Weekly is the same answer without the noise.
5. Per-ad "comes back" percentages for low-repeat brands.
6. Predicted LTV (AI forecast). Klaviyo and Lifetimely have it [V]; with 13.5% repeat it predicts almost nothing, and nobody can check it.
7. An RFM grid (champions, at risk and so on). Built for brands where people buy many times.
8. A month-by-month cohort heat grid for Dartee. Cells would hold 3 to 10 people. Fine for high-repeat brands.
9. Sunbursts, chord (circle) diagrams, radial anything. Pretty, slow to read. [NV: none of the 15 tools leads with one, as far as I saw.]
10. A sparkline in every tile. Only where the trend means something.
11. The 4-column flow squeezed onto a phone.
12. A second axis on any chart other than the reorder bars.

---

## 8. Not verified, in one place

- Lifetimely's Product Journey details come from a search result quoting its help article. Both help URLs I tried returned 404, so I did not read the page.
- How Triple Whale's Product Journeys and per-order journey screens look (403 and vendor pages only).
- Whether Peel's Purchasing Journey is drawn as a flow chart. The post has a screenshot but does not name the chart.
- That Lifetimely or Peel shipped the 4-order flow before WelLTV by years (strongly believed, launch dates not looked up; WelLTV's June 2026 launch is verified).
- Old Google Analytics Behavior Flow, top conversion paths, annotations; bullet chart origin. From memory.
- Motion: no scatter or thumbnail-in-bar chart was confirmed. Atria: no letter grades confirmed. Varos: band look not confirmed, only the three tiers.
- Glew, Repeat and other retention tools: nothing useful found, not covered.
- High-repeat brand advice is judgement. No high-repeat brand's numbers were pulled.
- All thresholds (10 people per ribbon, 30 for "thin", 200 first customers per ad, 5,000 repeat buyers for daily bars) are my calls.
- "Locus does not have it" rests on a word search of the code, not on opening the app.
- Dartee's product types being exactly "Belt, Ball marker, Hat, Glove" in Shopify: the warehouse labels are "Golf Belt, Ball marker, Golf hat, Golf Glove"; Shopify admin was not opened.

## Sources

Files: `docs/locus-audit-2026-11-23/round3/flow-study.md`, `round2/welltv-x.md`, `round3/journeys.md`; mock screens `BuyNext.png`, `PathToPurchase.png`, `Customers.png` in the session scratchpad `prev` folder.

Web (opened or returned by search 2026-11-24):
- https://en.wikipedia.org/wiki/Sankey_diagram
- https://help.useamp.com/article/669-product-journey (404 on open; quoted by search)
- https://help.useamp.com/article/645-time-lag-between-orders-report-walkthrough
- https://help.useamp.com/article/1124-ltv-cohort-report-overview
- https://help.useamp.com/article/671-funnel-report-walkthrough
- https://www.peelinsights.com/post/product-analytics-purchasing-journey
- https://www.peelinsights.com/post/automated-market-basket-analysis-for-ecommerce
- https://www.triplewhale.com/university/product-journeys (403 on open)
- https://kb.triplewhale.com/en/articles/6362638-analyze-creative-performance-with-creative-cockpit
- https://www.triplewhale.com/attribution
- https://www.polaranalytics.com/alternatives/lifetimely
- https://intercom.help/polar-app/en/articles/5649397-understanding-cohort-analysis
- https://www.polaranalytics.com/claude-for-ecommerce/skills/ltv-by-channel
- https://docs.northbeam.io/docs/orders-page-1
- https://help.shopify.com/en/manual/orders/conversion-summary
- https://help.shopify.com/manual/reports-and-analytics/shopify-reports/report-types/customers-reports
- https://www.shopify.com/blog/cohort-retention-analysis
- https://support.google.com/analytics/answer/9317498 (path exploration)
- https://support.google.com/analytics/answer/9327974 (funnel exploration)
- https://support.google.com/analytics/answer/13771577 (benchmark band)
- https://help.motionapp.com/en/articles/8757626-identify-creative-trends-with-comparative-reports
- https://motionapp.com/solutions/creative-reporting-tool
- https://intercom.help/atria-e5456f8f6b7b/en/articles/16845172-what-is-radar
- https://varos.com/blog/varos-dashboard-v2
- https://help.daasity.com/core-concepts/dashboards/report-library/acquisition-marketing/ltv-and-rfm
- https://help.klaviyo.com/hc/en-us/articles/17797865070235 (CLV)
- https://help.klaviyo.com/hc/en-us/articles/17797889315355 (RFM)
