# Round 16 build spec: the new engine (2026-11-25)

For builders: engineers or AI agents. The owner's version is `README.md` in this folder.
Read only work so far. Nothing was built. Do not commit this folder while the repo is public.

Base design: `design-clean-core-first.md`. Grafts from `design-data-first.md` (fact tables, two comparisons, brand_alias, shard, gates) and `design-strangler-by-domain.md` (scoreboard, held outbox, dry writes, type check, gradual deploy, rehearsed switch back).

Marks: VERIFIED = checked in the code copy today. FROM AUDIT = a round 16 audit counted it. ASSUMED = judgement, not tested. DOCS = a Cloudflare limit one designer read through a summariser; re-read before step 0.

Hard limits on builders, always:
- Never edit `account-health/`, `profit/worker/`, `ask/`, or the old front end. Never edit desk.js, buyer.js, season.js, standing.js, standingimg.js, buyerlist.js, metawrite.js before Dec 1 2026, and after that only with the owner's written yes.
- Never call a live write route. Never deploy to production before the owner's yes on step 0. Before Dec 1: staging only.
- No secret values in code, tests, logs, docs or chat. No real brand or client names anywhere in `engine/`.
- The new engine never writes an old table and holds no old secret.

---

## 1. Shape

- One folder `engine/`. One worker. One `wrangler.jsonc` with environments `production`, `staging`, `preview`.
- Plain JavaScript ES modules with JSDoc types, checked by `tsc --checkJs --noEmit` in the build. No bundler step.
- Bindings: `CORE` (D1), `FACTS_1` (D1), `FLAGS` (KV: flags and answer cache), `FILES` (R2), queues `sync`, `jobs`, `ai`, `outbox` each with a dead letter queue, one Durable Object class `ConnectionGate`, Workflows for long loads. After Dec 1 only: `OLD_DB` (the old D1, used select only) and service bindings `OLD_AH`, `OLD_PW` (GET only, for the compare job).
- `app.js` exports `fetch`, `scheduled`, `queue`. Jobs call functions, never HTTP. So the same code can later be deployed as two workers (pages, work) by adding a second config file. Not done now.

```
engine/
  wrangler.jsonc  app.js  domains.js  GLOSSARY.md  tsconfig.json
  platform/   orgs/   brands/   connectors/   metrics/   ads/   production/
  automations/   ai/   notifications/   reports/   admin/   legacy/
  migrations/core/  migrations/facts/
  tools/      check-rules.mjs  check-names.mjs  gen-docs.mjs  gen-client.mjs  migrate.mjs
  docs/       generated: routes.md tables.md jobs.md settings.md metrics.md openapi.json
```

Every domain folder (orgs, brands, metrics, ads, production, automations, ai, notifications, reports, admin) has exactly these top level files:

| File | Holds |
|---|---|
| `routes.js` | its rows of the route table |
| `service.js` | the logic. Takes `ctx` and plain inputs. No request or response objects |
| `queries.js` | every SQL statement of the domain, each with a name |
| `jobs.js` | its job rows |
| `events.js` | events it emits and listens to |
| `schema.md` | its tables in words (generated) |
| `*.test.mjs` | offline tests |

When `service.js` would pass 400 lines, split into `parts/<name>.js`. Only that domain's `service.js` may import from its `parts/`.

---

## 2. Module list: responsibilities and public functions

### platform/ (the kernel)

| File | Responsibility | Public functions |
|---|---|---|
| `router.js` | Build the matcher from every `routes.js`. Run the 8 request steps (section 4) | `buildTable(domains)`, `handle(request, env, exec)` |
| `auth.js` | One "who is this" step. Sessions, machine keys, share links, webhook signatures | `identify(request, env) -> Caller`, `startSession(ctx, person_id, org_id)`, `endSession(ctx, session_id)`, `hashToken(raw)` |
| `access.js` | One rule check for every role | `check(routeRow, caller, input) -> void or throws`, `ROLES` |
| `db.js` | The data door. The only file with `.prepare(` | `register(domain, queries)`, `scoped(env, caller) -> Db`, `Db.run(name, params)`, `Db.one(name, params)`, `Db.batch([...])`, `system(env, reason) -> Db` (jobs and legacy only), `legacy(env) -> ReadOnlyDb` |
| `http.js` | The only outbound `fetch(`. Time limit (10 s default), bounded retry with Retry-After, count, log | `call(ctx, { service, url, method, headers, body, timeout_ms, retries })` |
| `crypto.js` | Seal and open credentials (AES-GCM, key version), sign and check links, constant time compare | `seal(env, plain) -> { blob, key_version }`, `open(env, blob, key_version)`, `sign(env, purpose, data)`, `verify(env, purpose, data, sig)` |
| `jobs.js` | The runner: plan, enqueue, run, record | `plan(env, now)`, `enqueue(env, job, target, slot)`, `consume(batch, env)`, `registry()` |
| `events.js` | In process event bus, delivered through the `jobs` queue | `emit(ctx, name, payload)`, `on(name, handler)` |
| `notify.js` | Notices and the outbox | `send(ctx, { to, kind, title, body, link, brand_id, dedupe_key, hold })`, `claimAndSend(ctx, outbox_id)` |
| `audit.js` | One audit row writer | `write(ctx, { what, target, before, after })` |
| `log.js` | One JSON line per request and per job | `line(fields)`, `swallowed(reason, err)` |
| `errors.js` | Error codes and plain messages | `fail(code, message, status)`, `CODES` |
| `flags.js` | Switches per org, switch over flags, who flipped what | `get(env, org_id, key)`, `set(ctx, org_id, key, value, why)`, `engineFor(env, org_id, group)` |
| `time.js` | Dates in the brand's own zone. No fixed zone | `dayIn(tz, instant)`, `window(tz, from, to)`, `slot(tz, rule, now)` |
| `money.js`, `text.js`, `ids.js` | One copy of each helper | `cents()`, `fmt()`; `safeJson()`; `newId(prefix)` |
| `settings.registry.js` | Every setting key with type and default | `SETTINGS`, `read(ctx, scope, key)`, `write(ctx, scope, key, value)` |
| `retention.js` | Keep-for rule per table | `RULES`, used by job `platform.trim` |
| `types.js` | JSDoc typedefs: `Ctx`, `Caller`, `RouteRow`, `JobRow`, `Connector`, `Envelope` | types only |
| `testkit/` | In-memory SQLite, fake fetch, fake clock, two seeded orgs, generators | `makeEnv()`, `asCaller(org, role)`, `genTenancyTests(table)`, `genContractTests(table)` |

`Ctx = { caller, db, http, log, clock, flags, emit, notify, audit, env_safe }`. `env_safe` holds bindings a domain may use (queues, R2) and no secrets.
`Caller = { org_id, person_id, role, brand_ids, can_apply, can_see_money, via, key_id }`. `via` is one of `session`, `key`, `share`, `webhook`, `job`. An empty `brand_ids` on a limited role means none.

### Domains

| Folder | Responsibility | Main service functions |
|---|---|---|
| `orgs/` | orgs, people, members, roles, invites, sessions, machine keys, staff grants, plan fields | `me`, `listMembers`, `invite`, `acceptInvite`, `setRole`, `setBrands`, `createKey`, `revokeKey`, `grantStaff` |
| `brands/` | brands, goals, rules, costs, expenses, share links, brand aliases | `listBrands`, `getBrand`, `setGoals`, `setRules`, `listCosts`, `saveCost`, `listExpenses`, `saveExpense`, `makeLink`, `revokeLink` |
| `connectors/` | one folder per service behind one interface (section 6). `token.js` is the only opener of credentials. `gate.js` is the Durable Object | `connect`, `listConnections`, `disconnect`, `syncOne`, `handleWebhook` |
| `metrics/` | `defs.js` (the only formulas), `money.js` (ported store money model), `rollup.js` (only writer of `agg_brand_day`), read services | `storeSummary`, `storeDays`, `paidSummary`, `paidDays`, `campaigns`, `ads`, `channels`, `emailSummary`, `siteSummary`, `rollUpDay` |
| `ads/` | suggestions, the action door, change log | `listSuggestions`, `propose`, `apply`, `undo`, `listChanges`, `live` |
| `production/` | cards, requests, reviews, files, tasks, meetings, calendar | `listCards`, `getCard`, `listRequests`, `myWork`, `addTask`, `doneTask` |
| `automations/` | when, if, do, tell. Templates as data. Run log | `list`, `save`, `turnOn`, `turnOff`, `dryRun`, `runOne` |
| `ai/` | `call.js` (the only model call), `prices.js`, `lookups/`, `assistant.js` (wraps the ported leaf engine), usage, budget | `call`, `lookup`, `ask`, `usage`, `reserve`, `settle` |
| `notifications/` | bell, preferences, digest | `listNotices`, `markRead`, `setPrefs`, `buildDigest` |
| `reports/` | reports, frozen copies, client pages | `listReports`, `getReport`, `freeze`, `listLinks` |
| `admin/` | scoreboard, engine health, parity page data, flag flips | `scoreboard`, `engineHealth`, `parity`, `flip` |
| `legacy/` | The only code that knows the old engine. `map/<old_table>.js`, `load.js` (Workflow), `step.js` (keep fresh), `compare.js`, `expected-diffs.md`, `OLD_SCHEMA.md` | `firstLoad`, `stepCopy`, `compareA`, `compareB` |

---

## 3. Tables

Rules for every table:
- `id` text, random with a prefix (`org_`, `brd_`, `per_`, `con_`, `act_` is banned, use `chg_` for actions). `org_id TEXT NOT NULL` first, `brand_id` second where it applies. One spelling.
- `created_at`, `updated_at` UTC ISO text. `created_by` person or key id. Business days are `day` (YYYY-MM-DD in the brand's zone). Money is integer minor units ending `_cents` with `currency`.
- No JSON for anything filtered or summed. Tables change only through numbered files in `migrations/`. Add first, remove later.
- Tables allowed to have no `org_id` (the check has this list): `person`, `schema_migration`, `attribution_model`.
- No query joins across `CORE` and `FACTS_n`.

### CORE (D1)

| Table | Key | Columns beyond the standard ones |
|---|---|---|
| `org` | id | name, edition (`agency` or `brand`), time_zone, currency, plan, status, facts_shard (starts 1) |
| `person` | id | email (unique, lower case), name, last_seen_at |
| `member` | org_id, person_id | role (`owner`, `admin`, `member`, `client`, `guest`), can_apply, can_see_money, status |
| `member_brand` | org_id, person_id, brand_id | none. No rows for a limited role = no brands |
| `invite` | id | org_id, email, role, brand_ids_json, token_hash, expires_at, accepted_at |
| `session` | session_hash | org_id, person_id, expires_at, ended_at, user_agent |
| `machine_key` | key_hash | org_id, person_id, name, scopes, brand_ids_json, expires_at, revoked_at, last_used_at |
| `staff_grant` | id | org_id, staff_person_id, reason, granted_by, expires_at, revoked_at |
| `share_link` | token_hash | org_id, brand_id, kind, target_id, expires_at, revoked_at, opened_count |
| `brand` | id | org_id, name, time_zone, currency, sales_source (`store`, `tracker`, later `own`), status |
| `brand_alias` | org_id, source, external_id | brand_id. The one place old `act_id`, slug, shop and ad account ids are mapped |
| `brand_goal` | org_id, brand_id, platform, from_day | measure (`roas`, `cpa`, `cac`, `cpl`, `mer`), target, note |
| `brand_rule` | org_id, brand_id, key, from_day | value (typed by the settings registry) |
| `cost_rule` | id | org_id, brand_id, kind, from_day, to_day, amount_cents or pct, applies_to |
| `expense` | id | org_id, brand_id, category_id, day or month, amount_cents, counts_as_ad_spend, note |
| `expense_category` | id | org_id, name |
| `connection` | id | org_id, brand_id (null for org level), connector, account_ref, status, last_sync_at, last_ok_at, last_error |
| `credential` | connection_id | org_id, sealed_blob, key_version, expires_at. Read only by `connectors/token.js` |
| `oauth_state` | state_hash | org_id, person_id, connector, expires_at |
| `org_setting`, `brand_setting`, `person_setting` | org_id, [brand_id or person_id], key | value. Keys must be in the registry. No secrets, counters or job stamps |
| `action` | id | org_id, brand_id, kind, connector, target_ref, before_json, after_json, preview_json, why, status (`proposed`, `dry`, `forward_pending`, `applied`, `failed`, `undone`), undo_of, applied_by, applied_at, via |
| `audit_log` | id | org_id, brand_id, person_id, key_id, via, what, target, before_json, after_json, request_id, at. Kept 2 years (ASSUMED number) |
| `card` | id | org_id, brand_id, title, stage, owner_person_id, due_day, brief_json, position |
| `card_event` | id | org_id, card_id, kind, by, at, data_json |
| `request` | id | org_id, brand_id, from_person_id, title, body, status, owner_person_id, due_day |
| `task` | id | org_id, brand_id, person_id, title, due_day, done_at, source |
| `comment` | id | org_id, target_kind, target_id, person_id, body |
| `file` | id | org_id, brand_id, r2_key (`org/brand/...`), kind, bytes, name |
| `meeting`, `calendar_event` | id | org_id, brand_id, title, starts_at, ends_at, notes_ref |
| `automation` | id | org_id, brand_id, template, when_json, if_json, do_json, tell_json, status (off by default), may_stop_spend, est_cost_cents |
| `automation_run` | id | org_id, automation_id, event_key, status, dry, result_json, ai_cents, at |
| `event_seen` | org_id, event_key | at. So an event fires once |
| `notice` | id | org_id, person_id or role, brand_id, kind, title, body, link, dedupe_key, read_at |
| `delivery_pref` | org_id, person_id, kind | in_app, email, slack, digest |
| `outbox` | id | org_id, notice_id, channel, to_ref, body_ref, status (`held`, `queued`, `sending`, `sent`, `failed`), claimed_at, sent_ref, to_client |
| `job_run` | id | org_id, brand_id, job, slot_key (unique), status (`queued`, `running`, `done`, `deferred`, `failed`), started_at, ended_at, ms, rows, outside_calls, ai_cents, error_code. Kept 90 days |
| `sync_run` | id | org_id, connection_id, stream, from_day, to_day, status, rows, calls, ms, error_code |
| `sync_cursor` | org_id, connection_id, stream | cursor, updated_at |
| `webhook_event` | connector, event_id | org_id, connection_id, received_at, handled_at |
| `ai_usage` | id | org_id, brand_id, person_id, feature, tier, model, in_tokens, cache_read_tokens, cache_write_tokens, out_tokens, cost_cents, ms, pool (`free`, `included`, `paid`), error_code |
| `ai_budget` | org_id, month | cap_cents, spent_cents, included_answers_cap, included_answers_used |
| `ai_memory` | id | org_id, brand_id, kind, body, source |
| `report` | id | org_id, brand_id, kind, period_from, period_to, status, body_json |
| `snapshot` | id | org_id, brand_id, report_id, r2_key, frozen_at |
| `flag_change` | id | org_id, key, old_value, new_value, by, why, at |
| `legacy_map` | kind, old_id | org_id, new_id |
| `parity_result` | org_id, brand_id, day, metric, pair | old_value, new_value, gap, inside_limit, run_id. `pair` is `A` (new code on old data against the old engine) or `B` (store against tracker) |
| `mirror_miss` | id | org_id, kind, record_id, at, error. A save the screen could not also send to the old engine |
| `schema_migration` | n, db | applied_at |
| `attribution_model` | id | label. `tracker_last_platform_click`, `platform_reported`, later `own_last_click` |

### FACTS (D1, one database per shard)

`source` is `store`, `tracker` or later `own`.

| Table | Key | Columns |
|---|---|---|
| `fact_order` | org_id, brand_id, source, order_ref | day, placed_at, customer_key (keyed hash, never email), is_new_customer, gross_cents, discount_cents, refund_cents, tax_cents, shipping_cents, net_cents, currency, channel, is_test |
| `fact_order_line` | org_id, brand_id, source, order_ref, line_ref | product_ref, variant_ref, qty, net_cents |
| `fact_refund` | org_id, brand_id, source, refund_ref | order_ref, day (the refund day), amount_cents |
| `fact_store_day` | org_id, brand_id, source, day | orders, gross_cents, discount_cents, refund_cents, tax_cents, shipping_cents, net_cents, new_orders, new_net_cents, returning_net_cents, synced_at |
| `fact_ad_day` | org_id, brand_id, connector, ad_ref, day | account_ref, campaign_ref, adset_ref, spend_cents, impressions, reach, clicks, link_clicks, video_3s, video_thru, platform_purchases, platform_revenue_cents |
| `fact_attribution_day` | org_id, brand_id, model_id, connector, ad_ref, day | credited_orders, credited_revenue_cents, credited_new_orders, source |
| `fact_email_day` | org_id, brand_id, source, day | sends, opens, clicks, credited_revenue_cents |
| `fact_site_day`, `fact_search_day` | org_id, brand_id, source, day [, term] | sessions, add_to_cart, checkouts; clicks, impressions, cost_cents |
| `fact_cost_day` | org_id, brand_id, day | product_cost_cents, shipping_cost_cents, fee_cents, extra_ad_spend_cents. Built from dated rules |
| `dim_campaign`, `dim_adset`, `dim_ad`, `dim_product` | org_id, brand_id, connector, ref | name, status, parent_ref, creative_ref, thumb_file_id |
| `agg_brand_day` | org_id, brand_id, day | revenue_cents, orders, new_customers, new_revenue_cents, spend_cents, spend_all_cents, by channel: meta, google, tiktok, email, other (spend and credited revenue), as_of. Written only by `metrics/rollup.js` |

Not built: a full raw archive in R2. Only failed sync payloads are kept, 7 days, under `org/brand/connector/day/`, with shopper names, emails and addresses removed before the write.

---

## 4. The request path and the route row

Steps in `platform/router.js`, always the same:
1. Request id, start timer.
2. Match in the table. No match: 404 in the error shape.
3. `auth.identify` returns one of five kinds or nobody.
4. Build `Caller`.
5. `access.check`: roles allowed, brand required, brand ids in path, query and body checked against `brand_ids`.
6. Validate input against the row's shape. Unknown fields refused on writes.
7. Build `ctx` with `db` already bound to the caller's org and brands. Call the handler.
8. Envelope, cache header, one log line (route, org, ms, db reads, outside calls). Errors: code and plain words, never raw exception text.

```js
/** @type {RouteRow} */
{ method: 'GET', path: '/v1/store/summary', domain: 'metrics', handler: 'storeSummary',
  roles: ['owner','admin','member','client'], brand: 'brand_ids', money: true,
  input: { brand_ids: 'id[]', from: 'day', to: 'day' },
  output: 'StoreSummary[]', cache: { seconds: 3600, stale_on: ['metrics.day_rolled'] },
  group: 'numbers', ai: true, public: false }
```

`group` is the page group used by the switch flags and the scoreboard. `ai: true` means the assistant may call it as the asker.

Envelope: `{ data, meta: { as_of, window: { from, to, tz }, source, attribution, partial, next } }` or `{ error: { code, message, request_id } }`.
Lists take `limit` (default 50) and `cursor`. Windows are `from` and `to` only, whole days in the brand's zone. A number that is not known is `null`, never 0. Pages never divide.

Sign in: Google sign in or emailed one use link. Session is a random id in a `Secure, HttpOnly, SameSite=Lax` cookie, stored hashed, 7 days rolling. ASSUMED: v5 and the engine share a parent domain. If not, a short bearer token in memory with a refresh cookie. CORS allows only the app's own addresses.

---

## 5. Version one routes, mapped to the v5 pages that call them

"v5 pages" are folder names under `profit/v5/pages/` (plus `app.js`, `data.js`, `bell.js`). The old path column is what each page calls today. VERIFIED today by a search of the code copy: 80 distinct old paths.

| # | v1 route | Replaces old path(s) | v5 pages that call it | Group |
|---|---|---|---|---|
| 1 | GET /v1/me | /api/me | app.js, data.js, profile | core |
| 2 | GET, PUT /v1/me/prefs | /api/me/prefs | profile, brand-settings | core |
| 3 | GET /v1/brands | /api/brands, /api/accounts | app.js, data.js, a-clients, a-settings, a-today, brand-settings, platforms | core |
| 4 | GET /v1/brands/{id} | /api/brand, /api/accounts, /api/integrations | brand-settings, what-works, platforms | core |
| 5 | PUT /v1/brands/{id}/goals | PUT /api/accounts/{id} | brand-settings | settings |
| 6 | GET, PUT /v1/brands/{id}/rules | /api/brand/rules | a-settings, brand-settings, data.js | settings |
| 7 | GET, PUT /v1/settings | /api/settings | a-settings, brand-settings, data.js | settings |
| 8 | GET /v1/members | /api/team, /api/clients | a-settings, brand-settings, a-clients | core |
| 9 | GET /v1/connections, POST /v1/connections/{connector}/start | /api/integrations, /api/tiktok/status, /api/tiktok/start | a-settings, brand-settings, tiktok | core |
| 10 | GET /v1/store/summary | /api/overview, /api/client | home, month, a-today, a-month, a-platforms, platforms, data.js | numbers |
| 11 | GET /v1/store/days | /api/client, /api/series | home, month, a-today | numbers |
| 12 | GET /v1/store/products | /api/hub/store, /api/hub/stockads | sales, amazon, email | numbers |
| 13 | GET /v1/store/customers | /api/customers | customers, funnel | numbers |
| 14 | GET /v1/store/plan | /api/plan, /api/forecast | month, brand-settings | numbers |
| 15 | GET /v1/paid/summary | /api/hub/paid, /api/pacing | home, meta, google, amazon, funnel, platforms | numbers |
| 16 | GET /v1/paid/days | /api/series, /api/google/ads | a-today, meta, google | numbers |
| 17 | GET /v1/paid/campaigns | /api/google/ads, /api/meta/live | meta, google, a-today | numbers |
| 18 | GET /v1/paid/ads | /api/hub/creative, /api/google/ads-ads | meta, google, creative-review, what-works | numbers |
| 19 | GET /v1/paid/creatives | /api/ad-creatives | creative-review, meta, what-works | numbers |
| 20 | GET /v1/channels | /api/overview (channels), /api/hub/paid?platform=all | home, platforms | numbers |
| 21 | GET /v1/email/summary | /api/hub/email, /api/klaviyo | email | numbers |
| 22 | GET /v1/site/summary | /api/google/website, /api/clarity | website, funnel | numbers |
| 23 | GET /v1/search/terms | /api/google/search, /api/google/ads-terms | website, google, a-google | numbers |
| 24 | GET /v1/live | /api/hub/live, /api/meta/live | platforms, meta | numbers |
| 25 | GET /v1/suggestions | /api/buyer-list, /api/leaks | home, meta, platforms, a-meta, a-today, google, a-google | ads |
| 26 | GET /v1/changes | /api/activities, /api/ad-updates, /api/google/ads-changes | meta, google, platforms, a-platforms, notifications | ads |
| 27 | POST /v1/actions, POST /v1/actions/{id}/apply, /undo, /result | none in v5 today (v5 is read only for ads) | meta, google, email (new buttons) | ads |
| 28 | GET /v1/cards, GET /v1/cards/{id} | /api/production, /api/production/card, /api/production/photos, /api/launch/list | production, a-production, meta, a-meta | work |
| 29 | GET /v1/requests | /api/requests | requests, my-day, notifications, a-clients, a-today | work |
| 30 | GET /v1/my-work, POST /v1/tasks, POST /v1/tasks/{id}/done | /api/mywork, /api/actions, /api/actions/done | my-day, notifications, profile | work |
| 31 | GET /v1/meetings | /api/meetings, /api/meetings/monday | a-meetings | work |
| 32 | GET /v1/calendar | /api/calendar | calendar | work |
| 33 | GET /v1/files | /api/assets | library | work |
| 34 | GET /v1/reports, GET /v1/reports/{id} | /api/reports, /api/report, /api/briefs | reports, a-to-send | reports |
| 35 | GET /v1/links | /api/client-pages, /api/snapshots | a-shared-links, documents | reports |
| 36 | GET, PUT, DELETE /v1/costs | /api/costs, /api/costs/sheet | brand-settings | settings |
| 37 | GET, PUT /v1/expenses | /api/expenses | brand-settings | settings |
| 38 | POST /v1/ask, GET /v1/ask/usage, GET, PUT /v1/ask/settings | /api/ask, /api/ask/usage, /api/ask/settings, /api/ask/brief, /api/ask/findings | ask, a-settings, brand-settings | ai |
| 39 | GET /v1/notices, POST /v1/notices/read, GET, PUT /v1/notices/prefs | bell reads today | bell.js, notifications | notices |
| 40 | GET, PUT /v1/automations, POST /v1/automations/{id}/dry | none in v5 today | a-settings (new page, ASSUMED) | automations |
| 41 | GET /v1/flags | none (v5 `config.js` reads it at start and every 60 s) | config.js | core |
| 42 | GET /v1/admin/scoreboard, /engine-health, /parity, POST /v1/admin/flags | none | a-status (new pages) | admin |
| 43 | GET /v1/health | none | public, returns commit id, migration number, queue backlog | core |
| 44 | POST /hooks/{connector}/{connection_id} | old webhook doors | outside services | public |

Stay on the old engine, first org only, called by v5 as today (not in v1): /api/season, /api/season/war, /api/standing (protected files), /api/trybe and its three children, /api/agency/economics, /api/agency/workload, /api/pulse/status, /api/supply/client, /api/inspo, /api/hub/command, /api/calls/screen, /api/tiktok/report. `/api/assets/footage` has no route on any worker today (FROM AUDIT).

Note on row 25: the ad call list comes from a protected file. Until after Dec 1 and until suggestions are rebuilt on automations, `/v1/suggestions` for the first org is filled by the v5 adapter from the old `/api/buyer-list`. Other orgs get rule based suggestions only.

---

## 6. Connector interface

`connectors/<name>/index.js` default export:

```js
/** @type {Connector} */
{ id: 'shopify', label: 'Shopify', scope: 'brand',            // or 'org'
  auth: { kind: 'oauth' | 'key' | 'app_install', start(ctx, input), finish(ctx, input),
          refresh(ctx, conn), verify(ctx, conn) },             // verify = one real call before saving
  streams: [ { name: 'orders', table: 'fact_order', every: '1h', window_days: 3, backfill_days: 730,
               pull(ctx, conn, range, cursor) /* -> { rows, next_cursor } */ } ],
  actions: { pause_ad: { preview(ctx, conn, target, change), apply(ctx, conn, plan), undo(ctx, conn, action) } },
  webhooks: { verify(request, secret), handle(ctx, event) },   // raw body, fail closed with no secret
  limits: { per_minute: 0, backoff: 'retry_after' },
  notes: 'hard won API facts, carried from old comments' }
```

Rules:
- Credentials are per org and per connection, sealed, opened only by `connectors/token.js` (`getToken(ctx, connection_id)`). A pasted key is verified with one real call, then never shown again. No global platform token.
- `ConnectionGate` (Durable Object, one instance per connection): `refreshOnce()`, `stopUntil()`, `mayCall()`. Every read and write asks it.
- A `pull` handles one page, writes through the data door, returns the next cursor. The runner re-enqueues while there is a cursor.
- A webhook is recorded in `webhook_event` first. A repeat event id does nothing.
- Stored tokens are not copied from the old database. Each connection is reconnected by a person.
- The Meta connector uses its own app, or does not start for a brand until the old sync is off for that brand (the platform's limit is per app, FROM AUDIT).
- Build order: `shopify`, `legacy_copy` (in `legacy/`, same shape), `meta`, `tracker`, `google_ads`, `klaviyo`, `tiktok`, then `slack` and `mail` as delivery connectors.

---

## 7. Job runner contract

```js
/** @type {JobRow} */
{ name: 'metrics.roll_up_day', domain: 'metrics', every: '1h',     // or at: '06:00' in the target's zone
  scope: 'brand',                                                   // 'org' | 'brand' | 'connection'
  queue: 'jobs', time_limit_ms: 60000, retries: 3,
  ai: false, outside_message: false, default_on: true,
  run(ctx, target, slot) /* -> { rows, note } or { defer: 'reason' } */ }
```

- Timers: one cron each minute and one nightly. `jobs.plan` reads the registry, works out what is due per target in that target's own zone, inserts `job_run` with a unique `slot_key = name + target + slot`, and enqueues. A second insert of the same key does nothing. That is the only idempotency pattern.
- The consumer marks `running`, runs with the time limit, records `done`, `deferred` or `failed` with ms, rows, outside calls, AI cents and an error code.
- No job loops over all brands. A job is one org, one brand or one connection.
- Queue retries 3, then the dead letter queue and one notice to org admins. Three failures in a row or two late slots raise one notice per distinct fault.
- `outside_message: true` jobs write to `outbox`. During the overlap their rows are `held`: nothing is sent. Held rows are compared with what the old job posted. The old job is turned off before the new one is released.
- `ai: true` jobs exist only as automations an org turned on, with a cost shown.
- `waitUntil` only for log flushing. Workflows only for: first data load, order backfill, export an org, delete an org.
- Ported as jobs: the about 22 product jobs (FROM AUDIT list). Shipped as off by default automation templates: the about 22 agency routine jobs. Not ported: the about 12 personal ones.

---

## 8. AI door contract

`ai.call(ctx, { feature, tier: 'small'|'middle'|'big', pool: 'included'|'paid', system, material, question, schema })`
- The only function that may reach a model vendor. Default tier is `small`; a feature must state why it needs more.
- Labels outside text as material in one shared wrapper.
- `pool: 'paid'`: reserves an estimate with one atomic `UPDATE ai_budget SET spent_cents = spent_cents + ? WHERE org_id = ? AND month = ? AND spent_cents + ? <= cap_cents`, then corrects after the call. Refused when no row changes.
- Always writes one `ai_usage` row, also on error. One price table in `ai/prices.js`. One `costOf` (ported from the old engine with its cache life rule).
- `ai.lookup` runs first for any question: code matcher, then fixed queries through the data door, code writes the sentence. Writes a usage row with `pool: 'free'` and cost 0.
- The assistant wraps the ported leaf engine. Its SQL tool is scoped to the caller's org and brands. Its other tools are the route rows marked `ai: true`, called as the asker. No "call any route" tool. It proposes changes through `/v1/actions` like a person.

---

## 9. Naming and code rules (checked by `tools/check-rules.mjs` and `tools/check-names.mjs`)

1. `.prepare(` only in `platform/db.js`. `fetch(` only in `platform/http.js`. A model vendor address only in `ai/`. `postMessage` only in `connectors/slack/`.
2. A domain imports from `platform/` and from another domain's `service.js` only.
3. A query without `:org` cannot be registered unless `system: true`; system queries are callable only from `jobs.js` files and `legacy/`.
4. Every table has `org_id` (three named exceptions). Every route row has `roles`. Every job has `time_limit_ms`.
5. No email address, company domain, Slack id, brand id, brand name, worker address or time zone literal outside `testkit/`.
6. No file over 400 lines, no function over 80, no line over 140 characters.
7. No `catch` without `log.swallowed(reason, err)` or a rethrow. `.catch(() => null)` is banned outside `platform/http.js`.
8. Ids: `org_id`, `brand_id`, `person_id`, `connection_id`. Banned as a key: `act`, `act_id`, `account_id`, `slug`.
9. Tables: singular nouns, no vendor names. Facts database only: `fact_`, `dim_`, `agg_`. Time columns end `_at` or are `day`. Who columns end `_by`.
10. Functions verb first (`listBrands`). Jobs `domain.verb_noun`. Events `domain.past_tense`. Routes plural nouns; the only verbs are `apply`, `undo`, `start`, `dry`, `read`.
11. Settings `domain.key`, registered with type and default. Switches are off unless on.
12. Comments say why. Dates and incident stories go in the pull request. A file copied from old code starts with `// from <old path> @ <commit>`.
13. `GLOSSARY.md` has one word per idea: `brand_id`, `revenue`, `spend`, `spend_all`, `mer`, `roas`, `from`, `to`, `limit`, `cursor`. A test greps `profit/v5/pages` for sales divided by spend.
14. Generated docs are rebuilt by the test run; a stale file fails the build.
15. Any change to `platform/db.js`, `platform/auth.js` or `platform/access.js` needs a second reviewer.

---

## 10. Tests and deploy

Tests: `node --test engine/**/*.test.mjs`, in-memory SQLite, fake fetch, fake clock.
- Unit tests per service.
- Contract tests generated from the route table (input and output shapes).
- Tenancy test generated from the route table: seed two orgs, call every route as org A, fail if any org B id comes back. A new route is covered the day it is added.
- Rule and name checks (section 9). Type check (`tsc --checkJs`).
- Metric tests with worked examples. The old 8 money and cost test files are ported as the acceptance set.
- Connector tests against recorded answers.
- First acceptance cases: the hole fixes recorded in the old brand guard and its client test (FROM AUDIT).
- Before porting the ad write path: the old 20 checks as tests.

Deploy:
- Only the GitHub job deploys. The deploy token is held by GitHub only (owner question 6). `wrangler` version pinned.
- Order: checks, tests, migrate staging, deploy staging, smoke list on staging, then on merge migrate production and deploy as a new version to 10 percent of traffic, watch the error rate 10 minutes, then 100 percent. DOCS: re-read gradual rollout before relying on it.
- A scheduled check compares `/v1/health` commit id with the tip of main and raises a notice on a mismatch.
- Migrations add first and remove later, so rolling code back always runs.
- Environments share nothing. Preview uses made up data only. Staging has its own databases, queues and bucket. Staging outbox is forced to `held`.
- The exported old copy loaded into staging has tokens, the settings rows that hold access lists and tokens, order level personal data and Slack text removed first.
- Rate limits on sign in, share links and any public route that can spend AI money.

Observability: Workers Logs on. One JSON line per request and per job run. `job_run`, `sync_run`, `ai_usage`, `audit_log`, `outbox` are the long memory. `admin/engineHealth` reads them. A number on screen traces from `meta.as_of` to its `sync_run` row.

---

## 11. The comparison harness (old against new)

All in `legacy/compare.js`, results in `parity_result`, shown by `admin/parity` and the scoreboard.

- Comparison A (proves the port): new code on copied old data against the old engine's own answers. Nightly, each brand, each of the last 35 days, each metric. The old answers are fetched with GET only through the service binding, as a named viewer login made for this job on the old engine (the old engine has a viewer role, FROM AUDIT) or a "Connect your AI" style key if it reaches the routes. Never the old master token. ASSUMED: one of the two can read the needed old routes; check first.
- Comparison B (proves the source change): the same rollup run twice per brand per day, once on `source = tracker`, once on `source = store`. Never mixed with A.
- Limits: spend exact, orders exact, revenue within 0.5 percent, ratios within 0.01. 14 days in a row inside the limits for the page group. New is no slower than old at the slow tail (p95).
- `legacy/expected-diffs.md` lists every known, wanted difference with its size and reason. First entry: the old command page and the 8am post use sales before returns; the new engine uses after returns. A difference not on the list is a failure.
- Lists (cards, ads, changes): counts and a hash of ids per brand per day.
- Messages: `outbox` rows with status `held` against what the old job posted (same person, same day, same facts).
- Writes: the action door in `dry` status stores the plan it would have made; it is compared with the old change log row for the same tap, 14 days and at least 50 changes.
- After a switch: 1 in 20 answers is still compared with the old one.

Switching:
- `flags:<org>` in KV: one value per page group (`old` or `new`), optional per route override, one master flag. v5 reads `/v1/flags` at start and every 60 seconds. Each flip writes a `flag_change` row (who, when, why).
- The v5 adapter keeps an allow list of the 80 old paths. Anything forwarded to the old engine serves the first org only; any other org gets "not available yet".
- Saves while both engines run: for settings, goals, costs and expenses the v5 adapter sends the save to the new engine and then to the old engine with the person's own old session. A failed second save writes `mirror_miss` and shows on the switch back page. The new engine holds no old write credential. (Owner question 7 may drop this.)
- Ad changes during the freeze and until the new path is proven: `POST /v1/actions/{id}/apply` returns a forward instruction; v5 calls the old engine as the signed in person, as it does today, then posts the outcome to `/v1/actions/{id}/result`. The old change log keeps the real person. Status `forward_pending` until the result arrives.
- One named writer per ad account at a time, in flag `ads.writer:<connection_id>`.
- Three levels of switch back, each rehearsed on staging with its time written down before the first real switch: one group (its flag), everything (master flag), a bad release (roll the worker back one version).
- The scoreboard shows per group: old or new, last compare result, match rate, old and new slow tail time, who flipped it and when, mirror misses, and the closing date.
- Before any old job or old sync is taken over: confirm it has an off switch. 13 old jobs have none, 4 of them outside facing (FROM AUDIT round 15). Their new versions stay held unless the owner allows one small check in the old code after Dec 1.

---

## 12. The first three build steps as independent tasks

One file, one owner. No task edits a file outside its list. Migration numbers are handed out here.

### Step 0: freeze the rules (one author, three read only helpers)

| Task | Owner | Files it creates | Done when |
|---|---|---|---|
| 0.A Conventions | the one author | `engine/GLOSSARY.md`, `engine/platform/types.js`, `engine/domains.js`, `engine/README.md`, one empty example domain `engine/_example/` with the seven files | The owner says yes. After this, `types.js` changes need the author |
| 0.B Limits | helper 1 | `engine/docs/limits.md` | Every Cloudflare number in this spec re-read on the docs site today, with the page address |
| 0.C Old shapes | helper 2 | `engine/legacy/OLD_SCHEMA.md` | Table list and keys of the old database from one read only dump (owner question 2), including the two tables with no definition in the repo |
| 0.D Expected differences | helper 3 | `engine/legacy/expected-diffs.md` | The known wanted differences listed with size and reason |

### Step 1: the kernel (six builders, after 0.A is frozen)

| Task | Files owned | Depends on | Done when |
|---|---|---|---|
| 1.A Router | `app.js`, `platform/router.js`, `platform/errors.js`, `platform/log.js` | types | 8 steps run on a fake route; error shape and log line tested |
| 1.B Who and may | `platform/auth.js`, `platform/access.js`, `platform/crypto.js` | types | five caller kinds; closed by default; seal and open round trip; constant time compare |
| 1.C Data door | `platform/db.js`, `tools/migrate.mjs`, `migrations/core/0001_kernel.sql` (schema_migration, job_run, audit_log, outbox, notice, flag_change, session, machine_key), `migrations/facts/0001_empty.sql` | types | a query without `:org` is refused; read count per request; `json_each` id lists proven on local D1 |
| 1.D Runner and messages | `platform/jobs.js`, `platform/events.js`, `platform/notify.js`, `platform/audit.js`, `platform/flags.js` | types, 1.C query names agreed in 0.A | same slot enqueued twice runs once; held outbox sends nothing; flip writes `flag_change` |
| 1.E Helpers | `platform/http.js`, `platform/time.js`, `platform/money.js`, `platform/text.js`, `platform/ids.js`, `platform/settings.registry.js`, `platform/retention.js` | types | time limit and retry tested with fake fetch; day maths tested across a zone change |
| 1.F Tooling | `platform/testkit/*`, `tools/check-rules.mjs`, `tools/check-names.mjs`, `tools/gen-docs.mjs`, `tools/gen-client.mjs`, `wrangler.jsonc`, `tsconfig.json`, the GitHub job file | types | one command runs all; a planted breach of each rule fails; staging deploy answers `/v1/health` |

Not parallel: joining the six at the end (one person), and the first staging deploy.

### Step 2: orgs, people, brands (four builders)

| Task | Files owned | Done when |
|---|---|---|
| 2.A Orgs | all of `orgs/` (seven files and `parts/`), `migrations/core/0002_orgs.sql` (org, person, member, member_brand, invite, staff_grant) | routes 1, 2, 8 answer; sign in works on staging; invite and role change write audit rows; tenancy test green |
| 2.B Brands | all of `brands/`, `migrations/core/0003_brands.sql` (brand, brand_alias, brand_goal, brand_rule, cost_rule, expense, expense_category, share_link, the three setting tables) | routes 3 to 7, 36, 37 answer; dated goals tested; share link expiry and revoke tested |
| 2.C Admin | all of `admin/` (no migration) | scoreboard and engine health render from the route table, flags and `job_run`; route 41 to 43 answer |
| 2.D People and brand load | `legacy/map/person.js`, `legacy/map/brand.js`, `legacy/map/connection.js`, `legacy/load.js`, `migrations/core/0004_legacy.sql` (legacy_map, parity_result, mirror_miss) | load runs on the exported copy in staging; "not listed" maps to no access; a plain list of people, roles and brands is printed for the owner to check |

### Step 3 in short (so step 2 leaves the right seams)

One builder per `legacy/map/<old_table>.js` (about 35 files, ASSUMED), one owner for `legacy/step.js` and `legacy/compare.js`, one reviewer for all map files. Facts migrations are numbered by the `metrics/` owner in step 4, so step 3 map files for fact tables wait for `migrations/facts/0002_facts.sql`.

---

## 13. What was verified and what was assumed

- VERIFIED today: the 80 distinct old paths in `profit/v5` and which page folders call each (section 5 mapping); the designs' and audits' content as read (two designs in full, one in part; three audits in most or all, five by summary).
- FROM AUDIT, not re-counted: every count of files, lines, tables, statements, jobs and call sites.
- DOCS, re-read before step 0: D1 10 GB per database, 100 bound values per query, 30 day Time Travel; cron and queue consumer 15 minutes wall time; queue batch 100, message 128 KB; Workflows 10,000 steps; KV spread about a minute; gradual version rollout.
- ASSUMED: every step size; about 35 old tables worth copying; `json_each` id lists on D1; cookie sign in across one parent domain; a viewer login or read only key on the old engine can read the routes the compare job needs; the v5 adapter can hold both an old and a new session for the first org; greps plus a type check are enough to hold the module rules; the 2 year audit keep time; the 14 day and 0.5 percent gates.
- Not done: no sizing of fact rows per brand per year, no query plans, no test of the copy, no check of which old switches exist, nothing called live.
