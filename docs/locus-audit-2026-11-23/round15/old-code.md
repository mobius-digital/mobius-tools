# Old code the new app no longer needs (round 15, 2026-11-25)

Read only. Nothing was edited, flipped, deployed or deleted. Source: origin/main (profit/v5 in the working tree equals main).

How it was counted
- Route list = the generated `account-health/worker/src/routes.js` (dated 11-23, 663 rows) plus a fresh scan of both
  workers' sources for `path === '...'`, `startsWith` and `match` routes. Counted per PATH, not per method.
  Result: 660 route paths (account-health 506, profit 154). Prefix gates that only wrap other routes are not counted.
- "Used by v5" = a path that appears as a string in profit/v5 code (comments stripped): app.js, data.js, bell.js,
  shell.js, pages/**. 188 call sites, 79 distinct paths.
- "Other callers" = a text search of the rest of the repo (old screens, share pages, the other worker, slack-router,
  ledger/, supply/, onboard/, angles/, yourads/, hq/, oauth/). Tests and docs left out.
- Limits: a path built from pieces at run time can be missed. The MCP server (/mcp) and the Strategist can call ANY
  route through locus_get / locus_post, so "no caller in the repo" never proves a route is unused. Check worker logs
  for a week before deleting anything.

---

## 1. Worker routes the new app uses: 80 paths

### account-health worker: 59
/api/accounts (GET, PUT), /api/accounts/<id> (PUT), /api/actions (POST), /api/actions/done (POST), /api/activities,
/api/ad-creatives, /api/ad-updates, /api/agency/economics, /api/agency/workload, /api/ask (POST),
/api/ask/brief (PUT), /api/ask/findings, /api/ask/settings (GET, PUT), /api/ask/usage, /api/assets, /api/brands,
/api/briefs, /api/buyer-list, /api/calendar, /api/calls/screen, /api/clarity, /api/clients, /api/google/ads,
/api/google/ads-ads, /api/google/ads-changes, /api/google/ads-terms, /api/google/search, /api/google/website,
/api/integrations, /api/klaviyo, /api/launch/list, /api/leaks, /api/me, /api/me/prefs (GET, PUT), /api/meetings,
/api/meetings/monday, /api/meta/live, /api/mywork, /api/overview, /api/pacing, /api/production,
/api/production/card, /api/production/photos, /api/pulse/status, /api/report, /api/reports, /api/requests,
/api/series, /api/settings (GET, PUT), /api/standing, /api/supply/client, /api/team, /api/tiktok/report,
/api/tiktok/start (POST), /api/tiktok/status, /api/trybe, /api/trybe/review, /api/trybe/scorecard, /api/trybe/video

### profit worker: 21
/api/brand, /api/brand/rules (GET, PUT), /api/client, /api/client-pages, /api/costs (GET, PUT, DELETE),
/api/customers, /api/expenses (GET, PUT), /api/forecast, /api/hub/command, /api/hub/creative, /api/hub/email,
/api/hub/live, /api/hub/paid, /api/hub/stockads, /api/hub/store, /api/inspo, /api/overview, /api/plan,
/api/season, /api/season/war, /api/snapshots

### Notes
- v5 is almost all reads. Its only writes: settings, brand rules, brand goals (accounts), ask settings and brief,
  ask (the chat), expenses, costs, actions, my prefs, TikTok connect start.
- One v5 call has no route on either worker: `POST /api/costs/sheet` (pages/brand-settings/costs.js). It will 404.
- Sign-in is not in this list: v5 sends people to hq/ and reuses the old app's saved session.
- v5 builds share links to `profit/s.html?t=` (a-shared-links) and links back to the old app (`../`). So s.html
  and the old index are still reachable from v5.

---

## 2. Worker routes the new app never calls: 580 paths

Marks: OLD = old screens only, safe to retire once the team is on v5. KEEP = still needed by something else.
UNCLEAR = needs a log check or a decision.

### account-health worker: 447

| Area (files) | Never called | Mark | Why |
|---|---|---|---|
| A. Public doors: /slack/events, /slack/actions, /slack/owns, /asana/hook, /calendly/webhook, /stripe/webhook, /gcal/push, /fireflies/webhook, TikTok callbacks, /mcp, /health, /r, /strat, /cover, /rv, sign-in (google-login, hq-signin, password), /api/share, /api/review, /api/sign, your-ads, ad-video, onboard-help, onboard-message | 37 | KEEP | Slack router, webhooks, the MCP server, sign-in for every tool, client share and review links, onboard/, yourads/, angles/ |
| B. Buyer list, Meta writes, standing (buyerlist.js 14, standing.js 7, /api/meta/write, /api/meta/undo, metaday, season-meta) | 25 | KEEP | Do not touch before Dec 1 (section 6). Also used by MCP meta_write and Slack buttons |
| C. Daily brief and report engine (/api/brief-* 11, /api/report-* 4, dashboard-post, morning-card, moved-preview, daycheck, market, read, summarise, goal-suggest, scenario-parse) | 24 | UNCLEAR | Only old screens call the routes, but the same functions run from the cron and Slack buttons. v5 "To send" only reads. Retire the routes only after v5 can send, edit and skip |
| D. Strategist (/api/ask/* 25, askschedule.js 2, alerts.js 4, review.js 2, /api/command/work) | 34 | KEEP | Slack Strategist, scheduled questions, alerts and the Monday review run on them. The settings screens are old only |
| E. Sync, repair and health tools (sync, tw-sync, tw-attr-sync, backfills, discover, schedule-health, data-health, smoke, slack-test, meta-access, blocks, _tick) | 24 | KEEP | Run by hand or from Claude Code when data breaks. Small. No screen needed |
| F. Ads and data reads the old tabs used (ads, creative, ad-breakdown, ad-original, activities x2, assets x4, google x7, klaviyo write, survey, brand-links) | 22 | OLD | Old Meta, Google, email and library tabs. Some are also on the client allowlist; check v5 will not need them |
| G. Production, launch, Frame, Asana (production.js 9, prodwork.js 15, boardauto.js 7, asana-brand.js 17, frame.js 17, launch.js 9) | 74 | KEEP | The 5 minute and hourly board jobs, the Asana webhook, client review links, MCP production tools and the launch flow use them. v5 production is read only so far |
| H. Team work (actions.js 3, mywork.js 3, meetings.js 7, callscreen.js 10, morning.js 1, /api/checkin 3) | 27 | UNCLEAR | Old screens call them, and Slack buttons and the meeting webhook land in the same code. v5 reads only |
| I. Calendar, requests, drops, leaks (calendar.js 10, requests.js 3, drops.js 4, leaks.js 5) | 22 | UNCLEAR | Writes (add, move, end a date; reply, decide) exist only in the old screens today. Client logins use them too |
| J. Agency (clients.js 9, newclient.js 14, /api/new-client 3, sitereview.js 8, agency.js 3, research.js 3) | 40 | UNCLEAR | Client invites, new client flow, site reviews: old screens only, but the new client flow also runs from the cron and onboard/ |
| K. Creators (trybe.js 31, creatorengine.js 4, lucky.js 7) | 42 | KEEP | The creator join pages (/join/*), the Discord posts, the daily creator job and the creator app push. Old screen holds the controls |
| L. Studio, Make, copy desk, Atria (studio-ai.js 12, make.js 5, voice.js 16, atria.js 8) | 41 | OLD | Old Studio and Make screens. Exceptions: 6 voice routes are used by onboard/, and the Strategist makes ads through the same code |
| M. Social planner and posting (social.js 14, socialpost.js 21) | 35 | OLD | Old Social screens only. The posting cron stays needed while any post is scheduled |

### profit worker: 133

| Area (files) | Never called | Mark | Why |
|---|---|---|---|
| N. Public doors (share links: snapshot, ad-share, plan-share, profit-share, report-view, store-view, client-page; Shopify app /shopify/*; /health; ad-video, ad-creatives) | 23 | KEEP | Client share links (s.html, r.html, share.html), the Shopify app under review, angles/, yourads/ |
| O. Season (season.js 7, /api/season/<id>) | 8 | KEEP | Do not touch before Dec 1. standing.js reads /api/season/standing |
| P. Creator link (amb.js 18, discord.js 15) | 33 | KEEP | The public creator link (angles/), the ideas bot and the Discord bot write through them |
| Q. Studio (studio.js 30) | 30 | OLD | Old Studio screen. The Strategist and ideas bot write Studio drafts straight to the database, not through these |
| R. Brand workspace, hub, dashboards, scenarios (brand.js 12, hub.js 9, dashboard.js 2, scenario.js 1) | 24 | UNCLEAR | Old screens call them. The smoke check, Monday review and Strategist read the hub routes through the service binding |
| S. Money and plan routes in worker.js (profit, margin, cohorts, quarter, rhythm, goals, connections x3, plan-agree, client-settings, cohort-sync) | 15 | OLD | Old money tabs. The smoke check reads a few |

Totals by mark: KEEP 300, UNCLEAR 137, OLD 143 (account-health 98 in rows F, L, M; profit 45 in rows Q, S).

The honest read: only about a quarter of the unused routes (143) are plainly old screens only.
The rest sit behind Slack, crons, webhooks, share links, MCP or client logins.

---

## 3. Scheduled jobs and automatic posts (account-health worker only; the profit worker has no cron)

Three cron triggers. About 62 jobs in all.

### Every 5 minutes (4 jobs)
| Job | What | Off switch | Posts to |
|---|---|---|---|
| pulseTick | outage monitor | none | internal outages channel |
| socialPostTick | publishes social posts whose time has come | none (only scheduled posts go) | the social platforms (public), plus an internal note if one sticks |
| buyerAITick | morning AI read for the buyer list | `buyerAI` | nothing (spends AI money) |
| boardBacklogTick | Asana briefs and Frame files onto cards | `boardAuto` (runs only when 'on') | nothing |

### Every hour (49 jobs, in run order)
| Job | Off switch | Posts to |
|---|---|---|
| deliveryPass (spend delivery check) | NONE | brand internal channel |
| unsentAtNoonPass (unsent briefs and reports at noon) | NONE (`briefCardsAtDraft` only moves the time) | internal |
| standingTick (BFCM check-in, 9am 3pm 9pm, Nov 23 to Dec 4) | NONE (dates are hard coded) | DM to the owner |
| dailyBriefs | per brand: `brief_enabled`; `review_first` on = draft only | CLIENT channel when review_first is off, else internal draft |
| reportsPass (Monday and 1st drafts) | per brand report config | internal draft |
| reportFallbackPass (11am auto send) | per brand: `review_first` | CLIENT channel when review_first is off |
| morningCardTick | `morningCard` | brand internal channel |
| trybeTick (creator sync, falling-behind alerts) | `trybeAlerts` (posts only when 'on') | brand internal channel |
| discordWeekly (inside trybeTick, Mon and Fri) | NONE found | creator Discord (outside people) |
| creatorEngineTick | per brand mode (`creatorEngine:<brand>`) | nothing, suggestions only |
| discordWelcomeTick (5pm daily) | NONE | creator Discord (outside people) |
| Discord roles sync (in trybe.js) | `trybeDiscordAuto` (runs only when 'on') | creator Discord |
| blockRollTick, blockSyncTick | none | nothing |
| unifyGoals, refreshAccountAvg | none | nothing |
| mondayTick (Monday 8am test calls) | `mondayTestPost` (posts only when 'on') | brand internal channel |
| brandAsanaTick, boardAutoTick | `boardAuto` for the board | nothing or roundup line |
| assetsTick, creativeTick, tagBacklog | none | nothing (AI tagging spend) |
| newClientTick | NONE | CLIENT channel as the owner, or an email to the client (voice interview nudge); internal reminders |
| autoConnectMeta | NONE | internal new business channel |
| dashboardTick | per dashboard schedule | the dashboard's channel (client channels become a roundup line) |
| movedTick (bad day check) | `movedPost` | internal Strategist channel |
| morningTick | `morningDm` (and each person opts in) | team DMs |
| meetingsTick | `meetingPings` (posts only when 'on') | brand internal channel |
| todayTick | `todayPost` (silent while the morning card is on) | brand internal channel |
| actionTick | `actionRemind` | brand internal or Strategist channel |
| minOffTick | `minOffPost` | brand internal channel |
| checkinTick | `checkinPost` | check-in channel and team DMs |
| callNudgeTick | `callNudge` | check-in channel, DM to the owner |
| myWorkDmTick | `myworkDm` | team DMs |
| buyerPostTick | `buyerPost` | buyer channel (internal) |
| buyerAITick (catch up) | `buyerAI` | nothing |
| dropsTick | none | nothing |
| scheduleTick (scheduled questions) | per row (delete or edit the schedule) | internal only (code refuses client channels) |
| reviewTick (Monday account review) | `mondayReview` (runs only when 'on') | brand internal channel |
| alertTick | per rule (pause) | internal channel or a team DM |
| calendarTick | `calendarPost` | brand internal channel |
| calendar client posts (inside calendarTick) | `calendarClient` (runs only when 'on') | CLIENT channel |
| socialTick, socialResultsTick | none | nothing |
| socialPostTick (catch up) | none | social platforms |
| socialNudgeTick ("fill this week's posts") | NONE | brand internal channel |
| smokeTick | `smokeCheck` (`smokeQuiet` for the all-clear) | internal Strategist channel |
| backfillTick (Slack index) | none | nothing |
| roundupTick (the FYI roundup) | `fyiRoundup` | brand internal or agency channel |
| syncPass, adRetryPass | none | nothing |

### Nightly 03:30 UTC (about 9 steps)
Attribution sync (7 days) and backfill, orders and touches backfill, ad daily sync, syncPass, discoverAccounts: no posts.
- strategistNightly (findings) and strategistBriefing (Mondays): NO switch found, post to the internal Strategist channel.
- Memory consolidate: no post, spends AI money, no switch.
- alertScheduleTrouble: `jobErrorsToSlack` (posts only when 'on'), internal.

### Also automatic but not on a timer (fire on an event)
Brief failure alert (internal, no switch), client request or approval line, client review approval, site review note,
contract signed line, connect link done: all internal, no switch. The ideas bot has the `IDEAS_BOT` var in wrangler.toml.

### Counts
- Automatic posts with a settings switch: 20 (`morningCard`, `todayPost`, `movedPost`, `actionRemind`, `minOffPost`,
  `buyerPost`, `checkinPost`, `callNudge`, `myworkDm`, `morningDm`, `calendarPost`, `calendarClient`, `fyiRoundup`,
  `smokeCheck`/`smokeQuiet`, `mondayReview`, `mondayTestPost`, `meetingPings`, `trybeAlerts`, `trybeDiscordAuto`,
  `jobErrorsToSlack`).
- With a per brand or per row switch only: 7 (daily brief, report auto send, report drafts, dashboards, scheduled
  questions, alerts, creator engine).
- With NO off switch: 13. FLAGGED, outside-facing first:
  1. newClientTick nudges (client channel or client email)
  2. discordWelcomeTick (creator Discord, daily 5pm)
  3. discordWeekly (creator Discord, Mon and Fri)
  4. socialPostTick (publishes to social platforms; only what a person scheduled)
  5. deliveryPass (internal)
  6. unsentAtNoonPass (internal)
  7. standingTick (owner DM; leave it, section 6)
  8. socialNudgeTick (internal)
  9. autoConnectMeta (internal)
  10. pulseTick (internal outages)
  11. strategistNightly findings (internal)
  12. strategistBriefing Mondays (internal)
  13. brief failure alert (internal)
- Jobs that can reach a client or outside person on their own: daily brief and 11am report send (only brands with
  review_first off), `calendarClient`, newClientTick, the three Discord jobs, socialPostTick.

---

## 4. Old front-end files under profit/ (top level)

70 files, about 5.7 MB. Confirmed: profit/v5 imports NONE of them. Every v5 import resolves inside profit/v5.
Two soft ties only: v5 app.js links back to `../` (the old app) and a-shared-links builds links to `../s.html`;
v5 config.js reads the same saved-session keys the old index.html writes.

Old app shell and screens (all loaded by index.html; not used by v5):
- index.html 1131 KB, v2.js 484, v2.css 182, callscreen.js 227, brand.js 215, studio.js 206, amb.js 198, desk.js 167,
  supply.js 141, social.js 139, meta.js 123, calendar.js 108, lx.css 104, prodsheet.js 103, trybe.js 102,
  production.js 93, buyer.js 92, socialweek.js 90, calc.js 86, season.js 80, tasks.js 69, actions.js 67, v4.js 57,
  newclient.js 54, calls.js 53, launch.js 51, bfplan.js 48, agency.js 44, leaks.js 44, phone.css 37, strategist.js 33,
  askextra.js 31, requests.js 29, mywork.js 27, phone.js 26, make.js 25, nudge.js 25, clients.js 23, lx.js 22,
  command.js 21, expenses.js 21, supply.css 20, icons.js 17, polish.js 15, mobius-loader.js 14, hero.js 12, inspo.js 12,
  sop.js 12, realfit.js 10, hq.js 8, survey.js 8, sitereviews.js 7, todo.js 7, accent.js 4, helper.js 2,
  sw.js 3, manifest.webmanifest 2, offline.html 2

NOT old screens, keep (public client links):
- s.html 9 KB and share.js 43 (snapshot share links; v5 links to s.html)
- r.html 6 (client report pages, `r.html?t=`)
- share.html 3 (loads calc.js 86: the calculator share link, so calc.js stays too)
- review.html 19 and review-ui.js 46 (client review links; they pull in phone.js and prodsheet.js)
- reviews/ folder (review kit)

Not code the app loads: CLAUDE.md 476 KB, DESIGN.md, PRD.md, SUBMISSION.md, shopify.app.toml (Shopify app config,
keep), test-buyer-page.mjs, plans/, scripts/, kits/.

Client logins still open the old index.html today, so the old shell cannot be switched off for clients until v5
covers their pages.

---

## 5. Switch off today, reversible (nothing was flipped)

All are rows in the account-health `settings` table. Set to `off` to silence, delete the row or set `on` to restore.
`PUT /api/settings` accepts the ones marked *; the rest have their own route or need a D1 write.

| Key | What stops |
|---|---|
| `todayPost` * | the "today" post per brand (already silent while the morning card is on) |
| `movedPost` * | the bad-day check post |
| `actionRemind` * | morning reminders of open action items |
| `fyiRoundup` | the once-a-day FYI roundup per brand |
| `calendarPost` | calendar reminders and "a client changed a date" lines |
| `smokeCheck` | the daily self check of every page (and its failure post) |
| `callNudge` | Monday call plan nudge and the noon "finish the call" nudge |
| `checkinPost` | daily check-in post and its DMs |
| `myworkDm` | 5am weekday "my work" DMs |
| `morningDm` | opt-in morning DMs |
| `meetingPings`, `mondayTestPost`, `mondayReview`, `trybeAlerts`, `trybeDiscordAuto`, `calendarClient`, `jobErrorsToSlack` | on only when set to 'on'. Check the current value; removing 'on' silences them |

Do NOT flip before Dec 1 (they ride on the buyer list and BFCM code): `morningCard`, `buyerPost`, `buyerAI`,
`minOffPost`, `boardAuto`.

Not settings, but reversible: a brand's `brief_enabled` and `review_first` (Brand settings) stop or hold the daily
brief and the 11am report send. A dashboard's schedule, a scheduled question and an alert rule each have their own
off or pause.

No reversible switch exists for the 13 flagged jobs in section 3. Silencing those needs a code change (a
`getSetting` check), which is a deploy and so not for today.

---

## 6. Do not touch before Dec 1

The seven files: desk.js, buyer.js, season.js (old front end), standing.js, standingimg.js, buyerlist.js,
metawrite.js (account-health worker). season.js also exists in the profit worker; treat it the same.

What hangs on them:
- Old front end: desk.js (the War Room, standing page, Day check), buyer.js (today's calls), season.js (the season
  plan) are loaded only by the old index.html. nudge.js, hero.js, launch.js, hq.js and calc.js are loaded with or
  by them. So the old index.html, v2.js and their CSS must stay up through the weekend.
- Worker chain: standing.js imports metawrite.js, buyerlist.js, buyerai.js, morning.js, standingdm.js,
  standingimg.js. buyerlist.js imports todaypost.js, drops.js, morningcard.js, prodwork.js, metawrite.js, trybe.js,
  buyerai.js, lane.js. metawrite.js is imported by allwrite.js, buyerlist.js, creatorengine.js, drops.js, launch.js,
  standing.js, stratdata.js, strategist.js, trybe.js, worker.js. Touching any of these touches the chain.
- Routes: /api/buyer-list/* (15), /api/standing/* (8), /api/meta/live, /api/meta/write, /api/meta/undo,
  /api/metaday, /api/season/* on the profit worker (standing.js reads /api/season/standing and /api/season/war).
  v5 already reads four of them (buyer-list, standing, meta/live, season/war).
- Jobs: standingTick (owner DM, Nov 23 to Dec 4), buyerAITick, buyerPostTick, morningCardTick, minOffTick.
- Settings: `buyerPost`, `buyerAI`, `buyerChannel`, `morningCard`, `morningHour`, `minOffPost`, `standingDmStyle`,
  `clientUpdateStyle`, `clientUpdateLayout`, and the Meta spend-limit table inside the standing code.
- MCP: meta_write, meta_undo and meta_live (used by every media buying call) go through metawrite.js.

After Dec 1 the dated standing code (STAND_DAYS) goes quiet by itself; it can then be the first thing retired.

---

## Suggested order (later, not today)
1. Now: flip the internal noise keys in section 5 if wanted. Nothing else.
2. After Dec 1: retire standing (dates expire), then areas F, L, M, Q, S once worker logs show a quiet week.
3. Before the old index.html can go: v5 needs the writes in areas C, H, I, J and a page for client logins.
4. Add an off switch for the four outside-facing jobs with none (new client nudges, two Discord posts, social posting).
