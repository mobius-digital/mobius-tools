# Round 6: every step from now to the new Locus being live

Date: Tue 2026-11-24, written about 2:15pm Central. Read only: nothing was changed anywhere except this file.

This replaces the dates in `round5/buildlist.md` (Dec 5, Dec 9, Dec 15). The build is **today and tomorrow**. Where this file and the round 5 list disagree, this one wins. The menu is the round 6 menu (`round6/agency-needs.md` section 4), 93 screens.

Marks: **[V: source]** = checked today. **[NV]** = not checked. "My pick" = Cole has not said yes.

Read for this: `round5/buildlist.md`, `round6/agency-needs.md`, `round6/creative-analysis.md`, `round6/meeting-today.md`, `round6/amazon-access.md`, `round5/shopify-app.md`, `round5/welltv-gap.md`, `round4/tw-pixel.md`, `round4/integrations.md`, the mock folder listing, `profit/index.html` (flag and menu code), `git` and `gh` for the War Room branch. No mock and no live page was opened in a browser for this file.

---

## The plan in 8 lines

1. Cole says yes to 10 things (section 1). Nothing is built before that.
2. Today, first: the War Room branch goes into `main`, so no later deploy can undo the Nov 24 rule.
3. Today, afternoon: 7 screens get a mock (section 2). Everything else is a copy of a layout that is already mocked.
4. Today, by evening: one agent builds the shell and the shared look. It goes first and alone.
5. Tonight: 15 page packages and 6 worker packages are built in parallel, each in its own worktree, each owning its own files.
6. Wed 7am, noon, 5pm: Cole gets a page of screenshots, each next to its mock. He says yes or lists changes.
7. Wed evening: Cole flips the switch for himself and the team. Clients stay on the old Locus until Tue Dec 1 (my pick).
8. Thu Nov 26 to Mon Nov 30: no merges except fixes inside the new folder. The War Room check-ins keep running untouched.

---

## 1. APPROVE (10 yes or no, my pick in brackets)

| # | Question | My pick |
|---|---|---|
| 1 | **War Room first.** Merge branch `claude/mer-raise-strategy-3387a0` into `main` today, between two check-ins, tests first, before anything else merges? It is 12 commits ahead of `main` with no pull request [V: git rev-list, gh pr list, 2:10pm] | **Yes** |
| 2 | **The menu.** Freeze the round 6 menu: 93 screens, Money leaks and Benchmarks cut, Creative > What works added, steps for meetings? (`agency-needs.md` section 4) | **Yes** |
| 3 | **The look.** Freeze `look.css` and the page rules: each main chart on its own full width row, small cards side by side only, uniform cards in all-brands views, one takeaway strip, a source chip, each ads and path page names its platforms? | **Yes** |
| 4 | **The mock set.** The 38 mocks in the scratchpad (as redone at 2:00pm) are the reference, plus the 7 new ones in section 2. Every other screen is built from a mocked layout with no drawing first, and you judge it from the built screenshot? | **Yes** |
| 5 | **Wording.** ROAS for one platform, campaign or ad; MER for the whole store. "Locus AI". Tab names Suggestions, Live now, Top ads, Changes made, Load ads. What works tabs: On screen, Landing pages, Copy, Angles, Tests. One quiet "See as client" button, no Team / Client switch? | **Yes** |
| 6 | **Meetings.** Steps in a bar across the top, nothing on the left, 8 steps per brand (Last week, Store and customers, Meta, Google, Amazon, Email and SMS, Creative, Decide), every block of today's Dartee walk-through kept, the three typed boxes brought back (Tell the client, Notes for the team, Ideas). The old meeting stays one click away until one Monday has run on the new one? | **Yes** |
| 7 | **Black Friday cards.** 2 per row on a laptop, 3 per row on a TV. This week it ships only if it can be done as layout (CSS) with no edit to `desk.js`. The full card redraw waits until Dec 5? | **Yes** |
| 8 | **Worker changes this week.** New routes only, in new files, no cron change, one deploy Wed before 7am Central, after question 1 is done. If no: the pages that need them (What works > Landing pages and Copy, Path to purchase, What they buy next, Amazon, List Growth) show "coming" until Dec 5 | **Yes** |
| 9 | **The switch.** New Locus merges to `main` behind a switch, default off, starting tonight. Cole and the team switch on Wed Nov 25 evening. Clients switch Tue Dec 1, after Cyber Monday. "Old Locus" stays in the account menu until Dec 15? | **Yes** |
| 10 | **Small rules.** Pinned: 5 per person, saved in the browser for now, off for client logins. A client login gets "Read this for me" on charts, not the Ask chat. Path to purchase and What they buy next lead with the flow chart, top 5 only, ranked list under it? | **Yes** |

---

## 2. STILL TO DESIGN

What is mocked today: 38 files [V: ls scratchpad, 2:08pm]. New since round 5: `CreativeAnalysis` (What works > On screen), `CopyAnalysis`, `LandingPages`, `MeetingTeamMeta`. `WarRoom` already draws 2 cards per row [V: WarRoom.dc.html line 99]. Whether `MeetingTeam` and `MeetingClient` now have the steps on top was not opened [NV].

Housekeeping before the build: the repo copy `docs/locus-audit-2026-11-23/mocks/project/` is missing those 4 new files and they are not in `canvas.json` [V: ls, grep]. Copy the whole scratchpad folder into the repo first (step T2). A reboot wipes the scratchpad.

**My pick: mock only group B. Group A is built straight from its template and Cole judges the screenshot.**

### A. Copy of a mocked layout or a page that exists today. No mock needed.

| Screen | Copies |
|---|---|
| Every page that exists today and only moves: This month > Profit and Plan, Full funnel > Website steps, Sales (By day, Products, Inventory), Website (Pages, SEO), Calendar, Offers, the sale's Plan, Reports, Requests, Tasks, Creators (To review, Videos, People), Library, Brand settings (About, Brand profile, Goals, People), agency Calendar, To send, Requests, Team, Platform status, Meta > Load ads (agency), Needs someone, Creators (agency) | Itself, in the shared look |
| Changes made (All platforms, Meta, Google, agency) | Today's change log, one list with a platform chip |
| Google > Top ads, Suggestions (no Approve button), Search terms | MetaTopAds, MetaSuggestions card, today's search terms table |
| TikTok totals, Amazon > Products | Google (tiles only), Amazon |
| Customers > LTV, Repeat orders | Customers (one full width chart, table under) |
| Email & SMS > Campaigns, Flows, List Growth | EmailSMS |
| What works > Angles, Tests | CreativeAnalysis |
| Meeting steps Google, Amazon, Email and SMS, Store and customers | MeetingTeamMeta |
| Client meeting steps other than Ads and Wrap up; Creator meeting | MeetingClient; today's creator runner |
| Agency: This month (Pace, Profit), All platforms > Side by side, Meta > Overview, Google (Overview, Suggestions, Search terms), Client list, Meetings list, Shared links, Money > Margin | AgencyToday uniform brand card, or a plain list |
| Brand settings > Integrations (status only this week, with Data check) | Today's page |
| Phone and tablet versions of all of the above; dark mode | PhoneMore and the 8 phone mocks; `look.css` tokens |

### B. Needs its own mock first (7 jobs, this afternoon, in parallel)

1. **Shell extras**, one frame: Pinned group, Old / New switch in the account menu, the "See as client" button, and the client's trimmed menu.
2. **Team meeting, the three steps that are not a table page**: Last week (6 tiles, channel strip, what we did and said), Creative (creator videos, Production board, dates), Decide (the typed cards).
3. **Client meeting**: the Ads step (top ads, waiting for your OK, going live, went live) and Wrap up (requests, coming up, recap box).
4. **All platforms > Live now**: a block per platform, then the "Also live" strip (emails going out, the site offer).
5. **This month > Week by week**: 8 weeks across, numbers down, against the brand's goals. A new pattern.
6. **Agency > Creative > Production > Pipeline**: a row per brand, a column per stage, a flag where the board and Meta disagree. A new pattern.
7. **No sales source and not connected states**: Home and Suggestions for VetriPaws, "no sales source" in place of 0.

---

## 3. BUILD

### 3.1 How the old / new switch works

The pattern is in the code already: `const V4` reads `?v4=` and `localStorage pf_v4`, and a toggle in the account menu flips it [V: profit/index.html:2476, 3195]. There is no `profit/v5/` folder yet [V: ls].

- `const V5`: reads `?v5=1`, `?v5=0` and `localStorage pf_v5`. **Default off.** Adds class `lx-v5` to `<html>`.
- Flag off: no file under `profit/v5/` is loaded. Today's Locus is byte for byte what it was.
- Flag on: the shell loads `profit/v5/manifest.js`, which lists every page module. A page that exists today is opened through its old page id, so the old renderer still draws it and every old `?open=` link (War Room DM links included) lands on the same page.
- "New Locus" / "Old Locus" is one item in the account menu, copied from the v4 toggle.
- Default per person changes later with one line: team Wed evening, clients Dec 1.

### 3.2 File ownership (the rule that lets agents run in parallel)

- **Only F0 edits** `profit/index.html`, `profit/sw.js`, `profit/v5/manifest.js`, `profit/v5/v5.css`, `profit/v5/kit.js`. F0 creates a stub file for every page module before anyone else starts, so no page agent ever adds a file to the manifest.
- **Each page package edits only its own folder** under `profit/v5/pages/`. It may call existing globals and existing routes. It may not edit any file outside its folder.
- **Frozen, nobody edits**: `profit/desk.js`, `profit/buyer.js`, `profit/season.js`, `account-health/worker/src/standing.js`, `standingimg.js`, `buyerlist.js`, `metawrite.js`, `profit/worker/src/season.js`.
- **Only P12 edits** `profit/callscreen.js`, and only to expose its existing block functions. No block changes behaviour.
- **Only WI edits** the two `worker.js` route tables, both `brandguard.js` copies and migrations. Worker packages write new files only.
- Shared kit (in `kit.js`, built by F0 from `look.css`): page head with platform label, tab row, tile row, takeaway strip, source chip, full width chart row, table, uniform brand card, steps bar, empty and "no sales source" states.

### 3.3 Front end packages

"Routes" = what it reads. "Existing" = a route Locus has today. W numbers are in 3.4.

| # | Package | Owns | Screens | Mock to match | Routes | When |
|---|---|---|---|---|---|---|
| F0 | **Shell and look** | `index.html` (flag, third menu block, `NAV5`, toggle), `sw.js`, `profit/v5/shell.js`, `v5.css`, `kit.js`, `manifest.js`, all stubs | Left menu, top bar, brand picker, Pinned, switch, jump row between platforms, title and link form | Main (the frame), mock B1 | None | **Today, first, alone** |
| P1 | Home | `v5/pages/home/` | Home (team, client), agency Today, Start meeting button | Main, ClientHome, AgencyToday, B7 | Existing | Tonight |
| P2 | This month | `v5/pages/month/` | Pace, Week by week, Profit (with Costs), Plan, agency Pace and Profit | ThisMonth, B5 | Existing (stored daily numbers) | Tonight |
| P3 | Full funnel | `v5/pages/funnel/` | Whole funnel, Website steps, Path to purchase | FullFunnel, PathToPurchase, PathAds | Existing + W4 | Tonight |
| P4 | Customers | `v5/pages/customers/` | Snapshot, LTV, Repeat orders, What they buy next | Customers, BuyNext, BuyNextSimple | Existing `/api/customers` + W4 | Tonight |
| P5 | Sales and Website | `v5/pages/store/` | Sales 3 tabs, Website 2 tabs with "Pages to fix" on top | Template | Existing | Tonight |
| P6 | All platforms | `v5/pages/adsall/` | Side by side, Live now, Changes made (brand and agency) | AllPlatforms, B4 | Existing | Tonight |
| P7 | Meta | `v5/pages/meta/` | Overview, Live now, Top ads (cost per sale first), Load ads, Changes made, agency Overview. Suggestions is today's page inside the new frame, untouched | Meta, MetaLiveNow, MetaTopAds, MetaLoadAds, MetaSuggestions | Existing | Tonight |
| P8 | Google, TikTok, Amazon | `v5/pages/platforms/` | Google 5 tabs, TikTok totals, Amazon Overview and Products, agency Google | Google, Amazon | Existing + W5 | Tonight |
| P9 | Email & SMS | `v5/pages/email/` | Snapshot, Campaigns, Flows, List Growth | EmailSMS | Existing Klaviyo + W6 | Tonight |
| P10 | What works | `v5/pages/whatworks/` | On screen, Landing pages, Copy, Angles, Tests, the 3 line strip on top. Says "Meta ads" under the title | CreativeAnalysis, LandingPages, CopyAnalysis | W1, W2, W3; Angles and Tests existing | Tonight |
| P11 | Production, Creators, Library | `v5/pages/creative/` | Board (Board / List switch), agency Pipeline and Needs someone, Creators with Creator moves, Library | Production, B6 | Existing (`/api/trybe/creator-moves` exists) | Tonight |
| P12 | Meetings | `v5/pages/meeting/`, exports in `callscreen.js` | Team (Scoreboard, 8 steps per brand, Agency, Finish), Client (7 steps), Creator, Clients > Meetings list | MeetingScoreboard, MeetingTeam, MeetingTeamMeta, MeetingClient, B2, B3 | Existing (the ten reads the live meeting does today) | Tonight. Largest package: 2 agents, one per meeting |
| P13 | Calendar and the sale | `v5/pages/calendar/` | Calendar (Week / Month switch), Offers, sale Pace and Plan opened unchanged. One check: can 2 cards per row be done in `v5.css` alone? If not, it waits | WarRoom (layout only) | Existing | Tonight |
| P14 | Reports, Requests, Clients, Mobius | `v5/pages/office/` | Reports, Documents, Requests, To send, Shared links, Client list, Money, Team, Platform status | Pages | Existing | Tonight |
| P15 | Ask, Tasks, Settings | `v5/pages/tools/` | Ask Locus AI with Recent, "Read this for me", Tasks, Brand settings 5 tabs | AskAI | Existing | Tonight |
| P16 | Phone and tablet | `v5/phone.css`, `v5/phone.js` | Tab bar, More sheet, every page at 390 and 820 wide | 8 phone mocks, 2 tablet | None | Wed morning, after P1 to P15 |
| P17 | Client view | `v5/client.js` | See as client, the client's menu, what a client never sees, a test client login | ClientHome, B1 | Existing | Wed morning |
| QA | Check and integrate | No product files | Flag off test, link test, screenshot page for Cole, merges | All | None | Runs the whole time |

### 3.4 Worker packages (new routes, listed apart)

All additive: a new file each, new tables only, computed on first request and cached, **no change to any cron or to any existing route**. They start tonight in parallel with the pages. Pages are built against a sample response file so they do not wait.

| # | New file | New route | Feeds | Source | Size [NV] |
|---|---|---|---|---|---|
| W0 | None. Merge of the War Room branch | None | The Nov 24 rule stays live | Branch, 5 files [V: git diff --stat] | **Today, before all else** |
| W1 | `account-health/worker/src/v5onscreen.js` | `GET /api/v5/whatworks/onscreen` | P10 On screen | `ad_tag`, exists, 40 of 40 top Dartee ads tagged [V: creative-analysis.md section 2]. Two new tags (how many products, creator or brand) as a separate pass in a new table, never the hourly job | S |
| W2 | `account-health/worker/src/v5landing.js` | `GET /api/v5/whatworks/landing` | P10 Landing pages | Triple Whale visits and orders per ad and page [V: pulled for Dartee] | M |
| W3 | `account-health/worker/src/v5copy.js` | `GET /api/v5/whatworks/copy` | P10 Copy | Primary text and headline per ad, one theme pass | M |
| W4 | `profit/worker/src/v5paths.js` | `GET /api/v5/paths`, `GET /api/v5/buynext` | P3, P4 | Triple Whale journeys and orders | M |
| W5 | `profit/worker/src/v5amazon.js` | `GET /api/v5/amazon` | P8 Amazon | Triple Whale's ad table for Amazon (Bonk) | S |
| W6 | `profit/worker/src/v5email.js` | `GET /api/v5/email/listgrowth`, `/flows` | P9 | Klaviyo (7 of 11 brands have a key) | S to M |
| WI | Route lines in both `worker.js`, client rules in both `brandguard.js`, `pins` added to `/api/me/prefs` (today it allows only `morning_dm`, `nudge` [V: brandguard.js:214]) | | Everything above | | One agent, Wed 5am to 7am |

Client rule for every new route: a client login sees only its own brand, and What works only if question 2 keeps it client visible. WI adds the rule in both copies and tests it with a client token.

### 3.5 Order, hour by hour (Central)

**Today, Tue Nov 24**

| Step | When | What | Who |
|---|---|---|---|
| T1 | Now | Cole answers the 10 | Cole |
| T2 | +10 min | Copy the scratchpad mocks into `docs/.../mocks/project/`, add the 4 missing files to `canvas.json`, commit on the build branch | Agent |
| T3 | +15 min | W0: read which code the live workers run (read only). Open the pull request for the War Room branch. Run the tests. Merge between two check-ins. Watch the next check-in arrive | Agent, Cole's typed yes for the merge |
| T4 | Afternoon | Mock the 7 screens of group B, in parallel | 7 agents |
| T5 | Afternoon | F0 builds the shell and the kit on branch `v5/shell`. Check: flag off equals today, flag on shows the menu with every page as a stub or the old page | 1 agent |
| T6 | About 6pm | Cole looks at the 7 mocks and the shell in the preview. Yes or changes | Cole |
| T7 | Evening | F0 merges to `main`, flag off. Create the integration branch `v5/build` from it. Start P1 to P15 and W1 to W6, one worktree each | QA agent |

**Tonight**

| Step | What |
|---|---|
| N1 | P1 to P15 build against existing routes and sample files. Each opens its page in the browser preview with `?v5=1` for Dartee (most data) and VetriPaws (no sales source) |
| N2 | W1 to W6 build and test against real data, read only. Nothing deploys |
| N3 | QA merges each finished package into `v5/build` (never `main`), reruns the flag off test, and adds its screenshots to the review page |

**Wed Nov 25**

| Step | When | What | Who |
|---|---|---|---|
| D1 | 5am to 7am | WI merges W1 to W6 into `main` in one pull request, tests first. Two workers deploy. Check the 9am War Room check-in arrives as normal. Rollback is one revert | Agent, Cole's standing yes from question 8 |
| D2 | 7am | Review page, batch 1: every built page next to its mock. Cole marks yes or changes | Cole |
| D3 | Morning | Fix round 1. P16 phone and tablet, P17 client view. Pages switch from sample files to the live W routes | Agents |
| D4 | Noon | `v5/build` merges to `main`, flag off. Batch 2 for Cole, now on real data on the live site with `?v5=1` | QA, Cole |
| D5 | Afternoon | Fix round 2. Full pass: every menu item opens, every old link opens, a client login sees only its brand, phone at 390 wide | QA |
| D6 | 5pm | Batch 3. Cole's go | Cole |
| D7 | Evening | Final merge. Default on for Cole and the team. One line to the team in Slack with "Old Locus is in the account menu" (drafted, Cole sends) | QA, Cole |

**After**

| When | What |
|---|---|
| Thu Nov 26 to Mon Nov 30 | No merges except fixes inside `profit/v5/`. No worker deploys |
| Mon Nov 30 | Team meeting runs on the new runner. Old one is one click away |
| Tue Dec 1 | Clients default to the new Locus, if Cole says go |
| Dec 15 | Old menu removed |

### 3.6 How each package is checked

1. Start the browser preview on its worktree, open the page with `?v5=1`, at 1440 wide and at 390 wide, for Dartee and for VetriPaws.
2. Screenshot beside its mock (or its template for group A). The agent lists every difference and fixes or explains each.
3. Page rules: no main chart sharing a row, no page scroll in a meeting step, ROAS and MER used correctly, platform named on ads and path pages, source chip present, no em dashes, numbers match the old page for the same brand and dates.
4. Flag off: the old menu, three old pages and three `?open=` links behave as before.
5. No file outside the package's folder in the diff. QA rejects the package if there is one.

### 3.7 Merge order

1. W0 War Room branch into `main`.
2. Mocks into `docs/` (docs only).
3. F0 shell into `main`, flag off.
4. P and W packages into `v5/build` as they pass, any order (they share no files).
5. WI worker pull request into `main`, Wed before 7am.
6. `v5/build` into `main` at noon and again at the end of the day, flag off both times.
7. The default flips for Cole and the team. Later for clients.

---

## 4. RISKS in Black Friday week, and the guard for each

| Risk | Guard |
|---|---|
| A worker deploy puts the old War Room rule back mid sale. `main` still has the old rule; the branch is 12 commits ahead [V] | W0 merges first. No other worker merge before it. Which code is live today is not verified, so T3 reads it before merging |
| The front end publishes to everyone on every push to `main` [V: buildlist section D] | Flag default off. With the flag off nothing under `profit/v5/` loads. Flag off test on every merge. Three planned pushes, not thirty |
| A new page breaks the War Room, Suggestions or the meeting | `desk.js`, `buyer.js`, `standing.js`, `buyerlist.js`, `metawrite.js`, both `season.js` are frozen. The new shell opens those pages as they are. Check-ins run to Dec 4 [V: standing.js:29] |
| A War Room DM or a client link opens the wrong page under the new menu | Old page ids and `?open=` links are kept. Link test in step D5. Clients stay on the old menu until Dec 1 |
| New worker code slows or breaks the Meta sync or the check-ins | New files and new routes only. No cron change: results are worked out on first request and cached. One deploy, Wed before 7am, then watch the 9am check-in. Rollback is one revert |
| Two agents edit the same file | The ownership rule in 3.2. Stubs created by F0. QA rejects a diff outside its folder |
| A client sees a team page or another brand | Client rules for every new route in both `brandguard.js` copies, tested with a client token. Clients do not get the switch this week |
| Stale files from the service worker | F0 owns `sw.js` and one version number in the manifest, bumped on every merge |
| Numbers on a new page differ from the old page | Step 3 of the check compares them for the same brand and dates |
| The team is learning a new menu on Black Friday | "Old Locus" stays in the account menu. If Cole prefers, the team default moves to Tue Dec 1 with the clients |
| A What works group looks like a finding on 5 orders | Floors from `creative-analysis.md` section 8: under the floor a group shows grey, "not enough yet" |
| Shopify review breaks if the app changes | The Shopify worker file is not touched this week |
| Triple Whale reads cost money or time out | W2, W3, W4 read one brand at a time, cached per day |

---

## 5. NEEDS COLE (only he can do these)

| # | What | Exact action | When |
|---|---|---|---|
| 1 | The go ahead | Answer the 10 in section 1 | Now |
| 2 | War Room merge | Type yes to merging `claude/mer-raise-strategy-3387a0` into `main` | Today |
| 3 | Look at the 7 mocks and the shell | Yes or changes | Today, about 6pm |
| 4 | Three review rounds | Open the review page at 7am, noon and 5pm Wed. Yes or changes per page | Wed |
| 5 | Flip the switch | Account menu > New Locus. Send the one line to the team | Wed evening |
| 6 | Shopify, read the 2 issues | Log in at `partners.shopify.com/3315039/apps/414202822657/distribution/app-store`, press "View feedback", paste the 2 issues here | Today or Wed, 10 minutes |
| 7 | Shopify, stop the clock | Reply to the reviewer before **Mon Nov 30** ("fixes in progress, resubmitting the week of Dec 1"). Turn on the IP allowlist in the Dev Dashboard settings | Before Nov 30 |
| 8 | Amazon, Bonk | In the Mobius Chrome, open `sellercentral.amazon.com` and click "Cole Wetzler, cole@go-mobius-digital.com" on the Switch accounts page (password or code if asked). Then the Bonk look pass takes 10 minutes | Any time |
| 9 | Amazon Ads API, yes or no | Say yes to filing one free application in Mobius's name as an agency. The agreement boxes and Submit are your clicks (`amazon-access.md` section 4 has every answer) | Any time. Approval is slow, so sooner is better |
| 10 | Amazon, Lucky | Lucky's ads console shows "Your credit card has expired". Fix the card. Optional: type the admin@luckygolf.com password at `solutionproviderportal.amazon.com` so the developer profile can be read | This week |
| 11 | Data Dive | Sign in at `2.datadive.tools` in the Mobius Chrome so the plan can be read. No upgrade until Hamza says he uses it | Any time |
| 12 | Client asks, none this week | After Cyber Monday: Bonk's Amazon owner (likely Floyd [NV]) connects Seller Central inside Triple Whale. From Dec 2: VetriPaws, Dental Fresh and SpeedIn connect Shopify, 15 minutes each on a call | Dec 1 on |
| 13 | Monday Nov 30 | Run the team meeting on the new runner and say what is missing | Nov 30 |
| 14 | Clients on the new Locus | Yes or no on Dec 1 | Dec 1 |

---

## 6. AFTER LAUNCH (the later list)

**Week of Dec 1 to Dec 5**
- Clients switch to the new Locus (Dec 1).
- Shopify public app: merge PR #260, expiring tokens, IP allowlist, screen copy, scopes, resubmit.
- Shopify through a store's own app: connect screen on Brand settings > Integrations, Lucky first.
- War Room card redraw and anything else that needs `desk.js`.
- Suggestions in the new card: cost per sale by day with change dots, "first click" chip, the "Check again on" answer with a date.
- Stop the false "0 sales" inside the buyer list for brands with no Triple Whale (the front end already says "no sales source").
- Goal and margin fixes (Dartee goal, Grunk margin).
- Results per offer, while the Black Friday data is fresh.

**December**
- What works: Products tab (which product is shown), Hooks (needs transcripts of our own videos), all-brands card view.
- Result chip on Production cards (Winner, Keep, Loser).
- Pins that follow a person across devices (the route is added Wed; the front end moves from browser storage).
- Mobius > Money > Billing.
- Email: experiments, forms, who unsubscribed, flow map.
- Old menu, old page ids and the v4 flag removed (Dec 15). Menu words freeze until April 1.

**Only if asked**
- Our own pixel in the Shopify app, and turning Triple Whale off for a brand (run side by side 2 to 4 weeks first).
- Amazon Ads API and Selling Partner API builds; Data Dive upgrade.
- TikTok beyond totals (waits on TikTok approving the developer app).
- Business > Subscriptions; Google Merchant Center, Attentive, Pinterest, review apps.
- Load ads for Google, TikTok or Amazon; an Approve button on Google search terms.
- Anything new a client can change.

---

## Not verified

- Which code the live workers run today (branch or `main`). Step T3 reads it.
- That every page marked "exists today" renders inside the new frame without changes. Carried from rounds 3 and 5.
- Whether `MeetingTeam` and `MeetingClient` (redone 2:02pm) already show the steps on top and the restored blocks.
- Whether 2 cards per row on the War Room can be done in CSS alone.
- Every size, and that 15 page packages finish in one night. The plan holds if some slip: a page that is not ready stays a stub that opens the old page.
- W2, W3, W4 were proven as one-off pulls for Dartee only, not as cached routes for every brand.
- Whether existing routes cover Shared links, Client list health and Week by week without a worker change. If not, each is a small W package on Wed or moves to section 6.
- Whether a reply to Shopify alone stops the 14 day clock.
