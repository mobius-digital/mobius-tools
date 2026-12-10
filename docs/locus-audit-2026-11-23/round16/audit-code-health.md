# Round 16 audit: code organisation and health (2026-11-25)

Read only. Nothing was edited, committed, deployed or called on the live app. Never commit this file while the repo is public.

Source: the read-only copy of main at commit d6fc6b6e (Nov 25, 09:42). Short names: AH = `account-health/worker/src`, PW = `profit/worker/src`.
This file builds on rounds 13 to 15 (infrastructure, AI audit, rules inventory, old code). It does not repeat their route, job or rule lists.

## The answer in eight lines

1. The engine is about 69,600 lines in 124 files, and one file holds 16% of it: AH `worker.js`, 10,984 lines, 774 KB.
2. One function answers almost every request: `handle` in AH `worker.js` runs about 2,680 lines. The profit worker's `fetch` runs about 1,226.
3. There are tests, more than expected: 61 offline test files. But nothing runs them. 12 of the 61 fail on main today, 8 of those because of one change merged on Nov 23.
4. The test that proves a client cannot see another client's data is one of the 8 that no longer starts.
5. A deploy has no gate: no tests, no staging, no version stamp, and a laptop can still overwrite main with one command.
6. The deploy job misses real dependencies: AH imports 6 files from outside its own folder, the job knows about 2.
7. There is no log to look back at: 72 log lines in 56,000, no log retention configured, job history is one row that is overwritten every hour.
8. What is good is real and worth carrying over: the offline test harness, the Meta write path with undo, the budget counter, the comments that say why.

---

## 1. What is there, measured

### 1a. Size

| Folder | Files | Lines | Largest file |
|---|---|---|---|
| `account-health/worker/src` | 101 | 56,061 | `worker.js` 10,984 |
| `profit/worker/src` | 19 | 11,093 | `worker.js` 2,993 |
| `ask/` | 3 | 2,260 | `engine.js` 1,699 |
| `slack-router/worker/src` | 1 | 213 | `worker.js` 213 |
| `oauth/` | 1 | one static page | `google/index.html` |
| Total engine | 124 | about 69,600 | |

Other code in the same repo, not part of the engine but shipped beside it: `marketing-hub` (137 files, about 35,500 lines, TypeScript, the only folder with a `package.json` and a normal test folder), `profit/v5` (154 files, about 22,000 lines), `ledger` (23 files, about 12,300), `supply` (10 files, about 4,400), `motion`, `onboard`, `angles`, `hq`, `yourads`.

Next largest AH files after `worker.js`: `ideas.js` 2,008, `strategist.js` 1,958, `asana-brand.js` 1,709, `prodwork.js` 1,429, `metawrite.js` 1,362, `newclient.js` 1,193, `automations.js` 1,193, `socialpost.js` 1,080.

Three AH files are data, not code, and are bundled into the worker: `routes.js` 889 KB (a generated list of every route, with a slice of each route's source inside it), `knowledge.js` 388 KB, `reportpy.js`.

### 1b. The largest functions (a line-count script over top-level functions; sizes are close, not exact)

| Lines | Where | Function |
|---|---|---|
| about 2,680 | AH `worker.js` line 8300 on | `handle`, the request handler |
| about 1,226 | PW `worker.js` line 1769 on | `fetch`, the request handler |
| about 1,118 | `ask/engine.js` line 547 | `createAssistant` |
| 573 | PW `studio.js` | `handleStaff` |
| 527 | AH `worker.js` | `reportData` |
| 404 | PW `hub.js` | `buyerList` |
| 382 | PW `amb.js` | `handleStaff` |
| 378 and 293 | AH `strategist.js` | the `ACTIONS` and `BUTTONS` tables |
| 317 | AH `integrations.js` | `integrationsReport` |

The script found 2,822 top-level functions. 76 are over 100 lines, 25 are over 200.
Line length is its own problem: AH `worker.js` has 181 lines longer than 200 characters (longest 1,117). `strategist.js` has 276 (longest 1,234). A diff of such a line shows the whole line as changed.

### 1c. How the pieces are wired

- AH `worker.js` has 87 import lines and 22 "deps" builders (for example `buyerDeps()`, `socialPostDeps()`). A module does not import what it needs. `worker.js` hands it a bag of functions. This is why the tests can run offline (good), and why almost every module depends on `worker.js` (bad).
- Routing is a chain of `if (path === '...')` checks inside the one handler. AH has 147 `startsWith` gates as well. There is no route table in code. The only table is the generated `routes.js`.
- Code shared by copy: `brandguard.js` (747 lines, the access guard for brands and client logins) exists twice. The two copies are byte identical today (checked with diff). A comment says "change both together".
- Code shared by reaching into another folder. AH imports:
  - `ask/engine.js` from `strategist.js`, `alerts.js`, `askschedule.js`
  - `profit/worker/src/costs.js` and `expenses.js` from `worker.js`
  - `profit/worker/src/season.js` from `atria.js` (season.js is one of the frozen files)
  - `profit/worker/src/shoptoken.js` from `shopifywrite.js`
  - `profit/worker/src/dashboard.js` from `strategist.js`
- The ledger worker also imports `ask/engine.js`. So one file feeds three workers.
- Dead modules: none found. Every file in AH and PW is imported by at least one other file. The dead weight is routes and jobs (round 15), not files.
- One stray empty file sits in `profit/worker/`, named `date('now'`. It is a slip from a shell command.

### 1d. The database, as the code sees it

- 2,218 `prepare(` calls in AH and 439 in PW. SQL is written inline wherever it is needed. There is no data access layer.
- The schema is not in one place. `account-health/worker/schema.sql` creates 31 tables and the profit one 28, but the code itself creates 87 different tables with `CREATE TABLE IF NOT EXISTS` (91 statements) and changes them with 64 `ALTER TABLE` statements, spread over 74 `ensure...` functions that run at request time. Round 13 counted 121 tables in the live database.
- Migrations: profit has a `migrations` folder applied by hand. AH has none. Only the ledger's migrations are applied by the deploy job.
- Settings: `getSetting` is called 383 times with 103 different keys. There is no list of keys, types or defaults.

### 1e. Naming

- The same thing has four names. `act_id` appears 4,374 times, `brand_id` 313, `account_id` 42, and the URL parameter is `?act=` (346). A brand id is carried in a field called `act_id` almost everywhere, because brands used to be ad accounts.
- Helpers are redefined instead of shared. 196 function names are defined in two or more files. The worst: `clip` in 36 files, `safeJson` 30, `safe` 25, `addDays` 20, `money` 17, `esc` 16, `getSetting` 14, `putSetting` 14, `centralToday` 10, `json` 7.
- Table prefix `p_` means "profit worker owns this" (77 tables), but AH reads and writes many of them.
- Module names carry history, not meaning: `strat*`, `stand*`, `buyer*`, `viktor`, `lane`, `amb`. A new reader cannot guess what `lane.js` or `amb.js` holds.
- The agency and its owner are in the code itself: the owner's email is typed 54 times, his first name appears 814 times in AH (comments and strings), 7 Slack user ids and 5 Slack channel ids are typed in, 11 brand ids are typed in 29 places, the agency's own domain 159 times, the `workers.dev` address 44 times.

### 1f. Comments

- About 16% of AH `worker.js` lines are comment lines (1,777 of 10,984). They are good at saying why. Many are small incident reports.
- 1,208 comments in AH carry a date. Zero TODO or FIXME marks anywhere. So the code reads as a diary: what changed and when, layered on top of each other, rarely removed.
- The guidance files for AI helpers are very large: `profit/CLAUDE.md` 488 KB (4,908 lines) and `account-health/CLAUDE.md` 295 KB (3,014 lines).

### 1g. Tests

- 54 test files in `account-health/worker`, 7 in `profit/worker` plus one helper, about 16,500 lines. Each is a plain script: `node test-x.mjs`. A real in-memory SQLite stands in for the database, Slack and Meta are mocked, nothing leaves the machine.
- No `package.json`, no test runner, no "run all" command in either Locus worker. No test for `ask/engine.js` of its own (5 AH tests touch it). No test for `slack-router` of its own (one AH test drives it).
- I ran all 61 on this machine (Node 24.13, Windows), from the read-only copy. Result: 49 exit clean, 12 exit with an error.
  - 7 crash on import: `test-agency`, `test-clients`, `test-costs-brief`, `test-dashrange`, `test-requests`, `test-scorecard`, and `test-clientpost` after 11 passes. All for the same reason: they load the real `worker.js`, which since Nov 23 imports `standingimg.js`, which imports a WebAssembly file (`vendor/resvg_bg.wasm`) that Node cannot load.
  - `test-ideas` fails 1 check for the same reason (45 pass).
  - Real failures, 5 checks in 4 files: `test-minoff` 2 (a query asks for a column `adset_id` the test table does not have), `test-alerts` 1 (the Slack router forwards a channel the test says it should drop), `test-leaks` 1, `test-klaviyowrite` 1 (a time zone expectation, summer time against winter time).
- Coverage by file: 66 of 100 AH source files are loaded by at least one test, 10 of 19 in PW. Largest files with no test at all: `newclient.js` 1,193, `social.js` 801, `boardauto.js` 724, `standing.js` 673, `research.js` 509, `voice.js` 452, `mcp.js` 430, `clients.js` 427, `slackwrite.js` 363, `integrations.js` 357, `contract.js` 342, `googlewrite.js` 333.

### 1h. Errors and logs

- 3,561 `catch` sites in AH and 353 in PW. Of those, 1,991 in AH and 204 in PW are the one-line form that swallows the error and returns an empty value (`.catch(() => null)` and its cousins). Another 79 are empty `catch {}` blocks.
- Logging: 72 `console` calls in AH, 2 in PW, 7 in `ask/`. No log levels, no request id, no brand or person on a log line.
- Neither `wrangler.toml` turns on Workers Logs (no `[observability]` block). Without it, logs are only visible live, while someone is watching.
- Job history: `recordRun` writes the result of the hourly run into ONE settings row (`lastHourly`), replaced each hour. There is no table of past runs. A job that failed at 3am and worked at 4am leaves no trace.
- Errors shown to callers: both workers end with `catch (e) { return json({ error: e.message }, 500) }`. 193 places return the raw error message to the caller.

### 1i. Deploy, environments, secrets

- Deploy job: `.github/workflows/deploy-workers.yml`. On a push to main it deploys each `*/worker` folder that changed. It runs tests only for the ledger. Locus workers go out with no test step. Wrangler is pinned for the ledger (`4.123.0`) and floating for everything else (`wrangler@4`).
- The job triggers only on paths under `*/worker/**`. `ask/engine.js` is not under a worker folder, so a change to it alone deploys nothing, although three workers bundle it.
- The job has one hand-written rule for cross-folder code: a change to profit `costs.js` or `expenses.js` also redeploys AH. It does not know about `season.js`, `shoptoken.js` or `dashboard.js`, which AH also bundles.
- Hand deploy is still the documented way: both `wrangler.toml` files, the AH README and both CLAUDE.md files say "npx wrangler deploy from this folder". Nothing stops a deploy from a branch that is behind main. The live worker carries no commit id (`/health` on profit returns only a name), so nobody can ask the live worker which code it is running.
- Environments: one. No `[env.staging]` in any config. A flag `env.STAGING` exists in code (a hidden `/api/_tick` route) but no staging worker or database is defined. Preview and production share the one live database.
- Site publish: `publish-locus.yml` copies the whole repo to a second public repo on every push to main (round 13 covers this).
- Secrets: AH reads 54 different `env` names, of which about 35 are secrets (AI keys, Meta, Slack bot and user tokens, Asana, Stripe, Google service account, TikTok, a Supabase service key and more). They are listed only in comments in `wrangler.toml`, and only partly. PW reads 11.
- I scanned the repo for common key shapes (Slack, Anthropic, Stripe, Google, Meta, Shopify, GitHub, private keys). No real key found. Matches were pictures stored as text and made-up values in one test. `.gitignore` covers `.env` and `.dev.vars`.
- Customer tokens (Shopify access and refresh tokens, connected account tokens) are stored as plain text columns. No encryption code exists in either worker (searched for `encrypt` and `AES-GCM`, no hits).
- The admin token is compared with `===` in 6 places, not a constant-time compare. CORS is `*` on every answer.

---

## 2. What is wrong, and why it costs speed, money, safety or clarity

Severity: HIGH = can hurt a customer or the business. MEDIUM = slows every change. LOW = tidy-up.

### HIGH

**H1. The safety tests exist but do not run, and the key one is broken on main.**
Evidence: no test step for Locus in `deploy-workers.yml`. 12 of 61 test files fail today. `test-clients.mjs` ("Offline security checks for client logins") crashes on import since the Nov 23 change that added a WebAssembly import to `standingimg.js`. That file also holds the check that the two `brandguard.js` copies are identical.
Cost: safety. The one automatic proof that a client login cannot read another brand has been silent for two days and nobody was told. For a product sold to strangers this is the most important test in the repo.
Note: `standingimg.js` is frozen until after the sale. The tests can probably be fixed without touching it (a small loader in the test that stubs `.wasm` files). NOT VERIFIED by trying it.

**H2. A deploy can overwrite newer code and nobody can tell.**
Evidence: hand deploy is the documented path in 5 files. No commit id in the worker. No check that the branch contains main. The owner reports this happened today.
Cost: safety and speed. A fix can vanish without an error, and finding out which code is live means reading behaviour, not a version.

**H3. The deploy job does not know what each worker is made of.**
Evidence: AH bundles 6 files from outside its folder (`ask/engine.js`, profit `costs.js`, `expenses.js`, `season.js`, `shoptoken.js`, `dashboard.js`). The job redeploys AH for 2 of them. A change to `ask/engine.js` alone triggers no deploy at all.
Cost: safety. Main and the live worker drift apart silently. The next unrelated deploy then ships the forgotten change at a random moment. It also means "do not touch season.js" is wider than it looks: that file is bundled into two workers.

**H4. No staging, and one database for everything.**
Evidence: no environments in any config. PW and AH share one D1 database. Schema changes run inside live requests through 74 `ensure` functions.
Cost: safety. Every experiment is on customer data. A bad `ALTER TABLE` runs in production first. A switch-back plan needs a second environment to rehearse in, and there is none.

**H5. Failures are swallowed, and there is nowhere to look afterwards.**
Evidence: about 2,200 catch sites that return an empty value, 79 empty catch blocks, 81 log lines in 69,000, no log retention, job history kept as one overwritten row.
Cost: money and clarity. A broken sync looks like "no data", which then drives wrong ad calls. Diagnosis means reproducing the problem live. Round 15 found the alert for failed jobs is off unless a setting is `on`.

**H6. Access control is spread through the handler instead of being one layer.**
Evidence: `verifySession`, `emailAllowed` and `sessionEmail` are defined in AH `worker.js` and again in PW `worker.js`. Role helpers named `roleOf`, `isOwner`, `whoIs` exist in 6 more files with different meanings. Separate doors for the MCP token, the "connect your AI" keys, share tokens, the skill sync token, the HQ secret and Slack signatures are each checked inline. The brand guard works by filtering JSON answers after the handler has run.
Cost: safety. Nobody can answer "who can call this route" without reading the route. For multi-customer use, every one of 660 routes would need a hand review.

**H7. Customer tokens are stored as plain text.**
Evidence: `p_shopify.access_token` and `refresh_token` are TEXT columns. No encryption code in either worker. The assistant has a SQL tool over the same database (round 13 flagged its gate).
Cost: safety. One leaked database read exposes every connected store.

### MEDIUM

**M1. One 11,000-line file and one 2,680-line function.**
Evidence: sections 1a and 1b. AH `worker.js` changed in 73 commits in the last 30 days (355 commits across the repo in that time).
Cost: speed. Every change collides with every other change. An AI helper cannot hold the file in view at once (774 KB), so it works from grep, which is how stale assumptions get in.

**M2. No single place for the schema.**
Evidence: `schema.sql` lists 31 and 28 tables. The code creates 87. The live database has 121.
Cost: clarity and safety. Nobody can read the data model. A new empty database cannot be built from the repo with confidence, which is exactly what a staging copy or a new engine needs.

**M3. Everything depends on `worker.js`, and state is passed as bags of functions.**
Evidence: 87 imports, 22 deps builders. 10 test files must load the whole worker to test one feature, which is why one WebAssembly import broke 8 of them.
Cost: speed. No module can be moved, reused or tested alone without recreating its bag.

**M4. Helpers copied instead of shared.**
Evidence: 196 names defined in more than one file. `getSetting` 14 times, `money` 17, `safeJson` 30, `clip` 36.
Cost: clarity and bugs. Two `money` functions can round differently on two screens. Fixing a bug means finding every copy.

**M5. The access guard is shared by copy.**
Evidence: `brandguard.js` twice, 747 lines each, kept equal by a test that currently does not run (H1).
Cost: safety. The day the copies differ, one worker enforces a rule the other does not.

**M6. Naming hides meaning.**
Evidence: `act_id` 4,374 uses for what is now a brand. Four names for one id. History names for modules.
Cost: speed and clarity. Every new reader, human or AI, has to learn the history before the code.

**M7. The agency is typed into the engine.**
Evidence: owner email 54 times, 7 Slack user ids, 5 channel ids, 11 brand ids in 29 places, the agency domain 159 times.
Cost: it cannot be sold as it is. Each literal is a place where a second customer would get the first customer's behaviour. Round 14 lists the rules. This is the count in code.

**M8. Raw error text goes back to the caller.**
Evidence: 193 places return `e.message`. CORS is `*`.
Cost: safety (table and column names leak to any caller) and support (customers see database errors).

**M9. Settings are an untyped bag.**
Evidence: 103 keys, 383 reads, no registry. Some mean "on unless off", others "off unless on" (round 15).
Cost: clarity. Nobody can list what can be configured. Run logs, cursors and upgrade flags live in the same table as real settings.

**M10. Large data files ride inside the worker.**
Evidence: `routes.js` 889 KB and `knowledge.js` 388 KB are bundled into AH. `routes.js` is regenerated by hand with a script and holds a slice of source for each route.
Cost: speed (bigger worker, slower cold start, an assumption, not measured) and clarity (a generated file in git that goes stale and produces 889 KB diffs).

### LOW

- L1. Floating tool version in the deploy job (`wrangler@4`) for the two Locus workers. A new release can change a deploy without a code change.
- L2. The manual "deploy one worker" input is pasted straight into a shell line. Only people with write access can use it, so the risk is small.
- L3. The admin token is compared with `===` (6 places).
- L4. Very long lines (up to 1,234 characters) make diffs and reviews unreadable.
- L5. A stray empty file `profit/worker/date('now'`.
- L6. 1,208 dated comments. Useful history, but it belongs in git, and it drowns the comments that explain the code as it is now.
- L7. The two CLAUDE.md files total 783 KB. An AI helper that loads them spends most of its attention before it reads any code.

### What makes it hard to audit, in one list

1. No map: no route table, no schema file, no settings list, no job list in code. Each has to be rebuilt by grep (rounds 14 and 15 did exactly that, by hand).
2. No one way to do anything: auth, data access, errors, settings, Slack posts and ids each have several styles.
3. Files too big to read whole, lines too long to diff.
4. Behaviour that depends on live rows (settings, ensure functions) that the repo does not show.
5. No way to know which code is live.
6. Tests that look like a safety net but are not wired to anything.

---

## 3. What is good and must be kept

1. **The offline test harness.** Real SQL against in-memory SQLite, every outside service mocked, each test a readable list of plain-English checks. 49 files exit clean today, with 556 passing checks counted in the files that print PASS lines. The new engine should keep this style and add the missing piece: one command, run on every pull request, deploy blocked on red.
2. **The Meta write path.** `metawrite.js` with the change log, undo and refusal rules is tested (20 checks pass) and is the model for "one tap for any change" on store and email too.
3. **The budget counter.** Scheduled jobs count their outside calls and stop cleanly before the platform limit, and record what they deferred. The comments explain the incident that led to it. Keep the idea, move the record into a real run table.
4. **Comments that say why.** The reasons behind odd choices (hourly cron with a time check, retry after a missed hour, the order of jobs) are written down. Carry the reasons into the new design notes before the code is retired.
5. **Passing dependencies in.** The deps pattern is what makes modules testable offline. Keep the principle. Replace the 22 hand-built bags with one small, named context (database, person, brand, clock, outbound calls).
6. **Worker-to-worker bindings.** Workers call each other through service bindings, not public addresses, and the profit worker checks sessions through AH without holding the signing secret. A good boundary, keep it.
7. **The Slack router.** 213 lines, one job, a comment that explains why it exists, checks the signature and stores nothing. This is what every module should look like.
8. **The deploy job's care about silent no-ops.** Full history checkout so a diff cannot come back empty, and a skip (not a red X) when the key is missing. Keep the care, add the gates.
9. **`.gitignore` discipline.** No real key found in the tree by pattern scan.
10. **The generated route list as an idea.** A machine-readable list of every route with its purpose is the right thing to have. In the new engine it should be the source the router is built from, not a file generated after the fact.

---

## 4. What I could not check

- The live side. I did not read Cloudflare: which secrets are set, whether Workers Logs are on in the dashboard (they are not in the config files), deploy history, or which commit is live. The claim that hand deploys overwrote main today comes from the owner. I found no trace of it in git, which is itself the problem in H2.
- Whether the 8 import crashes also happen on the machine the tests were written on. I ran Node 24.13 on Windows. A different Node version or a flag might load the WebAssembly file. Nothing in the repo says how to run them all, and the deploy job does not run them.
- The 5 real check failures: I recorded them, I did not work out for each whether the code or the test is wrong. The summer and winter time one looks like a test written in summer.
- Tests that print nothing in PASS or FAIL form (about 12 files exit clean with their own output format). I counted them as passing on exit code only.
- Tests were run 8 at a time. I did not rerun the failures one by one to rule out a clash, though none of the failure messages point to one.
- Function sizes come from a script that finds top-level functions by pattern. Counts are close, not exact. `handle` was measured from its first line to the end of the object.
- Catch counts are pattern counts. A share of the swallowed errors are on purpose (for example a column that already exists). I did not sort them one by one.
- Bundle size and cold start time of the deployed worker. Not measured. About 2 MB of source and data in AH is a fact, its effect on speed is an assumption.
- The secret scan looked for known key shapes only. It is not proof that no secret was ever committed. Git history was not scanned.
- The ledger, supply and marketing-hub folders: sized only, not audited.
- `oauth/` is one static page. I did not read how it is used.
