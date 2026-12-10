# Locus navigation audit: the menu system itself

Date: 2026-11-23. Read-only. Nothing in the repo was changed.
Scope: `profit/index.html` (NAV4, tabInView, AGENCY_ONLY, AGENCY_TABS, show(), TAB_PURPOSE, TAB_CRUMB, TAB_WHO, ROLE_TABS, V4_HOME, PARENT_OF, SECTIONS, pageHead, phone bar, client gating), `profit/lx.css`, `lx.js`, `v4.js`, `agency.js`, `clients.js`, `phone.js`, plus the module files that draw their own page head.

How to read the labels:
- **from code** = read in the source, with file:line.
- **from live data** = read through the Locus MCP read tools today.
- **UNVERIFIED** = I could not confirm it on a live screen (I cannot sign in as a client or look at the rendered app from here).

All line numbers are `profit/index.html` unless a file is named.

---

## 0. The ten things that matter most

1. **The purpose line is written, then hidden.** `TAB_PURPOSE` has a sentence for 50 pages, and `pageHead()` prints it under the title (line 3824). `lx.css:37` then hides it: `[data-ui="v2"] main .ph > div > .ph-sub{display:none}`. `data-ui="v2"` is on `<html>` (line 2), so this is always on. On top of that, nine call sites strip the line out with a regex before it reaches the page (agency.js:18, brand.js:569, buyer.js:266 and 306, desk.js:22, supply.js:196, v2.js:1008, index.html 7197 and 7913). The sentence only survives inside the "..." menu as `.ph-why` (line 3829). So no page says what it is for unless you open a menu. **Confirmed from code.** This is the direct cause of "pages do not say what they are for".
2. **24 of 74 page ids have no purpose line at all**, including the ones Cole named as confusing: Morning, Month, Updates, All, Site, Search, Library, Inspiration, Pipeline, Meetings, Tasks, Requests, Client meeting, Season/War Room, Meta Campaigns, Meta Ads, Meta Changes, Guide. List in section 3.2.
3. **The "Clients" rail button stays visible for a client login, and it leads nowhere. Confirmed from code, UNVERIFIED on a live client screen.** `applyClientMode()` (5453) shows a rail group when any of its tabs passes `clientTabOk()`. The Clients group holds `requests`, which passes. `applyView()` (5441) only hides a client's group when `groupInView()` is false, and `tabInView('work','calls')` is true (5420). So the button shows. Clicking it calls `navGo('work')` (5375): no tab is OK for a client, so it falls back to the first tab, `calls`, and `show()` turns that into `overview` (5826). The client lands on the **old Overview page**. The rail lights "Today" (not "Clients"), and no tab in the tab row is lit. Same on the phone bar (line 2409). The label is also wrong for the reader: a client sees a menu item called "Clients".
4. **Three fallbacks in show() open the retired Overview page instead of Morning.** The v4 remap `overview -> morning` runs at 5803. The unknown-id fallback (5811), the view-switch fallback (5819) and the client-blocked fallback (5826) all set `tab = 'overview'` after that line, so they render the old `V2R('overview')` page. **From code.**
5. **Agency pages and brand pages share one rail and one set of labels.** There is no visual signal which view you are in except the picker text. The same word opens a different page per view (Today > Morning is a brand board in Agency view and one brand's morning under a brand; Money has 7 tabs under a brand and 1 in Agency view). **From code** (tabInView 5418, V4R 6000).
6. **"Calls" means three things.** Ads > Calls (page id `buyer`, the ad decisions), Clients > Meetings (page id `calls`), and Clients > Client meeting (page id `ccall`, whose button on Morning still says "Client call", v4.js:88, and whose rail tooltip says "Client call", line 2330). The tours still call the Ads page "Moves" (4961) and older copy says "Buyer list" and "Today's moves".
7. **"What is live in the ad account right now" has no home.** The live Meta structure exists (v2.js `MLIVE`, Ads > Meta > Campaigns) but it is three levels down, only under one brand, and named "Campaigns". There is no all-brands "Live now" page. **From code.**
8. **Dead navigation code is still in the file and still steering behaviour:** the whole old `NAV` (5252 to 5282), `ROLE_TABS`, `ROLE_HOME`, `TAB_WHO`, `WHO_LABEL`, `whoChip` (returns ''), `SECTIONS` (empty), `META_RAIL`, `ACCOUNT_JOBS`, `CHANGE_JOBS`, the `if (false)` sub-tab block (5900 to 5917), the v3 rail markup (2331 to 2344), and the "Use the old Locus for now" menu item, which a **client login can also see** (5457 keeps `v4` in the client's menu).
9. **Labels, titles and crumbs disagree on at least 17 pages** (section 3.1). Example: the tab says "Calculators", the page title says "Scenarios", the crumb says "Tools / Calculators".
10. **Pages you can only reach by a link:** Social Results (`socialresults`) has no tab or switch in v4, Goals (`plan`) is only a button on Month, Data health and Costs only from Settings, Meta Today (`mtoday`) only from Meta Overview, the old War Room (`war`) and Overview only by URL.

---

## 1. Inventory

### 1.1 The navigation parts (what each one is, from code)

| Part | Where | What it does | Who it is for |
|---|---|---|---|
| Brand picker ("Agency view" on top, then brands A to Z) | 2306 to 2314, drawPick 3176 | Sets `S.act`. `all` = Agency view. Re-shows the current page. A client login has no "Agency view" row and no picker at all with one brand (5458). | Team; clients with 2+ brands |
| The rail (v4 set) | 2321 to 2330 | 9 buttons: Today, My work, Money, Ads, Products, Make, Calendar, Reports, Clients. Each calls `navGo(group)`, which opens the page last used in that group (5375). | All |
| The rail (v3 set) | 2331 to 2344 | The old 13-button rail. Removed from the DOM at load when v4 is on (3235). Dead for everyone not on `pf_v4=0`. | Nobody |
| Rail foot: Tools | 2349 | Opens the Tools group. | All |
| Rail foot: Brand settings / Agency settings / Settings | 2350, syncPick 3182, 5456 | One button, three names by view. Opens `settings`. | All |
| Profile menu | 2352 to 2363 | Agency settings, Clients, Team and access, Your profile, How to use Locus, Use the old Locus, Install, Sign out. A client keeps profile, guide, old Locus, sign out (5457). | All |
| Tab row (`#v2seg .v2tabs`) | 5875 to 5889 | The pages inside the open group. Hidden when the group has one page in this view. | All |
| Job switch (`#v2seg .v2jobs`) | 5883 to 5889 | A second row under the tab row: META_JOBS, GOOGLE_JOBS, TEST_JOBS, STUDIO_JOBS, SOCIAL_JOBS, BRAND_JOBS, SEASON_JOBS, TRYBE_JOBS. | All |
| Page head (`pageHead`) | 3808 to 3837 | Crumb, title, page actions, "..." menu (purpose, Tour, Metrics, Help). | All |
| Search / Ask bar (Ctrl K) | 2379, askPages 6287 | Jumps to any page in NAV plus Meta jobs, Settings, Guide. | All |
| Period bar and attribution switch | RANGE_TABS 5246, MODEL_TABS 5248 | Shown only on pages that honour them. | All |
| Phone bar | 2402 to 2412, remap 3236 | Today, Ads, Ask, Clients, Money, More. More opens a sheet built from the rail (phone.js:76 to 100). The sheet still skips the v3 group names (`BAR = ['home','ads','work','store']`, phone.js:20), so in v4 it lists Today and Money a second time (added by the verifier; UNVERIFIED on a phone). | All, under 720px |
| Deep links | 2683 to 2710 | `?open=<id>&act=<brand>` plus extras (`call=`, `item=`, `ev=`, `standing=`, `doall=`, `batch=`, `view=`). share.js also writes `?page=`. | Slack, email, bookmarks |
| Season rail item | seasonRail 5354 | Only exists in the v3 rail (`#railSeason`). In v4 the season is the Calendar > Season tab, always shown. The "name it and decide when it shows" setting no longer hides anything in v4. | Dead in v4 |
| Role filter | ROLE_TABS 3784, applyRole 3789 | `#roleSeg` no longer exists in the markup. `applyRole` only removes a class. Dead. | Nobody |

### 1.2 The complete truth table (v4, the default since 2026-10-21)

Columns: **A** = shows in Agency view. **B** = shows with one brand picked (team). **C** = a client login can open it. "tab" = it is a tab in the group's tab row. "switch" = it is a button in the second row. "link" = no tab or switch, reached by a button, a redirect or a URL only. Crumb = the final value after all four `Object.assign(TAB_CRUMB...)` blocks (3753, 3765, 3766, 5286, 5291). Purpose = has a `TAB_PURPOSE` line. Who = `TAB_WHO` value (not shown anywhere now).

#### Today (rail button `data-t="morning"`)

| id | How reached | Label | Page title | Crumb | Purpose | A | B | C | Who | Renderer |
|---|---|---|---|---|---|---|---|---|---|---|
| morning | tab | Morning | "Morning: Brand" (v4.js:85); Agency = the brand board | Today / Morning | **none** | yes | yes | yes | none | `V4R` -> `V4.render` v4.js:79 |
| leaks | tab | Leaks | "Leaks: Brand" (v2.js:1022) | Today / Leaks | yes | yes | yes | yes | everyone | `V2R('leaks')` v2.js + leaks.js |
| yesterday | tab | Day check | "Day check" (desk.js:170) | Today / Day check | yes | yes | yes | yes | everyone | `DR('yesterday')` desk.js |
| overview | link (legacy; fallback target) | none | "Overview: Brand" (v2.js:1036, index 7197) | Today / Overview | yes (hidden) | yes | yes | yes | everyone | `V2R('overview')`. `show('overview')` is remapped to morning (5803) but three fallbacks still land here |

#### My work

| id | How | Label | Title | Crumb | Purpose | A | B | C | Who | Renderer |
|---|---|---|---|---|---|---|---|---|---|---|
| mywork | rail (single page) | My work | "My work" | "My work / Today" | yes | yes | yes | **no** (AGENCY_TABS) | everyone | `MyWorkTab.render` mywork.js |

#### Money (rail `data-t="month"`)

| id | How | Label | Title | Crumb | Purpose | A | B | C | Who | Renderer |
|---|---|---|---|---|---|---|---|---|---|---|
| month | tab | Month | "November: Brand" (the month's name, v4.js:223); Agency = money board | Money / Month | **none** | yes | yes | yes | none | `V4R(f,'month')` v4.js |
| profit | tab | P&L | TAB_TITLE "Profit" (8055, 8225) | Money / P&L | yes | no | yes | yes | owner | `renderProfit` 8222 |
| customers | tab | Customers | "Customers: Brand" | Money / Customers | yes | no | yes | yes | owner | `renderCustomers` 11794 |
| store | tab | Store | "Sales: Brand" (7319) | Money / Store | yes | no | yes | yes | everyone | `V2R('store')` |
| website | tab (only with GA4 connected, platOk 5873) | Site | TAB_TITLE "Website" | Money / Site | **none** | no | yes | yes | none | `V2R('website')` |
| email | tab (label becomes "Attentive" for Attentive brands, 5875) | Email | "Email and SMS: Brand" (7262) | Money / Email | yes | no | yes | yes | everyone | `V2R('email')` |
| search | tab (only with Search Console connected) | Search | TAB_TITLE "Search" | Money / Search | **none** | no | yes | yes | none | `V2R('search')` |
| plan | link (Month "Edit the plan", v4.js:227; Morning "Set the goal") | none in v4 (was Home > Goals) | "Plan: Brand" (11276) | Money / Goals | yes | yes | yes | yes | owner | `renderPlan` 10817 + `addGoalTargets` |
| costs | link (Settings; "Open the cost check") | none | "Costs: Brand" | Settings / Cost check | yes | no | yes | yes | owner | `renderCosts` 8636 |

#### Ads (rail `data-t="today"`)

| id | How | Label | Title | Crumb | Purpose | A | B | C | Who | Renderer |
|---|---|---|---|---|---|---|---|---|---|---|
| buyer | tab | Calls | "Calls" / "Calls: Brand" (buyer.js:306) | Ads / Calls | yes | yes | yes | yes (read its own brand) | buyer | `BYR` -> buyer.js |
| today | redirect to buyer (5806) | none | TAB_TITLE "Today's moves" | Ads / Calls | yes | yes | yes | yes | buyer | never rendered in v4 (`DR('today')` is the old page) |
| adupdates | tab | Updates | TAB_TITLE "Ad updates" | Ads / Updates | **none** | **no** (not in VIEW_BOTH) | yes | yes | none | `V2R('adupdates')` |
| launch | tab | Launch | "Launch" / "Launch: Brand" | Ads / Launch | yes | yes | yes | **no** (AGENCY_TABS) | buyer | `BYR` (launch mode) buyer.js + launch.js |
| channels | tab | All | TAB_TITLE "All channels" | Ads / All | **none** | no | yes | yes | buyer | `V2R('channels')` |
| meta | tab + switch "Overview" | Meta | "Meta: Brand" (v2.js:1179) | Ads / Meta | yes | no | yes | yes | buyer | `V2R('meta')` |
| campaigns | switch under Meta | Campaigns | TAB_TITLE "Meta campaigns" | Ads / Meta / Campaigns | **none** | no | yes | yes | buyer | `V2R('campaigns')` (the live structure, MLIVE) |
| adcreative | switch under Meta | Ads | "Meta ads: Brand" (v2.js:1778) | Ads / Meta / Ads | **none** | no | yes | yes | everyone | `V2R('adcreative')` |
| changes | switch under Meta | Changes | TAB_TITLE "Meta changes" | Ads / Meta / Changes | **none** | no | yes | yes | buyer | `metaSub('changelog')` meta.js |
| mtoday | link (button on Meta Overview) | none | TAB_TITLE "Today" | Ads / Meta | **none** | no | yes | yes | buyer | `metaSub('today')` meta.js |
| mbrowser | redirect to adcreative (5798) | none | TAB_TITLE "Creative browser" | Ads / Meta / Ads | none | no | yes | yes | everyone | redirect |
| google | tab (only with Google Ads linked or Google spend in TW) + switch "Overview" | Google | P.label "Google" | Ads / Google | yes | no | yes | yes | buyer | `V2R('google')` |
| gcampaigns | switch under Google (only with a direct Google Ads link, 5882) | Campaigns | TAB_TITLE "Google campaigns" | Ads / Google / Campaigns | yes | no | yes | yes | none | `V2R('gcampaigns')` |
| gads | switch | Ads | "Google ads" | Ads / Google / Ads | yes | no | yes | yes | none | `V2R('gads')` |
| gterms | switch | Search terms | "Google search terms" | Ads / Google / Search terms | yes | no | yes | yes | none | `V2R('gterms')` |
| gchanges | switch | Changes | "Google changes" | Ads / Google / Changes | yes | no | yes | yes | none | `V2R('gchanges')` |
| tiktok | tab (only with TikTok connected or TikTok spend in TW) | TikTok | "TikTok" | Ads / TikTok | yes | no | yes | yes | buyer | `V2R('tiktok')` |
| trybe | tab + its own switch, drawn by trybe.js:24, not the shell. Team: Review, Queue, Live, Creators, Follow up, Recuts, Creator sets, Discord, Briefs, Rules (10). Lucky Golf has a different set (trybe.js:254): Review, This week, Creators, Creator sets, Discord. The shell's 7-item TRYBE_JOBS is drawn only on the Briefs page (corrected by the verifier) | Trybe | "Trybe" / "Trybe: Brand" (trybe.js:149) | Ads / Trybe | yes | yes | yes | yes, but only Live, Creators and Briefs (5884) | buyer | `TRY` -> trybe.js |
| amb | switch under Trybe ("Briefs") | Briefs | "Creator link" (amb.js:363); TAB_TITLE "Creators" | Ads / Trybe / Briefs | yes | no | yes | yes | strategist | `renderAmb` 6410 -> amb.js |
| angles | tab + switch "Every test" | Tests | "Tests and angles: Brand" (brand.js:796) | Ads / Tests | yes | no | yes | yes | strategist | `renderAngles` 6547 -> brand.js |
| tests | switch under Tests ("Needs a call") | Needs a call | "Test calls: Brand" (brand.js:1000) | Ads / Tests | yes | no | yes | yes | buyer | `renderTests` 6456 -> brand.js |

#### Products (rail hidden unless the brand has a stock feed; hidden in Agency view, 5877)

| id | How | Label | Title | Crumb | Purpose | A | B | C | Who | Renderer |
|---|---|---|---|---|---|---|---|---|---|---|
| stock | tab | Stock | "Stock" | Products / Stock | yes | no | if on | if on | none | `SR('stock')` supply.js |
| buying | tab (only where Buying is on) | Buying | "Buying" | Products / Buying | yes | no | if on | if on | none | `SR('buying')` |
| drops | tab (only where Drops is on) | Drops | "Drops" | Products / Drops | yes | no | if on | if on | none | `SR('drops')` |

#### Make (rail `data-t="production"`)

| id | How | Label | Title | Crumb | Purpose | A | B | C | Who | Renderer |
|---|---|---|---|---|---|---|---|---|---|---|
| production | tab | Pipeline | module passes "Production"; pageHead rewrites to "Pipeline: Brand" / "Pipeline: every brand" (3812) | Make / Pipeline | **none** | yes | yes | yes (client view, prodsheet.js) | everyone | `ProductionTab.render` production.js + prodsheet.js |
| studio | tab + switch "Ads" | Studio | TAB_TITLE "AI ads" | Make / Studio | yes | no | yes | yes ($3 a day cap) | strategist | `renderStudio` 6566 -> studio.js |
| copy | switch under Studio ("Words") | Words | "Copy desk: Brand" (brand.js:2253) | Make / Studio / Words | yes | no | yes | yes | strategist | `renderCopy` 6447 -> brand.js |
| library | tab | Library | TAB_TITLE "Library" | Make / Library | **none** | no | yes | yes | none | `V2R('library')` |
| inspo | tab | Inspiration | TAB_TITLE "Inspiration" | Make / Inspiration | **none** | no | yes | yes | none | `V2R('inspo')` + inspo.js |
| social | tab (only where Social is on for the brand) + switch "Feed" | Social | "Social" | Make / Social | yes | no | if on | if on | everyone | `SOCR` -> social.js |
| socialsaved | switch ("Saved") | Saved | "Social" | Make / Social / Saved | yes | no | if on | if on | everyone | `SOCR(f,'socialsaved')` |
| socialweek | switch ("Week") | Week | "Social" | Make / Social / Week | yes | no | if on | if on | everyone | `SocialWeek.render` socialweek.js |
| socialresults | **link only** (not in SOCIAL_JOBS, 5320; no button anywhere; URL only) | none | "Social" | "Social / Results" (never updated for v4) | yes | no | if on | if on | everyone | `SOCR(f,'socialresults')` social.js:1258 |
| answers | tab + switch "Client answers" | Brand | "Brand: Brand name" (brand.js:636) | Make / Brand | yes | no | yes | yes | strategist | `renderBrand(f,'client')` 6426 -> brand.js |
| research | switch ("Research") | Research | "Brand: ..." | Make / Brand / Research | yes | no | yes | yes | strategist | `renderBrand(f,'research')` |
| voice | switch ("Voice") | Voice | "Brand: ..." | Make / Brand / Voice | yes | no | yes | yes | strategist | `renderBrand(f,'voice')` |
| brand | redirect to the brand view last used (5802) | none | "Brand" | Make / Brand | yes | no | yes | yes | strategist | redirect |

#### Calendar

| id | How | Label | Title | Crumb | Purpose | A | B | C | Who | Renderer |
|---|---|---|---|---|---|---|---|---|---|---|
| calendar | tab | Calendar | "Calendar" / "Calendar: Brand" | Calendar / Calendar | yes | yes | yes | yes (no internal steps or owners) | everyone | `CALR` -> calendar.js |
| warlive | tab + switch "War Room" | Season | TAB_TITLE "War Room" | Calendar / Season / War Room | **none** | yes | yes | yes | everyone | `DR('warlive')` desk.js |
| warplan | switch ("The plan") | The plan | TAB_TITLE "The Plan" | Calendar / Season | **none** | yes | yes | yes | everyone | `DR('warplan')` desk.js + bfplan.js |
| season | switch ("Offers and dates") | Offers and dates | "<Season name>: offers and dates" (season.js:597); TAB_TITLE "The Plan" (same as warplan) | Calendar / Season / Offers and dates | yes | yes | yes | yes | everyone | `renderSeason` 6393 -> season.js |
| war | link (URL only; legacy) | none | "War Room" | Calendar / Season | yes | yes | yes | yes | everyone | `DR('war')` desk.js (the old board) |

#### Reports (rail `data-t="reports"`)

| id | How | Label | Title | Crumb | Purpose | A | B | C | Who | Renderer |
|---|---|---|---|---|---|---|---|---|---|---|
| brief | tab | Daily | "Daily Brief: Brand" (8826) | Reports / Daily | yes | yes | yes | yes (send and edit buttons hidden, clients.js:43) | buyer | `renderBrief` 8821 |
| reports | tab | Weekly and monthly | "Reports: Brand" (10411) | Reports / Weekly and monthly | yes | yes | yes | yes (send hidden) | buyer | `renderReports` 10407 |
| dash | tab | Dashboards | "Dashboards" | Reports / Dashboards | yes | yes | yes | yes | everyone | `renderDash` 7771 |
| requests | tab here **for a client login only** (5419) | Requests | "Requests: Brand" | **"Clients / Requests"** (wrong for a client) | **none** | no | no | yes | none | `RequestsTab.render` requests.js |

#### Clients (group key `work`; rail `data-t="tasks"`)

| id | How | Label | Title | Crumb | Purpose | A | B | C | Who | Renderer |
|---|---|---|---|---|---|---|---|---|---|---|
| calls | tab | Meetings | "Meetings" (calls.js:487) | Clients / Meetings | **none** | yes | yes | no | everyone | `CallsTab.render` calls.js + callscreen.js |
| tasks | tab | Tasks | "Tasks: every brand" / "Tasks: Brand" | Clients / Tasks | **none** | yes | yes | no | everyone | `TasksTab.render` tasks.js |
| requests | tab here for the team (5419) | Requests | "Requests" / "Requests: Brand" | Clients / Requests | **none** | yes | yes | (see Reports) | none | requests.js |
| ccall | tab, one brand only (5420); also the "Client call" button on Morning | Client meeting | brand name (callscreen.js:1652) | Clients / Client meeting | **none** | no | yes | no | everyone | `CCALL` -> callscreen.js |
| actions | redirect to tasks (or calls when a meeting id is in the URL, 5801) | none | "Action items" in actions.js; TAB_TITLE "Tasks" | Clients / Tasks | none | yes | no | no | everyone | redirect; `ActionsTab.render` is still in the renderer map |
| monday, meetings | redirect to calls (5800) | none | TAB_TITLE "Meetings" | none | none | yes | no | no | none | redirect |

#### Tools (rail foot `data-t="calc"`)

| id | How | Label | Title | Crumb | Purpose | A | B | C | Who | Renderer |
|---|---|---|---|---|---|---|---|---|---|---|
| calc | tab | Calculators | **"Scenarios"** (calc.js:523) | Tools / Calculators | yes | **no** (not in VIEW_BOTH; opening it in Agency view switches you to the last brand) | yes | yes | everyone | `renderCalc` 6379 -> calc.js |
| pulse | tab | Platform status | "Platform status" | Tools / Platform status | yes | yes | yes | yes | everyone | `DR('pulse')` desk.js |
| guide | tab; also the profile menu | Guide | "How to use Locus" | Tools / Guide | **none** | yes | yes | yes | none | `renderGuide` 6524 |
| economics | tab, Cole only (OWNER_TABS) | Agency economics | "Agency economics" | **no crumb** | yes | yes | no | no | none | `AGR('economics')` agency.js:93 |
| workload | tab | Team workload | "Team workload" | **no crumb** | yes | yes | no | no | none | `AGR('workload')` agency.js:190 |
| scorecard | tab, Cole only | Team scorecard | "Team scorecard" | **no crumb** | yes | yes | no | no | none | `AGR('scorecard')` agency.js:303 |

#### Settings (rail foot, not in NAV)

| id | How | Label | Title | Crumb | Purpose | A | B | C | Who | Renderer |
|---|---|---|---|---|---|---|---|---|---|---|
| settings | rail foot. Agency view = "Agency settings" (8 sections, SET_SECS 3701). One brand = "Brand settings" (8 sections, BRAND_SECS 3724). Client = "Settings". | by view | "Agency settings" / "Settings: Brand" | "Mobius Digital / Agency settings" or "Brand / Settings" | yes | yes | yes | yes (brand side only, SETMODE forced to brand, 5452) | owner | `renderSettings` 11872 |
| health | link from Settings ("Data health") | Data health | **"Data Health"** | **"Settings / Data check"** | yes | yes | yes | yes | owner | `renderHealth` 8409 |
| costs | link from Settings ("Costs") | Costs | "Costs" | **"Settings / Cost check"** | yes | no | yes | yes | owner | `renderCosts` 8636 |

Counts (from code): `SHOWABLE` holds 74 ids (5791). 44 are tabs in a group, 16 are second-row switches only, 6 are redirects to another id, 8 are reached only by a button, the rail foot or a URL (settings, health, costs, plan, mtoday, overview, war, socialresults).

### 1.3 Sub tabs, switches and modals the nav owns

| Thing | Where | What it is |
|---|---|---|
| META_JOBS | 5474 | Overview, Campaigns, Ads, Changes |
| GOOGLE_JOBS | 5333 | Overview, Campaigns, Ads, Search terms, Changes (only with a direct Google Ads link) |
| TEST_JOBS | 5327 | Every test, Needs a call |
| STUDIO_JOBS | 5335 | Ads, Words |
| SOCIAL_JOBS | 5320 | Feed, Saved, Week (Results missing) |
| BRAND_JOBS | 5321 | Client answers, Research, Voice |
| SEASON_JOBS | 5322 | War Room, The plan, Offers and dates |
| TRYBE_JOBS | 5473 | Review, Queue, Live, Creators, Discord, Briefs, Rules. Drawn by the shell only while the Briefs page (amb) is open (5883). On Trybe itself trybe.js:24 draws 10 views (adds Follow up, Recuts, Creator sets), so the two lists disagree: from Briefs you cannot jump to Follow up, Recuts or Creator sets. Lucky Golf gets 5 other views (trybe.js:254) |
| Agency settings sections | 3701 | Clients, Integrations, Team and access, Shared links, Slack and sending, Ask Locus, Data and jobs, Your profile |
| Brand settings sections | 3724 | About the brand, Integrations, Goals and ad rules, Slack and sending, Stock and factories, Social, Data and costs, Client access |
| Page "..." menu | 3828 | The purpose line, Tour, Metrics, Help |
| Make button | 6201, 6202 | On Social, Pipeline and Inspiration, team only, one brand only |
| Empty and loading states | 5730 to 5786 | "Connecting your data" for a brand with nothing synced; "Nothing here yet" for a blank page |
| Client welcome card | clients.js:197 | First sign-in card on Morning for a client |

---

## 2. What each view sees

### 2.1 Agency view (picker on "Agency view", team)

From code (tabInView 5418, tabScope 5417, applyView 5436):

- **Today**: Morning (the brand board), Leaks, Day check.
- **My work**.
- **Money**: Month only (the money board). No tab row is drawn because there is one page.
- **Ads**: Calls, Launch, Trybe. (Updates, All, Meta, Google, TikTok and Tests are one-brand pages.)
- **Make**: Pipeline only.
- **Calendar**: Calendar, Season.
- **Reports**: Daily, Weekly and monthly, Dashboards.
- **Clients**: Meetings, Tasks, Requests.
- **Tools**: Platform status, Guide, Team workload, plus Agency economics and Team scorecard for Cole. Calculators is missing here.
- **Agency settings**.
- Products is hidden.

Wrong or odd in this view:
- **Clicking a one-brand page from search or a link silently switches you out of Agency view** to the last brand you used (5820). Nothing tells you the view changed except the picker label.
- **Tools opens on a brand page.** The Tools rail button's remembered page can be Calculators, which is a brand page, so pressing Tools in Agency view can flip the view. The `navGo` check stops this only if `tabInView` is false for the remembered page, which it is; so Tools opens Platform status instead. Net effect: the same button opens a different first page per view. **From code.**
- **No "all brands" version** of: Meta live structure, Updates (what we changed), Tests, P&L, Customers, Store, Email. An agency owner cannot see "what is live across every account" or "what did we change this week across every account" in one place.
- **Agency-only pages are filed under Tools** (economics, workload, scorecard), next to a calculator and a how-to guide. They are the agency's own management pages, not tools.
- **Money > Month is the only Money page**, so the rail item "Money" in Agency view is one board with no hint that more exists under a brand.

### 2.2 One brand picked (team)

- **Today**: Morning, Leaks, Day check.
- **My work**.
- **Money**: Month, P&L, Customers, Store, Site (GA4 only), Email (or "Attentive"), Search (Search Console only).
- **Ads**: Calls, Updates, Launch, All, Meta, Google (if linked or spending), TikTok (if linked or spending), Trybe, Tests.
- **Products**: Stock, Buying, Drops, each only where switched on.
- **Make**: Pipeline, Studio, Library, Inspiration, Social (if on), Brand.
- **Calendar**: Calendar, Season.
- **Reports**: Daily, Weekly and monthly, Dashboards.
- **Clients**: Meetings, Tasks, Requests, Client meeting.
- **Tools**: Calculators, Platform status, Guide.
- **Brand settings**.

Wrong or odd in this view:
- **My work, Meetings and Tasks show under a brand** although they are the team's own lists. Tasks filters to the brand; My work does not belong to a brand at all.
- **"Clients" under a brand** is a strange name: you already picked the client. What is inside is the working relationship with that one client (meetings, tasks, requests, the call screen).
- **Email and Search sit under Money.** Email is a channel the agency runs; Search is organic search data. Neither is "money" in the way P&L is.
- **Brand (who the client is, research, voice) sits under Make** as the last tab. It is reference material, not a thing you make.
- **Trybe sits under Ads, creator Briefs sit under Trybe**, while Studio, Library and Inspiration sit under Make. Creator work is split across two rail items.
- **Tests under Ads holds the strategist's angle library** ("Tests and angles"), with the buyer's "Needs a call" as a filter.

### 2.3 Client login (one brand, `S.role === 'client'`)

From code (clientTabOk 5391, applyClientMode 5445, AGENCY_TABS 5386). Server side, every API route is on an allowlist (`account-health/worker/src/brandguard.js:207`, refused with 403 at line 609), so the gating is real, not only hidden buttons.

A client sees:
- **Today**: Morning (with a welcome card on first sign-in), Leaks, Day check.
- **Money**: all seven pages, including P&L, costs and margins.
- **Ads**: Calls (read only for its own brand), Updates, All, Meta (Overview, Campaigns, Ads, Changes), Google, TikTok, Trybe (Live, Creators, Briefs only), Tests.
- **Products** where on.
- **Make**: Pipeline (client view), Studio, Library, Inspiration, Social where on, Brand (their onboarding answers, our research, the voice guide).
- **Calendar**: Calendar, Season.
- **Reports**: Daily, Weekly and monthly, Dashboards, Requests.
- **Clients**: the button shows and should not (bug, section 3.4).
- **Tools**: Calculators, Platform status, Guide.
- **Settings** (brand side).
- Profile menu: Your profile, How to use Locus, **Use the old Locus for now**, Sign out.
- Not shown: My work, Launch, Meetings, Tasks, Client meeting, the agency pages.

Wrong or odd in this view:
- **The Clients rail button** (bug).
- **The menu is the team's menu with pieces removed.** It was not designed for a client. Words like "Calls", "Leaks", "Day check", "Pipeline", "Trybe", "Tests", "All" are internal jargon. A client's three real questions are: how are we doing, what did you do, what do you need from me.
- **Requests** (what the client must approve and what they asked for) is the most important page for a client and it is the fourth tab under Reports. Its crumb says "Clients / Requests".
- **Leaks** shows a client a priced list of "every place the brand is losing money". That is a strong page to hand a client with no framing. Worth a deliberate yes or no from Cole.
- **Brand > Research and Voice**, **Tests and angles**, **Meta Changes** and the **Calls** list expose the agency's working notes. The code comment says this is on purpose ("a client should have access to absolutely everything", 5377). Flagging it because it conflicts with "client view should be its own thing".
- **"Use the old Locus for now"** is offered to clients (5457 keeps `v4`).
- **The footer** tells everyone "Press How to use Locus in the left menu" (2395). It is not in the left menu. It is in the profile menu and under Tools > Guide.

From live data: 16 client logins exist across 9 brands. 4 have never signed in (Brad and Nick at Grunk, James at Dartee, Makenna at Yak). Only 5 were seen in the last 7 days (Lucky Golf Operations, Rob at Yak, Shreya at VetriPaws, Fela at Ice & Gold, Justin at Dartee). Note from the verifier: "Lucky Golf Operations" (admin@hq.luckygolf.com) is the Lucky HQ frame login, which never sees the Locus rail (see Missed, item 1), so only 4 people used the real client menu in the last 7 days. So the client view has a small real audience today, which is a good time to change it. 13 brands exist, 12 active; Harborline Supply is the inactive demo brand.

---

## 3. Problems

### 3.1 Label vs title vs crumb mismatches (from code)

| Page id | Rail tab says | Page title says | Crumb says | Fix direction |
|---|---|---|---|---|
| calc | Calculators | Scenarios | Tools / Calculators | One word |
| store | Store | Sales: Brand | Money / Store | One word |
| website | Site | Website | Money / Site | One word |
| email | Email (or Attentive) | Email and SMS: Brand | Money / Email | One word |
| profit | P&L | Profit | Money / P&L | One word |
| month | Month | November: Brand | Money / Month | Fine, but say "Month: November" |
| brief | Daily | Daily Brief: Brand | Reports / Daily | One word |
| reports | Weekly and monthly | Reports: Brand | Reports / Weekly and monthly | One word |
| channels | All | All channels | Ads / All | "All" alone means nothing |
| adupdates | Updates | Ad updates | Ads / Updates | One word |
| angles | Tests | Tests and angles: Brand | Ads / Tests | One word |
| tests | Needs a call | Test calls: Brand | Ads / Tests | "Calls" again |
| studio | Studio | TAB_TITLE "AI ads" | Make / Studio | Old name left in TAB_TITLE |
| amb | Briefs | Creator link (TAB_TITLE "Creators") | Ads / Trybe / Briefs | Three names |
| answers | Brand | Brand: Brand name | Make / Brand | Reads "Brand: Bonk Golf" twice over |
| warlive | Season | War Room | Calendar / Season / War Room | Tab and page differ |
| season vs warplan | Offers and dates / The plan | TAB_TITLE "The Plan" for both ids | differ | Two pages share one fallback title |
| health | Data health | Data Health | Settings / Data check | Three spellings |
| costs | Costs | Costs | Settings / Cost check | Two names |
| guide | Guide | How to use Locus | Tools / Guide | One word |
| mywork | My work | My work | "My work / Today" | "Today" is another rail item |
| requests (client) | Requests (under Reports) | Requests: Brand | "Clients / Requests" | Wrong parent for a client |
| socialresults | none | Social | "Social / Results" | Old v3 crumb |
| ccall | Client meeting | brand name | Clients / Client meeting | Button on Morning says "Client call" |
| production | Pipeline | Pipeline (rewritten from "Production") | Make / Pipeline | Module still says Production; Asana and Slack copy say Production |

Stale helper text, all from code:
- Rail tooltip for Make lists "Creators" (2327). There is no Creators tab in Make.
- Rail tooltip for Ads has no "Updates" (2325).
- Rail tooltip for Clients says "Client call" (2330); the tab says "Client meeting".
- The v4 tour calls Ads > Calls "Moves" and lists "Creators" under Make (4961, 4963).
- The Clients rail button has `data-t="tasks"` though the first tab is Meetings; the phone bar's has `data-t="production"` (2409). Harmless because `navGo` ignores `data-t`, but it shows how many renames this group has had (Work, then Clients; Calls, then Meetings; Production moved to Make).
- From code (account-health/worker/src/integrations.js:80, the text the Integrations card is served; corrected by the verifier, the first draft said "from live data"): the Integrations card for Google still says its data is used by "Store > Website and Search". Those pages are now Money > Site and Money > Search.

### 3.2 Pages with no purpose line (from code, `TAB_PURPOSE` 3648 to 3699)

Tabs a person actually clicks, with nothing written: **morning, month, adupdates, channels, website, search, library, inspo, production, warlive, warplan, calls, tasks, requests, ccall, guide**.
Switch pages with nothing written: **campaigns, adcreative, changes, mtoday**.
Redirect ids (do not need one): actions, monday, meetings, mbrowser.

And for the 50 that have one, the line is hidden (section 0, point 1). Some of the hidden lines are also out of date: `overview` says "Start here every morning" (the page is retired), `season` says "the briefs themselves stay in Asana", `tests` and `angles` open with "For the media buyer:" and "For the strategist:".

### 3.3 Pages reachable only by a link (from code)

| id | How you get there today | Problem |
|---|---|---|
| socialresults | Nothing links to it. URL `?open=socialresults` only. | A built page nobody can find. Add "Results" to SOCIAL_JOBS or remove it. |
| plan (Goals) | "Edit the plan" on Money > Month; "Set the goal" on Morning | The page every other page is measured against has no menu entry. Its crumb says "Money / Goals" but there is no Goals tab. |
| costs | Brand settings > Data and costs; "Open the cost check" when costs look wrong | Fine as a settings page, but the crumb name differs. |
| health | Agency or Brand settings | Same. |
| mtoday | A button on Meta Overview | The only intraday view. Hidden. |
| overview | Fallbacks only | Retired page still served. |
| war | URL only | Retired page still served. |
| today | Redirects to buyer | Old page (`DR('today')`) still in the renderer map. |

### 3.4 Bugs (from code; UNVERIFIED on a live screen unless said)

1. **Clients rail button visible for a client login.** Details in section 0 point 3. Fix: in `applyClientMode`, test `clientTabOk(t) && tabInView(group, t)` instead of `clientTabOk(t)` alone. One line. The phone bar uses the same loop, so it is fixed by the same change.
2. **Fallbacks land on the old Overview in v4** (5811, 5819, 5826). Fix: use `V4 ? 'morning' : 'overview'`.
3. **A client's Requests crumb reads "Clients / Requests"** (5293 overrides 3771). Fix: pick the crumb by `isClient()`.
4. **`socialresults` unreachable** (5320).
5. **"Use the old Locus for now" shown to clients** (5457), and the item still says "The old layout stays one more week" a month after 2026-10-21 (2360).
6. **The season name and show/hide setting does nothing in v4.** `seasonRail()` looks for `#railSeason`, which only exists in the removed v3 rail. Calendar > Season is always shown and always labelled "Season", whatever Cole named it in Agency settings > Clients. The setting is still offered. (5354, 3702.)
7. **Calculators is a brand-only page** (not in `VIEW_BOTH`, 5415), though it works with defaults when no brand is picked (the calc page says "All clients = no prefill"). So opening Calculators from search in Agency view throws you into a brand.
8. **`TAB_TITLE.season` and `TAB_TITLE.warplan` are both "The Plan"** (5476), so an error page or an empty state on either reads the same.
9. **Footer points to the wrong place** for How to use Locus (2395).
10. **`[data-go="command"]`** is still styled for clients in clients.js:45, but no `command` page exists in `SHOWABLE`. Left over from the command center. Harmless; remove.
11. **The three agency pages have no crumb** (economics, workload, scorecard are in no `TAB_CRUMB` block), so they are the only pages without a "where am I" line.
12. **Phone: the crumb is hidden** (phone.css:37) and the purpose is hidden (lx.css:37), so on a phone a page has a title and nothing else.

### 3.5 Structure problems (the reason the menu feels confusing)

- **Three ways to be "inside" a page, with no rule.** Rail group, then tab row, then a second switch row. Some second rows are real pages with their own id (Meta Campaigns), some are views of one page (Trybe's `trybe:review`), some are filters (Tests > Needs a call). A reader cannot tell which.
- **The rail is grouped by a mix of ideas.** Today is a time. My work is a person. Money is a topic. Ads is a channel. Make is a verb. Calendar is a tool. Reports is an output. Clients is an audience. Tools is a junk drawer. No single rule, so no word predicts what is behind it.
- **View decides content, silently.** `tabInView` has four special cases before the general rule (5419 to 5422). A page id can sit in two groups (`requests` in Reports and Clients) and show in exactly one per viewer.
- **Old and new live side by side.** v3 NAV, v3 rail, v3 tour, v3 crumbs are all still shipped and merged over at load. Every rename has to be made in up to seven places: NAV4, TAB_TITLE, TAB_CRUMB (four blocks), TAB_PURPOSE, the rail tooltip, the tour text, GUIDE. That is why they drift.
- **Module pages write their own head.** amb.js:363, meta.js:81, season.js:507 and 876, and studio.js:554 build a head by hand, so a central fix to `pageHead` does not reach them. (Corrected by the verifier: callscreen.js:1648 and calls.js:487 do use `pageHead` and only fall back to a hand-built head when it is missing.)
- **Too-long pages are outside my area**, but the nav gives them no help: there is no standard "sections inside a page" pattern. Each long page invented its own (Season has five in-page tabs, Trybe has seven views, Settings has a left list, Reports has a sticky jump row, Customers is one scroll). Recommendation: one shared in-page section bar, and the second-row switch becomes that bar everywhere.

### 3.6 Dead or half-built navigation code (from code)

| Thing | Line | State |
|---|---|---|
| `NAV` (v3) | 5252 | Built, then every key deleted when v4 is on (5312) |
| v3 rail markup | 2331 | Removed from the DOM at load |
| `ROLE_TABS`, `ROLE_HOME`, `applyRole`, `#roleSeg` handler | 3784 to 3792 | `#roleSeg` is not in the markup. Dead |
| `TAB_WHO`, `WHO_LABEL`, `whoChip` | 3774 to 3779 | `whoChip` returns ''. Nothing reads TAB_WHO. 21 of the 74 ids are missing from it (corrected by the verifier; was 24) |
| `SECTIONS` | 5482 | Empty object |
| `PARENT_OF` | 5486 to 5495 | Only used to keep Settings lit for health and costs. The Meta entries do nothing now |
| `META_RAIL` and the `if (false)` block | 5496, 5900 | Dead |
| `ACCOUNT_JOBS`, `CHANGE_JOBS` | 5326, 5328 | Defined, never used |
| `CLIENT_TABS`, `clientCan` | 5388, 5390 | "Kept for older callers"; one reference each |
| `seasonRail`, `SEASON.mode` | 5346 to 5374 | No effect in v4 |
| `#hdMake` | 2379, 5878 | Always hidden in v4 |
| Renderers kept only for old ids | 5959 | `actions`, `today`, `war`, `overview`, `mbrowser`, `brand` |
| "Use the old Locus" switch, `pf_v4` | 2476, 2360 | The one-week escape, still here after a month |

---

## 4. Data we have but the menu does not surface, and work still done outside Locus

Only what touches navigation. Other auditors cover each area in depth.

**In Locus but hard to find (from code):**
- **The live Meta account structure** (campaigns, ad sets, ads, status, budgets, with pause, budget, rename and copy from the row: v2.js 1497 to 1517). It is Ads > Meta > Campaigns, one brand only. This is the answer to "what is live in the ad account right now", and nothing in the menu says so.
- **What we changed** exists three times: Ads > Updates (the client-facing list), Ads > Meta > Changes (the Meta change log), and the Change Log behind Calls. No single "Changes" entry.
- **Intraday pace** (Meta > Today) is a button on Meta Overview only.
- **Goals** (the plan) has no menu entry.
- **Social Results** has no entry.
- **Team scorecard, workload and economics** exist and sit under Tools.
- **Requests waiting on the client** is counted (`RequestsTab.waiting`, clients.js:184) but no badge shows on the rail.

**Still done outside Locus (from code comments and Cole's own notes; UNVERIFIED against today's practice):**
- **Ads Manager**: creating a campaign or an ad set (Locus launches ads into existing ad sets only), start and end dates on ad sets, partnership ads, audience exclusions.
- **Klaviyo / Attentive**: building and sending. Locus reads campaigns and flows on Money > Email.
- **Shopify**: discounts, theme and page edits, collaborator requests.
- **Asana**: production cards mirror to Asana; briefs are written there for some brands.
- **Frame**: review links and file storage; team members are added by hand.
- **Slack**: client updates are posted in Slack; Locus drafts them.
- **Google Sheets**: none found in the nav code.

The menu has no place that says "these are the things Locus cannot do yet". A short "Not in Locus yet" list on the Guide page would stop people hunting.

---

## 5. Recommendations

Size: S = under a day, M = a few days, L = a week or more.

### 5.1 Fix now (bugs and quick wins)

| # | Do | Why | Size |
|---|---|---|---|
| 1 | **Show the purpose line under every title.** Delete `lx.css:37` and the nine `.replace(/<p class="ph-sub">.../)` strips. Keep it to one short sentence. | Every page says what it is for. This is Cole's direct complaint. | S |
| 2 | **Write the 20 missing purpose lines** and rewrite the stale ones. | Same. | S |
| 3 | **Hide the Clients group from client logins** (`clientTabOk && tabInView` in `applyClientMode`). | A client sees a "Clients" button that opens an old page. | S |
| 4 | **Send the three fallbacks to Morning** in v4. | The retired Overview keeps appearing. | S |
| 5 | **Fix the client's Requests crumb**, the footer text, the three stale rail tooltips and the tour wording. | Small lies add up to "confusing". | S |
| 6 | **Remove "Use the old Locus"** and everything behind `!V4`: old NAV, v3 rail, role filter, TAB_WHO, SECTIONS, META_RAIL, the `if (false)` block, unused JOBS lists, `today` / `war` / `overview` / `actions` renderers (keep the ids as redirects). | Roughly 150 lines of dead steering code, and every rename gets cheaper. | M |
| 7 | **One table for a page's name.** Replace NAV4 + TAB_TITLE + TAB_CRUMB + TAB_PURPOSE + rail tooltips with one `PAGES` list: `{id, group, label, purpose, view: agency / brand / both, client: yes / no, parent}`. Title, crumb, tooltip, search, tour and the truth table all read from it. | Stops label, title and crumb drifting apart. The base for the redesign. | M |
| 8 | **Make every module use `pageHead`** (amb.js, meta.js, season.js, studio.js, callscreen.js). | One head, one place to change it. | S |
| 9 | **Add Results to the Social switch**, or delete the page. | Unreachable page. | S |
| 10 | **Put Calculators in both views.** | It works without a brand; today it flips the view. | S |

### 5.2 Rename (words Cole flagged)

| Now | Becomes | Why | Size |
|---|---|---|---|
| Ads > Calls | **Ads > To do today** (or "Decisions") | "Calls" reads like a meeting, and Meetings is called `calls` in the code. | S |
| Ads > All | **Ads > Overview** | "All" says nothing. | S |
| Ads > Updates | **Ads > What we changed** | Says what it is. | S |
| Ads > Launch | **Ads > Ready to launch** | A verb alone reads like a button. | S |
| Ads > Tests | **Ads > Tests** with the filter named "Ready to judge" | Removes the third "call". | S |
| Ads > Meta > Campaigns | **Ads > Live now** (see 5.4) | Answers "what is live". | M |
| Money | **Results** or **Store** (holding Month, P&L, Customers, Sales, Website) | "Money" is vague; Email and Search do not belong. | S |
| Money > Store | **Sales** (the title already says Sales) | One name. | S |
| Money > Site | **Website** | One name. | S |
| Make | **Creative** | A verb as a noun; the team says creative. | S |
| Make > Pipeline | **Production** | The module, Asana, Slack and the team all say Production. | S |
| Make > Brand | **Brand notes** and move it (5.3) | Not a thing you make. | S |
| Clients (rail) | **Team** in Agency view; **Client** under a brand (Meetings, Tasks, Requests, Client meeting) | "Clients" under a picked client is odd. | S |
| Clients > Client meeting | **Run the call** | It is a screen you share, not a list. Matches the button. | S |
| Today > Day check | **Was yesterday off?** | The page answers that exact question. | S |
| Today > Leaks | **Money leaks** | Clearer for a client too. | S |
| Tools > Calculators | pick one of Calculators or Scenarios | Two names today. | S |
| Reports > Daily | **Daily brief**; Weekly and monthly -> **Reports** | Matches the titles. | S |

### 5.3 Move and merge

| Do | Why | Size |
|---|---|---|
| **Email (Klaviyo / Attentive) becomes its own rail item**, "Email and SMS". | It is a service line the agency runs, like Ads. WelLTV is built around exactly this. It is buried as tab 6 of Money. | S |
| **Search moves next to Website** (one "Website" page with a Search section), or under Ads > Google. | Two thin pages. | S |
| **Trybe and creator Briefs move to Creative** as "Creators". | All creative sources in one place; Ads keeps only paid media. | M |
| **Brand notes (answers, research, voice) move to Brand settings** or a "Brand" rail item at the bottom. | Reference material, read rarely. | S |
| **Goals gets a tab** in Results (Month, Goals, P&L...). | The page everything is measured against has no menu entry. | S |
| **Season comes out of Calendar** during the season: its own rail item, shown by the existing on / off / auto setting (wire `seasonOn()` to it). | Today the setting does nothing, and the War Room is two clicks down in the busiest month. | S |
| **Agency economics, Team workload, Team scorecard leave Tools** and form an "Agency" rail item that only exists in Agency view. | Agency pages should not sit with a calculator. | S |
| **Merge Updates, Meta Changes and the Change Log** into one "What changed" page with a filter (ours / everything / by platform). | Three change lists. | M |
| **My work leaves the brand rail** (Agency view only, or a top-bar button). | It is a person's list, not a brand's page. | S |

### 5.4 Build new

| Build | What it is | Why | Size |
|---|---|---|---|
| **Ads > Live now** | One page, every brand in Agency view and one brand under a brand: each account's live campaigns, ad sets and ad counts, today's budget, status, what starts or stops in the next 7 days. Reads the same live Meta source the Campaigns page uses. | Cole's direct ask: "what is live in the ad account right now". | M |
| **A separate client menu** | A client login gets its own short rail, not the team rail with holes: **Home** (how we are doing, what needs you), **Results** (month, sales, customers), **Ads** (what is running, what we changed), **Creative** (approve, library), **Calendar**, **Reports**, **Requests** (with a count badge), **Settings**. Same pages underneath; a different `PAGES` filter and client wording. | Agency and client views are mixed today. 16 logins, 5 active this week: cheap to change now. | M |
| **A visible view marker** | A coloured strip or a larger header that says "Agency view: all 12 brands" or the brand name with its logo. Rail items that only exist in one view never change meaning between views. | You cannot tell which view you are in, and the same word opens different pages. | S |
| **One in-page section bar** | The second-row switch becomes the standard way to split a long page (sticky, same look everywhere, deep-linkable as `?open=meta&sec=campaigns`). Season, Trybe, Settings, Reports and Customers adopt it. | Pages are too long, and each one split itself differently. | M |
| **Rail badges** | Counts on Ads (decisions waiting), Creative (cards to review), Requests (waiting on the client), Reports (drafts to send). | The menu tells you where work is, like WelLTV's task counts. | M |
| **"Not in Locus yet" list on the Guide** | The handful of jobs still done in Ads Manager, Klaviyo, Shopify, Asana, Frame. | Stops the hunt, and is the build backlog in plain sight. | S |

### 5.5 A proposed menu (for discussion, not built)

**Agency view (team):** Today · To do (my work) · Ads (To do today, Live now, Ready to launch, What changed) · Email and SMS · Creative (Production, Creators) · Calendar · Reports · Team (Meetings, Tasks, Requests) · Agency (Economics, Workload, Scorecard) · Tools · Agency settings.

**One brand (team):** Today · Results (Month, Goals, P&L, Customers, Sales, Website) · Ads (To do today, Live now, Ready to launch, Overview, Meta, Google, TikTok, Tests, What changed) · Email and SMS · Products · Creative (Production, Studio, Creators, Library, Inspiration, Social) · Calendar · Reports · Client (Meetings, Tasks, Requests, Run the call) · Tools · Brand settings (with Brand notes).

**Client login:** Home · Results · Ads · Creative · Calendar · Reports · Requests · Settings.

Every rail word is a noun, each means one thing in every view, and each page states its purpose in one line under the title.

---

## Appendix: key code references

- NAV4: index.html 5294 to 5311. Old NAV: 5252 to 5282. Swap: 5312.
- V4 flag: 2476. Rail markup: 2321 to 2350. Rail set removal and phone bar remap: 3235 to 3237.
- tabInView: 5418. AGENCY_ONLY 5414. VIEW_BOTH 5415. OWNER_TABS 5413. AGENCY_TABS 5386. clientTabOk 5391. applyView 5436. applyClientMode 5445.
- show(): 5792 to 5966. Renderer map: 5959. SHOWABLE: 5791. Deep link list: 2684.
- TAB_PURPOSE 3648. TAB_CRUMB 3753, 3765, 3766, 5286, 5291. TAB_TITLE 5476. TAB_WHO 3774. ROLE_TABS 3784.
- pageHead 3808. Purpose hidden: lx.css:37. Purpose in the menu: 3829, lx.css:50.
- V4_HOME 5323. NAV_OF 5338. navGo 5375. SECTIONS 5482. PARENT_OF 5486.
- Search list: askPages 6287. Phone More sheet: phone.js 80 to 100.
- Server-side client allowlist: account-health/worker/src/brandguard.js 207, refusal at 608 to 610.


---

## Verification

Second pass by a skeptic agent, 2026-11-23. Read-only. Every verdict is from code unless it says live data. Line numbers are `profit/index.html` unless a file is named. Nothing here was checked on a rendered screen or a real client sign-in, so anything about what a person sees stays UNVERIFIED on screen even when the code is clear.

### Bugs and view leaks

| # | Claim | Verdict | What the code says |
|---|---|---|---|
| 1 | `lx.css:37` hides the purpose line on every page | CONFIRMED | `[data-ui="v2"] main .ph > div > .ph-sub{display:none}` at lx.css:37. `data-ui="v2"` is on `<html>` (line 2). lx.css is loaded (2284). The CSS comment says it was done on purpose: "the lecture moved into the ... menu". |
| 2 | Nine call sites also strip the line | CONFIRMED | agency.js:18, brand.js:569, buyer.js:266 and 306, desk.js:22, supply.js:196, v2.js:1008, index.html 7197 and 7913. The `.ph-why` copy in the "..." menu survives (3829). |
| 3 | 50 purpose lines, 24 of 74 ids have none | CONFIRMED | Counted by script: SHOWABLE 74 ids, TAB_PURPOSE 50 keys, 24 missing. The list in 3.2 is exact. No other file adds to TAB_PURPOSE. |
| 4 | Clients rail button shows for a client login | CONFIRMED from code, UNVERIFIED on screen | `applyClientMode` (5453) keeps a group when any tab passes `clientTabOk`; `requests` passes. `applyView` (5441) hides a client's group only when `groupInView` is false; `tabInView('work','calls')` is true (5420). No CSS rule hides `#railWork4` for `body.is-client`. The same loop covers `#tabbar`, so the phone bar "Clients" shows too. |
| 5 | Clicking it lands on the old Overview | CONFIRMED from code | `navGo('work')` finds no OK tab and falls to `calls`; `show()` line 5826 sets `overview`, which is past the v4 remap at 5803, so `V2R('overview')` paints. The rail lights Today (NAV_OF maps overview to morning), not Clients. Fixed in place in point 3. |
| 6 | Three fallbacks open the retired Overview in v4 | CONFIRMED | 5811 (unknown id), 5819 (same page, view switched), 5826 (client blocked). All run after 5803. |
| 7 | The suggested one-line fix (`clientTabOk && tabInView`) | CONFIRMED it would work | For a client, `requests` is false in `work` and true in `reports`, so Clients hides and Reports stays. |
| 8 | A client's Requests crumb reads "Clients / Requests" | CONFIRMED | 3771 sets Reports / Requests, 5293 overwrites it with Clients / Requests for everyone. |
| 9 | `socialresults` is unreachable in v4 | CONFIRMED | Not in SOCIAL_JOBS (5320), not in NAV4, no `data-go`, not in search. Only the old v3 NAV (5275) and `?open=socialresults` reach it. It has a purpose line and a tour nobody sees. |
| 10 | "Use the old Locus for now" is shown to clients | CONFIRMED | 5457 keeps `data-me="v4"` for a client. Nothing else hides `#meV4`. The text still says "one more week" (2360). |
| 11 | The season name and show/hide setting does nothing in v4 | CONFIRMED | `seasonRail()` needs `#railSeason`, which is in the v3 rail only (2343) and removed at 3235. `NAV.season` does not exist in v4. Agency settings still shows "The season tab: shown in the menu as ..." (11914) and SET_SECS still says "The season tab is named here too" (3702). |
| 12 | Calculators is brand-only and flips the view | CONFIRMED | `calc` is not in VIEW_BOTH (5415), so its scope is `client`; show() line 5820 calls `setViewAct(lastClient())`. |
| 13 | economics, workload, scorecard have no crumb | CONFIRMED | None of the five TAB_CRUMB blocks has them. |
| 14 | Phone hides the crumb | CONFIRMED | phone.css:37 `.ph .ph-crumb{display:none}`. |
| 15 | Footer says "in the left menu" | CONFIRMED | Line 2395. The item is in the profile menu and Tools > Guide. |
| 16 | `[data-go="command"]` left over | CONFIRMED | clients.js:45. `command` is not in SHOWABLE. |
| 17 | TAB_TITLE has "The Plan" for both season and warplan | CONFIRMED | 5476. |
| 18 | Client gating is enforced on the server | CONFIRMED | CLIENT_RULES allowlist at brandguard.js:207, matched at 608, in both workers (two copies that must be kept in step by hand). |

### Dead code and "does not exist" claims

| Claim | Verdict | Note |
|---|---|---|
| Old NAV deleted at load when v4 is on | CONFIRMED | 5312. |
| v3 rail removed from the DOM | CONFIRMED | 3235. |
| `#roleSeg` not in the markup; role filter dead | CONFIRMED | Only referenced at 2557, 3791, 5455, 6944 and hq.js:41. No element. |
| TAB_WHO unused; "24 ids missing" | Unused CONFIRMED. Count WRONG | 21 of 74 ids are missing, not 24. Fixed in place. |
| SECTIONS empty, META_RAIL only inside `if (false)` | CONFIRMED | 5482, 5496, 5900. |
| ACCOUNT_JOBS, CHANGE_JOBS never used | CONFIRMED | Defined at 5326 and 5328, no other reference. |
| `#hdMake` always hidden in v4 | CONFIRMED | 5878: `hidden = V4 || ...`. |
| No all-brands "what is live" page | CONFIRMED | `campaigns` is not in VIEW_BOTH, so it is a one-brand page. Note: meta.js:1137 still has an "every brand" title for `mtoday`, a leftover from when it had an agency version; v4 can no longer reach it in Agency view. |
| No rail badge for requests waiting | CONFIRMED | `RequestsTab.waiting` is only used by the client's Morning line (clients.js:184). |
| Module pages write their own head: amb, meta, season, studio, callscreen | PARTLY WRONG | amb.js:363, meta.js:81, season.js:507 and 876, studio.js:554 do. callscreen.js:1648 and calls.js:487 call `pageHead` and only fall back by hand. Fixed in place. |
| Trybe switch is "Review, Queue, Live, Creators, Discord, Briefs, Rules" | WRONG | That is the shell's TRYBE_JOBS, drawn only on the Briefs page. Trybe's own page draws 10 views (trybe.js:24) and Lucky Golf gets 5 different ones (trybe.js:254). Fixed in place. |
| Integrations text "Store > Website and Search" is "from live data" | Label WRONG, fact CONFIRMED | It is a string in account-health integrations.js:80. Fixed in place. |

### Counts and the truth table

- SHOWABLE = 74, split 44 tabs + 16 switch-only + 6 redirects + 8 link-only: CONFIRMED by recount.
- The `?open=` allowlist (2684) holds the same 74 ids as SHOWABLE: CONFIRMED by script.
- Final crumbs after all five blocks (3753, 3765, 3766, 5286, 5291): spot-checked 20 rows, all match the table.
- Renderer map (5959): matches the Renderer column. One detail: `mbrowser` still has its own renderer (`metaSub('creative')`); it is never reached because of the redirect at 5798.
- VIEW_BOTH, AGENCY_ONLY, AGENCY_TABS, OWNER_TABS: the A, B, C columns follow from them correctly on every row rechecked (adupdates, calc, channels, launch, mywork, trybe, plan, health, costs, ccall, requests).

### Live data claims (checked today through the Locus read tools)

- 16 client logins across 9 brands: CONFIRMED (`/api/clients`).
- 4 never signed in (Brad, Nick, James, Makenna): CONFIRMED.
- 5 seen in the last 7 days: CONFIRMED (Lucky Golf Operations Nov 22, Rob at Yak Nov 23, Shreya Nov 23, Fela Nov 22, Justin Nov 20). But one of the five is the Lucky HQ frame login, which has no Locus menu. Real client-menu users this week: 4.
- 13 brands, 12 active, Harborline Supply inactive: CONFIRMED (`locus_brands`).
- `/api/clients` returns `"access":{}` and `"switches":[]`: the per-client access switches are gone on the server too (see Missed, item 6).

### Still UNVERIFIED

- Everything about what a signed-in client actually sees (Clients button, old Overview landing, "Use the old Locus"). The code path is clear; no client session was opened.
- The phone More sheet duplicate (Missed, item 4). Code only.
- "Still done outside Locus" (section 4): taken from comments and notes, not checked against what the team does today.

---

## Missed

Things in this area the first report did not list. From code unless marked.

### Views and surfaces

1. **A fourth view exists: Locus inside Lucky HQ** (hq.js, 108 lines). Lucky HQ opens Locus in a frame with `?hq=1`. In that frame the rail, tab row, picker, profile menu, phone bar and footer are all hidden, the login is a special Lucky-only client login (`/api/hq-signin`), and only seven pages open: Calendar, Calls, Launch, Meta Campaigns, Meta Ads, Meta Changes, Updates (hq.js:17). hq.js:76 patches `clientTabOk` so this client login **can** open Launch, which is otherwise team only. From live data: this login (`admin@hq.luckygolf.com`) was last seen Nov 22. Any menu redesign has to keep these seven page ids and the `locus:at` messages working, or Lucky HQ breaks.
2. **Four public pages sit outside the app shell** and are a fifth audience (no login): `r.html` (hand-built client report pages, `/api/client-page`), `review.html` (the ad review link, `/api/review`), `s.html` (a shared snapshot of a page or card, `/api/snapshot`), `share.html` (a shared calculator scenario). Plus the public "Your ads" link (`/api/your-ads-link`, called at 4751) and the store-view link (2871). None of them appear in the truth table. Agency settings > Shared links lists the snapshot links only; **nothing in Locus lists the hand-built client pages** (`/api/client-pages` has no caller in `profit/index.html` or any `profit/*.js`).
3. **"Clients" means two things in the menu itself.** The rail item "Clients" is Meetings, Tasks, Requests. The profile menu item "Clients" (2356) opens Agency settings > Clients, the list of brands. Add it to the "Calls means three things" problem.
4. **Phone More sheet repeats Today and Money** (UNVERIFIED on a phone). phone.js:20 still lists the v3 groups (`home`, `store`) as "already on the bar". The bar was remapped to `today` and `money` (3236), so the sheet no longer filters them out.
5. **The top bar has more navigation than the report lists:** the nudge badge (nudge.js, a count that opens a stack of ad calls with Do and Not now), the "Chats" button (past Ask Locus chats per brand), and the "today so far" chip (`#hdToday`). The nudge stack is a second door to the same rows as Ads > Calls.
6. **Brand settings > Client access promises switches that no longer exist.** Its line says "They see everything about this brand, read-only; turn something off here" (3731). `clientCan()` always returns true (5390, "the four access switches are gone") and the server returns `switches: []` (live data). expenses.js still talks about "a client login with P&L on". So there is no way today to hide P&L, Leaks or Research from one client. This matters for the "separate client menu" recommendation: per-client visibility has to be rebuilt, it cannot just be switched back on.
7. **Search (Ctrl K) is a weaker map than the report says.**
   - It lists NAV tabs and the Meta switches only (6287). It cannot jump to Goals, Costs, Data health, Meta Today, Studio > Words, Brand > Research or Voice, Season > The plan or Offers and dates, Tests > Needs a call, any Google switch page, or any Trybe view.
   - It never checks `tabInView`, so **Requests shows twice** ("Requests · Reports" and "Requests · Clients") for the team and for a client, and a client is offered the "Clients" one.
   - In Agency view it offers every one-brand page; picking one silently switches to the last brand.
   - It offers Stock, Buying, Drops and Social to the team for brands that do not have them.
8. **A client can press "Edit the plan".** The Month page marks the button `data-client-ok` (v4.js:227 and 253) although the comment one line above says editing the plan is the team's. Whether the save is refused is the server's call (UNVERIFIED). For the nav: the only door to Goals is a button a client also gets.
9. **The tour says "Eight places"** (4958) and names Today, Money, Ads, Products, Make, Calendar, Reports, Clients. The rail has nine: My work is missing from the tour.

### In-page sub tabs the table does not list (each page invented its own)

| Page | Sub tabs inside the page | Where |
|---|---|---|
| Trybe (team) | Review, Queue, Live, Creators, Follow up, Recuts, Creator sets, Discord, Briefs, Rules | trybe.js:24 |
| Trybe (Lucky Golf) | Review, This week, Creators, Creator sets, Discord | trybe.js:254 |
| Trybe (client) | Live, Creators, Briefs | trybe.js:24 |
| Season > Offers and dates (all brands) | The offers, This week, Week by week | season.js:569 |
| Season > Offers and dates (one brand) | Offers, To-do, Call sheet | season.js:707 |
| War Room / The plan | a second "War Room / The Plan" switch inside the page, on top of the shell's SEASON_JOBS switch | desk.js:392, 1110, 1291 |
| Tasks | List, Board, Calendar | tasks.js:670 |
| Pipeline (phone) | a column switch, Ideas first | production.js:496 |
| Meta > Today | Today and "Last 7 days against the last 30" (averages) are two pages behind one id `mtoday` | meta.js:920, 1137, 1453 |
| Guide | "How we work" (sop.js) is a whole printable page inside the Guide | 6533 |

So the War Room has the same switch twice (shell row and page row), and "Calendar" is also a view inside Tasks.

### Stale menu names outside index.html (the first report only checked the shell)

These still tell people, and the AI, to go to places that no longer exist:

- **sop.js (shown in the Guide):** "Work > Meetings > Run a call", "pick the brand > Work > Client call" (lines 32, 40, 50, 117). The rail item is Clients.
- **profit worker hub.js:450 and 703 (text inside Ads > Calls rows):** "Set the goal in Home > Goals". There is no Home and no Goals tab.
- **account-health alerts.js:208:** "Set it on Home > Goals".
- **account-health integrations.js:80, 158, 168:** "Store > Website and Search", "Store > Website > Behaviour", "Store > Customers". Now Money.
- **requests.js:268:** "Creative > AI ads". Now Make > Studio.
- **account-health newclient.js:176, 184, 614 (Asana tasks and Slack posts for a new client):** "Locus > Brand > Research", "Brand > Client answers". Now Make > Brand.
- **account-health strategist.js:291 (the Ask Locus system prompt):** describes the old two views with "Home (the command center, Day check, Goals, Requests ...)". So Ask Locus gives directions from the v3 menu. Line 302 lists retired names but not the v4 ones.
- **account-health smoke.js:68 to 103:** the smoke test labels every route by its v3 place ("Home > Overview", "Store > Sales", "Creative > AI ads").
- **brand.js:2070, 2106:** "Locus > Brand > Voice > Copy desk".

A single PAGES table (recommendation 7) should be readable by the workers too, or these strings will drift again after the redesign.

### Worker routes with no caller in the Locus front end

Checked by grep over `profit/index.html` and every `profit/*.js`. UNVERIFIED whether a cron, Slack, the MCP server or another app calls them.

| Route | Worker | Note |
|---|---|---|
| `/api/client-page`, `/api/client-pages`, `/api/client-page/revoke` | profit (worker.js:2862) | Only r.html reads one page. No screen lists, makes or revokes them. |
| `/api/goal-suggest` | account-health (10635), also listed in profit worker.js:41 | No caller. Break-even goal suggestions exist but no page asks for them. |
| `/api/insights` | account-health (10462) | No caller. |
| `/api/cohorts` | profit (2624) | No caller. |
| `/api/onboard-help` | account-health (8491) | No caller in Locus (likely the onboarding form app). |
| `/api/blocks/setup` | account-health (8446) | No caller. |

The Locus route index holds 663 routes over about 150 prefixes (live data, `locus_routes`). Not all were checked; the six above are the ones tested that came back empty.

### Small additions to the truth table

- **Season pages lose their own sub line too.** season.js:507 puts its sub text in `.ph > div > .ph-sub`, the exact selector lx.css:37 hides. So the Season head's own explanation is also invisible, not only TAB_PURPOSE lines.
- **Page actions are hidden for clients by default.** lx.css:495 hides every button in `.ph-acts` and `#hdActions` for `body.is-client` unless it carries `data-client-ok`. This is the real client gate for page-level buttons and should be in the redesign's rules.
- **`body.is-client [hidden]{display:none !important}`** (clients.js:40) is what makes the rail hiding stick for clients.
- **`plan` in Agency view:** it is in VIEW_BOTH, but its only doors are buttons on one brand's Month and Morning, so the agency version has no door at all except a URL.
- **The Golf Sock** is `active: true` in Locus (live data) and has no Slack channels. If it is paused, it still shows in the picker and on every agency board.
