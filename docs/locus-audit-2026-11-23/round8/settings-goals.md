# Round 8: Settings, goals, KPIs and forecasting

Date: 2026-11-24. Read only. Nothing was edited, saved, sent or deployed. Live numbers were read through the Locus API as Cole (GET only).

How to read the tags:
- **[V: source]** = verified. Source is a file and line in the worktree, a live Locus route read today, or a web page.
- **[NV]** = not verified. Said why.
- Paths are relative to the worktree root. "live" = `locus_get` on 2026-11-24.

---

## 1. The answer

Cole is confused because the goal for one brand is not one number. It is up to **nine different numbers in six places**, typed by hand at different times, and nothing ties them to each other or to the brand's costs. Three of them are hard coded in the source. Several disagree today.

What I would do:

1. **One Goals screen per brand with 4 true inputs:** what an order keeps after product, shipping and fees (margin), fixed costs a month, the month's sales goal, and the stance (profit now, balanced, growth). Locus reads the rest from the store (order size, first order size, repeat buying, channel mix).
2. **Locus derives everything else and shows the sum in words:** break-even MER, goal MER, goal cost per new customer, a line per ad platform, the month's spend, the daily forecast and the budget by channel. Each derived number has an "Override" link; an overridden number shows a small "set by hand" tag and what Locus would have said.
3. **Move the ad call rules out of the brand.** All five brands I read have the exact same 13 rule numbers [V: live `/api/brand/rules` for Dartee, Grunk, Bonk, Lucky, Ice & Gold]. They are the agency's method, not a brand setting. One copy in Agency settings; a brand overrides only by exception.
4. **Delete the hard codes.** The War Room's 2.50x, its per-brand break-even table and its weekend goals move onto the Goals screen and the sale's own page.
5. **Cut:** the CPA / CAC / ROAS / CPL measure picker as the first question, the guardrails card, "Other goals, for reports only", the monthly budget field, the margin override as a separate field on another tab, and the second copy of every brand's settings inside Agency settings > Clients.

The reason this is better, in one line: today Cole types the answer (2.5x, $47, $43, 2.0x) and Locus cannot tell him if the answers agree. After, he types the facts and Locus works out the answers, so they always agree.

---

## 2. What we did and why (the history, so we stop repeating it)

| Date | What was decided | Why | Source |
|---|---|---|---|
| 2026-08 | Removed the 2.5 ROAS floor from Meta | It was the blended MER goal applied to Meta's own ROAS, "unreachable by construction, firing nightly for every brand" | [V: profit/CLAUDE.md, "Removed in the merge"] |
| 2026-08 | Plan page: set two of revenue, spend, MER; the third is arithmetic | An earlier version derived from trailing numbers and silently changed what Cole typed | [V: profit/CLAUDE.md, "Revenue = MER x spend"] |
| 2026-10-04 | "One place for goals": goal CPA and ROAS live on the account row | Cole: "I don't want the same KPI stuff in different places" | [V: profit/CLAUDE.md "2026-10-04"; profit/worker/src/brand.js:81] |
| 2026-10-10 | MER floor 2.5 for every brand, Grunk 3.0; plans cap spend at revenue / floor | Lucky ran 1.86, Grunk 2.32 in September | [V: memory mer-floor.md] |
| 2026-10-15 | Ad calls v2; goal ROAS 2.5 (Grunk 3.0), goal CPA = 90 day order size / goal ROAS, "NOT break-even" | Stop cutting ad sets on noise | [V: memory ad-calls-v2.md] |
| 2026-10-22 | Three levels: store MER, then ROAS or new-customer CAC by repeat rate, then a number per platform (Meta 2.0, Google 3.0) | "A long, painful chat"; Cole "lost confidence because I kept switching methods and words" | [V: memory ad-goals-2026-10-22.md] |
| 2026-10-22 | Goals screen rebuilt as 4 cards (goal, guardrails, daily calls, new tests) | Cole: "just be straightforward" | [V: profit/index.html:12116] |
| 2026-11-03 | Lead cost $0.50 to $0.75 for every brand, in code | Scale giveaways hard inside the KPI | [V: profit/worker/src/brand.js:100] |
| 2026-11-22 | War Room ladder on new-customer MER against a per-brand break-even, hard coded | First order must pay for the customer on sale days | [V: profit/worker/src/season.js:486 to 523] |

The pattern: each fix was right for the problem of that week, and each one added a number in a new place without removing the old one. Nobody ever went back to the root, which is the margin. Every one of these numbers is a consequence of margin and stance, and margin is the one input that is wrong or missing.

---

## 3. Every number a person can set for a brand today

### 3a. On the account row (table `brands`, read by almost everything)

| # | Number | Where it is set | What reads it | Notes |
|---|---|---|---|---|
| 1 | `target_cpa` goal cost per sale | Brand settings > Goals and ad rules: as "Goal" when the measure is CPA, as "CPA ceiling" otherwise [V: index.html:12141, 12184] | Ad calls (hub.js), tests, Trybe creator calls, creator engine, alerts, strategist, War Room, Home tile "goal CAC" [V: grep counts; v2.js:1052] | Home labels it CAC although it is cost per any order [V: v2.js:1052 `goalCac = one?.target_cpa`] |
| 2 | `target_roas` goal ROAS | Same screen: "Goal" when the measure is ROAS, "ROAS floor" otherwise [V: index.html:12183] | Ad calls guard, tests (win/lose line), Google writes, alerts, season ladder fallback, AND the store's goal MER when the month has no plan [V: v2.js:1051, v4.js:105, hub.js:1512] | One field, two meanings: an ad platform ROAS line and the whole store MER goal |
| 3 | `goals_json[month].sales` | Home > Goals (Plan page), `PUT /api/plan` [V: profit/worker/src/worker.js:2412 to 2420] | Overview, Daily Brief, pace, reports, client link | |
| 4 | `goals_json[month].spend` | Same | Same; goal MER = sales / spend | |
| 5 | `goals_json[month].cm_pct` margin override | Brand settings > Data and costs > "Margin override" [V: index.html:12094; worker.js:2716 to 2729] | Every profit figure, every break-even on the Goals screen, calculators | A flat override "bypasses the whole cost chain" [V: profit/CLAUDE.md] |
| 6 | `goals_json.default` | Written by every plan save | Fallback for a month with no plan | "Inheritance, not a plan" [V: profit/CLAUDE.md] |
| 7 | `monthly_budget` | No editor found in `profit/` front end; settable by the Ask Locus tool `set_goals` and the accounts PUT [V: strategist.js:1225 to 1235; worker.js:9920; grep of profit/*.js found only brandguard] | Budget pace (worker.js:5910), goal suggestion (worker.js:2022), strategist (850) | Lucky has 40,000 here while its plan spend is 20,102 [V: live `/api/accounts`] |
| 8 | `budgets_json[month]` | Same door as 7 | Same | Empty on every brand [V: live] |

### 3b. In the brand's rules doc (`p_br_doc` key `rules`, `GET/PUT /api/brand/rules`)

| # | Number | On screen as | What reads it |
|---|---|---|---|
| 9 | `goal_metric` (cpa, ncpa, roas, cpl) | The 4 way switch at the top of card 1 [V: index.html:12163] | Decides which of 1, 2, 10, 11 is "the goal" |
| 10 | `goal_ncpa` | Goal CAC | Calls when the measure is CAC; else "for reports only" |
| 11 | `goal_cpl` | Goal CPL | Lead campaigns; blank = 0.75 from code [V: brand.js:127] |
| 12 | `goal_meta` | Goal per platform: Meta | Today's ad moves and new tests [V: brand.js:121 to 124] |
| 13 | `goal_google` | Goal per platform: Google | Leak finder [V: leaks.js:167] |
| 14 | `goal_tiktok` | Goal per platform: TikTok | Leak finder |
| 15, 16 | `roas_guard`, `cpa_guard` | Guardrails on/off | Ad calls show "Mixed" |
| 17 to 23 | `cr_judge_x` 2, `cr_min_days` 3, `cr_scale_buys` 3, `cr_cut_zero_x` 3, `cr_cut_spend_x` 3, `cr_cut_cpa_x` 1.5, `cr_anchor_pct` 50 | Card 3, Daily ad calls | hub.js buyer list |
| 24 | `window_auto` | "Judge on" switch | Same |
| 25, 26 | `judge_spend`, `judge_days` | Card 4, New tests | Test calls, Asana scorecards |
| 27 to 29 | `min_track`, `min_days`, `min_cap_pct` | Minimum budget row | Test list, Monday message |
| 30 | `yellow_pct` 30 | Not on the form; saved back unchanged [V: index.html:12243] | Test "keep" band |
| 31 | `monday_post` | Slack and sending table | Monday test message |

Worked out by Locus from these, never typed: `test_cpa`, `test_roas`, `win_roas`, `lose_roas` (60% of goal), `acct_avg` (30 day account cost per sale) [V: brand.js:110 to 131].

### 3c. On the Plan page (table `p_plan`)

| # | Number | Notes |
|---|---|---|
| 32 | Growth choice (0, 10, 20, 30% on the basis month) | [V: worker.js:2370] |
| 33 to 36 | Assumption overrides: `returning_per_day`, `amer`, `margin`, `spend_floor_per_day` | [V: worker.js:2353 to 2360, 2431]. A second place a margin can be typed |

### 3d. Costs (table `p_expense`, Brand settings > Data and costs > Costs)

| # | Number | Notes |
|---|---|---|
| 37+ | Custom expenses, any count: monthly, once, % of revenue, % of ad spend, per order; a tick for "this is ad spend" | [V: profit/worker/src/expenses.js:3 to 14, 78, 96 to 101]. Product, shipping, handling and payment fees are NOT typed here; Triple Whale stays the source |

### 3e. The season (table `p_season_answer`, key `goals`, the sale page)

| # | Number | Notes |
|---|---|---|
| 38 to 48 | `early`, `bf`, `dec`, `total` (sales goals), `be`, `hold`, `target`, `s50`, `s100` (MER ladder lines), `start`, `cap` (budgets) | [V: season.js:147 to 150]. A third break-even and a third goal MER per brand, season only |
| 49 | `lead_kpi` (target and break-even cost per lead) | Written from Calculators [V: calc.js:640] |

### 3f. Hard coded in the source (a person "sets" these by asking for a deploy)

| # | Number | Where | Notes |
|---|---|---|---|
| 50 | War Room weekend goal per brand | `STAND_BRANDS.goal` [V: season.js:491 to 492] | Lucky 150,000, Dartee 78,000. Memory bfcm-weekend-goal-rule (10-31) says Lucky 135k, Dartee 92k. The code comment says Cole reset them 11-22. Two homes, and the season `goals.bf` answer is a third [NV: I did not read each brand's live season answer] |
| 51 | War Room KPI per brand (2.5, Grunk 3.0) | `STAND_BRANDS.kpi` | Feeds the ladder |
| 52 | War Room break-even new-customer MER (Lucky 1.55, Dartee 1.5, Bonk 1.8, Grunk 2.0, Yak 1.65, VetriPaws 1.65) | `STAND_BRANDS.be_new` | "Change a number here, nowhere else" [V: season.js:489] |
| 53 | "KPI 2.50x" printed for every brand | standing.js:151, standingdm.js:50, 81, 121, desk.js:1140 [V] | Ignores #51. Grunk's War Room reads "vs the 2.50x KPI" while its ladder uses 3.0 |
| 54 | Lead cost band 0.50 to 0.75 | brand.js:100 [V] | |
| 55 | Season ladder fallback 2.5 | season.js:241 [V] | |
| 56 | Meta daily spend limits per brand | standing.js:32 `KNOWN_LIMITS` [V] | |
| 57 | Ladder steps: 1.4x raise 50%, 1.2x raise 25%, under cut 25%; 150 spend minimum | season.js:502 to 523 [V] | |

### 3g. Agency wide

| # | Number | Where |
|---|---|---|
| 58 | "MER floor 2.5, Grunk 3.0" as free text in Ask Locus instructions | `settings.strategistInstructions` [V: worker.js:8731; memory mer-floor.md says it is in there. NV: I did not read the live text] |
| 59 | Alerts a person creates (any metric, any line) | alerts.js [V: alerts.js:53 comment] |
| 60 | Brief send hour, test minimum line | Agency settings > Slack and sending |

**Count: about 60 settable numbers per brand, of which roughly 10 express "the goal".**

---

## 4. Where two settings mean the same thing, or contradict (all read live today unless tagged)

1. **Dartee is judged on 2.0x, not 2.5x.** Account `target_roas` 2.5, measure ROAS, `goal_meta` 2.0, so `test_roas` 2.0 and Today's moves use 2.0 [V: live rules, Dartee]. The screen's top "Goal" box shows 2.5; the number that actually decides sits in a smaller "Goal per platform" box below it. Same on Bonk (2.5 shown, 2.0 used) and Lucky (2.5 shown, 2.2 used) [V: live rules]. This is not a bug. It is the 10-22 decision working as built, on a screen that hides which number wins.
2. **Ice & Gold's goal was changed and nothing changed.** On 11-18 the goal was "set $57 / 2.5x (was $73)" [V: memory media-buying-call.md]. Live: `target_cpa` 57, but the measure is CAC with `goal_ncpa` 73 and `goal_meta` 73, so calls still use 73 (`test_cpa` 73) [V: live rules, Ice & Gold]. The 57 landed in the "CPA ceiling" guardrail, which is switched off (`cpa_guard` false).
3. **Grunk has three goal costs.** `target_cpa` 38, `goal_ncpa` 38, `goal_meta` 43 [V: live rules]. Memory ad-calls-v2 (10-15) says Grunk's goal CPA is $24. The $24 was overwritten by the 10-22 CAC number in a field named CPA.
4. **Grunk's margin is 83% in Locus and about 49% in real life.** `cm_pct` 0.83 on every month [V: live `/api/accounts`]; `/api/customers` returns margin 0.83 [V: live]. Real break-even MER is about 2.05x, which is a 49% margin [NV in code: from memory media-buying-call 11-11, "COGS 35%, postage, fees"]. What this breaks today:
   - The Goals screen says Grunk's break-even ROAS is 1.20x and break-even CAC is $52 ($62.70 first order x 0.83) [V: formula index.html:12138; inputs live]. At 49% it is 2.05x and about $31.
   - So the screen prints "the goal makes money" beside a $43 Meta CAC goal that loses about $12 on every first order.
   - The War Room uses 2.0 for the same brand (hard code #52). Two break-evens for Grunk, 1.20x and 2.00x, on two screens.
   - Live proof of what follows: November 1 to 23, Grunk spent $21,471 for $25,425 of sales (MER 1.18), cost per new customer $95.85 against a $56.61 first order [V: live `/api/customers`, series 2026-11].
5. **The store's goal MER falls back to the ad ROAS goal.** `goalMer = plan sales / plan spend, else target_roas` [V: v2.js:1051, v4.js:105, hub.js:1512]. One field means "Meta ad set line" on one screen and "whole store MER" on another. This is the exact confusion that got the 2.5 floor removed from Meta in August [V: profit/CLAUDE.md] and it came back through the fallback.
6. **CPA and ROAS are the same goal typed twice.** Cole's rule is goal CPA = order size / goal ROAS [V: memory ad-calls-v2]. So `target_cpa` is `target_roas` in another unit, stored separately, and it goes stale the moment order size moves ("Recompute when AOV moves" is a note to a human) [V: memory ad-calls-v2].
7. **The War Room prints 2.50x for every brand** while the ladder beside it uses the brand's own KPI (Grunk 3.0) [V: standingdm.js:50 vs season.js:492].
8. **November has no plan on 6 brands.** `goals_json` has no `2026-11` key for Bonk, Dartee, Grunk, Lucky, Party Patch or Ice & Gold; only Yak has one [V: live `/api/accounts`]. The biggest month of the year is being reported "vs plan" against October's numbers by inheritance. Grunk's inherited plan is $24,538 sales on $8,179 spend; it had spent $21,471 by day 23 [V: live]. The plan is not steering anything.
9. **Two monthly budgets.** Lucky: `monthly_budget` 40,000 and plan spend 20,102 [V: live]. Pace reads the first, the brief reads the second [V: worker.js:5910; profit/CLAUDE.md on goals_json].
10. **Three margins.** The override (#5), the plan's own margin assumption (#35), and Triple Whale's costs. Plus the implied margins inside the War Room table (#52).
11. **"Home > Goals" vs "Brand settings > Goals and ad rules".** Two pages with the same word. Home > Goals holds the month's sales and spend. Brand settings holds the ad goal. Code comments disagree about which is the one place ("goal CPA and ROAS moved to Home > Goals", index.html:3722, against "edited only in Brand settings > Goals and ad rules", index.html:6064) and two server messages still send people to Home > Goals to set an ad goal [V: hub.js:450, 703].
12. **Every brand setting has two homes:** Agency settings > Clients > the brand's row repeats the whole Brand settings form [V: index.html:12059 to 12104; round 1 tools-settings-agency.md 3c].
13. **Order size is not "true" order size.** Break-even uses `h.aov` and `h.new_aov` from `/api/customers` [V: index.html:12138]. Cole's rule (11-22) is to drop $0 and creator sample orders; on Grunk that moved October from $62 to $93 [V: memory true-aov-paid-orders.md]. Whether `/api/customers` applies it [NV: not traced]. Grunk's live 90 day first order reads $62.70, which looks like the unfiltered figure.

Why the flat 2.5 is the deepest problem: 2.5x means "ads take 40 cents of every dollar". What is left depends on margin. Using the first order margins implied by the War Room table (1 / be_new) [V: season.js:486 to 492]:

| Brand | Implied margin | Left after ads at the KPI |
|---|---|---|
| Dartee (2.5) | 67% | 27 cents |
| Lucky (2.5) | 65% | 25 cents |
| Yak (2.5, assumed) | 61% | 21 cents |
| Bonk (2.5) | 56% | 16 cents |
| Grunk (3.0) | 50% | 17 cents |

The same "2.5" is a 27 cent goal for one client and a 16 cent goal for another. Cole already felt this for Grunk and made it 3.0 by hand. That is the right instinct done one brand at a time. The fix is to make the cents the setting and let the multiple fall out.

---

## 5. Best practice (what the web and the tools say)

**The math everyone agrees on**
- Break-even ROAS or MER = 1 / margin, where margin is what an order keeps after product, shipping, fulfilment and payment fees, before ads. 45% margin is 2.22x, 50% is 2.00x. [V: https://eightx.co/blog/blended-roas-vs-breakeven-mer ; https://sherocommerce.com/blogs/insights/break-even-roas-margin]
- Break-even is a floor, not a goal. The goal comes from the profit you want to keep: **goal MER = 1 / (margin minus the share you want left after ads)**. 50% margin and 20% left is 3.33x. [V: eightx page above, worked example; the formula form is from a search summary of the Shopify calculator post, https://www.shopify.com/my/blog/break-even-roas-calculator]
- Do not mix gross margin and contribution margin in the same formula. [V: search summary of the Shopify post]
- A generic benchmark (like "2.5x") means nothing until tied to the brand's own margin. [V: search summary, https://www.polaranalytics.com/post/mer-marketing-efficiency-ratio]

**New customers**
- First order test: first order margin dollars / cost per new customer. Over 1.0 the first order pays; 0.7 to 1.0 relies on repeat; under 0.7 stop scaling. [V as a vendor rule of thumb, not a standard: search summary of https://eightx.co/blog/dtc-unit-economics-end-to-end]
- Payback windows and LTV:CAC (3:1 is the common line) are vendor benchmarks that conflict with each other. Treat as direction. [V: search summary, several vendor blogs]
- Locus already computes this ("payback", LTV at 30/60/90, LTV:CAC with 3x and 1.5x lines) on Customers [V: profit/CLAUDE.md "Customers" sections; live `/api/customers` returns `payback`]. It is just not connected to the goal.

**Forecasting**
- Common Thread Collective: revenue is forecast in layers. Returning customers from cohorts, new customers from a spend-to-efficiency curve ("spending power"), events on top. The output is a daily expectation for spend, MER, orders and contribution margin; each morning actuals are compared and a miss is named as a volume problem or an efficiency problem; success is within 10%. Contribution margin is the target, not revenue. [V: https://commonthreadco.com/blogs/coachs-corner/ecommerce-forecasting-methodology]
- Locus already does the two layer version (returning per day + planned spend x trailing aMER) and already splits a miss into spend gap and MER gap [V: profit/CLAUDE.md "forecast is CTC's revenue cake", "retrospective decomposes the miss"]. The method is fine. What is missing is the profit target on top and the link to the ad goals underneath.

**How the tools let you set targets**
- StoreHero: "Input your goals and generate a 12 month forecast and targets"; goals for net sales and ad spend; shows break-even ROAS; the founder's pitch is to forecast from a profit target, not a revenue target. [V: https://apps.shopify.com/storehero-profit-analytics ; search summary of https://ecommercefastlane.com/storehero-review/]. How its Spend Advisor derives a number [NV: no public doc found].
- Polar Analytics: a target on any metric, weekly, monthly or yearly; pro-rated automatically; alerts when off track. It tracks a number you type; it does not derive one. [V: https://www.polaranalytics.com/features/goals]
- Triple Whale: per order costs and custom expenses in Cost Settings (Locus's Costs card copies this shape [V: expenses.js:1 to 14]); forecasting now through Moby with time series models. A goals feature that derives targets [NV: not found; the help page returned 403].
- Lebesgue: forecast tab is Facebook only; budget advice comes from its mix model. Goal setting [NV: nothing found].
- Northbeam: [NV: nothing found on a planner].

**What this tells us:** no tool I could find derives the whole chain from margin and stance to platform lines and daily budgets. They track typed targets. Locus already holds every input needed to do better than that (costs, order size, repeat buying, channel mix, the plan math). This is a place to lead, and it is also the cheapest fix, because it is mostly wiring things that exist.

---

## 6. The design: one Goals screen per brand

Brand settings > **Goals**. One page, top to bottom. No tabs, no measure picker.

### 6a. What you tell Locus (4 inputs)

| Input | Default Locus fills in | Why it is a true input |
|---|---|---|
| **1. What an order keeps** (after product, shipping and fees, before ads) | Read from the store's cost data. Shown as "$65 order: $23 product, $6 postage, $4 fees and handling, keeps $32 (49%)". If costs are missing or look wrong, three boxes: product cost %, postage per order, fees %. | Everything else hangs off it. Only the client knows it. This replaces the margin override |
| **2. Fixed costs a month** (optional) | The monthly rows already in Costs | Moves break-even from "the order pays" to "the business pays" |
| **3. This month's sales goal** | Three chips: same as last month, last year's month + growth, hold the last 28 days | A choice, agreed with the client |
| **4. Stance** | Balanced | A choice. See below |

**Stance, in plain words (one switch, three positions):**
- **Profit now.** Every sale must leave money after ads. Locus asks "how many cents of each dollar should be left?" (default 15).
- **Balanced.** The first order must at least pay for itself; profit comes from the ones after. (Left after ads on a first order = 0. Store goal still leaves the default.)
- **Growth.** A new customer may cost more than the first order keeps, as long as they pay it back within N days (default 90), using what the brand's customers really spend in that time.

This replaces the CPA / CAC / ROAS / CPL switch and the "under 10% repeat = ROAS, over = CAC" rule from 10-22. That rule was a stance decision dressed as a metric choice. Locus still recommends the stance from the repeat rate ("9% order again in 90 days: Profit now or Balanced; Growth would not pay back").

Locus reads on its own, and shows as facts not settings: true order size (paying orders only), first order size, share of sales from new customers, repeat rate and 90 day value, last 28 days of spend by channel, and how each platform's credited sales compare with the store total.

### 6b. What Locus works out, with its working

Worked example: Grunk, using today's live numbers and the real 49% margin. Each line is a row on the page with the sum under it in grey and an Override link at the right.

| Derived number | The sum, as it would read on screen | Grunk |
|---|---|---|
| **Break-even MER** | "An order keeps 49 cents of each dollar, so ads can take up to 49 cents. 1 / 0.49." | 2.05x |
| **Break-even with fixed costs** | "Fixed costs are $X a month, Y% of sales at this goal. 1 / (0.49 minus Y)." | shown when input 2 is filled |
| **Goal MER (the store)** | "You want 15 cents left after ads. 1 / (0.49 minus 0.15)." | 2.94x (Cole's hand set 3.0) |
| **Break-even cost per new customer** | "A first order is $63 and keeps 49%." | $31 |
| **Goal cost per new customer** | Profit now: "$31 minus 15% of $63". Balanced: "$31". Growth: "customers spend $N in 90 days, keeps 49%". | $21 / $31 / from 90 day value |
| **Goal per platform** | "Over the last 90 days, when the store ran at A, Triple Whale credited Meta with B. To hit the store goal, Meta's own line is goal x B / A." One row each for Meta, Google, TikTok, Amazon. Shown in the unit the buyer uses (cost per sale and ROAS side by side, same number two ways). | Locus suggests; a person accepts |
| **Lead cost** | "X% of leads buy within 30 days at $Y. Pay up to (X x Y / goal MER) a lead." Falls back to the 0.50 to 0.75 band when the brand has no lead history. | from Calculators' existing math [V: calc.js, strategist.js:1069] |
| **Month spend** | "Goal $S. Returning customers bring about $R without ads (last 28 days). New customers must bring $S minus $R. At the last 28 days' rate of $a back per ad dollar from new customers, that takes $P. Cap: goal / goal MER." | existing plan math [V: worker.js:828] |
| **Is it achievable** | "This needs new-customer efficiency 1.2x what the last 28 days ran. A stretch." | existing verdict [V: profit/CLAUDE.md "Trailing aMER is a yardstick"] |
| **Daily forecast** | "$S / 30 days sales, $P / 30 days spend." Even split. | existing rule, keep [V: profit/CLAUDE.md "splits EVENLY"] |
| **Budget by channel** | "Last 28 days the mix was Meta 78%, Google 22%. Same mix on $P." Each share editable; they must add to 100. | new, small |

On the platform line. This is the one place I would NOT let Locus set the number alone. Cole's 10-22 rule stands: never loosen a platform goal on unproven credit; a holdout test is the only proof [V: memory ad-goals-2026-10-22]. So Locus shows the suggested line with its ratio and a "use this" button, and the tag reads "suggested from the last 90 days" or "set by hand". This also fixes the standing complaint that calls stay high because goals sit far under what Meta's last click can show [V: memory ad-calls-v2 "Why calls stay high"].

### 6c. One strip at the top, so the page answers "are we OK" before any reading

`Break-even 2.05x | Goal 2.94x | Last 30 days 1.18x` with a bar and three marks. Under it one sentence: "Grunk is under break-even. Every dollar of ads is bringing back $1.18 and needs $2.05 to cover the order." This is the existing goal / break-even / real table [V: index.html:6018] reduced to the one row that matters, with the rest below.

### 6d. Rules that keep it honest

- An override never silently wins. The row shows both: "Goal MER 2.5x, set by hand. Locus works out 2.94x from your margin."
- A derived number that moves more than 10% because an input moved (order size, margin) shows a "this changed" dot and a line in the Change log. It does not rewrite an overridden number.
- The month's plan is still agreed with the client and frozen once agreed [V: profit/CLAUDE.md "never auto-applied"]. Derivation proposes; a person saves.
- If margin is missing or the cost check says broken, the page says so in one line and derives nothing. No fake break-even. (Today it derives from 83%.)
- On the 25th, Locus asks for next month's goal as a task, with the three chips ready. A month with no plan is flagged on Today, never quietly inherited. (Six brands are in that state now.)
- A sale (Black Friday) is a child of the month: its goal, dates and budget live on the sale's page; its break-even and KPI come from this screen. No second table.

### 6e. What happens to each of today's settings

| Today | Verdict | Becomes |
|---|---|---|
| `target_roas` | **Derive** | Goal MER (store) and the platform ROAS line. Split into two named things so one field never means both |
| `target_cpa` | **Derive** | Order size / the platform ROAS line. Shown beside it, never stored on its own |
| `goal_metric` switch | **Delete** | Stance. Rows show cost and ROAS together |
| `goal_ncpa` | **Derive** | Goal cost per new customer |
| `goal_cpl` | **Derive**, override allowed | Lead cost |
| `goal_meta`, `goal_google`, `goal_tiktok` | **Keep as the override slot** of the derived platform line | Add Amazon |
| `roas_guard`, `cpa_guard`, both guardrail numbers | **Delete** | Break-even is the guard: nothing at or above break-even ROAS is auto cut, nothing under it is auto scaled. One rule, no switch |
| "Other goals, for reports only" | **Delete** | Nothing reads them |
| `goals_json[month].sales` | **Keep** | Input 3 |
| `goals_json[month].spend` | **Derive**, override allowed | Month spend |
| `goals_json.default` | **Delete** | Replaced by the "no plan" flag |
| `cm_pct` margin override | **Keep, moved** | Input 1. One margin, one place |
| Plan assumption overrides (`margin`, `amer`, `returning_per_day`, `spend_floor_per_day`) | **Delete `margin`**, keep the other three folded under "Adjust the assumptions" | |
| `monthly_budget`, `budgets_json` | **Delete** | Month spend is the budget. Repoint pace and the Ask Locus tool |
| Costs (`p_expense`) | **Keep** | Linked from input 2. Lives under Goals, not under "Data and costs" |
| Daily ad call rules (7 numbers + window) | **Keep, move to Agency settings** | One agency copy. Brand shows "Mobius standard" with an "exception for this brand" link |
| New test rules (`judge_spend`, `judge_days`, `min_days`, `min_cap_pct`, `min_track`, `yellow_pct`) | **Keep, move to Agency settings** | Same. `yellow_pct` either gets a box or goes; today it is invisible |
| `monday_post` | **Keep** | Under the brand's People and sending tab |
| Season `goals` JSON: `be`, `hold`, `target` | **Derive** | From this screen |
| Season `goals`: `early`, `bf`, `dec`, `total`, `start`, `cap`, `s50`, `s100` | **Keep on the sale page** | Sales goals and budgets are choices. `s50` / `s100` default to the agency ladder |
| `STAND_BRANDS.goal` | **Delete the hard code** | The sale's goal |
| `STAND_BRANDS.kpi` | **Delete** | Goal MER |
| `STAND_BRANDS.be_new` | **Delete** | 1 / first order margin, derived |
| "2.50x" in standing.js, standingdm.js, desk.js | **Delete** | Print the brand's goal MER |
| `LEAD_CPL` 0.50 to 0.75 | **Keep, move to Agency settings** | Agency default band |
| Ladder steps (1.4x, 1.2x, 50%, 25%) | **Keep, move to Agency settings** | Agency method |
| `KNOWN_LIMITS` | **Keep, move to Integrations > Meta** | It is a fact about the ad account, shown with the card |
| MER floor text in Ask Locus instructions | **Delete** | Ask Locus reads each brand's goal MER |
| Calculators' saved target | **Keep** | A what-if tool. Prefill from this screen |

Net: about 60 settable numbers per brand become **4 inputs, about 10 derived rows each with an override, and zero rule knobs** on the brand. The agency keeps one set of about 20 rule numbers.

---

## 7. The whole settings structure

### 7a. Brand settings: 4 tabs (today 8, round 6 proposed 5)

| Tab | Holds | From today's |
|---|---|---|
| **Goals** (opens first) | Section 6. Costs sit under input 2. A read only line "Ad calls: Mobius standard" with the exception link | Goals and ad rules; Data and costs (margin, Costs); Home > Goals plan inputs |
| **Brand** | Name, time zone, currency, brand profile and voice link, Social on/off, Stock and factories setup | About the brand; Social; Stock and factories |
| **Integrations** | One card per connection, grouped Ads, Store, Email and SMS, Website, Work. Every card has a status dot (working, needs you, not connected), last synced, what Locus gets, and its own repair buttons (Sync now, Re-pull). The data check lives here as the card's status, not as a page | Integrations; Data and costs (data check, Fix it); the Data health page |
| **People and sending** | Client logins, the brand's two Slack channels, review before sending, the automatic posts table, the Monday message switch | Client access; Slack and sending |

Moves out of Brand settings: **Retainer billing** and **Archive** go to Agency settings > Clients (they are agency actions on a client, not facts about the brand) [V: round 1 tools-settings-agency.md 2, item 5]. **Your profile** goes to the profile menu only.

Round 6 proposed 5 tabs (About, Brand profile, Goals, Integrations, People) [V: round6/agency-needs.md:317]. I merge About and Brand profile into one, because About holds three read only facts.

"Home > Goals" as a name goes away. The month's plan is entered on Goals; the page that watches it is This month > Plan / Pace [V: round6/agency-needs.md:41, 48]. One word, one place.

### 7b. Agency settings: 6 tabs (today 8 + 2 hidden pages)

| Tab | Holds | From today's |
|---|---|---|
| **Clients** | One row per brand: status, retainer and billing day, setup gaps, Archive, + New client. A row opens the brand's own settings; it no longer repeats the form | Clients; Retainer billing; the duplicated brand rows |
| **Team** | Who signs in, role, brands they see, cost per month (for agency economics), Slack and Asana ids. One roster instead of four | Team and access; agencyPeople; checkin roster [V: round 1, 3c "four separate lists"] |
| **How we run ads** | The daily ad call rules, new test rules, lead cost band, sale ladder steps, default stance and default "cents left". A list of brands with an exception | Brand rules docs x N; hard codes #54, #57 |
| **Integrations** | Mobius's own connections (Slack, Asana, Frame, Drive, Stripe, AI keys) with the same status card as the brand ones; the every-brand grid; job health as a status line at the top | Integrations; Data and jobs; Data health; Costs page |
| **Sending** | Morning post hour, who client messages come from, the morning card, shared links list | Slack and sending; Shared links |
| **Ask Locus** | What it knows, how it thinks, memory, skills, cost | Ask Locus |

Cut as separate things: Shared links (a list inside Sending), Data and jobs (a status line), Data health and Costs as orphan pages (they become card status and the Goals screen's cost line).

### 7c. Integration status, one rule

Every integration card, brand or agency, shows the same four things in the same order: a dot and one word (Working, Needs you, Not connected), "last data 2 hours ago", what breaks without it in one line ("no blended numbers without the store"), and one button. The setup gap count on Agency > Clients is the sum of the "Needs you" dots. No second definition of "set up".

---

## 8. Build order (smallest first)

1. **Fix the data, no code:** set Grunk's real margin; write a November and December plan for the 6 brands with none; set Ice & Gold's CAC to the number Cole meant. Each is a save on a screen that exists. Needs Cole's yes on the numbers.
2. **Kill the hard codes:** War Room reads the brand's goal MER and derives break-even from margin (5 lines print 2.50x; one table).
3. **Split `target_roas`:** stop the store goal MER falling back to it (v2.js:1051, v4.js:105, hub.js:1512).
4. **The Goals screen:** inputs, derived rows with working and override, the top strip. Mostly existing endpoints (`/api/customers`, `/api/brand/rules`, `/api/plan`, `/api/expenses`).
5. **Rules to the agency:** one agency rules doc; `rulesFor` reads agency then brand exception.
6. **Platform lines suggested from the 90 day ratio,** channel budget split.
7. **Settings tabs** regrouped as section 7.

Steps 1 to 3 remove most of today's wrong numbers before any redesign ships.

---

## 9. Not verified

- Grunk's real margin (about 49%, break-even 2.05x) is from memory (media-buying-call 11-11), not from cost data I read. The 83% in Locus is verified live.
- Whether `/api/customers` order size and new customer counts already drop $0 and sample orders (Cole's 11-22 rule). Not traced. Grunk's $62.70 first order suggests not.
- The live text of the Ask Locus instructions (MER floor line) and each brand's live season `goals` answer were not read.
- `monthly_budget`: I found no editor in the `profit/` front end by grep; an editor could exist in a file I did not open.
- I read live rules for 5 brands (Dartee, Grunk, Bonk, Lucky, Ice & Gold). "All brands share the same rule numbers" is verified for those 5 only.
- Tool research is thin. Triple Whale's help centre returned 403. StoreHero's Spend Advisor, Lebesgue's and Northbeam's goal features have no public description I could find. Polar and StoreHero claims come from their own marketing pages. Benchmarks for payback and LTV:CAC are vendor rules of thumb that conflict.
- The platform line formula in 6b (store goal x platform credited / store) is my design, not an industry standard, and Cole's 10-22 rule says only a holdout proves incrementality. It is a suggestion to accept, not a setting Locus applies.
- No settings or goals screen exists in the new Locus mocks (`mocks/project/*.dc.html` has none), so nothing here was checked against a mock.
- The "cents left after ads" per brand in section 4 uses margins implied by the War Room table, which the code itself says are partly assumed (Yak 60%, VetriPaws).
