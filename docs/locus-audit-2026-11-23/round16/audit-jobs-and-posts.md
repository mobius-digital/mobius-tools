# Round 16 audit: scheduled jobs and messages out

Date: 2026-11-25. Area: jobs-and-posts. Read only. Nothing was edited, deployed or called live.

This builds on round15/old-code.md section 3, which already lists every job, its off switch and where it posts.
That table is not repeated here. This file is about HOW the jobs run, what that costs, and what a clean job
system needs.

How to read the labels: VERIFIED = I read the code or counted it with grep in the copy of main.
ASSUMED = my reading of how Cloudflare behaves or of live state, not checked.

---

## 1. What is there, measured

### 1.1 Where scheduled work lives

- VERIFIED. Only one of the two workers has a timer. `account-health/worker/wrangler.toml` line 17 sets three
  triggers: `30 3 * * *` (nightly), `0 * * * *` (hourly), `*/5 * * * *` (every 5 minutes).
- VERIFIED. `profit/worker/wrangler.toml` has no timer. Its comment says the account was at the free limit of 5
  triggers. The profit worker refreshes its cost snapshot when a person loads a page and the snapshot is over
  12 hours old (`refreshIfStale`, profit/worker/src/worker.js line 1723). So one "job" is hidden inside a page load.
- VERIFIED. Two other workers in the repo have their own timers (ledger: 2 triggers, supply engine: 1). Not part
  of this audit, but a new engine has to decide if they join one job system.
- VERIFIED. All timers land in ONE function: `scheduled(event, env, ctx)` at
  `account-health/worker/src/worker.js` line 8089 to 8266 (178 lines). It picks the branch by comparing the
  trigger text (`event.cron === '*/5 * * * *'`).

### 1.2 The three branches

| Branch | Lines | Steps | How they run |
|---|---|---|---|
| Every 5 minutes | 8098 to 8108 | 4 (pulseTick, socialPostTick, buyerAITick, boardBacklogTick) | 4 separate `waitUntil` calls, side by side |
| Hourly | 8109 to 8261 | 52 named results in `ran`, plus 3 one-time upgrade steps and `ensureSlackColumns` | ONE `waitUntil` holding one long chain of 57 `await` calls, one after the other |
| Nightly | function `nightly`, 7977 to 8072 | about 10 (attribution 7 days, attribution history, orders history, touches history, ad daily walk, syncPass, discoverAccounts, strategistNightly, memory consolidate, Monday briefing) | one chain, in series, each a loop over every brand |

So the round15 count of "about 62 jobs" is right: 4 + 52 + about 10, with 2 of the 5-minute jobs run again hourly
as a catch-up (socialPostTick, buyerAITick).

- VERIFIED. There are 57 functions named `...Tick`, `...Pass`, `...Nightly`, `...Briefs` or `...Briefing` across the
  worker source (45 exported from modules, the rest inside worker.js).
- VERIFIED. Each hourly step is called with the same shape:
  `ran.x = await xTick(env, deps).catch(e => ({ error: e.message }))`. 52 of 52 use it. One job throwing does not
  stop the next. This is good and is kept in section 3.

### 1.3 The budget meter (the only resource control)

- VERIFIED. worker.js lines 150 to 260. Every database call and every outbound call made through `xfetch` adds 1
  to a module-level counter `SUB_USED`. `SUBREQUEST_LIMIT` is 10000 in wrangler.toml. 8 are held back so a job can
  still write down that it ran out (`SUB_RESERVE`).
- VERIFIED. Jobs ask `subCanAfford(n)` before a unit of work and stop early if not. Cost per brand starts as a
  guess (sync 20, brief 22, report 22, delivery 4) and is replaced by the highest cost seen in this run.
- VERIFIED. The counter is one variable for the whole worker. The code comment (line 179) says requests in the
  same warm process share it. At minute 0 the 5-minute tick and the hourly tick both call `subReset`.
- VERIFIED. The meter counts calls. It does not count seconds. Nothing in the scheduled handler measures time.

### 1.4 What records a run

- VERIFIED. `recordRun` (line 7421) writes ONE row per trigger into the `settings` key-value table: `lastHourly`,
  `lastRun` (nightly), `lastSocialPost`, `lastPulse`, `lastBuyerAI`. Each write replaces the last one. The text is
  cut at 60,000 characters. There is no history of runs.
- VERIFIED. `GET /api/schedule-health` (line 9796) and the daily self check (smoke.js line 248) read those rows.
  The self check flags "hourly last finished over 3 hours ago" and "nightly over 30 hours ago".
- VERIFIED. `alertScheduleTrouble` (line 3561) is called once, at line 8070, for the nightly only. The hourly
  chain never calls it. It also posts only when the setting `jobErrorsToSlack` is 'on'.
- VERIFIED. There is no jobs table and no runs table for the timer work. Tables with "run" in the name belong to
  single features: `idea_run`, `strat_run`, `p_automation_run`, `p_claude_job`, `app_log`.
- VERIFIED. 72 `console.log` calls in about 100 files. That is the whole log.

### 1.5 Job state: the settings table is the scheduler's memory

- VERIFIED. `putSetting` is called 285 times and `getSetting` 383 times across the worker source. I found 124
  distinct key patterns written. About 40 of them are job stamps of the kind "done today":
  `morningCardDone`, `todayDone`, `movedDone`, `buyerPostDone`, `buyerAIDone`, `minOffDone`, `unsentNoonDone`,
  `mondayReviewDone`, `blockRollDay`, `trybeDay`, `creatorEngineDay`, `calRemindDay`, `smokeRun`, and per brand
  per day keys such as `discordWelcome:<brand>:<date>`, `discordPost:<brand>:<kind>:<date>`,
  `standingSent:*`, `callNudge:plan:*`, `checkinNudged:*`, `myworkDm:*:*`, `teamPost:*:*:*`.
- VERIFIED. Per brand per day keys are never listed for cleanup in the code I read. They grow by one row per brand
  per day per job. ASSUMED: the table is still small enough that this has not hurt.
- VERIFIED. Several stamps are one JSON blob holding every brand (example: `morningCardDone` holds
  `{ date, acts, tries }` and is read, changed in memory, then written back whole at the end of the loop).

### 1.6 Idempotency and retries, as built

Three different patterns exist. All three are hand written per job.

1. Row status as the guard (strongest). `dailyBriefs` (line 3611) reads the `briefs` row for the brand and date
   first and skips on sent, skipped, handled or draft. `socialPostTick` (socialpost.js line 482) claims a post with
   `UPDATE ... SET status='posting' WHERE status='scheduled'` and only posts if the claim changed a row. A post
   stuck in 'posting' for 30 minutes is marked failed and never retried alone, because it may be half posted.
2. Day stamp in settings (most jobs). Run, then write "done today". Some write the stamp even when the work
   threw: `discordWelcomeTick` (trybe.js line 830) writes the stamp after the try and catch, so a failed welcome
   post is not tried again that day.
3. Ordering as the retry. `syncPass` (line 7446) sorts brands by oldest sync first. A brand that failed did not
   move its sync time, so it is first next hour. `adRetryPass` and `queueAdRetry` hold a small retry list for the
   ad walk when the ad platform rate limits (`metaBackoffUntil` in settings).

- VERIFIED. `morningCardTick` counts tries per brand and gives up after 2 (morningcard.js line 430).
- VERIFIED. Only one lock exists for overlapping runs: `buyerAILock` (buyerai.js line 574), a timestamp in
  settings. The hourly chain itself has no lock.

### 1.7 Queues

- VERIFIED. One Cloudflare Queue (the ideas queue), batch size 1, `max_retries = 0`. The consumer is at line 8078.
- VERIFIED. It carries four kinds of message, told apart by `m.body.kind`: `welcome`, `strategist` (a Slack
  question answered by the AI), `studio_make` (making ads), and the ideas bot (the default).
- VERIFIED. Every kind is wrapped in `.catch(e => console.log(...))` and then `m.ack()`. A failed message is
  gone. Only `studio_make` tells the Slack thread it failed.
- VERIFIED. 9 places fall back to running the work inline when the queue binding is missing
  (`env.IDEA_Q ? send : run`).
- VERIFIED. `waitUntil(` appears 83 times. It is the other "queue": work pushed past the reply with about 30
  seconds to live (the code comment in wrangler.toml says so).

### 1.8 Messages out, counted

| Channel | How | Count (VERIFIED by grep) |
|---|---|---|
| Slack as the bot | `slackPost` (worker.js line 6067) | 46 call sites in 13 files |
| Slack raw | `chat.postMessage` written out by hand | 51 mentions in 19 files |
| Slack lane format | `lanePost` (lane.js) | 13 call sites |
| Slack card rewrite | `chat.update` or `slackUpdate` | 32 |
| Slack as the owner | `SLACK_USER_TOKEN`, used for client channels and new client welcome | several, in worker.js and newclient.js |
| Email | `sendMail` in mail.js, sends through the owner's own Gmail by delegation | 8 call sites in clients.js, contract.js, newclient.js; contract.js also has its own second Gmail sender |
| Discord | channel webhooks and bot calls in trybe.js; 45 mentions in profit/worker/src/discord.js | 3 timer jobs post to outside people |
| Social platforms | `publishPost` in socialpost.js | public posts, only ones a person scheduled |
| In app | `p_notice` (bell and home list) in automations.js | new, dated 2026-11-25, off by default |

- VERIFIED. There are at least four different ways to send one Slack message (slackPost, slackApi, a local
  `slack(token, ...)` helper in newclient.js, raw fetch). They differ on errors: `slackPost` throws, `slackApi`
  returns `{ ok: false }` and never throws.
- VERIFIED. There is no outbox table. A message is built and sent in the same step. What was sent is known only
  where a feature saved the Slack `ts` on its own row (briefs, reports, morning card).
- VERIFIED. lane.js is the one shared rule set for team posts: an ASK posts now in a fixed layout; an FYI is
  stored and goes out as one end of day roundup per brand.

### 1.9 Failures that are swallowed

Counted across `account-health/worker/src/*.js`:

- `catch(() => {})`: 488 (125 in worker.js, 23 newclient.js, 21 ideas.js, 18 social.js, 17 prodwork.js,
  17 asana-brand.js). 48 more in the profit worker.
- `.catch(() => null)` and its cousins (`=> ({})`, `=> []`, `=> 0`, `=> false`): about 1,500.
- Empty `catch { }` blocks: 94.

Many are fine (a card that could not be redrawn). Some sit on things that matter. Examples I read:
- `recordRun` itself ends in `.catch(() => {})` (line 7435). If the one record of a run fails to write, nothing says so.
- `ensureSlackColumns(...).catch(() => {})` at the top of every tick.
- `socialPostTick(...).then(recordRun).catch(() => {})` on the 5-minute tick (line 8102): a crash in the job that
  publishes public posts leaves no trace, not even a console line.
- `syncTwDaily(...).catch(() => {})` inside the daily brief (line 3661 and 3690): a failed data pull is ignored
  and the brief is then written from whatever is in the table.
- newclient.js line 1161: `nudges(env).catch(() => 0)` hides a failure in the job that messages clients.

### 1.10 Time limits and timeouts

- VERIFIED. Only 2 files set a timeout on an outbound call (`AbortController` in pulse.js and stratmake.js).
  Every other call to the ad platform, the attribution vendor, Slack, Discord, Google, Asana or the AI has none.
- VERIFIED. wrangler.toml sets no `limits` block, so the worker runs on Cloudflare's default CPU limit.
- ASSUMED. Cloudflare gives a scheduled run up to 15 minutes of wall clock. With 57 awaits in one chain and no
  timeouts, one slow vendor can eat that window. The jobs after it in the chain then do not run this hour, and
  `recordRun('lastHourly')`, the last line, is never reached.
- VERIFIED. The code comment at line 8227 says "the 5-minute trigger has not fired since 2026-10-23". Two jobs
  were added to that trigger after that date (pulse on 11-06, board backlog on 11-11). Whether it fires today is
  NOT VERIFIED (round14 also could not confirm it).

### 1.11 One agency's habits inside the scheduler

- VERIFIED. One time zone for everything: `BRIEF_TZ = 'America/Chicago'` (line 3540, comment "the owner's
  timezone"). `centralHour` or `centralDate` appear 267 times in 50 files. The literal 'America/Chicago' appears
  68 times.
- VERIFIED. The owner's Slack id is a constant in 4 files (23 uses). The owner's email is a constant named
  `OWNER` in 12 files. The outages channel id is a constant in pulse.js. lane.js tags the owner when a lane has
  no owner.
- VERIFIED. Hours and weekdays are in code: 5pm welcome, 4pm roundup, noon nudge, Monday 7am and 8am, 9am 3pm
  9pm check-in. grep finds 14 weekday tests and several hundred hour comparisons (the hour count includes
  non-job code).
- VERIFIED. standing.js holds dated rules (`STAND_DAYS` from 2026-11-23 to 2026-12-04) and a table of spend
  limits for six named brand ids. (Do not touch before Dec 1.)
- VERIFIED. Off switches are global, not per org or brand, and read two ways: 14 places are "on unless set to
  'off'", 13 places are "off unless set to 'on'".
- VERIFIED. Email to clients goes out from the owner's personal mailbox (mail.js line 2 and 39).
- VERIFIED. Only automations.js carries an org: `org_id` appears 11 times in the whole worker source, all in that
  one file, and it is the constant 'default'.

Split of the roughly 62 jobs (my reading; the per job list is in round15):
- Product, any customer needs it (about 22): data syncs, attribution and order history, ad walk and retry,
  account discovery, daily brief, weekly and monthly report draft and send, dashboards on a schedule, alerts,
  scheduled questions, automations, social posting and results, creative covers and tagging, goal unify, drops
  and sales end, outage monitor, self check, delivery check, calendar reminders.
- Product, but written as this agency's routine (about 22): morning card, today's calls post, buyer list post and
  AI read, bad day check, action reminders, minimums due off, FYI roundup, Monday review, Monday test calls,
  meetings pings, Slack index backfill, AI nightly findings, AI memory, Monday briefing, board automation, Asana
  sync, new client nudges, connect sweep, unsent at noon, creator sync and alerts, creator engine.
- Personal or one team's habits (about 12): BFCM standing DM, the owner's calendar block roll and sync, daily
  check-in post and DMs, call nudge, my work DM at 5am, morning DM, the three creator Discord jobs, social
  "fill this week" nudge, the three one-time card upgrades that still run every hour.

---

## 2. What is wrong, and what it costs

### High

H1. One chain, in series, no time limit per job. (Speed, safety)
57 awaits run one after another inside one `waitUntil`. No job has a timeout and only 2 files in the worker set
one on any outbound call. A slow vendor in step 5 delays or kills steps 6 to 57. The jobs at the end of the chain
are the data sync (`syncPass`, `adRetryPass`), which every screen depends on. Position in the file is the
priority, and the comment at line 8120 says so: "order matters, and it is not the order of importance".

H2. A killed run looks like no run. (Safety, clarity)
`recordRun('lastHourly')` is the last line of the chain. If the run dies before it, the old record stays. The only
signal is the daily self check noticing the record is over 3 hours old, once a morning. Hourly errors are never
alerted (the alert function is only called for the nightly) and each hour overwrites the last, so an error at 2am
is gone by 3am.

H3. Every brand in series, in every job. (Speed, and it does not scale)
`listAccounts(` is called 106 times; I counted about 124 `for (const x of brands)` style loops with awaits
inside. With about 8 brands this fits. The design is "all brands of the one agency inside one invocation with one
shared budget of 10,000 calls". At 50 orgs with 10 brands each, one brief pass alone is about 500 x 51 calls
(the measured cost of one brief in the code comment), which is over the budget before anything else runs. The
code's own comment (line 158) predicts this cliff at "60 clients".

H4. Failures are swallowed by default. (Safety)
488 `catch(() => {})`, about 1,500 quiet fallbacks and 94 empty catch blocks. This includes the run record
itself, the public social posting tick, the data pull before a client brief, and the client nudge job. When
something is wrong the usual result is silence or a message built on stale data.

H5. Jobs can message clients and outside people with no switch and no record. (Safety)
From round15: new client nudges (client Slack channel as the owner, or email), two Discord jobs and social
posting have no off switch. Added here: there is no outbox, so there is no single list of "what did the system
send to people outside the team, when, and why". Email goes from the owner's personal mailbox. A new customer
cannot use any of this as is.

H6. No org, no per brand time. (Blocks selling it)
One time zone, one owner id, one outages channel, global switches. A brand's morning is the owner's morning.
`dailyBriefs` had a real incident from mixing clocks (comment at line 3617: briefs posted to client channels at
11pm). The fix was to force one clock, which is the opposite of what a multi customer product needs.

### Medium

M1. The settings table is the job system's memory. (Clarity, safety)
About 40 kinds of stamp, some one row per brand per day and never cleaned, some one JSON blob for all brands
that is read, changed and written back with no lock. Two overlapping runs (minute 0 has both the 5-minute and
the hourly tick) can overwrite each other. Stamp names follow no pattern (`...Done`, `...Day`, `...Run`,
`...Posted`, `last...`).

M2. Three idempotency patterns, picked per job. (Safety)
Row status, day stamp, or ordering. Day stamps are written before, after, or regardless of success depending on
who wrote the job. So "what happens if it fails half way" has about 50 different answers: some retry next hour,
some never retry, a few could post twice.

M3. The budget meter is one shared global. (Safety, clarity)
It is clever and it works for one tenant. But it is module state shared by every request and tick in the same
process, reset by whichever entry point ran last, and only counts calls that go through `xfetch` or the wrapped
database. There are about as many raw `fetch(` calls (68) as `xfetch(` calls (67) in the source. Calls made by
modules that were not handed `xfetch` are not counted.

M4. The queue is a grab bag with no retries. (Safety)
One queue for four unrelated kinds of work, `max_retries = 0`, every failure acked and logged to the console
only. An AI answer to a person's Slack question that fails is lost without a word in three of four kinds.

M5. AI spend rides on timers with thin controls. (Money)
At least 8 timer jobs call the AI (brief, report, buyer AI read, tagging x2, nightly findings, memory, Monday
briefing, Monday review, scheduled questions). Caps exist per feature (scheduled questions per day, automations
day cap of 2 dollars, buyer AI three brands a tick) but there is no one budget per org per day and no per job
cost in the run record. Round 13's AI audit covers the totals.

M6. Hidden schedulers. (Clarity)
Work also starts from: a page load (`refreshIfStale`), 83 `waitUntil` calls after replies, Slack events, the
Asana hook, Google calendar push, and three one-time "upgrade" steps that still run a check every hour. An
auditor cannot answer "what runs by itself" from one place.

M7. Two tick paths for the same job. (Clarity)
`socialPostTick` and `buyerAITick` run on both the 5-minute and hourly trigger because the 5-minute trigger was
not trusted. The hourly call passes `perTick: 99` to do all brands at once, which defeats the "three a tick"
limit that protects the budget.

### Low

L1. Switch logic reads two ways (14 default on, 13 default off), so "not set" means different things.
L2. Names: `Tick`, `Pass`, `nightly`, `dailyBriefs`; record keys `lastRun` (nightly) vs `lastHourly`.
L3. Four ways to send a Slack message with different error behavior.
L4. The trigger branch is chosen by comparing the cron text, so changing a schedule in wrangler.toml without
    changing the string in code silently sends the tick to the nightly branch (the `else`).
L5. Run results are cut at 60,000 characters and are free form, so they cannot be charted or searched.

---

## 3. What is good and must be kept

These are lessons the old code paid for. The new engine should keep the idea, not the code.

1. Count before you spend. A job checks it can afford a unit of work, stops while it can still record that it
   stopped, and picks up next time. "Deferred" is a normal, visible state, not an error. Keep this, per org.
2. Measure the real cost. `measured()` replaces guessed costs with the highest cost seen. Keep, and store it.
3. Stalest first is the retry. Sorting work by "least recently done" makes failed items come back first with no
   retry machinery. Keep for all sync work.
4. Claim before you send. The social post claim (`scheduled` to `posting` in one UPDATE, never auto retry a half
   sent post) is the right pattern for anything that goes to the outside world. Make it the only pattern.
5. Check the cheap thing first. `dailyBriefs` costs one SELECT per brand once the day is done.
6. One job failing never stops the next (the 52 `.catch(e => ({ error }))` wrappers).
7. At or after the hour, never exactly the hour. A missed tick or a changed send time recovers by itself
   (comment at line 8112, from a real lost day).
8. Review first by default for client messages, per brand (`review_first`), and "as the owner never falls back
   to the bot" in `slackPost` (line 6061). A wrong sender on a client message is worse than a failure.
9. The lane format and the FYI roundup (lane.js): an ask has one layout, one person and one action; an FYI never
   posts alone. Keep as the notification policy, with Slack as one channel of it.
10. Alert once per distinct fault, not once per hour (`lastTrouble` signature), and the noise rule from
    2026-11-20: job errors live in the app, not in Slack.
11. Back off when the ad platform says stop (`metaBackoffUntil`), and queue the rest for later.
12. automations.js (2026-11-25) is already the shape of the new system: when / if / do / tell, off by default
    twice, a run log table, an event key so one event is handled once, 3 retries, a fixed repeat rule (day, +1,
    +3, +7, then quiet), fold over 20 matches into one row, clients only ever get a held draft, the bell is the
    record and Slack and email are optional ways to hear. It carries `org_id` and uses the brand's own time zone.
13. The self check (smoke.js) that reads the run records every morning, and the staging only `/api/_tick` route
    that runs a tick on demand against a copy.
14. The plain "is it running" screen (`/api/schedule-health`): last run, budget used, data age per brand.

### What a clean job system would need (the list the new engine can be checked against)

- One registry. Every job is one entry: name, what it reads, what it writes, who it may message, its schedule,
  its cost class (free, calls a vendor, calls AI), product or optional. An auditor reads one file.
- One unit of work = one job x one org x one brand (or one org). Fan out through a queue, not a for loop. Then
  one slow brand cannot delay another, and limits are per org.
- A `job_run` table: job, org, brand, started, ended, status (ok, deferred, failed, skipped and why), calls
  used, AI cost, error text. Kept 30 days. This replaces `lastHourly` and the 40 stamps.
- One idempotency rule: a unique key per unit (job + org + brand + period) inserted before the work. Second
  insert fails, so the work cannot run twice. No day stamps in settings.
- One retry rule with a cap and a dead list a person can see and replay. Never auto retry a half sent message.
- A timeout on every outbound call and on every job.
- An outbox for every message to a person: who, channel (in app, Slack, email, Discord), why, which job, held or
  sent, the vendor's message id. In app first; Slack and email are delivery choices per person. Client and
  outside messages are held by default.
- Schedules in the org's and brand's own time zone, stored as data.
- Switches at three levels with one meaning: product default, org, brand. "Not set" always means the default.
- Personal routines (check-in, my work DM, call nudge, standing DM, Discord talk) become automations a customer
  can turn on, not code.
- Free lookups stay free: a job declares if it uses AI, and AI jobs draw from one budget per org per day.
- Switchable: the old timers keep running untouched. The new engine runs each job in shadow (compute, write to
  its own tables, send nothing) until its output matches, then one flag per job per org moves sending to the new
  side. Flipping the flag back restores the old sender. Because the old engine has no outbox, the new one must
  check the old stamps (or the old engine must be switched off per job by its existing setting) so a message is
  never sent by both. For the 13 jobs with no switch this needs a small `getSetting` check added to the old code
  after Dec 1.

---

## 4. What I could not check

- Whether the 5-minute trigger fires in production today. The code comment says it stopped on 2026-10-23; later
  commits put two more jobs on it. Needs the Cloudflare dashboard or the `lastSocialPost` and `pulse:lastRun`
  rows.
- How long the hourly chain really takes, and how close it gets to Cloudflare's limits. Nothing records time. I
  did not query the live database or logs.
- Cloudflare's exact wall clock and CPU limits for this account and plan (15 minutes is my reading of the docs,
  not tested).
- Real subrequest use per hourly tick. It is inside the live `lastHourly` row, which I did not read.
- How many rows the `settings` table holds and how many are old per day stamps.
- The current value of each switch (round15 lists the keys; values are live data).
- Whether any swallowed failure is happening right now. Counting catch blocks shows where silence is possible,
  not where it occurs.
- The exact split of jobs into product, agency routine and personal is my judgment from reading each job's
  comment and gates, not a rule in the code.
- The about 1,500 quiet fallback count comes from one pattern search and includes harmless ones (a missing
  optional table). I did not classify them one by one.
- The ledger and supply workers' timers, and the profit worker's Discord code (45 mentions), were counted but
  not read.
- I did not read all 57 tick functions line by line. I read fully: the scheduled handler, nightly, the budget
  meter, recordRun, alertScheduleTrouble, slackPost, slackApi, the queue consumer, the start of dailyBriefs and
  syncPass, socialPostTick, pulseTick, morningCardTick, newClientTick, discordWelcomeTick, scheduleTick, and the
  headers of lane.js and automations.js. The rest I mapped by grep and by the round15 table.
