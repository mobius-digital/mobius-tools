# Round 2: everything public about WelLTV (Well Copy)

Date: 2026-11-23. Read-only research. Nothing in Locus or the repo code was changed.
This adds to `docs/locus-audit-2026-11-23/welltv.md` (round 1). It does not repeat the round 1 menu tree or the Locus gap table. Where round 1 said UNVERIFIED and I now have proof, I say so.

## 0) What was checked, and what was not

Read in full (raw HTML pulled, text and every image opened):

| # | Source | URL | Date |
|---|---|---|---|
| A | Launch article | https://www.inboxnewsletter.com/p/introducing-welltv | 2026-07-10 |
| B | Newsletter: subscription churn | https://www.inboxnewsletter.com/p/when-your-subscribers-actually-cancel-their-subscription-and-what-to-send | 2026-07-29 |
| C | Newsletter: clothing vs CPG | https://www.inboxnewsletter.com/p/clothing-vs-cpg-repeat-purchase-data | 2026-08-05 |
| D | Shopify App Store listing + its 4 images | https://apps.shopify.com/welltv | launched 2026-06-18 |
| E | WelLTV privacy policy | https://well-iq-gw-9u9wu5jd.uc.gateway.dev/privacy | updated 2026-06-12 |
| F | The app's own sign-in page | https://welltv.net/sign-in | live today |
| G | X post, days until churn (read through the fxtwitter mirror) | https://x.com/maxwellcopy/status/2107167736421826892 | 2026-10-05 |
| H | X post, how the agency runs (same mirror) | https://x.com/maxwellcopy/status/2085140040481640514 | 2026-08-05 |
| I | Well Copy site | https://www.wellcopy.net | live today |

How wide the newsletter search was: I downloaded archive pages 1 to 7 of https://www.inboxnewsletter.com/archive (84 posts, the newest ones, which covers the launch date and everything after it) and searched every post body for "welltv" in any spelling. Only A, B and C mention it. The archive has 34 pages. Pages 8 to 34 are older than the launch and were not read.

Not found or blocked. Say this plainly to Cole:
- LinkedIn: blocked (HTTP 999). One search snippet says a profile (Aliza Mansoor, https://ae.linkedin.com/in/aliza-mansoor-email-marketing) carries the line "launched our WelLTV retention analytics platform exclusive to clients". I could not open the page, so this is UNVERIFIED.
- YouTube, podcasts, Reddit, press: four searches, nothing about WelLTV. That is "not found", not "does not exist".
- X search mirrors: nitter.net is shut down (legal notice on its home page), xcancel returned 451. Only single posts could be read (G, H). The full X timeline is being read in the logged-in browser by another session.
- wellcopy.net does not mention WelLTV anywhere. /welltv is a 404. welltv.com is an unrelated near-empty page. welltv.io, .app, .ai do not resolve.
- No demo video anywhere public.

Images are saved for this session only at `C:\Users\wetzl\AppData\Local\Temp\claude\9f48e8c06c8fed48\6ec84a89-d826-4016-a7bf-a7d364380b32\scratchpad\wl\img\` (i1 to i9 from the newsletter, s1 to s4 from Shopify, t1 and t2 from X). That folder can be wiped. If Cole wants to keep them, copy them into the repo.

---

## 1) New facts round 1 did not have

1. **The Subscriptions group is real and one page of it is now public.** Eyebrow "SUBSCRIPTIONS", page "Days Until Churn" (sources B and G). Round 1 had this as a guess.
2. **The full Time Between Orders page is visible** (Shopify image 3 at full size), with every filter chip and tile name. Round 1 only had the headline.
3. **The full Repurchase Rate page is visible** (Shopify image 4), including a "DATA STILL MATURING" zone on the chart and a best and worst cohort strip.
4. **The Cohort LTV grid columns are readable** (Shopify image 2).
5. **How clients get in:** a separate web app at welltv.net, invite only, the account manager sends the link (source F). Round 1 did not know there was a separate site.
6. **What it is built on:** Google BigQuery, Cloud Run, Pub/Sub (source E), a Next.js front end with Clerk sign-in (source F page code). Internal project name looks like "well-iq" (from the privacy policy address; this reading is a guess).
7. **It reads Shopify sessions too**, "to relate sessions and conversion rate to revenue" (source E). No screenshot shows a page that uses it yet.
8. **Max uses the tool as a content and sales machine**, not only a client tool. Three newsletter issues and two X posts are built from its charts, and each ends in "book a call ... if you want an audit with it" (B, C).
9. **The first thing a new client gets is a finding from the tool**, posted in Slack by the senior account manager (image in A, quoted in section 4).
10. **They spell their own product three ways**: "WelLTV" (article title, sign-in page, privacy policy), "WellTV" (captions in A, posts B and G, their own staff in Slack), "Welltv" (the logo, the Shopify listing). See section 7.

---

## 2) Every page, tab, metric and label seen, exact wording

Wording is copied from the screenshots. "..." means the text is cut off in the image.

### 2.1 Rail (unchanged from round 1, plus one group)

Pinned / AGENCY: Portfolio / ASK: Well/AI [AI] / RETENTION: Snapshot, Cohort LTV, Cohort Breakdown, Repurchase Rate, Repurchase Breakdown, Time Between Orders / EMAIL & SMS: Snapshot, Campaigns, Subject Lines, Flows, Retention, List Growth / **SUBSCRIPTIONS: Days Until Churn** (new, eyebrow seen in B and G; the other pages in this group are still not public).
Source: image 3 and 4 in A; B.

Sign-in page meta description, their own one-line summary of the product: "Retention, subscription, and email analytics" (F).

### 2.2 Retention > Snapshot (A image 3, D image 1)

- Eyebrow "RETENTION", title "Snapshot", purpose line "Repeat-customer revenue, retention, and the LTV levers."
- Filter bar, three boxes with a small caps label over each: "TIME PERIOD" (Last 12 months) "VS" "TIME COMPARISON" (Previous period) "COMPARED RANGE" (05/11/2024 – 05/31/2025). Toggle "COLORIZE" on the right.
- Six cards, each with a "SHOPIFY" chip top right, big number, change chip, "vs" old value, sparkline:
  1. "REPEAT CUSTOMERS" 2,730, ▲ 19.74%, vs 2,280
  2. "REPEAT CUSTOMER NET SALES" $823,579, ▲ 51.62%, vs $543,184
  3. "AOV (NET)" $64.90, ▲ 12.8%, vs $57.54
  4. "REPEAT CUSTOMER AOV" $69.23, ▲ 10.04%, vs $62.91
  5. "REPEAT CUSTOMERS %" 41.4%, ▲ 3.94pp, vs 37.4%
  6. "REPEAT NET SALES %" 72.7%, ▲ 6.14pp, vs 66.5%
- Detail worth copying: money and counts change in "%", shares change in "pp" (percentage points). They never write "+6% " on a percent.
- Card "Revenue mix", tag "REPEAT VS NEW", opens with the sentence "72.7% of revenue comes from repeat customers — this is a retention-led period."
- Marketing headline for this page on the Shopify listing: "Retention & lifetime value, at a glance" / "Repeat-customer revenue, repeat rates, and LTV in one view."

### 2.3 Retention > Cohort LTV (D image 2)

- Listing headline "Lifetime value by signup cohort" / "Net sales per customer, by month since first order."
- Table title "Accumulated net sales per customer". Colour scale key top right: "$88" to "$140".
- Columns: "COHORT", "NEW", "R-%", "TREND" (a sparkline per row), "FIRST ORDER", then under the band "MONTHS SINCE FIRST ORDER": "M0", "M1", "M2" ... "M7" and on.
- Rows are months ("Jun 25" ... "Jun 26"), last row "Average".
- Guess: "R-%" is the repeat rate of that cohort. The image does not define it. This is the one label in the app I could not read at a glance, which is a small lesson on its own.

### 2.4 Retention > Repurchase Rate (D image 4)

- Listing headline "Repeat-purchase rates by window" / "30 to 365-day repurchase rates, new vs. returning."
- Five tiles: "W/IN 30 DAYS" 12.6% ↑0.4pp, "W/IN 60 DAYS" 16.5% ↓0.2pp, "W/IN 90 DAYS" 19.0% ↓0.6pp, "W/IN 180 DAYS" 24.9% ↓0.8pp, "W/IN 365 DAYS" N/A.
- Under each number: "WAS 12.2% PRIOR". Then a plain definition on the tile itself: "% of customers who made a repurchase and then made another repurchase within 30 days".
- A strip: "90D BENCHMARK  ↑ BEST OCT 25 23.6% · 4,732 CUST   ↓ WORST DEC 25 15.8% · 12,411 CUST".
- Chart legend: "% REPURCHASING W/IN 30 DAYS" (and 60, 90, 180, 365). X axis title "REPURCHASE ORDER (MONTH)".
- A shaded block on the right of the chart labelled "DATA STILL MATURING". Tooltip on a month: "JAN '26 / 30 days 12.2% / 60 days 17.1% / 90 days 21.5% / Longer windows still maturing. / COHORT SIZE 4,607 / CLICK TO PIN".
- A tile with no honest number yet shows "N/A", not a zero.

### 2.5 Retention > Time Between Orders (D image 3, charts in C)

- Title "Time Between Orders". Purpose text (longer than their other pages): "Distribution of days from one repeat order to the next for the selected window — measured on the second order's date. The peak window is where post-purchase cadence concentrates."
- Top right: period picker "Last 12 months".
- Chip row 1: "TRANSITION": ALL / 1ST → 2ND / 2ND → 3RD / 3RD → 4TH / 4TH+. "BUCKET": 1D / 5D / 7D / 10D / 30D. Button "CSV".
- Chip row 2: "ORDER TYPE": ORGANIC / ALL / SUBSCRIPTION. "AUDIENCE": ALL / SUBSCRIBERS / NON-SUBS. Then a status note in the row: "· ALL SUBSCRIPTION ORDERS EXCLUDED" (the page tells you what the chips just did).
- Headline card: small caps "SMALLEST RANGE COVERING 50% OF REPEAT ORDERS", title "Median repurchase window", tag "5-DAY BUCKETS", then huge "Day 0–24", under it "CAPTURES 53.7% OF REPEAT ORDERS", and beside it the sentence "Half of every repeat order this brand sees lands in this window. Peak window: 0-4 days holds 21.8% on its own."
- Five tiles, each with a colour bar on the left: "PEAK WINDOW" 0-4 days ("21.8% OF REPEATS HERE"), "MEDIAN (50%)" day 24 ("HALF OF REPEATS BY THIS DAY"), "80% CAPTURE" day 99 ("8 OF 10 REPEATS BY THIS DAY"), "90% CAPTURE" day 100 ("9 OF 10 REPEATS BY THIS DAY"), "AVG BETWEEN ORDERS" 55.39 d ("84,289 GAPS POOLED · EVERY NTH→NTH+1 ORDER").
- Chart card (from C): eyebrow "FIRST → SECOND · 1-DAY BUCKETS", title "Distribution of days between orders", key line "Bars = share of repeats landing in each window · dashed line = cumulative share reordered by that day." Legend: "Peak window", "Other windows", "Cumulative reordered". Right side note "RIGHT AXIS = CUMULATIVE %". Dotted markers at "50%" and "80%".
- A shape badge top right of the chart: "RIGHT-SKEWED" or "LONG-TAIL". One word that names the curve.
- An auto-written sentence under every chart: "The peak window holds 9.6% of repeat orders on its own, and 50% of all repeats land by day 34. 26.8% of repeats take 100+ days — a substantial slow-burn cohort extends well past the peak. Pools every consecutive-order gap (1st→2nd, 2nd→3rd, ...) across all customers — the Snapshot's golden window counts first→second purchases only, so its peak and average read from a different base."
- That last half is them explaining why two pages show different numbers. It also leaks an internal term, "golden window", that appears nowhere else. Over-explained. Do not copy that part.

### 2.6 Subscriptions > Days Until Churn (B image, G image 1)

- Eyebrow "SUBSCRIPTIONS", title "Days Until Churn", purpose line "When a subscription starts, how long until it's cancelled — by product, by cadence, and why".
- Five dropdowns with caps labels: "PRODUCT" (All products), "STARTED" (Last 12 months), "CADENCE" (All cadences), "WINDOW" (First 60d), "BUCKET" (Daily).
- Four tiles: "CHURNED SUBSCRIPTIONS" 11,603 ("CANCELLED SUBS IN THIS SLICE"), "AVG DAYS TO CHURN" 63.07 d ("MEAN LIFESPAN BEFORE CANCEL"), "PEAK WINDOW" 30-30 days ("6.6% OF CHURN HERE"), "MEDIAN (50%)" day 39 ("HALF OF CHURN BY THIS DAY").
- Chart: eyebrow "DAYS FROM SUBSCRIPTION START TO CANCELLATION · 1-DAY BUCKETS", title "Distribution of days until churn", key line "Bars = share of cancelled subscriptions whose lifespan landed in each window · dashed line = cumulative share churned by that day."
- Sentence under it: "The peak window holds 6.6% of all cancellations on its own, and 50% of churn lands by day 39. The smallest window covering half of all churn is 0-0 days → 38-38 days (50.7%)."
- Two small bugs visible in their own product: "30-30 days" and "0-0 days → 38-38 days" (a one-day range printed as a range), and the legend says "Cumulative reordered" on a churn chart (copied from the orders page). The purpose line promises "and why" but no cancel-reason view is shown. Guess: a reasons page exists or is planned.
- The same page layout as Time Between Orders: filter row, tiles, one distribution chart, one sentence. One template, reused.

### 2.7 Ask > Well/AI (A image 4)

- Header "Ask Well/AI", line "Ask across Shopify, Klaviyo, and subscriptions — every answer traced to your live data." Button "New Question".
- Panel "Recent Chats 31", filter "All time", group "PREVIOUS 30 DAYS". The real questions staff asked (cut off as shown):
  - "Compare 6-month LTV for customers acquired with a..."
  - "What is our repeat customer net sales in the..."
  - "I want you to pull up customer cohort grids, tw..."
  - "What is the LTV of someone who places a on..."
  - "What's our 90-day repurchase rate, and how..."
  - "can u show me using a funnel chart how..."
  - "how price sensitive are our customers and what woul..."
  - "Which acquisition product..."
- Answer area: "Results", table title "CAMPAIGN PERFORMANCE BY SEND HOUR (PACIFIC TIME)", columns "HOUR OF DAY", "REVENUE PER 1,000 RECIPIENTS", "TOTAL REVENUE", "CAMPAIGNS SENT", "AVG OPEN RATE", "AVG CLICK RATE". Rows like "22 (10 PM)". Rate columns are heat shaded.
- Bottom: "Ask a follow-up... (Enter to send, Shift+Enter for newline)", badge "SINGLE-SHOT", chips "internal" and "dev".
- Max on speed: "get a full breakdown in about 20-30 seconds" (A).
- The questions are mostly about acquisition quality ("customers acquired with a...", "Which acquisition product..."), not about email. That is the paid-ads question. See section 6.

### 2.8 Charts seen only as exports in Slack (A images 2 and 5)

- "Subscription conversion rate by first-purchase product": a table with columns "FIRST TIME CUSTOMERS", "SUBSCRIPTION CUSTOMERS", "SUBSCR..." and a horizontal bar chart, tooltip "Subscription Conversion Rate 12.7%".
- From the Repurchase Breakdown and Cohort Breakdown pages (numbers quoted, page not shown): repurchase rate per product at 90D and 365D, "same-product repurchase" against "total 90D repurchase rate", product LTV and "-70.2% vs brand baseline".

### 2.9 Still not public anywhere

Agency > Portfolio. Cohort Breakdown and Repurchase Breakdown page layouts. All six Email & SMS pages. Any Subscriptions page other than Days Until Churn. Any settings, permissions or client-view screen. Anything using the Shopify sessions data. "Revenue concentration" (named in the listing, never shown).

---

## 3) Access, price, integrations, build

**Access.**
- "Exclusive to our team and clients only." "Every client we onboard gets access" (A).
- Two doors. (1) The Shopify app "Welltv", installed on the client's store. That is how the data comes in. (2) The web app at welltv.net, where people look at it. The sign-in page says: "Invite only" / "No account yet? WelLTV access is by invite, and your store keeps reporting either way. To open the full workspace, please contact your account manager for the invite link." (F)
- So a client can have the app installed and data flowing with no login at all. The login is something the account manager hands out. Guess: many clients never log in and only see the Slack findings.
- The article calls the listing "private". The listing page is in fact open to anyone with the link and has an Install button (D). Guess: it is unlisted from search, or installing without an invite gives you nothing to look at.

**Price.**
- The app is "Free" on Shopify (D). No price for WelLTV is stated anywhere. It comes with the retainer.
- A competitor's blog says Well Copy retainers start at $5,000 a month (https://yocto.agency/wellcopy-alternatives/). That is a competitor writing, so treat it as UNVERIFIED.
- Max: "We work month to month, so clients can cancel anytime" (H).
- 0 reviews on the listing (D).

**Integrations.**
- Shopify: orders with refunds and fulfilment, customers, products and variants, sessions through the reporting API. Read only (E).
- Klaviyo: campaigns, flows, subject lines, lists (A, menu).
- Subscription apps: "Skio, Recharge, Stay, etc" (A).
- "your SMS platform" is named in A as one of the scattered sources. Which SMS tools are connected is not stated.
- Nothing about Meta, Google, TikTok, Triple Whale, GA4 or reviews. There is no ad data in it at all. This is where Locus is already far ahead.

**Build.**
- Data in "a private Google BigQuery data warehouse", processing on "Cloud Run, Pub/Sub". "Each store's data is isolated from every other store's." Customer email and name are "used only as a join key" and the screen shows "an anonymized handle" (E).
- Honours Shopify's shop/redact, customers/data_request and customers/redact. Deletes on uninstall (E).
- Contact on the policy: yash@wellcopy.net (E). Guess: Yash is the developer. No public post from him was found.
- Timeline: privacy policy June 12, Shopify listing June 18, screenshots dated June 20, article July 10 (E, D, image file names in A, A). About four weeks from listing to public launch.

---

## 4) How the agency uses it vs what clients see

**Inside the agency (seen):**
- "we're using it to drive every single retention decision on their account" (A).
- The Agency > Portfolio page and the "internal" chip on the chat (A image 4) are staff only.
- Staff ask the chat real working questions (list in 2.7).
- Max pools data across clients for his own thinking: "We pulled this data through WellTV ... across all of our subscription brands, and the chart looked roughly the same across the board" (B). "After looking at some data using our in-house analytics tool… I've changed some of my philosophy on our post-purchase strategy" (C).
- It sits inside a wider operating system he described in one post (H): other team members and leadership audit accounts quarterly "to bring a fresh point of view"; seniors keep "monthly internal account performance tracking sheets and explain to leadership why numbers are moving up or down"; quarterly planning sessions with the client; "company-wide performance improvement lessons daily"; "We built our own analytics tool so we're pulling deeper insights than the platform gives you"; they "suggest switching teams on an account when it needs new eyes"; "Team members get penalized on churn".

**What the client sees (seen):**
- A Slack message from their account manager with two or three numbered findings and chart exports. Two real examples are in A:
  - Senior Account Manager, first message to a new client: "We've pulled your Shopify data into our custom analytics tool and wanted to share something we spotted straight away." Then three numbered findings, each one number plus what it means ("That gap represents ~600 subscriptions per year left on the table"), closing with "This shapes exactly how we're thinking about the first 90 days. More to come."
  - Account Manager, later in an account: "Coming at you with some smoldering insights via WellTV!" Bullets with bold numbers per product (LTV, 90D to 365D repurchase, same-product repurchase, "-70.2% vs brand baseline"), then "Based on all of this information, here are the things we can do:" with an offer to test, a flow to build and sample message lines.
- The only client reaction on record (A image 5): "thank you very much for the insight here. Super valuable for sure. I'm really excited to see how we can take some of these learnings and get them implemented in our retention ecosystem over time."
- If invited, the same web app. What a client login hides is still unknown.

**What prospects see:**
- Charts in the newsletter and on X, each with "If you want to see the shape of your own brand's repeat purchase curve and get an audit, book a call with us here" (C) or "Book a call with us here if you want an audit with it!" (B). The tool is the hook for the sales call. The site still sells "free email account audits" (I), and the tool makes that audit look like nobody else's.

**Why he built it (his words):**
- "retention IS NOT just email and SMS" (A).
- "all that data is scattered across 4-5 different platforms ... And half of what actually matters isn't tracked anywhere at all" (A).
- "Klaviyo just won't surface this kind of stuff…" and "Analytics on Skio, Recharge, Stay, etc suck… So we made it better." (A)
- "No other agency has this, and I know that for a fact!" (A). So part of the reason is to stand apart from other agencies.
- "We've been saying for a while that we want to be a true retention team, and now we really are." (A). It moves the agency from "email vendor" to "owns the outcome".
- In reply to "after 90 days [agency] performance drops": the tool is on his list of reasons clients stay (H).

---

## 5) Label lessons from this round

Good, copy these:
1. One page template for every "when does it happen" question: filter row, 4 or 5 tiles, one chart, one sentence. Used for both Time Between Orders and Days Until Churn.
2. Every tile carries its own plain definition in small text ("HALF OF REPEATS BY THIS DAY", "8 OF 10 REPEATS BY THIS DAY"). No tooltip hunt.
3. Every chart has a one-line key directly under the title ("Bars = ... · dashed line = ...").
4. Every chart ends in one sentence that says the answer with the numbers bold.
5. "WAS 12.2% PRIOR" under the number. Plainer than a bare arrow.
6. "DATA STILL MATURING" shaded on the chart and "N/A" on the tile, so nobody reads a half-finished month as a drop.
7. A best and worst strip ("BEST OCT 25 ... WORST DEC 25 ...") gives the number a frame without a second chart.
8. A status note after filter chips that says what they did ("ALL SUBSCRIPTION ORDERS EXCLUDED").
9. "pp" for a change in a percentage, "%" for a change in money or counts.
10. "CSV" button on the table. The team lifts charts into Slack all day.

Bad, avoid these (they answer Cole's "over-explaining or weirdly worded" question with real examples):
1. Three spellings of the product name across logo, article and staff messages.
2. "R-%" as a column header. Not readable cold.
3. "golden window" used once in a footnote and nowhere else.
4. The Time Between Orders purpose text and chart footnote are two long sentences each, explaining method. The short pages (Snapshot, Days Until Churn) read far better.
5. "30-30 days", "0-0 days → 38-38 days", and "Cumulative reordered" on a churn chart: template text that was never checked on the second page it was used on. A shared template needs a per-page wording check. The gameplan's Phase 1 test list should include this.
6. "TRANSITION", "RIGHT-SKEWED", "LONG-TAIL", "CAPTURE" are analyst words. A client would not use them. Plain versions: "Which order", "Most come early", "Many come late", "8 in 10 by day".

---

## 6) What transfers to a paid-ads and creative agency (Locus), and how

Already in the gameplan, so only noted, not repeated: source chip (S10), time between orders as a block (R3), cohort grid, "Draft the client note" (R6), pinned (S11, parked), one Ask page. Everything below is new from this round.

| # | Idea from WelLTV | Locus version | Data Locus already has | Size (guess) |
|---|---|---|---|---|
| 1 | One "when does it happen" template (tiles + distribution + sentence) | Build the template once and use it for four questions: days from a customer's first order to the second; **days an ad runs before it is cut**; **days from launch to an ad's first sale**; days from giveaway entry to first order. | tw_orders; Change Log pause times and ad start dates; tw_ad_attr; lead and order dates | M for the template, S per page after |
| 2 | "DATA STILL MATURING" zone and N/A | Mark every ad still inside its wait window (2x goal spent and 3 days, the ad call rule) and every cohort younger than its window as "Still too early", shaded, with no verdict. Stops "why is this ad at 0x" questions from clients. | Ad call rules already compute the wait window | S |
| 3 | LTV and repurchase by first product bought | The same cut by **the ad, angle, creator or campaign that brought the customer**. Locus already shows 90-day customer value per ad as a tag (Triple Whale first click). Promote it to a page: "Which ads bring customers who come back". This is the exact question their staff ask the chat ("Compare 6-month LTV for customers acquired with a..."). | 90-day value per ad tag; tw_orders | M |
| 4 | "Subscription conversion by first-purchase product" finding ("drives 42% of first-time buyers but is your weakest converter") | "Which product should the ads lead with": share of new customers by first product next to that product's 90-day value and repeat rate. One table. Feeds briefs and what to scale. | Needs Shopify line items (the Mobius Shopify app, in review) | M, after app approval |
| 5 | Best and worst strip | On every ad set and brand page: best week and worst week against the brand goal, in one line. | Daily spend and Triple Whale sales by day | S |
| 6 | Definition printed on the tile; "WAS x PRIOR"; pp vs % | Apply to every number card in Locus when S10 is built. Same pass, no extra phase. | none needed | S |
| 7 | Auto sentence under each chart | Locus already writes verdict lines on calls. Extend the rule: no chart ships without one sentence that states the answer with the number. | Existing verdict code | S per chart |
| 8 | Timing curves by category (clothing peaks day 4 to 7 and dies by day 21; CPG runs day 10 to 35) | Use each brand's own curve to set the **Past buyers** ad set: who is in it and for how long, and when the post-purchase ad shows. Mobius runs Past buyers sets on Grunk, Lucky and Dartee, and timing today is a flat window. Also hand the curve to whoever runs the brand's email. | tw_orders per brand | S once item 1 exists |
| 9 | First message to a new client is a finding, not a welcome | Add to the new client flow: within 48 hours of connecting Shopify and Meta, Locus drafts 3 numbered findings for Cole to post ("We pulled your data and spotted this straight away"). Synergy Labs is the first live case. | Onboarding check page exists; Slack draft path exists | M |
| 10 | The tool as content and sales hook | A "Mobius numbers" export: pooled, unnamed, cross-brand charts (for example golf apparel vs supplements repeat curve, or days an ad lives by format) that Cole can post, with "want this for your brand?" as the call to action. Needs a rule that no client can be identified. | 7 or more brands of orders and ad history | S per chart after item 1 |
| 11 | Invite-only login, "your store keeps reporting either way" | Same wording idea for Locus client invites and the Mobius Shopify app: installing the app does not mean the client must learn a tool. The team reads it, the client is invited when ready. Removes pressure from the 13 invites already sent. | Client logins exist | S (copy only) |
| 12 | Short, plain privacy page for the Shopify app | Mobius's app is in Shopify review. Their page is a clean model: what we read, read-only, where it is stored, deleted on uninstall, one contact email. Worth checking the Mobius one says the same things as plainly. | Mobius app listing | S |
| 13 | The recent-chats list shows what staff really ask | Use Locus's own Ask history to pick the 6 starter questions on the Ask page, per view (team vs client), from real use and not from guesses. | Ask logs (UNVERIFIED that they are kept) | S |
| 14 | Agency operating habits from post H | Three could live in Locus: a quarterly "fresh eyes" check where a different teammate reviews a brand; a monthly "why the number moved" note per brand (one box, feeds the monthly report); a running "lessons" list the whole team sees. | Team scorecard, reports | S to M each. Cole decides if wanted |
| 15 | CSV on every table | Add to the shared table part when it is rebuilt. | none needed | S |
| 16 | Days Until Churn | Only if a Mobius brand sells subscriptions. Guess: the supplement and pet brands (VetriPaws, Synergy Labs) may. Check before building anything. | none today | L, skip for now |

Where Locus is already ahead, so nothing to copy: WelLTV has no ad data, no creative, no actions, no reports, no calendar. Its client delivery is a person writing in Slack. Locus drafts that message and acts in the ad account.

The single biggest idea for an ads agency in all of this: WelLTV answers "what happens after the first order" by product. Locus is the only place that can answer it **by ad**. Items 1, 3 and 4 together are that page.

---

## 7) Open questions for Cole (this part of the research only)

1. Items 1 and 3 change the gameplan's R3 from "a block on Repeat orders" to "a shared template used four ways". Yes or no?
2. Item 9 (first-week findings for a new client) and item 10 (pooled charts as content): wanted, or out of scope for this build?
3. Item 14: any of the three agency habits wanted in Locus?
4. Does any Mobius brand sell subscriptions? If none, item 16 is closed.

These are choices about scope. None of them needs a mock-up to answer. If 1 is yes, the template is the one thing in this report worth mocking before build, because four pages will copy it.
