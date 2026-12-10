# Round 10: creative results on Amazon, Google (with YouTube) and TikTok, and where Data Dive fits

Written 2026-11-24. Read only: code, the round 5 and round 8 files, Triple Whale's warehouse, the web. Nothing was changed, sent or posted. The only file written is this one.

Proof tags:
- **[V: where]** = seen today at that place. `AH` = `account-health/worker/src`.
- **[V: TW]** = read today from Triple Whale's warehouse (`ads_table`), read only.
- **[R3] [R5] [R8]** = taken from `round3/platform-coverage.md`, `round5/amazon.md`, `round8/amazon-data.md`, `round8/amazon-done.md`, `round8/google.md`. Not re-run.
- **[NV]** = not verified: general platform knowledge, a third party claim, or a page I could not open.

---

## 1. Cole's questions, answered

**"Does this pull anything from Data Dive at all?"**
- No. Nothing in Locus calls Data Dive. A search of both workers finds no mention of it [V: grep today].
- The Data Dive login in the Mobius Chrome has no paid plan at all, so there is no Bonk data in it [R8, amazon-done D].
- Hamza does use it: "Created rank radar in Data Dive for tracking the organic ranks" [R8]. Which account he uses is not known [NV].

**"What's the game plan with Data Dive?"**
- Data Dive is a research desk: keyword lists for a product and its competitors, a listing builder with a score, a daily rank tracker, competitor tracking. It has no sales and no ad spend [R8; NV for "no sales"].
- Locus should take two things from it: **where each product ranks for about 10 searches**, and **the listing score**. Everything else stays in Data Dive for Hamza.
- Step 1 (free): Hamza types or uploads the 10 ranks each Monday. Step 2 (only if he says it is a chore, or a second brand joins): the $149 Standard plan, which has the API. The $39 Starter plan has none [V: datadive.tools/pricing, R8].
- First ask Hamza which Data Dive account he is on. If he already pays for Standard, the API key costs nothing more.

**"What other things does Amazon use?"**
- Two free feeds from Amazon itself. The **Ads API** (campaigns, keywords, search terms, video ad numbers) and the **Selling Partner API** (visits and conversion per product, Brand Analytics, fees) [R5].
- **Brand Analytics** is open on Bonk today from Cole's own login: Search Query Performance, Customer Journey, Customer Loyalty, Consumer Behavior [R8, amazon-done B]. This is the best free data Amazon gives and nobody at Mobius reads it weekly.
- **Manage Your Experiments**: Amazon's own split test for the main image, title, bullets, A+ content and Brand Story. Brand Registry only [V: sell.amazon.com/tools/manage-your-experiments, sell.amazon.com/blog/manage-your-experiments].

**"Is there anything to do with creative metrics? How can we look at creative results, photos, videos that get launched on there?"**
- Yes, but be clear what "creative" means on Amazon. 93% of Bonk's Amazon ad spend is Sponsored Products ($1,561 of $1,684, Oct 25 to Nov 23) [V: TW]. A Sponsored Products ad has no creative of its own. **The ad is the listing: main image, title, price, stars.** So creative results on Amazon = click rate and conversion per listing, and split tests on the main image.
- Real ad creatives exist only in Sponsored Brands (headline, image, video) and Sponsored Display. Bonk: Brands $122, Display $0 in 30 days [V: TW]. Amazon reports video numbers for these: viewable impressions, 5 second views, the four quarter marks, completes, unmutes [V: advertising.amazon.com/resources/whats-new/sponsored-brands-video-view-metrics]. Triple Whale does not carry them or the pictures (0 rows with an image or a video) [V: TW].
- Amazon gives **no number per listing photo or per listing video**. The only honest read on a photo is a Manage Your Experiments test [NV, general knowledge; no Amazon page says a per image report exists].

**"Anything else from the Amazon perspective we can look at and really dive into?"**
- Search share: for "golf hat", what share of the views, clicks, cart adds and purchases went to Bonk. Open on Bonk now, by hand [R8].
- Bought together (Market Basket), repeat buyers, and who the buyers are (Demographics) [R5 for the first two; Demographics in the API is NV].
- Store page traffic for the Bonk brand store [NV, exists in the ads console as Stores insights; not opened today].

**"Same thing for Google: is that stuff in there to where we can really analyze the ads and the videos?"**
- Partly. Locus reads the top 20 ads with their headlines and the Performance Max asset groups, and one line of video numbers per campaign for the leak finder [V: `AH/google.js:283-284`, `:453-457`]. It does **not** read per video, per image, per headline or per product. No picture or video is shown.
- Google has the data: per video (views, view rate, quarter marks, cost per view), per Performance Max asset (impressions, clicks, cost, conversions, split by Search, Shopping, YouTube, Display), per search ad headline, per Shopping product [V: developers.google.com/google-ads/api/performance-max/asset-reporting; V: developers.google.com/google-ads/api/fields/v25/video; headline level is NV].
- Triple Whale already holds part of it: Lucky's Demand Gen video "LG1" comes back with its YouTube link and quarter marks [V: TW].

**"Isn't YouTube on Google?"**
- Yes. YouTube ads are bought inside Google Ads, three ways: Demand Gen campaigns, Video campaigns, and Performance Max (which puts ads on YouTube by itself). There is no separate YouTube ad account.
- So YouTube does not get its own menu line. It lives inside **Ads > Google**, on a **Videos** view (section 4).
- Size today: Lucky spent $643 and Dartee $182 on video and Demand Gen in 30 days [R8, google.md]. Small, but Radhesh has asked Dartee for YouTube videos three Mondays running [R8].

**"And where's TikTok? We do TikTok ads on some stuff too."**
- In the menu it is "Ads > TikTok, totals only". In live Locus it shows Triple Whale's daily totals and nothing else, because the TikTok connection has never been switched on: `/api/tiktok/status` returned `app: false, connected: false` [R3]. The code is written and has never run [V: `AH/tiktokwrite.js:9-10`].
- What is waiting on Cole: the TikTok developer app was submitted Oct 8; then two keys and one sign in [V: `account-health/CLAUDE.md`, "TikTok app status"]. Whether TikTok has approved it: [NV].
- Who spends: Grunk only, and all of it is one **TikTok Shop "GMV Max"** campaign: $3,457 spend, 83 purchases, $4,297 sales, Aug 25 to Nov 23 [V: TW]. Lucky and Veterinary Formula showed small or zero spend [R3]. GMV Max is automatic and has no per ad rows in Triple Whale (no ad name, no impressions, no video) [V: TW].

---

## 2. Data Dive: what it is, what Locus takes, what stays

| Part of Data Dive | What it does | Show in Locus? | Proof |
|---|---|---|---|
| Niche dive and keyword research | Every search the competitors rank for, with volume. Used once per listing to write titles and bullets | **No.** Stays in Data Dive. One-off research | [R8] |
| Listing Builder and score ("Ranking Juice") | Scores how well a title and bullets cover the keywords | **Yes, one number per product** on the Listings tab, typed or by API | Score in the API: [NV, revenuegeeks.com] |
| Rank Radar | Where a product sits for chosen searches, organic and paid, day by day | **Yes, about 10 searches per brand** on the Search tab | [R8]; "rank history" in the API [R5, datadive.tools/data-dive-api] |
| Competitor tracking | Competitor prices, promotions, rank | **No**, except alerts later | [NV, revenuegeeks.com] |
| PPC campaign builder | Builds keyword campaigns and a bulk file | **No.** Hamza's tool | [R8] |
| Alerts (webhooks) | Wasted spend, indexing problems, competitor promotions, price drops | **Later**, into the bell, Standard plan only | [NV, revenuegeeks.com: 4 of 6 named] |

The API, plainly:
- Plans: Starter $39 no API. Standard $149 and Enterprise $490 have it [V: R8, pricing page].
- Returns: niche keyword lists, competitor data, listing scores, Rank Radar history, seller catalogs. A third party counts 21 endpoints and 6 alert types [NV: revenuegeeks.com/software/datadive/api, opened today; Data Dive's own docs and help article returned 403 again today].
- Does not return: sales, ad spend, sessions, photos, videos. [NV, no source lists them].
- A Claude connector runs on the same key [R5].

---

## 3. Amazon

### 3.1 What Amazon gives per creative

| Thing | What you get | Where | Needs | Proof |
|---|---|---|---|---|
| Sponsored Products ad | No creative. Impressions, clicks, spend, sales per advertised product and per search term | Ads console, Ads API, already in Triple Whale for Bonk | Nothing new | [V: TW, 19 campaigns, 65 products] |
| Sponsored Brands (headline + image, video, store spotlight) | Clicks, sales, new-to-brand, plus for video: viewable impressions, view-through rate, 5 second views, quarter marks, completes, unmutes | Ads console, report center, Ads API | Ads API approval (Mobius applies once). Whether the report goes down to one creative: **[NV]** | [V: advertising.amazon.com sponsored-brands-video-view-metrics] |
| Sponsored Display (image, video) | Same style, plus quarter marks and unmutes | Ads console, Ads API | Same | [V: search summary of advertising.amazon.com sponsored-display-view-metrics-video-creative] |
| The pictures and videos themselves | Not in Triple Whale (0 rows) | Ads API creative assets | Ads API. **[NV]** | [V: TW for the 0 rows] |
| Listing main image, gallery, listing video | **No per image or per video numbers.** Only sessions and conversion for the whole listing | Seller Central Business Reports; Selling Partner API | Floyd (owner) registers the private app, or connects Seller Central in Triple Whale | [R5]; "no per image numbers" is [NV] |
| A+ content, Brand Story | No numbers of their own | Seller Central | Brand Registry | [NV] |
| Manage Your Experiments | Split test of main image, title, bullets, description, A+, Brand Story: units, sales, conversion per version, and the chance version B is better | Seller Central only. No API found | Brand Registry (Bonk has it). Product needs enough traffic | [V: sell.amazon.com pages]; "no API" is [NV] |
| Brand store pages | Visits, views, sales, by traffic source and by page | Ads console (Stores insights) | Brand Registry | [NV, not opened] |
| Search Query Performance | Per search: total market, and Bonk's count and share of impressions, clicks, cart adds, purchases | Open on Bonk today; Selling Partner API report | Brand Registry; API needs Floyd | [R8 seen on Bonk; R5 report list] |
| Market Basket, Repeat Purchase | Bought together; repeat buyers and repeat revenue | Seller Central; Selling Partner API | Same | [R5] |
| Demographics | Age, income, gender of buyers | Seller Central | Brand Registry. API: **[NV]** | [V: sell.amazon.com/tools/amazon-brand-analytics names it] |

Who holds the keys on Bonk [R8]: Floyd is the owner. Cole is a contributor and can open Brand Analytics. Only Floyd can register the private app. Triple Whale is **not** authorised on Bonk's Seller Central, which is why visits and conversion are empty.

What Triple Whale holds for Bonk today, 30 days [V: TW]:

| Ad type | Campaigns | Spend | Impressions | Clicks | Ad sales | Pictures or video |
|---|---|---|---|---|---|---|
| Sponsored Products | 19 | $1,561 | 339,869 | 3,060 | $6,709 | none |
| Sponsored Brands | 6 | $122 | 47,360 | 144 | $441 | none |
| Sponsored Display | 3 | $0 | 0 | 0 | $0 | none |

### 3.2 Recommended Amazon tabs (4, a 5th only when earned)

| Tab | What it shows | Data from | Now or needs access |
|---|---|---|---|
| **Overview** (round 8) | Sales from ads and not from ads, ACoS, TACoS, campaign table with a type tag (Products, Brands, Display) | Triple Whale orders and ads | **Now** |
| **Search** (round 8, two additions) | Searches that spend and do not sell. **Added: rank for 10 searches** (Data Dive) and **search share** (Amazon) | Triple Whale search terms. Rank: Hamza's Monday upload, later Data Dive API. Share: weekly file from Brand Analytics, later the Selling Partner API | Wasted spend **now**. Rank: now by hand. Share: now by hand (Cole's login opens it), API needs Floyd |
| **Products** (round 8) | Per product: sales, units, refunds, ad spend, ACoS | Triple Whale | **Now** |
| **Listings** (new, the creative tab) | One card per listing: main image, title, click rate as an ad, visits, conversion, stars, listing score, and the split tests run on it. A small "Brand and video ads" strip at the bottom | Image and title: Amazon product page or the Shopify copy. Ad click rate: Triple Whale. Visits and conversion: Seller Central (Floyd). Score: Data Dive. Tests: typed log from Manage Your Experiments. Video ad numbers: Ads API | Image, title, ad click rate: **now**. Tests: **now**, typed. Visits and conversion: needs Floyd. Video ad numbers: needs Ads API |
| **Brand and video ads** (5th, not yet) | One card per Sponsored Brands or Display creative with its video numbers | Ads API | Only when these pass about 15% of Amazon ad spend. Bonk is at 7% |

### 3.3 The new screen: Amazon > Listings

Question it answers: which listing photos and titles win the click and the sale, and what did each test teach us?

Metrics (8):
1. Ad impressions (Sponsored Products, that product)
2. Ad click rate (the main image and title's score)
3. Visits (sessions)
4. Conversion (unit session %)
5. Units sold
6. Stars and review count
7. Listing score (Data Dive)
8. Best organic rank on a main search (Data Dive)

Sample rows. **Product names and all numbers below are invented for the mock.** Only the ad type totals in 3.1 are real.

| Listing | Main image | Ad impressions | Ad click rate | Visits | Conversion | Units | Stars | Listing score | Best rank |
|---|---|---|---|---|---|---|---|---|---|
| Rope Hat, Navy | hat on white, front | 84,200 | 1.12% | 1,940 | 9.8% | 190 | 4.6 (106) | 82 | #7 "mens golf hat" |
| Rope Hat, Black | hat on white, angle | 61,500 | 0.94% | 1,310 | 8.1% | 106 | 4.6 (106) | 82 | #12 "golf rope hat" |
| Snapback, White | on a golfer's head | 47,900 | 0.58% | 720 | 10.4% | 75 | 4.4 (38) | 71 | #31 "golf snapback" |
| Visor, Womens | visor on white | 22,300 | 0.71% | 410 | 3.2% | 13 | 4.1 (9) | 64 | #44 "golf visor womens" |
| Bucket Hat, Sand | flat lay | 9,800 | 0.39% | 150 | 6.0% | 9 | none yet | 58 | not in top 50 |

The read a designer should make obvious: Snapback has a low click rate and a good conversion, so the **photo** is the problem. Visor gets clicks and does not sell, so the **page** is the problem.

Split test log on the same tab (typed from Manage Your Experiments). Invented rows:

| Listing | What was tested | Version A | Version B | Ran | Conversion A | Conversion B | Chance B is better | Result |
|---|---|---|---|---|---|---|---|---|
| Rope Hat, Navy | Main image | hat on white | hat on a golfer | Oct 6 to Nov 3 | 9.1% | 10.6% | 91% | B kept |
| Snapback, White | Title | "BONK Golf Snapback Hat" | "Golf Snapback Hat for Men, Flat Brim" | Nov 4 to now | 10.2% | 10.5% | 58% | still running |
| Rope Hat, Black | A+ content | size chart first | lifestyle photos first | Sep 8 to Oct 6 | 8.3% | 8.0% | 34% | A kept |

"Brand and video ads" strip (needs the Ads API). Invented rows, sized to Bonk's real $122 a month:

| Creative | Type | Spend | Viewable impressions | 5 second views | Watched to the end | Clicks | Ad sales | New-to-brand orders |
|---|---|---|---|---|---|---|---|---|
| "Rope hats that fit" 15s | Sponsored Brands video | $64 | 21,400 | 6,100 (29%) | 1,900 (9%) | 82 | $268 | 6 of 8 |
| Headline + 3 hats | Sponsored Brands image | $41 | 18,900 | n/a | n/a | 47 | $132 | 3 of 4 |
| Store spotlight | Sponsored Brands | $17 | 7,000 | n/a | n/a | 15 | $41 | 1 of 1 |

Also new on **Amazon > Search**: the rank and share block. Invented rows:

| Search | Monthly searches | Our rank (organic) | Rank 4 weeks ago | Our share of clicks | Our share of purchases | Ad spend | Ad orders |
|---|---|---|---|---|---|---|---|
| mens golf hat | 41,000 | #7 | #11 | 3.1% | 4.4% | $156 | 14 |
| golf rope hat | 12,500 | #12 | #12 | 2.2% | 2.0% | $48 | 5 |
| bonk golf hat | 1,900 | #1 | #1 | 78% | 84% | $122 | 27 |
| golf visor womens | 9,800 | #44 | #39 | 0.4% | 0.0% | $41 | 0 |

(The spend and orders on rows 1, 3 and 4 are the real Triple Whale figures from round 8. Searches, ranks and shares are invented.)

---

## 4. Google, with YouTube inside it

### 4.1 What Google gives per creative

| Thing | What you get | Locus reads it today? | Proof |
|---|---|---|---|
| YouTube video (Demand Gen, Video campaigns) | Per video: impressions, views, view rate, quarter marks (25, 50, 75, 100%), cost per view, clicks, conversions. The video's YouTube link | **Campaign total only** (views, view rate, cost per view), inside the leak finder | [V: `AH/google.js:453-457`]; Google's `video` report has the per video fields [V: developers.google.com/google-ads/api/fields/v25/video] |
| Same, through Triple Whale | Lucky "DG, Prospecting", ad LG1: $457, 41,167 impressions, 6,651 views, quarter marks, YouTube link | Not read by Locus | [V: TW] |
| Performance Max asset groups | Spend, clicks, Google's conversions per group, ad strength | **Yes**, top 20 | [V: `AH/google.js:284`] |
| Performance Max single assets (each headline, image, video) | Per asset: impressions, clicks, cost, conversions, value, and the split by Search, Shopping, YouTube, Display | **No** | [V: developers.google.com/google-ads/api/performance-max/asset-reporting] |
| Performance Max "low / good / best" labels | Google's release notes say the label was removed for Performance Max. The docs page no longer mentions it. Do not build on it | No | [V: search summary of Google's archived release notes; version not confirmed, NV] |
| Search ad headlines and descriptions | The text and pins: read. Per headline rating and impressions: exists | Text **yes**, per headline numbers **no** | [V: `AH/google.js:283`]; per headline numbers [NV, general knowledge of `ad_group_ad_asset_view`] |
| Shopping products | Per product: impressions, clicks, cost, conversions. Title and image come from the feed | **No** | [R8, google.md 3.4] |
| Sales per creative on Triple Whale | Per ad id where a touchpoint carries one. Per Performance Max asset: never, Google does not pass it | Kept per ad id | [R8]; "never per asset" is [NV] |

Rule for the page: sales are Triple Whale's where it has them (campaign and ad). Below that level (one asset, one product, one headline) only Google's count exists, so label it "Google says" [R8 rule].

### 4.2 Recommended Google tabs (still 5; YouTube lives in tab 3)

| Tab | What it shows | Data from | Now or needs access |
|---|---|---|---|
| **Overview** | Brand against non-brand, Triple Whale first. Performance Max channel split, which is where the YouTube share shows | Google Ads + Triple Whale | Now (build) |
| **Search terms** | Themes, block list, add list | Google Ads | Now |
| **Products and creative** (was "Products and ads"), three views: | | | |
| - Products | Shopping products: picture, title, spend, sales | Google Ads `shopping_performance_view` | Now (build). Feed status needs each client's Merchant Center access |
| - **Videos (this is YouTube)** | One card per video across Demand Gen, Video campaigns and Performance Max: thumbnail, plays in place, view rate, quarter marks, cost per view, sales | Google Ads `video` report; thumbnail and player from the YouTube link | **Now** for the 5 linked brands (Bonk, Dartee, Grunk, Lucky, Party Patch). No new access |
| - Text and images | Search ad headlines with their ratings; Performance Max images and headlines with impressions and clicks by channel | Google Ads `asset_group_asset`, `ad_group_ad_asset_view` | Now (build) |
| **Suggestions** (team) | Yes or No cards | as round 8 | Now |
| **Changes made** | Who changed what | Google Ads | Now |

Where else videos show: the same YouTube cards should appear in **Creative > What works > Ad type** next to Meta videos, so one video run on both platforms can be compared. [My recommendation.]

### 4.3 The new screen: Google > Products and creative > Videos

Question it answers: which videos hold people on YouTube, and does anything happen after?

Metrics (9):
1. Spend
2. Impressions
3. Views and view rate (views / impressions)
4. Cost per view
5. Watched 25% / 50% / 75% / 100%
6. Clicks and click rate
7. Sales and ROAS, Triple Whale
8. "Google says" ROAS
9. Brand searches in the same weeks (the honest read for a video: does the name get searched more)

Sample rows. Row 1 is **real** (Lucky, Oct 25 to Nov 23) [V: TW for delivery; R8 for both sales columns]. Rows 2 to 4 are invented.

| Video | Campaign | Where it ran | Spend | Impressions | Views | View rate | Cost per view | Watched to the end | Click rate | Triple Whale sales | Google says |
|---|---|---|---|---|---|---|---|---|---|---|---|
| LG1 | DG, Prospecting | YouTube in-stream, Shorts, Discover | $457 | 41,167 | 6,651 | 16.2% | $0.07 | 4,685 (11.4% of impressions) | 0.85% | $122 (0.27x), 1 order | $551 (1.21x) |
| Wedge demo 30s, landscape | Video, Prospecting | YouTube in-stream | $310 | 22,400 | 7,840 | 35.0% | $0.04 | 3,140 (14.0%) | 0.42% | $0 | $188 (0.61x) |
| Belt swap 15s, vertical | DG, Retargeting | Shorts | $182 | 31,900 | 2,870 | 9.0% | $0.06 | 1,280 (4.0%) | 0.31% | $105 (0.58x) | $316 (1.74x) |
| Auto-made from product photos | Pmax, Wedges | YouTube (made by Google) | $74 | 12,600 | 1,010 | 8.0% | $0.07 | 300 (2.4%) | 0.20% | not split out | not split out |

Note for the mock: row 4 is the case Radhesh described ("auto generated from PMAX") [R8]. Tag it "Made by Google" so nobody thinks the team shot it.

Text and images view, sample rows (invented):

| Asset | Type | Campaign and group | Impressions | Clicks | Click rate | Search | Shopping | YouTube | Display | Google says conversions |
|---|---|---|---|---|---|---|---|---|---|---|
| "Wedges Built to Spin" | Headline | Pmax, Wedges, NB | 48,200 | 610 | 1.27% | 62% | 0% | 9% | 29% | 6.4 |
| Wedge on turf, square | Image | Pmax, Wedges, NB | 91,500 | 402 | 0.44% | 0% | 0% | 14% | 86% | 2.1 |
| "Lucky Golf Official Site" | Headline (pinned 1) | Branded Search | 12,900 | 996 | 7.72% | 100% | 0% | 0% | 0% | 58.0 |
| Hat flat lay | Image | Pmax, hats | 33,000 | 281 | 0.85% | 0% | 0% | 6% | 94% | 3.3 |

---

## 5. TikTok

### 5.1 What TikTok gives, and what Locus has

| Thing | What you get | Locus today | Proof |
|---|---|---|---|
| Totals by day | Spend and sales | **Yes**, through Triple Whale | [V: `AH/integrations.js:143-145`; R3] |
| Campaigns | Spend, impressions, clicks, click rate, CPM, purchases, ROAS (TikTok's count) | Code written, **never run** (not connected) | [V: `AH/tiktok.js:60-77`] |
| Per ad, per video | Video plays, 2 second views, 6 second views, quarter marks, watched to the end, average watch time, likes, comments, shares, follows | **No.** The report call asks for campaign level only | Metrics exist at ad level [V: search summaries of Funnel, Northbeam and Adverity connector docs]; exact API field names [NV, TikTok's own docs page not opened] |
| Spark ads (a creator's or the brand's own post run as an ad) | Same numbers, plus the post's id and the creator's handle | No | [NV, general knowledge] |
| The video file and thumbnail | By video id | No | [NV] |
| TikTok Shop "GMV Max" | TikTok picks the videos and products itself. Triple Whale shows one row: spend and sales, no ads, no impressions | Totals only | [V: TW, Grunk]. Whether TikTok gives a per video report for GMV Max by API: [NV] |
| Sales on Triple Whale per ad | `tw_ad_attr` has a `tiktok` platform | Kept, not shown per ad | [V: `AH/integrations.js:145`] |

Connection status: not connected for any brand [R3]. Waiting on TikTok's app review (submitted Oct 8), then `TIKTOK_APP_ID`, `TIKTOK_APP_SECRET` and one sign in by Cole; each client adds the Mobius Business Center as a partner [V: `account-health/CLAUDE.md`; `AH/integrations.js:227-230`]. Whether the review has passed: [NV].

Who spends on TikTok [R3, V: TW]:

| Brand | TikTok spend | What kind |
|---|---|---|
| Grunk | $317 in the week of Nov 17; $3,457 since Aug 25 | One TikTok Shop GMV Max campaign |
| Lucky | $0 spend, 2 orders credited | Organic or shop |
| Veterinary Formula | $252 the week before | Not ours yet |
| Everyone else | none | |

### 5.2 Recommended TikTok tabs (2, the second one waits)

| Tab | What it shows | Data from | Now or needs access |
|---|---|---|---|
| **Overview** | Spend, sales and ROAS by day (Triple Whale first, "TikTok says" second), campaign table, and a plain label on GMV Max: "TikTok Shop, automatic. TikTok chooses the videos." | Triple Whale now; TikTok direct for the campaign table | Totals **now**. Campaign table needs the TikTok app switched on |
| **Videos** | One card per ad: thumbnail, plays in place, hook (2 second) rate, 6 second rate, watched to the end, average watch time, click rate, sales, a Spark tag with the creator's handle | TikTok Marketing API at ad level (one changed report call plus the ad list) + Triple Whale sales per ad | Needs the app approved, Cole's sign in, and a brand running normal TikTok ads. **Do not build before that.** Today the only spender is GMV Max, which this screen cannot fill |

For brands with no TikTok spend, the menu line should be hidden, not shown empty.

### 5.3 The new screen: TikTok > Videos

Question it answers: which videos stop the scroll on TikTok, and are they the same ones that win on Meta?

Metrics (9):
1. Spend
2. Impressions
3. Hook rate (2 second views / impressions)
4. 6 second rate (6 second views / impressions)
5. Watched to the end
6. Average watch time against video length
7. Click rate
8. Sales and ROAS, Triple Whale ("TikTok says" as the second column)
9. Likes, shares, saves per 1,000 impressions

Sample rows. **All invented.** No brand has per video TikTok data in Locus or Triple Whale today.

| Video | Kind | Spend | Impressions | Hook rate (2s) | 6 second rate | Watched to the end | Avg watch | Click rate | Triple Whale sales | TikTok says | Same video on Meta |
|---|---|---|---|---|---|---|---|---|---|---|---|
| @tysongolfs "polo try on" 21s | Spark ad (creator post) | $412 | 96,300 | 31% | 12% | 4.1% | 5.8s of 21s | 0.92% | $655 (1.59x) | $1,010 (2.45x) | hook 27%, 1.3x |
| Burgundy drop, 14s | Brand video | $288 | 71,000 | 22% | 8% | 6.0% | 4.2s of 14s | 0.61% | $240 (0.83x) | $402 (1.40x) | hook 24%, 2.1x |
| "BOGO ends Sunday" still + voice, 9s | Brand video | $130 | 40,200 | 14% | 5% | 9.5% | 2.9s of 9s | 0.48% | $0 | $58 (0.45x) | not on Meta |
| @caddie_kev "what's in the bag" 34s | Spark ad (creator post) | $95 | 18,700 | 38% | 19% | 2.2% | 8.4s of 34s | 1.31% | $190 (2.00x) | $210 (2.21x) | hook 33%, 1.8x |

Overview sample row (real, Grunk, Aug 25 to Nov 23) [V: TW]:

| Campaign | Kind | Spend | Purchases | Sales | ROAS | Note |
|---|---|---|---|---|---|---|
| Product GMV Max, Gross revenue, GrunkDolfer | TikTok Shop, automatic | $3,457 | 83 | $4,297 | 1.24x (TikTok says) | No per video data. Orders happen inside TikTok Shop |

---

## 6. Order I would do it in

1. **Google > Videos.** No new access, five brands linked, the data is there. Small build.
2. **Amazon > Listings, version 1**: main image, title, ad click rate from Triple Whale, and a typed test log. No new access.
3. **Amazon > Search: rank and share by hand.** Hamza's 10 ranks and one Search Query Performance download a week.
4. Ask Hamza which Data Dive account he uses. Decide the $149 plan after that, not before.
5. Ask Floyd (after Cyber Monday) to connect Seller Central inside Triple Whale. That fills visits and conversion on Listings.
6. **TikTok:** finish the connection (Cole: check the app review, paste two keys, sign in). Build Videos only when a brand runs normal TikTok ads.
7. Google text and images view, then Shopping products (round 8 order stands).
8. Amazon Ads API: file the free application. It is the only way to get video numbers for Sponsored Brands, which is $122 a month on Bonk. Do not build for that alone.

---

## 7. Not verified

- Data Dive's endpoint list and whether the API carries the listing score. Its own docs and help article returned 403 today; the list is from a third party review.
- Which Data Dive account Hamza uses and on which plan.
- Amazon: whether the Sponsored Brands report goes down to one creative, and whether the Ads API returns the image and video files. The video metric names are verified; the level is not.
- Amazon: "no number per listing photo or listing video" and "A+ and Brand Story have no numbers of their own" are general knowledge. No Amazon page was found that says so either way.
- Amazon: whether Manage Your Experiments results can be read by API. None found. Whether Demographics is in the Selling Partner API.
- Amazon: Stores insights was not opened.
- Google: per headline numbers for search ads (general knowledge). The version in which the Performance Max "low / good / best" label was removed. Whether Triple Whale touchpoints for Performance Max carry an ad id.
- Google: the odd shape of Lucky LG1's quarter marks in Triple Whale (25% mark at 6,569 against 6,651 views). I used "watched to the end over impressions" in the sample and did not check Google's own numbers.
- TikTok: the exact API field names for 2 second and 6 second views and quarter marks at ad level (third party connector docs only; TikTok's own page not opened). Whether GMV Max gives a per video report by API. Whether the Mobius TikTok app has been approved.
- TikTok brand list is from round 3 (Nov 17 to 23) plus one Grunk query today. Other brands were not re-queried.
- Every sample row marked invented is invented. Real rows: Bonk's ad type totals, the spend and orders on three search rows, Lucky LG1, Grunk GMV Max.
- Build sizes and the 15% line for a fifth Amazon tab are my judgement.

## Sources opened today

- Code: `account-health/worker/src/tiktok.js`, `tiktokwrite.js` (head), `google.js:270-314`, `integrations.js` (TikTok lines), `account-health/CLAUDE.md`; grep of both workers for tiktok, youtube, video, asset, datadive.
- Triple Whale `ads_table`: Bonk (channel amazon, by report type), Grunk (channel tiktok-ads), Lucky (google-ads, Video and Demand Gen).
- https://developers.google.com/google-ads/api/performance-max/asset-reporting
- https://advertising.amazon.com/resources/whats-new/sponsored-brands-video-view-metrics
- https://revenuegeeks.com/software/datadive/api (third party)
- Search summaries only: developers.google.com/google-ads/api/fields/v25/video, Google Ads archived release notes, sell.amazon.com (Manage Your Experiments, Brand Analytics), advertising.amazon.com (Sponsored Display video metrics), funnel.io / northbeam.io / adverity.com (TikTok metrics).
- Could not open: support.datadive.tools API article (403), advertising.amazon.com/library/guides/sponsored-brands-video-analytics (menu only, no content).
