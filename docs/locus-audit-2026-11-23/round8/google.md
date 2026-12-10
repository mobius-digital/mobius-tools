# Round 8: the Google section, audited

Date: 2026-11-24. Read only. Nothing was changed in Locus, Google Ads, Triple Whale, Slack or the code. The only file written is this one.

How to read the proof tags:
- **[V: file:line]** = I read that line in this worktree today. `AH` = `account-health/worker/src`, `PW` = `profit/worker/src`.
- **[V: live, route]** = read today through `locus_get` (Dartee and Lucky, Oct 25 to Nov 23 unless a date is given).
- **[V: TW]** = read today from Triple Whale's own warehouse (table `pixel_joined_tvf`, channel `google-ads`, model Triple Attribution), read only.
- **[V: call, date, time]** = Fireflies transcript. Nov 23 = `01M7ZB6QNW5MY969R46DBZ5RSJ`, Nov 16 = `01M71EFRMT7KW8BG21E7RWG78D`, Nov 9 = `01M6V9MKNH7YST86ACW6KZ5NHC`, Nov 18 = `01M7QCFNPG857KQ2SVEFW8YQKV`.
- **[V: URL]** = a web page found today. I read the search summary, not every page in full.
- **[NV]** = not verified. A judgement, general knowledge, or something I could not check.

---

## 1. The answer

1. **The Google page in Locus answers "what did Google say it sold". Nobody needs that question answered.** The Campaigns table, the top ads, the search terms and the leak finder all judge Google on Google's own count [V: `profit/v2.js:2087-2089`, `:2104-2106`; `AH/leaks.js:317-326`]. That breaks the standing rule that every sale number is Triple Whale's.
2. **The real story is hidden: Google is a brand search machine with a weak non-brand side.** Last 30 days, Triple Whale 7-day credit [V: TW]:
   - Lucky: brand search is 12% of Google spend ($1,107 of $9,258) and 55% of Google sales ($12,602 of $23,007). Everything else: $8,151 spent, $10,405 back, **1.28x**.
   - Dartee: brand search is 26% of spend ($1,327 of $5,066) and 66% of sales ($9,260 of $14,080). Everything else: $3,739 spent, $4,820 back, **1.29x**.
   - Both brands have a 2.5x goal. The blended Google number (Lucky 2.49x, Dartee 2.78x) looks fine only because brand search carries it.
3. **Locus cannot show that today.** It keeps Triple Whale sales per ad id and throws away the campaign id Triple Whale sends [V: `AH/worker.js:1704`, `:1729`, `:1758`]. So there is no Triple Whale number per Google campaign anywhere in Locus. Triple Whale itself has it, per campaign, with new customers [V: TW].
4. **Six things a Google buyer checks every week are not read at all**: impression share and lost to budget, Shopping products, Merchant Center feed health, the Performance Max channel split, new against returning customers, landing pages by campaign. Grep for each in both workers: zero hits [V: grep today, list in section 3].
5. **Search terms cover a fifth of the spend.** The screen shows the top 50 by spend [V: `AH/google.js:301`]. On Dartee that is about $1,108 of $5,066 (22%). On Lucky about $1,635 of $9,256 (18%). Performance Max, which is 55% of Dartee's Google spend and 47% of Lucky's, shows no search terms on screen at all [V: live, `/api/google/ads` and `/api/google/ads-terms`; sums are mine].
6. **Radhesh told Cole "there's no API for GMC" (Merchant Center) [V: call, Nov 16, 26:57]. There is one.** Google's Merchant API reports approved, pending and disapproved products with the reasons [V: https://developers.google.com/merchant/api/guides/accounts/aggregate-product-statuses]. Locus just never connected it.
7. **What I would do:** rebuild the Google area around three reads (brand against non-brand, products, search themes), judge every row on Triple Whale with Google's count as the second column, and cut "Live now", "Top ads" as a gallery, and every Google vanity number. Build order in section 9.

---

## 2. What Locus has for Google today

### Reads, all straight from Google Ads, cached an hour

| What | Route | What comes back | Proof |
|---|---|---|---|
| Campaigns | `/api/google/ads` | Every campaign that spent: status, type, daily budget, spend, impressions, clicks, Google's conversions and value. Plus account totals by day | [V: `AH/google.js:217-229`; live, both brands] |
| Top ads | `/api/google/ads-ads` | Top 20 ads by spend with headlines, descriptions, pins, ad strength, final URL. Top 20 Performance Max asset groups with strength | [V: `AH/google.js:278-296`; live, Lucky] |
| Search terms | `/api/google/ads-terms` | Top 50 terms by spend with campaign, ad group, and whether it is already a keyword | [V: `AH/google.js:299-303`; live, both] |
| Changes | `/api/google/ads-changes` | Last 30 days, in plain words: who, where, old to new | [V: `AH/google.js:365-376`; live, Dartee] |
| Leak finder | `/api/leaks` | Non-converting search terms judged by AI, Performance Max search categories, campaigns over the cut line, video view rate | [V: `AH/google.js:434-468`; `AH/leaks.js:289-333`; live, Lucky] |
| Organic search | `/api/google/search` | Search Console clicks by query, already tagged brand or not brand | [V: `AH/google.js:192-214`; live, Lucky] |
| Google total, Triple Whale credit | `/api/hub/paid?platform=google` | Spend, clicks, Triple Whale sales and orders, Google's own sales beside it, by day | [V: `PW/hub.js:1053-1055`; live, Dartee] |

### Changes a person can make from Locus

- Turn a campaign on or off, change its daily budget, with undo. Shared and lifetime budgets are refused with the reason [V: `AH/google.js:385-426`].
- Add an exact negative keyword on a campaign, with undo [V: `AH/google.js:473-493`].
- Through Ask Locus only: bid target, rename, add keywords, keyword bid, ad text [V: `AH/googlewrite.js`, noted in `round3/platform-coverage.md:73`; I did not re-read that file line by line today].

### What works well and should stay

- **Changes made is good.** It shows the things that matter in plain words. Example from Dartee: "[MD] | Pmax | FDO | TOF | NB: daily budget $30.00 to $50.00 (+67%)" on Nov 11, "MD | Search | Gifting: target ROAS from 245% to 175%" on Nov 18, "Added negative keyword "$200 belt" (exact)" on Nov 16 [V: live, `/api/google/ads-changes`]. It already flags noise (20 "Added asset" rows on Nov 23 are marked as not mattering).
- **The budget and on/off controls.** Cole used the idea in the meeting: "I could increase budget right here if I wanted to" [V: call, Nov 16, 26:20].
- **The leak finder's cross check.** It already says "Google's own value is about 9% above what Triple Whale credits Google, so it is somewhat over-claiming" on Lucky's Pmax Wedges [V: live, `/api/leaks`].
- **Brand tagging of organic queries.** The brand word matcher exists [V: `AH/google.js:206-209`]. It is used for Search Console only. It is the exact tool the paid side is missing.

---

## 3. What is wrong

### 3.1 Sales on the Google page are Google's count

- The campaign table's Conversions and Value columns say "Google's own count" [V: `profit/v2.js:2104-2106`]. The code comment says the Triple Whale credit "stays on the Overview job" [V: `profit/v2.js:2087-2089`].
- The leak finder judges campaigns on "Google Ads, its own count" [V: `AH/leaks.js:325`; live text on Lucky: "$3,067 spent, 27.8 conversions, $110 each (Google Ads, its own count, last 30 days)"].
- The Google goal is only read by the leak finder [V: `AH/leaks.js:166-167`; `profit/index.html:12175` labels it "Leak finder"].
- The new mock repeats it: the big tiles are "Sales, Google's count $13,709" and "Google ROAS, Google's count 3.47x", with Triple Whale as small print, and the footer says the Triple Whale figure is an example [V: `mocks/project/Google.dc.html` text].

Why it matters, with real numbers [V: TW, 7-day window, Oct 25 to Nov 23]:

| Lucky campaign | Spend | Google says | Triple Whale says | TW orders | New customers |
|---|---|---|---|---|---|
| Pmax, Wedges, NB | $3,067 | $4,595 (1.50x) | $2,832 (0.92x) | 17 | 15 |
| Shopping, Wedges | $1,608 | $2,664 (1.66x) | $2,527 (1.57x) | 12 | 12 |
| Shopping, Putters | $1,579 | $2,356 (1.49x) | $1,588 (1.01x) | 6 | 6 |
| Pmax, hats | $1,254 | $3,156 (2.52x) | $3,336 (2.66x) | 18 | 16 |
| Branded Search | $1,107 | $10,759 (9.7x) | $12,602 (11.4x) | 64 | 51 |
| DG, Prospecting | $457 | $551 (1.21x) | $122 (0.27x) | 1 | 1 |
| DG, RT | $186 | $38 | $0 | 0 | 0 |
| **Total** | **$9,258** | **$24,119 (2.61x)** | **$23,007 (2.49x)** | **118** | **101** |

| Dartee campaign | Spend | Google says | Triple Whale says | TW orders | New customers |
|---|---|---|---|---|---|
| [MD] Pmax, Belts | $1,706 | $4,620 (2.71x) | $3,227 (1.89x) | 25 | 23 |
| Search, General (brand) | $1,327 | $10,689 (8.1x) | $9,260 (7.0x) | 63 | 36 |
| [MD] Pmax, FDO, TOF, NB | $1,099 | $1,455 (1.32x) | $974 (0.89x) | 9 | 8 |
| [MD] Shopping, TOF, NB | $499 | $338 (0.68x) | $349 (0.70x) | 3 | 3 |
| MD, Search, Gifting | $253 | $311 (1.23x) | $165 (0.65x) | 2 | 2 |
| DG, RT | $182 | $316 (1.74x) | $105 (0.58x) | 1 | 1 |
| **Total** | **$5,066** | **$17,729 (3.50x)** | **$14,080 (2.78x)** | **103** | **73** |

What the tables say that Locus does not:
- The totals agree within about 5% on Lucky. On Dartee Google claims about a quarter more than Triple Whale. **The campaigns do not.** Google credits non-brand campaigns more than Triple Whale does, because Triple Whale's last click hands the sale to the brand search that came after.
- Cost per new customer on non-brand Google: Lucky $8,151 for 50 new customers, **$163 each**. Dartee $3,739 for 37, **$101 each**. Goals are $64 and $47 [V: TW for the counts; goals from memory note `ad-calls-v2.md`; division is mine].
- Dartee's non-brand Pmax budget was raised 67% on Nov 11 while it ran at 0.89x on Triple Whale [V: live changes + TW]. That may still be the right call (see 3.2), but nobody could see the two facts side by side.

### 3.2 Radhesh does not trust Triple Whale per campaign, and he has a point

His words: "it's not like Meta where each campaign attributes... Google just search takes all the credit if they are clicking second time on the brand and purchasing" and "for PMAX as well, like 70% of our traffic is non brand, right, and then we get zero attributed sales. So that doesn't make sense" [V: call, Nov 16, 27:49 to 28:09].

He is right that last click starves the campaigns that start the journey. He is wrong if that becomes "so judge on Google's count". The honest fix is three columns side by side, and a different yardstick for non-brand:

- Google's count (what Google's bidding sees).
- Triple Whale last click (what Locus uses everywhere).
- **New customers and cost per new customer** (what non-brand is for). Triple Whale holds this per campaign [V: TW].

Then the argument in the meeting ends, because both numbers are on the screen.

### 3.3 "Brand" is a campaign name, not a fact

- Dartee's brand campaign paid $18.30 for one click on "buckley belts review", $13.04 on "sunderland of scotland rain gear", $10.80 on "golf stores near me", $4.96 on "academy golf balls" [V: live, `/api/google/ads-terms`, campaign "Search | General", ad group "Brand"].
- Lucky's "Branded Search" campaign holds a dynamic search ad group that spent $480 and matched "wedge yardage chart" and "golf club topper" [V: live, `/api/google/ads-ads` ad ids 478210262589 and 632366411943; `/api/google/ads-terms`].
- Lucky's Shopping campaigns catch the brand name: "lucky golf" spent $49.30 in Shopping Putters and $31.46 in Shopping Wedges [V: live, `/api/google/ads-terms`].
- Whether the Performance Max campaigns exclude brand terms: [NV]. Dartee's "[MD] Pmax | Belts" has no "NB" in the name and 23 of its 25 Triple Whale orders are new customers, so it is probably mostly non-brand, but I could not read brand exclusions.

So brand against non-brand has to be worked out per search term with the brand word matcher Locus already has, not by campaign name.

### 3.4 Six reads that do not exist

Grep of both workers today, zero hits for each [V: grep]:

| Missing read | Google's name for it | What it answers | Google allows it? |
|---|---|---|---|
| Impression share | `search_impression_share`, `search_budget_lost_impression_share`, `search_rank_lost_impression_share` | Is this campaign capped by budget or by bids? | Yes. Google's own sample query uses these fields [V: https://developers.google.com/google-ads/api/docs/shopping-ads/reporting]. At campaign level: [NV], general knowledge |
| Shopping products | `shopping_performance_view` | Which products carry Shopping, which eat money | Yes [V: same page] |
| Feed health | Merchant API | Are best sellers approved? | Yes, a second API and a client permission [V: https://developers.google.com/merchant/api/guides/accounts/aggregate-product-statuses] |
| Performance Max channel split | `segments.ad_network_type` | How much of Pmax is Search, Shopping, YouTube, Display | Yes from API v23 [V: https://developers.google.com/ads/blog/posts/2026/01/introducing-channel-level-reporting-for]. Locus is on v25 [V: `AH/google.js:32`] |
| New against returning | new customer reporting | Is Google finding new people? | In the Google Ads screen yes [V: https://searchengineland.com/google-ads-adds-dedicated-reporting-for-new-customer-acquisition-485012]. The exact API field: [NV]. Triple Whale already has it per campaign [V: TW] |
| Landing pages per campaign | `landing_page_view` | Where Google sends people and whether they buy | [NV], general knowledge. GA4 paid landing pages exist for the leak finder [V: `AH/google.js:509`] |

Cole asked the impression share question out loud: "the $6 per day, 15... are those too small for Google... which ones are capped by the amount of search, which ones are not capped by that" [V: call, Nov 16, 25:33 to 25:53]. Radhesh's answer was not clear on the recording. One column would have answered it.

### 3.5 The leak finder has three faults

1. **"No conversion" is not true for every row.** The filter is "under half a conversion" [V: `AH/google.js:438`]. Lucky's list says "$464 spent on them in the last 30 days, no conversion", but its top row, "reaper putter" ($114.55), has 0.39 conversions and $99.67 of value in the search terms read [V: live, `/api/leaks` and `/api/google/ads-terms`].
2. **Check "reaper" before anyone blocks it.** Six "reaper" rows are $181 of the $464 (39%). The term got 14,838 impressions in Lucky's Shopping Putters campaign, far more than any true competitor term. That pattern usually means the feed has a product Google matches to the word [NV: I did not check Lucky's catalog]. The memory note records the same mistake once before, with "shamrock golf clubs".
3. **It says Performance Max negatives cannot be added by API. They can.** The text: "Google does not let Locus add negatives to Performance Max by API" [V: `AH/leaks.js:315`]. Google's docs list campaign level negative keywords for Performance Max, up to 10,000 [V: https://developers.google.com/google-ads/api/performance-max/create-campaign-criteria; https://developers.google.com/ads/blog/posts/2025/08/unlocking-enhanced-performance-max]. Radhesh added one by hand on Nov 16 [V: live, `/api/google/ads-changes`].

### 3.6 Smaller things

- **Three "Triple Whale" numbers for one month.** Dartee Google: Locus shows $15,704 [V: live, `/api/hub/paid`]. Triple Whale's own table shows $14,081 on a 7-day window and $20,123 on a lifetime window [V: TW]. Lucky: Locus $23,696 [V: live, `/api/leaks` context], Triple Whale $23,007 at 7 days and $31,966 at lifetime [V: TW]. Which window Locus's feed uses: [NV]. Pick one and print it on the page.
- **Google restates.** Lucky brand search value read $11,416 straight from Google today and $10,759 in Triple Whale's stored copy [V: live vs TW]. Google dates a sale by the day of the click and can add it up to 90 days later; Triple Whale dates it by the order [V: https://support.google.com/google-ads/answer/7457111; `account-health/CLAUDE.md`, "Revenue is dated by the ORDER's created_at"]. So the last 7 days of Google's count always read low. The old 40% gap in the memory note is this effect on a short window.
- **Dartee's clicks got 2.3x dearer.** Cost per click $0.72 to $1.65 and CPM $13.27 to $22.48, this 30 days against the 30 before [V: live, `/api/hub/paid`]. Nothing on the page says so.
- **Paused asset groups still show as spenders.** Four of the six Lucky "Pmax | Wedges | NB" asset groups in the list are paused; together they spent $1,906 in the window [V: live, `/api/google/ads-ads`]. A reader cannot tell what is live now.
- **The staff list is stale.** Radhesh is listed on Lucky, Grunk, Bonk and Dartee [V: `AH/checkin.js:43`]. Cole said in the meeting he is no longer on one brand's Google [V: call, Nov 23, 27:55]; round 7 says Bonk's Google went to another agency [V: `round7/meeting-audit.md:113`, not re-checked by me].
- **5 of 11 brands have Google linked** (Bonk, Dartee, Grunk, Lucky, Party Patch) [V: `round3/platform-coverage.md:132`, not re-read today].

---

## 4. What Radhesh actually talks about

Three team meetings with him speaking (Nov 9, 16, 23). He did not speak on Nov 18 [V: call, Nov 18, speakers list].

| What he said or did | When | What it means for Locus |
|---|---|---|
| Asked the Dartee client for landscape YouTube videos, 15 to 30 seconds, three Mondays running, no answer. "I just shared it like second time" | Nov 9, 16:31. Nov 16, 29:04. Nov 23, 18:33 to 19:51 | His biggest blocker is an ask that gets lost. It belongs in Requests with a date, shown on the Google page as "Waiting on" |
| "There's no API for GMC so I'm not sure how you can implement in the Locus" | Nov 16, 26:57 | He wants feed data in Locus. The API exists (section 3.4) |
| Last click gives brand search all the credit; Pmax non-brand "zero attributed sales" | Nov 16, 27:49 | Three columns per campaign and a new customer yardstick (section 3.2) |
| Do not feed giveaway leads to Google as an audience: "Google is going to go off cheap traffic and it's going to mess up our main campaign" | Nov 16, 51:23 | A standing rule. Suggestions must never propose lead lists as signals |
| The only levers on Shopping are the product title and the main image. Clean product shots beat lifestyle shots. He is testing titles and wedge variants | Nov 16, 53:16 to 57:27 | A Products tab with title, image, click rate per product, and a test log |
| "Only thing would be focusing on the conversion rates... product page conversion rates" | Nov 16, 53:22 to 53:50 | Landing page conversion per product belongs beside the product |
| Click rate differs by type: non-brand Shopping is low, brand is 3 to 5% | Nov 16, 59:01 to 59:23 | Cole's "all campaigns above 1% CTR" goal does not fit. Judge click rate inside a type, never across |
| Excluded weak products (polos) from Pmax this week, "slightly helped" | Nov 23, 42:52 | Product level control is real work he does. Locus cannot see it |
| Pmax with static images "did extremely worse", so none run them; no changes during Black Friday | Nov 23, 44:16 | A lesson to store, so Suggestions stops asking for statics |
| Brand search is $80 a day, "CTR is great"; he will raise it for Black Friday because "we're gonna get more searches like from Meta" | Nov 23, 44:48 to 45:00 | He already reads brand search as demand Meta made. Locus should chart it |
| A YouTube ad someone saw was "auto generated from PMAX", about 2 to 3% of spend | Nov 23, 51:59 to 52:09 | The Pmax channel split would show this as a number |
| Shorts is "cheap traffic"; landscape in-stream is what to test for prospecting | Nov 23, 53:50 to 54:36 | YouTube is a test, not a channel yet. One block, not a tab |
| Gifting search ideas and a gifting landing page for Lucky | Nov 9, 34:02 to 34:14 | A seasonal campaign plan with a page dependency. Calendar + Requests |

What Cole asked of him that Locus could carry:
- "I want to get more data on the sales each one of these present... for pmax what they're kind of doing" [V: call, Nov 16, 26:07]. That is the per campaign Triple Whale table.
- A weekly test with a target: "I want to test this because I want to get our CTR to 1%. We're at a point three now... I'll let you know the results in a few weeks" [V: call, Nov 16, 58:08 to 58:43]. That is a "This week's test" card: what, which number, from, to, when to read it.
- "Where did this spend come from?" on a 49% Google spend jump [V: call, Nov 23, 42:44]. That is a spend by campaign type chart with last week beside it.

---

## 5. What a strong ecommerce Google operator looks at each week

Sources: Google's Performance Max optimization pages and the trade guides found today [V: https://support.google.com/google-ads/answer/13776350; https://searchengineland.com/top-performance-max-optimization-tips-461913; https://www.shopify.com/blog/optimize-google-ads; https://www.optmyzr.com/blog/ecommerce-performance-max-evaluation-checklist/ (title only read)]. Where a line has no link it is my judgement [NV].

1. **Brand against non-brand.** Spend, sales and new customers for each. The single most important split, because brand search mostly collects demand made elsewhere [NV, standard practice; Radhesh says the same, Nov 23, 44:57].
2. **Search terms, in themes.** Not a list of 50 rows. Group them (brand, competitor, product type, gift, price hunters, junk) and read spend, sales and new customers per theme. Add negatives for junk, add keywords for winners. Shopify's guide: weekly once stable [V: https://www.shopify.com/blog/optimize-google-ads].
3. **Products.** Which few products take most of the Shopping and Pmax spend, which sell, which get clicks and no sales, which get no impressions at all [NV, standard practice].
4. **Feed health.** Disapproved or limited products in Merchant Center, most of all on best sellers and before a sale [V: https://www.promodo.com/blog/google-ads-audit-checklist, summary only].
5. **Performance Max inside.** Asset group results weekly, the channel split, brand and URL exclusions, search categories [V: https://www.storeya.com/ppc/performance-max-ecommerce-guide-2026, summary only].
6. **Lost to budget and lost to rank.** A winning campaign losing share to budget gets more money. One losing share to rank needs better bids, feed or page, not money [NV, standard practice].
7. **New customers.** Share of orders from new customers and cost per new customer, per campaign type [V: https://support.google.com/google-ads/answer/15597581 for the reporting].
8. **Landing pages.** Pages that take paid clicks and do not sell [V: https://searchengineland.com/top-performance-max-optimization-tips-461913].
9. **YouTube and Demand Gen.** View rate, cost per view, and whether brand search moves when they run. Judged on first touch, never last click [NV].
10. **Tracking.** Google's count against Triple Whale or the store, same dates. A gap of about 5% is normal; a bigger one is a setup fault [V: Search Engine Land summary found today, https://searchengineland.com/how-ad-platforms-count-report-conversions-differently-482530].

Locus today covers number 2 in part and number 10 in one sentence. It covers none of 1, 3, 4, 6, 7.

---

## 6. The Google area I would build

Five tabs. Same order for every brand. "Live now" is cut (Google has no gallery; Overview lists what is on). "Top ads" becomes "Products and ads", because on these accounts the things that take the money are products, not ads: Lucky's two biggest "ads" are Shopping product ads with no headline, no picture and no text [V: live, `/api/google/ads-ads`, ids 828318431014 and 782641940568].

Every sale number on every tab is Triple Whale's. Google's own count is a second, smaller column labelled "Google says". Spend, clicks, impressions and budgets are Google's.

### Tab 1: Overview

- **Question:** Is Google finding new customers at our cost, or only collecting brand searches?
- **One chart:** spend per day stacked in two colours, brand and non-brand, with a line for brand search clicks. Last period as a faint outline.
- **Numbers (4 tiles):** Google spend and its share of all ad spend. Non-brand ROAS on Triple Whale against the goal. Cost per new customer on non-brand against the goal. Brand search share of Google sales.
- **Table:** one row per campaign, grouped by type (Search brand, Search non-brand, Shopping, Performance Max, Video and Demand Gen). Columns: status, budget a day, spend, Triple Whale sales and ROAS, new customers, cost per new customer, "Google says" ROAS, lost to budget %, lost to rank %. Paused rows folded.
- **Two small blocks:** "This week's test" (what, which number, from, to, read on) from the buyer's Monday plan. "Waiting on" (open asks to the client or the team).
- **Actions:** on/off, budget, undo. Open a campaign to its search terms or products.
- **Data and whether Locus has it:**
  - Campaigns, budgets, spend: have [V: `AH/google.js:223`].
  - Triple Whale per campaign and new customers: **not in Locus**. Triple Whale has it [V: TW]. Either keep the campaign id that already arrives with each order [V: `AH/worker.js:1720` reads the touchpoint; `account-health/CLAUDE.md` says a touchpoint carries `campaignId`], or read Triple Whale's table. Small to medium.
  - Brand against non-brand: **not built** for paid. The matcher exists [V: `AH/google.js:206-207`]. Needs the full search term read, not the top 50. Small.
  - Lost to budget and rank: **not read**. Two fields on a query Locus already runs. Small.
  - The test card: the weekly plan form exists with a Google channel [V: `AH/checkin.js:43-46`]. It has no "from, to, read on" fields. Small.

### Tab 2: Search terms (also the first research view)

- **Question:** What do people type before they buy, and what do we pay for that never buys?
- **One chart:** a bar per theme (brand, competitor, product type, gift, price and deals, junk): spend against Triple Whale sales.
- **Numbers:** share of search spend that is visible as terms (say it out loud: "terms shown cover 62% of Search and Shopping spend; Performance Max shows categories only"). Spend on junk this month. Count of terms that sold twice or more and are not yet keywords.
- **Lists:** "Block these" (junk, with the reason). "Add these" (terms that sold and are not keywords). "Our own name in the wrong campaign" (brand terms paid for in Shopping or non-brand). Performance Max search categories in the same themes.
- **Actions:** add negative (one or all), with undo: built. Add negative on a Performance Max campaign: Google allows it, Locus's text says it does not, fix that. Add as keyword: exists through Ask Locus only [V: `round3/platform-coverage.md:73`], put the button on the row.
- **Data:** terms top 50 have; needs the full list (the leak finder already pulls 200 [V: `AH/google.js:438`]). Themes: one AI pass, the leak finder already runs one per brand for about 6 cents [V: memory `leak-finder.md`]. Sales per term are Google's count only; Triple Whale does not go to the search term level [NV for Triple Whale; say "Google says" on this tab and nowhere else].
- **Fix first:** stop calling a term with 0.39 conversions "no conversion". Show the brand's own product words to the AI before it judges (the "reaper" and "shamrock" cases).

### Tab 3: Products and ads (the second research view)

- **Question:** Which products carry Google, and which take clicks and never sell?
- **One chart:** products as bars, spend against sales, sorted by spend, top 15. A marker on any that is disapproved or out of stock.
- **Numbers:** how many products take 80% of spend. Products with clicks and no sale. Products approved, limited, disapproved in the feed.
- **Table per product:** picture, title as the feed sends it, price, feed status with the reason, impressions, click rate, spend, sales, and the product page's conversion rate from GA4.
- **Under it:** the few real ads (search ad headlines, Demand Gen videos) and Performance Max asset groups, live ones first, with the channel split of each Performance Max campaign (Search, Shopping, YouTube, Display).
- **Actions from Locus:** none on the feed at first; link out to the product in Merchant Center and to the page in Shopify. Log a title or image test (what changed, date, click rate before and after). Later: exclude a product from a campaign.
- **Data:** product performance **not read** (`shopping_performance_view`, medium). Feed status **not connected** (Merchant API, each client adds Mobius as a user, medium). Channel split **not read** (small, the API version in use allows it). Ads and asset groups: have [V: `AH/google.js:283-284`]. Product page conversion: GA4 landing pages exist [V: `AH/google.js:509`].

### Tab 4: Suggestions

- **Question:** What should the Google buyer change this week?
- **No chart.** A short list, biggest money first, each with Yes or No, the same card as Meta's.
- **Rows it should make:**
  - Block junk search terms (built).
  - "This campaign loses 40% of its searches to budget and is at goal on Triple Whale: raise it" (needs impression share + per campaign Triple Whale).
  - "This non-brand campaign is over the cost per new customer line: lower it or fix its products" (needs per campaign new customers).
  - "A best seller is disapproved in the feed" (needs Merchant API).
  - "Brand terms are being bought in Shopping: add the brand as a negative there" (needs the full term list).
  - "A product took $X of clicks and sold nothing in 30 days" (needs products).
- **Rules it must keep:** never judge video or Demand Gen on last click (the leak finder already says "check its Triple Whale first-click credit first" [V: `AH/leaks.js:328`]). Never suggest giveaway lead lists as signals. Never suggest statics for Performance Max on brands where the buyer logged that they hurt. Store those as lessons; the lesson store exists [V: memory `leak-finder.md`, `POST /api/leaks/lesson`].
- **Judge on Triple Whale**, show Google's count beside it. Today it is the other way round.
- **Who sees it:** the Google buyer and Cole. This replaces the Google rows of Money leaks, as round 6 already decided [V: `round6/agency-needs.md:185`].

### Tab 5: Changes made

- **Question:** Who changed what, and did it work?
- Keep as built. Add two things: a "why" line the buyer can type (Meta's log has it), and for budget and bid changes the 7 days before against the 7 days after on Triple Whale ROAS.
- **Data:** have [V: `AH/google.js:365-376`]. Google only keeps 30 days [V: `AH/google.js:366`], so Locus should save each change it reads, or the history is gone in a month. Small.

### Where the rest lives

- **YouTube and Demand Gen:** a block on Overview, not a tab. Lucky spent $643 and Dartee $182 on them in 30 days [V: live]. Show view rate, cost per view, and first touch credit. Make it a tab when a brand spends real money there.
- **Landing pages:** stay on Website > Pages with a Google filter. One link from Products.
- **Tracking check:** one line at the top of Overview: "Google says $24.1K, Triple Whale $23.0K, 5% apart, normal" or "38% apart, check the conversion setup".
- **Status line:** connected or not, last read time, and which window the Triple Whale number uses.

---

## 7. The three research views

### 7.1 Search terms that convert, by theme

- **What it is for:** telling the creative team and the Meta buyer what words buyers use. Dartee's paid terms are full of "golf gifts for men", "gifts for golfers", "golf gifts for men who have everything" [V: live, `/api/google/ads-terms`]. That is an angle list for Meta in the customer's own words.
- **Shape:** themes down the side, each with spend, sales, the three best terms, and a "Use in a brief" button that sends the terms to Creative.
- **Honest limit:** on these two accounts, non-brand terms rarely sell yet. Dartee's top 50 has 3 non-brand terms with a full sale on Google's count; Lucky's has 7 [V: live, counted by hand from the two term reads]. So at first this view is more useful for "what people search" than "what converts". Say so on the page.
- **Data:** full term list (small), one AI grouping pass (pennies), Search Console queries for the organic side (have).

### 7.2 Products that carry Shopping

- **What it is for:** deciding what to feature, what to reprice, what to pull, and what to make ads about on Meta. Radhesh already works this way: he excluded weak products and is testing titles and images [V: call, Nov 23, 42:52; Nov 16, 54:19 to 55:25].
- **Shape:** the Products tab's bar chart, plus a second read: each product's share of Google sales against its share of store sales. A product that sells on the store and gets no Google impressions is a feed or bid problem. A product that takes Google spend and does not sell on the store is a page or price problem.
- **Data:** `shopping_performance_view` (not read), store sales per product from Triple Whale (have for other pages [NV for the exact route]).

### 7.3 Brand search as a read on demand Meta created

- **What it is for:** Cole's question in the meeting, "I think more people were searching us up" when Google sales rose on lower spend [V: call, Nov 23, 51:33], and Radhesh's "we're gonna get more searches like from Meta" [V: call, Nov 23, 44:57].
- **Shape:** one chart on All platforms and on Full funnel. Two lines by week: Meta spend (and giveaway or creator pushes as markers) and brand search volume. Brand search volume = paid brand impressions + organic brand impressions from Search Console. Under it: new customers who bought through a brand search (Lucky 51 of 64 brand search orders were new customers, Dartee 36 of 63 [V: TW]). Those people did not know the brand name by accident; something else taught it to them.
- **Why it is honest:** it does not claim Meta caused the searches. It shows the two lines and lets the reader see whether they move together, with a lag stated.
- **Second use:** is paid brand search worth it? Lucky's own name gets 996 paid clicks and 198 organic clicks at organic position 1.3 [V: live, `/api/google/ads-terms` and `/api/google/search`]. Paid brand costs $1,107 a month. The test is to lower the brand budget for two weeks and watch total brand clicks and store sales. Locus should offer that as a tracked test, not answer it by formula.
- **Data:** paid brand impressions need the full term list split by the brand matcher (small). Organic brand: have [V: `AH/google.js:209`, returns `split.brand`]. Meta spend by day: have. Missing: impression share on the brand campaign, which says how many brand searches were missed.

---

## 8. What NOT to show

- **Google's ROAS as the headline.** Second column only, labelled "Google says".
- **A Google "Live now" page.** Campaign status is a column.
- **A top ads gallery.** Shopping and Performance Max have no creative to look at.
- **Quality score, ad strength, optimization score, Google's recommendations.** Lucky's best campaign by Triple Whale, "Pmax | hats" at 2.66x, has an asset group Google rates "poor" [V: live + TW]. Google's ratings push spending more, not selling more [NV, judgement]. Keep ad strength as a small tag inside Products, never a tile.
- **One click rate goal across campaign types.** Radhesh is right [V: call, Nov 16, 59:01].
- **Per campaign ROAS for YouTube and Demand Gen on last click.**
- **The last 7 days of Google's own conversions** without a "still filling in" mark. Withhold a ROAS on fewer than two conversions, as the brief already does [V: `account-health/CLAUDE.md`, "A ROAS on fewer than two conversions is not a result"].
- **Device, hour, region and audience splits.** Nobody on the calls asked for one [V: calls, Nov 9, 16, 23, no mention found by grep]. Leave them to Ask Locus.
- **Keyword level bids and match types.** These accounts are Shopping and Performance Max first: Search non-brand is 5% of Dartee's Google spend and Lucky has none [V: live].
- **A 50 row search term table as the main thing.** Themes first, rows on click.
- **View-through sales** in any total.
- **Asset "performance labels"** (low, good, best). They are Google's opinion with no money attached [NV].
- **A Google page for brands with no direct link.** Show one line: "Not connected. Triple Whale totals only."

---

## 9. Build order

Smallest and most useful first. Sizes are my estimates [NV].

1. **Triple Whale sales and new customers per Google campaign.** Keep the campaign id. Put Triple Whale first and Google second in the campaign table and in the leak finder's judgement. This one change fixes the page's biggest fault. Small to medium.
2. **Brand against non-brand** from the full search term list with the matcher that exists. Small.
3. **Lost to budget, lost to rank** on the campaign read. Small.
4. **Fix the leak finder:** the "no conversion" wording, the Performance Max negatives text and write, brand product words before the AI judges. Small.
5. **Performance Max channel split.** Small.
6. **Products** (`shopping_performance_view`). Medium.
7. **Search term themes** and the "use in a brief" hand off. Small.
8. **Merchant Center.** Ask each client to add the Mobius Google account; then the status read. Medium, plus client clicks. Do it before the next big sale, not this week.
9. **Save change history** so it outlives Google's 30 days, add "why" and before/after. Small.
10. **Brand demand chart** on All platforms. Small once 2 is done.
11. **"This week's test" and "Waiting on"** on the Overview, fed by the Monday plan and Requests. Small.

Do not build: loading Google ads from Locus, keyword editors, YouTube creative review, anything for brands without a direct link.

Decisions for Cole:
- Which Triple Whale window is "the" number for Google: 7 days or lifetime. They differ by about 40% on these two brands [V: TW].
- Is non-brand Google judged on ROAS or on cost per new customer. I would use cost per new customer, with its own goal per brand.
- Does Radhesh get a Locus login with the Google area as his home. He is on gmail, not a Mobius address [V: Fireflies attendee list, `radheshgowd@gmail.com`].
- Fix the staff list: which brands he runs now.

---

## 10. Not verified

- Which attribution window Locus's Triple Whale feed uses. Its Google totals sit near Triple Whale's 7-day figure but do not match it exactly (Dartee $15,704 against $14,081).
- Whether Triple Whale touchpoints for Performance Max carry an ad id. If they do not, Locus drops them [V: `AH/worker.js:1704` drops touchpoints with no ad id] and its Google total would be missing Performance Max sales. The totals being close to Triple Whale's own suggests they are not dropped, but I did not prove it.
- Whether "Reaper" is a Lucky product name. Check before blocking those terms.
- Whether the Performance Max campaigns exclude brand terms.
- The exact Google Ads API field for new against returning customers, and whether Performance Max search terms (not just categories) can be read by API. Google's product blog says full search terms are in the Google Ads screen; I did not confirm the API side.
- Impression share fields at campaign level and `landing_page_view`: general knowledge; only the Shopping sample query was confirmed in Google's docs.
- Whether Auction insights (who else bids on the brand name) can be read by API. Not checked. I left it out of the design.
- Merchant Center: which brands use it, who owns each account, and whether the Mobius Google service account can be added as a user. The Content API it replaced was shut down on Aug 18, 2026 [V: https://developers.google.com/shopping-content/guides/deprecation-and-sunset], so only the new Merchant API should be built against.
- The trade guides in section 5 were read as search summaries, not in full. Optmyzr's and Swydo's checklists were titles only.
- Radhesh's current brand list, and which brand Cole meant by "you're not on this Google account anymore".
- Grunk, Bonk and Party Patch Google data: not read today. Every number here is Dartee or Lucky.
- The front end line numbers in `profit/v2.js` were read from a grep listing, not by opening the screens. No screen was opened in a browser. The mock was read as text, not as a picture.
- `AH/googlewrite.js` was not re-read today; its actions are quoted from round 3.
- Sizes in section 9 are estimates.
- Sums of the top 50 search terms (22% and 18% of spend) were added by hand from the live rows and may be off by a few dollars.
