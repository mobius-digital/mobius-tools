# Locus backend: efficiency and reliability audit

Round 12, 2026-11-24. Scope: `profit/worker/src` (18 files, 791 KB) and `account-health/worker/src` (97 files, 5.5 MB). Read-only. Nothing was changed, deployed or written to any platform.

How to read this. VERIFIED = I read the code at the line given, or ran a read-only query against the live D1 (`sqlite_master`, row counts, the `settings` run records). UNVERIFIED = a Cloudflare limit quoted from memory of their docs, or a growth estimate. Sizes: S under 2 hours, M under a day, L more. AH = the account-health worker. Round 10 `speed.md` already covers the front end, the missing browser cache and the "one call per page" rule, so this file does not repeat them. It covers what sits behind those calls.

## The short version

Locus works today because there are 12 active brands. Almost every job and every "all brands" page is a loop over brands inside one worker run. Measured on the live database:

- One hourly run used **2,360 of 10,000 subrequests** for 12 brands (`settings.lastHourly`, read 2026-11-24). That is about 200 per brand. At 60 brands the hourly run hits the ceiling. At 500 it needs about 98,000.
- The database is **388 MB** for 12 active brands (D1 `size_after`). D1 stops at 10 GB per database [UNVERIFIED limit]. Straight-line growth passes that near 300 brands.
- The `settings` table is used as a cache. It holds **5,029 rows and 42.6 MB**. Nothing sweeps it.
- The last nightly run had **5 errors** (`settings.lastTrouble = "nightly sync|5"`). The Slack alert for job errors is off unless `jobErrorsToSlack` is set to `on`, and that row does not exist. So nobody was told.
- There is no backup job, no log retention and no outside uptime check for either worker.

None of this needs a rewrite. The numbers already live in D1 and the sync already runs on a schedule. The target shape in section 9 is: a queue message per brand per job, a snapshot table the pages read, one batched endpoint per page, and a tenant id on every row.

---

## 1. Every scheduled handler

Only the AH worker has crons (`account-health/worker/wrangler.toml:9`). The profit worker has none (`profit/worker/wrangler.toml`), so its only background work is `ctx.waitUntil` on a page open (`profit/worker/src/worker.js:1705-1710`). All cron times are UTC. All handlers are in `account-health/worker/src/worker.js:7969-8144`.

### 1.1 `*/5 * * * *` (every 5 minutes), `worker.js:7978-7988`

| Job | What it does | Cost | If it fails | If it runs twice |
|---|---|---|---|---|
| `pulseTick` | Outage monitor for 6 platforms | 36 subrequests measured (`lastPulse`) | `console.log` only | Posts only on a change, safe |
| `socialPostTick` | Publishes scheduled social posts | 33 measured (`lastSocialPost`) | `.catch(() => {})`, silent | Depends on the post row status flip. Not atomic. See B7 |
| `buyerAITick` | Morning AI read of the buyer list, 3 brands a tick | 243 measured (`lastBuyerAI`), one model call per brand | `.catch(() => {})`, silent | Also called from the hourly run with `perTick: 99` (`worker.js:8108`). Two runs can read the same brand twice and pay twice |
| `boardBacklogTick` | Asana briefs and Frame files onto cards | Self-limited by `canAfford` | `console.log` only | Upserts, safe |

All four run as four separate `ctx.waitUntil` promises that share one module-level counter (`SUB_USED`, `worker.js:174`). The comment at `worker.js:8106-8107` says "the 5-minute trigger has not fired since 2026-10-23". That is out of date: `lastSocialPost` was written at 04:20 UTC today. VERIFIED.

### 1.2 `0 * * * *` (hourly), `worker.js:7989-8139`

One `ctx.waitUntil` holding **about 50 jobs awaited one after another**. In order: `ensureSlackColumns`, three one-time upgrades, `deliveryPass`, `unsentAtNoonPass`, `standingTick`; then, at or after the morning hour in Central: `dailyBriefs`, `reportsPass`, `reportFallbackPass`, `morningCardTick`, `trybeTick`, `creatorEngineTick`, `discordWelcomeTick`, `blockRollTick`; then always: `blockSyncTick`, `unifyGoals`, `refreshAccountAvg`, `mondayTick`, `brandAsanaTick`, `boardAutoTick`, `assetsTick`, `creativeTick`, `newClientTick`, `autoConnectMeta`, `dashboardTick`, `movedTick`, `morningTick`, `meetingsTick`, `todayTick`, `actionTick`, `minOffTick`, `checkinTick`, `callNudgeTick`, `myWorkDmTick`, `buyerPostTick`, `buyerAITick`, `dropsTick`, `scheduleTick`, `reviewTick`, `alertTick`, `calendarTick`, `socialTick`, `socialPostTick`, `socialResultsTick`, `socialNudgeTick`, `smokeTick`, `backfillTick` (Slack index), `roundupTick`, `syncPass`, `adRetryPass`, `tagBacklog`.

- **Cost.** 2,360 subrequests for the 04:00 UTC run, with `sync` at 44 per brand (`lastHourly`). The morning run is heavier: each brief and report adds a Triple Whale read, a model call and a Slack post per brand (seed 22 each, `worker.js:201-202`). The Monday review adds up to $1 of model spend per brand.
- **If one job fails.** Each job is wrapped in `.catch(e => ({ error: e.message }))`, so the rest still run. The error lands in `settings.lastHourly` and nowhere else by default (see B1).
- **If the run is killed** (CPU or wall time): everything after the kill point is skipped, and `recordRun` at the end (`worker.js:8138`) never runs. `lastHourly` then keeps the previous hour's record, which looks healthy. The smoke check only flags `lastHourly` older than 3 hours.
- **If it runs twice.** Most posting jobs guard on a "done today" flag in `settings` that is read, then written after the post (for example `blockRollDay`, `worker.js:8050-8052`). Two overlapping runs can both read "not done". Briefs are safer: they check `briefs.status` first (`worker.js:3582-3585`).
- **The real data sync runs last** (`syncPass`, `worker.js:8132`), on whatever budget and time 47 other jobs left. This is by design (`worker.js:8057-8062`), and it is the first thing that starves as brands grow.

### 1.3 `30 3 * * *` (nightly, 9:30pm or 10:30pm Central), `nightly()` at `worker.js:7857-7952`

| Step | What | Cost |
|---|---|---|
| `syncTwAttribution` 7 days, per brand | Deletes and rewrites 7 days of `tw_ad_attr` | Paged Triple Whale calls per brand |
| Attribution history backfill | One 14-day slice per brand until done | Same |
| `backfillTwOrders`, `backfillTwTouches` | One 14-day slice of orders per brand | A few pages each |
| `syncAdDaily` (8 slices) | Ad-level Meta insights, per Meta account | 16 per account measured |
| `syncPass` | Same as hourly | 21 per brand measured |
| `discoverAccounts` | Walks every ad account the token can see | Last, if budget remains |
| `strategistNightly`, `consolidate`, Monday briefing | Checks, memory from the day's Slack, one model call | Model spend |

- **Cost.** 1,043 subrequests measured (`lastRun`).
- **If it fails.** Per-brand errors are collected. `alertScheduleTrouble` (`worker.js:3510-3536`) posts only when `jobErrorsToSlack = 'on'`. Last run: 5 errors, no post. VERIFIED.
- **If it runs twice.** Attribution is delete-then-insert per window, so it is safe. The backfill cursors move one slice per run, so a second run just goes one slice further.
- **Meta rate limit.** `metaBackedOff` stops the ad walk and queues brands for the hourly retry (`worker.js:7924-7929`). Good.

### 1.4 The queue, `worker.js:7958-7968`

`mobius-ideas`, batch size 1, **`max_retries = 0`**, no dead-letter queue (`wrangler.toml:35-39`). Every message is acked even when the job throws. A failed Strategist answer or idea draft is logged with `console.log` and lost. The studio job is the only one that tells the Slack thread.

---

## 2. Findings

### Reliability and monitoring

**B1. Job errors go nowhere by default.** `alertScheduleTrouble` returns early unless `settings.jobErrorsToSlack` is `on` (`account-health/worker/src/worker.js:3524`). The live table has no such row and `lastTrouble` reads `nightly sync|5`. Why it matters: five sync errors last night and the only place to see them is a Settings card nobody opens. Fix: keep Slack quiet, but write each error to a `job_error` table (tenant, brand, job, message, first seen, count) and show a red count on the Agency settings rail. Post to Slack only when the same brand fails 3 runs in a row. Size M. VERIFIED.

**B2. No logs are kept and nothing outside watches the workers.** Neither `wrangler.toml` has `[observability]`, Logpush or a tail consumer. `console.log` is the error path for the 5-minute jobs and the queue (`worker.js:7961-7965`, `7981-7986`). The only uptime check is the worker checking itself once a morning (`smoke.js`). If the cron stops, the thing that would say so has also stopped. Fix: add `[observability] enabled = true` to both workers (one line, keeps logs and traces in Cloudflare); add one outside ping (Cloudflare Health Check or any uptime service) on `/health` and on a new `/api/heartbeat` that returns 500 when `lastHourly` is over 2 hours old. Size S. VERIFIED (no config present).

**B3. A killed hourly run looks like a healthy one.** `recordRun(env, 'lastHourly', ran)` is the last line of a 50-job chain (`worker.js:8138`). If the run dies at job 30, nothing is written. Fix: write `hourlyStarted` at the top and a row per job as each one finishes (the `job_run` table in section 9). A run with a start and no end after 15 minutes is a failure. Size M. VERIFIED.

**B4. No retries on outbound calls.** `xfetch` is `fetch` plus a counter (`worker.js:250`). `meta()` throws on the first non-200 (`worker.js:342-357`). `metaAll` does not check `res.ok` on later pages (`worker.js:367-369`). Only Klaviyo retries a 429 (`klaviyo.js`, per the worker's CLAUDE.md), and Meta has a global back-off flag. A single 502 from Triple Whale fails that brand's sync until the next hour. Fix: one shared `callApi(provider, tenant, fn)` helper: 2 retries with jitter on 429 and 5xx, honours `Retry-After`, records the provider's rate-limit headers. Size M. VERIFIED.

**B5. The Meta back-off is global.** `metaBackoffUntil` is one row for every brand (`worker.js:337-340`). One client's ad account hitting its limit pauses Meta sync for all. With one agency token that is correct. With many tenants, each with their own token, it is wrong. Fix: key the back-off by token (tenant) and by ad account. Size S. VERIFIED.

**B6. The queue drops failed work.** `max_retries = 0`, no DLQ, `m.ack()` always (`wrangler.toml:35-39`, `worker.js:7966`). The reason given is "never post twice". Fix: make each job idempotent with a `job_id` it checks before posting, then allow 2 retries and add a dead-letter queue. Size M. VERIFIED.

**B7. "Done today" flags are read-then-write.** Example: `blockRollDay` (`worker.js:8050-8052`), `movedDone`, `calRemindDay`, `mondayReviewDone`. Cloudflare can deliver a cron twice, and the 5-minute and hourly runs overlap on `socialPostTick` and `buyerAITick` (`worker.js:7982-7984`, `8108`, `8122`). Why it matters: a double Slack post to a client channel, or a double paid model call. Fix: claim first, with one statement: `INSERT INTO job_claim (job, key) VALUES (?, ?) ON CONFLICT DO NOTHING` and only proceed when a row was written. Size M. VERIFIED (code path), double delivery itself UNVERIFIED.

**B8. About 1,750 places swallow an error.** A pattern count of `.catch(() => {})`, `.catch(() => null)`, empty `catch {}` and similar: 1,546 in AH, 204 in profit. Many are fine (optional cache reads). The risky ones wrap reads whose empty answer is then shown as a real zero, for example `env.DB.prepare(...).all().catch(() => ({ results: [] }))` on attribution in `profit/worker/src/worker.js:559-561`, and every query in `hub.js:95-96`. The worker's own notes record this exact failure twice (the `?ids=` deprecation, the $892 "spent nothing" alarm). Fix: a tiny `soft(promise, label)` helper that returns the fallback and also counts the failure into the request's response as `warnings: [...]` and into `job_error`. Replace the bare catches on data reads first. Size L (mechanical). VERIFIED (count), per-site risk UNVERIFIED.

### Live calls on page open

**B9. Opening "Today" calls Triple Whale once per brand, live.** `/api/overview` with `to = today` calls `twDay` per brand inside the build (`profit/worker/src/worker.js:2231-2234`), which is a second worker hop (`worker.js:590-602`) and then a live Triple Whale summary (`account-health/worker/src/worker.js:10067-10085`). `/api/hub/live` does the same for the top-bar chip (`profit/worker/src/hub.js:115-123`). The only cache is 60 seconds in one isolate's memory. Why it matters: 12 brands = 12 live calls per open. 500 brands = 500, on one shared API key, on every team member's page load. Fix: a `today` snapshot per brand, refreshed by the sync queue every 10 to 15 minutes for brands someone has open in the last hour, read from D1 with `as_of`. Size M. VERIFIED.

**B10. Ad covers, live structure and platform reports are fetched on first view and cached in `settings`.** `/api/ad-creatives` goes to Meta for covers not yet stored (noted in `speed.md` 0.3). `/api/meta/live` is 3 to 9 Graph reads per open. `/api/google/ads*`, `/api/google/website*`, `/api/klaviyo`, `/api/tiktok/report`, `/api/calendar` (Klaviyo plus Asana plus Supply) each call the platform on a miss and cache for an hour. Why it matters: the first person each hour waits on the platform, and a platform outage is a page error. Fix: the same reads, run by the sync queue on a schedule per connected brand, written to a snapshot row. The route only reads the row. Keep a manual Refresh. Size L (many routes, one pattern). VERIFIED for overview, hub/live, tw-day; the rest VERIFIED from the worker's own CLAUDE.md, not line by line.

**B11. The profit worker's only background refresh rides on page opens.** `refreshIfStale` (`profit/worker/src/worker.js:1705-1710`) runs `refreshCostHealth`, a serial loop over every active brand (`worker.js:1683-1700`), inside `waitUntil` of whoever opened Overview. `waitUntil` has about 30 seconds after the response. At 500 brands it never finishes, and `MIN(checked_at)` stays stale, so it starts again on every open. Fix: move it to the per-brand sync message. Size S. VERIFIED.

### Caches

**B12. The only server cache dies with the isolate and is wiped by any write.** `memo.js:13-33`: a `Map`, 300 entries. `bumpMemo()` runs on **every non-GET request to the profit worker** (`worker.js:1753`), including one teammate ticking a task. At 500 brands and 50 users there is always a write, so the cache hit rate goes to zero. Keys do carry who is asking and the brand list (`worker.js:2184`, `hub.js:35`, `107`), so there is no cross-brand leak. Fix: snapshot rows in D1 keyed `(tenant, brand, page, range)`, invalidated per brand by the write that touches that brand. Size M. VERIFIED.

**B13. `settings` is a 42.6 MB cache with no sweep.** Live prefix sizes: `g4v3` 446 rows 12.1 MB, `gadlk2` 174 rows 8.8 MB, `gadch` 236 rows 7.5 MB, `clarity` 2.3 MB, `gsc` 2.0 MB, and so on. The cache key includes the brand **and the date range**, so every new range a person picks adds a row that is never removed. Deletes only happen on a write to that brand (`google.js:424`, `491`, `557`). Why it matters: it is the same table that holds real settings and tokens, it is read with `LIKE 'prefix:%'` in 20 places (which scans), and it grows without bound. Fix: a `cache` table `(key, tenant, brand, expires_at, json)` with an index on `expires_at`, and a nightly `DELETE WHERE expires_at < now`. Move the cache prefixes out of `settings`. Size M. VERIFIED.

**B14. Cached API answers have no `ETag` or `Cache-Control`.** `profit/worker/src/worker.js:92-94`. Already in `speed.md` R4; listed here so the batched endpoint in section 9 includes it. Size S. VERIFIED.

### N+1 loops

**B15. `/api/overview` is a per-brand build.** `worker.js:2208`: `Promise.all(accounts.map(...))`. Per brand: `seriesFor` (2 queries, `worker.js:468`, `531`), `channelsFor` (1), sometimes a second `seriesFor` for year over year, plus the live call in B9. About 4 to 6 subrequests per brand. Fine at 12. At 500 it is 2,000 to 3,000 subrequests in one request, and all the pivoting runs on one CPU budget. The profit worker has **no subrequest meter at all**, so it will fail by being killed, not by saying so. Fix: read `brand_day` (section 9) for all brands in one grouped query, and page the agency view (50 brands a page). Size M. VERIFIED.

**B16. `tw_daily` is one row per metric per day.** 341,973 rows for 12 brands (live count). `seriesFor` reads `date, metric, value` for the whole window and pivots in JavaScript (`worker.js:468`). One brand-month is about 4,500 rows. The agency Overview at 500 brands would read about 2 million rows per open, and D1 bills and limits by rows read. Fix: a wide `brand_day` table with the 20 or so metrics Locus actually draws as columns. Keep `tw_daily` as the raw archive. Size M. VERIFIED (row count and query), per-month estimate from the count.

**B17. Every scheduled job is `for (const a of accounts)` awaited in series.** `nightly` has four such loops (`worker.js:7878`, `7888`, `7909`, `7922`), `dailyBriefs` one (`worker.js:3576`), `syncPass` one (`worker.js:7402`), `refreshCostHealth` one. Each brand waits for the one before. Fix: one queue message per brand per job (section 9). Size L. VERIFIED.

**B18. Hub readers are mostly grouped, which is good.** `hub.js:78-81` says so and `metaMany`, `storeMany`, `emailMany` ask D1 once for the whole brand list. The exceptions: `stockAds` per brand (`hub.js:108`), the live chip (B9), and the loops at `hub.js:143`, `221`, `961`, `1501`. Fix: fold into the snapshot. Size M. VERIFIED.

### D1 schema and indexes

**B19. 100 or so tables are created by the running code, not by a migration.** `CREATE TABLE IF NOT EXISTS` appears for 69 tables in AH source and 8 in profit source. `schema.sql` holds 31 (AH) and the profit migrations 47. `tw_ad_attr` and `ad_creative`, two of the most-read tables, have **no definition anywhere in the repo**. I had to read them from the live `sqlite_master`. There are about 60 `ensureX()` functions that run DDL on the request path (for example `checkoutCols(env)` on every `/api/hub/*` call, `hub.js:51`; `ensureSlackColumns` on every Slack button, `worker.js:8199`). Why it matters: a new tenant database cannot be built from the repo, DDL costs a subrequest per cold isolate, and two deploys can disagree about a table. Fix: one numbered migrations folder applied by `wrangler d1 migrations apply` in the deploy workflow. Dump the live schema as migration 0001. Delete the `ensure` functions over time. Size L. VERIFIED.

**B20. `tw_ad_attr` has one index, in the wrong order for half its readers.** Live: `PRIMARY KEY (act_id, date, ad_id, model)` and nothing else. Queries that filter by brand and date are fine. Queries that filter by `ad_id IN (...)` and `model` (`asana-brand.js:704`, `buyerai.js:136`, `creatorengine.js:122`, `trybe.js:292`, `1276`, `leakctx.js:173`) scan every row for the brand. `brain.js:444` groups the brand's whole history with no date. 61,483 rows today, so nobody notices. Per brand it grows every night. Fix: `CREATE INDEX tw_ad_attr_ad ON tw_ad_attr (act_id, model, ad_id, date)`. Size S. VERIFIED.

**B21. Other gaps found in the live index list.** (a) `settings`: 20 readers use `key LIKE 'prefix:%'`. SQLite only uses the primary key for `LIKE` when case rules allow it, and `agency.js:165`, `leaks.js:481` and the others pass the pattern as a bound parameter, which blocks that. They scan 5,029 rows and 42 MB. Fix is B13. (b) `reports` has no index beyond its key and holds 47.9 MB of `data_json` in 1 row per report; any query that does not select by full key reads the blobs. Add `(act_id, status, period_start)` and never `SELECT *`. (c) `slack_msg` search is `LIKE '%word%'` (`slackindex.js`), a full scan by design; move to FTS5 before it grows. (d) `hub/find` uses `name LIKE '%q%'` on `ads` (19,630 rows, `hub.js:95`). (e) `integrations.js:126` groups all of `tw_ad_attr` per brand with no date bound. Size S each. VERIFIED (index list), (a) planner behaviour UNVERIFIED.

**B22. No row is stamped with a tenant.** Every table keys on `act_id` or `brand`. There is one agency, so there is no `tenant_id` or `workspace_id` anywhere. Why it matters: this is the single biggest schema change between "Cole's tool" and "a product", and it touches all 120 tables. Fix: see section 9. Decide first between one database per tenant (D1 is built for this, up to 50,000 databases [UNVERIFIED limit]) and one shared database with a tenant column. Per-tenant databases remove the 10 GB problem, make backup and delete-on-cancel trivial, and make a cross-tenant leak structurally impossible. Size L. VERIFIED (no tenant column in live schema).

### Limits that will be hit as brands grow

**B23. Subrequests.** 2,360 per hourly run and 1,043 per nightly run at 12 brands (measured). The limit is 10,000 per invocation (`SUBREQUEST_LIMIT`, `wrangler.toml:55`). The meter (`meterEnv`, `subCanAfford`, `worker.js:164-250`) means jobs defer instead of dying, which is good engineering, but deferral at 500 brands means a brand is synced once every several hours and the last jobs in the chain never run. `wrangler.toml` has no `[limits]` block, so the real platform limit is whatever the plan default is; the `10000` in `[vars]` is only what the code believes. Fix: section 9 (fan out). Also set `[limits]` explicitly so code and platform agree. Size L. VERIFIED (numbers), platform default UNVERIFIED.

**B24. CPU and wall time.** A cron run gets 15 minutes of wall time and 30 seconds of CPU by default on the paid plan [UNVERIFIED]. The hourly run is 50 jobs in series with several model calls that take 10 to 60 seconds each. At 12 brands the morning run is already minutes long. Fix: fan out. Size L. UNVERIFIED (not timed).

**B25. Database size.** 388 MB at 12 active brands (measured). `reports.data_json` is 47.9 MB, `settings` 42.6 MB. D1's cap is 10 GB per database [UNVERIFIED]. Fix: per-tenant databases, the retention rules in B28, and report blobs in R2 with a pointer row. Size L.

**B26. One API key per platform for everyone.** `META_TOKEN`, `TW_API_KEY`, `ANTHROPIC_API_KEY`, `GOOGLE_ADS_MCC` are worker secrets shared by all brands (AH CLAUDE.md; `wrangler.toml:53`). Google Ads access is "Explorer", 2,880 operations a day for the whole agency. One tenant can spend another tenant's quota and model budget, and a second agency cannot bring its own Meta business. Fix: a `connection` row per tenant per platform holding that tenant's own token (encrypted, see B30), and a per-tenant rate limiter in front of each provider. Size L. VERIFIED.

**B27. Worker size and cold start.** AH source is 5.5 MB: `routes.js` 880 KB and `knowledge.js` 388 KB are data compiled into the script, and the main `worker.js` is 761 KB (10,878 lines, one `fetch` switch). Every cold isolate parses all of it before answering `/health` or a Slack button that has a 3-second deadline. The compressed bundle limit is 10 MB on paid [UNVERIFIED]; the startup limit is about 1 second [UNVERIFIED]. Fix: move `routes.js` and `knowledge.js` to R2 or D1 and load on demand (only the Strategist needs them); split the scheduler and the Slack handlers into their own workers behind service bindings. Size M for the data move, L for the split. VERIFIED (sizes), startup time not measured.

### Retention and backups

**B28. Nothing is ever pruned except five small things.** Deletes exist for `ad_breakdown` (7 days), `ad_creative` (30 days), `slack_fyi`, and per-brand cache busts. `ad_daily` (102,761 rows, back to 2026-05-22), `tw_daily`, `tw_orders` (customer ids for 400 days), `tw_order_touch`, `activities` (87,674), `hourly_insights`, `strat_run`, `slack_msg` ("kept forever"), `idea_run` and the R2 clips and covers grow without limit. Why it matters for a product: size, cost, and a client who leaves has no delete path. Fix: a written retention table (raw daily 25 months, hourly 60 days, order-level 25 months, Slack index 13 months, logs 90 days), a nightly prune job, and a `DELETE tenant` procedure. Size M. VERIFIED.

**B29. There is no backup.** No export job in either worker or in `.github/workflows` (`deploy-workers.yml`, `publish-locus.yml` only). The only safety net is D1 Time Travel, which keeps 30 days [UNVERIFIED] and is used by hand before risky migrations (`account-health/worker/scripts/phase3-cutover.md:7-17`). R2 (`mobius-amb-media`: covers, creator clips, report PDFs) has no versioning configured in the repo. Fix: a nightly `wrangler d1 export` to a private R2 bucket from a GitHub Action, 30 dailies and 12 monthlies; turn on R2 object versioning; test one restore. Size S. VERIFIED (nothing present).

**B30. Client secrets sit in D1 as plain text, and the repo is public.** Klaviyo private keys, Clarity tokens, survey keys (`p_br_doc`), the OpenAI key and Canva tokens (`p_studio_cfg`, `integrations.js:52`, `stratmake.js:117`), Atria OAuth tokens (`atria.js:32`), TikTok tokens and Meta page tokens (`settings`). The code never returns them to a browser, which is right. But any D1 export, any future SQL tool, and any backup from B29 carries them. The public repo also shows the D1 database ids (`wrangler.toml:13`, `18`), the Google Ads MCC id (`wrangler.toml:53`), the Meta Business id and Slack user ids (`worker.js:533`), and every route and guard rule. None of those are secrets on their own, but they are a map. Fix: encrypt connection secrets with a worker secret key (AES-GCM through WebCrypto) before they reach D1; make the repo private before selling. Size M. VERIFIED. I ran a pattern scan for live tokens in the repo: no hits inside the two worker folders. Four hits on the "EAA" pattern in HTML and logo files outside scope (`2026-q4-playbook/index.html:345`, `docs/brand/board.html:870`, `ledger/worker/src/logo.js:6`, `roas-calculator/index.html:46`) look like embedded image data, not tokens. UNVERIFIED, worth one look.

### Duplicated logic across the two workers

**B31. Two workers, one database, copied rules.** Both bind the same D1 (`wrangler.toml` in each). They call each other in both directions (`AUTH` binding from profit, `PROFIT` binding from AH), and the smoke check calls its own `fetch` in-process with a meter workaround (AH CLAUDE.md, "The meter trap"). Copies that must be kept in step by hand:

| Logic | Copy 1 | Copy 2 |
|---|---|---|
| Access guard | `account-health/worker/src/brandguard.js` | `profit/worker/src/brandguard.js` (byte-identical today, checked with `cmp`) |
| Day economics | `econDay`, `briefData` (AH) | `dayEconomics` (profit) |
| Cost quality verdict | `judgeCogs` (AH) | `judgeCosts` (profit `worker.js:1676`) |
| "What moved" rule | `moved.js` `movesFor` (AH) | `hub.js` `movedMany` (profit) |
| Stock by ad spend | `stock.js` (AH) | `hub.js` `stockAds` (profit) |
| Calendar step offsets | `calendar.js` `STEPS` (AH) | `profit/calendar.js` (front end) |
| Session check | AH `sessionEmail` | profit `verifySession` + `delegateWho` (1 extra hop per cold token, `worker.js:137-152`) |
| Paused brand list | `checkin.js:51`, `strategist.js:801` | `hub.js:184` (three different regex lists of client names) |

Why it matters: the AH notes record drift causing wrong client numbers twice. Fix: a `shared/` folder imported by both builds (Wrangler bundles relative imports, as `ask/engine.js` already proves). Start with `brandguard.js`, the economics and the paused list (which should be `brands.status`, not a regex of names). Size M. VERIFIED.

**B32. Agency facts hard coded in the back end.** `ALLOWED_DOMAIN = 'go-mobius-digital.com'` (both workers), `BRIEF_TZ = 'America/Chicago'` (`worker.js:3489`), `COLE_SLACK` in three files, `AUTH_WORKER` and `DASHBOARD_URL` as literal URLs (`profit/worker/src/worker.js:26`, `38`), the paused-brand regexes above, `IDEA_APPROVERS`. Round 11 covers the settings side; the point here is that every scheduled job reads one global clock and one global owner. Fix: these become columns on `tenant` (domain, timezone, owner user, base URL). Size M. VERIFIED.

---

## 3. What is already good (keep it)

- The subrequest meter and "stop before a brand you cannot finish" rule (`worker.js:164-250`). The queue design in section 9 keeps the same idea per message.
- Stalest-first sync ordering (`worker.js:7393-7396`): the retry is the ordering.
- Attribution rewritten by window, never patched (`worker.js:1751`): safe to run twice.
- Briefs and reports check the stored row before doing work, and sent reports are frozen.
- Grouped D1 reads in most of `hub.js`.
- Memo keys carry the caller's scope (`memo.js:6-7`).
- Covers in R2 with a year of `immutable` cache.
- Deploys from GitHub, only the changed worker (`.github/workflows/deploy-workers.yml`).

---

## 9. Target shape for a multi-tenant product

Plain rules first, then the pieces.

1. **A page never calls a platform.** It reads a snapshot row with an `as_of`.
2. **A cron never loops over brands.** It only puts messages on a queue.
3. **One message = one brand, one job.** It can fail, retry and be timed on its own.
4. **Every row belongs to a tenant.** Every query starts with it.
5. **Every provider call goes through one limiter keyed by tenant.**

### 9.1 Tenancy

- `tenant (id, kind 'agency'|'brand', name, domain, tz, owner_user, plan, created_at)`.
- `brand (id, tenant_id, ...)`. A BRAND edition tenant has exactly one brand. Same code, one layer less.
- `member (tenant_id, user_id, role, brand_scope_json)`. Replaces `allowedEmails`, `clientUsers`, `userBrands` JSON blobs in `settings`.
- `connection (id, tenant_id, brand_id, provider, external_id, secret_enc, status, last_ok_at, rate_state_json)`. One row per platform link. Replaces the shared worker secrets for client data.
- Recommended storage: **one control database** (tenants, members, billing, job state) and **one D1 database per tenant** for its data, picked at request time from the session. This is the cleanest answer to the 10 GB cap, backups, export and delete. If that is too big a first step, add `tenant_id` as the first column of every primary key in the shared database and move later.

### 9.2 Snapshot tables (what pages read)

| Table | Key | Written by | Read by |
|---|---|---|---|
| `brand_day` | `(brand_id, date)`, about 25 metric columns (sales, net, tax, orders, new orders, new revenue, spend by platform, email revenue, COGS, fees, CM) | `sync.store` job after each Triple Whale or Shopify pull | Home, Overview, Money, reports, briefs, alerts |
| `ad_day` | `(brand_id, platform, ad_id, date)`: delivery from the platform, attributed revenue and orders per model as columns | `sync.ads`, `sync.attribution` | Ads pages, buyer list, creative |
| `brand_today` | `(brand_id)`: today so far, hourly shape, `as_of` | `sync.today`, every 10 to 15 min for brands viewed in the last hour | Today chip, War Room, check now |
| `page_snap` | `(tenant_id, brand_id, page, range_key)`, `json`, `as_of`, `etag`, `stale_after` | `build.page` job, triggered by a sync finishing or a write to that brand | `GET /api/page/<id>` |
| `provider_snap` | `(brand_id, provider, report, range_key)`, `json`, `as_of`, `expires_at` | `sync.provider` jobs (Google Ads, GA4, Klaviyo, TikTok, Clarity) | Platform pages. Replaces the `settings` cache prefixes |

`brand_day` and `ad_day` are the product. `page_snap` is a convenience on top: it holds the slow derived answers (buyer list, command center, 14-day verdicts) so the page endpoint is one indexed read.

### 9.3 One batched endpoint per page

`GET /api/page/<page>?brand=&from=&to=` returns everything the page draws, plus `as_of` and `warnings`. It reads `page_snap` (or builds from `brand_day` and `ad_day` in one or two grouped queries), sets `ETag` and `Cache-Control: private, no-cache`, and never touches a platform. If the row is older than `stale_after` it enqueues a rebuild and still answers at once. `GET /api/boot` returns the session, tenant, brand list and menu. Agency-wide pages are paged: 50 brands a page, sorted by "needs attention" from a precomputed column.

### 9.4 Queues for sync

- Queue `sync` (jobs: `store`, `ads`, `attribution`, `today`, `provider:<name>`, `structure`), queue `build` (page snapshots), queue `notify` (briefs, reports, Slack posts, alerts), queue `ai` (model work: Strategist, ideas, tagging). Each with a dead-letter queue and `max_retries` 3.
- The cron becomes a **scheduler** of about 30 lines: every 5 minutes it selects from `job_schedule (tenant_id, brand_id, job, next_due, period_s, priority)` where `next_due <= now`, sends up to N messages, and bumps `next_due`. No brand loop does work in the cron.
- Each consumer: claim (`INSERT ... ON CONFLICT DO NOTHING` into `job_run (job_id, tenant_id, brand_id, job, started_at, finished_at, status, error, subrequests, ms)`), do one brand, write the snapshot, finish the row. `job_run` is the monitoring table, the retry record and the idempotency lock in one.
- Message size 1 brand keeps every invocation near today's measured 20 to 44 subrequests, so the 10,000 limit stops mattering at any brand count.
- Notifications get their own clock per tenant (`tenant.tz`), not one Central clock.

### 9.5 Per-tenant rate limits

- **Provider side:** a small Durable Object per `(provider, credential)` holding a token bucket and the provider's last rate headers. Every `callApi` asks it first. This replaces the single global `metaBackoffUntil` and protects the shared Triple Whale and Google keys during the period before tenants bring their own.
- **Product side:** per tenant per day budgets for model spend and for manual Refresh, on the pattern the client caps already use (`brandguard.js` `CLIENT_CAPS`), stored in `usage_day (tenant_id, day, kind, amount)` and enforced in the `ai` consumer and the API.
- **API side:** Cloudflare rate limiting binding keyed by session, so one stuck browser tab cannot spend a tenant's quota.

### 9.6 Monitoring, retention, backup

- `[observability] enabled = true` on every worker. Outside heartbeat on `/api/heartbeat`.
- A Status page in Agency settings reading `job_run`: per brand, per job, last ok, last error, lag. Red when a brand's `store` sync is over 3 hours old.
- Nightly prune by the retention table in B28. Nightly D1 export per tenant database to R2. R2 versioning on.
- A `tenant.delete` job: drops the tenant database and its R2 prefix. This is also the GDPR and Shopify app-review answer.

### 9.7 Order of work

| Step | What | Size | Unblocks |
|---|---|---|---|
| 1 | B2 observability, B29 nightly export, B20 index, B1 error table | S each | Safety net before anything moves |
| 2 | Migrations folder from the live schema (B19) | M | Any schema work |
| 3 | `job_run` + claim-first (B3, B7) | M | Trustworthy schedule |
| 4 | `brand_day` written alongside `tw_daily` by the existing sync; point `/api/overview` at it (B15, B16) | M | Fast Home at any brand count |
| 5 | `page_snap` + `/api/page/<id>` + `/api/boot` (already planned as v5 stage 4) | M | v5 pages |
| 6 | `cache` table with expiry; move the `settings` cache prefixes (B13) | M | Bounded storage |
| 7 | Queue fan-out: scheduler cron + `sync` consumer, one job at a time starting with `syncPass` (B17, B23) | L | 60+ brands |
| 8 | `shared/` folder for the duplicated rules (B31) | M | One truth |
| 9 | `tenant`, `member`, `connection` with encrypted secrets; tenant on every key or per-tenant databases (B22, B26, B30, B32) | L | A second customer |
| 10 | Provider limiter, usage budgets, retention prune, tenant delete | M each | Selling it |

Steps 1 to 6 do not change how any frozen War Room file behaves and can ship before or after Dec 1. Step 7 changes the cron and should wait until after the sale, per the round 8 game plan.

---

## Appendix: live numbers read on 2026-11-24 (read-only D1 queries)

| What | Value |
|---|---|
| Database size | 388,280,320 bytes |
| Tables / explicit indexes / views | 120 / 65 / 1 (`brand_accounts`) |
| Active brands | 12 |
| `tw_daily` rows | 341,973 |
| `tw_order_touch` rows | 115,765 |
| `ad_daily` rows (oldest 2026-05-22) | 102,761 |
| `activities` rows | 87,674 |
| `tw_ad_attr` rows | 61,483 |
| `tw_orders` rows | 53,615 |
| `ads` rows | 19,630 |
| `hourly_insights` rows | 17,503 |
| `slack_msg` rows | 11,041 |
| `settings` rows / bytes | 5,029 / 42,613,337 |
| `reports.data_json` bytes | 47,897,156 |
| `ad_creative` rows / bytes | 3,865 / 2,882,596 |
| Hourly run subrequests | 2,360 of 10,000 (sync 44 per brand) |
| Nightly run subrequests | 1,043 of 10,000 (ads 16, sync 21 per brand) |
| 5-minute run subrequests | 33 to 36, 243 when the buyer read runs |
| `lastTrouble` | `nightly sync|5` |
| `jobErrorsToSlack` | not set |
