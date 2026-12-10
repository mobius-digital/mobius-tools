# Round 14: Routines (the automations feature for the new Locus)

Date: 2026-11-25. Read only. No code, setting, Slack post or live system was changed. Never commit this file (the repo is public). Fact checked the same day by a second reader: 12 claims re-read at the source, 7 corrected (list under the six lines).

## The answer in six lines

1. Your "little rules" are hard-coded [Checked: VERIFIED]. Each one is its own file with an on/off switch and a few numbers per brand. What it does, who hears and where it lands cannot be changed without a developer. That is the gap this feature fills.
2. Build one thing called **Routines**: "When this happens, if this is true, do this, and tell these people this way." Every old rule becomes a ready template inside it that anyone can switch off, copy or change.
3. A person sets one up in under a minute by picking a template and changing the underlined words in one sentence. No canvas, no boxes and arrows. That is how Asana, Notion and HubSpot get non-technical people through it.
4. Where it lands is each person's own choice: home list, bell, Slack DM, email, or the morning read, with a time of day and quiet hours. Slack becomes one option, not the product. "Tell me only if it is missing" is a built-in choice.
5. Money rule: a routine may propose a spend change. It never makes one without a tap unless the owner turns that on for that one routine, and then only for turning things off. Numbers cost nothing to pull; only steps that ask the AI to read or write draw from the AI allowance.
6. Reports, the AI creative check at review, personal reminders and the daily plan are all the same engine with different templates. About 5 weeks of build in 8 stages, starting after Dec 1. None of it touches a Black Friday file before then.

How to read marks: **VERIFIED** = I read the file line or the page today. **NOT VERIFIED** = nobody confirmed it. AH = `account-health/worker/src/`.

### Fact check: the 12 claims you would act on

Each was re-read at the source on 2026-11-25, a different way from the first pass where possible. The same tag sits beside the claim below.

| # | Claim | Result |
|---|---|---|
| 1 | The test minimum reminder is hard coded with three numbers per brand (7 days, $150, 25 percent) | [Checked: VERIFIED] AH/minoff.js:1-20, switch at :34, AH/asana-brand.js:737. It looks each hour but posts once a day per brand |
| 2 | The daily plan nudge is fixed at 4 hours and the fallback list is four names typed into the code | [Checked: VERIFIED] AH/checkin.js:32-37 (Noma, Ahsan, William, Ravo), :49, :747 |
| 3 | One "tell me if" rule is live and zero scheduled questions exist | [Checked: VERIFIED] live GET /api/alerts (Lucky MER under 1.50x over 7 days, last fired Nov 19) and GET /api/ask/schedules (empty, cap 10 a day) |
| 4 | Every automatic post is called from one hourly job at worker.js:7969-8110 | [Checked: CORRECTED] the job runs from :7969 to :8144, and about 50 named jobs sit in it. "About 30 that post" is round 8's count and was not re-counted |
| 5 | A budget change over 50 percent in one step is refused, and every change gets a Change Log line and a 24 hour undo | [Checked: VERIFIED] AH/metawrite.js:43, :361, :238; minoff.js:11-13. One gap: a budget typed on a Locus screen is sent as "big" and skips the rule (metawrite.js:1260), so a routine's proposal must not use that path |
| 6 | Two things already act with no tap: a sale's end turns its ads off, and a card approves itself after 24 hours | [Checked: VERIFIED] AH/worker.js:8109-8110, drops.js:177; checkin.js:50, :777-783 |
| 7 | An hourly and a 5 minute timer both exist | [Checked: CORRECTED] both are set (wrangler.toml:17, worker.js:7978, :7989). A note in the code says the 5 minute one "has not fired since 2026-10-23" (worker.js:8107). The outage monitor runs only on it (worker.js:7981) and round 8 saw it post on Nov 23, so that note looks out of date. NOT VERIFIED live today. Prove it before any plan promises "every 5 minutes" |
| 8 | The one sentence at the top of the weekly report is written by AI | [Checked: CORRECTED] it is plain code that compares two numbers (AH/clientpost.js:139). No AI, no cost. That block is free |
| 9 | A new file version moves a card to Review at prodwork.js:860 | [Checked: CORRECTED] the upload is at prodwork.js:1115 and only moves a card that is in Brief or Making. Line 860 is "sent to the client" |
| 10 | The menu needs a "bolt" icon, and reminders start from My day for any login | [Checked: CORRECTED] icons.js has no bolt (read today; pulse, swap and sparkle exist). My day is a team page: clients do not have it on desktop or phone (menu.js:124, :181-186) |
| 11 | Round 13 accepted Brand $299 and Agency $499 plus $79 a brand | [Checked: CORRECTED] Agency $499 includes 5 brands; $79 starts at brand 6 (round13/billing.md:17-19). Agency Pro $999 is round12/PLAN.md:163. This file's three tiers also disagree with round14/tiers.md, which says one price per edition and no limit on rules |
| 12 | What the other tools do and charge | [Checked: CORRECTED] Zapier Pro is $19.99 only when paid yearly; month to month it is $29.99 (zapier.com/pricing, read today). HubSpot 90 day log, Klaviyo Draft, Manual, Live, and Linear's plan and out-of-office skip were all re-read and are right |

---

## 1. Your question first: are the old rules hard coded or adjustable?

Hard coded, with small dials. Detail:

| Your rule | Where it lives | What you can change today | What you cannot |
|---|---|---|---|
| Reminder to take a test minimum off | AH/minoff.js (whole file is this one rule). Looks each hour from the morning hour and posts once a day per brand: one Slack reply with a "Take it off" button. [Checked: VERIFIED] minoff.js:1-20, :64 | On or off for everyone (`minOffPost`). Per brand: days before it is due (`min_days`, default 7), the judge spend (150), the cap percent (25). [Checked: VERIFIED] asana-brand.js:737, switch at minoff.js:34 | Who is told, where (it is always the brand's internal Slack thread), the wording, the hour, or turning it off for one brand only |
| A minimum on every launched ad | I found no code that sets a minimum at launch. launch.js has no minimum in it. VERIFIED by search today. It is done by hand or by the buying playbook | Nothing: it is a habit, not a setting | n/a. Note your own Nov 12 rule ("never add a minimum to push a set") already retired most of this |
| The daily plan you ask the team for | AH/checkin.js. One post a weekday in #daily-checkin, a form per role, a DM 4 hours later to anyone with no plan. [Checked: VERIFIED] checkin.js:1-22, :49, :738-747 | On or off (`checkinPost`), the channel, the list of people (a settings row; the fallback list of four names is typed into the code at checkin.js:32) | Whether you hear about every plan or only missing ones (there is no such choice), the nudge delay (4 hours, fixed), delivery outside Slack |
| "Tell me if" number alerts | AH/alerts.js, table `p_alert`. This one IS a small rule builder already: brand, metric, window, above or below, hour, channel, who to tag. VERIFIED alerts.js:1-50 | All of it | It only knows numbers, and only posts to Slack. One live rule exists today (Lucky MER under 1.50x over 7 days). [Checked: VERIFIED] live `/api/alerts` today |
| Scheduled questions and reports | AH/askschedule.js, table `p_ask_schedule`. Daily, weekdays, Monday or the 1st, at an hour, to an internal Slack channel. VERIFIED askschedule.js:1-45 | All of it | Slack only, internal only. Zero exist today. [Checked: VERIFIED] live `/api/ask/schedules` today |
| Everything else (about 30 automatic posts) | One file each, all called from one hourly job. [Checked: CORRECTED] the job is worker.js:7969-8144 and holds about 50 named jobs; not all of them post. The full list with a keep or cut verdict is in round8/alerts.md and is not repeated here | Mostly an on/off switch each | Same as above |

So Locus already has the parts of a rule engine three times over (alerts, schedules, and thirty single-purpose jobs). It has no one place to see them, change them or choose where they land. There is also no shared list of "things that happened": each job looks at the data itself every hour. The only event table is `p_card_event` for production cards. VERIFIED by search today (boardauto.js:50).

---

## 2. How others do it: what a marketer can set up in under a minute

Only what is new here. Triple Whale Moby is covered in round13/moby.md and left out.

| Tool | How you build one | The idea worth taking | Source |
|---|---|---|---|
| Asana rules | Customize, Add rule. A trigger paired with one or more actions. A library of ready rules you apply or change | **Start from a gallery, not a blank page.** One trigger, several actions | VERIFIED https://asana.com/features/workflow-automation/rules. Help articles on triggers and run history would not load today: NOT VERIFIED |
| Notion database automations | Lightning icon, New automation, add trigger, add action, Create. Triggers: page added, property edited, every (day, week, month). Actions include notify a person, send mail, send Slack, edit a property | **Five clicks, three trigger kinds.** A schedule is just another trigger. "Any of these" or "all of these" | VERIFIED https://www.notion.com/help/database-automations |
| HubSpot workflows | Create workflow: from scratch, from a template, or describe it to the AI as "When [this happens], then [do this]". Review screen before "Turn on". Action log kept 90 days, enrollment history 6 months | **The sentence shape.** A review step before on. A run log with a stated keep time | [Checked: VERIFIED] https://knowledge.hubspot.com/workflows/create-workflows |
| Klaviyo flows | Pick from the flow library or start blank. Trigger, filters, delays, splits. Every step is **Draft**, **Manual** (queued in "Needs review", a person sends or cancels) or **Live** | **Three states per routine.** "Manual" is exactly our "waits for a tap" | [Checked: VERIFIED] https://help.klaviyo.com/hc/en-us/articles/115002774932 |
| Zapier | Build, test each step with sample data, publish. Priced by "tasks": only successful action steps count. Triggers, filters and delays are free. Free plan 100 tasks a month. Pro with 750 tasks is $19.99 a month paid yearly, $29.99 month to month | **Test before on. Charge for the costly step only, never for checking** | [Checked: CORRECTED price] https://zapier.com/pricing read today. The Create Zaps help page was not re-read |
| Linear triage rules | Filter on a new item's properties, then set team, status, owner, label, project, priority. Rules run top down. Business and Enterprise plans. A rotation skips people who are out | **Rules are filters, not flowcharts.** Skip people who are out today | [Checked: VERIFIED] https://linear.app/docs/triage |
| Motion (creative analytics) | The Slack button on reports was retired. Now you ask its assistant in plain words: what, which numbers, which channel, how often. It confirms one destination, then saves a "routine" you can list, pause, edit or delete by asking | **Describe it in words, confirm where it goes.** They also call them routines | VERIFIED https://help.motionapp.com/en/articles/15861387-sending-automated-reports-to-slack-with-runneth |

What all of them agree on, and what we copy:

1. A gallery of ready ones first. Blank page second.
2. One sentence: When, If, Do. Not a diagram.
3. A test or first run you can look at before it is on.
4. A state between off and on where a person must press go.
5. A log of every run.
6. Checking is free. Costly steps are counted.

What none of them have, and what makes ours worth paying for: **the person who receives it chooses how it reaches them**, the triggers already know marketing (a card hit Review, a sale ends tomorrow, MER fell under the line), and a change to spend arrives as one tap with an undo.

---

## 3. The design

### The sentence

Every routine reads as one sentence with underlined parts you tap to change:

> **When** a production card moves to Review, **if** the brand is any brand, **do** run the creative check, **then tell** the card's maker **in** their own way.

Four parts: When (one trigger), If (zero or more conditions), Do (one or more actions), Tell (who, and the default way).

Each routine has one of three states, taken from Klaviyo:

| State | Means |
|---|---|
| Draft | Saved. Does nothing. "Test it now" shows what it would have done on yesterday's data |
| Ask first | Runs. Anything it wants to send to a client or change in an ad account waits for a tap |
| On | Runs and finishes by itself. Not offered for spend changes unless the owner allows it (see Actions) |

### Triggers: only things Locus really knows about today

Every row is something the code already notices. "New" in the last column means the code notices it but does not write it down as an event, so stage 0 of the build adds that one line.

| # | When... | Where the code knows it today | Mark |
|---|---|---|---|
| 1 | a production card moves to a stage (Brief, Making, Review, Ready, Scheduled, Live, Off) | production.js:25 (the seven columns), :179 (the move to Review already fires a hook) | VERIFIED |
| 2 | a new file version lands on a card | prodwork.js:1115 (an upload moves a card in Brief or Making to Review) | [Checked: CORRECTED] was cited as :860, which is "sent to the client" |
| 3 | a card is approved, or sent back with notes | prodwork.js:758 (status review, approved, changes); checkin.js:647 | VERIFIED |
| 4 | a card has sat in a stage for N days | production.js:328 (stale cards) | VERIFIED |
| 5 | ads are loaded into Meta from Locus | table `p_launch`, launch.js:53 | VERIFIED |
| 6 | an ad goes live, or goes off, in Meta | boardauto.js:686, :224 and table `p_card_event` :50 | VERIFIED |
| 7 | Locus makes a suggestion (scale, cut, trim, refresh, a creator move) | tables `p_buyer_state` buyerlist.js:115 and `p_buyer_decision` :516; creatorengine.js:334 | VERIFIED |
| 8 | someone changes an ad account through Locus | table `activities`, metawrite.js:238 | VERIFIED |
| 9 | a number crosses a line: sales, orders, new customers, spend, MER, CPA, ROAS, CPM, AOV, Meta spend, days of stock | alerts.js:294; the 11 metrics are alerts.js:73-86 and came back from live `/api/alerts` today | [Checked: VERIFIED] |
| 10 | spend is far below a normal day, or zero | worker.js:7119 (the delivery check) | VERIFIED |
| 11 | a report is drafted, is sent, or is still unsent at noon | worker.js:5209, :5179, :6977 | VERIFIED |
| 12 | a daily plan is posted, or is missing by a set hour | checkin.js:738-747 | VERIFIED |
| 13 | a connection or the nightly sync is failing; a platform is down | strategist.js:833; smoke.js:413; pulse.js:108 | VERIFIED |
| 14 | a calendar date: goes live tomorrow, a week out, ended; a drop's end date passed or its stock hit zero | calendar.js:483; drops.js:177 and table `p_drop` :40 | VERIFIED |
| 15 | a schedule: every day, every weekday, every Monday, the 1st, at an hour | askschedule.js (cadences); hourly and 5 minute timers are set, wrangler.toml:17 | [Checked: CORRECTED] the 5 minute timer is set but NOT VERIFIED firing today (check 7 at the top) |
| 16 | a client sends a request or replies | table `p_request`, requests.js:39, :132 | VERIFIED |
| 17 | a meeting ends and its notes are ready; a task is due or late | meetings.js:257; actions.js:305 | VERIFIED |
| 18 | creator videos are waiting for review | trybe.js:933 | VERIFIED |
| 19 | a test minimum is due off | minoff.js:64, asana-brand.js:883-901 | VERIFIED |
| 20 | an email or SMS number crosses a line (campaign sent, flow revenue, list growth) | Locus reads Klaviyo, but no email metric is in the live alert list today | NOT VERIFIED which email numbers are stored per day. Needs a look before the email templates are promised |

Not offered as triggers: anything Locus would have to guess (a "bad" ad, a "tired" creative with no rule behind it), and anything from text a stranger wrote (a Slack message from a client, an email body). Outside text can be read by a step, never obeyed. This follows round13/ai-audit.md section 6.

### Conditions (the "if")

Kept to a short pick list. No formulas.

- Brand is: this one, these, any, or "my brands".
- The stage, the platform, the campaign or ad set name contains.
- A number is over or under: a fixed number, the brand's goal, a normal day at this hour (all three exist today in alerts.js. VERIFIED).
- It is a weekday, a weekend, or a sale week.
- **Nothing happened by** a time (the "only if missing" test: no plan by 10am, no file in 3 days, no reply in 24 hours).
- The person is not marked out today (taken from Linear).
- Not already told about this same thing: the fixed repeat rule from Nov 20 (the due day, +1, +3, +7, then quiet) applies to every routine and is not a setting.

### Actions (the "do")

| Action | What it does | Costs AI? | Needs a tap? |
|---|---|---|---|
| Tell someone | A row with one button, sent the receiver's way | No | No |
| Put it on a list | A task on a person's home list with a due day | No | No |
| Remind me | The same, for yourself only | No | No |
| Move or assign a card | Moves a production card or sets its owner | No | No |
| Run a check | A fixed check with no AI: a number, a date, a missing thing | No | No |
| Ask Locus to look | An AI read: the creative check, "why did MER fall", a written line for a report | Yes | No, it only writes |
| Draft a report | Builds a report from blocks and holds it as a draft | Only the written blocks | Send to a client is a tap unless the owner sets that report to send itself |
| Draft a client message | Writes it, holds it for the brand owner | Yes | Always (your "draft before client send" rule) |
| Propose a change | Pause, turn on, budget, cap, test minimum. Arrives as a card: old value, new value, why, Yes, No, Undo for 24 hours | No | **Yes by default** |
| Wait | Wait N hours or until a time, then go on | No | No |

The money rule, stated once:

- A routine never changes spend with no tap by default.
- The owner (not an admin, not a client) can set one routine to "Do it without asking". That switch is offered only for actions that **stop** spend: pause an ad, take a minimum off. Never for a raise, never for turning something on.
- Even then the house limits still apply because the change goes through the same door as a hand change: the 50 percent step rule ([Checked: VERIFIED] metawrite.js:43, :361), the Change Log line and the 24 hour undo (VERIFIED metawrite.js:238 and minoff.js:11-13). A routine's proposal must never carry the "big" mark that the budget screen adds (metawrite.js:1260), or the step rule is skipped.
- Two things already act with no tap today and you should know it: a drop whose end date passed turns its tagged ads off and locks them ([Checked: VERIFIED] worker.js:8109-8110, drops.js:177), and a card sent for review is approved by itself after 24 hours with no notes ([Checked: VERIFIED] checkin.js:50, :777-783). Both become visible templates you can switch to "Ask first".

### Delivery: a first-class choice, per person

Round 10 already designed the bell, My day, the notification grid, quiet hours and the daily summary (round10/people-tasks.md sections 1 to 3). Not repeated. What Routines adds on top:

**Two layers, and the person wins.**

1. The routine names **who**: me, a named person, a role on the brand (the buyer, the strategist, the card's maker, the brand owner), the whole team, a channel, or the client's contacts.
2. Each receiver decides **how**, per routine or per kind:

| Choice | Meaning |
|---|---|
| Right away | It reaches me now, by my chosen ways |
| In my morning read | Held and folded into my one daily summary at my hour |
| Only if missing | I hear nothing when it went as planned. I hear when it did not |
| One line a day | All runs of this routine rolled into one row at a time I pick |
| Mute | It still happens and still shows in the run log. It never reaches me |

Ways: home list (My day), the bell, Slack DM, email, phone push, the morning read. The bell is always on because it is the record.

**Rules that make this safe:**

- A "needs your tap" on money, and an outage, cannot be muted below the bell.
- Quiet hours hold everything except what the person allowed through. Held rows arrive inside the next morning read, not as a burst.
- A channel post (Slack channel or a client channel) is a separate, explicit action on the routine. It is off in every template. This is the cure for "used entirely through Slack": channels stop being the default.
- If Slack is not connected at all, nothing breaks. Everything lands in the app and by email. Slack is then an add-on: a place to get a DM and to ask the assistant.
- Clients get three ways only: the bell, email, and their brand's channel if the agency chose one.
- The owner can see, for any person, "what reaches them and how" on one screen, and can set the starting defaults for a new teammate. The owner cannot silence a person's own reminders.

**The daily plan, as the example you gave:**

- Routine: every weekday at each person's morning hour, ask for today's plan (a short form in the app; the Slack button stays for those who like it).
- Each teammate's own setting: where the ask reaches them.
- Your setting on the same routine: Right away (each plan as it is posted), One line a day (at 10am: "5 of 6 plans are in. Ravo is missing"), **Only if missing** (default for the owner), or Mute.
- Today the nudge goes to the late person 4 hours after the post and you have no choice at all. VERIFIED checkin.js:49, :747.

### Personal reminders

Any teammate, from the "+" on My day or by asking the assistant. [Checked: CORRECTED] My day is a team page in v5 (menu.js:124); a client's reminder would have to start from the bell, which every login has (menu.js:125). Example: "Remind me Thursday 9am to check the Dartee banner."

- One line of text, a time or a date, optional brand, optional repeat (every weekday, every Monday, the 1st).
- "Remind me when": pick any trigger from the list above that the person is allowed to see. "Remind me when card 412 reaches Ready."
- Lands the person's own way. Private by default. Not counted against any plan limit.
- It is a routine with one receiver. No new engine.

### Custom reports are a kind of routine

The round 12 plan says to skip a drag and drop report builder and keep the fixed report (VERIFIED round12/PLAN.md:171). This keeps that. It is not a canvas. It is a **pick list of blocks in an order**, a schedule and an audience.

| Part | Choices |
|---|---|
| Blocks | Tick the ones you want, drag to reorder. About 18 to start (list below) |
| Covers | One brand, some brands, all brands. Yesterday, last week, month so far, last month, a sale window |
| Schedule | Any schedule trigger. Or "when a meeting is 1 hour away" |
| Audience | Team, named people, the client's contacts. Each receiver still chooses their way |
| Sending | Draft for me to check (default), or send itself, or send itself unless a number looks wrong (then hold and tell me) |
| Look | The agency's logo and colour for client reports (white label level from round13/billing.md) |

Starting blocks. "Free" means no AI is called.

| Block | Free? | Exists today? |
|---|---|---|
| One sentence on the period | Free | Yes, weekly report (worker.js:3459 calls clientpost.js:139). [Checked: CORRECTED] it is plain code, not AI |
| Sales against plan | Free | Yes, client daily. VERIFIED in round8/alerts.md sample |
| Spend, MER, new customer MER | Free | Yes |
| Profit after costs | Free | Partly: reports ignore fixed costs today (round13/costs.md) |
| Each platform side by side | Free | Yes (v5 page reads live data) |
| Top ads with pictures | Free | Yes |
| What we changed in your ads | Free | Yes (worker.js:3461, the Change Log) |
| What we learned from tests | AI | Yes, as a page |
| Production: made, in review, going live | Free | Yes |
| Creator videos: in, approved, live | Free | Yes |
| Email and SMS snapshot | Free | Yes as a page; as a report block NOT VERIFIED |
| Calendar: next two weeks | Free | Yes (worker.js:3453) |
| Stock running low | Free | Yes |
| Promises from the last meeting, done or not | Free | Yes (tasks from calls) |
| Team scoreboard: plans posted, cards moved, late items | Free | Parts exist; the block is new |
| Open client requests | Free | Yes |
| A question you write, answered each time | AI | Yes (scheduled question) |
| A note you type | Free | New |

Two templates ship with it:

- **Agency meeting report.** Monday, one hour before the team meeting, all brands, to the team. Blocks: scoreboard, one row per brand (sales against plan, MER, one sentence), promises from last week, production pipeline, who is waiting on a client, calendar. This replaces the Monday briefing that was wrong on Nov 22 (round8/alerts.md B23).
- **Brand weekly.** Monday at the brand's hour, one brand, to the client. Blocks: the sentence, sales against plan, spend and MER, top ads, what we changed, calendar. This is today's weekly report rebuilt from blocks, so a client who wants profit left off just has that block unticked.

Reports stay where they are in the menu. "New report" on that page opens the same builder with the report blocks showing.

### The AI creative check at review

Runs when a card reaches Review, before any person looks (trigger 1 or 2). It writes a short list on the card. It never blocks, never rejects, never moves the card. Nothing like it exists in the code today. VERIFIED by search (the only "look at it" step is for images Locus itself makes, stratmake.js:283).

Each line is one of three marks: **Fine**, **Look at this** (with the cropped spot and the reason), **Could not check** (with why). "Could not check" is shown, never hidden, so a pass never means more than it does.

What it can check reliably, and how:

| Check | How it is done | Why it can be trusted |
|---|---|---|
| Size, shape, sharpness | Read the file: pixels, ratio, length, file size against the placement | Plain measurement. No AI |
| Ad number and file name | Compare to the card and the naming rule (launch.js:14) | Plain text match |
| Spelling of words on the ad | Pull the words off the image, then a dictionary plus the brand's own word list (product names, slogans, people) | Good on clear type. See limits below |
| Product names against the catalog | Compare every product word on the ad, in the headline and in the caption to the store's live product list and the brief on the card | Text match against a real list. Catches a renamed or discontinued product |
| Price against the store | Compare any price on the ad to the store's price now | Text and number match |
| Offer and dates against the live offer | Compare dates and offer words on the ad to the offer and calendar entry in Locus | Number and date match. This is the exact miss from this month: ads that said "Nov 1 to 16" on a sale running to Nov 20, and "Nov 27" on a Nov 26 start |
| Banned and must-pair words per brand | A list per brand: never say X; X must come with Y (Ice & Gold: "18k gold" must be followed by "PVD") | Text rule. Exact |
| Headline length | Count the characters against the brand's limit (your 32 character sale rule) | Counting |
| Safe zones | Get the box around each block of text from a text-reading tool that returns positions in pixels, then plain arithmetic against the placement's safe area. The safe area per placement is a setting | Reliable only if the boxes come from a tool that measures. A chat model asked "is this in the safe zone" guesses. Do not ship the guess |
| Captions present on a video | Check sampled frames for caption text | Good at present or absent |

What it cannot do, and must say so:

- Judge whether the ad is good, on brand, or will work.
- Tell whether a person is real or AI made. It gets this wrong too often to act on.
- Tell whether a product in a photo is the right colour, the right model, or cut off in a way that matters (a club cut at the shaft). It can flag "something touches the edge". A person decides.
- Read script fonts, very small type, or type on a busy photo with confidence. Those lines come back "Could not check".
- Catch a mistake that flashes for a few frames in a video. It samples frames.
- Know a claim is true. It can only match words to the brand's list.
- Check an offer that is not in Locus with dates. No offer on file means "Could not check".
- Clear music, likeness or legal use.

Before it goes on for the team: run it over 50 past cards where a person caught a mistake and 50 that were clean, and count misses and false alarms. If it flags more than about one clean card in five, people will stop reading it. That bar is my opinion, not a measured number.

One decision it forces: a card with an open "Look at this" should not be approved by the 24 hour timer. See the owner questions.

---

## 4. Twenty five ready templates

Each is one sentence, on or off with one switch, and changeable. "(tap)" = arrives as a proposal.

**Ads**

1. When a test minimum has been on 7 days or the test is judged, propose taking it off and tell the buyer. (tap) *Old rule: minoff.js.*
2. When MER over the last 7 days falls under the brand's goal, tell the brand owner.
3. When a live brand has spent nothing for 3 hours in the day, tell the buyer and the owner right away.
4. When an ad has spent 3 times the goal with no sale and is past its wait window, propose pausing it. (tap)
5. When ads are loaded into Meta, put "check they are spending" on the buyer's list for the next morning.
6. When a sale's end date passes, propose turning off every ad tagged for it. (tap) *Today this happens with no tap: drops.js.*
7. When Locus has suggestions waiting for a brand, give the buyer one line a day with the count, never one per ad.

**Production**

8. When a card moves to Review, run the creative check and tell the maker what it found.
9. When a card is sent back, tell its maker right away with the notes.
10. When a card has sat in Making for 5 days, tell the maker, then the brand owner 2 days later.
11. When a card reaches Ready and is not in Meta after 2 days, put "load it" on the buyer's list.
12. When something goes live tomorrow on the calendar and its ads are not Ready, tell the strategist.
13. When creator videos have waited 2 days for review, give the reviewer one line a day with the count.

**Email and SMS** (need trigger 20 confirmed first)

14. When a sale starts tomorrow and no campaign is scheduled for it, tell the email owner.
15. When a flow's weekly revenue falls by half against its normal week, tell the email owner.
16. Every Monday, put "plan this week's sends" on the email owner's list with the calendar attached.

**Reports**

17. Every Monday before the team meeting, draft the Agency meeting report and tell the team it is ready.
18. Every Monday at the brand's hour, draft the Brand weekly and hold it for the brand owner to send.
19. On the 1st, draft last month's report for each brand.
20. When a client report is still unsent at noon, tell the brand owner, and only then.
21. Every weekday at my hour, send me my morning read: what needs me, what changed, nothing else.

**Team**

22. Every weekday, ask each person for today's plan; tell the owner only if one is missing by 10am. *Old rule: checkin.js.*
23. When a client sends a request or replies, tell the brand owner right away, quiet hours or not.
24. When a meeting ends, put each promise on its owner's list with the day it is due.
25. When a connection a person can fix is failing (a client must reconnect), tell the brand owner once, with the first step. Never for a rate limit.

---

## 5. Data model: new tables only

Nothing existing is altered. Every table carries `org_id` from day one so it is ready for a second customer (round13/billing.md step 0).

| Table | One row is | Main fields |
|---|---|---|
| `event` | One thing that happened | id, org_id, brand_id, type (card_moved, ads_loaded, number_crossed, plan_posted...), object_type, object_id, at, actor, data (small JSON), dedupe_key |
| `routine` | One routine | id, org_id, scope (org, brand, person), brand_id or "all", owner_person, name, template_key, kind (rule, report, check, reminder), trigger, conditions, actions, audience (all JSON), state (draft, ask_first, on, paused), may_act_alone (0 or 1, owner only), next_due_at, last_run_at, last_status, created_by, version |
| `routine_run` | One run: the run log | id, routine_id, org_id, brand_id, event_id, started_at, finished_at, result (done, skipped, held, waiting_for_tap, failed, over_limit), why (plain words), did (JSON list of actions and their results), ai_usd, change_ref (the Change Log id when it changed an ad), tapped_by, tapped_at |
| `routine_sub` | One person's choice for one routine | routine_id, person_id, mode (now, morning_read, only_if_missing, daily_line, mute), ways (bell, slack, email, push), at_hour |
| `notice` | One row in a person's home list and bell | id, org_id, person_id, brand_id, run_id, kind, title, button (JSON), state (open, done, snoozed, expired), due_at, repeat_step, sent (JSON: which ways, when) |
| `person_delivery` | A person's defaults | person_id, time zone, morning read hour and days, quiet from and to, what may break quiet hours, default ways per kind |
| `creative_check` | One check of one file version | id, card_id, file_id, version, lines (JSON: key, mark, reason, crop box), ai_usd, at, overruled_by, overruled_why |
| `brand_word_rule` | One wording rule for a brand | brand_id, kind (never_say, must_pair, own_word, safe_zone, headline_max), text, pair_text, note, added_by |

Notes:

- A report definition is a `routine` with kind report; its blocks sit in `actions`. The drafted report goes into the reports store that exists today. No second report system.
- A reminder is a `routine` with scope person and one receiver.
- `event` is written by one new line at each of about a dozen places that already know the thing happened (the trigger table above). Four of those places are Black Friday files (buyerlist.js, metawrite.js, standing.js, season.js), so those lines wait for Dec 1.
- Round 10 designed the bell and My day but named no table. `notice` is that table. round14/assistant-role.md asks for the same "one notice table" in its own build list, so build it once and share it.
- The existing `p_alert` and `p_ask_schedule` tables stay until their rows are copied over, then go read-only.

---

## 6. The run log

One screen per routine and one for the whole org: "Run log".

Each row: when, what set it off (with a link to the card, ad or number), what it did step by step, who it reached and by which way, what waited for a tap and who tapped, what it cost in AI, and if it did nothing, **why** in plain words ("Skipped: Ravo is out today", "Held: quiet hours, goes in the 5am read", "Skipped: already told on Monday, next reminder Thursday").

- It answers the two questions people actually ask: "why did I not hear about this?" and "why did it do that?"
- Kept 90 days on the middle tier (HubSpot keeps action logs 90 days. VERIFIED).
- Any run that changed an ad account links to the Change Log line and its Undo.
- Guards, all visible in the log: one run per routine per thing per day (the dedupe key); a routine that fails 5 times in a row pauses itself and tells its maker; a routine that would send more than 20 rows in an hour holds them as one row ("38 things matched. Open the list"); "working again" messages wait 30 quiet minutes (the Nov 23 outage flapping, round8/alerts.md B24).
- "Test it now" on a draft writes a run marked test: it shows what would have been sent to whom, and sends nothing.

---

## 7. Limits per plan

You said three tiers per edition, built on what costs us most and what helps them most. Round 13 accepted two plans (Brand $299; Agency $499 with 5 brands, then $79 each) and round 12 floated Agency Pro at $999. [Checked: CORRECTED] round13/billing.md:17-19, round12/PLAN.md:163. A sister file this round, round14/tiers.md, recommends the opposite of the table below: one price per edition and no limit on rules or runs. You have to pick one (owner question 9). The table below is a proposal for how Routines would differ across three tiers. Tier names and all numbers are placeholders. NOT VERIFIED against real cost.

What costs us: almost nothing for routines that only read numbers (a database read on a timer we already pay for; the existing schedule code says the same: "read and post only and never call a model". VERIFIED askschedule.js:39-41). What costs is every AI step: a written sentence, a creative check, a drafted message. So:

- **Numbers are never metered.** Any routine made only of free actions runs without a count on every tier. This is your "pulling data should not cost money per question".
- **AI steps draw from the AI allowance** that round13/billing.md already defines (a dollar pool per brand per month with a visible bar). Routines add no second meter.
- What differs by tier is how much of the feature you get, not a tax on using it.

| | Tier 1 | Tier 2 | Tier 3 |
|---|---|---|---|
| Ready templates | All 25 | All 25 | All 25 |
| Routines switched on | 10 | 50 | No limit |
| Change a template or build your own | Change only | Yes | Yes |
| Personal reminders | No limit | No limit | No limit |
| Custom reports | The 2 templates | 10 of your own | No limit, plus your logo and colour |
| Reports that send themselves to a client | No, draft only | Yes | Yes |
| Creative check | Free checks only (size, names, dates, word rules) | Full check, counted against the AI allowance | Full check, larger allowance |
| Propose a change (tap) | Yes | Yes | Yes |
| "Do it without asking" for stop-spend actions | No | No | Yes, owner switch |
| Quickest timer | Daily | Hourly | Every 5 minutes (only once that timer is proven, check 7) |
| Run log kept | 30 days | 90 days | 1 year |
| Describe it in words to the assistant | No | Yes | Yes |

A rough cost for the creative check: one image read by a mid-priced model is likely a few cents. NOT VERIFIED. Measure it on the 100 test cards before a number goes on a pricing page. At the limit a person sees the same kind of sheet as the brand limit: what the plan includes, what the next one adds, never a bare error.

Never limited on any tier: seeing the run log for your own routines, switching a routine off, and anything that tells a person an outage or a waiting tap.

---

## 8. How the old hard-coded rules move into templates

One at a time, each behind the switch it already has, so there is never a day with two copies posting.

| Old thing | Code today | Becomes | How |
|---|---|---|---|
| Test minimum due off | minoff.js, switch `minOffPost` | Template 1 | The judgement (asana-brand.js `testMinimumsDue`) stays as it is and becomes trigger 19. Only the posting moves. Then set `minOffPost` to off |
| Daily check-in and its nudge | checkin.js, switch `checkinPost` | Template 22 | The form and the #daily-checkin thread stay. The "who is missing" part becomes the routine with the owner's Only if missing choice |
| 24 hour auto approve | checkin.js:773 | A visible template, state On | So it can be set to Ask first, or to skip cards with an open check line |
| "Tell me if" alerts | `p_alert` (1 live row) | Number routines (template 2 style) | Copy each row: metric, window, line and receiver map one to one |
| Scheduled questions, tasks, reports, dashboards | `p_ask_schedule` (0 rows) | Schedule routines | Nothing to copy. The five kinds become five actions |
| Action reminders | actions.js:305, switch `actionRemind` | Template 24 plus the fixed repeat rule | |
| Spending well below normal | worker.js:7119 | Template 3, with "zero for 3 hours" as the default line | This is the alert that fired 12 times unanswered (round8/alerts.md B3). As a routine the buyer can mute it for a brand after a planned cut |
| Unsent at noon | worker.js:6977 | Template 20 | |
| Calendar reminders | calendar.js:483, switch `calendarPost` | Template 12 | |
| Creator videos waiting | trybe.js:933 | Template 13 | |
| Connection failing | strategist.js:833 | Template 25 | With the fix from round 8: never for a rate limit |
| Morning card, My work DM, morning line DM | morningcard.js, mywork.js, morning.js | Template 21, the morning read | This is round 8's "one message per person". Routines is how each person chooses its hour and way |
| Drop ended: ads off and locked | drops.js:177 | Template 6 | Stays automatic unless you answer the owner question below otherwise |
| Per brand numbers (7 days, $150, 25 percent) | asana-brand.js:737, in each brand's rules | Stay where they are: Brand settings, Goals | Routines read them. A threshold lives in one place only |
| Client daily, War Room, outage posts | worker.js, standing.js, pulse.js | Not moved now | They are products, not little rules. They can be offered as templates later. The War Room files are not touched |

Order of the move is in the build stages below. The old file is deleted only after its template has run beside it, silently, for a week and the run log matches what the old one posted.

---

## 9. The name

The app's register is plain nouns a marketer already uses: Home, My day, Changes made, Needs you, Suggestions, Load ads.

| Name | For | Against |
|---|---|---|
| **Routines** | Plain. Covers a rule, a report, a reminder and a check without strain. "My routines", "the Monday routine" read naturally | Motion's assistant uses the same word for scheduled Slack reports. A common word, so no clash I can see. Not a trademark check |
| Rules | Shortest. What Asana and Linear say | Already taken in Locus: "Goals and ad rules" and "How we run ads" are the thresholds. Two things called rules would confuse |
| Autopilot | Sells well | Promises the one thing we will not do by default: act with no tap |
| Standing orders | Exact meaning: "do this every time" | Sounds like a bank. Long for a menu |
| When this, do that | Says what it is | A sentence, not a menu word |

Pick: **Routines**. In the builder the three parts are labelled When, If, Do. A report is "a report routine" only in settings; on the Reports page it is just "New report".

---

## 10. Where it sits in the v5 menu

Read today: `profit/v5/menu.js` (188 lines). VERIFIED. Nothing in v5 was edited. Proposed additions, in the file's own format:

**Agency view**, in the group named after the agency (beside Team and Platform status):

```
{ id: 'a-routines', label: 'Routines', icon: 'bolt', who: 'team', tabs: [
  t('running', 'Running'), t('templates', 'Templates'), t('log', 'Run log')] }
```

**Brand view**, in the Reports group after Documents. Team only in the agency edition; shown to the brand's owner in the brand edition:

```
{ id: 'routines', label: 'Routines', icon: 'bolt', who: 'team', tabs: [
  t('running', 'Running'), t('templates', 'Templates'), t('log', 'Run log')] }
```

`bolt` is a new icon that has to be drawn. [Checked: CORRECTED] icons.js has none by that name today; `pulse`, `swap` and `sparkle` exist and any of them works until then. There is no old Locus page behind either, so `legacy` is null.

**Places that already exist and gain a part, with no new menu line:**

| Place in menu.js | What it gains |
|---|---|
| `my-day` (top bar) | "+ Reminder". Rows made by routines show which routine, with "Change how this reaches me" |
| `notifications` (Needs you, Watching, Done today) | Unchanged tabs. Each row links to its routine and its run |
| `profile` > My settings | "How things reach me": my ways, morning read hour, quiet hours, and my choice per routine |
| `reports` and `a-to-send` | "New report" opens the builder with report blocks |
| `production` > Board and `creative-review` | The check list on each card: Fine, Look at this, Could not check |
| `meta`, `google`, `tiktok` > Suggestions | A proposal from a routine arrives here as a suggestion with its source named. One list of things to tap, not two |
| `a-settings` > Sending and notifications | Org defaults: the starting choices for a new teammate, which Slack workspace if any, the email sender |
| `a-settings` > How we run ads; `brand-settings` > Goals | Unchanged. The numbers routines read. Each brand also gets its word rules here (never say, must pair, safe zones) |
| `ask` | "Make a routine that..." drafts one and shows the sentence for a yes. The assistant already has create alert and schedule task actions that end in an approval card. VERIFIED alerts.js:20-21 |

Phone: Routines is under More. Reminders and taps are on My day, which is one of the five phone tabs for the team and agency views. Clients do not have it; their tabs are Home, Ads, Calendar, Requests, More. [Checked: CORRECTED] menu.js:166-187.

Who can do what (fits the fixed roles in round12/editions.md, no permission builder):

| | Owner | Admin | Teammate | Client |
|---|---|---|---|---|
| See routines and the run log for their brands | Yes | Yes | Yes | Their own reminders only |
| Switch a template on or off, build or change one | Yes | Yes | For themselves and brands they run | No |
| Own reminders and own delivery choices | Yes | Yes | Yes | Yes |
| Tap Yes on a proposed spend change | Yes | Yes | If they can already change ads on that brand | No |
| Allow "Do it without asking" | Yes | No | No | No |
| Add a client as a receiver | Yes | Yes | No | n/a |

---

## 11. Build order

Sizes in working days for one builder. Everything starts after Dec 1. "BF" = touches a Black Friday file (buyerlist.js, metawrite.js, standing.js, season.js, desk.js, buyer.js, standingimg.js).

| Stage | What | Size | BF | Done when |
|---|---|---|---|---|
| 0 | The `event` table, and one line writing an event at each of the 12 or so places in the trigger table | 2 days | 4 of the lines, so after Dec 1 | Yesterday's events can be listed for one brand and match what happened |
| 1 | `routine`, `routine_run`, `routine_sub`, `notice`, `person_delivery`. The runner on the existing hourly timer (and the 5 minute one once it is proven to fire). The delivery step with the person's choices, quiet hours and the repeat rule. The Run log page | 5 days | No | A hand-written routine row runs, lands in My day and by Slack DM, and shows in the log with a reason when held |
| 2 | Personal reminders and "How things reach me" in My settings | 2 days | No | Anyone can set a reminder from My day and choose where it lands. Ship this to the team first: it is the part people feel |
| 3 | First templates, moved from old code: daily plan with Only if missing, test minimum off, action reminders, the copied alert row, unsent at noon, zero spend. Each runs silently beside the old one for a week, then the old switch goes off | 4 days | Reads only from BF files | The old Slack posts for these six are off and nobody noticed a gap |
| 4 | The builder in v5: template gallery, the one-sentence editor, Draft, Ask first, On, Test it now | 4 days | No | A teammate who has never seen it switches on a template and changes its receiver in under a minute. Time three people |
| 5 | Reports as routines: the block list, the two templates, audience, schedule, send modes | 5 days | No | The Monday meeting report and one brand weekly go out from blocks, and a block can be unticked for one client |
| 6 | Creative check. First the free checks (size, names, catalog, dates, word rules, headline length). Then spelling. Then safe zones with a tool that returns real positions. Test on 100 past cards before it is on | 6 days | No | On the test cards it catches most planted mistakes and flags fewer than one clean card in five |
| 7 | Remaining templates, proposals arriving in Suggestions with one tap, the owner's "Do it without asking" switch for stop-spend, plan limits and the upgrade sheet | 4 days | Yes (metawrite.js, buyerlist.js) | A proposed pause shows old, new, why, Yes, No, Undo, and lands in the Change Log |
| 8 | "Make a routine that..." through the assistant | 2 days | No | A spoken request becomes a draft sentence the person confirms |

Total: about 34 working days. Stages 0 to 3 (13 days) already remove most of the Slack noise and give every person their own delivery choice. Stages 4 to 6 are what a buyer would pay for.

---

## 12. Decisions only the owner can make

1. Is the name "Routines"? Yes or no.
2. Should any routine ever be allowed to change spend with no tap? My answer: only actions that stop spend, only when you switch it on for that one routine. Yes or no.
3. Sale end dates turn tagged ads off by themselves today. Keep that automatic? Yes or no.
4. Cards approve themselves after 24 hours with no notes. Should a card with an open "Look at this" from the creative check be held instead? Yes or no.
5. Should the creative check be on for every brand from the first day, or start with one brand for two weeks? Yes = every brand.
6. Your default for the daily plan: hear only when one is missing by 10am? Yes or no.
7. Can a teammate build routines for the brands they run, or only owners and admins? Yes = teammates can.
8. Can a routine send a report straight to a client with no check by a person, for brands you choose? Yes or no.
9. Three tiers per edition, with Routines limited as in section 7 (numbers never metered, AI from the allowance)? Yes or no. This reopens the two-plan price accepted in round 13.
10. Is email allowed as a way to reach the team, sent from a product address and not from your Gmail? Yes or no. It needs the mail service decision in round13/infrastructure.md.

---

## 13. What I could not verify

- Asana's help pages for triggers, conditions and run history returned only their menus. The Asana row rests on the product page.
- Zapier's page on filters, paths and run history was not opened. Linear's SLA automations were not on the page I read.
- Which email and SMS numbers Locus stores per day, so the three email templates and trigger 20 are unproven.
- Where a test minimum is first set. I found no code that sets one at launch. It may be set in a place I did not search (the old front end, or by hand in Ads Manager).
- The cost of one creative check, and how well a text-reading tool returns positions on real ad images. Neither was tested. No such tool is chosen.
- The safe area sizes per placement. They must be read from Meta's and TikTok's current pages and stored as settings.
- Whether the 5 minute timer fires today. The code holds one note saying it stopped on Oct 23 and one job that only it runs and that posted on Nov 23.
- Whether the table for the bell should be this file's `notice` or the "one notice table" in round14/assistant-role.md (step 8 of its build list). Same idea, written twice this round. Build one.
- Line numbers in round8/alerts.md that I reused without opening today: only the ones marked VERIFIED above were re-read. The "last 7 days" post counts in that file are from Nov 24, not today.
- Every tier limit and day estimate is my judgement. Nobody was asked what they would pay, and no stage was started.
- Nothing here was run. The design has not been tried against live data.
