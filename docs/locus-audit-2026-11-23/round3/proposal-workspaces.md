# Round 3 proposal: platform workspaces (jobs-first hybrid)

Date 2026-11-24. Read only; this file is the only thing written. Facts come from the round 3 reports and `round2/round2.json`; I did not re-open the code lines those reports cite. Anything marked "my call" is a design choice, not a fact.

## The idea in four lines
- The rail is sorted by who is looking: **Business** (owner: the whole company), **Ads** (the ad teams), **Email & SMS**, **Creative**, **Calendar**, **Reports**.
- Inside Ads there is one page for everything, **All platforms**, then one page per platform: **Meta**, **Google**, **TikTok**, **Amazon**. Each platform page is a full workspace with the same tabs in the same order.
- Live now, Suggestions, Load ads, Top ads and Changes made stop being rail items. They become tabs inside a platform, so the path always says which platform: "Meta > Live now".
- Every page header carries a scope chip: "All platforms", "Meta only", "Whole business". No page is ever unlabelled.

## Brand menu

| Group | Rail item | Tabs | Who |
|---|---|---|---|
| (none) | **Home** | none | all |
| Business | **Full funnel** (new) | Funnel, Path to purchase | all |
| Business | **This month** | Pace, Plan, Profit, Costs | all |
| Business | **Sales** | By day, Products, Inventory | all |
| Business | **Customers** | Snapshot, Acquisition, Cohort LTV, Repurchase Rate, What they buy next, LTV Drivers | all |
| Business | **Website** | Funnel, Pages, SEO | all |
| Ads | **All platforms** | Side by side, Top ads, Live now, Changes made | all |
| Ads | **Meta** | Live now, Results, Top ads, Suggestions (AI), Load ads, Changes made, Meta checks | client sees 4 |
| Ads | **Google** | Live now, Results, Top ads, Suggestions (AI), Changes made, Search terms | client sees 4 |
| Ads | **TikTok** | Results today. Live now, Top ads, Suggestions, Changes made appear when TikTok is connected | client sees Results |
| Ads | **Amazon** | Results, Products, Campaigns. Keywords appears when a source exists | client sees 3 |
| (none) | **Email & SMS** | Snapshot, Campaigns, Flows, List Growth | all |
| Creative | **Production** | Board, List, Live | all |
| Creative | **Creators** | To review, Videos, People, Discord (team), Brief | all |
| Creative | **Library** | Photos, Footage, Finished ads, Reference ads | all |
| Calendar | **All dates** | none | all |
| Calendar | **Week ahead** | none | all |
| Calendar | **Offers** | none | all |
| Calendar | **[the sale's name]** (in season) | Pace, Plan | all |
| Reports | **Reports** | Weekly, Monthly, Daily | all |
| Reports | **Documents** | none | all |
| (none) | **Requests** | Waiting on Mobius, Waiting on you, Done | all |
| Top bar | **Ask Locus AI** button, Tasks, brand picker | Ask, Recent, Saved charts | team (see client section) |
| Foot | **Brand settings** | About, Brand profile, Goals, Integrations, Data check, Contacts, Notifications, Logins | team |

**Page count (rail items, not counting top bar and foot):** a Meta-only brand has **17** (Home, 5 Business, Meta, Email & SMS, 3 Creative, 3 Calendar, 2 Reports, Requests), 18 in sale season. A brand on all four platforms has **21**, 22 in season. The round 2 brand menu had about 25 (`round2/round2.json` labels 51 to 68; my count).

### What changed against round2.json, and why
- **Group "Results" becomes "Business"** (my call). Each platform now has a "Results" tab, and Cole asked for "an overview of everything top to bottom". Two things called Results would bring back the "is this Meta or everything" question.
- **"By platform" becomes "All platforms > Side by side"** plus the four platform pages. The old page had the platforms as sections (`round2/round2.json` label 14); Cole wants each one to be a place a team works in.
- **Customers tabs use Max's words** and "LTV" (`round3/email-like-max.md:136`). One exception: Max's "Customer Journey" tab is named **What they buy next**, because Cole uses "journey" for ad touch points, which is a different chart (`round3/email-like-max.md` data findings, last point). The touch point chart is **Path to purchase**.
- **Email & SMS** is one rail item with Max's four tabs: Snapshot, Campaigns, Flows, List Growth (`round3/email-like-max.md:116`). Round 2 had three items and "Subscribers".
- **Money leaks is folded** (my call, saves a page). Its Ads and Search terms sections are Google's only suggestions today (`round3/platform-coverage.md:50`, leak finder), so they become Google > Suggestions. Website and Email leaks become one AI strip on Website and on Email & SMS.
- **"Protected ads" is dropped.** The two readers disagree on what the mock meant. `round3/small-facts.md:69` says it is the sale-end switch-off, with the name **Turn off ads when a sale ends** (`:101`). `round3/platform-coverage.md:206` says the mock used it for ads the AI will not cut. So both get plain words: the setting is "Turn off ads when a sale ends" (Meta > Suggestions > Settings), and an ad the AI will not touch gets a **Leave on** chip with the reason.
- **"System status" becomes "Platform status"** under Mobius. The page watches 6 platforms, so "Meta status" would be wrong for it (`round3/small-facts.md:40`, `:58`). Cole's "Meta status" becomes a chip in the Meta page header, with the same chip on Google. TikTok and Amazon can only show a link today (`round3/small-facts.md:65`).
- **The AI has one name.** Placeholder "Locus AI" (`round3/small-facts.md:177`); the name is Cole's call. Tab label "Suggestions" with an AI mark, page title "Suggestions from Locus AI", and a chip on each row saying "Locus AI" or "Your ad rules", because rows are part rules, part AI (`round3/small-facts.md:185-194`).

### The platform workspace (same frame on all four)
- **Header:** platform name and colour, scope chip, status chip ("Meta status: working"), who runs it and their weekly plan in one line. The weekly plan form already treats Meta, Google, Amazon and TikTok as equals (`round3/platform-coverage.md:50`, last block: `checkin.js:42-46`).
- **Shared tabs, same order everywhere:** Live now, Results, Top ads, Suggestions, Load ads, Changes made. A tab the platform cannot fill is not drawn.
- **One last tab for that platform's own reports** (`round3/platform-coverage.md:196-225`):
  - Meta checks: learning, 50-ad count, buyer exclusion check, hook and hold, fatigue, placements, spend limit. Learning and the 50-ad count are not built yet (`round3/platform-coverage.md:50`, special reports).
  - Google > Search terms: search terms and negatives, brand against non-brand. Impression share and Shopping are not read yet.
  - Amazon > Products and Campaigns: ad cost of sales per product, "spend, no orders" filter (`round3/amazon-datadive.md:159`). Ad sales there are Amazon's own figures and must be labelled so.
  - TikTok: nothing special until it is connected.
- **Results tab** holds that platform's spend pace, goal, results per campaign, and a small "works with other channels" card that links to Path to purchase (`round3/journeys.md:178`).

## Where each thing lives

| Thing | Home | Also shown |
|---|---|---|
| Live now | Ads > [platform] > Live now | Ads > All platforms > Live now, grouped by platform, with a filter Status: Live / Scheduled / Ended / All |
| Suggestions (from Locus AI) | Ads > [platform] > Suggestions, sections To decide, Too early, Done, Said no, Settings | Count on Home (team) and on agency Today. Never on All platforms: a different person acts on each platform |
| Load ads | Ads > Meta > Load ads (Ready, Due later, In Meta), team only | Nowhere else. Loading is built for Meta only (`round3/platform-coverage.md:50`, loading block) |
| Top ads | Ads > All platforms > Top ads (platform chip on every card) | Ads > [platform] > Top ads (By ad, By angle, Tests for team) |
| Changes made | Ads > [platform] > Changes made, filter Changed by: Mobius / Anyone | Ads > All platforms > Changes made; last three on Home |
| Spend pacing | Ads > All platforms > Side by side: month ad budget, total and per platform | Each platform's Results tab (its share); Business > This month > Pace (whole business); Calendar > [sale] > Pace |
| Full funnel | Business > Full funnel > Funnel: ads, website, checkout, first order, repeat, email, in one horizontal funnel | Home shows the funnel as one strip |
| Customer journey (touch points) | Business > Full funnel > Path to purchase: top 5 channel paths as chips, touches before buying, New / Returning switch | Card in each platform's Results tab |
| What people buy next | Business > Customers > What they buy next: ranked rows, order 1 to 4, by category or product | Days between orders sits on Repurchase Rate and feeds one line to Email & SMS > Flows (`round3/journeys.md:165`) |
| AI ask button | Top bar "Ask Locus AI" on every page (Ask, Recent, Saved charts) | A "Read this for me" button on each chart card (`round3/welltv-visual.md`, hard rules) |

Path to purchase leads with channel paths, because ad-level paths are thin: the biggest on Dartee was 5 orders in 30 days (`round3/journeys.md:28`).

## Agency menu (all brands picked)

| Group | Rail item | Tabs |
|---|---|---|
| All brands | **Today** | none |
| All brands | **This month** | Pace, Profit, Customers, Sales, Email & SMS |
| All brands | **Benchmarks** | Right now, Last 30 days |
| Ads | **All platforms** | Side by side (one row per brand, one column per platform), Top ads, Live now, Changes made |
| Ads | **Meta** | Suggestions, Live now, Load ads, Changes made, Meta checks (every brand, one row each) |
| Ads | **Google** | Suggestions, Live now, Changes made, Search terms |
| Ads | **TikTok** | Results |
| Ads | **Amazon** | Results, Products, Campaigns |
| Creative | **Production** / **Creators** | Needs someone, All cards / By brand, To review |
| Calendar | **All dates** / **[the sale's name]** | none / Pace, Plan |
| Reports | **To send** / **Shared links** | Due, Sent, Skipped / none |
| Clients | **Client list** / **Requests** / **Meetings** / **New clients** | as in round2.json |
| Mobius | **Billing** / **Margin** / **Team** / **Platform status** / **Playbook** | as in round2.json, Platform status sections Outages, Integrations |

**Agency page count: 23**, the same as round 2. The five old Ads items (Suggestions, Live now, By platform, Load ads, Changes made) are swapped for five new ones (All platforms and four platforms). In the agency view Suggestions is the first tab of a platform, because that is the buyer's morning job. The same rail order is used in both views, so the menu does not move when a brand is picked.

## What a client login sees
- **Sees:** Home, all of Business, Ads > All platforms, each platform the brand uses with the tabs Live now, Results, Top ads, Changes made (only Mobius changes), Email & SMS, Production, Creators (no Discord tab), Library, Calendar, Reports, Documents, Requests.
- **Does not see:** Suggestions, Load ads, Meta checks, Search terms, Tests, Brand settings, Tasks, any "connect to unlock" tile, and Meta's own sales count (team only, `round3/tw-dependency.md:199`).
- **Ask Locus AI:** the plan keeps it from clients (`gameplan.md:1264` as quoted in `round3/small-facts.md:171`), though a client mode exists in code. Cole asked for a Well/AI style button; my call is team first, then clients once answers are checked on a brand with thin data. That is his decision.
- A client count: the same 17 to 21 rail items (22 in season), with at most 4 tabs inside any ad platform.

## How an unused platform is hidden
- A platform's rail item shows for a brand when either is true: Locus is connected to it directly, or it had ad spend in the last 90 days through Triple Whale. The 90 days is my call.
- On last week's data that gives: Meta on 10 brands; Google on Bonk, Dartee, Grunk, Lucky, Party Patch; TikTok on Grunk and Veterinary Formula; Amazon on Bonk, Dartee and Veterinary Formula (`round3/platform-coverage.md:110`).
- With only one platform showing, **All platforms is hidden too**, and the Ads group holds just "Meta". Nothing on the page would differ, so a second page would only raise the question again.
- A hidden platform does not vanish for the team: Brand settings > Integrations lists all four with "Not used" and a switch to show it early (for Lucky's Amazon launch). Clients never see an empty platform.
- In the agency view a platform shows when at least one brand shows it.
- **No Triple Whale** (VetriPaws, Dental Fresh, SpeedIn, `round3/tw-dependency.md:19`): the menu is the same. Each tile carries a source chip and takes the first source the brand has. A tile with no source says "no sales source", never 0 (`round3/tw-dependency.md:187-200`). Today those brands would show Meta spend and delivery only, and Path to purchase would be hidden.

## Why this structure (10 lines)
1. Cole's question was "is this Meta or everything?". Here the path answers it before the page loads: Ads > Meta > Live now, or Ads > All platforms > Live now.
2. It matches the code. Suggestions, loading and pacing read Meta only (`round3/platform-coverage.md:14`), so pages that claimed to cover all ads were wrong, not just unclear.
3. It matches the team. Different people run Meta, Google (Radhesh) and Amazon (Hamza) (`round3/platform-coverage.md:50`, weekly plan block), so each gets one place with their plan, their suggestions and their changes.
4. One frame for all four platforms means one design to build and learn; a new platform is a new data source, not a new menu.
5. Business holds the pages that are never about one platform (`round3/platform-coverage.md:234`): funnel, month, sales, customers, website. That is the "everything works together" view Cole asked for.
6. The funnel and the touch point path sit on one page, because the path is the proof of how the channels hand off to each other.
7. It is smaller than round 2 for the owner: 17 rail items for a Meta-only brand against about 25, and the agency view stays at 23.
8. It scales down cleanly. A Meta-only brand sees one Ads item; nothing empty, nothing greyed.
9. It follows WelLTV where WelLTV is good (Snapshot first, Max's words for email and customers, an AI button everywhere) without its 50 pages (`round3/welltv-visual.md`, the bad list).
10. It does not promise data Locus lacks: a tab only exists when its platform can fill it, and every number names its source.

## Two biggest weaknesses, honestly
1. **Depth moved from the rail into tabs, and the same five tab names repeat on up to five pages.** Meta has seven tabs. A buyer covering Meta and Google must open two Suggestions tabs, and anyone saying "check Live now" has to say which one. Links, Slack posts and the AI must always write the full path. The agency Today page has to carry the cross-platform counts or the morning job gets slower than it is now.
2. **Three of the four workspaces are thin today, so the structure looks more even than the product is.** Meta has 10 of 12 jobs built; Google 2 built and 8 partly; TikTok and Amazon almost nothing (`round3/platform-coverage.md:29`). TikTok is one tab of Triple Whale totals, Amazon is three tabs from Triple Whale, and the rail changes from brand to brand as tabs appear. Related loss: the round 2 Live now page also listed email sends and the site offer (`round2/round2.json` label 12); here those move to Email & SMS > Campaigns and Calendar > Week ahead, so no single page shows "everything live across ads, email and site" except the strip on Home.

## Not checked, and guesses
- I did not re-open code lines; they are cited through the round 3 reports. No screen was opened.
- "Business" as a group word, folding Money leaks, the 90-day rule and hiding All platforms for one-platform brands are my calls and were not tested on a reader.
- Whether Triple Whale holds TikTok or Amazon data per campaign was not checked by the readers, so the Amazon Campaigns tab rests on one Bonk query (`round3/amazon-datadive.md:85`).
- Dartee and Veterinary Formula show Amazon spend but were not on Cole's list; ask Hamza who runs them, and whether he uses Data Dive (`round3/amazon-datadive.md:196`).
- The Synergy brands are "not ours yet" per the 11-20 note, so their platform lists may not matter yet.
