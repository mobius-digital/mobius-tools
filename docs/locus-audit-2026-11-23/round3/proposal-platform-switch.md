# Proposal: one Ads group with a platform switch

2026-11-24. Structure only, nothing built. Paths are from `docs/locus-audit-2026-11-23/`. "My call" marks a design choice, not a fact.

## The idea in four lines
- The rail keeps ONE Ads group of six pages. Every Ads page has the same switch at the top: **All | Meta | Google | TikTok | Amazon**.
- The switch is remembered per person and per brand, and it is written into the link, so a shared link opens the same view.
- The page title always carries the answer: "Live now · Meta", "Top ads · All platforms". Every row in an All view has a platform chip in that platform's fixed colour (`round3/welltv-visual.md:247`).
- Pick a platform on Ads > Overview and that platform's own reports appear as extra tabs. That is the "section all for Meta".

Why this is needed: Live now, Load ads and Top ads are Meta only in today's data and the first mocks never said so (`round3/platform-coverage.md:23`).

## Brand menu
Top bar: brand picker, Tasks, Search, **Ask Locus AI**, profile (base: `gameplan.md:134`).

| Group | Page | Tabs | Who |
|---|---|---|---|
| Home | Home | none | client, team |
| Results | This month | Pace, Plan, Profit, Costs | client, team |
| | **Full funnel** (new) | Top to bottom, Path to purchase | client, team |
| | Customers | Snapshot, Acquisition, LTV, Repeat orders, Buy next | client, team |
| | Sales | By day, Products, Inventory | client, team |
| | Website | Drop-off, Pages, SEO | client, team |
| | Money leaks | Ads, Search terms, Website, Email | client, team |
| Ads (switch on every page) | **Overview** (was By platform) | All: Side by side, Pacing. One platform: Results, Pacing, This week, plus its own tabs below | client, team |
| | Live now | none. Filter: Live / Scheduled / Ended / All | client, team |
| | Top ads | By ad, By angle, Tests (team) | client, team |
| | Suggestions (AI mark) | To decide, Too early, Done, Said no, Settings | team |
| | Load ads | Ready, Due later, In Meta | team |
| | Changes made | none. Filter: Changed by Mobius / Anyone | client, team |
| Email & SMS | Snapshot, Campaigns, Flows, List Growth | folded blocks inside each, no tabs | client, team |
| Creative | Production | Board, List, Live | client, team |
| | Creators | To review, Videos, People, Discord (team), Brief | client, team |
| | Library | Photos, Footage, Finished ads, Reference ads | client, team |
| Calendar | All dates, Week ahead, Offers, the sale's own name (in season) | sale tab: Pace, Plan | client, team |
| Reports | Weekly / Monthly / Daily | none | client, team |
| | Documents | none | client, team |
| Requests | Requests | Waiting on Mobius, Waiting on you, Done | client, team |
| Foot | Brand settings | About, Brand profile, Goals, Integrations, Data check, Contacts, Notifications (team), Logins (team) | team |

Words are the round 2 finals (`round2/round2.json:10-18`, `:24-39`, `:51-77`) except these changes:
- **LTV**, never "Lifetime value" (Cole). Round 2 had "Overview, Lifetime value, Repeat orders" (`round2/round2.json:56`).
- **Email & SMS** uses Max's four page names: Snapshot, Campaigns, Flows, List Growth (`round3/email-like-max.md:116-125`). "Subscribers" (`round2/round2.json:68`) is gone.
- **Customers** follows Max too, but as 5 tabs, not the 6 pages that report proposed (`round3/email-like-max.md:136-150`). My call: LTV Drivers sits inside the LTV tab, Repurchase Rate is "Repeat orders", Max's "Customer Journey" is "Buy next" so it is not mistaken for ad touch points.
- **Overview** replaces "By platform" (`round2/round2.json:14`): the switch now does that job on every page.
- **Drop-off** replaces Website > Funnel (`round2/round2.json:60`), so "funnel" means one thing: the whole business. My call.
- **Suggestions from Locus AI** is the page title; each row has a chip, "Locus AI" or "Your ad rules" (`round3/small-facts.md:192-195`). "Locus AI" is a placeholder name; Cole picks (`round3/small-facts.md:177`).
- **Turn off ads when a sale ends** replaces "Protected ads" in Suggestions > Settings (`round2/round2.json:81`, `round3/small-facts.md:101`). A row Locus AI will not cut gets a "Leave on" chip with the reason (`round3/platform-coverage.md:206`). The two readers read "Protected ads" differently; the code trail in small-facts is the one I trust.

### Extra tabs on Ads > Overview when a platform is picked
| Platform | Extra tabs | Ready today? |
|---|---|---|
| Meta | Ad set health (learning, 50-ad count, buyer exclusion), Hook and hold, Placements | Partly. No learning status or 50-ad count yet (`round3/platform-coverage.md:196`, grid at `:33`) |
| Google | Search terms, Brand vs non-brand, Shopping | Search terms are read today (`account-health/worker/src/google.js:299`); the rest is not built (`round3/platform-coverage.md:208`) |
| TikTok | Spark ads, Watch time | Not built; no brand is connected direct (`round3/platform-coverage.md:219`, `:168`) |
| Amazon | Products, Campaigns, Keywords (locked) | Products and Campaigns can come from Triple Whale now; Keywords needs Data Dive Standard (`round3/amazon-datadive.md:159`, `:139`) |

"This week" is the platform owner's weekly plan; the form already treats the four platforms as equals (`account-health/worker/src/checkin.js:42-46`). Next to the switch sits one status chip: "Meta status: working", from the same feed as the status page (`round3/small-facts.md:65`).

## Agency menu (all brands)
| Group | Pages |
|---|---|
| All brands | Today, This month, Benchmarks |
| Ads (same switch) | Overview, Live now, Suggestions, Load ads, Changes made |
| Creative | Production, Creators |
| Calendar | All dates, the sale's own name (in season) |
| Reports | To send, Shared links |
| Clients | Client list, Requests, Meetings, New clients |
| Mobius | Billing, Margin, Team, **Platform status**, Playbook |
| Top bar and foot | Tasks, Ask Locus AI, Agency settings |

- In the agency view the switch always shows all four platforms, each with a brand count. Picking Amazon turns Overview into the Amazon team's page across brands: Bonk, Dartee and Veterinary Formula show Amazon ad spend today (`round3/platform-coverage.md:134`).
- "System status" (`round2/round2.json:46`) goes back to **Platform status**. The page watches 6 platforms, not Meta only (`round3/small-facts.md:8`, `account-health/worker/src/pulse.js:15-22`). Cole's "Meta status" becomes the chip beside the switch.

## What a client login sees
- Everything marked "client" above. Not Suggestions, not Load ads, not the Tests tab, not Brand settings (same split as `gameplan.md:202`).
- Changes made is fixed to "Changed by Mobius". Sales per ad never fall back to Meta's own count for a client (`round3/tw-dependency.md:187`).
- AI: the per-chart "Read this for me" button (`round3/welltv-visual.md:243`). The open Ask box stays team only until tested, as the plan says (`gameplan.md:1264`); a client mode exists in code (`account-health/worker/src/clients.js:391`). Cole decides.

## How an unused platform is hidden
- A platform chip shows only if the brand has that connection, or spend from it in the last 90 days. The 90 days is my guess at a fair line.
- One platform only (Meta only, like Ice & Gold or Yak, `round3/platform-coverage.md:132`): no switch at all. The title still reads "Live now · Meta", so the question never comes up.
- Totals only through Triple Whale (Grunk TikTok, Bonk and Dartee Amazon, `round3/platform-coverage.md:134`, `:168`): the chip shows with a small "totals only" tag, and pages that need more say "not connected" with a Connect button. Never a zero (`round3/tw-dependency.md:86`).
- A page that does not exist for a platform greys that chip on that page. Load ads shows Meta only, because loading is built for Meta only (`round3/platform-coverage.md:33`).
- Connecting a platform happens in Brand settings > Integrations, never in the rail.

## Exactly where each thing lives
| Thing | Place | With the switch |
|---|---|---|
| Live now | Ads > Live now | All: one block per platform, plus a thin "Also live" strip for emails and the site offer (`round2/round2.json:12`). Meta and Google partly built, TikTok and Amazon not (`round3/platform-coverage.md:33`) |
| Suggestions | Ads > Suggestions, title "Suggestions from Locus AI", team only | Meta built; Google is leak finder rows only (`account-health/worker/src/leaks.js:294-330`); TikTok and Amazon say "Locus AI does not suggest here yet" |
| Load ads | Ads > Load ads, team only | Meta only today; other chips greyed |
| Top ads | Ads > Top ads | All: one ranked list, platform chip on each card. Google has its top 20 ads (`account-health/worker/src/google.js:278`). Amazon opens Overview > Products instead |
| Changes made | Ads > Changes made | Meta full; Google read only, 30 days (`account-health/worker/src/google.js:365`) |
| Spend pacing | Ads > Overview > Pacing (ad spend, per platform or all). The whole month against plan stays on Results > This month > Pace | Built for Meta only today (`round3/platform-coverage.md:96-97`) |
| Full funnel | Results > Full funnel > Top to bottom | No switch. Spend by platform colour, then visits, cart, checkout, orders, repeat |
| Customer journey (touch points) | Results > Full funnel > Path to purchase | No switch. A small "Works with other channels" card repeats on Ads > Overview when one platform is picked (`round3/journeys.md:178`) |
| What people buy next | Results > Customers > Buy next. Days between orders is on Repeat orders (`round3/journeys.md:180-181`) | No switch. Ranked rows with bars, not a flow diagram (`round3/welltv-visual.md:247`) |
| AI ask button | "Ask Locus AI" in the top bar of every page; it opens knowing the page and the platform picked. Its page keeps Ask, Recent, Saved charts (`round2/round2.json:49`). Plus "Read this for me" on each chart | Asking from "Top ads · Google" asks about Google |

## Page count
- Brand rail, team: 1 Home + 6 Results + 6 Ads + 4 Email & SMS + 3 Creative + 3 Calendar + 2 Reports + 1 Requests = **26** (27 in season). The plan had 24 and 25 (`gameplan.md:202`). The two extra are Full funnel and Email & SMS Snapshot.
- Client: **24** (25 in season). Meta-only brand: the same 26, with no switch.
- Agency rail: **22** (23 in season), plus Tasks, Ask Locus AI and Agency settings.
- No platform adds a rail item. A fifth platform (Pinterest shows $677 on Veterinary Formula, `round3/platform-coverage.md:135`) would be one more chip.

## Why this structure, in 10 lines
1. Cole asked two things that pull apart: a section per platform, and everything working together. A switch gives both without doubling the menu.
2. Four platform groups with six pages each would be 24 Ads pages; this is 6.
3. Nine jobs are the same on every platform (live, results, suggestions, changes, top creative, goal, pacing, weekly plan, status), so one design with four data sources is honest (`round3/platform-coverage.md:182-194`).
4. The things that really differ (search terms, ACOS, learning) get their own tabs, and only where they apply (`round3/platform-coverage.md:196-232`).
5. "All" is a real view, so the cross-platform questions (all spend side by side, top ads anywhere) have a home and need no separate pages.
6. A Meta-only brand sees no switch and loses nothing. Most brands are Meta first (10 of 12 direct, `round3/platform-coverage.md:116`).
7. Whole-business pages (funnel, customers, sales, website, profit) sit outside Ads with no switch, so they can never be read as "Meta only".
8. The same six pages work in the agency view, where a platform lead (Hamza on Amazon, `account-health/worker/src/checkin.js:44`) picks a chip and sees every brand.
9. The title, the chip colour and the link all state the platform, so no page leaves the question open.
10. It keeps the round 2 words that were already tested, so the rebuild changes structure once, not names twice.

## The two biggest weaknesses
1. **The platform is a setting, not a place.** Cole asked for "a section all for Meta". The rail never shows the word Meta, so he may not feel there is one. A remembered switch is also hidden state: someone who left it on Google yesterday opens Live now today and can read Google as everything if they miss the title. The title, colour and link reduce this; they do not remove it. If Cole wants to see platform names in the rail, this is the wrong proposal.
2. **Three of the four chips are mostly empty today, and the shape is Meta's.** Only Meta is built on most jobs; TikTok and Amazon are "not built" on nearly every row (`round3/platform-coverage.md:33-46`). Picking Amazon on Live now, Suggestions, Load ads or Top ads gives an empty state. Amazon is really about products and ad cost of sales (`round3/amazon-datadive.md:159-195`), which this design squeezes into tabs on Overview. That page can reach six tabs and is the most likely place to become crowded.

## Not checked
- No screen was opened; this is a menu on paper. Whether six tabs fit on a phone is untested.
- Whether Triple Whale has TikTok or Amazon data per campaign, which decides how full those chips can get (`round3/platform-coverage.md:258`).
- Which Creative pages a client sees was taken from the plan's count (`gameplan.md:202`), not re-read page by page.
