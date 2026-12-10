# Round 6: the meeting as it is today, block by block

Date: 2026-11-24. Read only. Nothing was changed anywhere except this file.
"Verified" = read in the code in this worktree at the line given. "Not verified" = from a memory note or an earlier audit, or not opened live. Nothing here was opened in a browser.

Files read: `profit/callscreen.js` (lines 625 to 1460, 1615 to 1662), `account-health/worker/src/callscreen.js` (lines 120 to 320, 420 to 565), `profit/calls.js` (lines 470 to 547), memory notes call-playbook, call-system-rework, call-screens, team-checkin, media-buying-call, how-cole-decides, round4/today.md, round5/meetings.md, and the text of the mocks `MeetingTeam.dc.html` and `MeetingClient.dc.html`.

## The short answers to Cole

1. **Nobody audited your Dartee walk-through and decided against it.** The detail you built round by round on Nov 9 and 10 (rounds 2 to 9) is all still in the live code. The mock simply did not carry it over. The mock's brand step shows 4 tiles, one sales chart, three channel chips and "Said last week" (verified in the mock text, first 5,000 characters only). The live brand step has 8 parts and about 30 blocks. That gap is the thing you noticed.
2. **The steps on the left are a mock invention.** The live runner already puts the steps in one row across the top (`cs-steps`, callscreen.js:1658, verified) with Back / clock / Next in a bar at the bottom (callscreen.js:1660). The left rail came from the round 5 spec ("Left rail = the steps", round5/meetings.md:38). Drop the rail, keep the top row.
3. **What is wrong with the live screen is length, not content.** One brand is one long scroll of all 8 parts. The fix is to cut the same content into steps, one screen each, full width. Nothing below is dropped without a reason stated.
4. **Four things you use are already missing in the live layout** (not only in the mock), and should come back. See "Lost between the old layout and the new one" below.

---

## TEAM MEETING

Runner: `mondaySteps()` callscreen.js:746. Steps today: Scoreboard (5 min), one step per brand (10 min each), Agency (3), Finish (2). With the 9 brands in `ORDER2` (callscreen.js:790) that is 100 minutes on the clock. Brand order is hard coded: Dartee, Bonk, Ice & Gold, Yak, Party Patch (Noma), then Grunk, Lucky, VetriPaws, Speedin (Ahsan). The worker drops paused brands and the test account before the list reaches the screen (account-health callscreen.js:222).

Data for every brand arrives in two loads:
- **The call payload** (`mondayData`, account-health callscreen.js:218 to 270): the frozen weekly report (`readOf`), lead ads spend (`leadsOf`), the Slack plan posts word for word, the plan split into lines by a model (`splitPlan`), open tasks, open client asks, Production cards (Brief, Making, Review, Ready, up to 24), creator winners and Trybe counts.
- **Ten live reads when the brand step opens** (`loadBrand2`, callscreen.js:808 to 827): the Ads page's ad set (`V2.adSet`), live Meta status and budgets (`/api/meta/live`), the Change Log (`/api/activities`), GA4 (`/api/google/website`), Customers (`/api/customers?days=90`), Meta paid funnel (`/api/hub/paid`), Google Ads (`/api/google/ads`), Klaviyo campaigns and flows, the Calendar for 21 days, Trybe videos waiting.

### Scoreboard (`scoreboard2`, callscreen.js:1288)

| Shown | From | What the team does |
|---|---|---|
| One table row per brand: brand name with strategist name, Sales, Spend, MER (and "x without leads" when the brand runs lead ads), a pill on goal / close / under (under = below 75% of goal MER), a pill posted / not posted for the Slack plan, count of open tasks. Tap a row to jump to that brand. | Weekly report totals (Triple Whale, whole store). Goal MER from the report's forecast. Lead spend from `ad_daily` for lead-objective campaigns. | Reads the room in 5 minutes before anyone talks. Sees who did not post a plan. |

### Brand step, part 1: Last week (`lastWeekBlock`, callscreen.js:1042)

| Block | Exactly what is shown | From | What the team does |
|---|---|---|---|
| 1a. "<Brand>: last week" tiles (`tilesHtml`, :633) | Up to 6 tiles: Sales whole store; Ad spend every channel (change shown grey, never good or bad); MER with "on / under the goal" and "Without lead ads: x"; Orders; Cost per new customer; Lead ads (spend, leads, cost per lead). Each with % change and "the week before" value. | Weekly report (Triple Whale). | The opening read: did the store have a good week. |
| 1b. The store funnel (`funnelHtml` to `flowHtml`, :863 to :918) | Headline conversion rate with "was X%". A line of counts: sessions, added to cart, reached checkout, purchased. Then one row per hop (sessions to cart, cart to checkout, checkout to purchase): dark bar this week, light bar last week, the rate, green or red. A step GA4 does not record shows "Not tracked" with the reason, and purchases fall back to Triple Whale orders (the Dartee fix). | GA4 this week and the week before; Triple Whale orders as fallback. | Answers "is it the ads or the site". This is option A that Cole picked on Nov 10. |
| 1c. Customers (`custBlock7`, :1080) | 5 tiles: CAC, New customer AOV (with payback), 90-day LTV (with LTV:CAC), Returning customer orders (returning AOV, share of revenue), Repeat rate (median days to 2nd order). A line chart: spend per customer over time against a red dashed CAC line, with a sentence saying paid back or not. Folded "More on customers": table of first product bought, new customers, bought again, what they bought next; two stacked bars of where first and repeat orders come from. | Locus Customers (`/api/customers`, Triple Whale orders, last 90 days). | Checks whether a high cost per sale is still fine because customers come back. |
| 1d. Last week's changes (`changesHtml`, :1136) | A row of count chips (Raised budget 3, Turned off 5, New ad 2...). Then a list grouped by day: a chip for the kind, a platform dot, the sentence with the money move in bold, who did it (a person, Locus, Claude). Up to 8. Tap one to open the ad or campaign. | Change Log, filtered to what the team did (Meta's own housekeeping removed). | "What did we do last week" before judging the result. Ties a drop to a cut. |
| 1e. Last week's tasks (`todoList`, :712) | Open tasks due by today with a tick box, owner, due or "was due" in red. "N more due later" folded. Only shown when there are any. | Locus Tasks. | Ticks what is done. The loop from last Monday. |

### Part 2: Meta (`metaBlock`, callscreen.js:1167). Shown only if Meta had spend or sales.

| Block | Exactly what is shown | From | What the team does |
|---|---|---|---|
| 2a. Meta results | Attribution dropdown (TW last click, TW first click, TW linear, Platform reported) that drives everything in the Meta part. 4 or 5 tiles: Meta spend, Meta sales with orders, Meta ROAS with a goal pill, Cost per sale (sales ads only, with goal), Lead ads (spend, goal per lead). | Spend from Meta. Sales from Triple Whale under the chosen attribution. Goals from Brand settings. | Is Meta on goal. Switch to first click to see funnel role. |
| 2b. Meta campaigns (`metaTable`, :963) | Table: Campaign, Status switch (On / Off), Budget (tap to edit, "$600/day"), then columns Spend, Sales, ROAS, Cost per sale, CTR, CPM by default, with Order value, Cost per click, Link clicks, Impressions, Frequency, Hook rate, Hold rate behind a Columns button. ROAS / cost per sale / cost per lead cells green or red against goal. Tap a campaign for its ad sets (same columns, own switch and budget), tap an ad set for its ad cards. Sortable. | Ads summed from the ad set; live status and budgets from Meta. | This is the media buying call inside the meeting: budgets, what is on, which set carries the spend. Every change shows before and after, lands in the Change Log, undo for 24 hours (`metaChange`, :840). |
| 2c. Meta ads | Sort by (Spend, Sales, ROAS, Cost per sale, CTR, CPM, Hook, Hold), the top 10 ad cards with thumbnails, "Show all N". Tap a card for every number and its ad set. The sheet has "Turn off" and "Move for the buyer" (Cut / Trim / Scale / Refresh), which adds a line to the recap. | The Ads page's own cards. | Looks at the actual creative. Hands a call to the buyer without doing it on the call. |
| 2d. Meta funnel | One sentence: "N ad views gave N link clicks (x% click rate, y% the week before)". Then the same hop bars: link clicks to cart, cart to checkout, checkout to purchase, this week against last. | Clicks and carts from Meta, purchases from Triple Whale. | Where people who clicked an ad fell off. |
| 2e. The strategist's Meta plan (`planHtml`, :927) | Folded "The post, word for word" (the Slack post). Then one line per batch with Yes / Changes / No buttons, a "what to change" box on Changes, remove, "+ Add a line". A warning when no plan was posted. | Split from the strategist's Post my week by a model, editable. | Cole approves the week's creative. Yes and Changes lines go to the Slack recap and onto the client meeting's "This week". |

### Part 3: Google (`googleBlock`, callscreen.js:1212). Only if Google had spend or sales.

| Block | Shown | From | Use |
|---|---|---|---|
| 3a. Google results | Tiles: Google spend, Google sales (Triple Whale) with orders, Google ROAS, Cost per sale with clicks and cost per click, Click rate with impressions. Folded Google funnel (GA4 paid search visitors). | Google Ads for spend and clicks, Triple Whale for sales. | Is Google pulling its weight. |
| 3b. Google campaigns (`googleTable`, :990) | Table: campaign with type (Search, Shopping, Performance Max...), Status switch, Budget (editable unless shared), Spend, Clicks, CTR, Cost per click, Impressions. Tap a campaign for asset groups, top 8 ads, top 8 search terms. | Google Ads. No sales per campaign (the caption says so). | Budget and pause from the call. Search terms check. |
| 3c. Radhesh's Google plan | Plan lines with Yes / Changes / No. | Radhesh's lines from his Slack post. | Approve or change. |

### Part 4: Amazon (`amazonBlock`, callscreen.js:946). Shown if Amazon had sales or Hamza posted.

| Block | Shown | From | Use |
|---|---|---|---|
| 4a. Amazon results | 3 tiles: Amazon sales, Amazon orders, Average order, each against the week before. Caption says Amazon ad spend is not in Locus yet. | Weekly report's Amazon row (Triple Whale). | A quick read only. |
| 4b. Hamza's Amazon plan | Plan lines with Yes / Changes / No. | Hamza's Post my week. | Approve or change. |

### Part 5: Email (`emailBlock`, callscreen.js:1016). Only if email had sales.

| Block | Shown | From | Use |
|---|---|---|---|
| 5a. Email results | 4 tiles: Email and SMS sales (Triple Whale), Share of store sales, Campaigns sent (N email, N SMS, Klaviyo's revenue count), Flows (top flows revenue). | Triple Whale for sales, Klaviyo for sends. | Did email carry its share. |
| 5b. Folded: campaigns, flows, email funnel | Campaign table (name, email or SMS, date, Sent, Opened, Clicked, Sales by Klaviyo, Per person sent), sortable. Flow table (top 6: Sent, Sales, Per person sent). Email funnel from GA4. | Klaviyo, GA4. | Which send worked. |
| 5c. Email plan | Typed lines of what goes out this week, Yes / Changes / No. | Typed in the meeting. | Agree the week's sends. |

### Part 6: Trybe (`trybeBlock`, callscreen.js:1238). Only for brands with creators, never Lucky.

| Block | Shown | From | Use |
|---|---|---|---|
| 6a. Three tiles | Waiting on a decision, Approved not in an ad yet (with "N waiting over a week"), Sold last 7 days (videos and sales). | Trybe tables. | Size of the backlog. |
| 6b. Creator videos that sold | Cards with thumbnail, sales, spend, creator, product. Tap to open the ad. | `callWinners` (Triple Whale, 7 days). | Who to brief more from. |
| 6c. Videos waiting (`rvList`, :1229) | 9:16 cards that play in place, first 8 then Show all. Per video: Run it / Changes / No, a note box, "Send to Trybe". | `/api/trybe/review`. | Clears the creator review queue in the meeting. Decisions are counted in the recap. |
| 6d. Button | "Open <brand>'s creator meeting". | | Jumps to the creator runner. |

### Part 7: Being made (callscreen.js:1278)

| Block | Shown | From | Use |
|---|---|---|---|
| 7a. Production (`boardPart`, :1248) | Four columns: Brief, Making, Review, Ready to launch, each with a count. Cards: thumbnail, number, title, owner, due (red when late). Tap to open the card here; a Ready card has "Launch to Meta" inside. | Production board. | What creative lands this week, who is late, what can go live now. |
| 7b. Dates coming up (`comingPart`, :1254) | A 3 week Monday to Sunday grid, today outlined, up to 3 chips a day (dashed = not confirmed). Under it a list of up to 8 dates with the offer. | Calendar, next 21 days. | Checks ads exist for the next drop or sale. |

### Part 8: Typed in the meeting (callscreen.js:1279 to 1285)

| Block | Shown | Where it goes on Finish |
|---|---|---|
| 8a. Tasks | One line input: who and when, Enter. Rows with owner and due chips. | Locus Tasks. |
| 8b. What we need from the client | Open asks already sent (with the date asked), then new typed rows. | The client's Requests page. |
| 8c. What we owe the client | Typed rows. | The Slack recap and the client meeting's "What we are sending you". |
| 8d. Moves for the media buyer | Read only list, filled from the ad sheet's "Move for the buyer". Only when there are any. | The Slack recap. |

### Agency (`agency2`, :1293) and Finish (`mondayClose`, :1318)

- Agency: open agency tasks with tick boxes; one line input to add one.
- Finish: a list per brand of what will be made (briefs, to-dos, requests, This week, notes) and the Finish button. `finishCall` (account-health callscreen.js:464) sends tasks to Tasks, client asks to Requests, plan votes, buyer moves, changes made on the call and Trybe counts to each brand's internal Slack recap, and "This week" lines to the next report (written by a model when nobody typed them, :426).
- Always on screen: bottom bar with Back, where you are ("Dartee, brand 1 of 9"), a clock against the step's minutes, a "saved" mark, Next, and one sentence of what Finish will make (`willHtml`, :1627). Top right: Present (full screen, Locus menus hidden) and Old layout.

### Lost between the old layout and the new one (verified by reading both)

The old brand step (`mondayBrand`, :751 to :777) had boxes the Nov 10 layout no longer draws. The worker still accepts them.

| What | Old layout | Live layout today | Verdict |
|---|---|---|---|
| "What to tell the client this week" text box | :775 | Gone. A model writes the lines instead (worker :426). | BRING BACK on the Decide step. Cole sends client words himself. |
| "Notes for the team" text box | :776 | Gone. | BRING BACK as one small box on Decide. |
| Ideas | Worker recap has "Idea:" lines (:454) | No input anywhere. | BRING BACK. Cole's spoken order includes "extra ideas typed" (memory call-system-rework). |
| Best 3 and worst 3 ads by ROAS (`adsHtml`, :664) | Yes | Replaced by the top 10 cards with a sort. | MERGE: default the Meta ads row to "3 best, 3 worst" with Show all. |
| Channel table (spend, sales, ROAS per channel, `chanTable`, :650) | Yes | Gone; each channel is its own part. | BRING BACK as one small strip on Last week. Cole's spoken order: "overview, channel breakdown, click channel = campaigns". |
| One theme line for every brand (:1309) | Yes | Gone from the screen. | KEEP only in Post my week. Not needed in the meeting. |
| Money, ads-or-site pick, live offer (worker :456 to :458) | Never had inputs in layout 2 | Dead fields. | DROP the dead fields. "Ads or site" is answered by the funnel. |

---

## CLIENT MEETING

Default today is one scrolling page with a jump bar of 8 sections, then Finish (`CLIENT3`, :1337; `clientPage`, :1340). It reuses the team pieces with every control removed (`b.client` checks). Payload: `clientData` (account-health callscreen.js:273).

| Section | Exactly what is shown | From | What it is for |
|---|---|---|---|
| 1. Your news | One big text box. | Typed. | Client talks first. Goes to the team recap. |
| 2. Last week | The same 6 tiles as team 1a. "Your store funnel" (same hop bars). The Customers block (same 5 tiles, LTV chart, folded detail). | The SENT weekly report (falls back to the draft), GA4, Customers. | The result, in the same format the team saw Monday. |
| 3. Ads | Meta: results tiles with the attribution dropdown, "Your ads" top 10 cards (no Turn off, no buyer moves), "From the click to the sale" funnel. Google: tiles only. Email: tiles and the folded campaigns / flows / funnel, no plan. | As team parts 2, 3, 5. | Shows the creative and what it did. |
| 4. What we changed | Change Log lines that carry a client sentence (`client_why`), up to 12, with kind chips, grouped by day, tap to see the ad. | Change Log. | The plain "what we did and why". Same content as the client's Updates page. |
| 5. This week | Numbered list: plan lines the team voted Yes or Changes on Monday, labelled Meta / Google / Amazon / Email, then the report's "This week" lines. | Monday meeting state (worker :302), weekly report. | No retyping. |
| 6. Being made | The same 4 column Production board, no owners. | Production. | Client sees what is in review for them. |
| 7. Requests | Left: open asks plus typed new ones. Right: what the team said Monday it would send, plus typed promises. | Requests, Monday state, typed. | Finish puts asks on Requests and promises into team tasks. |
| 8. Coming up | The 3 week grid and list. | Calendar. | Confirm dates. |
| Finish | Old layout only: a recap text box with a "Post it" tick (posted as Cole, never the bot, worker :556). | | |

Only in the old stepped layout (`CLIENT_STEPS`, :1327; one click away): Week / Month toggle on the numbers (:1412), "New ads waiting for your OK", "Approved, going live soon" with launch dates, "Went live in the last two weeks" (:1418 to :1428), open approvals in the Requests list (:1441), a 5 week calendar. The worker still sends all of this (`ads.review / approved / live`, `month`, `approvals`), so the new page silently stopped showing it.

---

## VERDICT PER BLOCK

### Team

| Block | Verdict | How, or why |
|---|---|---|
| Scoreboard | KEEP but redraw | Uniform cards instead of a table row per brand: sales, MER against goal as the big thing, plan posted or not, open tasks. Add ROAS only under a label that says Meta. Read brand order from Team settings, not the hard coded list. |
| 1a Tiles | KEEP as is | 6 tiles in one row. Add the small channel strip under them (Meta, Google, Amazon, Email: spend, sales, ROAS, tap jumps to that step). |
| 1b Store funnel | KEEP as is | Own full width row. Cole picked this drawing. Move to its own step with Customers so it gets real height. |
| 1c Customers | KEEP but redraw | Tiles plus the LTV against CAC chart full width. The first-product table and source bars stay folded. It is 90 days, so it changes little week to week: show it, do not dwell. |
| 1d Last week's changes | KEEP, MERGE with rechecks | Put it beside "Said last week, done or not" as one block: what we did, and what we said we would check. Rechecks today live only in Claude's memory notes (media-buying-call). They need a home; this is it. |
| 1e Last week's tasks | MERGE into 1d | One "last week" loop block: changes made, tasks ticked, rechecks due. |
| 2a Meta results | KEEP as is | One attribution choice for the whole step. |
| 2b Meta campaigns table | KEEP as is | Full width, own row. This is the one table Cole asked for (columns, budgets, on and off). Do not turn it into cards. |
| 2c Meta ads | KEEP but redraw | Default view: 3 best and 3 worst with thumbnails, cost per sale first (Cole judges on cost per purchase, memory how-cole-decides), first-click sales as the funnel-role tag, the ad set scorecard beside each (ad set first rule). "Show all" opens the full sortable set. |
| 2d Meta funnel | KEEP as is | Full width under the ads. |
| 2e Meta plan votes | KEEP as is | The Slack post stays folded. |
| 3a to 3c Google | KEEP as is | Funnel stays folded. Step skipped when no spend. |
| 4a, 4b Amazon | KEEP as is | Small step. Skipped when nothing. |
| 5a Email tiles | KEEP as is | |
| 5b Email tables and funnel | KEEP but redraw | Unfold the campaign table (it is the content of this step once it has its own screen). Flows and funnel stay folded. |
| 5c Email plan | KEEP as is | |
| 6a to 6c Trybe | KEEP as is | Video cards need the height; own step. |
| 6d Creator meeting button | DROP | Leaving the meeting mid brand is the clutter. The creator meeting is on the Meetings page. |
| 7a Production board | KEEP as is | Four columns full width. |
| 7b Dates coming up | KEEP but redraw | Use the Locus Calendar component, not the home-drawn grid (three copies exist in this file). Same 3 weeks. |
| 8a to 8d Typed | KEEP, add three boxes | Add back: Tell the client this week, Notes for the team, Ideas. Two columns of small cards is right here (small supporting cards). |
| Agency | KEEP as is | |
| Finish | KEEP as is | Add the recap text on screen before sending. |
| Present, clock, "Finish will make" line | KEEP as is | |
| Old layout button, `CLIENT2`, old `mondayBrand`, `mondayOpen` | DROP | Dead or duplicate once the three boxes above are restored. Say so to Cole; nothing he uses is in them after that. |

### Client

| Section | Verdict | How, or why |
|---|---|---|
| Your news | KEEP as is | |
| Last week tiles and funnel | KEEP as is | One step. Add the Week / Month toggle back from the old layout. |
| Customers | KEEP but redraw | Tiles and chart only for the client; fold the rest. Monthly meeting, not weekly, is where it earns its time. |
| Ads | KEEP but redraw | Top ads with pictures first. Add back "waiting for your OK", "going live soon" and "went live" from the old layout: that is the part the client acts on. |
| What we changed | KEEP as is | |
| This week | MERGE with Being made | One step: the plan, and the board under it. |
| Requests | KEEP as is | Add open approvals back. |
| Coming up | KEEP but redraw | Locus Calendar component. |
| Finish with recap box | KEEP, restore | The recap box and "Post it" tick exist only in the old layout today. |
| The one long page with a jump bar | DROP | Replace with steps across the top. Same pieces, one screen each. |

---

## THE NEW RUNNER: ONE BRAND

Layout: one thin bar across the top holding the brand name, the steps as pills (done ones ticked, skipped ones greyed), the clock and Back / Next. Nothing on the left. Everything under the bar is full width. Arrow keys move. A step with no data is skipped. Main charts and tables each get their own full width row; only tiles and the typed cards sit side by side.

| # | Step | On the screen | Minutes |
|---|---|---|---|
| 1 | Last week | 6 tiles. Channel strip (Meta, Google, Amazon, Email: spend, sales, ROAS). Sales by day, this week against last, full width. "What we did and said": changes made (chips by day), last week's tasks with ticks, rechecks due this week. | 2 |
| 2 | Store and customers | Store funnel full width (conversion rate, the three hops, this week against last). Customers: 5 tiles and the LTV against CAC chart. Detail folded. | 1 |
| 3 | Meta | Results tiles with the attribution choice. Campaign table with budgets and switches. Ads: 3 best, 3 worst, Show all. Meta funnel. The strategist's plan with Yes / Changes / No. This step scrolls; it is the working step. | 3 |
| 4 | Google | Tiles, campaign table (tap for search terms), Radhesh's plan. | 1 |
| 5 | Amazon | 3 tiles, Hamza's plan. | 0.5 |
| 6 | Email and SMS | Tiles, campaigns sent table, this week's sends with votes. | 1 |
| 7 | Creative | Trybe: videos waiting with Run it / Changes / No, videos that sold. Production board. Dates coming up. | 1.5 |
| 8 | Decide | Tasks, need from the client, owe the client, moves for the buyer, tell the client this week, ideas, notes for the team. | 1 |

**One brand takes 10 minutes with every channel, about 8 for a brand with no Amazon or no creators, and 4 to 5 for a small brand that only runs Meta.** That matches the 10 minutes the live runner already budgets per brand (callscreen.js:746). The whole meeting is Scoreboard 5, brands, Agency 3, Finish 2. With 9 brands at full length that is 100 minutes, so the 60 minute clock in the mock only works if green brands get the short pass: steps 1, 3 and 8 only (4 minutes). The Scoreboard should let Cole mark a brand "short pass" before starting.

Client meeting steps (25 minutes): Your news 3, Last week 6 (tiles, sales by day, funnel), Ads 5 (top ads, waiting for your OK, going live, went live), What we changed 3, This week and being made 3, Requests 3, Coming up and recap 2.

---

## Not verified

- Nothing was opened live. Whether each block renders with real data for Dartee today was not checked.
- The mock comparison used only the first 5,000 characters of visible text from `MeetingTeam.dc.html`. The mock may hold more below that (its Meta, Creative, Decide tabs were not read).
- "Sales by day, this week against last" is in the mock, not in the live meeting code. Whether a daily series is in the meeting payload was not checked (the weekly report has totals; `tw_daily` has days).
- Rechecks have no table in Locus as far as this read went; they live in memory notes. A "rechecks due" block needs a place to store them. Not searched across the whole repo.
- The caption "Asana gets ticked too" being false, the Fireflies and finished-call counts, and "no Monday meeting finished since Oct 19" are from memory notes, not re-checked.
- Lines 1 to 625 and 1460 to 1997 of `profit/callscreen.js` (CSS, wiring, creator and kickoff steps) were not read line by line.
- The per-step minutes are my estimate, not timed on a real call.
