# Round 16 design: the new engine, starting from the data (2026-11-25)

Design only. Nothing was built, edited, deployed or called live. Never commit this file while the repo is public.
Built on the eight round 16 audits and rounds 13 to 15. I do not repeat their findings, I answer them.
No brand or client is named. "The old engine" = the two workers that run today. "The new engine" = this design.

Marks: VERIFIED = I read it in the copy of main today. FROM AUDIT = taken from a round 16 audit, not re-checked.
ASSUMED = my judgment. CF NOT RE-CHECKED = a Cloudflare limit I state from memory of the docs, to confirm before building.

## The answer in ten lines

1. Build the numbers first. One clean store of facts (sales, ad delivery, credited sales, costs), one file that defines every number, one small read API. Everything else becomes a customer of that store.
2. A new folder, `engine/`, two new workers, three new databases. It shares no code, no table and no secret with the old engine.
3. Every row carries `org_id` and `brand_id`. Code cannot reach the database except through one door that adds both filters.
4. Sales come from Shopify orders. Credited sales (attribution) are a plug: Triple Whale today, the platform's own count beside it, our own tracking later. Changing the plug changes no screen code.
5. Each outside service is one connector with one shape. Syncs run on queues, one message per brand per connector, with a run row for each.
6. The old engine keeps running untouched. A one-way bridge copies its data into the new store so the two can be compared day by day.
7. Two separate comparisons, never mixed: (A) new code on old data against the old engine, (B) Shopify data against Triple Whale data. A page group switches only after its comparison holds for 14 days.
8. Switching is a flag per page group per org. Switching back is the same flag. Target: under 5 minutes.
9. Not rebuilt: Studio, Social, back office, and the seven protected files. Ad changes keep going through the old engine until after Dec 1 and until the new write door is proven.
10. Biggest honest risks: D1 is small for per-ad-per-day facts across many customers, Shopify and Triple Whale will never match to the cent, and this plan shows nothing new on screen for its first steps.

## 1. Why start from the data

The audits found the same root under most problems (FROM AUDIT):
- Store revenue is typed by hand in at least 12 places with two formulas, MER has two versions, the channel split is built twice.
- A brand has seven column names, and `act_id` means two things.
- 30 files query the Triple Whale tables directly. Shopify stores no orders.
- A teammate's brand limit is applied by filtering the finished answer, so a field name decides whether data leaks.
- 7 screens fetch every brand to read one. 6 screens make one call per brand.

A clean store fixes these at the source. A screen, an automation, an AI lookup and a report all read the same row through the same definition. If the store is right, the rest is small.

What I VERIFIED today in the copy of main: the old fact tables are `tw_daily` (key act_id, date, metric: a long table, one row per metric per day), `daily_insights` (act_id, date), `ad_daily` (act_id, ad_id, date) and `tw_orders` (act_id, order_id) in `account-health/worker/schema.sql` lines 26, 91, 123, 213. And `profit/v5/config.js` (88 lines) builds both worker addresses in one place (lines 40 to 60). Both facts matter for the bridge and the switch below.

## 2. Folder and module layout

One new top-level folder. Two workers built from it. Nothing imports from `account-health/`, `profit/` or `ask/`.

```
engine/
  README.md              the map: every folder in one line each
  wrangler.api.jsonc     worker 1: answers HTTP (the read API, the write door, webhooks)
  wrangler.work.jsonc    worker 2: cron, queue consumers, workflows (no public routes)
  migrations/core/       numbered .sql files, the ONLY place a table is made or changed
  migrations/facts/
  src/
    api/
      routes.js          THE route table: method, path, who may call, scope, input, output, cache time
      router.js          matches a request to one row of routes.js, nothing else
      auth.js            turns a request into a caller, or refuses. The only place sign-in is checked
      envelope.js        the one answer shape and the one error shape
      handlers/          one small file per route group (store.js, paid.js, channels.js, changes.js ...)
    data/
      db.js              the data door: every query goes through it, org and brand are added here
      schema.js          table and column list generated from migrations (for tests and the AI catalogue)
      repo/              named queries per table family (facts.js, brands.js, people.js, jobs.js ...)
    metrics/
      registry.js        every number: id, plain name, formula, grain, unit, what null means
      money.js           the store money model, ported word for word with its comments
      rollup.js          builds the daily summary rows from the facts
      windows.js         "last 7 days" to real dates in the brand's time zone, one function
    connectors/
      _interface.js      the one shape every connector follows
      http.js            the one outbound fetch: time limit, retry, rate limit, call log
      vault.js           seals and opens stored tokens
      shopify/ meta/ google_ads/ tiktok_ads/ klaviyo/ triple_whale/ legacy_bridge/
    jobs/
      registry.js        every job: id, schedule, scope (org or brand), queue, time limit, off switch
      runner.js          the one runner: claim, run, record
      automations/       when / if / do / tell, moved from the old automations.js shape
    ai/
      client.js          the one paid AI call, the one price table, the one usage row
      lookups/           free code lookups over the metrics store
      budget.js          one money pool per org per month
    notify/
      notice.js          writes the in-app notice (the record)
      outbox.js          claim before send
      channels/          inapp.js, slack.js, email.js
    actions/
      door.js            propose, preview, apply, undo for any change to ads, store or email
    audit/log.js         the one audit writer
    obs/log.js           the one log line shape
  test/                  one command runs all; in-memory SQLite, every outside call faked
  tools/                 check-names.mjs, check-rules.mjs, gen-docs.mjs, parity.mjs
```

Two workers, not one, so a slow sync can never slow a page, and so the public surface is one small worker.

## 3. The request path, in one place

Every request to the API worker takes the same six steps, in `router.js`:

1. **Match.** Look the method and path up in `routes.js`. No match = 404. There is no other way to add a route.
2. **Who.** `auth.js` returns `{ org_id, person_id, role, brand_ids, via }` or refuses. `via` is one of: app session, machine key, share link, webhook, internal job. Public routes are rows in the table marked `public` with the proof they need (signature, token). FROM AUDIT: today there are at least 16 ways in and about 50 scattered checks.
3. **May they.** The route row names the roles allowed and whether it needs a brand. A brand named in the path, query or body must be in `brand_ids`. An empty list means none (today it means all). View-only roles cannot call any row marked `write`.
4. **Scoped handle.** The handler receives `ctx = { caller, db, clock, log, env_safe }`. `ctx.db` is already bound to the caller's org and brands. The handler cannot build an unscoped query because it never sees the raw database.
5. **Run and shape.** The handler returns plain data. `envelope.js` adds `meta` (window used, time zone, source, attribution model, as-of time, next cursor). The output is checked against the route's declared shape in staging and tests.
6. **Record.** One log line (request id, org, brand, route, status, milliseconds, database reads). Writes and sensitive reads also write one audit row.

Roles: owner, admin, member, viewer, client, machine key. One rule table for all of them, in the shape of today's client allow list (closed by default, FROM AUDIT: keep).

Sessions: a `session` table, 12 hour life with silent renewal, ended at once by deleting the row. Machine keys copy the connectai.js pattern: hashed, named, expiring, revocable. No code ever mints an owner session to call itself; jobs call functions, not HTTP.

Open decision (ASSUMED): cookie or header for the session. A secure cookie needs the API on the same site as the screens. Until the product has its own domain on Cloudflare, use a short-lived bearer token kept in memory with a renew call, and an allow list of origins instead of `*`.

## 4. The data model

### 4.1 Three databases, by job

| Binding | Holds | Why separate |
|---|---|---|
| `CORE` (D1) | orgs, people, brands, connections, settings, jobs, audit, notices, changes | small, read on every request |
| `FACTS` (D1) | the fact tables and the daily summary | big, written by syncs, can be split later |
| `RAW` (R2) | the untouched answer from each outside service, by `org/brand/connector/date/` | cheap, lets a day be rebuilt without calling the service again, and "delete this org" is "delete this folder" |

Plus `CACHE` (KV) for finished answers on closed days and for the switch flags, and one Durable Object class per connection for token refresh and rate limit state (section 5).

Every org row carries `facts_shard` (starts at 1 for everyone). If `FACTS` nears its size limit, add `FACTS_2` and move orgs by number. CF NOT RE-CHECKED: 10 GB per D1 database on the paid plan, 100 bound values per statement. FROM AUDIT: the old database was 265 MB for one agency.

### 4.2 Rules for every table

- `org_id TEXT NOT NULL` first, `brand_id` second where it applies. One spelling. Ids are random (`org_`, `brn_`, `per_` prefixes), never made from a name.
- Time is `created_at`, `updated_at` (UTC, ISO text). A day is `day` (YYYY-MM-DD in the brand's time zone). A person is `person_id`.
- Money is integer minor units (`_cents`) with a `currency` column. No floats.
- No JSON column for anything that is filtered or summed. JSON only for raw payload pointers and free options.
- Every table has a keep-for rule in `data/retention.js`. A nightly job trims.
- Tables are made only by files in `migrations/`. A `schema_migration` table records what ran.

### 4.3 CORE tables (key in brackets)

| Table | Key | What it is |
|---|---|---|
| `org` | (org_id) | a customer. edition (agency or brand), time zone, facts_shard, status |
| `person` | (person_id) | one human, by email |
| `member` | (org_id, person_id) | role in that org |
| `member_brand` | (org_id, person_id, brand_id) | brand limits. No rows for a limited role = no brands |
| `session` | (session_hash) | org_id, person_id, expires_at |
| `api_key` | (key_hash) | org_id, person_id, name, scopes, expires_at, revoked_at |
| `brand` | (org_id, brand_id) | name, time zone, currency, status |
| `brand_alias` | (org_id, source, external_id) | maps old `act_id`, slug, shop, ad account id to brand_id. The bridge reads this |
| `connection` | (org_id, connection_id) | brand_id or null for org level, connector, external account id, status, last_ok_at, last_error |
| `credential` | (org_id, connection_id) | sealed token, key version. Read only by `vault.js` |
| `org_setting`, `brand_setting` | (org_id, [brand_id], key) | typed keys listed in one registry file. No secrets, no counters |
| `goal` | (org_id, brand_id, platform, from_day) | dated goal rows (measure, target), replaces the goals JSON |
| `cost_rule`, `expense` | (org_id, brand_id, id) | dated rules, ported from the good cost design |
| `attribution_model` | (model_id) | `tw_last_platform_click`, `platform_reported`, later `own_last_click` |
| `change` | (org_id, change_id) | every change to ads, store or email: before, after, who, why, undo state |
| `audit_log` | (org_id, audit_id) | who, what, target, via, when. Sign-ins, access changes, share links, exports |
| `job_run` | (org_id, run_id) | job id, brand_id, slot, status, started, ms, outside calls, error, ai_cents |
| `sync_run`, `sync_cursor` | (org_id, connection_id, ...) | one row per sync, and where each stream got to |
| `outbox` | (org_id, outbox_id) | a message to send: channel, to, body ref, status, claimed_at, sent ref |
| `notice`, `delivery_pref` | (org_id, notice_id), (org_id, person_id, kind) | the in-app record, and where each person wants each kind |
| `automation`, `automation_run` | (org_id, automation_id) | carried over in today's shape (FROM AUDIT: already right) |
| `ai_usage`, `ai_budget` | (org_id, usage_id), (org_id, month) | one row per paid call; one pool per org per month |
| `share_link` | (token_hash) | org_id, brand_id, kind, expires_at, revoked_at. Always both |
| `webhook_event` | (connector, event_id) | so an event is handled once |
| `parity_result` | (org_id, brand_id, day, metric, pair) | old value, new value, gap. Section 13 |

### 4.4 FACTS tables: one per grain

| Table | Key | Main columns |
|---|---|---|
| `fact_order` | (org_id, brand_id, source, order_id) | day, placed_at, customer_key (hashed), is_new_customer, gross, discounts, refunds, tax, shipping, net, currency, channel |
| `fact_order_line` | (org_id, brand_id, source, order_id, line_id) | product_id, variant_id, qty, net |
| `fact_refund` | (org_id, brand_id, source, refund_id) | order_id, day, amount. A refund belongs to the day it happened |
| `fact_store_day` | (org_id, brand_id, source, day) | orders, gross, discounts, refunds, tax, shipping, net, new_orders, new_net, returning_net |
| `fact_ad_day` | (org_id, brand_id, platform, ad_id, day) | account, campaign, ad set ids; spend, impressions, reach, clicks, link_clicks, video counts; the platform's own purchases and revenue |
| `fact_attribution_day` | (org_id, brand_id, model_id, platform, ad_id, day) | credited_orders, credited_revenue, credited_new_orders |
| `fact_email_day` | (org_id, brand_id, source, day) | sends, opens, clicks, credited_revenue |
| `fact_cost_day` | (org_id, brand_id, day) | product cost, shipping cost, fees, extra spend that counts as ad spend. Built from the dated rules |
| `dim_campaign`, `dim_adset`, `dim_ad`, `dim_product` | (org_id, brand_id, platform, id) | names, status, parents. Slowly changing, overwritten |
| `agg_brand_day` | (org_id, brand_id, day) | the summary row: revenue, spend, spend_all, orders, new customers, by channel. Built by `rollup.js` only |

`source` is `shopify`, `legacy_tw` or later `own`. `brand_setting.sales_source` picks which one the rollup reads. That one setting is how a brand moves off Triple Whale, and how it moves back.

Home, Today and every list page read `agg_brand_day` with one grouped query for all the brands the caller may see. That removes both "fetch all to read one" and "one call per brand".

### 4.5 How old data is copied in and kept in step

A connector named `legacy_bridge`. It is the only code that knows the old table names.

- It reads the old database through a second binding, `OLD_DB`, wrapped so only SELECT can run. It never writes there.
- First load: `tw_daily` to `fact_store_day` with source `legacy_tw` (pivoting the long rows using the field notes in the old money code), `daily_insights` and `ad_daily` to `fact_ad_day`, `tw_ad_attr` to `fact_attribution_day` under model `tw_last_platform_click`, `tw_orders` to `fact_order`, brands and connections to `brand`, `brand_alias`, `connection`.
- Keeping in step: hourly, re-copy every row whose `synced_at` is newer than the cursor, and re-copy the last 35 days once a night (old rows are rewritten when late orders land).
- People, roles, goals and cost rules are copied the same way, one way only, until ownership moves (section 13).
- ASSUMED: `tw_ad_attr` and `ad_creative` have no CREATE TABLE in the repo (FROM AUDIT), so their real keys must be read from the live database before the bridge is written. One read-only schema dump, with the owner's yes.
- Before Dec 1 the bridge runs only against an exported copy loaded into staging. It does not read the live database during the sale. FROM AUDIT: the old database has already reported "overloaded" once.

## 5. Connectors

One interface, in `connectors/_interface.js`. Every connector exports the same things:

```
id, label, scope ('org' | 'brand'), auth ('oauth' | 'key' | 'app_install')
connect(ctx, input)        check the token with one real call, seal it, never return it
streams                    list of { id, grain, schedule, backfill_days }
sync(ctx, stream, cursor)  fetch one page, write RAW, upsert FACTS, return the next cursor
webhooks                   list of { topic, verify, handle }   (signature checked on the raw body, fail closed)
actions                    list of { kind, preview, apply, undo }  (used only by actions/door.js)
limits                     the service's own rate rules, as data
notes.md                   the hard-won facts about this service, carried from the old comments
```

- **Per org tokens.** No global key for any service. Each org connects its own Meta, Google, Slack, Klaviyo. Tokens live in `credential`, sealed with AES-GCM under a key held as a worker secret, with a key version so it can be rotated. Never in a URL.
- **One outbound call.** `http.js` is the only file allowed to call `fetch`. It adds a time limit (10 seconds unless the connector says otherwise), bounded retry with Retry-After, the API version from one constant, and a count per org, brand and connector written to `sync_run`.
- **One lock per connection.** A small Durable Object per `connection_id` holds the back-off state and does token refresh, so two jobs cannot refresh a single-use token at once and writes obey the same "stop" that reads do. This is the one place a Durable Object truly fits.
- **Sync on queues.** Cron enqueues one message per (connection, stream) that is due. The consumer runs one page, saves the cursor, and re-enqueues itself if there is more. One brand's slow service delays only that brand. Queues: `sync`, `jobs`, `outbox`, `ai`, each with 3 retries and a dead letter queue that raises a notice. CF NOT RE-CHECKED: queue batch and retry settings, and the subrequest limit per invocation.
- **Backfill** (a new brand's two years of orders) is a Workflow: many steps, sleeps between pages, survives restarts. The only other Workflow is "delete this org".

Shopify first: subscribe to order create, update and refund webhooks, backfill by bulk query, write `fact_order`, `fact_order_line`, `fact_refund`, and rebuild the touched `fact_store_day` rows. Amazon and Attentive have no connector today (FROM AUDIT). They stay visible only through `legacy_tw` until someone builds them. The design does not pretend otherwise.

## 6. The one definition of each number

`metrics/registry.js` is the only place a number is defined. Each entry:

```
{ id: 'revenue', name: 'Revenue', unit: 'money', grain: ['brand_day'],
  from: 'agg_brand_day.revenue_cents',
  rule: 'Store sales after discounts and refunds, before tax and shipping.',
  null_when: 'the brand has no sales source connected' }
```

The first set (names follow the glossary proposed in the contract audit):

| id | Definition |
|---|---|
| `revenue` | net store sales after discounts and refunds, before tax. One function in `money.js`, ported with its comments and its reconciliation notes |
| `orders`, `new_customers` | paying orders only; zero value and sample orders dropped |
| `spend` | what the ad platforms report as spent |
| `spend_all` | `spend` plus costs the customer marked "counts as ad spend" |
| `mer` | `revenue` / `spend_all` |
| `new_customer_mer` | new customer revenue / `spend_all` |
| `roas` | credited revenue / one platform's spend. Always returned with `attribution` |
| `cac` | `spend_all` / `new_customers` |
| `aov` | `revenue` / `orders` |
| `contribution` | `revenue` minus product, shipping and fee costs minus `spend_all` |
| `ctr`, `cpm`, `frequency`, `hook_rate`, `hold_rate` | from platform delivery only |

Rules that hold everywhere:
- Unknown is `null`, never 0 (FROM AUDIT: the old `sum()` already does this, keep it).
- A ratio is computed on the server from summed parts. A screen never divides. A test greps `profit/v5` pages for sales divided by spend.
- Every answer says its `source` and `attribution` in `meta`.
- The free AI lookups, automations, alerts and reports read through the registry. There is no second path.
- `tools/gen-docs.mjs` prints the registry as the glossary page the owner and customers can read.

Two old formulas disagree on returns (FROM AUDIT). The registry picks one (after returns). The comparison in section 13 will show the old "what moved" pages higher on days with returns. That is an expected, listed gap, not a bug in the new engine.

## 7. Jobs and automations: one runner

- `jobs/registry.js` lists every job: id, plain description, schedule in the org's or brand's own time zone, scope, queue, time limit, off switch default, whether it can reach someone outside.
- One cron (every 5 minutes) asks "what is due", writes a `job_run` row with status `queued` and a unique slot key (job, org, brand, slot time), and enqueues it. The unique key is the only idempotency pattern. A second enqueue of the same slot does nothing.
- `runner.js` consumes: marks `running`, runs with the time limit, records `done`, `failed` or `deferred` with milliseconds, outside calls and AI cents. History is kept 90 days.
- No job loops over all brands. A job is one brand, or one org.
- Hard-coded agency routines do not become jobs. They become automations (when / if / do / tell) that an org turns on. FROM AUDIT: about 22 of the 62 old jobs are product, about 22 are one agency's routine, about 12 are personal. Only the first group is ported as jobs. The second group ships as off-by-default automation templates. The third is not ported.
- Switches are per org, all read one way: off unless on.
- A dead letter, three failures in a row, or a job late by two slots raises one in-app notice to org admins, once per fault.

## 8. AI

- **Free first.** `ai/lookups/` answers fixed questions from `agg_brand_day` and the registry with code only. Port the old lookups.js idea (FROM AUDIT: 25 lookups, switched off today). It is on by default here. A lookup never touches a budget.
- **One paid client.** `ai/client.js` is the only file allowed to call an AI vendor. Input: feature id, org, brand, person, model tier (small, middle, large), prompt parts. It applies one price table, writes one `ai_usage` row with the four token counts and cents, and returns usage to the caller. The lint check fails the build on any other vendor URL.
- **One pool.** `ai_budget` holds each org's monthly allowance and spend in cents. The client reserves an estimate with one atomic UPDATE (`... WHERE spent_cents + ? <= cap_cents`) before the call and corrects it after. No counter lives in a key-value row. Over the cap fails closed with a plain sentence.
- **No AI on a timer by default.** A scheduled AI read is an automation an org turned on, with a stated cost per run.
- **The assistant** (ask/engine.js) is ported late, as a leaf, with its SQL tool pointed at `FACTS` and `agg_brand_day` only, through views bound to the caller's org and brands. It has no any-route tool. It proposes changes through the action door like a person.
- Outside text (Slack lines, web pages, notes) is always passed as labelled material.

## 9. Notifications: in app first

- `notify/notice.js` writes the `notice` row. That row is the record and what the bell shows.
- If the person's `delivery_pref` asks for Slack or email for that kind, an `outbox` row is added. The consumer claims it (queued to sending in one UPDATE), sends, stores the reference. A half-sent message is never retried automatically.
- Slack is a connector an org may connect, with its own app install. Email goes through a product mail service, not a personal mailbox.
- Anything addressed to a client is created as a held draft that a team member releases. FYI kinds fold into one end-of-day digest (FROM AUDIT: keep the lane rule).
- An org with no Slack loses nothing.

## 10. The API that profit/v5 uses

- One address, paths under `/v1/`. About 30 read routes and one write door, as sketched in the contract audit. All take `brand_id` or `brand_ids`, `from` and `to`, `limit` and `cursor`.
- `routes.js` is the contract. Each row has an input shape and an output shape. `gen-docs.mjs` writes the docs page and a `v1.d.ts` types file the screens can import. A route not in the file does not exist.
- One envelope: `{ data, meta }` or `{ error: { code, message, request_id } }`. Raw exception text never leaves the worker.
- Reads: `/v1/me`, `/v1/brands`, `/v1/brands/{id}`, `/v1/store/summary`, `/v1/store/days`, `/v1/store/products`, `/v1/store/customers`, `/v1/paid/summary`, `/v1/paid/days`, `/v1/paid/campaigns`, `/v1/paid/ads`, `/v1/channels`, `/v1/email/summary`, `/v1/changes`, `/v1/suggestions`, `/v1/notices`, `/v1/jobs/health`, `/v1/connections`, `/v1/metrics` (the glossary), `/v1/ask`, `/v1/ask/usage`.
- Write door: `POST /v1/actions` `{ kind, brand_id, target, change, why }` returns a preview; `POST /v1/actions/{id}/apply`; `POST /v1/actions/{id}/undo`. One tap, one change row, one undo, for ads, store and email.
- Caching is declared per route. Days before yesterday are kept in KV for hours, keyed by org, brand, route and window. A sync that rewrites a day deletes that day's keys. Live numbers are short.
- Breaking changes go to `/v2`. Adding a field is not breaking.
- In v5, a thin adapter in the data layer maps each page's needs to the glossary. The adapter can be fed by the old workers or by `/v1`. Build the adapter first.

## 11. Security and audit

- Org and brand scope is enforced in `data/db.js`, not by memory. A test fails if any file outside `data/` calls `prepare`.
- Tokens sealed at rest. Session and key secrets are separate secrets, each with one job. No literal fallbacks: a missing secret refuses to start.
- `audit_log` gets a row for: sign-in and failed sign-in, member added or removed, role or brand list changed, connection made or removed, share link made or opened, export, settings change, every action applied or undone, every machine key call that writes.
- Share links always have an expiry and a revoke.
- Webhooks fail closed. Public AI routes have a rate limit and a budget.
- Retention per data kind, "delete this brand" and "delete this org" as jobs, files under `org/brand/` in R2.
- Customer personal data is kept to the minimum: `customer_key` is a keyed hash, no names, emails or addresses in `FACTS`. The Shopify erase webhook deletes that key's rows.
- Staff access to a customer's org is a named, time-limited, logged grant, not a master token.

## 12. Environments, deploy, tests, observability, naming

**Environments.** `local` (wrangler dev with local D1), `preview` (one per pull request, on a preview database seeded with a made-up org), `staging` (its own three stores, a copy of exported old data, real sandbox connections for one test org), `production`. No environment shares a database with another or with the old engine, except the read-only `OLD_DB` binding in staging (exported copy) and production (live, after Dec 1).

**Deploy.** Only the GitHub job deploys. It runs: names check, rules check, all tests, migrations on staging, deploy to staging, smoke routes, then production. The worker answers `/v1/health` with its commit id. A laptop deploy is refused by the token's scope (ASSUMED: needs a deploy-only token held by GitHub alone). Production deploys go out as a new version with the previous one kept for instant rollback. CF NOT RE-CHECKED: gradual version rollout percentages.

**Tests.** Keep the old style (in-memory SQLite, every outside service faked, plain-English checks), add one command and a red-blocks-deploy rule. Required sets: scope tests (a caller from org A can read nothing of org B, for every route in the table, generated from `routes.js`), money tests (the old 8 cost and money test files ported as the acceptance set), contract tests (every route's answer matches its declared shape), connector tests against recorded payloads, and the old brand guard's hole-fix history as cases.

**Observability.** Workers Logs turned on in config. One JSON log line per request and per job with request id, org, brand, route or job, status, milliseconds, database reads, outside calls. `job_run` and `sync_run` are the history. `/v1/jobs/health` and a connections page show, per brand: last good sync per stream, rows written, last error in plain words. A number on screen can be traced: `meta.as_of` to `sync_run` to the raw file in R2.

**Naming rules (checked by `tools/check-names.mjs`).**
- `org_id`, `brand_id`, `person_id` only. The words `act`, `act_id`, `account_id` for a brand are banned.
- Tables: `fact_*` one grain each, `dim_*`, `agg_*` built only by rollup, everything else a singular noun. No prefix that names a worker or a vendor.
- Files are named for what they hold in plain words. No history names.
- One helper for each of: money format, date math, JSON parse, settings read. Defined once, imported.
- No email address, domain, Slack id, brand id, brand name or time zone literal in `src/`. A grep test enforces it.
- No file over 400 lines, no function over 80, no line over 140 characters.
- Comments say why. Dates and incident stories go in the commit and in `notes.md` per connector.
- No silent catch: a caught error is logged or returned as `null` with a reason field. The pattern `.catch(() => null)` is banned outside `http.js`.

## 13. The migration

Rule for the whole move: the new engine never writes to an old table, and the old engine is never edited. The seven protected files stay as they are; nothing below touches them, before or after Dec 1, until the owner says so.

| # | Step | Size | Runs beside the old engine as | Gate before moving on |
|---|---|---|---|---|
| 0 | Skeleton: folders, router, auth, data door, migrations, job runner, log line, deploy job, staging. One route (`/v1/health`) | medium | nothing live | all checks green from the GitHub job |
| 1 | CORE tables, people and orgs, sessions, the rule table, audit log | medium | unused | scope tests pass for two made-up orgs |
| 2 | FACTS tables, the metrics registry, `money.js` ported, rollup | large | unused | ported money tests pass |
| 3 | `legacy_bridge` on an exported copy in staging (before Dec 1), then live read-only (after Dec 1) | medium | reads old data hourly | comparison A starts |
| 4 | Read API for store, paid, channels, brands, changes. v5 adapter | large | shadow: v5 still reads the old workers | comparison A within limits 14 days running |
| 5 | Switch page group 1 (Home, Today, This month, Profit, Weeks, Side by side) to `/v1` by flag, one org | small | old engine still syncing everything | one week with no switch-back |
| 6 | Shopify connector: orders, refunds, webhooks, backfill, into `source = shopify` | large | shadow beside `legacy_tw` | comparison B within limits 14 days per brand |
| 7 | Flip `sales_source` to `shopify`, one brand at a time | small | Triple Whale rows keep arriving through the bridge | owner signs off the listed gaps per brand |
| 8 | Meta, Google, TikTok, Klaviyo read connectors with per org tokens, replacing the bridge stream by stream | large | each stream shadows its bridged twin | spend matches to the cent for 14 days |
| 9 | Notices, outbox, automations runner, free lookups, AI client and budget | large | old Slack posts keep running | a test org runs a week with Slack off |
| 10 | Action door. First as a pass-through to the old engine's ad write route (after Dec 1), later with its own Meta action connector | large | the old write path stays the only writer to ad accounts until proven | 50 applied and undone changes match the old change log |
| 11 | Ownership of settings, goals, costs, people moves to the new engine, with a reverse feed back to the old engine through its own HTTP routes | medium | old engine stays usable for switch-back | reverse feed checked daily for 2 weeks |
| 12 | Final switch: old crons turned off (not deleted), old workers kept deployed for 60 days | small | fallback only | owner's yes |

**Comparison A (new code, old data).** A nightly job in the work worker asks the old engine for each brand's day totals through its normal read routes with a machine key, and computes the same numbers from bridged rows through the registry. It writes `parity_result` per brand, day and metric. Limits: spend and orders exact, revenue within 0.5%, with the returns gap from section 6 listed as expected. This proves the port of the code without changing the data.

**Comparison B (new data, same code).** The rollup is run twice per brand per day, once on `legacy_tw` and once on `shopify`, and the gap stored. This proves the source change without changing the code. Expected gaps are written down per brand before the flip (order time zone edge, refunds dated on the refund day, tax and shipping treatment, test and sample orders).

A parity page in the app shows both as a plain table: brand, metric, days inside the limit, worst day. No page group moves on a feeling.

**Switching and switching back.** A flag per org and per page group (`engine: old | new`) lives in `CACHE` and is served to v5 at start. v5 already builds its worker addresses in one file (VERIFIED), so the adapter reads the flag there. Flipping it back takes effect on the next page load. Because the old engine never stopped syncing and the new one never wrote to its tables, the old side is current at any moment through step 10. After step 11 the reverse feed keeps it current for settings. CF NOT RE-CHECKED: KV changes can take up to about a minute to be seen everywhere, so "minutes", not "seconds".

**Deliberately not rebuilt.** Studio and video making, Social posting, the back office (contracts, billing, new client flow, check-ins, meetings, team ratings), the creator program, the Slack-first assistant behaviours, the old calendar database, and the seven protected files. They keep running on the old engine and v5 keeps calling them there through the same adapter. They are decided one by one after step 12.

**What parallel agents can build safely.** After step 0 fixes the interfaces (ctx shape, connector interface, route row shape, registry entry shape), these do not touch each other's files: each connector folder; each API handler group; the metrics registry and money port; notices and outbox; AI client and lookups; the parity tool; the v5 adapter. Not parallel: the data door, auth, migrations numbering and `routes.js` itself, which need one owner each. Migrations are merged one at a time.

## 14. The top risks of this design, honestly

1. **D1 may be the wrong size for the facts.** Per-ad-per-day rows for many customers grow fast, D1 has one writer per database and a size cap, and heavy group-by queries bill rows read. The shard number and the R2 raw archive buy time. They do not remove the risk. If it bites, the fact store moves to another store behind `data/repo/facts.js` and nothing else changes. I have not sized this with real row counts.
2. **Shopify and Triple Whale will not match.** Different rules for returns, tax, new customer and time zone. Comparison B will show gaps that are definitions, not bugs. Someone has to decide per gap which is right, and reports already sent to clients used the old number.
3. **Attribution still depends on Triple Whale.** Making it a plug does not make a replacement. Until own tracking exists, the only other choice is the platform's own count, which the owner already distrusts.
4. **Value arrives late.** Steps 0 to 3 change nothing a user sees. With one owner under daily pressure there will be a pull to skip the comparisons or to add features to the old engine meanwhile, which widens the gap the bridge must cover.
5. **The bridge reads tables nobody fully defined.** Two have no schema in the repo and 96 columns were added by silent ALTER (FROM AUDIT). The bridge can break when the old engine changes shape. It needs its own daily check and an alarm.
6. **Two engines cost double for months.** Two sync paths hit the same outside rate limits, and Meta's limit is per app. The new Meta connector must use its own app or wait until the old sync is off for that brand.
7. **The reverse feed in step 11 is the weakest part.** Writing back through the old engine's routes keeps switch-back possible but is exactly the kind of dual write that drifts. Keep it short and for few settings, or accept that after step 11 a switch-back loses recent settings edits.
8. **The data door is a rule, not physics.** One raw query outside `data/` leaks across customers. The lint check and generated scope tests are the defence. A stronger wall (a database per org) is not practical with fixed D1 bindings. CF NOT RE-CHECKED.
9. **The summary table can be stale or wrong.** If the rollup lags or a late refund is missed, every page is wrong in the same way. `meta.as_of` and a rebuild-a-day job reduce it, they do not remove it.
10. **Things that are not numbers get less attention.** Production boards, requests and creative work are most of the daily use. A data-first order pushes them to the end, on the old engine, behind the adapter.

## 15. What I verified and what I assumed

- VERIFIED today by reading the copy of main: the keys and columns of `tw_daily`, `daily_insights`, `ad_daily`, `tw_orders` in `account-health/worker/schema.sql`; that `profit/v5/config.js` builds both worker addresses in one place and reads overrides on localhost only.
- FROM AUDIT, not re-checked: every count and file line quoted from the eight round 16 audits.
- CF NOT RE-CHECKED: D1 size and bound value limits, queue retry and batch settings, subrequest limits, KV propagation time, Workers version rollout, whether a deploy token can be limited to GitHub. Check each against the current docs before step 0.
- ASSUMED: step sizes, the 14 day and 0.5% gates, the 12 hour session, the 10 second call limit, the 35 day re-copy window. These are starting values for the owner to change.
- Not done: no sizing of fact rows per brand per year, no test of the bridge, no query plans, no check of which secrets are live.
