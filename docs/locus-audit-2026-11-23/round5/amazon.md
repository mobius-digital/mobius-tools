# Round 5: Amazon. Can we connect, to what, and what first

Written 2026-11-24. Read only. Nothing was sent, posted or changed anywhere. The only file written is this one.

Cole asked: "Does Amazon have an API we can connect to? Data Dive, can we connect to that? Do we even have an Amazon part on the side?"

Proof tags: **Verified (source)** = I opened that page today. **Round 3 / Round 4** = taken from `round3/amazon-datadive.md` or `round4/integrations.md`, not re-run today. **Not verified** = a guess or a third party claim.

---

## The answers

| Question | Answer |
|---|---|
| Does Amazon have an API? | **Yes, two.** The Amazon Ads API (ad campaigns) and the Selling Partner API (the store: orders, visits, conversion, search terms, stock). Both are free to use. |
| Can Mobius connect to the Ads API? | **Yes.** Mobius applies once as a partner, Amazon approves, each client signs in once. Slow: weeks. |
| Can Mobius connect to the Selling Partner API? | **Yes, but not on our own.** The client's main Seller Central user has to register a small private app in their account and give us the keys. Mobius has no seller account, so it cannot do this itself. |
| Can we connect to Data Dive? | **Not on the plan we pay for.** Starter ($39) has no API. Standard ($149 a month) has it, plus a Claude connector. |
| Do we have an Amazon part on the side? | **In the mock, yes. In live Locus, no.** The mock has Amazon in the left menu under Ads, after Meta and Google, with Overview, Products and Campaigns tabs (`scratchpad/prev/Amazon.png`, `mocks/project/Amazon.dc.html`). Live Locus has no Amazon page, only an Amazon block on the call screen and an Amazon row in reports (Round 3). |
| What first? | **Build the mocked page from Triple Whale. Then ask Bonk to connect Seller Central inside Triple Whale.** Neither needs Amazon to approve anything. |

---

## What the Amazon page has today (the mock)

All of it comes from Triple Whale, no Amazon connection (Round 3 measured these, Oct 25 to Nov 23, Bonk):

- Amazon sales $18,413 (38% of all sales), 383 orders. These are Shopify copies of Amazon orders.
- Amazon ad spend $1,684, ad sales $6,904, 48 campaigns, by campaign and by product. This is Amazon's own count, passed through Triple Whale.
- Products, campaigns, "is Amazon growing without ads", Hamza's weekly plan.

The mock's bottom row is honest about what is missing: **Amazon's own ad data, visits and conversion, keyword rank, Amazon fees.** The three connections below are how each grey tile gets filled.

---

## 1. Amazon Ads API

**Yes.** Verified (https://advertising.amazon.com/about-api).

**What Amazon says**
- Access "requires an application and approval process". Verified.
- Two ways to apply: **Partner** (a business that builds software to run ads for others, applies through the Amazon Ads Partner Network) or **Direct advertiser** (runs its own ads). Mobius is a Partner. Verified.
- A client who uses someone else's tool does not apply. They only sign in and grant access. Verified.
- No fee for using the API. Verified.
- It covers sponsored ads, display, video, reporting, Amazon Marketing Stream, and changing bids and budgets. Verified.

**Steps**
1. Cole: make a "Login with Amazon" security profile at developer.amazon.com. Needs a privacy policy link. Locus already has one for the Shopify and Google reviews. About 20 minutes. Not verified (third party guide, unified.to, updated Oct 8 2026).
2. Cole: in the Amazon Ads Partner Network, ask for Advertising API access and fill the form (what Locus is, how client data is kept). About 30 minutes. Not verified (same guide).
3. Amazon reviews. **About 2 to 3 business days for a direct advertiser, several weeks for an agency or tool.** Not verified (same guide). Amazon's own onboarding guide says the whole thing, build included, runs 2 to 4 months (from a search summary; I could not open the PDF's text today).
4. Claude: build the sign in, the report pulls and the tables. Large build, 1 to 2 weeks. Guess.
5. The client (or whoever holds the ad account login, likely Hamza for Bonk): signs in once and ticks the ad account. 5 minutes.

**Who:** Cole applies. Claude builds. Hamza or the client clicks once per brand.

**What the page gains over Triple Whale**
- **Search terms**: the words shoppers typed before clicking an ad. This is the report Hamza uses to cut waste by hand. Round 3 did not check whether Triple Whale carries it.
- **Keyword and target level** spend, not only campaign and product.
- **Change things from Locus**: pause a campaign, move a budget, with the same Change Log and undo as Meta.
- **Works for a brand with no Triple Whale.** Cole's note on the mocks (11-24): Triple Whale should not be a hard requirement.
- Fresher numbers, straight from Amazon.
- What it does **not** add: the main spend, ad sales and ACOS tiles. Triple Whale already has those.

**Judgement:** apply now because the form is free and the clock is slow. Do not build until there is a brand without Triple Whale on Amazon, or Hamza wants to make changes from Locus.

---

## 2. Selling Partner API (private app, authorised by the seller)

**Yes, through the client.** Verified (https://developer-docs.amazon/sp-api/docs/sp-api-registration-overview , https://developer-docs.amazon/sp-api/docs/register-as-a-private-developer , https://developer-docs.amazon/sp-api/docs/self-authorization).

**What Amazon says**
- A **private app** is "available only to your organization and self-authorized". No app store listing. Verified.
- A **public app** is authorised by other sellers and must be listed in Amazon's app store. That is the heavy route (business checks, security review). Verified.
- To register you need a **professional** selling account, and the **primary account user** must do it. Verified.
- The form asks for contact details, the roles wanted, the use case (under 500 words, written fresh) and answers to security questions. Verified.
- Amazon opens a case and replies by email. If Amazon asks a question, it must be answered **within 5 days** or the case closes. Verified. Amazon gives **no review time**. Not verified: my guess is a few days to two weeks for roles without buyer personal data.

**Steps**
1. Claude: write the use case text and the security answers so the client only pastes. 1 hour.
2. The client's primary Seller Central user (for Bonk, likely Floyd; who the primary user is was not checked): Seller Central > Apps and Services > Develop Apps > register as a private developer. Tick the roles: **Brand Analytics**, **Inventory and Order Tracking**, **Amazon Fulfillment**, **Finance and Accounting**, **Product Listing**. None of these is a restricted role. About 20 minutes with our text. Verified (roles page: https://developer-docs.amazon/sp-api/docs/roles-in-the-selling-partner-api).
3. Amazon approves the developer profile. Days, not stated by Amazon.
4. Same user: add an app, press **Authorize app**, copy the refresh token, the client ID and the client secret, and send them to Cole safely. 10 minutes. Verified (self-authorization page).
5. Cole: paste the three values into the brand's Integrations screen.
6. Claude: build the report pulls. Reports are asked for, then picked up later, so it is a nightly job. Large build, about 2 weeks. Guess.

**Skip the restricted roles.** The line by line order list with buyer details needs a restricted role and a personal data justification (verified, roles page). Locus does not need it: the Sales and Traffic report already gives sales and units per product per day, and Bonk's orders already reach Locus through Shopify.

**What it returns** (verified, https://developer-docs.amazon/sp-api/docs/report-type-values-analytics)

| Data | Report | Needs |
|---|---|---|
| Sales, units, refunds per product per day | Sales and Traffic | Brand Analytics role |
| **Sessions, page views, conversion (unit session %), buy box %** per product per day | Sales and Traffic | Brand Analytics role |
| **What shoppers search**: top clicked products per search term, click share, conversion share | Amazon Search Terms | Brand Registry |
| **Bonk's own search funnel**: impressions, clicks, cart adds, purchases per search term | Search Query Performance (week, month, quarter) | Brand Registry |
| Bought together | Market Basket | Brand Registry |
| **Repeat buyers**: unique customers, repeat %, repeat revenue | Repeat Purchase | Brand Registry |
| Stock at Amazon | Inventory and Order Tracking, Amazon Fulfillment roles | named on the roles page; I did not open the inventory report page |
| Amazon fees and payouts | Finance and Accounting role | same |

**Cost:** none today. Amazon announced a $1,400 yearly fee for third party developers in late 2025 and dropped it on May 14 2026 ("will not move forward ... at this time"). Sellers using the API for their own business were exempt even in the original plan. Not verified by me on Amazon's page (it returned 404 today); source is https://ppc.land/amazon-drops-sp-api-fees-after-developer-pushback .

**One risk to say out loud.** A private app is meant for the seller's own organisation. Mobius holding Bonk's keys as their agency is common practice, but I found no Amazon page that says an agency may. Not verified. Keep it clean: the app stays in the client's name, the client can pull our access in one click, and Locus only reads.

**What the page gains over Triple Whale**
- Fills the grey tile **"Visits and conversion"**: sessions and conversion per product, so "is it a traffic problem or a listing problem" has an answer.
- Fills **"Amazon fees"**: real profit on Amazon, not only sales.
- New: **search share** (are we winning "golf hat"), **repeat buyers on Amazon**, **stock and days of cover**.
- Sales straight from Amazon, so a brand does not need a sync app or Triple Whale.

**The shortcut that should come first.** Triple Whale can connect Seller Central itself (the client clicks Connect inside Triple Whale). That gives sessions, conversion and estimated fees with no Amazon form and a small Locus build. Round 3 found the Triple Whale table exists and is empty for Bonk. Open risk: Bonk's Amazon orders already arrive through Shopify, so they could be counted twice. Not verified. Test on one week first. Search share, repeat purchase and stock still need the Selling Partner API.

---

## 3. Data Dive

**Has an API: yes. On our plan: no.** Verified (https://datadive.tools/pricing , https://datadive.tools/data-dive-api/).

| | Starter (ours) | Standard | Enterprise |
|---|---|---|---|
| Monthly | $39 | **$149** | $490 |
| Paid yearly, per month | $32 | $124 | $408 |
| Tracked keywords | 25 | 1,000 | 12,000 |
| Seats | 1 | 10 | 100,000 |
| Seller Central accounts | 1 | up to 10 | up to 200 |
| Data Dive API | no | **yes** | yes |

All verified on the pricing page today. So the API costs **$110 a month more** than now ($85 more if paid yearly).

**What the API gives**
- Data Dive's own page: "niche data, keyword lists, competitor metrics, and rank history". Verified.
- A third party review (revenuegeeks.com, July 2026) counts 21 endpoints and 6 alert webhooks (wasted spend, indexing problems, competitor promotions, price drops), plus listing scores and seller catalogs. Keys are made at 2.datadive.tools/api-key. Not verified: Data Dive's developer docs and help page both returned 403 to me, so I have not seen the endpoint list myself.
- No sales and no ad spend. Not verified, but no source says it has them.
- A Claude connector (`@datadive-tools/mcp`) runs on the same API key, Standard and up (Round 3, from Data Dive's own email).

**Steps**
1. Cole: ask Hamza if he uses Data Dive at all, on which products. Round 3 found no Slack message that names it. One message.
2. If yes: Cole upgrades to Standard in Data Dive billing. 5 minutes.
3. Hamza or Cole: make an API key, paste it in Locus.
4. Claude: pull rank history nightly, show it on the page, add the alerts to Money leaks. Small build, 2 to 3 days. Guess.

**What the page gains:** fills the grey tile **"Keyword rank"**. Where each hat ranks for each tracked keyword, day by day, next to ad spend on that keyword. Plus Data Dive's wasted spend alerts. That is all. It is a research tool, not a numbers feed.

**Judgement:** only worth $149 if Hamza uses it weekly. If he does not, the question is whether to keep paying $39.

---

## Who does what

| Person | Job | Time |
|---|---|---|
| **Cole** | Ask Hamza the Data Dive question. Ask Bonk to connect Seller Central in Triple Whale. File the Amazon Ads partner application. Later, ask Bonk's owner for the private app. | About 1 hour in total |
| **Hamza** | Say what he uses Data Dive for and which Amazon numbers he needs daily. Sign in once to grant the ad account. Use the page and say what is wrong. | 30 minutes |
| **The client (Bonk first)** | Click Connect for Seller Central in Triple Whale (5 minutes). Later: register the private app with our text and send three keys (30 minutes, primary user only). | 35 minutes |
| **Claude** | Build each step in Locus. | Below |

## What to do first

| Order | What | Needs from outside | Wait | Build |
|---|---|---|---|---|
| **1** | Build the mocked Amazon page from Triple Whale | Nothing | None | Small to medium |
| **2** | Bonk connects Seller Central inside Triple Whale. Test one week for double counting. Fills visits, conversion, fees | One client click | Same day | Small |
| **3** | File the Amazon Ads partner application now, build nothing yet | Cole, 1 hour | Weeks (not verified) | None until needed |
| **4** | Data Dive Standard, only if Hamza says he uses it | $110 a month more | None | Small |
| **5** | Selling Partner private app for Bonk: search share, repeat buyers, stock | Client's primary user + Amazon's review | Days to 2 weeks (guess) | Large |
| **6** | Build on the Amazon Ads API: search terms, changes from Locus | Step 3 approved | | Large |

Why this order: steps 1 and 2 fill three of the four grey tiles with no Amazon approval and no new cost. Step 3 is filed early only because Amazon is slow and the form is free. Steps 5 and 6 are large builds for one brand today, so they wait until a second brand sells on Amazon or a brand without Triple Whale needs the page.

---

## Not verified

- Amazon Ads API review time for an agency (third party guide only). Amazon's onboarding PDF could not be read as text today.
- Selling Partner private app review time. Amazon states none.
- Whether Amazon allows a client's private app keys to be held by its agency.
- The current fee status on Amazon's own page (404 today). Source is a trade article from May 14 2026.
- Data Dive's endpoint list, rate limits and whether any sales or ad data is in the API (docs returned 403).
- Whether Hamza uses Data Dive, and whose Seller Central is linked to it.
- Who Bonk's primary Seller Central user is, and whether Bonk is in Brand Registry (needed for the search and repeat buyer reports).
- Whether Seller Central inside Triple Whale double counts Bonk's Shopify-copied orders.
- Whether Triple Whale already carries Amazon ad search terms.
- The stock and fees reports: named from the roles page, report pages not opened.
- All build times and people times are estimates.
- Live Locus was not opened today. "No Amazon page in live Locus" is from Round 3.

## Sources opened today

- https://advertising.amazon.com/about-api
- https://developer-docs.amazon/sp-api/docs/sp-api-registration-overview
- https://developer-docs.amazon/sp-api/docs/register-as-a-private-developer
- https://developer-docs.amazon/sp-api/docs/self-authorization
- https://developer-docs.amazon/sp-api/docs/roles-in-the-selling-partner-api
- https://developer-docs.amazon/sp-api/docs/report-type-values-analytics
- https://datadive.tools/pricing
- https://datadive.tools/data-dive-api/
- https://revenuegeeks.com/software/datadive/api (third party)
- https://unified.to/blog/how_to_get_your_amazon_ads_api_key (third party)
- https://ppc.land/amazon-drops-sp-api-fees-after-developer-pushback (third party)
- Could not open: developer.datadive.tools (403), support.datadive.tools API article (403), developer.amazonservices.com/spp-announcement (404), Amazon Ads onboarding PDF (no readable text)
