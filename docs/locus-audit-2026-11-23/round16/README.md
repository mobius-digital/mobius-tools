# Round 16: the new engine, final plan (2026-11-25)

Read only work. Nothing in the code was edited, committed, deployed or called live. Do not commit this folder while the repo is public.
This file is for the owner. The builders' file is `build-spec.md` in the same folder. The 8 audits and 3 designs it is built from sit beside it.

## The short answer

1. Yes, rebuild the engine. The old one works for one agency, but it cannot be sold: it has no customer in its data, no one way to do anything, and nobody can audit it.
2. What is wrong, in your words: it was built Slack first and for you. Your email is typed 49 times in 32 files, one time zone is typed 68 times, and about 34 of its 62 timed jobs are one agency's routine or personal habits.
3. The new one is a separate app in a new folder, `engine/`. One worker, two new databases, one small kernel that is the only way to do sign in, data, outside calls, jobs, AI and messages. Org and brand are on every row from the first table.
4. It is 13 steps, numbered 0 to 12. Steps 0 to 3 are foundations and show little on screen. Step 4 puts real numbers through the new engine. Step 5 is the first real switch of pages. Step 12 is the final switch.
5. The old engine keeps running untouched the whole time. Every switch is a flag you tap, and tapping it back takes minutes with no deploy. The seven protected files are not touched before Dec 1.
6. Three judges scored three designs. "Clean core first" won two of three (8, 7 and 7.5 out of 10). This plan is that design plus the best parts of the other two.

## What is wrong with the old engine

Each line has one measured fact from today's audits.

1. No customer in the data. 131 tables, 5 have an org column, it always holds the word "default", and 0 queries filter by it.
2. The wall between brands is memory, not a rule. 2,220 hand written database statements, 724 of them name no brand.
3. Sixteen ways to prove who you are. Roles are 4 text lists in one settings table, and anyone not listed is an admin.
4. One giant file. One file is 10,984 lines and one function in it is about 2,680 lines and answers almost every request.
5. No contract with the screens. About 605 route paths, the new screens use about 80, and 513 of 669 route rows have no description.
6. One idea, many names. A brand is filed under 7 column names, and `act_id` means two different things.
7. Revenue is typed by hand in at least 12 places with two formulas. One counts returns and one does not, so two pages can show different revenue for the same day.
8. Jobs run in one chain. About 62 jobs, 57 of them wait in a row in one 178 line function, with no time limits and no history. The record of the last run is one row that is overwritten every hour.
9. Built for one person. One time zone typed 68 times, the owner's Slack id in 4 files, client email sent from the owner's own mailbox, and only about 22 of the 62 jobs are things any customer would need.
10. Slack first. About 97 places post to Slack in at least 4 different ways. There is no outbox, so there is no list of what was sent to whom.
11. No one way to reach outside services. About 30 services, Meta wrapped 7 ways, about 364 outside call sites, 3 files set a time limit.
12. Keys are not safe enough to sell. Keys live in 6 places, 0 stored tokens are encrypted, and the three biggest services use one key for every brand.
13. AI cost is mostly invisible. 49 kinds of AI call in 23 files, 16 hand typed price lists, and 19 of the 49 write down no cost at all. No limit belongs to a customer.
14. AI is used where code would do. 38% of assistant questions are plain lookups. The free lookup code exists (25 lookups) and is switched off.
15. Nothing guards a deploy. 61 test files exist, nothing runs them, 12 fail today, and one of the failing ones is the test that proves a client cannot see another client's data.

Also true, and it shapes the plan: sales numbers come from Triple Whale in 30 files, and Shopify stores no orders today. Leaving Triple Whale is a build, not a setting.

## What stays because it is good

These are carried over, word for word where it matters.

1. The money model. About 150 lines that define revenue, tax, shipping and new versus returning, with the comments that record how each was proven. Moved to one file, not rewritten.
2. The rule "never show a zero when the number is not known".
3. The rule for credit: spend and delivery from the ad platform, credited sales from the tracker, the model always named.
4. The client rule table (265 rules, closed by default). The new engine runs every role through one table like it.
5. "Connect your AI". One key per person, only a hash stored, expires, read only. This is the pattern for every machine key.
6. The ad change path: read, check, then write, with a log row and undo. Its 20 checks become the tests the new one must pass. It is frozen until Dec 1 and stays the only writer to ad accounts until the new one is proven.
7. The automations design written this week: when, if, do, tell, with a run log and off by default.
8. The Shopify token door and the Klaviyo client, as the pattern for every connector.
9. The assistant engine as a part that imports nothing from the worker, and its database gate. The missing half (limit it to the asker's org and brands) is added.
10. The free lookup lane: code first, the smallest model only to pick, code writes the sentence.
11. The team message rule: an ask goes to one person with one action, an FYI goes in the daily digest, anything to a client is a held draft.
12. The offline test style (61 files). Kept, fixed, and made to block a deploy.
13. The new screens' data layer: one `api()`, one config file for addresses, paint from the saved copy then refresh.

## The new engine

In plain words: one new app that does each kind of thing in exactly one place, with a list you can read for everything it has: every route, every table, every job, every setting, every number.

```
   screens (profit/v5)
        |
        |  one address, /v1/...
        v
+-----------------------------------------------------------+
|  engine (one worker)                                      |
|                                                           |
|  router > who are you > may you > check input > handler   |
|                                                           |
|  domains: orgs  brands  metrics  ads  production          |
|           automations  ai  notifications  reports         |
|                                                           |
|  kernel (platform): the only way to do                    |
|    sign in | data | outside calls | jobs | AI | messages  |
+-----------------------------------------------------------+
     |            |              |               |
     v            v              v               v
  core data   facts data     queues          connectors
  (people,    (numbers per   (sync, jobs,    (Shopify, Meta, Google,
  brands,     day, orders,   ai, outbox)     Klaviyo, TikTok, Slack,
  settings,   ads)                           mail, tracker)
  logs)

  legacy folder: the ONLY code that knows the old engine exists.
  It copies old data in. It never writes an old table.

  old engine: untouched, still running, still the fallback.
```

The folder layout:

```
engine/
  app.js           the three entry points, about 60 lines, no logic
  platform/        the kernel: router, auth, access, db, http, crypto,
                   jobs, events, notify, audit, log, errors, flags, time
  orgs/            customers, people, roles, invites, sessions, keys
  brands/          brands, goals, rules, costs, expenses, share links
  connectors/      one folder per outside service, all the same shape
  metrics/         the one definition of each number, daily summary
  ads/             suggestions, the change door (preview, apply, undo)
  production/      cards, requests, reviews, files
  automations/     when, if, do, tell
  ai/              the one AI door, prices, usage, free lookups, assistant
  notifications/   bell, preferences, digest
  reports/         reports, frozen copies, client pages
  admin/           scoreboard, engine health, compare results
  legacy/          copy from the old engine, compare with it
  migrations/      numbered files, the only way a table changes
  docs/            made by the build: routes, tables, jobs, settings, metrics
  GLOSSARY.md      one word per idea
```

The rules every piece follows. A check in the build fails if one is broken.

1. Database calls only in `platform/db.js`. Outside calls only in `platform/http.js`. AI calls only in `ai/call.js`. Slack posts only in the Slack connector.
2. Every table has `org_id`. Every route has an access rule. Every job has a time limit.
3. A query cannot be registered without the org filter, unless it is marked "system", and system queries can only run from jobs and the legacy folder.
4. No email address, company name, Slack id, brand id or time zone typed in code.
5. Every domain folder has the same seven files, so every folder reads the same way.
6. No file over 400 lines. No function over 80 lines.
7. Every caught error is logged with a reason. Nothing is swallowed silently.
8. Switches are always "off unless on", per org.
9. Five lists are made by the build and the build fails if they are stale: routes, tables, jobs, settings, metrics. These are the map the old engine never had.
10. Any file copied from the old code carries one line at the top saying which old file and commit it came from.

## How every part connects

1. Sign in. Google sign in or an emailed link. One step answers "who is this" for every request, in five kinds: a person, a machine key, a share link, a signed webhook, or nobody. Sessions last 7 days and can be ended at once. Not listed means no access.
2. Orgs and brands. An org is a customer (an agency or a brand). People belong to an org with a role: owner, admin, member, client or guest. A limited person sees only the brands on their list. An empty list means none.
3. Connectors. Every outside service is one folder with the same parts: connect, pull data, make changes, receive webhooks, limits. Each org connects its own accounts. Keys are sealed and only one function can open them. No shared key for all customers.
4. Numbers. Each number has one definition in one file. Sales carry a source: the store or the tracker. A setting per brand picks which one. Pages never do maths. Every answer says its source, its window and when it was last updated. One summary row per brand per day feeds Home and every list page in one query.
5. Changes with one tap. One door for any change to ads, store or email: propose, see the preview, apply, undo. One change log. Until the protected files are free and the new path is proven, ad changes still run in the old engine, and there is never more than one writer to an ad account.
6. Automations. The old hard coded rules are not ported as code. They become templates a customer can turn on: when, if, do, tell. All off for a new org. Timed AI work is an automation with its cost shown.
7. AI. One door. Code lookups first at no cost. One paid pool per org per month. One usage row for every call, always.
8. Notifications. Every message lands in the app first. That row is the record. Slack and email are delivery choices each person makes. An org with no Slack loses nothing.
9. Jobs. A timer only decides what is due and puts one small message per org, brand and job on a queue. Every run is a row with its time, result and cost. Nothing loops over all brands in one run.

## AI: what costs money and what does not

Costs nothing, and is never counted against a customer:

1. Reading your own numbers. "What was revenue yesterday", "which ads spent most", "how is the month pacing". Fixed queries, code writes the sentence.
2. The daily update and report numbers. Written by code from stored rows.
3. Alerts and rule checks. "Spend with no sales", "an ad passed its limit". Code.
4. Suggestions that come from rules.
5. Sorting, tagging by keyword, and form inputs that used to be a model call (for example turning a scenario into numbers becomes four boxes).

Costs us a little and is included in the plan (counted, shown, not billed per use, with a fair use limit per org):

1. Judgement answers from the assistant. "Why did this drop", "what should I cut".
2. The smallest model picking which lookup a question means, when code is unsure.
3. One optional AI sentence on top of a code written brief or report.

Costs real money and draws from the org's paid pool (shown before it runs, stops when the pool is empty):

1. Making images and video.
2. Research, brand voice and copy runs.
3. Any AI that runs on a timer. It only exists as an automation the customer turned on, with its cost per run on it.
4. Reading video, long documents or meeting recordings.

How a customer is charged: the plan includes a monthly AI pool in dollars. Every paid call writes a usage row with the org, the person, the feature and the cost. The pool is checked and taken in one step, so two calls at once cannot both slip past the limit. A page shows what was used, by feature. When the pool is used up, paid features say so in plain words and lookups keep working. Extra pool can be bought. Pool sizes are yours to set (question 12 below).

Why this matters: about half of today's AI spend that is not images or video is avoidable. It is small money today (roughly 50 to 150 dollars a month) but it grows with brands times days whether anyone looks or not.

## The build order

Sizes are small, medium or large. No dates. Each step says how it is checked against the old engine and how to go back.

0. Freeze the rules. This plan, the route row shape, the table row shape, the names, the build checks. Re read the Cloudflare limits in the docs. One read only look at the live table shapes (two tables the old code writes have no definition in the repo).
   Size: small. Parallel: no, one author. Check: you read it and say yes. Go back: nothing to undo.

1. The kernel. The `platform/` folder, empty domain folders, a staging copy, a preview per pull request, the deploy job, the health route, the test kit with two made up orgs.
   Size: large. Parallel: yes, 6 builders after the shapes are frozen. Check: all build checks green, the two org leak test passes on a sample route. Go back: nothing live uses it.

2. Orgs, people and brands. Tables, sign in, roles, invites, keys, share links, the settings list. The scoreboard page starts here, so you can see the move from the first week.
   Size: medium. Parallel: yes, 4 builders. Check: the leak test covers every route. People and brands loaded from an exported copy of the old data, with "not listed" mapped to no access, then you check the list once by eye. Go back: nobody but you signs in yet.

3. The copy from the old engine. One small map file per old table worth copying (about 35 of 130), the first load, the step that keeps it fresh. Before Dec 1 this runs only on an exported copy in staging, with keys and personal data stripped. After Dec 1 it reads the live old database, read only.
   Size: medium. Parallel: yes, one builder per map file, one reviewer. Check: row counts and totals per brand per day match the old tables. Go back: turn the copy job off. It never writes to the old side.

4. Numbers. The facts tables, the one definition file, the daily summary, the read routes for store, paid and channels. Comparison A starts: new code on copied old data against the old engine's own answers.
   Size: large. Parallel: yes, 3 to 4 builders. Check: spend and orders exact, revenue within 0.5 percent, every expected difference written down with its size. Go back: no screen uses it yet.

5. The screens' adapter, the flags, and the first switch. A thin layer in v5 turns old answers into the new names. Each page group gets a flag: old or new. Switch group A (Home, Today, This month, Profit, Weeks, Side by side) after 14 green days in a row and no slower than the old one.
   Size: medium. Parallel: yes, by page group. Check: the scoreboard shows the match rate. After the switch, 1 in 20 answers is still compared with the old one. Go back: tap the flag. Rehearsed on staging first, with the time written down.

6. Shopify as the source of sales. Orders, refunds, webhooks, two years of history. Comparison B starts: store data against tracker data through the same code. Then flip the sales source one brand at a time.
   Size: large. Parallel: yes, 3 builders. Check: 14 days per brand, with the known gaps listed (returns dated on the return day, tax, time zone edge, test orders) and you sign off each brand. Go back: one setting per brand.

7. The other connectors: Meta, Google Ads, Klaviyo, TikTok, and the tracker as a normal connector. Each replaces its copied stream one at a time.
   Size: large. Parallel: yes, one builder per connector. Check: spend matches to the cent for 14 days per stream. Go back: point that stream back at the copy. Note: the new Meta connector uses its own app, or waits until the old sync is off for that brand, because the platform's limit is shared per app.

8. Notifications and automations. The bell, preferences, the outbox, the templates as data. New jobs that would message anyone run "held": they write what they would send and send nothing.
   Size: medium. Parallel: yes, 2 builders. Check: held messages compared with what the old job really posted, same person, same day, same facts. Go back: held messages were never sent, so nothing to undo.

9. AI. The one door, the price list, usage, the pool, the free lookups switched on, then the assistant on the old engine part with its database tool limited to the asker's org and brands.
   Size: medium. Parallel: yes, 2 builders. Check: the same 50 questions answered by old and new, and every call has a usage row. Go back: a flag per org.

10. Work. Production cards, requests, review links, reports and frozen copies. Switch group B.
    Size: large. Parallel: yes, 2 to 3 builders. Check: counts and a fingerprint of ids per brand per day. Go back: tap the flag. Saves made on the new side are also sent to the old engine while both run (question 7 below).

11. The change door. First it only forwards to the old engine (after Dec 1, first org only). Then the new write path runs "dry" for 14 days: it stores what it would have done and that is compared with the old change log for the same tap. Then it takes over, one ad account at a time.
    Size: large. Parallel: no for the write path, one careful author. Check: the old 20 checks pass as tests, and 50 applied and undone changes match. Go back: a flag that names the one writer per ad account.

12. The final switch. Every group on new. Old timers keep running 30 days as the fallback, then are turned off, not deleted. Old workers stay deployed 60 more days. A date is set after which anything still on the old engine is closed or put on the "not rebuilt" list.
    Size: small. Parallel: no. Check: your yes. Go back: the master flag, while the old timers still run.

Not rebuilt on purpose, they stay on the old engine for the first org only: Studio, Social posting, the back office (billing, agreements, new client flow, team scorecard, supply, ledger), the creator program pages, the Asana mirror, the Black Friday pages, and the seven protected files until after Dec 1.

Before the sale ends: only steps 0 and 1, and the staging part of 2 and 3. Nothing goes to the live account and nothing live is called.

## What only the owner can decide or do

1. Yes or no: build it this way (one new worker, new databases, old engine untouched).
2. Yes or no: one read only look at the live database's table list, so the copy job is written against the real shapes.
3. Yes or no: export a copy of the old database for staging before Dec 1, with keys and personal data stripped first. If no, step 3 waits until Dec 1.
4. A click: put the product's own domain on Cloudflare, so sign in can use a safe cookie on one site.
5. A click: let the builders create the staging pieces (2 databases, 4 queues, 1 key store, 1 file bucket). Live ones come later.
6. Yes or no: only the GitHub job may deploy the new engine. No laptop deploys.
7. Pick one: when you switch a group back, (a) records typed on the new side are also saved to the old side while both run, which is more work and can drift, or (b) accept that a switch back loses what was typed since the switch. My pick is (a) for settings, goals, costs and expenses only, and (b) for everything else.
8. A click: make one read only key on the old engine that expires, for the nightly compare. Never the old master token.
9. Pick one: a second Meta app for the new engine, or the new engine waits per brand until the old sync is off.
10. Pick one: the mail service for product email, so client email stops going out from your own mailbox.
11. Yes or no: revenue means "after returns" on every page. The old command page and the 8am post showed "before returns", so those two will read lower on days with returns.
12. Set two numbers: the monthly AI pool per plan, and the fair use limit for assistant answers.
13. Yes or no, after Dec 1: add one small off switch check to the 13 old jobs that have none (4 of them message people outside the team). This is the only edit to the old engine in the whole plan. If no, the new versions of those jobs stay held until the final switch.
14. A check by eye: the list of people, roles and brands after it is copied, before anyone but you signs in.
15. A click per connection: reconnect each service on the new engine. Stored keys are not copied across.
16. Yes or no: the "not rebuilt" list above.
17. Set a date: after which anything still on the old engine is closed.
18. A tap per switch: you flip each flag, after the scoreboard shows 14 green days.

## Risks and what I am not sure of

1. Nothing new on screen until step 4 or 5. With one owner under daily pressure this is the main risk of a stall. The scoreboard from step 2 and the closing date in question 17 are the guards.
2. The wall between customers rests on one file, `platform/db.js`. One bug there leaks across every org. The guards are the registration rule, the generated two org test, a type check in the build, and a second reviewer on that file.
3. Saving to both engines can drift. That is why question 7 keeps it to four kinds of record.
4. Shopify and the tracker will never match to the cent. Some gaps are definitions, not bugs, and reports already sent used the old number. Someone has to decide each gap.
5. Credit for ads still depends on the tracker until own tracking exists. This plan makes it replaceable. It does not replace it.
6. Two engines share the same outside accounts for months. Call limits are shared. Each takeover needs the old sync for that stream turned off, and I did not verify that every old sync has an off switch.
7. The database is one writer per database, and the old one already reported "overloaded" on one day (47 of 451 checks failed). Every org carries a shard number from day one so a big org can move to its own facts database, but the size of per ad per day rows for many customers was not measured.
8. The old database has shapes nobody wrote down: 2 tables with no definition and 96 columns added quietly. The copy can break when the old engine changes. It gets its own daily check.
9. One worker means one bad release takes everything down until rolled back. The guard is a release to 10 percent of traffic first, watched for 10 minutes. If uptime needs it later, the same code can be deployed as two workers (pages and jobs) with no code change.
10. During the overlap people in the first org hold two sign ins, old and new. I did not test how smooth that is.

What I verified today: I read two of the three designs in full and the third in part, three audits in full or most of the way (the screen contract, AI and cost, jobs), and the summaries of the other five. I ran a fresh search of profit/v5 and confirmed 80 distinct old paths and which page folders call each. What I did not verify: every count quoted from the audits is theirs, not re counted by me. Cloudflare limits were read by one designer through a summariser and must be re read before step 0. No live route was called, so real sizes, timings and which old switches exist are unknown. Step sizes are judgement. The third judge's notes reached me cut off part way.
