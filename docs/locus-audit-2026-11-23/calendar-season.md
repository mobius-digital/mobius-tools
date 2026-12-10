# Locus audit: Calendar and Season (rail group "Calendar")

Date: 2026-11-23. Read-only audit. Nothing in the repo, Locus or Meta was changed.

How to read this: every finding says **(code)** = read in the source, **(live)** = seen in live Locus data through the read-only MCP, or **UNVERIFIED** = I could not confirm it (mostly because I did not open the app in a browser as each role).

Paths are relative to the repo root. `ah/` = `account-health/worker/src/`, `pw/` = `profit/worker/src/`.

---

## 0. The short answer

1. **Cole is right: the calendar on the weekly and client calls is not the new calendar.** It is two older hand-drawn grids inside `profit/callscreen.js`. They start the week on Monday, have one color, show no emails, texts, ads or posts, and mark **every date as "not confirmed"** because of a field-name bug (details in 3.1).
2. **There are at least 15 calendar or timeline renderers** that draw dates for people (corrected in verification, was 13): 12 inside Locus (the 11 below plus the Trybe "Week" board), plus the old Lineup app that is still live, the old Q4 Playbook page that is still in the repo, and hand-built artifact pages. Six of the 11 are real "dates on days" grids. Only one of them (the new Calendar page) has the Well Copy look, channels and colors.
3. **There are 5 places where a date is typed**, and they do not agree. Live today: Yak's Black Friday is Nov 27 on the Calendar and Nov 26 in the check-in, while the buying notes say Meta starts it Nov 23. Lucky and Dartee show Nov 24 in the check-in and Nov 25 / Nov 26 on the Calendar, but that one is half a naming gap: the check-in counts the early access day as the sale start, the Calendar shows early access as its own date (corrected in verification).
4. **The Calendar is close to a real marketing calendar for one brand (Lucky) and almost empty for the rest.** Typed dates exist for one brand only (Grunk, typed by Nick in the old Lineup app). Planned email sends exist for one brand only (Lucky, pushed from an artifact page). Five active brands have nothing at all on the calendar.
5. **"Season" is three pages with two switchers on top of each other**, no purpose line on two of them, and BFCM goals and Meta limits hard-coded in the worker.

---

## 1. Inventory

### 1.1 Menu entries (code)

| Where | What | Source |
|---|---|---|
| Rail item "Calendar" | Opens the Calendar tab. Tooltip "Calendar and the season". | `profit/index.html:2328` |
| Tab row under it | `Calendar` and `Season` | `profit/index.html:5307` (NAV4) |
| Pills under "Season" | `War Room`, `The plan`, `Offers and dates` (SEASON_JOBS) | `profit/index.html:5322`, drawn at `:5883` |
| Old rail item "Black Friday" (`#railSeason`) | Lives in the v3 rail block only. Label and show/hide come from settings `seasonTab`. | `profit/index.html:2344`, `:5346-5360` |
| Old page ids that still route | `war`, `warplan`, `season` all land on Calendar > Season | `profit/index.html:5323` (V4_HOME) |

### 1.2 Calendar page (`profit/calendar.js`, data `ah/calendar.js`)

One line each: what it shows, data, who, what you can do.

**Agency view (all clients)** `calendar.js:578 allPage`
- **Headline sentence.** Next date going live, steps late, steps due. Data: `/api/calendar?act=all`. Team. Read only. `calendar.js:565`
- **4 tiles**: Goes live this week, Work due this week, Needs an offer, Nothing planned 6 weeks. Team. Click jumps to the date, the work list or the brand. `calendar.js:584-592`
- **"13 weeks" lanes** (default in Agency view): one row per brand, bars for sales, diamonds for drops, dots for emails and posts. A brand's Black Friday week is merged into one bar. Team. Click a bar to open; click a brand to switch to it; layer chips Drops / Sales / Other / Emails / Posts. `calendar.js:345 lanes`, `:303 merged`
- **Month / Week / Day / List card** (the Well Copy "Airtable" look, 2026-11-21). Team and client. Channel filter (Sales and drops, Email, SMS, Ads, Organic, Tasks), color key, search box, Today, back and forward, "+ New date", click an empty day to add, drag to move. `calendar.js:535 monthCard`, `:467 month`, `:523 agenda`
- **"Work due this week" card.** Every countdown step due in 7 days or late, grouped by day. Team. "Make the Asana tasks" button per row. `calendar.js:313-339`

**One brand** `calendar.js:623 brandPage`
- **Headline sentence** (same as above, for the brand).
- **Team line**: "Locus Ahsan, buyer Ahsan, email ?" and whether Slack pings are on. `calendar.js:636`
- **Month card** (same component as Agency view, title "Marketing calendar").
- **Warning cards**: sale with no end date, no offer yet, drop days before Black Friday, two offers at once. Max 5. `calendar.js:608`
- **"Coming up" card**: next 6 weeks, 8 rows, each with step dots and the next or late step. `calendar.js:627-632`

**Side panels and modals**
- **Date panel**: status banner, what the customer sees, live and end dates, photos link, countdown (ticks itself from Asana, Klaviyo, Meta; hand tick allowed), Make the Asana tasks, Edit, Move, Remove, It ended today, Set an end date, Leave a note, History. `calendar.js:731 openEv`, `:768 show`
- **Black Friday week panel**: the merged bar's parts, button to the Black Friday plan. `calendar.js:739-742`
- **Email or text panel**: name, state, date. Says the preview and results are in Klaviyo. `calendar.js:439 mailPanel`
- **Planned email or text panel**: channel, time, audience, status (Approved, Needs your OK, Written, Not made yet, The email team sends it), link "Open the plan" to an artifact. `calendar.js:442-448`
- **Day panel**: everything on one day, "+ Add a date on this day". `calendar.js:458`
- **Task panel**: Mark done, Move the due date, Open in Tasks. Team only. `calendar.js:713`
- **Add or edit a date modal**: brand, kind (Drop or launch, Sale or offer, Ad push, Site change, Other), name, live, end, teaser, offer text, channels, pencilled or confirmed, photos link. Right side previews the countdown it creates. `calendar.js:809 addModal`
- **Date picker modal** for Move and End. `calendar.js:805`

**Used on other pages**
- **Home card "On the calendar"**: Live now and Coming up 14 days, 5 rows each. `calendar.js:853 homeCard`, called from `profit/v2.js:1132` and `profit/v4.js:141`
- **Chart bands**: sales and drops shaded on the revenue chart. `calendar.js:875 bandsFor`, `profit/v2.js:1133`
- **Tasks > Calendar button** jumps here with only Tasks showing. `profit/tasks.js:692`, `calendar.js:885 focus`
- **Requests** reads the calendar to attach an ask to a date. `profit/requests.js:277`

**Server** `ah/calendar.js`
- Four sources merged: typed dates (the old Lineup D1 table `events`), season phases (`p_season_phase`), Supply drops, Klaviyo campaigns. Plus planned sends (settings `calplan:<act>`) and Locus Social posts. `ah/calendar.js:97, 121, 134, 150, 171, 233`
- Countdown rules per kind. `ah/calendar.js:59-66, 209`
- Slack: hourly `calendarTick` posts the day before and a week before to the brand's internal channel; Monday "still running?" for open sales. `ah/calendar.js:483`
- Client weekly report lines ("goes live Tue Nov 24") come from the same data. `ah/calendar.js:565-590`

### 1.3 Season > War Room (`profit/desk.js`, page id `warlive`)

**Agency view** `desk.js:1107 roomBoard`
- **Scoreboard**: weekend total against goal, "needs your yes" list, one tile per brand with gauge. Data: `ah /api/standing` (3-hourly check-in, Triple Whale + Meta). Team. **Approve (tap twice) changes the sale campaign budget in Meta.** `desk.js:1126-1260`
- **Brand detail under a tile**: the sale campaign's ad sets, ads, which to cut or wait on. Data: `ah /api/standing/brand`. `desk.js:1209 sbDetail`
- **Client-run brands note** (I&G): one quiet line, numbers only. `desk.js:1122`
- **In-page switch** "War Room / The Plan" and a Refresh button. Auto refresh every 5 minutes. `desk.js:1111, 1260`

**One brand** `desk.js:805 liveBody`
- **Scoreboard tile for that brand** (team) or **"Today's call" card** (client login or client-run brand). `desk.js:1081 callCard`
- **Dry run banner** when today is not a sale day.
- **6 KPI tiles**: Revenue today vs plan by now, Heading for, Orders and AOV, MER today, Ad spend, Last 3 hours with the ladder call.
- **"The sale so far" bar** against the goal.
- **Today, hour by hour chart** and **the desk box** (check-in notes). `desk.js:837, 858`
- **Spend by channel.** `desk.js:886`
- **Locus's read** (AI) and **Right now** check. Team only. `desk.js:919, 209`
- **TV mode** button. `desk.js:945`

**Slack side** `ah/standing.js`, `ah/standingdm.js`, `ah/standingimg.js`
- A check-in every 3 hours (9am to 9pm and 11pm Central), Nov 23 to Dec 4, DM to Cole with a drawn scoreboard picture. Nothing changes in Meta without Approve. `ah/standing.js:1-30`
- A per-brand client card exists in code (`clientCard`, `brandSvg`). Verified (code): test-only, sent only by `POST /api/standing/sample`; no client receives it on a schedule.

### 1.4 Season > The plan (`profit/desk.js`, page id `warplan`)

**Agency view**: one card per brand with "N of M steps" and what is still to do, least ready first. Click a brand. `desk.js:1265 warGrid`

**One brand** `desk.js:400 planBody`: a "Next:" link and one line per step; each opens a side panel:
- **Last year, the same days** (baseline). `desk.js:466`
- **Goals and the ladder** (editable). `desk.js:485`
- **Paid budget by channel**, day by day (editable). `desk.js:518`
- **Offers and key dates**: the offer list, "The weeks around the sale" timeline, pins from the Calendar. `desk.js:539, 566`
- **Alerts in Slack**: overspend, MER floor, AOV floor, stock cover (real alert rules). `desk.js:592`
- **Stock on the heroes.** `desk.js:661`
- **"Name and when it shows"** panel (renames the season item). `desk.js:1301`

### 1.5 Season > Offers and dates (`profit/season.js`, page id `season`)

**Agency view** `season.js:540 paintAll`: verdict sentence, tiles, then three segments: The offers (a card per brand with a mini season bar), This week, Week by week. Buttons: Ad formats to steal, swipe file.

**One brand** `season.js:656 paintBrand`: verdict, tiles, "the plan in one read", the season timeline (gantt), then tabs:
- **Offers**: each phase with offer, dates, status, results so far; Edit, Swipe file, + Add a phase, Lead math. `season.js:774`
- **To-do**: week by week boxes of briefs, built, loaded, live; + Add a task; tick boxes. `season.js:438-460, 725`
- **Call sheet**: the answers that set dates (approver, cutoffs, inventory...) and who does what. `season.js:731`
- Page actions: Copy offer sheet, **Client link** (makes a public `?season=<token>` link). `season.js:743`

**Client season link** (no login) `season.js:847 renderShare` + `profit/bfplan.js`: a brand with a `bf_plan` answer gets the hand-shaped Black Friday plan page: what we need from you, a calendar (phase strip `bfplan.js:205` or month grid `bfplan.js:263`), campaigns, budget and check times, the ads with a full-size viewer.

### 1.6 Calendars drawn inside meeting screens (`profit/callscreen.js`)

- **Monday team call and the client call's team side: "Dates coming up" / "Coming up"**: a 3-week grid, Monday to Sunday, chips on days, list under it. Data: `/api/calendar?...&lite=1`. `callscreen.js:822, 1254 comingPart, 1278, 1363`
- **Client call (presented to the client): "Your next five weeks"**: a 5-week grid, Monday to Sunday, list under it. Data: `D.coming` built in `ah/callscreen.js:298`. `callscreen.js:1450, 1458 calendarGrid`

### 1.7 Other calendars and date lists in Locus that belong to this topic

- **Client Production page, "By launch date"**: its own month grid of ad cards by `launch_on`, Monday start. `profit/prodsheet.js:1000-1026`
- **Social > Week**: an hour-by-hour week grid for posts. `profit/socialweek.js:311`
- **Ads > Calls > Drops and sales**: tag an ad name to a drop, with an end date; when it ends Locus pauses and locks those ads. `ah/drops.js:1-22`, UI in `profit/buyer.js:858-908`. (This is a different "Drops" from Products > Drops.)
- **Products > Drops** (Supply): the design-to-site pipeline; its on-site dates feed the Calendar read-only. `ah/calendar.js:134`

### 1.8 Outside Locus but still alive

- **Lineup** (`marketing-hub/`, live at `launch-calendar.mobius-digital.workers.dev`): the old per-brand calendar app. Same D1 table as Locus's typed dates. `marketing-hub/README.md:1-9`
- **`launch-calendar/`**: an empty folder that only exists to silence a dead Vercel project. `launch-calendar/README.md`
- **Artifact pages**: the Lucky BF email board (source of the planned sends), the launch board, client BF plan pages. Seen as `source` links on live planned sends (live).

---

## 2. Per view

### 2.1 Agency view (team, all brands)

Sees: Calendar (lanes by default, or month, week, day, list across every brand), Work due this week, Season > War Room scoreboard, The plan grid, Offers and dates grid.

Wrong or odd here:
- **(code)** The lanes view and the month view use two different filter systems on the same page. Lanes: Drops / Sales and offers / Other / Emails / Posts saved in `cal_lay` (`calendar.js:343, 593-595`). Month: Sales and drops / Email / SMS / Ads / Organic / Tasks saved in `cal_ch` (`calendar.js:55-57`). Turning Email off in one does nothing in the other. Lanes have no Ads or SMS layer at all.
- **(code)** The button is "+ Add a date" on lanes and "+ New date" on month. `calendar.js:596` vs `:544`
- **(live)** Month view across all brands is thin for 10 of 11 brands and very dense for Lucky (14 emails and 4 texts sent in the last 8 days, plus 26 planned sends). In the all-brand month each day shows 4 chips and "+N more" (`LANES = 4`, `calendar.js:383`). Cole will mostly see "+N more".
- **(code)** War Room in Agency view has no way to see what is live in Meta for a brand without opening its tile. That is by design but it is the closest thing Locus has to "what is live in the ad account right now", and it only exists for BFCM campaigns (`SALE_RE`, `ah/standing.js:33`).

### 2.2 One brand picked (team)

Sees: brand Calendar (month first), warnings, Coming up; Season pages for that brand.

Wrong or odd here:
- **(code)** The team line falls back to hard-coded names: strategist "Ahsan", buyer "Ahsan", email "?" (`calendar.js:636`). Ahsan is no longer a buyer. (live) For Lucky the real values come through (strat "Ahsan + Noma", buyer "Cole", email "Nick"), so the fallback only bites brands with no call sheet.
- **(code)** The team line says "(from the Black Friday plan's call sheet)". After the season that sentence is wrong for a year-round calendar. Who is on a brand should come from Brand settings.
- **(code)** The calendar loads every open task of the whole agency to draw one brand's tasks (`/api/actions?act=all&status=open`, `calendar.js:291`), then filters in the page. Works, but slow, and it is why "The tasks did not load" can appear on a brand page.

### 2.3 Client login (one brand)

What the code allows (`profit/index.html:5386` AGENCY_TABS does not list calendar, warlive, warplan or season; `ah/brandguard.js:487-494`; `pw/brandguard.js:518-527`):
- Calendar: read, add a date, edit, move, end, remove, restore, leave a note. No tasks, no ticking steps, no Asana button.
- Season: all three pages. War Room is read only for budgets. The plan and Offers and dates are editable (phase, answers, tasks, check-in).

Shown in the wrong view (all **(code)**, UNVERIFIED in a browser as a client):
1. **Internal team line on the client's calendar: WRONG as first written, corrected.** The line is drawn into the page for everyone (`calendar.js:636`) but a style rule hides it on a client login: `body.is-client .cal-team{display:none !important}` (`profit/clients.js:40`). So a client does not see it. It is still in the page source and the names still arrive in the API answer (item 3). Hiding by style is fragile; not drawing it is the clean fix.
2. **Internal steps and names in "Coming up".** Each row shows "Late: ads briefed (was due Nov 1, Ahsan + Noma)" with no client guard (`calendar.js:629`). The date panel also shows the full countdown with owner names (`calendar.js:752`); only the tick buttons are disabled (`calendar.js:778`).
3. **The API hands the client the internal Slack channel id, the client channel id and the team map** (`brands[].channel`, `client_channel`, `team`), `ah/calendar.js:258`. (live, read as owner: Lucky's answer carries `channel: C06JSQY5G87` and `team: {strat, buyer, email, cole}`.) The client rule for `GET /api/calendar` has no clean-up pass (`ah/brandguard.js:487`). Low risk, but not needed.
4. **Offers and dates is written for the team.** `profit/season.js` has no role check at all. A client would read "lock it with the client", "Shipping cutoffs from the client", "Ahsan briefs, client approves", the Call sheet, and a "Client link" button (`season.js:522, 670-674, 743`).
5. **War Room for a client** shows "Today's call" with the ladder chip (Raise, Hold, Cut) and the reason (`desk.js:1053-1054`). The budget button is hidden, but the call itself is the agency's internal judgment. Decide on purpose whether a client should see "Cut 25%".
6. **"Edit on the Black Friday plan" button** in a season date's panel sends a client to that team-worded page (`calendar.js:758`).
7. **Color key and filter are fine for clients** (Tasks hidden, `calendar.js:57, 538`). Good.

What a client cannot see but should: its own meetings with Mobius, report dates, when ads actually went live, creator content going out. None of these are on the calendar for anyone (section 4).

---

## 3. Problems

### 3.1 Bugs

1. **Every date on the call screens shows as "not confirmed".** The call screens test `e.confirmed`. The calendar feed has no `confirmed` field; it has `status: 'conf' | 'pen' | 'miss'`.
   - Server builds the client call's list with `confirmed: !!e.confirmed` (`ah/callscreen.js:298`), which is always false.
   - The team grid reads `e.confirmed` straight off the calendar items (`profit/callscreen.js:1261-1262`); the client grid does the same at `:1470` and `:1473`.
   - **(live)** `/api/calendar?act=all&lite=1` returned about 50 items, most with `status: "conf"`, and none with a `confirmed` key. So on a client call every locked Black Friday offer is drawn dashed and listed "not confirmed", under a caption that says "A dashed box is not confirmed yet" (`callscreen.js:1450`).
   - Fix: `confirmed: e.status === 'conf'` in both places. Size S.
2. **Call screen captions promise emails that are never there.** "Drops, sales and emails on the calendar" and "Launches, sales and emails on your Locus calendar" (`callscreen.js:1278, 1363, 1450`). Both use the `lite` feed, which returns `emails: []` by design (`ah/calendar.js:242`). (code + live: `emails: []` in the lite answer.)
3. **Sent emails also stay on the calendar as "planned".** A planned send is hidden only when a Klaviyo send on the same day and channel has the **same name** (`calendar.js:398`). Names never match. (live) Lucky Nov 21: planned "You're in. Early access Tuesday 8am" and Klaviyo "Cole's A1, Nov 21, main: early access Tue 8am" both show. Past days show doubled sends, one solid and one outlined "Needs your OK".
4. **"Ads briefed" and "Ads built" are late on every season date, forever.** For season phases these two steps only turn done from a tick on the Black Friday plan's to-do, which nobody uses (the file itself says "nobody ticks boxes by hand", `ah/calendar.js:5-6`). (live) Lucky "Black Friday to Cyber Monday": Ads briefed late since Nov 2, Ads built late since Nov 16, while "Ads loaded" is done with "470 new ads in Meta". So the headline "N steps are late" and the "Work due this week" tile are noise during the season. Rule fix: if ads are loaded, briefed and built are done.
5. **"Ads loaded" counts any new ad in the account.** It is "any ads created in the 10 days before" (`ah/calendar.js:220`). (live) The same 470 ads tick three different Lucky dates. It cannot tell whether the ads for this date exist.
6. **Sale dates disagree between pages.** (live)
   - Lucky: check-in says sale Nov 24 to Nov 30; Calendar says "VIP early access" Nov 24 and "Black Friday to Cyber Monday" Nov 25 to 30; the planned email for Nov 24 8am says "BF now opens to everyone Tue". The check-in counting early access as day one is fine; the real drift is the planned email opening the sale to everyone on Nov 24 while the Calendar still says Nov 25.
   - Dartee (added in verification, live): check-in sale Nov 24 to Dec 4; Calendar "Early access" Nov 24 to 25, "Black Friday" Nov 26 to 29, "Cyber Monday" Nov 30 to Dec 4. Same early-access naming gap, same end date.
   - Lucky offer text on the Calendar: "Buy 2 clubs, take $50 off. Buy 3 or more, take $100 off". The planned text for Nov 24 8am says "Buy any 2 clubs, get a Carver wedge free". On the Calendar the free Carver is only "Plan B (only if Friday 2pm is under $9k)", Nov 27 to 30, not confirmed (live). So either the emails took Plan B as the main offer and the phase was never updated, or the text is wrong. UNVERIFIED which one Cole decided.
   - Yak: Calendar "Black Friday weekend" Nov 27 to 30; check-in sale start Nov 26. The buying notes say the Meta sets start Nov 23. UNVERIFIED against Meta today.
   - Lucky "Early Bird" and Dartee "Early Bird" end Nov 16 on the Calendar. The Lucky emails say Early Bird ended Nov 20.
   - Dartee "Early access list build" Nov 17 to 22 is "confirmed" on the calendar; the buying notes say that set was paused as a mistake. UNVERIFIED.
7. **Grunk "19th Hole Drop" is today (Nov 23), confirmed, with no offer text** and photos due Nov 1. (live) The date panel will say "Nothing written yet" on launch day.
8. **A "By: Date" pill in the calendar toolbar does nothing.** It is a plain `<span>` copied from the Airtable look (`calendar.js:545`). It looks like a control.
9. **Two page titles are the same.** `TAB_TITLE.season = 'The Plan'` and `TAB_TITLE.warplan = 'The Plan'` (`profit/index.html:5476`), while the pill for `season` says "Offers and dates". Verified where it shows (code): the first step of the page Tour (`index.html:4015`), the empty-state page head (`:5740`), the load-error heading (`:5936`) and the Ask box line "Ask about the plan" (`:6298`). Not the normal page title.
10. **Meta limit read fails on every brand.** (live) Every brand in the check-in carries `limit_error: "(#100) Tried accessing nonexisting field (adtrust_dsl)"` and falls back to hard-coded limits (`ah/standing.js:32`). The headroom number on the War Room is a constant typed on Nov 22, not Meta's.
11. **VetriPaws on the War Room has no sales** (`no_sales: 1`, hold `null`). (live) Its tile can only ever say Hold.
12. **The rail tooltip in the v3 block still describes the old calendar** ("Drops, sales and emails for every client, and what is due for each", `index.html:2340`) and the v4 one says "Calendar and the season". Minor.

### 3.2 Confusing labels

| Label | Why it confuses | Where |
|---|---|---|
| "Season" (tab) | Says nothing. It is the Black Friday plan and the live sale board. The old rail item was at least called "Black Friday". | `index.html:5307` |
| "War Room" | Fun, but a client or new hire cannot guess it means "today's sales against the plan, live". | `index.html:5322` |
| "The plan" vs "Offers and dates" | Both are "the plan". One is goals, budget, alerts, stock. The other is offers, to-dos, call sheet. Offers also appear inside The plan (step "Offers and key dates"). | `index.html:5322`, `desk.js:539` |
| "13 weeks" | A view name that is a number. It is "All brands side by side". | `calendar.js:537` |
| "Sales and drops" channel | It is not a channel. It is "What is on the site". | `calendar.js:55` |
| "Ads = the day a date's ads go in" | The Ads chip is not when ads go live, it is the due day of the "Ads loaded" step (2 days before). On a marketing calendar people read "Ads" as "ads start". | `calendar.js:390, 541` |
| "Date" | Everything is "a date": "+ New date", "Add a date", "Move the date". The thing is a launch, sale or drop. Use "event" or name the kind. | `calendar.js:544, 596` |
| "Countdown (ticks itself)" | Good idea, odd words. "What has to be ready" is plainer. | `calendar.js:752` |
| "Pencilled" | British. "Not confirmed yet" is what the call screens already say. | `calendar.js:737, 822` |
| "Locus Ahsan" | Means "strategist". Reads like a product name. | `calendar.js:636` |
| "Drops" twice | Products > Drops (new designs) and Ads > Calls > Drops and sales (ad tags that switch off). Both feed "what ends when". | `index.html:5305`, `buyer.js:858` |
| "Black Friday plan" as the source name | Dates through Valentine's Day and the irons in February 2027 are labeled "From the Black Friday plan" (live: `season:brand_lucky_golf:irons`, Feb 9). | `calendar.js:310` |

### 3.3 Missing or weak purpose lines

- **War Room and The plan have no purpose line at all.** `desk.js:22` strips the sub line out of the page head on purpose, and `TAB_PURPOSE` has no `warlive` or `warplan` entry anyway (only `war`, `index.html:3665`). The words do exist: `PAGE_BRIEF.warplan` and `PAGE_BRIEF.warlive` (`index.html:3336-3337`) hold a good "what it answers / when / what to do" for both, but only the Tour uses them. Reuse those for the purpose line.
- **Calendar's purpose line is about the work, not the calendar**: "What customers see and when, for every client, and what has to be ready for each date. The countdown ticks itself from Asana, Klaviyo and Meta." (`index.html:3654`). It never says emails, texts, ads and posts are on it, which is the thing Cole asked for.
- **Offers and dates** purpose says "Tick things off here; the briefs themselves stay in Asana" (`index.html:3675`). Live data says nobody ticks (finding 3.1.4).
- **Crumb for The plan** is "Calendar / Season" with no page name (`index.html:3770`).

### 3.4 Duplicates

1. **Two switchers on one page.** The host draws pills "War Room / The plan / Offers and dates" (`index.html:5883`) and the page draws its own "The Plan / War Room" segment right under it (`desk.js:390`, `:1111`, `:1291`). The order even flips: brand view is "The Plan, War Room", Agency War Room is "War Room, The Plan".
2. **Offers live in three places**: Offers and dates > Offers (`season.js:774`), The plan > Offers and key dates (same list, `desk.js:539`), and the Calendar date panel "What the customer sees".
3. **"What is due" lives in four places**: Calendar > Work due this week (`calendar.js:326`), Offers and dates > To-do and Week by week (`season.js:438`), Clients > Tasks, and Asana. They do not share ticks, except Asana to Calendar.
4. **Timelines of the same season**: season gantt (`season.js:293`), mini bar per brand (`season.js:310`), "The weeks around the sale" (`desk.js:558`), the merged "Black Friday week" bar on the lanes (`calendar.js:303`), the client link's phase strip and month grid (`bfplan.js:205, 263`).
5. **The Lineup app is the same data with a second face.** Nick still types Grunk's dates there (live: all 5 typed dates are "by Nick Bender").
6. **Client Production "By launch date" calendar** (`prodsheet.js:1012`) is a second month grid a client sees, with ad launch dates that are not on their Calendar tab.

### 3.5 Pages that are too long or carry too much

- **Calendar, Agency view**: headline + 4 tiles + calendar + Work due this week. Fine in length, but it mixes two jobs: "what customers see" and "what the team owes". Split into sub tabs (see 5.3).
- **Calendar, one brand**: calendar on the left, warnings and Coming up on the right. On a laptop the month grid gets about 60% width with 6 channels on it. Coming up repeats what the List view shows.
- **Offers and dates, one brand**: verdict, 4 tiles, the plan in one read, the gantt, then three tabs. The page head itself admits it: "The plan in one read, the season on one timeline, then the offers, to-dos and call sheet as tabs" (`season.js:740`).
- **War Room, one brand**: scoreboard tile, dry run banner, 6 tiles, sale bar, hour chart, desk, spend by channel, AI read, right now. Seven blocks. Cole asked for "what I care about first is first"; the Agency scoreboard does that, the brand page still stacks.
- **The plan**: already folded to one line per step. Good pattern, keep it.

### 3.6 Dead or half-built

- **Planned sends have no editor.** They exist only through `POST /api/calendar/plan` from a script or an artifact page (`ah/calendar.js:166-186`). (live) Only Lucky has any. The statuses "Needs your OK" and "Change asked" show on the calendar but there is no button to give the OK there.
- **Typed dates exist for Grunk only** (live). Bonk, Dartee, I&G, Lucky, Yak are on the calendar only through season phases. After the season ends their calendars go blank.
- **Five active brands have nothing on the calendar** (live): Dental Fresh, Party Patch, SpeedIn, Veterinary Formula, VetriPaws. VetriPaws has a Black Friday campaign and a War Room tile but no calendar date.
- **Lineup's "notes", "stock lands" date and channels are stored but not shown** in the Locus date panel (fields at `ah/calendar.js:110-112`; no use in `calendar.js` openEv). The Add modal asks for channels and then never shows them again.
- **Emails and texts are Klaviyo only.** No Attentive read in `ah/calendar.js`. I&G is believed to send through Attentive. UNVERIFIED which brands this hides.
- **Klaviyo flows are not on the calendar** (only campaigns, `ah/calendar.js:159`).
- **Social posts**: 1 post in the whole feed, a Lucky draft from Nov 11 (live). The Organic channel is effectively empty.
- **The Q4 Playbook retirement note** still sits in code (`index.html:6391-6392`). Verified (code): the old page is NOT gone. `2026-q4-playbook/index.html` is still in the repo (196 KB, with its own timeline). UNVERIFIED whether the URL is still served.
- **`launch-calendar/` folder** is a workaround for a Vercel project nobody deleted.
- **Client hourly War Room card** (`ah/standingdm.js clientCard`, `ah/standingimg.js brandSvg`) exists but is not switched on. Verified (code): its only caller is `sendSample` (`ah/standing.js:228-237`), reached only by `POST /api/standing/sample`, a test route with no button in Locus. No client gets it on a schedule.
- **BFCM numbers are hard-coded in the worker**: weekend goals, KPI and break-even per brand (`pw/season.js:490-493`), Meta limits (`ah/standing.js:32`), the DM window Nov 23 to Dec 4 (`ah/standing.js:29`). Changing a goal needs a deploy. Next season needs a rewrite.

### 3.7 Empty states

- Calendar brand page with nothing: "Nothing on the calendar in the next six weeks." No button, no hint what to add (`calendar.js:574, 632`). For 5 brands this is the whole page today.
- Call screen: "Nothing on the calendar for the next five weeks." shown to the client with no way to add (`callscreen.js:1476`).
- War Room agency: "No brand is in the season. Start one on Offers and dates." OK.
- Email step when Klaviyo is not linked: "Klaviyo is not connected for this brand" inside a step note (`ah/calendar.js:219`). Good, but it is buried.

---

## 4. Data we have but do not show, and work still done outside Locus

### 4.1 Data Locus already has that is not on the Calendar

| Data | Where it is today | Why it belongs on the calendar |
|---|---|---|
| **Meta ad set and campaign start and end times** | `ah /api/meta/live?season=1`, used only by the War Room (`desk.js:955-990`) and the client BF page (`bfplan.js:290-300`) | This is the truth for "ads go live Thu 6pm". It would replace the fake "Ads in" chip and expose date drift at once. |
| **Ads that actually went live, by day** | `ads.created_time` (already read for the tick, `ah/calendar.js:188`), Launch page, Change Log | "What went live" per day, per brand. Answers Cole's "what is live right now" from the time side. |
| **Production cards' launch dates** (`launch_on`) and due dates | Production board; client Production calendar (`prodsheet.js:1012`) | Ad launches as real events, linked to the card and its creative. |
| **Ad drops with end dates** (`p_drop.ends`) | Ads > Calls > Drops and sales (`ah/drops.js`) | "These ads switch off on this day." |
| **Scheduled budget and switch tasks** (`scheduled`) | War Room row line "Scheduled:" (`desk.js:1042`) | Nov 30 "turn on Cyber Monday ads" is a calendar event if anything is. |
| **Budget plan by day** | The plan > Paid budget (`desk.js:518`) | Spend steps on sale days. |
| **Season answers: shipping cutoffs, order-by dates** | Call sheet (`season.js:674`) | Hard customer-facing dates, currently only text. |
| **Stock landing dates and PO dates** | Lineup field `inventory_date`; Supply Buying | "Stock lands Dec 1" next to "Drop Dec 4". |
| **Klaviyo flows, and campaign results** | Money > Email | A send on the calendar should show revenue next day. The panel says "results are in Klaviyo". |
| **Klaviyo send time, segment** | Klaviyo API (only date and name are kept, `ah/calendar.js:160`) | The planned send has time and audience; the real one loses them. |
| **Meetings** (Monday call, client calls, creator calls) | Clients > Meetings, Fireflies, Google Calendar | None on the calendar. No meeting day is stored per brand (code: no such field found). |
| **Report dates** (daily brief, weekly, monthly send days) | Reports | A client asks "when do I get my report". |
| **Creator and Trybe activity** (approved videos going into ads, creator calls, Discord posts) | Ads > Trybe | "Creator drops" Cole listed. |
| **Google and TikTok campaign starts** | Ads > Google, TikTok | Only Meta is read. |
| **Test start and read dates** (rechecks like "Bonk DATOS day 30, Dec 4") | Memory notes and Tests | Recheck dates live in chat memory today. |
| **Retainer billing day, contract dates** | Agency settings | Agency-only layer. |

### 4.2 Things a person still does outside Locus for this area

- **Ads Manager**: scheduling ad set start and end times, building campaigns, fixing dates (the notes say Locus has no `end_time` write and "Meta MCP date edits were blocked, set by hand").
- **Klaviyo**: building, scheduling and approving every email and text; reading results. Locus only mirrors name, date, status.
- **Attentive** (I&G): everything. Not read at all.
- **Shopify**: sale banners, discount end dates, landing pages. The calendar cannot see that a site banner still says Nov 16.
- **Asana**: the briefs and builds the countdown waits on. Locus makes the tasks; work and ticks happen there.
- **Lineup app**: Nick types Grunk's drops there.
- **Artifact pages and chat**: the Lucky email plan, the launch board, the BF game plans, the "Nov 30 switch-on list". These are the real plan for the weekend and none of it is in Locus except the pushed sends.
- **Slack**: client date changes arrive as end-of-day FYI lines; approvals of sends happen in threads.
- **Google Calendar / Fireflies**: all meetings.
- **Frame / Air**: photos links are pasted by hand as a URL.
- **Code deploy**: BFCM goals, KPIs, Meta limits, DM window.

---

## 5. Recommendations

### 5.1 How many calendar renderers, and how to make it ONE

The count (code):

| # | Renderer | File | Grid of days? | Week starts | Used by |
|---|---|---|---|---|---|
| 1 | Month and Week grid | `calendar.js:467` | yes | Sunday | Calendar page, team and client |
| 2 | Day and List | `calendar.js:523` | list | n/a | Calendar page |
| 3 | 13-week lanes | `calendar.js:345` | lanes | Monday | Calendar, Agency view |
| 4 | Home card | `calendar.js:853` | list | n/a | Today / Home |
| 5 | Team call grid, 3 weeks | `callscreen.js:1254` | yes | Monday | Monday call, client call team side |
| 6 | Client call grid, 5 weeks | `callscreen.js:1458` | yes | Monday | Client call |
| 7 | Season gantt and mini bar | `season.js:293, 310` | timeline | n/a | Offers and dates, client link |
| 8 | Week by week boxes | `season.js:438` | weeks | Monday | Offers and dates |
| 9 | "Weeks around the sale" + pins | `desk.js:558, 566` | timeline | n/a | The plan |
| 10 | BF plan phase strip and month grid | `bfplan.js:205, 263` | yes | Monday | Client season link (Eastern time) |
| 11 | Client Production month | `prodsheet.js:1012` | yes | Monday | Client Production |
| 12 | Lineup app | `marketing-hub/` | yes | Monday (`marketing-hub/lib/dates.ts:48`) | Grunk's Nick, old bookmarks |
| 13 | Artifact pages | outside repo | varies | varies | Cole, clients |
| 14 | Trybe "Week" board (added in verification) | `profit/amb.js:735 paintWeek` | Mon to Fri strip | Monday | Creator link: this week's call, offer and one idea per day |
| 15 | Old Q4 Playbook page (added in verification) | `2026-q4-playbook/index.html` | timeline | n/a | Still in the repo; UNVERIFIED if anyone opens it |

Also related, not counted: Social > Week time grid (`socialweek.js:311`) and the date-picker popups in Tasks and Meetings.

**The plan to make it one:**

1. **One feed.** Keep `GET /api/calendar` as the only source. Every event gets the same shape: `{id, act, channel, kind, name, start, end, time, status: planned|scheduled|live|done|missing, confirmed, link}`. Add the missing sources as layers (5.2). Drop the `lite` shortcut that silently removes emails; use `layers=` instead.
2. **One renderer.** Export it from calendar.js: `CalendarTab.mount(el, {act, from, weeks, view, channels, readOnly, present})`. It already draws month, week, day and list.
3. **Replace the copies with calls to it**:
   - Call screens (#5, #6): `mount(el, {act, weeks: 3 or 5, readOnly: true, present: true})`. Present mode = bigger type, no toolbar, the color key in one line.
   - Client Production (#11): the same grid with only the Ads channel on.
   - The plan timeline pins (#9) and the client BF page grid (#10): the same grid fixed to the season window.
   - Home card (#4): the List view, 14 days, 5 rows.
4. **Keep two special views, fed by the same data**: the 13-week lanes (rename "All brands") and the season gantt. Both become views of the one component, with the same channel filter and colors.
5. **Retire Lineup** (#12) once Nick has a Locus login and "+ New event" works on a phone.
6. **Stop planning in artifact pages** (#13) by adding the planned-send editor and the switch-on list (5.4).

Size: M for steps 1 to 3 (the renderer exists; the work is the mount API, present mode and deleting four copies). S for the `confirmed` bug today.

### 5.2 What one marketing calendar should hold

Reference: WelLTV by Well Copy. I did not open the product; UNVERIFIED. What the code comments record of it: an Airtable-style month view, color by what the thing is, shade by where it stands, and a Slack app recap (`calendar.js:52, 415, 542`; `ah/standingdm.js:1-5`). An email and SMS agency calendar normally holds, per brand: every campaign send with time, segment, status and owner; flows going live or changing; promos and launches as bars across the days; approvals waiting on the client; and results after the send.

Locus should hold that plus paid and organic. Proposed layers (the filter chips), one color each, solid = live or done, outlined = planned, dashed = missing something:

| Layer | Events | Source | Have it? |
|---|---|---|---|
| **On the site** | sales and offers (bars), drops and launches, site changes, shipping cutoffs, sale banners | typed events, season phases, Supply drops, season answers | yes, cutoffs no |
| **Email** | campaigns (planned, scheduled, sent) with time, segment, purpose, result; flows going live | Klaviyo, Attentive, planned sends | partly |
| **SMS** | same | Klaviyo, Attentive, planned sends | partly |
| **Ads** | ads go live (card, count), ad sets start and end (Meta's own times), budget steps, ads switching off (drops), tests starting and their read date | Meta live, Production `launch_on`, `p_drop`, Change Log, Tests | no (only a due-day chip) |
| **Organic** | scheduled and posted social | Locus Social | yes, nearly empty |
| **Creators** | creator videos approved into ads, creator calls, Discord announcements, sample ship dates | Trybe | no |
| **Stock** | PO placed, stock lands, sold out | Supply, Lineup `inventory_date` | no |
| **Meetings** (team and client) | Monday call, client calls, kickoffs, creator calls | Meetings (`p_call`), Google Calendar or Fireflies | no |
| **Reports** | weekly and monthly report send days, daily brief | Reports schedule | no |
| **Tasks** (team only) | tasks by due date, countdown steps | Tasks, Asana | yes |
| **Agency** (Agency view only) | retainer billing day, onboarding steps, renewals | Agency settings | no |

Per brand: Month default, all layers but Tasks on, a "This week" list beside it.
Across brands: the All brands lanes, with the same layers, a row per brand, and three counters on top: live now, going live this week, brands with nothing planned.
Client login: same calendar, no Tasks, no owner names, no internal steps; plus "What we need from you" for that week.

### 5.3 Rename, move, merge, split, remove, build

**Fix now (bugs)**

| # | Do | Reason | Size |
|---|---|---|---|
| F1 | Call screens: use `status === 'conf'` for confirmed (`ah/callscreen.js:298`, `callscreen.js:1262`) | Every date shows "not confirmed" to clients | S |
| F2 | Planned send is "done" when any Klaviyo send exists that day on that channel for that brand, or match by time; hide planned sends in the past | Doubled emails on the calendar | S |
| F3 | Season dates: briefed and built are done when ads are loaded; or drop those two steps for season phases | "N steps late" is always wrong in season | S |
| F4 | Hide owner names and internal steps on a client login (`calendar.js:629, 748, 752`); the team line is already hidden by style (`clients.js:40`), so just stop drawing it; stop sending `channel`, `client_channel` and `team` to clients | Internal info in the client view | S |
| F5 | Remove or wire the "By: Date" pill | Dead control | S |
| F6 | One sale start and end per brand, read by Calendar, War Room and check-in from the same place (the phase), and show Meta's own start time beside it with a warning when they differ | Lucky and Yak dates disagree today | M |
| F7 | Update the Lucky phase offers to the free-wedge offer; fill Grunk 19th Hole offer; fix Early Bird end dates | Calendar shows the wrong deal to anyone who opens it | S (data) |
| F8 | Fix the Meta limit read (`adtrust_dsl` no longer exists) or label the number "typed Nov 22" | Headroom is a constant | S |

**Rename**

| # | From | To | Reason | Size |
|---|---|---|---|---|
| R1 | Season (tab) | **Black Friday** in season, then the season's own name; out of season hide it | "Season" means nothing; settings already hold the name (`seasonTab`) | S |
| R2 | War Room | **Live sale** (keep "War Room" as the Slack nickname if Cole likes it) | Plain English for clients and new hires | S |
| R3 | The plan | **Goals and budget** | Says what is inside | S |
| R4 | Offers and dates | **Offers** | Dates are the Calendar's job | S |
| R5 | 13 weeks | **All brands** | It is a view of brands, not a number | S |
| R6 | Sales and drops (chip) | **On the site** | It is not a channel | S |
| R7 | + New date / + Add a date | **+ Add to calendar** (then pick: sale, drop, email, text, ad launch, post) | One button name, and it can add more than "dates" | S |
| R8 | Pencilled | **Not confirmed** | Matches the call screens | S |
| R9 | Countdown (ticks itself) | **What has to be ready** | Plain | S |
| R10 | "From the Black Friday plan" | **From the offer plan** | It labels February dates | S |
| R11 | Ads > Calls > "Drops and sales" | **Ads that end with a sale** | Stops the clash with Products > Drops | S |

**Move and merge**

| # | Do | Reason | Size |
|---|---|---|---|
| M1 | Remove the in-page "The Plan / War Room" segment in `desk.js` when the host draws the pills | Two switchers on one page | S |
| M2 | Merge "Offers and dates > To-do" and "Week by week" into Calendar > "Work due" (one list, one set of ticks) | Four places for what is due; nobody ticks the season one | M |
| M3 | Merge The plan's "Offers and key dates" step into Offers (link to it, do not redraw) | Offers shown three times | S |
| M4 | Move "Call sheet and who does what" to Brand settings | It is year-round brand info, and the Calendar reads team names from it | S |
| M5 | Fold client Production "By launch date" into the client's Calendar as the Ads layer | A client should have one calendar | S after 5.1 |
| M6 | Put the season gantt on the Calendar as a view ("Season"), not on its own page | Same dates, same component | M |

**Split**

| # | Do | Reason | Size |
|---|---|---|---|
| S1 | Calendar gets three sub tabs: **Calendar** (the grid, nothing else), **This week** (going live + work due + warnings), **All brands** (lanes; Agency view only) | The page mixes "what customers see" with "what the team owes"; Cole wants short pages | M |
| S2 | Live sale, one brand: top = the one call and the 6 tiles; fold hour chart, desk, channels, AI read into "More" | Seven stacked blocks | S |
| S3 | Offers, one brand: keep verdict + offer list; move tiles and "plan in one read" into a folded "Summary" | The head line itself lists five sections | S |

**Remove**

| # | Do | Reason | Size |
|---|---|---|---|
| X1 | Retire the Lineup app after Nick moves to Locus; point its URL at Locus | Second face on the same data | S |
| X2 | Delete the Vercel project, then `launch-calendar/` | Dead folder | S |
| X3 | Delete `comingPart` and `calendarGrid` in `callscreen.js`, `calendar()` in `prodsheet.js`, `calGrid()` in `bfplan.js`, `fillCal` in `desk.js` once the shared mount exists | Five copies of one grid | part of 5.1 |
| X4 | Remove the hard-coded "Ahsan" fallbacks (`calendar.js:636`, `season.js:522, 733`) | Wrong name for most brands now | S |
| X5 | Remove the second filter system (`cal_lay`) on the lanes | One filter for every view | S |

**Build new**

| # | Do | Reason | Size |
|---|---|---|---|
| B1 | **Shared calendar component** with present mode (5.1) | The ask: one calendar everywhere | M |
| B2 | **Ads layer from Meta**: ad set and campaign start and end times, ads created per day with the Production card, budget steps, drop end dates | "What is live and when" is the biggest gap; data is already read elsewhere | M |
| B3 | **Send planner inside the calendar**: add or edit a planned email or text (time, audience, purpose, copy link), Approve button for Cole or the client, auto-match to the Klaviyo campaign, show revenue the next day | Today this is an artifact page plus a script; only Lucky has it | L |
| B4 | **Attentive read** for sends | I&G sends are invisible | M, UNVERIFIED need |
| B5 | **Meetings and reports layers**: a meeting day and time per brand in Brand settings, creator calls, report send days | Cole listed them; no data field exists yet | M |
| B6 | **Creators layer** from Trybe | Cole listed "creator drops" | M |
| B7 | **Date drift check**: one line on the Calendar and the Morning page when the plan, the site banner (Shopify discount end) and Meta disagree | It happened on every brand this month | M |
| B8 | **Season settings in the UI**: weekend goal, KPI, break-even, Meta limit, check-in window per brand | Hard-coded in two workers today | M |
| B9 | **Year-round offers**: make the offer plan a standing "Offers" list per brand so a brand's calendar is not empty on Dec 5; seed every active brand with its next 6 weeks | 5 brands have nothing; the rest depend on BFCM phases | M |
| B10 | **Client view pass on Season**: client wording, hide call sheet and "Client link", decide whether the ladder call shows | Page was written for the team and opened to clients as is | M |
| B11 | **Empty state with a next step**: "Nothing planned. Add the next sale, drop or email" with the button | Five brands open to a blank page | S |
| B12 | **Scheduled switch-on list on the calendar** (Nov 30 "turn on Cyber Monday ads" and the like), with a Do it button through the normal Meta write | Today it lives in chat memory and scheduled tasks on Cole's computer | M |

### 5.4 Suggested order

1. F1, F2, F3, F4, F5, F7 (one small PR, all visible to Cole and clients this week).
2. M1, R1 to R10 (labels and the double switcher).
3. B1 + X3 (one calendar everywhere, call screens first).
4. B2 + F6 + B7 (ads on the calendar from Meta, one sale date, drift warning).
5. S1, M2, M6 (split the page, one work list, season as a view).
6. B3, B9, B5, B6 (send planner, year-round offers, meetings, creators).
7. B8, B10, X1, X2 after the season.

---

## 6. What I could not verify

- Anything about how the pages look in a browser for each role. All view findings are from code.
- WelLTV's actual feature set.
- Whether I&G and others send through Attentive, and which brands have Klaviyo linked (only Lucky's full feed was read live).
- What Meta holds today for ad set start times (not read; the drift examples use the check-in feed, the calendar feed and the buying notes).
- (Resolved in verification: the client hourly War Room card is test-only; `TAB_TITLE` shows in the Tour, empty states, error heading and Ask box.)
- The full-agency non-lite calendar feed (too large to read in one call; lite all-brands and full Lucky were read).

Live reads used: `locus_brands`, `GET /api/calendar?act=all&lite=1`, `GET /api/calendar?act=brand_lucky_golf&from=2026-11-16&to=2026-12-06`, `GET /api/standing`, `locus_routes q=season`. No writes.


---

## Verification

Second pass, 2026-11-23, by a different agent. Every claim was re-read in the code; live claims were re-read through the read-only Locus MCP (`GET /api/calendar?act=all&lite=1`, `GET /api/calendar?act=brand_lucky_golf&from=2026-11-21&to=2026-11-25`, `GET /api/standing`). No writes. Wrong statements above were fixed in place and marked "corrected in verification".

### Bugs (3.1)

| # | Claim | Verdict | Evidence |
|---|---|---|---|
| 1 | Call screens mark every date "not confirmed" | CONFIRMED (code + live) | `ah/callscreen.js:298` `confirmed: !!e.confirmed`; `profit/callscreen.js:1261-1262, 1470, 1473` read `e.confirmed`. The feed only has `status` (`ah/calendar.js:110, 131, 144`). Live lite feed: about 50 items, none has a `confirmed` key, most are `status: "conf"`. Line numbers were off by one; fixed. |
| 2 | Call screen captions promise emails, feed has none | CONFIRMED (code + live) | `callscreen.js:1278, 1363, 1450` say "emails"; `callscreen.js:822` asks `lite=1`; `ah/calendar.js:243` returns `emails: []`. Live: `"emails":[]`. |
| 3 | Sent emails stay on as "planned" (name match) | CONFIRMED (code + live) | `calendar.js:398` needs the same name. Live Lucky Nov 21: planned "You're in. Early access Tuesday 8am" (status needs) and Klaviyo "Cole's A1, Nov 21, main: early access Tue 8am" (sent) are both in the feed. Same on Nov 22 and Nov 23. |
| 4 | "Ads briefed" and "Ads built" late forever on season dates | CONFIRMED (code + live) | `ah/calendar.js:220` only an Asana task or a hand tick ends them. Live Lucky: both late on "VIP early access" and "Black Friday to Cyber Monday", note "Not ticked (tasks live on the Black Friday plan)", while Ads loaded is done. |
| 5 | "Ads loaded" counts any new ad | CONFIRMED (code + live) | `ah/calendar.js:219` sums `ads.created_time` in the 10 days before. Live: "470 new ads in Meta" on two Lucky dates in the window read (the report said three; two seen, third not re-read). |
| 6 | Sale dates disagree | PARTLY CONFIRMED (live) | Yak: Calendar Nov 27 to 30, check-in Nov 26 to 30. CONFIRMED. Lucky and Dartee: the check-in counts the early access day as the sale start; the Calendar shows early access as its own date. That is a naming gap, not two typed dates that clash. Fixed in place. Lucky offer text vs the planned text: CONFIRMED, but the free Carver is the unconfirmed "Plan B" phase on the Calendar, so which is right is UNVERIFIED. Early Bird end Nov 16 on the Calendar (Lucky and Dartee): CONFIRMED live; "really ended Nov 20" comes from the Klaviyo send name "Early Bird Ends at Midnight" dated Nov 20/21 (live) and the buying notes. Dartee "Early access list build" Nov 17 to 22 shown confirmed: CONFIRMED live; whether it ran is UNVERIFIED. Meta start times were not read (UNVERIFIED). |
| 7 | Grunk 19th Hole Drop today, no offer text | CONFIRMED (live) | `start 2026-11-23`, `status conf`, `offer ""`, `assets_due 2026-11-01`. |
| 8 | "By: Date" pill is dead | CONFIRMED (code) | `calendar.js:545` is a `<span class="at-tb by">` with no handler. |
| 9 | Two titles both "The Plan" | CONFIRMED (code), and now located | `index.html:5476`; used at `:4015, :5740, :5936, :6298`. |
| 10 | Meta limit read fails on every brand | CONFIRMED (live) | All 6 brands in `/api/standing` carry `limit_error ... (adtrust_dsl)` and `limit_src: "known"`. Constants at `ah/standing.js:32`. |
| 11 | VetriPaws has no sales on the War Room | CONFIRMED (live) | `no_sales: 1`, `hold: null`, sales null. Code comment `desk.js:1049` says why: no Triple Whale store. |
| 12 | Old rail tooltip | CONFIRMED (code) | `index.html:2328` vs `:2340`. |

### View findings (2.x)

| Claim | Verdict | Evidence |
|---|---|---|
| Client sees the internal team line | WRONG | Hidden by `body.is-client .cal-team{display:none !important}` (`profit/clients.js:40`). Fixed in place. |
| Client sees "Late: ads briefed (was due Nov 1, Ahsan + Noma)" in Coming up | CONFIRMED (code), UNVERIFIED in a browser | `calendar.js:629` has no client check; `CLI()` exists (`:48`) but is not used there. Also `:748` ("Next: ... (owner)") and `:752` (the countdown). |
| API sends channel and team to clients | CONFIRMED (code + live as owner) | `ah/calendar.js:258`; also sends `client_channel`. |
| `season.js` has no role check | CONFIRMED (code) | No `role`, `isClient` or `is-client` in the file. Client can call `PUT /api/season/phase`, `/task`, `/answer`, `/checkin`, `/war` and `POST /api/season-share` (`ah/brandguard.js:518-528`). |
| Client War Room shows the ladder call | CONFIRMED (code) | `desk.js:1081-1087 callCard` draws `roomRow` with the chip and the reason for a client. The caption even says "The button changes the sale campaign's daily budget in Meta: tap it twice", and a client has no button. A client never reaches `/api/standing` (not in the client rules; `desk.js:941` skips it). |
| "Edit on the Black Friday plan" button for clients | CONFIRMED (code) | `calendar.js:758`, no client check. |
| Lanes and month use two filter systems | CONFIRMED (code) | `cal_lay` (`calendar.js:343`) vs `cal_ch` (`:56`). |
| "+ Add a date" vs "+ New date" | CONFIRMED (code) | `calendar.js:597` and `:544`. |
| Team line falls back to "Ahsan" | CONFIRMED (code) | `calendar.js:636`; also `season.js:522, 692`. Live Lucky team is real (`Ahsan + Noma`, `Cole`, `Nick`). |
| Calendar loads every open task of the agency | CONFIRMED (code) | `calendar.js:291` `/api/actions?act=all&status=open`. Skipped for clients (`:288`). |
| War Room is the only "what is live in Meta" and only for BFCM | CONFIRMED (code) | `SALE_RE` at `ah/standing.js:33`. |
| AGENCY_TABS does not list calendar or the season pages | CONFIRMED (code) | `index.html:5386`. |

### Labels, purpose lines, duplicates, dead parts (3.2 to 3.6)

| Claim | Verdict | Evidence |
|---|---|---|
| No purpose line on War Room and The plan | CONFIRMED (code), with an addition | `desk.js:22`; no `TAB_PURPOSE.warlive/warplan`. But `PAGE_BRIEF` has both (`index.html:3336-3337`). Added in place. |
| Crumb for The plan has no page name | CONFIRMED (code) | `index.html:3770`. |
| Two switchers on one page | CONFIRMED (code) | Host pills from `SEASON_JOBS` (`index.html:5322, 5883`); page segment `.wr-seg` at `desk.js:390, 1110, 1291`; no rule hides `.wr-seg` (`profit/v2.css:1431-1433`). Order flips as described. |
| Planned sends have no editor | CONFIRMED (code + live) | `POST /api/calendar/plan` has no caller in `profit/`. Live: only Lucky has `planned`, all with an artifact `source`. |
| Typed dates for Grunk only | CONFIRMED (live) | 5 `src: "cal"` items, all Grunk, all by Nick Bender. |
| Five active brands have nothing | CONFIRMED (live) | Dental Fresh, Party Patch, SpeedIn, Veterinary Formula, VetriPaws have no item from Nov 2 to Mar 23. |
| Notes, stock lands, channels stored but not shown | CONFIRMED (code + live) | Feed has `notes`, `stock_lands`, `assets_due`, `channels` (`ah/calendar.js:111`); `profit/calendar.js` never reads `stock_lands`, `notes` or `assets_due`, and reads `channels` only to prefill the edit modal (`:813`). |
| Klaviyo only, no Attentive, no flows | CONFIRMED (code) | No "attentive" or "flow" in `ah/calendar.js`. Which brands this hides: UNVERIFIED. |
| Social: 1 post in the feed | CONFIRMED (live) | One Lucky draft, Nov 11. |
| Q4 Playbook retirement | Was UNVERIFIED, now CONFIRMED still there | `2026-q4-playbook/index.html` in the repo. |
| Client hourly card | Was UNVERIFIED, now WRONG to call it half-live | Test route only. Fixed in place. |
| Hard-coded goals, limits, window | CONFIRMED (code + live) | `pw/season.js:490-493 STAND_BRANDS`, `ah/standing.js:29, 32`. Live goals match the constants (Lucky 150000, Bonk 130000, Dartee 78000, Grunk 51000, Yak 25000, VetriPaws 4500). |
| Lineup week start | Was UNVERIFIED, now Monday | `marketing-hub/lib/dates.ts:48`. |
| Renderer count 13 | WRONG, it is at least 15 | See Missed 1 and 2. Fixed in place. |

### Still UNVERIFIED after this pass

- How any page looks in a browser as a client. All view findings are code reads.
- WelLTV's real feature set.
- What Meta holds today for ad set start and end times.
- Which brands send through Attentive.
- Whether `/2026-q4-playbook` and the Lineup URL are still served.

## Missed

Things in this area the first report did not list. All from code unless marked live.

1. **Trybe "Week" board is a 14th calendar.** `profit/amb.js:735 paintWeek`: Monday to Friday, this week's creator call, the offer, and one idea per day. It is the "creator drops" data Cole asked for and it already exists, per brand, in the creator link. It should be the source for a Creators layer (B6), not a new build from zero.
2. **The old Q4 Playbook page is still in the repo** (`2026-q4-playbook/index.html`, 196 KB) with its own season timeline. A 15th renderer and a second copy of the season plan. Add to Remove (X list).
3. **Routes with no button in Locus** (code: no caller in `profit/`):
   - `POST /api/calendar/plan` (already in the report).
   - `GET /api/calendar/client-preview`: shows what the client Slack post would say per brand. Its own comment says the setting it reports (`calendarClient`) is dead (`ah/calendar.js:548, 560`). Dead route.
   - `PUT /api/standing/style`, `GET /api/standing/preview`, `POST /api/standing/sample`: the check-in DM style, a preview, and the test send (the client card lives only here). Cole can only change the DM style by asking in chat.
   - `GET /api/season/standing` (`pw/season.js:643`) is worker to worker only. Fine, just not a page.
4. **Two on/off settings with no switch in the UI**: `calendarPost` (turns every calendar Slack post off, `ah/calendar.js:486`) and `standingDmStyle`. Both need a deploy or a hand-written call today. They belong in Agency settings.
5. **The Locus assistant can already write the calendar.** `ah/strategist.js:1376-1449` offers: add a date, move it, end it, edit the offer, tick a step, leave a note, restore, make Asana tasks; `ah/strattools.js:227` does the same for season phases, tasks, answers and the plan. The report's "work done outside Locus" list should say: the tools exist in chat, but nobody uses them for the five empty brands. Seeding those calendars (B9) could be one ask to the assistant, not a build.
6. **Lineup fields Locus drops**: the `events` table also has `stage` (the board column), `owner`, and the statuses `at_risk` and `cancelled` (`marketing-hub/db/schema.sql:29-49`). Locus maps everything that is not confirmed or completed to "pencilled" (`ah/calendar.js:110`), so "at risk" is lost, and it never shows `owner` as an owner (only as "added by"). Lineup also has its own `people`, `memberships`, `slack_outbox` and `slack_reminders_sent` tables: a second reminder system on the same dates. Check that Lineup's reminders are off before or when it is retired, or Grunk gets two sets of pings. UNVERIFIED whether Lineup still posts.
7. **The same drop is on the Grunk calendar three times** (live): typed "19th Hole Drop" Nov 23 (confirmed, no offer); season phase "Early access (giveaway entrants)" Nov 24 to 25 whose offer says the 19th Hole drop is the early access exclusive; season phase "Drops" Dec 4 to 6, "led by the 19th Hole relaunch", status "no offer yet". Three dates for one launch, from two sources. This is the clearest live example of why one typed date per thing is needed. Add to F7.
8. **Client War Room card wording** (`desk.js:1085`): a client reads "The button changes the sale campaign's daily budget in Meta: tap it twice. Undo for 24 hours." and has no button. Add to B10.
9. **"Scheduled:" line on the War Room** (`desk.js:1040-1046`): the tooltip says "Scheduled tasks on Cole's computer". The data is the season answer `scheduled` (`pw/season.js:258-261, 705`), typed by a chat session, not read from any scheduler. If a task is deleted or fails, the line still shows it. The report lists this as data to show on the calendar (4.1) but not that it is unverified hand-typed text. Any "switch-on list" (B12) should run from Locus itself.
10. **More hard-coded season dates** beyond the ones listed: the week-by-week boxes run from `2026-10-05` to `2027-02-08` (`season.js:438 weeksOf` defaults); the client BF page month grid defaults to `2026-11-23` to `2026-12-31` (`bfplan.js:265`); (`bfOf()` at `calendar.js:295` works Black Friday out per year, so that one is fine.) After this season the two hard-coded windows need a "season" record, not constants. Add to B8.
11. **Lucky's "Early Bird" is not a sale on the calendar** (live): kind is "other", so the chart bands (`calendar.js:877`, only `drop` and `sale`) and the "two offers at once" warning skip it, and it draws grey. Dartee's and Bonk's Early Bird are kind "sale". Same thing, two kinds, by hand.
12. **Sales and drops chips cap at 3 on the team call grid** (`callscreen.js:1261` `.slice(0, 3)`) and the list under it at 8 (`:1262`), and the client call takes only the first 12 dates (`ah/callscreen.js:298 .slice(0, 12)`), with no "+N more". In Black Friday week a brand with many phases silently loses dates on the call screen.
13. **The client call list hides today's past**: `ah/callscreen.js:298` keeps `start >= today`, so a sale that started last week and is live now (Bonk Early Black Friday, Nov 1 to 26, live) is not on "Your next five weeks" at all. The team grid has the same gap only for the list (`items` filter); UNVERIFIED for the grid without running it.
14. **Month view shows Sunday first; every other grid shows Monday first** (code): `calendar.js:474` vs `callscreen.js:1261, 1466`, `prodsheet.js:1024`, `bfplan.js:266`, Lineup. The report has this in its table but not as a finding. It is part of why the call calendar "looks different". Pick one (Cole's Well Copy reference is Sunday first; UNVERIFIED).
15. **Smoke test names are stale** (`ah/smoke.js:109-110`): "Season > War Room" tests `/api/season/war` and "Season > The Plan" tests `/api/season`, the reverse of what the pages are called now. Minor, but it will mislead whoever reads a failed smoke run.
16. **`ROLE_TABS` still lists `season`** for buyer and strategist (`index.html:3784`) with the old tab ids; no `calendar`, `warlive` or `warplan`. UNVERIFIED whether the role switch still hides pages in v4; if it does, a strategist role would lose the Calendar.
17. **Email timing data that fits the send planner already exists**: `profit/v2.js:2494-2506 subjectsCard` works out the best weekday and time slot from the last 60 Klaviyo sends. B3 (send planner) should show "best day and time for this brand" from it instead of asking for a time blind.
