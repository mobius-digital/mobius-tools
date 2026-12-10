# Round 14: what is the product, and what is Mobius's own back office

Date: 2026-11-25. Read only. No code was changed, nothing was sent, posted, bought or submitted. Never commit this file (the repo is public).

Fact check, same day: 17 claims were read again in the code, one of them also against the live settings route. 12 held, 5 were corrected (the count of timed jobs, the "about a third" share, who reads the check-in settings, the owner Slack id count, the owner email count). Each carries a [Checked: ...] tag. This file states no prices, no domain or trademark status and no Cloudflare limits; those are in round 13 and were not re-checked here.

## The answer in six lines

1. The product is five things: the numbers (store, ads, email, profit), the ad suggestions with one-tap apply and undo, the creative pipeline with review, reports and shared links, and the assistant. Everything else is either Mobius's own office or one client's special build.
2. About one page in six of old Locus is Mobius only (8 of the 52 rows in 2a), and close to a third once the sibling apps and the parts to cut are counted [Checked: CORRECTED, the first draft said "about a third" of Locus itself; counted from the tables in 2a and 2d]: New client (your Stripe, your agreement, your Gmail), Agency economics (reads your private Ledger), Supply and Buying, the Lucky pieces, the Trybe graduate rules, site reviews, the team scorecard, the check-in roster, and every Slack post that names you.
3. Your three "little rules" are half adjustable. The test minimum days and cap are per-brand settings, and the daily Slack reminder has an on/off switch. The daily plan roster, channel and the 4-hour chase are typed in code with no screen. The reminder and the plan post land only in Slack (the minimum rows also show on Suggestions). They should become three ready-made automations a customer can switch on, change or delete.
4. Day one must work with no Triple Whale, no Slack, no Asana and no call with you. Agency: connect Meta, pick a brand, see yesterday and three suggestions. Brand: install the Shopify app, connect Meta, see the same. Neither is possible today because there is no sign-up, no org and one shared Meta token.
5. Access should be five kinds of people (owner, admin, member, client login, guest), a brand list per person, and two switches (can apply ad changes, can see money). Billing is per brand. Nobody is billed per person. v5 knows only three roles today: owner, team, client.
6. I found 27 places where something of yours is wired in as if it were the product. The six that matter most: your Gmail as the sender, the Google service account that acts as you, your Slack user token, your Asana token, your Stripe, and one Meta token for every client.

## How to read the marks

- VERIFIED = I read that line or ran that search today. The cite is file:line.
- VERIFIED R12 or R13 = an earlier round read it and cited it; I did not re-read it today.
- NOT VERIFIED = I could not check it. The reason is given.
- AH = `account-health/worker/src`. PW = `profit/worker/src`. FE = `profit/`. v5 = `profit/v5`.
- Not repeated here: the tenant tables and the move plan (round12/editions.md), prices and Stripe design (round13/billing.md), the assistant's cost and safety (round13/ai-audit.md), platform reviews (round13/approvals.md), hosting (round13/infrastructure.md), the fix list (round12/PLAN.md).

---

## 1. The sorting rule

One test for every part: would a stranger who has never met Mobius pay for it, and can it run on their accounts with nobody from Mobius touching it?

- **IN THE PRODUCT.** Yes to both. Marked "both", "agency only" or "brand only".
- **MOBIUS ONLY.** It is how Mobius runs Mobius, or it is built for one client. It stays, behind the Mobius org, switched off for every other customer. It costs nothing to keep.
- **CUT.** Dead, replaced, or a copy of something else. Remove after Dec 1.

A fourth word used below: **TEMPLATE**. The idea is good and belongs in the product, but today it is one fixed rule written for Mobius. It ships as a ready-made automation the customer can change (section 4).

---

## 2. Every part, sorted

### 2a. Old Locus pages (FE/index.html:5252-5303, the page list, VERIFIED today)

| Part | Verdict | Edition | Why, and what has to change |
|---|---|---|---|
| Home, Overview, Month, Pace | IN | both | The core. Needs to work from Shopify alone (PLAN.md section 3, first line). |
| Day check, Leaks | IN | both | Not a line in the v5 menu (v5/menu.js, VERIFIED). They may be folded into Home. NOT VERIFIED where they went. |
| P&L, Profit, Goals and plan | IN | both | Costs screen still missing (round13/costs.md). |
| Customers, LTV, Sales, Website, Search | IN | both | |
| Stock (read from the store) | IN | both | Today it reads the Supply app over a private binding (AH/stock.js:3-5, VERIFIED). In the product it must read Shopify. |
| Buying (factory orders) | MOBIUS ONLY | | It is the Supply app. Built for Lucky. |
| Drops (turn ads off when a sale ends or sells out) | IN | both | Good, generic. The "sold out" check uses Supply today (AH/drops.js:5-6, VERIFIED); needs Shopify stock. |
| Ads: All platforms, Meta, Google, TikTok, Amazon | IN | both | Each one must connect per customer (section 7). |
| Suggestions (the Buyer list) | IN | both | The single best thing in the app. The row kinds for test minimums are a TEMPLATE (section 4). |
| Apply, Change log, undo | IN | both | Who may tap Apply is a per-person switch (section 6). |
| Load ads (Launch) | IN | both | |
| Updates (the client's page of what changed) | IN | agency only | A brand has no client to tell. |
| Tests and angles, What works | IN | both | |
| Trybe tab | TEMPLATE plus MOBIUS ONLY | | "Creators" is in the product. Trybe is one optional connection (one key per brand, AH/trybe.js:6-7, VERIFIED). The graduate rules are your SOP and suggest-only (AH/creatorengine.js:1-7, VERIFIED): keep them as a template, off by default. |
| Creator link (the public video board) | IN | both | Later tier. |
| Lucky creator app, Lucky HQ sign-in | MOBIUS ONLY | | One client's app wired into the worker (AH/lucky.js:1-3) and into the access guard itself (PW/brandguard.js:37, 101, both VERIFIED today). Move it out of the guard. |
| Email and SMS (Klaviyo) | IN | both | |
| Production board, review links, client review | IN | both | Frame and Asana must be optional. Tasks already live in Locus, not Asana (AH/actions.js:1-6, VERIFIED). |
| Studio (AI-made ads and video) | OWNER DECIDES | | Highest AI cost in the app, and your own notes say you make ads in ChatGPT, not Studio. Not in the v5 menu. My call: leave it out of version one. |
| Library, Reference ads | IN | both | Library reads Google Drive as you today (AH/assets.js:23, VERIFIED). Atria is connected once for the whole install (AH/atria.js:3-6, VERIFIED). Both become per-customer connects. |
| Brand: answers, research, voice | IN | both | This is what makes the AI specific. Not a line in the v5 menu. NOT VERIFIED whether it sits inside Brand settings. |
| Calendar, Offers | IN | both | |
| Black Friday: War Room, Plan | IN as "Sale season" | both | The 3-hour standing check-in is a TEMPLATE. The per-brand goals and break-evens typed in code are Mobius only (PW/season.js:490-497, VERIFIED R12). |
| Social (feed, saved, week, results) | IN, top tier | both | It costs a paid credit per TikTok and topic pull (AH/social.js:5-6, VERIFIED). Not in the v5 menu. |
| Reports: daily, weekly, monthly | IN | both | Must be editable (section 4). |
| Dashboards, Documents | IN | both | |
| Hand-built client report pages (r.html) | MOBIUS ONLY | | A person (or Claude) builds each one. That is a service, not software. |
| Requests | IN | agency only | In the brand edition it shows only when the brand has an outside partner. |
| Tasks, My work, My day | IN | both | |
| Meetings (notes in, tasks out) | IN | agency first | Needs each customer's own note taker. Today one Fireflies key (AH/meetings.js:92, VERIFIED). |
| Monday call nudges | TEMPLATE | agency | Monday 7:00 Central into one typed channel (AH/callnudge.js:7, 18, VERIFIED). |
| Client meeting screen | IN | agency only | |
| Calculators (Scenarios) | IN | both | Also a good free page for the sales site. |
| Platform status | IN | both | Cheapest feature there is: one read serves every customer. |
| Agency economics | MOBIUS ONLY as built | | Revenue comes from your private Ledger with a session minted as you (AH/agency.js:12-13, VERIFIED). An agency customer needs it from their own Stripe or typed retainers. |
| Team workload | IN | agency only | Today it counts finished Asana tasks (AH/agency.js:17-20, VERIFIED). Must count Locus tasks. |
| Team scorecard and star ratings | MOBIUS ONLY | | Your weekly rating of named people. Sensitive, and no buyer asked for it. |
| New client | SPLIT | agency only | See 2c. |
| Connect link (client connects their own tools) | IN | both | This is the heart of setup. Keep and widen it. |
| Onboarding questions and voice interview | IN | both | For an agency it is the client's intake. For a brand it is the owner's own setup. |
| Signed services agreement | MOBIUS ONLY | | The text is your "Mobius Digital Services Agreement" (AH/contract.js:5, VERIFIED). |
| Site reviews | MOBIUS ONLY | | Each review is a hand-made page in the repo (AH/sitereview.js:4-7, VERIFIED). |
| Post-purchase survey check | IN | both | Optional connection. |
| Alerts, scheduled questions, "check now" | IN | both | These are already small automations (AH/alerts.js:5-8, AH/askschedule.js:3-7, VERIFIED). Build section 4 on them. |
| Ask (the assistant) in the app | IN | both | |
| @Locus in Slack | IN, optional | both | A door, not the house (section 5). |
| The Claude Code door (MCP) | MOBIUS ONLY | | One token that acts as you (AH/mcp.js:9, 57, VERIFIED). Customers get named, expiring keys later. |
| Ideas bot (tag in Slack, get a draft) | IN, inside the app | both | Slack stays a second door (AH/make.js:3-4, VERIFIED, says the same). The "Lucky creator app" exit is Mobius only. |
| Client logins, invites | IN | agency only | |
| Shared links, Your ads page | IN | both | Need expiry and a revoke list (PLAN.md section 2). |
| Reading every Slack channel into the database | OWNER DECIDES | agency | Powerful for the assistant, heavy for privacy. My call: off by default, picked channel by channel. |
| Health checks (smoke) | PLATFORM | | Belongs to whoever runs the product, on the super admin screen. |

### 2b. The automatic Slack posts (the scheduled jobs)

54 timed jobs run from one handler (AH/worker.js:7969-8144) on three clocks: every 5 minutes, every hour, and once a night (AH/wrangler.toml:17). [Checked: CORRECTED, the first draft said about 40; a search of the handler finds 54 different job names.] At least 14 of them exist only to post in Slack, by their own header comments (VERIFIED today): morning card, morning DM, yesterday post, today's calls, test minimums due off, daily check-in, call nudges, Monday account review, War Room check-in, scheduled questions, alerts, outage card, task reminders, My work DM.

Verdict for all 14: **TEMPLATE**. Each is a good idea frozen as one rule, one hour (Central), one landing place (Slack). In the product each is a row the customer can switch on, edit or delete, and choose where it lands.

Seven more I did not read to the end (round-up, social nudge, social post, Discord welcome, board automation, buyer AI read, creator engine). NOT VERIFIED which of these post. The other 33 are sync, upkeep and report jobs by their names; NOT VERIFIED one by one.

### 2c. New client, split

What the flow does today (AH/newclient.js:1-7 and the lines cited, VERIFIED):

| Step | Verdict | Note |
|---|---|---|
| Make the brand, send the connect link and the questions | IN, agency | This is "Add a client". |
| Invite the client's login | IN, agency | |
| First retainer invoice and autopay | MOBIUS ONLY | Your Stripe (AH/newclient.js:442-446; AH/integrations.js:89 says "Mobius's own Stripe"). |
| Services agreement, signed in the link | MOBIUS ONLY | Your text. |
| Welcome email | MOBIUS ONLY as built | From your Gmail, signed "Cole Wetzler, Founder" (AH/mail.js:15, 39, 43). |
| Slack channels made and client welcomed as you | MOBIUS ONLY as built | Your workspace, your user token (AH/newclient.js:297, 941-944). |
| Asana project, Frame folder, Drive folder | MOBIUS ONLY | Your accounts. |
| Strategy call tracking | MOBIUS ONLY | Your Calendly (AH/calendly.js:4-6). |

Later, as a top agency tier: "Client onboarding" with the agency's own Stripe, own agreement text and own sender. Not version one.

### 2d. The sibling apps in the repo

| Folder | What it is | Verdict | Cite |
|---|---|---|---|
| `account-health/worker` | The brain: sync, AI, Slack, sign-in, timed jobs | IN (it is the platform) | |
| `account-health/index.html` | The first dashboard | CUT | NOT VERIFIED whether anyone still opens it. |
| `profit/` (old Locus screens) | The live app | Retired when v5 is ready | v5/config.js:69 says "to Dec 15", VERIFIED. |
| `profit/v5` | The new screens | IN | Section 3. |
| `profit/worker` | Money math, page data, Shopify app | IN | |
| `ask/` | The shared assistant engine | IN | `ask/cashew-playbook.js` is Mobius only. |
| `ledger/` (Mobius Ledger, Cashew, Cashew Slack) | Your books, with your bank through Plaid | MOBIUS ONLY | ledger/worker/wrangler.toml:13-18, VERIFIED. It even has its own three editions (ledger/lg-edition.js:8-11, VERIFIED). A different product, if ever. Never bound into a customer's app. |
| `supply/` and the Restock engine | Buying and stock for Lucky | MOBIUS ONLY | supply/PRODUCT.md:1-5; the engine holds Lucky's Shopify keys (supply/engine/wrangler.toml:28-29), VERIFIED. |
| `launch-calendar/` | Empty. Only switches off an old Vercel check | CUT | launch-calendar/README.md:1-15, VERIFIED. |
| `marketing-hub/` (Lineup) | The old calendar app | CUT as an app | Its database is still Locus's calendar store (AH wrangler.toml:35-39, VERIFIED). Fold the three tables into the main database first. |
| `angles/` | Hand-built creator pages, one folder per client | CUT or MOBIUS ONLY | NOT VERIFIED whether any is still linked to creators. |
| `onboard/` | Client intake, connect, voice, agreement | IN, except `sign.html` | Page titles all say "Mobius Digital" (VERIFIED). |
| `hq/` | "Mobius HQ", the Google sign-in hop for every tool | MOBIUS ONLY | v5 signs in through it (v5/config.js:68, VERIFIED). The product needs its own sign-in page. |
| `pulse/` | Old outage page | CUT | It moved inside Locus (AH/pulse.js:1-3, VERIFIED). |
| `slack-router/` | One Slack address fanned out to three Mobius tools | MOBIUS ONLY | slack-router/README.md, VERIFIED. The product's Slack app talks to one worker. |
| `roas-calculator/`, root `index.html`, `2026-q4-playbook/` | The agency's free tools and playbook | MOBIUS ONLY | They sell the agency, not the software. |
| `yourads/` | Public "Your ads" client page | IN, agency | As one kind of shared link. |
| `legal/`, `privacy/` | The agency's policies | Rewrite for the product | Drafts are in round13/legal. |
| `oauth/` | Google sign-in landing | IN | |
| `motion/`, `brand/` | Mobius videos, logos, your email signature | MOBIUS ONLY | |
| `docs/` | Notes, audits, client plans | Never ships | |
| The Claude Code skills (`/buy`, `/launch`, `/trybe`, `/whatnot`, `/video-edit`) | You and Claude running accounts through the door | MOBIUS ONLY | See the note below. |

**A note that matters.** A real share of what Locus "does" today is done by Claude Code sessions acting as you through the door: the buying calls, loading ads, the creator review, client pages. A customer has none of that. Anything in that list that the product needs must become a screen and a button. The ones that qualify: buying calls (already the Suggestions page), loading ads (Load ads), creator review (Creators > To review). The rest stays your service.

### 2e. Asana, Frame and Drive

- **Asana.** Optional connection, never required. Today it is your personal token "so posts show as Cole" (AH/asana-brand.js:28, 131, VERIFIED). Workload and economics still lean on it. In the product: tasks are Locus's own; Asana is a mirror a customer may turn on.
- **Frame.** Optional. Today it is one Adobe app made by hand and your own Frame login (AH/frame.js:2-7, VERIFIED). In the product: one Adobe app owned by the product, each customer signs in.
- **Drive.** Optional. Today a service account acts as you across the whole Google Workspace (section 7, item 2). In the product: each person connects their own Google with the narrow "files this app made or you picked" permission.

---

## 3. The v5 menu, line by line

Source: v5/menu.js and v5/STATUS.md, both read in full today (VERIFIED). 113 routes, 99 built, 14 on the shared "being rebuilt" page. [Checked: VERIFIED, STATUS.md:7, and the status table itself counts 99 Built rows and 14 Coming rows.]

**Verdict: every line in the brand menu is product, with five notes.**

1. `black-friday` is typed as the label. It should be the active season's name (already on the fix list).
2. `requests` is agency edition only, or shown in the brand edition when a partner exists.
3. `creators` is product; the tab ids open the old `trybe` page. Trybe must be one optional connection, not the feature's name.
4. `amazon` is product but mostly example data today (STATUS.md).
5. `production/board` is product; the Frame and Asana ties behind it must be optional.

**Agency menu: all product, agency edition only, with three notes.**

1. `a-money/billing` and `a-money/margin` open old "economics". That page reads your Ledger. In the product these read the customer's own Stripe or typed retainers. Until then: Mobius org only.
2. The group label for the agency's own pages is the first word of the org name (v5/config.js:10-11, VERIFIED). Good: it is already one setting.
3. `a-team` opens old "workload", which is Asana-based.

**What v5 has already left out, and my view:**

| Left out of the v5 menu | Agree? |
|---|---|
| Studio | Yes for version one. Owner decides. |
| Social | Yes for version one. Top tier later. |
| Buying, Supply | Yes. Mobius only. |
| Team scorecard | Yes. Mobius only. |
| New client | Partly. "Add a client" must exist in Client list. The rest is Mobius only. |
| Calculators | No. Cheap, liked, and a sales tool. Put them back as one page. |
| Brand answers, research, voice | NOT VERIFIED. If it is not inside Brand settings > Brand, it is missing and the AI gets generic. |
| Day check, Leaks, Drops | NOT VERIFIED where they went. |

**What the product needs that no menu has yet:**

- **Get started.** A checklist on Home until setup is done (section 5).
- **Automations.** Section 4.
- **Plan and billing.** For the owner (round13/billing.md).
- **Costs.** Fixed costs and shipping per brand (round13/costs.md).
- **A "who can do what" page per person** under Team (section 6).

**Roles in v5 today.** Three only: owner, team, client (v5/shell.js:26; v5/menu.js `canSee`, both VERIFIED). A menu line is either "all" (25 lines) or "team" (21 lines). There is no admin, no guest, no brand limit and no per-person switch in the new build yet. [Checked: VERIFIED, v5/shell.js:26 folds every sign-in into owner, team or client; v5/menu.js:131 is the only test.]

---

## 4. Your own rules: hard coded or adjustable?

You asked about three. Each answer was read in the code today.

### The minimum spend on a launched ad

- **Launch does not add a minimum by itself.** I searched both launch files for any minimum and found none (AH/launch.js, FE/launch.js, VERIFIED by search). A minimum is put on by a person, or by Claude through the write tool (`meta_min_spend`, AH/metawrite.js:370-391, VERIFIED). [Checked: VERIFIED, a fresh search of both launch files for "minimum", "min_spend" and "spend_cap" finds nothing.]
- **What the app does is watch them.** Per brand, in Brand settings > Goals: a "track minimums" switch, how many days a minimum may stay (default 7), and the share of the campaign budget minimums may add up to (default 25%). These are adjustable (AH/asana-brand.js:737, 747; FE/index.html:12133-12135, VERIFIED). [Checked: VERIFIED, line 737 holds the defaults `min_days: 7, min_cap_pct: 25, min_track: 0`, so tracking is off until a brand switches it on.]
- **Fixed in code:** the judging logic (winner, keep, Meta did not pick it), the wording, and that the buyer is the one tagged (AH/asana-brand.js:820-834, 883-888, VERIFIED).

### The Slack reminder to take a minimum off

- **Adjustable:** one on/off switch for the whole agency, in Agency settings > Slack and sending (AH/minoff.js:18-19, 34; saved at AH/worker.js:10427; FE/index.html:12898). [Checked: VERIFIED, and the live settings route answers `minOffPost: true` today, so it is on.] The morning hour it starts from is also a setting (live value 5, saved at AH/worker.js:9155).
- **Fixed in code:** it runs once a day, in Central time, as a reply under the brand's morning card in Slack, with a "Take it off" button (AH/minoff.js:1-19, VERIFIED). It cannot land anywhere but Slack. The same rows do also show in the Suggestions page (AH/buyerlist.js:9-10, VERIFIED), so the in-app home already exists.

### The daily plan you ask the team for

- **Fixed in code, no screen:** the channel id, the four people and their jobs, the two "week only" people and their brands, the day-type chips, the 4-hour chase, and the 24-hour auto-approve (AH/checkin.js:31-46, 48-50, VERIFIED).
- **Technically changeable, but nobody can reach it:** the code reads settings named `checkinChannel`, `checkinPeople` and `checkinPost` first (AH/checkin.js:64-66, 739, VERIFIED). No screen and no route writes them. [Checked: CORRECTED, the first draft said zero hits outside checkin.js. Three other files READ them (AH/agency.js:368, AH/callnudge.js:53 and 55, AH/mywork.js:97). None writes them, the settings save route (AH/worker.js:10414 on) does not list them, and the live settings route does not return them.] So today they are the typed defaults, unless someone wrote the rows into the database by hand (NOT VERIFIED).
- **No way to choose what you hear.** The post always redraws for everyone; there is no "only tell me when one is missing".

### So what do they become

All three are the same shape: **when** something happens, **check** something, **do or ask** something, **land it** somewhere. That is the feature you described. Pick your own name for it; I use "Automations" here.

One row has four parts:

| Part | Choices |
|---|---|
| When | A time (each person's own time zone), or an event: an ad is loaded, a card hits Review, a test is past its days, a number crosses a line, a meeting ends, a plan is missing by an hour |
| Check | A rule from the list, a number against a goal, or an AI check (costs allowance) |
| Do | Make a task, ask a person, suggest a change (never apply without a tap), draft a report, mark a card |
| Land it | My day (the home task list), the bell, the morning read, email, Slack if connected. Each person picks their own for each kind |

The owner's choice you described fits as one more field on the row: "tell me when it is sent / only when it is missing / never".

Ready-made rows on day one (each is something Locus already does, cited above): test minimum due off, daily plan and the chase, morning read, bad-day note, weekly review, sale-season check-in, outage card, call prep nudge, drop ended so turn its ads off, creator has 3 live videos.

Two more you asked for, as rows:

- **AI checker at Review.** When a card hits Review, before a person sees it: spelling, safe zones, wrong product name or price, an offer date that has passed, banned words for that brand. It marks the card "3 things to fix" or "clean". It never blocks, a person still approves. NOT VERIFIED what one check costs; measure on 20 real cards before pricing it.
- **Reports you can shape.** A report is a list of sections, each on or off, in an order, with a day, a time, a sender and who gets it. Two starters: the weekly team meeting report and the brand weekly. The numbers come from stored rows (free). Only a written summary line costs AI, and it is optional. The plan says skip a drag-and-drop builder (PLAN.md section 4); sections on or off is the right size.

**Slack.** Today Slack is the only place most of this lands, and the assistant is mostly used there. In the product Slack is one of five landing places and one door to the assistant. Everything must be reachable with Slack never connected. That is a build rule, not a feature: no automation may have Slack as its only landing place.

**Cost per question.** You said pulling data should not cost money per question. Today a cold assistant answer (nobody asked in the last hour) costs about $0.28 to $0.36 before it does any work, a warm one $0.09 to $0.13, and one answer in three is cold. [Checked: VERIFIED against round13/ai-audit.md:25 and :382; the live usage rows were not pulled again.] The product shape that fixes it: every page, suggestion, report number and automation check is plain code over stored rows and costs nothing per view. AI is used only to write, to judge a creative, or to answer a free question, and only that is metered.

---

## 5. Day one, as a customer meets it

"First value" means one true sentence about their own business they did not have, plus one thing to do about it. Target: inside 10 minutes, with nobody from Mobius involved.

### Agency edition

| Minute | What they do | What they see |
|---|---|---|
| 0 to 1 | Sign in with Google or an emailed link. Type the agency's name. | An empty app with a 5-step checklist. Time zone read from the browser. |
| 1 to 3 | Connect Meta: sign in, pick their business. | Every ad account they can reach, each with yesterday's spend. **First data.** |
| 3 to 5 | Pick one ad account. It becomes the first brand. Name and website are prefilled from the account. Store: send the Shopify install link, or skip. | The brand's Meta page fills with the last 14 days. History loads behind it. |
| 5 to 7 | One goal question: "What is a sale worth to you?" as a cost per sale or a return, prefilled from the last 90 days. | One sentence showing the worked-out line. |
| 7 to 10 | Nothing. | **First value:** Today shows "Yesterday: $412 spent, 2 ad sets past your line, 1 ready for more budget", each with the numbers and an Apply button that asks before it writes. |
| After | Checklist: connect the store, connect Google, invite the team, invite the client, connect Slack (optional), switch on automations. | The trial clock starts when first data loaded, not at sign-up (round13/billing.md). |

### Brand edition

| Minute | What they do | What they see |
|---|---|---|
| 0 to 2 | Install the app from the Shopify App Store (or sign in on the website and install from there). | The org and the brand are made from the store. Name, currency and time zone are read from it. Sales by day for the last 60 days. **First data.** |
| 2 to 4 | Connect Meta: sign in, pick the ad account. No sharing with anyone's business account. | Spend beside sales. A blended return for yesterday and the month. |
| 4 to 6 | The same one goal question. Costs: two numbers (product cost %, shipping per order) or skip. | |
| 6 to 10 | Nothing. | **First value:** Home says "You kept $1,240 yesterday on $4,100 of sales. Ads at 31%. Two ads to look at." The morning read is offered: "Send me this every day at 7?" |
| After | Checklist: Google, Klaviyo, invite a teammate or the agency they hire (as a partner), automations. | |

### What blocks this today

- No sign-up page, no org, no plan (VERIFIED R13: no org, member or billing table exists in the live database, billing.md section 2).
- Sign-in is one email domain and one owner email (VERIFIED R12, editions.md A1, A2).
- Meta is one system token for every account, and the "connect" step is the token granting itself access on accounts shared with Mobius's business. [Checked: VERIFIED, AH/wrangler.toml:105 names one secret, "system-user token, ads_read on every client ad account"; AH/metaaccess.js:6-9.]
- Sales and ROAS numbers assume Triple Whale. First value must come from Shopify plus the ad platform alone.
- The first screen after sign-in is Mobius's HQ page (v5/config.js:68, VERIFIED today).
- The Shopify app is named "Mobius Digital" and opens on a Mobius worker address. [Checked: VERIFIED, FE/shopify.app.toml:16 and :22.]

---

## 6. Roles and access, in plain words

Five kinds of people. "Limited to brands" is not a sixth kind: it is a brand list on a member.

- **Owner.** One per org. The person who pays.
- **Admin.** Everything the owner can do except billing, deleting the org and removing the owner.
- **Member.** A teammate. Sees all brands unless given a brand list.
- **Member, limited to brands.** The same, with a list. Sees and touches only those brands. A freelance buyer, a contractor.
- **Client login.** Agency edition only. A guest of the agency on its own brand or brands.
- **Guest.** Looks, never changes. A bookkeeper, an investor, a founder's partner, or anyone holding a shared link.

Two switches on any admin or member, off or on per person: **can apply ad changes** and **can see money**.

| | Owner | Admin | Member | Member, limited | Client login | Guest |
|---|---|---|---|---|---|---|
| Sees | Everything | Everything except the bill | Every brand | Only their brands | Only their own brand's pages. Never agency pages, other clients or team notes | Only what they were given: named brands, or one link |
| Changes | Everything | Settings, connections, brands, people | Their work: tasks, production, calendar, reports, goals | The same, on their brands | Approves creative, answers requests, adds comments. Proposes ad changes; the agency confirms | Nothing |
| Sees money (profit, costs, margins) | Yes | Yes | Only with the switch | Only with the switch, on their brands | Their own brand's, always. Never the agency's | Only if the link or invite says so |
| Sees agency money (retainers, team cost) | Yes | Only with the switch | No | No | No | No |
| Applies ad changes (pause, budget, load) | Yes | Yes | Only with the switch | Only with the switch, on their brands | No, proposes only. The agency may set one client to "can apply" | No |
| Invites people | Anyone | Team, clients and guests. Not a new owner | No | No | No (brand edition: n/a) | No |
| Connects tools | Yes | Yes | Their own Google and Slack only | Their own only | Their own brand's store and ad accounts, through the connect link | No |
| Uses the assistant | Yes | Yes | Yes, their brands | Yes, their brands | Yes, own brand, inside the plan's allowance | No |
| Billed for | Pays the bill. Not charged as a seat | Free | Free | Free | Free | Free |

**What the bill counts:** active brands, and nothing else. People are free in every column (the price shape in round13/billing.md). A paused or demo brand does not count.

**Brand edition:** drop the Client login column. The "agency money" row goes away. An outside agency or freelancer the brand hires is a Member, limited, with a "Partner" tag.

**Three safety rules that go with the table:**

1. A new person starts with their role's defaults, never with everything. Today a person not on any list is an admin on every brand (VERIFIED R12, editions.md A5).
2. Any budget move over 50% needs a second tap, for everyone. The write tool already asks for this (`big:true`). [Checked: VERIFIED, AH/metawrite.js:8 and :361 refuse a budget step over 50% without it.]
3. The seller's own staff cannot open a customer's org without a logged, time-limited grant from that customer.

**How this differs from round 12.** That round proposed six roles with separate "media buyer" and "creative" roles and a 16-line tool list per person. This is the same safety with less to explain: job is a label on the person, and the two switches carry the two things that actually need guarding. If you want the longer list later, it fits on top without a rebuild.

---

## 7. Where something of yours is wired in as the product

Twenty-seven places. "Yours" means it works because of Cole's own login, token, account or name. For each: what it is, where, and what a customer gets instead.

### The six that matter most

| # | Yours today | Where (VERIFIED today unless marked) | Per customer |
|---|---|---|---|
| 1 | **Your Gmail is the sender** of every client email: welcome, agreement, invite, sign-in link. From line and signature say "Cole Wetzler, Founder, Mobius Digital". | AH/mail.js:15, 39, 41, 43-47. AH/contract.js:193. [Checked: VERIFIED, line 15 is your address, line 43 the From line, line 41 the "Founder, Mobius Digital" sign-off.] | The product sends from its own domain through a mail service, with the org's name as the sender and the org's reply-to. "Send from my own Gmail" is a per-person option. |
| 2 | **A Google service account acts as you** across the whole Workspace (domain-wide delegation): Gmail send, full Drive, Google Ads, GA4, Search Console. | The token maker: AH/asana-brand.js:162-170. It is called as you at AH/assets.js:23, google.js:26, contract.js:284, newclient.js:216, metawrite.js:1099, blocks.js:70, allwrite.js:49. | No delegation at all. Each org signs in with Google and picks its Ads account. Each person connects their own Drive with the narrow permission. |
| 3 | **Your Slack user token** posts to clients under your name, edits those posts, invites the bot to channels, and welcomes new clients as you. | AH/worker.js:5981, 6020-6024, 6114-6125, 6379. AH/clientpost.js:4. AH/newclient.js:941-944, 1110. AH/standing.js:524. | The Slack app is installed by each workspace. Posts come from the app under the org's name. "Post as me" is each person's own Slack approval. |
| 4 | **Your Asana token**, "so posts show as Cole". | AH/asana-brand.js:28, 131. AH/calendar.js:194-201. | Optional Asana sign-in per org. Nothing depends on it. |
| 5 | **Your Stripe** makes the first retainer invoice and the autopay. | AH/newclient.js:442-446, 461, 474. AH/integrations.js:89. [Checked: VERIFIED, integrations.js:89 reads "Mobius's own Stripe; no brand connects to it".] | Two separate things. The product's own Stripe bills the product (billing.md). An agency's retainers use the agency's own Stripe, connected by them, or are left out of version one. |
| 6 | **One Meta token** for every client's ad account, on Mobius's business. | AH/wrangler.toml:105. AH/metaaccess.js:5-6. | The product's own Meta app. Each org signs in and picks its business or ad account. Needs Meta's review (approvals.md). |

### The rest

| # | Yours today | Where | Per customer |
|---|---|---|---|
| 7 | One Google Ads manager account id, in public config | AH/wrangler.toml:82 | The org's own, picked at connect. |
| 8 | One Triple Whale key for every store | AH/checknow.js:69, 158 (4 files use it) | The brand's own key. Optional. |
| 9 | Your Slack user id typed in 11 worker files as "the owner", plus one screen file, plus two default approvers | AH/alerts.js:63, callnudge.js:18, extwrite.js:24, lane.js:31, mywork.js:44, sitereview.js:53, slackaccess.js:20, standing.js:321; ideas.js:101; also buyerlist.js and worker.js; FE/callscreen.js. [Checked: CORRECTED, the first draft said 10 files; a search finds 11 in the worker and 1 on the screen side. It is also the live `buyerChannel` setting.] | The org's owner and admins, from the member list. |
| 10 | The check-in channel, four named teammates and two more with their brands | AH/checkin.js:31-46 | The automation's own settings (section 4). |
| 11 | Your email typed as "the owner" | AH/mail.js:15, newclient.js:54, google.js:26, assets.js:23, allwrite.js:49 (50 hits in 31 worker files today) [Checked: CORRECTED, round 12 counted 64 in 36 over a wider set of folders; this count is the main worker only] | The member with the owner role. |
| 12 | Two teammates' personal addresses in the new-client team list | AH/newclient.js:111-112 | The member list. Remove from source. |
| 13 | Your Frame login and an Adobe app made by hand | AH/frame.js:2-7 | The product's Adobe app; each org signs in. Optional. |
| 14 | Your Fireflies account | AH/meetings.js:92 | The org's own note taker. Optional. |
| 15 | Your Calendly | AH/calendly.js:4-6 | Mobius only, with New client. |
| 16 | Atria connected once for everyone | AH/atria.js:3-6 | Per org. Optional. |
| 17 | Image and video AI keys kept in a table | VERIFIED R12 (editions.md B8); AH/studio-video.js:1 | The product's keys, metered, or the org's own key. |
| 18 | One AI key, one bill, yours | AH wrangler notes; 50 reads (VERIFIED R12) | Metered per org against the plan (ai-audit.md, billing.md). |
| 19 | Your Ledger bound into the worker, opened with a session minted as you | AH/wrangler.toml:51-56; AH/agency.js:12-13 | Mobius org only. Never reachable from another org. |
| 20 | Supply bound into the worker | AH/wrangler.toml:42-43 | Mobius org only. |
| 21 | Lucky's creator app, database keys and embedded sign-in | AH/lucky.js:1-3; AH/wrangler.toml:121-125; PW/brandguard.js:37 | Mobius org only, and out of the access guard. |
| 22 | The Claude Code door acts as you | AH/mcp.js:9, 57 [Checked: VERIFIED, one shared secret, and the admin token opens it too] | Named, expiring keys per person. Later. |
| 23 | The Shopify app is named "Mobius Digital" and lives on a Mobius address | FE/shopify.app.toml:16, 22, 41 | The product's own app, name and address. NOT VERIFIED whether an app in review can be renamed or must be re-made under a new company. |
| 24 | Sign-in goes through "Mobius HQ"; the Google sign-in project is Mobius's | v5/config.js:68; AH/wrangler.toml:83 | The product's own sign-in page and Google project. |
| 25 | Every address is a Mobius address (the app, the workers, the webhooks, link signing) | v5/config.js:10, 40-41; AH/checkin.js:29-30; AH/newclient.js:445 | One product domain. Outside webhooks must be re-registered. |
| 26 | Your services agreement text | AH/contract.js:5 | Mobius only. Later: the agency's own text. |
| 27 | The Cloudflare account, the GitHub org and the database names are Mobius's | round13/infrastructure.md (VERIFIED R13) | The selling company's own accounts, if it is a separate company (PLAN.md question 6). |

Also personal but already outside the product, so no action: Plaid and your bank in the Ledger; the Discord bot used for Lucky's creators (NOT VERIFIED where its token lives; I found none on this worker).

**What is fine to stay as the product's own, one for everyone:** the AI keys, the Meta, Google, TikTok, Shopify and Slack apps themselves, the Google Ads developer token, the video download and YouTube keys. Those are the seller's cost, not the customer's connection.

---

## 8. Tiers: the shape only

Prices and Stripe are in round13/billing.md. This is only which parts fall where, ordered by what costs you most (section 4, cost per question). A proposal; nobody was asked what they would pay.

| Tier | Costs you | In it |
|---|---|---|
| 1. See | Almost nothing | All the numbers pages, platforms side by side, suggestions (read), calendar, reports with sections on or off, shared links, platform status, calculators, the morning read |
| 2. Run | A little | Apply and undo from the app, automations, production board and review, creators, client logins and requests (agency), logo and colour, the assistant with a monthly allowance, the AI checker at Review |
| 3. Scale | Real money | A bigger AI allowance, Social, Studio if it ships, own domain and sender, meetings with notes, the API door, agency money from their own Stripe |

Same three names in both editions. The agency edition adds the client layer at each step. Whether it is three tiers or the two plans already proposed is your call (decision 7).

---

## 9. Decisions only the owner can make

Each is a yes or no.

1. Is Studio (AI-made ads and video) left out of version one of the product?
2. Is Social left out of version one and sold later as a top-tier part?
3. Does the New client flow (retainer invoice, agreement, Slack channels, welcome email) stay Mobius only, with just "Add a client" in the product?
4. Does the team scorecard with star ratings stay Mobius only?
5. Do the three rules (test minimum reminder, daily plan, call nudges) ship as ready-made automations that are OFF until a customer switches them on?
6. Is "Automations" the name, yes or no? (If no, give the word.)
7. Three tiers per edition (See, Run, Scale) instead of the two plans in the billing design?
8. Five kinds of people plus two switches, instead of round 12's six roles with a tool list per person?
9. Are client logins and guests always free, with the bill counting active brands only?
10. May a client login ever apply an ad change itself, if the agency turns that on for that client?
11. Should reading a customer's Slack channels into the database be off by default and picked channel by channel?
12. Do agency retainers (the agency's own Stripe) wait until after the first outside customers?
13. Is Slack optional from the first sold version, meaning nothing may land only in Slack?
14. Do the calculators come back into the menu?
15. Is the Trybe connection kept as an optional extra under Creators, not a named tab?
16. Can `launch-calendar/`, `pulse/` and the old `account-health/index.html` be deleted after Dec 1?

---

## 10. What I could not verify

- **Live systems.** One live read only (the settings route, in the fact check). Every other "today" claim is from the code in this worktree, not from the running workers or the database. Whether the three check-in settings have ever been written by hand in the live settings table was not checked; the settings route does not show them either way.
- **The timed jobs.** 54 names counted by search in one block of AH/worker.js. I read the header comment of 14. I did not read every job's body, so "posts only to Slack" is from each file's own description.
- **Where Day check, Leaks, Drops and the brand answers, research and voice pages went in v5.** Not lines in menu.js. I did not open the v5 page files to see if they are folded in.
- **Whether anyone still uses** `account-health/index.html`, the `angles/` folders, or the hand-built pages under `profit/reviews`.
- **Round 12 and 13 cites** marked "VERIFIED R12" or "R13" were not re-read: the AI key table, the "not on any list means admin" rule, the season goals in code, the live table list.
- **Cost of an AI check on one creative.** Not measured.
- **The Shopify app.** Whether an app under review can change its name and owning company, or must be submitted again.
- **The Discord bot.** I found no Discord token read on the account-health worker; your notes say it lives with the Lucky affiliate app. Not traced.
- **`AH/blocks.js`, `AH/shopifywrite.js`, `AH/socialpost.js`, `AH/boardauto.js` bodies** were not read. They are sorted here by their neighbours and names.
- **`marketing-hub/` and `supply/` code** was not read beyond the product notes and config.
- **Willingness to pay.** Every tier and "would a stranger pay" call is my judgment. Nobody outside was asked.
- **Minute counts in section 5** are a design target, not a measurement. The first Meta read and the Shopify backfill were not timed.
