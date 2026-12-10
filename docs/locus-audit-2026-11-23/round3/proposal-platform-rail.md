# Proposal: platform rail (each ad platform is its own menu group)

Written 2026-11-24. Structure only, nothing built, nothing changed in any system. Code lines below are quoted from the round 3 reports; I did not re-open the code myself. I did read `gameplan.json` (menu), `round2/round2.json` (final words) and `gameplan.md` sections 4.1 and 4.2.

## The idea in one line

The rail has three kinds of group, and the group name answers "is this Meta or everything?" before the page opens: **whole business** (Home, Results), **one platform** (Meta, Google, TikTok, Amazon), and **all platforms together** (All ads).

Three rules make it hold:
1. Every platform group uses the same item names in the same order. Learn Meta, and you know Google.
2. Every ad page title starts with its scope and a colour chip: "Meta · Live now", "Google · Suggestions", "All ads · Top ads". One fixed colour per platform (round3/welltv-visual.md, "Charts").
3. A group or item shows only when there is real data behind it. No empty pages, no greyed rows.

## Brand menu

| Group | Item | Tabs | Who |
|---|---|---|---|
| **Home** | Home | none | Client and team |
| **Results** (whole business) | This month | Pace, Plan, Profit, Costs | Client and team |
| | Full funnel (new) | Whole funnel, Website steps, Path to purchase | Client and team |
| | Customers | Snapshot, LTV, Repeat orders, What they buy next | Client and team |
| | Sales | By day, Products, Inventory | Client and team |
| | Website | Pages, SEO | Client and team |
| | Money leaks | Ads, Search terms, Website, Email | Client and team |
| **All ads** (2+ platforms only) | By platform | Results, Pacing, Changes made | Client and team |
| | Top ads | By ad, By angle | Client and team |
| **Meta** | Overview | Summary, Pacing, Learning and limits, Placements | Client and team |
| | Live now | none. One filter: Live / Scheduled / Ended / All | Client and team |
| | Suggestions (AI mark) | To decide, Too early, Done, Said no, Settings | Team |
| | Top ads | By ad, By angle, Tests (team) | Client and team |
| | Load ads | Ready, Due later, In Meta | Team |
| | Changes made | none. One filter: Changed by Mobius / Anyone | Client and team |
| **Google** | Overview | Summary, Search terms, Brand vs non-brand, Shopping | Client and team |
| | Live now, Suggestions, Top ads, Changes made | same as Meta | same |
| **TikTok** | Overview | Summary (Spark ads and Watch time when connected) | Client and team |
| **Amazon** | Overview | Summary, Amazon vs website | Client and team |
| | Top products | By product, By campaign | Client and team |
| **Email & SMS** | Snapshot, Campaigns, Flows, List Growth | per round3/email-like-max.md | Client and team |
| **Creative** | Production, Creators, Library | unchanged from round2.json:20-24 | Client and team |
| **Calendar** | All dates, Week ahead, Offers, (the sale's name in season) | unchanged from round2.json:26-30 | Client and team |
| **Reports** | Weekly/Monthly/Daily, Documents | unchanged from round2.json:35-36 | Client and team |
| **Requests** | Requests | Waiting on Mobius, Waiting on you, Done | Client and team |
| Foot | Brand settings | round2.json:69-77 | Client and team |
| Top bar | **Ask Locus AI** button, Tasks, Search | Ask, Recent, Saved charts | Team (see Client login) |

Notes on the table:
- The same five to six items per platform is the target. What shows **today** is less, because that is all Locus has (grid in round3/platform-coverage.md): Meta gets all 6. Google gets 5 (no Load ads: loading is not built for Google). TikTok gets Overview only (totals from Triple Whale; live `/api/tiktok/status` says not connected). Amazon gets Overview and Top products (Triple Whale `ads_table` and `orders_table`, round3/amazon-datadive.md Part 2 and 4).
- Amazon says "Top products", not "Top ads". That is the one place I break rule 1 on purpose: Amazon results are per product and campaign, and its ad sales are Amazon's own count, labelled as such (amazon-datadive.md, "One rule for that page").
- Google > Suggestions is fed by the leak finder rows for Google, the only Google suggestions that exist (`account-health/worker/src/leaks.js:294-330`). The same rows still show in Results > Money leaks > Search terms.
- Customers has 4 tabs, not the 6 pages in email-like-max.md. Acquisition folds into Snapshot, Cohort LTV and LTV Drivers become "LTV", Repurchase Rate and time between orders become "Repeat orders", Customer Journey becomes "What they buy next". My call, to keep it small.
- "Website steps" (the old Website > Funnel, GA4) moves into Full funnel so there is one funnel, not two.

## Where each thing lives

| Thing Cole asked about | Place | Scope the page states |
|---|---|---|
| Live now | [Platform] > Live now. No cross-platform Live now in a brand; All ads > By platform shows a "live" count per platform that links in | One platform |
| Suggestions | [Platform] > Suggestions. Title "Meta suggestions from Locus AI". Each row has a chip: "Locus AI" or "Your ad rules" (rows are part rules, part AI: `AH/buyerlist.js:6-8`, `AH/buyerai.js:14-20`) | One platform |
| Load ads | Meta > Load ads only, until loading exists elsewhere (`launch.js` has no Google, TikTok or Amazon, platform-coverage.md) | Meta |
| Top ads | [Platform] > Top ads for one platform. All ads > Top ads for every platform, platform chip on each card | Both, never mixed |
| Changes made | [Platform] > Changes made. All ads > By platform > Changes made for the one list a client wants | Both |
| Spend pacing | Whole brand: Results > This month > Pace. Per platform: pacing bar on [Platform] > Overview > Pacing. Side by side: All ads > By platform > Pacing | Stated on each |
| Full funnel | Results > Full funnel > Whole funnel: ad click, site visit, cart, checkout, order, second order, with platform colours | Whole business |
| Customer journey (touch points) | Results > Full funnel > Path to purchase: top 5 channel paths as chips, open one to see the ads. Plus one small card, "Works with other channels", on each platform Overview (round3/journeys.md, chart 1) | Whole business |
| What people buy next | Results > Customers > What they buy next: ranked rows, days between, by category or product (journeys.md, charts 2 and 3) | Whole business |
| AI ask button | Top bar on every page: "Ask Locus AI". It carries the page's scope ("Ask about Meta"). Each chart card has "Read this for me". The Ask page holds Ask, Recent, Saved charts (round2.json:49) | Follows the page |
| "Protected ads" | Renamed **Turn off ads when a sale ends**. Meta > Suggestions > Settings (it is Meta only: `AH/drops.js:1-12`) | Meta |
| "System status" | Agency page keeps the honest name **Platform status** (it reads 6 platforms: `AH/pulse.js:15-22`). A **Meta status** chip sits on Meta > Overview, a Google one on Google > Overview, from the same feed | Each stated |
| "Lifetime value" | **LTV** everywhere (tab name, tiles, help text) | n/a |
| Platform's own reports | Tabs on that platform's Overview (Meta: Learning and limits, Placements. Google: Search terms, Brand vs non-brand, Shopping. Amazon: Amazon vs website) | One platform |
| The platform owner's weekly plan | A card on [Platform] > Overview > Summary (the form already has a channel per batch: `AH/checkin.js:42-46`) | One platform |

## How a platform a brand does not use is hidden

- A platform group shows when the brand has that platform connected **or** Triple Whale shows spend there in the last 30 days. Otherwise the group is not in the rail at all.
- So Ice & Gold, Yak and VetriPaws see only **Meta**. Bonk sees Meta, Google, Amazon. Grunk sees Meta, Google, TikTok. Dartee sees Meta, Google, Amazon (its Amazon spend was a surprise finding, platform-coverage.md "Who has what").
- With one platform, the **All ads** group is hidden too. It would only repeat Meta.
- Inside a group, an item shows only if that job exists for that platform (see Notes above).
- Adding a platform is one row in Brand settings > Integrations, not a greyed menu row.
- No Triple Whale (VetriPaws, Dental Fresh, SpeedIn): the pages stay, each tile shows a source chip, and a number with no source reads "No source yet", never 0 (round3/tw-dependency.md, "Fallback order"). Today these brands would show false zeros; that fix comes first.
- No Klaviyo: Email & SMS shows Snapshot only (email-like-max.md).

## Agency menu (all brands)

| Group | Items |
|---|---|
| **All brands** | Today, This month (Pace, Profit, Customers, Sales, Email & SMS), Benchmarks |
| **All ads** | By platform (every brand, every platform, side by side) |
| **Meta** | Suggestions, Live now, Load ads, Changes made |
| **Google** | Suggestions, Live now, Changes made |
| **TikTok** | Overview |
| **Amazon** | Overview |
| **Creative** | Production, Creators |
| **Calendar** | All dates, (the sale's name in season) |
| **Reports** | To send, Shared links |
| **Clients** | Client list, Requests, Meetings, New clients |
| **Mobius** | Billing, Margin, Team, **Platform status** (Outages, Integrations), Playbook |
| Top bar and foot | Tasks, Ask Locus AI, Agency settings |

Each agency platform page is that platform across every brand that runs it, with a brand filter. Radhesh lives in Google, Hamza in Amazon, the Meta buyers in Meta, and the rail opens on the person's own platform. Clicking a brand jumps to the same item inside that brand.

## Client login

- Same brand menu, minus team items: Suggestions, Load ads, Top ads > Tests, and the team blocks already listed in gameplan.md:205-215.
- Changes made shows Mobius's changes only (gameplan.md:208).
- Platform groups start folded. All ads (or Meta, for a one-platform brand) starts open.
- Kept exceptions: the Lucky HQ login and a client who runs their own ads keep Suggestions (gameplan.md:207).
- Ask Locus AI: the plan today keeps it away from clients (gameplan.md:134). Cole asked for an AI button like Well/AI, and a client mode exists in code (`AH/clients.js:391`). That is Cole's decision; I have left clients without it.

## Page count

Counting rail items, not tabs. Brand settings and the top bar are not counted, same as the plan's count.

| View | Today's plan | This proposal |
|---|---|---|
| Brand, Meta only (team) | 24 | 26 (20 shared + Meta 6) |
| Brand, Meta only (client) | 22 | 24 |
| Bonk: Meta, Google, Amazon (team) | 24 | 35 (20 + All ads 2 + 6 + 5 + 2) |
| Grunk: Meta, Google, TikTok (team) | 24 | 34 (20 + 2 + 6 + 5 + 1) |
| A brand with 4 platforms, all fully built (future) | 24 | 46 |
| Agency | 22 (gameplan.md:167) | 27 |

Add 1 to every row in sale season. The "24" is my count of the brand menu in gameplan.json, not a number stated in the plan. Only one platform group is open at a time, so the most rows a person sees at once is about 28.

## Why this structure (10 lines)

1. Cole's question was "is Live now Meta or everything?". Here the group name answers it before the click, and the page title repeats it.
2. It matches how the team is staffed: Meta buyers, Radhesh on Google, Hamza on Amazon. Each gets a home, and the weekly plan form already treats the four as equals (`AH/checkin.js:42-46`).
3. It is honest about the data. Calls and loading are Meta only today (`profit/worker/src/hub.js:319-326`); this menu shows that plainly and does not dress a Meta page as "Ads".
4. A Meta-only brand barely changes: 26 pages against 24, and the "By platform" page it never needed is gone.
5. Same item names in every group means one design, one set of components, and one thing to learn.
6. Platform-only reports (search terms, learning, ACOS) get a natural place as Overview tabs without leaking into shared pages.
7. Whole-business views stay together in Results, so the funnel, the path to purchase and LTV are never mistaken for an ad platform's numbers.
8. All ads is small on purpose (2 pages), so the cross-platform answer is one click, not a hunt.
9. New platforms slot in with no redesign: connect TikTok and its group fills out item by item.
10. Hiding by data means the menu fixes itself: Dartee's Amazon spend would have surfaced a group nobody knew to ask for.

## The two biggest weaknesses

1. **It is the longest menu of any option, and it repeats itself.** "Live now" can sit in the rail three times, a three-platform brand goes from 24 pages to about 35, and a fully built four-platform brand reaches 46, close to WelLTV's roughly 50, which round3/welltv-visual.md calls too many for Cole or a client. Folding hides this but does not remove it. It also promises four equal sections when three are thin today: TikTok and Amazon are one or two pages for a long time.
2. **It splits work that Cole wants joined up.** A brand has no single Suggestions list across platforms (only the agency view groups by platform, and even there it is per platform), so someone covering Meta and Google checks two places. And a platform group invites judging that platform alone, when Amazon sales lean on Meta spend and Google brand search collects demand Meta created. All ads and the Path to purchase card push back on this, but the rail itself pulls toward silos, which works against "Locus should work together with everything".

## Guesses and not checked

- Brand-by-platform lists come from round3/platform-coverage.md (live read Nov 17 to 23), not re-read by me.
- "Locus AI" is a placeholder name (round3/small-facts.md item 3). Cole picks the name.
- Whether Triple Whale holds TikTok or Amazon data per campaign was not checked, so "Top products > By campaign" for Amazon rests on amazon-datadive.md's one query.
- Meta "Learning and limits" and "Placements" are not built (platform-coverage.md, "Meta gaps"); they are tab names for the mock, not existing pages.
- The 30-day spend rule for showing a group is my proposal, not tested against live data.
- No screen was opened. Nothing here was shown to the team or a client.
