# Round 12: what a sold product needs that nobody asked for

Written 2026-11-24. Read-only audit. Nothing in code was changed.

## The answer in six lines

1. Locus today is one agency's private tool. It works because every outside platform trusts Mobius as the account owner. The day an outside agency or brand signs in, that trust has to be earned again from each platform, in writing. That is the real blocker, not features.
2. Ten things block the first outside customer (section A). Four of them are waiting games with Meta, Google and Shopify that take weeks. Start those first.
3. There is no way to charge for the product. Stripe is wired only for Mobius retainers.
4. The legal pages describe an agency serving its clients. They do not describe software sold to strangers. Three statements in them are no longer true.
5. The repo is public and the website serves most of it. Client plans and the owner's notes are readable by anyone today.
6. The name "Locus" is crowded in software trademarks. Check it before spending on the brand.

## How to read this

- Status is one of: EXISTS, PARTLY, MISSING.
- Size: S under 2 hours, M under a day, L more. "Wait" means calendar time outside our control.
- VERIFIED means I read the code, the file, the live address or the source page. UNVERIFIED means it comes from general knowledge or a search summary and needs a second look.
- AH = `account-health/worker/src`. P = `profit/worker/src`. FE = `profit/`.
- Round 11 (`round11/settings-audit.md`) already lists the hard coded keys, Slack ids, templates and worker addresses. I point to it and do not repeat it.
- I am not a lawyer or an insurance broker. Legal, tax, trademark and insurance items say what to ask for, not what the answer is.

---

## A. Blocks the first outside customer

### A1. There is no tenant in the data model
- **Status:** MISSING. VERIFIED.
- **What:** The database has brands but no agency above them. No `org_id`, `tenant_id` or `agency_id` anywhere (grep over AH, P and `account-health/worker/schema.sql`: zero hits). One `settings` table holds one agency's settings. The team is "anyone with an email at one domain": `ALLOWED_DOMAIN = 'go-mobius-digital.com'` (AH/worker.js:7210, used at 7242). Roles are two, and anyone not listed is an admin (AH/worker.js:7270 to 7285). About 106 tables.
- **Why:** A second agency would share settings, the team list and every agency level screen with Mobius. Client isolation today is per brand only (`brandguard.js`). There is no wall between two agencies.
- **Fix:** Add an `org` table. Put `org_id` on brands, people, settings and every agency level table. Make the guard check org first, brand second. Brand edition = an org with one brand. Decide early: one shared database with `org_id`, or one D1 database per org. Per org is simpler to delete, export and back up, and D1 allows many databases.
- **Size:** L.

### A2. Meta: the whole product runs on one agency token
- **Status:** MISSING for outside customers. VERIFIED in code, VERIFIED on Meta's pages.
- **What:** Every Meta read and write uses one system user token, `META_TOKEN`, made inside Mobius's own Meta Business (AH/integrations.js:83, AH/wrangler.toml secrets note). Clients share their ad account to Mobius as a partner. The app "Mobius Tools" went Live on 2026-10-16 with no App Review and no Business Verification (owner's own note `meta-app-live.md`).
- **Why:** An outside agency cannot share its clients' ad accounts into Mobius's Business Manager, and should not. A product needs each customer to sign in with Facebook Login for Business and grant its own token. Meta then requires all of this:
  - Advanced Access for `ads_management`, `ads_read`, `business_management`, `pages_read_engagement`, `pages_show_list`, `pages_manage_metadata`, `catalog_management` (the list at AH/allwrite.js:32). Each one goes through App Review with a screen recording.
  - Business Verification of the company that owns the app.
  - Access Verification as a Tech Provider, because the app touches other businesses' data.
  - A Data Use Checkup every year. Miss the date and the app is switched off.
  - A privacy policy address and a data deletion address. Those two exist (`privacy/meta/index.html`, `privacy/meta/delete.html`).
- **Fix:** Start Business Verification now. Build the Facebook Login for Business flow and per org token storage. Record one clean video per permission. Ask only for permissions the product uses on screen; extra ones are the top reason for rejection. Put the Data Use Checkup date on the calendar.
- **Size:** L, plus Wait of 2 to 8 weeks (UNVERIFIED estimate).
- **Sources:** https://developers.facebook.com/docs/marketing-api/get-started/authorization , https://developers.facebook.com/docs/development/release/access-verification/ , https://developers.facebook.com/docs/development/release/tech-providers/ , https://developers.facebook.com/docs/resp-plat-initiatives/individual-processes/data-use-checkup

### A3. Meta and Google rules on mixing advertisers' data
- **Status:** Not checked by anyone. UNVERIFIED on the exact policy wording, VERIFIED that the feature exists.
- **What:** Some screens compare a brand to "accounts we run" (the Day check, AH/market.js; the owner's `client-isolation` note says it is agency only). Both Meta's Platform Terms and Google's Ads API policy limit using one advertiser's data for another advertiser. Inside one agency this is normal practice. In a product with many agencies it becomes a benchmark built from customers' data.
- **Why:** This is the kind of thing an App Review or a Google RMF audit asks about. It also has to be in the contract: customers must agree before their numbers feed any shared average.
- **Fix:** Keep every benchmark inside one org. If a cross customer benchmark is ever wanted, make it opt in, aggregated and written into the terms. Have the lawyer read Meta Platform Terms (ads data section) and Google Ads API policy (data use).
- **Size:** S to decide, M to enforce in code.

### A4. Google sign in project carries scopes that trigger a paid yearly security audit
- **Status:** PARTLY. VERIFIED in code. Scope classes partly UNVERIFIED.
- **What:** One Google Cloud project serves sign in, YouTube, Drive, Gmail send, Google Ads, Analytics, Search Console and Calendar. Scopes found in code: `adwords`, `analytics.readonly`, `webmasters.readonly`, `calendar.events`, `drive` (5 uses), `drive.readonly`, `gmail.send`, `youtube.upload`, `youtube.readonly`. Today several run as the owner through his own Workspace (for example `googleToken(env, OWNER, ...gmail.send)` at AH/mail.js:39). YouTube verification was sent to Google on 2026-10-22 (owner's note).
- **Why:** Outside customers must grant these themselves. Google then sorts scopes into sensitive and restricted. Restricted scopes that store data on a server need a CASA security assessment by a paid lab, redone every 12 months, about $500 to $4,500 and 2 to 6 weeks. `gmail.send` is sensitive (VERIFIED, Google FAQ). Full `drive` and `drive.readonly` are restricted (UNVERIFIED, from memory; confirm on the FAQ list). The rest are sensitive.
- **Fix:** Design CASA out. Use `drive.file` with the Google Picker instead of full Drive. Send product email through a mail service, not `gmail.send`. Keep the remaining sensitive scopes and go through normal verification with a demo video per scope. Split sign in (no scopes) from data connections so a stuck review never blocks log in.
- **Size:** M to change scopes, Wait 2 to 6 weeks per review.
- **Sources:** https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification , https://support.google.com/cloud/answer/13465431 , https://support.google.com/cloud/answer/13463817

### A5. Google Ads API: one manager account, one developer token
- **Status:** MISSING for outside customers. VERIFIED in code.
- **What:** Google Ads calls go through Mobius's manager account, `GOOGLE_ADS_MCC` in AH/wrangler.toml `[vars]`, with one developer token (AH/google.js:47). New clients get a link request from that manager account.
- **Why:** Another agency has its own manager account. It will not link its clients under Mobius. The product must let each org sign in with Google and use its own account tree, with Mobius's developer token. That needs Basic access at least (15,000 operations a day) and Standard access for real scale. Access levels are now granted to the Cloud project and need brand verification. Tools with Standard access that manage campaigns for others must meet Google's Required Minimum Functionality list.
- **Fix:** Check today's access level in the API Center. Apply for Standard. Build per org OAuth with `login-customer-id` taken from the org, not from a var.
- **Size:** L, Wait days to weeks.
- **Source:** https://developers.google.com/google-ads/api/docs/access-levels

### A6. Shopify: three statements in the privacy policy are now false, and there is no billing path
- **Status:** PARTLY. VERIFIED.
- **What is good:** The three mandatory compliance webhooks exist and check the signature (FE/shopify.app.toml webhooks block; P/worker.js:2019 for `shop/redact`, P/worker.js:389 deletes shop data). Managed install and token exchange are in. The app was sent for review 2026-11-15.
- **What is wrong:**
  1. `privacy/index.html` says the app has "four read-only permissions" and "We never write to it." The TOML now asks for six read scopes plus optional `write_products` and `write_discounts` (FE/shopify.app.toml, `scopes` and `optional_scopes`, dated 2026-11-24).
  2. The same page says the app "is not listed on the Shopify App Store and is not offered to the general public." It has been submitted to the App Store.
  3. It says "We do not store individual customer records." `survey_responses` stores `order_id`, `customer_id` and free text answers per response (AH/survey.js:45 to 46).
  4. No Shopify billing code exists (grep for `appSubscriptionCreate`, `recurring_application_charge`, `appPurchaseOneTime`: zero hits). Shopify says apps that bill off platform cannot be distributed through the App Store.
  5. `read_customers` and `read_orders` are protected customer data. Level 1 needs, among other things, a data agreement with the merchant and retention periods. Name, email, phone or address fields would add Level 2: encrypted backups, split test and production data, an access log, staff password rules, an incident response policy.
- **Why:** A reviewer reads the privacy policy against the scopes. A mismatch is a rejection. And once Locus is paid, a merchant who installs from the App Store must be charged through Shopify, or the app must be free there with the price explained. Which of those Shopify accepts for an agency tool is UNVERIFIED; ask Partner Support in writing.
- **Fix:** Rewrite the Shopify section of the policy today (S). Decide the billing shape before listing: Shopify Managed Pricing for the brand edition is the least code. Stay at Level 1 by never requesting name, email, phone or address fields.
- **Size:** S for the policy, M to L for billing.
- **Sources:** https://shopify.dev/docs/apps/launch/shopify-app-store/app-store-requirements , https://shopify.dev/docs/apps/launch/protected-customer-data , https://shopify.dev/docs/apps/build/compliance/privacy-law-compliance

### A7. No way to take money for the product
- **Status:** MISSING. VERIFIED.
- **What:** Stripe is used only to invoice a Mobius retainer during New client (AH/newclient.js:442 to 474, one product named "Mobius Digital retainer"; FE/CLAUDE.md:1152 to 1160). There are no plans, no trial, no seat or brand limits, no failed payment handling, no tax, no customer portal, no invoices for the product.
- **Why:** This is the product's cash register. Buyers also expect to upgrade, downgrade, cancel and download invoices without emailing anyone.
- **Fix:** Stripe Billing with Checkout and the hosted Customer Portal. One `plan` row per org with limits (brands, seats, AI spend). One entitlement check in the request guard. Stripe's built in retry and reminder emails cover dunning. Turn on Stripe Tax: 24 to 26 US states tax software as a service, the usual threshold is $100,000 of sales into a state, and California and Colorado are reported to start on 2027-01-01 (UNVERIFIED, two tax vendor blogs). EU and UK business customers need VAT ids collected (UNVERIFIED). Write the refund and cancellation rule into the terms.
- **Size:** L.
- **Sources:** https://taxcloud.com/blog/saas-sales-tax-by-state/ , https://www.anrok.com/saas-sales-tax-by-state

### A8. Terms, privacy policy and DPA are written for an agency, not for software
- **Status:** PARTLY. VERIFIED.
- **What:**
  - Terms (`legal/index.html`, dated 2026-10-20): "Locus is for Mobius Digital's team and for the brands Mobius Digital works with, under their services agreement." No price, no payment terms, no limit of liability, no acceptable use, no ownership of the software, no AI terms, no governing law, no uptime promise or its absence, no rule for ad spend mistakes.
  - Privacy (`privacy/index.html`, dated 2026-08-24): covers the Shopify app only. Nothing on Meta, Google, TikTok, Klaviyo, Slack, meeting recordings or AI.
  - DPA (`legal/data-processing-addendum.md`): Mobius is the processor and the client is the controller. In the agency edition the chain is brand (controller), agency (processor), Locus (sub processor). The DPA has no place for that. Its own footer says to have a lawyer confirm the transfer and audit clauses.
  - Sub processors named: Cloudflare, Slack, Anthropic, Triple Whale. The code also sends data to OpenAI, Google Gemini, ScrapeCreators, Fireflies, Asana, Frame.io, Higgsfield, Calendly, Stripe and Supabase (grep of outbound hosts in AH and P).
  - DPA section 3 says Mobius stores no customer level data. See A6 point 3 and B3.
- **Why:** The last change to software that can pause ads and change store prices needs a liability cap more than most. An outside agency will send these papers to its own lawyer. GDPR Article 28 needs a DPA with a full sub processor list. CCPA needs "service provider" wording. Meta, Google, TikTok and Slack reviews all open the privacy policy.
- **Fix:** One lawyer pass that produces: Terms of Service or MSA, a product privacy policy, a DPA with Standard Contractual Clauses and the UK addendum, a public sub processor page, an acceptable use policy, an AI addendum. Brief the lawyer with the data map from B3.
- **Size:** M of our time plus the lawyer. Wait 1 to 3 weeks.

### A9. The repo is public and the website serves it
- **Status:** A live problem. VERIFIED.
- **What:** `mobius-digital/mobius-tools` is public. The publish job copies the whole tree to the Locus site (`.github/workflows/publish-locus.yml`, the `rsync` step excludes only `.git`, `.github`, `node_modules`). I fetched these from the live site today and got 200: `/profit/CLAUDE.md`, `/DNS-MOVE-PLAN.md`, `/profit/worker/migrations/viktor/viktor_data.json` (503 KB of imported notes). The tree also holds client plans (`profit/plans/`), 34 season seed files with client offers and call notes, and per brand seed data.
- **What is fine:** A pattern scan of tracked files for live keys (Anthropic, Slack, Shopify, Google, Meta, Stripe, private keys) found none. The hits were image data, a fake token in a test, and prose. This was a pattern scan, not a full history scan. UNVERIFIED for git history.
- **Why:** Client plans in public break the confidentiality line in the DPA (section 6). A buyer's security review will find the repo in one search. Attackers get the full route list and every guard rule. There is also no licence file, so legally nobody may reuse it, but anybody may read it.
- **Fix:** Make the repo private. Move the front end to Cloudflare Pages or a paid GitHub plan that serves Pages from a private repo, and publish only the app folders. Move client seeds and plans out of the product repo. Run a history scanner (gitleaks or trufflehog) once and rotate anything it finds.
- **Size:** M.

### A10. Sign in and the master keys
- **Status:** PARTLY. VERIFIED.
- **What:**
  - Sign in is Google only (AH/worker.js:7249 to 7267). An outside team on Microsoft 365 cannot sign in.
  - A shared team password still opens everything: stored as an unsalted SHA-256 hash, minimum 6 characters (AH/worker.js:10847 to 10851, checked at 7326 to 7327). One `ADMIN_TOKEN` opens everything too (7322). If `SESSION_SECRET` is missing the session key falls back to `ADMIN_TOKEN` (7215 to 7218).
  - Sessions last 30 days and cannot be ended one by one. There is no session list and no sign out everywhere (7211 to 7238).
  - `/api/google-login` and the password check have no attempt limit (AH/worker.js:9691).
  - No 2FA of our own. It rides on the person's Google account. No SAML single sign on, no passkeys.
- **Why:** Buyers ask "can you force 2FA" and "what happens when someone leaves." Today the honest answers are "only if your Google does" and "their session lives up to 30 days unless the email is removed." A shared password and one master token fail any security questionnaire.
- **Fix:** Remove the shared password. Keep `ADMIN_TOKEN` for machines only and log every use. Add Microsoft sign in or email magic links. Add a `sessions` table so a session can be ended. Add an org setting "require Google or Microsoft sign in from our domain." SAML can wait for the first buyer who asks; use WorkOS or similar then.
- **Size:** M.

---

## B. Needed in the first month of paying customers

### B1. Audit log covers ads, not the product
- **Status:** PARTLY. VERIFIED.
- **What:** `activities` is Meta's own change history plus Locus writes (`account-health/worker/schema.sql`:55). It does not record sign ins, role changes, settings changes, a connection added or removed, a client invite, an export, or an admin token use.
- **Why:** Shopify Level 2 asks for an access log. SOC 2 asks for one. The first "who changed our goal" question from a customer needs one.
- **Fix:** One `audit` table: org, who, when, action, target, before, after, IP. Write to it from the guard for every non GET. Show it in Agency settings.
- **Size:** M.

### B2. Delete and export
- **Status:** PARTLY. VERIFIED.
- **What:** Shopify shop deletion works (P/worker.js:389). Meta deletion is "email us" (`privacy/meta/delete.html`). There is no "delete this brand everywhere" job and no export of any kind (grep for export routes: zero hits). Data sits in about 106 tables plus R2.
- **Why:** GDPR gives a right to erasure and to a copy. CCPA the same for California. The DPA promises deletion within 30 days. With 106 tables, a hand delete will miss some.
- **Fix:** A delete job that walks every table with `act_id` or `brand_id` and the brand's R2 prefix, and writes a receipt. An export that zips the same walk as CSV. One table per org makes both trivial (see A1).
- **Size:** M to L.

### B3. No map of the personal data held
- **Status:** MISSING. VERIFIED that the data exists.
- **What:** Personal data found in the schema, beyond the "aggregates only" the policies describe:
  - `survey_responses`: order id, customer id, free text answers (AH/survey.js:45).
  - `slack_msg`: every indexed Slack message with the sender's name (AH/slackindex.js:29 to 31).
  - `p_meeting` and Fireflies pulls: meeting records and transcripts (AH/meetings.js:56).
  - Signed agreements: signer name, email, IP address, browser (AH/contract.js:47).
  - Creators: names, avatars, earnings, Discord ids (AH/trybe.js:45, 1155).
  - Team and client logins: emails, Google photos (AH/worker.js:7265).
- **Why:** A privacy policy and DPA must match what is stored. Slack's Marketplace rules call apps that export or back up message data unsuitable, so the Slack index needs a clear purpose and a retention limit.
- **Fix:** One page: table, what personal data, whose, why, how long, who can see it. Then set retention (for example Slack text 12 months, transcripts 12 months) and add a nightly trim.
- **Size:** M.

### B4. Nobody is told when Locus itself breaks
- **Status:** MISSING. VERIFIED.
- **What:** No error tracking (grep for Sentry, Logpush, tail consumers, observability: zero hits). No `[observability]` block in either `wrangler.toml`. No uptime check on our own workers. Pulse (AH/pulse.js) watches Meta, Google and Shopify, not Locus. Cron results are written into a `settings` row (AH/worker.js:7333).
- **Why:** With one agency the owner notices. With customers, the customer notices first.
- **Fix:** Turn on Workers Logs (`[observability] enabled = true`). Add Sentry or a tail worker that posts errors to one Slack channel. Add an outside uptime check on both workers and the site. Publish a status page on its own domain. The Pulse code can feed it.
- **Size:** S to M.

### B5. Backups exist by default, restore has never been tried
- **Status:** PARTLY. UNVERIFIED on the account's settings.
- **What:** D1 keeps point in time history for 30 days on the paid plan (Cloudflare Time Travel; UNVERIFIED for this account). Nothing in the repo runs an export or a restore test (grep for backup and `d1 export` in workflows: zero hits). R2 files have no versioning set in config. Two apps share one database (P/wrangler.toml "SHARED database").
- **Why:** "When did you last restore from backup" is on every questionnaire. 30 days does not cover a slow corruption found later.
- **Fix:** Weekly `wrangler d1 export` to an R2 bucket with a lock. One restore drill per quarter into a scratch database, written down. Turn on R2 object versioning.
- **Size:** M.

### B6. Tests exist but nothing runs them
- **Status:** PARTLY. VERIFIED.
- **What:** 48 test files in `account-health/worker/`, 8 in `profit/`. `.github/workflows/` holds only two files: `deploy-workers.yml` and `publish-locus.yml`. The deploy job runs one test, the Ledger's, and only when the Ledger deploys (line 76). No workflow runs on pull requests. No lint. No `package.json` in either worker folder. Every push to main deploys straight to production. Non Ledger workers deploy with unpinned `wrangler@4`.
- **Why:** A bad merge reaches every customer in about a minute.
- **Fix:** Add `test.yml` on pull request that runs every `test-*.mjs`. Make deploy depend on it. Pin wrangler. Protect main.
- **Size:** S to M.

### B7. No staging, no feature flags
- **Status:** MISSING. VERIFIED.
- **What:** One environment. The code has a `STAGING === '1'` hook (AH/worker.js:8148 to 8150) but no `[env.staging]` in any `wrangler.toml`. Flags are one var, `IDEAS_BOT`. The front end ships by pushing to main.
- **Why:** With customers you need to try a change on yourself first, and to switch a feature on for one org.
- **Fix:** A staging worker pair and a staging database filled from the demo data. A `flags` JSON per org read by the guard and the front end. A written release rule: staging, then Mobius's org, then everyone.
- **Size:** M.

### B8. Product email is sent from the owner's Gmail
- **Status:** PARTLY. VERIFIED.
- **What:** All mail goes out through the Gmail API as "Cole Wetzler" (AH/mail.js:39 to 47). DNS today: SPF `v=spf1 include:_spf.google.com ~all`, a Google DKIM key is present, DMARC is `p=none; pct=90` (looked up 2026-11-24).
- **Why:** Invites, password links, invoices and alerts for strangers should not come from a person's mailbox, and Gmail has daily send limits. `p=none` means anyone can spoof the domain and nothing is blocked. Google and Yahoo require DMARC for bulk senders.
- **Fix:** A mail service (Postmark, Resend or Amazon SES) on a subdomain of the product's own domain, with its own SPF and DKIM. Move DMARC to `quarantine` after two weeks of clean reports. This also removes `gmail.send` from A4.
- **Size:** S to M.

### B9. AI: three gaps
- **Status:** PARTLY. VERIFIED in code.
- **Cost per customer.** Token cost is worked out in at least five places with prices typed in by hand (AH/boardauto.js:511, AH/buyerai.js:70, AH/checknow.js:275, AH/contract.js:123, AH/creative.js:102). There is no single usage table per brand or org and no cap. Models in use: Claude Opus, Sonnet and Haiku, plus OpenAI and Gemini. One customer who asks the Strategist all day sets the margin on their plan. **Fix:** one `ai_usage` row per call (org, brand, feature, model, tokens, cost) written by one shared call function, a monthly cap per plan, and a usage line in billing. Size M.
- **Prompt injection.** The Strategist reads ad text, Slack messages from clients, meeting transcripts, survey answers and web pages, and it holds tools that write: Meta, Slack, Locus routes (AH/strattools.js, AH/mcp.js). A search for any "treat this as data" guard found nothing (grep for untrusted, prompt injection, "not instructions": zero hits). A client message or a competitor's ad that says "pause all campaigns" is today just more text in the prompt. The saving grace is that most writes go through a proposal and an Apply button (AH/worker.js:8874). **Fix:** wrap every outside text in a marked block with a fixed warning, never let a write tool run without a human tap when outside text is in context, never let the model pick the brand or org (take it from the session), and log each tool call to the audit table. Size M.
- **Saying when AI wrote it.** Labels exist in a few places ("Drafted by Locus" AH/ideas.js:1732; "written by AI" FE/brand.js:2157; "drafted by AI" FE/newclient.js:214). Client reports with AI written commentary are not labelled across the board (UNVERIFIED for every surface). Meta and TikTok also have their own rules for labelling AI made ad creative (UNVERIFIED). **Fix:** one small "AI draft" mark used everywhere, a line in the terms, and a pass over the client facing pages. Size S to M.
- **Also:** The privacy policy says data is not used to train models. That holds for the paid Anthropic and OpenAI APIs. The Gemini key is described as a "Google AI Studio key" (AH/wrangler.toml secrets note); free tier AI Studio keys may be used by Google to improve its products (UNVERIFIED). Use a paid tier key.

### B10. Browser side security basics
- **Status:** MISSING. VERIFIED.
- **What:** Both workers answer any website: `Access-Control-Allow-Origin: *` (AH/worker.js:7195, P/worker.js:89). The live site sends no Content-Security-Policy, no HSTS, no frame rule (headers read from `locus.go-mobius-digital.com/profit/` today; it is GitHub Pages, which cannot set them). Scripts load from two public CDNs with no integrity hash (`integrity=` count in FE/index.html: 0; jsPDF, three.js, qrcode, modern-screenshot, lucide data).
- **Why:** The session token is a bearer token held by the page. Any injected script, or a changed CDN file, can take it and act as the user on live ad accounts.
- **Fix:** Limit CORS to the app's own origins. Host the front end where headers can be set (Cloudflare Pages) and add a CSP. Self host the five libraries or add integrity hashes. Add `/.well-known/security.txt` (404 today).
- **Size:** M.

### B11. Stored keys are plain text in the database
- **Status:** PARTLY. VERIFIED.
- **What:** Shopify access and refresh tokens sit in `p_shopify` (P/shoptoken.js:32). Klaviyo private keys sit in `p_br_doc` (AH/klaviyo.js:7 to 8). No encryption code exists in either worker (grep for encrypt, decrypt, AES-GCM: zero hits). Cloudflare encrypts D1 at rest, which meets Shopify Level 1.
- **Why:** Anyone with database read access, or one bad query, gets working keys to stores and email lists. Klaviyo's review asks for a secrets store.
- **Fix:** Encrypt token columns with AES-GCM using a key held as a worker secret. Rotate on a schedule.
- **Size:** M.

### B12. A promise with no plan behind it
- **Status:** MISSING. VERIFIED.
- **What:** The DPA promises breach notice within 72 hours (section 9). There is no written incident plan, no security contact address, no list of who to call.
- **Fix:** One page: how we find out, who decides, how we tell customers, how we rotate every key. A `security@` address.
- **Size:** S.

---

## C. Buyers will ask before they sign

### C1. A rival agency is being asked to hand over its clients' ad accounts
- **Status:** Not thought about. UNVERIFIED, judgment.
- **What:** The seller is itself an agency. Its staff hold a master token that opens every brand.
- **Why:** This is the first objection an agency buyer will raise, before price.
- **Fix:** Sell from a separate company. No Mobius staff access to another org's data without a logged, time limited support grant from that org. Say so in the terms and show it in the audit log.
- **Size:** M in code. The company setup is a lawyer and accountant task.

### C2. SOC 2
- **Status:** MISSING.
- **What:** Small agencies will not ask. Brands with a finance or IT team will send a security questionnaire, and bigger ones ask for a SOC 2 Type 2 report or a pen test.
- **Fix:** Now: a public security page that states the facts from B1 to B12 once they are true, plus short written policies (access, change, incident, vendor, backup). Later, when a deal needs it: SOC 2 Type 1 through Vanta or Drata, then Type 2. Rough cost $10,000 to $25,000 a year all in (UNVERIFIED).
- **Size:** S for the page, L for SOC 2.

### C3. Support, docs, changelog
- **Status:** PARTLY. VERIFIED.
- **What:** In app help exists: `helpModal` and a tour (FE/index.html:3389, 3400, 3930), plus an SOP page (FE/sop.js). There is no public docs site, no changelog (grep found only incidental hits), no support inbox other than the owner's email in the legal pages, no ticket history.
- **Fix:** A shared `support@` inbox with a help desk tool. A docs site built from the help text that already exists. A dated "What's new" list in the app. Slack's and Shopify's listings both require a support address.
- **Size:** M.

### C4. First run: checklist and empty states
- **Status:** PARTLY. VERIFIED.
- **What:** `onboard/` (agreement, connect, voice) and New client are built for Mobius signing a client, with Mobius's templates (round 11, item 12). A stranger who signs up sees no "connect Meta, connect store, set goal" list. v5 shows a Coming page on 95 of 113 routes (`profit/v5/STATUS.md`).
- **Fix:** A five step setup list per org and per brand that reads the real connection state. Every page needs an empty state that says what to connect.
- **Size:** M.

### C5. Demo mode
- **Status:** PARTLY. VERIFIED.
- **What:** A read only demo login pinned to made up data exists for the Shopify reviewer (P/worker.js:155 to 181, FE/assets/demo.sql). v5 has `?sample=1`.
- **Fix:** Turn it into a public demo org for sales calls and for every platform reviewer (Meta, Google, TikTok, Slack and Klaviyo all need a test login).
- **Size:** S to M.

### C6. Accessibility
- **Status:** PARTLY. UNVERIFIED on results.
- **What:** The front end has 771 `aria-` attributes, 94 `alt=`, `focus-visible` rules and reduced motion rules in three files. No audit has been run and there is no accessibility statement.
- **Why:** US buyers in the public sector and large companies ask for a VPAT. The EU Accessibility Act applies to some consumer services from June 2025; business software is mostly outside it (UNVERIFIED).
- **Fix:** Run axe on the ten main pages, fix contrast and keyboard traps, publish a short statement.
- **Size:** M.

### C7. Phone install
- **Status:** EXISTS. VERIFIED.
- **What:** Manifest, service worker and offline page are in place (FE/manifest.webmanifest, FE/sw.js, FE/offline.html). The name "Locus by Mobius Digital" and the description are typed into the manifest.
- **Fix:** Take name and icon from config for a white label or renamed product.
- **Size:** S.

### C8. Browser support
- **Status:** MISSING as a statement. UNVERIFIED on real coverage.
- **What:** No list of supported browsers. No build step, so the code runs as written. v5 was checked in headless Edge only (`profit/v5/STATUS.md`).
- **Fix:** State "last two versions of Chrome, Edge, Safari, Firefox." Test Safari on iPhone before each release.
- **Size:** S.

### C9. Slack app is built for one workspace
- **Status:** MISSING for outside customers. VERIFIED in code.
- **What:** One bot token, one signing secret and the owner's personal user token (`SLACK_USER_TOKEN`, AH/mcp.js:174, AH/worker.js:6024) serve everything. Round 11 lists the hard coded channel and user ids.
- **Why:** Each customer workspace needs its own install through Slack OAuth with public distribution on. A Marketplace listing is optional. It needs at least 5 active installs, a privacy policy, a support page, and a security review. Slack calls apps that export or back up message data unsuitable (see B3).
- **Fix:** OAuth install per org, tokens per org, no user token in the product.
- **Size:** L.
- **Source:** https://docs.slack.dev/slack-marketplace/slack-marketplace-app-guidelines-and-requirements/

### C10. Licences of bundled fonts and libraries
- **Status:** PARTLY. Licence names UNVERIFIED (from memory).
- **What:** No LICENSE file and no third party notices file in the repo. Fonts: Instrument Sans and Instrument Serif from Google Fonts (Open Font License, free for commercial use). The Studio also loads any Google font by name. Libraries from CDNs: lucide (ISC), jsPDF (MIT), three.js (MIT), qrcode-generator (MIT), modern-screenshot (MIT). Vendored: resvg as WebAssembly (AH/vendor/resvg_bg.wasm), licence unknown to me, check it.
- **Why:** All look fine to sell with. Two loose ends: licences ask for a notice, and loading fonts from Google sends each visitor's IP address to Google, which a German court fined a site for in 2022 (UNVERIFIED).
- **Fix:** Add a `THIRD-PARTY-NOTICES` file. Self host the two fonts.
- **Size:** S.

### C11. The name
- **Status:** Not cleared. VERIFIED that it is crowded, UNVERIFIED on legal risk.
- **What:** Live US marks include LOCUS ANALYTICS, a LOCUS mark for AI software as a service covering analytics and sales planning (registered October 2024), Locus Robotics in class 9, and Locus LP with many class 9 and 42 marks. A UK "Locus" software filing dates from March 2026.
- **Why:** A name used inside one agency draws no attention. A name on a pricing page does.
- **Fix:** A trademark lawyer's clearance search before a domain, logo or listing is bought. Have a second name ready. The product also needs its own domain; today it lives at `locus.go-mobius-digital.com` and on `workers.dev` addresses.
- **Size:** Lawyer, 1 to 2 weeks.
- **Sources:** https://trademark.justia.com/850/64/locus-85064346.html , https://trademarks.justia.com/979/15/locus-97915298.html

### C12. Insurance
- **Status:** Cannot be seen from the repo. UNVERIFIED.
- **What:** Software that can change ad budgets and store prices for strangers needs technology errors and omissions cover and cyber cover. General agency cover often excludes software sold to others.
- **Fix:** Ask the broker for tech E&O plus cyber, sized to the liability cap in the new terms.
- **Size:** A phone call, then a form.

---

## D. Later, when there are customers

| Item | Status | Where I looked | Note |
|---|---|---|---|
| TikTok ads API approval | PARTLY, VERIFIED | AH/tiktok.js:30, owner's note | App in TikTok review since 2026-10-20. Ads API is a separate TikTok for Business program. Posting uses `open.tiktokapis.com` (AH/socialpost.js:50); unaudited apps may be limited to private posts (UNVERIFIED). |
| Amazon Ads API | MISSING, VERIFIED | grep for Amazon ads hosts: none | Data comes through Triple Whale. Access needs an approved application; tool providers are reported to wait several weeks (UNVERIFIED). File it early, it is free. |
| Klaviyo app listing | Not needed yet, VERIFIED | AH/klaviyo.js:7 | A pasted private key is allowed for a private tool. A Marketplace listing needs OAuth, a disconnect button that revokes tokens, and 5 installs. |
| SAML single sign on, passkeys | MISSING | AH/worker.js:7208 on | Build when a buyer asks. |
| Database ceiling | UNVERIFIED | P/wrangler.toml | All brands, two apps, one D1 database. D1 has a size limit per database (10 GB on paid, UNVERIFIED). Per org databases remove the worry. |
| Triple Whale dependence | PARTLY | owner's notes | A customer without Triple Whale gets less. Check Triple Whale's API terms on use inside a resold product (UNVERIFIED). |
| Cookie banner | Not needed in the app | FE/index.html | No ad or analytics trackers seen in the app. A marketing site with trackers will need one in the EU and UK. |
| Uptime promise | MISSING | legal/index.html section 5 | "Provided as is" today. Decide: no promise, or 99.5 percent with credits. |

---

## E. Every item you listed, one line each

| Asked about | Status | Where looked | Section |
|---|---|---|---|
| Terms | PARTLY | legal/index.html | A8 |
| Privacy policy | PARTLY, three false lines | privacy/index.html | A6, A8 |
| Data processing agreement | PARTLY | legal/data-processing-addendum.md | A8 |
| GDPR and CCPA duties | PARTLY | legal/, privacy/, schema | A8, B2, B3 |
| Data deletion and export | PARTLY (Shopify only), export MISSING | P/worker.js:389, 2019; grep | B2 |
| Meta app review, business verification, data use checkup | MISSING | owner's note, AH/integrations.js:83 | A2 |
| Google OAuth verification, CASA | PARTLY | scope grep, owner's note | A4 |
| Google Ads API access level | UNVERIFIED level, single manager account | AH/google.js:47, wrangler vars | A5 |
| TikTok API approval | PARTLY | AH/tiktok.js:30 | D |
| Amazon Ads API approval | MISSING | grep | D |
| Shopify billing API | MISSING | grep | A6 |
| Shopify protected customer data | PARTLY | shopify.app.toml | A6 |
| Shopify compliance webhooks | EXISTS | shopify.app.toml, P/worker.js:2019 | A6 |
| Klaviyo directory rules | Not needed yet | AH/klaviyo.js | D |
| Slack directory rules | MISSING for others | AH/mcp.js:174 | C9 |
| Billing: Stripe, trials, limits, dunning, taxes | MISSING | AH/newclient.js:442 | A7 |
| SOC 2 | MISSING | whole repo | C2 |
| Audit log | PARTLY | schema.sql:55 | B1 |
| SSO and 2FA | PARTLY (Google only) | AH/worker.js:7249 | A10 |
| Password and passkey policy | Weak shared password, no passkeys | AH/worker.js:10847 | A10 |
| Backups and restore tests | PARTLY, no restore test | wrangler.toml, workflows | B5 |
| Status page | MISSING for Locus itself | AH/pulse.js | B4 |
| Error tracking | MISSING | grep, wrangler.toml | B4 |
| Uptime monitoring | MISSING | grep | B4 |
| Support desk and in app help | Help EXISTS, desk MISSING | FE/index.html:3389 | C3 |
| Docs | MISSING (public) | repo | C3 |
| Changelog | MISSING | grep | C3 |
| Onboarding checklist and empty states | PARTLY | onboard/, v5 STATUS.md | C4 |
| Demo mode | PARTLY | P/worker.js:155 | C5 |
| Email deliverability | PARTLY: SPF and DKIM yes, DMARC `p=none` | DNS lookup, AH/mail.js:39 | B8 |
| Accessibility | PARTLY, never audited | attribute counts in FE | C6 |
| Mobile install | EXISTS | manifest, sw.js | C7 |
| Browser support | No statement | v5 STATUS.md | C8 |
| Feature flags | MISSING | grep | B7 |
| Staging and release process | MISSING | wrangler.toml, AH/worker.js:8148 | B7 |
| Tests and CI | Tests EXIST (56 files), CI runs one | .github/workflows | B6 |
| Licences of fonts and libraries | PARTLY, no notices file | CDN grep, vendor/ | C10 |
| Business insurance | Not in repo | none | C12 |
| Trademark | Not cleared, crowded | web search | C11 |
| AI cost per tenant | MISSING | five cost sites | B9 |
| Prompt injection | MISSING guard | grep, strattools.js | B9 |
| Telling users AI wrote it | PARTLY | three labels found | B9 |

Things you did not list that I added: no tenant in the data model (A1), mixing advertisers' data (A3), the public repo served by the site (A9), plain text keys (B11), browser security headers and CDN scripts (B10), no personal data map (B3), no incident plan (B12), the rival agency trust problem (C1).

---

## F. Order of work

1. **This week, small and free:** fix the three false lines in the privacy policy (A6). Make the repo private and stop serving it (A9). Add CI on pull requests (B6). Turn on Workers Logs and an uptime check (B4). Remove the shared password (A10).
2. **Start the clocks:** Meta Business Verification (A2). Google Ads API Standard access (A5). Trademark search (C11). Lawyer for terms, privacy and DPA (A8). Ask Shopify Partner Support how an agency tool must bill (A6).
3. **Build while waiting:** tenant model (A1), then per org Meta and Google sign in on top of it (A2, A4, A5). Stripe Billing (A7). Audit log (B1). AI usage table and the injection guard (B9).
4. **Before the first invoice:** delete and export (B2), data map (B3), mail service and DMARC (B8), staging and flags (B7), restore drill (B5), security page (C2), demo org (C5).
5. **When a buyer asks:** SOC 2, SAML, Slack Marketplace, Klaviyo listing, Amazon Ads API.

## Sources

- Meta: https://developers.facebook.com/docs/marketing-api/get-started/authorization , https://developers.facebook.com/docs/development/release/access-verification/ , https://developers.facebook.com/docs/development/release/tech-providers/ , https://developers.facebook.com/docs/resp-plat-initiatives/individual-processes/data-use-checkup
- Google OAuth: https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification , https://support.google.com/cloud/answer/13465431 , https://support.google.com/cloud/answer/13463817
- Google Ads API: https://developers.google.com/google-ads/api/docs/access-levels
- Shopify: https://shopify.dev/docs/apps/launch/shopify-app-store/app-store-requirements , https://shopify.dev/docs/apps/launch/protected-customer-data , https://shopify.dev/docs/apps/build/compliance/privacy-law-compliance
- TikTok: https://developers.tiktok.com/doc/app-review-guidelines , https://ads.tiktok.com/help/article/marketing-api
- Amazon Ads: https://advertising.amazon.com/about-api , https://m.media-amazon.com/images/G/01/decassets/Amazon_Ads_API_onboarding_guide.pdf
- Klaviyo: https://developers.klaviyo.com/en/docs/klaviyo_app_listing_requirements , https://developers.klaviyo.com/en/docs/pass_your_app_review
- Slack: https://docs.slack.dev/slack-marketplace/slack-marketplace-app-guidelines-and-requirements/ , https://docs.slack.dev/slack-marketplace/slack-marketplace-review-guide
- Sales tax: https://taxcloud.com/blog/saas-sales-tax-by-state/ , https://www.anrok.com/saas-sales-tax-by-state
- Trademarks: https://trademark.justia.com/850/64/locus-85064346.html , https://trademarks.justia.com/979/15/locus-97915298.html

Web pages were read through search summaries, except the Shopify protected customer data page and the Google verification FAQ, which were fetched. Anything marked UNVERIFIED should be read at the source before money or a contract depends on it.
