# Round 5: the frozen build list for the new Locus

Date: Tue 2026-11-24. Read only: nothing was changed anywhere except this file.

This is the one document the build runs from. If another file disagrees, this one wins until Cole changes it.

How claims are marked: **[V: source]** = verified today, with the file or the command. **[NV]** = not verified. "My pick" = a judgement Cole has not said yes to.

Read for this: `round3/round3.md` and `round3.json` (the menu), `round4/*.md`, `round5/shopify-app.md`, `welltv-gap.md`, `amazon.md`, `meetings.md`, the headings and sections 4.1, 6.0, 9 and 10 of `gameplan.md`, the mock folder (file list, page titles and tab rows read as text), `profit/index.html` (the menu code), `.github/workflows/`, and `git` for the War Room branch. No mock and no live screen was opened in a browser.

---

## The answer in 8 lines

1. The menu is settled: **127 screens** (a page or a tab) across the brand view, the agency view and the meeting screens. 22 are mocked, 36 are not, 69 exist today and move over as they are.
2. **20 mock jobs** are left before Cole can approve the whole thing (section B). The first five are the ones that change how the product feels: the two meetings as steps, the shell with Pinned and the old/new switch, the client menu, and Changes made.
3. The build is **11 stages**. Stages 1 to 6 are front end only and can be built overnight on a branch. Stages 7 to 10 need worker changes and wait for Dec 5.
4. The new menu runs **beside** the old one behind a switch, the same way v4 was added: a flag, a third menu block, a third menu map. Flag off = today's Locus, untouched.
5. **Building is not merging.** Everything can be built this week on a branch. What reaches `main` this week is close to nothing, because Black Friday starts Thu Nov 26 and the front end publishes to everyone on every push.
6. One thing must happen **before** Thursday and it is not part of the redesign: the War Room ladder Cole decided on Nov 24 is on a branch that is not in `main`. The next worker deploy would roll it back.
7. Second clock: Shopify rejected the app on Nov 16 and pauses it on **Mon Nov 30** unless Cole answers.
8. Ten yes or no questions for Cole are in section E. The first three unblock tonight's work.

---

## A. The full menu

Status words:

- **MOCKED** = a mock file shows this screen. The file is named.
- **NOT MOCKED** = new or changed, no mock yet. "(template)" means it copies a mocked screen's layout and needs a quick frame, not a design.
- **EXISTS** = in Locus today and moves into the new menu as it is, restyled by the shared look. No mock needed.

Mock files are in the session scratchpad, `mocks/project/*.dc.html` with `look.css`: 36 screens (26 desktop, 8 phone, 2 tablet) **[V: ls]**. Which tab each mock shows was read from the file's tab row **[V: text of the files]**. "EXISTS" is carried from round 3's "Built today" column and gameplan 4.1; nobody opened the live page **[NV]**.

Two housekeeping facts: the copy of the mocks inside `docs/locus-audit-2026-11-23/mocks/project/` is older than the scratchpad copy and has no `MeetingScoreboard.dc.html` **[V: ls, sizes differ]**. The scratchpad can be wiped by a reboot. Copy the scratchpad folder into the repo before the build starts. `MeetingScoreboard.dc.html` is also missing from `canvas.json`, so it is not on the canvas **[V]**.

### A1. Brand view

| # | Group | Page | Tab | Status | Mock file or note |
|---|---|---|---|---|---|
| 1 | Home | Home | | MOCKED | Main (team), ClientHome (client), PhoneHome, TabletHome |
| 2 | Home | Meeting (team only, my pick, question 3) | | MOCKED | MeetingClient. Needs a redo as steps, see B |
| 3 | Business | This month | Pace | MOCKED | ThisMonth |
| 4 | Business | This month | Plan | EXISTS | |
| 5 | Business | This month | Profit | EXISTS | |
| 6 | Business | This month | Costs | EXISTS | |
| 7 | Business | This month | Week by week | NOT MOCKED | New, from welltv-gap (their KPI grid). 8 weeks across |
| 8 | Business | Full funnel | Whole funnel | MOCKED | FullFunnel |
| 9 | Business | Full funnel | Website steps | EXISTS | Moves from Website > Funnel |
| 10 | Business | Full funnel | Path to purchase | MOCKED | PathAds (the list, recommended), PathToPurchase (the flow) |
| 11 | Business | Customers | Snapshot | MOCKED | Customers, PhoneCustomers. Add "Cost per new customer by month" (welltv-gap 2), drop the mini flow (chart-fit) |
| 12 | Business | Customers | LTV | NOT MOCKED | With the "split by" switch (channel, campaign, first product) |
| 13 | Business | Customers | Repeat orders | NOT MOCKED | Weekly bars, "by first product" switch, email's share of repeat orders |
| 14 | Business | Customers | What they buy next | MOCKED | BuyNextSimple (recommended), BuyNext (flow), TabletFlow |
| 15 | Business | Sales | By day | EXISTS | |
| 16 | Business | Sales | Products | EXISTS | "By collection" and "Bought together" are later |
| 17 | Business | Sales | Inventory | EXISTS | |
| 18 | Business | Website | Pages | EXISTS | |
| 19 | Business | Website | SEO | EXISTS | |
| 20 | Business | Money leaks | Ads | EXISTS | |
| 21 | Business | Money leaks | Search terms | EXISTS | |
| 22 | Business | Money leaks | Website | EXISTS | |
| 23 | Business | Money leaks | Email | EXISTS | |
| 24 | Ads | All platforms | Side by side | MOCKED | AllPlatforms, PhoneAds |
| 25 | Ads | All platforms | Live now | NOT MOCKED | Every platform in its own block plus the "Also live" strip |
| 26 | Ads | All platforms | Top ads | NOT MOCKED | One row per platform, never one mixed ranking |
| 27 | Ads | All platforms | Changes made | NOT MOCKED | One design serves Meta, Google and All platforms |
| 28 | Ads | Meta | Overview | MOCKED | Meta |
| 29 | Ads | Meta | Live now | MOCKED | MetaLiveNow, PhoneLiveNow |
| 30 | Ads | Meta | Top ads | MOCKED | MetaTopAds |
| 31 | Ads | Meta | Suggestions (team) | MOCKED | MetaSuggestions, PhoneSuggestions |
| 32 | Ads | Meta | Load ads (team) | MOCKED | MetaLoadAds |
| 33 | Ads | Meta | Changes made | NOT MOCKED | (template of row 27) |
| 34 | Ads | Google | Overview | MOCKED | Google |
| 35 | Ads | Google | Live now | NOT MOCKED | (template of Meta Live now) |
| 36 | Ads | Google | Top ads | NOT MOCKED | By campaign type, By ad |
| 37 | Ads | Google | Suggestions (team) | NOT MOCKED | No Approve button until the Google write path is decided |
| 38 | Ads | Google | Search terms (team) | NOT MOCKED | |
| 39 | Ads | Google | Changes made | NOT MOCKED | (template of row 27) |
| 40 | Ads | TikTok | (one page, totals only) | NOT MOCKED | |
| 41 | Ads | Amazon | Overview | MOCKED | Amazon (Bonk) |
| 42 | Ads | Amazon | Products | NOT MOCKED | |
| 43 | Ads | Amazon | Campaigns | NOT MOCKED | |
| 44 | Email & SMS | Email & SMS | Snapshot | MOCKED | EmailSMS |
| 45 | Email & SMS | Email & SMS | Campaigns | NOT MOCKED | Subject lines and send time become blocks here |
| 46 | Email & SMS | Email & SMS | Flows | NOT MOCKED | |
| 47 | Email & SMS | Email & SMS | List Growth | NOT MOCKED | Joined and left on one chart |
| 48 | Creative | Production | Board | MOCKED | Production |
| 49 | Creative | Production | List | EXISTS | |
| 50 | Creative | Production | Live | EXISTS | |
| 51 | Creative | Creators | To review | EXISTS | |
| 52 | Creative | Creators | Videos | EXISTS | |
| 53 | Creative | Creators | People | EXISTS | |
| 54 | Creative | Creators | Discord (team) | EXISTS | |
| 55 | Creative | Creators | Brief | EXISTS | |
| 56 | Creative | Library | Photos | EXISTS | |
| 57 | Creative | Library | Footage | EXISTS | |
| 58 | Creative | Library | Finished ads | EXISTS | |
| 59 | Creative | Library | Reference ads | EXISTS | |
| 60 | Calendar | All dates | | EXISTS | |
| 61 | Calendar | Week ahead | | EXISTS | |
| 62 | Calendar | Offers | | EXISTS | Results per offer is later |
| 63 | Calendar | [The sale's name] (in season) | Pace | EXISTS | The one brand War Room. Redraw waits until after the sale |
| 64 | Calendar | [The sale's name] (in season) | Plan | EXISTS | |
| 65 | Reports | Reports | Weekly | EXISTS | |
| 66 | Reports | Reports | Monthly | EXISTS | |
| 67 | Reports | Reports | Daily | EXISTS | |
| 68 | Reports | Documents | | MOCKED | Pages. The routes exist, no screen exists today [V: round4/today.md] |
| 69 | Requests | Requests | Waiting on Mobius | EXISTS | |
| 70 | Requests | Requests | Waiting on you | EXISTS | |
| 71 | Requests | Requests | Done | EXISTS | |
| 72 | Top bar | Ask Locus AI | Ask | MOCKED | AskAI, PhoneAsk |
| 73 | Top bar | Ask Locus AI | Recent | NOT MOCKED | |
| 74 | Top bar | Ask Locus AI | Saved charts | NOT MOCKED | |
| 75 | Top bar | Tasks | | EXISTS | |
| 76 | Foot | Brand settings | About | EXISTS | |
| 77 | Foot | Brand settings | Brand profile | EXISTS | |
| 78 | Foot | Brand settings | Goals | EXISTS | Holds the ad rules and "Turn off ads when a sale ends" |
| 79 | Foot | Brand settings | Integrations | NOT MOCKED | Needs the Shopify connect screen and the "show a platform early" switch |
| 80 | Foot | Brand settings | Data check | EXISTS | |
| 81 | Foot | Brand settings | Contacts | EXISTS | |
| 82 | Foot | Brand settings | Notifications | EXISTS | |
| 83 | Foot | Brand settings | Logins | EXISTS | |

On hold, not counted: **Business > Subscriptions** (Snapshot, Take rate, Churn), shown only for a brand with a subscription app connected (welltv-gap section 5).

### A2. Agency view

| # | Group | Page | Tab | Status | Mock file or note |
|---|---|---|---|---|---|
| 84 | All brands | Today | | MOCKED | AgencyToday |
| 85 | All brands | This month | Pace | EXISTS | |
| 86 | All brands | This month | Profit | EXISTS | |
| 87 | All brands | This month | Customers | EXISTS | |
| 88 | All brands | This month | Sales | EXISTS | |
| 89 | All brands | This month | Email & SMS | EXISTS | |
| 90 | All brands | Benchmarks | Right now | EXISTS | |
| 91 | All brands | Benchmarks | Last 30 days | EXISTS | |
| 92 | Ads | All platforms | Side by side | NOT MOCKED | A row per brand, a column per platform |
| 93 | Ads | All platforms | Live now | NOT MOCKED | (template of row 25) |
| 94 | Ads | All platforms | Top ads | NOT MOCKED | (template of row 26) |
| 95 | Ads | All platforms | Changes made | EXISTS | The all-brand change log |
| 96 | Ads | Meta | Suggestions | EXISTS | Today's all-brand list. Takes the MetaSuggestions card later |
| 97 | Ads | Meta | Overview | NOT MOCKED | Meta checks, a row per brand |
| 98 | Ads | Meta | Live now | NOT MOCKED | Ad pictures per brand |
| 99 | Ads | Meta | Load ads | EXISTS | |
| 100 | Ads | Meta | Changes made | EXISTS | |
| 101 | Ads | Google | Suggestions | NOT MOCKED | |
| 102 | Ads | Google | Overview | NOT MOCKED | |
| 103 | Ads | Google | Live now | NOT MOCKED | |
| 104 | Ads | Google | Search terms | NOT MOCKED | |
| 105 | Ads | Google | Changes made | EXISTS | |
| 106 | Ads | TikTok | (one page, totals only) | NOT MOCKED | |
| 107 | Ads | Amazon | Overview, Products, Campaigns | NOT MOCKED | One row here: all three copy the brand pages with a brand column |
| 108 | Creative | Production | Needs someone | EXISTS | |
| 109 | Creative | Production | All cards | EXISTS | |
| 110 | Creative | Creators | By brand | EXISTS | |
| 111 | Creative | Creators | To review | EXISTS | |
| 112 | Calendar | All dates | | EXISTS | |
| 113 | Calendar | [The sale's name] (in season) | Pace | MOCKED | WarRoom, PhoneWarRoom |
| 114 | Calendar | [The sale's name] (in season) | Plan | EXISTS | |
| 115 | Reports | To send | Due, Sent, Skipped | EXISTS | |
| 116 | Reports | Shared links | | NOT MOCKED | New: one list of every public link, one-off pages included |
| 117 | Clients | Client list | | NOT MOCKED | A tile per client with one health line |
| 118 | Clients | Requests | | EXISTS | |
| 119 | Clients | Meetings | Today, To review, Past | NOT MOCKED | The list page. The meeting screens are in A3 |
| 120 | Clients | New clients | | EXISTS | |
| 121 | Mobius | Billing (Cole only) | | NOT MOCKED | New |
| 122 | Mobius | Margin (Cole only) | | EXISTS | |
| 123 | Mobius | Team | | EXISTS | |
| 124 | Mobius | Platform status | Outages, Integrations | EXISTS | |
| 125 | Mobius | Playbook | | EXISTS | |

Top bar and foot in the agency view (Tasks, Ask Locus AI, Agency settings) are the same screens as rows 72 to 75 and are not counted twice. Agency settings exists today.

### A3. Meeting screens

| # | Screen | Status | Mock file or note |
|---|---|---|---|
| 126 | Team meeting | MOCKED | MeetingTeam, MeetingScoreboard. Redo as steps (round5/meetings.md) |
| 127 | Creator meeting | EXISTS | Runs as steps today [V: profit/callscreen.js]. Drop the two approval steps |

The Client meeting is row 2. Month and Quarter are a switch on the Team and Client meetings, not new screens. Year is a one-off page under Documents.

### A4. The shell (not counted as screens)

| Part | Status | Note |
|---|---|---|
| Left menu, top bar, brand picker, Ask button | MOCKED | Drawn on every desktop mock |
| Pinned group (5 per person) | NOT MOCKED | welltv-gap section 6 |
| Old / new switch | NOT MOCKED | One item in the account menu |
| Client's menu (what a client sees) | NOT MOCKED | ClientHome shows the page, not the trimmed menu |
| "No sales source" and "not connected" states | NOT MOCKED | VetriPaws is the test brand |
| Phone tab bar and More sheet | MOCKED | PhoneMore, plus 7 phone screens |
| Tablet | MOCKED | TabletHome, TabletFlow |
| Dark mode | NOT MOCKED | look.css has the tokens; no frame was drawn [NV] |

### A5. Counts

| | MOCKED | NOT MOCKED | EXISTS | Total |
|---|---|---|---|---|
| Brand view (rows 1 to 83) | 19 | 21 | 43 | 83 |
| Agency view (rows 84 to 125) | 2 | 15 | 25 | 42 |
| Meeting screens (rows 126 to 127) | 1 | 0 | 1 | 2 |
| **All** | **22** | **36** | **69** | **127** |

Counted by script from the tables above. Of the 36 not mocked, about half are templates of a mocked screen. From welltv-gap: 1 new tab (row 7), 6 blocks or switches on existing pages, the Pinned group, and 1 page on hold. No new menu rows.

---

## B. Screens still to mock before approval, in priority order

One line each. 1 to 8 block approval of the structure. 9 to 16 block approval of a group. 17 to 20 can be mocked while the first stages are being built.

1. **Team meeting as steps**: left rail of steps in place of the menu, one step per platform, Week / Month / Quarter switch, nothing below the fold (redo MeetingTeam, put MeetingScoreboard on the canvas).
2. **Client meeting as 7 steps**, no Team / Client switch, plus one frame in Month mode (redo MeetingClient).
3. **The shell**: Pinned group, the old / new switch, and one variant where a menu group unfolds to show its tabs.
4. **The client's menu**: the trimmed left menu and a client's Changes made, beside ClientHome.
5. **Changes made**: one design used on Meta, Google and All platforms, with the reason a person wrote.
6. **All platforms > Live now** with the "Also live" strip (emails, site offer).
7. **Missing-source states**: Home and Suggestions for a brand with no Triple Whale (VetriPaws), "no sales source" instead of 0.
8. **This month > Week by week**: the 8 week grid against the brand's goals.
9. **Customers > LTV** with the "split by" switch and a true axis (starts at 0, margin not sales).
10. **Customers > Repeat orders**: weekly bars, "half by day N" marker, by first product.
11. **Customers > Snapshot, second pass**: add cost per new customer by month, remove the mini flow.
12. **Email & SMS > Campaigns, Flows, List Growth** (three frames, one job).
13. **Google > Suggestions and Search terms**, with or without an Approve button (waits on the write path decision).
14. **Amazon > Products and Campaigns**.
15. **Agency > Ads > All platforms > Side by side**: a row per brand, a column per platform.
16. **Clients > Meetings** (Today, To review, Past) and **Client list** (a tile per client).
17. **Brand settings > Integrations** with the Shopify connect screen (store address, Client ID, Client secret, Test, Save).
18. **TikTok totals only page**, and All platforms > Top ads (a row per platform).
19. **Ask Locus AI > Recent and Saved charts**, and the "Read this for me" answer under a chart.
20. **Mobius > Billing** and **Reports > Shared links**.

Not on this list on purpose: the one brand War Room redraw (after the sale), Google Live now, Top ads and every agency copy of a brand page (templates, drawn during the build).

---

## C. Build order

### How the new shell sits beside the old one

What is in the code today **[V: profit/index.html]**:

- One page, `profit/index.html`, 13,052 lines. The menu is `<aside class="side" id="side">` (line 2300) holding `<nav class="tabs" id="tabs">` (2316). Inside it are **two** menu blocks, one for the old layout and one marked `data-v="v4"` (2321 to 2344).
- A flag decides which block shows: `const V4` reads `?v4=` and `localStorage pf_v4` (line 2476) and adds the class `lx-v4` to `<html>` (2477). The account menu has a toggle that flips it and reloads (3195).
- Two menu maps: `const NAV` (5252) and `const NAV4` (5294). When the flag is on, `NAV4` replaces `NAV` (5312).
- Every page is drawn into `<main id="main">` (2394) by `show(tab, opt)` (5792). `SHOWABLE` (5791) is the list of page ids. `pageHead` (3808) draws each page's header.
- About 50 script files loaded with a hand-bumped `?v=` number (2416 to 2465). The service worker serves the cached file until the number changes.

So the pattern already exists and has been used once. The new shell is the same move a third time:

1. `const V5`: reads `?v5=1` / `?v5=0` and `localStorage pf_v5`, default **off**. Adds `lx-v5` to `<html>`.
2. A third menu block in `#tabs`, `data-v="v5"`, with the round 3 groups. CSS shows one block per flag.
3. `const NAV5` beside `NAV` and `NAV4`: each new menu item and tab points at an **existing** page id, so the old renderers keep drawing the pages. New pages get new ids added to `SHOWABLE`.
4. Two new files, `profit/v5.js` (menu, tab row, jump row, Pinned, title and link form "Live now · Meta") and `profit/v5.css` (the `look.css` tokens, every rule scoped under `.lx-v5` so the old look cannot change).
5. A "New Locus / Old Locus" item in the account menu, copied from the v4 toggle at line 3195. Cole flips it; nobody else sees it until the flag default changes per person.
6. One test: with the flag off, the menu, `NAV` and every `?open=` link behave exactly as before.

One integrator edits `index.html` and bumps the `?v=` numbers. Every other agent works in its own file (gameplan section 9, rule 2).

### The stages

Each stage ships alone. "Overnight" = an agent can build and test it on a branch with no person awake. It never means merge.

| # | Stage | Front end or worker | Data it needs | Size | Overnight |
|---|---|---|---|---|---|
| 1 | **The switch and the empty shell.** `V5` flag, third menu block, `NAV5`, `v5.js`, `v5.css`, account menu toggle, flag-off test | Front end only | None | Medium | Yes |
| 2 | **Re-home what exists.** Every EXISTS row in section A reachable from the new menu; Meta and Google as workspaces with their tabs; platform and tab in the title and the link; jump row between platforms; old links still open the right page | Front end only | None new. Existing routes | Medium | Yes |
| 3 | **The look on the mocked pages that have data today.** Home, This month > Pace, Meta Overview, Meta Top ads, Meta Live now, Meta Load ads, All platforms > Side by side, Google Overview, Email & SMS Snapshot, Production board, agency Today. Page rules applied (tiles, one takeaway strip, source chip, 60 words) | Front end only. Suggestions is left alone until Dec 5 (`buyer.js` is frozen) | Existing routes. Live now needs its worker file at Dec 5; until then it reads what the Meta tab reads today [NV: which route] | Large | Yes, one agent per page plus the integrator |
| 4 | **New screens on routes that already exist.** Documents (the three client-page routes), This month > Week by week (stored daily numbers), Cost per new customer by month (returned today, never drawn), Ask page (Ask, Recent, Saved charts), Pinned (saved in the browser first), TikTok totals page | Front end only. Pinned across devices needs one field added to `/api/me/prefs`, which is a worker change [V: brandguard.js:214 allows only `morning_dm`, `nudge`] | Existing routes | Medium | Yes |
| 5 | **Meetings as steps.** Team, Client and Creator meetings in `profit/callscreen.js`: left rail of steps, Next and Back, one screen per step, Week / Month / Quarter switch, Clients > Meetings list | Front end first. Month uses the month plan routes, Quarter uses `/api/quarter` (exists). Anything the steps lack waits for stage 7 | Existing meeting, month and quarter routes | Large | Yes for the build. Cole runs one real Monday on it before it is the default |
| 6 | **Phone and tablet.** Tab bar, More sheet with pins on top, the 8 phone screens, tablet layout | Front end only | None new | Medium | Yes |
| 7 | **First worker batch, Dec 5 or later.** Stop the false zero (no Triple Whale brand), the nightly pull for paths and next purchases, read Triple Whale's ad table for Amazon, store Google spend by day, the Live now worker file, word changes in worker text, client rules for new routes. Then the screens that wait on it: Full funnel, Customers as four tabs, Amazon, All platforms Live now, Top ads and Changes made, Suggestions in the new card | Worker, then front end | Triple Whale warehouse (held), Google Ads (held) | Large | Build yes. Merge by a person, before 7am Central, tests run first |
| 8 | **Shopify, the store's own app.** `p_shopify` gets kind, client id, secret, expiry; one token function; connect screen; webhook check per store; store address per brand. Then sync orders into the tables Locus already reads with a source column. Lucky first, VetriPaws and Bonk from Dec 2 | Worker and front end | Lucky's own app (exists). Client time: 15 minutes each | Large | Build yes. Connecting a store needs a person |
| 9 | **Email & SMS as four tabs.** Flows against campaigns from Klaviyo, List Growth with joined and left | Worker (new Klaviyo reads) and front end | Klaviyo keys (7 of 11 brands) | Small to medium | Yes |
| 10 | **The client switch.** Client menu, View as client, client Changes made, a test client login, a phone check. Cole on the new menu, then the team, then clients, then the old menu is deleted a week later | Front end, plus client rules in both `brandguard.js` copies | None new | Medium | Build yes. Each switch is Cole's yes |
| 11 | **Shopify public app resubmit and the shadow run.** Merge PR #260, expiring tokens, IP allowlist, screen copy, scopes, resubmit. Shopify last click per ad beside Triple Whale on Lucky for 2 to 4 weeks | Worker | Shopify review (outside our control) | Medium | Partly. Cole must read the reviewer's 2 issues first |

Sizes are guesses **[NV]**. The 213 item backlog in `gameplan.md` section 6.1 is not re-ranked here: its Phase 1 is stages 1, 2 and 6, Phase 2 is stage 10, Phase 3 holds stage 5, Phase 4 holds stage 9, and anything not named in a stage waits. The count of 213 is from the brief, not recounted **[NV]**.

### What "build all night" means in practice

- Tonight, with no answers from Cole: mock jobs 1 to 12 from section B, and stage 1 on a branch.
- With a yes on questions 2 and 7: stages 1 to 4 and 6 can be built in one or two nights, in parallel, on a branch, each with a screenshot per page for Cole to check in the morning.
- Never unattended: a merge that touches a worker folder, anything in the frozen files, connecting a store, any message to a client, any switch of who sees the new menu.

---

## D. Before Thu Nov 26, and what waits

How deploys work **[V: .github/workflows/deploy-workers.yml, publish-locus.yml]**: a push to `main` deploys a worker **only** when a file under `*/worker/**` changed, and only that worker. The front end is republished to everyone on **every** push to `main`.

### Safe before Thursday

| What | Why it is safe |
|---|---|
| All mock work (section B) | Files in the scratchpad and `docs/`. Nothing ships |
| Building stages 1 to 6 on a branch | A branch is not published |
| Copying the scratchpad mocks into the repo under `docs/` | Docs only. It still republishes the front end, which is harmless |
| Cole, 15 minutes: open Shopify "View feedback" and paste the 2 issues; reply to the reviewer before Mon Nov 30 | No code. Stops the 14 day clock [V: round5/shopify-app.md; whether a reply alone stops it is NV] |
| Cole: add the missing scopes to Lucky's own Shopify app | His store, no client involved |

### The one risk to settle before Thursday

The War Room rule Cole set on Nov 24 (whole-store return against goal, every 6 hours, "Send to client" after a budget change) is on branch `claude/mer-raise-strategy-3387a0`. It is 10 commits ahead of `origin/main`, is not merged, and has no pull request **[V: git merge-base, gh pr list, today]**. It changes `account-health/worker/src/standing.js`, `standingimg.js`, `worker.js`, `profit/worker/src/season.js` and `slack-router/worker/src/worker.js` **[V: git diff --stat]**. `main` still has the old rule: check-ins at 9am, 12, 3pm, 6pm, 9pm and 11pm and the new-customer ladder **[V: standing.js:31 in this worktree; round4/today.md says these files match main]**.

Whether the live workers run the branch or `main` is **not verified**. If they run the branch, the next push to `main` that touches any file under `account-health/worker/`, `profit/worker/` or `slack-router/worker/` puts the old rule back in the middle of the sale. A front end only push does not.

So, in this order:

1. Check what the live workers are running (read only).
2. If it is the branch: open a pull request and merge it at a quiet hour before Thursday, tests first, so `main` equals live. This is question 1.
3. Only after that: the War Room text fixes in `profit/desk.js` (3 hours to 6 hours, "what decides the call", each brand's own goal). Text and CSS only, with the `desk.js?v=` bump. Leave the two-tap Approve and the `data-ws` buttons alone.

### Waits

| What | Until | Why |
|---|---|---|
| Every worker merge that is part of the redesign (stages 7, 8, 9, 11) | Dec 5 | The same workers run the Meta sync, the War Room check-ins and the buyer list. The War Room DM runs through Dec 4 [V: standing.js:29] |
| Any change to `buyerlist.js`, `buyer.js`, `metawrite.js`, `standing.js`, the War Room redraw, the creator jobs | Dec 5. Then one at a time, watched, until Dec 17 | Holiday campaigns run to Dec 12 to 17 (gameplan section 9, rule 7) |
| Merging the new shell to `main`, even with the flag off | Cole's call, question 7. My pick: Dec 5 | It edits `index.html`, which every user loads, during the biggest week of the year |
| Goal and margin fixes (Dartee goal, Grunk margin) | Dec 5 | They flip today's cut and scale calls mid-sale |
| Asking any client to connect Shopify | Dec 2 | Not in Black Friday week |
| Shopify public app fixes and resubmit | Week of Dec 1 | Shopify asks for no behaviour changes during review; one pull request |
| Cole on the new menu / team / clients | Dec 5 / Dec 9 / Dec 15 | So War Room DM links never pass through new redirects on a sale day |
| Deleting the old menu | One week after clients switch | The escape hatch |
| Menu words and tab list | Frozen from Dec 15 to April 1 | This is restructure 10 in about 10 weeks (gameplan) |

---

## E. Decisions only Cole can make

Yes or no. My pick is in brackets.

1. **War Room branch:** if the live workers are running `claude/mer-raise-strategy-3387a0`, do I open the pull request and merge it to `main` before Thursday at a quiet hour? (Yes. It redeploys three workers with the code they already run.)
2. **The menu:** is the menu in section A frozen as written, including the list of what a client does not see (round3.md, 13 items)? (Yes.)
3. **Meeting in the brand menu:** add one team-only item, "Meeting", under Home inside a brand, and drop the Team / Client switch on the meeting screen? (Yes. A client never sees it.)
4. **Pinned:** build the Pinned group, 5 pins per person, a pin can be one tab, off for client logins? (Yes.)
5. **The AI's name:** does "Locus AI" stay as the name on the button, the pill and Suggestions? (Yes, until you have a better one.)
6. **Clients and the AI:** does a client login get the Ask Locus AI chat? (No. Only "Read this for me" on charts.)
7. **Merging this week:** may the new shell merge to `main` this week behind the switch, default off, front end only? (No. Build on a branch now, merge Dec 5.)
8. **Dates:** Cole on the new menu Dec 5, team Dec 9, clients Dec 15, then the menu words freeze until April 1? (Yes.)
9. **Shopify:** will you open "View feedback" and reply before Nov 30, connect Lucky through its own app now, and resubmit the public app the week of Dec 1? (Yes to all three.)
10. **What they buy next:** is the simple version (split bar and ranked rows) the default, with the flow chart as a toggle only for brands where people reorder a lot? (Yes.)

Not for Cole, but blocking a later stage: Hamza on Data Dive and whose Amazon account is linked; which brands sell subscriptions; the Google write path for search term fixes.

---

## F. Deliberately left out (the "later" list)

Not in any stage above. Each comes back only if Cole asks.

**Data and connections**
- Our own pixel inside the Shopify app, and turning Triple Whale off for any brand. Shopify numbers run beside Triple Whale first.
- Amazon Ads API and Selling Partner API builds. File the Ads partner form now (free, slow); build nothing until a second brand needs it.
- Data Dive upgrade to $149. Waits on Hamza.
- TikTok beyond totals. Waits on TikTok approving the developer app.
- Google Merchant Center, Attentive, Pinterest Ads, review apps.

**Pages and blocks**
- Business > Subscriptions.
- Sales > Products: "By collection" and "Bought together". Calendar > Offers: results per offer. List Growth: "Joined, then bought", Forms, who unsubscribed, Segments. Email experiments and the flow map.
- WelLTV pages we skip for good: Property Compare, Holdout Tests, Funnel Builder.
- One order's journey as a timeline. Layer cake. Payback marker. Benchmark bands. Change markers on trend lines. Every brand's reorder shape side by side.
- Not worth building (chart-fit section 7): a flow chart per ad or campaign, the 34 colour product flow as the default, predicted LTV, an RFM grid, a cohort heat grid for low repeat brands, daily bars for small brands.
- The one brand War Room redraw and a pace line for every brand. After the sale.
- A separate Quarter report (the Quarter meeting's Finish makes it). A Year meeting (it is a one-off page).

**Actions**
- Load ads for Google, TikTok or Amazon.
- An Approve button on Google search term fixes.
- Building and switching on campaigns without Ads Manager (gameplan Phase 6).
- Any new thing a client can change (pause, budget, goals). Open question 6 in the gameplan.
- True delete and a "client or creators" label for one-off pages (needs a worker change; "turn off" exists).
- Pins that follow a person across devices (needs the prefs field; browser-only first).

**Housekeeping**
- Asana trial (week of Jan 25) and the full cut.
- Social out of the menu, AI ads behind a per-ad plan, Mobius as a brand in Locus.
- Deleting the old menu, old page ids and the v4 flag.

---

## Not verified, in one place

- No mock and no live page was opened in a browser. "MOCKED" means the file exists and its title and tab row match; it does not mean the mock is approved or follows the page rules.
- "EXISTS" is carried from round 3 and gameplan 4.1. The agency This month and Benchmarks pages were not opened.
- Whether the live workers run the War Room branch or `main`.
- Which route Meta Live now would read before its worker file ships.
- Whether a reply to Shopify stops the 14 day clock, and what the reviewer's 2 issues are.
- That every meeting step fits one screen with real data.
- Every size, and the 213 item count.
- Line numbers in `profit/index.html` were read today on this branch (HEAD 1ab8c863, behind origin/main); they will drift.
