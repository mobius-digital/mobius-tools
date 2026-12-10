# Round 6: what the agency needs from Locus, person by person

Date: Tue 2026-11-24. Read only: nothing was changed anywhere except this file.

How claims are marked: **[V: source]** = verified today in a file or in code. **[NV]** = not verified. "My pick" = a call Cole has not said yes to.

Read for this: memory notes (media-buying-call, how-cole-decides, cole-operating-week, operating-cadence, mobius-team, launch-board-sop, creator-graduate-sop, media-buying-system, ad-calls-v2, adset-first-rule, locus-mock-feedback-2026-11-24), round3/round3.md, round5/buildlist.md section A and F, round5/meetings.md, round5/welltv-gap.md sections 3 to 5, the text of the MeetingTeam and WarRoom mocks, profit/callscreen.js lines 740 to 830, profit/v2.js (ingredients and landing page code), account-health/worker/src/creative.js and atria.js headers, and four web searches. No mock and no live screen was opened in a browser.

---

## The answer in 10 lines

1. The menu drops from **127 screens to 93** (brand 83 to 63, agency 42 to 27, meetings 3). 38 screens are cut or merged, 5 are added. Every add has a named person who needs it weekly.
2. **The biggest gap is the one Cole asked about.** There is no page for creative analysis in the new menu, and the surprising part is that half of it is already built in today's Locus and was dropped on the way to the mocks.
3. Built today and missing from the menu: "Which ingredients work" tags every Meta creative by hook, person on screen, product, words on the image, offer and message, and ranks each on spend and sales **[V: profit/v2.js:1916-1953; account-health/worker/src/creative.js:84-88]**. A search of round 3, 4 and 5 for "ingredient", "landing page" and "primary text" finds nothing **[V: grep, no matches]**.
4. New page: **Creative > What works**, four tabs: Angles, Ingredients, Copy, Landing pages. Meta only at first, and it says so.
5. **Cole's team meeting question: yes, detail was lost, and nobody decided to cut it.** The live meeting loads ten data sets per brand and walks Meta, Google and Email with campaign tables and ad cards **[V: profit/callscreen.js:805-825 and the comment at :772-776]**. The mock shows four tiles, one chart and two questions **[V: MeetingTeam.dc.html text]**. Fix in section 3.
6. Steps go in a bar across the top, two thin rows. The content gets the full width.
7. **Black Friday: 2 cards per row.** Each card holds five blocks (sales ring, today against last year, MER ladder, Meta limit, the action) **[V: WarRoom.dc.html text]**. That is too much for a third of the screen.
8. Biggest cuts: Money leaks as a page, Benchmarks, three of five agency This month tabs, All platforms > Top ads, agency TikTok and Amazon, and three Brand settings tabs.
9. Three more real gaps: the launch pipeline (what is made against what is in Meta), "check again on" dates for the buyer, and cost per sale by day on the ad sheet.
10. Not verified: whether Atria does copy analysis (Cole says yes, the search did not confirm it), and every size guess in this file.

---

## People and their questions

One table per person. "Page" is the page in the final menu (section 4). **GAP** = no page answers it today or in round 5.

### Cole, agency owner

| When | Question or action | Page |
|---|---|---|
| Daily 5:30 | Which brand needs me first? | Agency > Today |
| Daily | What does Locus want me to do in Meta, and do I agree? | Agency > Ads > Meta > Suggestions |
| Daily | Did yesterday's changes hold, or did something revert them? (the Dartee cut that "Mobius Tools" undid, memory media-buying-call 11-17) | Ads > All platforms > Changes made |
| Daily in season | Which brand needs a budget call right now? | Calendar > Black Friday > Pace |
| Monday 8am | Run the team meeting, brand by brand, channel by channel | Team meeting |
| Monday | Run each client meeting | Client meeting |
| Mon and Thu | What is made, in review, ready, scheduled, live, and does Meta match? (memory launch-board-sop) | **GAP 3**: Agency > Creative > Production > Pipeline |
| Weekly | Is each brand on its month? MER against goal | Agency > This month > Pace |
| Weekly | Did this ad fall off, when, and was it us or Meta? Cost per sale by day (memory how-cole-decides) | **GAP 5**: the ad sheet, section 3 |
| Weekly | Is this set a warm-up set or a closer? First click, view sales | Ads > Meta > Top ads (ad set card) and Full funnel > Path to purchase |
| Weekly | Which creator videos do I approve, and which creator moves? | Creative > Creators > To review |
| Weekly | What did we learn about creative this week? | **GAP 1**: Creative > What works |
| Monthly | Are we making money on each client? | Mobius > Money |
| Monthly | Is anyone overloaded? | Mobius > Team |
| Monthly | Next month's goal per brand | Business > This month > Plan |

### Media buyer, Meta (Cole today, a hire later)

| When | Question or action | Page |
|---|---|---|
| Daily | What do I cut, scale, trim or leave on, and why? | Ads > Meta > Suggestions |
| Daily | Is the ad set working before I judge the ad? (memory adset-first-rule) | Suggestions card, ad set scorecard |
| Daily | Is anything broken: spend stopped, limit hit, learning? | Ads > Meta > Overview (Meta checks block) |
| Daily | What is live right now, with budgets? | Ads > Meta > Live now |
| Twice a week | What is ready to load, and into which ad set? | Ads > Meta > Load ads |
| Weekly | Which rechecks come due this week? (the "Rechecks:" lists in memory media-buying-call) | **GAP 4**: "Check again" filter on Suggestions |
| Weekly | Is Early Black Friday inside the goal so I can raise it? | Ads > Meta > Overview, campaign rows |
| Weekly | What did I change, for the client update? | Ads > Meta > Changes made |

### Media buyer, Google (Radhesh) and Amazon (Hamza)

| When | Question or action | Page |
|---|---|---|
| Weekly | Which search terms waste money? | Ads > Google > Search terms |
| Weekly | Spend and sales by campaign type against the goal | Ads > Google > Overview |
| Weekly | Did Google improve only because Meta was cut? (memory how-cole-decides, "credit moves") | Ads > All platforms > Side by side |
| Weekly | Amazon sales from ads against not from ads, by product | Ads > Amazon > Overview, Products |
| Monthly | What changed in the account? | Ads > Google > Changes made |

### Creative strategist (Ahsan, Noma)

| When | Question or action | Page |
|---|---|---|
| Monday before 8am | What won and lost last week, to write my plan | Ads > Meta > Top ads |
| Weekly | Have we tested this idea before? | Creative > What works > Angles |
| Weekly | Which hooks, people, product shots and offers work for this brand? | **GAP 1**: What works > Ingredients |
| Weekly | Which headlines and primary texts work, by what they say? | **GAP 1**: What works > Copy |
| Weekly | Is the ad failing, or the page it sends to? | **GAP 1**: What works > Landing pages |
| Weekly | What do I brief next, and what is already being made? | Creative > Production > Board |
| Weekly | What are other brands running? | Creative > Library > Reference ads |
| Weekly | What creative does the buyer need? (the Lucky note to Ahsan, memory media-buying-call) | Team meeting > Decide, then Tasks |
| Monthly | Which angles are proven, mixed, dead? | What works > Angles |

### Video editor and designer (Ravo, William)

| When | Question or action | Page |
|---|---|---|
| Daily | What is on my plate, due when, with which brief and files? | Creative > Production > Board (my cards) |
| Daily | What notes came back on my work? | Production card |
| Weekly | Did the ads I made work? | Production card, result chip (small add, section 1 item 8) |
| As needed | Where are the brand's photos and footage? | Creative > Library |

### Account manager (Cole today)

| When | Question or action | Page |
|---|---|---|
| Daily | What is a client waiting on from us? | Agency > Clients > Requests |
| Monday | Which reports are due to send? | Agency > Reports > To send |
| Weekly | What do I tell this client we did, in plain words? | Ads > All platforms > Changes made (client reasons) |
| Weekly | Is any client unhappy or quiet? | Agency > Clients > Client list |
| Weekly | What is coming up for this brand in the next three weeks? | Calendar |
| As needed | Set up a new client | Client list > New client button |

### Creator manager (Cole today)

| When | Question or action | Page |
|---|---|---|
| Daily 6:30 | Which videos are waiting for a yes or no? | Creative > Creators > To review |
| Weekly | Who graduates to their own ad set, who drops back? (memory creator-graduate-sop) | **GAP 6**: Creators > To review, "Creator moves" list |
| Weekly | Which videos sold, to show on the Monday creator call | Creative > Creators > Videos |
| Monday evening | Run the creator meeting | Creator meeting |

### The client

| When | Question or action | Page |
|---|---|---|
| Any day | How is my business doing this month? | Home |
| Weekly | What did you change, and why? | Ads > All platforms > Changes made |
| Weekly | Which of my ads are running and which are best? | Ads > Meta > Live now, Top ads |
| Weekly | What do you need from me? | Requests |
| Weekly | What is coming up? | Calendar |
| Monthly | Are my customers coming back? What do they buy next? | Business > Customers |
| Monthly | Where do shoppers drop off? | Business > Full funnel |
| Any day | Where is last week's report? | Reports |

---

## 1. Questions with NO page (real gaps), ranked

### Gap 1. Creative analysis has no home. Cole's five questions, answered one by one.

Who needs it: both creative strategists every Monday for the plan, and Cole. This is the page that makes Locus a tool we learn from, not only one we present from.

| Cole's question | Possible? | What exists today | What it takes |
|---|---|---|---|
| **People against no people** | Yes, mostly built | Every Meta creative is tagged once by AI with a `person` field. "Which ingredients work" ranks each value on spend and sales **[V: creative.js:84-88, v2.js:1920]**. The values of the `person` list were not read **[NV]** | Give it a home and a proper chart. S |
| **One product on screen against several** | Yes, small add | The `product` tag says hero / in use / in background / not shown **[V: creative.js:84]**. It does not count products | Add one tag, "products shown: one / several / none", and re-tag. About $0.0015 per creative **[V: account-health/CLAUDE.md, creative analytics section]**. S |
| **Which products shown in ads convert or get better CTR** | Partly | The tag knows how the product appears, not which product. The ad's link is read **[V: v2.js:673]**, so the product can come from the page it sends to | Read the product from the ad's link (a /products/ link names it). Then CTR and cost per sale by product shown. M. Ads that link to the homepage or a collection will read "no single product" |
| **Copy analysis, by what the copy talks about** | Yes, new build | The headline and primary text of every ad are already pulled and handed to the tagger **[V: creative.js:95]**. A `message` tag exists, 2 to 5 free words per ad **[V: creative.js:87]**. Nothing groups them | Store headline and primary text per ad, group the free `message` words into 6 to 10 themes per brand with one AI pass, rank themes and single lines on CTR and cost per sale. Same text on many ads counts once. M |
| **Every ad against the page it sends to; which page type converts best** | Yes, new build | Per ad, one line in the ad sheet: the page it sends to and that page's add-to-cart rate from GA4 against the site's **[V: v2.js:672-676]**. GA4 landing pages with funnel steps exist **[V: account-health/CLAUDE.md, google.js websiteReport]**. No table across ads | Store each ad's link, label the page type from the address (product, collection, homepage, landing page), then one table: page, type, ads sending there, spend, clicks, add-to-cart rate, cost per sale. M. Sales per page are Triple Whale by ad; add-to-cart rate is GA4 by page. Two sources, both labelled |

Worth doing? My pick: yes for all five, in this order: Ingredients (built, needs a home), Landing pages (the question the team already asks: "is the product page doing its job?", Ahsan, v2.js:672), Copy, then the product and count tags.

Limits to say out loud on the page: Meta only (the tagger reads Meta creatives; Motion's own tagging is Meta only too **[V: web search, Motion FAQ]**). Small brands will have 10 to 30 ads with spend, so a group with fewer than 3 ads or under 2x goal spend shows grey, "not enough yet". This is the same wait rule as the ad calls (memory ad-calls-v2).

### Gap 2. The team meeting lost its detail in the mock

Not a missing page, a page that lost its content. Section 3 has the fix. Ranked here because Cole runs it every Monday for every brand.

### Gap 3. The launch pipeline

Cole, Nov 18: he "can't find where creative is" and wants every brand's pipeline (brief, making, review, ready, scheduled, live) checked against Meta, shown as a picture, Monday and Thursday (memory launch-board-sop). Round 5 has Production > "Needs someone" and "All cards" in the agency view. Neither compares the board with Meta. Fix: **Agency > Creative > Production > Pipeline** replaces "All cards": a row per brand, a column per stage, a chip per batch, red for late, and a flag where the board says Ready or Live and Meta disagrees. Load ads already knows what is ready **[NV: carried from round 3]**. M.

### Gap 4. "Check again on" dates

Every media buying call ends with a list of rechecks ("Dartee BFCM back to $720 Mon if last 3 days over 2.5x"). They live only in a memory note **[V: memory media-buying-call, every call entry]**. Fix: a Suggestions row can be answered "Check again" with a date and a condition; a "Coming back" chip on Suggestions lists them, and they return to the top on the date. No new page. S to M.

### Gap 5. Cost per sale by day, with what changed

Cole judges keep or cut on cost per sale day by day, asks when it fell off and whether a change of ours caused it (memory how-cole-decides). The ad sheet has a trend and a funnel **[V: v2.js:3448 comment]**; whether it shows cost per sale by day with change markers was not checked **[NV]**. Round 5 put "change markers on trend lines" on the later list **[V: buildlist.md section F]**. Move it up: it is the buyer's main read. S to M.

### Gap 6. Creator moves

Locus plans graduate / keep / demote / pause / load / replace / raise every morning and Cole approves them while going through Trybe **[V: memory creator-graduate-sop, "SUGGEST ONLY"]**. The new Creators tabs have no place for them. Fix: a second list, "Creator moves", on Creators > To review. No new tab. S.

### Gap 7. Results per offer

"Did the BOGO beat the 20% off?" Cole and each client ask this after every sale. Round 5 has it on the later list (Calendar > Offers, results per code). Keep it later for the build, but it should be the first thing after Black Friday, while the data is fresh. M.

### Gap 8. Did my ad work? (editor and designer)

A result chip on a Production card once its ads have passed the wait window: Winner / Keep / Loser, the same verdict the buyer made. The link from card to ad exists by test number **[V: profit/CLAUDE.md, "Ads link by the number that starts the ad name"]**. S.

---

## 2. Pages that answer NO real question (clutter), ranked

Ranked by screens removed and by how sure I am. "Screens" = pages plus tabs, as round 5 counts them.

| # | Cut or merge | Screens saved | Why | Where the useful part goes |
|---|---|---|---|---|
| 1 | **Business > Money leaks** (4 tabs) | 4 | It is a second Suggestions list. A buyer would have two places to look for "what to fix". Round 3 itself notes the Google rows show in both places | Ad rows to Meta and Google > Suggestions. Website rows become a "Pages to fix" block on Website > Pages. Email rows a block on Email & SMS > Snapshot. The client sees a count on Home |
| 2 | **Agency > This month: Customers, Sales, Email & SMS tabs** | 3 | No one in the tables above asks an all-brands customers or sales question weekly. Pace and Profit answer "who is on their month" and "who makes money" | Open the brand |
| 3 | **Agency > Benchmarks** (2 tabs) | 2 | "Right now" repeats Today. "Last 30 days" is one switch | A "30 days" switch on Agency > This month > Pace. Use not checked **[NV]** |
| 4 | **Agency TikTok and Amazon** | 2 | One brand each **[V: mock menu text, "TikTok 1 brand, Amazon 1 brand"]**. An all-brands page for one brand is the brand page | Come back when a second brand spends |
| 5 | **All platforms > Top ads** (brand and agency) | 2 | "One row per platform, never one mixed ranking" answers nothing. Nobody asks "what is my best Google ad next to my best Meta ad" | Each platform's own Top ads |
| 6 | **Agency: All platforms > Live now, Meta > Live now, Google > Live now** | 3 | "Ad pictures per brand" for 10 brands is a wall. Live is a brand question | Brand > Live now. The pipeline (gap 3) covers "is it live" across brands |
| 7 | **Agency Meta and Google > Changes made** | 2 | Same list as All platforms > Changes made with a filter | A platform chip on the one list |
| 8 | **Brand settings: Data check, Contacts, Notifications, Logins** | 3 | Four setup tabs opened a few times a year | Data check joins Integrations. Contacts, Logins and Notifications become one tab, People |
| 9 | **This month > Costs** | 1 | Costs are the steps of the profit waterfall | A "Costs" block under the waterfall on Profit |
| 10 | **Calendar > Week ahead** | 1 | It is the calendar with a 7 day filter | A Week / Month switch on Calendar |
| 11 | **Production > List and Live** | 2 | List is a view switch. Live repeats Meta > Live now | A Board / List switch. Live cards link to the ad |
| 12 | **Creators > Discord and Brief** | 2 | Setup, touched monthly | A "Set up" button on Creators > People |
| 13 | **Library > Finished ads** | 1 | Repeats Live now and Top ads | Those pages have a Download button |
| 14 | **Google > Live now** | 1 | Google has campaigns, not a gallery. Overview already lists them with status | Overview |
| 15 | **Amazon > Campaigns** | 1 | One brand, a handful of campaigns | A table on Amazon > Overview |
| 16 | **Requests: three tabs** | 2 | Three short lists | One list, three status chips with counts |
| 17 | **Reports: Weekly, Monthly, Daily tabs** | 2 | One list of sent reports | One list with a filter |
| 18 | **Ask Locus AI: Recent and Saved charts** | 2 | Pinned (round 5) covers saved. Recent is a side list | A "Recent" list inside Ask |
| 19 | **Mobius > Playbook** | 1 | A document, not a page of data | Agency settings > How we work, where it is today **[V: memory operating-cadence]** |
| 20 | **Mobius > Billing and Margin as two pages** | 0 | One question: are we making money per client | One page, Money, two tabs |
| 21 | **Clients > New clients** | 1 | Used a few times a year | A "New client" button and a "Setting up" chip on Client list |
| 22 | **Home > Meeting as a menu row** | 1 | A meeting is opened, not browsed | A "Start meeting" button on Home and on Agency > Clients > Meetings |
| 23 | **Calendar > All dates in both views** | 0 | Kept. Renamed "Calendar" | |

Kept after a hard look, with the reason: **Sales > Inventory** (stock before a scale call, memory how-cole-decides and the stock rule in the Strategist), **Website > SEO** (the client's question; hide the tab for a brand with no Search Console), **Shared links** (clients complained about links they could not open, memory media-buying-call 11-04), **Platform status** (outages change what the buyer does that morning).

"If you think there is clutter anywhere, tell me to remove it": items 1 to 7 are the ones I would remove without asking. Items 8 to 22 are tidying.

---

## 3. Pages that answer a question badly, with the fix

### Team meeting: steps on the left, and the detail is gone

**What Cole built step by step and still has live** **[V: profit/callscreen.js:772-776, 795-797, 805-825]**:

- A 5 minute scoreboard of every brand, then each brand in the same order every week, about 10 minutes each, then agency tasks.
- Per brand, channel by channel: **Last week** (numbers, the store funnel against the brand's own last 4 weeks, what we changed, last week's tasks ticked off), **Meta**, **Google**, **Email** (each: results against goal, its campaigns with budgets you can change on the spot, its funnel, its plan), **Trybe** creator videos to review, **Being made**, then the typed part.
- Campaign tables that open to ad sets and ads, with a column picker of 13 columns (spend, sales, ROAS, cost per sale, order value, CTR, CPM, cost per click, link clicks, impressions, frequency, hook rate, hold rate) and four attribution choices (Triple Whale last click, first click, linear, platform reported).
- The strategist's Monday plan from Slack word for word, "ads to brief this week" pulled from it, the Production board for the brand, new to-dos, what we need from the client, what to tell the client, notes for the team (the older layout, callscreen.js:756-771; whether all of these carry into the newer layout was not read line by line **[NV]**).
- Ten data sets load per brand: ads, live Meta, changes, GA4 website, customers, paid by platform, Google ads, Klaviyo campaigns and flows, the next 21 days of the calendar, creator reviews.

**What the mock shows for Dartee** **[V: MeetingTeam.dc.html text]**: four tiles, one chart, three small tiles (Meta ROAS, Google ROAS, Email sales), "Said last week", two Yes/No questions. One screen for the whole brand.

So the answer to "did you audit it and decide you don't like any of it?" is no. Round 5's written spec keeps the channel steps (round5/meetings.md section 2). The mock drew only the first step and squeezed the rest into chips, and it added a left rail that the spec asked for. Both are wrong against Cole's notes.

**The fix:**

1. **Steps across the top, two thin rows, nothing on the left.** Row 1: Scoreboard, the brands as chips (a dot for on goal / close / under), Agency, Finish. Row 2, only for the open brand: Last week, Meta, Google, Amazon or TikTok, Email & SMS, Creators, Being made, Decide. A step with nothing to show is greyed. Timer and "End meeting" at the right of row 1. The Locus menu folds away. The content area gets the full width and height.
2. **One step = one screen, and each step is a real page, not a tile.** The Meta step is the Meta > Overview chart plus the campaign table with budgets you can change, best and worst ads as picture cards, and the strategist's plan lines with Yes / Changes / No. The same component as the Meta page, so there is one design to keep.
3. **Keep the column picker and the attribution switch**, behind one quiet "Columns" button. Default columns: spend, sales, ROAS, cost per sale, CTR. The meeting is where the team looks deep, so the depth stays one click away, not removed.
4. **Scroll is allowed inside a table, never for the page.** Cole asked "am I supposed to scroll down?" The page fits; a 12 campaign table scrolls in its own box, top 5 shown first.
5. **The scoreboard says MER for the store and ROAS for Meta**, both, per the standing rule. The mock's rail shows only "Meta ROAS" per brand **[V: mock text]**.

### Black Friday (War Room): 3 cards per row

Each card carries five blocks **[V: WarRoom.dc.html text]**. **My pick: 2 per row on a laptop**, laid out inside the card as two columns: left the ring and today against last year (a real chart, about 300px wide), right the MER ladder, the Meta limit bar and the action with Approve / Not now. Seven brands is four rows; order by "needs your yes" first so the top row is the work. **TV mode: 3 per row** on a screen 1800px or wider, where a third is still about 560px. Cards stay uniform in both. The "How to read a card" block at the bottom goes behind an (i).

### Path to purchase and What they buy next: the wrong chart is marked "recommended"

Round 5 recommends the list versions (PathAds, BuyNextSimple) **[V: buildlist.md rows 10 and 14]**. Cole's later note the same day says ranked rows "were not visual enough" and he wants the sideways flow with ribbons (memory locus-mock-feedback-2026-11-24). Fix: the flow is the lead chart on its own full-width row with real height, top 5 paths only; the ranked list sits under it as the table. The 34 colour version stays off (round 4 chart-fit).

### Meta > Suggestions: a verdict without the evidence Cole uses

The card has the action, number chips, the ad set goal bar and a Why button (round 3 page rules). Cole's own checks before a yes are: cost per sale by day, first click sales, and whether a recent change explains it (memory how-cole-decides). Fix: add a 14 day cost per sale sparkline with a dot on days we changed something, and a "first click: N" chip. Add the "Check again" answer (gap 4). Keep 14 words.

### Meta > Top ads: ranked by one number

Fix: default sort is cost per sale against goal, not ROAS (Cole: "I don't want to look at the ROAS. I want to look at the cost per purchase"). Cards, not rows. Each card: picture, cost per sale, sales, spend, and the ad set chip. By angle and Tests move to Creative > What works > Angles, so Top ads is one view with no toggle.

### Website > Pages: ranked by visits

Visits rank the homepage first every week. Fix: lead with "Pages to fix": pages that get paid clicks and convert under the site's own average, with dollars of ad spend sent there. Each row links to What works > Landing pages for the ads behind it.

### Agency > Today and Home: watch the tile count

Not opened, so not judged **[NV]**. Rule for both: one screen answers "who or what first", at most four tiles, then one ranked list. If a mock has more than four tiles above the list, cut to four.

### Customers > Snapshot

Round 5 already drops the mini flow and adds cost per new customer by month. One more: lead with the single sentence Cole and a client both ask, "Does a customer pay back what they cost?", as the takeaway strip, then the LTV curve against the CAC line. No other change.

---

## 4. The final proposed menu

Marks: **[same]** = as round 3 and 5. **[cut]**, **[merged]**, **[new]**, **[moved]**, **[renamed]** = changed here. Team only items say so.

### Brand view (63 screens, was 83)

**Home**
- Home [same]. Gains a "Start meeting" button (team) and a "Fixes found" count. Meeting is no longer a menu row [cut].

**Business** (whole store, never one platform)
- This month: Pace, Week by week, Profit, Plan. [merged: Costs into Profit]
- Full funnel: Whole funnel, Website steps, Path to purchase. [same; flow chart leads]
- Customers: Snapshot, LTV, Repeat orders, What they buy next. [same]
- Sales: By day, Products, Inventory. [same]
- Website: Pages, SEO. [same; Pages leads with "Pages to fix"]
- Money leaks [cut: rows move to Suggestions, Website and Email]

**Ads** (each page says its platform in the title)
- All platforms: Side by side, Live now, Changes made. [cut: Top ads]
- Meta: Overview, Live now, Top ads, Suggestions (team), Load ads (team), Changes made. [same; Top ads loses By angle and Tests]
- Google: Overview, Top ads, Suggestions (team), Search terms (team), Changes made. [cut: Live now]
- TikTok: one page, totals only. [same]
- Amazon: Overview, Products. [merged: Campaigns into Overview]

**Email & SMS**
- Snapshot, Campaigns, Flows, List Growth. [same]

**Creative**
- **What works** [new]: Angles [moved from Meta > Top ads], Ingredients [new to the menu, built today], Copy [new], Landing pages [new]. Meta only, says so. Client sees it.
- Production: Board, with a Board / List switch. [merged: List; cut: Live]
- Creators: To review (with Creator moves, team), Videos, People. [merged: Discord and Brief behind "Set up"]
- Library: Photos, Footage, Reference ads. [cut: Finished ads]

**Calendar**
- Calendar, with a Week / Month switch. [renamed from All dates; merged: Week ahead]
- Offers. [same]
- [The sale's name], in season: Pace, Plan. [same]

**Reports**
- Reports, one list with a Weekly / Monthly / Daily filter. [merged]
- Documents. [same]

**Requests**
- Requests, one list with three status chips. [merged]

**Top bar and foot**
- Ask Locus AI, one page with a Recent list. [merged]
- Tasks (team). [same]
- Brand settings (team): About, Brand profile, Goals, Integrations (with Data check), People. [merged: 8 tabs to 5]
- One quiet "See as client" button. No Team / Client switch. [same, standing rule]

### Agency view (27 screens, was 42)

**All brands**
- Today. [same]
- This month: Pace (with a 30 days switch), Profit. [cut: Customers, Sales, Email & SMS; cut: Benchmarks]

**Ads**
- All platforms: Side by side, Changes made (with a platform chip). [cut: Live now, Top ads]
- Meta: Suggestions, Overview, Load ads. [cut: Live now, Changes made]
- Google: Suggestions, Overview, Search terms. [cut: Live now, Changes made]
- TikTok, Amazon [cut until a second brand spends]

**Creative**
- Production: Pipeline [new, replaces All cards], Needs someone. 
- Creators: To review, By brand. [same]

**Calendar**
- Calendar. [renamed]
- [The sale's name], in season: Pace (2 cards per row), Plan. [same]

**Reports**
- To send (Due, Sent, Skipped as chips). [same]
- Shared links. [same]

**Clients**
- Client list, with a "New client" button and a "Setting up" chip. [merged: New clients]
- Requests. [same]
- Meetings. [same]

**Mobius**
- Money (Cole only): Billing, Margin. [merged]
- Team. [same]
- Platform status. [same]
- Playbook [moved to Agency settings]

### Meeting screens (3)

- Team meeting [changed: steps across the top, channel steps restored]
- Client meeting [changed: steps across the top; opened from Home or Meetings]
- Creator meeting [same]

### Counts

| | Round 5 | Round 6 | Cut or merged | Added |
|---|---|---|---|---|
| Brand view | 83 | 63 | 24 | 4 (What works tabs; Angles is a move, counted as an add here) |
| Agency view | 42 | 27 | 16 | 1 (Pipeline, replacing All cards) |
| Meetings | 2 (plus the client meeting counted as a brand row) | 3 | 0 | 0 |
| **All** | **127** | **93** | **38 net of moves** | **5** |

Counted by hand from the lists above, not by script **[NV: recount before the build list is updated]**.

Every add and its named weekly user: What works > Angles (Ahsan, Noma), Ingredients (Ahsan, Noma), Copy (Ahsan, Noma), Landing pages (Ahsan, Noma, Cole), Pipeline (Cole, Monday and Thursday).

---

## 5. One line per page: "you come here to ___ and leave having ___"

### Brand view

| Page | You come here to | You leave having |
|---|---|---|
| Home | see if the brand is on its month in one look | picked the one thing to open next |
| This month > Pace | check sales and MER against the plan | decided to push, hold or pull back spend |
| This month > Week by week | read the last 8 weeks side by side | spotted the week a number turned |
| This month > Profit | see what is left after every cost | a profit number you trust, or a cost to fix |
| This month > Plan | set next month's sales, spend and MER | a plan the client has agreed |
| Full funnel > Whole funnel | find where shoppers drop between ad click and second order | named the one step to fix |
| Full funnel > Website steps | see visit to cart to checkout to order | known if the site or the traffic is the problem |
| Full funnel > Path to purchase | see which ads people touch before buying | known which ads open and which close, before cutting one |
| Customers > Snapshot | ask if a customer pays back what they cost | a yes or no with the LTV to CAC number |
| Customers > LTV | see what customers are worth over time, by channel or first product | known which first purchase makes the best customer |
| Customers > Repeat orders | see when people order again | a day to send the next email or ad |
| Customers > What they buy next | see what follows each first purchase | the next product to put in front of buyers |
| Sales > By day | see new against returning sales by day | explained a good or bad day |
| Sales > Products | see what sells | known what to feature in ads |
| Sales > Inventory | check stock before scaling | known what is safe to push and what to ease off |
| Website > Pages | find pages that waste paid clicks | a short list of pages to fix |
| Website > SEO | see what people search before they find the brand | a few search terms worth a page |
| All platforms > Side by side | compare platforms on spend, sales and ROAS, with store MER on top | known if a platform really improved or credit just moved |
| All platforms > Live now | see everything running on every platform, and emails and the site offer | confirmed the right things are live |
| All platforms > Changes made | read what changed and why, by anyone | the line for the client update, or caught a change nobody meant |
| Meta > Overview | see Meta spend, sales and ROAS against goal, and anything broken | known if Meta is healthy today |
| Meta > Live now | see every live Meta ad as a picture, by ad set | known what is running and at what budget |
| Meta > Top ads | see the best and worst Meta ads on cost per sale | winners to make more of |
| Meta > Suggestions | go through what Locus AI would cut, scale or trim | answered each row: yes, no, or check again |
| Meta > Load ads | put ready ads into the right ad set | loaded them, paused or live |
| Meta > Changes made | read Meta changes only | the same, for one platform |
| Google > Overview | see Google spend and sales by campaign type against goal | known which campaign type carries Google |
| Google > Top ads | see the best Google ads and campaign types | what to feed and what to starve |
| Google > Suggestions | go through fixes Locus found in Google | a list for the Google buyer |
| Google > Search terms | find search terms that spend and do not sell | terms to block |
| Google > Changes made | read Google changes | known who changed what |
| TikTok | see TikTok totals | known if it is worth more attention |
| Amazon > Overview | see Amazon sales from ads against not from ads, and campaigns | known if Amazon ads add sales or just take credit |
| Amazon > Products | see Amazon by product | products to push or fix |
| Email & SMS > Snapshot | see email and SMS sales and their share of the store | known if email is pulling its weight |
| Email & SMS > Campaigns | see which sends sold, by subject and time | the next send planned |
| Email & SMS > Flows | see which automatic emails earn | a flow to fix or switch on |
| Email & SMS > List Growth | see people joining and leaving | known if the list is growing |
| What works > Angles | check if an idea was tested and how each angle scores | an angle to brief, or an idea dropped |
| What works > Ingredients | compare hooks, people, product shots, offers and formats | two or three rules for the next batch |
| What works > Copy | see which headlines and primary texts work, by what they say | lines to reuse and themes to stop |
| What works > Landing pages | see every ad against the page it sends to | ads moved to a better page, or a page sent for fixing |
| Production > Board | see every ad being made and who has it | unblocked a card or briefed the next |
| Creators > To review | approve or reject creator videos and creator moves | an empty queue |
| Creators > Videos | see which creator videos sold | two videos for Monday's creator call |
| Creators > People | see each creator and their live ads | known who to ask for more |
| Library > Photos, Footage | find the brand's raw material | the file |
| Library > Reference ads | look at other brands' ads saved for this brand | a shape to steal |
| Calendar | see everything dated: ads, emails, offers, launches | known what is next and what is late |
| Offers | see each sale and its terms | the offer confirmed or changed |
| [Sale] > Pace | watch the sale against its goal | a budget call made |
| [Sale] > Plan | read the sale's dates, offers and budgets | everyone on the same plan |
| Reports | find a sent report | the link |
| Documents | find a plan or one-off page | the link |
| Requests | see what each side is waiting on | answered or asked |
| Ask Locus AI | ask a question in words | an answer with a chart |
| Tasks | see the team's to-dos for this brand | ticked or assigned |
| Brand settings | set goals, rules and connections | a brand that reports correctly |

### Agency view

| Page | You come here to | You leave having |
|---|---|---|
| Today | see which brand needs someone first | the order of your morning |
| This month > Pace | see every brand against its month | brands to raise in the meeting |
| This month > Profit | see which brands make money after ad spend | known who is at risk |
| All platforms > Side by side | see every brand by platform | spotted a platform dragging a brand |
| All platforms > Changes made | read every change across brands | caught reverts and surprises |
| Meta > Suggestions | work every brand's Meta calls in one list | the day's calls done |
| Meta > Overview | see Meta health, a row per brand | known which account is broken or near its limit |
| Meta > Load ads | see what is waiting to load, every brand | nothing Ready sitting unloaded |
| Google > Suggestions, Overview, Search terms | the same three reads for Google | the Google buyer's week planned |
| Production > Pipeline | see every brand's creative by stage, against Meta | late and mismatched batches chased |
| Production > Needs someone | see cards with no owner | each one assigned |
| Creators > To review | review creator videos across brands | an empty queue |
| Creators > By brand | see each brand's creator program | known which program needs videos |
| Calendar | see every brand's dates together | clashes and gaps found |
| [Sale] > Pace | see which brand needs a budget call now | each card approved or left |
| [Sale] > Plan | read every brand's sale plan | the weekend clear |
| To send | see reports due | all sent or skipped on purpose |
| Shared links | see every public link | dead or wrong links fixed |
| Client list | see each client's health in one line | known who to call |
| Requests | see what clients wait on, all brands | nothing older than two days |
| Meetings | start a meeting or read a past one | the meeting run, or the notes approved |
| Money | see what each client pays and costs | known who to reprice |
| Team | see who is loaded | work moved |
| Platform status | check if Meta, Google or Shopify is down | known whether to trust today's numbers |

---

## What other tools do, briefly

Sources are vendor pages and review sites, so feature claims are self-reported **[NV beyond the search results]**.

| Tool | Worth taking | Avoid |
|---|---|---|
| **Motion** | "Comparative reports": group ads by a shared element (hook, product, creator, format, landing page) and show each group as one bar with the ads' pictures under it. Flags ads that get clicks and do not convert as an ad to page mismatch. Groups by copy, headline and landing page with no manual tagging. AI tags are Meta only | You build every report yourself. An empty builder is homework. What works should open already grouped |
| **Atria** | "Radar" grades every ad in plain English and gives one fix. AI tags by persona, hook, emotion; switch the metric to see which tag wins. We already hold an Atria connection for research **[V: atria.js:1-16]** | Copy level analysis was not confirmed by the search, though Cole says Atria has it **[NV]**. Check in the product before copying its layout |
| **Triple Whale** | Creative Cockpit as one place for creative next to attribution; all brands in one place for an agency | Build your own dashboards. That is the "50 metrics" page Cole does not want |
| **Northbeam** | One sales view that drills campaign to ad set to ad, the same way on every channel | A vendor comparison calls its creative analysis static and manual **[NV, Triple Whale's own claim]** |
| **Varos** | Peer benchmarks. No search results came back **[NV]** | Nothing to add; Benchmarks is cut here anyway |
| **AgencyAnalytics, Whatagraph** | Organised by client, one template applied to every client, a client portal, reports on a schedule. Matches "uniform cards in all-brands views" | Widget dashboards. Reviews complain about limits on customising, which means people try to fix a weak default by adding widgets. Give one strong default per page |

The one idea worth taking whole: **a bar per group with the ads pictured under it** for Ingredients, Copy and Landing pages. Each on its own full-width row.

---

## Not verified, in one place

- No mock or live screen was opened in a browser. Mock contents come from the text of two mock files only (MeetingTeam, WarRoom).
- Whether the newer live meeting layout still shows every typed box of the older one (ads to brief, what to tell the client, notes). Only the loader and the comments were read.
- The values of the `person` tag, and how many creatives per brand are tagged today.
- Product read from an ad's link, the join of ads to landing pages, and grouping copy into themes: none tested on data. Sizes are guesses.
- Whether the ad sheet already shows cost per sale by day with change markers.
- Whether Atria offers copy analysis, and whether its tags could feed Locus instead of our own.
- Who uses Benchmarks, Money leaks and the agency This month tabs today. The cuts are judged from the question tables, not from usage logs.
- The screen counts in section 4 were counted by hand.
- "Built today" for pages carried from round 3 and 5 was not re-checked.
- Web claims about Motion, Atria, Triple Whale, Northbeam, AgencyAnalytics and Whatagraph are from vendor and review pages. Varos returned nothing.

Sources used on the web: https://help.motionapp.com/en/articles/8757626-identify-creative-trends-with-comparative-reports , https://motionapp.com/faq , https://motionapp.com/solutions/creative-reporting-tool , https://intercom.help/atria-e5456f8f6b7b/en/articles/13885360-find-winning-ad-formulas-with-raya-s-ai-creative-tagging , https://tryatria.com/features/meta-ads-analytics , https://www.triplewhale.com/blog/triple-whale-vs-northbeam , https://improvado.io/blog/northbeam-vs-triple-whale , https://blog.coupler.io/whatagraph-vs-agencyanalytics/amp/ , https://www.g2.com/compare/agencyanalytics-vs-whatagraph
