# Every baked-in rule, nag and automatic behaviour in old Locus (round 14, 2026-11-25)

## The answer in six lines

1. Old Locus runs 72 automatic rules. 19 are real product (keep), 34 should become automation templates that start OFF for a new customer, 13 are personal to Mobius and must leave the product, 6 can be deleted. [Checked: VERIFIED, verdict column recounted: 19 + 34 + 13 + 6 = 72]
2. Your "minimum spend on every launched ad" is NOT in the code. Launching never sets a minimum. It was a habit done by hand (127 minimum changes in 30 days, almost all through Claude Code). Only the reminder to take it off is built, and it has one on/off switch. [Checked: VERIFIED for the code, `ah/launch.js` has no minimum anywhere. The 127 count is NOT VERIFIED today.]
3. Most of your personal rules are half adjustable: the numbers (7 days, 25% cap, Monday and Thursday launch days) are settings, but who gets tagged, which channel, and which people are on the list are written into the code with your team's names. One Black Friday rule in this file was out of date and is fixed below (rule 13).
4. 15 switches exist only in the database with no screen at all (daily check-in, the no-plan nudge, the 5am My work DM, call nudges, calendar pings). Nobody but an engineer can turn them off today. [Checked: VERIFIED, all 15 names searched: no save route, no mention in any screen file]
5. Slack is where almost all of it lands: in the last 30 days Locus posted 1,096 messages in the channels it reads. In your internal channels Locus posted 616 times and people posted 377 times. (Slack counts NOT VERIFIED today: no read-only count route.)
6. The pattern you described (if this happens, do this, land it here) already exists in three small pieces: Alerts, Scheduled questions, and Dashboard schedules. Those are the seed of the automations feature. Everything else is a fixed recipe that should be rebuilt on top of them.

## Fact check, 2026-11-25 (12 claims re-read against the code and live settings)

Result: 9 held, 3 corrected. The live "last 30 days" counts could not be re-counted.

| # | Claim | Result | Source read today |
|---|---|---|---|
| 1 | 72 rules: 19 keep, 34 template, 13 personal, 6 remove; six recipes cover all 34 | VERIFIED | Recounted from the tables in this file |
| 2 | Launching never sets a minimum spend; nothing reads the stored "min_spend" rule | VERIFIED | `ah/launch.js` (no minimum in the file; line 347 "every launch is born PAUSED"), search for `rules.min_spend` returns nothing |
| 3 | 15 switches have no screen | VERIFIED | Each of the 15 names has zero saves in `ah/` and `pw/` and zero mentions in the front end; the save route `ah/worker.js:10377-10436` does not take them |
| 4 | Live switch values (morning card on at 5am, minimum line on, task reminders on, today post off, bad day post off, buyer post on, AI read on, launch days Mon and Thu) | VERIFIED | Live `GET /api/settings` today |
| 5 | Buyer list daily post lands in "the buyer channel" | CORRECTED | Live `buyerChannel` is Cole's own Slack id (U06C37MDWD7), so it lands as a DM to Cole, not a channel |
| 6 | War Room ladder: raise 50% at 1.4x break-even, 25% at 1.2x | CORRECTED | That ladder was replaced on Nov 24. Live rule, `pw/season.js:507-518`: store sales over all ad spend against the brand's goal. At 1.5x the goal raise 50%, at the goal raise 25%, between break-even and goal hold, under break-even cut 25%. A weak last 6 hours holds a raise back. Goal table `pw/season.js:490-497` |
| 7 | Past buyers cap resets to 10% after any campaign budget change through Locus | VERIFIED | `ah/metawrite.js:1290-1302`. Detail: it matches any live ad set whose name CONTAINS "past buyers", upper or lower case, and splits the 10% between them |
| 8 | Budget jump over 50% needs a second yes; undo lasts 24 hours | VERIFIED | `ah/metawrite.js:42-43,361,610-619` |
| 9 | Finished ads are approved after 24 hours of silence, note "no notes from Cole in 24 hours"; no-plan nudge at 4 hours | VERIFIED | `ah/checkin.js:49-50,773-783` |
| 10 | A quiet open call is finished by Locus from noon, Cole's Slack id typed in | VERIFIED | `ah/callnudge.js:9,18,75-84`. The window is noon to 9pm Central, weekdays |
| 11 | Three timers, and the 5 minute one is in doubt | CORRECTED in one detail, doubt still open | This branch `account-health/worker/wrangler.toml:17` lists three. The main checkout's copy, line 15, lists two. Code note `ah/worker.js:8107` says the 5 minute one "has not fired since 2026-10-23". The config comment (lines 14-15) says only social posts run on it, but the code runs four jobs there (`ah/worker.js:7978-7988`). Which config is deployed: NOT VERIFIED |
| 12 | Hard-coded numbers: lead band $0.50 and $0.75; client AI caps $3 and $2 a day; delivery alarm 40% and $50; countdown 30, 23, 9, 4, 0 days; Black Friday hours 9am, 3pm, 9pm, Nov 23 to Dec 4, six Meta limits | VERIFIED | `pw/brand.js:100`, `ah/brandguard.js:127-130`, `ah/worker.js:7038-7039`, `pw/season.js:83,93`, `ah/standing.js:29-33` |

Added from the check: the AI morning read (rule 10) has a hard cap of $5 a day across all brands, `ah/buyerai.js:36`, and uses the Opus model, `ah/buyerai.js:33`. VERIFIED.

NOT VERIFIED today (the first pass read the database directly; no read-only count route was open to me): every "last 30 days" number in the tables, including 127 minimum changes, 4,523 changes logged, 297 AI reads, 1,096 Slack posts, 237 morning cards and 129 client dailies. Treat them as one reading, not two.

Totals per verdict: KEEP AS CORE 19, MAKE IT AN AUTOMATION TEMPLATE 34, PERSONAL TO MOBIUS 13, REMOVE 6. Total 72.

## How to read this file

- "Last 30 days" means Oct 26 to Nov 25, 2026, read by the first pass from the live Locus database. Not re-counted in the fact check.
- VERIFIED means I read the code line or the live table today. NOT VERIFIED is said where it applies.
- File names are short: `ah/` = `account-health/worker/src/`, `pw/` = `profit/worker/src/`.
- "No screen" means the switch is a row in the database that no page in Locus can change.
- "mobius-slack" does not exist as a folder in this repo. The Slack front door is `slack-router/` (213 lines). It only passes Slack button taps and events on to Locus and Pulse. It stores nothing and has no rules of its own. VERIFIED `slack-router/worker/src/worker.js:1-33`.
- The profit worker has no timer at all. Every timed job lives in the account-health worker. VERIFIED: no `[triggers]` in `profit/worker/wrangler.toml`, no `scheduled` handler in `pw/`.
- [Checked: CORRECTED] The first pass said no `PLAN.md` exists. It does, at `docs/locus-audit-2026-11-23/round12/PLAN.md`. Three rows here are already decided there and stay only so the count is whole: rule 67 (PLAN line 181, job errors to Slack stay off), rule 70 (PLAN line 124, Slack ids in code become settings), rule 72 (PLAN line 154, each customer connects its own Slack). Round 13 `ai-audit.md` already covers what the Slack index stores (rule 41) and the 24 hour undo (rule 15); this file only gives their verdicts.

## What runs the timers

Three timers, all in one worker. `ah/worker.js:7969-8144`, `account-health/worker/wrangler.toml:17`. [Checked: VERIFIED for this branch]

| Timer | What it runs |
|---|---|
| Every hour | About 45 jobs in a fixed order. Each one checks the Central hour and its own "done today" stamp, so most do nothing on most ticks. |
| Every 5 minutes | Platform status, social posts whose time has come, the AI buyer read, the production backlog. |
| 3:30am UTC nightly | The heavy data pulls, then the assistant's nightly checks and its memory pass. |

One open question on the 5 minute timer: this branch lists it, the main checkout's config lists only two timers, and a code note says it "has not fired since 2026-10-23" (`ah/worker.js:8107`). NOT VERIFIED which one is live. The hourly timer runs the social posts as a catch-up (`ah/worker.js:8107`); I did not confirm the other three jobs have one.

## The switches, and which ones you can actually reach

Live values. The rows from morningCard down to launchDays were re-read today from live `GET /api/settings` [Checked: VERIFIED]. The rest are the first pass's reading (NOT VERIFIED today).

| Switch | Value today | Where you change it |
|---|---|---|
| morningCard | on | Agency settings, Slack and sending |
| morningHour / briefHour | 5 (5am Central) | Agency settings, Slack and sending |
| minOffPost (minimum due off line) | on (default) | Agency settings, Slack and sending |
| actionRemind (task reminders) | on (default) | Agency settings, Slack and sending |
| todayPost | off | Agency settings, Slack and sending |
| movedPost (bad day post) | off | Agency settings, Slack and sending |
| buyerPost, buyerAI, buyerChannel, launchDays | on, on, Cole's own Slack id (a DM, not a channel), Mon and Thu | Buyer list page, its settings sheet |
| mondayReview | off | Agency settings, The Strategist |
| trybeAlerts, trybeDiscordAuto | on, on | Trybe page |
| smokeCheck | on (default) | Tools, Platform status |
| calendarClient | off | No screen |
| checkinPost, checkinPeople, checkinChannel | on, built-in list, built-in channel | No screen |
| callNudge | on (default) | No screen |
| myworkDm, myworkDmPeople | on, Noma and Ahsan (defaults) | No screen |
| calendarPost | on (default) | No screen |
| morningDm (global), actionHour, fyiRoundupHour | on, 7, 16 (defaults) | No screen |
| jobErrorsToSlack, mutedBrands, meetingPings, boardAuto | off, Golf Sock, default, on | No screen |

Proof: the settings route lists every switch a screen can save, `ah/worker.js:10377-10436`. The 15 "No screen" keys have a read in code and no write route anywhere (checked by search across `ah/` and `profit/`).

## The inventory

Columns: what triggers it, what it does, where it lands, whether it is fixed in code or a setting, who it was built for, how often it fired in the last 30 days, verdict.

### A. Media buying (25)

| # | Rule | Trigger | What it does | Lands | Fixed or setting | Built for | Last 30 days | Verdict |
|---|---|---|---|---|---|---|---|---|
| 1 | Minimum spend on every launched ad | Nothing. Not built. | Launch to Meta creates the ad paused and never sets a minimum. Three brands still store an unused "min_spend" number (Lucky 10, Bonk 10, VetriPaws 20). | Nowhere | Dead value in the brand's rules | Cole | 127 minimum changes, all typed by a person or by Claude Code | REMOVE (the dead value). The idea itself is template 2. |
| 2 | Minimum tracking and the 25% cap warning | Brand has "track minimums" on | Shows each test's minimum and warns when minimums add up to more than 25% of the campaign budget | Brand page test list, Monday post | Per brand setting (on for Lucky, Bonk, Dartee, VetriPaws). 25% and 7 days are editable. | Cole | Not logged | TEMPLATE |
| 3 | Daily "test minimum is due off" line | Every morning from 5am, each active brand, when a minimum is still on past 7 days or the test is judged | Posts a line with a "Take it off" button under the brand's morning card, tags the buyer. Nothing changes until someone taps. | Slack, brand internal channel | One global switch (has a screen). 7 days is per brand. Who gets tagged is code. | Cole | 17 brand-days posted, 19 Slack lines, last one Nov 8 | TEMPLATE |
| 4 | Monday test calls post | Monday 8am Central, brands with "Monday post" on | Posts winner, keep, pause for each running test with a "Do it" button | Slack, brand internal channel | Per brand switch (on for Lucky and Bonk only) | Cole, Ahsan | 7 | TEMPLATE |
| 5 | Ad call rules (wait, scale, cut, trim, refresh) | Any read of the calls list | Wait until 2x goal spent and 3 days. Scale at 3 results on goal. Cut at 3x with none, or 3x at 1.5x goal. Never cut the anchor in a working set. | Buyer list page | Per brand settings, Brand settings, Goals and ad rules. The defaults are in code. | Every buyer | Read daily | KEEP AS CORE |
| 6 | Test judging rules | Test has spent 3x goal cost or run 7 days | Winner at goal, keep up to the account's own average (refreshed on the 1st), loser at 0.6x goal ROAS, yellow zone 30% | Test library, Monday post | Per brand settings, defaults in code | Every strategist | Read daily | KEEP AS CORE |
| 7 | "Not spending" ad set | Ad set on 7+ days, under $20 in 7 days, no minimum | Adds a "Pause this ad set" row | Buyer list page | Fixed in code (7 days, $20) | Cole | Not logged | TEMPLATE |
| 8 | Launch days | Card is Ready with approved ads | A card becomes a to-do only on Monday and Thursday, or on its own launch date | Buyer list page | Setting on the Buyer list page | Cole | Daily | TEMPLATE |
| 9 | Buyer list daily post | Once a day at the morning hour | One Slack post of every call across every brand | Slack. Today that is a DM to Cole, because the saved "channel" is his own Slack id. [Checked: CORRECTED] | Switch and channel on the Buyer list page | Cole (acting buyer) | About one a day (29 days stamped) | TEMPLATE |
| 10 | AI morning read | Every morning, an hour before the post, each active brand | One Opus call per brand reads the rule rows and the numbers, agrees or disagrees, adds calls the rules miss | Buyer list rows marked "from the morning read" | Switch on the Buyer list page | Cole | 297 reads stored (about 10 brands a day). This is the single largest standing AI spend that nobody asks for by hand. Hard cap $5 a day in code. | TEMPLATE |
| 11 | Today's calls Slack post | 8am, each brand with calls | Old per-brand calls post | Slack | Switch, currently OFF, replaced by 9 | Cole | 0 | REMOVE |
| 12 | Black Friday check-in DM | 9am, 3pm, 9pm Central, Nov 23 to Dec 4 | Reads weekend sales against goal, suggests raise, hold or cut. Changes nothing until Approve is tapped. | Slack DM to Cole, War Room page | Dates, hours, the brand list and each brand's Meta spend limit are typed into the code | Cole | 17 check-ins built, 10 DMs sent | PERSONAL TO MOBIUS |
| 13 | War Room ladder and goal table | The check-in above | [Checked: CORRECTED] Since Nov 24: store sales over all ad spend against the brand's goal. Raise 50% at 1.5x the goal, raise 25% at the goal, hold between break-even and goal, cut 25% under break-even. Six brands' weekend goals and break-even numbers, plus Ice & Gold as watch only. | War Room page | Fixed in code, by brand name | Cole | Same as 12 | PERSONAL TO MOBIUS |
| 14 | Past buyers cap follows the budget | Any campaign budget change made through Locus | Resets every live "Past buyers" ad set to 10% of the new budget | Meta, Change Log | Fixed in code (10%), keyed on any ad set whose NAME contains "past buyers" [Checked: VERIFIED] | Cole's BFCM structure | Rode on 98 budget changes | PERSONAL TO MOBIUS |
| 15 | Safety rails on every ad change | Any write from Locus | Fresh read before the write, refuses if it moved, budget jump over 50% needs a second yes, 24 hour undo, every launched ad is born paused, a log line with who did it [Checked: VERIFIED] | Change Log | Fixed in code | Everyone | 4,523 changes logged, 3,065 by Claude Code as Cole | KEEP AS CORE |
| 16 | Drop or sale ends, ads go off | End date passes, or stock hits 0 | Pauses every ad carrying the drop's tag and locks it so it is never suggested back on | Meta, Change Log | Per drop, set on the Drops page | Cole | 0. No drop has ever been entered. | TEMPLATE |
| 17 | Delivery alarm | Hourly, each brand on its own clock | Yesterday's or today's spend at 40% or less of normal posts a warning | Slack, brand channel | 40% and $50 floor fixed in code. Mute list has no screen. | Every buyer | Not logged separately | KEEP AS CORE |
| 18 | Nightly checks, urgent ones to Slack | 3:30am UTC | Checks ROAS under goal three days running, fatigue, pacing, broken connections, failed syncs. Posts up to 3 urgent ones. | Slack, the Strategist channel, and a findings list | Thresholds fixed in code | Cole | 100 findings seen (73 ROAS, 12 fatigue, 11 connections, 3 sync, 1 pacing). 65 "blended ROAS under goal" posts. | TEMPLATE |
| 19 | Monday briefing | Monday nightly run | One AI-written briefing of the week | Slack, the Strategist channel | Fixed in code | Cole | 4 or 5 (weekly) NOT VERIFIED by count | TEMPLATE |
| 20 | Alerts you write yourself | The rule's hour, or hourly 9am to 9pm | "Tell me if MER is below 1.5 over 7 days." Fires at most once a day. | Slack channel or a DM | Fully a setting: Reports, Dashboards, Alerts | Anyone | 1 rule exists (yours). It fired in the window. | KEEP AS CORE |
| 21 | Scheduled questions and tasks | Daily, weekdays, Monday or the 1st, at an hour | Asks the assistant a saved question and posts the answer. Capped at 10 a day. | Slack channel | Fully a setting | Anyone | 0. None has ever been saved. | KEEP AS CORE |
| 22 | Dashboard on a schedule | The dashboard's schedule | Posts a saved dashboard | Slack channel | Fully a setting | Anyone | 0. Two dashboards exist, neither scheduled. | KEEP AS CORE |
| 23 | "Bad day yesterday" post | 8am to 1pm, a brand 25% and 1.5 deviations off its normal weekday | Posts the bad day and why | Slack | Switch, currently OFF | Cole | 0 | REMOVE (the Slack post; the page stays) |
| 24 | Monday account review | Monday, two hours after the morning hour | The assistant reviews each brand and posts up to 4 Apply cards. $3 to $8 a Monday. | Slack, brand internal channel | Switch, currently OFF | Cole | 0. Never run. | TEMPLATE |
| 25 | Lead cost band | Any leads campaign | Under $0.50 a lead is "scale hard", up to $0.75 is on goal [Checked: VERIFIED] | Buyer list | Fixed in code as "the agency's band" | Cole | Not logged | PERSONAL TO MOBIUS |

Proof for A: 1 `ah/launch.js:11,348` (never sets one), no code reads `rules.min_spend` (search), live rules rows read today. 2 `ah/asana-brand.js:737,917-921`, `profit/brand.js:1111-1134`. 3 `ah/minoff.js:1-20,64-76`. 4 `ah/asana-brand.js:1058-1072`. 5 `pw/brand.js:87-95`, `pw/hub.js:297,595`. 6 `ah/asana-brand.js:736-755`. 7 `ah/buyerlist.js:227-244`. 8 `ah/buyerlist.js:13-16,53`. 9 and 10 `ah/buyerlist.js:1-5`, `ah/buyerai.js:41-47`. 11 `ah/todaypost.js:13`. 12 `ah/standing.js:1-33` [Checked: VERIFIED]. 13 `pw/season.js:490-497` (goals), `pw/season.js:507-518` (ladder). 14 `ah/metawrite.js:1290-1302`. 15 `ah/metawrite.js:42-43,361,610-619`, `ah/launch.js:347`. 16 `ah/drops.js:1-23`, `p_drop` is empty. 17 `ah/worker.js:7038-7122,4023-4026` [Checked: VERIFIED, 40% and $50 at lines 7038-7039]. 18 and 19 `ah/worker.js:7588-7602`, `ah/strategist.js:872`. 20 `ah/alerts.js:294`, `p_alert`. 21 `ah/askschedule.js:183`, `p_ask_schedule` empty. 22 `ah/worker.js:1398`, `p_dashboard`. 23 `ah/moved.js:1-28`. 24 `ah/review.js:117,162`. 25 `pw/brand.js:99-100`.

### B. Team rituals (16)

| # | Rule | Trigger | What it does | Lands | Fixed or setting | Built for | Last 30 days | Verdict |
|---|---|---|---|---|---|---|---|---|
| 26 | Daily check-in post (the daily plan) | Weekdays at the morning hour | Posts one board with buttons: Post my plan, Post what I did, Post my week, I'm out. Each answer goes in the thread. | Slack #daily-checkin | Switch, channel and people list all have NO screen. The four people and their roles are typed into the code. | Cole ("I feel out of the loop") | 22 days posted | TEMPLATE |
| 27 | No-plan nudge | 4 hours after the morning hour | DMs anyone who has not posted a plan and is not out | Slack DM to the person | Fixed (4 hours). No way to choose "tell the owner only when one is missing". | Cole | Ran on 21 days | TEMPLATE |
| 28 | Monday "post your week" DM | Monday morning | DMs the week button to people who are not in the channel (Google and Amazon people) | Slack DM | People typed into code | Cole | 2 | TEMPLATE |
| 29 | Finished ads review post, approved after 24 hours of silence | A card moves to Review | Posts the ads with Approve all and Ask for changes. With no answer in 24 hours it APPROVES them, with the note "no notes from Cole in 24 hours". [Checked: VERIFIED] | Slack, brand internal channel | Fixed (24 hours, and your name in the note) | Cole | NOT VERIFIED (no log table) | TEMPLATE |
| 30 | Monday plans missing | Monday 7am | Names the brands with a weekly report but no strategist plan, tags the strategists | Slack #daily-checkin | Switch has no screen | Cole | 1 that I can see (Nov 23) | TEMPLATE |
| 31 | Open call DM, and auto-finish at noon | Weekdays noon to 9pm Central, a call typed on and left quiet for an hour [Checked: VERIFIED] | Finishes the call for you (tasks, requests and report lines get made), or DMs you to press Finish | Slack DM to Cole | Your Slack id is typed into the code | Cole | 6 stamps | PERSONAL TO MOBIUS |
| 32 | My work at 5am | Weekdays 5am | DMs each person their list for the day | Slack DM | Switch and people list have no screen. Default people: Noma and Ahsan. | Noma and Ahsan asked for it | 20 DMs since Nov 11 | TEMPLATE |
| 33 | The morning line | From the morning hour, once a day | One sentence per brand: what it kept yesterday | Slack DM, and the same line on Home | Each person switches it on in Settings, Your profile. The global switch has no screen. | Anyone | NOT VERIFIED (one stamp, overwritten daily) | KEEP AS CORE |
| 34 | Morning card per brand | 5am Central, each active brand | One card: yesterday's numbers and up to 5 things a named person must do today | Slack, brand internal channel | Switch and hour have a screen | Cole | 237 cards | TEMPLATE |
| 35 | Task due reminder | 7am to noon, the day a task is due and every day it is overdue | One line per owner with Done buttons | Slack, brand internal channel | Switch has a screen, the hour does not | Team | 3 tasks reminded. Almost unused. | TEMPLATE |
| 36 | End of day FYI roundup | 4pm Central | One post per brand of things nobody has to act on | Slack | Hour has no screen | Cole | 10 lines posted in total, ever | REMOVE |
| 37 | The "lane" message format and who gets tagged | Every team message | MEDIA BUYING, CREATIVE, CREATORS, CLIENT, EMAIL, OPS. Anything with no owner tags Cole. | Slack | Fixed in code, your Slack id in the file | Cole | 61 lane asks seen | PERSONAL TO MOBIUS |
| 38 | Your calendar blocks | Hourly and once a day | Puts each of your tasks into your Google Calendar blocks, rolls unfinished ones forward, marks a task done when you delete the event | Your three Google calendars | Calendar ids and block names typed into the code | Cole only | 9 tasks finished through the calendar | PERSONAL TO MOBIUS |
| 39 | Meeting notes | A Fireflies recording finishes, plus an hourly catch-up | AI pulls decisions and action items per brand. Nothing is written until someone presses Confirm. | Work, Calls page, then one Slack note per brand | Fixed. About 5 cents an hour of call. | Cole | All time: 81 calls read, 14 confirmed, 53 skipped | TEMPLATE |
| 40 | The assistant's memory pass | Nightly | AI reads each brand's day of Slack and keeps or corrects facts | Its memory | Fixed | The assistant | Nightly | TEMPLATE |
| 41 | The Slack index | Every message in a brand's internal AND client channel, plus an hourly walk back a year | Stores every message forever so the assistant can search it | Database | Fixed. No off switch. | The assistant | 1,948 messages from people stored (1,571 from client channels) | TEMPLATE |

Proof for B: 26 to 29 `ah/checkin.js:1-22,49-50,73-85,738-786`. 30 and 31 `ah/callnudge.js:1-12,75-84`. 32 `ah/mywork.js:32-35,237`. 33 `ah/morning.js:1-11`. 34 `ah/morningcard.js:1-32`. 35 `ah/actions.js:29-33`, `p_action.reminded_on`. 36 and 37 `ah/lane.js:1-33`, `slack_fyi`. 38 `ah/blocks.js:1-27`. 39 `ah/meetings.js:1-23`, `p_meeting`. 40 `ah/worker.js:7949`. 41 `ah/worker.js:7616-7619`, `slack_msg`.

### C. Client facing (11)

| # | Rule | Trigger | What it does | Lands | Fixed or setting | Built for | Last 30 days | Verdict |
|---|---|---|---|---|---|---|---|---|
| 42 | Client daily update | Hourly from 5am Central, brands with auto-post on | Builds yesterday's numbers by fixed rules (no AI writes a line) and posts them | Slack, the client's channel, under Cole's own name | Per brand switch (7 of 12 active brands on), hour is a setting | Clients | 129 sent, 35 skipped, 25 marked handled, 21 left as drafts | KEEP AS CORE |
| 43 | Weekly and monthly report drafts | Monday and the 1st | Freezes the numbers, drafts the report, waits for a person to send | Internal drafts channel, Reports page | Per brand opt-outs | Clients | 36 weekly: 27 sent, 5 handled, 4 drafts | KEEP AS CORE |
| 44 | 11am fallback send | Report day, 11am, brand with "review first" off | Sends the report to the client as it stands, with no person pressing Send | Client channel | Per brand flag | Cole | 0. All 12 active brands have review first on, so it cannot fire today. | TEMPLATE |
| 45 | Unsent at noon | Noon Central | One line tagging Cole with a Send card for every daily or report still unsent | Slack drafts channel | Fixed (noon, tags Cole) | Cole. This is your "only tell me when one is missing" idea, already built once. | NOT VERIFIED (one stamp) | TEMPLATE |
| 46 | Calendar reminders to the team | A client changes a date; the day before; a week out; Mondays for a sale with no end | Posts the change or what is still open | Slack, brand internal channel | Switch has no screen | Team | NOT VERIFIED | TEMPLATE |
| 47 | Calendar posts to the client | Monday and the day before a date | "This week and next" and "Tomorrow: X goes live" | Client channel | Switch, OFF, no screen | Clients | 0 | TEMPLATE |
| 48 | Client did something | A client asks, decides, replies, or comments on a card | One line to the team with an Open button | Slack, brand internal channel | Fixed | Team | At least 32 comment pings and 30 CLIENT asks | KEEP AS CORE |
| 49 | New client chasers | Hourly | Tells the strategist when the onboarding form arrives. After 3 days unpaid or unsigned, or 5 days with no form, asks Cole to press a reminder button. | Slack, internal channel | Fixed (3 and 5 days) | Cole | NOT VERIFIED | TEMPLATE |
| 50 | Welcome post when the client joins, and everything "sent as Cole" | The client joins their Slack channel | Posts and pins a welcome under your own Slack name. Reminders go from your Gmail. The invoice re-send goes through your Stripe. | Client channel, client inbox | Your personal Slack token, Gmail and Stripe are the plumbing | Cole | NOT VERIFIED | PERSONAL TO MOBIUS |
| 51 | Platform status | Every 5 minutes | Watches Meta, Google, Shopify and others for outages, posts a card with "Send to all clients" | Slack #outages (channel id typed into code), Tools page | Fixed | Everyone | 12 alerts stored | KEEP AS CORE |
| 52 | Client AI daily caps | Any client use of AI | $3 a day of image and copy, $2 a day of assistant, per client login [Checked: VERIFIED] | Refused with a plain message | Fixed in code | Mobius's wallet | 7 client-days used the assistant | KEEP AS CORE (it becomes the tier limit) |

Proof for C: 42 `ah/worker.js:3560`, `ah/clientpost.js:1-23`, `briefs` table, `brand_accounts` flags. 43 `ah/worker.js:5209`, `reports` table. 44 `ah/worker.js:5275-5282`. 45 `ah/worker.js:6968-6980`. 46 and 47 `ah/calendar.js:483`, account-health CLAUDE.md calendar section. 48 `ah/requests.js`, `ah/prodwork.js:926`. 49 and 50 `ah/newclient.js:940-960,1024-1040,1159-1175`. 51 `ah/pulse.js:1-13,34`. 52 `ah/brandguard.js:127-130`, `clientAsk:` stamps.

### D. Creators and social (7)

| # | Rule | Trigger | What it does | Lands | Fixed or setting | Built for | Last 30 days | Verdict |
|---|---|---|---|---|---|---|---|---|
| 53 | Trybe daily asks | Once a day from 4am | Approved videos not launched after 3 days, videos waiting 2 days for review, creators waiting in Discord, Monday's rebook list | Slack, brand internal channel | Switch on the Trybe page. 3 days and 14 days fixed. | Cole, strategists | At least 65 CREATORS lines | TEMPLATE |
| 54 | Discord daily welcome | 5pm Central, each brand with a server | One post welcoming everyone who joined that day | The brand's Discord #welcome | Fixed hour | Creators | Checked on 60 brand-days | TEMPLATE |
| 55 | Discord Monday and Friday posts | Monday and Friday | "This week" and "Winners" posts as the brand's mascot | The brand's Discord | Switch on the Trybe page | Creators | 35 posts | TEMPLATE |
| 56 | Creator graduate suggestions | Once a day from 6am, brands set to suggest | Suggests graduate, keep, demote, pause, load, replace, raise. Never writes. | A list read in your review | Per brand settings (start budget 15, max 8 live, 7 grace days) | Cole | Running for 3 brands | TEMPLATE |
| 57 | VIP sales bar per brand | When a creator's sales pass the bar | Marks them VIP | Trybe page, Discord role | Dollar amounts typed into code by brand name, with an override setting | Cole | Not logged | PERSONAL TO MOBIUS |
| 58 | Scheduled social posts and their results | Every 5 minutes, and daily for views and likes | Sends posts whose time has come, pulls results | The social platforms | The schedule is the user's own | Anyone | Runs daily | KEEP AS CORE |
| 59 | "N of T posts planned this week" | Monday 8am brand time, only when short | One nudge | Slack, brand internal channel | Target is a setting | Lucky's social | 3, Lucky only | TEMPLATE |

Proof for D: 53 `ah/trybe.js:28,915-945`. 54 `ah/trybe.js:727,827-840`. 55 `ah/trybe.js:871-877`. 56 `ah/creatorengine.js:1-34`. 57 `ah/trybe.js:1152,1284`. 58 `ah/socialpost.js:482,545`. 59 `ah/socialpost.js:781-790`.

### E. Production (5)

| # | Rule | Trigger | What it does | Lands | Fixed or setting | Built for | Last 30 days | Verdict |
|---|---|---|---|---|---|---|---|---|
| 60 | The board runs itself | Hourly | Once ads are in Meta the card moves to Scheduled, Live (spent in 3 days), then Off (paused 7 full days) | Production board | 3 days and 7 days fixed. On/off has no screen. | Everyone | Hourly | KEEP AS CORE |
| 61 | The Asana mirror | Hourly, and when Asana changes | Copies Asana briefs into the Locus layout (one small AI call), pulls Frame files onto cards, tags angles with AI, writes the result back to Asana as a comment, completes the Asana task at Off | Asana and the board | Fixed, tied to Mobius's Asana section names | Mobius's team, who still work in Asana | Hourly | TEMPLATE |
| 62 | Auto-numbering and the ad name pattern | A new brief, a launch | Next brief number. Ad named "415 B, Still". Refuses a name that does not start with the test number. | Board, Meta | Pattern fixed in code | Mobius's naming habit | 1,069 launches | KEEP AS CORE (make the pattern a setting) |
| 63 | Learning filed when a test is judged | A test gets a verdict | Copies the verdict and one line of learning onto the angle | Brand library | Fixed | Strategists | Not logged | KEEP AS CORE |
| 64 | AI tags on every creative and photo | Hourly | Tags format, hook, person, product, text on the image, offer. About 0.15 cents each. | Creative library | Fixed | Everyone | Hourly | KEEP AS CORE |

Proof for E: 60 `ah/boardauto.js:1-18`. 61 `ah/boardauto.js:20-25`, `ah/asana-brand.js:1330`. 62 `ah/launch.js` naming (account-health CLAUDE.md "Launch to Meta"), `ah/ideas.js:1741`, `p_launch`. 63 same section. 64 `ah/creative.js:109-160`.

### F. Plumbing and things typed into the code (8)

| # | Rule | Trigger | What it does | Lands | Fixed or setting | Built for | Last 30 days | Verdict |
|---|---|---|---|---|---|---|---|---|
| 65 | Data pulls | Hourly and nightly | Meta, Triple Whale, orders, attribution, new ad accounts, goal tidy-up, monthly account average | Database | Fixed | Everyone | Always | KEEP AS CORE |
| 66 | "Is Locus itself working" check | 6am Central | Reads every page's data for every brand, posts failures | Slack, Strategist channel | Switches on Tools, Platform status | Us, as the maker | Daily | PERSONAL TO MOBIUS (our own monitoring, not a customer feature) |
| 67 | Job error line to Slack | Any tick with an error | One line | Slack | Switch, OFF, no screen | Cole | 0 | REMOVE |
| 68 | One-time upgrade passes | Every hour | Four old data fixes that already ran, checked again each hour | Nowhere | Fixed | History | 0 real work | REMOVE |
| 69 | Meta partner auto-connect | Hourly | Finds ad accounts a client shared with Mobius's Business ID and assigns the Mobius team | Meta | Mobius's Business ID in code | Mobius | Not logged | PERSONAL TO MOBIUS |
| 70 | Names typed into the code | Everywhere | The paused brand list by name, the muted brand, the team roster, which strategist has which brand, default owners (Cole, Ahsan, Nick), who may approve ideas, your Slack id, "cole@" as the fallback owner | Everything above | Fixed in code | Mobius | Always | PERSONAL TO MOBIUS |
| 71 | Season countdown checklist | A season phase has a start date | Offer locked 30 days out, briefs 23, ads built 9, loaded 4, live 0, plus the Black Friday extras | Calendar, This week | Day counts and default owners fixed in code | Cole | Not logged | TEMPLATE |
| 72 | The Slack router | Any Slack tap or event | Passes it to Locus or Pulse | Nowhere | One Slack app, Mobius's | Mobius | Always | PERSONAL TO MOBIUS (a sold product connects each customer's own Slack instead) |

Proof for F: 65 `ah/worker.js:7857-7950,8132`. 66 `ah/smoke.js:413,474`. 67 `ah/worker.js:3510-3530`. 68 `ah/worker.js:8013-8018`. 69 `ah/worker.js:8082`. 70 `ah/moved.js:36`, `ah/worker.js:4026`, `ah/actions.js:73`, `ah/mywork.js:48`, `pw/season.js:93`, `ah/ideas.js:101`, `ah/lane.js:31`, `ah/worker.js:8718`. 71 `pw/season.js:81-93` [Checked: VERIFIED]. 72 `slack-router/worker/src/worker.js:1-33`.

## Not counted, on purpose

- Anything that answers a person: the assistant replying to a Slack tag or DM, the ideas bot (used twice in 30 days), Apply cards, buttons. The assistant ran 158 times in the window (97 from Slack, 61 from the app).
- Screens that only show a number.
- The cost and model settings of the assistant, which round 13 `ai-audit.md` already covers.
- Stripe and billing wiring, which round 13 `billing.md` covers. I saw three Stripe rows in settings and did not read their values.

## What this says about your four worries

**"I don't know if they are hard coded or adjustable."** Three groups:
- Adjustable on a screen: 14 switches and every per-brand number (goal, 7 days, 25% cap, launch days).
- Adjustable only by an engineer: the 15 no-screen switches. The daily plan, the no-plan nudge and the 5am DM are all in this group.
- Not adjustable: who gets tagged, which channel, the 4 hour and 24 hour waits, the people lists, the brand tables in the Black Friday tools.

**"Locus became something used entirely through Slack."** Of the 72 rules, 38 land in Slack first (two more land in Discord). Only 3 (the morning line, alerts, scheduled questions) let the person choose where it lands, and even those only choose between Slack places. No rule can land on a Home task list or a morning read instead of Slack.

**"It must be completely customisable."** The 34 templates reduce to six recipes. Each one is "when X, if Y, do Z, land it at W":
1. A regular ask or post to a person or group: rules 9, 26, 28, 32, 34, 54, 55 (7 templates).
2. Something is overdue or missing: rules 3, 27, 29, 30, 35, 45, 49, 53, 59 (9).
3. A number crossed a line: rules 2, 4, 7, 18 (4).
4. A date arrived: rules 8, 16, 44, 46, 47, 71 (6).
5. Something arrived from outside: rules 39, 41, 61 (3).
6. A scheduled AI read: rules 10, 19, 24, 40, 56 (5).

That is all 34. The ones that spend AI money on every run with nobody asking are 10, 19, 24, 39, 40 and 61. Those are the ones a tier should meter.

**"An AI checker that looks at a creative when it hits review."** Nothing like it exists. The closest pieces are rule 64 (AI already looks at every creative's image and copy for a fraction of a cent) and rule 29 (a card arriving in Review already triggers a post). The checker is rule 29's trigger with rule 64's reader and a list of things you always catch. One warning from the inventory: rule 29 approves ads by itself after 24 hours of silence. A checker should never sit behind an auto-approve.

## Surprises worth your attention

1. Rule 29: ads are approved automatically when nobody answers for 24 hours, and the note names you. I could not count how often.
2. Rule 31: a call left open is finished for you at noon and its tasks, requests and client report lines get created.
3. Rule 14: any budget change quietly changes a second thing (the Past buyers cap), matched by ad set name.
4. Rule 41: every message in every client channel is stored forever. A sold product needs consent and an off switch for this.
5. Rule 10: about 10 Opus reads every morning whether or not anyone opens the Buyer list (capped at $5 a day).
6. Rule 44: one flag per brand would let reports reach clients with no human. It is off for every brand today.
7. Rules 16, 21, 22, 24: built, and never used once.

## Decisions only you can make (yes or no)

1. Should "Automations" ship with ALL 34 templates off for a new customer, the morning card included?
2. Should a new customer get the client daily update (rule 42) on by default, or only after they pick where it lands?
3. Should every automation have to offer at least three landing places (Home task list, morning read, Slack), so Slack is never the only choice?
4. Should the daily plan (rules 26 and 27) be rebuilt so the owner picks "tell me when each plan is sent" or "tell me only when one is missing"?
5. Should rule 29's "approved after 24 hours of silence" be removed outright rather than made a template?
6. Should rule 31's "Locus finishes your call at noon" stay for Mobius only?
7. Should the AI morning read (rule 10) move to the top paid tier, since it is the largest standing AI spend?
8. Should the Slack index (rule 41) stop storing client-channel messages unless the customer says yes?
9. Should the Asana mirror (rule 61) be offered to customers at all, or stay a Mobius-only bridge until the team leaves Asana?
10. Should the Black Friday check-in and ladder (rules 12 and 13) be rebuilt next year as a general "sale check-in" template, yes or no?
11. May the 6 REMOVE items be deleted from the old app now, before the rebuild?
12. Should the ad naming pattern (rule 62) become a per-customer setting?

## What I could not verify

- Whether the 5 minute timer is live. The two config copies disagree and a code note says it stopped firing on Oct 23.
- Every "last 30 days" count. The fact check could not re-count them.
- How many times rule 29 auto-approved ads, rule 45 posted the noon card, rule 46 posted calendar reminders, rule 49 sent chasers, rule 50 posted a welcome, and how many morning line DMs went out. None of them keeps a dated log.
- The exact count of Monday briefings (rule 19).
- The names of the settings screens come from code comments and the routes behind them. I did not open the screens in a browser.
- Slack counts cover only the channels Locus indexes (brand internal, brand client, the Strategist channel). DMs are never indexed, so every DM count comes from stamps in the settings table, not from Slack.
- "Stamps" count the days a job ran, not always the messages it sent. Rules 27 and 54 write a stamp even on a day they had nobody to message.
- I did not read `desk.js`, `buyer.js`, `standingimg.js` line by line. `season.js`, `standing.js`, `buyerlist.js` and `metawrite.js` were read where cited. No file was edited.
