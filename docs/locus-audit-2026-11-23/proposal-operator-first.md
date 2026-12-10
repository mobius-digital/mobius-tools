# Locus structure proposal: operator first

Date: 2026-11-23. Read-only design work. Nothing in the repo, Locus, Meta, Klaviyo or Slack was changed.

Lens: start from the team's day. Each person opens Locus and does the whole job there. The menu follows the jobs.

How to read the tags:
- **(code)** = the audit reports confirmed it in the code.
- **(live)** = the audit reports confirmed it from live Locus data on 2026-11-23.
- **(UNVERIFIED)** = not confirmed by anyone. Check before building.
- Sizes: **S** = under a day. **M** = a few days. **L** = a week or more.

What I read: history.md, views-nav.md (truth table, views, recommendations, Missed), welltv.md and market.md (conventions and recommendations), and the design, recommendation, Verification and Missed parts of the other twelve reports, plus the digest for all of them. I did not re-open the code or call Locus myself. Every code and live fact below is taken from those reports. The reports-client report was never saved to disk; its findings come from the digest only.

Rules this proposal obeys (history.md section A): no place is called Work, Marketing, Accounts, Buyer list or Today's calls. The word "call" is not used for any place or row; a meeting is a "meeting". Pop-ups, not side drawers, not new pages. Pictures first, table behind a click. One comparison (last week). Triple Whale for every attributed number. A client gets every page for its own brand by default and nothing from another client. Locus suggests, a person decides. No model writes a line a client reads without a person's OK. Every build names what it removes. Nothing moves on the team before Dec 1. Each page is mocked with real data and gets Cole's yes before it is built.

---

## 0. The team's day (why the menu looks the way it does)

| Person | Daily | Weekly | Monthly | Pages in the new menu |
|---|---|---|---|---|
| **Owner (Cole)** | 5:00 open Home (all brands): who needs someone, what waits on me. Send client daily updates. | Monday: team meeting, client meetings, read meeting notes. Friday: client list, team. | Retainers paid or late, client profit, contracts, capacity. | Home, To do, Clients (All clients, Meetings, Reports, Requests), Agency (Money, Client profit, Team) |
| **Media buyer (Cole today; Radhesh on Google; Fela on her own brand)** | 5:30 Ads > Moves: Yes or No per row, all brands. Ads > Live now: what is on, what starts or ends. Sale page in season. | Monday: the weekly buying read, inside Moves. Thursday: Ads > Load ads. Rechecks land as dated rows. | Goals per brand, account health, audiences. | Ads (Moves, Live now, Load ads, Channels, Meta, Google, What changed), Calendar > Sale |
| **Strategist (Ahsan, Noma)** | To do (mine). Creative > Ad board: briefs, reviews. Requests waiting on us. | Plan the week on Calendar > This week. Kick off briefs. Read Creative > Angles and the creative note from the buying read. Prepare the client meeting. | Angles and tests review, creators review, brand file. | To do, Creative (Ad board, Angles, Creators, Reference ads, AI ads), Calendar, Meetings and requests |
| **Editor and designer (Ravo, William)** | To do (mine): cards assigned, due, notes to fix. Upload a version on the card. | Nothing else. | Nothing else. | To do, Creative > Ad board (Making view), Creative > Files |
| **Account lead (Cole today, a hire later)** | Requests: what clients owe us, what we owe them. Reports to send. | Run each client meeting from the brand's Home. Send the recap. Check the client's Home with "View as client". | Client health, renewals, onboarding. | Clients (All clients, Meetings, Requests, Reports, Setting up), brand Home, Meetings and requests |
| **Email and SMS (whoever owns it per brand)** | Email and SMS > Overview: needs a look, next 7 days. | Sends this week across brands, approvals, flows check. | Deliverability, list growth, flows audit. | Email and SMS (all tabs), Calendar |
| **Client** | Home: how we are doing, what you did, what you need from me. | Reports, Meetings and requests, Ads > Live now and What changed, Creative > Ad board (approve). | Results, Calendar. | The brand menu minus the team pages |

Four real daily jobs: approve and buy, plan and brief, make, read and approve. Nobody needs 44 tabs (history.md).

---

## 1. The left menu

Three menus, one page list. Agency view is about all brands and the agency itself. Brand view is one brand. A client login is the brand view minus the pages marked **T**.

Rule: a word means the same thing in both views. "Ads" is ads in both. "Clients" exists only in Agency view. "Agency" exists only in Agency view. "Meetings and requests" exists only under a brand.

Top bar, every team view: brand picker (first choice "Agency view"), **To do (n)** button, search, **Ask Locus**, "today so far" chip. A coloured strip under the top bar says "Agency view: all 12 brands" or the brand name, so the view is never a guess (views-nav 5.4).

### 1A. Agency view (team only, all brands)

Rail: Home, Results, Ads, Email and SMS, Creative, Calendar, Clients, Agency. Foot: Status, Agency settings. That is 8 rail items against 10 today.

| Rail | Sub tab | Purpose line shown under the title | Comes from today |
|---|---|---|---|
| **Home** | Brands | Which brands need someone today, and why. | Today > Morning agency board (v4.js), plus the hidden Command Center (command.js: AI read, new clients in setup, alerts fired), plus the Slack morning card lanes (Media buying, Creative, Client) |
| | Market check | Was yesterday a bad day on Meta for everyone, or just us? | Today > Day check (id `yesterday`) with "Right now" and Alerts folded in as Right now / Yesterday / Last 30 days |
| **To do** (top bar button, not a rail item) | Mine / Everyone / By person | Everything owed, with who owns it and when it is due. | My work (mywork.js) + Clients > Tasks (tasks.js) + Tools > Team workload (agency.js) + "You need to do" setup card (todo.js) + leak "Make it a task" |
| **Results** | Month / Profit / Customers / Sales (one page, one switch) | Which brand made money this month, one row per brand. | Money > Month agency board + the four built, unreachable all-brand boards (P&L, Customers, Store, Costs) (code) |
| **Ads** | Moves | Suggested changes to the ad accounts. Yes or No on each. | Ads > Calls (id `buyer`), all brands |
| | Live now | What is switched on in every ad account right now. | New. One row per brand. Built on `meta_campaigns`, `meta_adsets`, `/api/meta/live`, `/api/season-meta` (code) |
| | Load ads | Finished ads waiting to go into Meta. They load paused. | Ads > Launch (id `launch`) |
| | Channels | Spend and sales by channel, one row per brand. | The built all-brand versions of All, Meta, Google (v2.js:1606, meta.js:1199), unreachable today |
| | What changed | Every change to an ad account, who made it, with undo. | The built all-brand change log, unreachable today |
| **Email and SMS** | All brands | Is email doing its job on each brand? | The built 16-column board, unreachable today (one-word fix: `email` into VIEW_BOTH), cut to 8 columns |
| | Sends this week | Every send scheduled, drafted or waiting on approval, all brands. | New strip. Klaviyo upcoming drafts already fetched; planned sends `calplan:<brand>` |
| **Creative** | Ad board | Every ad being made, and what is stuck. | Make > Pipeline (id `production`), all brands, with a "Needs someone" strip on top |
| | Creators | Creator videos in, approved, live and sold, per brand. | Ads > Trybe agency view (trybe.js paintAll): scorecard first, routine in help |
| **Calendar** | All brands | What every brand has going live in the next 13 weeks. | Calendar 13-week lanes |
| | This week | What goes live this week and what has to be ready. | New split of Calendar (going live + due + warnings) |
| | Sale (shown in season only, named after the season: "Black Friday") | Every brand's sale right now: goal, pace, raise or hold. | Calendar > Season: War Room, The plan, Offers and dates (ids `warlive`, `warplan`, `season`) |
| **Clients** | All clients | Every client: results, retainer, open asks, last contact. | New. Replaces Agency settings > Clients as the list. Inputs exist: Stripe, `p_contract`, goals, `/api/clients`, requests |
| | Meetings | Today's meetings, notes to review, and the record. | Clients > Meetings (id `calls`): split into Today / To review / Past |
| | Requests | What clients owe us and what we owe them. | Clients > Requests (requests.js), all brands |
| | Reports | Daily updates and reports waiting to be sent. | Reports > Daily and Weekly and monthly, agency versions (ids `brief`, `reports`), as one "To send" list |
| | Setting up | New clients and what is left before they go live. | New client modal (newclient.js) + Morning "You need to do" + Command Center "Setting up" |
| **Agency** | Money | Retainers billed, paid, late and coming up. | New. Stripe read exists per brand (`readBilling`), buried in Brand settings > About |
| | Client profit | What each client pays us and what we keep. | Tools > Agency economics (id `economics`), after the hours and cost fixes |
| | Team | Who is on the team, what they own, how full they are. | Tools > Team scorecard + Agency settings > Team and access + "Set people's costs" modal + hard-coded rosters |
| | How we work | The written steps for every job we repeat. | Tools > Guide "How we work" (sop.js) + Strategist knowledge files + Claude skill playbooks |
| | Prospects (later) | Who might sign, and the next step with each. | New. Calendly bookings exist |
| **Status** (foot) | Is anything down / Connections / Jobs | Is a platform down, a connection unplugged, or a job failing? | Tools > Platform status (id `pulse`) + Agency settings > Integrations + Data and jobs |
| **Agency settings** (foot) | Clients and logins, Slack and sending, Ask Locus, Shared links, Your profile | (settings page, no purpose line needed beyond the section name) | Agency settings, minus what moved to Agency > Team and Status |

Nothing in this menu is a one-brand page. Clicking a brand row anywhere opens that brand and the strip changes. No more silent view flips: search results for one-brand pages say "opens Dartee" (views-nav Missed 7).

### 1B. Brand view (team with one brand picked; client login = this minus T)

Rail: Home, Results, Ads, Email and SMS, Creative, Products, Calendar, Reports, Meetings and requests. Foot: Status, Brand settings. 9 rail items against 10 today. First-level tabs: 41 against 44 today. Email and SMS went from 1 long page to 6 short ones; outside that group the count drops from 43 to 35.

**T** = team only, hidden on a client login. No page carries a "team only" badge (history rule: separate by menu, not by labels on pages).

| Rail | Sub tab | Purpose line | Comes from today | T |
|---|---|---|---|---|
| **Home** | Today | Team: What this brand needs today. Client: How we are doing and what we need from you. | Today > Morning (v4.js) rebuilt by role. Team block = Slack morning card lanes + Live now strip + What changed yesterday + tracking and outage banner. Client block = see 5.5. One button on top: **Start the client meeting** (T) | |
| | Leaks | Places this brand is losing money, biggest first. | Today > Leaks. Stop summing (code + live: $73K on a $55K brand). Sub filter Ads / Search terms / Site / Email / Lessons | Cole decides if clients keep it |
| **Results** | Month | This month against the plan: sales, ad spend, what was kept. | Money > Month + Plan (id `plan`, no tab today) as sub views This month / Plan / History | |
| | Profit | What the store kept after ads, product cost and fees. | Money > P&L (id `profit`) | |
| | Customers | Is a new customer worth what we pay to get one? | Money > Customers, split: Worth it / Over time / By month / What they buy | |
| | Sales | What sold, to new and returning buyers, day by day. | Money > Store (id `store`; the page title already says Sales) | |
| | Website | Where visitors drop off between landing and buying. | Money > Site (id `website`) + Money > Search as a section. Sub views Funnel / Traffic / Pages / Behaviour / Search | |
| | Calculators | Try a price, budget or goal and see what it does to profit. | Tools > Calculators (id `calc`; its title says "Scenarios" today, pick Calculators) | |
| **Ads** | Moves | Suggested changes to this ad account. Yes or No on each. | Ads > Calls (id `buyer`). Sub views To decide / Watching / Done today / Rechecks. Test verdicts ("Ready to judge") show here as rows | T |
| | Live now | What is switched on in the ad account right now. | New (section 5.1). Replaces Meta > Campaigns as the default look and Meta "Top campaigns" | |
| | Load ads | Finished ads waiting to go into Meta. They load paused. | Ads > Launch (id `launch`). Sub views Ready / Scheduled / Loaded. Keep the id: Lucky HQ frames it | T |
| | Channels | Spend and sales by channel for the picked dates. | Ads > All (id `channels`), minus the 3 tiles and chart that repeat Home | |
| | Meta | Overview / Campaigns / Creative / Trends / Audiences | Meta Overview; Campaigns (id `campaigns`); Meta > Ads renamed Creative (id `adcreative`); Trends = Meta Today + Averages (id `mtoday`) renamed Pacing inside it; Audiences is new | |
| | Google | Overview / Campaigns / Ads / Search terms | Ads > Google as is. Same order as Meta | |
| | TikTok | (only where connected) | Ads > TikTok. Hidden everywhere until the app is approved (live: not connected) | |
| | What changed | Changes to the ad accounts. Ours first, with the reason. | Ads > Updates (id `adupdates`) + Meta > Changes (id `changes`) + Google > Changes (id `gchanges`). One page, filter: With a reason (the client's view) / Everything / By platform | |
| **Email and SMS** | Overview | Is email doing its job, and what needs a look? | Money > Email (id `email`), top cards | |
| | Campaigns | What we sent and what is going out next. | Email page cards: drafts and scheduled first, then sent, subject lines, send times | |
| | Flows | Which automations are on, and are they earning? | Email page flows card + the three core-flow detectors merged into one, by trigger type | |
| | List and forms | Is the list growing, and where from? | Email page lists and segments card + new forms read | |
| | Deliverability | Are we landing in the inbox? | Email page rate lines + new by-inbox read | |
| | What changed | What we changed in email and why. | Change Log filtered to email | |
| **Creative** | Ad board | Every ad for this brand, from idea to live. | Make > Pipeline (id `production`). Views Making / Launching / Running, plus a list view. Client sees its "Needs you + Coming up" version | |
| | Angles | Every angle we tested and what we learned. | Ads > Tests "Every test" (id `angles`). "Needs a call" becomes the filter "Ready to judge" | |
| | Creators | Creator videos: to review, to launch, live, and who made them. | Ads > Trybe (id `trybe`) + Briefs (id `amb`). Four groups: Today / Videos / People / Community. Client sees Videos (live), People, the brief read-only | |
| | AI ads | Make ad pictures and copy with AI, on the brand's real products. | Make > Studio (ids `studio`, `copy`). Switch renamed Pictures / Copy | T |
| | Files | Photos, footage and finished ads for this brand. | Make > Library (id `library`) + card files + Drive + Frame links under one search | |
| | Reference ads | Other brands' ads we saved to learn from. | Make > Inspiration (id `inspo`) | T |
| **Products** | Best sellers | What sells, and what the ads are pushing. | New lean page: Sales "What goes in the cart" + `/api/hub/stockads` + `/api/studio/products` | |
| | Stock risk (only with a stock feed) | Which advertised products will run out. | Products > Stock (supply.js) as a column and a filter | |
| | New and coming | Products launching, with the date. | New. Feeds the Calendar | |
| | Factory orders, New designs (Lucky only, behind the per-brand switch) | What is on order and what is being designed. | Products > Buying, Drops. Or move to Lucky HQ (Cole decides) | |
| **Calendar** | Calendar | Everything customers will see, and when. | Calendar (id `calendar`), the grid only | |
| | This week | What goes live this week and what has to be ready. | Calendar "Coming up" + countdown + Season To-do and Week by week merged | |
| | Sale (in season, named after the season) | The sale right now: goal, pace, offers. | Season: Live sale (War Room), Goals and budget (The plan), Offers | |
| **Reports** | Daily update | Yesterday in one short read. | Reports > Daily (id `brief`). Send and edit stay hidden for clients | |
| | Weekly and monthly | The week and the month, as sent. | Reports > Weekly and monthly (id `reports`), rebuilt (section 5.4) | |
| | Dashboards | Any chart you want, built by asking. | Reports > Dashboards (id `dash`) | |
| | Shared pages | Every link we shared for this brand, with views. | New index: r.html client pages, s.html snapshots, the season link, the Your ads link, plan links | |
| **Meetings and requests** | Meetings | Next meeting, what we agreed last time, and the record. | Clients > Meetings filtered to the brand + Client meeting screen (id `ccall`, opened by the Start button). Client sees the client-safe version (5.5) | |
| | Requests | What we need from you, and what you asked us for. | Clients > Requests and Reports > Requests (one page, one home) | |
| | Decisions | What we agreed, with the date. | New log from meeting notes | |
| **Status** (foot) | | Is a platform down or a connection unplugged for this brand? | Tools > Platform status + Brand settings > Integrations summary. The "Locus itself" check is hidden for clients | |
| **Brand settings** (foot) | About, Brand file, Goals and ad rules, Integrations, Slack and sending (T), Stock (where on), Numbers check, Agreement and billing, Who can sign in | | Brand settings sections. Brand file = Make > Brand (ids `answers`, `research`, `voice`). Numbers check = Data health + Costs. Agreement and billing is new for clients | Research drafts and the call sheet T |

What the client login loses against the team's brand view: Ads > Moves, Ads > Load ads, Creative > AI ads, Creative > Reference ads, the Start meeting button, Slack and sending, research drafts. Everything else is the same page with client wording and no write buttons unless Cole opts a brand in (section 8).

Client rail on a phone: Home, Results, Ads, Requests (badge), More. Team rail on a phone: Home, Ads, Ask, To do, More. This replaces the stale Home, Ads, Ask, Clients, Store bar (code).

The fourth view, Locus inside Lucky HQ (hq.js), keeps working because the seven page ids it frames do not change: `calendar`, `buyer`, `launch`, `campaigns`, `adcreative`, `changes`, `adupdates`. Only labels change.

### 1C. Where every page of today goes (nothing lost, nothing doubled)

| Today | Goes to |
|---|---|
| Today > Morning | Home > Brands (agency), Home > Today (brand) |
| Today > Leaks | Home > Leaks (brand). Agency view gets a count per brand on Home > Brands |
| Today > Day check | Home > Market check (agency only). A brand's Home shows one line when the market was off |
| My work | To do > Mine (top bar) |
| Money > Month, P&L, Customers, Store, Site, Search | Results > Month, Profit, Customers, Sales, Website (Search inside Website) |
| Money > Email | Email and SMS (own rail item) |
| Ads > Calls | Ads > Moves |
| Ads > Updates, Meta > Changes, Google > Changes | Ads > What changed |
| Ads > Launch | Ads > Load ads |
| Ads > All | Ads > Channels |
| Ads > Meta (Overview, Campaigns, Ads, Changes, Today) | Ads > Live now; Ads > Meta (Overview, Campaigns, Creative, Trends, Audiences) |
| Ads > Trybe, Briefs | Creative > Creators |
| Ads > Tests | Creative > Angles; verdict rows in Ads > Moves |
| Products > Stock, Buying, Drops | Products > Stock risk; Factory orders and New designs for Lucky only |
| Make > Pipeline, Studio, Library, Inspiration | Creative > Ad board, AI ads, Files, Reference ads |
| Make > Social | Removed (section 3) |
| Make > Brand | Brand settings > Brand file |
| Calendar > Calendar, Season | Calendar > Calendar, This week, Sale |
| Reports > Daily, Weekly and monthly, Dashboards, Requests | Reports > Daily update, Weekly and monthly, Dashboards; Requests moves to Meetings and requests |
| Clients > Meetings, Tasks, Requests, Client meeting | Clients > Meetings and Requests (agency); Meetings and requests (brand); Tasks to To do; Client meeting becomes the Start button |
| Tools > Calculators | Results > Calculators |
| Tools > Platform status | Status |
| Tools > Guide | Agency > How we work, plus a tour on each page ("..." menu) |
| Tools > Agency economics, Team workload, Team scorecard | Agency > Client profit; To do > By person; Agency > Team |
| Settings > Data health, Costs | Brand settings > Numbers check |

---

## 2. Renames

One name per page. The menu label, the page title, the crumb, the search entry and the Slack link text are the same word, read from one `PAGES` table (views-nav rec 7).

| Old | New | Why |
|---|---|---|
| Ads > **Calls** | **Moves** (page title "Today's moves") | "Calls" reads as a meeting and the code uses `calls` for Meetings (code). "Moves" is the word Cole already approved on 11-10; the title in the code already says "Today's moves". This finishes a half-done rename instead of starting a tenth one. Rows are "suggested moves". Buttons are Yes / No / Later. If Cole dislikes Moves in the mock, second choice is "To decide". Not "Changes" (that is the log) and not "Today's calls" (banned) |
| "Call" in Tests, Home, nudge, Slack ("Needs a call", "Open calls", "Call it", "From the Buyer list", "Buyer list message") | "Ready to judge", "Open moves", "Decide", "From Moves", "Moves message" | A meeting is the only thing called a meeting. "Buyer list" is banned and still in a crumb and in every write reason (code) |
| Today | **Home** | Nothing under Today is about today. Morning is a time, not a job |
| Morning | **Brands** (agency) / **Today** (brand) | Says what is on it |
| Day check | **Market check** | "Was it a bad day for everyone" is the question |
| Money | **Results** | Money mixed the brand's profit with email, search and the agency's own billing. Agency billing is now Agency > Money, the only place the word Money appears |
| P&L | **Profit** | The page title is already Profit. A client does not say P&L |
| Store | **Sales** | The page title is already Sales |
| Site | **Website** | Title, settings and integration text already say Website |
| Search | **Search** section inside Website, titled "Google search (unpaid)" | A thin page with a vague name |
| Email (tab label "Attentive" on some brands) | **Email and SMS** everywhere | Three names today |
| Ads > Updates and Meta > Changes | **What changed** | One log, one name. "Updates" is also titled "Ad updates" |
| Ads > Launch | **Load ads** | Nothing goes live. The ads go up paused |
| Ads > All | **Channels** | "All" says nothing. Four crumbs exist for it |
| Meta > Ads | **Creative** | Stops "Ads > Meta > Ads" |
| Meta > Today | **Pacing**, inside Trends | Three things are called Today |
| Make | **Creative** | A noun. It is what the team says |
| Pipeline | **Ad board** | Today it is Pipeline, Production and Work > Production in different places (code) |
| Board columns Ready, Scheduled, Off | **Approved**, **In Meta, not started**, **Stopped** | Each says the state |
| Studio; switch Ads / Words | **AI ads**; Pictures / Copy | Says what it does. Stops the clash with the Ads group |
| Library | **Files** | It becomes the one file search |
| Inspiration | **Reference ads** | Says whose ads they are |
| Make > Brand; Client answers | **Brand file**; Onboarding answers | It is what we know, not what we make |
| Trybe (tab) | **Creators** | Lucky is not on Trybe. Trybe stays the name of the connection |
| Trybe views Queue, Recuts, Creator sets, Creators | To launch, Re-edit winners, Own ad sets, By creator | Plain words |
| Season | The season's own name ("Black Friday"), else hidden | "Season" means nothing. The setting already holds the name (code) |
| War Room | **Live sale** (War Room stays the Slack nickname) | Plain for clients and new hires |
| The plan | **Goals and budget** | Says what is inside |
| Offers and dates | **Offers** | Dates are the Calendar's job |
| "Drops and sales" on Calls | **Ads that end with a sale** | "Drops" means three things today |
| Buying; Products > Drops | **Factory orders**; **New designs** | "Buying" reads as media buying |
| Clients (rail, under a brand) | **Meetings and requests** | You already picked the client |
| Clients > Client meeting | Button **Start the client meeting** on brand Home | A screen you share is not a tab |
| Clients (profile menu item) | removed; the list is Clients > All clients | "Clients" meant two things in the menu |
| Reports > Daily | **Daily update** | A client reads "Daily" with a team purpose line today |
| Tools > Agency economics | **Client profit** | Says the question |
| Tools > Team workload | To do > **By person** | It is a due list, not workload |
| Guide | **How we work** | Cole asked for SOPs; the Guide teaches the October menu (code) |
| Data and jobs; Data and costs; Data health; Cost check | **Jobs** (in Status); **Numbers check** (in Brand settings) | Four look-alike names |
| Integrations / Connections / Connect (six names) | **Connections** | One word |
| "Kept $-442" | "Lost $442" | Reads like a typo, goes to Slack every morning |
| Requests subtitle "in one list" | "Waiting for us. Waiting for you. Approved." | The page already has three groups |

Stale names to fix in the same pass, outside the shell (code): sop.js, hub.js rows ("Home > Goals"), alerts.js, integrations.js ("Store > Website"), newclient.js Asana and Slack text, smoke.js, requests.js, brand.js, the Ask Locus system prompt (strategist.js:291), the tour ("Eight places"), the footer, the rail tooltips. All of them should read the `PAGES` table.

---

## 3. Removals and merges

Every item below is a place that goes away. The count matters: 9 restructures added tabs and removed none.

**Remove**

| Remove | Why | Size |
|---|---|---|
| **Social** from the menu (Feed, Saved, Week, Results). Stop `socialPostTick` and `socialResultsTick`, take the Social routes off the client allowlist, keep the data. Disconnect Lucky's four accounts after Cole's yes | On for zero brands (live). The ticks do not check the switch, and a client can turn it back on (code) | S |
| **Products > Stock, Buying, Drops as a per-brand group for every brand** | Only Lucky has a feed (live). The on-screen promise about the Shopify app is false: 0 of 12 installs (live). Replaced by the lean Products page; Factory orders and New designs stay for Lucky behind the switch, or move to Lucky HQ | S, plus M for the lean page |
| **Tools** rail item | Calculators to Results, Platform status to Status, Guide to How we work, agency pages to Agency | S |
| **My work** as a rail item, **Tasks** as a tab, **Team workload** as a page | One To do list with Mine / Everyone / By person | M |
| **Client meeting** tab and the header button | One Start button on brand Home. Eight doors into a meeting screen today (code) | S |
| **Requests under Reports** | One Requests page, one home | S |
| **Ads > Tests** tab | Angles to Creative; verdicts into Moves | S |
| **Meta > Changes, Google > Changes, Ads > Updates** as three pages | One What changed page | M |
| **Make > Brand** tab | Brand file in Brand settings | S |
| **Money > Search** tab | A section of Website | S |
| **Creative kickoff** and **Creator meeting** from Meetings | Kickoff becomes "Kick off these briefs" on the Ad board. Creator meeting moves to Creators > Community. 0 of 11 creator meetings were ever finished there (live) | S |
| "Use the old Locus for now", the v3 rail, old NAV, `!V4` branches, "Old layout" button (after Cole confirms nobody uses it) | Offered to clients today. About 150 lines of dead steering code (code) | M |
| Dead code: `actions.js` (677 lines), `ROLE_TABS`, `ROLE_HOME`, `applyRole`, `TAB_WHO`, `whoChip`, `clientCan`, `META_RAIL`, `ACCOUNT_JOBS`, `CHANGE_JOBS`, the Creative browser (after its two share buttons move), `amb.js renderAll`, `renderStore`, the Agency stock table, the Monday block in calls.js | Unreachable, and it misleads every next build | S each |
| Old ids as pages: `overview`, `today`, `war`, `monday`, `meetings`, `actions`, `mbrowser`, `socialresults`. Keep them as redirects | Three fallbacks still land on the retired Overview (code) | S |
| The season name and show/hide setting, unless wired to the Sale tab | Does nothing in v4 (code) | S |
| Brand settings > Client access hint and dead switches | Says "read-only" and "turn something off here"; neither is true (code + live) | S |
| The Golf Sock, Harborline Supply (and SpeedIn if not live) from active brands. One `paused` flag drives every job | They error hourly and clutter the picker (live) | S |
| The Lineup app, `launch-calendar/`, the Q4 Playbook page, `supply/index.html` (to a redirect), Mobius HQ's "Supply" tile | Second faces on the same data | S each |
| "Advertisers online" sign on Market check, or limit it to an allow list | Cites Wikipedia and game patch notes (live) | M |
| The noon auto-finish for meetings | It wrote an empty row over a real one on Nov 23 (live) | part of 5.6 |

**Merge**

| Merge | Into | Why | Size |
|---|---|---|---|
| Launch check, launch board page, game plan page, War Room drill-in, Meta > Campaigns default view | **Ads > Live now** | Asked four times, answered four ways (history) | M |
| Five funnel drawings | **One funnel** (`LxKit.funnel`, the call screen look Cole approved after 9 rounds) | Three sources, five looks (code) | M |
| 15 calendar renderers | **One calendar** component with a present mode | The meeting screens still draw old grids (code) | M |
| 8 task systems, 4 to-do lists (Morning "Needs you", "You need to do", nudge stack, My work) | **To do** | Nobody looks in 8 places | L |
| Ad card drawn 5 ways | **One ad card and one ad pop-up** | They drift | M |
| `p_call` + `p_meeting` rows | **One meeting record** | One meeting makes two rows today | M |
| 4 rosters (Team and access, costs modal, checkin.js lists, leak owners, strategist map) | **Agency > Team** and one owner map per brand | Three maps disagree; a client login is counted as team at 160 hours (live) | M |
| 3 core-flow detectors, 2 benchmark sets | One detector by trigger type, one benchmark table | Shared by the board, Flows and Leaks | M |
| 3 "N things to change" counting rules | One rule | Lucky says "Nothing to change" and "2 to change" at once (live) | S |
| 4 goals for one brand (Dartee $47, $80 and 2.0x, $47 at 3x) | One goal read from Brand settings > Goals and ad rules | Every verdict depends on it (live) | M |
| 4 "show the client something" systems, about 15 kinds of public link | **Reports > Shared pages** | Nothing lists or revokes the hand-built pages (code) | M |
| 3 Ask entry points | One Ask Locus (top bar) with a recent-chats list; "Ask Locus to build it" on Dashboards calls the same | One assistant, one name | M |
| Rule row + AI row for the same ad set on Moves | One row per ad set | Yak shows the same ad set twice with opposite advice (live) | M |
| 3 stock judgement copies; the Cyber Monday rule | One server rule, with a fixed look-ahead | They have drifted; from Dec 1 nearly everything reads "Ease off" (code) | M |
| Month + Plan | One tab: This month / Plan / History | Plan has no tab today | M |
| Platform status + Integrations + Data and jobs + the Meta access view under Clients | **Status** | "Is it down" and "is it unplugged" are one question | M |

---

## 4. Page-header standard and the split plan

### 4.1 One header on every page

```
RESULTS                                   <- group, small caps (same word as the rail)
Customers                                 <- title = the menu label, word for word
Is a new customer worth what we pay to get one?      <- purpose, 12 words or fewer
[Dartee]  [Last 7 days]  [against the week before]   [ Edit the plan ]
Yes. Each new customer costs $41 and brings back $118 in 90 days.   <- one verdict sentence
Triple Whale, updated 6:02am Central
```

Rules:
1. **Title** equals the menu label. No second name anywhere. In Agency view the title adds nothing; under a brand the brand shows in the scope row, not in the title.
2. **Purpose line** is always visible. One sentence, 12 words or fewer, written as the question the page answers or what you do there. Delete the hide rule (lx.css:37) and the nine strip sites (code). Write the 24 missing lines; rewrite the 30 to 45 word ones. A client login gets client wording from the same table (`purpose_client`).
3. **Scope row**: brand chip, period, and ONE comparison (the week before). Same place on every page. Pages with a fixed period (Month, Live now) show it as text, not a dead picker.
4. **One primary action** at the right, with words. Everything else sits in the "..." menu (Tour, What the numbers mean, Help, Copy a link for the client). A client sees no action unless it carries the client flag.
5. **Verdict sentence**: one line that answers the purpose question, before any tile.
6. **Source and freshness** on the page and a source chip on every number card (Triple Whale, Meta, Klaviyo, GA4, Shopify).
7. **Two-screen rule**: a page longer than two laptop screens gets sub views in ONE standard section bar (sticky, same look everywhere, linkable as `?open=customers&sec=overtime`). Sub views are named after questions. Today each page invented its own switch, and the Live sale page has the same switch twice (code).
8. **Detail opens a centred pop-up** (bottom sheet on a phone). Every tile opens the day-by-day line, a breakdown and the definition. Never a side drawer, never a new tab.
9. **Empty state** says why and has one button ("GA4 is not linked. Link it").
10. Every module draws its head through `pageHead` (amb.js, meta.js, season.js, studio.js still do their own).

### 4.2 Split plan for every long page

| Page | Sub views | What moves or goes |
|---|---|---|
| Home > Today (brand) | Role block on top, then Today / Results strip / Funnel folded | Site funnel and "Where revenue came from" become links (duplicates). Nine stacked blocks today |
| Home > Leaks | Ads / Search terms / Site / Email / Lessons. Top 3 open, rest folded | Meta cut and trim rows leave (they are Moves). 27 expanded rows on Dartee today (live) |
| Market check | Right now / Yesterday / Last 30 days | Follows the brand picker or hides it |
| Results > Month | This month / Plan / History | Plan becomes a view |
| Results > Profit | One view | Forecast card and "Who the money came from" go (owned by Month and Sales) |
| Results > Customers | Worth it / Over time / By month / What they buy | Draw the monthly series (CAC, payback) that is returned and unused (code) |
| Results > Sales | One view | Mini funnel goes; a Conversion rate tile links to Website. "What goes in the cart" moves to Products |
| Results > Website | Funnel / Traffic / Pages / Behaviour / Search | Clarity table folds query strings on the server (60 rows for one page today, live) |
| Ads > Moves | To decide / Watching / Done today / Rechecks | Settings buttons (sale ends, launch days, owner, Slack post) move to Brand settings > Goals and ad rules. Billing and "chase the client" rows move to To do |
| Ads > Live now | On now / Starting soon / Ended in 7 days / Everything | See 5.1 |
| Ads > Load ads | Ready / Scheduled / Loaded | 100+ loaded rows under an empty Ready list today |
| Ads > Meta > Overview | Overview / Trends | Today and Averages fold into Trends. "Top campaigns" goes |
| Ads > Meta > Creative | Gallery / What works / Health | 8 cards on one scroll today |
| Ads > What changed | With a reason / Everything; same-day same-kind changes grouped | 117 on/off boxes for Bonk today (live) |
| Email and SMS | Overview / Campaigns / Flows / List and forms / Deliverability / What changed | 12 cards on one scroll today |
| Creative > Ad board | Making (Ideas, Brief, Making, Review) / Launching (Approved, In Meta) / Running (Live, Stopped) / List | Eight columns do not fit a laptop. Each view is one person's job |
| Creative > Creators | Today / Videos / People / Community; settings behind a gear | Ten buttons today; the shell's switch lists seven |
| Creative > Angles | All angles / Ready to judge | |
| Brand file | Onboarding answers / Research (left list, one section on screen) / Voice | Seven sections per product line on one scroll today |
| Calendar | Calendar / This week / All brands (agency) | The grid shows only what customers see. What the team owes sits in This week |
| Sale > Live sale | The one decision and 6 tiles on top; hour chart, desk, channels, AI read folded | Seven stacked blocks today |
| Sale > Offers | Verdict and offer list; summary folded | Call sheet moves to Brand settings |
| Reports > Weekly and monthly | The answer / Funnel / What we did and what is next / Detail folded | See 5.4 |
| Meetings | Today / To review / Past | Three jobs on one scroll today |
| To do | Mine / Everyone / By person; List / Board | The Calendar segment that jumps to another page goes |
| Agency settings | Clients and logins / Slack and sending / Ask Locus / Shared links / Profile, each with sub views | The Clients section no longer embeds the full brand form |
| Status | Is anything down / Connections (Needs you, By brand, Mobius accounts, Ask a client) / Jobs | |
| How we work | SOPs / Your role / Not in Locus yet | Tours move onto each page |

---

## 5. New pages and features

Each row: what, why, data source, size, and what it removes.

### 5.1 "What is live" (Ads > Live now)

| # | Build | Why | Data source | Size | Removes |
|---|---|---|---|---|---|
| L1 | **Live now, one brand.** Header strip ("4 campaigns on, 9 ad sets on, 61 ads on, $500 a day, $212 spent today, 7 days $41 a sale against $25"). Tree: campaign > ad set > ad with thumbnail. Each row: offer chip, budget or cap, spend today, 7-day result against goal (Triple Whale), days live, starts, ends, state in words (Running / On, starts Nov 26 / On, ended / On but not spending / Has a problem). Toggle to a thumbnail grid. Group by offer | Cole's direct ask. Asked four times | Already stored: `meta_campaigns`, `meta_adsets` with start, end, objective, synced every 6 hours (code). `ad_daily`, `tw_ad_attr`, goals, `p_card_ad`, `/api/meta/live`, `/api/season-meta`. Gaps: `ads.status` is never written (add to the sync); campaign start and stop not stored (two columns); spend today per ad (UNVERIFIED if `ad_daily` holds a partial day) | M | Meta > Campaigns as the default look, "Top campaigns", the launch board and game plan artifact pages |
| L2 | **"On" computed from dates, not from Meta's flag** | Meta reports an ended ad set as ACTIVE (live, Yak). The rules never read end time | `meta_adsets.start_time`, `end_time` | S | A wrong row on Moves |
| L3 | **Eight checks** under the tree: on but its offer is over; on, not started; on and $0 in 3 days; ad set near 50 ads; ads on inside an off parent; should be on and is not (Approved card whose ads are off, preloaded ads with a switch-on date); budget changed by hand since the last Locus write; ad copy date does not match the ad set dates (later) | These are what Cole finds by reading Ads Manager | `stalled` and `readyCheck` in buyerlist.js, `p_meta_write`, `eff` status | M | The by-hand read of Ads Manager |
| L4 | **Live now, Agency view.** One row per brand: campaigns on, ad sets on, ads on, daily budget, spend today, 7-day result against goal, offer running now, anything starting or ending in 48 hours, a warning chip | No cross-brand ad screen exists | Same route, rolled up | S after L1 | |
| L5 | **Live now, client.** Same tree, read only, "Running" not "ACTIVE", no budget edits | Replaces the client's need for the raw Calls list, which shows "backup card 9483 unverified" today (live) | Same | S | Client access to Moves |
| L6 | **Offer on campaigns and ad sets** (`offerOf(adset)`: sale-end tag, then phase name in the ad set name, then dates inside a phase; fallback Evergreen). Cole can correct it | "Is an ended offer still running" | `p_drop`, `p_season_phase` | M | |
| L7 | **Dated moves**: a suggested move can carry a date and time ("turn on Cyber Monday ads Nov 30 12:00am"). It shows on Live now under Starting soon, on the Calendar, and Locus does it after Cole's Yes, with one Slack line when done | The Nov 30 switch-on lists live in chat notes and scheduled tasks on Cole's computer | `meta_write`, Change Log | L | Scheduled tasks outside Locus |
| L8 | **Buttons for the Meta writes that already exist**: New campaign, New ad set, Set start and end, Audiences (include and exclude), Bidding, Edit ad copy, on Meta > Campaigns and on Live now rows. Test each once live; code notes say none has run (code). Fix: screen budget edits always send `big:true`, so the 50% guard is off | The remaining reasons to open Ads Manager. Memory still says Locus cannot do this | metawrite.js lines 654 to 797; kinds `create_adset`, `schedule`, `ad_copy`, `copy_ad` | M | Ads Manager for builds |
| L9 | **Account strip** on Live now: Meta spend limit and headroom (read exists, feeds only the War Room, and currently fails on all 6 brands, live), payment problem, rejected ads, learning limited, pixel quiet, Meta permission level | Grunk hit its limit unnoticed | `adtrust_dsl` read (fix it), `accessReport` | M | The typed constant |
| L10 | Show all ads in an open ad set (cap is 25, Black Friday sets hold 50) | Half the ads are invisible | v2.js | S | |

### 5.2 Moves (the buying job inside Locus)

| # | Build | Why | Data source | Size | Removes |
|---|---|---|---|---|---|
| V1 | **The weekly buying read inside Moves**: the PLAYBOOK-driven read per brand, same card shape as the chat page (action, then why with spend, sales, CTR, CPM, frequency, first-click role), Yes / No / Cole's number, apply on Yes | The largest gap against "everything inside Locus". Every weekly read since 11-04 ran from chat | buyerlist.js, buyerai.js, `/api/buyer-list/ai/run` (no button today), `meta_write` | L | The /buy artifact page |
| V2 | **A Yes writes the client reason** (drafted, editable in the confirm pop-up) | A Yes on the page never reaches What changed today (code) | `client_why` on `meta_write` | S | Hand-written Slack lists |
| V3 | **Three piles**: Scale / Fix or refresh / Turn off. One row per ad set. Each row shows the ad set scorecard beside the ad (ad set first rule) | Clear, and matches the market | existing rows | M | Duplicate rows |
| V4 | **Rechecks** as dated rows ("look again Monday if ROAS holds") | They live in notes | new field on a row | M | |
| V5 | **Every Early Black Friday and lead campaign shows a raise row when inside KPI**, even with no rule row | Cole's standing rule from 11-04 | goals + campaign results | S | |
| V6 | **Push back works on any row**, and a No with a number applies the number | `/api/buyer-list/disagree` refuses non-rule rows (memory) | buyerlist.js | S | |
| V7 | Agreement history: Yes against No per brand and per rule | Shows whether the rules or the goals are wrong | `p_buyer_decision` | S | |
| V8 | Google rows on Moves (negatives, budgets), or a clear "Meta only" label. Block button on every Search terms row | The page says "the ad accounts" | google writes exist | M | |
| V9 | A refresh Yes makes a brief card on the Ad board | Today it only opens the Ask bar (code) | `makeBrief` | S | |
| V10 | Fix `[object Object]` in card.ad_ids (buyerlist.js:475); fill ad status on the strips | Live bug | | S | |

### 5.3 One funnel, one calendar, one ad card

| # | Build | Why | Data source | Size | Removes |
|---|---|---|---|---|---|
| F1 | **One funnel** in `LxKit.funnel` with the meeting screen look: conversion rate headline with "was X%", one row per step with the share that moved on, against the brand's own last 4 weeks. Always Sessions, Add to cart, Checkout, Purchase. A source switch: Site (GA4) / Meta / Google / Email. Platform funnels start at the click; purchases from Triple Whale. Untracked steps say "not tracked". Source in the corner | Five drawings, three sources. The Meta funnel skips checkout though the data is there (code) | GA4 `websiteReport`, `ad_daily` add_to_cart and initiate_checkout, `tw_ad_attr` | M | Four drawings |
| F2 | Use it on: Website > Funnel (its home), Home (compact), Meta and Google Overview, the meeting screen, the weekly report (frozen into the snapshot), the client Home | One funnel everywhere | same | part of F1 | |
| C1 | **One calendar component** `CalendarTab.mount(el, {act, weeks, view, layers, readOnly, present})` on one feed. Fix today: `confirmed = status === 'conf'` (every date reads "not confirmed" on the meeting screens, code + live). One week start everywhere | The meeting screens use two old grids with no emails | `GET /api/calendar` with `layers=` | M (S for the bug) | Five grid copies |
| C2 | **Layers**: On the site, Email, SMS, Ads (ad set start and end from Meta, ads loaded per day, budget steps, dated moves), Creators, Stock, Meetings, Reports, Things due (team only), Agency (agency view only: billing day, renewals, onboarding) | "What is live and when" is the biggest calendar gap | Meta sync, Klaviyo, `calplan`, Trybe, Supply, meetings, reports schedule | M per layer | |
| C3 | **Send planner in the calendar**: add or edit a planned email or text (time, audience, purpose, copy link), approve, auto-match to the Klaviyo campaign by day and channel (sent emails stay "planned" today, live), show revenue the next day | The Grunk BOGO email was never sent because nobody owned it | `POST /api/calendar/plan` exists with no form (code) | L | The artifact planning pages |
| C4 | **Year-round offers** list per brand; seed the five empty brands (the assistant can already add dates, code) | Five brands have an empty calendar (live) | `p_season_phase` generalised | M | |
| C5 | **Date drift check**: one line when the plan, the Shopify discount end and Meta's start or end disagree. One sale start and end per brand read by Calendar, Live sale and the check-in | It happened on every brand this month; Yak is Nov 26 in one place and Nov 27 in another (live) | phases, Meta sync, Shopify (needs the app) | M | |
| C6 | Season settings on a screen (weekend goal, KPI, break-even, limit, check-in window) | Hard-coded in two workers (code) | new settings | M | |
| A1 | **One ad card and one ad pop-up** (creative, numbers, history, role, card number, actions) used in Live now, Moves, What changed, reports, the meeting screen, Creators | Five copies | `/api/hub/creative` | M | Four copies |

### 5.4 Email and SMS depth

| # | Build | Why | Data source | Size |
|---|---|---|---|---|
| E1 | Own rail item with six sub views (section 1B); agency board opens (add `email` to VIEW_BOTH) | Built and hidden; buried as tab 6 of Money | existing | S + M |
| E2 | Flows against campaigns from Klaviyo's own split (`klRoll`), not Triple Whale | Blank for Lucky ($16,379) and Grunk ($9,394) today (live) | Klaviyo daily | S |
| E3 | Attentive revenue from `tw_orders.source`, and "not tracked" instead of $0 | Ice & Gold reads $0 because the read needs an ad id (code). Not proven on a raw order (UNVERIFIED) | `tw_orders` | S |
| E4 | **Core flows checklist by trigger type**: welcome, browse, cart, checkout, post purchase, winback, sunset, back in stock. Live or not, revenue per recipient against the benchmark. A missing cart flow is priced in Leaks | Lucky has 8 live flows and none is cart, checkout, browse or post purchase by name (live) | flows + trigger type already pulled | M |
| E5 | Buttons for the four built writes (edit a draft, new list, new segment, rename); undo records for flow status, schedule, cancel, duplicate | Only the chat reaches them; risky writes have no undo (code) | klaviyo.js | S |
| E6 | **Email approval through Requests**: send a draft to the client, schedule on yes | Approvals live in Slack | Requests kind `email` | M |
| E7 | Subject lines and best send hour view; audience per sent campaign; "by audience" table | Data is already fetched (code) | klaviyo.js:228-275 | S |
| E8 | Forms and popups (views, submits, rate); list growth by day; segment growth | Biggest missing Klaviyo area. API facts UNVERIFIED | Klaviyo forms and reports | M |
| E9 | Deliverability by inbox (Gmail, Yahoo, Apple, Outlook) with a plain verdict | The inbox rules are per provider. API UNVERIFIED | Klaviyo reports | M |
| E10 | Campaign revenue split: repeat buyers against first-time buyers | WelLTV's headline view; Locus has no equivalent | Klaviyo + `tw_orders` customer_id | M |
| E11 | Sync a segment to a Meta audience or exclusion, refreshed daily | Ties email to the buyer-exclusion rule; done by hand today | Klaviyo + new Meta custom audience write (the one Meta write not built) | L |
| E12 | Store daily Klaviyo numbers in the database | No history past 180 days, no year over year for Black Friday | new table | M |
| E13 | Email section in the weekly report and on the client Home; fix the meeting screen's email block to use the same numbers | Clients see ads in depth and email as one line; four email surfaces disagree | same data | M |
| E14 | Per-brand email goal (share of store, revenue per recipient) in Goals and ad rules | "25 to 35%" for everyone is not a goal | settings | S |
| E15 | Fix the Day check email flag and What moved test, which never fire for Lucky and Grunk; extend the smoke check to the reads that broke | Same empty Triple Whale split (code) | | S |
| E16 | Later: flow strip (read only), message on or off, SMS drafts, coupon sets, predictive numbers, A/B results | Useful, not urgent | Klaviyo | M to L each |

### 5.5 Client portal pieces

| # | Build | Why | Data source | Size |
|---|---|---|---|---|
| P1 | **Client Home**: one verdict sentence; four tiles against goal; "From Monday's meeting" (lines a person confirmed); "What we did this week" (What changed, with a reason); "What we need from you" (open Requests with a working button); next meeting; the funnel; what is live (counts with a link) | No client Home exists, only a one-time welcome card (code). Clients still live in Slack: 16 logins, 4 never used, 4 real people active in 7 days (live) | the `ccall` bundle (callscreen.js:159), Requests, What changed | M |
| P2 | **A client menu that is its own filter**, with client labels and client purpose lines; hide the "Clients" rail button bug; remove "Use the old Locus" | The client menu is the team menu with holes (code) | `PAGES` table | M |
| P3 | **View as client** button for the team on every brand page | Nobody has seen the client view signed in (UNVERIFIED everywhere) | role switch | S |
| P4 | **Meetings, client side**: next meeting with date and join link; last meeting recap we sent; what we agreed; what Mobius is doing with a done tick; what we need from you. No transcript, no internal tasks | A client sees nothing of the weekly meeting unless Slack | meeting record, Decisions | M |
| P5 | **Fix "Done, sent it"**: `/api/requests/done` is not on the client allowlist, so the client's only button returns 403 (code, UNVERIFIED on a real login). Add a due-date nudge to the client | Requests has 0 client-created items and asks open since Nov 2 (live) | brandguard.js | S |
| P6 | **Agreement and billing** in the client's settings: signed agreement, retainer, billing day, next invoice, past invoices, card update link | Missing for clients (code) | Stripe, `p_contract` | M |
| P7 | **Files** as one search (photos, finished ads, brand files, shared pages) | Files are split across Library, Your ads, Drive and Frame | card files, Drive, R2 | M |
| P8 | **Weekly and monthly report rebuilt**: (1) the answer: verdict, four tiles, "From Monday's meeting" lines first; (2) the funnel, frozen into `data_json.funnel`; (3) what we did, what is next, waiting on you; (4) detail folded. The AI summary and the meeting lines become one block a person confirms | Reports have no funnel; the summary can contradict the meeting (code) | reportData + GA4 + meetings.js `this_week` | M |
| P9 | **Reports page never empty**: say why (no Triple Whale shop, draft not sent). Lucky's reports are "handled" and never "sent", so its 3 logins see none (live) | Empty page with no reason | reports job | S |
| P10 | **Per-client visibility switches rebuilt** (hide Profit, Leaks, or Angles for one client) and a per-brand **"this client runs their own ads"** switch that opens Moves and Load ads | `clientCan()` always returns true (code). Fela runs her own buying | new settings + brandguard | M |
| P11 | **Client engagement line** to Cole weekly: logins never used, clients not seen in 14 days | 4 of 16 never signed in (live) | `/api/clients` | S |
| P12 | Client wording pass on Sale, Calendar (hide owner names and internal steps; stop sending `channel`, `team` to clients), Leaks, Connections | Pages written for the team and opened as is (code) | | M |
| P13 | Presentation mode for the client meeting (the same Home, larger, no chrome) | Replaces a deck; one layout to keep | Home | S |

### 5.6 Meetings and To do

| # | Build | Why | Data source | Size |
|---|---|---|---|---|
| M1 | **File meeting notes without a mandatory approve**: for a client meeting where the brand is certain (attendee email matches a client contact) and the item is sure, file tasks, asks and decisions at once with a 24-hour Undo. A person's OK stays for anything a client reads and for "Maybe" rows | 7 meetings wait holding 32 tasks and 39 report lines; 4 ever approved, none since Oct 20 (live) | meetings.js | M |
| M2 | Approving a meeting never sends a report by itself; rename "Goes to: Next report" honestly | It sends at once for brands that do not review first (code) | meetings.js:419 | S |
| M3 | Read only meetings with a client contact or a known series; pick the brand from attendee emails first; record who skipped and why | 50 skips with no trace; Synergy and PostPilot calls were tagged Lucky (live) | meetings.js | S |
| M4 | **Decisions log** per brand (date, decision, quote, link to the moment); store the transcript; link each task to its time mark | Decisions are approved unseen and listed nowhere (code) | Fireflies | M |
| M5 | **One meeting record**; the recording closing the meeting replaces Finish and the noon auto-finish | 5 of the last 30 screens were finished (live) | `p_call` + `p_meeting` | M |
| M6 | Read the Google Calendar so Locus knows today's meetings and join links; draft the agenda the morning of; "Since we last met" as the first block of the meeting screen | Nobody prepares a doc; Locus has all of it | Google service account (exists), Decisions, To do | M |
| M7 | **Recap draft** per meeting; one button posts it as Cole after he reads it | Draft before client send rule | meeting record | S |
| T1 | **To do as a view over all sources** with a Source chip (Meeting, Ad board card, Asana until cut, Setup, Calendar step, Request, Report to send, Review waiting, Leak) | 8 lists; Locus Tasks has 0 open while Asana has 47 (live, Asana count UNVERIFIED) | mywork.js already merges four | M |
| T2 | Slack tags become "Mentions" with a "Make it a task" button; only asks count | 11 of Cole's 21 items are tags, 2 are real asks (live) | Slack index | M |
| T3 | Every task needs an owner and a date; late items with no owner show under Everyone > No owner | Dartee 395 and 396 are on nobody's list (live) | | S |
| T4 | 5am DM switch per person on To do; To do on the phone bar | The setting has no screen (code) | settings | S |
| T5 | Role block on Home: owner (brands + waiting on me), strategist (my cards, reviews, client asks), buyer (moves, live now, tracking gaps), maker (my cards) | One page cannot serve four people | To do + existing blocks | L |

### 5.7 Creative, Creators, Products

| # | Build | Why | Data source | Size |
|---|---|---|---|---|
| K1 | Ad board list view (sortable: number, title, owner, due, column, days in column) | The main thing Asana has that the board lacks | `p_br_batch` | M |
| K2 | Card rules: owner required, format read from the files, a Live card with 0 files flagged, "late" never on a card already in Meta, unique (brand, number) | 9 of 36 Dartee cards have no owner; #375 and #373 are Live with 0 files; finished cards show late (live) | production.js:64 | M (S for late) |
| K3 | API loads tie to a card and move it to Live | 109 Bonk loads, 0 linked (live) | card number in the ad name | M |
| K4 | "Assigned to you" and "due tomorrow" Slack DMs from cards | Replaces the Asana inbox | prodwork.js | S |
| K5 | Approval checklist on Review: no AI people, real product, 4K, no zoom on stills, offer matches the site, dates right, headline 32 characters or fewer | Cole's creative rules are already a checklist | card fields | M |
| K6 | "What Locus did" log on the board; a switch and dry run for the hourly robot | It acts every hour and nobody can see it (code) | `/api/production/auto` | S |
| K7 | Bottleneck numbers: days in Review, days Approved before load, rounds of changes | What an owner looks at | card `since`, comments | M |
| K8 | Video preview copies on upload (confirm `CF_ACCOUNT_ID` and `CF_STREAM_TOKEN`, UNVERIFIED) | Large masters do not play in a browser | prodwork.js:1182 | M |
| K9 | Footage area per brand, or Files reads video from Drive; creator upload link into Locus | Needed to leave Frame | R2 or Drive | L |
| K10 | Keep rule: keep every approved version; prune only unapproved. Move the 60-day prune out of the Asana tick | Today all but the last are deleted, and the prune dies if the Asana token goes (code) | prodwork.js | S |
| R1 | Creators > Today with counts and Yes / No for own-ad-set moves and VIP moves | 53 approved videos have no ad, 40 late; 2 VIP moves wait, one since Nov 21 (live). The weekly Yes/No page lives in chat | `/api/trybe/creator-moves`, jobs | M |
| R2 | Launch button on To launch, using the partnership ad path that exists (`sponsor_ig`) | The queue has no button (code). Trybe commission on such ads UNVERIFIED | launch.js:274 | M |
| R3 | "Launched, no spend" with a reason and a fix | Party Patch has 44 (UNVERIFIED count) | meta sync | M |
| R4 | Fixes: jobs check the brand before running (any teammate can approve any brand's VIP move today); waiting jobs do not vanish at 14 days; "Sent" only after the job ran; engine "Off" shows no plan | Code and live bugs | trybe.js | S each |
| R5 | Later: creator inbox (Trybe DMs + Discord), samples and applications, recruiting numbers, creator cost and pay | Still outside Locus; needs the Chrome job until Trybe has an API | Trybe | L |
| D1 | **Lean Products page** for every brand: product, orders 30 days, share of first orders, ad spend and cost per order, number of ads, status; stock and margin columns when a feed exists. Click a row: the ads selling it | A product view for 12 brands instead of 1 | `tw_orders.products_json`, `/api/hub/stockads`, `/api/studio/products` | M |
| D2 | "What this ad set sells" (top 3 products) on Live now rows | A daily buyer question | stockads | S |
| D3 | Decide `read_inventory` on the Shopify app before review lands | A new scope later means every store re-approves (code) | shopify.app.toml | S |

### 5.8 Agency-owner pieces

| # | Build | Why | Data source | Size |
|---|---|---|---|---|
| O1 | **Clients > All clients** with a health colour and the reason in words: results against goal, retainer, paid this month, margin, months as a client, notice window, last sign-in, open asks, overdue items, last meeting | "Who is at risk and who is happy" has no screen | Stripe, `p_contract`, goals, `/api/clients`, requests | M |
| O2 | **Agency > Money** from Stripe: monthly retainer total, each subscription with status, next invoice, last 6 invoices, past due in red. Link each older client's subscription first: Dartee, Lucky and Grunk are not linked (live) | Stops the trips to Stripe | `readBilling` + a list route | M |
| O3 | **Client profit fixed**: only people on the Team list, pro-rate the month, require Cole's cost or mark it "before owner time", add Expected beside Paid | 1,439.9 team hours on day 23; a client login counted as team (live) | agency.js | S to M |
| O4 | **Agency > Team**: one row per person: role, brands, sign-in and last seen, monthly cost, hours, items due and late, weekly stars. Domain people listed too | Team and access lists only one outside guest (live) | merged rosters | M |
| O5 | **Setting up** board: every client in setup as a row of steps (ours and theirs), days in setup, what is stuck | Today a modal and one line. Extend `todo.js`, do not start new | newclient.js, `/api/ask/todo` | M |
| O6 | **Contracts**: signed date, term, notice window (month to month with 7 days notice by default), amendments, the signed copy; a reminder inside the notice window | No date is tracked (code) | `p_contract` | M |
| O7 | **Status names each failing job** and posts one line to Cole when a job fails twice | Grunk and Dartee Asana sync fail hourly; four brands fail the report job hourly (live). The card only counts | jobs table | S |
| O8 | **How we work**: SOPs with an owner and a last-reviewed date, read by Ask Locus and by the Claude skills; a "Not in Locus yet" list | SOPs are scattered across sop.js, skills and memory | strategist knowledge files | M |
| O9 | Later: capacity (hours available against planned), prospects, agency P&L from the Ledger | Need new data | Ledger, Calendly | L each |
| O10 | Home > Brands as one roll-up: one row per brand with result against goal, spend pace, open moves, creative waiting, last client update, alerts. Bring the Command Center back into it | It is built and hidden by a redirect (code) | command.js | M |

### 5.9 Shell work that makes the rest cheap

| # | Build | Why | Size |
|---|---|---|---|
| S1 | **One `PAGES` table**: id, group, label, purpose, client purpose, view (agency / brand), team only, parent, sub views. Title, crumb, tooltip, search, tour, phone bar, the Ask Locus prompt and worker text all read it. Workers get it too | Four crumb blocks, 24 missing purpose lines, stale names in nine files (code) | M |
| S2 | Standard section bar (4.1 rule 7) | Each page invented its own | M |
| S3 | Search reaches every page and sub view, settings sections, people and brands; respects the view; shows Requests once | Search cannot reach Goals, Costs, Research, any Google or Creators view (code) | S |
| S4 | Rail badges: Ads (moves to decide), Creative (to review), Requests, Reports (to send). Plain counts, no red homework badges for the buyer | The menu shows where the job is | M |
| S5 | View strip and honest view switches | Silent flips today | S |
| S6 | Source chip on every card; one filter bar | Rule: name the source | S |
| S7 | One goal per brand in one place, shown on every page that judges | Four goals for Dartee (live) | M |
| S8 | Fix the wrong numbers on screen before anything else: leak sum, Grunk margin 0.83, no-plan months reusing the last plan with no warning, "first order" wording on the Month customer card, Yak $0 spend on Right now, brands at 425% of normal listed as "off" | Trust comes first (live) | S each |

---

## 6. Integrations

### 6.1 Use more of what we already hold (ranked)

| Rank | Do | Why | Size |
|---|---|---|---|
| 1 | **Meta**: put the existing build writes on screens (L8), save ad status, read start and end, fix the spend limit read, show permission level on the Meta card (Dental Fresh and Veterinary Formula are view only; Grunk's advertise-only access is enough) | Closes most Ads Manager trips with no new access (code + live) | M |
| 2 | **Fireflies**: file notes automatically, store transcripts, decisions log (M1 to M4) | The integration works and nothing gets filed (live) | M |
| 3 | **Klaviyo**: buttons for built writes, own split, forms, by inbox, stored history (E2 to E12) | Data fetched and not shown | S to M |
| 4 | **Stripe**: all-clients retainer view; link the three unlinked clients | Read exists per brand | M |
| 5 | **GA4**: funnel into reports and Home; fix Dartee's property (UNVERIFIED still wrong); always show Website with a connect card | Funnel data unused in reports (code) | M |
| 6 | **Triple Whale**: set shops for VetriPaws, SpeedIn, Dental Fresh; product-level sales, refunds and discount code use by SQL as a stand-in for Shopify | Four brands get no report (live) | S + M |
| 7 | **Google Ads**: negatives on every row, ad groups and keywords, Search Console for Grunk and Bonk | Writes exist; Google stops at campaign | M |
| 8 | **Google Calendar**: read today's meetings (M6) | The service account exists | M |
| 9 | **Slack index**: client asks from client channels into Requests; only asks into To do | Stored already; reads internal channels only today | M |
| 10 | **Clarity**: fold query strings on the server, show bot share, require the project id; close the three "your turn" keys | 60 rows for one page; 60 bots against 39 sessions on one day (live) | S |
| 11 | **Cloudflare Stream**: confirm the two secrets, preview every video | Half built | S to M |
| 12 | **Shopify cohorts back end** (`/api/cohorts`, `p_cohorts`): check for rows, then draw the retention grid | A back end with no screen (code; rows UNVERIFIED) | S to check |
| 13 | **Frame access routes** (`/api/frame/access`, `/audit`, `/project-user`): one clean-up screen under Status, then remove Ahsan from brands he left | The clean-up tools have no screen | S |
| 14 | Cards and health checks for every connection with none: Fireflies, Calendly, Google Calendar, Higgsfield, Trybe keys, Discord bot, Stream, YouTube and TikTok posting. Stop counting the "off" TikTok card as a problem | "Nothing is broken" must be true | M |
| 15 | Old access list: GA4 properties, Google Ads accounts and Meta assets that belong to no current brand | Past clients are still reachable | S |

### 6.2 New integrations (ranked by value to these brands)

| Rank | Integration | Who | Unlocks | Size |
|---|---|---|---|---|
| 1 | **Shopify Admin, working** (the app, or a custom app per store as a stopgap; Lucky first) | every brand | Real orders and line items, discount codes and their end dates (the date drift check), inventory for Stock risk, product status, theme and banner edits. 0 of 12 installed (live) | L (mostly review) |
| 2 | **Meta custom audience create** + pixel, dataset and catalog health | all | Segment sync, buyer-exclusion check, tracking health without Events Manager | M |
| 3 | **TikTok Ads** (finish the developer app) | Dartee, Grunk, Lucky, Ice & Gold | Data and writes already coded and never run (live: not connected) | S once approved |
| 4 | **Attentive** API or export | Ice & Gold | Sends, journeys, list growth. A whole channel is blank | M |
| 5 | **Google Merchant Center** | all with Shopping | Feed disapprovals, price and stock mismatches | M |
| 6 | **Subscriptions** (Recharge or Shopify Subscriptions) | VetriPaws, the Synergy brands, Party Patch | Subscribers, churn, true LTV. Which brands sell subscriptions is UNVERIFIED | M |
| 7 | **Reviews** (Okendo, Judge.me, Yotpo or Loox) | all | Review quotes for copy and the brand file, rating trend | M |
| 8 | **Helpdesk** (Gorgias or Shopify Inbox) | all in season | Ticket spikes, objections for copy, early warning on a broken checkout | M |
| 9 | **Amazon Ads and SP-API** | Bonk, likely Synergy | Amazon sales and spend. Today only an order count through Triple Whale | L |
| 10 | **Trybe API** (ask Trybe) | Trybe brands | Build Ads, DMs, samples, applications without the Chrome job | depends on Trybe |
| 11 | Shipping data (Shopify fulfilment first) | brands with order-by cutoffs | Real cutoffs on the Calendar | M |
| 12 | Pinterest, Microsoft Ads | jewelry, apparel | Spend and results | M each |

Do not build: session recording (link to Clarity), an ad swipe library (Atria covers it), a drag-and-drop report builder, MMM, Postscript (no client on it), Whatnot and PostPilot (Lucky only; Locus is Mobius only), accounting (the Ledger covers it), proposals and invoicing beyond the Stripe read.

---

## 7. What stops the team leaving each outside tool, job by job

### Asana

| Job still done there | What Locus has | What is missing | Size |
|---|---|---|---|
| Writing briefs | Brief page, templates, "Write it with AI" | A date after which briefs are written on the card (habit) | S (people) |
| Card numbers | `localBrief` continues the run | A unique index on (brand, number) | S |
| The designer's and editor's inbox | To do lists cards due | "Assigned to you" and "due tomorrow" DMs (K4) | S |
| A list view, my tasks across brands | Board only | Ad board list view (K1), To do (T1) | M |
| Test results written to the Asana task | Tests read the same card table | Remove the Asana write and the "Connect to Asana" card | M |
| Due this week by person; time estimate for Client profit | Reads Asana | Read To do and cards instead | M |
| Calendar countdown steps made as Asana tasks | | Make Locus tasks from a date | M |
| Home and Command Center "overdue" counts | Read Asana | Read cards | S |
| New client setup makes an Asana project | | Make the brand's board and starter cards in Locus | M |
| Old briefs opened from Asana | | One pass that copies every old brief onto its card | S |
| Meeting screen and the assistant read Asana | 74 mentions in strategist.js | Point them at cards and To do | M |
| New designs (Lucky product design cards) | | Leave on Asana as the one exception, or a board later | L |
| The mirror itself | Global switch; per-brand pause route with no button that stops reads only | A per-brand switch that gates both sides; trial on one brand | S |
| Hidden trap | The 60-day file prune and the Frame retry run inside the Asana tick | Move them out before the token is removed | S |

Order: copy old briefs, unique index, DMs, list view, then one brand off the mirror, then the rest. Not before Dec 1. Cole's target was Dec 1; a realistic cut is January, with the one-brand trial in December.

### Frame

| Job | What Locus has | What is missing | Size |
|---|---|---|---|
| Review with drawings and timed notes | Done: versions, compare, draw, note at a second, approve, no-login link | Nothing | none |
| Finished files reach a card | Direct upload on the card, any size | Makers upload to the card, not to Frame (habit). The hourly pull often grabs the wrong files | S (people) |
| Video playback | Stream copy for non-MP4, if the secrets are set (UNVERIFIED) | Preview copies for every video (K8) | M |
| Raw footage and b-roll | Nothing | Footage area, or Files reads video from Drive (K9) | L or M |
| Creator videos and review links | Creators review | Creator upload into Locus. Old Frame links must keep working: never delete the projects | L |
| Archive | Deletes all but the last version at 60 days | Keep rule (K10) before Frame stops being the backup | S |
| Access clean-up | Routes exist | A screen | S |

Review can leave Frame today. Storage cannot until K8 and K9 exist.

### Ads Manager

| Job | What Locus has | What is missing | Size |
|---|---|---|---|
| See what is on, scheduled, paused and loaded | Campaigns lists only what spent in the picked dates | Live now (L1 to L5) | M |
| Create a campaign or ad set, set dates, bidding, audiences | Server code, never run live, no buttons | Buttons and one live test each (L8) | M |
| Create a custom audience; buyer-exclusion check | Not built | Audiences page (integration 2) | M to L |
| Creator partnership ads | `sponsor_ig` path exists | A button on To launch (R2) | M |
| Dated switch-ons at midnight | Chat notes and scheduled tasks | Dated moves (L7) | L |
| Spend limit, billing, rejected ads | Read fails today | Account strip (L9) | M |
| Breakdown by placement, age, region | Per ad only | Account and ad set breakdown view | M |
| Ad comments | Nothing | Later; needs a Page token | L |
| Brands with view-only access | Refused | Ask Synergy for advertiser access when they are ours | S |
| Pixel and events check | Nothing | Integration 2 | M |

### Klaviyo

| Job | What Locus has | What is missing | Size |
|---|---|---|---|
| Schedule, move, cancel, duplicate a campaign; flow live or manual | Done | Undo records (E5) | S |
| Edit subject, preview, audience; new list, segment | Built, chat only | Buttons (E5) | S |
| Client approval of an email | Slack | Requests kind `email` (E6) | M |
| Plan the month's sends | Draws planned sends, no form | Send planner (C3) | L |
| Read flows, forms, list growth, deliverability by inbox, A/B | Partly | E4, E8, E9 | M each |
| Designing emails and building flows | Nothing | Stays in Klaviyo. Locus drafts copy and links out. Say so on the page | none |
| Sync a segment to Meta | By hand or not at all | E11 | L |

### Slack

| Job | What Locus has | What is missing | Size |
|---|---|---|---|
| The morning "what do I do" card | Lives only in Slack, with a per-brand preview in Agency settings | The same lanes as the top of Home (T5) | M |
| Daily check-in and week post | Slack modals; Cole rejected a Locus page on 10-26 | Leave in Slack. Show the week plan on Calendar > This week | S |
| Client updates after a buying read | Drafts per channel | A Yes writes the reason (V2); "Draft the client note" from What changed; Cole still sends | S |
| Client asks and approvals | Requests has 0 client items | Client Home with a working button (P1, P5); asks from the Slack index into Requests | M |
| Email and creative approvals | Slack threads | Requests kinds; review links already exist | M |
| Clients reading results | 4 real client users in 7 days | Client Home worth opening; links in Slack point to it; invite the 4 who never signed in | M |
| Meeting recap to the client | By hand | Recap draft (M7) | S |
| Creator Discord and Trybe DMs | Discord read and post in Locus; Trybe by Chrome job | Creator inbox later (R5) | L |
| Tags as tasks | Listed as tasks | Mentions strip (T2) | M |

Slack stays the place where Locus asks and where clients chat. It stops being the place where the list of what to do lives.

### Claude chat and artifact pages (the tool nobody listed)

| Job | Missing in Locus | Size |
|---|---|---|
| Weekly buying read with Yes / No | V1 | L |
| Launch board, game plan pages | Live now + Load ads + Calendar Ads layer | M |
| Weekly creators Yes / No page | R1 | M |
| Hand-built client pages | Shared pages index with make, list, revoke | M |
| Midnight switch-ons | L7 | L |

---

## 8. Decisions only Cole can make (each one blocks a build)

1. May a client login pause ads, change budgets, undo and load ads? Allowed on purpose since 10-10 (code), while the settings page says "read-only". Proposal: no by default, yes per brand through the "runs their own ads" switch (Fela).
2. May a client schedule or cancel a Klaviyo send, flip a flow, add Google negatives, delete the Clarity link? Proposal: no; the button becomes "Ask Mobius".
3. May a client save the month plan, tick Agreed, set the margin, add expenses? Proposal: Agreed yes (with name and time), the rest no.
4. May a client edit and delete the brand file, use AI ads on Mobius's key, edit the creator brief? Proposal: read approved personas and voice; no AI ads; brief read only.
5. Does a client see Leaks and Angles? Proposal: Leaks yes after it stops summing; Angles yes.
6. Lucky's Factory orders and New designs: Locus or Lucky HQ?
7. Asana: one-brand trial in December, full cut in January?
8. Disconnect Lucky's four social accounts?
9. Synergy brands: mark "onboarding, hands off" so they stop raising alarms?
10. "Moves" or "To decide"?

---

## 9. Order of work

Nothing visible to the team before Dec 1. Each step is mocked with real data and gets Cole's yes first. Each step lists what it removes.

1. **Trust and safety, no menu change (now, small):** wrong numbers (S8), failing jobs named (O7), the client 403 on "Done, sent it" (P5), the `confirmed` bug (C1), flows split and Attentive $0 (E2, E3), late flags (K2), `[object Object]` (V10), creator job brand check (R4), paused flag for dead brands. Decisions 1 to 5.
2. **The `PAGES` table and the header standard (S1, S2, 4.1):** purpose lines back on every page. Removes four crumb blocks and the dead role code.
3. **Mock the three menus** as one clickable page with real data. Cole's yes.
4. **Dec 1 or after, one release:** the new rail in all three views, renames, Tools and Social gone, the all-brand boards opened (Results, Channels, What changed, Email), To do in the top bar.
5. **Live now** (L1 to L5, L10), then the eight checks and the offer field.
6. **Client Home, View as client, Requests fix, report rebuild with the one funnel** (P1 to P5, P8, F1).
7. **Meetings filed automatically, Decisions, To do merge** (M1 to M5, T1 to T3).
8. **Moves: the buying read inside Locus, reasons, rechecks, Meta build buttons** (V1 to V5, L8).
9. **Email and SMS split and depth; one calendar with layers and the send planner** (E1 to E9, C1 to C4).
10. **Agency: All clients, Money, Team, Setting up** (O1 to O6).
11. **Leave Asana** (one brand, then all), then **Frame** storage (K8 to K10).
12. Dated moves (L7), segment sync (E11), Shopify-dependent work when the app lands.

---

## 10. Not verified

- How any page looks on a real client login, on a phone, or in a browser. No report opened one.
- The reports-client report file does not exist; its findings are from the digest.
- WelLTV: only 5 screenshots; its client view, Portfolio page and Email pages were never seen.
- Whether `ad_daily` holds a partial row for today; which Meta token scopes are granted; whether the live read hits its page caps (Lucky's was cut at 60,000 characters).
- Klaviyo API facts behind forms, by-inbox, segment growth, A/B and predictive reads.
- Whether Cloudflare Stream secrets are set; whether `p_cohorts` has rows; whether the Fireflies webhook is registered.
- Asana open task count (47), Party Patch's 44 launched-no-spend, Lucky's buying numbers, Dartee's GA4 property.
- Which brands sell subscriptions; whether Trybe pays commission on ads not made by Build Ads.
- Whether anyone still uses the "Old layout" meeting screens, the Lineup app or the Q4 Playbook page.
- Tab counts in section 1B are my own count of the tables above, not a count from code.
