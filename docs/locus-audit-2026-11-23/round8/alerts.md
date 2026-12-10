# Round 8: every automated message Locus sends

Audit date 2026-11-24. Read only: nothing in Locus, Slack or the code was changed.
Code paths are relative to `account-health/worker/src/` unless stated. "Sampled" = read live from Slack with the Locus Slack reader for Nov 17 to Nov 24.

## The answer

1. **Cole is right. Most of it is not needed.** Of about 20 Locus posts a day in the internal channels, I found one client reaction and zero human replies to an alert in the channels I read for the full week. The team does use one thing: the #daily-checkin thread (4 to 6 plans a day).
2. **The Nov 20 noise cut (PR #292) fixed two channels and missed the rest.** #daily-briefs went from 7 posts a day to 1. #locus-alerts went from 5 to 8 a day to about 1. The brand internal channels did not change: each still gets 2 to 4 Locus posts a day.
3. **The worst offender still running is "spending well below normal".** It fired 12 times in the 4 channels sampled, the same brand day after day (Grunk Nov 17, 18, 19, 20, 22; Lucky Nov 21, 22, 23), every one tagging Cole, none answered. These were planned cuts after Early Black Friday. It is a false alarm that repeats, which is exactly the rule PR #292 set out to stop.
4. **The client daily already is "yesterday against the plan". It needs a tidy, not a rebuild.** The real problem this week was that it did not go out Nov 21 to 23 (every brand had been flipped to review first).
5. **What I would do:** one morning message per person, one client daily, the War Room in sale weeks, outages. Everything else becomes a row in a Locus notification centre. That takes the internal channels from about 20 Locus posts a day to about 4 DMs a day in total, and gives the channels back to people.

## What is wrong, in plain words

- **Messages go to channels, not to people.** A card in #dartee-internal tags Cole, Ahsan, William and Noma in one block. Nobody owns it, so nobody answers it. Verified: sampled cards have 0 human replies in #dartee-internal and #grunk-internal for the week (the thread replies on them are Locus's own).
- **The same line repeats every day.** "Chase the client: New B-Roll based on Jett's winning video" ran in the Dartee card every day from 15 days to 22 days late (Nov 17 to 24, sampled). "Chase the client: Revise the racing hoodie" ran daily on Grunk for 8 days. The Nov 20 rule (due day, +1, +3, +7, then silent) is not applied to these client-owes lines.
- **Leak lines carry numbers nobody believes.** "Fix a new leak: No live welcome flow ($236.1K a month, est.)" on Lucky, assigned to "Nick" with no tag (sampled, #lucky-ads Nov 22). A number that size on a card every morning teaches people to skip the card.
- **Two cards per brand at 5am.** The morning card, then a separate CREATORS card one minute later (sampled daily in #dartee-internal and #grunk-internal). Same person tagged on both.
- **Things that are status, not asks, still post.** "FYI: 1 thing from today" at 4pm. "Radhesh's week for Dartee". Outage flapping: 5 posts in 55 minutes on Nov 23 in #outages.
- **One post was wrong.** The "Monday briefing" on Sun Nov 22, 9:34pm said "No Triple Whale sales or spend numbers came through for any brand this period". The client dailies that same week carry Triple Whale numbers for 6 brands. Verified by sample. That post should not exist until it is right.
- **The Locus check tags Cole for things only a developer can fix.** "HTTP 502: Google sign-in failed: internal_failure. Check the domain-wide delegation client ID" posted Nov 20 and again Nov 21 (sampled). The once-a-week rule did not hold across those two days (the Nov 20 post may be from before the deploy: not verified).

## The full list

Count = Locus posts I could see for Nov 17 to Nov 24. "Acted" = a human reply or a visible action in the sample. The Slack reader does not return emoji reactions, so reactions are **not verified** anywhere below.

### A. Goes to clients

| # | Message | Trigger and time | Who and where | Real text (sampled) | Last 7 days | Acted? | Verdict |
|---|---|---|---|---|---|---|---|
| A1 | Client daily update | Hourly tick, at or after the brief hour, once per brand per day. `worker.js:3560` dailyBriefs, `:3242` sendBrief. Posts as Locus; held when the brand is review first | Client channel (`brief_channel`), short post plus the full brief as a thread reply | "*Bonk Golf · Daily update* *Yesterday, Thursday Nov 19* • Sales: *$2,869* (plan $1,652, on plan) • Ad spend: *$478* • MER: *6.00x* • aMER (new customers): *5.56x* ... *November so far* (19 of 30 days) • Sales: *$32.8K* of $31.4K planned" | 5 each in #dartee and #bonk (Nov 17, 18, 19, 20, 24). None Nov 21 to 23 | Yes. Bonk's owner replied 16 minutes after the Nov 20 post: "This is what Im talking about! Lets go!" | **KEEP. This is the one client message.** Fix below |
| A2 | Client weekly report | Monday, 2 hours after the brief hour, drafted then sent. `worker.js:5209` reportsPass, `:5279` fallback, `:5179` sendReport | Client channel | "*Dartee Golf · Weekly report, Nov 16 to 22* _A quieter week: sales down 53% on 25% less ad spend._ ... • Contribution margin: *-$1,298* ... • Changes we made to your ads: *449*" | 1 each in #dartee and #bonk (Nov 23) | No reply seen | **MERGE.** Monday's daily carries a "Last week" block and the link to the full report. Take contribution margin and the raw count of changes out of the Slack text (a negative margin and "449 changes" raise questions with no answer beside them) |
| A3 | Monthly report | The 1st, same engine | Client channel | Not sampled (none due) | 0 | n/a | **MERGE** the same way: the 1st's daily carries "Last month" and the link |
| A4 | Calendar client posts ("This week and next", "Tomorrow: X goes live") | `calendar.js:560`, `:591`. Code comment at `:548` says `settings.calendarClient` is dead and the dates now ride inside the weekly | Client channel | Seen inside the weekly: "*This week* • Early access goes live Tue Nov 24" | 0 as its own post | n/a | **Already merged. Leave it** |
| A5 | Outage notice to all clients | Only when Cole taps "Send to all clients" on the #outages card. `pulse.js:155` | Every active client channel | Not sent this week | 0 | n/a | **KEEP** (manual, rare) |
| A6 | War Room client update (Morning, Midday, End of Day) | Sale weeks only. Drafted to Cole, he taps Send; posts as Cole. `standing.js`, `standingdm.js`. Design per the war-room-standing note | Client channel | Not live until Nov 26 | 0 | n/a | **KEEP for sale weeks, and it replaces A1 on those days** so a client never gets both |
| A7 | Budget change message ("Send to brand" / "Don't send") | After any campaign budget change through Locus, a DM to Cole with a client draft (war-room-standing note; **not verified** in this worktree's code) | DM to Cole, then client channel | Not seen in the DM I could read | 0 seen | n/a | **MERGE** into the next client daily's "What we did" line. One client message a day, not one per change |
| A8 | Client login invite email | When Cole invites. `clients.js:343`, `mail.js:39` (Cole's Gmail) | Client email | n/a | n/a | n/a | **KEEP** (manual) |

### B. Goes to Cole and the team

| # | Message | Trigger and time | Who and where | Real text (sampled) | Last 7 days | Acted? | Verdict |
|---|---|---|---|---|---|---|---|
| B1 | Morning card | 5am Central, one per brand. `morningcard.js:430`; switch `morningCard` is on, `morningHour` 5 (live settings) | Each brand's internal channel | "CREATIVE · Dartee Golf: Move on 372 Built for Movement (30 days late) (and 2 more) ... @Ahsan Abidi • Chase the client: New B-Roll ... · 16 days ... Yesterday kept $-980 on $520 of sales (plan $1,860) · ads at 229%" | 8 in #dartee-internal, 8 in #grunk-internal. About 10 brands a day | No human reply on any card in those two channels. One Yak card (Nov 24) has 16 replies, not opened: **not verified** who | **MERGE into the per-person morning message (target 1).** The content is right, the address is wrong |
| B2 | CREATORS card (Trybe: review, launch, rebook) | 5am, right after B1. `trybe.js:933`, lines at `:925`, `:927` | Brand internal channel | "CREATORS · Dartee Golf: Review 27 Trybe videos waiting 2 days or more @Ahsan Abidi" | 8 in #dartee-internal, 5 in #grunk-internal | No reply. The count went 12, 27, 13, 25, 34, 35, 1 over the week, so someone does clear them, on their own clock | **MERGE** into Ahsan's morning message as one line |
| B3 | Spending well below normal | Hourly delivery check, afternoon. `worker.js:7116`, text at `:7177` | Brand internal channel, tags Cole | "Check why Grunk Dolfer is spending well below normal _(has spent $153.46 so far today against $464.55 on a normal day by now - 67% down...)_" | 12 in 4 channels (Grunk 5, Lucky 3, Dartee 2, Veterinary Formula 2) | No reply to any | **CUT as a Slack post.** Keep the check. Show it as a red row in the notification centre. Page a person only when spend is zero for 3 hours on a brand with live budgets (billing or policy), once |
| B4 | FYI roundup | 4pm, one per brand with anything queued. `lane.js:230`, hour at `:33` | Brand internal channel | "FYI · Dartee Golf: 1 thing from today" | 2 in #dartee-internal, 1 in #yak-sports-internal | No | **CUT from Slack.** By its own name nobody has to act. This is what the notification centre is for |
| B5 | Unsent at noon line | Noon Central. `worker.js:6974`, text `:6995` | #daily-briefs, tags Cole, cards in the thread | "@Cole Wetzler Not sent to the client yet: Bonk Golf daily, Dartee Golf daily, ... Send or skip each one in the thread. 8 calls with notes to confirm" | 4 (Nov 21 to 24), each listing 6 brands | Sent late or not at all: no client daily Nov 21 to 23 | **CUT once dailies auto-send.** A daily that needs Cole every day at noon is a daily that does not go out. Keep a hold only for a brand whose numbers fail the health check, and put that in his morning message |
| B6 | Brief receipts ("Sent to the client", "internal only") | At each send. `worker.js:6252` | #daily-briefs | "Sent to the client - Bonk Golf, November 16" | 28 (Nov 17 to 20), 0 since PR #292 | No | **Already cut. Keep it cut** |
| B7 | Meeting notes to confirm | After each call. `meetings.js:250`; folded into the noon line since Nov 20 (`meetings.js:242`) | #locus-alerts, then #daily-briefs | "CLIENT · Agency: Confirm the notes from \"Dartee BFCM\"" | 5 single posts to Nov 20, then counted in B5 | No: the count grew to 14 calls waiting on Nov 20 and 8 on Nov 24 | **MERGE** into Cole's morning message as one line with a button. A queue of 14 says the confirm step itself is the problem: auto-confirm after 24 hours |
| B8 | Meetings finished at noon | Noon, when nobody pressed Finish. `callnudge.js:81` | DM to Cole | "*OPS · Meetings finished at noon* ... Nobody pressed Finish, so Locus did" | 1 (Nov 23) | Nothing to act on | **CUT.** It is a receipt for something Locus already did |
| B9 | Monday "no plan yet" nudge | Monday 7am. `callnudge.js:42` | Internal | Not seen as its own post. The card line "Write this week's plan in this thread" ran in 6 channels on Nov 23 | 6 card lines | Yes in part: Ahsan posted weekly plans for Grunk and VetriPaws on Nov 24, as new posts, not in the thread | **MERGE** into the strategist's Monday morning message |
| B10 | Daily check-in | 5am weekdays. `checkin.js:738` | #daily-checkin, team plans in the thread | "Tue Nov 24 check-in" then "Ahsan's plan", "Noma's plan", "Ravo's plan" | 6 posts, 4 to 6 replies each | **Yes. The one internal post the team uses every day** | **KEEP**, and fold it into the morning message: the "Post my plan" button lives there |
| B11 | Check-in nudge | 4 hours after B10 to anyone with no plan. `checkin.js:746` | DM to that person | "Post your plan for today in #daily-checkin" | Not visible to me (other people's DMs): **not verified** | n/a | **KEEP** (one DM, only when late) |
| B12 | My work 5am DM | 5am weekdays. `mywork.js:241`; goes only to Noma and Ahsan (`mywork.js:45`) | DM | Not visible to me: **not verified** | n/a | n/a | **This is the seed of target 1. Extend it to everyone, add buttons, and retire B1, B2, B9** |
| B13 | Morning line DM | Opt in, at the morning hour. `morning.js:61` | DM to people who switched it on | Not seen in Cole's Locus DM | 0 seen | n/a | **MERGE** into target 1 (it is the same idea, built twice) |
| B14 | Buyer list post | Morning to noon, one a day. `buyerlist.js:690`. Live settings: `buyerPost` on, channel = Cole's user id | DM to Cole | Not seen in the one Cole DM I could read | 0 seen: **not verified** whether it posts elsewhere, finds nothing, or fails | n/a | **ON-DEMAND.** The calls already run in `/buy`. One line in Cole's morning message: "N calls waiting" |
| B15 | Action reminders | 7am, due today and overdue. `actions.js:305`; `actionRemind` is on | Internal channel or #locus-alerts | "CREATIVE · Agency: Plan Mobius content system and reorder mornings _(was due Wed, Nov 18)_" | 3 in #locus-alerts (Nov 18, 19, 20) | No | **MERGE** into the owner's morning message |
| B16 | Test minimum due off | Daily, under the card. `minoff.js:64`; `minOffPost` is on | Brand internal thread | Not seen this week | 0 seen | n/a | **CUT.** Cole's standing rule since Nov 12 is no spend minimums, so there is little left to remind about. Row in the centre if one exists |
| B17 | Today's calls post | 8am. `todaypost.js:77` | Internal | Off: `todayPost` false (live settings) | 0 | n/a | **Already off. Delete the code path in the rebuild** |
| B18 | Day check ("what moved") | 8am to 1pm on a bad day. `moved.js:158` | Internal | Off: `movedPost` false (live settings) | 0 | n/a | **Already off. Its content belongs in the client daily's one-line read** |
| B19 | Blended ROAS under goal, 3 days running | Nightly. `strategist.js:872` | #locus-alerts | "*Grunk Dolfer: blended ROAS under 3x three days running (1.50, 0.80, 0.79)*" | 9 (2 to 3 a night, Nov 17 to 20), 0 since PR #292 | No | **MERGE.** One line in Cole's morning message while a streak is on. Not its own post |
| B20 | Connection failing | Nightly, one per brand per month. `strategist.js:810` | #locus-alerts | "*Lucky Golf: Meta is failing (Meta)* Meta: Sync failing: ad sync: Application request limit reached First step: The client opens Meta Business Settings..." | 1 | No. And the advice is wrong: a rate limit is not a client permission problem | **MERGE** into the morning message, only for failures a person can fix (a client must reconnect). Rate limits never |
| B21 | Nightly sync errors | Nightly. Off Slack since Nov 20 (`worker.js:3522`) | #locus-alerts | "OPS · Agency: Look at the 5 errors in nightly sync" | 3 (Nov 17 to 19), 0 since | No | **Already cut. Keep it cut** |
| B22 | Locus check | 8am. `smoke.js:413`, text `:360`, once-a-week rule `:383` | #locus-alerts, tags Cole | "@Cole Wetzler Fix the 1 failed Locus check ... HTTP 502: Google sign-in failed: internal_failure. Check the domain-wide delegation client ID and scope" | 5 | No | **CUT from Slack.** Health tile in Agency settings. A person hears about it only when a client-facing number is wrong, in the morning message |
| B23 | Monday briefing | Sunday night. `worker.js:7598` | #locus-alerts | "No Triple Whale sales or spend numbers came through for any brand this period..." | 1 | No, and it was wrong | **CUT.** Rebuild as part of the Monday meeting pre-read (round 7) or not at all |
| B24 | Platform outage | 5 minute monitor. `pulse.js:108` | #outages | "OPS · Agency: Shopify: Checkout outage, Point of Sale outage" then "working again", 5 posts in 55 minutes | 5 (all Nov 23) | Not sent on to clients | **KEEP, fix the flapping:** one post per incident, edited in place, and "working again" only after 30 quiet minutes |
| B25 | Custom alerts ("tell me if...") | Rules checked hourly. `alerts.js:294` | Internal channel or a DM | One live rule: Lucky MER last 7 days under 1.50x; last fired Nov 19 (live `/api/alerts`) | 1 at most | n/a | **KEEP.** A person asked for it. Deliver it in the centre plus a DM |
| B26 | Scheduled questions, tasks, dashboards | `askschedule.js:183`, `worker.js:1398` | Internal | None exist (live `/api/ask/schedules` is empty) | 0 | n/a | **ON-DEMAND.** Fine as built, unused |
| B27 | Monday account review | Monday. `review.js:117`. Off unless `mondayReview` is on | Internal | Not seen | 0 | n/a | **Leave off.** `/buy` does this job |
| B28 | Calendar reminders (live tomorrow, a week out, "still running?") | Hourly then daily from 8am. `calendar.js:483` | Internal, shown as card lines | "Get Black Friday BOGO ready, it goes live tomorrow: still ads briefed, ads built" | Seen as card lines on Grunk, Lucky | Not seen | **MERGE** into the owner's morning message |
| B29 | Social "posts planned" nudge | Monday 8am, only when short. `socialpost.js:782` | Internal | Not seen | 0 seen | n/a | **MERGE** into Monday's message |
| B30 | Client request, decision or reply | When a client acts in Locus. `requests.js:148` | Brand internal channel | Not seen this week | 0 seen | n/a | **KEEP as an instant DM to the brand owner.** A client waiting is the one thing worth an interrupt |
| B31 | New client and onboarding | `newclient.js:1159` and events | Internal | "OPS · Veterinary Formula: Send them a reminder to Veterinary Formula (it goes as you, only when you press it)" | 1 | Not seen | **MERGE** into the morning message while onboarding is open |
| B32 | Production, site review and review-approval posts | Event driven. `prodwork.js:929`, `:1034`, `sitereview.js:154`, `checkin.js` review post | Internal | "Radhesh's week for Dartee" (thread reply on the card) | Few | No | **Centre only**, except "your card was sent back", which DMs the maker |
| B33 | War Room "Where we stand" | Sale days only. `standing.js:245`. This worktree says 9, 12, 15, 18, 21, 23 (`standing.js:31`); the note says changed to 9am, 3pm, 9pm on Nov 24: **live schedule not verified** | DM to Cole with Approve buttons | Not live until Nov 26 | 0 | n/a | **KEEP.** In sale weeks it replaces Cole's morning message at 9am |
| B34 | Strategist, Ideas bot, Apply cards | Only when someone tags or DMs Locus | The thread they asked in | n/a | n/a | n/a | **KEEP.** These are answers, not notifications |

### C. Outside Slack, and other apps

| # | Message | Where | Verdict |
|---|---|---|---|
| C1 | Creator Discord welcome, one a day from 5pm. `trybe.js:830` | Each brand's Discord #welcome | **KEEP** (creators, not the team) |
| C2 | Supply inventory digest, hourly cron. `supply/engine/wrangler.toml:10`, `supply/engine/src/worker.js:599` | Slack | Separate app. **Not sampled.** Same rule should apply: fold "stock running out" into the buyer's morning message |
| C3 | Cashew (Ledger) posts, crons at `ledger/worker/wrangler.toml:11` | Its own Slack app | Out of scope: not Locus, finance only |
| C4 | Push notifications | None exist in either worker (no push code found) | n/a |
| C5 | Profit worker | No cron and no Slack post of its own (grep of `profit/worker/src`) | n/a |

## How many, really

| Where | Nov 17 to 20 (before the cut) | Nov 21 to 24 (after) | Source |
|---|---|---|---|
| #daily-briefs | 7 to 8 a day | 1 a day | Sampled, full week |
| #locus-alerts | 5 to 8 a day | 2 in 4 days | Sampled, full week |
| #dartee-internal | 2 a day | 2 to 4 a day | Sampled, full week |
| #grunk-internal | 2 to 3 a day | 1 to 2 a day | Sampled, full week |
| All internal brand channels together | **estimate** about 20 to 25 a day | **estimate** about 18 to 20 a day (13 counted in 7 of 11 channels on Nov 23) | Part sampled, part estimate |
| Client channels | 1 daily per brand | 0 for 3 days, then 1; plus 1 weekly | Sampled, #dartee and #bonk |
| #daily-checkin | 1 a day plus the team's plans | same | Sampled |
| #outages | 0 | 5 in one hour | Sampled |
| Cole's Locus DM | 0 | 1 | Sampled |

Total: about 35 a day before Nov 20, about 20 a day now. Things that needed a person this week, by my read of the samples: send the dailies, confirm call notes, review Trybe videos, answer two client asks. Four or five kinds of thing, not twenty posts a day.

## The target design

Four things send. Everything else is a row in Locus.

### 1. One morning message per person

A DM, not a channel post. 5am in the person's own time, weekdays (Cole: every day in sale weeks).

- Line 1 is the one job that matters most, or "Nothing needs you today, Cole."
- Then at most 5 lines, grouped by brand, each a job with a button. Buttons do the thing in place: **Send** (a held daily), **Confirm notes**, **Open the 12 videos**, **Done**, **Snooze to Thursday**, **Not mine** (hands it back to the brand owner).
- A line appears on the day it is due, then +1, +3, +7, then goes quiet and stays in the centre. This is the Nov 20 rule, applied to every line including "client owes".
- The check-in is the last button: **Post my plan** / **I'm out today**. Plans still land in the #daily-checkin thread, which the team already uses.
- No estimated dollar figure on a leak line unless it is over the brand's monthly ad spend floor and under its monthly sales. "$236.1K a month" on a welcome flow does not pass that test.

What each person's message replaces:

| Person | Replaces |
|---|---|
| Cole | B1 (his lines), B5, B7, B8, B14, B15, B19, B20, B22, B23, B31 |
| Ahsan (strategy) | B1, B2, B9, B12, B28, B29 |
| Noma, William, Ravo (making) | B1 (their lines), B12, B32 |
| Radhesh (Google) | Nothing today. He gets one for the first time |

Build note: `mywork.js` already makes a per-person 5am DM for Noma and Ahsan, and `morningcard.js` already ranks the lines. Target 1 is those two joined and pointed at people. It is not a new engine.

### 2. One client daily

Yesterday against the forecast, plain words, sent on its own at the brand's hour. No approval step unless the numbers fail the health check.

```
Bonk Golf · Tuesday Nov 24

Yesterday: $2,474 in sales. The plan was $1,652. Ahead.
Ad spend: $684. Return: 3.6x. The goal is 2.5x.

November so far: $43.3K. The plan to today was $38K. On pace to finish near $56K against a $50K plan.

What we did: turned off 2 ads that were not selling, raised Black Friday to $250 a day.
Tomorrow: Black Friday ads go live Thursday 6pm.

More numbers in the thread.
```

Changes from today's post (all seen in the samples):

- Say the verdict in a word: Ahead, On plan, Behind. Today it says "under plan" at $1,599 against $1,652, which is 97% of plan. Within 5% is "On plan".
- Show the return against its goal. Today MER has no goal beside it.
- Drop "aMER (new customers)" from the top post. It is jargon. It stays in the thread.
- Add the month-end forecast line. Today it shows where the month stands, not where it lands.
- Put "What we did" in the top post, from the change log's client lines. This replaces the separate budget change message (A7) and most hand-written update posts.
- One Amazon format. This week it changed shape three times (a nested breakdown Nov 17 to 19, one flat line Nov 20, and on Dartee "Amazon store ... separate from the sales above").
- Monday adds "Last week" and the report link (replaces A2). The 1st adds "Last month" (replaces A3).
- In sale weeks the War Room updates replace it.
- Lucky has no client channel: its daily goes to Cole's morning message as one line.

### 3. The War Room, sale weeks only

As built: check-ins to Cole with Approve, and Morning, Midday, End of Day to clients, sent by Cole's tap. Two rules so it does not become the new noise:

- While a brand is in the War Room, its normal client daily and Cole's lines for that brand are off. One source per brand per day.
- It switches itself off the day after the sale ends. No one has to remember.

### 4. Outages

One post per incident in #outages, edited in place, with "Send to all clients".

### Everything else: the notification centre

A bell in the Locus header, on every screen, with a count only of things assigned to you.

- Three tabs: **Needs you** (asks with the same buttons as the morning message), **Watching** (alerts: spend below normal, ROAS streak, connection, stock), **Done today** (receipts: daily sent, notes confirmed, FYI, what Locus finished for you).
- Filter by brand. Each row: lane, brand, the ask, why, age, the button.
- A row leaves "Needs you" when the thing is done, from anywhere. Slack buttons and the centre show the same state (the row is the truth, the Slack message is a view of it, which is already the rule for brief cards).
- The morning message is just the top of "Needs you" at 5am. Nothing is in Slack that is not also here.

### The settings screen: each person chooses

Agency settings > Notifications. One row per person (an owner sees everyone, a person sees their own).

| Setting | Choices | Default |
|---|---|---|
| Morning message | Slack DM / email / off | Slack DM |
| Time | hour, in my time zone | 5am |
| Days | weekdays / every day | weekdays |
| My brands | tick list | the brands I own |
| What reaches me right away | client is waiting on me / my card was sent back / an outage / zero spend on a live brand | all four on |
| Everything else | in the centre only (fixed) | n/a |
| Quiet hours | from, to | 7pm to 5am |

Per brand (Brand settings > People, which round 6 already merges Notifications into):

| Setting | Choices | Default |
|---|---|---|
| Client daily | on / off | on |
| Send | on its own / hold for me | on its own |
| Time | hour, brand time zone | 7am |
| Shows | forecast line, what we did, Amazon | all on |
| Weekly and monthly | inside the daily / separate post | inside the daily |

One agency switch stays: **Post to brand channels: off.** With it off, Locus speaks in a brand channel only when a person tags it.

## What I would cut first, in order

1. Spending well below normal as a Slack post (B3). Biggest repeat, zero answers.
2. The CREATORS second card and the FYI roundup (B2, B4). Fold and drop.
3. The Monday briefing (B23). It was wrong.
4. The Locus check and connection posts to Slack (B20, B22). Health tile.
5. The noon unsent line (B5), by letting dailies send on their own.
6. Then build target 1 from `mywork.js` and `morningcard.js`, and turn the channel cards off brand by brand.

## Not verified

- Emoji reactions on any post. The Slack reader returns replies, not reactions, so "nobody acted" means "nobody replied".
- Other people's DMs: the My work 5am DM to Noma and Ahsan, the check-in nudge, the Monday week button. I could only read Cole's DM with Locus.
- Why the Buyer list post (B14) does not show in Cole's Locus DM while its switch is on: nothing to post, a failure, or a different DM.
- The War Room's live schedule and the budget change DM (A7). This worktree's `standing.js` has six check-in hours; the Nov 24 note says three. The worktree may be behind main.
- Who wrote the 20 replies under Dartee's Nov 17 daily and the 16 under Yak's Nov 24 card (threads not opened).
- Internal channels not read for the full week: Bonk, Ice & Gold, Party Patch, SpeedIn, Dental Fresh, Yak, VetriPaws, Veterinary Formula (read for 1 to 3 days each or not at all). The all-channels daily totals are estimates.
- Whether the Nov 20 and Nov 21 Locus check posts straddle the PR #292 deploy.
- The Supply digest and Cashew posts were found in code and not sampled.
- Live values of switches not returned by `/api/settings`: `fyiRoundup`, `checkinPost`, `myworkDm`, `morningDm`, `calendarPost`, `smokeCheck`, `mondayReview`, `meetingPings`. Their behaviour above is from the samples and the code defaults.
- The 663 routes and both workers were searched by grep for Slack, email and Discord sends. A send built from a helper with an unusual name could have been missed.
