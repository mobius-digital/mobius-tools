# Locus audit: Tools, Settings, New client, Ask Locus, search, phone bar, guide

Date: 2026-11-23. Read-only. Nothing was edited, sent or deployed.
Scope: rail group Tools, both Settings doors, the New client flow, Ask Locus and its settings, the search bar, the phone bar, the guide and tours. Judged as the agency owner: can Cole run the business here?

How to read the tags:
- (code) = read from the repo. Paths are relative to the worktree root.
- (live) = read today from the live Locus API as Cole (locus_get, read only).
- UNVERIFIED = I could not confirm it on screen or in data.

Short answer: Locus runs the client work well. It does not yet run the agency as a business. There is one owner page with money on it (Agency economics), and its hours and margin numbers are wrong enough today that Cole should not decide from them. Retainers, invoices, renewals, contracts, prospects, client health and capacity are either hidden inside a modal or missing.

---

## 1) Inventory

### 1a. Tools (rail foot button "Tools", NAV4.tools, profit/index.html:5310)

| Page | What it shows | Data source | Who | What you can do |
|---|---|---|---|---|
| Calculators (`calc`, profit/calc.js, renderCalc index.html:6379) | Two calculators on one page, a Leads / ROAS switch (calc.js:527). Leads: "Pay up to $X a lead". ROAS: "You keep $X". Cards: Dial it in, Compare (up to 4 scenarios), Where a lead pays, ROAS at every CPL, Profit at every ROAS, Where every dollar goes, The receipt, What has to be true, What this assumes, Saved for the brand. | Brand numbers pre-filled from the profit worker. Saved scenarios in `/api/scenario`. "Say it in words" goes to `/api/scenario-parse` (Haiku). | Team and client. Only when a brand is picked. | Dial numbers, save a scenario, compare, Share link, Share with the client (public link). |
| Platform status (`pulse`, profit/desk.js:1326) | One sentence, 4 tiles (Problems right now, Working, Problems started 7 days, Last checked), a "Locus itself" smoke check card, Right now (one card per platform), The last 14 days (bars), Recent changes (table, filter by platform). | account-health `/api/pulse/status` (public, read every 5 minutes, pulse.js). Smoke check: `/api/smoke`. | Team and client, both views. | Open a status page. Run the smoke check now, tick "Post failures to Slack". The "Send to all clients" button is only on the Slack card in #outages, not on this page. |
| Guide (`guide`, renderGuide index.html:6524) | "How to use Locus". Section 1: How we work (profit/sop.js: the Monday timeline, the week, team call, client call, creator call, kickoff, revisions). Then one block per role (Media buyer, Creative strategist, Cole) with numbered steps and an Open button each. Then Replay a tour (one button per tour). | Static text in index.html (GUIDE, line 6476) and sop.js. | Team. A client sees only the role steps it can open, no SOP. | Open a page from a step. Replay a tour. Print the SOP. |
| Agency economics (`economics`, profit/agency.js:91, worker account-health/worker/src/agency.js) | Month picker. 4 tiles (Paid to Mobius, Team cost estimate, AI cost, Margin). One sentence. Table per client: Paid Mobius, Tasks done, Team hours est., Team cost est., AI, Margin, Per team hour. Card "Ledger names to match". Card "Team" (each person, tasks done, cost). | Paid = the Mobius Ledger month report over a service binding. Team time = each person's monthly cost and 160 hours split by their share of completed Asana tasks. AI = recorded run costs. | Cole only (OWNER_TABS, index.html:5413). Agency view only. | Pick a month. Read again. Set people's costs (modal). Match a Ledger payer name to a client. |
| Team workload (`workload`, agency.js:187) | A week grid: one row per person, columns Overdue + Mon to Sun, each task a chip that opens Asana. Filter by person. | Open Asana tasks with a due date in each brand's linked project, cached 30 minutes. | Team. Agency view only. | Filter. Read Asana again. Click a task to open it in Asana (leaves Locus). |
| Team scorecard (`scorecard`, agency.js:300) | Period switch (This week, Last 4 weeks, This month). Table per person: Cards moved, Ads launched, Files uploaded, Asana tasks, Locus tasks, Test win rate, Changes asked, On time, Cole's rating. A row opens a sheet with every item behind the numbers and a 1 to 5 star weekly rating with a note. | Production cards, launches, versions, Asana, Locus tasks, test results, review notes, `p` rating rows. | Cole only. Agency view only. | Change period. Open a person. Rate their week. Clear a rating. |

### 1b. Agency settings (profile menu > Agency settings; or Settings while in Agency view). SET_SECS index.html:3698, renderSettings index.html:11872

| Section | Cards | Data | What you can do |
|---|---|---|---|
| Clients (`brands`) | The season tab (rename, hide). Roll-up sentence + 4 tiles (Brands, Daily brief on, Internal only, No Triple Whale shop). "+ New client" and "+ Add a brand". One collapsible row per brand holding ALL of that brand's settings (The brand, Ads rules, Slack and sending, Data and costs, Fix it). Unmatched Shopify stores notice. Client logins card (every client email, brands, invited, last sign-in, Copy invite link, Resend, Remove, See Locus as a client). | `/api/connections`, `/api/slack-channels`, Meta accounts, `/api/clients`. | Start a new client. Add a brand from a visible Meta account. Edit every brand setting inline. Open Retainer billing (Stripe) per brand. Archive a brand. Invite or remove a client login. Preview as a client. |
| Integrations (`connections`) | Top notice (N things to look at). "Mobius's own" cards grouped Data / Work / AI and creative / Lucky only. "Every brand" grid (11 columns). "Ask clients for what is missing" (one connect link per client, Copy link, Copy message, Check now, "Your turn" key boxes). A drawer per card: what Locus gets, state, steps, pick list. | `/api/integrations`, `/api/ask/connect`. | Open a card, follow steps, pick an account from a list, paste a key, copy the client connect link. |
| Team and access (`team`) | Explainer bullets. Table: Person (email only), Admin or Viewer, Brands they see, Remove. Invite someone. | `/api/team`. | Change role, limit brands (Cole only), remove, invite. |
| Shared links (`links`) | Every public link made from an Export menu: who made it, opens, expiry. | `/api/snapshots`. | Copy, turn off. |
| Slack and sending (`sending`) | Morning posts go out at (hour). The morning card (on/off, test minimum line). Where the drafts post (channel). What the client gets each day (short or full). Who client messages come from. Acting on a draft from inside Slack. | `/api/brief-time`, `/api/settings`. | Set the hour, switches, channel, style. Preview this morning's card. |
| Ask Locus (`strategist`) | AskUI settings card (what Locus knows about Mobius, how it thinks). Where it posts the Monday briefing (a raw channel id box). Then strategist.js cards: Who can use Locus in Slack, How it thinks (Smart / Quick / Deep), What it remembers (per brand, editable, history), Skills, What it reads in Slack, Monday account review, What it costs (30 days). | `/api/ask/settings`, memory, skills, index, usage, review. | Edit instructions, model, memory facts, skills, the Slack index, the Monday review switch. |
| Data and jobs (`system`) | Is every brand's data complete (button to the Data health page). Are the automatic jobs running (schedule health). Creative formats (Fetch missing formats). | `/api/schedule-health`, `/api/data-health`. | Open the data check. Run the format fetch. |
| Your profile (`profile`) | Who you are, the morning line switch. | hero.js profileCard, `/api/me/prefs`. | Switch the morning Slack line. |
| Data health (page `health`, index.html:8409) and Costs (page `costs`, index.html:8636) | Whole pages reached from buttons inside Settings. Not in any rail group. | `/api/data-health`, `/api/costs`. | Re-pull, repair. |

### 1c. Brand settings (rail foot "Brand settings" with a brand picked). BRAND_SECS index.html:3716

| Section | What it holds |
|---|---|
| About the brand | Name, time zone (read only), currency (read only), Retainer billing button (Stripe modal), Archive this brand. |
| Integrations | That brand's cards grouped Ads, Store, Website, Email and SMS, Work. |
| Goals and ad rules | Ad goal (CPA, CAC, ROAS or CPL) with break-even, Meta's own and the store's number beside it; goal per platform; guardrails; daily ad call rules; new test rules (loadGoals index.html:12125). |
| Slack and sending | Internal channel, client channel, Review before sending, Daily brief on/off, table "Every automatic post for this brand". Team only. |
| Stock and factories | Supply settings (supply.js:996). |
| Social | Social on/off, watched brands. |
| Data and costs | Is the data complete, margin override, Costs (expenses.js: cost sources + custom expenses), Fix it (Sync now, Re-pull 430 days, Re-pull 120 days attribution, Sync cohorts). |
| Client access | Client logins for this brand (clients.js card). |
| Your profile | Same card as above. |

### 1d. New client flow (profit/newclient.js, worker account-health/worker/src/newclient.js, contract.js, calendly.js, frame.js)

- Entry points: Agency settings > Clients > "+ New client" (index.html:12269); the brand picker's "+ New client" (index.html:2312), which only opens the Clients section, not the form.
- Modal 1, the form (newclient.js:96): Brand name, Website, Client name, Client email, Monthly retainer, Start date, Creative strategist, Media buyer, Video editor, Graphic designer (chips from Asana), "Edit the team list", a "Connect Frame" notice when Frame is off.
- Modal 2, the setup list (newclient.js:283): 8 automatic steps, each with Run or Retry: Asana project, Onboarding link, Google Drive folder, Slack channels (two private), Frame project, Summary for the team, Ledger, Form pre-filled from their website. Then a Meta block (pick their ad account, Connect). Then a strategy call line (Calendly webhook). Then the numbered sends: 1 Welcome email (editable, sends from Cole's Gmail, also invites to Asana and Drive), 2 First invoice (Stripe subscription, Check if paid, Billing day), 3 Agreement (fields, "Anything different" AI rewrite, Preview, Send for signature, change before signing, amend after signing), 4 Their Locus login (Invite to Locus). "Still by hand": the Shopify collaborator request. Remove this client.
- Retainer billing modal (newclient.js:516): for any brand. Shows the Stripe subscription, amount, billing day, next invoice; moves the billing day with a preview.
- Where an unfinished setup shows: Agency view Home (command center "pending", command.js). (live) Veterinary Formula: 7 of 9 done, First invoice and Agreement left, 6 days old.

### 1e. Ask Locus (the assistant)

- Doors: the ask bar in the top bar (Ctrl+K), the phone bar's Ask tab, a card on Overview, Slack mentions and DMs. Engine: ask/engine.js + account-health/worker/src/strategist.js (1,944 lines) with strattools.js, stratdata.js, stratmake.js, stratmem.js, alerts.js, askschedule.js.
- (code) About 70 tools. Reads: any Locus route (locus_get), Slack search and threads, store SQL, the Ledger (ask_ledger), web. Writes as Apply cards: set_goals, set_brief_time, move_billing_day, create_brief, fill_brief, make_asana_tasks, calendar dates, draft_report, save_dashboard, create_alert, schedule_question, studio_batch, Frame moves and comments, log_change, undo_change. Memory: remember, recall, forget, save_skill.
- askextra.js: Pin a chart to a dashboard, scheduled questions and alerts (now drawn on Reports > Dashboards), the old "What moved" switch.
- A client login: its own chats only, capped at $2 of questions a day (clients.js:15, index.html:12993).

### 1f. Search (the ask bar doubles as the command palette, index.html:6287 to 6345)

Finds: pages (every NAV tab, Meta levels, Settings, How to use Locus), brands (Switch to), open tasks, Production cards, Meta campaigns and ads by name (3+ letters, `/api/hub/find`), a pasted link or image (Save as inspiration), else "Ask Locus". Arrow keys, Enter, Esc.

### 1g. Phone bar and More sheet (profit/phone.js, index.html:2402)

Bar: Today, Ads, Ask, Clients, Money, More. More opens a bottom sheet: the client picker, "Go to" (every rail destination not in the bar, then Tools and Brand settings), theme, and the profile menu items.

### 1h. Other owner surfaces touched by this area

- Agency view Home = the command center (profit/command.js): every brand as a row with reasons (results off goal, launch cadence, fatigue, Day check, setup gaps, Asana overdue and stuck, new clients in setup, alerts) and one AI read. This is the closest thing to a client health view today.
- Profile menu (index.html:2355): Agency settings, Clients, Team and access, Your profile, How to use Locus, Use the old Locus for now, Install, Sign out.

---

## 2) Per view

### Agency view (S.act = all)

- Tools shows: Platform status, Guide, Agency economics (Cole), Team workload, Team scorecard (Cole). Calculators is hidden (tabScope('calc') is 'client', index.html:5417 to 5425), yet the Tools rail button's target is `calc` (index.html:2349); navGo picks the first allowed tab instead.
- Settings button opens Agency settings. Rail label still reads from `railSetLbl`.
- Search lists every page including one-brand pages; picking one switches the view to the last client (show()).

### One brand picked (team)

- Tools shows only: Calculators, Platform status, Guide. Agency economics, Team workload and Team scorecard vanish (AGENCY_ONLY, index.html:5414). Nothing on screen says they exist or where they went.
- Settings = that brand's 8 sections + Your profile, with a small note linking to Agency settings.
- Search still offers "Agency economics" and "Team workload"; picking one flips the whole app to Agency view.

### Client login

- Tools shows: Calculators, Platform status, Guide (client steps only). Economics, workload, scorecard are blocked on the server too (agency.js:9, brandguard).
- Settings = brand sections minus "Slack and sending" (index.html:11880) + Your profile. Profile menu shows only Your profile, How to use Locus, Use the old Locus, Sign out (index.html:5457).
- Ask Locus: own brand only, daily cap.

### Shown in the wrong view, or wrongly shown

1. (code) Platform status for a client draws the "Locus itself" smoke check card. `/api/smoke` is not on the client allow list (brandguard.js has no smoke rule), so the card will read "The check did not answer: ..." with the agency refusal text. A client should not see our internal health check at all. UNVERIFIED on a real client session.
2. (code) A client's Brand settings still lists "Stock and factories", "Social" and "Client access" (only `slack` is filtered, index.html:11880, although the comment above it says stock setup is left out). Client access for a client is odd: it is the list of their own colleagues' logins. UNVERIFIED how each renders for a client. CORRECTED by the verifier: Stock and Social for a client are ON PURPOSE, not a leak. brandguard.js:355 to 386 and 453 to 483 let a client change its own stock rules, factories, buys and makes, and switch Social on (Cole 2026-10-12: "buying and stock changes is literally a brand thing"). Only the code comment at index.html:11877 is stale. Client access is the one real question: `GET /api/clients` is not on the client allow list (only `/api/clients/me`), so that section likely errors or is empty for a client.
3. (code) Platform status, Calculators and the Guide are generic tools but sit beside Cole's private money and review pages in one "Tools" group. Agency business pages are in the same drawer as a ROAS calculator.
4. (code) "Use the old Locus for now, the old layout stays one more week" is still in the profile menu for the team and for clients (index.html:2360). It has been more than a week.
5. (code) Retainer billing (what a client pays Mobius, their Stripe card and invoice date) lives inside a brand's "About the brand" settings (index.html:12069). It is hidden for a client (`CL ? ''`), correctly, but it is agency money sitting in a brand form.
6. (live) Brands that are not real work show everywhere as active: The Golf Sock (paused, errors every hour), SpeedIn (no data), Harborline Supply (inactive test brand in the list).

---

## 3) Problems

### 3a. Labels that confuse

| Where | Problem | Evidence |
|---|---|---|
| "Clients" | Means three things: the rail group (Meetings, Tasks, Requests), the profile menu item (every brand + New client), and the picker caption "Client". | index.html:2330, 2356, 2307 |
| "Tools" | A junk drawer. It holds calculators, an outage monitor, the manual, and Cole's P&L of the agency. The hover title says only "Calculators, platform status, the guide". | index.html:2349, 5310 |
| "Platform status" vs "Pulse" | The page title says Platform status, the body and errors say Pulse ("Pulse did not answer", "Pulse reads every 5 minutes"). The footer says "Slack alerts and client fan-out stay on the Pulse page", which no longer exists. | desk.js:1332, 1350, 1385 |
| "Calculators" vs "Scenarios" | The tab is Calculators, the load error and file call it Scenarios. | index.html:6382 |
| "Guide" vs "How to use Locus" | Tab says Guide, page title and profile menu say How to use Locus. Two doors, two names. | index.html:5310, 6529, 2359 |
| "Ask Locus" / "Locus" / "the assistant" / "Strategist" | Four names for one thing across Settings, clients.js copy and code. The settings section is "Ask Locus", its menu hint says "Locus", client copy says "the assistant". | index.html:3703, 2355; clients.js:13 |
| "Integrations" vs "Connections" | Section key and old copy say Connections; the task brief itself calls it Connections. The page says Integrations. | index.html:3700, 12629 |
| "Data and jobs" / "Data and costs" / "Data health" / "Costs" | Four near-identical names. Data health and Costs are full pages with no rail home; they are reached only by buttons inside Settings. | index.html:3704, 3709, 3722 |
| "Agency economics" | Accurate but cold. Cole thinks "what does each client pay me and what do I keep". | index.html:3676 |
| "Team workload" | It is "what is due in Asana this week", not workload or capacity. | agency.js:222 |
| Brand settings "About the brand" | Holds Retainer billing and Archive. Neither is "about". | index.html:12065 to 12071 |
| Integration notes | Notes still point at old menu paths: "Store > Website", "Store > Search", "Store > Customers". Under the current menu these are Money > Site, Search, Customers. | (live) `/api/integrations` notes; integrations.js |
| Rail hover titles | Out of step with NAV4: Ads omits Updates; Make lists "Creators" which is not a tab; Clients says "Client call" where the tab says "Client meeting". | index.html:2325 to 2330 vs 5303 to 5310 |

### 3b. Pages with no purpose line

- (code) Agency economics, Team workload and Team scorecard strip the purpose line on purpose: `head = H.pageHead(...).replace(/<p class="ph-sub">...)` (agency.js:19). The purpose text exists in TAB_PURPOSE (index.html:3676 to 3678) but is only inside the "..." menu.
- (code) TAB_PURPOSE has no entry at all for: guide, morning, month, requests, calls, tasks, ccall, production, library, inspo, adupdates, channels, campaigns, adcreative, changes, website, search, warlive, warplan (index.html:3648 to 3696). In my area that is the Guide. The others belong to other audits but the gap is the same table.
- (code) Settings sections do have a one-line hint each (SET_SECS, BRAND_SECS). Good.

### 3c. Duplicates

- The Guide is in Tools and in the profile menu.
- Client logins is in Agency settings > Clients (all brands) and in Brand settings > Client access (one brand). Fine as two scopes, but the names differ ("Client logins" vs "Client access").
- "Slack and sending" exists at agency level and at brand level with the same name. A brand's row inside Agency settings > Clients repeats the whole brand settings form, so every brand setting has two homes (Agency settings > Clients > row, and Brand settings).
- Overdue and stuck Asana work appears in three places: the command center, Team workload, My work. None of them include Locus Production cards consistently.
- Scheduled questions and alerts are drawn on Reports > Dashboards, but the settings card code for them is still in askextra.js with a comment that it moved (index.html:13044 to 13045).
- Team roster is kept in four separate lists: `/api/team` (who can sign in), `agencyPeople` (costs, keyed by Asana id), `checkinPeople` in checkin.js:405 (Slack ids, hard coded defaults), and the scorecard roster. (live) They disagree: see 3f.

### 3d. Too long, and how to split

- Agency settings > Clients: one page holds the season tab card, the roll-up, two add buttons, 12 brand rows each expanding to about 13 settings in 5 groups, the unmatched Shopify notice, and the Client logins table. Split into sub tabs: **Clients** (list only: name, status, retainer, logins, health) | **Client logins** | **Season tab** (or move it to Calendar). Stop expanding the full brand form here; a row click should open that brand's Brand settings.
- Agency settings > Integrations: Mobius's own (16 cards) + the every-brand grid + the connect links + drawers. Split: **Mobius's own** | **Every brand** | **Ask clients**.
- Agency settings > Ask Locus: about 9 cards (instructions, Monday channel, who in Slack, model, memory, skills, Slack index, Monday review, cost). Split: **How it thinks** | **Memory and skills** | **Slack** | **Cost**.
- Agency settings > Slack and sending: 6 cards. Split: **Timing** | **What gets posted** | **Who it posts as**.
- Guide: the SOP (Monday timeline, week, three calls) plus three role blocks plus tours on one scroll. Split: **How we work** | **Your role** | **Tours**.
- Calculators: already a Leads / ROAS switch, but each side stacks 6 to 8 cards. Fold "The receipt", "What this assumes" and "What has to be true" behind one "Show the math" toggle.
- Brand settings > Goals and ad rules: 4 dense cards. Acceptable, but the daily call rules and new test rules could fold under "Advanced".

### 3e. Dead, stale or half-built

1. (code) The Guide's role steps describe the menu from early October. Examples at index.html:6479 to 6520: "Home, Day check" (now Today), "Ads, Today" (now Ads > Calls), "Make the change in Ads Manager, then press Done" (changes now go through Locus), "Set Result in Asana", "Write the brief in Asana", "Creative, AI ads" (now Make > Studio), "Customers (under Store)" (now Money), "Meetings (under Work)" and "Tasks (under Work)" (now Clients), "Production (under Work)" (now Make > Pipeline). A new hire following this page gets lost.
2. (code) sop.js still says "Work > Meetings > Run a call" (sop.js, CALLS). The group is now Clients.
3. (code) Ask Locus intro example: "what did we tell Galway last Monday?" (index.html:12999). Galway is not a client any more.
4. (code) "Use the old Locus for now ... one more week" still offered (index.html:2360).
5. (code) Platform status footer points to a Pulse page that was retired on 2026-11-06 (desk.js:1385 vs pulse.js:1).
6. (code) "Where it posts the Monday briefing" is a raw text box for a channel id "starts with C0" (index.html:13029), while every other channel setting is a picker. And the Monday review is (live) switched off (`mondayReview: {off: true}` in schedule-health).
7. (code) BY_HAND in New client still lists "Send the Shopify collaborator request" (newclient.js:31) as a plain bullet. CORRECTED by the verifier: it IS tracked elsewhere. The worker posts a Slack card with an "I sent the request" button (worker newclient.js:1085 to 1141, step `shopify_ping`), and the "You need to do" card on Morning (profit/todo.js, `/api/ask/todo`) has the same button. The real problem is that the setup modal does not show that state, so the same step looks untracked there.
8. (code) Two TOURS objects (index.html:3856 and 4957). The first is the old layout's. Tours exist for 11 pages only; none for Tools pages, Settings sections, New client or Ask Locus.
9. (code) ROLE_TABS, ROLE_HOME, applyRole, TAB_WHO, whoChip (index.html:3774 to 3792): the role filter was removed on 2026-10-08 ("whoChip = () => ''", applyRole is a no-op) but the tables and the click handler remain. Dead weight that still reads like a feature.
10. (live) TikTok app: "No TikTok developer app yet". The TikTok tab and Integrations card exist but direct TikTok is off for every brand.

### 3f. Bugs and wrong numbers (live data unless marked)

1. **Agency economics counts client people as team.** (live, `/api/agency/economics?month=2026-11`) The "people" list includes "nick@melch.media" (6 Party Patch tasks) and "Ice and Gold" (1 task), each given 160 hours. That is why Party Patch shows 177.5 team hours and Ice & Gold 310.3 hours and "$8 per team hour". Anyone who finishes OR moves a task in a client's Asana project is treated as a Mobius employee (worker agency.js `doneFor` and the `peopleOut` merge of `seen`, about lines 108 to 121 and 209 to 216). Verifier note: only HOURS inflate for these people, not team cost, because cost is added only when a cost is set.
2. **Hours are always a full month.** (live) November "so far" shows 1,439.9 team hours, which is 9 people x 160. A partial month still spreads 160 hours per person, and people with no finished tasks are still spread. October shows Lucky at 337.9 hours and $14.80 an hour. "Per team hour" is not usable.
3. **Cole's own time costs $0.** (live) Cole Wetzler: cost null, "set: false", yet 45 tasks this month. CORRECTED by the verifier: "Rob Havemeyer" in the people list is not unpaid staff. He is a VetriPaws and SpeedIn client login (live `/api/clients`), so he is a third client-side person in the list, like nick@melch.media and "Ice and Gold". Margin is overstated for every brand Cole works.
4. **The one-sentence read is wrong mid-month.** (live) "VetriPaws and Lucky Golf cost more in AI than they pay" only because their November retainer has not landed in the Ledger yet. The rule (agency.js:29) does not know an invoice is simply not due.
5. **Unpaid or unmatched retainers look the same as "client pays nothing".** (live) Dartee shows $0 paid in October and $2,500 in November; Lucky $5,000 in October and $0 so far in November; Party Patch $0, VetriPaws $0 so far. "unmatched" is empty, so the page cannot tell Cole whether Dartee's October was late, missed or booked under another name. There is no "expected vs received" column.
6. **New clients are invisible as revenue.** (live) Dental Fresh and Veterinary Formula (Synergy, signed 11-13) show $0. Veterinary Formula's setup still has "First invoice" and "Agreement" not done after 6 days (`/api/command/work` pending). SpeedIn ($1,000 in October) and The Golf Sock have no November row at all.
7. **Asana sync is failing every hour for Grunk and Dartee.** (live, `/api/schedule-health` hourly.brandAsana) `D1_ERROR: variable number must be between ?1 and ?100 at offset 701`. A query binds more than 100 values. Their Production cards may be drifting from Asana.
8. **Other job errors nobody is told about in plain words.** (live) Veterinary Formula attribution backfill fails nightly with a UNIQUE constraint error. The creative "keyed" step fails with a Meta permission error (48 waiting). Weekly reports error for Dental Fresh, SpeedIn, The Golf Sock and VetriPaws ("no Triple Whale data"). The Golf Sock errors on Meta and Triple Whale on every sync although it is paused. The Settings card only counts the word "error" (index.html:12792 to 12798: "hourly: N errors") and does not name them.
9. **Ice & Gold has 10 Asana tasks carrying two ad numbers each** (live, `dup_gids`, for example 47 and 422). A numbering clash between two schemes.
10. **Team and access is nearly empty.** (live, `/api/team`) One member: radheshgowd@gmail.com, viewer. The table shows emails only, no names, no role titles, no last sign-in. Noma (gmail address in the scorecard) and Ravo (gmail) are not on the list. CORRECTED by the verifier: "nearly empty" is misleading. The table lists only OUTSIDE guests (`guest: true`). Anyone on the go-mobius-digital.com domain signs in as an admin without being listed (the empty state says so: "Only people on your domain, all admins", index.html:12541). So the real gap is that the page never shows the domain people at all: no list of who actually has access, no last sign-in. UNVERIFIED whether Noma and Ravo have domain addresses; if they only use gmail they are not on the guest list and cannot open Locus. Hamza has no email or Slack id in the scorecard roster.
11. **Scorecard is close to empty.** (live, this week) Every person shows 0 cards, 0 launches, 0 files, no win rate, no on time, no rating ever given (`n4: 0` for all). "uncredited: versions 9" means 9 uploads had no owner. The only non-zero column is Asana tasks due today. Monday afternoon explains some of it, but ratings have never been used.
12. **Team workload misses the makers.** (live) Only Cole (19, 9 late), Ahsan (15, 11 late), William (4) and "Not assigned" (9, 6 late) appear. Noma and Ravo have no dated Asana tasks, so they show nothing. Locus tasks and Production cards are not counted. Every chip opens Asana.
13. (code) Calculators is hidden in Agency view but is the Tools button's target; Agency pages are hidden under a brand. See section 2.
14. (code) The phone More sheet filters with `BAR = ['home','ads','work','store']` (phone.js:21), but under the current menu the bar's groups are renamed to `today` and `money` at load (index.html:3236). So Today and Money are listed again in More. UNVERIFIED on a device.
15. (code) The brand picker's "+ New client" opens the Clients settings section, not the form (index.html:2312, 3193). Two more clicks.
16. (live) 4 of 16 client logins have never signed in: Brad and Nick (Grunk), James (Dartee), Makenna (Yak). Chris (Party Patch) last seen Nov 4, Floyd (Bonk) Nov 5. Dental Fresh and Veterinary Formula have no login. The Clients card shows last sign-in per row but nothing rolls it up.

### 3g. Empty states

- Economics, workload and scorecard all have plain empty and error states with a Try again button. Good.
- Team and access with nobody invited reads "Only people on your domain, all admins." Clear.
- Calculators with no brand: not reachable in Agency view, so no empty state needed.
- New client with Frame off shows a clear warning with the fix.
- Missing: Agency economics has no state for "this client's invoice is not due yet" or "new client, first invoice not sent".

---

## 4) Data we have but do not show, and work still done outside Locus

### 4a. Data Locus already holds or can read, not shown where the owner needs it

| Data | Where it is today | Not shown |
|---|---|---|
| Each client's Stripe subscription: amount, status, card on file, billing day, next invoice date and amount, cancel_at | (live) `/api/new-client/billing?act=` answers for any brand, but CORRECTED by the verifier: it only has data where Locus knows the Stripe subscription (a New client run, or an id pasted once into `settings.stripeSubs`). Live today Dartee, Lucky and Grunk all return `sub: null, known: false`. Bonk (the first writer's read): $5,000 a month, active, card on file, bills the 13th. So most older clients need their subscription id linked before any retainer table can work. | Only inside a modal behind "Billing day". No table of all retainers, no MRR, no "next 30 days of invoices", no failed or past-due flag. |
| Signed agreement: who signed, when, start date, term, payment terms, amendments, version history | `p_contract` (contract.js:119), `vars_json` has start_date and term. | Only inside the New client modal. No contract list, no renewal date, no "term ends in 30 days". |
| Client engagement: last sign-in and last seen per client login | (live) `/api/clients`. | A column per row only. No "clients who have not opened Locus in 14 days". |
| Client asks and how fast we answer | Requests, Slack index (22 pages indexed hourly), meetings. | No response-time or open-asks number per client. |
| Results vs goal per client | The command center reasons, goals, MER floor. | Not combined with money paid, engagement and overdue work into one client health score. |
| Per person: role, Slack id, Asana id, email, cost, brands | Four separate lists (see 3c). | No single Team page. Cost is edited in a modal on Economics, access on Settings, check-in roles in code. |
| AI cost by tool and by client | (live) Economics rows carry strategist, ideas, studio, tagging, client_ask. | Only as a hover tooltip on one number. `ai_unassigned` ($24.72 in October) is a tile sub-line. |
| Job failures | (live) `/api/schedule-health` is detailed. | Counted, not named. Nothing posts "Grunk and Dartee Asana sync failing" to Cole. |
| New client setup progress | `p_newclient.steps_json`, the command center "pending". | No onboarding board: which client is at which step, days in setup, what the client still owes (the onboarding link is 7 days overdue for both Synergy brands, live). |
| Calendly strategy call bookings | calendly.js webhook. | Only ticks a box in the setup list. |
| The Mobius Ledger (Cashew): income, expenses, the $35K Lucky loan | Read through a service binding and by `ask_ledger`. | Economics shows only income by payer. Agency overhead (software, contractors not on the people list) is not in the margin. |
| Shared public links | Agency settings > Shared links. | Not on the brand it belongs to. |
| Platform incidents | Platform status history. | Not marked on the charts of the days they hit (only Day check uses it). |

### 4b. Things a person still does outside Locus (in this area)

| Task | Tool today | Evidence |
|---|---|---|
| See all retainers, send a one-off invoice, chase a failed payment, change a retainer amount, cancel a subscription | Stripe dashboard | Only the first invoice and the billing day are in Locus (newclient.js:268, 516). "Send it from Stripe if you need one" is the page's own words (newclient.js:271). |
| Books: expenses, payroll, the loan, profit of the agency | Mobius Ledger (Cashew), a separate app | Economics reads one number from it. |
| Prospects: lead list, sales calls, proposals, follow-ups | Nowhere in Locus. Fireflies, Gmail, Calendly, memory. | No prospect or pipeline table in the repo (grep: no "prospect" record, no "pipeline" stage for sales). New client starts only after the deal is won. |
| Contract renewals and notice dates | Cole's head or calendar | No renewal date field or reminder. CORRECTED by the verifier: the word does appear. The agreement text itself says the term is "one (1) month, renewing month to month" by default and auto-renews unless either side gives 7 days notice (contract.js:56, 70), and the form has a Term field (newclient.js:192). So for most clients "renewal" is monthly and the useful dates are the notice window and any custom longer term. Nothing reads `vars.term` back out. |
| Team tasks and due dates | Asana (workload chips open Asana; economics and scorecard depend on Asana completions) | agency.js:207. |
| Team hours | Not tracked. Estimated from Asana task counts. | agency.js:18. |
| Hiring, contractor rates, who is at capacity | Nowhere | No capacity or hours-available field beyond a flat 160. |
| Shopify collaborator request for a new client | Shopify partner dashboard by hand | newclient.js:32. |
| Clarity token, Klaviyo key creation after the client invites us | Those tools by hand, then paste into Locus ("Your turn") | connect.js:9 to 11. |
| TikTok direct connection | Not possible yet (no developer app) | (live) integrations. |
| SOPs beyond the call playbook (how to launch, how to QA a batch, how to onboard a creator) | Claude skills (/buy, /launch, /trybe), memory notes, Cole's head | sop.js holds only the weekly rhythm and calls. Ask Locus "Skills" holds some, hidden in Agency settings > Ask Locus. |
| Rating people, 1:1 notes, reviews | The scorecard has stars and one note per week; never used (live). No 1:1 notes, no goals per person. | agency.js:345. |
| Team sign-in list hygiene (remove Ahsan from accounts he no longer runs) | By hand, tracked in a memory note | Team and access has brand limits but no "what does this person still have access to outside Locus". |

---

## 5) Recommendations

Size: S = under a day, M = a few days, L = a week or more.

### Rename

| # | Change | Why | Size |
|---|---|---|---|
| R1 | Rail group "Clients" (Meetings, Tasks, Requests) becomes **"Team"** or **"Work"**; keep the word Clients for the list of brands only. | One word, one meaning. Today Clients means three things. | S |
| R2 | "Agency economics" becomes **"Client profit"** ("What each client pays us and what we keep"). | Says the question it answers. | S |
| R3 | "Team workload" becomes **"Due this week"** until it measures real capacity. | It is an Asana due list, not workload. | S |
| R4 | "Platform status": remove every "Pulse" word from the page and fix the footer. | Pulse was retired on 11-06. | S |
| R5 | Pick one name for the assistant: **"Ask Locus"** everywhere (settings, client copy, Slack). | Four names today. | S |
| R6 | "Data and jobs" becomes **"System health"**; brand "Data and costs" becomes **"Numbers check"**. | Four look-alike names today. | S |
| R7 | "Guide" becomes **"How we work"** and holds the SOPs; the click-by-click help becomes tours on each page. | Cole asked for SOPs; the current Guide is a stale menu map. | S |

### Move

| # | Change | Why | Size |
|---|---|---|---|
| M1 | Create a rail group **"Agency"** (Agency view only, Cole and admins): Clients, Money, Team, Pipeline, SOPs. Move Client profit, Due this week and Scorecard out of Tools. | Agency business pages should not hide in a tool drawer, and should not vanish silently when a brand is picked. | M |
| M2 | Tools keeps only Calculators and Platform status. Show Calculators in Agency view too (brand picker inside the page). | Tools becomes honest and small. Fixes the hidden default tab. | S |
| M3 | Move Retainer billing out of "About the brand" into Agency > Money (and keep a read-only line on the client row). | Agency money does not belong in a brand form. | S |
| M4 | Move "The season tab" card out of Clients into Calendar settings. | It is not about clients. | S |
| M5 | Give Data health and Costs a real home (System health sub tabs) instead of orphan pages behind buttons. | No rail path today. | S |
| M6 | "+ New client" in the brand picker opens the form directly. | Saves two clicks. | S |
| M7 | Put the Guide in one place (profile menu or the new Agency > SOPs), not two. | Duplicate door. | S |

### Merge

| # | Change | Why | Size |
|---|---|---|---|
| G1 | One **Team** page: per person name, role, email, Slack, Asana id, sign-in status and last seen, brands, monthly cost, hours available, check-in role. Replaces Team and access, the "Set people's costs" modal, and the hard coded lists in checkin.js. | Four rosters disagree today; non-employees leak into costs. | M |
| G2 | Agency settings > Clients stops embedding the full brand form. A row shows status and opens that brand's Brand settings. | Removes the two-homes problem and most of the page length. | M |
| G3 | Merge "Due this week" with Locus tasks and Production cards so one grid shows everything a person owes, opening inside Locus. | Workload misses Noma and Ravo entirely and sends people to Asana. | M |
| G4 | Merge overdue and stuck signals (command center, workload, My work) on one source. | Three slightly different lists. | M |

### Split

| # | Change | Why | Size |
|---|---|---|---|
| S1 | Sub tabs inside Agency settings sections as listed in 3d (Clients, Integrations, Ask Locus, Slack and sending). | Pages too long. | M |
| S2 | Guide into How we work, Your role, Tours. | One long scroll. | S |

### Remove

| # | Change | Why | Size |
|---|---|---|---|
| X1 | "Use the old Locus for now" menu item and the v3 rail markup. | Past its date; confuses clients. | S |
| X2 | Dead role-filter code (ROLE_TABS, ROLE_HOME, applyRole, TAB_WHO, whoChip) and the first TOURS object. | No effect on screen; misleads the next builder. | S |
| X3 | The smoke check card for client logins on Platform status. | Clients see an internal error. | S |
| X4 | Client access only, from a client's settings list (or make it a read-only "who on your team can sign in"). Keep Stock and factories and Social: clients are meant to set those (verifier correction). Confirm on a client session first. | Wrong view. | S |
| X5 | Archive The Golf Sock, SpeedIn (if not live) and Harborline Supply properly so they stop syncing and erroring. | They produce hourly errors and empty report failures. | S |
| X6 | The Galway example in the Ask intro. | Stale. | S |

### Fix (bugs)

| # | Change | Why | Size |
|---|---|---|---|
| F1 | Client profit: count only people on the Team list; drop client-side Asana users. | Party Patch and Ice & Gold hours are inflated by 160 each. | S |
| F2 | Client profit: pro-rate the current month, and do not spread hours for people with no work. Or replace "per team hour" with "share of team effort %" until real hours exist. | 1,440 hours on day 23 is not believable. | S |
| F3 | Client profit: require Cole's cost (or mark margin "before owner time"). | Owner time is free today. | S |
| F4 | Client profit: add Expected (the Stripe subscription amount) beside Paid, with states Paid, Due on the 13th, Late, No subscription. Fix the sentence rule so "not billed yet" is never "costs more than it pays". | Dartee October $0 is unexplained; the read is wrong mid-month. | M |
| F5 | Fix the Grunk and Dartee Asana sync query (more than 100 bound values) and the Veterinary Formula attribution backfill conflict. | Failing every hour and every night. | S |
| F6 | System health names each failing job in words and posts a daily line to Cole when something has failed twice. | Today it only counts errors. | S |
| F7 | Rewrite the Guide steps to the current menu and add a test that every step's page still exists under that name. | The manual teaches the October menu. | S |
| F8 | Add the missing purpose lines (TAB_PURPOSE gaps) and stop stripping them on the three agency pages. | Cole's "pages do not say what they are for". | S |
| F9 | Monday briefing channel: use the channel picker. | Raw id box. | S |
| F10 | Phone More sheet: update BAR to the current group keys. | Today and Money listed twice. | S |
| F11 | Update integration notes and rail hover titles to current menu names. | Point at pages that moved. | S |
| F12 | Search: add Settings sections ("Client logins", "Goals and ad rules", "Integrations"), "New client", people and client contacts; tag agency-only results "switches to Agency view". | These are the things Cole cannot find. | S |

### Build new (the owner layer; the WelLTV-style agency side)

| # | Build | What it gives Cole | Size |
|---|---|---|---|
| B1 | **Agency > Clients: one row per client with a health score.** Columns: retainer, paid this month, margin, months as a client, contract end, results vs goal, last client sign-in, open asks, overdue work, last meeting. A green, amber, red score from those, with the reason in words. | The one screen that answers "who is at risk and who is happy". All inputs already exist (Stripe, p_contract, goals, `/api/clients`, requests, command center). | M |
| B2 | **Agency > Money: retainers and invoices from Stripe.** MRR, each subscription with status, card on file, next invoice, the last 6 invoices paid or failed, upcoming 30 days, past due in red. Actions: send a one-off invoice, change the amount, move the day, pause, cancel (each with a confirm). | Stops the trips to Stripe; makes "Dartee paid $0 in October" impossible to miss. Read side exists per brand (`billing`), but needs a list endpoint AND each older client's Stripe subscription linked first (live: Dartee, Lucky, Grunk are not known to Locus). Simplest: list every active Stripe subscription once and match by customer email or name. | M |
| B3 | **Contracts and renewals.** A list from p_contract: signed date, start, term, renewal or end date, notice window, amendments, the signed copy. A reminder 45 and 14 days before a term ends, and a "Renew" action that sends an amendment. | No renewal tracking exists anywhere. | M |
| B4 | **Agency P&L.** Client income minus team cost, AI, software and contractors from the Ledger, by month, with the trend. Client profit becomes its detail table. | Margin today ignores overhead. | M |
| B5 | **Pipeline of prospects.** Stages (Lead, Call booked, Proposal sent, Verbal yes, Signed, Lost) with value, next step and date. Calendly bookings and Fireflies sales calls create or update a card. "Won" opens New client with the fields filled. | The business has no top of funnel in Locus. | L |
| B6 | **Capacity.** Hours available per person per week vs hours planned (from Production cards and tasks with an estimate), per brand. A line per person: free, full, over. A "can we take another client" answer and a hiring trigger. | Nothing measures capacity; the 160-hour guess drives every margin. | L |
| B7 | **Onboarding board.** Every client in setup as a row of steps (ours and theirs), days in setup, what is stuck, one button per step. Includes the "by hand" items as tickable steps. | Today it is a modal plus one line on Home. Veterinary Formula has sat 6 days with invoice and agreement unsent. | M |
| B8 | **SOP library.** A real page of SOPs (launch, buying call, creator graduate, client update, onboarding, QA) that Ask Locus skills and the Claude skills read from, each with owner and last reviewed date. | SOPs are scattered across sop.js, Ask skills, Claude skills and memory. | M |
| B9 | **People: reviews and 1:1 notes** on the Team page, on top of the existing weekly stars. | The scorecard has never been rated; give it a reason to be opened (a Friday prompt to Cole). | S |
| B10 | **Client engagement nudge.** A weekly line to Cole: clients who have not opened Locus in 14 days, logins never used, brands with no login. | (live) 4 of 16 logins never used; Synergy has none. | S |

### Suggested order

1. Fix the wrong numbers and failing jobs (F1 to F6). Cole should not read Client profit until then.
2. Renames and the Agency rail group (R1 to R7, M1, M2). Cheap, and it answers "agency and client views are mixed".
3. Clients health table and Money from Stripe (B1, B2). These two make Locus the place Cole runs the business.
4. Team page merge and contracts (G1, B3), then the onboarding board (B7).
5. Pipeline and capacity (B5, B6) last; they need new data, not just new screens.

---

## Verification

Second pass by a skeptic, 2026-11-23. Read-only. Each claim was re-checked against the repo (code) or re-pulled from the live API as Cole (live). Wrong statements were fixed in place above and are marked "CORRECTED by the verifier".

### Confirmed

| Claim | Verdict | Evidence |
|---|---|---|
| Tools tabs and who sees them (NAV4.tools, OWNER_TABS, AGENCY_ONLY) | CONFIRMED (code) | index.html:5310, 5413, 5414 |
| Calculators hidden in Agency view while the Tools button targets `calc` | CONFIRMED (code) | `calc` is not in VIEW_BOTH (index.html:5415), button index.html:2349, navGo falls to the first allowed tab (5375) |
| Agency pages vanish under a brand with no hint | CONFIRMED (code) | tabInView, index.html:5418 to 5425 |
| Purpose line stripped on Economics, Workload, Scorecard | CONFIRMED (code) | profit/agency.js:18 (`head` removes `ph-sub`) |
| TAB_PURPOSE has no `guide` entry (and the other listed gaps) | CONFIRMED (code) | keys at index.html:3648 to 3699 |
| Smoke check card drawn for a client, `/api/smoke` not on the client allow list | CONFIRMED (code), UNVERIFIED on a client session | desk.js:1379, 1388, 1397; no smoke rule in brandguard.js |
| "Use the old Locus for now" still in the menu, shown to clients too | CONFIRMED (code) | index.html:2360, 5457 |
| Pulse wording and the dead "stay on the Pulse page" footer | CONFIRMED (code) | desk.js:1332, 1350, 1385 |
| Guide steps teach the October menu | CONFIRMED (code) | index.html:6481, 6482, 6505, 6512 to 6516 |
| sop.js still says "Work > Meetings" | CONFIRMED (code) | sop.js:32, 50, 117 |
| Galway in the Ask intro | CONFIRMED (code) | index.html:12999 |
| Role filter is dead code | CONFIRMED (code) | index.html:3779 (`whoChip = () => ''`), 3789 |
| Phone More sheet lists Today and Money again | CONFIRMED (code), UNVERIFIED on a device | phone.js:20, 78 filters rail buttons by `home`/`store`; the v4 rail uses `today`/`money` (index.html:2322, 2324) |
| Brand picker "+ New client" opens the Clients section, not the form | CONFIRMED (code) | index.html:2312 (`data-me="clients"`) |
| Rail hover titles out of step (Ads omits Updates, Make lists Creators) | CONFIRMED (code) | index.html:2325, 2327 vs 5303, 5305 |
| Economics: client-side Asana users counted as people, 160 hours each | CONFIRMED (code + live) | live people list has nick@melch.media (6 Party Patch tasks) and "Ice and Gold" (1 task); Party Patch 177.5 h, Ice & Gold 310.3 h |
| Economics: no pro-rating, 1,439.9 hours on day 23 | CONFIRMED (live + code) | totals.hours 1439.9; HOURS_DEFAULT 160, no day math |
| Cole's cost unset, 45 tasks | CONFIRMED (live) | `cost: null, set: false, tasks: 45` |
| Sentence says "VetriPaws and Lucky Golf cost more in AI than they pay" | CONFIRMED (live + code) | exact sentence returned; rule is `ai_cost > revenue` with revenue 0 (worker agency.js `sentenceFor`) |
| Lucky $0, Party Patch $0, VetriPaws $0, Synergy brands $0 in November; `unmatched` empty | CONFIRMED (live) | rows above; ledger revenue 15,500 |
| Grunk and Dartee Asana sync failing with the D1 "?100" error | CONFIRMED (live) | schedule-health hourly.brandAsana |
| Veterinary Formula backfill UNIQUE error; creative "keyed" Meta permission error, 48 waiting; weekly report errors for Dental Fresh, SpeedIn, The Golf Sock, VetriPaws; Golf Sock errors on Meta and TW | CONFIRMED (live) | schedule-health nightly.twAttr, hourly.creative, reports, sync |
| Ice & Gold: 10 Asana tasks with two numbers | CONFIRMED (live) | `dup_gids`, 10 rows |
| Monday review switched off | CONFIRMED (live) | `mondayReview: {off: true}` |
| 4 of 16 client logins never signed in (Brad, Nick, James, Makenna); Chris last seen Nov 4, Floyd Nov 5; no login for Dental Fresh or Veterinary Formula | CONFIRMED (live) | `/api/clients` |
| No prospect or sales pipeline record | CONFIRMED (code) | "prospect" only appears as ad "prospecting", in the knowledge files and meeting text |
| No churn or health score anywhere | CONFIRMED (code) | "churn" only in the knowledge bundle and a word list in worker.js |

### Wrong or overstated (fixed in place)

| Claim | Verdict | What is true |
|---|---|---|
| "Nothing tracks whether the Shopify collaborator request was done" | WRONG | Tracked as step `shopify_ping` with an "I sent the request" button in Slack and on the Morning "You need to do" card (profit/todo.js, worker todo.js). Only the setup modal does not show it. |
| "Rob Havemeyer also unset" (read as unpaid staff) | WRONG | He is a VetriPaws and SpeedIn client login. Third client-side person in the people list. |
| "`/api/new-client/billing` works for any brand" | OVERSTATED | It answers, but live Dartee, Lucky and Grunk return `sub: null, known: false`. Locus only knows a subscription made by New client or pasted once. B1 and B2 depend on linking these first. |
| "grep: renewal has zero hits" | WRONG as written, right in substance | The agreement text auto-renews month to month with 7 days notice (contract.js:56, 70). No date is tracked or reminded. B3 should be "notice window and custom terms", not "term ends". |
| Stock and factories and Social are a wrong-view leak for clients | WRONG | Deliberate. Clients can change their own stock rules, factories and Social (brandguard.js). Only Client access is questionable. X4 was narrowed. |
| "Team and access is nearly empty ... two of five core people cannot open Locus" | OVERSTATED | The table shows only outside guests; domain people are admins and never listed. The real gap is that nobody can see who on the domain has access. |
| "Economics: completed Asana tasks" | SMALL FIX | Finished OR moved in the month (worker agency.js `workDay`). And only hours inflate for unset people, not cost. |
| Economics line refs "agency.js:18 to 23" and "agency.js:29" | WRONG LINES | Those are the header comment. The code is `doneFor` (about 108), the people merge (about 209) and `sentenceFor` (about 173) in the worker file. |

### Unverified by this pass

- Scorecard "close to empty" (live). The 4-week answer is large and does hold cards moved and launches, so the page is not empty over 4 weeks. The "this week, all zeros" read was on a Monday. Ratings never used: UNVERIFIED here.
- Team workload names (Cole 19, Ahsan 15, William 4). Not re-pulled.
- TikTok "no developer app yet", integration note wording, Veterinary Formula "7 of 9, 6 days". Not re-pulled.
- October numbers (Dartee $0, Lucky $5,000, SpeedIn $1,000). Only November was re-pulled.
- Whether `checkinPeople` has a settings screen. The setting exists in the worker (checkin.js); no screen was found by name in profit/, so the "hard coded defaults" wording may be right in effect.
- How Brand settings > Client access actually renders for a client login.

## Missed

Things in this area the first report did not list.

1. **"You need to do" card (profit/todo.js, worker todo.js, `/api/ask/todo`).** Built 2026-11-13 for Synergy. Every onboarding step that is on Mobius, per brand, worked out live, with a button for each (open setup, open a link, "I sent it" for Shopify, a paste box for a key, skip). Mounted on the brand Morning page and the Agency Morning board. Team only. This is already half of the proposed onboarding board (B7). Build B7 on top of it, do not start new. (code)
2. **A fourth view: Locus inside Lucky HQ (profit/hq.js).** `?hq=1` frames Locus as Lucky Golf only: no brand picker, no Agency view, no rail, its own sign-in (`/api/hq-signin`). It shows live as a client login "admin@hq.luckygolf.com", invited by "Lucky HQ". Any menu rename or move must be tested in this frame too. (code + live)
3. **The client login count is inflated.** The 16 logins include that HQ machine login and Cole's own cole@luckygolf.com. Real outside people: 14. Any "client engagement" number (B10) must leave those two out. (live)
4. **Brand settings copy contradicts itself.** The Client access hint says clients see everything "read-only" (index.html:3731) and the New client step 4 says "read-only" (newclient.js:301). The clients.js card says "the same numbers and the same buttons", and brandguard lets clients write goals, calendar dates, stock, Social and requests. Cole or a client reading "read-only" is told the wrong thing. (code)
5. **VetriPaws and Dental Fresh have no Triple Whale shop set.** (live, schedule-health: "no Triple Whale shop set") That is why their weekly reports error every hour. Since attribution is always Triple Whale, these two brands have no attributed numbers in Locus. This belongs on the client health row and in System health, in words.
6. **The Golf Sock is half skipped.** Economics, workload and the command center skip it by a name pattern (worker agency.js `SKIP`), but the sync, the weekly report and the board jobs still run it and fail every hour. A paused brand list kept as a regex in several files is its own finding: one "paused" status on the brand should drive all of them. (code + live)
7. **Hamza and Radhesh are fixed-brand people in Economics.** `brands` on a person spreads their cost evenly over named brands (Hamza: Bonk; Radhesh: Lucky, Grunk, Bonk, Dartee). So the cost model already supports people outside Asana. Hamza adds a full 160 hours to Bonk alone, which is part of why Bonk reads $18.61 an hour. (live)
8. **Ravo's $1,000 is spread over paying clients only.** A person with a cost and no Asana work is split evenly across clients who paid that month (worker agency.js, about line 235). Mid-month this loads his cost on the five who have paid and none on Lucky. Another reason not to read the margin before month end. (code + live)
9. **Per-person preferences and nudges (worker prefs.js, profit/nudge.js).** `/api/me/prefs` stores the morning DM switch and per-item snooze or done. The nudge badge in the top bar is a second "what to do" surface next to Morning, My work and the command center. Not in the inventory. (code)
10. **Slack access list (worker slackaccess.js).** Who may use Locus in Slack, including outside guests limited to their brands. It is a second access list beside Team and access and Client logins. Three places decide who can reach Locus. Belongs on the one Team page (G1). (code)
11. **The Strategist knowledge library (docs/strategist-brain/knowledge, bundled as worker knowledge.js).** About a dozen written playbooks (Meta, Google, email, calendar, stock, offers, measurement). Ask Locus reads them; no person can open them in Locus. This is ready-made content for the SOP library (B8). (code)
12. **Scheduled check-in and call nudges (worker checkin.js, callnudge.js).** A daily check-in post with plan and done forms per role, and Monday nudges when a plan or a Finish press is missing. They are team management features with no page in Locus: nothing shows who checked in this week. Useful input for the scorecard and capacity. (code)
13. **Weekly stars exist but have no prompt.** `POST /api/agency/rating` is only reachable by opening a person's sheet on the scorecard. Nothing asks Cole on Friday. Matches B9, but note the write route already exists. (code)
14. **Ask Locus tools the owner can already use for money.** `ask_ledger` (Cole only) answers Ledger questions in chat and `move_billing_day` changes a Stripe billing day. So "what did Dartee pay in October" is answerable today by asking, though no page shows it. Worth saying in the report's short answer. (code, from the account-health notes)
15. **Daily cap wording mismatch.** clients.js copy says $3 of Studio and $2 of questions a day; the first report lists only the $2. Minor. (code)

### What changes in the recommendations

- B2 (Money from Stripe) needs a first step: link every client's Stripe subscription. Three of the three older clients tested are not linked.
- B3 becomes "notice window and custom terms". The default contract is month to month.
- B7 (onboarding board) should extend the existing "You need to do" card.
- B8 (SOP library) can start from the knowledge files and sop.js. The content exists.
- X4 narrows to Client access only.
- Add F13: one "paused" flag on a brand that every job reads, replacing the name patterns. Stops The Golf Sock errors.
- Add F14: fix "read-only" in the client access copy.
- Add F15: set or explicitly skip the Triple Whale shop for VetriPaws and Dental Fresh, and say so on the brand.
