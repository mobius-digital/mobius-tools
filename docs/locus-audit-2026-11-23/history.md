# Locus audit: what Cole has already asked for and decided

Date: 2026-11-23. Read-only research. Nothing was edited, sent or deployed.

How to read the source tags:
- **memory** = a note in `C:/Users/wetzl/.claude/projects/C--Users-wetzl-OneDrive-Apps-Desktop-Mobius-Digital-Mobius-Digital-Tools/memory/` (file name and line given; line numbers count the front matter).
- **from code** = read in this worktree today.
- **from live data** = read from Locus today through `locus_brands` and `locus_get /api/calls/history`.
- **UNVERIFIED** = stated in a note but not checked in code or live today.

Short version:
1. Locus has been restructured 9 times in 10 weeks. Each time the trigger was the same four complaints Cole has today: names, mixed views, no stated purpose, too much on a page.
2. Three of today's complaints are things an earlier pass did on purpose: the purpose line was hidden (10-20), Meetings and Tasks were put back under a brand (10-27), and "Calls" was picked as the name (11-04).
3. The biggest open promise is "Locus replaces Asana and Frame" (cut date Dec 1, not built).
4. "What is live in the ad account" has been asked four times and answered each time with a one-off page outside Locus.

---

## 1) Inventory

### 1a. The decision record (every note and page in this area)

One line each: what it decided, source, who it was for, what is still actionable.

| Date | Note (memory file) | What it decided | Still actionable |
|---|---|---|---|
| 08-20 to 09-11 | `ui-preferences.md` | No browser dialogs. Words not icons. Info icons open on click. Central time only. Explain the number. Hide a control that does nothing. Refresh in place after save. No raw selects. No sideways table scroll at 1440. Every screen subtitle says what the screen is for (line 68). | All of it. Standing rules. |
| 09-12 | `locus-ui-roadmap.md` | Strip of five figures, one main object left, cards right, one verdict sentence, actions in the top bar. Gradient shell in mobius.css. | Layout shape yes. Gradients are superseded (see C). |
| 09-24 | `locus-brand-workspace.md` | "Asana is the only place anyone types." Locus is the memory, not a board. | Superseded 10-13. |
| 10-05 | `locus-customers-ltv.md` | Customers page = LTV to CAC. One definition of AOV and CAC everywhere. | Standing. |
| 10-07 | `locus-hub-plan.md` | "Hub" means the whole app. Rail by question. Locus replaces Triple Whale as the daily screen. | Google and TikTok direct connections still wait on Cole (UNVERIFIED today). |
| 10-07 | `locus-v2-redesign.md` | Graphite look, one accent, fixed channel palette, Inter, tile anatomy. v3 shell cut rail to 6. | Palette is the current standard. |
| 10-08 | `locus-brand-first.md` | A brand is a brand; connections sit on top. Never key on a Meta id. | Standing engineering rule. |
| 10-08 | `simplicity-over-features.md` | Cole's ideas are questions. Do not build every one. Remove clutter. | Standing. |
| 10-08 | `supply-into-locus.md` | Supply folded in as Stock, Buying, Drops. Many old Supply screens cut. | Standing. |
| 10-09 | `locus-restructure.md` | New rail with Brand, Tools, season item. "Locus is for clients too. Do not label pages team only" (line 26). | Standing, but see E. |
| 10-09 | `locus-saas-vision.md` | Build like a product. Clients see everything about their own business. May be sold. | Standing. |
| 10-09 | `lineup-into-locus.md` | Lineup became the Calendar rail item. Countdown ticks itself. | Old Lineup retire date UNVERIFIED. |
| 10-10 | `locus-two-editions.md` | Brand edition and agency edition. A new page is in the brand edition by default. | Standing. This is the rule behind "mixed views". |
| 10-12/13 | `operating-cadence.md` | Monday call 8am. Morning posts 5am (a setting). One morning card per brand. | Standing. |
| 10-13 | `work-in-locus.md` | "Locus owns the work." Calls, Tasks, Production. Asana mirror until Cole cuts it. | Asana mirror still on. Frame still not cancelled. |
| 10-13 | `leak-finder.md` | One ranked leak list per brand. Suggestions, never orders. | Standing. |
| 10-14 | `client-isolation.md` | Nothing from another client, not even an unnamed average (11-05). | Hard rule. |
| 10-15 | `phone-native-feel.md`, `locus-phone-pass.md` | On a phone everything comes up from the bottom. | Standing. |
| 10-17 | `locus-does-everything.md`, `locus-full-control.md` | Locus can write to every connection it reads. | Open grants listed in B. |
| 10-19 | `agency-view.md` | Picker top choice is "Agency view" with its own rail. A picked client shows only its pages. | Partly undone 10-27 (see C). |
| 10-19 | `call-screens.md` | Shared-screen walk-throughs: Monday, Client, Kickoff. Rebuilt 11-03 and 11-10. | Standing. |
| 10-19 | `locus-reporting-audit.md` | One sender (Cole), one post a day to clients. No model writes a line a client reads. | Phases 2 and 3 open. |
| 10-20 | `locus-ux-audit.md` | The kit (lx.css, lx.js). Purpose moved into a "..." menu. | That move is today's "no purpose" complaint. |
| 10-20/21 | `locus-v4.md`, `locus-v4-review-round1.md` | v4 rail. Cole: organisation right, visuals not premium, tiles must open a panel, words too cute. | Tile detail standard only partly met (UNVERIFIED per page). |
| 10-26 | `buyer-list.md` | One cross-brand queue of ad actions. Ahsan stops buying, Cole buys. | Standing. |
| 10-26 | `team-checkin.md` | #daily-checkin with Post my plan / Post what I did / Post my week. | Lives in Slack, not Locus. |
| 10-26 | `cole-operating-week.md` | Cole's fixed week. His tasks become calendar events in blocks. | Standing. "Never propose more categories" (line 39). |
| 10-27 | `client-access-audit-2026-10-27.md` | Clients can be invited. Meetings shown under a brand because Cole "never knows where to go". | Standing. |
| 11-03 | `locus-says-less.md` | Short answers. Card line 1 = Cole's one job. | Standing. |
| 11-04 | `locus-structure-review.md` | Rail: Today, Money, Ads, Products, Make, Calendar, Reports, Clients. Banned names. | This is the menu Cole now finds confusing. |
| 11-04 | `media-buying-system.md` | PLAYBOOK + /buy + /launch + a Yes/No page outside Locus. "Locus port is next." | Not ported. |
| 11-07 | `locus-mobius-only.md` | Locus is for Mobius only. No Lucky business pages, no Whatnot. | Hard rule. |
| 11-09/10 | `call-playbook.md`, `call-system-rework.md` | One process for team, client, creator calls. Layout "E opener + A". Pictures not tables. One comparison. | "After Dec 1" list not built. |
| 11-18 | `launch-board-sop.md`, `feedback-game-plan-page-format.md` | Visual pipeline per brand against Meta. Answer first, detail folded. | Exists only as an artifact page. |
| 11-19 | `client-report-pages.md` | Hand-built client pages on a public Locus link. | Standing. |
| 11-20 | `slack-noise-cut-2026-11-20.md` | Locus posts only asks, once per change. | Standing. |
| 11-22 | `creator-graduate-sop.md`, `war-room-standing.md` | Locus suggests, Cole approves. Nothing auto-scales. | Standing. |
| 11-23 | `locus-audit-2026-11-23.md` | Today's ask. Mock menu published. Nothing built. | Waiting on Cole. |

### 1b. Review and plan pages in the repo (from code, `docs/`)

- `docs/locus-hub/plan.md`, `spec-v2.md`, `product-map.md`, `editions.md`, `mocks-v2.html`, `mocks-structure.html`, `mocks-calendar.html`, `mocks-supply.html`, `research-*.md`: the 10-07 hub plan and v2 spec. `editions.md` is the written rule for what a client sees.
- `docs/handoffs/locus-structure-audit.md` and `locus-structure-audit-step1.md`: the 10-09 restructure audit and reasons.
- `docs/locus-audit/index.html`: the 10-20 UX audit.
- `docs/locus-v4/index.html`, `review-2026-10-21.html`, `goals-and-ad-calls.html`: v4 design and Cole's first walkthrough.
- `docs/handoffs/work-in-locus.md`, `work-calls-tasks-production.md`, `production-v2.md`, `phone-pass.md`, `morning-card.md`, `leak-finder.md`, `lineup-audit.md`, `supply-audit.md`: the per-feature handoffs.
- `docs/operating-cadence-2026-10-12.md`, `docs/cole-week.html`, `docs/client-reporting-how-it-works.html`, `docs/locus-brand-first-plan.html`.
- Only one file in `docs/` mentions a PRD: `docs/handoffs/lineup-audit.md`. There is no single Locus PRD. The closest thing is `docs/locus-hub/spec-v2.md` plus `profit/CLAUDE.md` (4,841 lines) and `account-health/CLAUDE.md` (3,014 lines).
- `docs/call-system-rework.html` is named in memory but is not in this worktree's `docs/` listing. UNVERIFIED where it lives.

### 1c. The menu those decisions produced (from code, `profit/index.html:5294-5311`)

| Rail item | Tabs |
|---|---|
| Today | Morning, Leaks, Day check |
| My work | My work |
| Money | Month, P&L, Customers, Store, Site, Email, Search |
| Ads | Calls, Updates, Launch, All, Meta, Google, TikTok, Trybe, Tests |
| Products | Stock, Buying, Drops |
| Make | Pipeline, Studio, Library, Inspiration, Social, Brand |
| Calendar | Calendar, Season |
| Reports | Daily, Weekly and monthly, Dashboards, Requests (client login only) |
| Clients | Meetings, Tasks, Requests, Client meeting |
| Tools | Calculators, Platform status, Guide, Agency economics, Team workload, Team scorecard |

That is 10 rail items and 44 first-level tabs, before the switches under Meta, Google, Social, Brand, Season, Studio and Tests.

---

## 2) Per view: what the past decisions say each view should hold

**Agency view (all brands, team).** Decided 10-19 (`agency-view.md:11-17`): everything that is agency lives here and only here. From code today the agency-only set is small: Agency economics, Team workload, Team scorecard, plus three old ids (`index.html:5414`). 27 pages are "both" (`index.html:5415`).

**One brand picked (team).** Decided 10-19: only what belongs to that client. Changed 10-27: Meetings and Tasks also show under a brand (`index.html:5419-5421`), because Cole kept getting bounced to Agency view. So today a picked brand shows a rail item called **Clients** holding Meetings, Tasks, Requests and Client meeting. This is the exact thing Cole called confusing on 11-23 (`locus-audit-2026-11-23.md:13`).

**Client login.** Decided 10-10: everything for its own brand. From code the only blocked pages are My work, Launch, Agency economics, Team workload, Team scorecard, Meetings, Tasks, Client meeting (`index.html:5386`). Clients do see Ads > Calls read only (`locus-structure-review.md:20`), Pipeline as "Needs you + Coming up", the War Room read only, Products, Social, Brand, Calculators, Platform status, Guide.

**Shown in the wrong view, judged against Cole's own rules:**
- The rail item is named "Clients" while a single client is picked. The name only makes sense in Agency view. (from code, `index.html:5309`)
- Tools mixes brand tools (Calculators) with agency pages (Agency economics, Team workload, Team scorecard) in one tab row. (from code, `index.html:5310`)
- Requests exists twice: under Clients for the team and under Reports for a client (`index.html:5308-5309, 5419`). Same page, two homes, two mental models.
- Today > Leaks and Day check are in "both" views. Day check's "accounts we run" sign is stripped for clients by the server (`client-isolation.md:22`), so that is safe, but the page reads as a team page. UNVERIFIED how it looks on a client login today.
- `TAB_WHO` prints who each page is for (`index.html:3774`). Cole said on 10-09 not to label pages "team only". On 11-23 he asks for the views to be separated. See E.

---

## 3) Problems

### A) Standing rules any redesign must obey

**Names**
1. Never say Marketing, Work, Accounts, Buyer list or Today's calls for a place in Locus. (`locus-structure-review.md:16`)
2. Never bring back Settings > Connections, Copy desk, Creative > Brand, or Yesterday. (`locus-restructure.md:20`)
3. "Hub" means the whole app. The creator link is "the creator link". (`locus-hub-plan.md:15-16`)
4. Ravo, never "Robbo". (`mobius-team.md:12`)
5. Plain words, never cute. Revenue, Ad spend. No "Banked". (`locus-v4-review-round1.md:15`)
6. Use the media buyer's own terms: CPA, ROAS, CAC, new customer AOV, 90-day LTV. Do not dumb them down. (`ui-preferences.md:21-26`, `call-system-rework.md:23`)
7. Name what a thing counts. "Orders from repeat buyers", not "Repeat share". (`ui-preferences.md:46`)
8. Never label a set with a superlative. (`ui-preferences.md:51`)
9. No em dashes anywhere. (MEMORY.md index)
10. Central time only. Never UTC, PT or ET. (`ui-preferences.md:38`)

**Layout and interaction**
11. Pop-outs, never new pages. Pop-ups, not side drawers (10-24, `profit/CLAUDE.md:4481`; `call-system-rework.md:15`).
12. Pictures, not tables. ONE comparison (last week). Fold detail. (`call-system-rework.md:23`)
13. Every tile or card opens a panel with the day-by-day line, a breakdown and the definition. (`locus-v4-review-round1.md:14`)
14. Each screen says what it is for in one sentence a new person understands. (`ui-preferences.md:68`)
15. First question above the fold. One verdict sentence per screen. (`locus-v2-redesign.md:13`, `locus-ui-roadmap.md:13`)
16. No browser `prompt()` or `alert()`. In-app modal with an explanation line. (`ui-preferences.md:13`)
17. Words on controls, not bare icons. Info icons open on click. (`ui-preferences.md:17`)
18. A control that does nothing must be hidden. (`ui-preferences.md:49`)
19. Save refreshes in place. No scroll jump. (`ui-preferences.md:53`)
20. No raw select boxes. No sideways table scroll at 1440. (`ui-preferences.md:65-66`)
21. No counters or badges that read like homework. Near-zero-click for the buyer. (`ui-preferences.md:27`)
22. Pointer cursor only on clickable things. (`call-system-rework.md:23`)
23. Placeholders say "Type ...". Cole read example placeholders as real content. (`call-screens.md:20`)
24. Every box says what it is and where the numbers come from. (`call-screens.md:20`)

**Look**
25. Locus v2 palette only. No gradients, no washes. (`call-system-rework.md:23`, newest rule on look)
26. Graphite neutrals, one accent for chrome, Inter with tabular numbers. (`locus-v2-redesign.md:13`)
27. Cost categories get distinct hues. Never greys, never red or green for a category. (`locus-v4.md:16`)
28. Charts: thin strokes, 2 to 4px radius, numbers in the chart, visible scale, legend on one line. Receipt rows instead of filled horizontal bars. (`locus-v4-review-round1.md:13`, `:26`)
29. Hi-fi clickable mocks for review. Cole will not read word pages. (`call-system-rework.md:19`, `ui-preferences.md:60`)

**Phone**
30. Under 720px every menu, picker and panel is a bottom sheet. Audit every sheet, not only page bodies. (`phone-native-feel.md:18-20`)

**Data**
31. Every attributed number on every surface is Triple Whale. Only spend and delivery come from the platform. (`tw-attribution-always.md`)
32. Judge the ad set first. (`adset-first-rule.md`)
33. Paid orders only. Drop $0 and sample orders. (`locus-restructure.md:22`)
34. One definition of AOV and CAC everywhere. (`locus-customers-ltv.md`)

**Clients**
35. A client gets every page for its own brand by default. (`locus-two-editions.md:11`)
36. Nothing from another client. No cross-brand average or count, named or not. (`client-isolation.md:22`)
37. A client never sees header actions unless opted in. A client reads, the team acts. (`locus-v4.md:17`)
38. No model writes a line a client reads. (`locus-reporting-audit.md:24`)
39. Client messages are drafts. Cole sends. (`how-cole-decides.md:20`, MEMORY.md)
40. Client links must open without a team login, or the client must be invited first. (`media-buying-call.md` step 4)

**Scope and behaviour**
41. Locus is for Mobius only. No Lucky business pages, no Whatnot. Ledger stays separate. (`locus-mobius-only.md`)
42. Simplicity over features. Say no. Remove clutter. (`simplicity-over-features.md`)
43. Locus suggests, a person decides. No auto-scale, no auto-cut, no auto-moved goals. (`war-room-standing.md`, `creator-graduate-sop.md:39`, `adset-first-rule.md`)
44. Slack: only asks, once per change. Any new post must fit an existing surface. (`slack-noise-cut-2026-11-20.md`, `locus-reporting-audit.md:20`)
45. Never propose more categories for Cole's week. (`cole-operating-week.md:39`)
46. New page checklist: put it in AGENCY_ONLY, VIEW_BOTH or leave as a client page; add client routes to CLIENT_RULES in both brandguard copies with a test line. (`agency-view.md:21`, `client-access-audit-2026-10-27.md:20`)
47. Do not move the menu on the team during Black Friday week. Mock each page and get Cole's yes first. (`locus-audit-2026-11-23.md:27`)

### Problems found against those rules (from code unless marked)

- **Purpose line is hidden.** `profit/lx.css:37` sets `.ph > div > .ph-sub{display:none}`. This breaks rule 14. It was done on purpose on 10-20 (`locus-ux-audit.md:12`).
- **21 pages have no purpose text at all** in `TAB_PURPOSE` (`index.html:3648-3752`): morning, month, website, search, adupdates, channels, production, library, inspo, warlive, warplan, requests, calls, tasks, ccall, guide, campaigns, adcreative, changes, mtoday, mbrowser.
- **"Calls" still means two things.** The Ads tab label is "Calls" (`index.html:5304`). On 11-10 Locus-wide labels were changed to "meetings" and "moves" (`call-system-rework.md:23`) and the crumb already says "Today's moves" (`index.html:3756`). The tab label was never changed. Cole's "Calls reads like a meeting" is this leftover.
- **A banned name is still in the code.** `TAB_CRUMB.buyer` is `['Ads', 'Buyer list']` (`index.html:3756`) and the v4 override does not replace it. UNVERIFIED whether the crumb shows on screen.
- **Stale crumbs.** Stock, Buying and Drops crumb to "Money" (`index.html:3768`) but live under Products. `calc` crumbs to "Scenarios" but the tab says "Calculators". `amb` crumbs to "Trybe / Briefs".
- **Phone bar does not match the rail.** The bottom bar is Home, Ads, Ask, Clients, Store (`index.html:2403-2410`). "Home" and "Store" are not rail items any more. UNVERIFIED how the mapping behaves on a phone today.
- **Meeting screens show every date as "not confirmed".** `profit/callscreen.js:1261-1262, 1470, 1473` test `e.confirmed`. Memory says the field never exists (`locus-audit-2026-11-23.md:19`). Field absence UNVERIFIED in the worker today.
- **Meetings do not get finished.** From live data, of the last 30 call rows: 5 finished (2 by Cole, 3 by the noon auto-finish). 0 of 12 creator calls ever finished. 11 client calls from Nov 9 to Nov 16 are still "live". One row (Grunk 11-16) has a finish time but status "live". The loop "Finish sends everything where it lives" mostly does not run.
- **Too long.** Money has 7 tabs and Ads has 9 before sub-switches. Cole's rule 15 says first question above the fold.
- **Brand list has clutter.** From live data `locus_brands` returns 12 active brands. The Golf Sock is active with no Slack channels (memory says it is paused). SpeedIn has no Meta account. Harborline Supply is inactive with nothing connected.

---

## B) Every past Locus request or decision still open or half built

Grouped by how much it matters for today's ask. All from memory unless marked.

**Replace outside tools (the heart of "everything inside Locus")**
1. Cut the Asana mirror. Cole's switch in Agency settings > Integrations. Target Dec 1. "Needs a plan for what replaces each Asana flow." Not built. (`call-system-rework.md:23`, `work-in-locus.md:46`)
2. Cancel Frame after a parallel run. Review lives in Locus since 10-14. Not cancelled. (`work-in-locus.md:25`)
3. Files never land on Production cards and cards do not move to Live when loaded. (`media-buying-call.md`, call 11-09 follow-up)
4. Port the media buying brain into Locus: the morning read should run PLAYBOOK.md and the same card shape. Not done. The Yes/No page is still a Claude artifact. (`media-buying-system.md:23`)
5. Locus cannot create campaigns and has no end-date write. Campaign builds still happen in Ads Manager. (`media-buying-call.md`, Grunk Racing 11-13 and call 11-11)
6. Team check-in lives in Slack modals and a Slack canvas. Cole rejected a Locus page for it on 10-26. (`team-checkin.md:22`)
7. Old Lineup app: "retire after a week" (10-09). UNVERIFIED whether retired.
8. Triple Whale still feeds store money. Moving store data to Shopify waits on the Mobius Shopify app review, submitted 11-15. (`locus-restructure.md:24`, MEMORY.md)
9. Google and TikTok direct connections wait on Cole's developer tokens. Shopify app is read only. Meta token lacks two permissions. I&G Google Ads link is the MCC id. (`locus-hub-plan.md:11`, `locus-full-control.md:12`) UNVERIFIED today.

**Call and meeting system**
10. "After Dec 1" list: 5am personal DM, pin emoji = task, leaderboard, report on the call's skeleton, B-roll library. (`call-system-rework.md:17`)
11. Brief numbering fix: New brief takes the board's filtered brand. (`call-system-rework.md:22`)
12. Strategist map wrong for Dartee and Yak (says Ahsan, Noma runs them). (`call-system-rework.md:20`)
13. Not built on the call screen: goal card, client requests link, TikTok row. (`call-screens.md:20`)
14. "For the client" box per brand so This week needs no AI tidy. (`locus-reporting-audit.md:24`)

**Reports**
15. Reporting audit phases 2 and 3: human "Next" line with 7-day expiry, report page of 4 numbers, one chart, 3 lists. (`locus-reporting-audit.md:17-18`)
16. "Our read" from the call at the top of every client report. Asked 11-23. Today the summary is AI from numbers. (`locus-audit-2026-11-23.md:20`)
17. One funnel everywhere. Today there are six funnels from three sources. Weekly and monthly reports have none. (`locus-audit-2026-11-23.md:17`)
18. No quarterly report exists. (`media-buying-call.md`, Bonk Amazon note)

**Design debts Cole named**
19. Tile detail standard: tiles opened nothing on Brief, Customers, Store, Site, Accounts, Season (10-21). UNVERIFIED which are fixed.
20. One shared ad card. The Ads gallery, Updates, dashboards, reports and the call screen each draw their own. (`call-system-rework.md:13`) Partly fixed 11-10. UNVERIFIED.
21. Clarity: numbers and a link out, no heatmap inside Locus. Linked on 3 brands only. (`locus-audit-2026-11-23.md:18`)
22. Inspiration needs all angles, not only season. (`locus-v4-review-round1.md:20`)

**Brand settings and data**
23. Grunk margin is 0.83 in Locus (too high) and fixed costs are empty. (`media-buying-call.md`, call 11-11)
24. Locus judges Dartee on 2.0x, not 2.5x. (`media-buying-call.md`, call 11-12)
25. Meta platform goal per brand is still to be set with clients, which is why calls stay high. (`ad-calls-v2.md`)
26. Dartee GA4 reads the wrong property. (`call-system-rework.md:23`)
27. `/api/buyer-list/disagree` refuses rows that are not Locus rule rows. (`media-buying-call.md`, calls 11-11 and 11-13)
28. Remove Ahsan from accounts he no longer works on. (`ahsan-access-trim.md`, MEMORY.md)

**Untested live**
29. A real batch create to Meta from Production. Multipart upload against real R2. First live write of several connection kinds. (`work-in-locus.md:39`, `locus-full-control.md:13`)
30. Signed-in live check of the menu as a real client. Both Chromes were signed out. (`locus-structure-review.md:24`, `client-access-audit-2026-10-27.md:17`)

**Waiting on Cole**
31. Reaction to the 11-23 mock menu. Well Copy's left menu still unseen; a screenshot was asked for. (`locus-audit-2026-11-23.md:24`) Note: a `welltv-dl` folder now exists in the audit scratchpad, so another agent may have this. UNVERIFIED.

---

## C) Past restructure attempts and why each one changed

| # | Date | The menu | Why it was built | Why it changed |
|---|---|---|---|---|
| 1 | 09-08 to 09-12 | Side rail. Overview, Profit, Plan, Brief, Reports, Customers, Meta. | Cole liked seven deck mockups better than the live app. | Looked flat next to his Showroom app. |
| 2 | 10-04 | Rail grouped by WHEN you use it. Every page says who it is for. Role filter. | Pages felt unowned. | Role filter removed 10-08. |
| 3 | 10-07 | "The hub". Rail by question, collapsible groups. | Replace Triple Whale as the daily screen. | Same night: "no real substance, doesn't look modern." |
| 4 | 10-07/08 | v2 graphite, then v3 shell: 6 items (Home, Ads, Email and SMS, Store, Creative, Reports). | "Compete with Triple Whale." | Home became a dumping ground. The buyer had no daily page. Settings confusing. |
| 5 | 10-09 | The restructure: Home, Ads, Email and SMS, Store, Products, Creative, Brand, Reports, season item, Tools. Three passes in one day. | Cole signed off an audit page. | Day check drifted from his stated goal (Breezeway). Goals moved twice. |
| 6 | 10-13 | Work in Locus: four passes in one day (Work > Calls + Action items, then one page, then Calls / Tasks / Production). | "Locus owns the work." | "'Work' meant nothing." "Calls and tasks should be separate." Lists too long. |
| 7 | 10-19 | Agency view with its own rail. Work only in Agency view. | "All clients" read like every client's pages stacked. Work under one client confused him. | 10-27: Meetings put back under a brand because he "never knows where to go". |
| 8 | 10-20/21 | UX audit kit, then v4: Today, Money, Ads, Make, Calendar, Reports, Work. Then pass C added Marketing and Products. | The audit read as "a few small changes". He wanted "holy cow, not the same app". | "Organisation good, visuals not premium, words too cute." |
| 9 | 11-04 | Structure review: Ads (was Marketing), Clients (was Work), Calls (was Buyer list), Launch. | "What is the point of Ads > Meta ads if there is a Buyer list? Where is Google?" | 11-23: labels unclear, views mixed, no purpose, pages too long. |

**Patterns worth not repeating:**
1. **Renaming without re-homing.** Work became Clients. Buyer list became Calls. Marketing became Ads. The grouping under the name stayed the same, so the confusion came back with a new word.
2. **Same-day build after a "yes" to a page.** Attempts 5, 6 and 9 each shipped the day Cole said yes, and each needed two to four passes. He approves a look fast and finds the problems when he uses it.
3. **Word pages instead of clickable mocks.** He approved text he had not really pictured. He said so on 11-09: "I need to see it physically laid out."
4. **Chrome before content.** The 10-20 kit changed headers and menus. He saw "a few small changes".
5. **Drifting from his stated goal.** Day check (his goal was Breezeway's one answer) and "creative review call" (invented, he meant kickoff). Lesson already written down: restate the goal in his words first (`locus-restructure.md:28`).
6. **Fixing one confusion by duplicating a page.** Meetings and Tasks in both views. Requests under two rail items. Tasks under Home and under Work.
7. **Hiding help to look clean.** The purpose line went into a "..." menu on 10-20 and became today's complaint.
8. **Each pass added tabs, none removed any.** 6 rail items on 10-08, 10 today.

---

## D) The team: who uses Locus for what

From memory. Marked where live data confirms.

| Person | Role | Daily | Weekly | Where in Locus |
|---|---|---|---|---|
| **Cole** | Owner. Also the media buyer since 10-26. | 5:00 Start (morning card in Slack). 5:30 to 6:30 Buy block: Ads > Calls, Do or Skip, all brands. 6:30 to 7:00 Trybe creators. Sends client dailies himself. | Mon 7:00 week plans, 8:00 team meeting on the Monday screen, client calls 9:30 to 1:30. Mon `/buy all`. Thu `/launch all`. Wed is Mobius Promote and Build. Fri plan. | Today, Ads > Calls, Launch, Trybe, Clients > Meetings, Season War Room, Reports. Uses an iPhone a lot. Much of his real buying runs through Claude chat pages, not Locus screens. |
| **Ahsan** | Creative strategist only (dropped buying 10-26). Lucky and others. | #daily-checkin plan and wrap-up in Slack. Briefs in Make > Pipeline. | Posts "my week" before the Monday call. Runs brief kickoffs. Gets the Lucky creative note each buying call. | Pipeline, Tests, Inspiration, Brand. Complains about AI clutter. |
| **Noma** | Creative strategist. Runs Dartee and Yak. | Same as Ahsan. | Same. Was the only one posting a plan before 8am on 11-09. | Same pages. Asked for a "My work" page. |
| **William** | Graphic designer. | Check-in: still finishing, today's main goal. Works Pipeline cards, uploads versions, Review. | No week post. His week = Production cards. | Make > Pipeline only. |
| **Ravo** | Video editor. | Same as William. | Same. | Make > Pipeline only. |
| **Radhesh** | Google buyer (outside). | None. | One focus per brand in the week post. | Ads > Google at most. Access UNVERIFIED. |
| **Hamza** | Amazon (Slack Connect guest). | None. | One focus per brand by DM. | Likely none. UNVERIFIED. |
| **Fela** | Ice & Gold client. Runs her own media buying since 11-20. | | | A client who acts like a buyer. The "client reads, team acts" rule does not fit her. |
| **Clients** | Nick (Grunk), James and Justin (Dartee), Rob and Makenna (Yak), Vince and Floyd (Bonk), Vinny (Synergy), Harish (VetriPaws). | Read the daily in Slack. | Monday client meeting on the shared screen. | 13 invites sent 11-04 (MEMORY.md). Updates page, Requests, Pipeline review, site reviews, Calendar dates. How many actually sign in is UNVERIFIED. |

From live data: the Monday call ran on 11-16 (Cole finished it) and 11-23 (auto-finished at noon). Client meetings were opened for Dartee, Bonk and Grunk on 11-23. Creator calls were opened on 11-09, 11-10 and 11-16 and none was finished.

What this means for the menu: there are really four daily users with four different jobs. Cole buys and approves. Strategists plan and brief. Makers work cards. Clients read and approve. Nobody needs 44 tabs.

---

## E) Contradictions between past decisions and today's ask

1. **"Clients see everything" (10-10) against "agency and client view are mixed" (11-23).** Both can hold. The access rule stays. What must change is the layout: a client login should never see a rail item whose name is about the agency ("Clients", "Team workload" row). Decide it as: same pages, different menu.
2. **"Do not label pages team only" (10-09) against "separate the views" (11-23).** The newer ask wins, but keep the spirit: separate by menu, not by badges on pages.
3. **"Work only in Agency view" (10-19) against "Meetings under a brand" (10-27) against "Clients > Meetings, Tasks, Requests confuses me" (11-23).** Three positions in five weeks. The need behind all three is one thing: "where do I go to run this brand's client meeting". Solve that with one obvious button on the brand's first page, not with a rail item.
4. **"Never say Work" (11-04) against the 11-23 proposed menu, which has a group called Work.** The proposal breaks a standing ban. Cole also said on 10-13 that "Work" meant nothing. Pick another word before showing him again.
5. **"Calls" was the approved name (11-04) and is now the complaint.** "Moves" was introduced 11-10 but only half applied. Finish that rename or pick a plainer one ("What to change today").
6. **Purpose line: required (09-11), hidden (10-20), missed (11-23).** Restore it. The 10-20 reason was a clean header. One short line is cheap.
7. **"Simplicity over features" against "think of everything, run everything in Locus".** The audit must end with fewer places, not more. Every "build new" needs a matching "remove".
8. **"Asana is the only place anyone types" (09-24), "Asana stays" (10-12), "Locus owns the work" (10-13), "replace Asana and Frame" (11-09).** The newest wins and matches today's ask. But the mirror is still on and no cut plan exists. Until it is cut there are two copies of every task.
9. **"Locus is Mobius only" (11-07) against "EVERYTHING".** Everything the agency does, yes. Lucky's own business, Whatnot and the Ledgers, no.
10. **"No model writes a line a client reads" (10-19) against "our read from the call on every client report" (11-23).** Only consistent if the read is typed or approved by a person on the call screen. An AI summary of the transcript would break the rule.
11. **Gradients (09-11) against "no gradients or washes" (11-10).** Newer wins. WelLTV's look should be checked against this before borrowing from it.
12. **"Pop-outs, never new pages" (11-09) against "anything that leaves the call opens a new tab" (11-03) and "pop-ups, not side drawers" (10-24).** Order of preference today: centred pop-up, bottom sheet on phone, never a side drawer, never a new tab.
13. **"Pictures, not tables" against "all the data I ever wanted" and Asana-grade dense boards.** Resolve as: picture first, table behind a click.
14. **"A client reads, the team acts" against Fela and against clients editing goals and Supply.** There are already exceptions. The rule needs a per-brand "this client runs their own ads" switch or it will keep being patched.
15. **"Locus suggests only" against "I do not want to be the media buyer" (11-18).** Both are true. He wants fewer decisions, each one a clear Yes or No with the picture. The War Room Approve cards are the model he picked.
16. **Media buying lives in Claude skills and artifact pages, not in Locus.** That is the largest single gap against "everything inside Locus". Every weekly call since 11-04 was run and applied from chat.
17. **Timing.** The standing note says do not move the menu during Black Friday week. Today is Nov 23. Anything visible to the team should wait for Dec 1.

---

## 4) Data we have but do not show, and work still done outside Locus

**"What is live in the ad account right now"** has been asked four ways:
- 11-04: Launch check, Ready cards against Meta. In Locus, text lines. (`locus-structure-review.md:18`)
- 11-18: visual pipeline per brand against Meta. Built as a Claude artifact, re-run by `/launch all`. (`launch-board-sop.md`)
- 11-18: game plan page: per phase launched, paused, added, live now. Artifact. (`feedback-game-plan-page-format.md`)
- 11-22: War Room brand tile opens sale campaign sets and ads. In Locus, season only.
The data exists (`meta_live`, the ad wall, `/api/buyer-list/ready-check`, `/api/standing/brand`). There is no always-on page that shows campaign, ad set, ads on, ads paused, ads scheduled, as pictures.

**Still done outside Locus (from memory):**
- **Ads Manager:** create campaigns and ad sets, set end dates, creator partnership ads, exclusions on Grunk.
- **Claude chat + artifact pages:** the weekly buying call, the launch board, game plans, client report pages, the ad tracker (`ad-tracker.md`).
- **Slack:** daily check-in, week post, client dailies (Cole sends), client update drafts, Discord and Trybe creator messages.
- **Asana:** mirror of every brief and card. Team still opens it.
- **Frame:** file folders that the brief links to. `frame-pull` often pulls the wrong files.
- **Google Calendar:** Cole's blocks and task events (Locus writes them, he reads them there).
- **Klaviyo:** building emails and flows. Locus can change status and schedule (card only).
- **Shopify:** theme pushes, discounts, pages. Locus app is read only.
- **Triple Whale:** still the source for store money and Amazon orders.
- **ChatGPT:** image remakes for ads.
- **Fireflies:** records calls. Locus reads them.

**Data stored but thinly shown:** 188 Triple Whale metrics a day per brand (`locus-v2-redesign.md:10`), `tw_orders` 400 days, Clarity numbers, the leak list, the Change Log with undo, creator-move suggestions, the week plans (`weekplan:<monday>`), check-in history.

---

## 5) Recommendations

Size: S = under a day, M = a few days, L = a week or more.

**Rename**
1. Ads > "Calls" to a word that cannot mean a meeting. Finish the 11-10 "moves" rename or use "To do today". Reason: half-done rename is the source of the complaint. **S**
2. "Clients" rail item under a picked brand: do not show that word there. Reason: it only makes sense in Agency view. **S**
3. Do not use "Work" in the new menu. Reason: banned 11-04, "meant nothing" 10-13. **S**
4. Fix stale crumbs (Buyer list, Money > Stock, Scenarios). Reason: banned and wrong names still in code. **S**

**Restore**
5. Show the purpose line again and write the 21 missing ones. Reason: his rule since 09-11, hidden 10-20, missed 11-23. **S**

**Move**
6. Agency economics, Team workload, Team scorecard out of Tools into an Agency-only group. Reason: agency pages mixed with brand tools. **S**
7. One Requests page, one home. Reason: same page under two rail items. **S**
8. "Run this brand's client meeting" as one button on the brand's first page. Remove Meetings and Tasks from the brand rail. Reason: ends the 10-19 / 10-27 / 11-23 flip-flop. **M**

**Merge**
9. Launch check + launch board + game plan + War Room drill-in into one "Live now" page per brand: campaign, ad set, ads as pictures, on / paused / scheduled. Reason: asked four times, answered four different ways. **L**
10. One funnel component used on the call screen, reports, Site and Morning. Reason: six funnels, three sources. **M**
11. One ad card and one ad pop-up everywhere. Reason: five copies drift. **M**

**Split**
12. Money (7 tabs) into what the store earns and where it comes from. Ads (9 tabs) into decide, see, and creators. Use sub tabs, not more rail items. Reason: pages too long, first question not above the fold. **M**

**Remove**
13. Old ids and escape hatches (`actions`, `meetings`, `monday`, "Old layout" button, `pf_v4=0`). Reason: dead paths confuse search and the Strategist's page map. **S** UNVERIFIED which are still reachable.
14. Clean the brand list (Golf Sock, Harborline Supply). Reason: live clutter in the picker. **S**

**Build new**
15. Asana cut plan: one line per Asana flow and what replaces it, then flip the switch. Reason: promised for Dec 1, two copies of every task until then. **M**
16. The buying call inside Locus: PLAYBOOK-driven read, Yes / No cards with pictures, apply on yes. Reason: the weekly call has run from chat since 11-04. **L**
17. A role start page: Cole (approve), strategist (plan and brief), maker (my cards), client (read and approve). Reason: four real users, 44 tabs. My work is the start of this. **M**
18. "Client runs their own ads" switch per brand. Reason: Fela breaks the reads-only rule. **S**
19. Auto-finish for client and creator meetings older than 2 days, and fix the Grunk 11-16 half-finished row. Reason: live data shows 0 of 12 creator calls finished. **S**

**Process (so attempt 10 is the last)**
20. Clickable mock with real data before any build. One page at a time. Reason: patterns 2 and 3 in section C. **S each**
21. Every "build new" names what it removes. Reason: rail went from 6 to 10 items in six weeks. **S**
22. Ship after Dec 1. Reason: standing note, Black Friday week. **S**
