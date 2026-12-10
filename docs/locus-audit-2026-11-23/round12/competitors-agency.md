# Round 12: agency tools and creative tools against Locus, and a plan and price table

Date: 2026-11-24. Read only. No code was edited. Nothing was committed, deployed, sent or saved outside this folder. `profit/v5` was read (menu.js, STATUS.md, README.md, config.js) and not touched.

The question: Locus is to become software Cole can sell, in two editions. AGENCY (one agency, many brands, team, client logins) and BRAND (one brand alone, same features, one layer less). What do the tools a buyer would compare it with do that Locus does not, how do they split an agency plan from a brand plan, and what should Locus charge?

How this was made: I opened each vendor's pricing or feature page today and read it. I read `profit/v5/menu.js`, `STATUS.md`, `README.md` and `config.js`, and a few worker files to check claims. I read round 8 (gameplan), round 10 (people-tasks), round 11 (settings-audit) and `market.md` first. This page does not repeat them. `market.md` already covers what each tool's screens do. Round 11 section 4 already lists what a second agency would have to change in code. This page covers the buying side: portal, white label, roles, reports, approvals, time, billing, price, onboarding.

Tags: **VERIFIED** = I read the page or the code line today. **UNVERIFIED** = from a search summary, a third party, or another audit round. Sizes: **S** under 2 hours, **M** under a day, **L** more.

---

## 1. The answer in 10 lines

1. **Nobody sells what Locus does in one product.** Report tools report. Creative tools analyse ads. Ops tools track time and bill. Locus does reporting, ad actions, creative pipeline, a client login and an AI in one place. That is the pitch. It is also why no single price list maps onto it.
2. **An agency owner would stop at five things first:** there is no agency account at all (one install is one agency), no white label, three fixed roles, no report settings a client-facing team can change, and no way to pay for Locus.
3. **A single brand would stop at four:** it cannot connect its own ad accounts without a developer, it needs Triple Whale, the menu still assumes an agency above it, and 95 of 113 new pages are "Coming".
4. **White label is not a premium feature any more.** AgencyAnalytics, DashThis, Swydo, ManyRequests and Wayfront include logo, colours and custom domain on their first paid plan. Only "remove our name fully" and "send from your own address" are held back by some.
5. **Client users are free everywhere.** No tool I read charges per client login. Locus should not either.
6. **Report tools price by client or data source. Creative tools price by ad spend or by brand slots. Ops tools price by seat.** Locus is closest to the first two. Price per brand, with unlimited team seats.
7. **Agency plans differ from brand plans by three limits:** how many brands, client-facing features (roles, approvals, guest access, white label), and support. The features inside one brand are the same.
8. **Do not build timesheets or an invoice tool.** Six ops tools already do this for $10 to $60 a seat. Locus should read money from Stripe and show load against hours, and stop there.
9. **Suggested price:** Brand $299 a month. Agency $499 a month with 5 brands, then $79 a brand. Agency Pro $999 with 10 brands and full white label, then $69 a brand. Reasons and the full table are in section 7.
10. **Magic Brief is gone.** Canva bought it and the site says it shut down on July 31, 2026. Motion's FAQ now points at a new product called Runneth. Take both off any comparison slide.

---

## 2. What each tool does (read today)

One row per tool. "Not stated" means the page I read did not say. It does not mean the tool lacks it.

### 2a. Client reporting tools

| | AgencyAnalytics | Whatagraph | Swydo | DashThis |
|---|---|---|---|---|
| **Price** | $20 per client per month, billed yearly. Volume price at 25+ clients | From EUR 699 a month, billed yearly, for 50 source credits. Prime is custom | EUR 69 a month (USD 69 outside the EU) for 10 data sources. Then 4.50, 3.00, 2.00 per source by volume | $44, $139, $279, $429 a month paid yearly for 3, 10, 25, 50+ dashboards |
| **Unit** | The client | The connected data account | The data source | The dashboard |
| **Seats** | Unlimited staff and client users | Unlimited users | Unlimited users and clients | Unlimited users |
| **Client portal** | Yes, white labelled, plus a branded mobile view | Live links. Client chat on Prime only | Yes. One place for reports, boards and goals | Share links only |
| **White label** | Logo, colours, fonts, per-client branding, custom domain, own sender email. The white label page says domain and sender are on "select plans" | Custom branding. Custom report domain is a paid add-on on Prime only | "Full white-labeling". Custom domain included. Sender address not stated | Remove branding, custom domain and custom sender on every plan |
| **Roles** | "Custom Permissions" in Core | Not stated | User roles and role-based access to clients and features | Not stated |
| **Reports** | Builder, templates, scheduling, report approvals | Builder, scheduled email with PDF | Builder, a "Scheduled Overview" of every automated report | Templates, automated email dispatch |
| **Approvals** | Report approvals | Not stated | Not stated | Not stated |
| **Time, billing** | None | None | None | None |
| **AI** | Summary, Ask AI, MCP server, included | IQ agents, usage tiers (Base, Mid, Heavy) | Not stated | $15 to $19 a month add-on |
| **Onboarding** | Free onboarding call. 14 day trial, no card | Demo only. Tailored onboarding on Prime | Personal onboarding included. 14 day trial, no card | 14 day trial with 10 dashboards |

Sources: https://agencyanalytics.com/pricing , https://agencyanalytics.com/feature/white-label , https://whatagraph.com/pricing , https://www.swydo.com/pricing/ , https://dashthis.com/pricing/ . All **VERIFIED** today.

What matters for Locus: these four are the price anchor an agency owner carries in their head. $20 a client is the number to beat or to justify. None of them act on an ad account, run a creative pipeline or show profit.

### 2b. Creative analytics tools

| | Motion | Foreplay | Atria | Superads | Magic Brief |
|---|---|---|---|---|---|
| **Price** | Starter $999 a month up to $50k monthly ad spend. Pro and Growth "Let's chat" | $49, $149, $389 a month paid yearly (Basic, Workflow, Agency) | Core $129, Plus $343, Business $959 a month paid yearly. Maker plans $19 and $39 | Professional from $125 a month up to $100k ad spend, then $100 per extra $100k | Shut down |
| **Unit** | Ad spend | Seats plus brand slots | Seats, ad accounts, ad spend, AI credits | Ad spend | |
| **Seats** | Unlimited | 1, 5, 10. Extra seat $20 | 5, 8, 15. Extra seat $20 | Not stated | |
| **Brands** | One workspace per client, one ad account per platform in each | Lens (ad analytics): 1 brand on Workflow, 10 on Agency, $50 per extra brand | 5 ad accounts and 3 brand profiles on Core. 10 and 8 on Plus. Unlimited on Business | Many accounts in one report | |
| **Client access** | View-only guests on Pro and up. Share links | Share links. Plan not stated | Guest access for clients on Business only | Interactive dashboards. Branding not stated | |
| **White label** | Not stated | Not stated | Not stated | Not stated | |
| **Roles** | Not stated | Not stated | Members, guests, "ad account access control" on Plus and up | Not stated | |
| **Reports** | Daily and weekly reports, alerts | Not a report tool | Report snapshots on Core and up | "Unlimited reports, boards and workflows" | |
| **Approvals, time, billing** | None | None | None | None | |
| **Onboarding** | Free trial, length not stated. Personal onboarding on Pro | 7 day trial, card needed | A free plan is mentioned in the FAQ | 14 day trial | |

Sources: https://motionapp.com/pricing , https://runneth.com/faq (where motionapp.com/faq now lands), https://www.foreplay.co/pricing , https://www.tryatria.com/pricing , https://www.superads.ai/pricing , https://www.superads.ai/superads-for-agencies , https://magicbrief.com/ . All **VERIFIED** today. Motion's one-workspace-per-client rule is **UNVERIFIED** (search summary of the old FAQ; `market.md` cites the same).

What matters for Locus: none of the five has a real client login, white label, roles worth the name, approvals or billing. They are tools for the team. The price is high for one job. Motion asks $999 a month for creative analytics alone. Foreplay's $50 per extra brand is the cleanest public number for "one more client in a creative tool".

### 2c. Agency operations tools

| | ClickUp | Teamwork | Productive | Function Point | ManyRequests | SPP (now Wayfront) |
|---|---|---|---|---|---|---|
| **Price** | $9 and $17 a seat a month paid yearly (Core, Business). Enterprise custom | $9.99 and $24.99 a seat paid yearly (Basics, Accelerate). Two higher plans by demo | $10 and $29 a seat (Essential, Professional). Ultimate by quote. Page is not consistent on yearly prices | $53 to $58 and $62 to $68 a seat (Standardize, Optimize) | $39, $99 a month (Core, Pro). Scale $559 a month paid yearly | $99, $249 a month paid yearly (Base, Pro). Plus is custom |
| **Minimum** | None stated | 3 seats on Basics, 5 on Accelerate | 3 seats on every plan | Not stated. An onboarding fee applies, amount not stated | 2 seats in Core, 5 in Pro, unlimited in Scale. Extra seat $8 to $14 | 5 seats in Base, 10 in Pro. Extra seat $18 to $20 |
| **Client portal** | Guests. 5 guest seats on Core, 10 on Business | Client users are free on paid plans | Clients are free. "Client access to budgets" | Not stated | Yes, on every plan | Yes, on every plan |
| **White label** | Enterprise only | Custom branding and custom domain from Accelerate | Not stated | Not stated | Logo, colours, custom domain on every plan. Sender from your domain. "Remove Powered by" on Scale only | White label portal on Base. Reseller mode on Pro. Own sender address listed |
| **Roles** | Guest permissions on Core. Custom roles on Enterprise | User permissions on Basics. Plan by role on Accelerate | Permission builder, restricted roles | Not stated | Roles for team and clients. "Log in as a client" | Team and role management |
| **Reports** | Dashboards | Reports. Profit by client on the demo plans | Budget, margin and forecast reports | BI reporting on Optimize | Not a report tool | Not a report tool |
| **Approvals** | Annotate files on Business. Timesheet approvals on Enterprise | Proofs: 20 a month on Basics, unlimited on Accelerate | Billable time, expense and time-off approvals on Professional | Not stated | Design and video proofing, pinned comments, versions | Not stated |
| **Time and capacity** | Time tracking on Core. Workload and timesheets on Business | Time on every plan. Workload planner on Accelerate | Time and resource planning on Essential | Time, resource forecast by role | Timers on requests. Workload on Pro | Time tracking listed |
| **Billing, retainers** | Not stated | Retainers and basic invoices on Accelerate. Margin on the demo plans | Budgets on Essential. Recurring budgets on Professional | Estimates, retainers, batch invoicing, QuickBooks on Optimize | Subscriptions, hourly retainers that roll over, invoices, Stripe with 0% fee | Invoices, form builder, API add-on at $240 to $300 a month |
| **Onboarding** | Paid "Assist" add-on | Free training. Paid onboarding and migration | Not stated | Paid onboarding | Self sign-up, onboarding templates. Concierge on Scale. 14 day trial | 14 day trial, no card |

Sources: https://clickup.com/pricing , https://www.teamwork.com/pricing/ , https://productive.io/pricing/ , https://functionpoint.com/pricing , https://www.manyrequests.com/pricing , https://www.manyrequests.com/features , https://wayfront.com/pricing (spp.co/pricing now redirects there). All **VERIFIED** today. The ManyRequests page showed a "40% off, ends Oct 31" banner next to its prices, so the Core and Pro numbers may be offer prices.

What matters for Locus: these are where an agency already tracks time and sends invoices. An agency of ten on Teamwork Accelerate pays about $250 a month. On Function Point about $600. They will not move that into Locus. They will ask whether Locus fits beside it.

---

## 3. How others split an agency plan from a brand plan

Seven patterns, with the public numbers. All **VERIFIED** on the pages in section 2 unless marked.

| Pattern | Who | The brand end | The agency end |
|---|---|---|---|
| **Pay per client** | AgencyAnalytics | No brand plan. One client is $20 | $20 a client. Volume price at 25+ |
| **Pay per data source** | Swydo, Whatagraph | Swydo $69 covers 10 sources, which is one or two brands | Swydo: source 11 to 100 at $4.50 each. Whatagraph starts at 50 credits for EUR 699 |
| **Pay by ad spend** | Motion, Superads | Motion $999 up to $50k spend. Superads $125 up to $100k | Same meter. Motion counts spend across every connected account, averaged over 12 months. An agency with ten clients lands in a "Let's chat" tier at once |
| **Seats plus brand slots** | Foreplay, Atria | Foreplay Workflow $149: 5 users, 1 analytics brand. Atria Core $129: 5 seats, 5 ad accounts, 3 brand profiles | Foreplay Agency $389: 10 users, 10 brands, $50 per extra brand. Atria Business $959: 15 seats, unlimited accounts, client guest access |
| **Brand count tiers, features gated up** | Metricool | Free 1 brand. Starter about $20 for 5 brands, no roles | Advanced from about $53 for 15 brands: client management, roles, approvals. White label on Custom only |
| **Seats only** | ClickUp, Teamwork, Productive, Function Point | A small in-house team pays the same per seat | Clients are free. White label and custom roles sit on the higher seat price |
| **Flat with seats included** | ManyRequests, Wayfront | $39 to $99 with 2 to 5 seats | $249 to $559 with 10 or unlimited seats. "Remove Powered by" and reseller mode at the top |

Metricool source: https://metricool.com/pricing/ . **VERIFIED** today, but the page text did not label which price is monthly and which is yearly. Triple Whale prices by the store's yearly revenue and gates its paid prices behind sales. Third-party pages put the first paid tier near $219 a month. **UNVERIFIED** (triplewhale.com/pricing returned 403; figures from search results).

What repeats across all of them:

1. **The features inside one brand are the same on every plan.** Nobody gives the agency a better chart. The agency plan adds count, control and cover: more brands, roles and guests, white label, a named support person.
2. **Client logins are never charged.** Teamwork, Productive, AgencyAnalytics and Swydo say so in plain words.
3. **Three things are held for the top plan most often:** removing the vendor's name fully, a custom domain or sender address, and guest or client access (Atria, Motion, Metricool, ManyRequests).
4. **AI is metered apart from the plan.** Atria sells credits. Whatagraph has agent usage tiers. AgencyAnalytics sells AI Tracker credits. DashThis sells AI as an add-on.
5. **A 14 day trial with no card is the norm.** Foreplay is the exception (7 days, card needed). Whatagraph and the upper Motion tiers are demo only.
6. **Tools that bill by ad spend or revenue punish agencies.** The agency's total spend puts it in the top tier on day one. Tools that agencies like bill by client.

---

## 4. Where Locus stands today (what I checked)

- The new menu has a brand view, an agency view and four top bar pages. Roles are `owner`, `team`, `client` (`profit/v5/menu.js:133`). **VERIFIED**
- The menu shows or hides by one test: a client does not see lines marked `team` (`menu.js:131`, `:136`). Nothing separates owner from team in the menu. **VERIFIED**
- 18 of 113 routes have a page. 95 show "Coming" (`profit/v5/STATUS.md:13`). Reports, Requests, Documents, Brand settings, Agency settings, Money, Team and Client list are all "Coming" and open old Locus (`STATUS.md:87-90`, `:99`). **VERIFIED**
- The agency name is typed once in the new build: `ORG_NAME = 'Mobius Digital'` (`profit/v5/config.js:10`). The two worker addresses are built from that name (`config.js:38-39`). **VERIFIED**
- The workers have no agency record. A search of both workers for `agency_id`, `org_id`, `tenant`, `custom_domain`, `white_label`, `timesheet`, `time_entry` and `billable` found nothing. **VERIFIED**
- Three roles in the workers, with "team" meaning one email domain (`account-health/worker/src/brandguard.js:5-6`). **VERIFIED**
- Client logins exist and are free of switches: "the four switches are gone, everything is on" (`account-health/worker/src/clients.js:9`). The owner, the domain and the app address are constants there (`clients.js:24-26`). **VERIFIED**
- Requests and approvals exist: the team sends ads, a date, an offer or a file for sign-off, and the client asks for things (`profit/requests.js:1-9`). **VERIFIED**
- Agency money exists, but revenue is read from the owner's own Ledger app over a private binding (`account-health/worker/src/agency.js:12-16`, `:43`, `:124-127`). Team time is an estimate from Asana tasks completed (`agency.js:17-22`). Workload is open Asana tasks by person (`agency.js:33-36`). **VERIFIED**
- Retainer invoices go through Stripe on one product named "Mobius Digital retainer" (`account-health/worker/src/newclient.js:480-484`). **VERIFIED**
- A daily AI cost cap per client login already exists (`brandguard.js:127-130`). This is the seed of a usage meter. **VERIFIED**

Where Locus is already ahead of every tool in section 2: it writes to the ad account with a change log and undo, it has a human "Send" step on every client message, clients sign agreements and approve work in it, and it shows profit. No report tool or creative tool does any of these.

---

## 5. What an agency owner would find missing

Ranked by how early in a trial it stops them.

### A1. There is no agency account. One install is one agency.

- **What:** nothing in the workers belongs to an agency. No `agency_id` on any table or setting. The new build types the agency name in a config file and builds the worker addresses from it.
- **Where:** `profit/v5/config.js:10`, `:38-39`. Workers: search for `agency_id|org_id|tenant` returned nothing. Round 11 section 4 lists the constants. **VERIFIED**
- **Why it matters:** every tool in section 2 is sign up, name your agency, start. A buyer cannot even begin a trial. Selling installs one at a time works for the first three customers and no further.
- **Fix:** one agency record (name, owner, team domains, time zone, logo, colour, support email, app address, plan). v5 reads it at boot in place of `ORG_NAME`. Round 11 names this as piece 1. Decide now whether settings and keys get an agency column (true multi-tenant) or each customer gets an install with a setup checklist. Installs first is the cheap route.
- **Size:** L. The record and the v5 read are M. Per-agency settings and keys are L.

### A2. No white label of any kind.

- **What:** no setting for logo, colour, custom domain or sender address. Client invite email, links and the app address carry Mobius's name and domain.
- **Where:** `account-health/worker/src/clients.js:24-26`. `profit/v5/config.js:4`, `:10`. Round 11 section 2a tab 1 lists the screens. **VERIFIED**
- **Why it matters:** AgencyAnalytics, DashThis, Swydo, ManyRequests and Wayfront include logo, colours and a custom domain on the first paid plan. An agency will not send a client to a login page with another company's name on it. This is the first question on every agency demo.
- **Fix:** three levels, matching what the market gates. Level 1 on every agency plan: agency logo and accent colour on the client view, the sign-in page and reports, with "by Locus" in the footer. Level 2 on the upper plan: custom domain (Cloudflare custom hostnames), email from the agency's own address, and "by Locus" removed. Level 3 later: a logo and colour per client, as AgencyAnalytics does.
- **Size:** Level 1 M. Level 2 L.

### A3. Three fixed roles, and the menu knows only "client or not".

- **What:** owner, team, client. The menu test is `who === 'all' || role !== 'client'`. Money, Team and Agency settings are marked `team`, so a teammate sees the lines and the server refuses them.
- **Where:** `profit/v5/menu.js:110-117`, `:131`, `:136`. `brandguard.js:5-6`. **VERIFIED**
- **Why it matters:** AgencyAnalytics has custom permissions on its one plan. Swydo has role-based access to clients and features. Productive has a permission builder. ManyRequests lets you "decide who sees and does what, for your team and clients". An agency of eight has a contractor who must not see retainers and an account lead who must be able to invite a client. Round 11 found the same from the code side.
- **Fix:** five roles: Owner, Admin, Team, Contractor, Client (round 11 section 2a). In `menu.js`, change `who` from two words to a list of roles so a line a person cannot open is not drawn. Keep "brands this person can see" (the `userBrands` key exists). Do not build a permission builder. No tool under $25 a seat has one that people use.
- **Size:** M for the menu and the role list. L with the server checks.

### A4. The agency cannot choose what a client sees.

- **What:** a client login gets every brand line marked `all`, which is nearly the whole brand menu. The old per-client switches were removed.
- **Where:** `profit/v5/menu.js:16-73` (every line but Brand settings is `who: 'all'`). `clients.js:9`. **VERIFIED**
- **Why it matters:** `market.md` already noted that AgencyAnalytics and SuiteDash let the agency design the client's view. A buying agency has clients on different retainers. A client who pays for Meta only should not see an empty Amazon page or the profit page. Agencies also differ on showing spend, margin and the change log.
- **Fix:** per brand, one list of menu lines with a switch each, under Brand settings > People and sending. Default all on, as today. The `menuFor` filter already exists; it needs one more input. Add "See as client" per brand (the button exists in v5, README line 19).
- **Size:** M.

### A5. No report settings a team can change, and no schedule.

- **What:** weekly and monthly reports are fixed layouts drafted on fixed days. The only per-brand choice is on or off for weekly and monthly and a list of channels to hide. The new Reports page, "To send" and "Shared links" are all "Coming", and Shared links has no page behind it at all.
- **Where:** `profit/v5/STATUS.md:87`, `:99`. `profit/v5/menu.js:100-101` (Shared links has no old page). `report_config_json` read at `account-health/worker/src/worker.js:3553`, `:5219`. Layout from `profit/CLAUDE.md` ("Weekly/Monthly Reports follow the Daily Brief's split"). **VERIFIED** for the cites, **UNVERIFIED** that no other report option exists.
- **Why it matters:** this is the whole product for four of the tools in section 2. AgencyAnalytics has scheduling and report approvals. Swydo has one screen that lists every automated report. DashThis sends on a schedule from the agency's own address. An agency owner will ask "can I change what is in the report, when it goes, and who it comes from".
- **Fix:** not a drag and drop builder. Locus's fixed, well-made report is a strength. Add four things: sections on or off per brand, day and time per brand, the sender, and one agency screen listing every scheduled send with its next date (Swydo's idea). Keep the human Send step as "approve before it goes" and say so. That is AgencyAnalytics's report approval, and Locus already has it.
- **Size:** M.

### A6. There is no way to pay for Locus, and no limits.

- **What:** no plan, no billing page, no brand limit, no trial state. Agency settings has six tabs and none is "Plan and billing".
- **Where:** `profit/v5/menu.js:115-117`. **VERIFIED**
- **Why it matters:** it is the difference between a tool and a product. Every tool in section 2 has a pricing page and a card form.
- **Fix:** a plan on the agency record (edition, brands included, brands used, AI allowance, white label level, trial end). A "Plan and billing" tab that shows it and opens Stripe's hosted customer portal. Enforce one limit only at first: adding a brand over the count asks to add one to the bill.
- **Size:** M for the tab and the limit. L with Stripe subscriptions and metering.

### A7. A new agency cannot set itself up.

- **What:** there is no sign-up. Connections are one set of server secrets. The sign-in page in the new build hands over to the live one.
- **Where:** `profit/v5/STATUS.md:109`. Round 11 section 4 items 1, 3 and 6 (cited from `integrations.js:68-109`). **VERIFIED** for STATUS, **UNVERIFIED** for the round 11 cites (not re-read).
- **Why it matters:** AgencyAnalytics, Swydo, DashThis, Superads, ManyRequests and Wayfront all start with a 14 day trial and no card. Even the ones that sell by demo get you connected in one call.
- **Fix:** a five step setup: name and logo, connect Meta and Google by OAuth, add the first brand, invite the team, invite the first client. Until that exists, sell a paid setup (section 7) and use sample mode as the demo. Sample mode already runs with no login (`profit/v5/README.md:14`). AgencyAnalytics does the same with "Sales Demo Dashboards" (`market.md:278`).
- **Size:** L.

### A8. Agency money depends on the owner's private ledger.

- **What:** the Money page reads what each client paid from a separate app only this agency has. Retainers are created on one Stripe product with this agency's name.
- **Where:** `account-health/worker/src/agency.js:12-16`, `:43`, `:124`. `newclient.js:480-484`. **VERIFIED**
- **Why it matters:** Teamwork, Productive, Function Point and ManyRequests all show retainer, hours used and margin per client. A buying agency gets an error line on Money > Billing.
- **Fix:** read revenue per brand from the agency's own Stripe (invoices paid, by customer). Add a retainer amount and billing day to the client record for agencies that bill elsewhere. Name the Stripe product from the agency record. Each agency connects its own Stripe (Stripe Connect or a restricted key).
- **Size:** M for the read and the field. L for per-agency Stripe.

### A9. No time tracking, and capacity comes from Asana.

- **What:** no timers or timesheets anywhere. Team hours per brand are an estimate from Asana tasks completed. Workload is open Asana tasks.
- **Where:** search for `timesheet|time_entry|billable` in both workers returned nothing. `agency.js:17-22`, `:33-36`. **VERIFIED**
- **Why it matters:** an agency on Asana gets something useful. An agency on ClickUp, Teamwork or Monday gets blank pages for Team, Money > Margin and Production. All six ops tools have real time tracking.
- **Fix:** do not build timesheets. Two small things. First, show each person's open work against their weekly hours (the `agencyPeople` hours value exists). Second, let Locus's own tasks (My day) feed workload so Asana is one source and not the only one. Later, read time from Teamwork, ClickUp or Productive if a customer asks.
- **Size:** M. Making Production work without Asana is L and belongs to a later round.

### A10. The seasonal line is typed into the menu.

- **What:** "Black Friday" is a menu line in both views with the note "in season".
- **Where:** `profit/v5/menu.js:66-67`, `:97`. **VERIFIED**
- **Why it matters:** a buyer who signs up in March sees a Black Friday line. An agency with clients outside retail has other seasons. The owner's rule is that nothing is hard coded to his agency.
- **Fix:** the line's label, icon and visibility come from the active season in data. No active season, no line.
- **Size:** S.

### A11. No "per client" count on anything the agency pays for.

- **What:** AI cost is recorded per brand and there is a daily cap per client login, but nothing shows an agency what one brand costs to run in Locus.
- **Where:** `agency.js:24-28` (AI cost per brand). `brandguard.js:127-130`. **VERIFIED**
- **Why it matters:** Atria sells credits and Whatagraph sells usage tiers because AI cost is real and uneven. A research run in Locus costs real dollars (`profit/CLAUDE.md` records one at $0.58 and says a step can run 5 to 15 minutes). A flat price with no meter loses money on the heaviest customer.
- **Fix:** an AI allowance per brand per month on the plan, shown as a bar in Plan and billing. The per-brand cost table already exists; add the allowance and a soft stop.
- **Size:** M.

### What an agency owner would NOT find missing

Client approvals, client requests, agreements signed in the app, the change log with undo, the weekly meeting screens, the creator pipeline and profit by brand. None of the fifteen tools has all of these. Say so on the pricing page.

---

## 6. What a single brand would find missing

### B1. A brand cannot connect its own accounts.

- **What:** Meta, Google, Triple Whale, Slack and the AI keys are server secrets belonging to one agency. Clients are told to share their ad account with Mobius's business id.
- **Where:** round 11 section 4 items 3 and 6 (cited from `integrations.js:68-109`, `metaaccess.js:74`). **UNVERIFIED** (not re-read today).
- **Why it matters:** Motion, Atria, Foreplay and Superads all start with "Connect your ad account" and show data in minutes. A brand evaluating alone has no agency to do setup.
- **Fix:** OAuth connect per brand for Meta, Google, TikTok, Shopify and Klaviyo, stored per brand. Brand settings > Integrations is the right place (`menu.js:76`). It is "Coming" today (`STATUS.md:90`).
- **Size:** L.

### B2. Without Triple Whale, most of the app is empty.

- **What:** revenue, MER, new customers and attribution all come from Triple Whale. `profit/CLAUDE.md` says "nothing blended works without it".
- **Where:** `profit/CLAUDE.md` (Hard rules, "Adding a client starts in Settings"). Round 3 `tw-dependency.md` covers the detail. **VERIFIED** for the quote.
- **Why it matters:** a brand that has Triple Whale already pays $219 a month or more for much of what Locus shows (**UNVERIFIED** price). A brand without it cannot use Locus. Motion, Atria and Superads need only the ad account.
- **Fix:** a Shopify-plus-ad-platform mode: revenue and orders from Shopify, spend from the platforms, platform-reported sales labelled as such. The owner already said Triple Whale is "not a hard requirement" (mock feedback of Nov 24, from his notes). Round 3 sizes this.
- **Size:** L.

### B3. The brand edition has no owner of its own.

- **What:** in the brand view, Brand settings is `team` only, and "team" means the agency. There is no role for "the person at the brand who runs this account". A brand buyer signing in as `client` gets a trimmed menu with no settings, no Ask, no My day and no ad actions.
- **Where:** `profit/v5/menu.js:75`, `:123-124`, `:131-137`. **VERIFIED**
- **Why it matters:** "same features, one layer less" needs the brand's own people to be the team. Today the layer that would be removed is the one holding every control.
- **Fix:** an `edition` on the account record: `agency` or `brand`. In the brand edition, the buyer is Owner and their marketers are Team, the agency view switch is hidden, and `menuFor` returns the brand menu with team lines. The roles are the same five; only the default view changes.
- **Size:** M.

### B4. Six pages a brand needs exist only in the agency view.

- **What:** Meetings, Team, Money, Platform status, Shared links and "To send" live only in `AGENCY_MENU` with `a-` routes and brand `all`.
- **Where:** `profit/v5/menu.js:99-113`. **VERIFIED**
- **Why it matters:** a brand team of four still has a weekly meeting, people with work, and links it shares with a founder or an investor. With the agency view hidden those pages are gone.
- **Fix:** in the brand edition, show Meetings, Team and Shared links as lines in the brand menu, reading one brand. "To send" becomes "Reports > Schedule". Money (agency billing and margin) and Client list are dropped. Requests is renamed or hidden, since there is no client asking.
- **Size:** M once the pages exist.

### B5. "Coming" pages.

- **What:** 95 of 113 routes show a Coming page with a link to old Locus.
- **Where:** `profit/v5/STATUS.md:13`. **VERIFIED**
- **Why it matters:** a trial user who hits three Coming pages leaves. The old app they are sent to says Mobius on every screen.
- **Fix:** a sold build hides any line with no page. `menu.js` already knows which tabs have a file path; add one flag per tab, or filter at build time from the list of files.
- **Size:** S.

### B6. No ad library of its own.

- **What:** competitor and reference ads come through one workspace-wide Atria connection that belongs to the agency.
- **Where:** `profit/CLAUDE.md` ("Connect Atria (2026-09-29) ... One workspace-wide connection"). **VERIFIED** for the quote.
- **Why it matters:** Foreplay sells search over 200M+ ads from $49 a month and Atria from $129. A brand buyer will expect the Competitors and Reference ads tabs to work on day one.
- **Fix:** do not build a library. Let each account connect its own Atria or Foreplay (both ship an MCP server per their pricing pages), and show a plain "connect one of these" state otherwise. Meta's public Ad Library covers the basic competitor view.
- **Size:** M.

### B7. Agency words in a brand's app.

- **What:** the client-facing copy and several page names assume an agency is on the other side: Requests, "To send", "Client list", "See as client", "What we did".
- **Where:** `profit/v5/menu.js:72`, `:100`, `:104`. `profit/v5/README.md:19`. **VERIFIED**
- **Why it matters:** it reads as someone else's tool.
- **Fix:** one small word table keyed by edition, read where `menu.js` builds labels. Six to ten strings.
- **Size:** S.

### What a brand gets that the creative tools do not

Profit and pace against a plan, the full funnel, customers and repeat orders, email and SMS, ad actions with undo, and a calendar. Motion at $999 has none of these. That is the brand pitch.

---

## 7. Suggested plans and prices for Locus

### The table

| | **Brand** | **Agency** | **Agency Pro** | **Agency Scale** |
|---|---|---|---|---|
| **Price a month, paid yearly** | $299 | $499 | $999 | From $2,500, by quote |
| **Paid monthly** | $349 | $599 | $1,199 | |
| **Brands included** | 1 | 5 | 10 | 30 and up |
| **Each extra brand** | $199 (a second store) | $79 | $69 | $49 to $59 |
| **Team seats** | Unlimited | Unlimited | Unlimited | Unlimited |
| **Client logins** | Not applicable. 3 free view-only guests | Unlimited, free | Unlimited, free | Unlimited, free |
| **Features inside a brand** | All | All | All | All |
| **Ad actions with change log and undo** | Yes | Yes | Yes | Yes |
| **Agency view, roll-ups, meetings, money** | No | Yes | Yes | Yes |
| **Roles** | Owner, Team | Owner, Admin, Team, Client | Adds Contractor and "brands each person can see" | Adds single sign-on |
| **Client view** | | Agency logo and colour, "by Locus" shown | Custom domain, email from the agency's address, "by Locus" removed, choose what each client sees | Adds a logo and colour per client |
| **Reports** | Weekly and monthly, email to self | Scheduled per brand, approve before send | Adds sections on or off per brand and one screen of every send | Same |
| **Approvals and requests** | | Yes | Yes | Yes |
| **AI allowance** | $30 of AI use a month | $20 a brand a month, pooled | $25 a brand a month, pooled | By quote |
| **Extra AI** | $25 per $20 of use | Same | Same | Same |
| **Setup** | Self-serve. Or $500 done for you | $1,500 once, done with you | $2,500 once, includes moving the first 10 brands | By quote |
| **Trial** | 14 days, no card, once self-serve exists | Sample mode demo, then 30 day money back | Same | Pilot |
| **Support** | Chat and email | Chat and email | Shared Slack channel | Named person |

All numbers are a proposal. They are my judgment from the public prices in section 2, not from any test of what buyers will pay.

### Why these numbers

1. **Price per brand, not per seat or per ad spend.** Report tools that agencies like bill by client (AgencyAnalytics) or by source (Swydo). Tools that bill by total ad spend put an agency in the top tier on day one (Motion). Locus's own cost is also per brand: AI runs, sync and storage. Seats are unlimited in AgencyAnalytics, Swydo, DashThis, Whatagraph and Motion, and Locus wants editors, designers and contractors inside it, so do not tax seats.
2. **$79 a brand is the sum of what it replaces, with room.** $20 a client for reporting (AgencyAnalytics) plus $50 a brand for creative analytics (Foreplay Lens) is $70. Locus adds a client login, approvals, ad actions and profit. An agency of ten brands pays $894 on Agency. The same agency on AgencyAnalytics plus Foreplay Agency plus ManyRequests Pro pays about $200 + $389 + $99 = $688 and still has no ad actions, no profit and three logins. On Motion it would be in a "Let's chat" tier above $999.
3. **$499 with 5 brands is the floor because a smaller agency is not the buyer.** Under five clients an owner uses Sheets and a $69 report tool. The base fee also covers the fixed cost of an account that connects one brand and never grows.
4. **$999 for Agency Pro is one line under Motion's entry price.** A buyer can read it as "all of this for what Motion charges for creative analytics on one brand". It is also close to Atria Business at $959.
5. **White label is split the way the market splits it.** Logo and colour on every agency plan, because five tools include that on their first paid plan and an agency will not trial without it. Custom domain, own sender and removing "by Locus" on Pro, because ManyRequests, Whatagraph, Metricool and AgencyAnalytics hold some or all of those back.
6. **Choosing what a client sees is on Pro.** Atria, Motion and Metricool all put client or guest control on an upper plan. It is the feature a growing agency asks for at about ten clients.
7. **Brand at $299 sits between the cheap creative tools and Motion.** Atria Core is $129 and Superads is $125 for creative analytics alone. Motion is $999. Triple Whale's first paid tier is about $219 (**UNVERIFIED**). A brand that would buy a creative tool and a profit view pays about $350 for two tools. Locus at $299 is one. Do not go under $199: the AI cost per active brand does not allow it and a low price reads as a low-end tool.
8. **A second store on Brand is $199, on purpose.** It is higher than the agency's $79. A business with three brands should be on Agency at $499, and the price pushes it there. This keeps agencies from buying Brand plans one at a time.
9. **AI is an allowance in dollars, not credits.** Atria's credit table needs a FAQ to read. Locus already records AI dollars per brand and already has a daily cap per client login. "$20 of AI use a brand a month" is honest and needs no new unit. Pooling across brands is kind to agencies with a few heavy brands.
10. **Charge for setup while setup is manual.** Function Point charges an onboarding fee. Teamwork sells onboarding. Whatagraph and Motion give it only on the upper plans. Today a new agency needs a person to connect keys and move brands. $1,500 pays for that honestly and filters for serious buyers. Drop it for Brand once self-serve connect exists.
11. **No free plan.** Every free plan in section 2 is for a tool with near-zero cost per account. Locus has AI and sync cost from the first day.
12. **Annual discount of about 15%.** The range on the pages I read is 10% (Swydo) to 20% (AgencyAnalytics).

### What must exist before each plan can be sold

| Plan | Needs first | From |
|---|---|---|
| **Agency, sold as an install** | The agency record (A1), logo and colour (A2 level 1), five roles in the menu (A3), hide Coming lines (B5), season line from data (A10), report schedule (A5) | Sections 5 and 6 |
| **Agency Pro** | Custom domain and sender (A2 level 2), choose what a client sees (A4), money from Stripe (A8) | Section 5 |
| **Brand** | Edition flag and brand owner role (B3), the six pages in the brand menu (B4), own connections (B1), a mode without Triple Whale (B2), edition words (B7) | Section 6 |
| **Any self-serve plan** | Plan and billing (A6), setup steps (A7), AI allowance bar (A11) | Section 5 |

The first row is the shortest path to a paying second agency. It needs no multi-tenant work.

---

## 8. Do not build

1. **Timesheets and timers.** Six ops tools do it for $10 to $60 a seat. Read from them later.
2. **An invoice and estimate tool.** Stripe is enough. Show what was paid.
3. **A drag and drop report builder.** It is the whole product for four companies. Locus's fixed report with sections on or off is the better pitch.
4. **A permission builder.** Five roles and "brands this person can see".
5. **An ad library.** Connect Atria or Foreplay.
6. **Pricing by ad spend or revenue.** It punishes agencies and needs a spend audit each month.
7. **A free plan.**

---

## 9. Not verified, in one place

- **Motion.** The one-workspace-per-client rule and any agency plan are from a search summary. Motion's pricing page lists only brand tiers. `motionapp.com/faq` now redirects to `runneth.com/faq`, which says "Runneth is built by Motion". I did not confirm whether the Motion product still sells under its own name.
- **Triple Whale prices.** The pricing page returned 403. The $219 and $749 figures are from third-party pages.
- **Magic Brief.** The shutdown notice is on its own home page. I did not confirm what remains inside Canva.
- **AgencyAnalytics.** The pricing page shows one plan (Core) with white label, custom domain and custom email included. Its white label page says custom domain and sender are on "select plans", and its FAQ names older plans. The two pages disagree. The user-management page did not describe the permission model.
- **Productive.** The pricing page shows two different yearly prices per plan. Client portal, invoicing and retainers were not tied to a plan in the part I read.
- **ManyRequests.** Core and Pro prices were shown beside a "40% off, ends Oct 31" banner. The true list price may be $39 and $99 or $27 and $69.
- **Function Point.** Two prices per plan with no label for monthly or yearly. Onboarding fee amount not stated.
- **Metricool.** Monthly and yearly prices were not labelled. The last part of the page was not read.
- **Whatagraph, Swydo, Superads, Foreplay.** Roles, sender address and client access were "not stated" on the pricing pages. I did not open their help centres.
- **Locus.** I read `profit/v5/menu.js`, `STATUS.md`, `README.md`, `config.js`, and the cited lines of `brandguard.js`, `clients.js`, `agency.js`, `newclient.js`, `requests.js` and four lines of `worker.js`. I did not open the live app or the database. Everything cited "from round 11" was not re-read. That the report config holds only on or off and a hide list is from `profit/CLAUDE.md`, not from reading every use.
- **Sizes** are guesses. None was tested against the code.
- **The price table** is a proposal from public list prices. Nobody was asked what they would pay.
- **AI cost per brand per month** was not measured. The $20 allowance should be checked against the per-brand AI cost table on Money > Margin before it is published.

## Sources

- https://agencyanalytics.com/pricing
- https://agencyanalytics.com/feature/white-label
- https://agencyanalytics.com/feature/user-management
- https://whatagraph.com/pricing
- https://www.swydo.com/pricing/
- https://dashthis.com/pricing/
- https://motionapp.com/pricing
- https://runneth.com/faq
- https://www.foreplay.co/pricing
- https://www.tryatria.com/pricing
- https://www.superads.ai/pricing
- https://www.superads.ai/superads-for-agencies
- https://magicbrief.com/
- https://www.canva.com/newsroom/news/magicbrief-acquisition (search result, not opened)
- https://clickup.com/pricing
- https://www.teamwork.com/pricing/
- https://productive.io/pricing/
- https://functionpoint.com/pricing
- https://www.manyrequests.com/pricing
- https://www.manyrequests.com/features
- https://wayfront.com/pricing
- https://metricool.com/pricing/
- https://getkanal.com/blog/triple-whale-pricing (search result, not opened)
