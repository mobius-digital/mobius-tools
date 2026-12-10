# Round 16: integrations audit (every outside service)

Written 2026-11-25 from a read-only copy of main. Nothing was edited, deployed or called live.
"AH" means `account-health/worker/src`. "PW" means `profit/worker/src`. Counts were made with grep on those two
folders plus `ask/`, leaving out the two generated files (`routes.js`, `knowledge.js`).
VERIFIED means I read the code or counted it. ASSUMED means I inferred it and say why.

## The short version

- Locus talks to about 30 outside services. There is no connector layer. Each service is called from wherever
  the feature that needed it was written.
- The same API is wrapped many times: Meta 7 ways, Anthropic at 32 places with no shared client, Slack about
  10 ways, Shopify 4 ways.
- Keys live in 6 different places. The three biggest (Meta, Triple Whale, Slack) are one global secret each,
  shared by every brand. Nothing stored in the database is encrypted.
- Only Meta's hourly sync has a real "stop when told to stop" rule, and only one of the 7 Meta wrappers obeys it.
  3 files in the whole codebase set a time limit on an outside call.
- Sales numbers are Triple Whale's. 30 files read the Triple Whale tables directly. Shopify today stores no
  orders at all, only a monthly cohort table. Moving sales onto Shopify is a build, not a switch.
- Two pieces are good enough to copy as the pattern: the Shopify token door (`PW/shoptoken.js`) and the
  Klaviyo client (`AH/klaviyo.js`). The `connections` table is the right idea, half finished.

---

## 1. What is there, measured

### 1.1 Size

| Fact | Number | How checked |
|---|---|---|
| Outside call sites in the two workers | about 364 (185 plain `fetch(`, 67 `xfetch(`, 112 `F(`) | grep count, VERIFIED |
| Code in AH | about 100 module files, plus `worker.js` at 10,984 lines | `ls`, `wc -l`, VERIFIED |
| Different outside-service secret and id names read from the worker environment (AH) | 44 | grep `env.X`, VERIFIED |
| Secret names read by the profit worker | 5 (Shopify key and secret, admin token, session secret, one OpenAI) | VERIFIED |
| Files that put a time limit on an outside call | 3 (`AH/pulse.js`, `AH/stratmake.js`, `PW/inspo.js`) | grep AbortSignal, VERIFIED |
| "Ignore the error" catches (`catch(() => {})`, `=> null`, `=> ({})`, `=> []`) | 2,142 | grep, VERIFIED |
| Stored tokens that are encrypted in the database | 0 (no encrypt or decrypt call exists) | grep, VERIFIED |
| Tables that log each sync or outside call | 0. There is `last_error` on two tables and one "last run" setting | grep, VERIFIED |
| Doors that outside services call into | 5 webhooks (Slack events, Calendly, Stripe, Fireflies, Shopify with 5 topics) and 6 sign-in callbacks (Shopify, TikTok ads, TikTok social, Google social, Frame, the ad library) | grep on route paths, VERIFIED |

### 1.2 Every service, one row each

"Scope" is who the key belongs to today. Global = one secret for the whole install. Org = one sign-in by the
owner, kept in the database, used for all brands. Brand = one per brand.

| Service | Where the code lives | Key scope and where it is kept | How data moves | Limit and error handling | Ways the API is wrapped |
|---|---|---|---|---|---|
| Meta ads (read) | `AH/worker.js:320-380` (`meta`, `metaAll`), sync at 707-1125 | Global: `META_TOKEN`, a system user on the agency's Meta business. 39 uses in 11 files | Hourly cron, oldest brand first; ad level nightly | Good: codes 1, 2, 4, 17, 32, 613 park all Meta work for 1 hour (`metaBackoffUntil`) | 7 in total, see 2.1 |
| Meta ads (write) | `AH/metawrite.js` 1,362 lines (frozen until Dec 1) | Same global token | On a tap or a rule | Own error text, no back-off check | part of the 7 |
| Meta pages and Instagram | `AH/social.js`, `AH/socialpost.js` | Global token to list pages; page tokens per brand in `social_account.token_json` | On open, on post | None | part of the 7 |
| Triple Whale | `AH/worker.js:1575` (journeys), `:1833` (summary), `AH/stratdata.js:17` (SQL) | Global: `TW_API_KEY`, 15 uses. The brand only names its shop (`tw_shop`) | Hourly: 1 summary call per brand (10 days). Nightly: attribution pages, capped at 40. Backfill 400 days, one 14-day slice a night | Throws on a bad answer. No back-off, no retry | 3 endpoints, 3 wrappers |
| Shopify | `PW/shopifyapp.js` 238, `PW/shoptoken.js` 152, `PW/worker.js:228-310` and `1040-1135`, `AH/shopifywrite.js` 192 | Brand: one `p_shopify` row per store, expiring token plus refresh token. App key and secret are global, on the profit worker only | Read live when a page opens. One stored thing: monthly cohorts (`p_cohorts`). No order rows kept | Query cost handled by page size 50. No 429 retry on reads. Token refresh is careful | 4 GraphQL wrappers; API version `2026-07` typed in 4 places |
| Google Ads, GA4, Search Console | `AH/google.js` 558, `AH/googlewrite.js` | Global: one service account (`GOOGLE_SA_KEY`) that acts as the owner across his own Workspace. Ads go through one manager account id set in `wrangler.toml` | Read live, cached an hour | Error text mapped to fix steps. No retry | 1 client (`gfetch`), good |
| Google Drive, Docs, Gmail | `AH/asana-brand.js:158-185` (token maker), `AH/mail.js`, `AH/newclient.js` | Same service account, acting as a named person. 26 call sites of the token maker | On demand | None | Token maker is shared, callers are not |
| TikTok ads | `AH/tiktok.js`, `AH/tiktokwrite.js` | Org: one sign-in, kept in `settings` key `tiktok_tokens`. App id and secret global | Read live, cached an hour | Throws on error code | 1 client (`tt`) |
| TikTok and YouTube posting | `AH/socialpost.js` 1,080 | Brand: `social_account.token_json` | On schedule | Per-account error column | own code |
| Amazon | No client. Read through Triple Whale's SQL door (`AH/worker.js:3440-3456`) | Rides on the Triple Whale key | With the daily report | Returns nothing on failure | none |
| Klaviyo | `AH/klaviyo.js` 450, `AH/klaviyowrite.js` 540 | Brand: private key in `p_br_doc` (key `klaviyo`), plain text | Read live with a kept copy | Best in the codebase: reads `Retry-After`, waits up to 6 seconds, 2 retries, keeps the last good copy | 1 client |
| Attentive | No client. Seen only through Triple Whale attribution | none | none | none | none |
| Slack | `AH/worker.js:6067-6220`, plus `ideas.js`, `newclient.js`, `mcp.js`, `slackindex.js`, `standing.js`, `asana-brand.js`, `extwrite.js` | Global: bot token (35 uses), the owner's personal user token (30 uses), signing secret | Events webhook in, posts out | Joins the channel itself on "not in channel". No rate handling | about 10 wrappers in 8 files |
| Asana | `AH/asana-brand.js` 1,709, `AH/calendar.js`, `AH/studio-ai.js` | Global: the owner's personal token (20 uses) | Hourly task sync, webhooks | None seen | 1 main client plus 3 direct calls |
| Frame.io | `AH/frame.js` 361, `AH/framesync.js` | Org: client id, secret and tokens in `p_studio_cfg` | On demand; moves retried hourly | Good: a 429 waits 7 then 14 seconds, then an hourly retry, stops after 6 tries | 1 client |
| Fireflies | `AH/meetings.js` 587 | Global: `FIREFLIES_API_KEY` | Webhook, plus an hourly poll as a safety net | Signature checked only if a secret is set | 1 client |
| Calendly | `AH/calendly.js` | Global: the owner's personal token. Webhook address typed into code | Webhook | Signature checked | 1 client |
| Anthropic | 30 call sites in 26 AH files, 2 in `ask/engine.js` | Global: `ANTHROPIC_API_KEY`, 54 uses | On demand and in crons | 2 of the 32 sites retry (`stratmake.js:153`, `boardauto.js:476`) | 32 direct calls, 7 different model names typed in |
| OpenAI images | `AH/stratmake.js`, `PW/studio.js` | Mixed: `p_studio_cfg.openai_key` in the database AND an `OPENAI_API_KEY` secret | On demand | 429 and 5xx retried twice | 2 |
| Gemini (reads and makes video) | `AH/ideas.js`, `AH/studio-video.js` | Global: `GEMINI_API_KEY` | On demand | `ideas.js:584` retries on 429 and 5xx | 2 |
| Discord | `PW/discord.js` 400, and the creator module in AH (20 plain fetches) | Org: one bot token in `p_br_doc` under a made-up brand id `agency`; sign-in secret in `settings` | Daily sync | `PW/discord.js:49` waits on 429; the AH copy does not | 2 |
| Stripe | `AH/newclient.js` | Global: the agency's own Stripe | Webhook | Signature checked | 1 |
| Creator platform (its brand API) | the creator module in AH, 1,606 lines | Brand: key in `p_br_doc` | Daily | A 429 gives up until the next run | 1 |
| Ad library | `AH/atria.js` 368 | Org: tokens in `p_studio_cfg` | On demand | Refresh handled | 1 |
| Clarity, Fairing, KnoCommerce | `AH/clarity.js`, `AH/survey.js` | Brand: tokens in `p_br_doc` | Clarity at most every 8 hours (10 reads a day allowed), surveys every 6 hours | Good: own daily counter for Clarity, plain message on 429 | 1 each |
| Video downloader, YouTube data, Cloudflare Stream, Canva, Air | `AH/ideas.js`, `AH/social.js`, `AH/prodwork.js`, `PW/studio.js`, `AH/assets.js` | Global secrets, except Canva (org tokens in `p_studio_cfg`) | On demand | Mostly none | 1 each |
| One brand's own creator app (Supabase) | `AH/ideas.js` and a module named after that brand | Global secrets named after that brand | On demand | None | 1 |

### 1.3 The six places a key can live (VERIFIED)

1. Worker secrets (global). 44 names on AH. Includes all the big ones.
2. `settings` table, as JSON text: TikTok tokens, Discord sign-in secret, Stripe webhook secret, Calendly hook key.
3. `p_studio_cfg` table: OpenAI key, plus Canva, Frame and ad library client secrets and tokens.
4. `p_br_doc` table (a general "brand document" store): Klaviyo, Clarity, survey and creator platform keys, and
   the Discord bot token under the made-up brand id `agency`.
5. `p_shopify` table: Shopify access and refresh tokens.
6. `social_account.token_json`: page and channel tokens for posting.

The `connections` table (`AH/schema.sql:245`) holds only ids and status, on purpose. Its own comment says "NEVER a
secret here: the Strategist can read this table". About 9 kinds are in use (meta, triple_whale, google_ads, ga4,
gsc, tiktok, asana, drive, frame).

### 1.4 How syncs run (VERIFIED from `AH/worker.js:7446-7495` and both `wrangler.toml` files)

- 3 cron triggers on AH (nightly, hourly, every 5 minutes). The profit worker has no cron.
- The hourly pass walks Meta ad accounts oldest first and pulls Triple Whale's daily numbers for the same brand
  in the same step, until a self-kept call budget runs out (`SUBREQUEST_LIMIT = 10000`). Brands not reached wait
  for the next hour.
- There is one queue. It is used only for the ideas pipeline, with `max_retries = 0`. No sync job uses a queue.
  A sync that fails half way has no record of where it stopped, except the Triple Whale backfill, which keeps a
  date cursor in `settings`.
- Shopify cohorts sync when someone presses the button or opens the page (`PW/worker.js:2655`), not on a clock.

### 1.5 Wired to one agency (VERIFIED counts)

| What | Hits |
|---|---|
| The owner's email address typed into code | 47 hits in 32 files |
| The agency's own domain | 145 hits in 62 files |
| The two worker addresses (`...workers.dev`) | 44 hits in 34 files |
| The agency's Meta business id | 7 hits in 5 files |
| The agency's Google Ads manager account id | `wrangler.toml` and 2 code files |
| The agency's Google Cloud project name | 4 hits in 2 files |
| Slack channel or user ids typed into code | 6 |
| Secrets named after one brand | 5 names |
| The agency's name as the Shopify app name in error text shown to store owners | `PW/worker.js:293-295`, `AH/shopifywrite.js:25` |

---

## 2. What is wrong, and what it costs

### 2.1 Seven Meta clients, one of them safe. Severity: HIGH (safety, money)

VERIFIED. The Graph API is wrapped in: `AH/worker.js:349` (`meta`, `metaAll`), `AH/metawrite.js:79-110` (`gget`,
`gall`, `gpost`), `AH/metaaccess.js:13`, `AH/socialpost.js:108`, `AH/asana-brand.js:778` (`graphAll`) plus 3 direct
calls at 941-984, `AH/buyerai.js:334`, `AH/social.js:181-200`, and `AH/smoke.js:190`.

- Only the first one records a rate limit, and only the hourly and nightly sync check it before calling
  (`worker.js:1065, 7473, 8044`). A page that opens a live Meta read, or a write, keeps calling while Meta has
  said stop. Meta's quota is per app, so in a product one busy customer would slow every customer.
- 8 files put the token in the web address (`access_token=` in the query string). Addresses end up in logs and
  error messages. `smoke.js` is the only place that sends it as a header.
- The version `v23.0` is typed in 7 places. A comment at `worker.js:4362` already notes a call that breaks in v26.
  A version bump is a 7 file change with no test that covers all of them.

### 2.2 One key for everyone on the services that matter most. Severity: HIGH (multi-customer blocker)

VERIFIED. Meta, Triple Whale and Slack are each a single worker secret. The brand only supplies an id.
There is no column, table or code path for "this org's Meta sign-in". A second agency cannot connect its own Meta
without code changes in every file that reads `env.META_TOKEN` (11 files). Google is the same shape: one service
account that acts as the owner inside his own Workspace, so it cannot read a stranger's GA4 at all.
The earlier audit listed these as "yours". The new fact here is how many call sites must change:
Meta 39, Slack bot 35, Slack user 30, Google service account 26, Asana 20, Triple Whale 15.

### 2.3 Stored keys are plain text, in general-purpose tables. Severity: HIGH (safety)

VERIFIED: no encrypt or decrypt call exists in either worker. Shopify refresh tokens, Klaviyo private keys, page
tokens, the Discord bot token, the OpenAI key and OAuth client secrets sit as readable text in the database.
Three of the tables (`settings`, `p_br_doc`, `p_studio_cfg`) are general stores that many features read.
The AI assistant has a SQL door (`AH/stratdata.js`). The `connections` comment shows the team already knew the
assistant must not see secrets, but the secrets were left in tables next door.
ASSUMED: I did not test whether the SQL gate blocks those tables (there is a `test-sqlgate.mjs`; I did not run it).

### 2.4 Sales depend on Triple Whale in 30 files. Severity: HIGH (cost, sale-ability)

VERIFIED. 30 files query `tw_daily`, `tw_orders`, `tw_ad_attr` or `tw_order_touch` directly (28 statements each
in `PW/hub.js` and `AH/worker.js`). The brand's store is even identified by `tw_shop` (110 mentions). The Shopify
install matches itself to a brand through the Triple Whale shop name (`PW/schema.sql:70-72`).
A customer with no Triple Whale gets an empty Home, Month, Pace, Customers and every ROAS figure.
The Triple Whale client is also the most fragile one: the answer's shape "has varied across versions" and is
parsed by guessing (`worker.js:1840-1860`); a request sends both `shopDomain` and `shop`, and both date spellings,
because it was found by trial (`worker.js:1578-1583`); a one-day shift is measured and corrected at run time
(`worker.js:1815-1830`).

### 2.5 No time limits, few retries, errors swallowed. Severity: HIGH (speed, clarity)

VERIFIED. 3 files set a time limit on an outside call. A slow answer from any service holds the request, and in a
cron it holds the whole tick. Of about 30 services, 6 handle "slow down" properly (Meta sync, Klaviyo, Frame,
Clarity, Discord in one of its two clients, OpenAI images). 2,142 catches return nothing. When a number is
missing on a page there is no log row saying which outside call failed, so finding out means reading code.

### 2.6 Thirty-two direct Anthropic calls. Severity: MEDIUM (money, clarity)

VERIFIED. 30 sites in 26 AH files and 2 in `ask/engine.js` each build their own request. 7 different model
names are typed in. Cost tracking, caching, retry and model choice cannot be changed in one place. The AI audit
(round 13) covers cost. The integration fact is that there is no client to put a meter on.

### 2.7 Two fetch habits, so the call budget undercounts. Severity: MEDIUM (safety)

VERIFIED. `xfetch` (`AH/worker.js:257`) only counts calls against the budget. It adds no time limit and no retry.
20 modules instead keep their own `let F = fetch` that the worker swaps for `xfetch` at start
(`worker.js:258-279`); a module left off that list is not counted. The creator module has 20 plain `fetch(` calls,
`AH/studio-video.js` 8, `AH/prodwork.js` 4: none counted. The profit worker has no budget at all.

### 2.8 Shopify is split across two workers. Severity: MEDIUM (clarity, risk)

VERIFIED. AH imports the token code by reaching into the other worker's folder
(`AH/shopifywrite.js:19` imports `../../../profit/worker/src/shoptoken.js`). Because AH does not hold the app
secret, it signs in as the owner and asks the profit worker to refresh (`shopifywrite.js:29-36`, using
`OWNER_EMAIL`). 4 GraphQL wrappers exist. The API version is typed 4 times and must match a fifth file by hand
(`shopify.app.toml`).
ASSUMED risk, not tested: Shopify refresh tokens are single use, and two workers can refresh the same store at the
same moment. I saw no lock. If both spend the same refresh token, one gets a final 401 and the store owner has to
reopen the app.

### 2.9 Webhooks: one is open when a secret is missing. Severity: MEDIUM (safety)

VERIFIED. `AH/meetings.js:280` returns "signature ok" when `FIREFLIES_WEBHOOK_SECRET` is not set. The code comment
accepts this for one account. In a product it must fail closed. The Calendly webhook address is a constant
(`calendly.js:17`), so it can only ever serve one org. Slack, Stripe, Shopify and Calendly do check signatures.

### 2.10 Org-level sign-ins are stored as if there were one org. Severity: MEDIUM (multi-customer)

VERIFIED. TikTok, Frame, the ad library, Canva and Discord each keep exactly one token set under a fixed key
(`tiktok_tokens`, `frame_tokens`, `atria_tokens`, `canva_tokens`, brand id `agency`). A second org signing in would
overwrite the first. The sign-in `state` is also one fixed row per service (`tiktok_state`, `frame_state`), so two
people connecting in the same minute would break each other.

### 2.11 No sync record. Severity: MEDIUM (clarity)

VERIFIED. There is no table of "what ran, for which brand, when, how many rows, what failed". Health is pieced
together from the newest date on each data table (`AH/integrations.js:118-124`). An auditor, human or AI, cannot
answer "did last night's attribution pull finish for every brand" without reading settings keys.

### 2.12 Smaller things. Severity: LOW

- The OpenAI key lives in two places (database and secret) depending on the feature.
- Amazon and Attentive have no connection of their own. They exist only as a side effect of Triple Whale.
- The integrations status page (`AH/integrations.js`, 357 lines) builds its fix-it steps with the agency's ids
  and the owner's email typed into the text.
- `AH/integrations.js:59` finds one brand by matching a typed brand name.

---

## 3. What is good and must be kept

1. **The Shopify token door, `PW/shoptoken.js` (152 lines).** One function, `shopToken(env, shop)`, is the only
   way anyone gets a token. It refreshes early, migrates old tokens, treats 401 as final and 5xx as retryable,
   and has tests. This is the model for every connector.
2. **The Klaviyo client, `AH/klaviyo.js:21-40`.** One function for every call, reads `Retry-After`, bounded wait,
   plain-English errors, key checked with one real call before it is saved.
3. **Meta's back-off rule, `AH/worker.js:320-347`.** The reasoning in the comment is right (the quota is shared,
   so stop everything). Keep the rule, move it into the one Meta client so every caller obeys it.
4. **The `connections` table and `connGet` / `connSet` (`AH/brands.js:261-280`).** One row per brand per outside
   account, unique per kind, with status, last sync and last error. Keep the shape, add an org id and a pointer
   to a secrets row.
5. **"Check before save, never show again."** Klaviyo, Clarity, Fairing, Discord and Frame all test a pasted key
   with a real call and never send it back to the browser (`pubAccount`, `socialpost.js:106`).
6. **Fix-it steps per connection** (`AH/integrations.js`): what to click, what to copy, what to name it. Keep the
   idea as data per connector. Remove the agency's ids from the text.
7. **Write actions with a change log and undo** (`AH/extwrite.js` `recordWrite`, `registerUndo`; used by the
   Meta, Google, TikTok, Shopify, Klaviyo and Slack write modules). This is already "one tap for any change" on
   the write side, and already one pattern across 6 services. `AH/allwrite.js:21-58` also has a probe per service
   that says what the token may change today and how to fix what it may not.
8. **Webhook signature checks** for Slack, Stripe, Shopify and Calendly, done on the raw body.
9. **The Shopify app compliance work**: session tokens, managed install, the 3 required privacy webhooks, optional
   write scopes asked only when wanted, a page size that respects the 1,000 point query limit.
10. **Hard-won API facts written next to the code**: Clarity's 10 reads a day, Frame's 10 moves a minute and
    "never delete a project", Triple Whale's field quirks, ShopifyQL returning errors inside a good answer.
    These comments are worth more than the code around them. Carry them into each new connector's notes.
11. **Tests with a fake fetch**: 54 test files on AH and 8 on PW. The habit of passing fetch in is what makes
    them possible. Keep the habit, make it one way.

---

## 4. What a single connector pattern would look like

One folder per service, the same five files in each, and nothing else in the app may call that service.

```
connectors/
  _core/http.js        the only place fetch is called: time limit, retry on 429 and 5xx with
                       Retry-After, per-connector back-off, call counting, one log row per call
  _core/vault.js       getCredential(orgId, brandId, kind) and saveCredential(...); encrypted at rest
                       with a key held as a worker secret; refresh handled here, with a lock
  _core/registry.js    the list of connectors and what each can do
  meta/
    manifest.js        name, auth type (oauth | api_key | app_install), level (org or brand),
                       scopes, API version (typed ONCE), limits, fix-it steps as data
    client.js          call(cred, path, params): the one wrapper. Token in a header, never the URL
    read.js            sync jobs: each takes (brand, window), returns rows in Locus's own shape
    write.js           actions: each has dry run, apply, undo, and a plain "what changed" line
    webhooks.js        verify signature (fail closed), turn the event into a Locus event
  shopify/ google_ads/ tiktok/ klaviyo/ slack/ triple_whale/ ...
```

Rules that make it auditable:

1. **Three tables, no more.** `connections` (org, brand, kind, outside id, status, last ok, last error),
   `credentials` (connection, encrypted blob, expiry, refresh expiry), `sync_runs` (connection, job, window,
   started, ended, rows, calls, error). Nothing secret in `settings` or any document table.
2. **Every key belongs to an org or a brand.** The only global secrets are the product's own app ids (the Meta
   app, the Shopify app, the Google sign-in client) and the AI keys.
3. **Syncs run from a queue**, one message per (brand, job, window), with retries and a dead-letter list.
   The cron only puts messages on the queue. A failed brand never blocks the next one.
4. **Connectors return Locus shapes, not vendor shapes.** `sales_daily`, `orders`, `ad_daily`, `ad_structure`,
   `email_daily`. The rest of the app never learns which vendor filled a table. A `source` column says who did.
5. **Slack is one more connector**, not the floor the app stands on. Notifications go to an in-app inbox first;
   the Slack connector is one optional delivery channel per org, with that org's own Slack install.
6. **One AI client** in the same style: model picked by a named tier, cost logged per call.
7. **A lint rule**: `fetch(` is allowed only in `_core/http.js`. One grep proves it.

Size guess (ASSUMED from the line counts above): the 7 Meta wrappers, 4 Shopify wrappers, 10 Slack wrappers and
32 Anthropic sites collapse to 4 client files of 100 to 200 lines each.

---

## 5. What moving sales off Triple Whale onto Shopify needs

What Triple Whale supplies today (VERIFIED from the queries): daily store totals (`netSales`, `totalSales`,
`totalOrders`, `newCustomerSales`, product, shipping, gateway and tax costs, `grossProfit`, blended ad spend),
one row per order with customer id and source (`tw_orders`), revenue per ad per day per attribution model
(`tw_ad_attr`), order to ad touches (`tw_order_touch`), other platforms' spend (Google, TikTok), Klaviyo sales,
and Amazon orders.

What Shopify supplies today: nothing stored except monthly cohorts. No order webhooks are subscribed
(VERIFIED: `shopify.app.toml` has only uninstall, scopes update and the 3 privacy topics; no `orders/` topic and
no bulk operation appears anywhere in the code).

The work, in order:

1. **Neutral tables first.** Create `sales_daily` and `orders` with a `source` column and read them through one
   data-access module. Fill them from Triple Whale at first. This is the step that removes the lock-in, and it
   changes no numbers. In the new engine it is simply how it starts.
2. **Shopify order intake.** Add `orders/create`, `orders/updated`, `orders/cancelled` and `refunds/create`
   webhooks (the app already has `read_orders`, `read_returns`, `read_customers`), a bulk backfill for history,
   and a nightly check against ShopifyQL totals so a missed webhook is caught.
   Needs Shopify's "protected customer data" approval for customer fields. The app was refused once on exactly
   this (`PW/shopifyapp.js:2-4`). NOT VERIFIED whether that approval is now granted.
3. **Store totals from Shopify.** Net sales, orders, new versus returning (first paid order per customer),
   refunds, discounts, shipping and tax all come from orders. Product cost comes from the inventory item cost
   (`read_inventory` is already granted). Payment fees are not in the order; use a per-brand rate setting.
   Keep the existing "paying orders only" rule (drop $0 and sample-code orders).
4. **Brand identity off `tw_shop`.** The store domain becomes the brand's own `shopify` connection, and the
   install matches on that.
5. **Ad spend direct.** Meta spend is already direct. Google Ads and TikTok clients exist but read live; they
   need a stored daily sync so blended spend no longer comes from Triple Whale metrics (`ga_adCost`,
   `tiktok_spend`).
6. **Attribution, the hard part.** Shopify gives last-click facts per order (UTM tags, landing page, referrer,
   customer journey). That is enough for channel level and, where ads carry an ad id in the UTM, ad level last
   click. It is NOT a replacement for Triple Whale's pixel: no view or multi-touch models, and it will count
   fewer orders per ad. Plan: phase A, Shopify last click per ad from UTMs, shown beside the platform's own
   number. Phase B, the product's own pixel (the owner's "own tracking later"), which needs new Shopify scopes
   (`write_pixels`, `read_customer_events`) that a code comment says not to add until there is a pixel to show.
   Until phase B, a brand that has Triple Whale keeps it as an optional connector feeding the same tables.
7. **Email and Amazon.** Klaviyo sales come from the Klaviyo connector that already exists. Amazon needs its own
   connector, or stays "orders that reach Shopify through a sync app", which Shopify orders also mark.
8. **Run both for 30 days** per brand and show the gap per day before switching the default `source`. The switch
   is one setting per brand, so switching back is the same setting.

Limits to design for (ASSUMED from Shopify's published rules, not measured here): 1,000 cost points a query,
one bulk operation at a time per store, webhooks must be answered within 5 seconds (so: verify, queue, answer).

---

## 6. What I could not check

- **Live behaviour.** Nothing was called. Whether each token works, what scopes it really has, and real error
  rates are unknown. No sync was timed.
- **The Shopify refresh race** between the two workers (2.8) is read from the code, not reproduced.
- **Whether the assistant's SQL door can read the tables that hold keys** (2.3). The gate has a test file; I did
  not run it.
- **Protected customer data approval** on the Shopify app, and whether the app can be renamed while in review.
- **Quota numbers** for Meta, Google, Shopify and Triple Whale when one app serves many customers. A new Meta app
  starts with a low quota. Not measured.
- **The other workers** (the Slack button router, supply, ledger, the old calendar). They hold their own keys.
  Out of scope here, not re-read.
- **`ask/engine.js` beyond its 2 Anthropic calls**, and whether either front end calls an outside service
  directly from the browser. I looked only at worker-side code.
- **The 44 secret names** were counted from code. Whether each is set on the live worker is unknown.
- **Counts are grep counts.** Comments and link text can inflate hit counts a little (for example the 145 domain
  hits). File counts are solid; treat hit counts as plus or minus 10 percent.
- **The frozen files** (`metawrite.js`, `buyerlist.js`, `standing.js` and the rest) were read, not changed. Nothing
  here asks for a change to them before Dec 1. The new engine is a separate app.
