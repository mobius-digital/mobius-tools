# New engine design: take over one domain at a time (round 16, 2026-11-25)

Design only. Nothing was built, edited, deployed or called. Never commit this file while the repo is public.
Built on the eight round 16 audits and rounds 13 to 15. I do not repeat their findings; I cite them by name.

Marks: VERIFIED = read today in the audits or in code. ASSUMED = my judgement. NOT RE-CHECKED = a Cloudflare
limit I know from memory and did not open the docs for today. Check each before it is relied on.

## The answer in ten lines

1. One new Worker, in a new folder `engine/`, becomes the only address the new screens (profit/v5) talk to.
2. Every route is one line in a route table. A line is either new code or a marked pass-through to an old worker.
3. A scoreboard page, built from that table, shows what has moved: legacy, adapted, shadow, new, retired.
4. The old two workers keep running untouched. Their timers, Slack posts and the seven protected files do not change.
5. New tables sit beside the old ones in the same database, all named `n_...`, all with `org_id` and `brand_id`.
6. Each domain moves in the same five moves: copy the data in, run new beside old, compare, flip a switch, keep the way back.
7. The flip is a stored value per route, not a deploy. Switching back takes about a minute.
8. A second customer can only ever use routes that are fully new. Pass-through routes refuse any org but the first.
9. Order: foundations, sign-in, brands, store numbers, paid numbers, jobs and notices, AI, reports, work, ad changes last.
10. Biggest risk, said plainly: a strangler can stall half way and leave two engines for ever. Section 16 has the guard.

## 1. Why this shape, and what it costs

It buys one door, one sign-in and one log in week one, and every later step is small, compared on real data and undone alone.
It costs months in which the new engine is partly a wrapper around the old one, tied to it by a shared database (section 17).

## 2. Folder and module layout

A new top-level folder. It imports nothing from `account-health/`, `profit/` or `ask/` except by a recorded
copy (see 2.3). It has what the old workers never had: a `package.json`, one test command, a migrations folder.

```
engine/
  wrangler.jsonc            one Worker, three environments (section 13)
  package.json              scripts: test, check, migrate, deploy (CI only)
  migrations/               0001_core.sql, 0002_brand.sql ... the ONLY place tables are made
  src/
    index.js                fetch, queue and scheduled entry points. About 60 lines. No logic.
    core/
      router.js             builds the router from every domain's routes.js
      auth.js               the one "who is this" step
      access.js             the one rule table for every role
      ctx.js                builds the context every handler gets
      db.js                 the one data door (scoped to org and brands)
      http.js               the one envelope, the one error shape
      audit.js              the one audit writer
      log.js                the one log line
      flags.js              route modes and feature switches (KV, with a D1 record)
      crypto.js             seal and open stored credentials
      time.js               brand time zone, whole-day windows
      ids.js                random ids with a kind prefix
    domains/
      identity/             orgs, people, memberships, sessions, keys, invites
      brands/               brands, goals, rules, connections list
      numbers/              the one definition of each number (section 7)
      paid/                 ad platforms: accounts, campaigns, ads, days
      store/                orders, products, customers, costs, expenses
      email/                email and SMS tool numbers
      actions/              the one write door: propose, tap, apply, undo
      automations/          when / if / do / tell, and the built-in recipes
      notify/               bell, per person delivery, outbox
      ai/                   one client, prices, budget, free lookups, assistant
      reports/              reports, snapshots, share links
      work/                 cards, requests, meetings, calendar
      admin/                scoreboard, health, compare results, usage
    connectors/
      _contract.js          the one interface (section 6)
      meta/ google_ads/ tiktok/ shopify/ klaviyo/ triple_whale/ slack/ email_send/ anthropic/
    jobs/
      runner.js             the one job runner
      registry.js           every job, listed once
      scheduler.js          the every-minute tick that enqueues due jobs
    legacy/
      passthrough.js        calls an old worker over a service binding, as the caller
      allowlist.js          the about 80 old paths v5 uses, nothing else
      adapters/             old answer shape to v1 shape, one file per route
      mirror/               one-way copies between old tables and n_ tables
      compare.js            runs old and new side by side, stores the difference
  test/                     same offline style as today (in-memory SQL, fake fetch), one command
  tools/                    backfill scripts, the docs generator, the naming check
```

2.1 Each domain folder has the same five files, so a reader always knows where to look:
`routes.js` (the route lines), `handlers.js`, `queries.js` (all SQL for the domain), `schema.js` (answer
shapes), `jobs.js` (its jobs, if any). No file over 400 lines. No function over 80 lines. CI checks both.

2.2 Language: plain JavaScript ES modules, the same as v5, with JSDoc types checked by `tsc --checkJs` in CI.
No build step. ASSUMED to be the right call for a team that reads JS; TypeScript proper is the alternative.

2.3 Copied, not imported: the money maths (`dayEconomics`, `totals`), the lookups lane, `shoptoken.js`,
the assistant engine. Each copy lands in its new home with a header line naming the old file and commit it came
from. The old files are never edited. Reason: the audits found 6 cross-folder imports the deploy job misses.

## 3. The request path, in one place

Every request, with no exceptions, runs these seven steps in `core/router.js`. A handler cannot skip one.

1. **Match.** Find the route line. No line means 404. There is no if-chain.
2. **Identify** (`auth.js`). Turn the request into `who = { org_id, person_id, role, brand_ids, via }` or refuse.
   `via` is one of: app session, machine key, share link, webhook, job. Public routes are a short list in one file.
3. **Authorize** (`access.js`). Look up the route line's `access` rule for this role. Closed by default: a role
   not named on the line is refused. An empty brand list means no brands, never all brands.
4. **Scope.** Read `brand_id` or `brand_ids` from the request, check each is in `who.brand_ids`, and build
   `ctx = { who, org, brands, window, db, connectors, ai, notify, log, clock }`.
5. **Run.** Mode decides what runs (section 4): the new handler, the old worker, or both.
6. **Shape.** Wrap in the one envelope. Unknown numbers are `null`, never 0. Errors carry a code, plain words
   and a request id. Raw exception text never leaves the worker.
7. **Record.** One log line always. One audit row for any write, sign-in, access change, export or share link.

The route line is the contract and the documentation:

```
{ id: 'store.summary', method: 'GET', path: '/v1/store/summary', domain: 'store',
  access: { owner: 'all', admin: 'all', member: 'brands', client: 'brands:money_ok', guest: 'none', key: 'brands' },
  input: S.storeSummaryIn, output: S.storeSummaryOut, cache: { ttl: 300, stale_on: ['costs', 'orders'] },
  mode: 'adapted', legacy: { worker: 'pw', path: '/api/client', adapter: 'storeSummary' }, ai: false }
```

The data door (`db.js`). Handlers never call the database directly. `ctx.db` is already bound to the org and
the allowed brands and adds both filters itself. Three rules, each checked by a test that fails the build:
- no `prepare(` outside `core/db.js` and `domains/*/queries.js`;
- every query names its table through the door, which refuses a table with no `org_id`;
- lists over many brands use one grouped query, chunked at 90 values (the 100 bound value limit, VERIFIED in
  the data audit as already hit twice).

Sign-in in two stages, because the old engine cannot be edited:
- Stage A (first weeks): the gateway accepts today's session token, asks the old worker "who is this" over the
  service binding once, caches the answer 60 seconds, and maps the email to a row in `n_person`.
- Stage B: the gateway issues its own sessions (a row in `n_session`, 12 hour life with renewal, a secure
  cookie, endable at once). For a pass-through it signs a 60 second old-format token for THAT person's email,
  so the old worker still applies that person's own limits. No owner session is ever minted for someone else.
  This needs the old signing secret stored in the new Worker. That is a real cost; see risk 5.

## 4. The strangler machinery

Five modes per route. The mode is a stored value (`flags.js`: KV for speed, a D1 row for the record and the
audit trail), so changing it needs no deploy.

| Mode | Who answers | Shape | What it proves |
|---|---|---|---|
| `legacy` | old worker, raw | old shape, old path under `/legacy/ah/...` or `/legacy/pw/...` | one door, one sign-in, one log |
| `adapted` | old worker, through an adapter | v1 shape | the contract, while old code still does the work |
| `shadow` | old worker; new code also runs after the answer is sent | v1 shape | new equals old on real traffic |
| `new` | new code; old code is sampled for comparison (1 in 20) | v1 shape | the switch held |
| `retired` | new code only | v1 shape | the old route can be forgotten |

Rules:
- `legacy` forwards only the about 80 paths v5 really uses (VERIFIED count from the contract audit). Any other
  old path is a 404 at the gateway. The old workers stay reachable at their own addresses for the old screens.
- A pass-through serves org 1 only. Any other org gets "not available yet". This is what stops a second
  customer ever seeing a route that has no org wall behind it.
- Modes can be set per route and per org, so one test org can run on `new` while org 1 stays on `shadow`.
- Writes never run in `shadow`. A write is either old or new. Before a write domain flips, the new code runs
  in "dry" mode: it builds what it would do and stores it, and that plan is compared with what the old code did.

The scoreboard: `GET /v1/admin/scoreboard` and a page in v5. Built from the route table plus stored modes.
Per domain it shows: routes by mode, last compare result, match rate, median and slow-tail time old against
new, and the date of the last mode change with who made it. It also shows old tables still read by new code.
A domain is "moved" only when every route is `new` or `retired` and no query reads a table without `n_`.

## 5. The data model

One shared D1 database at first. New tables alongside old, all prefixed `n_` so nothing collides and a grep
finds every one. All made by numbered files in `engine/migrations/`, applied by the deploy job, recorded in
`n_migration`. No table is ever created or altered inside a request.

Every table has: `id` (random, prefixed by kind, never made from a name), `org_id`, `brand_id` where it
applies, `created_at`, `updated_at` (UTC, ISO text), and `created_by` where a person made it. One spelling each.

| Table | Key | What it holds |
|---|---|---|
| `n_org` | id | a customer: name, edition (agency or brand), plan limits, time zone, status |
| `n_person` | id; unique email | a human, once, across orgs |
| `n_member` | (org_id, person_id) | role (owner, admin, member, client, guest), can_apply, can_see_money |
| `n_member_brand` | (org_id, person_id, brand_id) | which brands a limited person sees. No rows means none |
| `n_session` | id (hash only) | person, org, expires_at, ended_at, last_seen, via |
| `n_api_key` | id (hash only) | named machine key: person, org, brand list, scopes, expires_at, revoked_at |
| `n_invite` | id (hash only) | one-use sign-in and invite links, with expiry |
| `n_brand` | id | org_id, name, time zone, currency, status, legacy_key (the old brand id, for the bridge) |
| `n_brand_goal` | (brand_id, starts_on) | dated goals: measure, target, per platform. Rows, not JSON |
| `n_connection` | id; unique (org_id, connector, account_ref) | one outside account: status, last_sync_at, last_error, credential_id |
| `n_connection_brand` | (connection_id, brand_id) | which brand an account feeds, and as what |
| `n_credential` | id | org_id, connector, sealed blob, key version, expires_at. Never returned by any route |
| `n_setting` | (org_id, scope, scope_id, key) | typed settings only. Every key is listed in `core/settings.js` with type and default |
| `n_metric_day` | (org_id, brand_id, day, source, metric) | long format daily numbers. `source` is shopify, triple_whale, meta and so on |
| `n_ad_day` | (org_id, connection_id, ad_ref, day) | spend, delivery, platform's own results, brand_id |
| `n_ad_credit_day` | (org_id, brand_id, ad_ref, day, source, model) | credited orders and sales, with the model named |
| `n_ad_entity` | (org_id, connection_id, kind, ref) | campaigns, ad sets, ads: name, status, parent, budget |
| `n_order` | (org_id, brand_id, order_ref) | one store order: totals split into sales, returns, tax, shipping, discount; customer hash |
| `n_order_line` | (org_id, order_id, line_ref) | product, quantity, price, cost at that date |
| `n_cost_rule`, `n_expense` | id | dated cost rules and fixed costs (the good shape from today's costs code) |
| `n_action` | id | every change to ads, store or email: kind, target, before, after, why, status, undo_of |
| `n_suggestion` | id | a proposed action waiting for a tap, with the rule that made it |
| `n_automation`, `n_automation_run` | id | copied in shape from today's automation tables, which already carry org_id |
| `n_notice` | id | the in-app record of anything a person should see |
| `n_delivery_pref` | (org_id, person_id, kind) | where each kind of notice goes for this person |
| `n_outbox` | id; unique dedupe_key | every outside message: channel, to, body ref, status, sent_at, error |
| `n_job_run` | id | job, org, brand, started, ended, status, counts, error, ai_usd |
| `n_sync_run` | id | connector, connection, window, rows, calls, status, error |
| `n_ai_usage` | id | one row per AI call: org, brand, person, feature, model, tokens in four kinds, usd, ms |
| `n_ai_budget` | (org_id, month) | pool size and used so far, updated in one statement |
| `n_audit` | id | who, org, brand, what, target, before, after, via, request_id, at |
| `n_share_link` | id (hash only) | kind, target, org, brand, expires_at, revoked_at, opens |
| `n_compare` | id | route, org, brand, window, match yes or no, difference summary, old ms, new ms |
| `n_route_mode` | (route_id, org_id) | the stored mode, who set it, when |

Indexes are written in the same migration as the table, one per real query in `queries.js`.
Retention is a column in a small `n_retention` table per data kind, with one nightly trim job from day one.
Files go to R2 under `org/<org_id>/brand/<brand_id>/<kind>/<id>`, so "delete this brand" is one folder.

**How old data is copied in.** One backfill script per domain in `tools/`, run on staging first, idempotent
(delete the window, rewrite it, the pattern the data audit says to keep). Org 1 is created by hand; every old
brand becomes an `n_brand` row whose `legacy_key` is the old id. People come from the 4 settings blobs.

**How the two sides stay in step.** One rule: each fact has exactly one writer at a time.

| Kind of data | Before the domain flips | After it flips |
|---|---|---|
| Config (brands, goals, people, costs) | old engine writes; `legacy/mirror` copies old to new every 5 minutes | new engine writes; the mirror runs the other way so the old engine and a switch-back still see fresh rows |
| Daily facts (sales, spend, credited sales) | both engines pull from the outside service into their own tables. No copy. They are compared | same, until the old sync is switched off at the very end |
| Logs and history (changes, runs) | each engine keeps its own | each keeps its own; `n_action` also reads old change rows through a view for one timeline |

The mirror is plain code with a table of column mappings and its own run log. It is the least glamorous part
and the one most likely to drift (risk 3). It is deleted, domain by domain, when the old side is retired.

D1 facts to design around (NOT RE-CHECKED today): 10 GB per database on the paid plan, 100 bound values per
statement, one writer, point-in-time restore for 30 days. The data audit records 265 MB for one agency, so
about 30 similar agencies fit before a split is needed. Because every query goes through `db.js`, moving big
fact tables to a database per org later is a change in one file. That decision is deliberately left open.

## 6. Connectors

One interface in `connectors/_contract.js`. Every connector exports exactly this, nothing else is called:

```
meta = { id, auth: { start, finish, refresh, verify }, scopes,
         sync: { accounts, entities, days },        // each takes (conn, window) and yields rows
         write: { dryRun, apply, undo },            // only connectors that change things
         webhooks: { verify, handle }, limits: { perMinute, backoff }, notes: '...' }
```

- **One client per service.** One file owns the base address, the API version (typed once), the timeout
  (10 seconds default), the retry rule and the rate limit handling. The token travels in a header, never the URL.
- **Per org credentials.** `n_credential` holds a sealed blob (AES-GCM, key in a Worker secret, key version
  stored so keys can be rotated). Agency-wide and brand-wide accounts are both just connections.
- **One lock per credential.** A small Durable Object per connection serialises token refresh and holds the
  rate limit back-off, so a write and a sync never refresh the same single-use token at once (the race the
  integrations audit flagged) and one customer's rate limit never parks another's.
- **Sync on queues.** The scheduler puts one message per (connection, kind, window) on the `sync` queue.
  A consumer runs it with a time limit, writes `n_sync_run`, and retries 3 times with a dead letter queue.
  Stalest first is kept as the ordering rule. A failed sync is a visible row, never "no data".
- **Check before save, never show again** (kept from today): a pasted key is tested with one real call.
- The hard-won notes in today's comments (field quirks, call limits) move into each connector's `notes`.

Order of connectors: Shopify (orders by webhook plus a bulk backfill, the base of "Shopify first"), Meta read,
Google Ads read, Triple Whale (as one source among others, not the spine), Klaviyo, TikTok, Slack, email send.

## 7. One definition of each number

`domains/numbers/` is the only place a number is worked out. A page never divides. A handler never adds.

- `defs.js`: one entry per number: id, plain name, formula, inputs, unit, source rule, the null rule.
- `store.js`: revenue, orders, new customers, returns, tax, shipping. The careful formula and its comments
  from today's `dayEconomics` are carried over word for word (the contract audit calls them the most valuable
  150 lines). ONE revenue: sales after returns, before tax. The second formula found in 6 places is not ported.
- `spend.js`: `spend` (platform spend) and `spend_all` (plus costs the customer marked as ad spend).
- `ratios.js`: `mer` = revenue over spend_all. `roas` = credited sales over one platform's spend, and it
  always travels with `attribution` and `source`. `cac`, `aov`, contribution margin.
- `channels.js`: ONE channel split, replacing today's two.
- `source.js`: per brand, which source feeds revenue. Starts as triple_whale. Moves to shopify when Shopify
  orders have matched within 1 percent for 14 days running (ASSUMED threshold). Every answer says which.
- A golden test file per number, built from real days recorded from the old engine (with brand names removed).

## 8. Jobs and automations: one runner

- **One tick.** A cron trigger every minute calls `jobs/scheduler.js`. It reads what is due (per org, per
  brand, in the BRAND's time zone, "at or after the hour") and enqueues one message per unit of work.
- **One runner.** `jobs/runner.js` is the queue consumer. For each message: claim it (one UPDATE on an event
  key, so nothing runs twice), run with a time limit, write `n_job_run` with start, end, status, counts, error
  and AI cost, retry up to 3 times, then dead letter and raise a notice. No job loops over all brands.
- **One registry.** `jobs/registry.js` lists every job: id, what it does in one line, schedule, scope (org,
  brand or connection), time limit, whether it can message outside people, default on or off. All off for a
  new org except syncs. One way to read a switch.
- **Automations** are the same runner. The when / if / do / tell shape of today's automations code is the
  model and is ported nearly as is (it is not one of the protected files). The 34 template rules from round 14
  become rows, not code. The 13 personal rules live as automations inside org 1 only.
- **Workflows** only where a job has many steps that must survive a restart: first backfill for a new
  connection, "delete this org", report build. Everything else is a plain queue message.
- **Parallel running.** The old timers keep firing. A new job that would message anyone runs "held": it
  writes its message to `n_outbox` with status `held` and sends nothing. Held messages are compared with what
  the old job posted. To flip, the old job is turned off with its existing setting, and the new one released.
  The 4 outside-facing old jobs with no off switch (VERIFIED in round 15) cannot be flipped without an edit
  to old code, so they stay old until after Dec 4 or stay on the not-rebuilt list.

## 9. AI

- **Free first.** `domains/ai/lookups/` is today's lookup lane (25 fixed queries, code matches first, the
  smallest model only picks from a list and never sees data). It is ON by default, runs through `db.js` so
  it is scoped, and never touches a budget. Every lookup that needs no model costs nothing.
- **One client.** `connectors/anthropic/client.js` (and one per other vendor) is the only code that calls a
  model. It takes `{ feature, role_of_model: small | mid | big, org, brand, person }`. Model names live in one
  file. Prices live in one table. It writes one `n_ai_usage` row per call, always, including failures.
- **One paid pool per org per month.** `n_ai_budget` is checked and charged in one UPDATE that fails when
  the pool would be passed. Caps fail closed with a plain sentence. A dry run states the cost before it runs.
- **No AI on a timer by default.** A morning read runs when someone opens it or when its inputs changed
  (a hash of the facts), not for every brand every day.
- **The assistant.** The engine file is a leaf module and moves in as a copy. Three changes: SQL is always
  wrapped to the caller's org and brands (the hook exists and is unused today, VERIFIED in the security audit);
  tools are named and typed and run as the caller, never the owner; there is no any-route tool. Outside text
  (Slack, pages, notes) is always labelled as material.
- **Customer's own AI.** The pattern of today's per-person keys (hashed, expiring, read and propose only)
  becomes `n_api_key` and is the only machine door, including the owner's.

## 10. Notifications

In the app first. `notify.tell(ctx, { kind, brand_id, person_ids, title, body, action })` is the only way
anything reaches a person.

1. It always writes `n_notice` (the bell and home list). That row is the record.
2. It reads each person's `n_delivery_pref` and, if they chose Slack, email or a digest, adds `n_outbox` rows.
3. A queue consumer sends from the outbox: claim before send, never auto-retry a half-sent post, one dedupe key.
4. Messages to a client are held as drafts until a person releases them. Email is sent from the org's own
   sending address through a mail service, never a person's mailbox.
5. Slack is one connector among others. An org with no Slack loses nothing.

The ask and FYI policy from today's lane code is kept: an ask has one person and one action; an FYI never
posts alone and folds into one roundup.

## 11. The API the front end uses

- One address, `/v1/...`. About 30 reads and one write door, as drawn in the contract audit, section 4.
- One envelope: `{ data, meta: { as_of, window: { from, to, tz }, source, attribution, partial, next } }` or
  `{ error: { code, message, request_id } }`.
- One glossary: `brand_id` everywhere; `from` and `to` as whole days in the brand's time zone, and the answer
  says the window really used; `limit` and `cursor` on every list (default 50); unknown is `null`.
- Many brands in one call (`brand_ids=`), so no screen makes one call per brand.
- One write door: `POST /v1/actions { kind, brand_id, target, change, why }` returns a preview; a second call
  with what the person saw applies it; every action has an undo. That is "one tap" for ads, store and email.
- Caching is in the route line: finished days are kept for hours in KV keyed by org, route and inputs; only
  `live` is short. Answers carry an ETag.
- Docs: `tools/docs.js` builds `engine/API.md` and a JSON file from the route table on every merge. A route
  not in the table does not exist. CI fails if an answer in a test does not match its declared shape.
- v5 change: `config.js` gains one engine address and `api()` takes a route id. The two old addresses stay
  in the file as the fallback (section 15).

## 12. Security and audit log

Decided once, in `core/`:
- Closed by default for every role, in the shape of today's client allowlist. Its recorded hole fixes and
  its test file become the first acceptance tests.
- Sessions and keys are rows that can be ended. Only hashes are stored. Cookies are HttpOnly and Secure.
  CORS names the app's own origins. Constant-time compares. Rate limits per person and per key.
- Each secret does one job. Webhooks fail closed when a secret is missing. Share links always have an expiry
  and a revoke.
- Stored credentials are sealed. No table mixes settings and secrets.
- `n_audit` is written by `db.js` for writes and by `auth.js` for sign-ins, failed sign-ins, access changes,
  key and link creation, and exports. It answers "who, when, what was it before".
- Export and delete for a brand and for an org are jobs that exist before the second customer does.

## 13. Environments, deploy, tests

| Environment | Worker | Database | Old workers behind it |
|---|---|---|---|
| preview (per pull request) | an uploaded version with its own preview address | staging database | none; recorded fixtures |
| staging | `engine-staging` | a nightly copy of production with credentials stripped and outbox forced to held | staging copies of the two old workers, timers off |
| production | `engine` | the shared live database | the live old workers, over service bindings |

- No hand deploys. The only Cloudflare key that can deploy `engine` lives in the CI secret store. The steps:
  tests, type check, naming check, apply migrations to staging, deploy staging, smoke test, apply migrations
  to production, upload a version, send 10 percent of traffic, watch error rate for 10 minutes, then 100.
- The live Worker reports its commit id at `/v1/health`. A scheduled CI check alerts if that commit is not on main.
- Migrations only ever add (new tables, new columns with defaults) until the final switch, so an older
  version of the code always still runs. This is what makes a code rollback safe.
- Tests: the offline style the code health audit praises, wired to one command and run on every pull request.
  Four kinds: unit (numbers, adapters), route (each route line against its shape and each role), golden (new
  number equals recorded old number), and isolation (two orgs seeded; every route is called as org A and must
  return nothing of org B). A red run blocks the merge.

## 14. Observability

- Workers Logs switched on in the config. One JSON line per request: request id, org, person, route id, mode,
  status, total ms, old worker ms, database reads, outside calls, AI dollars.
- `n_job_run`, `n_sync_run`, `n_outbox`, `n_compare`, `n_ai_usage` are the history. Nothing is overwritten.
- An admin Health page: last sync per connection, failed jobs in 24 hours, held and failed messages, compare
  mismatches, AI spend against pool per org, slowest routes.
- Alerts are notices to the org owner (their data) or to platform staff (the engine), once per distinct fault.
- No silent catch. A caught error is either rethrown, logged with the request id, or written to a run row.
  A lint rule fails the build on an empty catch.

## 15. Naming rules, so a person or an AI can audit it

1. One word per idea, listed in `engine/GLOSSARY.md`: org, brand, person, member, connection, action, notice.
2. Tables: `n_` plus a singular noun. Columns: `org_id`, `brand_id`, `person_id`, `created_at`, `created_by`.
   Never `act_id`, `act`, `shop`, `slug`, `by`, `who`. No vendor name in a table or column.
3. Routes: `/v1/<domain>/<noun>`. Route ids: `<domain>.<noun>`. Jobs: `<domain>.<verb>_<noun>`.
4. Files are named for what they hold. No history names, no person's name, no agency name anywhere in `engine/`.
5. Comments say why the code is the way it is now. Dates and incident stories go in the commit message.
6. `tools/naming-check.js` runs in CI: banned words (the old column names, any email address, any workers.dev
   address, any hard-coded id shape), file and function length, `prepare(` outside the two allowed places.
7. Four maps are generated on every merge and committed: routes, tables, jobs, settings. They are the audit.

## 16. The migration

Each domain follows the same five moves: (a) backfill and mirror, (b) adapt, (c) shadow and compare, (d) flip,
(e) retire after 14 quiet days. A flip needs: 7 days of shadow, 99.5 percent of compares matching, every
mismatch explained in writing, and new no slower than old at the slow tail. Thresholds are ASSUMED; set them once.

| # | Step | What moves | Runs beside the old engine as | Size | Touches protected files |
|---|---|---|---|---|---|
| 0 | Foundations | `engine/` skeleton, router, envelope, logs, CI, staging, `legacy` pass-through for the about 80 paths, scoreboard | v5 points at the gateway; every answer still comes from the old workers | medium | no |
| 1 | Identity | orgs, people, members, sessions, keys, the access table, the audit log | Stage A sign-in; "who" compared with the old answer on every request | medium | no |
| 2 | Brands and connections | brand list, goals, rules, connection status, typed settings | mirror old to new; reads in shadow | small | no |
| 3 | Store numbers | the numbers module on OLD sales tables first, then Shopify orders in parallel | summary, days, channels in shadow against the old overview and client routes | large | no |
| 4 | Paid numbers | Meta, Google, TikTok read connectors on queues | new sync fills `n_ad_day`; compared per ad per day with the old tables | large | no |
| 5 | Jobs, notices, automations | runner, outbox, bell, the ported automations | new jobs run held; old timers keep posting | large | no |
| 6 | AI | one client, usage rows, budget, free lookups, then the assistant | lookups answer in shadow beside the old assistant; costs compared | medium | no |
| 7 | Reports and links | reports, snapshots, share links with expiry | new links only; old links keep working from the old worker | medium | no |
| 8 | Work | cards, requests, meetings, calendar | stays `legacy` or `adapted` longest; lowest value to rebuild | large | no |
| 9 | Ad changes and calls | `/v1/actions`, suggestions, the calls list, season screens | first as an `adapted` wrapper around the old write route (after Dec 4 only), rebuilt last, in dry mode for 14 days | large | yes, read and wrapped, never edited before Dec 4 |
| 10 | Final switch | old timers off one by one, old workers left deployed 30 days, then old tables archived to R2 and dropped | nothing runs twice | medium | old code is retired, not edited |

How results are compared before each switch:
- Reads: `legacy/compare.js` runs the new handler after the old answer is sent, normalises both to the v1
  shape, and compares field by field with a tolerance per field (money to the cent, ratios to 0.01). It stores
  only a summary and the differing field names in `n_compare`, and the two payloads in R2 for 7 days.
- Numbers: a nightly job compares every brand and day for the last 35 days, old tables against new, per metric.
- Jobs and messages: held outbox rows against what the old job posted (same person, same day, same facts).
- Writes: the dry plan against the old change log row for the same tap.
- A known, wanted difference (for example the one revenue formula replacing two) is written down as an
  expected difference with its size, so it does not hide a real one.

How to switch back in minutes, three levels:
1. One route or one domain: set its mode back to `shadow` on the scoreboard. KV spreads the change in about a
   minute (NOT RE-CHECKED). For config data the reverse mirror has kept the old tables fresh, so nothing is lost.
2. The whole gateway: v5 keeps the two old worker addresses; one switch in `config.js` sends every call
   straight to them as today. That is a static site deploy, a few minutes.
3. A bad code deploy: roll the Worker back to the previous version from CI. Migrations only add, so it runs.
Each level is rehearsed on staging before step 3 begins, and the rehearsal is written down with its timing.

Deliberately not rebuilt: Studio, Social posting, the back office (new client billing, contracts, team
scorecard, supply, ledger), the creator Discord jobs, the Asana mirror, the old calendar database. They stay
in the old workers, reachable from org 1 only, off the customer product. The seven protected files are not
edited before Dec 1, and not through Dec 4 as round 14 advised; step 9 only calls them through a route.

What parallel agents can build safely, once steps 0 and 1 have fixed the context shape, the data door, the
route line format and the naming rules:
- one agent per connector (each is one folder behind one interface);
- one agent per number family in `domains/numbers/` with its golden tests;
- one agent per group of adapters (each adapter is a pure function with recorded fixtures);
- the lookups port, the notify domain, each backfill script, the isolation tests, the docs generator.
Not safe in parallel: anything in `core/`, the migrations folder (one owner hands out numbers), mode flips,
and anything that sends a message or writes to an outside account. Those go one at a time with a person watching.

## 17. Top risks of this design, honestly

1. **It stalls.** Strangler projects often stop at 60 percent, leaving two engines, a mirror and adapters to
   maintain for ever. Guard: the scoreboard is on the owner's home page, steps 3 and 4 are done before
   anything optional, and a date is set after which `legacy` routes are closed, not carried.
2. **The shared database ties the engines together.** The old engine's overload bursts slow the new one. The
   old assistant's SQL tool can read every table in the catalogue, so it can read `n_` tables; sealed
   credentials and hash-only sessions limit the harm but do not remove it. Both engines count toward one
   10 GB limit. A cleaner design would start with a separate database; this angle trades that for easy compares.
3. **The mirror drifts.** Two-way copying of config, one direction at a time, is where silent differences
   come from, and it is what switch-back depends on. It needs its own compare job and it is easy to under-build.
4. **Adapters bless old mistakes.** "New code on old tables" in step 3 can pass every compare while still
   depending on Triple Whale. Matching the old engine is not the same as being right. Shopify-first is only
   real when `source.js` flips, and that is a separate proof.
5. **The sign-in bridge holds an old master secret.** Stage B needs the old signing key inside the new
   Worker. A clean engine holding the old engine's key is a compromise that lasts until step 10.
6. **Double sending.** For weeks two schedulers exist. One wrong switch means a client hears twice or not at all.
   Held-by-default and one flip at a time reduce it; they do not make it impossible.
7. **The hardest domain moves last.** The protected files hold the ad calls and ad writes, the heart of the
   product. They cannot be touched now, so the design proves itself on reads first and meets its hardest test
   at the end, when changing course is most expensive.
8. **A second customer waits for whole domains.** Because pass-through serves org 1 only, nothing can be
   sold until steps 1 to 5 are `new` for every route that customer needs. This angle optimises for a safe
   move of org 1, not for the fastest first sale.
9. **Extra hop.** Every pass-through pays the gateway plus the old worker's own three session checks. I
   expect tens of milliseconds, not hundreds. NOT MEASURED.

## 18. What I verified and what I assumed

Verified today by reading: the eight round 16 audits (three in full, five through their summaries), round 14
README and the Cloudflare move note, and `profit/v5/config.js` (one place holds both worker addresses, and the
override is localhost only, so the fallback in section 16 is real).

Assumed: every size in the migration table; the flip thresholds; that the old signing key can be added as a
secret to a new Worker; that old jobs' existing off switches work as round 15 lists them; that a service
binding from a new Worker to the two old ones needs no change to the old code (it needs only the new Worker's
config, but I did not try it).

Not re-checked today: every Cloudflare limit named above (D1 size and bound values, queue message and batch
size, cron and consumer run time, KV spread time, gradual deploys, point-in-time restore). Nothing live was called.
