# Locus audit: Ads, part 2 (Meta, Google, TikTok, Search)

Date: 2026-11-23. Read-only. Nothing in the repo, in Meta, in Google or in Slack was changed.

How to read this: "from code" means I read it in the repo. "from live data" means I read it through the Locus read tools today (locus_brands, locus_get, meta_live). UNVERIFIED means I could not confirm it either way. I did not open the app in a browser or sign in as a client, so every statement about what a screen looks like is from code.

File paths are relative to the worktree root. `v2.js` = `profit/v2.js`, `meta.js` = `profit/meta.js`, `index.html` = `profit/index.html`, `AH` = `account-health/worker/src`.

---

## The short version

1. There is no page that shows "what is live in the ad account right now". Ads > Meta > Campaigns only lists campaigns that SPENT in the picked dates (from code: `v2.js:1355`, built from delivery rows in `profit/worker/src/hub.js:899-907`). A Black Friday ad set that starts Thursday, or the paused Cyber Monday ads, do not appear at all. Locus already reads every campaign, ad set and ad live from Meta (`AH/metawrite.js:1332-1350`), it just only uses that read to decorate rows that spent. CORRECTED after verification: three partial views do exist. Ads > Launch has "Launched and scheduled" with a live status per launched card (Live, Starts by itself, In review, In Meta off, Rejected by Meta; `profit/buyer.js:331`, `:71`). Calendar > Season > War Room reads ad set start and end times live (`profit/desk.js:965`). And the synced table `meta_adsets` already stores start_time and end_time for every ad set, spent or not, refreshed every 6 hours (`AH/worker.js:388-398`). None of them is the full account tree, so the gap stands, but the data for a "Live now" page is already in the database.
2. In Agency view the Meta, Google, TikTok and All tabs do not exist. Those pages are marked "one client only" (`index.html:5415-5417`), so opening one from Agency view silently switches you to the last client. The all-brands versions of these pages are written and working in code but can no longer be reached.
3. Locus can already do far more in Meta and Google than the screens offer. The back end has create campaign, create ad set, schedule start and end, edit targeting and audiences, change bid strategy, edit ad copy, copy an ad to another ad set (Meta), and keywords, negatives, target ROAS, RSA text (Google). No button on a screen uses them. CORRECTED after verification: it is not only Ask Locus. The screen route `POST /api/meta/write` already accepts four of them as kinds (`create_adset`, `schedule`, `ad_copy`, `copy_ad`; `AH/metawrite.js:1255`), which Claude Code's meta_write and the creator engine use. Create campaign, bid strategy and targeting are Ask Locus only. The Campaigns page itself offers switch on or off, budget, minimum, rename, copy an ad set.
4. A client login gets the same switches and budget buttons as the team (from code: `AH/brandguard.js:289-291, 318`; no client check in `v2.js:1324-1347`). Brand settings says clients are "read-only" (`index.html:3729`). One of the two is wrong. UNVERIFIED in a real client login.
5. TikTok is not connected at all (from live data: `/api/tiktok/status` = app false, connected false). Dartee and Grunk show TikTok spend through Triple Whale only. Every TikTok write in the code has never run.
6. There are two "ads gallery" pages in code. The older one (Creative browser) is dead: its id redirects to the new one (`index.html:5798`). The only button that copies the client's "Your ads" link lives in the dead one (`index.html:4563, 4751`), so that link cannot be copied from the app any more. The same dead Share menu also held "Copy this view as a link" (a frozen read-only page of the picked ad cards for a client, `index.html:4564, 4777`, route `/api/ad-share`), which is lost too.

---

## 1) Inventory

### 1a. Where these pages sit in the menu

Rail group Ads (`index.html:5303`): Calls, Updates, Launch, All, Meta, Google, TikTok, Trybe, Tests. This report covers All, Meta, Google, TikTok. Search sits in rail group Money (`index.html:5300`): Month, P&L, Customers, Store, Site, Email, Search.

Under Meta a second row of switches shows (`index.html:5474`): Overview, Campaigns, Ads, Changes.
Under Google, only when the brand has a direct Google Ads link (`index.html:5331`, `5882-5883`): Overview, Campaigns, Ads, Search terms, Changes.
TikTok and All have no second row.
The Google, TikTok and Search tabs hide when the brand has no connection and no spend (`index.html:5871-5874`).

### 1b. Meta

| Page (id) | What it shows | Data source | Who | What you can do | Code |
|---|---|---|---|---|---|
| Meta > Overview (`meta`) | One sentence verdict, 8 or 9 tiles (spend, purchases, revenue, ROAS, cost per purchase, CPM, CTR, hook and hold, cost per lead when a lead campaign ran), spend and revenue by day, funnel (impressions, clicks, add to cart, purchases), spend by campaign by day with change markers, cost per purchase by day against goal, top 5 campaigns table, leaks strip, 3 link cards at the bottom (Today, Creative browser, What changed) | Spend and delivery: Meta rows synced hourly. Purchases and revenue: Triple Whale under the attribution switch, Meta's own count beside it. `/api/hub/paid?platform=meta` | Buyer, client | Sort and pick columns, open a campaign, click purchases for the orders behind them. No edits here | `v2.js:1177-1215` |
| Meta > Campaigns (`campaigns`) | Tree: campaign, ad set, ad. 24 possible columns, 8 by default. Live status switch and live budget read from Meta. "Last change ... Undo" line | Same as Overview plus `/api/meta/live` (live from Meta, cached 60 s in the page) | Buyer (client too, see section 2) | Pause or turn on a campaign, ad set or ad. Change daily or lifetime budget. Set an ad set minimum or cap. Rename. Copy an ad set (paused). Open in Ads Manager. Undo within 24 hours. Every change shows before and after first and lands in the Change Log | `v2.js:1282-1347, 1351-1362, 1419-1460, 1461-1585`; `AH/metawrite.js:1247-1270`; `AH/worker.js:8503-8520` |
| Meta > Ads (`adcreative`) | One sentence, then cards: The ads (gallery, one card per creative, with a call chip: Scale, Keep, Watch, Trim, Cut, Not judged yet), Where every ad sits, By angle, Hook against hold, When ads tire, Ads Meta likely counts as one, Which ads bring customers who come back, Are we launching enough? | `/api/hub/creative`, `/api/brand/rules`, `/api/buyer-list` (team only, so the chip matches Ads > Calls) | Everyone | Sort (spend, purchases, ROAS, CPA, hook, hold, CTR, 90-day value, newest). Filter by AI tag (format, hook, who is on screen, product, offer, words on the ad). Group same creative. Compare picked ads. Save a view to a dashboard. Open an ad | `v2.js:1634-1660, 1775-2023` |
| Ad sheet (modal from any ad) | Sections: Results, Funnel, Delivery, Trend, Creative. The copy, the call and why, its ad set's scorecard, week by week, where people stop watching, landing page with site numbers and heatmap link, placement split and age and gender split, what the AI read in the creative | `/api/hub/ad-days`, `/api/ad-breakdown` (live from Meta per ad), `/api/ad-creatives`, `/api/ad-video`, `/api/google/website`, `/api/clarity` | Everyone | Play the video. "Make iterations": Locus writes three variants and opens Studio, or drafts an Asana brief. Save to a dashboard. No pause button in the sheet (UNVERIFIED, I found none in `v2.js:731-823`) | `v2.js:731-930`; `AH/creative.js:192-215` |
| Meta > Changes (`changes`) | Change Log by day: what changed, who, old to new, "Add why", AI summary of a period, "did it help" read against the days before | Meta account activity (synced) plus every Locus write, table `activities` | Buyer, client | Add a why (feeds the client Daily Brief), add a manual note, search, summarise | `meta.js:429-845` |
| Meta > Today (`mtoday`, view 1) | Is today's spend hot or cold against a normal day by this hour. 4 tiles, hour by hour line, each hour as a bar | `/api/pacing` live from Meta (hourly breakdown), `/api/series` | Buyer | Refresh. Read only | `meta.js:1133-1198` |
| Meta > Today (`mtoday`, view 2 "Averages") | Last 7 days against the last 30, per metric | `/api/series` | Buyer | Read only | `meta.js:916-1019` |
| Creative browser (`mbrowser`) | DEAD. The id redirects to Meta > Ads (`index.html:5798`). Old code still ships: `meta.js:1298-1455`, `index.html:4408-4760` | | | Held the only "Copy Your ads page link" button | |

Reaching Today and Averages: there is no tab for them. The ways in are a link card at the very bottom of Meta > Overview (`v2.js:1209`), a line on the Morning page, and (CORRECTED, two more found) an "Open Meta, Today, for spend pacing" button on the hourly sales cards (`index.html:7882`, `8346`). Still no tab. When you are on it, the Overview switch is lit (`index.html:5885`), so the page does not say where you are.

### 1c. Google

| Page (id) | What it shows | Data source | What you can do | Code |
|---|---|---|---|---|
| Google > Overview (`google`) | Same tiles as Meta plus "Google says" (Google's own ROAS), spend and revenue by day, link cards (orders credited to Google, Google next to every channel). When not linked: a strip saying so and what linking adds | Triple Whale's Google rows. `/api/hub/paid?platform=google` | Read only | `v2.js:2026-2064` |
| Google > Campaigns (`gcampaigns`) | 8 tiles (Google's own numbers), spend and value by day, By campaign type (Search, Shopping, Performance Max), campaign table | Google Ads API direct, cached 1 hour. `/api/google/ads` | Pause or turn on a campaign. Change a campaign's daily budget. Undo. Campaign level only | `v2.js:2094-2243`; `AH/google.js:217, 385` |
| Google > Ads (`gads`) | Top 20 ads by spend as cards (headlines as chips, pinned marks, descriptions, ad strength, URL), Performance Max asset groups table | `/api/google/ads-ads` | Read only | `v2.js:2295-2322`; `AH/google.js:278-297` |
| Google > Search terms (`gterms`) | Top 50 terms by spend, brand against non-brand, "no conversion" marks | `/api/google/ads-terms`. Search and Shopping only, no Performance Max terms | The table is read only. CORRECTED: the page does carry a "Searches to block" strip at the top (`v2.js:2341` mountLeaks, `profit/leaks.js:11, 15`) with the leak finder's terms and Performance Max categories, and the block button there adds an exact negative (`profit/leaks.js:273-296`). What is missing is a block button on each row of the table | `v2.js:2324-2342` |
| Google > Changes (`gchanges`) | Google's change history, "Changes that matter" then "Everything else". 30 days max, latest 200 | `/api/google/ads-changes` | Read only. No "Add why" like Meta | `v2.js:2344-2366` |

### 1d. TikTok

| Page (id) | What it shows | Data source | What you can do | Code |
|---|---|---|---|---|
| TikTok (`tiktok`) | Same tiles and chart as Google Overview, from Triple Whale. A "Connect TikTok" button or setup hint. If connected: one table "Campaigns, from TikTok directly" | Triple Whale. `/api/tiktok/report` once connected | Connect. Otherwise read only | `v2.js:2026-2087`; `AH/tiktok.js` (78 lines) |

### 1e. All channels and Search

| Page (id) | What it shows | Data source | What you can do | Code |
|---|---|---|---|---|
| Ads > All (`channels`) | 8 tiles (revenue, ad spend, MER, paid purchases, cost per purchase, CPM, CTR, most efficient paid dollar), Every channel table with each platform's own claim and the gap, spend by platform by day, Two models side by side | Shopify and Triple Whale. `/api/hub/paid?platform=all` | Switch attribution model, compare two models. Read only | `v2.js:2371-2441` |
| Money > Search (`search`) | 4 tiles (clicks, impressions, click rate, position), clicks by day, brand against everything else, "Worth a page or a push", top queries, top pages. Each tile opens a drill-down | Google Search Console, cached 1 hour, about 2 days behind. `/api/google/search` | Read only | `v2.js:3345-3391`; `AH/google.js:192` |

---

## 2) Per view

### Agency view (all brands)

From code. The Ads group shows only Calls, Launch and Trybe. Meta, Google, TikTok, All and Updates are scoped "client" because they are not in `VIEW_BOTH` (`index.html:5415-5417`), so `tabInView` hides them and `show()` switches the picker to the last client when one is opened (`index.html:5817-5822`).

What this orphans (all written, none reachable):
- Meta, every brand: tiles, chart and "Each brand on Meta" table (`v2.js:1606-1631`).
- Today, every brand: pacing for each brand at once (`meta.js:1199-1240`).
- Averages, every brand (`meta.js:1020-1065`).
- "Are we launching enough?" across brands (`meta.js:1407-1427`).
- Google and TikTok, every brand: "Each brand on Google" table with the Triple Whale against platform gap (`v2.js:2057`).
- All channels: "Each brand, paid mix" (`v2.js:2413`).

So the agency has no cross-brand ad screen except Calls and the Morning command center. This is the opposite of what Cole asked for ("see what is live").

Search is also one brand only (correct, Search Console is per site).

### One brand picked (team)

Everything in section 1. Google's second row only shows with a direct Google Ads link. From live data today:
- CORRECTED from live data (`/api/google/link` per brand, 2026-11-23). Direct Google Ads link: Bonk, Dartee, Grunk, Lucky, Party Patch, The Golf Sock (six, not four).
- No Google Ads link: Ice & Gold, Yak, VetriPaws, Dental Fresh, Veterinary Formula.
- Search Console linked: Dartee, Lucky, Ice & Gold, Yak, Party Patch, Veterinary Formula. Not linked: Bonk, Grunk, VetriPaws, Dental Fresh, The Golf Sock. The Search tab hides for those. Grunk and Bonk are the ones that matter.
- GA4 is linked on every brand except The Golf Sock.
- TikTok: not connected for anyone. Dartee and Grunk have TikTok spend or orders in Triple Whale in the last 14 days.
- Meta write access: Bonk and Lucky can write (meta_live `can: true`, from live data). Other brands not checked today.

### Client login

From code, UNVERIFIED in a real client session.
- A client sees Ads > Calls (read only), Updates, All, Meta (Overview, Campaigns, Ads, Changes), Google (all five), TikTok, Trybe (Live, Creators, Briefs), Tests. Launch is hidden (`AGENCY_TABS`, `index.html:5386`).
- Meta > Campaigns draws the same switches, budget pencils and row menu for a client. Nothing in `statusCell` or `budgetCell` checks the role (`v2.js:1324-1347`). The server allows it on purpose: `AH/brandguard.js:287-291` ("Meta, Google and Klaviyo changes go through the SAME propose / confirm path the team uses") and `:318` for Google. It also allows `/api/launch/create`.
- Brand settings > Client access says "They see everything about this brand, read-only" (`index.html:3729`).
- This conflicts with Cole's standing rule that nothing goes live without his approval, and with the buying rules (wait windows, ad set first). A client could pause the anchor ad of a working ad set. Decision needed: make these controls team only, or change the words.
- Meta > Changes lets a client add a "why" and a manual note (`brandguard.js:302-303`). Probably fine, worth knowing.
- Shown in the wrong view: Today and Averages, the Change Log's internal reasons, "Meta says" columns and the read-only warning about token permissions are team tools a client does not need. Ads > Updates is the client's page for "what we changed"; Meta > Changes shows them the raw log as well.
- TikTok page: a client skips the connection check and gets the report call straight away (`v2.js:2067`), which will fail quietly while TikTok is not connected. Harmless.

---

## 3) Problems

### Labels
- "All" (`channels`). All what? The tab and the crumb say "All" (`index.html:5291`), the page title says "All channels" (`index.html:5476`, `v2.js:145`). Two names for one page. CORRECTED: the crumb is "Ads / All", not "Ads / Overview".
- "Ads" inside Meta, inside the Ads group: Ads > Meta > Ads. Its page title is "Meta ads", its crumb is "Ads / Ads", its old name is "Creative".
- "Changes" (Meta) against "Updates" (Ads) against "Changes" (Google). Three change pages, two names.
- Crumbs: CORRECTED, this was WRONG. Two blocks set "Ads / Accounts" (`index.html:3765`, `5287-5288`) but a later block overrides every one of these ids (`index.html:5291-5293`), and the last one wins. On screen the crumbs are "Ads / Meta", "Ads / Meta / Campaigns", "Ads / Meta / Ads", "Ads / Google / Search terms", "Ads / TikTok" and so on. The only leftovers are dead lines in code. Today (`mtoday`) prints "Ads / Meta", which does not say it is Today.
- "Today" (Meta pacing) clashes with the rail group "Today" and with "Today's calls".
- "Meta says", "Google says" tiles: clear once explained, odd at first read. "Platform's own count" is plainer.
- Money > Search: reads like a search box. "Google search" or "SEO" is clearer. It is also not money.

### Missing purpose line
`TAB_PURPOSE` (`index.html:3648-3700`) has no entry for: `campaigns`, `adcreative`, `changes`, `mtoday`, `channels`, `search`, `website`, `adupdates`. `pageHead` prints nothing for them (`index.html:3808-3809`).
The lines for `google` and `tiktok` are stale: "what Triple Whale sees today, and what connecting Google directly adds" (`index.html:3691-3692`). Four brands are connected directly now.

### Duplicates
- "Are we launching enough?" exists in Meta > Ads and in the dead Creative browser.
- Top 5 campaigns on Overview against the full tree on Campaigns. Cole already asked what the difference was (`v2.js:1353` comment).
- Meta > Changes, Ads > Updates and the "Last change ... Undo" line are three views of the same writes.
- Call chips on Meta > Ads repeat Ads > Calls (by design, they now agree). Fine, but it means the gallery is half a decision page with no button to act.
- Google > Overview (Triple Whale numbers) and Google > Campaigns (Google's numbers) each have 8 tiles and a spend chart. Two overviews.

### Too long, and how to split
- Meta > Overview: verdict, 9 tiles, 4 charts, funnel, table, leaks, 3 link cards. Split into: **Overview** (verdict, tiles, spend and revenue chart, top campaigns) and **Trends** (funnel, spend by campaign, cost per purchase by day, Today pacing, 7 against 30). Today and Averages become views of Trends instead of hidden pages.
- Meta > Ads: 8 cards on one scroll. Split into: **Gallery** (the ads, filters, compare), **What works** (by angle, hook against hold, tags, customers who come back), **Health** (when ads tire, counted as one, launching enough).
- Ad sheet: 5 sections is right. Keep.
- Google > Campaigns: tiles and chart could move to Overview as a "Google's own numbers" switch, leaving Campaigns as just the table.

### Dead or half built
- Creative browser: `meta.js:1298-1455` and `index.html:4408-4760` are unreachable (`index.html:5798`). The "Copy Your ads page link" button went with it. The Meta Overview card still promises "the client's own ads page link" (`v2.js:1209`).
- `ACCOUNT_JOBS`, `CHANGE_JOBS`, `META_RAIL` are defined and unused (`index.html:5326, 5328`, and the `if (false)` block at `5898`).
- All-brands views listed in section 2.
- TikTok: `AH/tiktokwrite.js:10-11` says "None of this has run against the real API". From live data the developer app does not exist yet.
- `ROLE_TABS`, `TAB_WHO`: the role filter was removed (`index.html:3779`) but the maps remain.

### Bugs and gaps (from code)
- Campaigns shows only campaigns with spend in the dates. Scheduled, paused and zero-spend objects are invisible (see short version, point 1).
- An open ad set lists at most 25 ads (`v2.js:1406`, `.slice(0, 25)`), with no "show all". Black Friday ad sets hold up to 50.
- The live read fetches at most 500 ads, 300 ad sets and 200 campaigns per account per page, 3 to 4 pages (`AH/metawrite.js:1341-1344`). Bonk alone returned 31 active and 320 paused objects today (from live data). A large account may hit the page cap; rows past it show as "Meta did not list this one". UNVERIFIED whether any brand hits it.
- Live status carries no start or end time on the Campaigns page (only the War Room read asks for them, `metawrite.js:1343`). So a scheduled ad set looks the same as a running one.
- Google search terms page leaves out Performance Max terms (foot note, `v2.js:2340`) although `google.js` already queries `campaign_search_term_insight` (CONFIRMED: `leakAds`, `AH/google.js:434-446`, for the leak finder, top 4 Performance Max campaigns). Those categories reach the Search terms page only through the "Searches to block" strip.
- Brand term matching on search terms is by brand name words (`v2.js:2331`). "Ice & Gold" becomes "ice" and "gold", which will mark generic gold searches as brand.
- A budget changed from Meta > Campaigns sends `big: true` always (`metawrite.js:1260`), so the 50% guard never applies on that screen. The modal shows the percent, so it is a choice, but it differs from Ask Locus.

### Empty states
- No Meta account: a clear card (`noMetaCard`). Good.
- Google not linked: clear strip with a Connect button. Good.
- Google > Campaigns with no brand picked: "Pick a brand". Cannot happen now (Agency view cannot open it).
- TikTok: says the developer app is not set up. Good, but the tab still shows for Dartee and Grunk forever with half data.
- Search not linked: tab hides, so nobody learns it could exist. Better: show it with a one-line "connect Search Console" card for the team.

---

## 4) Data we have but do not show, and work still done outside Locus

### 4a. Capability table

Meta token: system user "Mobius Tools". Scopes named in code: ads_read, business_management, pages_read_engagement; ads_management is needed for writes and is checked per account (`AH/metawrite.js:129-153`). Wanted but possibly missing: pages_manage_metadata, pages_show_list, catalog_management (`AH/allwrite.js:32`). UNVERIFIED which are granted today; there is no plain GET route for it and I did not call the assistant's `write_access` tool.

| Meta capability | Token can? | Locus reads | Locus writes | Shown on a screen |
|---|---|---|---|---|
| Campaigns, ad sets, ads: status, budgets, min and cap | Yes | Yes, live | Yes | Yes (Campaigns) |
| Start and end time (schedule) | Yes | Only in the War Room read | Yes (`meta_schedule`, `metawrite.js:739`) | No |
| Create campaign | Yes | | Yes (`meta_create_campaign`, `:775`), Ask Locus only | No. Team still uses Ads Manager |
| Create ad set | Yes | | Yes (`meta_create_adset`, `:797`) | No |
| Create ad (image or video) | Yes | | Yes (`meta_create_ad`, `:482`) | Yes, through Ads > Launch |
| Copy an ad to another ad set | Yes | | Yes (`meta_copy_ad`, `:442`) | Only the creator engine |
| Edit ad copy, link, button | Yes | | Yes (`meta_ad_copy`, `:837`) | No |
| Bid strategy, cost cap, ROAS goal | Yes | In `meta_read` | Yes (`meta_bid`, `:654`) | No |
| Targeting: age, gender, country, Advantage+ on or off | Yes | Summary in `meta_read` | Yes (`meta_targeting`, `:690`) | No |
| Custom audiences: list, include, exclude | Yes | Names only, for lookup (`:680`) | Include or exclude on an ad set | No. No audience page, no sizes, no "which ad sets exclude buyers" check |
| Create or refresh a custom or lookalike audience | Needs ads_management | No | No | No |
| Insights by placement, by age and gender | Yes | Yes, per ad, on demand (`creative.js:208-209`) | | Only inside one ad's sheet. No account or ad set level split |
| Insights by region, country, device, hour of day | Yes | Hour only (pacing) | | Region and device: no |
| Creative fatigue (frequency up, CTR down) | Yes | Yes | | Yes ("When ads tire", Refresh calls) |
| Video drop-off curve | Yes | Yes | | Yes (ad sheet) |
| Ad previews | Yes | Yes (`worker.js:4097`) | | Yes |
| Account activity log | Yes | Yes | | Yes (Changes) |
| Delivery status and learning phase, rejection reasons, account spend limit | Yes | effective_status only | | Partly. CORRECTED: the Campaigns switch prints Meta's effective status as a small word when it differs (in review, with issues, disapproved; `v2.js:1329`), Ads > Launch says "Rejected by Meta" on launched cards, and the account daily spend limit IS read live (`adtrust_dsl`, `AH/standing.js:94-100`, with hard-coded fallbacks) but only for the War Room check-in. Still missing: "in learning", the rejection reason, and the spend limit on any Meta page. That limit bit Grunk on 11-09 |
| Comments on ads (read, hide, reply) | Needs a Page token (pages_read_engagement, pages_manage_engagement) | No | No | No |
| Lead forms and leads | Needs leads_retrieval | Lead counts only | No | Counts only |
| Catalogs, product sets, feed health | Needs catalog_management | No | No | No |
| Automated rules in Meta | Yes | No | No | No. Locus has its own rules instead, which is the right call |
| Pixel and dataset health, event match quality | Yes with business_management | No (a one-off audit exists) | No | No |
| A/B tests and lift studies | Yes | No | No | No |
| Ad Library (competitors) | Separate public API | No. Atria is used instead (`AH/atria.js`) | | Make > Inspiration |
| Partnership (creator) ads | Yes in Ads Manager | No | No | No. Memory note 11-21: must be pasted in Ads Manager |
| Page and pixel assignment to people | Partly | Yes (`metaaccess.js`) | Partly, Meta refuses pixels | Settings |

Google: service account with the `adwords` scope and a developer token under the Mobius manager account (`AH/google.js:1-33`). From live data: 13 ad accounts reachable, Google Ads API working.

| Google capability | Locus reads | Locus writes | Shown on a screen |
|---|---|---|---|
| Campaigns: status, type, budget, metrics | Yes | Pause, turn on, budget | Yes |
| Bidding and target ROAS or CPA | Yes (`googlewrite.js:300`) | Yes (`google_target`) | No |
| Ad groups and keywords: status, match type, max CPC | Yes (`google_read`) | Yes (status, add keywords, keyword bid) | No. No ad group or keyword level on any page |
| Negative keywords | | Yes, any match type (`google_negative`); exact only from Leaks | Leaks, and the "Searches to block" strip on Search terms (CORRECTED). Not on the rows of the Search terms table itself |
| Responsive search ad text | Yes | Yes (`google_ad_text`) | Read only on Google > Ads |
| Search terms | Yes, top 50, Search and Shopping | | Yes |
| Performance Max asset groups | Yes (name, strength, metrics) | No | Yes, table only. No assets, no listing groups |
| Change history | Yes, 30 days | | Yes |
| Shopping products (which product spent what) | No (`shopping_performance_view` not queried) | | No |
| Merchant Center feed, disapprovals | No. Needs the Content API scope, not on the service account | | No |
| Auction insights, impression share, lost to budget | No. Impression share is one field away; auction insights is not in the API for most accounts | | No |
| Conversion actions (what counts as a conversion) | No | | No. Matters because Google's count ran 40% under Triple Whale |
| Geo, device, hour, audience splits | No | | No |
| Quality score | No | | No |
| Recommendations | No | | No |
| YouTube video stats | CORRECTED: yes, a little. Views, view rate and cost per view for Video and Demand Gen campaigns, for the leak finder only (`AH/google.js:449-455`) | | Leaks only |
| Rename a campaign | | Yes (`google_rename`, `googlewrite.js:166`), Ask Locus only | No |

Google Search Console: scope `webmasters.readonly`. Reads queries, pages, daily totals. Not read: country and device split, index coverage, sitemaps. No writes possible with this scope.

TikTok: nothing connected (from live data). Code is ready for: campaign report read, campaign and ad group status and budget writes (`AH/tiktokwrite.js`). Not in code at all: ads and creatives, video watch rates, Spark ads, audiences, pixel. The TikTok MCP tools available to Claude in chat are for posting organic videos, not for ads.

### 4b. What a buyer still does in Ads Manager or Google Ads

From the code gaps above plus the media buying call notes (11-07 to 11-21):
1. Check what is loaded and scheduled (start and end dates, paused preloaded ads). Locus shows it only in pieces (Ads > Launch for cards launched through Locus, the War Room for sale ad sets), never as the whole account.
2. Build a campaign or ad set (Grunk Racing, Lucky creator ABO were built by hand in Ads Manager). The back end can, no screen offers it.
3. Change start and end dates. Back end can (`meta_schedule`), no screen. Bonk's dates were set through the Meta connector in chat.
4. Audiences: add the buyer exclusion, exclude giveaway entrants, check Advantage+ "use as suggestion". Back end can include and exclude, no screen. Creating the audience is still Ads Manager.
5. Switch a campaign between campaign budget and ad set budgets. Not in Locus.
6. Clear minimums on paused ad sets before lowering a campaign budget (Meta refuses otherwise). Locus has the minimum edit, but no "clear all minimums" in one step.
7. Partnership ads for creators. Ads Manager only.
8. Read and hide comments on ads. Not in Locus.
9. See rejected ads and why, and learning status. Not in Locus.
10. Raise the account daily spend limit. Meta billing settings only, but Locus could warn.
11. Look at placement, age or region for an ad set or the account. Locus only has it per ad.
12. Catalog and product set work (Dartee, Lucky). Not in Locus.
13. Google: add negatives while reading search terms, pause a keyword, change target ROAS, rewrite an RSA, check Merchant Center. All Google Ads today, although the first four exist in the back end.
14. TikTok: everything.

Other tools still in the loop for this area: Triple Whale (attribution checks through chat), Slack (client updates drafted in chat, not from the Change Log page), Asana (iteration briefs open there), Frame (video files for launch).

---

## 5) Recommendations

Size: S = under a day, M = a few days, L = a week or more.

### Build new
1. **"Live now" page per brand, first tab under Meta** (M). Every campaign and ad set that is on, scheduled or paused-and-loaded, read live: status, budget, start and end, number of ads on and paused, and "starts in 3 days" or "ends tonight". Reason: this is the exact thing Cole says he cannot see, and the live read already exists (`metawrite.js:1332`); it needs start and end times and no spend filter.
2. **"Live now" in Agency view** (M). One row per brand: campaigns on, daily budget in total, spend today against normal, anything ending or starting in 48 hours, anything rejected. Reason: the agency has no cross-brand ad screen. Reuse `todayAll` and the season read.
3. **Schedule, targeting summary and bid in the row menu** (M). Add "Set start and end", "Audiences", "Bidding" to the ⋯ menu on Campaigns, calling the tools that already exist. Reason: removes three of the most common Ads Manager trips with no new back end.
4. **New campaign and new ad set buttons on Campaigns** (M). Paused by default, copied from an existing ad set. Reason: back end exists; Grunk Racing and the Lucky creator campaign were built by hand.
5. **"Add as negative" on Google > Search terms rows** (S). Reason: the write exists and the "Searches to block" strip at the top of the page already uses it for the leak finder's picks; the buyer should be able to block any row, at phrase or exact.
6. **Google ad groups and keywords level** (M). Open a campaign for its ad groups and keywords with status and bid edits. Reason: `google_read` and the writes exist; today Google stops at campaign.
7. **Breakdowns tab at account and ad set level** (M): placement, age and gender, region, device. Reason: only per-ad today; "where is the money going" is an account question.
8. **Account warnings strip** (S to M): spend limit close, ads rejected, ad set in learning limited, pixel quiet. Reason: Grunk hit its $993/day limit unnoticed.
9. **Audiences page** (M to L): the brand's custom audiences with size and which ad sets include or exclude each; a check "New people sets exclude buyers: yes or no". Reason: the buyer-exclusion rule is central to the BFCM structure and is checked by hand.
10. **Comments inbox for ads** (L): needs a Page token per brand. Reason: clients notice bad comments; nobody watches them now. Lower priority.
11. **Shopping products and Merchant Center health for Google** (M to L). Reason: Shopping and Performance Max are most of Google spend for these brands; needs a new scope for Merchant Center.
12. **TikTok: decide** (S to decide). Either finish the developer app (Cole's 20 minutes, then the code can be tested) or hide the TikTok tab everywhere except Dartee and Grunk and stop carrying untested write code.

### Fix
13. **Client login: switches and budgets** (S). Make Meta and Google controls team only on screen and in `brandguard.js`, or keep them and change the "read-only" words. Reason: contradiction, and a client can pause an anchor ad today (from code).
14. **Put the "Your ads" client link back** (S). Add "Copy the client's Your ads link" to the Meta > Ads page menu. Reason: it was lost when the Creative browser was retired.
15. **Remove the 25-ad cap in an open ad set** (S). Add "Show all N". Reason: BF ad sets hold 50.
16. **Show Meta, Google, TikTok and All in Agency view** (S). Add those ids to `VIEW_BOTH`. Reason: the all-brand versions are already built and working in code.
17. **Purpose lines** (S). Write `TAB_PURPOSE` for campaigns, adcreative, changes, mtoday, channels, search, website, adupdates. Rewrite google and tiktok.
18. **Crumbs** (S). CORRECTED: the crumbs on screen are already right. Only delete the two dead "Ads / Accounts" blocks (`index.html:3765`, `5287-5288`) and give Today its own crumb.

### Rename
19. "All" to **"All channels"** (S). Reason: says what it is.
20. Meta > "Ads" to **"Creative"** (S). Reason: stops Ads > Meta > Ads.
21. Meta and Google "Changes" to **"Change log"**; keep Ads > "Updates" as the client page and say so in its purpose line (S).
22. Money > "Search" to **"Google search (SEO)"** (S).
23. Meta "Today" to **"Pacing"** (S). Reason: three things are called Today.

### Move, merge, split
24. **Move Search and Site out of Money** into a "Store" or "Website" group (S). Reason: neither is money.
25. **Split Meta > Overview** into Overview and Trends; fold Today and Averages into Trends as views (M). Reason: too long, and two pages are hidden behind a card at the bottom.
26. **Split Meta > Ads** into Gallery, What works, Health (M). Reason: 8 cards on one scroll.
27. **Merge Google Overview and Campaigns tiles** behind one "Triple Whale or Google's own" switch (S to M). Reason: two overviews.
28. **One platform template** (M): every platform gets the same row: Live now, Overview, Campaigns, Creative, Change log, then platform extras (Google: Search terms; Meta: Audiences). Reason: Cole already asked why Meta and Google differ.

### Remove
29. Delete the dead Creative browser code (`meta.js:1298-1455`, `index.html:4408-4760`) after moving the link button (S).
30. Delete `ACCOUNT_JOBS`, `CHANGE_JOBS`, `META_RAIL`, the `if (false)` block, `ROLE_TABS`, `TAB_WHO` (S).
31. Take "Top campaigns" off Overview once "Live now" exists, or keep it as 3 rows with a link (S).

---

## What I did not verify

- Any screen in a browser. All layout statements are from code.
- A real client login. The client write finding is from `brandguard.js` and `v2.js` only.
- Which Meta token scopes are granted today.
- Meta write access for brands other than Bonk.
- Party Patch and The Golf Sock: now verified, both are linked to Google Ads in Locus (see Verification).
- Whether any brand hits the page caps on the live Meta read. Still UNVERIFIED: Lucky's live read was cut at 60,000 characters (28 on and 304 paused objects before the cut).

---

## Verification

Done 2026-11-23 by a second pass. Each claim was re-read in the code; live claims were re-read through locus_get and meta_live. Nothing was changed anywhere. Wrong statements above were fixed in place and marked CORRECTED.

### Short version
1. "No page shows what is live right now." CONFIRMED with a correction (from code). Campaigns is built from rows that spent (`profit/worker/src/hub.js:899-907`, `v2.js:1355-1358`). But Ads > Launch, the War Room and the `meta_adsets` table each hold part of the answer (see the corrected point 1).
2. "Meta, Google, TikTok, All do not exist in Agency view." CONFIRMED (from code). They are not in `VIEW_BOTH` (`index.html:5417`); `show()` switches to the last client (`index.html:5817-5822`). The all-brand renderers (`v2.js:1606`, `meta.js:1199`) cannot be reached, because a brand is always picked by then.
3. "Back end can do far more than the screens." CONFIRMED. "Only Ask Locus can use them" was WRONG for four kinds (corrected in place).
4. "A client login gets the same switches and budgets." CONFIRMED from code. `AH/brandguard.js:286-297` allows GET and POST `/api/meta/write`, `/api/meta/undo`, `/api/launch/create`, `:318` `/api/google/write`, and `/api/leaks/apply`. `AH/worker.js:8503-8510` only checks the brand, not the role. `v2.js` has no role check near `statusCell` or `budgetCell`, and `lx.css:495-497` (the client hide rules) does not hide them. "Read-only" is at `index.html:3731`. UNVERIFIED in a real client session.
5. "TikTok is not connected." CONFIRMED from live data: `/api/tiktok/status` = app false, connected false, no advertisers.
6. "Creative browser is dead and held the Your ads link." CONFIRMED. `show()` turns `mbrowser` into `adcreative` (`index.html:5798`); the only caller of `/api/your-ads-link` in the front end is `index.html:4751`. The route is still allowed for clients (`brandguard.js:309`).

### Inventory and per view
- Menu rows, `META_JOBS`, `GOOGLE_JOBS`, the Google row only with a direct link, tabs hiding without a connection: CONFIRMED (`index.html:5303, 5474, 5331, 5871-5883`).
- Today and Averages have no tab: CONFIRMED. "Only one way in": WRONG, corrected (four ways in).
- Ad sheet has no pause button: CONFIRMED (no write call in `v2.js:731-930`).
- Client sees Launch hidden: CONFIRMED (`AGENCY_TABS`, `index.html:5386`).
- Client TikTok page skips the connection check: CONFIRMED (`v2.js:2067`).
- Google link lists: WRONG, corrected from live data. Six brands have Google Ads linked, not four. Grunk has no Search Console link. Veterinary Formula was left out.

### Problems
- "Three names for All": partly WRONG, corrected (two names).
- "Crumbs are stale": WRONG, corrected. The later block wins.
- Missing purpose lines for campaigns, adcreative, changes, mtoday, channels, search, website, adupdates: CONFIRMED (`index.html:3648-3697`; no other code adds to `TAB_PURPOSE`). Stale google and tiktok lines: CONFIRMED.
- `ACCOUNT_JOBS`, `CHANGE_JOBS` unused: CONFIRMED. `META_RAIL` is used only inside the `if (false)` block (`index.html:5900-5911`): CONFIRMED.
- `ROLE_TABS` "remains but unused": partly WRONG. `whoChip` is emptied (`index.html:3779`) but `ROLE_TABS` is still read by the role click handler (`index.html:3792`). Check that handler before deleting it.
- 25 ads per open ad set: CONFIRMED (`v2.js:1406`).
- Live read caps: CONFIRMED. 200 campaigns x 3 pages, 300 ad sets x 3, 500 ads x 4 (`AH/metawrite.js:1341-1344`). Whether a brand hits them: UNVERIFIED.
- No start or end time on Campaigns: CONFIRMED (only `season=1` adds them).
- Brand term match: CONFIRMED (`v2.js:2331`). "Ice & Gold" gives "ice" and "gold". No effect today, Ice & Gold has no Google Ads link.
- Budget from Campaigns always sends `big: true`: CONFIRMED (`AH/metawrite.js:1260`). It applies to every caller of `/api/meta/write`, not only that screen.
- "Negatives only from Today > Leaks": WRONG, corrected. The Search terms page has its own "Searches to block" strip.

### Capability tables
- Meta scopes: the code checks `user_tasks` MANAGE or ADVERTISE plus `ads_management` when the token lists scopes (`AH/metawrite.js:131-148`). Granted scopes today: UNVERIFIED.
- Breakdowns only per ad: CONFIRMED (`/api/ad-breakdown`, table `ad_breakdown` in `AH/creative.js:31`).
- "No account spend limit read": WRONG, corrected. `AH/standing.js:94-100` reads `adtrust_dsl` live for the War Room.
- "No rejected status": partly WRONG, corrected. The word shows; the reason does not.
- Google reads: `search_term_view`, `asset_group`, `ad_group_ad`, `change_event`, `campaign`, `customer`, `campaign_search_term_insight` are the only resources queried in `google.js`; `googlewrite.js` adds `ad_group` and `ad_group_criterion`. So "no shopping_performance_view, no impression share, no conversion actions, no geo or device, no quality score, no recommendations": CONFIRMED. "No YouTube stats": WRONG, corrected.
- TikTok write tools `tiktok_status`, `tiktok_budget`, read `tiktok_read`: CONFIRMED (`AH/tiktokwrite.js:52, 73, 101`).

## Missed

Things in this area the first pass did not list. All from code unless marked.

1. **A second lost client feature.** The dead Creative browser's Share menu also had "Copy this view as a link": a frozen, read-only page of picked ad cards (`index.html:4564, 4777`, `POST /api/ad-share`, public reader at `index.html:4106`). The reader page still works for old links; nothing can make a new one.
2. **The data for "Live now" is already synced.** `meta_campaigns` (objective, status, budgets, bid_strategy, created_time) and `meta_adsets` (status, budget, optimization_goal, min_spend, start_time, end_time) hold every campaign and ad set, spent or not, refreshed every 6 hours (`AH/worker.js:382-398`), with a force route `POST /api/meta-structure-sync` that has no button. The Campaigns query reads these tables (`hub.js:906-907`) but only to name rows that spent. A "Live now" page is a query change, not a new Meta read. bid_strategy and objective are fetched and never shown.
3. **Three more readers of the live Meta state.** The client meeting screen (`profit/callscreen.js:815`), the nudge and undo helper (`profit/nudge.js:227`) and the War Room (`profit/desk.js:965`) all call `/api/meta/live`. Four pages each keep their own copy with their own cache time (60 seconds, 5 minutes, none).
4. **Ads > Launch is the closest thing to "what is live" today.** "Launched and scheduled" checks each launched card against Meta and says Live, Starts by itself, In review, In Meta off, Ended, Rejected by Meta (`profit/buyer.js:304-398`). It only knows cards that went out through Locus, so ads loaded by hand or by chat are missing. This belongs in the "Live now" design.
5. **Leak strips sit on five platform pages**, not just Meta Overview: Google Overview, Google Search terms ("Searches to block"), TikTok, Site and Email (`profit/leaks.js:11-15`, `v2.js:1013`). That is a sixth place the same leak shows (Today > Leaks is the full list).
6. **The account daily spend limit is read live** (`adtrust_dsl`, `AH/standing.js:94`) with hard-coded fallbacks per brand (`KNOWN_LIMITS`, `:32`). It only feeds the War Room check-in. Putting "limit $X, on $Y, headroom $Z" on Meta > Overview is small.
7. **Routes with no screen** (grep of `profit/` found no caller): `/api/insights` (daily insight rows per account, `AH/worker.js:10462`), `/api/meta-structure-sync`, `/api/activities/bulk-confirm`, `/api/google/probe`, `/api/google/ads-accounts`, `/api/google/match` (auto-match brands to Google accounts), `/api/google/enable-apis`. UNVERIFIED whether Agency settings builds some of these paths from parts.
8. **Client can add negative keywords and launch ads by API.** `brandguard.js` also allows a client `POST /api/leaks/apply` (a Google write) and `POST /api/launch/create`, although Launch is hidden from their menu. Same decision as the switches.
9. **The 50% budget guard is off for every caller of the screen route**, including Claude Code's meta_write, because `locusInput` forces `big: true` (`AH/metawrite.js:1260`). The memory note "jumps over 50% need {big:true}" no longer matches the code. UNVERIFIED whether the MCP adds its own check before calling.
10. **Search Console gaps that hide a tab for real brands.** From live data, Grunk and Bonk have Google Ads and GA4 linked but no Search Console, so Money > Search never shows for them and nobody is told.
11. **Veterinary Formula and Dental Fresh** (the two Synergy brands) have Meta accounts and GA4 in Locus, no Google Ads link, and were not covered. Veterinary Formula has Search Console.
12. **Highlight bug.** On Meta > Today the Overview switch is lit (`index.html:5885`) and the crumb says "Ads / Meta", so nothing on the page says "Today".
13. **Smoke list.** `AH/smoke.js:84` lists the Ads pages the nightly check opens. Any rename or new "Live now" page should be added there.
