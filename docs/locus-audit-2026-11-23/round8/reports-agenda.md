**FILE NOT WRITTEN.** The Write tool refused `round8/reports-agenda.md` ("Subagents should return findings as text, not write report files"), and I did not work around the block. The full document is below the summary, ready to save to `C:/Users/wetzl/OneDrive/Apps/Desktop/Mobius Digital/Mobius Digital Tools/.claude/worktrees/fireflies-locus-funnel-analysis-031d50/docs/locus-audit-2026-11-23/round8/reports-agenda.md`. The empty `round8` folder was created.

## Summary (25 lines)

1. Cole's fear is right and his fix was wrong. What got forgotten in four meetings was promises, pipeline and asks, never charts.
2. Decision: one complete page per brand, built once and frozen. That page is the pre-read and the report.
3. The meeting stays sparse (6 screens). Every link opens the pre-read as a sheet over the meeting, so nobody goes to find things in Locus.
4. "Nothing forgotten" comes from a "Needs a look" block: 11 rule checks per brand, failures listed, plus a folded "checked and normal" line.
5. Pre-read order: header and data check, three lines, Needs a look, the week, promises, Meta, Google, Amazon/TikTok, store, email, creative, customers, dates, client, recap.
6. The client copy is the same page with a filter, not a second build.
7. Agenda: the skeleton is fixed and the content fills itself from the account. Locus drafts it, Cole owns it.
8. "Add to Monday" sits on every page and works by Slack DM. Each item is "needs a decision" or "pre-read only". Cap: 4 decision brands plus 3 extra items.
9. Team: draft sent Friday 1:00pm, numbers Monday 6:00am, read / bet / need due 7:00am, meeting 8:00am for 45 minutes. One post in the team check-in channel.
10. No three lines means the brand is not discussed. Finish sends tasks (owner and day required), recaps, and lines for the client.
11. Client: the page and up to three asks are posted as Cole before the meeting, after his "send" and a pre-flight check. The recap goes in the thread. This reverses round 5 and needs Cole's yes.
12. Creative team meeting: new, Tuesday, 30 minutes, run by the strategists. It covers pipeline against the calendar, what won, what lost, briefs, stuck, and load.
13. Creator call: keep the 5 blocks and the 4 week loop. Add a Friday theme-and-ask post; keep the Monday noon ping. No approvals on the call.
14. Reports: weekly, monthly and quarterly are one template at three periods. One-off stays hand-built on `r.html?t=`. Daily is a Slack post, not a report.
15. Cut: separate report builders, a quarterly report build, the model-written client summary (`REPORT_SYSTEM`, worker.js:5000), the model plan split, the 8-part walk in the meeting, the Old layout, the 11am auto-send.
16. Timer: keep but change. One meeting clock ("18 min left, 4 behind"), with a 7 minute bar only on decision brands. No timer on a client's shared screen or the creator call.
17. Slow meeting, verified in code: 13 requests per brand step (callscreen.js:808-827, v2.js:3576-3581), about 117 for nine brands, plus thumbnails.
18. The read cache lasts 90 seconds, in memory only, and any write clears all of it (index.html:2612-2626). The meeting autosaves 0.7 seconds after typing, so each note wipes it (callscreen.js:545-548).
19. "Open in Ads" opens a new tab in 7 places (callscreen.js:1743), which boots the whole app with an empty cache. The meeting payload is refetched on every open (callscreen.js:1964).
20. Freeze, measured by size: `index.html` is 1.16 MB (about 0.96 MB inline script), with 55 script tags and 3.73 MB of JS. That is about 5.2 MB of code run on every page for every user.
21. Speed rules: frozen snapshot per brand per period, one request per screen (cap 6), code split by page, and a cache that survives reload.
22. More speed rules: a write clears only its own keys, nothing refetches on return, no new tabs, and live Meta only when asked.
23. Meetings preload 10 minutes before. A release is blocked unless the meeting paints in under 2 seconds on a slow laptop.
24. Screens: 9 in total (pre-read/report, Meetings this week, team, client, creative and creator runners, Add to Monday sheet, Reports list, one-off page). Two are fully new and two are small.
25. Not verified: nothing was opened live or timed, and the cause of the freeze and reloads is my reading of the code. All thresholds, caps, send times, the Tuesday slot and channel names are my picks or from memory notes.

---

## Full document for round8/reports-agenda.md

# Round 8: reports, the pre-read, the agenda SOP, the timer, and speed

Date: 2026-11-24. Read only. Nothing was changed anywhere.

"[V: file:line]" = read today in this worktree at that line. "[V: round N]" = verified in that round's file, not re-read today. "[M: note]" = from a memory note, not re-checked live. "[NV]" = not verified. "[Pick]" = my decision, Cole has not said yes.

Read for this: round7/meeting-audit.md, round6/meeting-today.md, round5/meetings.md, round6/agency-needs.md (menu lines), memory notes locus-reporting-audit, client-report-pages, call-playbook, creator-call-format, cole-operating-week, and the code: profit/callscreen.js, profit/index.html, profit/v2.js, profit/sw.js, account-health/worker/src/worker.js, callscreen.js, callnudge.js.

### 0. The short answers

1. **Your fear is right. Your fix was wrong.** "What if I forget to look at something" is a real risk. Putting every chart on the meeting screen does not solve it. It made the meeting 100 minutes on the clock, had you reading numbers out loud for 39 minutes in four weeks, and made the screen fire about 117 requests for nine brands. What stops you forgetting is a check that runs before the meeting and tells you what is off.
2. **One complete page per brand, built once, frozen. That page is the pre-read AND the report.** It opens in one request. The meeting is sparse and every link in it opens that same page as a sheet over the meeting. You never go to find things in Locus during a meeting.
3. **The agenda has a fixed skeleton and fills itself.** Locus drafts it from the account. You own it. Anyone adds to it with "Add to Monday". It goes out Friday 1:00pm, the numbers land Monday 6:00am, and nobody walks in without their three lines.
4. **Four report types remain** (weekly, monthly, quarterly, one-off). The first three are the same page at a different period.
5. **Timer: keep it, change it.** One meeting clock, not a red countdown per step. None on a client's screen.
6. **Speed: a meeting never talks to Meta, Google or Klaviyo.** It reads a snapshot. Rules in section 5.

### 1. Cole's fear, answered

**What is true in it**

- Moving around Locus really was slow. The app loads everything for every page (section 5). [V]
- Things really were forgotten: last week's tasks were checked zero times in four meetings, the YouTube ask ran three Mondays, and the early Black Friday ads slipped two weeks unseen. [V: round7/meeting-audit.md:74-93]
- So "one place with everything" is the right instinct.

**What is wrong in it**

- The things that were forgotten were not charts. They were promises, pipeline and asks. The one-page meeting screen showed every chart and still missed all three. [V: round7/meeting-audit.md:88-93]
- "I must look at it live or I will forget it" makes you the checker. A person scanning 30 blocks for 9 brands on a call will always miss things. A rule does not.
- A screen that is both the report and the meeting is two products in one. [V: round7/meeting-audit.md:231]

**The decision [Pick]**

| | Pre-read (also the report) | Meeting |
|---|---|---|
| Job | Hold everything. Flag what is off. | Decide. |
| Length | Long, complete, same layout every week | 6 short screens |
| When read | Before the meeting, alone | Together |
| Data | Frozen snapshot, one request | The same snapshot, already loaded |
| Who writes on it | Owner's three lines before; recap after | Decisions, tasks, asks |
| If you need a number mid-meeting | One tap away as a sheet over the meeting | You do not leave the meeting |

So the answer to "one report page, or a meeting screen and go find things" is neither. One report page, read first. A sparse meeting that opens that page in place.

**What guarantees nothing is forgotten**

Block 2 of the pre-read is **Needs a look**. Locus runs the same checks on every brand every week and lists only what failed. Under it sits one folded line, "Checked and normal: 14 things", so you can see the check ran. If a check could not run because data is missing, it says so in red at the top on Monday 5am, not on the call.

The checks [Pick, thresholds not tested]:

- MER under goal for the week; month pace off by more than 10%
- Cost per new customer over goal
- Any funnel hop moved more than 20% against the brand's own last 4 weeks
- Meta, Google, Amazon or TikTok spend moved more than 30% with no change logged
- Email and SMS share of sales under the brand's normal; a week with 0 or 1 sends
- A Production card late for a dated sale in the next 14 days
- A dated sale in the next 21 days with fewer ads ready than needed
- A client ask open more than 7 days; something we owe the client past its date
- A promise, bet or recheck from last Monday not closed
- A creator video waiting more than 7 days
- A data source missing or stale

Anything on that list is one tap from "Add to Monday". Locus adds the decision-level items (the first two and the two pipeline ones) without asking.

**The pre-read, top to bottom**

One page per brand per week, same order every week. Each chart gets its own full-width row. A block with nothing to show is left out, and the page says which were left out.

| # | Block | What is in it | Source |
|---|---|---|---|
| 0 | Header | Brand, week, owner, green or decision, "Data checked Mon 5:02am: Triple Whale, Meta, GA4, Klaviyo in" or what is missing | Snapshot |
| 1 | The three lines | Owner's read, bet, need. Under it, your buying moves made that morning, each with a number | Typed |
| 2 | Needs a look | The failed checks, worst first, each with Add to Monday. Folded: what was checked and normal | Rules |
| 3 | The week | Sales, ad spend, MER against goal, month pace, cost per new customer. Sales by day against last week. Channel strip | Weekly report (Triple Whale) |
| 4 | Promises | Last Monday's tasks, bets, rechecks: done or not. The changes we made and what happened after each | Tasks, Change Log |
| 5 | Meta | Tiles, campaign table, 3 best and 3 worst ads with who made them, click to sale funnel | Today's part 2 |
| 6 | Google | Tiles, campaigns, search terms folded | Today's part 3 |
| 7 | Amazon, TikTok | Tiles. Only if they sold or spent | Today's part 4 |
| 8 | Store | Store funnel, landing pages the ads send to | GA4 |
| 9 | Email and SMS | Tiles, sends, flows folded | Klaviyo, Triple Whale |
| 10 | Creative | Per dated sale: ads needed, ready, live, late. Production board. Creator videos that sold and waiting | Production, Calendar, Trybe |
| 11 | Customers | Folded on a weekly. Open on a monthly | Customers |
| 12 | Dates | Next 3 weeks | Calendar |
| 13 | Client | Need from the client, owe the client, tell the client this week | Requests, typed |
| 14 | Recap | Empty before the meeting. After Finish: decisions and tasks with owner and day. This turns the pre-read into the report | Meeting |

Blocks 3 to 12 are today's meeting parts 1 to 7, unchanged in content. [V: round6/meeting-today.md:31-88] Nothing you use is dropped. It moves out of the hour.

**The client's copy is the same page with a filter.** Block 1 becomes one "Our read" sentence. Blocks 2 and 4 show only client-safe lines. No internal tasks, buyer suggestions or margin. [Pick]

Mocks named MeetingPreRead.dc.html and MeetingScoreboard.dc.html already exist in the mocks folder. [V: file list; contents not opened]

### 2. The agenda SOP

**Your five questions**

| Question | Answer |
|---|---|
| Is the agenda the same every week? | The skeleton is the same, so people know where things go. The content changes every week because it fills from the account. |
| Does it depend on what is happening in the account? | Yes. Which brands are on it, and in what order, comes from the checks. Green gets 30 seconds, trouble gets 7 minutes. |
| Do I set it? | Locus drafts it. You own it: pull a brand in, push one out, reorder, add. You approve it Friday in your Plan block. If you do nothing, the draft goes as it is. |
| What if I need to add things? | "Add to Monday", from any page or by message. |
| What does the SOP look like? | One table per meeting, below, with the same rows for all four. |

**"Add to Monday" [Pick]**

- **From any page:** one button on every ad, campaign, Production card, leak, request, task and Needs a look line. It opens a small sheet with the brand filled in, which meeting (Team, Client, Creative, Creator), one line, and one choice: "needs a decision" or "for the pre-read only". The link back is saved with it.
- **By message:** DM Locus in Slack, for example `monday: grunk deals page converts 0.19%, do we send ads to the home page`. Locus replies with the line as saved. Same for `client grunk:`, `creative:`, `creator dartee:`.
- **Rule:** only "needs a decision" items take meeting time. The rest show in block 2 of that brand's pre-read.
- **Cap:** at most 4 decision brands and 3 extra items in the team meeting. Over the cap, the item goes to a 15 minute huddle with only the people on that brand.
- **Close:** Friday 1:00pm for the draft. Late adds still go on, marked "added late".
- **What exists today:** Home > Leaks has "Put it on the call", which adds one line to the client meeting. [V: profit/leaks.js:201-202, profit/callscreen.js:1972-1977] Nothing like it exists for the team meeting. [V: grep CCALL_ADD, 2 files only]
- **Rechecks:** lines like "Dartee back to $720 Monday if 3 days over 2.5x" live only in Claude's memory notes today. [V: round7/meeting-audit.md:301] They become Add to Monday items with a date, so they land on Promises by themselves.

**Team meeting**

| | |
|---|---|
| When | Monday 8:00am Central, 45 minutes. [M: cole-operating-week; length is round 7's] |
| Skeleton (fixed) | Scoreboard 3 min, Promises 5, Green brands 3, Decision brands 21, Pipeline 5, Learned 4, Agency 2, Close 2. [V: round7/meeting-audit.md:159-170] |
| Fills itself | Decision brands and their order (worst first). Promises due. Pipeline at risk. Added items. Client asks open over 7 days. |
| Sent | Friday 1:00pm Central: the draft (promises due, pipeline at risk, added items, each person's name next to what they must fill). Monday 6:00am: the numbers, same post updated, one thread reply "numbers are in" with the decision brands. The week closes Sunday night, so numbers cannot be earlier. [V: weekly draft made Monday for last Mon to Sun, worker.js:5209-5215] |
| Where | One post in the team check-in channel, with links to the Scoreboard and each pre-read. Everything else goes in its thread. [M: slack-noise-cut] The Monday 7:00 plan nudge already posts there. [V: callnudge.js:7-8; channel id checkin.js:31; channel name NV] |
| Each person before, by Monday 7:00am | Read their brands' pre-reads. Write three lines per brand: **My read** (why last week went the way it did), **My bet** (the one thing we test or push, and what makes it a win), **I need** (a decision, asset or answer, and from whom). Radhesh and Hamza write the same for their channel. Cole types his buying moves with numbers. At 7:00 Locus names who has not filled in. |
| Rule | No three lines means the brand is not discussed, and the gap shows on the Scoreboard. |
| After, on Finish | Tasks go to Tasks (a line does not save without owner and day). Recap per brand to its internal channel. Decisions and "tell the client" lines go onto block 14 and into that day's client meeting. Talk share and the 1 to 10 rating go on the recap. Open items roll to next Monday's Promises. |

**Client meeting**

| | |
|---|---|
| When | Mondays after the team meeting, 25 minutes in a 30 minute slot, one per brand. [M: cole-operating-week; exact slots differ between notes, NV] |
| Skeleton (fixed) | Your news 3, Where you stand 4, What we did and what it did 4, What we learned and what is next 5, We need from you 5, Dates and recap 4. [V: round7/meeting-audit.md:278-285] |
| Fills itself | The one sentence and three numbers. Changes that carry a client sentence. Top ads. Ads waiting for their OK. Open asks with dates. What we owe. Dates in the next 3 weeks. Lines the team voted on that morning. |
| Sent | Monday, right after the team meeting's Finish and at least 60 minutes before that client's slot. One post: the sentence, the three numbers, "what we need from you today" (max 3, each with a date), and the link to their pre-read. This is the weekly report post, moved from after the meeting to before it. |
| Where | The brand's client channel, posted as Cole, only after Cole has seen the exact text and said send. [M: client-messages-from-cole, draft-before-client-send] The recap goes in its thread, so the one-post-a-day rule holds. [M: locus-reporting-audit] |
| Gate | Pre-flight 30 minutes before: numbers checked, right week locked. If it fails, the post holds and Cole is told. Wrong numbers were on screen in two of three client meetings. [V: round7/meeting-audit.md:268] |
| The client before | Read the page. Reply in the thread with one thing they want covered. Bring answers to the asks. |
| We before | The owner writes the one sentence and the one ask. If you cannot write them, the meeting is not ready. |
| After | Recap in the thread within the hour, as Cole. Asks go to Requests with dates. What we owe goes to team tasks. The pre-read gets its recap and is now the sent weekly report. Building or fixing work is booked as a working session, not done on the call. |

Round 5 said the report goes out after the meeting, never before. [V: round5/meetings.md:116] I am reversing that because you want people to arrive prepared. The pre-flight gate is what makes sending first safe. [Pick]

**Creative team meeting (strategist with editors and designers)**

This meeting does not really exist today. The "creative kickoff" screen was opened once and finished never. [V: round5/meetings.md:24] It is the meeting that would have caught the early Black Friday miss. Cole does not need to be in it.

| | |
|---|---|
| When | Tuesday, 30 minutes, run by the strategists (Ahsan, Noma) with William, Ravo and anyone making that week's work. Tuesday because Monday's meetings decide what gets made. [Pick; team time zones NV] |
| Skeleton (fixed) | 1. Pipeline against the calendar, 6 min: per dated sale in the next 3 weeks, ads needed, ready, live, late, by owner. 2. What won and why, 5: three ads on screen, the first two seconds, who made each. 3. What lost and we do not make again, 3. 4. This week's briefs, 10: each in 2 minutes (angle, concept, what we are testing, the one reference, due day). 5. Stuck, 4: revisions waiting, assets needed from a client, offers or dates not locked. 6. Load, 2: ads per person against due days. |
| Fills itself | Pipeline and late cards from Production and the Calendar. Winners and losers from the ad results. Briefs in the Brief column. Client approvals waiting. |
| Sent | Monday 3:00pm Central, after the client meetings, so client answers are in it. |
| Where | One post in the creative channel with the link. [NV: I did not confirm one creative channel exists; if not, a thread in the team check-in channel] |
| Each person before | Strategist: every brief for the week is in Brief with a due day and one reference. Editors and designers: mark each card on track, late or blocked, read the briefs, and write one line "I am blocked on". |
| After | Due days and owners updated on the cards. Blocked items become client asks or tasks. "Why it won" and "do not make again" are saved to the brand's What works. A two line recap goes to the team channel. Items late for a dated sale are added to Monday by Locus. |
| Not in it | Budgets, MER, client relationship. Teaching goes in a Loom. |

**Creator call**

| | |
|---|---|
| When | Monday evening, 20 minutes a brand, Lucky 30. Grunk 4:30, Dartee 5:00, Ice & Gold 5:30, Party Patch 6:00, Lucky 6:30 Central. [M: creator-call-format] |
| Skeleton (fixed) | 1. Open: the theme and one ask with a date. 2. What sold: two winners and why, never sales counts. 3. This week's five hub videos and the deal. 4. Theme segment. 5. Questions. 6. The ask, read back. [M: creator-call-format; V: round5/meetings.md:73-82] |
| Fills itself | The two winners. The five hub videos. The live offer. The theme from the 4 week loop (Hook Lab, Hot Seat, Guest, Challenge); a sale takes the slot. |
| Cole sets | Only the ask and its date, and the guest on guest week. |
| Sent | Friday: theme and ask in #this-week, so Hot Seat drafts and challenge entries can be made over the weekend. Monday noon: "tonight at X" in #announcements with the ping. [Pick on the Friday send; the ping is today's rule, M: creator-call-format] |
| Each creator before | Watch the two winners. On Hot Seat week, post one draft. Bring one question. |
| After | The ask and date posted to #this-week. The two winner clips posted, names only. [M: trybe-discord-no-sales-counts] Hot Seat notes go to each creator. Approvals stay in Creators > To review. [V: round5/meetings.md:84] |
| Differs | Sent to Discord, not Slack. Anything creators open is a Locus page link, never a Claude link. [M: client-report-pages] |

**The SOP in one line:** Friday 1pm the agenda goes out. Monday 6am the numbers land. By 7am everyone has written read, bet, need. 8am we decide. Finish sends the tasks. The client gets the page before their meeting and the recap after.

### 3. Report types that remain

| Type | What it is | Made from | When | Who gets it |
|---|---|---|---|---|
| Weekly | The brand pre-read, client view, with the recap added | The Monday snapshot. Nothing rebuilt | Posted before the client meeting, final after it | Client channel as Cole; Reports list |
| Monthly | The same page in Month mode: month against last month and the goal, profit, Customers open, next month's goal, budget, offers | Month snapshot, drafted on the 1st [V: worker.js:5213] | First meeting of the month, which opens in Month mode [V: round5/meetings.md:88-103] | Same |
| Quarterly | The same page in Quarter mode: three months rolled up, 90 day customer value, channel mix, next quarter's goals and calendar | The three monthly snapshots. A quarter roll-up endpoint exists [V: profit/worker/src/worker.js:2632]; no quarterly report exists [M: media-buying-call 11-16] | First meeting of Jan, Apr, Jul, Oct, 60 minutes. Finish makes it | Same |
| One-off | A page built once by hand: audit, growth plan, Black Friday recap, year review, creative packs | Hand-built, on the public Locus link `r.html?t=` [M: client-report-pages] | When asked | Whoever has the link |

Weekly, monthly and quarterly are one template at three periods. Daily is not a report: it stays the six-line Slack post. [M: locus-reporting-audit]

**What I would cut**

- **Separate Weekly / Monthly / Daily report tabs and builders.** One list with a filter. [V: round6/agency-needs.md:308]
- **A separate quarterly report build.** The Quarter meeting's Finish makes it. [V: round5/meetings.md:116]
- **The model-written summary on anything a client reads.** The code still has a prompt that writes "What we saw / What it means" for weekly and monthly reports. [V: account-health/worker/src/worker.js:5000-5040] Your rule since Oct 19 is that no model writes a line a client reads. [M: locus-reporting-audit] The owner's one sentence replaces it. Whether that summary still reaches a client page today: [NV].
- **The model splitting the strategist's plan into lines.** Noma: "It's a grouping it weirdly". [V: round7/meeting-audit.md:203] The three lines replace it.
- **The 8-part brand walk inside the meeting.** It becomes the pre-read's layout.
- **The Old layout button and the dead old screens.** [V: round6/meeting-today.md:171]
- **The 11am auto-send fallback.** [M: locus-reporting-audit] Once the post waits for Cole's "send", an automatic send is the opposite rule. Replace it with a nudge to Cole.

### 4. The timer

**Keep it. Change it. Hide it from clients.** [Pick]

Today it is small text in the bottom bar, counting down the current step's minutes, turning red with "over" past zero, and restarting on every step. [V: profit/callscreen.js:554-563, 1623, CSS :183-184] It budgets 10 minutes a brand, 100 minutes for nine brands. [V: round6/meeting-today.md:19]

Why not drop it: the first brand ate 17 minutes every week and the last brands got 1 to 4. [V: round7/meeting-audit.md:53] Something has to say "time".

Why it did not work: it is small, at the bottom, and measures the wrong thing. A per-step countdown goes red on almost every step, so red means nothing. You could not tell if you liked it because it never changed what happened.

| Meeting | Timer |
|---|---|
| Team | One meeting clock, top right: "8:27, 18 min left, 4 min behind", worked out from the agenda. No per-step red digits. On a decision brand only, a thin bar fills over its 7 minutes with one soft chime at the end. Green brands have no timer. |
| Client | No timer on the shared screen. A countdown in front of a client reads as "we want you gone". Show only the end time. Cole's phone or second screen can show the clock. |
| Creative | The team clock, same rule. |
| Creator | None. The end time only. |

After each team meeting the recap shows minutes per brand against plan. That number changes next week's behaviour more than a live countdown.

### 5. Speed

**Why the meeting screen is slow (counted from code)**

| Fact | Number | Source |
|---|---|---|
| Opening a meeting | 2 requests | [V: profit/callscreen.js:1963-1966] |
| Opening one brand step | 13 requests: the ad set needs 3 (creative, brand rules, Buyer list), then Meta live, Change Log, GA4, Customers, Meta paid funnel, Google Ads, Klaviyo campaigns, Klaviyo flows, Calendar, Trybe review. Plus a thumbnail load per gallery | [V: profit/callscreen.js:808-827; profit/v2.js:3576-3581, 3591] |
| A nine brand team meeting | About 117 requests plus thumbnails | 13 x 9 |
| The Buyer list read inside the ad set | Can hold the ads for up to 3.5 seconds | [V: profit/v2.js:3581] |
| Read cache | 90 seconds, in memory only, gone on reload | [V: profit/index.html:2612-2626] |
| What clears the cache | Any write clears all of it. The meeting saves itself 0.7 seconds after you stop typing, so every note wipes every cached read | [V: profit/index.html:2620; profit/callscreen.js:545-548] |
| Meta live status and budgets | Never cached | [V: profit/index.html:2617] |
| "Open in Ads" from the meeting | Opens a new browser tab, which boots the whole app with an empty cache. 7 places do this | [V: profit/callscreen.js:1743, count by grep] |
| Coming back to the meeting | The meeting payload is fetched again on every open | [V: profit/callscreen.js:1954-1966] |

So "every time I left the meeting report it reloaded all the stats slowly" has three causes in the code: a new tab that loaded everything from zero, a cache that had expired or been wiped by your own typing, and a payload refetched on every open. Which one you hit on a given Monday: [NV].

**Why Locus freezes (measured by size, not profiled)**

| Fact | Number | Source |
|---|---|---|
| Main page file | 1,158,571 bytes, about 956,000 of it script written inside the page | [V: wc, awk on profit/index.html] |
| Script files | 55 script tags, 53 files, 3,730,719 bytes | [V: grep, wc on profit/*.js] |
| Style files | About 352,000 bytes in 4 files | [V: ls profit/*.css] |
| Total code to show any page | About 5.2 MB before compression. Every page gets all of it: a client opening Home loads the meeting runner (233 KB), Studio (211 KB) and the creator app (202 KB) | [V: sizes above] |
| App file cache | A service worker exists, so the download is paid once. The browser still runs 5 MB on every new tab | [V: profit/sw.js:3-7, index.html:3212] |

My read: the freeze is 5 MB of script run on each new tab, plus a brand step painting 13 results and a wall of thumbnails and videos at once, on a laptop also running a video call and a recorder. [NV: no profile was run]

**The speed rules for the new Locus [Pick]**

What loads first:
1. **Shell first, then the page.** Menu and frame paint from the app cache with no request. Something is on screen in under 1 second.
2. **Top of the page first.** The one sentence and the tiles, then charts. Tables, thumbnails and folded blocks load when scrolled to or opened.
3. **One request per screen.** Each screen has one payload built on the server, with a hard cap of 6. The meeting brand step goes from 13 to 0.
4. **Code split by page.** The meeting runner, Studio, the creator app and buyer tools load when first opened. A client never downloads team tools.

Cache:
5. **Closed periods are frozen.** Last week is built once (Monday 5am) as one snapshot per brand per period. Opening it never calls Triple Whale, Meta, GA4, Google or Klaviyo, and it never expires.
6. **Show the last copy at once, refresh behind it.** Every number carries "as of 5:02am". Nothing refreshes by surprise mid-meeting.
7. **The cache survives a reload.** It is kept in browser storage, keyed by brand and period.
8. **A write clears only what it changed.** Typing a note clears nothing. Changing a budget clears that campaign.

Never refetch on return:
9. **Leaving and coming back costs nothing.** Same step, same scroll, same data. Back never fires a request.
10. **Nothing opens a new tab from a meeting.** Ads, campaigns, cards and the pre-read open as a sheet over the meeting.
11. **Live means asked for.** Live Meta budgets load only when the Moves list opens or a budget is about to change, for that brand only.

Meetings and media:
12. **A meeting is ready before it starts.** Locus loads every snapshot 10 minutes before. A late source shows its last time, never a spinner on a call.
13. **Pictures are small and late.** Thumbnails at 600px, loaded in view. Videos show a poster and load on tap.
14. **No blank "Loading".** A skeleton with the last known numbers.
15. **A tested budget.** Before each release, the team meeting on a slow-laptop setting must paint in under 2 seconds and change steps in under 0.2 seconds, or it does not ship.

### 6. The screens this needs (minimal)

| # | Screen | New or changed | Notes |
|---|---|---|---|
| 1 | Brand pre-read / report | New. Mock exists (MeetingPreRead) | One page. Week / Month / Quarter. Team and client view of the same page |
| 2 | Meetings: this week | Changed (Clients > Meetings > Today) | Each meeting's agenda state: drafted, sent, who has filled three lines, pre-flight passed. Edit and send the agenda here |
| 3 | Team meeting runner | Changed | 6 screens from round 7: Scoreboard, Promises, Brand decide, Pipeline, Learned, Close |
| 4 | Client meeting runner | Changed | 6 steps across the top. No timer |
| 5 | Creative meeting runner | New, small | Reuses Pipeline and Learned. Adds Briefs and Load. Replaces the creative kickoff screen |
| 6 | Creator call runner | Exists | Keep. Remove the approvals step |
| 7 | Add to Monday sheet | New, small | One sheet used on every page, plus the Slack message door |
| 8 | Reports list | Changed | One list, filter by type and brand |
| 9 | One-off page | Exists | `r.html?t=` public link |

Nine screens: two fully new, two small. Not needed: an agenda page of its own, a monthly meeting screen, a quarterly report builder, a daily report page.

### Not verified

- Nothing was opened in a browser or in Locus live. No speed was timed and no profile was run. Request counts are from code; whether each reaches a third party live or a Locus table was not traced.
- Which reload cause Cole actually hit, and what froze his computer on Nov 23, are my reading of the code.
- Thumbnail requests per brand step were not counted.
- Files are served compressed, so 5.2 MB is what the browser runs, not what it downloads. Download size was not measured.
- Meeting times, client slots, the team check-in channel's name, and whether one creative channel exists come from memory notes or were not checked. Cole's calendar and Slack were not opened.
- Whether a weekly creative team meeting happens today outside Locus, and the team's time zones. The Tuesday slot is my pick.
- That Triple Whale data is complete by 5am Monday for every brand.
- Whether the model-written report summary still shows on a page a client can open.
- The check thresholds, the caps, the send times and every timer choice are my proposals. None is tested.
- Sending the client the page before the meeting reverses round 5 and needs Cole's yes.
- Month targets per brand and a place to store rechecks are still open from round 7.
- The mocks MeetingPreRead and MeetingScoreboard were seen in the file list only, not read.