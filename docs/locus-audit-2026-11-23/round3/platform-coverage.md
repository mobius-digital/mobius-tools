# Round 3: what Locus does on each ad platform (Meta, Google, TikTok, Amazon)

Date: 2026-11-24. Read only. Nothing was changed in the repo's code, in Locus, in Meta, Google, TikTok, Amazon or Slack. The only file written is this one.

How to read it:
- "from code" = I read it in this worktree today. `AH` = `account-health/worker/src`, `PW` = `profit/worker/src`.
- "live" = read today through the Locus read tools (`locus_get`, `locus_brands`, `locus_routes`).
- "11-23 audit" = taken from `docs/locus-audit-2026-11-23/ads-platforms.md`, which had its own verification pass. I did not re-open those front-end lines today unless a line number from today is given.
- "general knowledge" = what I know about a public API. I did not open the vendor docs today. The doc link is given so someone can check.
- I did not open the app in a browser.

---

## 1. The answer

Locus is a Meta tool with a Google page, a TikTok stub and an Amazon number.

- **Meta**: every job is built or partly built. The missing pieces are a true "what is live" page, learning status, and the 50-ad count.
- **Google**: reporting is good (campaigns, top ads, search terms, change history), writes on screen stop at campaign on/off and budget, and the only "suggested changes" are the leak finder's. No loading of ads, no pacing.
- **TikTok**: not connected for any brand (live: `/api/tiktok/status` returned `{"app":false,"connected":false,"advertisers":[]}`). Locus only shows Triple Whale's daily totals. The direct code has never run (`AH/tiktokwrite.js:9-10`).
- **Amazon**: no connection and no route (live: `locus_routes q=amazon` returned 0 routes). Locus shows one "Amazon ads" row of spend and revenue that Triple Whale carries (`PW/hub.js:1091`, `:1101`), and Amazon orders in the client reports (`AH/worker.js:3398-3404`).

So Cole's question on the first mocks has a plain answer: **"Live now", "Load ads" and "Top ads" are Meta only in the data Locus has today.** The mock files mention Meta 13, 11 and 3 times, Google 5, 1 and 2 times, and TikTok and Amazon zero times (`mocks/project/LiveNow.dc.html`, `LoadAds.dc.html`, `TopAds.dc.html`, counted with grep today). The pages never say so in their titles.

One thing nobody has said out loud yet: **Veterinary Formula's Amazon ads spent $21,601 last week against $997 on Meta** (live, section 3). If Synergy becomes a managed account, Amazon is the main platform for that brand, not a side row.

---

## 2. The grid: job by platform

Built = works today on a screen for a connected brand. Partly = some of it works, or it works only through Ask Locus, or only through Triple Whale totals. Not built = nothing a person can use. "Code only" = written, never run against the real platform.

| Job | Meta | Google Ads | TikTok Ads | Amazon Ads |
|---|---|---|---|---|
| See what is live | Partly | Partly | Not built (code only) | Not built |
| Results per campaign | Built | Built | Partly (totals only) | Partly (one total row) |
| Results per ad | Built | Partly | Not built | Not built |
| Suggested changes from Locus rules | Built | Partly (leak finder) | Not built (code only) | Not built |
| Make the change (on/off, budget) | Built | Partly (campaign level) | Not built (code only) | Not built |
| Change log | Built | Partly (read only, 30 days) | Not built | Not built |
| Loading new ads | Built | Not built | Not built | Not built |
| Creative results | Built | Partly | Not built | Not built |
| Goals | Built | Partly (leak finder only) | Partly (setting exists, never used) | Not built |
| Spend pacing | Built | Not built | Not built | Not built |
| The platform's own special reports | Partly | Partly | Not built | Not built |
| Weekly plan from the person who runs it | Built | Built | Built (a channel choice) | Built |

Count: Meta 10 built, 2 partly. Google 2 built, 8 partly, 2 not built. TikTok 1 built, 2 partly, 9 not built. Amazon 1 built, 1 partly, 10 not built.

### The proof behind each cell

**See what is live**
- Meta, partly. Locus reads every campaign, ad set and ad live from Meta (`AH/metawrite.js:1332-1350`, 11-23 audit), but the Campaigns page only lists what spent in the picked dates (`PW/hub.js:899-907`, 11-23 audit). Ads > Launch shows a live status only for ads loaded through Locus (`AH/buyerlist.js:16-21`, from code today).
- Google, partly. Campaigns with status, type and budget come straight from Google, cached one hour (`AH/google.js:217`, route `/api/google/ads`; front end `profit/v2.js:2205`). Campaign level only. Ad groups, keywords and ads can be read live by the assistant tool `google_read` (`AH/googlewrite.js:290-316`) but no screen shows them.
- TikTok, code only. `tiktok_read` would list campaigns and ad groups with status and budget (`AH/tiktokwrite.js:99-112`). Not connected, so it has never returned anything.
- Amazon, nothing. No file, no route.

**Results per campaign and per ad**
- Meta, built. Campaign, ad set, ad tree and the ad sheet (11-23 audit, `profit/v2.js:1282-1347`, `:731-930`). Sales are Triple Whale.
- Google per campaign, built. Google's own numbers by campaign and by type (Search, Shopping, Performance Max) (`AH/google.js:217-224`). Triple Whale sales exist at the platform total (`PW/hub.js:776-784`, `:1054-1055`). Note: the table `tw_ad_attr` also holds Triple Whale sales per Google ad id (`AH/worker.js:1723`, `:1758`), which no Google page uses yet.
- Google per ad, partly. Top 20 ads by spend plus Performance Max asset groups (`AH/google.js:278-297`; `profit/v2.js:2298`). No full list, no Shopping products.
- TikTok, partly. Daily totals through Triple Whale (`PW/hub.js:1056`). A campaign table from TikTok's own reporting is written (`AH/tiktok.js:60-77`) but needs the connection. Nothing per ad.
- Amazon, partly. One row: ad spend and ad revenue from Triple Whale (`PW/hub.js:1091`, `:1101`). No campaigns, no ads. Orders and sales by day for reports (`AH/worker.js:3398-3404`).

**Suggested changes from Locus rules**
- Meta, built. The call rules (Scale, Cut, Trim, Refresh, Mixed) read Meta connections only: `PW/hub.js:319-326` queries `connections WHERE kind = 'meta'`. `AH/buyerlist.js` has no mention of Google, TikTok or Amazon at all (grep today, zero hits).
- Google, partly. Only the leak finder: search terms to block, Performance Max search categories, and campaigns over the brand's cut line on Google's own conversions (`AH/leaks.js:294-330`). These show on Today > Leaks and as strips on the Google pages, not in Today's calls.
- TikTok, code only. The leak finder would flag a campaign over the cut line (`AH/leaks.js:350-358`). Today it prints one line saying TikTok is not connected (`AH/leaks.js:360`).
- Amazon, nothing.

**Make the change**
- Meta, built. Screen kinds: pause, resume, budget, min_spend, rename, duplicate, create_adset, schedule, ad_copy, copy_ad (`AH/metawrite.js:1254`).
- Google, partly. On screen: campaign on/off and daily budget with undo (`AH/google.js:385`; `profit/v2.js:2181-2193`). Through Ask Locus only: bid target, rename, add keywords, keyword bid, negatives, ad text (`AH/googlewrite.js:330-332`, the eight actions).
- TikTok, code only. Status and budget (`AH/tiktokwrite.js:124`).
- Amazon, nothing.

**Change log**
- Meta, built. Meta's account activity plus every Locus write, with "Add why" (11-23 audit, `profit/meta.js:429-845`).
- Google, partly. Google's change history in plain words, last 30 days, read only, no "why" (`AH/google.js:322-371`; `profit/v2.js:2347`).
- TikTok and Amazon, nothing on a screen.

**Loading new ads**
- Meta, built. `AH/launch.js:1-12`: "Launch to Meta", one write path, every ad born paused. The file has no mention of Google, TikTok or Amazon (grep today, zero hits).
- Google, TikTok, Amazon: not built. Google has "edit the text of an existing responsive search ad" and "add keywords" as assistant tools (`AH/googlewrite.js:183`, `:258`), which is editing, not loading.

**Creative results**
- Meta, built. Gallery, hook and hold, fatigue, by angle, AI tags (11-23 audit, `profit/v2.js:1634-2023`; `AH/creative.js`).
- Google, partly. Headlines, descriptions, pinned marks, ad strength, Performance Max asset group strength (`AH/google.js:278-297`). No per-headline or per-asset results, no YouTube creative view (video views exist for the leak finder only, `AH/google.js:449-455`).
- TikTok, Amazon: nothing.

**Goals**
- Meta, built. `goal_meta` wins over the brand goal for Meta calls (`PW/brand.js:135-139`).
- Google and TikTok, partly. `goal_google` and `goal_tiktok` exist in settings (`PW/brand.js:95`; settings screen `profit/index.html:12175`, which labels them "Leak finder"). They are only read by the leak finder (`AH/leaks.js:166-167`). TikTok's can never fire while TikTok is not connected.
- Amazon, not built. There is no `goal_amazon` (`PW/brand.js:95`). Amazon is judged on ACOS, which is the inverse of ROAS, so it needs its own field or a conversion.

**Spend pacing**
- Meta, built. Hour by hour against a normal day: the route refuses a brand with no Meta account (`AH/worker.js:10102-10107`). Month pace against a monthly budget is worked out on Meta spend (`AH/worker.js:5900-5921`). Live: only Lucky has a monthly budget set ($40,000, pace 22% under); every other brand returned `budget: null` in `/api/overview?days=7`.
- Google, TikTok, Amazon: not built. Their spend appears per day on the All channels chart (`PW/hub.js:1105-1107`) but nothing compares it with a budget.

**The platform's own special reports**
- Meta, partly. Built: placement and age split per ad, video drop-off, fatigue (11-23 audit). Not built: learning status (grep for `learning_stage` in `AH` found nothing today), count of active ads against the 50 limit, rejection reasons, audiences. The account daily spend limit is read only for the War Room (`AH/standing.js:94-100`, 11-23 audit).
- Google, partly. Built: search terms, top 50 by spend (`AH/google.js:299-301`), Performance Max search categories for the leak finder (`AH/google.js:443`). Not built: impression share, Shopping products, quality score, conversion actions, geo and device (the only Google resources queried are `campaign`, `customer`, `ad_group_ad`, `asset_group`, `search_term_view`, `change_event`, `campaign_search_term_insight`, plus `ad_group` and `ad_group_criterion` in the write file; grep of `FROM` today).
- TikTok, Amazon: nothing.

**Weekly plan from the person who runs it**
- Built for all four, lightly. The Monday "Post my week" form has a channel per batch: Meta, Google, Amazon, TikTok, Email, Other (`AH/checkin.js:46`). Radhesh (Google: Lucky, Grunk, Bonk, Dartee) and Hamza (Amazon: Bonk) post a weekly plan only (`AH/checkin.js:42-45`). The meeting screen splits these into Meta batches, a Google line and an Amazon line (`AH/callscreen.js:209-213`). This is the one place Locus already treats the four platforms as equals.

---

## 3. Which brands have which platform, with data (live, Nov 17 to 23)

Source: `/api/hub/paid?act=all&platform=all&days=7` (spend; sales are Triple Whale, last platform click), `/api/google/link` per brand, `/api/tiktok/status`, `/api/overview?days=7`. All read today.

"Direct" = Locus talks to the platform itself. "TW only" = Locus only sees what Triple Whale passes on.

| Brand | Meta | Google Ads | TikTok Ads | Amazon Ads |
|---|---|---|---|---|
| Bonk Golf | Direct. $2,968 | Direct. $797 | none | TW only. $477 spend, $2,781 sales |
| Dartee Golf | Direct. $3,924 | Direct. $1,547 | none this week | TW only. $566 spend, $840 sales |
| Grunk Dolfer | Direct. $2,212 | Direct. $1,472 | TW only. $317 | none |
| Lucky Golf | Direct. $2,853 | Direct. $1,829 | $0 spend, 2 orders credited | none |
| Ice & Gold | Direct. $3,450 | not linked, no spend | none | none |
| Party Patch | Direct. $21 | Direct. $350 | none | none |
| Yak Sports | Direct. $862 | not linked | none | none |
| VetriPaws | Direct. $885 | not linked | none | none |
| Dental Fresh | Direct. $729 | not linked | none | none |
| Veterinary Formula | Direct. $997 | not linked | $0 this week, $252 the week before | TW only. $21,601 spend, $46,659 sales |
| SpeedIn | no Meta account | not checked | none | none |
| The Golf Sock | token refused since Oct 3 | linked (11-23 audit, not rechecked) | none | none |

Notes:
- Google Ads direct link confirmed today for Bonk, Dartee, Grunk, Lucky, Party Patch (each `/api/google/link` returned an `ads` id). Ice & Gold, Yak, VetriPaws, Dental Fresh and Veterinary Formula returned no `ads` id.
- TikTok is direct for nobody.
- Amazon is direct for nobody. Three brands show Amazon ad spend through Triple Whale: Bonk, Dartee and Veterinary Formula. Cole named Bonk now and Lucky later. Dartee and Veterinary Formula were not on his list, so check with Hamza who runs those.
- Veterinary Formula also shows $677 of Pinterest spend. Locus has no Pinterest page.
- Memory note 11-20 says the two Synergy brands (Dental Fresh, Veterinary Formula) are "not ours yet". The numbers are still in Locus.
- Brands where Triple Whale gave no sales for the whole week: VetriPaws and Dental Fresh (`attr_missing_days: 7` in `/api/overview`). Yak missed 3 of 7 days, Veterinary Formula and Party Patch 1. For those days Locus has spend and Meta's own purchase count only. This is the "some brands don't have Triple Whale" problem Cole raised, seen in the data.

---

## 4. What each platform's public API would let Locus add

General knowledge. Docs not opened today.

**Meta** (Marketing API, https://developers.facebook.com/docs/marketing-api). Locus already has the access.
- Learning status per ad set (field `learning_stage_info`). Small.
- Count of active ads per ad set against the 50 limit. No new read, just a count of what is already fetched.
- Rejection reasons per ad (`ad_review_feedback`, `issues_info`). Small.
- Splits at ad set and account level (placement, age, region, device). Today only per ad.
- Audiences with size and which ad sets include or exclude them.
- Comments on ads and lead form leads need extra permissions on the token.

**Google Ads** (Google Ads API, https://developers.google.com/google-ads/api/docs/start). Locus already has the access.
- Impression share and "lost to budget / lost to rank" (`metrics.search_impression_share` on the campaign query). Small.
- Shopping products: which product spent what (`shopping_performance_view`). Medium.
- Keywords with quality score (`keyword_view`). Medium.
- Conversion actions: what Google counts as a sale. Small, and explains the gap with Triple Whale.
- Geo, device, hour splits. Medium.
- Google's own recommendations. Small.
- Creating ads, ad groups and campaigns is allowed by the API. Not written in Locus.
- Merchant Center feed health needs a second API and a new permission (https://developers.google.com/merchant/api).

**TikTok** (TikTok API for Business, https://business-api.tiktok.com/portal/docs). Needs the developer app Cole has not finished (`AH/tiktok.js:6-10`).
- Reports by campaign, ad group and ad, with video watch-through numbers.
- Live status and budgets, on/off and budget writes (already written in Locus).
- Creating ads, including Spark ads from a creator's post using the creator's authorization code.
- Audiences and pixel events.
- Alternative with no app: keep Triple Whale totals and stop there. Only Grunk spent on TikTok last week ($317).

**Amazon** (Amazon Ads API, https://advertising.amazon.com/API/docs/en-us; Selling Partner API, https://developer-docs.amazon.com/sp-api). Needs two Amazon approvals; the round 2 notes call it a project of weeks (`round2/int-work.md:263`).
- Sponsored Products, Sponsored Brands and Sponsored Display campaigns: spend, sales, ACOS, by campaign, ad group, keyword and product.
- Search term report: what shoppers typed.
- Writes: budgets, bids, keywords, negative keywords, campaign on/off.
- Selling Partner API adds total Amazon sales, sessions and conversion per product, so TACOS (ad spend against all Amazon sales) can be worked out.
- Shortcut that needs no approval: Triple Whale already carries Amazon ad spend and sales for three brands (`PW/hub.js:1091`). A report-only Amazon page can be built from that now. NOT CHECKED: whether Triple Whale holds Amazon data per campaign or only the total.
- "Data Drive": Cole was unsure of the name. GUESS: he means DataDive (datadive.tools), an Amazon keyword and listing research tool sold by subscription. Nothing by that name is in the code or the audit (grep today, zero hits). Ask Hamza what it is, what he uses it for, and whether it has an export or an API. Until then do not design around it.

---

## 5. What belongs only on a platform's own page, and what is the same everywhere

### The same idea on every platform (one design, four data sources)

These are the jobs in the grid. They should look and sit the same on each platform page, so a person who learns Meta's page can read Google's.

1. What is live: campaigns on, scheduled, paused, with budget.
2. Results: spend, sales, ROAS or cost per sale, by campaign, then by ad.
3. AI suggestions: scale, cut, fix. Same card, same Yes or No.
4. Changes: what changed, who, why.
5. Top creative: the best and worst ads with a picture or the text.
6. Goal: the number this platform is judged on.
7. Pacing: spent so far against the plan.
8. The team's plan for the week on this platform.
9. Connection: is this platform connected and when was it last read. This is where "Meta status" goes. Cole is right that the mock's "System status" was about Meta only. Each platform page should carry its own status line.

### Only on Meta's page

- Ad set learning status (learning, learning limited, out of learning).
- Active ads per ad set against the 50 limit.
- Audience check: do the New people sets exclude buyers.
- Hook and hold rates, video drop-off, ad fatigue (frequency up, click rate down).
- Placement split (Feed, Reels, Stories).
- Creator partnership ads.
- Account daily spend limit and rejected ads.
- Ad set minimums and caps.
- "Protected ads": the mock used this for ads Locus will not suggest cutting (the main ad in a working ad set, or an ad still in its wait window). That is a Meta ad set idea. Cole did not understand the word. Plainer: "Leave on" with the reason beside it.

### Only on Google's page

- Search terms and negative keywords.
- Brand searches against non-brand searches.
- Impression share and lost to budget.
- Campaign type split: Search, Shopping, Performance Max, YouTube.
- Performance Max asset groups and search categories.
- Shopping products and Merchant Center feed problems.
- Keywords, match types, quality score.
- "Google says" against Triple Whale (Google's count ran about 40% under, memory note 09-18).

### Only on TikTok's page

- Spark ads (ads run from a creator's own post) and which creator.
- Watch time and watch-through rate.
- TikTok Shop sales, if a brand uses it. Triple Whale already has TikTok Shop fields (`PW/hub.js:1263`).

### Only on Amazon's page

- ACOS (ad spend as a share of ad sales) and TACOS (ad spend as a share of all Amazon sales).
- Keywords and shopper search terms, with bids.
- Results per product (ASIN).
- Sponsored Products, Sponsored Brands, Sponsored Display split.
- Buy box and stock, because an ad on an out-of-stock product wastes money.
- Meta's halo: did Amazon sales rise when Meta spend rose.

### Whole-business pages, not platform pages

By platform (all four side by side with MER), the full funnel, customers and LTV, email, website. Cole asked for these as "how the whole funnel is working together". The data for the side-by-side table exists today (`PW/hub.js:1085-1104`).

---

## 6. What this means for the next mocks

1. Give every page a platform label. "Live now" becomes "Live now, Meta" until the other platforms are real.
2. One page per platform with the same nine blocks from section 5, then a "Only on this platform" block.
3. Be honest in the mock about depth. Meta: full. Google: full report, light controls. TikTok: "Not connected. Triple Whale totals only." Amazon: "Report only, from Triple Whale. Hamza's weekly plan."
4. The cheapest real gains, all with access Locus already has:
   - Meta learning status and the 50-ad count on Live now.
   - Google impression share on the campaign table.
   - Google rows in AI suggestions (the leak finder already makes them, `AH/leaks.js:294-330`).
   - An Amazon page for Bonk, Dartee and Veterinary Formula from the Triple Whale numbers plus Hamza's plan.
   - Google and Amazon monthly budget beside Meta's in pacing.
5. Decisions for Cole:
   - TikTok: finish the developer app, or show Triple Whale totals and nothing else.
   - Amazon: stay report-only through Triple Whale, or start Amazon's approvals.
   - Ask Hamza about "Data Drive" and about who runs Amazon ads for Dartee and Veterinary Formula.

---

## 7. Not checked

- No screen was opened in a browser. Screen statements come from code or from the 11-23 audit.
- Front-end line numbers quoted from the 11-23 audit (`profit/v2.js`, `profit/meta.js`, `profit/index.html` other than `:12175`) were not re-opened today.
- The vendor API docs were not opened today. Section 4 is general knowledge.
- Whether Triple Whale holds Amazon or TikTok data per campaign.
- Who runs Amazon ads for Dartee and Veterinary Formula.
- What "Data Drive" is.
- The Golf Sock's Google link and SpeedIn's Google link today.
- Why Lucky shows 2 TikTok orders with $0 TikTok spend (could be organic TikTok clicks; not looked into).
