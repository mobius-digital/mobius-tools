# Locus audit: Clients (Meetings, Tasks, Requests, Client meeting, kickoff, Fireflies, Calendly)

Date: 2026-11-23. Read-only. Nothing was edited, posted or changed.
Paths are relative to the repo root. "From code" = read in the files. "From live data" = read through the Locus MCP (GET only) on 2026-11-23 about 5pm Central. UNVERIFIED = I could not check it.

## The short answer

1. Fireflies IS wired in, and it works. Every recorded call is read within the hour and turned into tasks, briefs, client asks and report lines (from code and live data). The problem is the last step: a person has to approve each call, and nobody does. From live data: 4 Fireflies calls approved in 60 days, none since Oct 20. 50 skipped with no reason stored (by hand or by a script, the row does not say). 7 waiting right now, holding 32 team tasks and 39 client report lines that are going nowhere.
2. Locus Tasks is empty. From live data: 0 open tasks across all brands. About 66 were ever made, 61 of them in October. The real work list is Asana: 47 open Asana tasks due this week or late.
3. There are 8 places a to-do can live, and 8 ways into a meeting screen. That is why "Clients > Meetings, Tasks, Requests" feels confusing. The labels are only part of it.
4. The call screens are opened but not finished. From live data: of the last 30 call rows, 5 were finished (3 by the noon auto-finish), 25 are still "live". 0 of 11 creator calls and 0 of 1 kickoff were ever finished.
5. A client login sees none of this. No meeting recap, no decisions, no next meeting date. Only Requests, which today holds 5 open asks and has never held one approval or one client request. And the one button a client has on an ask ("Done, sent it") is blocked by the access rules, from code (see Missed 1).

---

## 1) Inventory

### 1a. Rail group "Clients" (key `work`)
From code: `profit/index.html:5309` `work: { label: 'Clients', tabs: [calls 'Meetings', tasks 'Tasks', requests 'Requests', ccall 'Client meeting'] }`.

| Page | What it shows | Data source | Who | What you can do |
|---|---|---|---|---|
| Clients > Meetings (`calls`, `profit/calls.js`) | Three stacked blocks: Run a meeting, Waiting on your OK, History | account-health `/api/meetings` (table `p_meeting`), Fireflies | Team only (`AGENCY_TABS`, index.html:5386) | Start a call screen, approve or skip a read call, re-read, "Check Fireflies now" |
| Clients > Tasks (`tasks`, `profit/tasks.js`) | The team's to-dos as List or Board, plus "Waiting on client" | `/api/actions` (table `p_action`) + open Requests asks | Team only | Add in plain words, tick, change who/due/brand/area, bulk edit, drop |
| Clients > Requests (`requests`, `profit/requests.js`) | Approvals we sent the client, asks we need from them, things they asked us | `/api/requests` (tables `p_request`, `p_request_msg`) | Team here. A client login sees the same page under Reports > Requests (index.html:5419) | Send for approval (ads, date, offer, link), Add a request, reply, mark done. The page is already three groups: Waiting for us, Waiting for the client, Approved, not closed yet (requests.js:169 to 172) |
| Clients > Client meeting (`ccall`) | The client call screen for the picked brand | `/api/calls/screen?kind=client` (table `p_call`) | Team only, only when a brand is picked (index.html:5420) | Walk the meeting, type asks and news, Finish |

### 1b. Meetings page blocks (calls.js)
- **Run a meeting** (calls.js:482 to 486): four cards. Monday meeting, Client meeting, Creative kickoff, Creator meeting. Each opens a call screen. Client meeting from Agency view opens a "Which client is on the call?" menu, then switches the whole app to that brand (calls.js:513 to 516).
- **Waiting on your OK** (calls.js:497 to 498): one open card per read call. Brand mark, title, date, length, Transcript link to app.fireflies.ai, a summary you can edit, then one table: Item / Goes to / Who / Due. Rows grouped Mobius does, New ads, Client does, Client reads. "Maybe" rows start unticked. Quote button shows the words said and the time mark. Approve N / Skip this meeting. Other waiting calls are one line with Review.
- **History** (calls.js:446 to 462): Date, Brand, With, Length, What it made, Status, Open. Open shows the summary, what approve made, the Transcript link, and "Read it again" for skipped or failed ones.
- **Brand menu** in the page header filters all three blocks (calls.js:502, 519).
- **Check Fireflies now** link (calls.js:499, 520).
- Empty state: "Nothing waiting." or "Connect Fireflies to read calls." (calls.js:498).

### 1c. Call screens (`profit/callscreen.js`, 1,997 lines; engine `account-health/worker/src/callscreen.js`)
One runner, four kinds. Step pills on top, sticky bar at the bottom (Back, where you are, clock, Next, one line of what Finish will do), Present mode (full screen).
- **Monday meeting** (callscreen.js:746): Scoreboard, one step per brand (9 brands hard coded in `ORDER2`, callscreen.js:790), Agency, Finish. Per brand, layout 2 loads live: Meta structure, Change Log, GA funnel, customers/LTV, paid table by attribution model, Google Ads, Klaviyo, calendar, Trybe review (callscreen.js:808 to 823). You can change budgets and pause ads from inside the meeting (`metaChange`, callscreen.js:840). Plan lines get votes. Finish makes tasks, requests, recaps.
- **Client meeting** (callscreen.js:1327 to 1339): two layouts are live (CLIENT3 = new, CLIENT_STEPS = old; an "Old layout / New layout" button in the screen header switches, callscreen.js:1662, 1933). The `CLIENT2` list is defined and never read. Current default is one scrolling page with a jump bar, then Finish. Their news, last week, ads, what we changed, this week, requests, coming up. Finish saves asks to Requests, adds "This week" to the report, can post the recap in the client's Slack as Cole.
- **Creative kickoff**: one step per brief in the Production Brief column. Agree count, format, owner, due. "Done" per brief moves the card to Making (`/api/calls/kickoff/done`).
- **Creator meeting** (callscreen.js:1487): What's new, What sold, Waiting on a decision, What we want, Questions, One ask. Finish can post the ask to Discord #this-week.
- **Finished card** (callscreen.js:1637 to 1647): tiles for Tasks, Briefs, Requests, Reports, plus Reopen.
- Autosave of everything typed to `p_call.state_json` (`/api/calls/state`).

### 1d. Fireflies pipeline (`account-health/worker/src/meetings.js`)
- In: public webhook `/fireflies/webhook` (meetings.js:293) and an hourly poll `meetingsTick` (meetings.js:257, two calls per tick).
- Read: full transcript with speaker and time marks pulled by GraphQL (meetings.js:98 to 99). Sonnet reads it (meetings.js:172). About 5 to 17 cents a call (live data).
- Out per brand: summary, kind (monday_call, client_call, kickoff, internal, other), decisions, items (team / brief / client / client_owes with owner, due, area, sure, quote, time mark), this_week lines, need_from_client lines (meetings.js:118 to 128).
- Approve (`confirm`, meetings.js:373): team items to `p_action` (Tasks). Briefs to an Asana task plus a Production card. this_week and need_from_client to the open weekly report draft (and the report auto-sends for brands that do not review first, meetings.js:419 to 424). client_owes to Requests. One roundup line to the brand's internal Slack channel.
- "Also said on the call": if the same call was typed on a call screen, the Fireflies read returns only what was said and not typed (meetings.js:176 to 179).
- Slack ping per read call is OFF since Nov 20 (meetings.js:241 to 245). Waiting calls are counted in one noon line (worker.js:6990).

### 1e. Nudges (`account-health/worker/src/callnudge.js`)
- Monday 7am: names brands with a weekly report but no strategist plan (callnudge.js:36).
- Weekdays from noon: any call screen typed on and quiet for an hour is finished by Locus, and Cole gets one DM (callnudge.js:64 to 84).

### 1f. Every task system (there are 8)
| # | System | Where it shows | Storage | Live state (2026-11-23) |
|---|---|---|---|---|
| 1 | Locus Tasks | Clients > Tasks | `p_action` | 0 open. About 66 ever. 61 made in October, 5 in November. 32 ticked done in one sweep on Oct 20. About 22 dropped. |
| 2 | My work | Rail > My work (`profit/mywork.js`) | Reads tasks + Production cards + Slack @mentions + Monday plan lines. Own tables for notes and saved | Noma: 3 "today" items, all Slack mentions. One is a Teams link, one is praise from Cole. Brainstorm empty. Saved empty. |
| 3 | Asana | Not a page. Read by Team workload, Production, Morning chips | Asana | 47 open tasks due this week or late (Cole 19, Ahsan 15, unassigned 9, William 4). This is the real list. |
| 4 | Production cards | Make > Pipeline | `p_br_batch`, mirrors Asana | Not audited here. My work reads it. |
| 5 | Team workload | Tools > Team workload | Asana, live | Works. Shows the 47 above by person. |
| 6 | "You need to do" | Morning page card (`profit/todo.js`) | Derived live from onboarding state | 9 items on 4 brands (Clarity tokens, Klaviyo keys, Shopify request for Yak, Google Ads manager requests). |
| 7 | Season tasks | Calendar > Season > To-do | Derived from phases, `p_season_task` | Not audited here. |
| 8 | Daily check-in | Slack #daily-checkin | `settings` rows | "Blocked on" lines become Locus tasks (checkin.js header). Not a page. |
Also: the old Action items page (`profit/actions.js`, 677 lines) is still loaded (index.html:2424) but nothing renders it. `show()` sends `actions` to Tasks or Meetings (index.html:5801). Dead code.

### 1g. Every way into a meeting screen (there are 8)
1. Clients > Meetings > Run a meeting cards (calls.js:511).
2. Clients > Client meeting tab, only with a brand picked (index.html:6099 `CCALL`).
3. "Client call" button in the page header of a brand's Morning page (`profit/v4.js:88`).
4. Leak finder button (`profit/leaks.js:204`).
5. Links: `?open=calls&call=monday|client|kickoff|creator&act=` (index.html:2698, 5816). Used by the noon DM and the Slack nudges.
6. Browser back/forward restore (callscreen.js:1698 to 1704).
7. My work: a Monday plan line links to `?open=calls&call=monday` (account-health mywork.js:193).
8. Old links: `?open=actions`, `monday`, `meetings` still route to Meetings or Tasks (index.html:5801). Also `?open=calls&meeting=<id>` opens the approve card, not a screen (the noon line, worker.js:6992).
The words differ at each door: "Client meeting" (rail, card), "Client call" (button, tour, help text), "Run a call" (tour, guide), "Run a meeting" (page).

### 1h. Every request path (there are 5 in, 3 out)
In: (a) approve a Fireflies call, client_owes rows; (b) Finish on a call screen, typed asks; (c) Requests > Send for approval; (d) Requests > Add a request; (e) a client login pressing "Ask the team for something".
Out: Tasks > Waiting on client (tasks.js:351); the weekly report "What we need from you"; the Home "From you" card (v4.js:400 to 411).
From live data: 9 requests exist in total. All 9 are kind `ask`, all made by a call. 0 approvals. 0 client requests. 5 open, oldest from Nov 2 with a due date of Nov 3.

### 1i. Calendly (`account-health/worker/src/calendly.js`)
From code: one webhook. Only the `strategy-session` event type counts. A booking by a new client's contact ticks "Book your strategy call" on onboarding, writes the Asana Call Link and pings the internal channel. It does nothing for recurring meetings. Locus has no list of upcoming meetings from any calendar. No Google Calendar read for meetings (only `blocks.js` touches the Calendar API).

### 1j. Kickoff
Two different things share the word. "Creative kickoff" is the internal brief walk (call screen). The new client "strategy call" is the Calendly one. There is no new-client kickoff meeting screen. From live data: one creative kickoff was opened (Nov 10) and never finished.

---

## 2) Per view

### Agency view (all brands)
From code. Rail shows Clients with Meetings, Tasks, Requests. Client meeting is hidden (index.html:5420).
- Meetings: all brands, with the Brand menu.
- Tasks: all brands, brand filter pill.
- Requests: every brand in one list. No "Send for approval" button in this view (requests.js:176, `all ? ''`). You must pick a brand first. Nothing on the page says so.
- Wrong view: the group is called "Clients" but Meetings holds the Monday team meeting, the creative kickoff and the creator meeting, and Tasks is the team's own list. None of those are client things. In Agency view "Clients" reads like the list of clients, which actually lives in Agency settings.

### One brand picked (team)
From code. Rail shows Clients with Meetings, Tasks, Requests, Client meeting.
- Meetings is filtered to the brand (calls.js:536 `BR = S.act`) but the Run a meeting row still offers Monday meeting and Creative kickoff, which are all-brand meetings. Pressing them from a brand opens the all-brand screen.
- Two doors to the same screen sit side by side: Meetings > Client meeting card, and the Client meeting tab.
- Tasks is filtered to the brand. Requests gets its buttons.
- `TAB_CRUMB` for `ccall` is set twice (index.html:3754 and 3771). The second wins. Harmless but shows the page has moved more than once. The old rail (`?v4=0`) still lists Requests, Tasks and Client meeting under Home (index.html:5261).

### Client login
From code. `AGENCY_TABS` (index.html:5386) removes calls, tasks, ccall, mywork. The client keeps Requests, under Reports > Requests.
- The client sees: asks waiting on them with a "Done, sent it" button (which fails, see Missed 1), approvals with Approve / Ask for changes, and "Ask the team for something".
- The client does NOT see: any meeting recap, what was decided, what Mobius promised to do and whether it is done, the next meeting date, or the recording. The recap only reaches them if Cole posts it in Slack.
- Requests under Reports is an odd home. A request is not a report.
- UNVERIFIED: I did not open a real client login. This is from `tabInView`, `AGENCY_TABS` and `brandguard.js` (only `/api/requests*` is allowed for a client, brandguard.js:248 to 251).

---

## 3) Problems

### Labels
1. **"Clients"** as the group name. In Agency view it holds team things. Reads like a client list. (From code.)
2. **Meetings vs Client meeting.** Two tabs, one word. One is an inbox plus a launcher, the other is a live screen.
3. **Call vs Meeting.** Renamed on 2026-10-20 because "Calls" collided with Ads > Calls (index.html:5277 comment). The rename is half done. Still says "call": the tour ("Run a call", index.html:4997), the guide ("Work > Meetings > Run a call", index.html:6533), the skip modal ("Skip this call?", calls.js:391), "Untitled call", "Reading the call", every `p_call` title ("Dartee Golf client call 2026-11-23"), the Slack lines, the header button "Client call" (v4.js:88).
4. **"Work"** still appears in the guide as the group name: "Meetings (under Work)", "Tasks (under Work)" (index.html:6514 to 6515). The rail says Clients.
5. **"Waiting on your OK"** does not say what is waiting or what OK does. Better: "Recorded meetings to approve".
6. **"Client reads" / "Client does" / "Mobius does"** are good once learned, but "Goes to: Next report" hides that for most brands approving SENDS the weekly report to the client right then (meetings.js:419 to 424). That is a big side effect behind a small label.
7. **Requests** holds three different things under one word: approvals, asks we need from them, things they asked us. The page already groups them (Waiting for us / Waiting for the client / Approved, not closed yet, requests.js:169 to 172) but the line under the title still says "in one list" (requests.js:153 to 154). The words and the page disagree.

### Missing purpose line
- The Meetings page has a purpose in `TAB_PURPOSE` (index.html:3339) but it describes only the inbox ("Every recorded call, judged"). The first thing on the page is the launcher. A new person cannot tell this page is two jobs.
- Client meeting has a purpose (index.html:3338). Tasks and Requests have one (3340, 3381). So the lines exist. UNVERIFIED how visible they are on screen (I did not render the pages).

### Duplicates
- Tasks vs My work vs Team workload vs Asana vs Production. Five lists of "what do I owe". From live data they disagree: Tasks says 0, My work says 3 Slack pings, Team workload says 47.
- Meetings > Run a meeting > Client meeting vs the Client meeting tab vs the Morning header button.
- Tasks > "Waiting on client" vs Requests vs Home > "From you". Same 5 rows, three places.
- Monday meeting screen vs the Morning board vs Reports. The Monday brand step reloads nearly every other page's data (callscreen.js:808 to 823).
- History on Meetings (`p_meeting`) vs call screen history (`/api/calls/history`, `p_call`). Two tables for "meetings that happened". The second has a route but no screen uses it (grep of `calls/history` in `profit/` returns nothing).

### Too long, how to split
- **Meetings** = launcher + inbox + history on one scroll. Split into three sub tabs: **Run** (the four meeting cards plus today's schedule), **To approve** (N), **Past** (the record).
- **callscreen.js** is 1,997 lines, one file, four meeting kinds, and three client layouts kept in code. The Monday brand step is a full ad account review inside a meeting. Keep the screen, cut the old layouts.
- **Tasks** is fine in length. It is empty.

### Dead or half built
1. `profit/actions.js` (677 lines) is loaded on every page view and never rendered (index.html:2424; no `ActionsTab` use in index.html). From code.
2. The Monday block inside calls.js: `mondayHtml`, `loadMonday`, `agendaOn`, `readLine` and the `clShowMon` / `clHideMon` / `clThemeSave` handlers (calls.js:415 to 431, 474 to 480, 521 to 524). `paint()` never calls `mondayHtml()`, so none of it can run. From code.
3. NOT dead: the old client layout `CLIENT_STEPS` and the old Monday layout are one click away ("Old layout" button, callscreen.js:1662). Only the `CLIENT2` list is unread (callscreen.js:1332). They are a second version to keep working, not dead code.
4. `/api/calls/history` has no screen.
5. Creator meeting and Creative kickoff screens: opened 11 and 1 times, finished 0 times (live data). Either the Finish step is not worth pressing or the screens are used as a viewer only.
6. Requests approvals (ads, date, offer, link): built, never used once (live data).
7. My work Brainstorm and Saved: built Nov 10, empty for Noma on Nov 23 (live data). UNVERIFIED for other people.
8. Decisions. The reader extracts "decisions" per brand. They are stored in `p_meeting.notes_json` and up to three go into one Slack roundup line (meetings.js:446 to 447). The approve card does not show them (calls.js only carries them through, lines 268 and 400) and no page lists them. The old Action items card DID show a "Decided" list (actions.js:322), so this was lost in the Oct 20 rebuild. They are approved unseen, then lost.
9. Transcripts are not stored. Only the character count is kept (`chars`). The text lives at Fireflies. So Locus cannot search what was said, and the Strategist cannot answer "what did we promise Dartee" from the words, only from the extracted items.

### Bugs and risks
1. **The approve step is the single point of failure.** If nobody approves, a recorded meeting produces nothing: no tasks, no report lines, no asks. From live data that is what has happened for five weeks. Today's Team Meeting alone holds 15 tasks, 1 brief and 17 report lines unapproved.
2. **Who skipped 50 calls is not recorded.** `/api/meetings/skip` (meetings.js:579 to 581) sets status only. No who, no when, no reason. Compare `confirmed_by`. UNVERIFIED whether these were skipped by Cole, a teammate or a bulk script.
3. **Waiting list is capped at 8** (calls.js:468 `.slice(0, 8)`). A ninth waiting call is not shown, but the list is newest first, so the oldest one drops off. With 7 waiting today it is one busy Monday away.
4. **Empty cards wait for an OK.** "Yak Sports & Mobius Digital" (11 min, 1,395 characters, 0 items) sits in the waiting list with nothing to approve (live data). The "too short" rule is 400 characters (meetings.js:216); a 0-item result should skip itself.
5. **Every Fireflies meeting is read, including non-client ones.** From live data the list includes a media buyer interview ("Mobius Digital Media Buyer (Raheel Hussain)"), sales demos, a PostPilot vendor call and the Synergy sales calls. They are read by the model, stored with a summary, and shown to the whole team on Meetings. There is no rule for which meetings to read.
6. **Brand matching is by the model only.** Corrected: "Mobius" (Nov 23, with Robert Knight) and "Rob & Cole | Apparel talk" (with rknight) were filed to Yak Sports, and Rob Knight is Yak's contact, so those two look RIGHT. The real misses in live data: "Synergy Labs & Cole" was filed to Veterinary Formula, Dental Fresh AND Lucky Golf; "PostPilot + Nick Yates" (a vendor call) to Lucky Golf; "Yak Sports & Mobius Digital" (Nov 23) got no brand at all. Attendee emails are available (`meeting_attendees`) but are not used to pick the brand. A wrong brand on approve writes into the wrong client's report.
7. **Meeting kind is unreliable.** Creator calls always come back as "other" because the reader has no creator kind (the list is monday_call, client_call, kickoff, internal, other; meetings.js:119). "Meta" (Nov 13) came back as "kickoff". "Shopify Sales Team" came back as client_call, other and too short on different weeks; it is filed to Party Patch, so it may be the real Party Patch call under an odd title. UNVERIFIED.
8. **A finished call that is not finished.** `client:brand_grunk_dolfer:2026-11-16` has status "live" with `finished_by` "Locus (finished at noon)" and a meeting id (live data). Reopen does not clear `finished_by` (callscreen.js:585).
9. **Auto-finish at noon makes empty records.** Three of the last four finishes were "Locus (finished at noon)" and made 0 tasks, 0 asks (live data). The History then shows a "confirmed" meeting with nothing in it next to the real Fireflies read of the same meeting still waiting. Two rows for one meeting.
10. **Hard coded people and brands.** Team roster in calls.js:23 to 24, callscreen.js:37 to 38, meetings.js:174. Strategist per brand and brand order in callscreen.js:789 to 790. Dental Fresh and Veterinary Formula are not in `ORDER2`; from code a brand not in the list sorts last by name (callscreen.js:742), so they get a step if the server sends them. UNVERIFIED on screen. A new hire or new client needs a code change.
11. **The webhook address shown by the API is internal.** `/api/meetings` returns `"webhook":"https://ah.internal/fireflies/webhook"` (live data), because the request arrives through the service binding. No screen shows it (no `webhook` read in profit/), so it is harmless today. UNVERIFIED whether the Fireflies webhook is set at all; the hourly poll alone would explain the data (the API's `since` was 2026-11-23 19:29 UTC, so the poll runs).
12. **Slack mentions as tasks.** My work treats any @mention as a to-do. Praise and a meeting link are on Noma's list and in her 5am DM (live data).
13. **Stale asks never chase anyone.** "New B-Roll based on Jett's winning video", needed by Nov 3, is still open on Nov 23 (live data). Corrected: the team does see it. The brand's morning card carries one line with the oldest open ask and its age (morningcard.js:311 to 313), and the weekly report repeats open asks to the client (worker.js:3454). What is missing is a nudge to the CLIENT on the due date and any escalation. Tasks (not asks) do have Slack reminders on the due day, day after, day 3 and day 7 (actions.js:314 to 343).

### Empty states
- Tasks with 0 open: from code the page prints "No tasks. Add one above." (tasks.js:330), then the Waiting on client group. With the list empty for weeks, that line is the page.
- Meetings "Nothing waiting." is fine.
- Requests in Agency view has no button and no line saying "pick a brand to send one". Worse: when nothing is waiting on a client, the empty line offers a "Send something" link that presses a button that is not on the page in Agency view (requests.js:176 to 177, 188). It does nothing.

---

## 4) Data we have but do not show, and work still done outside Locus

### Data we have and do not show
- **Decisions** per meeting per brand (in `notes_json`). No page.
- **Quotes with time marks** for each item. Shown only on the approve card, lost after approve (confirm does not store quote or time on the task).
- **Fireflies deep links.** Fireflies supports `?t=<seconds>` on the view link. Locus has the time mark and links only to the top of the transcript (calls.js:321).
- **Attendees and their emails.** Stored. Not used for brand matching, not shown on History beyond first names.
- **Meeting cost** per read. Stored, not shown.
- **Call screen state** (their news, votes, notes typed on the call) in `p_call.state_json`. No page reads it back after the meeting, apart from reopening that one screen.
- **Call history** (`/api/calls/history`).
- **What approve made** is shown on History, but not on the brand. There is no "last meeting with this client" on the brand's Home or on the client's side.
- **Fireflies' own summary, action items and soundbites.** Not pulled. Locus re-derives with its own model. Fine, but the recording link and a 3-line recap for the client are free and unused.

### Still done outside Locus
| Job | Where it happens now | Why |
|---|---|---|
| Scheduling and joining meetings | Google Calendar, Zoom/Meet/Teams, Discord | Locus has no meeting calendar. The Teams link for the Yak call was pasted in Slack. |
| Recording and transcript | Fireflies | Locus links out for the words. |
| The real task list | Asana (47 open) | Creative batches live there by design. Locus Tasks never took over the rest. |
| Morning plan and "what I did" | Slack #daily-checkin | Slack forms. |
| Client recap after a meeting | Slack, typed or posted by Cole | The call screen can post it; mostly not finished. |
| Client approvals of ads | Slack and Frame review links | Requests > Send for approval is unused. |
| Chasing the client for assets | Slack | Open asks show on the morning card and in the weekly report, but nothing nudges the client on the due date. |
| Booking a new client's first call | Calendly | Only this one event type is tracked. |
| Creator meetings | Discord | Screen exists, never finished. |
| Access steps (Clarity token, Klaviyo key, Shopify request, Google Ads manager) | Clarity, Klaviyo, Shopify Partners, Google Ads | Listed on "You need to do"; 9 open today. |

---

## 5) Recommendations

Size: S = under a day. M = a few days. L = a week or more.

### A. ONE meeting flow
The idea: a meeting is one object with three moments. Before (agenda), during (the screen), after (the recap). Fireflies fills "after" on its own. A person fixes it only when it is wrong.

1. **Make one Meetings record.** Merge `p_call` (screen) and `p_meeting` (Fireflies) into one row per real meeting, matched by date, brand and start time. Today one meeting makes two rows and two History lines. Reason: one meeting, one record. **M**
2. **Flip approve to "auto file, then undo".** For client meetings where the brand is certain (attendee email matches a client contact) and the item is `sure`, file it without waiting: tasks to the list, asks to Requests, decisions to the log. Keep the manual OK only for (a) anything that goes to the client (report lines, recap) and (b) "Maybe" rows. Show a 24-hour Undo per meeting, like the Change Log. Reason: five weeks of proof that a mandatory approve step means nothing gets filed. Cole's own rule says events, not homework. **M**
3. **Rule for which meetings get read.** Read only meetings where an attendee email belongs to a client contact, or the title matches a known series (Team Meeting, creator call). Everything else is listed as "Not read" with a Read button. Reason: interviews, sales demos and vendor calls should not be summarised for the whole team. Saves money too. **S**
4. **Pick the brand from attendee emails first, the model second.** Keep a contact list per brand (the onboarding form and client logins already hold emails). Reason: stops items landing in the wrong client's report. **S**
5. **Split Meetings into three sub tabs: Today, To review, Past.** Today = the meetings on the calendar today with one Start button each, and the standing ones (Monday, kickoff). To review = only what needs a human. Past = the record. Reason: the page is three jobs on one scroll. **S**
6. **Read the calendar.** Pull Cole's Google Calendar (the service account with domain delegation already exists) so Locus knows which meetings are today, with whom, and the join link. Show "Next meeting" on each brand's Home and on the client's side. Reason: Locus cannot run everything if it does not know when the meetings are. **M**
7. **One door per meeting kind.** Remove the Client meeting tab and the header button. A brand's Meetings page opens with "Start the client meeting" at the top. Reason: three doors, three names, one screen. **S**
8. **Finish stops being a button.** When the Fireflies read of a meeting lands, it closes the screen row itself and merges what was typed with what was said. Drop the noon auto-finish. Reason: the auto-finish makes empty "confirmed" rows; the recording is the real end of a meeting. **M**
9. **Store the transcript.** Keep the text (R2 or D1) so Locus can search it and the Strategist can answer "what did we promise them" with a quote. Reason: the words are the source; today they live only at Fireflies. **S**
10. **Link each item to its moment.** Save the time mark on the task and the ask, and link `app.fireflies.ai/view/<id>?t=<seconds>`. Reason: one click from a task to the 20 seconds where it was agreed. **S**
11. **Cut dead code.** Remove `profit/actions.js` (677 lines) and the Monday block in calls.js (about 20 lines). Then decide on the "Old layout" button: if nobody uses it, remove the button and the old client and Monday layouts with it. Those are live today, so that part is a decision, not a cleanup. **S**
12. **Record who skipped and why.** Add `skipped_by`, `skipped_at` and a reason pick. Reason: 50 skips with no trace. **S**
13. **Roster and strategist map out of the code.** Read team, roles and brand owners from settings (the New client team list already exists). Reason: a new hire or client should not need a deploy. **S**
14. **Finish the rename.** One word, "meeting", in every label, title, modal, tour, guide and Slack line. Reason: the Oct 20 rename is half done. **S**

### B. Where Fireflies notes land (the answer to "how should it work")
| What the meeting produced | Where it lands | Who sees it | Auto or OK |
|---|---|---|---|
| Decisions | A new **Decisions** log per brand: date, the decision, the quote, the link to the moment. Newest first, searchable. Shown on the brand's Meetings page and fed to the Strategist. | Team. A client-safe version for the client (see below). | Auto |
| Tasks for Mobius | The one task list (see C), with owner, due, source meeting and time mark. | Team | Auto when sure, "Maybe" rows wait |
| New ads agreed | Production card in Brief (and Asana while Asana is still the board). | Team | Auto |
| What the client owes | Requests > "We need from you", with a due date and a reminder. | Team and client | Auto |
| "Our read" for the client report | The weekly report draft gets a **From this week's meeting** block: 2 to 4 lines of what we agreed and what we do next. It stays a draft line until the report is sent. Never auto-send a report because a meeting was approved. | Client, after Send | OK needed |
| Client recap | A drafted recap (what we agreed, what we do, what we need from you, next meeting) on the meeting row. One button posts it to the client's Slack as Cole and saves it to the client's Meetings page. | Client | OK needed (Cole's "draft before client send" rule) |
| Recording | Link on the meeting row, team side only by default. | Team | Auto |

### C. ONE task system
Recommendation: **one list, called Tasks, that shows everything a person owes, with Asana read in as a source until it is retired.**
1. **Tasks becomes a view over all sources, not one more store.** One list with a Source chip: Meeting, Production card, Asana, Setup, Season, Check-in, Manual. Reason: 8 lists today; the team will not look in 8 places. `mywork.js` already merges four of these for one person, so the engine exists. **M**
2. **My work and Tasks become the same page with one filter: Mine / Everyone.** Remove My work as a separate rail item, or keep the rail item and make it open Tasks filtered to Mine. Reason: same data, two pages. **S**
3. **Team workload becomes the "By person" view of Tasks.** Reason: it is the only list with real data today; it should not be hidden under Tools. **S**
4. **Stop treating Slack @mentions as tasks.** Show them as "Mentions" in a side strip with one "Make it a task" button. Reason: praise and links are not to-dos. **S**
5. **Decide the Asana question once.** Either (a) Asana stays the creative board and Locus only reads it, and Locus Tasks holds everything that is not a creative batch, or (b) Production replaces Asana after BFCM. Do not keep writing to both. I recommend (a) until January, then (b). Reason: 47 live tasks in Asana, 0 in Locus; do not move the team mid-season. **L** for (b)
6. **"You need to do" (setup) rows show in Tasks with Source = Setup.** Keep the Morning card as a shortcut. Reason: 9 real items today that are invisible on Tasks. **S**
7. **Reminders for stale asks.** An open ask past its date nudges the team once, with a ready draft to the client. Reason: asks from Nov 2 are still open. **S**

### D. Rename, move, merge, split, remove
| Change | Reason | Size |
|---|---|---|
| Rename rail group **Clients** to **Team** in Agency view (Meetings, Tasks). Under a brand keep one group called **Client** with Meetings, Requests. | The group holds team things in Agency view. | S |
| Move Tasks out of "Clients" to the top level next to My work (or merge, C2). | Tasks is not a client page. | S |
| Rename **Requests** to **Approvals and asks**. The page is already split (Waiting for us / Waiting for the client); fix the line under the title that still says "in one list". | Three things under one word. | S |
| Move the client login's Requests out of Reports to its own item, or to Home. | A request is not a report. | S |
| Remove the **Client meeting** tab (A7). | Duplicate door. | S |
| Remove **Creator meeting** from Meetings and put it on Ads > Trybe. | It is about creators, runs on Discord, never finished here. | S |
| Move **Creative kickoff** to Make > Pipeline as a "Kick off these briefs" button on the Brief column. | It acts on Production cards. One use, never finished. | S |
| Rename "Waiting on your OK" to "To review". | Says what it is. | S |
| Add a line in Agency view Requests: "Pick a brand to send an approval". | Button is missing with no explanation. | S |
| Remove the Tasks > Calendar segment that jumps to another page (tasks.js:692) or draw the calendar in place. | A tab that leaves the page reads as broken. | S |

### E. Build new, for the client login
1. **Client > Meetings page (client safe).** Next meeting with date and join link. Last meeting: the recap we sent, what we agreed, what Mobius is doing with a done tick, what we need from you with a button. No transcript, no internal tasks, no names. Reason: WelLTV-style transparency; today the client sees nothing of the weekly meeting unless Slack. **M**
2. **"Since we last met" on the client meeting screen.** What we promised last time and whether each is done, read from the Decisions log and Tasks. Reason: this is the first slide of a good client meeting and Locus already has the data. **S**
3. **Agenda before the meeting.** The morning of a client meeting, Locus drafts the agenda (numbers, what we changed, open asks, promises due) and shows it on the meeting row. Reason: nobody prepares a doc; Locus knows all of it. **M**

### Suggested order
1. A3, A4, A12 (safe reading rules and a trace). S each.
2. A2 (auto file, undo). This is the one that makes Fireflies pay off.
3. B Decisions log + A9, A10.
4. A5, A7, A14, D renames. The menu gets clear.
5. C1 to C4. One list.
6. E1, E2. The client sees it.
7. A1, A6, A8, C5. The bigger merges.

---

## Appendix: live numbers used (2026-11-23)

- `/api/meetings?open=0` (re-counted by the verifier): 80 rows in 60 days. Fireflies rows approved: 4 (Oct 12 Dartee, Oct 14 Grunk BFCM, Oct 19 Dartee, Oct 19 Ice & Gold; the last two approved on Oct 20). Waiting ("extracted"): 7, all dated Nov 23, holding 32 team tasks, 2 briefs, 5 client asks, 39 report lines. Skipped with no reason: 50. "Too short": 8. "Everything was typed": 1. Call-screen rows ("live_..."): 10, of which 4 recorded making anything (4 asks, 2 report updates, 0 tasks). A fifth ask exists in Requests from the Nov 23 Monday screen that its row does not count (see Missed 5).
- `/api/calls/history` (last 30): 5 finished (2 by Cole, 3 by "Locus (finished at noon)"), 25 live. Creator 0 of 11 finished. Kickoff 0 of 1.
- `/api/actions?act=all&status=open`: 0 items, 5 waiting on client.
- `/api/actions?act=all&status=all`: about 66 items (the result was cut at 60,000 characters, so counts are approximate): 44 done, 22 dropped, 0 open; source manual 53, meeting 11, today 2; created 2026-10: 61, 2026-11: 5; 32 marked done on 2026-10-20.
- `/api/requests?act=all`: 9 items, all kind ask, 5 open, 4 done. 0 approvals, 0 client requests.
- `/api/agency/workload`: 47 open Asana tasks due this week or late.
- `/api/mywork?who=Noma`: 5 items (3 Slack mentions, 2 cards), note empty, saved empty.
- `/api/ask/todo?act=all`: 9 setup items on 4 brands.
- `/api/meetings` says `connected: true` (the Fireflies API key is set).

---

## Verification

Done 2026-11-23 by a second pass. Every claim was re-read in the code. Live claims were re-pulled through the Locus MCP (GET only): `/api/meetings?open=0`, `/api/calls/history`, `/api/requests?act=all`, `/api/actions?act=all&status=open`. Wrong statements above were fixed in place.

### CONFIRMED (from code)
- Rail group `work` = Clients: Meetings, Tasks, Requests, Client meeting (index.html:5309). Client meeting hidden in Agency view (index.html:5420). calls, tasks, ccall, mywork are team only (`AGENCY_TABS`, index.html:5386).
- Fireflies is wired in: webhook `/fireflies/webhook` (worker.js:8194, signed with `FIREFLIES_WEBHOOK_SECRET`), hourly poll, model read, approve writes tasks, briefs, report lines, asks (meetings.js:373 to 460). Only meetings.js, worker.js and calls.js mention Fireflies.
- Approving sends the weekly report at once for a brand that does not review first (meetings.js:419 to 424).
- Skip stores no who, when or why (meetings.js:579 to 581). `p_meeting` has `confirmed_by` only.
- Transcript text is not stored, only its length (`chars`). Links go to the top of the Fireflies page, no time mark (calls.js:321, 459).
- Waiting list capped at 8 (calls.js:468). "Too short" rule is 400 characters (meetings.js:216). A 0-item read still waits for an OK.
- Slack ping per read call is off unless `meetingPings` = on (meetings.js:241 to 245).
- `profit/actions.js` is loaded (index.html:2424) and never rendered. `actions` routes to Tasks or Meetings (index.html:5801).
- Monday block in calls.js is dead: `paint()` never calls `mondayHtml()` (calls.js:489 to 501).
- `/api/calls/history` has no screen in profit/.
- Reopen does not clear `finished_by` (account-health callscreen.js:585).
- Noon auto-finish exists, weekdays noon to 9pm Central (callnudge.js:65 to 84).
- Roster and brand order are hard coded (callscreen.js:790 and others).
- Requests in Agency view has no Send button (requests.js:176). A client is allowed only GET/POST `/api/requests`, `/reply`, `/decide` (brandguard.js:248 to 251).
- Tasks > Calendar leaves the page (tasks.js:692).
- Calendly counts only `strategy-session` (calendly.js:18). Only blocks.js touches the Google Calendar API.
- The rename is half done: "Run a call" (index.html:4997), "under Work" (index.html:6514 to 6516), "Work > Meetings > Run a call" (index.html:6533), "Client call" button (v4.js:88).

### CONFIRMED (from live data, re-pulled)
- 7 calls waiting, all Nov 23, holding 32 team tasks and 39 report lines. Team Meeting alone: 15 tasks, 1 brief, 17 lines.
- 4 Fireflies calls ever approved. None since Oct 20.
- Calls history, last 30: 5 finished (2 by Cole, 3 by Locus at noon), 25 live. Kickoff 0 of 1.
- `client:brand_grunk_dolfer:2026-11-16` is "live" with `finished_by` "Locus (finished at noon)".
- Requests: 9, all asks, 5 open, 4 done, 0 approvals, 0 client requests. Oldest open from Nov 2, due Nov 3.
- Tasks: 0 open, 5 waiting on client.
- "Yak Sports & Mobius Digital" Nov 23: 1,395 characters, 0 items, no brand, waiting.
- Non-client meetings are read: the media buyer interview, Raheel & Cole, PostPilot, Synergy sales calls, "30 min with Endrit".
- `webhook` comes back as `https://ah.internal/...`. `connected: true`.

### WRONG, fixed in place
| The report said | What is true |
|---|---|
| 5 (or 6) ways into a meeting screen | 8. My work plan lines and old link ids were missed. |
| Old client layouts and old Monday layout are dead code | They are live behind the "Old layout / New layout" button (callscreen.js:1662, 1933). Only the `CLIENT2` list is unread. |
| Requests "is one list"; recommend splitting into two | Already three groups (requests.js:169 to 172). Only the subtitle says "one list". |
| "Nothing reminds the client or the team" about stale asks | The morning card shows the oldest open ask and its age; the weekly report repeats asks. No due-date nudge to the client. |
| "Mobius" and "Rob & Cole" wrongly filed to Yak | Both are with Rob Knight, Yak's contact. They look right. The real misses are Synergy to Lucky, PostPilot to Lucky, and one Yak call with no brand. |
| About 84 rows, about 55 skipped, about 9 too short, 11 screen rows | 80 rows, 50 skipped, 8 too short, 10 screen rows. |
| 0 of 12 creator calls finished | 0 of 11 (in the last 30 rows). |
| "all before Oct 20" | Two of the four were approved on Oct 20. |
| Screen rows made 5 asks | The rows record 4. A fifth exists in Requests that its row lost (Missed 5). |
| Webhook address "if any screen shows it, it is wrong" | No screen reads it. |
| Tasks empty state UNVERIFIED | "No tasks. Add one above." (tasks.js:330). |
| Dental Fresh and Veterinary Formula Monday step UNVERIFIED | From code they sort last and get a step (callscreen.js:742). On screen UNVERIFIED. |

### UNVERIFIED (not re-checked or cannot be)
- Team workload 47 open Asana tasks, My work for Noma, the 9 setup items, the Tasks history counts (66 ever, 61 in October). Not re-pulled. Taken from the first pass.
- Who skipped the 50 calls. The data does not say. Other Claude sessions also have write access through the MCP.
- Whether the Fireflies webhook is registered at Fireflies. The poll alone explains the data.
- A real client login was not opened. View claims are from `tabInView`, `AGENCY_TABS` and brandguard.js.
- Whether anyone uses the "Old layout" button (it is a per-browser setting).
- "Shopify Sales Team" may be the real Party Patch call. Not confirmed.

## Missed

1. **BUG, client view (from code): the client's "Done, sent it" button is blocked.** The button posts to `/api/requests/done` (requests.js:126, 203). The handler is written to let a client close an ask (account-health requests.js:261 to 264). But the client allowlist has only `/api/requests`, `/reply` and `/decide` (brandguard.js:248 to 251) and matches paths exactly (brandguard.js:608 to 609). So a client gets "That part runs the agency itself". Never seen live because no client has used Requests. UNVERIFIED on a real login. Fix: add one line to the allowlist. **S**
2. **Decisions were shown before and are hidden now.** The old card listed "Decided" (actions.js:322). The new card sends them through unseen (calls.js:268, 400). So Cole approves decisions he cannot read or edit.
3. **Worker routes with no screen:** `POST /api/meetings/add`, `POST /api/meetings/done`, `GET /api/meetings/monday`, `POST /api/meetings/theme` (meetings.js:563 to 578). They served the old Monday block. Only dead code calls them now. `GET /api/calls/history` too. The week's theme (`mondayTheme` setting) can no longer be set from any live screen.
4. **Stale help that promises the dead block.** The Guide says Meetings "On Mondays carries each brand's numbers and plan" (index.html:6514). The page purpose says "on the Monday call" (index.html:3339). Neither is true since Oct 19 (calls.js:481).
5. **A finished meeting can lose its own record (from live data).** The Nov 23 Monday screen made the ask "Confirm the December 13 shipping cutoff" at 15:03 (it is in Requests). The same row was then finished again by Locus at noon and now says 0 asks. So Reopen plus the noon auto-finish overwrites `result_json`. History under-reports what a meeting made. The exact path is UNVERIFIED; the mismatch is from live data.
6. **Requests empty line has a dead link in Agency view.** "Nothing sent for approval. Send something" presses `#rqSend`, which is not drawn when no brand is picked (requests.js:176 to 177, 188).
7. **The old rail still exists.** `?v4=0` brings back a menu with Requests, Tasks and Client meeting under Home (index.html:5261, 2476). A second menu to keep in step, or to delete.
8. **Task reminders are built and idle.** Tasks with a due date get a Slack line on the due day, the day after, day 3 and day 7, and a tick on the Slack line closes the task (actions.js:276 to 400; switch `actionRemind`, on in live data). With 0 open tasks it has nothing to send. This matters for "one task system": the reminder engine already exists, it only needs the tasks.
9. **The reader has no "creator" kind** (meetings.js:119). Creator calls can only be "other". The call screen has four kinds, the reader has five different ones. One list should serve both.
10. **The Ask box on Client meeting offers "What did we promise {brand} last week?"** (index.html:6218). With no approved calls, no tasks and no decisions log, it has little to answer from. It becomes true only after recommendation A2 and the Decisions log.
11. **A purpose line that is no longer true.** Tasks purpose says tasks come "from approved calls" (index.html:3340). Live: 0 calls approved since Oct 20, so the stated source is dry.
12. **Ask due dates live in the body text only.** A Fireflies ask stores "Needed by 2026-11-03" inside the body sentence (meetings.js:429). `/api/requests` returns no due field; `/api/actions` works the date back out for the Waiting list. Any reminder for asks needs a real due field first.
13. **Fireflies is also reachable outside Locus.** This Claude workspace has a Fireflies connector (transcripts, summaries, search). So "what was said" can be read today, but only by a Claude session, not by the team in Locus. It supports recommendation A9: store the transcript in Locus.
14. **Hiring, vendor and sales calls already sit in History for the whole team** (confirmed live: interview and demo rows with summaries). Recommendation A3 stands; add "hide from History" for rows already read.
