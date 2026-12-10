# Locus fix list, round 12

Date: 2026-11-24. Built from the seven audits in this folder plus the second-pass verdicts on the security and backend findings. Read only. No code was changed.

## The answer in six lines

1. Three things are urgent and small: the assistant can read every client's store and email keys with one question, any teammate can make themselves the owner, and the repo plus the website publish client numbers to anyone.
2. Nothing on the urgent list needs an edit to a Black Friday file. One item (making the repo private) can take the live site down if done carelessly. See question 2.
3. Do not push this folder while the repo is public. It names the holes and the name shortlist.
4. The client wall is good. The team side, the sessions and the public links are the weak side.
5. Selling it is blocked by four waiting games (Meta, Google, Shopify, a lawyer), no tenant in the data, and no way to charge. Start the waiting games first.
6. Do not sell it as Locus. Halfturn or Sameside.

## How to read a line

- Each line: what to do, then Source (file and finding id), Size, BF, and a mark.
- Files: sec = security.md, back = backend.md, ed = editions.md, un = unthought.md, ca = competitors-agency.md, cn = competitors-analytics.md, nm = names.md.
- Size: S under 2 hours, M under a day, L more. "Wait" means calendar time outside our control.
- BF = does the fix touch live Black Friday code (desk.js, buyer.js, season.js, standing.js, standingimg.js, buyerlist.js, metawrite.js). "BF: yes" means do not start before Dec 1. "BF: no" means no edit to those files. I checked this by searching those files today for each pattern.
- VERIFIED = a second pass read the code and could not refute it, or the auditor read the line or page. UNVERIFIED = nobody confirmed it.
- Severities are the corrected ones from the verdicts. No finding was judged not real, so none was dropped. Several were lowered.
- AH = account-health/worker/src. PW = profit/worker/src. FE = profit/.

## 1. Fix before the team uses it

Real, small, and about access or leaks. All can ship this week.

- Make the assistant's SQL tool refuse p_shopify, p_studio_cfg, any token column, and SELECT * on p_br_doc (ask/engine.js:146-159 and :88-95, AH/strategist.js:1922). Today any teammate or a Slack DM can read every client's Shopify, Klaviyo and OpenAI keys. Source: sec finding 6 (verdict S3). Severity: critical until done. Size: S. BF: no. VERIFIED.
- Do not commit or push docs/locus-audit-2026-11-23/round12 while the repo is public. Source: sec finding 8, nm "What to do next" 2. Size: S. BF: no. VERIFIED.
- Delete PUT /api/password (AH/worker.js:10847-10853) and the shared password login in both workers (AH/worker.js:7326-7327, PW/worker.js:174-177). Any teammate can set it and become owner on every brand. Source: sec findings 1 and 3 (verdict S1), un A10. Severity: high. Size: S. BF: no. VERIFIED. Needs question 1 first.
- Make PUT /api/team owner only, and start a new guest with no brands (AH/worker.js:9825-9862). Needs a real "no brands" state, because an empty list means every brand today (brandguard.js:53). Source: sec finding 1 (verdict S1). Severity: high. Size: S to M. BF: no. VERIFIED.
- Stop treating a login with no email as the owner in /api/me and the "who &&" checks (AH/worker.js:9853, 9877-9878). Only ADMIN_TOKEN should stay nameless. Source: sec finding 1 (verdict S1). Size: S. BF: no. VERIFIED.
- Make sign out and removal real: a per-user "sessions valid after" stamp checked in both workers, and a removed list checked before the domain rule (AH/worker.js:7229-7246, PW/worker.js:115). Today a domain teammate cannot be removed and a copied token lives 30 days. Source: sec finding 4 (verdict S2). Severity: high. Size: S to M. BF: no. VERIFIED.
- Cut session life from 30 days to 7 (AH/worker.js:7211). Source: sec finding 4 (verdict S2). Size: S. BF: no. VERIFIED.
- Stop the website serving the whole repo. Change the publish job to copy app folders only (.github/workflows/publish-locus.yml, the rsync step). Today /profit/CLAUDE.md and a 503 KB client notes file answer 200 on the live site. Source: un A9. Size: S. BF: no edit to those files, but the list must still include every folder the live app loads, so test before the sale or do it Dec 1. VERIFIED.
- Make the repo private. It holds client margins, sale plans, ad account ids and two personal Gmail addresses, and git history keeps them. Source: sec finding 8 (verdict S5), ed F1, un A9, back B30. Severity: medium as an attack aid, high for client confidentiality. Size: S for the switch, M if the site has to move. BF: no edit, but GitHub Pages serves the live app from this repo, so see question 2 before flipping it. VERIFIED.
- Replace real client names (and check for real numbers) in the v5 sample files. Source: cn T15. Size: S. BF: no. It is inside profit/v5, so tell that build, do not edit from here. Names VERIFIED, numbers UNVERIFIED.
- Fail closed on the three hard coded signing-key fallbacks (AH/prodwork.js:621-624, AH/creative.js:36-40, AH/checkin.js:551-554) and on the Fireflies webhook (AH/meetings.js:280-295). Source: sec findings 5 and 13. Size: S. BF: no. VERIFIED.
- Delete the retired Meta share route. It still gives 180 days of spend and the brand's goals to anyone with an old link (AH/worker.js:9706-9725). Source: sec finding 9. Size: S. BF: no. VERIFIED.
- Close the public /api/auth-check. It tells a stranger whether a password is set and echoes part of the token (PW/worker.js:1766-1774). Source: sec findings 3 and 16. Size: S. BF: no. VERIFIED.
- Take the unauthenticated run record off /health (AH/worker.js:9372-9375). It can carry brand names and error text. Source: back B2 (verdict side note). Size: S. BF: no. VERIFIED.
- Honour the pf_worker override on localhost only (FE/index.html:2571; v5 config.js:47-48 is one line for the v5 build). Source: sec finding 17. Size: S. BF: no. VERIFIED.
- Add an integrity hash to the DOMPurify script on the snapshot page, or host it (FE/s.html:57). Source: sec findings 4 and 14 (verdict S2). Size: S. BF: no. VERIFIED.

## 2. Fix before any client sees it

Thirteen client invites are already out, so read this as "next, in this order".

Access and leaks

- Run the two-client isolation test against the live workers, and make the four brand-optional client rules brand-required (GET /api/overview, GET /api/hub/live, POST /api/daycheck, POST /api/read). Source: sec section 4. Size: M. BF: no. UNVERIFIED that anything leaks; never tested.
- Put limited teammates through the same rule table as clients. Today the per-brand limit checks one field and misses path ids, record ids and non-JSON bodies (AH/brandguard.js:716-720, PW/scenario.js:51-62). Source: sec finding 2. Severity: medium. Size: M. BF: no. VERIFIED.
- One share-link table with expiry, revoke and a "Shared links" screen. Most public links never expire, the report link opens three things, the scenario link is 40 bits (PW/worker.js:1906, PW/scenario.js:25-28). Source: sec finding 9. Size: M. BF: no. VERIFIED.
- Seal every stored token with AES-GCM and a worker-secret key: Shopify, Klaviyo, Clarity, OpenAI, Atria, TikTok, Meta page tokens, Discord (PW/shoptoken.js:81-87, AH/klaviyo.js:72, PW/studio.js:677, AH/atria.js:125). Source: sec finding 6 (verdict S3), back B30, un B11, ed B8. Severity: high for the at-rest part (the backend verdict says medium). Size: M to L. BF: no. VERIFIED.
- Wrap outside text (client Slack, ad text, transcripts, web pages) as data in the assistant's prompt, and never run a write tool without a human tap when outside text is present (AH/strattools.js, AH/mcp.js). Source: un B9. Size: M. BF: no. VERIFIED that no guard exists.
- Split ADMIN_TOKEN into three secrets (admin, session, link signing) and give the MCP door a named, expiring token per person (AH/worker.js:7215-7218, AH/mcp.js:57). Source: sec finding 5, cn T11. Size: M. BF: no. VERIFIED.
- Rate limits at Cloudflare on sign-in, /mcp and token routes, plus a per-link AI spend cap on the onboarding help and voice routes (AH/research.js:492-495, AH/voice.js:368-438). Source: sec finding 10. Size: M. BF: no. VERIFIED.
- A Content-Security-Policy on the app pages. Needs hosting that can set headers, since GitHub Pages cannot. Source: sec finding 4 (verdict S2), un B10. Size: M. BF: no edit, but a strict policy changes how desk.js, buyer.js and season.js pages run (74 innerHTML writes), so turn it on after Dec 1 or in report-only mode. VERIFIED.
- Narrow CORS from every site to the app's own addresses (AH/worker.js:7194-7198, PW/worker.js:89-91). Source: sec finding 11, un B10. Size: S. BF: no. VERIFIED.
- Draw snapshot pages in the same sandboxed frame as client report pages (FE/s.html:92-96, PW/snapshot.js:48-54). Source: sec finding 14. Size: M. BF: no. VERIFIED.
- Generic errors on public routes, detail in the log only (AH/worker.js:9725, PW/worker.js:1950). Source: sec finding 16. Size: S. BF: no. VERIFIED.
- Put a shared secret on GET /slack/owns (AH/worker.js:8211-8227). Source: sec finding 13. Size: S. BF: no. VERIFIED.
- A test that fails on a request value inside a built SQL string. No injection found today. Source: sec finding 15. Size: S. BF: no. VERIFIED on a sample.
- Fix three false lines in the Shopify privacy policy: "four read-only permissions", "not listed on the App Store", "no individual customer records" (privacy/index.html against FE/shopify.app.toml and AH/survey.js:45-46). The app is in review now. Source: un A6. Size: S. BF: no. VERIFIED.

Knowing when it breaks

- Turn on Workers Logs in both wrangler.toml files and add a public /api/heartbeat that fails when the hourly run is over 2 hours old, watched from outside. Also log the two silent 5-minute jobs (AH/worker.js:7982, 7984). Source: back B2 (verdict: medium-high), un B4. Size: S. BF: no (the catches are in worker.js, not in the buyer files). VERIFIED.
- Nightly database export to a private bucket, a copy or lock for the media bucket, and one tested restore. The audit said "turn on R2 versioning"; the verdict says R2 likely has none, so use a lock or a nightly copy. Source: back B29 (verdict: medium), un B5. Size: S for the export, M with the rest. BF: no. VERIFIED that nothing exists.
- A job-error table and a red count on the settings card, Slack only after 3 failed runs in a row, no person hard coded. Corrected: the Slack silence was the owner's own Nov 20 call, and Meta or Triple Whale data going stale is already reported. What stays silent is the attribution sync, which every ROAS reads. Source: back B1 (verdict: low to medium). Size: M. BF: no. VERIFIED. The "5 errors last night" figure is UNVERIFIED (a stale value).
- A start row and a row per job for the hourly run, and move the staleness check out of the run it checks (AH/worker.js:7989-8139, smoke.js:248). Source: back B3 (verdict: medium). Size: M. BF: no edit, but it rewraps the cron that runs the standing and buyer jobs, so ship after Dec 1. VERIFIED.
- Claim first, then post, on the "done today" flags, so a double cron cannot double post to a client channel or pay twice for a model call (AH/worker.js:8050-8052, 8108). Source: back B7. Size: M. BF: no edit, same cron caution, after Dec 1. Code path VERIFIED, double delivery UNVERIFIED.
- Two retries with back-off on outbound calls in the shared helper (AH/worker.js:250, 342-369). Source: back B4. Size: M. BF: no (leave metawrite.js's own calls alone until Dec 1). VERIFIED.
- Let failed queue jobs retry twice and add a dead-letter queue, after each job checks a job id before posting (wrangler.toml:35-39, AH/worker.js:7966). Source: back B6. Size: M. BF: no. VERIFIED.
- Add the missing index on tw_ad_attr (act_id, model, ad_id, date). Source: back B20. Size: S. BF: no. VERIFIED.
- Replace bare catches on data reads with a helper that returns a warning, so a failed read never shows as a real zero (PW/worker.js:559-561, PW/hub.js:95-96). Source: back B8. Size: L. BF: yes for the 94 catches inside buyerlist.js, metawrite.js and standing.js; do the other files first. Count VERIFIED, risk per site UNVERIFIED.
- Run the existing 56 test files on every pull request, pin wrangler, protect main. Source: un B6. Size: S to M. BF: no. VERIFIED.
- One shared folder for the access guard and the other rules copied between the two workers (brandguard.js, economics, paused-brand list). Source: back B31, ed A9. Size: M. BF: no. VERIFIED.
- One "AI draft" mark on every client-facing page that AI wrote. Source: un B9. Size: S to M. BF: no. UNVERIFIED for every surface.

## 3. Fix before selling to an outside customer

### Product

- Store data without Triple Whale: Shopify as the default source. Source: cn T2, ca B2, ed section 8. Size: L. BF: no. VERIFIED from round 3, not re-checked live.
- One setup wizard and a checklist on Home (connect store, connect ads, costs, goals, invite). Source: cn T3, ca A7, un C4, ed section 8. Size: L. BF: no. VERIFIED.
- A costs screen of Locus's own. Source: cn T4. Size: M after the Shopify source. BF: no. VERIFIED.
- Date range and compare picker in the v5 shell. Source: cn T5. Size: M. BF: no (v5 build). VERIFIED.
- Port Customers, Sales and Profit pages to v5; profit by product later. Source: cn T6. Size: M, then L. BF: no. VERIFIED.
- Hide any menu line with no page in a sold build. Source: ca B5. Size: S. BF: no (v5 build). VERIFIED.
- CSV download on every table, and email as a second way to get reports. Source: cn T7. Size: S and M. BF: no. VERIFIED for the profit side.
- Alerts each person picks, stored on the server. Source: cn T8. Size: M. BF: no. VERIFIED.
- Show "who says so" on every sales and ROAS tile, one sales-source setting per brand. Source: cn T12. Size: S. BF: no. VERIFIED.
- Show each connection's last sync to the brand owner. Source: cn T13. Size: S. BF: no. VERIFIED.
- "Typical" line from the published benchmark table, and calendar marks on charts. Source: cn T9, T10. Size: S each. BF: no. VERIFIED.
- White label level 1 (logo and colour), then level 2 (custom domain, own sender, no "by Locus"). Source: ca A2. Size: M, then L. BF: no. VERIFIED.
- Let an agency choose which menu lines each client sees. Source: ca A4. Size: M. BF: no. VERIFIED.
- Report sections on or off, day and time, sender, and one screen of every scheduled send. Source: ca A5. Size: M. BF: no. Cites VERIFIED, "no other option exists" UNVERIFIED.
- Agency money from the agency's own Stripe, not the owner's private ledger (AH/agency.js:12-16, AH/newclient.js:480-484). Source: ca A8, ed C4. Size: M, L with per-agency Stripe. BF: no. VERIFIED.
- Workload from Locus's own tasks, not only Asana. No timesheets. Source: ca A9. Size: M. BF: no. VERIFIED.
- The season menu line comes from the active season, not a typed "Black Friday". Source: ca A10, cn T14. Size: S. BF: no (it is v5 menu.js, not season.js). VERIFIED.
- Brand edition: an edition flag, a brand owner role, the six agency-only pages in the brand menu, and an edition word table. Source: ca B3, B4, B7, ed E1 and section 7. Size: M each. BF: no. VERIFIED.
- Each account connects its own Atria or Foreplay. Source: ca B6. Size: M. BF: no. VERIFIED.
- Product name from one setting, so the rename is one line. Source: nm L3. Size: S in v5, L later. BF: yes if done in the old app (the name is typed in standing.js, metawrite.js, desk.js, season.js, buyer.js); do it in v5. String count UNVERIFIED.
- Product mail from a mail service on the product's own domain, and move DMARC off p=none (AH/mail.js:39-47). Source: un B8, ed C5. Size: M. BF: no. VERIFIED.
- Audit log for sign-ins, roles, settings, connections, invites and exports. Source: un B1. Size: M. BF: no. VERIFIED.
- Delete-a-brand job with a receipt, and an export. Source: un B2, back B28. Size: M to L. BF: no. VERIFIED.
- One page mapping the personal data held, then retention and a nightly trim (Slack text, transcripts, order rows). Source: un B3, back B28. Size: M. BF: no. VERIFIED.
- Staging workers, a staging database and flags per org. Source: un B7. Size: M. BF: no. VERIFIED.
- A second way to sign in (Microsoft or emailed link). Source: un A10, ed section 8. Size: M. BF: no. VERIFIED.
- Support inbox, public docs from the existing help text, dated "What's new", a public demo org, an incident page and security@ address, a security facts page. Source: un C3, C5, B12, C2. Size: S to M each. BF: no. VERIFIED.
- Accessibility pass on the ten main pages, a browser support line, a third-party notices file, self-hosted fonts. Source: un C6, C8, C10. Size: M, S, S. BF: no. Results UNVERIFIED.

### Tenant model

- Step 1: an org table with one row for today's agency, and org_id (defaulted) on brands, the 14 unscoped tables and the calendar tables. Source: ed B1 and section 10 step 1, back B22 (verdict: high as a blocker, no live bug), un A1. Size: S. BF: no. VERIFIED.
- Step 2: real tables for people (user, member, client login, invite, grant), filled from the four JSON blobs in settings. Source: ed A6, sec finding 12. Size: M. BF: no. VERIFIED.
- Step 3: one request context, sign-in from the member table, a session that carries user and org; remove the hard coded domain and owner email (AH/worker.js:7210, PW/worker.js:103, brandguard.js:34-35). Source: ed A1, A2, A3, sec finding 12, back B32. Size: M to L. BF: yes for the owner email in metawrite.js and standing.js; leave those two until Dec 1. VERIFIED.
- Step 4: scoped settings (org, brand, member) and one credential store. Source: ed B2, B8. Size: L. BF: yes for buyerlist.js and standing.js, which read settings 41 times; keep read-new-then-old so they need no edit before Dec 1. VERIFIED.
- Step 5: a second org holding the demo brand and a test that calls every route as that org. No paying tenant before it passes. Source: ed section 10 step 5. Size: L. BF: no. VERIFIED design.
- Step 6: six roles and per-person tools on every route; an untagged route is refused. The agency audit says five roles; pick one list. Source: ed A5 and sections 5 and 6, ca A3, sec finding 12. Size: L. BF: no. VERIFIED.
- Each tenant's own platform credentials in place of one agency token for Meta, Triple Whale, Google, Slack, Asana, TikTok and Atria (101 uses in 22 files). Source: sec finding 7 (verdict S4: medium today, blocker for selling), back B26 (verdict: medium today), ed C1, C7, un A2. Size: L. BF: yes (metawrite.js holds the Meta token and the Google delegation, standing.js the Slack token). Start with the meta() and Triple Whale helpers in worker.js; touch the two files after Dec 1. VERIFIED.
- Key the Meta back-off by credential, not one global row (AH/worker.js:325-340). Today's global row is correct for one shared token. Source: back B5, B26 verdict. Size: S. BF: no. VERIFIED.
- Slack ids typed in code become org settings. Source: ed C3. Size: S each. BF: yes for AH/standing.js:321, AH/buyerlist.js:49 and FE/buyer.js:919; the other 13 lines are free to change. VERIFIED.
- Brand ids that decide behaviour become brand settings (PW/season.js:60-67 and 490-497, AH/ideas.js, AH/lucky.js). Source: ed D1. Size: M. BF: yes (season.js). VERIFIED for season.js, the rest UNVERIFIED.
- Take one client's embedded sign-in out of the access guard (brandguard.js:37, 95-103). Source: ed A7. Size: M. BF: no. VERIFIED.
- Time zone from the org, brand and member, not Central (93 hits in 47 files). Source: ed section D, back B32. Size: L. BF: yes (24 hits across desk.js, buyerlist.js, metawrite.js, buyer.js, standing.js, season.js). VERIFIED.
- New brands get a random id; slug and ad-account links unique per org, not system wide. Source: ed B3, B4. Size: S and M. BF: no. VERIFIED.
- Org check on every route that serves a stored file; new orgs write under their own path. Source: ed B7. Size: M. BF: no. Which routes check today is UNVERIFIED.
- No free SQL for the assistant across a shared database. Source: ed B9. Size: L. BF: no. UNVERIFIED how a limited teammate's query is narrowed today.
- No seller staff access to another org without a logged, time-limited grant from that org. Source: un C1. Size: M. BF: no. Judgment, UNVERIFIED.
- Ledger and Supply behind a feature flag, on for today's org only. Source: ed C4. Size: S. BF: no. VERIFIED.
- All tables from one numbered migrations folder, applied on deploy. Corrected count: about 45 tables exist only in running code and 2 (tw_ad_attr, ad_creative) have no definition anywhere. Source: back B19 (verdict: medium). Size: M for the first dump, L in full. BF: yes for the table-creating code inside buyerlist.js and metawrite.js; leave it until Dec 1. VERIFIED.
- Cron only queues one message per brand per job. Measured 2,360 of 10,000 calls an hour at 12 brands; the wall is near 60. Source: back B17 and B23 (verdict: medium today, high for many brands), ed B10. Size: L. BF: no edit, but it changes how the standing and buyer jobs are run, so after Dec 1. Cheap first step (S): rotate the four nightly loops so the same brands do not always lose. Code VERIFIED, the measured numbers UNVERIFIED by the second pass.
- Home builds from grouped queries and a wide brand-per-day table, paged at 50 brands; stop building brands the caller cannot see (PW/worker.js:2175-2276, :468). Source: back B15 and B16 (verdict: medium, blocker for many brands only). Size: M, L with paging. BF: no. VERIFIED. "Killed by the call cap" is UNVERIFIED.
- "Today" from a snapshot row, not a live Triple Whale call per brand. First step: a 2 to 5 minute memo on /api/hub/live (PW/hub.js:115-123). Source: back B9 (verdict: medium). Size: S, then M. BF: no. VERIFIED.
- Platform pages read snapshot rows written on a schedule; move the cost-health refresh off page opens. Source: back B10, B11. Size: L and S. BF: no. Partly VERIFIED.
- A cache table with expiry in place of 42 MB of cache rows in settings, and a per-brand server cache that one write does not wipe. Source: back B13, B12, B21. Size: M each. BF: no. VERIFIED.
- AI use recorded per call per org, with a monthly allowance. Source: un B9, ed A8, ca A11. Size: M. BF: no. VERIFIED.
- Cookie sessions and public pages on a separate address from the app. Source: sec finding 4 (verdict S2). Size: L and M. BF: yes for the cookie move (buyer.js, desk.js, season.js and buyerlist.js read the browser token store); after Dec 1. VERIFIED.
- Move the two big data files out of the worker bundle. Source: back B27. Size: M. BF: no. Sizes VERIFIED, start time not measured.

### Legal and platform approvals

Start these first. They are weeks of waiting, not building.

- Meta: Business Verification, Tech Provider access check, App Review per permission, yearly Data Use Checkup on the calendar. Source: un A2. Size: L plus Wait 2 to 8 weeks. BF: no. VERIFIED need, wait time UNVERIFIED.
- Google sign-in project: drop full Drive (use drive.file) and gmail.send so no paid yearly security audit is needed, then verify the rest. Source: un A4. Size: M plus Wait 2 to 6 weeks per review. BF: yes for the Drive scope, which metawrite.js:40-41 asks for; after Dec 1. Scope classes partly UNVERIFIED.
- Google Ads API: check today's access level, apply for Standard, sign-in per org. Source: un A5. Size: L plus Wait. BF: no. VERIFIED in code, level UNVERIFIED.
- Shopify: ask Partner Support in writing how a paid agency tool must bill; stay at protected data Level 1 by never asking for name, email, phone or address. Source: un A6, ed C6. Size: S to ask, M to L to build. BF: no. UNVERIFIED answer.
- One lawyer pass: terms, product privacy policy, data agreement with the brand, agency, Locus chain, full sub-processor list (the code sends data to about 10 more companies than the policy names), AI terms, a liability cap. Source: un A8. Size: M of our time plus Wait 1 to 3 weeks. BF: no. VERIFIED.
- Keep every "accounts we run" comparison inside one org; a shared benchmark is opt-in and in the terms. Source: un A3. Size: S to decide, M in code. BF: no. Policy wording UNVERIFIED.
- Trademark lawyer search on the picked name, then file in classes 9 and 42. Register the cheap domains the same day. Source: nm, un C11. Size: S plus a lawyer, 1 to 2 weeks. BF: no. First screen VERIFIED, legal risk UNVERIFIED.
- Slack app installable by any workspace, token per org, no personal user token. Source: un C9, ed C2. Size: L. BF: yes (standing.js posts with the shared token); after Dec 1. VERIFIED.
- Technology errors and omissions cover plus cyber cover. Source: un C12. Size: a phone call. BF: no. UNVERIFIED.
- A paid Gemini key, and a read of Triple Whale's terms on use inside a resold product. Source: un B9, un D. Size: S each. BF: no. UNVERIFIED.
- File the TikTok and Amazon ads applications early. They are free. Source: un D. Size: S plus Wait. BF: no. UNVERIFIED wait.

### Billing

- A plan on the org (edition, brands included, AI allowance, white label level, trial end), a "Plan and billing" tab, Stripe Billing with the hosted portal, and one limit enforced: adding a brand over the count. Source: un A7, ca A6, cn T1. Size: M for the tab and limit, L in full. BF: no. VERIFIED that nothing exists.
- Stripe Tax on, VAT ids collected, refund and cancel rule in the terms. Source: un A7. Size: S to M. BF: no. Tax rules UNVERIFIED.
- Price per brand with unlimited seats and free client logins. Proposal: Brand $299, Agency $499 with 5 brands then $79 each, Agency Pro $999 with 10 brands. Source: ca section 7, cn section 8. Size: S to decide. BF: no. Proposal only; nobody was asked what they would pay.
- AI as a dollar allowance per brand with a visible bar. Check $20 against real per-brand AI cost first. Source: ca A11. Size: M. BF: no. Cost UNVERIFIED.
- Trial clock starts when the first data has loaded. Charge a setup fee while setup is by hand. Source: cn section 8, ca section 7. Size: S each. BF: no. Opinion.

## 4. Skip on purpose

- Timesheets and timers. Six tools do it for $10 to $60 a seat. Source: ca section 8.
- An invoice and estimate tool. Stripe is enough. Source: ca section 8.
- A drag and drop report or dashboard builder. The fixed report is the better pitch. Source: ca section 8, cn S4.
- A permission builder. Fixed roles plus "brands this person can see". Source: ca section 8.
- An ad library. Connect Atria or Foreplay. Source: ca section 8.
- Own pixel, multi-touch models, media mix models, lift tests, server-side conversion feeds. Top complaint source and top cost for the big tools. Source: cn S1, S2, S6.
- SQL editor and warehouse sync. The buyer is an owner, not an analyst. Source: cn S3.
- A peer benchmark network. The one company that sold only this is gone. Source: cn S5.
- Predictive LTV, audience push, retail store data, a native phone app. Source: cn S7, S8, S9, S11.
- Pricing by ad spend, store revenue or seat, and a free plan. Source: ca section 8, cn S10.
- SOC 2, SAML sign-on, passkeys, Slack Marketplace and Klaviyo listings. Build when a buyer asks. Source: un C2, D.
- A tenant column on all 118 or so tables. The verdict says one database per tenant fits this code better. Source: back B22 verdict. See question 3.
- Nightly job errors to Slack. The owner turned that off for noise on Nov 20. Use the count on the settings card. Source: back B1 verdict.
- A per-account Meta back-off today. One shared token means one shared back-off is right. Source: back B26 verdict.
- Rotating the database ids, Slack ids and business ids that were public. They are not keys. Rotate the three real secrets once instead. Source: sec finding 8.
- Selling as "Locus" on a modifier domain. Same trademark risk, worse address. Source: nm L2.
- Making Supply and the Ledger sellable, and other currencies, in the same stretch. Source: ed section 10.
- Any edit to the seven Black Friday files before Dec 1.

## 5. Name shortlist

1. Halfturn. Best story (one band, a half turn, same side). No live US software mark. Risk medium: the .com is held and a small soccer app uses the name. Launch on halfturnhq.com.
2. Sameside. Safest strong name. No software found. The .com is for sale at an unknown price; one sales-consulting mark for a lawyer to read.
3. Oneband. Light on trademarks, oneband.app and .io are free. Some will hear a music group.
4. Wholeturn. The only one free on .com, .app and .io with zero marks. A weaker echo of Halfturn.
5. Chartroom. Clean on marks, all three domains taken, and people hear "chatroom".

All registry and trademark checks are a first screen from 2026-11-24, not a lawyer's search. Source: nm.

## 6. Questions only the owner can answer

1. Does anyone still sign in with the shared dashboard password? Yes or no. If no, it is deleted this week.
2. The repo goes private. Pick: pay for the GitHub plan that keeps the site running from a private repo (same day, no move), or move the site to Cloudflare Pages after Dec 1 and leave it public until then.
3. Tenant storage. Pick: one database per customer (the backend audit and the verdict), or one shared database with an org column (the editions audit, smaller first step).
4. First outside sale. Pick: a by-hand install per customer with a setup fee (no tenant work needed), or wait until a stranger can sign up alone.
5. Name. Pick: Halfturn, Sameside, or keep looking.
6. Will it be sold from a separate company, not the agency? Yes or no.
7. Is the price shape right: per brand, unlimited seats, Brand $299, Agency $499 with 5 brands then $79 each? Yes or no.
8. Start the paid waiting games now (Meta Business Verification, Google Ads Standard access, the lawyer, the trademark search)? Yes or no.

## Where the audits disagree

- Table count: 106, 118, 120 and 124 across four audits. It depends on what is counted. The live schema reads 120.
- Roles: six in the editions audit, five in the agency audit.
- Token encryption size: L in the security audit, M in the backend audit and its verdict.
- "No backup": overstated. Time Travel gives 30 days by default (UNVERIFIED for this account). The gap is no copy outside, nothing past 30 days and no restore test.

## Not done here

- No live route was called and no secret was read. Nothing was tested against the running workers.
- The Black Friday column is from a text search of the seven file names today (two season.js files and two buyer.js files exist; all were counted). It shows where a pattern sits, not every way a change could reach those files.
- Findings with no second-pass verdict keep the mark their auditor gave them.
