# Locus security audit, round 12

Date: 2026-11-24. Read only. No code was changed, nothing was deployed, no live route was called.

How to read this. AH = `account-health/worker/src`. PW = `profit/worker/src`. FE = `profit/`.
Every finding has: what, where, why it matters, the fix, a size (S under 2 hours, M under a day, L more), and a mark.
VERIFIED = I read the code or the file. UNVERIFIED = I could not confirm it from the repo (it depends on a live setting or a live secret).
No secret value appears in this file. Where a file holds an id or a key name, only the file and line are given.

The repo `mobius-digital/mobius-tools` is public. So an attacker reads everything below before they start.

## The short answer

1. The client wall is good. A client login is held to an allowlist of 258 rules, checked before any handler runs. I found no route that lets a signed-in client of one brand read another brand.
2. The team side is the weak side. Any team login can make itself the owner in one request (finding 1). The "this person sees only these brands" limit is easy to walk around (findings 1 and 2).
3. One stolen browser token is a full takeover for 30 days, and nothing can cancel it (finding 4).
4. Every third-party token sits in the database as plain text (finding 6). One agency token per platform reaches every brand (finding 7).
5. No secret value is in the repo or in its 2,223 commits. But the repo tells a stranger exactly how the system is built, who the clients are and what they earn (finding 8).
6. Almost no public link ever expires or can be switched off (finding 9). There is almost no rate limiting (finding 10).

For the product Cole wants to sell, findings 1, 2, 4, 6, 7 and 12 are not patches. They are the reason the sign-in, roles and token store need a real rebuild before a second agency is put on it.

## 1. How sign-in works today

VERIFIED from AH/worker.js:7208-7328, 9691-9703, 9871-9880, PW/worker.js:102-219, FE/index.html:2564-2571, 3059-3080, FE/v5/config.js:16-60.

- Sign-in is Google. The browser gets a Google ID token and posts it to `POST /api/google-login` on the account-health worker. The worker asks Google's `tokeninfo` endpoint, checks the audience and that the email is verified, then decides the role.
- Team = any email on the agency's Google domain (hard coded, AH/worker.js:7210 and PW/worker.js:103), or an email in `settings.allowedEmails`.
- Client = an email in `settings.clientUsers`, or an invite link that any Google account can claim (AH/clients.js:65-78).
- The worker then mints its own session token: `mds.<base64 of email and expiry>.<HMAC>`. It lasts 30 days (AH/worker.js:7211, 7222-7227). Nothing is stored server side. There is no session table.
- The signing key is `SESSION_SECRET`, or the `ADMIN_TOKEN` if that is not set (AH/worker.js:7215-7218, PW/worker.js:110-114).
- The profit worker has no key in production. It asks the account-health worker who a token belongs to and keeps the answer for a minute (PW/worker.js:136-151).
- The browser keeps the token in `localStorage` (`mobius_session`, `pf_token`). Not a cookie. Every call sends it as `Authorization: Bearer`. v5 reads the same keys (FE/v5/config.js:17-25).
- There are three more ways in besides Google:
  - The `ADMIN_TOKEN` itself as the bearer token. It is the owner. (AH/worker.js:7321, PW/worker.js:170.)
  - A shared dashboard password. Its unsalted SHA-256 is in `settings.passwordHash`. Sending the password as the bearer token is a full owner session with no name on it. (AH/worker.js:7326-7327, PW/worker.js:174-177.)
  - A demo password for the Shopify reviewer, read only, pinned to the made-up brand (PW/worker.js:178-181).
- Lucky HQ signs people in with a 2-minute signed pass (AH/clients.js:199-231). That part is tight, but it is hard coded to one brand (AH/brandguard.js:37).

## 2. How a route decides who you are and which brands you see

VERIFIED from AH/brandguard.js (the same file is copied to PW/brandguard.js; `diff` says they are identical today).

- Every request goes through `guardBrands` first (AH/worker.js:8173, AH/brandguard.js:705-726).
- A request with no bearer token goes straight to the handlers. Each handler must then call `isAdmin` itself. Public routes sit above the main gate (AH/worker.js:9736, PW/worker.js:2141).
- A client is judged by `CLIENT_RULES` only (AH/brandguard.js:207-556, 258 rules). No rule = 403. On a rule: every `act` and `act_id` in the query and the JSON body must be the client's, "all" is refused, records named by id are looked up and must belong to the client's brand, writes may carry only listed fields, a non-JSON body is refused outside four upload routes, and the answer is filtered and scrubbed (AH/brandguard.js:602-702). The comments show two earlier audits (2026-10-14 and 2026-10-27) already closed array-typed `act`, `act_id` beside `act`, text/plain bodies and upload content types.
- A team member with a brand list (`settings.userBrands`) gets a much thinner check: only `?act=` and a JSON body's `act` / `act_id` are compared, and JSON answers are filtered by `act_id` (AH/brandguard.js:712-725).
- Everyone else on the team sees everything. Roles are "admin" or "viewer". Anyone not listed is an admin (AH/worker.js:7278-7285).

## 3. Findings

### Finding 1. Any team login can make itself the owner. HIGH. VERIFIED.

What. `PUT /api/password` sets the shared dashboard password. It sits under the general team gate with no owner check (AH/worker.js:10847-10853). The password then works as a bearer token with full owner power on both workers and no brand limit, because a password session has no email and the guard reads "no email" as "sees every brand" (AH/worker.js:7326-7327, 9879-9880; AH/brandguard.js:44-45, 712-713).

Second door, same result. `PUT /api/team` lets any non-viewer team member add any outside email as a full admin. The new person gets an empty brand list, and empty means every brand (AH/worker.js:9818-9858, the line `else if (!(email in ub)) ub[email] = []`). Only the `brands` field is owner only.

Why it matters. A teammate Cole limited to two brands can lift the limit in one call. A contractor can add a private Gmail and keep access after they leave. The owner-only screens (agency money, client invites) are open to them too.

Fix. Remove the shared password login completely, on both workers. Make `PUT /api/team` and anything that grants access owner only. A new guest should start with no brands, not all of them.

Size. S.

### Finding 2. The per-brand limit for teammates checks one field. MEDIUM. VERIFIED.

What. For a limited teammate the guard compares only `?act=` and a JSON body's `act` / `act_id` (AH/brandguard.js:716-720). It does not look at a brand id in the path (`PUT /api/accounts/<brand>`, AH/worker.js:9902), a record id (a scenario, a dashboard, a Studio ad, a Production card), `act_id` in the query string, or a body that is not sent as JSON. The client guard does all of these. Some handlers re-check with `brandsFor` (for example AH/worker.js:8509-8513). Many do not.

Example. `PUT /api/scenario` takes a caller-chosen id and `DELETE /api/scenario?id=` deletes by id alone (PW/scenario.js:51-62).

Why it matters. Cole sells "team members each with permissions". Today that permission is a filter on lists, not a wall.

Fix. Run team members through the same rule table as clients, with a wider rule set. One guard, three roles.

Size. M.

### Finding 3. The shared password is weak by design. MEDIUM. Code VERIFIED. Whether one is set today is UNVERIFIED.

What. Six characters minimum, unsalted SHA-256, compared on every request that fails the other checks, no lockout and no rate limit (AH/worker.js:10848-10851, 7326-7327). A public route says whether a password is set: `GET /api/auth-check` returns `shared_password_set`, `has_admin_token` and `has_session_secret` to anyone (PW/worker.js:1766-1773).

Why it matters. If a password is set, a stranger can guess it against either worker at full speed, and the prize is the owner.

Fix. Same as finding 1: delete the password path. Put `/api/auth-check` behind sign-in or delete it.

Size. S.

### Finding 4. One stolen token is 30 days of full access, and it cannot be cancelled. HIGH. VERIFIED.

What.
- The token lives in `localStorage` (FE/index.html:3079), so any script that runs on the page can read it.
- The page has no Content-Security-Policy, 1,016 `innerHTML` writes across the app files, and scripts from a CDN with no integrity hash (FE/s.html:57; zero `integrity=` in FE/index.html).
- The app shares one web origin with the public pages: the creator link, the onboarding form, the review page, the snapshot page, the your-ads page. A script hole in any of them reads a signed-in teammate's token. The creator page reads the staff token on purpose (angles/app.src.js:19-23).
- The token is good for 30 days and is checked by signature only. There is no way to end one session. A client is safe because the client list is re-read on every request. A team member on the agency domain cannot be removed at all: the domain check is hard coded.
- Sign out only clears the browser.

Why it matters. This is the single biggest step between "internal tool" and "software other agencies trust".

Fix, in order.
1. Add a strict Content-Security-Policy and integrity hashes now. S.
2. Add a `session_version` per user (or a small sessions table) so a login can be ended. Cut the life to 7 days with silent renewal. M.
3. Move the token to an HttpOnly, Secure, SameSite cookie on the app's own domain, with the workers on a subdomain of it. Then narrow CORS (finding 11). L.
4. Serve public pages (share links, creator link, onboarding) from a different origin than the app. M.

### Finding 5. One secret does three jobs, and the MCP door is a static owner key. MEDIUM. VERIFIED.

What.
- `ADMIN_TOKEN` is the master bearer key, the fallback HMAC key for every session, and a valid key for the MCP door (AH/worker.js:7215-7218, 7321; AH/mcp.js:57).
- The same signing key also signs public file links, ad covers and review pictures (AH/prodwork.js:621-624, AH/creative.js:36-40, AH/checkin.js:551-554). Those three fall back to a hard coded key (`'dev'` or `'locus'`) if no secret is set. The session code had the same fallback until 2026-10-09 and removed it; these three were missed.
- `/mcp` sits above the brand guard. Its token never expires, carries no name, and every call runs as the owner. It can write to Meta and post to Slack as Cole (AH/mcp.js:9-12, 66, 358-363). The token compare is constant time. There is no rate limit and no IP rule.
- The session signature and the admin token are compared with `===`, not in constant time (AH/worker.js:7233, 7321; PW/worker.js:121, 170).

Why it matters. Leak one value and you hold every door. A hard coded fallback key means a misconfigured deploy silently signs with a key printed in a public repo.

Fix. Three separate secrets (admin, session, URL signing). Fail closed with no key, as the session code already does. Give the MCP door a token per person with an expiry and a name, stored hashed, with a "revoke" button. Use one constant-time compare helper everywhere.

Size. M.

### Finding 6. No third-party token is encrypted at rest. HIGH for the product. VERIFIED.

What. A search of both workers finds no AES, no `encrypt`, no `decrypt`. These are stored as plain text in D1:
- Shopify access and refresh tokens, per store: `p_shopify` (PW/shoptoken.js:33).
- Klaviyo private keys, Clarity tokens, survey keys, per brand: `p_br_doc.data_json`.
- The OpenAI key, Canva, Atria and Frame OAuth clients and tokens: `p_studio_cfg`.
- TikTok tokens, Meta page tokens, the Stripe webhook secret, the Calendly signing key, share tokens: the `settings` table.

Both workers, the Ledger and Supply share this one database. Anyone with the Cloudflare account, a D1 export, or a route that reads these tables gets every client's store and email keys.

Related, UNVERIFIED. The Strategist has a SQL tool. Its secret mask names five `settings` keys only (AH/strategist.js:1874). I did not confirm which tables its gate refuses. Check that `p_shopify`, `p_studio_cfg`, `p_br_doc` and the token keys in `settings` are refused.

Why it matters. A buyer's security review asks this first. Shopify's own app rules expect it.

Fix. One helper, `seal()` / `open()`, AES-GCM with a key held as a Worker secret (not in D1), a key id on each row so the key can be rotated. Move every token read and write through it. Then a one-time migration.

Size. L.

### Finding 7. One agency token per platform reaches every brand. HIGH for the product. VERIFIED.

What. Meta is one system-user token (`META_TOKEN`). Triple Whale is one API key. Google is one service account with domain-wide delegation that acts as the owner, with full Drive and Gmail send. Slack client posts go out under the owner's personal user token. Asana is the owner's personal token. Only Shopify, Klaviyo, Clarity and the survey tools are per brand. (Listed in account-health/CLAUDE.md; the guard's own comment says pasting another brand's Meta or GA4 id "would read its data", AH/brandguard.js:180-183.)

Why it matters. Brand isolation rests on code alone. There is no second wall at the platform. And a second agency cannot be added: there is one of each key.

Fix. A `connections` row per tenant per platform holding that tenant's own sealed credential. The server secrets become the first tenant's rows. Round 11's settings audit already lists the eleven keys (round11/settings-audit.md:307).

Size. L.

### Finding 8. The public repo is a map of the business. HIGH. VERIFIED (files exist and I read parts). Screenshot contents UNVERIFIED.

What is NOT there. I searched all 1,902 tracked files and all 2,223 commits for twelve key shapes (Anthropic, OpenAI, Slack, Meta, Shopify, Klaviyo, Google, GitHub, Stripe, private keys, JWTs, Slack hooks). No real secret. The only hits are base64 images and test keys inside a `node_modules` folder that was committed once (commit 1cbf246d). `.env` and `.dev.vars` are ignored. No `.env` was ever committed (only `launch-calendar/.env.example`).

What IS there.
- `account-health/CLAUDE.md`, `profit/CLAUDE.md`, `marketing-hub/CLAUDE.md`: thousands of lines on how auth works, which secrets exist and what each unlocks, which routes are public, past security bugs and how they were fixed, client names with revenue, margin, CAC and ROAS figures, staff names and emails, Slack user ids.
- `docs/` (808 files): client Black Friday plans, brand research, 205 audit screenshots of the live app (`docs/locus-audit/shots`).
- `profit/worker/migrations/` (99 files): seed files with clients' offers, goals and call notes (for example `season-seed-003` to `-012`), and imported customer research (`migrations/viktor/`).
- Config and ids: the D1 database ids and the Google Ads manager id (`profit/worker/wrangler.toml`, `account-health/worker/wrangler.toml`), the Meta Business id (AH/metaaccess.js:9, AH/connect.js:27, AH/integrations.js:172), Slack user and channel ids in 15 worker files (AH/checkin.js has 7), the owner's email 46 times, the live `workers.dev` hosts.
- `.gitignore` itself says "this repo is public" for client report pages. The same care was not applied to the rest.

Why it matters. Nothing here opens a door alone. Together it tells an attacker which door is weakest, and it publishes clients' private numbers. A client could fairly object.

Fix.
1. Make the repo private today. GitHub Pages on a private repo needs a paid plan, or move the static pages to Cloudflare Pages. S to M.
2. Move the three CLAUDE.md files, `docs/` and the seed migrations out of the product repo. M.
3. Treat every id that was public as known. No rotation is needed for ids. Rotate `ADMIN_TOKEN`, `SESSION_SECRET` and `MCP_TOKEN` once anyway as part of finding 5. S.
4. For a sellable product: the code repo holds no client name, no person's name and no id. All of that is data.

### Finding 9. Public links: most never expire and cannot be switched off. MEDIUM. VERIFIED.

All tokens come from `crypto.getRandomValues` or `randomUUID`. Length is fine except one.

| Link | Where | Token | Expires | Can be revoked |
|---|---|---|---|---|
| Report archive, also opens "Your ads" and ad video | PW/worker.js:1906, `settings.reportTokens` | 16+ hex, one per brand, stable | Never | No route |
| Old Meta share link (retired, still served) | AH/worker.js:9706-9725 | 16+ chars | Never | No route |
| Shared ad set | PW/worker.js:2038 | 16+ hex | Never | No |
| Season, plan, profit share | PW/worker.js:2110, 360 | 16+ hex | Never | No |
| Saved scenario | PW/scenario.js:25-28, 51 | `sc_` + 10 hex = 40 bits, id only | Never | Only by deleting |
| Snapshot | PW/snapshot.js:85-147 | 32 hex | 7 or 30 days or never | Yes |
| Client report page | PW/clientpage.js | 32 hex | No | Yes |
| Connect link (can also WRITE one item) | AH/worker.js:8269, AH/connect.js:73 | 20 hex | Never | No |
| Onboarding form (read, write, upload, AI help) | PW brand routes, AH/worker.js:8321 | 32 hex | Never | No |
| Agreement signing | AH/contract.js | onboarding token | Never | No |
| Production review link | AH/prodwork.js | per card | Never | UNVERIFIED |
| Site review | AH/sitereview.js:208 | 32 hex | Never | UNVERIFIED |
| Strategist report and files | AH/stratmake.js `/r/<token>`, `/strat/<id>` | 32 and 24 hex | Never | No |
| Production file link | AH/prodwork.js:625-631 | HMAC, 16 bytes | 12 to 24 hours | n/a |
| Ad cover, review picture | AH/creative.js:36-41, AH/checkin.js:551-556 | HMAC, 8 and 12 bytes | Never | No |
| Studio images, social media, photo library | by unguessable id | 24 hex or a Drive file id | Never | No |
| Client invite | AH/clients.js:65-66 | 32 hex | Yes, days | Re-issue |

Problems.
- The retired Meta share link still answers with 180 days of spend plus the brand's target CPA and ROAS (AH/worker.js:9706-9725). If it is retired, delete the route.
- The report token is one stable key per brand that opens three things. A client who forwards it once has shared it for good.
- The scenario link is 40 bits with no rate limit. Guessing is slow but not out of reach, and the answer carries a brand name.
- Tokens ride in the query string (`?t=`, `?reports=`), so they land in browser history and referrers.
- An invite link lets any Google account take over the invited login (AH/clients.js:78). That is the design, but a forwarded invite is a forwarded login.

Fix. One `share_link` table: token (128 bits), kind, brand, made by, made at, expires at, revoked, last opened, opens. Every public route reads it. One "Shared links" screen with Revoke. Default expiry 90 days. Delete the retired route.

Size. M.

### Finding 10. Almost no rate limiting. MEDIUM. VERIFIED.

What. No limit on `POST /api/google-login`, on password guessing (every bearer token is hashed and compared), on `/mcp`, or on any token route. The only limiter is on snapshots and client pages, and it is a Map in memory per isolate (PW/snapshot.js:76-83, PW/clientpage.js:48), so it resets and is not shared between isolates. `/api/onboard-message` has a 30 second gap per token (AH/worker.js:8328-8329).

Public routes that spend AI money with no cap: `POST /api/onboard-help` (AH/research.js:492-495) and the voice interview routes (AH/voice.js:368-438). Both need a valid onboarding token, so the risk is a client's link being hammered, not a stranger.

A client login has dollar caps per day (AH/brandguard.js:127-140). That part is good.

Fix. Cloudflare rate limiting rules on the two worker hosts (login, `/mcp`, `/api/*/<token>` patterns). A small counter in KV or a Durable Object for per-token AI spend, the same shape as the client caps.

Size. M.

### Finding 11. CORS is open to every site on every route. LOW today, MEDIUM after cookies. VERIFIED.

What. Both workers answer `Access-Control-Allow-Origin: *` with the Authorization header allowed (AH/worker.js:7194-7198, PW/worker.js:89-91).

Why it matters. With a bearer token it is not a cross-site request forgery hole, because another site does not have the token. But any page on the internet can call the public routes, and a stolen token works from anywhere. The day sessions move to cookies (finding 4), `*` becomes a real hole.

Fix. Echo the origin only when it is on a list (the app domain, localhost for dev). Keep `*` for the few public GET routes.

Size. S.

### Finding 12. Roles are too thin to sell. MEDIUM. VERIFIED. (Round 11 covers the settings side; this is the security side only.)

What. Two team roles. Anyone not listed is an admin. A viewer is "GET only", but GET includes every brand's money, the team list and the integrations report. Every account on the agency Google domain is a team admin the moment it exists, with no invite and no way to remove it (AH/worker.js:7242, 7278-7285). The owner is one hard coded email in six files (AH/brandguard.js:34, AH/mcp.js:34, AH/worker.js:8771 and others).

Fix. A `users` table with a tenant id, a role and a brand list. Owner is a role, not an email. Domain sign-in becomes a tenant setting ("anyone at this domain may join as: nobody / viewer / member"), default nobody.

Size. L.

### Finding 13. Webhook signature checks. Mostly good. One fails open. LOW. VERIFIED.

| Sender | Where | Check | Verdict |
|---|---|---|---|
| Slack actions and events | AH/worker.js:6511-6522 | HMAC of timestamp and raw body, 5 minute window, constant time, closed with no secret | Good |
| Shopify webhooks | PW/worker.js:351-354, 2005-2010 | HMAC of raw body, closed with no secret, 401 on a bad one | Good |
| Shopify OAuth callback | PW/worker.js:1983-1990 | HMAC, plus a single-use state tied to the shop, 10 minutes | Good |
| Stripe | AH/newclient.js:543 | Signature against the stored endpoint secret | Good (5 minute window claimed in comments, not re-read) |
| Calendly | AH/calendly.js:63 | Signature with a key Locus chose | Good |
| Asana | AH/asana-brand.js:1605-1623 | Handshake only inside a 2 minute window Locus opened, then HMAC per call | Good |
| Google Calendar push | AH/blocks.js:310-312 | Channel token must match a stored random token | Good |
| Fireflies | AH/meetings.js:280-289, 295 | HMAC, but `if (!secret) return true` | Fails open with no secret |
| Meta | none | Locus has no Meta webhook; it polls | Nothing to check |

Whether `FIREFLIES_WEBHOOK_SECRET` is set is UNVERIFIED. If not, anyone can make Locus re-read a meeting id from Fireflies. Low harm, some cost.

Also: `GET /slack/owns?channel=` is public and tells anyone whether a Slack channel id belongs to Locus (AH/worker.js:8211-8227). It is a yes or no only. It should need the router's shared secret.

Fix. Fail closed in `hmacOk`. Add a shared secret header between the Slack router and `/slack/owns`.

Size. S.

### Finding 14. Stored text on the page (XSS). No hole found. Structural risk remains. LOW to MEDIUM. Sample VERIFIED, whole app UNVERIFIED.

What I checked.
- The app has an `esc()` helper (FE/index.html:2479) and uses it. I scanned every template in `profit/*.js` and `index.html` that puts a `.name`, `.title`, `.text`, `.note`, `.summary`, `.reason` and similar field into HTML without `esc`. 34 hits. Every one I opened was a code constant or already escaped at the source (FE/v4.js:62-66, FE/brand.js:508-512).
- Client report pages run in an iframe sandboxed without same-origin (FE/r.html:72). Good.
- Snapshot pages do NOT use an iframe, though the server comment says they do (PW/snapshot.js:48). They use DOMPurify 3.1.6 from a CDN with no integrity hash, into a shadow root, on the app's own origin (FE/s.html:57, 92-96). A client login may create snapshots (AH/brandguard.js:513). The server-side scrub is regex only and can be beaten (for example a handler attribute after `/` with no space, PW/snapshot.js:54), so DOMPurify is the only real wall. It holds today as far as I can tell.

Why it matters. With the token in `localStorage` and no CSP, one missed `esc` in 1,016 writes is a takeover. Nobody can keep 1,016 right by hand for ever.

Fix. CSP first (finding 4). Add the integrity hash on DOMPurify, or host it. Draw snapshots in the same sandboxed iframe as client pages. In v5, make the kit build nodes with `textContent` by default so a page cannot forget.

Size. S for the hash and the CSP, M for the snapshot iframe.

### Finding 15. SQL built from strings. No injection found. LOW. Sample VERIFIED.

What. 168 statements in the two workers build SQL with `${}`. I read about 70. All of them put in placeholder lists (`?1, ?2`), fixed column lists, or table and column names from a code table (PW/brand.js:373-398 via `cleanRow`, AH/newclient.js:83-86, AH/production.js:249, AH/assets.js:215-225). Every value from a request is bound. `LIMIT ${limit}` values come from code, not from the request (AH/buyerai.js:177, AH/social.js:505).

The risk is the pattern, not a line: the next person copies it with a request value.

Fix. A lint rule or a test that fails on `${` inside `prepare(` unless the line carries an allow comment. For the Strategist's SQL tool, see the UNVERIFIED note in finding 6.

Size. S.

### Finding 16. Logging of personal data. LOW. VERIFIED.

What. A search for `console.log` lines that print an email, customer, phone, address or IP found none in either worker. Errors log `e.message` and the stack (AH/worker.js:10857). The agreement signing stores name, email, IP and browser in D1 (`p_contract`), which is the point of it. Order rows keep a customer id and no email (`tw_orders`). Survey answers are stored without emails by design.

Two small leaks. Public routes return raw `e.message` to the caller (AH/worker.js:9725, PW/worker.js:1950 and others), which can show a table or column name. And `/api/auth-check` echoes the first four characters of whatever token it is sent (PW/worker.js:1774).

Fix. A generic error on public routes, the detail in the log only. Drop the token echo.

Size. S.

### Finding 17. Front end worker override. LOW. VERIFIED.

What. The live app and v5 read the profit worker's address from `localStorage` key `pf_worker` on any host, not only localhost (FE/index.html:2571, FE/v5/config.js:47-48). The account-health override is correctly held to localhost (FE/index.html:12931, FE/v5/config.js:49). If any script can write `localStorage` once, it can point the app at its own server and collect the token on every call from then on.

Fix. Honour `pf_worker` on localhost only, as `pf_ah` already does. In v5 this is one line. Tell the v5 build, do not edit it from here.

Size. S.

## 4. What a signed-in client of brand A can reach of brand B

VERIFIED by reading the guard. NOT tested against the live workers (read only run).

- Any route not on the allowlist: refused with 403 before the handler.
- `?act=B`, `act_id=B`, a body `act` of B, an array, or "all": refused (AH/brandguard.js:622-644).
- A record of B named by id (dashboard, scenario, Studio ad or batch, activity, creator proof): looked up and refused (AH/brandguard.js:657). A record with no brand is refused too.
- Ad ids of B in the query or body: looked up and refused (AH/brandguard.js:647-656).
- Pasting B's Meta, Triple Whale, GA4, Search Console or Google Ads id into its own Integrations: the field is not on the client's list (AH/brandguard.js:180-183).
- Stock: the Supply brand is worked out from the client's own brand and any `?brand=` it sends is ignored (account-health/CLAUDE.md, 2026-10-12 note; not re-read in code).

What is left, all UNVERIFIED and worth a test with two test client logins:
1. Four rules take the brand as optional: `GET /api/overview`, `GET /api/hub/live`, `POST /api/daycheck`, `POST /api/read`. With no brand the handler runs for every brand and the guard filters the answer by `act_id`. A total or an AI sentence that mixes brands has no `act_id` to filter on. Make these four `need`.
2. Rules marked `none` with no `own` check rely on the handler: the calendar routes (`cal: true`), `POST /api/snapshot/revoke`, `GET /api/ask/progress`, `POST /api/ask/stop`, `GET /api/brand/tests-overview`, `GET /api/social/brands`. The comments say each handler checks. I did not read all of them.
3. Public links are outside the guard. A client who learns another brand's report token or scenario id reads that brand. See finding 9.
4. The shared Meta, Triple Whale and Google tokens mean a single missed check anywhere reads across brands. See finding 7.

Round 8's gameplan already lists "a client login sees nothing internal" as test 5 and round 10 lists the client-token test per endpoint. Neither has been run as far as the notes show. Run them before v5 ships. Add the `opt` and `none` rules above to the list.

## 5. What was checked and came out fine

- No secret in the tree or in history (12 patterns, 2,223 commits).
- Session forgery: no `'dev'` fallback on the session key any more (PW/worker.js:106-114). URL signatures are truncated and prefixed, so a cover or file signature cannot be replayed as a session.
- Google sign-in checks the audience and the verified flag (AH/worker.js:7253-7256).
- Client and team are separate lists. A client session is never an admin even if the auth worker vouches for it (PW/worker.js:182-184).
- A client cannot reach `/api/password`, `/api/team`, `/api/settings` or `/mcp`: none is on the allowlist.
- The MCP door refuses routes that reach a client or move money, and masks key-like fields in the Change Log (AH/mcp.js:39, 116-118).
- The Meta writes re-check the brand against the caller's list and name the person (AH/worker.js:8506-8518).
- Shopify tokens now expire and refresh, and are wiped on uninstall (PW/shoptoken.js, PW/worker.js:2016-2019).
- The demo login is read only and pinned to the made-up brand (PW/worker.js:2143-2146).

## 6. Hard coded to this agency (security side only)

Each of these must become tenant data before a second agency or a brand-only edition exists.

| What | Where |
|---|---|
| The team's Google domain | AH/worker.js:7210, PW/worker.js:103, AH/brandguard.js:35 |
| The owner's email as the owner test | AH/brandguard.js:34, AH/mcp.js:34, AH/worker.js:8771, 9879, 9799 and about 40 more |
| One brand id for the HQ sign-in | AH/brandguard.js:37 |
| Slack user and channel ids | 15 files, AH/checkin.js most |
| Meta Business id, Google Ads manager id | AH/metaaccess.js:9, AH/connect.js:27, AH/integrations.js:172, both wrangler.toml files |
| Worker hosts and the app address | PW/clientpage.js:24, AH/mcp.js:32-33, FE/v5/config.js:42-43 |
| One set of platform keys | finding 7 |

## 7. Order of work

Do now (all S, under a day together):
1. Delete the shared password login and make access-granting routes owner only (findings 1, 3).
2. Make the repo private (finding 8, step 1).
3. Fail closed on the three hard coded HMAC fallbacks and on Fireflies (findings 5, 13).
4. Delete the retired Meta share route (finding 9).
5. Hold `pf_worker` to localhost; close `/api/auth-check` (findings 17, 3).
6. Add a CSP and the DOMPurify integrity hash (findings 4, 14).

Do next (M each):
7. Session version so a login can be ended, 7 day life (finding 4).
8. One share-link table with expiry and revoke (finding 9).
9. Rate limits at Cloudflare and a per-token AI cap (finding 10).
10. Team members through the same rule table as clients (finding 2).
11. Split the three secrets; MCP tokens per person (finding 5).
12. Run the two-client isolation test from section 4.

Do for the product (L each, and they belong in the v5 plan, not as patches):
13. Seal every stored token (finding 6).
14. Tenant-scoped credentials per platform (finding 7).
15. Users, roles and tenants as tables (finding 12).
16. Cookie sessions and a separate origin for public pages (finding 4).

## 8. What this audit did not do

- It did not call any live route. Every "VERIFIED" is from reading code, not from a request.
- It did not read all 79,000 lines. It read the auth, guard, MCP, webhook, share-link and token code in full, and sampled the rest by search.
- It did not read all 258 client rules against their handlers. The guard's shape was checked; each handler's own check was not.
- It did not check which secrets are set on the live workers, the Cloudflare account's own access, D1 backups, or the Ledger and Supply workers.
- It did not open the 205 screenshots in `docs/locus-audit/shots`.
- It did not read `profit/v5` beyond README.md, STATUS.md and (as the task named them) `config.js` and `data.js` search hits.
