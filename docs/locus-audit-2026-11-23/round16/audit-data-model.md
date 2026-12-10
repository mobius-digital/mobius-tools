# Round 16 audit: the data model (the D1 database)

Date: 2026-11-25. Read only. Source: the copy of main in the scratchpad (`mainread`). Nothing was edited, run against live, or deployed.

How I measured: three small scripts read every `.js` and `.sql` file under `account-health/worker`, `profit/worker` and `ask` (tests, `scripts/` and the generated `routes.js` left out). They pulled every `CREATE TABLE`, `CREATE INDEX`, `ALTER TABLE ... ADD`, every table named after `FROM / JOIN / INSERT INTO / UPDATE / DELETE FROM`, and every settings key written as a plain string. I then read `account-health/worker/schema.sql` in full (327 lines) and spot read the code behind each finding. Counts marked MEASURED come from the scripts. Counts marked LOWER BOUND miss anything built from a variable.

One line answer: the database works for one agency, but it has no owner. 130 tables are created from 60 different places, a brand is filed under seven different column names, people and roles live in a key-value table, and only 5 tables know what an org is. The new engine should not copy this database. It should design a new one and load the old data into it.

---

## 1. What is there, measured

### 1.1 Databases

- Two D1 databases are bound to the account-health worker (`wrangler.toml`): `DB` (the main one, shared with the profit worker) and `CAL` (the old calendar app's database, still the live calendar store). `env.CAL` is used 43 times in account-health code.
- The main database: **130 tables with a CREATE TABLE in code**, plus **2 tables that are written and read but have no CREATE TABLE anywhere** (`tw_ad_attr`, `ad_creative`), plus **1 view** (`brand_accounts`). No triggers. So the code expects 132 tables. Round 13 counted 121 in the live database, so about 11 tables in code have probably never been created live (a table is only made the first time its feature runs). NOT VERIFIED against live.
- The calendar database: 9 tables (`brands`, `memberships`, `events`, `changelog`, `settings`, `slack_channel_map`, `slack_outbox`, `slack_reminders_sent`, `people`). It has its own `brands`, `people` and `settings` tables, separate from the main ones.
- Size: one code comment (account-health `worker.js` near line 4554) records the main database at 265 MB, with 393 cached ad rows taking 55 MB of it. That is the only size figure in the code. NOT VERIFIED today.

### 1.2 Tables, columns, keys

| Measure | Count |
|---|---|
| Tables with a CREATE TABLE | 130 |
| Columns across them (CREATE plus later ALTER) | 1,556 |
| Tables with a primary key | 130 of 130 |
| Single text column as key | 87 |
| Composite keys (two or more columns) | 37 |
| Integer keys | 6 |
| Foreign keys declared | 0 |
| Distinct indexes (beyond the primary key) | 78, of which 4 unique |
| Tables with no index beyond the primary key | 61 of 130 |
| Columns holding JSON or a free blob | 107, in 60 tables |
| Columns added later by ALTER TABLE | 96, on 33 tables |

Table names by prefix: `p_` 89, `social_` 8, `strat_` 5, `ad_` 4, `tw_` 3, `idea_` 3, `slack_` 3, `meta_` 2, no prefix 8 (`accounts`, `activities`, `ads`, `brands`, `connections`, `briefs`, `reports`, `settings`), others 5.

### 1.3 Where tables are created

- **43 tables** exist only in `.sql` files (the two `schema.sql` files and the 94 migration files under `profit/worker/migrations`).
- **53 tables** exist only inside JavaScript: the module creates its own tables the first time it runs.
- **34 tables** are defined in both a `.sql` file and JavaScript.
- **47 tables** have more than one CREATE TABLE in the code. Worst: `p_dashboard` (5 copies), `p_studio_cfg` (4), and six tables with 3.
- **11 tables** are created by both workers.
- There are **57 "ensure" functions** (make my tables if missing) called from **301 places**. Each is guarded by a flag in memory (about 50 such flags), so the CREATE and ALTER statements run again every time Cloudflare starts a fresh copy of the worker.
- There is no migration runner and no migration history table. The only version marker is one settings key, `schemaVersion`, used by one function for six columns (`worker.js` 7043 to 7055). The other 90 added columns are applied by running ALTER TABLE and swallowing the "already there" error.
- `account-health/worker/schema.sql` says in its own comments that it is behind: several columns are "added at runtime, never here".

### 1.4 Who owns each table

No table has a declared owner. By who writes (routes.js left out):

- **Core sync tables, written only by account-health `worker.js`**: `accounts`, `daily_insights`, `ad_daily`, `ad_preview`, `tw_daily`, `tw_orders`, `tw_order_touch`, `tw_ad_attr`, `ad_creative`. Read by up to 22 files each (`ads` 22, `ad_daily` 21, `tw_daily` 14).
- **Clean single owner (one module writes, same module made it)**: about 60 tables. Examples: `p_automation*` (automations.js), `p_trybe_*` (trybe.js), `strat_*` (stratmem.js, stratmake.js), `slack_msg` and `slack_chan` (slackindex.js), `p_buyer_*` (buyerlist.js, buyerai.js), `p_ai_*` (connectai.js), `p_drop*` (drops.js), `p_cost_rule` and `p_product_cost` (costs.js).
- **Written by 3 or more files: 20 tables.** `settings` 46 files, `p_br_doc` 12, `activities` 8, `p_br_batch` 8, `brands` 6, `p_br_onboard` 6, `p_studio_batch` 5, then `p_studio_cfg`, `p_newclient`, `p_amb_brand`, `p_amb_proof`, `p_br_angle` at 4 each, and 8 more at 3.
- **Written by both workers: 19 tables.** `settings`, `brands`, `p_asset`, `p_studio_cfg`, `p_dashboard`, `p_scenario`, `p_studio_ad`, `p_studio_batch`, the four `p_amb_*` tables and seven `p_br_*` tables.
- `p_` was meant to mean "profit worker". Today 39 of the 89 `p_` tables are created only by the account-health worker, so the prefix no longer says anything.
- **Dead or half dead**: `p_fixed_cost` and `p_sku_costs` have no writer in code. `p_creative_check` has a writer and no reader.

### 1.5 Database calls

- `.prepare(` appears 1,771 times in account-health, 439 in profit, 13 in the ask engine. About 2,220 hand written SQL statements, no shared data layer.
- `DB.batch(` (several statements in one round trip) appears 41 times. The rest go one at a time.

### 1.6 The settings table used as a database

`settings` is two columns: `key`, `value`. Measured:

- **About 195 different key families** found as plain strings (LOWER BOUND). 136 are fixed keys. 59 are prefixes with a brand, person, day or thread on the end (for example `standing:*`, `weekplan:*`, `userPrefs:*`, `askThread2:*`, `checkin:*`, `minOff:*`), so the real row count grows with brands, people and days.
- **46 files write it, 55 read it.** 418 calls go through a helper and 206 are raw SQL.
- The helper itself (`getSetting` / `putSetting`) is **copied into 12 files** (24 function copies). There is no shared one.
- What lives in it, by kind:
  - People and access: `allowedEmails`, `userRoles`, `userBrands`, `clientUsers`, `agencyPeople`, `slackUsers`, `slackIds`, `metaTeam`, `newClientTeam`, `checkinPeople`, `myworkDmPeople`, `demoPasswordHash`. **There is no users, orgs, members or roles table. This is the whole people model.**
  - Sign in tokens and share links: `tiktok_tokens`, `connectTokens`, `discordOAuth`, `gcalPushToken`, `pageTokens`, `reportTokens`.
  - Billing stubs: `stripeProduct`, `stripeSubs`, `stripeWebhook`.
  - Switches and hours for posts: `briefHour`, `morningCard`, `morningHour`, `buyerPost`, `minOffPost`, `todayPost`, `movedPost`, `mondayReview`, `smokeCheck`, and about 30 more.
  - "Did it run today" markers: `lastRun`, `lastBriefRun`, `lastHourly`, `morningDone`, `buyerPostDone`, `minOffDone`, `todayDone`, `movedDone`, `mondayReviewDone`, `unsentNoonDone`, `buyerAILock`, and more.
  - Money meters: `aiSpend:buyer:*`, `aiSpend:auto:day:*`, `scCredits`.
  - Per brand working state: `standing:*`, `standingSent:*`, `leaks:*`, `weekplan:*`, `mondayPlan:*`, `brandContext:*`, `productNames:*`, `twCatalog:*`, `clientDraft:*`, `calplan:*`.
  - The AI's standing instructions and model choice: `strategistInstructions`, `strategistModel`, `strategistChannel` (the last one is read or written by 10 files).

### 1.7 How a brand is named in the tables

A brand is pointed at by **seven different column names**:

| Column | Tables | What the value is |
|---|---|---|
| `act_id` | 91 | Two different things. In `accounts`, `daily_insights`, `hourly_insights`, `ads`, `ad_daily`, `meta_campaigns`, `meta_adsets` it is the ad account id. In `tw_daily`, `tw_orders`, `tw_ad_attr` and most `p_` tables it is the brand's key (its old ad account id for older brands, a new brand id for newer ones). |
| `brand` | 9 | Brand key, in `p_buyer_state`, `p_buyer_decision`, `p_meta_write`, `p_ext_write`, `slack_msg`, `slack_chan`, `strat_run`, `p_mywork_saved`, `p_contract` |
| `brand_id` | 6 | The real brand id (`connections`, `brand_alias`, and the automation tables) |
| `act` | 6 | Brand key again (`p_alert`, `p_ask_schedule`, `p_drop`, `p_drop_lock`, `p_launch`, `p_meta_write`) |
| `slug` | 6 | Brand slug or a page slug |
| `shop` | 4 | The store's address |
| `org_id` | 5 | Always the text `'default'` |

Evidence for the double meaning of `act_id`: `profit/worker/src/hub.js` line 209 reaches `daily_insights` by joining `connections` on the ad account id, and two lines later (211) reads `tw_ad_attr` with the same list as brand keys. `brands.js` line 72 looks a brand up by `id OR slug OR legacy_key`, and `brand_alias` exists to keep every id a brand has ever had.

Tenancy: **`org_id` is on 5 of 130 tables** (the automation tables, all default `'default'`), and it is used nowhere else in either worker. 15 tables have no brand column at all (`settings`, `p_meeting`, `p_team_rating`, `p_ai_key`, `strat_fact`, `strat_skill`, `p_mywork_*`, `p_studio_cfg`, `ad_preview`, `idea_media`, `ad_breakdown`, `p_lookup_why`, `p_request_msg`, `p_automation_sub`).

### 1.8 Growth and cleanup

- Only **5 tables are trimmed by age**: `ad_creative` (30 days), `ad_breakdown`, `p_lookup_why`, `p_oauth_state`, `slack_fyi`. (`tw_ad_attr` and `tw_order_touch` delete a date window only to write it again.)
- Tables that only grow, one or more rows per day per brand or per ad: `ad_daily` (per ad per day, 22 measure columns), `hourly_insights` (24 rows a day per ad account), `daily_insights`, `tw_daily` (one row per metric per day), `tw_orders`, `tw_order_touch`, `tw_ad_attr`, `activities`, `slack_msg` (every indexed Slack message), `strat_run`, `p_ai_call`, `idea_run`, `app_log`, `p_automation_run`, `p_notice`, `p_card_event`, `p_meta_write`, `p_ext_write`, `briefs`, `reports`, `social_post`, `p_snapshot`, `p_work_comment`, and the dated settings keys.
- `reports.data_json` can be about 1.1 MB in one row: a comment at `worker.js` 4320 says a report inlines every image into one row and must stay under that.

### 1.9 D1 limits already hit (from the code's own notes)

1. **100 bound values per statement.** `production.js` 29: an IN list over a board of 600+ cards failed inside a catch and every card showed "0 versions". Bulk inserts are hand chunked in at least four places with a hand worked row count (`worker.js` 933, 1614, 1762; `survey.js` 198: "11 columns, so 9 rows").
2. **"D1 DB is overloaded. Too many resources consumed within a 10 second window."** `smoke.js` 45 to 51: on 2026-11-05, 47 of 451 health checks failed in one burst. The fix was to pause and retry.
3. **Row size.** About 1.1 MB per report row (above), and the 55 MB of cached ad rows.
4. **Subrequest budget.** Every D1 query counts toward the 10,000 per run ceiling (`wrangler.toml` note). Jobs count their own queries and stop early.

---

## 2. What is wrong, and why it costs speed, money, safety or clarity

### High

**H1. No tenancy. (Safety, and it blocks selling.)** 125 of 130 tables have no `org_id`. There is no org, user, member or role table. Access is a JSON list in `settings` (`userRoles`, `userBrands`, `clientUsers`). Every one of about 2,220 SQL statements would need an org filter added by hand, and one miss shows one customer another customer's data. This cannot be patched in. The new engine needs org on every table from day one and a data layer that adds the filter for you.

**H2. `settings` is a second, untyped database. (Safety, clarity, speed.)** About 195 key families, 46 writer files, 12 private copies of the read and write helper. It mixes access lists, tokens, billing state, job markers, money meters and per brand work. It has one global namespace, so it cannot be split per org. Anyone who can write one key can write `allowedEmails`. No type, no history, no way to list "all settings for brand X" except by guessing prefixes. Job markers (`...Done`, `...Lock`) in a key-value row are not a safe lock: two runs can both read "not done".

**H3. Secrets stored as plain text in the database. (Safety.)** No file in either worker encrypts anything (searched for `encrypt`, `AES-GCM`, `subtle.encrypt`: 0 hits). Yet token columns exist: `p_shopify` (`token`, `refresh_token`), `social_account.token_json`, and settings keys `tiktok_tokens`, `connectTokens`, `discordOAuth`, `gcalPushToken`, `demoPasswordHash`. Round 14 also found image and video AI keys in `p_studio_cfg`. The assistant has a SQL tool over this same database (round 14 decision 15 is about closing that gate). In a multi-customer product one leak exposes every customer's store.

**H4. One brand, seven names, and `act_id` means two things. (Clarity, wrong numbers.)** See 1.7. A join on `act_id` between an ad table and a sales table is only right for older brands whose key happens to equal their ad account id. For a brand with two ad accounts or a new style id, it silently returns nothing. `brand_alias`, `legacy_key` and the `brand_accounts` view exist only to paper over this. An auditor, human or AI, cannot tell from a column name what it holds.

**H5. The schema has no single source of truth. (Clarity, safety on switch back.)** 47 tables are defined more than once, 53 only inside code, 2 nowhere at all (`tw_ad_attr` is the attribution table read 47 times by 20 or so files, and no file in the repo says what its key or indexes are). 96 columns are bolted on with ALTER and a swallowed error. `schema.sql` admits it is stale. Nobody can rebuild this database from the repo. That matters for the rebuild: a test copy, a second region, or a restore all start from guessing.

**H6. Query patterns that break as brands grow. (Speed, correctness.)** The agency wide screens build `IN (?, ?, ...)` lists with one slot per brand or ad account (`hub.js` has more than 12 such statements, also `moved.js`, `market.js`, `buyerai.js`, `leakctx.js`). D1 allows 100. One of them already broke at 600 cards. At about 95 brands the home screen statements fail, and several are wrapped in `.catch(() => [])`, so the screen would show zeros, not an error.

### Medium

**M1. 61 tables have no index beyond their key, and the biggest tables are read off-key.** `ad_daily` is keyed (ad account, ad, date) but is often read by date range across all ads (`buyerai.js` 135 reads it by date and ad id with no account at all, which is a full scan). `tw_daily`, `daily_insights`, `briefs`, `reports`, `meta_campaigns`, `p_alert`, `p_claude_job`, `idea_run`, `idea_thread`, `app_log` have none. `tw_ad_attr` indexes are unknown. Each scan bills rows read, and bursts of them are what trip the "overloaded" error.

**M2. Almost nothing is ever deleted.** 5 of 130 tables are trimmed. Per ad per day, per hour, per Slack message and per AI run tables grow for ever. D1 caps a database at 10 GB and bills rows read. At 265 MB for one agency (the code's own figure), 40 agencies in one shared database would reach the cap. The rebuild needs a stated keep time per table and one cleanup job.

**M3. 107 JSON columns in 60 tables. (Clarity, speed.)** Brand goals, budgets and report options are JSON on `brands` (`goals_json`, `budgets_json`, `report_config_json`, `google_spend_json`). One table has 8 JSON columns (`p_amb_brand`), another 7 (`idea_thread`). JSON is fine for a frozen snapshot. It is wrong for things you filter, total or change one field of: a goal change rewrites the whole blob, two people saving at once lose one edit, and "which brands have a goal above 3" is not a query.

**M4. The same fact is stored in more than one place.**
- Brand: `brands` in the main database and a second `brands` in the calendar database.
- People: `agencyPeople`, `slackUsers`, `slackIds`, `metaTeam`, `newClientTeam`, `checkinPeople` in settings, plus `people` and `memberships` in the calendar database, plus `p_dc_member`.
- A brand's Slack channels: `brands.internal_channel` and `client_channel`, plus settings `slackChannel`, `reportChannel`, `dailyBriefsChannel`, `buyerChannel`, `checkinChannel`, `strategistChannel`, `locusChan:*`.
- Goals: `brands.target_cpa`, `target_roas`, `goals_json`, plus season answers, plus settings.
- Costs: `p_sku_costs` (dead), `p_product_cost`, `p_cost_rule`, `p_fixed_cost` (dead), `p_expense`, `p_cost_health`.
- Store connection: `p_shopify`, `p_shop_address`, and `connections` of kind shopify.
- Change history: `activities`, `p_meta_write`, `p_ext_write`, `p_action`, calendar `changelog`.
- Sales: `daily_insights.purchases/revenue` (Meta's count), `tw_daily`, `tw_ad_attr`, `tw_orders`. All sales truth tables are named after Triple Whale, which is the dependency the owner wants to leave.

**M5. Two databases for one product.** The calendar lives in a separate D1 with its own brands, people and settings. No join is possible across them, and a restore of one without the other leaves them out of step.

**M6. Schema work on the request path.** 57 ensure functions, 301 call sites. Every fresh worker start replays CREATE and ALTER statements before the first real query of each feature. Each is a D1 round trip and counts toward the busy window.

**M7. No foreign keys, no shared row shape.** 0 foreign keys. Time columns are named `at`, `created_at`, `added_at`, `synced_at`, `fetched_at`, `on_at`, `posted_at`, `event_time`. "Who did it" is `by`, `by_email`, `created_by`, `added_by`, `who`, `person`, `person_id`, `actor`, `email`. Deleting a brand leaves its rows in about 100 tables.

### Low

**L1.** Dead tables: `p_fixed_cost`, `p_sku_costs` (no writer), `p_creative_check` (no reader), and retired columns kept on `accounts` (`ads_video_done`, `ads_video_cursor`).
**L2.** Table prefixes carry no meaning any more (`p_` is on tables from both workers; core tables have none).
**L3.** Dates are stored as text in the account's or shop's own timezone, with different timezones per table (`daily_insights` account time, `tw_daily` shop time). Comparing a Meta day to a sales day is off by hours for some brands. Not measured, read from the schema comments.
**L4.** About 2,220 hand written statements and 41 batches. Most multi-step writes are not in one transaction, so a failure halfway leaves half the rows.

---

## 3. What is good and must be kept

1. **The brand and connection model** (`brands`, `connections`, `brand_alias`, `schema.sql` 227 to 255). A brand has its own permanent id, and every outside account (Meta, store, Google, TikTok, email, tasks, files) is a connection row of a kind, any number of each. Connections never hold a secret. This is the right shape. The new engine should take it as is and put an org above it.
2. **The automation tables** (`automations.js` 80 to 105): `p_automation`, `p_automation_run`, `p_automation_sub`, `p_notice`, `p_person_delivery`. They already carry `org_id`, `brand_id`, `person_id`, a run log with an event key so a run cannot fire twice, and AI cost per run. This is the template for every new table.
3. **Write logs with the before state**: `p_meta_write`, `p_ext_write`, `activities` with `client_why`. Every change to ads or the store is recorded with before, after, who, and can be undone. Keep the idea, merge the three into one change log.
4. **Frozen snapshots**: `reports`, `briefs`, `p_snapshot`, `p_client_page`, `p_ad_share`. A sent report never changes. Keep the rule. Move the images out of the row into file storage.
5. **Idempotent sync**: the attribution sync deletes its date window and rewrites it (`worker.js` 1756), so a rerun can only converge. Daily tables are keyed (owner, date) so an upsert is safe. Keep both habits.
6. **Long format metric table** (`tw_daily`: one row per metric per day). New metrics need no schema change. Keep the shape, rename it so it is not tied to one vendor, and add a `source` column (the Meta table already has one).
7. **Cost meters next to the work**: `idea_run`, `p_ai_call`, `strat_run`, `p_automation_run.ai_usd`. Token counts and dollars per run are already recorded. This is what makes "lookups are free" provable.
8. **Per brand rule tables done right**: `p_cost_rule` and `p_product_cost` (dated rows, one per rule, indexed by brand and start date) show how brand settings should look instead of JSON blobs.
9. **The honest notes in code.** The comments on the 100 value limit, the busy window, the 1.1 MB row and the 55 MB cache are measured facts with dates. Carry them into the new engine's data rules.

---

## 4. What the new engine's database should fix (short, follows from the above)

- One schema folder, numbered migrations, a migration history table. No CREATE or ALTER in request code.
- `org_id` and `brand_id` on every table, same names everywhere. One name per idea: `brand_id`, `ad_account_id`, `person_id`, `created_at`, `created_by`.
- Real tables for orgs, people, memberships, roles, sessions and invites.
- Typed settings: org settings, brand settings, person settings, each a table with known columns or a (scope, key) pair with a declared list of keys. Job markers and locks move to a jobs table. Tokens move to an encrypted secrets store.
- One data access layer that adds the org filter, chunks at 100 values, batches writes and retries the busy error. No raw `prepare` in feature code.
- Sales tables named for what they are (orders, attribution) with a `source` column, so Shopify first and own tracking later is a new source and not a new table.
- A keep time on every growing table and one cleanup job.
- The old database stays untouched. The new one is loaded from it by a repeatable copy job, so switching back is only a matter of pointing the front end at the old workers.

---

## 5. What I could not check

- **The live database.** I did not query it. Table count live (121 in round 13 against 132 expected by code), row counts, real size, and which indexes exist on `tw_ad_attr` and `ad_creative` are NOT VERIFIED.
- **Settings keys built from variables.** The 195 figure is a lower bound from plain strings. The real number of rows is unknown without a live read.
- **Reader and writer counts** come from pattern matching on SQL keywords. A table named through a variable is missed. `routes.js` (a generated copy of route text) was left out on purpose.
- **Index fit.** I judged "no index on the hot query" by reading keys and a sample of queries, not by running query plans.
- **The other apps' databases** (ledger, supply) were not in scope. The calendar database was only read from its schema files.
- **The frozen files** (desk.js, buyer.js, season.js, standing.js, standingimg.js, buyerlist.js, metawrite.js) were read only where they create tables. Nothing in them was changed.
- **Whether secrets are also in Cloudflare secrets** as well as in the tables. I only checked that the code does not encrypt what it stores. I did not read any secret value.
