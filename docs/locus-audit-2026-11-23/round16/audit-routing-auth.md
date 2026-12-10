# Round 16 audit: request routing and sign-in

Date: 2026-11-25. Read only. Nothing was edited, committed, deployed or called. Never commit this file.
Source read: the copy of main in the scratchpad (`mainread`). AH = `account-health/worker/src`, PW = `profit/worker/src`.
How I measured: small scan scripts over the source (counts of path tests, guard calls, token tables), a timing run of
the real path list on this PC, and targeted reads of the guard, both `fetch` and `handle` functions, the sign-in
code, the MCP door and about 15 module handlers. Every number below is from the code, not from the live workers.

Short answer: the routing is slow to read but not slow to run. Sign-in is where the cost and the risk are. There is
no single place that says "who is this and what may they do". There are at least 16 ways in, 4 lists of people kept
as loose text in one settings table, and about 50 separate places that each remember to ask "is this an admin".

---

## 1. What is there, measured

### 1.1 How a request is matched

- AH `worker.js` is 10,984 lines. `fetch` starts at line 8269, `handle` at 8300 and runs to the end: one function of
  about 2,680 lines.
- Inside that one function there are 215 path tests in a row (192 exact `path === '...'`, 41 prefix tests, 7
  patterns). 155 of them sit before line 9838, 60 after. [VERIFIED by script]
- 44 of those tests hand the request to a module (`handleX(...)`). A module answers, or returns nothing and the
  request falls through to the next test. A wrong path walks the whole chain and gets a 404 at line 10959.
- Across all of AH (leaving out `routes.js`, which is a generated list and not code that runs) there are 668 path
  tests in 46 files. PW has 188 path tests in 12 files (56 in `worker.js`, the rest in 11 modules). Round 15 counted
  660 route paths (506 + 154); my count of tests is a little higher because one path is often tested twice, once per
  method. [VERIFIED by script; the 660 figure is round 15's, not re-counted]
- PW `handle` (line 1776 to 2993) tests its own 34 inline routes first and only then tries the modules, so the hub
  routes the new front end uses most are matched last.
- There is no route table that the code runs from. `routes.js` (one line, about 600 paths) is a catalogue used by
  the MCP door and the assistant to look paths up. It can drift from the real chain; nothing checks it at run time.

### 1.2 What the chain costs per request

- I ran the real list (192 exact + 41 prefix + 7 patterns) against a path that matches nothing: 1.4 microseconds
  for the whole chain on this PC. The if-chain is not a speed problem. [MEASURED]
- One session check (load the key, one HMAC) took 73 microseconds on the same PC. A normal signed-in request to AH
  does that at least 3 times before its handler starts (guard, the admin gate at line 9838, the "who" lookup at
  line 9903), and many handlers ask again. `sessionEmail(` appears 129 times in AH, `isAdmin(` 191 times.
  [MEASURED cost; call counts VERIFIED by grep; the "3 times" is from reading the code path]
- Database reads before any handler runs, per request, from reading the code:
  - Teammate on the company domain, AH: 1 read (`userBrands` in `settings`).
  - Invited guest, AH: 3 or more (`clientUsers`, `userBrands`, and `allowedEmails` each time `isAdmin` runs).
  - Client login, AH: 2 reads to find the client, then 2 queries per brand to expand its ids, then 1 per record
    ownership check, then 1 for the daily money cap on AI routes.
  - Any request to PW: `userBrands`, plus a read of the demo password hash on every request whose session cannot
    be checked locally (`authKind`, PW line 178), plus a call to the other worker's `/api/me` (kept 60 seconds
    per isolate, PW lines 137 to 152). That inner call runs the whole AH pipeline again.
- For a client login or a teammate limited to some brands, every JSON answer is parsed, filtered and written out
  again inside the guard (`brandguard.js` lines 716 to 722 and 743 to 746). On a large answer that doubles the work.
- The request URL is parsed 3 times in AH `fetch` before the guard even starts (lines 8272, 8283, 8285).

### 1.3 The ways in (distinct auth paths)

I count at least 16 different ways a request proves itself:

1. The admin token as a bearer header. Works on both workers and also opens the MCP door.
2. A Google sign-in session (`mds.<payload>.<signature>`), 30 days, for the team. AH lines 7311 to 7327.
3. The same session for a client login, then judged by the allowlist.
4. An emailed one-time sign-in link for clients (`clients.js` line 105; the token is a row in `settings`).
5. An invite link that lets any Google account take over an invited login.
6. A signed one-minute pass from one client's own app, turned into a 30 minute client session
   (`/api/hq-signin`, `clients.js` line 216).
7. A demo password (PW only), read only, for the app store reviewer.
8. Delegation: PW asks AH who a token belongs to, over a service binding.
9. The MCP token (`/mcp`, `mcp.js` line 46). Every call is then made as the owner.
10. Personal AI keys (`lk_...`, `connectai.js`): hashed, 90 days, revocable. Also accepted in the URL path.
11. Share-link tokens in the URL: 16 tables carry a token or slug column, plus one token map kept in `settings`.
12. Signed file links (ad covers, review pictures, production files).
13. Signed webhooks: Slack (2), Stripe, Asana, Calendly, Fireflies, Shopify, and a Google Calendar channel token.
14. One-time keys read from `settings` and passed as `?key=` (brief card, a "temporary" August diagnostic note).
15. OAuth callbacks where the state value is the proof: TikTok (3), Frame, Atria, YouTube, Canva, Shopify, Discord.
16. Sessions the code mints for itself as the owner so it can call its own routes: `mintSession(` is called in 13
    AH files (agency, alerts, morning, standing, smoke, the assistant tools, the Shopify write, and others).

### 1.4 Roles and where they are kept

- People and roles live in 4 JSON text values in the `settings` table: `allowedEmails`, `userRoles`, `userBrands`,
  `clientUsers`. There is no people table, no org table and no session table. [VERIFIED: no such CREATE TABLE]
- Roles that exist in code: owner, team (full admin by default), viewer (GET only), team limited to brands, invited
  guest, client, client from the embedded app, the same but read only, and demo. Nine kinds, from 4 blobs and 2
  hard-coded values (the owner's email and the company domain).
- The owner's email is typed into 31 AH files (52 times) and 2 PW files. The company domain appears 145 times in AH
  and 14 in PW. `brandguard.js` line 37 hard-codes one client's brand id and domain. [VERIFIED by grep, counts only]
- "Owner only" is checked in 2 places in the whole AH route chain (who may sign in, which brands a person sees).
  Every other team route is open to any teammate.

### 1.5 The guard (brandguard.js)

- 747 lines, the same file in both workers (same checksum today). A test, `test-clients.mjs`, checks they match.
- The client allowlist `CLIENT_RULES` has about 295 rules (279 written out plus 16 Studio rules made by a helper).
  It is matched with a linear `find` per request.
- A client request is checked for: route on the list, brand in query and body, ad ids, record ownership, allowed
  body fields, a daily dollar cap, then the answer is filtered and scrubbed.
- A limited teammate gets much less: only `?act=` and the body's `act` / `act_id` are checked, then the answer is
  filtered by `act_id`.

### 1.6 Where the admin check happens

- AH: the single catch-all gate is at line 9838. The 155 path tests before it each guard themselves (or pass
  `isAdmin` into a module). I found 44 module hand-offs using at least 6 different call shapes (`isAdmin` as a bare
  argument, inside a deps object, a module's own `roleOf`, `whoOf`, `whoFor`, `isOwner`).
- PW: public routes first, then one gate at about line 2168 (`if (!kind) return 401`). Cleaner than AH.
- The "view only" rule is enforced at AH line 9908 and in `automations.js`. Nothing before line 9838 checks it.

### 1.7 Public doors (no sign-in needed)

AH, about 45 paths in 30 groups: `/mcp`; `/ai/mcp`; 7 webhooks (`/slack/actions`, `/slack/events`, `/asana/hook`,
`/stripe/webhook`, `/calendly/webhook`, `/fireflies/webhook`, `/gcal/push`); `/slack/owns`; `/join/*` (5); media by
id (`/studio-vid/`, `/studio-ref/`, `/strat/`, `/cover/`, `/rv/`, `/social-m/`, `/make-m/`, `/assets-img/`,
`/api/production/f/`); report pages (`/r/<token>`, `/api/report-public`); token pages (`/api/connect/<token>` read
and write, `/api/site-review/t/<token>`, `/api/review/<token>`, `/api/sign/<token>`, `/api/season-meta/<token>`,
`/api/your-ads/<token>`, the voice interview); `/api/onboard-message`; `/api/onboard-help`; shared ad routes
(`/api/ad-creatives?share=`, `?angles=`, `/api/ad-video` with a token); 6 OAuth callbacks; sign-in
(`/api/google-login`, `/api/hq-signin`, `/api/clients/invite-info`, `/login-link`, `/signin`); `/api/brief-card?key=`;
`/health`; `/`.

PW, about 25 paths: `/health`, `/api/auth-check`, `/`, `/api/plan/<token>`, `/api/profit/<token>`,
`/api/report-view/<token>`, `/api/ad-share/<token>`, `/api/season/<token>`, `/api/snapshot/<token>`,
`/api/client-page/<token>`, `/api/store-view`, `/api/scenario/public`, the creator link (3), the onboarding link (2),
Studio images (3), `/api/ad-video` and `/api/ad-creatives` with a token, and the Shopify app (5).

### 1.8 Routes with no guard at all

I found no team route that is plainly wide open. Every public route above checks a token, a signature or a state
value, with these exceptions that take no proof: `/slack/owns` (answers yes or no for a channel id, up to 8
database reads per call), `/health` on both workers, `/api/auth-check` (PW), and `/api/scenario/public`.
This is from reading the top of each handler, not from testing each of the 660 routes. See section 4.

---

## 2. What is wrong, and what it costs

### High

**H1. There is no single front door. Auth is about 50 separate reminders.**
Evidence: 155 path tests before the one gate in AH; 44 module hand-offs with 6 call shapes; `isAdmin(` 191 times.
A new route placed above line 9838 that forgets the check is public, and nothing would say so.
Cost: safety (one missed line is a leak), clarity (nobody can list who may call what without reading 11,000 lines).

**H2. People, roles and brand limits are 4 text blobs with fail-open defaults.**
Evidence: `roleFor` (AH line 7367): "anyone not listed is an admin". `brandsFor` (guard line 44): anyone not listed
sees every brand. Both swallow database errors and then return the open answer, so a failed read makes a limited
teammate see all brands for that request (guard lines 50 and 733 to 734). `hqSignin` reads the whole `clientUsers`
blob, changes one person and writes it all back (`clients.js` lines 224 to 231): two sign-ins at once can lose one.
Cost: safety, and it cannot become multi-customer. There is no org on any of it.

**H3. "View only" and "limited to brands" are soft.**
Evidence: the view-only check sits at AH line 9908, after the routes for Meta, Google and email writes, launching
ads, the calls list, production and social posting (lines 8630 to 8710 and the module hand-offs). Those routes do
not ask `roleFor`. For a limited teammate the guard checks only `act` and `act_id` (guard lines 737 to 741); a brand
named in the path, an ad id or a record id is not checked the way it is for a client. `PUT /api/settings` (line
10525) changes agency-wide settings with no owner check.
Cost: safety. The product promise "this person can only look" is not true on the routes that matter most.

**H4. One secret does three jobs, and sessions cannot be ended.**
Evidence: the session key falls back to the admin token (`SESSION_SECRET || ADMIN_TOKEN`, AH line 7306, PW line
112). The same key signs file links, with literal fallback keys `'locus'` and `'dev'` in `checkin.js` line 559,
`prodwork.js` line 622 and `creative.js` line 37. Sessions are stateless for 30 days with no session table, so a
teammate on the company domain who leaves stays signed in until the token ends; there is no "sign everyone out".
The admin token is compared with `===` in 4 places (AH 7410, 9906, PW 171, `agency.js` 88) while the MCP door uses
a constant-time compare (`mcp.js` lines 51 to 56). The browser keeps the session in localStorage and both workers
allow any origin.
Cost: safety. Changing one secret means changing all three uses at once.

**H5. The owner door and the self-minted owner sessions.**
Evidence: `/mcp` sits above the guard and makes every call as the owner (`mcp.js` line 66); the admin token opens
it too. 13 files mint a session for themselves to call their own routes over HTTP. Each minted token is a real
30 day owner session.
Cost: safety (any place such a token is logged is a master key) and speed (an in-process job pays for a full HTTP
round trip, the guard and the chain to reach code in the same worker).

**H6. Customer and personal rules live inside the guard.**
Evidence: `brandguard.js` line 37 names one client's brand and domain; line 34 names the owner; 7 allowlist rules
carry `hq: true` for that one client; refusal messages name the agency and the owner by first name (lines 144, 621,
631, 736).
Cost: clarity and the product goal. This file cannot ship to another agency as it is.

### Medium

**M1. Two copies of everything.** The guard is copied byte for byte into both workers and kept equal by a test.
`verifySession`, `emailAllowed`, `roleFor`, `sessionEmail`, `CORS` and `json` are each written twice, and they
already differ: PW `sessionEmail` returns nothing for the admin token and can delegate, AH does neither; AH fixes
old brand ids in the query only (line 8289), PW in the query and the body (line 1737). `CORS` is declared 6 times.

**M2. PW cannot check a session by itself.** It asks AH (`delegateWho`), which runs AH's full pipeline, and it
reads the demo password hash from the database on every such request. Cost: speed and money (two worker
invocations and extra reads per page call), and PW goes down for sign-in when AH is slow.

**M3. Share links mostly never end.** Of 16 tables with a token or slug, only `p_ai_key` has both an expiry and a
revoked column. Snapshots and client pages have a revoke route. Plan, profit, ad, season, report and store links
have neither. [VERIFIED by scanning CREATE TABLE text; a column added later by ALTER would be missed]

**M4. A webhook that fails open, and public routes that spend money.** `hmacOk` in `meetings.js` line 281 returns
true when no secret is set, so the Fireflies door is unsigned until someone sets it. `/api/onboard-help` runs an AI
call for anyone holding an onboarding token with no rate limit (`research.js` line 442).
`/api/onboard-message` has a 30 second limit; that one is fine.

**M5. The `settings` table is used as a session store.** Sign-in link tokens, rate limit stamps, daily caps and
one-time keys are all rows in `settings` (122 reads of it across AH). They are never cleaned up in the code I read.

**M6. A request that does not match walks everything and can run module set-up on the way.** Several modules
create tables (`ensure...`) at the top of their handler. Cost is small per call but it is hidden work.

### Low

- L1. The chain itself costs 1.4 microseconds. It is a reading problem, not a speed problem.
- L2. The allowlist is a 295 item linear search per client request. Tiny, but a map would be free.
- L3. A personal AI key can ride in the URL path (`/ai/mcp/<key>`), so it lands in request logs.
- L4. `/slack/owns` and `/api/auth-check` answer without proof and do database work.
- L5. A comment at AH line 9831 describes a "temporary" diagnostic from August that should have been deleted.
- L6. `routes.js` is a hand-refreshed catalogue; the assistant and the MCP door trust it.

---

## 3. What is good and must be kept

1. **The client allowlist idea.** Closed by default: a new team route is refused to clients until someone adds it.
   Each rule states brand need, ownership checks, allowed fields, a money cap and an answer filter in one line.
   This is the model for the whole new engine: every route declared once, with who may call it.
2. **The lessons written into the guard.** The comments at lines 637 to 656 and 692 to 694 record real holes found
   and closed (a brand sent as an array, `act_id` beside `act`, a body sent as plain text, upload types skipping
   checks). The new engine's tests should start from that list.
3. **`test-clients.mjs`** and the other test files beside the worker. Keep them as the acceptance tests.
4. **`connectai.js` keys.** Hashed at rest, shown once, 90 day life, revocable, the person is looked up again on
   every call, and the key can only narrow what the person sees. This is how every key and share link should work.
5. **Propose, then a person taps.** Meta, Google and email writes go through one propose and confirm path with an
   undo row, and the MCP door refuses routes that reach a client or move money (`mcp.js` line 40).
6. **Signed webhooks** for Slack, Stripe, Asana, Calendly and Shopify, and the Google Calendar channel token.
7. **The emailed sign-in link** (`clients.js` line 105): one use, short life, a 60 second limit per address, and the
   answer never says whether the address exists.
8. **The service binding between the workers** instead of public calls, and the 60 second answer cache.
9. **The plain refusal messages.** A person is told what they can do and who to ask. Keep the tone, drop the names.
10. **PW's shape**: public routes, one gate, then everything else. AH should have looked like this.
11. **The short-lived pass** from an outside app (signed, 2 minute life, fixed audience and issuer). The pattern is
    right for "embed our app in yours"; it must stop being tied to one client.

What this means for the new engine, in one paragraph: one route table (path, method, who may call, which brand
field, which handler) that both the router and the audit read; one `whoIs(request)` that returns org, person,
role, brands and how they got in, run once per request and passed down; people, roles, brand limits, sessions,
keys and share links as real tables with an org column, an expiry and a revoked flag; closed by default for every
role, not only clients; separate secrets for sessions, file links and the admin key; internal jobs call functions,
never their own HTTP routes.

---

## 4. What I could not check

- **The live workers.** Nothing was called. Which secrets are really set in production (for example whether PW has
  its own session secret, or whether the Fireflies secret exists) is unknown; the code comments say PW has none.
- **Every one of the 660 routes.** I read the top of each module handler and all top-level blocks in both `handle`
  functions. I did not trace each inner route, so "no unguarded team route" means "none found", not "proved none".
- **Real timings on Cloudflare.** The 1.4 and 73 microsecond figures are from Node on this PC. D1 read times and
  the cost of the worker to worker call were not measured.
- **The other workers** (ledger, supply, the Slack router) that share the same session format. Out of my area.
- **The old front end's sign-in page** (`hq/`) and how the browser stores and clears the token beyond the key names
  in `profit/v5/config.js`.
- **Token strength.** I saw token lengths in the route patterns (16 to 40 hex characters) but did not read every
  place a token is made.
- **Tables changed by ALTER.** The share-link expiry count reads CREATE TABLE text only.
- **Logs.** Whether minted owner sessions or keys in URLs have ever been written to logs.
