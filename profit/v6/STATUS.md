# v6 status

## 2026-12-07: client logins on the new app (claude/v7-clients)

Cole: every client login moves onto the new app (v6, always the new look). The gate is open for `role: 'client'`.
- `pages/signin/model.js`: `gateFor` lets a client in; `onboardForward(me)` sends a client whose every brand is on
  setup (or a colleague handed one setup step) to v5's Get started (the same test profit/index.html uses);
  `openBrands(me, brands)` leaves a brand still on setup out of a client's list. `app.js` has no early client gate, a
  client never reads `/api/settings` (refused to clients), and a team/client swap in another tab reloads (the look).
- `menu.js` `CLIENT_LINES`: an allowlist. A client's menu = Home, Ads, Creative, Store, Email / SMS, Customers, Plan,
  Reports, Changes, Requests (+ Sale day on a peak day); My day, the bell, Profile, Brand settings open by address.
  Hidden: Creators and every agency and build page. A typed team page lands on the client's Home with "That page is
  not available on your login." `clientOldLinks`: "Finish setting up <brand>" (v5 Get started) and one plain link to
  the old app for Documents, Assets, the Brand and Integrations settings, Creators and Offers.
- A client is always Data only (`modes.js`): no ad calls on Home or Ads, whatever this browser kept.
- Client-only fixes: Ads > Google never asks `/api/google/ads-tree` (team only), Store > Products' "Turn off its ads"
  needs `can()`, Creative > Library no longer prints "null" when the Add button is off, Ask starters in client words.
- profit/index.html forwards `?open=requests` / `?open=adupdates` for everyone; a client's `act=all` opens its brand.
- Test: `tests/clients-v7.mjs`.


## 2026-12-01: Creators (P6), a brand menu line behind the creatorProgram switch

Brand menu line **Creators** after Creative, three tabs: To review (`creators/review`), Videos (`creators/videos`),
People (`creators/people`). Files: `pages/creators/` (`review.js`, `videos.js`, `people.js` the tabs, `page.js` the
shared head and strip, `sheet.js` the video sheet, `model.js` pure parts, `reads.js`, `sample.js`, `styles.js`), test
`tests/creators.mjs`.
- Gates: the line carries `{ feature: 'creatorProgram' }`; `menu.js` hides it (`menuFor`) and refuses it by address
  (`canOpen`) unless the agency flag from GET `/api/settings` is exactly `true` (`setFeatures` from `app.js`). v6
  never writes the flag. Team and owner only (the review route is team only). Per brand: `has_key` from GET
  `/api/trybe`; no key = "No creator program connected for this brand" and no review read (that route answers 400).
- Head: tab counts (To review, Videos live, People), "Trybe read 1:52 PM" from `synced_at`, Refresh (`trybe.sync`
  then both reads new). Strip: Creator spend (Meta) with its share of all Meta spend, Cost per sale (Triple Whale)
  as a bullet against the brand's goal cost per sale, Sales (Triple Whale), Waiting to load with the oldest age.
- To review: 9:16 cards grouped by creator, oldest first, "Waiting 4 days". The video sheet (`?video=<id>`): the
  player reads Trybe's 20 minute link on Play (always new, one retry, then "Could not load this video"), the
  transcript line, Approve (a confirm first: "Approving pays <creator> for this video."), Send back (off until a
  note is typed), Decline (a confirm: it cannot be undone). After a yes both reads are new; on a refusal the sheet
  stays with the server's words. No answer buttons for See as client or a viewer.
- Videos: the approved videos waiting to load (read only; loading stays on Creative > Production), then the live
  videos with Meta delivery and Triple Whale results, "Early" under the wait window (less than 2x the goal cost per
  sale spent), a totals row worked from the sums.
- People: a row per creator with live videos, the ladder (8 squares, a line after 3: filled = their `live[]` rows
  with an ad on, outlined = their `queue[]` rows not launched), spend, sales, cost per sale against the goal,
  "Quiet 12 days" at 7 days or more. What a creator is paid is never drawn.
- Review fixes: one review per video (`reads.js` ledger, brand + id -> sending / done / unknown, in memory and in
  localStorage `lx6.creators.reviews` so every tab of the browser shares it, never in the sample world; an approve
  is kept 90 days, a send back or decline 10 minutes or until a later review read lists the video again, a sending
  past 10 minutes reads as unknown; storage is read again and merged right before each write; checked in
  `review()`, in the sheet's `answer()` and when a card or sheet opens). A lost answer always leaves the video
  `unknown`, and the next try waits 3 seconds, then checks Trybe before it sends. An approve first reads the
  review list again and refuses a video no longer waiting ("Already reviewed"); a lost answer is checked the same way
  before anyone can press again. Every answer button is off with a busy state while sending; the Approve confirm
  starts on Cancel (tone 'bad'). After a yes the video comes off even when the new read fails. Only https thumbs and
  video links are drawn. A 404 on the video link says "Press Refresh to read it from Trybe"; no 4xx is retried.
- Owed, outside v6 (blocked in this PR): the engine's `readSettings` must pass `features` through (else the line
  never shows in production), and the ah `POST /api/trybe/review` should refuse a video whose stored status is not
  pending.
- Writes: `trybe.review` (ah POST `/api/trybe/review`), `trybe.sync` (ah POST `/api/trybe/sync`). Sample world:
  Northlake Golf (5 videos from 3 creators, 6 live, 2 waiting, 4 creators); every other brand has no key.
- Cut (plan): bar checks, frame stops, near-copy brackets, Load from the band, Own set / Pool grouping and budgets,
  the creator sheet, Suggestions (creator-moves), the all brands switch, filters, hook and hold, the client view.
- Live check owed: GET `/api/settings` through the engine returns `features.creatorProgram`.

## 2026-12-01: Meetings (Track A): Team meeting and Client call

Agency menu line **Meetings** (team and owner), two tabs: Team meeting (`meetings/team`) and Client call
(`meetings/client?brand=<slug>`). Files: `pages/meetings/` (`meeting.js` the page, `model.js` pure parts, `reads.js`,
`sample.js`, `styles.js`, `team.js`, `client.js`), test `tests/meetings.mjs`.
- Steps: Scoreboard, one pill per brand in the server's order (GET `/api/calls/open`, with the strategist), Agency,
  Finish. `?step=<brand slug>` keeps the step on reload. Present hides the rail and top bar and sets 16px text.
- Brand step: every number is the brand's weekly report for the last full week as it will be sent (GET `/api/report`
  through `fromFrozen`, draft or sent): five tiles, By platform, Day by day, What we changed, Best ads (frozen ads
  when the report has them, else the live ads), Last week's tasks (team only, tick in place), Being made. No report
  row: "Report not made yet" and Make it (team). Store sales label from the report scope ("All channels" until the
  Reports track freezes `store_scope`).
- Typed band, one box at a time: Tell the client, This week's plan, Tasks (owner and due from `calls.parse`), What
  we need from the client, Team notes (folded, hidden in Present). Each box says where it goes. A text box saves 600ms
  after typing stops; a list row saves at once. The call is read again every 4 seconds while visible and other
  people's typing lands in every box this tab is not typing in. A failed save says "Not saved. Your typing is kept in
  this tab; retrying." (kept in sessionStorage until it lands).
- Client call: the brand step for one brand, no tasks, owners, plan, team notes, Scoreboard or Agency. Typed: Your
  news, What we need from you, What we are sending you.
- Finish sends `v6: true`: nothing posted to Slack, no model call. Empty call: "Nothing typed on this call." Reopen.
- Writes through `write.js` only: `calls.state`, `calls.parse`, `calls.finish`, `calls.reopen`, `actions.done`,
  `report.generate`. Sample mode keeps the call in this tab and sends nothing.
- Worker (account-health `callscreen.js`, `meetings.js`): GET `/api/calls/open`, op saves on PUT `/api/calls/state`
  with a `rev` compare and swap (new column `p_call.rev`), `finishCall` with `v6: true`, `confirm` with `quiet: true`.
  The old screen (`?open=calls`) is unchanged.
- Not built (plan "after"): Past tab, clock, Coming up, phone pass, typing hint. The Scoreboard is a plain table, not
  the kit `dataTable` (its cells hold a goal and a state chip).
- Live checks after merge: not run yet (needs the deploy). See the PR for the list.
- Review fixes (same day): sent ops leave the queue by identity, so typing during a slow save is never dropped; an
  older poll answer is ignored; a refused batch is retried one op at a time and typing refused because the call was
  finished is kept in this tab and goes in on Reopen; Try again and a brand switch stop the old controller; the
  client call shows no task counts or names. Worker: a v6 Finish skips the task place hook (no calendar block, no
  model), the old screen's whole-state save and Finish are refused on a call typed in v6 (409), Finish claims the
  row first (two presses make each line once), deleted Tell the client lines come off the draft after a Reopen, and
  the rev ALTER only swallows "duplicate column".

## 2026-12-01: Ask panel (P7)

The Ask panel, docked at the right of every page. Files: `pages/ask/` (`panel.js` the panel, `model.js` pure parts and
the thread controller, `reads.js`, `sample.js`, `styles.js`), test `tests/ask.mjs`.
- Opens from the top bar button (desktop and phone rows, `shell.js askButton()`), Ctrl K or Cmd K (the panel owns it and
  toggles), and any page's `ctx.ask(text)` (router `lx:ask`; with text it asks at once, without it opens and focuses).
  Mounted once from `app.js`; a body level aside, so a page redraw never closes it, and it follows the route: the head
  says "about <page>" and the context line "Asking with this page: <title>, <brand>, <dates>".
- 1280px and wider the page narrows (`body.lx-ask-on .main` padding, then a `resize` event); 768 to 1279px it lies over
  the page; under 768px a bottom sheet over a scrim (a tap on the scrim closes it). Esc closes it.
- Writes `ask.send` (POST `/api/ask`, in `KEEP_CACHE`: asking changes no number) and `ask.apply` (POST `/api/ask/apply`,
  empties the read cache). Body: `question`, `history` (the last 4 good turns), `runId`, `screen` (page, route, brand,
  dates; no page summary yet). Live steps from GET `/api/ask/progress?id=` every 2 seconds while waiting.
- Every answer is a card (question, plain text lines, source line, Ask why with `full: true`, Open the page from a small
  v5 line to v6 route table; an unknown line has no link). A 200 with `{ error }` is an error card with Ask again.
- Every proposal is its own card (a grouped one lists its items, Apply all). Nothing changes until Apply: then
  `ask.apply { id }`, a toast with the server's words and `router.refresh()`. No thanks sends `{ id, cancel: true }`.
  A second tap the server refuses shows on the card. No Apply for a client, See as client or a read only viewer.
- Thread per person and brand on this device (`saveSetting('ask.thread:<brand id or all>')`, the last 12).
- Sample mode: three answers to the Home questions (plain with a chart as text, one proposal, one grouped proposal);
  nothing is sent. The panel calls `sample.js sampleWrite` itself in sample mode instead of `setWriter`, so it never
  replaces another page's sample writer.
- Cut (plan): Stop button, Reports cards and page, hand off cards, findings, full history page, inline charts (shown as
  text lines), page summaries (`ctx.askContext`), client mode, schedules.
- Review fixes (same day): a refused Apply shows the server's words and "Check Changes to see whether it went through"
  (never "Not applied"); a grouped Apply that partly fails is "Partly applied" in the warn tone, failed lines first;
  one thread per brand id (a Map), so an answer that lands after a brand switch saves to its own brand and the busy
  guard is per brand; a second Apply while one is in flight does nothing; `ask.send` times out after 120 seconds
  ("No answer came back. Try again."); progress is read with `readNoStore`, one loop per thread, stopped on `done`,
  the answer or close; the panel closes on `lx:unauthorized` and sign out drops every `ask.thread:*` setting (one line
  in `app.js signOut`); the page name, brand and dates come from the route (`pageTitle`, "Ads > Meta"), not the tab
  title, and repaint on `lx:range`. `router.js` unchanged.

## 2026-12-01: The write door (S0)

v6 can now send writes, through one door only: `write.js write(name, body)`. The list of names is fixed (13: the
Meetings writes `calls.state`, `calls.parse`, `calls.finish`, `calls.reopen`, `actions.done`, `report.generate`, and
the Reports writes `read.draft`, `read.save`, `read.approve`, `report.send`, `report.skip`, `report.link`,
`points.write`). A name off the list is refused before any network. Every write goes straight to the account-health
worker, never the engine. Sample mode sends nothing and answers `{ ok: true, sample: true }`. After a success the read
cache is reset. `tests/readonly.mjs` holds its own copy of the list (adding a write means editing the test);
`tests/write.mjs` checks the body, token, errors, sample mode and the cache reset. No page uses it yet.

## 2026-11-30: Video ads play in place (Reports, Home top ads, ad sheet, tables, Ads panel)

Cole, live: video ads in Reports Best ads did not play. One kit part now does it everywhere: `kit/admedia.js`.
- A video card shows its thumbnail with the play mark. A click (or Enter or Space on the focused card) plays it
  right there in an inline `<video controls playsinline>`; the X puts the picture back. Shift+Enter opens the ad.
  Still images are unchanged (a click opens the picture).
- Small pictures (Home Top ads rows, table thumbs, small cards, the Ads page panel) play over the page.
- The file, in order: the ad's own url (the design sheet), GET `/api/ad-video?ad=<id>` on account-health (its
  `src`, read fresh), then GET `/api/ad-original?ad=<id>` (the full size still, said as such). A file that will
  not play falls through. Nothing answering says "Video could not load", never a broken frame.
- Reads live in data.js (`adVideo`, `adOriginal`), GET only. Sample mode has no media files, so sample videos say
  "Video could not load" (the design sheet plays its own clip). Test: `tests/admedia.mjs`.
- The number panel shows no ad cards today, so nothing changed there.

## 2026-11-30: Audit fix pass (Home, Ads, number panel, Reports) on top of Cole's 10 fixes

Read only (GET through data.js read()); no new reads. All 25 test files pass.
- Home Today: the chip, the number and the line agree. The line prints the completed hours the chip compares
  ("To 9 AM: $1,033 vs $1,093 Sun, Nov 29"), on the hero and the Store sales, Ad spend and Store MER tiles.
  Chips show the arrow only, no minus sign.
- The hero's day arrows set the page range (picker, tiles and panel follow); no mixed-day panel.
- Top bar 768 to 1099px: the page controls fold into the row 2 chip (opens the same sheet); controls 44px tall.
  Every as-of time in the top bar is in the brand time zone. The MER strip says "Store MER today ... Checked 9:00 AM"
  only for a check-in from today, else "Store MER, last check-in ... Last check-in, Sun 8:02 PM".
- Number-only tiles keep their own height. Hourly hero: scale = today plus the compare up to now, compare line
  stops at now, MER line thinner and gray (bars lead), goal name at the right end, 14-unit labels, no tick under Now.
- Sales by channel: empty cells say "Not yet" (a window with today) or "None", no ROAS without credited sales,
  phone rows are cards, tablet gets a scroll fade. Raw network errors read "Could not reach the server".
- Reset dialog starts on "Keep my layout". Tap targets: 44px boxes or hit areas under 1100px or a coarse pointer.
- Lines on charts that are not drawn are not struck through. Part weeks keep the orange, lighter. Sale phases are
  gradient bars. Reduced motion drops animation delays. Compare picker hides "A week back" when it equals the
  previous period. Changes sub line drops zero counts; "1 billing row is".
- Ads: ROAS and CPA show "Could not load" when sales failed; ad sheet tabs keep focus (Escape works after a tab
  click); orders cell labels carry the number; a failed rules read says "Goal not loaded" (one retry); hyphen and
  case-insensitive brand slugs, with a toast for an unknown brand; typed TikTok and Amazon tabs open their
  not-connected page; preset copy reads "Not in <app> yet: ... CTR here is link CTR."; search with no match says
  so; legend drops Sales when it did not load; no pixel preset or second results item without Triple Whale;
  "No goal set" only when neither goal exists; health line notes on hover; status words On and Off (metrics
  plainStatus, also Home and Reports); ad sheet: team-only chips, "Still image" for hook and hold, dates as Nov 29,
  path once; Rows picker has no "No breakdown".
- Number panel: a one-day bar is the header number; the days note when Amazon ads spend has no daily split;
  goal and break-even pills in a right gutter; change counts are 18px pills with names; one change count with Home
  and Reports (metrics changeSplit), labeled "Team changes (n)"; "Ask in the current <app>" links to the live app;
  the by-day reason sits above the chart.
- Reports: "See as client" and "Back to team view" in the profile menu (this tab). Client view: only changes with
  a client line, said as "Our team", no draft pill, no error boxes ("Best ads arrive with the sent report"), no
  See all link. The day table says what the days leave out (Amazon ads) and that Store MER by day uses the days.
- Ad spend = every connected ad platform plus custom ad spend (brand costs marked as ad spend), one number; the
  row is "Custom ad spend"; the tip says "All connected ad platforms plus custom ad spend, added up by <app>."
- Screens: the rebuild folder, screens/v6/audit/final/. Summary: screens/v6/audit/audit-summary.md.

Still open: Triple Attribution models (backend), the Top ads and multi-day Meta trees through the preview proxy cap
(live is fine), the TikTok and Amazon views on live data (no brand has them), markers on lines (Cole to say).

## 2026-11-30: Live audit fixes 5, 6, 7, 9 (sources, chips, spend, attribution)

Read only (GET through data.js read()); one new read use: the profit hub store read (/api/hub/store) for Reports.
- 5. Source icons: kit.js `srcIcon` is THE source icon on a number: focusable (tabindex 0, role img, aria-label) with
  the shared hover and keyboard focus tooltip from sources.js `sourceTip` (where it comes from and how it is worked
  out; the app icon on New customer MER: "Calculated by <app>: new customer sales / ad spend", Cost per new customer:
  "ad spend / new customers"). Used by kpiTile (Home, Ads, Reports tiles), metricCard and its formula rows, the number
  panel head and rows, Home's hero chips, breakdown rows, ad and change rows, barList, stack and source legends,
  platformLabel, ad cards, the ad sheet and plain table heads. sourceBadge's tip uses the same text. A logo inside a
  link or button stays plain.
- 6. "not connected yet" chips (kit/blocks.js notConnected): plain words "Not in <app> yet: <thing>." with a clock
  icon, TEAM ONLY (null for a client or the team viewing as a client; the Ads health line drops them for clients).
  Real states ("The store is not connected") keep their words for everyone. Wired: Reports Store strip Conversion rate
  and Add to cart rate (metrics.js `storeFunnel`, /api/hub/store sessions and carts over orders, previous period).
  The full list of chips, routes and what is still missing: the rebuild folder, screens/v6/audit/not-connected-audit.md.
- 7. Ad spend is the platforms' sum everywhere (it was). The visible "The store read says $X; the platforms say $Y"
  line is gone (metrics.js and Reports). metrics.js `spendGap` puts `gap` on the Ad spend metric; the number panel
  shows an info icon beside the source only when the gap is over 5%, and its hover and focus tip gives the plain cause
  (Triple Whale's blended spend leaves Amazon ads out when its Include Amazon setting is off; or it counts channels no
  platform read covers: Snapchat, CTV, affiliate payouts, custom costs). Not a time zone (each platform's day matches
  Triple Whale's to the cent). Proof with numbers: the rebuild folder, screens/v6/audit/spend-gap.md (private).
- 9. Attribution: First click (fullFirstClick) and Last click are stored and wired; First click is greyed only on a
  brand with no Triple Whale connection. Triple Attribution and + views are NOT in tw_ad_attr (the journeys API has no
  such model): still disabled. What the backend needs: screens/v6/audit/attribution-backend-needs.md.
- Tests: tests/sourcefix.mjs (new: tip texts, srcIcon focusable with tooltip, every tile's icon incl. New customer MER
  and Cost per new customer, no bare logos on number surfaces, spend = platform sum, gap hover only over 5% and never
  in the state note, chips plain and hidden for a client, store funnel wired, picker states); reports.mjs gap test
  updated. All 25 test files pass.

Verified on real data (one brand, 7 days): 21 source icons on Home, all focusable and labeled; keyboard focus and hover
tips on New customer MER and Cost per new customer; the Ad spend panel shows the gap icon on a window with a 6% gap and
none on a 4% window; no gap line anywhere; Reports shows the conversion and add to cart rates; dark and light, 1440; no
sideways scroll; only the proxy's known 502s. Screens: screens/v6/audit/sourcefix/.

Still open:
- Snapchat, CTV (Vibe) and Impact affiliate spend are in Triple Whale but no hub row sends them, so Ad spend misses
  them on brands that run them (backend: add them as /api/hub/paid?platform=all rows; v6 adds them with no change).
- The one-day hourly chart's spend and the agency MER strip are Triple Whale blended (no other hourly read).
- Triple Attribution models wait on the backend sync.

## 2026-11-30: Live audit fixes 1, 2, 4, 8, 10 (Cole, final; they override the 11-29 "dot columns" note)

Read only (GET through data.js read()); no new reads; data.js caching is another part of this audit.
- 1. ONE bar style: the single day hero (Home and the number panel, desktop and phone) is the ember gradient bar by
  hour again (kit/ember.js hourlyMarkup: dots only when promo is true, the #/design?promo=1 render). A page cannot ask
  for dots (style 'dots' still draws bars). Legends name the day, no "1 dot = $X". Captions on #/design, #/gallery and
  the panel comments say bars.
- 2. Home on a range of 2+ days: the big number is the WHOLE range (Last 7 days = 7 days of store sales) and the stats
  (ad spend, new customers, cost per new customer, Store MER) are the range's too (homedata rangeTotals: the metric's
  own range total, else the sum of the days). The compare line is the whole earlier range. The arrows step whole
  ranges (window.js stepRange through setChoice: Last 7 days -> Nov 16 to 22; stepping back on to the latest dates
  gives the preset back; never past yesterday). The bars no longer pick a bucket. A single day's number only shows
  on a one-day range (unchanged day arrows).
- 4. Number panel accent: the ::before layer covers the panel with its radius and paints a 2px strip, clip-path
  inset(0 round <radius>) holds it inside the rounded corner (right panel and phone sheet).
- 8. Month pace: no triangle at the bar end; prints "$92,000 of $50,000 · 184% of plan" (spend past plan adds
  " · Over"); a full bar keeps its rounded end (kit/monthpace.js paceWord). The gallery's Month pace uses the same
  component.
- 10. Tiles: "Customize" is "Edit layout"; every change saves as it is made (commit saves, then the status line says
  "Saved <time>"; "Changes save as you make them" before the first change); Done only leaves; "Reset to default
  layout" asks in the page (kit confirm dialog, "Keep my layout" / "Reset layout"). Enter finishes a section rename.
  Triple Whale notes: the rebuild folder, screens/v6/audit/tw-edit-notes.md.
- Tests: tests/livefix.mjs (new: whole-range steps and totals, accent clipped, pace words and no triangle, Edit layout
  autosave and in-page reset); ember.mjs and tiletrend.mjs now check bars and no dots outside the promo. All test files pass.

Verified on real data (one brand): Home Yesterday, 7 days (and its previous-7-days arrow), 30 days; the panel on 7
days (accent follows the corner); Edit layout with a resize and the reset dialog; Reports weekly pace; Ads one day;
#/design and #/gallery have no dot columns; dark and light, 1440 and 390; no sideways scroll; only the proxy's known
502s. Screens: the rebuild folder, screens/v6/audit/livefix/.

Still open:
- Points on lines (the running MER end point, the Ads daily chart points, the Reports line points) are line markers,
  not dot columns; left as they are. Say if those should go too.
- The pace bar's day tick on the last day of a month sits on the bar end and reads like a cap.

## 2026-11-30: Speed, the session read cache (Cole fix 3)

- kit/cache.js: every GET answer kept for the session (memory, then sessionStorage up to 1.5M characters each and 3M
  in all), key = person + worker + whole path. A kept answer paints at once and is read again behind past its maxAge;
  the page redraws (lx:fresh) only when the answer changed. Errors never kept. Older than 6 hours: wait.
- data.js read() / readRec() go through it, GET only as before; reads.js load() wraps readRec (one cache). The
  IndexedDB copy still paints first on a new visit. Sample mode: memory only.
- prefetch.js + router.js: after a brand page's reads go quiet, its profit reads are made again for Today, Yesterday,
  7 and 30 days (and their compare windows), two at a time in idle time; never Google Ads or the change log; stops on
  a brand change.
- tests/cache.mjs. Before/after numbers: the rebuild folder, screens/v6/audit/speed.md (reload 1.0s -> 0.2s to the hero,
  Today 6.0s -> 3.6s, 30 days settled 5.4s -> 3.5s; cold first load unchanged at about 8s).

## 2026-11-29: Ember Night look (Cole's design notes, final)

They replace the earlier "flat bars", "gray compare bars", "dots off" and "straight lines" decisions. Read only (GET
through data.js read()); no new reads.
- 1. Single day hero = DOT COLUMNS again: Home hero and the number panel's Store sales by hour, desktop and phone
  (kit/ember.js hourlyChart default; grainChart('hour') draws it on a phone too, 420 wide). One dot from the ladder
  (dotValue of the day's tallest hour), legend "Sat, Nov 28, 1 dot = $50". Home phone no longer has its own bar
  chart. style: 'bars' draws gradient bars by hour (Ads one day, the panel's Ad spend row). Promo unchanged.
- 2. Every other bar is the ember gradient with rounded tops (kit/bar.js + kit.css): SVG fill url(#lx-bar-grad), the
  one gradient ensureBarDefs puts in the page (flat --data if it is missing, e.g. in a shared picture); HTML bars a CSS
  gradient of the same stops. BAR.radius 4. Columns, horizontal bars, in-cell bars, ranked lists, stacks, the
  histogram, charts.js bars and the gallery parts' fills.
- 3. Compare period = ONE dashed step line over the bars (kit/bar.js stepMarkup): hero, Store sales (Home, Reports),
  barsChart, the panel's day bars (any count, the 31-bar switch is gone), charts.js barChart, the hourly bars. No gray
  compare bar anywhere (columnMarkup draws only the data column; .hc-cb, .bc-cb, .lg-sw.cmpbar, .bar-c removed).
  barList's prev is a dashed tick on the row's track. Legends say "Dashed: <dates>"; the panel's notes and Home's
  comments no longer say gray bars. Token --ch-step.
- 4. One orange: --data #F26411, --data-hi #FF8A3D, --data-lo #EC5A0B are set once in the light block of tokens.css and
  no dark block sets them, so bars, dots and the hero number match in light and dark (dark used to read brighter at
  #FF7A1A). Only --glow-a differs. --brand-ink still changes by theme for small orange text.
- 5. Lines are monotone cubics (new kit/curve.js monotonePath, the d3 curveMonotoneX rule): hourly Store MER, lineArea,
  spark, straightLine, multiLine, charts.js lines and sparklines (now --data, not the old two-color gradient), Ads
  daily chart and ad sheet lines, the gallery's lines. No area fill unless the line is a total (lineArea area: true:
  Home's running total and the gallery's running sales vs plan; kit/metric.js sparkline area dropped).
- Pages: #/design (bar section text, the hourly samples are dots, captions "dashed: ...") and #/gallery match.
- Tests: tests/ember.mjs (new: dots on the single day hero for Home and the panel, desktop and phone; no gray compare
  bars and one step path; identical gradient stops in both themes from tokens.css; every monotone control point and
  sampled curve point inside the two points it joins; no area unless a total). bars, home, lastpass and tiletrend
  updated to the new decisions. All 22 test files pass.

Verified on real data (one brand): Yesterday, 7 days, 90 days on Home; the panel on one day; the weekly report; Ads
Meta on sample (the real 7-day campaign read is cut by the proxy); #/design and #/gallery; dark and light, 1440 and
390; no page errors beyond the proxy's known 502s; no sideways scroll. Screens: screens/v6/ember/ (home-1440-dark,
home-1440-light, home-7d-1440-dark, home-7d-1440-light, home-390-dark, metric-1440-dark, metric-390-dark,
ads-meta-7d-1440-dark, reports-week-1440-light, reports-week-1440-dark).

Still open:
- The gallery parts (pages/gallery/parts.js, parts2.js) and Reports' old .rpc-bar styles draw their own rects: they
  get the gradient by CSS class but keep their own corners (not barRect). Move them onto barRect when they go to kit.
- Tile trends that are running totals (Home sales and spend by hour) draw without a fill; the rule allows a soft fill
  there. Cole to say if he wants it.
- A part week or month bar stays flat --data-2 (it is the "part" kind, not the orange), and --data-2 still differs by
  theme.
- A bar shared as a PNG or PDF falls back to flat --data (the page's gradient def is outside the captured node).

## 2026-11-29: Chart decisions, last fix pass

Fixed (read only, GET through data.js read()):
- Lines are straight point to point everywhere (kit/ember.js linePath): the hourly Store MER line, tile sparks,
  lineArea and its compare and estimate lines. The curved path stays only in the promo render (#/design?promo=1).
- Home phone, one day: the hero draws the same hourly chart as a desktop at phone width, with the Store MER line,
  right axis and goal line on by default (plain bars only when the legend switch turns the line off).
- Home Changes: a row's side sheet now has the "3-day result" (metrics.js changeWindows + changeResult): the changed
  ad, ad set or campaign, 3 whole days before the change day against up to 3 whole days after it (ending yesterday),
  Spend, Sales, ROAS, Orders and CPA, the model named. An ad reads its own days (hub ad-days); an ad set or campaign
  reads the campaign tree a day at a time. A change with no whole day after it says when the first one is; an
  account change says only ad, ad set and campaign changes have a result. The change log read ends at 14:00 UTC the
  day after the window (covers every zone west of UTC) instead of a whole extra day.
- Month pace prints the plan of the month it shows (kit/monthpace.js planForMonth, the workers' goalplan rule: the
  month's own key, else "default" while it still covers that month). A past month never prints the current month's
  plan (the client read's goals always carry the current month). Home and Reports share it.
- Ads tiles on one day: the 7-day fallback is gone, as on Home. Today the Meta Ad spend tile is Meta's own spend as a
  running total by hour (pacing read); every other one-day tile has no line. The 7 days before a one-day window are
  no longer read on Meta or Google.
- Source chips never cut their text (kit.css .eb-src and Ads .ads-src wrap inside the chip). Sales by channel's chip
  is shorter: "Spend: each platform · Total: store sales" (the model is in the subtitle).
- Test: tests/lastpass.mjs (each month's own plan, straight lines, the 3-day result windows, the phone MER line,
  no 7-day fallback on Ads).

Preview only (not in the repo): the read-only proxy closes a { rows: [...] } answer the read tool cut at its size
limit after the last whole row and flags it _preview_cut, so the change log shows on real data (with "The change
log holds more rows than one read brings back"). The live worker never cuts.

Verified: all 21 test files pass; real data on one brand (Yesterday, 7 days, 14 days, a custom window, September and
October monthly, the weekly report), sample mode (Home, Ads ad sheet, Reports); dark and light, 1440 and 390; no page
errors beyond the proxy's 502s on reads past its size cut; no sideways scroll.

Still open:
- Online store only (Shopify 'web') Store sales: no read sends it; the honest scope label stays on every screen.
- One-day lines for Orders, New customer MER and Cost per new customer (Home) and every Meta tile but Ad spend
  today: no read goes by the hour (the live hourly read's orders field is all zeros), so they draw no line.
- Amazon sales read (Amazon sales, ROAS, TACOS tiles): not wired; no preview brand has an Amazon tab. TikTok tiles are
  code only (no preview brand has TikTok).
- Sale day page is still the old app; the Agency "All brands" table (replacing "By hour, every brand") is not built.
- Through the preview proxy, 2+ day Meta campaign trees (and so Top ads, Best ads and the Meta Sales tile on 7 days)
  fail on size; the Google tab and the sample world show the multi-day chart. CTR and frequency by day needs 14+ days
  of one ad, which the preview cannot open on a long window; it is not proven on screen.
- Reports "What we changed" has no 3-day result (Home's side sheet has it).

## 2026-11-29: Chart decisions integrated (shared kit changes from the page agents)

Done in the kit and metrics (read only, GET through data.js read()):
- kit/bar.js barList prints whole dollars on every row and tooltip when a money list holds $1,000 or more; Home's
  own rewrite is gone.
- kit/storesales.js (new): the ONE Store sales chart (storeSalesBars, moved from pages/home/charts.js) and the straight
  Store MER line (straightLine). grainChart({ store: true }) draws it for day, week and month; Home and Reports use
  it. Partial buckets are kind 'part' with "(N of 7 days)". Legends say "Store MER goal".
- kit/ember.js: wireTip and legendItem shared (chartTip, legendItem); hourlyChart, barsChart, the phone hour bars and
  lineArea take padL / padR; the metric panel's Today by hour rows share one inset, so the hour axis lines up.
- kit.css: chart lines draw in --data (the headline orange); the ratio x prints at full size; the tile head wraps on a
  phone and the chip can shrink; the source is a chip in every card head (kit/blocks.js block), never in the subtitle.
- kit/tile.js: a miss on a lower-is-better metric reads "over goal" with an up arrow (Ads' swap removed).
- kit/table.js: a custom cell gets { whole, cur } (and total: true on the total row); the compare line under a cell
  follows the column's whole-dollar rule.
- kit/monthpace.js: "$80,000 of $50,000 (160%)", "Over" only for spend past plan. Reports' Month pace reads the one
  month plan (monthPlan) for live and sent copies, so Home and Reports print the same plan.
- kit/channels.js: the in-cell bars say once, in the table caption, that they run to the largest row.
- metrics.js: creditBySource, isNoise, wholeMoney, beforeAfter and foldSame moved here (homedata re-exports);
  Ads Meta changes fold the same tool echoes. adDays carries impressions, reach, clicks, ctr and frequency; ads()
  carries curve; adPlacements is a metrics read (pages/ads/reads.js keeps its old names as thin wrappers).
  adSpend's series adds a non-platform row by day when the hub series carries it, else names it in seriesNote; Home
  says under the Store sales chart that Store MER by day leaves that spend out.
- defs.js: "Meta sales" / "Google sales" (rule 1), formulas "Meta sales / Meta spend"; panel parts and gap rows
  say "Sales".

Not done (open):
- Amazon sales read for Ads tiles (Triple Whale Amazon sales with the orders fallback): no read wired yet.
- The hub's daily series has no Amazon ads spend, so a 2+ day range's per-bucket Ad spend and Store MER still leave
  it out (said on screen). Needs the worker to send it by day.
- Hourly lines (hero Store MER, tile sparks) are still smoothed; the phone one-day hero has no Store MER line.
- Pages still compute wholeColumn themselves in a few places (correct, now redundant with the table's cell arg).
- Online store only (Shopify 'web') Store sales: no read sends it; the honest scope label stays.

## 2026-11-29: Batch 1b, dots off and a trend on every tile (decided A and B)

Fixed:
- A. Dots off in the app. Every single day hourly chart (Home hero, metric panel, Ads one day, gallery hero, the
  design sheet) draws SOLID BARS: the same ember ramp, a soft glow layer behind the bars, the running MER line, the
  compare day dashed, the same hover and keys, and a normal $ axis with 2 or 3 round ticks. The legend names the day
  ("Sat, Nov 28", "Today"); "1 dot = $X" is gone. kit/ember.js: hourlyChart draws bars unless `promo: true`;
  the dot pillars live only in the promo render (#/design?promo=1). The SVG text comes from the new pure
  `hourlyMarkup(o)` (node tests read it). grainChart('hour') returns kind 'hour' (was 'dots') and style 'bars' or
  'dots'. Dead dot code removed: dotUnit, every page's dotValue call (Home, metric panel, Ads Meta today and one day),
  the design sheet's Dot ladder block (now a sample hourly bar chart). dotValue and DOT_LADDER stay for the promo.
- B. Every Home KPI tile shows the number, the change against the compare, and a trend line. More than one day: the
  trend is at the page grain (day, week, month; rates from their parts). One day (Today, Yesterday, any day): store
  sales, ad spend and Store MER trend BY HOUR (sales and spend as a running total, Store MER as the running MER);
  Today runs to the hour in progress with the compare day's same hours dashed (yesterday by default, the picker's day
  when set), a closed day shows all 24 hours with its compare day dashed. Any other metric falls back to the last 7
  days by day and its caption says "Last 7 days, by day". Large and Wide draw the same trend as a full chart (lineArea:
  axes, the compare dashed, hover and keys, goal or break-even line). Custom tiles go through the same tile (number
  and spark as the plain tile, Line as the full chart, Bars as bars of the same points, Split adds the source split).
  The big designed cards keep their own layouts. Code: homedata `trendKind`, `hourTrend`, `HOURLY_KEYS`,
  `LAST7_CAPTION`; Home `trendFor`, `trendChart`, `dayPair` (one read per day, shared with the hero). The old
  `hourlyFor` is gone. Gallery Home group: new "Tiles on one day" item (real hourly reads on Yesterday).
- Test: tests/tiletrend.mjs (bars not dots outside promo, 2 or 3 money ticks, promo keeps dots, no page picks a dot
  value, hourly vs last 7 days vs grain, today cut at the current hour with the same hours dashed, a closed day).

Verified: all tests (public.mjs and readonly.mjs only their known mockups/a-d failure; tiletrend.mjs new, 8 pass);
real data on one brand (Today, Yesterday, 7 days, 90 days), sample mode light, dark and light, 1440 and 390, the promo
render still dots; no page errors beyond the proxy's known 502/500 on reads past its size cut; no sideways scroll.
Screens retaken in screens/v6/batch1b/final/: home-1440-dark, home-1440-light, home-7d-1440-dark, home-90d-1440-dark,
home-390-dark, home-today-1440-dark (new), home-customize-1440-dark (Today, an Ad spend tile at Large: the hourly
full chart), metric-1440-dark, metric-390-dark, ads-meta-1440-dark, hover-tooltip-1440-dark, and the gallery on real
data: gallery-<group> for every group, gallery-themes, gallery-customers-light.

Still open:
- The default Home layout has no Ad spend, Store MER or New customers tile (the hero and the cards carry them), so the
  hourly tile trend shows only once someone adds one. Adding two small tiles would leave a half row; Cole to say.
- Orders and New customers on Today have no change chip: no hourly read of them, and a part day against yesterday's
  whole day would mislead. They show "Yesterday 201" and the last 7 days.
- The phone hero on a closed day still draws the kit's plain bars (no MER line), muted, as before.

## 2026-11-29: Batch 1b, three decided fixes (store sales scope, mark names, tile grain)

Fixed:
- Store sales source. Store sales and Store MER are meant to be the ONLINE STORE only (Shopify orders with
  source_name 'web'). Checked the real reads: /api/client `totals.sales`, `rows[].sales` and `hours[].sales` are
  Shopify sales minus tax over EVERY channel (on one brand the Amazon orders a sync app writes into Shopify are inside
  it); `total_sales` is the same plus tax. /api/hub/store `cur.revenue` is the same figure; its `amazon` and
  `tiktok_shop` blocks are Triple Whale's separate marketplace numbers (empty on that brand). No read carries a web
  only split (the only orders source_name query in the workers is account-health `amazonOrdersByDay`, used by the
  client daily and frozen reports, not served as a route). So: metrics.js `STORE_SCOPE` / `storeRead` / `scopeOf`.
  Every /api/client answer goes through `storeRead` (metrics loadClient, dayHours, the gallery's 90 day read). When a
  read sends `web_sales` (or `sales_web`, or `by_source.web`) on the totals, every row and every hour, that figure is
  store sales everywhere (hero, tiles, panel, Store MER, pace, Reports, sources total, gallery; `web_orders` too for
  AOV) and the label reads "Online store only" / "Online store sales, minus tax". Until then every place says one
  thing: chip and note "All channels, online store split not read yet", panel subtitle "Sales minus tax, every
  Shopify channel" (the catalog formula). Shown on the Home heroes, the Store MER card, the pace card, the sources
  total, the panel chip and note, the Reports hero and Store block, the gallery hero and tile tooltips. "Website only"
  and "Total sales minus tax" are gone. Test: tests/scope.mjs.
- Mark names on bar and line charts sit at the RIGHT end of their line, inside the plot, right aligned (kit
  `markSpots`): above the line, else below, else further out, never on the last bar, the last point, a value label or
  the other name; left of the last bar when the right end is blocked. barsChart, lineArea and the panel's day bars
  (its pills now step around the value labels instead of dropping them; the last bar's value always shows). The
  panel's `marksLeft` override is gone. hourlyChart keeps the left (ticks outside the plot, MER line ends right).
- Home tiles on a week or month grain draw weekly or monthly points: sums by bucket, ratios from their parts
  (`parts` on ratio metrics: store MER, new customer MER, CAC, AOV, ROAS, CPA; `homedata.tileBuckets`, kit
  bucketize / bucketRatio). The compare is bucketed on its own dates. A ratio with no parts stays by day and says so.
  Test: tests/grainmarks.mjs.

Verified: all tests (public.mjs and readonly.mjs only their known mockups/a-d failure; scope.mjs and grainmarks.mjs
new, all pass); real data on one brand (Yesterday, 7 days, 90 days; Home, Store sales and Store MER panels, gallery),
sample mode 90 days light, 1440 dark and light and 390 light; no page errors (only the proxy's known 502/500 on
reads past its size cut); no sideways scroll. Screens retaken in screens/v6/batch1b/final/: home-1440-dark.jpg,
home-90d-1440-dark.jpg, metric-1440-dark.jpg.

Still open:
- No online store split in any read. Needs a worker change (Shopify orders by source_name, or a web_sales column in
  p_shop_daily / the client read, and by hour for the live day). Then the app switches by itself.
- Orders, new customers and AOV are every channel too (no web_orders in the reads).
- The Home sources table still treats Amazon credited sales as outside store sales; on a brand whose Amazon orders
  sit inside Shopify that is not quite right until the split exists.
- In sample mode the weekly ghost's first point is a cut week (the compare window starts midweek), so it reads low.

## 2026-11-29: Batch 1b last fix pass

Fixed:
- Fix 8 (Meta 7 day, month and 90 day spend on Home): proved on the read path. The preview's read tool cuts any answer
  over 60,000 characters; a one day Meta campaign read is about 51,000, so every longer window failed and adSpend()
  marked Meta missing. metrics.js now (a) reads a 2 to 31 day Meta window a day at a time and joins the days when the
  window read fails (`paidRow`: counts and money summed, series and campaigns joined, every day must answer or the
  window stays failed), used by platformSpend (Meta), roas / cpa and metaDaily; and (b) for longer windows takes
  Meta's own spend by day from the client read's `meta_spend` (the daily Meta sync) when the campaign read fails. On
  the live worker neither path runs (the window read answers). Home 7 days and 90 days now show Ad spend, Store MER,
  CAC, new customer MER, Spend by source and the source table with no Incomplete. The Meta 7 day ROAS sparkline column fills on Today.
- Fix 7 (empty cards): Store MER and Spend by source draw the last whole day (back 7) with "Nov 28, the last day
  that loaded" when a window's spend still fails, never a sentence (`lastWhole` on Home).
- Fix 4 on Ads: a single day on Meta and Google is by hour, like Home and the panel (`dayHourChart` in
  pages/ads/shared.js). No platform reads spend by hour for a closed day, so the dots are store sales by hour (same
  dot value as Home), the platform's day spend sits in the subtitle, no goal band. Today on Meta keeps Meta's own
  spend by hour (pacing read). The two tabs agree. The 7 days to a one day window are no longer read.
- Ads tiles: the goal read is the table's (kit miniBullet, the small "under" / "over" word beside it).
- Home tiles on Today: the 7 day spark gets its dashed compare (the 7 days before, read as their own window when
  the read's prev block has no days). Store MER by day bars are taller so the axis and goal names do not crowd.
- Legends name a closed day the same everywhere: kit `dayTag` ("Sat, Nov 28") on Home, the panel, Ads and the
  gallery hero.
- Client view (See as client): Home Changes shows no Meta events switch, no Undo, no read limit note; the report's
  What we changed shows no switch, no partial note, no "behind the switch" line; the strip and the Agency button are
  hidden; no "not connected yet" text (checked by text count, 0 on both pages).
- Our read: one column at a reading width (80ch), short title lines as small heads, one paragraph per block, the
  whole text shown.
- Gallery: real data on Sources that add up (credited sales by source plus the uncredited rest of store sales), Coming
  up (sale phases and scheduled changes on the 14 day ruler), the sale day by hour (today's sales, spend, running MER
  under the sale phase; orders by hour are not read yet) and By hour, every brand; the CTR and frequency panel prints
  ratios with 2 decimals; the hero legend names the day; the Changes table's name column is wide enough to read.
- Gallery 390 shots were 0 bytes (a dpr 2 phone page of 36,000px is past the screenshot limit): retaken at dpr 1.

Verified: all tests (public.mjs and readonly.mjs fail only their known mockups/a-d check); real data walk on one brand
(Today, Yesterday, 7 days, 90 days; Home, Ads Meta and Google, panel, Reports week, month and client) and sample mode
(Ads one day, Home 7 days, Reports); only GET requests; no sideways scroll at 1440 or 390. Screens retaken in
screens/v6/batch1b/final/ with the same names.

Still open:
- (Fixed in the next pass) Home tiles on 90 days drew a 90 point day spark.
- Ads phone hourly bars on a closed day are all the muted color (kit barsChart lights none on a closed day).
- Orders, AOV and new customers still have no same hours compare on Today (no hourly read of them).
- The Top ads and Changes reads past the preview cut are still the top of the list in the preview (closed after the
  last whole row by proxy3); full lists need the live app.

## 2026-11-29: Batch 1b integrated (Cole's decided fixes, judge gaps, the chart gallery)

Built: one number rule (kit/number.js: ratios 2 decimals at full size, same gradient; money with no cents from
$1,000, cents under; the whole number takes the gradient), no hero underline in either theme, more gutter in the Home
hero, chart grain follows the range (kit/grain.js: one day by hour as dots, 2 to 31 days by day, 32 to 120 days by day
with Day / Week (Week at 90), 121 days and up by week with Week / Month (Month past 300), the compare at the same
grain, the hero's arrows step by the same unit), the dot ladder ($10 to $10K, 15 to 25 dots in the tallest hour, the
legend says "1 dot = $50", Home and the panel agree), every chart with hover and keyboard tooltips, the Reports hero
line with day labels, y ticks, the dashed previous week and a tooltip, Customize as one outline, break-even read from
the brand's data (War Room ladder `be` for store MER, `be_new` for new customer MER), the All brands MER strip for
owner and team (hidden for a client and under 768px), a visible theme button, sticky name columns with a scroll
shadow, `wrapNames` and `zeroFlag`, "Show Meta events" on change lists, the five agency icons behind one Agency
button, and `#/gallery` (every chart by page; owner only, in the profile menu's Preview group, not the rail).

Shared changes in the integration pass: router BUILT has `gallery/index` (sample mode opens it like #/design); menu
TOP and the Preview line; `tests/menu.mjs` checks the route stays wired. Kit fixes the page agents flagged are listed
in kit/README.md "Batch 1b integration" (bar ticks and knockout, left mark names that spread, ratio text in the hourly
chart, phone hour bars, per-bucket compare dates, spark break-even, tooltip clamp and touch tap, deltaChip, goalText
2 decimals, the table hint above, the light muted number, compare cells, gallery CSS moved in). Metrics: `changes()`
flags a cut answer as capped; `adSpend()` carries `partial` and `missing`. Reports: the client view hides the frozen
copy chip and the recaps "not connected" rows. Top bar: the compare picker reads "vs prev period" and the date text
drops under 1600px, so nothing truncates at 1440. Tests updated for the 2 decimal goal names; tests/reports.mjs no
longer types the product name.

Verified on real data through the read-only proxies (one brand, Today, Yesterday, 7 days, 90 days, Jan 1 to Nov 28)
and in sample mode: hero number type and no underline (computed style), grain and toggles (by hour, by day, by week
with Day / Week at 90 days, by month with Week / Month on the long range), the dot legend reads "1 dot = $50" on Home
and in the panel for the same day, break-even and goal marks on the hourly chart and Store MER (sample: by day bars,
bullet and the new customer MER spark), hover on Home, Ads, the panel and Reports (the Reports hero tooltip reads the
day and the previous week; Left and Right step it), all 77 gallery charts answer hover and arrow keys, Customize
outline, theme menu open, the strip shown for the owner and hidden for "See as client", the client report shows no
"not connected" chips, no request other than GET, no sideways scroll at 1440 or 390. Final screens:
screens/v6/batch1b/final/ in the rebuild folder (plus the gallery screens).

Fix 8 proof (Incomplete Meta 7 day / month spend): the live worker answers `/api/hub/paid` for one brand's 7 days and
90 days in about 0.7 s and 0.9 s with no error, but the MCP read tool cuts every answer at 60,000 characters, the
preview proxy cannot parse the cut JSON and returns 502, and the page prints Incomplete. Preview cap, not a live
failure; no v6 change. The same cap breaks long range store reads (the Jan 1 to Nov 28 view shows "The answer was too
big to read here").

Not verified or open:
- 7 day, month and long range Meta numbers, Top ads and Changes past the cut, and the "Show Meta events" toggle on a
  full real change log: check on the live app.
- No hourly per-platform read: Ads shows a closed single day as "7 days to <day> by day"; Today has no per-platform
  same-hours compare (needs a worker read; Cole's OK on the deviation).
- Customize mode labels say "Month pace" over a card titled "November pace" (cosmetic).
- Home legend says "Sat" and the panel "Nov 28" for the same day (same dot value; a shared weekday plus date label
  would make them read the same). Sample hourly totals for Nov 28 do not add up to the sample day series.
- Pages still carry small workarounds the kit now covers (Home goalName and phone bars, panel ratiosIn and marksLeft,
  Ads tapToRead and hintAbove, Reports goalName and flatChange); they are harmless and can go in a cleanup.
- The Ads two panel daily chart still lives in pages/ads/chart.js. Reports now uses the kit (grainChart store
  bars, kpiTile, kit/channels.js, kit/monthpace.js); reports/model.js bulletLayout, merScale and axisTicks are used
  by tests only.
- Keyboard arrows were checked on the gallery and the Reports hero, not on every Home chart one by one.


## 2026-11-29: Batch 1 integrated (Home, Ads, metric panel, Reports, foundation)

Built and opening in the app: Home (`home/index` is in `router.js` BUILT), Ads (Meta, Google, TikTok, Amazon tabs),
the shared metric panel (loaded once by `app.js`; every page and every `?panel=<key>` link opens it; Home tiles open
it, an hour on Home's chart keeps Home's hour view), Reports (weekly, monthly, sale recaps). Walked on real data, read
only, on one brand for Yesterday (Nov 28): Home tile, metric panel, Back closes it; Home, Ads tabs, ad row, ad detail
with its thumbnail; Reports week and month; theme toggle (profile menu, saved per person, Light, Dark, System); tiles
resize, remove, add, Done, reload keeps the layout, Reset; column picker and a saved view; breakdown to ad set
(address `?by=adset`); compare last year; block share menu, Download PNG and Download PDF both saved files. No page
errors and no request other than GET in any walk. Copy as image was not tried headless.

Shared changes made in this pass:
- Router: `home/index` in BUILT (the ads tabs and reports were already there).
- Metrics layer (`metrics.js`): Home's sums moved in (`dayHours`, `hoursArray`, `runningMer`, `sameHours`,
  `sameHoursChange`, `sourceRows` with `outside`, `monthPace`, `paceScale`, `rebaseMer`, `lastPoint`, `cumulative`,
  `compareDay`, `foldChanges`, `adsDecision`, `goalStatus`, `liveSource`, `connected`; homedata.js re-exports them).
  Today's compare is the same completed hours (`sameHoursCompare`): store sales, ad spend and Store MER carry it
  (`compare.sameHours`); orders, AOV and new customers say `compareNote` "Same hours: not read by the hour yet".
  `todayByHour` gives the running MER per hour and, with `{ yesterday: true }`, yesterday's hours. Meta daily ROAS and
  cost per sale divide by sales campaign spend from `series[].camps` (`salesSpendByDay`); with lead campaigns and no
  split the day line is not drawn and `seriesNote` says why. `metaDaily` (series with camps, sales spend by day, prev,
  purchases compare) and `adCreatives` (thumbnails) moved in from the Ads page. `adsTable` compares last year (or a
  week back) with a second read matched by id, never the previous period, and the total row carries spend,
  purchases, cost per sale, ROAS and sales compares. `ads()` says whether its read answered (`list.state`) and
  `adsState()` answers `{ rows, state, stateNote }`. `runningEstimate` feeds the Running total estimate line. Ad spend
  has a one day series.
- Compare: a new "A week back" choice (`week`; on Today "Same hours last week"), in the shell, the metric panel and
  the Ads pages.
- Sample world (`data.js sampleAnswer`): the fixture week answers any window. Days inside the week keep their numbers,
  other days take the week's days in turn, today takes the live hourly read, totals are the sum of the days. Store
  sales today equal the sum of the hours (test in tests/home.mjs). `hub-paid-meta.json` carries `series[].camps`.
- Kit: `bullet()` takes a status (under goal mutes the fill), caps near the goal and draws an overflow arrow;
  `miniBullet()` for table cells; `bulletScale`, `goalStatus`. `lineArea()` takes `extra` lines (the dotted estimate).
  Table compare cells are labeled ("prev" or "last year") in the column's format and the brand currency. The panel
  focuses its title on open (no ring on a mouse open). The hourly chart's goal and break-even names sit at the left
  end (the MER line ends on the right). An `edit` icon (the Reports Edit buttons use it).
- Shell: no "Compare:" or "Attribution:" prefix on the top bar pickers (they truncated at 1440); the rail column keeps
  its color down a long page.
- Pages, small: Home's hero compares the two days' store totals on a closed day (it compared Shopify's day with Triple
  Whale's hourly sum); Home top ads and Reports best ads show real thumbnails; ad names stay visible on a phone; Meta
  changes on the Ads page fold echoes and print the brand's time zone (they printed the viewer's); the metric panel's
  one day view is the hourly dot chart with the compare day's line and, for Store MER, the running MER.
- Tests: `tests/layer.mjs` added (sales spend by day, Meta ROAS by day, metaDaily, ads state, last year table compare,
  running MER, sample plan, bullet scale, running estimate, week compare). Every app file passes every test;
  `public.mjs` and `readonly.mjs` fail one check each on `mockups/a|b|c|d` only (excluding them needs Cole's yes).

Not connected yet (a quiet state on screen, never a number): outbound clicks (CTR outbound, cost per outbound click:
no field in hub/paid or hub/creative), landing page views, account payment and limit, rejected ads, Conversions API
match quality, Google bid strategy and impression share, Merchant Center, same hours compare for orders, AOV and new
customers, Email and SMS as its own live row, spend by type, new customers by platform, report opens, the previous
period by day on a frozen report, conversion and add to cart rate, open asks.

Open:
- The preview proxy cuts any app read over 60,000 characters (the MCP `locus_get` cap), so 7 day Meta reads on the
  big brands fail in the preview (Home's 7 day and month MER, month pace ad spend, the Ads 7 day chart on a one day
  window). The final screens use Yesterday on one brand; creative and activity reads were closed after their last
  whole row by the preview proxy (biggest or newest first), so Top ads and Changes show the top of the list. Check the
  7 day and month views on the live app before sign-off.
- The address is still `?panel=<key>`; stacked sheets (`sheet=metric:<id>`) are not built. Change lane shapes, before
  and after shading, a 7 day average past 31 days and weekly bars past 120 days are not built.
- Not built (should): sortable Comparison table, a day strip per breakdown row, the order path block, the model
  spread line, change and send pins on the hourly chart, the linked day strip crosshair, before and after on Changes
  (activity rows do not carry them).
- Data, not code: on one brand the store read's 7 day ad spend is far above the platforms' (MER about 24x for that
  window); on another, credited Meta orders match no campaign. Both need a look in the worker.
- Screenshot scripts in Git Bash need `MSYS_NO_PATHCONV=1`, or an argument like `#/brand/x` is rewritten to a Windows
  path (that, not the router, was the "one brand opens another" report).

## 2026-11-29: Ember Night foundation

- The approved look (mockup D) is the v6 shell and design system: tokens light and dark (system or the person's pick,
  saved per person, toggle in the profile menu), slim rail, pill top bar, phone chip and the one phone tab bar,
  Data only / Suggestions switch (default Data only). Cole's fixes folded in: no hero underline glow in light and a
  bright orange (never brown), dark glow down to .62, the hourly chart keeps the dots with a lighter last-week line and
  legend toggles for the MER and last-week lines plus a promo render (`#/design?promo=1`), one color per source
  (`--src-*`, never orange), small text 4.5:1 in both themes (tests/theme.mjs).
- New kit parts (kit/README.md): blocks with the share menu, hero number, delta chip, the Ember charts, the tile grid,
  saved table views and the phone scroll hint, breakdown and compare pickers in the address, share as image / PNG /
  PDF (the v5 export, ported), the metric panel shell. `#/design` opens with the Ember kit section.
- Router: page state rides after `?` in the hash and survives; a change there fires `lx:query` and does not redraw.
- Tests: `kit.mjs` and `theme.mjs` added. `public.mjs` and `readonly.mjs` still fail on the old `mockups/a|b|c` files
  (product name and network calls in throwaway prototypes); the app files pass. Excluding mockups/ from those scans
  needs Cole's yes (it changes a safety test).
- Screens: screens/v6/batch1/ in the rebuild folder.

## 2026-11-29: metric panel, review fixes (pages/metric)

- Fixed: a part click or a second open no longer blanks the panel (one state holder; a closing panel clears only its
  own state; one run counter across panels; range and model listeners registered once). The "Ads now off or not
  matched" row is now "Not matched $X (N% of credited sales)", warns with a Why over 2%, and "adds up" shows only when
  the named rows land on the total alone. Ratio goal text names both numbers ("64.54x against a 2.50x goal (+62.04)")
  with a check-the-data hint past 3x. The bullet is capped near the goal or break-even with an overflow arrow, and has
  the break-even tick (store MER, the sale plan's hold line). Today: the header says the same hours are not read yet,
  and store MER draws its two parts by hour. Ratio compare outlines are built from the parts when the layer has them,
  else one line says the day by day compare is not read yet. Day bands 0 / 1-7 / 8-30 / 31-90 / 90+ with a line when
  over a quarter clicked 28+ days before. Retry on every error, Read again when stale, a Set a goal link, a Chart /
  Table toggle on bars and hourly charts, the change lane hidden when the log errors, a thin-sample chip (under 50 new
  customers). Look: ember gradient lead number with small cents, warm top edge and glow, D's mini bars, change bars
  colored per row, waterfall total bar and 3px steps, one minus glyph, no -$0, rounding-aware tolerance, the tab
  underline slides, a redraw keeps the dimmed view (no skeleton), no focus ring on a mouse open. Phone: value, chip
  and was on one line, the formula on one scrolling line, compact control chips in one row, sticky name column with
  ROAS and cost per sale next to it, SVGs drawn at the view's width.
- Still to build (must): the `sheet=metric:<id>` address grammar with stacked sheets (the panel still writes
  `?panel=` and a part click replaces the panel; settle this before the app.js import lands); change-lane shapes by
  type, the 3-day before/after shading on click and the change sheet; a 7-day average line past 31 days and weekly
  bars past 120 (ratios need weekly parts, not a sum of daily ratios).
- Still to build (should): a sortable Comparison table with click-a-row narrowing and before/after averages per
  change; a day strip per breakdown row; the order path block (block 11, from an order row); the model-spread line
  under the controls ("ROAS runs 2.1x to 2.9x across models"); the running MER by hour and same hours yesterday in
  metrics.js (todayByHour), then a compare line on the hourly charts; a day by day compareSeries for store ratios and
  for platform ratios whose prev block matches (metrics.js), so every compare draws outlines.


Updated 2026-11-28, after the fixer pass on the design review and the data review.

## Where it stands

- Foundation, kit, shell, `#/data` and `#/design` are built. Every other line is the workshop placeholder.
- Tests: 7 files, 69 checks, all pass (`for f in tests/[a-z]*.mjs; do node "$f"; done`).
- Served on 127.0.0.1:8768: no console errors on `#/design` and `#/data` at 1440 and 390, light and dark; no
  horizontal page scroll at 390. Final screens: `screens/v6/final/` in the rebuild folder.
- Nothing commits from here; the orchestrator commits.

## Data review: fixed

1. Real `/api/brands`: `brandOf` always runs; connection objects map to source ids, `google_ads` to google,
   disconnected rows dropped (test on the engine sample shape).
2. AI rows are `kind: 'ai'`; the AI note reads `ai.why || ai.reason`; an AI-changed row shows the rule's call in
   My rules and the AI's in Rules + AI; `Call.rule` is always a string.
3. War Room activities read sends `from=&limit=500` (no `to`).
4. Decided rows and `card.decide === false` carry no action, so `toDecide` matches v5; `decided` is on the Call.
5. Google spend on all brands and the Google/TikTok spend part of ROAS say "read through Triple Whale"; all brands
   TikTok, Pinterest and Amazon ads come from `channels[]`; the per brand ad spend series is built from the platform
   reads.
6. Lead campaigns split on `obj` (fixtures carry Meta's raw `objective` plus `obj`).
7. Meta ROAS and CPA divide by `sales_spend`; the spend part says "sales campaigns only".
8. The platform model sends `model=platform` and reads `revenue` / `purchases` (sample reader answers the same way).
9. `adsetName` reads `adset.name` when the adset is an object.
10. Missing days: a closed day absent from rows is pending (today excluded).
11. Month goals only for the current month, "(full month)" on Month to date; the sale goal only when the window
    sits inside the sale.
12. The `be_*` branch is gone: break-even is the sale plan's hold line only.
13. A saved copy drawn while a newer answer comes in fires `lx:fresh` and the router redraws; a copy older than
    6 hours waits for the fresh read.
14. Ad spend compare adds the other platforms' `prev_spend` when the hub's prev window matches.
15. Change log: `limit=2000`, `capped` flag, read a day wider and filtered by the brand's local date.
16. Wait rule: no age check (rows carry none); spend under 2x the goal cost, with a ROAS brand's CPA goal as the cost.
17. Carried War Room brands use `checked_at`.
18. Kinds map by `r.kind` first: `minoff` is a hold ("Take the minimum off") and is never dropped, `fix` a quiet note,
    `stalled` a hold, `creator` a raise.
19. Orders: `capped` from the touch count; copy says "From the newest 300 touches".
20. Sample mode compares the prev block's `kind`, so Previous year never shows the previous period.
21. The platform model has no fake logo; pickers use `modelsOn(platform)`; kit names models through `modelLabel`.
22. A single brand compare reads `/api/client` for the compare window, never the all brands overview.
23. A window with today notes "Today is Triple Whale live".

## Design review: fixed

1. `[hidden] { display: none !important }`: sheet tabs switch, tree rows and the empty sheet footer hide.
2. Date popover opens from the button's start, its own 760px max width, and the bottom clamps on screen.
3. Phone table: the sticky name column is `min(44vw, 168px)` with truncation and a kit tooltip.
4. Phone frame: tiles in a 2 column grid, the action a full width row.
5. Density: value and sparkline share one row; hero spans 2 columns and 1 row; the Store page is 1 hero + 10 tiles,
   two full rows of six (302px at 1440).
6. Font preloads removed; Google Fonts via `<link>`, not a render blocking `@import`. No console errors.
7. Attribution prints in full on its own line in `--muted` ("By Triple Whale pixel"); labels wrap to two lines.
8. Tooltips open on keyboard focus only (`:focus-visible`), never on programmatic focus or touch.
9. Bars tab draws a sum goal per day ("Day goal $17,143").
10. Orders tab: the note wraps, only the table scrolls sideways, one line about the model.
11. Order cells are ink with a dotted underline; ember only on hover and focus.
12. Small ad rows are 56px: the call chip sits in the same row as the stats.
13. Toasts move clear of an open sheet (top on a phone, beside the right sheet on a desktop); dark toasts sit on
    `--surface-2` with `--sh-3`.
14. The design sheet is the fixture world: $90,500 sales, $25,000 spend, 3.62x MER, the same Meta tree; CPM and CTR
    vary per row.
15. Today offers "Same hours yesterday" in the sheet's compare control and legend.
16. Previous year prints its year ("Nov 21 to 27, 2025").
17. Chart goal name sits in a row above the plot; marks carry a short tag; the two series now diverge.
18. A drawer on a phone opens as the sheet, with a scrim.
19. Same root cause as 1.
20. Collapsed rail shows the Meta, Google and TikTok logos.
21. Hit areas: tree toggles, order cells, toggles and chooser handles grow to 24px on a desktop; segmented items,
    tabs, drag handles, tree toggles and order cells to 44px on a phone.
22. Dark skeletons use `--sk-a` / `--sk-b` (8% and 14% warm white).
23. One h1 (the top bar); rail group labels are not headings; the sticky bar has no label; the page head title
    shows only on a phone, where the top bar title is visually hidden.
24. Radii mapped to tokens, `b, strong` at 600, `scrollbar-gutter: stable` on html.
25. No native `title=`: table names, order ads and share bar segments use the kit tooltip.
26. Toasts read "Last 30 days, Oct 29 to Nov 27" and "Compare: Previous period"; a row click fires once (clicks on
    controls inside a row are theirs).
27. The open AI note shows all its text.
28. Grids align to the top, the ad grid is 4 across (8 cards, two rows), state names are chips above their cards,
    the phone frame column is 360px.
29. Alpha tokens composite over the surface before measuring; surfaces show no ratio.
30. Theme and width stay in the address; unbuilt lines open the placeholder without a failed import.

## Open (left on purpose, with the reason)

- Fonts are not self hosted yet: downloading the Geist files was not approved in this pass. The `@font-face` rules
  are written in `tokens.css`, waiting for the files and `OFL.txt`.
- Off-grid spacing (6px paddings, 2px gaps) was not swept file by file; radii, weights and the gutter were.
- Tiles with a goal and an attribution line run about 145px, over the 96 to 112 target; tiles without them are
  about 104px.
- Toasts stay above modal layers in z-order so an Undo is always reachable; they move position instead.
- Google Ads is still read per compare window (cached 6 hours for closed windows) because the compare must be the
  platform's own spend.
- The orders list cannot prove it adds up to the metric (the platform filter differs from credited sales); the
  `capped` flag is an estimate from touch counts.
- The change log echo fold needs the Meta row and the app row to share `summary` text; not checked against real rows.
- Ad thumbnails, video, landing page and status wait on the `/api/ad-creatives` read.

## Next

- Build the first real pages (Home, Store, Meta) on the interfaces in README.md and add them to `BUILT`.
- Self host the fonts.
- Check the echo fold and the orders total against real rows on a read only session.

## Home, round 5 (review fixes)

Done: the running MER line is rebased so it ends on the day's Store MER (test in tests/home.mjs), or says it is
Triple Whale's own hourly MER and prints the value at Now; today names one source (Triple Whale live) in the chip,
the sub line, the chart and the panel; the hero follows the compare picker (same hours yesterday on today) and the
last-week line stays as Cole asked; tiles show a same hours change with words and an hourly line for store sales,
ad spend and Store MER; month pace scales past its plan ("Plan reached", "+$X over plan"); under goal is a word and
a muted fill on the MER bullet and every ROAS cell (small bullet with the goal tick); Store MER by day always draws
the last 7 days plus today; Sources has Platform says, inline share bars, rows that open the platform's Ads page,
and Amazon kept out of the remainder (store sales are meant to be online store only; see STORE_SCOPE); Changes folds echoes within 2 minutes and drops
"Pending Process"; not-connected states are one quiet line with Connect; By hour / Running total toggle; a click (or
Enter) on an hour opens the panel on that hour; "No break-even set" when there is none; layout follows the width
live; 44px hit areas on a phone.

Still open on Home:
- Same hours compare for orders, AOV, new customers, new customer MER and CAC: the live hourly read carries sales and
  spend only. Needs orders and new customers by hour in metrics.js (todayByHour) or the worker.
- Running total has no estimate line (lineArea draws one series and one compare).
- No change or send pins on the hourly chart and no linked day-strip crosshair (IMP-02).
- Changes show no before and after: activity rows do not carry them.
- Top ads, Store MER for 7 days and month to date, and month pace ad spend are UNVERIFIED on real data: the preview
  proxy answers 502 on large reads (the MCP cuts the body), so the 7 day creative and Meta paid reads never loaded.
  Check against the live worker before sign-off.
- Sample mode fixtures ignore the window (hero today $9,800 vs Store MER block $90,500 for the same day): needs the
  sample reader in data.js to scale fixtures by window, then a test that sample store_sales today equals the hourly sum.
- router.js BUILT does not list home/index (screenshots add it at runtime).

## 2026-12-01: Creative > What works (P1)

Route `#/brand/<slug>/creative/what-works`, read only, Meta only. Files: `pages/creative/what-works.js` (no `load`,
controls range, compare, attribution) and `pages/creative/ww/` (`model.js` pure parts, `reads.js`, `sample.js`,
`styles.js`). Test: `tests/whatworks.mjs`.

Built:
- Four tiles: Ads that spent; Spend on ads meeting goal (three part bar Meeting goal / Under goal / Too early, each
  part filters the wall); Spend on ads under 14 days old with the 12 week line from `weeks[]`; Ads fading (count,
  share of spend held, how many still meet goal). A dash, never 0, with no ads; a failed read is an error state.
- Ad wall (kit `adCard`): three rows, then "Show all N ads"; state chips (Meeting, Under, Too early, Fading), sort,
  Wall / Table (`dataTable`). Group by Ad / Angle / Format / Type from the worker's `by_*` rollups with share of spend
  over share of sales, Untagged last, under 30 sales muted "small sample"; a row filters the wall.
- Fading ads: the 12 biggest ads aged 8+ days, one `/api/hub/ad-days` read each, 3 at a time; last 7 days vs the 7
  before; fading = CTR down 20%+ with frequency up, close = 10 to 20%.
- When ads tire here (cost per sale by age bucket, goal line, "crosses the goal in ..."), New ads by week (12 weeks).
- A card opens the Ads page's ad sheet (`openAdPanel`, `?panel=ad-<id>`) over the wall; a link with the panel reopens it.
- Reads: `metrics.ads` plus the same cached `/api/hub/creative` path through `reads.js load()` (one request) for the
  keys `metrics.ads` drops. Goals: `goalFor` cost per sale and ROAS on Meta. A brand with no Triple Whale reads the
  platform's own count, and the source line carries the Meta logo.

Cut (per the plan): stages, hit rate, What changed, Google and TikTok tabs, Suggestions, survey strip, Cross two, the
other group-by keys, new customer cells, near-copy brackets, Meta rankings, saved columns, Leads switch.

Review fixes (same day): thumbnails from `metrics.adCreatives` after the first draw; fading reads the 14 days ending
at the window end (3+ rows in each half, newest row within 2 days, frequency = impressions over reach, up means +3%);
a failed or short day read shows a dash with the reason, else "N of M checked"; a failed goal read says "Goal not
loaded" with a retry; goal state follows the brand's `goal_metric` (ROAS at goal never under; spend floor from AOV
over goal ROAS when there is no cost goal) and the cards color by the same measure; `lx:fresh` redraws the page when
no sheet is open; the new-ads tile uses the weekly basis of its line; one rounding for headline and key; "400+" at
the cap; group filters leave lead ads out; Refresh reads the days fresh and drops the old run's remaining reads.

Owed:
- Live check passed: the engine's `/pw/api/hub/creative` carries `fatigue`, `weeks`, `by_angle` like the old worker.
- Hidden browser pane: charts paint on `requestAnimationFrame`, so the by-hand check forced a paint to see both column
  charts; check them once in a visible window.

## 2026-12-01: Reports approve and send (B-ui, v6 Meetings + Reports plan 4.2)

Built:
- **Team panel** (`pages/reports/panel.js`) under the cover on Weekly and Monthly, team and owner only (never in See as
  client, never for a client; its read `GET /api/report-read` is not asked then). State line and who approved, scope
  line ("Store sales: Online store only" or a warn line when the report counts every channel), talking points folded,
  the call's "Tell the client" and "Need from you" lines read only, notes + **Draft the read** (the only model write,
  pressed by a person), the read editor with a count against 2,000, Approve and send (confirm names the client
  channel and the sender), Approve only, Do not send, Regenerate (confirm), Preview what the client sees, Copy client
  link. Every write is one name in `write.js`. A sent report is read only. Server errors print as the server says them.
- **Frozen numbers on drafts**: any report row draws its frozen `data_json` ("Numbers as they will be sent, made
  <time>"); live numbers only when no row exists. The old "Preview: nothing typed here is saved" editors are gone.
- **The client's link** `report.html` + `pages/reports/public.js`: a whitelist renderer, always the client view, in
  the v6 tokens (light and dark, checked at 390 with no sideways scroll). Preview bar for a signed in team member on a
  draft. Bad token, no sent report, network error states. `profit/v5/report.html` forwards here with the query.
- `fromFrozen` returns `scope` (store_scope, "All channels" when missing), `noCompare` and `previousNote`.

Not verified live (needs the merged and deployed workers): acceptance 4.6 items 1 to 8 on real data (Draft the read,
Approve only, Preview, Approve and send on a brand Cole names, an old v5 link, the private window, See as client
network tab, Do not send then Send refused, Store sales equal across the link, the meeting and the Slack post).
Checked in the sample world only: the panel draws, Approve only runs with no network, See as client has no panel and no
textarea, report.html and the v5 forward at desktop and 390 dark.

Review fixes (Fable, 2026-12-01): a draft is read fresh and Approve and send refuses when the report was redrawn since
the page loaded (S1); Copy client link on an unsent report opens the newest sent one, and the client page lists the sent
reports when the asked one is not sent (S3); no "Live now" between an online store report and a live every-channel
read (S4); See as client draws live numbers for a draft, as a real client does (N1); an approve whose send failed
redraws the page and keeps the server's words in a toast (N4); a stored Slack channel id is never printed as a name
(N5). Worker side (B-web): S2 and S7 make the link's answer itself client only.

## 2026-12-01: Creative > Library (P2, phase 3 plan)

Built (`pages/creative/library.js`, helpers in `pages/creative/lib/`):
- **Header**: Photos and Reference ads tabs with counts (address `?v=photos|refs`), the brand's folder link chip
  (`GET /api/brand/assets-link`), "Read 12 min ago" from the library's `synced_at`, Read again, and one Add button.
- **Photos**: a count row (Photos, Added in last 30 days, With people, Waiting for tags, Made in Studio; each says
  what it covers, a dash when there is no answer), search plus People and Setting chips sent to the server
  (`GET /api/assets?act&q&people&setting&source&limit=400`), the grid, a photo sheet (`?item=`) with facts and tags;
  "Used in" says "No link recorded yet". The People chip is saved per person.
- **Reference ads**: tiles (picture, or site and title when there is none or it does not load; note, saved by, date),
  a reference sheet with Open the ad and an editable note (`inspo.note`).
- **Add**: paste a link and a note (`inspo.save`), a fresh read, the new tile first and outlined; "Already saved"
  adds no second tile. Two new write names: `inspo.save` (profit POST `/api/inspo`), `inspo.note` (profit PATCH).
- No Add and no note edit for a client, See as client or a viewer. Pictures from `<ah>/assets-img/<brand>/<file>`.
- No `load()`: reads inside render with a ticket, as Production. Sample world: 14 photos (3 untagged, 2 made in
  Studio), 6 references (one with no picture), a folder link; saves stay in the tab.

Cut (plan P2): Table and Coverage views, Used in results, reference funnel and status trail, Sync now (named only:
`assets.sync` = ah POST `/api/assets/sync?act=:id`), folder connect, photo upload, Remove, Atria and Frame rows,
Suggestions, paging past the caps ("Showing the newest 400" photos, "Showing the newest 200" references).

Checked in the sample world at 1440 and 390, light and dark: both views, the photo sheet, a saved link first with
"Sample: nothing was sent.", Already saved, note save, chips and search, See as client with no Add and no note box, an
empty brand, no console errors, no sideways scroll at 390. Not checked live: the engine's `/ah/api/assets` and
`/pw/api/inspo` answers, and PATCH `/api/inspo` through the browser on the real worker.

## 2026-12-01: Meetings after-list (B4): Past meetings, the meeting clock, the phone

- **Past meetings** (`meetings/past`, third Meetings tab, team and owner; a client gets the "The team's page" state).
  One list, newest first: finished team meetings and client calls (ah GET `/api/calls/history`) and recordings
  (ah GET `/api/meetings?open=0`); a recording a call's Finish made is not listed twice. A call opens read only on
  the same page (`?call=<id>`, ah GET `/api/calls/open?id=`): the Finish result block (shared with the live page as
  `finishedBlock` in `meeting.js`) and the lines typed on the call, team notes left out. Reopen stays on the live page.
  A recording has **Pull tasks**: new writes `meetings.pull` (POST `/api/meetings/pull {id}`, suggests, makes nothing)
  and `meetings.keep` (POST `/api/meetings/keep {id, items}`, one press, ticked items only, five at most).
- **The clock**: a 4px track under the pills, planned 30/45/60/90 minutes (60 team, 30 client), elapsed fill, a tick
  at each step's even share, "12 of 60 min", warn tone when over; Start and Reset. Kept per person in this browser
  (`saveSetting('meet.clock:' + call.id)`), so a reload keeps it running. Hidden on a finished call. Pure
  `clockState` in `model.js`.
- **Phone (767px and down)**: only the pill row (and the best ads strip) scroll sideways; tiles two columns with
  Store sales and MER full width; By platform, What we changed, Last week's tasks and Being made fold closed with the
  count in the summary; the Scoreboard is two line rows; the typed band stays in flow; a sticky foot above the tab bar
  with Back, "3 of 9 brands" and Next (pure `pager`); 44px targets; Present and the repeated title hidden.
- Cut (plan): Coming up strip, Suggestions panel, typing hint, brand order setting, a server kept clock,
  `result_json` on the history route.
- Review fixes: recording length is Fireflies minutes; the team's Finish block on a past client call (links, not
  filed counts, warnings, who) and team words for its typed lines; Pull keeps the worker's text as suggested plus
  detail and area; `/api/calls/history` answers the last 30 calls of any kind or state, so the page picks the
  finished ones, hides recordings any call made and `live_` rows, and says "Finished calls among the last 30" (a
  `WHERE status = 'finished'` on the worker route is the real fix later); the clock is hidden in Present and a start
  over 3 hours old counts as not started; a brand missing from the session falls back to the call title or the
  result's name, never a raw id.
- Checked by hand at 390x844, light and dark: `scrollWidth` 390 on Scoreboard, a brand step and Finish; the clock
  survives a reload; a past call opens read only; Pull tasks keeps two in the sample world; no console errors.
## 2026-12-01: Agency > Money (P3, phase 3 plan), owner only, read only

Built (`pages/money/`, route `#/agency/all/money/index?tab=billing|margin&month=YYYY-MM&client=<brand id>`):
- Guard first: only the real owner (`session().realRole === 'owner'`, not See as client) sees it. Anyone else gets
  the "Owner's page" state and nothing is read (`reads.js moneyRead` returns `{ refused }` before any read). The menu
  line was already `who: 'owner'`, so the router sends a teammate or a client elsewhere.
- Reads (account-health, not ported): GET `/api/agency/economics?month=` with `month` ALWAYS sent (with none the
  worker answers the last full month); GET `/api/new-client/billing?act=` one per brand, three at a time, kept 30
  minutes, NEVER with `sub` (a GET with `sub` saves a link). A 200 answer with `error` shows the server's words.
- Head: the month from the answer's `months` (the current one reads "<Month> so far"), Billing | Margin, the read
  stamp and Refresh (a fresh read).
- Strip: Money in, Team cost (Estimate), AI cost (rows plus AI not tied to a client), Margin $ and %. No team cost
  set: Team cost "Not set", Margin "Needs team cost". The Ledger down: "Could not read the Ledger", never $0.
- Trust chips only for a gap: payers not matched, Asana not read, a client with no Asana project, people with no
  cost; then the worker's `model` line. The worker's `sentence` shows only with Suggestions on.
- Margin: a row per client, "AI not tied to a client", the totals row checked with `addsUp` (a mismatch is said); a
  null margin, margin % or per hour is a dash. A row opens a sheet with the AI split, tasks and hours (`?client=`).
- Billing: a row per brand (retainer, status, collection, Card on file / No card, billing day, next invoice; not
  linked = dashes), then Upcoming money (next invoices in 30 days) and MRR (active, trial and past due retainers).
- "Set costs" and "Move a billing day" open the current app (`?open=economics`).
- Cut (plan): Unpaid / Needs chasing, paid strips, invoice history, billing day move, margin trend, six month grid,
  team cost input, per hour floor, agreement dates, by day ruler.
- Sample world: `pages/money/sample.js` (two months for four brands, one with no money in, one with no Asana
  project, one payer not matched; three linked retainers, the rest not linked). Test `tests/money.mjs`.
- Live check owed: the worker's billing answer per brand with real Stripe subscriptions (amounts are cents).
- Review fixes: the next invoice date is the Central day (Stripe sends UTC); Refresh reads economics with `&fresh=1`
  and then the plain `?month=` path new, so every later redraw (which reads the plain path) shows the new numbers; billing answers carry their read time, one older than 30 minutes is read again
  fresh, and the Retainers card says the oldest read; team cost is "Not set" only when `people_set` is false AND the
  team cost total is 0; a month is 01 to 12 and the page follows the month the worker answered.
- Owed (worker side): MRR ignores `interval_count`, so a quarterly retainer counts as monthly, and a tiered price
  (no `unit_amount`) reads $0 (`readBilling` in `account-health/worker/src/newclient.js`).
## 2026-12-01: Brand settings (B2, Track B plan)

Built (`pages/settings/`, route `#/brand/<slug>/settings`, sections in the address `?s=goals|costs|connections|store|handsoff`):
- **Goals and ad rules**, one sheet: goal measure (cost per sale, per new customer, ROAS, per lead), Goal ROAS, goal cost
  per sale, per new customer, per lead, Meta, Google and TikTok goals, then the ad rules as sentences with number boxes.
  Blank reads "Not set". Save opens a confirm with every before and after, then sends `brand.save` (ah PUT
  `/api/accounts/:id`, one per changed brand goal) and `rules.save` (pw PUT `/api/brand/rules`, changed keys only), reads
  `/api/brands` fresh and puts it in the session, so `goals.js` and every page read the new goal at once. Under it,
  "What each page reads": the live `goalFor` answers for sales (month or sale plan), store MER, Meta ROAS and Meta CPA.
- **Costs**: where each cost comes from (GET `/api/expenses` sources) and the fixed cost lines with add, edit, remove
  (`expenses.save`, the list read fresh right before each save, max 60).
- **Connections**: one row per source from `/api/brands`; Shopify from `/api/connections` (Connected, Open the app in
  Shopify once with the missing scopes named, Removed, Not connected), orders days, last read, last error, install link.
- **Store source**: mode and label; the three way control for the owner only (`store.source`).
- **Hands off**: state ("Not saved. The server default applies." when never saved) and one switch, owner only: a fresh
  GET `/api/accounts`, then `brand.save { id, goals: { ...current, hands_off } }`; refused when the fresh read failed.
- `write.js`: four names and `pathOf` (`:id` filled from `body.id || body.act`, refused unless it matches
  `^[\w-]{3,80}$`). `session.js brandOf` reads `hands_off` from `goals` or `goals_json` too. Router:
  `BUILT.add('settings/index')`.
- Sample world (`sample.js`): costs, connections, store source, goals objects; `sampleWrite` changes the world in this
  tab and puts a reader in front of the fixtures for `/api/brands`, `/api/accounts`, `/api/brand/rules`, left on after
  the page closes so Home and Ads show the saved goal.

Cut (per plan): status strip, goal rulers, break-even block, product cost table and sheet upload, 14 day data strips,
spend limit and payment status, brand basics, people and logins, history, billing, Used on chips, Sync now, tracking
health.

Checked in the sample world: Meta goal 2.20x to 2.80x on the page, then Home marks 2.73x and 2.78x ads "under goal" and
Ads > Meta reads "ROAS goal 2.80x" in the same tab; `&as=team` has no store source or hands off control; `&as=client`
has no input or button; 390 wide with no sideways scroll on every section; add a cost and hands off on both work.
Not verified on real data (needs the deployed workers): the four writes against the live ah and profit workers.

Review fixes (Fable, 2026-12-01, PR 402):
- After every save, what was written is read again with `{ fresh: true }` (rules, brands, accounts, expenses, store
  source). `write.js` empties the memory copies but the IndexedDB copy kept the old answer and the next plain read
  painted from it (costs duplicated, hands off stuck, the Meta goal missing from Home and the calls for minutes). The
  fresh read replaces both. `tests/settings-cache.mjs` proves it with a fake IndexedDB, a reload included.
- A goal measure change clears the platform goals still in the old unit (sent as 0) and the confirm lists each; a
  platform goal prints as a ratio only when the measure is ROAS, money otherwise.
- Hands off: the server's default list (`profit/worker/src/handsoff.js`) is mirrored in `session.js`
  (`HANDS_OFF_DEFAULT`, a test checks they match); `brandOf` and the page use it when the brand never saved the flag
  ("Hands off (server default)"), and the switch flips the effective state. The save refuses unless the fresh goals is
  an object.
- A goal save that stops part way reads the brands fresh anyway and names what did save.
- Costs: the Remove confirm says past months change too; the sheet stays open until the save lands; the amount is
  sent as a number and "1e3" style text is refused; a line already gone toasts "Already removed."
- Goal boxes: ROAS and times-the-goal boxes 0 to 20, whole days and results, text that is not a number refused.
- Re-review: `goneError` and `errText` moved to `model.js`, so editing a line a teammate removed is refused instead of throwing a ReferenceError; a measure change resets every platform goal, typed ones too; a 401 or 403 part way keeps the names of what saved.
## 2026-12-01: Sale day (P4, phase 3 plan), read only

Brand line **Sale day** (`sale-day/index`): pinned on peak days (`menu.js`), opens by address any day. Files:
`pages/sale-day/` (`index.js` the page, no `load`, `controls: ['attribution']`; `model.js` pure parts; `reads.js`;
`sample.js`; `styles.js`), test `tests/saleday.mjs`. Router: `BUILT` adds `sale-day/index`. No write, no backend change.
- Seven blocks: the header (sale name, "Day 3 of 5" pips where a finished pip opens that day as `?day=YYYY-MM-DD`,
  brand clock, one Updated stamp, the attribution in words), the scoreboard (Today and This sale on ONE store MER scale with goal and break-even drawn once; sales against the day goal with the
  plan by now; ad spend against the day budget with the share of the day gone; Orders, AOV, New customers, CAC, New
  customer MER), today by the hour (`hourlyChart`, running MER rebased onto the day's store MER, goal and break-even
  lines), channels (kit `salesByChannel` on `metrics.sourceRows`, rows add up to the store), the day table (Goal,
  Actual, Gap, Spend, MER, today "so far", Total), what changed (8 newest, read only, link to Changes), top ads (five
  `adCard`s by credited sales). After the sale: "This sale ended Nov 30. Final numbers." and the day table leads.
- Reads: `metrics.js` only (`storeMer`, `storeSales`, `adSpend`, `orders`, `aov`, `newCustomers`, `cac`,
  `newCustomerMer`, `dayHours`, `creditBySource`, `changes`, `adsState`, `sourceRows`, `rebaseMer`), `goalFor` and
  `breakEvenFor` for `store_mer`, `calls.warRoomCall` (team, today) for the check-in time, and pw
  `/api/season/war?act=&live=1` for the sale, plan and live hours (the same path `todayByHour` reads).
- "Since the 8am hour" (team, today, a check-in made today and not expired): the live hours from the check-in's hour,
  Triple Whale live, every channel, NOT store MER, so it sits apart below a rule in its own table; under 10 orders it
  reads "Too few orders yet". A client never reads `/api/standing`.
- Review fixes (same day): an earlier day's or expired check-in is dropped; the worker's `live.day` (Central) is used
  only when `war.today` is the brand's today and `live.in_sale`, else the plan row with no plan by now; "No sale in
  the plan" when the sale is not set, has no sale phase and no revenue plan; before the sale no This sale row and no
  pace bars; the day table's total gap counts finished days only and says so, and prints the spend series note;
  Channels says when spend, store sales or credited sales did not load; the one Updated stamp is the oldest read.
- Sample: `?sample=1#/brand/northlake-golf/sale-day` is day 3 of 5 (dates follow today); the recap is
  `?sample=1#/brand/northlake-golf/sale-day/index?sale=after`.
- Cut (plan P4): Problems, campaigns tree and budget edit, event lane, Store today, Suggestions, rolling 6h window,
  last year by hour, vs goal corridor, phase strip, email timeline, claimed vs store.
- Open: the hold line (`ladder.hold`) is not drawn on the scale (goal and break-even only); a past sale day's hours
  show only where `/api/client` stores them; live checks after merge not run (needs the deploy).

## 2026-12-01: Creative > Production (B1, Track B plan)

Built (`pages/creative/`: `production.js`, `model.js`, `reads.js`, `sample.js`, `sheet.js`, `load.js`, `review.js`,
`styles.js`; `tests/production.mjs`):
- **Board**: Brief, Making, Review, Ready (Scheduled sits there with a mark), Live; Off is not drawn. Three count tiles
  that filter (Needs review, Ready to load, Late, from the server's `needs_client` and `late`; a live card is never
  late), a Mine chip saved with `saveSetting`, "Due this week N of M ready", the read stamp with refresh.
- **Card drawer** (`?card=<id>` in the address): ads with versions, the brief as plain lines, notes, Move to, Who has
  it, Approve, Ask for changes, Open for review again, Approve all, Add a note, Send to the client and Take back
  (confirm first), Copy client link, Load into Meta on a Ready card.
- **Load**: prep, ad set and button, tick ads (12 at most, a held ad cannot be ticked), "Check N first (nothing is
  written)" then "Load N into Meta, paused"; a changed body resets to Check. The card moves to Live only when the
  create answer says `card: { to: 'live' }`; the page never sends a move to Live. Undo shows only once `meta.undo`
  is in `write.js` (Track A); until then the Ads Manager link alone.
- **Client view** (client login, See as client, `?as=client`): what waits on the client, one ad at a time, Approve and
  Request changes through `prod.decide`; in See as client both are drawn off. No owner names.
- 9 write names in `write.js` (`prod.*`, `launch.*`), all ah POST. Sample world: `setWriter(sampleWrite)` on load,
  `setWriter(null)` on cleanup; changes stay in the tab.

Cut (plan B1): the Ready to load tab, Live results and the Off archive, flow numbers, Suggestions, table view, week
strip, stage history, drag and drop, upload a version, new card (a link to the current app), Frame folder, reference
ads, mark a note fixed, the due date field.

Notes: `kit/query.js setQuery` only writes its own keys (by, cmp, panel, view), so the page keeps `?card=` with its own
replaceState helper (as Meetings does). Not checked on real data: the real board, card, prep, preview and create
answers (sample world only).

Review fixes (Fable, 2026-12-01): the page reads inside render (no load()), so a newer saved read never closes an
open card, and leaving keeps ?card=; one card drawer at a time and one Load at a time; a new ad set reads prep again
(ad set links follow, typed links stay); the button list matches the worker (Subscribe, Contact us); the check shows
the button and the server's warnings; a card error after loading is said; a refused Move or owner change draws the
saved value again (typed words in the change box and the note box are kept); an idea sent to the client is answered
on the client page with no file_id, and the client page reads the first three cards it can answer.
## 2026-12-01: Email and SMS (P5, phase 3 plan)

New brand menu line **Email and SMS** (everyone, client included) right after Store, three tabs: Overview
(`email/overview`), Campaigns (`email/campaigns`), Flows (`email/flows`). Read only. Files: `pages/email/`
(`overview.js`, `campaigns.js`, `flows.js` the tabs, no `load()`, controls range and compare, `setHead({ ownModel:
true })`; `model.js` the numbers; `reads.js`; `sample.js`; `styles.js`; `sheet.js` the Send sheet and shared parts),
test `tests/email.mjs`.
- Reads: Triple Whale GET `/api/hub/email?act&from&to&cmp=none` (the compare window is its own read, so the dashed
  compare marks work for previous, week and year), Klaviyo GET `/api/klaviyo?what=daily|overview|campaigns|flows_report|flow`.
- Overview: four tiles (Email and SMS sales with "Klaviyo counts $X", Share of store sales, Flows vs campaigns split
  bar, List size with net change), the two counts with their gap, Sales by day (campaigns and flows stacked, compare
  dashed), Email vs SMS (Klaviyo), List growth (joined above the line, left below).
- Campaigns: Coming up (read only, "Open in Klaviyo"), Sent table with Klaviyo's count per row; the foot prints
  Klaviyo's total, Triple Whale's campaign total and the gap. A row opens the Send sheet (`?send=<id>`).
- Flows: "Flows are read on Klaviyo's last 90 days"; the five core flows (Welcome matched by its "Added to List"
  trigger, the rest by name, and the slot says which); every flow, a row opens its messages (`what=flow`).
- States: no Klaviyo key shows "Klaviyo is not connected" with a Brand settings link; a Klaviyo error keeps every
  Triple Whale block. Sample: ported from v5 `_sample`, Copper Kettle Pets has no key.
- Live check done by reading the code: `cur.email` is Triple Whale's metric `klaviyoPlacedOrderSales`, which is
  Klaviyo's own placed order credit as Triple Whale imports it (profit `worker.js` channelsFor comment, engine
  `numbers/catalog.js`), not Triple Whale's pixel. The lead keeps the "Triple Whale" source and its definition says
  "Klaviyo's credit, read through Triple Whale". Not checked against a live answer.
- Review fixes (Fable review of PR 423): both numbers are labeled as Klaviyo's credit read two ways, and the gap is a
  "Timing difference" hidden on windows with today in them, under $50 or 2%, or before Klaviyo's coverage (daily from
  its `from`, campaigns 90 days of results and the newest 60 sends). Klaviyo send times are UTC and are dated in the
  account zone. A results read that failed (HTTP 200 with results_note) shows dashes and a plain reason, never zeros.
  Welcome slot: trigger and name, then name, then trigger only. Share says "all Shopify sales (not tax)". No compare
  on Today. "Biggest list", net line "email subscribers, whole account". asOf uses the worker's `cached_at`.
  Controls: Overview range and compare, Campaigns range, Flows none.
- Cut: all writes, rendered emails, 48h curve, deliverability, Needs a look, By audience, send time grid, A/B,
  products and codes, signup forms, list health, Attentive (one line), Suggestions.

## 2026-12-01: Sign in on v6 (B3, Track B plan)

Built:
- **The sign in page** (`pages/signin/index.js`, a port of v5 `pages/_signin.js` cut to the MVP): one column, Google's
  own button in a popup (our own button only while it loads; "Google's button did not load. Try again." when it
  cannot), "Email me a sign-in link" with a "Check your inbox" state and Resend, and the invite page
  (`?invite=<token>`): "<Name>, make your login", the brands, Google, "Email me a code" and a 6 digit field, or
  "Email me a sign-in link" to the invite's own address (the invite email names that button).
  Plain error lines in the server's own words. After a sign in the same address reloads with its hash.
- **`pages/signin/model.js`**: `keepSession` (the five shared keys, exactly as v5), `backAddress`, `clientForward`,
  `gateFor`, and one function per way in. Five new write names in `write.js`: `auth.google`, `auth.link`,
  `auth.redeem`, `auth.code`, `auth.verify` (all ah, all public routes). The invite is read with
  `readNoStore()` (new in `data.js`): never kept in memory, sessionStorage or IndexedDB (the path carries a 30 day token).
- **`app.js`**: no token draws the sign in page; `?signin=<token>` redeems and reloads; `?invite=<token>` opens the
  invite page; a 401 opens the sign in page with "Your sign in ran out. Sign in again to carry on." (not while the
  sign in page is up); sign out lands on `./`. The gate (2026-12-07): the team, the owner and a client login open
  here; a client on setup goes to v5's Get started, any other role on to `../v5/` with the same params and hash.
- `config.js`: `GOOGLE_CLIENT_ID`, `GOOGLE_SCRIPT`, `SIGNIN_LINK_MIN`.

Cut: the example card, "Start a brand", "Used last time", the welcome sheet, the teammate invite header, the old
Google hop page.

Review fixes (Fable, 2026-12-01): `/api/me` is read fresh and boot stops (after `/api/me` and again before the shell
mounts) when the sign in page is already up, so a kept copy can never draw the app over it; `showSignin` lets a later
try show the page when it failed to load; v5's `dropStale()` is ported (an older own `pf_token` next to a different
shared session is dropped once on a 401 and the page reloads on the shared one); the invite page has the sign-in link
button; the invite read is not kept. The worker change that points emailed links at v6 is its own PR (B3b), merged
only after this page is live.

Checked in the sample world only: `?sample=1&invite=1` and `?sample=1&signin=demo` draw, nothing is sent, 390 wide.
Not verified live (needs the deployed build): one real team Google sign in on `/profit/v6/`, and one emailed link
opened end to end (a client lands on v5).

## v7 foundation: the design system in code, and Home on it (2026-12-05)

Behind the v7 switch only (`?v7=1`, look.js). v6 is unchanged for anyone who has not switched.
- **Tokens** (`v7-system.css` section 1): DESIGN.md light and Charcoal dark, 6 type sizes, 4 radii, 3 shadow levels,
  motion. The v6 token names are mapped onto the new values, so every page not rebuilt yet already wears them.
  Fonts Bricolage Grotesque (300..800) and Onest. Light / dark: the sun / moon in the rail foot (pick mirrored to
  `pf_theme`), the system setting until pressed.
- **Shell** (v7): 72px floating rail with a pill marker and label tooltips; the chip bar (brand, dates, compare,
  Attribution, Store scope, Updated and Refresh, the page's own chips such as Edit home), scrolling sideways with a
  fade when narrow; the floating phone bar of 5. Store scope is page control `'scope'` and writes the same
  `include_channels` setting as the v6 page menu.
- **Parts** (`kit/v7.js`, documented in `kit/V7-PARTS.md`): card, tile, well, state chip, button, counting figure,
  rise, hero glow panel, glass, hero line, bars, the one chart tooltip, menu, sheet, metric pop-up, card library, the
  the AI card (`AI_NAME`) card. Page sessions build from these.
- **Home** (`pages/home/v7.js`): hero (Store sales, the line against the period before, Ad spend with Meta and
  Google, New customers, Cost per new customer, Ad sales credited by the picked model, the glass metric the person
  picks: MER, new customer MER, Blended ROAS or cost per new customer, with goal and break-even), the AI card (`AI_NAME`) (today's
  calls, Yes / Not now through pages/ads/act.js, Why as a sheet; "Suggestions are off" in Data only), Sales by day /
  week / month (bucket follows the range), Today so far (MER against goal, sales, spend, orders, 24 hours with the
  rest dashed), Where sales came from (credited sales by channel, share, spend, ROAS, the remainder row; each row
  opens its numbers), What a new customer is worth (first order, spent in 90 days, buy again, days to second
  order, payback). Edit home: drag or arrows, Remove, Hide the AI card (`AI_NAME`), Start over, Add a card (the library; added
  metrics show as their own card with the number and its bars). Saved per person and brand in setting
  `home7:<brand id>`.
- **Buying check-in** (`pages/checkin`, Agency, owner, the new look only; step 2 page 2026-12-11): one brand at a time.
  - **Buying calls on Brand settings (2026-12-14).** Settings > Goals ends with one card for every brand, team only
    (`pages/settings/buying7.js`, pure parts `buying-model.js`): break-even MER, smallest budget move, creator pool and
    set floors (blank = the standard), No budget cuts right now + its reason, creator sets off only after the creator
    review, and the new drop list. Saved with `rules.save` (profit worker `buyingKeysOf` keeps exactly these keys);
    Save asks "Save and refresh every suggestion?", then reads the check-in fresh. Hands off is the brand switch
    (`goals.hands_off`), never a rules key. account-health `settingsDoc` applies the old `BRAND_HOLDS` defaults only
    while a brand has not saved that key. Each campaign and set row carries `changed.since` (the full days after its
    last change) and `pace_read` (budget not spent, or a raise that has not kicked in); the strip under a call shows
    them (`M.sinceLines`).
  Brand tiles (store MER, campaigns that need a call); Morning / Afternoon; Check-in / The rules (the rules + the four
  questions, `checkin.rule`). 1 MER strip: the MER the brand is judged on vs the floor, 3 and 7 days, ad spend, revenue,
  CAC, the online-store-only line; afternoon adds Today so far and Budgets today (`?part=now`). 2 "N campaigns need a
  call": one closed row per campaign (budget, spend, sales, CPA y/3d/7d against the goal line, a thin CPA grey, the
  call pill; sticky header, one line on a phone), the call strip (Yes orange only for a real Meta write, a plain link
  to briefs, Got it, the none line grey, No data red, who changed it and 3+ changes in 2 days), See why (`?part=camp`):
  ad sets, what the call is on (ABO / CBO), every write on its own line with its own Yes, the How much picker
  (+20/+30/+50/Your %; over 50% asks twice), "Yes, all N" never takes a suggestion, proof, risk, the day chart (a
  funnel tile charts its step), 8 funnel tiles, the ads (Top N by ad set, All N rows with Turn off + Ads Manager; an
  ad opens the Ads > Creative ad card). Search and sort at 10+ campaigns. Afternoon raises wait; a cut never goes
  under today's spend. 3 Launching + Creative (`?part=launch`): date and "goes to" write `checkin.launch`, Launch today
  links the Ready card (nothing launches here); Make more / Start a brief / Not this one write `checkin.brief`.
  4 Channels, 5 What changed, 6 How past calls turned out, each loading after the list with its own Try again.
  Writes: meta.check (dry) then meta.write then checkin.decide (move_id `w:budget|w:pause:<object>`), Undo = meta.undo.
  Reads account-health `GET /api/buying-checkin` (buyingcheckin.js); decisions in `p_checkin_decision`.
