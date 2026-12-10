# Locus audit: Money (Month, P&L, Customers, Store, Site, Costs, Data health)

Date: 2026-11-23. Read-only. Nothing in the repo was changed.
Paths are relative to the repo root. `index.html` means `profit/index.html`.
Each finding says "from code" or "from live data". Things I could not check are marked UNVERIFIED.

Short answer:
- Money has 7 tabs in the rail (Month, P&L, Customers, Store, Site, Email, Search). Tab names and page titles do not match on 4 of them.
- In Agency view, Money is only one page (Month). Five all-brand boards exist in code and can never be opened.
- Customers is one long scroll of 7 blocks. It should be 4 sub tabs. The sub tab switch already exists in the app (the "jobs" row).
- There are 9 funnel visuals built 6 different ways. Recommend one component, used in 5 places.
- A client login can edit the month plan, tick "Agreed with the client", and change the margin. CORRECTED by the verifier: this is a written decision, not an accident (the "brand edition", 2026-10-10, `index.html:5376-5384`: "a client should have access to absolutely everything"). What is inconsistent is the half-hiding (top bar Save hidden, in-page Save shown). It still needs Cole's yes or no.

---

## 1) Inventory

### 1.1 The rail group

| Tab label (rail) | Tab id | Page title on screen | Crumb | Renderer |
|---|---|---|---|---|
| Month | `month` | "November: Brand" | Money / Month | `profit/v4.js:217` `month()` |
| (no tab, opened from Month) | `plan` | "Plan: Brand" | Money / Goals | `index.html:10817` `renderPlan` |
| P&L | `profit` | "Profit: Brand" | Money / P&L | `index.html:8222` `renderProfit` |
| Customers | `customers` | "Customers: Brand" | Money / Customers | `index.html:11794` `renderCustomers` |
| Store | `store` | "Sales: Brand" | Money / Store | `profit/v2.js:2442` `store()` |
| Site | `website` | "Website: Brand" | Money / Site | `profit/v2.js:3300` `website()` |
| Email | `email` | (other audit area) | Money / Email | `profit/v2.js:2914` |
| Search | `search` | (other audit area) | Money / Search | `profit/v2.js:3345` |
| (no tab, Settings only) | `costs` | "Costs: Brand" | Settings | `index.html:8636` `renderCosts` |
| (no tab, Settings only) | `health` | "Data Health" | Settings | `index.html:8409` `renderHealth` |

Nav definition: `index.html:5300` (NAV4.money). Purpose lines: `index.html:3676-3698` (TAB_PURPOSE). Crumbs: `index.html:3767` and `5293`.
Site shows only when GA4 is linked, Search only when Search Console is linked (`index.html:5873`, from code).

### 1.2 Month (one brand), `profit/v4.js:217-292`

Data: `/api/client` (month to date), `/api/forecast`, `/api/customers?days=90&journey=0`, `/api/hub/paid?platform=all`. All Triple Whale based.
For: owner, buyer, client. Always this calendar month.

| Card | What it shows | What you can do |
|---|---|---|
| Where the month lands (ring) | Forecast against the goal. Three rows: Spending the budget, At today's pace, To hit it (per day) | "Edit the plan" opens Plan |
| Weeks against target | One bar per week against target, plus Revenue, Ad spend, MER, aMER | Read only |
| Is a customer worth what we pay? | Dollars back per $1 in 90 days, scale with $1 / $1.50 / $3 marks, CAC, first order, left after costs, repeat share | "See every customer month" opens Customers |
| Where the money went | Waterfall, month to date (Revenue, Product, Shipping, Handling, Fees, Gross profit, Ad spend, Kept) | If cost data failed: "Open the cost check" |
| Who paid, and through what | New against returning bar, then first orders by channel | Read only |
| Header buttons | "Edit the plan", "Customers" | Both shown to clients too (`data-client-ok`, `v4.js:227`) |

### 1.3 Month (Agency view), `profit/v4.js:364-386`

One row per brand: Of plan (ring), Banked, Where it lands, Spend, MER. A total line on top ("Banked X of Y planned by now"). Worst first. A row opens that brand's Month. "no plan" opens that brand's Plan.
Data: account snapshot (Triple Whale). For: owner.

### 1.4 Plan ("Goals"), `index.html:10817-11574`

Data: `/api/plan`, `/api/quarter`, `/api/rhythm`, `/api/brand/rules`, `/api/customers`. For: owner with the client.
Reached from: Month "Edit the plan", Agency Month "no plan", `?open=plan`. It has no tab of its own. It lights up the Month tab (`V4_HOME`, `index.html:5323`).

| Block | What it shows | What you can do |
|---|---|---|
| Month chips | Last months, this month, next month, with a status pill | Switch month |
| Lead sentence | Plan in one line and a verdict (Achievable / A stretch / Unrealistic) | |
| Retro card (past months) | Plan against actual, beat or missed (`retroCard`, `index.html:10749`) | |
| Stale basis warning | When the basis month is old (`index.html:10977`) | |
| Main plan card | Quick fill chips (Hold flat, +10/20/30%), three linked fields (Revenue, Ad spend, MER) with "make this the result", verdict | Save plan, Client link |
| Catch-up card | What the rest of the month needs (`index.html:11005`) | |
| What this plan leaves the business | Expected contribution margin, structure | |
| Agreed with the client | Toggle and date | Toggle agreed (`/api/plan-agree`) |
| Quarter so far | Three months, plan against actual, tiles (`index.html:11449`) | |
| Assumptions | Returning per day, aMER, margin, each with "Use measured" reset (`index.html:11116`) | Override assumptions |
| The last six months | Folded table | |
| How the week usually runs | Folded weekday rhythm (`rhythmCard`, `index.html:8168`) | |
| Goals and break-even | Goal, break-even, real last 90 days (`addGoalTargets`, `index.html:6063`) | "Change the goals" jumps to Brand settings |
| Client link modal | Read-only plan share page (`/api/plan-share`, `renderPlanShare` `index.html:2767`) | Copy link |

Agency version: `renderPlanAll` (`index.html:11576`). Table of brands by this month and next month, "no plan" pills, a warning when next month starts in 10 days or less. Reachable (plan is in VIEW_BOTH).

### 1.5 P&L, `index.html:8222-8388`

Data: `/api/client` for the picked period, `/api/forecast`. For: owner, client.

| Block | What it shows | What you can do |
|---|---|---|
| One sentence | "Brand kept $X after every cost ... The month is N% behind plan" | |
| Notices | Shipping has no cost; profit suppressed | Open Costs |
| 8 tiles | Revenue, Ad spend, MER, aMER, Orders (with AOV), Contribution margin, Net profit, Cost data | Each tile opens a drill panel; Cost data opens Costs |
| Where the money went | Full waterfall: Net sales, Shipping charged, Revenue, tax note, Product, Fulfilment, Handling, Fees, Gross profit, Ad spend, Contribution margin, Custom expenses, Net profit | "Add them" opens the expenses modal |
| Chart | Revenue against ad spend by day. On a single day: hour by hour | "Open Meta, Today" link |
| Forecast card | Where the month lands (`forecastCard`, `index.html:8138`) | |
| Who the money came from | New against returning bar, Klaviyo share | Link to Customers |
| Header | Cost chip, "Costs" button, "Client link" | Opens the expenses modal; makes a share link (`/api/profit-share`, share page `renderPerfShare` `index.html:2902`) |
| Expenses modal | "Where each cost comes from" and "Custom expenses" (add, edit, monthly / one-time / % / per order, counts as ad spend) `profit/expenses.js:178-220` | Add, edit, delete expenses |

### 1.6 Customers, `index.html:11638-11870`

Data: `/api/customers` (Triple Whale order journeys, 400 days) and the post-purchase survey card. For: owner, strategist, client.

| # | Block | What it shows |
|---|---|---|
| 1 | Verdict card | "Is a customer worth more than they cost to get?" Yes / No, a paragraph, a gauge with 1.5x and 3x |
| 2 | Thin data notice | When there are few new customers |
| 3 | 4 tiles | Cost to get a new customer, Their first order, Left after costs on that order, Order again |
| 4 | Folded 2 tiles | Spent in first 90 days, Spent in first year |
| 5 | What a customer spends over time | LTV curve against CAC and 3x CAC, with a folded table |
| 6 | New customers by the month they first bought | Cohort table: customers, CAC, 90 day spend, year spend, back per $1, ordered again |
| 7 | Do repeat orders need ads? | Last click source of first orders against repeat orders |
| 8 | What new customers buy first, and next | First product, repeat rate, next product |
| 9 | Survey card | Post-purchase survey against Triple Whale (`profit/survey.js`), with a Connect button |
| 10 | Footnote | Where the numbers come from |

Nothing to do on this page except read (and connect a survey).

### 1.7 Store ("Sales"), `profit/v2.js:2442-2485`

Data: `/api/hub/store` (Shopify sales through Triple Whale; sessions and carts derived from Triple Whale pixel cost per session). For: owner, buyer, client.

| Block | What it shows |
|---|---|
| 8 tiles | Revenue, Orders, Average order, Discounts, First orders, Returning revenue, Returns, Conversion rate |
| From gross sales to revenue | Bridge: Gross, Discounts, Returns, Shipping charged, Revenue. Hidden when gross looks like wholesale |
| New against returning | Split bar, then a small 3 step funnel (Sessions, Carts, Orders) |
| Revenue by day | Line with the compare period |
| What goes in the cart | Product table by orders. Says exact units "arrive with the Shopify app" |
| Amazon / TikTok Shop | Sales, orders, fees, refunds when present |

Read only. No drill into orders from this page.

### 1.8 Site ("Website"), `profit/v2.js:3300-3344`

Data: GA4 through account-health `/api/google/website` and `/website-drill`; Microsoft Clarity through `/api/clarity`. For: strategist, web dev, client.

| Block | What it shows | What you can do |
|---|---|---|
| Lead sentence | Sessions, engaged, bought, weakest big landing page | |
| 4 tiles | Sessions, Engaged sessions, Conversion rate, Revenue GA4 sees | Each opens a metric drill (`webMetric`, `v2.js:3210`) |
| From visit to purchase | `webFunnel` (`v2.js:3140`): Sessions, Added to cart, Started checkout, Purchased. Log bars, "Biggest drop" chip | |
| Sessions by day | Line | |
| Where visitors come from | Sortable channel table | Row opens a drill with that slice's own funnel (`webDrill`, `v2.js:3183`) |
| Landing pages | Sortable table, red under site average | Row drill |
| Who visits | Device and new against returning | Row drill |
| Behaviour: where people get stuck | Clarity card (`clarityCard`, `v2.js:3249`): rage clicks, dead clicks, quick backs, scroll depth, per page table | Connect Clarity (token form), Heatmap link, Open recordings (both leave Locus) |
| Source and medium | Raw UTM table | Row drill |
| Leak cards | Mounted on the page head (`mountLeaks('website')`) | |
| Not linked state | "Connect Google Analytics" steps, plus the Clarity card | Open Integrations |

### 1.9 Costs, `index.html:8636-8746`

Reached from Brand settings > Data and costs, the P&L Cost data tile, and notices. Fixed 60 day window.
Data: `/api/costs`. For: owner.

Blocks: status pills, verdict notice, 4 tiles (Trailing margin, Daily range, Days cost beat revenue, Days checked), Daily margin chart, Fulfilment section (`fulfilSection`, `index.html:6659`), Flat margin override (Save, Clear, Use suggested), flagged days table.
Do: set or clear the flat margin (`PUT /api/margin`).

### 1.10 Data health, `index.html:8409-8634`

Reached from Settings > Data and jobs and the Daily Brief. Always every brand, 14 days.
Data: `/api/data-health`. For: owner.

Blocks: one sentence verdict, one card per brand (Agrees / Check / Broken), a per-day table (Triple Whale said, Meta's own figure, Spend we used).
Do: Re-sync this brand, Re-sync all, Rebuild flagged drafts, Rebuild one day.

---

## 2) Per view

### 2.1 Agency view (S.act = all)

From code: `tabScope` (`index.html:5417`) and `VIEW_BOTH` (`index.html:5415`). Only `month`, `plan` and `health` have an agency version that can open.

- Money shows ONE tab: Month (the brand board). Because one tab is left, no tab row draws (`row1 = tabsHere.length > 1`, `index.html:5876`).
- P&L, Customers, Store, Email, Costs: opening any of them from Agency view silently switches the picker to the last brand (`show()`, `index.html:5822-5826`).
- So these all-brand screens are built and unreachable (dead code in v4):
  - `renderProfitAll` (`index.html:8041`): brands ranked by what each kept.
  - `renderCustomersAll` (`index.html:11749`): LTV:CAC, CAC, first order, repeat rate, brand by brand.
  - Store all-brand board (`v2.js:2449-2456`): revenue, orders, AOV, first orders, email share per store.
  - `emailBoard` (`v2.js:2878`): every brand's Klaviyo on one screen.
  - Costs all-brand table (`index.html:8637-8663`): cost trust per brand.
- Site has an explicit "Pick a brand" card (`v2.js:3303`). It can never show either, same reason.

### 2.2 One brand (team)

Sees Month, P&L, Customers, Store, Site (if GA4), Email, Search (if GSC). Plan, Costs and Data health are reached by buttons only.
`ROLE_TABS` (`index.html:3784`): the buyer role list has no Month, P&L or Customers. The strategist list has none of them either. `TAB_WHO` marks profit, customers, plan, costs, health as owner pages (`index.html:3776`). CORRECTED by the verifier: the role switch is gone. `applyRole()` only clears old classes (`index.html:3789`), the comment says "one menu for everyone" (2026-10-08), `whoChip` returns nothing, and there is no `id="roleSeg"` element in the page. ROLE_TABS and TAB_WHO hide nothing. They are dead data.

### 2.3 Client login

From code: a client opens every page not in AGENCY_TABS (`index.html:5386-5399`). So a client sees all of Money, plus Plan, Costs and Data health if they follow a link.

Shown in the wrong view, or risky for a client:
1. Plan is fully editable for a client. The top bar Save is hidden (`index.html:11272`), but the in-page "Save plan" and "Client link" buttons and the "Agreed with the client" toggle still draw (`index.html:11294-11311`). The server allows it: `PUT /api/plan`, `POST /api/plan-agree`, `POST /api/plan-share` are in CLIENT_RULES (`profit/worker/src/brandguard.js:239-242`). The v4 comment says "editing the plan is the team's" (`v4.js:225`), yet "Edit the plan" carries `data-client-ok`. A client can agree their own plan.
2. Costs: a client can save a flat margin override (`PUT /api/margin` allowed, `brandguard.js:227`). That changes profit in the Daily Brief and both reports.
3. Custom expenses: `PUT /api/expenses` allowed (`brandguard.js:229`). The P&L "Costs" button is hidden for clients, but the "Add them" link inside the waterfall is not gated (`index.html:8330`).
4. Data health: a client would see Re-sync and Rebuild buttons (`POST /api/tw-sync` allowed up to 70 days, `brandguard.js:232`). The page copy talks about "every brand" and "nothing has gone to a client". Team wording on a client screen.
5. P&L copy says "Profit figures are suppressed for this client" and the footnote mentions "our own retainer" (`index.html:8358`, `8332`). Team voice.
6. Costs and Customers-all tables use the column header "Client" (`index.html:8646`, `11756`). Cole's rule is "brand".
7. Site: the Clarity connect form (API token field) shows to a client (`v2.js:3255`). Probably fine, but it reads like a setup task.
8. Agency-only things that correctly stay hidden: economics, workload, scorecard.

UNVERIFIED: I did not sign in as a client. All of 2.3 is from code and from the brandguard rule list.

---

## 3) Problems

### 3.1 Confusing labels

| Where | Problem | From |
|---|---|---|
| Store tab | Tab says "Store", page says "Sales". Old nav had a group called Store with a tab called Sales (`index.html:5265`). Two names for one page | code |
| Site tab | Tab says "Site", page says "Website", settings say "Store > Website" (`v2.js:3125`, integrations note "Store > Website and Search") | code + live (integrations text) |
| P&L tab | Tab says "P&L", page says "Profit", tour says "The Profit page" (`index.html:3876`) | code |
| Month and Plan | Tab "Month". Edit page titled "Plan", crumb "Goals", button "Edit the plan", empty state "Set the goals", purpose line "Set the month's revenue number". Three words for one thing | code |
| Goals | "Goals" also means the ad goals in Brand settings > Goals and ad rules. The Plan page then shows a "Goals and break-even" card for those. Two different "goals" on one page | code |
| "Money" | Holds Email and Search, which are channels, not money. PAGE_HELP explains it as "what the store earns without ad spend" (`index.html:5316`). Nobody will guess that | code |
| aMER, MER, CM | P&L tiles use the short forms with the meaning hidden in a hover. A client will not know aMER | code |
| "Kept" / "Banked" / "Contribution margin" / "Left after every cost" | Four words for the same number across Month, Agency Month and P&L | code |
| "Back per $1" / "payback" / "LTV:CAC" | Month says "$1.02 back in 90 days" (first order gross profit over CAC). Customers says "2.1x over their first 90 days" (spend over CAC). Two different ratios, both called "back per dollar", both with 1.5x and 3x lines | code + live (Dartee payback 1.02) |

### 3.2 Missing or wrong purpose line

- CORRECTED by the verifier: NO page in Locus shows a purpose line under its title. `lx.css:37` hides `.ph-sub` on every page (`[data-ui="v2"] main .ph > div > .ph-sub{display:none}`, and `<html data-ui="v2">` is fixed). The v2 shell also strips it (`v2.js:1008`, `index.html:7913` for LX.head). The purpose line lives only inside the "..." menu at the top right of each page (`ph-why`, `index.html:3829`). So this is an app-wide choice from the 2026-10-20 kit, not a Money problem. From code.
- Month, Site (`website`) and Search have no TAB_PURPOSE entry at all (keys checked at `index.html:3648-3700`). On those three the "..." menu holds only Tour, Metrics and Help. The fallback is an empty string (`pageHead`, `index.html:3809`). From code.
- Plan's purpose line still says "Every other tab measures against what you save here". Fine, but the page never says it is the edit screen of Month.
- Costs and Data health purpose lines are good.

### 3.3 Duplicates

| Thing | Appears on |
|---|---|
| "Where the money went" waterfall | Month (month to date, `LxKit.waterfall`) and P&L (period, hand-built `pnl-fall`). Two different drawings of the same idea |
| "Where the month lands" | Month ring, P&L forecast card, Plan catch-up card, Agency Month column |
| New against returning bar | Month, P&L, Store. Three copies |
| "Is a customer worth it" | Month card and Customers verdict (with different math, see 3.1) |
| Conversion rate | Store (orders over Triple Whale sessions) and Site (GA4 purchases over GA4 sessions). Two different rates, both labelled "Conversion rate" |
| Site funnel | Morning, Store, Site, call screen (see section 6) |
| Goals and break-even | Plan card and Brand settings |
| Weekday rhythm | Plan (folded) and the dead `renderProfitAll` |

### 3.4 Pages that are too long, and how to split them

The app already has a second-row switch under a tab (the "jobs" row: META_JOBS, SOCIAL_JOBS, BRAND_JOBS, `index.html:5319-5330`, drawn at `5882-5889`). Use that. No new pattern needed.

**Customers (10 blocks, the one Cole named). Split into 4 sub tabs:**

| Sub tab | Holds | Why |
|---|---|---|
| Worth it | Verdict card, gauge, the 6 tiles (stop folding two of them), thin-data notice | The answer. Fits one screen |
| Over time | LTV curve, "numbers behind the curve" table | How value arrives |
| By month | Cohort table (and add the monthly series the API already returns, see 4.1) | "Which month's customers were worth the most" |
| What they buy | First product then next product, "Do repeat orders need ads?", survey card | Feeds flows and offers |

Footnote goes into each card's "..." menu.

**Plan (14 blocks). Split into 3 sub tabs under Month:**

| Sub tab | Holds |
|---|---|
| This month (the Month page as is) | Ring, weeks, waterfall, who paid |
| Plan | Month chips, the 3 fields, verdict, save, agreed toggle, catch-up, what it leaves |
| History | Quarter so far, last six months, retro of past months, weekday rhythm, assumptions |

Move "Goals and break-even" off Plan. It already lives in Brand settings and it is the reason "goals" means two things.

**Site (9 blocks plus leak cards). Split into 4 sub tabs:**

| Sub tab | Holds |
|---|---|
| Funnel | Lead sentence, 4 tiles, the funnel, sessions by day |
| Traffic | Where visitors come from, Source and medium, Who visits |
| Pages | Landing pages table, leak cards for landing pages |
| Behaviour | Clarity card |

**P&L (8 tiles plus 4 cards).** Borderline. Keep one page, but remove the forecast card (Month owns it) and the "Who the money came from" card (Store and Month own it). That brings it to tiles, waterfall, chart.

**Store.** OK length. Move the small Sessions / Carts / Orders funnel out of the "New against returning" card. It is hidden inside an unrelated card (`v2.js:2479`).

**Costs.** One page is fine. It is a settings page.

**Data health.** Fine.

### 3.5 Dead or half-built

| Item | State | From |
|---|---|---|
| Five all-brand boards (P&L, Customers, Store, Email, Costs) | Built, unreachable in v4 | code (section 2.1) |
| Site "Pick a brand" card | Unreachable | code |
| Store "What goes in the cart" | Says exact units "arrive with the Shopify app". Shopify app shows state "off" for Bonk, Dartee, Dental Fresh | code + live (`/api/integrations`) |
| Clarity heatmap and recordings links | Lucky and VetriPaws both have `project: null`. Every Heatmap link opens the generic Clarity projects page, not the page's heatmap | live (`/api/clarity`) |
| Clarity linked on few brands | Linked on Lucky Golf and VetriPaws. "off" on Bonk, Dartee, Dental Fresh. Other brands UNVERIFIED | live |
| Search Console | Off on Bonk and Dental Fresh, on for Dartee. Google sees 8 sites | live |
| Survey card on Customers | Survey "off" on Bonk, Dartee, Dental Fresh. The card is a connect prompt on most brands | live |
| `/api/customers` `series` (monthly CAC, payback, first order margin) | Returned, never drawn | code + live |
| Old nav `NAV` (Home / Store / Email groups, `index.html:5261-5266`) and `!V4` branches | Still shipped. v4 is the default (`index.html:2476`) | code |
| ROLE_TABS | Lists `overview`, `season`, `brand`, `copy`, `amb`: ids that v4 reroutes. No Month | code |

### 3.6 Bugs and wrong numbers

1. **Clarity table repeats the same page many times.** `pagePath` only strips the host (`v2.js:3180`). Clarity returns one row per full URL with its query string. Live: VetriPaws has about 60 rows, and roughly 25 of them are `/pages/black-friday?...fbclid=...`, one session each. The real page totals never add up, and the "worst page" pick needs 20 sessions per row so it finds nothing. GA4 tables fold query strings; Clarity does not. From code + live data.
2. **Clarity counts bots, and Locus hides that.** Live: Lucky on Nov 11 had 7,463 sessions of which 5,905 were bots; VetriPaws Nov 22 had 39 sessions and 60 bots. The `bots` field is returned and never shown or removed. Rates on the card are diluted. From live data.
3. **Clarity rows with no behaviour data.** Live: Lucky's top page (`/products/lucky-golf-lgw02-gold`, 220 sessions) has no rage, dead, quick back or scroll fields. The table shows dashes for the biggest page. From live data. Cause UNVERIFIED (Clarity returns the metric sets separately and the merge key may differ).
4. ~~The period picker does nothing on Month.~~ WRONG, removed by the verifier. The picker only draws on tabs in `RANGE_TABS` (`index.html:5246`, `5585`). `month` is not in that set, so the picker is hidden on Month. `PB_FIXED` is no longer drawn at all (`index.html:5589-5596` hides the bar for every fixed-window page). The only gap: Month does not say "this calendar month" anywhere except its title.
5. **A month with no plan silently reuses an old one.** Live (re-checked 2026-11-23): Grunk November has `planned: false`, `plan: null`, yet goals show revenue $24,538 and spend $8,179. CORRECTED: that is the last saved plan carried forward on purpose (`inheritedGoals`, `profit/worker/src/worker.js:404`), not "September's actuals". The revenue equals September's actual because an earlier plan was a "Hold flat" fill; the spend is revenue at 3.0x, not September's spend ($10,558). Real spend is $21,030 on $24,624 revenue, MER 1.17. Month, P&L and the Daily Brief all measure against that stale goal. `renderPlanAll` warns about this, but it only shows on the Agency Plan page, which has no tab. From live data + code (`index.html:11612`).
6. **Grunk margin is 0.83.** Live: every Grunk month shows margin 0.83, so P&L says contribution margin is minus $592 for November. Cole's notes say the real break-even MER is about 2.05. The P&L and Month waterfalls for Grunk are wrong until the margin and fixed costs are set. From live data.
7. **Two conversion rates.** Store uses Triple Whale derived sessions (ad spend divided by pixel cost per session, `profit/worker/src/hub.js:1275`). That number only exists on days with ad spend and is an estimate. Site uses GA4. Same label. From code.
8. **Store funnel bar math.** Bars divide by the larger of current and previous sessions, with no guard when `p.sessions` is missing: `pv / Math.max(...)` gives NaN width for the grey bar (`v2.js:2479`). Cosmetic. From code.
9. **Plain hyphens used as dashes** in Costs copy ("Honest and stable - it just", `index.html:8700`) and `PB_FIXED` strings. Not em dashes, but they read the same. From code.
10. **Site tab hidden without GA4**, so a brand without GA4 never sees the "Connect Google Analytics" card or the Clarity card. The connect prompt is unreachable from the rail. From code (`index.html:5873`).

### 3.7 Empty states

- Month with no plan: good ("No plan yet", button).
- Customers with no history: good, plain sentence.
- Site not linked: good steps, but unreachable (3.6 item 10).
- Store with no revenue: tiles of dashes, no sentence. From code.
- P&L with cost data untrusted: two tiles say "Hidden" and a red notice. Good.
- Data health load failure: has Try again. Good.

---

## 4) Data we have but do not show, and work still done outside Locus

### 4.1 Data in hand, not on screen

| Data | Where it is | Idea |
|---|---|---|
| Monthly customer series: CAC, first order, first order gross profit, payback, repeat share per month | `/api/customers` `series` (live: Dartee, 6 months; CAC went $56 in June to $111 in November) | Add to Customers > By month as a trend line. This is the "CAC is rising" story and it is invisible |
| All-brand P&L, LTV:CAC, Store, Email, Costs boards | Dead renderers (2.1) | Agency Money page |
| Clarity extras: bots, pages per session, error clicks, excessive scroll, total time | `/api/clarity` | CORRECTED: script errors and active time ARE table columns already (`CLAR_COLS` and the `time` column, `v2.js:3248`, `3276`), only switched off by default in the column menu. Never shown anywhere: bots, pages per session, error clicks, excessive scroll, total time. Show bot share, and turn the script error column on by default |
| Clarity daily history since connect | `/api/clarity` `history` (Lucky has 33 days) | Only 4 mini sparklines use it. Could show quick backs jumping from 6% to 18% on Nov 18 (live) with the date |
| Order and customer drill | `/api/hub/orders`, `/api/hub/customer`, `drillOrders` / `drillCustomer` (`v2.js:555-586`) | Only opened from ad rows. Store and Customers have no "show me the orders" |
| Hour by hour revenue and spend | `/api/client` `hours` | Only on P&L when one day is picked. Not on Store |
| Quarter roll-up | `/api/quarter` | Only inside Plan, below the fold |
| Weekday rhythm | `/api/rhythm` | Folded at the bottom of Plan |
| Amazon and TikTok Shop sales, fees, refunds | `/api/hub/store` | Small card at the bottom of Store; not in the P&L waterfall |
| GA4 funnel by device as sessions | `leakFunnel` (`account-health/worker/src/google.js:500`) | Used by the leak finder only. This is the better funnel (sessions, not events). Site still uses event counts |
| Meta click to purchase steps incl. checkout | `/api/hub/paid` (`atc`, `checkouts`, `purchases`) | Drawn on the call screen and the Meta page, not next to the site funnel |
| Benchmarks per funnel step | `leaks.js` BENCH, `v4.js:18` FUN_BENCH | Morning funnel shows "typical"; Site funnel does not |

### 4.2 Still done outside Locus

| Task | Where today | Note |
|---|---|---|
| Watch a session recording or look at a heatmap | Microsoft Clarity | API cannot give them. Links leave Locus, and without a project id they land on the wrong page |
| Fix product costs (COGS) | Triple Whale | Costs page says "Add costs in Triple Whale". Locus only offers the flat margin |
| Shipping cost per order | Triple Whale | Fulfilment section reads it; cannot set it |
| See an order or a customer from Store | Shopify admin | Drill exists but is not wired on Store |
| Product level sales and units | Shopify | "Arrive with the Shopify app" (app in review) |
| Refund and discount code detail | Shopify | Only totals shown |
| Agree the month plan with the client | Call or Slack | Share link exists; no "client taps Agree" flow. (Yet the client login can tick the box itself, see 2.3) |
| Connect GA4, Search Console | Google admin consoles | Steps listed; cannot be done in Locus |
| Fix a landing page or theme issue | Shopify theme editor | Leak cards name the page; fix is outside |
| Subscription and retention detail (cohort retention grid) | Triple Whale / spreadsheet | Cohort table shows spend only, no month by month retention grid like WelLTV |
| Agency level "which brand is profitable" for Cole | Was `renderProfitAll`; now mental math or Sheets | Dead board |

---

## 5) Funnels: every one in Locus, and the one to keep

### 5.1 Every funnel visual found (grep "funnel", all from code)

| # | Where | Code | Source | Steps | Look |
|---|---|---|---|---|---|
| 1 | Today > Morning, "Site funnel" | `v4.js:126`, `LxKit.funnel` in `lx.js:137` | Triple Whale pixel (derived sessions and carts) via `/api/hub/store` | Visits, Added to cart, Orders | Left to right cards, arrows with % and "typical" benchmark |
| 2 | Old Overview, "Site funnel" | `v2.js:1083` (`v2fun`) | Same as 1 | Sessions, Carts, Orders | Bars. Only on the pre-v4 page |
| 3 | Money > Store, inside "New against returning" | `v2.js:2479` (`v2fun`) | Same as 1 | Sessions, Carts, Orders | Bars with grey previous period |
| 4 | Money > Site, "From visit to purchase" | `v2.js:3140` `webFunnel` | GA4 events | Sessions, Added to cart, Started checkout, Purchased | Table rows, log-scale bars, drop lines, "Biggest drop" |
| 5 | Site drill panel (channel, page, device) | `v2.js:3202` (same `webFunnel`) | GA4, one slice | Same 4 | Same |
| 6 | Ads > Meta, "Funnel" | `v2.js:1196-1198` (`v2fun four`) | Meta delivery + Triple Whale purchases | Impressions, Link clicks, Added to cart, Purchases | Log bars |
| 7 | Client meeting screen, store / email / Google funnel | `callscreen.js:863` `funnelHtml` | GA4 | Sessions, Add to cart, Checkout, Purchases | Its own design, round 9: conversion rate headline, one row per hop |
| 8 | Client meeting screen, "Meta funnel" | `callscreen.js:1190-1209` `flowHtml` | Meta + Triple Whale | Link clicks, Added to cart, Reached checkout, Purchased | Flow cards |
| 9 | Ad preview panel, "Funnel" grade | `v2.js:624` `gradeHtml` | Meta | Hook, Hold, CPM, CTR, Conversion rate against the account median | Table, not a funnel shape |
| (data only) | Leak finder funnel leaks | `account-health/worker/src/leaks.js:196`, `google.js:500` | GA4 sessions by device against benchmarks | add to cart, checkout, purchase | Leak cards, no funnel drawing |

CORRECTED by the verifier: five drawings, not six. #7 and #8 are the same drawing: `funnelHtml` builds the steps and hands them to `flowHtml` (`callscreen.js:876`). The five are `LxKit.funnel` (#1), `v2fun` bars (#2, #3), `v2fun four` log bars (#6), `webFunnel` (#4, #5), and the call screen `flowHtml` (#7, #8). #3 sits at `v2.js:2476`, not 2479. Three sources, two step lists (3 steps and 4 steps), three names for the first step (Visits, Sessions, Link clicks).
Cole has pushed on the call screen funnel through 9 rounds (`callscreen.js:856-893`). That is the one he has actually approved.

### 5.2 Recommendation: ONE funnel component

Make one shared function and retire the other four drawings. NOTE from the verifier: `LxKit.funnel` already exists (`profit/lx.js:137`, used on Morning) with a different look (left to right cards). So the work is: move the call screen `flowHtml` design into `LxKit.funnel`, replacing what is there, then point every caller at it.

- Look: the call screen round 9 design (the one Cole picked). Headline is the conversion rate with "was X%". Then one row per hop with the share that moved on, against this brand's own last 4 weeks, with the typical store number as a small reference.
- Always the same 4 steps for the site: Sessions, Add to cart, Checkout, Purchase. A step that is not tracked stays in as "not tracked" (already the call screen rule).
- A source switch on the card: Site (GA4) / Meta / Google / Email. Site uses GA4 sessions. A platform funnel starts at the click: Link clicks, Add to cart, Checkout, Purchase (purchases from Triple Whale, never the platform), with ad views and click rate as one line above.
- Use sessions with the event (the leak finder's `leakFunnel`), not raw event counts, so one shopper adding twice counts once.
- State the source in the corner, every time ("GA4" or "Meta clicks, Triple Whale purchases").

Where it appears:

| Place | Which funnel |
|---|---|
| Money > Site > Funnel | Site, full size, with the device and channel switch. This is its home |
| Today > Morning | Site, compact (replaces #1, same numbers as Site so they never disagree) |
| Ads > Meta (and Google) overview | Platform funnel, click to purchase (replaces #6) |
| Client meeting screen | Site and platform (already there; becomes the shared component) |
| Weekly report | Site funnel, same component |

Remove: the Store mini funnel (#3) and the old Overview one (#2). Store keeps a single "Conversion rate" tile that links to Site.
Keep #9 as it is but rename it "Against the account median". It is a grade, not a funnel.

---

## 6) Recommendations

Size: S = under a day, M = 1 to 3 days, L = a week or more.

### Rename

| # | Change | Why | Size |
|---|---|---|---|
| R1 | Tab "Store" to "Sales" (match the page title) | One name per page | S |
| R2 | Tab "Site" to "Website" (match the page, the settings and the integrations text) | "Site" is unclear, Cole named it | S |
| R3 | Tab "P&L" to "Profit", page title stays "Profit" | A client does not say P&L | S |
| R4 | Plan page: one word everywhere. "Plan". Drop "Goals" for this page (crumb, empty state, buttons) | "Goals" already means ad goals | S |
| R5 | One word for the bottom line: "Kept" on Month, Agency Month, Profit. Show "contribution margin" once, in the hover | Four words for one number | S |
| R6 | Month card "Is a customer worth what we pay?": say "first order" in the sentence, since it is first order profit over CAC, not 90 day spend | Two ratios share a name | S |
| R7 | Column header "Client" to "Brand" on Costs and any board that comes back | House rule | S |
| R8 | Label the two conversion rates: "Conversion rate (Triple Whale)" on Sales, "(GA4)" on Website, or show only GA4's | Same label, different numbers | S |

### Move

| # | Change | Why | Size |
|---|---|---|---|
| M1 | Move Email and Search out of Money into Ads (or a group named Channels). Money = Month, Profit, Customers, Sales, Website | Money should be the store's money. Email is a channel | S |
| M2 | Move "Goals and break-even" card off Plan; keep it only in Brand settings > Goals and ad rules, with a link | One place, Cole already asked for that on 10-15 | S |
| M3 | Put Costs and Data health behind a visible "Data" chip on Profit (it is already half there as the cost chip) rather than only inside Settings | Hard to find when a number looks wrong | S |
| M4 | Always show the Website tab; when GA4 is not linked the page is the connect card | Connect prompt is unreachable today | S |

### Merge

| # | Change | Why | Size |
|---|---|---|---|
| G1 | Month + Plan into one tab with sub tabs: This month / Plan / History | Plan has no tab and is the edit mode of Month | M |
| G2 | One waterfall component (`LxKit.waterfall`) for Month and Profit | Two drawings of the same thing | S |
| G3 | One "new against returning" bar, shown on Sales only; Month and Profit link to it | Three copies | S |
| G4 | One funnel component (section 5.2) | Six drawings, three sources | M |

### Split

| # | Change | Why | Size |
|---|---|---|---|
| S1 | Customers into 4 sub tabs: Worth it / Over time / By month / What they buy (section 3.4) | Cole asked for exactly this | M |
| S2 | Website into 4 sub tabs: Funnel / Traffic / Pages / Behaviour | 9 blocks on one scroll | M |
| S3 | Profit: remove the forecast card and "Who the money came from" (owned by Month and Sales) | Shorter, no duplicates | S |

### Remove

| # | Change | Why | Size |
|---|---|---|---|
| X1 | Delete the old `NAV` groups and `!V4` branches once v4 is the only shell | Dead weight, confuses every future edit | M |
| X2 | Delete or revive the five dead all-brand boards (see B1) | Unreachable code | S |
| X3 | Store mini funnel and old Overview funnel | Replaced by G4 | S |
| X4 | ROLE_TABS entries that point at rerouted ids, or drop the role switch | Stale | S |

### Fix

| # | Change | Why | Size |
|---|---|---|---|
| F1 | Client login: hide Save plan, the Agreed toggle, flat margin Save, "Add them" expenses and Re-sync / Rebuild, and deny those PUT / POST routes for the client role. Or decide clients may edit, and say so. Needs Cole's call | A client can agree their own plan and change the margin today | S to M |
| F2 | Clarity: fold query strings before grouping pages (same rule GA4 tables use) | Table is unreadable on ad traffic (live: VetriPaws) | S |
| F3 | Clarity: make the project id required at connect, and show "add the project id" as a real warning. CORRECTED: the connect form already has an optional Project ID field and the card footer already has an "Add the project ID for direct links" button (`v2.js:3258`, `3288`). Both are easy to miss | Heatmap links go nowhere on VetriPaws (live, `project: null`) | S |
| F4 | Clarity: show bot share, or exclude bot sessions from the rates | Lucky had 79% bots on Nov 11 | S |
| F5 | DROPPED by the verifier. The picker is already hidden on Month (not in RANGE_TABS) and PB_FIXED is not drawn any more | Was based on a wrong reading | none |
| F6 | No plan this month: show a red line on Month, Profit and the brand row, not a silent old goal | Grunk November measures against September | S |
| F7 | Grunk: set the real margin and fixed costs (data, not code) | Profit for Grunk is wrong | S |
| F8 | CORRECTED: show the one-line purpose under the title on EVERY page. Needs three things: drop the hide rule in `lx.css:37`, stop the strip in `v2.js:1008` and `index.html:7913`, and write TAB_PURPOSE lines for Month, Website and Search (they have none). This is an app-wide change, so it belongs to the menu audit, not only Money | Cole: "pages do not say what they are for". Today the line is only inside the "..." menu | S to M |
| F9 | Client-facing copy on Profit: remove "for this client" and "our own retainer" when `isClient()` | Team voice on a client screen | S |

### Build new

| # | Change | Why | Size |
|---|---|---|---|
| B1 | Agency Money page with a small switch: Month / Profit / Customers / Sales, each one row per brand. The four boards already exist; they only need `VIEW_BOTH` and a tab | Agency view has one Money page today; Cole cannot see "which brand made money" | M |
| B2 | Customers > By month: add the monthly CAC and payback trend from `series` | Data is returned and unused; CAC doubling on Dartee is invisible | S |
| B3 | Retention grid on Customers > By month (cohort month by months since, % who reordered), WelLTV style | The one retention view agencies expect; data is in the order journeys. NOTE from the verifier: a Shopify cohort back end already exists with no screen (`GET /api/cohorts`, table `p_cohorts`, `profit/worker/src/worker.js:1110`, `2624`). Check it before building new | M |
| B4 | Orders drill on Sales and Customers (reuse `drillOrders` / `drillCustomer`) | Stops the trip to Shopify admin | S |
| B5 | Platform funnel on Ads > Meta and Google using the shared component | Cole asked for Meta click to purchase | M (part of G4) |
| B6 | Client "Agree" button on the plan share page that records who and when | Plan agreement happens in Slack today | M |
| B7 | Script error and quick back alert from Clarity history into Leaks (Lucky quick backs went from 6% to 18% on Nov 18) | Data is collected daily and nobody sees the jump | M |

### Suggested order

1. F1 (client edit rights), F6 and F7 (wrong numbers on screen now).
2. R1 to R5, M1, M4, F8 (labels and purpose). F5 was dropped by the verifier.
3. S1 (Customers sub tabs) and G1 (Month and Plan).
4. G4 with B5 (one funnel).
5. B1 (Agency Money), then S2, F2 to F4 (Website and Clarity).

---

## Verification

Done 2026-11-23 by a second agent. Read-only. Every verdict is from code unless it says live.
Live calls made: `locus_brands`, `GET /api/clarity?act=brand_vetripaws`, `GET /api/plan?act=brand_grunk_dolfer`. Nothing was written or sent.
Wrong statements above were fixed in place and are marked "CORRECTED" or "WRONG".

### View and access claims

| Claim | Verdict | What is true |
|---|---|---|
| Agency view shows one Money tab (Month), no tab row | CONFIRMED | `tabScope` and `VIEW_BOTH` (`index.html:5415-5417`). Only `month` of the seven Money tabs is in VIEW_BOTH. `row1` needs more than one tab (`index.html:5876`) |
| P&L, Customers, Store, Email, Costs switch to the last brand when opened in Agency view | CONFIRMED | `show()`, `index.html:5818-5822`. Picking Agency view while on one of them sends you to Overview (Morning) |
| Five all-brand boards are built and unreachable | CONFIRMED | `renderProfitAll` (8041), `renderCustomersAll` (11749), Store board (`v2.js` near 2449), `emailBoard` (`v2.js:2878`), Costs table (8637 to 8663). Each sits behind `S.act === 'all'`, which `show()` never lets through for these tabs |
| `renderPlanAll` is reachable | CONFIRMED, but only by a link | `plan` is in VIEW_BOTH, but it has no tab. In Agency view it opens only from `?open=plan` or search. So the "next month is unplanned" warning has no door |
| Site "Pick a brand" card can never show | CONFIRMED | `v2.js:3303`, same reason |
| A client can save the plan, tick Agreed, make a plan link | CONFIRMED | Buttons `plSave2`, `plShare2`, toggle `plAgreed` draw with no client check (`index.html:11294-11311`). Server allows `PUT /api/plan`, `POST /api/plan-agree`, `POST /api/plan-share` (`profit/worker/src/brandguard.js:239-241`) |
| "That looks unintended" | WRONG | It is a written decision: the brand edition, 2026-10-10 (`index.html:5376-5384`), "everything is on" (`index.html:5391`). The inconsistency is real though: top bar Save is hidden for clients (11272), the `v4.js:225` comment says editing is the team's, and the in-page Save is not hidden |
| Client can set a flat margin and custom expenses | CONFIRMED | `PUT /api/margin`, `PUT /api/expenses` in CLIENT_RULES (`brandguard.js:227-229`). "Add them" link at `index.html:8330` has no client check |
| Client sees Re-sync and Rebuild on Data health | CONFIRMED for the server rule (`POST /api/tw-sync`, 70 day cap, `brandguard.js:232`). UNVERIFIED on screen: no client login was used | |
| Client can connect, change and DELETE the Clarity link | CONFIRMED, and stronger than reported | `GET`, `PUT` and `DELETE /api/clarity` are all in CLIENT_RULES (`brandguard.js:350-352`, both copies) |
| Team wording on client screens ("for this client", "our own retainer") | CONFIRMED | `index.html:8333`, `8358`, also `8143`, `8687-8700`, `8922`. More places than the report listed |
| Column header "Client" on Costs and Customers boards | CONFIRMED | `index.html:8646`, `11755`. Both are on dead boards, so nobody sees them today |
| Role switch may hide Money tabs | WRONG (was UNVERIFIED) | The role switch is gone. `applyRole()` only clears classes, there is no `#roleSeg` element. ROLE_TABS and TAB_WHO are dead data |

### Label, purpose and duplicate claims

| Claim | Verdict | What is true |
|---|---|---|
| Tab and title mismatch on Store/Sales, Site/Website, P&L/Profit, Plan/Goals | CONFIRMED | NAV4 (`index.html:5300`), crumbs (`index.html:3767`), titles in the renderers |
| The v2 shell strips the purpose line on four pages | WRONG as scoped | Every page hides it. `lx.css:37` hides `.ph-sub` app-wide. The line lives only in the "..." menu. See corrected 3.2 |
| Month has no TAB_PURPOSE entry | CONFIRMED, and also true for `website` and `search` | Keys checked in `index.html:3648-3700` |
| PAGE_HELP says Money is "what the store earns without ad spend" | CONFIRMED | `index.html:5316`. Also the NAV4 comment at `index.html:5297` still says Email and Search moved OUT of Money, while the next comment says they moved IN. The code has both stories |
| Month "back per $1" and Customers "back per $1" are different ratios | CONFIRMED, and it is a copy bug | Month uses `headline.payback` = first order gross profit over CAC (`worker.js:1242`, `1274`). The Month sentence says "back in 90 days" and judges it on $1.50 and $3 lines that belong to 90 day spend over CAC (`v4.js:269-272`). At payback 1.0 the first order already pays, yet the copy says it does not until $1.50 |
| Two waterfalls, three new-against-returning bars | CONFIRMED | `LxKit.waterfall` (`v4.js:214`) against the hand-built P&L fall (`index.html` near 8300); bars in `v4.js`, P&L, `v2.js:2475` |
| Jobs row can carry sub tabs | CONFIRMED | `index.html:5882-5889`. One limit the report did not state: the jobs row is chosen by group and tab in one long condition (`jobs0`). Money has no entry, so each new sub tab set needs a line there plus V4_HOME entries so the parent tab stays lit |

### Bug claims

| # | Claim | Verdict | What is true |
|---|---|---|---|
| 1 | Clarity table repeats one page per query string | CONFIRMED, code and live | `shapeInsights` keys on the full URL (`account-health/worker/src/clarity.js:63`), `pagePath` strips only the host (`v2.js:3180`). Live VetriPaws: 60 rows, about 28 are `/pages/black-friday?...fbclid=...` with 1 to 3 sessions each. Worse than reported: the server keeps only the top 60 rows by sessions (`clarity.js:132`) and Clarity caps the read at 1,000 rows, so on a busy store whole pages can drop out |
| 2 | Clarity counts bots and Locus hides it | CONFIRMED for VetriPaws, live | Nov 22: 39 sessions, 60 bots. Nov 18: 49 sessions, 40 bots. `bots` is stored (`clarity.js:69`) and never drawn. Lucky's 7,463 / 5,905 figure was NOT re-checked: UNVERIFIED by me |
| 3 | Lucky's top page has no behaviour fields | UNVERIFIED | Not re-pulled (each read can cost one of Clarity's 10 daily calls). Plausible from code: a page with only a Traffic row gets no rage or dead fields |
| 4 | Period picker is inert on Month | WRONG | Picker is hidden on Month (`RANGE_TABS`, `index.html:5246`). Fixed in place, F5 dropped |
| 5 | Unplanned month reuses an old goal | CONFIRMED, live and code | Grunk November: `planned:false`, `plan:null`, goals $24,538 / $8,179. It is by design (`inheritedGoals`, `worker.js:404`) and the Help text even admits it (`index.html:5200`). "September's actuals" was wrong wording, fixed in place |
| 6 | Grunk margin 0.83, November contribution margin minus $592 | CONFIRMED, live | Every Grunk month in `/api/plan` history shows margin 0.83; November `cm` is -591.63 on $24,624 revenue and $21,030 spend, MER 1.17 |
| 7 | Store conversion rate uses derived sessions | CONFIRMED | `profit/worker/src/hub.js:1275`: ad spend over pixel cost per session, only on days with spend |
| 8 | Store funnel grey bar NaN | CONFIRMED, cosmetic | `v2.js:2476`: `pv` is undefined when the previous period has no sessions, giving `width:NaN%` |
| 9 | Hyphens used as dashes in Costs copy | CONFIRMED | `index.html:8689`, `8700`, and all PB_FIXED strings (which no longer draw) |
| 10 | Site tab hidden without GA4 | CONFIRMED for the rail | `platOk`, `index.html:5873`. The page still opens by `show('website')` (for example from a landing page panel, `v2.js:725`). Real cost: a brand with Clarity but no GA4 has no door to the Clarity card |

### Data and funnel claims

| Claim | Verdict | What is true |
|---|---|---|
| `/api/customers` returns `series` and nothing draws it | CONFIRMED from code | Returned at `worker.js:1291`; `renderCustomers` reads only `headline`, `journey`, `cm_ok`, `account`. The Dartee CAC numbers ($56 to $111) were not re-pulled: UNVERIFIED by me |
| Clarity script errors and active time are never shown | WRONG | Both are table columns, off by default in the column menu (`v2.js:3248`, `3276`, default set at `3279`). Fixed in place |
| `drillOrders` and `drillCustomer` are only opened from ad rows | CONFIRMED | `/api/hub/orders` and `/api/hub/customer` are called only in `v2.js` |
| Meta checkout step exists in `/api/hub/paid` | CONFIRMED | `checkouts` at `hub.js:850`; null until the sync column exists (`hub.js:840`). Only the call screen draws it; the Ads > Meta funnel skips checkout (`v2.js:1194`) |
| `leakFunnel` uses GA4 sessions by device | CONFIRMED | `account-health/worker/src/google.js:500`, used only by `leaks.js:260` |
| Nine funnel visuals | CONFIRMED as a list | No other funnel drawing found in `profit/*.js`, `index.html` or either worker |
| "Six different drawings" | WRONG | Five. #7 and #8 share `flowHtml`. Fixed in place |
| "Make one shared function, LxKit.funnel" | WRONG as worded | `LxKit.funnel` already exists (`lx.js:137`) with another look. Fixed in place |
| Call screen funnel went through 9 rounds | UNVERIFIED on the count | Rounds 2, 3 and 6 are in the comments I read (`callscreen.js:857-875`, `1195`). The design is clearly the most iterated |
| Clarity project is null on Lucky and VetriPaws | CONFIRMED live for VetriPaws | Lucky not re-checked |
| Integration states (Shopify app, Search Console, survey off on some brands) | UNVERIFIED by me | Not re-pulled |

## Missed

Things in this area the first report did not list. All from code unless marked.

1. **A cohort back end with no screen.** `GET /api/cohorts` ("Real cohorts, for stores that have connected Shopify") and table `p_cohorts` exist (`profit/worker/src/worker.js:1110`, `2624`). A "pull from Shopify" button in Brand settings fills the table (`POST /api/cohort-sync`, `index.html:12403`). No page reads `/api/cohorts`. This is the lifetime value by cohort month view Cole wants (WelLTV style). UNVERIFIED whether any brand has rows in it.
2. **Customers Help text describes a card that is gone.** `PAGE_HELP.customers` (`index.html:5203-5210`) says Triple Whale has no per-customer history and that a "cohort card" from Shopify "matters most". The page now runs on Triple Whale order journeys and draws no Shopify cohort card. UNVERIFIED whether a later override replaces this text.
3. **Month card copy is wrong, not only inconsistent.** "Each $1 of ads brings $X back in 90 days" shows first order profit over CAC, judged on the $1.50 and $3 lines of a different ratio (`v4.js:268-272`). A brand at $1.20 is told "the first order does not pay for the customer yet" when it does. Fix the sentence, or switch the card to 90 day spend over CAC, the same number Customers leads with.
4. **Routes with no button.** `PUT /api/goals` (`worker.js:2458`, client-allowed), `GET /api/goal-suggest` (account-health `worker.js:10635`, client-allowed) and `POST /api/cost-health-refresh` are not called by any front end file. Dead or script-only.
5. **A third share page.** `renderStoreView` (`index.html:2866`, `/api/store-view`) is the merchant's "Your store at a glance" page shown after a Shopify app install. It is a Sales page for a store that may not even be a client. Not in the inventory.
6. **Clarity is deletable by a client login** (`DELETE /api/clarity` in CLIENT_RULES), and the token form shows on a client screen. Add to the F1 decision.
7. **Clarity loses pages on busy stores.** Top 60 rows kept, 1,000 row cap from Clarity, one row per full URL. Folding query strings must happen on the server before the cut (`clarity.js` `shapeInsights`), not only in `pagePath` on the screen. F2 done only in the front end would not fix the totals.
8. **Clarity is read only when someone opens the Site page.** `clarityReport` runs on the GET (`clarity.js:113`). No cron was found calling it (UNVERIFIED: I did not read the scheduled handler). If nobody opens Site for a day, that day is missing from the history line. B7 (alerts from Clarity history) needs a daily read first.
9. **The Agency Plan warning has no door.** `renderPlanAll` shows "next month starts in N days and these brands have no plan". It has no tab in either view. With G1 (Month sub tabs), give Agency Month the same Plan sub tab.
10. **Sub tabs need plumbing the report did not cost.** The jobs row is picked in one condition (`jobs0`, `index.html:5882`). Each split (Customers, Site, Month) needs: a JOBS list, a line in `jobs0`, V4_HOME entries, TAB_CRUMB, TAB_TITLE, RANGE_TABS membership (or the period picker vanishes on the sub tab), and tour and help keys. That is why S1 and S2 are M, not S.
11. **Period picker differs per Money tab with no cue.** P&L, Customers, Store, Site, Email, Search follow the picker. Month, Plan, Costs (60 days), Data health (14 days) do not, and since 2026-10-04 they show no "fixed window" note at all (`index.html:5589-5596`). Costs and Data health say their window in the text; Month only in the title.
12. **Conflicting comments on where Email and Search live.** `index.html:5297` (pass C) says they moved to Marketing; `index.html:5302` says they moved to Money; TAB_CRUMB is set to Ads then overwritten to Money (`index.html:5286`, `5293`). M1 (move them out of Money) would be the third move. Decide once.
13. **Meta funnel on Ads > Meta skips checkout** though `checkouts` is in the same payload. One more reason for the shared component.
14. **Morning's site funnel sums every brand in Agency view** (`v4.js:125`). A blended visit to order rate across stores of very different size is not a useful number. With one funnel component, Agency view should show one row per brand instead.
