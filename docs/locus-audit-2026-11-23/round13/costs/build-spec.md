# Brand costs: build spec for what ships today

Written 2026-11-25. Spec only: nothing was edited, deployed, or called on a live system.
This file is under docs/ and must never be committed (public repo). Committed code and tests use made-up brands (`brand_alpha`, `brand_beta`).

Tags: **(V)** = I read that line or file today. **(NV)** = not verified today. **(D)** = a design decision made here, not a fact.

Short names: PW = `profit/worker/src/worker.js`, EX = `profit/worker/src/expenses.js`, CO = `profit/worker/src/costs.js` (NEW), HUB = `profit/worker/src/hub.js`, BG = `brandguard.js` (same file in both workers), AH = `account-health/worker/src/worker.js`, CP = `account-health/worker/src/clientpost.js`, IDX = `profit/index.html`.

## 0. What ships, in one read

1. A brand (or the team) can type a shipping cost rule and a product cost rule with a start date. The two rule types we can compute from data we hold (per order, % of revenue) change profit from their start date. The others are saved and labelled "saved, not applied yet".
2. A product cost sheet (CSV) can be uploaded, checked, and stored per SKU. It is stored, not applied (we hold no order lines).
3. `GET /api/costs` returns everything a Costs page needs, plus a plain "missing" list.
4. Daily Brief, weekly and monthly reports, and the client profit link carry net profit after fixed costs, only when the brand entered a fixed cost and the cost check passes.
5. A brand with no rule and no expense gets byte-identical output everywhere. Section 3 states the test.

Files touched: CO (new), PW, EX, HUB, BG (both copies), AH, CP, IDX (two small render inserts), tests. **Frozen files touched: none.** (V) desk.js, buyer.js, season.js, standing.js, standingimg.js, buyerlist.js, metawrite.js are not on any path below. AH imports frozen modules but is not itself frozen.

Facts this design rests on:
- (V) `p_expense` already holds fixed costs with kinds monthly, once, pct_revenue, pct_spend, per_order, and the agency fee is only a row with `category = 'agency'` that a person typed. EX:35-38, EX:65-79. Nothing inserts one automatically. EX:198-219, EX:56-58.
- (V) Per-order costs are read from Triple Whale daily totals in three hand-kept copies: `dayEconomics` PW:483-527, `briefData` AH:2399-2469, `econDay` AH:3716-3749.
- (V) `GET /api/costs` ALREADY EXISTS (PW:2758-2767): it returns `costHealth()` keys `account, margin_pct, health, shipping, worst, rows` plus `skus`. Old page calls it at IDX:8668, smoke row at `account-health/worker/src/smoke.js:79`. So the new GET is an additive extension of that route, never a replacement.
- (V) Clients may already `GET /api/costs`, `GET/PUT /api/expenses` on their own brand: BG:226-229. Any other method on `/api/costs` is refused with 403 until a rule is added (allowlist, BG:18-19).
- (V) Both workers bind the same D1; AH already imports plain modules from `profit/worker/src/` (`shopifywrite.js:19`, `strategist.js:51`, `atria.js:21`).
- (V) No per-day units metric exists. The sync filter `TW_KEEP` (AH:1877) keeps metric ids matching sales, revenue, spend, cost, orders, shipping, fees, tax and similar; no code reads a units or items metric (grep of both `src` folders, 0 hits). So per item rules cannot be computed per day today.

## 1. Tables

Created lazily by `ensure(env)` in CO, same pattern as EX:32-43 (module flag `ready`, `CREATE TABLE IF NOT EXISTS`, `_reset()` for tests). Also append the same statements to `profit/worker/schema.sql` so tests that load the schema see them. Additive only; no existing table changes. (V) `p_sku_costs` (schema.sql:7-15, no dates) is left alone.

```sql
-- One dated rule for one cost type. Never overwritten in place: a change closes the old row (end_date) and adds a new one.
CREATE TABLE IF NOT EXISTS p_cost_rule (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  act_id       TEXT NOT NULL,
  cost         TEXT NOT NULL,                  -- shipping | product
  rule         TEXT NOT NULL,                  -- per_order | pct_revenue | per_item | weight_tier | zone
  source       TEXT NOT NULL DEFAULT 'typed',  -- typed | sheet | connection
  amount       REAL,                           -- money, or the percent for pct_revenue; NULL for table rules
  table_json   TEXT,                           -- weight_tier: [{min,max,amount}]  zone: [{zone,amount}]  (unit in notes)
  start_date   TEXT NOT NULL,                  -- YYYY-MM-DD, first day it applies
  end_date     TEXT,                           -- last day it applies; NULL = still current
  status       TEXT NOT NULL DEFAULT 'on',     -- on | off
  label        TEXT,
  notes        TEXT,
  created_by   TEXT, created_name TEXT, created_at TEXT DEFAULT (datetime('now')),
  updated_by   TEXT, updated_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS p_cost_rule_act ON p_cost_rule(act_id, cost, start_date);

-- Per-product cost, filled by CSV upload. Dated, so a new sheet never rewrites the past.
CREATE TABLE IF NOT EXISTS p_product_cost (
  act_id      TEXT NOT NULL,
  sku         TEXT NOT NULL,
  title       TEXT,
  unit_cost   REAL NOT NULL,
  start_date  TEXT NOT NULL,                   -- the date this sheet's numbers take effect
  source      TEXT NOT NULL DEFAULT 'sheet',   -- sheet | connection | typed
  batch       TEXT,                            -- one id per upload, so one upload can be listed or removed as a unit
  filename    TEXT,
  uploaded_by TEXT, uploaded_name TEXT, uploaded_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (act_id, sku, start_date)
);
CREATE INDEX IF NOT EXISTS p_product_cost_act ON p_product_cost(act_id, start_date);
```

Notes:
- (D) Two tables, not the five in `tw-costs-and-model.md` section 5.2. Sources, actuals and the daily ledger wait for order-level data (section 7).
- (D) Emails live only in `created_by` / `uploaded_by` and never leave the worker; the view uses `created_name` (same rule as EX:86-91, EX:159-161).
- (D) Payment fees and handling get no rule today. Their source is reported, not edited (section 2).

## 2. Routes on the profit worker

All in CO as `handleCosts(ctx)`, wired in PW next to the expenses block (PW:2902-2908) with the same context: `{ path, url, request, env, json, accountsFor: () => accountsFor(false), email: await sessionEmail(env, request), client: clientScope(request), ... }`. `brandOk(act)` is copied from EX:184-190: unknown brand or `all` is 404; a client whose scope does not hold the brand is refused even if brandguard let it through.

Brandguard (BG:226 block, BOTH copies, byte-identical, checked by `test-clients.mjs:111`) (V):
```js
R('GET', '/api/costs'),            // already there
R('PUT', '/api/costs'),            // new
R('DELETE', '/api/costs'),         // new
R('POST', '/api/costs/sheet'),     // new
```
Default `act = 'need'` means the brand comes from `?act=` or the JSON body `act` and must be one of the client's brands; `all` is refused (BG:20-22). That is the same rule `/api/expenses` runs under. After adding routes, rebuild `account-health/worker/src/routes.js` (generated; `account-health/CLAUDE.md:1168`) and run `node test-smoke.mjs`. (NV) the generator's file name; I did not open it.

### 2a. GET /api/costs?act=&days=

Keep the existing handler and its keys exactly (PW:2758-2767). Spread one new object in after them:

```js
return json({ ...r, skus, ...(await costsPage(env, acct, { sources: () => costSources(env, acct), rows: r.rows })) });
```

`costsPage` (in CO) calls `ensure(env)` and adds these keys only. None collides with an existing key ((V) existing keys listed in section 0; `shipping` stays the diagnostic).

```jsonc
{
  "currency": "USD",
  "fixed": {                                  // from p_expense, same view as GET /api/expenses (EX:160-161)
    "items": [ { "id": 3, "name": "...", "category": "agency", "kind": "monthly", "amount": 4000, "start_date": "...", "end_date": null, "is_ad_spend": false, "added_by": "..." } ],
    "active": 2,                              // rows active today that are not "counts as ad spend"
    "month_total": 5200.00,                   // spread(items, month start, yesterday, rows).total
    "categories": [...], "kinds": [...]       // EX CATEGORIES, KINDS
  },
  "shipping_rules": {
    "rules": [ { "id": 7, "rule": "per_order", "source": "typed", "amount": 6.5, "start_date": "2026-11-01", "end_date": null, "status": "on", "applied": true, "label": "...", "added_by": "..." } ],
    "in_use": { "source": "locus", "rule_id": 7 },          // or { "source": "triple_whale" } or { "source": "none" }
    "last30": { "from": "...", "to": "...", "tw": 812.40, "used": 1105.00, "charged": 1320.00, "orders": 170 }
  },
  "product_cost": {
    "rules": [ ... same shape, cost = product ... ],
    "in_use": { "source": "triple_whale" },                 // locus | triple_whale | flat_margin | none
    "sheet": { "skus": 148, "start_date": "2026-11-25", "filename": "costs.csv", "uploaded_by": "...", "uploaded_at": "...", "applied": false },
    "coverage": { "days": 30, "days_with_cost": 30, "skus_on_file": 148 },
    "last30": { "tw": 9100.00, "used": 9100.00 }
  },
  "payment_fees": { "source": "triple_whale", "last30": 512.20, "editable": false },   // triple_whale | none
  "handling":     { "source": "triple_whale", "last30": 0 },
  "margin_override": 0.62,                    // or null; when set, rules are shown but profit uses the flat margin (PW:510)
  "choices": { "costs": ["shipping","product"], "rules": { "shipping": [...], "product": [...] }, "applied_today": ["per_order","pct_revenue"] },
  "missing": [ "No shipping cost: customers paid $1,320 for delivery in the last 30 days and nothing is counted against it. Add what an order costs to ship." ]
}
```

`missing` is plain sentences, built only from absences (the standing rule: flag what is missing, never what is surprising; `profit/CLAUDE.md` fulfilment rule). Exact conditions, each adds one line:

| Condition | Line |
|---|---|
| `fixed.active === 0` | "No fixed costs entered, so net profit cannot be shown. Add rent, team, software or any fee you pay." |
| last-30 shipping charged > 0, TW shipping cost <= 0, no applied shipping rule | the sentence in the sample above, with the brand's own figure |
| last-30 `cogs` null on every day, no applied product rule, no flat margin | "No product cost: add what your products cost, as a percent of revenue or per order, or upload a cost sheet." |
| last-30 `fees` null on every day | "No payment fees counted. They come from Triple Whale today; set them there." |
| a rule with `applied: false` is the only rule for its cost | "Your <rule name> rule is saved. It will be used once Locus reads each order's items, weight and country. Until then <source in use> is used." |
| per_order rule and N > 0 days in last 30 with no order count | "N days had no order count, so the per order rule could not be used on them." |
| sheet on file | "Your cost sheet (148 products) is saved. It is not used in profit yet: that needs each order's items." |
| `margin_override != null` and any rule on | "A flat margin of 62% is set, so profit uses that. The rules below are shown for reference." |

### 2b. PUT /api/costs  (one rule)

Body `{ act, rule: { id?, cost, rule, amount, table, start_date, end_date?, status?, label?, notes? } }`.

`cleanRule(x)` returns `[error]` or `[null, clean]`, modelled on EX:164-178:
- `cost` in `shipping | product`; `rule` in the allowed list for that cost (shipping: all five; product: `pct_revenue`, `per_order`, `per_item`).
- `per_order`, `per_item`, `pct_revenue`: amount is digits and a dot only, finite, >= 0; percent <= 100; money <= 1e7. A non-number is refused (never stored as NaN).
- `weight_tier`: `table` is 1 to 40 rows `{min, max, amount}`, min < max, no overlap. `zone`: 1 to 60 rows `{zone, amount}`, zone is 1 to 40 chars.
- `start_date` YYYY-MM-DD required; `end_date` empty or >= start.
- `source` is always written as `typed` by this route. `sheet` and `connection` are written only by their own code paths.

Write rules:
- No `id`: if an open rule (`end_date IS NULL`, `status = 'on'`) exists for the same `act_id + cost` with an earlier start, close it (`end_date = day before the new start`) and insert the new row, in one `DB.batch`. If the open rule starts on or after the new start, answer 400 "A rule already starts on or after that date. Edit or remove it first."
- With `id`: update that row only when `WHERE id = ?1 AND act_id = ?2` matches (an id from another brand changes nothing and answers 404). Only `amount`, `table_json`, `start_date`, `end_date`, `status`, `label`, `notes` may change.
- At most 40 rules per brand.
- After the write: refresh that one brand's `p_cost_health` row so the cm_ok gate follows the new rule at once. Split the upsert out of `refreshCostHealth` (PW:1683-1701; the upsert is at PW:1690) into `saveCostHealth(env, acct)` and pass it in as `ctx.rehealth`.
- Answer `{ ok: true, ...costsPage }` so the page repaints from one response.

### 2c. DELETE /api/costs?act=&id=

`DELETE FROM p_cost_rule WHERE id = ?1 AND act_id = ?2`. 404 when nothing matched. Then `ctx.rehealth`, answer `{ ok: true, ...costsPage }`. With `&sheet=<batch>` instead of `id`: `DELETE FROM p_product_cost WHERE act_id = ?1 AND batch = ?2`.
(D) Delete is real because a typed rule is the brand's own estimate; the audit trail is the closed rows a normal change leaves behind.

### 2d. POST /api/costs/sheet

Body `{ act, csv, start_date, filename?, dry_run? }`. `dry_run` defaults to **true**; only `dry_run: false` writes.

`parseSheet(csv)` is pure (exported for tests):
- Limits: text <= 300 KB, <= 2,000 data rows, else 400 with a plain reason.
- Strips a BOM, accepts comma, semicolon or tab, handles quoted fields with doubled quotes.
- Header match, case and spacing ignored. SKU column: `sku`, `variant sku`, `variant_sku`. Cost column: `cost`, `unit cost`, `unit_cost`, `cost per item`, `cogs`. Optional title: `title`, `name`, `product`. Missing SKU or cost column = one error, no rows. (NV) that Shopify's product export names these columns "Variant SKU" and "Cost per item"; check one real export before telling a client to upload it as is.
- Per row: SKU trimmed, 1 to 80 chars, `*` allowed as the brand-wide fallback; cost has currency signs and thousands commas removed, must be a finite number >= 0 and <= 1e6. A repeated SKU keeps the last row and is reported.
- Returns `{ rows: [{line, sku, title, unit_cost}], errors: [{line, reason}], duplicates: n }`.

Answer (both modes): `{ ok, dry_run, rows_read, rows_ok, rows: first 50, errors: first 100, duplicates, start_date, applied: false, note: "Saved costs are not used in profit yet: that needs each order's items." }`.
When `dry_run: false` and `rows_ok > 0`: `INSERT ... ON CONFLICT(act_id, sku, start_date) DO UPDATE` in `DB.batch` chunks of 100 statements, one `batch` id for the upload (so re-sending the same sheet replaces, never adds). 2,000 rows = 20 subrequests. `start_date` is required and must be a date.

## 3. How a rule changes the money model, and the safety property

### 3a. What can be computed today

| Rule | Needs | Today |
|---|---|---|
| per order | orders per day (`totalOrders`, in `tw_daily`) (V) PW:512 | **Applied** |
| % of revenue | revenue per day (`sales` = total sales minus tax) (V) PW:493 | **Applied** |
| per item | units per day or per order. Not held. (V) section 0 | Stored, applied when order-level data exists |
| weight tier table | each order's weight. Not held. (V) `profit/CLAUDE.md`: no order lines stored | Stored, applied when order-level data exists |
| country / zone table | each order's ship-to. Not held. | Stored, applied when order-level data exists |
| per-product cost sheet | units per SKU per order. Not held. | Stored, applied when order-level data exists |

Stored rules are never approximated. `applied: false` rides on each one and the `missing` list says so in words.
(D) `% of revenue` uses `sales`, the same base as the expense kind of the same name (EX:99), so one phrase means one thing.

### 3b. The pure function (CO, no DB, imported by both workers)

```js
export const APPLIED = new Set(['per_order', 'pct_revenue']);
const SRC_RANK = { connection: 3, sheet: 2, typed: 1 };

/** The one rule that prices `cost` on `date`: on, applicable today, started, not ended. Connection beats sheet beats typed, then the latest start, then the newest row. */
export function activeRule(rules, cost, date) { ... }

/** -> null when nothing applies (the caller then keeps Triple Whale's number), else { shipping?, product?, src: { shipping?, product? } }.
 *  day = { sales, orders }. A per order rule on a day with no order count yields nothing for that day. */
export function ruleCosts(rules, date, day) {
  if (!rules || !rules.length) return null;
  const out = {}; let any = false;
  for (const cost of ['shipping', 'product']) {
    const r = activeRule(rules, cost, date); if (!r) continue;
    const a = +r.amount || 0;
    const v = r.rule === 'per_order' ? (day.orders != null ? Math.max(0, +day.orders) * a : null)
            : r.rule === 'pct_revenue' ? (day.sales != null ? Math.max(0, +day.sales) * a / 100 : null) : null;
    if (v != null) { out[cost] = v; (out.src ??= {})[cost] = r.source; any = true; }
  }
  return any ? out : null;
}

/** Read path. A plain SELECT, no ensure(): a missing table is simply "no rules". -> { act: [rows] } */
export async function loadCostRules(env, acts) { ... SELECT * FROM p_cost_rule WHERE act_id IN (...) AND status = 'on' ... .catch(() => ({ results: [] })) }
```

(D) A Locus rule wins over Triple Whale's figure from its start date: the brand typed it on purpose. Switching it `off` or deleting it returns the brand to Triple Whale. The flat margin override still beats everything (PW:510, unchanged).

### 3c. `dayEconomics` (PW:483-527): the exact change

Signature gains one optional last argument: `function dayEconomics(piv, meta, date, marginPct, rules)`.

1. PW:491 `const shipCost = ...` becomes `const twShip = piv.totalShippingCosts?.[date] ?? 0;`
2. Move PW:512 `const orders = ...` up to sit right after PW:494 (`netSales`). The return object's key order does not change.
3. After the moved `orders` line add:
   ```js
   const ov = rules && rules.length ? ruleCosts(rules, date, { sales, orders }) : null;
   const shipCost = ov && ov.shipping != null ? ov.shipping : twShip;
   ```
4. PW:505 becomes `const cogs = ov && ov.product != null ? ov.product : (piv.totalProductCosts?.[date] ?? null);`
5. Replace `return { ... };` with `const row = { ...same literal, same key order... }; if (ov) row.cost_src = ov.src; return row;`

Nothing else in the function changes. When `rules` is undefined, null, empty, or holds no applicable rule for that date, `ov` is null, every expression evaluates exactly as before, and no key is added.

Callers:
| Caller | Change |
|---|---|
| `seriesFor` PW:529-547 | after PW:535 add `const rules = (await loadCostRules(env, [acct.act_id]).catch(() => ({})))[acct.act_id] || [];` pass `rules` at PW:539; return `rules` beside `exp` at PW:546. If `rules` holds an applied shipping rule and `ship.mode === 'uncosted'`, replace `ship` with `{ ...ship, mode: 'measured', source: 'locus', note: 'shipping cost comes from the rule set in Locus' }`. One extra D1 read per call. |
| `seriesRaw` PW:726-736 | same load, pass `rules` at PW:732. Needed so the cost check (`judgeCosts`, PW:1676) grades the costs actually used; otherwise a brand whose only product cost is a Locus rule reads `none` and never gets a profit number. |
| `liveRow` PW:644-651 | add an optional third argument `rules`, pass it through at PW:650. Callers at PW:629, PW:2238, PW:2300 pass the `rules` they already got from `seriesFor` (destructure it at PW:2221 and PW:2286). `HUB:120` passes nothing today (D): today's partial row on the hub live strip stays on Triple Whale's figure until tomorrow's row is stored. |
| HUB:740 and HUB:1418 | add `ctx.loadCostRules(env, acts).catch(() => ({}))` to the `Promise.all` beside `ctx.loadExpenses` (HUB:733 and HUB:1409) and pass `rules[a.act_id]` as the fifth argument of `ctx.econ`. Add `loadCostRules` to the ctx object at PW:2899. |

### 3d. The two copies in account-health

Same guard, same function, imported at the top of AH: `import { ruleCosts } from '../../../profit/worker/src/costs.js';` and `import { spread, activeIn, netAfter } from '../../../profit/worker/src/expenses.js';`.

- `econDay` AH:3716: add a fifth argument `rules`. Compute `orders` first, then `const ov = rules && rules.length ? ruleCosts(rules, date, { sales, orders }) : null;` and use `ov.shipping` / `ov.product` in place of AH:3721 and AH:3723 when present. No new key on the row.
- `reportData` AH:4511: one tolerant read `SELECT * FROM p_cost_rule WHERE act_id = ?1 AND status = 'on'` with `.catch(() => ({ results: [] }))`; pass the list to all three `econDay` calls (AH:4536, AH:4548, AH:4549). The 28-day margin gate then sees the rule with no further change.
- `briefData` AH:2318: the same read once. In the day loop replace AH:2401 and AH:2460 the same way (`sales` and `piv.totalOrders?.[date]` are already in hand). In the 28-day loop at AH:2375 use the rule only when it applies: `const ov28 = rules.length ? ruleCosts(rules, d, { sales: s - (piv.totalNetTaxes?.[d] ?? 0), orders: piv.totalOrders?.[d] ?? null }) : null;` and when `ov28` is not null compute `gp` as revenue minus (product, shipping, handling, fees) with the rule values; otherwise the existing expression, untouched. At AH:2360 `shipMode` reads `costed` when an applied shipping rule exists.
- Cost: one extra D1 read per brief and per report (plus one for `p_expense`, section 4). (V) every D1 call counts against the subrequest budget, `account-health/CLAUDE.md:181-185`.

### 3e. The safety property and the test that proves it

**Property: for a brand with no row in `p_cost_rule`, every response of both workers is byte-identical to the response before this change.**

Why it holds: the only new inputs are `rules` (empty) and, in section 4, `p_expense` rows (handled by presence gates). With `rules` empty, `ruleCosts` is not called, `ov` is null, no key is added, and `shippingMode` is not rewritten.

Tests (section 6, `test-costs.mjs`), all three must pass:
1. **Golden copy.** The test file holds `dayEconomicsV0`, pasted verbatim from PW:483-527 at the commit before this change. Over 2,000 seeded random pivots (every metric present, missing, zero, negative; margin override null and set; meta row present and absent): `JSON.stringify(dayEconomics(piv, meta, d, m)) === JSON.stringify(dayEconomicsV0(piv, meta, d, m))`, and the same with a fifth argument of `undefined`, `null`, `[]`, a rule for a different date range, a rule with `status: 'off'`, and a stored-only rule (`weight_tier`). Needs `export { dayEconomics }` at the bottom of PW ((V) PW has only `export default` today, PW:1747; AH already exports plain functions at AH:1933 and AH:10863, so this is an existing pattern).
2. **Through the real worker.** Seed `brand_alpha` and `brand_beta` with `tw_daily` rows. Capture the response TEXT of `GET /api/client?act=brand_alpha`, `/api/overview`, `/api/hub/drill?act=brand_alpha` and `/api/profit/<token>` (with `generated_at`-style fields absent, these are deterministic). Then: `PUT /api/costs` a shipping rule for `brand_beta` only. Capture brand_alpha again: `assert.equal(before, after)` as strings. Then add a rule to brand_alpha, delete it, capture again: equal to the first capture.
3. **Missing table.** With `p_cost_rule` never created (fresh database, `_reset()`), the same four responses equal a capture taken on the commit before the change (stored in the test as a hash of the string).

## 4. Net profit after fixed costs

### 4a. Two helpers in EX (pure, exported; update the header line EX:23)

```js
/** Fixed-cost rows (not "counts as ad spend") in force at any point in [from, to]. */
export function activeIn(list, from, to) {
  return (list || []).filter(e => e && !+e.is_ad_spend && YMD.test(e.start_date || '') && e.start_date <= to
    && (e.kind === 'once' ? e.start_date >= from : (!e.end_date || e.end_date >= from)));
}
/** -> null when cm is null or no fixed row is active; else { fixed, ad, net, by_category: [{ category, label, amount }] }.
 *  cmHasAd: true when the caller's cm already includes "counts as ad spend" expenses (profit worker), false when it does not (account-health). */
export function netAfter(list, from, to, rows, cm, { cmHasAd = false } = {}) {
  if (cm == null || !activeIn(list, from, to).length) return null;
  const s = spread(list, from, to, rows);
  ... by_category = s.items grouped by category, label from CATEGORIES, amounts rounded to cents, biggest first
  return { fixed: s.total, ad: s.ad_total, net: r2(cm - s.total - (cmHasAd ? 0 : s.ad_total)), by_category };
}
```

(D) The gate is `activeIn`, not `spread().items.length`: a per order or % row gives 0 on a day with no sales and must not make the line flicker (EX:118).
(D) In account-health `net` also subtracts the "counts as ad spend" rows, because brief and report CM do not hold them ((V) AH:2467-2469 and AH:3716-3749 never read `p_expense`). That makes the number equal P&L's Net profit (IDX:8237) up to the known spend-source difference (`spendFor`, AH:2414). (NV) that the two spends agree on every day.
(D) Only category totals leave the worker in these payloads, never row names or notes.

### 4b. Daily Brief payload (`briefData`, AH:2318)

One tolerant read near the cost-rule read: `SELECT * FROM p_expense WHERE act_id = ?1` with `.catch(() => ({ results: [] }))`. Not `loadExpenses`: it runs `ensure()` and the one-time migration (EX:146).

Insert after the `mtd` object closes (AH:2483), before the catch-up block:
```js
if (exp.length) {
  const row = x => ({ date: x.date, sales: x.a.sales, spend: x.a.spend, orders: x.a.orders });
  for (const x of done) { const n = netAfter(exp, x.date, x.date, [row(x)], x.a.cm); if (n) { x.a.fixed = n.fixed; x.a.ad_expense = n.ad; x.a.net = n.net; } }
  const m = netAfter(exp, monthStart, upTo, done.map(row), mtd.cm);
  if (m) { mtd.fixed = m.fixed; mtd.ad_expense = m.ad; mtd.net = m.net; fixedBlock = { by_category: m.by_category, in_posts: (await getSetting(env, 'costsNetInPosts').catch(() => null)) === '1' }; }
}
```
and in the return object (AH:2521-2537) add `...(fixedBlock ? { fixed: fixedBlock } : {})` as the last key.

Fields added, all absent when the brand has no active fixed cost or CM is null:
- `days[].a.fixed`, `days[].a.ad_expense`, `days[].a.net`
- `mtd.fixed`, `mtd.ad_expense`, `mtd.net`
- top-level `fixed: { by_category: [{category, label, amount}], in_posts: bool }`

(D) `costsNetInPosts` (settings key, default off) decides only whether the automatic Slack text prints the line. The brief goes to the client channel as Cole every morning with no person in between ((V) AH:3285-3311, `asUser: true`), and Cole's standing rule is that he sees a client-facing line before it sends. Payload fields and the pages are on from the first deploy; Cole previews with `/api/brief-preview` and sets the key to `1`. The setting is read only for brands that have a fixed cost, so every other brand costs no extra query. This is one flag, not a wait.

### 4c. Daily Brief Slack text

Both builders already compute `cmOk`. `const showNet = cmOk && data.fixed?.in_posts;`
- v1 `buildBriefText`: after AH:2609 add `if (showNet && a.net != null) rowFor('Net profit after fixed costs', a.net, null, fm);`
- v2 `buildBriefTextV2`: after AH:2884 the same line for the day; after AH:2895 `if (showNet && mt.net != null) rowFor('Net profit after fixed costs', mt.net, null, fm);`
- Client thread: in `clientDailyThreadFor` (AH:3380-3391) add to the `day` object `net: data?.fixed?.in_posts ? (a.net ?? null) : null`. In `dailyThread` after CP:122: `if (cm_ok && day.cm != null && day.net != null) L.push(\`• Net profit after fixed costs: *${money(day.net, currency)}*\`);` and after CP:126: `if (cm_ok && day.net != null) notes.push(NET_WORDS);` with `export const NET_WORDS = 'Net profit = contribution margin minus the fixed costs you entered, with monthly costs spread evenly over the days.';` beside `CM_WORDS` (CP:103).

Stored briefs: the `briefs` row keeps the text and data it was sent with ((V) `upsertBrief`, AH:3118; AH:3311). Old rows lack the fields, and the renderers print nothing without them. (NV) whether any page rebuilds an old brief's numbers from live `briefData` rather than the stored row.

### 4d. Report payload (`reportData`, AH:4511)

The same one-line `p_expense` read. Insert after the `!cmOk` strip closes (AH:4555):
```js
const nc = netAfter(exp, start, end, days, cur.cm), np = netAfter(exp, prevStart, prevEnd, prevDays, prev.cm);
if (nc) { cur.fixed = nc.fixed; cur.ad_expense = nc.ad; cur.net = nc.net; }
if (np) { prev.fixed = np.fixed; prev.ad_expense = np.ad; prev.net = np.net; }
```
and in the return (AH:4988-4997) add `...(nc ? { fixed: { by_category: nc.by_category } } : {})`.
`econDay` rows already have `{date, sales, spend, orders}` ((V) AH:3740-3741). `cur.cm` is null when `cmOk` is false, so `netAfter` returns null and nothing shows.

Fields: `totals.fixed`, `totals.ad_expense`, `totals.net`, `previous.fixed`, `previous.ad_expense`, `previous.net`, top-level `fixed.by_category`. No posts flag here: a report is a draft a person reads before pressing Send ((V) AH:5111 refuses to rebuild a sent report).

### 4e. Report text and body

- `weeklyPost`: after CP:196 add `if (t.cm != null && t.net != null) L.push(\`• Net profit after fixed costs: *${money(t.net, currency)}*${p.net != null ? \` (was ${money(p.net, currency)})\` : ''}\`, \`_${NET_WORDS}_\`);`
- `reportHeadline`: after AH:5096 add `if (t.net != null) L.push(\`• *Net profit after fixed costs* ${money(t.net)}${vs(t.net, null, p.net)}\`);`
- `reportBodyHTML`: after IDX:9465 add one entry: `t.net != null ? kpi('Net profit after fixed costs', t.net, money, null, p.net, false, 'Contribution margin minus the fixed costs entered for this brand (rent, team, software, any fee). Monthly costs are spread evenly over the days.') : '',`. It lands under "More detail" because the top four are `kpis.slice(0, 4)` ((V) IDX:9472). This is the smallest old-page change that lets the number show on the report the client opens; `profit/v5` is not touched.
- Narrative: leave `slim()` (AH:5023) alone today, so the model never mentions a number it has no definition for.

Frozen reports: a sent report is `reports.data_json` as stored; it never gains the fields, and every renderer above gates on `t.net != null`. (V) the client archive strips a fixed key list (PW:1944); `fixed` passes through, which is why it holds category totals only.

## 5. Client page: GET /api/profit/:token (PW:1826-1897)

1. PW:1854: destructure `exp` too: `const { rows, margin_pct, exp } = await seriesFor(env, acct, from, to);`
2. After `cmOk` (PW:1864): `const nf = cmOk ? netAfter(exp, from, to, rows, t.cm, { cmHasAd: true }) : null;` (this route's CM already holds the ad-spend expenses, (V) PW:544-545). Add `netAfter` to the EX import at PW:36.
3. In the JSON, right after `waterfall` (PW:1884): `...(nf ? { fixed: { total: nf.fixed, by_category: nf.by_category }, net: nf.net } : {}),`

Rules:
- Both keys are absent unless `cm_ok` is true AND at least one fixed cost is active in the window. Absent, not null, so a brand with no fixed costs gets the same bytes as today.
- The agency fee is not special. It appears as the line "Agency fees" exactly when someone entered a row with `category = 'agency'` that is active in the window, and never otherwise.
- Still never on this route: row names, notes, who added a row, the cost-check verdict, the margin override, the rule list. (V) the route's contract comment, PW:1821-1824.

Page (IDX, the only way this surface can show it): after the Contribution margin row at IDX:2961 add, only when `d.fixed`: one `wRow(label, amount, '', true)` per `by_category` entry, then a "Net profit" row in the same style as the CM row. At IDX:2963 show the existing footnote only when `!d.fixed`; with `d.fixed` show "Net profit is contribution margin minus the fixed costs entered for this business."

## 6. Tests to add

All use `node:sqlite` as D1 and made-up brands, the way `profit/worker/test-expenses.mjs:8-27` does. No real client name, number or email in any committed file.

**`profit/worker/test-costs.mjs`** (new; run `node test-costs.mjs` from `profit/worker`)
1. Byte-identical, golden copy (section 3e test 1).
2. Byte-identical, through the worker (3e test 2).
3. Byte-identical, table missing (3e test 3).
4. `ruleCosts`: per order = orders x amount; % of revenue = sales x pct; orders null gives nothing for that day; a rule not yet started or already ended gives nothing; `off` gives nothing; `weight_tier`, `zone`, `per_item` give nothing; connection beats sheet beats typed; the later start wins among equals.
5. A shipping rule changes `ship_cost`, `gross_profit`, `cm`, `margin` on days from its start date and no earlier day; with a margin override set, `gross_profit` and `cm` do not move.
6. A product rule gives a brand with no Triple Whale product cost a non-null `cm`, and after `PUT` the brand's `p_cost_health` verdict is no longer `none`.
7. `PUT`: bad amount, percent over 100, end before start, unknown rule for the cost, overlapping tiers are each refused with a sentence; a new open rule closes the old one the day before; an `id` from `brand_beta` sent with `act: brand_alpha` answers 404 and changes nothing.
8. `DELETE`: removes only the named brand's row.
9. `parseSheet`: BOM, semicolons, quoted commas, "$1,234.50", header aliases, a missing column, a blank SKU, a negative cost, a repeated SKU, 2,001 rows.
10. Sheet route: `dry_run` default writes nothing (row count unchanged); `dry_run: false` writes; sending the same sheet twice leaves the same row count.
11. `GET /api/costs`: every pre-existing key is still present with the same value as before the change for a brand with no rules; each `missing` line appears under its condition and not otherwise.
12. `/api/profit/:token`: no `fixed` and no `net` when there is no fixed cost; none when the verdict is `broken`; both present with an "Agency fees" line only after an agency row is entered; `net = cm - fixed.total`.

**`profit/worker/test-expenses.mjs`** (extend): `activeIn` (once inside and outside the window, ended, not started, ad-spend rows excluded); `netAfter` returns null with no active row or null cm; a per order row on a zero-order day still counts as active; `cmHasAd` true and false differ by exactly `ad_total`.

**`account-health/worker/test-clientpost.mjs`** (extend; needs the wasm stub loader, see `chain.md` section 5): `dailyThread` prints the net line and `NET_WORDS` only when `cm_ok`, `day.cm` and `day.net` are all set; `weeklyPost` prints it with "(was ...)" only when `t.net` is set; with no `net`, both outputs equal today's strings exactly.

**`account-health/worker/test-costs-brief.mjs`** (new): export `econDay`, `buildBriefText`, `buildBriefTextV2`, `reportHeadline` on the existing export line AH:10863. Checks: `econDay` with no rules equals a pasted `econDayV0` over random pivots (the same golden test for the report chain); with a rule it matches `dayEconomics` on `ship_cost`-driven `cm` for the same pivot; both text builders print the net row only when `data.fixed.in_posts` is true and `a.net` is set, and are string-equal to today's output otherwise.

**`account-health/worker/test-clients.mjs`** (extend near line 600): a client may `PUT`, `DELETE` and `POST .../sheet` on its own brand; 403 on another brand, on `act: all`, and when the query names its brand but the body names another (the same four cases as `/api/expenses`, lines 607-610). The byte-identical brandguard check at line 111 must still pass.

## 7. Deliberately not built today

| Not built | Why | Next step |
|---|---|---|
| Per item, weight tier and zone rules being applied; the product cost sheet being applied | Each needs every order's items, weight and ship-to. Locus stores none. (V) section 0 and `profit/CLAUDE.md` | Read Shopify orders (last 60 days, `read_orders`, already granted) into a `p_order_line` table for one connected store; then a resolver that prices each order and writes a daily total `ruleCosts` can return. |
| Shopify as the revenue source (brands with no Triple Whale) | `dayEconomics` returns null with no `tw_daily` sales (PW:485). Whether ShopifyQL answers with the app's token is unknown: the query page lists a Level 2 protected-data need. (V) `shopify-source.md` section 3 | Wave 0: run `FROM sales SHOW total_sales, taxes, shipping_charges, discounts, orders GROUP BY day SINCE -30d` through the existing `shopifyql()` helper (PW:1040-1059) on one connected store. Read only, no scope change. (NV) whether any store has the app installed. |
| Shopify label cost | Not on the Admin objects (`ShippingLabel`, `Fulfillment` carry no cost). ShopifyQL `shipping_labels` has `shipping_label_costs`, but which labels it covers is not stated, and nothing has been run live. No scope change while the app review is open. (V) `shopify-source.md` sections 2 and 3 | After wave 0 passes: `FROM shipping_labels SHOW shipping_label_costs GROUP BY day` on a store that buys labels in Shopify. If it answers, write it as a `source = 'connection'` shipping rule value per day. |
| ShipStation, ShipBob, Shippo connections | Each needs a credential the client pastes, per brand, and a per-order actuals table. No code exists (grep: 0 hits in `profit/worker/src`). Who ships for each brand is not known. | Cole answers "who ships for each brand" (Yak first). Then ShipStation `GET /shipments` (`shipmentCost`, `orderNumber`) into a `p_cost_actual` table, one brand. |
| Payment fee and handling rules | Triple Whale supplies both today and no brand has asked. Adding two more editors is more surface than need. | When a brand without Triple Whale connects: `FROM fees` in ShopifyQL, then a typed percent plus fixed rule for other gateways. |
| Own pixel, own attribution | Two new app scopes, a protected-data request, a new review pass, permanent upkeep; and it has no bearing on costs. (V) `own-attribution.md` sections 0 and C | Stage 1 only, after the app is approved and installed on one store: read Shopify's order journey fields beside Triple Whale and write down the gap. Half-day first test: does `landingPage` keep `tw_adid`. |
| Costs page in `profit/v5`; home "costs missing" badge | Another session owns that folder. | That session reads `GET /api/costs` (section 2a); the `missing` array is the badge. |
| "Counts as ad spend" expenses inside brief and report CM | It would change a number clients already receive. Today's change only adds a line. | Cole's call, after he has seen net profit in a week of briefs. |
| Net profit in the AI narrative | The model has no definition for it yet. | Add `net` to `slim()` (AH:5023) with one defining sentence in the prompt. |

## 8. Build order and checks before deploy

1. CO + schema + BG (both copies) + `test-costs.mjs` checks 4, 7 to 11.
2. `dayEconomics`, `seriesFor`, `seriesRaw`, `liveRow`, HUB; byte-identical checks 1 to 3 must be green before anything else is touched.
3. EX helpers, `/api/profit/:token`, the two IDX inserts.
4. AH + CP, their tests. `costsNetInPosts` stays unset.
5. Run from `profit/worker`: `node test-costs.mjs`, `node test-expenses.mjs`. From `account-health/worker` with the wasm stub: `test-clientpost.mjs`, `test-clients.mjs`, `test-costs-brief.mjs`, `test-smoke.mjs`.
6. Deploy either worker first: each bundles the shared files, the tables are made on the first `/api/costs` call, and every reader tolerates a missing table.

Open for Cole (none blocks the build):
1. Turn on the net profit line in the automatic daily post (`costsNetInPosts = 1`) after previewing one brief?
2. On the client profit link, "Agency fees" as its own line when entered (built here), or one "Fixed costs" total?
3. Who ships for each brand (decides the first connection).
