# Round 5: the Shopify app. Where it stands, what is wrong, how to fix it

Date: 2026-11-24. Read only. No code, no Shopify setting, no email and no Slack message was changed. The only file written is this one.

Short names: `pw/` = `profit/worker/src/`, `ah/` = `account-health/worker/src/`.
Tags: **[V]** verified today (source given). **[NV]** not verified.

How things were checked today:
- Gmail search, read only (cole@ inbox, mail since Nov 10).
- Shopify Partner Dashboard and Dev Dashboard, opened read only in the Mobius Chrome. Nothing clicked except "View feedback" (a link), which asked for a fresh login, so I stopped there.
- Six harmless requests to the live worker (a made-up shop name, bad signatures) to see what code is actually running.
- shopify.dev requirement pages and changelog.
- The repo: this branch, `origin/main`, and the open branch `claude/shopify-app-resubmit`.

---

## 0. The answer in 10 lines

1. **Shopify rejected the Nov 15 submission one day later and nobody saw it.** Mail from Shopify, Nov 16, 6:31pm Central: "Action required: Issues with your app submission". **[V]** Gmail thread `1a1e6ea4261f7a12`
2. **There is a clock.** The mail says: "If we don't hear back from you within 14 days, your application will be paused and you'll need to re-submit". 14 days from Nov 16 is **Monday Nov 30**, Cyber Monday. **[V]** same mail
3. The dashboard says "Action needed. Fix requirement issues. 0/2". So the reviewer listed **2 issues**. **[V]** Partner Dashboard > Distribution. What the 2 issues say: **[NV]**, the feedback page wants Cole's password again. Cole has to open it (link in section 1).
4. **The live app is running the wrong code.** The fix that made Shopify's install check pass on Nov 15 (PR #260) was never merged. Shopify's side is set to the new install style, our worker has since been redeployed from `main` with the old style. **[V]** `gh pr view 260` = OPEN, live probe, Dev Dashboard > Versions
5. **Two Shopify rules the app does not meet at all**, both newer than our code: the IP allowlist (required for every public app since Nov 20, ours shows "Disabled") and expiring tokens (required for public apps, our code asks for the never-expiring kind). **[V]** Dev Dashboard > Settings; `pw/worker.js:1960-1963`
6. **One listing rule we may break:** "Apps that connect merchants to agencies and freelancers cannot be distributed through the Shopify App Store." Our screen says "Mobius Digital is the agency that runs your ads" and has a "Talk to Mobius Digital" button. **[V]** rule 1.1.14 and `pw/shopifyapp.js:96-98`. Whether the reviewer flagged it: **[NV]**
7. The security basics are fine: the 3 compliance webhooks exist, a bad signature gets 401, the install checks its signature and its one-time code. **[V]** live probe + code
8. **Scopes:** add `read_inventory`, `read_returns` and the "Read all orders" request now, in the same resubmission. `read_discounts` is already covered by `write_discounts`. Hold `write_pixels` and `read_customer_events` until the pixel exists. Details in section 4.
9. **The faster route is real and Lucky can go today.** A store's own app (made in that store's own Dev Dashboard) needs no review, no IP allowlist, no data approval. Lucky already has one (the Supply app). Locus needs about 2 to 3 days of work to accept that kind of connection. Section 5.
10. **My read:** do not fight the public review during Black Friday week. Reply to the reviewer before Nov 30 so the clock stops, fix it properly the first week of December, and connect Lucky through its own app now.

---

## 1. Review status

| Date (Central) | What happened | Proof |
|---|---|---|
| Oct 17 to 18 | Shopify paused review 131577 (no screen inside Shopify, a 403 error page, no session tokens) | **[V]** `docs/shopify-app-review-2026-10-18.md` |
| Nov 15, 9:06am | Version `mobius-profit-10` released: "Managed install + token exchange; app/uninstalled in TOML". Still the active version today | **[V]** Dev Dashboard > Versions |
| Nov 15, 11:27am | "Thanks for your app submission". Status: Submitted. Reference 131577 | **[V]** Gmail thread `1a1e03ff61bfa5b6` |
| Nov 16, 6:31pm | "Action required: Issues with your app submission". Status: In review | **[V]** Gmail thread `1a1e6ea4261f7a12` |
| Nov 16 to 17 | Protected customer data request updated by Cole, status "In review" | **[V]** Dev Dashboard > Settings > Access requests |
| Nov 24 (today) | "Action needed. Fix requirement issues. 0/2." The "Submit fixes" button is greyed out until both are marked | **[V]** Partner Dashboard > Distribution > App Store review |

The Nov 16 mail, quoted:

> "We're reaching out to let you know about some issues we spotted with Mobius Digital. [...] Please visit your Partner Dashboard to review the detailed feedback and respond to our team. [...] If we don't hear back from you within 14 days, your application will be paused and you'll need to re-submit your app for review, which can cause delays."

The mail does not say what the issues are. They are only on this page (needs Cole's Shopify login):
`https://partners.shopify.com/3315039/apps/414202822657/distribution/app-store` > "View feedback"

No other mail from Shopify about the review since Nov 10. **[V]** Gmail search `from:shopify.com after:2026/11/10`. Two general Shopify mails matter and are covered below (Nov 11 "securing the apps you build", Nov 13 "Enable IP allowlists for your custom apps").

The memory note `shopify-app-review.md` still says "SUBMITTED, waiting on Shopify reviewer". That is 8 days out of date.

---

## 2. What is wrong, most serious first

### 2.1 The live worker does not match what Shopify has (blocker)

- Shopify's active version is `mobius-profit-10`: Shopify shows the permission screen itself, then opens our page, and our page is supposed to trade its session token for a store token with no redirect. **[V]** Dev Dashboard > Versions
- That code lives only on branch `claude/shopify-app-resubmit` (commits `2dcda010`, `2ec7619e`). PR #260 is still OPEN. `main` does not have it. **[V]** `gh pr view 260`; `git branch -a --contains 2ec7619e`
- The live worker is running `main`. Proof: I asked the live app page for a made-up shop, opened top-level. The branch code answers with a 302 redirect. The live worker answered 200 with a page that says "Connecting your store to Mobius Digital..." and a script that sends the browser to `/shopify/install`. That is the `main` code at `pw/shopifyapp.js:132-136`. **[V]** `curl https://mobius-profit.mobius-digital.workers.dev/shopify/app?shop=zz-locus-audit-probe.myshopify.com`
- Why it matters: the branch's own commit message says this exact behaviour ("an HTML page that redirects in the browser") failed Shopify's "immediately authenticates after install" check on Nov 15. So the check that passed on submit day most likely fails again now. Whether the reviewer hit it depends on when the worker was redeployed from `main`: **[NV]** (several profit worker PRs shipped after Nov 15, for example #272 on Nov 17 and #314).
- What a store sees today: installs, our page loads inside Shopify, then the whole browser jumps out of the admin to our install address and back. It probably still connects. It is not what Shopify tests for (rules 2.3.2 and 2.3.3).

Files that disagree with the live Shopify config, on `main`:
- `profit/shopify.app.toml:57` `use_legacy_install_flow = true` (Shopify has false)
- `profit/shopify.app.toml:28-46` no `app/uninstalled` entry (Shopify has one)
- `pw/shopifyapp.js:132-136` and `:145` send the store to `/shopify/install`
- `pw/worker.js:1930` calls `handleShopifyApp` with no `saveToken`

**Fix:** merge PR #260 into `main` (it will need a rebase, `main` has moved 9 days), deploy the profit worker, re-run the probe above and expect a 302. Do NOT run `shopify app deploy` from `main` before the merge: it would push the old install style back up to Shopify and undo version 10. Add a line to `profit/CLAUDE.md` so the next deploy from a stale branch cannot do this again.

### 2.2 IP allowlist is off (blocker for any install)

- Rule: every public app must have an IP allowlist by Nov 20, 2026, 11:59pm ET. Without one the app is "removed from the Shopify App Store and blocked from new installs". **[V]** shopify.dev changelog "IP allowlists are now required for public apps"
- Ours: "IP allowlist: Disabled". **[V]** Dev Dashboard > Mobius Digital > Settings
- Whether this already blocks an app that is still in review: **[NV]**, the changelog does not say. Treat it as yes.
- Our calls to Shopify come from Cloudflare Workers, which have no fixed address. Shopify's answer for that case: "allow your hosting provider's ASNs and list the countries your app runs in". **[V]** same changelog. Cloudflare's network number is AS13335: **[NV]** from memory, confirm with the "Run test" button, which checks the list against the last 30 days of real traffic.
- Two workers call Shopify with this app's tokens: profit (`pw/worker.js:261, 290, 1014`, `pw/shopifyapp.js:45`) and account-health (`ah/shopifywrite.js:27`). Both are Cloudflare, so one entry covers both.

**Fix (Cole, in the dashboard, about 10 minutes):** Dev Dashboard > Mobius Digital > Settings > IP allowlist > Manage > add the Cloudflare ASN and United States > Run test > turn on Enforcement > Save. Not code.

### 2.3 Tokens never expire (blocker, rule 3.1.2)

- Rule, quoted: "Public apps must use expiring offline access tokens for the GraphQL Admin API and REST Admin API." "Non-expiring offline access tokens aren't permitted." **[V]** shopify.dev App Store requirements 3.1.2
- New public apps since April 1, 2026; every public app by Jan 1, 2027; from April 1, 2027 old tokens get a 403. **[V]** shopify.dev changelog (three posts). Our app was created Aug 23, 2026, so it has been under this rule from day one. **[V]** Dev Dashboard > Settings "Created August 23, 2026"
- Our code asks for the old kind:
  - `pw/worker.js:1960-1963` the install trade sends `client_id, client_secret, code` and no `expiring: 1`
  - branch `shopifyapp.js` `exchangeToken` (PR #260) also has no `expiring: 1`
  - `profit/worker/schema.sql:73-81` table `p_shopify` has nowhere to keep a refresh token or an expiry time
  - nothing anywhere refreshes a token
- Whether the reviewer flagged this: **[NV]**. It is a written requirement, so assume it is one of the two.

**Fix (code, about a day with tests):**
1. Add `expiring: 1` to both token requests.
2. Add columns to `p_shopify`: `refresh_token`, `expires_at`, `refresh_expires_at`. Save all four values from Shopify's answer.
3. One function, `shopToken(env, shop)`, that returns a good token and refreshes it a few minutes before it runs out. Every reader goes through it instead of reading the column: `pw/shopifyapp.js:40`, `pw/worker.js:299`, `pw/worker.js:2599`, `ah/shopifywrite.js:23`. The account-health worker shares the database, so it needs the same function or a call into the profit worker.
4. The dev store's existing token can be swapped for an expiring one in code (Shopify gives a one-call migration). No reinstall.
The exact refresh request is on shopify.dev's token exchange guide; I did not open that page: **[NV]**.

### 2.4 The screen may break the "no agency" rule (likely one of the 2 issues)

- Rule 1.1.14, quoted: "Apps that connect merchants to agencies and freelancers cannot be distributed through the Shopify App Store." **[V]**
- Our screen:
  - `pw/shopifyapp.js:96` "Mobius Digital is the agency that runs your ads; this is the same view our team works from."
  - `pw/shopifyapp.js:98` button "Talk to Mobius Digital"
  - `pw/shopifyapp.js:119` that button opens an email to cole@
- A reviewer on a test store sees a small sales report plus a button to contact an agency. That reads as lead generation.
- Whether it was flagged: **[NV]**.

**Fix (small):** remove the agency sentence and the contact button. Say what the app does for the store: "Sales, orders and products, read live from Shopify." Support contact belongs in the listing's support field, not in the app.

### 2.5 More access than the app shows a use for (rule 3.2)

- Rule, quoted: "Your app must request only the access scopes that are necessary for your app to function properly." Shopify may ask for proof. **[V]**
- We ask for `write_products` and `write_discounts` (`profit/shopify.app.toml:52`, `pw/worker.js:236`). The screen a reviewer sees only reads. The writes are used by the Strategist from inside Locus (`ah/shopifywrite.js`), which a reviewer never sees. `read_customers` and `read_reports` are also invisible on that screen (they feed the cohort sync at `pw/worker.js:1013-1061`).
- Whether flagged: **[NV]**.

**Fix:** either explain each scope in the testing instructions in one line each, or move the two write scopes to `optional_scopes` (`profit/shopify.app.toml:53`) so a store grants them only when Locus first needs to change something. The second is what Shopify recommends ("Use optional scopes where not all merchants need them"), and it also lowers the ask on install.

### 2.6 Smaller code problems (fix in the same pass)

| # | Where | Problem | Fix |
|---|---|---|---|
| a | `pw/shopifyapp.js:30` | A session token with no expiry time is accepted (`if (claims.exp && ...)`). Shopify always sends one, so this only matters for a forged token signed with our secret, but the check should be strict | Reject when `exp` is missing |
| b | `pw/worker.js:2002` | `shop/redact` deletes the token row only. The store's rows in `p_store_view`, `p_cohorts` and `p_oauth_state` stay | Delete those by shop too. Shopify expects everything about the shop gone |
| c | `pw/worker.js:2004-2007` | `customers/redact` and `customers/data_request` do nothing, which is correct today because no Shopify customer data is stored. The day Shopify orders are pulled into Locus (round 4 plan, stage 1) this becomes a real gap | When that build starts, make `customers/redact` delete that customer's orders, and `data_request` post to Cole |
| d | `pw/worker.js:1939` | Install codes in `p_oauth_state` are never cleaned up if the store never comes back, and a code never times out | Delete rows older than 10 minutes on each install, and reject older ones in the callback (`:1956`) |
| e | `pw/shopifyapp.js:126-137` | Opening `/shopify/app` with no shop in the address shows the report page, which then says "Could not load. Try Refresh." forever. Rule 2.1.3 wants a working screen however the app is opened | Show one plain line: "Open this app from Apps in your Shopify admin." |
| f | `pw/worker.js:229` and `profit/CLAUDE.md` | Comments still say "Non-embedded" and "use_legacy_install_flow must be TRUE". Both are out of date and are how the wrong code got redeployed | Correct them when PR #260 merges |
| g | `pw/worker.js:2561, 2570` | The install link is built from the Triple Whale shop. A brand with no Triple Whale (VetriPaws, Dental Fresh, SpeedIn) cannot be sent a link at all | Add a store address field per brand (already called out in round 4) |
| h | `pw/worker.js:2561` | Once the app is on managed install, our own `/shopify/install?shop=` link is the wrong front door. Rule 2.3.1: installs must start "only on Shopify services" | Use the listing link (limited visibility) as the link we send clients |

### 2.7 What is right (checked, no action)

| Requirement | Result | Proof |
|---|---|---|
| Three compliance webhooks declared | Yes | **[V]** `profit/shopify.app.toml:36-46` |
| Bad webhook signature returns 401 | Yes, all 4 addresses, and with no signature at all | **[V]** live probe today |
| Webhook signature checked on the raw body, constant-time compare | Yes | **[V]** `pw/worker.js:330-355, 1989-1992` |
| Install callback checks Shopify's signature and a single-use code tied to the shop | Yes. Bad signature returns 401 | **[V]** `pw/worker.js:1954-1958`, live probe |
| Shop name format checked before any redirect | Yes | **[V]** `pw/worker.js:1935, 1953` |
| Session token: signature, app, shop, start time checked | Yes | **[V]** `pw/shopifyapp.js:20-36` |
| No cookies, no browser storage in the embedded page | Yes | **[V]** `pw/shopifyapp.js:83-121` |
| Page can only be framed by the shop and admin.shopify.com | Yes | **[V]** live probe header |
| Uninstall clears the token | Yes | **[V]** `pw/worker.js:1997-1999` |
| Valid HTTPS certificate | Yes (Cloudflare) | **[V]** live probe |
| Billing | App is free, nothing to build | **[V]** `docs/shopify-app-review-2026-10-18.md`. Listing set to "Free to install": **[NV]** |
| Protected customer data | Requested, reason "Analytics", no name / email / phone / address ticked, 9 of 9 questions answered, status "In review" | **[V]** Partner Dashboard > Protected customer data access |
| Listing text, screenshots, demo video (rule 4.5.3 wants a screencast) | Not stored in the repo | **[NV]** |

---

## 3. The order to do it in

Today or tomorrow, Cole, 15 minutes:
1. Open "View feedback" (link in section 1). Paste the 2 issues to Claude. Everything below gets re-ranked once we can read them.
2. Turn on the IP allowlist (2.2).

Before Monday Nov 30:
3. Answer the reviewer in the dashboard so the 14 days stop. If the fixes are not live yet, say so in one honest line ("fixes in progress, resubmitting the week of Dec 1"). Whether a reply alone stops the clock or only "Submit fixes" does: **[NV]**. Worst case the app is paused and has to be submitted again, which costs days, not the app.

First week of December, one pull request:
4. Rebase and merge PR #260. Add expiring tokens (2.3). Rewrite the screen copy (2.4). Sort the scopes (2.5 and section 4). Fix 2.6 a, b, d, e, f.
5. Deploy the worker, then `shopify app deploy` from the merged `main`, install on the Quickstart dev store, uninstall, install again.
6. Update the testing instructions with one line per scope. Press "Submit fixes".

Shopify tells partners not to change how an app works while it is in review ("avoid making functionality changes that could break your app"). **[V]** Nov 15 mail. That is one more reason to do all of it in one go, then resubmit.

---

## 4. The scopes

Today: `read_orders, read_customers, read_products, read_reports, write_products, write_discounts`. **[V]** `profit/shopify.app.toml:52`

| Scope | Add now? | Why | Proof |
|---|---|---|---|
| `read_all_orders` | **Yes, and start it first** | Orders older than 60 days. LTV is impossible without it. It is not a line in the config only: it is a separate request to Shopify with a written reason. Ours has never been sent, the button still says "Request access" | **[V]** Dev Dashboard > Settings > Access requests > Read all orders. Rule 3.2.1: the app "must demonstrate the need for this scope" |
| `read_inventory` | Yes | Stock, and cost per item | Cost per item sits behind this scope: **[NV]** (carried over from round 4, still not checked on a store) |
| `read_returns` | Yes | Refund and return detail | **[V]** listed in round 2 research |
| `read_discounts` | **No need** | `write_discounts` already includes reading them | **[NV]** Shopify's general rule that a write scope includes its read; not re-opened today |
| `read_customer_events` | **Not yet** | Only needed for a pixel of our own. The app has no pixel. Asking for it with nothing to show breaks rule 3.2 | **[V]** shopify.dev web pixel guide (round 4); **[V]** no `extensions` folder in `profit/` |
| `write_pixels` | **Not yet** | Same. Add both the day the pixel ships, as optional scopes | same |

**Does adding scopes restart the review?**
- The review is already sent back. A resubmission is coming whatever we do. So adding the three "yes" rows costs nothing extra right now. This is the cheapest moment there will ever be. **[V]** dashboard state
- Whether a scope change on its own restarts a review that is in the queue: **[NV]**. Shopify's requirement pages do not say. The Nov 15 mail only says to avoid changes that could break the app and to withdraw and resubmit for listing edits.
- "Read all orders" and "Protected customer data" are reviewed separately from the app review, each on its own clock. **[V]** they are separate rows with their own status in the dashboard. How long "Read all orders" takes: **[NV]**.
- After any store has installed, a new required scope means that store's owner must approve again. Zero client stores have it today, so nobody is asked twice. **[V]** round 3
- Round 4 said "ask for all of them now, in one go". I disagree for the two pixel scopes: a reviewer who sees pixel access and no pixel will send it back a third time.

Email for matching one shopper across devices (round 4, stage 2) is NOT in the current data request: Email is unticked. **[V]** dashboard. Leave it unticked until the pixel build is real. Ticking it raises the bar of the data review.

---

## 5. The faster route: an app per store

### What changed in 2026 (this is why the old advice is wrong)

- The old way, "Develop apps" inside a store's admin with a token you copy once, cannot be used for new apps since Jan 1, 2026. **[V]** Shopify community announcement, found by search today
- The way that works now: an app made in the Dev Dashboard **of the organisation that owns the store**. It gets a Client ID and a Client secret. Locus trades those for a 24-hour token whenever it needs one. No review. **[V]** shopify.dev client credentials page: "The client credentials grant only works when the app and the store belong to the same Shopify organization." Token life: 86,399 seconds.
- Such an app is outside the IP allowlist rule: "Custom apps and apps that merchants create in the Dev Dashboard or the admin are not affected." **[V]** shopify.dev changelog
- Locus already does exactly this for Lucky, in the Supply engine: `supply/engine/src/worker.js:93-121`, secrets `SHOPIFY_CLIENT_ID_LUCKY` and `SHOPIFY_CLIENT_SECRET_LUCKY`. **[V]** code
- The other kind, an app Mobius makes in its own dashboard and installs on a client's store, is the worse choice now: since Nov 20 it needs an IP allowlist before it can be installed outside our organisation, and from Jan 1, 2027 one such app without a list "will block new installs for all apps in your organization". Mobius already has two of these that need the allowlist by Jan 1: "Viktor" and "[MD] Viktor - Ice and Gold". **[V]** Shopify mail to Cole, Nov 13, thread `1a1d748590b2b72e`. That is a separate to-do for Cole, whatever is decided here.
- Whether old-order access and customer data need Shopify's sign-off for a store's own app: believed no (the store is reading its own data). **[NV]**

### Steps for a store owner (about 15 minutes, on a call)

Screen names are from Shopify's docs and our own Lucky setup, not walked through today on a client store: **[NV]** for exact button labels.

1. Sign in at `dev.shopify.com` with the store OWNER login. A staff or collaborator login may not see the store's organisation: **[NV]**.
2. Apps > Create app > "Start from Dev Dashboard". Name it "Locus by Mobius Digital".
3. On the first version: leave the App URL as Shopify's default, turn "Embed app in Shopify admin" off.
4. In Access scopes, paste: `read_orders, read_all_orders, read_customers, read_products, read_inventory, read_reports, read_returns, read_discounts, read_locations`. Add `write_products, write_discounts` only for brands where Locus should be able to change prices and codes.
5. Press Release.
6. Home > Install app > pick the store > Install.
7. Settings > copy the Client ID and Client secret. Paste them into the Locus connect screen (to be built, below), never into Slack or email. VetriPaws already pasted a token in a Slack channel once; do not repeat that.

For Lucky none of this is needed: Cole owns the organisation and the app exists. Add the missing scopes to it, release, and the store asks Cole to approve once.

### What Locus has to change (about 2 to 3 days)

1. **Table.** `profit/worker/schema.sql:73` `p_shopify` gets `kind` ('public' or 'own'), `client_id`, `client_secret`, `expires_at`. Keep the secret out of every API answer (the integrations list at `ah/integrations.js:130` selects `access_token` today).
2. **One token function** for both kinds: `shopToken(env, shop)`. For 'own' rows it posts `grant_type=client_credentials` to `https://<shop>/admin/oauth/access_token` and caches the answer for a day. For 'public' rows it refreshes the expiring token (2.3). This is the same function 2.3 needs, so build it once. Copy the working version from `supply/engine/src/worker.js:93-121`.
3. **Every reader goes through it:** `pw/shopifyapp.js:40`, `pw/worker.js:299`, `pw/worker.js:2599`, `ah/shopifywrite.js:23, 171`, `ah/integrations.js:130`.
4. **A connect screen** in Settings > Connections: store address, Client ID, Client secret, a Test button that reads the shop name, then Save. New route beside `/api/connections` (`pw/worker.js:2549`). The `status` logic at `pw/worker.js:2565` already works once the row exists.
5. **Webhook signatures.** Each store's own app signs its webhooks with ITS secret, not ours. `validWebhookHmac` (`pw/worker.js:353`) uses the one global secret. It has to look up the secret by the shop header first. Without this, the uninstall notice from an own-app store is rejected and Locus keeps showing "connected" after the store removes it.
6. **Store address per brand** (2.6 g), so brands with no Triple Whale can be connected.
7. `matchAccount` (`pw/worker.js:374`) ties a store to a brand by the Triple Whale shop. The connect screen should set the brand directly instead.

None of this is wasted when the public app is approved: both kinds end up as a row in the same table behind the same token function.

### Which brands first

| Order | Brand | Why | What it needs |
|---|---|---|---|
| 1 | **Lucky Golf** | Cole owns the store and the app already exists. Zero client time. It is the test bed for "our numbers beside Triple Whale" | Add scopes to the existing app. Can start today |
| 2 | **VetriPaws** | No Triple Whale. Locus shows blank money pages and a false "0 sales" for it today | Store owner, 15 minutes |
| 3 | **Bonk** | Floyd asked for Amazon in the daily. About 35% of sales are Amazon orders inside Shopify | Floyd, 15 minutes |
| 4 | Dental Fresh, SpeedIn | No Triple Whale | After Synergy onboarding. Cole said on 11-20 Synergy is not ours yet, touch nothing |
| Later | Dartee, Grunk, Ice & Gold, Yak, Party Patch | Triple Whale already carries them | No rush. Ice & Gold: Fela runs her own account now |

Do not ask a client for this in Black Friday week. Lucky now, clients from Dec 2.

---

## 6. Not verified, in one place

1. **What the reviewer's 2 issues actually say.** The feedback page asked for Cole's Shopify password again. Sections 2.3, 2.4 and 2.5 are my best guesses at them, from Shopify's written rules.
2. Whether a reply stops the 14-day clock, or only "Submit fixes" does.
3. Whether the missing IP allowlist already blocks installs of an app that is still in review.
4. Cloudflare's network number (AS13335) and whether Shopify's "Run test" passes with it.
5. When the live worker went back to the old install code, and so whether the reviewer saw the old or the new behaviour.
6. Whether adding scopes on its own restarts a review. Not stated anywhere I read.
7. How long Shopify takes on a "Read all orders" request.
8. That `write_discounts` covers `read_discounts`, and that `read_inventory` is what unlocks cost per item.
9. The exact refresh request for an expiring token (the page that has it was not opened).
10. Dev Dashboard button names for a store owner, and whether a collaborator login can make an app for a client's store.
11. Whether a store's own app gets old orders and customer data with no Shopify sign-off.
12. Listing text, screenshots, demo video, pricing setting, testing instructions as they stand in the dashboard. Not in the repo, not opened.
13. The 2 to 3 day and 1 day sizes are estimates.
14. No test install was done. Nothing was run on a real store.

## Sources

- Gmail (read only): threads `1a1e03ff61bfa5b6` (Nov 15), `1a1e6ea4261f7a12` (Nov 16), `1a1cbdfd20280260` (Nov 11), `1a1d748590b2b72e` (Nov 13)
- Shopify dashboards (read only, Nov 24): Partner Dashboard > Mobius Digital > Distribution > App Store review; > Protected customer data access; Dev Dashboard > Mobius Digital > Settings; > Versions
- Live worker probes (Nov 24): `/shopify/app`, `/shopify/webhooks/*`, `/shopify/app/api/report`, `/shopify/callback`
- https://shopify.dev/docs/apps/launch/shopify-app-store/app-store-requirements
- https://shopify.dev/docs/apps/launch/app-requirements-checklist
- https://shopify.dev/changelog/ip-allowlists-are-now-required-for-public-apps
- https://shopify.dev/changelog/expiring-offline-access-tokens-required-for-public-apps-april-1-2026
- https://shopify.dev/changelog/migrate-to-expiring-offline-access-tokens-before-january-2027
- https://shopify.dev/docs/apps/build/authentication-authorization/migrate-to-expiring-offline-access-tokens
- https://shopify.dev/docs/apps/build/authentication-authorization/access-tokens/client-credentials-grant
- https://community.shopify.dev/t/starting-january-1-2026-you-will-not-be-able-to-create-new-legacy-custom-apps-this-will-not-impact-any-existing-apps/26798
- Repo: `profit/shopify.app.toml`, `profit/worker/src/shopifyapp.js`, `profit/worker/src/worker.js:226-356, 1925-2008, 2547-2620`, `profit/worker/schema.sql:73-90`, `account-health/worker/src/shopifywrite.js`, `account-health/worker/src/integrations.js:130`, `supply/engine/src/worker.js:93-121`, `docs/shopify-app-review-2026-10-18.md`, branch `claude/shopify-app-resubmit` (PR #260, open)
- Earlier rounds: `round4/tw-pixel.md`, `round4/integrations.md`
