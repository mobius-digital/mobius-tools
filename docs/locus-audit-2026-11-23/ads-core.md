# Locus audit: Ads, part 1 (Calls, Updates, Launch, All, Tests, Change log, actions.js, command.js)

Date: 2026-11-23. Read-only. Nothing was edited, written or sent.
Live data used: `locus_brands`, `meta_live` (Bonk Golf), `locus_get` on `/api/buyer-list` (Yak Sports), `/api/ad-updates` (Bonk), `/api/launch/list` (Bonk), `locus_routes`.
Each finding is marked **[code]**, **[live]** or **UNVERIFIED**. I did not open the app in a browser, so anything about how a screen looks is from code only.

Paths are relative to the repo root. `profit/` is the front end, `account-health/worker/src/` is the main back end.

---

## 0. Cole's questions, answered plainly

### What is "Calls"?
It is the daily list of **changes to make in the ad accounts**: raise a budget, turn an ad set off, turn one ad off, ask for a new version, take a test minimum off. One card per brand. Each row has Yes or No. Yes makes the change in Meta and logs it. No asks why and teaches Locus. It has nothing to do with meetings. **[code]** `profit/buyer.js:1-35`, `profit/index.html:3661`.

Why it confuses:
- The word "call" means a phone call everywhere else in the app. There is a second tab id literally named `calls` that is Clients > Meetings (`profit/index.html:5309`), a "Client meeting" tab (`ccall`), and `callscreen.js`. **[code]**
- The same page has had four names that are all still in the code: "Buyer list" (the base crumb table `index.html:3756`, the Slack post button, the write reason "From the Buyer list" `buyer.js:654`, `679`; the crumb on screen is "Ads / Calls", see Verification V1), "Today's moves" (`index.html:3756`, `5263`), "Calls" (`index.html:5304`, `5476`), and "Morning read" (the AI rows). The Slack post is still called "the Buyer list message" (`buyer.js:285` title text). **[code]**
- Calls vs suggestions: every row is in fact a **suggestion from Locus** until a person presses Yes. The page never says that in those words. Rows come from two sources that are not labelled the same way: the rules ("Locus changed this" chip) and the AI morning read ("Locus found this" chip) (`buyer.js:450`). **[code]**

**Rename to: "Changes to make"** (short rail label: **"To do"** is too vague, **"Changes"** collides with the change log, so use the full phrase or **"Today's changes"**). My pick: rail label **Today's changes**, page title "Today's changes: Bonk Golf", lead line "Locus suggests these. Yes makes the change in Meta. No leaves it." Then the vocabulary across the app becomes:
- **Suggested change** = a row before anyone decides (today: "call").
- **Change** = something that was actually done (today: Change log / Updates).
- **Meeting** = a phone or video call. The word "call" is used for nothing else.

### What is "Launch"?
It is **getting finished ads into Meta**. The page lists Pipeline cards that are in Ready (approved ads not in Meta yet), what is scheduled for the next launch day (Monday and Thursday by default), and what Locus put into Meta in the last 30 days with its live status. Pressing Launch opens the "Launch to Meta" window, which creates the ads **paused**. **[code]** `buyer.js:372-390`, `profit/launch.js:1-27`, `index.html:3662`.

Why it confuses: "Launch" sounds like a product launch or a campaign going live. Here nothing goes live: ads go up paused. And the page is drawn by the same file as Calls (`buyer.js:44-45`, `LMODE`). **Rename to: "Load ads"** (page title "Load ads into Meta"). That is also the word Cole and the team already use ("loaded", "pre-loaded paused").

### What is Updates vs Change log?
They are the **same list of changes, at two levels of detail**:

| | Updates (`adupdates`) | Change log (`changes`, under Meta) |
|---|---|---|
| For | the client (the team can read it too) | the team |
| Shows | only changes that have a plain "why" written for the client (`client_why`) | every change on the Meta account, including ones Meta or the client made |
| Window | last 45 days | the date picker |
| Extra | the ads each change touched, with thumbnails and 7-day numbers | "Add why", Use this reason, Hide, filters |
| Source | `GET /api/ad-updates` (`account-health/worker/src/worker.js:10498-10536`) | `activities` table via `meta.js:439-760` |
| Platforms | Meta, Google, TikTok, Trybe tabs | Meta only (Google has its own `gchanges`) |

**[code]** `profit/v2.js:3475-3530`, `profit/meta.js:439`, `1448`.

So "Updates" is the client-safe view of the change log. The names do not tell you that. **Rename Updates to "What we changed"** and **Change log to "All account changes"**, and put them side by side as two sub tabs of one page ("Changes": For the client / Everything).

---

## 1. Inventory

Rail group **Ads** as defined in `profit/index.html:5304`: Calls, Updates, Launch, All, Meta, Google, TikTok, Trybe, Tests. (Meta, Google, TikTok, Trybe are part 2, not covered here except where Change log lives under Meta.)

### 1.1 Calls (tab id `buyer`) : `profit/buyer.js`, server `account-health/worker/src/buyerlist.js`, `buyerai.js`, rules in `profit/worker/src/hub.js:319`

| Piece | What it shows | Data source | Who | What you can do |
|---|---|---|---|---|
| Lead line | "x of y decided", owner name, "Yes to all N" | `/api/buyer-list` (`buyer.js:269`) | team | change owner (`ownerModal`, `buyer.js:832`), Yes to all (`agreeAll`, `buyer.js:753`) |
| Tracking gap banner | one line per brand where Meta and Triple Whale disagree and cuts are on hold | `d.banners` (`buyer.js:299`) | team + client | read only |
| Morning read line | "Morning read: 1 of 1 brands read today" | `d.ai` (`buyer.js:301`) | team | none |
| Next launch line | "Next launch: Thursday, N cards" with a link to Launch | `d.next_launch` (`buyer.js:285`) | team | open Launch |
| Brand card | brand name, "n of m decided, $X at stake", week chips, one headline from the AI | `groupsOf`, `brandCard` (`buyer.js:315-324`) | team + client | "Yes to all" and "What we did" per brand (Agency view only) |
| Row | kind tag (raise, cut, trim, refresh, keep, note, tidy), level and object, the instruction, 3 to 6 number chips, a Why line, a strip of the ads behind it | `row()` (`buyer.js:446-468`), ads from `rowAds` (`buyerlist.js:482`) | team + client | Yes, No, "Why not" note, Open in Locus, Later |
| Ad pop-up | one ad's numbers and the video | `adPop` (`buyer.js:490`) | team + client | play, read |
| Confirm window | before and after of the Meta write | `/api/meta/write` dry run (`buyer.js:686-694`) | team | confirm, Undo for 24 hours |
| "Yes to all" window | every change in one list, then run one by one | `buyer.js:753-800` | team | run all |
| Quiet for now | rows that are done, skipped until tomorrow, changed in Meta in the last 3 days, or dropped by Locus | `d.quiet` (`buyer.js:298`) | team | show or hide |
| "Your calls" | the lessons Locus learned from every No | `/api/buyer-list/lessons` (`buyer.js:562`) | team, one brand | read |
| What we did | the plain client update drafted from today's Yes rows; can post to the client channel as Cole | `/api/buyer-list/what-we-did` (`buyer.js:542-560`) | team | edit, post |
| Drops and sales | one-time sales and limited drops; when one ends its ads go off | `/api/drops` (`buyer.js:847-911`) | team | add, close, reopen, delete |
| Slack post | where the one daily message goes, on or off, morning read on or off, today's AI cost, preview | `/api/buyer-list/settings`, `/preview`, `/ai/spend` (`buyer.js:913-928`) | team | change settings |

### 1.2 Updates (tab id `adupdates`) : `profit/v2.js:3475-3530`, server `worker.js:10498`

| Piece | What it shows | Source | Who | Do |
|---|---|---|---|---|
| Lead line | "N changes in the last 45 days, newest first" | `/api/ad-updates` | client + team | none |
| Team hint | how a change gets onto this page, "Copy the client link" | `v2.js:3513` | team only | copy link |
| Platform tabs | Meta, Google, TikTok, Trybe with counts | `UPD_PLAT` | both | switch |
| Day header + change box | label (Turned off, Budget raised, New ads...), was and now, the why, 7-day spend, sales, cost per sale, ROAS | `updWhat` (`v2.js:3455-3472`), `/api/hub/creative` | both | none |
| Ads in the change | up to 8 thumbnails, "Show all N ads" | `adsOf` | both | open an ad's numbers and video |

### 1.3 Launch (tab id `launch`) : drawn by `buyer.js` in launch mode, window in `profit/launch.js`, server `account-health/worker/src/launch.js`

| Piece | What it shows | Source | Who | Do |
|---|---|---|---|---|
| Lead line | "N cards ready to launch" | `/api/buyer-list` rows of kind `launch` | team | none |
| Launch rows | one row per Ready card | `launchRow` (`buyerlist.js:266`) | team | Launch (opens the window), Open card |
| Ready cards against Meta | per card: Live, Starts by itself, In review, In Meta but off, Rejected, Ended, Not in Meta, No number | `/api/buyer-list/ready-check`, read live from Meta by the card number in ad names (`buyer.js:333-370`, `buyerlist.js:394`) | team | Check again |
| Launched and scheduled | Scheduled (dated cards, cards waiting for the next launch day); Launched, last 30 days, with status from Meta; search box | `d.scheduled`, `d.launched` (`buyer.js:372-390`) | team | open card, open details sheet, change launch days |
| Drops and sales button | same window as on Calls | `buyer.js:312` | team | same |
| Launch to Meta window (one ad) | ad set picker, name, primary text, headline, link, button; dry run; Create paused; then Turn on or Undo | `/api/launch/prep`, `/preview`, `/create` (`launch.js:179-297`) | team | create paused, turn on, undo |
| Launch to Meta window (card batch) | every approved ad of a card, one ad set, Check it, Create N paused; queue of cards | `/api/launch/batch-*` (`launch.js:299-453`) | team | same |
| Carousel window | a Studio carousel batch as one ad | `/api/launch/carousel-*` (`launch.js:455-545`) | team | same |
| Status chips on test rows | "In Meta, paused" etc. on test library rows | `decorate` (`launch.js:573`) | team | open status sheet |

### 1.4 All (tab id `channels`) : `profit/v2.js:2371-2440`

| Piece | What it shows | Source | Who | Do |
|---|---|---|---|---|
| 8 tiles | revenue, ad spend, MER, paid purchases, cost per purchase, CPM, CTR, most efficient platform | `/api/hub/paid?platform=all` | client + team, one brand | date range, attribution switch |
| Revenue and ad spend by day | chart with compare period | same | both | hover |
| Every channel table | per channel: spend, revenue (Triple Whale), what the platform says, gap, share, ROAS, first orders, CAC | same | both | click Meta, Google, TikTok to open them |
| Two models side by side | this attribution model against another | `v2.js:2435+` | both | pick the other model |
| Spend by platform, by day | stacked chart | same | both | hover |
| Each brand, paid mix | one row per brand | same | **never shown, see 2.1** | |
| Hidden tabs note | which platform tabs are hidden for this brand and why | `v2.js:2392-2396` | both | none |

### 1.5 Tests (tab ids `angles` and `tests`) : `profit/brand.js`, routed from `index.html:6456`, `6547`

| Piece | What it shows | Source | Who | Do |
|---|---|---|---|---|
| Switch | Every test / Needs a call (`TEST_JOBS`, `index.html:5327`) | | both | switch |
| Every test (`angles`) | "Have we tested this?" box, the angle scoreboard (tests, won, best CPA, last tested, Proven / Mixed / Dead...), an angle's page with concepts and tests | `/api/brand/*`, `/api/brand-asana/tested` (`brand.js:714-800`) | strategist, client | ask the box, open an angle, merge, rename, retire |
| Needs a call (`tests`) | tiles, then Make a call, Running, with Locus's read; test minimum lines read live from Meta | `brand.js:912-1040`, `/api/brand-asana/mins` | buyer, client | open a test; the verdict itself is set in Asana |
| All brands table | Brand / Make a call / Running / Being made / Finished | `/api/brand/tests-overview` (`brand.js:1064-1075`) | **never shown, see 2.1** | |

### 1.6 Change log (tab id `changes` for Meta, `gchanges` for Google)

| Piece | What it shows | Source | Who | Do |
|---|---|---|---|---|
| Meta: tiles | Changes that matter, needs a why, by type | `activities` (`meta.js:575`) | team, client | filter |
| Meta: Changes that matter | budgets, bids, targeting, campaigns and ad sets, new ads, by day | `meta.js:757` | both | Add why (reason, note, and the client's why), Use this reason, Hide |
| Meta: Everything else | folded | `meta.js` | both | open |
| Google: Changes that matter + Everything else | Google Ads change history, 30 days max, who and what | `/api/google/ads-changes` (`v2.js:2344-2366`) | both | read only |

### 1.7 actions.js (tab id `actions`)
Meeting action items: "To approve" cards per recorded call, "The list" with quick add, Done, Past calls. Engine `/api/actions`, `/api/meetings`. **It is not an Ads page.** `show()` sends the id `actions` to Clients > Tasks or Meetings (`index.html:5801`), so the `actions:` renderer in the dispatch table (`index.html:5959`) can never run. The file is still loaded (`index.html:2424`). See 3.5. **[code]**

### 1.8 command.js
The Agency view home table: "Focus first" (one AI read across brands) and "Every brand, what needs you first" with reason buttons per brand, plus "Setting up" for new clients. Data: `/api/hub/command`, `/api/command/work`, `/api/read`. Drawn inside Today > Morning in Agency view by `v2.js:1110-1125` and reused by `v4.js:316`, `365`. Team only. **Not an Ads page**, but its reasons link into Ads pages. **[code]**

---

## 2. Per view

`tabInView` and the three sets decide this: `AGENCY_ONLY`, `VIEW_BOTH` (`index.html:5414-5415`), and for a client login `AGENCY_TABS` (`index.html:5386`).

| Page | Agency view (all brands) | One brand (team) | Client login |
|---|---|---|---|
| Calls (`buyer`) | Yes. Every brand, one card each, Yes / No | Yes | Yes, read only: same rows, no Yes / No, shows "With the team" / "Done" (`buyer.js:281-282`, `454`) |
| Updates (`adupdates`) | **No** (not in `VIEW_BOTH`; opening it switches you to the last brand) | Yes | Yes |
| Launch (`launch`) | Yes | Yes | **No** (in `AGENCY_TABS`) |
| All (`channels`) | **No** | Yes | Yes |
| Tests (`angles`, `tests`) | **No** | Yes | Yes |
| Change log (`changes`, `gchanges`) | **No** | Yes (under Meta / Google) | Yes |
| Trybe, Meta, Google, TikTok | Trybe yes; the platform tabs no | Yes | Yes |

So in **Agency view the Ads group is only three tabs: Calls, Launch, Trybe.** **[code]** `index.html:5415-5425`.

### 2.1 Things in the wrong view, or built and unreachable

1. **All-brands versions exist in code but can never open.** `channels` has an "Each brand, paid mix" table for `act === 'all'` (`v2.js:2417`), Tests has an all-brands table (`brand.js:585`, `1064-1075`), the Meta change log has an all-brands title (`meta.js:441`), Meta has `metaAll` (`v2.js:1186`). None of these ids are in `VIEW_BOTH`, so `show()` flips the picker to the last brand instead (`index.html:5816-5820`). Either add them to `VIEW_BOTH` or delete the dead branches. For Cole's "what is happening across every account" question, the all-brands change log and all-brands paid mix are exactly what Agency view is missing. **[code]**
2. **Agency view has no change history at all.** You cannot answer "what did we change across all brands this week" without clicking through eight brands. **[code]**
3. **A client sees the team's working list.** The client Calls page shows every suggested cut and raise before the team has decided, with internal wording. From live data (Yak Sports) a client would read "ROAS 14d 0.27 vs 2.5", "Meta counts 13 sales against Triple Whale's 0", and a row about an unverified backup card ending in 9483. That is internal analysis, and a billing detail. **[live]** `/api/buyer-list?act=brand_yak_sports`. CONFIRMED **[code]**: for a client the server removes only launch rows, the Trybe banner, the owner, the settings and the launch lists (`buyerlist.js:735-736`). Rows of kind `ai`, the tracking gap banner, `why_full` and the per brand AI headline all go to the client unchanged. The front end does not filter them either (`buyer.js:279`, `299`).
4. **Client rights on the server are wider than the menu.** `brandguard.js:289-295` lets a client login call `POST /api/meta/write`, `/api/meta/undo` and `/api/launch/prep|preview|create`, while the Launch tab is hidden from them in the menu (`index.html:5386`). The comment says the handler re-checks the brand. A read-only flag blocks non-GET for Lucky HQ (`brandguard.js:610`). For a normal client login this means the hidden page is hidden only by the menu. Worth a deliberate decision. **[code]**, impact UNVERIFIED.
5. **Tests "Needs a call" is shown to a client.** It tells the reader to "Set Result in Asana and move the task to Completed" (`brand.js:993`). A client has no Asana task to move. **[code]**
6. **The change log's "Add why" is shown to a client?** `brandguard.js:302-303` allows a client to POST and PATCH activities on its own brand. CONFIRMED **[code]**: `meta.js` has no client check anywhere (the only "client" words in the file are labels), and the client CSS only hides page head buttons (`lx.css:495`), not the row buttons. So a client login sees Add why, Use this reason, Hide, and the Summarise card with its "Client-facing update" template (`meta.js:816-830`; the server allows `POST /api/summarise` for a client with a 5 cent cap, `brandguard.js:305`). How it looks on screen is UNVERIFIED (no browser).
7. **Lucky HQ** (the Lucky owner's login inside hq.luckygolf.com) gets the team's Calls page, Launch, Campaigns, Ads, Changes and Updates for Lucky only (`hq.js:17-18`, `brandguard.js:271-280`). That is a fourth view; it is fine, but it is not written down anywhere a new team member would find it.

---

## 3. Problems

### 3.1 Labels

| Where | Problem | Evidence |
|---|---|---|
| "Calls" | reads as a meeting; also a second tab id `calls` = Meetings | `index.html:5304`, `5309` **[code]** |
| Crumb on Calls | CORRECTED: the crumb reads "Ads / Calls". The base table says "Buyer list" (`index.html:3756`) but a later override sets `buyer: ['Ads', 'Calls']` (`index.html:5287`). The real problem is that `TAB_CRUMB` is patched in four places (`3765`, `3766`, `5286`, `5291`), so nobody can tell which name wins without reading all four | `index.html:3756`, `5287` **[code]** |
| "Launch" | nothing launches; ads go up paused | `index.html:3662` **[code]** |
| "All" | a one-word tab that means "all channels side by side". Title on the page is "All channels", the crumb on screen is "Ads / All" (last override wins, `index.html:5291`). "Ads / Overview", "Ads / Accounts" and "Ads / All channels" are earlier overrides that never show (CORRECTED). Two names on screen (All, All channels), three dead ones in code | `index.html:5304`, `3760`, `3765`, `3768`, `5287`, `5291`, `v2.js:2373` **[code]** |
| "Updates" vs "Ad updates" vs "Changes" vs "Change Log" vs "Meta changes" | five labels for two views of one list | `index.html:5304`, `5476`, `5474`, `meta.js:441`, `1448` **[code]** |
| "Tests" with sub switch "Every test / Needs a call" | "Needs a call" uses the same confusing word. The first view is really "Angles", for the strategist | `index.html:5327`, `3677-3678` **[code]** |
| Row tags on Calls | raise, cut, trim, refresh, keep, note, tidy, plus "Your call", "Morning read", "Not spending", "Minimum". 11 kinds | `buyer.js:40-41` **[code]** |
| "Later" vs "Skip" vs "Not now" | the button says Later, the help text says Skip, the server comment says Not now | `buyer.js:465`, `298` **[code]** |
| "Open in Locus" on a row | you are already in Locus. It means "open this ad set on the Campaigns page" | `buyer.js:465` **[code]** |
| "at stake" | "$1,247 at stake" is never explained on the page | `buyer.js:323` **[code]** |

### 3.2 Missing purpose line

- **Calls and Launch strip their own purpose line.** `buyer.js:266` and `:310` remove `<p class="ph-sub">` from the page head on purpose. The purpose only lives in the "..." menu. So the two pages Cole finds most confusing are the two that hide the sentence saying what they are for. **[code]** NUANCE added in verification: both pages do print their own grey hint line in its place ("Yes makes the change in Meta (logged, Undo for 24 hours). No leaves it and teaches Locus your reason.", `buyer.js:290-292`). That line says how to use the page, not what the page is.
- **No `TAB_PURPOSE` entry at all** for: `adupdates`, `channels`, `changes`, `campaigns`, `adcreative`, `mtoday`, `google` sub pages are fine, `morning`, `month`. For this area: **Updates, All and Change log have no purpose sentence** (`index.html:3648-3699`). **[code]**
- The purpose for `launch` says "Launch a card from its row; the ads go up paused" which is right, but hidden (see first bullet).
- `tests` and `angles` purposes start "For the media buyer:" and "For the strategist:", which is good, but a client reads the same sentence.

### 3.3 Duplicates

1. **Updates and Change log** are the same data (section 0). Two tabs, two places in the menu (one top level, one buried under Meta > Changes).
2. **Calls rows and "Tests > Needs a call"** both tell the buyer to judge an ad set. A test ad set that crosses a rule appears in both, with different verdict words (Cut vs Loser). **[code]** `hub.js:319` rules vs `brand.js:919`.
3. **Launch tab vs Make > Pipeline (Ready column) vs the /launch skill's launch board.** Three places list "what is ready to go into Meta". The Launch tab only knows about ads Locus itself created (see 3.6).
4. **All vs Today > Morning vs Money > Month.** The first 3 tiles on All (revenue, ad spend, MER) and the "Revenue and ad spend by day" chart are, by the code's own comment, "the same chart as Home" (`v2.js:2405`). **[code]**
5. **"What we did" (Calls) vs Updates.** Both are "tell the client what changed". One drafts a Slack message from today's Yes rows; the other is a standing page fed by `client_why`. A change made with Yes but without a `client_why` shows in one and not the other. CONFIRMED **[code]**: a Yes on the Calls page does NOT send a `client_why`. It sends only `reason: "From the Buyer list: ..."` (`buyer.js:654`, `679`, `706`, `811`); no file in `profit/` except `meta.js`, `callscreen.js` and `desk.js` mentions `client_why`. So a change made by pressing Yes in the app never reaches Updates until someone opens Meta > Changes and types the client's why. Only changes made through the chat tool (`meta_write` with `extra.client_why`) show up by themselves. The team hint on Updates ("buying-call changes carry theirs", `v2.js:3513`) is true for the chat flow and false for the page.
6. **Drops and sales** lives only as a button on Calls and Launch, while offers and dates live in Calendar > Season. Two places that know "which sale is on".

### 3.4 Too long, and how to split

- **Calls** in Agency view is one endless page: every brand, every row, each row with number chips, a why and a strip of ad thumbnails. Live: Yak Sports alone returns 6 rows and 21 + 28 ads behind two of them; the JSON for one small brand is about 25K characters. **[live]** Split into sub tabs:
  1. **To decide** (only rows with Yes / No).
  2. **Watching** (keep, note, "nothing to do" rows: today these are mixed in with decisions; on Yak 4 of 6 rows had no decision to make).
  3. **Done today** (Yes rows, with "What we did").
  4. **Settings** (owner, Slack post, launch days, drops, lessons) instead of four top bar buttons.
  And collapse brands with nothing to decide to one line.
- **Updates**: live, Bonk has at least 122 client-visible changes in 45 days (the reply was cut at 60K characters), 75 of them "Turned on" and 42 "Turned off", mostly single ads preloaded for Black Friday. One box per ad, each with up to 8 thumbnails. **[live]** Fix: group same-day, same-type changes into one box ("Turned on 21 Cyber Monday ads in Black Friday | Everyone"), default the window to 7 days with "Older" folded, and put budget and structure changes first.
- **Launch**: "Launched, last 30 days" for Bonk is at least 109 rows, 97 of them paused. **[live]** Split into **Ready to load / Scheduled / Loaded** sub tabs; in Loaded, group by ad set and day.
- **All**: 8 tiles, a chart, a 10 column table, a model comparison, a stacked chart. Fine as one page once the top 3 tiles stop repeating Morning.
- **Change log (Meta)**: already split into "that matter" and "everything else". OK.

### 3.5 Dead or half built

1. **`actions.js` is dead code that still loads.** 677 lines, loaded on every page (`index.html:2424`), reachable by no route (`index.html:5801`). `tasks.js` and `calls.js` replaced it. **[code]**
2. **`today` id**: still in `TAB_PURPOSE`, `TAB_CRUMB`, `TAB_WHO`, and the dispatch table, but `show()` rewrites it to `buyer` (`index.html:5806`). Dead. **[code]**
3. **`ROLE_TABS`, `applyRole`, `whoChip`**: the role filter was removed 2026-10-08 (`index.html:3778-3789`) but `TAB_WHO` is still maintained. It lists `launch: 'buyer'` and has no entry for `adupdates`. **[code]**
4. **All-brands branches** of All, Tests, Meta, Change log (2.1 item 1). **[code]**
5. **The Launch page only knows what Locus launched.** `p_launch` rows come from `/api/launch/create`. Live, all 109 Bonk launches have `source: "asset"`, `num: null`, `batch_id: null`, `cards: null`: they were loaded through the API with no Pipeline card behind them, so the "Card" button is missing on every row and the Pipeline cards never moved to Live. **[live]** This matches the open note in the media-buying log ("cards don't move to Live when loaded").
6. **Refresh rows**: Yes on a "refresh" row "asks Locus to brief a new version" (`buyer.js:43`, `DO_TIP.brief`). UNVERIFIED where that brief lands or whether anyone sees it.
7. **`/api/buyer-list/disagree` refuses non-rule rows** ("Which call?"), so No with a reason fails on AI rows. Noted twice in the media-buying log (11-11, 11-13). CONFIRMED **[code]**: `buyerai.js:202` throws "Which call?" when the posted row has no `object`. Rows that are not in today's list (hand-made rows from chat) have none.
8. **Google and TikTok have no suggested changes on this page.** Goals per platform exist "Meta in calls, Google/TikTok in the leak finder" (ad-calls-v2 note). So "Today's changes" is Meta only but does not say so.

### 3.6 Bugs and data problems seen in live data

1. **`"[object Object]"` inside `card.ad_ids`.** Yak Sports, three rows: `"ad_ids":[..., "[object Object]"]`. An object is being pushed into a list of ids as a string (most likely `top_ad` or `anchor_ad`). Any code that looks up those ids gets a miss. **[live]**, seen again 2026-11-23 on three rule rows. Exact cause CONFIRMED **[code]**: `buyerlist.js:475` builds the id list from `r.top_ad`, but `top_ad` is an object `{ad_id, name, share}` (set in `profit/worker/src/hub.js:584`, passed through at `buyerlist.js:212`), so `.map(String)` turns it into "[object Object]". The fix is `r.top_ad && r.top_ad.ad_id`. It is not in `buyerai.js`. Effect today is small: the top ad is already in the list on these rows, and `rowAds` drops non-numeric ids (`buyerlist.js:490`).
2. **The same ad set appears twice with opposite advice.** Yak "Early Black Friday | Everyone": row 1 (AI) "Turn off this set after Nov 25" with Yes / No; row 2 (rule, kind mixed) "Leave it on at $100 a day". Both are right in context, but they are two cards for one object. They should merge into one row: "Leave on until Nov 25, then off". **[live]**
3. **A non-ad task is a Yes / No row.** "Get backup card 9483 verified before Friday. Yes means chase them this morning." That is a task for a person, not a change in the ad account. It belongs in My work / Tasks. **[live]**
4. **A dated instruction cannot be scheduled.** "Turn off after Nov 25" has `do: null`. Yes only marks it decided; nothing turns the set off on Nov 25. The log shows this exact class of thing being tracked by hand (Nov 30 switch-on lists). **[live]** + **[code]** `buyer.js:452` title text "Mark it decided: you made the change, or will."
5. **Per-ad status is null.** Every ad in the row strips has `"status": null` (`rowAds`), so a strip cannot show which ads in the set are on. **[live]** (first agent; I did not re-pull the strips). Cause CONFIRMED **[code]**: the `ads` table has a `status` column (`schema.sql:86`) but nothing ever writes it. The sync inserts only `act_id, ad_id, name, adset_id, campaign_id` (`worker.js:948-950`, `8972`). `adNumbers` reads that empty column (`buyerai.js:126`, `149`). So the "Off" mark on strips (`buyerlist.js:505`) can never show.
6. **`launch_today: true` with 0 cards and `next_launch` Thursday 0 cards** on a Monday. Harmless, but the Launch page then opens with "Nothing to launch today" above 100+ loaded rows. **[live]**
7. **`meta_live` has no "on only" filter and is cut off.** Bonk returns 58 campaigns (4 on) and 293+ ad sets (9 on) and the ads never arrive: the reply was cut at 60,000 characters. 93% of the payload is paused history. **[live]** `metawrite.js:1332-1362` reads up to 3 pages of 300 ad sets and 4 pages of 500 ads with no status filter.
8. **`meta_live` hides scheduling unless `season=1`.** Without it there is no start or end time, so "Black Friday | Everyone" on Bonk reads ACTIVE on Nov 23 although it does not start until Nov 26. On screen, an ad set that is "on but not started" looks the same as one that is spending. **[live]** + **[code]** `metawrite.js:1342`.
9. **Updates window end is `2999-12-31`** (cosmetic, `worker.js:10501`).

### 3.7 Empty states

- Calls, nothing to do: "No ad set crossed a rule, no test minimum is due off." Good. **[code]** `buyer.js:294`
- Updates in Agency view (if ever reached): "Pick one brand in the menu". OK. `v2.js:3477`
- Updates with no `client_why` yet: "Nothing has changed yet." **Wrong for the team**: plenty changed, it just has no client why. The team hint explains it, but a client reads "Nothing has changed yet" on an account that changed daily. `v2.js:3512` **[code]**
- Launch, nothing ready: "Nothing to launch today". OK.
- Tests with no target CPA: no suggested calls for that brand; UNVERIFIED how the page says so.
- Brand with no Meta account (SpeedIn has `meta_act: null`, **[live]** `locus_brands`): Calls returns no rows; Updates skips the creative read (`noMeta`, `v2.js:3481`). OK.

---

## 4. Data we have but do not show, and work still done outside Locus

### 4.1 Data we already store or can read

| Data | Where | Shown today? |
|---|---|---|
| Ad set start and end time | `meta_adsets.start_time`, `end_time` (`worker.js:388`, `398-407`) | Only inside the War Room (`season=1`) and in AI sentences. Not on Campaigns, Calls or any "live" view |
| Campaign and ad set status, daily budget, test minimum, spend cap, live | `/api/meta/live` (`metawrite.js:1332`) | Campaigns page status and budget columns (`v2.js:1283-1284`) |
| Every ad's status | `/api/meta/live` `ads{}` only (live read). CORRECTED: the stored `ads.status` column exists (`schema.sql:86`) but is never filled, so there is no stored ad status | Campaigns drill down; not on Calls strips |
| Date an ad first spent | `ads.first_spend_date` | Used for "Day N of judge days" on tests only |
| Per-ad daily spend, impressions, clicks, video, reach | `ad_daily` (`schema.sql:91+`) | Ads page, Calls strips |
| Per-ad Triple Whale sales and revenue, last click and first click | `tw_ad_attr` | Calls (role: opens / closes), Ads page |
| Hourly account spend today | `hourly_insights` (`schema.sql:43-52`) | Meta > Today only |
| The season's offers and dates per brand | `p_season_phase` (profit worker `season.js`) | Calendar > Season only. Never joined to an ad set |
| Drops and one-time sales with their ad tag and end date | `p_drop`, `p_drop_lock` (`drops.js:40-42`) | A button on Calls |
| Which Pipeline card an ad belongs to | `p_card_ad` (`boardauto.js:48`), the number at the start of the ad name | Pipeline; not on Calls or a live view |
| What Locus loaded, who, when, and its status now | `p_launch` (`launch.js:53`) | Launch page |
| Every write with before, after and undo | `p_meta_write`, `p_ext_write` | Change log, Updates |
| Buyer lessons (every No and why) | `p_buyer_lesson` (`buyerai.js:55`) | "Your calls" link, one brand only |
| Yes / No per row per day | `p_buyer_decision` (`buyerlist.js:516`) | "x of y decided" today only. No history, no "how often do we agree with Locus" |
| AI cost per day | `aiSpend:buyer:<day>` | Inside the Slack post window only |
| Ready card vs Meta check | `/api/buyer-list/ready-check` | Launch page |
| Billing and account limits | UNVERIFIED where stored; the AI row knew "backup card 9483 unverified" and the War Room has `KNOWN_LIMITS` hard coded | Not shown as a page |

### 4.2 Still done outside Locus (from code gaps and the media-buying log)

**Ads Manager**
CORRECTED after reading `metawrite.js`: several of these are built on the server and only lack a screen. The log lines from 11-11 and 11-13 are out of date.
- Create a campaign: the server has `meta_create_campaign` (`metawrite.js:774`) but only as a Strategist (Ask bar) action. It is not a kind on `/api/meta/write` (`KIND`, `metawrite.js:1254`), so no screen and not the chat tool. Half built.
- Create an ad set: kind `create_adset` exists on `/api/meta/write` (`metawrite.js:796`, `1264`). No screen uses it. Half built.
- Set or change start and end dates: kind `schedule` exists (`metawrite.js:738-750`, `1266`). No screen uses it. Half built.
- Edit ad copy: kind `ad_copy` exists (`metawrite.js:837`, `1268`). No screen uses it.
- Audience edits: `meta_targeting` and `meta_bid` exist as Strategist actions only (`metawrite.js:654`, `689`). No screen.
- Partnership (creator) ads on Lucky: paste in Ads Manager. Still outside.
- Duplicate an ad set: WRONG in the first draft. It is built and on screen: Meta > Campaigns has Duplicate and Rename (`v2.js:1482`, `1560-1570`, kind `duplicate`).
- Delete or archive old ads to get under the 50 limit.
- Raise the account spending limit, verify a payment card.
- Fix a rejected ad.
- Budget by hand in Ads Manager does not move the past-buyer cap (bfcm-meta-structure note).

**Asana**: setting a test's Result and moving it to Completed (`brand.js:993`). Briefs are typed there.

**Frame**: the right folder for a card's files has to be found by hand when `frame-pull` picks the wrong link (log 11-13).

**Slack**: client updates are drafted in Locus but approved and sent by Cole; the strategist note for Lucky is a separate Slack draft; the daily list is read in Slack by some.

**Shopify**: checking that a sale price or discount end date matches the ads.

**Klaviyo**: nothing in this area.

**Sheets / chat memory**: the "switch on Nov 30" lists, recheck dates ("Dartee back to $720 Monday if..."), budget ladder. These live in notes, not in Locus. A suggested change cannot be given a date.

**Claude chat with the Locus MCP**: on 11-17 to 11-21 most Bonk loads were done through chat (`source: asset`, by cole@). The page does not tell a teammate that this happened or why.

---

## 5. "What is live" view: design in words

### 5.1 The question it answers
"For this brand, what is switched on in the ad account right now, what is it spending, is it working, how long has it run, and which offer is it for?" One screen. No paused history unless asked.

### 5.2 Where it sits
New tab **Ads > Live now**, first in the Ads group, in all three views.
- **Agency view**: one row per brand: campaigns on, ad sets on, ads on, total daily budget, spend today, 7-day result vs goal, the offer running now, and a warning chip (see 5.5). Click a brand to open its tree.
- **One brand**: the tree below.
- **Client login**: the same tree, read only, no budget editing, wording softened ("Running" not "ACTIVE"). Replaces the client's need for the Calls page.

### 5.3 The tree (one brand)

Header strip: `4 campaigns on · 9 ad sets on · 61 ads on · $500 a day budget · $212 spent today so far · 7 days: $41 a sale vs $25 goal`.

Then three levels, each row folds:

**Campaign row**
- Name, an **offer chip** ("Early Black Friday, ends Nov 25", "Evergreen", "Holiday, starts Dec 1", "Test")
- Budget: "$250 a day" (or "budget on ad sets")
- Spend today
- 7 days: spend, sales, cost per sale or ROAS, coloured against the goal
- Days live
- State: **Running / On, starts Nov 26 / On, ended / On but not spending / Learning limited / Has a problem**

**Ad set row** (indented)
- Name, audience word if the name carries it (New people, Past buyers, Everyone)
- Budget or cap or test minimum ("cap $40", "min $20")
- Spend today, 7 days result vs goal, days live, starts and ends
- Count: "12 ads on, 38 off" and the 50 limit warning when close
- Chip if Locus has a suggested change on it today ("Suggested: turn off"), linking to Today's changes

**Ad row** (indented, thumbnail)
- Thumbnail (plays), name, the Pipeline card number
- Spend today, 7 days result, share of the ad set's spend, days since first spend
- Role chip (opens journeys / closes sales) from first click vs last click

Controls at the top: **On now** (default) / **Starting soon** / **Ended in the last 7 days** / **Everything**. A search box. "Group by offer" switch, which re-sorts the tree as Offer > campaign > ad set.

At the bottom, folded: **"On in Meta but should not be"** and **"Should be on but is not"** (see 5.5).

### 5.4 Which existing data supports each column

| Column | Source that already exists | Gap |
|---|---|---|
| What is on (campaign, ad set, ad) and its real state | `/api/meta/live` live (`metawrite.js:1332`): `status` and `eff` at all three levels. Stored copies: `meta_campaigns.status`, `meta_adsets.status` (this one holds the effective status, `worker.js:407`). CORRECTED: `ads.status` is never written, so ad status must come from the live read or the sync must start saving it. Also CORRECTED from live data: Meta keeps `eff: ACTIVE` on an ad set after its end time (Yak "Early Black Friday \| Everyone" ended 2026-11-23 00:00 and still reads ACTIVE), so "on" must be `eff = ACTIVE` AND started AND not ended | Add a `live=1` option that returns only objects whose `eff` is ACTIVE (plus scheduled), so the reply is small. Live Bonk: 4 of 58 campaigns, 9 of 293 ad sets |
| Budget, cap, test minimum | `/api/meta/live`: `daily`, `lifetime`, `min`, `cap`; stored `meta_campaigns.daily_budget`, `meta_adsets.daily_budget`, `min_spend` | none |
| Starts, ends | `meta_adsets.start_time`, `end_time` (synced, `worker.js:398`); `/api/meta/live?season=1` | Campaign `start_time` / `stop_time` are not stored (only read ad hoc at `worker.js:8952`). Add two columns |
| Spend today | Account level: `hourly_insights` and `daily_insights` (today's row). Ad level: `ad_daily` for today if the hourly sync writes it | **UNVERIFIED** whether `ad_daily` holds a partial row for today. If not, one Meta insights call per brand at ad level with `date_preset=today` (the same read `/api/pacing` does at account level) |
| 7-day spend, CTR, CPM, frequency per ad | `ad_daily` summed by `ad_id`, rolled up by `ads.adset_id` and `ads.campaign_id`. Already done by `adNumbers` (`buyerai.js:118`) and `/api/hub/creative` | none |
| 7-day sales, revenue, cost per sale, ROAS | `tw_ad_attr` (`lastPlatformClick`), per the Triple Whale rule. Meta's own count as a second number | Today's sales land overnight; show "so far, Meta" for today only |
| Goal to compare against | `accounts.target_cpa`, `target_roas`, plus the per-platform goal and the campaign objective (leads use CPL) | none; `/api/hub/creative` already returns `goals` |
| Days live | Ad: `ads.first_spend_date` (or `created_time`). Ad set: `meta_adsets.start_time` or `created_time`. Campaign: `meta_campaigns.created_time` or first day with spend in `ad_daily` | none |
| Offer or phase | Three signals, in order: (1) `p_drop.tag` matches the ad or ad set name; (2) the ad set name's first part matched to a `p_season_phase` name ("Early Black Friday", "Black Friday", "Holiday": live Bonk and Yak names already follow this); (3) the ad set's start and end dates fall inside a `p_season_phase` window. Fallback: "Evergreen". Lead campaigns from the objective = "Giveaway / leads" | No stored link today. Build `offerOf(adset)` as a function first; later add an `offer` field Cole can correct by hand per campaign or ad set |
| Pipeline card behind an ad | `p_card_ad`, or the number at the start of the ad name | Ads loaded through the API have no card (live: all 109 Bonk loads) |
| Locus has a suggestion on it | `/api/buyer-list` rows by `adset_id` / `ad_id` / `campaign_id` | none |
| Last change and who | `p_meta_write`, `activities` by `object_id` | none |

So everything except "spend today per ad" and "campaign start and stop" is already stored. The view is mostly a join.

### 5.5 The checks that make it more than a table
These are the things Cole currently finds by reading Ads Manager:
1. **On, but its offer is over** (ad set end date passed, or name says an ended phase, or its `p_drop` closed). Live example (CORRECTED 2026-11-23): Yak "Early Black Friday | Everyone" has a Meta end time of Nov 23 00:00, so it already stopped, while today's list says "leave it on until Nov 25" and "turn it off after Nov 25". The rules and the morning read never look at the end time (`hub.js` and `buyerai.js` have no `end_time`; only the "not spending" check does, `buyerlist.js:246`).
2. **On, not started yet** (start time in the future). Live example: Bonk "Black Friday | Everyone" on Nov 23.
3. **On, but spent $0 in 3 days** (already computed as `stalled`, `buyerlist.js:233-262`).
4. **Ad set near 50 on ads.**
5. **Ads on inside an off ad set or campaign** (they look on, they are not). `eff` already says `CAMPAIGN_PAUSED` / `ADSET_PAUSED`.
6. **Should be on and is not**: a Ready or dated card whose ads are "In Meta, off" (already computed by `readyCheck`, `buyerlist.js:394`), and preloaded ads with a known switch-on date.
7. **Budget set by hand in Ads Manager** since the last Locus write (compare `meta_campaigns.daily_budget` with the last `p_meta_write`).
8. **Ad copy date does not match the ad set dates** (later; needs the ad text).

### 5.6 Size
M for the tree from stored data (new route `GET /api/live?act=` that joins `meta_campaigns`, `meta_adsets`, `ads`, `ad_daily`, `tw_ad_attr`; one page in `v2.js` reusing the Campaigns table rows and the ad thumbnails). S for the `live=1` filter on `meta_live`. M for the offer mapping and the checks. S for the Agency view roll-up once the route exists.

---

## 6. Recommendations

Size: S = under a day, M = a few days, L = a week or more.

### Rename
| # | Change | Why | Size |
|---|---|---|---|
| R1 | "Calls" to **"Today's changes"**; rows are "suggested changes"; remove the word "call" from this page, its crumb, the Slack post name ("Buyer list message"), the write reason ("From the Buyer list") and Tests ("Needs a call" to "Ready to judge") | "Call" must only ever mean a meeting | S |
| R2 | "Launch" to **"Load ads"** | Nothing goes live; the ads go up paused | S |
| R3 | "Updates" to **"What we changed"**; Meta "Changes" to **"All account changes"** | Says which is the client's and which is everything | S |
| R4 | "All" to **"All channels"** and collapse the four `TAB_CRUMB` override blocks into one table | A one-word tab that means nothing alone | S |
| R5 | "Tests" sub tabs to **"Angles"** and **"Ready to judge"** | Matches who uses each | S |
| R6 | Buttons: "Later" everywhere (drop Skip / Not now); "Open in Locus" to "Open the ad set" | One word per action | S |

### Move
| # | Change | Why | Size |
|---|---|---|---|
| M1 | Put "What we changed" and "All account changes" as two sub tabs of one **Changes** tab at the top level of Ads, with a platform switch | Today one is top level and the other is three clicks deep | M |
| M2 | Move "Angles" to Make (it is the strategist's memory); keep "Ready to judge" in Ads or fold it into Today's changes | Ads becomes the buyer's group only | S |
| M3 | Move Drops and sales, launch days, owner, Slack post into one **Settings** sub tab (or Brand settings > Goals and ad rules) | Four top bar buttons that are settings | S |
| M4 | Move non-ad rows (billing, "chase the client") out of Today's changes into Tasks / My work | Yes / No on a row that changes nothing in Meta | M |
| M5 | Add the all-brands change log and all-brands "All channels" to Agency view (`VIEW_BOTH`) | The code exists; Agency view today has only Calls, Launch, Trybe | S |

### Merge
| # | Change | Why | Size |
|---|---|---|---|
| G1 | One row per object on Today's changes: merge the rule row and the AI row for the same ad set | Live: two opposite cards for one ad set | M |
| G2 | "What we did" writes the `client_why` for each Yes row, so the Slack draft and "What we changed" are one source | Two ways to tell the client the same thing | M |
| G3 | Group same-day, same-type changes into one box on "What we changed" | Live: 117 on/off boxes for Bonk | M |
| G4 | Test ad sets get one verdict: the test's (Winner / Keep / Loser) shown on the Today's changes row | Same ad set judged in two places with different words | M |

### Split
| # | Change | Why | Size |
|---|---|---|---|
| S1 | Today's changes into sub tabs: **To decide / Watching / Done today / Settings** | Page is too long; most rows need no decision | M |
| S2 | Load ads into sub tabs: **Ready / Scheduled / Loaded** | 100+ loaded rows under an empty "ready" list | S |
| S3 | A client version of Today's changes that shows only decided changes in plain words (or drop it for clients and send them to "What we changed" and "Live now") | Clients read internal analysis and a card number today | M |

### Remove
| # | Change | Why | Size |
|---|---|---|---|
| X1 | Delete `actions.js` and its script tag; delete the `today` id, `ROLE_TABS`, `applyRole`, `TAB_WHO` | Dead code, loaded on every page | S |
| X2 | Delete or wire the dead all-brands branches (see M5) | Unreachable | S |
| X3 | Drop the 3 duplicate tiles and the duplicate chart from All channels | Same as Morning | S |

### Fix
| # | Change | Why | Size |
|---|---|---|---|
| F1 | Stop stripping the purpose line on Calls and Launch; add purpose lines for Updates, All, Change log | The confusing pages hide the one sentence that explains them | S |
| F2 | `"[object Object]"` in `card.ad_ids` | Live bug | S |
| F3 | `meta_live`: add `live=1` (on and scheduled only) and always return start and end | Reply is 93% paused history and gets cut at 60K | S |
| F4 | Client empty state on "What we changed": do not say "Nothing has changed yet" when changes exist without a why | Misleading | S |
| F5 | Decide on purpose whether a normal client login may call `/api/meta/write` and `/api/launch/create` | Menu hides it, server allows it | S |
| F6 | Fill per-ad `status` in the row strips | Cannot see which ads are on | S |
| F7 | Tie API loads to a Pipeline card (card number from the ad name) so cards move to Live | Live: 109 loads, 0 linked to a card | M |

### Build new
| # | Change | Why | Size |
|---|---|---|---|
| B1 | **Live now** tab (section 5), all three views | Cole's side note; today the only way is Ads Manager | M |
| B2 | **Dated changes**: a suggested change can carry a date ("turn off Nov 25 11:59pm", "turn on Nov 30 12:00am") and Locus does it, with a line in Slack when done | The Nov 30 switch-on lists live in chat notes | L |
| B3 | Offer field on campaigns and ad sets, fed from Season phases and Drops | Needed for Live now, and for "is an ended offer still running" | M |
| B4 | CORRECTED: put screens on what the server already does: create ad set (`create_adset`), set start and end (`schedule`), edit ad copy (`ad_copy`), and move create campaign and edit exclusions from the Ask bar onto the Campaigns page. Duplicate is already on screen | The remaining reasons to open Ads Manager; the hard part is done | M |
| B9 | Save each ad's status in the nightly sync (`ads.status`) | Needed for Live now from stored data, the strips' Off mark, and F6 | S |
| B10 | A Yes on Today's changes writes a `client_why` (drafted by Locus, editable in the confirm window) | Today only chat-made changes reach the client's page | S |
| B5 | Recheck reminders: "look again Monday if ROAS holds" as a dated row on Today's changes | Rechecks live in notes | M |
| B6 | Agreement history: how often Yes vs No per brand and per rule, from `p_buyer_decision` | Shows whether the rules or goals are wrong | S |
| B7 | Google and TikTok suggested changes on the same page, or a clear "Meta only" label | Page claims "the ad accounts" | M |
| B8 | Account health strip per brand: spending limit, payment method, rejected ads | Came up as an AI note only | M |

### Suggested order
1. R1 to R6, F1, X1 (one small pass; fixes most of the confusion with no new logic).
2. F2, F3, F6, M5 (bugs and the Agency view gap).
3. B1 Live now with B3.
4. S1, G1, M4, S3 (make Today's changes short and client safe).
5. M1, G2, G3 (one Changes page).
6. B2, B5, then B4.

---

## Verification

Second pass, 2026-11-23, by a different agent. Read-only. I re-read the code behind each claim and re-pulled two live reads: `/api/buyer-list?act=brand_yak_sports&ads=0` and `/api/meta/live?act=brand_yak_sports&season=1`. I did not open the app in a browser. Wrong statements above are fixed in place and marked CORRECTED. Line numbers are from this worktree.

### Verdicts

| # | Claim in the report | Verdict | What is true |
|---|---|---|---|
| V1 | The crumb on Calls still reads "Buyer list" (0, 3.1) | **WRONG** [code] | The crumb reads "Ads / Calls". `index.html:5287` overrides the base table. `TAB_CRUMB` is patched in four separate blocks (`3765`, `3766`, `5286`, `5291`); that is the real mess. |
| V2 | "All" has three crumbs: Overview, Accounts, All channels (3.1) | **WRONG** [code] | On screen it is "Ads / All" (`index.html:5291`, last override). The other three never show. Tab says "All", page title says "All channels". |
| V3 | Ads group = Calls, Updates, Launch, All, Meta, Google, TikTok, Trybe, Tests (1) | CONFIRMED [code] | `index.html:5304`. |
| V4 | Agency view shows only Calls, Launch, Trybe from Ads (2) | CONFIRMED [code] | `VIEW_BOTH` at `index.html:5415`; `tabInView` at `5418-5425`. |
| V5 | Opening a brand-only page in Agency view flips the picker to the last brand (2.1.1) | CONFIRMED [code] | `index.html:5816-5820`. |
| V6 | All-brands branches exist and cannot open: All (`v2.js:2417`), Tests (`brand.js:585`), Meta (`v2.js:1186`, `1606`), change log (`meta.js:441`, `717`) | CONFIRMED [code] | One nuance: the all-brands Tests data is not wasted. `/api/brand/tests-overview` is also read by `desk.js` and `index.html`. Only the Tests page table is unreachable. |
| V7 | A client sees the Calls list read only (2) | CONFIRMED [code] | `brandguard.js:266` allows `GET /api/buyer-list`; `buyer.js:55`, `289`, `454`. |
| V8 | A client sees AI note rows, tracking gap lines and internal wording (2.1.3) | CONFIRMED [code + live] | Server strips only launches, the Trybe banner, owner, settings (`buyerlist.js:735-736`). Live Yak rows a client would get today: "Get backup card 9483 verified", "Meta counts 13 sales against Triple Whale's 0", "ROAS 14d 0.27 vs 2.5", plus the full `why_full` text. |
| V9 | A client login may call Meta write, undo and Launch create (2.1.4) | CONFIRMED [code] | `brandguard.js:289-295`. Also allowed: `POST /api/buyer-list/state` (hide a row until tomorrow), `POST /api/activities`, `PATCH /api/activities/<id>`, `POST /api/summarise`. The comment says this is on purpose ("the SAME propose / confirm path the team uses"). Whether Cole wants it is the open question. Impact on screen UNVERIFIED. |
| V10 | Change log shows "Add why" to a client (2.1.6) | CONFIRMED [code], screen UNVERIFIED | No client check in `meta.js`. Client CSS hides only page head buttons (`lx.css:495`). |
| V11 | Tests "Needs a call" tells a client to set Result in Asana (2.1.5) | CONFIRMED [code] | `brand.js:993`. |
| V12 | Lucky HQ is a fourth view (2.1.7) | CONFIRMED [code] | `hq.js:17-18`, `brandguard.js:271-280`, `buyer.js:55`, `buyerlist.js:737`. |
| V13 | Calls and Launch strip the purpose line (3.2) | CONFIRMED [code], with nuance | `buyer.js:266`, `310`. Both print their own hint line instead. |
| V14 | No `TAB_PURPOSE` for `adupdates`, `channels`, `changes` (3.2) | CONFIRMED [code] | `index.html:3648-3699`. Also none for `campaigns`, `adcreative`, `mtoday`, `morning`, `month`. `gchanges` has one. |
| V15 | Updates and Change log are one list at two depths (0) | CONFIRMED [code] | `worker.js:10498-10536` reads `activities` where `client_why` is filled, limit 400, 45 days. The page title is "Ad updates" (`v2.js:3478`), the tab is "Updates": one more name. |
| V16 | Does a Yes on Calls write `client_why`? (3.3.5, was UNVERIFIED) | **Answered: NO** [code] | `buyer.js:654`, `679`, `706`, `811` send only `reason`. So Yes in the app does not feed Updates. Only chat `meta_write` with `extra.client_why`, or Add why by hand, does. This makes G2 more important than the report said. |
| V17 | `actions.js` is dead but loaded (1.7, 3.5.1) | CONFIRMED [code] | Script tag `index.html:2424`; `show()` rewrites the id at `5801`; `window.ActionsTab` is referenced nowhere else except the dispatch entry that cannot run. 677 lines. |
| V18 | `today` id is dead; `ROLE_TABS`, `applyRole`, `whoChip`, `TAB_WHO` are leftovers (3.5.2, 3.5.3) | CONFIRMED [code] | `index.html:5806`, `3774-3789`. `applyRole` now only removes a class. The role click handler at `3792` still runs if a `data-role` button exists: UNVERIFIED whether one still does. |
| V19 | Launch page only knows Locus loads; API loads have no card (3.5.5) | CONFIRMED [live], refined [code] | Live Yak: 4 launched rows, all `card_id: null`, `by: cole@`. The code does move a card to Live when a card id is passed (`launch.js:674`, `736-747`). Chat loads call `/api/launch/create` without one. So the gap is the chat flow, not the page. |
| V20 | Refresh rows: where does the brief land? (3.5.6, was UNVERIFIED) | **Answered** [code] | `buyer.js:658-662`: Yes opens the Ask bar with a typed prompt ("Brief three iterations of it as an Asana brief") and marks the row decided at once. Nothing is created unless the person then runs the ask. A Yes can be recorded with no brief made. |
| V21 | `/api/buyer-list/disagree` refuses non-rule rows (3.5.7) | CONFIRMED [code] | `buyerai.js:202`. |
| V22 | `"[object Object]"` in `card.ad_ids` (3.6.1) | CONFIRMED [live + code], cause corrected | `buyerlist.js:475`, not `buyerai.js`. One line fix. Low impact. |
| V23 | Same ad set twice with opposite advice (3.6.2) | CONFIRMED [live] | Still there today: keys ending `ai` and `mixed` for ad set 120253050302780530. |
| V24 | A billing task is a Yes / No row (3.6.3) | CONFIRMED [live] | Row `ai:yak-sports-ad-account`, `decide: true`, `do: null`. |
| V25 | A dated instruction cannot be scheduled (3.6.4) | CONFIRMED [live + code] | `do: null`; Yes only records. Note the server could do it: kind `schedule` exists (V36). |
| V26 | Per-ad status is null (3.6.5) | Cause CONFIRMED [code]; live not re-pulled | `ads.status` is never written. |
| V27 | `launch_today: true` with 0 cards (3.6.6) | CONFIRMED [live] | Same today. |
| V28 | `meta_live` has no on-only filter and is cut at 60K (3.6.7) | CONFIRMED [code + live], one addition | `metawrite.js:1332-1350`. There IS a `campaign=<id>` filter (`metawrite.js:1352-1358`) the report missed; the chat tool `meta_live` does not expose it, `locus_get /api/meta/live?campaign=` does. Live Yak with `season=1`: 14 campaigns (3 on), about 85 ad sets (4 with status ACTIVE in a campaign that is on). |
| V29 | Start and end only with `season=1` (3.6.8) | CONFIRMED [code + live] | `metawrite.js:1342`, `1348`. With `season=1` the ads are dropped. So no single read gives ads plus dates. |
| V30 | An ad set reads ACTIVE before it starts (3.6.8) | CONFIRMED in kind [live] | And the reverse is true too: an ended ad set still reads ACTIVE (Yak EBF, end 2026-11-23 00:00). |
| V31 | Updates window end is 2999 (3.6.9) | CONFIRMED [code] | `worker.js:10501`. Cosmetic. |
| V32 | "Nothing has changed yet." empty state (3.7) | CONFIRMED [code] | `v2.js:3512`. |
| V33 | `meta_adsets.start_time` / `end_time` stored (4.1) | CONFIRMED [code] | `worker.js:388`, `398-407`. Also `meta_adsets.status` stores the effective status. |
| V34 | `ads.status` is a stored copy of ad status (4.1, 5.4) | **WRONG** [code] | Column exists (`schema.sql:86`), never written (`worker.js:948-950`). Fixed in place. |
| V35 | Campaign start and stop are not stored (5.4) | CONFIRMED [code] | Only read live in `/api/season-meta` (`worker.js:8952`). |
| V36 | "Locus cannot create campaigns", "no end_time kind", duplicate ad set is outside Locus (4.2) | **WRONG / out of date** [code] | See the corrected list in 4.2. Duplicate is on screen. Schedule, create ad set and ad copy are server kinds with no screen. Create campaign, targeting and bid are Ask bar actions only. |
| V37 | `p_season_phase`, `p_drop_lock`, `p_card_ad`, `p_buyer_decision`, `p_buyer_lesson`, `hourly_insights`, `first_spend_date`, `p_launch`, `p_ext_write` exist (4.1) | CONFIRMED [code] | Each found in the files the report names. |
| V38 | Is today's partial spend in `ad_daily`? (5.4) | UNVERIFIED | Not checked. Needs one query against D1. |
| V39 | Live Bonk numbers: 122 changes in 45 days, 109 launched rows, 58 campaigns / 293 ad sets (3.4, 3.6.7) | UNVERIFIED by me | I did not re-pull Bonk (the replies are over the 60K limit). The Yak reads match the pattern. |
| V40 | Yes sends the write through a dry run, confirm, and 24 hour Undo (1.1) | CONFIRMED [code] | `buyer.js:651-694`; `metawrite.js:1246-1252`. |
| V41 | Drops and sales is only a button on Calls and Launch (3.3.6) | CONFIRMED [code] | `buyer.js:311`; routes `drops.js:228-240`. |

### What the corrections change

1. Two label findings were wrong (V1, V2). The fix is still wanted, but it is "clean up four override blocks", not "the crumb shows the wrong word".
2. The "still done in Ads Manager" list was too long (V36). The server can already create ad sets, set dates and edit copy. The gap is screens, which is a smaller job than the report sized (B4 moves from L to M).
3. Two things are worse than the report said: a Yes in the app never reaches the client's Updates page (V16), and no ad status is stored at all (V34), which matters for the "What is live" design.
4. One live fact changes the design: Meta's status alone cannot tell you what is live. An ended ad set still says ACTIVE (V30).

---

## Missed

Things in this area the first pass did not list. Each is marked [code] or [live].

### Pages, windows and data that already answer "what is live"

1. **`GET /api/season-meta/<token>?c=<campaign ids>`** (`worker.js:8932-8985`) [code]. Public, by the brand's "Your ads" token. Returns, live from Meta: the campaign (status, budget, start, stop), its ad sets (status, budget, start, end) and every ad (status, ad set, cover, video flag). Cached 5 minutes, with a last-good copy when Meta is busy. It is used only by the client Black Friday page (`profit/bfplan.js:190`). This is the closest thing to "What is live" that exists, and it is the only read that gives ads and dates together. Limits: 8 campaigns per call, named by id, no spend, no results. **The Live now tab should grow from this route, not start from zero.**
2. **The public "Your ads" page** (`yourads/index.html`, `/api/your-ads/<token>`, `/api/your-ads-link`, `worker.js:8988`, `9029`) [code]. One stable link per brand showing the brand's ads, newest first, no money. The link is copied from the creative share window (`index.html:4748-4755`). It is in no menu. A client already has a "what is running" page; the menu does not lead to it.
3. **Meta > Campaigns is already the tree** [code]. `v2.js:1350-1410` draws campaign > ad set > ad (first 25 ads) with the live status switch, budget, minimum, and Duplicate / Rename. What it lacks for Cole's question: an "on now" filter, start and end, days live, the offer, spend today, and an all-brands version. So B1 is closer to "a filter and four columns on Campaigns" than a new page. The report's size M holds, but it should say "extend Campaigns".
4. **`liveDailyBudget`** (`worker.js:7053-7062`) [code]. Already sums the budgets that are truly live: ACTIVE campaigns plus ACTIVE ad sets that have started and not ended. Used by pacing. This is the header number for Live now ("$X a day live") and the same started / not ended test the tree needs.
5. **The War Room** (`desk.js:960-965`) reads `/api/meta/live?season=1` per brand [code]. So a "which sale ad sets are on, with dates" read already runs under Calendar > Season. The report mentioned `season=1` but not that this is a live screen.
6. **The Client meeting screen** (`callscreen.js:815`) loads `meta/live` plus the change list plus the ads for one brand [code]. A third place that assembles "what is on and what changed".
7. **The ready check** (`buyerlist.js:394-420`) reads ads with their ad set start and end and effective status, by card number [code]. It already produces "Starts by itself", "In Meta but off", "Ended". Those are the same state words Live now needs.

### Live facts the report did not have

8. **The list gives advice about an ad set Meta has already ended** [live]. Yak "Early Black Friday | Everyone": Meta end time 2026-11-23 00:00 (today), status ACTIVE. Today's rows say "leave it on at $100 a day until Nov 25" and "turn it off after Nov 25". Either the end time in Meta or the plan date is wrong; the page shows neither. The rules (`hub.js`) and the morning read (`buyerai.js:434`, `452`) never read `start_time` or `end_time`. Add them to both, and show "ended Nov 23" on the row.
9. **Old ad sets that say ACTIVE inside paused campaigns** [live]. Yak has 9 ad sets with `status: ACTIVE`, `eff: CAMPAIGN_PAUSED` (some from 2020). Any count of "ad sets on" must use `eff`, never `status`. The stored `meta_adsets.status` column is filled with the effective status (`worker.js:407`), so stored counts are right; a new view must follow the same rule.
10. **Yes that changes nothing** [live]. Yak: 6 rows, 2 need a decision, and neither of the 2 can be done by Locus (`do: null` on both). So today a Yes on Yak changes nothing in Meta. The page does not tell the buyer that Yes here is only a tick.

### Routes with no screen

11. `POST /api/buyer-list/ai/run` (`buyerlist.js:857`): run the morning read again now. No button. [code]
12. `POST /api/buyer-list/post` (`buyerlist.js:817`): post the Slack message now. No button found in `profit/`. [code]
13. `GET /api/buyer-list/ads` (`buyerlist.js:832`): the ads behind one row. Not called from `profit/` (the page gets strips with `ads=1`). Allowed for Lucky HQ. [code]
14. `/api/meta/write` kinds `schedule`, `create_adset`, `ad_copy`, `copy_ad` (`metawrite.js:1254`): no screen sends them. `duplicate`, `rename`, `pause`, `resume`, `budget`, `min_spend` are on screen. [code]
15. Strategist-only Meta actions with no screen and no chat kind: `meta_create_campaign`, `meta_targeting`, `meta_bid`, `meta_create_ad` (`metawrite.js:482`, `654`, `689`, `774`). [code]

### Labels and structure

16. **"Drops" means two things** [code]. Products > Drops is new product designs by release date (`index.html:3697`). "Drops and sales" on Calls and Launch is one-time sales whose ads must go off (`drops.js`, `p_drop`). Same word, two tables, two jobs. Rename the Calls one to "Sales that end".
17. **Three names for Updates**: tab "Updates", page title "Ad updates" (`v2.js:3478`, `TAB_TITLE` at `index.html:5476`), and "Ads > Updates" in the change log's Add why window (`meta.js:669`). [code]
18. **The Slack side still says "Buyer list"** [code]: the daily post, the button title "The one Buyer list message a day" (`buyer.js:311`), and every Meta write reason "From the Buyer list" (`buyer.js:654`), which is what the Change log then shows. A rename has to reach the change log text and the Slack post, not just the tab.
19. **Launch has three front doors** [code]: the Launch tab (`buyer.js`), the Pipeline card (`production.js` reads `/api/launch/list`), and Studio carousels (`studio.js` calls `/api/launch/carousel-*`). The report named the tab and Pipeline but not Studio.
20. **Meta > Today (`mtoday`) is not in `META_JOBS`** (`index.html:5474`) [code]. The report lists "hourly spend, Meta > Today only" as a place data shows. UNVERIFIED whether any button still opens that page; it is not in the Meta switch. If not, hourly spend is shown nowhere.
21. **The client lead line on Calls says "N calls on your ads today"** (`buyer.js:287`) [code]. So the word Cole dislikes is also the first thing a client reads.
22. **`TAB_WHO`** has no entry for `adupdates`, and `launch` is "buyer": harmless today because `whoChip` returns nothing, but it is the kind of table a rename pass will trip over. [code]

### Client view, extra

23. The "Later" button is hidden for a client (`buyer.js:465`), but the server accepts `POST /api/buyer-list/state` from a client login (`brandguard.js:270`). Hidden by the page only. [code]
24. The client Calls page shows "With the team" on every undecided row and "Left as it is" on a No (`buyer.js:454`). A client can therefore see that the team said No to a cut Locus suggested, with the numbers. Decide if that is wanted. [code]

### For the "What is live" design, changes to section 5

- Start from `/api/season-meta` (item 1) and Meta > Campaigns (item 3). Do not build a new tree.
- "On" = effective status ACTIVE and start <= now and (no end or end > now). Show "ended" and "starts on a date" as their own states (V30, item 8).
- Ad status cannot come from stored data today (V34). Either read it live (one `ads` call per account, which is what `meta_live` does) or add B9.
- One read should return ads and dates together; today `season=1` drops the ads (V29).
- The Agency roll-up can reuse the War Room read (item 5) and `liveDailyBudget` (item 4).
