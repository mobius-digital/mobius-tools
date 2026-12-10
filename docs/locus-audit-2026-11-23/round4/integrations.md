# Round 4: integrations. What Locus has, what is missing, what to connect next

Date: 2026-11-24. Read only. Nothing was changed in Locus, Meta, Shopify, Slack or anywhere else. The only file written is this one.

How to read the proof tags:
- **Code, today** = I grepped both workers today (`ah/` = `account-health/worker/src/`, `pw/` = `profit/worker/src/`).
- **Live, round 3** = read from Locus today by the round 3 files (`round3/platform-coverage.md`, `round3/tw-dependency.md`, `round3/amazon-datadive.md`). I did not re-run those reads.
- **11-23 audit** = `integrations.md` section 1b and 1c (live reads on Nov 23).
- **Not verified** = a guess, or a vendor fact nobody opened the docs for.

Screen names are the round 3 menu (`round3/round3.md:103-246`).

---

## The answer

1. **Locus is not short on integrations. It is short on three, and on finishing five it already has.** About 35 services are wired in (11-23 audit, `integrations.md:10`).
2. **The one that matters most is Shopify.** The code is built, the app is installed on 0 of 12 brands (live, round 3, `tw-dependency.md:14`). Every "drop Triple Whale" and every "top to bottom from Shopify" idea waits on it.
3. **Amazon needs no approval to start.** Triple Whale already carries Amazon ad spend and sales for Bonk, Dartee and Veterinary Formula. The Amazon page can be built now. Amazon's own two APIs are weeks of approval and only worth it later.
4. **TikTok Ads is the only platform where Locus has code and no access.** It waits on TikTok approving the developer app, then Cole signs in once.
5. **Truly missing, never built:** Amazon Ads API, Amazon Selling Partner API, Google Merchant Center, Attentive, Pinterest Ads, review apps, Data Dive.
6. **Built but switched on for almost nobody:** post purchase survey (0 brands), Clarity (3 of 11), Search Console (6 of 11), Google Ads direct (5 of 11), Klaviyo key (7 of 11).
7. **Fireflies is connected and working.** Locus only uses the raw transcript. Talk time, Fireflies' own summary and chapters are free and unused.
8. **Honest judgement:** do not add new platforms before Shopify is on stores. A new integration with 0 brands connected is how the survey, TikTok and Shopify code ended up unused.

---

## The list

Priority: **1** = do now, the mocks depend on it. **2** = next, real value, small. **3** = later or only if a client asks.

### Priority 1

**Shopify** : PARTLY (code built, 0 stores connected)
- Unlocks: Business > This month, Sales, Customers for brands with no Triple Whale (VetriPaws, Dental Fresh, SpeedIn). Customers > LTV on full order history with real receipts. Sales > Inventory. Calendar > Offers (catches a discount that ends on the wrong date). Home "today so far" by the hour. Full funnel > Path to purchase, 30 days, last click.
- To connect, fastest path: a custom app made inside each store's own admin. No Shopify review, no approval for old orders. Client on a call, about an hour a store (time is a guess, `tw-dependency.md:167`).
- To connect, other path: wait for Shopify's reviewer on the public "Mobius Digital" app, submitted Nov 15. Then each client clicks an install link.
- Before any client approves: add `read_all_orders` (Shopify must approve it for a public app), `read_inventory`, `read_returns`. Adding a scope later makes every store approve again.
- Then a build: pull Shopify orders into the tables Locus already reads. Medium to large.
- Also needed: a store address field per brand. Today the install link is built from the Triple Whale shop, so the 3 brands with no Triple Whale cannot even be sent a link.
- Proof: scopes today are `read_orders,read_customers,read_products,read_reports,write_products,write_discounts` and only compliance webhooks exist (code, today, `profit/shopify.app.toml:33-52`). Admin API calls at `pw/worker.js:261`, `pw/shopifyapp.js:45`, `ah/shopifywrite.js:27` (code, today). 0 installs (live, round 3). Review status since Nov 15: NOT VERIFIED.

**Triple Whale** : HAVE on 8 of 11 brands
- Unlocks today: every store number and every sale per ad, on every screen.
- Missing on: VetriPaws, Dental Fresh, SpeedIn. Those brands show blank money pages and a false "0 sales" in Meta > Suggestions (live, round 3, `tw-dependency.md:88-91`).
- To connect: the client invites Mobius to their Triple Whale, or the client buys Triple Whale (paid plan, their cost). Whether VetriPaws and Dental Fresh have one at all: NOT VERIFIED.
- One fix with no connection at all: stop printing 0 sales when there is no Triple Whale. Small.
- Proof: `ah/worker.js:1568`, `ah/stratdata.js:17` (code, today).

**Amazon through Triple Whale** : PARTLY (data is there, Locus reads one row)
- Unlocks: Ads > Amazon (Overview, Products, Campaigns) for Bonk now. Spend, ad sales, ACOS, by campaign and product.
- To connect: nothing. Bonk's Amazon Ads is already linked inside Triple Whale (round 3 measured $1,684 spend, $6,904 ad sales, 30 days, `amazon-datadive.md:96`). Build only.
- Next step up: the brand connects Seller Central inside Triple Whale (client clicks Connect). Adds sessions and conversion per product. Risk of counting Bonk's orders twice: NOT VERIFIED.
- Proof: Locus reads `amazonAds` and `amazonAdsConversionValue` from Triple Whale at `pw/hub.js:1091`, `:1101` (code, today). No call to any Amazon API anywhere in either worker (code, today, grep for advertising-api, sellingpartner, sp-api: 0 hits).

**Google Ads** : HAVE on 5 of 11 (Bonk, Dartee, Grunk, Lucky, Party Patch)
- Unlocks: Ads > Google (Overview, Live now, Top ads, Search terms, Changes made). Also Google spend without Triple Whale.
- Missing on: Ice & Gold, Yak, VetriPaws, Dental Fresh, Veterinary Formula, SpeedIn (live, round 3). Some of those do not run Google ads, so check first.
- To connect: the client accepts a manager link from the Mobius Google Ads manager account, or gives the 10 digit account ID. No app review. It is on the client connect link already.
- Proof: `ah/google.js:65` (code, today).

**Meta** : HAVE on 11 brands
- Unlocks: everything under Ads > Meta.
- Gaps: Dental Fresh and Veterinary Formula are view only, so Locus cannot change anything there. The Golf Sock token is refused (11-23 audit, `integrations.md:38`).
- To connect: the client gives the Mobius business partner access with "Manage campaigns". No review.
- Proof: `ah/worker.js:109`, `ah/metawrite.js:37` (code, today).

**Klaviyo** : HAVE on 7 of 11
- Unlocks: Email & SMS (Snapshot, Campaigns, Flows, List Growth). Email revenue without Triple Whale.
- Missing on: Dental Fresh, Veterinary Formula, SpeedIn (11-23 audit). Ice & Gold uses Attentive.
- To connect: an API key from the client, pasted in Brand settings > Integrations. No review.
- Proof: `ah/klaviyo.js:15`, `ah/klaviyowrite.js:88` (code, today).

### Priority 2

**Fireflies (meeting notes)** : HAVE, half used
- Unlocks today: Clients > Meetings. Transcript in, decisions and tasks out, Cole confirms.
- Free and unused: talk time per speaker, Fireflies' own summary the minute a call ends, chapters with jump links, audio and video links (`round2/int-work.md` section 4). Small each.
- Two housekeeping items: Fireflies has no card on the Integrations page, so nobody sees if it breaks (11-23 audit). Fireflies says its old webhook style is being retired and nobody has checked which one is set up (NOT VERIFIED, `round2/int-work.md:22`).
- To connect: already done. One agency API key (paid Fireflies plan, already paid).
- Proof: `ah/meetings.js:50`, query at `:99` pulls sentences only, webhook at `:293` (code, today).

**TikTok Ads** : MISSING in practice (code written, never run)
- Unlocks: Ads > TikTok as a real page (campaigns, ads, video watch numbers) in place of "totals only". Later: Spark ads from creator posts on Creators.
- To connect: (1) TikTok approves the Mobius developer app. Repo notes say it was submitted Oct 8 (`account-health/CLAUDE.md`, 2026-10-08 section). Live says no app is set (live, round 3). Where the review stands: NOT VERIFIED. (2) Set the app id and secret on the worker. (3) Cole signs in once and ticks the ad accounts. One sign in covers every brand.
- Honest size of the prize: only Grunk spent on TikTok last week, $317 (live, round 3). Chase the approval, it costs Cole minutes. Do not build more until a brand spends real money there.
- Proof: `ah/tiktok.js:6-10`, `ah/tiktokwrite.js:129` (code, today).

**Google Merchant Center** : MISSING
- Unlocks: a "Shopping feed" block on Ads > Google (products approved, limited, disapproved, top reasons) and a Money leaks row when a best seller is disapproved. This is the one Google problem where a client loses sales and nobody at Mobius would see it.
- To connect: each client adds the Mobius Google account as a user in their Merchant Center. Mobius adds one permission to its Google service account. No app review. Then a medium build.
- Proof: no Merchant API call in either worker (code, today, grep for merchantapi, shoppingcontent: 0 hits). API facts are from `round2/int-work.md:50-56`, vendor docs not re-opened today.

**Google Search Console** : HAVE on 6 of 11
- Unlocks: Website > SEO. Branded against non-branded search.
- Missing on: Bonk, Grunk, Dental Fresh, SpeedIn, VetriPaws (11-23 audit).
- To connect: the client adds the Mobius Google account as a user on their Search Console property. No review.
- Proof: `ah/google.js:61` (code, today).

**GA4** : HAVE on all 11
- Unlocks: Website > Pages, Full funnel > Website steps. Nothing to do.
- Proof: `ah/google.js:119` (code, today). Coverage from the 11-23 audit.

**Microsoft Clarity** : HAVE on 3 of 11 (Lucky, Grunk, VetriPaws)
- Unlocks: Website behaviour (rage clicks, scroll depth, dead clicks per page). Recordings stay a link out, Clarity has no API for them.
- To connect: a project token per brand, pasted by Cole or the client. Free tool. Ice & Gold, Veterinary Formula and Yak already invited Mobius and wait on the token (11-23 audit).
- Proof: `ah/clarity.js:4` (code, today).

**Post purchase survey (Fairing or KnoCommerce)** : PARTLY (code built, 0 brands, never run on a real key)
- Unlocks: Customers survey card: "how did you hear about us" beside what Triple Whale credited. Matters more for a brand with no Triple Whale, because it is the only check on Meta's own count.
- To connect: the brand must have Fairing or KnoCommerce installed on its store (paid plan, the brand's cost; prices NOT VERIFIED), then paste a key in Brand settings > Integrations.
- Which brands already run a survey app: NOT VERIFIED. Ask before designing the card into a mock.
- Proof: `ah/survey.js:1-22` (code, today). Off on every brand (11-23 audit, `integrations.md:89`).

### Priority 3

**Amazon Ads API** : MISSING
- Unlocks: Ads > Amazon for a brand with no Triple Whale, plus search terms and the ability to change bids and budgets from Locus.
- Approval steps: Mobius applies once to Amazon as an agency or tool provider, tied to a Login with Amazon profile. Amazon approves. Then each client signs in and grants its ad account. No seller account needed.
- Timing: about 2 to 3 business days for a direct advertiser, several weeks for an agency or tool (third party guide, not Amazon's own page: NOT VERIFIED, `amazon-datadive.md:135`). Then a large build.
- Why later: Triple Whale already has the same read numbers.

**Amazon Selling Partner API (SP-API)** : MISSING
- Unlocks: greyed tiles on Ads > Amazon: sessions and conversion per product, shopper search share, repeat purchase. Customers "Amazon buyers".
- Approval steps, realistic path: the brand's main Seller Central user registers a private app inside the brand's own account and hands Mobius the keys. No app store listing. Mobius cannot register one itself because it has no seller account. Search reports also need the brand in Amazon Brand Registry.
- Approval steps, public app: listing in Amazon's app store, business checks, security review. Weeks. Only worth it with many Amazon clients.
- Cost: Amazon announced a yearly developer fee in late 2025 and cancelled it. No fee today (`amazon-datadive.md:128`).
- Timing for the private app: NOT VERIFIED. Large build either way.

**Data Dive** : MISSING (Mobius pays $39 a month Starter, which has no API)
- Unlocks: keyword rank over time on Ads > Amazon.
- To connect: move to the Standard plan, $149 a month. Only when Lucky starts on Amazon, since Starter holds one account.

**Attentive** : MISSING (and mostly cannot be had)
- Unlocks: Email & SMS for Ice & Gold, today blank.
- To connect: Attentive's API has no reporting (`round2/int-work.md` section 9, vendor docs not re-opened today). The real fix is a setting: turn on link tracking in Attentive so orders carry `utm_source=attentive`. Client does it, 5 minutes.
- Proof: no Attentive API call in either worker, only a help link at `ah/integrations.js:239` (code, today).

**Pinterest Ads** : MISSING
- Unlocks: a Pinterest row with detail on Ads > All platforms. Today one spend number through Triple Whale (`pw/hub.js:1090`, `:1100`, code, today). Only Veterinary Formula spends there, $677 last week (live, round 3). Do not build.

**Review apps (Okendo, Judge.me, Yotpo, Loox)** : MISSING
- Unlocks: customer words on Brand profile and in briefs. Which app each brand uses: NOT VERIFIED. No call in code (11-23 audit).

**Work tools** : HAVE, all of them
- Slack (`ah/worker.js:5985`), Asana (`ah/asana-brand.js:32`), Frame.io (`ah/frame.js:14`), Discord (`pw/discord.js:27`, `ah/trybe.js:307`), Stripe, Calendly, Google Drive, Gmail send, Google Calendar, Atria, Canva, Trybe, TikTok and YouTube posting. All code, today, except Trybe, Atria, Canva (11-23 audit).
- These feed Production, Creators, Requests, Clients > New clients, Reports. No new connection needed.
- Only gap worth naming: Frame can push comments and "client opened the link" to Locus by webhook. Locus polls hourly and reads no comments (`round2/int-work.md:16`). Small to medium, later.

---

## What it takes to drop Triple Whale

Short version: Triple Whale does two jobs. The pixel (which ad got the sale) and being Locus's only door into the store. The second job is Shopify's own data.

| Number | Comes from instead | Have it? |
|---|---|---|
| Sales, orders, new against returning, LTV, products, cost | Shopify | Partly. Code yes, 0 stores |
| Meta spend and delivery | Meta | Have |
| Google spend | Google Ads direct | Have on 5 of 11 |
| TikTok spend | TikTok Ads | Missing until the app is approved |
| Amazon ad spend | Amazon Ads API | Missing, weeks |
| Amazon sales | Amazon SP-API, or Shopify where a sync app copies orders in (Bonk) | Missing |
| Email revenue | Klaviyo direct | Have on 7 of 11 |
| SMS revenue, Ice & Gold | Attentive link tracking + Shopify order source | Missing |
| Sale per ad, last click | Shopify order's last visit (our Meta links already carry the ad id) | Not built, not tested on a real store |
| "How did you hear about us" | Fairing or KnoCommerce | Code yes, 0 brands |
| First click, multi touch, across devices | Nothing. Only a pixel gives this | Stays Triple Whale |

Honest judgement: do not drop Triple Whale where the client pays for it. Build the Shopify path so a brand without it still gets a full Locus. The table is from `round3/tw-dependency.md` sections 6 and 8; the Shopify last click idea was read from Shopify's docs only and never run on a store.

---

## What to do, in order

1. Find out where Shopify's Nov 15 review stands. If stuck, pick two stores for the custom app path (VetriPaws first, it has no Triple Whale).
2. Lock the Shopify scope list before any client approves.
3. Build Ads > Amazon from Triple Whale for Bonk.
4. Chase TikTok's app review. Minutes of Cole's time.
5. Send the connect link to fill the gaps that are one client click each: Google Ads, Search Console, Klaviyo key, Clarity token, Attentive link tracking.
6. Ask each client: do you run Fairing, KnoCommerce or any survey app, and are you on Google Shopping (Merchant Center).
7. Put Fireflies, Calendly, Trybe and the Discord bot on the Integrations page so a break is visible.

---

## Not verified

- Whether Shopify has answered the Nov 15 submission.
- Where TikTok's developer app review stands. Repo notes say submitted Oct 8, live says no app.
- Amazon Ads API approval time for an agency (third party guide only). SP-API private app timing.
- Whether Seller Central inside Triple Whale double counts Bonk's orders.
- Whether VetriPaws and Dental Fresh have any Triple Whale account.
- Fairing and KnoCommerce pricing, and which brands have a survey or review app.
- Which Fireflies webhook version is set up.
- Merchant Center, Attentive and TikTok API facts come from round 2 notes; vendor docs were not re-opened today.
- Per brand coverage counts (Klaviyo 7, Clarity 3, Search Console 6, GA4 11, Google Ads 5) come from the Nov 23 and round 3 live reads. I did not re-read Locus live today.
- Whether brands missing Google Ads direct actually run Google ads.
- No screen was opened in a browser.
