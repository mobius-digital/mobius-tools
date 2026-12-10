# The new Locus: structure proposal, client first

Date: 2026-11-23. Read-only design work. Nothing in the repo, Locus, Meta, Klaviyo or Slack was changed.

Sources: the 16 audit reports in this folder (history, views-nav, welltv, market read directly; the other twelve through their verified findings). Each fact below is tagged **code** (read in the repo by an audit), **live** (read from Locus today by an audit), or **UNVERIFIED**. Nothing here was checked in a browser or under a real client login, so every statement about what a client sees on screen is UNVERIFIED until someone signs in as one.

Timing rule (history.md rule 47): nothing visible to the team or clients moves before Dec 1. Every page gets a clickable mock with real data and Cole's yes before it is built. Section 9 gives the order.

---

## 0. The idea in ten lines

1. Start from the brand owner. They log in with five questions: how are we doing, what did you do, what is coming, what do you need from me, where are my files. Today they get the team menu with 11 tabs removed, about 35 pages of team words (code).
2. So the brand menu is designed for the client first. The team's one-brand view is that same menu plus a short, named list of team-only tabs. No separate "client version" of any page.
3. Agency view is a different menu. It holds only all-brand pages and the agency's own business. No one-brand page lives there and no agency page lives under a brand.
4. Eight rail items per view, every one a plain noun that means the same thing in every view. Today: 10 rail items, 44 tabs. Proposed: 8 rail items and 32 tabs for the team under a brand, 27 for a client, 26 in Agency view.
5. Every page gets the same header: group, title equal to the menu label, one purpose line under 14 words, the period, one main action, a freshness stamp. The purpose line is switched back on (it is hidden by one style rule today, lx.css:37, code).
6. "Calls" under Ads becomes **Changes to make**. Its client-safe twin becomes **What we changed**. Meetings are the only thing called meetings.
7. One "Live now" page answers "what is live in the ad account right now". The data is already synced every 6 hours (code).
8. One funnel, one calendar, one ad card, one change list. Today there are 5 funnels, at least 15 calendars, 5 ad cards and 3 change lists (code).
9. Social leaves the menu. Products stays for Lucky only. Tools disappears as a rail item. Requests gets one home.
10. Every new thing below names what it removes, so this pass ends with fewer places, not more.

---

## 1. The menus

How to read the tables. **C** = a client login sees it. **T** = team only (shown under a picked brand, hidden from a client). "From" = today's page ids. Purpose = the exact line printed under the title.

### 1.1 One brand: the client login, and the team's view of the same brand

Rail (top to bottom): **Home, Results, Ads, Email and SMS, Creative, Calendar, Reports, Requests**. Foot: **Settings**. Lucky Golf only: **Products** between Creative and Calendar. Top bar: brand picker (team only), period, Ask Locus, My work (team only), profile.

#### Home (one page, no tabs)

| Page | Who | Purpose line | From |
|---|---|---|---|
| Home | C + T | How the brand is doing, what we did, what is next, what we need. | Today > Morning (v4.js), the client welcome card (clients.js), the client meeting bundle (callscreen.js:159), the hidden Command Center (command.js) |

Blocks on Home, in this order, each one screen-height or less:
1. One verdict sentence and four tiles: Revenue, Ad spend, MER, New customers, each against the month goal and last week. Source: Triple Whale daily + the plan.
2. **What we did**: the last five client-safe changes with the ad picture. Source: What we changed.
3. **Coming up**: the next 14 days from the one calendar, plus creative in production with a due date.
4. **Waiting on you**: open asks and approvals with a Yes / No or "Done, sent it" button. Source: Requests.
5. **From our last meeting**: the confirmed lines from the last client meeting. Source: meetings.js `this_week` (person confirmed, so rule 38 holds).
6. Latest report, one link.

Team-only blocks on the same page (never sent to a client): **Run the client meeting** button (the single door into the meeting screen, ends the 10-19 / 10-27 / 11-23 flip-flop), changes waiting for a yes, tracking gap banner (Lucky: Meta 27 sales vs Triple Whale 8, live), outages, days since the last new ad, the "You need to do" setup card (todo.js).

#### Results (was Money)

| Tab | Who | Purpose line | From |
|---|---|---|---|
| Snapshot | C + T | This month against the plan: revenue, spend, MER, new customers, profit. | Money > Month |
| Sales | C + T | What sold, to whom, and what goes in the cart. | Money > Store. Sub tabs: Orders, Products (new lean product view, section 5) |
| Customers | C + T | What a new customer costs and what they are worth over time. | Money > Customers. Sub tabs: Worth it, Over time, By month, What they buy |
| Website | C + T | Where visitors drop between landing and buying, and which pages cause it. | Money > Site + Money > Search + Clarity card. Sub tabs: Funnel, Pages, Search |
| Profit | C + T | What is left after product cost, ads and fixed costs. | Money > P&L. Sub tabs: P&L, Plan and goals (the unlisted `plan` page), Costs (the unlisted `costs` page), What if (Tools > Calculators) |
| Leaks | C + T | Fixes ranked by what each one is worth a month. | Today > Leaks |

#### Ads

| Tab | Who | Purpose line | From |
|---|---|---|---|
| Snapshot | C + T | Spend, sales and cost per sale across every ad platform. | Ads > All (`channels`) |
| Live now | C + T | Every campaign, ad set and ad that is on, scheduled or just ended. | New (section 5.1). Replaces Meta > Campaigns as the default, Launch check text, the launch board and game plan artifact pages |
| Changes to make | T (C only when the brand has "This client runs their own ads" on) | Today's suggested changes to the account. Yes does it, No skips it. | Ads > Calls (`buyer`) |
| What we changed | C + T | Every change to the ads, who made it, and why. | Ads > Updates + Meta > Changes + Google > Changes merged, one list with a filter: Explained for the client / Everything / By platform |
| Load ads | T | Finished ads waiting to go into the ad account, loaded paused. | Ads > Launch |
| By platform | C + T | Each ad platform's own numbers and structure. | Ads > Meta, Google, TikTok. One tab, a switch Meta / Google / TikTok (only connected ones), then Overview, Campaigns, Ads, Search terms |
| Tests | C + T | Every angle we tested and what it proved. | Ads > Tests (`angles` + `tests`). Filter "Needs a call" renamed "Ready to judge" |

#### Email and SMS (its own rail item again)

| Tab | Who | Purpose line | From |
|---|---|---|---|
| Snapshot | C + T | Email and text revenue, share of sales, and list size. | Money > Email top tiles |
| Campaigns | C + T | Every send: who got it, what it made, what is scheduled next. | Money > Email campaigns card |
| Flows | C + T | Which automated flows are live, which are missing, what each earns. | Money > Email flows card |
| List | C + T | How fast the list grows and where sign-ups come from. | Money > Email lists and segments |

For an Attentive brand (Ice & Gold) the rail item still reads Email and SMS, not "Attentive". One name per page.

#### Creative (was Make)

| Tab | Who | Purpose line | From |
|---|---|---|---|
| Production | C + T | What we are making, where each piece is, and what is waiting for a yes. | Make > Pipeline. Client keeps the existing "Needs you + Coming up" view (prodsheet.js); team sees the board |
| Creators | C + T | Creator videos: to review, to launch, live, and who made them. | Ads > Trybe + Trybe > Briefs. Sub tabs cut from 10 to 5: Review (T), To launch (T: Queue + Creator sets + Recuts), Live, Creators (+ Follow up for T), Community (creator link, rules, Discord; Discord T) |
| Library | C + T | Every finished ad, photo, video and brand file in one place. | Make > Library + the Files page clients lack today (section 5.5) |
| Brand file | C + T | Who the brand is: your answers, our research, the voice guide. | Make > Brand (`answers`, `research`, `voice`) |
| Studio | T | Make draft ads and copy with AI. Team review before anything ships. | Make > Studio + Words (`copy`) |
| Inspiration | T | Ads from other brands worth learning from, by angle. | Make > Inspiration |

#### Products (Lucky Golf only, behind the existing per-brand switch)

| Tab | Who | Purpose line | From |
|---|---|---|---|
| Stock | C + T | What is in stock, how long it lasts, and what is on the way. | Products > Stock |
| Buying | C + T | What to reorder, when, and what it costs. | Products > Buying |
| Product drops | C + T | New products being designed and their launch dates. | Products > Drops |

#### Calendar

| Tab | Who | Purpose line | From |
|---|---|---|---|
| Calendar | C + T | Every sale, launch, email and ad date for the brand. | Calendar > Calendar |
| Season (shown only while a season is on) | C + T | The sale season: offers, dates, the plan, and how it is going. | Calendar > Season. Sub tabs: War Room, The plan, Offers and dates. The duplicate in-page switch is removed |

#### Reports

| Tab | Who | Purpose line | From |
|---|---|---|---|
| Weekly and monthly | C + T | The report for each week and month, newest first. | Reports > Weekly and monthly |
| Daily update | C + T | Yesterday in five lines, as sent each morning. | Reports > Daily |
| Meetings | C + T | Notes, decisions and next steps from every meeting. | New for clients (section 5.5). For the team it replaces Clients > Meetings under a brand and holds the approve card |
| Shared pages | C + T | Every page and dashboard we have shared, with its link. | Reports > Dashboards + hand-built client pages (r.html) + frozen snapshots (s.html) + the Your ads link |

#### Requests

| Tab | Who | Purpose line | From |
|---|---|---|---|
| Requests | C + T | What is waiting on you, what is waiting on us, what is done. | Clients > Requests and Reports > Requests (one page, one home) |
| Tasks | T | The team's open tasks for this brand. | Clients > Tasks (brand filter) |

#### Settings (foot)

Sections. C + T: About the brand, People and logins, Billing and agreement (new), Integrations, Goals and ad rules, Data and costs, Stock and factories (Lucky). T only: Slack and sending, Client access. Removed: Social. Platform status moves here as a line at the top of Integrations ("Everything is working" or the one thing that is down) and opens as a pop-up. Help ("How to use Locus") stays in the profile menu only.

**Team-only tabs under a brand, the whole list:** Changes to make, Load ads, Studio, Inspiration, Tasks, three Creators sub tabs (Review, To launch, Discord), two Settings sections, the team blocks on Home, My work in the top bar. Seven tabs. Everything else is identical for the client.

Note on rule 35 ("a client gets every page for its own brand by default"). This list hides three pages a client can open today: Changes to make, Studio and Inspiration. Reason for each is in section 8. They need Cole's yes. If he says no, they stay client-visible and the list shrinks to Load ads and Tasks.

### 1.2 Agency view (all brands, team only)

Rail: **Portfolio, Ads, Email and SMS, Creative, Calendar, Reports, Clients, Agency**. Foot: **Agency settings**. Top bar: "Agency view: all 12 brands" marker, My work, Ask Locus.

| Rail | Tab | Purpose line | From |
|---|---|---|---|
| Portfolio | Today | One row per brand: is it on goal, what needs a decision today. | Today > Morning (brand board) + Command Center (command.js) + the Slack morning card |
| Portfolio | This month | One row per brand against its month plan. | Money > Month (money board) |
| Portfolio | Day check | Was yesterday normal, and is anything off right now. | Today > Day check |
| Ads | Changes to make | Every brand's suggested ad changes in one queue. Yes does it. | Ads > Calls (all brands) + the weekly buying call now run from chat |
| Ads | Live now | What is running in every ad account, with what starts and stops this week. | New. Unlocks the built all-brand Meta table (v2.js:1606) |
| Ads | Load ads | Finished ads waiting to be loaded, every brand. | Ads > Launch (all brands) |
| Ads | What we changed | Every change across every account this week, with undo. | The all-brand change log (meta.js:1199, unreachable today) |
| Ads | Accounts | Each ad account's access, daily limit, tracking gap and billing state. | Three scattered Meta health views (Integrations card, /api/ask/access, Agency settings > Clients) + adtrust_dsl |
| Email and SMS | Board | Each brand's email and text health on one row. | The built 16-column board (unreachable today: `email` missing from VIEW_BOTH) |
| Creative | Production | Every brand's cards: late, in review, ready. | Make > Pipeline (every brand) |
| Creative | Creators | Videos to review and launch across every brand. | Ads > Trybe (agency views) |
| Calendar | Calendar | Every brand's dates on one calendar. | Calendar (all brands) |
| Calendar | Season | The sale season across every brand: who to raise, hold or cut. | Season > War Room (all brands) |
| Reports | To send | Daily updates and reports drafted and waiting for you to send. | Reports > Daily + Weekly and monthly (all brands, drafts first) |
| Reports | Shared pages | Every public link we have given a client. Copy, see views, revoke. | New index over /api/client-pages, snapshots, report archive, Your ads links |
| Reports | Dashboards | Custom boards built with Ask Locus. | Reports > Dashboards |
| Clients | Clients | Each client: last login, open asks, last report, retainer, notice window. | Agency settings > Clients + client logins + Stripe (section 5.6) |
| Clients | Meetings | Run a meeting. Approve what each recorded call decided. | Clients > Meetings |
| Clients | Tasks | Every open task, by person and brand. | Clients > Tasks |
| Clients | Requests | Every open ask and approval across clients, oldest first. | Clients > Requests |
| Clients | New client | Each new client's setup steps and what is still missing. | New client flow + todo.js "You need to do" + command.js "Setting up" |
| Agency | Economics | What each client pays, costs and leaves. | Tools > Agency economics |
| Agency | Retainers | Who paid, who is late, what bills next. | New (section 5.6) |
| Agency | Team workload | Who has how much open, and what is late. | Tools > Team workload |
| Agency | Team scorecard | Each person's week against their own plan. | Tools > Team scorecard |
| Agency | Systems | Is every connection and nightly job working. Names what failed. | Tools > Platform status + Agency settings > Data and jobs + the smoke check |

Agency settings (foot): Brands, Integrations, Team and access (now listing every person, not only guests), Slack and sending, Ask Locus, Your profile. "Clients" and "Shared links" sections move to the Clients and Reports rail items above. "Data and jobs" moves to Agency > Systems.

**My work** is a person's list, not a brand's page. It leaves the rail and becomes a top bar button in both team views, opening as a pop-up (bottom sheet on a phone). The label stays "My work": it is one person's list, which is different from the banned group name "Work", but Cole should confirm the word.

What is NOT in Agency view: any one-brand page. Clicking a brand row opens that brand's Home and switches the view marker. No silent view flip (today search and links flip the view with no notice, code).

What is NOT under a brand: Economics, Retainers, Workload, Scorecard, Systems, New client, the all-brand boards, the client roster.

### 1.3 The other two audiences (must not break)

- **Lucky HQ frame** (hq.js, a machine login, last seen Nov 22, live). It opens seven page ids: calendar, buyer, launch, campaigns, adcreative, changes, adupdates. All seven ids stay as working redirects to their new homes.
- **Public links** (r.html, s.html, review.html, share.html, Your ads, the season share link). No change to the links. They gain one index (Reports > Shared pages).

### 1.4 Phone bar

Client: Home, Results, Ads, Requests, More. Team under a brand: Home, Ads, Ask, Creative, More. Agency: Portfolio, Ads, Ask, Clients, More. Today the bar says Home, Ads, Ask, Clients, Store, and the More sheet repeats Today and Money (code, UNVERIFIED on a phone).

---

## 2. Renames

| Now | Becomes | Why |
|---|---|---|
| Ads > Calls | **Changes to make** | "Calls" reads as a meeting, and the Meetings page id is literally `calls` (code). No ads tool uses "calls" for ad decisions (market). "Changes to make" pairs with "What we changed": suggested, then done. It avoids the banned "Today's calls" and "Buyer list". Fallbacks if Cole dislikes it: "Moves" (the half-finished 11-10 rename) or "Decisions". |
| Tests > "Needs a call" | **Ready to judge** | The third use of "call". |
| "N calls on your ads today" (client header), "From the Buyer list" (every write reason), TAB_CRUMB.buyer = "Buyer list" | "N changes suggested today", "From Changes to make" | Banned name still in code; client reads team words. |
| Ads > Updates (also titled "Ad updates") | **What we changed** | Says what it is. One name instead of two. |
| Ads > Launch | **Load ads** | "Launch" reads like a button or a product launch. The page loads finished ads into Meta paused. |
| Ads > All | **Snapshot** | "All" says nothing. Snapshot is the first tab of every group, same job each time (WelLTV pattern). |
| Ads > Meta / Google / TikTok | **By platform** (one tab, a switch) | Three tabs that are the same question. |
| Ads > Trybe | **Creators** (under Creative) | Trybe is a vendor name. Lucky does not use Trybe but has creators. |
| Trybe > Briefs (titled "Creator link", crumb "Trybe / Briefs") | **Community > Creator link** | Three names today. Rule 3: it is "the creator link". |
| Money | **Results** | "Money" mixes the brand's results with the agency's own billing. Billing goes to Agency > Retainers. |
| Money > Month | **Snapshot** | Title today is the month's name, tab says Month, no purpose line. |
| Money > Store (titled "Sales") | **Sales** | Two names today. |
| Money > Site (titled "Website") | **Website** | Two names today. "Store" vs "Site" was unclear. |
| Money > P&L (titled "Profit") | **Profit** | Two names today. P&L stays as the sub tab label, since the buyer's terms are kept (rule 6). |
| Home > Goals / "Plan" / "Edit the plan" | **Profit > Plan and goals** | Three names, no menu entry today. |
| Today > Morning | **Home** (brand) and **Portfolio > Today** (agency) | Morning is a money page with no purpose line. "Today" also clashes with Meta > Today and the dead `today` id. |
| Today > Leaks | **Leaks** under Results | Kept. Short, already known. Its total is fixed (section 4). |
| Make | **Creative** | A verb used as a noun. The team and the market say creative. Not "Creative > Brand" (banned): the tab is "Brand file". |
| Make > Pipeline (client title "Production", module "Production") | **Production** | Asana, Slack, the module and the client page all say Production. |
| Make > Brand | **Brand file** | Reference material. "Brand" alone clashes with the brand picker. |
| Studio > Words (titled "Copy desk") | **Studio > Copy** | "Copy desk" is banned. |
| Studio "From Asana" | **From Production** | It reads the Production table, not Asana (code). |
| Products > Drops | **Product drops** | "Drops" also means sales that end on Changes to make ("Drops and sales"). That strip becomes "Sales ending". |
| Reports > Daily (titled "Daily Brief") | **Daily update** | A client reads "Read it, adjust the wording, send it" today (code). |
| Clients (rail, under a brand) | gone. Its pages go to Home (button), Reports > Meetings, Requests | "Clients" under a picked client makes no sense, and a client login sees the button (code bug). |
| Clients > Client meeting | **Run the client meeting** (a button on Home) | It is a screen you share, not a list. Eight doors today, one tomorrow. |
| Profile menu "Clients" | **Brands** (Agency settings section) | "Clients" meant two things in one menu. |
| Tools > Calculators (titled "Scenarios") | **Profit > What if** | Two names today; it flips Agency view to a brand. |
| Tools > Platform status | **Agency > Systems** (team) and a status line in Settings > Integrations (brand) | Mixed brand and agency checks; the client sees an internal check that errors (code, UNVERIFIED on screen). |
| Season sub pages: TAB_TITLE "The Plan" used for two pages | War Room, The plan, Offers and dates | One title per page. |
| Integration cards "Store > Website", "Home > Goals", smoke check "Creative > AI ads", Guide "Work > Meetings", Ask Locus prompt menu map | New names everywhere, read from one PAGES table | Old menu names live in six worker files and the Ask Locus prompt (code). |

Words not used anywhere in the new menu: Work (as a group), Marketing, Accounts (as a page for a client; "Accounts" appears once, in Agency view only, meaning ad accounts: if Cole reads that as the banned word, call it "Ad account health"), Buyer list, Today's calls, Yesterday, Copy desk, Settings > Connections, Hub as a page name.

---

## 3. Removals and merges

**Remove from the menu**
1. **Social** (Feed, Saved, Week, Results). On for zero brands (live). Keep the tables. Also: stop socialPostTick and socialResultsTick for brands with Social off (they do not check today, code), take the Social write routes off the client allowlist, drop the Brand settings Social section, and disconnect Lucky's four accounts after Cole's yes.
2. **Products for every brand except Lucky.** Lucky is the only brand with a stock feed (live). No brand has the Shopify app, so the on-page install promise is false (live). Other brands get a Products sub tab under Results > Sales instead. Delete the unreachable Agency stock table (code).
3. **Tools** as a rail item. Its six pages go to Profit > What if, Agency > Systems, the profile menu (Guide), and the Agency rail item.
4. **Clients** as a rail item under a brand, and the Clients button on a client login.
5. **Today** as a rail item (Morning becomes Home or Portfolio; Leaks moves to Results; Day check lives in Agency view only, since under a brand only its "Right now" card follows the picker, code).
6. **"Use the old Locus for now"**, the v3 rail, `!V4` code, ROLE_TABS, ROLE_HOME, applyRole, TAB_WHO, the "Old layout" button on meeting screens, actions.js (677 lines loaded on every page, unreachable), the dead Monday block in calls.js, the retired Overview page and its three fallbacks, renderStore's dead placeholder, amb.js renderAll, the Creative browser id, the dead season show/hide setting (or wire it to the Season tab).
7. **Dental Fresh and Veterinary Formula** from Day check signs and alarms until Cole says Synergy is ours. **The Golf Sock** from every hourly job: one `paused` flag on the brand drives all jobs. **Harborline Supply** out of the picker.
8. **Day check "Advertisers online" sign** until its sources are fixed (it cites Wikipedia and game patch notes, live).

**Merge**
| Merge these | Into | Why |
|---|---|---|
| Ads > Updates, Meta > Changes, Google > Changes, the Change Log, Supply's own changelog | **What we changed**, one list with a filter | Three to five change lists. Lucky stock changes never reach the Change Log today (code). |
| Meta > Campaigns, Launch "Launched and scheduled", War Room drill-in, launch board artifact, game plan artifact, /api/season-meta | **Live now** | "What is live" answered four ways, mostly outside Locus. |
| Money > Site, Money > Search, Clarity card | **Website** (Funnel, Pages, Search) | Thin pages, each shown only with its own connection. |
| P&L, Plan, Costs, Calculators | **Profit** with four sub tabs | Plan and Costs have no menu entry today. |
| Trybe's 10 views (and the shell's competing 7) | **Creators** with 5 sub tabs | One tab holds 10 sub views for a brand, 2 for Agency, 5 others for Lucky (code). |
| Requests under Reports (client) and under Clients (team) | **Requests** rail item | Same page, two homes. |
| Clients > Meetings (brand), Client meeting, the report's "This week" card | **Reports > Meetings** + the Home button | One place for what a meeting decided. |
| Dashboards, hand-built client pages, frozen snapshots, Your ads link | **Shared pages** | About 15 kinds of public link, four "show the client" systems, no index (code). |
| Agency settings > Clients, client logins list, Slack access list, Team and access | **Clients > Clients** (roster) and **Team and access** (people) | Three lists decide who can reach Locus (code). |
| Platform status, Data and jobs, the smoke check, Integrations banner | **Agency > Systems** | The Settings card counts errors but does not name them (code). |
| Morning brand board, Month money board, Command Center, Slack morning card | **Portfolio** | The owner home is built and hidden by a redirect (code). |
| NAV4 + TAB_TITLE + TAB_CRUMB (patched in four blocks) + TAB_PURPOSE + rail tooltips + search list + phone list + Ask Locus menu map | one **PAGES** table: `{id, group, label, purpose, view, client, parent}` | Label, title and crumb cannot drift again. This is the base for everything else. |
| Three stock judgement copies (page, Strategist, stock.js) | one shared function | They have already drifted (code). Also fix the "days to Cyber Monday" rule used all year. |
| Three core-flow detectors for email | one, using trigger type | Board, Flows card and Leaks disagree (code). |
| Four goals for one brand (Dartee $47, $80 at 2.0x, $47 at 3x) | one goal read from Goals and ad rules | Cole's goal is $47 at 2.5x (live mismatch). |

---

## 4. Page header standard and the split plan

### 4.1 The header, on every page, drawn by `pageHead` only

```
RESULTS                                   (group, small caps)
Customers                                 (title = the menu label, word for word)
What a new customer costs and what they are worth over time.   (purpose, one sentence, 14 words max)
[Sub tabs]   [Period: This month, vs last week]   [One main action]   Updated 6:02 am CT, Triple Whale
```

Rules:
1. Title equals the menu label in every view. The brand name sits in the top bar, not in the title.
2. Purpose line is always visible. Delete lx.css:37 and the nine strip sites. Write the 24 missing lines (the tables in section 1 are the full set). One version for everyone, written so a client understands it. No instructions aimed at the team ("adjust the wording, send it").
3. Period: one picker, one comparison (last week or last period). Hidden on pages where it does nothing (rule 18).
4. One main action per page, words not icons. Clients see no header action unless the brand opts in (rule 37). Examples: Changes to make = "Do all N"; Load ads = "Load into Meta"; Production = "New brief"; Reports = "Send"; Calendar = "Add a date"; Requests = "Ask the client" (team) or "Ask us for something" (client).
5. Freshness stamp with the source, Central time. Every tile also carries a source chip: Triple Whale, Meta, Klaviyo, Shopify, GA4, Clarity.
6. Sub tabs are one shared sticky bar, same look on every page, deep-linkable (`?open=results&tab=customers&sec=worth`). Named after questions, not data sources.
7. First question above the fold: one verdict sentence, then at most six tiles. Every tile opens a pop-up with the day-by-day line, a breakdown and the definition (rule 13). Pop-ups, never side drawers, never new tabs; bottom sheets under 720px.
8. Empty state says why and what to do ("No report yet: this brand has no Triple Whale data. Connect it in Settings > Integrations").
9. The "..." menu keeps Tour, Metrics, Help only.

### 4.2 Split plan for every long page

| Page today | Problem | Split into |
|---|---|---|
| Today > Morning | A money page with a queue; contradicts itself (Lucky: "Nothing to change" beside 2 ad sets, live) | Home: six fixed blocks (section 1.1). Money detail moves to Results > Snapshot. One counting rule for "to change" (three exist). |
| Today > Leaks | One strip sums overlapping leaks (Dartee "$73.1K a month" on a ~$55K brand, live) | Tabs by status: Proven, Check first, Done. The headline sums Proven only and never double counts. Same fix on the six pages that reuse the strip. "Make it a task" asks for owner and due date. |
| Today > Day check | Four jobs in one | Agency only. Sections: Right now, Our brands, Outside (off until fixed). |
| Money > Month | Plan, pace, customer card, channel mix on one scroll | Snapshot: verdict, six tiles, one pace chart. Channel mix moves to Ads > Snapshot. The customer card moves to Customers and its wrong sentence is fixed ("each $1 of ads brings $X back in 90 days" shows a different ratio, code). An unplanned month says "No plan for November, using October's" (Grunk, live). |
| Money > Customers | Verdict, tiles, curve, cohorts, journey, sources on one page | Worth it (LTV to CAC, payback), Over time (the monthly series /api/customers returns and nothing draws), By month (cohort grid; check /api/cohorts first), What they buy (first product, repeat timing). |
| Money > Store | Long | Orders (sales, AOV, new vs returning), Products (top products, spend per product, refunds). |
| Money > Site + Search | Two thin pages | Website: Funnel (the one funnel), Pages (Clarity rows folded by path on the server; today one page is 28 rows by fbclid, live), Search. |
| Money > P&L | Long, and Plan and Costs are hidden pages | Profit: P&L, Plan and goals, Costs, What if. |
| Money > Email | One long page, two tiles empty for most brands | Snapshot, Campaigns, Flows, List (section 5.4). |
| Ads > Calls | Rules rows, AI note rows, creator rows, launch rows, drops strip in one list; a client reads raw team notes (live) | Three piles: Do today (Locus can do it, Yes / No), Needs a person (billing, dated turn-offs: says who and when), Watching (wait window). Creator and load rows link to their own pages instead of repeating there. |
| Ads > Meta (Overview, Campaigns, Ads, Changes, hidden Today) | Five places, one hidden | By platform > Meta: Overview, Campaigns, Ads. Changes goes to What we changed. Meta > Today is removed (its content is Changes to make). An open ad set shows all ads, not 25 (BF sets hold 50, code). |
| Ads > Google | Fine | Overview, Campaigns, Ads, Search terms (block button on each row). Changes goes to What we changed. |
| Ads > Trybe | 10 views | Creators: Review, To launch, Live, Creators, Community. |
| Ads > Tests | Two pages behind one tab | Every test, Ready to judge. |
| Make > Pipeline | Board plus client view plus robot | Board, Late, Review, Live. Late no longer flags Scheduled or Off cards (one-line fix, code). |
| Make > Studio | Ads, Words, Connections | Ads, Copy. Connections moves to Settings > Integrations (and Higgsfield gets a card). |
| Make > Brand | Three long documents | Your answers, Our research, Voice guide. Client edit rights decided in section 8. |
| Calendar | Month, week, list, 13-week lanes | One component, three zooms: Month, Week, Quarter. Sunday start everywhere (today only one of 12 grids starts Sunday, code). |
| Season | Two switchers, three pages | One sub tab bar: War Room, The plan, Offers and dates. |
| Reports > Weekly and monthly | Report is long, no funnel, AI summary can contradict the meeting | Four parts (section 5.3): The answer, Funnel, What we did / next / waiting on you, Detail folded. |
| Client meeting screen | Long scroll, own funnel, own calendar, own email block | Steps as a sticky bar: Results, Funnel, Ads, Email, Calendar, Asks. Each step uses the shared component. |
| Brand settings (8 sections) | Long | Section bar; Social removed; Billing and agreement added. |
| Agency settings (8 sections) | Long, holds daily pages | Six sections; Clients, Shared links, Data and jobs move to the rail. |
| Agency economics | Hours and margin wrong (client-side Asana users counted at 160 hours; Cole's cost unset, live) | Clients (pay, cost, left), People (hours, cost). Fix the roster before showing margin. |

---

## 5. New pages and features

Size: S under a day, M a few days, L a week or more. "Removes" = what it lets us delete.

### 5.1 Ads

| # | Build | Why | Data source | Size | Removes |
|---|---|---|---|---|---|
| A1 | **Live now** (brand and all-brand). Tree of campaign, ad set, ads as pictures. Filter chips: On now, Scheduled, Ended this week, Paused. Per row: budget, spend today, dates, days live, offer, ad count against the 50 cap. A strip "Starts or stops in the next 7 days". | Cole's direct ask, raised four times. Meta > Campaigns hides anything with no spend in the period, so scheduled sets and paused preloaded ads are invisible (code). | meta_campaigns and meta_adsets (synced every 6 hours with start_time, end_time, code); live ads from the MLIVE read and /api/season-meta; liveDailyBudget; adtrust_dsl for the account limit. "On" is computed from start and end time, because Meta reports an ended set as ACTIVE (Yak, live). | M | Launch check text, launch board and game plan artifact pages, War Room drill-in copy |
| A2 | **Changes to make, the full buying call.** PLAYBOOK-driven read, one card per change with the ad picture, the ad set scorecard beside it, Yes / No, a note box where a number in the note applies that number, "Do all N", then draft client updates for Cole to send. Each Yes writes a client why. | The weekly call has run from chat pages since 11-04. A Yes on the page today never reaches the client's What we changed (code). | buyerlist.js, buyerai.js, /api/buyer-list/ai/run, meta_write with client_why, War Room Approve cards as the model | L | /buy artifact page, the "From the Buyer list" wording |
| A3 | **Build in Locus**: buttons for create campaign, create ad set, set start and end dates, duplicate, edit copy, bid, include or exclude an audience. One live test each. | All are built in metawrite.js with no button; none tested live (code). This is why campaign builds still happen in Ads Manager. | POST /api/meta/write kinds create_adset, schedule, ad_copy, copy_ad; Ask bar actions for campaign, bid, targeting | M | Ads Manager for builds |
| A4 | **Create a custom audience** (pixel event and days, customer list off by default). | The one Meta write truly missing (code). | New Meta write | M | Ads Manager for audiences |
| A5 | **Partnership ad button** in Creators > To launch. | sponsor_ig exists; the Queue has no button into it (code). Whether Trybe pays commission on such ads is UNVERIFIED. | metawrite.js, launch.js | S | Ads Manager paste for creator ads |
| A6 | **Ads > Accounts** (agency): access level, daily limit and headroom, tracking gap, billing flag per account. | Dental Fresh and Veterinary Formula are view only (live); limit read fails on all 6 War Room brands so headroom is a typed constant (live). | metaCan, adtrust_dsl, /api/meta-access, tracking gap data | S | Three scattered health views |
| A7 | **One ad card and one ad pop-up** used on Live now, What we changed, Tests, reports, meeting screen. | Five copies drift. | Existing card from the 11-10 pass | M | Four card copies |
| A8 | Small fixes: store ad status (ads.status is never written), fix `[object Object]` (buyerlist.js:475), stop the same ad set appearing twice with opposite advice, respect the 50% guard on the screen route (it always sends big:true), restore "Copy Your ads page link" and "Copy this view as a link". | Each is a confirmed bug or a lost feature (code). | As named | S each | none |

### 5.2 One funnel, one calendar

| # | Build | Why | Data source | Size | Removes |
|---|---|---|---|---|---|
| F1 | **One funnel** in LxKit.funnel, using the meeting screen design. Five steps: Sessions, Product views, Add to cart, Checkout started, Orders, with the drop between each and last week beside it. Used on Home, Website > Funnel, Ads > By platform (ad clicks as step 0), reports (frozen into `data_json.funnel`), the meeting screen. | Five drawings from three sources today; reports have none; the Meta funnel skips checkout though the data is in the payload (code). | GA4 funnel steps (google.js websiteReport), Meta add_to_cart and initiate_checkout (ad_daily), Triple Whale orders. Each step shows its source chip. | M | Four funnel drawings |
| K1 | **One calendar component** (Month, Week, Quarter; Sunday start) used on Calendar, Home "Coming up", the meeting screens, reports, Production, Season, Creators week. | At least 15 renderers; the meeting calendars are older grids that show no emails and mark every date "not confirmed" (code). | /api/calendar feed, calplan:<brand>, Klaviyo sends, season phases, Production due dates | M | 11 renderers over time |
| K2 | Fix `confirmed = status === 'conf'`; match sent emails to planned sends by date and channel, not name; show a live sale that started before today; stop "Ads briefed / built" reading late forever in season. | All confirmed bugs (code + live). | callscreen.js, calendar.js | S | none |
| K3 | **Add a planned email or text** form on the Calendar, and "Add a date" for every brand. Seed the five empty brands through Ask Locus. | Planned sends draw already but nothing can add one; five brands have nothing on the calendar (live). The assistant can already add dates (code). | POST /api/calendar/plan | S | The email calendar kept in Klaviyo or a doc |
| K4 | One date record per event. Grunk's 19th Hole drop is on the calendar three times from two sources (live). | Date drift between Calendar, check-in and Meta. | Calendar + season phases + Lineup dates | M | Lineup as a second source |

### 5.3 Reports

| # | Build | Why | Data source | Size | Removes |
|---|---|---|---|---|---|
| R1 | **Report in four parts.** (1) The answer: one verdict sentence, four tiles, then "From Monday's meeting" lines first. (2) The funnel, frozen. (3) What we did, What is next, Waiting on you. (4) Detail, folded. | Reports have no funnel; the AI Summary and the meeting lines never reference each other (code). | reportData + F1 + meetings `this_week` + What we changed + Requests | M | The separate "This week" card |
| R2 | **"Our read" typed or approved by a person** on the meeting screen, shown at the top of the report. No AI text reaches a client unapproved. | Asked 11-23; rule 38. | A "For the client" box per brand on the meeting screen | S | AI tidy of "This week" |
| R3 | Report states why it is missing ("No Triple Whale data"), and sent vs handled is fixed so Lucky's three client logins see reports. Stop hourly retries on paused brands. | Four brands fail hourly; Lucky reports are "handled" so clients see none (live). | Report job | S | Hourly error noise |
| R4 | **Presentation mode**: the report, full screen, one part per step, for the client meeting. | The meeting screen and the report show the same things two ways. | R1 | M | A second layout to maintain |
| R5 | Quarterly report | None exists. Low priority. | Same builder, 13 weeks | S | none |

### 5.4 Email and SMS depth

| # | Build | Why | Data source | Size | Removes |
|---|---|---|---|---|---|
| E1 | Four pages (Snapshot, Campaigns, Flows, List) from the one long page, and unlock the agency board (add `email` to VIEW_BOTH). | Buried as tab 6 of Money; the 16-column board cannot open (code). | renderEmail split; /api/hub/email | M | One long page |
| E2 | Use Klaviyo's own campaign and flow split (klRoll) for the tiles. | Triple Whale's split is null for Lucky ($16,379) and Grunk ($9,394) (live). | Already computed in the browser | S | Two empty tiles |
| E3 | Attentive revenue from the order's source text. | Ice & Gold reads $0 because the ad-level table drops clicks with no ad id (code; not proven on a raw order, UNVERIFIED). | tw_orders.source | S | A wrong $0 |
| E4 | **Missing core flows** on Flows and priced in Leaks: cart, checkout, browse, welcome, post purchase, winback, by trigger type. | Lucky has 8 live flows of 31 and none is a cart, checkout, browse or post purchase flow by name (live). | Klaviyo flows + trigger type | S | Three detectors |
| E5 | **Subject lines and best send hour** (table with heat shading, time zone in the title). | Subject lines, send times and audiences are already fetched and shown nowhere (code, UNVERIFIED that no screen uses them). | klaviyo.js:228-275 | S | none |
| E6 | Buttons for the four built writes (edit a draft, new list, new segment, rename) and undo records for flow status, schedule, cancel, draft, duplicate. | Built with no button; risky writes have no undo (code). | klaviyo.js | M | Klaviyo for these jobs |
| E7 | Campaigns split by first-time vs repeat buyers; list growth by source; forms. | WelLTV's headline feature. | tw_orders customer_id joined to Klaviyo campaign orders. Klaviyo API facts UNVERIFIED: check the docs before sizing. | M to L | none |
| E8 | Retention pages borrowed from WelLTV, inside Customers: repeat buyers as people, time between orders, cohort grid, LTV by first product. | Data is in tw_orders; the views are missing (code). | worker.js:1336-1396, /api/cohorts (rows UNVERIFIED) | M | none |

### 5.5 Client portal pieces

| # | Build | Why | Data source | Size | Removes |
|---|---|---|---|---|---|
| C1 | **Client Home** (section 1.1). | No client home exists, only a one-time welcome card (code). 16 logins, 4 never signed in, 4 people used the real menu this week (live). | The ccall bundle, Requests, calendar, What we changed | M | The welcome card as the only greeting |
| C2 | **Short client rail** from the PAGES table (`client: yes`). | The client menu is the team menu with holes. | PAGES | S after the table exists | The Clients button bug, the wrong Requests crumb |
| C3 | **Requests that work**: add /api/requests/done to the client allowlist (the client's only button would 403 today, code, UNVERIFIED on a login); due-date nudge to the client; "Ask us for something" form; approvals for creative and budgets land here. | 9 items, all team asks, 0 from a client, two past due (live). | requests.js, task reminders (built, idle) | S | Slack threads for asks |
| C4 | **Meetings for clients**: date, who came, decisions, next steps, the recording link if Cole allows. Only person-approved lines. | Clients have no meeting notes (code). Decisions are approved unseen and listed nowhere. | meetings.js after approve | M | Notes sent by Slack |
| C5 | **Billing and agreement** in Settings: retainer amount, billing day, next invoice, past invoices, the signed agreement PDF, notice terms. | Invoices and the agreement exist only as a Stripe link on the onboarding form and a token link (code). | Stripe (per linked subscription), onboard/sign | M | Emailing invoices and PDFs |
| C6 | **Files** inside Library: finished ads, brand assets, reports as PDF, the agreement. One search. | Files are split across Library, Your ads, Drive, Frame (code). | Library + Production files + Drive links | M | Drive and Frame links in Slack |
| C7 | **Approve creative in Locus**: the Production client view becomes the only approval path, with a checklist (offer live, claims, product current) and Yes / Change. | Review exists; clients still approve in Slack. | prodsheet.js, review.html | S | Frame review links for clients |
| C8 | **Client access switches that work**, including "This client runs their own ads" (Fela). | clientCan() always returns true; the settings page promises switches (code + live). | PAGES `client` flag overridden per brand | S | The false "read-only" hint |
| C9 | **Weekly "you have something waiting" email**, sent by Cole's send button, only when something waits. | Clients live in Slack; 4 never signed in. | Requests | S | none |

### 5.6 Agency-owner pieces

| # | Build | Why | Data source | Size | Removes |
|---|---|---|---|---|---|
| O1 | **Portfolio** as the owner home: one row per brand with on goal or not, changes waiting, late creative, open asks, last client login. Unhide the Command Center blocks. | The closest thing to an owner home is built and hidden (code). | /api/hub/command, command.js, Morning board | M | The redirect; the Slack card as the only "today" list |
| O2 | **Retainers**: link every Stripe subscription first (Dartee, Lucky, Grunk are not linked, live), then paid, late, next invoice per client. | No all-clients paid or late view. | Stripe | M | Checking Stripe by hand |
| O3 | **Notice window and terms** per client on Clients > Clients. | Contracts are month to month with 7 days notice; nothing tracks it (code). | Agreement fields | S | none |
| O4 | **Economics that is true**: team roster from Team and access (not Asana users), Cole's cost set, margin hidden until both are true. | 1,439.9 team hours on day 23; client-side people counted as team (live). | agency.js | S | A wrong page |
| O5 | **Team and access lists everyone** with last sign-in; one list for team, client logins and Slack access. Do the Ahsan access trim here. | Only one outside guest is listed today (live). | Sessions table, three lists | M | Two lists |
| O6 | **Meetings that file themselves**: after approval is skipped for 48 hours, tasks and lines are held as "Not approved" rather than lost; skip records who and why; decisions are shown and listed; auto-finish cannot erase asks. | 7 calls wait with 32 tasks and 39 report lines; 4 ever approved; 50 skipped with no trace; a finished meeting lost its ask (live). | meetings.js, calls.js | M | Asana for meeting tasks |
| O7 | **Systems**: names each failing job (Grunk and Dartee Asana sync "?100" error, Veterinary Formula backfill, /api/hub/live timeouts for Dartee and Lucky, live), smoke check covers the email reads that broke, the banner can read all clear. | Errors are counted, not named. | smoke.js, jobs table | S | Guessing |
| O8 | **New client board** from todo.js and command.js "Setting up". | Onboarding state lives in Slack and a modal. | newclient.js steps | S | none |
| O9 | **Guide rebuilt from the PAGES table**, plus the Strategist knowledge files as a readable SOP library, plus a "Not in Locus yet" list. | The Guide teaches the October menu (code). | PAGES, knowledge files | M | A stale manual |
| O10 | **My work that is true**: client channels too, due today only, late cards with no owner assigned to the strategist, a switch for the 5am DM. | 21 "today" items for Cole, 2 real asks (live). | mywork.js | M | Noise |
| O11 | **View marker**: "Agency view: all 12 brands" or the brand name and logo, always visible. | You cannot tell which view you are in (code). | Shell | S | none |
| O12 | **Pinned**: three personal shortcuts at the top of the rail. | WelLTV pattern; replaces last-tab memory. | localStorage per user | S | none |
| O13 | **Search that knows every page** (from PAGES), never offers a page from the other view. | Search misses a dozen pages and silently flips the view (code). | PAGES | S | none |

### 5.7 Other

| # | Build | Why | Data source | Size |
|---|---|---|---|---|
| P1 | Lean **Products** sub tab under Sales for every brand: top products, ad spend per product, refunds. | Product facts are scattered across four pages (code). | tw_orders.products_json, /api/hub/stockads, /api/studio/products | M |
| P2 | Production: files land on cards, a card moves to Live when its ad is loaded, format is a field not a guess, unique card numbers. | The two things that keep Asana and Frame open (history B3). | production.js, launch.js | M |
| P3 | Ask Locus: one page with recent chats and answers as titled tables, "every answer from your live data". Its menu map is rebuilt from PAGES. | Ask lives in three places; its prompt describes the old menu (code). | strategist.js | M |

---

## 6. Integrations

### 6.1 Use more of what is already connected (ranked by value over effort)

| Rank | Integration | Do | Why | Size |
|---|---|---|---|---|
| 1 | Meta | Put buttons on the built writes (A3); show limit and headroom; compute "on" from dates; read all 50 ads. | Closes Ads Manager for builds. Code exists. | M |
| 2 | Fireflies | File meetings without a hard approve gate (O6); client Meetings page (C4); check the webhook is registered (UNVERIFIED, the hourly poll alone explains the data). | 32 tasks and 39 report lines are stuck today. | M |
| 3 | Klaviyo | Own split for tiles (E2), missing-flow check (E4), subject lines (E5), four write buttons and undo (E6), planned sends form (K3). | Data is fetched and unshown. | S to M |
| 4 | Triple Whale | Order source for Attentive (E3); cohort and repeat views (E8); set the shop for VetriPaws, Dental Fresh, SpeedIn so reports stop failing. | Three brands have no attributed numbers (live). | S |
| 5 | GA4 + Search Console | Feed the one funnel (F1); link Search Console on Grunk and Bonk; fix Dartee's wrong GA4 property. | Website page is empty for those brands. | S |
| 6 | Clarity | Fold rows by path on the server; hide bots or show them; link the other brands (3 linked today). Numbers and a link out, no heatmap inside Locus. | 60-row cap is eaten by fbclid copies (live). | S |
| 7 | Stripe | Link every subscription (O2), invoices for clients (C5). | Only New client subscriptions are known. | M |
| 8 | Google Ads | Block button on each search term row; video stats on the page (read today for leaks only). | Small, already read. | S |
| 9 | Slack | Client channels in My work; one "waiting on you" digest; keep to asks only (rule 44). | My work reads internal channels only. | S |
| 10 | Frame | A screen for the three access routes (access, audit, project-user) to clean up before cancelling; never delete review links. | Frame clean-up has no screen. | S |
| 11 | Cloudflare Stream | Confirm the two secrets are set so non-MP4 video previews play (UNVERIFIED). | Video review in Locus depends on it. | S |
| 12 | Higgsfield | Add an Integrations card and health check. | Paid AI with no card. | S |
| 13 | Discord | Buttons for ping and pin on the mascot post; the nine screenless routes only if someone asks. | Supported by the route, missing on the page. | S |
| 14 | Asana | No new use. Add the per-brand pause button for the cut trial (section 7). | Cutting it is the goal. | S |

### 6.2 New or pending, ranked

| Rank | Integration | Why | Blocker | Size |
|---|---|---|---|---|
| 1 | **Mobius Shopify app** (installed on 0 of 12 brands, live) | Store data without Triple Whale; products, refunds, discounts; later stock for non-Lucky brands. Decide on `read_inventory` before review lands, since a new scope means every store re-approves. | Shopify review, submitted 11-15 | M after approval |
| 2 | **Meta token permissions** (two missing, UNVERIFIED which) | Needed for audiences, pixel and catalog health. | Cole grants | S |
| 3 | **Attentive API** | Ice & Gold SMS is invisible beyond order source. Which brands use Attentive is UNVERIFIED. | Key from Fela | M |
| 4 | **Trybe** (deeper): applications, samples, chat, commission on Locus-made ads | The creator jobs still outside Locus. API coverage UNVERIFIED. | Trybe API | L |
| 5 | **Google Ads direct** on the remaining brands; fix I&G link (MCC id) | Writes and search terms. | Developer token (UNVERIFIED state) | S each |
| 6 | **Subscription apps** (Skio, Recharge, Stay) | Only if a client sells subscriptions. WelLTV has it. | None of ours confirmed | skip for now |
| 7 | **TikTok Ads** (no app id, write code has never run, live) | Only when a brand spends there. Until then the card must not count as a problem. | Developer app | M |
| 8 | **Calendly** | State unknown (UNVERIFIED). Only useful for booking client meetings. | none | skip |

Do not build: MMM or incrementality, session recording, an ad swipe library, a drag-and-drop report builder (market.md).

---

## 7. What stops the team leaving each tool, job by job

| Tool | Job still done there | What stops the move today | What closes it | Size |
|---|---|---|---|---|
| **Ads Manager** | Create a campaign or ad set, set dates | No button; never tested live (code) | A3 | M |
| | Custom audiences, exclusions (Grunk has no Meta MCP) | Not built | A4 | M |
| | Creator partnership ads | No button into sponsor_ig | A5 | S |
| | See everything that is on, scheduled, paused | Campaigns page hides no-spend rows; shows 25 ads | A1 | M |
| | Account limit, billing, access | Read only for the War Room; fails live | A6 | S |
| | The weekly buying call | Runs in Claude chat and artifact pages | A2 | L |
| **Asana** | Briefs and cards | Mirror still on; no cut plan; turning it off also stops the 60-day file prune, Frame retry, tagger and test results (code) | Move those four jobs out of brandAsanaTick; pause button per brand; trial on one brand; then flip the switch | M |
| | Tasks from meetings | Approve is a hard gate, so 0 open tasks in Locus (live) | O6 | M |
| | Workload | Economics and workload read Asana users | O4 | S |
| | Files on cards, card moves to Live | Files never land; cards do not move | P2 | M |
| | Hourly sync errors on Grunk and Dartee | D1 "?100" bound-values error (live) | Fix the query | S |
| **Frame** | File folders the brief links to | frame-pull uses the card's asset_url and pulls the wrong files; no Frame page in Locus | P2 (files on the card), then a folder picker using /api/frame/children | M |
| | Video review | Large MP4 masters play raw; Stream secrets UNVERIFIED | Confirm Stream; review on the card | S |
| | Client approval | Clients approve in Slack | C7 | S |
| | Access clean-up | No screen | Frame access screen | S |
| **Klaviyo** | Build emails and flows | Not a Locus job. Stays in Klaviyo. | none | none |
| | Schedule, cancel, flip a flow, lists, segments | Four writes have no button; no undo on the risky ones | E6 | M |
| | Read results, subject lines, send hour, list growth | Shown thinly or not at all | E1, E2, E5, E7 | S to M |
| | The email calendar | No add form | K3 | S |
| **Slack** | Client asks and approvals | Requests unused by clients; "Done" would 403 | C3, C9 | S |
| | Client daily and "what we did" | Stays in Slack by design (Cole sends). Locus drafts and links What we changed. | A2 drafts | part of A2 |
| | Daily check-in and week post | Cole rejected a Locus page on 10-26. Stays. | none | none |
| | Morning card | Best "today" list lives only in Slack | O1 (same card on Portfolio) | M |
| | Meeting notes to clients | No client Meetings page | C4 | M |
| | Creator Discord and Trybe messages | Trybe chat has no API path confirmed (UNVERIFIED) | Trybe integration | L |
| **Claude chat and artifact pages** | /buy, /launch, launch board, game plans, client report pages | "Locus port is next" never done; no index of client pages | A1, A2, Shared pages | L |
| **Triple Whale** | Store money, Amazon orders | Shopify app not approved | Shopify app | M |
| **Shopify admin** | Theme, discounts, pages | App is read only. Stays. | none | none |
| **Google Calendar** | Cole's blocks | By design. Stays. | none | none |
| **Old Supply app, Lineup** | Lucky AI Buyer, typed dates | Screens only in the old apps; HQ still links Supply as live | Decide: port the AI Buyer or leave Supply as Lucky's tool; retire Lineup after K4 | M |

---

## 8. Decisions only Cole can make (each changes what a client can do)

All of these are deliberate past decisions or open by design, confirmed from code, not tested under a client login.

1. **May a client pause ads and change budgets?** Today yes (POST /api/meta/write and /undo are on the client allowlist; the nudge badge has no client check). Proposal: no by default, yes when "This client runs their own ads" is on.
2. **May a client see Changes to make?** Today a client reads the raw team list, including lines like "backup card 9483 unverified" (live, Yak). Proposal: team only; the client sees What we changed. This narrows rule 35 for one page.
3. **May a client make AI ads in Studio** on Mobius's key ($3 a day cap, no review)? Proposal: no. It conflicts with "no AI spend without a plan".
4. **May a client edit or delete the Brand file** (personas, angles, rules, voice files)? Proposal: read, plus edit of "Your answers" only.
5. **May a client edit the month plan, margin and expenses?** A written 10-10 decision. Proposal: keep, but show it consistently and log who changed what.
6. **May a client schedule, cancel or flip email flows?** Proposal: no by default.
7. **May a client edit the creator link, delete the Clarity link, add Google negatives, make a client share link, edit Season offers and dates?** Proposal: read only for all five unless the brand runs its own ads.
8. **Should a client see Leaks?** A priced list of where the brand loses money, with no framing. Proposal: yes, after the total is fixed and each row says what Mobius is doing about it.
9. **The word.** "Changes to make", "Moves" or "Decisions".
10. **"My work" as a top bar button**, and whether the word is acceptable given the ban on "Work".
11. **Synergy brands**: hide from Day check and reports until they are ours.
12. **Disconnect Lucky's four Social accounts.**

---

## 9. Order of work

Before Dec 1 (nothing a user can see moves):
- Mock, with real data, in this order: client Home, the header, Live now, Changes to make, the report. One page at a time, Cole's yes on each.
- Invisible fixes only: `confirmed` field, `[object Object]`, late flags on finished cards, the Asana "?100" error, paused-brand flag, Clarity fold on the server, report "why it is missing", /api/requests/done on the allowlist, Social ticks respecting off.

Week of Dec 1:
1. PAGES table (M). Removes NAV4 patches, four crumb blocks, TAB_WHO, ROLE_TABS, the old shell.
2. Header with the purpose line on every page (S). Removes lx.css:37 and nine strips.
3. Renames and the two menus from PAGES, client rail included (S to M). Removes Tools, Today, Clients, Social from the rail.
4. Live now (M).
5. Client Home and Requests fixes (M).

Then, by value: one funnel and the four-part report; Email and SMS split; meetings that file themselves; Meta build buttons; the buying call in Locus; Asana trial on one brand; billing and files for clients; Retainers and the Clients roster.

Check after each step: sign in as a real client and on a phone. No audit has done either yet.

---

## 10. What this proposal does not know

- How anything looks in a browser, on a phone, or under a real client login (all audits were code and API reads).
- WelLTV's Portfolio page, its Email and SMS pages, and its client view (never shown publicly).
- Which Meta token scopes are granted; whether any brand hits the live-read caps; Meta's own start times against the Calendar.
- Whether /api/cohorts has rows; Klaviyo API coverage for forms, list growth by source and predictive fields.
- Whether Trybe pays commission on ads Locus builds, and what its API covers.
- Whether the Cloudflare Stream secrets are set; Fireflies webhook and Calendly state.
- Lucky's live buying numbers, Party Patch's 44 "launched, no spend", the scorecard "all zeros" claim.
