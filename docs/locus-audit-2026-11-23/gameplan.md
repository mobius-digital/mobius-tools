# Locus gameplan

Date: 2026-11-23, revised the same day after three critics. Read-only work. Nothing in the repo, Locus, Meta, Klaviyo or Slack was changed.

How to read the tags:
- **[report name]** = a fact from that audit report in this folder. "code" = read in the repo. "live" = read from Locus today.
- **[code, re-checked]** = I opened the file myself during this revision and the line is there.
- **(proposal)** = an idea, not a fact. Sections 4 to 9 are proposals unless tagged.
- **UNVERIFIED** = nobody confirmed it.
- Sizes: S = under a day. M = a few days. L = a week or more.

A machine-readable copy of the menu, backlog, phases and questions is in `gameplan.json` beside this file. The tables marked "(from gameplan.json)" are printed from it, so the two cannot disagree.

**How Cole should see this.** Not this file. It is the build document. Cole sees one clickable mock (package 0A) and five Yes or No questions (section 10). Everything else here is for the people and agents who build.

---

## 1. The answer in 5 lines

1. Locus does more than WelLTV but says it worse. The fix is two menus (Agency view with 7 items, Brand view with 8), plain words, one visible purpose line on every page, and no page longer than two screens.
2. Calls becomes Suggested changes. Launch becomes Load ads. Make becomes Creative. Money becomes Results. Store becomes Sales. Site becomes Website. Social and AI ads leave the menu. Stock stays, for Lucky only.
3. A new page, Live now, answers 'what is live': Meta in full, plus one row each for Google, TikTok, email and the offer on the site. It ships first, from the Ads tab row that exists today, before the menu moves.
4. A client login becomes the brand menu minus a short named list of team pages, with its own Home. The Lucky HQ login keeps the rights it has today. Every client write that is open today is listed for Cole to decide.
5. This week: mocks, data fixes and one small front end bug fix. No worker deploy and nothing in the ad or sale code until after Dec 4. New menu for Cole on Dec 5, the team on Dec 9, clients on Dec 15. Then the menu words freeze until April.

---

## 2. Scorecard

### 2.1 The three proposals, scored (10 is best)

| Criterion | Client first | Operator first | WelLTV first |
|---|---|---|---|
| Clear labels for a non-technical owner | 8 | 7 ("Moves" and "Ad board" are house words) | 9 |
| Clean agency against client split | 9 | 8 | 9 |
| Coverage against the 74 page ids | 7 | 9 | 8 |
| Fit with Cole's standing rules | 7 | 7 | 9 |
| Build cost (10 = cheapest) | 8 | 5 | 5 |
| **Total** | **39** | **36** | **40** |

**Decision.** Menu shape from Client first (keep today's rail and tab row, no new shell). Words, header and rules from WelLTV first. Agency side and the "nothing lost" table from Operator first. After review the menu was cut again: fewer tabs than any of the three.

### 2.2 Where Locus stands today, by area (0 to 10) (from gameplan.json)

| Area | Score | Why |
|---|---|---|
| Menu and labels | 3 | 10 rail items, 44 tabs, 17 pages where label, title and crumb disagree. [views-nav, code] |
| Agency against client split | 3 | One rail for all three views. A client sees a Clients button that opens a retired page. [views-nav, code; UNVERIFIED on screen] |
| Pages say what they are for | 2 | A purpose line is written for 50 of 74 page ids and hidden by lx.css:37. 24 have none. [code, re-checked 11-23] |
| Page length | 4 | Email has 12 cards, Morning 9 blocks, Customers 10, Trybe 10 views. [area reports] |
| Ad decisions (Calls) | 6 | Works daily. The weekly buying read runs from chat. A Yes writes no client reason. [history; ads-core, code] |
| What is live | 3 | Ads > Meta > Campaigns, one brand only, hides rows with no spend, shows 25 ads of 50. Meta only. Asked four times. [history; views-nav, code] |
| Loading ads (Launch) | 6 | Works. 100+ loaded rows sit under an empty ready list. API loads do not tie to cards. [ads-core, live] |
| Creative production | 7 | Board, review viewer and versions exist. Files do not land on cards. No list view. [history B3; make] |
| Creators | 8 | The most inside-Locus area already. No view of what a creator costs. [creators] |
| Email and SMS | 4 | One long page, tab 6 of Money. Fetched data not shown. Klaviyo writes have no 'what we changed' page. [welltv; email-sms, code] |
| Customers and retention | 5 | LTV to CAC is there. No repeat-people tiles, no time between orders, cohort grid is a table. [welltv, code] |
| Store money and P&L | 6 | Works, but Plan and Costs have no menu entry and Dartee has four goals. [views-nav, code; money, live] |
| Calendar and season | 6 | Strong War Room. 15 calendar renderers. Wrong offers on the calendar today. Meeting screens read 'not confirmed'. [calendar-season, code and live] |
| Reports | 5 | Daily and weekly work. No funnel, no 'our read'. This area has NO audit file on disk. [history B15 to B17; UNVERIFIED] |
| Client portal | 3 | No client Home. 16 logins, 4 real users in 7 days. Requests has 0 client items. Many writes open to clients. [views-nav, live; code] |
| Meetings | 4 | 5 of the last 30 screens finished. 7 recorded meetings wait with 32 tasks. 0 of 12 creator calls finished. [history, live] |
| Tasks | 3 | 8 task systems, 4 to-do lists. [today-mywork] |
| Agency owner pages | 3 | Economics, Workload and Scorecard sit under Tools. No all-clients view, no retainer view, no prospects, no access list. [views-nav, tools-settings-agency, code] |
| Integrations and health | 5 | Many connections. Errors counted but not named. Many built writes with no button. [integrations] |
| Phone | 4 | Live bar is Today, Ads, Ask, Clients, Money, More. The More sheet lists Today and Money twice. UNVERIFIED on a phone. [code index.html:3236, phone.js:20] |

### 2.3 Locus against WelLTV [welltv]

| Measure | WelLTV | Locus | Note |
|---|---|---|---|
| Menu clarity | 9 | 3 | 4 groups, about 14 items, one name per page |
| Page header | 9 | 2 | Eyebrow, title, purpose under 12 words, on every page |
| Retention analytics | 8 | 5 | Cohort grid, repurchase by window and product, time between orders |
| Email and SMS analytics | 7 (UNVERIFIED, pages never seen) | 4 | Own group, six pages |
| Scope (ads, creative, calendar, stock, P&L, onboarding) | 3 | 9 | WelLTV is a narrow analytics app |
| Can it act | 0 | 8 | WelLTV is read only |

Copy their clarity, not their scope.

---

## 3. Cole's direct questions (from gameplan.json)

**What is Calls, and its new name?**
Ads > Calls (page id buyer) is the daily list of changes Locus suggests in the ad accounts: scale, cut, trim, refresh, each with Do or Skip. The Meetings page id is literally 'calls', so the word means three things today. New name: Suggested changes. Its twin is Changes made. 'Call' then only means a meeting, and the app says 'meeting'.

**What is Launch?**
Ads > Launch (id launch) lists finished ads on the Ready board that are not in Meta yet, and loads them paused. Nothing goes live from it. New name: Load ads. Team only, plus the Lucky HQ login, which opens it today.

**What is Make?**
Today: the ad board (Pipeline), Studio, Library, Inspiration, Social and the Brand file. New name: Creative. The Brand file moves to Brand settings. Social and AI ads leave the menu.

**What is Money?**
Today: Month, P&L, Customers, Store, Site, Search and Email. It is the brand's results, not Mobius's money. New name: Results. Email and SMS becomes its own rail item.

**What is Store?**
Today: Money > Store shows what sold, to new and returning buyers, day by day. New name: Sales, with a Products section, and Stock for Lucky.

**What is Site?**
Today: Money > Site shows where visitors drop between landing and buying (GA4 and Clarity). New name: Website, with Search folded in.

**What do the other one-word tabs mean?**
All = every ad platform side by side (becomes By platform). Updates = what we changed for the client (Changes made). Tests = ad tests waiting for a verdict (Ad results > Ready to judge). Day check = was the day off for everyone or only us (Us or everyone, Agency view). Leaks = where money is being lost (kept, with a plain purpose line). Pipeline = the ad board (Production). Trybe = creator videos (Creators).

**Social: remove?**
Yes, from the menu. No brand has it on, Lucky included, and nothing has been posted from Locus since Oct 27. Keep the data. Stop the two Social jobs for brands with it off. Disconnecting Lucky's four accounts needs Cole's yes. [make, live]

**Products: needed?**
Not as a rail item. Lucky is the only brand with a stock feed. Stock becomes a section of Results > Sales for Lucky. Every brand gets a lean Products section there (best sellers, ad spend per product, refunds). Factory orders and New designs are team only until Cole decides; the recommendation is Lucky HQ. [products, live]

**Email and SMS: what does WelLTV have that we lack?**
Its own menu group with short pages; campaign revenue split by repeat against first-time buyers; a subject lines page; list growth over time; retention driven by email; subscription analytics. Against Klaviyo itself Locus also lacks forms, deliverability, A/B results, an approval flow and any Attentive connection. Locus is ahead in one way: it can schedule, cancel and switch flows. Nobody has seen WelLTV's email pages, only the menu names. [welltv; email-sms]

**Where is 'what is live'?**
Today: Ads > Meta > Campaigns, one brand, three levels down, Meta only, hides anything with no spend, shows 25 ads per set. New: Ads > Live now in both views. Meta as campaign, ad set, ads in pictures. One row each for Google campaigns, TikTok, email sends and flows that are on, and the offer on the site. The read time sits beside the title, with a Refresh button. [views-nav, code]

**Did we audit every view?**
From code and live data for 15 of 16 areas, across Agency, one brand and client login. Not on screen: nobody signed in as a client and nobody looked at a phone. The Reports area has no audit file. Synergy's two brands and SpeedIn were not covered by the Ads and Creative audits. Two more audiences exist: Lucky HQ (a client-type login with extra rights) and about 15 kinds of public link.

---

## 4. The new menu (proposal)

Rules:
1. Two menus. Agency view holds only all-brand pages and Mobius's own business. Brand view holds only one brand's pages. A client login is the brand menu minus the team pages.
2. A rail word means the same thing in both views. "Clients" and "Mobius" exist only in Agency view. Nothing is named "Agency" except the view itself and Agency settings.
3. Menu label = page title = eyebrow = search result, read from one PAGES table.
4. Rail and tab row stay as they are in the code. A page is split only by one shared section bar. Nothing is ever three levels down.
5. No counts or badges on the rail (history rule 21).
6. No "Snapshot" tabs. The first tab of every group opens with one verdict line and up to 6 tiles.
7. A rail item with one page has no tab row (Home, Requests, Agency Calendar out of season). The season tab appears only while a sale is on, so the Calendar tab row grows by one in season and nowhere else changes shape.

Top bar, team: brand picker, view strip ("Agency view: all 12 brands" or the brand's name and logo), **Tasks**, Search, **Ask Locus**, the nudge badge, profile. Top bar, client: brand name, Search, profile. (No Ask Locus, no nudge badge, for a client: section 10.)

### 4.1 Agency view (team only) (from gameplan.json)

| Rail | Tab | Who | Purpose line | Sections | Comes from |
|---|---|---|---|---|---|
| **All brands** | Today | Team only | Which brands need someone today, and why. | none | morning (agency board), hidden Command Center (command.js), overview redirect |
|  | This month | Team only | Each brand against its month plan. | Month, Profit, Customers, Sales, Email and SMS | month (money board), built all-brand boards, all-brand email board |
|  | Us or everyone | Team only | Was the day off for everyone, or only for us? | Right now, Last 30 days | yesterday |
| **Ads** | Suggested changes | Team only | Every brand's suggested ad changes. Yes does it. | To decide, Watching, Done, Settings | buyer, today redirect, tests (all brands) |
|  | Live now | Team only | What is on in every ad account, as of the last read. | none | new, all-brand Meta table (v2.js), three Meta health views |
|  | By platform | Team only | Spend and delivery by platform. Sales are Triple Whale. | none | channels (all-brands paid mix, v2.js:2417) |
|  | Load ads | Team only | Finished ads waiting to go into Meta, paused. | Ready, Scheduled, Loaded | launch |
|  | Changes made | Team only | What we changed for every brand, with undo. | Ours, Everything | all-brand change log (meta.js), gchanges, Klaviyo writes |
| **Creative** | Production | Team only | Every brand's ads in production, and what is stuck. | Needs someone, All cards | production (every brand) |
|  | Creators | Team only | Creator videos in, approved, live and sold, per brand. | Scorecard, Waiting for a yes | trybe (agency views), creator call screen |
| **Calendar** | Calendar | Team only | Every brand's next 13 weeks, and what goes live this week. | none | calendar (lanes), season all-brands This week |
|  | Sale now (in season, named after the season) | Team only | Every brand's sale now: goal, pace, raise or hold. | Now, Goals and budget, Offers | warlive, warplan, season, war redirect |
| **Reports** | To send | Team only | Daily updates and reports waiting for you to send. | To send, Sent, Not sending | brief, reports (agency) |
|  | Shared links | Team only | Every public link we gave anyone. Copy or switch off. | none | new index over about 15 kinds of public link |
| **Clients** | All clients | Team only | Each client: results, open asks, last contact, and why. | Health, Logins | Agency settings > Clients, /api/clients |
|  | Requests | Team only | Open asks with every client, oldest first. | Waiting on us, Waiting on the client, Done | requests (team) |
|  | Meetings | Team only | Today's client meetings, notes to review, and the record. | Today, To review, Past | calls, monday redirect, meetings redirect, client kickoff |
|  | New clients | Team only | Who we are talking to, and what is left before go-live. | Prospects, Onboarding | New client modal, todo.js card, new prospects list |
| **Mobius** | Billing (Cole only) | Team only | Retainers paid, late and coming up. | Retainers, Agreements | new, Stripe read in Brand settings > About |
|  | Our margin by client (Cole only) | Team only | What each client pays Mobius and what Mobius keeps. | none | economics |
|  | Team | Team only | Who is on the team, what they own, what they can open. | People, Access, Scorecard | scorecard, workload, Agency settings > Team and access, slackaccess.js |
|  | System health | Team only | Is anything down, unplugged or failing? | Status, Integrations | pulse, health (jobs), Agency settings > Integrations, Studio > Connections |
|  | How we work | Team only | The written steps for every job we repeat. | none | guide, sop.js, PLAYBOOK.md and the skill files, shown as they are |
| **Top bar and foot** | Tasks (top bar) | Team only | Everything owed, who owns it, when it is due. | Mine, Everyone | mywork, tasks, workload (as a person filter), team meeting button |
|  | Ask Locus (top bar) | Team only | Ask a question about any brand. | Ask, Recent, Saved charts | ask bar, Chats button, dash |
|  | Agency settings (foot) | Team only | Brands, sending, and your own settings. | Brands, Slack and sending, Ask Locus, Your profile | settings (agency), /api/me/prefs, morningHour, calendarPost, standingDmStyle, myworkDm |

22 tabs, 23 in season. Nothing here is a one-brand page. Clicking a brand opens that brand's Home and the strip changes. Each all-brand page leads with a picture (rule 12), with the table behind a click: All brands > Today is logo tiles with a pace bar; Live now is ad thumbnails per brand; All clients is a tile per client with one health sentence; the email board is a tile per brand with one bar.

What was built for all brands and is now deleted, on purpose: the all-brands Meta page and the all-brands Google page (replaced by Live now and By platform). The all-brands Tests table folds into Suggested changes. [ads-core M5; ads-platforms rec 16; code v2.js:2417]

### 4.2 Brand view (team with a brand picked; client login = this minus "team only") (from gameplan.json)

| Rail | Tab | Who | Purpose line | Sections | Comes from |
|---|---|---|---|---|---|
| **Home** | Home | Client and team | How the brand is doing, what we did, what we need. | none | morning, client welcome card (ClientsTab.welcome), overview redirect, yesterday (one team-only line), last meeting recap |
| **Results** | Month | Client and team | This month against the plan: revenue, ad spend, MER, profit. | This month, Plan, Profit, Costs | month, plan, profit, costs, calc (What if, in the page menu) |
|  | Customers | Client and team | Is a customer worth more than they cost to get? | Overview, Cohorts, Repeat orders | customers |
|  | Sales | Client and team | What sold, to new and returning buyers, day by day. | Sales, Products, Stock (Lucky) | store, stock, buying and drops (team only buttons on Stock) |
|  | Website | Client and team | Where visitors drop between landing and buying. | Funnel, Pages, Search | website, search |
|  | Leaks | Client and team | Where money is being lost, ranked, with the fix. | Ads, Search terms, Website, Email | leaks |
| **Ads** | Live now | Client and team | What is on right now, as of the last read. | On now, Starting soon, Ended in 7 days, Everything | campaigns, channels (top tiles), /api/season-meta, three Meta health views |
|  | Suggested changes | Team only | Changes Locus suggests in the ad account. You say yes or no. | To decide, Watching, Done, Settings | buyer, today redirect |
|  | Changes made | Client and team | What we changed for the brand, and why. | Ours, Everything (team) | adupdates, changes, gchanges, Klaviyo writes |
|  | Ad results | Client and team | Which ads and angles win, shown as pictures. | Gallery, By angle, Ready to judge (team) | adcreative, mbrowser redirect, angles, tests |
|  | By platform | Client and team | Spend and delivery by platform. Sales are Triple Whale. | Meta, Google, TikTok (if on), Amazon (if on) | channels, meta, mtoday, google, gcampaigns, gads, gterms, tiktok |
|  | Load ads | Team only | Finished ads waiting to go into Meta, paused. | Ready, Scheduled, Loaded | launch |
| **Email and SMS** | Campaigns | Client and team | What we sent, what is going out, what each made. | Upcoming, Sent, Subject lines | email (top cards and campaign cards) |
|  | Flows | Client and team | Which automations are on, and what each earns. | Must-have flows, All flows | email (flows card) |
|  | List | Client and team | Is the list growing, and where from? | Growth, Segments | email (lists card) |
| **Creative** | Production | Client and team | Every ad from idea to approved, one card each. | Board, List, Running | production, Make panel, creative kickoff button |
|  | Creators (if on) | Client and team | Creator videos to review, to launch and live. | Today, Videos, People, Community (team), Brief | trybe (10 views), Lucky's 5 views, amb, creator call screen |
|  | Library | Client and team | Photos, footage, finished ads and reference ads. | Photos, Footage, Finished ads, Reference ads | library, inspo |
| **Calendar** | Calendar | Client and team | Everything customers will see, and when. | none | calendar (Month, Week, Quarter as a zoom control) |
|  | This week | Client and team | What goes live this week, and what is due for it. | none | calendar List view, season To-do, season Week by week |
|  | Offers | Client and team | Every offer for the brand, with its dates. | none | season (Offers) |
|  | Sale now (in season, named after the season) | Client and team | The sale right now: goal, pace, offers. | Now, Goals and budget | warlive, warplan, war redirect |
| **Reports** | Reports | Client and team | The week, the month and the day, as sent. | Weekly, Monthly, Daily | reports, brief |
|  | Shared links | Client and team | Every page we shared for this brand, with its link. | none | new index |
| **Requests** | Requests | Client and team | What we need from you, and what you asked us for. | Waiting on Mobius, Waiting on you, Done | requests (both homes) |
| **Brand settings (foot)** | Brand settings | Client and team | The brand's facts, goals, connections and people. | About, Brand file, Goals and ad rules, Integrations, Check the numbers, People, Slack and sending (team), Client access (team) | settings, answers, research, voice, brand redirect, health, pulse (brand line), season call sheet, productNames |

Team: 24 tabs, 25 in season. Client: 22. Today: 44 tabs plus 16 second-row switches, plus inner tabs nobody counted (Trybe 10, Season 6, Tasks 3). About 60 sections in the new menu replace all of those. My count of the tables, not a count from code.

Who sees what, where the yes or no in the table is too blunt:
- **Home**: team blocks on top are team only (Start the client meeting, changes waiting, tracking and outage line, the "was it everyone" line). The "was it everyone" line is fed only from public platform status, never from other brands' numbers (rule 36).
- **Live now**: client reads it; no buttons.
- **Suggested changes** and **Load ads**: team only, with two exceptions. The Lucky HQ login keeps both, with its Yes and No rights, exactly as today [code, re-checked: hq.js:17 and 76, brandguard.js 271 to 280]. A brand with "This client runs their own ads" on (Fela) keeps Suggested changes.
- **Changes made**: client sees "Ours" only.
- **Ad results**: client sees Gallery and By angle.
- **By platform**: spend, CPM, CTR and delivery come from the platform. Every sale, ROAS and revenue number is Triple Whale (rule 31). No platform-reported purchases on the page. One page: the platform is the section bar; Google's campaigns, ads and search terms are blocks on the Google section, each with "see all" in a pop-up. Search terms is also a section of Leaks.
- **Creators**: client sees Today (read), Videos, People, Brief (read). Community and Setup are team only.
- **Sales > Stock**: Lucky only. Factory orders and New designs are team-only buttons on Stock until Cole answers; the recommendation is Lucky HQ (rule 41).
- **Calendar**: no owners or internal steps for a client. On the season tab a client sees the numbers; the raise or cut ladder is team only.
- **Reports**: client sees sent reports only.
- **Brand settings**: Brand file has three parts. Onboarding answers: client reads and edits its own answers. Research and Voice are working notes: team only, pending Cole (section 10). A client cannot save the brand file until the permission work lands.

Block budgets, so no page becomes a dumping ground again:
- **Home**: 5 blocks for a client (verdict, 4 tiles, What we did, Waiting on you, Next meeting and last recap). Team adds at most 3 on top. The morning card lanes replace "changes waiting" for the team; they do not stack on it.
- **Brand settings**: a left list; one section on screen at a time; Brand file shows one part at a time.
- **Results > Website**: 3 sections, 4 blocks each.

Lines a client reads, and who writes each (rule 38: no model writes a line a client reads):

| Line | Who writes it |
|---|---|
| Home verdict sentence | A fixed template from numbers ("Revenue is 12% over plan. Ad spend is on plan.") |
| Home "What we did" | Change reasons a person saved (A10), and the recap Cole posted (M7) |
| Home last recap | A person, on the meeting screen ("Our read") |
| Leaks rows and fixes | A fixed template per leak type. The sum never double counts |
| Email section of the report | A fixed template; a person saves it first (E11) |
| Client note drafts (R6), recap drafts (M7), change reasons (A10) | Drafted by Locus, edited by a person, sent or saved by a person. Nothing shows on a client's page until saved |
| Ask Locus, Saved charts | Team only |

### 4.3 Words that still need a second look in the mock

Each unclear label is shown with a second word in the mock, and Cole taps one.

| First choice | Second choice | Why it is in doubt |
|---|---|---|
| All brands | Portfolio | Portfolio is a finance word |
| Mobius | Our business | Must not be "Agency" a third time |
| Us or everyone | Market check | Must say what it answers |
| Live now | Running now | Must not promise more than the last read |
| Suggested changes | Moves | Cole's question 1 |
| Load ads | Ads to upload | "Load" can read as a loading state; it is Cole's own word |
| Ad results | Best and worst ads | Sits near Results and Reports |
| Leaks | Lost money | One word |
| the season's name ("Black Friday") | Sale now | "Live sale" reads like a livestream |
| Production | Ad board | Sat next to "Factory orders" in the first draft |
| Brand file | About the brand | House word |
| Check the numbers | Tracking check | Vague |
| System health | Status | Vague |
| How we work | SOPs | Vague |
| Cohorts | By first month | Jargon |
| Must-have flows | Core flows | Jargon |
| Community | Discord | Vague |
| Watching | Waiting to judge | Vague |
| Ready to judge | Tests to decide | Vague |
| Ours / Everything | By Mobius / All changes | Vague |
| Our margin by client | What we earn per client | Must not read as the client's profit |
| Kept | Profit | One word for the bottom line |

### 4.4 Homes for things that had none in the first draft

**Creators (Trybe) views** [views-nav 1.3; creators rec 5, code]

| Today's view | New home |
|---|---|
| Review | Creators > Today |
| Lucky's "This week" | Creators > Today (Lucky's block) |
| Queue | Creators > Videos, section "To launch" |
| Live | Creators > Videos, section "Live" |
| Recuts | Creators > Videos, section "Recuts" |
| Creators | Creators > People |
| Follow up | Creators > People, section "Follow up" |
| Creator sets | Creators > People, section "Own ad sets" |
| Discord | Creators > Community (team) |
| Briefs (`amb`) | Creators > Brief |
| Rules | Removed as a view. Becomes a read-only block at the foot of Brief |
| Settings gear (Trybe key, playbook text, Discord setup, creator set limits) | Creators > Setup (team), opened from the page menu, not a tab |
| Creator call screen (callscreen.js:1483) | "Start the creator call" button on Creators > Today |

**Settings and buttons on Ads > Calls** [ads-core 1.1, M3, Missed 11, 12, 16]

| Today | New home |
|---|---|
| "Drops and sales" (the p_drop ad lock) | Suggested changes > Settings, renamed **Ads that end with a sale** |
| Launch days, owner, the Slack post setting | Suggested changes > Settings |
| "Your calls" lessons list | Suggested changes > Settings, block "What you taught Locus" |
| "Yes to all" | Stays as the main action on To decide |
| "What we did" Slack draft | Button on Done. Draft only; Cole sends |
| `/api/buyer-list/post` | "Post to Slack now" in Settings |
| `/api/buyer-list/ai/run` | "Run the AI read" in the To decide page menu, until A14 |

**Season > Offers and dates inner tabs** [views-nav Missed; calendar-season M2, M4]

| Today | New home |
|---|---|
| One brand: Offers | Calendar > Offers |
| One brand: To-do | Calendar > This week, block "Work due" |
| One brand: Call sheet | Brand settings > People |
| All brands: The offers | Agency Calendar > season tab > Offers |
| All brands: This week | Agency Calendar (the "going live this week" list under the lanes) |
| All brands: Week by week | Merged into the same "Work due" list; one set of ticks |

**Top bar items** [views-nav Missed 5, 1.1]

| Item | Decision |
|---|---|
| Nudge badge and its Do / Not now stack (nudge.js) | Keep, team only. A client gets no badge until Cole answers question 18 |
| "Chats" button (past Ask Locus chats) | Moves inside Ask Locus as "Recent" |
| "Today so far" chip (#hdToday) | Moves to Home and to the season tab as a tile |
| Attribution model switch (MODEL_TABS) | Moves into the period control, team only. Default stays Triple Whale last platform click |

**Meetings of every kind** [clients-meetings 1c, 1j, rec D; creators 1e]

| Meeting | Opens from |
|---|---|
| Client meeting (`ccall`) | "Start the client meeting" on the brand's Home; the record is under Clients > Meetings |
| Monday team meeting | "Start the team meeting" on Tasks > Everyone |
| Creator call | Creators > Today |
| Creative kickoff | A button on Production |
| Client kickoff | The client's row on Clients > New clients > Onboarding |

**Tasks views.** Today: List, Board, Calendar [code tasks.js:670]. New: Mine and Everyone, each as a list with a board switch. Calendar is dropped; due dates show on Calendar > This week. "By person" is a filter on Everyone.

**Email changes and deliverability.** Klaviyo writes (schedule, cancel, flow status) appear in Changes made with a Klaviyo chip, and Campaigns carries a "What we changed" link to that list filtered to email. Deliverability gets no tab: it is "later, only if asked" (E13), and would be a section of List.

**Attentive brands (Ice & Gold today).** The rail reads Email and SMS with an "Attentive" chip. Campaigns and Flows show Triple Whale orders by source and say "Attentive sends are not tracked here". List says "Attentive is not connected" with the one step to connect. Nothing shows $0. [views-nav 1.2; code klaviyo.js attentiveView]

### 4.5 Every kind of public link (no sign-in) [views-nav Missed 2; creators 1e; money Missed 5; ads-core Missed 1, 2; ads-platforms Missed 1]

| # | Link | Decision |
|---|---|---|
| 1 | `r.html` hand-built client pages (`/api/client-page`) | Keep. In the Shared links index |
| 2 | `s.html` frozen snapshot of a page or card | Keep. Index. Uses page titles from the host, so it is in the Phase 1 test list |
| 3 | `review.html` ad review link | Keep. Index. Loads phone.css, phone.js and review-ui.js, so it is in the test list of every package that edits those |
| 4 | `share.html` calculator scenario | Keep working. Index. No new ones once Calculators leaves the menu |
| 5 | "Your ads" link (`/api/your-ads-link`) | Keep. Index. Put the copy button back (A23) |
| 6 | Store view link (`?store=`, renderStoreView) | Keep. Index. Shows nothing until the Shopify app is installed |
| 7 | Client season or Black Friday page (bfplan.js, `/api/season-meta/<token>`) | Keep. Index |
| 8 | Plan share page (`/api/plan-share`) | Keep. Index. Agree button later (P17) |
| 9 | Creator hub (`/angles/<slug>`) | Keep. Index under the brand |
| 10 | Discord join (`/join/<slug>`) | Keep. Index under the brand |
| 11 | Connect link | Keep. Index under New clients |
| 12 | Onboarding form | Keep. Index under New clients |
| 13 | "Copy this view as a link" frozen ad page (`/api/ad-share`) | Retire. Old links keep opening; no new ones |
| 14 | Site review links (sitereview.js) | UNVERIFIED whether live. Check, then index or retire |
| 15 | Frame review links | Outside Locus. Never delete (standing rule). Listed in the index as "in Frame" |

The Changes made client link needs a sign-in, so it is not on this list.

### 4.6 The client login

**What a client loses against today** (each narrows the 10-10 rule "a client gets everything for its own brand", so each is in blocking question 3): Suggested changes; AI ads; the Day check page; the full Meta and Google change log ("Everything"); Tests "Needs a call"; the Platform status page (now one status line in Brand settings); the Guide tab; Calculators as a tab; Research and Voice. Load ads and Tasks were already team only.

**What a client gains:** Home; Live now; one Changes made list with reasons; Shared links; the last meeting recap on Home. A client does not get a Meetings tab.

**Writes a client login can make today** [code, both brandguard.js copies; ads-platforms Missed 8; make Missed 7, 8; money Missed 4, 6; email-sms rec 10; ads-core 2.1; creators rec 10]. These stay open until Phase 3 (the week of Jan 4). That is a known risk and Cole decides each line. Only 4 real client users signed in this week, and one of them (Fela) runs her own ads.

| Write | Recommendation |
|---|---|
| Pause an ad, change a budget (`meta_write` from the screen) | Off by default. On with "runs their own ads" |
| `POST /api/launch/create` (load an ad) | Off. On for Lucky HQ |
| `/api/leaks/apply` (Google negatives) | Off. On with "runs their own ads" |
| `/api/buyer-list/state` | Off. On for Lucky HQ and "runs their own ads" |
| Schedule or cancel a Klaviyo campaign, switch a flow | Off. On with "runs their own email" |
| `PUT /api/goals` | Off. A client can ask for a change through Requests |
| Edit the plan | A client ticks Agreed; no edit |
| `/api/brand/save` (the brand file) | On for Onboarding answers only |
| `PUT /api/social/brand` (switch Social on) | Off (Social leaves) |
| `DELETE /api/clarity` | Off |
| Change log "Add why" and `/api/summarise` | Off. Reasons are the team's words |
| The creator brief edit | Stays on. It is a recorded decision [creators, code] |
| Remove a Library look | Off |
| Do / Not now from the nudge badge | Off |

**Lucky HQ.** It is a client-type login (`hq: true`) that opens seven pages: `calendar`, `buyer`, `launch`, `campaigns`, `adcreative`, `changes`, `adupdates`. PAGES carries an HQ exception so all seven render under their new labels with today's rights. The hq.js SECTION map (11 ids) and its `locus:at` messages gain the new ids. `test-clients.mjs` gets a line for the HQ login.

**The written rule changes too.** "A new page is in the brand edition by default" is written in index.html (comment near 5376), the brandguard header and docs/locus-hub/editions.md. Once Cole answers, all three are updated in the same package (S24).

### 4.7 Phone

Today's bar, live: Today, Ads, Ask, Clients, Money, More. [code, re-checked: index.html:3236 renames Home and Store when v4 is on.] The real fault is the More sheet listing Today and Money twice (phone.js:20), and the Clients button that a client sees.

New bars use the exact rail words. Ask and Tasks are top bar actions, not rail items, and are drawn as round action buttons so they do not look like places.
- Client: Home, Results, Ads, Requests, More.
- Team under a brand: Home, Ads, Ask (action), Tasks (action), More.
- Agency: All brands, Ads, Ask (action), Tasks (action), More.

### 4.8 Where each person lands at sign-in

| Person | Job | Lands on | Rail they see |
|---|---|---|---|
| Cole | Approves, decides | All brands > Today | Everything |
| Ahsan | Creative strategy | Creative > Production (Agency) | Everything except Mobius |
| William, Ravo | Make ads | Creative > Production, "Mine" filter | Creative, Calendar, Tasks |
| Radhesh | Google | Ads > By platform > Google for his brands | Ads, Results, Tasks |
| Hamza | Amazon | Ads > By platform > Amazon (report only, Bonk) | Ads, Results, Tasks |
| A client | Reads, answers | Home | The brand menu minus team pages |

The short rails are a per-person setting (S19), not a role system. A person can always open the full menu from "More". Names and jobs are from Cole's notes; check them before the build.

### 4.9 Every old page id and its new home (all 74 ids in SHOWABLE) [ids from views-nav, code]

| Old id | Old place | New home (Brand) | New home (Agency) |
|---|---|---|---|
| morning | Today > Morning | Home | All brands > Today |
| leaks | Today > Leaks | Results > Leaks | count per brand on All brands > Today |
| yesterday | Today > Day check | Opens Home with the team-only "was it everyone" line open | All brands > Us or everyone |
| overview | retired | redirect to Home | redirect to All brands > Today |
| mywork | My work | Tasks > Mine | Tasks > Mine |
| month | Money > Month | Results > Month > This month | All brands > This month |
| plan | button only | Results > Month > Plan | All brands > This month (plan column) |
| profit | Money > P&L | Results > Month > Profit | All brands > This month > Profit |
| costs | Settings link | Results > Month > Costs | none |
| customers | Money > Customers | Results > Customers | All brands > This month > Customers |
| store | Money > Store | Results > Sales | All brands > This month > Sales |
| website | Money > Site | Results > Website | none |
| search | Money > Search | Results > Website > Search | none |
| email | Money > Email | Email and SMS > Campaigns | All brands > This month > Email and SMS |
| buyer | Ads > Calls | Ads > Suggested changes | Ads > Suggested changes |
| today | redirect to buyer | redirect to Suggested changes (keeps `doall=1`) | same |
| adupdates | Ads > Updates | Ads > Changes made > Ours | Ads > Changes made > Ours |
| launch | Ads > Launch | Ads > Load ads | Ads > Load ads |
| channels | Ads > All | Ads > By platform | Ads > By platform (all brands) |
| meta | Ads > Meta | Ads > By platform > Meta | Ads > By platform |
| campaigns | Meta > Campaigns | Ads > Live now | Ads > Live now |
| adcreative | Meta > Ads | Ads > Ad results > Gallery | none |
| changes | Meta > Changes | Ads > Changes made > Everything | Ads > Changes made > Everything |
| mtoday | button on Meta | Ads > By platform > Meta (trends block) | none |
| mbrowser | redirect | redirect to Ad results > Gallery | none |
| google | Ads > Google | Ads > By platform > Google | Ads > By platform |
| gcampaigns | Google > Campaigns | By platform > Google (campaigns block) | none |
| gads | Google > Ads | By platform > Google (ads block) | none |
| gterms | Google > Search terms | By platform > Google (search terms block) | none |
| gchanges | Google > Changes | Ads > Changes made > Everything | Ads > Changes made |
| tiktok | Ads > TikTok | By platform > TikTok (if on) | none |
| trybe | Ads > Trybe | Creative > Creators | Creative > Creators |
| amb | Trybe > Briefs | Creative > Creators > Brief | none |
| angles | Ads > Tests | Ads > Ad results > By angle | none |
| tests | Tests > Needs a call | Ads > Ad results > Ready to judge | rows on Suggested changes |
| stock | Products > Stock | Results > Sales > Stock (Lucky) | none |
| buying | Products > Buying | team-only button on Stock (Lucky), pending question 11 | none |
| drops | Products > Drops | team-only button on Stock (Lucky), pending question 11 | none |
| production | Make > Pipeline | Creative > Production | Creative > Production |
| studio | Make > Studio | out of the menu; opens from a card behind the plan gate (team) | none |
| copy | Studio > Words | same as studio | none |
| library | Make > Library | Creative > Library | none |
| inspo | Make > Inspiration | Creative > Library > Reference ads | none |
| social | Make > Social | out of the menu; redirect to Home with a one-line note; data kept | none |
| socialsaved | Social > Saved | same as social | none |
| socialweek | Social > Week | same as social; the 5 worker senders are switched off in the same package | none |
| socialresults | URL only | same as social | none |
| answers | Make > Brand | Brand settings > Brand file > Onboarding answers | none |
| research | Brand > Research | Brand settings > Brand file > Research (team) | none |
| voice | Brand > Voice | Brand settings > Brand file > Voice (team) | none |
| brand | redirect | redirect to Brand file (keeps `view=`) | none |
| calendar | Calendar | Calendar > Calendar (keeps `ev=`) | Calendar |
| warlive | Calendar > Season | Calendar > season tab > Now (keeps `standing=`, `brand=`) | same |
| warplan | Season > The plan | Calendar > season tab > Goals and budget | same |
| season | Season > Offers and dates | Calendar > Offers | Calendar > season tab > Offers |
| war | URL only | redirect to the season tab | same |
| brief | Reports > Daily | Reports > Reports > Daily (keeps `date=`) | Reports > To send |
| reports | Reports > Weekly and monthly | Reports > Reports | Reports > To send |
| dash | Reports > Dashboards | Ask Locus > Saved charts (keeps `id=`) | same |
| requests | Reports (client) and Clients (team) | Requests | Clients > Requests |
| calls | Clients > Meetings | Home > Start the client meeting (keeps `call=client`, `step=`, `y=`) | Clients > Meetings |
| tasks | Clients > Tasks | Tasks, filtered to the brand (keeps `item=`) | Tasks > Everyone |
| ccall | Clients > Client meeting | the Start button on Home | none |
| actions | redirect | redirect to Tasks (keeps `item=`, `meeting=`) | same |
| monday | redirect | none | Tasks > Everyone > Start the team meeting |
| meetings | redirect | none | redirect to Clients > Meetings |
| calc | Tools > Calculators | Results > Month, "What if" in the page menu | opens with no brand from search |
| pulse | Tools > Platform status | status line in Brand settings > Integrations | Mobius > System health > Status |
| guide | Tools > Guide | Help in the profile menu | Mobius > How we work |
| economics | Tools > Agency economics | none | Mobius > Our margin by client |
| workload | Tools > Team workload | none | Mobius > Team > People |
| scorecard | Tools > Team scorecard | none | Mobius > Team > Scorecard |
| settings | rail foot | Brand settings | Agency settings |
| health | Settings link | Brand settings > Check the numbers | Mobius > System health > Status (job list) |

74 rows. Every id keeps a renderer or a redirect. That only keeps Slack and email links alive if three hard-coded lists are merged into PAGES first: the `?open=` allowlist at index.html:2684, SHOWABLE at 5791 and the renderer map inside show(). They disagree today. [code, re-checked]

### 4.10 Deep links that must be tested, id by id and with every extra

Worker code holds about 70 hard-coded `?open=` links. The test is "every id with every extra", not "74 ids".

- `?open=today&doall=1` (morning card "Make the calls" opens the Do all sheet)
- `?open=warlive&act=all&standing=<slot>&brand=` (War Room DM Approve, live through Dec 4)
- `?open=calendar&ev=`
- `?open=actions&item=` and `?open=tasks&item=`, with `&meeting=`
- `?open=calls&call=client&step=&y=`
- `?open=brief&date=`
- `?open=studio&batch=`
- `?open=dash&id=`
- `?open=brand&view=`
- `?open=socialweek&fill=1` and `?open=yesterday` (5 senders each: changed in the same package, S23)
- `?open=adupdates&act=<brand>` (the client Updates link in Slack)
- `?page=<id>&brand=&period=` from share.js (ids must match `/^[a-z]{2,20}$/`; share.js must learn `sec`)
- `?store=<token>`, `?hq=1`, `?v4=0`

Tested first, before Cole is switched: `warlive`, `buyer`, `adupdates`, each with its extras.

---

## 5. Page standard and the split plan (proposal)

### 5.1 The header, on every page, drawn by `pageHead` only

```
ADS  ·  Clients see this                     [Last 7 days, against the week before]   [ Main action ]
Live now      Meta, read 12 min ago  [Refresh]
What is on right now, as of the last read.
On now | Starting soon | Ended in 7 days | Everything
```

1. **Eyebrow**: the rail word, small caps, with the "Shows for" chip beside it (Team only / Clients see this). The chip is live code today (TAB_WHO, whoChip) and profit/CLAUDE.md says every page carries it. It stays. [code]
2. **Title**: the tab label, word for word. On pages that show synced data the read time sits beside the title, with Refresh.
3. **Purpose line**: one sentence, 12 words or fewer, always visible. A client wording where the team wording does not fit.
4. **Period**: one control, ONE comparison printed as text, hidden where it does nothing. (history rules 12, 18)
5. **One main action**, in words. Clients see none unless opted in. The "..." menu keeps Tour, Metrics, Help, and the meta.js help text hook.
6. **Section bar**: the only way a page is split. Sticky, same look everywhere, linkable.
7. **Source chip** on every number card (Triple Whale, Meta, Klaviyo, GA4, Shopify, Clarity, Stripe). [welltv]

Where the purpose line is hidden today [code, re-checked]: `lx.css:37`; strip sites at agency.js:18, brand.js:569, buyer.js:266, desk.js:22, supply.js:196, v2.js:1008, index.html:7197 and 7913; season.js builds its own head (507). 50 of 74 ids have a line; 24 have none (code count; history named 21: the code count is the one to use).

Page rules:
- First thing under the header: one verdict sentence, then at most 6 tiles. (history rule 15)
- **Two-screen rule**: longer than two laptop screens means a section or a block removed.
- Every tile opens a centred pop-up with the day-by-day line, a breakdown and the definition. Bottom sheet under 720px. Never a side drawer, never a new tab. (history rules 11, 13, 30)
- Pictures before tables, one comparison (rule 12).
- Empty state says why, with one button to fix it.
- Central time. No em dashes. No gradients.

### 5.2 Split plan

| Page today | Problem [source] | Becomes |
|---|---|---|
| Morning (brand) | 9 stacked blocks; three counters disagree on Lucky [today-mywork, live] | Home, 5 client blocks, at most 3 team blocks |
| Leaks | Sums overlapping leaks: "$73.1K a month" on a brand of about $55K [live] | Sections Ads / Search terms / Website / Email. Top 3 open. Never double counts |
| Day check | Four jobs on one page | Us or everyone, Agency only: Right now / Last 30 days (the day before is the first row) |
| Month, Plan, P&L, Costs | Plan and Costs have no tab; 14 blocks | Month: This month / Plan / Profit / Costs |
| Customers | 10 blocks | Overview / Cohorts / Repeat orders |
| Store | Mixed | Sales: Sales / Products / Stock (Lucky) |
| Site + Search | Two thin pages | Website: Funnel / Pages / Search |
| Email | 12 cards | 3 tabs |
| Calls | Rule rows, AI rows, creator rows, billing rows in one list; same ad set twice with opposite advice on Yak [live] | Suggested changes: To decide / Watching / Done / Settings. One row per ad set. Billing rows go to Tasks |
| Launch | 100+ loaded rows under an empty ready list | Load ads: Ready / Scheduled / Loaded |
| Meta (5 places), Google (5 places), All | Eleven places | Live now; Ad results; By platform; Changes made |
| Trybe | 10 views; Lucky has 5 others | Creators: Today / Videos / People / Community / Brief (map in 4.4) |
| Pipeline | 8 columns | Production: Board (5 columns) / List / Running |
| Brand (answers, research, voice) | Three long documents under Make | Brand file in Brand settings, one part on screen |
| Calendar | 15 renderers; mixes "what customers see" with "what the team owes" [calendar-season S1] | Calendar (grid, with Month / Week / Quarter as a zoom control) / This week / Offers. Day view dropped |
| Season | Two switchers on one page | Season tab: Now / Goals and budget |
| Weekly report | No funnel; AI summary can contradict the meeting | The answer / Funnel / What we did, next, waiting on you / Detail folded. Old reports keep their old layout |
| Meetings | Three jobs on one scroll | Today / To review / Past, Agency view only |
| Settings (agency, 8 sections) | Holds daily pages | 4 sections; Clients, Team, Integrations move to the rail |

---

## 6. Feature backlog (proposal; facts tagged)

### 6.0 The cut line

**The 12 things Cole will notice** (everything else is plumbing for these or waits):
1. Live now, one brand, with ad pictures (A1, A2, A6). First to ship.
2. Live now, all brands (A4), and the other platforms as rows (A1b).
3. The new menu and words (S1, S3).
4. A purpose line on every page (S2).
5. Client Home (P1) with "Waiting on you".
6. Changes made, one list with reasons (A19, A10).
7. View as client (S12) and a real client check (P12).
8. Suggested changes: one row per ad set, three piles (A9).
9. Tasks as one list (T1).
10. Recorded meetings file with one button (M1), and the recap on client Home (P5).
11. Email and SMS as its own three short pages (E1).
12. Who has not paid, and one health sentence per client (O2b, P15).

**Not doing unless Cole asks** (phase "later" in the tables): Pinned pages (S11), placement, age and region breakdowns (A24), deliverability and A/B (E13), segment to Meta audience (E14), predictive numbers, SMS drafts and coupons (E18), the robot log (K5), Discord buttons (K11), samples, applications, recruiting and the full roster (K18), the weekly engagement Slack line (P11), pin emoji tasks, a B-roll library and a quarterly report (D6), agency P&L, capacity, 1:1 notes, an applicant tracker and Mobius as a brand (O14), Google and TikTok rows in Suggested changes, a Jobs tab, a "Not in Locus yet" tab, Tasks by person, time between orders as its own tab, and new integrations ranked 5.

### 6.1 The backlog (from gameplan.json)

Phases: 0 = this week. 0W = held fixes, Dec 5 to 8. 1 = menu. 1L = Live now first version. 2, 2Z, 3 to 7 as in section 9. later = only if asked.

**Shell**

| What | Why | Source | Size | Phase |
|---|---|---|---|---|
| S1 One PAGES table. Fields: id, group, label, purpose, purpose_client, view, client, owner_only, parent, if_on, who, icon, uses_period, needs_data, platform (google_ads, tiktok, ga4, gsc), tab_ok hook, season rule, label_swap (Attentive), help, tour, hq_section. It replaces NAV4, V4_HOME, six JOBS lists, META_KIDS, GOOGLE_KIDS, PARENT_OF, TAB_TITLE, four TAB_CRUMB blocks, TAB_WHO, TAB_PURPOSE, AGENCY_TABS, AGENCY_ONLY, VIEW_BOTH, OWNER_TABS, SHOWABLE and the ?open= list at index.html:2684. | Label, title and crumb drift on 17 pages. Three id lists disagree today. | views-nav, code; critic check of index.html | L | 1 |
| S2 Header with a visible purpose line. Write 74 purpose lines in two voices (team and client). | Pages do not say what they are for. 24 ids have none (code count; history said 21). | views-nav, code | M | 1 |
| S3 Two menus from PAGES, the renames, and a redirect for every old id with every extra parameter. | Mixed views. | views-nav, code | L | 1 |
| S4 One section bar, deep-linkable. share.js learns the 'sec' parameter. New ids are lowercase letters only. | share.js wipes unknown parameters and accepts only /^[a-z]{2,20}$/. | code, share.js:36 | M | 1 |
| S5 View strip and an honest view switch from search. | Silent view flips. | views-nav | S | 1 |
| S6 Search from PAGES: every page, section and settings section. | Search misses a dozen pages. | views-nav | S | 1 |
| S7 Phone bar drawn from PAGES inside index.html (lines 2402 to 2411, lit logic at 5848). Fix the More sheet listing Today and Money twice (phone.js:20). | The bar is HTML in index.html, not in phone.js. | code | S | 1 |
| S8 Dead code out, as its own package one week after clients switch. Keep the 'Shows for' chip (TAB_WHO) and the pf_role reads. | The old menu must stay alive while the flag is on. TAB_WHO is live. | code | M | 3 |
| S9 Old menu words in workers and the Ask Locus prompt. Files: account-health googlewrite.js, leaks.js, pulse.js, sitereview.js, smoke.js, trybe.js; profit worker hub.js, inspo.js. brandguard strings go with the client package. | Ask Locus gives directions from the old menu. | code grep | S | 1 |
| S10 Source chip and freshness stamp on every number card. Includes the tile pop-up check per page. | Name the source. | welltv; history B19 | M | 2 |
| S11 Pinned pages per person. | Replaced by a start page per job (S19). | welltv | S | later |
| S12 View as client button for the team. | Nobody has seen the client view signed in. | views-nav | S | 1 |
| S13 One ad card and one ad pop-up everywhere. Same owner as the v2.js 25-ad cap. | Five copies drift. | history B20; code v2.js | M | 2 |
| S14 Client permission model: reads by default; per brand 'runs their own ads' and 'runs their own email'; Lucky HQ login keeps buyer, launch and its decide routes. Covers every open write listed in section 4.6. | clientCan() is always true. Clients can pause ads and more today. | views-nav; code brandguard.js | M | 3 |
| S15 Ask Locus as one page: Ask, Recent (today's Chats button), Saved charts (today's Dashboards). | Ask lives in three places. | welltv | M | 5 |
| S16 A V5 runtime flag keyed to email. Both menus alive side by side. A test that the old menu is untouched when the flag is off. | The front end publishes to everyone on every push to main. | code, publish-locus.yml | M | 1 |
| S17 Script version numbers move to one generated file, or one integrator per phase bumps them. | sw.js serves the cached file first; a changed file with no ?v= bump does not reach users. | code, index.html 2281 to 2465 | S | 1 |
| S18 Hide 'Use the old Locus' for client logins (index.html:2360). Fix the footer link for How to use Locus (2395). Hide the smoke check card from clients on Platform status. | Clients see team-only things today. | views-nav bug 5; tools X3; code | S | 0 |
| S19 A start page per job, set per person: Cole approves, strategist plans, makers open Production, clients open Home. Makers see a short rail. | William and Ravo use one page and get the whole menu. | history rec 17 | S | 2 |
| S20 Top bar clean-up: nudge badge team only; Chats moves into Ask Locus; 'today so far' chip moves to Home; attribution model switch moves into the period control, team only. | Four top bar items had no home. | views-nav Missed 5 | S | 1 |
| S21 Settings with no screen get one: per-person prefs, Slack access list, 5am DM switches, morning hour, calendar post, War Room DM style, product names. | Set only in code or by route today. | today-mywork B8; products Missed 9; code | M | 2 |
| S22 Tours, page help, search list and Guide read from PAGES (TOURS, PAGE_HELP, askPages, GUIDE). | Four more hard-coded copies of the menu. | code, index.html | M | 1 |
| S23 Change the worker senders of ?open=yesterday (5) and ?open=socialweek (5) in the same package that moves those pages. | The Slack link would land on a page that does not show what it promised. | code | S | 1 |
| S24 Update the written rule 'a new page is in the brand edition by default' in three places once Cole answers the client questions. | The plan changes a written rule. | code, index.html:5376, brandguard header, docs/locus-hub/editions.md | S | 3 |
| S25 A 'Removed' list kept with the plan. Every build names what it removes. | History pattern 8. | history rec 21 | S | 1 |

**Ads**

| What | Why | Source | Size | Phase |
|---|---|---|---|---|
| A1 Live now, one brand. The ad set is the judged row with its scorecard. Ads sit under it as pictures with no verdict of their own. Read time beside the title. Refresh reads Meta live for this brand. | Cole's ask, four times. Ad set first rule. | history; ads-core, code (/api/season-meta, meta_adsets) | M | 1L |
| A1b Live now rows for Google campaigns, TikTok, email sends and flows that are on, and the offer on the site. | 'What is live' is more than Meta. | critic | M | 2 |
| A2 'On' computed from start and end dates. | Meta reports an ended set as ACTIVE (Yak). | ads-core, live | S | 1L |
| A3 Save ad status in the sync; campaign start and stop columns. | ads.status is never written. | ads-core, code | S | 2Z |
| A4 Live now, Agency view: one tile per brand with ad pictures, table behind a click. | No all-brand ad screen. | views-nav | S | 1L |
| A5 Live now for clients: read only. CLIENT_RULES line added in the same merge as the route. | A new route not on the allowlist returns 403. | code, brandguard.js | S | 1L |
| A6 Show all ads in an open set (cap is 25, Black Friday sets hold 50). | Half the ads invisible. | ads-core, code v2.js | S | 1L |
| A7 Checks on Live now: offer ended, not started, $0 in 3 days, near 50 ads, on inside an off set, should be on, budget changed by hand. | What Cole finds by reading Ads Manager. | buyerlist.js stalled and readyCheck | M | 3 |
| A8 Offer chip on campaigns and ad sets. | Is an ended offer still running. | p_drop, p_season_phase | M | 3 |
| A9 Suggested changes: three piles, one row per ad set, scorecard beside the ad. Keep or re-map the ids hq.js hides (#byWwd, #byDrops, #bySlack, #byDays, .by-own, #v2seg). | Same ad set twice with opposite advice (Yak). | ads-core, live; code hq.js | M | 3 |
| A10 A Yes drafts the client reason. A person edits and saves it. Nothing shows on the client's page until saved. | A Yes never reaches the client's page today. Rules 38 and 39. | ads-core, code | S | 3 |
| A11 Push back works on any row; a No with a number applies the number. | /api/buyer-list/disagree refuses non-rule rows. | history B27 | S | 3 |
| A12 Rechecks as dated rows. | Rechecks live in notes. | p_buyer_decision | M | 6 |
| A13 Raise row for every sale campaign inside KPI. | Cole's 11-04 rule. | media-buying notes | S | 6 |
| A14 The weekly buying read inside Locus, PLAYBOOK driven. | Largest gap against 'everything in Locus'. | history E16; buyerai.js | L | 6 |
| A15 Build buttons: new campaign, new ad set, start and end, audiences, bidding, edit copy, clear all minimums. One live test each, with Cole's yes. | Server side exists with no button, never run live. | ads-core, code; history B29 | M | 6 |
| A16 Create a custom audience. | The one Meta write not built. Token scopes UNVERIFIED. | ads-core, code | M | 6 |
| A17 Dated changes: a Yes can carry a date and time. The result rides on the morning card, not a new Slack post. | Nov 30 switch-on lists live in chat notes. | history | L | 7 |
| A18 Account strip on Live now: daily limit and headroom, payment, rejected ads, tracking gap. Replaces the Ad account health tab. | Limit read fails on all 6 War Room brands. | ads-core, live | M | 2Z |
| A19 Changes made: one list, Ours and Everything, Meta, Google and Klaviyo with a platform chip. | Three change lists. Email changes had none. | views-nav; email-sms 5a | M | 2 |
| A20 Tie API-loaded ads to their card; card moves to Running. | 109 Bonk loads, 0 linked. | ads-core, live; history B3 | M | 4 |
| A21 Partnership ad button on Creators. | sponsor_ig exists with no button. | ads-core, code | M | 6 |
| A22 Google: block button on each search term row. | The write exists. | ads-platforms, code | S | 4 |
| A23 Put back 'Copy the client's Your ads link'. Decide the lost 'Copy this view as a link' frozen ad page: retire it. | Both were lost with the Creative browser. | ads-platforms Missed 1 | S | 2 |
| A24 Breakdowns by placement, age and region. | Not asked for. | first draft | M | later |
| A24b One check on Live now: 'New people sets exclude buyers'. | Central to the Black Friday structure; checked by hand. | bfcm notes | S | 3 |
| A25 Fix [object Object] in card.ad_ids; screen budget edits always send big:true. Needs a repro first. | Reported live bugs. UNVERIFIED in code. | ads-core | S | 0W |
| A26 Suggested changes > Settings section: 'Ads that end with a sale' (was Drops and sales), launch days, owner, the Slack post setting, Your lessons list. 'Yes to all' and the 'What we did' Slack draft stay as buttons on To decide and Done. | Four top bar buttons are settings and had no home. | ads-core M3, Missed 11, 12, 16 | S | 3 |
| A27 Agency Ads > By platform from the built all-brands paid mix table. Delete the dead all-brands Meta and Google branches. All-brands Tests rows fold into Suggested changes. | Built pages with no door. | ads-core M5; code v2.js:2417 | S | 1 |
| A28 Agreement history: how often Yes against No per brand and rule. | Shows whether the rules or the goals are wrong. | ads-core B6 | S | 6 |
| A29 A plain 'Meta only' label on Suggested changes. | The page claims 'the ad accounts'. Google and TikTok rows only if asked. | ads-core B7 | S | 1 |
| A30 One verdict for a test ad set, shown on its Suggested changes row. | Same set judged in two places with different words. | ads-core G4 | M | 3 |
| A31 Client empty state on Changes made does not say 'Nothing has changed yet' when changes exist with no reason. | Misleading. | ads-core F4 | S | 2 |
| A32 Rules read ad set start and end (no advice on an ended set). A Yes that changes nothing (do: null) is labelled. | Advice on ended sets. | ads-core Missed 8, 10 | S | 0W |
| A33 The rename reaches the Slack post name, the write reason 'From the Buyer list' and the client line 'N calls on your ads today'. | Old words would stay in Slack and on client pages. | ads-core Missed 18, 19 | S | 1 |
| A34 One door into Load ads; Studio carousels stop being a third door. | Three doors. | ads-core Missed 21 | S | 3 |
| A35 Google depth: ad groups and keywords with status and bid edits. | Needed to leave the Google Ads screen. Radhesh works there today. | ads-platforms rec 6 | M | 6 |
| A36 Amazon as a row under By platform (if on), report only, from Triple Whale orders. | Bonk's Amazon orders are in the weekly report and nowhere in the menu. | media-buying notes 11-16 | S | 4 |
| A37 Link the chat pages Cole taps today (Media Buying Calls page, launch board, creator Yes/No page) from Suggested changes until A14 and K9 land. | One door in the meantime. They keep running unchanged. | critic | S | 1 |
| A38 Decide by Nov 30: use the 'Sale end' ad lock for the Dec 1 switch, or switch by hand as on Nov 17 and 20. | The lock was built for Dec 1 and has 0 rows. | products rec 16 | S | 0 |

**Funnel and calendar**

| What | Why | Source | Size | Phase |
|---|---|---|---|---|
| F1 One funnel component: Sessions, Add to cart, Checkout, Purchase. | Five drawings, three sources. | history B17 | M | 3 |
| F2 Funnel on Home, Website, Live now header and the meeting screen. | Same numbers everywhere. | F1 | S | 3 |
| F3 Funnel frozen into the weekly report. | Reports have none. | history B17 | S | 3 |
| C1 Fix confirmed: the worker sends !!e.confirmed but calendar items carry status 'conf'. One file: account-health callscreen.js line 298. | Every date reads 'not confirmed' on meeting screens. | code | S | 0W |
| C2 One calendar component with a zoom control (Month, Week, Quarter) and one week start (Monday). | 15 renderers; Sunday against Monday. | calendar-season, code | M | 4 |
| C3 Layers: site, email, SMS, ads (start and end from Meta), creators, meetings, reports. | What is live and when. | calendar-season | M | 4 |
| C4 Add a planned email or text; match sent emails by day and channel. | Planned sends draw, nothing can add one. | calendar-season, code and live | M | 4 |
| C5 Seed the five empty brands; offers as a year-round list. | Five brands have an empty calendar. | calendar-season, live | M | 4 |
| C6 Date drift check: plan, site and Meta disagree. | Yak is Nov 26 in one place, Nov 27 in another. | calendar-season, live | M | 7 |
| C7 Season settings on a screen. | Hard-coded in two workers. | calendar-season, code | M | 7 |
| C8 Data fix now: Lucky phase offers to the free wedge offer; Grunk 19th Hole (three entries for one drop); Early Bird end dates. | The calendar shows the wrong deal this week. | calendar-season F7, Missed 7, live | S | 0 |
| C9 Season dates stop reading 'N steps late'; remove the dead 'By: Date' pill. | Always wrong in season. | calendar-season F3, F5 | S | 0W |
| C10 Delete launch-calendar/ and its Vercel project; remove the hard-coded 'Ahsan' fallbacks. | Dead folder; wrong name for most brands. | calendar-season X2, X4 | S | 2 |
| C11 Client wording pass on the sale pages; hide the call sheet and 'Client link' from clients. | A client reads 'tap it twice' and has no button. | calendar-season B10, Missed 8 | M | 2 |
| C12 Empty state with a button on Calendar. | Five brands open to a blank page. | calendar-season B11 | S | 2 |
| C13 This week tab: going live plus work due plus warnings. Season To-do and Week by week merge into it. Call sheet moves to Brand settings > People. | Four places for what is due. | calendar-season S1, M2, M4 | M | 4 |
| C14 The client meeting list shows a sale that is live now. | It hides it today. | calendar-season Missed 13 | S | 0W |
| C15 Wire seasonOn() to the season name and show or hide setting; move 'The season tab' card to Calendar settings. | The setting does nothing in v4. | views-nav bug 6; tools M4 | S | 1 |

**Email and SMS**

| What | Why | Source | Size | Phase |
|---|---|---|---|---|
| E1 Split the long page into Campaigns, Flows and List. Move renderEmail out of index.html (line 7257) and klRoll out of v2.js. | Tab 6 of Money, 12 cards. | welltv; code | M | 4 |
| E2 Open the all-brand email board under All brands > This month. Repro first. | Reported as built and unreachable. UNVERIFIED. | email-sms | S | 1 |
| E3 Flows against campaigns from Klaviyo's own split. File: profit/v2.js (klRoll). | Blank for Lucky and Grunk. | email-sms, live; code | S | 0 |
| E4 Attentive: say 'not tracked', not $0. File: account-health klaviyo.js attentiveView (reads tw_ad_attr by platform). | Ice & Gold reads $0. | email-sms; code | S | 0W |
| E5 Must-have flows checklist by trigger type; missing flows priced in Leaks. | Lucky has 8 live flows of 31; none is cart, checkout, browse or post purchase by name. | email-sms, live | M | 4 |
| E6 Subject lines and best send hour. | Fetched, not shown. | welltv, code | S | 4 |
| E7 Buttons for the four built writes, with undo records. | Chat only; no undo. | email-sms, code | S | 4 |
| E8 Campaign revenue: repeat against first-time buyers. | WelLTV's headline claim. | welltv | M | 5 |
| E9 List growth by day; forms and popups. Klaviyo API facts UNVERIFIED. | Biggest missing Klaviyo area. | welltv; email-sms | M | 5 |
| E10 Email approval through Requests. | Approvals live in Slack. | email-sms | M | 5 |
| E11 Email section in the weekly report and on client Home, from a fixed template. A person saves it before a client sees it. | Email is one line for clients today. Rule 38. | email-sms | M | 5 |
| E12 Store daily Klaviyo numbers. | No year over year for Black Friday. | email-sms | M | 5 |
| E13 Deliverability by inbox; A/B results. Would be a section of List if built. | Not asked for. API UNVERIFIED. | email-sms 5a | M | later |
| E14 Sync a segment to a Meta audience. | Not asked for. | first draft | L | later |
| E15 'If Attentive' rule per tab: Campaigns and Flows show Triple Whale orders by source and say 'not tracked here'; List says 'Attentive is not connected'; the rail shows Email and SMS with an Attentive chip. | Ice & Gold has nothing from Klaviyo. | views-nav 1.2 | S | 4 |
| E16 One benchmark table shared with Leaks; a per-brand email goal. | Two sets of benchmarks. | email-sms list 13, 14 | S | 4 |
| E17 Starred segments cached nightly; flow structure strip with message on or off. | Slow reads; no view inside a flow. | email-sms list 15, 21 | M | 5 |
| E18 Predictive numbers, SMS draft campaigns, coupons. | Not asked for. | email-sms list 25, 28, 29 | M | later |
| E19 Before any email button ships: fix the verifyKey precedence, run one live test of each write kind, add smoke checks for 'daily' and 'flows_report'. | Writes never run live. | email-sms list 35, 36 | S | 4 |
| E20 Feed the client meeting screen's Email section from the new first tab. | Two email blocks. | email-sms | S | 4 |

**Customers and results**

| What | Why | Source | Size | Phase |
|---|---|---|---|---|
| R1 Customers Overview: 6 repeat tiles counted as people, one sentence. | Locus counts orders, not people. | welltv, code | M | 5 |
| R2 Cohort heat grid; monthly CAC and payback line. | Table today. | welltv; money | M | 5 |
| R3 Time between orders, as a block on Repeat orders (not its own tab). | Only a median today. | welltv, code | M | 5 |
| R4 Cohorts and repeat by first product. | Needs real line items. | welltv | L | 7 |
| R5 Fix the Month customer card sentence. File: profit/v4.js. | Says one ratio, shows another. | money, code | S | 0 |
| R6 'Draft the client note' on Customers and Email. A person edits, Cole sends. Never shown to a client unsent. | How WelLTV is really used. Rules 38, 39. | welltv | M | 5 |
| N1 One word, Kept, for the bottom line; take team wording off a client's Profit section. | Three words for one number. | money R5, Missed 8 | S | 1 |
| N2 Always show Website, with a connect card when GA4 is missing. | The tab vanishes today. | money M4 | S | 2 |
| N3 Orders drill on Sales and Customers. | No way to see the orders behind a number. | money B4 | S | 5 |
| N4 Clarity: project id required, bot share shown, alerts into Leaks, stored history. | Read only when someone opens the page. | money B7, F3, F4, F9 | M | 5 |
| N5 'Brands with no plan next month' warning gets a door on All brands > This month. | The warning has no door. | money Missed 9 | S | 2 |
| N6 Client view when costs are not set (Ice & Gold, Party Patch): say 'costs not set', not a wrong profit. | Wrong number in front of a client. | today-mywork C4 | S | 0 |
| K12 Lean Products section under Sales for every brand. | Product facts sit on four pages. | products | M | 5 |

**Client portal**

| What | Why | Source | Size | Phase |
|---|---|---|---|---|
| P1 Client Home. Keep ClientsTab.welcome() and the 'Connecting your data' state. Every line is a person's words from the meeting screen or a fixed template from numbers. | No client Home. Rule 38. | views-nav, live; code index.html 5944 to 5956 | M | 2 |
| P2 Hide the Clients group for a client login. The group test must use clientTabOk AND tabInView, in applyClientMode and applyView, and on the phone bar button (index.html:2409). | The button opens the retired Overview. | views-nav, code | S | 0 |
| P3 Client purpose wording on every page. | A client reads 'Read it, adjust the wording, send it'. | views-nav | S | 1 |
| P4 Requests: due-date nudge; client can add a request and attach files. The reported 403 on 'Done, sent it' needs a repro: reply and decide are on the allowlist. | 0 client items. | clients-meetings; code brandguard.js 248 to 251 | S | 2 |
| P5 Last meeting recap, next meeting and what was agreed on client Home. No Meetings tab for clients. | A client sees nothing of the meeting unless in Slack. | clients-meetings; history E3 | M | 3 |
| P6 Report rebuild in four parts. Version the renderer by a field in data_json. Test three old reports per brand. | Old sent reports are frozen snapshots and must keep rendering. | history; code reportBodyHTML index.html:9357 | M | 3 |
| P7 Report page says why a report is missing; Lucky 'handled' reports show as sent. | Four brands fail hourly. | digest, live; UNVERIFIED (no Reports audit) | S | 0W |
| P8 Shared links index over all public link kinds, with copy and switch off. | About 15 kinds of public link, no index. | views-nav Missed 2 | M | 2 |
| P9 Billing and agreement for the client. | Missing for clients. | tools-settings-agency | M | 5 |
| P10 Approve creative in Locus with a checklist. Test review.html. | Approvals in Slack and Frame links. | make | M | 4 |
| P11 Weekly engagement line to Cole. | Shown on All clients > Logins instead. No new Slack post. | first draft | S | later |
| P12 Real client sign-in check and phone check, now and after every phase. | Never done. | views-nav | S | 0 |
| P13 Presentation mode = the meeting screen opened from the Start button on Home. | Replaces a deck. | callscreen.js | S | 3 |
| P14 One email to the client when 'Waiting on you' changes. Cole's yes. | A client has no way to know something waits. | critic | S | 3 |
| P15 Client health, first version, beside client Home: last reply age, oldest open request, meeting held or skipped, report sent or failed, MER trend against goal, notice date. One sentence per client. | 'Who is at risk' has no screen until February otherwise. | critic; tools-settings-agency | M | 2 |
| P16 Run the Reports area audit (Daily, Weekly and monthly, Dashboards, r.html pages) and save it. | P6 is planned on unread ground. | audit folder has no reports file | S | 0 |
| P17 Plan share page gets an Agree button that records who and when. | Plan agreement happens in Slack. | money B6 | M | 5 |

**Meetings and tasks**

| What | Why | Source | Size | Phase |
|---|---|---|---|---|
| M1 One 'File all' button per recorded meeting on To review, sure items pre-ticked. No auto-filing. | 7 meetings wait with 32 tasks. Rule 43: a person decides. | clients-meetings, live | M | 3 |
| M2 'Our read' typed or approved on the meeting screen, shown on the report. Both callscreen.js files. | Asked 11-23; rule 38. | history B16 | S | 3 |
| M3 Approving a meeting never sends a report by itself. This reverses a 10-19 decision: needs Cole's yes. This week's safe form: switch 'review first' on for every brand (data). | It sends at once for brands with review_first off. | code meetings.js:419 to 423 | S | 0 |
| M4 One meeting record; decisions log; the recording closes the meeting; drop the noon auto-finish. | 5 of 30 finished; the auto-finish wiped an ask on Nov 23. | history, live | M | 3 |
| M5 Brand from attendee emails; record who skipped and why. | Synergy and PostPilot calls tagged Lucky. | clients-meetings, live | S | 3 |
| M6 Read Google Calendar for today's meetings. | Locus does not know when meetings are. | integrations, code | M | 5 |
| M7 Recap draft per meeting. A person edits; Cole posts it. | Draft before client send. | clients-meetings | S | 3 |
| M8 A rule for which meetings get read; store the transcript; time-mark links from a task to the recording. | Record depth. | clients-meetings A3, A9, A10 | M | 5 |
| M9 Switch on the task reminders that are built and idle, riding on the morning card. | Built, never sent. | clients-meetings Missed 8 | S | 3 |
| M10 A 'creator' kind in the meeting reader; ask due dates as a field, not body text. | 0 of 12 creator calls finished. | clients-meetings Missed 9, 12 | S | 3 |
| M11 Homes for the other meeting kinds: team meeting opens from Tasks > Everyone; creator call from Creative > Creators; creative kickoff from a button on Production; client kickoff from Clients > New clients. | They had no row in the menu. | clients-meetings 1c, 1j, rec D; creators 1e | S | 1 |
| M12 Meeting screen: goal card, requests link, 'For the client' box, a human 'Next' line with a 7-day expiry. | Open since history B13 to B15. | history | M | 3 |
| T1 Tasks as one view over every source with a Source chip. Follows the picked brand. | 8 task systems. | today-mywork | M | 3 |
| T2 Slack tags only when they hold an ask. | 11 of Cole's 21 items are tags, 2 are real asks. | today-mywork, live | M | 3 |
| T3 Every task needs an owner and a date; 'Make it a task' sets an owner; one owner map per brand (fix Dartee and Yak). | Dartee 395 and 396 are on nobody's list. | today-mywork F9, F10; history B12 | S | 3 |
| T4 Morning card lanes on Home, team only. | The best 'today' list lives only in Slack. | today-mywork, code | M | 3 |
| T5 Drop the Tasks Calendar view. Due dates show on Calendar > This week. | Three views of one list. | clients-meetings rec D; code tasks.js:670 | S | 3 |
| D1 One rule for 'N things to change' so the three counters agree. | Lucky says 'Nothing to change' and '2 to change' at once. | today-mywork F3, live | S | 0W |
| D2 Relabel benchmark guesses as guesses. | They read as facts. | today-mywork F4 | S | 0 |
| D3 Us or everyone and Tasks follow the brand picker. | They ignore it today. | today-mywork F6, F7 | S | 1 |
| D4 'Right now' reads the Change Log. | It misses what we changed. | today-mywork F8 | S | 2 |
| D5 'Today so far' tile in season; a task due tomorrow is not counted as today. | Wrong counts. | today-mywork V5, V6 | S | 3 |
| D6 Pin emoji makes a task; B-roll library; quarterly report. | Open since history B10, B18. Not asked again. | history | M | later |

**Creative and creators**

| What | Why | Source | Size | Phase |
|---|---|---|---|---|
| K1 Production list view; 5 columns with plain names. | The main thing Asana has that the board lacks. | make R7 | M | 4 |
| K2 Card rules: owner required, live card with 0 files flagged, unique number. | 9 of 36 Dartee cards have no owner. | make, live | M | 4 |
| K2b 'Late' only before the card is in Meta. Brief numbering takes the filtered brand. | Live cards read late. History B11. | make; history | S | 0W |
| K3 'Assigned to you' and 'due tomorrow', as lines on the 5am personal DM that already exists. | Replaces the Asana inbox with no new Slack post. | make; today-mywork B8 | S | 4 |
| K4 Approval checklist: no AI people, 4K, offer matches the site, dates right. | Cole's creative rules are already a checklist. | make | M | 4 |
| K5 'What Locus did' log and an off switch for the hourly robot; keep /api/production/archive-stale and the dry run as back end. | Not asked for. | make Missed 1, 2 | S | later |
| K6 Keep every approved version; move the 60-day prune out of the Asana tick. | The prune dies if the Asana token goes. | make, code | S | 4 |
| K7 Video previews on upload. Stream secrets UNVERIFIED. | Large masters do not play. | make | M | 6 |
| K8 Footage in Library; creator and client upload link into Locus; one search over photos and card files. | Needed to leave Frame. | make G4 | L | 7 |
| K9 Creators > Today with Yes or No for own-ad-set and VIP moves. | The weekly page lives in chat. | creators, live | M | 4 |
| K10 Creator jobs check the brand; 'Sent' only when sent. | Any teammate can approve any brand's VIP move. | creators, code | S | 0W |
| K11 Discord buttons: delete and edit a mascot post, set a VIP role. | Not asked for. | creators Missed 5 | S | later |
| K13 Creators old-to-new map built as in section 4.4, plus a Setup section (team): Trybe key, playbook text, Discord setup, creator set limits. Rules becomes a read-only block on Brief. | 10 views plus Lucky's 5 had no map. | creators rec 5; views-nav 1.3 | S | 4 |
| K14 Launch button on the queue; a 'Launched, no spend' list with the reason. | 53 never-launched videos; Party Patch has 44 with no spend. | creators rec 18, 19 | M | 4 |
| K15 A waiting creator job no longer vanishes after 14 days. This week: answer Patrick's Nov 21 move by hand before Dec 5. | It drops off without being declined. | creators Missed 2, code trybe.js:1368 | S | 0W |
| K16 Creator cost and pay: one line per brand per month (paid, samples, ad spend, sales). | Nothing shows what a creator costs against what the videos sold. | creators rec 24 | M | 5 |
| K17 Recut results list. | The data route exists. | creators rec 26 | S | 4 |
| K18 Samples and applications screen; recruiting numbers; full roster view. | Needs a Trybe API (UNVERIFIED). The Trybe app stays for these. | creators rec 22, 23, 28 | L | later |
| G1 One Ideas list, with a page for what the Slack ideas bot collected. | Ideas live in three places. | make G2, G3 | M | 4 |
| G2 Days in Review shown on Production. | No bottleneck number. | make N10 | S | 4 |
| G3 Drive setup on one screen in Brand settings > Integrations. | Spread over three places. | make M3 | S | 5 |
| G4 The Make panel opens from the main action on Production. | It had no home. | make 1.8 | S | 1 |
| G5 Reference ads show every angle. | History B22. | history | S | 4 |

**Products**

| What | Why | Source | Size | Phase |
|---|---|---|---|---|
| L1 The stock rule keyed to Cyber Monday changes to 'the next 30 days' on Dec 1. | It stops making sense on Dec 1. | products rec 4 | S | 0W |
| L2 Fix the empty state and the Strategist line that promise a Shopify app installed nowhere. | False promise. | products rec 6, Missed 4 | S | 0 |
| L3 Mobius HQ stops linking the old Supply app. | Old door. | products Missed 10 | S | 0 |

**Agency owner**

| What | Why | Source | Size | Phase |
|---|---|---|---|---|
| O1 All brands > Today roll-up as logo tiles with a pace bar; bring the Command Center back. | Built and hidden by a redirect. | today-mywork, code | M | 5 |
| O2 Billing: link every Stripe subscription, then paid, late, next. Mobius Ledger stays the book of record. Locus does not send invoices. | Dartee, Lucky, Grunk not linked. | tools-settings-agency, live; rule 41 | M | 5 |
| O2b One line for Cole on All brands > Today: who has not paid. | One Stripe read. | critic | S | 2 |
| O3 All clients, full: retainer, agreement, notice date added to the Phase 2 health line. | Who is at risk. | tools-settings-agency | M | 5 |
| O4 Our margin by client fixed: only people on the Team list; each person sets a weekly percent split per brand once. Until then the page says 'estimate'. | 1,439.9 team hours on day 23. No time data exists. | tools-settings-agency, live | S | 5 |
| O5 Team > People: one roster with last sign-in. Team > Access: person by tool by brand, client-side people included, with add and remove dates. Do the Ahsan trim here. | Four rosters disagree. Offboarding has no list. | history B28; integrations rec 11 | M | 5 |
| O6 New clients > Onboarding board. | State lives in a modal and Slack. | newclient.js, todo.js | M | 5 |
| O7 System health names each failing job. The failure line rides on the morning card. | Grunk and Dartee Asana sync fail hourly. | integrations, live | S | 0W |
| O8 How we work shows the real files (PLAYBOOK.md, the buy, launch and trybe skills, the SOP notes) read only. One source, no rewritten copy. | The Guide teaches the October menu. | views-nav, code | M | 5 |
| O9 Agreements and notice dates. | Nothing tracks the notice window. | tools-settings-agency | M | 5 |
| O10 One goal per brand, read everywhere. The Dartee data change ($47 at 2.5x) waits until Dec 5 with the before and after calls listed. | Four goals for Dartee. A goal change flips verdicts mid-sale. | history B24; money, live | M | 0W |
| O11 One paused flag: reuse brands.status (active, demo, paused) and add 'onboarding'. It replaces the Asana doc.paused and Season in_season = 'no' reads. This week: switch The Golf Sock to paused with the switch that exists. | Golf Sock and Synergy raise hourly errors. A fourth flag would be worse. | code worker.js:9918 | M | 0W |
| O12 New clients > Prospects: name, stage, next step, proposal link, Calendly booking, expected retainer. Signing turns the row into an Onboarding row. | Synergy went from prospect to signed with no Locus record. | tools-settings-agency B5 | M | 5 |
| O13 Friday line to Cole on the morning card: rate the week (the stars route exists). | The scorecard has never been rated. | tools-settings-agency B9, Missed 13 | S | 5 |
| O14 Agency P&L from the Ledger, capacity planning, 1:1 notes, an applicant tracker, Mobius's own marketing as a brand. | Not built. Ledger is the book (rule 41). A 6-person team does not need the rest. Revisit in April. | tools-settings-agency B4, B6, B9; critic | L | later |

**Trust fixes**

| What | Why | Source | Size | Phase |
|---|---|---|---|---|
| X1 Leak strip stops summing overlapping leaks. File: profit/leaks.js. | $73.1K on a brand of about $55K. | today-mywork, live | S | 0 |
| X2 Grunk margin (0.83) and fixed costs set, on Dec 5 or later with before and after shown. | Too high. But it changes profit numbers clients see mid-sale. | history B23 | S | 0W |
| X3 'Kept $-442' reads 'Lost $442'. Needs a repro: the string was not found in code. | Reported in the morning Slack card. UNVERIFIED. | today-mywork, live | S | 0W |
| X4 No-plan month says 'No plan for November, using October's'. | Grunk. | money, live | S | 0 |
| X5 Fallbacks use V4 ? 'morning' : 'overview' at index.html 5811, 5819, 5826, the picker (5434) and the role fallback (3792). | A bare 'morning' breaks the old layout; 'overview' breaks the new one. | code | S | 0 |
| X6 Asana sync error on Grunk and Dartee. Needs a repro: no literal '?100' in asana-brand.js. | Fails hourly. UNVERIFIED cause. | integrations, live | S | 0W |
| X7 Clarity rows folded by path on the server. | 60-row cap eaten by fbclid copies. | money, live | S | 0W |
| X8 Social jobs respect the off switch. | They run for brands with Social off. | make, code | S | 0W |
| X9 Fix the Grunk 11-16 half-finished meeting row. | Bad row. | history, live | S | 0 |
| X10 Dartee GA4 property. UNVERIFIED today. | Reads the wrong one. | history B26 | S | 0 |
| X11 The /api/hub/live timeout in the smoke run; the banner that counts TikTok as a problem for ever. | False alarms. | integrations Missed 18, 21 | S | 0W |

**Integrations**

| What | Why | Source | Size | Phase |
|---|---|---|---|---|
| I1 Meta permission level shown on the Integrations card. | Nobody can see which scopes are granted. | integrations rec 2 | S | 5 |
| I2 Close the 'Your turn' keys: Clarity for 3 brands, Klaviyo for 2. | Waiting on us. | integrations rec 3 | S | 0 |
| I3 One word for the page: Integrations. Move Studio > Connections (OpenAI, Atria, Canva, Higgsfield) to System health > Integrations. | Three words, two places. | integrations rec 7, 8 | S | 1 |
| I4 Pixel and catalog health card. | Checked by hand. | integrations rec 20 | M | 6 |
| I5 A card for every connection with none: Fireflies, Calendly, Google Calendar, Higgsfield, Trybe keys, Discord bot, Stream. Paid tool balance on the card. | The smoke check cannot watch what has no card. | integrations Missed 24 | S | 5 |

### 6.2 Removed (from gameplan.json)

History pattern 8: every build removes something. These are the removals, each for Cole's yes.

| Removed | Why |
|---|---|
| Social (4 page ids) from the menu | No brand has it on. Nothing posted since Oct 27. Data kept. Senders of ?open=socialweek change in the same package. |
| AI ads (Studio and its Copy tab) from the menu | Cole's rules: ChatGPT not Studio, no AI people, no AI credits without a per-ad plan. Reached only from a card behind a plan gate. Needs Cole's yes. |
| Dashboards as a tab | Becomes 'Saved charts' inside Ask Locus. Team only. Needs Cole's yes. |
| Calculators as a tab | Becomes 'What if' in the Month page menu. share.html scenario links keep working. |
| TikTok tab for brands with no TikTok connection | Shown only if on. |
| Team scorecard as its own page | A section of Mobius > Team. Never rated. Needs Cole's yes to drop it fully. |
| Ad account health tab (first draft) | Folded into a strip on Live now. |
| Meetings and Tasks on the brand rail | One Start the client meeting button on Home. One Tasks list in the top bar that follows the picked brand. |
| Tasks > Calendar view and Tasks > By person | Due dates show on Calendar > This week. Person is a filter on Everyone. [clients-meetings rec D] |
| Calendar Day view | Not used. List view becomes This week. |
| Products rail item | Stock moves to Results > Sales for Lucky. Factory orders and New designs are for Lucky HQ (rule 41). |
| Dead all-brands Meta and Google page branches | Replaced by Agency Ads > Live now and By platform. |
| Old NAV, V4 escape hatch, 'Use the old Locus', applyRole(), actions.js, the dead Creative browser | Dead code. Deleted one week after clients are on the new menu, not before. |
| launch-calendar/ folder and its Vercel project | Dead. [calendar-season X2] |
| The old Lineup app, the Supply app as a second face, the Q4 Playbook page | After Cole confirms nobody uses them. UNVERIFIED. Mobius HQ still links the old Supply app. |
| The 'Advertisers online' sign that cites Wikipedia; the dead 'By: Date' pill | Not real data. Dead control. |

### 6.3 Renames in one list (from gameplan.json)

| Old | New | Why |
|---|---|---|
| Ads > Calls | Ads > Suggested changes | Calls reads like a meeting. The Meetings page id is also 'calls'. |
| Ads > Updates | Ads > Changes made | Pairs with Suggested changes. Now also holds Google and Klaviyo changes. |
| Ads > Launch | Ads > Load ads | Nothing goes live from it. 'Load' is the word Cole already uses. Second candidate: Ads to upload. |
| Ads > All | Ads > By platform | All says nothing. |
| Ads > Meta > Campaigns | Ads > Live now | It is the answer to 'what is live'. Second candidate: Running now. |
| Ads > Tests and Tests > Needs a call | Ads > Ad results > By angle and Ready to judge | 'Needs a call' used the banned meaning of call. |
| Ads > Calls > Drops and sales | Ads that end with a sale (in Suggested changes > Settings) | Clashed with Products > Drops. [calendar-season R11, products] |
| Ads > Trybe | Creative > Creators | Trybe is a vendor name. |
| Make | Creative | Make was unclear to Cole. |
| Make > Pipeline | Creative > Production | Asana, Slack and the client page already say Production. Second candidate: Ad board. |
| Make > Inspiration | Creative > Library > Reference ads | One library. |
| Make > Brand | Brand settings > Brand file | It is year-round brand information, not making. Second candidate: About the brand. |
| Money | Results | It is the brand's results, not Mobius's money. |
| Money > Month and P&L | Results > Month (This month, Plan, Profit, Costs) | Plan and Costs had no menu entry. |
| Money > Store | Results > Sales | Store was unclear. |
| Money > Site and Search | Results > Website | Two thin pages become one. |
| Money > Email | Email and SMS (own rail item) | Tab 6 of Money. Shows 'Attentive' wording inside for Attentive brands. |
| Today > Morning | Home (brand), All brands > Today (agency) | One first page per view. |
| Today > Day check | All brands > Us or everyone | Says what it answers. Second candidate: Market check. No sub tab is called Yesterday. |
| My work | Tasks (top bar) | Work as a place is banned. One list. |
| Calendar > Season and War Room | Calendar > the season's own name (default: Sale now) | 'Live sale' reads like a livestream. The season name setting already exists. |
| Season > Offers and dates | Calendar > Offers | Year-round list. |
| Clients (rail, brand view) | Requests (brand rail). Clients exists only in Agency view. | A client saw a Clients button. |
| Tools > Platform status | Mobius > System health | Tools goes away. Second candidate: Status. |
| Tools > Agency economics | Mobius > Our margin by client | 'Client profit' read as the client's own profit. |
| Tools > Team workload and scorecard | Mobius > Team | One people page. |
| Tools > Guide | Mobius > How we work, and Help in the profile menu | The Guide teaches the October menu. |
| Agency (rail word in the first draft) | Mobius | Three things were named Agency. Second candidate: Our business. |
| Portfolio (first draft) | All brands | Portfolio is a finance word and a creative word. The view strip already says 'all 12 brands'. |
| Snapshot (first draft, four tabs) | No Snapshot tabs. Every first tab opens with one verdict line and up to 6 tiles. | The word said nothing and added four tabs. |
| Shared pages (first draft) | Shared links | They are links. |
| Core flows (first draft) | Must-have flows | Plain words. |
| 'Kept', 'Profit', 'Bottom line' (mixed) | Kept | One word for the bottom line. [money R5] |

---

## 7. Integrations (proposal; facts tagged)

### 7.1 Unused power in what we already hold (from gameplan.json)

| Rank | Integration | What sits unused, and what to do |
|---|---|---|
| 1 | Meta | Start and end times are synced and unused; build writes have no button; the limit read is broken. Do A1 to A8, A15, A18. |
| 2 | Fireflies | 7 meetings with 32 tasks never filed. Do M1, M4, M5, M8. |
| 3 | Klaviyo | Four writes are chat only; subject lines, send times and audiences are fetched and unshown; its own flow split is unused. Do E3, E5, E6, E7, E19. |
| 4 | Stripe | Per-brand read only; three clients not linked. Do O2b first (who has not paid), then O2, P9. |
| 5 | Triple Whale | 188 metrics a day stored, thinly shown; shops not set for VetriPaws, SpeedIn, Dental Fresh. Do R1 to R3, K12, A36, set the shops. |
| 6 | GA4 and Search Console | Funnel data unused in reports; Search Console missing on Grunk and Bonk. Do F1, F3, N2. |
| 7 | Google Calendar | A service account exists; Locus does not read today's meetings. Do M6. |
| 8 | Slack index | Every client channel is stored; Tasks reads internal only. Do T2. |
| 9 | Clarity | Linked on 3 brands; rows unreadable. Do X7, I2, N4. |
| 10 | Google Ads | The negatives write exists; screens stop at campaign. Do A22, then A35. |
| 11 | Discord | Nine routes have no screen. Buttons only if asked (K11). |
| 12 | Back ends with no caller | /api/cohorts, /api/goal-suggest, /api/insights, /api/client-pages, /api/onboard-help, /api/blocks/setup and the others in section 7.3: each gets a screen, stays as back end, or is deleted. |

### 7.2 New integrations, ranked for these brands (from gameplan.json)

| Rank | Integration | Unlocks |
|---|---|---|
| 1 | Mobius Shopify app, working | Real line items, discount end dates, stock, R4, C6. Waiting on Shopify review (submitted 11-15). Decide read_inventory now. |
| 2 | Meta custom audiences and tracking diagnostics | Exclusions without Ads Manager. Two token permissions missing (UNVERIFIED which). |
| 3 | TikTok Ads | Reads and writes already coded, never run. Needs the developer app. |
| 4 | Attentive | Ice & Gold's blank channel. Key from Fela, who runs it herself. |
| 5 | Subscriptions, Merchant Center, Trybe API, Amazon SP-API, reviews and helpdesk | Later, only if asked. None blocks a job the team does weekly. |

Do not build: MMM, session recording, an ad swipe library, a drag-and-drop report builder, Postscript, Whatnot, PostPilot, accounting. [market; history rule 41]

### 7.3 Worker features with no screen: one decision each [code, from the area reports' "Missed" lists]

| Route or feature | Decision |
|---|---|
| `/api/cohorts` | Screen: Customers > Cohorts (R2). Rows UNVERIFIED |
| `/api/goal-suggest` | Screen: a "Suggest" button in Brand settings > Goals and ad rules |
| `/api/insights` | Find its caller. Delete if none |
| `/api/client-pages` | Screen: Shared links (P8) |
| `/api/onboard-help` | Keep as back end for the onboarding form |
| `/api/blocks/setup` | UNVERIFIED what it serves. Find its caller. Delete if none |
| `/api/meta-structure-sync` | Screen: the Refresh button on Live now |
| `/api/ask/access` | Screen: Agency settings > Ask Locus |
| `/api/google/probe`, `/api/google/match` | Keep as back end for the Google card on Integrations |
| `/api/production/archive-stale`, the robot dry run | Keep as back end. Screen only if asked (K5) |
| `/api/calendar/client-preview` | Screen: View as client on Calendar (S12) |
| `/api/standing/style`, `/preview`, `/sample` | Screen: Agency settings > Slack and sending (S21) |
| `/api/leaks/lessons` | Keep as back end |
| `/api/hub/moved` | Find its caller. Delete if none |
| `/api/meetings/add`, `/done`, `/monday` | Keep as back end for the meeting screens (M11) |
| `/api/buyer-list/post`, `/api/buyer-list/ai/run` | Screen: Suggested changes (4.4) |
| `/api/changelog` (Supply) | Keep as back end |
| Supply's AI Buyer (`supply/worker/src/buyer.js`, `/api/ask/*`) | Not Locus. Stays with Supply and Lucky HQ (rule 41) |
| Nine Discord routes | Keep as back end. Buttons only if asked (K11) |
| Three Frame access routes | A clean-up screen before the Frame cut (Phase 7) |
| Task reminders (built, idle) | Switch on, riding on the morning card (M9) |
| `POST /api/agency/rating` (weekly stars) | A Friday line on Cole's morning card (O13) |

### 7.4 Settings that had no screen (S21, C15)

| Setting | New home |
|---|---|
| Per-person prefs (`/api/me/prefs`, nudge.js), start page (S19) | Agency settings > Your profile |
| 5am personal DM switch, `myworkDm`, `myworkDmPeople` | Agency settings > Slack and sending |
| `morningHour`, `calendarPost`, `standingDmStyle` | Agency settings > Slack and sending |
| Slack access list (slackaccess.js) | Mobius > Team > Access |
| `productNames` | Brand settings > About |
| Season name and show or hide | Calendar settings (the gear on Calendar). Must be wired to `seasonOn()`; it does nothing in v4 today [views-nav bug 6] |
| "The season tab" card (in Clients today) | Calendar settings |
| Studio > Connections (OpenAI, Atria, Canva, Higgsfield) | Mobius > System health > Integrations |
| Meta platform goal per brand (history B25) | Brand settings > Goals and ad rules (the optional goal per platform exists; Cole and Ahsan set it with clients) |

---

## 8. Leaving other tools (proposal; facts tagged)

### 8.1 Tool by tool (from gameplan.json)

| Tool | What must exist first | When |
|---|---|---|
| Claude chat and artifact pages | Live now (A1 to A8) ends the launch board and game plans. Shared links (P8) lists client pages. K9 ends the creator page. A14 ends the buying read. Until then they run unchanged and are linked from Suggested changes (A37). | Launch board: January. Buying read: March. |
| Sheets | Send planner (C4), All brands > This month (O1). Season budgets already live in Goals and budget. | February. |
| Asana | Unique card numbers, list view (K1), DM lines (K3), prune moved out of the Asana tick (K6), a per-brand switch. Two copies of every task until then. Asana stays paid through February. | One brand trial the week of Jan 25. Full cut in February. |
| Frame | Review can leave now. Storage needs previews (K7) and footage and upload links (K8). Never delete old Frame projects. | Review: January. Storage: after Phase 7. Frame stays paid until then. |
| Ads Manager | Live now, build buttons each tested once live (A15), audiences (A16), partnership button (A21), dated changes (A17). | Viewing: December. Builds: March. Comments and catalog stay. |
| Google Ads screen | Ad groups and keywords with edits (A35), search term block (A22). Radhesh keeps working in Google Ads until then. | Stay through March. Review after A35. |
| Klaviyo | E1, E5, E6, E7, C4, E10 for reading and scheduling. Designing emails and building flows stay in Klaviyo for good. | Reading and scheduling: February. The editor: never. |
| Trybe app | A Trybe API for samples, DMs and applications (UNVERIFIED that one exists). | Stay. The team still opens it for samples, chat and applications. |
| Triple Whale's own screens | Nothing. It stays the source for attributed numbers (rule 31). | Stay. Open it only to check a number. |
| Shopify admin | The Mobius Shopify app for discount end dates. Theme and page edits stay in Shopify for good. | Stay. Dates check after the app lands. |
| Google Drive | Footage and files in Library (K8). | Later, with Frame storage. |
| ChatGPT, Higgsfield, Canva | Nothing. Cole's rule is ChatGPT, not Studio. | Stay. |
| Mobius Ledger and Lucky Ledger | Nothing. They are the books (rule 41). Locus shows paid, late and next only. | Stay. |
| Slack | T4, P1, P4, E10, P10, M7 so nothing lives only in Slack. The daily check-in stays in Slack. | No cut. |
| Fireflies | Recording stays. The gap is filing on the Locus side (M1, M4, M5). | No cut. |
| Discord | Stays as the creators' home. | No cut. |
| The old Lineup app, the Supply app as a second face, the Q4 Playbook page | Cole confirms nobody uses them. | Retire in Phase 2. |

The biggest open promise was "Asana gone by Dec 1" (history B1). It was never built. Plain statement: there are two copies of every task until the trial, and Asana and Frame stay paid through February.

### 8.2 What a client still needs Slack or email for

| Client job | Where today | Where after | Phase |
|---|---|---|---|
| Ask a question or reply | Slack | Requests (a client can add one and reply). Slack stays for talk | 2 |
| Know something is waiting | Slack ping | Home "Waiting on you", plus one email a day at most (P14) | 2, 3 |
| Send files, photos, footage | Slack, Drive, Frame | Attach to a request (P4); upload link later (K8) | 2, 7 |
| Approve creative | Slack and Frame links | Review link and the approval checklist (P10) | 4 |
| Approve emails | Slack | Requests kind "email" (E10) | 5 |
| Approve a sale's offers, dates, budget | Slack | Plan share page Agree button (P17). Until then Slack | 5 |
| The daily update | Cole, in Slack | Stays in Slack, sent by Cole. Also readable under Reports > Daily | no change |
| Book or move a meeting | Calendly, Slack | Stays outside Locus | no change |
| Invoices | Stripe email | Stays Stripe. Brand settings shows paid, late, next (P9) | 5 |
| Approve Trybe sample requests | The Trybe app | Stays in Trybe (K18 only if asked) | no change |

### 8.3 Notifications: nothing new gets its own Slack post (rule 44)

| Line | Rides on |
|---|---|
| "Assigned to you", "due tomorrow" (K3), task reminders (M9) | The 5am personal DM that exists |
| A job failed twice (O7) | Cole's morning card |
| A dated change was done (A17) | The morning card, next day |
| Rate the week (O13) | Cole's Friday morning card |
| Who has not paid (O2b) | All brands > Today. No post |
| Logins never used (P11) | All clients > Logins. No post |
| Recap, client note, change reason drafts (M7, R6, A10) | Drafts on the page. A person sends |
| Client: "Waiting on you" changed (P14) | One email a day at most, if Cole says yes. Otherwise nothing |

---

## 9. Build phases for a multi-agent build (proposal)

Rules for every phase:
1. One clickable mock with real data, then Cole's yes, then build. (history patterns 2 and 3)
2. **One integrator per phase.** That person or agent alone edits `profit/index.html`: registers pages, bumps every `?v=` number, and merges last. Every package that changes a `profit/*.js` or `*.css` file hands its version bump to the integrator. Without the bump the service worker serves the old file. [code, re-checked: index.html 2281 to 2465, sw.js] Package 1A moves the version numbers into one small file so later phases need the integrator less.
3. **One worker owner per phase** for `account-health/worker/src/worker.js` (10,874 lines: the cron, the Meta sync, the report sender and most routes). A new worker file needs its route mounted there, listed in routes.js, and, if a client may read it, added to CLIENT_RULES in the same merge. Otherwise the route returns 403 for clients. [code, re-checked]
4. The two brandguard.js copies stay byte-identical (they are today: 726 lines each, empty diff). One package owns both per phase.
5. A new page id must reach five places until PAGES drives them: the script list, the `?open=` list (2684), SHOWABLE (5791), the renderer map in show(), and the title, who, period and data lists. After 1A, PAGES is the only place.
6. Worker deploys happen by themselves on every push to main that touches a `*/worker/**` folder. The front end publishes to everyone on every push. [code: deploy-workers.yml, publish-locus.yml] So: worker changes are batched into named merges at a quiet hour (before 7am Central), with the test files run first (`test-clients`, `test-buyerlist`, `test-callscreen`, `test-morningcard`, `test-requests`). No worker merge from Nov 23 to Dec 4.
7. Nothing merges into `buyerlist.js`, `buyer.js`, `metawrite.js`, `standing.js`, the War Room or the creator jobs before Dec 5. The War Room DM runs through Dec 4 [code, re-checked: standing.js STAND_DAYS] and Dartee's sale ends Dec 4. Holiday 2026 campaigns then run to Dec 12 to 17, so merges into those files between Dec 5 and Dec 17 are one at a time, watched through the next buyer list run, and reverted on any change in the calls.
8. After each phase: sign in as a real client, check on a phone, and run the three checks listed for the phase.
9. Every build names what it removes (section 6.2).
10. File names come from the audit reports and my re-check. Each agent confirms them first.

### The phases (from gameplan.json)

### Phase 0: safe this week

When: Nov 23 to Nov 30. Front end and data only. No worker deploy.

| Package | Files | Size |
|---|---|---|
| 0A Mocks: both menus, the header, Live now, client Home, Suggested changes, with a second word for each unclear label | a mock page outside the app | M |
| 0B Client bugs: P2, X5, S18 | profit/index.html (one owner, who also bumps every ?v= number this week) | S |
| 0C Wrong words and numbers: X1, R5, X4, E3, D2, N6, L2 (front copy) | profit/leaks.js, profit/v4.js, profit/v2.js; version bumps handed to 0B's owner | S |
| 0D Data, through Locus settings: C8, I2, M3 (review first on), O11 (Golf Sock paused), X9, X10, A38 decision, K15 by hand, L3 | settings only | S |
| 0E Checks: P12 client sign-in and phone, P16 Reports audit, repro of the four unverified bugs | none | S |

Needs Cole: Typed yes on 0B (clients will see a button go). Yes on each data fix. The 5 blocking questions. A test client login.

### Phase 0W: held fixes

When: Dec 5 to Dec 8. Two worker merges, each before 7am Central, tests run first.

| Package | Files | Size |
|---|---|---|
| 0W-1 account-health batch: C1, C14, E4, X7, P7, O7, X8, X6, X11, L1, O11 | account-health/worker/src/callscreen.js, klaviyo.js, worker.js (one owner), the clarity, social, smoke and asana files | M |
| 0W-2 Sale and creator code: A25, A32, K10, K15, K2b, D1, C9, X3 | account-health/worker/src/buyerlist.js, trybe.js, production.js; profit/buyer.js, profit/season.js | M |
| 0W-3 Goals and margins: O10 Dartee goal, X2 Grunk margin and fixed costs, with the before and after calls listed | settings only | S |

Needs Cole: Yes on M3 if the send-on-approve is to be removed for good. His numbers for X2 and O10. Holiday campaigns still run to Dec 17, so each merge is watched through the next buyer list run and reverted on any change in the calls.

### Phase 1: the menu and the page headers

When: Built Dec 1 to Dec 4 behind a flag. Cole Dec 5. Team Dec 9. Clients Dec 15. Fix pass to Dec 18.

| Package | Files | Size |
|---|---|---|
| 1A PAGES table and the V5 flag: S1, S16, S17, S25 | new profit/pages.js; flag read in profit/index.html by the integrator | L |
| 1B-shell (the integrator, sole owner of index.html): move pageHead to a new file first; S3, S5, S7, S20; the ?open= list, SHOWABLE and the renderer map read PAGES | profit/index.html, new profit/head.js, profit/hq.js (SECTION map, locus:at messages), profit/share.js | L |
| 1B-words (same owner, after the shell): S6, S22 | profit/index.html (TOURS, PAGE_HELP, askPages, GUIDE) | M |
| 1C Header and section bar: S2, S4 | profit/head.js (after 1B moves it), profit/lx.css (line 37), profit/v2.css, profit/lx.js | M |
| 1D Strip sites: every module prints the purpose line; keep the meta.js data-help rewrite | profit/agency.js, brand.js, buyer.js, desk.js, season.js, supply.js, v2.js (index.html 7197 and 7913 belong to 1B) | S |
| 1E Worker words and senders: S9, S23, A33 (merged Dec 5 or later) | account-health googlewrite.js, leaks.js, pulse.js, sitereview.js, smoke.js, trybe.js, buyerlist.js (strings); profit worker hub.js, inspo.js | S |
| 1F Phone More sheet | profit/phone.js, profit/phone.css; test review.html and bump its ?v= numbers | S |
| 1G Client side: P3, S12, the client rules test with a line for the Lucky HQ login | profit/clients.js, both brandguard.js copies (kept byte-identical), test-clients.mjs | S |
| 1H Small homes: A27, A29, A37, E2, C15, I3, M11, D3, N1, G4 | named per item; the integrator registers pages and bumps versions | M |
| 1L Live now, first version, reachable from today's Ads > Meta tab row: A1, A2, A4, A5, A6 | new profit/livenow.js, new account-health/worker/src/livenow.js; route mounted in worker.js and routes.js and added to CLIENT_RULES by the worker owner in the same merge; the 25-ad cap in profit/v2.js is changed by the owner of 1D, the only v2.js owner this phase | M |

Needs Cole: Yes on the mock and the words. Yes on the client hide list. A typed yes before each audience is switched.

### Phase 2: the client, changes made, trust

When: Dec 7 to Dec 18. Then a freeze to Jan 3: fixes only.

| Package | Files | Size |
|---|---|---|
| 2A Client Home and health line: P1, P15 | new profit/home.js, profit/clients.js | M |
| 2B One ad card (owner of v2.js this phase): S13 | profit/v2.js, profit/lx.js | M |
| 2C Changes made: A19, A31, A23 | new profit/changesmade.js, profit/meta.js (change log read) | M |
| 2D Requests and Shared links: P4, P8 | profit/requests.js, new profit/sharedlinks.js | M |
| 2E Live now, more rows: A1b, D4 | profit/livenow.js, account-health/worker/src/livenow.js | M |
| 2F Chips, settings and tidy: S10, S19, S21, N2, N5, C10, C11, C12, O2b | profit/lx.js after 2B; settings blocks through the integrator; profit/desk.js, calendar.js | M |
| 2Z After the holiday campaigns end (Dec 18): A3, A18 | account-health/worker/src/worker.js (syncMetaStructure; one owner) | S |

Needs Cole: Yes on client Home wording. Yes to retire the old apps. The client write list in section 4.6 stays open until Phase 3 and Cole knows it.

### Phase 3: reports, meetings, tasks, Suggested changes, permissions

When: Jan 4 to Jan 22.

| Package | Files | Size |
|---|---|---|
| 3A Permissions and clean-up: S14, S24, S8 | both brandguard.js copies, profit/index.html (integrator), Brand settings section, the three rule texts | M |
| 3B One funnel: F1 to F3 | profit/lx.js; Google and website screens in index.html and v2.js through the integrator; report data in worker.js through the worker owner | M |
| 3C Report rebuild: P6, M2, P13 | reportBodyHTML in profit/index.html (integrator), profit/callscreen.js (front) | M |
| 3D Meetings: M1, M4, M5, M7, M9, M10, M12, P5 | account-health/worker/src/meetings.js, calls.js, account-health/worker/src/callscreen.js (worker side) | M |
| 3E Tasks: T1 to T5, D5 | profit/mywork.js, profit/tasks.js, new profit/tasksview.js | M |
| 3F Suggested changes: A9, A10, A11, A26, A30, A34, A8 | account-health/worker/src/buyerlist.js, profit/buyer.js, standing.js, profit/hq.js | L |
| 3G Live now checks: A7, A24b | profit/livenow.js, account-health/worker/src/livenow.js | M |
| 3H Client email on 'Waiting on you': P14 | account-health/worker/src/requests.js | S |

Needs Cole: Yes line by line on the client write list. Yes on the client email.

### Phase 4: email, calendar, production, Asana trial

When: Jan 25 to Feb 5.

| Package | Files | Size |
|---|---|---|
| 4A Email and SMS pages: E1, E5, E6, E7, E15, E16, E19, E20 | new profit/emailpages.js (renderEmail leaves index.html, klRoll leaves v2.js, through their owners), account-health/worker/src/klaviyo.js | L |
| 4B One calendar: C2 to C5, C13 | profit/calendar.js, profit/season.js, calendar feed | M |
| 4C Production: K1 to K4, K6, A20, P10, G1, G2, G5 | profit/production.js, prodsheet.js, prodwork.js, review-ui.js; test review.html | L |
| 4D Creators and platforms: K9, K13, K14, K17, A22, A36 | profit/trybe.js, account-health/worker/src/trybe.js, Google rows through the v2.js owner | M |
| 4E Asana trial: per-brand switch, one brand off the mirror | account-health asana files, Agency settings | M |

Needs Cole: Which brand trials the Asana cut. The approval checklist items. One live test of each email write.

### Phase 5: Mobius pages, customers, Ask

When: February.

| Package | Files | Size |
|---|---|---|
| 5A All brands and Clients: O1, O3, O6, O12 | new files plus one worker file each | M |
| 5B Billing: O2, O9, P9, P17 | new files; Stripe read | M |
| 5C Team: O4, O5, O13 | profit/agency.js, roster worker file | M |
| 5D Customers and Sales: R1 to R3, R6, K12, N3, N4 | new profit files; /api/customers | M |
| 5E Email depth: E8 to E12, E17 | profit/emailpages.js, klaviyo.js | M |
| 5F How we work and Ask Locus: O8, S15 | new files; strategist.js | M |
| 5G Meetings depth and small cards: M6, M8, K16, I1, I5, G3 | meetings.js, integrations files | M |

Needs Cole: Cole's cost and each person's percent split for O4. Yes on what the client sees of billing.

### Phase 6: leave Ads Manager and the Google Ads screen

When: Late February to March.

| Package | Files | Size |
|---|---|---|
| 6A Build buttons with one live test each: A15, A16, A21 | metawrite.js, launch.js, livenow.js | M |
| 6B The buying read inside Locus: A12, A13, A14, A28 | buyerai.js, buyerlist.js, buyer.js | L |
| 6C Google depth: A35 | account-health google.js, googlewrite.js; front through the v2.js owner | M |
| 6D Previews and pixel card: K7, I4 | Stream files, integrations files | M |

Needs Cole: Yes before each first live write.

### Phase 7: after the Shopify app lands

When: No date. Depends on Shopify review.

| Package | Files | Size |
|---|---|---|
| A17 dated changes, C6 date drift, C7 season settings, R4, K8, full Asana cut, Frame storage cut | named when scoped | L |

Needs Cole: read_inventory decision now.

### Later, only if asked

When: Not planned.

| Package | Files | Size |
|---|---|---|
| S11, A24, E13, E14, E18, K5, K11, K18, P11, D6, O14, Google and TikTok suggested changes, new integrations ranked 5 | none | L |

Needs Cole: Cole asks for it.

### Notes on the packages

**Phase 0.** The first draft called this "invisible". It is not: 0B hides a button clients see, so it needs Cole's typed yes. The first draft also put worker fixes and goal changes in this week. Both moved: every worker fix waits for Dec 5 (the same worker runs the Meta sync, the War Room check-ins and the buyer list), and the Dartee goal and Grunk margin wait for Dec 5 because they flip today's cut and scale verdicts and the profit numbers clients see mid-sale. Time-critical items that need no deploy are in 0D: the wrong offers on the calendar, the Dec 1 ad lock decision, and Patrick's creator move, which drops off the list on Dec 5.

**Phase 1.**
- The flag (S16) is the first build item. The only pattern in the code is V4 (localStorage, two NAV objects, two rail blocks at index.html 2322 to 2344). V5 is keyed to the signed-in email, both menus stay alive, and a test proves the old menu is untouched with the flag off.
- 1B is two packages by one owner (shell, then words). Together they are L: the shell plus four rewrites (tours, help, search list, Guide).
- `pageHead` is in index.html (3808), not lx.js. Step one of 1B moves it to its own file so 1C can work in parallel.
- S8 (deleting the old menu) is not in Phase 1. It runs one week after clients are switched.
- Worker word changes (1E) merge on Dec 5 or later.
- Cole is switched on Dec 5, not Dec 2, so War Room DM links never pass through new redirects on a live sale day.
- 1L (Live now) does not move the menu: it is a new page reached from today's Ads > Meta tab row. Its worker file merges on Dec 5.

**Phase 2.** No change to the Meta sync and no client permission change while Holiday campaigns run. A3 and A18 wait for Dec 18. S14 waits for Phase 3. 2B owns v2.js for the whole phase (the one ad card); the 25-ad cap already shipped with 1L.

**Phase 3.**
- Reports are frozen snapshots. `reportBodyHTML` (index.html:9357) draws both the team page and the client archive from stored data. The new layout is switched by a version field in the stored data, and three old reports per brand are opened as a test.
- There are two callscreen.js files. 3C owns `profit/callscreen.js`. 3D owns `account-health/worker/src/callscreen.js`.
- There is no `profit/google.js`. Google screens live in index.html and v2.js.
- 3F must keep or re-map the element ids hq.js hides.

**Phase 4.** The email page is `renderEmail` inside index.html (7257) and the roll-up is in v2.js (2589). Moving them out is work for the integrator and the v2.js owner, then 4A owns the new file. The Asana trial brand is Cole's pick; a brand with few open cards is the safe one.

### Three checks per phase: how we know it worked

| Phase | Checks |
|---|---|
| 0 | A client login shows no Clients button. The Lucky calendar shows the free wedge offer. Someone has signed in as a client on a phone and written down what they saw |
| 1 | Cole finds what is live for one brand in under 10 seconds on a phone. Every Slack link from the last 14 days opens the right page. The team asks "where is X" fewer than 5 times in the first week |
| 2 | A client signs in and finds "Waiting on you" without help. Every public link is on Shared links. Cole can say who has not paid without opening Stripe |
| 3 | The 7 waiting meetings are filed. The team's tasks are in one list. A Yes on a suggested change shows on the client's Changes made with a reason a person wrote |
| 4 | The month's sends are planned in Locus, not a Sheet. The trial brand's team opens Asana zero times in a week. A client approves an ad without a Slack message |
| 5 | Cole sees who is at risk and why on one screen. Margin by client uses real splits, not 160 hours. A new teammate's access is one list |
| 6 | A campaign is built and switched on without Ads Manager. The weekly buying read runs in Locus |

### The freeze

History counted 9 restructures in 10 weeks. This is attempt 10 and it is the last for a while. From the day clients are switched (Dec 15) the menu words and the tab list are frozen until April 1. Requests to move or rename a page go on one list and are reviewed once, in April. Dec 19 to Jan 3 is fixes only: nothing new ships.

---

## 10. Open questions for Cole (from gameplan.json)

Five block Phase 1. Each is a Yes or No tap in the mock. The rest wait until the phase that needs them.

| Question | My pick |
|---|---|
| BLOCKING 1. The word for Ads > Calls is Suggested changes, with Changes made as its twin? | Yes. Fallback: Moves. |
| BLOCKING 2. Tasks becomes the one list in the top bar and replaces My work? | Yes. |
| BLOCKING 3. Clients stop seeing: Suggested changes, Load ads, the full change log, Ready to judge, the Us or everyone page, the Platform status page, the Guide, Calculators, the Research and Voice working notes? Lucky HQ keeps what it has. | Yes. Each narrows the 10-10 'everything for its own brand' rule, so it needs Cole's word. |
| BLOCKING 4. Dates: Cole on Dec 5, team on Dec 9, clients on Dec 15, then the menu words freeze until April? | Yes. |
| BLOCKING 5. Make a test client login this week so someone can see the client view and the phone? | Yes. |
| Later 6. May a client pause ads, change budgets, load an ad, add Google negatives, save the brand file, switch Social on, delete the Clarity link, change goals, edit change reasons, edit the creator brief, cancel or schedule a Klaviyo campaign, change buyer list state? All are open today. | No by default. Yes per brand with 'This client runs their own ads' (Fela) or 'their own email'. Decide line by line in Phase 3. |
| Later 7. AI ads out of the menu, reachable only from a card behind a per-ad plan? | Yes. |
| Later 8. Does a client keep Leaks? | Yes, after it stops double counting and each row is a fixed template, not machine text. |
| Later 9. Ask Locus and Saved charts for clients? | No. Team only. Rule 38: no model writes a line a client reads. |
| Later 10. Social out of the menu, and disconnect Lucky's four accounts? | Yes to both. Keep the data. |
| Later 11. Lucky's Factory orders and New designs: Locus or Lucky HQ? | Lucky HQ. Stock stays in Locus because the ads use it. |
| Later 12. Asana: one brand trial the week of Jan 25, full cut in February? | Yes. Two copies of every task until then. |
| Later 13. Mark Synergy 'onboarding' and The Golf Sock paused so both stop raising alarms? | Yes. |
| Later 14. Approving a meeting stops sending the weekly report by itself (reverses the 10-19 decision)? | Yes. This week switch 'review first' on for every brand instead. |
| Later 15. One email to a client when 'Waiting on you' changes? | Yes, one a day at most. |
| Later 16. Shopify app scope read_inventory? | Add it now, before review lands. |
| Later 17. Is Mobius itself a brand in Locus (its own content, lead ads, case studies)? | Not now. Revisit in April. |
| Later 18. May a client act from the nudge badge (Do, Not now)? | No. The badge is team only until question 6 is answered. |
| Later 19. Remove Dashboards, Calculators, the Team scorecard page and the old apps as listed under Removed? | Yes. |

---

## Not verified

- How any page looks in a browser, on a phone, or under a real client login.
- The Reports area. There is no audit file for it. P16 runs that audit before Phase 3 is scoped.
- Synergy's two brands and SpeedIn in the Ads and Creative audits.
- Four bugs the first draft handed to agents, which I could not find in code. Each needs a repro first:
  - The Asana "?100" bug. asana-brand.js:151 builds `limit=100` with a computed separator; there is no literal "?100".
  - The text "Kept $-442". No "Kept $" string in morning.js, morningcard.js, v4.js or hub.js.
  - `[object Object]` in card.ad_ids. buyerlist.js:475 maps ad ids through String, which would do it if an id were an object; no case seen.
  - "Done, sent it" returning 403. `/api/requests/reply` and `/decide` are on the client allowlist (brandguard.js 248 to 251).
- That the all-brand email board opens by adding `email` to VIEW_BOTH (E2).
- Old menu words in workers under other wordings than the ones grepped (S9).
- Whether site review links are live.
- WelLTV's Portfolio page, its Email and SMS pages and its client view.
- Which Meta token scopes are granted; whether any Meta build write works live.
- Klaviyo API coverage for forms, list growth by source, by-inbox and A/B reads.
- Whether `/api/cohorts` has rows; whether the Cloudflare Stream secrets are set.
- Which brands sell subscriptions; whether Trybe has an API.
- The tab and section counts in section 4 are my count of the tables.
- The names and jobs in 4.8.

What I re-checked in code for this revision: index.html lines 2360, 2402 to 2411, 2684, 3236, 3808 to 3836, 5800 to 5828, 7197, 7913; every `ph-sub` strip site; hq.js 17 and 76; both brandguard.js copies; account-health callscreen.js:298; meetings.js 415 to 426; klRoll in v2.js; attentiveView in klaviyo.js; worker.js size and line 9918; standing.js STAND_DAYS; share.js:36; the two workflow files. I did not call Locus.

---

## Changed after review

**Menu, cut and renamed**
- Brand menu cut from 32 tabs to 24 (client 28 to 22). Agency from 25 to 22. No Snapshot tabs. Ads lost Snapshot and Ad account health. Email and SMS went from 4 tabs to 3. Results merged Month, Plan, Profit and Costs. Reports merged Daily into Reports.
- "Meetings and requests" is now "Requests". No Meetings or Tasks tab on the brand rail: one Start button on Home, one Tasks list in the top bar, the recap on client Home.
- Products rail removed. Stock is a section of Sales for Lucky. Factory orders and New designs are team only pending Cole.
- AI ads and Dashboards moved out of the menu. A "Removed" list was added (6.2).
- New words: All brands (was Portfolio), Mobius (was Agency), Us or everyone (was Market check, and no "Yesterday" sub tab), Our margin by client (was Client profit), Shared links, Must-have flows, the season's own name (was Live sale), Kept. Every doubtful word has a second choice for the mock (4.3).
- "By platform" purpose line now says sales are Triple Whale. Search terms is no longer three levels down.
- Section 3 now answers Make, Money, Store, Site and the one-word tabs in plain words.

**Homes added** (section 4.4 to 4.8, 7.3, 7.4)
- Creators old-to-new map, the Setup gear, and where Rules goes.
- The Calls settings and buttons, with "Drops and sales" renamed "Ads that end with a sale".
- Season inner tabs, top bar items, every meeting kind, the Tasks Calendar view (dropped), email changes, the Attentive rule per tab.
- All 15 kinds of public link, each keep, index or retire.
- 22 worker features and 9 settings that had no screen, one decision each.
- Agency Ads > By platform for the built all-brands paid mix; the deleted all-brand branches are named.
- Amazon as a report-only row; a start page per person; Prospects; an Access list.

**Facts corrected**
- Phone bar today is Today, Ads, Ask, Clients, Money, More. The fault is the More sheet.
- Lucky HQ is a client-type login with buyer, launch and decide rights. It keeps them.
- What a client loses is nine things, not two. Meetings was never going to be "already team only".
- Purpose lines: 24 missing by code count.
- `channels` in Agency view no longer maps to Live now.
- "Did we audit every view" now reads 15 of 16 areas, not on screen.
- "Live now" says "as of the last read", shows the read time by the title, judges the ad set and not the ad, and covers more than Meta.

**Build plan corrected**
- One integrator per phase for index.html and version bumps. One owner for worker.js. A V5 flag is a named build item.
- PAGES has the full field list. The three id lists are merged into it.
- File lists fixed for 1C, 1D, 0E (v2.js), C1 (worker only), 3A (no profit/google.js), 3B and 3C (two callscreen.js files), 4A, S9.
- Sizes raised: S1 and S3 to L, S2 to M, O11 to M, 1B split in two.
- S8 moved out of Phase 1. S7 moved into the shell package. S13 given to the v2.js owner.
- Deep link extras, share.js, review.html and old sent reports added to the tests.
- X5 and the client Clients-button fix described correctly (more than one line each).
- M1 is a "File all" button, not auto-filing. M3 needs Cole's yes; this week's form is a data switch.
- O11 reuses the status that exists.

**Dates corrected**
- Phase 0 is front end and data only. No worker deploy until Dec 5. Goal and margin changes moved to Dec 5.
- "After Nov 30" became "after Dec 4" everywhere. Cole's switch moved from Dec 2 to Dec 5. Clients Dec 15.
- Meta sync and permission changes moved out of the Holiday campaign window.
- Dec 19 to Jan 3 is a stated freeze. Menu words freeze until April.
- Live now ships first, before the menu.
- Asana trial moved to the week of Jan 25, stated plainly with what stays paid.
- Backlog items that had no package now have one: A7 (3G), K2 late (0W-2), O10 (0W-3), A25 and K10 (0W-2).

**Added because they were dropped without a reason**: the items now numbered A26 to A38, C8 to C15, E15 to E20, N1 to N6, P14 to P17, M8 to M12, T5, D1 to D6, K13 to K18, G1 to G5, L1 to L3, O12 to O14, X11, I1 to I5, S16 to S25. Each is either in a phase or marked "later, only if asked" with the reason.

**Added for the plan itself**: a cut line (the 12 things Cole will notice, and a "not doing" list), a table of what a client still needs Slack for, a notification table with no new Slack posts, three checks per phase, a freeze, and the 16 questions cut to 5 blocking ones.

**Critic points I did not take as written**
- "Cut the brand menu to about 20": it is 24. Going lower means folding Leaks into Home or By platform into Live now, which makes those pages too long. Offered as a choice in the mock.
- "Move a first client health version and 'who has not paid' to Phase 2": done, but as one sentence and one line, not pages.
- "Hold Phase 0F unless a job is failing a client": taken further. No worker deploy at all this week.
