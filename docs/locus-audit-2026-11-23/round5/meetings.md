# Round 5: Meetings spec

Date: 2026-11-24. Read only: nothing was changed anywhere except this file.
"Verified" = read today in the code or in a file in this folder. "Memory" = said by a memory note, not re-checked live. "My pick" = a decision made here that Cole has not said yes to.

## Cole's four questions, answered

1. **"Am I supposed to scroll down?"** No. That is the fault in today's screen and in the mock. A meeting is a list of steps. One step is one screen that fits without scrolling. Next and Back move through it. The left rail lists the steps so everyone sees where we are. Anything that does not fit opens as a pop-out, never a new page.
2. **"Team view or client view?"** They are two different meetings, not two views of one. The team meeting is us, all brands, 10 minutes each. The client meeting is one brand with the client watching the screen. The Team / Client switch on the mock is dropped (section 4).
3. **"It's weekly, but what happens monthly?"** Same meeting, same slot. The first meeting of the month opens in Month mode: it compares the full month against the month before and against the month's goal, and adds profit, customers and next month's plan. No extra meeting.
4. **"Quarterly, yearly, or one-off?"** Quarterly is the same switch (first meeting of Jan, Apr, Jul, Oct, booked for 60 minutes). Yearly is not a meeting: it is a one-off page under Documents. So are audits, growth plans and the Black Friday recap.

---

## 1) The meetings Mobius really runs

| Meeting | Who is in it | How often | Length | Evidence |
|---|---|---|---|---|
| **Team meeting** | Cole, Noma, Ahsan, the team. All brands | Weekly, Monday 8:00am Central, first thing | 60 min, 10 min a brand | Memory `operating-cadence` (Monday only, 8am) and `cole-operating-week` v8 (Team 8 to 9). Screen exists: `mondaySteps()` profit/callscreen.js:746 (verified in round4/today.md) |
| **Client meeting** | Cole plus one client | Weekly, Mondays 9:30 to 1:30 Central, one per brand | 30 min (VitaPharm and Bonk 60) | Memory `cole-operating-week` v8: I&G 9:30, Dartee 10, Yak 10:30, VitaPharm 11, Grunk 12, Bonk 12:30. Screen exists: `clientPage()` callscreen.js:1340 (verified in round4) |
| **Creator meeting** | Cole plus a brand's creators, in Discord | Weekly, Monday evening | 20 min a brand, Lucky 30 | Memory `creator-call-format`: Grunk 4:30, Dartee 5:00, I&G 5:30, Party Patch 6:00, Lucky 6:30 on the Clubhouse Stage. Screen exists: `creatorSteps` callscreen.js:1487 (verified in round4) |
| **Monthly review** | Same people as the weekly | Not run as its own meeting today | n/a | A monthly report draft is made on the 1st (account-health worker.js:3495 comment, verified). A client plan link is described in code as "the page you share on the monthly call" (profit/worker/src/worker.js:1762, verified). No monthly meeting screen exists. No monthly calendar series found in memory |
| **Quarterly plan** | Same people | Not run today | n/a | `/api/quarter` rolls three monthly plans into a quarter to date (profit worker.js:2631, verified). Memory 11-16: "No quarterly report exists in Locus" |
| Creative kickoff | Strategist plus designers | When a batch of briefs is ready | short | Opened once, finished never (clients-meetings.md:11). The gameplan already moves it to Production as a button. Not a meeting type in the menu |
| New client strategy call | Cole plus a prospect | One-off, booked through Calendly | n/a | clients-meetings.md:90. No screen. Out of this spec |

No evidence anywhere of a biweekly client meeting. Every client slot found is weekly.

**Decision:** three meeting types (Team, Client, Creator), all weekly. Month and Quarter are periods of the Team and Client meetings, not new meetings. Creator meetings stay weekly only.

---

## 2) The agenda for each meeting

Rules for every meeting:

- One step = one screen. It must fit a laptop screen with no scroll. If a block is too long it shows the top 3 to 5 and a "See all" pop-out.
- Left rail = the steps, with a tick on the ones done and a clock on the current one. The Locus menu folds away while a meeting is open.
- Next and Back at the bottom right, and the arrow keys. The step lives in the link, so Back in the browser and a reload both land on the same step (this part already works today, memory `call-screens`).
- A step with nothing to show is skipped and greyed in the rail (a brand with no Google spend has no Google step).
- Typing happens only on the last steps. The steps before it are for looking and talking.

### Team meeting (weekly)

The rail shows Scoreboard, then each brand, then Agency, then Finish. The brand you are on opens to show its own steps. Brand order comes from who runs it (Noma's brands, then Ahsan's), read from Team settings, not hard coded as it is today (callscreen.js:790, verified).

1. **Scoreboard.** Every brand on one screen: sales, ad spend, sales per $1 of ads, on goal / close / under, plan posted or not. Pick the order from here if a brand is on fire.
2. Then per brand, 10 minutes:
   1. **Last week.** Four numbers against the week before, the store funnel, and "what we said last week" with done or not done.
   2. **Meta.** Result against goal, best and worst ads with pictures, what Locus suggests, the strategist's plan lines with Yes / Changes / No.
   3. **Google.** Same shape. Only if it had spend.
   4. **Amazon or TikTok.** Same shape. Only if it had spend.
   5. **Email and SMS.** Sent, sales, what is going out this week.
   6. **Creative.** Being made, creator videos to review, dates coming up.
   7. **Decide.** Who does what, what we need from the client, what we owe the client, changes for the media buyer.
3. **Agency.** To-dos that belong to no brand.
4. **Finish.** The recap on one screen, then Send.

This is the order Cole picked on Nov 9 ("scoreboard, then each brand channel by channel", memory `call-system-rework`). The mock's four tabs (Numbers, Ads, Creative, Decide) are the same thing with the platforms squeezed into one tab. My pick: one step per platform, because Cole asked for a section per ad platform on Nov 24.

### Client meeting (weekly), 25 minutes in a 30 minute slot

This is the 7 slide deck built Oct 27 (memory `client-call-deck`). Today's default went back to one long page with a jump bar (`CLIENT3`, callscreen.js:1337, verified), which is the scroll Cole is asking about. Go back to steps.

1. **Your news** (3 min). One box, typed while the client talks.
2. **Last week** (7). Our read in one sentence, four numbers against the week before, where shoppers dropped off.
3. **Ads** (5). Best ads with pictures, what we changed and why (only changes that carry a client reason), what went live.
4. **This week** (3). The plan the team agreed that morning, and what is being made.
5. **Requests** (3). What we need from you, what we are sending you.
6. **Coming up** (2). The next three weeks from the Calendar.
7. **Finish** (2). Recap on screen, then Send recap.

### Creator meeting (weekly), 20 minutes

The five blocks Cole set on Nov 16 (memory `creator-call-format`), plus the ask as the closing step.

1. **Open.** This week's theme and the one ask with a date.
2. **What sold.** Two winning videos and why, in the first two seconds. Never sales counts.
3. **This week's videos and the deal.** The five hub videos and the live offer.
4. **Theme.** Week 1 Hook Lab, week 2 Hot Seat, week 3 Guest, week 4 Challenge. A sale takes the slot.
5. **Questions.**
6. **The ask.** Finish posts it to the creators' channel.

Today's code has "Waiting on a decision" and "What we want" as steps (callscreen.js:1487, verified). My pick: video approvals stay in Creators > To review and are not done in front of the creators.

---

## 3) Week, Month, Quarter, and how a meeting differs from a report

One switch at the top of the Team and Client meetings: **Week / Month / Quarter**. The steps stay the same. What changes is what each step compares and which blocks it shows.

| | Week | Month | Quarter |
|---|---|---|---|
| When | Every Monday | First meeting of the month. Opens in Month mode by itself | First meeting of Jan, Apr, Jul, Oct. Book 60 minutes |
| Period | Last Monday to Sunday | Last full month | Last full quarter |
| Compared with | The week before | The month before, and the month's goal | The quarter before, and the same quarter last year where the history exists |
| Last week step becomes | 4 numbers, funnel | Pace against the month's goal, profit after ad spend, new against returning customers, cost per new customer | Quarter roll up of the three monthly plans, customer value at 90 days, how the channel mix moved |
| Platform steps | Best and worst ads, this week's plan | Top 5 ads of the month, what each platform cost per new customer | What worked and what did not, three lines each |
| This week step becomes | This week's plan | Next month: goal, budget, offers | Next quarter: goals, the calendar of sales and launches, budget |
| Dropped | nothing | The day by day list of changes, the tick list | Same as Month |
| Team only extra | Tasks | What we learned, three lines | A "fresh eyes" check: a teammate who does not run the brand reviews it (idea from round2/welltv-public.md:181) |

The switch can be flipped by hand at any time, so a Month view is there on any Monday if a client asks.

**Year is not on the switch.** A year review happens once and is built by hand. It is a one-off page.

### Meeting, report, one-off page

| Thing | What it is | When | Who sees it |
|---|---|---|---|
| **Meeting** | The live screen. We look, talk, type and decide | During the call | Whoever is on the call |
| **Recap** | What was said and agreed. Made when you press Finish | Right after the call | Team recap to the team. Client recap on the client's Home |
| **Report** | The written, frozen page that is sent. It must make sense with nobody explaining it | Weekly draft Monday 5am before the meetings, sent after. Monthly draft on the 1st | Reports > Weekly, Monthly, Daily |
| **One-off page** | A page built once for one purpose: year review, audit, growth plan, Black Friday recap | When asked | Reports > Documents (brand) and Reports > Shared links (agency) |

How they connect: the report draft feeds the meeting's numbers. The "Our read" sentence typed on the meeting goes onto the report (gameplan M2). The report goes out after the meeting, never before it is talked through. A Quarter report does not exist today. My pick: do not build a separate one. The Quarter meeting's Finish makes it.

---

## 4) "Team" and "client" in plain words

The confusion comes from one word doing two jobs. On the mock there is a Team / Client switch on the brand meeting, and there is also a team meeting and a client meeting. Fix: the word after "meeting" always says who is in the room, and the switch goes away.

| | Team meeting | Client meeting |
|---|---|---|
| Who is in the room | Only Mobius | Mobius and one client. The client is watching the screen |
| Brands | All of them, one after another | One |
| Its job | Decide what we do this week and who does it | Show what happened, agree the week, trade requests |
| Shows | Everything: tasks and owners, the buyer's suggested changes, what went wrong, what we owe the client | Results, the ads, what we changed and why, the plan, requests, dates |
| Never shows | n/a | Internal tasks, other brands, our margin or retainer, raw buyer suggestions, anything not yet decided |
| Typed | Tasks, changes for the buyer, asks | Their news, requests both ways |
| After Finish | Tasks to people, plan to the client meeting | Recap to the client's Home, "This week" onto the report |

Names to use everywhere:

- **Team meeting**, **Client meeting**, **Creator meeting**. Not "Monday meeting", "Monday call", "client call" or "weekly meeting". (The gameplan already settled "meeting" over "call", gameplan.md:86.)
- The period is a second word only when it is not weekly: "Client meeting, Month".
- **Drop the Team / Client switch on the meeting screen.** A client meeting is always safe to share, and says so with one badge: "Safe to share your screen". If Cole needs notes the client must not see, they sit in a "Private notes" drawer that never shows in Present.
- "View" keeps one meaning: who is signed in (Agency view, Brand view, a client login). It is never used for a meeting.

---

## 5) Where meetings live in the menu

### Agency

**Clients > Meetings** (round 3 decision, round3.md Agency menu). Three tabs, from the gameplan (gameplan.md:557):

- **Today**: every meeting on today's list in time order (Team 8:00, each client, each creator meeting), one Start button each. The Week / Month / Quarter mode is shown on the row, so "Month" is visible before you start.
- **To review**: recordings that Fireflies read and that wait for a yes.
- **Past**: the record, with each recap.

Shortcuts, so nobody hunts for it: "Start the team meeting" on All brands > Today on Mondays, and "Start the creator meeting" on Creative > Creators.

### Inside a brand

Round 3 gave the brand menu no Meetings item: a Start button on Home, the last recap and next meeting on Home, and no Meetings tab for a client (gameplan.md:319, 357).

**My pick, which changes round 3 and needs Cole's yes:** add one team-only rail item, **Meeting**, directly under Home. Reason: on Oct 27 the client meeting existed only as a button and Cole could not find it ("I still don't see where this is at"), and the rule written that day was "any new call surface gets a rail tab under the brand, never only a card or a header button" (memory `client-call-deck`). It opens this brand's client meeting, with past recaps behind a "Past" link. A client login never sees the item. They see the last recap and the next meeting on Home.

The team meeting is not in the brand menu. Pressing it from inside a brand today opens the all-brand screen (clients-meetings.md:105), which is confusing.

Creative kickoff leaves Meetings and becomes a "Kick off these briefs" button on Production (gameplan, clients-meetings.md:260).

---

## What the mocks need to change

- `MeetingTeam.dc.html`: left rail of steps in place of the Locus menu; brand opens to its steps; one step per platform; Week / Month / Quarter switch in the header; nothing below the fold.
- `MeetingClient.dc.html`: remove the Team / Client switch; seven steps in a left rail; Next and Back; keep "Safe to share your screen" and "Send recap" (move Send recap to the Finish step).
- One more frame worth drawing: the Client meeting in Month mode, so Cole can see the difference instead of reading it.

## Not verified

- Every meeting time and day comes from memory notes (Oct 27 to Nov 23). Cole's calendar was not opened today.
- Whether any client meets every two weeks or monthly. No evidence either way beyond the weekly calendar slots in memory.
- Whether Cole has ever held a monthly or quarterly review as its own meeting. No Fireflies or calendar search was run.
- That I&G still has a weekly client meeting now that Fela runs her own media buying (memory 11-20).
- That monthly reports are actually being sent. The code makes a draft on the 1st; the gameplan marks the Reports area as never audited.
- That same quarter last year data exists for each brand.
- That every step fits one screen with real data. It needs the mock to prove it, most of all the Meta step and the Scoreboard with 10 brands.
- The code line numbers are carried from round4/today.md (read there today), except profit/worker/src/worker.js:1762 and :2631 and account-health worker.js:3495, which were read in this pass.
- The mock files were read as text only, not opened in a browser.
