# Locus structure proposal: WelLTV first

Date: 2026-11-23. Read-only work. Nothing in the repo, Locus, Meta, Klaviyo or Slack was changed.

Lens: start from WelLTV and the best market tools. Copy their naming, grouping, page header and drill-down wherever they are clearer than ours. Say where Locus should differ on purpose, because Locus also runs ads, creative and the agency itself.

## How to read this

Source tags on every claim:
- **[code]** = an audit report read it in this worktree today.
- **[live]** = an audit report pulled it from Locus read tools today.
- **[memory]** = a standing note of Cole's (history.md).
- **[welltv]** = seen in the 5 WelLTV screenshots or its App Store listing.
- **[market]** = market.md (vendor pages, search, memory).
- **UNVERIFIED** = nobody confirmed it. Listed again in section 12.

What I read: history.md and welltv.md in full. The truth table and recommendations of views-nav.md. Sections 3 to 5 of market.md. The "still outside Locus" and recommendation sections of every other report. For inventories and verification sections I used the digest in the task. reports-client.md is not on disk, so that area comes from the digest only. I did not call Locus, so every [live] fact is the audit reports' reading, not mine.

Sizes: S = under a day. M = a few days. L = a week or more.

Timing rule [memory, rule 47]: nothing here ships to the team before Dec 1. Each page gets a clickable mock with real data and Cole's yes before any build [memory, rules 29 and pattern 2].

---

## 0. The idea in ten lines

1. **Two left menus, not one.** Agency view has its own menu. A picked brand has its own menu. A client login is the brand menu with the team-only pages removed. [market: AgencyAnalytics, Assembly; welltv: one labelled Agency group]
2. **Groups are subject nouns.** Results, Customers, Ads, Email & SMS, Creative, Calendar, Reports. No verbs, no time words (Today, Make, Money, Launch as a group all go). [welltv]
3. **Pages are listed in the left menu under their group**, like WelLTV. The top tab row goes away. One in-page section bar is the only other level.
4. **"Snapshot" is the first page of every numbers group** and always means the one-screen answer. Ads > Snapshot answers "what is live right now". [welltv]
5. **Summary page, then breakdown page.** No page is longer than two screens. [welltv, market]
6. **One header on every page**: group, title, purpose in 12 words or fewer, period, one main action, source and freshness. The purpose line is visible again. [welltv, market, memory rule 14]
7. **One name per page.** Menu label = page title = crumb = search result. One PAGES table in the code feeds all of them. [code: four TAB_CRUMB blocks today]
8. **"Calls" becomes "Suggested changes".** "Call" then only ever means a meeting, and the app says "meeting" for those.
9. **Everything agency-only sits in Agency view** under one group called Agency. Nothing agency-only shows under a brand. [welltv, market]
10. **Net result: fewer places.** Under a brand today there are 44 tabs plus 16 second-row switches [code]. This proposal has 37 pages for the team and 34 for a client. Agency view has 21.

---

## 1. The left menus

Legend for the tables:
- **T** = team only. Hidden from a client login.
- **Owner** = Cole only.
- **If on** = shows only when the brand has that thing connected or switched on.
- "From" = today's page ids and labels [code: views-nav truth table].

Shared parts of both menus:
- **Top strip (view marker)**: "Agency view: all 12 brands" or the brand's logo and name. Always visible. [market]
- **Pinned**: each person's own 3 to 5 pages at the top of the menu. [welltv]
- **Search** (Ctrl K) in the top bar. Finds every page, sub tab, settings section, brand and person.
- **Ask** button in the top bar (shortcut to the Ask Locus page).
- **Tasks** button in the top bar, team only. It is a person's list, not a brand's page, so it is not in the brand menu.
- Groups fold. Only the group you are in is open.

### 1.1 Agency view menu (team only, all brands)

Rule: a client login can never reach this menu. No page here has a client version.

#### Top of the menu (no group)

| Page | Purpose line shown on the page | Sub tabs | From |
|---|---|---|---|
| **Portfolio** | Every brand on one row: results, what is live, what is waiting. | Snapshot (one row per brand: MER against goal, spend pace, kept, live campaigns, changes waiting, cards stuck, open asks, last client update). Results (column sets: Month, Profit, Sales). Customers (LTV to CAC per brand). | Today > Morning (Agency board, v4.js). Command Center (command.js, built and hidden by the v4 redirect) [code]. The five dead all-brand boards: P&L, Customers, Store, Costs, Month [code]. |
| **Tasks** (also the top bar button) | Everything you and the team owe, from every source. | Mine. Everyone. By person. | My work (mywork). Clients > Tasks (tasks). Tools > Team workload (workload). Morning "You need to do" (todo.js). Leak "Make it a task". |
| **Meetings** | Today's meetings, notes to review, and the record. | Today (Start buttons: Monday team meeting, each client meeting, kickoff). To review (Fireflies notes that need a person). Past. | Clients > Meetings (calls). Client meeting (ccall) door. Dead: actions, monday, meetings ids. |
| **Requests** | Open asks with every client, oldest first. | Waiting on us. Waiting on the client. Done. | Clients > Requests (requests), Agency view. |

#### AGENCY (the WelLTV "Agency" group, grown to fit an agency that also runs itself)

| Page | Purpose line | Sub tabs | From |
|---|---|---|---|
| **Clients** | Every client's health: results, money, contact, and risk. | Health (retainer, paid this month, margin, months as a client, notice date, results against goal, last sign-in, open asks, overdue cards, last meeting, one score with the reason). Logins (who can sign in, last seen). Onboarding (each client in setup, step by step, ours and theirs). | Agency settings > Clients. /api/clients. New client modal (newclient.js). Morning "You need to do" card. Command Center "Setting up". |
| **Billing** (Owner) | Retainers, invoices and notice dates for every client. | Retainers (MRR, status, card on file, next invoice). Invoices (last 6 per client, failed in red). Agreements (signed date, term, notice window, signed copy). | Brand settings > About > Retainer billing. p_contract. New client modal. |
| **Agency profit** (Owner) | What each client pays, what it costs us, what we keep. | By client. Agency P&L (new, from the Ledger). | Tools > Agency economics (economics). |
| **Team** | Who is on the team, what they cost, and their week. | People (role, email, Slack, sign-in, brands, cost, check-in role). Scorecard. Capacity (later). | Agency settings > Team and access. "Set people's costs" modal. Tools > Team scorecard. Hard-coded rosters in checkin.js. |
| **System health** | Is anything down, unplugged or failing? | Status (platform outages). Integrations (one row per brand, one dot per tool). Jobs (failing jobs named in words). | Tools > Platform status (pulse). Agency settings > Integrations and Data and jobs. /api/schedule-health. /api/smoke. |
| **How we work** | Our SOPs: how we buy, launch, review and onboard. | SOPs. Your role. Not in Locus yet (the list in section 7). | Tools > Guide (guide). sop.js. Ask Locus Skills. Strategist knowledge files. |

#### ADS (all brands)

| Page | Purpose line | Sub tabs | From |
|---|---|---|---|
| **Snapshot** | What is live in every ad account right now. | None. One row per brand: campaigns on, ad sets on, ads on, daily budget, spend today, 7 days against goal, the offer running, starts or ends in 48 hours, one warning chip. Click a brand to open its Live now. | New. Built from meta_campaigns, meta_adsets (synced every 6 hours with start and end times) [code]. Reuses todayAll and /api/season-meta. |
| **Suggested changes** | Every brand's suggested ad changes in one queue. | To decide (three piles: Scale, Fix or refresh, Turn off). Watching. Done. | Ads > Calls (buyer), Agency view. |
| **Load ads** | Finished ads waiting to go into the ad accounts, paused. | Ready. Scheduled. Loaded. | Ads > Launch (launch), Agency view. |
| **Changes made** | What we changed in every ad account, and why. | Ours. Everything. | The all-brands change log that exists and cannot open (not in VIEW_BOTH) [code]. |
| **Market check** | Was yesterday off for everyone, or only for us? | Right now. Yesterday. Last 30 days. | Today > Day check (yesterday). Alerts. |

#### EMAIL & SMS (all brands)

| Page | Purpose line | Sub tabs | From |
|---|---|---|---|
| **Snapshot** | Email and SMS across every brand, and this week's sends. | Board (8 columns: revenue, share of store, flows against campaigns, list growth, missing core flows, deliverability verdict, next send, needs a look). This week (every scheduled send and every draft waiting on a yes). | The 16-column all-brands email board, built and unreachable [code]. |

#### CREATIVE (all brands)

| Page | Purpose line | Sub tabs | From |
|---|---|---|---|
| **Production** | What is stuck across every brand's ads in production. | Needs someone (in Review over 2 days, approved and not loaded, waiting on a client, no owner, late). All cards (list). Bottlenecks (days per stage, per brand and person). | Make > Pipeline (production), Agency view. |
| **Creators** | Creator programs side by side: in, approved, launched, sold. | Scorecard. Waiting for a yes (creator set moves, VIP moves). | Ads > Trybe (trybe), Agency view. /api/creator-engine/all (no screen today). |

#### CALENDAR, REPORTS, ASK (single pages)

| Page | Purpose line | Sub tabs | From |
|---|---|---|---|
| **Calendar** | Every brand's next 13 weeks on one screen. | All brands (lanes). Live sale (in season only: every brand's sale, hour by hour). | Calendar "13 weeks" lanes. Season > War Room, Agency view. |
| **Reports** | Reports to send this week, and what went out. | To send (drafts across brands, daily updates and weekly reports). Sent. Not sending (brands with no report and why). | Reports > Daily, Weekly and monthly, Agency view. |
| **Ask Locus** | Ask anything across every brand. Every answer comes from live data. | Ask. Recent. Saved. | Top bar Ask. Reports > Dashboards. Agency settings > Ask Locus. |

**Foot of the menu:** Agency settings (Integrations for Mobius's own accounts, Slack and sending, Shared links, Ask Locus setup, Your profile). Clients, Team and Data and jobs move out of settings into the Agency group above.

Agency view total: 21 pages.

### 1.2 One-brand menu (team with a brand picked, and the client login)

Rule: every page here is about this one brand. No page shows another brand, a cross-brand average or a team page [memory rules 36, 37].

#### Top of the menu (no group)

| Page | Purpose line (team wording / client wording) | Sub tabs | From | Client |
|---|---|---|---|---|
| **Home** | How the brand is doing today and what needs you. | None. One screen. Team blocks: verdict sentence, 6 tiles, Live now strip, What changed yesterday, the morning card lanes (Media buying, Creative, Client), tracking and outage banner, "Start the client meeting" button. Client blocks: verdict, 4 tiles, What we did this week, What we need from you, Next meeting, To approve. | Today > Morning (morning). Slack morning card. Client welcome card (clients.js). Retired Overview. | Yes, client blocks |
| **Requests** | What the client owes us and what we owe the client. / What we need from you, and what you asked for. | Waiting on Mobius. Waiting on the client. Done. | Clients > Requests and Reports > Requests (same page, two homes today) [code]. | Yes |
| **Meetings** | The next meeting, the last recap, and what was agreed. | Next (date, join link, agenda; team sees the Start button). Last recap. Decisions. To review (T). Past. | Clients > Meetings (calls). Clients > Client meeting (ccall). Morning "Client call" button. | Yes, without To review, transcript or internal tasks |

#### RESULTS (was Money)

| Page | Purpose line | Sub tabs | From | Client |
|---|---|---|---|---|
| **Snapshot** | This month against the plan: revenue, ad spend, MER, profit. | This month. Plan. What if. History. | Money > Month (month). Plan page (plan, no tab today). Tools > Calculators (calc, titled "Scenarios"). Quarter and weekday rhythm cards. | Yes. Plan is read only unless Cole says clients may edit. |
| **Profit** | What the store kept after ads, product costs and fees. | Profit. Check the numbers (Costs and Data health). | Money > P&L (profit). Costs (costs). Data health (health). | Yes. "Check the numbers" is T. |
| **Sales** | Orders and revenue by day, new against returning, top products. | Sales. Products (Best sellers, Stock risk if a feed exists, New and coming). Lucky only, behind a switch: Factory orders, New designs. | Money > Store (store). Products > Stock, Buying, Drops (stock, buying, drops). /api/hub/stockads. | Yes. Cost and margin hidden unless switched on. |
| **Website** | Where visitors drop between landing and buying. | Funnel. Traffic. Pages. Behaviour (Clarity). Search (if Search Console is linked). | Money > Site (website). Money > Search (search). | Yes |
| **Leaks** | Where money is leaking, ranked, with the fix for each. | Ads. Search terms. Website. Email. Lessons (T). | Today > Leaks (leaks). | Yes, read only |

#### CUSTOMERS (WelLTV calls this Retention)

| Page | Purpose line | Sub tabs | From | Client |
|---|---|---|---|---|
| **Snapshot** | Is a customer worth more than they cost to get? | None. Verdict, 6 repeat tiles counted as people, revenue mix sentence, survey card folded. | Money > Customers (customers): verdict, gauge, tiles. | Yes |
| **Cohorts** | Value per customer, by the month they first bought. | By month (heat grid, plus the monthly CAC and payback line). By first product. | Customers cohort table. /api/customers series (returned, never drawn) [code]. /api/cohorts (back end with no screen) [code]. "First product then next product". | Yes |
| **Repeat orders** | How many customers buy again within 30 to 365 days. | By window. By product (when line items exist). | "Ordered again" row in the Customers table. | Yes |
| **Time between orders** | When the second order comes, so follow-ups land on time. | None. | Median days to second order (one number today) [code]. | Yes |

#### ADS

| Page | Purpose line | Sub tabs | From | Client |
|---|---|---|---|---|
| **Snapshot** | What is running, what it spends, and is it on goal. | None. Header strip (campaigns on, ad sets on, ads on, budget a day, spent today, 7 days against goal), one tile per platform, starts and ends this week, account warnings, the click to purchase funnel. | Ads > All (channels). Meta "Today" (mtoday). | Yes |
| **Live now** | Every campaign, ad set and ad that is on right now. | On now. Starting soon. Ended in 7 days. Everything. Switches: Tree or Pictures. Group by offer. Platform. | Ads > Meta > Campaigns (campaigns). Launch "Launched and scheduled". War Room drill-in. | Yes, read only, "Running" instead of ACTIVE |
| **Suggested changes** (T) | Changes Locus suggests in the ad accounts. You say yes or no. | To decide (Scale, Fix or refresh, Turn off). Watching. Done. | Ads > Calls (buyer). | No. A client reads Changes made and Live now. Opens for a brand with "This client runs their own ads" on (Fela). |
| **Changes made** | What we changed in the ad accounts, and why. | Ours (with the why). Everything (T: every account change, with undo). | Ads > Updates (adupdates). Meta > Changes (changes). Google > Changes (gchanges). | Yes, "Ours" only |
| **Load ads** (T) | Finished ads waiting to go into the ad account, paused. | Ready. Scheduled. Loaded. | Ads > Launch (launch). | No (the Lucky HQ frame login keeps its access) |
| **Ad results** | Which ads and angles win, shown as pictures. | Gallery. By angle. Ready to judge. New against proven. By landing page. | Meta > Ads (adcreative). Ads > Tests (angles, tests). | Yes, without Ready to judge |
| **Meta** | Meta in depth: trends, pacing, breakdowns and audiences. | Overview. Trends. Breakdowns. Audiences. | Ads > Meta (meta). Meta Today and Averages. | Yes, read only |
| **Google** (If on) | Google Ads in depth: campaigns, search terms and Shopping. | Overview. Campaigns. Search terms. Ads. | Ads > Google (google, gcampaigns, gads, gterms). | Yes, read only |
| **TikTok** (If on) | TikTok ads in depth. | Overview. | Ads > TikTok (tiktok). Not connected on any brand today [live], so hidden everywhere until it is. | Yes |

#### EMAIL & SMS (its own group, as in WelLTV and in the pre-v4 Locus menu)

| Page | Purpose line | Sub tabs | From | Client |
|---|---|---|---|---|
| **Snapshot** | Is email and SMS doing its job for the store? | None. One sentence, 4 tiles, Needs a look, Next 7 days, Last 7 days, Changed this week. | Money > Email (email), top cards. | Yes |
| **Campaigns** | What we sent, what is going out, and what each made. | Upcoming. Sent. By audience. A/B tests. | Email page "Recent campaigns" and "Drafts and scheduled" (card 9 today). | Yes. Write buttons become "Ask Mobius" unless Cole says clients may write. |
| **Subject lines** | Which subject lines and send times get opened and bought from. | Subject lines. Send times. | Subject and send time data already fetched (klaviyo.js) [code]. | Yes |
| **Flows** | Which automations are on, and what each one earns. | Core flows (checklist by trigger type). All flows. | Email page "What Klaviyo is running". | Yes |
| **List and forms** | Is the list growing, and where do sign-ups come from? | Growth. Forms. Segments. | "Biggest lists and segments". | Yes |
| **Deliverability** | Are we landing in the inbox, by inbox provider? | None. | The six rate lines on the Email page. | Yes |

#### CREATIVE (was Make)

| Page | Purpose line | Sub tabs | From | Client |
|---|---|---|---|---|
| **Production** | Every ad from idea to approved, one card each. | Board (Ideas, Brief, Making, Review, Approved). List. Running (cards whose ads are live or stopped, with results). | Make > Pipeline (production). | Yes, the client version ("Needs you" and "Coming up") |
| **Approvals** | Ads and emails waiting for a yes. | Waiting on you. Waiting on the team (T). Approved. | Pipeline Review column. Client Production "Needs you". Requests approvals (unused today [live]). review.html links. | Yes |
| **Creators** (If on) | Creator videos to review, to launch and live, and the people. | Today. Videos (To review, To launch, Live, Re-edit winners). People (By creator, Follow up, Own ad sets, VIP). Community (Discord, T). Brief (the creator brief editor). | Ads > Trybe (trybe, 10 sub views). Briefs (amb). | Yes: a plain funnel, top videos, the brief read only |
| **AI ads** (T) | Make ad pictures and copy with AI from the brand file. | Pictures. Copy. | Make > Studio (studio, copy). | No |
| **Library** | Photos, footage, finished ads and reference ads for this brand. | Photos. Footage. Finished ads. Reference ads (T). | Make > Library (library). Make > Inspiration (inspo). Card files. | Yes, without Reference ads |

#### CALENDAR, REPORTS, ASK (single pages)

| Page | Purpose line | Sub tabs | From | Client |
|---|---|---|---|---|
| **Calendar** | Everything customers will see, and when. | Month. This week. Offers. Live sale (in season only). | Calendar (calendar). Season > Offers and dates (season). Season > War Room and The plan (warlive, warplan). | Yes. No owner names, no internal steps, no call sheet. Live sale read only, without the raise or cut call unless Cole says so. |
| **Reports** | Every report we sent, and the one being written now. | Weekly and monthly. Daily update. Shared pages. | Reports > Weekly and monthly (reports). Reports > Daily (brief). Hand-built client pages (r.html, no screen today). | Yes, sent items only |
| **Ask Locus** | Ask anything about this brand. Every answer comes from live data. | Ask. Recent. Saved. | Top bar Ask. Reports > Dashboards (dash). | Cole's call (UNVERIFIED whether WelLTV clients get Ask) |

#### BRAND (foot of the menu)

| Page | Purpose line | Sub tabs | From | Client |
|---|---|---|---|---|
| **Brand file** | What we know about the brand: answers, research, voice, rules. | Onboarding answers (T). Research. Voice. Rules. Call sheet and who does what (T). | Make > Brand (answers, research, voice). Season "Call sheet". | Read only: approved personas, voice, rules |
| **Billing and agreement** | The plan with Mobius, invoices, and the signed agreement. | Plan. Invoices. Agreement. | Brand settings > About > Retainer billing. p_contract. Onboarding links. | Yes, read only |
| **Settings** | Goals, integrations, sending and who can sign in. | About. Goals and ad rules. Integrations. Slack and sending. Stock and factories (If on). People with access. | Brand settings (BRAND_SECS). | Yes: About, Integrations (client wording), People with access (read only) |

One-brand total: 37 pages for the team while TikTok is hidden (38 once it connects), 34 for a client (no Suggested changes, Load ads, AI ads).

### 1.3 What the split guarantees

- **Nothing agency-only in the brand menu**: Tasks, Portfolio, Clients, Billing (all clients), Agency profit, Team, System health, How we work, Market check and the all-brand boards exist only in Agency view. Today they are spread over Tools, Clients, My work and Ads [code].
- **Nothing client-only in the Agency menu**: Home, Billing and agreement, the client blocks, and the Customers group exist only under a brand.
- **Same word, same meaning in both views.** Ads > Snapshot is "what is live" for all brands or for one. Requests is the ask list for all brands or for one. No word changes job between views. Today "Clients" means three things [code].
- **The brand menu is identical for every brand**, with "If on" pages hidden, never greyed. [market: Motion]
- **The Lucky HQ frame keeps working.** Its seven page ids stay as deep links: calendar, buyer, launch, campaigns, adcreative, changes, adupdates [code: hq.js]. Only labels change.

---

## 2. Renames

One rule: a rename only counts when the page is also in the right place (pattern 1 in history.md: renaming without re-homing brought the confusion back).

### 2.1 The word for ad decisions

**Ads > Calls becomes Ads > Suggested changes.** Rows are "suggested changes". The buttons stay Yes and Later.

Why this word over the others:

| Option | Verdict |
|---|---|
| Calls | Out. Means a meeting to Cole, and the code uses `calls` for Meetings [code]. No ads tool uses it [market]. |
| Today's calls, Buyer list | Banned [memory rule 1]. |
| Moves (started 11-10, half applied) | Out. Cute, not a market word, and nobody outside Mobius knows it [memory rule 5]. |
| To do today | Out. Clashes with Tasks and with Home. |
| Actions, Recommendations | Market words [market]. "Recommendations" is long. "Actions" does not say they are not done yet. |
| **Suggested changes** | Says three true things: Locus suggests, a person decides [memory rule 43], and it is about changes to the account. It pairs with **Changes made**, so the two pages explain each other. It cannot be read as a meeting. |

Where the word "call" must be removed [code]: the tab, title and crumb; "N calls on your ads today"; Tests "Needs a call" (becomes "Ready to judge"); "Open calls", "Call it", "tests to call" on Morning; the Slack post name; the write reason "From the Buyer list"; `TAB_CRUMB.buyer` ("Buyer list", a banned name still in code). After this, "call" appears nowhere, and "meeting" is the only word for a meeting (finish the 10-20 rename in every label, tour, guide line and Slack line).

### 2.2 Full rename table

| Old | New | Why |
|---|---|---|
| Today (group) | removed; **Home** under a brand, **Portfolio** in Agency view | "Today" is a time, not a subject. Three things are called Today [code]. Portfolio is WelLTV's word [welltv]. |
| Today > Morning | **Home** / **Portfolio** | Same. Morning has no purpose line at all [code]. |
| Today > Leaks | **Results > Leaks** | It is about the store's money. |
| Today > Day check | **Ads > Market check** (Agency view) | The name says nothing. The page asks "was it a bad day on Meta for everyone". Never bring back "Yesterday" [memory rule 2]. |
| My work | **Tasks** (top bar and Agency view), sub tab "Mine" | One list. "Work" as a place is banned [memory rule 1]. |
| Money (group) | **Results** | "Money" mixes store profit, ad spend and agency billing. The market splits brand profit from agency billing [market]. Agency money is now Agency > Billing and Agency profit. |
| Money > Month | **Results > Snapshot** | WelLTV: Snapshot first in every group. Title today is the month's name, the label is "Month", the crumb a third thing [code]. |
| Plan / Goals (the plan page) | **Plan** (sub tab of Snapshot) | "Goals" already means ad goals in Brand settings. One word. |
| Money > P&L | **Profit** | The page title already says Profit [code]. A client does not say P&L. |
| Money > Store | **Sales** | The page title already says Sales [code]. "Store" next to "Site" confused Cole. |
| Money > Site | **Website** | The title, settings and integration text already say Website [code]. |
| Money > Search | **Website > Search** | Two thin pages become one. |
| Money > Customers | **Customers** (group): Snapshot, Cohorts, Repeat orders, Time between orders | WelLTV's Retention group, with the Locus word. Name what it counts [memory rule 7]. |
| Money > Email (label flips to "Attentive") | **Email & SMS** (group) | Three names today: Email, Klaviyo, Attentive [code]. It is a channel the agency runs, like Ads. |
| Ads > Calls | **Suggested changes** | Section 2.1. |
| Ads > Updates (titled "Ad updates") | **Changes made** > Ours | Says what it is. |
| Meta > Changes, Google > Changes | **Changes made** > Everything | Three change lists become one. |
| Ads > Launch | **Load ads** | Nothing goes live. Ads go into Meta paused [code]. A verb alone reads like a button. |
| Ads > All | **Ads > Snapshot** | "All" says nothing. Four crumb names for one page today [code]. |
| Meta > Campaigns | **Live now** | Answers the question Cole asks. |
| Meta > Ads | **Ad results** > Gallery | Ends "Ads > Meta > Ads". |
| Ads > Tests: Every test, Needs a call | **Ad results** > By angle, Ready to judge | Removes the third "call". |
| Meta "Today" | **Meta > Trends** (pacing view) | A fourth "Today". |
| Ads > Trybe | **Creative > Creators** | Cole and clients say creators. Lucky is not on Trybe. Trybe stays the name of the connection only. |
| Trybe sub views: Queue, Recuts, Creator sets, Creators, Briefs | To launch, Re-edit winners, Own ad sets, By creator, Brief | Each says the job. |
| Make (group) | **Creative** | A verb used as a noun. The team says creative [market, code]. Brand notes do NOT sit under it (banned: "Creative > Brand") [memory rule 2]. |
| Make > Pipeline (also titled Production, and "Work > Production" in old text) | **Production** | The module, the client page, Slack, Asana and the market all say Production [code, market]. One name. |
| Pipeline columns Ready, Scheduled, Off | Approved, In Meta not started, Stopped | Each says the state [code: make.md]. |
| Make > Studio; switch Ads / Words; title "AI ads"; "Copy desk" | **AI ads**; Pictures / Copy | Title already says AI ads. "Copy desk" is banned [memory rule 2]. |
| Studio "From Asana" | From the board | It reads the board's own table [code]. |
| Make > Library, Make > Inspiration | **Library** > Photos, Footage, Finished ads, Reference ads | One place for files. |
| Make > Brand; "Client answers" | **Brand file**; "Onboarding answers" | It is what we know, not what we make. |
| Calendar > Season | **Calendar > Live sale** (in season) and **Calendar > Offers** (all year) | "Season" means nothing. |
| War Room | **Live sale** (War Room can stay the Slack nickname) | Plain English for clients and new hires. |
| The plan (season) | **Live sale > Goals and budget** | Says what is inside. Two pages share the title "The Plan" today [code]. |
| Offers and dates | **Offers** | Dates are the Calendar's job. |
| "13 weeks" | **All brands** | It is a view of brands, not a number. |
| "Pencilled" | Not confirmed | Matches the meeting screens. |
| "+ New date" | + Add to calendar | It adds sales, emails, texts, ad launches, posts. |
| Calls > "Drops and sales" | Ads that end with a sale | "Drops" means three things today [code]. |
| Products > Buying, Drops | Factory orders, New designs (Lucky only) | "Buying" reads as media buying. |
| Reports > Daily | **Daily update** | Matches what the client gets. |
| Reports > Dashboards | **Ask Locus > Saved** | A dashboard here is a saved answer. |
| Clients (group under a brand) | removed; **Requests** and **Meetings** sit at the top | The word only makes sense in Agency view [memory, history E3]. |
| Clients > Client meeting | the **Start the client meeting** button on Home and on Meetings | It is a screen you share, not a list. Eight doors today [code]. |
| Tools (group) | removed | Each page moved to where it belongs. |
| Tools > Calculators (titled "Scenarios") | **Results > Snapshot > What if** | Two names today. |
| Tools > Platform status ("Pulse" words remain) | **Agency > System health > Status** | One place for "down" and "unplugged". |
| Tools > Guide | **Agency > How we work**; client gets Help in the profile menu | The Guide teaches the October menu [code]. |
| Tools > Agency economics | **Agency > Agency profit** | Says the question. |
| Tools > Team workload | **Tasks > By person** | It is a due list, not workload [code]. |
| Agency settings > Data and jobs; Brand "Data and costs" | System health > Jobs; Profit > Check the numbers | Four look-alike names today. |
| Integrations / Connections (six names) | **Integrations** everywhere | Never "Settings > Connections" [memory rule 2]. |
| "Kept $-442" | "lost $442" | Reads like a typo in Slack every morning [live]. |
| "Client" as a column header | "Brand" | House rule. |

---

## 3. Removals and merges

Every build in section 5 is paid for here [memory: every "build new" names what it removes].

### 3.1 Remove

| Remove | Why | Source |
|---|---|---|
| **Social** from the menu. Stop socialPostTick and socialResultsTick. Take the Social routes off the client allowlist. Disconnect Lucky's four accounts after Cole's yes. Keep the data. | On for zero brands. Lucky has 0 posts scheduled. The ticks do not check that Social is on. A client can turn it back on. | [live], [code] |
| **Products as a group.** Stock, Buying, Drops go. One lean Products sub tab under Sales for every brand. | Lucky is the only brand with a feed. The "installs the Shopify app" promise is false on 12 of 12 brands. | [live], [code] |
| **Buying and Drops for clients.** Lucky only, behind a per-brand switch, renamed. Better: move them to Lucky HQ and link out. | Locus is Mobius only [memory rule 41]. 16 overdue order dates suggest nobody runs buying here (UNVERIFIED today). | [memory] |
| **Tools group.** | Mixed brand tools with agency pages. | [code] |
| **Clients group under a brand** and the "Clients" rail button a client login can see. | Opens the retired Overview for a client. | [code] |
| **Client meeting tab, and 6 of the 8 doors into a meeting screen.** Keep two: Home button and Meetings. | Three names for one screen. | [code] |
| **Dashboards page.** Saved answers live on Ask Locus. | Ask exists in three places. | [code] |
| **Day check under a brand.** Its "Right now" card becomes a banner on Home. The page lives in Agency view only. | Its picker does nothing; it reads as a team page. | [code] |
| **"Advertisers online" sign** unless sources come from a short allow list. | Cites Wikipedia and game patch notes. | [live] |
| **Rail badges idea.** Do not add counts to the menu. | "No counters or badges that read like homework" [memory rule 21]. Counts live on Home and Portfolio. | [memory] |
| **"Use the old Locus"**, the v3 rail, `!V4` branches, old NAV, "Old layout" button on meeting screens (after Cole confirms nobody uses it). | Offered to clients too. | [code] |
| **Dead code**: actions.js (677 lines, loaded on every page), ROLE_TABS, ROLE_HOME, applyRole, TAB_WHO, whoChip, clientCan (always true), META_RAIL, ACCOUNT_JOBS, CHANGE_JOBS, the `if (false)` block, the Creative browser code, renderStore, amb.js renderAll, the dead Agency stock table, the first TOURS object. | No effect on screen; misleads search and Ask Locus. | [code] |
| **Old ids as pages**: overview, today, war, actions, monday, meetings, mbrowser, brand, socialresults. Keep them only as redirects. Send the three show() fallbacks to Home. | The retired Overview still renders. | [code] |
| **The season name and show/hide setting** in Agency settings. | Does nothing in v4. | [code] |
| **The Golf Sock, SpeedIn (if not live), Harborline Supply** from active sync. One `paused` flag on the brand drives every job. Add an "onboarding, hands off" state for Dental Fresh and Veterinary Formula. | Hourly errors; Synergy is not ours yet and still raises alarms. | [live], [memory] |
| **Lineup app** after Nick has a Locus login; the Vercel project and `launch-calendar/`; `2026-q4-playbook/`; `supply/index.html` to a redirect. | Second faces on the same data. | [code] |
| **Rules text view in Creators**, the second Discord invite field. | Help text posing as a page. | [code] |
| **Stale menu names outside the shell**: sop.js, hub.js rows, alerts.js, integrations.js cards, newclient.js, smoke.js, the Ask Locus system prompt. Generate them from the PAGES table. | They teach the old menu. | [code] |

### 3.2 Merge

| Merge | Into | Why |
|---|---|---|
| My work + Tasks + Team workload + "You need to do" + leak tasks + meeting tasks | **Tasks** (one view over every source, with a Source chip) | 8 task systems today. Locus Tasks has 0 open while Asana has 47 [live, UNVERIFIED count]. |
| Updates + Meta Changes + Google Changes + all-brand change log | **Changes made** (Ours / Everything) | Three lists. |
| Month + Plan + Calculators | **Results > Snapshot** sub tabs | Plan has no tab and is the edit mode of Month. |
| Site + Search | **Website** | Two thin pages. |
| Store products card + Stock + stockads | **Sales > Products** | Product facts sit on four pages. |
| Library + Inspiration + card files | **Library** | Four stores, one search that sees one. |
| Tests (angles, tests) + Meta Ads gallery | **Ad results** | Same ad set judged in two places with different words. |
| Trybe + Briefs (10 sub views + 7 in a second list) | **Creators** with 5 sub tabs, one switch drawn once | Two switch lists that disagree. |
| Calendar + Season pages + 15 calendar renderers | **Calendar** (one component, sub tabs) | Section 5.4. |
| War Room / The plan double switcher | one section bar | Two switchers on one page. |
| p_call (screen) + p_meeting (Fireflies) | one meeting record | One meeting makes two rows today. |
| Requests under Clients + Requests under Reports | one **Requests** at the top of the brand menu | Same page, two homes. |
| Platform status + Integrations grid + Data and jobs + smoke check | **System health** | "Is something down" and "is something unplugged" are one question. |
| Agency settings > Clients + Team and access + costs modal + checkin.js lists | **Agency > Clients** and **Agency > Team** | Four rosters disagree; non-employees count as 160 team hours [live]. |
| Five funnel drawings | one funnel component | Section 5.3. |
| Five ad cards | one ad card and one ad pop-up | They drift. |
| Rule row + AI row for the same ad set | one row per object on Suggested changes | Yak shows one ad set twice with opposite advice [live]. |
| Three "things to change" counting rules | one rule | Lucky says "Nothing to change" and "2 to change" at once [live]. |
| Four goals for one brand (Dartee $47, $80 at 2.0x, $47 at 3x, Cole's $47 at 2.5x) | one goal read, from Brand settings > Goals and ad rules | Nothing else in this proposal is trusted until this is true [live]. |
| Three core-flow detectors, two benchmark tables, three owner maps, three stock rules | one each, on the server | Hand-copied logic has already drifted [code]. |

---

## 4. Page header standard and split plan

### 4.1 The header (same on every page, both views)

Copied from WelLTV's 3-line header and the market's fixed header [welltv, market].

```
ADS                                              [Period: Last 7 days]   [ Main action ]
Live now
Every campaign, ad set and ad that is on right now.
On now | Starting soon | Ended in 7 days | Everything          Meta, read 12 min ago
```

1. **Eyebrow**: the group name in small caps, in the one accent colour. Replaces the crumb.
2. **Title**: the menu label, word for word. The brand name is in the top strip, not in the title ("Morning: Brand" style titles go).
3. **Purpose line**: one sentence, 12 words or fewer, always visible. A client wording where the team wording does not fit. No instructions ("Read it, adjust the wording, send it" goes into the page).
4. **Period**: one control, same place, only on pages where it works. A page with a fixed window prints the window as plain text ("This calendar month").
5. **One main action** on the right, with words, not an icon [memory rule 17]. Hidden from a client unless that client is opted in [memory rule 37]. Everything else goes in the "..." menu, which keeps Tour, Metrics and Help only.
6. **Section bar**: the sub tabs. Sticky. Deep-linkable (`?open=live&sec=soon`). The only way a page is split.
7. **Freshness and source**: one line at the right of the section bar ("Meta, read 12 min ago"). Every number card also carries a **source chip** (Triple Whale, Meta, Klaviyo, GA4, Shopify, Clarity, Stripe) [welltv; memory rules 24, 31].

Rules that go with it:
- **First thing under the header is one verdict sentence**, then at most 6 tiles in a 3 by 2 grid [welltv; memory rule 15].
- **Two-screen rule**: a page longer than two screens gets a sub tab or loses a block [market].
- **Drill-down opens a centred pop-up** (bottom sheet on a phone), never a longer page, never a side drawer, never a new tab [memory rules 11, 30]. The market uses side drawers; Locus differs on purpose.
- **Every tile opens a pop-up** with the day-by-day line, a breakdown and the definition [memory rule 13].
- **Empty state**: says what is missing and has one button to fix it [market]. A page with no data never shows dashes.
- Central time on everything [memory rule 10].

Code change: one `PAGES` table `{id, group, label, purpose, purpose_client, view: agency | brand, client: yes | no, owner_only, parent, if_on}` replaces NAV4, TAB_TITLE, the four TAB_CRUMB blocks, TAB_PURPOSE, the rail tooltips, the search list and the Ask Locus page map. Delete lx.css:37 and the nine strip sites. Every module uses pageHead (amb.js, meta.js, season.js, studio.js do not today) [code]. Size M.

### 4.2 Split plan for every long page

| Page today | Blocks today | Becomes | What moves or goes |
|---|---|---|---|
| Morning (brand) | 9 stacked blocks | **Home**, one screen | Site funnel moves to Website > Funnel (a compact copy stays). "Where revenue came from" goes to Ads > Snapshot. Leak strip becomes one line ("27 leaks, biggest about $3.3K a month") and never sums overlapping leaks. |
| Leaks | 27 open rows on Dartee [live] | sub tabs Ads / Search terms / Website / Email / Lessons; top 3 open, rest folded | Meta cut and trim rows leave; they live on Suggested changes. Benchmark guesses read "could be worth up to" and never outrank measured money. |
| Day check | 6 stacked cards | Market check: Right now / Yesterday / Last 30 days | Agency view only. |
| Month + Plan | Plan has 14 blocks | Snapshot: This month / Plan / What if / History | "Goals and break-even" card leaves Plan; it lives only in Settings > Goals and ad rules. |
| P&L | 8 tiles + 4 cards | Profit: tiles, waterfall, chart | Forecast card (Snapshot owns it) and "Who the money came from" (Sales owns it) go. |
| Customers | 10 blocks | 4 pages: Snapshot, Cohorts, Repeat orders, Time between orders | Footnote into each card's definition pop-up. |
| Store | ok length | Sales: Sales / Products | Mini funnel leaves the "New against returning" card. One conversion rate tile, labelled with its source, links to Website. |
| Site | 9 blocks + leak cards | Website: Funnel / Traffic / Pages / Behaviour / Search | Always in the menu; without GA4 the page is the connect card (today the prompt is unreachable). |
| Email | 12 cards | 6 pages (section 1.2) | "Drafts and scheduled" moves from card 9 to the top of Campaigns. The Triple Whale "Each brand" table goes once the Klaviyo board is default. |
| Calls | long; most rows need no decision | Suggested changes: To decide / Watching / Done | Billing and "chase the client" rows go to Tasks. Drops and sales, launch days, owner, Slack post move to Settings > Goals and ad rules. |
| Launch | 100+ loaded rows under an empty ready list | Load ads: Ready / Scheduled / Loaded | |
| All channels | duplicates Morning | Ads > Snapshot | 3 duplicate tiles and the duplicate chart go. |
| Meta > Overview | long, two pages hidden behind a bottom card | Meta: Overview / Trends / Breakdowns / Audiences | Today and Averages fold into Trends. "Top campaigns" becomes 3 rows and a link to Live now. |
| Meta > Ads | 8 cards | Ad results: Gallery / By angle / Ready to judge / New against proven / By landing page | The 25-ad cap in an open ad set becomes "Show all N". |
| Google | two overviews | Google: Overview (one switch: Triple Whale or Google's own) / Campaigns / Search terms / Ads | A block button on each search term row. |
| Trybe | 10 sub views, 2 in Agency, 5 for Lucky | Creators: Today / Videos / People / Community / Brief | Settings (key, playbook, Discord setup) behind a gear. |
| Pipeline | 8 columns | Production: Board (5 columns) / List / Running | "In Meta" and "Live" cards are followed on Load ads and Live now. Late flag never shows on a card already in Meta. |
| Research (Brand) | 7 sections per product line | Brand file > Research: left list, one section on screen | |
| Calendar | grid + work due + lanes | Calendar: Month / This week / Offers / Live sale | Tasks layer is team only. "Week by week" and the season To-do merge into This week. |
| War Room | 7 stacked blocks | Live sale: the one call and 6 tiles; hour chart, desk, channels, AI read folded under "More" | Second switcher goes. |
| Offers and dates | 5 sections | Offers: verdict + offer list; tiles and "plan in one read" folded | Call sheet moves to Brand file. |
| Meetings | three jobs on one scroll | Today or Next / To review / Past / Decisions | |
| Requests | already 3 groups | sub tabs, and fix the subtitle that says "one list" | |
| Reports | drafts, archive, dashboards | Weekly and monthly / Daily update / Shared pages | |
| Agency economics | one table with wrong hours | Agency profit: By client / Agency P&L | Count only people on the Team list. |
| Agency settings | 8 long sections | Clients and Team leave; the rest get sub tabs | |
| Integrations (agency) | long | System health > Integrations: Needs you / By brand / Mobius accounts | |
| Guide | one long scroll | How we work: SOPs / Your role / Not in Locus yet | Steps regenerate from the PAGES table. |

---

## 5. New pages and features

Each row: what, why, data source, size. "Have" means the data is already stored or read.

### 5.1 The shell

| # | Build | Why | Data source | Size |
|---|---|---|---|---|
| S1 | PAGES table + the two left menus with folding groups | Ends mixed views and name drift | Replaces NAV4 and friends [code] | M |
| S2 | Header component + visible purpose line + 37 + 21 purpose lines written | "Pages do not say what they are for" | Section 1 holds the lines | S |
| S3 | One section bar, deep-linkable | Each page split itself differently | META_JOBS pattern exists [code] | M |
| S4 | View marker strip | You cannot tell which view you are in | S.act | S |
| S5 | Pinned (3 to 5 pages per person) | A big menu becomes a small one per person [welltv] | Per-user setting; NAV_LAST exists | S |
| S6 | "View as client" button on every brand page, team only | See exactly what the client sees before sending a link [market] | S.role switch on the front end; server still checks | S |
| S7 | Source chip + freshness stamp on every card | Never wonder where a number came from [welltv] | Each endpoint already knows its source | M |
| S8 | Search covers all pages, sub tabs, settings sections, people, client contacts; agency results say "opens Agency view" | Things Cole cannot find today | PAGES table | S |
| S9 | Phone bar from the PAGES table: Home, Ads, Ask, Tasks (team) or Requests (client), More | Bar still says Home and Store; More sheet lists groups twice [code] | phone.js | S |
| S10 | One ad card and one ad pop-up used everywhere | Five copies drift [memory] | v2.js ad panel | M |
| S11 | Client permission model: default "client reads, team acts"; per-brand switches "This client runs their own ads" and "their own email" | Clients can pause ads, change budgets, schedule or cancel emails, save the plan, delete the Clarity link, edit and delete the brand file today, by a 10-10 decision that the screens contradict [code]. Fela is the real exception [memory]. | brandguard.js CLIENT_RULES in both workers; clientCan() made real | M |

### 5.2 Ads: "What is live", and leaving Ads Manager

| # | Build | Why | Data source | Size |
|---|---|---|---|---|
| A1 | **Live now** (one brand): tree of campaign > ad set > ad with thumbnail, offer chip, budget, cap, spend today, 7 days against goal, days live, starts and ends, state in words (Running / On, starts Nov 26 / On, ended / On but not spending) | Cole's ask, made four times and answered four ways outside Locus [memory] | Have: meta_campaigns, meta_adsets with start_time and end_time, synced every 6 hours [code]. /api/meta/live for the fresh read. ad_daily, tw_ad_attr, p_card_ad, buyer-list rows. Missing: ads.status is never written (save it nightly, S); campaign start and stop columns (S); spend today per ad (UNVERIFIED whether ad_daily holds today). "On" must be computed from start and end, because Meta reports an ended ad set as ACTIVE [live: Yak]. | M |
| A2 | Live now as **Pictures**: thumbnail grid of every ad on now | Buyers know the creative faster than the name [market: Motion, Atria]; pictures not tables [memory rule 12] | /api/hub/creative, ad wall | S after A1 |
| A3 | **Ads > Snapshot** (brand) and the all-brands roll-up | Snapshot first in every group [welltv] | Same route, grouped; liveDailyBudget (worker.js) | S after A1 |
| A4 | **Checks on Live now**: on but its offer ended; on, not started; on, $0 in 3 days; ad set near 50 ads; ads on inside an off set; should be on and is not; budget changed by hand in Ads Manager | These are what Cole finds by reading Ads Manager | end_time, `stalled` (buyerlist.js), eff status, readyCheck, p_meta_write against meta_campaigns.daily_budget | M |
| A5 | **Offer chip** on campaigns and ad sets (offerOf: drop tag, season phase name, date window; Cole can correct it) | "Which offer is this for", and "an ended offer is still running" | p_drop, p_season_phase, ad set names | M |
| A6 | **Build buttons on Live now**: New campaign, New ad set (copied from an existing one, paused), Set start and end, Audiences (include or exclude), Bidding, Edit ad copy, Clear all minimums | The biggest reason the team opens Ads Manager. The server side exists with no screen [code]: create_adset, schedule, ad_copy, copy_ad on /api/meta/write; meta_create_campaign, meta_targeting, meta_bid as Ask-only. None was tested live. | metawrite.js. Add create_campaign, targeting, bid as write kinds. One live test each. | M |
| A7 | **Create a custom audience** (pixel Lead 30d, buyers 180d) | The only build write truly missing [code] | Meta Marketing API | M |
| A8 | **Dated changes**: a change can carry a date and time ("turn on Nov 30 12:00am"); Locus does it and posts one line | The Nov 30 switch-on lists live in chat notes and in scheduled tasks on Cole's computer [memory] | meta_write + a schedule table; shows on the Calendar | L |
| A9 | **Recheck reminders** as dated rows ("look again Monday if ROAS holds") | Rechecks live in notes | p_buyer_decision | M |
| A10 | **Suggested changes rework**: three piles (Scale, Fix or refresh, Turn off) [market: Atria]; one row per object; a Yes writes the client why (drafted, editable in the confirm box, person approves); rows read ad set start and end | A Yes on the page never reaches the client's page today [code]. Yak's two rows cannot be done by Locus at all [live]. | buyerlist.js, buyer.js | M |
| A11 | **The buying call inside Locus**: the morning read follows PLAYBOOK.md and makes the same cards the /buy page makes | Every weekly call since 11-04 ran from chat and artifact pages [memory]. Largest gap against "everything in Locus". | buyerai.js + the /buy playbook | L |
| A12 | **Account warnings strip**: spend limit and headroom, payment problem, rejected ads, learning limited, pixel quiet | Grunk hit its $993 a day limit unnoticed [memory]. The limit read fails on all 6 War Room brands [live]. | Fix adtrust_dsl read (standing.js); delivery issues read for every ad, not only Trybe ads | M |
| A13 | **Breakdowns** (placement, age, region, device) at account and ad set level; **Audiences** page with "New people sets exclude buyers: yes or no" | Checked by hand today; central to the BFCM structure [memory] | Meta insights breakdowns; ad set targeting | M |
| A14 | Ad results: **New against proven** (launch date filter) and **By landing page** | Would have caught the I&G $149 page sooner [market: Motion; memory] | ads.first_spend_date, ad link URL | S each |
| A15 | Google: block button on each search term row; ad groups and keywords level | Writes exist [code] | google_read and writes | S, M |
| A16 | Tie API-loaded ads to their card (card number from the ad name) so cards move to Running | 109 Bonk loads, 0 linked [live] | p_card_ad | M |
| A17 | Put back "Copy the client's Your ads link" and "Copy this view as a link" | Lost with the Creative browser [code] | /api/your-ads-link, /api/ad-share | S |
| A18 | Agreement history: how often Yes against Later, per brand and rule | Shows whether rules or goals are wrong | p_buyer_decision | S |

### 5.3 One funnel everywhere

| # | Build | Why | Data source | Size |
|---|---|---|---|---|
| F1 | One funnel component. Look: the meeting screen design Cole approved over 9 rounds (conversion rate headline, one row per hop, against the brand's own last 4 weeks). Always 4 steps: Sessions, Add to cart, Checkout, Purchase. A step not tracked says "not tracked". Source chip in the corner. | Five drawings, three sources, two step lists today [code] | Move callscreen.js flowHtml into LxKit.funnel. Site funnel from GA4 sessions (leakFunnel in google.js), not event counts. Platform funnel starts at the click: /api/hub/paid has atc, checkouts, purchases; purchases from Triple Whale. | M |
| F2 | Where it appears: Home (compact), Website > Funnel (full, with device and channel switch), Ads > Snapshot and Meta and Google (click to purchase), Email & SMS > Snapshot (email click to purchase), the meeting screen, the weekly report | Same numbers everywhere, so they never disagree | Same component | part of F1 |
| F3 | Funnel frozen into the weekly and monthly report (`data_json.funnel`) | Reports have no funnel today [code] | reportData in account-health worker.js | S after F1 |

### 5.4 One calendar

| # | Build | Why | Data source | Size |
|---|---|---|---|---|
| C1 | One calendar component: `CalendarTab.mount(el, {act, weeks, view, layers, readOnly, present})`. Every other grid calls it. Week starts on the same day everywhere. | 15 renderers today; the meeting screens use old hand-drawn grids [code] | calendar.js already draws month, week, day, list | M |
| C2 | Fix now: `confirmed = status === 'conf'`; the lite feed returns emails; a live sale shows in "next five weeks"; no silent 3-chip and 12-date cuts | Every date reads "not confirmed" on meeting screens [code, live] | ah/callscreen.js:298 and friends | S |
| C3 | Layers, one colour each: On the site, Email, SMS, Ads, Creators, Meetings, Reports, Stock (Lucky), Tasks (team only), Agency (Agency view only: billing days, notice dates) | One marketing calendar | Have: typed events, season phases, Klaviyo sends, planned sends. Need: Meta start and end (A1), Trybe, p_call, report schedule | M |
| C4 | Send planner in the calendar: add or edit a planned email or text, ask for a yes, match to the Klaviyo send, show revenue next day | Planned sends draw but nothing can add one; only Lucky has any [live]. The Grunk BOGO email was never sent [memory]. | calplan:<brand>, POST /api/calendar/plan (no button today) | M |
| C5 | Date drift check: the plan, the site (Shopify discount end) and Meta disagree | Happened on every brand this month; Yak is Nov 26 against Nov 27 [live] | season phase, Meta ad set times, Shopify | M |
| C6 | Offers as a year-round list; seed the five empty brands by asking Ask Locus | 5 brands have nothing on the calendar [live]; the assistant can already add dates [code] | strategist.js calendar tools | S to seed, M for the list |
| C7 | Season settings on a screen: weekend goal, KPI, break-even, Meta limit, check-in window | Hard-coded in two workers [code] | pw/season.js, ah/standing.js | M |
| C8 | Sent emails stop showing as "planned" (match by day and channel, not by name); season dates stop showing "N steps late" | Doubled emails on Lucky [live] | calendar.js:398 | S |

### 5.5 Email & SMS depth

| # | Build | Why | Data source | Size |
|---|---|---|---|---|
| E1 | Open the all-brands board (add `email` to VIEW_BOTH), cut to 8 columns | Built and unreachable [code] | index.html:5415 | S |
| E2 | Flows against campaigns from Klaviyo's own daily split, not Triple Whale | Blank for Lucky ($16,379) and Grunk ($9,394) [live] | klRoll in the browser already has it | S |
| E3 | Attentive brands: read `tw_orders.source`, and say "not tracked" when empty | Ice & Gold reads $0 because tw_ad_attr only keeps touchpoints with an ad id [code] (not proven on a raw order, UNVERIFIED) | klaviyo.js:444, integrations.js:147 | S |
| E4 | Buttons for the four writes only chat can reach (edit a draft, new list, new segment, rename); undo records for flow status, schedule, cancel, duplicate | Built with no button; risky writes have no undo [code] | klaviyo.js | S |
| E5 | Core flows checklist by trigger type, one detector shared with Leaks and the board; a missing cart flow gets priced | Lucky has 8 live flows of 31 and none is a cart, checkout, browse or post purchase flow by name [live] | Flow trigger type already pulled | M |
| E6 | Subject lines and send times page | WelLTV page; data already fetched [code] | klaviyo.js:228 to 275 | S |
| E7 | Campaigns > By audience, and the audience on each sent row | Data pulled, never shown [code] | campaign `audiences` | S |
| E8 | Campaigns: revenue from repeat buyers against first-time buyers | WelLTV's headline claim [welltv] | Klaviyo placed orders joined to tw_orders by customer | M |
| E9 | Forms and popups: views, submits, submit rate | Biggest missing Klaviyo area | Klaviyo forms and form reports (API facts UNVERIFIED) | M |
| E10 | Deliverability by inbox; segment growth; A/B results; stored daily history in D1 | Table stakes [market]; no year over year for BFCM today | Klaviyo reports (UNVERIFIED) | M each |
| E11 | Email approval: send a draft to the client through Requests (kind `email`), schedule on yes | Approvals live in Slack [code] | Requests approvals exist, unused | M |
| E12 | Sync a segment to a Meta audience or exclusion, refreshed daily | Ties email to the ad account; done by hand or not at all | Klaviyo segment members + A7 | L |
| E13 | Flow strip (read only), then one message on or off | "What is live right now" for email | Klaviyo flow actions (UNVERIFIED) | M to L |
| E14 | Per-brand email goal (share of store, revenue per recipient) | "25 to 35%" for everyone is not a goal | Settings > Goals and ad rules | S |
| E15 | Email section in the weekly report, and on the client's Home | Clients see ads in depth and email as one line | Same data | M |
| E16 | Fix Day check's "a campaign went out" flag and the War Room ladder's email source | Both use the empty Triple Whale split [code] | hub.js:188, 274 | S |
| E17 | Smoke check covers daily, flows_report and the all-brands read | That gap is how the dead board went unseen [code] | smoke.js | S |

### 5.6 Customers (the WelLTV core)

| # | Build | Why | Data source | Size |
|---|---|---|---|---|
| R1 | Snapshot: 6 repeat tiles counted as people (repeat customers, repeat revenue, AOV, repeat AOV, repeat customer %, repeat revenue %), and one sentence ("72% of revenue came from repeat customers") | WelLTV's first screen [welltv]. Locus "repeat share" counts orders, not people [code]. | tw_orders has customer_id. Paid orders only [memory rule 33]. | M |
| R2 | Fix the Month customer card: it says "each $1 of ads brings $X back in 90 days" but shows first order profit over CAC, judged on the wrong lines | A brand at $1.20 is wrongly told the first order does not pay [code] | v4.js | S |
| R3 | Cohorts heat grid (months since first order) | Table today, grid in WelLTV | Check /api/cohorts and p_cohorts first (back end with no screen; rows UNVERIFIED) | S to M |
| R4 | Monthly CAC and payback line | Dartee CAC went $56 to $111 in six months and nobody sees it [live] | /api/customers `series` | S |
| R5 | Time between orders: distribution, percentiles, "send the follow-up on day X" | Only a median today | tw_orders | M |
| R6 | Cohorts by first product; Repeat orders by product | WelLTV breakdown pages | Needs real line items: Shopify app, or Triple Whale SQL as the stand-in (tw_orders products are cart ids) | M to L |
| R7 | "Draft the client note" on any Customers or Email page: turns the page's findings into a Slack draft. A person edits and Cole sends. | This is how WelLTV is really used [welltv]. Keeps the no-model-line rule [memory rules 38, 39]. | Slack draft path exists | M |
| R8 | Orders pop-up on Sales and Customers | Stops the trip to Shopify admin | drillOrders, drillCustomer exist [code] | S |

### 5.7 Client portal pieces

| # | Build | Why | Data source | Size |
|---|---|---|---|---|
| P1 | **Client Home**: words first, then numbers, then asks [market: Assembly, AgencyAnalytics]. What we did this week, 4 tiles against goal, What we need from you, To approve, Next meeting. | A client login is the team menu minus 11 tabs with team wording; there is no client Home [code]. Only 4 people used the client menu this week [live]. | The ccall bundle (callscreen.js:159), Changes made > Ours, Requests | M |
| P2 | Client purpose wording on every page (`purpose_client`) | A client reads "Read it, adjust the wording, send it" [code] | PAGES table | S |
| P3 | **Meetings, client side**: next meeting with join link, last recap, what was agreed, what Mobius is doing with a tick, what we need from you | A client sees nothing of the weekly meeting unless in Slack [code] | One meeting record + Decisions log (M4, M5 below) | M |
| P4 | Requests fixes: "Done, sent it" is blocked by the allowlist (403, UNVERIFIED on a real login); a due-date nudge to the client; a client can add a request | Requests has 9 items, all team asks, 0 from clients; two are past due since Nov 3 and Nov 9 [live] | brandguard.js:248; callnudge.js reminders are built and idle | S |
| P5 | **Approvals** page: ads and emails waiting for the client's yes, on the Locus review viewer | Approvals happen in Slack and Frame links [code] | Production Review, review-ui.js, Requests approvals | M |
| P6 | **Billing and agreement**: retainer, next invoice, past invoices, the signed agreement | Missing for clients today [code] | Stripe (needs each subscription linked: Dartee, Lucky, Grunk are not [live]); p_contract | M |
| P7 | **Shared pages** index: every hand-built page, plan link, Your ads link and season link for this brand, with views and a revoke button for the team | 15 kinds of public link, 4 systems, no index; /api/client-pages has no caller [code]; 6 pages live [live] | p_client_page, share tables | S |
| P8 | **Report rebuild**: (1) the answer: verdict, 4 tiles, "From Monday's meeting" lines first; (2) the funnel; (3) what we did, what is next, waiting on you; (4) detail folded | Summary is AI from numbers only and can contradict the meeting [code]. "Our read" must be typed or approved by a person [memory rule 38]. | meetings.js this_week lines (person confirmed), F3 | M |
| P9 | Reports page tells a client why there is no report; Lucky's "handled" reports show as sent | 4 brands fail the job hourly; Lucky's 3 logins see none [live] | report job state | S |
| P10 | Presentation mode = the meeting screen, opened from Meetings > Next | Replaces a deck [market] | callscreen.js | exists |
| P11 | Client Creators view: month funnel, top videos that sold, the brief read only, what we need (samples) | A client gets two tables today | Trybe data | M |
| P12 | Engagement line to Cole each week: logins never used, clients not seen in 14 days | 4 of 16 logins never signed in [live] | /api/clients | S |
| P13 | Live check as a real client before and after | Never done; both Chromes were signed out [memory] | test-clients.mjs + a real session | S |

### 5.8 Agency owner pieces

| # | Build | Why | Data source | Size |
|---|---|---|---|---|
| O1 | **Portfolio** roll-up | The Command Center is built and hidden [code]; the market's standard agency home [market] | /api/hub/command, command.js, the five dead boards (add to the page, do not revive as tabs) | M |
| O2 | One goal per brand, one "things to change" count, "kept" marked untrusted where costs are broken | Four goals for Dartee; kept is trustworthy on 4 of 11 brands [live] | Settings > Goals and ad rules; set Grunk margin and fixed costs (data) | S to M |
| O3 | **Clients health** table with a score and its reason in words | "Who is at risk and who is happy" | Stripe, p_contract, goals, /api/clients, requests, meetings | M |
| O4 | **Billing**: list every Stripe subscription once, match to brands, then MRR, paid or late, next invoice; actions with a confirm | Only New client subs are known; no all-clients view [live] | Stripe API, readBilling | M |
| O5 | **Agreements and notice dates** (month to month, 7 days notice by default; track custom terms) | Nothing reads `vars.term` back [code] | p_contract | S to M |
| O6 | **Agency profit** fixes: count only Team list people, pro-rate the month, require Cole's cost or say "before owner time", Expected against Paid | 1,439.9 team hours on day 23; client-side Asana users counted as team [live] | agency.js | S |
| O7 | **Agency P&L** | Margin ignores overhead | Ledger service binding | M |
| O8 | **Team > People** (one roster) | Four rosters; nobody can see who has access or last sign-in [code, live] | settings + sign-in log | M |
| O9 | **Onboarding** board | Veterinary Formula sat 6 days with invoice and agreement unsent [live] | p_newclient.steps_json, todo.js (extend it) | M |
| O10 | **System health** names each failing job and posts once to Cole after two failures | Grunk and Dartee Asana sync fail hourly; the card only counts [live] | /api/schedule-health; fix the D1 "?100" query | S |
| O11 | **How we work**: a real SOP page that Ask Locus and the Claude skills read from | SOPs are scattered across sop.js, skills and memory | Strategist knowledge files | M |
| O12 | **Capacity** (hours available against planned) | The 160-hour guess drives every margin | Cards and tasks with estimates | L, later |
| O13 | **Prospects** | No top of funnel in Locus | Calendly, Fireflies sales calls | L, later. Proposals and invoicing design stay outside [market]. |

### 5.9 Meetings and Tasks

| # | Build | Why | Data source | Size |
|---|---|---|---|---|
| M1 | Fireflies: **auto file, then undo**. Sure items file themselves (tasks, asks, decisions). Only lines a client will read wait for a person. 24-hour undo per meeting. | Approve is a hard gate: 7 meetings wait with 32 tasks and 39 report lines; 4 ever approved, none since Oct 20; 50 skipped with no trace [live] | meetings.js | M |
| M2 | Brand from attendee emails first; read only meetings with a client contact or a known series; record who skipped and why | Synergy and PostPilot meetings were tagged Lucky [live] | Client contacts, logins | S |
| M3 | Approving a meeting never sends a report by itself | Today it sends the weekly report at once for some brands behind the label "Next report" [code] | meetings.js:419 | S |
| M4 | **Decisions log** per brand, with the quote and a link to the moment; store the transcript | Decisions are approved unseen and listed nowhere [code] | Fireflies | S to M |
| M5 | One meeting record; the Fireflies read closes the screen row; drop the noon auto-finish | 5 of the last 30 screens finished; the auto-finish wiped an ask on Nov 23 [live] | p_call + p_meeting | M |
| M6 | Read the Google Calendar for today's meetings and join links; draft the agenda; "Since we last met" first on the screen | Locus does not know when meetings are | Service account with domain delegation exists [code] | M |
| M7 | **Tasks** as one view over every source; Slack tags only when they hold an ask; leak tasks get an owner and a due date; the 5am DM gets a switch | 11 of Cole's 21 items are Slack tags, 2 are real asks; late cards with no owner are on nobody's list [live] | mywork.js already merges four sources | M |
| M8 | Morning card lanes on Home (the Slack card, in the app) | The best "today" list Locus makes lives only in Slack [code] | The card's preview route in Agency settings | M |

### 5.10 Creative and creators

| # | Build | Why | Data source | Size |
|---|---|---|---|---|
| K1 | Production **List** view (sortable: number, title, owner, due, stage, days in stage) | The main thing Asana has that the board lacks | p_br_batch | M |
| K2 | "Assigned to you" and "due tomorrow" DMs; "What Locus did" log; robot off switch and dry run on screen | Replaces the Asana inbox; the hourly robot acts unseen [code] | prodwork.js, /api/production/auto | S |
| K3 | Card hygiene: owner required, format read from the files, late only before Meta, a live card with 0 files flagged, unique (brand, number) index | Dartee #375 and #373 are Live with 0 files; 9 of 36 cards have no owner [live] | production.js | M |
| K4 | **Approval checklist** per stage: no AI people, 4K, offer matches the site, dates right, banned words, current products only | Mobius's own creative rules are already a checklist [memory; market: Ziflow] | Brand file > Rules | M |
| K5 | **One record from brief to result**: brief, versions, approval, the live ad, its numbers, on one card | No public tool closes this loop [market]. Needs A16. | p_card_ad, ad_daily, tw_ad_attr | L |
| K6 | Bottleneck numbers: days in Review, days approved before load, rounds of changes | What an agency owner looks at | Card `since`, comments | M |
| K7 | Footage in Library (or read video from Drive); preview copies on upload; keep every approved version | Needed to leave Frame; 60-day prune runs inside the Asana tick and deletes all but the last version [code] | Cloudflare Stream step exists (secrets UNVERIFIED) | M to L |
| K8 | Creator upload link into Locus, reviewed on the same viewer | Needed to leave Frame for creators | review-ui.js | L |
| K9 | Creators: Launch button on To launch; "Launched, no spend" with the reason and fix; Yes or No in Locus for own-ad-set and VIP moves | 53 approved videos have no ad, 40 late; 2 Dartee VIP moves wait, one since Nov 21 [live]; partnership ads path exists with no button [code] | sponsor_ig in metawrite.js, launch.js | M each |
| K10 | Creators fixes: jobs routes check the brand first; a waiting job does not vanish at 14 days; "Sent" only when sent; "off" means off | Any teammate can approve a VIP pay move on any brand; one follow up went out twice [code, live] | worker trybe.js | S each |
| K11 | Creator inbox, samples and applications, recruiting numbers, creator cost and pay | Still in Trybe; needs the Chrome job until Trybe has an API (UNVERIFIED) | Trybe | L, later |

---

## 6. Integrations

### 6.1 Use more of what we already hold (ranked by how much outside work each ends)

| Rank | What | Unlocks | Size |
|---|---|---|---|
| 1 | **Meta build writes onto screens** (create campaign, create ad set, dates, audiences, bid, copy). One live test each. Update the memory note that says Locus cannot. | Most Ads Manager trips | M |
| 2 | **meta_campaigns and meta_adsets** (already synced with start and end) | Live now, the Calendar ads layer, date drift | M |
| 3 | **Klaviyo, the parts already pulled or built**: four writes with no button, audiences per campaign, subject lines, the Klaviyo daily split, flow trigger type | Email & SMS pages mostly from data in hand | S to M |
| 4 | **Fireflies**: auto file, stored transcript, time-marked links, search across meetings | Meeting notes actually land | M |
| 5 | **Stripe**: list every subscription and link older clients | Billing, Clients health, Billing and agreement | M |
| 6 | **Triple Whale SQL warehouse** (open; used only by Ask and the Amazon read) | Product-level sales, refunds, discount code use, first-product cohorts without waiting on Shopify | M |
| 7 | **Google Calendar read** (service account exists) | Today's meetings, join links, the Meetings layer | M |
| 8 | **Slack index** (every client channel, kept for ever) | A per-brand "what the client asked" feed into Requests | M |
| 9 | **GA4 `leakFunnel`** (sessions, by device) | The one funnel | part of F1 |
| 10 | **Clarity**: fold query strings on the server (it keeps only the top 60 rows), show bot share, require the project id; paste the keys for Ice & Gold, Veterinary Formula, Yak | A readable Behaviour tab; VetriPaws has 60 rows, about 28 the same page [live] | S |
| 11 | **Shopify cohort back end** (/api/cohorts, p_cohorts, sync button in Settings) | Cohort grid; check rows first (UNVERIFIED) | S |
| 12 | **Meta account reads**: spend limit (fix the broken read), delivery issues for every ad, permission level on the Integrations row | Account warnings; Dental Fresh and Veterinary Formula are view only [live] | S to M |
| 13 | **Atria** (read scope held): creative tags, grades | Auto-tag by hook, format, angle | M |
| 14 | **Cloudflare Stream** (confirm the two secrets) | Video previews for big files | S |
| 15 | **Search Console** for Grunk and Bonk; **Triple Whale shop** for VetriPaws | Search tab; attributed numbers and reports | S (setup, no code) |
| 16 | **Frame** access routes (/api/frame/access, /audit, /project-user) | Access clean-up until Frame is cut | S |
| 17 | **Old access clean-up**: GA4 properties and Google Ads accounts of past clients | 5 or more past clients still reachable [live] | S |
| 18 | Cards for connections that have none (Fireflies, Calendly, Higgsfield, Trybe keys, Discord bot, YouTube, Stream) so the smoke check watches them; stop counting the "off" TikTok card as a problem | "Nothing is broken" must mean it | M |

### 6.2 New integrations, ranked for these brands

| Rank | Integration | Who needs it | Unlocks | Size |
|---|---|---|---|---|
| 1 | **Shopify Admin, working** (the app in review; a custom app per store as a stopgap; Lucky first). Decide on `read_inventory` before approval lands, or every store re-approves later. | Every brand. Installed on 0 of 12 [live]. | Real line items, discount ends for the drift check, stock for Products, sale banner dates | L, mostly review |
| 2 | **Meta custom audience create + Events Manager diagnostics** | All | Exclusions without Ads Manager; tracking health (VetriPaws checkout tracking was open two weeks [memory]) | M |
| 3 | **TikTok Ads** (finish the developer app, about 20 minutes of Cole's time) or hide the tab | Dartee, Grunk, Lucky, Ice & Gold show TikTok activity | Coded reads and writes that have never run [live] | S once approved |
| 4 | **Subscriptions: Recharge, Skio or Shopify Subscriptions** | VetriPaws, Veterinary Formula, Dental Fresh, Party Patch | Subscriber count, churn, true LTV. WelLTV has this group [welltv]. Which brands sell subscriptions is UNVERIFIED. | M |
| 5 | **Google Merchant Center** | All with Shopping | Feed disapprovals, a Shopping leak finder | M |
| 6 | **Attentive** | Ice & Gold | Sends, journeys, list growth. Fela runs it herself, so low urgency. | M |
| 7 | **Reviews** (Okendo, Judge.me, Yotpo, Loox) | All; strongest for jewelry and pet | Review quotes into the Brand file and ad copy | M |
| 8 | **Helpdesk** (Gorgias or Shopify Inbox) | All during sales | Early warning on a broken checkout or bad offer | M |
| 9 | **Amazon Ads and SP-API** | Bonk, likely Synergy | Real Amazon sales and spend | L |
| 10 | **Shipping** (ShipStation, ShipBob or Shopify fulfilment) | Brands with order-by cutoffs | Real cutoffs on the Calendar | M |
| 11 | Pinterest, Microsoft Ads, Intelligems | Few | Minor | S to M each |

Do not build or connect: Postscript (no client), Whatnot and PostPilot (Locus is Mobius only [memory rule 41]), QuickBooks (the Ledger covers it), MMM or incrementality, session recording, an ad swipe library, a drag-and-drop report builder [market].

What to copy from WelLTV here: one row per tool with a dot, the last sync time and one button. Locus has that data today, spread over five screens [code].

---

## 7. What stops the team leaving each outside tool, job by job

"Stops us" = the real blocker today. Sizes are for the Locus side only.

### 7.1 Asana (mirror is ON, target cut date Dec 1, no plan built [memory, live])

| Job | What stops us | What Locus needs | Size |
|---|---|---|---|
| Write and read briefs | Habit. The brief page, templates and "Write it with AI" exist [code]. | A date after which briefs are written on the card | S (people) |
| Card numbers | Two briefs in the same second could clash | Unique index on (brand, number) | S |
| Old briefs | Old cards read the brief from Asana on first open | One pass that copies every old brief onto its card | S |
| "My tasks" and new work notices | Designers see new work in Asana's inbox | Tasks > Mine, "assigned to you" and "due tomorrow" DMs | S |
| List view, sort by due date | The board has no list | Production > List | M |
| Test results (Winner, Keep, Loser) | Written to the Asana task | Ad results reads cards only | M |
| Team workload, agency hours | Both count Asana tasks | Tasks > By person and Agency profit read Locus cards and tasks | M |
| Calendar countdown | Ticks from Asana | Tick from card stages | M |
| Morning card and Portfolio "overdue" counts | Read Asana | Same counts from Locus | S |
| New client setup | Makes an Asana project from a template | Make the brand's board and starter cards in Locus | M |
| Meeting screen and Ask Locus | Read Asana (74 mentions in strategist.js) | Point their tools at cards and tasks | M |
| File prune and Frame retry | Run inside the Asana tick, which exits with no token | Move both jobs out before the token is removed | S |
| Lucky product design cards | Live in Asana | Leave on Asana or move to Lucky HQ | none |
| The switch itself | Global only. The per-brand pause has no button and does not stop Locus writing. | A per-brand button that gates reads and writes; trial on one brand | S |

Order: the four S rows, one brand trial in December, then the M rows. Do not move the team during the season.

### 7.2 Frame

| Job | What stops us | What Locus needs | Size |
|---|---|---|---|
| Review finished ads (draw, time-coded notes, versions) | Nothing. Locus has it [code]. | Use it | none |
| Finished files reach a card | Editors upload to Frame; the hourly pull often grabs the wrong files [memory] | People upload to the card (any size, in parts, exists) | S (people) |
| Play a 4K master in the browser | Raw file from R2 | Preview copies through Cloudflare Stream for all large video (secrets UNVERIFIED) | S to M |
| Raw footage and b-roll | No home in Locus | Library > Footage, or Library reads video from Drive | M to L |
| Creator videos and review links | About 110 Frame links in use | Creator upload link into Locus. Never delete the old Frame projects [memory]. | L |
| Long-term archive | Locus deletes all but the last version at 60 days | Keep every approved version | S |
| Frame comments | Not read back onto cards [code] | Not worth building; cut instead | none |
| New client setup | Makes a Frame project | Drop the step after footage and creator upload exist | S |

Bottom line [code]: review can leave Frame now. Storage cannot until footage, creator upload and previews exist.

### 7.3 Ads Manager

| Job | What stops us | What Locus needs | Size |
|---|---|---|---|
| See what is on, scheduled, preloaded | No whole-account view | Live now (A1 to A4) | M |
| Build a campaign or ad set | No button; server exists, never tested live | A6 | M |
| Set start and end dates | Same | A6 | S |
| Audiences: exclude buyers, exclude giveaway entrants | Attach is Ask-only; creating an audience is not built | A6, A7 | M |
| Switch on preloaded ads at midnight | Lists live in chat notes | A8 dated changes | L |
| Lower a campaign budget when paused sets hold minimums | Meta refuses; no one-step clear | "Clear all minimums" in A6 | S |
| Budget changed by hand does not move the past-buyer cap | Locus does not see hand edits | A4 check 7 | S |
| Creator partnership ads | Pasted by hand on Lucky; the Queue has no button into the sponsor_ig path | K9; the Meta connector limit on Lucky stays (UNVERIFIED) | M |
| Rejected ads, learning status, spend limit, payment | Not read | A12 | M |
| Placement, age, region | Per ad only | A13 | M |
| More than 25 ads in a set | The screen cuts at 25; BF sets hold 50 | "Show all N" | S |
| Archive old ads to get under 50 | Not in Locus | Add an archive kind with a confirm | S |
| Comments on ads | Needs a Page token per brand | Later | L |
| Catalog and product sets | Not in Locus | Later, after Shopify | L |
| Switch between campaign budget and ad set budgets | Not in Locus | Later; rare | M |
| Google: negatives, keywords, target ROAS, RSA text | Writes exist; screens stop at campaign | A15 | S to M |
| TikTok: everything | App not connected | Integration 6.2 rank 3 | S |

Also: every weekly buying call runs in Claude chat and artifact pages, not in Ads Manager and not in Locus. A11 is what moves it.

### 7.4 Klaviyo

| Job | What stops us | What Locus needs | Size |
|---|---|---|---|
| See what is going out and what was sent | Buried at card 9 of a long page under Money | Email & SMS > Campaigns | S |
| Schedule, move, cancel, duplicate a campaign | Nothing; exists. No undo record. | E4 | S |
| Edit a draft's subject, preview, audience | Built, no button | E4 | S |
| Read flow results, subject lines, send times | Data pulled, thinly shown | E5, E6 | S to M |
| Turn a flow on or off | Exists. One message on or off does not. | E13 | M |
| Build a segment | Raw JSON through chat only | Segment from plain words with a preview | S |
| Forms, popups, list growth by source, by inbox, A/B | Not pulled | E9, E10 | M each |
| Plan the month's sends and get the client's yes | Sheets, Slack, artifact pages | C4, E11 | M |
| Sync a segment to Meta | Klaviyo's own integration or by hand | E12 | L |
| Design an email, build a flow's steps, send a test | Klaviyo's editor | Stay in Klaviyo. Say so on How we work > Not in Locus yet. | none |
| Coupons for a send | Shopify by hand | After Shopify writes | M |
| Attentive (Ice & Gold) | No connection; Fela runs it | E3 now, 6.2 rank 6 later | S, M |

### 7.5 Slack

Slack stays the place people talk. The aim is that nothing lives only in Slack.

| Job | What stops us | What Locus needs | Size |
|---|---|---|---|
| The morning list | The best one is the Slack card | M8: the lanes on Home | M |
| Client daily update | Cole sends it himself, by rule | Keep. Reports > Daily update holds the record. | none |
| "What we did" client updates | Drafted from chat; a Yes on the page writes no why | A10 | M |
| Client asks | Clients ask in Slack; Requests is unused | Slack index feeds Requests (6.1 rank 8); P4 | M |
| Client approvals of ads and emails | Slack plus Frame links | P5, E11 | M |
| Meeting recap to the client | Typed in Slack; screens are not finished | M1, M5: drafted recap, one button posts as Cole, saved on Meetings | M |
| Daily check-in and week post | Slack forms; Cole rejected a Locus page on 10-26 [memory] | Keep in Slack. Read the week plans into Tasks. | S |
| Tags as tasks | 9 of 11 tags are not asks | M7 | M |
| Creative strategist notes (Lucky to Ahsan) | A separate Slack draft each call | A "Creative needed" block on Suggested changes > Done that drafts it | S |
| Creator Discord and Trybe chat | Outside Slack and Locus | K11 later | L |
| Locus's own posts | Rule: only asks, once per change [memory rule 44] | Any new post reuses an existing surface | none |

### 7.6 The smaller ones

| Tool | Job still there | What ends it |
|---|---|---|
| Claude chat and artifact pages | Buying call, launch board, game plans, client pages, the weekly creator Yes/No page | A11, Live now, Shared pages, K9 |
| Stripe dashboard | See retainers, chase a failed card, one-off invoice | O4 |
| Google Calendar | Know today's meetings | M6 (Locus reads it; Cole still reads his blocks there) |
| Triple Whale | Product costs, shipping cost, attribution checks | Stays the source [memory rule 31]. Costs editing stays there. |
| Shopify admin | Orders, discounts, themes, pages | R8 for orders now; the rest waits on 6.2 rank 1 |
| Clarity | Recordings and heatmaps | Stay there. Locus links to the right page once the project id is set. |
| ChatGPT | Image remakes | Stays [memory: ChatGPT, not Studio] |
| Lineup, old Supply app | Nick's dates; Lucky stock | Retire after logins exist |
| Fireflies | Recording | Stays. Locus reads it. |

---

## 8. Where Locus should differ from WelLTV on purpose

| WelLTV does | Locus should | Why |
|---|---|---|
| Read only. No action changes Klaviyo or Shopify. | Keep every action, on short pages with one main action each. | Locus's strength is that it acts [welltv report]. Reporting tools with no actions send the buyer back to Ads Manager [market]. |
| Agency group = one page (Portfolio). | Agency view = its own menu: Portfolio, Tasks, Meetings, Requests, the Agency group, and all-brand boards under the same group names as the brand menu. | WelLTV does not run billing, team, onboarding or production. Locus does. The idea kept: everything agency-only in one labelled place. |
| "Snapshot" first in every group. | Snapshot first in the four numbers groups (Results, Customers, Ads, Email & SMS). In doing groups (Creative, Calendar, Reports) the first page is the board you act on. | A snapshot of a kanban is one more page. Simplicity over features [memory rule 42]. |
| Period plus a comparison picker. | Period picker, and ONE fixed comparison printed as text ("against the week before"). | Cole's rule: one comparison [memory rule 12]. |
| Colorize toggle, heat-shaded tables. | Heat grid only on Cohorts. Elsewhere pictures first, table behind a click. | Pictures, not tables; no washes [memory rules 12, 25]. Check any heat shading against the v2 palette. |
| Detail on a separate page. | Breakdown pages for subjects (Cohorts), but a single item opens a centred pop-up. | Pop-ups, never new pages or side drawers [memory rule 11]. |
| Product name in the menu ("Well/AI" with an AI badge). | "Ask Locus", no badge. | No product brand names as menu items [market]; plain words [memory rule 5]. |
| Clients get insight by Slack from an account manager. | Same delivery, plus a client Home and a drafted note a person approves. | No model writes a line a client reads; Cole sends [memory rules 38, 39]. |
| One menu, Agency group hidden for clients (assumed, UNVERIFIED). | Brand menu minus three team-only pages, with client wording on purpose lines and client blocks on Home. | Clients see everything about their own brand [memory rule 35], and the raw Suggested changes list carries internal lines a client should not read ("backup card 9483 unverified" on Yak today [live]). |
| Menu badges (assumed from market tools). | No counts in the menu. Counts live on Home and Portfolio. | No badges that read like homework [memory rule 21]. |
| Subscriptions group. | Not until a brand's subscription data is connected. | Check which brands sell subscriptions first (UNVERIFIED). |

---

## 9. Standing rules check

| Rule [memory] | How this proposal keeps it |
|---|---|
| Never say Marketing, Work, Accounts, Buyer list, Today's calls | None used. "My work" becomes Tasks > Mine. `TAB_CRUMB.buyer` is deleted. |
| Never bring back Settings > Connections, Copy desk, Creative > Brand, Yesterday | Integrations stays the word. AI ads > Copy. Brand file sits in the Brand group, not under Creative. Day check becomes Market check. |
| Ravo, plain words, buyer's own terms, name what a thing counts, no superlatives | Labels follow these. CPA, ROAS, CAC, MER stay as they are. |
| No em dashes; Central time | None in this file or in any label. |
| Every screen says what it is for in one sentence | Section 4.1, and a line for every page in section 1. |
| Pop-ups not drawers; pictures not tables; one comparison; every tile opens a panel | Section 4.1 and section 8. |
| Locus v2 palette, no gradients | Nothing borrowed from WelLTV's look. Only its structure. |
| Phone: bottom sheets | Menus, pickers and pop-ups become sheets under 720px; S9. |
| Triple Whale for every attributed number | Source chips make it visible; funnel purchases are Triple Whale. |
| Client gets every page for its own brand; nothing from another client | 34 of 37 brand pages. No agency board is reachable from a client login. |
| Client reads, team acts; no model line to a client; Cole sends | S11, P8, R7. Needs Cole's decisions in section 10. |
| Locus is Mobius only | Factory orders and New designs go to Lucky HQ or stay Lucky only. |
| Simplicity over features; every build names what it removes | Section 3. Brand view goes from 60 places to 37. Rail groups go from 10 to 7 plus three top pages. |
| Locus suggests, a person decides | "Suggested changes"; dated changes run only after a Yes. |
| Slack: only asks, once | No new Slack post types. |
| Do not move the menu in Black Friday week; mock first | Section 11. |
| New page checklist (view lists, CLIENT_RULES in both brandguard copies, test line) | The PAGES table makes the view and client flags one field; the allowlist test reads from it. |

---

## 10. Decisions only Cole can make

Each is a yes or no. My pick is first.

1. **Clients and writes.** Default "a client reads, the team acts", with a per-brand switch for a client who runs their own ads or email (Fela). This closes, for everyone else: pause, budget, undo and launch on Meta; Google negatives; Klaviyo schedule, cancel and flow switches; save plan, Agreed, margin, expenses; delete the Clarity link; edit or delete the Brand file; turn Social on; edit Offers; AI ads on Mobius's key. All are allowed today by the 10-10 "brand edition" decision [code]. Alternative: keep them open and fix the screens that say "read-only".
2. **Suggested changes for clients.** Hide it; a client reads Changes made and Live now. Alternative: a client-safe version in plain words.
3. **The creator brief.** Read-only preview for a client. Alternative: keep it editable (allowed on purpose today) and clean the screen.
4. **Live sale for clients.** Show the numbers, hide the Raise, Hold or Cut call. Alternative: show it.
5. **Ask Locus for clients.** Yes, own brand only, with the daily cost cap. Alternative: team only.
6. **The word.** "Suggested changes" and "Changes made". Alternatives: "Today's changes", "Actions".
7. **"Production" or "Ad board"** for the old Pipeline. I pick Production (one existing word). 
8. **Customers as its own group** (4 short pages, like WelLTV) or one page with 4 sub tabs under Results.
9. **Lucky's Factory orders and New designs**: move to Lucky HQ, or keep in Locus behind a switch.
10. **Social**: remove from the menu and disconnect Lucky's accounts.
11. **Asana**: trial with one brand in December, full cut in January. Not Dec 1.
12. **Synergy brands** (Dental Fresh, Veterinary Formula): mark "onboarding, hands off" so they stop raising alarms.
13. **TikTok**: spend the 20 minutes on the developer app, or hide the tab everywhere.
14. **Shopify scope**: add `read_inventory` before the app review lands.

---

## 11. Order of work

Nothing in steps 2 onward is shown to the team before Dec 1. Each step starts with a clickable mock on real data.

| Step | What | Why first | Size |
|---|---|---|---|
| 0 (now, invisible or tiny) | Trust fixes that do not move the menu: one goal per brand; leak strip stops summing; one "to change" count; `confirmed` bug; Clarity query strings; Klaviyo split; email board in Agency view; Requests "Done" 403; failing jobs; Agency profit hours; paused flag; meeting approve no longer sends a report | Wrong numbers and broken buttons Cole and clients can see this week | S each |
| 1 | Clickable mock of both left menus and the header, with real brand data. Cole's yes on section 10. | He approves what he can click, not word pages [memory] | S |
| 2 | PAGES table, the two menus, header with purpose lines, section bar, renames, redirects for every old id, dead code out | The structure. Mostly moves, little new logic. | M |
| 3 | Client permission model, client Home, client wording, real client-session check | Makes the client view honest before more clients sign in | M |
| 4 | Live now, Ads > Snapshot, offer chip, checks; then build buttons with one live test each | Cole's top ask; ends most Ads Manager trips | M + M |
| 5 | One funnel; one calendar; report rebuild | The three "one X everywhere" asks | M each |
| 6 | Email & SMS pages from data in hand; Customers pages | The WelLTV core | M each |
| 7 | Portfolio, Clients health, Billing, Team; Meetings auto file and Decisions; Tasks as one view | Cole runs the agency from Locus | M each |
| 8 | Asana trial on one brand; Frame: upload to cards, previews | Start leaving the two tools | S to M |
| 9 | Dated changes, the buying call in Locus, one record from brief to result, send planner, segment sync, footage, creator upload | The L items, after the season | L each |

---

## 12. What is UNVERIFIED

- How any page looks on a rendered screen, a phone, or a real client login. No report opened a browser.
- WelLTV's Portfolio, Cohort Breakdown, every Email & SMS page, its subscription group and its client login. Only 5 screenshots exist. The Gamma deck returned 403.
- Triple Whale's own menu and several market tools (from search summaries or memory).
- Klaviyo API facts for forms, segment growth, by-inbox, A/B and predictive reads. Check the docs before sizing E9, E10, E13.
- Whether any brand has rows in p_cohorts.
- Whether `ad_daily` holds a partial row for today (spend today per ad).
- Which Meta token scopes are granted; whether any brand hits the live-read caps (Lucky's read was cut at 60,000 characters).
- None of the Meta build writes has run live.
- Whether the Cloudflare Stream secrets are set.
- Whether the Trybe side has any API for Build Ads, chat, samples or applications.
- Which brands sell subscriptions; which use Attentive beyond Ice & Gold.
- Lucky's live buying numbers; Noma's task list; the Asana count of 47; Dartee's $55K a month.
- Fireflies webhook and Calendly live state.
- That the Attentive fix (read `tw_orders.source`) works on a raw order.
- reports-client.md was never saved to disk; that area rests on the digest alone.
- The page counts in this proposal (37, 34, 21) are counts of the tables above, not of code.
