# Outside reference 2: the wider market

Date: 2026-11-23. Read-only research. The Locus repo was NOT read for this file (by brief). Nothing in Locus, Meta or Slack was called or changed.

## How to read this

Evidence tags used on every finding:

- **[page]** = read from the vendor's own page or help doc today (URL in the Sources list at the bottom).
- **[search]** = from a web search summary today (vendor marketing or review sites, not opened in full).
- **[memory]** = from my own knowledge of the product, not re-checked today. Treat as UNVERIFIED.
- **[brief]** = a statement about Locus taken from the task brief, not from the code. Other auditors verify these.

There are no file:line references because this area has no repo files. URLs stand in for them.

Limits, stated up front:

- Triple Whale's help centre and changelog returned 403 to the fetcher. Its menu below is from search summaries plus memory. UNVERIFIED in detail.
- Most sources are vendor marketing. Feature names are reliable. Claims of results are not, and are left out.
- Prices differ between sources. I list them only as rough bands and they are UNVERIFIED.
- WelLTV (Well Copy) is the other outside reference and is not covered here. A search for it returned nothing public.
- Productive, ClickUp, Asana, HoneyBook, Ignition, Hotjar, Frame.io and Air are covered mostly from search summaries and memory. Menu detail for those is UNVERIFIED.

The five sections the brief asks for are kept, but adapted: "Inventory" is the inventory of the market tools, "Per view" is how the market handles portfolio vs one client vs client login, and so on.

---

## 1) Inventory: what each tool is, its menu, and what you can DO there

One block per tool. "Who" = who the screen is built for. "Do" = actions, not just charts.

### 1.1 Analytics and attribution

**Triple Whale** (Mobius already pays for it; Locus attribution is Triple Whale)
- Menu, as far as could be confirmed: Summary, Attribution (Pixel), Creative (Creative Cockpit), Dashboards / report builder, Moby (chat + Agents), Sonar (Send, Optimize), Compass (MMM + MTA + incrementality), Benchmarks, Cohorts / LTV, Product analytics, Live Orders, Customer Journeys, Activity feed, a multi-store agency view. [search] for Summary, Moby, Sonar, Compass, Creative Studio, Landing Pages, Benchmarks. [memory, UNVERIFIED] for Live Orders, Customer Journeys, Activity feed, Cohorts, multi-store "Pods" view.
- Summary: one page of pinned metric tiles grouped by source (Store, Meta, Google, Klaviyo, blended). Each section collapses. Who: founder and buyer. Do: pin, reorder, change date and compare. [memory, UNVERIFIED]
- Attribution: channel > campaign > ad set > ad table with a model switch. Do: change model and window, open an order's journey. [memory, UNVERIFIED]
- Moby 2: AI operator on live data. Analyzes, forecasts, writes reports and creative, and **queues actions for human approval**. Moby Agents = proactive alerts (CAC spike, creative fatigue). Moby chat is now embedded inside Summary and Attribution, not only on its own page. [search]
- Moby Creative Studio (image edits, ad variations) and Moby Landing Pages. [search]
- Sonar Send (feeds retention flows) and Sonar Optimize (server-side conversion data to ad platforms). [search]
- Ads Benchmarks: ranks you top 25% / median / bottom 25% of a peer group, per channel. [search]

**Polar Analytics**
- Modules: Dashboard library (P&L, Acquisition, Retention, Merchandising), Custom reporting, Multi-touch attribution, Ask Polar AI, Goal tracking, Alerts and scheduled reports, first-party pixel, Advertising Signals (CAPI), Klaviyo Audiences, Incrementality Testing (with a data scientist), Benchmarks across 4,000+ brands, Polar MCP, Polar Operator (acts from Slack), AI Data Engineer. [page]
- Who: brand operator and analyst. Do: ask a question and get a saved report, set a goal, schedule a report, push an audience to Klaviyo.
- Pattern worth noting: menu is grouped by business question (Acquisition, Retention, Merchandising, P&L), not by data source.

**Northbeam**
- Pieces: MTA (Clicks + Deterministic Views), MMM+, Incrementality, Apex (sends its attribution back into Meta and Axon), creative analytics, Profit Benchmarks (targets tied to real profit, not platform ROAS). [search]
- Who: larger brands and performance teams. Do: set profit-based targets per channel, feed data back to Meta.

**Daasity**
- Templates / Report Library of prebuilt dashboards. Flash dashboards: Daily Flash, Weekly Flash, Daily Flash vs Plan, Hourly Flash. Ecommerce Performance: orders and revenue, inventory, operations, product, repurchase rate, site funnels. Omnichannel (DTC + Amazon + retail). LTV and RFM. [search]
- Pattern worth noting: the "Flash" naming. One fixed daily page, same layout every day, with "vs plan".

### 1.2 Creative analytics and research

**Motion**
- Reports: Top Performing, Comparative Analysis, Leaderboard, Launch Analysis, Winning Combinations, Winning patterns report (AI). [search] [page]
- AI Tagging: auto-tags each creative by asset type, visual format, hook, angle. Meta-only for some features. [page] [search]
- AI agents: competitor ad tracking, pre-publish ad analysis, weekly report analyzer. Chat: "tell me which ads to make next". [page]
- Sharing: Snapshots (frozen report for outside people), live share links, hide sensitive data for freelancers or agencies. [page]
- Agency structure: one workspace per client (one ad account per platform per workspace). Folder structures can be copied across client workspaces. [search]
- Filters that matter: launch date, "Group by Landing Page". You define what "top performer" means, then it compares to account averages. [page] [search]
- Who: creative strategist and media buyer. Do: build and share a report. No pause or budget actions.

**Atria** (Mobius has an Atria connector in this session)
- Sections: Radar, Raya, Inspo, Boards, Launch, Reports, Analytics, Brand World. [page]
- Radar: grades every ad on hook, retention, click-through and conversion, then sorts into three piles: scale, iterate, leave alone. Has a "High iteration potential" tab. [page]
- Raya: AI creative strategist. Answers account questions, grades, tags, writes briefs, builds reports, works in Slack. [page] [search]
- Brand World: brand name, site, guidelines, products, personas, competitors. The AI drafts it, you review. [page]
- Launch: publishes ads to Meta. Reports: share reports and decks with clients, send to Slack on a schedule. [page]
- Who: strategist. Do: grade, brief, generate, launch.

**Foreplay**
- Five products named as a workflow: Research (Swipe File, Discovery, Spyder), Analysis (Lens), Production (Briefs). [page]
- Briefs: AI-built brief, shareable link, collects assets from outside people, due dates and statuses. [page] [search]
- Lens: creative analytics on your own ad account, flat price not tied to spend. [search]
- Pattern worth noting: the menu IS the workflow. Three verbs, in order.

### 1.3 Retention and LTV

**Lifetimely (AMP)**
- Daily P&L (also emailed daily), LTV cohort reports segmented by product, channel or segment, CAC vs LTV over time, predictive LTV, benchmarks, QuickBooks link, Shopify + Amazon. [search]

**Peel**
- Magic Dash (AI dashboard from a question), Daily Insights Report (Slack and email: which metrics are trending up or down), RFM Analysis (10 segments), Audiences (Dashboard, Traits, Overlap) with push to Klaviyo / Attentive / Facebook, Customer Cohorts, Subscription Analytics, Market Basket Analysis, Product Performance, Customer Purchasing Journey (1st to 4th order), Annotations on Graphs, Trackable Goals. [page]
- Who: retention marketer. Do: build an audience and push it, annotate a chart, set a goal.

### 1.4 Email and SMS

**Klaviyo's own analytics**
- Base: dashboards (prebuilt "Business review"), experiments, metrics, benchmarks (peer group by industry and size), deliverability insights, custom reports, scheduled reports. [search]
- Paid add-on (Marketing Analytics, shown under "Personalization" in the left nav): Customer insights, Catalog insights, Predictive models. Reports: Funnel analysis, Conversion overview, RFM analysis, Audience performance summary, Cohort analysis, Product analysis, Customizable CLV. [page]
- Who: email marketer. Do: build a segment from an RFM group, schedule a report.

### 1.5 Site behaviour

**Microsoft Clarity** (free; VetriPaws already shared a Clarity token per CLAUDE.md memory)
- Capabilities: Dashboard (incl. E-commerce insights, Content insights, Performance widget), Session recordings (visitor profiles, live), Heatmaps (click, scroll, area, conversion), Filters and segments, Funnels and smart events, Copilot (chat, session summaries, heatmap summaries), AI Visibility (bot activity, AI citations), Ad campaign insights, Benchmarks, Data Export API, email notifications. [page]
- Who: CRO person. Do: watch sessions, build a funnel, ask Copilot.

**Hotjar (Contentsquare)**
- Same core (recordings, heatmaps) plus the thing Clarity lacks: surveys, feedback widget, interviews. [search]

### 1.6 Reporting to clients

**AgencyAnalytics**
- Product menu: Integrations, Client Knowledge, MCP Server, Dashboards, Metrics, Reports, Client Portal, White Label, Rank Tracker, AI Tracker. [page]
- Features are grouped under five verbs: AI Features, Gain Insights, Manage Clients, Monitor Performance, Share Results. [page]
- Notable: Roll-up Reports and Roll-up Table (all clients side by side), Alerts, Anomaly Detection, Goal and Budget Tracking, Forecasting, Benchmarking, Smart Dashboards / Smart Reports (auto-built), Custom Comments (your written commentary on the report), Presentation Mode, Client Messaging, Tasks, Sales Demo Dashboards, Bulk Reporting Operations (change templates and schedules across all clients at once), AgencyAI (answers with the source report cited), Client Knowledge (per-client context the AI reads). [page]

**Whatagraph**
- Source groups / tags by client or account manager, drag-and-drop reports, white label, scheduled PDF, password-protected live link, reports in the client's language and currency, Whatagraph IQ (IQ report creation, IQ themes, IQ summary, IQ chat). Alerts are basic goal tracking only. [search]

### 1.7 Creative production and approvals

**Ziflow**
- Multi-stage review (parallel or sequential), checklist per stage, version stacking and visual compare, auto-lock of old versions, threaded comments, frame-accurate video notes, safe-zone overlays, branded intake forms, SLA triggers and reminders, e-signature, audit trail, decision log, ReviewAI (checks a proof against a checklist, pass or fail with reason). [page]

**Frame.io** (Mobius uses it)
- Frame-accurate video comments, review links, version stacks, multi-stage approval. Weak outside video. [search]

**Air** (Mobius uses it for real people photos)
- Asset library first. Version stacking, approval and Kanban status stay attached to the asset. [search]

### 1.8 Project, task and agency operations

**Teamwork.com**
- Menu grouped by outcome: Manage projects (Client view, client portals, Intake forms, Proofs, Projects and tickets, automations), Resource and report (Workload Planner, capacity, Utilization, Reports, My Calendar), Improve profitability (Budgets, budget alerts, Retainers that roll over or flag overspend, Time tracking, Rates and quotes, accounting links), TeamworkAI (draft client reports, summarize threads, auto-assign, flag margin risk). [page]

**Productive**
- Budgeting (hourly, fixed, mixed), resource planning, profitability and utilization, 50+ agency reports, clients added free. [search] Menu detail UNVERIFIED.

**ClickUp / Asana** (Mobius uses Asana)
- Asana: Portfolios (all projects, status colour, owner), Workload, Goals, Forms, status updates, templates. ClickUp: Spaces > Folders > Lists, guest access, dashboards, forms, docs. [memory, UNVERIFIED]

### 1.9 CRM, proposals, billing

**Ignition**: proposals, engagement letters, recurring billing, out-of-scope billing, Xero / QuickBooks sync. [search]
**HoneyBook**: lead pipeline, contracts, invoices, payments, AI lead management. [search]
**SuiteDash**: CRM, Deals and Sales Pipeline, Proposals, Estimates, Contracts and eSigning, Invoicing, Subscriptions, Client Onboarding, Forms with automations, LMS. [page]

### 1.10 Client portals

**Assembly (was Copilot)**
- Client side: Home tab, Messages, Files, Contracts, Invoices, project tracker (stages and what is due next), custom apps. Internal side: CRM (contacts, companies, tags, statuses), workflow builder, AI app builder, AI assistant that answers client questions from your documents. [page]

**SuiteDash**: white-label portal with custom domain, branded login, branded PWA, Dashboards and Portal Pages, Secure Messaging, File Exchange. [page]

### 1.11 Benchmarks

**Varos**: peer groups ("Default Peer Group" = companies most like you), ROAS / CPA / CPM / CTR vs peers, weekly email. Its core question: "was the CPM spike my ad or the market?" [search]
Also inside: Triple Whale Benchmarks, Klaviyo benchmarks, Polar Benchmarks, Clarity Benchmarks, AgencyAnalytics Digital Benchmarking, Northbeam Profit Benchmarks. [page] [search]

### 1.12 AI assistants

Every tool now has one. Named: Moby (Triple Whale), Ask Polar / Polar Operator, Raya (Atria), Motion's assistant and agents, AgencyAI, Whatagraph IQ, Clarity Copilot, TeamworkAI, Ziflow ReviewAI, Peel Magic Dash. Three tools also ship an MCP server (Triple Whale, Polar, AgencyAnalytics). [page] [search]

---

## 2) Per view: how the market handles portfolio vs one client vs client login

This is the part most relevant to Cole's "agency view and client view are mixed" complaint.

### 2.1 Portfolio view (all clients)

- **A roll-up table, one row per client.** AgencyAnalytics calls it Roll-up Table and Roll-up Reports. Asana calls it Portfolio. Teamwork shows margin by project, client and portfolio. [page] [memory]
- **Columns are health, not detail.** Status colour, goal vs actual, spend pacing, alerts open, last report sent. Clicking a row enters that client. [page] [memory]
- **Things that only exist at portfolio level:** staff and permissions, billing and retainers, capacity and workload, report templates and bulk schedule changes, the sales pipeline. AgencyAnalytics groups these under "Manage Clients". Teamwork groups them under "Resource and report" and "Improve profitability". [page]
- **Nobody puts per-client work pages in the portfolio menu.** You pick the client first, then the menu changes.

### 2.2 One client picked (team)

- **A workspace per client.** Motion: one workspace per client, same folder structure copied to each. Atria: one Brand World per brand. Triple Whale: one store, with a store switcher. [search] [page]
- **The menu is identical for every client.** Only the data changes. This is why copying folder structures matters to Motion's agency users.
- **Per-client context is a named place.** AgencyAnalytics "Client Knowledge". Atria "Brand World". Both feed the AI. [page]

### 2.3 Client login

- **The client sees a short, separate menu.** Assembly's client menu is Home, Messages, Files, Contracts, Invoices, plus a project tracker. That is about six items. [page]
- **Client pages are read-only results plus a few clear asks.** View results, approve or comment on creative, pay an invoice, send a message, upload a file. Nothing else.
- **The agency chooses what the client sees.** AgencyAnalytics and SuiteDash let you design the client dashboard. Motion lets you hide sensitive data on shared reports. [page]
- **The agency's written commentary travels with the numbers.** AgencyAnalytics "Custom Comments", Whatagraph IQ summary. Clients read the words first. [page] [search]
- **"View as client" preview.** Common in portal tools so the team can check what the client sees. [memory, UNVERIFIED]

### 2.4 Things the market shows in the wrong view (so Locus can avoid them)

- Triple Whale and Polar are built for the brand, not the agency. Their multi-store views are thin. An agency ends up logging in store by store. [memory, UNVERIFIED]
- Motion and Atria have no real client login. Clients get share links. That means no single place for a client to see everything.
- AgencyAnalytics has the best portfolio and client split, but no ad actions, no creative production and no profit. It is reporting only.
- Portal tools (Assembly, SuiteDash) have the best client menu, but know nothing about ads.

No single product does portfolio + ad actions + creative pipeline + client portal. That is the gap Locus fills. The lesson is not to copy any one of them. It is to copy the **split** from AgencyAnalytics and Assembly, and the **depth** from Triple Whale, Motion and Atria.

---

## 3) Problems the market has already solved (patterns), and how Locus looks against them

Locus-side statements here come from the brief only [brief]. Other auditors confirm them in code.

### 3.1 Naming: nouns people already know

What the market calls things:

| Idea | Market words | Evidence |
|---|---|---|
| One-page daily numbers | Summary, Overview, Home, Flash | Triple Whale, Daasity [search] |
| What is running in the ad account | Campaigns, Ads, Live ads | [memory] |
| Which creatives win | Creative, Top Performing, Leaderboard, Radar | Motion, Atria [page] |
| What to do today | Recommendations, Actions, Scale / Iterate / Leave alone, Alerts | Atria, Moby [page] [search] |
| New ads going out | Launch | Atria [page] |
| Making ads | Briefs, Production, Studio, Ad Maker | Foreplay, Triple Whale [page] [search] |
| Review | Proofs, Review, Approvals | Teamwork, Ziflow [page] |
| Profit | P&L, Profit | Lifetimely, Polar [search] [page] |
| Customers over time | Retention, Cohorts, LTV, Customers | Peel, Polar [page] |
| Email and SMS | Email and SMS, Campaigns, Flows | Klaviyo [page] |
| Site behaviour | Recordings, Heatmaps, Funnels | Clarity [page] |
| Client reports | Reports | AgencyAnalytics [page] |
| All clients | Clients, Portfolio, Roll-up | AgencyAnalytics, Asana [page] [memory] |

Against that table, the Locus labels Cole flagged [brief]:

- **"Calls"** is not used by any tool for ad decisions. In agency software "calls" means meetings. Market words: Recommendations, Actions, To do, Alerts. Atria's three piles (Scale, Iterate, Leave alone) are the clearest.
- **"Make"** is vague. Market: Briefs, Production, Creative, Studio.
- **"Money"** is vague between ad spend, store profit and agency billing. Market splits these: Profit / P&L (the client's store) vs Billing / Retainers (the agency's own money, portfolio level only).
- **"Store"** and **"Site"** overlap. Market: Store = Shopify sales and products. Site = behaviour (funnels, recordings, speed). If both exist, each needs its noun to say which.
- **"Launch"** is fine. Atria uses the same word. It only needs a purpose line.
- **"Social"** is fine if it means organic posts. Ads tools never use it for paid.

### 3.2 Page header pattern

Every strong tool uses the same header, top to bottom [page] [memory]:

1. Page name (a noun).
2. One line saying what the page is for.
3. Scope controls on one row: client or store, date range, compare to, attribution model.
4. One primary action on the right (Share, Export, New report, Launch).
5. A freshness stamp ("updated 12 min ago") and data source.

Cole's complaint "pages do not say what they are for" [brief] is item 2. The market treats it as fixed furniture, not optional copy.

### 3.3 Long pages: how the market splits them

- **Tabs for different questions, not different data sources.** Klaviyo: Customer insights / Catalog insights / Predictive models. Atria Radar: Scale / Iterate / Leave alone. Daasity: Daily / Weekly / vs Plan / Hourly. [page] [search]
- **Collapsible sections with pinning** on the one summary page (Triple Whale Summary). The user decides what is on top. [memory, UNVERIFIED]
- **A fixed first screen.** Flash and Summary pages fit above the fold: 6 to 10 tiles, one trend, one list of alerts. Detail lives one click down.
- **Drill-down is a side panel or a new level, never a longer page.** Channel > campaign > ad set > ad, with a breadcrumb. Clicking an ad opens a drawer with the creative, its numbers, and its history.

Rule of thumb seen across all of them: if a page needs more than about two screens of scroll, it is two pages.

### 3.4 "What is live right now"

Cole cannot easily see what is live in the ad account [brief]. In the market this is the default view, not a feature:

- The ads table defaults to **Active only**, with a status filter chip. [memory]
- It is a tree: campaign > ad set > ad, with budget, spend today, and status dot on each row. [memory]
- Motion and Atria show it as a **thumbnail grid**, because buyers recognise the creative faster than the name. [page]
- Launch date is a first-class filter ("launched in the last 7 days"). [page]
- Scheduled and paused-with-a-start-date items sit in their own "Scheduled" group. UNVERIFIED as a named feature in these tools, but Ads Manager itself does it.

### 3.5 Recommendations with an approve step

- Moby 2 queues actions for human approval. [search]
- Atria Radar sorts ads into three piles with a reason. [page]
- Polar Operator acts from Slack. [page]
- AgencyAI answers with the source report cited. [page]

Pattern: the AI proposes, shows why with the numbers, a person approves, the change is logged. From the brief and CLAUDE.md memory, Locus already works this way (calls, meta_write, Change Log with undo). That is at or ahead of the market. The gap is the label and the layout, not the feature.

### 3.6 Goals, alerts, annotations

Table stakes everywhere: set a target per metric, see pace against it, get an alert when it breaks. Peel and AgencyAnalytics add **annotations on charts** ("sale started", "site down") so nobody has to explain a spike twice. [page]

### 3.7 Empty states and setup

- Clarity: "you can start gaining insights within minutes without configuring dashboards". [page]
- AgencyAnalytics: Smart Dashboards and Smart Reports build themselves from whatever is connected. Sales Demo Dashboards exist so an empty account never looks empty. [page]
- Atria: the AI drafts Brand World, you review. [page]

Pattern: an empty page says what is missing and has one button to fix it. A new client gets a filled first screen on day one.

### 3.8 Things the market does badly (do not copy)

- Feature sprawl in the top menu. Triple Whale now lists Summary, Attribution, Creative, Dashboards, Moby, Sonar, Compass, Benchmarks and more. New users report it as hard to learn. [search, G2-style complaints about Northbeam complexity; Triple Whale by memory, UNVERIFIED]
- Product brand names as menu items (Sonar, Compass, Lens, Spyder, Radar, Raya, Apex). They need a tour to understand. Plain nouns win.
- Reporting tools with no actions. The buyer reads the report, then opens Ads Manager anyway.
- Client portals with no numbers. The client logs in to pay, not to learn anything.

---

## 4) Table stakes vs differentiators, per category. And what still happens outside one tool

### 4.1 The table

| Category | Table stakes (every serious tool has it) | Differentiators (only the best have it) |
|---|---|---|
| **Analytics** | One summary page. Blended ROAS / MER, CAC, AOV, new vs returning. Date and compare. Channel > campaign > ad drill-down. First-party pixel. Goals. Scheduled email or Slack report. | Profit-based targets (Northbeam Profit Benchmarks). Incrementality and MMM (Compass, Polar, Northbeam). Sending better conversion data back to Meta (Sonar Optimize, Apex, Polar CAPI). "vs plan" daily flash (Daasity). AI chat embedded in the page you are on (Moby in Summary). |
| **Creative analytics** | Thumbnail grid sorted by spend or ROAS. Hook rate, hold rate, CTR, CPA per creative. Group by name parts. Share link. | Auto-tagging by hook, format, angle (Motion, Atria). Letter grades and three piles: scale / iterate / leave alone (Atria Radar). Launch Analysis: new tests vs proven winners (Motion). Group by landing page (Motion). Competitor ad tracking (Foreplay Spyder, Motion agent). Pre-publish ad check (Motion agent). |
| **Retention / LTV** | Cohort table. LTV at 30/60/90/365. Repeat rate. New vs returning revenue. | Predictive LTV (Lifetimely). RFM with one-click push to Klaviyo / Meta (Peel, Klaviyo). Purchasing journey 1st to 4th order and market basket (Peel). LTV by first product and by acquisition channel (Lifetimely). Daily P&L by email (Lifetimely). |
| **Email / SMS** | Campaign and flow revenue. Open, click, placed order rate. List growth. Deliverability. | Peer benchmarks by industry and size (Klaviyo). Funnel analysis and predictive CLV (Klaviyo add-on). Recovering audiences Klaviyo misses (Polar, Sonar Send). Audience overlap (Peel). |
| **Site behaviour** | Funnel: sessions > product view > add to cart > checkout > purchase. Recordings. Heatmaps. Page speed. | AI summaries of sessions and heatmaps (Clarity Copilot). Ad campaign insights: behaviour after an ad click (Clarity). Conversion heatmaps for Shopify (Clarity). Surveys and feedback widget (Hotjar). |
| **Reporting to clients** | Branded dashboard. Scheduled report. PDF and live link. Templates. | Roll-up across all clients (AgencyAnalytics). Written commentary and AI summary on the report (AgencyAnalytics, Whatagraph IQ). Bulk edit of every client's report at once. Anomaly detection. Presentation mode for calls. Per-client AI context (Client Knowledge). |
| **Creative production and approvals** | Board with stages. Comment on the asset. Version history. Share link for outside reviewers. | Multi-stage approval with a checklist per stage (Ziflow). Side-by-side version compare. AI check against brand rules before a human sees it (ReviewAI). Brief that collects assets from outside people (Foreplay Briefs). Safe-zone overlays for 9:16. Brief > asset > live ad > result on one record (no public tool does this fully). |
| **Project / task** | Tasks, owners, due dates. Board and list. Templates. Forms for intake. | Workload and capacity by person (Teamwork, Asana). Retainer budgets with overspend flags (Teamwork). Portfolio status per client. Auto-assign by availability (TeamworkAI). |
| **CRM / proposals / billing** | Pipeline. Proposal with e-sign. Recurring invoice. Card payment. | Out-of-scope billing (Ignition). Proposal that turns into the onboarding checklist (SuiteDash). Margin per client from time and cost (Teamwork, Productive). |
| **Client portal** | Branded login. Messages. Files. Invoices. | Client Home that says what is due from them (Assembly). Custom apps per client. AI that answers client questions from your docs (Assembly). Branded mobile app (AgencyAnalytics, SuiteDash). |
| **Benchmarks** | Industry median for CPM, CTR, CPA, ROAS, conversion rate. | Peer group matched to your size and category (Varos, Klaviyo). "Is it me or the market" framing (Varos). Top 25% / median / bottom 25% bands (Triple Whale). |
| **AI assistant** | Chat over your data. Daily or weekly digest. | Proposes actions and waits for approval (Moby 2). Cites the source report (AgencyAI). Works inside Slack (Polar Operator, Raya). MCP server so Claude or ChatGPT can query it (Triple Whale, Polar, AgencyAnalytics). Per-client knowledge file. |

### 4.2 What an agency still does outside any one tool (the stitching)

From the market side, an ecommerce agency without Locus runs roughly 10 to 14 logins:

1. Ads Manager: launch, pause, budgets, audiences. No analytics tool except Atria (Launch) and Moby (queued actions) writes to Meta.
2. Triple Whale / Polar / Northbeam: attribution and summary.
3. Motion / Atria / Foreplay: creative analytics and research.
4. Klaviyo: email and SMS.
5. Shopify: orders, products, discounts, theme.
6. Clarity / Hotjar: recordings.
7. AgencyAnalytics / Whatagraph / Sheets: client report.
8. Asana / ClickUp / Teamwork: tasks.
9. Frame.io / Air / Ziflow: review and assets.
10. Slack: client comms.
11. Ignition / HoneyBook / QuickBooks: proposals and invoices.
12. Fireflies or similar: call notes.
13. Varos: benchmarks.

Hand-offs that no tool closes: brief to asset to live ad to result; a client "yes" to a budget change; call notes to tasks; the weekly "what we did" message.

### 4.3 Data Mobius very likely has that the market would surface

Marked UNVERIFIED for Locus (the repo was not read). Based on connectors visible in this session and the CLAUDE.md memory notes:

- Triple Whale warehouse (moby MCP): cohorts, LTV, product journeys, pixel journeys. The market shows these as Retention pages.
- Atria connector: creative tags, grades, competitor ads.
- Clarity (VetriPaws token shared per memory): funnels and recordings per landing page.
- Meta: launch date per ad, frequency, activity log (who changed what). The market shows launch-date cohorts and a change feed.
- Fireflies: call transcripts. No market tool turns these into client-visible action items.
- Klaviyo connector: flow and campaign revenue, benchmarks.
- Asana, Frame, Air, Slack: status of creative work and client comms.

---

## 5) Recommendations for Locus (from the outside view)

Each has a one-line reason and a rough size. S = under a day. M = a few days. L = a week or more. These are market-led; the code auditors should confirm what already exists before anything is built.

### 5.1 Structure

1. **SPLIT the menu into three, by view. (M)** Portfolio menu (all brands), brand menu (one brand), client menu (client login). Reason: every tool that serves agencies well does this (AgencyAnalytics, Assembly, Motion workspaces); mixing them is Cole's top complaint.
2. **BUILD a portfolio home that is one roll-up table. (M)** One row per brand: MER vs goal, spend pace, open actions, creative waiting, last client update. Reason: AgencyAnalytics Roll-up and Asana Portfolio are the standard; it answers "who needs me today".
3. **MOVE agency-only things to the portfolio menu only. (S)** Team, billing and retainers, client logins, templates, pipeline. Reason: market keeps these out of the per-client menu.
4. **Keep the brand menu identical for every brand. (S)** Reason: Motion agencies copy the same folder structure to every client so nobody has to relearn.
5. **Client menu of about six items. (M)** Suggested: Home, Results, Ads, Creative to review, Updates, Messages or Files. Reason: Assembly's client menu is six items; clients come to see results and answer asks.
6. **BUILD "View as client". (S)** Reason: the team must see exactly what the client sees before sending a link.

### 5.2 Names

7. **RENAME "Calls" (under Ads). (S)** Options in market order: Actions, Recommendations, To do. Reason: "calls" means meetings in agency software; no ads tool uses it.
8. **RENAME "Make". (S)** To Creative or Production (Briefs inside it). Reason: Foreplay and Teamwork words; a noun says what is there.
9. **SPLIT "Money". (S)** Profit (the brand's P&L) in the brand menu; Billing (Mobius's own retainers) in the portfolio menu only. Reason: the market never mixes client profit with agency billing.
10. **Clarify "Store" vs "Site". (S)** Store = sales and products (Shopify). Site = funnel, speed, recordings. Or merge into one "Store" page with tabs Sales / Products / Funnel. Reason: Daasity and Clarity keep these distinct; two vague nouns side by side confuse.
11. **Keep "Launch", keep "Social". (S)** Add a purpose line to each. Reason: Atria uses Launch; Social is fine for organic.
12. **No product brand names in the menu. (S)** Reason: Sonar, Compass, Radar, Lens all need a tour. Plain nouns do not.

### 5.3 Every page

13. **One header pattern on every page. (M)** Name, one-line purpose, scope row (brand, dates, compare), one primary action, freshness stamp with source. Reason: fixed across Triple Whale, Motion, AgencyAnalytics; fixes "pages do not say what they are for".
14. **Two-screen rule. (M)** Any page longer than about two screens becomes tabs named after questions. Reason: Klaviyo, Atria and Daasity all split by question.
15. **Drill-down in a drawer, not a longer page. (M)** Click an ad: creative, numbers, history, actions. Reason: standard in Motion and Triple Whale.
16. **Empty states with one fix button. (S)** Reason: Clarity and AgencyAnalytics never show a blank page.

### 5.4 Ads

17. **BUILD "Live now" as the default Ads view. (M)** Active only. Campaign > ad set > ad tree with budget, spend today, status. Toggle to thumbnail grid. Groups for Scheduled and Recently paused. Reason: it is the default in every ads tool and Cole asked for it directly.
18. **Three piles on the actions page. (S)** Scale / Fix or refresh / Turn off, each with the reason and the numbers, then Approve. Reason: Atria Radar's layout is the clearest in the market; Moby 2 uses the same approve step.
19. **Launch-date filter and "new vs proven" view. (S)** Reason: Motion's Launch Analysis; answers "are the new ads working".
20. **Group ads by landing page. (S)** Reason: Motion feature; it would have caught the I&G $149 page sooner.
21. **Change feed on the Ads page. (S)** Who changed what, when, with undo. Reason: Triple Whale has an activity feed; Locus already logs changes, so this is mostly display. UNVERIFIED how visible it is today.

### 5.5 Creative

22. **One record from brief to result. (L)** Brief > asset versions > approval > live ad > performance, on one card. Reason: no public tool closes this loop; it is the strongest differentiator available to Locus.
23. **Approval stages with a checklist. (M)** For example: no AI people, 4K, offer matches site, dates correct. Reason: Ziflow stages and ReviewAI; Mobius's own rules (CLAUDE.md memory) are already a checklist.
24. **Auto-tag creatives by hook, format, angle. (M)** Reason: table stakes in Motion and Atria; feeds the strategist notes to Ahsan.

### 5.6 Results, retention, site

25. **Daily "Flash" first screen per brand. (S)** Six to ten tiles vs goal and vs plan, one trend, open alerts. Reason: Daasity Flash and Triple Whale Summary; fits one screen.
26. **Retention page from Triple Whale data. (M)** Cohorts, LTV at 60/90, repeat rate, first-product LTV. Reason: table stakes in Lifetimely and Peel; data is already in the TW warehouse.
27. **Site page with funnel plus Clarity link. (M)** Funnel by landing page, with a "watch sessions" link out. Reason: Clarity's ad campaign insights; no need to rebuild recordings.
28. **Annotations on charts. (S)** Reason: Peel and AgencyAnalytics; sale dates and outages explain spikes once.
29. **Benchmarks strip. (M)** Top 25% / median / bottom 25% for CPM, CTR, CPA. Reason: Triple Whale and Varos framing "is it me or the market". Source would be Meta's own benchmark endpoints or TW. UNVERIFIED which is available.

### 5.7 Clients

30. **Client Home that leads with words, then numbers, then asks. (M)** "What we did this week", three numbers vs goal, "we need from you". Reason: AgencyAnalytics Custom Comments and Assembly's Home; clients read words first.
31. **Presentation mode for client calls. (S)** Reason: AgencyAnalytics feature; replaces a deck.
32. **Per-brand knowledge file the AI reads. (S)** Reason: AgencyAnalytics Client Knowledge and Atria Brand World. Mobius's memory notes already are this; surface them as a page.

### 5.8 Agency operations

33. **Retainer and margin per client at portfolio level. (M)** Reason: Teamwork and Productive treat it as core; today it sits in separate ledgers per memory notes.
34. **Workload by person. (M)** Reason: Teamwork Workload Planner and Asana Workload; needed before Asana can be dropped.
35. **Intake form to card. (S)** Reason: Teamwork and Ziflow intake forms; cuts Slack requests.
36. **Call notes to tasks. (M)** Fireflies summary becomes proposed tasks and a client recap. Reason: no market tool does it; closes a real hand-off.
37. **Leave proposals and invoicing outside for now. (none)** Reason: Ignition and QuickBooks do it well and it is not daily work.

### 5.9 AI

38. **Put the AI inside each page, not only on its own page. (M)** A box on the page that already knows the brand and date range. Reason: Moby moved into Summary and Attribution in 2026.
39. **Always cite the source. (S)** Reason: AgencyAI answers with the source report; builds trust.
40. **Keep "suggest, then approve". (none)** Reason: Moby 2 just arrived at the model Locus already uses.

### 5.10 Do not build

- MMM or incrementality testing. Triple Whale Compass covers it.
- Session recording. Link to Clarity.
- An ad swipe library. Atria and Foreplay cover it.
- A drag-and-drop report builder. Fixed good pages beat a builder for eight brands.

---

## Sources

Fetched pages [page]:

- AgencyAnalytics features: https://agencyanalytics.com/features
- Atria getting started: https://intercom.help/atria-e5456f8f6b7b/en/articles/12454857-what-is-atria-and-how-to-get-started
- Foreplay overview: https://help.foreplay.co/articles/9877831-wtf-is-foreplay
- Polar Analytics pricing and modules: https://www.polaranalytics.com/pricing
- Klaviyo Marketing Analytics: https://help.klaviyo.com/hc/en-us/articles/33789259613595-Getting-started-with-Marketing-Analytics
- Peel product: https://www.peelinsights.com/product
- SuiteDash features: https://www.suitedash.com/features/
- Teamwork for agencies: https://www.teamwork.com/solutions/agencies/
- Microsoft Clarity overview: https://learn.microsoft.com/en-us/clarity/setup-and-installation/about-clarity
- Ziflow compare: https://www.ziflow.com/compare
- Motion home: https://www.motionapp.com/
- Motion reporting hub: https://help.motionapp.com/en/collections/12661959-reporting-insights-hub
- Assembly home: https://assembly.com/

Search summaries [search]:

- Triple Whale: https://www.triplewhale.com/product-updates , https://www.triplewhale.com/blog/triple-whale-product-updates-sept-2026 , https://triplewhale.com/pricing , https://www.triplewhale.com/blog/ads-benchmarks
- Motion: https://help.motionapp.com/en/articles/8757186-how-reports-work-tips-tricks-in-motion , https://motionapp.com/faq
- Northbeam: https://www.northbeam.io/mmm-plus , https://www.northbeam.io/apex , https://www.g2.com/products/northbeam/reviews
- Lifetimely: https://www.useamp.com/lifetimely , https://apps.shopify.com/lifetimely-lifetime-value-and-profit-analytics
- Varos: https://varos.com/blog/varos-dashboard-v2 , https://varos.com/integrations/facebook-ads
- Whatagraph: https://whatagraph.com/agencies , https://whatagraph.com/reviews/whatagraph
- Klaviyo: https://www.klaviyo.com/solutions/analytics , https://www.klaviyo.com/features/reporting
- Daasity: https://help.daasity.com/core-concepts/dashboards/report-library , https://help.daasity.com/core-concepts/dashboards/report-library/ecommerce-performance/flash-dashboards
- Clarity vs Hotjar: https://www.hotjar.com/blog/hotjar-vs-microsoft-clarity , https://www.crazyegg.com/blog/microsoft-clarity-vs-hotjar/
- Productive: https://productive.io/industries/agency-management-software/
- Frame.io / Air / Ziflow: https://air.inc/comparison/air-vs-frame-io , https://www.ziflow.com/blog/ziflow-vs-frameio
- Ignition / HoneyBook: https://www.g2.com/compare/honeybook-vs-ignition
- Atria: https://www.tryatria.com/blog/meet-raya-the-ai-creative-strategist
- Foreplay: https://www.foreplay.co/post/foreplay-2-0 , https://foreplay.co/pricing
- Polar: https://www.polaranalytics.com/features/ask-polar

Could not be read (403): https://kb.triplewhale.com/en/ and https://www.triplewhale.com/whats-new
