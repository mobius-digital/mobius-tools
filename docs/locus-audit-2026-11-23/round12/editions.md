# Round 12: editions and many tenants

Date: 2026-11-24. Read only. No code was edited. Nothing was saved, sent, committed or deployed. `profit/v5` was not opened apart from `README.md` and `STATUS.md`.

The ask: Locus becomes software Cole can sell. An AGENCY edition (one agency, many brands, team members with a profile, tasks, tools and permissions, client logins per brand) and a BRAND edition (one brand uses it alone, same features, one layer less). Nothing may be hard coded to his agency, his people or his clients.

This page builds on `round11/settings-audit.md`. That page lists about 100 things a person would want to change and where each sits in the code. It is not repeated here. This page adds what that page said it had not done ("the tables were not read", section 5): the sign-in and access core, where the data sits, the credentials, and the design for tenants, roles, onboarding and the move.

Paths: `AH/` = `account-health/worker/src/`, `PW/` = `profit/worker/src/`, `FE/` = `profit/`.
**VERIFIED** = I read that line or ran that count today. **UNVERIFIED** = inferred, or taken from another note.
Sizes: **S** under 2 hours, **M** under a day, **L** more.

---

## 1. The answer in 8 lines

1. **Locus is one tenant today, by construction.** 124 tables were found in the two workers. None has an org column. 102 are filed by brand, 8 by Meta ad account, 14 by nothing at all.
2. **People are not rows.** Team guests, roles, brand limits and every client login are four JSON blobs inside one global `settings` table (AH/clients.js:8-9, PW/brandguard.js:5-8). There is no user table, no member table and no invite table.
3. **The sign-in gate is one email domain and one owner email**, typed into both workers (AH/worker.js:7210, PW/worker.js:103, PW/brandguard.js:34-35).
4. **One set of keys runs everything.** About 40 server secrets, one value each: one Meta token, one Triple Whale key, one Slack workspace, one Asana login, one Stripe account, one Google service account acting as Cole.
5. **The brand edition already exists, but only as a guest inside an agency.** A client login gets every brand page through an allowlist (PW/brandguard.js:17-23, `docs/locus-hub/editions.md`). That allowlist is the best thing to build on. A brand cannot yet exist without an agency above it.
6. **The design is small:** one `org` row with a kind (agency or brand), real `member`, `client_login`, `invite`, `grant` and `credential` tables, and one request context that every route reads. A brand edition is an org of kind "brand" with one brand. Same code, one layer hidden.
7. **The move needs no downtime.** Every step adds columns or tables with a default that points at today's agency. Old code keeps working until the new path is switched on. About 6 to 8 weeks of build in 9 steps (section 10).
8. **One thing to do this week, before any of it:** the repo is public and holds client sale plans, revenue and margins in 34 seed files, two teammates' personal Gmail addresses, and every Slack and database id. No secret value was found in it. Make it private or split the client data out (finding F1).

---

## 2. Findings: everything that assumes one agency

Each finding: what, where, why it matters, the fix, size, and whether I checked it.

### A. Sign-in and access

**A1. "Team" means one email domain.**
- Where: AH/worker.js:7210 and :7242-7248 (`ALLOWED_DOMAIN`, `emailAllowed`), PW/worker.js:103 and :129-134, PW/brandguard.js:35 (and its twin in AH), AH/clients.js:25.
- Why: a second agency cannot sign in as team. A brand edition user has no "team" at all.
- Fix: sign-in looks the email up in a `member` table. An org may list domains that auto-join, but the rule lives in the org row.
- Size: M. VERIFIED.

**A2. The owner is one typed email.**
- Where: PW/brandguard.js:34, AH/clients.js:24, AH/mail.js:15, AH/mcp.js:35, AH/worker.js:8718 and :8771. `cole@` appears 64 times in 36 files. `env.OWNER_EMAIL` is read 27 times in AH and 2 in PW, so even the override is one owner per install.
- Why: no second owner, no hand over, no owner per tenant.
- Fix: `member.role = 'owner'`, one per org, with a hand-over step. Delete the constant.
- Size: M. VERIFIED (counts are a text search, excluding `profit/v5`).

**A3. The session knows an email and nothing else.**
- Where: AH/worker.js:7221-7227 (`mintSession`: the token is `email|expiry`, signed).
- Why: no org and no role in the session. One person in two tenants (a freelance buyer, or a brand that is a client of an agency and also buys the brand edition) cannot be told apart. Role and brand limits are re-read from `settings` on each request.
- Fix: session v2 carries user id and org id. A person with two orgs gets a switcher. Old `mds.` tokens keep working for their 30 days and map to today's org.
- Size: M. VERIFIED.

**A4. Three master keys open everything.**
- Where: `ADMIN_TOKEN` passes `isAdmin` for every route (AH/worker.js:7321). A shared dashboard password does the same (`passwordHash`, AH/worker.js:7326-7327). `MCP_TOKEN` or `ADMIN_TOKEN` mints an owner session "as Cole" (AH/mcp.js:57, :66). The session signing key falls back to `ADMIN_TOKEN` (AH/worker.js:7216-7217).
- Why: in a shared app one leaked key is every tenant's data and ad accounts.
- Fix: a platform operator key that is refused on tenant routes; per-org API keys, stored hashed, tied to a member and a role; retire the shared password; the signing key never falls back.
- Size: M. VERIFIED.

**A5. Three role models overlap, and the default is "open".**
- Where: owner, team, client (PW/brandguard.js:5-6). Admin and viewer in `settings.userRoles`, where "anyone not listed is an admin" (AH/worker.js:7269-7285, PW/worker.js:190-201). A per-person brand list in `settings.userBrands`, where anyone not listed sees every brand (PW/brandguard.js:8, :49-52).
- Why: there is no media buyer or creative role. Money pages, client sends and ad writes cannot be given to one person and held from another. A new person starts with everything.
- Fix: one role per member plus grants (section 5). Default is the role's defaults, never "everything".
- Size: L. VERIFIED.

**A6. Logins and invites are JSON blobs.**
- Where: `settings.clientUsers`, `allowedEmails`, `userRoles`, `userBrands` (AH/clients.js:8-9, :29-35). Each invite reads the whole `clientUsers` blob, changes it and writes it all back (AH/clients.js:60-68). Invite tokens sit in that blob as plain text (AH/clients.js:66).
- Why: two invites at the same moment can lose one. Nothing can be indexed, counted for billing, or scoped to a tenant. A token that can be read can be used.
- Fix: `member`, `client_login`, `client_brand`, `invite` tables. Store a hash of each token.
- Size: M. VERIFIED.

**A7. One client's embedded login is wired into the access core.**
- Where: `HQ_BRAND = 'brand_lucky_golf'`, `HQ_DOMAIN = 'hq.luckygolf.com'` (PW/brandguard.js:37, used at :95-103). Secrets `LOCUS_HQ_SECRET`, `LUCKY_PROGRAM_KEY`, `LUCKY_SUPABASE_*` (account-health/worker/wrangler.toml, the comment block at the end). `brand_lucky_golf` or `HQ_BRAND` appears in 15 worker files.
- Why: the permission file every tenant passes through has one brand's name in it.
- Fix: make it a general feature, "embedded sign-in for a brand", with the domain and secret in that brand's settings. Or keep it for one org behind a flag row. Either way no brand id in `brandguard.js`.
- Size: M. VERIFIED.

**A8. AI allowance is "Mobius's money", fixed, and counted in `settings`.**
- Where: PW/brandguard.js:126-140. $3 and $2 a day per client, one new `settings` row per person per day.
- Why: a sold product needs a meter per org tied to its plan. The rows are never cleaned up.
- Fix: a `usage` table (org, day, meter, amount) and plan limits on the org.
- Size: M. VERIFIED.

**A9. The access guard is two files that must be kept the same by hand.**
- Where: PW/brandguard.js:1-3 ("change both together"). The same for PW/brandids.js:3-6.
- Why: this is the tenant wall. Two copies of a wall drift.
- Fix: one shared module both workers bundle.
- Size: S. VERIFIED (the comment; I did not diff the two files).

### B. Where the data sits

**B1. No table has an org column.** See the full list in section 3. VERIFIED by a script over every `CREATE TABLE` and `ALTER TABLE ADD` in both workers.

**B2. `settings` is one global key and value table doing six jobs.**
- Where: account-health/worker/schema.sql:117. About 150 distinct key names are read in code. Per-brand values are made by gluing the brand id into the key (`trybeRules:<brand>`, `kit:<brand>`, `survey:<brand>:question`, `clarity:<brand>:pages`, `briefNote:<brand>`). Per-person values the same way (`myworkDm:<date>:<name>`).
- It holds: agency config, brand config, person config, logins and roles (A6), tokens (`connectTokens`, `tiktok_tokens`, `discord`, `klaviyo`, `clarity`, `gcalPushToken`, `stripeWebhook`), and job state (`lastRun`, `morningDone`). The shared assistant engine says so itself: "`settings` holds tokens" (ask/engine.js:92).
- Why: nothing in it can belong to a tenant. A second agency's `morningHour` would overwrite the first.
- Fix: three scoped tables (`org_setting`, `brand_setting`, `member_setting`), a `job_state` table per org, and the tokens move to the credential store (B8).
- Size: L. VERIFIED.

**B3. Brand ids are built from the name and are unique across the whole system.**
- Where: `brands.slug` is UNIQUE (account-health/worker/schema.sql:233). Ids are `brand_<slug>` (PW/brandids.js:8, :17).
- Why: two tenants cannot both have a brand with the same name. An agency's client that later buys the brand edition collides with itself. Ids leak names into links.
- Fix: keep today's ids as they are. New brands get a random id. Slug becomes unique per org.
- Size: S for new ids, M to loosen the id pattern checks (`/^brand_[a-z0-9_]+$/` in PW/brandguard.js:103 and PW/brandids.js:17). VERIFIED.

**B4. One ad account can belong to one brand in the whole system.**
- Where: `UNIQUE (kind, external_id)` on `connections` (account-health/worker/schema.sql:249). Slack channel to brand lookups are global too (AH/worker.js:7687, :8217-8218).
- Why: a brand that leaves an agency and signs up alone cannot connect its own Meta account until the agency's row is gone. Two tenants in one shared Slack channel would cross.
- Fix: unique within an org. Add a "move this brand to another org" step for the leave case.
- Size: M. VERIFIED.

**B5. The eight Meta tables are filed by ad account, not by brand or org.**
- Where: `accounts`, `activities`, `ad_daily`, `ads`, `daily_insights`, `hourly_insights`, `meta_adsets`, `meta_campaigns` (PW/brandids.js:10-12).
- Why: fine for numbers Meta owns. Not fine for what people type: `activities` carries `note`, `reason`, `client_why`, `actor` and `manual` rows.
- Fix: read Meta rows only through the brand's connection (already the pattern, `metaOf`). Move the human columns of `activities` under a brand id.
- Size: M. VERIFIED from the schema; I did not trace every read.

**B6. Two databases, one account.**
- Where: `DB` (shared by both workers, profit/worker/wrangler.toml and account-health/worker/wrangler.toml) and `CAL`, the calendar (`events`, `changelog`, `people`).
- Why: both need the org rule. `people` in `CAL` is a second roster.
- Fix: org id in both now; fold the calendar into the main database later.
- Size: M. VERIFIED.

**B7. Files: one bucket, no org in the path.**
- Where: bucket `mobius-amb-media`. Keys start with the feature: `studio/`, `social/`, `cov/`, `strat/`, `assets/`, `amb/<brand>/`. A brand's folder is its old ad account id (`brands.storage_prefix`).
- Why: paths are safe as long as brand ids stay unique, but every route that serves a file must check the caller's org.
- Fix: leave old keys. New orgs write under `o/<org>/`. Add the org check to file routes.
- Size: M. VERIFIED (key shapes). UNVERIFIED (which file routes check the caller).

**B8. Tokens sit in the database as plain text.**
- Where: `p_shopify.access_token` and `refresh_token` (profit/worker/schema.sql:73), `social_account.token_json` (account-health/worker/schema.sql:302), `p_studio_cfg` rows `openai_key` and `higgsfield_key` (AH/studio-video.js:194-218, AH/stratmake.js:117), plus the `settings` keys in B2.
- Why: with paying tenants this is other companies' ad, store and AI keys in one readable table. The assistant's query tool does block `settings` by name and works from a table allowlist (ask/engine.js:146, AH/strategist.js:237), which is good, but the wall is a name pattern.
- Fix: one `credential` table. Secrets encrypted with a key held as a Worker secret. Never on the assistant's table list. Never sent back to a browser.
- Size: M. VERIFIED (columns and the plain insert at AH/studio-video.js:218).

**B9. The assistant can read across brands by design.**
- Where: the `query_locus` tool takes one free SELECT over an allowlist of tables (AH/strategist.js:237, :1921; ask/engine.js:85).
- Why: an allowlist of tables is not an allowlist of rows. In a shared database a free query can read another tenant.
- Fix: for sold tenants the assistant reads through fixed, org-bound reads (the existing `locus_api` tool calls routes as the person, which is the right shape), or each org's data sits in its own database before free SQL is offered. Do not ship free SQL across a shared database.
- Size: L. UNVERIFIED how a brand-limited teammate's query is narrowed today.

**B10. Scheduled jobs run once for everyone.**
- Where: three cron triggers (account-health/worker/wrangler.toml, `crons`), one `scheduled` handler (AH/worker.js:7969), one `morningHour`.
- Why: with tenants, each has its own hour and time zone, and one tenant's failure must not stop the next.
- Fix: the hourly tick lists orgs whose local hour matches and puts one message per org on a queue. The ideas queue already shows the pattern.
- Size: M. VERIFIED (config). UNVERIFIED (how long one tick takes per brand at volume).

### C. Credentials: one set for everyone

**C1. About 40 server secrets, one value each.** Counted from `env.` reads in AH: `META_TOKEN` (39 reads), `SLACK_BOT_TOKEN` (35), `SLACK_USER_TOKEN` (30), `ANTHROPIC_API_KEY` (50), `ASANA_TOKEN` (20), `TW_API_KEY` (15), `GEMINI_API_KEY` (11), `GOOGLE_SA_KEY` (8), `STRIPE_SECRET_KEY` (7), `CF_STREAM_TOKEN` (7), the TikTok app pair, `GOOGLE_ADS_DEV_TOKEN`, `GOOGLE_ADS_MCC`, `CALENDLY_TOKEN`, `FIREFLIES_API_KEY`, `DOWNLOADER_KEY`, `YT_API_KEY`, `SUPPLY_TOKEN`. In PW: `SHOPIFY_API_KEY` and `SHOPIFY_API_SECRET`.
- Why: one install is one agency. This is the wall the settings audit named (its section 4, item 3).
- Fix: split them into two piles (section 9). **Locus's own** (the AI keys, the Shopify, Meta, TikTok, Slack and Google apps, the Google Ads developer token) stay as server secrets. **The tenant's own** (their Meta access, Triple Whale key, Slack workspace, Asana, Stripe, Google account, Calendly, Fireflies, Klaviyo) move to the credential store, per org or per brand.
- Size: L in total. VERIFIED (counts).

**C2. Slack is one workspace.**
- Where: one bot token, one user token that posts as one person, one signing secret. The workspace name defaults to `mobiusdigitalhq` in three files (AH/mcp.js:335, AH/mywork.js:132, AH/slackindex.js:210). Events are checked for Slack's signature only (AH/worker.js:6511, :8198-8205); the workspace id is never read to pick a tenant.
- Why: a second agency's Slack cannot be connected at all.
- Fix: make the Slack app installable by any workspace (OAuth install). Store the bot token per org under the workspace id. Route each event by its workspace id. "Post as me" becomes each member's own Slack connect.
- Size: L. VERIFIED.

**C3. Slack ids typed in code.** Exact lines, all VERIFIED:
- Owner's user id: AH/alerts.js:63, callnudge.js:18, extwrite.js:24, lane.js:31, mywork.js:44, sitereview.js:53, slackaccess.js:20, standing.js:321, worker.js:533, worker.js:8764.
- A teammate's user id: AH/trybe.js:994.
- Channels: AH/buyerlist.js:49 and FE/buyer.js:919 (buyer calls), AH/checkin.js:31 (check-in), AH/newclient.js:58 and AH/worker.js:534 (new business), AH/pulse.js:34 (outages).
- Fix: each becomes an org setting picked by name (settings audit, tab 4). Size: S each once org settings exist.

**C4. Locus is wired to the agency's other apps.**
- Where: service bindings `LEDGER` (the agency's own books), `SUPPLY`, and the calendar database (account-health/worker/wrangler.toml).
- Why: a tenant must never reach the Ledger. Supply holds one company's factories.
- Fix: a feature list on the org. Ledger and Supply are on for today's org only until they are made tenant-safe themselves.
- Size: S for the flag, L to make Supply sellable. VERIFIED (bindings).

**C5. Email goes out as Cole, from Cole's Gmail.**
- Where: AH/mail.js:15-16 (owner and logo), :37-43 (a Google service account acts as the owner; "Cole Wetzler, Founder, Mobius Digital" in the body and the From line).
- Why: not portable, and every client sign-in link depends on one person's mailbox (AH/clients.js:44-51).
- Fix: Locus sends system mail (invites, sign-in links, alerts) from its own sending domain with the org's name as the sender name and the org's reply-to. "Send from my own Gmail" is an optional per-member connect.
- Size: M. VERIFIED.

**C6. The Shopify app does not know about tenants.**
- Where: profit/shopify.app.toml:12 (one public app), :22 and :85 (its address is on the `mobius-profit...workers.dev` host). `p_shopify` ties a shop to a brand and has no org (profit/worker/schema.sql:73).
- Why: once it is listed, a store Locus has never heard of can install it. Today there is no org to put it in.
- Fix: an install from an unknown shop starts brand-edition sign up (section 8). An install from inside an org attaches to the brand being set up.
- Size: M. VERIFIED (file). UNVERIFIED (what the install handler does today with an unknown shop).

**C7. Meta and Google access assumes the agency's business accounts.**
- Where: `GOOGLE_ADS_MCC` is a public var (account-health/worker/wrangler.toml, `[vars]`). The Meta business id and the "share your account with us" steps are in AH/metaaccess.js:74 and AH/connect.js:27 (cited from the settings audit).
- Why: an agency tenant has its own business manager and manager account. A brand tenant has neither and should not need one.
- Fix: section 9.
- Size: L. VERIFIED (wrangler var). UNVERIFIED (the two AH lines, taken from round 11).

### D. Names, address, time and wording

The settings audit lists these line by line. Here are the totals I counted today (text search, both workers and the front end, `profit/v5` left out). All VERIFIED as counts.

| What | Files | Hits | Fix | Size |
|---|---|---|---|---|
| The word "Mobius" in any case | 141 | 1,061 | Most are internal names (worker names, storage keys, comments) and can stay. Fix what a user reads. | M |
| "Mobius Digital" as text | 50 | 151 | Read `org.name`. The installed app is named "Locus by Mobius Digital" (FE/manifest.webmanifest:3). | M |
| `go-mobius-digital.com` | 68 | 172 | One `APP_ORIGIN` config value. `LOCUS_URL` is a constant (AH/clients.js:26). | M |
| The `...workers.dev` host | 54 | 76 | Same. Put Locus on its own domain before selling; outside webhooks are registered against these. | M |
| `America/Chicago` | 47 | 93 | `org.tz`, `brand.tz`, `member.tz`. | L |
| Central time in the schema itself | 2 tables | | `p_alert.at_hour_central` (AH/alerts.js:33), `p_ask_schedule.hour_central` (AH/askschedule.js:21). Store hour plus zone. | S |
| `brands.tz` default is Central, `currency` default is USD | | | account-health/worker/schema.sql:234. Default from the org. | S |
| Named teammates | 51 | 331 | One roster (settings audit, tab 2). | L |
| Client brand names | 67 | 517 | Many are comments. The ones in logic are D1 below. | M |
| Brand ids in code | 21 | 86 | D1 below. | M |

**D1. Brand ids decide behaviour in code.** VERIFIED lines: Frame folder ids per brand (PW/season.js:60-67), each brand's sale goal and break-even (PW/season.js:490-497), Lucky's own paths (15 hits in AH/ideas.js, AH/lucky.js). From the settings audit, UNVERIFIED by me: AH/standing.js:33, AH/checkin.js:51, AH/trybe.js:741-780. A new tenant's brands get none of this, or trip a rule by name. Fix: each becomes a brand setting. Size: M.

### E. The editions as they are built today

**E1. The brand edition is a guest pass, not a tenant.**
- Where: PW/brandguard.js:17-23 and `docs/locus-hub/editions.md`. A client gets every brand page for its own brands through `CLIENT_RULES`, an allowlist where a route not listed is refused. The front end hides the agency pages with one list, `AGENCY_TABS` (FE/index.html:5386), and removes "All clients" for a client (FE/index.html:3176).
- What is good: default-closed on the server, one list on the front end, brand pages already work for one brand alone. This is most of the brand edition.
- What is missing: a client cannot connect its own tools, own its Slack, invite its own people, or pay. Its AI runs on the agency's keys. It always has an agency above it.
- Fix: section 4. Size: L. VERIFIED.

**E2. The new build has two views in its routes.** `view` is `brand` or `agency`, and the agency view uses the brand `all` (profit/v5/README.md:44-45). That fits. One ask for that build: the menu should be built from the org's kind and the member's grants, not from a role string, so the brand edition is a config and not a second menu. Size: S if done now. VERIFIED (README only).

### F. Because the repo is public

**F1. Client business data is in a public repo.**
- Where: `profit/worker/migrations/` has 99 tracked files. 34 are `season-seed-*.sql` holding client sale plans, revenue goals, last year's sales and break-even figures (for example the first four lines of `season-seed-030-lucky-weekend-goals.sql`). `docs/` has 808 tracked files, this audit folder included once committed. Two teammates' personal Gmail addresses are in source (AH/actions.js:75-76, AH/newclient.js:111-112; one more at AH/calendar.js:479). Every Slack user and channel id is in C3. Both database ids, the Google sign-in client id and the Google Ads manager id are in the two `wrangler.toml` files.
- Why: none of this is a password, but it is client-confidential numbers and a map of the whole estate. A buyer's security review would stop here. It also means any tenant's seed data would land in public if the habit continues.
- Fix: make the repo private today. Then move client seeds and client-named docs out of the product repo.
- Size: S to make private, M to split.
- VERIFIED: the files and lines. I ran a pattern sweep for token shapes (Slack, OpenAI and Anthropic style keys, Shopify, Meta, Google, GitHub, Stripe webhook, private key headers). Seven hits, all false: base64 images, a document title, and a placeholder in a test. `ledger/worker/push-secrets.ps1` is tracked but reads a local file and holds no values. UNVERIFIED: that the repo is public (taken from the task; the remote is `github.com/mobius-digital/mobius-tools`), and git history, which I did not search.

---

## 3. Every table and how it is scoped

Method: a script read every `CREATE TABLE` and `ALTER TABLE ... ADD` in `profit/worker` and `account-health/worker` (schema files, migrations, and tables the code creates on first use). 124 tables. VERIFIED as a script result; column lists come from a pattern match, so a table built in an unusual way could be missed.

Result: **org column: 0 of 124.** Filed by brand: 102. Filed by Meta ad account: 8. Filed by nothing: 14.

"Org through the brand" means the table needs no new column on day one: the brand row carries the org and every read already filters by brand. I would still add `org_id` to the heavy tables later so one tenant's data can be moved or deleted in one statement.

The 14 with no scope are the urgent ones: `ad_breakdown`, `ad_creative`, `ad_preview`, `idea_media`, `p_meeting`, `p_mywork_done`, `p_mywork_note`, `p_request_msg`, `p_studio_cfg`, `p_team_rating`, `settings`, `strat_fact`, `strat_skill`, and `people` in the calendar database. Meeting notes, the assistant's memory and skills, team ratings and personal notes are all in that list.

| Table | Scoped by today | Org column | What it needs | Defined at |
|---|---|---|---|---|
| `accounts` | Meta ad account id (`act_id`), joined to a brand through `connections` | no | Org through the brand. No new column. | AH:schema.sql:5 |
| `activities` | Meta ad account id (`act_id`), joined to a brand through `connections` | no | Org through the brand. No new column. | AH:schema.sql:55 |
| `ad_breakdown` | **none** | no | **Add `org_id`.** | AH:src/creative.js:31 |
| `ad_creative` | **none** | no | **Add `org_id`.** | AH:test-leaks.mjs:34 |
| `ad_daily` | Meta ad account id (`act_id`), joined to a brand through `connections` | no | Org through the brand. No new column. | AH:schema.sql:91 |
| `ad_preview` | **none** | no | **Add `org_id`.** | AH:schema.sql:180 |
| `ad_tag` | brand: `act_id` | no | Org through the brand. | AH:src/creative.js:29 |
| `ads` | Meta ad account id (`act_id`), joined to a brand through `connections` | no | Org through the brand. No new column. | AH:schema.sql:78 |
| `app_log` | brand: `act_id` | no | Org through the brand. | AH:src/studio-ai.js:49 |
| `brand_accounts` | brand: `act_id` | no | Org through the brand. | PW:test-d1.mjs:15 |
| `brand_alias` | brand: `brand_id` | no | Org through the brand. | AH:schema.sql:253 |
| `brands` | is the brand (`id`, `slug`) | no | **Add `org_id` here first.** Everything else hangs off it. | AH:schema.sql:232 |
| `briefs` | brand: `act_id` | no | Org through the brand. | AH:schema.sql:158 |
| `changelog` | `brand_id` (calendar database `CAL`) | no | Add `org_id`. Second database, same rule. | AH:test-clients.mjs:53 |
| `connections` | brand: `brand_id` | no | Org through the brand. Change `UNIQUE (kind, external_id)` to include `org_id`. | AH:schema.sql:245 |
| `daily_insights` | Meta ad account id (`act_id`), joined to a brand through `connections` | no | Org through the brand. No new column. | AH:schema.sql:26 |
| `events` | `brand_id` (calendar database `CAL`) | no | Add `org_id`. Second database, same rule. | AH:test-clients.mjs:52 |
| `hourly_insights` | Meta ad account id (`act_id`), joined to a brand through `connections` | no | Org through the brand. No new column. | AH:schema.sql:42 |
| `idea_media` | **none** | no | **Add `org_id`.** | AH:schema.sql:194 |
| `idea_run` | brand: `act_id` | no | Org through the brand. | AH:schema.sql:203 |
| `idea_thread` | brand: `act_id` | no | Org through the brand. | AH:schema.sql:198 |
| `meta_adsets` | Meta ad account id (`act_id`), joined to a brand through `connections` | no | Org through the brand. No new column. | AH:src/worker.js:384 |
| `meta_campaigns` | Meta ad account id (`act_id`), joined to a brand through `connections` | no | Org through the brand. No new column. | AH:src/worker.js:382 |
| `p_action` | brand: `act_id` | no | Org through the brand. | AH:src/actions.js:39 |
| `p_ad_share` | brand: `act_id` | no | Org through the brand. | PW:schema.sql:136 |
| `p_alert` | brand: `act` | no | Org through the brand. | AH:src/alerts.js:33 |
| `p_amb_angle` | brand: `act_id` | no | Org through the brand. | PW:schema.sql:187 |
| `p_amb_brand` | brand: `act_id`, `slug` | no | Org through the brand. | PW:schema.sql:150 |
| `p_amb_proof` | brand: `act_id` | no | Org through the brand. | PW:schema.sql:215 |
| `p_amb_section` | brand: `act_id` | no | Org through the brand. | PW:schema.sql:171 |
| `p_ask_schedule` | brand: `act` | no | Org through the brand. | AH:src/askschedule.js:21 |
| `p_asset` | brand: `act_id` | no | Org through the brand. | PW:src/studio.js:559 |
| `p_br_adtag` | brand: `act_id` | no | Org through the brand. | PW:migrations/brand-001.sql:78 |
| `p_br_angle` | brand: `act_id` | no | Org through the brand. | PW:migrations/brand-001.sql:48 |
| `p_br_batch` | brand: `act_id` | no | Org through the brand. | PW:migrations/brand-001.sql:64 |
| `p_br_comp` | brand: `act_id` | no | Org through the brand. | PW:migrations/brand-001.sql:40 |
| `p_br_concept` | brand: `act_id` | no | Org through the brand. | PW:migrations/brand-001.sql:57 |
| `p_br_doc` | brand: `act_id` | no | Org through the brand. | PW:migrations/brand-001.sql:15 |
| `p_br_line` | brand: `act_id` | no | Org through the brand. | PW:migrations/brand-001.sql:6 |
| `p_br_onboard` | brand: `act_id` | no | Org through the brand. | PW:migrations/brand-001.sql:85 |
| `p_br_persona` | brand: `act_id` | no | Org through the brand. | PW:migrations/brand-001.sql:22 |
| `p_br_run` | brand: `act_id` | no | Org through the brand. | PW:migrations/brand-001.sql:94 |
| `p_br_voc` | brand: `act_id` | no | Org through the brand. | PW:migrations/brand-001.sql:31 |
| `p_buyer_ai` | brand: `act_id` | no | Org through the brand. | PW:migrations/buyer-002.sql:8 |
| `p_buyer_decision` | brand: `brand` | no | Org through the brand. | AH:src/buyerlist.js:516 |
| `p_buyer_lesson` | brand: `act_id` | no | Org through the brand. | PW:migrations/buyer-002.sql:5 |
| `p_buyer_state` | brand: `brand` | no | Org through the brand. | PW:migrations/buyer-001.sql:4 |
| `p_call` | brand: `act_id` | no | Org through the brand. | AH:src/callscreen.js:75 |
| `p_card_ad` | brand: `act_id` | no | Org through the brand. | AH:src/boardauto.js:48 |
| `p_card_event` | brand: `act_id` | no | Org through the brand. | AH:src/boardauto.js:50 |
| `p_claude_job` | brand: `act_id` | no | Org through the brand. | AH:src/trybe.js:1357 |
| `p_client_page` | brand: `slug` | no | Org through the brand. | PW:schema.sql:441 |
| `p_cohorts` | brand: `act_id` | no | Org through the brand. | PW:schema.sql:109 |
| `p_contract` | brand: `act_id`, `brand` | no | Org through the brand. | AH:src/contract.js:43 |
| `p_cost_health` | brand: `act_id` | no | Org through the brand. | PW:schema.sql:19 |
| `p_dashboard` | brand: `act_id` | no | Org through the brand. | PW:schema.sql:394 |
| `p_dc_join` | brand: `act_id` | no | Org through the brand. | AH:src/trybe.js:1157 |
| `p_dc_member` | brand: `act_id` | no | Org through the brand. | AH:src/trybe.js:1155 |
| `p_drop` | brand: `act` | no | Org through the brand. | AH:src/drops.js:40 |
| `p_drop_lock` | brand: `act` | no | Org through the brand. | AH:src/drops.js:42 |
| `p_expense` | brand: `act_id` | no | Org through the brand. | PW:migrations/expenses-001.sql:5 |
| `p_ext_write` | brand: `brand` | no | Org through the brand. | AH:schema.sql:284 |
| `p_fixed_cost` | brand: `act_id` | no | Org through the brand. | PW:migrations/fixed-001.sql:5 |
| `p_inspo` | brand: `act_id` | no | Org through the brand. | PW:src/inspo.js:20 |
| `p_launch` | brand: `act` | no | Org through the brand. | AH:src/launch.js:53 |
| `p_leak_lesson` | brand: `act_id` | no | Org through the brand. | AH:src/leakctx.js:48 |
| `p_meeting` | **none** | no | **Add `org_id`.** | AH:src/meetings.js:56 |
| `p_meta_write` | brand: `act`, `brand` | no | Org through the brand. | AH:schema.sql:278 |
| `p_mywork_done` | **none** | no | **Add `org_id`** and key the person by member id, not a name or email. | AH:src/mywork.js:78 |
| `p_mywork_note` | **none** | no | **Add `org_id`** and key the person by member id, not a name or email. | AH:src/mywork.js:74 |
| `p_mywork_saved` | brand: `brand` | no | **Add `org_id`** and key the person by member id, not a name or email. | AH:src/mywork.js:75 |
| `p_newclient` | brand: `act_id`, `slug` | no | Org through the brand. | AH:src/newclient.js:74 |
| `p_oauth_state` | brand: `shop` | no | Org through the brand. | PW:schema.sql:92 |
| `p_plan` | brand: `act_id` | no | Org through the brand. | PW:schema.sql:35 |
| `p_profit_share` | brand: `act_id` | no | Org through the brand. | PW:schema.sql:62 |
| `p_request` | brand: `act_id` | no | Org through the brand. | AH:src/requests.js:39 |
| `p_request_msg` | **none** | no | **Add `org_id`** and key the person by member id, not a name or email. | AH:src/requests.js:59 |
| `p_scenario` | brand: `act_id` | no | Org through the brand. | PW:schema.sql:371 |
| `p_season_answer` | brand: `act_id` | no | Org through the brand. | PW:schema.sql:310 |
| `p_season_checkin` | brand: `act_id` | no | Org through the brand. | PW:schema.sql:348 |
| `p_season_phase` | brand: `act_id` | no | Org through the brand. | PW:schema.sql:293 |
| `p_season_share` | brand: `act_id` | no | Org through the brand. | PW:schema.sql:338 |
| `p_season_task` | brand: `act_id` | no | Org through the brand. | PW:schema.sql:320 |
| `p_shop_address` | brand: `act_id`, `shop` | no | Org through the brand. | PW:schema.sql:100 |
| `p_shopify` | brand: `act_id`, `shop` | no | Org through the brand. Holds tokens: move to the encrypted credential store. | PW:schema.sql:73 |
| `p_site_review` | brand: `act_id`, `slug` | no | Org through the brand. | AH:src/sitereview.js:21 |
| `p_site_review_answer` | brand: `act_id`, `slug` | no | Org through the brand. | AH:src/sitereview.js:35 |
| `p_sku_costs` | brand: `act_id` | no | Org through the brand. | PW:schema.sql:7 |
| `p_snapshot` | brand: `act_id` | no | Org through the brand. | PW:schema.sql:411 |
| `p_store_view` | brand: `shop` | no | Org through the brand. | PW:schema.sql:385 |
| `p_studio_ad` | brand: `act_id` | no | Org through the brand. | PW:schema.sql:244 |
| `p_studio_batch` | brand: `act_id` | no | Org through the brand. | PW:schema.sql:272 |
| `p_studio_cfg` | **none** | no | **Add `org_id`.** Holds API keys in plain text: move to the credential store. | PW:schema.sql:265 |
| `p_studio_vid` | brand: `act_id` | no | Org through the brand. | AH:src/studio-video.js:46 |
| `p_team_rating` | **none** | no | **Add `org_id`** and key the person by member id, not a name or email. | PW:migrations/team-001.sql:4 |
| `p_trybe_ad` | brand: `act_id` | no | Org through the brand. | PW:migrations/trybe-001.sql:20 |
| `p_trybe_creator` | brand: `act_id` | no | Org through the brand. | PW:migrations/trybe-001.sql:14 |
| `p_trybe_sub` | brand: `act_id` | no | Org through the brand. | PW:migrations/trybe-001.sql:2 |
| `p_work_comment` | brand: `act_id` | no | Org through the brand. | AH:src/prodwork.js:67 |
| `p_work_file` | brand: `act_id` | no | Org through the brand. | AH:src/prodwork.js:71 |
| `people` | none (calendar database `CAL`) | no | Add `org_id`. Second database, same rule. | AH:test-clients.mjs:54 |
| `reports` | brand: `act_id` | no | Org through the brand. | AH:schema.sql:137 |
| `settings` | **none** | no | **Split**: `org_setting`, `brand_setting`, `member_setting`, plus real tables for logins, roles and tokens. | AH:schema.sql:117 |
| `slack_chan` | brand: `brand` | no | Org through the brand. | AH:src/slackindex.js:34 |
| `slack_fyi` | brand: `act_id` | no | Org through the brand. | PW:migrations/slackfyi-001.sql:5 |
| `slack_msg` | brand: `brand` | no | Org through the brand. | AH:src/slackindex.js:29 |
| `social_account` | brand: `act_id` | no | Org through the brand. Holds tokens: move to the encrypted credential store. | AH:schema.sql:302 |
| `social_brand` | brand: `act_id` | no | Org through the brand. | AH:schema.sql:289 |
| `social_caption` | brand: `act_id` | no | Org through the brand. | AH:schema.sql:312 |
| `social_follow` | brand: `act_id` | no | Org through the brand. | AH:schema.sql:290 |
| `social_media` | brand: `act_id` | no | Org through the brand. | AH:schema.sql:313 |
| `social_oauth_state` | brand: `act_id` | no | Org through the brand. | AH:schema.sql:316 |
| `social_post` | brand: `act_id` | no | Org through the brand. | AH:schema.sql:294 |
| `social_post_out` | brand: `act_id` | no | Org through the brand. | AH:schema.sql:306 |
| `strat_fact` | **none** | no | **Add `org_id`.** | AH:src/stratmem.js:23 |
| `strat_media` | brand: `act_id` | no | Org through the brand. | AH:src/stratmake.js:73 |
| `strat_report` | brand: `act_id` | no | Org through the brand. | AH:src/stratmake.js:74 |
| `strat_run` | brand: `brand` | no | Org through the brand. | AH:src/stratmem.js:30 |
| `strat_skill` | **none** | no | **Add `org_id`.** | AH:src/stratmem.js:27 |
| `survey_responses` | brand: `act_id` | no | Org through the brand. | AH:src/survey.js:45 |
| `tw_ad_attr` | brand: `act_id` | no | Org through the brand. | PW:test-calls.mjs:12 |
| `tw_daily` | brand: `act_id` | no | Org through the brand. | AH:schema.sql:123 |
| `tw_order_touch` | brand: `act_id` | no | Org through the brand. | AH:src/worker.js:1780 |
| `tw_orders` | brand: `act_id` | no | Org through the brand. | AH:schema.sql:213 |

The three calendar tables (`events`, `changelog`, `people`) are defined in the `marketing-hub` app, which I did not read; the cite shown is the test file that copies their shape.

Also read as a brand list: `brand_accounts` is a view over `brands` (account-health/worker/schema.sql:258-262). It gets the org for free once `brands` has it.

---

## 4. The tenant model

Four words, used the same way everywhere.

- **Org.** The paying customer. Kind is `agency` or `brand`. Holds the name, logo, colour, time zone, week start, plan and feature list. Today's Mobius becomes org number one.
- **Brand.** A business Locus runs ads and reports for. Belongs to exactly one org. An agency org has many. A brand org has one (the model allows more later, for a company with two labels, without new code).
- **Member.** A person inside an org: one role, their own profile, tasks, tools and notice settings. A person is one `user` (their sign-in) and can be a member of more than one org.
- **Client login.** A guest of an agency org, tied to one or more of its brands. Never a member. Agency edition only.

New tables (names are a proposal):

| Table | Holds | Replaces |
|---|---|---|
| `org` | id, kind, name, slug, tz, week_start, currency, plan, status, branding, auto-join domains, features | The constants in A1, A2, D |
| `user` | id, email, Google id, name, photo | Nothing today. The email inside the session |
| `member` | id, org_id, user_id, role, status, tz, Slack user id, short name, colour | `allowedEmails`, `userRoles`, the 13 typed rosters, `checkinPeople`, `newClientTeam`, `agencyPeople` |
| `brand_member` | brand_id, member_id, seat (strategist, buyer, editor, designer, account lead, email, Google, Amazon) | `userBrands` and the three "who runs which brand" sources |
| `grant` | member_id, tool, level (off, view, act), plus four switches | Nothing today |
| `client_login` | id, org_id, user_id or invited email, name, status | `clientUsers` |
| `client_brand` | client_login_id, brand_id, level (act, view) | The `brands` list inside `clientUsers`, and the Lucky "read only" flag |
| `invite` | id, org_id, kind (member or client), email, token hash, role, brands, expiry, used_at | The token inside the `clientUsers` blob |
| `credential` | id, org_id, brand_id or empty, kind, outside id, encrypted secret, scopes, status, connected_by | Server secrets that belong to the tenant, `p_studio_cfg` keys, token keys in `settings` |
| `org_setting`, `brand_setting`, `member_setting` | key and value, scoped | `settings` |
| `job_state` | org_id, job, last run, result | The run markers in `settings` |
| `usage` | org_id, day, meter, amount | The daily cap rows in `settings` |
| `api_key` | org_id, member_id, hash, label, last used | `ADMIN_TOKEN` and `MCP_TOKEN` for tenant use |

One rule holds it together: **every request builds one context** (`org`, `member` or `client`, `role`, `brands` they may touch, `grants`) before any handler runs, and every read takes its brand list from that context. `brandsFor()` in the guard already does this for brands (PW/brandguard.js:44-53). The work is adding the org above it and making it the only door.

**Shared database or one per tenant?** Start shared, with the org on the brand. It is the smallest change and today's data fits. But write every database call through one helper that is handed the context, so a large tenant can be given its own database later without touching handlers. The heavy tables (`ad_daily`, `tw_orders`, `tw_order_touch`, `slack_msg`) are the ones that would move. UNVERIFIED: Cloudflare's current size limit per D1 database; check it before choosing a plan tier that promises years of history.

**The cheaper first sale.** The settings audit noted that one install per customer needs no org column at all. That is true and it is a fair way to land customer number two. But steps 1 to 3 of the move (the org row, real people tables, one context) are needed for that route too, because they are what removes the typed constants. So build those first either way and decide after.

---

## 5. Roles and permissions

Six roles. One role per member. A client is not a member but is shown here because it is a column people will ask about.

- **Owner.** One per org. Billing, deleting the org, handing over.
- **Admin.** Everything except billing and the owner. The "second in command" the settings audit asked for.
- **Media buyer.** Runs the ad accounts on their brands.
- **Creative.** Strategist, designer, editor: makes and reviews the work on their brands.
- **Viewer.** Sees their brands, changes nothing. For a founder's partner, a bookkeeper, an investor.
- **Client** (agency edition only). A guest on its own brands.

Key: **Yes**. **Brands** = yes, on the brands they are assigned. **View** = can look, cannot change. **Ask** = can propose, a person with the right approves. **No**.

### Agency edition

| What | Owner | Admin | Media buyer | Creative | Viewer | Client |
|---|---|---|---|---|---|---|
| Plan, billing, delete the agency | Yes | No | No | No | No | No |
| Agency settings: name, logo, time zone, sending | Yes | Yes | No | No | No | No |
| Connect the agency's tools (Slack, Meta business, Asana) | Yes | Yes | No | No | No | No |
| Invite and remove team, set roles and tools | Yes | Yes, not the owner | No | No | No | No |
| Add, pause, archive a brand | Yes | Yes | No | No | No | No |
| Invite and remove client logins | Yes | Yes | No | No | No | No |
| Send to clients (updates, reports, email) | Yes | Yes | Switch | Switch | No | No |
| Agency money: economics, retainers, team cost | Yes | Switch | No | No | No | No |
| Brand money: P&L, costs, margins | Yes | Yes | Brands | Switch | View | Own |
| Goals and ad rules | Yes | Yes | Brands | View | View | Own |
| Connect a brand's tools (store, ad account, Klaviyo) | Yes | Yes | Brands | No | No | Own |
| Change ads: pause, budget, launch (Meta, Google, TikTok) | Yes | Yes | Brands | Ask | No | Ask |
| Budget change over the big-step line | Yes | Yes | Switch | No | No | No |
| Email and SMS changes | Yes | Yes | Brands | Ask | No | Ask |
| Production board, briefs, Studio, library | Yes | Yes | Brands | Brands | View | Own |
| Approve ideas into briefs | Yes | Yes | No | Switch | No | No |
| Creators: review, links, moves | Yes | Yes | Brands | Brands | View | Own |
| Calendar | Yes | Yes | Brands | Brands | View | Own |
| Products, stock, buying | Yes | Yes | View | View | View | Own |
| Reports and dashboards: read | Yes | Yes | Brands | Brands | Brands | Sent ones |
| Reports: review, edit, send | Yes | Yes | Switch | Switch | No | No |
| Meetings and tasks | Yes | Yes | Yes | Yes | View | Client meeting only |
| Ask Locus: use | Yes | Yes | Brands | Brands | Brands | Own, within allowance |
| Ask Locus: instructions, memory, skills | Yes | Yes | No | No | No | No |
| Change log: read, undo own change | Yes | Yes | Brands | Brands | View | Own, read |
| Shared links: make and revoke | Yes | Yes | Brands | Brands | No | Own |
| Other people's work, scorecard, ratings | Yes | Switch | No | No | No | No |
| My profile, my notices, my time zone | Yes | Yes | Yes | Yes | Yes | Yes |

"Switch" means off by default for that role, and the owner or an admin can turn it on for one person. The four switches are: **send to clients**, **see agency money**, **big budget moves**, **approve ideas**. They are the four things the code gates on a typed name today (settings audit, tab 2).

"Ask" for a client is what exists now: propose and confirm through the same route (`docs/locus-hub/editions.md`). An agency can set each client login to **act** or **view**.

### Brand edition

The same table with three changes.

| Change | Why |
|---|---|
| No Client column | There is no agency and so no guest. |
| "Brands" becomes plain "Yes" | There is one brand. Nobody is assigned. |
| The agency-only rows go away | Add a brand, client logins, send to clients, agency money, report review and send. |

What is left for a brand org: Owner (the founder), Admin, Media buyer, Creative, Viewer. An outside agency or freelancer the brand hires is simply a member with the Media buyer or Creative role and a "Partner" tag on their name. That covers the common case of a brand that has an agency but owns the software.

### How it is enforced

- Server: the client allowlist becomes the model for every role. Each route carries a tool and a level (`view` or `act`). `AH/routes.js` is already a generated list of every route, so the tag can live there and a test can fail the build when a route has no tag. A route with no tag is refused.
- Front end: the menu is drawn from the same grants. Hidden is for tidiness. The server is the wall.
- Size: L. This replaces A5.

---

## 6. Each person's tools

"Tools" are the lines of the menu. A role sets the starting point. An owner or admin can change any line for one person on that person's page under Team.

| Tool | Levels |
|---|---|
| Home (today, month, pace) | Off, View |
| Meta | Off, View, Act |
| Google | Off, View, Act |
| TikTok | Off, View, Act |
| Email and SMS | Off, View, Act |
| Store and customers | Off, View |
| Products and stock | Off, View, Act |
| Production and Studio | Off, View, Act |
| Creators | Off, View, Act |
| Calendar | Off, View, Act |
| Reports | Off, View, Act |
| Sale season | Off, View, Act |
| Meetings | Off, View, Act |
| Tasks and My work | Always on for the person's own |
| Ask Locus | Off, On |
| Settings | By role only, never a switch |

Plus, on the same page: **which brands** (all, or a list), their **seat** on each brand (strategist, buyer, editor, designer, account lead), and the four switches from section 5.

What a person sets for themselves stays as round 10 and round 11 designed it: photo, name, time zone, summary time, quiet hours, what reaches them, their own Slack, Gmail and calendar connects.

Stored in `grant` (member, tool, level). A person with no rows gets their role's defaults, so today's team keeps working the day this ships. Size: M once roles exist.

---

## 7. What the brand edition hides or folds

Same code. The org's kind decides. Nothing is removed from the build.

**Gone**
- The brand picker and every "all brands" view. The app opens on the brand.
- Client list, New client, client logins, the services agreement, retainers.
- Agency economics, team workload across brands, the scorecard across brands.
- The "To send" queue: review, steer, send to client. There is no client to send to.
- "Prepared by {agency}" lines on shared pages.
- The step that asks a client to share its ad account with the agency's business account.

**Folded into one**
- Agency settings and Brand settings become one **Settings**: Company, Team, Goals and ad rules, Integrations, Sending, My settings.
- Internal channel and client channel become one **Slack channel**.
- The daily client update becomes the team's own **morning message**. It posts on its own; no approval step.
- Client meeting and team meeting become **Meetings**.
- Requests (client asks the agency) becomes an inbox for **Partners**, shown only when the brand has a partner member. Hidden otherwise.
- Creators "by brand" becomes Creators.
- The per-client AI allowance becomes the org's plan allowance.

**The same**
- Every brand page: ads, email, store, products, creative, creators, calendar, reports, sale season, Ask Locus, shared links, the change log with undo.
- Roles, tools, tasks, My work, profile and notices.

**One upgrade path:** a brand org that takes on a second brand or starts doing work for others can be switched to kind `agency`. Nothing moves. The hidden layer appears.

Size: M on top of sections 4 and 5, because the front end already hides agency pages from one list (FE/index.html:5386) and the new build already has the two views.

---

## 8. Sign up and first run

### Agency edition (about 15 minutes to a first brand)

1. **Sign in** with Google or an emailed link. Creates the user.
2. **Name the agency.** Name, logo, colour. Time zone and week start are read from the browser and shown to confirm.
3. **Pick the plan.** Card on file. A trial needs no card.
4. **Connect Slack** (optional, can skip). Pick the channels by name: team check-in, buyer calls, new business, outages.
5. **Connect ad access.** Meta: sign in and pick the business account. Google: sign in and pick the manager account. These let Locus see the ad accounts the agency can already reach.
6. **Add the first brand.** Name and website. Then pick, from what step 5 found: its ad accounts. Connect the store (Shopify install link). Paste the Triple Whale key if they have one; skip if not.
7. **Set the brand's goal.** The four inputs from round 8's Goals screen. One sentence shows the worked-out cost per sale.
8. **Invite the team.** Email, role, brands. Each invite is a link.
9. **First sync runs.** The page says what is loading and what is ready. Ads first (minutes), then history.
10. **Invite the client** (optional): email, brand, act or view. They get a link.

Steps 4, 5, 8 and 10 can be skipped and are kept as a "finish setting up" list on Today.

### Brand edition (about 8 minutes)

Two doors.

- **From the Shopify App Store:** install the app. Locus reads the store's name, zone and currency, creates the org and the brand, and makes the installer the owner. Skips steps 1, 2 and half of 4 below.
- **From the website:** the steps below.

1. **Sign in.** Google or emailed link.
2. **Name the brand.** Name, website, logo. Zone and currency confirmed.
3. **Pick the plan.**
4. **Connect the store.** Shopify install.
5. **Connect ads.** Meta: sign in and pick the ad account directly. Google and TikTok the same. No business account sharing.
6. **Set the goal.** Same four inputs.
7. **Connect Slack and email tools** (optional): one channel; Klaviyo key.
8. **Invite people** (optional): teammates, or the brand's agency or freelancer as a Partner.
9. **First sync runs.**

### What both need that does not exist yet

- A public sign-up page and an org-creation route. Size: M.
- Plans and billing for Locus itself. Stripe is already used, but for the agency's retainers (AH, 7 reads of `STRIPE_SECRET_KEY`); Locus's own billing is a separate account and a separate webhook. Size: M to L.
- An emailed sign-in link that does not depend on one person's Gmail (C5). Size: M.
- Empty states: every page must read sensibly with no Triple Whale, no Slack, no Asana. The settings audit and the mock feedback both say Triple Whale must not be a hard need. Size: L, and it is its own audit (`round3/tw-dependency.md`).

---

## 9. Connecting each tool, per tenant

"Locus's app" means Locus registers one app with the platform and every tenant signs in through it. "Their key" means the tenant pastes a key. Level is where the connection is stored.

| Tool | Today | For tenants | Level | Size |
|---|---|---|---|---|
| Google sign-in | One client id for everyone | Same. It is Locus's. | Platform | None |
| Meta ads | One system token for every ad account; clients share their account with the agency's business | Locus's Meta app with a sign-in. Agency: connect once, pick a business, then pick ad accounts per brand. Brand: connect and pick the ad account. Needs Meta's review for the ad permissions. Stopgap: the tenant pastes its own system user token. | Org, then ad account per brand | L (stopgap M) |
| Triple Whale | One key | Their key, per brand. Must be optional. | Brand | M |
| Shopify | Public app, a token per shop already | Add the org to the install. Unknown shop starts sign up. | Brand | M |
| Google Ads | Through the agency's manager account, Locus's developer token | Keep the developer token as Locus's. Tenant signs in with Google; store which manager or account to act through per org. | Org, then account per brand | L |
| GA4 and Search Console | Matched through the agency's Google | Same Google sign-in as above, more scopes | Brand | M |
| TikTok ads | Locus's app, tokens in `settings` | Same app. Tokens to the credential store, per brand. | Brand | M |
| Klaviyo | Key per brand in `settings` | Same. Move to the credential store. | Brand | S |
| Slack | One workspace | Installable app. Token per org by workspace id. "Post as me" per member. | Org and member | L |
| Asana | One personal token; workspace found by the word "mobius" | Optional. Their sign-in or token, per org. Locus's own Tasks work without it. | Org | M |
| Gmail, Drive, Calendar | A service account acting as the owner | Per member Google connect, only for people who want to send from their own address or show their calendar. System mail does not use it. Sending scope needs Google's review. | Member | L |
| System email | Owner's Gmail | Locus's sending domain, org's name and reply-to | Platform | M |
| Stripe for retainers | One account | Agency edition only. Their Stripe, connected per org. | Org | M |
| Anthropic, OpenAI, Gemini | Locus's keys, plus an OpenAI key in a table | Locus's keys, metered per org against the plan. Optional "use our own key". | Platform, org | M |
| Frame, Canva, Atria, Discord, Higgsfield, Clarity, Fireflies, Calendly, survey tools | A mix of server secrets and `settings` rows | One card each on Integrations. Key or sign-in into the credential store. | Org or brand | S each |
| Supply, Ledger | Bound into the worker | Not sold. Off for every org but today's. | Feature flag | S |

Rules for all of them:
1. A tenant's secret is stored encrypted and is never sent back to a browser or shown to the assistant.
2. Every card shows who connected it, when, and "last worked at". A broken connection tells the owner, not Cole.
3. A page that needs a tool says "Connect X to see this", with the button. It never shows a blank or another tenant's default.
4. Disconnect removes the secret and stops the jobs that used it.

UNVERIFIED for this table: which outside reviews Locus's Meta, Google and Slack apps have already passed. Cole's notes mention a Meta app that is Live, a Google sign-in review, and the Shopify app waiting on a reviewer. Each review is weeks of calendar time, not build time. Start them first.

---

## 10. The move from today's data, with no downtime

The pattern for every step: **add, fill, read both, switch, clean up.** Nothing is renamed or dropped until the last step. Today's agency never notices.

| Step | What | Why it is safe | Size |
|---|---|---|---|
| 0 | Make the repo private. Move client seeds out. | No code. | S |
| 1 | Create `org` with one row for today's agency. Add `org_id` to `brands`, to the 14 unscoped tables and to the calendar tables, with a default of that one org. | Adding a column with a fixed default does not rewrite or lock anything. Old code never mentions the column and keeps working. | S |
| 2 | Create `user`, `member`, `brand_member`, `client_login`, `client_brand`, `invite`, `grant`. Fill them from the four `settings` blobs and the typed rosters. For one release, write to both the blob and the tables. | Reads still use the blobs. A check route compares the two and reports any difference. | M |
| 3 | One request context. Sign-in reads `member`. Session v2 carries user and org; old tokens are still accepted until they run out (30 days) and map to org one. Replace the owner and domain constants with the context. Switch reads to the tables behind a flag, one worker at a time, the sign-in worker first. | The flag can be turned back. Both token kinds work during the overlap. | M to L |
| 4 | Scoped settings and the credential store. `getSetting` takes the context and reads new, then old. Copy values across. Move tokens and encrypt them. | Read-new-then-old means no value is ever missing. | L |
| 5 | Scope every read. All brand lists come from the context. Create a second org holding only the demo brand that already exists. Add a test that calls every route in the generated route list as org two and fails if any answer holds org one's data. | The second org is the proof, and it stays as a permanent test. Paying tenants are not let in before this passes. | L |
| 6 | Roles and grants on every route. Tag each route with a tool and a level; untagged routes are refused. Today's team gets role defaults that match what they can do now. | Everyone keeps their access the day it ships. | L |
| 7 | Per-org tools: Slack install, Meta sign-in, Google sign-in, system email. Scheduled jobs fan out per org through a queue, each org on its own hour and zone. | Org one keeps using the server secrets until its own connections are made, then the secrets are removed. | L |
| 8 | Sign up, plans, billing, the brand-edition menu, empty states. | New surface only. | L |
| 9 | Clean up. Stop writing the blobs. Remove the typed constants, the shared password and the master-key path on tenant routes. Delete the old `settings` keys after a month of no reads. | Done last, after a logged month showing nothing reads them. | M |

Order of deploys inside each step: the account-health worker first, because the profit worker asks it who a session belongs to (profit/worker/wrangler.toml, the `AUTH` binding). Then profit. Then the front end.

Rough total: steps 1 to 6 are about 4 weeks of focused build and make Locus safe for a second tenant. Steps 7 and 8 are about 3 to 4 more and make it something a stranger can sign up for. The outside app reviews run alongside. These are my estimates from the file sizes (the main worker is 10,878 lines), not from a plan.

What should not be attempted in the same stretch: the settings screens from round 11 beyond the ones this needs (Agency, Team, Integrations), other currencies, and making Supply or the Ledger tenant-safe.

---

## 11. Build order, shortest list

1. Repo private, client data out (F1). S.
2. `org` row and `org_id` defaults (step 1). S.
3. People tables and the fill (step 2, fixes A6). M.
4. One context, sign-in from `member`, session v2 (step 3, fixes A1, A2, A3). M to L.
5. Credential store and scoped settings (step 4, fixes B2, B8). L.
6. Second org and the isolation test (step 5, fixes B1, B4, B9). L.
7. Roles, grants and the Team screen (step 6, fixes A5). L.
8. Start the Meta, Google and Slack app reviews now; build the connects when they clear (step 7, fixes C1, C2, C7). L.
9. Sign up, billing, brand-edition menu (step 8, fixes E1). L.

---

## 12. Not verified

- **That the repo is public.** Taken from the task. I saw only the remote address. Git history was not searched for old secrets.
- **Live data.** Nothing was read from the running app or the database. Table and column lists are from code, not from the live schema. A table that exists live but is created nowhere in these two folders would be missing.
- **The table script** matches `CREATE TABLE` and `ALTER TABLE ADD` by pattern. The 124 count and the brand column guess (`act_id`, `brand_id`, `brand`, `act`, `shop`, `slug`) are as good as that pattern. A few "brand" columns hold a brand name, not an id; I did not check each.
- **Whether the two `brandguard.js` copies are identical today.** I read the profit copy only.
- **File routes.** Which routes that serve stored files check the caller's brand was not traced (B7).
- **The assistant's query narrowing** for a brand-limited teammate (B9).
- **The Shopify install handler's behaviour** with an unknown shop (C6).
- **Lines taken from round 11 and not re-read:** AH/metaaccess.js:74, AH/connect.js:27, AH/standing.js:33, AH/checkin.js:51, AH/trybe.js:741-780, and every count that page gives.
- **Counts in section D** are text-search hits with `profit/v5`, `node_modules` and `vendor` left out. They include comments.
- **Outside limits and reviews:** Cloudflare's database size limit, and what Meta, Google and Slack need to approve an app that many businesses sign in to. Check each at the source before promising dates.
- **Other apps in the repo** (`ledger`, `supply`, `marketing-hub`, `slack-router`, `hq`, `onboard`) were not read. Each has its own sign-in and its own single-agency assumptions.
- **`profit/v5`:** only `README.md` and `STATUS.md` were opened. Whether its screens already read roles or an org was not checked.
- **Time estimates** are mine and rough.
