# Cost chain map: where "net profit after fixed costs" lives and how to add it to the Daily Brief and the reports

Read-only map, written 2026-11-25. Nothing was edited, deployed or called on a live system.
This folder is NOT git-ignored (`.gitignore` has no `docs/` line, and other files under `docs/` are tracked), so do not `git add` it.

Short names used below:
- PW = `profit/worker/src/worker.js`
- EX = `profit/worker/src/expenses.js`
- HUB = `profit/worker/src/hub.js`
- AH = `account-health/worker/src/worker.js`
- CP = `account-health/worker/src/clientpost.js`
- IDX = `profit/index.html`

Every claim is marked VERIFIED (I read that line today) or NOT VERIFIED.

---

## 0. How the two workers share the database

- VERIFIED. Both workers bind the same D1, `mobius-account-health`, as `DB`: `profit/worker/wrangler.toml:16-17` and `account-health/worker/wrangler.toml:24-25`.
- VERIFIED. Profit reaches account-health over the service binding `AUTH` (`profit/worker/wrangler.toml:24-26`); account-health reaches profit over `PROFIT` (`account-health/worker/wrangler.toml:47-49`).
- VERIFIED. The brief and report routes are served by account-health and proxied by profit: `PROXY_PATHS` at PW:40-41, used at PW:2824.
- VERIFIED. `p_expense` is created at runtime by `ensure()` (EX:33-43), not by either `schema.sql` (grep of both schema files found no `p_expense`). Any reader in account-health must tolerate the table not existing.
- VERIFIED. account-health already imports plain modules from `profit/worker/src/` (`shoptoken.js`, `dashboard.js`, `season.js`, seen in `shopifywrite.js:19`, `strategist.js:51`, `atria.js:21`). So importing the pure `spread` from EX into AH is an existing pattern, not a new one.
- VERIFIED. EX:23 says in its own header: "briefs and reports (account-health worker) do not read this table." That is still true today and is the gap this task closes.

---

## 1. Every cost the money model uses today, and where each number comes from

### 1a. Per-order costs (Triple Whale, read from `tw_daily`)

All read in `dayEconomics`, PW:483-527. The pivot is one query on `tw_daily` (PW:466-473).

| Cost / input | Triple Whale metric id | Line | Notes |
|---|---|---|---|
| Revenue (total sales) | `netSales`, then `totalSales` | PW:464, PW:484 | VERIFIED. TW's `netSales` is Shopify Total Sales. |
| Sales tax (comes off revenue) | `totalNetTaxes` | PW:489, PW:493 | VERIFIED. Defaults to 0 when missing. |
| Shipping charged (display only) | `totalShippingPrice` | PW:490, PW:494 | VERIFIED. Already inside revenue, never added. |
| Product cost | `totalProductCosts` | PW:505 | VERIFIED. null = no cost chain that day. |
| Delivery cost | `totalShippingCosts` | PW:491 | VERIFIED. Defaults to 0. |
| Handling | `totalHandlingFees` | PW:492 | VERIFIED. Defaults to 0. |
| Payment fees | `totalPaymentGatewayCosts` | PW:506 | VERIFIED. Counted as 0 when null (PW:509). |
| Ad spend | `blendedAds`, else Meta `daily_insights.spend` + `ga_adCost` | PW:496-497, PW:531-534 | VERIFIED. |
| Orders (for per-order expenses) | `totalOrders` | PW:512 | VERIFIED. |

- VERIFIED. Variable costs = product + delivery + handling + fees (PW:509).
- VERIFIED. Gross profit = `sales * marginPct` when an override is set, else `sales - variableCosts` (PW:510-511).
- VERIFIED. Contribution margin = gross profit minus ad spend (PW:524).

### 1b. The margin override

- VERIFIED. `marginOverride(acct, ym)` = `goalsFor(acct, ym).cm_pct` from `accounts.goals_json` (PW:443, goals merge at PW:430-442).
- VERIFIED. When set, it replaces the whole per-order cost chain (PW:510). Product, delivery, handling and fees are not looked at.
- VERIFIED. `seriesFor` picks the override of the window's END month (PW:535).
- VERIFIED. It is written by the margin route at PW:2776-2800 and preserved by the goal and plan saves (PW:2437-2441, PW:2845-2848).

### 1c. Custom expenses (`p_expense`)

- VERIFIED. Table shape at EX:35-38: `act_id, name, category, kind, amount, start_date, end_date, is_ad_spend, notes, created_by, created_name, legacy_id`.
- VERIFIED. Categories (EX:65-72): `team, software, rent, agency, marketing, other`.
- VERIFIED. Kinds (EX:73-79) and their per-day value (`dayValue`, EX:94-103):
  - `monthly`: amount / days in that month, every day (EX:96).
  - `once`: full amount on `start_date` only (EX:97).
  - `pct_revenue`: percent of the day's `sales` (EX:99).
  - `pct_spend`: percent of the day's `base_spend ?? spend`, so the platforms alone (EX:100).
  - `per_order`: amount times the day's `orders` (EX:101).
- VERIFIED. `spread(list, from, to, rows)` (EX:107-125) returns `{ total, ad_total, items, ad_items, byDate, adByDate }`. A row lands in `items` (or `ad_items`) only when its amount in the window is above 0 (EX:118).
- VERIFIED. Rows with `is_ad_spend = 1` are added to each day's spend by `applyAdSpend` (EX:128-140), which also recomputes `mer`, `amer` and `cm`. `seriesFor` does this at PW:544-545. So on every profit-worker screen those rows are already inside CM.
- VERIFIED. All other rows are "under" CM: they are the `total` / `items` of `spread`, and they are what Net profit subtracts.
- VERIFIED. Old `p_fixed_cost` rows are copied once into `p_expense` as monthly rows (`migrateFixed`, EX:49-63).

### 1d. Diagnostics that gate, but are not costs

- VERIFIED. `judgeCosts(rows)` (PW:1584-1631) grades the per-day margin: `good`, `noisy`, `broken`, `none`. Floor of minus 5% for a negative day (PW:1596); `broken` needs more than a tenth of days negative, or blended margin at or under 15%, or a spread above 0.6 (PW:1614-1615).
- VERIFIED. `retailMargin(rows)` (PW:1638-1661): estimate of clean-day retail margin from the low quartile of the cost ratio. Feeds the Costs page only.
- VERIFIED. `shippingMode(piv)` (PW:680-720): diagnostic only. Only `uncosted` is a problem. `seriesFor` returns it as `shipping` (PW:536, PW:546) and it changes no number.
- VERIFIED. `costSources` (PW:741-747) is the "where each cost comes from" block returned by `GET /api/expenses` as `sources` (EX:195-196).

### 1e. The same chain in account-health (three copies, kept in step by hand)

- VERIFIED. `briefData` reads the same metric ids per day (AH:2399-2402, AH:2460-2461) and computes CM at AH:2467-2469: override wins, else sales minus variable minus spend.
- VERIFIED. `econDay` (AH:3716-3749) is the report's copy; `periodTotals` (AH:3752-3769) sums it.
- VERIFIED. Neither `briefData` nor `econDay` reads `p_expense`. Consequence: an `is_ad_spend` expense is inside spend and CM on P&L, but NOT inside spend or CM in the brief and the reports. This already disagrees today, before any change.
- VERIFIED. Spend in account-health goes through `spendFor` (AH:2414, AH:3730), which can rebuild the blended total. Profit uses `blendedAds` as given (PW:497). The two can differ on a day TW's blended figure is wrong.

---

## 2. Where net profit after fixed costs is computed today, and which surfaces show it

It is computed in exactly two places, both as `cm - spread(...).total`:

1. VERIFIED. In the browser for P&L: IDX:8237, `net = t.cm != null ? t.cm - fx : null` where `fx = d.fixed?.total`. The payload comes from `GET /api/client`, which builds `fixed: { total, items, ad_total, ad_items }` at PW:2305-2308.
2. VERIFIED. In the profit worker for the tile drill-down: HUB:1425, `o.net = x.cm != null ? x.cm - fx : null`, returned as `profit.cur.net` / `profit.cur.fixed` with `fixed_items` at HUB:1439-1440. Route `/api/hub/drill`.

Surfaces that show it:

| Surface | File:line | State |
|---|---|---|
| P&L "Net profit" tile | IDX:8292-8295 | VERIFIED. Hidden when cost data is not trusted. With no expenses it shows CM and says "no custom expenses set yet". |
| P&L waterfall "Custom expenses" then "Net profit" | IDX:8327-8330 | VERIFIED. Only when `fx` is above 0, else a "No custom expenses set" note. |
| Home tile drill-down "From revenue to net profit" | `profit/v2.js:332-339` | VERIFIED. Only when `t.fixed` is truthy. |
| v5 Month > Profit | `profit/v5/pages/month/profit.js:25, 40, 115-121` | VERIFIED in the file. `profit/v5/` is untracked work in progress (git status), so NOT VERIFIED as live. A client sees one "Fixed costs" line, no names (line 118-119). |
| Costs editor copy | `profit/expenses.js:137, 199, 206` | VERIFIED. Explains the rule, shows no computed net. |

Surfaces that do NOT show it today:

- VERIFIED. Daily Brief payload (`briefData` return, AH:2521-2537): no fixed, no net.
- VERIFIED. Slack brief text v1 (`buildBriefText`, AH:2555-2653) and v2 (`buildBriefTextV2`, AH:2840-2919): last money row is Contribution Margin (AH:2609, AH:2884, AH:2895).
- VERIFIED. Client daily post and its thread (`dailyPost` CP:78-101, `dailyThread` CP:110-130): the thread ends on Contribution margin (CP:123).
- VERIFIED. Report payload (`reportData` return, AH:4988-4997) and `periodTotals` (AH:3752-3769): no fixed, no net.
- VERIFIED. Report Slack text (`weeklyPost`, CP:180-207, CM at CP:197; fallback `reportHeadline`, AH:5074-5098).
- VERIFIED. Report page body (`reportBodyHTML`, IDX:9357; KPI list at IDX:9460-9469, CM at IDX:9465).
- VERIFIED. Client profit link (`GET /api/profit/:token`, PW:1826-1897): waterfall stops at `cm` (PW:1880-1884); client page stops at "Contribution margin" (IDX:2961) and its footnote says fixed costs are excluded (IDX:2963).
- VERIFIED. `/api/overview` (PW:2221-2266) loads `exp` but only uses it for the live row's ad spend (PW:2238). No net there.

---

## 3. Smallest additive change

### The rule to implement

Show a "Net profit after fixed costs" line only when:
- CM is trusted and not null for the window (the existing `cmOk` gates), AND
- the brand has at least one `p_expense` row active in the window.

"Active in the window" needs one definition, used everywhere. Suggested (NOT VERIFIED as agreed, see open questions):
`start_date <= to` and, for `once`, `start_date >= from`; for the others, `end_date` empty or `end_date >= from`.
Do not use `spread().items.length` for the gate on a single day: a `pct_revenue` or `per_order` row gives 0 on a day with no sales and would drop out (EX:118).

To match P&L's Net profit to the cent, the brief and report must subtract BOTH piles, because their CM does not have the ad-spend expenses in it (section 1e):
`net = cm - fx.total - fx.ad_total`.

### Step A: one pure helper in EX (additive export, not frozen)

Add to `profit/worker/src/expenses.js`:
- `activeIn(list, from, to)`: the rows active in the window, by the rule above.
- `netAfter(list, from, to, rows, cm)`: returns `null` when no row is active or `cm == null`; else `{ fixed, ad, net, by_category: [{ category, amount }] }` from `spread`.
- Update the header line EX:23 so it no longer says briefs and reports do not read the table.

`rows` only needs `{ date, sales, spend, orders }` per day (EX:99-101). `econDay` rows already have that shape (AH:3740-3741). `briefData` days need mapping: `{ date, sales: a.sales, spend: a.spend, orders: a.orders }` (AH:2427, AH:2436, AH:2456).

### Step B: Daily Brief payload (`briefData`, AH:2318)

After the `days` loop (AH:2475) and before the return (AH:2521):
1. One read: `SELECT * FROM p_expense WHERE act_id = ?1` wrapped in `.catch(() => ({ results: [] }))`. Use a plain SELECT, not `loadExpenses`: `loadExpenses` calls `ensure()` (EX:146), which runs CREATE TABLE and the one-time migration, and every D1 call counts against the subrequest budget (account-health/CLAUDE.md, "THE SUBREQUEST BUDGET"). One extra query per brief.
2. For each done day: `netAfter(list, date, date, [row], a.cm)`; when not null set `a.fixed`, `a.net`.
3. Month to date: `netAfter(list, monthStart, upTo, rows, mtd.cm)`; set `mtd.fixed`, `mtd.net`.
4. Add top-level `fixed: { active: true, by_category }` or leave the key out.

The brief `data` is stored on the `briefs` row (`upsertBrief`, AH:3118) so old briefs simply lack the fields.

### Step C: Slack text for the brief

Three renderers print the numbers. All are in non-frozen files.
- v1 `buildBriefText`: after AH:2609 add `if (cmOk && a.net != null) rowFor('Net profit after fixed costs', a.net, null, fm);`
- v2 `buildBriefTextV2`: same after AH:2884 for the day, and after AH:2895 for the month (`mt.net`).
- The client post is what actually reaches the client channel (`sendBrief`, AH:3285-3311: `dailyPost` on top, `dailyThread` as the reply). Add `net` to the `day` object built in `clientDailyThreadFor` (AH:3387) and one line in `dailyThread` after CP:123: `if (cm_ok && day.cm != null && day.net != null) L.push(...)`, plus one plain sentence in the notes list (CP:126-127).

VERIFIED: `briefFormat` defaults to `v1` (AH:3065). NOT VERIFIED: which value the live setting holds today.

### Step D: report payload (`reportData`, AH:4511)

After `cur` / `prev` are built and the `cmOk` strip has run (AH:4550-4555):
1. Same one-line SELECT on `p_expense`.
2. `netAfter(list, start, end, days, cur.cm)` and `netAfter(list, prevStart, prevEnd, prevDays, prev.cm)`.
3. When not null: `cur.fixed`, `cur.net`, `prev.fixed`, `prev.net`, and a top-level `fixed: { by_category }`.

Because `cur.cm` is already null when `cmOk` is false, `netAfter` returns null and nothing shows. Reports are frozen snapshots in `reports.data_json` (AH:5121-5127), so old and sent reports never gain the fields; the renderers must gate on presence.

### Step E: report Slack text and body

- `weeklyPost` (CP:180): after the CM line (CP:197) add `if (t.cm != null && t.net != null) L.push('• Net profit after fixed costs: ...')` with the same "(was ...)" pattern from `p.net`.
- `reportHeadline` fallback (AH:5096): one more bullet when `t.net != null`.
- `reportBodyHTML`: one more `kpi(...)` after the CM entry at IDX:9465, `t.net != null ? kpi('Net profit after fixed costs', t.net, money, null, p.net, false, '...') : ''`. NOTE: `kpisTop` is `kpis.slice(0, 4)` (IDX:9472). Inserting after CM (index 4) leaves the top four unchanged, so the new tile lands under "More detail". Putting it in the top four is a design call, not a code need.
- Narrative: `slim()` at AH:5023 feeds the model `cm`; adding `net` there is optional. If left out the model never mentions it. If added, the prompt needs one sentence defining it.

### Step F (optional, same change): Daily Brief tab

The tab's tiles are in IDX (around IDX:8905-8912, `nt('Contribution margin', 'cm', ...)`). One more tile gated on `a.net != null`. Not required for "payload + Slack text".

### Does any step need a frozen file?

No. VERIFIED by listing where each frozen name lives and checking none is on the path:
- `desk.js`, `buyer.js`, `season.js` exist under `profit/`; `season.js` also under `profit/worker/src/`; `buyerlist.js`, `metawrite.js`, `standing.js`, `standingimg.js` under `account-health/worker/src/`.
- Files touched by steps A to F: `profit/worker/src/expenses.js`, `account-health/worker/src/worker.js`, `account-health/worker/src/clientpost.js`, `profit/index.html`, plus tests. None is frozen.
- `account-health/worker/src/worker.js` imports the frozen modules; it is not itself frozen. Adding an import line for EX next to them does not edit them.

### Risks worth knowing before building

- VERIFIED. The client daily and the report post go to the CLIENT channel as Cole (`asUser: true`, AH:3305, AH:5195-5197). A new line there is client-facing the first morning it ships. Draft-before-send applies.
- VERIFIED. A client login can already read item names for its own brand (`/api/client` and `/api/expenses` are on `CLIENT_RULES`, `account-health/worker/src/brandguard.js:224, 228-229`). The Slack lines should still carry only the total, never names.
- VERIFIED. The report archive strips a fixed list of keys before the client sees `data_json` (PW:1944). A new `fixed` key passes through as is, so only put in it what a client may see (totals by category, not names or notes).
- NOT VERIFIED. That the brief's spend and P&L's spend agree on every day (see `spendFor`, section 1e). `pct_spend` expenses follow whichever spend is passed in.

---

## 4. The agency fee, and the client payload

### How the fee is stored

- VERIFIED. There is no special agency-fee field. It is an ordinary `p_expense` row with `category = 'agency'` ("Agency fees: Retainers and performance fees", EX:69).
- VERIFIED. Any kind works. The UI hints point at two: `monthly` for a retainer and `pct_spend` ("like an agency's % fee", EX:77).
- VERIFIED. Old "Agency fee" rows from the 2026-10-09 table map to `agency` (EX:47), checked in `profit/worker/test-expenses.mjs` ("Old retainer", category `agency`).
- VERIFIED. Nothing in the code inserts an agency row on its own. The only writers are `PUT /api/expenses` (EX:198-219) and the one-time copy (EX:56-58). So the fee exists only if a person typed it.
- VERIFIED. `category` is free of validation beyond the six ids; anything else becomes `other` (EX:176).

### How `/api/profit/:token` would carry it

Today (VERIFIED, PW:1854-1895): the route calls `seriesFor`, uses `rows` and `margin_pct`, ignores the `exp` that `seriesFor` already returns (PW:546). Ad-spend expenses are already inside `t.spend` and `t.cm` there.

Smallest additive change, all inside the existing `cmOk` gate:
1. Destructure `exp` at PW:1854.
2. `const fx = spread(exp, from, to, rows)` (already imported, PW:36).
3. When `cmOk`, `t.cm != null` and at least one non-ad row is active: add to the payload
   `fixed: { total, by_category: [{ category, label, amount }] }` and `net: t.cm - fx.total`.
   Otherwise leave both keys out (or null).
4. Client page: after the Contribution margin row at IDX:2961, render one row per category then "Net profit", only when `d.fixed` is present; and soften the footnote at IDX:2963 when it is.

Here the subtraction is `cm - fx.total` only (not `ad_total`), because this route's CM already has the ad-spend expenses in it. That is the opposite of the brief and report (section 3). Keep the helper's two modes explicit.

Why by category and not by name: the token link is meant to be forwarded (PW:1821-1824). Names and notes are the team's wording; v5 already shows a client one "Fixed costs" line (v5 profit.js:118-119). Grouping by category means the client sees "Agency fees" exactly when a row with `category = 'agency'` is active in the window, and never otherwise.

The rule in profit/CLAUDE.md for this route ("never cost diagnostics, the margin override, wholesale diagnostics") is not broken by this: fixed costs the brand entered are their own business figures. NOT VERIFIED that the owner wants the fee on a forwardable link; see open questions.

---

## 5. Existing tests and how to run them on Windows

Node here is v24.13.0 (VERIFIED), which has `node:sqlite` and `registerHooks`.

### Tests that cover these functions

| Test | Covers | Run from | Result today |
|---|---|---|---|
| `profit/worker/test-expenses.mjs` | `spread`, `dayValue`, `clean`, `migrateFixed`, and through the real profit worker: `/api/expenses`, `/api/client` `fixed{total,items,ad_total,ad_items}`, `totals` (`ad_expense`, `base_spend`, `mer`, `cm`, `cac`), `/api/hub/drill` `profit.cur.fixed` / `.net` | `profit/worker` | VERIFIED 9/9 passed |
| `account-health/worker/test-clientpost.mjs` | `dailyPost`, `dailyThread` (incl. `cm_ok` on and off), `weeklyPost`, `weekSentence` | `account-health/worker` | VERIFIED 14/14 passed with the stub |
| `account-health/worker/test-clients.mjs` (line 605-616) | who may read and write `/api/expenses` (client own brand only), brandguard on both workers | `account-health/worker` | NOT VERIFIED (not run today) |
| `account-health/worker/test-weekplan.mjs` | `dailyPost`, `weeklyPost` Amazon lines | `account-health/worker` | NOT VERIFIED (not run today) |

Not covered by any test (VERIFIED by grep of every `test-*.mjs` in both workers):
- `briefData`, `buildBriefText`, `buildBriefTextV2`, `reportData`, `econDay`, `periodTotals`, `reportHeadline`: none is exported from AH (exports are only `newPaid` AH:1933, `dashNumbers/dashBlocks/dashRange` AH:10863, default AH:10878). `test-strategist.mjs:87` only mocks `briefData`.
- `dayEconomics`, `seriesFor`, `totals`: only indirectly, through `/api/client` in `test-expenses.mjs`.
- `judgeCosts`, `retailMargin`, `shippingMode`: no test at all.
- `/api/profit/:token`: no test.
- `reportBodyHTML`: no test (it is in a single HTML file).

Where new checks would go with the least work:
- `netAfter` / `activeIn`: `profit/worker/test-expenses.mjs`, next to the existing `spread` checks (pure, no DB).
- The new Slack lines: `account-health/worker/test-clientpost.mjs` (pure functions, made-up brand names already in use).
- `briefData` / `reportData`: need either an export or a drive through `AH_APP.fetch` with the SQLite stand-in the way `test-clientpost.mjs` and `test-clients.mjs` already do. Use made-up brands (`brand_alpha`, `brand_beta` are the existing pattern).

### Commands (Git Bash or PowerShell, one per line)

From `profit/worker`:

```
node test-expenses.mjs
```

From `account-health/worker` (anything that imports `src/worker.js` pulls in `standingimg.js`, which imports a `.wasm` file at line 9, so Node needs the stub loader):

```
node --import "file:///C:/Users/wetzl/AppData/Local/Temp/claude/9f48e8c06c8fed48/1cf62ce6-88b8-426a-9504-f0dad090de1d/scratchpad/stubwasm.mjs" test-clientpost.mjs
node --import "file:///C:/Users/wetzl/AppData/Local/Temp/claude/9f48e8c06c8fed48/1cf62ce6-88b8-426a-9504-f0dad090de1d/scratchpad/stubwasm.mjs" test-clients.mjs
```

- VERIFIED. Without `--import`, `test-clientpost.mjs` crashes at load.
- VERIFIED. The stub exists (243 bytes) and maps any `.wasm` import to an empty `Uint8Array`.
- VERIFIED. account-health tests that import `src/worker.js`: `test-agency`, `test-alerts`, `test-clientpost`, `test-clients`, `test-dashrange`, `test-ideas`, `test-requests`, `test-scorecard`. In profit: `test-expenses`, `test-shopify-webhooks` (no stub needed there; `test-expenses.mjs` ran clean without it).
- The scratchpad can be cleared by a reboot. If the stub is gone, it is four lines: `registerHooks` from `node:module` with a `resolve` that short-circuits specifiers ending in `.wasm` to `data:text/javascript,export default new Uint8Array(0);`.
- PowerShell 5.1: use `;` not `&&` between commands.

---

## Open questions for the owner

1. Which rows turn the line on: any active `p_expense` row, or only rows that are NOT "counts as ad spend"? (A brand with only an ad-spend expense has no fixed costs in the usual sense.)
2. In the brief and reports, should the new number equal P&L's Net profit to the cent? That needs subtracting the ad-spend expenses too, because brief and report CM do not include them today. The alternative is to leave that existing mismatch alone and subtract only the fixed pile.
3. Should the brief and report CM itself start including "counts as ad spend" expenses, the way P&L does? That changes an existing client-facing number and is a bigger call than this task.
4. Wording of the client-facing line: "Net profit after fixed costs", or something plainer? And one line of explanation under it, the way `CM_WORDS` explains contribution margin.
5. Daily line: a monthly cost divided by the days makes every single day look worse by the same amount. Show it on the day, or only on the month-so-far block and the weekly and monthly reports?
6. On the forwardable client profit link, is it fine for the agency fee to appear as its own "Agency fees" line when someone has entered it, or should the client link show one "Fixed costs" total like v5 does?
7. Report page: should the new tile sit in the top four (replacing one), or under "More detail" where a simple insert lands it?
8. Which brief format is live (`briefFormat` setting, `v1` by default in code)? It decides which of the two text builders matters; the client post is the same either way.
9. The first send after shipping is client-facing in every brand that has expenses entered. Ship behind a setting (off by default) and preview first, or ship on?
