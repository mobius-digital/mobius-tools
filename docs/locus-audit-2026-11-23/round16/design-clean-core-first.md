# New engine design, angle "clean core first" (round 16, 2026-11-25)

Read only work. Nothing was edited in the code copy, nothing committed, deployed or called live. Never commit this file while the repo is public.
Built on the eight round 16 audits and rounds 13 to 15. I do not repeat their findings; I cite them as "audit: routing", "audit: data" and so on.

Marks: VERIFIED = I read it today (code line, audit file, or Cloudflare docs page). ASSUMED = my judgement, not tested. DOCS = read on developers.cloudflare.com today through a page summariser, so re-read the exact number before relying on it.

## The answer in ten lines

1. Build one new worker app in a new folder, `engine/`, with a small kernel (`platform/`) and ten domain folders. The kernel is the only place that knows how to do auth, database access, outside calls, jobs, AI calls and messages. Domains may not do those things any other way, and tests fail the build if they try.
2. One route table. Every route is one row: path, who may call it, org and brand scope, input shape, answer shape, cache rule. The router, the docs page, the access tests and the v5 client are all generated from that table.
3. New databases, designed fresh: `core` (orgs, people, brands, connections, records, logs) and `facts` (numbers per day, orders, ads). `org_id` and `brand_id` on every table, one spelling. Old data is copied in by a job, never by pointing the new code at old tables.
4. The old engine is not edited at all. The new engine reaches it only through one folder, `legacy/`, in two ways: it reads the old database to copy, and it calls a short list of old routes (ad changes, and writing records back so a switch back is possible).
5. One job runner on a queue. A timer only decides what is due and puts one small message per org, brand and job on the queue. Every run is a row. Nothing loops over all brands in one run.
6. One connector interface. Tokens are per org, encrypted, behind one function. Sync is a queue job per connection and stream.
7. Every number has one definition file. Sales carry a `source` (store or tracker), so moving off the paid tracker is a setting per brand, checked by a side by side compare first.
8. AI has one door. Code lookups first at no cost, one paid pool per org, one usage row per call.
9. Messages land in the app first. Slack and email are delivery choices per person, sent from one outbox.
10. Switch over is per page group, by a flag the screens read at start. Switch back is flipping that flag: minutes, no deploy. Before each switch the two engines are compared by a job for at least 7 days.

## 1. What this design takes from the audits (so nobody re-argues it)

- Routing speed is not the problem (1.4 microseconds for the whole chain, audit: routing). Clarity and safety are. So the route table is for audit, not speed.
- 2,220 hand written SQL statements, 724 with no brand word (audit: data, audit: security). So: one data door that adds the org and brand filter itself.
- 16 ways to prove who you are, roles in 4 text blobs that fail open (audit: routing). So: one auth step, tables for people, closed by default.
- 62 jobs in one 178 line function, 57 awaits in a row, no run history (audit: jobs). So: one runner, one row per run.
- Meta wrapped 7 ways, 32 direct AI calls, keys in 6 places unencrypted (audit: integrations, audit: AI). So: one connector interface, one AI door, one credentials table.
- Store revenue typed in 12 places with two formulas (audit: profit worker). So: one metrics folder, formulas ported word for word from `profit/worker/src/worker.js` lines 444 to 528 with their comments.
- v5 uses about 80 of about 605 route paths (audit: profit worker). So the new API is about 30 reads and one write door, not a port of 605.
- Things to carry over as they are: the client allow list idea (brandguard.js), connectai.js keys, automations.js tables and runner shape, shoptoken.js, klaviyo.js client, lookups.js, ask/engine.js as a leaf, the offline test harness, the money model comments.

## 2. Folder and module layout

One repo folder, one worker, one `wrangler.jsonc`. Plain JavaScript ES modules with JSDoc types (same as today, so the team and the AI helpers do not change tools). ASSUMED: TypeScript is not worth the build step now; the route and table shapes give most of the safety.

```
engine/
  wrangler.jsonc            one config: production, staging, preview
  app.js                    fetch, scheduled, queue entry points. About 60 lines. No logic.
  domains.js                the list of domain folders, in one place
  platform/                 the kernel. The ONLY place for these jobs.
    router.js               builds the matcher from every routes.js
    auth.js                 one "who is this" step, sessions, keys, share links
    access.js               one rule check for every role
    db.js                   the data door (scoped handle, named queries, batches)
    http.js                 the only outbound fetch: time limit, retry, count, log
    crypto.js               seal and open credentials, sign and check links
    jobs.js                 the runner: plan, enqueue, run, record
    events.js               "something happened" bus that automations listen to
    notify.js               notices, outbox, delivery
    audit.js                one audit row writer
    log.js                  structured log lines with request id, org, route
    errors.js               error codes and plain messages
    flags.js                switches per org and the switch over flags
    time.js                 dates in the brand's own time zone. No fixed zone.
    money.js, text.js, ids.js   the shared helpers (one copy each)
    testkit/                in-memory SQLite, fake fetch, fake clock, two seeded orgs
  orgs/        orgs, people, members, roles, invites, sessions, machine keys, billing plan fields
  brands/      brands, goals, rules, costs, expenses, share links
  connectors/  one folder per service: shopify/ meta/ google_ads/ klaviyo/ tiktok/ slack/ mail/ tracker/ ...
  metrics/     the one definition of each number, daily rollups, compare
  ads/         suggestions, the change door (preview, apply, undo), change log
  production/  cards, requests, reviews, files
  automations/ when / if / do / tell, templates, run log
  ai/          the one AI door, price table, lookups, assistant, usage
  notifications/ bell, preferences, digest (uses platform/notify.js)
  reports/     reports, frozen snapshots, client pages
  legacy/      the ONLY code that knows the old engine exists
  migrations/  numbered .sql files, core/ and facts/
  docs/        generated: routes.md, tables.md, jobs.md, settings.md, metrics.md
```

Every domain folder has the same seven files and nothing else at the top level:

| File | Holds |
|---|---|
| `routes.js` | its rows of the route table |
| `service.js` | the logic. Takes `ctx` and plain inputs. No request or response objects. |
| `queries.js` | every SQL statement of the domain, each with a name |
| `jobs.js` | its job definitions |
| `events.js` | events it emits and events it listens to |
| `schema.md` | its tables in words (generated from migrations, checked in) |
| `*.test.mjs` | offline tests |

Rules a test enforces on every pull request (ASSUMED doable as simple greps over `engine/`, about 12 checks):
- `.prepare(` appears only in `platform/db.js`. `fetch(` only in `platform/http.js`. A model vendor address only in `ai/`. `postMessage` only in `connectors/slack/`.
- A domain imports from `platform/` and from another domain's `service.js` only. Never another domain's `queries.js`.
- No email address, company domain, Slack id, brand id or worker address as a literal anywhere in `engine/` outside `testkit/`.
- No file over 600 lines, no line over 160 characters, no `catch` that returns an empty value without calling `log.swallowed(reason)`.
- Every table in `migrations/` has `org_id`. Every route row has an access rule. Every job has a time limit.

## 3. The request path, in one place

`app.js` calls `router.handle(request, env, exec)`. The steps are always the same and live in `platform/router.js`:

1. Make a request id. Start a timer.
2. Match the route in the table. No match: 404 in the standard error shape. The table is the whole list; a path not in it does not exist.
3. `auth.identify(request)` returns exactly one of: a person session, a machine key, a share link, a signed webhook, or nobody. One function, five kinds (today: 16, audit: routing).
4. Build the caller: `{ org_id, person_id, role, brand_ids, can_apply, can_see_money, via, key_id }`. An empty brand list means none (today it means all, audit: security 2.4).
5. `access.check(route, caller, input)`: the route row names the roles allowed, whether a brand is required, and which input field holds it. Brand ids in the path, query and body are all checked against `brand_ids`. Records fetched by id are checked by the data door, not by the handler.
6. Validate the input against the route's shape. Unknown fields are refused on writes.
7. Build `ctx = { caller, db, http, log, clock, flags, emit, notify, audit }` where `db` is already bound to the caller's org and brands. Call the handler.
8. Wrap the answer in the envelope, add the cache header the row declares, write one log line (route, org, ms, database reads, outside calls). On an error: a code and plain words, never the raw exception text (today 193 places leak it, audit: code health).

Sign in: Google sign in and an emailed one use link (keep the current link rules, clients.js line 105). The session is a random id in a `Secure, HttpOnly, SameSite=Lax` cookie, stored hashed in a `session` table, 7 days rolling, endable at once. Session lookups are cached in the isolate for 30 seconds, so ending a session takes at most 30 seconds. CORS allows only the app's own addresses. ASSUMED: v5 and the engine will share a parent domain so a cookie works; if not, a short bearer token in memory with a refresh cookie.

Roles (round 14 product shape): owner, admin, member, client, guest, plus machine key. One table of rules for all of them, in the shape of today's client allow list.

## 4. The data model

Two D1 databases from day one, reached only through `platform/db.js`:

- `core`: small and precious. Orgs, people, brands, connections, settings, records people typed, logs. Restorable with D1 Time Travel (DOCS: 30 days on the paid plan).
- `facts`: large and rebuildable. Numbers per day, orders, ads. If it is lost it can be filled again from the outside services and from the old database.

Why two: D1 caps a database at 10 GB (DOCS) and the old one is already about 265 MB for one agency, 55 MB of it cached ad rows (audit: data, from a code comment). Facts will grow about linearly with brands; core will not. The data door maps table to database, so moving a very large org to its own facts database later is a copy job, not a code change. No query may join across the two (D1 cannot).

Row shape for every table: `id` (random, prefixed: `org_`, `brd_`, `per_`), `org_id`, `brand_id` where it applies, `created_at`, `updated_at` (UTC ISO text), `created_by` (person or key id). Dates of business days are `day` (text, in the brand's own time zone, zone stored on the brand). Money is integer minor units plus `currency`.

Core tables (first cut, 34 tables against 130 today):

| Group | Tables | Key and notes |
|---|---|---|
| Orgs and people | `org`, `person`, `member` (org, person, role, can_apply, can_see_money), `member_brand`, `invite`, `session`, `machine_key`, `share_link` | `share_link` has `expires_at` and `revoked_at` on every row (today 1 of 16 token tables has both). Keys stored as a hash only (copy connectai.js). |
| Brands | `brand` (org, name, time_zone, currency, sales_source), `brand_goal` (dated rows, not JSON), `brand_rule`, `cost_rule`, `expense`, `expense_category` | Dated rule rows replace the 107 JSON columns for goals, budgets and report options. |
| Connections | `connection` (org, brand or null, connector, account_ref, status, last_sync_at, last_error), `credential` (connection, sealed blob, key_version), `oauth_state` | Take today's brands plus connections model as is and put an org above it (audit: data, keep list). |
| Settings | `org_setting`, `brand_setting`, `person_setting` (key, typed value) | Keys must exist in `platform/settings.registry.js` with type and default. No secrets, no counters, no job stamps in here. |
| Changes | `action` (kind, target, before, after, preview, status, undo_of), `audit_log` | One change log for ads, store and email (today 5 places). |
| Work | `card`, `card_event`, `request`, `comment`, `file` (R2 key under `org/brand/...`) | |
| Automations | `automation`, `automation_run`, `event_seen` | Port of the five tables in automations.js. |
| Notices | `notice`, `delivery_pref`, `outbox` | |
| Jobs | `job_run`, `sync_run`, `sync_cursor` | |
| AI | `ai_usage`, `ai_budget`, `ai_memory` | |
| Reports | `report`, `snapshot` | Images go to R2, not the row. |
| Migration | `legacy_map` (kind, old_id, new_id), `compare_run`, `compare_diff` | Deleted after the old engine retires. |

Facts tables:

| Table | Key | Notes |
|---|---|---|
| `store_day` | org, brand, day, source | Orders, gross, returns, tax, shipping, new and returning counts. `source` = `store` or `tracker`. |
| `store_order` | org, brand, source, order_ref | One row per order. Customer kept as a salted hash, never raw email. Has a keep-for rule. |
| `ad_day` | org, brand, connector, level, entity_ref, day | Spend and delivery from the platform only. |
| `ad_credit_day` | org, brand, connector, entity_ref, day, model, source | Credited sales. `source` says who did the crediting. |
| `ad_entity` | org, brand, connector, entity_ref | Names, status, parent, creative link. |
| `email_day`, `site_day`, `search_day` | org, brand, day, source | |
| `metric_day` | org, brand, day, metric, source | Long format for anything new (keep idea from audit: data). |

Data door rules (`platform/db.js`):
- A handler calls `ctx.db.run('brands.goalsFor', { brand_id })`. The SQL lives in `queries.js` with `:org` and `:brands` placeholders the door fills itself. A query without `:org` cannot be registered unless it is marked `system: true`, and system queries can only be called from jobs and `legacy/`.
- Lists of ids are passed as one JSON value and read with `json_each`, so the 100 bound values limit (DOCS, and it already broke a 600 card board, audit: data) cannot be hit. ASSUMED to work on D1; it is plain SQLite. Test first.
- Every read is counted per request. The log line carries the count, so "44 reads to show one brand" (audit: profit worker 2.7) shows up on day one.
- Writes that belong together go in one batch. The door also writes the audit row in the same batch for tables marked `audited`.
- Schema changes only through numbered files in `migrations/`, applied by the deploy job. No table is ever created from request code (today: 57 ensure functions, 301 call sites).

How old data is copied in and kept in step (all in `legacy/`):
- The new worker gets a binding to the old database and uses it for SELECT only (the door's legacy handle refuses anything else; D1 has no read only binding that I know of, ASSUMED).
- `legacy/map/*.js`: one small file per old table that is worth copying (ASSUMED about 35 of 130), each stating old columns, new columns and the id rule. This is where `act_id` is sorted into "brand" or "ad account" once (audit: data: it means both).
- First load: one Workflow per org walks table by table, in pages, and can resume (Workflows fit here: long, many steps, must survive a restart. DOCS: up to 10,000 steps by default, 1 MiB of saved state per step).
- Keeping in step, old to new: a queue job every 15 minutes. Daily fact tables: copy again the last 3 days plus today (the old sync deletes and rewrites its window, so a window copy is safe). Small tables (brands, connections, goals, costs, expenses, cards): compare a hash per row and upsert what changed. People and roles: read from the 4 settings blobs and written into `person`, `member`, `member_brand`, with "not listed" mapped to no access, then a person checks the list once.
- Secrets are not copied in bulk. Each connection is reconnected or its token is sealed on first use by a one time job the owner starts. ASSUMED acceptable for about 10 brands.
- New to old (only after a page group has switched): the 10 kinds of write v5 makes today (settings, brand rules, goals, ask settings and brief, expenses, costs, actions, my prefs; VERIFIED list in round 15) are also sent to the old engine's own routes through the service binding, from the outbox, so the old engine stays a true fallback. This is the price of "switch back in minutes".

## 5. Connectors

One interface, one folder per service. `connectors/<name>/index.js` exports:

```
{ id, label, scope: 'org' | 'brand',
  auth: { kind: 'oauth' | 'key' | 'app_install', start, finish, refresh, verify },
  streams: [ { name, table, every, window, pull(ctx, conn, range) } ],
  actions: { pause_ad: { preview, apply, undo }, set_budget: {...}, ... },
  webhooks: { verify(request, secret), handle(ctx, event) },
  limits: { per_minute, backoff },   notes: 'hard won API facts, carried from old comments' }
```

- Tokens: per org, per connection, in `credential`, sealed with AES-GCM using a key held as a worker secret, with a key version so the key can be rotated. Only `connectors/token.js` can open one (model: shoptoken.js, 152 lines, tested). A pasted key is checked with one real call before it is saved and never shown again.
- No global platform token in the new engine. Each org connects its own ad accounts with its own sign in. ASSUMED: the ad platform app review allows this for outside customers; round 13 approvals covers it, not re-checked.
- Refresh lock and rate limits: one small Durable Object class, `ConnectionGate`, one instance per connection. It makes sure a single use refresh token is used once (the race named in audit: integrations) and holds the "the platform said stop until" time, so every read and write obeys it (today 3 of many call sites do). This is the only Durable Object in the design.
- Sync: the planner puts `{ org, connection, stream, range }` on the `sync` queue. One message is one connection and one stream. The consumer has a time limit, writes a `sync_run` row (rows, ms, calls, error) and moves `sync_cursor`. Stale first ordering is kept as the retry rule. Queue retries 3, then a dead letter queue and a notice to the org admin (DOCS: consumer wall time 15 minutes, batch up to 100, delay up to 24 hours).
- Webhooks: one public route shape, `/hooks/<connector>/<connection_id>`, signature checked on the raw body, fail closed when no secret is set (fixes meetings.js line 281).
- Order of building: store (orders by webhook plus backfill; today no orders are stored from the store, audit: integrations), Meta read, tracker read (as a connector like any other), Google Ads read, email tool, then Slack and mail as delivery connectors. TikTok, Clarity, surveys and the rest follow by demand.

## 6. The one definition of each number

`metrics/defs.js` is the only place a formula may live. Each entry has a name, plain words, the formula, the inputs and a test with a worked example.

| Name | Definition |
|---|---|
| `revenue` | store sales after returns, before tax, shipping counted once. Ported from `dayEconomics`, comments included. |
| `spend` | what the platforms billed |
| `spend_all` | `spend` plus expenses the customer marked "counts as ad spend" |
| `mer` | `revenue / spend_all` |
| `roas` | credited sales over one platform's spend; always returned with `model` and `source` |
| `new_customer_mer`, `cac`, `aov`, `contribution` | ported the same way, one function each |

Rules: a number that is not known is `null`, never 0. A page never divides; the API returns the ratio. Every answer says `source` and the window it really used, in the brand's time zone. The two channel splits of today become one function. `brand.sales_source` picks store or tracker per brand; `metrics/compare.js` shows both side by side per day until the owner flips it. That is the whole plan for leaving the paid tracker: add the store source, compare, flip per brand, later add own tracking as a third `source`.

## 7. Jobs and automations: one runner

- Timers: one cron every minute and one nightly (DOCS: cron wall time 15 minutes; the planner needs seconds). The planner reads `platform/jobs.registry` (built from every `jobs.js`), works out what is due per org and brand in that brand's own time zone, and enqueues one message each. Nothing else runs on the timer.
- A job is a row in code: `{ name, domain, every or at, scope: 'org' | 'brand' | 'connection', time_limit_ms, retries, ai: false, outside_message: false, run(ctx, target) }`.
- Idempotency: one way. Key = job name + target + period. The runner inserts the `job_run` row first; if the key exists and is done, it stops. Outside messages use claim before send in `outbox` (keep idea from socialPostTick).
- Every run writes `job_run`: started, ended, status (done, deferred, failed), rows, outside calls, AI dollars, error code. Kept 90 days. A failed job shows in the app; three in a row raise one notice, not one per hour.
- Queues: `sync`, `jobs`, `ai`, `outbox`, each with a dead letter queue. `waitUntil` is used only for log flushing (DOCS: 30 seconds after the answer).
- Workflows only where a thing has many steps and must survive restarts: first data load, store order backfill, export an org, delete an org.
- Automations are jobs the customer owns: when / if / do / tell, ported from automations.js with its run log, event key, off by default, stop spend only when the owner allows it. The old engine's 72 rules are not ported as code; the 25 launch templates from round 14 are data rows. All off for a new org. No rule, name, hour or channel of the first agency is in code.
- Events: domains call `ctx.emit('ads.spend_stopped', {...})`. `automations/` and `notifications/` listen. This replaces the Slack first posts.

## 8. AI

- `ai/call.js` is the only function that may call a model. Inputs: caller, feature name, tier (`small`, `middle`, `big`), prompt parts. It labels outside text as material in one shared wrapper, checks the org budget, calls through `platform/http.js`, and writes one `ai_usage` row always (org, brand, person, feature, tier, model, four token counts, dollars, ms, error).
- One price table, `ai/prices.js`. Tiers map to model ids in one place.
- Budget: `ai_budget` per org per month, taken with one atomic update that refuses when the pool is used up. Lookups and judgement answers do not draw from the paid pool (round 14 decision 3); making things does.
- Free lookups first: port lookups.js (25 fixed queries, code matcher, smallest model only to pick, code writes the sentence). The queries run through the data door, so brand limits are real checks.
- The assistant: reuse ask/engine.js as a leaf (it already imports nothing from the worker). Its SQL tool gets `sqlWrap` set to the caller's org and brands (the hook exists and is unused today, audit: security 2.3). No "call any route" tool; tools are the route table rows marked `ai: true`, called as the asker, never as the owner.
- Timed AI work exists only as an automation with its cost shown, off by default.
- Machine doors: one kind of key (copy connectai.js). The owner's own door becomes the same kind of key with a wider scope and an expiry.

## 9. Notifications

- `notify.send({ org, to: person or role, kind, title, body, link, brand, dedupe_key })` writes a `notice` row. The bell and the home list read `notice`. That row is the record.
- Delivery: each person sets, per kind, in app only, plus email, plus Slack, plus a daily digest. The outbox sends; a failed send is retried and visible.
- Slack is a connector an org may add. Email goes out from the product's own domain through a mail service (which one is ASSUMED open; today mail goes from the owner's own mailbox, round 13).
- Policy carried over from lane.js: an ask has one person and one action; an FYI never posts alone, it goes into the digest. Anything to a client is a held draft until a person taps send.

## 10. The API that v5 uses

- Base `/v1`. The route table generates `docs/routes.md` and an OpenAPI file; v5 gets a generated `client.js` with one function per route.
- Envelope: `{ data, meta: { as_of, window: { from, to, tz }, source, attribution, partial, next } }` or `{ error: { code, message, request_id } }`.
- Glossary used everywhere: `brand_id`, `revenue`, `spend`, `spend_all`, `mer`, `roas`, `from`, `to`, `limit`, `cursor`. Lists default to 50 rows.
- About 30 reads, each taking `brand_id` or `brand_ids` so no page makes one call per brand: `/v1/me`, `/v1/brands`, `/v1/brands/{id}`, `/v1/settings`, `/v1/store/summary|days|products|customers|plan`, `/v1/paid/summary|days|campaigns|ads|creatives`, `/v1/channels`, `/v1/email/summary`, `/v1/site/summary`, `/v1/search/terms`, `/v1/suggestions`, `/v1/changes`, `/v1/live`, `/v1/cards`, `/v1/requests`, `/v1/my-work`, `/v1/meetings`, `/v1/calendar`, `/v1/reports`, `/v1/links`, `/v1/costs`, `/v1/expenses`, `/v1/ask`, `/v1/ask/usage`, `/v1/notices`, `/v1/automations`, `/v1/health` (returns the commit id).
- One write door: `POST /v1/actions { kind, brand_id, target, change, why }` returns a preview; `POST /v1/actions/{id}/apply` applies; `POST /v1/actions/{id}/undo` undoes. Ads, store and email changes all use it. Until the protected files may be touched, `ads/` forwards apply and undo to the old engine through `legacy/` and records the real person in `audit_log`.
- Caching: each row declares `cache: { seconds, stale_on: [events] }`. Closed days are cached for hours in KV keyed by org, route and input; a save emits an event that clears only its own keys (today any save by anyone clears everything, audit: profit worker 2.10).
- v5 side: v5 already has one `api()` and one config file for worker addresses (VERIFIED, profit/v5/config.js). Step one is a thin client adapter in v5 that turns today's old answers into the new glossary, so pages stop guessing field names. Then each page group has a flag: old or new engine. Pages for things not rebuilt keep calling the old workers.

## 11. Security and audit log

- Tenancy is enforced in three layers: the access check (route row), the data door (org and brand in every query), and a test that seeds two orgs and calls every route in the table as org A, failing if any org B id comes back. The test is generated from the route table, so a new route is covered the day it is added.
- `audit_log`: who, org, brand, what, before, after, via (app, key, automation, AI), request id. Written for sign in, failed sign in, people and role changes, connection changes, share links made and opened, exports, settings, every action. Kept 2 years. ASSUMED number.
- Secrets: sealed in `credential`; signing keys are separate secrets per purpose (session, links, webhooks), no fallbacks, start up fails if one is missing.
- Keep-for rules per table in one file (`platform/retention.js`) and a nightly trim job. "Delete this brand" and "delete this org" are Workflows that also clear R2 under the `org/brand/` prefix. Stored Slack text is off unless an org turns it on per channel with a time limit (round 14 decision 9).
- Public routes are a short list in one file; each names its proof (token, signature, state). Rate limits on sign in, share links and any public route that can spend AI money.

## 12. Environments, deploy, tests

- Three environments in one `wrangler.jsonc`: `production`, `staging` (own databases, queues, bucket, test connections), and a preview address per pull request that uses a shared preview database filled with made up data. No environment shares a database with another.
- Deploys only from GitHub Actions. The job: run all tests, apply migrations to staging, deploy staging, run a smoke list against staging, then on merge apply migrations to production and deploy. A hand deploy is blocked by not giving anyone the deploy key outside the job (ASSUMED: owner agrees). `wrangler` version pinned.
- Migrations follow add first, remove later: a deploy never needs a column the last version would break on, so a code roll back is always safe.
- Roll back of the new engine itself: redeploy the last version from the job (Cloudflare keeps versions; exact command not re-checked today).
- Tests: `node --test` over `engine/**/*.test.mjs`, in-memory SQLite, fake fetch, fake clock (keeps today's harness style, 61 files, audit: code health). Layers: unit tests per service; contract tests generated from the route table (input and answer shapes); the two org tenancy test; the rule greps from section 2; metric tests with worked examples taken from the old reconciliations; connector tests with recorded answers.
- First acceptance tests: the hole fixes written in brandguard.js lines 637 to 656 and test-clients.mjs (audit: routing, keep list).

## 13. Observability

- Workers Logs switched on in config (today off, audit: code health). One JSON line per request and per job run: request id, org, route or job, status, ms, database reads, outside calls, AI dollars.
- Tables as the long memory: `job_run`, `sync_run`, `ai_usage`, `audit_log`, `outbox`. An owner page "Engine health" reads them: last sync per connection, failed jobs, AI spend this month, slowest routes this week.
- `platform/http.js` records every outside call's service, ms and status in the run row totals, and keeps full detail only for failures.
- Alerts are automations on events (`job.failed_3x`, `sync.stale`, `ai.budget_80`), delivered like any notice. One alert per distinct fault.
- `/v1/health` returns the commit id, migration number and queue backlog, so "which code is live" has an answer.

## 14. Naming rules (so a person or an AI can audit it)

- Ids: `org_id`, `brand_id`, `person_id`, `connection_id`. Never `act`, `act_id`, `account_id`, `slug` as a key.
- Tables: singular nouns, no prefixes, no vendor names (`store_day`, not a tracker's name). Columns: `snake_case`; time columns end `_at` (UTC) or are `day`; who columns end `_by`.
- Files: named for what they hold in plain words. No history names. Domain folders are the product's nouns.
- Functions: verb first (`listBrands`, `applyAction`). Jobs: `domain.verb_noun` (`metrics.roll_up_day`). Events: `domain.past_tense` (`ads.budget_changed`). Routes: plural nouns, no verbs except `apply` and `undo`.
- Settings: `domain.key`, registered with type and default. Switches are always "off unless on".
- Comments say why, not when. Dates and incident stories go in the pull request, with one line in `notes` where a hard won API fact must stay beside the code.
- Generated docs (`routes.md`, `tables.md`, `jobs.md`, `settings.md`, `metrics.md`) are rebuilt by the test run and the build fails if they are stale. These five files are the map the old engine never had.

## 15. Migration plan

Not rebuilt, on purpose: Studio, Social posting, the back office (new client billing, agreements, team scorecard, supply, ledger), the creator program pages, the Asana mirror, Slack first posts, and the seven protected files (desk.js, buyer.js, season.js, standing.js, standingimg.js, buyerlist.js, metawrite.js) until after Dec 1 (round 14 says Dec 4). These keep running on the old engine and v5 keeps calling the old workers for them.

| # | Step | Size | Runs beside the old engine how | Safe for parallel agents |
|---|---|---|---|---|
| 0 | Conventions frozen: this layout, route row shape, table row shape, naming, the rule tests. Owner reads and says yes. | small | Paper only | No. One author. |
| 1 | Kernel: `platform/` (router, auth, access, db, http, crypto, jobs, notify, audit, log, flags, testkit), empty domains, staging and preview, deploy job, health route. | large | New worker, new databases, staging only. Old engine untouched. | Partly: after the `ctx` shape is fixed, router and auth, db, jobs, http and crypto, testkit can be 4 agents. |
| 2 | `orgs/` and `brands/`: tables, sign in, roles, invites, keys, share links, settings registry. Load people and brands from the old database. | medium | Copy old to new every 15 minutes. Nobody signs in to the new engine yet except the owner. | Yes, 2 agents (orgs, brands). |
| 3 | `legacy/` copy: map files, first load Workflow, the 15 minute step job, `legacy_map`. | medium | Reads the old database only. | Yes: map files are one per table, many agents, one reviewer. |
| 4 | `metrics/` plus facts tables, fed from copied old facts. `/v1/store/*`, `/v1/paid/*`, `/v1/channels`. Compare job on. | large | Shadow: every night, and on demand, the compare job asks the old engine and the new one for the same brand and window and stores the differences. | Yes: metrics defs, read routes, compare job. |
| 5 | v5 adapter and generated client; flags per page group. Switch group A (numbers pages) after 7 green days. | medium | Flag per page group, per org. Old stays the default until flipped. | Yes, by page group. |
| 6 | Connectors: store orders (webhooks and backfill), then Meta read, tracker read, Google Ads read, email tool. Own sync replaces copied facts one connector at a time. | large | Both engines hold the same days from two paths; compare per connector before the new one becomes the source. | Yes: one agent per connector, the interface is fixed in step 1. |
| 7 | `notifications/` and `automations/` (port of automations.js, templates as data). | medium | New engine sends nothing outside the app until an org turns delivery on, so no double posts. | Yes, 2 agents. |
| 8 | `ai/`: one door, usage, budget, lookups port, assistant on the leaf engine with scoped SQL. | medium | Assistant in the app can be flagged old or new per org. | Yes, 2 agents (door and lookups; assistant). |
| 9 | `production/` and `reports/`: cards, requests, review links, reports and snapshots. | large | Copy old to new; switch group B; writes go back to the old engine from the outbox. | Yes, 2 to 3 agents. |
| 10 | `ads/` change door forwarding to the old engine (any time), then after the freeze: port the write path behaviour into `connectors/meta` actions, with the old 20 checks as acceptance tests. Suggestions rebuilt on automations. | large | Old engine stays the only writer to ad accounts until this step's switch. Never two writers. | No for the write path (one careful author). Yes for suggestions. |
| 11 | Final switch: all groups on new; old engine timers left running 30 days as fallback, then turned off, then retired. | small | See switch back below. | No. |

Before the sale ends (to Nov 30): steps 0 and 1 can be written and run on staging only. Nothing is deployed to the production account and nothing live is called (round 14 decision 1).

How results are compared before each switch:
- `metrics/compare.js` and `legacy/shadow.js`: for each brand and each of the last 35 days, fetch the old answer through the service binding and compute the new one, then store one `compare_diff` row per number that differs by more than 1 cent or 0.01 of a ratio.
- A page in the app shows green or red per brand, per number, per day. Known and wanted differences are listed in a file with the reason (first one: the old command page uses sales before returns; the new engine does not).
- For lists (cards, ads, changes): counts and a hash of ids per brand per day.
- For writes: every apply goes through the old engine first during the freeze, so there is nothing to compare; after step 10, a dry run on both and a compare of the planned change before the first live use.
- Gate for a switch: 7 days in a row with no unexplained difference for that page group, and the owner taps the flag.

How to switch back in minutes:
- The flags live in KV (`flags:<org>`), read by v5 at start and every 60 seconds. One flag per page group plus one master flag. Flipping the master flag sends every page back to the old workers. No deploy, no DNS. ASSUMED: KV changes show worldwide within about a minute; re-check in docs.
- This only works because (a) the old engine was never edited, (b) its timers kept running, and (c) records typed in the new engine were written back to it. If the write back outbox has a backlog, the switch back page shows it and what would be missing.
- Ad account writes have one owner at a time, recorded in a flag both the new `ads/` code and the owner can see.

## 16. Top risks of this design, said plainly

1. It is a second system. Clean core first means weeks of kernel before the owner sees anything new on screen. If the kernel takes longer than planned, nothing ships. Mitigation: step 4 and 5 put real numbers on v5 from the new engine early, on copied data.
2. Tenancy rests on one file. SQLite has no row level security, so `platform/db.js` is the wall. One bug there leaks across every org at once. Mitigation: the generated two org test, a tiny surface, and a second review rule for any change to that file. A database per org would be a harder wall; I chose the shared one for simple cross brand reads and simpler migrations. That choice may be wrong at 100 or more orgs.
3. Writing back to the old engine is the ugliest part and the easiest to get wrong. It calls old routes as a trusted caller, the old shapes are undocumented, and a failed write back silently weakens the fallback. If the owner accepts "switch back loses records typed since the switch", this whole piece can be dropped.
4. The copy can hide wrong mapping. `act_id` means two things and the 4 role blobs fail open. A wrong map file gives clean looking wrong numbers. The compare job catches numbers, not access. People and brand access need one human check.
5. Two engines, one set of platform accounts. If both sync the same ad accounts with the same app, call volume doubles and the platform's limits are shared. That is why the new engine copies facts first and takes over sync one connector at a time, but taking over means turning the old sync off for that connector, which is a live setting on the old engine I did not verify exists for every sync.
6. Until the protected files are free, every ad change from the new screens still runs in the old engine as a trusted caller. The new audit log knows the person; the old one does not.
7. D1 is one writer per database. Many orgs syncing at once into one `facts` database could queue up (the old code already saw "overloaded" on 2026-11-05). Not measured. The data door lets a big org move to its own database, but that tool is not built in this plan.
8. A strict monolith can still rot. The rule tests are greps; a determined shortcut can pass them. And one worker means one deploy for everything: a bad release in one domain takes all domains down until rolled back.
9. Plain JavaScript shapes are checked at the edges only. A wrong field inside a service is found by tests, not by a compiler.
10. The list of what is not rebuilt is long. For months v5 will talk to two engines, and the old engine's Slack posts, nags and personal rules keep running for the first agency until someone turns each one off there.

## 17. What I verified and what I assumed

Verified today by reading: all eight round 16 audit files in summary and three in full (profit worker and contract, security and tenancy, code health); round 14 README and cloudflare-move; round 13 infrastructure; the tops of round 14 product shape and rules inventory and round 15 old code; `profit/v5/config.js` (one place for worker addresses, override on localhost only); `account-health/worker/src/automations.js` (six CREATE TABLE statements at lines 80 to 105); the account-health `wrangler.toml` (3 timers, two database bindings, service bindings, one queue).

Cloudflare limits read today (DOCS, through a summariser): D1 10 GB per database, 100 bound values per query, 1,000 queries per invocation, 30 day Time Travel; Workers 10,000 outside calls per invocation by default, cron and queue consumer 15 minutes wall time, `waitUntil` 30 seconds after the answer; Queues 128 KB a message, batch 100, delay up to 24 hours, up to 100 retries; Workflows 10,000 steps by default, 1 MiB saved per step, sleep up to 365 days.

Assumed, not tested: every size in the migration table; that `json_each` lists work on D1; that about 35 old tables are worth copying; KV spread time; cookie sign in across the app address and the engine address; that a read only use of the old database is enough (no real read only binding); that the old engine's routes can take the write backs without edits; the ad platform's rules for per org sign in; that greps are enough to hold the module rules. Nothing live was called, so real timings, real row counts and which old switches exist are all unknown.
