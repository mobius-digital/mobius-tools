# The profit worker and the contract between the screens and the engine (round 16, 2026-11-25)

Read only. Nothing was edited, deployed or called. Never commit this file (the repo is public).
Source: the copy of main in the scratchpad (`mainread`). No live route was called, so every size and
timing below is worked out from the code, not measured on the wire. Those are marked ESTIMATE.

Short names: PW = `profit/worker/src`, AH = `account-health/worker/src`, v5 = `profit/v5`.
Marks: VERIFIED = read in the code today, with file and line. ESTIMATE = worked out from the code.
ASSUMED = not checked.

## The answer in ten lines

1. The new screens use about 80 of 605 route paths. The other 87% is weight the new engine does not need to carry.
2. There is no contract. No version, no schema, no list of fields. 513 of the 669 generated route rows have no note.
3. The same idea has a different name on each route: a brand is `act_id` on one worker and `id` on the other; a list
   is `accounts`, `brands`, `rows` or `items`; money in is `sales`, `revenue` or `rev`.
4. Store revenue is typed out by hand in at least 12 places, with two different formulas. One counts returns, one does not.
5. The channel split (Meta, Google, email, the rest) is built twice, by two functions that do not agree on the inputs.
6. Seven screens ask for every brand's numbers to read one brand's row. Six screens make one call per brand.
7. Caching is weak in both directions: the worker keeps answers only in one machine's memory and wipes all of them
   on any save by anyone; the browser keeps answers per page, so two tabs of one section fetch the same address twice.
8. Only 2 of about 150 profit routes take a page size. The rest send the whole list every time.
9. The money model itself is good and carefully written. Keep the formulas and the comments. Move them to one place.
10. The new engine needs about 30 read routes and one write door, versioned, with one envelope and one glossary.

## 1. What is there, measured

### The profit worker

| Thing | Count | How I know |
|---|---|---|
| Source files | 19, 11,093 lines | `wc -l PW/*.js`. VERIFIED |
| Biggest files | worker.js 2,993, hub.js 1,580, studio.js 1,196, amb.js 870, season.js 811, brandguard.js 747 | same |
| Route paths | about 153 (140 exact `path ===`, 13 pattern, 4 prefix groups) | grep of PW, and the generated list AH/routes.js says profit 153. VERIFIED |
| Paths it only forwards to the other worker | 27 | `PROXY_PATHS`, PW/worker.js:41-75. VERIFIED |
| Database calls typed in code | 451 `env.DB.prepare` | grep count. VERIFIED |
| Timers | 0 | no `[triggers]` in wrangler.toml. VERIFIED |
| Tables it makes itself at run time | 10 `CREATE TABLE IF NOT EXISTS` inside request code | grep. VERIFIED |
| Test files | 8 `test-*.mjs` | `ls profit/worker`. VERIFIED |

Both workers together: the generated list (AH/routes.js, built 2026-11-25) has 669 rows, 605 distinct
worker plus path pairs: account-health 516 rows, profit 153. By method: GET 354, POST 224, PUT 44, DELETE 9,
prefix groups 38. VERIFIED by loading the file. Round 15 counted 660 paths by a different rule; same picture.

### How one request travels (PW/worker.js:1769-1775, 2168-2200)

1. Any save clears the whole answer memory (`bumpMemo`, line 1771).
2. Old brand ids are rewritten to new ones (`normalizeBrandIds`).
3. `guardBrands` (PW/brandguard.js:726) works out who is asking. In production the profit worker holds no signing
   key, so it asks the other worker `/api/me` through a service binding and keeps the answer 60 seconds
   (PW/worker.js:138-152). It then reads 1 to 5 rows from the `settings` table to find the person's brands.
4. `handle` is one long list of `if (path === ...)` checks. `authKind` runs again and reads the demo password
   row from `settings` on every signed-in call (PW/worker.js:177).
5. For a teammate limited to some brands, the finished answer is parsed, every object with an `act_id` outside
   their list is dropped, and the answer is turned back into text (PW/brandguard.js:742-746).
6. A client login is checked against an allow list of routes first (`CLIENT_RULES`, brandguard.js:218).

VERIFIED by reading each line named.

### What the new screens call

| Thing | Count | How I know |
|---|---|---|
| v5 code | 153 .js files, 1.59 MB of source, 144 page files | `find`, `wc -c`. VERIFIED |
| `api(` call sites | 177 | grep. VERIFIED |
| Distinct route paths | about 80 (59 account-health, 21 profit) | my grep found 88 raw strings; after comments and trailing dots it matches round 15's 80 |
| Page files that call a worker | 85 | grep. VERIFIED |
| Call sites that go to account-health | 105 of 177 | grep `worker: 'ah'`. VERIFIED |
| Page files that call BOTH workers | 19 | grep. VERIFIED |
| Most used paths | /api/overview 17 mentions, /api/hub/paid 15, /api/brands 14, /api/requests 13, /api/season/war 12, /api/hub/creative 12, /api/customers 12 | grep. VERIFIED |
| Writes | settings, brand rules, goals, ask settings, ask, expenses, costs, actions, my prefs, TikTok start | round 15, spot checked |

Two corrections to round 15:
- `POST /api/costs/sheet` DOES exist in this copy of main (PW/worker.js:2798, PW/costs.js:348, and it is on the
  client allow list at brandguard.js:247). Round 15 said it would 404. v5/STATUS.md says the DEPLOYED worker is
  older than the page, so it may still fail live. ASSUMED, not called.
- `GET /api/assets/footage` is named in v5/pages/library/footage.js:5 as "the route it needs". No worker has it.

### The same path on both workers

Three paths are answered by both workers (VERIFIED from the generated list): `/api/overview`, `/api/ad-creatives`,
`/api/ad-video`. `/api/overview` means two different things:
- profit: `{ days, from, to, accounts: [store money per brand], kind }` (PW/worker.js:2205-2298)
- account-health: `{ accounts: [Meta account health] }` (AH/worker.js:10145)

Which one you get depends on a `worker:` option the page passes. Nothing in the address says which.

## 2. What is wrong, and what it costs

### 2.1 No contract at all (HIGH, clarity and safety)

- No version in any address. No schema. No field list. 513 of 669 route rows carry an empty note. VERIFIED.
- The only description of an answer is the code that builds it. A page learns the shape by trying.
- Proof it already bites: v5/STATUS.md lists ten real-data mismatches found in one day. Examples, all VERIFIED
  in STATUS.md lines 28-48: the overview row has no goal fields so three pages quietly used the wrong goal;
  two pages counted suggestions by a field the rows do not have; a brand with no store came back as
  `revenue: 0` and the page drew $0 and 0.00x.
- Pages defend themselves with guesses: `ov.accounts || ov.brands` (v5/pages/home/index.js:88),
  `cur.sales ?? cur.revenue`, `cur.spend ?? cur.ad_spend` (v5/pages/brand-settings/goals.js:226),
  `r.rules || r` (v5/data.js:193). VERIFIED.
- Cost: every new page is a research job, and a worker change can break a page with no error.

### 2.2 One idea, several names (HIGH, clarity)

| Idea | Names in use | Where |
|---|---|---|
| The brand's id | `act_id` (profit, 111 mentions in v5), `id` (account-health /api/brands), `brand_id` (22 mentions), `act` in the address | grep of v5. VERIFIED |
| A list of brands | `accounts` (overview), `brands` (hub routes, 58 reads in v5), `rows` (36), `items` (15) | grep `.x ||` in v5 pages. VERIFIED |
| Money in | `sales` (overview, client), `revenue` (hub), `rev` (hub internals), `tw_sales`, `total_sales`, `net_sales` | PW/worker.js:517, PW/hub.js:1123 |
| The period totals | `window` (overview), `totals` (client), `m` (hub paid) | PW/worker.js:2274, 2338 |
| The period asked for | `days`, `from` and `to`, `month`, `start` | 25 `days=`, 52 `from=`, 5 `month=`, 3 `start=` in v5 pages. VERIFIED |
| Errors | `{ error: text }` with a status, 240 places in PW; a crash sends the raw exception text with 500 | PW/worker.js:2989 |

`days=7` means "7 days ending yesterday in the brand's own time zone" on profit (PW/worker.js:2189-2195).
The browser works out `from` and `to` in the PERSON's time zone (v5/data.js:229-238). Near midnight the two
disagree by a day. VERIFIED in code, not seen live.

### 2.3 Store revenue is typed by hand in at least 12 places, with two formulas (HIGH, wrong numbers)

The careful definition is in PW/worker.js:444-462 and 481-528: revenue = `netSales` (returns already taken off),
falling back to `totalSales`, minus `totalNetTaxes`. The comment records a real bug where shipping was counted
twice and every revenue figure read 4 to 13% high. VERIFIED.

The same sum is typed again, not imported:

| Place | Formula | Feeds |
|---|---|---|
| PW/worker.js:482-491 `dayEconomics` | netSales, else totalSales, minus tax | Overview, Client, Plan, Forecast, Season |
| PW/hub.js:1096, 1115 `channelRows` | netSales only, no fallback, minus tax | /api/hub/paid?platform=all |
| PW/hub.js:1270-1273 `storeRoll`, 1302 `emailFrom` | netSales only, minus tax | /api/hub/store, /api/hub/email |
| PW/hub.js:147 `movedMany`, 228 `yesterdayMany`, 1484-1512 `commandMany` | **totalSales** (before returns) minus tax | What moved, Yesterday, the agency command page |
| AH/worker.js:2017, 2412-2420, 3771 | netSales else totalSales, minus tax | series, brief, reports |
| AH/moved.js:43 | **totalSales** minus tax | the 8am Slack post |
| AH/alerts.js:129, automations.js:523, checknow.js:82, lookups.js:342 | netSales else totalSales, minus tax | alerts, automations, the free lookups |

So on a day with returns, the command page and "what moved" show a higher revenue and a higher MER than Home
for the same brand and day. And a brand whose `netSales` row is missing shows revenue on Home and nothing on
the store and email pages. VERIFIED in code. The size of the gap on real data: not measured.

### 2.4 MER is not the same number on every route (HIGH, wrong numbers)

- In `seriesFor` (PW/worker.js:551-552) custom expenses marked "counts as ad spend" are added to spend, so
  MER, new-customer MER, CAC and contribution margin on Overview and Client include them.
- `channelRows` reads raw `blendedAds` (PW/hub.js:1096, 1119). The three "moved, yesterday, command" readers
  also read raw `blendedAds`. So a brand with an agency fee or creator cost booked as ad spend has two MERs.
- Cost rules (the brand's own product and shipping cost) are applied in `dayEconomics` and again, separately
  loaded, at PW/hub.js:737 and 1413. Two code paths to keep in step.

VERIFIED in code.

### 2.5 The channel split is built twice (MEDIUM, wrong numbers)

- `channelsFor` (PW/worker.js:564-592) rides on /api/overview: Meta, Google, TikTok, Pinterest, email, rest.
  No Amazon. Attribution model fixed to `lastPlatformClick`.
- `channelRows` (PW/hub.js:1091-1123) rides on /api/hub/paid?platform=all: adds Amazon, takes a `model` switch,
  carries the platform's own figure beside the credited one.
- v5 uses both: All platforms > Side by side reads the overview one (v5/pages/platforms/side-by-side.js:39-42),
  Home reads the hub one (v5/pages/home/index.js:294). Two pages, one question, two sums.

### 2.6 ROAS and attribution: the rule is right, the labelling is loose (MEDIUM, clarity)

- Rule (good): spend and delivery come from the platform, credited sales come from Triple Whale, default model
  `lastPlatformClick` (PW/hub.js:3-11, AH/worker.js:1554). 20 account-health files name that model.
- The hub routes say which model they used (`model`, `model_label`) and return the platform's figure beside it.
  /api/overview channels and /api/series say it in a different field (`attributed`, `attribution`). Other
  routes say nothing.
- "ROAS" (credited sales over one platform's spend) and "MER" (all store sales over all spend) are both
  returned as bare numbers named `roas` and `mer`. 24 lines in 13 v5 page files divide sales by spend
  themselves instead of using the worker's number. VERIFIED by grep.
- Every store number assumes Triple Whale rows (`tw_daily`, `tw_ad_attr`). There is no "source" field, so a
  Shopify-first number later would be a silent change of meaning.

### 2.7 Pages that fetch everything to read one row (HIGH, speed)

Seven brand-level screens call `/api/overview?days=7&cmp=none&series=0` and then pick one brand out of the list:
Home, This month > Pace, Plan, Profit, Weeks, All platforms > Side by side (with series ON), and the agency
Today page (which does need all brands). VERIFIED: v5/pages/home/index.js:295, month/pace.js:26, plan.js:48,
profit.js:22, weeks.js:22, platforms/side-by-side.js:33.

What that costs per call on the worker (PW/worker.js:2216-2292): for EVERY active brand, one `tw_daily` read,
one `daily_insights` read, one cost rules read, one expenses read, back to the first of the month. With 10
brands that is about 44 database reads to show one brand. When the window includes today it adds one live
Triple Whale call per brand (line 2267). ESTIMATE for the count; the loop is VERIFIED.

Why the page does it: the single-brand route `/api/client` does not return what the brand has connected,
its email tool or its cost health. Those only exist on the all-brands row.

### 2.8 One call per brand (MEDIUM, speed and cost)

| Screen | What it does | Where |
|---|---|---|
| Black Friday > Pace (agency) | 2 calls, then one `/api/season/war?act=X&live=1` per brand. Each of those makes a live Triple Whale call | v5/pages/a-black-friday/pace.js:163 |
| Creators > By brand, To review | one `/api/trybe...` per brand | a-creators/to-review.js:21-31, by-brand.js:127 |
| Google > Search terms (agency) | one `/api/google/ads-terms` per brand | a-google/search-terms.js:94 |
| Google > Suggestions (agency) | one `/api/leaks?days=30` per brand | a-google/suggestions.js:13 |
| Settings > How we run ads | one `/api/brand/rules` per brand | a-settings/how-we-run-ads.js:65 |
| Today > Meta or Google detail | one `/api/series` or `/api/google/ads` per spending brand | a-today/_more.js:47 |

VERIFIED. With 10 brands each of these is 10 to 12 requests, each paying the sign-in check again. A sold
agency with 40 brands makes 40. Workers also cap sub-requests per call, which the hub code already notes
(PW/hub.js:70-73).

A related waste: reading one brand's goal fetches the whole brand list (v5/data.js:193), which is
`SELECT *` from brands plus every connection row with its settings and last error (AH/brands.js:123-130).
The app start already fetched that same list (v5/app.js:22).

### 2.9 Payload size and missing page sizes (MEDIUM, speed)

- Only 2 routes in the profit worker read a `limit` (PW/amb.js:778, PW/discord.js:324). No route has a
  cursor or a page number. VERIFIED by grep.
- `/api/hub/creative` returns every ad with spend in the window, with about 30 fields each, no cap
  (PW/hub.js:1172-1175). 12 mentions in v5.
- `/api/overview` with the series on sends, per brand: three totals blocks of about 30 fields, up to 100 days
  times 7 fields, the same again for the compare period, a 60 point line, the channel split, plus the Slack
  channel ids and the report settings. About 25 to 30 KB a brand, so about 250 to 300 KB for 10 brands.
  ESTIMATE from the field list at PW/worker.js:2270-2292, not measured.
- `/api/client` sends about 27 fields a day (PW/worker.js:516-527). 180 days is about 100 KB. ESTIMATE.
- Change log pages ask account-health for `limit=2000` in one go (5 call sites in v5). VERIFIED.
- Three Customers pages call the exact same address (`/api/customers?...&months=12&days=90`), each paying the
  full build (v5/pages/customers/ltv.js:138, repeat.js:167, buy-next.js:160).

### 2.10 Caching (MEDIUM, speed and money)

On the worker:
- One small memory store per running copy of the worker (PW/memo.js). Used in 3 places only: overview 90
  seconds, the buyer list 20 seconds, the command page 180 seconds. VERIFIED.
- Its own comment says the Cache API does nothing on the current address (memo.js:2). A new copy starts empty.
- Any non-GET request from anyone clears all of it (PW/worker.js:1771), including a client opening a share link.
- No `Cache-Control` or ETag on any data answer. Every tab switch is a full rebuild.

In the browser:
- v5 keeps the last answer per PAGE in IndexedDB (key = view, brand, tab, dates; v5/data.js:118-121) and
  repaints from it. This is good and should stay.
- But the key is the page, not the address. Two tabs that read the same address fetch it twice.
- Some settings have no worker home yet and are saved only on the device ("every agency setting that has no
  worker key yet", v5/data.js:156-158). They do not follow the person to a phone. VERIFIED.

### 2.11 Sign-in and access are done three ways (HIGH, safety and audit)

- Four kinds of caller in one function: an admin key, a locally signed session, a demo password hash, and a
  session vouched for by the other worker (PW/worker.js:167-183).
- Roles are settings rows, not tables: `allowedEmails`, `userRoles`, `userBrands`, `clientUsers`,
  `demoPasswordHash`. "Anyone not listed is an admin" (PW/worker.js:186-203). VERIFIED.
- Brand access for a teammate is enforced by FILTERING THE ANSWER after it is built, by looking for `act_id`
  keys (brandguard.js:742-746). A new route that names the brand `id` or `brand_id` would leak. This is the
  reason section 2.2 is a safety issue and not only a tidiness one.
- The owner's email, the agency's domain and one client's brand id are typed in the guard
  (brandguard.js:31-34). A list of client names to skip is typed in the hub (PW/hub.js:186).
- The session token lives in `localStorage` and both workers answer any origin (`Access-Control-Allow-Origin: *`,
  PW/worker.js:89-93).
- A crash returns the raw exception text to the caller (PW/worker.js:2989).
- /api/overview sends each brand's Slack channel ids and report settings to every team caller
  (PW/worker.js:2287-2291); the guard scrubs them for clients only.

### 2.12 The split between the two workers is an accident (MEDIUM, clarity)

- The profit worker forwards 27 paths to the other worker because the old page's `api()` pointed at one
  address (PW/worker.js:41-75; one comment says a route "404s" without it).
- It calls the other worker for the live day and for sign-in. The other worker imports the profit worker's
  cost code (PW/costs.js:26). brandguard.js is the same 747 line file copied into both (VERIFIED identical by diff).
- v5 fixes the address problem by making every call name its worker. 19 pages talk to both to draw one screen.
- Each module gets a different hand-made context object (PW/worker.js:2937-2985): hub gets 14 helpers, expenses
  6, season 9. There is no one way to get "the brand, the window, the caller".
- Schema is made at run time (10 `CREATE TABLE IF NOT EXISTS`, `ALTER TABLE` in 3 files, a `PRAGMA` probe in
  hub.js:845). The migrations folder only covers one feature.

## 3. What is good and must be kept

1. **The money model and its comments.** `dayEconomics` and `totals` (PW/worker.js:444-528, 766-791) are the
   most valuable 150 lines here. The Triple Whale field trap, the tax rule, the shipping rule and the
   rebasing of new versus returning are all written down with the reconciliation that proved them. Port the
   formulas and the comments word for word into ONE module. Do not rewrite them from memory.
2. **The attribution rule** (PW/hub.js:3-11): platform for spend and delivery, the tracker for credited
   sales, the model named in the answer, the platform's own figure beside it, `attr_pending` instead of a false 0.
3. **"Never a zero when it is not known."** `sum()` returns null when no row had a value (PW/worker.js:760-764);
   `no_sales` on a brand with no store. Make this a rule of the new API.
4. **One grouped query for many brands.** `metaMany`, `twPivotMany`, `storeMany` ask the database once for
   all brands (PW/hub.js:70-73, 771). This is the right shape. The per-brand loop in /api/overview is the old one.
5. **The client allow list.** A route not on the list is closed to clients until someone adds it
   (brandguard.js:218). Keep "closed by default". Replace the answer filter with a query that is scoped.
6. **Money caps on routes that cost AI** per client per day (brandguard.js header).
7. **Token expiry for the store connection** behind one function, `shopToken()` (PW/shoptoken.js).
8. **Share links by long random token**, with revoke, `no-store` and `noindex` (PW/snapshot.js, clientpage.js).
9. **v5's data layer**: one `api()`, paint from the saved copy then refresh, saved copies stamped with the
   person, wiped on sign out, sample mode that never calls a worker, one `setting()` door (v5/data.js).
10. **The 8 offline test files** for costs, expenses, the store webhooks and tokens. They pin the money maths.
11. **The costs and expenses design** (PW/costs.js, expenses.js): rules by date, "no rule means nothing changes".

## 4. What a small, versioned, documented API would be

One worker, one address, `/v1/...`. One file that lists every route with its input and its answer shape,
and the docs page is generated from that file. A route that is not in the file does not exist.

**One envelope for every answer**
```
{ "data": ..., "meta": { "as_of": "...", "window": { "from", "to", "tz" }, "source": "shopify|triple_whale",
  "attribution": "last_platform_click", "partial": false, "next": null } }
{ "error": { "code": "not_connected", "message": "plain words", "request_id": "..." } }
```

**One glossary, used in every route**
- `brand_id` everywhere. Never `act_id`, `id` or `act`.
- `revenue` = store sales after returns, before tax. One function. `revenue_source` says where it came from.
- `spend` = platform spend. `spend_all` = spend plus costs the customer marked as ad spend.
- `mer` = revenue over spend_all. `roas` = credited sales over one platform's spend, and it always travels
  with `attribution`. A page never divides.
- A number that is not known is `null`. Never 0.
- `from` and `to` only, whole days in the brand's time zone. The server returns the window it really used.
- Lists: `limit` and `cursor` on every one. Default 50.

**About 30 reads instead of 605 paths** (each takes `brand_id` or `brand_ids`, so there is never one call per brand)

| Group | Routes |
|---|---|
| Who and what | `GET /v1/me`, `/v1/brands` (light list), `/v1/brands/{id}` (goals, rules, connections), `/v1/settings` |
| Store money | `/v1/store/summary?brand_ids=`, `/v1/store/days`, `/v1/store/products`, `/v1/store/customers`, `/v1/store/plan` |
| Paid | `/v1/paid/summary?platform=`, `/v1/paid/days`, `/v1/paid/campaigns`, `/v1/paid/ads` (paged), `/v1/paid/creatives?ids=` |
| Channels | `/v1/channels` (ONE split, replaces both of today's) |
| Email, site, search | `/v1/email/summary`, `/v1/site/summary`, `/v1/search/terms` |
| Suggestions and changes | `/v1/suggestions`, `/v1/changes` (paged), `/v1/live?brand_ids=` |
| Work | `/v1/cards`, `/v1/cards/{id}`, `/v1/requests`, `/v1/my-work`, `/v1/meetings`, `/v1/calendar` |
| Reports and links | `/v1/reports`, `/v1/links` |
| Costs | `/v1/costs`, `/v1/expenses` |
| Assistant | `/v1/ask`, `/v1/ask/usage` |

**One write door.** `POST /v1/actions { kind, brand_id, target, change, why }` returns an action with an id,
a preview and an undo. Ads, store and email changes all go through it. That is the "one tap" rule and the
change log in one place. Settings and plain records keep ordinary `PUT`.

**Caching rules in the contract.** Each route declares how long its answer may be kept and what save makes
it stale. Day rows before yesterday never change, so they can be kept for hours. Only `live` is short.

**A page bundle where it pays.** Home and Today may get one `/v1/pages/home?brand_id=` that the server
builds from the reads above, so a phone makes one request. The bundle is a convenience, never the only door.

**Switch back.** The new API reads the same tables. v5 already picks its worker address from one place
(v5/config.js) and has an override. Pointing a page back at the old workers is one setting, as long as a thin
adapter per page maps old names to the new glossary. Build the adapter first, then swap what is behind it.

## 5. What I could not check

- **Real sizes and times.** No live route was called. Every KB and every "about 44 reads" is worked out from
  the code. Measure five addresses in the browser's network tab before trusting them: /api/overview with and
  without series, /api/client 30 days, /api/hub/creative 30 days, /api/brands.
- **How far the two revenue formulas differ on real data.** It depends on each brand's returns. One read-only
  query comparing `netSales` with `totalSales` per brand for last month would say.
- **Which brands, if any, have costs marked "counts as ad spend"**, so whether the two MERs differ today.
- **Whether the deployed profit worker matches this copy of main.** v5/STATUS.md says the costs routes were
  older on the live worker on 2026-11-25.
- **Who else calls the routes.** The assistant, the MCP door and the cron can call any route, so "v5 does not
  call it" does not prove a route is unused. Round 15 says the same.
- **season.js and the other frozen files** were read only where a route passes through them. I did not audit
  their maths.
- **The account-health side of each v5 route** was read for 6 routes (me, brands, accounts, overview, series,
  activities), not all 59.
- **The time zone mismatch** in 2.2 is from reading both sides. I did not reproduce it.
- **The number of active brands.** I used 10 as a round figure for the estimates.
