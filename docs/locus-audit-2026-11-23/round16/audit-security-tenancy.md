# Round 16 audit: security and multi-customer readiness

Date: 2026-11-25. Read only, on a copy of main. Nothing was edited, committed, deployed or called live.
No secret value is in this file. Brands are "one brand". People are "the owner", "a teammate", "a client".

Short names: AH = `account-health/worker/src`. PW = `profit/worker/src`. ENG = `ask/engine.js`. V5 = `profit/v5`.

This builds on `round12/security.md` (17 findings). I do not repeat those. Section 1 says which of them
changed since. Everything else here is new or was marked "not verified" in round 12 and 13.

## The answer in eight lines

1. There is no customer (org) in the data. 131 tables, 5 carry an `org_id` column, and it is always the
   word 'default'. Zero queries filter by it.
2. A brand is the only wall, and it is a wall made of code: 1,613 read or change statements, each one
   has to remember the brand. 724 of them do not name a brand column at all.
3. The client login wall is strong (265 rules, checked before any handler). Keep it.
4. The team wall is thin, and the assistant walks around it: its database tool has no brand scope, and
   from Slack its tools run as the owner whoever asked.
5. In Slack, "this person may only see these brands" is a sentence in the AI's instructions. It is not a check.
6. Access lists (who may sign in, who sees which brand, who is a client) are JSON text in one
   catch-all `settings` table with 183 different keys. Tokens sit in the same table.
7. Almost nothing is logged except ad changes. No sign-in log, no access change log, no export log.
8. Two new pieces written this week (Connect your AI, Automations) already do it the right way.
   They are the pattern for the new engine.

## 1. What is there, measured

How I measured: three small scripts over the 121 worker and engine files (68,826 lines), plus reading
the auth, guard, assistant, MCP and Slack code by hand. Counts are from the code, not the live database.

### 1.1 Org, brand, people

- Tables made in code or schema files: 131. With a brand column: 108 (`act_id` 86, `brand` 9,
  `brand_id` 6, `act` 6, `shop` 6: five spellings of the same thing). With none: 23.
- Tables with `org_id`: 5 (`p_automation`, `p_automation_run`, `p_notice`, `p_person_delivery`,
  `p_creative_check`, all in AH/automations.js, new on 2026-11-25). The value is a constant,
  `const ORG = 'default'` (AH/automations.js:65). Queries with `org_id = ?`: 0. VERIFIED.
- No table of orgs, people, members or roles. People are four JSON blobs in `settings`:
  `allowedEmails`, `userRoles`, `userBrands`, `clientUsers`. Slack access is a fifth, `slackAccess`.
- Team sign-in rule: any Google account on the agency's own domain is a team admin. The domain is a
  constant in three files (AH/worker.js:7299, PW/worker.js:104, AH/brandguard.js:35). The owner is one
  email typed 49 times in 32 files. The domain is typed 145 times.
- Roles: admin and viewer. "Anyone not listed is an admin" (AH/worker.js:7367-7374).
- Tables with no brand that hold customer-specific things: `p_meeting` (call notes, attendees),
  `strat_fact` (the assistant's memory; brand is inside a free text `scope`), `strat_skill`,
  `p_studio_cfg` (keys), `p_scenario`, `p_client_page` (brands in a text list), `p_team_rating`,
  `p_mywork_note`, `settings`.

### 1.2 How a request is checked

- Both workers share one database and one file bucket (both `wrangler.toml` files name the same two).
- AH: every request goes through `guardBrands` (AH/worker.js:8297). A request with no sign-in token
  passes straight to the handlers. 164 different path tests sit above the main team gate at
  AH/worker.js:9838, and 31 separate "unauthorized" checks are scattered through the file. So "is this
  route protected" is answered in about 32 places, not one.
- Client login: 265 rules (47 must name the brand, 4 optional, 52 with no brand check where the
  handler is trusted). The rule file is copied byte for byte into both workers (748 lines, identical today).
- Limited teammate: only `?act=` and a JSON body's `act` / `act_id` are compared (AH/brandguard.js:733-746).
  Same as round 12 finding 2. Not fixed.
- Session: 30 days (AH/worker.js:7300), signed, not stored, cannot be ended. Kept in browser storage.
  V5 reads the same stored token (V5/data.js:28). Same as round 12 finding 4. Not fixed.

### 1.3 What changed since round 12 (VERIFIED by reading main)

- FIXED: the shared password login is gone on both workers (AH/worker.js:7414, PW/worker.js:175).
- FIXED: `PUT /api/team` is owner only (AH/worker.js:9934).
- FIXED in V5: the worker address override is read on localhost only (V5/config.js:46).
- PARTLY FIXED: the assistant's database tool now refuses 7 secret tables, any column whose name looks
  like a secret, and `SELECT *` on tables that have one. It has its own test file (`test-sqlgate.mjs`).
- NEW: Connect your AI (AH/connectai.js) and Automations (AH/automations.js). See section 3.
- NOT FIXED: three link signers still fall back to a key printed in the code if no secret is set
  (AH/creative.js:37, AH/checkin.js:559, AH/prodwork.js:622). The meeting webhook still passes when
  no secret is set (AH/meetings.js:281). CORS is still `*` on both workers. The demo password is still
  a bare SHA-256 compared on every unknown token (PW/worker.js:178-179).

### 1.4 The assistant and the doors

- Three AI doors exist:
  - `/mcp` (AH/mcp.js): one shared token, or the admin token. No name, no expiry. Every call is made as
    the owner through a freshly minted owner session (AH/mcp.js:57, 66). Can call any of 669 listed
    routes (516 AH, 153 PW), read or write, except a 9-word list of "reaches a client or moves money" paths.
  - `/ai/mcp` (AH/connectai.js): per-person keys. Off by default.
  - The Strategist (AH/strategist.js + ENG): in the app and in Slack.
- The Strategist's tools that reach across everything:
  - `query_locus`: free SQL. Readable tables = every table in the database catalogue except `settings`
    and 7 named ones (ENG:230-236, AH/strategist.js:245). No brand scope is added. The engine has a
    hook for it (`sqlWrap`, ENG:875-877) and Locus does not set it. VERIFIED: the word `sqlWrap` appears
    only in ENG.
  - `read_app`: any stored `settings` value by name, unless the NAME looks secret (ENG:221-227, 273-285).
  - `locus_get` / `locus_write`: any route. In the app they use the asker's own sign-in. From Slack
    they use an owner session (AH/strattools.js:61-71).
  - `store_sql`: free SQL on the outside sales warehouse, one shared key for every brand (AH/stratdata.js:58-63).
  - `search_slack`, `read_thread`: the stored Slack copy and live Slack as the owner.
- "Every action applies at once when the team member told it to" (`directActions: 'all'`,
  AH/strategist.js:1913-1916). Three kinds stay as cards.

### 1.5 Webhooks and public links

- Public doors above the gate on AH: Slack (2), Asana, Calendly, Stripe, Google Calendar, meeting notes,
  two TikTok callbacks, Frame callback, two social callbacks, plus file and page links by unguessable id.
  On PW: Shopify install, callback and webhooks, share links.
- Signature checks: I re-read only the meeting one (still open when no secret is set). The other seven
  were read in round 12 and marked good. I did not re-read them.
- Share links: no change from round 12 finding 9 (most never expire, cannot be switched off).

### 1.6 Secrets and tokens

- Worker secrets named in code: 32 secret-shaped names out of 56 env names. One Meta token is read in
  39 places, the outside sales key in 15, the owner's personal Slack token in 30.
- Encryption in our own code: zero. `AES-GCM`, `encrypt(`, `decrypt(` all count 0.
- Tokens stored as plain text in the database: `p_shopify` (store access and refresh tokens),
  `social_account.token_json`, `p_studio_cfg` (AI and tool keys), `p_br_doc.data_json` (email tool keys),
  and `settings` keys `pageTokens`, `tiktok_tokens`, `discordOAuth`, `gcalPushToken`, `stripeWebhook`
  (a signing secret), `calendlyHook` (a signing key), `cardKey`, `reportTokens`, `connectTokens`.
- The one good exception: `p_ai_key` stores only a SHA-256 of each key.

### 1.7 Logs

- Ad changes: `p_meta_write` (who, before, after, undo) and `activities`. Other platforms: `p_ext_write`.
- MCP writes: one `activities` row each, under a fixed label, not a person (AH/mcp.js:120-124).
- Assistant: `strat_run` keeps who asked, the brand, the full question and the cost.
- Connect your AI: `p_ai_call` (who, tool, brand, time). Automations: `p_automation_run`.
- NOT logged anywhere: team sign-ins, failed sign-ins, adding or removing a person, changing a
  person's brands (AH/worker.js:9933-9971 writes three settings and logs nothing), settings changes,
  connecting or disconnecting a platform, making a share link, opening one, reading or exporting data.
- Worker console lines: 72 in AH. They vanish; nothing ships them anywhere.

### 1.8 Personal data held

- `slack_msg`: every message in each brand's internal AND client channel, a year back, "KEPT FOREVER"
  (AH/slackindex.js:6-10). Columns include user id, name and text. Client channels can be switched off
  for new messages only (`slackIndexClient`). Round 13 counted 11,053 rows live.
- `tw_orders`: a row per order with a customer id and the products (53,830 rows, 44,823 customer ids,
  round 13). `survey_responses`: free text answers with order and customer ids.
- `p_contract`: signer name, email, IP address and browser. `p_newclient`: contact name and email.
- `p_meeting`: attendees and notes for every call, no brand column.
- `strat_run.question`, `p_request_msg`, `p_work_comment`: free text with emails and names.
- Scheduled trimming: only 7 small cache tables are ever trimmed. None of the tables above is.
- Deleting a customer: only a Shopify store's own rows on uninstall (PW/worker.js:388-401). The
  Shopify "erase this shopper" webhook is answered with "we store none" (PW/worker.js:2055), while
  `tw_orders` and `survey_responses` hold customer ids.

## 2. What is wrong, and what it costs

Severity is for the product that will be sold, not for one agency running its own tool.

### 2.1 No org. HIGH. Costs: the sale itself.

Two customers in this database would be two lists of brands in one pile. Nothing in a row says whose
it is. The brand id is a readable word made from the brand's name, so two customers with a brand of
the same name would collide. The 23 tables with no brand column (meetings, AI memory, keys, settings)
have no owner at all. Adding `org_id` to five new tables with a fixed value proves the intent and
changes nothing: nothing reads it.

### 2.2 Isolation is 1,613 separate promises. HIGH. Costs: safety and audit time.

Every statement must remember its own `WHERE act_id = ?`. 724 statements have no brand word in them.
Many are fine (lookups by a record id, settings). But nobody can prove which, short of reading all
724. Five spellings of the brand column make a search unreliable. One missed filter leaks across
customers, and all platform data arrives through one shared token per platform, so there is no second
wall behind the first. An auditor cannot sign this off. Neither can an AI.

### 2.3 The assistant's database tool has no brand scope. HIGH. VERIFIED in code, not run live.

A teammate limited to two brands opens the chat and asks. `query_locus` runs their question as SQL
over every brand's rows: sales by day, orders with customer ids, the stored Slack messages of every
client channel, contract signer names, emails and IP addresses. The secret-column gate does not help:
none of those columns has a secret-shaped name. The fix already exists in the engine (`sqlWrap`
shadows each table with one tenant's rows). No worker in this copy sets it, Locus included.

### 2.4 In Slack, brand limits are a sentence, and tools run as the owner. HIGH. VERIFIED in code.

- A limited teammate or an outside guest asks in a DM. The only brand check is "not in another
  brand's channel" (AH/worker.js:7801-7806). A DM has no channel brand, so it passes.
- The limit then becomes text in the prompt: "ACCESS RULE: this person may only see ..."
  (AH/worker.js:7869-7877). An outside guest gets "never share internal costs, margins, other brands".
- Every tool then runs with an owner session or the shared keys (AH/strattools.js:71). The words
  `guest` and the brand list are not checked by any tool (0 hits in the 11 tool files).
- A guest with an empty brand list gets `brands: null`, which means every brand (AH/slackaccess.js:83).
  Empty should mean none.
- A model following instructions is not an access control. One crafted Slack message, web page or
  meeting note in the context can talk it out of the rule.

### 2.5 The stored-value reader hides secrets by the shape of the key's name. MEDIUM. Not tested live.

`read_app` can return any `settings` value whose key does not contain token, secret, password, oauth,
session, signing, private and a few more (ENG:221). By that rule these are readable by any team
asker, including from Slack: `stripeWebhook` (holds a signing secret, AH/newclient.js:469-476),
`calendlyHook` (holds a signing key, AH/calendly.js:45), `cardKey` (a one-time route key,
AH/worker.js:9301), and `clientUsers` (every client's email, name and brands). I did not check which
of these keys exist in the live table. The cause is the design: secrets and plain settings share one table.

### 2.6 The owner's door is one password for everything. HIGH for the product.

`/mcp` takes one shared token (or the admin token), never expires, has no name on it, no rate limit,
and can read and write 669 routes as the owner, change live ad accounts and post in Slack under the
owner's own name. Its block list is nine words in a pattern. `/api/team` and `/api/settings` are not
on it. The log line says a tool did it, not which person or machine. Same shape again inside the
Strategist: `locus_write` to any route with the same nine-word list, applied at once when the asker
"told it to". This is how most real work is done today (round 14), so it cannot just be removed. It
must become named, scoped, expiring keys, which is exactly what connectai.js already is.

### 2.7 One settings table does six jobs. MEDIUM. Costs: clarity, and it causes 2.5.

183 different keys named in code, 581 mentions. It holds: who may sign in, who sees which brand,
tokens and signing secrets, feature switches, per-person daily AI spend counters (one new key per
person per day), cache entries (`chanInfo:<id>`), daily plans (`checkin:<date>`), cron run records.
Access lists are changed by "read the JSON, change it, write it back" with no lock, so two saves at
once can drop a person or a brand from a list. Nothing records who changed what.

### 2.8 Almost no audit trail. HIGH for a buyer review.

Only ad changes can be answered with "who, when, what was it before". A customer asking "who added
this person", "who saw my brand's numbers", "who made this public link", "who signed in last week"
gets no answer. The draft data agreement promises breach notice in 72 hours; with no sign-in log and
no read log a breach could not be scoped at all.

### 2.9 Customer data with no end date and no delete. HIGH for legal claims.

A year of Slack text per brand including client channels, kept for ever. Order rows and survey text
with customer ids. Signer IP addresses. No trim job, no "delete this brand", no export. The drafts in
`round13/legal` promise export, deletion in a set number of days, and "no mixing between customers".
None can be kept today. The Shopify "erase this shopper" answer is wrong as soon as an order row with
that shopper's id exists.

### 2.10 Tokens in plain text, one key per platform. HIGH. Unchanged from round 12 (findings 6, 7).

Measured again: 0 lines of encryption, 32 secret names on the worker, one Meta token read in 39
places. Listed here only because the new engine must start from a different shape (section 3 and 5).

### 2.11 Smaller things. LOW to MEDIUM.

- 13 in-memory caches at file level (who a token belongs to, Slack users, channel map). Fine for one
  customer. With many, each needs the org in its key or it serves one customer's answer to another.
- File storage keys are mostly `kind/random-id` (`studio/ref/..`, `social/..`, `cov/..`). Only one of
  11 key shapes starts with the brand's own prefix. Deleting one customer's files means a database
  join per file, not "delete this folder".
- Route protection is spread over about 32 checks in an 11,000 line file. A new route added in the
  wrong place is public and nothing fails.
- Three signers fall back to a key printed in the code. Fail closed instead.
- The assistant's system prompt lists every active brand by name for every team question
  (AH/strategist.js:1938-1941). With brand-limited people that is a small leak on its own.

## 3. What is good and must be kept

1. **The client rule table** (AH/brandguard.js, 265 rules). Allowlist, checked before the handler,
   brand must be named, records looked up by id must belong, writes limited to listed fields, the
   answer scrubbed. This is the right design. The new engine should run EVERY role through one table
   like it, not only clients.
2. **Connect your AI** (AH/connectai.js). One key per person, only the hash stored, 90 days, revoke,
   the person looked up again on every call, the brand picked from the key's own list and never from
   the model's words, GET only, no any-route tool, no SQL tool, every call logged, rate limits per
   key, secrets stripped from every answer, writes only as a proposal that a signed-in person taps.
   This is the model for every machine door, including the owner's.
3. **Read, check, then write for ad changes** (AH/metawrite.js, frozen until Dec 1). Dry run against
   the platform, the tap must carry what the person saw, big budget steps need a second yes, a log row
   with before and after, undo. Keep the behaviour exactly; rebuild around it later.
4. **The SQL gate** (ENG:133-198) and its offline test. One statement, read only, table allowlist from
   the catalogue, secret tables and columns refused by shape. Keep it, and add the missing half (scope).
5. **`scopeSql` / `sqlWrap`** (ENG:200-212). The tenant scoping tool is already written.
6. **Webhook checks that fail closed** (Slack, Shopify, Stripe, Calendly, Asana, Google Calendar).
7. **Client spend caps** per day per login, and the read-only demo login pinned to made-up data.
8. **"Client-facing channels are tap only"** in Slack (AH/worker.js:7791-7795, 7902-7903). A good rule;
   it should be a check in the tool layer too, not only a missing `call`.
9. **No secret in the repo or its history** (round 12 checked 2,223 commits).
10. **V5 habits**: 24 raw HTML writes in 154 files against 1,016 in the old front end, no outside
    scripts in its index page, the worker override held to localhost.

## 4. What a buyer's security review would fail today

In the order a reviewer asks them:

| Question | Today | Result |
|---|---|---|
| Is each customer's data separated? | One database, no org, brand filter by hand | Fail |
| Can a user see only what their role allows? | Clients yes. Team no. AI tools no | Fail |
| Are stored credentials encrypted? | No | Fail |
| Can you end a session or remove a person at once? | No. 30 days, and domain staff cannot be removed | Fail |
| Is there an audit log? | Ad changes only | Fail |
| Can a customer export and delete their data? | No | Fail |
| How long do you keep data? | For ever, no rule | Fail |
| Do your staff have access to customer data? | All of it, no log, one master token | Fail |
| Single sign-on, two factor? | Google sign-in only, nothing enforced | Partial |
| Rate limits, lockout? | Client caps and the new AI door only | Partial |
| Are webhooks verified? | 7 of 8 | Pass with one fix |
| Secrets in source control? | None found | Pass |
| Penetration test, SOC 2? | None | Fail (expected at this stage) |

## 5. What this means for the new engine (short, for the build)

One way to do each thing, decided once:

1. **Org on every row.** `org_id` and `brand_id` on every table, one spelling. Brand ids are random,
   not made from names. No table without an owner.
2. **One data door.** Handlers never write SQL with a brand filter by hand. They get a database handle
   already bound to the caller's org and brand list, and it adds the filter. A test fails the build if
   any query runs outside it. This turns 1,613 promises into one.
3. **One auth step, before routing.** Every request becomes `{org, person, role, brands, via}` or is
   refused. Public routes are a short named list in one file. No handler checks sign-in itself.
4. **One rule table for every role** (owner, admin, member, client, guest, machine key), in the shape
   of today's client rules. Empty brand list means none.
5. **AI tools take the caller, not the owner.** No owner session is ever minted for someone else's
   question. SQL is always scoped. No any-route tool; tools are named and typed. Limits are checks.
6. **People, sessions, keys as tables.** Sessions stored and endable, short life with renewal, in a
   secure cookie. Machine keys hashed, named, expiring (copy connectai.js).
7. **A connections table**: one sealed credential per org per platform, key held outside the database.
8. **One audit table** written by the data door and the auth step: who, org, brand, what, before,
   after, via (app, Slack, automation, AI key), when. Sign-ins and reads of sensitive things included.
9. **Settings split in three**: org settings (typed), secrets (in connections), counters and caches
   (their own tables or KV with the org in the key).
10. **Retention and delete from day one**: a keep-for value per data kind, a nightly trim, a
    "delete this brand" and "delete this org" job, files stored under `org/brand/...`.
11. **Switch-over and switch-back**: the new engine must not write to the old tables it does not own.
    While both run, the old engine stays the only writer of ad changes (the frozen files).

## 6. What I verified and what I assumed

Verified by reading code on the copy of main: every file and line cited above; the counts in section 1
(by script); that `sqlWrap` is unused by Locus; that no tool file checks `guest` or a brand list; that
the password login is gone on both workers; that `PUT /api/team` is owner only.

Assumed, or taken from earlier rounds without re-checking: row counts in the live database (round 13);
the seven webhook checks other than the meeting one (round 12); the public repo and its history
(round 12); the front end findings other than the V5 counts.

The "724 statements with no brand word" figure is a text match on the SQL string. It overcounts
(lookups by record id, settings reads) and can undercount (a brand passed through a join). It is a
size of the audit job, not a count of leaks.

## 7. What I could not check

- Nothing was called live. Findings 2.3, 2.4 and 2.5 are read from code. They need one test each with
  a limited test login before anyone relies on them, in either direction.
- Which secrets are actually set on the live workers (so whether the three fallback keys and the open
  meeting webhook are reachable today).
- Which `settings` keys exist in the live table and what they hold. I read no values.
- The 52 client rules that trust the handler: I did not read each handler.
- The Ledger, Supply and calendar workers, which are bound into this worker and share the session key.
- The Cloudflare account itself: who can log in, two factor, API tokens, database backups and restore.
- The other AI providers' terms on training, and the front end beyond the V5 counts.
- Whether any of the 724 statements is a real cross-brand read. That is the job the new data door removes.
